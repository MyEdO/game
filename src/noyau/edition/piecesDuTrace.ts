/** Les pièces des niveaux d'une maison tracée dans l'Atelier des villes, tirées du train de vie de ses habitants : des cloisons, leurs portes, et des planchers à des hauteurs différentes. PUR. MyEdO/game#7949 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Batiment } from '../../data/schemas/grammaire/batiment';
import { aireCommune, aireOrientee, carreDeLaDistanceAuSegment, carreDeLEcart, cordesDuContour, coupeSelonLEcart, dansLeContour } from '../../geometry/contour';
import { auMillieme } from '../../lib/auMillieme';
import { hash32, seedStream } from '../../lib/hash';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import {
  bande,
  convexesDe,
  cotesDe,
  HAUTEUR_DE_TETE_M,
  passagesDuPlan,
  PLANCHER_M,
  type PlancherDuPlan,
  type PlanDuBatiment,
  type Point,
} from '../monde/batiment/plan';
import { CONTREMARCHE_M, ENJAMBEE_M } from '../monde/relief';
import { reperesDuReleve } from '../monde/reperesDuReleve';
import type { Emprise } from '../monde/scene';
import { contourAuNiveau } from '../monde/volume/partsDesCases';
import { interieurDuTrace, type InterieurDuTrace, type SecteurDuTrace } from './interieurDuTrace';
import type { TrainDeVieId } from '../monde/batiment/trainsDeVie';

type Piece = NonNullable<Batiment['pieces']>[number];
type Passage = NonNullable<Batiment['passages']>[number];
type Limite = NonNullable<Batiment['limites']>[number];

/** Ce qu'un train de vie fait d'un niveau : l'aire (m²) où tend une pièce, la part des pièces au plancher relevé, celle des cloisons de planches et celle des baies sans porte. */
const DECOUPES: Record<TrainDeVieId, { aire: number; relevees: number; planches: number; sansPorte: number }> = {
  misere: { aire: 9, relevees: 0.75, planches: 0.45, sansPorte: 0.3 }, modeste: { aire: 15, relevees: 0.15, planches: 0.25, sansPorte: 0.15 }, aise: { aire: 24, relevees: 0, planches: 0, sansPorte: 0.05 },
  nain: { aire: 18, relevees: 0, planches: 0, sansPorte: 0.3 }, atelierNain: { aire: 34, relevees: 0, planches: 0, sansPorte: 0.3 },
};
/** Les écarts (m) d'un plancher à celui de son étage, et ce qui reste au moins entre deux planchers. */
const ECARTS_M = [-1.1, -0.9, -0.7, -0.5, -0.35, -0.2, 0.15, 0.3, 0.45, 0.6, 0.8, 1], ENTRE_PLANCHERS_M = HAUTEUR_DE_TETE_M + PLANCHER_M + 0.02;
/** La plus petite pièce (m²), son plus petit côté (m), et l'aire (m²) d'une pièce que des marches traversent. */
const AIRE_MINIMALE_M2 = 4.5, COTE_MINIMAL_M = 1.7, AIRE_A_MARCHES_M2 = 8;
/** Le vide (m) gardé entre une cloison et une volée, un bout de volée ou une porte, une fenêtre. */
const JEUX_M = { volee: 0.2, seuil: 0.62, porte: 0.85, vitre: 0.14 };
const PORTE = { largeurM: 0.85, hauteurM: 1.95 }, PLANCHES_M = 0.07, GIRON_M = 0.27, DEVANT_DES_MARCHES_M = 0.6, LARGEUR_DES_MARCHES_M = [0.8, 0.5];
/** La plus haute marche (m) d'un seuil. */
const SEUIL_M = ENJAMBEE_M - 0.03;
const COUPES_ESSAYEES = 24, DECOUPES_ESSAYEES = 10;

