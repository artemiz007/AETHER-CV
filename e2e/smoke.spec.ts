import { expect, test, type Page } from "@playwright/test";

const VIEW_IDS = ["editorial", "chronicle", "matrix", "spotlight", "ledger", "meridian", "atelier"];

/** Skips the boot hold and the first-visit greeting/tour so tests reach the studio fast. */
async function openStudio(page: Page, { skipTour = true } = {}) {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript((tourSeen: boolean) => {
    // Run once per tab, so a reload keeps whatever the app wrote (e.g. the tour flag).
    if (window.sessionStorage.getItem("e2e-init")) return;
    window.sessionStorage.setItem("e2e-init", "1");
    window.localStorage.setItem("aether-cv-intro-v1", "seen");
    if (tourSeen) window.localStorage.setItem("aether-cv-tour-v1", "seen");
    else window.localStorage.removeItem("aether-cv-tour-v1");
  }, skipTour);
  await page.goto("/");
  await expect(page.locator(".app-shell")).toBeVisible();
  await expect(page.locator(".resume-sheet:not(.print-resume)")).toBeVisible();
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(`pageerror: ${error.message}`));
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(`console: ${message.text()}`);
  });
  return errors;
}

test("loads the sample CV and switches all seven layouts", async ({ page }) => {
  const errors = collectErrors(page);
  await openStudio(page);

  const liveSheet = page.locator(".resume-sheet:not(.print-resume)");
  await expect(liveSheet).toContainText("Maya Chen");

  const buttons = page.locator(".view-switch-btn");
  await expect(buttons).toHaveCount(VIEW_IDS.length);
  for (let index = 0; index < VIEW_IDS.length; index += 1) {
    await buttons.nth(index).click();
    await expect(buttons.nth(index)).toHaveAttribute("aria-pressed", "true");
    await expect(liveSheet).toHaveClass(new RegExp(`sheet-view-${VIEW_IDS[index]}`));
  }
  expect(errors).toEqual([]);
});

test("exports a JSON backup and remembers the backup date", async ({ page }) => {
  const errors = collectErrors(page);
  await openStudio(page);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    page.locator('.top-actions button[aria-label="Export resume as JSON"]').click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/^aether-cv-.*\.json$/);

  const backup = await page.evaluate(() => JSON.parse(window.localStorage.getItem("aether-cv-backup-v1") || "null"));
  expect(backup?.lastBackupAt).toBeTruthy();
  expect(errors).toEqual([]);
});

