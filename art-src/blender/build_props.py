# Little Genius - procedural Blender props.
# Run: blender -b --factory-startup --python art-src/blender/build_props.py -- godot/art
# Every asset is modelled from code (no downloaded art), ambient occlusion is baked
# into vertex colours with Cycles, and each asset is exported as its own .glb.
# Material NAMES match the keys of godot/game/mats.gd so the game applies its own
# textured materials and multiplies them by the baked AO.
import bpy, bmesh, math, os, sys, random
from mathutils import Vector, noise

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "godot/art"
os.makedirs(OUT, exist_ok=True)


def reset():
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete()
    for c in (bpy.data.meshes, bpy.data.curves):
        for m in list(c):
            c.remove(m)


def mat(name):
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    return m


def assign(obj, name):
    obj.data.materials.clear()
    obj.data.materials.append(mat(name))


def smooth(obj, angle=40):
    for p in obj.data.polygons:
        p.use_smooth = True
    try:
        obj.data.set_sharp_from_angle(angle=math.radians(angle))
    except Exception:
        pass


def apply_mods(obj):
    bpy.context.view_layer.objects.active = obj
    for m in list(obj.modifiers):
        bpy.ops.object.modifier_apply(modifier=m.name)


def bevel(obj, w=0.02, seg=2):
    m = obj.modifiers.new("bev", "BEVEL")
    m.width = w
    m.segments = seg
    m.limit_method = "ANGLE"
    apply_mods(obj)


def cube(name, size, loc, material, bev=0.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True, rotation=True, location=False)
    if bev:
        bevel(o, bev, 2)
    assign(o, material)
    smooth(o)
    return o


