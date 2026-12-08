import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { loadPrompt, renderPrompt, sanitizeForPrompt } from './prompt-loader';

describe('prompt loader', () => {
  it('loads a prompt without its version header and caches it', () => {
    const dir = mkdtempSync(join(tmpdir(), 'prompts-'));
    writeFileSync(
      join(dir, 'sample.system.md'),
      '<!-- sample.system v1 -->\n\nVocê resume anotações em português, em uma frase curta.\n',
    );
    const prompt = loadPrompt('sample.system', dir);
    expect(prompt).toBe('Você resume anotações em português, em uma frase curta.');
    expect(prompt.startsWith('<!--')).toBe(false);
    expect(loadPrompt('sample.system', dir)).toBe(prompt);
  });

  it('fails loudly when the prompt file does not exist', () => {
    expect(() => loadPrompt('missing', mkdtempSync(join(tmpdir(), 'prompts-')))).toThrow();
  });

  it('renders placeholders and fails loudly on a missing value', () => {
    expect(renderPrompt('Olá {{name}}, {{count}} notas', { name: 'Ana', count: 2 })).toBe(
      'Olá Ana, 2 notas',
    );
    expect(() => renderPrompt('{{missing}}', {})).toThrow('Missing prompt value: missing');
  });

  it('sanitizes user text', () => {
    expect(sanitizeForPrompt('  a "b"\n\nc  ', 100)).toBe("a 'b' c");
    expect(sanitizeForPrompt('abcdef', 3)).toBe('abc');
  });
});
