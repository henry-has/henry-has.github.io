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
    lay="",                      # filter layout, e.g. lay=1x7 or lay=4+2rot
    only="", sort="vol", top=40, show=0, mm_per_char=10.0,
    view="",                     # e.g. view=pack.html : write a 3D viewer for the show= row (default row 1)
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
                if c["lay"] and lay[0] != c["lay"]: continue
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
    if c["view"] and not c["show"]: c["show"] = 1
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
        if c["view"]:
            write_view(c, r, c["view"]); print(f"\n3D viewer written to {c['view']}")

# ------------------------------------------------------------------ 3D viewer
def geometry(c, r):
    """Boxes and cells in case coordinates: X = width, Y = up, Z = depth (mm, origin at case corner)."""
    m = r["mod"]; wi = c["wall_int"] + 2*c["fr700"]; p = m["bayT"] + wi; w = c["wall"]; fl = c["floor"]
    bays = []                                     # (x0, z0, rotated)
    kind, a, b = r["spec"][0]
    if kind == "g":
        for col in range(a):
            for row in range(b): bays.append((w + col*(m["bayL"]+wi), w + row*p, False))
    else:
        for row in range(a): bays.append((w, w + row*p, False))
        for col in range(b): bays.append((w + m["bayL"] + wi + col*p, w, True))
    d, P, G, ST, SL = c["cell_d"], c["P"], r["G"], c["ST"], m["SL"]
    stag = c["layout"] == "stagger"
    mods = []
    for k, (bx, bz, rot) in enumerate(bays):
        u0, w0, y0 = c["cl_end"], c["cl_side"], fl + c["cl_bot"]       # module origin inside bay
        def to_xyz(u, wv, y):                     # module local (length u, depth wv, height y)
            return (bx + (wv if rot else u), y, bz + (u if rot else wv))
        cells = []
        for g in range(G):
            for i in range(P):
                u = u0 + c["cc_end"] + d/2 + g*SL
                y = y0 + c["rail_bot"] + d/2 + i*ST + (ST/2 if stag and g % 2 else 0)
                x, yy, z = to_xyz(u, w0 + m["T"]/2, y)
                cells.append([round(x, 1), round(yy, 1), round(z, 1), 1 if g % 2 == 0 else -1])
        def box(u, wv, y, du, dw, dy):
            x, yy, z = to_xyz(u, wv, y)
            return [round(x, 1), round(yy, 1), round(z, 1), round(dw if rot else du, 1), round(dy, 1), round(du if rot else dw, 1)]
        t = c["face_plate"]
        mods.append(dict(rot=rot, cells=cells,
            bay=box(0, 0, fl, m["bayL"], m["bayT"], m["bayH"]),
            mod=box(u0, w0, y0, m["L"], m["T"], m["H"]),
            plates=[box(u0, w0, y0, m["L"], t, m["H"]), box(u0, w0 + m["T"] - t, y0, m["L"], t, m["H"])],
            ccs=[box(u0, w0, y0, c["cc_end"], m["T"], m["H"]), box(u0 + m["L"] - c["cc_end"], w0, y0, c["cc_end"], m["T"], m["H"])]))
    return dict(case=[r["X"], r["H"], r["Z"]], wall=w, floor=fl, lid=c["lid"], cell_d=d, cell_h=c["cell_h"],
                mods=mods, title=f"{r['N']} x {r['G']}S{P}P  {r['lay']}",
                info=[f"{r['S']}S{P}P, {r['cells']} cells, {r['Vmax']:.0f} V max, {r['kwh']:.2f} kWh",
                      f"module {m['L']:.0f} x {m['H']:.0f} x {m['T']:.1f} mm, {m['m']:.2f} kg, {r['Emod']:.2f} MJ",
                      f"pitch SL {SL:.2f} / ST {ST:.2f} ({c['layout']}), web {c['web']} mm",
                      f"case {r['X']:.0f} x {r['Z']:.0f} x {r['H']:.0f} mm, {r['vol']:.1f} L, {r['mc']:.2f} kg {c['case']}",
                      f"pack ~{r['mpack']:.1f} kg, {r['Icell']:.1f} A/cell, flags: {' '.join(r['flags']) or 'none'}"])

