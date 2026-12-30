# A dial with 299993 notches (a prime, so no two notches behave alike).
# Two levers: "double" (times two) and "triple" (times three, plus one), both wrapping around.
# Turn the dial from notch 1 to notch 208978.
MOVES = ["double", "triple"]

def start():
    return 1

def move(x, name):
    return x * 2 % 299993 if name == "double" else (x * 3 + 1) % 299993

def won(x):
    return x == 208978
