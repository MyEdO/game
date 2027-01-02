import { t } from '../../../i18n';
import type { Emprise } from '../scene';
import { emprisesDuBati, EPS, planAuNiveau, type Emprise3 } from './angles';
import { coteDuPalier, type EscalierDuBati } from './escaliersDuBati';
import { toursDeLEnceinte } from './enceinte';
import type { MaisonMarchande } from './comble';

type Point = { x: number; y: number };
type Centre = { x: number; z: number };
type Anneau = Emprise3['anneau'];
type Courtine = NonNullable<MaisonMarchande['courtines']>[number];
type Tour = {
  plan: Emprise3; centre: Centre; riveVers?: string; chenalVers?: string; courtines: readonly Courtine[]; pierre: string; parement: MaisonMarchande['parement'];
  niveau: number; sol: number; escalier?: EscalierDuBati;
  bords: { origine: Point; baies: BaieDeRonde[] }[];
  voisines: Set<Tour>;
};
export interface BaieDeRonde {
  emprise: string; cote: number; debut: Point; fin: Point; sol: number;
}
export interface TraveeDeRonde {
  emprise: string; centre: Centre; angle: number; sol: number; type: 'arche' | 'chenal' | 'courtine' | 'passage';
  coupes: number[]; gauche: (z: number) => number; droite: (z: number) => number;
  l: number; r: number; courte?: true;
  /** La pierre des tours et son parement, que prend la courtine. */
  pierre: string;
  parement?: MaisonMarchande['parement'];
  faceDesChamps?: Courtine['faceDesChamps'];
}
/** Sur l'eau, la clé et les bandeaux tiennent entre le sommet de l'arche et la ronde. */
export function archeDeLaTravee({ type, l, r, sol }: TraveeDeRonde) {
  if (type === 'passage') {
    const sommet = 0.75 * sol, fleche = Math.min((r - l) / 2, 0.4 * sommet);
    return { naissance: sommet - fleche, fleche };
  }
  const sommet = sol - 2.25, naissance = sommet * 10.1 / 14.75;
  return { naissance, fleche: sommet - naissance };
}

/** Le tablier entre deux tours : son plancher, et l'axe de chacun de ses parapets. */
export interface TablierDeRonde { emprise: string; niveau: number; sol: number; contour: Point[]; parapets: Point[][] }
export interface PlanDeRonde { travees: TraveeDeRonde[]; baies: BaieDeRonde[]; tabliers: TablierDeRonde[] }

export const DEMI_RONDE = 1.6;
export const PARAPET = { axeM: DEMI_RONDE + 0.29, epaisseurM: 0.58, hauteurM: 0.81 };
/** La hauteur (m) de la baie d'une ronde ou d'une vis extérieure. */
export const HAUTEUR_DE_BAIE_M = 2.35;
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

