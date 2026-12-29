def start():
    return 0, 0

def move(s, m):
    x, p = s
    return x + p % 3 * (m < 'b'), p + 1

def observe(s):
    return {'x': s[0] % 7}
