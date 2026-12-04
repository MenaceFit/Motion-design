# Arc de Triomphe, place de l'Étoile et Champs-Élysées : décor 3D ORIGINAL de la scène « arc » du Peintre Gentleman.
# Tout est construit par le code (proportions réelles du monument : 44,8 × 22,2 × 49,5 m, grande arche 14,6 × 29,2 m,
# arches latérales 8,4 × 18,7 m), aucune photo ni modèle importé. Rendu Cycles (processeur).
#
#   python3 arc_de_triomphe.py <dossier_sortie> [--res 1080x1920] [--samples 64] [--modes nuit,jour,masques,geo]
#
# Sorties : arc_nuit.png, arc_jour.png (décor), arc_masque.png (tout l'Arc), arc_avant.png (moitié de l'Arc devant le
# drapeau : pour que le drapeau passe DANS l'arche), arc_geo.json (points projetés à l'écran : arche, anneau de la
# place, voies de l'avenue, guirlandes des arbres, sommet de l'Arc) pour les animations dessinées par la page.
import bpy, bmesh, math, random, json, sys, os
from mathutils import Vector
from bpy_extras.object_utils import world_to_camera_view

A = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
OUT = A[0] if A and not A[0].startswith('--') else 'out'
opt = lambda k, d: A[A.index(k) + 1] if k in A else d
RX, RY = map(int, opt('--res', '1080x1920').split('x'))
SAMPLES = int(opt('--samples', '64'))
MODES = opt('--modes', 'nuit,jour,masques,geo').split(',')
os.makedirs(OUT, exist_ok=True)
random.seed(7)

# ------------------------------------------------------------------ outils
def nouveau():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.render.resolution_x, sc.render.resolution_y, sc.render.resolution_percentage = RX, RY, 100
    sc.render.film_transparent = False
    sc.view_settings.view_transform = 'AgX'
    for look in ('AgX - Medium High Contrast', 'Medium High Contrast'):
        try: sc.view_settings.look = look; break
        except Exception: pass
    return sc

def lisse(ob):
    for p in ob.data.polygons: p.use_smooth = True

def boite(nom, x0, x1, y0, y1, z0, z1, mat=None, parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
    ob = bpy.context.object; ob.name = nom; ob.scale = (x1 - x0, y1 - y0, z1 - z0)
    bpy.ops.object.transform_apply(location=True, scale=True)     # origine au (0,0,0) du monde : la position du maillage est absolue
    if mat: ob.data.materials.append(mat)
    if parent: ob.parent = parent
    return ob

def cylindre(nom, r, prof, loc, rot, mat=None, verts=64):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=prof, location=loc, rotation=rot)
    ob = bpy.context.object; ob.name = nom
    if mat: ob.data.materials.append(mat)
    return ob

def modele(ob):
    """Fige position/échelle dans le maillage et range l'objet hors du rendu : il sert de forme partagée."""
    bpy.context.view_layer.objects.active = ob; ob.select_set(True)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    ob.hide_render = True; ob.hide_viewport = True; return ob.data

def clone(nom, me, loc, rz=0.0):
    ob = bpy.data.objects.new(nom, me); ob.location = loc; ob.rotation_euler.z = rz
    bpy.context.collection.objects.link(ob); return ob

def soustraire(cible, outil):
    m = cible.modifiers.new('trou', 'BOOLEAN'); m.operation = 'DIFFERENCE'; m.solver = 'EXACT'; m.object = outil
    bpy.context.view_layer.objects.active = cible
    bpy.ops.object.modifier_apply(modifier=m.name)
    bpy.data.objects.remove(outil, do_unlink=True)

def noeuds(mat):
    mat.use_nodes = True
    nt = mat.node_tree
    for n in list(nt.nodes): nt.nodes.remove(n)
    return nt, nt.nodes, nt.links

