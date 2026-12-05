# Root Finder, ME 318M Team 26.
# The whole program in one file. It has three sections:
#   1. single variable  - roots of one polynomial
#   2. two variables    - where two equations are both true
#   3. input and plots  - the questions you answer and the picture you get
# The idea everywhere: a few bisection steps to get close, then Newton-Raphson
# to finish, stopping once the error is under 1%.
# Run it with:  python main.py   (needs numpy and matplotlib)

import numpy as np
import matplotlib.pyplot as plt

# Settings. Change these if you want to experiment.
MAX_ERROR = 1.0  # stop when the error is below 1 %
STEPS = 200      # single variable: how many pieces the window is cut into
GRID = 20        # two variables: window is cut into GRID x GRID cells
BISECTIONS = 3   # bisection steps before switching to Newton


# ================================================================
# 1. SINGLE VARIABLE
# Walk along the x range in small steps. If f flips sign, a root is in
# that step. If the slope flips sign right where f is 0, that's a
# repeated root that touches the axis without crossing it.
# ================================================================

def derivative(f, x):
    # Slope from a tiny step either side of x. No calculus by hand needed.
    h = 1e-5
    return (f(x + h) - f(x - h)) / (2 * h)


def bisect(g, lo, hi):
    # Halve the step a few times, keeping the half where the sign flips.
    for i in range(BISECTIONS):
        mid = (lo + hi) / 2
        if g(lo) * g(mid) <= 0:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def newton(g, x):
    # Follow the tangent line down to zero until the error is under 1%.
    for i in range(50):
        slope = derivative(g, x)
        if slope == 0:
            break
        x_new = x - g(x) / slope
        if abs(x_new) > 1e-3:
            done = abs((x_new - x) / x_new) * 100 < MAX_ERROR
        else:
            done = abs(x_new - x) < 1e-6   # root is near zero: stop when the change is tiny
        x = x_new
        if done:
            break
    return x


def find_roots(f, a, b):
    """Return a list of (root, kind) in [a, b]. kind is 'crosses' or 'touches'."""
    df = lambda x: derivative(f, x)
    roots = []
    h = (b - a) / STEPS
    for i in range(STEPS):
        x0 = a + i * h
        x1 = x0 + h

        # f changes sign -> the curve crosses the axis in this step
        if f(x0) == 0:
            kind = 'crosses' if f(x0 - h) * f(x0 + h) < 0 else 'touches'
            roots.append((x0, kind))
        elif f(x0) * f(x1) < 0:
            x = newton(f, bisect(f, x0, x1))
            roots.append((x, 'crosses'))

        # f' changes sign -> turning point; if f is ~0 there, it touches the axis (repeated root)
        if df(x0) * df(x1) < 0:
            x = newton(df, bisect(df, x0, x1))
            if abs(f(x)) < 1e-6:
                roots.append((x, 'touches'))

    # remove duplicates
    unique = []
    for x, kind in roots:
        if all(abs(x - u) > 1e-3 for u, k in unique):
            unique.append((x, kind))
    return unique


# ================================================================
# 2. TWO VARIABLES
# Same plan, but in a box instead of on a line. Cut the box into a
# 20 x 20 grid. A cell is worth checking if both equations change sign
# across its corners. Shrink that cell, then let 2D Newton finish it.
# ================================================================

def changes_sign(f, x0, x1, y0, y1):
    # True if f is positive at some corner and negative at another.
    corners = [f(x0, y0), f(x1, y0), f(x0, y1), f(x1, y1)]
    return min(corners) <= 0 <= max(corners)


def is_bracket(f1, f2, cell):
    # Both curves pass through this cell, so they might cross in it.
    return changes_sign(f1, *cell) and changes_sign(f2, *cell)


def bisect2(f1, f2, cell):
    # cut the cell into 4 and keep a quarter where both functions still change sign
    for i in range(BISECTIONS):
        x0, x1, y0, y1 = cell
        xm = (x0 + x1) / 2
        ym = (y0 + y1) / 2
        quarters = [(x0, xm, y0, ym), (xm, x1, y0, ym), (x0, xm, ym, y1), (xm, x1, ym, y1)]
        good = [q for q in quarters if is_bracket(f1, f2, q)]
        if not good:
            break
        cell = good[0]
    x0, x1, y0, y1 = cell
    return (x0 + x1) / 2, (y0 + y1) / 2


def small_error(new, old):
    # The same 1% rule as section 1, just reused for x and y.
    if abs(new) > 1e-3:
        return abs((new - old) / new) * 100 < MAX_ERROR
    return abs(new - old) < 1e-6   # root is near zero: stop when the change is tiny


def newton2(f1, f2, x, y):
    # Newton with two unknowns: the Jacobian tells us how f1 and f2
    # change when x or y moves, so we can step both at once.
    h = 1e-6
    for i in range(50):
        # Jacobian by finite differences
        a = (f1(x + h, y) - f1(x - h, y)) / (2 * h)
        b = (f1(x, y + h) - f1(x, y - h)) / (2 * h)
        c = (f2(x + h, y) - f2(x - h, y)) / (2 * h)
        d = (f2(x, y + h) - f2(x, y - h)) / (2 * h)
        det = a * d - b * c
        if det == 0:
            return None
        # solve J * [dx, dy] = -[f1, f2]
        dx = -(d * f1(x, y) - b * f2(x, y)) / det
        dy = -(a * f2(x, y) - c * f1(x, y)) / det
        x_new, y_new = x + dx, y + dy
        done = small_error(x_new, x) and small_error(y_new, y)
        x, y = x_new, y_new
        if done:
            return x, y
    return None


