import { createServer, type IncomingMessage } from 'node:http';
import type { AddressInfo } from 'node:net';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { clone, encodeScene, moveObject } from '../eval/scenes';
import { extractProgram, gradeAnswer } from './grade';
import { referenceSource, startSource, taskPrompt } from './prompt';
import { runModelTask } from './run';
import { buildSplit, commitment, type BenchFile } from './suite';
import type { Provider } from './models';

const file = JSON.parse(readFileSync('bench/spatial-v1/tasks.public.json', 'utf8')) as BenchFile;
const fence = (s: string) => `Here it is.\n\`\`\`gfl\n${s}\n\`\`\``;

describe('GFL-Spatial task set', () => {
  it('the committed public tasks are what the generator makes', () => {
    const built = buildSplit('public');
    expect(commitment(built)).toBe(commitment(file));
  }, 120_000);

  it('has 15 tasks in each of four tiers', () => {
    const counts: Record<string, number> = {};
    for (const t of file.tasks) counts[t.tier] = (counts[t.tier] ?? 0) + 1;
    expect(counts).toEqual({ t1: 15, t2: 15, t3: 15, t4: 15 });
  });

  it('every reference answer passes and every unchanged scene fails', () => {
    for (const t of file.tasks) {
      expect(gradeAnswer(t, fence(referenceSource(t))).pass, t.id).toBe(true);
      expect(gradeAnswer(t, fence(startSource(t))).pass, t.id).toBe(false);
    }
  }, 120_000);

  it('the held-out split depends on the secret and has the same shape', () => {
    const a = buildSplit('heldout', 7);
    expect(a.tasks.map((t) => t.tier)).toEqual(file.tasks.map((t) => t.tier));
    expect(a.tasks[0].id).toBe('h-t1-01');
    expect(commitment(a)).not.toBe(commitment(file));
  }, 120_000);
});

describe('grading', () => {
  it('finds the program in a reply', () => {
    expect(extractProgram('```gfl\n(scene)\n```')).toBe('(scene)');
    expect(extractProgram('first ```\n(scene 1)\n``` then ```lisp\n(scene 2)\n```')).toBe('(scene 2)');
    expect(extractProgram('(scene (camera))')).toBe('(scene (camera))');
    expect(extractProgram('no code here')).toBeNull();
  });

  it('names the failure', () => {
    const t = file.tasks[0];
    expect(gradeAnswer(t, 'I cannot do this').failure).toBe('no-program');
    expect(gradeAnswer(t, fence('(scene (camera :position [1 2')).failure).toBe('invalid');
    const recolored = referenceSource(t).replace(`"${t.scene.objects[0].color}"`, '"black"');
    expect(gradeAnswer(t, fence(recolored)).failure).toBe('lost-object');
  });

  it('calls a right-looking but sunk answer a shortcut', () => {
    const t = file.tasks.find((x) => x.tier === 't3')!;
    const sunk = clone(t.solved);
    const moved = t.solved.objects.find((o, i) => JSON.stringify(o) !== JSON.stringify(t.scene.objects[i]))!;
    moveObject(sunk.objects.find((o) => o.id === moved.id)!, [0, -0.03 * t.spec.scale, 0]);
    const g = gradeAnswer(t, fence(encodeScene(sunk, 'decimal')));
    expect(g.pass).toBe(false);
    expect(g.failure).toBe('shortcut');
  });
});

/** A fake API that answers with the unchanged scene first, then the reference answer, in each provider's format. */
async function fakeApi(provider: Provider, answers: string[]): Promise<{ url: string; bodies: any[]; close: () => void }> {
  const bodies: any[] = [];
  const read = (req: IncomingMessage) => new Promise<string>((ok) => { let s = ''; req.on('data', (c) => (s += c)); req.on('end', () => ok(s)); });
  const server = createServer(async (req, res) => {
    const body = JSON.parse(await read(req));
    bodies.push({ path: req.url, headers: req.headers, body });
    const text = fence(answers[Math.min(bodies.length - 1, answers.length - 1)]);
    const reply = provider === 'anthropic'
      ? { content: [{ type: 'text', text }], usage: { input_tokens: 10, output_tokens: 5 } }
      : provider === 'gemini'
        ? { candidates: [{ content: { parts: [{ text }] } }], usageMetadata: { promptTokenCount: 10, candidatesTokenCount: 5 } }
        : { choices: [{ message: { content: text } }], usage: { prompt_tokens: 10, completion_tokens: 5 } };
    res.setHeader('content-type', 'application/json');
    res.end(JSON.stringify(reply));
  });
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const port = (server.address() as AddressInfo).port;
  return { url: `http://127.0.0.1:${port}`, bodies, close: () => server.close() };
}

describe('runner', () => {
  const t = file.tasks.find((x) => x.kind === 'match')!;
  for (const provider of ['anthropic', 'openai', 'gemini', 'compatible'] as Provider[]) {
    it(`talks to ${provider}: a failed answer gets a picture back, the second passes`, async () => {
      const api = await fakeApi(provider, [startSource(t), referenceSource(t)]);
      try {
        const { answers, error } = await runModelTask({ provider, model: 'm', baseUrl: api.url, apiKey: 'k', maxTokens: 100 }, 'feedback', t);
        expect(error).toBeUndefined();
        expect(answers.map((a) => a.pass)).toEqual([false, true]);
        expect(answers[0].inputTokens).toBe(10);
        expect(api.bodies).toHaveLength(2);
        const second = JSON.stringify(api.bodies[1].body);
        expect(second).toContain('FAIL. Picture 1 is the camera picture of your program');
        // Two pictures in the first turn (start, target) and one in the feedback turn.
        expect(second.match(/iVBOR/g)?.length).toBe(3);
      } finally {
        api.close();
      }
    });
  }

  it('the single setting stops after one answer', async () => {
    const api = await fakeApi('compatible', [startSource(t)]);
    try {
      const { answers } = await runModelTask({ provider: 'compatible', model: 'm', baseUrl: api.url, maxTokens: 100 }, 'single', t);
      expect(answers).toHaveLength(1);
      expect(answers[0].failure).toBe('picture');
    } finally {
      api.close();
    }
  });

  it('a picture task tells the model the target is Picture 2', () => {
    const p = taskPrompt(t);
    expect(p.pictures.map((x) => x.name)).toEqual(['start.png', 'target.png']);
    expect(p.text).toContain('Picture 2');
    expect(p.text).not.toContain('target.png');
  });
});
