/** Les pions d’un État : lecture, gravité et réactions. */
import { NARRATIVE_MARKERS } from './marqueursNarratifs';
import type { PionLie } from './dureeDesEtats';
import type { IconId } from '../data/schemas/icons';
import { Combatant, ActiveEffect, ConditionInstance, type ConditionLocks, type Difficulty, type ConditionId, type EffectSource, type Entrave } from './types';
import { flowLitLaCondition } from './marcheDuFlux';
import { walkFlow } from './flowCore';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import { type PerSL } from './ops/formules';
import { slBonus } from './formule';
import { issueDeMarge } from './issueDeTest';
import { DIFFICULTY_LADDER } from './tests';
import { effectiveTalents } from './talentEffects';

 // cycle runtime (critical→combat→conditions) : appelé seulement dans inDeathCondition, jamais à l'init

/** Ce qui porte des États : un combattant, un navire de campagne. */
export type PorteurDEtats = Pick<Combatant, 'conditions'>;
/** Le porteur dont les portes de ce module écrivent les États. */
type Inscriptible = { conditions: ConditionInstance[] };
/** L'accès écrivable aux États de `c`, celui des seules portes de ce module (`Combatant.conditions` est en lecture
 *  seule). Patron : `elan.ts` (`Inscriptible`). #6842 */
export const inscriptible = (c: PorteurDEtats): Inscriptible => c as Inscriptible;

/** Compte les pions portés pour les états canoniques que le moteur manipule directement. */
export function pionsPortes(c: Combatant, id: ConditionId): number {
  return c.conditions.find((etat) => etat.id === id)?.value ?? 0;
}

/** L'État `id` est-il connu de `cat` (`etatConnu`) ou de la bibliothèque vivante (`catalogueDuProcessus`) : compter les pions d'un
 *  État que le catalogue partiel de la partie ne compose pas ne lève pas ; un id hors des deux LÈVE. #5073 ; #1463 LD.1 */
export function exigerUnEtatCompte(id: string, cat: Catalogue): void {
  if (!etatConnu(id, cat) && !etatConnu(id, catalogueDuProcessus('bibliotheque'))) throw new Error(t('etats.inconnu', { id }));
}

/** Nombre de pions (cumul) d'un État donné. */
export function stacks(c: Combatant, name: string, cat: Catalogue = catalogueDuProcessus()): number {
  exigerUnEtatCompte(name, cat);
  return pionsPortes(c, name);
}

/** Cet État ne porte-t-il jamais plus d'un pion : champ `nonCumulable` de l'entrée effective. Source unique du plafond,
 *  lue par la pose native (`poserEtat`) et par la réconciliation des États dérivés. LDB 16 l.37, l.115, l.137 ;
 *  CRB 042 l.49, l.111, l.125, l.133 */
export function etatNonCumulable(id: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  etatExige(id, cat);
  return entreeDe('etats', id, cat)?.nonCumulable === true;
}

/** État RÉSOLU par son id STABLE : catalogue VIVANT (`etats.json`) ∪ marqueurs narratifs
 *  (`NARRATIVE_MARKERS`), `undefined` hors des deux. SOURCE UNIQUE du jeu d'ids d'État connus : le
 *  prédicat d'une frontière (`!!etatConnu(id)` : console `devtools.condition`), la sévérité (`conditionSeverity`) et l'icone
 *  (`gameIso/effectIcons.conditionMeta`) le composent. */
export function etatConnu(id: string, cat: Catalogue): { label: string; gravite?: number; icon?: IconId } | undefined {
  return entreeDe('etats', id, cat) ?? NARRATIVE_MARKERS.find((marqueur) => marqueur.id === id);
}

/** L'État `id` que `etatConnu` résout ; un id hors des deux LÈVE (#1463 LD.1, #2995). */
export function etatExige(id: string, cat: Catalogue): { label: string; gravite?: number; icon?: IconId } {
  const etat = etatConnu(id, cat);
  if (!etat) throw new Error(t('etats.inconnu', { id }));
  return etat;
}

