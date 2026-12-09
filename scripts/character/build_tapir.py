# Builds Abang Tapi, Kopi Contoh's tapir barista, as one rigged and animated GLB for demos/character/.
#
#   nice -n 15 /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -t 2 \
#     --python scripts/character/build_tapir.py -- demos/character/abang-tapi.glb
#
# Blender 4.3, headless, a few seconds, about 400 MB. Nothing is rendered or baked. Steps: a soft body from metaballs
# -> one mesh -> clean quads (QuadriFlow) -> the tapir pattern as vertex colours -> eyes, ears, apron, festive parts
# -> a skeleton with automatic weights (rigid parts get one bone each) -> four keyframed moves -> GLB.
# Blender's axes: Z is up and he faces -Y, so his left is +X. The glTF export turns this into Y up, facing +Z.
import bpy, bmesh, sys, os, math, time
from mathutils import Vector, Quaternion, Matrix

OUT = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'abang-tapi.glb'
FPS = 30
T0 = time.time()

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.fps = FPS


def srgb(hex_):
    h = hex_.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (1.0,)


def lin(c):  # sRGB -> linear for material colours
    return tuple(((v + 0.055) / 1.055) ** 2.4 if v > 0.04045 else v / 12.92 for v in c[:3]) + (1.0,)


DARK, DARKER, LIGHT, SNOUT = srgb('#3b393e'), srgb('#2c2a2f'), srgb('#ebe8e1'), srgb('#4b3c44')
EYE_WHITE, PUPIL, IRIS, IRIS_RING = srgb('#e9e2d6'), srgb('#0a0707'), srgb('#7a4a28'), srgb('#24150d')
EAR_RIM, ORANGE, LEAF, SONGKOK = srgb('#d6d1c8'), srgb('#f08a1c'), srgb('#3f7d3a'), srgb('#1d1b20')


def activate(ob):
    bpy.ops.object.select_all(action='DESELECT')
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob


def edit_all(fn):
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    fn()
    bpy.ops.object.mode_set(mode='OBJECT')


# ---------------------------------------------------------------- body: metaballs -> mesh -> quads
K = 0.573  # an ellipsoid element's half-width is about K * radius * size (measured at stiffness 2, threshold 0.6)
mb = bpy.data.metaballs.new('body')
mb.resolution, mb.threshold = 0.035, 0.6
mball = bpy.data.objects.new('body', mb)
scene.collection.objects.link(mball)


def blob(center, half, rot=(0, 0, 0), stiff=2.0):
    e = mb.elements.new(type='ELLIPSOID')
    e.co = Vector(center)
    e.radius = 1.0
    e.size_x, e.size_y, e.size_z = (h / K for h in half)
    e.rotation = Matrix.Rotation(math.radians(rot[0]), 3, 'X').to_quaternion() @ \
        Matrix.Rotation(math.radians(rot[1]), 3, 'Y').to_quaternion()
    e.stiffness = stiff


def limb(a, b, r, stiff=2.0):
    a, b = Vector(a), Vector(b)
    d = b - a
    e = mb.elements.new(type='ELLIPSOID')
    e.co = (a + b) / 2
    e.radius = 1.0
    e.size_x = e.size_y = r / K
    e.size_z = (d.length / 2 + r * 0.6) / K
    e.rotation = Vector((0, 0, 1)).rotation_difference(d.normalized())
    e.stiffness = stiff


blob((0, 0.01, 0.60), (0.36, 0.31, 0.36))     # belly and hips
blob((0, 0.00, 0.93), (0.31, 0.26, 0.26))     # chest
blob((0, -0.02, 1.30), (0.235, 0.24, 0.22))   # head
blob((0, -0.13, 1.17), (0.19, 0.17, 0.12))    # cheeks and jaw
limb((0, -0.20, 1.27), (0, -0.40, 1.15), 0.085)  # the trunk-like snout
blob((0, -0.44, 1.115), (0.07, 0.07, 0.065))  # its drooping tip
for s in (1, -1):
    limb((0.16 * s, 0.0, 0.42), (0.16 * s, -0.01, 0.10), 0.115)       # legs
    blob((0.16 * s, -0.04, 0.05), (0.12, 0.15, 0.055))               # feet
    limb((0.29 * s, 0.0, 1.0), (0.45 * s, -0.015, 0.81), 0.085)      # upper arms (A pose)
    limb((0.45 * s, -0.015, 0.81), (0.60 * s, -0.03, 0.64), 0.075)   # forearms
    blob((0.645 * s, -0.04, 0.585), (0.08, 0.08, 0.075))             # hands

