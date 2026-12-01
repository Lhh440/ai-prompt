import { describe, expect, it } from 'vitest';
import {
  getMissingVariables,
  parseVariables,
  renderTemplate,
  tokenizeTemplate,
} from '../templateParser';

describe('templateParser', () => {
  it('parses clipboard, select, multiline, default, and plain variables without duplicates', () => {
    const template = [
      'Lang: {{lang:TypeScript|Python|Go}}',
      'Again: {{lang:Go|Rust}}',
      'Role: {{role=架构师}}',
      'Notes: {{notes:multiline}}',
      'Topic: {{topic}}',
      'Clip: {{clipboard:multiline}}',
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

  it('renders template and allows clearing a default value with empty string', () => {
    const template = '{{type:feat|fix}}({{scope=core}}): {{lang:TS|Py}} -> {{lang:Go|Rust}}\n{{clipboard}}';
    const rendered = renderTemplate(
      template,
      { scope: '', lang: 'Py' },
      'hello',
    );
    expect(rendered).toBe('feat(): Py -> Py\nhello');
  });

  it('detects missing required variables', () => {
    const template = 'Task: {{requirement:multiline}} / {{lang:TS|Py}} / {{clipboard}}';
    expect(getMissingVariables(template, {}, '')).toEqual(['requirement', 'clipboard']);
    expect(
      getMissingVariables(template, { requirement: 'build app' }, 'clip'),
    ).toEqual([]);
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
