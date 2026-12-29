# state: (floor, door); door 1 = open
def start():
    return (0, 0)

def move(s, m):
    f, d = s
    if m == 'o':
        return (f, 1 - d)
    if d:
        return s
    return (min(4, max(0, f + (m == 'u') - (m == 'd'))), d)

def observe(s):
    return {'floor': s[0], 'door': s[1]}
