"""Blender 5.3: static trim for the factory room. Run in background with --factory-startup.
Optional argument after -- saves an editable .blend separately from the web asset.
Coordinates are the workbench's Y-up display units. No wafer, moving part or sensor logic.
"""
import math
import sys
from pathlib import Path
import bpy

ROOT = Path(__file__).resolve().parents[1]
bpy.ops.wm.read_factory_settings(use_empty=True)


def material(name, color, metal=0.08, rough=.44):
    mat = bpy.data.materials.new(name)
    if not mat.use_nodes:
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    rgb = tuple((int(color[i:i+2], 16)/255)**2.2 for i in (0, 2, 4))
    mat.diffuse_color = (*rgb, 1)
    bsdf.inputs['Base Color'].default_value = mat.diffuse_color
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = rough
    return mat


ink = material('Shop_Gasket', '263736', .13, .74)
green = material('Shop_Enamel', '316959', .18, .33)
porcelain = material('Shop_Porcelain', 'f5e7c6')
brass = material('Shop_Brass', 'e2a044', .48, .31)
steel = material('Shop_Nickel', 'a3b9b6', .68, .35)
sage = material('Shop_Sage', '89a797')
parts = []


def xyz(x, y, z):
    return x, -z, y


def finish(obj, name, mat, radius=0):
    obj.name = name
    obj.data.materials.append(mat)
    if radius:
        bev = obj.modifiers.new('Rolled edge', 'BEVEL')
        bev.width = radius
        bev.segments = 3 if radius > .04 else 2
        bev.harden_normals = True
        norm = obj.modifiers.new('Flat faces', 'WEIGHTED_NORMAL')
        norm.keep_sharp = True
    parts.append(obj)
    return obj


def block(name, mat, x, y, z, w, h, d, radius=.018):
    bpy.ops.mesh.primitive_cube_add(size=1, location=xyz(x, y, z))
    obj = bpy.context.object
    obj.dimensions = (w, d, h)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, name, mat, radius)


def disc(name, mat, x, y, z, r, length, axis='y', n=16, radius=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=length, location=xyz(x, y, z))
    obj = bpy.context.object
    if axis == 'z':
        obj.rotation_euler.x = math.pi/2
    elif axis == 'x':
        obj.rotation_euler.y = math.pi/2
    return finish(obj, name, mat, radius)


def screw(x, y, z):
    disc('Countersunk head', steel, x, y, z, .045, .025, 'z', 12)
    disc('Hex socket', ink, x, y, z+.014, .023, .008, 'z', 6)


def tube(name, mat, points, r):
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = 5
    curve.bevel_depth = r
    curve.bevel_resolution = 1
    curve.use_fill_caps = True
    path = curve.splines.new('BEZIER')
    path.bezier_points.add(len(points)-1)
    for p, coords in zip(path.bezier_points, points):
        p.co = xyz(*coords)
        p.handle_left_type = p.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(obj)
    finish(obj, name, mat)


# The open faces and the original six shelf positions must stay clear for dragging.
for cx, cz, pitch, trim in [(-4.9, 2.1, .17, brass), (7.55, 1.8, .41, green)]:
    top = 5*pitch
    front = cz+1.35
    block('Carrier foot', ink, cx, -.861, cz, 2.79, .108, 2.79, .052)
    block('Carrier rail', green, cx, -.745, cz, 2.77, .185, 2.8, .053)
    block('Front lip', trim, cx, -.732, front+.053, 1.98, .048, .018, .008)
    for side in [-1, 1]:
        x = cx+1.315*side
        block('Carrier post', ink, x, (top-.64)/2, front-.044, .184, top+.8, .218, .048)
        block('Edge cap', porcelain, x, (top-.64)/2, front+.043, .143, top+.695, .088, .037)
        block('Guide cap', trim, x, top+.042, cz, .186, .118, 2.71, .047)
        block('Enamel panel', green, cx+1.349*side, (top-.63)/2, cz, .103, top+.55, 2.46, .048)
        for index in range(6):
            block('Slot marker', trim if index % 3 == 0 else ink, x, -.51+pitch*index, front+.091, .096, .029, .013, .003)
        for dz in [-.98, -.77, -.56]:
            block('Inset rib', ink, cx+1.402*side, (top-.6)/2, cz+dz, .012, (top+.4)*.58, .078, .005)
        for h in [-.62, top-.2]:
            disc('Carrier rivet', steel, cx+1.41*side, h, front-.37, .046, .028, 'x', 12)

