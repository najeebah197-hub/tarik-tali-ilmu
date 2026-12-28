"""Bina aset pentas 3D dengan Blender (bpy): pokok fraktal, batu, tiang lampu dan tekstur PBR.

Guna:  pip install bpy pillow numpy   kemudian   python alat/blender_pentas.py assets/3d [model|tekstur|daun]
Hasil: pentas.glb, {rumput,kulit,batu}_{warna,normal,orm}.webp, daun.webp, bukit.webp, aliran.webp
"""
import bpy, math, os, random, sys
import numpy as np
from mathutils import Vector, Matrix, noise
from PIL import Image

KELUAR = os.path.abspath(sys.argv[1]); BUAT = sys.argv[2:] or ['model', 'tekstur', 'daun']
os.makedirs(KELUAR, exist_ok=True)


def kosong():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene; s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 24
    return s


def objek(nama, verts, faces, uv=None, mat=None, licin=True):
    m = bpy.data.meshes.new(nama); m.from_pydata(verts, [], faces); m.update()
    if uv:
        lap = m.uv_layers.new(name='UVMap')
        for i, l in enumerate(m.loops): lap.data[i].uv = uv[l.index]
    if licin: m.polygons.foreach_set('use_smooth', [True] * len(m.polygons))
    o = bpy.data.objects.new(nama, m); bpy.context.collection.objects.link(o)
    m.materials.append(mat or bpy.data.materials.get(nama.split('_')[0]) or bpy.data.materials.new(nama.split('_')[0]))
    return o


# ---------- Pokok fraktal ----------
def pokok(nama, benih, tinggi, aras=5):
    R = random.Random(benih); V, F, U, daun = [], [], [], []

    def tiub(titik, jejari, sisi):
        asal = len(V); n = len(titik)
        for i, (p, r) in enumerate(zip(titik, jejari)):
            d = (titik[min(i + 1, n - 1)] - titik[max(i - 1, 0)]).normalized(); a = d.orthogonal().normalized(); b = d.cross(a)
            for k in range(sisi): t = k / sisi * math.tau; V.append(p + (a * math.cos(t) + b * math.sin(t)) * r)
        jarak = 0
        for i in range(n - 1):
            L = (titik[i + 1] - titik[i]).length
            for k in range(sisi):
                k2 = (k + 1) % sisi
                F.append((asal + i * sisi + k, asal + i * sisi + k2, asal + (i + 1) * sisi + k2, asal + (i + 1) * sisi + k))
                U.extend([(k / sisi * 2, jarak / 1.5), ((k + 1) / sisi * 2, jarak / 1.5), ((k + 1) / sisi * 2, (jarak + L) / 1.5), (k / sisi * 2, (jarak + L) / 1.5)])
            jarak += L

    def cabang(p, d, L, r, a):
        ruas = 4 if a == 0 else 3 if a < 3 else 2; T = [p.copy()]; J = [r * (1.5 if a == 0 else 1)]
        for i in range(ruas):
            d = (d + Vector((R.uniform(-1, 1), R.uniform(-1, 1), R.uniform(-.2, .7))) * .13).normalized()
            T.append(T[-1] + d * L / ruas); J.append(r * (1 - .38 * (i + 1) / ruas))
        tiub(T, J, max(3, 8 - a * 2))
        if a >= aras - 2: daun.append((T[-1].copy(), a))
        if a >= aras - 1: return
        n = 3 if a else 4; putar = R.uniform(0, math.tau)
        for k in range(n):                                # setiap dahan mengulang bentuk pokok pada skala lebih kecil
            q = putar + k * math.tau / n + R.uniform(-.35, .35); o = d.orthogonal().normalized(); o.rotate(Matrix.Rotation(q, 3, d))
            buka = R.uniform(.55, .95) if k else R.uniform(.12, .3)
            cabang(T[-1] if k < 2 else T[-1].lerp(T[-2], R.uniform(.2, .8)), (d * math.cos(buka) + o * math.sin(buka)).normalized(), L * R.uniform(.62, .78), r * .56, a + 1)

    cabang(Vector((0, 0, -.1)), Vector((0, 0, 1)), tinggi * .36, tinggi * .035, 0)
    batang = objek('Kulit_' + nama, V, F, U)
    # Kad daun: gambar gugusan daun dengan topeng alfa
    V2, F2, U2, N2 = [], [], [], []; pusat = sum((p for p, _ in daun), Vector()) / len(daun)
    for p, a in daun:
        for _ in range(3 if a == aras - 1 else 2):
            z = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, .8) + .2)).normalized(); x = z.orthogonal().normalized(); x.rotate(Matrix.Rotation(R.uniform(0, 6.28), 3, z)); y = z.cross(x)
            s = tinggi * R.uniform(.085, .125); c = p + Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))) * tinggi * .025; i = len(V2)
            for u, v in ((0, 0), (1, 0), (1, 1), (0, 1)):
                w = c + x * (u * 2 - 1) * s + y * (v * 2 - 1) * s; V2.append(w); U2.append((u, v)); N2.append(((w - pusat).normalized() + Vector((0, 0, .35))).normalized())
            F2.append((i, i + 1, i + 2, i + 3))
    d = objek('Daun_' + nama, V2, F2, U2)
    d.data.normals_split_custom_set([N2[l.vertex_index] for l in d.data.loops])     # normal bulat: silara nampak lembut
    return batang, d