test("style presets, new typefaces, undo/redo, section keys and JD keyword chips", async ({ page }) => {
  const errors = collectErrors(page);
  await openStudio(page);

  // Style tab: one-click preset sets accent, section colour, tint and font together.
  await page.locator("#editor-tab-style").click();
  await expect(page.locator("#editor-panel-style")).toBeVisible();
  await page.locator(".preset-btn", { hasText: "Warm Editorial" }).click();
  let design = await page.evaluate(() => JSON.parse(window.localStorage.getItem("aether-cv-v1") || "{}").state.design);
  expect(design).toMatchObject({ accent: "ember", sectionAccent: "accent", sectionTint: true, fontFamily: "lora" });
  await expect(page.locator(".resume-sheet:not(.print-resume)")).toHaveClass(/font-lora/);

  // New self-hosted typefaces (9 total).
  await expect(page.locator(".font-choice")).toHaveCount(9);
  await page.locator(".font-choice", { hasText: "Fraunces" }).click();
  design = await page.evaluate(() => JSON.parse(window.localStorage.getItem("aether-cv-v1") || "{}").state.design);
  expect(design.fontFamily).toBe("fraunces");
  await expect(page.locator(".resume-sheet:not(.print-resume)")).toHaveClass(/font-fraunces/);

  // Content tab: undo/redo on a summary edit.
  await page.locator("#editor-tab-content").click();
  const summary = page.getByLabel("Professional summary");
  await expect(summary).toBeVisible();
  const original = await summary.inputValue();
  const edited = `${original} Extra sentence for the undo test.`;
  await summary.fill(edited);
  await expect(summary).toHaveValue(edited);
  await page.keyboard.press("Control+z");
  await expect(summary).toHaveValue(original);
  await page.keyboard.press("Control+Shift+z");
  await expect(summary).toHaveValue(edited);
  await page.keyboard.press("Control+z");
  await expect(summary).toHaveValue(original);

  // JD keyword chips appear under filled bullets.
  await page.locator("#section-trigger-experience").click();
  await expect(page.locator("#section-panel-experience")).toBeVisible();
  await expect(page.locator(".bullet-keywords").first()).toBeVisible();
  await expect(page.locator(".bullet-kw.is-found").first()).toBeVisible();

  // Alt + ArrowDown moves the active section down one place; Ctrl+Z restores it.
  const orderBefore = await page.evaluate(
    () => JSON.parse(window.localStorage.getItem("aether-cv-v1") || "{}").state.data.sectionOrder as string[],
  );
  const startIndex = orderBefore.indexOf("experience");
  await page.keyboard.press("Alt+ArrowDown");
  const orderAfter = await page.evaluate(
    () => JSON.parse(window.localStorage.getItem("aether-cv-v1") || "{}").state.data.sectionOrder as string[],
  );
  expect(orderAfter.indexOf("experience")).toBe(startIndex + 1);
  await page.keyboard.press("Control+z");
  const orderUndone = await page.evaluate(
    () => JSON.parse(window.localStorage.getItem("aether-cv-v1") || "{}").state.data.sectionOrder as string[],
  );
  expect(orderUndone).toEqual(orderBefore);

  // ATS checklist: tone checks are present.
  await page.locator("#editor-tab-ats").click();
  const checklist = page.locator(".perfect-list");
  await expect(checklist).toContainText("No repeated words");
  await expect(checklist).toContainText("Active voice in bullets");
  await expect(checklist).toContainText("Short sentences");

  expect(errors).toEqual([]);
});

const MOCK_AI_ATS_REVIEW = {
  overall: 41,
  summary: "Solid proof, but the CV mirrors too few words from the target role.",
  categories: [
    { id: "metrics", score: 74, detail: "Most bullets carry a number." },
    { id: "verbs", score: 68, detail: "Strong openers on most bullets." },
    { id: "contact", score: 90, detail: "Contact block is complete." },
    { id: "keywords", score: 12, detail: "Only a few target keywords appear." },
    { id: "clarity", score: 70, detail: "Bullets are mostly short and clear." },
  ],
  issues: [
    {
      severity: "high",
      category: "Keywords",
      message: "The target role asks for Kubernetes and the CV does not mention it.",
      suggestion: "Add Kubernetes to the Infrastructure skills row only if you have used it.",
      section: "skills",
    },
    {
      severity: "medium",
      category: "Summary",
      message: "The summary does not name the target role.",
      suggestion: "Open the summary with the target job title and your strongest result.",
      section: "summary",
    },
  ],
};

