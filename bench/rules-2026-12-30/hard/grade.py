"""Grade the hard round (day 11): nine exact values at sizes too big to search (truth/truth.json, from
recurrences checked against search and, for the board, a transfer matrix), and the length of what each agent wrote.
Run from the repo root: python3 -I -B bench/rules-2026-12-30/hard/grade.py"""
import json, os, subprocess
D = 'bench/rules-2026-12-30/hard'
truth = json.load(open(f'{D}/truth/truth.json'))
key = {'ring': 'ring', 'hanoi': 'hanoi', 'board': 'strip'}
def tokens(paths):
    return sum(int(subprocess.run(['node', 'dist-cli/gfl.js', 'rules', 'tokens', p], capture_output=True, text=True).stdout.split()[0]) for p in paths)
rows = []
for run in sorted(os.listdir(f'{D}/runs')):
    d = f'{D}/runs/{run}'
    a = json.load(open(f'{d}/answers.json'))
    ok = {g: sum(1 for k, v in a.get(g, {}).items() if int(v) == truth[key[g]][k]) for g in key}
    ext = '.gfl' if run.endswith('gfl') else '.py'
    files = sorted(os.path.join(d, x) for x in os.listdir(d) if x.endswith(ext))
    rows.append({'run': run, **{g: f'{ok[g]}/3' for g in key}, 'files': len(files), 'tokens': tokens(files)})
print('| run | ring | hanoi | board | files | tokens written |\n|---|---|---|---|---|---|')
for r in rows: print(f"| {r['run']} | {r['ring']} | {r['hanoi']} | {r['board']} | {r['files']} | {r['tokens']} |")
json.dump(rows, open(f'{D}/results.json', 'w'), indent=1)