const auReleve = (contour: readonly Point[]) => contour.map(({ x, y }) => ({ x: auMillieme(x), z: auMillieme(y) }));
const aire = (contour: readonly Point[]) => Math.abs(aireOrientee(contour));
const entre = (a: Point, b: Point, t: number): Point => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
const long = (a: Point, b: Point) => Math.hypot(b.x - a.x, b.y - a.y);
/** L'étendue (m) de `contour` le long de `u`, et la plus petite largeur où il tient. */
const etendueSelon = (contour: readonly Point[], u: Point) => { const v = contour.map((p) => p.x * u.x + p.y * u.y); return Math.max(...v) - Math.min(...v); };
const largeurDe = (contour: readonly Point[]) => Math.min(...cotesDe(contour).filter(({ a, b }) => long(a, b) > 0.05).map(({ a, b }) => etendueSelon(contour, { x: (a.y - b.y) / long(a, b), y: (b.x - a.x) / long(a, b) })));

/** Un morceau d'un niveau, et ce qu'il porte de fixe : le bout d'une volée, une porte du dehors. */
interface Morceau { contour: Point[]; fixe: boolean; releveM: number; voisins: { vers: Morceau; porte?: Point; marches?: Marches }[] }
interface Gene { volees: Point[][]; seuils: Point[]; /** Les portes du dehors plus hautes que l'étage, et de combien. */ hautes: { p: Point; h: number }[]; /** Les autres portes du dehors et bouts de volée. */ basses: { p: Point; h: 0 }[]; vitres: { a: Point; b: Point }[]; pleins: Point[][] }

/** La coupe de `contour` par la droite qui passe en `p` le long de `v` : ses deux parts, la première à gauche, et la corde qui les sépare. */
function couper(contour: readonly Point[], p: Point, v: Point) {
  const loin = 200, [corde, autre] = cordesDuContour(contour, { x: p.x - v.x * loin, y: p.y - v.y * loin }, { x: p.x + v.x * loin, y: p.y + v.y * loin });
  if (!corde || autre) return;
  const au = (t: number): Point => ({ x: p.x + v.x * loin * (2 * t - 1), y: p.y + v.y * loin * (2 * t - 1) });
  const parts = coupeSelonLEcart(contour, contour.map((q) => (q.y - p.y) * v.x - (q.x - p.x) * v.y));
  return parts.every((q) => q.length >= 3) ? { parts: parts as [Point[], Point[]], a: au(corde[0]), b: au(corde[1]) } : undefined;
}

