"""Model and light the 25 room emblems: small objects of crystal, chrome and neon on a disc of dark glass.

Every emblem starts from the line drawing the chapter header has always used (the same 332 x 212 box and, where it
still makes sense, the same path data) and gives it a body. One camera, one key light from the upper left and one
night horizon are shared by all of them: that is what makes them a collection. Nothing is painted by hand.

Run it through scripts/emblems/build_emblems.mjs, which passes the room palettes and develops the frames:
    blender -b --factory-startup -P scripts/emblems/model_emblems.py -- job.json
"""
import json
import math
import random
import re
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

JOB = json.load(open(sys.argv[sys.argv.index('--') + 1], encoding='utf-8'))
TAU = math.tau
FLOOR = 192  # the drawing's y that rests on the glass
WHITE = (1.0, 1.0, 1.0)
CHROME = (0.84, 0.88, 0.95)
GOLD = (1.0, 0.66, 0.24)


# ── Colour and drawing helpers ───────────────────────────────────────────────
def linear(color):
    """Hex to scene-linear RGB."""
    def channel(value):
        return value / 12.92 if value <= 0.04045 else ((value + 0.055) / 1.055) ** 2.4
    return tuple(channel(int(color[i:i + 2], 16) / 255) for i in (1, 3, 5))


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def vivid(color, amount=1.45):
    """The palettes are made for thin lines and text; a lit tube needs the same hue with more colour in it."""
    grey = color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722
    strong = tuple(max(0.0, grey + (channel - grey) * amount) for channel in color)
    peak = max(strong) or 1
    return tuple(channel / peak for channel in strong)


def at(x, y, depth=0.0):
    """Drawing coordinates to scene coordinates: x to the right, z up, negative depth towards the viewer."""
    return Vector(((x - 166) / 100, depth, (FLOOR - y) / 100))


def path(data, steps=28):
    """Sample the SVG path subset the drawings use. Returns one list of (x, y) per sub-path."""
    tokens = re.findall(r'[MmLlHhVvCcSsZz]|-?\d*\.?\d+', data)
    shapes, current, pos, start, control, i, command = [], [], (0, 0), (0, 0), None, 0, 'M'

    def take(count):
        nonlocal i
        values = [float(tokens[i + k]) for k in range(count)]
        i += count
        return values

    while i < len(tokens):
        if tokens[i].isalpha():
            command = tokens[i]
            i += 1
        relative = command.islower()
        kind = command.upper()
        ox, oy = pos if relative else (0, 0)
        if kind == 'M':
            x, y = take(2)
            if current:
                shapes.append(current)
            pos = start = (ox + x, oy + y)
            current, control = [pos], None
            command = 'l' if relative else 'L'
        elif kind == 'L':
            x, y = take(2)
            pos = (ox + x, oy + y)
            current.append(pos)
            control = None
        elif kind in 'HV':
            value = take(1)[0]
            pos = (ox + value, pos[1]) if kind == 'H' else (pos[0], oy + value)
            current.append(pos)
            control = None
        elif kind in 'CS':
            values = take(6 if kind == 'C' else 4)
            points = [(ox + values[k], oy + values[k + 1]) for k in range(0, len(values), 2)]
            if kind == 'S':
                points.insert(0, (2 * pos[0] - control[0], 2 * pos[1] - control[1]) if control else pos)
            p0, (p1, p2, p3) = pos, points
            for k in range(1, steps + 1):
                t = k / steps
                u = 1 - t
                current.append(tuple(u ** 3 * p0[a] + 3 * u * u * t * p1[a] + 3 * u * t * t * p2[a] + t ** 3 * p3[a] for a in (0, 1)))
            pos, control = p3, p2
        else:
            pos = start
            shapes.append(current)
            current = []
    if current:
        shapes.append(current)
    return shapes


def fillet(points, radius, closed=False, steps=7):
    """Round the corners of a polyline so a tube can follow it without pinching."""
    points = [Vector(p) for p in points]
    result, count = [], len(points)
    for index, corner in enumerate(points):
        if not closed and index in (0, count - 1):
            result.append(corner)
            continue
        before, after = points[index - 1] - corner, points[(index + 1) % count] - corner
        reach = min(radius, before.length * 0.48, after.length * 0.48)
        a, b = corner + before.normalized() * reach, corner + after.normalized() * reach
        for step in range(steps + 1):
            t = step / steps
            result.append(a * (1 - t) ** 2 + corner * 2 * t * (1 - t) + b * t * t)
    return result


def rounded_rect(x0, y0, x1, y1, radius, depth=0.0):
    corners = [at(x0, y0, depth), at(x1, y0, depth), at(x1, y1, depth), at(x0, y1, depth)]
    return fillet(corners, radius / 100, closed=True, steps=10)


def circle(radius, count=128, center=(0, 0, 0), matrix=None):
    matrix = matrix or Matrix()
    return [Vector(center) + matrix @ Vector((radius * math.cos(TAU * k / count), radius * math.sin(TAU * k / count), 0)) for k in range(count)]


def arc(radius, start, end, center, depth=0.0, count=64):
    """Arc facing the viewer, in degrees, counter-clockwise from the right."""
    angles = [math.radians(start + (end - start) * k / count) for k in range(count + 1)]
    return [Vector(center) + Vector((radius * math.cos(a), depth, radius * math.sin(a))) for a in angles]


# ── Materials ────────────────────────────────────────────────────────────────
def material(name):
    result = bpy.data.materials.new(name)
    result.use_nodes = True
    tree = result.node_tree
    tree.nodes.clear()
    return result, tree, tree.nodes.new('ShaderNodeOutputMaterial')


def crystal(tint, clarity=0.55, edge=1.5, core=0.0, rough=0.03, dispersion=0.5, flat=False):
    """Cut glass that gathers light at its edges, like edge-lit acrylic.

    flat=True is for slabs facing the viewer: the glow sits on the bevels. Otherwise it follows the silhouette.
    """
    result, tree, out = material('crystal')
    nodes, link = tree.nodes, tree.links.new
    body = nodes.new('ShaderNodeBsdfPrincipled')
    body.inputs['Base Color'].default_value = (*mix(tint, WHITE, clarity), 1)
    body.inputs['Roughness'].default_value = rough
    body.inputs['IOR'].default_value = 1.5
    body.inputs['Transmission Weight'].default_value = 1
    body.inputs['Transmission Dispersion Scale'].default_value = dispersion
    body.inputs['Emission Color'].default_value = (*mix(tint, WHITE, 0.06), 1)
    if flat:
        normal = nodes.new('ShaderNodeTexCoord')
        split = nodes.new('ShaderNodeSeparateXYZ')
        link(normal.outputs['Normal'], split.inputs[0])
        facing = nodes.new('ShaderNodeMath')
        facing.operation = 'ABSOLUTE'
        link(split.outputs['Y'], facing.inputs[0])
        mask = nodes.new('ShaderNodeMath')
        mask.operation = 'SUBTRACT'
        mask.inputs[0].default_value = 1
        link(facing.outputs[0], mask.inputs[1])
    else:
        mask = nodes.new('ShaderNodeLayerWeight')
        mask.inputs['Blend'].default_value = 0.28
    shape = nodes.new('ShaderNodeMath')
    shape.operation = 'POWER'
    shape.inputs[1].default_value = 1.4 if flat else 1.8
    link(mask.outputs['Facing'] if not flat else mask.outputs[0], shape.inputs[0])
    strength = nodes.new('ShaderNodeMath')
    strength.operation = 'MULTIPLY_ADD'
    strength.inputs[1].default_value = edge
    strength.inputs[2].default_value = core
    link(shape.outputs[0], strength.inputs[0])
    link(strength.outputs[0], body.inputs['Emission Strength'])
    # Glass should tint the light that reaches the disc, not cast a solid black shadow on it.
    ray = nodes.new('ShaderNodeLightPath')
    veil = nodes.new('ShaderNodeBsdfTransparent')
    veil.inputs['Color'].default_value = (*mix(tint, WHITE, 0.5), 1)
    blend = nodes.new('ShaderNodeMixShader')
    link(ray.outputs['Is Shadow Ray'], blend.inputs['Fac'])
    link(body.outputs[0], blend.inputs[1])
    link(veil.outputs[0], blend.inputs[2])
    link(blend.outputs[0], out.inputs['Surface'])
    return result


