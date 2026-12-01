# Two-variable root finder: bisection on grid cells to narrow, then Newton-Raphson.

MAX_ERROR = 1.0  # stop when the error is below 1 %
GRID = 20        # window is cut into GRID x GRID cells
BISECTIONS = 3   # bisection steps before switching to Newton


def changes_sign(f, x0, x1, y0, y1):
    corners = [f(x0, y0), f(x1, y0), f(x0, y1), f(x1, y1)]
    return min(corners) <= 0 <= max(corners)


def is_bracket(f1, f2, cell):
    return changes_sign(f1, *cell) and changes_sign(f2, *cell)


def bisect(f1, f2, cell):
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
    if abs(new) > 1e-3:
        return abs((new - old) / new) * 100 < MAX_ERROR
    return abs(new - old) < 1e-6   # root is near zero: stop when the change is tiny


def newton(f1, f2, x, y):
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


def find_roots(f1, f2, xa, xb, ya, yb):
    """Return a list of (x, y) roots of f1 = 0 and f2 = 0 inside the window."""
    roots = []
    hx = (xb - xa) / GRID
    hy = (yb - ya) / GRID
    for i in range(GRID):
        for j in range(GRID):
            cell = (xa + i * hx, xa + (i + 1) * hx, ya + j * hy, ya + (j + 1) * hy)
            if not is_bracket(f1, f2, cell):
                continue
            x, y = bisect(f1, f2, cell)
            root = newton(f1, f2, x, y)
            if root is None:
                continue
            x, y = root
            inside = xa <= x <= xb and ya <= y <= yb
            new = all(abs(x - u) > 1e-3 or abs(y - v) > 1e-3 for u, v in roots)
            if inside and new:
                roots.append((x, y))
    return roots


if __name__ == '__main__':
    f1 = lambda x, y: y - x
    f2 = lambda x, y: x**2 + y**2 - 2
    print(find_roots(f1, f2, -2, 2, -2, 2))   # expect (-1, -1) and (1, 1)
