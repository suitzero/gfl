"""Grade the guess round (day 9): the skip formula at 132 held-out sizes (exact counts from gfl rules sweep,
truth/skip.json), the one-way Hanoi formula at n = 1..60 and its four values (truth/oneway.json, from the
recurrence that search confirms to n = 14), and the length of everything each agent wrote.
Run from the repo root: python3 -I -B bench/rules-2026-12-30/guess/grade.py"""
import json, os, subprocess
from math import factorial, gcd
D = 'bench/rules-2026-12-30/guess'
skip = json.load(open(f'{D}/truth/skip.json'))
oneway = json.load(open(f'{D}/truth/oneway.json'))
def ev(f, env):
    try: return eval(f, {'__builtins__': {}}, dict(env, factorial=factorial, gcd=gcd))
    except Exception: return None
def tokens(paths):
    return sum(int(subprocess.run(['node', 'dist-cli/gfl.js', 'rules', 'tokens', p], capture_output=True, text=True).stdout.split()[0]) for p in paths)
rows = []
for run in sorted(os.listdir(f'{D}/runs')):
    d = f'{D}/runs/{run}'
    a = json.load(open(f'{d}/answers.json'))
    s = sum(1 for t in skip if a.get('skip') and ev(a['skip'], t['params']) == int(t['reachable']['value']))
    o = sum(1 for n, v in oneway.items() if a.get('oneway') and ev(a['oneway'], {'n': int(n)}) == v)
    vals = sum(1 for n in ('14', '18', '22', '30') if int(a.get('oneway_values', {}).get(n, -1)) == oneway[n])
    ext = '.gfl' if run.endswith('gfl') else '.py'
    files = sorted(os.path.join(d, x) for x in os.listdir(d) if x.endswith(ext))
    rows.append({'run': run, 'skip': f'{s}/{len(skip)}', 'oneway': f'{o}/{len(oneway)}', 'values': f'{vals}/4', 'files': len(files), 'tokens': tokens(files)})
print('| run | skip formula at held-out sizes | one-way formula, n = 1..60 | values at 14, 18, 22, 30 | files | tokens written |\n|---|---|---|---|---|---|')
for r in rows: print(f"| {r['run']} | {r['skip']} | {r['oneway']} | {r['values']} | {r['files']} | {r['tokens']} |")
json.dump(rows, open(f'{D}/results.json', 'w'), indent=1)
