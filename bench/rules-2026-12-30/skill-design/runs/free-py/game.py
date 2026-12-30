# Bead necklace: eight beads 1..7 and a gap (0) sit on a ring of eight places.
# A move picks a distance d; the bead d places behind the gap (wrapping round
# the ring) jumps into the gap. Distances 1, 3, 4, 5, 7 = one, three or four
# places either way round. Win: the beads read 0 1 2 3 4 5 6 7 round the ring.
MOVES = 1, 3, 4, 5, 7
start = lambda: "67412305"
# swap the gap ("0") with the bead d places before it
move = lambda s, d: s.translate({48: (x := ord(s[s.find("0") - d])), x: 48})
# the only arrangement below "0123457" is "01234567"
won = lambda s: s < "0123457"