/** Les pièces, les limites et les passages qui découpent les niveaux sans pièce du bâtiment `b` au train de vie `train`, ses volées calculées fixées ; aucun n'ajoute de signalement au dedans. */
export function cloisonnerLesNiveaux(
  emprises: readonly Emprise[], b: Batiment, secteur: SecteurDuTrace, rep: RepereTrace, cat: Catalogue, train: TrainDeVieId,
): Batiment | undefined {
  const siennes = emprises.filter((e) => b.emprises.includes(e.id)), lu = interieurDuTrace(emprises, b, secteur, rep, cat);
  /** La pièce unique d'une maison d'un seul niveau que rien ne décrit encore. */
  const salles = new Map<string, Piece>(lu.plan || lu.refus ? [] : siennes.map((e, i) => {
    const contour = contourAuNiveau(e, 0, rep.metresPerTile).map(reperesDuReleve(rep).enReleve);
    return [`salle-${i}`, { id: `salle-${i}`, label: 'Salle', niveau: 0, contour: auReleve(contour) }];
  }));
  const avant = salles.size ? interieurDuTrace(emprises, { ...b, pieces: [...salles.values()] }, secteur, rep, cat) : lu;
  if (!avant.plan || !avant.batiment) throw new Error(avant.refus ?? 'Cette maison n’a pas de dedans à cloisonner.');
  const { plan } = avant, dites = new Set(plan.volees.filter((v) => v.bois).map((v) => v.passage));
  const vides = plan.planchers.filter((c) => c.emprise && !c.comble && !c.aCiel && c.pieces.every((p) => salles.has(p.id)));
  if (!vides.length) return;
  const connus = new Set(avant.signalements), sansGene = (suite: Batiment) => siennes.length === emprises.length || interieurDuTrace(emprises, suite, secteur, rep, cat).signalements.every((s) => connus.has(s)), seule = cloisonner();
  // Les maisons voisines, longues à relever, ne comptent qu'une fois la maison découpée, puis à chaque niveau si l'une gêne.
  return sansGene(seule) ? seule : cloisonner(sansGene);

  function cloisonner(convient = (_: Batiment) => true): Batiment {
    const lire = (suite: Batiment) => interieurDuTrace(siennes, suite, secteur, rep, cat), { aire: visee, relevees, planches, sansPorte } = DECOUPES[train];
    const pris = new Set([...b.locaux ?? [], ...b.pieces ?? [], ...avant.batiment!.passages ?? []].map((p) => p.id));
    const libre = (prefixe: string) => { let n = 1; while (pris.has(`${prefixe}-${n}`)) n++; pris.add(`${prefixe}-${n}`); return `${prefixe}-${n}`; };
    const provisoires = new Map(vides.map((c): [PlancherDuPlan, Piece] => [c, { id: libre('piece'), label: c.niveau ? 'Étage' : 'Salle', niveau: c.niveau, contour: auReleve(c.contour) }]));
    let suite: Batiment = { ...b, passages: avant.batiment!.passages?.filter((p) => !dites.has(`${b.id}|${p.id}`)), pieces: [...b.pieces ?? [], ...provisoires.values()] };
    const depart = lire(suite), dits = new Set(depart.signalements);
    if (!depart.plan) throw new Error(depart.refus);
    let courant = depart.plan;

    for (const c of vides) {
      const graine = hash32('pieces', train, c.emprise!, c.niveau), gene = geneDe(c, plan, avant), bornes = bornesDe(c, courant, avant);
      for (let essai = 0; essai < DECOUPES_ESSAYEES; essai++) {
        const de = seedStream(hash32(graine, essai)), restent = 1 - (essai / (DECOUPES_ESSAYEES - 1)) ** 2, morceaux = decouper(c, gene, visee * (1.8 - 0.8 * restent), de);
        if (morceaux.length < 2) continue;
        relever(morceaux, bornes, gene, relevees * restent * (c.niveau ? 1 : 0.5), de);
        const neuf = decrire(morceaux, c);
        const tente: Batiment = { ...suite, pieces: [...suite.pieces!.filter((p) => p !== provisoires.get(c)), ...neuf.pieces], passages: [...suite.passages ?? [], ...neuf.passages], limites: [...suite.limites ?? [], ...neuf.limites] };
        const lu = lire(tente);
        if (lu.plan && lu.signalements.every((s) => dits.has(s)) && convient(tente)) { suite = tente; courant = lu.plan; break; }
        for (const { id } of [...neuf.pieces, ...neuf.passages]) pris.delete(id);
      }
    }
    return suite;

    /** Les morceaux d'un niveau dits au bâtiment : une pièce chacun, une porte par cloison, des marches où la pièce en prend. */
    function decrire(morceaux: readonly Morceau[], c: PlancherDuPlan) {
      const de = seedStream(hash32('portes', c.emprise!, c.niveau)), pieces = new Map(morceaux.map((m): [Morceau, Piece] => {
        const label = m.fixe ? (c.niveau ? 'Palier' : 'Entrée') : aire(m.contour) < 7 ? 'Réduit' : 'Chambre';
        return [m, { id: libre('piece'), label, niveau: c.niveau, contour: auReleve(m.contour), ...(m.releveM && { releveM: m.releveM }) }];
      }));
      const passages: Passage[] = [], limites: Limite[] = [], vus = new Set<Morceau>();
      for (const m of morceaux) {
        vus.add(m);
        for (const { vers, porte, marches: dedans } of m.voisins) {
          if (vus.has(vers)) continue;
          const ids = [pieces.get(m)!.id, pieces.get(vers)!.id];
          if (porte) {
            const marches = marchesDeLaPorte(m, vers, porte);
            passages.push({ type: 'baie', id: libre('baie'), niveau: c.niveau, x: auMillieme(porte.x), z: auMillieme(porte.y), ...PORTE, ...(!marches && de() >= sansPorte && { battant: de() < 0.35 ? 'ouvert' as const : 'ferme' as const }) });
            if (marches) passages.push({ type: 'volee', id: libre('marches'), niveau: c.niveau, ...auReleveDesMarches(marches) });
            if (de() < planches) limites.push({ forme: 'cloison', entre: ids, matiere: 'worn', epaisseurM: PLANCHES_M });
          } else {
            limites.push({ forme: 'ouverte', entre: ids });
            passages.push({ type: 'volee', id: libre('marches'), niveau: c.niveau, ...auReleveDesMarches(dedans!) });
          }
        }
      }
      return { pieces: [...pieces.values()], passages, limites };
    }
  }
}

