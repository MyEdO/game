import earcut from 'earcut';
import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { contourRecule } from '../../../geometry/contour';
import { hash32 } from '../../../lib/hash';
import type { Scene } from '../scene';
import { appliquer, emprisesDuBati, EPS, normaleDehors, planAuNiveau, prismeVertical, type Emprise3, type PlanDeCoupe } from './angles';
import { friseDuDedans } from './pierreNaine';
import { LAMBRIS, PAREMENTS, PLANCHE_IMAGEE_M, plancherPerce, planchesDuMur, revetementsDuPlancher, SOUS_FACE_M } from '../batiment/batir';
import { entrePoints, type PlanDuBatiment, type Point } from '../batiment/plan';
import {
  atelierDeBati,
  BRIS,
  enPierre,
  estUneVitre,
  FENTE,
  JOUR_DE_GALERIE,
  patine,
  PERCEE,
  PLAIE,
  type AtelierDeBati,
  type PieceDeBati,
  type PointDeBati,
} from './atelier';
import { NB_PANS_CINTRE } from './charniere';
import { escalierEnBois, moitiesDeLaTremie, tremie } from './escalierEnBois';
import { coteDuPalier, type EscalierDeTour, type EscalierDuBati } from './escaliersDuBati';
import { plancherEnRuine, soliver, sousPenteEnRuine, trousDuPlancher } from './plafondsEnRuine';
import { couleur, type NiveauDeFacade, type Plan } from './lot';
import { enTerrasse, type MaisonMarchande } from './comble';
import { panDeBois } from './maison';
import type { PorteDuBati } from './portesDuBati';
import { COUVERTURE_M } from './toitRapiece';
import { type BaieDeRonde, HAUTEUR_DE_BAIE_M } from './ronde';
import { coupolesOuvertes } from './tourelles';
import { largeurDeBaie, profilDeTour } from './visExterieure';

type Coord = [u: number, y: number];
const EBRASEMENT_M = 0.18;
/** Jusqu'où (m), de part et d'autre de son nu, un mur est sa peau. */
const PEAU_M = 0.05;
interface Baie {
  contour: Coord[];
  devant: number;
  porte?: PorteDuBati;
  /** Taillée dans la pierre. */
  pierre?: true;
  /** Une meurtrière : le nu intérieur de son mur, et de combien (m) elle s'y évase de chaque côté. */
  fente?: { fond: number; ebrasement: number };
  encadrement?: Coord[];
}
interface Mur {
  ossature: boolean;
  x: number;
  z: number;
  nx: number;
  nz: number;
  baies: Baie[];
  /** Les trous de ses vitres. */
  bris: Baie[];
  /** Les plaies de sa peau. */
  plaies: Baie[];
}

const abscisse = (m: Mur, x: number, z: number) => (x - m.x) * m.nz - (z - m.z) * m.nx;
const profondeur = (m: Mur, x: number, z: number) => (x - m.x) * m.nx + (z - m.z) * m.nz;

/** Une vitre cintrée de bay est un panneau suivi de l'éventail de son imposte. */
function vitre(m: Mur, pts: readonly PointDeBati[]) {
  const contour = pts.map(([x, y, z]): Coord => [abscisse(m, x, z), y]);
  const devant = Math.max(...pts.map(([x, , z]) => profondeur(m, x, z)));
  if (contour.length === 3) {
    const b = m.baies[m.baies.length - 1];
    if (b && !b.porte && Math.abs(b.devant - devant) < EPS) {
      const arc = b.contour, [u, y] = arc[arc.length - 2];
      if (Math.abs(u - contour[0][0]) < EPS && Math.abs(y - contour[0][1]) < EPS) {
        if (contour[1][1] > contour[2][1] + EPS) arc.splice(arc.length - 1, 0, contour[1]);
        return;
      }
    }
  }
  m.baies.push({ contour, devant });
}

function seuil(m: Mur, p: PorteDuBati, mitoyen: boolean) {
  const u = abscisse(m, p.x, p.z), r = p.largeur / 2;
  const contour: Coord[] = [[u - r, -0.02], [u + r, -0.02]];
  let devant = mitoyen ? 0 : 0.16;
  if (p.seuil?.naissance !== undefined) {
    const [x, , z] = p.seuil.centre;
    devant = profondeur(m, x, z) + 0.055;
    for (let i = 0; i <= NB_PANS_CINTRE; i++) {
      const angle = i * Math.PI / NB_PANS_CINTRE;
      contour.push([u + r * Math.cos(angle), p.seuil.naissance + (p.hauteur - p.seuil.naissance) * Math.sin(angle)]);
    }
  } else contour.push([u + r, p.hauteur], [u - r, p.hauteur]);
  m.baies.push({ contour, devant, porte: p });
}

const sensDuContour = (contour: readonly Coord[]) => contour.reduce((s, [u, y], i, a) => {
  const [v, h] = a[(i + 1) % a.length];
  return s + u * h - v * y;
}, 0) > 0 ? 1 : -1;

