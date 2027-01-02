import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { porteeEnCases } from '../../../engine/grid';
import { carreDeLaDistanceAuSegment, dansLeContour, seCoupent } from '../../../geometry/contour';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { donneSur } from '../batiment/plan';
import type { Emprise, Scene, Verrou } from '../scene';
import { RAYON_DE_L_OEIL_M } from '../relief';
import { contourAuNiveau, partsDesCases, type DecorsDuBati } from '../volume/partsDesCases';
import { emprisesDuBati, normaleDehors, planAuNiveau, type Emprise3 } from './angles';
import { atelierDeBati, flush, type LotDeBati, type PieceDeBati, type PointDeBati } from './atelier';
import { battantDePorte, distanceAuDebattement, NB_PANS_CINTRE, vantauxDePorte } from './charniere';
import { vantailDuPortail } from './portail';

/** Centre du seuil en mètres dans le repère du relevé et normale vers l'extérieur. */
export interface PorteDuBati {
  id: string;
  emprise: string;
  cote: number;
  x: number;
  z: number;
  nx: number;
  nz: number;
  largeur: number;
  hauteur: number;
  gondADroite?: true;
  versDehors?: true;
  ouverteAuDepart?: true;
  verrous?: readonly Verrou[];
  /** De combien se lève le pied d'une herse, et ce que sa hauteur perd quand ses panneaux se replient l'un derrière l'autre. */
  leveeM?: number;
  repliM?: number;
  /** La cote du seuil et l'épaisseur du mur d'une porte du dedans (`portesDuDedans`). */
  baseM?: number;
  epaisseurM?: number;
  seuil?: PieceDeBati['seuil'];
  maconnerie?: true;
  /** Le délabrement de sa maison, de 0 à 1 (`UsureDuBati`). */
  delabrement?: number;
  vantail?: LotDeBati[];
  voisine?: { emprise: string; cote: number };
}

interface Secteur {
  x0: number; y0: number; x1: number; y1: number;
  emprises: Pick<Emprise, 'contour'>[];
}

/** Une grille par groupe de contours proches, sans rasteriser le vide entre les quartiers. */
function rueDuPlateau(scene: Scene, decors: Secteur['emprises'], rez: Secteur['emprises']) {
  const { w, h } = scene.dimensions;
  const locaux: Secteur['emprises'] = [];
  const secteurs: Secteur[] = [{ x0: 0, y0: 0, x1: w, y1: h, emprises: locaux }];
  const marge = porteeEnCases(1 + RAYON_DE_L_OEIL_M, sceneMetresPerTile(scene));
  for (const e of [...rez, ...decors]) {
    const xs = e.contour.map((p) => Math.floor(p.x + 0.5)), ys = e.contour.map((p) => Math.floor(p.y + 0.5));
    const x0 = Math.min(...xs), y0 = Math.min(...ys), x1 = Math.max(...xs) + 1, y1 = Math.max(...ys) + 1;
    if (x0 >= 0 && y0 >= 0 && x1 <= w && y1 <= h) {
      locaux.push(e);
      continue;
    }
    secteurs.push({ x0: x0 - marge, y0: y0 - marge, x1: x1 + marge, y1: y1 + marge, emprises: [e] });
  }
  const groupes: Secteur[] = [];
  for (const s of secteurs) {
    for (;;) {
      const i = groupes.findIndex((v) => s.x0 <= v.x1 && s.x1 >= v.x0 && s.y0 <= v.y1 && s.y1 >= v.y0);
      if (i < 0) break;
      const [v] = groupes.splice(i, 1);
      s.x0 = Math.min(v.x0, s.x0);
      s.y0 = Math.min(v.y0, s.y0);
      s.x1 = Math.max(v.x1, s.x1);
      s.y1 = Math.max(v.y1, s.y1);
      s.emprises.push(...v.emprises);
    }
    groupes.push(s);
  }
  const rues = groupes.map((s) => rueDuSecteur(scene, s));
  return (x: number, z: number, cours = false) => rues.some((rue) => rue(x, z, cours));
}

