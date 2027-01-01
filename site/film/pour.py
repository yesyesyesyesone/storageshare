"""Renders the pour: Sam's cup tips, the juice falls, and your cup fills up. It's lit one way for the white page and another for the black.
Blender --background --factory-startup --python pour.py -- light|dark|track OUT FRAMES [WIDTH SAMPLES only,these,frames]"""
import bpy, bmesh, json, math, os, sys, time, random
from mathutils import Matrix, Vector
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index("--") + 1:]
LOOK, OUT, FRAMES = argv[0], argv[1], int(argv[2])
WIDTH = int(argv[3]) if len(argv) > 3 else 1600
SAMPLES = int(argv[4]) if len(argv) > 4 else 96
ONLY = [int(n) for n in argv[5].split(",")] if len(argv) > 5 else range(FRAMES)
TRACK, WHITE = LOOK == "track", LOOK == "light"  # track: only work out where the cups are, and how full
os.makedirs(OUT, exist_ok=True)

H, TOP, LOW, WALL, BASE = 1.25, 0.465, 0.395, 0.026, 0.17   # the cup
FULL = 0.84                                               # how high 200 GB comes
LIP_Z, FALL = 0.0, 5.4                                    # Sam's lip, and how far down your juice level starts
DRIFT = 0.10                                              # the stream bends a little as it falls
VOX = 0.0078

clamp = lambda x, a=0.0, b=1.0: max(a, min(b, x))
def ease(x): x = clamp(x); return x * x * (3 - 2 * x)
def part(p, a, b): return clamp((p - a) / (b - a))

# ---------- shapes ----------
def lathe(bm, pts, n=96, shape=lambda k, a, z: 1):
    rings = []
    for k, (r, z) in enumerate(pts):
        rings.append([bm.verts.new((0, 0, z))] if r < 1e-6 else [bm.verts.new((r * shape(k, t, z) * math.cos(t), r * shape(k, t, z) * math.sin(t), z)) for t in (2 * math.pi * i / n for i in range(n))])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            if len(a) == 1: bm.faces.new((a[0], b[j], b[i]))
            elif len(b) == 1: bm.faces.new((a[i], a[j], b[0]))
            else: bm.faces.new((a[i], a[j], b[j], b[i]))
def corner(cx, cz, r, a, b, n=10): return [(cx + r * math.cos(a + (b - a) * i / n), cz + r * math.sin(a + (b - a) * i / n)) for i in range(n + 1)]
def radius(z): return LOW + (TOP - LOW) * z / H

def cup_profile():
    ro = 0.07; ri = 0.13
    out = [(0, 0), (LOW - ro, 0)] + corner(radius(ro) - ro, ro, ro, -math.pi / 2, 0)[1:]
    out += [(radius(z), z) for z in (*(0.09 + 0.02 * i for i in range(19)), 0.6, 0.9, H - 0.02)]
    out += corner(TOP - WALL / 2, H - 0.012, WALL / 2, 0, math.pi, 8)
    out += [(radius(z) - WALL, z) for z in (0.9, 0.6, 0.3)]
    out += corner(radius(BASE + ri) - WALL - ri, BASE + ri, ri, 0, -math.pi / 2)
    return out + [(0, BASE)]
def flutes(k, a, z):  # 22 shallow cuts around the heavy foot, fading out on the way up
    return 1 - 0.034 * (1 - abs(math.sin(11 * a))) ** 1.4 * (1 - ease((z - 0.17) / 0.24)) * (k > 1) if k < 31 else 1
def cavity(upto):  # the inside of the cup, as a solid
    ri, s = 0.13, 0.004
    pts = [(0, BASE + s)] + corner(radius(BASE + ri) - WALL - ri - s, BASE + ri + s, ri, -math.pi / 2, 0)
    low = pts[-1][1]
    return pts + [(radius(low + (upto - low) * i / 12) - WALL - s, low + (upto - low) * i / 12) for i in range(1, 13)]

def volume_at(z):
    bm = bmesh.new(); pts = [q for q in cavity(H) if q[1] < z] + [(radius(z) - WALL, z), (0, z)]
    lathe(bm, pts); v = abs(bm.calc_volume()); bm.free(); return v
LEVEL = BASE + FULL * (H - BASE)
V0 = volume_at(LEVEL)
TABLE = [(volume_at(BASE + 0.012 + (LEVEL - BASE - 0.012) * i / 60), BASE + 0.012 + (LEVEL - BASE - 0.012) * i / 60) for i in range(61)]
def level_for(v):
    for (a, za), (b, zb) in zip(TABLE, TABLE[1:]):
        if v <= b: return za + (zb - za) * clamp((v - a) / (b - a))
    return TABLE[-1][1]

LIP = Vector((-(TOP - WALL), 0, H))
def tipped(theta):  # tips around the lip, so the juice always leaves from the same spot
    return Matrix.Translation((0.03, 0, LIP_Z)) @ Matrix.Rotation(-theta, 4, "Y") @ Matrix.Translation(-LIP)
def cut(theta, height):
    bm = bmesh.new(); lathe(bm, cavity(H) + [(0, H)]); bm.transform(tipped(theta))
    got = bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, height), plane_no=(0, 0, 1), clear_outer=True)
    edge = [e for e in got["geom_cut"] if isinstance(e, bmesh.types.BMEdge)]
    if edge: bmesh.ops.holes_fill(bm, edges=edge)
    return bm
