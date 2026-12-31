"""La géométrie commune aux modèles des décors (#4335) : les axes, le front de la recette, les axes d'une primitive de
la recette, les coins d'un carré, les deux côtés d'un axe, la boîte et le cylindre d'une primitive en `Vector`,
l'apothème d'un cylindre et les bouts de son axe, le rampant d'un prisme et le point sous lui, le
repère normal à un axe, le point d'une boîte de la recette compté en demi-côtés, le cap d'un azimut, le vecteur d'un
plan à un angle, les normales d'une tangente, le point d'un chemin à une hauteur, la courbe lissée par des points, le
facteur d'un relief, l'anneau régulier, la section bosselée et la coque close d'une suite d'anneaux ; les pièces que
les familles partagent
(coque bosselée, pièce fuselée, bête et peau soudée, pièce équarrie, planche, planche rampante, pièce profilée, son profil de poteau à chanfreins arrêtés
et la pièce profilée dans une boîte de la recette, pièce tournée, son profil droit, le fil droit et la pièce tournée
dans un cylindre de la recette, prolongée dans ses voisines, cordage à trois torons et sa glène, étoffe froncée et le point de sa surface, pièce ronde
courbée, feuille en lame, cheville et ses cotes, clou, anneau plat de section rectangulaire, chaîne pendue, bougie sur
sa bobèche, roue à rais et train sans ses roues, que partagent les véhicules à roues (`vehicule/roulant.py`), étoffe
plissée et dais, rampe d'escalier, pierre taillée, assise et massif harpé, charbons, ardoises,
planches côte à côte, pièce plate découpée, relevé OBJ d'une statue) et le partage inégal d'une longueur ; et la déclaration des éléments d'une
famille, avec ses nœuds par matériau et la construction d'un décor dont les nœuds se bâtissent ensemble."""
import math

import bmesh
import bpy
from mathutils import Vector

import habillage
from gabarit import NOEUD_EMISSIF, VERSANTS, Gabarit, boite, vers_blender
from maille import Maille, cylindre, lineaire, objet, point, poutre, tirage, tore, tour

X, Y, HAUT = Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1))
FRONT = Vector(vers_blender(0, 1, 0))
"""Le sens du front de la recette (`yM` croissant) dans le repère de Blender."""
ANGLES = ((1, 1), (-1, 1), (-1, -1), (1, -1))
"""Les signes (x, y) des quatre coins d'un carré centré, dans le sens direct."""
COTES = (-1, 1)
"""Les signes des deux côtés d'un axe, le négatif puis le positif."""
AXES = {"x": ("x", X), "y": ("y", Y), "h": ("z", HAUT)}
"""L'axe de `maille` (`point`, `tour`, `tore`) et le vecteur unitaire d'un axe de la recette, l'`axis` d'un cylindre."""
MAT = "bois"
"""Le matériau d'une pièce de bois (`barre`, `planche`, `profilee`, `tournee`, `cheville`, `bordage`)."""
PIERRE = "pierre"
"""Le matériau d'une pièce maçonnée (`moellon`, `assise`, `appareil`, `claveau`)."""
BRAISES = "braises"
"""Le matériau des braises et de leurs charbons (`charbons`), qui luit (`par_materiau`)."""


def pave(primitive):
    """Le centre et les côtés (x, y, z) de la boîte, du prisme ou du cylindre d'axe vertical `primitive` de la recette
    (`gabarit.boite`)."""
    centre, demi = boite(primitive)
    return Vector(centre), tuple(2 * e for e in demi)


def rond(primitive):
    """Le centre, le rayon et la longueur du cylindre `primitive` de la recette (`pave`)."""
    centre, (diametre, _, longueur) = pave(primitive)
    return centre, diametre / 2, longueur


def apotheme(primitive):
    """L'apothème du cylindre `primitive` de la recette : le rayon du cercle inscrit dans son polygone, celui de la
    plus grande pièce tournée qu'il contienne."""
    return primitive["radiusM"] * math.cos(math.pi / primitive["sides"])


def bouts(primitive):
    """Les deux bouts de l'axe du cylindre `primitive` de la recette, dans le sens direct du repère de son axe
    (`repere`), ce repère et son rayon : ses sommets sont ceux d'un anneau de ce repère."""
    centre, rayon, longueur = rond(primitive)
    u, w = repere(AXES[primitive["axis"]][0])
    demi = u.cross(w) * (longueur / 2)
    return centre - demi, centre + demi, u, w, rayon


def rampant(primitive):
    """Le rampant du prisme `primitive` de la recette : le sens horizontal unitaire où il descend (`VERSANTS`), le
    milieu de sa crête, celui de son égout, sa longueur dans ce sens et sa largeur en travers."""
    c, (lx, ly, lz) = pave(primitive)
    descend = Vector(VERSANTS[primitive["slope"]])
    long = abs(descend.x) * lx + abs(descend.y) * ly
    return (descend, c - descend * (long / 2) + HAUT * (lz / 2), c + descend * (long / 2) - HAUT * (lz / 2), long,
            lx + ly - long)


def repere(axe):
    """Les deux vecteurs unitaires `(u, w)` du plan normal à l'axe `axe` de `maille` ('x', 'y' ou 'z'), dans l'ordre
    des décalages de `maille.point`."""
    return tuple(Vector(point(axe, (0, 0, 0), *decale)) for decale in ((0, 1, 0), (0, 0, 1)))


def cadre(primitive, cote):
    """La fonction qui rend le point de position `(x, y, z)` dans la boîte de `primitive`, comptée en demi-côtés depuis
    son centre : `x` du côté `cote` (-1 ou 1), `y` vers le front, `z` vers le haut."""
    c, (lx, ly, lz) = pave(primitive)
    return lambda p: c + X * (cote * p[0] * lx / 2) + FRONT * (p[1] * ly / 2) + HAUT * (p[2] * lz / 2)


def sous_le_rampant(pente, p, sous):
    """Le point à l'aplomb de `p`, à `sous` (m) sous le rampant `pente` (`rampant`)."""
    descend, crete, egout, long, _ = pente
    return Vector((p.x, p.y, crete.z + (p - crete).dot(descend) * (egout.z - crete.z) / long - sous))


def cap(azimut):
    """Le vecteur horizontal unitaire d'`azimut` degrés."""
    return Vector((math.cos(math.radians(azimut)), math.sin(math.radians(azimut)), 0))


def autour(u, w, angle):
    """Le vecteur `u cos(angle) + w sin(angle)` : à `angle` radians de `u` vers `w` s'ils sont unitaires et normaux,
    sinon le point de l'ellipse de demi-axes `u` et `w`."""
    return u * math.cos(angle) + w * math.sin(angle)


def normale(t):
    """Une normale unitaire à la tangente unitaire `t`."""
    ref = X if abs(t.x) < 0.9 else Y
    return (ref - t * ref.dot(t)).normalized()


def normales(t):
    """Deux normales unitaires `(n, b)` à la tangente unitaire `t`, `(t, n, b)` direct."""
    n = normale(t)
    return n, t.cross(n)


def a_la_hauteur(chemin, z):
    """Le point de `chemin`, qui monte, à la hauteur `z`."""
    i = max(i for i, p in enumerate(chemin[:-1]) if p.z <= z)
    return chemin[i].lerp(chemin[i + 1], (z - chemin[i].z) / (chemin[i + 1].z - chemin[i].z))