/** La rue réunit les zones libres qui touchent le bord du secteur ; les autres sont des cours closes. */
function rueDuSecteur(scene: Scene, s: Secteur) {
  const r = partsDesCases({ metresPerTile: scene.metresPerTile, emprises: s.emprises });
  const largeur = (s.x1 - s.x0) * r.parCote, hauteur = (s.y1 - s.y0) * r.parCote;
  const x0 = (r.x0 - s.x0) * r.parCote, y0 = (r.y0 - s.y0) * r.parCote, pas = r.largeur * r.parCote;
  const zones = new Int32Array(largeur * hauteur);
  for (let i = 0; i < r.part.length; i++) {
    if (r.part[i] !== -1) continue;
    const x = x0 + i % pas, y = y0 + Math.floor(i / pas);
    if (x >= 0 && y >= 0 && x < largeur && y < hauteur) zones[y * largeur + x] = -1;
  }
  const file = new Int32Array(zones.length);
  const rues = new Set<number>();
  let numero = 0;
  for (let i = 0; i < zones.length; i++) {
    if (zones[i]) continue;
    numero++;
    let fin = 0;
    const visiter = (k: number) => {
      if (zones[k] !== 0) return;
      zones[k] = numero;
      file[fin++] = k;
    };
    visiter(i);
    for (let j = 0; j < fin; j++) {
      const k = file[j];
      if (k % largeur) visiter(k - 1);
      else rues.add(numero);
      if ((k + 1) % largeur) visiter(k + 1);
      else rues.add(numero);
      if (k < largeur || k >= zones.length - largeur) rues.add(numero);
      visiter(k - largeur);
      visiter(k + largeur);
    }
  }
  const origine = scene.origineDuReleve ?? { x: 0, z: 0 };
  const demi = sceneMetresPerTile(scene) / 2;
  return (x: number, z: number, cours = false) => {
    const u = Math.floor((x - origine.x + demi) / r.pasM) - s.x0 * r.parCote;
    const v = Math.floor((z - origine.z + demi) / r.pasM) - s.y0 * r.parCote;
    if (u < 0 || u >= largeur || v < 0 || v >= hauteur) return false;
    const zone = zones[v * largeur + u];
    return cours ? zone > 0 : rues.has(zone);
  };
}

function seuilDe(piece: PieceDeBati): PieceDeBati['seuil'] {
  if (piece.seuil) return piece.seuil;
  const face = piece.faces[0];
  if (face?.mat !== 'door') return;
  const [[x, , z], [u, , v]] = face.pts;
  return { centre: [(x + u) / 2, 0, (z + v) / 2], largeur: Math.hypot(u - x, v - z), hauteur: Math.min(2.35, face.pts[2][1]) };
}

/** Le chant ferme le panneau derrière les planches. La ferrure se retrouve sur les deux parements. */
function vantailDeLaPorte(p: PorteDuBati, naissance: number, pieces: PieceDeBati[], ornements: PieceDeBati[]) {
  const [x0, , z0] = p.seuil!.centre;
  const u = (x: number, z: number) => (x - x0) * p.nz - (z - z0) * p.nx;
  const rayon = p.largeur / 2;
  const mobiles = pieces.concat(ornements.filter((q) => q.emprise === p.emprise && q.cote === p.cote
    && q.faces.every((f) => f.pts.every(([x, , z]) => Math.abs(u(x, z)) < rayon))));
  const locales = mobiles.map((q) => ({
    ...q, tranche: 0, faces: q.faces.map((f) => ({
      ...f, pts: f.pts.map(([x, y, z]): PointDeBati => [u(x, z), y, (x - x0) * p.nx + (z - z0) * p.nz - (0.102 - 0.041)]),
    })),
  }));
  const dos = locales.filter((q) => !q.ornement).map((q) => ({
    ...q, faces: q.faces.map((f) => ({
      ...f, pts: f.pts.map(([x, y, z]): PointDeBati => [x, y, -z]).reverse(), uv: [...f.uv].reverse(),
    })),
  }));
  const chants = atelierDeBati();
  const contour = [[-rayon, 0], [rayon, 0]];
  for (let i = 0; i <= NB_PANS_CINTRE; i++) {
    const a = i * Math.PI / NB_PANS_CINTRE;
    contour.push([rayon * Math.cos(a), naissance + (p.hauteur - naissance) * Math.sin(a)]);
  }
  contour.forEach(([x, y], i) => {
    const [v, h] = contour[(i + 1) % contour.length];
    chants.face('ash', 0x523726, [[x, y, -0.036], [v, h, -0.036], [v, h, 0.036], [x, y, 0.036]], Math.hypot(v - x, h - y) / 2, 0.04);
  });
  return flush([...locales, ...dos, ...chants.pieces], { x: 0, z: 0 });
}