test("AI ATS review scores the CV and writes the fixes when a key is set", async ({ page }) => {
  const errors = collectErrors(page);
  await openStudio(page);

  // Without a key the panel stays local and points to Tools → AI settings.
  await page.locator("#editor-tab-ats").click();
  const aiCard = page.locator(".ats-ai-card");
  await expect(aiCard).toContainText("Add your own API key in Tools");
  await expect(aiCard.getByRole("button", { name: /Review with AI/ })).toHaveCount(0);
  const localScore = await page.locator(".score-card .score-number").innerText();
  expect(localScore).not.toBe("41");

  // Save a key for a custom OpenAI-compatible endpoint (requests are intercepted below).
  await page.evaluate(() => {
    window.localStorage.setItem(
      "aether-cv-ai-v1",
      JSON.stringify({
        provider: "custom",
        baseUrl: "http://127.0.0.1:4173/v1",
        model: "mock-ats",
        apiKey: "test-key",
      }),
    );
  });
  await page.reload();
  await expect(page.locator(".app-shell")).toBeVisible();
  await page.locator("#editor-tab-ats").click();

  const captured: { body?: { model?: string; messages?: unknown } } = {};
  await page.route("**/v1/chat/completions", async (route) => {
    captured.body = route.request().postDataJSON();
    await route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ choices: [{ message: { content: JSON.stringify(MOCK_AI_ATS_REVIEW) } }] }),
    });
  });

  const reviewButton = page.locator(".ats-ai-card").getByRole("button", { name: /Review with AI/ });
  await expect(reviewButton).toBeVisible();
  await reviewButton.click();

  // AI score, verdict, breakdown and suggestions replace the local ones.
  await expect(page.locator(".score-card .score-number")).toHaveText("41");
  await expect(page.locator(".score-card .score-band")).toHaveText("Entry");
  await expect(page.locator(".score-card")).toContainText("Scored by mock-ats");
  await expect(page.locator(".score-card .score-note")).toContainText("mirrors too few words");
  await expect(page.locator(".score-card")).toContainText("ATS readiness · AI review");
  await expect(aiCard).toContainText("AI score 41/100");
  await expect(aiCard.getByRole("button", { name: /Review again/ })).toBeVisible();
  await expect(page.locator(".readability-card")).toHaveCount(0);
  const keywordRow = page.locator(".category-row").filter({ hasText: "Keyword overlap" });
  await expect(keywordRow.locator(".category-score")).toHaveText("12");
  await expect(keywordRow).toContainText("Only a few target keywords appear");
  const issues = page.locator(".issue-list .issue-row");
  await expect(issues.filter({ hasText: "Kubernetes" })).toContainText(
    "Add Kubernetes to the Infrastructure skills row only if you have used it.",
  );
  await expect(issues.filter({ hasText: "Open the summary with the target job title" })).toHaveCount(1);
  expect(captured.body).toBeTruthy();
  expect(captured.body?.model).toBe("mock-ats");
  expect(JSON.stringify(captured.body?.messages)).toContain("Maya Chen");
  expect(JSON.stringify(captured.body?.messages)).toContain("ATS");

  // An AI fix that names a section opens that section in the editor.
  await issues.filter({ hasText: "Kubernetes" }).click();
  await expect(page.locator("#editor-tab-content")).toHaveAttribute("aria-selected", "true");

  // A changed CV or target job makes the review stale; the local score returns until it is run again.
  await page.locator("#editor-tab-ats").click();
  await expect(page.locator(".score-card .score-number")).toHaveText("41");
  await page.locator("#target-jd").fill("Staff platform engineer with Kubernetes and Terraform experience.");
  await expect(page.locator(".ai-review-stale")).toContainText("Run it again for a fresh score");
  await expect(page.locator(".score-card .score-number")).not.toHaveText("41");
  await expect(page.locator(".score-card")).toContainText("ATS readiness · local check");
  expect(errors).toEqual([]);
});

test("printed CV has only the Aether mark and name in the bottom right margin", async ({ page }) => {
  const errors = collectErrors(page);
  await openStudio(page);

  // Always on: the page margin boxes replace the browser's URL / timestamp header and footer.
  const style = await page.locator(".print-document style").evaluate((el) => el.textContent || "");
  expect(style).toContain("@page");
  expect(style).toContain('@top-left { content: ""; }');
  expect(style).toContain('@top-right { content: ""; }');
  expect(style).toContain('@bottom-left { content: ""; }');
  expect(style).toContain("@bottom-right");
  expect(style).toContain("data:image/svg+xml");
  expect(style).toContain('"  AETHER // CV"');
  expect(style).not.toContain("counter(page)");
  expect(style).not.toContain("Maya Chen");

  // The on-screen preview sheet shows the same mark and name in the bottom right corner.
  const previewFoot = page.locator(".resume-sheet:not(.print-resume) .rv-brand-foot");
  await expect(previewFoot).toHaveCount(1);
  await expect(previewFoot).toHaveText("AETHER // CV");
  await expect(previewFoot.locator("svg.rv-brand-mark")).toHaveCount(1);

  // No page-footer switch remains in the Style tab.
  await page.locator("#editor-tab-style").click();
  await expect(page.getByRole("switch", { name: /page footer/i })).toHaveCount(0);
  expect(errors).toEqual([]);
});