VIEW_HTML = r"""<!DOCTYPE html><html><head><meta charset="utf-8"><title>packlab 3D</title>
<style>body{margin:0;font:13px system-ui,sans-serif;background:#f4f4f2;color:#222;overflow:hidden}
#p{position:absolute;top:10px;left:10px;background:#fffd;padding:10px 12px;border-radius:8px;box-shadow:0 1px 4px #0002;max-width:360px}
#p h3{margin:0 0 6px;font-size:15px}#p div{margin:2px 0}#p label{margin-right:10px;white-space:nowrap}
#k{margin-top:6px;color:#555;font-size:12px}</style>
<script type="importmap">{"imports":{"three":"https://unpkg.com/three@0.160.0/build/three.module.js","three/addons/":"https://unpkg.com/three@0.160.0/examples/jsm/"}}</script>
</head><body><div id="p"><h3 id="t"></h3><div id="i"></div><div style="margin-top:6px">
<label><input type="checkbox" id="cCase" checked>case</label><label><input type="checkbox" id="cBay" checked>bays</label>
<label><input type="checkbox" id="cPlate" checked>PC plates</label><label><input type="checkbox" id="cCC" checked>collectors</label>
<label><input type="checkbox" id="cCell" checked>cells</label><label><input type="checkbox" id="cLid">lid</label>
<label><input type="checkbox" id="cMod">color by module</label></div>
<div id="k">red cap = + up, blue cap = - up (alternating groups). drag to orbit, scroll to zoom, right-drag to pan.</div></div>
<script type="module">
import * as THREE from 'three'; import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
const D = __DATA__;
document.getElementById('t').textContent = D.title;
document.getElementById('i').innerHTML = D.info.map(s=>'<div>'+s+'</div>').join('');
const R = new THREE.WebGLRenderer({antialias:true}); R.setPixelRatio(devicePixelRatio); R.setSize(innerWidth, innerHeight);
document.body.appendChild(R.domElement);
const S = new THREE.Scene(); S.background = new THREE.Color(0xf4f4f2);
const [CX,CY,CZ] = D.case, ctr = new THREE.Vector3(CX/2, CY/2, CZ/2), big = Math.max(CX,CY,CZ);
const cam = new THREE.PerspectiveCamera(35, innerWidth/innerHeight, 1, 20000);
cam.position.set(CX/2 + big*1.1, big*0.9, CZ/2 + big*1.3);
const ctl = new OrbitControls(cam, R.domElement); ctl.target.copy(ctr); ctl.update();
S.add(new THREE.HemisphereLight(0xffffff, 0x888888, 1.6));
const dl = new THREE.DirectionalLight(0xffffff, 1.4); dl.position.set(big, big*2, big*1.5); S.add(dl);
const grp = n => { const g = new THREE.Group(); S.add(g); return g; };
const G = {case:grp(), bay:grp(), plate:grp(), cc:grp(), cell:grp(), lid:grp()};
function box(b, mat, g, edges){ const [x,y,z,dx,dy,dz] = b;
  const m = new THREE.Mesh(new THREE.BoxGeometry(dx,dy,dz), mat); m.position.set(x+dx/2, y+dy/2, z+dz/2); g.add(m);
  if (edges){ const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry), new THREE.LineBasicMaterial({color:edges}));
    e.position.copy(m.position); g.add(e); } return m; }
const W = D.wall, F = D.floor, L = D.lid;
const al = new THREE.MeshStandardMaterial({color:0xb8bcc2, metalness:.3, roughness:.6, transparent:true, opacity:.28, depthWrite:false});
box([0,0,0,CX,F,CZ], al, G.case, 0x777777);                                   // floor
box([0,0,0,W,CY-L,CZ], al, G.case, 0x777777); box([CX-W,0,0,W,CY-L,CZ], al, G.case, 0x777777);
box([0,0,0,CX,CY-L,W], al, G.case, 0x777777); box([0,0,CZ-W,CX,CY-L,W], al, G.case, 0x777777);
box([0,CY-L,0,CX,L,CZ], al, G.lid, 0x777777);
const bayM = new THREE.MeshBasicMaterial({visible:false});
const plateM = new THREE.MeshStandardMaterial({color:0xcfe8ff, transparent:true, opacity:.35, depthWrite:false});
const ccM = new THREE.MeshStandardMaterial({color:0xc9853a, metalness:.6, roughness:.4});
const r = D.cell_d/2, h = D.cell_h;
const can = new THREE.CylinderGeometry(r, r, h*0.94, 20), cap = new THREE.CylinderGeometry(r*0.92, r*0.92, h*0.03, 20);
const pal = [0x4e79a7,0xf28e2b,0x59a14f,0xb07aa1,0x76b7b2,0xedc948,0xff9da7,0x9c755f,0xbab0ac,0xe15759];
const canM = new THREE.MeshStandardMaterial({color:0x3b3f46, roughness:.5}), posM = new THREE.MeshStandardMaterial({color:0xd62728}), negM = new THREE.MeshStandardMaterial({color:0x1f77b4});
const modCans = [];
D.mods.forEach((m, k) => {
  box(m.bay, bayM, G.bay, 0x2a9d8f);
  m.plates.forEach(b => box(b, plateM, G.plate, 0x6aa6d8));
  m.ccs.forEach(b => box(b, ccM, G.cc));
  const n = m.cells.length, mc = new THREE.MeshStandardMaterial({color:pal[k%pal.length], roughness:.5});
  const I = new THREE.InstancedMesh(can, canM, n), Ip = new THREE.InstancedMesh(cap, posM, n), In = new THREE.InstancedMesh(cap, negM, n);
  const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0), Math.PI/2);  // cylinder axis -> Z
  const qr = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,0,1), Math.PI/2); // -> X
  const M = new THREE.Matrix4(), one = new THREE.Vector3(1,1,1);
  m.cells.forEach(([x,y,z,pol], i) => {
    const ax = m.rot ? new THREE.Vector3(1,0,0) : new THREE.Vector3(0,0,1), qq = m.rot ? qr : q;
    M.compose(new THREE.Vector3(x,y,z), qq, one); I.setMatrixAt(i, M);
    const off = ax.clone().multiplyScalar(h*0.485*pol);
    M.compose(new THREE.Vector3(x,y,z).add(off), qq, one); Ip.setMatrixAt(i, M);
    M.compose(new THREE.Vector3(x,y,z).sub(off), qq, one); In.setMatrixAt(i, M);
  });
  G.cell.add(I, Ip, In); modCans.push([I, mc]);
});
const tog = (id, g) => { const e = document.getElementById(id); const f = () => g.visible = e.checked; e.onchange = f; f(); };
tog('cCase', G.case); tog('cBay', G.bay); tog('cPlate', G.plate); tog('cCC', G.cc); tog('cCell', G.cell); tog('cLid', G.lid);
document.getElementById('cMod').onchange = e => modCans.forEach(([I, mc]) => I.material = e.target.checked ? mc : canM);
addEventListener('resize', () => { cam.aspect = innerWidth/innerHeight; cam.updateProjectionMatrix(); R.setSize(innerWidth, innerHeight); });
(function loop(){ requestAnimationFrame(loop); R.render(S, cam); })();
</script></body></html>"""

def write_view(c, r, path):
    import json
    with open(path, "w") as f:
        f.write(VIEW_HTML.replace("__DATA__", json.dumps(geometry(c, r), separators=(",", ":"))))

if __name__ == "__main__":
    main()