activate(mball)
bpy.ops.object.convert(target='MESH')
body = bpy.context.active_object
body.name = body.data.name = 'body'
edit_all(lambda: bpy.ops.mesh.remove_doubles(threshold=0.001))
bpy.ops.object.quadriflow_remesh(target_faces=2400, seed=0)
body = bpy.context.active_object
bpy.ops.object.shade_smooth()
edit_all(lambda: bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02))

# the tapir pattern: dark, a light band round the middle, a darker snout tip, darker feet
def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def mix(a, b, t):
    return tuple(a[i] * (1 - t) + b[i] * t for i in range(4))


col = body.data.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
for v, c in zip(body.data.vertices, col.data):
    x, y, z = v.co
    band = smooth(0.38, 0.43, z) * (1 - smooth(0.80, 0.86, z)) * (1 - smooth(0.38, 0.43, abs(x)))
    rgba = mix(DARK, LIGHT, band)
    rgba = mix(rgba, SNOUT, smooth(-0.38, -0.45, y) * smooth(1.0, 1.08, z))
    rgba = mix(rgba, DARKER, 1 - smooth(0.06, 0.12, z))
    c.color_srgb = rgba
body.data.color_attributes.active_color = col


def surface(x, z, front=True):
    """Y of the body surface at (x, z), seen from the front (-Y) or the back."""
    origin = Vector((x, -2 if front else 2, z))
    hit, loc, *_ = body.ray_cast(origin, Vector((0, 1 if front else -1, 0)))
    return loc.y if hit else 0.0


