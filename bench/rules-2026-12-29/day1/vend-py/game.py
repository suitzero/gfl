"""Vending machine: rules only."""

MAX_CREDIT = 30
PRICE = 15


def start():
    return (0, 5)  # (credit, stock)


def move(state, name):
    credit, stock = state
    if name == 'n':
        return (min(credit + 5, MAX_CREDIT), stock)
    if name == 'd':
        return (min(credit + 10, MAX_CREDIT), stock)
    if name == 'r':
        return (0, stock)
    if name == 'p':
        if credit >= PRICE and stock > 0:
            return (credit - PRICE, stock - 1)
        return state
    raise ValueError(name)


def observe(state):
    return {'credit': state[0], 'stock': state[1]}


def won(state):
    return state[1] == 0