/** Les ids d'État hors de `etatConnu` sous `cat` que portent des combattants PERSISTÉS (sauvegarde, roster, export de
 *  héros), lus tels qu'ils arrivent du stockage : `[]` = le document se charge (#1463 LD.1). */
export function etatsPortesInconnus(porteurs: unknown, cat: Catalogue): string[] {
  if (!Array.isArray(porteurs)) return [];
  return porteurs.flatMap((c: Partial<PorteurDEtats> | null) => (Array.isArray(c?.conditions) ? c.conditions : []).map((x) => x.id).filter((id) => !etatConnu(id, cat)));
}

/** Ids que `etatConnu` résout, catalogue vivant puis marqueurs — la liste rendue par un refus. */
export function etatIdsConnus(cat: Catalogue): string[] {
  return [...collectionDuCatalogue('etats', cat).map((etat) => etat.id), ...NARRATIVE_MARKERS.map((marqueur) => marqueur.id)];
}

/** Sévérité d'un État par son id (`etats.json` : `gravite`, sinon marqueur narratif) ; défaut 10 pour un État
 *  CONNU qui n'en déclare pas, un id hors registre LÈVE (`etatExige`). SOURCE UNIQUE partagée par l'icône
 *  (`gameIso/effectIcons.conditionMeta`, `important` = sévérité ≥ 50) ET l'importance d'un évènement de
 *  combat pour le bandeau/la cadence (`noyau/combatLog.isImportantEvent`). */
export function conditionSeverity(id: string, cat: Catalogue): number {
  return etatExige(id, cat).gravite ?? 10;
}

/** Ce que la pose d'un État fait au porteur : `elanEnJeu`, l'élan qu'il avait et que la pose lui fait perdre, elle-même
 *  ou par l'effet qui la lit (`laPerteDElanRevientALEffet`) ; `source`, ce qui pose. CRB 042 l.7 ; CRB 021 l.518 */
export interface FaitsDeLaPose { elanEnJeu: boolean; source?: EffectSource }

/** `c` porte-t-il un Talent dont un effet au gain d'un État lit la Condition `elanEnJeu` : la perte d'élan de la pose
 *  revient à cet effet. CRB 021 l.518 */
export function laPerteDElanRevientALEffet(c: Combatant, cat: Catalogue): boolean {
  return effectiveTalents(c, cat).some((t) => entreeDe('talents', t.talentId, cat)?.effects
    ?.some((e) => e.trigger === 'onGainCondition' && flowLitLaCondition(e.flow, 'elanEnJeu')));
}
/** La réaction à la pose d'un État, posée par `setConditionGainedHook`. */
export type ReactionALEtat = (c: Combatant, name: string, faits: FaitsDeLaPose) => void;
/**
 * Hook injecté (inversion de dépendance) appelé quand `c` GAGNE un État (nouveau ou empilé) — le
 * moteur reste PUR (il ne connaît ni le store, ni les triggers). Le noyau le pose (`brancherLeJeu`)
 * pour câbler le déclencheur `onGainCondition` (Mâchoires d'acier : « chaque fois que vous gagnez un
 * État Sonné »). Absent ⇒ aucune réaction (création de perso, effets hors combat, tests purs).
 */
export let onConditionGained: ReactionALEtat | undefined;
/** Pose le hook et REND le précédent : un poseur temporaire (sonde, jeu de test) peut ainsi le remettre
 *  à l'identique au lieu de l'éteindre — le câblage du store est un GLOBAL de module, l'effacer laisse
 *  le combat sans déclencheur `onGainCondition` pour tout ce qui tourne ensuite dans le même worker. */
export function setConditionGainedHook(fn: ReactionALEtat | undefined): ReactionALEtat | undefined {
  const precedent = onConditionGained;
  onConditionGained = fn;
  return precedent;
}

