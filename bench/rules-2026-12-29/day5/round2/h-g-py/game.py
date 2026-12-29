# level: u adds 1, d subtracts 1, clamped to 0..15
def start():
    return 0

def move(s, m):
    return min(15, max(0, s + (m > 'd' or -1)))

def observe(s):
    return {'level': s}
