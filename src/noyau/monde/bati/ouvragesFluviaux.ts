import earcut from 'earcut';
import { aireOrientee, carreDeLaDistanceAuSegment, normalesDeCoupe } from '../../../geometry/contour';
import type { Scene } from '../scene';
import { emprisesDuBati, EPS, type Emprise3 } from './angles';
import { poserArchesFluviales } from './archesFluviales';
import type { AtelierDeBati, PointDeBati } from './atelier';
import { poserEstacade, solsDeLEstacade } from './estacade';
import { toursDeRive } from './enceinte';
import { batirLePont } from './pontNain';
import type { PlanDeRonde } from './ronde';
import type { MaisonMarchande } from './comble';

type Point = { x: number; y: number };
type Ponton = NonNullable<MaisonMarchande['ponton']>;
type Coupe = [Point, Point];
/** Le contour d'un ouvrage praticable et la hauteur de son sol au-dessus de la rue ; sur une rampe, il va de `hauteur` en `de` à
 *  la sienne en `a`. */
export type SolFluvial = { contour: Point[]; hauteur: number; rampe?: { de: Point; a: Point; hauteur: number } };

const bois = [0x8f7a63, 0x77604a, 0x9c866d, 0x6e5a47, 0x88705a];
const distance = (p: Point, q: Point) => Math.hypot(q.x - p.x, q.y - p.y);
const entre = (p: Point, q: Point, t: number) => ({ x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t });

/** Un mur de moellons de `p` à `q`, de `pied` à `hauteur`. */
export function parement(a: AtelierDeBati, p: Point, q: Point, hauteur: number, pied = -4, { mat, teinte } = { mat: 'fieldstone', teinte: 0x908777 }) {
  const l = distance(p, q);
  a.base(p.x, p.y, Math.atan2(q.y - p.y, q.x - p.x));
  a.face(mat, teinte, [[l, pied, 0], [0, pied, 0], [0, hauteur, 0], [l, hauteur, 0]], l / 2.4, (hauteur - pied) / 2.4);
  return l;
}

/** Les deux rives du fleuve, maçonnées sous le sol de la ville d'une section à l'autre, sous leur margelle. */
function rivesMaconnees(a: AtelierDeBati, fleuve: NonNullable<Scene['fleuve']>) {
  const sol = -0.03;
  fleuve.slice(1).forEach((est, i) => {
    const ouest = fleuve[i];
    a.rattacher(`fleuve-${i}`, null, 'masse');
    for (const [p, q] of [[{ x: est.x, y: est.nord }, { x: ouest.x, y: ouest.nord }], [{ x: ouest.x, y: ouest.sud }, { x: est.x, y: est.sud }]]) {
      const l = parement(a, p, q, sol);
      a.box(l / 2, sol - 0.15, 0.13, l, 0.3, 0.44, 'stone', 0x8d8474, 2);
    }
  });
}

function fondations(a: AtelierDeBati, tour: Emprise3) {
  const contour = tour.anneau.map(([x, y]) => ({ x, y }));
  if (tour.sens < 0) contour.reverse();
  const o = contour[0];
  a.base(o.x, o.y);
  a.face('stone', 0xafa596, contour.slice().reverse().map((p) => [p.x - o.x, 0, p.y - o.y]),
    1, 1, 0, 0, contour.slice().reverse().map((p) => [(p.x - o.x) / 2, (p.y - o.y) / 2]));
  contour.forEach((p, i) => {
    const l = parement(a, p, contour[(i + 1) % contour.length], 0);
    for (const y of [-2.4, -0.32]) a.box(l / 2, y, 0, l + 0.08, 0.22, 0.24, 'stone', 0xbeb3a1);
  });
  return contour;
}