def sam(theta):  # what's still in Sam's cup, with a flat top
    bm = cut(theta, LIP_Z + 0.012); v = abs(bm.calc_volume()) if bm.verts else 0
    if v <= V0: return bm, v, LIP_Z + 0.012
    bm.free(); lo, hi = -2.0, LIP_Z + 0.012
    for _ in range(22):
        mid = (lo + hi) / 2; bm = cut(theta, mid); v = abs(bm.calc_volume()) if bm.verts else 0; bm.free()
        lo, hi = (mid, hi) if v < V0 else (lo, mid)
    return cut(theta, hi), V0, hi

# ---------- timing, all from p: how far down the page you are ----------
TIP = lambda p: math.radians(118) * (0.25 * ease(part(p, 0.03, 0.16)) + 0.42 * ease(part(p, 0.07, 0.30)) + 0.33 * ease(part(p, 0.22, 0.52)))
CUP2 = Vector((0.03 - DRIFT * math.sqrt(FALL + 0.3), 0, LIP_Z - FALL - LEVEL))
START = next(i / 1000 for i in range(1000) if (lambda r: (r[0].free(), r[1])[1])(sam(TIP(i / 1000))) < V0 * 0.995)
LAND, EMPTY, DONE = 0.60, 0.53, 0.86
FLOOR2 = CUP2.z + BASE
DROP = LIP_Z - FLOOR2
head_at = lambda p: DROP * part(p, START, LAND) ** 1.45
tail_at = lambda p: DROP * part(p, EMPTY, DONE) ** 1.5
CAM0, CAM1 = LIP_Z - 0.56, CUP2.z + 0.64
cam_z = lambda p: CAM0 + 0.42 * ease(part(p, 0.04, 0.15)) + (CAM1 - CAM0 - 0.42) * ease(part(p, START + 0.05, LAND + 0.05))
got_at = lambda p: ease(part(p, LAND, DONE + 0.01)) * 0.92 + part(p, LAND, DONE + 0.01) * 0.08
print("pour starts at", round(START, 3))

# ---------- scene ----------
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
def srgb(h): return tuple((lambda c: c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)(int(h[i:i + 2], 16) / 255) for i in (1, 3, 5)) + (1,)
def material(name):
    m = bpy.data.materials.new(name); m.use_nodes = True
    return m, m.node_tree.nodes, m.node_tree.links
def add(name, mesh, mat=None, parent=None):
    o = bpy.data.objects.new(name, mesh); S.collection.objects.link(o); o.parent = parent
    if mat: mesh.materials.append(mat)
    return o
def mesh_of(bm, name, smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); m = bpy.data.meshes.new(name); bm.to_mesh(m); bm.free()
    if smooth: m.polygons.foreach_set("use_smooth", [True] * len(m.polygons))
    return m

def tools(N, L):  # short ways to write shader math
    def node(kind, **now):
        n = N.new("ShaderNode" + kind)
        for k, v in now.items(): setattr(n, k, v)
        return n
    def plug(x, to):
        if isinstance(x, (int, float, tuple)): to.default_value = x
        else: L.new(x, to)
    def m(op, a, b=0.0, c=0.0):
        n = node("Math", operation=op)
        for x, to in zip((a, b, c), n.inputs): plug(x, to)
        return n.outputs[0]
    def mix(amount, a, b):
        n = node("MixShader"); plug(amount, n.inputs[0]); L.new(a, n.inputs[1]); L.new(b, n.inputs[2]); return n.outputs[0]
    return node, plug, m, mix
SAM, YOU = bpy.data.objects.new("where Sam's cup is", None), bpy.data.objects.new("where your cup is", None)
for o in (SAM, YOU): S.collection.objects.link(o)
YOU.matrix_world = Matrix.Translation(CUP2)
LEVELS = []  # how high the juice stands in each cup, set for every picture

def touching(node, m, L, whose, slack):  # 1 where a point lies against the inside of a cup
    at = node("TexCoord", object=whose); xyz = node("SeparateXYZ"); L.new(at.outputs["Object"], xyz.inputs[0]); x, y, z = xyz.outputs
    out = m("SQRT", m("ADD", m("MULTIPLY", x, x), m("MULTIPLY", y, y))); ri = 0.13; mid = radius(BASE + ri) - WALL - ri
    wall = m("GREATER_THAN", out, m("ADD", m("MULTIPLY", z, (TOP - LOW) / H), LOW - WALL - slack)); floor = m("LESS_THAN", z, BASE + slack)
    dx, dz = m("SUBTRACT", out, mid), m("SUBTRACT", z, BASE + ri)
    bend = m("MULTIPLY", m("MULTIPLY", m("GREATER_THAN", dx, 0), m("LESS_THAN", dz, 0)), m("GREATER_THAN", m("SQRT", m("ADD", m("MULTIPLY", dx, dx), m("MULTIPLY", dz, dz))), ri - slack))
    near = m("MULTIPLY", m("LESS_THAN", out, TOP + 0.02), m("MULTIPLY", m("GREATER_THAN", z, BASE - 0.05), m("LESS_THAN", z, H - 0.01)))
    return m("MULTIPLY", near, m("MAXIMUM", wall, m("MAXIMUM", floor, bend)))

