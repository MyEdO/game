/** Le Test que porte un slot : son dé, son jet, son verdict, et ce que son porteur y a pris. */
import { type ForcedPick, type JeuLu, type LigneRangee, type PendingBase, type RollFlowSpec, type RollParticipant, deDuJet } from './contrat';
import type { Jeu } from '../etat';
import type { Get, Set } from '../flowTypes';
import { surfaceOf } from '../surfaceDesJets';
import type { Combatant } from '../../engine/types';
import {
  type CeQueTeste,
  type Cible,
  type JetDeTest,
  type MalusDuJet,
  type TestResult,
  avecLaSourceDuPorteur,
  avecLeDeImpose,
  bestForcedRoll,
  cibleDe,
  cibleDuTest,
  contexteDuJet,
  forcerSansDe,
  relancer,
  type ContexteDuJet,
} from '../../engine/tests';
import { malusDeLaLigne } from '../ligneDeJet';
import { catalogueDu } from '../../engine/catalogueDu';
import { leveeDuJet } from '../usagesDeSeanceDuJet';
import { sourceDeLAvantageAchete } from './depenses';
import { porteurParId } from '../monde/combatants';
import { payerLEffort, sourceDeLEffort } from '../combat/effort';
import { relanceTenueDe } from '../../engine/relanceTenue';
import { type JetLuParLaRelance, competenceDuTest, voyageDuJet } from './fermetures';
import { apportsDuPorteur, lireLePorteur } from '../soldeDuJet';
import { tenuParUnHumain } from '../sieges';
import { payeurHumain } from '../relanceImposee';

// Slot TÉMOIN d'un multi (façon MultiRollList) : pas d'INFLUENCE joueur (Résilience, issue
// décidée, renversement). Son jet est NÉ ROULÉ chez un porteur qu'aucun siège ne surface (cible IA
// d'une incantation opposée, marin PNJ d'un Test d'équipage, nageur d'un naufrage non piloté) — il n'y
// a personne, devant aucun écran, à qui offrir de le retoucher.
//
// DÉRIVÉ, jamais DÉCLARÉ (#1262 V2 L4) : jet POSÉ (`spec.rolled`) + porteur NON SURFACÉ (`surfaceOf`,
// LA définition de surface du seam). Le drapeau d'étape `interactive` qui portait ce rôle était
// write-only côté rangée et n'était posé à `false` que par un seul producteur — un booléen dont
// personne ne garantissait la cohérence avec le jet réellement posé.
//
// `spec.rolled` SEUL ne suffit pas — MESURÉ : la Résilience (LDB 17 l.68) et la décision de l'issue
// (LDB 10 l.1012-1016) se jouent APRÈS un échec, et les trois verbes de renversement EXIGENT un jet
// posé (`spec.rolled`, ci-dessous). Un `passive = rolled` fermerait le cas nominal et tuerait le
// renversement entier. C'est la POSSESSION qui tranche, pas la seule présence du dé.
export const passive = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, slot: Slot, s: Jeu, get: Get<Jeu>, p: P) =>
  !!spec.multi && spec.rolled(slot, s) && !surfaceOf(get, spec.actor(s, slot, p)?.id);
/** Les modificateurs négatifs du jet du slot : ceux que déclare le flux (`spec.malus`), sinon ceux de la ligne qu'il range. */
const malusDuSlot = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, slot: Slot, actor: Combatant | undefined, p: P, get: Get): MalusDuJet | undefined => {
  if (spec.malus) return spec.malus(s, slot, actor, p, get);
  const range = slot as Slot & LigneRangee & { ligne?: LigneRangee };
  const { mods, modsDR, difficultyParts, difficultyCombined, difficulty } = range.ligne ?? range;
  return malusDeLaLigne({ mods, modsDR, difficultyParts, difficultyCombined, difficulty: difficulty ?? range.difficulty ?? (p as P & LigneRangee).difficulty }, catalogueDu(s));
};
/** Joue `fn`, un jet du slot, sous ce que son porteur a pris avant le jet, posé sur ses seuls jets : l'Avantage acheté
 *  (`avantageAchete`), la levée des malus (`sansMalus`), le bonus joué (`modificateurJoue`), l'Effort supplémentaire (`effort`), le dé imposé (`deImpose`).
 *  CRB 025 l.9-10 ; CRB 024 l.52-54 ; CRB 021 l.652 ; PDTC 27 l.363 ; AA 84 l.35 ; DPG 34 l.219, l.437 */