def lisse(points, pas):
    """La courbe de Catmull-Rom par `points`, `pas` points par tronçon."""
    chemin = []
    for i in range(len(points) - 1):
        p0, p1, p2, p3 = points[max(i - 1, 0)], points[i], points[i + 1], points[min(i + 2, len(points) - 1)]
        for s in range(pas):
            t = s / pas
            chemin.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2
                                 + (3 * p1 - p0 - 3 * p2 + p3) * t ** 3))
    return chemin + [points[-1]]


def relief(e1, e2, part):
    """Le facteur d'un relief à l'écart `(e1, e2)` de son milieu, compté en demi-étendues sur chacun de ses deux
    sens : il gonfle de `part` en son milieu, ou creuse si elle est négative, jusqu'à rien à son bord et au-delà."""
    if abs(e1) < 1 and abs(e2) < 1:
        return 1 + part * (math.cos(math.pi * e1 / 2) * math.cos(math.pi * e2 / 2)) ** 2
    return 1.0


def anneau(centre, u, v, rayon, cotes):
    """Les `cotes` sommets du polygone régulier de `rayon` autour de `centre`, dans le plan de `u` et `v` unitaires, le
    premier sur `u`, dans le sens de `u` vers `v`."""
    return [centre + autour(u, v, 2 * math.pi * j / cotes) * rayon for j in range(cotes)]


def bosselee(a, u, v, cotes, bosse):
    """La section bosselée de `cotes` côtés dans le plan de `u` et `v` (triplets), chacun à une part du rayon tirée
    dans `bosse`, tournée d'un angle tiré ensuite : la fonction qui rend ses sommets autour d'un centre, à un rayon,
    chacun calculé en double précision avant son `Vector`."""
    bosses = [a.uniform(*bosse) for _ in range(cotes)]
    phase = a.uniform(0, 2 * math.pi)
    angles = [phase + 2 * math.pi * j / cotes for j in range(cotes)]
    return lambda centre, rayon: [Vector([p + (du * math.cos(t) + dv * math.sin(t)) * (rayon * b)
                                          for p, du, dv in zip(centre, u, v)]) for t, b in zip(angles, bosses)]


def coque(m, anneaux, mat, pointe=None):
    """La coque close des `anneaux` successifs (listes de points de même longueur) : le premier fermé à plat, le
    dernier à plat aussi, ou en cône vers `pointe`."""
    k = len(anneaux[0])
    sommets = [tuple(p) for anneau in anneaux for p in anneau]
    faces = [[i * k + j, i * k + (j + 1) % k, (i + 1) * k + (j + 1) % k, (i + 1) * k + j]
             for i in range(len(anneaux) - 1) for j in range(k)]
    faces.append(list(range(k))[::-1])
    dernier = (len(anneaux) - 1) * k
    if pointe is None:
        faces.append([dernier + j for j in range(k)])
    else:
        faces += [[dernier + j, dernier + (j + 1) % k, len(sommets)] for j in range(k)]
        sommets.append(tuple(pointe))
    m.ajouter(sommets, faces, mat)


def bossue(m, a, b, section, rayon, profil, mat, pointe):
    """Une coque bosselée de `a` à `b` : un anneau de `section` (la fonction de ses sommets autour d'un centre, à un
    rayon : `bosselee`) par rang de `profil` [(part de la longueur, part de `rayon`)], fermée en cône vers `pointe`.
    Rend ses anneaux."""
    anneaux = [section(a.lerp(b, t), rayon * part) for t, part in profil]
    coque(m, anneaux, mat, pointe)
    return anneaux


def fuselee(m, points, rayons, cotes, mat, pointe=None):
    """Une pièce fuselée le long de `points`, ses sections ovales de `rayons` [(en travers, sur l'horizontale normale
    au fil, ou d'un côté à l'autre d'un fil qui file droit vers le fond ; dans le plan vertical du fil)], fermée à plat, ou
    en cône vers `pointe`."""
    dernier = len(points) - 1
    anneaux = []
    for i, (p, (ru, rv)) in enumerate(zip(points, rayons)):
        t = (points[min(i + 1, dernier)] - points[max(i - 1, 0)] if dernier else pointe - p).normalized()
        u = (Y - t * Y.dot(t)).normalized() if abs(t.y) < 0.9999 else X
        v = u.cross(t)
        anneaux.append([p + u * (ru * math.cos(2 * math.pi * j / cotes)) + v * (rv * math.sin(2 * math.pi * j / cotes))
                        for j in range(cotes)])
    coque(m, anneaux, mat, pointe)


def bete(m, lieu, demi, B, mat):
    """Une bête d'après `B` : ses `pieces` fuselées (`fuselee`), leurs positions rendues par `lieu` (`cadre`), leurs
    rayons en parts de `demi`, les pièces `paires` de chaque côté de son axe."""
    for nom, (stations, pointe) in B["pieces"].items():
        for cote in COTES if nom in B["paires"] else (1,):
            fuselee(m, [lieu((x, cote * y, z)) for (x, y, z), _, _ in stations],
                    [(ru * demi, rv * demi) for _, ru, rv in stations], B["cotes"], mat,
                    pointe and lieu((pointe[0], cote * pointe[1], pointe[2])))


def adoucie(stations, pas=4):
    """Les `stations` [(position, rayon, rayon)] d'une pièce fuselée, resserrées `pas` fois sur la courbe lisse qui passe
    par chacune (Catmull-Rom)."""
    fil = [(*p, ru, rv) for p, ru, rv in stations]
    if len(fil) < 3:
        return stations
    bords = [fil[0], *fil, fil[-1]]
    lisses = [tuple((2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) / 2
                    for a, b, c, d in zip(*bords[i:i + 4])) for i in range(len(fil) - 1) for t in (k / pas for k in range(pas))]
    return [(q[:3], max(q[3], 1e-3), max(q[4], 1e-3)) for q in (*lisses, fil[-1])]


def souder(m, maillon):
    """Fond les pièces de la maille `m`, d'un seul matériau, en une peau sans couture, remaillée au pas `maillon` (m)
    puis adoucie."""
    source = bpy.data.meshes.new("peau")
    source.from_pydata(m.v, [], m.f)
    o = bpy.data.objects.new("peau", source)
    bpy.context.scene.collection.objects.link(o)
    peau = o.modifiers.new("peau", "REMESH")
    peau.mode, peau.voxel_size = "VOXEL", maillon
    lisse = o.modifiers.new("lisse", "SMOOTH")
    lisse.factor, lisse.iterations = 0.5, 4
    bpy.context.view_layer.update()
    fondue = o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data
    m.v = [tuple(s.co) for s in fondue.vertices]
    m.f = [list(p.vertices) for p in fondue.polygons]
    m.m, m.uv = [m.m[0]] * len(m.f), [None] * len(m.f)
    bpy.data.objects.remove(o)
    bpy.data.meshes.remove(source)


def octogone(c, u, v, du, dv, chanfrein):
    """Le rectangle de centre `c` et de demi-côtés `du` sur `u`, `dv` sur `v`, ses coins abattus de `chanfrein`."""
    return [c + u * x + v * y for x, y in ((du - chanfrein, -dv), (du, -dv + chanfrein), (du, dv - chanfrein),
                                           (du - chanfrein, dv), (-du + chanfrein, dv), (-du, dv - chanfrein),
                                           (-du, -dv + chanfrein), (-du + chanfrein, -dv))]