/** Une meurtrière, évasée vers le dedans. */
function meurtriere(m: Mur, pts: readonly PointDeBati[]): Baie {
  const devant = Math.max(...pts.map(([x, , z]) => profondeur(m, x, z)));
  return { contour: pts.map(([x, y, z]): Coord => [abscisse(m, x, z), y]), devant, pierre: true, fente: { fond: devant - 0.02 - RETOUR_DE_POSE_M, ebrasement: EBRASEMENT_M } };
}

/** Le prisme de coupe est perpendiculaire au mur. Ses faces latérales suivent jusqu'aux pans d'un cintre. */
function percement(m: Mur, b: Baie) {
  const { nx, nz, x, z } = m;
  const us = b.contour.map(([u]) => u), ys = b.contour.map(([, y]) => y), { fond: nu, ebrasement: evase } = b.fente ?? { fond: -RETOUR_DE_POSE_M, ebrasement: 0 };
  const origineU = nz * x - nx * z, origineD = nx * x + nz * z;
  const sens = sensDuContour(b.contour);
  const oter: PlanDeCoupe[] = [];
  b.contour.forEach(([u, y], i, a) => {
    const [v, h] = a[(i + 1) % a.length], du = sens * (h - y), dy = sens * (u - v);
    const biais = Math.abs(du) * evase / (b.devant - nu);
    if (Math.hypot(du, dy) > EPS) oter.push([du * nz + biais * nx, dy, biais * nz - du * nx, du * (origineU + u) + dy * y + biais * (origineD + b.devant)]);
  });
  const fond = nu - (m.ossature ? 0.14 : 0.06), avant = b.porte ? 1.01 : b.devant;
  const parement = m.ossature ? Math.max(avant, 0.18) : avant;
  oter.push([-nx, 0, -nz, -origineD - fond], [nx, 0, nz, origineD + parement + 2 * EPS]);
  return { op: { oter }, gauche: Math.min(...us) - evase, droite: Math.max(...us) + evase, bas: Math.min(...ys), haut: Math.max(...ys), fond, avant, parement, porte: b.porte };
}

function percer(m: Mur, pieces: readonly PieceDeBati[], resultat: PieceDeBati[], baies: Baie[]) {
  const coupes = baies.map((b) => percement(m, b)), trous = m.bris.map((b) => percement(m, b).op), plaies = m.plaies.map((b) => percement(m, b));
  for (const p of pieces) {
    if (trous.length && estUneVitre(p.faces[0]?.mat)) {
      resultat.push(...appliquer(p, trous).fragments);
      continue;
    }
    if (!coupes.length && !plaies.length) {
      resultat.push(p);
      continue;
    }
    let gauche = Infinity, droite = -Infinity, bas = Infinity, haut = -Infinity, fond = Infinity, avant = -Infinity;
    for (const f of p.faces) for (const [x, y, z] of f.pts) {
      const u = abscisse(m, x, z), d = profondeur(m, x, z);
      gauche = Math.min(gauche, u);
      droite = Math.max(droite, u);
      bas = Math.min(bas, y);
      haut = Math.max(haut, y);
      fond = Math.min(fond, d);
      avant = Math.max(avant, d);
    }
    const structure = m.ossature && p.role === 'masse';
    const entame = (c: (typeof coupes)[number]) => gauche < c.droite - EPS && droite > c.gauche + EPS && bas < c.haut - EPS && haut > c.bas + EPS;
    const ops = coupes.filter((c) => !(p.seuil && p.seuil === c.porte?.seuil && (p.seuil.naissance !== undefined || p.seuil.maconnerie || p.seuil.deuxVantaux))
      && entame(c) && avant > c.fond + EPS && fond < (structure ? c.parement : c.avant) - EPS
      && (c.porte || ((avant <= c.avant + EPS || structure) && !estUneVitre(p.faces[0].mat))));
    if (p.role === 'masse' && Math.abs(avant) < PEAU_M) ops.push(...plaies.filter(entame));
    if (!ops.length) resultat.push(p);
    else resultat.push(...appliquer(p, ops.map((c) => c.op)).fragments);
  }
}

function cadreDePignon(a: AtelierDeBati, m: Mur, b: Baie) {
  const us = b.contour.map(([u]) => u), ys = b.contour.map(([, y]) => y);
  const gauche = Math.min(...us), droite = Math.max(...us), bas = Math.min(...ys), haut = Math.max(...ys);
  const ep = 0.073, fond = -RETOUR_DE_POSE_M, teinte = 0x865637;
  const voisine = (u: number) => m.baies.some((autre) => autre !== b && !autre.porte &&
    autre.contour.some(([v, y]) => Math.abs(u - v) < EPS && Math.abs(y - bas) < EPS));
  const debut = voisine(gauche) ? gauche : gauche - ep;
  const fin = voisine(droite) ? droite : droite + ep;
  const axe = (debut + fin) / 2;
  if (debut < gauche) a.box(gauche - ep / 2, (haut + bas) / 2, fond - 0.021, ep, haut - bas, 0.046, 'oak', teinte);
  if (fin > droite) a.box(droite + ep / 2, (haut + bas) / 2, fond - 0.021, ep, haut - bas, 0.046, 'oak', teinte);
  a.box(axe, haut + ep / 2, fond - 0.021, fin - debut, ep, 0.046, 'oak', teinte);
  const nez = fond - 0.095;
  a.box(axe, bas - 0.034, (nez + b.devant) / 2, fin - debut, 0.068, b.devant - nez, 'oak', 0xb17c48);
}

