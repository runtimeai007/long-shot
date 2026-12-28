"""Makes Wren: helmet, jacket, trousers, boots, gloves, armor, backpack and rifle, on a free body with bones.

The body and the moves are from the Universal Animation Library 1 and 2 by Quaternius (CC0), standard version:
https://opengameart.org/content/universal-animation-library and .../universal-animation-library-2

How it works: the bare body is turned into a grid that says how far every point is from the skin. Clothes are
"everything closer than 2 cm", cut off at the hem, with folds pushed in. So they fit, and bend with the bones.

Needs numpy, scipy, scikit-image and fast-simplification. Run it with:
python3 tools/make-wren.py Mannequin_F.glb AnimationLibrary_Godot_Standard.glb assets/wren/wren.glb
"""
import json, struct, sys
import numpy as np
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates, binary_fill_holes
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation as R
from skimage.measure import marching_cubes
import fast_simplification

BODY, MOVES, OUT = sys.argv[1:4]
rng = np.random.default_rng(11)
TYPES = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


# ---------- Reading .glb files ----------
class Glb:
    def __init__(self, file):
        raw = open(file, 'rb').read()
        head = struct.unpack('<I', raw[12:16])[0]
        self.doc, self.blob = json.loads(raw[20:20 + head]), raw[28 + head:]
        self.nodes = self.doc['nodes']
        self.up = {c: i for i, n in enumerate(self.nodes) for c in n.get('children', [])}

    def read(self, index):
        a = self.doc['accessors'][index]
        view, wide = self.doc['bufferViews'][a['bufferView']], WIDE[a['type']]
        start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
        step = view.get('byteStride')
        kind = np.dtype(TYPES[a['componentType']])
        if step and step != kind.itemsize * wide:
            rows = np.frombuffer(self.blob, 'u1', step * (a['count'] - 1) + kind.itemsize * wide, start)
            rows = np.lib.stride_tricks.sliding_window_view(rows, kind.itemsize * wide)[::step]
            return np.frombuffer(rows.tobytes(), kind).reshape(a['count'], wide)
        return np.frombuffer(self.blob, kind, a['count'] * wide, start).reshape(a['count'], wide)

    def rest(self, i):
        n = self.nodes[i]
        return np.array(n.get('translation', [0, 0, 0]), float), R.from_quat(n.get('rotation', [0, 0, 0, 1]))

    def chain(self, i):
        out = [i]
        while out[-1] in self.up: out.append(self.up[out[-1]])
        return out[::-1]

    # Where a bone is and how it is turned, from the root on. moved: other turns and places for some nodes.
    def world(self, i, moved={}):
        at, turn = np.zeros(3), R.identity()
        for k in self.chain(i):
            t, r = moved.get(k, self.rest(k))
            at, turn = at + turn.apply(t), turn * r
        return at, turn


body = Glb(BODY)
skin = body.doc['skins'][0]
bones = [body.nodes[i]['name'] for i in skin['joints']]
number = {name: i for i, name in enumerate(bones)}
points, faces, weights = [], [], []
for part in body.doc['meshes'][0]['primitives']:
    base = sum(map(len, points))
    points.append(body.read(part['attributes']['POSITION']).astype(float))
    faces.append(body.read(part['indices']).astype(int).reshape(-1, 3) + base)
    j, w = body.read(part['attributes']['JOINTS_0']).astype(int), body.read(part['attributes']['WEIGHTS_0']).astype(float)
    if w.max() > 1.5: w = w / 255
    full = np.zeros((len(j), len(bones)))
    for k in range(4): np.add.at(full, (np.arange(len(j)), j[:, k]), w[:, k])
    weights.append(full / full.sum(1, keepdims=True))
points, faces, weights = np.concatenate(points), np.concatenate(faces), np.concatenate(weights)

# Dots all over the skin
a, b, c = (points[faces[:, k]] for k in range(3))
area = np.linalg.norm(np.cross(b - a, c - a), axis=1) / 2


def dots(count):
    pick = rng.choice(len(faces), count, p=area / area.sum())
    u, v = rng.random((2, count, 1))
    flip = (u + v) > 1
    u, v = np.where(flip, 1 - u, u), np.where(flip, 1 - v, v)
    return a[pick] + (b[pick] - a[pick]) * u + (c[pick] - a[pick]) * v


many = dots(3_000_000)