# ---------------------------------------------------------------- materials (vertex colours, apron, trim)
def material(name, rgba=None, rough=0.7, metal=0.0, vertex=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if vertex:
        node = m.node_tree.nodes.new('ShaderNodeVertexColor')
        node.layer_name = 'Col'
        m.node_tree.links.new(node.outputs['Color'], bsdf.inputs['Base Color'])
    else:
        bsdf.inputs['Base Color'].default_value = lin(rgba)
    return m


MAT_SKIN = material('skin', rough=0.72, vertex=True)
MAT_APRON = material('apron', srgb('#2f6b45'), rough=0.85)
MAT_TRIM = material('trim', srgb('#e2b23c'), rough=0.35, metal=0.55)
body.data.materials.append(MAT_SKIN)


# ---------------------------------------------------------------- small parts, built with bmesh
def new_obj(name, bm, mat):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    return ob


def paint(ob, colours):
    """colours: one RGBA per vertex."""
    a = ob.data.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
    for c, rgba in zip(a.data, colours):
        c.color_srgb = rgba
    ob.data.color_attributes.active_color = a


def sphere(bm, center, half, rot=None, segs=16, rings=10):
    geom = bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    vs = geom['verts']
    m = Matrix.Diagonal((*half, 1.0))
    if rot is not None:
        m = rot.to_matrix().to_4x4() @ m
    bmesh.ops.transform(bm, matrix=Matrix.Translation(center) @ m, verts=vs)
    return vs


parts = {}  # name -> (object, bone)

# ears: a light rim with a dark inside, tilted out, one mesh per ear so the springs can swing each one
for side, s in (('L', 1), ('R', -1)):
    bm = bmesh.new()
    tilt = Quaternion((0, 1, 0), math.radians(22 * s)) @ Quaternion((1, 0, 0), math.radians(-12))
    c = Vector((0.18 * s, 0.01, 1.545))
    rim = sphere(bm, c, (0.075, 0.026, 0.09), tilt, segs=14, rings=8)
    inner = sphere(bm, c + Vector((0, -0.014, -0.006)), (0.055, 0.018, 0.068), tilt, segs=14, rings=8)
    ob = new_obj(f'ear_shape.{side}', bm, MAT_SKIN)
    paint(ob, [EAR_RIM] * len(rim) + [DARK] * len(inner))
    parts[ob.name] = (ob, f'ear.{side}')

# apron: a front panel that follows the belly, a waistband and a bow at the back
def band_points(z, grow, n=40):
    # cast from inside the belly outwards: from outside, the rays to the sides would hit his hands first
    pts = []
    for i in range(n):
        a = 2 * math.pi * i / n
        d = Vector((math.cos(a), math.sin(a), 0))
        hit, loc, *_ = body.ray_cast(Vector((0, 0, z)), d)
        pts.append((loc if hit else d * 0.35 + Vector((0, 0, z))) + d * grow)
    return pts


def strip(bm, rows):
    """rows: list of equal-length point lists; makes a quad strip surface."""
    grid = [[bm.verts.new(p) for p in r] for r in rows]
    for r0, r1 in zip(grid, grid[1:]):
        for j in range(len(r0) - 1):
            bm.faces.new((r0[j], r0[j + 1], r1[j + 1], r1[j]))
    return grid


# eyes: one round eyeball each, its pole (where the pupil is) facing forward and a little outward, set into the head so
# about 40 % shows. UVs go round that pole, so the page can paint the iris as rings; vertex colours give a plain iris
# for other 3D apps. Above each, an upper lid: a skin part-shell that the `lids` bone turns down to blink.
EYE_R, EYE_OUT = 0.036, math.radians(15)
IRIS_RINGS = ((0.11, PUPIL), (0.34, IRIS), (0.37, IRIS_RING), (2.0, EYE_WHITE))  # r = angle from the front pole / pi
eye_centres = []
bm = bmesh.new()
uv_layer = bm.loops.layers.uv.verify()
colours = []
for s in (1, -1):
    x, z = 0.105 * s, 1.345
    fwd = Vector((math.sin(EYE_OUT) * s, -math.cos(EYE_OUT), 0))
    centre = Vector((x, surface(x, z), z)) - fwd * (0.2 * EYE_R)
    eye_centres.append(centre)
    turn = Vector((0, 0, 1)).rotation_difference(fwd).to_matrix().to_4x4()
    geom = bmesh.ops.create_uvsphere(bm, u_segments=24, v_segments=16, radius=EYE_R, calc_uvs=True,
                                     matrix=Matrix.Translation(centre) @ turn)
    for v in geom['verts']:
        r = (v.co - centre).angle(fwd) / math.pi
        colours.append(next(c for edge, c in IRIS_RINGS if r < edge))
eyes = new_obj('eyes', bm, MAT_SKIN)
paint(eyes, colours)
parts['eyes'] = (eyes, 'head')

LID_FROM, LID_TO, LID_ACROSS = math.radians(40), math.radians(200), math.radians(80)
bm = bmesh.new()
for s, centre in zip((1, -1), eye_centres):
    fwd = Vector((math.sin(EYE_OUT) * s, -math.cos(EYE_OUT), 0))
    up = Vector((0, 0, 1))
    right = fwd.cross(up).normalized()
    rows = []
    for i in range(9):
        th = LID_FROM + (LID_TO - LID_FROM) * i / 8
        rows.append([centre + (math.cos(ph) * (math.cos(th) * fwd + math.sin(th) * up) + math.sin(ph) * right) * EYE_R * 1.06
                     for ph in (-LID_ACROSS + 2 * LID_ACROSS * j / 8 for j in range(9))])
    strip(bm, rows)
bmesh.ops.solidify(bm, geom=[f for f in bm.faces], thickness=0.004)
eyelids = new_obj('eyelids', bm, MAT_SKIN)  # not 'lids': that is the bone, and the page finds both by name
paint(eyelids, [DARK] * len(eyelids.data.vertices))
parts['eyelids'] = (eyelids, 'lids')

def panel_rows(z_top, z_bottom, half_angle, grow, nr=7, nc=13):
    rows = []
    for i in range(nr):
        z = z_top + (z_bottom - z_top) * i / (nr - 1)
        row = []
        for j in range(nc):
            a = -math.pi / 2 + half_angle * (2 * j / (nc - 1) - 1)  # centred on the front (-Y)
            d = Vector((math.cos(a), math.sin(a), 0))
            hit, loc, *_ = body.ray_cast(Vector((0, 0, z)) + d, -d)
            flare = 0.012 * i / (nr - 1)  # the cloth hangs a little away from the legs
            row.append((loc if hit else d * 0.33 + Vector((0, 0, z))) + d * (grow + flare))
        rows.append(row)
    return rows


bm = bmesh.new()
APRON_TOP, APRON_BOTTOM, APRON_HALF = 0.62, 0.30, math.radians(62)
strip(bm, panel_rows(APRON_TOP, APRON_BOTTOM, APRON_HALF, 0.014))
ring_a, ring_b = band_points(APRON_TOP + 0.03, 0.016), band_points(APRON_TOP - 0.005, 0.016)
grid = strip(bm, [ring_a + ring_a[:1], ring_b + ring_b[:1]])
back = band_points(APRON_TOP + 0.012, 0.03)[10]  # the point straight behind (+Y)
for s in (1, -1):  # the two loops of the bow
    sphere(bm, back + Vector((0.035 * s, 0.012, 0)), (0.035, 0.012, 0.022), segs=10, rings=6)
sphere(bm, back + Vector((0, 0.016, 0)), (0.014, 0.012, 0.016), segs=8, rings=6)
bmesh.ops.solidify(bm, geom=[f for f in bm.faces], thickness=0.006)
apron = new_obj('apron', bm, MAT_APRON)
parts['apron'] = (apron, 'hips')

# trim: a gold edge along the apron's hem and sides (shown with the festive outfits)
bm = bmesh.new()
rows = panel_rows(APRON_TOP, APRON_BOTTOM, APRON_HALF, 0.02)
hem = rows[-1]
up = [p + Vector((0, 0, 0.022)) for p in hem]
strip(bm, [up, hem])
for col_i in (0, -1):
    side = [r[col_i] for r in rows]
    inward = 1 if col_i == 0 else -1
    strip(bm, [side, [p + (rows[0][col_i + inward] - rows[0][col_i]).normalized() * 0.02 for p in side]])
bmesh.ops.solidify(bm, geom=[f for f in bm.faces], thickness=0.004)
trim = new_obj('trim', bm, MAT_TRIM)
parts['trim'] = (trim, 'hips')

# strings: two ties hanging from the bow, each following its spring chain
STRING_LEN = 0.26
string_root = back + Vector((0, 0.02, -0.01))
chains = {}
bm = bmesh.new()
for side, s in (('L', 1), ('R', -1)):
    pts = [string_root + Vector((0.02 * s + 0.012 * s * i, 0.004 * i, -STRING_LEN * i / 3)) for i in range(4)]
    chains[side] = pts
    for a, b in zip(pts, pts[1:]):
        d = b - a
        geom = bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.009, radius2=0.009, depth=d.length)
        rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix().to_4x4()
        bmesh.ops.transform(bm, matrix=Matrix.Translation((a + b) / 2) @ rot, verts=geom['verts'])
