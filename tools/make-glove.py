"""Makes Wren's glove and sleeve from a bare 3D hand.

The hand is "generic-hand" from the npm package @webxr-input-profiles/assets (MIT license, Amazon).
This adds a glove on top: more detail in the shape, a leather palm, a cloth back, seams, padding over
the knuckles, folds and dirt. Needs numpy, scipy and pillow.

Run it with: python3 -I tools/make-glove.py path/to/generic-hand/left.glb assets/hands
"""
import json, struct, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, distance_transform_edt
from scipy.spatial import cKDTree

SOURCE, OUT = sys.argv[1], sys.argv[2]
SIZE = 1024
rng = np.random.default_rng(7)

# ---------- Reading the hand ----------
raw = open(SOURCE, 'rb').read()
head = struct.unpack('<I', raw[12:16])[0]
doc, blob = json.loads(raw[20:20 + head]), raw[28 + head:]
TYPES = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}
WIDE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}


def read(index):
    a = doc['accessors'][index]
    view, wide = doc['bufferViews'][a['bufferView']], WIDE[a['type']]
    start = view.get('byteOffset', 0) + a.get('byteOffset', 0)
    return np.frombuffer(blob, TYPES[a['componentType']], a['count'] * wide, start).reshape(a['count'], wide)


part = doc['meshes'][0]['primitives'][0]
pos, uv = read(part['attributes']['POSITION']).astype(float), read(part['attributes']['TEXCOORD_0']).astype(float)
faces = read(part['indices']).astype(int).reshape(-1, 3)
bones = [doc['nodes'][i]['name'] for i in doc['skins'][0]['joints']]
joints, share = read(part['attributes']['JOINTS_0']).astype(int), read(part['attributes']['WEIGHTS_0']).astype(float)
weights = np.zeros((len(pos), len(bones)))
for k in range(4):
    np.add.at(weights, (np.arange(len(pos)), joints[:, k]), share[:, k])


def turn(q):
    x, y, z, w = q
    return np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)],
                     [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)],
                     [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])


nodes = {n['name']: n for n in doc['nodes']}
at = {b: np.array(nodes[b]['translation']) for b in bones}
axes = {b: turn(nodes[b]['rotation']) for b in bones}      # x: sideways, y: out of the back, -z: to the fingertip


# ---------- A finer shape ----------
def weld(p):
    _, first, same = np.unique(p.round(5), axis=0, return_index=True, return_inverse=True)
    return first, same.reshape(-1)


def finer(p, t, w, f):
    """One round of Loop subdivision. Corners on a texture seam stay together."""
    first, same = weld(p)
    q, g = p[first], same[f]
    edges = np.sort(np.concatenate([g[:, [0, 1]], g[:, [1, 2]], g[:, [2, 0]]]), axis=1)
    opposite = np.concatenate([g[:, 2], g[:, 0], g[:, 1]])
    pairs, edge_of, count = np.unique(edges, axis=0, return_inverse=True, return_counts=True)
    edge_of = edge_of.reshape(-1)
    across = np.zeros((len(pairs), 3))
    np.add.at(across, edge_of, q[opposite])
    ends = q[pairs[:, 0]] + q[pairs[:, 1]]
    middle = np.where((count == 2)[:, None], ends * 3 / 8 + across / 8, ends / 2)
    total, number, rim, rims = np.zeros_like(q), np.zeros(len(q)), np.zeros_like(q), np.zeros(len(q))
    for a, b in ((0, 1), (1, 0)):
        np.add.at(total, pairs[:, a], q[pairs[:, b]])
        np.add.at(number, pairs[:, a], 1)
        edge = count == 1
        np.add.at(rim, pairs[edge, a], q[pairs[edge, b]])
        np.add.at(rims, pairs[edge, a], 1)
    n = np.maximum(number, 3)
    beta = (5 / 8 - (3 / 8 + np.cos(2 * np.pi / n) / 4) ** 2) / n
    moved = q * (1 - n * beta)[:, None] + total * beta[:, None]
    moved = np.where((rims == 2)[:, None], q * 0.75 + rim / 8, moved)

    corner = np.sort(np.concatenate([f[:, [0, 1]], f[:, [1, 2]], f[:, [2, 0]]]), axis=1)
    halves, half_of, = np.unique(corner, axis=0, return_inverse=True)
    half_of = half_of.reshape(-1)
    welded = np.zeros(len(halves), int)
    welded[half_of] = edge_of
    m = half_of.reshape(3, -1).T + len(p)
    new = np.concatenate([np.stack([f[:, 0], m[:, 0], m[:, 2]], 1), np.stack([f[:, 1], m[:, 1], m[:, 0]], 1),
                          np.stack([f[:, 2], m[:, 2], m[:, 1]], 1), m])
    mean = lambda v: np.concatenate([v, (v[halves[:, 0]] + v[halves[:, 1]]) / 2])
    return np.concatenate([moved[same], middle[welded]]), mean(t), mean(w), new


