"""Sépare avatar et mouvement : blender -b avatar-<nom>.blend -P export.py -- avatar <sortie.glb> | <nom> <sortie.json>"""
import bpy,sys,os
kind,out=sys.argv[-2:]
B=bpy.data.objects['corps'];A=bpy.data.objects['squelette']
for o in list(bpy.data.objects):
    if o not in(B,A):bpy.data.objects.remove(o)
for m in [m for m in B.modifiers]:B.modifiers.remove(m)
bpy.context.view_layer.objects.active=B
if kind=='avatar':
    A.animation_data_clear()
    for b in A.pose.bones:b.matrix_basis.identity()
    d=B.modifiers.new('d','DECIMATE');d.ratio=16000/(2*len(B.data.polygons));bpy.ops.object.modifier_apply(modifier='d')
    if 'lineaire' in B.vertex_groups:B.vertex_groups.remove(B.vertex_groups['lineaire'])
    bpy.ops.object.vertex_group_limit_total(limit=4)
    m=B.modifiers.new('a','ARMATURE');m.object=A
    for a in [a.name for a in B.data.attributes if a.name in('creux',)]:B.data.attributes.remove(B.data.attributes[a])
    print('TRI',sum(len(p.vertices)-2 for p in B.data.polygons),len(B.data.vertices))
    bpy.ops.export_scene.gltf(filepath=out,export_animations=False,export_materials='NONE',export_attributes=True,export_all_influences=False)
else:
    import json,numpy as np
    sc=bpy.context.scene;q=[];root=[];names=[b.name for b in A.pose.bones];loc=0
    for f in range(sc.frame_start,sc.frame_end+1):
        sc.frame_set(f);q.append([list(b.matrix_basis.to_quaternion()) for b in A.pose.bones]);root.append(list(A.pose.bones['pelvis'].location))
        loc=max(loc,max(b.location.length for b in A.pose.bones if b.name!='pelvis'))
    print('MVT',kind,len(q),'images; decalage max hors bassin mm',loc*1000)
    q=np.array(q);st=np.arange(0,len(q),2)   # une image sur deux : 12 par seconde
    json.dump(dict(nom=kind,ips=12,os=names,bassin=np.round(np.array(root)[st],4).tolist(),rotations=np.round(q[st],4).tolist()),open(out,'w'),separators=(',',':'))
    sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)));import verifier      # un mouvement impossible n'est pas livré
    e=verifier.controle(json.load(open(out)))
    if e:os.replace(out,out+'.refuse');print('REFUSÉ',*e,sep='\n   - ');sys.stdout.flush();os._exit(1)
    print('CONTRÔLE OK')