def barre(m, stations, u, v, mat=MAT):
    """Une pièce équarrie aux arêtes abattues : la coque des sections `stations` [(centre, du, dv, chanfrein)], chacune
    dans le plan de `u` et `v`."""
    coque(m, [octogone(c, u, v, du, dv, chanfrein) for c, du, dv, chanfrein in stations], mat)


def planche(m, a, b, u, v, du, dv, chanfrein, mat=MAT):
    """Une planche de `a` à `b`, ses rives et ses bouts adoucis de `chanfrein`."""
    d = (b - a).normalized() * chanfrein
    barre(m, [(a, du - chanfrein, dv - chanfrein, chanfrein / 2), (a + d, du, dv, chanfrein),
              (b - d, du, dv, chanfrein), (b, du - chanfrein, dv - chanfrein, chanfrein / 2)], u, v, mat)


def piece(m, primitive, arete, mat=MAT):
    """La pièce équarrie dans la boîte `primitive`, le long de son plus grand côté, ses arêtes abattues d'`arete` (m)."""
    c, cotes = pave(primitive)
    demi = [cote / 2 for cote in cotes]
    long = max(range(3), key=lambda i: demi[i])
    axes = (X, Y, HAUT)
    u, v = (axes[i] for i in range(3) if i != long)
    du, dv = (demi[i] for i in range(3) if i != long)
    planche(m, c - axes[long] * demi[long], c + axes[long] * demi[long], u, v, du, dv, min(arete, du * 0.4, dv * 0.4), mat)


def rampante(m, a, b, du, dv, chanfrein, mat=MAT):
    """Une planche de `a` à `b` (`planche`), de demi-côtés `du` en travers, horizontal, et `dv` dans son plan
    vertical."""
    fil = (b - a).normalized()
    travers = fil.cross(HAUT).normalized()
    planche(m, a, b, travers, fil.cross(travers), du, dv, chanfrein, mat)


def profilee(m, a, b, demi, profil, mat=MAT, u=X, v=Y):
    """Une pièce équarrie de `a` à `b`, ses sections dans le plan de `u` et `v` (horizontales par défaut), de
    demi-côtés `demi` (sur `u`, sur `v`) d'après `profil` [(part de la longueur, part du demi-côté sur `u`, part du
    demi-côté sur `v`, chanfrein en fraction du plus petit demi-côté de `demi`)]."""
    barre(m, [(a.lerp(b, t), demi[0] * part_x, demi[1] * part_y, min(demi) * chanfrein)
              for t, part_x, part_y, chanfrein in profil], u, v, mat)


POTEAU = ((0.0, 1.0, 1.0, 0.08), (0.06, 1.0, 1.0, 0.08), (0.10, 1.0, 1.0, 0.30), (0.86, 1.0, 1.0, 0.30),
          (0.90, 1.0, 1.0, 0.08), (1.0, 1.0, 1.0, 0.08))
"""Le profil d'un poteau à chanfreins arrêtés (`profilee`)."""


def profile(m, primitive, axe, profil, mat):
    """La pièce profilée dans la boîte `primitive` de la recette, d'un bout à l'autre de son axe `axe` ('x', 'y' ou
    'h'), ses sections dans le repère de cet axe (`repere`), de demi-côtés ceux de la boîte, d'après `profil`
    (`profilee`). Rend ses deux bouts."""
    c, taille = pave(primitive)
    nom, long = AXES[axe]
    u, v = repere(nom)
    demi_long, du, dv = (sum(cote * e for cote, e in zip(taille, d)) / 2 for d in (long, u, v))
    a, b = c - long * demi_long, c + long * demi_long
    profilee(m, a, b, (du, dv), profil, mat, u, v)
    return a, b


def tournee(m, a, b, u, v, rayon, profil, cotes, mat=MAT):
    """Une pièce tournée de `a` à `b`, ses cercles dans le plan de `u` et `v`, de `rayon` d'après `profil`
    [(part de la longueur, part du rayon)]."""
    coque(m, [anneau(a.lerp(b, t), u, v, rayon * part, cotes) for t, part in profil], mat)


CYLINDRE = ((0.0, 1.0), (1.0, 1.0))
"""Le profil d'une pièce tournée de rayon constant (`tournee`)."""


def fil(m, a, b, rayon, cotes, mat=MAT):
    """Un fil droit de `a` à `b`, de `rayon`, à `cotes` côtés."""
    tournee(m, a, b, *normales((b - a).normalized()), rayon, CYLINDRE, cotes, mat)


def tourne(m, primitive, profil, cotes, mat, ancrage=(0.0, 0.0)):
    """La pièce tournée dans le cylindre `primitive` de la recette, de rayon son apothème d'après `profil` [(part de la
    longueur, part de l'apothème)] (`tournee`), prolongée au-delà du premier et du second des bouts de son axe
    (`bouts`) des parts `ancrage` de la longueur du cylindre, où elle entre dans ses voisines. Rend ses deux bouts."""
    a, b, u, w, _ = bouts(primitive)
    a, b = a - (b - a) * ancrage[0], b + (b - a) * ancrage[1]
    tournee(m, a, b, u, w, apotheme(primitive), profil, cotes, mat)
    return a, b


TORONS = [(math.radians(120 * k + d), part) for k in range(3) for d, part in ((-34, 0.97), (0, 1.0), (34, 0.97), (60, 0.72))]
"""La section d'un cordage à trois torons (`cordage`) : l'azimut et la part du rayon de ses sommets."""


def cordage(m, chemin, rayon, mat="corde"):
    """Un cordage à trois torons de `rayon` le long de `chemin`, un tour de torsion tous les huit rayons, ses UV au fil : la
    longueur, puis le tour."""
    anneaux, longs, k = [], [], len(TORONS)
    u, long = None, 0.0
    for i, p in enumerate(chemin):
        t = (chemin[min(i + 1, len(chemin) - 1)] - chemin[max(i - 1, 0)]).normalized()
        u = normales(t)[0] if u is None else (u - t * u.dot(t)).normalized()
        long += (p - chemin[i - 1]).length if i else 0.0
        tord = 2 * math.pi * long / (8 * rayon)
        anneaux.append([p + autour(u, t.cross(u), angle + tord) * (rayon * part) for angle, part in TORONS])
        longs.append(long)
    premier = len(m.f)
    coque(m, anneaux, mat)
    tour = 2 * math.pi * rayon / k
    for i in range(len(chemin) - 1):
        for j in range(k):
            m.uv[premier + i * k + j] = [(longs[i], j * tour), (longs[i], (j + 1) * tour), (longs[i + 1], (j + 1) * tour), (longs[i + 1], j * tour)]


