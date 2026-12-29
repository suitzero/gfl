N = 9
NAMES = [f"{r}{c}" for r in range(1, N + 1) for c in range(1, N + 1)]
LIT = {"11","12","14","15","16","19","25","27","28","32","33","36","38","41","43","45","46","47","49",
       "51","52","55","56","58","59","61","63","64","69","72","74","76","77","82","83","85","87","89",
       "91","94","95","96","99"}


def start():
    return frozenset(LIT)


def move(state, name):
    r, c = int(name[1]), int(name[2])
    s = set(state)
    for dr, dc in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1)):
        rr, cc = r + dr, c + dc
        if 1 <= rr <= N and 1 <= cc <= N:
            s ^= {f"{rr}{cc}"}
    return frozenset(s)


def observe(state):
    return {"c" + k: (1 if k in state else 0) for k in NAMES}


def won(state):
    return not state
