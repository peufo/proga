"""Export d'un avatar pour l'app : des pièces attachées au squelette commun, dans un seul GLB léger.
Importé par stickman.py et mannequins.py."""
import bpy, math, os, tempfile
import numpy as np
from compact import compact

def rgb(h):      # couleur hexadécimale -> linéaire
    c = np.array([int(h[i:i+2], 16) / 255 for i in (0, 2, 4)]); return np.where(c > .04045, ((c + .055) / 1.055) ** 2.4, c / 12.92)

def material(name, color, rough=.6, glow=0):
    """Matière simple : ni métal ni vernis, que l'app afficherait mal sans décor à refléter."""
    m = bpy.data.materials.new(name); m.use_nodes = True; b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*color, 1); b.inputs['Roughness'].default_value = rough
    if glow: b.inputs['Emission Color'].default_value = (*color, 1); b.inputs['Emission Strength'].default_value = glow
    return m

def grain(light, dark, w=128, h=256):
    """Veinage du bois, qui se répète sans couture : bruit étiré dans le sens de la hauteur."""
    f = np.fft.fft2(np.random.default_rng(4).normal(size=(h, w))); y, x = np.fft.fftfreq(h) * h, np.fft.fftfreq(w) * w
    n = np.fft.ifft2(f * np.exp(-(x / 7) ** 2 - (y[:, None] / 2.2) ** 2)).real; n = np.clip((n / n.std() + 1.1) / 2.2, 0, 1)[..., None]
    c = np.array([[int(k[i:i+2], 16) / 255 for i in (0, 2, 4)] for k in (dark, light)]); px = c[0] + (c[1] - c[0]) * n
    im = bpy.data.images.new('grain', w, h); im.pixels.foreach_set(np.dstack([px, np.ones((h, w))]).astype(np.float32).ravel())
    im.filepath_raw = os.path.join(tempfile.mkdtemp(), f'{light}-{dark}.png'); im.file_format = 'PNG'; im.save(); return im

def wood(name, light, dark, rough=.6):
    m = material(name, (1, 1, 1), rough); nt = m.node_tree; t = nt.nodes.new('ShaderNodeTexImage'); t.image = grain(light, dark)
    nt.links.new(t.outputs['Color'], next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED').inputs['Base Color']); return m

def wrap(me, axis):
    """UV en cylindre autour de `axis`, sans couture visible : le veinage suit la pièce."""
    k = 'xyz'.index(axis); i, j = [a for a in range(3) if a != k]; co = np.array([v.co for v in me.vertices]); c = (co.min(0) + co.max(0)) / 2
    u = np.arctan2(co[:, j] - c[j], co[:, i] - c[i]) / (2 * math.pi); uv = me.uv_layers.new(name='uv').data
    for p in me.polygons:
        q = u[list(p.vertices)]; q = np.where(q.max() - q < .5, q, q + 1)
        for l, a, v in zip(p.loop_indices, q, p.vertices): uv[l].uv = (a, co[v, k] * 1.5)

def lighten(o, density):
    """Réduit la pièce à `density` triangles par m², sans descendre sous une forme lisible."""
    whole = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; n = sum(len(p.vertices) - 2 for p in whole.polygons)      # épaisseur et lissage compris
    goal = max(80, density * sum(p.area for p in o.data.polygons))
    if n > goal: d = o.modifiers.new('d', 'DECIMATE'); d.ratio = goal / n
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me

def export(pieces, out):
    """pieces : (objet au repos, poids) où poids est un os, ou un dictionnaire os -> valeurs par sommet."""
    arm = bpy.data.objects['skeleton']
    for p in arm.pose.bones: p.matrix_basis.identity()
    for o, w in pieces:
        for b, v in (w if isinstance(w, dict) else {w: np.ones(len(o.data.vertices))}).items():
            g = o.vertex_groups.new(name=b)
            for i, x in enumerate(v):
                if x > 0: g.add([i], float(x), 'REPLACE')
        o.data.shade_smooth()
    keep = [o for o, _ in pieces]
    for o in list(bpy.data.objects):
        if o not in keep and o != arm: bpy.data.objects.remove(o)
    bpy.ops.object.select_all(action='DESELECT')
    for o in keep: o.select_set(True)
    body = keep[0]; bpy.context.view_layer.objects.active = body
    if len(keep) > 1: bpy.ops.object.join()
    body.name = body.data.name = 'body'; body.parent = arm; body.modifiers.new('skeleton', 'ARMATURE').object = arm; arm.select_set(True); arm.hide_set(False)
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(out), export_format='GLB', use_selection=True, export_animations=False, export_morph=False, export_extras=False,
                              export_vertex_color='NONE', export_rest_position_armature=True, export_image_format='JPEG', export_image_quality=80)
    compact(out, out); print('OK', out, sum(len(p.vertices) - 2 for p in body.data.polygons), 'triangles', round(os.path.getsize(out) / 1024), 'Ko')
