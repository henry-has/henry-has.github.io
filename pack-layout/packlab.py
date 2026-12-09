#!/usr/bin/env python3
"""
packlab.py: FSAE EV accumulator layout explorer (one file, no dependencies).

  python3 packlab.py                          # sweep all legal configs with the defaults below
  python3 packlab.py S_min=136 N_max=8 sort=mass
  python3 packlab.py only=7x20 SL=13.25 depth=78
  python3 packlab.py case=cf show=1           # detail + SES-style checks + top view for row 1

Every name in CFG can be overridden as key=value. Units: mm, kg, V, A, MPa.
Coordinates: X = module length (series groups), Z = stacking direction (cell axis),
Y = height. "rot" layouts turn some modules 90 deg so they sit beside a stack.
All checks are first-order hand-calc style, not a substitute for the SES/rules text.
"""
import math, sys, itertools

CFG = dict(
    # ---- cell (swap these for another cell) ----
    cell="RS50 21700", cell_d=21.35, cell_h=70.3, cell_m=0.0665,
    cell_ah=5.0, cell_vmax=4.2, cell_vnom=3.6, cell_vmin_load=3.0, cell_icont=70.0,
    # ---- electrical sweep ----
    P=3, S_min=120, S_max=160, N_min=4, N_max=10,     # N = number of identical modules
    p_max_kw=80.0,                                     # power cap for current check
    # ---- rules (FSAE EV; check the current rulebook) ----
    v_pack_max=600.0, v_mod_max=120.0, e_mod_max_MJ=6.0, m_mod_max=12.0,
    acc_long=40.0, acc_lat=40.0, acc_vert=20.0,        # g, container/module retention
    mount_rule="20:4,30:6,40:8,999:10",               # pack kg : min case mounts (CHECK RULES)
    frame_clear=25.0,                                  # case to frame
    # ---- cell layout inside a module ----
    layout="stagger",            # stagger (alternate groups offset ST/2) | inline (square grid)
    ST=36.12,                    # pitch between cells of one group (across height)
    SL=15.5,                     # pitch between groups (along length); 0 = tightest legal
    web=1.0,                     # min gap between cans (printed web), sets min centre distance
    # ---- module build-up ----
    depth=0,                     # module depth along cell axis; 0 = from stack-up below
    holder_lip=1.0, nickel=0.3, face_plate=2.5, face_tol=0.55,   # per face
    cc_end=3.15,                 # per end: current collector + insulation (this year ~20.7)
    rail_bot=3.35, top_stack=15.0,                               # below / above cell field
    # ---- bay clearances (module to case / internal wall) ----
    cl_end=3.5, cl_side=1.0, cl_bot=1.0, lid_gap=1.6,
    # ---- case ----
    case="al",                   # al | cf
    wall=2.3, floor=3.2, lid=2.3, wall_int=2.3, fr700=0.5, rho_al=2.68,
    al_E=69e3, al_sy=193.0,      # 5052-H32
    cf_E=45e3, cf_s=450.0, rho_cf=1.55, cf_hot=0.8,   # laminate, cf_hot = 60 C knock-down
    backing_t=2.0, backing_a=40.0, lid_bolt_pitch=100.0,
    # ---- mass adders ----
    holder_g_cell=6.0, ni_g_cell=2.0, rho_pc=1.2, cc_kg=0.15, bmb_kg=0.10,
    fixed_kg=3.0,                # ACU, HV parts, lid hardware, mounts not modelled
    # ---- structural checks ----
    K=0.577,                     # shear = K * yield
    mod_bolts=4, mod_bolt_As=20.1, bolt_sy=640.0,     # M6 8.8
    case_bolt_As=36.6,                                 # M8 8.8
    pc_sy=45.0,                                        # PC yield at 60 C
    # ---- layouts / envelope ----
    max_aspect=4.0,              # drop layouts longer than this x their width
    rot=1, rot_match=1, rot_waste=0.15,   # rot_match: stretch SL so rotated bay = k stack pitches
    env_X=0, env_Z=0, env_H=0,            # frame bay (inner); 0 = ignore
    # ---- output ----
    only="", sort="vol", top=40, show=0, mm_per_char=10.0,
)

# ------------------------------------------------------------------ helpers
def parse_args(argv):
    for a in argv:
        k, v = a.split("=", 1)
        if k not in CFG: sys.exit(f"unknown key {k}")
        t = type(CFG[k])
        CFG[k] = v if t is str else (int(float(v)) if t is int else float(v))

