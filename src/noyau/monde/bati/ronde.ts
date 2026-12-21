import { carreDeLaDistanceAuSegment } from '../../../geometry/contour';
import type { Emprise, Scene } from '../scene';
import { emprisesDuBati, EPS, planAuNiveau, type Emprise3 } from './angles';
import { coteDuPalier, type EscalierDuBati } from './escaliersDuBati';
import { repereDeBalcon } from './visExterieure';

type Point = { x: number; y: number };
type Centre = { x: number; z: number };
type Anneau = Emprise3['anneau'];
type Tour = {
  plan: Emprise3; centre: Centre; riveVers?: string; chenalVers?: string; courtineVers?: string; coudeDeCourtine?: Centre;
  passageVoute?: boolean; niveau: number; sol: number; escalier?: EscalierDuBati;
  bords: { origine: Point; baies: BaieDeRonde[] }[];
  voisines: Set<Tour>;
};
export interface BaieDeRonde {
  emprise: string; cote: number; debut: Point; fin: Point; sol: number; hauteurM?: number;
}
export interface TraveeDeRonde {
  emprise: string; centre: Centre; angle: number; sol: number; type: 'arche' | 'chenal' | 'courtine' | 'passage';
  coupes: number[]; gauche: (z: number) => number; droite: (z: number) => number;
  l: number; r: number; courte?: true;
}
export interface PlanDeRonde { travees: TraveeDeRonde[]; baies: BaieDeRonde[] }

export const DEMI_RONDE = 1.6;
const demiBaie = 0.96;
function contourDeTour(t: Tour) {
  const bords = t.plan.sens > 0 ? t.bords : t.bords.slice().reverse();
  return bords.flatMap(({ origine, baies }) => {
    const distance = ({ debut }: BaieDeRonde) => (debut.x - origine.x) ** 2 + (debut.y - origine.y) ** 2;
    baies.sort((a, b) => distance(a) - distance(b));
    return [origine, ...baies.flatMap(({ debut, fin }) => [debut, fin])];
  });
}

/** Intersection du parement extérieur avec une parallèle à l’axe de l’arche. */
function appui(anneau: Anneau, sens: number) {
  function intersection(z: number) {
    let bord = -Infinity, cote = -1;
    anneau.forEach(([u, v], i) => {
      const [x, y] = anneau[(i + 1) % anneau.length];
      if (v === y || z < Math.min(v, y) || z > Math.max(v, y)) return;
      const d = sens * (u + (x - u) * (z - v) / (y - v));
      if (d > bord) { bord = d; cote = i; }
    });
    return { x: sens * bord, cote };
  }
  return { anneau, sens, x: (z: number) => intersection(z).x, cote: intersection(0).cote };
}

function repere(centre: Centre, cible: Centre) {
  const dx = cible.x - centre.x, dz = cible.z - centre.z, angle = Math.atan2(dz, dx);
  const c = Math.cos(angle), s = Math.sin(angle);
  const monde = (u: number, v: number): Point => ({ x: centre.x + c * u - s * v, y: centre.z + s * u + c * v });
  const local = (x: number, z: number): [number, number] => [
    (x - centre.x) * c + (z - centre.z) * s, (z - centre.z) * c - (x - centre.x) * s,
  ];
  return { centre, angle, longueur: Math.hypot(dx, dz), monde, local };
}