def batu(nama, benih):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=1); o = bpy.context.object; o.name = 'Batu_' + nama
    geser = Vector((benih * 7.3, benih * 3.1, 0))
    for v in o.data.vertices:
        n = v.co.normalized(); h = noise.fractal(n * 1.1 + geser, 1, 2, 5) * .35 + abs(noise.noise(n * 2.3 + geser)) * .3
        v.co = n * (.8 + h); v.co.z *= .62; v.co.x *= 1.25
    lap = o.data.uv_layers.active.data
    for l in o.data.loops: c = o.data.vertices[l.vertex_index].co; lap[l.index].uv = (c.x * .5 + c.y * .3, c.z * .5 + c.y * .4)
    o.data.polygons.foreach_set('use_smooth', [True] * len(o.data.polygons)); o.data.materials.append(bpy.data.materials.get('Batu') or bpy.data.materials.new('Batu'))
    return o


def putaran(nama, profil, sisi=14):
    V, F, U = [], [], []; n = len(profil)
    for r, z in profil:
        for k in range(sisi): t = k / sisi * math.tau; V.append((r * math.cos(t), r * math.sin(t), z))
    for i in range(n - 1):
        for k in range(sisi): F.append((i * sisi + k, i * sisi + (k + 1) % sisi, (i + 1) * sisi + (k + 1) % sisi, (i + 1) * sisi + k)); U.extend([(0, 0)] * 4)
    return objek(nama, V, F, U)


def model():
    s = kosong(); semua = []
    semua += pokok('a', 4, 7.5); semua += pokok('b', 11, 6.2); semua += pokok('c', 23, 5.0)
    semua += [batu('a', 1), batu('b', 2)]
    semua.append(putaran('Tiang_lampu', [(.2, 0), (.2, .12), (.1, .2), (.055, .5), (.045, 3.1), (.12, 3.16), (.15, 3.22), (.04, 3.24)]))
    semua.append(putaran('Bohlam_lampu', [(.02, 3.24), (.13, 3.28), (.2, 3.42), (.2, 3.52), (.13, 3.66), (.01, 3.72)]))
    semua.append(putaran('Tiang_topi', [(.24, 3.62), (.2, 3.7), (.06, 3.82), (.01, 3.95)]))
    # Oklusi ambien dibakar Cycles ke warna bucu (setiap objek sendirian)
    s.world = bpy.data.worlds.new('W'); s.world.light_settings.distance = 1.6
    s.render.bake.target = 'VERTEX_COLORS'
    kumpulan = lambda o: 'lampu' if o.name[0] in 'TB' and 'Batu' not in o.name else o.name if 'Batu' in o.name else o.name.split('_')[1]
    for o in semua:
        for q in semua: q.hide_render = kumpulan(q) != kumpulan(o)
        o.data.color_attributes.new('Color', 'BYTE_COLOR', 'POINT'); o.data.color_attributes.active_color_index = 0
        bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO')
    for o in semua: o.hide_render = False
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=KELUAR + '/pentas.glb', export_format='GLB', export_yup=True, export_apply=False, export_materials='PLACEHOLDER',
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_animations=False)
    print('model', {o.name: len(o.data.polygons) for o in semua})