/** Trace la liaison de deux tours, ou rend la raison qui l'empêche. */
function relier(plan: PlanDeRonde, depart: Tour, opposee: Tour, type: TraveeDeRonde['type'], suite: Map<Point, Point>, { coude, sansRonde, largeurDuPassageM, faceDesChamps }: Omit<Courtine, 'vers' | 'passageVoute'>): string | undefined {
  const debut = repere(depart.centre, coude ?? opposee.centre);
  const fin = coude ? repere(coude, opposee.centre) : debut;
  const g = appui(depart.plan.anneau.map(([x, z]) => debut.local(x, z)), 1);
  const d = appui(opposee.plan.anneau.map(([x, z]) => fin.local(x, z)), -1);
  const coupes = [...new Set([-2.2, 2.2, ...[...g.anneau, ...d.anneau].map((p) => p[1]).filter((z) => Math.abs(z) < 2.2)])].sort((a, b) => a - b);
  const gauches = coupes.map(g.x), droites = coupes.map(d.x);
  const gaucheMax = Math.max(...gauches), droiteMin = Math.min(...droites);
  const l = gaucheMax + 0.85, r = droiteMin - 0.85;
  const { sol } = depart;
  const commun = { emprise: depart.plan.id, sol, type, coupes, pierre: depart.pierre, parement: depart.parement, faceDesChamps };
  // Intersection des parallèles à chaque profondeur, du pied de la courtine aux chaperons.
  const pente = Math.tan((fin.angle - debut.angle) / 2);
  const joint = (z: number) => debut.longueur - z * pente;
  const etroite = !gauches.every(Number.isFinite) ? depart : !droites.every(Number.isFinite) ? opposee : undefined;
  if (etroite) return t('bati.ronde.refus.mur-trop-large', { tour: etroite.plan.id });
  if (coude) {
    const marge = 2.2 * Math.abs(pente);
    if (debut.longueur - marge <= l || r <= marge) return t('bati.ronde.refus.coude');
    plan.travees.push(
      { ...commun, centre: debut.centre, angle: debut.angle, gauche: g.x, droite: joint, l, r: debut.longueur - marge },
      { ...commun, centre: fin.centre, angle: fin.angle, gauche: (z) => z * pente, droite: d.x, l: marge, r },
    );
  } else {
    if (type === 'courtine') {
      if (!gauches.every((x, i) => droites[i] - x > EPS)) return t('bati.ronde.refus.tours-jointes');
    } else if (r - l < 3) return t('bati.ronde.refus.tours-trop-proches');
    const portee = largeurDuPassageM && largeurDuPassageM < r - l ? { l: (l + r - largeurDuPassageM) / 2, r: (l + r + largeurDuPassageM) / 2 } : r - l < 3 ? { l: gaucheMax, r: droiteMin, courte: true as const } : { l, r };
    plan.travees.push({ ...commun, centre: debut.centre, angle: debut.angle, gauche: g.x, droite: d.x, ...portee });
  }
  if (sansRonde || !depart.escalier || !opposee.escalier || opposee.niveau !== depart.niveau || Math.abs(opposee.sol - sol) > EPS) return undefined;
  const a = passage(depart, g, debut), b = passage(opposee, d, fin);
  if (!a || !b) return undefined;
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
  const nord = [a.debut, ...chemin(-DEMI_RONDE), b.fin], sud = [b.debut, ...chemin(DEMI_RONDE), a.fin];
  raccorder(nord);
  raccorder(sud);
  const parapets = [-PARAPET.axeM, PARAPET.axeM].map((z) => [debut.monde(g.x(z), z), ...(coude ? [debut.monde(joint(z), z)] : []), fin.monde(d.x(z), z)]);
  plan.tabliers.push({ emprise: depart.plan.id, niveau: depart.niveau, sol, contour: [...nord, ...sud], parapets });
  return undefined;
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

/** `enFace` : les tours qu'une courtine rejoint hors de `scene` ; elle s'arrête à leur mur. `refus` : les liaisons écrites qui ne se tracent pas, et pourquoi. */
export function tracerRondes({ emprises: siennes = [], ...scene }: Parameters<typeof emprisesDuBati>[0], escaliers: readonly EscalierDuBati[], enFace: readonly Emprise[] = []): PlanDeRonde & { refus: string[] } {
  const plan: ReturnType<typeof tracerRondes> = { travees: [], baies: [], tabliers: [], refus: [] };
  const leurs = new Set(enFace.map((e) => e.id)), reliees = toursDeLEnceinte({ ...scene, emprises: siennes });
  for (const { id, batisseur: b } of siennes) if (b?.type === 'maisonMarchande') for (const { vers } of b.courtines ?? []) reliees.add(id).add(vers);
  const emprises = [...siennes, ...enFace].filter((e) => reliees.has(e.id));
  const plans = emprisesDuBati({ ...scene, emprises });
  const tours = new Map<string, Tour>();
  for (const e of emprises) {
    const b = e.batisseur, reference = plans.get(e.id);
    if (!reference || !e.repere || b?.type !== 'maisonMarchande') continue;
    const escalier = escaliers.find((s) => s.emprise === e.id), niveau = b.niveauDeRonde ?? b.floors - 1;
    const p = planAuNiveau(reference, niveau);
    const sol = escalier ? coteDuPalier(escalier, niveau) : niveau * b.story;
    const bords = p.anneau.map((_, i) => {
      const [x, y] = p.anneau[p.sens > 0 ? i : (i + 1) % p.anneau.length];
      return { origine: { x, y }, baies: [] };
    });
    tours.set(e.id, { plan: p, centre: e.repere, ...b.tourDeTreuil, courtines: b.courtines ?? [], pierre: b.pierre, parement: b.parement,
      niveau, sol, escalier, bords, voisines: new Set() });
  }
  const ordre = (a: Tour, b: Tour) => a.plan.id.localeCompare(b.plan.id);
  const ordonnees = [...tours.values()].sort(ordre);
  const liaisons = new Set<string>();
  const suite = new Map<Point, Point>();
  for (const tour of ordonnees) {
    if (leurs.has(tour.plan.id)) continue;
    function joindre(id: string | undefined, type: TraveeDeRonde['type'], courtine: Partial<Courtine> = {}) {
      const autre = id && tours.get(id);
      if (!autre || autre === tour) return;
      const cle = JSON.stringify([tour.plan.id, autre.plan.id].sort());
      if (liaisons.has(cle)) return;
      liaisons.add(cle);
      const raison = relier(plan, tour, autre, type, suite, courtine);
      if (raison) plan.refus.push(t('bati.ronde.refus', { de: tour.plan.id, vers: autre.plan.id, raison }));
    }
    joindre(tour.riveVers, 'arche');
    joindre(tour.chenalVers, 'chenal');
    for (const c of tour.courtines) joindre(c.vers, c.passageVoute ? 'passage' : 'courtine', c);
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
  return plan;
}

/** Les courtines écrites d'une ville entière que la ronde ne trace pas : leurs deux tours et la raison, en français. */
export function refusDesCourtines(scene: Parameters<typeof tracerRondes>[0]): string[] {
  const ids = new Set(scene.emprises?.map((e) => e.id));
  const absentes = (scene.emprises ?? []).flatMap(({ id, batisseur: b }) => (b?.type === 'maisonMarchande' ? b.courtines ?? [] : [])
    .filter(({ vers }) => !ids.has(vers)).map(({ vers }) => t('bati.ronde.refus', { de: id, vers, raison: t('bati.ronde.refus.inconnue', { tour: vers }) })));
  return [...absentes, ...tracerRondes(scene, []).refus];
}
