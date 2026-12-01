import type { TemplateVariable } from '../types/prompt';

const VAR_REGEX = /\{\{([^{}]+)\}\}/g;

function parseToken(raw: string): TemplateVariable | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Treat clipboard and clipboard:* (e.g. {{clipboard:multiline}}) as clipboard
  if (trimmed.toLowerCase() === 'clipboard' || trimmed.toLowerCase().startsWith('clipboard:')) {
    return {
      raw: trimmed,
      name: 'clipboard',
      kind: 'clipboard',
    };
  }

  const colonIdx = trimmed.indexOf(':');
  if (colonIdx > 0) {
    const name = trimmed.slice(0, colonIdx).trim();
    const spec = trimmed.slice(colonIdx + 1).trim();

    if (spec.toLowerCase() === 'multiline' || spec.toLowerCase() === 'textarea') {
      return { raw: trimmed, name, kind: 'multiline' };
    }

    if (spec.includes('|')) {
      const options = spec
        .split('|')
        .map((o) => o.trim())
        .filter(Boolean);
      if (options.length > 0) {
        return {
          raw: trimmed,
          name,
          kind: 'select',
          options,
          defaultValue: options[0],
        };
      }
    }
  }

  const eqIdx = trimmed.indexOf('=');
  if (eqIdx > 0) {
    const name = trimmed.slice(0, eqIdx).trim();
    const defaultValue = trimmed.slice(eqIdx + 1).trim();
    return {
      raw: trimmed,
      name,
      kind: 'text',
      defaultValue,
    };
  }

  return {
    raw: trimmed,
    name: trimmed,
    kind: 'text',
  };
}

/**
 * Parses dynamic placeholders from a prompt template.
 * Deduplicated by variable name while preserving first-seen order.
 */
export function parseVariables(template: string): TemplateVariable[] {
  const seen = new Map<string, TemplateVariable>();
  const regex = new RegExp(VAR_REGEX.source, 'g');
  let match: RegExpExecArray | null;

  while ((match = regex.exec(template)) !== null) {
    const parsed = parseToken(match[1]);
    if (parsed && !seen.has(parsed.name)) {
      seen.set(parsed.name, parsed);
    }
  }

  return Array.from(seen.values());
}

/**
 * Renders a template replacing every {{...}} token with user values or clipboard content.
 * Explicit empty string `""` in `values` overrides defaultValue so users can clear defaults.
 */
export function renderTemplate(
  template: string,
  values: Record<string, string>,
  clipboardText: string,
): string {
  const firstDefByName = new Map<string, TemplateVariable>();
  for (const v of parseVariables(template)) {
    firstDefByName.set(v.name, v);
  }

  return template.replace(VAR_REGEX, (fullMatch, inner: string) => {
    const parsed = parseToken(inner);
    if (!parsed) return fullMatch;

    const meta = firstDefByName.get(parsed.name) ?? parsed;

    if (meta.kind === 'clipboard') {
      return values.clipboard !== undefined ? values.clipboard : clipboardText;
    }

    if (Object.prototype.hasOwnProperty.call(values, meta.name)) {
      return values[meta.name];
    }

    if (meta.defaultValue !== undefined) {
      return meta.defaultValue;
    }

    return fullMatch;
  });
}

/**
 * Returns variable names that currently have no resolved value.
 */
export function getMissingVariables(
  template: string,
  values: Record<string, string>,
  clipboardText: string,
): string[] {
  const missing: string[] = [];
  for (const v of parseVariables(template)) {
    if (v.kind === 'clipboard') {
      const val = values.clipboard !== undefined ? values.clipboard : clipboardText;
      if (!val.trim()) missing.push(v.name);
      continue;
    }
    if (v.kind === 'select') continue;
    const hasExplicit = Object.prototype.hasOwnProperty.call(values, v.name);
    const val = hasExplicit ? values[v.name] : (v.defaultValue ?? '');
    if (!val.trim()) {
      missing.push(v.name);
    }
  }
  return missing;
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