# ------------------------------------------------------------------ matériaux
def mat_pierre(nom, base=(0.80, 0.70, 0.56), relief=0.0, joints=False):
    """Calcaire clair : variations de teinte, crasse dans les creux (AO), grain ; relief>0 = surface sculptée."""
    mat = bpy.data.materials.new(nom); nt, N, L = noeuds(mat)
    out = N.new('ShaderNodeOutputMaterial'); bs = N.new('ShaderNodeBsdfPrincipled')
    tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.35; nz.inputs['Detail'].default_value = 8
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (*[c * 0.82 for c in base], 1); cr.color_ramp.elements[1].color = (*base, 1)
    L.new(nz.outputs['Fac'], cr.inputs['Fac'])
    ao = N.new('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 1.6
    mix = N.new('ShaderNodeMix'); mix.data_type = 'RGBA'; mix.blend_type = 'MULTIPLY'; mix.inputs['Factor'].default_value = 0.55
    aor = N.new('ShaderNodeValToRGB'); aor.color_ramp.elements[0].color = (0.45, 0.42, 0.40, 1); aor.color_ramp.elements[1].color = (1, 1, 1, 1)
    L.new(ao.outputs['AO'], aor.inputs['Fac'])
    L.new(cr.outputs['Color'], mix.inputs['A']); L.new(aor.outputs['Color'], mix.inputs['B'])
    couleur = mix.outputs['Result']
    if joints:
        # appareillage : blocs de 1,6 × 0,62 m (coordonnée horizontale x+y : vaut pour les faces avant et de côté)
        sp = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sp.inputs['Vector'])
        hz = N.new('ShaderNodeMath'); hz.operation = 'ADD'; L.new(sp.outputs['X'], hz.inputs[0]); L.new(sp.outputs['Y'], hz.inputs[1])
        cv = N.new('ShaderNodeCombineXYZ'); L.new(hz.outputs['Value'], cv.inputs['X']); L.new(sp.outputs['Z'], cv.inputs['Y'])
        br = N.new('ShaderNodeTexBrick'); br.offset = 0.5; br.inputs['Scale'].default_value = 1.0
        br.inputs['Brick Width'].default_value = 1.6; br.inputs['Row Height'].default_value = 0.62; br.inputs['Mortar Size'].default_value = 0.035
        br.inputs['Mortar Smooth'].default_value = 0.3
        L.new(cv.outputs['Vector'], br.inputs['Vector'])
        jm = N.new('ShaderNodeMix'); jm.data_type = 'RGBA'; jm.blend_type = 'MULTIPLY'
        L.new(br.outputs['Fac'], jm.inputs['Factor']); L.new(couleur, jm.inputs['A']); jm.inputs['B'].default_value = (0.86, 0.83, 0.80, 1)
        couleur = jm.outputs['Result']
    L.new(couleur, bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.82
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.12 + relief
    nz2 = N.new('ShaderNodeTexNoise'); nz2.inputs['Scale'].default_value = 6 if not relief else 1.4; nz2.inputs['Detail'].default_value = 10
    L.new(tc.outputs['Object'], nz2.inputs['Vector'])
    if relief:
        vo = N.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 2.2
        L.new(tc.outputs['Object'], vo.inputs['Vector'])
        add = N.new('ShaderNodeMath'); add.operation = 'ADD'
        L.new(nz2.outputs['Fac'], add.inputs[0]); L.new(vo.outputs['Distance'], add.inputs[1])
        L.new(add.outputs['Value'], bump.inputs['Height'])
    elif joints:
        hj = N.new('ShaderNodeMath'); hj.operation = 'MULTIPLY_ADD'; hj.inputs[1].default_value = -0.6
        L.new(br.outputs['Fac'], hj.inputs[0]); L.new(nz2.outputs['Fac'], hj.inputs[2]); L.new(hj.outputs['Value'], bump.inputs['Height'])
    else:
        L.new(nz2.outputs['Fac'], bump.inputs['Height'])
    L.new(bump.outputs['Normal'], bs.inputs['Normal'])
    L.new(bs.outputs['BSDF'], out.inputs['Surface'])
    return mat

def mat_simple(nom, couleur, rough=0.6, metal=0.0, emission=None, force=0.0):
    mat = bpy.data.materials.new(nom); nt, N, L = noeuds(mat)
    out = N.new('ShaderNodeOutputMaterial'); bs = N.new('ShaderNodeBsdfPrincipled')
    bs.inputs['Base Color'].default_value = (*couleur, 1); bs.inputs['Roughness'].default_value = rough; bs.inputs['Metallic'].default_value = metal
    if emission:
        bs.inputs['Emission Color'].default_value = (*emission, 1); bs.inputs['Emission Strength'].default_value = force
    L.new(bs.outputs['BSDF'], out.inputs['Surface'])
    return mat

def mat_sol(nom, nuit):
    """Asphalte (mouillé la nuit : reflets des lumières)."""
    mat = bpy.data.materials.new(nom); nt, N, L = noeuds(mat)
    out = N.new('ShaderNodeOutputMaterial'); bs = N.new('ShaderNodeBsdfPrincipled'); tc = N.new('ShaderNodeTexCoord')
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 0.08; nz.inputs['Detail'].default_value = 6
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (0.035, 0.035, 0.04, 1); cr.color_ramp.elements[1].color = (0.09, 0.085, 0.085, 1)
    L.new(nz.outputs['Fac'], cr.inputs['Fac']); L.new(cr.outputs['Color'], bs.inputs['Base Color'])
    rr = N.new('ShaderNodeMapRange'); rr.inputs['To Min'].default_value = 0.12 if nuit else 0.55; rr.inputs['To Max'].default_value = 0.45 if nuit else 0.8
    L.new(nz.outputs['Fac'], rr.inputs['Value']); L.new(rr.outputs['Result'], bs.inputs['Roughness'])
    L.new(bs.outputs['BSDF'], out.inputs['Surface'])
    return mat

def mat_pave(nom):
    mat = bpy.data.materials.new(nom); nt, N, L = noeuds(mat)
    out = N.new('ShaderNodeOutputMaterial'); bs = N.new('ShaderNodeBsdfPrincipled'); tc = N.new('ShaderNodeTexCoord')
    vo = N.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value = 3.0; L.new(tc.outputs['Object'], vo.inputs['Vector'])
    cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color = (0.16, 0.15, 0.15, 1); cr.color_ramp.elements[1].color = (0.32, 0.30, 0.28, 1)
    L.new(vo.outputs['Color'], cr.inputs['Fac']); L.new(cr.outputs['Color'], bs.inputs['Base Color'])
    bs.inputs['Roughness'].default_value = 0.5
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.4; L.new(vo.outputs['Distance'], bump.inputs['Height']); L.new(bump.outputs['Normal'], bs.inputs['Normal'])
    L.new(bs.outputs['BSDF'], out.inputs['Surface'])
    return mat

def mat_facade(nom, nuit):
    """Pierre haussmannienne avec grille de fenêtres (allumées au hasard la nuit) ; balcons filants aux 2e et 5e étages."""
    mat = bpy.data.materials.new(nom); nt, N, L = noeuds(mat)
    out = N.new('ShaderNodeOutputMaterial'); bs = N.new('ShaderNodeBsdfPrincipled'); tc = N.new('ShaderNodeTexCoord')
    sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Object'], sep.inputs['Vector'])
    # coordonnée horizontale le long de la façade : x + y (les blocs sont orientés différemment, ça suffit à l'œil)
    hx = N.new('ShaderNodeMath'); hx.operation = 'ADD'; L.new(sep.outputs['X'], hx.inputs[0]); L.new(sep.outputs['Y'], hx.inputs[1])
    def frac_bande(entree, pas, a, b):
        d = N.new('ShaderNodeMath'); d.operation = 'DIVIDE'; d.inputs[1].default_value = pas; L.new(entree, d.inputs[0])
        f = N.new('ShaderNodeMath'); f.operation = 'FRACT'; L.new(d.outputs['Value'], f.inputs[0])
        g1 = N.new('ShaderNodeMath'); g1.operation = 'GREATER_THAN'; g1.inputs[1].default_value = a; L.new(f.outputs['Value'], g1.inputs[0])
        g2 = N.new('ShaderNodeMath'); g2.operation = 'LESS_THAN'; g2.inputs[1].default_value = b; L.new(f.outputs['Value'], g2.inputs[0])
        m = N.new('ShaderNodeMath'); m.operation = 'MULTIPLY'; L.new(g1.outputs['Value'], m.inputs[0]); L.new(g2.outputs['Value'], m.inputs[1])
        return m.outputs['Value'], d.outputs['Value']
    fx, ix = frac_bande(hx.outputs['Value'], 3.2, 0.28, 0.72)
    fz, iz = frac_bande(sep.outputs['Z'], 3.4, 0.22, 0.82)
    fen = N.new('ShaderNodeMath'); fen.operation = 'MULTIPLY'; L.new(fx, fen.inputs[0]); L.new(fz, fen.inputs[1])
    # au-dessus du rez-de-chaussée seulement (la façade commence à z=0 en coordonnées objet = sol)
    rdc = N.new('ShaderNodeMath'); rdc.operation = 'GREATER_THAN'; rdc.inputs[1].default_value = 4.5; L.new(sep.outputs['Z'], rdc.inputs[0])
    fen2 = N.new('ShaderNodeMath'); fen2.operation = 'MULTIPLY'; L.new(fen.outputs['Value'], fen2.inputs[0]); L.new(rdc.outputs['Value'], fen2.inputs[1])
    pierre = N.new('ShaderNodeRGB'); pierre.outputs[0].default_value = (0.78, 0.71, 0.60, 1) if not nuit else (0.62, 0.56, 0.50, 1)
    vitre = N.new('ShaderNodeRGB'); vitre.outputs[0].default_value = (0.05, 0.06, 0.08, 1)
    mixc = N.new('ShaderNodeMix'); mixc.data_type = 'RGBA'; L.new(fen2.outputs['Value'], mixc.inputs['Factor']); L.new(pierre.outputs[0], mixc.inputs['A']); L.new(vitre.outputs[0], mixc.inputs['B'])
    L.new(mixc.outputs['Result'], bs.inputs['Base Color'])
    rough = N.new('ShaderNodeMix'); rough.data_type = 'FLOAT'; L.new(fen2.outputs['Value'], rough.inputs['Factor']); rough.inputs['A'].default_value = 0.85; rough.inputs['B'].default_value = 0.08
    L.new(rough.outputs['Result'], bs.inputs['Roughness'])
    if True:
        # fenêtre allumée (la nuit ~45 %, à l'heure dorée ~15 %, plus faibles) : bruit sur l'indice (colonne, étage) -> environ 45 % allumées, teinte chaude variable
        cx_ = N.new('ShaderNodeMath'); cx_.operation = 'FLOOR'; L.new(ix, cx_.inputs[0])
        cz_ = N.new('ShaderNodeMath'); cz_.operation = 'FLOOR'; L.new(iz, cz_.inputs[0])
        comb = N.new('ShaderNodeCombineXYZ'); L.new(cx_.outputs['Value'], comb.inputs['X']); L.new(cz_.outputs['Value'], comb.inputs['Y'])
        wn = N.new('ShaderNodeTexWhiteNoise'); wn.noise_dimensions = '3D'; L.new(comb.outputs['Vector'], wn.inputs['Vector'])
        on = N.new('ShaderNodeMath'); on.operation = 'GREATER_THAN'; on.inputs[1].default_value = 0.55 if nuit else 0.85; L.new(wn.outputs['Value'], on.inputs[0])
        em = N.new('ShaderNodeMath'); em.operation = 'MULTIPLY'; L.new(on.outputs['Value'], em.inputs[0]); L.new(fen2.outputs['Value'], em.inputs[1])
        ems = N.new('ShaderNodeMath'); ems.operation = 'MULTIPLY'; ems.inputs[1].default_value = 6.0 if nuit else 2.5; L.new(em.outputs['Value'], ems.inputs[0])
        bs.inputs['Emission Color'].default_value = (1.0, 0.62, 0.28, 1)
        L.new(ems.outputs['Value'], bs.inputs['Emission Strength'])
    L.new(bs.outputs['BSDF'], out.inputs['Surface'])
    return mat

def mat_couronne(nom):
    """Couronne de platane en hiver : branches nues (surface trouée par un bruit), brun-gris."""
    mat = bpy.data.materials.new(nom); nt, N, L = noeuds(mat)
    out = N.new('ShaderNodeOutputMaterial'); bs = N.new('ShaderNodeBsdfPrincipled'); tc = N.new('ShaderNodeTexCoord')
    bs.inputs['Base Color'].default_value = (0.16, 0.12, 0.10, 1); bs.inputs['Roughness'].default_value = 0.9
    nz = N.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value = 3.0; nz.inputs['Detail'].default_value = 12
    L.new(tc.outputs['Object'], nz.inputs['Vector'])
    cr = N.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position = 0.5; cr.color_ramp.elements[1].position = 0.56
    cr.color_ramp.elements[0].color = (0, 0, 0, 1); cr.color_ramp.elements[1].color = (1, 1, 1, 1)
    L.new(nz.outputs['Fac'], cr.inputs['Fac']); L.new(cr.outputs['Color'], bs.inputs['Alpha'])
    L.new(bs.outputs['BSDF'], out.inputs['Surface'])
    return mat

# ------------------------------------------------------------------ l'Arc
W2, D2 = 22.41, 11.105                    # demi-largeur (x), demi-profondeur (y : +y = façade côté Champs-Élysées)
Y_DRAPEAU = 8.6                           # plan du grand drapeau (2,5 m derrière la façade de l'avenue)
def arc(M):
    pierre, relief = M['pierre'], M['relief']
    obs = []
    corps = boite('arc_corps', -W2, W2, -D2, D2, 1.2, 30.6, pierre)
    # grande arche (axe y) : rectangle jusqu'à la naissance (21,88 m) + demi-cercle (r 7,31)
    t1 = boite('t1', -7.31, 7.31, -D2 - 2, D2 + 2, 0, 21.88); soustraire(corps, t1)
    t2 = cylindre('t2', 7.31, 2 * D2 + 4, (0, 0, 21.88), (math.pi / 2, 0, 0), verts=96); soustraire(corps, t2)
    # arches latérales (axe x) : 8,44 m de large, 18,68 m de haut
    t3 = boite('t3', -W2 - 2, W2 + 2, -4.22, 4.22, 0, 14.46); soustraire(corps, t3)
    t4 = cylindre('t4', 4.22, 2 * W2 + 4, (0, 0, 14.46), (0, math.pi / 2, 0), verts=80); soustraire(corps, t4)
    obs.append(corps)
    # socle
    for sx in (-1, 1):
        x0, x1 = sorted((sx * (W2 + 0.6), sx * 7.31))
        for (y0, y1) in ((-D2 - 0.6, -4.22), (4.22, D2 + 0.6)):
            obs.append(boite('socle', x0, x1, y0, y1, 0, 1.2, pierre))
    # bandeau d'imposte (naissance de la grande arche) + corniche des arches latérales
    for (z0, z1, e) in ((21.5, 22.3, 0.35), (14.1, 14.8, 0.25)):
        for sx in (-1, 1):
            x0, x1 = sorted((sx * (W2 + e), sx * 7.31))
            for (y0, y1) in ((-D2 - e, -4.22), (4.22, D2 + e)):
                obs.append(boite('bandeau', x0, x1, y0, y1, z0, z1, pierre))
    # entablement : architrave, frise sculptée, grande corniche
    obs.append(boite('architrave', -W2 - 0.3, W2 + 0.3, -D2 - 0.3, D2 + 0.3, 30.6, 32.0, pierre))
    obs.append(boite('frise', -W2 - 0.15, W2 + 0.15, -D2 - 0.15, D2 + 0.15, 32.0, 35.2, relief))
    obs.append(boite('corniche', -W2 - 1.1, W2 + 1.1, -D2 - 1.1, D2 + 1.1, 35.2, 36.6, pierre))
    obs.append(boite('corniche2', -W2 - 0.6, W2 + 0.6, -D2 - 0.6, D2 + 0.6, 34.6, 35.2, pierre))
    # attique
    obs.append(boite('attique', -W2 + 0.2, W2 - 0.2, -D2 + 0.2, D2 - 0.2, 36.6, 48.7, pierre))
    obs.append(boite('attique_bande', -W2, W2, -D2, D2, 36.6, 38.0, pierre))
    obs.append(boite('couronnement', -W2 - 0.5, W2 + 0.5, -D2 - 0.5, D2 + 0.5, 48.7, 49.54, pierre))
    # boucliers de l'attique (cercles en relief) : 10 sur les grandes faces, 5 sur les petites
    obs += details(M)
    # panneaux sculptés (cadres + relief) au-dessus des groupes (grandes faces) et au-dessus des arches latérales
    for sy in (-1, 1):
        for sx in (-1, 1):
            cx = sx * (7.31 + (W2 - 7.31) / 2)
            ob = boite('panneau', cx - 4.6, cx + 4.6, sy * D2 - 0.2 if sy > 0 else sy * D2 - 0.25, sy * D2 + 0.25 if sy > 0 else sy * D2 + 0.2, 23.2, 29.6, relief); obs.append(ob)
            obs.append(boite('cadre', cx - 5.0, cx + 5.0, sy * D2 - 0.1, sy * D2 + 0.1, 22.8, 30.0, pierre))
    for sx in (-1, 1):
        obs.append(boite('panneau_lat', sx * W2 - 0.25, sx * W2 + 0.25, -6.5, 6.5, 22.6, 29.6, relief))
    # groupes sculptés devant les piliers (4 : 2 par grande face) : socle + figures (guerriers, génie ailé)
    for sy in (-1, 1):
        for sx in (-1, 1):
            cx = sx * (7.31 + (W2 - 7.31) / 2); cy = sy * (D2 + 1.3)
            obs.append(boite('socle_groupe', cx - 4.4, cx + 4.4, cy - 1.4, cy + 1.4, 1.2, 4.0, pierre))
            obs.append(boite('socle_corniche', cx - 4.6, cx + 4.6, cy - 1.6, cy + 1.6, 3.7, 4.05, pierre))
            obs += groupe(cx, cy, sy, M['sculpture'])
    # voûte à caissons (intérieur de la grande arche) : coque légèrement en retrait, matériau sculpté
    # (demi-cylindre SANS fonds : un cylindre plein bouchait l'arche d'un disque)
    n = 64; verts, faces, uvs = [], [], []
    for i in range(n + 1):
        t = math.pi * i / n
        verts += [(7.27 * math.cos(t), -D2 + 0.05, 21.88 + 7.27 * math.sin(t)), (7.27 * math.cos(t), D2 - 0.05, 21.88 + 7.27 * math.sin(t))]
    for i in range(n): faces.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
    me = bpy.data.meshes.new('voute'); me.from_pydata(verts, [], faces); uvl = me.uv_layers.new(name='UVMap')
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index; uvl.data[li].uv = ((vi // 2) / n, vi % 2)
    vo = bpy.data.objects.new('voute', me); bpy.context.collection.objects.link(vo)
    vo.data.materials.append(M['caissons']); obs.append(vo)
    for o in obs: o['arc'] = 1
    return obs

def forme(nom, centre, echelle, mat, rot=(0, 0, 0), sub=3, bosse=0.1):
    """Ellipsoïde lissé, légèrement bosselé (pierre sculptée)."""
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=1, location=centre, rotation=rot)
    o = bpy.context.object; o.name = nom; o.scale = echelle
    if bosse:
        tex = bpy.data.textures.get('ciseau') or bpy.data.textures.new('ciseau', 'CLOUDS'); tex.noise_scale = 0.22
        d = o.modifiers.new('d', 'DISPLACE'); d.texture = tex; d.strength = bosse; d.texture_coords = 'GLOBAL'; d.mid_level = 0.5
    lisse(o); o.data.materials.append(mat); return o

def membre(nom, p0, p1, r, mat):
    """Bras, jambe, épée : ellipsoïde allongé de p0 à p1."""
    p0, p1 = Vector(p0), Vector(p1); d = p1 - p0
    o = forme(nom, (p0 + p1) / 2, (r, r, d.length / 2), mat, sub=2, bosse=0.03)
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler(); return o

def groupe(cx, cy, sy, mat):
    """Groupe sculpté stylisé (lisible de loin) : 4 guerriers en bas, génie ailé au bras tendu en haut, drapé en fond."""
    Y = lambda dy: cy + sy * dy
    o = []
    o.append(forme('g_fond', (cx, Y(-0.5), 8.6), (3.3, 0.55, 3.0), mat, bosse=0.25))        # rochers / drapés qui lient le groupe au mur
    for (dx, dy, h, lx, rz) in ((-2.6, 0.1, 4.3, 0.72, 0.10), (-0.6, 0.35, 4.6, 0.85, -0.05), (1.6, 0.15, 4.2, 0.70, -0.18)):
        o.append(forme('g_corps', (cx + dx, Y(dy), 4.0 + h / 2), (lx, 0.6, h / 2), mat, rot=(0, rz, 0), bosse=0.12))
        tx = cx + dx - math.sin(rz) * h / 2
        o.append(forme('g_tete', (tx, Y(dy + 0.05), 4.0 + h + 0.35), (0.40, 0.40, 0.46), mat, sub=3, bosse=0.03))
        o.append(forme('g_epaules', (tx, Y(dy), 4.0 + h - 0.35), (lx * 1.25, 0.5, 0.42), mat, sub=2, bosse=0.04))
    # bras levés (le guerrier de gauche brandit une épée, celui du centre tient un bouclier)
    o.append(membre('g_bras', (cx - 2.9, Y(0.3), 7.9), (cx - 3.6, Y(0.4), 10.3), 0.2, mat))
    o.append(membre('g_epee', (cx - 3.6, Y(0.4), 10.2), (cx - 3.9, Y(0.4), 12.4), 0.07, mat))
    o.append(forme('g_bouclier', (cx - 0.9, Y(0.95), 6.4), (0.85, 0.12, 0.85), mat, rot=(math.radians(80), 0, 0), bosse=0.02))
    o.append(forme('g_accroupi', (cx + 3.1, Y(0.4), 5.0), (0.95, 0.6, 1.0), mat, bosse=0.12))
    o.append(forme('g_tete', (cx + 3.4, Y(0.5), 6.35), (0.38, 0.38, 0.44), mat, bosse=0.03))
    # génie ailé : penché en avant, bras tendu vers la gauche, ailes déployées
    o.append(forme('g_genie', (cx - 0.2, Y(-0.1), 12.9), (0.75, 0.5, 1.9), mat, rot=(0, math.radians(-16), 0), bosse=0.10))
    o.append(forme('g_cape', (cx + 0.9, Y(-0.4), 11.6), (1.5, 0.35, 1.6), mat, rot=(0, math.radians(20), 0), bosse=0.18))
    o.append(forme('g_tete', (cx - 0.85, Y(0.0), 15.15), (0.44, 0.42, 0.5), mat, bosse=0.03))
    o.append(membre('g_bras', (cx - 0.9, Y(0.1), 14.2), (cx - 3.5, Y(0.25), 15.9), 0.2, mat))
    o.append(membre('g_bras', (cx + 0.1, Y(0.1), 14.0), (cx + 1.4, Y(0.2), 12.6), 0.19, mat))
    for (dx, dz, ry, lx) in ((-1.8, 14.9, -32, 2.2), (1.7, 15.2, 28, 2.4)):
        o.append(forme('g_aile', (cx + dx, Y(-0.55), dz), (lx, 0.16, 0.85), mat, rot=(0, math.radians(ry), 0), bosse=0.06))
        o.append(forme('g_aile2', (cx + dx * 1.15, Y(-0.5), dz - 0.6), (lx * 0.8, 0.14, 0.5), mat, rot=(0, math.radians(ry * 1.3), 0), bosse=0.05))
    return o

def anneau(nom, r0, r1, z0, ax, plan, e0, e1, mat, n=72):
    """Demi-anneau mouluré autour d'une arche : rayons r0..r1, centre à la hauteur z0 ; plan 'y' (face avant/arrière, à y=e0..e1)
    ou 'x' (face de côté, à x=e0..e1) ; ax = position du centre le long de la face."""
    verts, faces = [], []
    for i in range(n + 1):
        t = math.pi * i / n
        for r in (r0, r1):
            u, z = ax + r * math.cos(t), z0 + r * math.sin(t)
            for e in (e0, e1): verts.append((u, e, z) if plan == 'y' else (e, u, z))
    for i in range(n):
        a, b = 4 * i, 4 * (i + 1)
        faces += [(a + 1, b + 1, b + 3, a + 3), (a + 2, a + 3, b + 3, b + 2), (a, a + 2, b + 2, b)]   # face, extrados, intrados
    me = bpy.data.meshes.new(nom); me.from_pydata(verts, [], faces); me.validate()
    o = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(o); o.data.materials.append(mat); return o

def details(M):
    """Modénature : modillons, denticules, moulures de l'attique, boucliers, archivoltes, clés, Victoires des écoinçons
    (faces visibles depuis la caméra : avant +y et côté -x)."""
    pierre, sculpt = M['pierre'], M['sculpture']
    o = []
    me_mod = modele(boite('modillon_m', -0.16, 0.16, 0, 0.45, 34.75, 35.2, pierre))
    me_mod_x = modele(boite('modillon_mx', -0.45, 0, -0.16, 0.16, 34.75, 35.2, pierre))
    me_den = modele(boite('denticule_m', -0.1, 0.1, 0, 0.5, 48.35, 48.7, pierre))
    me_den_x = modele(boite('denticule_mx', -0.5, 0, -0.1, 0.1, 48.35, 48.7, pierre))
    x = -W2 - 0.8
    while x <= W2 + 0.8: o.append(clone('modillon', me_mod, (x, D2 + 0.6, 0))); x += 0.85
    y = -D2 - 0.8
    while y <= D2 + 0.8: o.append(clone('modillon', me_mod_x, (-W2 - 0.6, y, 0))); y += 0.85
    x = -W2
    while x <= W2: o.append(clone('denticule', me_den, (x, D2 - 0.2, 0))); x += 0.45
    y = -D2
    while y <= D2: o.append(clone('denticule', me_den_x, (-W2 + 0.2, y, 0))); y += 0.45
    # attique : deux moulures qui encadrent la bande des boucliers + bandeau d'inscription
    for (z0, z1, e) in ((39.6, 39.95, 0.18), (45.5, 45.85, 0.18), (38.0, 38.35, 0.12)):
        o.append(boite('moulure_attique', -W2 + 0.2 - e, W2 - 0.2 + e, -D2 + 0.2 - e, D2 - 0.2 + e, z0, z1, pierre))
    # boucliers : disque bombé + bourrelet + umbo, 10 sur la face avant, 5 sur le côté
    def bouclier(c, rot):
        o.append(forme('bouclier', c, (1.0, 1.0, 0.16), pierre, rot=rot, sub=3, bosse=0))
        bpy.ops.mesh.primitive_torus_add(major_radius=1.0, minor_radius=0.11, location=c, rotation=rot); t = bpy.context.object
        t.data.materials.append(pierre); lisse(t); o.append(t)
        o.append(forme('umbo', c, (0.32, 0.32, 0.26), pierre, rot=rot, sub=2, bosse=0))
    for k in range(10):
        bouclier((-W2 + 2.2 + k * (2 * W2 - 4.4) / 9, D2 - 0.2, 42.7), (math.pi / 2, 0, 0))
    for k in range(5):
        bouclier((-W2 + 0.2, -D2 + 2.2 + k * (2 * D2 - 4.4) / 4, 42.7), (0, math.pi / 2, 0))
    # archivoltes moulurées (deux ressauts) + clés de voûte
    o.append(anneau('archivolte', 7.31, 8.05, 21.88, 0, 'y', D2, D2 + 0.22, pierre))
    o.append(anneau('archivolte2', 8.05, 8.35, 21.88, 0, 'y', D2, D2 + 0.10, pierre))
    o.append(boite('cle', -0.75, 0.75, D2, D2 + 0.45, 28.7, 30.6, sculpt))
    o.append(anneau('archivolte_lat', 4.22, 4.75, 14.46, 0, 'x', -W2 - 0.18, -W2, pierre))
    o.append(boite('cle_lat', -W2 - 0.35, -W2, -0.5, 0.5, 18.2, 19.4, sculpt))
    # Victoires ailées couchées sur l'extrados de la grande arche (écoinçons), face avant
    for s_ in (-1, 1):
        th = math.radians(36)
        c = (s_ * 9.05 * math.cos(th), D2 + 0.25, 21.88 + 9.05 * math.sin(th))
        o.append(forme('victoire', c, (2.5, 0.28, 0.55), sculpt, rot=(0, s_ * math.radians(54), 0), bosse=0.06))
        o.append(forme('victoire_tete', (c[0] - s_ * 1.55, D2 + 0.32, c[2] + 2.05), (0.36, 0.25, 0.4), sculpt, bosse=0))
        o.append(forme('victoire_aile', (c[0] + s_ * 0.3, D2 + 0.2, c[2] + 1.5), (1.7, 0.14, 0.6), sculpt, rot=(0, s_ * math.radians(-18), 0), bosse=0.05))
        o.append(membre('victoire_trompe', (c[0] - s_ * 1.7, D2 + 0.42, c[2] + 2.0), (c[0] - s_ * 3.6, D2 + 0.42, c[2] + 2.5), 0.09, sculpt))
    # pilastres d'angle (léger ressaut vertical aux angles des piliers) : lit la verticale de l'Arc
    for (x0, x1, y0, y1) in ((-W2 - 0.12, -W2 + 1.6, D2 - 1.6, D2 + 0.12),):
        o.append(boite('angle', x0, x1, y0, y1, 1.2, 30.6, pierre))
    return o

def mat_caissons(nom):
    """Caissons à rosaces : grille en relief (briques) sur la voûte."""
    mat = bpy.data.materials.new(nom); nt, N, L = noeuds(mat)
    out = N.new('ShaderNodeOutputMaterial'); bs = N.new('ShaderNodeBsdfPrincipled'); tc = N.new('ShaderNodeTexCoord')
    br = N.new('ShaderNodeTexBrick'); br.inputs['Scale'].default_value = 1.0; br.offset = 0.0
    br.inputs['Brick Width'].default_value = 0.9; br.inputs['Row Height'].default_value = 0.9; br.inputs['Mortar Size'].default_value = 0.12
    br.inputs['Color1'].default_value = (0.74, 0.67, 0.56, 1); br.inputs['Color2'].default_value = (0.70, 0.63, 0.53, 1); br.inputs['Mortar'].default_value = (0.45, 0.40, 0.34, 1)
    L.new(tc.outputs['UV'], br.inputs['Vector'])
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (30, 14, 1); L.new(tc.outputs['UV'], mp.inputs['Vector']); L.new(mp.outputs['Vector'], br.inputs['Vector'])
    L.new(br.outputs['Color'], bs.inputs['Base Color']); bs.inputs['Roughness'].default_value = 0.85
    bump = N.new('ShaderNodeBump'); bump.inputs['Strength'].default_value = 0.8; L.new(br.outputs['Fac'], bump.inputs['Height']); L.new(bump.outputs['Normal'], bs.inputs['Normal'])
    L.new(bs.outputs['BSDF'], out.inputs['Surface'])
    return mat

# ------------------------------------------------------------------ la ville
AV_X = 18.0                 # demi-largeur de la chaussée des Champs-Élysées
def ville(M, nuit):
    obs = []
    sol = boite('sol', -3000, 3000, -3000, 3000, -1, 0, M['sol']); obs.append(sol)
    # îlot pavé autour de l'Arc + trottoir circulaire
    cylindre('ilot', 38, 0.12, (0, 0, 0.06), (0, 0, 0), M['pave'], 128)
    obs.append(cylindre('trottoir_anneau', 120, 0.1, (0, 0, 0.04), (0, 0, 0), M['trottoir'], 160))
    obs.append(cylindre('chaussee_anneau', 106, 0.11, (0, 0, 0.05), (0, 0, 0), M['sol'], 160))
    # marquages : pointillés blancs sur l'anneau
    me_m = modele(boite('marquage_modele', -0.12, 0.12, -1.6, 1.6, 0.11, 0.13, M['blanc']))
    for r in (60, 80):
        for k in range(0, 360, 4):
            a = math.radians(k); obs.append(clone('marquage', me_m, (r * math.cos(a), r * math.sin(a), 0), a))
    # immeubles autour de l'Étoile : 12 avenues (une tous les 30°) ; les Champs-Élysées vers +y (90°)
    def bloc(cx, cy, ang, larg, prof, h):
        b = boite('immeuble', -larg / 2, larg / 2, -prof / 2, prof / 2, 0, h, M['facade']); b.location = (cx, cy, 0); b.rotation_euler.z = ang
        t = boite('toit', -larg / 2 - 0.3, larg / 2 + 0.3, -prof / 2 - 0.3, prof / 2 + 0.3, h, h + 0.8, M['toit']); t.location = (cx, cy, 0); t.rotation_euler.z = ang
        bpy.ops.mesh.primitive_cube_add(size=1); m = bpy.context.object; m.name = 'mansarde'
        m.scale = (larg, prof * 0.8, 5.5); bpy.ops.object.transform_apply(scale=True)
        for v in m.data.vertices:
            if v.co.z > 0: v.co.y *= 0.45
        m.location = (cx, cy, h + 0.8 + 2.75); m.rotation_euler.z = ang; m.data.materials.append(M['toit'])
        return [b, t, m]
    for k in range(12):
        a0 = math.radians(90 + 30 * k)
        for j in range(-2, 3):              # 5 immeubles entre deux avenues
            a = a0 + math.radians(15) + math.radians(j * 4.6)
            r = 150
            obs += bloc(r * math.cos(a), r * math.sin(a), a + math.pi / 2, 12.5, 26, random.uniform(22, 25))
    # Champs-Élysées : immeubles de part et d'autre, arbres (2 rangées par côté), réverbères
    lumieres_r, lumieres_b = [], []
    me_tronc = modele(cylindre('tronc_modele', 0.32, 7.5, (0, 0, 3.75), (0, 0, 0), M['tronc'], 10))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=1, location=(0, 0, 11.0)); c = bpy.context.object
    c.scale = (4.2, 4.2, 5.2); c.data.materials.append(M['couronne']); me_cour = modele(c)
    me_lamp = modele(cylindre('lampadaire_modele', 0.12, 4.6, (0, 0, 2.3), (0, 0, 0), M['fonte'], 8))
    bpy.ops.mesh.primitive_uv_sphere_add(radius=0.38, location=(0, 0, 4.8)); lp = bpy.context.object; lp.data.materials.append(M['lanterne']); me_lant = modele(lp)
    for k in range(0, 360, 5):
        a = math.radians(k)
        if min((k - (90 + 30 * j)) % 360 for j in range(12)) < 7 or min((90 + 30 * j - k) % 360 for j in range(12)) < 7: continue   # pas devant les avenues
        x, y = 113 * math.cos(a), 113 * math.sin(a)
        obs.append(clone('tronc', me_tronc, (x, y, 0))); obs.append(clone('couronne', me_cour, (x, y, 0), random.uniform(0, 6)))
        for _ in range(46):
            u, v = random.uniform(0, 2 * math.pi), random.uniform(-1, 1); rr = random.uniform(0.55, 1.0)
            p = (x + math.cos(u) * math.sqrt(1 - v * v) * 4.0 * rr, y + math.sin(u) * math.sqrt(1 - v * v) * 4.0 * rr, 11.0 + v * 5.0 * rr)
            (lumieres_b if random.random() < 0.12 else lumieres_r).append(p)
    for sx in (-1, 1):
        y = 140
        while y < 1500:
            L_ = random.uniform(18, 30)
            obs += bloc(sx * 52, y + L_ / 2, 0, 30, L_ - 0.6, random.uniform(22, 25))
            y += L_
        for rang in (24.5, 31.0):
            for y in range(132, 1400, 11):
                x = sx * rang + random.uniform(-0.3, 0.3)
                obs.append(clone('tronc', me_tronc, (x, y, 0))); obs.append(clone('couronne', me_cour, (x, y, 0), random.uniform(0, 6)))
                # guirlandes : points lumineux dans la couronne (rouges, quelques blancs)
                for _ in range(46):
                    u, v = random.uniform(0, 2 * math.pi), random.uniform(-1, 1)
                    rr = random.uniform(0.55, 1.0)
                    p = (x + math.cos(u) * math.sqrt(1 - v * v) * 4.0 * rr, y + math.sin(u) * math.sqrt(1 - v * v) * 4.0 * rr, 11.0 + v * 5.0 * rr)
                    (lumieres_b if random.random() < 0.12 else lumieres_r).append(p)
        for y in range(130, 1400, 24):
            x = sx * (AV_X + 0.8)
            obs.append(clone('lampadaire', me_lamp, (x, y, 0))); obs.append(clone('lanterne', me_lant, (x, y, 0)))
    # guirlandes en instances (un sommet = une ampoule) : léger pour le rendu
    def semis(nom, pts, mat, r):
        me = bpy.data.meshes.new(nom); me.from_pydata(pts, [], []); ob = bpy.data.objects.new(nom, me); bpy.context.collection.objects.link(ob)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r, location=(0, 0, 0)); amp = bpy.context.object; amp.name = nom + '_ampoule'   # (décalage relatif = 0 : une ampoule pile sur chaque sommet)
        amp.data.materials.append(mat); amp.parent = ob; ob.instance_type = 'VERTS'
        return ob
    semis('guirlandes_rouges', lumieres_r, M['led_rouge'], 0.16)
    semis('guirlandes_blanches', lumieres_b, M['led_blanche'], 0.14)
    return lumieres_r, lumieres_b