function passage(tour: Tour, mur: ReturnType<typeof appui>, axe: ReturnType<typeof repere>) {
  const { anneau, sens } = mur, cage = tour.escalier!;
  const [avant, lateral] = axe.local(cage.x, cage.z);
  const proche = Math.abs(mur.x(0) - avant) < 2 * (cage.rayon + 0.3);
  const point = (z: number) => axe.monde(mur.x(z), z);
  let choix: { baie: BaieDeRonde; demi: number; ecart: number } | undefined;
  for (let i = 0; i < anneau.length; i++) {
    const cote = (mur.cote + i) % anneau.length;
    const [x, v] = anneau[cote], [X, V] = anneau[(cote + 1) % anneau.length];
    const min = Math.max(-DEMI_RONDE, Math.min(v, V) + 0.05);
    const max = Math.min(DEMI_RONDE, Math.max(v, V) - 0.05);
    const demi = Math.min(demiBaie, (max - min) / 2);
    if (demi < 0.6) continue;
    const decalage = proche ? -Math.sign(lateral) * (DEMI_RONDE - demi) : 0;
    const z = Math.max(min + demi, Math.min(max - demi, decalage));
    const surPan = (p: number) => Math.abs(mur.x(p) - (x + (X - x) * (p - v) / (V - v))) < EPS;
    if (!surPan(z - demi) || !surPan(z + demi)) continue;
    const ecart = Math.abs(z - decalage);
    if (choix && (demi < choix.demi - EPS || (Math.abs(demi - choix.demi) <= EPS && ecart >= choix.ecart))) continue;
    const baie = { emprise: tour.plan.id, cote, debut: point(z - sens * demi), fin: point(z + sens * demi), sol: tour.sol };
    choix = { baie, demi, ecart };
  }
  return choix?.baie;
}

/** Rejoindre le parapet en longeant chaque pan depuis le jambage. Le retrait côté tablier évite
 * de superposer les deux sens de parcours d'un même mur dans le contour de marche. */
function bordDuTablier(mur: ReturnType<typeof appui>, axe: ReturnType<typeof repere>, baie: BaieDeRonde, z: number) {
  const jambage = z * mur.sens < 0 ? baie.debut : baie.fin;
  const [, origine] = axe.local(jambage.x, jambage.y);
  if (Math.abs(origine - z) < EPS) return [];
  const sens = Math.sign(z);
  const angles = mur.anneau.filter(([x, v]) => (v - origine) * sens > EPS && (z - v) * sens > EPS
    && Math.abs(x - mur.x(v)) < EPS).map(([, v]) => v).sort((a, b) => sens * (a - b));
  return [...angles, z].map((v) => axe.monde(mur.x(v) + mur.sens * 0.003, v));
}

function relier(plan: PlanDeRonde, depart: Tour, opposee: Tour, type: TraveeDeRonde['type'], suite: Map<Point, Point>) {
  const coude = type === 'courtine' ? depart.coudeDeCourtine : undefined;
  const debut = repere(depart.centre, coude ?? opposee.centre);
  const fin = coude ? repere(coude, opposee.centre) : debut;
  const g = appui(depart.plan.anneau.map(([x, z]) => debut.local(x, z)), 1);
  const d = appui(opposee.plan.anneau.map(([x, z]) => fin.local(x, z)), -1);
  const coupes = [...new Set([-2.2, 2.2, ...[...g.anneau, ...d.anneau].map((p) => p[1]).filter((z) => Math.abs(z) < 2.2)])].sort((a, b) => a - b);
  const gauches = coupes.map(g.x), droites = coupes.map(d.x);
  const gaucheMax = Math.max(...gauches), droiteMin = Math.min(...droites);
  const l = gaucheMax + 0.85, r = droiteMin - 0.85;
  const { sol } = depart;
  const commun = { emprise: depart.plan.id, sol, type, coupes };
  // Intersection des parallèles à chaque profondeur, du pied de la courtine aux chaperons.
  const pente = Math.tan((fin.angle - debut.angle) / 2);
  const joint = (z: number) => debut.longueur - z * pente;
  if (!Number.isFinite(l + r)) return;
  if (coude) {
    const marge = 2.2 * Math.abs(pente);
    if (debut.longueur - marge <= l || r <= marge) return;
    plan.travees.push(
      { ...commun, centre: debut.centre, angle: debut.angle, gauche: g.x, droite: joint, l, r: debut.longueur - marge },
      { ...commun, centre: fin.centre, angle: fin.angle, gauche: (z) => z * pente, droite: d.x, l: marge, r },
    );
  } else {
    if (type === 'courtine') {
      if (!gauches.every((x, i) => Number.isFinite(droites[i] - x) && droites[i] - x > EPS)) return;
    } else if (r - l < 3) return;
    const portee = r - l < 3 ? { l: gaucheMax, r: droiteMin, courte: true as const } : { l, r };
    plan.travees.push({ ...commun, centre: debut.centre, angle: debut.angle, gauche: g.x, droite: d.x, ...portee });
  }
  if (!depart.escalier || !opposee.escalier || opposee.niveau !== depart.niveau || Math.abs(opposee.sol - sol) > EPS) return;
  const a = passage(depart, g, debut), b = passage(opposee, d, fin);
  if (!a || !b) return;
  plan.baies.push(a, b);
  depart.bords[a.cote].baies.push(a);
  opposee.bords[b.cote].baies.push(b);
  depart.voisines.add(opposee);
  opposee.voisines.add(depart);
  const gauche = a, droite = b;
  function chemin(z: number) {
    const voie = bordDuTablier(g, debut, gauche, z);
    if (coude) voie.push(debut.monde(joint(z), z));
    voie.push(...bordDuTablier(d, fin, droite, z).reverse());
    return z < 0 ? voie : voie.reverse();
  }
  function raccorder(points: Point[]) {
    for (let i = 1; i < points.length; i++) suite.set(points[i - 1], points[i]);
  }
  raccorder([a.debut, ...chemin(-DEMI_RONDE), b.fin]);
  raccorder([b.debut, ...chemin(DEMI_RONDE), a.fin]);
}

