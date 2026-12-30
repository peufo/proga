"""Vignette d'un avatar pour le choix dans les réglages, sur fond transparent, à partir du GLB de l'app :
blender -b --factory-startup -P avatars/thumbnail.py -- <avatar.glb> <sortie.webp>"""
import bpy, math, sys
from mathutils import Vector as V
SRC, OUT = sys.argv[sys.argv.index('--') + 1:][:2]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.gltf(filepath=SRC); sc = bpy.context.scene
for o in bpy.data.objects: o.hide_render = o.type == 'MESH' and o.parent is None      # formes d'os ajoutées par l'import
cam = bpy.data.objects.new('camera', bpy.data.cameras.new('camera')); sc.collection.objects.link(cam); sc.camera = cam
t, e = V((0, 0, .885)), V((1.9, -5.6, 1.5)); cam.location = e; cam.rotation_euler = (t - e).to_track_quat('-Z', 'Y').to_euler(); cam.data.sensor_width = 36; cam.data.lens = 36 * (t - e).length / 1.98
sc.world = bpy.data.worlds.new('world'); sc.world.use_nodes = True; bg = next(n for n in sc.world.node_tree.nodes if n.type == 'BACKGROUND'); bg.inputs[0].default_value = (1, 1, 1, 1); bg.inputs[1].default_value = .55
for loc, power in (((-3, -4.5, 5), 2.2), ((5, -2, 2.5), .8), ((1.5, 5, 4), 1.2)):
    l = bpy.data.lights.new('sun', 'SUN'); l.energy = power; l.angle = .4; o = bpy.data.objects.new('sun', l); sc.collection.objects.link(o); o.rotation_euler = (-V(loc)).to_track_quat('-Z', 'Y').to_euler()
sc.render.engine = 'BLENDER_EEVEE'; sc.eevee.taa_render_samples = 32; sc.view_settings.view_transform = 'Standard'; sc.render.film_transparent = True
sc.render.resolution_x, sc.render.resolution_y = 300, 360; sc.render.image_settings.file_format = 'WEBP'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.quality = 85
sc.render.filepath = OUT; bpy.ops.render.render(write_still=True); print('OK', OUT)
