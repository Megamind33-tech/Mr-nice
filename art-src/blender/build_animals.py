# Little Genius - Blender-modelled animal friends for the town square.
# Run: blender -b --factory-startup --python art-src/blender/build_animals.py -- godot/art
# Each animal faces Blender -Y (= +Z in Godot), stands on z = 0 and is roughly child-height
# relative to the player avatar. Separate leg/wing/tail parts are named so the game can
# animate them: parts are exported as child nodes "body", "legs_a", "legs_b", "wing_l", "wing_r", "tail".
import bpy, math, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from build_props import reset, blob, cube, lathe, assign, smooth, join, bake_ao, apply_mods, OUT
from mathutils import Vector


def sph(name, r, loc, material, scale=(1, 1, 1), seg=20):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=max(6, seg // 2))
    o = bpy.context.object
    o.name = name
    o.scale = scale
    bpy.ops.object.transform_apply(scale=True)
    assign(o, material)
    smooth(o, 80)
    return o


def cone(name, r1, r2, depth, loc, material, rot=(0, 0, 0), verts=16):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    assign(o, material)
    smooth(o, 60)
    return o


def cyl(name, r, depth, loc, material, rot=(0, 0, 0), verts=12):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=depth, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    assign(o, material)
    smooth(o, 60)
    return o


def eyes(x, y, z, r=0.055):
    out = []
    for s in (-1, 1):
        out.append(sph("eye%d" % s, r, (s * x, y, z), "eye", seg=12))
        out.append(sph("glint%d" % s, r * 0.32, (s * x + r * 0.25, y - r * 0.8, z + r * 0.35), "white", seg=8))
    return out


def export_parts(groups, fname):
    """groups: dict node_name -> list of objects. Each group is joined into one mesh object,
    all are parented under an empty, AO is baked on the joined whole, then exported."""
    joined = {}
    for k, objs in groups.items():
        o = join(objs, k)
        # pivots: legs swing from the hip, wings flap from the body, tails wag from the root
        xs = [v.co.x for v in o.data.vertices]
        ys = [v.co.y for v in o.data.vertices]
        zs = [v.co.z for v in o.data.vertices]
        mw = o.matrix_world
        cx, cy, cz = (min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2, (min(zs) + max(zs)) / 2
        piv = {"legs_a": (cx, cy, max(zs)), "legs_b": (cx, cy, max(zs)), "wing_l": (max(xs), cy, cz),
               "wing_r": (min(xs), cy, cz), "tail": (cx, min(ys), min(zs))}.get(k, (0, 0, 0))
        bpy.context.scene.cursor.location = mw @ Vector(piv)
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
        joined[k] = o
    # bake AO with everything visible together
    allo = list(joined.values())
    for o in allo:
        bake_ao(o, samples=16, dist=0.4)
    bpy.ops.object.select_all(action="DESELECT")
    for o in allo:
        o.select_set(True)
    path = os.path.join(OUT, fname + ".glb")
    kw = dict(filepath=path, use_selection=True, export_format="GLB", export_yup=True,
              export_normals=True, export_materials="EXPORT", export_apply=True)
    try:
        bpy.ops.export_scene.gltf(**kw, export_vertex_color="ACTIVE")
    except TypeError:
        bpy.ops.export_scene.gltf(**kw, export_colors=True)
    print("EXPORTED", path, sum(len(o.data.polygons) for o in allo), "faces")


def legs(xs, ys, h, r, material, foot=None):
    a, b = [], []
    for i, (x, y) in enumerate([(x, y) for y in ys for x in xs]):
        leg = cyl("leg%d" % i, r, h, (x, y, h / 2), material)
        parts = [leg]
        if foot:
            parts.append(sph("foot%d" % i, r * 1.25, (x, y - r * 0.4, r * 0.8), foot, (1, 1.4, 0.7), 12))
        # diagonal pairs swing together for a trot
        (a if (i in (0, 3)) else b).extend(parts)
    return a, b


def dog():
    reset()
    body = [sph("torso", .3, (0, 0, .5), "fur_tan", (1, 1.45, .95)),
            sph("chest", .2, (0, -.3, .52), "fur_cream", (1.1, .8, 1.0)),
            sph("head", .25, (0, -.5, .85), "fur_tan", (1, .95, .95)),
            sph("muzzle", .13, (0, -.7, .79), "fur_cream", (1, 1.1, .8)),
            sph("nose", .05, (0, -.82, .84), "eye", seg=12)]
    body += eyes(.1, -.69, .93, .045)
    for s in (-1, 1):  # floppy ears
        body.append(sph("ear%d" % s, .11, (s * .22, -.45, .82), "fur_brown", (.45, .8, 1.5)))
    body.append(sph("spot", .12, (.12, .1, .74), "fur_brown", (1, 1.4, .4)))
    la, lb = legs((-.15, .15), (-.25, .28), .36, .07, "fur_tan", "fur_cream")
    tail = [cone("tail", .06, .02, .35, (0, .5, .72), "fur_tan", (math.radians(-50), 0, 0))]
    export_parts({"body": body, "legs_a": la, "legs_b": lb, "tail": tail}, "dog")


def cat():
    reset()
    body = [sph("torso", .25, (0, 0, .42), "fur_ginger", (1, 1.5, .95)),
            sph("belly", .18, (0, -.15, .38), "fur_cream", (1, 1.2, .8)),
            sph("head", .24, (0, -.42, .75), "fur_ginger"),
            sph("cheeks", .14, (0, -.58, .69), "fur_cream", (1.3, .8, .75)),
            sph("nose", .03, (0, -.66, .74), "pink", seg=10)]
    body += eyes(.09, -.61, .8, .045)
    for s in (-1, 1):
        body.append(cone("ear%d" % s, .09, .0, .18, (s * .14, -.42, .98), "fur_ginger", (0, s * .25, 0), 4))
        for k in (-1, 1):  # whiskers
            body.append(cyl("wh%d%d" % (s, k), .006, .22, (s * .14, -.64, .71 + k * .025), "white", (0, math.pi / 2, s * k * .15), 4))
    for k in range(3):  # stripes
        body.append(sph("stripe%d" % k, .1, (0, -.05 + k * .14, .64), "fur_brown", (2.0, .35, .25)))
    la, lb = legs((-.12, .12), (-.22, .24), .3, .06, "fur_ginger", "fur_cream")
    tail = [cyl("tail", .045, .55, (0, .48, .62), "fur_ginger", (math.radians(-35), 0, 0)),
            sph("tailtip", .05, (0, .62, .84), "fur_brown", seg=10)]
    export_parts({"body": body, "legs_a": la, "legs_b": lb, "tail": tail}, "cat")


def rabbit():
    reset()
    body = [sph("torso", .26, (0, .05, .35), "fur_grey", (1, 1.2, 1.05)),
            sph("head", .21, (0, -.25, .62), "fur_grey"),
            sph("muzzle", .1, (0, -.42, .57), "fur_cream", (1.2, .8, .8)),
            sph("nose", .03, (0, -.5, .62), "pink", seg=10),
            sph("tail", .09, (0, .34, .38), "fur_cream", seg=12)]
    body += eyes(.09, -.39, .68, .04)
    ears = []
    for s in (-1, 1):
        ears.append(sph("ear%d" % s, .07, (s * .08, -.2, .98), "fur_grey", (1, .55, 4.0)))
        ears.append(sph("inner%d" % s, .045, (s * .08, -.235, .98), "pink", (1, .4, 3.4)))
    la = [sph("hind%d" % s, .12, (s * .17, .12, .1), "fur_grey", (.8, 1.8, .7)) for s in (-1, 1)]
    lb = [sph("front%d" % s, .06, (s * .1, -.18, .08), "fur_cream", (1, 1.6, .8)) for s in (-1, 1)]
    export_parts({"body": body, "legs_a": la, "legs_b": lb, "tail": ears}, "rabbit")


def duck():
    reset()
    body = [sph("torso", .26, (0, .02, .3), "feather_yellow", (1, 1.35, .85)),
            sph("tailf", .1, (0, .34, .42), "feather_yellow", (1, 1.2, .8)),
            sph("head", .18, (0, -.25, .62), "feather_yellow"),
            sph("beak", .1, (0, -.42, .58), "orange_beak", (1.1, 1.3, .45))]
    body += eyes(.08, -.37, .67, .035)
    wl = [sph("wing_l", .14, (-.24, .05, .34), "feather_yellow", (.35, 1.3, .7))]
    wr = [sph("wing_r", .14, (.24, .05, .34), "feather_yellow", (.35, 1.3, .7))]
    la = [sph("foot_l", .07, (-.1, -.05, .03), "orange_beak", (1, 1.5, .35))]
    lb = [sph("foot_r", .07, (.1, -.05, .03), "orange_beak", (1, 1.5, .35))]
    export_parts({"body": body, "wing_l": wl, "wing_r": wr, "legs_a": la, "legs_b": lb}, "duck")


def chicken():
    reset()
    body = [sph("torso", .25, (0, .05, .42), "feather_white", (1, 1.25, 1.0)),
            sph("tailf", .12, (0, .32, .6), "feather_white", (.6, 1.0, 1.4)),
            sph("head", .15, (0, -.2, .75), "feather_white"),
            cone("beak", .05, 0, .1, (0, -.36, .74), "orange_beak", (math.radians(90), 0, 0), 8),
            sph("wattle", .035, (0, -.32, .66), "red", (1, 1, 1.5), 10)]
    for k in range(3):
        body.append(sph("comb%d" % k, .04, (0, -.24 + k * .06, .9 - abs(k - 1) * .02), "red", seg=10))
    body += eyes(.08, -.3, .79, .03)
    wl = [sph("wing_l", .13, (-.24, .05, .45), "feather_white", (.3, 1.2, .8))]
    wr = [sph("wing_r", .13, (.24, .05, .45), "feather_white", (.3, 1.2, .8))]
    la = [cyl("leg_l", .02, .2, (-.08, 0, .12), "orange_beak"), sph("fl", .05, (-.08, -.03, .02), "orange_beak", (1, 1.6, .3), 10)]
    lb = [cyl("leg_r", .02, .2, (.08, 0, .12), "orange_beak"), sph("fr", .05, (.08, -.03, .02), "orange_beak", (1, 1.6, .3), 10)]
    export_parts({"body": body, "wing_l": wl, "wing_r": wr, "legs_a": la, "legs_b": lb}, "chicken")


def frog():
    reset()
    body = [sph("torso", .25, (0, 0, .2), "frog_green", (1.1, 1.1, .7)),
            sph("belly", .19, (0, -.1, .17), "fur_cream", (1.1, 1.0, .55)),
            sph("mouth", .17, (0, -.18, .22), "frog_green", (1.2, .8, .55))]
    for s in (-1, 1):
        body.append(sph("bump%d" % s, .1, (s * .12, -.12, .36), "frog_green"))
    body += eyes(.12, -.2, .4, .055)
    la = [sph("hl%d" % s, .1, (s * .22, .12, .07), "frog_green", (1.2, 1.6, .5)) for s in (-1, 1)]
    lb = [sph("fl%d" % s, .06, (s * .16, -.2, .04), "frog_green", (1.2, 1.4, .5)) for s in (-1, 1)]
    export_parts({"body": body, "legs_a": la, "legs_b": lb}, "frog")


def butterfly():
    reset()
    body = [cyl("thorax", .025, .25, (0, 0, 0), "eye", (math.pi / 2, 0, 0), 8),
            sph("head", .035, (0, -.14, 0), "eye", seg=10)]
    for s in (-1, 1):
        body.append(cyl("ant%d" % s, .004, .12, (s * .03, -.2, .05), "eye", (math.radians(-50), s * .4, 0), 4))
    wl = [sph("wl1", .14, (-.14, -.04, 0), "wing_orange", (1, .9, .05)), sph("wl2", .09, (-.1, .1, 0), "wing_orange", (1, .9, .05)),
          sph("dotl", .04, (-.16, -.06, .01), "white", (1, 1, .1), 10)]
    wr = [sph("wr1", .14, (.14, -.04, 0), "wing_orange", (1, .9, .05)), sph("wr2", .09, (.1, .1, 0), "wing_orange", (1, .9, .05)),
          sph("dotr", .04, (.16, -.06, .01), "white", (1, 1, .1), 10)]
    export_parts({"body": body, "wing_l": wl, "wing_r": wr}, "butterfly")


def bee():
    reset()
    body = [sph("torso", .1, (0, 0, 0), "feather_yellow", (1, 1.4, 1)),
            sph("head", .07, (0, -.15, .02), "eye", seg=12)]
    for k in range(2):
        body.append(sph("stripe%d" % k, .1, (0, -.03 + k * .08, 0), "eye", (1.02, .18, 1.02)))
    body.append(cone("sting", .03, 0, .06, (0, .16, 0), "eye", (math.radians(-90), 0, 0), 6))
    wl = [sph("wl", .08, (-.08, .02, .1), "wing", (1, .6, .08), 10)]
    wr = [sph("wr", .08, (.08, .02, .1), "wing", (1, .6, .08), 10)]
    export_parts({"body": body, "wing_l": wl, "wing_r": wr}, "bee")


def bird():
    reset()
    body = [sph("torso", .14, (0, 0, 0), "feather_blue", (1, 1.4, .9)),
            sph("breast", .1, (0, -.08, -.03), "feather_white", (1, 1, .8)),
            sph("head", .1, (0, -.16, .08), "feather_blue"),
            cone("beak", .03, 0, .07, (0, -.27, .07), "orange_beak", (math.radians(90), 0, 0), 6),
            sph("tail", .07, (0, .2, .04), "feather_blue", (.8, 1.6, .2))]
    body += eyes(.05, -.23, .11, .02)
    wl = [sph("wl", .12, (-.15, 0, .03), "feather_blue", (1.3, .9, .15))]
    wr = [sph("wr", .12, (.15, 0, .03), "feather_blue", (1.3, .9, .15))]
    export_parts({"body": body, "wing_l": wl, "wing_r": wr}, "bird")


def ladybird():
    reset()
    body = [sph("head", .05, (0, -.08, 0), "eye", seg=12)]
    wl = [sph("shell_l", .1, (-.035, .03, .02), "red", (.55, 1, .7)), sph("dl1", .022, (-.06, .0, .08), "eye", seg=8), sph("dl2", .02, (-.05, .07, .07), "eye", seg=8)]
    wr = [sph("shell_r", .1, (.035, .03, .02), "red", (.55, 1, .7)), sph("dr1", .022, (.06, .0, .08), "eye", seg=8), sph("dr2", .02, (.05, .07, .07), "eye", seg=8)]
    export_parts({"body": body, "wing_l": wl, "wing_r": wr}, "ladybird")


def bear():
    reset()
    body = [sph("torso", .34, (0, 0, .55), "fur_brown", (1.1, 1.3, 1.0)),
            sph("belly", .22, (0, -.25, .5), "fur_tan", (1.1, .8, 1.0)),
            sph("head", .28, (0, -.45, .92), "fur_brown"),
            sph("muzzle", .13, (0, -.68, .86), "fur_tan", (1.1, 1, .8)),
            sph("nose", .05, (0, -.8, .9), "eye", seg=12)]
    body += eyes(.11, -.68, 1.0, .045)
    for s in (-1, 1):
        body.append(sph("ear%d" % s, .09, (s * .2, -.42, 1.17), "fur_brown", (1, .6, 1)))
        body.append(sph("earin%d" % s, .05, (s * .2, -.47, 1.17), "fur_tan", (1, .5, 1), seg=10))
    la, lb = legs((-.17, .17), (-.24, .26), .36, .1, "fur_brown", "fur_brown")
    tail = [sph("tail", .07, (0, .45, .6), "fur_brown", seg=10)]
    export_parts({"body": body, "legs_a": la, "legs_b": lb, "tail": tail}, "bear")


def fox():
    reset()
    body = [sph("torso", .25, (0, 0, .45), "fur_ginger", (1, 1.5, .95)),
            sph("chest", .16, (0, -.3, .47), "fur_cream", (1.1, .8, 1.0)),
            sph("head", .23, (0, -.45, .78), "fur_ginger"),
            cone("snout", .12, .03, .26, (0, -.66, .73), "fur_cream", (math.radians(90), 0, 0)),
            sph("nose", .035, (0, -.79, .73), "eye", seg=10)]
    body += eyes(.09, -.6, .85, .042)
    for s in (-1, 1):
        body.append(cone("ear%d" % s, .1, .0, .22, (s * .13, -.42, 1.02), "fur_ginger", (0, s * .2, 0), 4))
    la, lb = legs((-.12, .12), (-.22, .24), .32, .06, "fur_brown", "fur_brown")
    tail = [sph("tail", .13, (0, .5, .55), "fur_ginger", (.9, 2.2, .9)),
            sph("tailtip", .09, (0, .78, .62), "fur_cream", (1, 1.2, 1), seg=12)]
    export_parts({"body": body, "legs_a": la, "legs_b": lb, "tail": tail}, "fox")


if __name__ == "__main__":
    for f in (dog, cat, rabbit, duck, chicken, frog, butterfly, bee, bird, ladybird, bear, fox):
        f()
    print("DONE")
