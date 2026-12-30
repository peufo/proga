"""Allège un GLB sans toucher à sa forme. Appelé par glb.py ; seul, il prépare le corps anatomique, livré sans matière :
blender -b --factory-startup -P avatars/compact.py -- avatar.glb <sortie.glb>"""
import json, struct, sys
import numpy as np

def compact(src, out, color=None):
    """Poids du squelette et normales sur 4 octets par sommet au lieu de 16 et 12 (KHR_mesh_quantization, lu par three).
    `color` (linéaire) remplace les couleurs par sommet, figées sur les muscles de la pompe."""
    b = open(src, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; g = json.loads(b[20:20 + n]); data = b[28 + n:]; prims = [p for m in g['meshes'] for p in m['primitives']]
    if color:
        g['materials'] = [dict(name='body', pbrMetallicRoughness=dict(baseColorFactor=[*color, 1], metallicFactor=0, roughnessFactor=.75))]
        for p in prims: p['attributes'].pop('COLOR_0', None); p['material'] = 0
    kinds = {p['attributes'][k]: k for p in prims for k in ('NORMAL', 'WEIGHTS_0')}
    used = {i for p in prims for i in (*p['attributes'].values(), p['indices'])} | {s['inverseBindMatrices'] for s in g['skins']}
    views, accessors, new, body = [], [], {}, b''
    def view(v, d, **more):
        nonlocal body
        views.append({**v, **more, 'byteOffset': len(body), 'byteLength': len(d)}); body += d + b'\0' * (-len(d) % 4); return len(views) - 1
    raw = lambda v: data[v.get('byteOffset', 0):][:v['byteLength']]
    for i, a in enumerate(g['accessors']):
        if i not in used: continue
        v = g['bufferViews'][a['bufferView']]; d = raw(v); more = {}
        if i in kinds:
            x = np.frombuffer(d, np.float32).reshape(a['count'], -1); more = dict(byteStride=4); a['normalized'] = True; a.pop('min', None); a.pop('max', None)
            if kinds[i] == 'NORMAL': q = np.zeros((len(x), 4), np.int8); q[:, :3] = np.round(x * 127); a['componentType'] = 5120
            else: q = np.round(x * 255).astype(int); q[:, 0] += 255 - q.sum(1); q = q.astype(np.uint8); a['componentType'] = 5121      # la somme reste exactement 1
            d = q.tobytes()
        a['bufferView'] = view(v, d, **more); new[i] = len(accessors); accessors.append(a)
    for im in g.get('images', []): v = g['bufferViews'][im['bufferView']]; im['bufferView'] = view(v, raw(v))
    for p in prims: p['attributes'] = {k: new[i] for k, i in p['attributes'].items()}; p['indices'] = new[p['indices']]
    for s in g['skins']: s['inverseBindMatrices'] = new[s['inverseBindMatrices']]
    e = 'KHR_mesh_quantization'; g |= dict(bufferViews=views, accessors=accessors, buffers=[dict(byteLength=len(body))], extensionsUsed=g.get('extensionsUsed', []) + [e], extensionsRequired=g.get('extensionsRequired', []) + [e])
    j = json.dumps(g, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    open(out, 'wb').write(struct.pack('<4sIIII', b'glTF', 2, 28 + len(j) + len(body), len(j), 0x4E4F534A) + j + struct.pack('<II', len(body), 0x004E4942) + body)

if __name__ == '__main__': compact(*sys.argv[sys.argv.index('--') + 1:][:2], color=(.539, .503, .423))      # c2bcae