function pansDe(e: Emprise3) {
  return e.anneau.map(([x, z], cote) => {
    const [u, v] = e.anneau[(cote + 1) % e.anneau.length];
    const [nx, , nz] = normaleDehors(e, cote);
    const longueur = Math.hypot(u - x, v - z);
    const milieu = { emprise: e.id, cote, x: (x + u) / 2, z: (z + v) / 2, nx, nz, largeur: 1.24, hauteur: 2.12 };
    const a = { x, y: z }, b = { x: u, y: v };
    return { a, b, longueur, milieu, portes: [] as Omit<PorteDuBati, 'id'>[] };
  });
}
type Pan = ReturnType<typeof pansDe>[number];

function axeInterieurLibre(pans: Pan[], p: Omit<PorteDuBati, 'id'>) {
  const dedans = { x: p.x - p.nx * 0.85, y: p.z - p.nz * 0.85 };
  return pans.every(({ a, b, milieu }) => milieu.cote === p.cote
    || carreDeLaDistanceAuSegment(dedans, a, b) > (RETOUR_DE_POSE_M + RAYON_DE_L_OEIL_M) ** 2);
}

function degage(pans: Pan[], p: Omit<PorteDuBati, 'id'>) {
  const seuil = { x: p.x, y: p.z };
  return axeInterieurLibre(pans, p) && pans.every(({ a, b, milieu }) => milieu.cote === p.cote
    || carreDeLaDistanceAuSegment(seuil, a, b) > (p.largeur / 2) ** 2);
}

/** L'écart (m) jusqu'auquel deux murs qui se font face se touchent. */
export const ECART_MITOYEN_M = 0.15;

/** Le mur `p` s'adosse-t-il de toute sa longueur au mur `q` d'une autre maison ? */
const adosse = (p: Pan, q: Pan) => p.milieu.emprise !== q.milieu.emprise && p.milieu.nx * q.milieu.nx + p.milieu.nz * q.milieu.nz <= -0.99
  && [p.a, p.b].every((bout) => carreDeLaDistanceAuSegment(bout, q.a, q.b) <= ECART_MITOYEN_M ** 2);

function ouvertureExterieureLibre(p: PorteDuBati, portes: PorteDuBati[], rue: ReturnType<typeof rueDuPlateau>) {
  const dehors = { ...p, versDehors: true } as const;
  const proches = portes.filter((q) => q !== p && Math.hypot(p.x - q.x, p.z - q.z) < 1.5 * (p.largeur + q.largeur) + 1.5);
  const axes = proches.map((q) => ({
    a: { x: q.x - q.nx, y: q.z - q.nz }, b: { x: q.x + q.nx, y: q.z + q.nz },
  }));
  const balayages = proches.flatMap(vantauxDePorte).map(distanceAuDebattement);
  const rayons = Math.ceil(p.largeur * 1.7 / 0.08), pas = Math.ceil(p.largeur / 0.08);
  for (let i = 0; i <= rayons; i++) {
    const [axe, chant] = battantDePorte(dehors, i / rayons);
    for (let j = 0; j <= pas; j++) {
      const x = axe.x + (chant.x - axe.x) * j / pas, z = axe.z + (chant.z - axe.z) * j / pas;
      if ((x - p.x) * p.nx + (z - p.z) * p.nz >= 0.5 && !rue(x, z, true)) return false;
      const point = { x, y: z };
      if (axes.some(({ a, b }) => carreDeLaDistanceAuSegment(point, a, b) < (RAYON_DE_L_OEIL_M + 0.06) ** 2)
        || balayages.some((distance) => distance(point) < 0.12)) return false;
    }
  }
  return true;
}