def glene(m, a, b, rayon, brin, alea, mat="corde"):
    """Des tours de cordage de rayon `brin` serrés autour d'un pieu, de `a` à `b`, le dehors du cordage à `rayon` de l'axe ;
    chaque tour s'écarte d'un rien tiré de `alea`, et le bout libre se couche en travers du dessus."""
    axe, u = (b - a).normalized(), normales((b - a).normalized())[0]
    w, pas = axe.cross(u), 26
    haut = (b - a).length - 2 * brin
    tours = max(1, round(haut / (1.86 * brin)))
    ecarts = [alea.uniform(-0.22, 0.0) * brin for _ in range(tours + 2)]
    chemin = []
    for i in range(tours * pas + 1):
        t = i / pas
        k, f = int(t), t - int(t)
        chemin.append(a + axe * (brin + haut * t / tours) + autour(u, w, 2 * math.pi * t) * (rayon - brin + ecarts[k] * (1 - f) + ecarts[k + 1] * f))
    fin = 2 * math.pi * tours
    chemin += [a + axe * (brin + haut + brin * 0.5 * s) + autour(u, w, fin + 0.24 * s) * (rayon - brin * (1 + 0.45 * s)) for s in (1, 2, 3)]
    cordage(m, chemin, brin, mat)


def froncee(m, stations, plis, pas, a, mat, pointe=None):
    """Une étoffe froncée : la coque des anneaux horizontaux de `stations` [(centre, demi-axes (x, y), creux)], chacun
    ovale, de `plis` plis de `pas` points, son rayon ramené de la part `creux` au fond de chaque pli, le premier pli à
    une phase tirée ; fermée à plat, ou en cône vers `pointe` (`coque`). Rend la fonction du point de sa surface sur
    l'anneau d'une station, à un azimut (radians), à `saillie` (m) au-dehors d'elle sur son demi-axe x."""
    phase = a.uniform(0, 2 * math.pi)

    def surface(station, angle, saillie=0.0):
        c, (du, dv), creux = station
        rayon = du * (1 - creux * (1 - math.cos(plis * angle + phase)) / 2)
        return c + (X * math.cos(angle) + Y * (math.sin(angle) * (dv / du))) * (rayon + saillie)
    angles = [2 * math.pi * j / (plis * pas) for j in range(plis * pas)]
    coque(m, [[surface(station, t) for t in angles] for station in stations], mat, pointe)
    return surface


def courbee(m, chemin, axe, rayons, cotes, mat):
    """Une pièce ronde courbée le long de `chemin`, courbe d'un plan normal à `axe` unitaire, son rayon de
    `rayons[0]` au premier point à `rayons[1]` au dernier."""
    dernier = len(chemin) - 1
    anneaux = []
    for i, p in enumerate(chemin):
        t = (chemin[min(i + 1, dernier)] - chemin[max(i - 1, 0)]).normalized()
        anneaux.append(anneau(p, axe, t.cross(axe), rayons[0] + (rayons[1] - rayons[0]) * i / dernier, cotes))
    coque(m, anneaux, mat)


def feuille(m, depart, d, travers, long, F, large, epais, mat):
    """Une feuille en lame de `long` depuis `depart`, dans le sens `d` unitaire, de demi-largeur `large` sur
    `travers` unitaire, normal à `d`, et de demi-épaisseur `epais`, d'après `F` : son fil lissé par `nervure`
    (`lisse`, `pas` points par tronçon), sa demi-largeur le long du fil (`limbe`), ses rives biseautées (`biseau`)."""
    dessus = d.cross(travers)
    chemin = lisse([depart + d * (long * t) + dessus * (long * fleche) for t, fleche in F["nervure"]], F["pas"])
    barre(m, [(p, large * lineaire(F["limbe"], i / (len(chemin) - 1)), epais, epais * F["biseau"])
              for i, p in enumerate(chemin)], travers, dessus, mat)


# Cheville (`cheville`) : côtés ; part de son rayon enfoncée dans le bois ; saillie de sa tête (fraction de son rayon,
# tirée) ; profil (part de la longueur, part du rayon).
CHEVILLE = {"cotes": 5, "enfonce": 1.0, "saillie": (0.25, 0.45), "profil": ((0.0, 1.0), (1.0, 0.75))}


def cheville(m, p, n, rayon, a, mat=MAT):
    """Une cheville de `rayon` enfoncée en `p` dans la face de normale `n`, sa tête en saillie, d'après `CHEVILLE`."""
    C = CHEVILLE
    tournee(m, p - n * (rayon * C["enfonce"]), p + n * (rayon * a.uniform(*C["saillie"])), *normales(n), rayon,
            C["profil"], C["cotes"], mat)


def clou(m, centre, dehors, C, demi, mat):
    """Une tête de clou en pointe de diamant posée sur `centre`, tournée vers `dehors`, d'après `C` (`CLOU`), en
    fractions de `demi`."""
    u, v = normales(dehors)
    c = C[0] * demi
    coque(m, [[centre + u * a * c + v * b * c for a, b in ANGLES]], mat, centre + dehors * C[1] * demi)


def cercle(m, axe, centre, r, h, e, segments, mat):
    """Un anneau plat de section rectangulaire autour de l'axe `axe` par `centre` : son rayon moyen `r`, sa hauteur `h`
    le long de l'axe, son épaisseur `e`."""
    tour(m, [(-h / 2, r - e / 2), (h / 2, r - e / 2), (h / 2, r + e / 2), (-h / 2, r + e / 2)], axe, centre, segments,
         mat, ferme=True)


# Roue à rais (`roue`) : `jante` : son rayon du dedans (part de son rayon du dehors) ; `largeur` : sa largeur (part de
# celle de la roue) ; `rais` : leur nombre ; `pied` : leur départ (part du rayon du moyeu) ; `tete` : leur bout (part
# du rayon du dedans de la jante, où ils entrent) ; `rai` : leur rayon (part de la demi-largeur de la roue) ;
# `fuseau` : leur profil (part de la longueur, part du rayon) ; `pans` : leurs côtés ; `noix` : profil du moyeu, d'un
# bout à l'autre ; `cotes` du moyeu.
ROUE = {
    "jante": 0.86, "largeur": 0.8, "rais": 12, "pied": 0.7, "tete": 1.03, "rai": 0.55,
    "fuseau": ((0.0, 1.0), (0.12, 1.0), (0.2, 0.72), (1.0, 0.6)), "pans": 5,
    "noix": ((0.0, 0.55), (0.08, 0.75), (0.2, 1.0), (0.42, 1.0), (0.5, 0.8), (0.58, 1.0), (0.8, 1.0), (0.92, 0.75),
             (1.0, 0.55)), "cotes": 8,
}


def roue(m, axe, centre, dehors, large, pans, moyeu, manquants=(), bandage=None):
    """Une roue de bois à rais d'après `ROUE`, autour de l'axe `axe` de `maille` ('x', 'y' ou 'z') par `centre` : une
    jante de rayon `dehors`, à `pans` pans, large de `ROUE["largeur"]` de `large` ; un moyeu tourné `moyeu` (maille,
    matériau, rayon, demi-longueur) ; des rais tournés du moyeu à la jante, hors les rangs `manquants` ; un `bandage`
    (maille, matériau, épaisseur) cerclé à mi-épaisseur sur la jante, large de `large`."""
    R = ROUE
    essieu = Vector(point(axe, (0, 0, 0), 1, 0, 0))
    u, w = repere(axe)
    dedans = dehors * R["jante"]
    if bandage:
        cerclage, fer, epais = bandage
        cercle(cerclage, axe, tuple(centre), dehors, large, epais, pans, fer)
    cercle(m, axe, tuple(centre), (dedans + dehors) / 2, large * R["largeur"], dehors - dedans, pans, MAT)
    noix, mat, rayon, demi = moyeu
    tournee(noix, centre - essieu * demi, centre + essieu * demi, u, w, rayon, R["noix"], R["cotes"], mat)
    for k in range(R["rais"]):
        if k in manquants:
            continue
        d = autour(u, w, 2 * math.pi * (k + 1 / 2) / R["rais"])
        tournee(m, centre + d * (rayon * R["pied"]), centre + d * (dedans * R["tete"]), essieu, essieu.cross(d),
                large / 2 * R["rai"], R["fuseau"], R["pans"])