def normals(p, f):
    _, same = weld(p)
    flat = np.cross(p[f[:, 1]] - p[f[:, 0]], p[f[:, 2]] - p[f[:, 0]])
    total = np.zeros((same.max() + 1, 3))
    for k in range(3):
        np.add.at(total, same[f[:, k]], flat)
    total /= np.linalg.norm(total, axis=1)[:, None] + 1e-12
    return total[same]


# The lid over the end of the wrist is not needed: the sleeve hides it.
lid = np.all(uv[faces].mean(1) < [0.3, 0.22], axis=1)
faces = faces[~lid]
pos, uv, weights, faces = finer(pos, uv, weights, faces)
norm = normals(pos, faces)

# ---------- Where every dot of the picture is on the hand ----------
piece = np.arange(len(pos))                                  # which piece of cloth: the back or the palm
while True:
    low = piece.copy()
    for a, b in ((0, 1), (1, 2), (2, 0), (1, 0), (2, 1), (0, 2)):
        np.minimum.at(low, faces[:, a], piece[faces[:, b]])
    if (low == piece).all():
        break
    piece = low
palm_piece = piece[np.argmax(uv[:, 0])]
is_back = np.zeros((SIZE, SIZE), bool)
place, out, bone_of = np.zeros((SIZE, SIZE, 3)), np.zeros((SIZE, SIZE, 3)), np.full((SIZE, SIZE), -1)
main_bone = weights.argmax(1)
for f in faces:
    c = uv[f] * SIZE - 0.5
    x0, y0 = np.floor(c.min(0)).astype(int).clip(0); x1, y1 = np.ceil(c.max(0)).astype(int).clip(0, SIZE - 1)
    X, Y = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
    (ax, ay), (bx, by), (cx, cy) = c
    area = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay)
    if abs(area) < 1e-9:
        continue
    v = ((X - ax) * (cy - ay) - (cx - ax) * (Y - ay)) / area
    w = ((bx - ax) * (Y - ay) - (X - ax) * (by - ay)) / area
    u = 1 - v - w
    inside = (u >= -0.02) & (v >= -0.02) & (w >= -0.02)
    k = np.stack([u, v, w], -1)[inside]
    place[Y[inside], X[inside]] = k @ pos[f]
    out[Y[inside], X[inside]] = k @ norm[f]
    bone_of[Y[inside], X[inside]] = main_bone[f[0]]
    is_back[Y[inside], X[inside]] = piece[f[0]] != palm_piece
solid = bone_of >= 0
nearest = distance_transform_edt(~solid, return_distances=False, return_indices=True)
place, out, bone_of, back = place[tuple(nearest)], out[tuple(nearest)], bone_of[tuple(nearest)], is_back[tuple(nearest)]   # paint a little past the edges
ab, ac = uv[faces[:, 1]] - uv[faces[:, 0]], uv[faces[:, 2]] - uv[faces[:, 0]]
real = np.linalg.norm(np.cross(pos[faces[:, 1]] - pos[faces[:, 0]], pos[faces[:, 2]] - pos[faces[:, 0]]), axis=1)
METER = np.sqrt(np.abs(ab[:, 0] * ac[:, 1] - ab[:, 1] * ac[:, 0]).sum() / real.sum())   # how much of the picture is one meter
DOT = 1 / (SIZE * METER)                                    # size of one dot in meters

