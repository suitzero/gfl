# Writes answers.json: TopSpin formula (checked by topspin.py BFS and ss.py Schreier-Sims up to n=20)
# and the 8-puzzle laws (from puzzle.py).
import json, subprocess, ast, sys
from math import factorial
from ss import order, formula
from topspin import moves

expr = ("(factorial(n) if n % 2 == 1 else 2 * factorial(n // 2) ** 2) if w == 3 "
        "else (factorial(n) if n % 2 == 0 else factorial(n) // 2)")
for w in (3, 4):
    for n in range(6, 21):
        assert eval(expr, {"factorial": factorial, "n": n, "w": w}) == formula(n, w)
out = subprocess.run([sys.executable, "puzzle.py"], capture_output=True, text=True).stdout
laws = ast.literal_eval(out.split(" ", 1)[1])
json.dump({"topspin": expr, "laws": laws}, open("answers.json", "w"), indent=1)
print(open("answers.json").read())
