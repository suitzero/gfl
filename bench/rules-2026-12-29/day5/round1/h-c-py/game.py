# Move pi toggles bits i and i+1, wrapping round (p5 toggles b5 and b1).
# State is the 5 bits; observed values are the bits themselves.
def start():
    return [1, 0, 0, 1, 0]

def move(s, m):
    i = int(m[1]) - 1
    s = s[:]
    s[i] ^= 1
    s[i - 4] ^= 1
    return s

def observe(s):
    return {"b%d" % (i + 1): v for i, v in enumerate(s)}