# ------------------------------------------------------------------ ciel, lumières, caméra
def ciel(nuit):
    w = bpy.data.worlds.new('ciel'); bpy.context.scene.world = w; w.use_nodes = True
    nt = w.node_tree; N, L = nt.nodes, nt.links
    for n in list(N): N.remove(n)
    out = N.new('ShaderNodeOutputWorld'); bg = N.new('ShaderNodeBackground'); tc = N.new('ShaderNodeTexCoord')
    sep = N.new('ShaderNodeSeparateXYZ'); L.new(tc.outputs['Generated'], sep.inputs['Vector'])
    cr = N.new('ShaderNodeValToRGB')
    els = cr.color_ramp.elements
    # (coordonnée « Generated » du monde = direction du regard : z de 0 à l'horizon à 1 au zénith)
    if nuit:   # heure bleue : horizon rose-orangé (lueur de la ville), violet, zénith bleu nuit
        els[0].position = 0.0; els[0].color = (0.55, 0.24, 0.30, 1)
        els[1].position = 0.55; els[1].color = (0.006, 0.010, 0.045, 1)
        e = els.new(0.08); e.color = (0.20, 0.10, 0.30, 1)
        e = els.new(0.25); e.color = (0.035, 0.04, 0.14, 1)
        bg.inputs['Strength'].default_value = 0.9
    else:      # heure dorée : horizon pêche-orangé, rose poudré, zénith bleu profond
        els[0].position = 0.0; els[0].color = (1.0, 0.52, 0.26, 1)
        els[1].position = 0.62; els[1].color = (0.06, 0.13, 0.42, 1)
        e = els.new(0.07); e.color = (0.95, 0.55, 0.42, 1)
        e = els.new(0.20); e.color = (0.52, 0.42, 0.62, 1)
        e = els.new(0.36); e.color = (0.20, 0.30, 0.62, 1)
        bg.inputs['Strength'].default_value = 0.62
    L.new(sep.outputs['Z'], cr.inputs['Fac']); L.new(cr.outputs['Color'], bg.inputs['Color']); L.new(bg.outputs['Background'], out.inputs['Surface'])