# The edge of each piece of cloth, with its length, for the seams
edge = np.sort(np.concatenate([faces[:, [0, 1]], faces[:, [1, 2]], faces[:, [2, 0]]]), axis=1)
rim, count = np.unique(edge, axis=0, return_counts=True)
beside = {}
for a, b in rim[count == 1]:
    beside.setdefault(a, []).append(b); beside.setdefault(b, []).append(a)
dots, lengths = [], []
left = set(beside)
while left:
    loop = [left.pop()]
    while True:
        after = [n for n in beside[loop[-1]] if n in left]
        if not after:
            break
        loop.append(after[0]); left.discard(after[0])
    line = uv[loop + loop[:1]]
    steps = np.linalg.norm(np.diff(line, axis=0), axis=1) / METER
    far = np.concatenate([[0], np.cumsum(steps)])
    s = np.arange(0, far[-1], 0.0003)
    dots.append(np.stack([np.interp(s, far, line[:, 0]), np.interp(s, far, line[:, 1])], 1)); lengths.append(s)
grid = np.stack(np.meshgrid((np.arange(SIZE) + 0.5) / SIZE, (np.arange(SIZE) + 0.5) / SIZE), -1)
rim_far, rim_dot = cKDTree(np.concatenate(dots)).query(grid.reshape(-1, 2))
rim_far, along = rim_far.reshape(SIZE, SIZE) / METER, np.concatenate(lengths)[rim_dot].reshape(SIZE, SIZE)
rim_far = np.where(solid, rim_far, 0)

U, V = grid[..., 0], grid[..., 1]

# ---------- Noise ----------
def cloud(size, seed):
    """Soft noise. size: how big its spots are, in meters"""
    n = gaussian_filter(np.random.default_rng(seed).standard_normal((SIZE, SIZE)), size / DOT / 2, mode='wrap')
    return n / n.std()


def cells(size, seed):
    """Little cells like the grain of leather: 0 in the gaps, 1 in the middle"""
    many = int((SIZE * DOT / size) ** 2)
    spots = np.random.default_rng(seed).random((many, 2)) * SIZE * DOT
    d, _ = cKDTree(spots).query(grid.reshape(-1, 2) * SIZE * DOT, k=2)
    return np.clip((d[:, 1] - d[:, 0]) / (size * 0.35), 0, 1).reshape(SIZE, SIZE)


step = lambda v, a, b: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
FINGERS = ['thumb', 'index-finger', 'middle-finger', 'ring-finger', 'pinky-finger']


def local(bone):
    return (place - at[bone]) @ axes[bone]


# ---------- What is where ----------
finger = np.zeros((SIZE, SIZE), int) - 1                    # which finger a dot belongs to
for i, name in enumerate(FINGERS):
    for j, b in enumerate(bones):
        if b.startswith(name) and 'metacarpal' not in b:
            finger[bone_of == j] = i
tip = np.zeros((SIZE, SIZE))                                # leather caps on the fingertips
folds, creases, pads, ribs = (np.zeros((SIZE, SIZE)) for _ in range(4))
wobble = cloud(0.004, 3) * 0.0004
for i, name in enumerate(FINGERS):
    on = finger == i
    end = local(f'{name}-phalanx-distal')
    tip = np.where(on, np.maximum(tip, step(-end[..., 2] + wobble, 0.0035, 0.0045)), tip)
    chain = [f'{name}-phalanx-proximal', f'{name}-phalanx-intermediate', f'{name}-phalanx-distal'] if i else ['thumb-phalanx-proximal', 'thumb-phalanx-distal']
    for k, b in enumerate(chain):
        p = local(b)
        z = p[..., 2] + wobble * 2.2
        if k or not i:                                      # cloth bunches up over the joints
            for m, depth in ((-0.0062, 0.45), (-0.0032, 0.8), (0, 1), (0.0033, 0.8), (0.0064, 0.45)):
                folds = np.where(on | (i == 0), np.maximum(folds, depth * np.exp(-((z - m) / 0.00085) ** 2) * step(p[..., 1], -0.002, 0.004)), folds)
        for m, depth in ((-0.0012, 1), (0.0016, 0.6)):       # and creases on the inside
            creases = np.where(on, np.maximum(creases, depth * np.exp(-((z - m) / 0.0008) ** 2) * step(-p[..., 1], 0, 0.004)), creases)
    if i:                                                   # rubber over the knuckles, and ribs behind them
        p = local(chain[0])
        wide = 0.0083 if i < 4 else 0.0072
        r = ((np.abs(p[..., 0]) / wide) ** 3 + (np.abs(p[..., 2] - 0.001) / 0.0105) ** 3) ** (1 / 3)
        pads = np.maximum(pads, np.where(p[..., 1] > 0, 1 - r, -1))
        q = local(chain[1])
        for m in (0.013, 0.0175, 0.022):
            r = ((np.abs(q[..., 0]) / 0.0058) ** 4 + (np.abs(q[..., 2] - m) / 0.0017) ** 4) ** 0.25
            ribs = np.maximum(ribs, np.where((q[..., 1] > 0) & on, 1 - r, -1))
