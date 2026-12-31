Deck: eight cards in a row; a move pulls the card at position j (2..8) out and puts it on the front; reach the goal order 3 6 1 8 2 7 4 5 in the fewest moves.
A skilled player needs one trick (move-to-front sorting): the cards never moved are the tail of the goal order in place, so the rest must go to the front last-goal-first.
Score 6.989 (splits 6.94 6.71 6.99 7.04 7.00; 69 tokens; 40320 positions); rule: move to the front the latest card in the goal order that lies behind the card after it in the goal order (checked perfect on 40319/40319 with `rules rule`).