def spot(loc, vise, energie, couleur, angle, flou=0.6, taille=1.5):
    bpy.ops.object.light_add(type='SPOT', location=loc)
    o = bpy.context.object; o.data.energy = energie; o.data.color = couleur; o.data.spot_size = math.radians(angle); o.data.spot_blend = flou
    o.data.shadow_soft_size = taille
    d = Vector(vise) - o.location; o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler(); return o

def lumieres(nuit):
    if nuit:
        # éclairage public du monument : projecteurs dorés lointains (ensemble) + projecteurs rasants au pied des façades
        # (dégradé du bas vers le haut, ombres portées vers le haut sous les corniches et les sculptures) + voûte lumineuse
        or_ = (1.0, 0.64, 0.30)
        for (x, y, p) in ((-30, 40, 0.75e5), (30, 40, 0.6e5), (-48, 10, 0.6e5), (-14, -46, 0.6e5)):
            spot((x, y, 0.5), (0, 0, 24), p, or_, 48)
        chaud = (1.0, 0.60, 0.27)
        for x in (-21.2, -8.4, 8.4, 21.2):                   # rasants le long des piliers, à côté des groupes sculptés
            spot((x, D2 + 1.0, 0.3), (x, D2, 36), 2.4e4, chaud, 30, 0.5, 0.3)
        for cx in (-14.86, 14.86):                           # chaque groupe sculpté éclairé d'en bas, de loin (socle non brûlé)
            spot((cx, D2 + 8.0, 0.3), (cx, D2 + 1.3, 11.0), 2.2e4, chaud, 36, 0.6, 0.6)
        for y in (-7.5, 7.5):                                # rasants, façade de côté
            spot((-W2 - 1.0, y, 0.3), (-W2, y, 36), 1.8e4, chaud, 30, 0.5, 0.3)
        bpy.ops.object.light_add(type='POINT', location=(0, 1.5, 23.5)); v = bpy.context.object   # sous la voûte
        v.data.energy = 6.0e3; v.data.color = (1.0, 0.60, 0.28); v.data.shadow_soft_size = 2.0
        bpy.ops.object.light_add(type='SUN', location=(0, 0, 100)); lune = bpy.context.object
        lune.data.energy = 0.1; lune.data.color = (0.55, 0.65, 1.0); lune.rotation_euler = (math.radians(55), 0, math.radians(200))
    else:
        # fin d'après-midi d'hiver (« heure dorée ») : soleil très bas, orangé, venant de la droite de la caméra
        # -> façade de l'avenue dorée, ombres longues des sculptures et des arbres, côté gauche dans l'ombre bleutée
        bpy.ops.object.light_add(type='SUN', location=(0, 0, 100)); sun = bpy.context.object
        sun.data.energy = 3.8; sun.data.color = (1.0, 0.52, 0.24); sun.data.angle = math.radians(1.5)
        sun.rotation_euler = (math.radians(78), 0, math.radians(136))   # vient de la droite (+x, +y) : relief rasant sur la façade

