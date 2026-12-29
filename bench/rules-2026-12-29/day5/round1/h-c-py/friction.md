# Friction

- The fit command reports only a match count, not the token length the grader uses, so I could not measure how much shortening the rules helped.
- The traces showed each move giving the same XOR every time (pi flips bits i and i+1, cyclic). I only had to decide whether some hidden state (a move counter, history) changes this after a while.
- Probes are capped at 30 moves from the start, shorter than the 40-move traces, so behaviour after move 40 (if graded runs are longer) cannot be tested at all.
- I used 3 probes: 30x p1, 30x p5 and 30 random moves. All matched pure XOR, so I decided there is no hidden state and stopped there.
- Only even-parity states can be reached (16 of 32), and the traces visit almost all of them, so I could not see behaviour from odd-parity states. Those states can't be reached from the start anyway.
- Python itself caused no problems. The trick s[i-4] for the cyclic neighbour saves tokens but is less readable than (i+1)%5.
