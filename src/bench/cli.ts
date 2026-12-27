/** `gfl bench ...`: build the task set, run models and baselines, set up agent folders, report. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { parseArgs } from 'node:util';
import { countTokens } from '../eval/tokens';
import { KEY_ENV, PROVIDERS, type ModelConfig, type Provider } from './models';
import { referenceSource, SETTINGS, startSource, taskPrompt, type Setting } from './prompt';
import { markdown, readResults, summarize, type Entry } from './report';
import { FAILURES } from './grade';
import { BASELINES, checkFolder, collectFolders, exportFolders, loadBench, runBaseline, runModel, type Baseline } from './run';
import { BENCH_VERSION, buildSplit, commitment, TIERS } from './suite';

const DIR = `bench/${BENCH_VERSION}`;

export const BENCH_USAGE = `Usage:
  gfl bench build [--out ${DIR}]                       write the public tasks (tasks.public.json) and the held-out commitment
          [--secret N --heldout <private file>]        also write the held-out tasks to a file kept out of the repository
  gfl bench run --provider ${PROVIDERS.join('|')} --model <id> [--setting single|feedback]
          [--tasks ${DIR}/tasks.public.json] [--out ${DIR}/results/<name>.jsonl] [--name <label>]
          [--base-url URL] [--max-tokens 16000] [--temperature T] [--concurrency 4] [--limit N]
                                                       call a model; the key comes from ${Object.values(KEY_ENV).join(', ')}
  gfl bench baseline ${BASELINES.join('|')} [--tasks ...] --out <rows.jsonl>
  gfl bench export --dir <folder> [--setting single|feedback] [--tasks ...] [--only id,id]   one folder per task, for agents
  gfl bench check <task folder>                        an agent's check in the feedback setting
  gfl bench collect --dir <folder> --model <label> --out <rows.jsonl>
  gfl bench report [--results ${DIR}/results] [--out ${DIR}] [--page public/bench]   leaderboard.json, results.md and the page's data
  gfl bench estimate [--tasks ...]                     tokens a model run sends and gets back, roughly

Settings: single (one answer) and feedback (up to 3 answers, each answer's picture shown after a FAIL).`;

const settingOf = (s: string | undefined): Setting => {
  const v = (s ?? 'single') as Setting;
  if (!SETTINGS.includes(v)) throw new Error(`--setting must be one of ${SETTINGS.join(', ')}`);
  return v;
};

export async function benchCommand(args: string[], log: (line: string) => void, cli: string): Promise<number> {
  const [sub, ...rest] = args;
  const { values, positionals } = parseArgs({
    args: rest, allowPositionals: true,
    options: {
      out: { type: 'string' }, secret: { type: 'string' }, heldout: { type: 'string' }, tasks: { type: 'string' },
      provider: { type: 'string' }, model: { type: 'string' }, name: { type: 'string' }, setting: { type: 'string' },
      'base-url': { type: 'string' }, 'max-tokens': { type: 'string' }, temperature: { type: 'string' },
      concurrency: { type: 'string' }, limit: { type: 'string' }, dir: { type: 'string' }, only: { type: 'string' }, results: { type: 'string' }, page: { type: 'string' },
    },
  });
  const tasksPath = values.tasks ?? join(DIR, 'tasks.public.json');

  if (sub === 'build') {
    const out = values.out ?? DIR;
    mkdirSync(out, { recursive: true });
    const pub = buildSplit('public');
    writeFileSync(join(out, 'tasks.public.json'), `${JSON.stringify(pub, null, 1)}\n`);
    log(`${pub.tasks.length} public tasks, sha256 ${commitment(pub)}`);
    if (values.secret) {
      const held = buildSplit('heldout', Number(values.secret));
      const hash = commitment(held);
      writeFileSync(join(out, 'heldout.sha256'), `${hash}  ${BENCH_VERSION} held-out tasks (sha256 of canonicalJson(tasks), see src/bench/suite.ts)\n`);
      if (values.heldout) {
        mkdirSync(dirname(resolve(values.heldout)), { recursive: true });
        writeFileSync(values.heldout, `${JSON.stringify(held, null, 1)}\n`);
      }
      log(`${held.tasks.length} held-out tasks, sha256 ${hash}`);
    }
    return 0;
  }
  if (sub === 'run') {
    const provider = values.provider as Provider;
    if (!PROVIDERS.includes(provider)) throw new Error(`--provider must be one of ${PROVIDERS.join(', ')}`);
    if (!values.model) throw new Error('run needs --model');
    const apiKey = process.env[KEY_ENV[provider]];
    if (!apiKey && provider !== 'compatible') throw new Error(`Set ${KEY_ENV[provider]} to run ${provider} models`);
    const config: ModelConfig = {
      provider, model: values.model, baseUrl: values['base-url'], apiKey,
      maxTokens: Number(values['max-tokens'] ?? 16000), temperature: values.temperature !== undefined ? Number(values.temperature) : undefined,
    };
    const setting = settingOf(values.setting);
    const file = loadBench(tasksPath);
    const name = values.name ?? values.model;
    const out = values.out ?? join(DIR, 'results', `${file.split}.${setting}.${name.replace(/[^\w.-]+/g, '_')}.jsonl`);
    const rows = await runModel(file, config, setting, out, {
      name, concurrency: Number(values.concurrency ?? 4), limit: values.limit ? Number(values.limit) : undefined, log,
    });
    log(`${rows.filter((r) => r.pass).length}/${rows.filter((r) => !r.error).length} passed; ${rows.filter((r) => r.error).length} broke and can be run again. Rows: ${out}`);
    return 0;
  }
  if (sub === 'baseline') {
    const which = positionals[0] as Baseline;
    if (!BASELINES.includes(which)) throw new Error(`baseline must be one of ${BASELINES.join(', ')}`);
    if (!values.out) throw new Error('baseline needs --out');
    const rows = runBaseline(loadBench(tasksPath), which, values.out, log);
    log(`${rows.filter((r) => r.pass).length}/${rows.length} passed`);
    return 0;
  }
  if (sub === 'export') {
    if (!values.dir) throw new Error('export needs --dir');
    const file = loadBench(tasksPath);
    const only = values.only?.split(',');
    const dirs = exportFolders(file, values.dir, settingOf(values.setting), cli, only ? file.tasks.filter((t) => only.includes(t.id)) : file.tasks);
    log(dirs.join('\n'));
    return 0;
  }
  if (sub === 'check') {
    if (!positionals[0]) throw new Error('check needs a task folder');
    log(checkFolder(positionals[0]));
    return 0;
  }
  if (sub === 'collect') {
    if (!values.dir || !values.model || !values.out) throw new Error('collect needs --dir, --model and --out');
    const rows = collectFolders(values.dir, values.model, values.out);
    log(`${rows.filter((r) => r.pass).length}/${rows.length} passed`);
    return 0;
  }
  if (sub === 'report') {
    const out = values.out ?? DIR;
    const entries = summarize(readResults(values.results ?? join(DIR, 'results')));
    const md = markdown(entries);
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, 'leaderboard.json'), `${JSON.stringify({ bench: BENCH_VERSION, tiers: TIERS.map(({ id, name, about, n }) => ({ id, name, about, n })), entries }, null, 1)}\n`);
    writeFileSync(join(out, 'results.md'), `${md}\n`);
    writePageData(entries, values.page ?? 'public/bench', tasksPath, out);
    log(md);
    return 0;
  }
  if (sub === 'estimate') {
    const file = loadBench(tasksPath);
    // Pictures: a 256 x 256 picture is about 90 tokens for Claude and 85 to 255 for the others; 150 is used here.
    const IMG = 150;
    let input = 0;
    let output = 0;
    for (const t of file.tasks) {
      const p = taskPrompt(t);
      input += countTokens(p.system) + countTokens(p.text) + IMG * p.pictures.length;
      output += countTokens(referenceSource(t)) + 100;
    }
    log(`${file.tasks.length} tasks, one answer each, without reasoning: about ${Math.round(input / 1000)}k tokens in and ${Math.round(output / 1000)}k out.`);
    log('The feedback setting sends the conversation again with each answer: up to about 3.5 times the input and 3 times the output.');
    log('Reasoning (thinking) tokens come on top of the output and are often 2 to 20 times the answer.');
    return 0;
  }
  log(BENCH_USAGE);
  return sub === undefined || sub === 'help' ? 0 : 1;
}



/** What bench.html shows: the leaderboard, the failure types and one example task per tier with its pictures. */
function writePageData(entries: Entry[], pageDir: string, tasksPath: string, benchDir: string): void {
  const file = loadBench(tasksPath);
  mkdirSync(pageDir, { recursive: true });
  const examples = TIERS.map((tier) => {
    const t = file.tasks.find((x) => x.tier === tier.id)!;
    for (const p of taskPrompt(t).pictures) writeFileSync(join(pageDir, `${t.id}-${p.name}`), p.png);
    return { id: t.id, tier: t.tier, kind: t.kind, instruction: t.instruction, source: startSource(t), pictures: taskPrompt(t).pictures.map((p) => `${t.id}-${p.name}`) };
  });
  const heldPath = join(benchDir, 'heldout.sha256');
  const data = {
    bench: BENCH_VERSION,
    tiers: TIERS.map(({ id, name, about, n }) => ({ id, name, about, n })),
    failures: FAILURES,
    publicSha256: commitment(file),
    heldoutSha256: existsSync(heldPath) ? readFileSync(heldPath, 'utf8').split(/\s/)[0] : null,
    entries: entries.map(({ inputTokens: _i, outputTokens: _o, ...e }) => e),
    examples,
    updated: new Date().toISOString().slice(0, 10),
  };
  writeFileSync(join(pageDir, `${BENCH_VERSION}.json`), `${JSON.stringify(data)}\n`);
}