# ---------- Tekstur PBR: nod prosedur Blender dibakar oleh Cycles ----------
def bakar(nama, saiz, bina, kasar_normal):
    s = kosong(); s.cycles.samples = 16; s.render.bake.margin = 0
    bpy.ops.mesh.primitive_plane_add(size=1); o = bpy.context.object
    m = bpy.data.materials.new(nama); m.use_nodes = True; o.data.materials.append(m); T = m.node_tree; N = T.nodes; N.clear(); K = T.links.new

    def nod(jenis, **k):
        n = N.new(jenis)
        for a, b in k.items(): setattr(n, a, b)
        return n

    def kira(op, a, b=None, c=None):
        n = nod('ShaderNodeMath', operation=op)
        for i, v in enumerate((a, b, c)):
            if v is None: continue
            if isinstance(v, (int, float)): n.inputs[i].default_value = v
            else: K(v, n.inputs[i])
        return n.outputs[0]
    # Koordinat torus 4D supaya tekstur bersambung tanpa garisan
    uv = nod('ShaderNodeUVMap'); xy = nod('ShaderNodeSeparateXYZ'); K(uv.outputs[0], xy.inputs[0])

    def torus(rx, ry):
        a, b = kira('MULTIPLY', xy.outputs[0], math.tau), kira('MULTIPLY', xy.outputs[1], math.tau)
        v = nod('ShaderNodeCombineXYZ')
        for i, (q, f, r) in enumerate(((a, 'COSINE', rx), (a, 'SINE', rx), (b, 'COSINE', ry))): K(kira('MULTIPLY', kira(f, q), r), v.inputs[i])
        return v.outputs[0], kira('MULTIPLY', kira('SINE', b), ry)

    def hingar(skala, perincian=6, rx=1, ry=1, herot=0):
        n = nod('ShaderNodeTexNoise', noise_dimensions='4D'); v, w = torus(rx, ry); K(v, n.inputs['Vector']); K(w, n.inputs['W'])
        n.inputs['Scale'].default_value = skala; n.inputs['Detail'].default_value = perincian; n.inputs['Distortion'].default_value = herot
        return n.outputs[0]

    def sel(skala, ciri='F1', rx=1, ry=1):
        n = nod('ShaderNodeTexVoronoi', voronoi_dimensions='4D', feature=ciri); v, w = torus(rx, ry); K(v, n.inputs['Vector']); K(w, n.inputs['W']); n.inputs['Scale'].default_value = skala
        return n.outputs['Distance']

    def warna(f, henti):
        n = nod('ShaderNodeValToRGB'); r = n.color_ramp
        while len(r.elements) < len(henti): r.elements.new(.5)
        for e, (p, h) in zip(r.elements, henti): e.position = p; e.color = [((int(h[i:i + 2], 16) / 255 + .055) / 1.055) ** 2.4 if int(h[i:i + 2], 16) > 10 else int(h[i:i + 2], 16) / 3294.6 for i in (0, 2, 4)] + [1]
        K(f, n.inputs[0]); return n.outputs[0]

    hh, ww, rr, dalam = bina(hingar, sel, kira, warna)
    im = bpy.data.images.new('b', saiz, saiz, float_buffer=True); im.colorspace_settings.name = 'Non-Color'
    ti = nod('ShaderNodeTexImage', image=im); N.active = ti; out = nod('ShaderNodeOutputMaterial'); em = nod('ShaderNodeEmission')

    def ambil(jenis, **k):
        ti.select = True; N.active = ti; bpy.ops.object.bake(type=jenis, **k)
        return np.array(im.pixels[:]).reshape(saiz, saiz, 4)[::-1, :, :3].copy()

    def pancar(q): K(q, em.inputs[0]); K(em.outputs[0], out.inputs[0]); return ambil('EMIT')
    A, Rg, Hh = pancar(ww), pancar(rr)[..., 0], pancar(hh)[..., 0]
    bs = nod('ShaderNodeBsdfDiffuse'); bp = nod('ShaderNodeBump'); bp.inputs['Strength'].default_value = 1; bp.inputs['Distance'].default_value = kasar_normal
    K(hh, bp.inputs['Height']); K(bp.outputs[0], bs.inputs['Normal']); K(bs.outputs[0], out.inputs[0]); Nn = ambil('NORMAL', normal_space='TANGENT')
    # AO rongga daripada peta ketinggian (bersambung di tepi)
    ao = np.ones_like(Hh)
    for r in (2, 5, 11): ao -= np.clip(sum(np.roll(np.roll(Hh, dx, 1), dy, 0) for dx, dy in ((r, 0), (-r, 0), (0, r), (0, -r))) / 4 - Hh, 0, 1) * dalam
    srgb = np.where(A <= .0031308, A * 12.92, 1.055 * np.clip(A, 0, 1) ** (1 / 2.4) - .055)
    simpan = lambda a, n, q=86: Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype('uint8')).save(f'{KELUAR}/{nama}_{n}.webp', quality=q, method=6)
    simpan(srgb, 'warna'); simpan(Nn, 'normal', 90); simpan(np.stack([np.clip(ao, 0, 1), np.clip(Rg, 0, 1), np.clip((Hh - Hh.min()) / (np.ptp(Hh) + 1e-6), 0, 1)], -1), 'orm')
    print(nama, 'normal purata', Nn.mean((0, 1)).round(2), 'kasar', Rg.mean().round(2))


