What it is: a countdown lock of seven base-6 dials (d1..d7 start at 5, plus a fixed sentinel d8); move a ticks the odometer down by one with borrow, move b spins dial 1 back to 5; you win when every real dial reads 0.
Why solutions are long: a lowers the 7-digit base-6 number by exactly 1 and b only raises it, so the win needs 6^7 - 1 = 279,935 presses of a, nearly all of the 279,936 positions (it is a counter, so the solution is forced but trivial to find).
Score: 279935 moves / 69 tokens = 4057.0 (positions 279,936; 0 of 200 random games won).
