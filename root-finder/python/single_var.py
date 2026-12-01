# Single-variable root finder: bisection to narrow, then Newton-Raphson.

MAX_ERROR = 1.0  # stop when the error is below 1 %
STEPS = 200      # how many pieces the search window is cut into
BISECTIONS = 3   # bisection steps before switching to Newton


def derivative(f, x):
    h = 1e-5
    return (f(x + h) - f(x - h)) / (2 * h)


def bisect(g, lo, hi):
    for i in range(BISECTIONS):
        mid = (lo + hi) / 2
        if g(lo) * g(mid) <= 0:
            hi = mid
        else:
            lo = mid
    return (lo + hi) / 2


def newton(g, x):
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


if __name__ == '__main__':
    f = lambda x: (x - 1)**2 * (x + 2)
    print(find_roots(f, -3, 3))   # expect -2 (crosses) and 1 (touches)