def crystal(whose):  # where juice touches the glass there's no air between them, so the light goes straight through
    glass, N, L = material("glass"); node, plug, m, mix = tools(N, L); b = N["Principled BSDF"]
    b.inputs["Base Color"].default_value = (1, 1, 1, 1); b.inputs["Roughness"].default_value = 0.0; b.inputs["IOR"].default_value = 1.52; b.inputs["Transmission Weight"].default_value = 1
    clear = node("BsdfTransparent").outputs[0]; high = node("Value"); high.outputs[0].default_value = -99; LEVELS.append(high.outputs[0])
    at = node("NewGeometry"); xyz = node("SeparateXYZ"); L.new(at.outputs["Position"], xyz.inputs[0]); inside = node("Attribute", attribute_name="inside")
    wet = m("MULTIPLY", m("GREATER_THAN", inside.outputs["Fac"], 0.5), m("LESS_THAN", xyz.outputs[2], high.outputs[0]))
    L.new(mix(m("MAXIMUM", wet, node("LightPath").outputs["Is Shadow Ray"]), b.outputs[0], clear), N["Material Output"].inputs[0]); return glass

# The juice. Light comes in at the back and loses its green and blue on the way: thin juice is golden, thick juice is blood orange.
juice, N, L = material("juice"); node, plug, m, mix = tools(N, L); b = N["Principled BSDF"]
b.inputs["Base Color"].default_value = (1, 1, 1, 1); b.inputs["Roughness"].default_value = 0.0; b.inputs["Transmission Weight"].default_value = 1; b.inputs["Specular IOR Level"].default_value = 0.6
met = m("MAXIMUM", touching(node, m, L, SAM, 0.024), touching(node, m, L, YOU, 0.024))
plug(m("SUBTRACT", 1.35, m("MULTIPLY", met, 1.35 - 1.35 / 1.52)), b.inputs["IOR"])
geo = node("NewGeometry"); xyz = node("SeparateXYZ"); L.new(geo.outputs["Incoming"], xyz.inputs[0])
def lit(x, z, wide, strong):  # a soft lamp somewhere behind, seen through the juice
    dx, dz = m("SUBTRACT", m("MULTIPLY", xyz.outputs[0], -1), x), m("SUBTRACT", m("MULTIPLY", xyz.outputs[2], -1), z)
    return m("MULTIPLY", m("EXPONENT", m("MULTIPLY", m("ADD", m("MULTIPLY", dx, dx), m("MULTIPLY", dz, dz)), -1 / wide ** 2)), strong)
behind = node("Emission"); behind.inputs[0].default_value = (1, 0.25, 0.035, 1)
def shade(whose):  # brighter low in the cup, darker toward the top
    at = node("TexCoord", object=whose); c = node("SeparateXYZ"); L.new(at.outputs["Object"], c.inputs[0]); x, y, z = c.outputs
    there = m("MULTIPLY", m("LESS_THAN", m("ADD", m("MULTIPLY", x, x), m("MULTIPLY", y, y)), TOP * TOP), m("MULTIPLY", m("GREATER_THAN", z, 0), m("LESS_THAN", z, H)))
    return m("SUBTRACT", 1, m("MULTIPLY", there, m("SUBTRACT", m("MULTIPLY", z, 0.42), 0.17)))
plug(m("MULTIPLY", m("MULTIPLY", shade(SAM), shade(YOU)), m("ADD", 0.50 if WHITE else 0.18, m("ADD", lit(-0.13, 0.02, 0.32, 0.95 if WHITE else 1.05), lit(0.5, 0.2, 0.22, 0.35)))), behind.inputs[1])
# Real juice is cloudy: fine pulp hangs in it in drifting swirls and catches the light from the side.
def swirl(size, detail, bend=0.0, stretch=1.0):
    n = node("TexNoise", noise_dimensions="4D"); n.inputs["Scale"].default_value = size; n.inputs["Detail"].default_value = detail; n.inputs["Distortion"].default_value = bend
    v = node("VectorMath", operation="MULTIPLY"); L.new(geo.outputs["Position"], v.inputs[0]); v.inputs[1].default_value = (1, 1, stretch); L.new(v.outputs[0], n.inputs["Vector"]); DRIFTS.append(n.inputs["W"]); return n.outputs["Fac"]