def rumput(hingar, sel, kira, warna):
    a, b, c = hingar(2.2, 8), hingar(14, 5, herot=.6), sel(16)
    h = kira('ADD', kira('MULTIPLY', a, .5), kira('ADD', kira('MULTIPLY', b, .35), kira('MULTIPLY', c, .2)))
    return h, warna(kira('ADD', kira('MULTIPLY', a, .55), kira('MULTIPLY', b, .45)), [(.3, '3f7a34'), (.45, '5f9c41'), (.56, '7db44f'), (.72, 'a5c963')]), kira('ADD', kira('MULTIPLY', b, -.35), 1.02), 2.4


def kulit(hingar, sel, kira, warna):
    a, b = hingar(3, 7, 2.6, .5, .4), sel(3.2, 'DISTANCE_TO_EDGE', 2.4, .55)
    h = kira('ADD', kira('MULTIPLY', a, .5), kira('MINIMUM', kira('MULTIPLY', b, 2.2), .5))
    return h, warna(h, [(.2, '3d2a1e'), (.45, '6d4c34'), (.65, '93694a'), (.9, 'b98f68')]), kira('ADD', kira('MULTIPLY', h, -.25), 1), 1.6


def batuan(hingar, sel, kira, warna):
    a, b, c = hingar(1.6, 9, herot=.3), sel(2.4, 'DISTANCE_TO_EDGE'), hingar(9, 4)
    h = kira('ADD', kira('MULTIPLY', a, .7), kira('MINIMUM', kira('MULTIPLY', b, 1.5), .3))
    return h, warna(kira('ADD', kira('MULTIPLY', h, .75), kira('MULTIPLY', c, .25)), [(.25, '59615f'), (.5, '8d9490'), (.68, 'b2b3a8'), (.85, 'd2cfbf')]), kira('ADD', kira('MULTIPLY', c, -.5), 1), 1.5


def peta():
    """Peta ketinggian bukit (displacement) dan peta aliran sungai (flow map)."""
    lebar, tinggi = 512, 128; H = np.zeros((tinggi, lebar))
    for j in range(tinggi):
        for i in range(lebar):
            v = Vector((i / lebar * 7, j / tinggi * 2.2, 3.7)); H[j, i] = .5 + .5 * noise.fractal(v, .9, 2.1, 5)
    j = np.linspace(0, 1, tinggi)[:, None]; H = (H - H.min()) / np.ptp(H) * np.clip(j * 2.4, 0, 1) ** 1.3
    Image.fromarray((H * 255).astype('uint8')).save(KELUAR + '/bukit.webp', quality=95, method=6)
    n = 128; F = np.zeros((n, n, 3)); F[..., 2] = .5
    for y in range(n):
        for x in range(n):                              # arus utama ke kanan, berpusar mengikut curl hingar
            a, b = x / n * math.tau, y / n * math.tau; p = lambda a, b: noise.noise(Vector((math.cos(a), math.sin(a) + math.cos(b) * .7, math.sin(b) * .7)) * 1.3)
            e = .05; dx, dy = (p(a, b + e) - p(a, b - e)) / (2 * e), -(p(a + e, b) - p(a - e, b)) / (2 * e)
            F[y, x, 0] = .5 + .5 * np.clip(.55 + dx * .7, -1, 1); F[y, x, 1] = .5 + .5 * np.clip(dy * .7, -1, 1)
    Image.fromarray((F * 255).astype('uint8')).save(KELUAR + '/aliran.webp', quality=95, method=6)


