# state: (lamp, run length of consecutive k mod 3); every 3rd k in a run is a no-op, w resets the run
def start(): return 0, 0
def move(s, m):
    l, r = s
    return (l, 0) if m > 'k' else (l ^ (r < 2), (r + 1) % 3)
def observe(s): return {'lamp': s[0]}