function assembler(composante: Set<Tour>, suite: Map<Point, Point>) {
  const sommets: Point[] = [];
  for (const tour of composante) {
    const bord = contourDeTour(tour);
    // Au premier jambage, le successeur suit déjà le tablier vers la tour opposée.
    bord.forEach((p, i) => {
      if (!suite.has(p)) suite.set(p, bord[(i + 1) % bord.length]);
    });
    sommets.push(...bord);
  }
  const contours: Point[][] = [];
  for (const premier of sommets) {
    if (!suite.has(premier)) continue;
    const contour: Point[] = [];
    let p = premier;
    do {
      const suivant = suite.get(p);
      if (!suivant) throw new Error('Contour de chemin de ronde interrompu.');
      contour.push(p);
      suite.delete(p);
      p = suivant;
    } while (p !== premier);
    contours.push(contour);
  }
  const ids = [...composante].map((t) => t.plan.id);
  for (const t of composante) {
    t.escalier!.ronde = { niveau: t.niveau, contours, voisines: ids.filter((id) => id !== t.plan.id) };
  }
}

function tracerBalcons(plan: PlanDeRonde, e: Emprise, reference: Emprise3, escalier: EscalierDuBati) {
  for (const dalle of e.ajouts ?? []) {
    if (dalle.type !== 'boite' || !dalle.acces || dalle.cote === undefined) continue;
    const { niveau, largeurM, hauteurM } = dalle.acces, cote = dalle.cote;
    const { point, tx, ty, demi, saillie } = repereDeBalcon(reference, dalle, cote, niveau);
    const r = largeurM / 2;
    const debut = point(-r), fin = point(r);
    const bord = demi > r + EPS ? [
      debut, point(-r, 0.04), point(-demi, 0.04), point(-demi, saillie),
      point(demi, saillie), point(demi, 0.04), point(r, 0.04), fin,
    ] : [debut, point(-r, saillie), point(r, saillie), fin];
    function prolonger(contour: Point[]) {
      const i = contour.findIndex((a, j) => {
        const b = contour[(j + 1) % contour.length];
        return carreDeLaDistanceAuSegment(debut, a, b) < EPS ** 2 && carreDeLaDistanceAuSegment(fin, a, b) < EPS ** 2;
      });
      if (i < 0) return false;
      const a = contour[i], b = contour[(i + 1) % contour.length];
      contour.splice(i + 1, 0, ...((b.x - a.x) * tx + (b.y - a.y) * ty > 0 ? bord : bord.slice().reverse()));
      return true;
    }
    escalier.contoursParNiveau ??= Array.from({ length: escalier.niveaux }, (_, i) => planAuNiveau(reference, i).anneau.map(([x, y]) => ({ x, y })));
    if (!prolonger(escalier.contoursParNiveau[niveau])
      || (escalier.ronde?.niveau === niveau && !escalier.ronde.contours.some(prolonger))) {
      throw new Error(`La baie du balcon ne tient pas sur le pan ${cote} de ${e.id}.`);
    }
    plan.baies.push({ emprise: e.id, cote, debut, fin, sol: coteDuPalier(escalier, niveau), hauteurM });
  }
}

