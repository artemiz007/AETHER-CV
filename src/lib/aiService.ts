import type { BulletSuggestionOption, EnhanceRequest } from "@/types/resume";

export type BulletSuggestion = BulletSuggestionOption;

export type BulletEnhancer = (request: EnhanceRequest) => Promise<BulletSuggestion[]>;

/**
 * Local preset engine. It runs in the browser, needs no API key, and never
 * invents facts or metrics. To plug in a hosted model, swap this function for
 * one that returns the same BulletSuggestion[] shape; the editor modal does not
 * need to change.
 */
export const ENHANCER_ENGINE = "Aether Local Presets · v2";

const FILLER_RULES: Array<[RegExp, string]> = [
  [/\bin order to\b/gi, "to"],
  [/\bdue to the fact that\b/gi, "because"],
  [/\bat this point in time\b/gi, "now"],
  [/\bfor the purpose of\b/gi, "to"],
  [/\bwith the goal of\b/gi, "to"],
  [/\ba variety of\b/gi, ""],
  [/\bvarious\b/gi, ""],
  [/\bsuccessfully\b/gi, ""],
  [/\bvery\b/gi, ""],
  [/\breally\b/gi, ""],
  [/\bbasically\b/gi, ""],
  [/\bactually\b/gi, ""],
  [/\bin my role as\b/gi, "as"],
  [/\bon a daily basis\b/gi, "daily"],
  [/\bwas able to\b/gi, ""],
  [/\bwere able to\b/gi, ""],
  [/\bit is important to note that\b/gi, ""],
  [/\bplease note that\b/gi, ""],
  [/\bin today's fast-paced (?:world|environment|market|landscape)\b[,\s]*/gi, ""],
  [/\bin the ever-evolving (?:landscape|world|field)(?: of [^,]+)?\b[,\s]*/gi, ""],
  [/\bin the modern workplace\b[,\s]*/gi, ""],
  [/\ba wide range of\b/gi, "many"],
  [/\ba wide variety of\b/gi, "many"],
  [/\ba number of\b/gi, "several"],
  [/\bin terms of\b/gi, "for"],
  [/\bwith respect to\b/gi, "on"],
  [/\bhas a proven track record of\b/gi, "has"],
  [/\bthink outside the box\b/gi, "solve problems creatively"],
  [/\bgo above and beyond\b/gi, "exceed expectations"],
  [/\bwear many hats\b/gi, "take on varied responsibilities"],
  [/\bresults-driven\b/gi, ""],
  [/\bdetail-oriented\b/gi, ""],
  [/\bteam player\b/gi, ""],
  [/\bself-starter\b/gi, ""],
  [/\bhard-working\b/gi, ""],
];

const OPENER_RULES: Array<[RegExp, string]> = [
  [/^responsible for\s+/i, "Owned "],
  [/^worked on\s+/i, "Delivered "],
  [/^worked with\s+/i, "Partnered with "],
  [/^helped to\s+/i, "Drove "],
  [/^helped\s+/i, "Drove "],
  [/^assisted with\s+/i, "Supported "],
  [/^assisted\s+/i, "Supported "],
  [/^participated in\s+/i, "Contributed to "],
  [/^involved in\s+/i, "Contributed to "],
  [/^duties included\s+/i, "Managed "],
  [/^tasked with\s+/i, "Owned "],
  [/^in charge of\s+/i, "Directed "],
  [/^gave support(?: to)?\s+/i, "Supported "],
];

const OWNERSHIP_SWAPS: Array<[RegExp, string]> = [
  [/^built\b/i, "Engineered"],
  [/^made\b/i, "Created"],
  [/^did\b/i, "Executed"],
  [/^used\b/i, "Leveraged"],
  [/^wrote\b/i, "Authored"],
  [/^set up\b/i, "Established"],
  [/^managed\b/i, "Led"],
  [/^came up with\b/i, "Devised"],
  [/^looked after\b/i, "Directed"],
  [/^spoke with\b/i, "Partnered with"],
  [/^talked to\b/i, "Partnered with"],
  [/^got\b/i, "Secured"],
  [/^gave\b/i, "Delivered"],
  [/^went through\b/i, "Audited"],
  [/^utilized\b/i, "Used"],
  [/^utilised\b/i, "Used"],
  [/^spearheaded\b/i, "Led"],
  [/^facilitated\b/i, "Led"],
  [/^oversaw\b/i, "Directed"],
  [/^coordinated\b/i, "Led"],
  [/^collaborated on\b/i, "Partnered on"],
  [/^collaborated with\b/i, "Partnered with"],
  [/^conducted\b/i, "Ran"],
  [/^performed\b/i, "Completed"],
  [/^handled\b/i, "Managed"],
  [/^provided\b/i, "Delivered"],
  [/^got\b/i, "Secured"],
  [/^did\b/i, "Executed"],
  [/^made\b/i, "Created"],
  [/^helped out\b/i, "Supported"],
  [/^pitched in\b/i, "Supported"],
  [/^took care of\b/i, "Managed"],
  [/^took ownership of\b/i, "Owned"],
  [/^was tasked with\b/i, "Owned"],
  [/^were tasked with\b/i, "Owned"],
];

/** "The checkout was rebuilt by the team" → "The team rebuilt the checkout". */
function activeVoice(text: string): string {
  const clean = stripPeriod(polish(text));
  const match = /^(.+?)\s+(?:was|were|is|are|has been|have been)\s+([a-z]+(?:ed|built|made|led|run|written|driven|done|won|sent|held|kept|found|cut|set|brought|sold|taught))\s+by\s+(.+)$/i.exec(
    clean,
  );
  if (!match) return "";
  const subject = match[1].trim();
  const verb = match[2].trim();
  const actor = match[3].trim();
  if (!subject || !actor || subject.length > 90 || actor.length > 60) return "";
  if (/^(?:it|this|that|there|which|who)$/i.test(actor)) return "";
  const objectText = /^[A-Z]{2,}/.test(subject) ? subject : subject.charAt(0).toLowerCase() + subject.slice(1);
  return cleanup(`${actor} ${verb} ${objectText}`, true);
}

/** Splits a long bullet into two focused bullets at a natural break. */
function splitLongBullet(original: string): string[] | null {
  const clean = stripPeriod(polish(original));
  if (wordCount(clean) < 24) return null;
  const breakers: Array<[RegExp, string]> = [
    [/;\s+/, "; "],
    [/,\s+and\s+/i, " and "],
    [/\s+and\s+/i, " and "],
    [/,\s+which\s+/i, ", which "],
    [/,\s+/, ", "],
  ];
  for (const [breaker, joiner] of breakers) {
    const parts = clean.split(breaker);
    if (parts.length < 2) continue;
    for (let cut = 1; cut < parts.length; cut += 1) {
      const firstRaw = parts.slice(0, cut).join(joiner);
      const restRaw = parts.slice(cut).join(joiner).replace(/^(?:and|which)\s+/i, "");
      if (wordCount(firstRaw) < 6 || wordCount(restRaw) < 6) continue;
      if (wordCount(firstRaw) > 26 || wordCount(restRaw) > 26) continue;
      return [cleanup(firstRaw, true), cleanup(restRaw, true)];
    }
  }
  return null;
}

const GERUND_TO_PAST: Array<[RegExp, string]> = [
  [/^lifting\b/i, "Lifted"],
  [/^cutting\b/i, "Cut"],
  [/^reducing\b/i, "Reduced"],
  [/^increasing\b/i, "Increased"],
  [/^improving\b/i, "Improved"],
  [/^driving\b/i, "Drove"],
  [/^boosting\b/i, "Boosted"],
  [/^saving\b/i, "Saved"],
  [/^growing\b/i, "Grew"],
  [/^raising\b/i, "Raised"],
  [/^lowering\b/i, "Lowered"],
  [/^accelerating\b/i, "Accelerated"],
  [/^shortening\b/i, "Shortened"],
  [/^expanding\b/i, "Expanded"],
  [/^delivering\b/i, "Delivered"],
  [/^enabling\b/i, "Enabled"],
  [/^helping\b/i, "Helped"],
  [/^generating\b/i, "Generated"],
  [/^producing\b/i, "Produced"],
  [/^adding\b/i, "Added"],
  [/^removing\b/i, "Removed"],
  [/^eliminating\b/i, "Eliminated"],
  [/^doubling\b/i, "Doubled"],
  [/^tripling\b/i, "Tripled"],
  [/^halving\b/i, "Halved"],
  [/^winning\b/i, "Won"],
  [/^achieving\b/i, "Achieved"],
  [/^exceeding\b/i, "Exceeded"],
  [/^securing\b/i, "Secured"],
  [/^turning\b/i, "Turned"],
  [/^shrinking\b/i, "Shrank"],
  [/^speeding\b/i, "Sped"],
  [/^processing\b/i, "Processed"],
  [/^serving\b/i, "Served"],
  [/^supporting\b/i, "Supported"],
  [/^reaching\b/i, "Reached"],
  [/^unlocking\b/i, "Unlocked"],
];

const METRIC_HINT =
  /(?:[$€£]\s?\d|\b\d[\d,.]*\s?(?:%|x|k\b|m\b|b\b|ms\b|s\b|hrs?\b|hours?\b|days?\b|weeks?\b|months?\b|markets?\b|customers?\b|users?\b|accounts?\b|transactions?\b|engineers?\b|releases?\b|minutes?\b))/i;

function words(text: string): string[] {
  return text.trim().split(/\s+/).filter(Boolean);
}

function wordCount(text: string): number {
  return words(text).length;
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function lowerFirst(text: string): string {
  if (/^[A-Z]{2,}/.test(text)) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
}

function cleanup(text: string, addPeriod: boolean): string {
  let result = text
    .replace(/^[\s•*-]+/, "")
    .replace(/\s+/g, " ")
    .replace(/\s+([,.;:!?])/g, "$1")
    .replace(/,\s*,/g, ",")
    .replace(/\.\s*\./g, ".")
    .trim();
  result = capitalize(result);
  if (addPeriod && result && !/[.!?]$/.test(result)) result += ".";
  return result;
}

function polish(text: string): string {
  let result = text.trim();
  for (const [pattern, replacement] of FILLER_RULES) {
    result = result.replace(pattern, replacement);
  }
  for (const [pattern, replacement] of OPENER_RULES) {
    if (pattern.test(result)) {
      result = result.replace(pattern, replacement);
      break;
    }
  }
  return cleanup(result, true);
}

function stripPeriod(text: string): string {
  return text.replace(/[.!?]+$/, "");
}

function tighten(text: string): string {
  let result = stripPeriod(polish(text));
  // Remove parenthetical asides.
  result = result.replace(/\s*\([^)]*\)/g, "");
  // Remove up to two trailing context phrases that carry no number.
  for (let pass = 0; pass < 2; pass += 1) {
    const match = /\s+(?:across|throughout|within|without|including|via|for|in)\s+([^,;]+)$/i.exec(
      result,
    );
    if (!match) break;
    if (METRIC_HINT.test(match[1])) break;
    const candidate = result.slice(0, match.index);
    if (wordCount(candidate) < 8) break;
    result = candidate;
    break;
  }
  // If still long, drop a trailing clause that carries no number.
  if (wordCount(result) > 26) {
    const parts = result.split(/,\s+/);
    while (parts.length > 1 && wordCount(parts.join(", ")) > 26) {
      const last = parts[parts.length - 1];
      if (METRIC_HINT.test(last)) break;
      parts.pop();
    }
    result = parts.join(", ");
  }
  return cleanup(result, true);
}

function ownership(text: string): string {
  let result = text.trim();
  let changed = false;
  for (const [pattern, replacement] of OWNERSHIP_SWAPS) {
    if (pattern.test(result)) {
      result = result.replace(pattern, replacement);
      changed = true;
      break;
    }
  }
  if (!changed) {
    for (const [pattern, replacement] of OPENER_RULES) {
      if (pattern.test(result)) {
        result = result.replace(pattern, replacement);
        changed = true;
        break;
      }
    }
  }
  const polished = polish(result);
  return changed ? polished : "";
}

function outcomeFirst(text: string): string {
  const clean = stripPeriod(polish(text));
  const match = /^([^,]+),\s+(.+)$/.exec(clean);
  if (!match) return "";
  const lead = match[1];
  let tail = match[2];
  if (!METRIC_HINT.test(tail)) return "";

  const firstWord = /^([A-Za-z]+)/.exec(tail)?.[1] ?? "";
  const firstReplacement = GERUND_TO_PAST.find(([pattern]) =>
    pattern.test(firstWord),
  )?.[1];
  if (!firstReplacement) return "";

  tail = tail.replace(/^[A-Za-z]+/, firstReplacement);
  // Convert a coordinated gerund that follows "and".
  tail = tail.replace(/\band\s+([A-Za-z]+)/, (full, verb: string) => {
    const replacement = GERUND_TO_PAST.find(([pattern]) => pattern.test(verb))?.[1];
    return replacement ? `and ${lowerFirst(replacement)}` : full;
  });

  const leadLower = lowerFirst(lead);
  const hasMetricInLead = METRIC_HINT.test(lead);
  if (hasMetricInLead) return "";
  return cleanup(`${tail} — ${leadLower}`, true);
}

function shortenIfNeeded(text: string, max = 64): string {
  return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
}

function buildSuggestions(request: EnhanceRequest): BulletSuggestion[] {
  const original = request.bulletText.trim();
  if (!original) return [];

  const suggestions: BulletSuggestion[] = [];
  const seen = new Set<string>([original.toLowerCase()]);

  const push = (
    id: string,
    label: string,
    text: string,
    rationale: string,
  ): void => {
    const normalized = text.trim();
    if (!normalized) return;
    const key = normalized.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    suggestions.push({
      id,
      label,
      text: normalized,
      rationale,
      wordCount: wordCount(normalized),
    });
  };

  const polished = polish(original);
  const polishedNote =
    polished.toLowerCase() !== cleanup(original, true).toLowerCase()
      ? "Replaced filler and weak phrasing while keeping every fact and metric."
      : "Kept your wording and metrics intact, with clean punctuation and a stronger opening.";
  push("polished", "Polished", polished, polishedNote);

  const tighter = tighten(original);
  push(
    "tighter",
    "Tighter",
    tighter,
    `Trimmed to ${wordCount(tighter)} words by removing context that does not carry the result.`,
  );

  const outcome = outcomeFirst(original);
  if (outcome) {
    push(
      "outcome-first",
      "Outcome-first",
      outcome,
      "Moved the measured result to the front so a recruiter sees it before the task.",
    );
  }

  const owned = ownership(original);
  if (owned) {
    push(
      "ownership",
      "Ownership",
      owned,
      "Swapped a softer opener or weak verb for a stronger one. No new claims added.",
    );
  }

  const active = activeVoice(original);
  if (active) {
    push(
      "active-voice",
      "Active voice",
      active,
      "Moved the person or team doing the work to the front. Check that the meaning still matches.",
    );
  }

  const split = splitLongBullet(original);
  if (split) {
    const [one, two] = split;
    const normalized = `${one} ${two}`;
    if (!seen.has(normalized.toLowerCase())) {
      seen.add(normalized.toLowerCase());
      suggestions.push({
        id: "split",
        label: "Split in two",
        text: normalized,
        rationale: `Splits this ${wordCount(original)}-word bullet into two focused bullets of ${wordCount(one)} and ${wordCount(two)} words. Applying adds a second bullet.`,
        wordCount: wordCount(normalized),
        parts: [one, two],
      });
    }
  }

  // Guarantee at least two options when the source is already very tight.
  if (suggestions.length < 2 && wordCount(polished) > 9) {
    const firstClause = stripPeriod(polished).split(/,\s+/)[0];
    if (firstClause && wordCount(firstClause) <= 26) {
      push(
        "short",
        "Short form",
        cleanup(firstClause, true),
        "Reduced to the lead clause for a very fast scan.",
      );
    }
  }

  return suggestions;
}

function roleFlavor(request: EnhanceRequest): string {
  const seed = `${request.role} ${request.company}`.length % 3;
  return ["delivery", "systems", "product"][seed];
}

export const enhanceBullet: BulletEnhancer = async (request) => {
  const mode = roleFlavor(request);
  // Simulated service latency. The returned suggestions are deterministic presets.
  await new Promise<void>((resolve) => {
    setTimeout(resolve, mode === "delivery" ? 520 : 660);
  });
  return buildSuggestions(request);
};

export { shortenIfNeeded as shortenSuggestionText };