# ---------- A box of space, and how far every point in it is from the skin ----------
class Space:
    def __init__(self, low, high, step):
        self.low, self.step = np.array(low, float), step
        self.size = np.ceil((np.array(high) - low) / step).astype(int) + 1
        axes = [self.low[k] + np.arange(self.size[k]) * step for k in range(3)]
        self.x, self.y, self.z = np.meshgrid(*axes, indexing='ij', sparse=True)

    def skin(self, blur=1.4):
        inside = np.zeros(self.size, bool)
        at = np.round((many - self.low) / self.step).astype(int)
        at = at[((at >= 0) & (at < self.size)).all(1)]
        inside[tuple(at.T)] = True
        # Fill it, also where the body goes on outside this box
        for k in range(3): inside |= np.stack([binary_fill_holes(s) for s in np.moveaxis(inside, k, 0)]).transpose(np.argsort([k] + [i for i in range(3) if i != k]))
        far = (distance_transform_edt(~inside) - distance_transform_edt(inside)) * self.step + self.step / 2
        return gaussian_filter(far, blur)

    def sample(self, field, p, order=1):
        return map_coordinates(field, ((p - self.low) / self.step).T, order=order, mode='nearest')

    # Soft folds. along: how many times longer a fold is in each direction
    def folds(self, seed, size, along):
        r = np.random.default_rng(seed)
        small = np.maximum(4, np.ceil(self.size * self.step / (np.array(along) * size) * 2.2).astype(int))
        lumps = gaussian_filter(r.normal(size=small), 0.75, mode='nearest')
        grid = np.meshgrid(*[np.linspace(0, small[k] - 1, self.size[k]) for k in range(3)], indexing='ij')
        # Bend the folds a bit, so they do not look like rings
        bend = gaussian_filter(r.normal(size=np.maximum(4, small // 3)), 0.8, mode='nearest')
        warp = map_coordinates(bend, [g * (bend.shape[k] - 1) / max(1, small[k] - 1) for k, g in enumerate(grid)], order=1)
        out = map_coordinates(lumps, [g + warp * 1.6 / max(1e-6, along[k]) for k, g in enumerate(grid)], order=3, mode='nearest')
        out /= out.std() + 1e-9
        return 1 - np.abs(out) * 1.25                            # round hills with narrow creases


smooth = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def both(a, b, k=0.0):                                       # where both are true, with a rounded edge k
    if not k: return np.maximum(a, b)
    h = np.clip(0.5 - 0.5 * (b - a) / k, 0, 1)
    return b + (a - b) * h + k * h * (1 - h)
def either(a, b, k=0.0): return -both(-a, -b, k)
length = lambda *v: np.sqrt(sum(x * x for x in v))
def block(s, at, half, round=0.01, turn=None):               # a box with round edges
    x, y, z = s.x - at[0], s.y - at[1], s.z - at[2]
    if turn is not None:
        m = turn.inv().as_matrix()
        x, y, z = (m[k, 0] * x + m[k, 1] * y + m[k, 2] * z for k in range(3))
    q = [np.abs(v) - h + round for v, h in zip((x, y, z), half)]
    return length(*[np.maximum(v, 0) for v in q]) + np.minimum(np.maximum(np.maximum(q[0], q[1]), q[2]), 0) - round
def rod(s, a, b, r):                                         # a round bar between two points
    a, b = np.array(a, float), np.array(b, float)
    d = b - a
    x, y, z = s.x - a[0], s.y - a[1], s.z - a[2]
    t = np.clip((x * d[0] + y * d[1] + z * d[2]) / d.dot(d), 0, 1)
    return length(x - d[0] * t, y - d[1] * t, z - d[2] * t) - r
def egg(s, at, r):
    x, y, z = (s.x - at[0]) / r[0], (s.y - at[1]) / r[1], (s.z - at[2]) / r[2]
    k = length(x, y, z)
    return (k - 1) * k / np.maximum(1e-6, length(x / r[0], y / r[1], z / r[2]))


pieces, solids = [], []                                      # solids: for the dark corners between things


# field: below zero is inside. bone: a stiff part that hangs on one bone. Without it, it bends like the skin below it.
def add(name, look, space, field, triangles, bone=None, tint=None, soft=14):
    v, f, _, _ = marching_cubes(field, 0, spacing=(space.step,) * 3)
    v += space.low
    f = f[:, ::-1]
    if len(f) > triangles: v, f = fast_simplification.simplify(v.astype('f4'), f.astype('i4'), target_count=triangles, agg=3)
    v = np.asarray(v, float); f = np.asarray(f, int)
    # Snap back to the true shape, and take the light direction from it: rounder than the triangles
    grad = [np.gradient(field, space.step, axis=k) for k in range(3)]
    n = np.stack([space.sample(g, v) for g in grad], 1)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-9
    face = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    if (face * n[f].mean(1)).sum() < 0: f = f[:, ::-1]
    if bone:
        w = np.zeros((len(v), len(bones))); w[:, number[bone]] = 1
    else:
        far, near = tree.query(v, 24)
        share = 1 / (far + 0.012) ** 2
        w = (weights[near] * share[..., None]).sum(1)
        edges = np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]])
        for _ in range(soft):
            total, count = w.copy(), np.ones(len(v))
            np.add.at(total, edges[:, 0], w[edges[:, 1]]); np.add.at(count, edges[:, 0], 1)
            w = total / count[:, None]
    color = np.ones((len(v), 3)) if tint is None else tint(v)
    pieces.append(dict(name=name, look=look, v=v, n=n, f=f, w=w, color=color))
    solids.append(v)
    print(f'{name:12} {len(f):6} triangles')


tree = cKDTree(points)