function quaiDePierre(a: AtelierDeBati, quai: NonNullable<Scene['quais']>[number]) {
  const contour = quai.bord.concat([...quai.arriere].reverse()).map(({ x, z }) => ({ x, y: z }));
  const direct = aireOrientee(contour) > 0;
  const sol = -0.015, pierres = [0xbdb3a3, 0xb5ab9b, 0xc3b9a9, 0xb9ae9d];
  a.rattacher(quai.id, null, 'masse');
  const o = contour[0];
  a.base(o.x, o.y);
  const indices = earcut(contour.flatMap(({ x, y }) => [x, y]));
  for (let i = 0; i < indices.length; i += 3) {
    const triangle = indices.slice(i, i + 3).reverse().map((j) => contour[j]);
    a.face('stone', 0xafa596, triangle.map((p) => [p.x - o.x, sol, p.y - o.y]),
      1, 1, 0, 0, triangle.map((p) => [(p.x - o.x) / 2, (p.y - o.y) / 2]));
  }
  const face = (p: Point, q: Point) => direct ? parement(a, p, q, sol) : parement(a, q, p, sol);
  const dernier = quai.bord.length - 1;
  face(contour[contour.length - 1], contour[0]);
  face(contour[dernier], contour[dernier + 1]);
  for (let i = 0; i < dernier; i++) {
    const l = face(contour[i], contour[i + 1]);
    if (l < 0.1) continue;
    const blocs = Math.max(1, Math.round(l / 1.15)), pas = l / blocs;
    const couronnement = sol + (i % 2 ? 0.005 : 0.009);
    for (let j = 0; j < blocs; j++) {
      a.box((j + 0.5) * pas, couronnement - 0.15, 0.13, pas - 0.014, 0.3, 0.44, 'stone', pierres[(i + j) % pierres.length]);
    }
    if (l < 3) continue;
    const renforts = Math.ceil(l / 4.5);
    for (let j = 0; j < renforts; j++) {
      const x = (j + 0.5) * l / renforts;
      a.box(x, -2.135, -0.105, 0.24, 3.73, 0.26, 'oak', 0x614329);
      for (const y of [-0.46, -1.52]) a.box(x, y, -0.105, 0.266, 0.095, 0.286, 'iron', 0x504b42);
    }
  }
  return contour;
}

/** Les rives du platelage se rencontrent sur la bissectrice à chaque coude. */
function coupesDuPonton(t: Ponton, tour?: Point[]) {
  const axe = t.passerelle.map(({ x, z }) => ({ x, y: z }));
  const coupe = normalesDeCoupe(axe);
  if ('erreur' in coupe) {
    if (coupe.erreur === 'demi-tour') throw new Error('La passerelle fait demi-tour sur elle-même.');
    throw new Error('La passerelle doit relier deux points distincts.');
  }
  const { normales, depart, arrivee: u } = coupe;
  const coupes = axe.map((p, i): Coupe => {
    const bord = (d: number) => {
      const x = p.x + d * normales[i].x, y = p.y + d * normales[i].y;
      if (i === 0) return { x: x - depart.x * 0.8, y: y - depart.y * 0.8 };
      return { x, y };
    };
    return [bord(t.largeurM / 2), bord(-t.largeurM / 2)];
  });
  if (!tour) return { coupes, cote: -1 };
  const seuil = axe[axe.length - 1];
  const ecarts = tour.map((p, i) => carreDeLaDistanceAuSegment(seuil, p, tour[(i + 1) % tour.length]));
  const cote = ecarts.indexOf(Math.min(...ecarts));
  const gauche = tour[cote], droite = tour[(cote + 1) % tour.length];
  const dx = droite.x - gauche.x, dy = droite.y - gauche.y;
  const produit = dx * u.y - dy * u.x;
  if (produit <= EPS) throw new Error('La passerelle doit arriver face au seuil.');
  for (const p of coupes[coupes.length - 1]) {
    const avance = (dx * (gauche.y - p.y) - dy * (gauche.x - p.x)) / produit;
    p.x += avance * u.x;
    p.y += avance * u.y;
  }
  return { coupes, cote };
}

/** Le jour (m) entre deux planches d'un tablier. */
const JOUR_ENTRE_PLANCHES_M = 0.016;

/** `tablier` : hauteur du dessus des planches au-dessus de la rue, que tout le platelage suit. Une passerelle surélevée
 *  présente ses deux bouts en tranche ; seul un ponton au ras de la rue porte des amarres à son bout libre. */