def between(x, a, b, low, high): n = node("MapRange", interpolation_type="SMOOTHSTEP"); L.new(x, n.inputs[0]); [setattr(i, "default_value", v) for i, v in zip(list(n.inputs)[1:5], (a, b, low, high))]; return n.outputs[0]
DRIFTS = []
clouds, bits = swirl(2.1, 3, 1.6, 0.7), swirl(42, 2, 0.4, 0.45)
flesh = node("Mix", data_type="RGBA"); L.new(m("MAXIMUM", between(clouds, 0.38, 0.66, 0, 0.9), between(bits, 0.64, 0.74, 0, 1)), flesh.inputs[0])
flesh.inputs[6].default_value, flesh.inputs[7].default_value = srgb("#B81A00"), srgb("#FF5E0C")
pulp = node("SubsurfaceScattering"); L.new(flesh.outputs[2], pulp.inputs["Color"]); pulp.inputs["Scale"].default_value = 0.16; pulp.inputs["Radius"].default_value = (1, 0.30, 0.07)
cloudy = m("ADD", between(clouds, 0.34, 0.70, 0.26, 0.56), between(bits, 0.64, 0.74, 0, 0.16))
front = mix(cloudy, b.outputs[0], mix(0.05, pulp.outputs[0], node("BsdfGlossy", distribution="GGX").outputs[0]))
L.new(mix(geo.outputs["Backfacing"], front, behind.outputs[0]), N["Material Output"].inputs[0])
soak = node("VolumeAbsorption"); soak.inputs["Density"].default_value = 1
def loses(rgb):  # what's left of each color after one unit of juice, as a Blender absorption color
    top = max(rgb); soak.inputs["Density"].default_value = top; soak.inputs["Color"].default_value = tuple(1 - c / top for c in rgb) + (1,)
loses((0.20, 2.9, 9)); L.new(soak.outputs[0], N["Material Output"].inputs["Volume"])

ink, N, L = material("print"); b = N["Principled BSDF"]
b.inputs["Base Color"].default_value = (0.004, 0.004, 0.004, 1) if WHITE else (0.95, 0.95, 0.95, 1); b.inputs["Roughness"].default_value = 0.5; b.inputs["Emission Color"].default_value = (1, 1, 1, 1); b.inputs["Emission Strength"].default_value = 0 if WHITE else 0.45

def printed(parent):  # the marks up the side, like the beaker in the app's icon
    for i, gb in enumerate((50, 100, 150, 200)):
        z = level_for(V0 * (i + 1) / 4); r = radius(z) + 0.002; bm = bmesh.new()
        def strip(a, c, half=0.0045):
            ring = [[bm.verts.new((r * math.sin(t), -r * math.cos(t), z + s)) for s in (-half, half)] for t in (a + (c - a) * k / 16 for k in range(17))]
            for u, v in zip(ring, ring[1:]): bm.faces.new((u[0], v[0], v[1], u[1]))
        strip(0.30, 0.62 if gb % 100 else 0.74)
        add(f"mark {gb}", mesh_of(bm, "mark"), ink, parent)
        t = bpy.data.curves.new("t", "FONT"); t.body = str(gb); t.size = 0.088; t.align_x = "RIGHT"; t.align_y = "CENTER"
        o = bpy.data.objects.new("t", t); S.collection.objects.link(o); bpy.context.view_layer.update()
        m = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o)
        for v in m.vertices: a = 0.25 + v.co.x / r; v.co = Vector((r * math.sin(a), -r * math.cos(a), z + v.co.y))
        add(f"number {gb}", m, ink, parent)

def cup(name):
    bm = bmesh.new(); lathe(bm, cup_profile(), 528, flutes); me = mesh_of(bm, name); o = add(name, me, crystal(name))
    me.attributes.new("inside", "FLOAT", "POINT").data.foreach_set("value", [float(v.co.z > BASE - 0.001 and math.hypot(v.co.x, v.co.y) < radius(v.co.z) - WALL * 0.75) for v in me.vertices]); printed(o); return o
water, N, L = material("water"); b = N["Principled BSDF"]; b.inputs["Roughness"].default_value = 0.0; b.inputs["IOR"].default_value = 1.33; b.inputs["Transmission Weight"].default_value = 1
clear, mix, path = N.new("ShaderNodeBsdfTransparent"), N.new("ShaderNodeMixShader"), N.new("ShaderNodeLightPath")
L.new(path.outputs["Is Shadow Ray"], mix.inputs[0]); L.new(b.outputs[0], mix.inputs[1]); L.new(clear.outputs[0], mix.inputs[2]); L.new(mix.outputs[0], N["Material Output"].inputs[0])
def cold(parent, seed):
    rnd = random.Random(seed); bm = bmesh.new()
    for _ in range(9):  # they gather in groups, and the big ones have started to run
        mid, high = rnd.uniform(1.0, 5.9), rnd.uniform(0.5, 1.02)
        for k in range(rnd.randint(5, 11)):
            a, z, r = mid + rnd.gauss(0, 0.16), high + rnd.gauss(0, 0.07), 0.004 + 0.011 * rnd.random() ** 2.5
            if not 0.45 < z < 1.12: continue
            out = Vector((math.sin(a), -math.cos(a), 0))
            bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r, matrix=Matrix.Translation(out * radius(z) + Vector((0, 0, z))) @ Matrix.Rotation(a, 4, "Z") @ Matrix.Diagonal((1, 0.42, rnd.uniform(1.0, 1.25) if r < 0.011 else 1.7, 1)))
    add("cold", mesh_of(bm, "cold"), water, parent)
cup1, cup2 = cup("Sam"), cup("You"); cold(cup1, 3); cold(cup2, 8); cup2.matrix_world = Matrix.Translation(CUP2)

liquid = add("juice", bpy.data.meshes.new("juice"), juice)
re = liquid.modifiers.new("one surface", "REMESH"); re.mode = "VOXEL"; re.voxel_size = VOX; re.use_smooth_shade = True
sm = liquid.modifiers.new("soft", "SMOOTH"); sm.factor = 0.5; sm.iterations = 5