wrist = local('wrist')
from_wrist = -wrist[..., 2]                                 # meters toward the fingers
band = (from_wrist > -0.006) & (from_wrist < 0.0135)         # the strap that keeps the glove on
strap_edge = np.minimum(from_wrist + 0.006, 0.0135 - from_wrist)

pad = back & (pads > 0) & ~band
rib = back & (ribs > 0)
border = np.where(back, rim_far, 9) + wobble * 0.5
sew = 0.0052                                                # the leather comes this far around to the back
leather = ~back | (border < sew) | (tip > 0.5)
leather &= ~pad
seam = np.where(back & (tip < 0.5), np.abs(border - sew), 9)
cap = np.where(back, np.abs(tip - 0.5) * 0.002, 9)

# ---------- Height, in meters ----------
grain, fine = cells(0.0011, 11), cells(0.00055, 12)
threads = 2 * np.pi * SIZE * DOT / 0.00092
weave = (np.sin(U * threads) * np.cos(V * threads) + 0.6 * np.sin((U + V) * threads * 0.5)) / 1.6
height = np.where(leather, 0.0006 + 0.00007 * grain + 0.00003 * fine, 0.00006 * weave)
height += np.where(leather, 0.00012 * cloud(0.0022, 21), 0.00016 * cloud(0.005, 22))
height -= np.where(back & ~leather, 1, 0.35) * 0.0009 * folds
height -= np.where(back, 0, 0.0010) * creases
# Long soft folds across the back and the palm
stretch = map_coordinates(cloud(0.004, 31), [(V * 0.45 + U * 0.25) * SIZE, (U * 1.1 - V * 0.4) * SIZE], order=1, mode='wrap')
height += np.where(band, 0, 0.00022) * stretch
height -= 0.0007 * np.exp(-(seam / 0.0006) ** 2)
stitch = (np.abs(seam - 0) < 9) & back & (np.abs(border - (sew - 0.0017)) < 0.00042) & (np.mod(along, 0.0031) < 0.0021) & (tip < 0.5) & ~band & ~pad
height += np.where(stitch, 0.00032, 0)
piping = np.exp(-(rim_far / 0.0007) ** 2)                    # the seam along the side of each finger
height -= 0.0006 * piping
# A second layer of leather over the heel and the pads of the palm
layer = np.zeros((SIZE, SIZE))
for b, along_z, half, long in (('pinky-finger-metacarpal', -0.02, 0.012, 0.022), ('thumb-metacarpal', -0.022, 0.012, 0.022)):
    p = local(b)
    r = ((np.abs(p[..., 0]) / half) ** 4 + (np.abs(p[..., 2] - along_z) / long) ** 4) ** 0.25
    layer = np.maximum(layer, np.where((p[..., 1] < 0) & ~back, (1 - r) * min(half, long), 0))
layered = layer > 0
height += np.where(layered, 0.0008 * step(layer, 0, 0.0007), 0)
edging = layered & (np.abs(layer - 0.0019) < 0.00035) & (np.mod(np.arctan2(V - 0.4, U - 0.7) * 60 + U * 90, 1) < 0.62)
height += np.where(edging, 0.0003, 0)
height = np.where(pad, 0.0006 + 0.0021 * step(pads, 0, 0.45) + 0.00035 * step(pads, 0.5, 0.56) * (np.sin(V * 900 + U * 500) > 0), height)
height = np.where(rib & ~leather, 0.0005 + 0.0009 * step(ribs, 0, 0.5), height)
webbing = 0.00012 * np.sin(from_wrist * 2 * np.pi / 0.0016) * np.sign(np.sin(along * 2 * np.pi / 0.0022))
height = np.where(band, 0.0014 * step(strap_edge, 0, 0.0009) + webbing, height)
height = np.where(from_wrist < -0.006, 0.0006 + 0.0002 * np.sin(from_wrist * 2 * np.pi / 0.0025), height)

