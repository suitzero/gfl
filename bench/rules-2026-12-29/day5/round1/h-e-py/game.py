# State: a counter mod 27, shown as its three base-3 digits (d1 lowest).
# i adds 1, j adds 4 (i.e. +1 to d1 and +1 to d2, with carries).
def start():
    return 0

def move(s, m):
    return (s + 1 + 3 * (m == 'j')) % 27

def observe(s):
    return {'d1': s % 3, 'd2': s // 3 % 3, 'd3': s // 9}
