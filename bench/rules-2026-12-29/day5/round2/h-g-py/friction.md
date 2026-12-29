# Friction

- The traces only ever reached level 10, so they showed no upper cap; I had to spend a probe (u^30) to find the cap at 15.
- One probe holds at most 30 moves, so nothing past move 30 can be tested. A rule that kicks in later (a counter, a time-based change) would stay invisible. I assumed there is none, because nothing in 3×40 trace moves or 3 probes hinted at hidden state.
- I wasn't sure whether reaching the cap or the floor leaves hidden state behind (sticky walls, a delayed bounce). Probes 2 and 3 (pushing past 15 then going down, and d/u right at 15) showed it doesn't.
- The token count is opaque: three ways of writing the same clamp scored 50, 49 and 49, so shortening became trial and error with fit.
- My own slip: a stray `cat > /tmp/x` in a shell command sat waiting on stdin until the 120s timeout. It also briefly made an empty file outside the folder; I deleted it. The tools didn't cause this.
- fit leaves a __pycache__ folder in the work folder; I removed it.