/** La réaction à l'entrée dans un état psychologique, posée par `poserLaReactionPsychologique`. HEPG 49 l.45 */
export type ReactionPsychologique = (c: Combatant, type: string) => void;
let onEtatPsychologique: ReactionPsychologique | undefined;
/** Pose la réaction et REND la précédente, au patron de `setConditionGainedHook`. */
export function poserLaReactionPsychologique(fn: ReactionPsychologique | undefined): ReactionPsychologique | undefined {
  const precedente = onEtatPsychologique;
  onEtatPsychologique = fn;
  return precedente;
}
/** Dit au noyau que l'état psychologique `type` de `c`, inactif jusque-là, vient de l'emporter (op `beginPsych`). */
export const annoncerLEtatPsychologique: ReactionPsychologique = (c, type) => onEtatPsychologique?.(c, type);

/** Le pendant de `onConditionGained` pour les Blessures, au nombre de `perdues` et de ces Types de Dégâts, que `c` perd par `loseWounds`.
 *  LDB 46 l.147 ; LDB 85 l.310 ; CRB 070 l.65 ; CRB 115 l.23, l.74 */
export let onWoundsLost: ((c: Combatant, perdues: number, types: readonly string[]) => void) | undefined;
/** Pose le hook `onWoundsLost` et REND le précédent (patron `setConditionGainedHook`). */
export function setWoundsLostHook(fn: typeof onWoundsLost): typeof onWoundsLost {
  const precedent = onWoundsLost;
  onWoundsLost = fn;
  return precedent;
}

/** Joue `fn` sans les hooks `onConditionGained`, `onEtatPsychologique` et `onWoundsLost` : une prévision sur une copie ne déclenche aucune réaction. */
export function sansReactionAuxEtats<T>(fn: () => T): T {
  const precedent = setConditionGainedHook(undefined);
  const psychologique = poserLaReactionPsychologique(undefined);
  const precedentDesPertes = setWoundsLostHook(undefined);
  try {
    return fn();
  } finally {
    setConditionGainedHook(precedent);
    poserLaReactionPsychologique(psychologique);
    setWoundsLostHook(precedentDesPertes);
  }
}

/** Un pion de plus par DR. LDB 16 l.66, l.76, l.84, l.107, l.127 */
const UN_PAR_DR: PerSL = { every: 1, amount: 1 };

/** Resserre de `force` l'étreinte de l'État `etat` de `c` : la Force qu'il faut vaincre pour s'en libérer. AA 83 l.88 */
export function resserrerLEtreinte(c: Combatant, etat: string, force: number): void {
  for (const pion of inscriptible(c).conditions.find((x) => x.id === etat)?.pionsLies ?? [])
    if (pion.entrave) pion.entrave = { ...pion.entrave, escapeStrength: (pion.entrave.escapeStrength ?? 0) + force };
}

/** Le cavalier `c`, que l'État `etat` retient, s'est accroché à sa monture. AA 69 l.29 */
export function tenirEnSelle(c: Combatant, etat: string): void {
  for (const e of inscriptible(c).conditions) if (e.id === etat) e.tenuEnSelle = true;
}

/** Pions retirés par un Test réussi au DR `dr`, `aLaReussite` plus l'échelle `parDR` (`slBonus`), bornés aux `stacks` présents ;
 *  aucun sur un échec. LDB 16 l.66, l.76, l.84, l.107, l.127 ; CRB 042 l.43 ; MDG 70 l.25 */
export function recoveredStacks(dr: number, stacks: number, success: boolean, parDR: PerSL = UN_PAR_DR, aLaReussite = 1): number {
  if (!success || stacks <= 0) return 0;
  return Math.min(stacks, aLaReussite + slBonus({ issue: issueDeMarge(dr) }, parDR));
}

