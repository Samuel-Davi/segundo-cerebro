import { sampleOutputSchema } from '../testing/sample-output-schema';
import { LlmError } from './llm-provider';
import { parseStructured } from './parse-structured';

const valid = { complexity: 3, estimatedMinutes: 60, splittable: true, rationale: 'ok' };

describe('parseStructured', () => {
  it('parses and validates plain JSON', () => {
    expect(parseStructured(JSON.stringify(valid), sampleOutputSchema)).toEqual(valid);
  });

  it('accepts a fenced JSON block', () => {
    expect(
      parseStructured('```json\n' + JSON.stringify(valid) + '\n```', sampleOutputSchema),
    ).toEqual(valid);
  });

  it.each([[''], [undefined], [null], ['   ']])('rejects an empty response (%p)', (text) => {
    expect(() => parseStructured(text, sampleOutputSchema)).toThrow(LlmError);
  });

  it('rejects malformed JSON', () => {
    expect(() => parseStructured('{"complexity": 3', sampleOutputSchema)).toThrow(
      expect.objectContaining({ kind: 'VALIDATION' }),
    );
  });

  it('lists schema issues so they can be fed back to the model', () => {
    try {
      parseStructured(
        JSON.stringify({ ...valid, complexity: 9, rationale: '' }),
        sampleOutputSchema,
      );
      throw new Error('should have thrown');
    } catch (error) {
      expect(error).toBeInstanceOf(LlmError);
      const issues = (error as LlmError).issues;
      expect(issues).toHaveLength(2);
      expect(issues[0]).toMatch(/^complexity: /);
    }
  });
});