/** Ce qu'une cloison du niveau `c` évite. */
function geneDe(c: PlancherDuPlan, plan: PlanDuBatiment, { conduits = [], vitres = [] }: InterieurDuTrace): Gene {
  const ici = (bas: number, haut: number) => bas < c.plafond - 0.05 && haut > c.sol + 0.05;
  const hautes = c.parois.flatMap(({ a, b, baies }) => baies.filter((o) => o.balcon && o.bas > 0).map((o) => ({ p: entre(a, b, (o.debut + o.fin) / 2 / long(a, b)), h: o.bas })));
  const basses = passagesDuPlan(plan, 0.3).filter(({ chaine }) => !hautes.some(({ p }) => chaine.some((q) => long(p, q) < 0.4))).flatMap(({ chaine, cotes }) => chaine.filter((p, i) => Math.abs(cotes[i] - c.sol) < 0.1 && dansLeContour(p, c.contour)).map((p) => ({ p, h: 0 as const })));
  return {
    hautes, basses, volees: [...plan.volees.filter((v) => ici(v.bas, v.haut)).flatMap((v) => v.troncons.map((t) => t.contour)), ...c.trous],
    seuils: [...hautes, ...basses].map(({ p }) => p),
    vitres: vitres.filter((v) => ici(v.bas, v.haut)), pleins: conduits.filter((o) => ici(o.bas, o.haut)).map((o) => [...o.contour]),
  };
}