def cmin(c): return c["cell_d"] + c["web"]

def sl_min(c, ST):
    m = cmin(c)
    if c["layout"] == "inline": return m
    return max(math.sqrt(max(m*m - (ST/2)**2, 0)), m/2)

def pitch_ok(c, ST, SL):
    m = cmin(c) - 1e-6
    if ST < m: return False
    if c["layout"] == "inline": return SL >= m
    return math.hypot(SL, ST/2) >= m and 2*SL >= m

def module(c, G, SL=None):
    P, d, ST = c["P"], c["cell_d"], c["ST"]
    SL = SL if SL is not None else (c["SL"] or sl_min(c, ST))
    stag = c["layout"] == "stagger" and G > 1
    L = (G-1)*SL + d + 2*c["cc_end"]
    H = (P-1)*ST + (ST/2 if stag else 0) + d + c["rail_bot"] + c["top_stack"]
    T = c["depth"] or c["cell_h"] + 2*(c["holder_lip"]+c["nickel"]+c["face_plate"]+c["face_tol"])
    n = G*P
    face_area = L*H/1e6
    m = n*(c["cell_m"] + (c["holder_g_cell"]+c["ni_g_cell"])/1000) \
        + 2*face_area*c["face_plate"]*c["rho_pc"] + 2*c["cc_kg"] + c["bmb_kg"]
    return dict(G=G, SL=SL, L=L, H=H, T=T, m=m, ok=pitch_ok(c, ST, SL),
                bayL=L+2*c["cl_end"], bayT=T+2*c["cl_side"], bayH=H+c["cl_bot"]+c["lid_gap"])

def layouts(c, N, G):
    out = []
    wi = c["wall_int"] + 2*c["fr700"]
    m0 = module(c, G)
    for r in range(1, N+1):                     # r side by side (X) x n stacked (Z)
        if N % r: continue
        n = N//r; p = m0["bayT"] + wi
        X = r*m0["bayL"] + (r-1)*wi; Z = n*p - wi
        iw = r*(n-1)*m0["bayL"] + (r-1)*Z
        out.append((f"{r}x{n}", m0, X, Z, iw, [("g", r, n)]))
    if c["rot"]:
        for k in range(2, N):                   # k stacked + (N-k) rotated beside
            mm = N-k; mod = m0; p = mod["bayT"] + wi
            if c["rot_match"]:
                SL = (k*p - wi - 2*c["cl_end"] - 2*c["cc_end"] - c["cell_d"])/(G-1)
                if not pitch_ok(c, c["ST"], SL): continue
                mod = module(c, G, SL)
            Zs = k*p - wi
            if mod["bayL"] > Zs*(1+1e-9) and not c["rot_match"]:
                if (mod["bayL"]-Zs)/mod["bayL"] > c["rot_waste"]: continue
            if (Zs - mod["bayL"])/Zs > c["rot_waste"]: continue
            X = mod["bayL"] + mm*p; Z = max(Zs, mod["bayL"])
            iw = (k-1)*mod["bayL"] + (mm-1)*mod["bayL"] + Z
            out.append((f"{k}+{mm}rot", mod, X, Z, iw, [("r", k, mm)]))
    return out

def case_mass(c, X, Z, H, iw):
    Xo, Zo = X + 2*c["wall"], Z + 2*c["wall"]
    side, flr, inner = 2*(Xo+Zo)*H/1e6, Xo*Zo/1e6, iw*H/1e6
    if c["case"] == "al":
        t = lambda t_al: t_al
        rho = c["rho_al"]; backing = 0.0
    else:   # SES-style equivalence: match flexural stiffness AND strength of the Al plate
        s = c["cf_s"]*c["cf_hot"]
        t = lambda t_al: max(t_al*(c["al_E"]/c["cf_E"])**(1/3), t_al*math.sqrt(c["al_sy"]/s))
        rho = c["rho_cf"]
        n_pts = 2*(Xo+Zo)/c["lid_bolt_pitch"] + 12
        backing = n_pts*c["backing_a"]**2*c["backing_t"]*7.85e-6
    m = rho*(side*t(c["wall"]) + flr*t(c["floor"]) + flr*t(c["lid"]) + inner*t(c["wall_int"]))
    return m + backing, (t(c["wall"]), t(c["floor"]))

