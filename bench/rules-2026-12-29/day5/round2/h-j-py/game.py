# 6x6 grid (x, y in 0..5), start at (0,0); cell (4,3) is a solid block.
# State is a complex number x + y*1j; 1j**k for k = index in 'enws' gives the step.
# A move that would leave the grid or enter (4,3) leaves you where you are.
def start():
    return 0

def move(s, m):
    t = s + 1j ** 'enws'.find(m)
    return t if 0 <= t.real < 6 > t.imag >= 0 and t != 4+3j else s

def observe(s):
    return {'x': s.real, 'y': s.imag}