def train(m, gauche, droite, demi, arete, cales=(), fusee=None):
    """Un train sans ses roues : l'essieu de bois équarri du centre d'une roue, `gauche`, à celui de l'autre, `droite`,
    de demi-côté `demi`, ses arêtes abattues de `arete` ; ses `cales` [(point de l'axe de l'essieu, hauteur de leur
    tête, demi-longueur le long de la route, demi-largeur le long de l'essieu)], dressées de l'essieu à ce qu'il
    porte ; sa `fusee` (maille, matériau, rayon, saillie, côtés), l'essieu de fer qui le traverse et dépasse de
    `saillie` le centre de chaque roue."""
    travers = (droite - gauche).normalized()
    route = travers.cross(HAUT)
    planche(m, gauche, droite, route, HAUT, demi, demi, arete)
    for pied, tete, long, large in cales:
        planche(m, pied, Vector((pied.x, pied.y, tete)), route, travers, long, large, arete)
    if fusee:
        fer, mat, rayon, saillie, cotes = fusee
        tournee(fer, gauche - travers * saillie, droite + travers * saillie, route, HAUT, rayon, CYLINDRE, cotes, mat)


def chaine(m, x, y, z0, z1, nombre, grand, petit, segments, mat):
    """Une chaîne de `nombre` maillons à l'aplomb de (`x`, `y`), leurs centres de `z0` à `z1`, chacun un tore de rayon
    `grand` et de fer `petit` (`segments` du tour et de la section), le premier normal à x, les suivants alternés."""
    for k in range(nombre):
        tore(m, "xy"[k % 2], (x, y, z0 + (z1 - z0) * k / (nombre - 1)), grand, petit, *segments, mat)


def bougie(bobeche, cire, flamme, pied, demi, haut, sommet, B, metal="laiton"):
    """Une bougie d'après `B`, ses rayons et la hauteur de sa flamme en fractions de `demi` : sa bobèche et son binet,
    tournés de `metal` dans `bobeche`, leur profil en parts de `haut` au-dessus de `pied` ; sa cire dans `cire`, de `haut`
    au-dessus de `pied` à la hauteur `sommet` ; sa flamme dans `flamme`, sur la cire."""
    axe = (pied.x, pied.y, 0)
    segments, pans = B["segments"]
    tour(bobeche, [(pied.z + part * haut, f * demi) for part, f in B["bobeche"]], "z", axe, segments, metal)
    cylindre(cire, pied.z + haut, sommet, B["cire"] * demi, "z", axe, segments, "cire")
    hauteur, profil = B["flamme"]
    tour(flamme, [(sommet + part * hauteur * demi, f * demi) for part, f in profil], "z", axe, pans, "flamme")


def partage(a, nombre, ecart):
    """Les bornes de `nombre` parts de [0, 1], chaque borne du dedans écartée d'au plus `ecart` de sa part."""
    return [0.0] + [(k + a.uniform(-ecart, ecart)) / nombre for k in range(1, nombre)] + [1.0]


def onde(c, u, n, demi, epais, creux, plis, phase, pas, festons, chute):
    """Le contour clos d'une étoffe d'épaisseur `epais`, de demi-largeur `demi` le long de `u` autour de `c`, qui
    ondule de `creux` le long de `n` en `plis` plis de `pas` points, le premier à `phase`, et se déplace de `chute`
    au milieu de chacun de ses `festons` : sa face du côté de `n`, puis l'autre au retour."""
    points = plis * pas
    fil = [c + u * (demi * (2 * j / points - 1)) + n * (creux * math.cos(2 * math.pi * j / pas + phase))
           + chute * abs(math.sin(math.pi * festons * j / points)) for j in range(points + 1)]
    return [p + n * (epais / 2) for p in fil] + [p - n * (epais / 2) for p in reversed(fil)]


def pointe(pieces, bords, T):
    """Une toile en pointe d'après `T`, un lé de chaque nœud `rayure` et `fond` tour à tour entre deux points voisins de
    `bords` (horizontaux, en parts du rayon), chacun clos sur son épaisseur, et son lambrequin à festons."""
    chute, feston = T["lambrequin"]
    for k, bord in enumerate(bords):
        nom = "rayure" if k % 2 else "fond"
        voisins = (bord, bords[(k + 1) % len(bords)])
        anneaux = []
        for t in T["rangs"]:
            r = T["pointe"] + (T["rayon"] - T["pointe"]) * t
            z = T["faite"] + (T["egout"] - T["faite"]) * t - T["creux"] * math.sin(math.pi * t)
            dessus = [b * r + HAUT * z for b in voisins]
            anneaux.append([*dessus, *(p - HAUT * T["epais"] for p in reversed(dessus))])
        coque(pieces[nom], anneaux, nom)
        a, b = (v * T["rayon"] + HAUT * T["egout"] for v in voisins)
        dehors = (b - a).cross(HAUT).normalized() * T["epais"]
        haut = [a.lerp(b, j / T["festons"]) for j in range(T["festons"] + 1)]
        bas = [p - HAUT * (chute + feston * math.sin(math.pi * j / T["festons"])) for j, p in enumerate(haut)]
        contour = [*haut, *reversed(bas)]
        coque(pieces[nom], [contour, [p - dehors for p in contour]], nom)


def dais(m, pente, V, tombee, chute, chevron, a):
    """La toile d'un dais sur le rampant `pente` (`rampant`), d'après `V`, en fractions de sa largeur : `epais`,
    `creux` de son onde sur la pente, `pli` de son lambrequin ; `largeur`, sa demi-largeur (part de celle du
    rampant) ; `pente`, ses rangs de la crête à l'égout (parts de la pente) ; `lambrequin`, ses rangs pendus à
    l'égout (part de `tombee`, part de `chute`) ; `plis`, `pas`, `festons` (`onde`). Ses chevrons ont la hauteur et
    entrent de la part de celle-ci dans leur sablière de `chevron`. Rend la normale de la toile vers le dessus, le
    point de l'axe d'un chevron à l'aplomb d'un point, et le dessus d'une sablière à l'aplomb d'un point."""
    descend, crete, egout, _, large = pente
    travers = descend.cross(HAUT)
    n = travers.cross((egout - crete).normalized())
    epais, creux, pli = (large * V[nom] for nom in ("epais", "creux", "pli"))
    rangs = [(crete.lerp(egout, t) - n * (creux + epais / 2), n, creux, 0) for t in V["pente"]]
    rangs += [(egout - descend * (pli + epais / 2) - HAUT * (tombee * t), descend, pli, feston)
              for t, feston in V["lambrequin"]]
    phase = a.uniform(0, 2 * math.pi)
    coque(m, [onde(p, travers, vers, large / 2 * V["largeur"], epais, ampleur, V["plis"], phase, V["pas"],
                   V["festons"], chute * feston) for p, vers, ampleur, feston in rangs], "toile")
    haut, entaille = chevron
    sous = (creux + epais + haut / 2) / n.z

    def axe(p):
        """Le point de l'axe d'un chevron à l'aplomb de `p`."""
        return sous_le_rampant(pente, p, sous)

    def appui(p):
        """La hauteur du dessus d'une sablière à l'aplomb de `p`, où entre un chevron."""
        return axe(p).z - haut / 2 / n.z * (1 - entaille)
    return n, axe, appui