strings = new_obj('strings', bm, MAT_APRON)

# songkok (Hari Raya): a black oval cap on top of the head
bm = bmesh.new()
geom = bmesh.ops.create_cone(bm, cap_ends=True, segments=24, radius1=1.0, radius2=0.96, depth=1.0)
bmesh.ops.transform(bm, matrix=Matrix.Translation((0, 0.01, 1.555)) @ Matrix.Rotation(math.radians(-8), 4, 'X')
                    @ Matrix.Diagonal((0.105, 0.14, 0.10, 1.0)), verts=geom['verts'])
songkok = new_obj('songkok', bm, MAT_SKIN)
paint(songkok, [SONGKOK] * len(songkok.data.vertices))
parts['songkok'] = (songkok, 'head')

# oranges (Chinese New Year): one in each hand, with a leaf
for side, s in (('L', 1), ('R', -1)):
    bm = bmesh.new()
    c = Vector((0.66 * s, -0.10, 0.56))
    fruit = sphere(bm, c, (0.06, 0.06, 0.055), segs=14, rings=9)
    leaf = sphere(bm, c + Vector((0.01 * s, 0.0, 0.058)), (0.025, 0.009, 0.006), segs=8, rings=5)
    ob = new_obj(f'orange.{side}', bm, MAT_SKIN)
    paint(ob, [ORANGE] * len(fruit) + [LEAF] * len(leaf))
    parts[ob.name] = (ob, f'hand.{side}')

# ---------------------------------------------------------------- skeleton
bpy.ops.object.armature_add(location=(0, 0, 0))
rig = bpy.context.active_object
rig.name = rig.data.name = 'rig'
bpy.ops.object.mode_set(mode='EDIT')
eb = rig.data.edit_bones
eb.remove(eb[0])
BONES = {}  # name -> (head, tail, parent, deforms the body)


def bone(name, head, tail, parent=None, deform=True):
    BONES[name] = (Vector(head), Vector(tail), parent, deform)


bone('root', (0, 0, 0), (0, 0, 0.12), None, False)
bone('hips', (0, 0, 0.46), (0, 0, 0.70), 'root')
bone('spine', (0, 0, 0.70), (0, 0, 0.88), 'hips')
bone('chest', (0, 0, 0.88), (0, 0, 1.06), 'spine')
bone('neck', (0, 0, 1.06), (0, -0.02, 1.16), 'chest')
bone('head', (0, -0.02, 1.16), (0, -0.02, 1.50), 'neck')
bone('snout', (0, -0.22, 1.26), (0, -0.45, 1.10), 'head')
LIDS_AT = (eye_centres[0] + eye_centres[1]) / 2  # turning about X here swings both lids round their eyes
bone('lids', LIDS_AT, LIDS_AT + Vector((0, 0, 0.05)), 'head', False)
for side, s in (('L', 1), ('R', -1)):
    bone(f'ear.{side}', (0.16 * s, 0.01, 1.48), (0.20 * s, 0.01, 1.63), 'head', False)
    bone(f'upper_arm.{side}', (0.27 * s, 0, 1.0), (0.45 * s, -0.015, 0.81), 'chest')
    bone(f'lower_arm.{side}', (0.45 * s, -0.015, 0.81), (0.60 * s, -0.03, 0.64), f'upper_arm.{side}')
    bone(f'hand.{side}', (0.60 * s, -0.03, 0.64), (0.68 * s, -0.045, 0.53), f'lower_arm.{side}')
    bone(f'upper_leg.{side}', (0.16 * s, 0, 0.44), (0.16 * s, -0.01, 0.22), 'hips')
    bone(f'lower_leg.{side}', (0.16 * s, -0.01, 0.22), (0.16 * s, -0.03, 0.10), f'upper_leg.{side}')
    bone(f'foot.{side}', (0.16 * s, -0.03, 0.10), (0.16 * s, -0.17, 0.04), f'lower_leg.{side}')
    pts = chains[side]
    for i in range(3):
        bone(f'string.{side}.{i + 1}', pts[i], pts[i + 1], 'hips' if i == 0 else f'string.{side}.{i}', False)
