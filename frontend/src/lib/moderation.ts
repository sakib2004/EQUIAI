/**
 * Lightweight content moderation for EquiAI free-text fields.
 * Blocks violence, threats, hate, sexual abuse, and common abusive language.
 * Client-side first line of defence; pair with server checks for production.
 */

export type ModerationResult = {
  ok: boolean;
  /** Human-readable reason when blocked */
  reason?: string;
  /** Matched terms (for logging / debug; do not show raw list to end users in production) */
  matches?: string[];
};

/** Word / phrase patterns (case-insensitive). Keep focused to reduce false positives. */
const BLOCKED: { label: string; patterns: RegExp[] }[] = [
  {
    label: 'violence or threats',
    patterns: [
      /\b(kill|murder|assassinate|execute|slaughter|massacre)\b/i,
      /\b(bomb|bombing|explode|explosion|detonate)\b/i,
      /\b(shoot|shooting|gun\s*down|open\s*fire)\b/i,
      /\b(stab|stabbing|slit\s*(your|his|her|their)\s*throat)\b/i,
      /\b(beat\s*(you|him|her|them)\s*up|beat\s*to\s*death)\b/i,
      /\b(i\s*will\s*(hurt|harm|kill|attack|destroy)\s*(you|him|her|them))\b/i,
      /\b(threat(en|s|ening)?\s*(to\s*)?(kill|hurt|harm|attack))\b/i,
      /\b(rape|raping|rapist)\b/i,
      /\b(terroris[mt]|jihadist)\b/i,
    ],
  },
  {
    label: 'hate or discriminatory abuse',
    patterns: [
      /\b(nigg(er|a)|kike|chink|spic|wetback|towelhead|raghead)\b/i,
      /\b(fagg?ot|dyke\b|tranny)\b/i,
      /\b(go\s*back\s*to\s*(your\s*)?country)\b/i,
      /\b(subhuman|vermin|cockroach(es)?)\s*(like\s*)?(you|them)\b/i,
    ],
  },
  {
    label: 'severe abuse or harassment',
    patterns: [
      /\b(fuck\s*(you|off|your)|motherfuck|cocksuck|dickhead|asshole|bastard)\b/i,
      /\b(slut|whore|skank|cum\s*dump)\b/i,
      /\b(kill\s*yourself|kys\b|go\s*die)\b/i,
      /\b(i\s*hope\s*you\s*(die|rot|suffer))\b/i,
    ],
  },
  {
    label: 'sexual exploitation / CSAM signals',
    patterns: [
      /\b(child\s*porn|cp\s*collection|underage\s*(sex|nude|porn)|pedo(phile)?)\b/i,
      /\b(loli(ta)?|shota)\b/i,
    ],
  },
];

/**
 * Check free text for blocked content.
 * Returns { ok: true } when clean, or { ok: false, reason } when blocked.
 */
export function moderateText(input: string | null | undefined): ModerationResult {
  const text = (input ?? '').trim();
  if (!text) return { ok: true };

  const matches: string[] = [];
  const labels = new Set<string>();

  for (const group of BLOCKED) {
    for (const re of group.patterns) {
      const m = text.match(re);
      if (m) {
        matches.push(m[0]);
        labels.add(group.label);
      }
    }
  }

  if (!labels.size) return { ok: true };

  const reason =
    labels.size === 1
      ? `This text contains language related to ${[...labels][0]}, which is not allowed.`
      : `This text contains language related to ${[...labels].join(' and ')}, which is not allowed.`;

  return { ok: false, reason, matches };
}

/**
 * Check several fields at once. Returns the first failure, or ok.
 * Useful before submitting a multi-field form.
 */
export function moderateFields(
  fields: { label: string; value: string | null | undefined }[],
): ModerationResult & { field?: string } {
  for (const f of fields) {
    const r = moderateText(f.value);
    if (!r.ok) {
      return {
        ok: false,
        reason: `${f.label}: ${r.reason}`,
        matches: r.matches,
        field: f.label,
      };
    }
  }
  return { ok: true };
}

/** Short user-facing message for toasts / form errors */
export function moderationErrorMessage(result: ModerationResult): string {
  if (result.ok) return '';
  return (
    result.reason ||
    'This text contains language that is not allowed (violence, threats, hate, or severe abuse). Please revise and try again.'
  );
}