def metal(color=CHROME, rough=0.09):
    result, tree, out = material('metal')
    body = tree.nodes.new('ShaderNodeBsdfPrincipled')
    body.inputs['Base Color'].default_value = (*color, 1)
    body.inputs['Metallic'].default_value = 1
    body.inputs['Roughness'].default_value = rough
    tree.links.new(body.outputs[0], out.inputs['Surface'])
    return result


def neon(color, power=2.0, heart=0.34):
    """A lit tube: full colour at its sides, a paler thread along its middle. It keeps its hue at 48 pixels and on paper.

    power is relative: 2 is an ordinary tube, 4 a lamp. The screen clips beyond that, so the extra goes to the halo.
    """
    result, tree, out = material('neon')
    nodes, link = tree.nodes, tree.links.new
    side = nodes.new('ShaderNodeLayerWeight')
    side.inputs['Blend'].default_value = 0.5
    ramp = nodes.new('ShaderNodeValToRGB')
    strong = vivid(color)
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = 0.02, (*mix(strong, WHITE, heart), 1)
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = 0.20, (*strong, 1)
    light = nodes.new('ShaderNodeEmission')
    light.inputs['Strength'].default_value = 0.55 + power * 0.26
    link(side.outputs['Facing'], ramp.inputs[0])
    link(ramp.outputs[0], light.inputs['Color'])
    link(light.outputs[0], out.inputs['Surface'])
    return result


def dark_glass():
    result, tree, out = material('dark glass')
    body = tree.nodes.new('ShaderNodeBsdfPrincipled')
    body.inputs['Base Color'].default_value = (0.0035, 0.005, 0.011, 1)
    body.inputs['Roughness'].default_value = 0.055
    body.inputs['IOR'].default_value = 1.75
    body.inputs['Coat Weight'].default_value = 1
    body.inputs['Coat Roughness'].default_value = 0.02
    tree.links.new(body.outputs[0], out.inputs['Surface'])
    return result


def dust(color, power):
    """Glowing sand: grains of slightly different brightness."""
    result, tree, out = material('dust')
    nodes, link = tree.nodes, tree.links.new
    grain = nodes.new('ShaderNodeTexNoise')
    grain.inputs['Scale'].default_value = 34
    grain.inputs['Detail'].default_value = 3
    ramp = nodes.new('ShaderNodeMapRange')
    ramp.inputs['From Min'].default_value = 0.36
    ramp.inputs['From Max'].default_value = 0.66
    ramp.inputs['To Min'].default_value = power * 0.22
    ramp.inputs['To Max'].default_value = power
    light = nodes.new('ShaderNodeEmission')
    light.inputs['Color'].default_value = (*mix(color, WHITE, 0.10), 1)
    link(grain.outputs[0], ramp.inputs['Value'])
    link(ramp.outputs[0], light.inputs['Strength'])
    link(light.outputs[0], out.inputs['Surface'])
    return result


def heat_ramp(center, stops, power):
    """Neon whose colour follows the distance to a point: stops are (distance, colour)."""
    result, tree, out = material('heat')
    nodes, link = tree.nodes, tree.links.new
    place = nodes.new('ShaderNodeNewGeometry')
    gap = nodes.new('ShaderNodeVectorMath')
    gap.operation = 'DISTANCE'
    gap.inputs[1].default_value = center
    link(place.outputs['Position'], gap.inputs[0])
    far = stops[-1][0]
    ramp = nodes.new('ShaderNodeValToRGB')
    while len(ramp.color_ramp.elements) < len(stops):
        ramp.color_ramp.elements.new(0.5)
    for element, (distance, color) in zip(ramp.color_ramp.elements, stops):
        element.position = distance / far
        element.color = (*color, 1)
    scale = nodes.new('ShaderNodeMath')
    scale.operation = 'DIVIDE'
    scale.inputs[1].default_value = far
    link(gap.outputs['Value'], scale.inputs[0])
    link(scale.outputs[0], ramp.inputs[0])
    light = nodes.new('ShaderNodeEmission')
    light.inputs['Strength'].default_value = power
    link(ramp.outputs[0], light.inputs['Color'])
    link(light.outputs[0], out.inputs['Surface'])
    return result


# ── Solids ───────────────────────────────────────────────────────────────────
GROUP = None


def add(name, data, surface):
    solid = bpy.data.objects.new(name, data)
    data.materials.append(surface)
    bpy.context.scene.collection.objects.link(solid)
    solid.parent = GROUP
    return solid


def group(turn=0.0, lean=0.0, pivot=(0, 0, 0)):
    """Everything added afterwards turns together around the vertical axis (degrees)."""
    global GROUP
    GROUP = bpy.data.objects.new('group', None)
    bpy.context.scene.collection.objects.link(GROUP)
    center = Matrix.Translation(Vector(pivot))
    GROUP.matrix_world = center @ Matrix.Rotation(math.radians(turn), 4, 'Z') @ Matrix.Rotation(math.radians(lean), 4, 'X') @ center.inverted()
    bpy.context.view_layer.update()