def rampe(m, G, R, arete, pommeau):
    """Une rampe d'après `R`, son bois dans `m`, ses arêtes adoucies d'`arete` (fraction de l'épaisseur d'une pièce) :
    la lisse basse de la boîte de rang `lisse` de la recette ; par paire de `poteaux` (rangs du cylindre d'un poteau
    et de celui de son pommeau), un poteau à chanfreins arrêtés (`POTEAU`) de demi-côté `poteau["cote"]` (part du
    rayon de son cylindre), dressé de la part `poteau["ancrage"]` de la hauteur de la lisse sous son dessus, coiffé de
    son pommeau tourné dans `pommeau` (maille, matériau), de `pommeau["profil"]` (part de la hauteur, part du rayon),
    `pommeau["cotes"]`, entré dans le poteau de la part `pommeau["ancrage"]` de sa hauteur ; une main courante sous la
    tête des poteaux et une lisse rampante sur leur pied (hauteurs `main` et `rampante`, parts de la hauteur du
    premier poteau), de demi-largeur et demi-hauteur `section` (parts de son rayon) ; entre elles, `balustres` :
    `nombre`, `rayon` (part de celui du poteau), `profil`, `cotes`."""
    cl, (lx, ly, lz) = pave(G.primitives[R["lisse"]])
    long = Y if ly > lx else X
    planche(m, cl - long * (max(lx, ly) / 2), cl + long * (max(lx, ly) / 2), long.cross(HAUT), HAUT, min(lx, ly) / 2,
            lz / 2, lz * arete)
    Po, Pm = R["poteau"], R["pommeau"]
    pied_z = cl.z + lz / 2 - lz * Po["ancrage"]
    tetes = []
    for poteau, boule in R["poteaux"]:
        cp, r, h = rond(G.primitives[poteau])
        tete = cp + HAUT * (h / 2)
        profilee(m, Vector((cp.x, cp.y, pied_z)), tete, (r * Po["cote"],) * 2, POTEAU)
        cb, rb, hb = rond(G.primitives[boule])
        tournee(pommeau[0], cb - HAUT * (hb / 2 + hb * Pm["ancrage"]), cb + HAUT * (hb / 2), X, Y, rb, Pm["profil"],
                Pm["cotes"], pommeau[1])
        tetes.append((tete, r, h))
    (t0, r, h), (t1, _, _) = tetes
    main = [t - HAUT * (h * R["main"]) for t in (t0, t1)]
    depart = Vector((t0.x, t0.y, pied_z + h * R["rampante"]))
    basse = (depart, depart + main[1] - main[0])
    demi_l, demi_h = (r * part for part in R["section"])
    for bas, haut in (main, basse):
        rampante(m, bas, haut, demi_l, demi_h, demi_h * 2 * arete)
    B = R["balustres"]
    for k in range(1, B["nombre"] + 1):
        t = k / (B["nombre"] + 1)
        tournee(m, basse[0].lerp(basse[1], t), main[0].lerp(main[1], t), X, Y, r * B["rayon"], B["profil"],
                B["cotes"])


def moellon(m, face, dehors, u, du, dv, queue, K, a, mat=PIERRE):
    """Une pierre taillée dont `face` est le milieu du parement, tourné vers `dehors`, de demi-côtés `du` sur `u` et
    `dv` en travers, enfoncée de `queue`, d'après `K` (en fractions de `dv` : `joint`, demi-joint laissé sur son
    pourtour ; `arete`, chanfrein de ses arêtes ; `parement`, recul de sa face, tiré entre ces bornes)."""
    joint, arete = dv * K["joint"], dv * K["arete"]
    p = face - dehors * (dv * a.uniform(*K["parement"]))
    barre(m, [(p - dehors * queue, du - joint, dv - joint, arete), (p - dehors * arete, du - joint, dv - joint, arete),
              (p, du - joint - arete, dv - joint - arete, arete / 2)], u, dehors.cross(u), mat)


def assise(m, centre, dehors, u, bornes, nombre, ecart, dv, queue, K, a, mat=PIERRE):
    """Une assise du parement tourné vers `dehors` : `nombre` moellons (`moellon`) le long de `u`, depuis `centre`, de
    `bornes[0]` à `bornes[1]`, de demi-hauteur `dv`, enfoncés de `queue`, leurs joints écartés d'au plus `ecart`
    (`partage`)."""
    t0, t1 = bornes
    milieu, demi = (t0 + t1) / 2, (t1 - t0) / 2
    limites = [milieu + demi * (2 * part - 1) for part in partage(a, nombre, ecart)]
    for b0, b1 in zip(limites, limites[1:]):
        moellon(m, centre + u * ((b0 + b1) / 2), dehors, u, (b1 - b0) / 2, dv, queue, K, a, mat)