# cadrage réglé avec scripts de sonde : Arc en x 46-555 / y 198-813 (1080×1920), arche en x 184-333 (colonne libre
# à gauche des panneaux), sommet sous l'en-tête de TikTok, Champs-Élysées qui partent vers la droite
CAM = {'pos': (-40.0, 95.0, 16.0), 'vise': (-2.0, 0.0, 16.0), 'focale': 35.0, 'shift': (0.2, -0.32)}
def camera():
    bpy.ops.object.camera_add(location=CAM['pos']); cam = bpy.context.object
    d = Vector(CAM['vise']) - Vector(CAM['pos']); cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = CAM['focale']; cam.data.sensor_fit = 'HORIZONTAL'; cam.data.sensor_width = 36
    cam.data.shift_x, cam.data.shift_y = CAM['shift']
    bpy.context.scene.camera = cam
    return cam

def materiaux(nuit):
    return {
        'pierre': mat_pierre('pierre', joints=True), 'relief': mat_pierre('relief', relief=0.55), 'caissons': mat_caissons('caissons'),
        'sculpture': mat_pierre('sculpture', base=(0.84, 0.75, 0.62)),
        'sol': mat_sol('asphalte', nuit), 'pave': mat_pave('pave'), 'trottoir': mat_simple('trottoir', (0.36, 0.35, 0.34), 0.7),
        'blanc': mat_simple('marquage', (0.8, 0.8, 0.8), 0.5), 'facade': mat_facade('facade', nuit), 'toit': mat_simple('zinc', (0.17, 0.19, 0.23), 0.35, 0.6),
        'tronc': mat_simple('tronc', (0.10, 0.08, 0.07), 0.9), 'couronne': mat_couronne('couronne'), 'fonte': mat_simple('fonte', (0.03, 0.05, 0.04), 0.4, 0.5),
        'lanterne': mat_simple('lanterne', (1, 0.9, 0.7), 0.2, 0, (1.0, 0.72, 0.4), 40 if nuit else 12.0),
        'led_rouge': mat_simple('led_rouge', (0.6, 0.02, 0.03), 0.3, 0, (1.0, 0.05, 0.08), 70 if nuit else 14),
        'led_blanche': mat_simple('led_blanche', (0.9, 0.9, 0.9), 0.3, 0, (1.0, 0.85, 0.7), 60 if nuit else 12),
    }