for name, (h, t, parent, deform) in BONES.items():
    b = eb.new(name)
    b.head, b.tail, b.roll = h, t, 0.0
    b.use_deform = deform
    if parent:
        b.parent = eb[parent]
        b.use_connect = (eb[parent].tail - h).length < 1e-6
bpy.ops.object.mode_set(mode='OBJECT')

# body: automatic weights from the bones that deform it, then at most 4 per vertex, normalised
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True)
rig.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.object.parent_set(type='ARMATURE_AUTO')
activate(body)
hips_group = body.vertex_groups.get('hips') or body.vertex_groups.new(name='hips')
for v in body.data.vertices:
    if not any(g.weight > 1e-4 for g in v.groups):
        hips_group.add([v.index], 1.0, 'REPLACE')
bpy.ops.object.vertex_group_clean(group_select_mode='ALL', limit=0.01)
bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
bpy.ops.object.vertex_group_normalize_all(group_select_mode='ALL', lock_active=False)
for b in rig.data.bones:
    b.use_deform = True  # the ear and string bones drive their own parts


def skin(ob, weights):
    """weights: per vertex, a {bone: weight} dict."""
    ob.parent = rig
    ob.matrix_parent_inverse = rig.matrix_world.inverted()
    for v, w in zip(ob.data.vertices, weights):
        for name, value in w.items():
            (ob.vertex_groups.get(name) or ob.vertex_groups.new(name=name)).add([v.index], value, 'REPLACE')
    mod = ob.modifiers.new('rig', 'ARMATURE')
    mod.object = rig


for ob, bone_name in parts.values():
    skin(ob, [{bone_name: 1.0}] * len(ob.data.vertices))


def nearest_string(side, p):
    pts = chains[side]
    best, best_d = 1, 1e9
    for i in range(3):
        a, b = pts[i], pts[i + 1]
        t = max(0.0, min(1.0, (p - a).dot(b - a) / (b - a).length_squared))
        d = (a + (b - a) * t - p).length
        if d < best_d:
            best, best_d = i + 1, d
    return f'string.{side}.{best}'


skin(strings, [{nearest_string('L' if v.co.x > string_root.x else 'R', v.co): 1.0} for v in strings.data.vertices])

# ---------------------------------------------------------------- moves
pb = rig.pose.bones
for p in pb:
    p.rotation_mode = 'QUATERNION'
SPRINGS = {n for n in BONES if n.startswith(('ear.', 'string.'))}
KEYED = [n for n in BONES if n not in SPRINGS and n not in ('root', 'lids')]  # the page drives springs and blinks
REST = {n: rig.data.bones[n].matrix_local.to_3x3() for n in BONES}
Y = Vector((0, 1, 0))


def q_axis(axis, deg):
    return Quaternion(Vector({'X': (1, 0, 0), 'Y': (0, 1, 0), 'Z': (0, 0, 1)}[axis]), math.radians(deg))


def posed(name, pose):
    """Armature-space rotation of a bone under a pose (dict of local quaternions)."""
    parent = BONES[name][2]
    q = pose.get(name, Quaternion()).to_matrix()
    if parent is None:
        return REST[name] @ q
    return posed(parent, pose) @ REST[parent].inverted() @ REST[name] @ q


def aim(name, direction, pose):
    """Local rotation that points a bone along an armature-space direction, given its parents' pose."""
    parent = BONES[name][2]
    frame = REST[name] if parent is None else posed(parent, pose) @ REST[parent].inverted() @ REST[name]
    return Y.rotation_difference((frame.inverted() @ Vector(direction)).normalized())


def build(spec):
    """spec: list of (bone, ('aim', dir) | ('rot', axis, deg) | ('rots', [(axis, deg), ...])) in parent-first order."""
    pose = {}
    for name, how in spec:
        if how[0] == 'aim':
            pose[name] = aim(name, how[1], pose)
        elif how[0] == 'rot':
            pose[name] = q_axis(how[1], how[2])
        else:
            q = Quaternion()
            for axis, deg in how[1]:
                q = q @ q_axis(axis, deg)
            pose[name] = q
    return pose