# What your cup stands on. Only what it does to the page is there: a tight shadow, a faint mirror, and juice-colored light once the cup fills up.
bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=6); table, N, L = material("table")
def node(kind, **now):
    n = N.new("ShaderNode" + kind)
    for k, v in now.items(): setattr(n, k, v)
    return n
spot, far = node("TexCoord"), node("VectorMath", operation="LENGTH"); L.new(spot.outputs["Object"], far.inputs[0])
def falling(start, end, high):  # strongest at the cup, gone further out
    n = node("MapRange", interpolation_type="SMOOTHERSTEP"); L.new(far.outputs["Value"], n.inputs[0])
    for i, v in zip((1, 2, 3, 4), (start, end, high, 0)): n.inputs[i].default_value = v
    return n.outputs[0]
last = node("BsdfTransparent").outputs[0]
def over(shader, amount):
    global last
    m = node("MixShader"); L.new(amount, m.inputs[0]); L.new(last, m.inputs[1]); L.new(shader.outputs[0], m.inputs[2]); last = m.outputs[0]
warm, dark, shine = node("Emission"), node("BsdfDiffuse"), node("BsdfGlossy")
warm.inputs[0].default_value = srgb("#FF6A14"); dark.inputs[0].default_value = (0, 0, 0, 1); shine.inputs[1].default_value = 0.13; shine.inputs[0].default_value = (1, 1, 1, 1)
_, plug, m, _ = tools(N, L); bend = node("TexNoise", noise_dimensions="4D"); bend.inputs["Scale"].default_value = 2.2; L.new(spot.outputs["Object"], bend.inputs["Vector"]); RIPPLE = bend.inputs["W"]
moved = node("VectorMath", operation="MULTIPLY_ADD"); L.new(bend.outputs["Color"], moved.inputs[0]); moved.inputs[1].default_value = (0.5, 0.5, 0); L.new(spot.outputs["Object"], moved.inputs[2])
cells = node("TexVoronoi", feature="SMOOTH_F1"); cells.inputs["Scale"].default_value = 3.4; cells.inputs["Smoothness"].default_value = 0.35; L.new(moved.outputs[0], cells.inputs["Vector"])
lines = m("POWER", m("MINIMUM", m("MULTIPLY", cells.outputs["Distance"], 1.45), 1.0), 3.2)
glow = node("Math", operation="MULTIPLY"); L.new(m("MULTIPLY", falling(0.30, 1.05, 1), m("ADD", 0.34, m("MULTIPLY", lines, 1.5))), glow.inputs[0]); GLOW = glow.inputs[1]; GLOW.default_value = 0
over(warm, glow.outputs[0]); over(dark, falling(0.30, 0.52, 0.55 if WHITE else 0)); over(shine, falling(0.4, 1.9, 0.10 if WHITE else 0.30))
L.new(last, N["Material Output"].inputs[0])
add("table", mesh_of(bm, "table"), table).location = CUP2 - Vector((0, 0, 0.002))

# Camera, lights and backdrop travel down together
rig = bpy.data.objects.new("rig", None); S.collection.objects.link(rig)
SUBJECT = 0.10
cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam")); S.collection.objects.link(cam); cam.parent = rig; S.camera = cam
cam.data.lens = 70; cam.data.shift_x = -0.135
PITCH = math.radians(8)
def light(name, loc, size, energy, color, aim=(SUBJECT, 0, 0)):
    d = bpy.data.lights.new(name, "AREA"); d.shape = "RECTANGLE"; d.size, d.size_y = size; d.energy = energy; d.color = color[:3]
    o = bpy.data.objects.new(name, d); S.collection.objects.link(o); o.parent = rig; o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); o.visible_camera = False; return o
def card(name, loc, size, aim=(SUBJECT, 0, 0)):  # black paper beside the glass: on a white page, this is what draws its edges
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5); m, N, L = material(name); e = N.new("ShaderNodeEmission"); e.inputs[0].default_value = (0, 0, 0, 1); L.new(e.outputs[0], N["Material Output"].inputs[0])
    o = add(name, mesh_of(bm, name), m, rig); o.location = loc; o.scale = (*size, 1); o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = o.visible_diffuse = o.visible_shadow = False; return o
if WHITE:  # a bright room with black paper on both sides
    lamps = [light("window", (-2.9, -2.0, 1.3), (0.9, 2.6), 235, srgb("#FFFFFF")), light("key", (2.4, -3.4, 2.2), (1.6, 1.6), 45, srgb("#FFF6EC")), light("behind", (0.3, 2.8, 0.9), (2.2, 2.2), 260, srgb("#FFF3E4")), light("under", (0.2, 1.6, -2.2), (1.4, 1.4), 90, srgb("#FFE9D2"))]
    card("left card", (-1.5, 0.75, 0), (0.55, 4.5)); card("right card", (1.72, 0.75, 0), (0.55, 4.5))
    sky = ((1, 1, 1, 1), 0.85)
