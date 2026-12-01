import { describe, expect, it } from 'vitest';
import { parseVariables, renderTemplate, tokenizeTemplate } from '../templateParser';

describe('templateParser', () => {
  it('parses clipboard, select, multiline, default, and plain variables without duplicates', () => {
    const template = [
      'Lang: {{lang:TypeScript|Python|Go}}',
      'Again: {{lang:TypeScript|Python|Go}}',
      'Role: {{role=架构师}}',
      'Notes: {{notes:multiline}}',
      'Topic: {{topic}}',
      'Clip: {{clipboard}}',
    ].join('\n');

    const vars = parseVariables(template);
    expect(vars.map((v) => v.name)).toEqual(['lang', 'role', 'notes', 'topic', 'clipboard']);
    expect(vars[0]).toMatchObject({
      kind: 'select',
      options: ['TypeScript', 'Python', 'Go'],
      defaultValue: 'TypeScript',
    });
    expect(vars[1]).toMatchObject({ kind: 'text', defaultValue: '架构师' });
    expect(vars[2]).toMatchObject({ kind: 'multiline' });
    expect(vars[3]).toMatchObject({ kind: 'text' });
    expect(vars[4]).toMatchObject({ kind: 'clipboard' });
  });

  it('renders template using provided values, defaults, and clipboard fallback', () => {
    const template = 'Use {{lang:TS|Py}} as {{role=Dev}}:\n{{clipboard}}';
    const rendered = renderTemplate(template, { lang: 'Py' }, 'console.log(1)');
    expect(rendered).toBe('Use Py as Dev:\nconsole.log(1)');
  });

  it('allows overriding clipboard value explicitly', () => {
    const template = 'Input: {{clipboard}}';
    const rendered = renderTemplate(template, { clipboard: 'custom text' }, 'ignored');
    expect(rendered).toBe('Input: custom text');
  });

  it('tokenizes text and variable segments accurately', () => {
    const tokens = tokenizeTemplate('Hello {{name}}!');
    expect(tokens).toEqual([
      { type: 'text', value: 'Hello ' },
      { type: 'var', value: '{{name}}' },
      { type: 'text', value: '!' },
    ]);
  });
});
