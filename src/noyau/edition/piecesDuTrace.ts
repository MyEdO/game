/** Les pièces des niveaux d'une maison tracée dans l'Atelier des villes, tirées du train de vie de ses habitants : des cloisons, leurs portes, et des planchers à des hauteurs différentes. PUR. MyEdO/game#7949 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Batiment } from '../../data/schemas/grammaire/batiment';
import { aireCommune, carreDeLaDistanceAuSegment, carreDeLEcart, dansLeContour } from '../../geometry/contour';
import { hash32, seedStream } from '../../lib/hash';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import {
  aire,
  auReleve,
  couper,
  COUPES_ESSAYEES,
  decouper,
  decrire,
  entre,
  geneDe,
  type Gene,
  long,
  type Marches,
  marchesDeLaPorte,
  marchesEntre,
  type Morceau,
  type Piece,
  PORTE,
  SEUIL_M,
  toucheLe,
} from '../monde/batiment/decoupe';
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
import { CONTREMARCHE_M } from '../monde/relief';
import { reperesDuReleve } from '../monde/reperesDuReleve';
import type { Emprise } from '../monde/scene';
import { contourAuNiveau } from '../monde/volume/partsDesCases';
import { interieurDuTrace, type InterieurDuTrace, type SecteurDuTrace } from './interieurDuTrace';
import { trainDeVie, type TrainDeVie } from '../monde/batiment/trainsDeVie';

/** L'aire (m²) d'une pièce que des marches traversent, et la place (m) d'un pas devant elles. */
const AIRE_A_MARCHES_M2 = 8, DEVANT_DES_MARCHES_M = 0.6;
const DECOUPES_ESSAYEES = 10;
/** Les écarts (m) d'un plancher à celui de son étage, et ce qui reste au moins entre deux planchers. */
const ECARTS_M = [-1.1, -0.9, -0.7, -0.5, -0.35, -0.2, 0.15, 0.3, 0.45, 0.6, 0.8, 1], ENTRE_PLANCHERS_M = HAUTEUR_DE_TETE_M + PLANCHER_M + 0.02;

/** Les pièces, les limites et les passages qui découpent les niveaux sans pièce du bâtiment `b` au train de vie `train`, ses volées calculées fixées ; aucun n'ajoute de signalement au dedans. */
export function cloisonnerLesNiveaux(
  emprises: readonly Emprise[], b: Batiment, secteur: SecteurDuTrace, rep: RepereTrace, cat: Catalogue, train: TrainDeVie['id'],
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
    const lire = (suite: Batiment) => interieurDuTrace(siennes, suite, secteur, rep, cat), { decoupe } = trainDeVie(train, cat), { aire: visee, relevees } = decoupe;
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
        const neuf = decrire(morceaux, c, decoupe, libre);
        const tente: Batiment = { ...suite, pieces: [...suite.pieces!.filter((p) => p !== provisoires.get(c)), ...neuf.pieces], passages: [...suite.passages ?? [], ...neuf.passages], limites: [...suite.limites ?? [], ...neuf.limites] };
        const lu = lire(tente);
        if (lu.plan && lu.signalements.every((s) => dits.has(s)) && convient(tente)) { suite = tente; courant = lu.plan; break; }
        for (const { id } of [...neuf.pieces, ...neuf.passages]) pris.delete(id);
      }
    }
    return suite;

  }
}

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
