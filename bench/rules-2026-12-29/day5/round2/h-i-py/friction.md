# Friction

- Probes play at most 30 moves from the start, but grading uses 200-move runs: I cannot check for any slow counter (e.g. something that kicks in after 50+ moves); I assumed none exists since nothing in 270 observed moves hinted at one.
- A 31-move probe errored ("at most 30 moves") instead of truncating; unclear from the output whether the failed call counted against the 20-probe budget (probes.log shows it did not get logged).
- The probe output is a table, not JSON; to compare against my model I had to read probes.log instead, which is fine but undocumented in task.md.
- Traces alone were ambiguous between "3rd consecutive k is a no-op" and other explanations (e.g. a global k counter mod something); a k^30 probe and a mixed-run probe settled it: the skip depends on the run of consecutive k's, and w resets the run.
- Token count of the fit tool uses an unstated tokenizer, so shortening was trial and error (`m > 'k'` vs `m == 'w'` made no difference).
- Only a single bit (lamp) is observed, so the hidden run counter can only be inferred indirectly; I could not rule out that w has some effect beyond resetting the run that never shows in the lamp.