# ---------- Clothes ----------
s = Space([-0.72, -0.06, -0.24], [0.72, 1.62, 0.26], 0.0062)
d = s.skin()
ax = np.abs(s.x)
along_arm = s.folds(1, 0.05, [0.62, 1.5, 1.5]); along_leg = s.folds(2, 0.062, [1.6, 0.62, 1.6]); trunk = s.folds(3, 0.07, [2.2, 0.7, 1.4])
inner = smooth(0.005, 0.075, ax)                             # the legs must not grow together

near = lambda x, at, wide: np.exp(-((x - at) / wide) ** 2)
# Trousers: loose at the knee, puffed out above the boots
loose = 0.012 + 0.010 * near(s.y, 0.50, 0.12) + 0.017 * near(s.y, 0.335, 0.05) + 0.004 * near(s.y, 0.8, 0.12)
crease = 0.0016 + 0.0050 * near(s.y, 0.50, 0.10) + 0.0065 * near(s.y, 0.35, 0.07) + 0.0040 * near(s.y, 0.86, 0.07)
legs = d - loose * (0.35 + 0.65 * inner) - crease * along_leg * inner
legs = both(both(legs, s.y - 1.03), 0.285 - s.y, 0.012)
legs = both(legs, ax - 0.30)
add('trousers', 'cloth_dark', s, legs, 4200)

# Jacket: up to a high collar, down over the hips, loose sleeves with folds at the elbow
sleeve = smooth(0.15, 0.21, ax)
loose = 0.021 + sleeve * (0.002 + 0.007 * near(ax, 0.40, 0.09) + 0.006 * near(ax, 0.58, 0.05)) + (0.016 * near(s.y, 1.17, 0.09) + 0.010 * smooth(1.0, 0.86, s.y)) * (1 - sleeve)
crease = sleeve * (0.002 + 0.0055 * near(ax, 0.375, 0.08) + 0.005 * near(ax, 0.56, 0.05) + 0.004 * near(ax, 0.2, 0.05))
calm = d + (gaussian_filter(d, 5.5) - d) * (1 - sleeve) * smooth(1.42, 1.36, s.y)          # the cloth hangs straight instead of following every curve
shell = calm - loose - crease * along_arm - (1 - sleeve) * (0.0016 + 0.0034 * near(s.y, 1.10, 0.10) + 0.003 * near(s.y, 0.93, 0.05)) * trunk
flat = lambda v, wide: smooth(wide + 0.004, wide - 0.004, np.abs(v))                     # 1 in a strip, 0 outside
front = s.z > 0.0
seam = -0.0045 * flat(s.x - 0.020, 0.024) * front + 0.004 * near(s.x, 0.020, 0.004) * front   # the zip on its strip
seam = seam - 0.005 * flat(ax - 0.112, 0.042) * flat(s.y - 0.925, 0.032) * front - 0.004 * flat(ax - 0.112, 0.045) * flat(s.y - 0.953, 0.011) * front   # pockets
seam = seam + 0.0025 * (near(s.y, 1.405, 0.004) * (ax > 0.05) + near(ax, 0.212, 0.004)) - 0.004 * flat(ax - 0.385, 0.05) * smooth(-0.075, -0.09, s.z)     # yoke and elbow patches
band = 0.004 * (near(ax, 0.612, 0.013) + (1 - sleeve) * near(s.y, 0.892, 0.014))       # cuffs and hem
shell = shell + seam - band
coat = both(both(shell, 0.862 - s.y + 0.03 * np.minimum(ax, 0.2) / 0.2, 0.006), ax - 0.628, 0.006)
coat = both(coat, s.y - 1.535, 0.008)
patch = lambda v: np.where(((v[:, 1] > 1.405) & (np.abs(v[:, 0]) > 0.05) & (np.abs(v[:, 0]) < 0.212)) | ((np.abs(np.abs(v[:, 0]) - 0.385) < 0.05) & (v[:, 2] < -0.082)) | (np.abs(v[:, 0]) > 0.596) | (v[:, 1] < 0.898), 0.46, 1.0)[:, None] * np.ones(3)
add('jacket', 'cloth', s, coat, 7600, tint=patch)

# Boots with a thick sole and a cuff
foot = s.sample(d, np.stack(np.broadcast_arrays(s.x, np.maximum(s.y, 0.045), s.z), -1).reshape(-1, 3)).reshape(d.shape)
boot = d - 0.014 - 0.004 * near(s.y, 0.315, 0.02) - 0.0025 * near(s.y, 0.21, 0.012) - 0.0025 * near(s.y, 0.13, 0.012) - 0.0012 * along_leg
boot = both(both(boot, s.y - 0.335, 0.006), 0.012 - s.y)
add('boots', 'leather', s, boot, 2400)
sole = both(both(foot - 0.021, s.y - 0.034, 0.004), -0.012 - s.y, 0.004)
sole = both(sole, -(both(np.abs(s.z - 0.012) - 0.014, s.y - 0.006)))                     # the step in front of the heel
add('soles', 'rubber', s, sole, 1500)

