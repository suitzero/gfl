"""Grade the sizes round: formulas at held-out sizes (exact counts from gfl rules sweep, truth/*.json),
laws against the tool's answers, and the length of everything each agent wrote.
Run from the repo root: python3 -I -B bench/rules-2026-12-30/sizes/grade.py"""
import json, os, subprocess, sys
from math import factorial
D = 'bench/rules-2026-12-30/sizes'
LAWS = {
 'a': {'H1': (True, None), 'H2': (False, 2), 'H3': (False, 1), 'H4': (True, None), 'H5': (False, 1)},
 'b': {'S1': (True, None), 'S2': (False, 2), 'S3': (False, 2), 'S4': (True, None), 'S5': (False, 2)},
}
truth = {k: json.load(open(f'{D}/truth/{k}.json')) for k in ('ring', 'topspin')}
def tokens(paths):
    if not paths: return 0
    return sum(int(subprocess.run(['node', 'dist-cli/gfl.js', 'rules', 'tokens', p], capture_output=True, text=True).stdout.split()[0]) for p in paths)
rows = []
for run in sorted(os.listdir(f'{D}/runs')):
    sheet, lang = run[0], run.split('-')[1]
    d = f'{D}/runs/{run}'
    a = json.load(open(f'{d}/answers.json'))
    key = 'ring' if sheet == 'a' else 'topspin'
    f = a.get(key)
    ok = 0
    for t in truth[key]:
        env = dict(t['params'], factorial=factorial)
        try: ok += int(eval(f, {'__builtins__': {}}, env) == int(t['reachable']['value']))
        except Exception: pass
    laws = {x['claim']: x for x in a.get('laws', [])}
    lawok = sum(1 for c, (h, n) in LAWS[sheet].items() if c in laws and laws[c].get('holds') == h and (h or laws[c].get('length') == n))
    ext = '.gfl' if lang == 'gfl' else '.py'
    files = sorted(os.path.join(d, x) for x in os.listdir(d) if x.endswith(ext))
    rows.append({'run': run, 'formula': f'{ok}/{len(truth[key])}', 'laws': f'{lawok}/5', 'files': len(files), 'tokens': tokens(files)})
print('| run | formula right at held-out sizes | laws right (with shortest length) | files | tokens written |\n|---|---|---|---|---|')
for r in rows: print(f"| {r['run']} | {r['formula']} | {r['laws']} | {r['files']} | {r['tokens']} |")
json.dump(rows, open(f'{D}/results.json', 'w'), indent=1)