function baieDeBalcon(gauche: number, droite: number, sol: number, hauteur: number): Baie {
  const centre = (gauche + droite) / 2, rayon = (droite - gauche) / 2;
  const fleche = Math.min(rayon, hauteur - 2, 0.48), naissance = sol + hauteur - fleche;
  function cintre(ep: number) {
    const points: Coord[] = [[gauche - ep, sol], [droite + ep, sol]];
    for (let i = 0; i <= NB_PANS_CINTRE; i++) {
      const angle = i * Math.PI / NB_PANS_CINTRE;
      points.push([centre + (rayon + ep) * Math.cos(angle), naissance + (fleche + ep) * Math.sin(angle)]);
    }
    return points;
  }
  return { pierre: true, devant: 0.14, contour: cintre(0), encadrement: cintre(0.13) };
}

function tableaux(a: AtelierDeBati, m: Mur, b: Baie, egout?: number, matiere?: PlanDuBatiment['matiere']) {
  a.base(m.x, m.z, Math.atan2(-m.nx, m.nz));
  const { fond, ebrasement } = b.fente ?? { fond: -RETOUR_DE_POSE_M, ebrasement: 0 }, d = b.devant;
  const pignon = !b.porte && !b.pierre && egout !== undefined && b.contour.length === 4 && b.contour.every(([, y]) => y >= egout - EPS);
  const pierre = b.pierre || (!pignon && enPierre(matiere));
  if (pignon) cadreDePignon(a, m, b);
  const milieu = b.contour.reduce((s, [u]) => s + u, 0) / b.contour.length, auFond = (u: number) => u + Math.sign(u - milieu) * ebrasement;
  b.contour.forEach(([u, y], i, points) => {
    const [v, h] = points[(i + 1) % points.length];
    if ((b.porte || pignon) && i === 0) return;
    const longueur = Math.hypot(v - u, h - y);
    if (longueur < EPS) return;
    const du = (y - h) * 0.003 / longueur, dy = (v - u) * 0.003 / longueur;
    a.face(b.fente ? 'ashlar' : pierre ? 'stone' : 'ash', b.fente ? 0xc5b99e : pierre ? 0x999187 : 0x916d4c,
      [[auFond(u) + du, y + dy, fond], [auFond(v) + du, h + dy, fond], [v + du, h + dy, d], [u + du, y + dy, d]], longueur / 2, (d - fond) / 2);
    if (b.encadrement && i > 0) {
      const [x, bas] = b.encadrement[i], [z, haut] = b.encadrement[(i + 1) % points.length];
      a.face('stone', 0xc5b99e, [[u, y, d], [x, bas, d], [z, haut, d], [v, h, d]], 0.065, longueur / 2);
      a.face('stone', 0x999187, [[x, bas, d], [x, bas, 0], [z, haut, 0], [z, haut, d]], d / 2, longueur / 2);
    }
  });
}

/** Les planchers suivent le polygone réel, y compris les décrochements des maisons sans case entière. */
function plancher(a: AtelierDeBati, id: string, anneau: Plan[], escalier?: EscalierDuBati) {
  const [x, z] = anneau[0];
  const points = escalier ? anneau.concat(tremie(escalier)) : anneau;
  const ajoure = escalier ? earcut(points.flat(), [anneau.length]) : undefined;
  let plein: number[] | undefined;
  return (y: number, avecTremie: boolean) => {
    const indices = avecTremie && ajoure ? ajoure : (plein ??= earcut(anneau.flat()));
    a.rattacher(id, null, 'masse');
    a.base(x, z);
    for (let i = 0; i < indices.length; i += 3) {
      const pts = indices.slice(i, i + 3).map((k): PointDeBati => [points[k][0] - x, y, points[k][1] - z]);
      // Même fil de bois pour tous les triangles de la pièce.
      const uv = pts.map(([u, , v]): Plan => [u / 2.8, v / 2.8]);
      a.face('worn', 0xb28b62, pts, 1, 1, 0, 0, uv, 'exacts');
    }
  };
}

/** Joint entre les contours de deux niveaux, couvert de `toiture`, haut de `couvert` contre le mur du dessus où il se retire le plus. L'écart d'un côté, à chacun de ses bouts, est positif où le niveau supérieur est en
 *  saillie ; un côté qui en change reste nu. */
