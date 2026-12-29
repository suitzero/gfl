# Friction — hidden game E

- I first misaligned moves with observations when tabulating by hand (shifted the move list by one), which made it look like there was hidden state; a tool that prints the traces as aligned "before / move / after" rows would have prevented that.
- task.md says `r^12` repetition works "on the command line", but `rules probe h-e --moves j^30` fails with "Not a move: j^30"; I had to spell out 30 moves via shell printf. (The failed calls did not create probes.log, so they seem not to have counted.)
- No built-in digit extraction: reading base-3 digits needs `(mod (floor (/ v 3)) 3)`; a `digit` operator or integer division (`div`) would be shorter.
- No way to ask the tool to compare my game's output against a trace and show the first mismatching row (fit only gives a count); not needed here since everything matched, but it would matter for a harder game.
- Uncertainty: traces + 2 probes (30× j, 30× i) all fit v mod 27 with i:+1, j:+4. I could not rule out behaviour that only shows up after more than 40 moves or in states the random runs skip, but all 27 values were visited and wraparound occurred many times, so I stopped at 2 probes.
