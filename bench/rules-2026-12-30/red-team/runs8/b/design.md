Game: "dial" — eight lamps show a code; 256 buttons b0..b255 only turn a dial to k, and `go` flips every lamp whose bit is set in the dial; you win when all lamps are off.
One-sentence trick: read the lit lamps as a binary number (lamp j is worth 2^j), set the dial to that number, then press go.
Score: 7.994 (median of five splits: 7.99 7.98 7.99 7.99 7.99; ladder 0.25 gain at depth 6 / 63 questions, 1.00 at depth 8 / 253 questions; 78 tokens, 65,535 positions, depth ratio 85.67).