# ---------- Color ----------
rgb = lambda h: (np.array([h >> 16, h >> 8 & 255, h & 255]) / 255) ** 2.2
mix = lambda a, b, k: a * (1 - k[..., None]) + b * k[..., None]
flat = lambda h: np.broadcast_to(rgb(h), (SIZE, SIZE, 3))
worn = np.clip(0.5 + 0.35 * cloud(0.012, 41) + 0.2 * cloud(0.003, 42), 0, 1)
hide = mix(flat(0x5a3b25), flat(0x8a6240), worn)
hide = mix(hide, flat(0xa98660), 0.45 * step(cloud(0.006, 43) + 0.9 * step(tip, 0.4, 1) + 0.6 * layered, 1.0, 2.2))   # rubbed pale
hide = mix(hide, flat(0x3a2517), 0.5 * (1 - grain))
hide = np.where(layered[..., None], hide * 0.82, hide)
cloth = mix(flat(0x33383a), flat(0x474c4b), np.clip(0.5 + 0.3 * weave + 0.25 * cloud(0.008, 44), 0, 1))
rubber = mix(flat(0x202224), flat(0x3a3b3b), np.clip(0.3 + 0.3 * cloud(0.003, 45), 0, 1))
color = np.where(leather[..., None], hide, cloth)
color = np.where((pad | (rib & ~leather))[..., None], rubber, color)
strap = mix(flat(0x2a2620), flat(0x4b4336), np.clip(0.5 + 4000 * webbing + 0.2 * cloud(0.005, 46), 0, 1))
color = np.where((band | (from_wrist < -0.006))[..., None], strap, color)
color = np.where((stitch | edging)[..., None], rgb(0xb9a27c), color)
dust = np.clip(0.18 + 0.2 * cloud(0.015, 47) + 0.12 * cloud(0.002, 48), 0, 0.6)
color = mix(color, flat(0xa8795a), dust * np.where(leather, 0.35, 0.3))
low = gaussian_filter(height, 0.0012 / DOT) - height        # dark in the gaps, pale on the edges
color = color * (1 - np.clip(low / 0.0007, -0.25, 0.62))[..., None]
color *= (1 - 0.55 * piping * np.where(tip > 0.5, 0.6, 1))[..., None]
rough = np.where(leather, 0.66 + 0.16 * (1 - worn) - 0.1 * step(cloud(0.006, 43), 1, 2), 0.95)
rough = np.where(pad | rib, 0.55, rough) + 0.25 * dust

# ---------- The glove is thicker than the hand ----------
thick = gaussian_filter(height, 0.0007 / DOT)
spots = [np.clip(uv[:, 1] * SIZE - 0.5, 0, SIZE - 1), np.clip(uv[:, 0] * SIZE - 0.5, 0, SIZE - 1)]
raise_by = map_coordinates(thick, spots, order=1)
_, same = weld(pos)
total, number = np.zeros(same.max() + 1), np.zeros(same.max() + 1)
np.add.at(total, same, raise_by); np.add.at(number, same, 1)
pos = pos + norm * (0.0009 + (total / number)[same])[:, None]
norm = normals(pos, faces)
detail = height - thick                                     # the picture only has to show what the shape does not

# ---------- The sleeve: a tube along -y with folds ----------
ROUND, LONG, TALL = 48, 60, 0.44
SLEEVE = 512
sv, su = np.meshgrid(np.linspace(0, 1, SLEEVE), (np.arange(SLEEVE) + 0.5) / SLEEVE, indexing='ij')