function travee(a: AtelierDeBati, [g, d]: Coupe, [G, D]: Coupe, largeur: number, depart: boolean, boutLibre: boolean, tablier: number) {
  const milieu = entre(g, d, 0.5), longueur = distance(milieu, entre(G, D, 0.5));
  a.base(milieu.x, milieu.y);
  const local = (p: Point, h: number): PointDeBati => [p.x - milieu.x, tablier + h, p.y - milieu.y];
  const amarres = boutLibre && !tablier;
  const rive = (t: number, cote: number) => entre(entre(g, G, t), entre(d, D, t), cote);
  const n = Math.max(1, Math.round(longueur / 0.26));
  const dessus = (t: number) => depart ? -0.012 * Math.max(0, Math.min(1, (1.5 - t * longueur) / 0.5)) : 0;
  const jour = Math.min(0.12, JOUR_ENTRE_PLANCHES_M / 2 / (longueur / n));
  for (let i = 0; i < n; i++) {
    const u = (i + (i ? jour : 0)) / n, v = (i + (i < n - 1 ? 1 - jour : 1)) / n, jeu = 0.006 * (i * 5 % 3 - 1);
    const points = [rive(u, 0), rive(v, 0), rive(v, 1), rive(u, 1)];
    const planche = points.map((p, j) => local(p, dessus(j === 0 || j === 3 ? u : v) + jeu));
    a.face('worn', bois[i * 7 % bois.length], planche, longueur / n / 2, largeur / 2);
    points.forEach((p, k) => {
      const q = points[(k + 1) % 4];
      a.face('oak', 0x70472e, [planche[(k + 1) % 4], planche[k], local(p, -0.115), local(q, -0.115)], distance(p, q), 0.115);
    });
  }
  for (const cote of [0.09, 0.91]) a.rod(local(rive(0, cote), -0.22), local(rive(1, cote), -0.22), 0.24, 0.22, 0x593720, 'oak');
  const appuis = Math.max(1, Math.ceil(longueur / 3.2));
  for (let j = 0; j < appuis + (boutLibre ? 1 : 0); j++) {
    const dernier = j === appuis;
    const t = j / appuis;
    a.rod(local(rive(t, 0), -0.41), local(rive(t, 1), -0.41), 0.21, 0.26, 0x704729, 'oak');
    for (const cote of [0.09, 0.91]) {
      const [x, y, z] = local(rive(t, cote), 0);
      a.cyl(x, y - 4, z, 0.18, dernier && amarres ? 4.37 : 3.64, 'oak', 0x55371f, 0.15, 8);
      a.cyl(x, y - 0.66, z, 0.163, 0.095, 'iron', 0x49443b, 0.163, 8);
      a.rod([x, y - 1.32, z], local(rive((j + (dernier ? -0.36 : 0.36)) / appuis, cote), -0.29), 0.14, 0.14, 0x654128, 'oak');
      if (dernier && amarres) {
        a.cyl(x, y + 0.22, z, 0.16, 0.06, 'iron', 0x49443b, 0.16, 8);
        a.cyl(x, y + 0.34, z, 0.177, 0.07, 'oak', 0x825431, 0.165, 8);
      }
    }
  }
  const tranche = (p: Point, q: Point, h: number) => {
    const bout = entre(p, q, 0.5), r = largeur / 2;
    a.base(bout.x, bout.y, Math.atan2(q.y - p.y, q.x - p.x));
    a.face('oak', 0x70472e, [[r, tablier + h, 0], [-r, tablier + h, 0], [-r, tablier - 0.115, 0], [r, tablier - 0.115, 0]], largeur, 0.115);
    a.box(0, tablier + h - 0.17, 0.025, largeur + 0.014, 0.33, 0.07, 'oak', 0x795032);
  };
  if (depart && tablier) tranche(d, g, dessus(0));
  if (!boutLibre) return;
  tranche(G, D, dessus(1));
  if (!amarres) return;
  for (const sens of [-1, 1]) {
    const place = sens < 0 ? distance(g, G) : distance(d, D);
    if (place < 1.1) continue;
    const recul = Math.min(1.45, place * 0.59);
    const x = sens * (largeur / 2 - Math.min(0.13, largeur * 0.09));
    a.box(x, 0.045, -recul, 0.085, 0.115, 0.145, 'oak', 0x55371f);
    a.box(x, 0.119, -recul, 0.1, 0.055, 0.36, 'worn', 0x88603e);
  }
}

