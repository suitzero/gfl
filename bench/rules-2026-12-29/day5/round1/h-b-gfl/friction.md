# Friction

- task.md says `r^12` repetition works "on the command line", but `rules probe --moves u^30` fails with "Not a move: u^30"; had to type out 30 `u`s by hand (the failed call was not counted as a probe, as far as probes.log shows).
- No way to list or summarise traces with the CLI (e.g. show only the moves where an observed value changed); I read the raw traces.json by eye, and on the first pass I miscounted the index alignment and briefly believed in a one-move lag / auto-closing door.
- Traces never went above floor 4 and never showed the door left open long, so the top floor and "no auto-close" were unknowns; settled with probes (u x30 caps at 4; door stayed open for 27 moves of u/d).
- Still unsure whether anything depends on longer histories (e.g. a timer longer than ~27 moves, or o behaving differently after many presses); traces plus probes show nothing of the kind, so I chose the simplest rules.
- No token counter in `fit`, so I could not compare rule lengths directly; chose the obviously short form.
