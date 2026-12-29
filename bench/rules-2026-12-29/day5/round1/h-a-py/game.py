def start():
    return (0, 0)

def move(s, m):
    x, y = s
    return ((x + 1) % 5, y) if m == "a" else (x, (y + x) % 5)

def observe(s):
    return {"x": s[0], "y": s[1]}
