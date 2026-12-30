"""Renders the README cover: a phone with the real app, lying on a hand-written notebook.

Run through `npm run cover`. Arguments: work folder, output file, width, samples.
"""
import math
import random
import sys

import bpy
from mathutils import Matrix, Vector

WORK, OUT, WIDTH, SAMPLES = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4])

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
random.seed(4)


def material(name, color=(0.8, 0.8, 0.8), rough=0.5, image=None, **inputs):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes["Principled BSDF"]
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rough
    for key, value in inputs.items():
        p.inputs[key.replace("_", " ")].default_value = value
    if image:
        t = m.node_tree.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(f"{WORK}/{image}")
        m.node_tree.links.new(t.outputs[0], p.inputs["Base Color"])
    return m


def mesh(name, verts, faces, mat, uvs=None, smooth=True):
    d = bpy.data.meshes.new(name)
    d.from_pydata(verts, [], faces)
    if uvs:
        layer = d.uv_layers.new()
        for loop in d.loops:
            layer.data[loop.index].uv = uvs[loop.vertex_index]
    for f in d.polygons:
        f.use_smooth = smooth
    d.materials.append(mat)
    o = bpy.data.objects.new(name, d)
    scene.collection.objects.link(o)
    return o


def lathe(name, profile, mat, at, n=96):
    verts = [(r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z) for r, z in profile for i in range(n)]
    faces = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(profile) - 1) for i in range(n)]
    o = mesh(name, verts, faces, mat)
    o.location = at
    return o


def slab(name, w, h, radius, z0, z1, mat, bevel=0.0):
    """A flat block with rounded corners, such as a phone or a book cover."""
    pts = []
    for cx, cy, a0 in [(1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)]:
        for k in range(13):
            a = math.radians(a0 + 90 * k / 12)
            pts.append((cx * (w / 2 - radius) + radius * math.cos(a), cy * (h / 2 - radius) + radius * math.sin(a)))
    n = len(pts)
    o = mesh(name, [(x, y, z0) for x, y in pts] + [(x, y, z1) for x, y in pts],
             [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)], mat, smooth=False)
    if bevel:
        b = o.modifiers.new("edge", "BEVEL")
        b.width, b.segments, b.limit_method, b.angle_limit = bevel, 4, "ANGLE", math.radians(50)
    return o


# Table
wood = material("wood")
nt = wood.node_tree
bsdf = nt.nodes["Principled BSDF"]
mapping, coords = nt.nodes.new("ShaderNodeMapping"), nt.nodes.new("ShaderNodeTexCoord")
mapping.inputs["Scale"].default_value = (1.25, 1.25, 1.25)
mapping.inputs["Rotation"].default_value = (0, 0, math.radians(4))
nt.links.new(coords.outputs["Object"], mapping.inputs[0])
for file, socket in [("Diffuse", "Base Color"), ("Rough", "Roughness"), ("nor_gl", "Normal")]:
    t = nt.nodes.new("ShaderNodeTexImage")
    t.image = bpy.data.images.load(f"{WORK}/assets/wood_table/{file}.jpg")
    nt.links.new(mapping.outputs[0], t.inputs[0])
    if file == "Diffuse":
        hsv = nt.nodes.new("ShaderNodeHueSaturation")
        hsv.inputs["Saturation"].default_value, hsv.inputs["Value"].default_value = 0.85, 1.6
        nt.links.new(t.outputs[0], hsv.inputs["Color"])
        nt.links.new(hsv.outputs[0], bsdf.inputs[socket])
    elif file == "nor_gl":
        t.image.colorspace_settings.name = "Non-Color"
        nm = nt.nodes.new("ShaderNodeNormalMap")
        nt.links.new(t.outputs[0], nm.inputs["Color"])
        nt.links.new(nm.outputs[0], bsdf.inputs["Normal"])
    else:
        t.image.colorspace_settings.name = "Non-Color"
        nt.links.new(t.outputs[0], bsdf.inputs[socket])
mesh("table", [(-1.5, -1.5, 0), (1.5, -1.5, 0), (1.5, 1.5, 0), (-1.5, 1.5, 0)], [(0, 1, 2, 3)], wood)

# Notebook: red cloth cover, a block of pages on each side, and the written sheet on top
PW, PH = 0.180, 0.250
cloth = material("cloth", (0.42, 0.035, 0.028), 0.85)
noise, bump = cloth.node_tree.nodes.new("ShaderNodeTexNoise"), cloth.node_tree.nodes.new("ShaderNodeBump")
noise.inputs["Scale"].default_value = 900
bump.inputs["Strength"].default_value = 0.25
bump.inputs["Distance"].default_value = 0.0004
cloth.node_tree.links.new(noise.outputs[0], bump.inputs["Height"])
cloth.node_tree.links.new(bump.outputs[0], cloth.node_tree.nodes["Principled BSDF"].inputs["Normal"])
slab("cover", 2 * PW + 0.012, PH + 0.010, 0.004, 0.0002, 0.0028, cloth, 0.0008)