# ---------- Armor: stiff shells a little away from the cloth ----------
def plate(low, high, window):
    return both(both(d - high, low - d, 0.003), window, 0.006)
pad = lambda at, r: egg(s, at, r)
vest = both(both(np.abs(s.x) - 0.118 + 0.25 * np.maximum(0, s.y - 1.30), np.abs(s.y - 1.262) - 0.128, 0.02), 0.01 - np.abs(s.z - 0.03))
vest = np.where(s.z > 0.02, vest, vest + 0.01)
line = both(np.abs(np.abs(s.y - 1.262) - 0.045) - 0.004, np.abs(s.x) - 0.2)
chest = both(plate(0.022, 0.046, vest), -both(line, 0.040 - d))
add('chest', 'armor', s, chest, 1700, 'spine_03')
def cap(at, r, thick, bottom, lean):                                                     # a smooth bowl over the shoulder, cut off straight below
    outside, inside = pad(at, r), pad(at, [k - thick for k in r])
    return both(both(outside, -inside, 0.004), bottom - s.y + lean * (np.abs(s.x) - abs(at[0])), 0.006)
shoulder = cap([0.186, 1.452, -0.058], [0.104, 0.108, 0.108], 0.012, 1.462, 0.25)
shoulder = either(shoulder, cap([0.236, 1.440, -0.058], [0.098, 0.096, 0.098], 0.010, 1.448, 0.25), 0.002)
sling = both(both(d - 0.040, np.abs(ax - 0.088 + 0.15 * np.maximum(0, s.y - 1.40)) - 0.017, 0.004), both(both(1.33 - s.y, s.y - 1.505), 0.006 - d))
add('slings', 'leather', s, sling, 1100, 'spine_03')
add('shoulder', 'shell', s, shoulder, 700, 'upperarm_l')
small = cap([-0.196, 1.448, -0.058], [0.100, 0.104, 0.104], 0.011, 1.456, 0.25)
add('shoulder_r', 'armor', s, small, 420, 'upperarm_r')
for side, sign in (('l', 1), ('r', -1)):
    guard = plate(0.026, 0.040, both(both(np.abs(sign * s.x - 0.505) - 0.072, 1.432 - s.y, 0.01), np.abs(s.z + 0.066) - 0.05, 0.02))
    add('forearm_' + side, 'armor', s, guard, 420, 'lowerarm_' + side)
    knee = plate(0.024, 0.043, pad([sign * 0.09, 0.525, 0.075], [0.058, 0.082, 0.062]))
    add('knee_' + side, 'armor', s, knee, 420, 'calf_' + side)
    shin = plate(0.014, 0.030, both(both(np.abs(sign * s.x - 0.089) - 0.042, np.abs(s.y - 0.235) - 0.075, 0.02), 0.0 - s.z - 0.012))
    add('shin_' + side, 'armor', s, shin, 340, 'calf_' + side)
# Belt with pouches, and a strap with a pouch on the right leg
belt = both(d - 0.043, np.abs(s.y - 0.985) - 0.021, 0.005)
belt = both(belt, 0.008 - d)
add('belt', 'leather', s, belt, 900, 'pelvis')
bags = None
for x, z, turn, half in [(0.105, 0.118, 28, (0.033, 0.040, 0.021)), (0.172, 0.045, 74, (0.032, 0.036, 0.02)), (-0.105, 0.118, -28, (0.033, 0.040, 0.021)), (-0.10, -0.152, 205, (0.04, 0.036, 0.022)), (0.10, -0.152, 155, (0.04, 0.036, 0.022))]:
    t = R.from_euler('y', turn, degrees=True)
    bag = either(block(s, (x, 0.972, z), half, 0.009, t), block(s, (x, 0.972 + half[1] * 0.55, z), (half[0] + 0.003, half[1] * 0.42, half[2] + 0.004), 0.006, t))
    bags = bag if bags is None else either(bags, bag)
bags = either(bags, block(s, (0, 0.985, 0.142), (0.026, 0.02, 0.009), 0.004))
add('pouches', 'leather', s, bags, 1100, 'pelvis')
strap = both(both(d - 0.030, np.abs(s.y - 0.765) - 0.014, 0.004), s.x + 0.012)
holster = either(strap, either(block(s, (-0.196, 0.79, 0.0), (0.016, 0.075, 0.042), 0.012), block(s, (-0.199, 0.885, -0.012), (0.012, 0.035, 0.02), 0.008), 0.01))
add('holster', 'leather', s, holster, 700, 'thigh_r')

# ---------- Gloves ----------
for side, sign in (('l', 1), ('r', -1)):
    g = Space(sorted([sign * 0.56, sign * 0.90])[:1] + [1.36, -0.16], sorted([sign * 0.56, sign * 0.90])[1:] + [1.50, 0.06], 0.0027)
    hand = g.skin(1.1)
    reach = sign * g.x
    wrap = g.folds(5, 0.03, [0.6, 1.5, 1.5])
    glove = hand - 0.0035 - 0.006 * smooth(0.665, 0.63, reach) - 0.0012 * wrap * smooth(0.72, 0.64, reach) - 0.003 * near(reach, 0.617, 0.006)
    glove = both(glove, 0.605 - reach, 0.003)
    add('glove_' + side, 'leather', g, glove, 1500, soft=2)
    knuckle = both(both(hand - 0.0115, -hand + 0.002), both(both(np.abs(reach - 0.722) - 0.014, 1.446 - g.y), np.abs(g.z + 0.062) - 0.036, 0.008), 0.003)
    add('knuckles_' + side, 'armor', g, knuckle, 260, 'hand_' + side)