/** Le niveau `c` coupé en morceaux d'environ `visee` m², une porte à chaque coupe. */
function decouper(c: PlancherDuPlan, { volees, seuils, hautes, basses, vitres, pleins }: Gene, visee: number, de: () => number): Morceau[] {
  const morceaux: Morceau[] = [{ contour: c.contour.map((p) => ({ ...p })), fixe: false, releveM: 0, voisins: [] }];
  const cloisonDegagee = (p: Point, q: Point, portes: readonly Point[]) => {
    const longe = (contour: readonly Point[], m: number) => cotesDe(contour).some((s) => carreDeLEcart(s, { a: p, b: q }) < m ** 2) || dansLeContour(entre(p, q, 0.5), contour);
    return !volees.some((v) => longe(v, JEUX_M.volee)) && !pleins.some((v) => longe(v, 0.05)) && !seuils.some((s) => carreDeLaDistanceAuSegment(s, p, q) < JEUX_M.seuil ** 2) && !portes.some((s) => carreDeLaDistanceAuSegment(s, p, q) < JEUX_M.porte ** 2)
      && !vitres.some((v) => [p, q].some((s) => carreDeLaDistanceAuSegment(s, v.a, v.b) < JEUX_M.vitre ** 2));
  };
  /** Les portes du dehors et bouts de volée de `contour` qui n'imposent pas la hauteur de sa porte la plus haute. */
  const discordes = (contour: readonly Point[]) => {
    const ici = [...hautes, ...basses].filter(({ p }) => pres(p, contour)), haute = Math.max(...ici.map(({ h }) => h));
    return ici.filter(({ h }) => h < haute).length;
  };
  for (let i = 0; i < morceaux.length;) {
    const m = morceaux[i], portes = m.voisins.flatMap((v) => v.porte ?? []), discorde = discordes(m.contour);
    const coupe = !discorde && aire(m.contour) < Math.max(visee * (1.2 + 0.5 * de()), 2 * AIRE_MINIMALE_M2) ? undefined : essayer();
    if (!coupe) { i++; continue; }
    const { parts: [gauche, droite], porte } = coupe, autre: Morceau = { contour: droite, fixe: false, releveM: 0, voisins: [] };
    m.contour = gauche;
    const [restent, partent] = [m.voisins.filter((v) => v.porte && toucheLe(v.porte, gauche)), m.voisins.filter((v) => !(v.porte && toucheLe(v.porte, gauche)))];
    m.voisins = [...restent, { vers: autre, porte }];
    autre.voisins = [...partent, { vers: m, porte }];
    for (const { vers } of partent) for (const v of vers.voisins) if (v.vers === m) v.vers = autre;
    morceaux.push(autre);

    function essayer() {
      for (let k = 0; k < COUPES_ESSAYEES * (discorde ? 8 : 1); k++) {
        // Une cloison part d'équerre d'un mur ou le longe, le plus souvent en travers de la pièce.
        const murs = cotesDe(m.contour).filter((s) => long(s.a, s.b) > 1), { a, b } = murs[Math.floor(de() * murs.length)], u = { x: (b.x - a.x) / long(a, b), y: (b.y - a.y) / long(a, b) }, n = { x: -u.y, y: u.x };
        const v = (etendueSelon(m.contour, u) > etendueSelon(m.contour, n)) === de() < 0.85 ? n : u, [g, h] = [m.contour[Math.floor(de() * m.contour.length)], m.contour[Math.floor(de() * m.contour.length)]], essai = couper(m.contour, entre(g, h, 0.25 + 0.5 * de()), v);
        if (!essai) continue;
        const { parts, a: p, b: q } = essai, l = long(p, q);
        if (discorde && parts.some((r) => discordes(r) >= discorde)) continue;
        if (l < PORTE.largeurM + 0.42 || parts.some((r) => aire(r) < AIRE_MINIMALE_M2 || largeurDe(r) < COTE_MINIMAL_M) || !cloisonDegagee(p, q, portes)) continue;
        const marge = PORTE.largeurM / 2 + 0.2, porte = entre(p, q, (marge + (l - 2 * marge) * de()) / l);
        const large = PORTE.largeurM / 2 / l, bouts = [-large, large].map((t) => ({ x: porte.x + t * (q.x - p.x), y: porte.y + t * (q.y - p.y) }));
        if (parts.some((r) => ![1, -1].some((s) => bouts.every((o) => dansLeContour({ x: o.x - s * JEUX_M.porte * v.y, y: o.y + s * JEUX_M.porte * v.x }, r))))) continue;
        if ([...volees, ...pleins].some((r) => cotesDe(r).some((s) => carreDeLaDistanceAuSegment(porte, s.a, s.b) < 0.9 ** 2))) continue;
        return { parts, porte };
      }
    }
  }
  for (const m of morceaux) m.fixe = seuils.some((p) => dansLeContour(p, m.contour)) || volees.some((v) => v.some((p) => dansLeContour(p, m.contour)));
  for (const { p, h } of hautes) for (const m of morceaux) if (pres(p, m.contour)) Object.assign(m, { fixe: true, releveM: h });
  return morceaux;
}
/** `p` est-il dans `contour`, ou dans le mur qui le borde ? */
const pres = (p: Point, contour: readonly Point[]) => dansLeContour(p, contour) || cotesDe(contour).some(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b) < 0.35 ** 2);
const toucheLe = (p: Point, contour: readonly Point[]) => cotesDe(contour).some(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b) < 0.02 ** 2);

