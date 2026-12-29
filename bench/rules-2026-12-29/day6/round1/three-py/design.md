Chinese rings on one number: move 1 flips bit 1; move 0 flips the bit just above the lowest set bit (the flip is lost once it would reach bit 19). Start 0, win when only bit 18 is set.
Solutions are long because the reachable positions form a single path (the reflected Gray code on 18 rings), so you have to step through all 2^18 positions; both moves are needed, alternating.
Score 5957.795 (262143 moves / 44 tokens). A 43-token variant (draft_plus1.py, 6096.302) exists but one of its moves alone wins, so I did not submit it.