else:  # a black room with two tall lamps just behind the glass
    lamps = [light("left strip", (-1.7, 1.15, 0.2), (0.28, 3.4), 75, srgb("#FFFFFF")), light("right strip", (1.95, 1.15, 0.2), (0.28, 3.4), 75, srgb("#FFFFFF")), light("window", (-2.9, -1.9, 1.3), (0.55, 2.6), 225, srgb("#FFF8F0")),
        light("behind", (0.3, 2.8, 0.7), (1.8, 2.2), 330, srgb("#FFEBD6")), light("under", (0.2, 1.5, -2.2), (1.4, 1.4), 120, srgb("#FFDDBD"))]
    sky = ((0.5, 0.5, 0.5, 1), 0.05)
def window(name, loc, size, strong, across, up):  # a tall soft lamp you only see mirrored in the glass, fading out at its edges
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=0.5); mat, N, L = material(name); node, plug, m, mix = tools(N, L)
    at = node("TexCoord"); c = node("SeparateXYZ"); L.new(at.outputs["Object"], c.inputs[0])
    def fade(v, hard): n = node("MapRange", interpolation_type="SMOOTHSTEP"); L.new(m("ABSOLUTE", v), n.inputs[0]); n.inputs[1].default_value = 0.5; n.inputs[2].default_value = hard; return n.outputs[0]
    e = node("Emission"); plug(m("MULTIPLY", m("MULTIPLY", fade(c.outputs[0], across), fade(c.outputs[1], up)), strong), e.inputs[1]); L.new(mix(m("MULTIPLY", fade(c.outputs[0], across), fade(c.outputs[1], up)), node("BsdfTransparent").outputs[0], e.outputs[0]), N["Material Output"].inputs[0])
    o = add(name, mesh_of(bm, name), mat, rig); o.location = loc; o.scale = (*size, 1); o.rotation_euler = (Vector((SUBJECT, 0, loc[2])) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
    o.visible_camera = o.visible_diffuse = o.visible_shadow = o.visible_transmission = False
window("broad shine", (-2.1, -2.3, -0.1), (0.75, 5.2), 15, 0.1, 0.12); window("thin shine", (2.6, -1.5, -0.1), (0.16, 5.2), 9, 0.2, 0.1)
for o in lamps:
    if o.name in ("key", "behind", "under"): o.visible_transmission = o.visible_glossy = False
off = bpy.data.collections.new("not on the table"); off.objects.link(bpy.data.objects["table"]); off.collection_objects[0].light_linking.link_state = "EXCLUDE"
for o in lamps: o.light_linking.receiver_collection = off
S.world = bpy.data.worlds.new("w"); S.world.use_nodes = True; S.world.node_tree.nodes["Background"].inputs[0].default_value = sky[0]; S.world.node_tree.nodes["Background"].inputs[1].default_value = sky[1]

S.render.engine = "CYCLES"; C = S.cycles
pref = bpy.context.preferences.addons["cycles"].preferences; pref.compute_device_type = "METAL"; pref.get_devices()
for d in pref.devices: d.use = d.type == "METAL"
C.device = "GPU"; C.samples = SAMPLES; C.use_adaptive_sampling = True; C.adaptive_threshold = 0.03; C.use_denoising = True; C.denoiser = "OPENIMAGEDENOISE"; C.denoising_use_gpu = True
C.max_bounces = 10; C.transmission_bounces = 9; C.glossy_bounces = 3; C.diffuse_bounces = 3; C.transparent_max_bounces = 12; C.caustics_reflective = C.caustics_refractive = False; C.sample_clamp_indirect = 6
S.render.use_persistent_data = True; S.render.film_transparent = True; C.film_transparent_glass = True; C.film_transparent_roughness = 0.1
S.render.resolution_x, S.render.resolution_y = WIDTH, round(WIDTH * 9 / 16)
S.render.image_settings.file_format = "PNG"; S.render.image_settings.color_depth = "8"; S.render.image_settings.color_mode = "RGBA"
S.view_settings.view_transform = "Khronos PBR Neutral"; S.view_settings.look = "None"

# ---------- the juice in the air and in your cup ----------
def stream(bm, p):
    head, tail = head_at(p), tail_at(p)
    if head <= 0.002 or tail >= DROP - 0.03: return
    surface = LIP_Z - (CUP2.z + level_for(V0 * got_at(p))) if p > LAND else head
    end = min(head, surface + 0.05); flow = clamp((p - START) / 0.05) ** 0.5
    if end - tail < 0.02: return
    n, sides, rings = max(24, int((end - tail) / 0.022)), 28, []
    for i in range(n + 1):
        d = tail + (end - tail) * i / n
        r = 0.150 * (1 + d / 0.24) ** -0.33 * (0.5 + 0.5 * flow)
        r *= 1 + (0.07 * math.sin(d * 6.1 - p * 55) + 0.05 * math.sin(d * 13.7 - p * 80 + 2)) * min(1, d) + 0.02 * math.sin(d * 23 - p * 90 + 1)
        if p < LAND: gone = (end - d) / 0.75; r *= (0.30 + 0.70 * ease(gone)) * (1 + 0.55 * math.exp(-((gone - 0.11) / 0.07) ** 2) + 0.30 * math.exp(-((gone - 0.42) / 0.09) ** 2)) * math.sqrt(clamp(1 - (1 - clamp(gone / 0.10)) ** 2, 0.0004, 1))
        if tail > 0.002: gone = (d - tail) / 0.9; r *= 0.16 + 0.84 * ease(gone); r *= math.sqrt(clamp(gone * 22, 0.0004, 1))
        chain = 0.66 * math.cos(d * 5.4 / (1 + d * 0.10) - p * 14) * math.exp(-d / 3.4) * min(1, d / 0.12); lip = 0.95 * math.exp(-d / 0.13)
        across, deep = 1 + chain + lip, 1 - chain - 0.42 * min(1, lip); twist = (d - 0.05) * 0.75 if d > 0.05 else 0
        x = 0.03 - DRIFT * math.sqrt(d + 0.0) + (0.05 * math.exp(-d / 0.02)) + (0.014 * math.sin(d * 2.1 - p * 20) + 0.007 * math.sin(d * 5.3 - p * 34)) * min(1, d); z = LIP_Z + 0.02 - d
        ring = []
        for k in range(sides):
            a = 2 * math.pi * k / sides; u, v = r * deep * math.cos(a), r * across * math.sin(a)
            ring.append(bm.verts.new((x + u * math.cos(twist) - v * math.sin(twist), u * math.sin(twist) + v * math.cos(twist), z)))
        rings.append(ring)
    for a, c in zip(rings, rings[1:]):
        for k in range(sides): j = (k + 1) % sides; bm.faces.new((a[k], a[j], c[j], c[k]))
    bm.faces.new(rings[0]); bm.faces.new(rings[-1][::-1])
    for side, ahead, size, swing in BEADS:  # beads that break off and race ahead, or trail behind
        for d, on in ((head + ahead * (0.12 + 0.5 * part(p, START, LAND)), p < LAND and head > 0.15), (tail - ahead * 0.8, tail > 0.2)):
            if on and 0.1 < d < DROP - 0.9: ball(bm, (0.03 - DRIFT * math.sqrt(d) + side * (0.4 + 0.6 * math.sin(d * swing)), swing * 0.012 * side, LIP_Z - d), size)

rnd = random.Random(7)
BEADS = [(rnd.uniform(-0.13, 0.13) * (0.5 + i / 16), 0.10 + 0.075 * i, 0.009 + 0.034 * rnd.random() ** 3 * (1 - i / 26), rnd.uniform(1, 3)) for i in range(18)]
DROPS = [(rnd.uniform(0, 6.28), rnd.uniform(0.25, 1.0), rnd.uniform(1.7, 3.4), 0.007 + 0.02 * rnd.random() ** 2, 0.22 * rnd.random() ** 1.6) for _ in range(46)]
def ball(bm, at, r): bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r, matrix=Matrix.Translation(at))

