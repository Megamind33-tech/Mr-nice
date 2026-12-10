# Little Genius - Blender models for lesson pictures (fruit, toys, vehicles, animals...).
# Run: blender -b --factory-startup --python art-src/blender/build_icons.py -- godot/art_icons
# Each model is exported as <name>.glb; godot/tools/render_icons.gd renders them to
# content-src/_art/<code>.png, which replaces the third-party picture with the same code.
# Material names are colours: c_RRGGBB (matte) or g_RRGGBB (glossy), read by godot/game/mats.gd.
# Models face Blender -Y (the camera side) and stand on z = 0.
import bpy, bmesh, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_props as P
from build_props import reset, lathe, assign, smooth, join, bake_ao, export
from build_animals import sph, cone, cyl
from mathutils import Vector

OUT = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "godot/art_icons"
os.makedirs(OUT, exist_ok=True)
P.OUT = OUT

RED, GREEN, LEAF, BROWN, YELLOW, ORANGE = "g_e23b3b", "g_7cc242", "c_3f9b3a", "c_7a4a2a", "g_ffd23f", "g_ff8c1a"
GOLD, WHITE, BLACK, PINK, BLUE, PURPLE = "g_f2c230", "c_f7f4ee", "c_2b2730", "c_f6a5b8", "g_3a8ee6", "g_8a4fd0"


