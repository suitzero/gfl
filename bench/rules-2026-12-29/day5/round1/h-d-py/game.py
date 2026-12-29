# s: swap middle two; c: rotate left
def start():
    return [1, 2, 3, 4]

def move(q, m):
    if m == 's':
        return [q[0], q[2], q[1], q[3]]
    return q[1:] + q[:1]

def observe(q):
    return dict(q1=q[0], q2=q[1], q3=q[2], q4=q[3])