# ---------- Helmet ----------
h = Space([-0.18, 1.47, -0.18], [0.18, 1.90, 0.22], 0.003)
mid = (0, 1.700, 0.022)
ax = np.abs(h.x)
skull = egg(h, mid, (0.122, 0.130, 0.148))
skull = both(skull, ax * 0.97 + (h.y - 1.70) * 0.24 - 0.107, 0.035)                       # flatter sides
jaw = both(block(h, (0, 1.625, 0.060), (0.074, 0.062, 0.092), 0.045), ax * 0.80 + (h.z - 0.06) * 0.60 - 0.082, 0.02)   # a chin guard that gets narrow at the front
jaw = both(jaw, (h.z - 0.06) * 0.55 - (h.y - 1.60) * 0.83 - 0.052, 0.02)
dome = either(skull, jaw, 0.035)
dome = both(dome, 1.560 - h.y + 0.12 * np.minimum(0, h.z - 0.02), 0.012)
# The window: wide, a bit slanted, with a point over the nose
slant = h.y - 1.692 - 0.10 * (h.z - 0.1) + 0.12 * ax * 0.5
window = both(both(slant - 0.040, -slant - 0.044 + 0.28 * ax * 0.6, 0.012), 0.040 - h.z, 0.01)
case = both(dome, -both(window, -dome - 0.013), 0.004)
rim = both(both(dome - 0.006, -dome - 0.004), both(window - 0.011, -window + 0.0005), 0.003)
ridge = both(both(dome - 0.010, -dome - 0.002), both(both(ax - 0.017 - 0.06 * np.maximum(0, h.y - 1.80), 1.752 - h.y), 0.175 - 0.0 * h.z - (h.z + 0.30), 0.01), 0.004)
groove = both(np.abs(np.abs(h.z + 0.012) - 0.0) - 0.0028, 0.03 - ax)
cheek = both(np.abs(h.y - 1.628 - 0.35 * (h.z - 0.05)) - 0.0028, both(0.052 - ax, 0.0 - h.z))
vents = both(np.abs(np.abs(h.y - 1.612 + 0.5 * (ax - 0.04)) - 0.007) - 0.0030, both(np.abs(ax - 0.046) - 0.013, 0.08 - h.z))   # slanted slots on both sides
vents = either(vents, both(np.abs(ax - 0.020) - 0.0022, both(h.y - 1.655, 0.08 - h.z)))
case = both(case, -both(either(either(groove, cheek), vents), -dome - 0.006), 0.002)
add('helmet', 'shell', h, case, 3000, 'Head')
add('helmet_rim', 'armor', h, either(rim, ridge), 1100, 'Head')
visor = both(both(dome + 0.0085, window - 0.014), -dome - 0.03)
add('visor', 'visor', h, visor, 700, 'Head')
glow = both(both(dome + 0.0045, -dome - 0.016), both(np.abs(slant + 0.031 - 0.28 * ax * 0.6) - 0.0036, both(0.05 - h.z, np.abs(ax - 0.052) - 0.032)))
add('visor_line', 'glow_blue', h, glow, 260, 'Head')
ears = None
for sign in (1, -1):
    disc = lambda r, a, b: both(length(h.y - 1.678, h.z - 0.004) - r, both(a - sign * h.x, sign * h.x - b), 0.004)
    one = either(disc(0.043, 0.096, 0.131), both(disc(0.031, 0.1, 0.139), -disc(0.023, 0.134, 0.2)))
    ears = one if ears is None else either(ears, one)
ears = either(ears, either(rod(h, (0.128, 1.69, -0.012), (0.136, 1.835, -0.065), 0.0042), rod(h, (0.127, 1.688, -0.01), (0.1305, 1.735, -0.028), 0.008)))
add('ears', 'armor', h, ears, 900, 'Head')

# ---------- Backpack, the case with the plans, and the rifle ----------
p = Space([-0.34, 0.86, -0.46], [0.34, 1.86, -0.02], 0.0048)
bag = block(p, (0, 1.265, -0.182), (0.128, 0.158, 0.066), 0.03)
wr = p.folds(9, 0.07, [1.8, 0.8, 1.6])
bag = bag - 0.0028 * wr
flap = block(p, (0, 1.385, -0.196), (0.133, 0.050, 0.068), 0.026)
pocket = block(p, (0, 1.205, -0.252), (0.088, 0.066, 0.026), 0.018)
sidebags = either(block(p, (0.146, 1.20, -0.172), (0.026, 0.072, 0.042), 0.018), block(p, (-0.146, 1.20, -0.172), (0.026, 0.072, 0.042), 0.018))
add('backpack', 'cloth_dark', p, either(either(either(bag, pocket, 0.008), flap), sidebags, 0.006), 1700, 'spine_03')
straps = None
for x in (-0.062, 0.062):
    one = either(both(both(either(bag, flap) - 0.007, -either(bag, flap)), np.abs(p.x - x) - 0.011), block(p, (x, 1.262, -0.268), (0.016, 0.012, 0.012), 0.004))
    straps = one if straps is None else either(straps, one)