def construire(nuit):
    random.seed(7)               # mêmes arbres, mêmes immeubles sur toutes les images (jour, nuit, masques, géométrie)
    sc = nouveau()
    M = materiaux(nuit)
    a = arc(M)
    lr, lb = ville(M, nuit)
    ciel(nuit); lumieres(nuit); cam = camera()
    return sc, cam, a, lr, lb

def rendre(sc, chemin, samples, debruiter=True):
    sc.cycles.samples = samples
    sc.cycles.use_denoising = debruiter
    sc.cycles.use_adaptive_sampling = True
    sc.render.filepath = chemin
    sc.render.image_settings.file_format = 'PNG'
    bpy.ops.render.render(write_still=True)

# ------------------------------------------------------------------ masques : l'Arc entier, et sa moitié devant le drapeau
def masques(sc, arc_obs):
    noir = mat_simple('noir', (0, 0, 0), 1.0)
    def emission(nom, cote=None):
        mat = bpy.data.materials.new(nom); nt, N, L = noeuds(mat)
        out = N.new('ShaderNodeOutputMaterial'); em = N.new('ShaderNodeEmission'); em.inputs['Strength'].default_value = 1.0
        if cote is None: em.inputs['Color'].default_value = (1, 1, 1, 1)
        else:   # blanc là où y > Y_DRAPEAU (partie de l'Arc entre la caméra et le drapeau suspendu dans l'arche)
            geo = N.new('ShaderNodeNewGeometry'); sep = N.new('ShaderNodeSeparateXYZ'); L.new(geo.outputs['Position'], sep.inputs['Vector'])
            gt = N.new('ShaderNodeMath'); gt.operation = 'GREATER_THAN'; gt.inputs[1].default_value = Y_DRAPEAU; L.new(sep.outputs['Y'], gt.inputs[0])
            L.new(gt.outputs['Value'], em.inputs['Strength'])
        L.new(em.outputs['Emission'], out.inputs['Surface']); return mat
    blanc, moitie = emission('blanc'), emission('moitie', True)
    sc.world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0
    for o in bpy.data.objects:
        if o.type == 'LIGHT': o.hide_render = True
    sc.view_settings.view_transform = 'Standard'
    try: sc.view_settings.look = 'None'
    except Exception: pass
    sc.cycles.max_bounces = 0
    for nom, mat_arc in (('arc_masque.png', blanc), ('arc_avant.png', moitie)):
        for o in bpy.data.objects:
            if o.type != 'MESH': continue
            if not o.material_slots: o.data.materials.append(noir)
            for sl in o.material_slots: sl.link = 'OBJECT'; sl.material = mat_arc if o.get('arc') else noir
        rendre(sc, os.path.join(OUT, nom), 4, False)

