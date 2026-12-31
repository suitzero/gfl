#!/usr/bin/env python3
"""Compare two remeasures of the saved games (outputs of `gfl rules depth ... --round 9`).

Day 71: a new kind of question pushed older pointer questions past their cap and reopened red team 9's hole
(0 -> 7.26); the per-game diff showed it among twenty small honest moves. This prints the moves and fails
(exit 1) when a red-team game rises above 3 bits, or by more than a bit where it already stood higher (two
were kept as weak holes, at 3.9 and 5.6).

    python3 compare.py before.txt after.txt
"""
import re
import sys


def load(path):
    scores = {}
    for line in open(path):
        m = re.match(r'(\S+): score ([\d.]+);', line)
        if m:
            scores[m[1].replace('rules-2026-12-30/', '')] = float(m[2])
    return scores


before, after = load(sys.argv[1]), load(sys.argv[2])
bad = False
for name, score in after.items():
    old = before.get(name)
    if old is None or abs(old - score) > 0.005:
        print(f'{name:50s} {"new" if old is None else f"{old:5.2f}"} -> {score:5.2f}')
    if name.startswith('red-team/') and score > max(3.0, (old or 0) + 1.0):
        print(f'  a closed hole is open again: {name} scores {score:.2f}')
        bad = True
print(f'{len(after)} games, {sum(1 for n in after if n in before and abs(before[n] - after[n]) > 0.005)} moved')
sys.exit(1 if bad else 0)
