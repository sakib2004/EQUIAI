/**
 * Grammar check + fix for EquiAI text fields.
 * Uses LanguageTool public API when online; applies safe local polish always.
 */

export type GrammarFixResult = {
  text: string;
  changes: number;
  messages: string[];
};

/** Local, offline-safe cleanup */
export function polishLocal(input: string): GrammarFixResult {
  let text = (input ?? '').replace(/\u00a0/g, ' ');
  const messages: string[] = [];
  let changes = 0;

  const before = text;
  // collapse whitespace
  text = text.replace(/[ \t]+/g, ' ');
  text = text.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  text = text.trim();
  if (text !== before.trim()) {
    changes += 1;
    messages.push('Normalized spacing');
  }

  // space before punctuation → remove
  const t2 = text.replace(/\s+([,.;:!?])/g, '$1');
  if (t2 !== text) { text = t2; changes += 1; messages.push('Fixed space before punctuation'); }

  // no space after punctuation (when followed by a letter)
  const t3 = text.replace(/([,.;:!?])([A-Za-z])/g, '$1 $2');
  if (t3 !== text) { text = t3; changes += 1; messages.push('Added space after punctuation'); }

  // repeated punctuation
  const t4 = text.replace(/([!?.,])\1{2,}/g, '$1');
  if (t4 !== text) { text = t4; changes += 1; messages.push('Removed repeated punctuation'); }

  // capitalize first letter of text
  if (text && /[a-z]/.test(text[0])) {
    text = text[0].toUpperCase() + text.slice(1);
    changes += 1;
    messages.push('Capitalized opening letter');
  }

  // capitalize after sentence end
  const t5 = text.replace(/([.!?]\s+)([a-z])/g, (_, a, b) => a + b.toUpperCase());
  if (t5 !== text) { text = t5; changes += 1; messages.push('Capitalized sentence starts'); }

  // i → I
  const t6 = text.replace(/\bi\b/g, 'I');
  if (t6 !== text) { text = t6; changes += 1; messages.push('Capitalized “I”'); }

  return { text, changes, messages };
}

type LTMatch = {
  offset: number;
  length: number;
  message: string;
  replacements?: { value: string }[];
};

/** LanguageTool public endpoint (rate-limited; fine for form fields). */
async function languageToolFix(text: string, language = 'en-US'): Promise<GrammarFixResult | null> {
  try {
    const body = new URLSearchParams();
    body.set('text', text);
    body.set('language', language);
    // Prefer common professional English rules
    body.set('enabledOnly', 'false');

    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 8000) : null;

    const res = await fetch('https://api.languagetool.org/v2/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: body.toString(),
      signal: ctrl?.signal,
    });
    if (timer) clearTimeout(timer);
    if (!res.ok) return null;
    const data = await res.json();
    const matches: LTMatch[] = Array.isArray(data?.matches) ? data.matches : [];
    if (!matches.length) return { text, changes: 0, messages: [] };

    // Apply from end → start so offsets stay valid
    const sorted = [...matches].sort((a, b) => b.offset - a.offset);
    let out = text;
    let changes = 0;
    const messages: string[] = [];
    for (const m of sorted) {
      const rep = m.replacements?.[0]?.value;
      if (rep == null || m.offset < 0 || m.length < 0) continue;
      const before = out.slice(m.offset, m.offset + m.length);
      if (before === rep) continue;
      out = out.slice(0, m.offset) + rep + out.slice(m.offset + m.length);
      changes += 1;
      if (m.message && messages.length < 6) messages.push(m.message);
    }
    return { text: out, changes, messages };
  } catch {
    return null;
  }
}

/**
 * Check and fix grammar in `input`.
 * 1) Local polish  2) LanguageTool if reachable  3) Local polish again
 */
export async function fixGrammar(input: string, language = 'en-US'): Promise<GrammarFixResult> {
  const local1 = polishLocal(input || '');
  const remote = await languageToolFix(local1.text, language);
  if (!remote) {
    return local1;
  }
  const local2 = polishLocal(remote.text);
  return {
    text: local2.text,
    changes: local1.changes + remote.changes + local2.changes,
    messages: [...local1.messages, ...remote.messages, ...local2.messages].slice(0, 8),
  };
}

export async function checkGrammar(input: string, language = 'en-US'): Promise<{ issues: number; messages: string[] }> {
  const fixed = await fixGrammar(input, language);
  return { issues: fixed.changes, messages: fixed.messages };
}
