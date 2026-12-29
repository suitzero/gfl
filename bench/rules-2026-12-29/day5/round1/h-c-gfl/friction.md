# Friction

- No way to diff consecutive observations in the tool: I read the XOR masks (p1=11000, p2=01100, p3=00110, p4=00011, p5=10001) off the traces by hand.
- `fit` reports only a match count, not a token count, so I could not compare (not x) vs (- 1 x) vs `:mod 2` + (+ x 1) on length without guessing; I chose (not x) as fewest tokens by eye.
- Unsure whether any move had a hidden guard or hidden counter that random traces miss; all 120 trace moves fit an unconditional ring toggle, and I spent one probe (repeated and reversed sequences, 30 moves) to confirm self-inverse and order-independence; it matched, so I stopped there.
- No hidden state was needed: every move was explained by the 5 visible bits alone, so I added none.