# Optical bridge: housing and lens surround only, not the measuring beam or bed.
block('Scanner skirt', ink, 4.6, -.87, -2.2, 3.05, .09, 3.1, .044)
block('Bridge lintel', green, 4.6, 1.416, -2.6, 3.04, .348, .74, .09)
block('Inlaid cream band', porcelain, 4.6, 1.43, -2.218, 2.53, .154, .05, .02)
for i in range(3):
    block('Scanner vents', ink, 3.61+i*.117, 1.43, -2.185, .049, .102, .025, .01)
for side in [-1, 1]:
    x = 4.6+side*1.35
    screw(x, 1.43, -2.221)
    block('Guide shoe', green, x, -.246, -2.6, .287, .42, .59, .052)
    block('Post stripe', steel, x, .586, -2.397, .089, 1.24, .044)
    block('Bridge collar', brass, x, 1.21, -2.6, .229, .095, .453, .025)
for y, r, mat in [(1.212,.3,ink), (1.141,.273,steel), (1.053,.275,brass), (.982,.29,ink)]:
    disc('Lens bezel', mat, 4.6, y, -2.6, r, .073, n=32, radius=.014)
for x in [3.42, 5.78]:
    screw(x, -.68, -.66)

# Service trunk and two colour-coded return bends are kept behind the equipment bays.
block('Back rail', ink, 0, -.48, -8.07, 18.86, .84, .4, .07)
block('Back rail cap', green, 0, -.103, -8.025, 18.94, .155, .51, .058)
block('Hose support', green, -7.47, -.015, -7.47, 3.54, 1.80, .64, .125)
block('Service panel', porcelain, -7.47, .015, -7.123, 3.31, 1.45, .117, .055)
for x in (-9., -5.95):
    for h in (-.55, .57):
        screw(x, h, -7.06)
for i in range(5):
    block('Panel grille', ink, -8.68, .34-.154*i, -7.05, .45, .072, .052)
for i, mat in enumerate([brass, sage]):
    x = -6.37 + .41*i
    left = -7.81 - .39*i
    y = .66 + i*.35
    tube('Service line', mat, [(x,-.87,-6.83), (x,y-.35,-6.83), (x-.1,y,-6.83),
                               (x-.49,y+.1,-6.83), (left+.49,y+.1,-6.83), (left+.11,y-.02,-6.83),
                               (left,y-.38,-6.83), (left,-.75,-6.83)], .082)
    for end in (x,left):
        disc('Anchor', ink, end, -.868, -6.83, .195, .096, n=16, radius=.016)
        disc('Connector', steel, end, -.754, -6.83, .13, .201, n=8, radius=.009)
        disc('Seal', ink, end, -.618, -6.83, .107, .083)
    for offset in [-7.22, -6.68]:
        disc('Cuff', ink, offset, y+.1, -6.83, .106, .083, 'x')
    for end in (x,left):
        block('Tube support', steel, end, .08, -6.975, .22, .18, .25)
        disc('Junction ring', ink, end, .08, -6.83, .116, .14)

# Edge extrusion and corner caps set below the working plane. Keep the guide book clear.
for side in [-1,1]:
    x = side*9.4
    block('End trim', green, x, -.965, -1.76, .24, .21, 12.92, .07)
    block('Foot end', ink, x, -1.085, 4.64, .29, .34, .36, .074)
for x in [-7,-3.5,0,3.5,7]:
    block('Apron clasp', steel, x, -1.057, 4.825, .29, .232, .12, .035)
    screw(x,-1.06,4.886)

if '--' in sys.argv:
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str(Path(sys.argv[sys.argv.index('--')+1]).resolve()))

# Bake all modifier stacks and batch to one draw call per finish for the browser.
bpy.ops.object.select_all(action='SELECT')
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.convert(target='MESH')
bpy.ops.object.join()
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.context.object.name = 'WorkstationTrim'
bpy.ops.export_scene.gltf(filepath=str(ROOT/'models'/'workstation-trim.glb'), export_format='GLB',
                          export_yup=True, export_texcoords=False, export_tangents=False,
                          export_cameras=False, export_lights=False, use_selection=True)