def page_height(u, thick):
    """u runs from the spine (0) to the outer edge (1)."""
    return 0.003 + thick * min(1, (u / 0.10)) ** 0.5 * (1 - 0.10 * u) + 0.0035 * math.exp(-(((u - 0.17) / 0.13) ** 2))


sheet = material("sheet", image="page.png", rough=0.72)
edge = material("edge", (0.74, 0.70, 0.60), 0.9)
wave = edge.node_tree.nodes.new("ShaderNodeTexWave")
wave.bands_direction = "Z"
wave.inputs["Scale"].default_value = 420
wave.inputs["Distortion"].default_value = 2
ramp = edge.node_tree.nodes.new("ShaderNodeValToRGB")
ramp.color_ramp.elements[0].color, ramp.color_ramp.elements[1].color = (0.42, 0.39, 0.32, 1), (0.80, 0.77, 0.68, 1)
geo = edge.node_tree.nodes.new("ShaderNodeTexCoord")
edge.node_tree.links.new(geo.outputs["Object"], wave.inputs[0])
edge.node_tree.links.new(wave.outputs[0], ramp.inputs[0])
edge.node_tree.links.new(ramp.outputs[0], edge.node_tree.nodes["Principled BSDF"].inputs["Base Color"])

NX, NY = 90, 24
for side, thick in [(-1, 0.0085), (1, 0.0065)]:
    verts, uvs = [], []
    for j in range(NY + 1):
        for i in range(NX + 1):
            u, v = i / NX, j / NY
            lift = 0.0016 * math.sin(math.pi * v * 1.3 + side) * u * u
            verts.append((side * u * PW, (v - 0.5) * PH, page_height(u, thick) + lift))
            uvs.append((0.5 + side * u / 2, v))
    row = NX + 1
    faces = [(j * row + i, j * row + i + 1, (j + 1) * row + i + 1, (j + 1) * row + i) for j in range(NY) for i in range(NX)]
    if side < 0:
        faces = [f[::-1] for f in faces]
    mesh(f"sheet{side}", verts, faces, sheet, uvs)
    rim = [j * row + NX for j in range(NY + 1)] + [NY * row + i for i in range(NX - 1, -1, -1)] + [j * row for j in range(NY - 1, -1, -1)] + list(range(1, NX + 1))
    top = [Vector(verts[k]) - Vector((0, 0, 0.0002)) for k in rim]
    low = [Vector((p.x * 0.997, p.y * 0.997, 0.0028)) for p in top]
    n = len(rim)
    mesh(f"edge{side}", [tuple(p) for p in top + low], [(i, i + 1, n + i + 1, n + i) for i in range(n - 1)], edge, smooth=False)

# Phone, showing a real screenshot
W, H, T = 0.0715, 0.1555, 0.0080
phone = bpy.data.objects.new("phone", None)
scene.collection.objects.link(phone)
frame = material("frame", (0.035, 0.040, 0.038), 0.32, Metallic=0.9)
glass = material("glass", (0.004, 0.004, 0.004), 0.06)
for o in (slab("body", W, H, 0.0095, 0, T, frame, 0.0022), slab("front", W - 0.0022, H - 0.0022, 0.0086, T - 0.0002, T + 0.0003, glass, 0.0002)):
    o.parent = phone
SW = W - 0.0050
SH = SW * 20 / 9
screen = material("screen", (0, 0, 0), 0.07, image=None)
nt = screen.node_tree
img = nt.nodes.new("ShaderNodeTexImage")
img.image = bpy.data.images.load(f"{WORK}/screen.png")
p = nt.nodes["Principled BSDF"]
nt.links.new(img.outputs[0], p.inputs["Emission Color"])
p.inputs["Emission Strength"].default_value = 1.05
p.inputs["Specular IOR Level"].default_value = 0.35
pts = []
for cx, cy, a0 in [(1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)]:
    for k in range(13):
        a = math.radians(a0 + 90 * k / 12)
        pts.append((cx * (SW / 2 - 0.0068) + 0.0068 * math.cos(a), cy * (SH / 2 - 0.0068) + 0.0068 * math.sin(a)))
s = mesh("screen", [(x, y, T + 0.0004) for x, y in pts], [tuple(range(len(pts)))], screen, [(x / SW + 0.5, y / SH + 0.5) for x, y in pts], False)
s.parent = phone
phone.scale = (1.22, 1.22, 1.22)
phone.location = (0.103, -0.006, 0.0142)
phone.rotation_euler = (math.radians(0.3), math.radians(0.6), math.radians(-11))

