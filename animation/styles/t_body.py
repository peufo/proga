"""Prépare body.npz et body_anatomy.npz pour styles.py : blender -b avatar.blend -P t_body.py -- [anatomy] <sortie.npz>"""
# corps lisse actuel, en T, paumes vers le sol -> body.npz
import bpy,json,math,sys
import numpy as np
from mathutils import Vector as V, Matrix as M
arm=bpy.data.objects['skeleton'];B=bpy.data.objects['body'];J={k:V(v) for k,v in json.loads(arm['joints']).items()}
names=json.loads(B['muscles']);n=len(B.data.vertices)
def attr(k,t):
    a=B.data.attributes[k].data;v=np.empty(len(a),t);a.foreach_get('value',v);return v
LAB=attr('muscle',np.int32);CO=np.array([v.co for v in B.data.vertices])
PAR={b.name:b.parent.name if b.parent else None for b in arm.data.bones}
REST={b.name:b.matrix_local.copy() for b in arm.data.bones}
R={b:M.Identity(3) for b in PAR};p={}
order=[b.name for b in arm.data.bones]
for s,k in(('L',1),('R',-1)):
    X=V((k,0,0))
    # paume
    co=CO[(LAB==names.index('hand.'+s))&((CO-np.array(J['hand.'+s]))@np.array((J['fingertips.'+s]-J['hand.'+s]).normalized())>.012)]
    w,e=np.linalg.eigh(np.cov((co-co.mean(0)).T));f,nn=V(e[:,2]),V(e[:,0])
    if f.dot(J['fingertips.'+s]-J['hand.'+s])<0:f=-f
    if nn.y>0:nn=-nn
    R['clav.'+s]=M.Rotation(-k*math.radians(4),3,'Y');R['scap.'+s]=M.Rotation(-k*math.radians(10),3,'Y')
    q=lambda a:(J[a[1]+'.'+s]-J[a[0]+'.'+s]).normalized().rotation_difference(X).to_matrix()
    R['hum.'+s]=q(('hum','fore'));base=q(('fore','hand'));R['fore.'+s]=base
    fr=lambda a,h:(lambda a,h:M((a,h,a.cross(h))).transposed())(a.normalized(),(h-a.normalized()*h.dot(a.normalized())).normalized())
    H=fr(X,V((0,-.25,-1)))@fr(f,nn).transposed();R['hand.'+s]=H
    qq=(base.transposed()@H).to_quaternion();ax=(J['hand.'+s]-J['fore.'+s]).normalized();t=2*math.atan2(V((qq.x,qq.y,qq.z)).dot(ax),qq.w);t=(t+math.pi)%(2*math.pi)-math.pi;print('torsion',s,math.degrees(t))
    R['wrist.'+s]=base@M.Rotation(t*.55,3,ax)
if 'anatomy' in sys.argv:      # bras simplement levé, paume vers l'avant : même geste que les pièces brutes
    P0=json.loads(str(np.load(sys.argv[-1].replace('body_anatomy','pieces'))['J']))
    for s,k in(('L',1),('R',-1)):
        d=V(P0['hand.'+s])-V(P0['hum.'+s]);A=math.atan2(-d.z,d.x*k)-math.radians(52)
        for b in('clav','scap'):R[b+'.'+s]=M.Identity(3)
        for b in('hum','fore','wrist','hand'):R[b+'.'+s]=M.Rotation(-k*A,3,'Y')
for b in order: p[b]=p[PAR[b]]+R[PAR[b]]@(J[b]-J[PAR[b]]) if PAR[b] else J[b].copy()
W={b:M.Translation(p[b])@R[b].to_4x4()@M.Translation(-J[b])@REST[b] for b in order}
for b in order:
    q=PAR[b];arm.pose.bones[b].matrix_basis=(REST[q].inverted()@REST[b]).inverted()@W[q].inverted()@W[b] if q else REST[b].inverted()@W[b]
bpy.context.view_layer.update()
m=B.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh();m.calc_loop_triangles()
c=np.array([v.co for v in m.vertices]);t=np.array([x.vertices for x in m.loop_triangles])
for x in('fingertips','crown','toe_tips'):pass
JT={b:list(p[b]) for b in order};
for s in 'LR':JT['fingertips.'+s]=list(p['hand.'+s]+R['hand.'+s]@(J['fingertips.'+s]-J['hand.'+s]));JT['toe_tips.'+s]=list(J['toe_tips.'+s])
JT['crown']=list(J['crown'])
np.savez(sys.argv[-1],co=c.astype(np.float32),tri=t.astype(np.int32),lab=LAB,cavity=attr('cavity',np.float32),names=np.array(json.dumps(names)),J=np.array(json.dumps(JT)))
print({k:[round(x,3) for x in v] for k,v in JT.items() if k.endswith('L')})