def folds_at(u, v):
    """How far the cloth stands out, in meters. u: around, v: down from the cuff"""
    a, y = u * 2 * np.pi, v * TALL
    loose = step(y, 0.026, 0.06)
    n = np.zeros_like(u)
    for k, (wide, lean, amount, phase) in enumerate([(0.041, 1, 0.0052, 0.3), (0.066, -1, 0.0030, 2.1), (0.093, 1, 0.0046, 4.0), (0.023, 1, 0.0012, 5.2)]):
        bend = 0.9 * np.sin(a + phase) + 0.6 * np.sin(2 * a - phase * 2 + y * 9)
        n += amount * (1 - np.abs(np.sin(y * np.pi / wide + lean * a / 2 * 2 + bend + phase))) ** 1.6 * (0.55 + 0.45 * np.sin(a * (1 + k % 2) + phase * 3))
    return n * loose


def tube(u, v):
    a, y = u * 2 * np.pi, v * TALL
    r = 0.0365 + 0.03 * step(y, 0, 0.44) + 0.004 * step(y, 0.02, 0.05)
    r += np.where(y < 0.026, 0.0012, 0) + folds_at(u, v)
    r = np.where(y < 0.002, r - 0.0022, r)
    return np.stack([np.cos(a) * r * 1.06, -y, np.sin(a) * r * 0.94], -1)


rows = np.concatenate([[0, 0.002, 0.008, 0.02, 0.0255, 0.0275], np.linspace(0.034, TALL, LONG - 6)]) / TALL
cu, cv = np.meshgrid(np.linspace(0, 1, ROUND + 1), rows)
s_pos, s_uv = tube(cu, cv).reshape(-1, 3), np.stack([cu, cv], -1).reshape(-1, 2)
i = (np.arange(len(rows) - 1)[:, None] * (ROUND + 1) + np.arange(ROUND)).reshape(-1)
s_faces = np.concatenate([np.stack([i, i + 1, i + ROUND + 1], 1), np.stack([i + 1, i + ROUND + 2, i + ROUND + 1], 1)])
s_norm = normals(s_pos, s_faces)
if (s_norm * s_pos)[:, [0, 2]].sum() < 0:
    s_faces, s_norm = s_faces[:, ::-1], -s_norm

y = sv * TALL
noise = lambda size, seed: (lambda n: n / n.std())(gaussian_filter(np.random.default_rng(seed).standard_normal((SLEEVE, SLEEVE)), size, mode=('nearest', 'wrap')))
twill = np.sin((su * 330 + sv * 520) * np.pi) * 0.5 + 0.5
s_height = 0.0002 * twill + 0.0006 * noise((5, 9), 51) * step(y, 0.026, 0.05)
cuff = y < 0.026
line = lambda where, wide: np.exp(-((y - where) / wide) ** 2)
s_height -= 0.0012 * line(0.026, 0.001)
sewn = np.zeros((SLEEVE, SLEEVE), bool)
for where in (0.0045, 0.0215, 0.0295):
    sewn |= (np.abs(y - where) < 0.0007) & (np.mod(su * 75, 1) < 0.62)
side = np.abs(su - 0.5) * 0.26                              # one long seam underneath
s_height -= 0.001 * np.exp(-(side / 0.0009) ** 2)
sewn |= (np.abs(side - 0.0032) < 0.0006) & (np.mod(sv * 130, 1) < 0.6)
s_height += np.where(sewn, 0.0005, 0)
raised = folds_at(su, sv)
hollow = gaussian_filter(raised, 9, mode=('nearest', 'wrap')) - raised
s_color = mix(np.broadcast_to(rgb(0x465058), (SLEEVE, SLEEVE, 3)), np.broadcast_to(rgb(0x69747c), (SLEEVE, SLEEVE, 3)), np.clip(0.45 + 0.25 * twill + 0.16 * noise(12, 52), 0, 1))
s_color = np.where(cuff[..., None], s_color * 0.62, s_color)
s_color = np.where(sewn[..., None], rgb(0xb7ad97), s_color)
s_color = mix(s_color, np.broadcast_to(rgb(0xa8795a), s_color.shape), np.clip(0.08 + 0.1 * noise(22, 53) + 0.22 * np.exp(-y / 0.05), 0, 0.5))
s_color *= (1 - np.clip(hollow / 0.004, -0.2, 0.55) - 0.35 * line(0.026, 0.0015))[..., None]

