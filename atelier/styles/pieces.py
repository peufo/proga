# Pièces brutes d'Écorché, bras amenés à l'horizontale -> pieces.npz
import sys, time, collections, os
T0=time.time()
src=open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'avatar.py')).read().split('# --- Corps continu ---')[0]
exec(compile(src,'avatar','exec'))
print('T',time.time()-T0, len(parts)); print(collections.Counter((p[2],p[3]) for p in parts.values()), sum(len(p[1]) for p in parts.values()))
pts=[];arm_w=[]
for n,(c,W,segs) in WEIGHTS.items():
    w=sum((W[:,j] for j,g in enumerate(segs) if g[:-2] in('hum','fore','wrist','hand')), np.zeros(len(c)))
    pts.append(c);arm_w.append(w)
pts=np.concatenate(pts);arm_w=np.concatenate(arm_w)
T=kdtree.KDTree(len(pts));[T.insert(p,i) for i,p in enumerate(pts)];T.balance()
grp=[(k,rx) for k,(rx,_,_) in MUSCLES.items()]
out={}
for i,((b,s),(co,tr,layer,tissue)) in enumerate(parts.items()):
    # cote du bras seulement si la piece est laterale
    w=np.zeros(len(co))
    if np.abs(co[:,0]).max()>.09 and co[:,2].max()>.6:
        for j,c in enumerate(co):
            q=T.find_n(c,4); d=np.array([1/(x[2]+.002)**2 for x in q]); w[j]=(arm_w[[x[1] for x in q]]*d).sum()/d.sum()
    out[f'{i}']=np.array([b,s,str(layer),str(tissue)]); out[f'{i}v']=co.astype(np.float32); out[f'{i}t']=tr.astype(np.int32); out[f'{i}w']=w.astype(np.float32)
import json as _j
out['J']=np.array(_j.dumps({k:[float(x) for x in v] for k,v in J.items()}))
np.savez(DST,**out); print('T',time.time()-T0)