def appareil(m, c, cotes, lit, tete, P, K, a, baies, mat=PIERRE):
    """Le massif de pierres taillées de la boîte de centre `c` et de `cotes` (x, y, z), du `lit` à la `tete`, d'après
    `P` : par assise (`assises`), par face normale à x puis normale à y, de chaque côté, une assise (`assise`) de
    `pierres` moellons (par face normale à x, puis à y) taillés d'après `K`, enfoncés de `queue` (fraction de son plus
    petit demi-côté), leurs joints écartés d'au plus `ecart`, harpée aux angles : une assise sur deux, de parités
    alternées d'une face à l'autre, s'arrête à `queue` de chaque bout ; devant un blocage plein dont le dessus reste
    à `retrait` (fraction d'une assise) sous la tête. `baies` {côté : (bornes sur x depuis `c`, bornes en hauteur)}
    ouvre ses faces normales à y : l'assise dont le milieu tombe entre ces hauteurs n'y garde que ses deux côtés,
    chacun de la moitié de ses pierres, aucun là où elle s'arrête avant la baie. Rend le dessus du blocage et la queue."""
    lx, ly, _ = cotes
    queue = min(lx, ly) / 2 * P["queue"]
    haut = (tete - lit) / P["assises"]
    for k in range(P["assises"]):
        milieu = Vector((c.x, c.y, lit + haut * (k + 0.5)))
        for rang, (dehors, u, demi, portee) in enumerate(((X, Y, lx / 2, ly / 2), (Y, X, ly / 2, lx / 2))):
            courte = portee - (queue if (k + rang) % 2 else 0)
            nombre = P["pierres"][rang]
            for cote in COTES:
                troncons = [((-courte, courte), nombre)]
                baie = baies.get(cote) if rang else None
                if baie and baie[1][0] < milieu.z < baie[1][1]:
                    troncons = [((-courte, baie[0][0]), -(-nombre // 2)), ((baie[0][1], courte), -(-nombre // 2))]
                for bornes, pierres in troncons:
                    if bornes[0] >= bornes[1]:
                        continue
                    assise(m, milieu + dehors * (cote * demi), dehors * cote, u, bornes, pierres, P["ecart"], haut / 2,
                           queue, K, a, mat)
    dessus = tete - haut * P["retrait"]
    poutre(m, (c.x, c.y, lit), (c.x, c.y, dessus), lx - queue, ly - queue, Y, mat)
    return dessus, queue


def claveau(m, centre, bornes, angles, demi, K, a, mat=PIERRE):
    """Un claveau d'un arc du plan de x et z autour de `centre`, entre les deux `angles` (radians, de +x vers le
    haut), de demi-épaisseur `demi` le long de y, d'après `K` (une taille de `donnees.py`, en fractions de `demi`) :
    `bornes(angle)` rend ses rayons d'intrados et d'extrados ; son contour passe par le milieu de ses angles."""
    joint = demi * K["joint"]
    t0, t1 = sorted(angles)
    ecart = joint / bornes((t0 + t1) / 2)[0]
    rangs = [(autour(X, HAUT, t), bornes(t)) for t in (t0 + ecart, (t0 + t1) / 2, t1 - ecart)]
    contour = [centre + rayon * (dedans + joint) for rayon, (dedans, _) in rangs]
    contour += [centre + rayon * (dehors - joint) for rayon, (_, dehors) in reversed(rangs)]
    face = demi - demi * a.uniform(*K["parement"])
    decoupee(m, contour, Y, (-face, face), demi * K["arete"], mat)


def charbons(m, dessus, du, dv, L, a, mat=BRAISES):
    """Des charbons en pointe, de braises par défaut, semés sur le lit de milieu `dessus`, dans ses demi-côtés `du` (x) et `dv`
    (y), d'après `L` : leur nombre `charbons` ; chacun de demi-côté tiré dans `grosseur` (fractions de `du`), enfoncé
    de la part `enfonce`, taillé d'après `charbon` (`clou`)."""
    for _ in range(L["charbons"]):
        demi = du * a.uniform(*L["grosseur"])
        pose = dessus + X * (du * a.uniform(-1, 1)) + Y * (dv * a.uniform(-1, 1)) - HAUT * (demi * L["enfonce"])
        clou(m, pose, HAUT, L["charbon"], demi, mat)


def ardoises(m, crete, fil, travers, n, pente, large, mesure, A, a):
    """Les ardoises d'un versant posées sous sa face de normale `n`, de sa `crete` (milieu) le long de `fil` sur
    `pente` (m), larges de `large` le long de `travers`, d'après `A` : `rangs` ; `recouvrement` d'un rang par le
    suivant (part d'un rang) ; `nombre` d'ardoises d'un rang pair, puis d'un rang impair ; `ecart` de leurs joints
    (`partage`) ; `jour` entre deux (fraction de `large`) ; en fractions de `mesure`, leur `epaisseur` et le `jeu`
    laissé sous la face ; `bascule` : ce dont la tête d'une ardoise s'enfonce plus que son pied (en épaisseurs)."""
    e, jeu = mesure * A["epaisseur"], mesure * A["jeu"]
    for rang in range(A["rangs"]):
        t0, t1 = max(rang - A["recouvrement"], 0) / A["rangs"], (rang + 1) / A["rangs"]
        bornes = partage(a, A["nombre"][rang % 2], A["ecart"])
        for x0, x1 in zip(bornes, bornes[1:]):
            axe = crete + travers * (large * ((x0 + x1) / 2 - 1 / 2))
            poutre(m, axe + fil * (pente * t0) - n * (jeu + e / 2 + e * A["bascule"]),
                   axe + fil * (pente * t1) - n * (jeu + e / 2), large * (x1 - x0 - A["jour"]), e, n, "ardoise")


def bordage(m, centre, fil, travers, long, large, epais, P, D, a, mat=MAT):
    """Des planches côte à côte autour de `centre`, longues de `long` le long de `fil`, réparties sur `large` le long
    de `travers`, épaisses de `epais`, leurs arêtes adoucies de `D["ARETE"]`, d'après `P` : leur nombre `planches`,
    l'`ecart` de leur partage (`partage`), le `jour` entre deux (fraction de `large`), la part de sa longueur dont
    chacune s'arrête avant son bout du côté de `fil` (`bout`, tirée). Rend l'axe de chacune, à mi-longueur."""
    bornes = [large * (part - 1 / 2) for part in partage(a, P["planches"], P["ecart"])]
    axes = [centre + travers * ((g0 + g1) / 2) for g0, g1 in zip(bornes, bornes[1:])]
    for axe, g0, g1 in zip(axes, bornes, bornes[1:]):
        planche(m, axe - fil * (long / 2), axe + fil * (long / 2 - long * a.uniform(*P["bout"])), travers,
                fil.cross(travers), (g1 - g0) / 2 - large * P["jour"], epais / 2, epais * D["ARETE"], mat)
    return axes


def brins(m, pied, du, dv, epais, B, a):
    """Des brins de paille couchés sur la couche de milieu de dessous `pied`, de demi-côtés `du` (x) et `dv` (y) et
    d'épaisseur `epais`, d'après `B` : leur `nombre` ; demi-`longueur` (fractions du plus petit demi-côté, tirée) ;
    `largeur` (fraction de ce demi-côté) ; `epaisseur` et hauteur de leur milieu (`pose`, tirée), en parts d'`epais`."""
    court = min(du, dv)
    for _ in range(B["nombre"]):
        demi = court * a.uniform(*B["longueur"])
        fil = cap(a.uniform(0, 360)) * demi
        p = (pied + X * (a.uniform(-1, 1) * (du - demi)) + Y * (a.uniform(-1, 1) * (dv - demi))
             + HAUT * (epais * a.uniform(*B["pose"])))
        poutre(m, p - fil, p + fil, court * B["largeur"], epais * B["epaisseur"], HAUT, "paille")


def decoupee(m, contour, n, faces, arete, mat):
    """Une pièce plate de `contour` plan (points), ses deux faces aux distances `faces` de son plan le long de `n`
    unitaire, chacune réduite d'`arete` vers le milieu du contour."""
    centre = sum(contour, Vector()) / len(contour)
    petit = [centre.lerp(p, 1 - arete / (p - centre).length) for p in contour]
    s0, s1 = faces
    sens = math.copysign(arete, s1 - s0)
    coque(m, [[p + n * s for p in tranche]
              for tranche, s in ((petit, s0), (contour, s0 + sens), (contour, s1 - sens), (petit, s1))], mat)


def releve(m, chemin, sol, recul):
    """Le relevé OBJ `chemin`, objet par objet, posé à la hauteur `sol` et reculé de `recul` (m) : Y vertical et Z vers le
    regard, ses `usemtl` aux noms des matériaux de `m`."""
    sommets, deja, materiaux = [], len(m.v), {mat.name: i for i, mat in enumerate(m.materiaux)}
    with chemin.open(encoding="utf-8") as fichier:
        for ligne in fichier:
            mot, *valeurs = ligne.split()
            if mot == "v":
                x, h, z = map(float, valeurs)
                sommets.append((x, recul - z, sol + h))
            elif mot == "usemtl":
                mat = materiaux[valeurs[0]]
            elif mot == "f":
                m.f.append([deja + int(i) - 1 for i in valeurs])
                m.m.append(mat)
                m.uv.append(None)
    m.v.extend(sommets)


def par_materiau(materiaux, emissif=None):
    """Les nœuds d'un décor de `materiaux` : un par matériau, à son nom, celui d'`emissif`, s'il en est un, qui luit,
    au nom `gabarit.NOEUD_EMISSIF`."""
    return {NOEUD_EMISSIF if nom == emissif else nom: (nom,) for nom in materiaux}


APLATIE = 1e-6
"""L'épaisseur (m), volume sur aire, sous laquelle une coque ramenée tout entière sur une face de l'enveloppe est tenue pour aplatie."""


def coques_vers_le_dehors(o):
    """Ôte chaque coque aplatie (`APLATIE`) de l'objet `o` et retourne chacune de volume négatif : Blender oriente une coque sur sa face
    la plus lointaine, à l'envers quand la pièce est creuse ou recourbée. Une coque se suit par les sommets de même position, soudés comme les
    lit `glb.coques_en_defaut`."""
    bm = bmesh.new()
    bm.from_mesh(o.data)
    faces_au_point = {}
    for face in bm.faces:
        for sommet in face.verts:
            faces_au_point.setdefault(tuple(sommet.co), []).append(face)
    restantes, envers, plates = set(bm.faces), [], []
    while restantes:
        composante = [restantes.pop()]
        for face in composante:
            voisines = {f for sommet in face.verts for f in faces_au_point[tuple(sommet.co)]} & restantes
            restantes -= voisines
            composante.extend(sorted(voisines, key=lambda f: f.index))
        pied = composante[0].verts[0].co
        volume = sum((f.verts[0].co - pied).dot((f.verts[1].co - pied).cross(f.verts[2].co - pied)) for f in composante) / 6
        if abs(volume) < APLATIE * sum(f.calc_area() for f in composante):
            plates += composante
        elif volume < 0:
            envers += composante
    if envers:
        bmesh.ops.reverse_faces(bm, faces=envers)
    if plates:
        bmesh.ops.delete(bm, geom=plates, context="FACES")
    if envers or plates:
        bm.to_mesh(o.data)
    bm.free()


def par_noeuds(D, id_, noeuds, batir):
    """Le décor `id_` dont les `noeuds` {nœud : noms de ses matériaux (`D["MATERIAUX"]`)} se bâtissent ensemble par
    `batir(D, gabarit, mailles par nœud, aléa)`, chaque sommet ramené dans l'enveloppe à `D["RETRAIT"]` sous elle
    (`Gabarit.rentrer`), chaque nœud lissé sous `D["ANGLE_LISSE"][nœud]`, ses coques tournées vers le dehors
    (`coques_vers_le_dehors`), ses triangles dans `D["BUDGET_TRIANGLES"]`."""
    G = Gabarit(id_)
    mats = habillage.materiaux(D["MATERIAUX"][id_])
    pieces = {noeud: Maille([mats[nom] for nom in noms]) for noeud, noms in noeuds.items()}
    batir(D, G, pieces, tirage(id_))
    vides = [noeud for noeud, maille in pieces.items() if not maille.v]
    if vides:
        raise SystemExit(f"{id_} : matériaux déclarés et jamais employés : {', '.join(vides)}")
    objets = []
    for noeud, maille in pieces.items():
        maille.v = [tuple(p) for p in G.rentrer(maille.v, D["RETRAIT"])]
        objets.append(objet(noeud, maille, (0.0, 0.0, 0.0), D["ANGLE_LISSE"][noeud]))
        coques_vers_le_dehors(objets[-1])
    triangles = sum(len(o.data.polygons) for o in objets)
    if triangles > D["BUDGET_TRIANGLES"][id_]:
        raise ValueError(f"{id_} : {triangles} triangles, budget {D['BUDGET_TRIANGLES'][id_]}")
    return {}


def elements(D, decors, construire):
    """Les éléments de la famille (`construire.py`) : un par décor de `decors`, sa clé `decor`, ses matériaux
    `D["MATERIAUX"][id]`, bâti par `construire(D, id)`."""
    for id_ in decors:
        yield {"glb": id_, "cles": [("decor", {"prop": id_})], "materiaux": D["MATERIAUX"][id_], "blasons": (),
               "construire": lambda id_=id_: construire(D, id_)}


# Tertre (`tertre`) : anneaux et côtés de sa terre ; mottes, leur grosseur (part de sa hauteur) ; brins d'une touffe, leur longueur (m).
TERTRE = {"anneaux": 9, "cotes": 30, "mottes": 22, "grosseur": (0.14, 0.34), "brins": 5, "long": (0.07, 0.17)}


def tertre(terre, herbe, centre, du, dv, haut, touffes, a, mats):
    """La terre rejetée sur une fosse, de demi-côtés `du` (x) et `dv` (y) autour de `centre`, haute de `haut` : tassée au milieu, bosselée, ses
    mottes éboulées au bord, et ses `touffes` d'herbe, serrées vers le pied. `mats` : la terre, puis l'herbe."""
    T = TERTRE
    phases = [(a.uniform(3, 6), a.uniform(3, 6), a.uniform(0, 2 * math.pi)) for _ in range(5)]
    bruit = lambda x, y: sum(math.sin(p * (1 + 0.7 * k) * x + q * (1 + 0.5 * k) * y + t) / (1 + 0.6 * k) for k, (p, q, t) in enumerate(phases)) / 2.6
    bords = [a.uniform(0.9, 1.04) for _ in range(T["cotes"])]

    def au(j, r):
        t, garde = 2 * math.pi * j / T["cotes"], bords[int(j) % T["cotes"]]
        x, y = r * garde * math.cos(t), r * garde * math.sin(t)
        dos = max(0.0, 1 - r ** 2.6) ** 0.85 * (1 - 0.2 * math.exp(-(r / 0.4) ** 2))
        return centre + X * (du * x) + Y * (dv * y) + HAUT * (haut * dos * (1 + 0.3 * bruit(2 * du * x / haut / 3, 2 * dv * y / haut / 3)))

    rayons = [1 - (k / T["anneaux"]) ** 1.25 for k in range(T["anneaux"])]
    coque(terre, [[au(j, r) for j in range(T["cotes"])] for r in rayons], mats[0], au(0, 0.0))
    for _ in range(T["mottes"]):
        r = haut * a.uniform(*T["grosseur"])
        pied = au(a.uniform(0, T["cotes"]), a.uniform(0.55, 1.0)) - HAUT * (r * 0.3)
        section = bosselee(a, tuple(X), tuple(Y), 7, (0.7, 1.1))
        coque(terre, [section(pied + HAUT * (r * h), r * g) for h, g in ((-0.4, 0.8), (0.35, 1.0), (0.85, 0.6))], mats[0])
    for _ in range(touffes):
        pied = au(a.uniform(0, T["cotes"]), a.uniform(0.05, 1.05) ** 0.45)
        for _ in range(T["brins"]):
            sens, long = autour(X, Y, a.uniform(0, 2 * math.pi)), a.uniform(*T["long"])
            couche = a.uniform(0.25, 0.8)
            depart = pied + sens * a.uniform(0, 0.03) - HAUT * 0.01
            fuselee(herbe, [depart, depart + sens * (long * couche * 0.35) + HAUT * (long * 0.6), depart + sens * (long * couche) + HAUT * (long * 0.85)],
                    [(0.0045, 0.0045), (0.0035, 0.0035), (0.0006, 0.0006)], 3, mats[1])
