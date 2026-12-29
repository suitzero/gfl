# friction.md — game h-l (Python)

- Probes start from the initial state and cap at 30 moves, so nothing past move 30 can be tested; graded runs are 200 moves, so a late-game change (counter threshold, new phase) would stay invisible. I assumed none exists.
- First guess (a hidden counter s with x = floor(s/D) mod 7) fit nothing; brute force over it wasted time. The working idea came from reading runs of consecutive a's by eye (increments 0,1,2 repeating) rather than from a tool.
- No tool to diff my model's output against a trace step by step; `fit` gives only the first mismatch, so I wrote my own loop in study.py for the brute-force search.
- Unsure whether p is "total moves mod 3" or "a and b each advance a separate phase"; they are the same rule here (both moves add 1), and probes b^29 a, (b a a)^10 and a mixed sequence agreed.
- Unsure whether x is truly mod 7 or saturates/resets differently; every wrap seen (6->0, 6->1, 5->0) matched mod 7.
- Token counting is opaque: I had to try variants (bounded vs unbounded state, `m == 'a'` vs `m < 'b'`) to see what is shorter (69 -> 60 -> 57).
- Not documented whether `fit` rereads probes.log on every run; I checked by running it after new probes and its move count went up (120 -> 210 -> 270).