# ---------- Gugusan daun: dimodelkan lalu dirender dengan latar lut sinar ----------
def daun():
    s = kosong(); R = random.Random(5); s.cycles.samples = 32; s.render.film_transparent = True; s.render.resolution_x = s.render.resolution_y = 512
    s.view_settings.view_transform = 'Standard'
    for nm, w in (('d1', (.10, .30, .05, 1)), ('d2', (.17, .42, .07, 1)), ('d3', (.30, .55, .11, 1)), ('ranting', (.12, .07, .035, 1))):
        m = bpy.data.materials.new(nm); m.use_nodes = True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = w; m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = .7
    def helai(p, q, L, z, mat):
        V, F = [], []; n = 7
        for i in range(n + 1):
            t = i / n; l = math.sin(math.pi * t ** .8) * .3 * L; h = z + math.sin(t * 2.6) * .05
            for a in (-1, 0, 1): x, y = t * L, a * l; V.append((p[0] + x * math.cos(q) - y * math.sin(q), p[1] + x * math.sin(q) + y * math.cos(q), h + abs(a) * .035))
        for i in range(n):
            for k in range(2): F.append((i * 3 + k, i * 3 + k + 3, i * 3 + k + 4, i * 3 + k + 1))
        objek('Helai', V, F, mat=bpy.data.materials[mat])
    for k in range(9):
        q = k / 9 * math.tau + R.uniform(-.2, .2)
        for j in range(5):
            r = .1 + j * .15; p = (r * math.cos(q), r * math.sin(q))
            for sgn in (-1, 1): helai(p, q + sgn * R.uniform(.4, .9), R.uniform(.27, .36) * (1.05 - r * .45), R.uniform(0, .25) - r * .15, R.choice(['d1', 'd2', 'd2', 'd3']))
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.1; co = bpy.data.objects.new('c', cam); co.location = (0, 0, 5); bpy.context.collection.objects.link(co); s.camera = co
    L = bpy.data.lights.new('l', 'SUN'); L.energy = 2.6; L.angle = .3; lo = bpy.data.objects.new('l', L); lo.rotation_euler = (.5, .35, 0); bpy.context.collection.objects.link(lo)
    s.world = bpy.data.worlds.new('W'); s.world.use_nodes = True; s.world.node_tree.nodes['Background'].inputs[0].default_value = (.75, .85, 1, 1); s.world.node_tree.nodes['Background'].inputs[1].default_value = .8
    s.render.filepath = KELUAR + '/daun.png'; bpy.ops.render.render(write_still=True)
    im = np.array(Image.open(KELUAR + '/daun.png').convert('RGBA')).astype(float); a = im[..., 3:] / 255
    # Isi warna di luar daun supaya tepi topeng alfa tidak gelap
    rata = (im[..., :3] * a).sum((0, 1)) / a.sum(); im[..., :3] = im[..., :3] * a + rata * (1 - a)
    Image.fromarray(im.astype('uint8'), 'RGBA').save(KELUAR + '/daun.webp', quality=86, method=6, exact=True); os.remove(KELUAR + '/daun.png'); print('daun', a.mean().round(2))


if 'model' in BUAT: model()
if 'daun' in BUAT: daun()
if 'tekstur' in BUAT: peta()
for n, f, s, k in (('rumput', rumput, 1024, .02), ('kulit', kulit, 512, .03), ('batu', batuan, 512, .05)):
    if 'tekstur' in BUAT or n in BUAT: bakar(n, s, f, k)