/** Entre quels écarts (m) à son étage peut se tenir le plancher d'une pièce de contour `contour`. */
type Bornes = (contour: readonly Point[]) => readonly [number, number];
function bornesDe(c: PlancherDuPlan, plan: PlanDuBatiment, { vitres = [] }: InterieurDuTrace): Bornes {
  const dessous = plan.planchers.filter((q) => q.niveau === c.niveau - 1 && (q.emprise || q.releve)), montent = plan.volees.filter((v) => v.haut > c.sol - 0.1 && v.bas < c.sol - 0.1).flatMap((v) => v.troncons.map((t) => t.contour));
  const portes = passagesDuPlan(plan, 0).filter(({ baie }) => baie?.niveau === c.niveau - 1).map(({ chaine }) => chaine[0]);
  return (contour) => {
    const parts = convexesDe([...contour]), couvre = (q: Point[]) => parts.some((p) => aireCommune(q, p) > 0.05);
    const auBord = vitres.filter((v) => cotesDe(contour).some((s) => carreDeLEcart(s, v) < 0.6 ** 2)), sous = dessous.filter((q) => couvre(q.contour)).map((q) => q.sol);
    if (portes.some((p) => cotesDe(contour).some(({ a, b }) => carreDeLaDistanceAuSegment(p, a, b) < (PORTE.largeurM / 2 + 0.1) ** 2))) return [0, 0];
    const mini = !c.niveau || montent.some(couvre) ? 0 : Math.min(0, Math.max(...sous.map((sol) => sol + ENTRE_PLANCHERS_M), ...auBord.filter((v) => v.bas < c.sol).map((v) => v.haut + PLANCHER_M)) - c.sol);
    return [mini, Math.max(0, Math.min(c.plafond - ENTRE_PLANCHERS_M, ...auBord.filter((v) => v.bas > c.sol).map((v) => v.bas)) - c.sol)];
  };
}

/** Écarte de leur étage les planchers d'une part `relevees` des `morceaux`, entre leurs `bornes`, et coupe de marches les plus grands. */
function relever(morceaux: Morceau[], bornes: Bornes, { volees }: Gene, relevees: number, de: () => number) {
  const possibles = (contour: readonly Point[]) => { const [mini, maxi] = bornes(contour); return ECARTS_M.filter((h) => h >= mini && h <= maxi); };
  const auHasard = (choix: readonly number[]) => choix[Math.floor(de() * choix.length)] ?? 0;
  /** La porte entre `m` et `n` se franchit-elle d'un pas, ou par des marches qui tiennent dans la pièce la plus basse ? */
  const joints = (m: Morceau, n: Morceau, porte: Point) => {
    const marches = marchesDeLaPorte(m, n, porte), bas = m.releveM < n.releveM ? m : n;
    return marches ? tiennent(marches, bas, porte) : Math.abs(m.releveM - n.releveM) <= SEUIL_M;
  };
  /** Les marches `marches` et la place d'un pas devant elles tiennent-elles dans `bas`, loin de ses portes autres que `porte` ? */
  const tiennent = (marches: Marches, bas: Morceau, porte?: Point) => {
    const [pied, tete] = marches.trajet, u = { x: (pied.x - tete.x) / long(pied, tete), y: (pied.y - tete.y) / long(pied, tete) };
    const sol = bande({ x: tete.x + 0.1 * u.x, y: tete.y + 0.1 * u.y }, { x: pied.x + DEVANT_DES_MARCHES_M * u.x, y: pied.y + DEVANT_DES_MARCHES_M * u.y }, marches.largeurM / 2);
    return sol.every((p) => dansLeContour(p, bas.contour)) && !volees.some((v) => aireCommune(sol, v) > 0) && !bas.voisins.some((v) => v.porte && v.porte !== porte && Math.sqrt(carreDeLaDistanceAuSegment(v.porte, pied, tete)) < 1);
  };
  const tient = (m: Morceau) => m.voisins.every(({ vers, porte }) => !porte || joints(m, vers, porte));
  for (const m of morceaux) if (!m.fixe && (de() < relevees || !tient(m))) {
    const choix = possibles(m.contour).filter((h) => { m.releveM = h; return tient(m); });
    m.releveM = auHasard(choix);
  }
  for (const m of [...morceaux]) {
    if (m.fixe || aire(m.contour) < AIRE_A_MARCHES_M2 || de() > relevees) continue;
    const { a, b } = cotesDe(m.contour).reduce((s, t) => (long(t.a, t.b) > long(s.a, s.b) ? t : s)), l = long(a, b), v = { x: -(b.y - a.y) / l, y: (b.x - a.x) / l }, portes = m.voisins.flatMap((w) => w.porte ?? []), entier = { contour: m.contour, voisins: m.voisins };
    for (let k = 0; k < COUPES_ESSAYEES; k++) {
      const coupe = couper(entier.contour, entre(a, b, 0.3 + 0.4 * de()), v);
      if (!coupe || coupe.parts.some((r) => aire(r) < 3) || portes.some((p) => carreDeLaDistanceAuSegment(p, coupe.a, coupe.b) < 0.95 ** 2)) continue;
      const [gauche, droite] = coupe.parts, autre: Morceau = { contour: droite, fixe: false, releveM: auHasard(possibles(droite).filter((h) => Math.abs(h - m.releveM) > CONTREMARCHE_M + 0.02)), voisins: [] };
      if (Math.abs(autre.releveM - m.releveM) <= CONTREMARCHE_M + 0.02) continue;
      const partent = m.voisins.filter((w) => w.porte && !toucheLe(w.porte, gauche));
      m.contour = gauche;
      m.voisins = [...m.voisins.filter((w) => !partent.includes(w)), { vers: autre }];
      autre.voisins = [...partent, { vers: m, marches: undefined }];
      const marches = marchesEntre(m, autre, de), basse = m.releveM < autre.releveM ? m : autre;
      m.voisins[m.voisins.length - 1].marches = marches;
      if (!marches || !tiennent(marches, basse) || ![m, autre].every((w) => w.voisins.every(({ vers, porte }) => !porte || joints(w, vers, porte)))) { Object.assign(m, entier); continue; }
      for (const { vers } of partent) for (const w of vers.voisins) if (w.vers === m && w.porte && !toucheLe(w.porte, gauche)) w.vers = autre;
      morceaux.push(autre);
      break;
    }
  }
}