function raccord(a: AtelierDeBati, bas: Emprise3, haut: Emprise3, y: number, { toiture, couvert }: { toiture: number; couvert?: number }, perce?: EscalierDuBati | Point[][]) {
  const n = bas.anneau.length;
  const ecarts = bas.anneau.map(([x, z], j) => {
    const k = (j + 1) % n, [nx, , nz] = normaleDehors(bas, j), [u, v] = haut.anneau[j], [U, V] = haut.anneau[k], [X, Z] = bas.anneau[k];
    return { debut: (u - x) * nx + (v - z) * nz, fin: (U - X) * nx + (V - Z) * nz };
  });
  const pente = couvert === undefined ? 0.46 : couvert / Math.max(...ecarts.flatMap((d) => [-d.debut, -d.fin]), EPS), plafond = couvert ?? 0.52;
  a.rattacher(bas.id, null, 'masse');
  if (ecarts.some((d) => Math.min(d.debut, d.fin) < -EPS)) {
    if (Array.isArray(perce)) plancherPerce(a, bas.anneau.map(([x, z]) => ({ x, y: z })), y - 0.035, perce);
    else plancher(a, bas.id, bas.anneau, perce)(y - 0.035, true);
  }
  const bois = (points: PointDeBati[], largeur: number, hauteur: number) =>
    a.face('oak', 0x59402c, bas.sens > 0 ? points.reverse() : points, largeur / 2, hauteur / 2);
  ecarts.forEach((d, j) => {
    if (d.debut * d.fin <= 0 || Math.max(Math.abs(d.debut), Math.abs(d.fin)) <= EPS) return;
    const k = (j + 1) % n, precedent = (j + n - 1) % n;
    const [x, z] = bas.anneau[j], [X, Z] = bas.anneau[k];
    const longueur = Math.hypot(X - x, Z - z), ux = (X - x) / longueur, uz = (Z - z) / longueur;
    a.base(x, z, Math.atan2(uz, ux));
    const u = ([p, q]: Plan) => (p - x) * ux + (q - z) * uz;
    const gauche = u(haut.anneau[j]), droite = u(haut.anneau[k]);
    /** L'écart du côté voisin `i` au sommet partagé. */
    const voisin = (i: number) => i === precedent ? ecarts[i].fin : ecarts[i].debut;
    if (d.debut > 0) {
      if (Math.max(d.debut, d.fin) < 0.12) return;
      const debut = Math.max(0, gauche), fin = Math.min(longueur, droite);
      const poutre = (i: number, pied: number, tete: number, saillie: number) => {
        const t = 0.105 / Math.max(saillie, voisin(i), 0.12), v = -bas.sens * saillie;
        const nez: PointDeBati = [tete, y - 0.19, v];
        const fond: PointDeBati = [tete + (pied - tete) * t, y - 0.19, v * (1 - t)];
        const dessus: PointDeBati = [tete, y, v], dos: PointDeBati = [fond[0], y, fond[2]];
        if (voisin(i) < 0.12) bois(i === precedent ? [dessus, dos, fond, nez] : [nez, fond, dos, dessus], 0.105, 0.19);
        return { nez, fond, dessus, dos };
      };
      const g = poutre(precedent, 0, gauche, d.debut), f = poutre(k, longueur, droite, d.fin);
      bois([g.nez, f.nez, f.dessus, g.dessus], droite - gauche, 0.19);
      bois([f.fond, g.fond, g.dos, f.dos], droite - gauche, 0.19);
      bois([g.fond, f.fond, f.nez, g.nez], droite - gauche, 0.105);
      const nombre = Math.max(1, Math.ceil((fin - debut) / 0.85));
      if (fin - debut > 0.25) for (let i = 0; i < nombre; i++) {
        const centre = debut + (i + 0.5) * (fin - debut) / nombre;
        const saillie = d.debut + (d.fin - d.debut) * centre / longueur;
        a.box(centre, y - 0.105, -bas.sens * saillie / 2, 0.135, 0.2, saillie + 0.2, 'oak', 0x765034);
      }
      return;
    }

    // Deux versants voisins partagent l’arêtier. À une inversion de saillie, le raccord s’arrête au croisement des murs.
    const hauteur = (i: number, retrait: number) => 0.075 + Math.min(plafond, pente * (voisin(i) < -EPS ? Math.min(retrait, -voisin(i)) : retrait));
    function rive(i: number, pied: number, tete: number, ecart: number) {
      const v = -bas.sens * ecart;
      if (voisin(i) > EPS) {
        const [nx, , nz] = normaleDehors(bas, i);
        const denominateur = nx * ux + nz * uz;
        const angleSaillant = (i === precedent ? -1 : 1) * denominateur > 0;
        if (angleSaillant) tete -= voisin(i) / denominateur;
        else pied += voisin(i) / denominateur;
      }
      const fond: PointDeBati = [pied, y, 0], egout: PointDeBati = [pied, y + 0.055, 0];
      const solin: PointDeBati = [tete, y + hauteur(i, -ecart), v];
      if (voisin(i) >= -EPS) {
        const joue: PointDeBati[] = [fond, egout, solin, [tete, y, v]];
        bois(i === precedent ? joue : joue.reverse(), 0.4, -ecart);
      }
      return { fond, egout, solin };
    }
    const g = rive(precedent, 0, gauche, d.debut), f = rive(k, longueur, droite, d.fin);
    const versant = [g.egout, f.egout, f.solin, g.solin];
    if (bas.sens > 0) versant.reverse();
    a.face('roof', toiture, versant, 1, 1, 0, 0, versant.map(([s, h, t]) => [s / 3.3, Math.hypot(h - y - 0.055, t) / 3.3]));
    bois([g.fond, f.fond, f.egout, g.egout], longueur, 0.055);
  });
}