def find_roots2(f1, f2, xa, xb, ya, yb):
    """Return a list of (x, y) roots of f1 = 0 and f2 = 0 inside the window."""
    roots = []
    hx = (xb - xa) / GRID
    hy = (yb - ya) / GRID
    for i in range(GRID):
        for j in range(GRID):
            cell = (xa + i * hx, xa + (i + 1) * hx, ya + j * hy, ya + (j + 1) * hy)
            if not is_bracket(f1, f2, cell):
                continue
            x, y = bisect2(f1, f2, cell)
            root = newton2(f1, f2, x, y)
            if root is None:
                continue
            x, y = root
            inside = xa <= x <= xb and ya <= y <= yb
            new = all(abs(x - u) > 1e-3 or abs(y - v) > 1e-3 for u, v in roots)
            if inside and new:
                roots.append((x, y))
    return roots


# ================================================================
# 3. INPUT AND PLOTS
# The part you talk to: asks questions, runs the math above, prints and plots.
# Tip: type powers as ^ or ** and put a * between numbers and letters (2*x, not 2x).
# ================================================================

# Words you're allowed to use when typing a function, like sin(x) or exp(y).
NAMES = {'sin': np.sin, 'cos': np.cos, 'tan': np.tan, 'exp': np.exp,
         'log': np.log, 'sqrt': np.sqrt, 'pi': np.pi, 'e': np.e}


def make_function(text, variables):
    # Python doesn't know what "x^2 + y^2 = 2" means, so we clean it up first:
    # ^ becomes **, and "left = right" becomes "left - right" (a root is where that's 0).
    text = text.replace('^', '**')
    if '=' in text:
        left, right = text.split('=')
        text = f'({left}) - ({right})'
    if variables == 'x':
        return lambda x: eval(text, NAMES, {'x': x})
    return lambda x, y: eval(text, NAMES, {'x': x, 'y': y})


def run_single():
    # One equation, one unknown. The project says polynomials only here,
    # so if someone types sin or exp we stop them right away.
    text = input('f(x) = ')
    if any(name in text for name in ['sin', 'cos', 'tan', 'exp', 'log', 'sqrt']):
        print('Single variable mode is polynomials only.')
        return
    f = make_function(text, 'x')

    # You get three tries to pick a range that actually has roots in it.
    for attempt in range(3):
        a = float(input('x from: '))
        b = float(input('x to:   '))
        roots = find_roots(f, a, b)
        if roots:
            break
        print(f'No roots found. Try a new interval ({attempt + 1} of 3).')

    # "crosses" = the curve goes through zero, "touches" = a repeated root that just kisses it.
    for x, kind in roots:
        print(f'  x = {x:.6g}  ({kind})')

    # Draw the curve in blue, the x-axis in gray, and the roots as orange dots.
    xs = np.linspace(a, b, 500)
    plt.plot(xs, f(xs), color='C0', label=f'f(x) = {text}')
    plt.axhline(0, color='gray')
    plt.plot([x for x, k in roots], [0] * len(roots), 'o', color='C1', label='roots')
    plt.legend()
    plt.show()


def run_two():
    # Two equations, two unknowns. Anything goes here: sin, exp, circles, whatever.
    text1 = input('Equation 1: ')
    text2 = input('Equation 2: ')
    f1 = make_function(text1, 'xy')
    f2 = make_function(text2, 'xy')

    # Same three-strikes rule, but now the window is a box in x and y.
    for attempt in range(3):
        xa, xb = float(input('x from: ')), float(input('x to:   '))
        ya, yb = float(input('y from: ')), float(input('y to:   '))
        roots = find_roots2(f1, f2, xa, xb, ya, yb)
        if roots:
            break
        print(f'No roots found. Try a new window ({attempt + 1} of 3).')

    # Each answer is a point where both equations are true at once.
    for x, y in roots:
        print(f'  (x, y) = ({x:.6g}, {y:.6g})')

    # Each equation is a curve; the roots are where the blue and orange curves cross (green dots).
    X, Y = np.meshgrid(np.linspace(xa, xb, 300), np.linspace(ya, yb, 300))
    plt.contour(X, Y, f1(X, Y), levels=[0], colors='C0')
    plt.contour(X, Y, f2(X, Y), levels=[0], colors='C1')
    plt.plot([x for x, y in roots], [y for x, y in roots], 'o', color='C2')
    plt.title(f'{text1}  (blue)    {text2}  (orange)')
    plt.gca().set_aspect('equal')
    plt.show()


# Start here: pick a mode and off it goes.
mode = input('Single variable (1) or two variables (2)? ')
if mode == '1':
    run_single()
else:
    run_two()
