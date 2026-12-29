# n counts i moves mod 12; r resets to 0.
def start():
    return 0

def move(s, m):
    return (s + 1) % 12 * (m == 'i')

def observe(s):
    return {'n': s}