def tube(points, radius, surface, closed=False, caps=True, taper=None):
    curve = bpy.data.curves.new('tube', 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = radius
    curve.bevel_resolution = 9
    curve.use_fill_caps = True
    line = curve.splines.new('POLY')
    line.points.add(len(points) - 1)
    last = len(points) - 1
    for index, (point, place) in enumerate(zip(line.points, points)):
        point.co = (*place, 1)
        point.radius = taper(index / last) if taper else 1
    line.use_cyclic_u = closed
    add('tube', curve, surface)
    if caps and not closed:
        for end, t in ((points[0], 0), (points[-1], 1)):
            ball(end, radius * (taper(t) if taper else 1), surface)


def mesh(name, vertices, faces, surface, smooth=True, angle=32):
    data = bpy.data.meshes.new(name)
    data.from_pydata([tuple(v) for v in vertices], [], faces)
    shape = bmesh.new()
    shape.from_mesh(data)
    bmesh.ops.remove_doubles(shape, verts=shape.verts, dist=1e-5)
    bmesh.ops.recalc_face_normals(shape, faces=shape.faces)
    shape.to_mesh(data)
    shape.free()
    for face in data.polygons:
        face.use_smooth = smooth
    if smooth:
        data.set_sharp_from_angle(angle=math.radians(angle))
    return add(name, data, surface)


def slab(points, depth, bevel, surface, y=0.0, holes=()):
    """Extrude an outline that faces the viewer, with rounded edges. Points are scene vectors; their depth is ignored."""
    curve = bpy.data.curves.new('slab', 'CURVE')
    curve.dimensions = '2D'
    curve.fill_mode = 'BOTH'
    curve.extrude = max(0.0, depth / 2 - bevel)
    curve.bevel_depth = bevel
    curve.bevel_resolution = 4
    curve.offset = -bevel
    for outline in (points, *holes):
        line = curve.splines.new('POLY')
        line.points.add(len(outline) - 1)
        for point, place in zip(line.points, outline):
            point.co = (place[0], place[2], 0, 1)
        line.use_cyclic_u = True
    draft = bpy.data.objects.new('draft', curve)
    bpy.context.scene.collection.objects.link(draft)
    bpy.context.view_layer.update()
    source = bpy.data.meshes.new_from_object(draft.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(draft)
    vertices = [(v.co.x, y - v.co.z, v.co.y) for v in source.vertices]
    faces = [tuple(face.vertices) for face in source.polygons]
    return mesh('slab', vertices, faces, surface)


def lathe(profile, surface, closed=False, steps=144, center=(0, 0, 0), matrix=None, angle=32):
    """Turn a profile of (radius, height) around the vertical axis. closed joins the last point to the first."""
    matrix = matrix or Matrix()
    vertices, faces, rows = [], [], len(profile)
    for step in range(steps):
        a = TAU * step / steps
        vertices += [Vector(center) + matrix @ Vector((r * math.cos(a), r * math.sin(a), z)) for r, z in profile]
    for step in range(steps):
        here, there = step * rows, (step + 1) % steps * rows
        for row in range(rows if closed else rows - 1):
            up = (row + 1) % rows
            faces.append((here + row, there + row, there + up, here + up))
    return mesh('lathe', vertices, faces, surface, angle=angle)


def puck(radius, low, high, round_, surface, center=(0, 0, 0), matrix=None):
    """A solid disc with rounded rims."""
    profile = [(0, low)]
    for cz, start in ((low + round_, -90), (high - round_, 0)):
        for k in range(9):
            a = math.radians(start + 90 * k / 8)
            profile.append((radius - round_ + round_ * math.cos(a), cz + round_ * math.sin(a)))
    profile.append((0, high))
    return lathe(profile, surface, center=center, matrix=matrix)


def ball(center, radius, surface, facets=0):
    shape = bmesh.new()
    if facets:
        bmesh.ops.create_icosphere(shape, subdivisions=facets, radius=radius)
    else:
        bmesh.ops.create_uvsphere(shape, u_segments=48, v_segments=24, radius=radius)
    data = bpy.data.meshes.new('ball')
    shape.to_mesh(data)
    shape.free()
    for face in data.polygons:
        face.use_smooth = not facets
    solid = add('ball', data, surface)
    solid.location = center
    return solid


def gem(center, radius, surface, height=1.35, sides=6, turn=0.0):
    """A cut stone: two pyramids with a narrow girdle."""
    girdle = 0.16 * radius
    ring = [(radius * math.cos(TAU * k / sides + turn), radius * math.sin(TAU * k / sides + turn)) for k in range(sides)]
    vertices = [(0, 0, height * radius), (0, 0, -height * radius)] + [(x, y, girdle) for x, y in ring] + [(x, y, -girdle) for x, y in ring]
    faces = []
    for k in range(sides):
        n = (k + 1) % sides
        faces += [(0, 2 + k, 2 + n), (1, 2 + sides + n, 2 + sides + k), (2 + k, 2 + sides + k, 2 + sides + n, 2 + n)]
    solid = mesh('gem', vertices, faces, surface, smooth=False)
    solid.location = center
    return solid


def shard(base, tip, radius, surface, sides=6):
    """A crystal splinter that is thickest a third of the way up."""
    axis = Vector(tip) - Vector(base)
    turn = axis.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    length = axis.length
    ring = lambda r, z: [turn @ Vector((r * math.cos(TAU * k / sides), r * math.sin(TAU * k / sides), z)) for k in range(sides)]
    vertices = [Vector((0, 0, 0))] + ring(radius, length * 0.3) + ring(radius * 0.72, length * 0.72) + [turn @ Vector((0, 0, length))]
    faces = []
    for k in range(sides):
        n = (k + 1) % sides
        faces += [(0, 1 + n, 1 + k), (1 + k, 1 + n, 1 + sides + n, 1 + sides + k), (1 + sides + k, 1 + sides + n, 1 + 2 * sides)]
    solid = mesh('shard', vertices, faces, surface, smooth=False)
    solid.location = base
    return solid


def block(center, size, bevel, surface):
    x, y, z = center
    sx, sy, sz = (value / 2 for value in size)
    outline = fillet([Vector((x - sx, 0, z - sz)), Vector((x + sx, 0, z - sz)), Vector((x + sx, 0, z + sz)), Vector((x - sx, 0, z + sz))], bevel * 2.2, closed=True, steps=6)
    return slab(outline, size[1], bevel, surface, y=y)


def smooth_profile(points, steps=10):
    """Catmull-Rom through (radius, height) points."""
    result = []
    for index in range(len(points) - 1):
        p0, p1, p2, p3 = (points[max(0, min(len(points) - 1, index + k))] for k in (-1, 0, 1, 2))
        for step in range(steps):
            t = step / steps
            result.append(tuple(0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t + (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t ** 3) for a in (0, 1)))
    return result + [points[-1]]


def foot(height, radius=0.24):
    """A small chrome foot and stem for the emblems that float."""
    lathe(smooth_profile([(0, 0.075), (0.03, 0.075), (0.06, 0.05), (radius, 0.03), (radius, 0.002)], 8), metal())
    tube([Vector((0, 0, 0.05)), Vector((0, 0, height))], 0.018, metal(), caps=False)


# ── The emblems. a, b and c are the room palette: main light, second light and accent ─────────────────────────────────
# They are read at 48 to 56 pixels beside a headline: bold volumes, few parts, every line at least two pixels wide.
# Each one fits a box of 2.1 by 1.85 units standing on the disc.
FACE = Matrix.Rotation(math.radians(90), 4, 'X')  # turns a flat circle towards the viewer


def bead(center, size, color, power=3.2):
    """A small lamp: glowing heart inside a drop of glass."""
    ball(center, size, crystal(color, clarity=0.35, edge=0.55))
    ball(center, size * 0.60, neon(color, power, heart=0.55))


def atlas(a, b, c):
    group(turn=-15)
    lit = [0.10, 0.42, 0.16, 0.30, 0.34, 0.12, 0.55, 0.18, 0.14, 0.26, 0.10, 0.46]
    for row in range(3):
        for column in range(4):
            bend = 0.07 * (column - 1.5) ** 2 - 0.08
            color = mix(a, b, (row * 0.34 + column * 0.24) % 1)
            block((-0.765 + column * 0.51, -bend, 1.30 - row * 0.49), (0.45, 0.17, 0.43), 0.050, crystal(color, clarity=0.45, edge=0.75, core=lit[row * 4 + column], flat=True))
    line = [Vector((x, -0.30, z)) for x, z in ((-0.98, 0.22), (-0.45, 0.66), (0.05, 0.60), (0.52, 1.00), (0.90, 1.62))]
    curve = smooth_profile([(p.x, p.z) for p in line], 14)
    tube([Vector((x, -0.30, z)) for x, z in curve], 0.050, neon(c, 2.4))
    bead(Vector((0.90, -0.30, 1.64)), 0.155, c, 4)


def neural(a, b, c):
    group(turn=-8)
    nodes = [(-0.86, 0.10, 0.62), (-0.50, -0.05, 1.42), (-0.02, -0.34, 0.60), (0.42, 0.16, 1.50), (0.84, -0.05, 0.86)]
    place = [Vector(p) for p in nodes]
    for i, j in ((0, 1), (1, 2), (2, 3), (3, 4)):
        tube([place[i], place[j]], 0.046, neon(a, 2.0), caps=False)
    for i, j in ((1, 3), (2, 4), (0, 2)):
        tube([place[i], place[j]], 0.030, neon(b, 2.2), caps=False)
    for index, center in enumerate(place):
        main = index == 2
        bead(center, 0.300 if main else 0.190, b if main else mix(a, c, 0.5 if index % 2 else 0.0), 4.5 if main else 3.4)
    tube(circle(0.40, 96, place[2], Matrix.Rotation(math.radians(72), 4, 'X')), 0.018, metal(), closed=True)


def timeline(a, b, c):
    group(turn=-12)
    rail = 0.26
    tube([Vector((-1.02, 0, rail)), Vector((1.02, 0, rail))], 0.046, metal())
    heights = [0.50, 0.78, 0.60, 1.20, 0.86]
    colors = [a, mix(a, c, 0.55), c, b, mix(b, c, 0.35)]
    for index, x in enumerate((-0.84, -0.43, -0.01, 0.43, 0.87)):
        main = index == 3
        center, size = Vector((x, 0, heights[index] + rail)), 0.285 if main else 0.170
        tube([Vector((x, 0, 0.02)), center - Vector((0, 0, size * 0.9))], 0.030, metal(), caps=False)
        ball((x, 0, rail), 0.085, metal())
        bead(center, size, colors[index], 4.5 if main else 3.2)
        lathe([(0.0, -size * 0.78), (size * 0.55, -size * 0.90), (size * 0.72, -size * 0.66), (size * 0.5, -size * 0.50)], metal(), center=center)


def crown(a, b, c):
    group()
    prongs, steps, rows = 7, 336, 10
    base, thick = 0.27, 0.075
    front = -TAU / 4

    def rim(angle):
        wave = abs(((angle - front) * prongs / TAU) % 1 * 2 - 1)
        return base + 0.42 + 0.80 * wave ** 1.45

    def flare(z):
        return 0.79 + 0.185 * max(0, (z - base) / 1.2) ** 1.5

    vertices, faces = [], []
    for step in range(steps):
        angle = TAU * step / steps
        top = rim(angle)
        for shift in (0, -thick):
            for row in range(rows):
                z = base + (top - base) * row / (rows - 1)
                r = flare(z) + shift * (1 - 0.55 * row / (rows - 1))
                vertices.append((r * math.cos(angle), r * math.sin(angle), z))
    for step in range(steps):
        p, n = step * rows * 2, (step + 1) % steps * rows * 2
        for row in range(rows - 1):
            faces.append((p + row, n + row, n + row + 1, p + row + 1))
            faces.append((p + rows + row, p + rows + row + 1, n + rows + row + 1, n + rows + row))
        faces.append((p, p + rows, n + rows, n))
        faces.append((p + rows - 1, n + rows - 1, n + 2 * rows - 1, p + 2 * rows - 1))
    mesh('wall', vertices, faces, crystal(mix(a, b, 0.25), clarity=0.42, edge=0.9, core=0.05, dispersion=0.35), angle=50)
    gold = metal(GOLD, 0.10)
    edge = [Vector(((flare(rim(t)) - 0.025) * math.cos(t), (flare(rim(t)) - 0.025) * math.sin(t), rim(t))) for t in (TAU * k / 700 for k in range(700))]
    tube(edge, 0.026, gold, closed=True)
    band = [(0.72, 0.04), (0.86, 0.04), (0.895, 0.085), (0.86, 0.125), (0.845, 0.155), (0.845, 0.205), (0.86, 0.235), (0.895, 0.275), (0.86, 0.315), (0.72, 0.315)]
    lathe(band, gold, closed=True)
    tube(circle(0.862, 160, (0, 0, 0.18)), 0.030, neon(b, 2.6), closed=True)
    for index in range(prongs):
        t = front + TAU * index / prongs
        top = rim(t)
        tip = Vector(((flare(top) + 0.01) * math.cos(t), (flare(top) + 0.01) * math.sin(t), top + 0.07))
        if index:
            ball(tip, 0.088, gold)
        else:
            bead(tip + Vector((0, 0, 0.03)), 0.130, mix(a, WHITE, 0.2), 4)
        stone = gem((0.885 * math.cos(t), 0.885 * math.sin(t), 0.18), 0.135 if index == 0 else 0.110, crystal(c, clarity=0.2, edge=1.2, core=0.55), height=1.1, sides=8)
        stone.rotation_euler = (0, 0, t)


def hourglass(a, b, c):
    group()
    middle = 0.94
    half = [(0.065, 0.0), (0.105, 0.075), (0.30, 0.215), (0.505, 0.40), (0.570, 0.56), (0.545, 0.70)]
    upper = smooth_profile(half)
    outline = [(r, middle - z) for r, z in reversed(upper)] + [(r, middle + z) for r, z in upper[1:]]
    inner = [(max(0.025, r - 0.036), z) for r, z in outline]
    lathe(outline + inner[::-1], crystal(mix(a, c, 0.3), clarity=0.72, edge=1.1, dispersion=0.4), closed=True, angle=60)
    grains = dust(vivid(b, 1.3), 1.5)
    heap = smooth_profile([(0.0, 0.72), (0.12, 0.64), (0.29, 0.49), (0.465, 0.39)], 8)
    lathe(heap + [(0.480, 0.35), (0.470, 0.248), (0, 0.248)], grains, angle=60)
    bowl = [(max(0.016, r - 0.050), middle + z) for r, z in upper if z < 0.37]
    lathe([(0.016, middle - 0.02)] + bowl + [(bowl[-1][0] * 0.62, middle + 0.33), (0, middle + 0.27)], grains, angle=60)
    tube([Vector((0, 0, middle)), Vector((0, 0, 0.66))], 0.020, neon(b, 2.6), caps=False)
    for low, high in ((0.04, 0.21), (1.67, 1.84)):
        puck(0.72, low, high, 0.055, metal())
        tube(circle(0.722, 140, (0, 0, (low + high) / 2)), 0.032, neon(a, 2.4), closed=True)
    for angle in (-154, -26, 90):
        x, y = 0.635 * math.cos(math.radians(angle)), 0.635 * math.sin(math.radians(angle))
        tube([Vector((x, y, 0.17)), Vector((x, y, 1.70))], 0.036, metal(), caps=False)


def calendar(a, b, c):
    group(turn=-20)
    page = lambda x0, z0, x1, z1: fillet([Vector((x0, 0, z0)), Vector((x1, 0, z0)), Vector((x1, 0, z1)), Vector((x0, 0, z1))], 0.16, closed=True, steps=9)
    slab(page(-0.80, 0.06, 0.80, 1.60), 0.24, 0.055, crystal(a, clarity=0.45, edge=0.95, core=0.05, flat=True))
    slab(page(-0.80, 1.17, 0.80, 1.60), 0.33, 0.055, crystal(b, clarity=0.25, edge=0.9, core=0.50, flat=True))
    for x in (-0.42, 0.42):
        tube([Vector((x, 0.17 * math.cos(t), 1.58 + 0.17 * math.sin(t))) for t in (TAU * k / 64 for k in range(64))], 0.042, metal(), closed=True)
    for row in range(3):
        for column in range(4):
            if (row, column) != (1, 2):
                ball((-0.54 + column * 0.36, -0.125, 0.98 - row * 0.32), 0.066, neon(mix(a, WHITE, 0.35), 2.0))
    chosen = Vector((0.18, -0.16, 0.66))
    bead(chosen, 0.165, c, 4.2)
    tube(circle(0.205, 72, chosen, FACE), 0.024, metal(GOLD), closed=True)
    for side in (-1, 1):
        wing = smooth_profile([(side * 1.03, 0.34), (side * 0.97, 0.62), (side * 0.98, 0.98), (side * 0.84, 1.34)], 14)
        tube([Vector((x, 0.16, z)) for x, z in wing], 0.036, neon(b, 2.0))


def orbit(a, b, c):
    group()
    center = Vector((0, 0, 0.98))
    foot(0.70)
    bead(center, 0.345, a, 4.2)
    rings = [
        (1.01, Matrix.Rotation(math.radians(-17), 4, 'Y') @ Matrix.Rotation(math.radians(16), 4, 'X'), a, 0.052),
        (0.74, Matrix.Rotation(math.radians(27), 4, 'Y') @ Matrix.Rotation(math.radians(-40), 4, 'Z') @ FACE, b, 0.046),
    ]
    for radius, turn, color, width in rings:
        lathe([(radius, -width), (radius + 0.030, -width), (radius + 0.030, width), (radius, width)], metal(), closed=True, center=center, matrix=turn, steps=200)
        tube([center + turn @ Vector((radius - 0.012) * Vector((math.cos(t), math.sin(t), 0))) for t in (TAU * k / 200 for k in range(200))], 0.028, neon(color, 2.4), closed=True)
    for index, angle, size, color in ((0, -24, 0.185, b), (0, 158, 0.105, c), (1, 62, 0.140, c), (1, 238, 0.085, a)):
        radius, turn = rings[index][0] + 0.01, rings[index][1]
        t = math.radians(angle)
        bead(center + turn @ Vector((radius * math.cos(t), radius * math.sin(t), 0)), size, color, 3.4)


def wave(a, b, c):
    group(turn=-9)
    depths = [0.56, 0.19, -0.18, -0.55]
    colors = [c, mix(c, b, 0.6), mix(b, a, 0.55), a]
    shapes = [  # crest heights from left to right, back sheet first: the four lines of the drawing, one swell
        [1.26, 1.58, 1.18, 0.88, 1.30, 1.70, 1.34],
        [0.94, 1.22, 1.06, 0.78, 0.96, 1.30, 1.12],
        [0.74, 0.90, 0.92, 0.66, 0.68, 0.94, 0.88],
        [0.44, 0.60, 0.68, 0.50, 0.42, 0.60, 0.64],
    ]
    for depth, color, heights in zip(depths, colors, shapes):
        half = math.sqrt(1.06 ** 2 - depth ** 2)
        crest = smooth_profile([(-half + 2 * half * k / 6, z) for k, z in enumerate(heights)], 16)
        outline = [Vector((-half, 0, 0.03))] + [Vector((x, 0, z)) for x, z in crest] + [Vector((half, 0, 0.03))]
        slab(outline[::-1], 0.095, 0.030, crystal(color, clarity=0.40, edge=0.55, core=0.07, flat=True), y=depth)
        tube([Vector((x, depth, z + 0.015)) for x, z in crest], 0.050, neon(color, 2.3))


def globe(a, b, c):
    center, radius = Vector((0, 0, 0.99)), 0.745
    group()
    lathe(smooth_profile([(0, 0.165), (0.07, 0.160), (0.09, 0.11), (0.40, 0.065), (0.44, 0.035), (0.44, 0.002)], 8), metal())
    tilt = Matrix.Rotation(math.radians(18), 4, 'Y')
    tube([center + tilt @ Vector((0.885 * math.sin(t), 0, 0.885 * math.cos(t))) for t in (math.pi * k / 90 for k in range(91))], 0.045, metal())
    for sign in (1, -1):
        tube([center + tilt @ Vector((0, 0, sign * radius)), center + tilt @ Vector((0, 0, sign * 0.885))], 0.030, metal(), caps=False)
        ball(center + tilt @ Vector((0, 0, sign * 0.90)), 0.078, metal(GOLD))
    tube([center + tilt @ Vector((0, 0, -0.88)), Vector((0, 0, 0.13))], 0.042, metal(), caps=False)
    shell = [(radius * math.sin(math.pi * k / 90), -radius * math.cos(math.pi * k / 90)) for k in range(91)]
    hollow = [(r * 0.955, z * 0.955) for r, z in shell]
    lathe(shell + hollow[::-1], crystal(mix(a, b, 0.25), clarity=0.62, edge=1.0, dispersion=0.3), closed=True, center=center, angle=80)
    ball(center, 0.34, neon(mix(b, a, 0.5), 0.30, heart=0))
    for k in range(4):
        t = math.pi * k / 4
        tube([center + tilt @ (radius * 1.002 * Vector((math.sin(s) * math.cos(t), math.sin(s) * math.sin(t), math.cos(s)))) for s in (TAU * j / 120 for j in range(120))], 0.009, neon(b, 0.9), closed=True)
    for latitude in (-40, 0, 40):
        s = math.radians(latitude)
        tube(circle(radius * 1.002 * math.cos(s), 120, center + tilt @ Vector((0, 0, radius * 1.002 * math.sin(s))), tilt), 0.009, neon(b, 0.9), closed=True)
    # Land comes from the same simplified country borders the cultural map draws, sampled as city lights.
    dots, faces = [], []
    shape = bmesh.new()
    bmesh.ops.create_icosphere(shape, subdivisions=1, radius=1)
    unit = [v.co.copy() for v in shape.verts]
    triangles = [tuple(v.index for v in f.verts) for f in shape.faces]
    shape.free()
    facing = math.radians(-90 + 12)
    for latitude, longitude in JOB['land']:
        la, lo = math.radians(latitude), math.radians(longitude) + facing
        spot = center + tilt @ (radius * 1.006 * Vector((math.cos(la) * math.cos(lo), math.cos(la) * math.sin(lo), math.sin(la))))
        start = len(dots)
        dots += [spot + 0.0185 * corner for corner in unit]
        faces += [tuple(start + k for k in t) for t in triangles]
    data = bpy.data.meshes.new('land')
    data.from_pydata([tuple(v) for v in dots], [], faces)
    add('land', data, neon(mix(a, WHITE, 0.20), 1.9, heart=0.2))
    bead(center + tilt @ (radius * 1.05 * Vector((0.56, -0.68, 0.48)).normalized()), 0.120, c, 4.2)


def prism(a, b, c):
    group(turn=-17)
    shape = fillet([Vector((0, 0, 1.78)), Vector((0.80, 0, 0.12)), Vector((-0.80, 0, 0.12))], 0.06, closed=True)
    slab(shape[::-1], 0.56, 0.045, crystal(mix(a, b, 0.35), clarity=0.60, edge=1.0, dispersion=1.0, flat=True))
    front = [Vector((p.x * 0.84, -0.295, 0.70 + (p.z - 0.70) * 0.84)) for p in shape]
    tube(front, 0.028, neon(a, 2.0), closed=True)
    enter, leave = Vector((-0.42, -0.05, 0.82)), Vector((0.36, -0.05, 0.88))
    tube([Vector((-1.10, -0.05, 0.70)), enter], 0.046, neon(WHITE, 2.4))
    tube([enter, leave], 0.024, neon(WHITE, 1.8), caps=False)
    for index, color in enumerate((c, mix(c, b, 0.55), mix(b, a, 0.3), a)):
        tube([leave + Vector((0, 0, 0.05 - index * 0.03)), Vector((1.12, -0.05, 1.34 - index * 0.30))], 0.056, neon(color, 2.3), taper=lambda t: 0.45 + 0.55 * t)


def faceted_star(center, outer, inner, depth, rim, surface, back=True):
    """Five points with a ridge down each one, like a cut stone."""
    points = []
    for k in range(10):
        t = math.radians(90 + 36 * k)
        r = inner if k % 2 else outer
        points.append(Vector(center) + Vector((r * math.cos(t), 0, r * math.sin(t))))
    vertices = [Vector(center) + Vector((0, -depth, 0)), Vector(center) + Vector((0, depth if back else 0, 0))]
    vertices += [p + Vector((0, -rim, 0)) for p in points] + [p + Vector((0, rim, 0)) for p in points]
    faces = []
    for k in range(10):
        n = (k + 1) % 10
        faces += [(0, 2 + k, 2 + n), (1, 12 + n, 12 + k), (2 + k, 12 + k, 12 + n, 2 + n)]
    mesh('star', vertices, faces, surface, smooth=False)
    return points


def star(a, b, c):
    group(turn=-14)
    center = Vector((0, 0, 1.00))
    points = faceted_star(center, 0.80, 0.37, 0.32, 0.045, crystal(a, clarity=0.30, edge=0.6, core=0.20, dispersion=0.6))
    tube(points, 0.028, metal(GOLD), closed=True)
    ball(center, 0.17, neon(mix(a, WHITE, 0.3), 1.6))
    lathe(smooth_profile([(0, 0.11), (0.05, 0.105), (0.09, 0.06), (0.30, 0.035), (0.30, 0.002)], 8), metal())
    tube([Vector((0, 0, 0.05)), Vector((0, 0, 0.66))], 0.034, metal(), caps=False)
    turn = Matrix.Rotation(math.radians(12), 4, 'Y') @ Matrix.Rotation(math.radians(17), 4, 'X')
    tube([center + turn @ (1.00 * Vector((math.cos(t), math.sin(t), 0))) for t in (TAU * k / 220 for k in range(220))], 0.040, neon(b, 2.3), closed=True)
    for angle, size, color in ((-18, 0.155, c), (164, 0.090, b)):
        t = math.radians(angle)
        bead(center + turn @ (1.00 * Vector((math.cos(t), math.sin(t), 0))), size, color, 3.6)


def spiral(a, b, c):
    group(turn=-14)
    center = Vector((0, 0, 0.97))
    turns, count = 2.35, 480
    line = []
    for k in range(count):
        t = k / (count - 1)
        angle = math.radians(8) + TAU * turns * t
        r = 0.90 * (1 - t) ** 0.95 + 0.06
        line.append(center + Vector((r * math.cos(angle) * 1.02, 0.50 * t ** 1.2 - 0.12, r * math.sin(angle) * 0.90)))
    shrink = lambda t: 1 - 0.50 * t
    tube(line, 0.112, crystal(mix(a, b, 0.4), clarity=0.50, edge=0.75, dispersion=0.3), taper=shrink)
    middle = line[-1]
    tube(line, 0.060, heat_ramp(middle, [(0, mix(c, WHITE, 0.15)), (0.34, vivid(c)), (0.66, vivid(a)), (1.15, vivid(b))], 1.15), taper=shrink)
    bead(middle, 0.150, mix(c, WHITE, 0.2), 4.5)
    ball(line[0], 0.160, metal())


def anomaly(a, b, c):
    group(turn=-16)
    frame = fillet([Vector((-0.50, 0, 0.13)), Vector((0.50, 0, 0.13)), Vector((0.50, 0, 1.72)), Vector((-0.50, 0, 1.72))], 0.20, closed=True, steps=10)
    slab(frame, 0.09, 0.030, crystal(c, clarity=0.42, edge=0.8, core=0.10, flat=True))
    tube(frame, 0.060, metal(), closed=True)
    for x in (-0.34, 0.34):
        tube([Vector((x, 0, 0.13)), Vector((x, 0, 0.02))], 0.046, metal(), caps=False)
    trace = [(-1.08, 0.78), (-0.56, 0.78), (-0.38, 1.00), (-0.20, 0.74), (0.02, 1.48), (0.22, 0.34), (0.42, 1.00), (0.58, 0.78), (1.08, 0.78)]
    solid = fillet([Vector((x, -0.17, z)) for x, z in trace], 0.07)
    left, hot, right = ([p for p in solid if low <= p.x <= high] for low, high in ((-2, -0.50), (-0.50, 0.50), (0.50, 2)))
    tube(left + hot[:1], 0.046, neon(a, 2.0))
    tube(hot[-1:] + right, 0.046, neon(a, 2.0))
    tube(hot, 0.068, neon(b, 2.9))
    bead(Vector((0.02, -0.19, 1.50)), 0.170, mix(b, WHITE, 0.15), 5)


def medal(a, b, c):
    group(turn=-16)
    for data, y, color in (('M84 2h56l26 82-58 26z', 0.03, c), ('M248 2h-56l-26 82 58 26z', -0.06, mix(c, a, 0.35))):
        slab([at(px, py) for px, py in path(data)[0]], 0.085, 0.022, crystal(color, clarity=0.22, edge=0.8, core=0.24, flat=True), y=y)
    center = Vector((0, 0, 0.715))
    gold = metal(GOLD, 0.11)
    puck(0.58, -0.08, 0.08, 0.02, crystal(mix(a, c, 0.35), clarity=0.30, edge=0.3, core=0.10), center=center, matrix=FACE)
    tube(circle(0.605, 180, center, FACE), 0.095, gold, closed=True)
    tube(circle(0.500, 160, center + Vector((0, -0.095, 0)), FACE), 0.026, neon(b, 2.2), closed=True)
    points = faceted_star(center + Vector((0, -0.10, 0)), 0.43, 0.195, 0.20, 0.03, gold, back=False)
    tube([p + Vector((0, -0.032, 0)) for p in points], 0.018, neon(mix(a, WHITE, 0.3), 2.2), closed=True)
    tube([Vector((-0.17, -0.08, 1.37)), Vector((0.17, -0.08, 1.37))], 0.055, metal())


def burst(a, b, c):
    group(turn=-10)
    center = Vector((0, 0, 0.98))
    foot(0.66)
    ball(center, 0.36, crystal(a, clarity=0.30, edge=0.7, core=0.20, dispersion=0.8), facets=2)
    ball(center, 0.20, neon(mix(b, WHITE, 0.25), 2.8))
    tube(circle(0.66, 180, center + Vector((0, 0.07, 0)), FACE), 0.026, metal(), closed=True)
    colors = [a, b, c]
    for k in range(12):
        t = math.radians(90 + 30 * k)
        reach, lean, width = (0.92, -0.05, 0.115) if k % 2 == 0 else (0.76, -0.24, 0.090)
        direction = Vector((math.cos(t), 0, math.sin(t)))
        shard(center + direction * 0.41 + Vector((0, lean * 0.4, 0)), center + direction * reach + Vector((0, lean, 0)), width, crystal(colors[k % 3], clarity=0.22, edge=0.7, core=0.45))
    rng = random.Random(21)
    for k in range(12):
        t = TAU * (k + 0.5) / 12 + rng.uniform(-0.12, 0.12)
        r = rng.uniform(0.90, 1.05)
        place = center + Vector((r * math.cos(t), rng.uniform(-0.3, 0.3), r * math.sin(t) * 0.86))
        if place.z < 0.16:
            continue
        chip = block((0, 0, 0), (0.095, 0.022, 0.060), 0.009, neon(colors[k % 3], 1.9))
        chip.location = place
        chip.rotation_euler = (rng.uniform(-1, 1), rng.uniform(-1, 1), rng.uniform(-1, 1))


def signal(a, b, c):
    group(turn=-10)
    top = Vector((0, 0, 0.88))
    legs = [Vector((0.34 * math.cos(t), 0.34 * math.sin(t), 0.01)) for t in (math.radians(d) for d in (-150, -30, 90))]
    for leg in legs:
        tube([leg, top], 0.034, metal(), caps=False)
    for level in (0.24, 0.52):
        tube([leg.lerp(top, level) for leg in legs], 0.020, metal(), closed=True)
    bead(top, 0.215, a, 5)
    for radius, color, width in ((0.42, a, 0.056), (0.68, mix(a, b, 0.6), 0.052), (0.94, b, 0.048)):
        line = arc(radius, 34, 146, top, depth=-0.02)
        tube(line, width * 1.75, crystal(color, clarity=0.55, edge=0.5, dispersion=0.2))
        tube(line, width, neon(color, 2.4))
    for radius in (0.58, 0.86):
        tube(circle(radius, 160, (0, 0, 0.004)), 0.014, neon(mix(a, c, 0.5), 1.4), closed=True)


def bridge(a, b, c):
    group(turn=-8)
    z = 0.68
    for x, color in ((-0.585, a), (0.585, b)):
        center = Vector((x, 0, z))
        puck(0.44, -0.095, 0.095, 0.035, crystal(color, clarity=0.22, edge=0.5, core=0.14), center=center, matrix=FACE)
        tube(circle(0.455, 160, center, FACE), 0.056, metal(), closed=True)
        tube(circle(0.300, 120, center + Vector((0, -0.100, 0)), FACE), 0.016, neon(color, 1.6), closed=True)
        tube(circle(0.165, 90, center + Vector((0, -0.100, 0)), FACE), 0.040, neon(mix(color, WHITE, 0.1), 2.6), closed=True)
        for side in (-0.20, 0.20):
            tube([Vector((x + side * 1.3, 0, 0.01)), Vector((x + side, 0, 0.27))], 0.036, metal(), caps=False)
    upper = [Vector((-0.50 + 1.00 * t, 0.0, z + 0.36 + 0.50 * math.sin(math.pi * t) ** 0.9)) for t in (k / 60 for k in range(61))]
    tube(upper, 0.082, crystal(c, clarity=0.55, edge=0.5, dispersion=0.2), caps=False)
    tube(upper, 0.046, neon(c, 2.5), caps=False)
    lower = [Vector((-0.20 + 0.40 * t, -0.02, z - 0.16 - 0.16 * math.sin(math.pi * t))) for t in (k / 40 for k in range(41))]
    tube(lower, 0.036, neon(c, 2.2), caps=False)
    bead(Vector((0, 0, z + 0.90)), 0.175, mix(c, WHITE, 0.2), 4.5)


def constellation(a, b, c):
    group(turn=-9)
    nodes = [(-0.88, 0.24, 0.62, 0.185, a), (-0.50, -0.10, 1.46, 0.205, b), (0.04, -0.34, 0.86, 0.290, a), (0.48, 0.20, 1.60, 0.200, c), (0.88, -0.02, 0.80, 0.195, b), (-0.42, -0.40, 0.34, 0.165, c)]
    place = [Vector(n[:3]) for n in nodes]
    for i, j in ((0, 1), (1, 2), (2, 3), (3, 4), (4, 2), (2, 5), (5, 0)):
        tube([place[i], place[j]], 0.026, neon(mix(b, WHITE, 0.15), 1.9), caps=False)
    for index, ((_, _, _, size, color), center) in enumerate(zip(nodes, place)):
        gem(center, size, crystal(color, clarity=0.28, edge=0.7, core=0.30, dispersion=0.8), height=1.25, sides=6, turn=0.35 * index)
        ball(center, size * 0.40, neon(mix(color, WHITE, 0.3), 3.2))


def devices(a, b, c):
    group(turn=-15)
    rect = lambda x0, z0, x1, z1, r, y=0.0: fillet([Vector((x0, y, z0)), Vector((x1, y, z0)), Vector((x1, y, z1)), Vector((x0, y, z1))], r, closed=True, steps=9)
    slab(rect(-1.00, 0.46, 0.72, 1.66, 0.15), 0.13, 0.040, metal((0.30, 0.34, 0.42), 0.16), y=0.14)
    slab(rect(-0.91, 0.55, 0.63, 1.57, 0.10), 0.05, 0.015, crystal(a, clarity=0.25, edge=0.7, core=0.16, flat=True), y=0.055)
    tube(rect(-1.00, 0.46, 0.72, 1.66, 0.15, 0.07), 0.030, metal(), closed=True)
    for k, level in enumerate((0.34, 0.62, 0.48, 0.80, 0.56)):
        block((-0.70 + k * 0.275, 0.015, 0.68 + level * 0.44), (0.165, 0.045, level * 0.88), 0.020, neon(mix(a, b, k / 4), 2.0))
    tube([Vector((-0.20, 0.16, 0.46)), Vector((-0.20, 0.16, 0.06))], 0.085, metal(), caps=False)
    puck(0.42, 0.004, 0.075, 0.025, metal(), center=(-0.20, 0.16, 0))
    slab(rect(0.34, 0.05, 1.02, 1.26, 0.14), 0.19, 0.050, crystal(b, clarity=0.28, edge=0.9, core=0.12, flat=True), y=-0.40)
    tube(rect(0.42, 0.13, 0.94, 1.18, 0.09, -0.505), 0.020, neon(b, 2.0), closed=True)
    play = [Vector((0.55, 0, 0.94)), Vector((0.87, 0, 0.74)), Vector((0.55, 0, 0.54))]
    slab(fillet(play, 0.05, closed=True)[::-1], 0.07, 0.018, neon(mix(c, WHITE, 0.1), 2.6), y=-0.52)


def shield(a, b, c):
    group(turn=-17)
    fit = lambda x, y, grow=1.0: Vector(((x - 166) / 100 * 0.98 * grow, 0, 0.98 + (118 - y) / 100 * 0.98 * grow))
    drawing = path('M166 32l90 32v54c0 45-37 70-90 89-53-19-90-44-90-89V64z')[0]
    outline = fillet([fit(x, y) for x, y in drawing], 0.060, closed=True, steps=5)
    slab(outline, 0.34, 0.085, crystal(a, clarity=0.38, edge=0.9, core=0.08, flat=True))
    tube(outline, 0.048, metal(), closed=True)
    tube([p + Vector((0, -0.18, 0)) for p in fillet([fit(x, y, 0.77) for x, y in drawing], 0.05, closed=True, steps=5)], 0.028, neon(b, 2.2), closed=True)
    check = fillet([Vector((-0.40, -0.27, 0.98)), Vector((-0.10, -0.27, 0.68)), Vector((0.44, -0.27, 1.34))], 0.06)
    tube(check, 0.098, neon(mix(a, WHITE, 0.35), 2.6))


def spectrum(a, b, c):
    group(turn=-14)
    for index in range(7):
        x, height = -0.87 + index * 0.29, (0.46, 0.84, 1.18, 1.62)[index % 4]
        color = mix(a, b, index / 3) if index < 4 else mix(b, c, (index - 3) / 3)
        block((x, 0.05, 0.03 + height / 2), (0.235, 0.30, height), 0.050, crystal(color, clarity=0.35, edge=0.8, core=0.06, flat=True))
        block((x, 0.05, 0.03 + height / 2), (0.085, 0.085, height - 0.15), 0.028, neon(color, 1.7))
        block((x, 0.05, 0.03 + height + 0.050), (0.225, 0.28, 0.060), 0.022, neon(mix(color, WHITE, 0.2), 2.4))
    line = smooth_profile([(-1.02, 0.70), (-0.62, 1.00), (-0.20, 0.60), (0.22, 1.20), (0.62, 0.76), (1.02, 1.08)], 12)
    tube([Vector((x, -0.34, z)) for x, z in line], 0.040, neon(mix(c, WHITE, 0.1), 2.5))


def sheet(x, z, depth, surface, thick=0.095):
    """One folio page with its turned corner."""
    corners = [(-0.80, 0.08), (0.80, 0.08), (0.80, 1.28), (0.44, 1.64), (-0.80, 1.64)]
    outline = fillet([Vector((px + x, 0, pz + z)) for px, pz in corners], 0.075, closed=True, steps=6)
    slab(outline, thick, 0.030, surface, y=depth)


def archive(a, b, c):
    group(turn=-18)
    sheet(-0.17, 0.08, 0.36, crystal(c, clarity=0.25, edge=0.9, core=0.18, flat=True))
    sheet(-0.07, 0.04, 0.14, crystal(b, clarity=0.30, edge=0.9, core=0.12, flat=True))
    sheet(0.04, 0.0, -0.08, crystal(a, clarity=0.50, edge=1.0, core=0.05, flat=True), 0.12)
    fold = [Vector((0.49, 0, 1.60)), Vector((0.49, 0, 1.25)), Vector((0.84, 0, 1.25))]
    slab(fillet(fold, 0.04, closed=True)[::-1], 0.07, 0.016, metal(), y=-0.145)
    for z, end, color in ((1.10, 0.52, a), (0.82, 0.26, b), (0.54, 0.40, a)):
        tube([Vector((-0.54, -0.17, z)), Vector((end, -0.17, z))], 0.046, neon(mix(color, WHITE, 0.1), 2.3))
    seal = Vector((0.66, -0.20, 0.30))
    bead(seal, 0.165, c, 4.2)
    tube(circle(0.205, 72, seal, FACE), 0.026, metal(GOLD), closed=True)


def crate(a, b, c):
    """Upload: records in an open tray under a lifted arrow. Same archive family as the report folio."""
    group(turn=-18)
    rect = lambda x0, z0, x1, z1, r, y=0.0: fillet([Vector((x0, y, z0)), Vector((x1, y, z0)), Vector((x1, y, z1)), Vector((x0, y, z1))], r, closed=True, steps=8)
    steel = metal()
    for k, (color, z) in enumerate(((c, 0.92), (mix(c, a, 0.5), 0.80), (a, 0.88))):
        slab(rect(-0.76, 0.12, 0.76, z, 0.10), 0.075, 0.022, crystal(color, clarity=0.30, edge=0.8, core=0.16, flat=True), y=0.34 - k * 0.20)
    slab(rect(-0.92, 0.03, 0.92, 0.62, 0.09), 0.08, 0.024, steel, y=0.50)
    slab(rect(-0.92, 0.03, 0.92, 0.56, 0.09), 0.09, 0.026, crystal(a, clarity=0.45, edge=0.9, core=0.05, flat=True), y=-0.42)
    for x in (-0.92, 0.92):
        block((x, 0.04, 0.31), (0.075, 0.92, 0.54), 0.022, steel)
    tube([Vector((-0.92, -0.42, 0.57)), Vector((0.92, -0.42, 0.57))], 0.036, steel)
    tube([Vector((-0.66, -0.48, 0.28)), Vector((0.66, -0.48, 0.28))], 0.030, neon(b, 2.0))
    shape = [(0, 1.84), (0.48, 1.34), (0.19, 1.34), (0.19, 0.74), (-0.19, 0.74), (-0.19, 1.34), (-0.48, 1.34)]
    arrow = fillet([Vector((x, 0, z)) for x, z in shape], 0.055, closed=True, steps=6)
    slab(arrow[::-1], 0.17, 0.045, crystal(b, clarity=0.18, edge=0.7, core=0.55, flat=True), y=-0.16)
    tube([p + Vector((0, -0.25, 0)) for p in fillet([Vector((x * 0.72, 0, 1.36 + (z - 1.36) * 0.80)) for x, z in shape], 0.04, closed=True, steps=6)], 0.026, neon(mix(b, WHITE, 0.25), 2.6), closed=True)


def beacon(a, b, c):
    """Share: one light answered from two shores. Same bridge family as the comparison rings."""
    group(turn=-8)
    source, high, low = Vector((-0.58, -0.05, 0.84)), Vector((0.66, 0.10, 1.44)), Vector((0.70, -0.20, 0.42))
    for end, color in ((high, b), (low, c)):
        tube([source, end], 0.084, crystal(color, clarity=0.55, edge=0.5, dispersion=0.2), caps=False)
        tube([source, end], 0.050, neon(color, 2.5), caps=False)
    for center, size, color, power in ((source, 0.42, a, 4.6), (high, 0.285, b, 3.8), (low, 0.285, c, 3.8)):
        bead(center, size, color, power)
        tube(circle(size * 1.14, 110, center, Matrix.Rotation(math.radians(76), 4, 'X')), 0.026, metal(), closed=True)
    tube([Vector((source.x, source.y, 0.02)), source - Vector((0, 0, 0.42))], 0.036, metal(), caps=False)
    lathe([(0, 0.08), (0.10, 0.07), (0.26, 0.035), (0.26, 0.002)], metal(), center=(source.x, source.y, 0))


def waveform(a, b, c):
    """Audio: the spectrum bars mirrored into a recorded wave. Same spectrum family as the deep statistics."""
    group(turn=-14)
    levels = [0.34, 0.72, 1.14, 0.60, 1.56, 0.96, 0.48, 0.28]
    for index, level in enumerate(levels):
        x = -0.875 + index * 0.25
        color = mix(a, b, index / 3.5) if index < 4 else mix(b, c, (index - 3.5) / 3.5)
        block((x, 0, 0.95), (0.190, 0.26, level), 0.050, crystal(color, clarity=0.32, edge=0.8, core=0.06, flat=True))
        block((x, 0, 0.95), (0.070, 0.070, max(0.10, level - 0.13)), 0.024, neon(color, 2.2))
    tube([Vector((-1.04, 0, 0.95)), Vector((1.04, 0, 0.95))], 0.036, metal())
    for x in (-0.625, 0.625):
        tube([Vector((x, 0.02, 0.01)), Vector((x, 0.02, 0.62))], 0.030, metal(), caps=False)
    tube([Vector((0.25, -0.22, 0.10)), Vector((0.25, -0.22, 1.70))], 0.030, neon(c, 2.4))
    bead(Vector((0.25, -0.22, 1.76)), 0.130, c, 3.6)


MODELS = {
    'atlas': atlas, 'neural': neural, 'timeline': timeline, 'crown': crown, 'hourglass': hourglass, 'calendar': calendar,
    'orbit': orbit, 'wave': wave, 'globe': globe, 'prism': prism, 'star': star, 'spiral': spiral, 'anomaly': anomaly,
    'medal': medal, 'burst': burst, 'signal': signal, 'bridge': bridge, 'constellation': constellation, 'devices': devices,
    'shield': shield, 'spectrum': spectrum, 'archive': archive, 'crate': crate, 'beacon': beacon, 'waveform': waveform,
}


# ── The set: disc, lights, horizon and camera, identical for every emblem ─────────────────────────────────────────────
def horizon():
    """A night sky with a thin magenta dawn, so chrome has something real to reflect."""
    world = bpy.data.worlds.new('night')
    bpy.context.scene.world = world
    world.use_nodes = True
    tree = world.node_tree
    tree.nodes.clear()
    nodes, link = tree.nodes, tree.links.new
    place = nodes.new('ShaderNodeTexCoord')
    split = nodes.new('ShaderNodeSeparateXYZ')
    link(place.outputs['Generated'], split.inputs[0])
    height = nodes.new('ShaderNodeMapRange')
    height.inputs['From Min'].default_value = -1
    height.inputs['From Max'].default_value = 1
    link(split.outputs['Z'], height.inputs['Value'])
    ramp = nodes.new('ShaderNodeValToRGB')
    stops = [(0.0, (0.002, 0.003, 0.008)), (0.43, (0.006, 0.006, 0.022)), (0.488, (0.05, 0.012, 0.075)), (0.500, (1.0, 0.24, 0.62)),
             (0.518, (0.62, 0.10, 0.66)), (0.575, (0.15, 0.06, 0.42)), (0.70, (0.020, 0.040, 0.17)), (1.0, (0.003, 0.006, 0.022))]
    while len(ramp.color_ramp.elements) < len(stops):
        ramp.color_ramp.elements.new(0.5)
    for element, (position, color) in zip(ramp.color_ramp.elements, stops):
        element.position = position
        element.color = (*color, 1)
    link(height.outputs[0], ramp.inputs[0])
    dawn = nodes.new('ShaderNodeMapRange')
    dawn.inputs['From Min'].default_value = 1
    dawn.inputs['From Max'].default_value = -1
    dawn.inputs['To Min'].default_value = 0.55
    dawn.inputs['To Max'].default_value = 1.75
    link(split.outputs['X'], dawn.inputs['Value'])
    sky = nodes.new('ShaderNodeBackground')
    link(ramp.outputs[0], sky.inputs['Color'])
    link(dawn.outputs[0], sky.inputs['Strength'])
    link(sky.outputs[0], nodes.new('ShaderNodeOutputWorld').inputs['Surface'])


def lamp(place, target, size, color, energy):
    light = bpy.data.lights.new('lamp', 'AREA')
    light.shape = 'RECTANGLE'
    light.size, light.size_y = size
    light.color = color
    light.energy = energy
    solid = bpy.data.objects.new('lamp', light)
    solid.location = place
    solid.rotation_euler = (Vector(target) - Vector(place)).to_track_quat('-Z', 'Y').to_euler()
    solid.visible_camera = False
    bpy.context.scene.collection.objects.link(solid)


def build_set(a, b, c):
    global GROUP
    GROUP = None
    puck(1.06, -0.105, 0.0, 0.040, dark_glass())
    tube(circle(0.985, 220, (0, 0, 0.0)), 0.014, neon(a, 1.5), closed=True)
    lamp((-3.0, -3.1, 3.7), (0, 0, 0.75), (2.3, 1.3), (0.86, 0.94, 1.0), 190)
    lamp((-0.9, -0.4, 4.0), (0, 0, 0.6), (2.6, 0.16), (1.0, 1.0, 1.0), 46)
    lamp((2.9, 2.3, 2.4), (0, 0, 0.9), (0.7, 2.2), mix(b, WHITE, 0.15), 150)
    lamp((-3.4, 1.9, 1.3), (0, 0, 0.9), (0.35, 2.0), mix(a, WHITE, 0.2), 70)
    horizon()
    view = bpy.data.cameras.new('camera')
    view.lens, view.sensor_width = 85, 36
    camera = bpy.data.objects.new('camera', view)
    distance, lift = 2.58 * 85 / 36, math.radians(13)
    target = Vector((0, 0, 0.780))
    camera.location = target + Vector((0, -distance * math.cos(lift), distance * math.sin(lift)))
    camera.rotation_euler = (target - camera.location).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.collection.objects.link(camera)
    bpy.context.scene.camera = camera


def render(target):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    cycles = scene.cycles
    preferences = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA', 'HIP', 'ONEAPI', 'METAL'):
        try:
            preferences.compute_device_type = kind
            preferences.get_devices()
        except TypeError:
            continue
        chosen = [device for device in preferences.devices if device.type == kind]
        if chosen:
            for device in preferences.devices:
                device.use = device in chosen
            cycles.device = 'GPU'
            break
    cycles.samples = JOB['samples']
    cycles.use_adaptive_sampling = True
    cycles.adaptive_threshold = 0.006
    cycles.use_denoising = False
    cycles.max_bounces, cycles.transmission_bounces, cycles.glossy_bounces, cycles.diffuse_bounces = 16, 14, 8, 2
    cycles.caustics_reflective = cycles.caustics_refractive = False
    cycles.sample_clamp_indirect = 5
    cycles.blur_glossy = 0.5
    cycles.film_transparent_glass = True
    cycles.film_transparent_roughness = 0.12
    cycles.seed = 11
    scene.render.film_transparent = True
    scene.render.resolution_x, scene.render.resolution_y = JOB['size']
    scene.render.resolution_percentage = 100
    scene.render.use_compositing = scene.render.use_sequencer = False
    scene.view_settings.view_transform = 'Raw' if 'Raw' in {i.identifier for i in bpy.types.ColorManagedViewSettings.bl_rna.properties['view_transform'].enum_items} else scene.view_settings.view_transform
    image = scene.render.image_settings
    image.file_format = 'OPEN_EXR'
    image.color_mode, image.color_depth, image.exr_codec = 'RGBA', '16', 'ZIP'
    scene.render.filepath = target
    bpy.ops.render.render(write_still=True)


def clear():
    for collection in (bpy.data.objects, bpy.data.meshes, bpy.data.curves, bpy.data.materials, bpy.data.lights, bpy.data.cameras, bpy.data.worlds):
        for item in list(collection):
            collection.remove(item)


log = open(JOB['log'], 'w', encoding='utf-8')
for room in JOB['rooms']:
    try:
        clear()
        palette = [linear(color) for color in room['palette']]
        build_set(*palette)
        MODELS[room['model']](*palette)
        render(room['target'])
        log.write(f"ok {room['id']}\n")
    except Exception as error:  # one broken emblem must not hide the others
        import traceback
        log.write(f"failed {room['id']}: {error}\n{traceback.format_exc()}\n")
    log.flush()
log.close()