def arms(l_up, l_low, r_up, r_low):
    return [('upper_arm.L', ('aim', l_up)), ('lower_arm.L', ('aim', l_low)), ('hand.L', ('aim', l_low)),
            ('upper_arm.R', ('aim', r_up)), ('lower_arm.R', ('aim', r_low)), ('hand.R', ('aim', r_low))]


IDLE_ARMS = arms((0.13, -0.02, -0.21), (0.12, -0.05, -0.2), (-0.13, -0.02, -0.21), (-0.12, -0.05, -0.2))


def idle_pose(breath, look, wiggle):
    return build([('hips', ('rot', 'X', 0)), ('spine', ('rot', 'X', 0)), ('chest', ('rot', 'X', -1.5 * breath)),
                  ('neck', ('rot', 'X', 0)), ('head', ('rots', [('X', -3 * breath), ('Z', 4 * look)])),
                  ('snout', ('rot', 'X', 6 * wiggle))] + IDLE_ARMS)


IDLE0 = idle_pose(0, 0, 0)


def key_clip(name, keys, hips_z=None):
    """keys: list of (seconds, pose). Every keyed bone gets a key on every keyframe."""
    act = bpy.data.actions.new(name)
    rig.animation_data_create()
    rig.animation_data.action = act
    for i, (sec, pose) in enumerate(keys):
        f = round(sec * FPS)
        for n in KEYED:
            pb[n].rotation_quaternion = pose.get(n, Quaternion())
            pb[n].keyframe_insert('rotation_quaternion', frame=f, group=n)
        pb['hips'].location = (0, 0, 0) if hips_z is None else (0, hips_z[i], 0)  # bone-local Y is world up
        pb['hips'].keyframe_insert('location', frame=f, group='hips')
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 0, act)
    track.mute = True
    rig.animation_data.action = None
    return act


key_clip('idle', [(0, IDLE0), (1, idle_pose(0.5, 1, 1)), (2, idle_pose(1, 0, 0)), (3, idle_pose(0.5, -1, -1)), (4, IDLE0)])

WAVE_UP = (-0.42, -0.12, 0.9)
def wave_pose(swing):
    return build([('chest', ('rot', 'Z', -3)), ('head', ('rots', [('Z', -8), ('X', -4)]))]
                 + arms((0.13, -0.02, -0.21), (0.12, -0.05, -0.2), WAVE_UP, (-0.1 + 0.45 * swing, -0.2, 1.0)))
key_clip('wave', [(0, IDLE0), (0.35, wave_pose(0)), (0.6, wave_pose(-1)), (0.85, wave_pose(1)), (1.1, wave_pose(-1)),
                  (1.35, wave_pose(1)), (1.6, wave_pose(0)), (2.2, IDLE0)])

# The dance: an 8-count groove at 120 beats a minute (4 s, looping), keyed on every frame from functions of the beat b.
# Counts 1-4: weight shifts from foot to foot, the hips dip on every beat and the free foot taps; elbows bent, arms
# swinging against the step; the head nods a quarter beat late. Counts 5-6: a hip roll with both arms waving overhead.
# Counts 7-8: a crouch on the "and", a small hop, land on 7 pointing at the viewer, a shoulder shimmy on 8, then back to
# the count-1 pose. The feet are placed by a two-bone leg solver, so a planted foot never slides.
RESTM = {n: rig.data.bones[n].matrix_local.copy() for n in BONES}
L_UP = (BONES['upper_leg.L'][1] - BONES['upper_leg.L'][0]).length
L_LOW = (BONES['lower_leg.L'][1] - BONES['lower_leg.L'][0]).length
ANKLE = {side: BONES[f'foot.{side}'][0].copy() for side in ('L', 'R')}


def pose_matrix(name, pose, hips_loc):
    """Armature-space matrix of a posed bone (its head is the translation)."""
    parent = BONES[name][2]
    basis = Matrix.Translation(hips_loc if name == 'hips' else Vector()) @ pose.get(name, Quaternion()).to_matrix().to_4x4()
    if parent is None:
        return RESTM[name] @ basis
    return pose_matrix(parent, pose, hips_loc) @ RESTM[parent].inverted() @ RESTM[name] @ basis