/** Un vantail ouvert ne doit pas barrer l'axe d'une autre entrée. */
function choisirLesGonds(portes: PorteDuBati[]) {
  for (const p of portes) {
    if (p.seuil?.deuxVantaux || p.versDehors) continue;
    const proches = portes.filter((q) => p !== q && Math.hypot(p.x - q.x, p.z - q.z) < 3.5);
    if (!proches.length) continue;
    const gene = (porte: PorteDuBati) => {
      const [a, b] = battantDePorte(porte, 1).map(({ x, z }) => ({ x, y: z }));
      return proches.some((q) => {
        const c = { x: q.x, y: q.z }, d = { x: q.x - q.nx, y: q.z - q.nz };
        return seCoupent(a, b, c, d) || Math.min(carreDeLaDistanceAuSegment(a, c, d), carreDeLaDistanceAuSegment(b, c, d),
          carreDeLaDistanceAuSegment(c, a, b), carreDeLaDistanceAuSegment(d, a, b)) < RAYON_DE_L_OEIL_M ** 2;
      });
    };
    if (gene(p) && !gene({ ...p, gondADroite: true })) p.gondADroite = true;
  }
}

/** La baie `p` d'une cave de `b` ne donne-t-elle que sur une de ses pièces ? */
const caveOuverte = ({ pieces = [] }: Batiment, p: { x: number; z: number; niveau: number }) =>
  pieces.filter((q) => donneSur(p, { niveau: q.niveau, contour: q.contour.map(({ x, z }) => ({ x, y: z })) })).length === 1;

/** Les emprises dont l'entrée est tracée : une porte à leur façade, à celle d'une emprise du même bâtiment ou d'une tour
 *  que rejoint leur chemin de ronde, un ascenseur, ou une baie de cave qui sort du bâtiment. */
export function emprisesAuxEntreesTracees({ emprises = [], batiments = [] }: Scene) {
  const tracees = new Set(emprises.filter((e) => e.ajouts?.some((a) => a.cote !== undefined && (a.type === 'porteDeFacade' || a.type === 'portail'))).map((e) => e.id));
  for (const b of batiments)
    if (b.emprises.some((id) => tracees.has(id)) || b.passages?.some((p) => p.type === 'baie' && (p.ascenseur || (p.niveau < 0 && caveOuverte(b, p))))) for (const id of b.emprises) tracees.add(id);
  const rondes = emprises.flatMap(({ id, batisseur: b }) => b?.type === 'maisonMarchande' ? (b.courtines ?? []).filter((c) => !c.sansRonde).map((c) => [id, c.vers]) : []);
  for (let n = -1; n < tracees.size;) {
    n = tracees.size;
    for (const liees of rondes) if (liees.some((id) => tracees.has(id))) for (const id of liees) tracees.add(id);
  }
  return tracees;
}

/** La porte d'office qu'une maison garde de ses `portes` : sur la rue plutôt que sur la cour, puis du mur le plus long, puis du premier. */
function porteDOfficeGardee<P extends { p: Omit<PorteDuBati, 'id'>; pan: Pan; surLaRue: boolean }>(portes: readonly P[]): P | undefined {
  return [...portes].sort((a, b) => Number(b.surLaRue) - Number(a.surLaRue)
    || Math.round(b.pan.longueur * 10) - Math.round(a.pan.longueur * 10) || a.p.cote - b.p.cote)[0];
}

/** Les portes des maisons : celles qu'on y a tracées, et une seule d'office sur la rue à la maison qui n'en a aucune qui y donne ;
 *  une maison enclavée s'ouvre chez sa voisine. Les emprises d'un bâtiment sont une seule maison. */
