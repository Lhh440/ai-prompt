import type { TemplateVariable } from '../types/prompt';

const VAR_REGEX = /\{\{([^{}]+)\}\}/g;

/**
 * Parses dynamic placeholders from a prompt template.
 * Supported syntax:
 * - {{clipboard}}                   -> auto-populated from system clipboard
 * - {{lang:TypeScript|Python|Go}}   -> dropdown select with options
 * - {{code:multiline}} / :textarea  -> multi-line textarea input
 * - {{role=架构师}}                  -> text input with default value
 * - {{topic}}                       -> plain single-line text input
 */
export function parseVariables(template: string): TemplateVariable[] {
  const seen = new Map<string, TemplateVariable>();
  let match: RegExpExecArray | null;
  const regex = new RegExp(VAR_REGEX.source, 'g');

  while ((match = regex.exec(template)) !== null) {
    const raw = match[1].trim();
    if (!raw) continue;

    if (raw.toLowerCase() === 'clipboard') {
      if (!seen.has('clipboard')) {
        seen.set('clipboard', {
          raw,
          name: 'clipboard',
          kind: 'clipboard',
        });
      }
      continue;
    }

    // Check colon syntax: name:opt1|opt2 or name:multiline
    const colonIdx = raw.indexOf(':');
    if (colonIdx > 0) {
      const name = raw.slice(0, colonIdx).trim();
      const spec = raw.slice(colonIdx + 1).trim();

      if (spec.toLowerCase() === 'multiline' || spec.toLowerCase() === 'textarea') {
        if (!seen.has(name)) {
          seen.set(name, { raw, name, kind: 'multiline' });
        }
        continue;
      }

      if (spec.includes('|')) {
        const options = spec
          .split('|')
          .map((o) => o.trim())
          .filter(Boolean);
        if (options.length > 0) {
          if (!seen.has(name)) {
            seen.set(name, {
              raw,
              name,
              kind: 'select',
              options,
              defaultValue: options[0],
            });
          }
          continue;
        }
      }
    }

    // Check default value syntax: name=default
    const eqIdx = raw.indexOf('=');
    if (eqIdx > 0) {
      const name = raw.slice(0, eqIdx).trim();
      const defaultValue = raw.slice(eqIdx + 1).trim();
      if (!seen.has(name)) {
        seen.set(name, {
          raw,
          name,
          kind: 'text',
          defaultValue,
        });
      }
      continue;
    }

    if (!seen.has(raw)) {
      seen.set(raw, {
        raw,
        name: raw,
        kind: 'text',
      });
    }
  }

  return Array.from(seen.values());
}

/**
 * Renders a template replacing every {{...}} token with user values or clipboard content.
 */
export function renderTemplate(
  template: string,
  values: Record<string, string>,
  clipboardText: string,
): string {
  const vars = parseVariables(template);
  const byRaw = new Map<string, TemplateVariable>();
  for (const v of vars) {
    byRaw.set(v.raw, v);
  }

  return template.replace(VAR_REGEX, (fullMatch, inner: string) => {
    const raw = inner.trim();
    const meta = byRaw.get(raw);
    if (!meta) return fullMatch;

    if (meta.kind === 'clipboard') {
      const override = values['clipboard'];
      return override !== undefined ? override : clipboardText;
    }

    const val = values[meta.name];
    if (val !== undefined && val !== '') {
      return val;
    }
    if (meta.defaultValue !== undefined) {
      return meta.defaultValue;
    }
    return fullMatch;
  });
}

/**
 * Splits template text into plain segments and variable tokens for syntax highlighting.
 */
export function tokenizeTemplate(
  template: string,
): Array<{ type: 'text' | 'var'; value: string }> {
  const tokens: Array<{ type: 'text' | 'var'; value: string }> = [];
  let lastIndex = 0;
  const regex = new RegExp(VAR_REGEX.source, 'g');
  let match: RegExpExecArray | null;

  while ((match = regex.exec(template)) !== null) {
    if (match.index > lastIndex) {
      tokens.push({ type: 'text', value: template.slice(lastIndex, match.index) });
    }
    tokens.push({ type: 'var', value: match[0] });
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < template.length) {
    tokens.push({ type: 'text', value: template.slice(lastIndex) });
  }

  return tokens;
}