function platelage(a: AtelierDeBati, t: Ponton, tablier: number, tour?: Point[]): SolFluvial {
  const { coupes, cote } = coupesDuPonton(t, tour);
  for (let i = 1; i < coupes.length; i++) {
    travee(a, coupes[i - 1], coupes[i], t.largeurM, i === 1, !tour && i === coupes.length - 1, tablier);
  }
  const contour = [...coupes.map(([p]) => p).reverse(), ...coupes.map(([, q]) => q)];
  if (!tour) return { contour, hauteur: tablier };
  tour.splice(cote + 1, 0, ...contour);
  return { contour: tour, hauteur: tablier };
}

const HAUTEUR_D_ABRI_M = 2.6, ENTRE_POTEAUX_M = 3.2;
/** La coupe du toit d'un abri, d'un égout à l'autre : place en travers (en demi-largeurs), hauteur au-dessus des sablières (en largeurs). */
const TOIT_D_ABRI = [[-1.32, -0.09], [-0.72, 0.09], [0, 0.4], [0.72, 0.09], [1.32, -0.09]] as const;

/** L'abri d'un ponton droit, sur `longueur` mètres depuis son bout libre : poteaux, sablières, liens, un toit à deux versants
 *  cintrés dont le faîte s'affaisse. */
function abri(a: AtelierDeBati, { passerelle: [pied, bout], largeurM }: Ponton, longueur: number, tablier: number) {
  const portee = Math.hypot(bout.x - pied.x, bout.z - pied.z), d = { x: (bout.x - pied.x) / portee, y: (bout.z - pied.z) / portee };
  a.base(bout.x, bout.z);
  /** À `recul` du bout libre, `cote` en demi-largeurs, `h` au-dessus du tablier. */
  const p = (recul: number, cote: number, h: number): PointDeBati =>
    [d.y * cote * largeurM / 2 - d.x * recul, tablier + h, -d.x * cote * largeurM / 2 - d.y * recul];
  const travees = Math.max(1, Math.ceil(longueur / ENTRE_POTEAUX_M)), [debut, fin] = [0.35, longueur - 0.2], pas = (fin - debut) / travees;
  for (let i = 0; i <= travees; i++) {
    const recul = debut + i * pas;
    for (const cote of [-0.8, 0.8]) {
      a.rod(p(recul, cote, 0), p(recul, cote, HAUTEUR_D_ABRI_M), 0.17, 0.17, 0x55371f, 'oak');
      for (const sens of i === 0 ? [1] : i === travees ? [-1] : [-1, 1])
        a.rod(p(recul, cote, HAUTEUR_D_ABRI_M - 0.75), p(recul + sens * 0.7, cote, HAUTEUR_D_ABRI_M - 0.05), 0.1, 0.1, 0x654128, 'oak');
    }
    a.rod(p(recul, -0.95, HAUTEUR_D_ABRI_M), p(recul, 0.95, HAUTEUR_D_ABRI_M), 0.15, 0.17, 0x704729, 'oak');
    a.rod(p(recul, 0, HAUTEUR_D_ABRI_M), p(recul, 0, HAUTEUR_D_ABRI_M + 0.36 * largeurM), 0.13, 0.13, 0x654128, 'oak');
  }
  for (const cote of [-0.8, 0.8]) a.rod(p(debut - 0.4, cote, HAUTEUR_D_ABRI_M + 0.1), p(fin + 0.4, cote, HAUTEUR_D_ABRI_M + 0.1), 0.16, 0.16, 0x593720, 'oak');
  const pans = travees * 2, long = fin - debut + 1.1;
  const arete = (i: number, [cote, h]: readonly [number, number], dessous = 0) => {
    const t = i / pans;
    return p(debut - 0.55 + long * t, cote, HAUTEUR_D_ABRI_M + 0.2 + h * largeurM * (1 - 0.22 * Math.sin(Math.PI * t)) - dessous);
  };
  TOIT_D_ABRI.slice(1).forEach((haut, k) => {
    const bas = TOIT_D_ABRI[k], rampant = Math.hypot(haut[0] - bas[0], 2 * (haut[1] - bas[1])) * largeurM / 2;
    for (let i = 0; i < pans; i++) {
      const pan = [arete(i, bas), arete(i, haut), arete(i + 1, haut), arete(i + 1, bas)];
      const envers = [arete(i, bas, 0.07), arete(i + 1, bas, 0.07), arete(i + 1, haut, 0.07), arete(i, haut, 0.07)];
      a.face('roof', [0x5d5a52, 0x646057, 0x57544c][(i + k) % 3], pan, rampant / 3, long / pans / 3);
      a.face('worn', bois[(i + k) % bois.length], envers, long / pans / 2, rampant / 2);
    }
    for (const [i, u, v] of [[0, haut, bas], [pans, bas, haut]] as const)
      a.face('oak', 0x70472e, [arete(i, u), arete(i, v), arete(i, v, 0.16), arete(i, u, 0.16)], rampant, 0.16);
  });
  for (const [cote, sens] of [[TOIT_D_ABRI[0], 0], [TOIT_D_ABRI[TOIT_D_ABRI.length - 1], 1]] as const)
    for (let i = 0; i < pans; i++) {
      const [u, v] = sens ? [i + 1, i] : [i, i + 1];
      a.face('oak', 0x70472e, [arete(u, cote), arete(v, cote), arete(v, cote, 0.07), arete(u, cote, 0.07)], long / pans, 0.07);
    }
}

