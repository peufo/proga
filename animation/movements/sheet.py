"""Planche d'un mouvement : huit instants, de profil et de trois quarts, avec les avatars de l'app. Appelée par make.py, dans Blender."""
import bpy, logging, math, os
import numpy as np
from mathutils import Vector as V, Quaternion as Q
from check import frame
from thumbnail import EYE, corners

AVATARS = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../apps/web/src/lib/components/animation/avatars')
COLUMNS, SIZE = 8, 400
PROFILE, APP = V((0, -1, .03)), V(EYE)
ROWS = [('anatomical', PROFILE), ('anatomical', APP), ('stickman', PROFILE), ('stickman', APP)]

def moments(D, since=0, until=None):
    """Les images montrées, réparties entre deux instants."""
    first, last = since * D['fps'], min(len(D['rotations']), (until or math.inf) * D['fps'])
    return [int(first + (last - first) * i / COLUMNS) for i in range(COLUMNS)]

def load(avatar):
    logging.disable(logging.INFO); before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=f'{AVATARS}/{avatar}.glb', bone_heuristic='BLENDER')
    new = [o for o in bpy.data.objects if o not in before]; rig = next(o for o in new if o.type == 'ARMATURE'); body = [o for o in new if o.parent]
    for o in new:
        if o != rig and not o.parent: bpy.data.objects.remove(o)      # formes d'os ajoutées par l'import
    return rig, body

def material(name, color):
    m = bpy.data.materials.new(name); m.use_nodes = True; next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color'].default_value = (*color, 1); return m

def write(D, out, indexes):
    bpy.ops.wm.read_factory_settings(use_empty=True); sc = bpy.context.scene; add = sc.collection.objects.link
    avatars = {a: load(a) for a in dict(ROWS)}
    bpy.ops.mesh.primitive_plane_add(size=30); bpy.context.object.data.materials.append(material('floor', (.75, .77, .78)))
    for b in D.get('blocks', []):
        bpy.ops.mesh.primitive_cube_add(size=1, location=b['position']); o = bpy.context.object; o.scale = b['size']; o.data.materials.append(material('block', (.2, .22, .24)))
    cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera')); add(cam); sc.camera = cam; cam.data.type = 'ORTHO'
    for loc, power in (((2, -4, 6), 2.5), ((-5, -3, 3), .8)):
        l = bpy.data.lights.new('sun', 'SUN'); l.energy = power; o = bpy.data.objects.new('sun', l); add(o); o.rotation_euler = (-V(loc)).to_track_quat('-Z', 'Y').to_euler()
    sc.world = bpy.data.worlds.new('world'); sc.world.use_nodes = True; bg = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (.9, .93, .93, 1); bg.inputs[1].default_value = .6
    sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 8; sc.view_settings.view_transform = 'Standard'; sc.render.resolution_x = sc.render.resolution_y = SIZE

    # Le même cadrage pour tous les instants d'une rangée : les articulations, plus l'épaisseur du corps, et les cales
    pad = .2; points = np.array([q for i in range(0, len(D['rotations']), 4) for q in frame(D, i)[2].values()] + [q for b in D.get('blocks', []) for q in corners(b)])
    lines, shot = [], out + '.tmp.png'; sc.render.filepath = shot
    for avatar, eye in ROWS:
        for a, (_, body) in avatars.items():
            for o in body: o.hide_render = a != avatar
        turn = eye.to_track_quat('Z', 'Y'); axes = np.array([turn @ V(a) for a in ((1, 0, 0), (0, 1, 0))]); flat = points @ axes.T; low, high = flat.min(0) - pad, flat.max(0) + pad
        cam.location = V((low + high) / 2 @ axes) + eye.normalized() * 8; cam.rotation_euler = turn.to_euler(); cam.data.ortho_scale = max(high - low); line = []
        for i in indexes:
            bones = avatars[avatar][0].pose.bones
            for n, q in zip(D['bones'], D['rotations'][i]): bones[n].rotation_mode = 'QUATERNION'; bones[n].rotation_quaternion = Q(q)
            bones['pelvis'].location = V(D['pelvis'][i]); bpy.ops.render.render(write_still=True)
            im = bpy.data.images.load(shot, check_existing=False); px = np.empty(SIZE * SIZE * 4, np.float32); im.pixels.foreach_get(px); line.append(px.reshape(SIZE, SIZE, 4)); bpy.data.images.remove(im)
        lines.insert(0, np.concatenate(line, 1))      # Blender range les pixels de bas en haut
    sheet = np.concatenate(lines); im = bpy.data.images.new('sheet', sheet.shape[1], sheet.shape[0]); im.pixels.foreach_set(sheet.ravel()); im.filepath_raw = out; im.file_format = 'PNG'; im.save(); os.remove(shot)