/** La cote (m) du plancher d'un rez-de-chaussée : au-dessus du sol de la ville, sous l'épaisseur d'un tapis posé à zéro. */
const SOL_DU_REZ_M = 0.005;
/** Le dedans d'une emprise que décrit un bâtiment : sa matière et ses planchers. */
type DedansDecrit = Pick<PlanDuBatiment, 'matiere' | 'dallage' | 'planchers'>;

function interieur(a: AtelierDeBati, e: Emprise3, maison: MaisonMarchande, escalier: EscalierDuBati | undefined, tour: ReturnType<typeof profilDeTour> | undefined, plan: DedansDecrit | undefined, coupoles: Point[][]) {
  const { floors, story } = maison;
  const poser = plancher(a, e.id, e.anneau, escalier);
  const couverture = (niveau: number) => ({ toiture: couleur(maison.couleurDuToit), couvert: maison.toitsDeRetrait?.find((t) => t.niveau === niveau)?.hauteurM });
  const trousDe = (etage: number) => plan?.planchers.find((c) => c.niveau === etage)?.trous ?? [];
  for (let etage = 0; etage <= floors; etage++) {
    if (etage === floors && (maison.charpente || enTerrasse(maison))) break;
    const y = etage === floors ? e.h : etage ? etage * story : SOL_DU_REZ_M;
    const tranche = e.niveaux?.[etage];
    if (plan || (etage === floors && coupoles.length)) {
      const trous = etage === floors ? [...trousDe(etage), ...coupoles] : trousDe(etage), contour = planAuNiveau(e, etage).anneau.map(([x, z]) => ({ x, y: z }));
      const { dessus, dessous } = plan ? revetementsDuPlancher(plan, etage) : {}, ruine = !dessus && maison.delabrement ? { trous: etage ? trousDuPlancher(contour, trous, maison.delabrement, hash32(e.id, etage)) : undefined } : undefined;
      a.rattacher(e.id, null, 'masse');
      if (ruine) plancherEnRuine(a, contour, y, etage ? SOUS_FACE_M : 0, trous, ruine.trous?.contours ?? [], hash32(e.id, etage));
      else {
        plancherPerce(a, contour, y, trous, dessus);
        if (etage) plancherPerce(a, contour, y - SOUS_FACE_M, trous, dessous);
      }
      if (etage && !ruine) soliver(a, contour, y - SOUS_FACE_M, trous, dessous ? 'pierreNaine' : 'chene');
      ruine?.trous?.habiller(a, y, SOUS_FACE_M);
      if (tranche && etage > 0) raccord(a, planAuNiveau(e, etage - 1), planAuNiveau(e, etage), y, couverture(etage - 1), trous);
      continue;
    }
    const niveau = tranche ? plancher(a, e.id, tranche.anneau, escalier)
      : tour && y > story ? plancher(a, e.id, tour.anneau(y), escalier) : poser;
    niveau(y, etage > 0 && (etage < floors || !!escalier?.comble));
    if (tranche && etage > 0) raccord(a, planAuNiveau(e, etage - 1), planAuNiveau(e, etage), y, couverture(etage - 1), escalier);
  }
  if (escalier) escalierEnBois(a, escalier, SOL_DU_REZ_M);
  if (e.niveaux) {
    for (const tranche of e.niveaux) doublure(a, e, maison, plan, tour, tranche);
  } else doublure(a, e, maison, plan, tour);
}