# ---------- Saving ----------
def bumps(h, du, dv):
    """A picture of slopes. du, dv: size of one dot in meters"""
    gv, gu = np.gradient(h)
    n = np.stack([-gu / du, -gv / dv, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1)[..., None]
    return Image.fromarray(np.uint8(np.clip(n * 127.5 + 127.5, 0, 255).round()))


paint = lambda c: Image.fromarray(np.uint8(np.clip(c, 0, 1) ** (1 / 2.2) * 255))
paint(color).save(f'{OUT}/glove-color.jpg', quality=88)
bumps(detail, DOT, DOT).save(f'{OUT}/glove-bumps.jpg', quality=90, subsampling=0)
Image.fromarray(np.uint8(np.clip(rough, 0, 1) * 255)).resize((512, 512)).save(f'{OUT}/glove-rough.jpg', quality=80)
paint(s_color).save(f'{OUT}/sleeve-color.jpg', quality=85)
bumps(s_height, 0.27 / SLEEVE, TALL / SLEEVE).save(f'{OUT}/sleeve-bumps.jpg', quality=88, subsampling=0)

data, views, accessors = b'', [], []


def add(values, kind, code, wide, target=None, limits=False):
    global data
    values = np.asarray(values, dtype=code)
    data += b'\0' * (-len(data) % 4)
    views.append({'buffer': 0, 'byteOffset': len(data), 'byteLength': values.nbytes, **({'target': target} if target else {})})
    data += values.tobytes()
    accessors.append({'bufferView': len(views) - 1, 'componentType': kind, 'count': len(values), 'type': wide,
                      **({'min': values.min(0).tolist(), 'max': values.max(0).tolist()} if limits else {})})
    return len(accessors) - 1


def shape(p, n, t, f):
    return {'attributes': {'POSITION': add(p, 5126, '<f4', 'VEC3', 34962, True), 'NORMAL': add(n, 5126, '<f4', 'VEC3', 34962),
                           'TEXCOORD_0': add(t, 5126, '<f4', 'VEC2', 34962)}, 'indices': add(f.reshape(-1), 5123, '<u2', 'SCALAR', 34963)}


best = np.argsort(-weights, axis=1)[:, :4]
some = np.take_along_axis(weights, best, 1)
some /= some.sum(1, keepdims=True)
glove = shape(pos, norm, uv, faces)
glove['attributes']['JOINTS_0'] = add(best, 5121, 'u1', 'VEC4', 34962)
glove['attributes']['WEIGHTS_0'] = add(some, 5126, '<f4', 'VEC4', 34962)
inverse = []
for b in bones:
    m = np.eye(4)
    m[:3, :3] = axes[b].T
    m[:3, 3] = -axes[b].T @ at[b]
    inverse.append(m.T.reshape(-1))
result = {
    'asset': {'version': '2.0', 'generator': 'tools/make-glove.py'}, 'scene': 0, 'scenes': [{'nodes': [0]}],
    'nodes': [{'name': 'hand', 'children': [1, 2] + [3 + i for i in range(len(bones))]}, {'name': 'glove', 'mesh': 0, 'skin': 0}, {'name': 'sleeve', 'mesh': 1}]
    + [{'name': b, 'translation': at[b].tolist(), 'rotation': nodes[b]['rotation']} for b in bones],
    'meshes': [{'primitives': [glove]}, {'primitives': [shape(s_pos, s_norm, s_uv, s_faces)]}],
    'skins': [{'joints': [3 + i for i in range(len(bones))], 'inverseBindMatrices': add(np.array(inverse), 5126, '<f4', 'MAT4')}],
    'bufferViews': views, 'accessors': accessors, 'buffers': [{'byteLength': len(data)}],
}
text = json.dumps(result, separators=(',', ':')).encode()
text += b' ' * (-len(text) % 4)
data += b'\0' * (-len(data) % 4)
with open(f'{OUT}/glove.glb', 'wb') as f:
    f.write(struct.pack('<4sII', b'glTF', 2, 28 + len(text) + len(data)) + struct.pack('<I4s', len(text), b'JSON') + text + struct.pack('<I4s', len(data), b'BIN\0') + data)
print(len(faces), 'glove triangles,', len(s_faces), 'sleeve triangles,', round(DOT * 1000, 3), 'mm per dot')