export const sousLesPrises = <P extends PendingBase, Slot extends PendingBase, T>(spec: RollFlowSpec<P, Slot>, s: JeuLu, slot: Slot, p: P, get: Get, fn: () => T): T => {
  const { deImpose } = slot;
  const porteur = slot.avantageAchete || slot.sansMalus || slot.modificateurJoue || slot.effort || deImpose !== undefined ? spec.actor(s, slot, p) : undefined;
  if (!porteur) return fn();
  const cat = catalogueDu(s);
  const auDe = (): T => (deImpose === undefined ? fn() : avecLeDeImpose(porteur.id, deImpose, fn));
  const sansMalus = (): T => (slot.sansMalus
    ? avecLaSourceDuPorteur(porteur.id, (jet, cible) => leveeDuJet(porteur, { ...jet, malus: jet.malus ?? malusDuSlot(spec, s, slot, porteur, p, get) }, cible, cat), auDe) : auDe());
  const modificateur = (): T => (slot.modificateurJoue ? avecLaSourceDuPorteur(porteur.id, slot.modificateurJoue, sansMalus) : sansMalus());
  const effort = (): T => (slot.effort ? avecLaSourceDuPorteur(porteur.id, sourceDeLEffort(slot.effort, cat), modificateur) : modificateur());
  return slot.avantageAchete ? avecLaSourceDuPorteur(porteur.id, sourceDeLAvantageAchete(cat), effort) : effort();
};
/** Paie l'Effort supplémentaire du slot au premier jet de son porteur (`payerLEffort`). AA 84 l.35 */
export const payerLEffortDuSlot = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, slot: Slot, p: P, get: Get, set: Set): void => {
  const porteur = slot.effort && !spec.rolled(slot, s) ? spec.actor(s, slot, p) : undefined;
  const payeur = porteur && porteurParId(s, porteur.id);
  if (payeur) payerLEffort(get, set, payeur, slot.effort!);
};
/** Joue `fn`, un jet du slot de `actor`, et rend son patch : le jet qu'il remplace rend le DR du Chef de guerre en vue qu'il
 *  avait pris, le neuf le prend à son tour s'il réussit (`chefDeGuerrePris`). LDB 10 l.1081 */
export const auChefDeGuerre = <Slot extends PendingBase>(get: Get, slot: Slot, actor: Combatant | undefined, fn: () => Partial<Slot> | null): Partial<Slot> | null => {
  const porteur = actor && porteurParId(get(), actor.id);
  if (!porteur) return fn();
  const pose = porteur.chefDeGuerreRound;
  if (slot.chefDeGuerrePris) delete porteur.chefDeGuerreRound;
  const avant = porteur.chefDeGuerreRound;
  const patch = fn();
  if (!patch) { if (pose !== undefined) porteur.chefDeGuerreRound = pose; return null; }
  const pris = porteurParId(get(), porteur.id)?.chefDeGuerreRound !== avant;
  return pris === !!slot.chefDeGuerrePris ? patch : { ...patch, chefDeGuerrePris: pris || undefined };
};
export const reresolveOf = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: Jeu, slot: Slot, actor: Combatant, get: Get, p: P) => auChefDeGuerre(get, slot, actor, () =>
  sousLesPrises(spec, s, slot, p, get, () => relancer(() => spec.reresolve ? spec.reresolve(s, slot, actor, get, p) : spec.resolve(s, slot, actor, get, undefined, p))));
// « Échec » (gating de la Chance/Pacte/Résistance) DÉRIVÉ de l'issue canonique, sans prédicat
// `failed` séparé qui pourrait diverger de l'issue réelle du flux (`won`). `won` est lu sur un jet
// EXISTANT — les consommateurs (opReroll/opDarkPact) court-circuitent tous sur `rolled` d'abord.
export const isFailed = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, slot: Slot, s: Jeu) => !spec.outcome(slot, s).won;
// CIBLE du dé de l'acteur pour un flux à lentille. Le jet POSÉ fait foi (`actorTR().target`) : sa cible
// reste vraie même une fois le Test réussi, alors que `dieTarget` encode « reste-t-il quelque chose à
// forcer ? » et renvoie `null` sur une réussite — le joueur pourrait alors CHOISIR son dé de Résilience
// (LDB 17 l.68) sur un Test qu'il vient de forcer, et le sélecteur disparaîtrait sous ses doigts.
// Avant le jet, repli sur `dieTarget` (la cible n'existe encore nulle part ailleurs).
export const lensDieTarget = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, slot: Slot, actor: Combatant | undefined, s?: Jeu): Cible | null =>
  (spec.lens?.actorTR(slot) ? cibleDe(spec.lens.actorTR(slot)!) : null) ?? (actor && spec.lens?.dieTarget ? spec.lens.dieTarget(slot, actor, s) : null);