function doublure(a: AtelierDeBati, e: Emprise3, maison: MaisonMarchande, plan?: DedansDecrit, tour?: ReturnType<typeof profilDeTour>, tranche?: NiveauDeFacade) {
  const { story } = maison, matiere = plan?.matiere ?? 'mortar';
  const { anneau, bas, haut } = tranche ?? { anneau: e.anneau, bas: 0, haut: e.h };
  const bords = contourRecule(anneau.map(([u, v]) => ({ x: u, y: v })), RETOUR_DE_POSE_M);
  for (const boucle of bords) for (const [i, bord] of boucle.entries()) {
    const { debut, fin } = bord;
    const longueur = Math.hypot(fin.x - debut.x, fin.y - debut.y);
    // Un angle arrondi est une suite de pans étroits : le fil de la matière court de l'un à l'autre.
    const fil = boucle.slice(0, i).reduce((l, b) => l + Math.hypot(b.fin.x - b.debut.x, b.fin.y - b.debut.y), 0) / 3 % 1;
    a.rattacher(e.id, 'cote' in bord ? bord.cote : null, 'masse');
    a.base(debut.x, debut.y, Math.atan2(fin.y - debut.y, fin.x - debut.x));
    if ((tranche?.mur ?? maison).ossatureBois && matiere === 'mortar') {
      panDeBois(a, maison, longueur, true, [], tranche);
      continue;
    }
    if (tour) {
      a.panel('stone', 0xb9afa1, longueur / 2, 0, 0, longueur, story, longueur / 3, story / 3, fil);
      a.panel('stone', 0xb9afa1, longueur / 2, story, 0, longueur, e.h - story, longueur / 3, (e.h - story) / 3, fil);
      continue;
    }
    const { mat, teinte } = PAREMENTS[matiere];
    const planches = mat === 'worn';
    a.panel(mat, planches ? patine(teinte, 0.35) : teinte, longueur / 2, bas, planches ? -0.006 : 0, longueur, haut - bas, longueur / 3, (haut - bas) / 3, fil);
    if (planches) planchesDuMur([0, longueur, bas, haut], teinte, hash32(e.id, bas, i), ([u, v], [U, V], ton) => a.panel(mat, ton, (u + U) / 2, v, 0, U - u, V - v, (U - u) / PLANCHE_IMAGEE_M, (V - v) / PLANCHE_IMAGEE_M));
    if ('cote' in bord && matiere === 'lambris') {
      const travees = Math.max(1, Math.round(longueur / LAMBRIS.pasM)), etages = tranche ? [bas] : Array.from({ length: maison.floors }, (_, n) => n * story);
      for (const pied of etages) {
        a.panel('oak', LAMBRIS.panneau, longueur / 2, pied, 0.01, longueur, LAMBRIS.hauteurM, longueur / 2, LAMBRIS.hauteurM / 2);
        for (let i = 1; i < travees; i++) a.panel('oak', LAMBRIS.cadre, i * longueur / travees, pied, 0.018, LAMBRIS.montantM, LAMBRIS.hauteurM, 0.04, LAMBRIS.hauteurM / 2);
        a.panel('oak', LAMBRIS.cadre, longueur / 2, pied + LAMBRIS.hauteurM - 0.03, 0.026, longueur, 0.06, longueur / 2, 0.03);
      }
    }
    if ('cote' in bord && matiere === 'pierreNaine') for (const { emprise, niveau, parois } of plan?.planchers ?? []) if (emprise === e.id && niveau >= 0 && niveau < maison.floors && (!tranche || niveau * story === bas)) {
      const tete = tranche || niveau + 1 === maison.floors ? haut : (niveau + 1) * story, mur = parois.filter((p) => p.nature === 'facade')[bord.cote];
      // La frise s'arrête où une arcade ouvre le mur.
      const [ux, uy] = [(fin.x - debut.x) / longueur, (fin.y - debut.y) / longueur];
      const jours = (mur?.baies ?? []).filter((o) => o.travee).map((o) => [o.debut, o.fin].map((d) => {
        const { x, y } = entrePoints(mur!.a, mur!.b, d / Math.hypot(mur!.b.x - mur!.a.x, mur!.b.y - mur!.a.y));
        return Math.min(Math.max((x - debut.x) * ux + (y - debut.y) * uy, 0), longueur);
      }).sort((x, y) => x - y)).sort(([x], [y]) => x - y);
      for (let k = 0; k <= jours.length; k++) friseDuDedans(a, [k ? jours[k - 1][1] : 0, k < jours.length ? jours[k][0] : longueur], tete - SOUS_FACE_M, 0, 1, teinte);
    }
    if ('cote' in bord && !enPierre(matiere)) {
      a.panel('oak', 0x805a3b, longueur / 2, bas, 0.012, longueur, 0.21, longueur / 2, 0.105);
      a.panel('ash', 0x734e34, longueur / 2, (tranche ? haut : story) - 0.19, 0.012, longueur, 0.19, longueur / 2, 0.095);
    }
  }
}

function sousFace(a: AtelierDeBati, pan: PieceDeBati) {
  a.rattacher(pan.emprise, null, 'habillage');
  for (const f of pan.faces) {
    const [x, , z] = f.pts[0];
    a.base(x, z);
    const dessous = f.pts.map(([u, y, v]): PointDeBati => [u - x, y - COUVERTURE_M, v - z]).reverse();
    if (pan.usure?.delabrement && f.mat !== 'stone' && sousPenteEnRuine(a, dessous, [x, z], hash32(pan.emprise, 'sous-pente'))) continue;
    const uv = f.uv.map(([u, v]): Plan => [u * 3.3 / 2.8, v * 3.3 / 2.8]).reverse();
    if (f.mat === 'stone') a.face('stone', f.hex, dessous, 1, 1, 0, 0, uv, 'exacts');
    else a.face('worn', 0x997253, dessous, 1, 1, 0, 0, uv, 'exacts');
  }
}

type MursDuNiveau = { bas: number; cotes: (Mur & { pieces: PieceDeBati[] })[] };

function mursAHauteur(niveaux: MursDuNiveau[], y: number) {
  for (let i = niveaux.length - 1; i > 0; i--) if (y >= niveaux[i].bas - EPS) return niveaux[i].cotes;
  return niveaux[0].cotes;
}

function murDeLaPiece(niveaux: MursDuNiveau[] | undefined, p: PieceDeBati) {
  if (!niveaux || p.cote === null) return;
  if (niveaux.length === 1 || p.seuil) return niveaux[0].cotes[p.cote];
  let bas = Infinity, haut = -Infinity;
  for (const f of p.faces) for (const [, y] of f.pts) {
    bas = Math.min(bas, y);
    haut = Math.max(haut, y);
  }
  return mursAHauteur(niveaux, (bas + haut) / 2)[p.cote];
}