add('pack_straps', 'leather', p, straps, 800, 'spine_03')
# The stolen plans: a metal tube across the top, with an orange light around the middle
tube = both(length(p.y - 1.478, p.z + 0.212) - 0.040, np.abs(p.x) - 0.150, 0.006)
caps = both(length(p.y - 1.478, p.z + 0.212) - 0.046, np.abs(np.abs(p.x) - 0.128) - 0.018, 0.005)
hold = both(length(p.y - 1.478, p.z + 0.212) - 0.0435, np.abs(np.abs(p.x) - 0.07) - 0.008, 0.002)
cut = both(np.abs(p.x) - 0.055, 0.033 - length(p.y - 1.478, p.z + 0.212))
add('plans', 'armor', p, either(either(both(tube, -cut), caps), hold), 1000, 'spine_03')
light = both(both(length(p.y - 1.478, p.z + 0.212) - 0.0385, np.abs(p.x) - 0.054), 0.0 - (np.abs(np.abs(p.x) - 0.019) - 0.0022))
add('plans_light', 'glow_orange', p, light, 420, 'spine_03')
# The rifle hangs slanted behind the pack
tilt = R.from_euler('z', -24, degrees=True)
class Turned:                                                # the same space, seen from the rifle: y runs along the barrel
    def __init__(self, s, at, turn):
        m = turn.inv().as_matrix(); x, y, z = s.x - at[0], s.y - at[1], s.z - at[2]
        self.x, self.y, self.z = (m[k, 0] * x + m[k, 1] * y + m[k, 2] * z for k in range(3))
q = Space([-0.46, 0.66, -0.40], [0.46, 1.98, -0.22], 0.0046)
g = Turned(q, (0.0, 1.30, -0.298), tilt)
gun = both(length(g.x, g.z) - 0.0115, np.abs(g.y - 0.38) - 0.33)                                    # barrel
gun = either(gun, both(length(g.x, g.z) - 0.020, np.abs(g.y - 0.665) - 0.048, 0.003))               # muzzle
wood = either(block(g, (0.012, 0.13, 0), (0.024, 0.17, 0.019), 0.012), block(g, (0.02, -0.12, 0), (0.030, 0.10, 0.021), 0.01), 0.01)
wood = either(wood, both(block(g, (0.032, -0.37, 0), (0.046, 0.14, 0.017), 0.012), -block(g, (0.054, -0.335, 0), (0.020, 0.062, 0.1), 0.015)), 0.02)
scope = both(length(g.x + 0.055, g.z) - 0.0165, np.abs(g.y + 0.03) - 0.13)
scope = either(scope, both(length(g.x + 0.055, g.z) - 0.026, np.abs(g.y - 0.085) - 0.035, 0.004))
scope = either(scope, both(length(g.x + 0.055, g.z) - 0.022, np.abs(g.y + 0.14) - 0.028, 0.004))
scope = either(scope, either(block(g, (-0.03, 0.03, 0), (0.026, 0.011, 0.01), 0.003), block(g, (-0.03, -0.09, 0), (0.026, 0.011, 0.01), 0.003)))
mag = block(g, (0.065, -0.06, 0), (0.036, 0.032, 0.012), 0.005)
add('rifle', 'armor', q, either(either(gun, scope), mag), 1500, 'spine_03')
add('rifle_stock', 'leather', q, wood, 900, 'spine_03')

# ---------- A scarf wound around the neck ----------
n = Space([-0.22, 1.40, -0.20], [0.22, 1.66, 0.22], 0.0042)
turnaround = np.arctan2(n.x, n.z + 0.0)
scarf = None
for k, (high, rx, rz, thick, phase) in enumerate([(1.512, 0.116, 0.112, 0.036, 0.0), (1.553, 0.100, 0.100, 0.031, 2.0), (1.486, 0.128, 0.120, 0.030, 4.1)]):
    ring = length(n.x / rx, (n.z - 0.006) / rz)
    lift = n.y - high - 0.013 * np.cos(turnaround + phase) + 0.020 * np.cos(turnaround) * (k != 1)
    one = length((ring - 1) * 0.108, lift * 0.86) - thick
    twist = np.sin(lift * 190 + 5.0 * np.sin(turnaround * 2 + phase) + phase * 3) * 0.0034 + np.sin(turnaround * 7 + lift * 60 + phase) * 0.0022
    scarf = one + twist if scarf is None else either(scarf, one + twist, 0.004)
