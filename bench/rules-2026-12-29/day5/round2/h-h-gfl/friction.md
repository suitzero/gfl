# friction

- Traces never showed open=1: 231 was one of 9 (a,b,c) combos the 3 runs never reached, so I had to list unseen combos by hand and spend probe 1 walking through all of them.
- No way to tell from traces whether open is a latch or a function of the position; probe 2 (revisit 231, leave it, come back) settled it as a latch that never resets.
- Unsure whether open depended on the path into 231; probes 1-3 entered it via z, x and y and all opened, so I treat it as position-only.
- Hidden state beyond (a,b,c,open) can't be ruled out; gaps reported all 381 (position, move) pairs of my rules tried after 17 probes, which is the best evidence available.
- `(move m :each [m k w] ...)` failed with "Move 'm' is defined twice"; the docs only show `take<h>`, and I had to guess that `<m>` alone builds the bare name x/y/z.
- A move's assignments only see the pre-move position, so "open when the new position is 231" has to be rewritten as a per-move predecessor test (the w column); a post-move hook or `:after` would be shorter and clearer.
- No tuple-valued :each column documented, so per-move target positions had to be packed into one number (a+4b+16c).
- `:mod 4` on the whole state form also applies to open; harmless here (0/1) but I'd have liked per-name :mod without a second state form.
- The gaps loop (run gaps, copy its probe, refit) was manual shell plumbing; a "probe the gaps" command would save effort.