def mounts_required(c, m):
    for kv in c["mount_rule"].split(","):
        lim, n = kv.split(":")
        if m <= float(lim): return int(n)
    return 99

def evaluate(c, N, G, lay):
    name, mod, X, Z, iw, spec = lay
    P = c["P"]; S = N*G
    Vmax = S*c["cell_vmax"]; Vmod = G*c["cell_vmax"]
    Emod = Vmod*P*c["cell_ah"]*3600/1e6
    Hc = c["floor"] + mod["bayH"] + c["lid"]
    mc, tcf = case_mass(c, X, Z, mod["bayH"], iw)
    mpack = N*mod["m"] + mc + c["fixed_kg"]
    Xo, Zo = X + 2*c["wall"], Z + 2*c["wall"]
    I = c["p_max_kw"]*1e3/(S*c["cell_vmin_load"]); Icell = I/P
    nm = mounts_required(c, mpack)
    a = max(c["acc_long"], c["acc_lat"])*9.81
    fos_modbolt = c["K"]*c["bolt_sy"]*c["mod_bolt_As"]*c["mod_bolts"]/(mod["m"]*a)
    fos_mount = c["K"]*c["bolt_sy"]*c["case_bolt_As"]*nm/(mpack*a)
    fos_pc = c["pc_sy"]/((mod["m"]*a)/(mod["L"]*mod["H"]))       # face plate in compression
    fit = True
    if c["env_X"] and c["env_Z"]:
        ex, ez = c["env_X"]-2*c["frame_clear"], c["env_Z"]-2*c["frame_clear"]
        fit = (Xo <= ex and Zo <= ez) or (Zo <= ex and Xo <= ez)
    if c["env_H"]: fit = fit and Hc <= c["env_H"] - c["frame_clear"]
    flags = []
    if Vmax > c["v_pack_max"]: flags.append("Vpack")
    if Vmod > c["v_mod_max"]: flags.append("Vmod")
    if Emod > c["e_mod_max_MJ"]: flags.append("6MJ")
    if mod["m"] > c["m_mod_max"]: flags.append("mmod")
    if not mod["ok"]: flags.append("pitch")
    if Icell > c["cell_icont"]: flags.append("Icell")
    if min(fos_modbolt, fos_mount, fos_pc) < 1: flags.append("FoS")
    if not fit: flags.append("env")
    return dict(N=N, G=G, S=S, lay=name, mod=mod, X=Xo, Z=Zo, H=Hc, vol=Xo*Zo*Hc/1e6,
                Vmax=Vmax, Emod=Emod, kwh=S*P*c["cell_ah"]*c["cell_vnom"]/1e3,
                mc=mc, tcf=tcf, mpack=mpack, Icell=Icell, nm=nm, cells=S*P,
                fos=(fos_modbolt, fos_mount, fos_pc), flags=flags, spec=spec, iw=iw)

# ------------------------------------------------------------------ output
def draw(c, r):
    s = c["mm_per_char"]; sx, sz = s, s*2          # terminal chars are ~2x tall
    W, Hh = int(r["X"]/sx)+1, int(r["Z"]/sz)+1
    g = [[" "]*W for _ in range(Hh)]
    def rect(x0, z0, x1, z1, ch):
        for z in range(int(z0/sz), min(Hh, int(z1/sz)+1)):
            for x in range(int(x0/sx), min(W, int(x1/sx)+1)):
                edge = z in (int(z0/sz), int(z1/sz)) or x in (int(x0/sx), int(x1/sx))
                g[z][x] = ch if edge else (g[z][x] if g[z][x] != " " else " ")
    rect(0, 0, r["X"]-1, r["Z"]-1, "#")
    wi = c["wall_int"] + 2*c["fr700"]; m = r["mod"]; p = m["bayT"] + wi; w = c["wall"]; i = 0
    kind, a, b = r["spec"][0]
    if kind == "g":
        for col in range(a):
            for row in range(b):
                x0 = w + col*(m["bayL"]+wi); z0 = w + row*p
                rect(x0, z0, x0+m["bayL"], z0+m["bayT"], "123456789ABCDEF"[i % 15]); i += 1
    else:
        for row in range(a):
            z0 = w + row*p; rect(w, z0, w+m["bayL"], z0+m["bayT"], "123456789ABCDEF"[i % 15]); i += 1
        for col in range(b):
            x0 = w + m["bayL"] + wi + col*p
            rect(x0, w, x0+m["bayT"], w+m["bayL"], "123456789ABCDEF"[i % 15]); i += 1
    print("\n".join("".join(row) for row in g))
    print(f"(top view: X across = {r['X']:.0f} mm, Z down = {r['Z']:.0f} mm, {s:.0f} mm/char)")

