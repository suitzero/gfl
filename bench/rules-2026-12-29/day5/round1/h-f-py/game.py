# state: (pos, dir); f steps pos by dir clamped to [0,4]; t flips dir
def start():
    return 0, 1

def move(s, m):
    p, d = s
    return (min(4, max(0, p + d)), d) if m == 'f' else (p, -d)

def observe(s):
    return {'pos': s[0]}