export function poserOuvragesFluviaux(atelier: AtelierDeBati, scene: Scene, ronde: PlanDeRonde) {
  const sols: SolFluvial[] = [], pleins: (ReturnType<typeof batirLePont>['pleins'][number] & { emprise: string })[] = [];
  const rives = toursDeRive(scene);
  const tours = (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'maisonMarchande'
    && (e.batisseur.tourDeTreuil || e.batisseur.ponton || rives.has(e.id)));
  const plans = emprisesDuBati({ ...scene, emprises: tours });
  for (const e of tours) {
    atelier.rattacher(e.id, null, 'masse');
    const tour = fondations(atelier, plans.get(e.id)!);
    const t = e.batisseur?.type === 'maisonMarchande' && e.batisseur.ponton;
    sols.push(t ? platelage(atelier, t, 0, tour) : { contour: tour, hauteur: 0 });
  }
  for (const ponton of scene.pontons ?? []) {
    if (ponton.pont) {
      const pont = batirLePont(atelier, ponton);
      for (const s of pont.sols) sols.push(s);
      for (const p of pont.pleins) pleins.push({ ...p, emprise: ponton.id });
      continue;
    }
    if (ponton.estacade) continue;
    atelier.rattacher(ponton.id, null, 'masse');
    sols.push(platelage(atelier, ponton, ponton.hauteurM ?? 0));
    if (ponton.abriM) abri(atelier, ponton, ponton.abriM, ponton.hauteurM ?? 0);
  }
  const estacades = (scene.pontons ?? []).filter((p) => p.estacade).map((ponton) => ({ ponton, siens: solsDeLEstacade(ponton) }));
  const ailleurs = [...sols];
  for (const { siens } of estacades) sols.push(...siens);
  for (const { ponton } of estacades) {
    atelier.rattacher(ponton.id, null, 'masse');
    poserEstacade(atelier, ponton, [...ailleurs, ...estacades.filter((e) => e.ponton !== ponton).flatMap((e) => e.siens)]);
  }
  for (const quai of scene.quais ?? []) sols.push({ contour: quaiDePierre(atelier, quai), hauteur: 0 });
  if (scene.fleuve) rivesMaconnees(atelier, scene.fleuve);
  return { solsFluviaux: sols, pleins, courtines: poserArchesFluviales(atelier, ronde) };
}