def main():
    parse_args(sys.argv[1:]); c = CFG
    res = []
    for N in range(c["N_min"], c["N_max"]+1):
        for G in range(2, 60):
            S = N*G
            if not c["S_min"] <= S <= c["S_max"]: continue
            if c["only"] and c["only"] != f"{N}x{G}": continue
            for lay in layouts(c, N, G):
                if max(lay[2], lay[3])/min(lay[2], lay[3]) > c["max_aspect"]: continue
                res.append(evaluate(c, N, G, lay))
    res = [r for r in res if not r["flags"] or c["only"]] or res
    key = dict(vol=lambda r: r["vol"], mass=lambda r: r["mpack"], len=lambda r: max(r["X"], r["Z"]),
               S=lambda r: -r["S"])[c["sort"]]
    res.sort(key=key)
    md = res[0]["mod"] if res else None
    print(f"{c['cell']}  {c['P']}P  layout={c['layout']} ST={c['ST']} SL={c['SL'] or 'min'}  "
          f"case={c['case']}  depth={md['T']:.1f}" if md else "no results")
    hdr = f"{'#':>3} {'cfg':>6} {'lay':>7} {'S':>4} {'Vmax':>5} {'MJ/m':>5} {'kWh':>5} {'SL':>5} " \
          f"{'mod LxHxT':>15} {'m_mod':>5} {'case XxZxH':>17} {'L':>5} {'case':>5} {'pack':>5} {'A/cell':>6}  flags"
    print(hdr); print("-"*len(hdr))
    for i, r in enumerate(res[:c["top"]], 1):
        m = r["mod"]
        print(f"{i:>3} {r['N']}x{r['G']:<3} {r['lay']:>7} {r['S']:>4} {r['Vmax']:>5.0f} {r['Emod']:>5.2f} "
              f"{r['kwh']:>5.2f} {m['SL']:>5.2f} {m['L']:>5.0f}x{m['H']:>4.0f}x{m['T']:>4.1f} {m['m']:>5.2f} "
              f"{r['X']:>5.0f}x{r['Z']:>4.0f}x{r['H']:>4.0f} {r['vol']:>5.1f} {r['mc']:>5.2f} {r['mpack']:>5.1f} "
              f"{r['Icell']:>6.1f}  {' '.join(r['flags']) or 'ok'}")
    if c["show"] and c["show"] <= len(res):
        r = res[c["show"]-1]; m = r["mod"]
        print(f"\n== #{c['show']}: {r['N']} x {r['G']}S{c['P']}P, {r['lay']}, {r['cells']} cells, {r['Vmax']:.0f} V max")
        print(f"module  {m['L']:.1f} L x {m['H']:.1f} H x {m['T']:.1f} T  ({m['m']:.2f} kg, SL {m['SL']:.2f}, ST {c['ST']})")
        print(f"bay     {m['bayL']:.1f} x {m['bayH']:.1f} x {m['bayT']:.1f}   internal wall run {r['iw']:.0f} mm")
        print(f"case    {r['X']:.0f} x {r['Z']:.0f} x {r['H']:.0f} = {r['vol']:.1f} L, {r['mc']:.2f} kg ({c['case']})"
              + (f", CF wall/floor t = {r['tcf'][0]:.2f}/{r['tcf'][1]:.2f} mm" if c['case'] == 'cf' else ""))
        print(f"pack    ~{r['mpack']:.1f} kg   module {r['Emod']:.2f} MJ   {r['Icell']:.1f} A/cell at {c['p_max_kw']} kW")
        f = r["fos"]
        print(f"checks  module bolts FoS {f[0]:.1f}   case mounts ({r['nm']} req.) FoS {f[1]:.1f}   PC face FoS {f[2]:.0f}")
        print(f"flags   {' '.join(r['flags']) or 'none'}\n")
        draw(c, r)

if __name__ == "__main__":
    main()
