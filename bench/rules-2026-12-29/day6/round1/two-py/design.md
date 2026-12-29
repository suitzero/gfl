Lever Hanoi: Tower of Hanoi with 7 pegs in a row and 6 disks; move 0 makes the lever's move (the smallest disk not on the lever's end peg jumps to its partner peg), move 1 flips the lever.
The two lever rules trace the 7-ary reflected Gray code, so the whole 7^6-position state graph is one path; the rules alternate along it, so every step needs a lever flip too: shortest win = 2*(7^6-1) = 235296 moves.
Score: 235296 moves / 93 tokens = 2530.065 (235298 positions).