def yours(bm, p):
    if p <= LAND: return 0
    got = got_at(p); z = level_for(V0 * got); falling = 1 - ease(part(p, DONE - 0.05, DONE + 0.01)); calm = 1 - ease(part(p, DONE, 0.985)); t = p * 100
    edge = radius(z) - WALL - 0.004; n, m = 128, 62; since = (p - LAND) / 0.05
    pts = [q for q in cavity(H) if q[1] < z - 0.004]; side = []
    for r, h in pts[1:]: side.append([bm.verts.new((CUP2.x + r * math.cos(6.28318531 * i / n), r * math.sin(6.28318531 * i / n), CUP2.z + h)) for i in range(n)])
    def up(r, a):
        y = 0.05 * falling * math.exp(-(r / 0.10) ** 2) - 0.030 * falling * math.exp(-((r - 0.15) / 0.05) ** 2)
        y += 0.017 * calm * min(1, since) * math.exp(-r / 0.33) * math.sin(r * 44 - t * 5.2) + 0.006 * calm * math.cos(3 * a + t) * r / edge
        if since < 1.5: k = 0.08 + 0.19 * since ** 0.7; y += 0.19 * math.sin(math.pi * clamp(since / 1.5) ** 0.75) * math.exp(-((r - k - 0.014 * math.cos(5 * a)) / 0.030) ** 2) * (0.66 + 0.11 * math.cos(9 * a + 1) + 0.10 * math.cos(13 * a + 2) * math.cos(2 * a) + 0.14 * math.cos(3 * a + 0.6))
        return y
    top = [[bm.verts.new((CUP2.x + edge * j / m * math.cos(6.28318531 * i / n), edge * j / m * math.sin(6.28318531 * i / n), CUP2.z + max(BASE + 0.01, z + up(edge * j / m, 6.28318531 * i / n)))) for i in range(n)] for j in range(m, 0, -1)]
    rings = side + top
    for a, c in zip(rings, rings[1:]):
        for i in range(n): j = (i + 1) % n; bm.faces.new((a[i], a[j], c[j], c[i]))
    mid = bm.verts.new((CUP2.x, 0, CUP2.z + z + up(0, 0))); last = rings[-1]
    for i in range(n): bm.faces.new((last[i], last[(i + 1) % n], mid))
    if side: bm.faces.new(side[0][::-1])
    for a, out, vz, r, late in DROPS:
        s = (p - LAND - late) * 13
        if 0 < s < 3:
            h = vz * s - 2.6 * s * s; far = 0.08 + out * 0.34 * s
            if h > 0 and far < edge - 0.03: ball(bm, (CUP2.x + far * math.cos(a), far * math.sin(a), CUP2.z + z + h * 0.55), r)
    return got

