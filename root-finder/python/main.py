# main.py: the part you actually run.
# It asks you a few questions, hands the math to single_var.py or two_var.py,
# then prints the roots and draws them.
# Tip: type powers as ^ or ** and put a * between numbers and letters (2*x, not 2x).

import numpy as np
import matplotlib.pyplot as plt

import single_var
import two_var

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
        roots = single_var.find_roots(f, a, b)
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
        roots = two_var.find_roots(f1, f2, xa, xb, ya, yb)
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