test("share preview shows a scannable QR code", async ({ page }) => {
  const errors = collectErrors(page);
  await openStudio(page);

  await page.locator("#editor-tab-tools").click();
  await page.getByRole("button", { name: /Create share link/i }).click();
  const shareUrl = await page.locator("#share-url").inputValue();
  expect(shareUrl).toContain("#rz=");
  expect(shareUrl.length).toBeLessThanOrEqual(2953);

  await page.goto(shareUrl);
  await expect(page.locator(".share-preview")).toBeVisible();
  await page.getByRole("button", { name: /QR code/i }).click();
  const qr = page.locator(".share-qr-img");
  await expect(qr).toBeVisible();
  const info = await qr.evaluate((img: HTMLImageElement) => ({ src: img.src.slice(0, 22), width: img.naturalWidth }));
  expect(info.src).toBe("data:image/png;base64,");
  expect(info.width).toBeGreaterThan(100);
  expect(errors).toEqual([]);
});

test("backup reminder card, auto-backup switch and backup-first option before Clear all", async ({ page }) => {
  const errors = collectErrors(page);
  await openStudio(page);

  await page.locator("#editor-tab-tools").click();
  const backupCard = page.locator('section[aria-labelledby="tools-backup-title"]');
  await expect(backupCard).toContainText("No backup yet");
  await expect(backupCard.locator(".backup-status")).toHaveClass(/is-due/);

  await backupCard.getByRole("switch").click();
  const auto = await page.evaluate(() => JSON.parse(window.localStorage.getItem("aether-cv-backup-v1") || "{}").auto);
  expect(auto).toBe(true);

  const [download] = await Promise.all([
    page.waitForEvent("download"),
    backupCard.getByRole("button", { name: /Download JSON backup/i }).click(),
  ]);
  expect(download.suggestedFilename()).toMatch(/\.json$/);
  await expect(backupCard.locator(".backup-status")).not.toHaveClass(/is-due/);

  // Clear all offers a backup first and stays open after downloading one.
  await page.locator("#editor-tab-content").click();
  await page.getByRole("button", { name: /^Clear all$/i }).click();
  const dialog = page.getByRole("dialog", { name: /Clear every section/i });
  await expect(dialog).toBeVisible();
  const [backupFirst] = await Promise.all([
    page.waitForEvent("download"),
    dialog.getByRole("button", { name: /Download backup first/i }).click(),
  ]);
  expect(backupFirst.suggestedFilename()).toMatch(/\.json$/);
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: /Keep my resume/i }).click();
  await expect(dialog).toBeHidden();
  expect(errors).toEqual([]);
});

test("first-visit tour has three steps and remembers it was finished", async ({ page }) => {
  const errors = collectErrors(page);
  await openStudio(page, { skipTour: false });

  const card = page.locator(".tour-card");
  await expect(card).toBeVisible();
  await expect(card.locator(".tour-title")).toHaveText("Pick a layout");
  await expect(page.locator(".tour-ring")).toBeVisible();

  await card.getByRole("button", { name: /Next/i }).click();
  await expect(card.locator(".tour-title")).toHaveText("Write your content");
  await card.getByRole("button", { name: /Next/i }).click();
  await expect(card.locator(".tour-title")).toHaveText("Export your CV");
  await card.getByRole("button", { name: /Start editing/i }).click();
  await expect(card).toBeHidden();

  const seen = await page.evaluate(() => window.localStorage.getItem("aether-cv-tour-v1"));
  expect(seen).toBe("seen");

  await page.reload();
  await expect(page.locator(".app-shell")).toBeVisible();
  await expect(page.locator(".tour-card")).toHaveCount(0);
  expect(errors).toEqual([]);
});