export function toursDeRive(scene: Scene): Set<string> {
  const rives = new Set<string>();
  for (const { batisseur: b } of scene.emprises ?? []) {
    if (b?.type === 'maisonMarchande' && b.tourDeTreuil) rives.add(b.tourDeTreuil.riveVers);
  }
  return rives;
}

export function tracerRondes(scene: Scene, escaliers: readonly EscalierDuBati[]): PlanDeRonde {
  const plan: PlanDeRonde = { travees: [], baies: [] };
  const rives = toursDeRive(scene);
  const reliees = new Set(rives);
  for (const { id, batisseur: b } of scene.emprises ?? []) {
    if (b?.type !== 'maisonMarchande') continue;
    if (b.courtineVers) {
      reliees.add(id);
      reliees.add(b.courtineVers);
    }
    if (b.tourDeTreuil?.chenalVers) reliees.add(b.tourDeTreuil.chenalVers);
  }
  const emprises = (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'maisonMarchande'
    && (e.batisseur.tourDeTreuil || reliees.has(e.id) || e.ajouts?.some((a) => a.type === 'boite' && a.acces)));
  const plans = emprisesDuBati({ ...scene, emprises });
  const tours = new Map<string, Tour>();
  for (const e of emprises) {
    const b = e.batisseur, reference = plans.get(e.id);
    if (!reference || !e.repere || b?.type !== 'maisonMarchande' || (!b.tourDeTreuil && !reliees.has(e.id))) continue;
    const escalier = escaliers.find((s) => s.emprise === e.id), niveau = b.niveauDeRonde ?? b.floors - 1;
    const p = planAuNiveau(reference, niveau);
    const sol = escalier ? coteDuPalier(escalier, niveau) : niveau * b.story;
    const bords = p.anneau.map((_, i) => {
      const [x, y] = p.anneau[p.sens > 0 ? i : (i + 1) % p.anneau.length];
      return { origine: { x, y }, baies: [] };
    });
    tours.set(e.id, { plan: p, centre: e.repere, ...b.tourDeTreuil, courtineVers: b.courtineVers, coudeDeCourtine: b.coudeDeCourtine,
      passageVoute: b.passageVoute, niveau, sol, escalier, bords, voisines: new Set() });
  }
  const ordre = (a: Tour, b: Tour) => a.plan.id.localeCompare(b.plan.id);
  const ordonnees = [...tours.values()].sort(ordre);
  const liaisons = new Set<string>();
  const suite = new Map<Point, Point>();
  for (const t of ordonnees) {
    function joindre(id: string | undefined, type: TraveeDeRonde['type']) {
      const autre = id && tours.get(id);
      if (!autre || autre === t) return;
      const cle = JSON.stringify([t.plan.id, autre.plan.id].sort());
      if (liaisons.has(cle)) return;
      liaisons.add(cle);
      relier(plan, t, autre, type, suite);
    }
    joindre(t.riveVers, 'arche');
    joindre(t.chenalVers, 'chenal');
    joindre(t.courtineVers, t.passageVoute ? 'passage' : 'courtine');
  }
  const visites = new Set<Tour>();
  for (const t of ordonnees) {
    if (!t.voisines.size || visites.has(t)) continue;
    const composante = new Set([t]);
    for (const tour of composante) {
      visites.add(tour);
      for (const voisine of tour.voisines) composante.add(voisine);
    }
    assembler(composante, suite);
  }
  for (const e of emprises) {
    const p = plans.get(e.id), escalier = escaliers.find((s) => s.emprise === e.id);
    if (p && escalier) tracerBalcons(plan, e, p, escalier);
  }
  return plan;
}