def lathe(name, profile, material, steps=32, loc=(0, 0, 0)):
    """profile: list of (radius, z) from bottom to top. Revolved around Z."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    rings = []
    for i in range(steps):
        a = i / steps * math.tau
        ring = [bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in profile]
        rings.append(ring)
    for i in range(steps):
        a, b = rings[i], rings[(i + 1) % steps]
        for k in range(len(profile) - 1):
            bm.faces.new((a[k], b[k], b[k + 1], a[k + 1]))
    # caps
    if profile[0][0] > 0:
        bm.faces.new([rings[i][0] for i in reversed(range(steps))])
    if profile[-1][0] > 0:
        bm.faces.new([rings[i][-1] for i in range(steps)])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.location = loc
    assign(o, material)
    smooth(o, 50)
    return o


def blob(name, r, loc, material, seed, rough=0.28, subdiv=3, squash=1.0):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=r, location=loc)
    o = bpy.context.object
    o.name = name
    off = Vector((seed * 7.1, seed * 3.3, seed * 1.7))
    for v in o.data.vertices:
        n = v.co.normalized()
        d = noise.noise(n * 1.9 + off) * 0.6 + noise.noise(n * 5.0 + off) * 0.25
        v.co = v.co * (1.0 + d * rough)
        v.co.z *= squash
    assign(o, material)
    smooth(o, 80)
    return o


def join(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    return o


def bake_ao(obj, samples=24, dist=1.2):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.render.bake.target = "VERTEX_COLORS"
    sc.world = sc.world or bpy.data.worlds.new("w")
    sc.world.light_settings.distance = dist
    me = obj.data
    for a in list(me.color_attributes):
        me.color_attributes.remove(a)
    ca = me.color_attributes.new("Col", "BYTE_COLOR", "CORNER")
    me.color_attributes.active_color = ca
    for m in me.materials:  # Cycles bake needs node materials
        m.use_nodes = True
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.bake(type="AO")
    # lift the floor so AO darkens creases without making props muddy
    for d in ca.data:
        c = d.color
        v = 0.45 + 0.55 * c[0]
        d.color = (v, v, v, 1.0)


def export(obj, fname):
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    path = os.path.join(OUT, fname + ".glb")
    kw = dict(filepath=path, use_selection=True, export_format="GLB", export_yup=True,
              export_normals=True, export_materials="EXPORT", export_apply=True)
    try:
        bpy.ops.export_scene.gltf(**kw, export_vertex_color="ACTIVE")
    except TypeError:
        bpy.ops.export_scene.gltf(**kw, export_colors=True)
    print("EXPORTED", path, len(obj.data.polygons), "faces")


def finish(objs, name, ao=True):
    o = join(objs, name)
    if ao:
        bake_ao(o)
    export(o, name)
    return o


# ------------------------------------------------------------------ assets
def tree(name, seed, leaf_mats):
    reset()
    rnd = random.Random(seed)
    parts = []
    # trunk + branches from a skin-modified skeleton
    me = bpy.data.meshes.new("sk")
    bm = bmesh.new()
    root = bm.verts.new((0, 0, 0))
    top = bm.verts.new((rnd.uniform(-.15, .15), rnd.uniform(-.15, .15), 2.1))
    bm.edges.new((root, top))
    ends = [top.co.copy()]
    tips = []
    for i in range(4):
        a = i * math.tau / 4 + rnd.uniform(-.4, .4)
        mid = bm.verts.new(top.co + Vector((math.cos(a) * .55, math.sin(a) * .55, .55)))
        bm.edges.new((top, mid))
        tip = bm.verts.new(mid.co + Vector((math.cos(a) * .45, math.sin(a) * .45, .55)))
        bm.edges.new((mid, tip))
        tips.append(tip.co.copy())
    tip0 = bm.verts.new(top.co + Vector((0, 0, 1.35)))
    bm.edges.new((top, tip0))
    tips.append(tip0.co.copy())
    # roots
    for i in range(4):
        a = i * math.tau / 4 + .7
        rv = bm.verts.new((math.cos(a) * .45, math.sin(a) * .45, -.08))
        bm.edges.new((root, rv))
    bm.to_mesh(me)
    bm.free()
    t = bpy.data.objects.new("trunk", me)
    bpy.context.collection.objects.link(t)
    sk = t.modifiers.new("skin", "SKIN")
    bpy.context.view_layer.objects.active = t
    for i, v in enumerate(t.data.skin_vertices[0].data):
        z = t.data.vertices[i].co.z
        r = 0.26 if i == 0 else (0.17 if i == 1 else max(0.05, 0.12 - z * 0.02))
        if z < 0:
            r = 0.1
        v.radius = (r, r)
    t.modifiers.new("sub", "SUBSURF").levels = 1
    dec = t.modifiers.new("dec", "DECIMATE")
    dec.ratio = 0.4
    apply_mods(t)
    for v in t.data.vertices:  # bark wobble
        v.co += v.normal * noise.noise(v.co * 6.0) * 0.025
    assign(t, "trunk")
    smooth(t, 80)
    parts.append(t)
    # leaf clumps around the tips
    k = 0
    for tp in tips:
        for j in range(2):
            off = Vector((rnd.uniform(-.45, .45), rnd.uniform(-.45, .45), rnd.uniform(-.1, .45)))
            parts.append(blob("leaf%d" % k, rnd.uniform(.6, .85), tp + off, leaf_mats[k % len(leaf_mats)], seed + k, .35, 2, .85))
            k += 1
    finish(parts, name)


def pine(name, seed):
    reset()
    rnd = random.Random(seed)
    parts = [lathe("trunk", [(.2, 0), (.16, 1.2), (.08, 3.6), (0, 3.8)], "trunk", 12)]
    for i, (r, z) in enumerate([(1.5, .9), (1.2, 1.7), (.9, 2.4), (.55, 3.05)]):
        prof = [(0.05, z), (r, z + .05), (r * .92, z + .2), (r * .35, z + .9), (0, z + 1.2)]
        c = lathe("tier%d" % i, prof, "leaf2" if i % 2 else "leaf3", 14)
        for v in c.data.vertices:
            v.co += Vector((noise.noise(v.co * 2.2 + Vector((seed, 0, 0))) * .12, noise.noise(v.co * 2.2 + Vector((0, seed, 0))) * .12, 0))
        parts.append(c)
    finish(parts, name)


def bush(name, seed):
    reset()
    rnd = random.Random(seed)
    parts = []
    for i in range(5):
        a = i * math.tau / 5
        parts.append(blob("b%d" % i, rnd.uniform(.45, .65), (math.cos(a) * .45, math.sin(a) * .45, .35), ["leaf1", "leaf2", "leaf3"][i % 3], seed + i, .3, 2, .8))
    parts.append(blob("bc", .7, (0, 0, .55), "leaf1", seed + 9, .3, 3, .8))
    finish(parts, name)


def rock(name, seed):
    reset()
    o = blob("rock", .6, (0, 0, .2), "stone", seed, .45, 3, .6)
    bpy.context.view_layer.objects.active = o
    finish([o], name)


def lamp():
    reset()
    blk = "black"
    parts = [
        lathe("post", [(.22, 0), (.22, .12), (.16, .18), (.16, .3), (.11, .42), (.09, .6), (.07, .7), (.065, 2.7),
                       (.09, 2.78), (.09, 2.85), (.06, 2.9), (.06, 3.0), (.14, 3.05), (0, 3.08)], blk, 10),
        lathe("glass", [(.0, 3.05), (.2, 3.1), (.24, 3.5), (.16, 3.62), (0, 3.62)], "lamp_glow", 8),
        lathe("cap", [(.0, 3.6), (.3, 3.62), (.3, 3.66), (.12, 3.85), (.03, 3.95), (.05, 4.0), (0, 4.05)], blk, 8),
    ]
    for i in range(4):  # lantern frame struts
        a = i * math.tau / 4 + math.pi / 8
        parts.append(cube("strut%d" % i, (.025, .025, .5), (math.cos(a) * .24, math.sin(a) * .24, 3.35), blk, .005))
    for i in range(2):  # scroll brackets
        bpy.ops.mesh.primitive_torus_add(major_radius=.12, minor_radius=.018, major_segments=14, minor_segments=5, location=(0, 0, 2.7), rotation=(math.pi / 2, 0, i * math.pi / 2))
        o = bpy.context.object
        assign(o, blk)
        parts.append(o)
    finish(parts, "lamp")


def bench():
    reset()
    parts = []
    for i in range(4):  # seat slats
        parts.append(cube("seat%d" % i, (1.7, .11, .05), (0, -.18 + i * .12, .48), "wood", .015))
    for i in range(3):  # back slats, tilted
        parts.append(cube("back%d" % i, (1.7, .05, .1), (0, .27 + i * .02, .66 + i * .14), "wood", .015, (math.radians(-12), 0, 0)))
    for s in (-1, 1):  # cast-iron sides
        x = s * .72
        parts.append(cube("leg_f%d" % s, (.06, .06, .5), (x, -.2, .23), "black", .01))
        parts.append(cube("leg_b%d" % s, (.06, .06, .98), (x, .3, .47), "black", .01, (math.radians(-12), 0, 0)))
        parts.append(cube("rail%d" % s, (.06, .56, .05), (x, .05, .44), "black", .01))
        bpy.ops.mesh.primitive_torus_add(major_radius=.17, minor_radius=.025, major_segments=14, minor_segments=5, location=(x, -.12, .66), rotation=(0, math.pi / 2, 0))
        o = bpy.context.object
        assign(o, "black")
        parts.append(o)
        parts.append(cube("arm%d" % s, (.08, .5, .05), (x, .03, .72), "wood", .015))
    finish(parts, "bench")


def fountain():
    reset()
    st = "stone"
    parts = [
        lathe("basin", [(3.45, 0), (3.45, .12), (3.3, .18), (3.3, .62), (3.42, .68), (3.42, .78), (3.2, .82),
                        (3.05, .78), (3.0, .5), (2.9, .45), (0, .45)], st, 64),
        lathe("column", [(.75, .45), (.75, .55), (.55, .7), (.45, 1.0), (.42, 1.5), (.55, 1.7), (.6, 1.8), (0, 1.8)], st, 32),
        lathe("bowl", [(.5, 1.75), (1.0, 1.85), (1.55, 2.05), (1.62, 2.18), (1.5, 2.22), (1.4, 2.05), (0, 2.05)], st, 48),
        lathe("spout", [(.22, 2.05), (.15, 2.3), (.1, 2.7), (.2, 2.85), (.16, 3.0), (.05, 3.1), (0, 3.15)], st, 20),
    ]
    for i in range(8):  # carved rim stones
        a = i * math.tau / 8
        parts.append(cube("lip%d" % i, (.5, .9, .14), (math.cos(a) * 3.3, math.sin(a) * 3.3, .84), st, .04, (0, 0, a)))
    finish(parts, "fountain", ao=True)


def window():
    """1.0 x 1.2 window with frame, cross bars, sill and shutters. Faces -Y (front)."""
    reset()
    parts = [
        cube("glass", (.86, .04, 1.06), (0, .02, 0), "window_glow", 0),
        cube("sill", (1.2, .22, .08), (0, -.08, -.62), "white", .02),
        cube("lintel", (1.15, .12, .1), (0, -.04, .62), "white", .02),
        cube("bar_v", (.05, .06, 1.06), (0, -.01, 0), "white", .005),
        cube("bar_h", (.86, .06, .05), (0, -.01, .1), "white", .005),
    ]
    for s in (-1, 1):
        parts.append(cube("jamb%d" % s, (.08, .1, 1.2), (s * .47, -.03, 0), "white", .01))
        sh = cube("shutter%d" % s, (.42, .05, 1.14), (s * .74, -.05, 0), "teal", .012)
        parts.append(sh)
        for k in range(4):
            parts.append(cube("louver%d%d" % (s, k), (.36, .03, .05), (s * .74, -.085, -.38 + k * .25), "teal_dark", .005))
    finish(parts, "window")


def door():
    """1.2 x 2.2 panelled door with frame, step and knob. Faces -Y."""
    reset()
    parts = [
        cube("leaf", (1.1, .08, 2.1), (0, .02, 1.07), "wood_dark", .02),
        cube("frame_t", (1.4, .16, .14), (0, -.02, 2.2), "white", .02),
        cube("step", (1.6, .55, .14), (0, -.3, .07), "stone", .03),
    ]
    for s in (-1, 1):
        parts.append(cube("frame%d" % s, (.13, .16, 2.2), (s * .63, -.02, 1.1), "white", .02))
        for z in (.55, 1.45):
            parts.append(cube("panel%d%s" % (s, z), (.38, .03, .7), (s * .25, -.03, z), "wood", .015))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=.05, location=(.4, -.09, 1.05), segments=12, ring_count=8)
    o = bpy.context.object
    assign(o, "gold")
    parts.append(o)
    finish(parts, "door")


def chimney():
    reset()
    parts = [cube("stack", (.6, .6, 1.4), (0, 0, .7), "stone", .03),
             cube("crown", (.75, .75, .14), (0, 0, 1.45), "stone", .03),
             lathe("pot", [(.14, 1.5), (.16, 1.58), (.12, 1.8), (.16, 1.85), (.12, 1.88), (0, 1.88)], "copper", 16)]
    finish(parts, "chimney")


def barrel():
    reset()
    prof = [(.0, 0), (.34, 0), (.4, .2), (.43, .45), (.4, .7), (.34, .9), (0, .9)]
    parts = [lathe("staves", prof, "wood", 16)]
    for z, r in ((.12, .39), (.45, .44), (.78, .39)):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=.02, major_segments=20, minor_segments=5, location=(0, 0, z))
        o = bpy.context.object
        assign(o, "black")
        parts.append(o)
    finish(parts, "barrel")


def flowerpot(seed):
    reset()
    parts = [lathe("pot", [(.0, 0), (.18, 0), (.25, .35), (.28, .38), (.28, .42), (.22, .42), (.22, .38), (0, .36)], "copper", 20)]
    parts.append(blob("plant", .32, (0, 0, .62), "leaf1", seed, .3, 2, .9))
    rnd = random.Random(seed)
    for i in range(6):
        a = i * math.tau / 6
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.07, location=(math.cos(a) * .25, math.sin(a) * .25, .72 + rnd.uniform(0, .12)), segments=8, ring_count=6)
        o = bpy.context.object
        assign(o, ["pink", "orange", "white"][i % 3])
        parts.append(o)
    finish(parts, "flowerpot")


def fence():
    """2 m picket fence section along X."""
    reset()
    parts = [cube("rail_a", (2.0, .05, .08), (0, 0, .35), "white", .01), cube("rail_b", (2.0, .05, .08), (0, 0, .75), "white", .01)]
    for i in range(8):
        x = -0.875 + i * .25
        p = cube("picket%d" % i, (.1, .04, .95), (x, -.04, .475), "white", .01)
        parts.append(p)
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=.07, depth=.12, location=(x, -.04, 1.0), rotation=(0, 0, math.pi / 4))
        o = bpy.context.object
        assign(o, "white")
        parts.append(o)
    finish(parts, "fence")


if __name__ == "__main__":
    tree("tree_a", 3, ["leaf1", "leaf2", "leaf3"])
    tree("tree_b", 11, ["leaf2", "leaf3", "leaf1"])
    tree("tree_c", 29, ["leaf3", "leaf1"])
    pine("pine", 5)
    bush("bush", 7)
    rock("rock", 13)
    lamp()
    bench()
    fountain()
    window()
    door()
    chimney()
    barrel()
    flowerpot(4)
    fence()
    print("DONE")