interface Marches { trajet: [Point, Point]; largeurM: number }
const auReleveDesMarches = ({ trajet, largeurM }: Marches) => ({ trajet: auReleve(trajet), largeurM });
/** Les marches qui descendent de `tete`, au bord `bord` du morceau `haut`, dans le morceau `bas`. */
function marchesDepuis(tete: Point, bord: { a: Point; b: Point }, bas: Morceau, haut: Morceau, largeurM: number): Marches {
  const l = long(bord.a, bord.b), vers = { x: -(bord.b.y - bord.a.y) / l, y: (bord.b.x - bord.a.x) / l }, s = dansLeContour({ x: tete.x + 0.2 * vers.x, y: tete.y + 0.2 * vers.y }, bas.contour) ? 1 : -1, recul = s * GIRON_M * Math.ceil((haut.releveM - bas.releveM) / CONTREMARCHE_M);
  return { trajet: [{ x: tete.x + recul * vers.x, y: tete.y + recul * vers.y }, tete], largeurM: auMillieme(largeurM) };
}
/** Les marches de la porte `porte`, si son seuil est trop haut pour un pas. */
function marchesDeLaPorte(m: Morceau, n: Morceau, porte: Point): Marches | undefined {
  const [bas, haut] = m.releveM < n.releveM ? [m, n] : [n, m], bord = cotesDe(haut.contour).find((s) => toucheLe(porte, [s.a, s.b]));
  return bord && haut.releveM - bas.releveM > SEUIL_M ? marchesDepuis(porte, bord, bas, haut, PORTE.largeurM) : undefined;
}
/** Les marches qui montent du plus bas des morceaux ouverts `m` et `n` au plus haut, au bord qu'ils partagent. */
function marchesEntre(m: Morceau, n: Morceau, de: () => number): Marches | undefined {
  const [bas, haut] = m.releveM < n.releveM ? [m, n] : [n, m];
  const bord = cotesDe(haut.contour).filter((s) => toucheLe(entre(s.a, s.b, 0.5), bas.contour)).sort((s, t) => long(t.a, t.b) - long(s.a, s.b))[0];
  if (!bord || haut.releveM - bas.releveM <= CONTREMARCHE_M) return;
  const l = long(bord.a, bord.b), largeurM = Math.min(l - 0.2, LARGEUR_DES_MARCHES_M[0] + LARGEUR_DES_MARCHES_M[1] * de()), marge = largeurM / 2 + 0.1;
  return largeurM < 0.75 ? undefined : marchesDepuis(entre(bord.a, bord.b, (marge + (l - 2 * marge) * de()) / l), bord, bas, haut, largeurM);
}