export function ouvrirLeBati(scene: Scene, pieces: readonly PieceDeBati[], portes: readonly PorteDuBati[], vis: readonly EscalierDuBati[], tourelles: readonly EscalierDeTour[], baiesDeRonde: readonly BaieDeRonde[], interieurs: readonly PlanDuBatiment[]): PieceDeBati[] {
  const emprises = emprisesDuBati(scene), dedans = atelierDeBati(), joues = atelierDeBati();
  const parMaison = new Map(vis.map((s) => [s.emprise, s]));
  const tours = new Map<string, ReturnType<typeof profilDeTour>>();
  const murs = new Map<string, MursDuNiveau[]>();
  const decrits = new Map<string, DedansDecrit>();
  for (const { matiere, dallage, planchers } of interieurs) for (const c of planchers) if (c.emprise) decrits.set(c.emprise, { matiere, dallage, planchers: [...decrits.get(c.emprise)?.planchers ?? [], c] });
  for (const e of scene.emprises ?? []) {
    const b = e.batisseur, plan = emprises.get(e.id);
    if (!plan || b?.type !== 'maisonMarchande') continue;
    const tour = b.visExterieure && profilDeTour(plan, e.repere!, b);
    if (tour) tours.set(e.id, tour);
    interieur(dedans, plan, b, parMaison.get(e.id), tour, decrits.get(e.id), coupolesOuvertes(e, scene));
    murs.set(e.id, (plan.niveaux ?? [{ bas: 0 }]).map(({ bas, mur = b }: Pick<NiveauDeFacade, 'bas' | 'mur'>, niveau) => {
      const etage = planAuNiveau(plan, niveau);
      const cotes = etage.anneau.map(([x, z], j) => {
        const [nx, , nz] = normaleDehors(etage, j);
        return { x, z, nx, nz, ossature: !!mur.ossatureBois, baies: [], bris: [], plaies: [], pieces: [] };
      });
      return { bas, cotes };
    }));
  }
  for (const tour of tourelles) {
    plancher(dedans, tour.emprise, tour.contour.map(({ x, y }): Plan => [x, y]), tour)(coteDuPalier(tour, 1), true);
    escalierEnBois(dedans, tour, tour.baseM);
  }
  /** Ce que l'escalier ouvre dans la dalle d'une terrasse. */
  const puits = new Map((scene.emprises ?? []).flatMap(({ id, batisseur: b }): [string, { oter: PlanDeCoupe[] }[]][] => {
    if (b?.type !== 'maisonMarchande' || !enTerrasse(b)) return [];
    const vis = parMaison.get(id), trous = vis?.comble ? moitiesDeLaTremie(vis) : (decrits.get(id)?.planchers.find((c) => c.niveau === b.floors)?.trous ?? []).map((t) => t.map(({ x, y }): Plan => [x, y]));
    return trous.length ? [[id, trous.map((t) => ({ oter: prismeVertical(t) }))]] : [];
  }));
  const usures = new Map(pieces.map((p) => [p.emprise, p.usure]));
  // Ni suie ni mousse au dedans.
  for (const p of dedans.pieces) { const u = usures.get(p.emprise); p.usure = u?.delabrement ? { ...u, suie: 0, mousse: 0 } : undefined; }
  const resultat: PieceDeBati[] = [];
  const seuilsVisibles = new Set(portes.map((p) => p.seuil));
  for (const ensemble of [pieces, dedans.pieces]) for (const p of ensemble) {
    if (p.versant && puits.has(p.emprise)) {
      for (const dalle of appliquer(p, puits.get(p.emprise)!).fragments) {
        sousFace(joues, dalle);
        resultat.push(dalle);
      }
      continue;
    }
    if (p.versant) sousFace(joues, p);
    const m = murDeLaPiece(murs.get(p.emprise), p);
    const mat = p.faces[0]?.mat;
    if (!m) {
      if (mat !== BRIS && mat !== FENTE && mat !== PERCEE && mat !== JOUR_DE_GALERIE && mat !== PLAIE) resultat.push(p);
      continue;
    }
    if (p.vantail || p.ornement || mat === 'door' || mat === 'baie' || (p.seuil && !seuilsVisibles.has(p.seuil))) continue;
    if (mat === FENTE) {
      m.baies.push(...p.faces.map((f) => meurtriere(m, f.pts)));
      continue;
    }
    if (mat === PERCEE || mat === JOUR_DE_GALERIE || mat === PLAIE) {
      (mat === PLAIE ? m.plaies : m.baies).push(...p.faces.map((f): Baie => ({ contour: f.pts.map(([x, y, z]): Coord => [abscisse(m, x, z), y]), devant: 0.02 })));
      continue;
    }
    if (mat === BRIS) {
      m.bris.push(...p.faces.map((f): Baie => ({ contour: f.pts.map(([x, y, z]): Coord => [abscisse(m, x, z), y]), devant: Math.max(...f.pts.map(([x, , z]) => profondeur(m, x, z))) })));
      continue;
    }
    m.pieces.push(p);
    for (const f of p.faces) if (estUneVitre(f.mat)) vitre(m, f.pts);
  }
  for (const p of portes) {
    const mur = murs.get(p.emprise)?.[0].cotes[p.cote];
    if (mur) seuil(mur, p, !!p.voisine);
    if (p.voisine) seuil(murs.get(p.voisine.emprise)![0].cotes[p.voisine.cote], p, true);
  }
  const seuils = new Set(portes.map((p) => p.id));
  for (const [id, { planchers }] of decrits) for (const { sol, parois } of planchers) parois.filter((p) => p.nature === 'facade').forEach(({ a, b, baies }, cote) => {
    const m = mursAHauteur(murs.get(id)!, sol)[cote];
    for (const { passage, debut, fin, bas, haut, balcon } of baies) {
      if (seuils.has(passage)) continue;
      const au = (d: number) => {
        const { x, y } = entrePoints(a, b, d / Math.hypot(b.x - a.x, b.y - a.y));
        return abscisse(m, x, y);
      };
      const u = au(debut), v = au(fin), gauche = Math.min(u, v), droite = Math.max(u, v);
      m.baies.push(balcon && !m.ossature ? baieDeBalcon(gauche, droite, sol + bas, haut) : { devant: 0.16, contour: [[gauche, sol + bas], [droite, sol + bas], [droite, sol + haut], [gauche, sol + haut]] });
    }
  });
  for (const { id, ajouts = [] } of scene.emprises ?? []) for (const a of ajouts) {
    const niveaux = murs.get(id);
    if ((a.type !== 'porteDeCharge' && a.type !== 'guichet') || !niveaux) continue;
    const cotes = mursAHauteur(niveaux, a.y + a.hauteurM / 2), m = cotes[a.cote], { x, z } = cotes[(a.cote + 1) % cotes.length];
    const bout = abscisse(m, x, z), centre = bout / 2 - Math.sign(bout) * a.x, gauche = centre - a.largeurM / 2, droite = centre + a.largeurM / 2, haut = a.y + a.hauteurM;
    m.baies.push(m.ossature || a.type === 'guichet' ? { devant: 0.16, contour: [[gauche, a.y], [droite, a.y], [droite, haut], [gauche, haut]] } : baieDeBalcon(gauche, droite, a.y, a.hauteurM));
  }
  for (const [id, tour] of tours) {
    const { cote, niveau, largeurM } = tour.vis;
    const m = murs.get(id)![0].cotes[cote], bas = niveau * tour.story, haut = bas + HAUTEUR_DE_BAIE_M;
    const [x, z] = tour.plan.anneau[(cote + 1) % tour.plan.anneau.length];
    const centre = abscisse(m, x, z) / 2, r = largeurDeBaie(largeurM) / (2 * tour.rapport(haut));
    if (r >= Math.abs(centre)) throw new Error('Le pan est trop étroit pour le débouché de la vis extérieure.');
    m.baies.push({ pierre: true, devant: 0.01, contour: [
      [centre - r, bas], [centre + r, bas], [centre + r, haut], [centre - r, haut],
    ] });
  }
  for (const { emprise, cote, debut, fin, sol } of baiesDeRonde) {
    const m = mursAHauteur(murs.get(emprise)!, sol)[cote];
    const u = abscisse(m, debut.x, debut.y), v = abscisse(m, fin.x, fin.y);
    const gauche = Math.min(u, v), droite = Math.max(u, v);
    m.baies.push({ pierre: true, devant: 0.01, contour: [
      [gauche, sol], [droite, sol], [droite, sol + HAUTEUR_DE_BAIE_M], [gauche, sol + HAUTEUR_DE_BAIE_M],
    ] });
  }
  /** Les joues taillées depuis `rang`, aussi vieilles que leur mur. */
  const depuis = (rang: number) => {
    const taillees = joues.pieces.slice(rang);
    for (const p of taillees) p.usure = usures.get(p.emprise);
    return taillees;
  };
  resultat.push(...depuis(0));
  for (const [id, niveaux] of murs) for (const { cotes } of niveaux) cotes.forEach((m, j) => {
    const premier = resultat.length;
    joues.rattacher(id, j, 'habillage');
    percer(m, m.pieces, resultat, m.baies);
    const debut = joues.pieces.length;
    for (const b of m.baies) if (!b.porte) tableaux(joues, m, b, emprises.get(id)!.h, decrits.get(id)?.matiere);
    const seuils = m.baies.filter((b) => b.porte);
    percer(m, depuis(debut), resultat, seuils);
    const apres = joues.pieces.length;
    for (const b of seuils) tableaux(joues, m, b);
    resultat.push(...depuis(apres));
    const tour = tours.get(id);
    if (tour) for (let i = premier; i < resultat.length; i++) {
      for (const f of resultat[i].faces) f.pts = f.pts.map(([x, y, z]) => tour.point(x, y, z));
    }
  });
  return resultat;
}