foam, N, L = material("bubbles"); node, plug, m, mix = tools(N, L)  # clear, with a bright edge
edge_on = node("LayerWeight"); edge_on.inputs[0].default_value = 0.5; skin, rim = node("BsdfGlossy"), node("Emission"); skin.inputs[1].default_value = 0.02; rim.inputs[0].default_value = srgb("#FFC9A0"); rim.inputs[1].default_value = 0.95 if WHITE else 0.55
ring = m("POWER", edge_on.outputs["Facing"], 2.6)
L.new(mix(0.10, mix(m("MULTIPLY", ring, 0.75), node("BsdfTransparent").outputs[0], rim.outputs[0]), skin.outputs[0]), N["Material Output"].inputs[0])
froth = add("froth", bpy.data.meshes.new("froth"), foam); froth.visible_shadow = False
FOAM = []
for _ in range(16):  # they sit in groups against the glass
    a, far = rnd.uniform(0, 6.28), rnd.uniform(0.86, 1)
    for k in range(rnd.randint(8, 34)): FOAM.append((a + rnd.gauss(0, 0.17), min(1, far + rnd.gauss(0, 0.05)), 0.0035 + 0.022 * rnd.random() ** 5, clamp(rnd.random() * 0.97 + 0.03), rnd.uniform(-1, 1)))
RISING = [(rnd.uniform(-1.35, 1.35), rnd.random(), 0.0028 + 0.009 * rnd.random() ** 4, rnd.random(), rnd.uniform(0.6, 1.5)) for _ in range(190)]
def foamy(p):
    bm = bmesh.new()
    if p > LAND + 0.012:
        z = level_for(V0 * got_at(p)); edge = radius(z) - WALL - 0.008; stop = ease(part(p, DONE, 1)); busy = ease(part(p, LAND, LAND + 0.06)) * (1 - 0.93 * stop)
        def bubble(at, r): bmesh.ops.create_icosphere(bm, subdivisions=3, radius=r, matrix=Matrix.Translation(CUP2 + Vector(at)))
        for a, far, r, when, spin in FOAM:
            if when > busy: continue
            a += (p - LAND) * 2.2 + spin * 0.02; q = min(edge - r * 0.8, far * edge); bubble((q * math.cos(a), q * math.sin(a), z + r * 0.35), r * ease((busy - when) * 8) + 0.0005)
        for a, high, r, when, speed in RISING:  # fine ones pulled under by the stream, on their way back up
            if when > busy * 0.95: continue
            h = BASE + 0.05 + ((high + (p - LAND) * 5 * speed) % 1) * (z - BASE - 0.07)
            if h > z - 0.02: continue
            q = radius(h) - WALL - 0.013 - r - 0.03 * high * high; bubble((q * math.sin(a), -q * math.cos(a), h), r)
    me = mesh_of(bm, "froth"); me.materials.append(foam); old = froth.data; froth.data = me; bpy.data.meshes.remove(old)

track = []
for f in ONLY:
    p = f / (FRAMES - 1); th = TIP(p); z = cam_z(p)
    rig.location = (0.37 - 0.68 * ease(part(p, 0.10, 0.52)), 0, z); near = 8.3 - 0.75 * (1 - ease(part(p, 0, 0.14))) - 0.55 * ease(part(p, DONE - 0.08, 1))
    cam.location = (SUBJECT, -near * math.cos(PITCH), near * math.sin(PITCH)); cam.rotation_euler = (math.pi / 2 - PITCH, 0, 0)
    left = None; bm = bmesh.new(); got = yours(bm, p); body, v, stands = sam(th); left = v / V0
    cup1.matrix_world = SAM.matrix_world = tipped(th); LEVELS[0].default_value = stands; LEVELS[1].default_value = CUP2.z + level_for(V0 * got) if got else -99; cup1.hide_render = z < LIP_Z - 3.2
    for o in cup1.children: o.hide_render = cup1.hide_render
    if v > V0 * 0.004:
        m = bpy.data.meshes.new("tmp"); body.to_mesh(m); bm.from_mesh(m); bpy.data.meshes.remove(m)
    body.free(); stream(bm, p)
    bpy.context.view_layer.update()
    see = lambda at: [round(c, 4) for c in world_to_camera_view(S, cam, Vector(at))[:2]]
    track.append({"sam": round(left * 200), "you": round(got * 200), "samAt": see(tipped(th) @ Vector((0, 0, H * 0.5))), "youAt": see(CUP2 + Vector((0, 0, H + 0.12)))})
    if TRACK: bm.free(); continue
    GLOW.default_value = (0.42 if WHITE else 0.24) * ease(got / 0.9); RIPPLE.default_value = p * 5
    for w in DRIFTS: w.default_value = p * 2.5; foamy(p)
    if bm.verts:
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(liquid.data)
    bm.free()
    S.render.filepath = os.path.join(OUT, f"{f:03d}.png"); t0 = time.time(); bpy.ops.render.render(write_still=True); print("frame", f, round(time.time() - t0, 1), "s", flush=True); time.sleep(min(2, 0.35 * (time.time() - t0)))  # a breather, so the computer stays usable
if TRACK: json.dump(track, open(os.path.join(OUT, "track.json"), "w"))