def solve_leg(side, ankle, pose, hips_loc):
    """Bend the leg so its ankle lands on `ankle`, knee forward, foot flat. True if it had to stretch short of it."""
    hip = pose_matrix(f'upper_leg.{side}', pose, hips_loc).translation
    to = ankle - hip
    d = min(max(to.length, abs(L_UP - L_LOW) + 1e-4), L_UP + L_LOW - 1e-4)
    along = to.normalized()
    a = (L_UP ** 2 - L_LOW ** 2 + d ** 2) / (2 * d)
    pole = Vector((0, -1, 0))
    knee = hip + along * a + (pole - along * pole.dot(along)).normalized() * math.sqrt(max(0.0, L_UP ** 2 - a ** 2))
    pose[f'upper_leg.{side}'] = aim(f'upper_leg.{side}', knee - hip, pose)
    pose[f'lower_leg.{side}'] = aim(f'lower_leg.{side}', hip + along * d - knee, pose)
    # the foot keeps its rest frame (flat, facing the same way), so it neither rolls with the shin nor turns with the hips
    parent = pose_matrix(f'lower_leg.{side}', pose, hips_loc) @ RESTM[f'lower_leg.{side}'].inverted() @ RESTM[f'foot.{side}']
    pose[f'foot.{side}'] = (parent.to_3x3().inverted() @ RESTM[f'foot.{side}'].to_3x3()).to_quaternion()
    return to.length > L_UP + L_LOW - 1e-4


def ease(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0)))
    return t * t * (3 - 2 * t)


def tap(b, first):
    """A foot's lift on beats first, first + 2, ...: a soft bump 0.3 beats either side of each."""
    x = ((b - first + 1) % 2) - 1
    return math.cos(math.pi * x / 0.6) ** 2 if abs(x) < 0.3 else 0.0


def mix(vectors_weights):
    return tuple(sum(v[i] * w for v, w in vectors_weights) for i in range(3))


def mirror(v):
    return (-v[0], v[1], v[2])


SWAY, BASE_DIP, BEAT_DIP, TAP, HOP = 0.05, 0.03, 0.03, 0.035, 0.04


def dance_frame(b):
    """(pose, hips location in its bone space, frames stretched) at beat b in [0, 8]."""
    w_roll = ease(4.0, 4.3, b) * (1 - ease(5.1, 5.35, b))
    w_end = ease(5.1, 5.35, b) * (1 - ease(7.5, 8.0, b))
    w_groove = 1 - w_roll - w_end
    sway = math.cos(math.pi * b)  # +1 on even beats: weight on his right foot (-X)
    beat = 0.5 + 0.5 * math.cos(2 * math.pi * b)  # 1 on every beat

    # hips: over the weight foot, down on the beat; a circle in the roll; crouch, hop and land at the end
    u = (b - 5.65) / 0.35
    air = 4 * HOP * u * (1 - u) if 0 < u < 1 else 0.0
    x = -SWAY * sway
    forward = 0.04 * math.sin(math.pi * (b - 4)) * w_roll
    z = (-BASE_DIP - BEAT_DIP * beat * (w_groove + w_roll)
         - 0.05 * ease(5.35, 5.55, b) * (1 - ease(5.58, 5.65, b))          # crouch, then push off
         + air
         - 0.05 * math.sin(math.pi * min(1.0, max(0.0, (b - 6.0) / 0.4))))  # land soft
    hips_loc = REST['hips'].inverted() @ Vector((x, -forward, z))

    # arms: groove (elbows bent, swinging against the step, forearms up on the beat), roll (waving overhead), end
    f, snap = 0.5 * sway, 0.4 * beat
    groove = ((0.42, -f, -0.8), (0.12, -0.9 - 0.3 * f, 0.05 + snap), (-0.42, f, -0.8), (-0.12, -0.9 + 0.3 * f, 0.05 + snap))
    wave = 0.4 * math.sin(math.pi * (b - 4))
    roll = ((0.35, -0.1, 0.93), (0.15 + wave, -0.1, 1.0), (-0.35, -0.1, 0.93), (-0.15 + wave, -0.1, 1.0))
    back, up = ((0.3, 0.45, -0.84), (0.25, 0.5, -0.8)), ((0.5, -0.3, 0.6), (0.4, -0.5, 0.75))
    point, on_hip = ((-0.12, -0.97, 0.2), (-0.08, -0.99, 0.12)), ((0.55, 0.15, -0.55), (-0.45, -0.35, -0.6))
    e1, e2 = ease(5.6, 5.75, b), ease(5.92, 6.08, b)  # arms back for the crouch, up in the air, then the point
    end_l = [mix([(back[k], (1 - e1)), (up[k], e1 * (1 - e2)), (on_hip[k], e2)]) for k in (0, 1)]
    end_r = [mix([(mirror(back[k]), (1 - e1)), (mirror(up[k]), e1 * (1 - e2)), (point[k], e2)]) for k in (0, 1)]
    end = (end_l[0], end_l[1], end_r[0], end_r[1])
    arm = [mix([(groove[k], w_groove), (roll[k], w_roll), (end[k], w_end)]) for k in range(4)]

    shimmy = 8 * math.sin(4 * math.pi * (b - 7)) * ease(6.9, 7.05, b) * (1 - ease(7.6, 7.9, b))
    nod = 5 * (0.5 + 0.5 * math.cos(2 * math.pi * (b - 0.25))) * (w_groove + w_roll) + 5 * ease(5.95, 6.1, b) * (1 - ease(6.5, 7.2, b))
    pose = build([('hips', ('rots', [('Y', -4 * sway * w_groove), ('Z', 3 * sway * (w_groove + w_roll))])),
                  ('spine', ('rots', [('X', 4 * math.sin(math.pi * (b - 4)) * w_roll), ('Z', -2 * sway * w_groove)])),
                  ('chest', ('rots', [('Y', 10 * sway * w_groove + shimmy), ('X', -3 * e2 * w_end)])),
                  ('head', ('rots', [('X', nod), ('Z', -5 * sway * w_groove + 6 * math.sin(math.pi * (b - 4)) * w_roll)])),
                  ('snout', ('rot', 'X', 7 * math.sin(2 * math.pi * (b - 0.45))))]
                 + arms(*arm))
    stretched = 0
    for side, lift in (('L', TAP * tap(b, 0) * w_groove + air), ('R', TAP * tap(b, 1) * w_groove + air)):
        stretched += solve_leg(side, ANKLE[side] + Vector((0, 0, lift)), pose, hips_loc)
    return pose, hips_loc, stretched


