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