# Tea in a small glass
tea_at = (0.228, 0.040, 0)
clear = material("clear", (1, 1, 1), 0.02, Transmission_Weight=1.0, IOR=1.46)
milk = material("tea", (0.50, 0.215, 0.075), 0.25, Subsurface_Weight=0.35)
milk.node_tree.nodes["Principled BSDF"].inputs["Subsurface Radius"].default_value = (0.004, 0.002, 0.001)
lathe("glass", [(0.0001, 0.0), (0.0215, 0.0), (0.0235, 0.002), (0.0250, 0.020), (0.0290, 0.062), (0.0310, 0.084), (0.0303, 0.0850), (0.0294, 0.084), (0.0272, 0.062), (0.0232, 0.020), (0.0215, 0.008), (0.0001, 0.007)], clear, tea_at)
lathe("tea", [(0.0001, 0.0073), (0.0218, 0.0078), (0.0235, 0.020), (0.0262, 0.052), (0.0268, 0.0575), (0.0262, 0.0570), (0.0001, 0.0569)], milk, tea_at)

# Pen
before = set(bpy.data.objects)
bpy.ops.import_scene.gltf(filepath=f"{WORK}/assets/stationery_supplies/stationery_supplies.gltf")
for o in set(bpy.data.objects) - before:
    if o.name.endswith("pen_fancy"):
        o.parent = None
        c = sum((Vector(v) for v in o.bound_box), Vector()) / 8
        o.matrix_world = Matrix.Translation((-0.052, -0.106, 0.0172)) @ Matrix.Rotation(math.radians(9), 4, "Z") @ Matrix.Translation(-c)
    else:
        o.hide_render = True

# Window light: a low sun through the leaves outside
sun = bpy.data.lights.new("sun", "SUN")
sun.energy, sun.angle, sun.color = 4.6, math.radians(0.3), (1, 0.87, 0.70)
so = bpy.data.objects.new("sun", sun)
direction = Vector((0.80, -0.42, -0.62)).normalized()
so.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
scene.collection.objects.link(so)
dark = material("dark", (0.02, 0.02, 0.02), 1)
gobo = bpy.data.objects.new("window", None)
gobo.location = -direction * 1.1
gobo.rotation_euler = so.rotation_euler
scene.collection.objects.link(gobo)


def shade(verts, faces):
    o = mesh("shade", verts, faces, dark)
    o.parent = gobo
    o.visible_camera = o.visible_glossy = o.visible_diffuse = False


leaf_v, leaf_f = [], []


def leaf(x, y, a, length, width):
    base = len(leaf_v)
    half = [(t / 8, math.sin(math.pi * (t / 8) ** 0.8)) for t in range(9)]
    outline = [(t, w) for t, w in half] + [(t, -w) for t, w in half[::-1][1:-1]]
    for t, w in outline:
        px, py = t * length, w * width / 2
        leaf_v.append((x + px * math.cos(a) - py * math.sin(a), y + px * math.sin(a) + py * math.cos(a), random.uniform(-0.12, 0.12)))
    leaf_f.append(tuple(range(base, base + len(outline))))


# In this plane, larger y falls to the right of the picture and smaller x falls towards the top.
for sx, sy, a0, n in [(0.02, 0.25, math.radians(222), 9), (-0.10, 0.27, math.radians(236), 8), (0.10, 0.24, math.radians(236), 4)]:
    x, y, a = sx, sy, a0
    for k in range(n):
        x, y, a = x + 0.030 * math.cos(a), y + 0.030 * math.sin(a), a + random.uniform(-0.09, 0.13)
        for sgn in (-1, 1):
            leaf(x, y, a + sgn * random.uniform(0.5, 0.95), random.uniform(0.050, 0.070), random.uniform(0.020, 0.028))
shade(leaf_v, leaf_f)

world = bpy.data.worlds.new("room")
scene.world = world
world.use_nodes = True
env = world.node_tree.nodes.new("ShaderNodeTexEnvironment")
env.image = bpy.data.images.load(f"{WORK}/assets/hdri/room.hdr")
bg = world.node_tree.nodes["Background"]
bg.inputs[1].default_value = 0.6
world.node_tree.links.new(env.outputs[0], bg.inputs[0])

# Camera
cam = bpy.data.cameras.new("cam")
cam.lens, cam.sensor_width = 54, 36
co = bpy.data.objects.new("cam", cam)
target = Vector((0.018, 0.004, 0.008))
co.location = target + Vector((-0.10, -0.33, 0.60))
co.rotation_euler = (target - co.location).to_track_quat("-Z", "Y").to_euler()
co.rotation_euler.rotate_axis("Z", math.radians(3))
cam.dof.use_dof = True
cam.dof.focus_distance = (Vector((0.0, 0.02, 0.012)) - co.location).length
cam.dof.aperture_fstop = 5.6
scene.collection.objects.link(co)
scene.camera = co

scene.render.engine = "CYCLES"
scene.cycles.samples = SAMPLES
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 10
scene.render.threads_mode, scene.render.threads = "FIXED", 9
scene.render.resolution_x, scene.render.resolution_y = WIDTH, WIDTH // 2
scene.view_settings.view_transform = "Khronos PBR Neutral"
scene.view_settings.exposure = 0.05
scene.render.filepath = OUT
bpy.ops.render.render(write_still=True)