knot = egg(n, (0.062, 1.512, -0.125), (0.036, 0.034, 0.030)) + 0.003 * np.sin(n.y * 260 + n.x * 120)
add('scarf_neck', 'scarf', n, either(scarf, knot, 0.012), 2200, 'neck_01')

# ---------- Dark corners: how much of the air around each point is filled by other parts ----------
cloud = np.concatenate(solids)
o = Space(cloud.min(0) - 0.12, cloud.max(0) + 0.12, 0.012)
full = np.zeros(o.size, bool)
for piece in pieces:
    tri = piece['v'][piece['f']]
    k = max(3, int(40000 / len(tri)))
    u, v = rng.random((2, len(tri) * k, 1)); flip = (u + v) > 1
    u, v = np.where(flip, 1 - u, u), np.where(flip, 1 - v, v)
    t = np.repeat(tri, k, 0)
    at = np.round((t[:, 0] + (t[:, 1] - t[:, 0]) * u + (t[:, 2] - t[:, 0]) * v - o.low) / o.step).astype(int)
    full[tuple(at.T)] = True
for k in range(3): full |= np.stack([binary_fill_holes(x) for x in np.moveaxis(full, k, 0)]).transpose(np.argsort([k] + [i for i in range(3) if i != k]))
wide, tight = gaussian_filter(full.astype('f4'), 3.2), gaussian_filter(full.astype('f4'), 1.5)
for piece in pieces:
    v = piece['v'] + piece['n'] * 0.018
    shut = np.clip(0.55 * o.sample(wide, v + piece['n'] * 0.02) * 1.5 + 0.6 * o.sample(tight, v), 0, 1)
    piece['color'] = piece['color'] * np.clip(1.12 - 1.15 * shut, 0.16, 1)[:, None]

# ---------- The moves, copied over to this body ----------
moves = Glb(MOVES)
other = {'pelvis': 'DEF-hips', 'spine_01': 'DEF-spine.001', 'spine_02': 'DEF-spine.002', 'spine_03': 'DEF-spine.003', 'neck_01': 'DEF-neck', 'Head': 'DEF-head'}
for side in 'lr':
    S = side.upper()
    for mine, theirs in dict(clavicle='shoulder', upperarm='upper_arm', lowerarm='forearm', hand='hand', thigh='thigh', calf='shin', foot='foot', ball='toe').items(): other[f'{mine}_{side}'] = f'DEF-{theirs}.{S}'
    for finger, theirs in dict(index='f_index', middle='f_middle', ring='f_ring', pinky='f_pinky', thumb='thumb').items():
        for k in (1, 2, 3): other[f'{finger}_0{k}_{side}'] = f'DEF-{theirs}.0{k}.{S}'
at_mine = {n['name']: i for i, n in enumerate(body.nodes)}
at_theirs = {n.get('name'): i for i, n in enumerate(moves.nodes)}
order = [b for b in bones if b in other]
FPS = 30


def clip(name):
    anim = next(a for a in moves.doc['animations'] if a['name'] == name)
    tracks, end = {}, 0
    for ch in anim['channels']:
        smp = anim['samplers'][ch['sampler']]
        t = moves.read(smp['input'])[:, 0]
        tracks.setdefault(ch['target']['node'], {})[ch['target']['path']] = (t, moves.read(smp['output']).astype(float))
        end = max(end, t[-1])
    times = np.linspace(0, end, max(2, int(round(end * FPS)) + 1))
    turns, places = {b: [] for b in order}, []
    rest_theirs = {b: moves.world(at_theirs[other[b]]) for b in order}
    rest_mine = {b: body.world(at_mine[b]) for b in order}
    for t in times:
        moved = {}
        for i, tr in tracks.items():
            p0, r0 = moves.rest(i)
            if 'translation' in tr: p0 = np.array([np.interp(t, tr['translation'][0], tr['translation'][1][:, k]) for k in range(3)])
            if 'rotation' in tr:
                q = tr['rotation'][1].copy()
                for k in range(1, len(q)):
                    if q[k] @ q[k - 1] < 0: q[k] *= -1
                r0 = R.from_quat([np.interp(t, tr['rotation'][0], q[:, k]) for k in range(4)])
            moved[i] = (p0, r0)
        now = {}
        for b in order:
            where, turn = moves.world(at_theirs[other[b]], moved)
            now[b] = turn * rest_theirs[b][1].inv() * rest_mine[b][1]
            if b == 'pelvis': places.append(rest_mine[b][0] + where - rest_theirs[b][0])
        for b in order:
            up = body.up[at_mine[b]]
            upname = body.nodes[up].get('name')
            above = now[upname] if upname in now else body.world(up)[1]
            turns[b].append((above.inv() * now[b]).as_quat())
    up_at, up_turn = body.world(body.up[at_mine['pelvis']])
    return times, turns, up_turn.inv().apply(np.array(places) - up_at)


# ---------- Writing the file ----------
blob, views, accessors = bytearray(), [], []