def tube(name, pts, radii, material, res=10):
    """A smooth tube along points (Blender coords) with a radius per point."""
    cu = bpy.data.curves.new(name, "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 1.0
    cu.bevel_resolution = 3
    cu.use_fill_caps = True
    sp = cu.splines.new("NURBS")
    sp.points.add(len(pts) - 1)
    for p, xyz, r in zip(sp.points, pts, radii):
        p.co = (*xyz, 1.0)
        p.radius = r
    sp.use_endpoint_u = True
    sp.order_u = min(4, len(pts))
    sp.resolution_u = res
    o = bpy.data.objects.new(name, cu)
    bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    o.select_set(True)
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.convert(target="MESH")
    o = bpy.context.object
    assign(o, material)
    smooth(o, 80)
    return o


def slab(name, poly, depth, material, bev=0.03, loc=(0, 0, 0)):
    """Extrude a 2D outline (x, z) along Y into a bevelled slab, centred on y = 0."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    vs = [bm.verts.new((x, -depth / 2, z)) for x, z in poly]
    f = bm.faces.new(vs)
    r = bmesh.ops.extrude_face_region(bm, geom=[f])
    for v in [e for e in r["geom"] if isinstance(e, bmesh.types.BMVert)]:
        v.co.y += depth
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.location = loc
    assign(o, material)
    if bev > 0:
        m = o.modifiers.new("b", "BEVEL")
        m.width = bev
        m.segments = 3
        P.apply_mods(o)
    smooth(o, 35)
    return o


def soft(o, levels=2):
    """Catmull-Clark smoothing for turned (lathe) shapes so they read as round, not faceted."""
    m = o.modifiers.new("s", "SUBSURF")
    m.levels = levels
    m.render_levels = levels
    P.apply_mods(o)
    smooth(o, 80)
    return o


def box(name, size, loc, material, bev=0.04):
    return P.cube(name, size, loc, material, bev)


def wheel(x, y, z, r=0.16, w=0.1):
    return [cyl("tyre", r, w, (x, y, z), BLACK, (0, math.pi / 2, 0), 20),
            cyl("hub", r * 0.5, w + 0.02, (x, y, z), "c_cfd3da", (0, math.pi / 2, 0), 16)]


def eyes2(x, y, z, r=0.05):
    out = []
    for s in (-1, 1):
        out.append(sph("eye", r, (s * x, y, z), BLACK, seg=12))
        out.append(sph("glint", r * 0.35, (s * x + r * 0.3, y - r * 0.8, z + r * 0.35), "c_ffffff", seg=8))
    return out


def star_poly(n, r1, r2, cz=0.0):
    return [((r1 if i % 2 == 0 else r2) * math.sin(i * math.pi / n), cz + (r1 if i % 2 == 0 else r2) * math.cos(i * math.pi / n)) for i in range(2 * n)]


# ------------------------------------------------------------------ models (each returns a list of objects)
def apple():
    return [soft(lathe("body", [(0, .02), (.28, .1), (.38, .32), (.34, .56), (.16, .64), (0, .58)], RED, 36)),
            cyl("stem", .022, .22, (0, 0, .66), BROWN, (0, .25, 0), 8),
            sph("leaf", .1, (.1, 0, .74), LEAF, (1.2, .3, .5))]


def pear():
    return [soft(lathe("body", [(0, .02), (.24, .08), (.33, .24), (.26, .42), (.15, .6), (.12, .72), (0, .78)], "g_b8d84a", 36)),
            cyl("stem", .02, .18, (0, 0, .84), BROWN, (0, -.2, 0), 8),
            sph("leaf", .09, (-.09, 0, .86), LEAF, (1.2, .3, .5))]


def orange():
    return [sph("body", .36, (0, 0, .36), ORANGE, (1, 1, .95), 32),
            cyl("stem", .03, .05, (0, 0, .71), "c_5a7a2a"),
            sph("leaf", .1, (.09, 0, .74), LEAF, (1.3, .35, .5))]


def banana():
    pts = [(-.5, 0, .55), (-.35, 0, .3), (0, 0, .2), (.35, 0, .3), (.52, 0, .58)]
    return [tube("body", pts, [.04, .13, .15, .12, .04], YELLOW, 16),
            cyl("tip", .035, .08, (.53, 0, .62), BROWN, (0, .5, 0), 8),
            cyl("end", .03, .06, (-.51, 0, .59), BROWN, (0, -.5, 0), 8)]


def cherries():
    out = [sph("c1", .17, (-.18, 0, .17), RED, seg=24), sph("c2", .17, (.18, -.04, .17), RED, seg=24)]
    out.append(tube("s1", [(-.18, 0, .3), (-.12, 0, .6), (0, 0, .8)], [.02, .02, .02], "c_5a7a2a"))
    out.append(tube("s2", [(.18, -.04, .3), (.1, -.02, .6), (0, 0, .8)], [.02, .02, .02], "c_5a7a2a"))
    out.append(sph("leaf", .12, (.12, 0, .82), LEAF, (1.3, .3, .5)))
    return out


def strawberry():
    out = [soft(lathe("body", [(0, 0), (.12, .06), (.26, .26), (.3, .44), (.24, .56), (0, .58)], "g_e8333c", 32))]
    for i in range(16):  # seeds on the camera-facing half
        z = .12 + (i % 4) * .1
        r = {0: .2, 1: .26, 2: .29, 3: .28}[i % 4] * .92
        a = math.radians(-160 + (i // 4) * 40 + (i % 2) * 18)
        out.append(sph("seed", .02, (math.cos(a) * r, math.sin(a) * r, z), "c_ffe066", seg=6))
    for i in range(6):  # leaf crown
        a = i * math.tau / 6
        out.append(sph("sepal", .1, (math.cos(a) * .12, math.sin(a) * .12, .58), LEAF, (1.4, .5, .25)))
    out.append(cyl("stem", .025, .12, (0, 0, .66), "c_5a7a2a"))
    return out


def carrot():
    out = [lathe("body", [(0, 0), (.05, .1), (.13, .45), (.16, .62), (0, .66)], ORANGE, 24)]
    for i in range(4):  # rings
        out.append(cyl("ring", .14 - i * .025, .01, (0, 0, .5 - i * .1), "c_e06a10", verts=16))
    for i, a in enumerate((-.5, -.15, .2, .5)):
        out.append(tube("leaf%d" % i, [(0, 0, .62), (a * .3, 0, .8), (a * .5, 0, .98)], [.035, .03, .012], LEAF))
    return out


def cupcake():
    out = [lathe("cup", [(.2, 0), (.3, .3), (.31, .32), (0, .32)], "c_f39bb8", 20)]
    for i in range(20):  # wrapper ridges
        a = i * math.tau / 20
        out.append(box("rib", (.03, .03, .32), (math.cos(a) * .25, math.sin(a) * .25, .16), "c_e2799a", .01))
    for k, (r, z) in enumerate([(.3, .38), (.24, .48), (.17, .57), (.09, .65)]):
        out.append(sph("cream%d" % k, r, (0, 0, z), "c_fff1e4", (1, 1, .45), 24))
    out.append(sph("cherry", .07, (0, 0, .74), RED, seg=16))
    for i in range(10):  # sprinkles
        a = i * 1.9
        out.append(box("spr", (.05, .015, .015), (math.cos(a) * .2, math.sin(a) * .2 - .05, .45 + (i % 3) * .06), ["c_3a8ee6", "c_ffd23f", "c_7cc242"][i % 3], .005))
    return out


def cookie():
    out = [cyl("dough", .4, .1, (0, 0, .4), "c_d9a35f", (math.pi / 2, 0, 0), 32)]
    for i, (x, z) in enumerate([(-.2, .5), (.12, .6), (.2, .32), (-.08, .22), (-.25, .3), (.05, .42), (.28, .5)]):
        out.append(sph("chip", .05, (x, -.05, z), "c_4a2c1a", (1, .6, 1), 10))
    return out


def fish():
    out = [sph("body", .3, (0, 0, .35), "g_ff9a2e", (1.5, .6, 1), 28),
           slab("tail", [(.4, .35), (.72, .58), (.68, .35), (.72, .12)], .06, "g_ff7a1a", .02),
           slab("fin", [(-.1, .6), (.15, .62), (.12, .5)], .05, "g_ff7a1a", .015)]
    out += [sph("eye", .06, (-.3, -.14, .42), "c_ffffff", seg=12), sph("pupil", .035, (-.32, -.18, .43), BLACK, seg=10)]
    for i in range(3):
        out.append(sph("stripe", .2, (-.05 + i * .14, 0, .35), "c_ffffff", (.12, .62, 1.0), 16))
    return out


def car():
    out = [box("body", (1.2, .55, .32), (0, 0, .32), "g_e23b3b", .08),
           box("cabin", (.62, .5, .3), (-.05, 0, .6), "g_e23b3b", .08),
           box("win", (.5, .52, .2), (-.05, 0, .62), "g_9fd8ff", .05),
           box("light", (.06, .14, .08), (-.6, -.2, .36), "c_fff2a8", .02), box("light2", (.06, .14, .08), (-.6, .2, .36), "c_fff2a8", .02)]
    for x in (-.38, .38):
        for y in (-.28, .28):
            out += wheel(x, y, .17)
    return out


def bus():
    out = [box("body", (1.5, .6, .7), (0, 0, .5), "g_ffc21a", .08),
           box("stripe", (1.52, .62, .06), (0, 0, .38), "c_2b2730", .02)]
    for i in range(4):
        out.append(box("win%d" % i, (.26, .62, .22), (-.5 + i * .33, 0, .66), "g_9fd8ff", .03))
    for x in (-.45, .45):
        for y in (-.3, .3):
            out += wheel(x, y, .17)
    return out


def star():
    return [slab("star", star_poly(5, .5, .22, .5), .18, "g_ffcf2e", .05)]


def heart():
    pts = []
    for i in range(48):
        t = i / 48 * math.tau
        x = 16 * math.sin(t) ** 3
        z = 13 * math.cos(t) - 5 * math.cos(2 * t) - 2 * math.cos(3 * t) - math.cos(4 * t)
        pts.append((x * .03, .5 + z * .03))
    return [slab("heart", pts, .2, "g_e8334a", .06)]


def kite():
    out = [slab("sail", [(0, 1.0), (.36, .62), (0, .1), (-.36, .62)], .03, "g_3a8ee6", .02),
           slab("sail2", [(0, 1.0), (.36, .62), (0, .62)], .04, "g_ffcf2e", .0),
           slab("sail3", [(0, .1), (-.36, .62), (0, .62)], .04, "g_ffcf2e", .0),
           tube("tail", [(0, 0, .1), (.12, 0, -.1), (-.08, 0, -.3), (.06, 0, -.5)], [.01] * 4, "c_2b2730")]
    for i, (x, z) in enumerate([(.08, -.04), (-.03, -.23), (.02, -.43)]):
        out.append(sph("bow", .05, (x, 0, z), ["g_e23b3b", "g_7cc242", "g_8a4fd0"][i], (1.6, .5, .7), 10))
    return out


def rocket():
    out = [lathe("body", [(0, .15), (.2, .2), (.24, .5), (.22, .8), (.12, 1.0), (0, 1.08)], "c_f2f2f5", 32),
           lathe("nose", [(.16, .9), (.12, 1.0), (0, 1.09)], "g_e23b3b", 32),
           cyl("win", .09, .06, (0, -.22, .7), "g_3a8ee6", (math.pi / 2, 0, 0), 20),
           cyl("winrim", .11, .04, (0, -.21, .7), "c_aab2bd", (math.pi / 2, 0, 0), 20)]
    for i in range(3):
        a = i * math.tau / 3 + .5
        f = slab("fin", [(.18, .15), (.4, 0), (.38, .2), (.2, .45)], .04, "g_e23b3b", .015)
        f.rotation_euler = (0, 0, a)
        out.append(f)
    out.append(lathe("flame", [(0, -.15), (.1, 0), (.13, .12), (0, .16)], "c_ffb21a", 16))
    return out


def candle():
    return [cyl("wax", .16, .7, (0, 0, .35), "c_f4ece0", verts=24),
            sph("drip", .06, (.12, -.08, .62), "c_f4ece0", (1, 1, 1.8), 10),
            cyl("wick", .012, .08, (0, 0, .74), BLACK, verts=6),
            lathe("flame", [(0, .74), (.07, .8), (.05, .9), (0, 1.0)], "c_ffbf1f", 16)]


def balloon():
    return [soft(lathe("body", [(0, .3), (.05, .32), (.26, .48), (.34, .72), (.28, .95), (0, 1.03)], "g_e8334a", 32)),
            cone("knot", .05, .0, .06, (0, 0, .28), "g_e8334a", verts=10),
            tube("string", [(0, 0, .27), (.06, 0, .15), (-.04, 0, .05), (0, 0, -.1)], [.008] * 4, "c_6a6a6a")]


def key():
    bpy.ops.mesh.primitive_torus_add(major_radius=.16, minor_radius=.05, location=(-.35, 0, .4), rotation=(math.pi / 2, 0, 0))
    ring = bpy.context.object
    assign(ring, GOLD)
    smooth(ring, 80)
    return [ring, cyl("shaft", .045, .7, (.08, 0, .4), GOLD, (0, math.pi / 2, 0), 12),
            box("t1", (.06, .07, .16), (.3, 0, .32), GOLD, .015), box("t2", (.06, .07, .11), (.4, 0, .34), GOLD, .015)]


def gift():
    out = [box("box", (.7, .7, .55), (0, 0, .28), "g_8a4fd0", .03),
           box("lid", (.76, .76, .14), (0, 0, .6), "g_8a4fd0", .03),
           box("rib1", (.14, .78, .7), (0, 0, .34), GOLD, .01), box("rib2", (.78, .14, .7), (0, 0, .34), GOLD, .01)]
    for s in (-1, 1):
        out.append(sph("bow", .14, (s * .13, 0, .74), GOLD, (1.2, .5, .7), 16))
    return out


def tulip():
    out = [tube("stem", [(0, 0, 0), (.04, 0, .3), (0, 0, .62)], [.025] * 3, "c_3f9b3a")]
    for i in range(3):
        a = i * math.tau / 3
        out.append(sph("petal", .14, (math.cos(a) * .07, math.sin(a) * .07, .78), "g_e8334a", (.75, .75, 1.4), 20))
    out.append(sph("leaf", .1, (.1, 0, .25), "c_3f9b3a", (.5, .3, 1.8), 12))
    return out


def football():
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=.4, location=(0, 0, .4))
    o = bpy.context.object
    o.data.materials.append(P.mat("c_fafafa"))
    o.data.materials.append(P.mat("c_222226"))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1, location=(0, 0, 0))
    ref = bpy.context.object
    ico = [v.co.normalized() for v in ref.data.vertices][:12]
    bpy.data.objects.remove(ref)
    for p in o.data.polygons:
        n = p.center.normalized()
        p.material_index = 1 if max(n.dot(c) for c in ico) > .93 else 0
    smooth(o, 80)
    return [o]


def bell():
    return [lathe("bell", [(.0, .78), (.12, .78), (.2, .62), (.24, .36), (.38, .12), (.4, .08), (0, .1)], GOLD, 32),
            sph("clapper", .07, (0, 0, .08), "c_8a6a2a", seg=12),
            sph("top", .06, (0, 0, .82), GOLD, seg=12)]


def snowflake():
    out = []
    for i in range(6):
        a = i * math.pi / 3
        arm = box("arm", (.08, .06, .5), (math.sin(a) * .25, 0, .5 + math.cos(a) * .25), "g_8fd3ff", .02)
        arm.rotation_euler = (0, a, 0)
        out.append(arm)
        for d in (.28, .4):
            for s in (-1, 1):
                b = box("br", (.05, .05, .14), (math.sin(a) * d + math.sin(a + s * .8) * .05, 0, .5 + math.cos(a) * d + math.cos(a + s * .8) * .05), "g_8fd3ff", .015)
                b.rotation_euler = (0, a + s * .8, 0)
                out.append(b)
    out.append(sph("centre", .08, (0, 0, .5), "g_bfe8ff", seg=12))
    return out


def coin():
    o = cyl("coin", .38, .1, (0, 0, .4), GOLD, (math.pi / 2, 0, 0), 40)
    m = o.modifiers.new("b", "BEVEL")
    m.width = .03
    m.segments = 3
    P.apply_mods(o)
    smooth(o, 40)
    return [o, slab("mark", star_poly(5, .17, .075, .4), .12, "g_e0ac20", .01)]


def sunflower():
    out = [tube("stem", [(0, .05, 0), (.03, .05, .35), (0, .05, .7)], [.03] * 3, "c_3f9b3a"),
           sph("leaf", .12, (.12, .05, .3), "c_3f9b3a", (1.6, .3, .6), 12),
           cyl("disc", .2, .1, (0, -.03, .82), "c_6b3f1d", (math.pi / 2, 0, 0), 24)]
    for i in range(14):
        a = i * math.tau / 14
        p = sph("petal", .16, (0, 0, .32), "g_ffcf2e", (.42, .18, 1.0), 12)   # sph moves the origin to (0, 0, 0)
        p.rotation_euler = (0, a, 0)
        p.location = (0, 0, .82)
        out.append(p)
    return out


def drop():
    return [soft(lathe("drop", [(0, .02), (.22, .1), (.3, .28), (.2, .52), (.08, .7), (0, .78)], "g_3aa6f0", 32))]


def moon():
    o = sph("moon", .45, (0, 0, .5), "g_ffd84a", (1, .45, 1), 40)
    cut = sph("cut", .4, (.26, 0, .58), "g_ffd84a", (1, 1, 1), 40)
    m = o.modifiers.new("b", "BOOLEAN")
    m.operation = "DIFFERENCE"
    m.object = cut
    P.apply_mods(o)
    bpy.data.objects.remove(cut)
    smooth(o, 50)
    return [o]


def sun():
    out = [sph("sun", .3, (0, 0, .5), "g_ffcf2e", seg=28)]
    for i in range(10):
        a = i * math.tau / 10
        r = cone("ray", .07, .0, .18, (math.sin(a) * .42, 0, .5 + math.cos(a) * .42), "g_ff9a1a", (0, a, 0), 8)
        out.append(r)
    return out


def cake():
    out = [cyl("base", .46, .32, (0, 0, .16), "c_f6c7d6", verts=36), cyl("cream", .47, .05, (0, 0, .33), "c_fff6ee", verts=36),
           cyl("top", .4, .24, (0, 0, .46), "c_f6c7d6", verts=36), cyl("cream2", .41, .05, (0, 0, .59), "c_fff6ee", verts=36),
           cyl("plate", .56, .03, (0, 0, .0), "c_eaeaf0", verts=36)]
    for i in range(3):
        x = (i - 1) * .15
        out += [cyl("candle", .025, .2, (x, 0, .7), ["c_3a8ee6", "c_7cc242", "c_ffd23f"][i], verts=8),
                lathe("flame", [(0, .8), (.03, .83), (0, .9)], "c_ffb21a", 8, loc=(x, 0, 0))]
    for i in range(8):
        a = i * math.tau / 8
        out.append(sph("berry", .05, (math.cos(a) * .3, math.sin(a) * .3, .62), RED, seg=10))
    return out


def egg():
    return [soft(lathe("egg", [(0, 0), (.22, .06), (.28, .22), (.24, .46), (.12, .62), (0, .66)], "c_f6ead8", 32))]


def lemon():
    o = sph("lemon", .3, (0, 0, .35), "g_ffe23a", (1.35, 1, .95), 28)
    return [o, cone("tip", .08, .0, .1, (.42, 0, .35), "g_ffe23a", (0, math.pi / 2, 0), 12),
            cone("tip2", .08, .0, .1, (-.42, 0, .35), "g_ffe23a", (0, -math.pi / 2, 0), 12),
            sph("leaf", .1, (-.3, 0, .55), LEAF, (1.3, .35, .5))]


def grapes():
    out = []
    rows = [(4, .62), (3, .48), (3, .34), (2, .2), (1, .07)]
    for n, z in rows:
        for i in range(n):
            x = (i - (n - 1) / 2) * .15
            out.append(sph("g", .09, (x, -.04 * (i % 2), z), "g_8a4fd0", seg=18))
            out.append(sph("g", .085, (x + .07, .1, z + .05), "g_7a3fc0", seg=14))
    out.append(cyl("stem", .02, .16, (0, .04, .76), BROWN, (0, .3, 0), 8))
    out.append(sph("leaf", .13, (.14, .04, .8), LEAF, (1.3, .3, .6)))
    return out


def cup():
    out = [lathe("cup", [(.2, 0), (.26, .4), (.27, .42), (.24, .42), (.22, .06), (0, .06), (0, 0)], "g_3a8ee6", 32),
           cyl("tea", .235, .02, (0, 0, .36), "c_9a5a2a", verts=28)]
    bpy.ops.mesh.primitive_torus_add(major_radius=.11, minor_radius=.03, location=(.3, 0, .24), rotation=(math.pi / 2, 0, 0))
    h = bpy.context.object
    assign(h, "g_3a8ee6")
    out.append(h)
    return out


def house():
    out = [box("walls", (.9, .7, .6), (0, 0, .3), "c_f6e6c8", .02),
           slab("roof", [(-.56, .58), (0, 1.0), (.56, .58)], .8, "c_d9533a", .02),
           box("door", (.2, .05, .34), (0, -.36, .17), "c_8a5a32", .02),
           box("win", (.18, .05, .16), (-.27, -.36, .38), "g_9fd8ff", .02),
           box("win2", (.18, .05, .16), (.27, -.36, .38), "g_9fd8ff", .02),
           box("chim", (.12, .12, .25), (.25, .1, .9), "c_b04a32", .01)]
    return out


def cow():
    out = [sph("body", .35, (0, 0, .55), "c_fafafa", (1.5, .85, .8), 24),
           sph("head", .2, (-.55, 0, .72), "c_fafafa", (1, .9, 1), 20),
           sph("snout", .12, (-.68, -.02, .63), "c_f6a5b8", (.9, 1.1, .7), 16)]
    out += [sph("spot", .16, (.1, -.22, .62), BLACK, (1.2, .35, .9), 14), sph("spot2", .12, (.35, -.2, .5), BLACK, (1, .35, 1), 12),
            sph("spot3", .14, (-.1, .2, .7), BLACK, (1.2, .5, .8), 12)]
    out += [sph("e1", .035, (-.66, -.1, .8), BLACK, seg=10), sph("e2", .035, (-.66, .1, .8), BLACK, seg=10)]
    for s in (-1, 1):
        out.append(cone("horn", .03, .0, .12, (-.52, s * .12, .92), "c_e8dcc0", (s * .4, 0, 0), 8))
        out.append(sph("ear", .06, (-.5, s * .2, .82), "c_fafafa", (1, 1.4, .5), 10))
    for x in (-.3, .3):
        for y in (-.15, .15):
            out.append(cyl("leg", .07, .35, (x, y, .17), "c_fafafa", verts=10))
            out.append(cyl("hoof", .075, .06, (x, y, .03), BLACK, verts=10))
    out.append(tube("tail", [(.5, 0, .65), (.6, 0, .5), (.62, 0, .35)], [.02] * 3, "c_fafafa"))
    return out


def pig():
    out = [sph("body", .35, (0, 0, .45), "c_f6a5b8", (1.35, .95, .9), 24),
           sph("head", .24, (-.42, 0, .55), "c_f6a5b8", seg=20),
           cyl("snout", .1, .1, (-.64, 0, .52), "c_ee8aa2", (0, math.pi / 2, 0), 16),
           sph("n1", .02, (-.69, -.035, .53), "c_b0506a", seg=6), sph("n2", .02, (-.69, .035, .53), "c_b0506a", seg=6),
           sph("e1", .03, (-.6, -.1, .64), BLACK, seg=10), sph("e2", .03, (-.6, .1, .64), BLACK, seg=10)]
    for s in (-1, 1):
        out.append(cone("ear", .08, .0, .12, (-.38, s * .14, .78), "c_ee8aa2", (s * .3, -.4, 0), 4))
    for x in (-.25, .25):
        for y in (-.15, .15):
            out.append(cyl("leg", .07, .2, (x, y, .1), "c_f6a5b8", verts=10))
    out.append(tube("tail", [(.47, 0, .5), (.55, .05, .55), (.55, -.04, .6), (.6, 0, .62)], [.018] * 4, "c_f6a5b8"))
    return out


def mouse():
    out = [sph("body", .28, (0, 0, .28), "c_b8b8c0", (1.35, .9, .9), 24),
           sph("head", .16, (-.36, 0, .32), "c_b8b8c0", (1.2, 1, 1), 18),
           sph("nose", .035, (-.54, 0, .32), "c_f07a9a", seg=10),
           sph("e1", .025, (-.44, -.08, .38), BLACK, seg=8), sph("e2", .025, (-.44, .08, .38), BLACK, seg=8)]
    for s in (-1, 1):
        out.append(cyl("ear", .12, .03, (-.3, s * .13, .5), "c_b8b8c0", (math.pi / 2, 0, s * .3), 20))
        out.append(cyl("earin", .085, .035, (-.31, s * .12, .5), "c_f6a5b8", (math.pi / 2, 0, s * .3), 16))
    out.append(tube("tail", [(.36, 0, .2), (.55, 0, .12), (.7, 0, .25), (.75, 0, .4)], [.02, .016, .012, .008], "c_f0a0b0"))
    return out


ICONS = [apple, pear, orange, banana, cherries, strawberry, carrot, cupcake, cookie, fish, car, bus, star, heart,
         kite, rocket, candle, balloon, key, gift, tulip, football, bell, snowflake, coin, sunflower, drop,
         moon, sun, cake, egg, lemon, grapes, cup, house, cow, pig, mouse]

if __name__ == "__main__":
    only = sys.argv[sys.argv.index("--") + 2:] if "--" in sys.argv else []
    for f in ICONS:
        if only and f.__name__ not in only:
            continue
        reset()
        o = join(f(), f.__name__)
        m = o.modifiers.new("d", "SUBSURF")   # simple subdivision: more vertices for the baked shading, same shape
        m.subdivision_type = "SIMPLE"
        m.levels = 1
        P.apply_mods(o)
        bake_ao(o, samples=16, dist=.35)
        export(o, f.__name__)
    print("DONE")
