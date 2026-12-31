"""Le corps anatomique au repos, allégé à 16 000 triangles :
blender -b avatar.blend -P avatars/anatomical.py -- avatar.glb      (compact.py en tire celui de l'app)"""
import bpy, os, sys
B = bpy.data.objects['body']; A = bpy.data.objects['skeleton']
for o in list(bpy.data.objects):
    if o not in (B, A): bpy.data.objects.remove(o)
B.modifiers.clear(); bpy.context.view_layer.objects.active = B
d = B.modifiers.new('d', 'DECIMATE'); d.ratio = 16000 / (2 * len(B.data.polygons)); bpy.ops.object.modifier_apply(modifier='d')
if 'linear' in B.vertex_groups: B.vertex_groups.remove(B.vertex_groups['linear'])
bpy.ops.object.vertex_group_limit_total(limit=4)
B.modifiers.new('a', 'ARMATURE').object = A
if 'cavity' in B.data.attributes: B.data.attributes.remove(B.data.attributes['cavity'])
print('OK', sum(len(p.vertices) - 2 for p in B.data.polygons), 'triangles')
bpy.ops.export_scene.gltf(filepath=os.path.abspath(sys.argv[-1]), export_animations=False, export_materials='NONE', export_attributes=True, export_all_influences=False)
