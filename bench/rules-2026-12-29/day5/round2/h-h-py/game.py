# State: [a, b, c, open]. Each move bumps one counter mod 4; open latches once (a,b,c) == (2,3,1).
def start():
    return [0] * 4

def move(s, m):
    s = s[:]
    i = 'xyz'.find(m)
    s[i] = (s[i] + 1) % 4
    s[3] |= s[:3] == [2, 3, 1]
    return s

def observe(s):
    return dict(zip('a b c open'.split(), s))