/** ACCESSEUR DE DÉ : déclaré par la spec, sinon obtenu de la lentille (le jet POSÉ fait
 *  foi — sa cible reste vraie une fois le Test réussi, là où `dieTarget` encode « reste-t-il à forcer ? »
 *  et s'éteint). */
export const lireLeDe = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, slot: Slot, actor: Combatant | undefined, p?: P, s?: Jeu): ForcedPick | null => {
  if (spec.die?.read) return spec.die.read(slot, actor, p, s);
  if (!spec.lens) return null;
  const tr = spec.lens.actorTR(slot);
  if (tr) return deDuJet(tr);
  const tgt = lensDieTarget(spec, slot, actor, s);
  return tgt == null ? null : { roll: bestForcedRoll(tgt.valeur), cible: tgt, critable: false };
};
/** Réécrit l'issue du slot sur le jet `tr`. Un écrivain de lentille exige un acteur LIVE ; l'accesseur déclaré, lui, peut
 *  s'en passer (étape MONDE d'une cascade : aucun acteur à porter). */
export const ecrireLeDe = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s2: Jeu, slot: Slot, a: Combatant | undefined, g: Get, tr: TestResult, p2: P): Partial<Slot> | null =>
  (spec.die?.write ? spec.die.write(s2, slot, a, g, tr, p2) : a && spec.lens ? spec.lens.applyRoll(s2, slot, a, g, tr, p2) : null);
/** Le jet d'un slot (#4848), composé ICI pour les trois constructions de la fabrique (dé par défaut de la Résilience,
 *  dé choisi ou fixé, issue décidée) : son porteur, l'acteur du slot (`spec.actor`, `null` sans acteur), ce qu'il teste, son cadre, son
 *  contexte et sa menace, celle du pending à défaut de celle du slot. */
export const jetDuSlot = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s2: JeuLu, a: Combatant | undefined, teste: CeQueTeste, slot: Slot, p2: P): JetDeTest => {
  const { cadreDuTest: cadre } = slot as Slot & Pick<RollParticipant, 'cadreDuTest'>;
  const contexte = contexteDuSlot(spec, s2, a, slot, p2);
  const genre = contexte.enDefense ? 'defense' : spec.die?.jetRelance;
  const tenue = a && genre && relanceTenueDe(a, genre, competenceDuTest(teste)?.id, catalogueDu(s2));
  return {
    porteur: a?.id ?? null, teste, ...(cadre ? { cadre } : {}), ...(spec.die?.composeSonDR ? { composeSonDR: true as const } : {}),
    ...contexte, ...(tenue ? { relanceOfferte: tenue.offerte } : {}),
  };
};
export const contexteDuSlot = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s2: Jeu, a: Combatant | undefined, slot: Slot, p2: P): ReturnType<typeof contexteDuJet> => {
  const { contexte, psych, domaine, chaosMagic, menace, vsStatus, competenceAdverse, autrePartie, enDefense, sense, vsGroups, psychGroups, etat, arme } = slot as Slot & Omit<ContexteDuJet, 'menace' | 'relanceOfferte' | 'attaque' | 'etendu'>;
  return contexteDuJet({ contexte, psych, domaine, chaosMagic, menace: menace ?? p2.menace, vsStatus, competenceAdverse, autrePartie, enDefense, sense, vsGroups, psychGroups, etat, arme, ...spec.die?.contexte?.(s2, slot, a, p2) });
};
/** Le jet du dé choisi ou fixé : ce qu'il teste vient de la source de l'écrivain (`die.teste`, sinon `lens.teste`).
 *  `null` : le dé n'est pas un Test. */