/** EMPILEMENT d'une pose sur un pion DÉJÀ PORTÉ — SOURCE UNIQUE des poseurs (`poserEtat`, cœur de la porte
 *  `poserLEtat` et de la réconciliation).
 *  Un État `nonCumulable` (LDB 16 l.115/l.37/l.137) n'empile
 *  RIEN : la pose PREND POSSESSION du pion déjà là (la contribution DÉRIVÉE tombe à 0, le marquage —
 *  la source affichée — reste), de sorte que le fait passif qui retombe n'emporte plus le pion de
 *  l'autre cause. */
export function empileSurPionExistant(existing: ConditionInstance, value: number, cat: Catalogue): void {
  if (!etatNonCumulable(existing.id, cat)) { existing.value += value; return; }
  if (existing.derivedFrom) existing.derivedFrom = { ...existing.derivedFrom, stacks: 0 };
}

/** La Difficulté du Test qui retire l'État `id` quand sa pose n'en dicte aucune : le défaut de son Test
 *  `argDifficulty` (`etats.json`). LDB 16 l.70 ; LDB 85 l.425 */
function difficulteParDefaut(id: string, cat: Catalogue): Difficulty | undefined {
  let defaut: Difficulty | undefined;
  for (const e of entreeDe('etats', id, cat)?.effects ?? []) {
    // lecture déclarée : la Difficulté authorée est le défaut de l'argument d'instance (`argDifficulty`)
    walkFlow(e.flow, (n) => { if (!defaut && n.kind === 'test' && n.test.argDifficulty) defaut = n.test.difficulty; });
  }
  return defaut;
}

/** La Difficulté que les poses de l'État `inst` dictent aux Tests qui l'éliminent : la plus dure de ses pions, un pion
 *  sans Difficulté valant le défaut du Test (`difficulteParDefaut`) ; `undefined` quand ce défaut l'emporte. LDB 16 l.70 ; #3060 */
export function difficulteDeLEtat(inst: ConditionInstance, cat: Catalogue): Difficulty | undefined {
  const dictees = (inst.pionsLies ?? []).flatMap((p) => (p.difficulty ? [p.difficulty] : []));
  if (!dictees.length) return undefined;
  const defaut = dictees.length < inst.value ? difficulteParDefaut(inst.id, cat) : undefined;
  const rang = (d: Difficulty | undefined) => (d ? DIFFICULTY_LADDER.indexOf(d) : -1);
  const pire = dictees.reduce((a, b) => (rang(b) > rang(a) ? b : a));
  return rang(pire) > rang(defaut) ? pire : undefined;
}

/** Ce qu'une pose d'État dit de ses pions, au-delà de leur nombre. */
export type PoseDEtat = Pick<ConditionInstance, 'derivedFrom'> & Omit<Entrave, 'sourceId'> & Pick<PionLie, 'armeQuiEntrave' | 'difficulty' | 'blesse' | 'emplacement' | 'parole'> & ConditionLocks & {
  critiqueId?: string;
  regenerable?: string;
  pionDistinct?: true;
  deverrouillerSeulement?: true;
  enRencontre?: boolean;
  /** Origine de la pose, distincte de l'identité de son auteur. CRB 038 l.92 */
  causeDInconscience?: ActiveEffect['origineDuCoup'] | 'sort' | 'hemorragie';
  /** L'objet, la règle, le sort ou la Prière qui pose, avec son `lancer`, ou l'objet de l'État qui pose (`poserLEtat`, de la `source` du fait).
   *  CRB 040 l.5-7 ; CRB 042 l.135 ; EDOC 104 l.52 ; LSS 38 l.15 ; LDB 46 l.163 */
  source?: EffectSource;
  /** Un Sort, un objet magique ou une créature magique pose (`sourceMagique`, `engine/ops/passifs.ts`). VDM 83 l.155 ; LDB 85 l.134 */
  magique?: true;
  /** La pose est la fatigue de la Surcharge elle-même (`applyTravelFatigue`). LDB 61 l.33 */
  deLaSurcharge?: true;
};