def put(data, kind, shape, target=None, bounds=False, normal=False):
    data = np.ascontiguousarray(data)
    while len(blob) % 4: blob.append(0)
    views.append(dict(buffer=0, byteOffset=len(blob), byteLength=data.nbytes, **(dict(target=target) if target else {})))
    blob.extend(data.tobytes())
    code = {'u1': 5121, 'i1': 5120, 'i2': 5122, 'u2': 5123, 'u4': 5125, 'f4': 5126}[data.dtype.str[1:]]
    accessors.append(dict(bufferView=len(views) - 1, componentType=code, count=len(data), type=shape, **(dict(normalized=True) if normal else {}),
                          **(dict(min=np.atleast_1d(data.min(0)).tolist(), max=np.atleast_1d(data.max(0)).tolist()) if bounds else {})))
    return len(accessors) - 1


looks = list(dict.fromkeys(p['look'] for p in pieces))
materials = [dict(name=l) for l in looks]
primitives, total = [], 0
for k, look in enumerate(looks):                             # one mesh for each material: few things to draw
    group = [p for p in pieces if p['look'] == look]
    shift = np.cumsum([0] + [len(p['v']) for p in group])
    v, n, w, col = (np.concatenate([p[key] for p in group]) for key in ('v', 'n', 'w', 'color'))
    f = np.concatenate([p['f'] + shift[i] for i, p in enumerate(group)])
    total += len(f)
    top = np.argsort(-w, 1)[:, :4]
    share = np.take_along_axis(w, top, 1); share[share < 0.02] = 0; share /= share.sum(1, keepdims=True)
    whole = np.round(share * 255).astype(int); whole[:, 0] += 255 - whole.sum(1)
    top[whole == 0] = 0
    primitives.append(dict(material=k, indices=put(f.reshape(-1).astype('u2' if len(v) < 65536 else 'u4'), None, 'SCALAR', 34963), attributes=dict(
        POSITION=put(v.astype('f4'), None, 'VEC3', 34962, True), NORMAL=put(n.astype('f4'), None, 'VEC3', 34962),
        COLOR_0=put(np.c_[np.round(np.clip(col, 0, 1) * 255), np.full(len(v), 255)].astype('u1'), None, 'VEC4', 34962, normal=True),
        JOINTS_0=put(top.astype('u1'), None, 'VEC4', 34962), WEIGHTS_0=put(whole.astype('u1'), None, 'VEC4', 34962, normal=True))))

nodes = [{k: v for k, v in n.items() if k in ('name', 'children', 'translation', 'rotation', 'scale')} for n in body.nodes]
place = next(i for i, n in enumerate(body.nodes) if 'mesh' in n)
nodes[place] = dict(name='wren', mesh=0, skin=0)
animations = []
for mine, theirs in dict(Sprint='Sprint_Loop', Swim='Swim_Fwd_Loop', Tread='Swim_Idle_Loop', JumpStart='Jump_Start', Air='Jump_Loop').items():
    times, turns, places = clip(theirs)
    t = put(times.astype('f4'), None, 'SCALAR', bounds=True)
    samplers, channels = [dict(input=t, output=put(places.astype('f4'), None, 'VEC3'))], [dict(sampler=0, target=dict(node=at_mine['pelvis'], path='translation'))]
    for b in order:
        q = np.array(turns[b])
        for k in range(1, len(q)):
            if q[k] @ q[k - 1] < 0: q[k] *= -1
        if np.abs(q - q[0]).max() < 1e-4: q, when = q[:1], put(times[:1].astype('f4'), None, 'SCALAR', bounds=True)
        else: when = t
        samplers.append(dict(input=when, output=put(np.round(q * 32767).astype('i2'), None, 'VEC4', normal=True)))
        channels.append(dict(sampler=len(samplers) - 1, target=dict(node=at_mine[b], path='rotation')))
    animations.append(dict(name=mine, samplers=samplers, channels=channels))
bind = put(body.read(skin['inverseBindMatrices']).astype('f4'), None, 'MAT4')
doc = dict(asset=dict(version='2.0', generator='tools/make-wren.py', copyright='Body and moves by Quaternius (CC0)'), scene=0, scenes=body.doc['scenes'][:1], nodes=nodes,
           meshes=[dict(name='wren', primitives=primitives)], materials=materials, skins=[dict(inverseBindMatrices=bind, joints=skin['joints'], **(dict(skeleton=skin['skeleton']) if 'skeleton' in skin else {}))],
           animations=animations, accessors=accessors, bufferViews=views, buffers=[dict(byteLength=len(blob))])
while len(blob) % 4: blob.append(0)
doc['buffers'][0]['byteLength'] = len(blob)
head = json.dumps(doc, separators=(',', ':')).encode(); head += b' ' * (-len(head) % 4)
with open(OUT, 'wb') as f:
    f.write(struct.pack('<III', 0x46546C67, 2, 28 + len(head) + len(blob)) + struct.pack('<II', len(head), 0x4E4F534A) + head + struct.pack('<II', len(blob), 0x004E4942) + bytes(blob))
print(f'{total} triangles, {len(looks)} materials, {(28 + len(head) + len(blob)) / 1024:.0f} KB')