export const jetDuDe = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s2: JeuLu, slot: Slot, a: Combatant | undefined, p2: P): JetDeTest | null => {
  const teste = spec.die ? spec.die.teste(s2, slot, a, p2) : a && spec.lens ? spec.lens.teste(s2, slot, a, p2) : undefined;
  return teste ? jetDuSlot(spec, s2, a, teste, slot, p2) : null;
};
/** Les DR que le porteur `a` ajoute à une réussite du slot (`lireLePorteur`). LDB 10 l.19 */
export const partsDuPorteur = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s2: JeuLu, slot: Slot, a: Combatant, p2: P): number => {
  const jet = jetDuDe(spec, s2, slot, a, p2);
  const lu = lireLeDe(spec, slot, a, p2, s2);
  if (!jet || !lu) return 0;
  const { toute, reussite } = lireLePorteur(s2, jet, lu.cible);
  return toute + reussite;
};
/** Le Test que le porteur `a` jettera au slot échoue-t-il d'office (`apportsDuPorteur`). CRB 038 l.302 */
export const echoueraDOffice = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s2: JeuLu, slot: Slot, a: Combatant, p2: P): boolean => {
  const jet = jetDuDe(spec, s2, slot, a, p2);
  return !!jet && !('puissance' in jet.teste) && apportsDuPorteur(s2, { ...jet, teste: jet.teste }, a, cibleDuTest(0)).echec;
};
/** Ce flux sait-il RÉÉVALUER un dé saisi ? (lire où vit le dé ET réécrire l'issue re-dérivée.) */
export const deReevaluable = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>): boolean => !!spec.lens || (!!spec.die?.read && !!spec.die.write);
/** Plancher de DR d'une réussite forcée par la Résilience (défaut 1, cf. `die.floorSL`). */
export const dieFloor = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, slot: Slot, actor: Combatant | undefined, p: P): number =>
  spec.die?.floorSL?.(slot, actor, p) ?? (actor ? spec.lens?.floorSL?.(slot, actor) : undefined) ?? 1;
/** Le jet de la fenêtre est POSÉ : chaque slot l'est (mono : le pending). */
export const jetPose = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, p: P, s: Jeu): boolean =>
  (spec.multi ? spec.jetPose?.(p) ?? spec.multi.slots(p, s).every((slot) => spec.rolled(slot, s)) : spec.rolled(p as unknown as Slot, s));
/** Le verdict du slot est imposé : décidé par son porteur, ou en échec automatique (`TestResult.echecImpose`). CRB 038 l.302 */
export const verdictImpose = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, slot: Slot, s: Jeu): boolean => !!slot.decidee || !!spec.lens?.actorTR(slot)?.echecImpose || (spec.rolled(slot, s) && spec.outcome(slot, s).echecImpose);
/** Le jet du slot est imposé par le flux (`jetImpose`), ou son verdict (`verdictImpose`). */
export const impose = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, slot: Slot, s: Jeu): boolean => verdictImpose(spec, slot, s) || !!spec.jetImpose?.(slot);
/** Le slot est-il le jet d'un porteur qu'aucun siège humain ne tient, montré au lanceur du Sort qui peut le faire relancer ? Ses
 *  propres dépenses restent fermées. LDB 48 l.195 */
export const jetDUnTiers = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, slot: Slot, p: P): boolean => {
  const id = spec.actor(s, slot, p)?.id;
  return id !== undefined && !tenuParUnHumain(s, id) && (!!slot.relanceImposee || !!payeurHumain(s, id));
};
/** Le jet que le slot jettera, malus compris ; `null` : son dé n'est pas un Test. */
export const jetAVenir = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, slot: Slot, actor: Combatant, p: P, get: Get): JetDeTest | null => {
  const jet = jetDuDe(spec, s, slot, actor, p);
  return jet && { ...jet, malus: malusDuSlot(spec, s, slot, actor, p, get) };
};
/** Ce que la relance lit du jet du slot : son Test, l'attaque qu'il porte, et s'il est déjà relancé. PDTC 35 l.13 */
export const jetARelancer = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, s: JeuLu, slot: Slot, actor: Combatant | undefined, p: P): JetLuParLaRelance =>
{
  const jet = jetDuDe(spec, s, slot, actor, p);
  return { teste: jet?.teste, psych: jet?.psych, domaine: jet?.domaine, contexte: jet?.contexte, relanceOfferte: jet?.relanceOfferte, ...voyageDuJet(s, actor?.id, jet), ...(spec.attaque ? { attaque: { manquee: !!spec.perdu?.(slot, s) } } : {}), relance: slot.rerolled };
};
/** Le flux offre « +1 DR » sur ce slot (lentille, ou `bonus` sans garde ou dont la garde l'admet). */
export const bonusOffert = <P extends PendingBase, Slot extends PendingBase>(spec: RollFlowSpec<P, Slot>, slot: Slot): boolean => !!spec.lens || (!!spec.bonus && (!spec.bonus.guard || spec.bonus.guard(slot)));
/** Le forçage `fn` du slot, son Test neuf si aucun dé ne l'a jugé (`forcerSansDe`). LDB 17 l.68 */
export const forcerLeJet = <P extends PendingBase, Slot extends PendingBase, T>(spec: RollFlowSpec<P, Slot>, s: JeuLu, slot: Slot, fn: () => T): T => (spec.rolled(slot, s) ? fn() : forcerSansDe(fn));