def key_frames(name, frames):
    """frames: list of (frame, pose, hips location); linear between frames (a key on every one)."""
    act = bpy.data.actions.new(name)
    rig.animation_data_create()
    rig.animation_data.action = act
    last = {}
    for f, pose, loc in frames:
        for n in KEYED:
            q = pose.get(n, Quaternion())
            if n in last and last[n].dot(q) < 0:  # keep each bone's rotations on one side, so no frame flips
                q = -q
            last[n] = q
            pb[n].rotation_quaternion = q
            pb[n].keyframe_insert('rotation_quaternion', frame=f, group=n)
        pb['hips'].location = loc
        pb['hips'].keyframe_insert('location', frame=f, group='hips')
    for fc in act.fcurves:
        for k in fc.keyframe_points:
            k.interpolation = 'LINEAR'
    track = rig.animation_data.nla_tracks.new()
    track.name = name
    track.strips.new(name, 0, act)
    track.mute = True
    rig.animation_data.action = None
    return act


DANCE_FRAMES = 4 * FPS
dance = [dance_frame(8 * i / DANCE_FRAMES) for i in range(DANCE_FRAMES + 1)]
key_frames('dance', [(i, pose, loc) for i, (pose, loc, _) in enumerate(dance)])
DANCE_STRETCHED = sum(s for *_, s in dance)

BOWED = build([('spine', ('rot', 'X', 12)), ('chest', ('rot', 'X', 14)), ('neck', ('rot', 'X', 6)), ('head', ('rot', 'X', 10))]
              + arms((0.12, -0.65, -0.35), (-0.55, -0.5, 0.35), (-0.12, -0.65, -0.35), (0.55, -0.5, 0.35)))
key_clip('bow', [(0, IDLE0), (0.6, BOWED), (1.6, BOWED), (2.4, IDLE0)])

for p in pb:  # back to the rest pose for export
    p.rotation_quaternion = Quaternion()
    p.location = (0, 0, 0)

# ---------------------------------------------------------------- export
bpy.ops.object.select_all(action='DESELECT')
for ob in scene.objects:
    if ob.type == 'MESH':
        ob.data.name = ob.name
bpy.ops.export_scene.gltf(
    filepath=OUT, export_format='GLB', export_yup=True, export_apply=False, use_selection=False,
    export_texcoords=True, export_normals=True, export_vertex_color='MATERIAL', export_skins=True,
    export_all_influences=False, export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=False,
    export_optimize_animation_size=True, export_optimize_animation_keep_anim_armature=False,
    export_def_bones=False, export_cameras=False, export_lights=False, export_materials='EXPORT')

tris = sum(len(p.vertices) - 2 for p in body.data.polygons)
print('RESULT', {'dance_stretched_legs': DANCE_STRETCHED, 'body_quads': len(body.data.polygons), 'body_tris': tris, 'body_verts': len(body.data.vertices),
                 'height': round(body.dimensions.z, 3), 'bones': len(BONES), 'bytes': os.path.getsize(OUT),
                 'seconds': round(time.time() - T0, 2)})