export function portesDuBati(scene: Scene, pieces: readonly PieceDeBati[], decors: DecorsDuBati['auSol']): PorteDuBati[] {
  const emprises = emprisesDuBati({ ...scene, emprises: scene.emprises?.filter((e) => e.batisseur?.type === 'maisonMarchande') });
  if (!emprises.size) return [];
  const origine = scene.origineDuReleve ?? { x: 0, z: 0 }, mpc = sceneMetresPerTile(scene);
  const rez = scene.emprises!.map((e) => ({ id: e.id, contour: contourAuNiveau(e, 0, mpc) }));
  const rue = rueDuPlateau(scene, decors.map((contour) => ({ contour })), rez);
  const surRue = ({ x, z, nx, nz }: Omit<PorteDuBati, 'id'>) => [0.58, 1].every((d) => rue(x + nx * d, z + nz * d));
  const pans = new Map([...emprises.values()].map((e) => [e.id, pansDe(planAuNiveau(e, 0))]));
  const murs = [...pans.values()].flat();
  const voisins = (pan: Pan) => murs.filter((autre) => adosse(pan, autre) && adosse(autre, pan));
  const releves = new Set<PieceDeBati['seuil']>(), usures = new Map(pieces.map((p) => [p.emprise, p.usure]));
  const vantaux = new Map<PieceDeBati['seuil'], PieceDeBati[]>();
  const ornements: PieceDeBati[] = [];
  const entreesTracees = emprisesAuxEntreesTracees(scene);
  for (const piece of pieces) {
    if (piece.cote === null) continue;
    if (piece.ornement) ornements.push(piece);
    if (piece.vantail) {
      if (!vantaux.has(piece.seuil)) vantaux.set(piece.seuil, []);
      vantaux.get(piece.seuil)!.push(piece);
    }
    if (piece.seuil) {
      if (releves.has(piece.seuil)) continue;
      releves.add(piece.seuil);
    }
    const seuil = seuilDe(piece);
    if (!seuil) continue;
    if (!piece.seuil && entreesTracees.has(piece.emprise)) continue;
    const pan = pans.get(piece.emprise)?.[piece.cote];
    if (!pan || voisins(pan).length) continue;
    const { milieu: m, longueur, portes } = pan;
    const [x, , z] = seuil.centre;
    const u = (x - m.x) * m.nz - (z - m.z) * m.nx;
    const largeur = seuil.naissance !== undefined || seuil.maconnerie || seuil.deuxVantaux ? seuil.largeur : Math.max(1.15, Math.min(1.55, seuil.largeur));
    if (Math.abs(u) + largeur / 2 > longueur / 2) continue;
    const p = {
      ...m, x: m.x + u * m.nz, z: m.z - u * m.nx, largeur, hauteur: seuil.hauteur,
      seuil: piece.seuil, maconnerie: seuil.maconnerie, ...(seuil.ouverteAuDepart && { ouverteAuDepart: true as const }), ...(seuil.verrous && { verrous: seuil.verrous }),
    };
    const devant = { x: (p.x + RAYON_DE_L_OEIL_M * p.nx - origine.x) / mpc, y: (p.z + RAYON_DE_L_OEIL_M * p.nz - origine.z) / mpc };
    if (piece.seuil && !seuil.maconnerie) {
      if (rez.some((e) => e.id !== p.emprise && dansLeContour(devant, e.contour))) continue;
    } else if (!degage(pans.get(piece.emprise)!, p) || !rue(p.x + p.nx * 0.55, p.z + p.nz * 0.55, true)) continue;
    const chevauche = portes.findIndex((q) => Math.hypot(q.x - p.x, q.z - p.z) < (q.largeur + largeur) / 2);
    if (chevauche < 0) portes.push(p);
    else if (p.seuil && !portes[chevauche].seuil) portes[chevauche] = p;
  }
  const enBatiment = new Map((scene.batiments ?? []).flatMap((b) => b.emprises.map((id) => [id, b.emprises] as const)));
  const maisons = new Map(scene.emprises!.filter((e) => pans.has(e.id)).map((e) => {
    const ids = (enBatiment.get(e.id) ?? [e.id]).filter((id) => pans.has(id));
    return [ids[0], ids] as const;
  }));
  const aveugles = new Map(scene.emprises!.map((e) => [e.id, e.cotesAveugles]));
  const accessibles = new Set<string>();
  for (const ids of maisons.values()) {
    const cotes = ids.flatMap((id) => pans.get(id)!), libre = (p: Omit<PorteDuBati, 'id'>) => degage(pans.get(p.emprise)!, p);
    const entrees = cotes.flatMap((pan) => pan.portes.map((p) => ({ p, pan, surLaRue: surRue(p) && libre(p) })));
    const office = entrees.some(({ p }) => p.seuil?.tracee && surRue(p)) ? undefined : porteDOfficeGardee(entrees.filter(({ p }) => !p.seuil?.tracee));
    const desservie = ids.some((id) => entreesTracees.has(id)) || entrees.some(({ surLaRue }) => surLaRue);
    const acces = desservie ? undefined
      : cotes.filter((pan) => pan.longueur >= 1.5 && !aveugles.get(pan.milieu.emprise)?.includes(pan.milieu.cote)
        && !voisins(pan).length && surRue(pan.milieu) && libre(pan.milieu)
        && pan.portes.every((p) => Math.hypot(p.x - pan.milieu.x, p.z - pan.milieu.z) > (p.largeur + pan.milieu.largeur) / 2 + 0.2))
        .sort((a, b) => a.portes.length - b.portes.length || b.longueur - a.longueur)[0];
    for (const pan of cotes) pan.portes = pan.portes.filter((p) => p.seuil?.tracee);
    if (acces) acces.portes.push(acces.milieu);
    else if (office) office.pan.portes.push(office.p);
    if (desservie || acces) for (const id of ids) accessibles.add(id);
  }
  for (;;) {
    const ajoutes: string[] = [];
    for (const ids of maisons.values()) {
      if (accessibles.has(ids[0])) continue;
      const passages = ids.flatMap((id) => pans.get(id)!).filter((pan) => pan.longueur >= 1.5 && degage(pans.get(pan.milieu.emprise)!, pan.milieu))
        .sort((a, b) => Math.round(b.longueur * 10) - Math.round(a.longueur * 10));
      for (const pan of passages) {
        const autre = murs.find((q) => adosse(pan, q) && accessibles.has(q.milieu.emprise)
          && degage(pans.get(q.milieu.emprise)!, { ...q.milieu, x: pan.milieu.x, z: pan.milieu.z, largeur: pan.milieu.largeur }));
        if (!autre) continue;
        const { emprise, cote } = autre.milieu;
        pan.portes.push({ ...pan.milieu, voisine: { emprise, cote } });
        ajoutes.push(...ids);
        break;
      }
    }
    if (!ajoutes.length) break;
    for (const id of ajoutes) accessibles.add(id);
  }
  const portes: PorteDuBati[] = [...pans.values()].flatMap((cotes) => cotes.flatMap(({ portes }) =>
    portes.map((p, j) => ({ ...p, id: `emprise|${p.emprise}|${p.cote}|${j}|0` }))));
  for (const p of portes) {
    if (!p.seuil || p.seuil.centre[1] !== 0 || p.seuil.deuxVantaux || p.voisine || p.leveeM) continue;
    if (!axeInterieurLibre(pans.get(p.emprise)!, p) && ouvertureExterieureLibre(p, portes, rue)) p.versDehors = true;
  }
  choisirLesGonds(portes);
  for (const p of portes) {
    if (p.seuil?.deuxVantaux) p.vantail = vantailDuPortail(p.largeur / 2, p.hauteur, p.seuil.teinte!, p.seuil.modele, usures.get(p.emprise));
    else if (p.seuil?.naissance !== undefined) p.vantail = vantailDeLaPorte(p, p.seuil.naissance, vantaux.get(p.seuil)!, ornements);
  }
  return portes;
}
