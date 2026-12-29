Game: three numbers (countdown a, product b, level c). "d" lowers a by 1; "u", allowed once a < c, refills a from b, multiplies b by c and lowers c. You win when a and c are both 0.
Why long: the refills are 4, 4*8, 4*8*7, ... 4*8!, so every countdown is a factorial-sized block of single steps (total ~4*69281). u only fires near the bottom of each countdown, so no shortcut skips more than c-1 steps, and with c=0 u is dead, so the game is a finite near-chain (277,142 positions).
Score: 277115 moves / 49 tokens = 5655.4 (earlier drafts: mod-9 level counter 5334, f2-style 826).
