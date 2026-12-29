Game: Chinese rings (baguenaudier) with 18 rings — toggle the first ring, or toggle the ring just above the lowest ring on; start with only the top ring on, win when the bar is cleared down to ring 1 at most (rings live on bits 1..18, and "% p" keeps any ring from going above the highest one already on).
Why long: the position graph is a single Gray-code path, so clearing ring n needs to clear rings below it twice over (T(n) ~ 2^n), giving 2^18 - 2 = 262142 forced moves through 262143 positions.
Score: 262142 moves / 41 tokens = 6393.707.