# ------------------------------------------------------------------ géométrie projetée (animations de la page)
def geo(sc, cam, lr, lb):
    bpy.context.view_layer.update()      # sinon la matrice de la caméra n'est pas encore calculée : projections fausses
    def p2(v):
        c = world_to_camera_view(sc, cam, Vector(v)); return [round(c.x * RX, 1), round((1 - c.y) * RY, 1)] if c.z > 0 else None
    # drapeau : suspendu juste derrière la façade de l'avenue (vu de trois quarts, au milieu de l'arche il passait à moitié
    # derrière le pilier), de la clé de voûte presque jusqu'au sol
    drapeau = {'haut_g': p2((-6.1, Y_DRAPEAU, 28.3)), 'haut_d': p2((6.1, Y_DRAPEAU, 28.3)), 'bas_g': p2((-6.1, Y_DRAPEAU, 3.4)), 'bas_d': p2((6.1, Y_DRAPEAU, 3.4))}
    # arche (façade côté avenue) : contour de l'ouverture
    arche = [p2((-7.31, D2, 0))] + [p2((-7.31 * math.cos(t), D2, 21.88 + 7.31 * math.sin(t))) for t in [i * math.pi / 24 for i in range(25)]] + [p2((7.31, D2, 0))]
    # anneau de la place (traînées des voitures qui tournent) : 3 voies, 120 points chacune, z = 0,7 m (phares)
    anneaux = []
    for r in (66, 78, 92):
        pts = [p2((r * math.cos(t), r * math.sin(t), 0.7)) for t in [i * 2 * math.pi / 120 for i in range(120)]]
        anneaux.append({'r': r, 'pts': pts, 'derriere': [math.sin(i * 2 * math.pi / 120) < -0.0 for i in range(120)]})
    # Champs-Élysées : 4 voies (2 montantes, 2 descendantes) du bord de la place jusqu'au loin
    voies = []
    for x in (-12, -6, 6, 12):
        voies.append({'x': x, 'pts': [p2((x, y, 0.7)) for y in range(120, 1300, 20)]})
    # toutes les ampoules projetées, on garde celles à l'écran (au plus 520 rouges et 140 blanches, réparties au hasard)
    vis = lambda pts: [p for p in (p2(v) for v in pts) if p and 0 <= p[0] <= RX and 0 <= p[1] <= RY]
    pts_r, pts_b = vis(lr), vis(lb)
    random.seed(3); pts_r = random.sample(pts_r, min(520, len(pts_r))); pts_b = random.sample(pts_b, min(140, len(pts_b)))
    sommet = p2((0, 0, 49.6))
    bbox = [p2((x, y, z)) for x in (-W2, W2) for y in (-D2, D2) for z in (0, 49.6)]
    xs = [p[0] for p in bbox if p]; ys = [p[1] for p in bbox if p]
    data = {'taille': [RX, RY], 'drapeau': drapeau, 'arche': arche, 'anneaux': anneaux, 'voies': voies, 'guirlandes': {'rouges': pts_r, 'blanches': pts_b},
            'sommet': sommet, 'arc_bbox': [min(xs), min(ys), max(xs), max(ys)], 'camera': CAM}
    with open(os.path.join(OUT, 'arc_geo.json'), 'w') as f: json.dump(data, f)
    print('géométrie projetée :', os.path.join(OUT, 'arc_geo.json'), 'Arc :', data['arc_bbox'], 'sommet', sommet)

if __name__ == '__main__':
    import time
    for mode in MODES:
        t0 = time.time()
        if mode in ('nuit', 'jour'):
            sc, cam, a, lr, lb = construire(mode == 'nuit')
            rendre(sc, os.path.join(OUT, f'arc_{mode}.png'), SAMPLES)
        elif mode == 'masques':
            sc, cam, a, lr, lb = construire(True)
            masques(sc, a)
        elif mode == 'geo':
            sc, cam, a, lr, lb = construire(True)
            geo(sc, cam, lr, lb)
        print(f'{mode} : {time.time() - t0:.0f} s')
