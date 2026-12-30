import { describe, expect, it } from 'vitest';

describe('the design sheet lists the language as it is (day 29)', () => {
  it('names every operator and reduction the rules language has', async () => {
    const { designSheet } = await import('./task');
    const { RULE_OPERATORS, RULE_REDUCTIONS } = await import('./lang');
    const sheet = designSheet('anything', 'game', 'gfl', 300_000, { runs: 1, length: 1 } as never, 9);
    for (const op of [...RULE_OPERATORS, ...RULE_REDUCTIONS]) expect(sheet).toContain(op);
  });
});
