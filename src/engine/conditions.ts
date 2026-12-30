/**
 * États (conditions) — Livre de base, chapitre « États ».
 * Gestion minimale pour le combat tactique : ajout, empilement, retrait.
 */
import { solderLesCritiques } from './suiviDesCritiques';
import {
  elanDe,
  perdreLElan,
  regleDElanJoue,
} from './elan';
import {
  degatsDeLEtatIgnores,
  traitCapability,
} from './traits/dispatch';
import { etatEcarteParLArmure } from './typesDeDegats';
import { manqueDAir, suffocationTick } from './suffocation';
import { plaiesOuvertesActives } from './plaiesOuvertes';
import { regimeDesBlessures } from './regimeDesBlessures';
import { constaterDeces } from './fortune';
import type { IconId } from '../data/schemas/icons';
import type { FabriqueDId } from './fabriqueDId';
import {
  Combatant,
  ActiveEffect,
  type LigneDeDR,
  type IssueImposee,
  type LigneDeSource,
  type CharKey,
  ConditionInstance,
  effectRef,
  sommeDesModificateursDR,
  type ModLine,
  type ModificateursDuTest,
  verser,
  type ConditionLocks,
  type Difficulty,
  type Main,
  type ConditionId,
  type RaisonDuRetrait,
  modificateurDeDifficulte,
  type ReverseQuery,
  type ContexteDeTest,
  type CauseDuDeces,
  type EffectSource,
  type Entrave,
  type Weapon,
} from './types';
import {
  evalCondition,
  flowLitLaCondition,
  reecrireLesOps,
  walkFlow,
  flowPorteUneOp,
  type ActiviteDuTest,
  type ConditionCtx,
} from './flowCore';
import type { Status } from './money';
import { conditionLockCtx } from './actorView';
import { tickPenitence, tickRound, tickTurn, type Duration } from './duration';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  collectionDuCatalogue,
  depenseOfferteDe,
  entreeDe,
  entreeOfferteDe,
  regle,
  type Catalogue,
  type EntreeDuDataset,
  coeurDeLaPartie,
} from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import { cibleEnVue, libelleDeLaCible, refLabel as libelleDeRef } from '../data/schemas/catalogue/libelles';
import type { MenaceId } from './menace';
import { dataLabel } from '../data/schemas/dataLabel';
import type { NomDeDonnee } from '../i18n/playerText';
import type { EnvironnementDeScene, GatingDeStatut, PorteeDAssaut } from '../data/schemas/grammaire/valeurs/enums';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { t } from '../i18n';
import { type Applique, type DureeDuFait, type FaitDAvantage, type FaitDEtat, type MitigationDesBlessures, entreeDeFait, sourceDuLot } from './faits';
import { campOf, estUnHeros } from './relations';
import { groupAdvantage } from './advantagePool';
import { bonus, effectiveChar, effectPool, poolDeNonCumul, retenirParPool, blessuresDeFeu, blessuresReconciliees } from './characteristics';
import { estDeFeu, typesDeLArme } from './typesDeDegats';
import { DE_CENT, DE_DIX, type DiceSpec } from './dice';
import { trouveDans } from './milieux';
import {
  annulateurDeSequelles,
  causeDure,
  passiveMods,
  passifsSubis,
  passiveGlobalTestParts,
  montantDuTestMod,
  leverLesSequellesPassageres,
  opsDuPorteur,
  passifsAvecLesTraits,
  settleHealedCriticals,
} from './trauma';
import { incomingDamageNullified } from './mitigation';
import {
  effetsAgissants,
  malusTu,
  memeSource,
  passifsPosesSur,
  passifsRecus,
  quiSEcoule,
  suiviDeLaSuspension,
  suspendLeTemps,
  tempsSuspendu,
} from './suspension';
import { easeDifficulty } from './tests';
import { POLITIQUES_DU_COEUR } from './politiqueDuCoeur';
import { apercoit } from './perception';
import { eviterLePremier, eviteToujours } from './premierEvite';
import { featuresOf } from './combatFeatures/talents';
import type { GameOp, OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx, PairedSense } from './ops/contexte';
import { type PerSL, type ResolveWindow, resolveWindowDuration } from './ops/formules';
import type { PassiveMod } from './ops/passifs';
import { applyOps } from './ops';
import { slBonus } from './formule';
import type { CodexTarget } from './ruleRefs';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import { issueDeMarge } from './issueDeTest';
import type { ETATS_A_AUTEUR } from './etatsAAuteur.generated';
import { getTestPolicy } from './testPolicy';
import { ETATS_HORS_DE_COMBAT } from './etatsHorsDeCombat';
import { encumbrancePenalties, palierAtteint } from './encumbrance';
import {
  isDoubleRoll,
  DIFFICULTY_LADDER,
  type Cible,
  type JetDeTest,
  cibleDuTest,
  contexteTenu,
} from './tests';
import {
  contexteDesEtats,
  contexteDuTesteur,
  effectiveSkillCharKey,
  testValue,
  type SujetContextualise,
  type TestDesigne,
} from './skills';
import {
  dropExpiredGrantedPsych,
  dropExpiredGrantedTraits,
  grantPsychTrait,
  grantTrait,
  rendreLesOctrois,
  sansLeTraitPsy,
  surLesIndicesPropres,
} from './grantedTraits';
import { dropExpiredGrantedResources } from './grantedResources';
import { dropExpiredGrantedWeapons } from './conjuredWeapons';
import { dropExpiredGrantedMutations } from './corruption';
import { effetChangeLesArmes, recomputeLoadout } from './items/armesDuPorteur';
import { rapprocherDesMutations } from './items/usure';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { afflictionsDe, changerLesAfflictions, isFrenzied, isFrenzyCapable, restoreSuppressedPsych } from './psychology';
import { etatsQuiAgissent, hasActiveFlag } from './activeFlags';
import { applyActiveEffect } from './effetsActifs';
import { isFromSpell, lancerDe } from './dispel';
import { isVehicle } from './coque';
import { tableDeLaCoque } from './shipBuild';
import { groupMatch } from './groups';
 // cycle runtime (ops→conditions) : appelés au tick/à la dépense, jamais à l'init du module
import { cappedHealAmount } from './healing';
 // cycle runtime (healing→conditions) : appelé à la dépense, jamais à l'init
// cycle runtime (structures→capabilities→disease→conditions) : appelés à la lecture d'un combattant, jamais à l'init
import {
  isInanimate,
  isObjet,
} from './structures';
import { etatsSansEffetSurLAttaque, featureLevel } from './combatFeatures/dispatch';
 // cycle runtime (magic→combat→conditions) : appelé à la lecture de la Mort subite, jamais à l'init
import { aaDeathByCriticalCount, REGIMES_DE_CRITIQUE } from './critical';
 // cycle runtime (critical→combat→conditions) : appelé seulement dans inDeathCondition, jamais à l'init

/** Les ids STABLES des États que le moteur nomme, typés par l'espace `etats.json` de `IdsParEspace` : un id hors
 *  catalogue ne compile pas. `ConditionInstance.id` reste ouvert à tout État du catalogue. LDB 16 */
export const COND = {
  assourdi: 'assourdi', aTerre: 'a-terre', aveugle: 'aveugle', brise: 'brise',
  empetre: 'empetre', empoisonne: 'empoisonne', enFlammes: 'en-flammes', extenue: 'extenue',
  hemorragique: 'hemorragique', inconscient: 'inconscient', sonne: 'sonne', surpris: 'surpris',
} as const satisfies Record<string, IdsParEspace['etats.json']>;

/** Ce qui porte des États : un combattant, un navire de campagne. */
export type PorteurDEtats = Pick<Combatant, 'conditions'>;
/** Le porteur dont les portes de ce module écrivent les États. */
type Inscriptible = { conditions: ConditionInstance[] };
/** L'accès écrivable aux États de `c`, celui des seules portes de ce module (`Combatant.conditions` est en lecture
 *  seule). Patron : `elan.ts` (`Inscriptible`). #6842 */
const inscriptible = (c: PorteurDEtats): Inscriptible => c as Inscriptible;

/** Compte les pions portés pour les états canoniques que le moteur manipule directement. */
export function pionsPortes(c: Combatant, id: ConditionId): number {
  return c.conditions.find((etat) => etat.id === id)?.value ?? 0;
}

/** L'État `id` est-il connu de `cat` (`etatConnu`) ou de la bibliothèque vivante (`catalogueDuProcessus`) : compter les pions d'un
 *  État que le catalogue partiel de la partie ne compose pas ne lève pas ; un id hors des deux LÈVE. #5073 ; #1463 LD.1 */
function exigerUnEtatCompte(id: string, cat: Catalogue): void {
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

/** Marqueurs NARRATIFS hors LDB 16 (PAS des États `etats.json`, cf. `data-wellformed.test`) : Pétrifié
 *  (LDB 85), sans entrée catalogue — REGISTRE UNIQUE de l'exception (libellé, sévérité, icone) : le
 *  résolveur `etatConnu` et la référence d'État d'une op (`refDEtatSchema`, `data/schemas/grammaire/mecanique/valeursDOp.ts`) le COMPOSENT, aucun n'en garde de copie. */
export const NARRATIVE_MARKERS: readonly { id: string; label: string; gravite: number; icon: IconId }[] = [
  { id: 'petrifie', label: 'Pétrifié', gravite: 95, icon: 'etat/petrifie' },
];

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
function laPerteDElanRevientALEffet(c: Combatant, cat: Catalogue): boolean {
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
let onConditionGained: ReactionALEtat | undefined;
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
 *  LDB 46 l.144 ; LDB 85 l.310 ; CRB 070 l.65 ; CRB 115 l.23, l.74 */
let onWoundsLost: ((c: Combatant, perdues: number, types: readonly string[]) => void) | undefined;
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

/** Resserre de `force` l'étreinte de l'État `etat` de `c` : la Force qu'il faut vaincre pour s'en libérer. AA 10 l.398 */
export function resserrerLEtreinte(c: Combatant, etat: string, force: number): void {
  for (const pion of inscriptible(c).conditions.find((x) => x.id === etat)?.pionsLies ?? [])
    if (pion.entrave) pion.entrave = { ...pion.entrave, escapeStrength: (pion.entrave.escapeStrength ?? 0) + force };
}

/** Le cavalier `c`, que l'État `etat` retient, s'est accroché à sa monture. AA 09 l.134 */
export function tenirEnSelle(c: Combatant, etat: string): void {
  for (const e of inscriptible(c).conditions) if (e.id === etat) e.tenuEnSelle = true;
}

/** Pions retirés par un Test réussi au DR `dr`, `aLaReussite` plus l'échelle `parDR` (`slBonus`), bornés aux `stacks` présents ;
 *  aucun sur un échec. LDB 16 l.66, l.76, l.84, l.107, l.127 ; CRB 042 l.43 ; MDG 13 l.674 */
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
function empileSurPionExistant(existing: ConditionInstance, value: number, cat: Catalogue): void {
  if (!etatNonCumulable(existing.id, cat)) { existing.value += value; return; }
  if (existing.derivedFrom) existing.derivedFrom = { ...existing.derivedFrom, stacks: 0 };
}

/** Tous les Points de Blessure de `c` au-delà de `reste` perdus d'un coup, par `auteur`, et le fait de cette perte dans `log`. LDB 16 l.113 ;
 *  LDB 18 l.44, l.46 ; LRCC 23 l.301 */
export function viderLesBlessures(c: Combatant, auteur: string | null, log: EntreeDuJournal[], cat: Catalogue, source?: EffectSource, reste = 0): void {
  const perdues = Math.max(0, c.wounds.current - reste);
  basculerHorsDeCombat(c, auteur, () => { c.wounds.current -= perdues; }, cat, { source });
  if (perdues > 0) log.push(entreeDeFait(c, { genre: 'blessures', cible: c.id, camp: campOf(c), valeur: -perdues }));
}

/** Mort subite au dépassement (LDB 18 l.44 et l.46) ou dès zéro (CRB 038 l.96-98). */
export function appliquerMortSubite(target: Combatant, auteur: string | null, log: EntreeDuJournal[], cat: Catalogue = catalogueDuProcessus(), source?: EffectSource): void {
  if (target.dead || target.outOfRencontre) return;
  viderLesBlessures(target, auteur, log, cat, source);
  if (regimeDesBlessures(cat).regime === 'crb' && regle('combat-mort-subite-deces', cat) && !hasActiveFlag(target, 'mortSuspendue')) {
    constaterDeces(target, auteur === null ? { genre: 'effet', ...(source && { source }) } : { genre: 'coup', assaillantId: auteur, ...(source && { source }) }, auteur, log, cat);
    return;
  }
  log.push(...poserInconscientSiAbsent(target, auteur, cat));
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

export type PoseDEtat = Pick<ConditionInstance, 'derivedFrom'> & Omit<Entrave, 'sourceId'> & Pick<PionLie, 'armeQuiEntrave' | 'difficulty' | 'blesse' | 'emplacement'> & ConditionLocks & {
  critiqueId?: string;
  regenerable?: string;
  pionDistinct?: true;
  deverrouillerSeulement?: true;
  enRencontre?: boolean;
  /** Origine de la pose, distincte de l'identité de son auteur. CRB 038 l.92 */
  causeDInconscience?: ActiveEffect['origineDuCoup'] | 'sort' | 'hemorragie';
  /** L'objet, la règle, le sort ou la Prière qui pose, avec son `lancer`, ou l'objet de l'État qui pose (`poserLEtat`, de la `source` du fait).
   *  CRB 040 l.5-7 ; CRB 042 l.135 ; EDOC 13 l.443 ; LSS 38 l.15 ; LDB 46 l.160 */
  source?: EffectSource;
  /** Un Sort, un objet magique ou une créature magique pose (`sourceMagique`, `engine/ops/passifs.ts`). VDM 13 l.514 ; LDB 85 l.134 */
  magique?: true;
  /** La pose est la fatigue de la Surcharge elle-même (`applyTravelFatigue`). LDB 61 l.33 */
  deLaSurcharge?: true;
};
/** La durée d'une pose, que son fait porte. */
export type DureeDeLaPose = { roundsLeft: number } | { depuis: number; minutes: number } | { finDeRencontre: true };
/** Ce que dit une pose au-delà de son État et de son compte. */
export type ModalitesDePose = { pose?: Omit<PoseDEtat, 'derivedFrom' | 'source'>; duree?: DureeDeLaPose; source?: SourceDuFait; malgreLImmunite?: true };

/** La durée `d` d'une pose, à l'échéance que porte l'instance (`untilTime`). */
const dureeDeLInstance = (d: DureeDeLaPose | undefined) => (d && 'depuis' in d ? { untilTime: d.depuis + d.minutes } : d);
/** La durée `d` d'une pose, telle que son fait la dit. */
const dureeDuFait = (d: DureeDeLaPose): DureeDuFait =>
  ('roundsLeft' in d ? { rounds: d.roundsLeft } : 'minutes' in d ? { minutes: d.minutes } : { rencontre: true });

/** Les États dont la pose, ou les ops qu'ils jouent sur leur porteur, peuvent le mettre hors de combat, dérivés de
 *  `etats.json` (`scripts/gen-etats-a-auteur.mjs`) : leur pose nomme son auteur (`poserLEtat`). #5347 */
export type EtatAAuteur = (typeof ETATS_A_AUTEUR)[number];
/** Un id d'État dont la pose se passe d'auteur : un littéral connu hors `ETATS_A_AUTEUR`. Un id lu d'une donnée
 *  (`string`) peut en être un : sa pose nomme son auteur. */
export type EtatSansAuteur<N extends string> = string extends N ? never : N extends EtatAAuteur ? never : N;

/** La pose d'un État par `auteur` : la source de l'État (la dernière pose qui en nomme une la porte), et l'auteur de la
 *  bascule hors de combat qu'elle cause (`basculerHorsDeCombat`) ; ses conséquences vont dans `suites`. Rend le fait de
 *  l'élan que la pose fait perdre, `null` sans perte. #5347 ; LDB 16 l.7 ; CRB 042 l.55 */
function poserEtat(
  c: Combatant, id: string, value: number, auteur: string | null, pose: PoseDEtat, duree: DureeDeLaPose | undefined, cat: Catalogue, suites: Applique,
): FaitDAvantage | null {
  return basculerHorsDeCombat(c, auteur, () => poserEtatSansBascule(c, id, value, auteur, pose, duree, cat, suites), cat);
}

/** La pose d'un État et ce qu'elle fait à l'élan : sa perte à toute pose (`etat`), ou au seul pion gagné d'une Condition
 *  (`conditionGagnee`, mesuré par `faitsDesPoses`) ; la réaction `onConditionGained` suit la même règle, une par pose.
 *  Un État hors de l'édition de la partie ne se pose pas (`entreeOfferteDe`). CRB 116 l.3-35 ; #1816 ; LDB 16 l.7 */
function poserEtatSansBascule(
  c: Combatant, id: string, value: number, sourceId: string | null, pose: PoseDEtat, duree: DureeDeLaPose | undefined, cat: Catalogue, suites: Applique,
): FaitDAvantage | null {
  etatExige(id, cat);
  if (entreeDe('etats', id, cat) && !entreeOfferteDe('etats', id, cat)) return null;
  const gagnes = pionsDuGain(c, id, value, pose, cat);
  if (gagnes <= 0) return null;
  const pions = gagnes + pionsDeLaSurcharge(c, id, pose, cat);
  const elanAvant = elanDe(c) !== 0 && !groupAdvantage(cat);
  const aLaPose = regleDElanJoue('etat', cat);
  const perteALaPose = elanAvant && aLaPose && !laPerteDElanRevientALEffet(c, cat) ? perdreLElan(c, 'tout', 'etat', cat, sourceId) : null; // LDB 16 l.7
  const gagne = faitsDesPoses(c, [id], () => poserLesPions(c, id, pions, sourceId, pose, duree, cat, suites)).length > 0;
  const faits: FaitsDeLaPose = {
    elanEnJeu: elanAvant && (aLaPose || (gagne && entreeDe('etats', id, cat)?.condition === true && regleDElanJoue('conditionGagnee', cat))),
    ...(pose.source && { source: pose.source }),
  };
  const perteAuGain = faits.elanEnJeu && !aLaPose && !laPerteDElanRevientALEffet(c, cat) ? perdreLElan(c, 'tout', 'conditionGagnee', cat, sourceId) : null; // CRB 042 l.7
  // EDOC 08 l.176
  if (gagne && id === COND.extenue && c.etapeDeRepos && c.etapeDeRepos.au === undefined) delete c.etapeDeRepos;
  if (aLaPose || gagne) onConditionGained?.(c, id, faits);
  return perteALaPose ?? perteAuGain;
}

/** Les `value` pions de l'État `id` que gagne `c`, un de moins à chaque gain qu'une de ses capacités réduit (`gainReduit`),
 *  sinon au premier d'une période (`premierEvite`), puis multipliés (`gainMultiplie`) ; aucun d'un État
 *  qu'il évite toujours. CRB 021 l.332, l.624 ; ADE II 04 l.485, l.503 ; DPG 34 l.201 ; RM 48 l.380 */
function pionsDuGain(c: Combatant, id: string, value: number, pose: PoseDEtat, cat: Catalogue): number {
  if (value <= 0) return value;
  if (eviteToujours(c, { quoi: 'etat', id }, cat)) return 0;
  if (pose.derivedFrom) return value;
  const reduit = featuresOf(c, cat).some(({ def }) => def.gainReduit?.etats.some((r) => r === id)) || eviterLePremier(c, { quoi: 'etat', id }, cat);
  const facteur = opsDuPorteur(c, 'gainMultiplie', cat).reduce((n, o) => (o.etat?.id === id ? n * o.facteur : n), 1);
  return (reduit ? value - 1 : value) * facteur;
}

/** Les pions d'Exténué que gagne de plus `c` Surchargé, au palier atteint (`extenueSupplementaire`), hors fatigue de la
 *  Surcharge et pions dérivés. LDB 61 l.33 ; LDB 51 l.195 */
function pionsDeLaSurcharge(c: Combatant, id: string, pose: PoseDEtat, cat: Catalogue): number {
  if (id !== COND.extenue || pose.derivedFrom || pose.deLaSurcharge || palierAtteint(c, cat) === 0) return 0;
  return encumbrancePenalties(c, cat).extenueSupplementaire;
}

/** L'État `portant` compte-t-il ses Rounds (`roundsDepuisLaPose`) depuis la pose de l'État `id` : la porte d'un de ses
 *  effets périodiques l'exige. LDB 16 l.74 ; CRB 042 l.103 */
const compteDepuis = (portant: string, id: string, cat: Catalogue): boolean =>
  !!entreeDe('etats', portant, cat)?.effects?.some(({ tousLes, flow }) => {
    if (tousLes == null || flow.kind !== 'test') return false;
    const porte = flow.test.when; // lecture déclarée : la porte AUTHORÉE nomme l'État dont la pose ouvre le compte, aucun Test ne se décide ici
    return !!porte && (porte.kind === 'all' ? porte.of : [porte]).some((c) => c.kind === 'compare' && 'etat' in c.subject && c.subject.etat === id);
  });

/** L'échéance que la durée `d` donne à chacun des pions qu'elle pose, `undefined` sans Rounds ni horloge. LDB 18 l.74 ; CRB 038 l.117 */
const echeanceDuPion = (d: DureeDeLaPose | undefined): Pick<PionLie, 'jusquA' | 'roundsLeft'> | undefined =>
  (!d || 'finDeRencontre' in d ? undefined : 'depuis' in d ? { jusquA: d.depuis + d.minutes } : { roundsLeft: d.roundsLeft });

/** Le verrou que `pose` met sur chacun de ses pions, `undefined` sans verrou. CRB 038 l.114, l.170, l.172 */
const verrouDuPion = ({ lockedUntil, unlockBy, deverrouillerSeulement }: PoseDEtat): Pick<PionLie, 'lockedUntil' | 'unlockBy' | 'deverrouillerSeulement'> | undefined =>
  (lockedUntil || unlockBy ? { ...(lockedUntil && { lockedUntil }), ...(unlockBy && { unlockBy, ...(deverrouillerSeulement && { deverrouillerSeulement }) }) } : undefined);

/** L'instance `inst`, reposée pour `duree`, dure la plus longue des deux : sans durée, puis l'horloge, puis la rencontre, puis les Rounds.
 *  LDB 16 l.115 */
function garderLaPlusLongue(inst: ConditionInstance, duree: ReturnType<typeof dureeDeLInstance>): void {
  const { roundsLeft, untilTime, finDeRencontre } = inst;
  if (roundsLeft == null && untilTime == null && !finDeRencontre) return;
  delete inst.roundsLeft;
  delete inst.untilTime;
  delete inst.finDeRencontre;
  if (!duree) return;
  const horloges = [untilTime, 'untilTime' in duree ? duree.untilTime : undefined].filter((x) => x != null);
  const rounds = [roundsLeft, 'roundsLeft' in duree ? duree.roundsLeft : undefined].filter((x) => x != null);
  if (horloges.length) inst.untilTime = Math.max(...horloges);
  else if (finDeRencontre || 'finDeRencontre' in duree) inst.finDeRencontre = true;
  else inst.roundsLeft = Math.max(...rounds);
}

/** L'entrave que la pose de `sourceId` donne à ses pions, `undefined` si elle n'oppose rien. LDB 16 l.66 */
function entraveDeLaPose({ escapeStrength, escapeThreshold, entangleOnFail, struggleDamage }: PoseDEtat, sourceId: string | null): Entrave | undefined {
  const entrave: Entrave = {
    ...(sourceId != null && { sourceId }), ...(escapeStrength != null && { escapeStrength }), ...(escapeThreshold != null && { escapeThreshold }),
    ...(entangleOnFail && { entangleOnFail }), ...(struggleDamage != null && { struggleDamage }),
  };
  return Object.keys(entrave).length ? entrave : undefined;
}

/** Les pions que pose `poserEtatSansBascule`, et leurs suites immédiates, versées à `suites`. */
function poserLesPions(
  c: Combatant, id: string, value: number, sourceId: string | null, pose: PoseDEtat, dureeDeLaPose: DureeDeLaPose | undefined, cat: Catalogue, suites: Applique,
): void {
  const { armeQuiEntrave, difficulty: difficulte, derivedFrom, source, blesse, magique, emplacement, regenerable } = pose;
  const etats = inscriptible(c).conditions;
  const existing = etats.find((x) => x.id === id);
  // CRB 038 l.111+114+117+155 ; LDB 18 l.74
  const parPion = !etatNonCumulable(id, cat) && !derivedFrom;
  const echeance = parPion ? echeanceDuPion(dureeDeLaPose) : undefined;
  const verrou = parPion && (pose.pionDistinct || echeance) ? verrouDuPion(pose) : undefined;
  const { lockedUntil, unlockBy } = verrou ? {} : pose;
  const duree = echeance ? undefined : dureeDeLInstance(dureeDeLaPose);
  const partage = !!existing && natifs(existing) > 0;
  const parEntrave = parPion && entreeDe('etats', id, cat)?.recover?.opposedBy === 'source';
  const entrave = parEntrave ? entraveDeLaPose(pose, sourceId) : undefined;
  const auteur = parEntrave ? null : sourceId;
  if (existing) {
    if (existing.reveilALArretDuSaignement) {
      delete existing.reveilALArretDuSaignement;
      if (duree) Object.assign(existing, duree);
    }
    empileSurPionExistant(existing, value, cat);
    if (lockedUntil != null) existing.lockedUntil = lockedUntil;
    if (unlockBy != null) existing.unlockBy = unlockBy;
    if (derivedFrom) existing.derivedFrom = derivedFrom;
    if (auteur != null) existing.sourceId = auteur;
    if (!echeance) garderLaPlusLongue(existing, duree);
  } else {
    etats.push({
      id, value: etatNonCumulable(id, cat) ? Math.min(1, value) : value, ...duree,
      ...(lockedUntil != null ? { lockedUntil } : {}),
      ...(unlockBy != null ? { unlockBy } : {}),
      ...(derivedFrom ? { derivedFrom } : {}),
      ...(auteur != null ? { sourceId: auteur } : {}),
      ...(entreeDe('etats', id, cat)?.effects?.some((e) => e.trigger === 'onRoundEnd' && e.tousLes != null) ? { roundsDepuisLaPose: 0 } : {}),
      ...(!derivedFrom && opsDuPorteur(c, 'retraitDiffere', cat).some((o) => o.etat.id === id) ? { retraitDiffere: true as const } : {}),
    });
    if (id === COND.inconscient && pose.causeDInconscience && !isInanimate(c) && regimeDesBlessures(cat).regime === 'crb') {
      if (pose.causeDInconscience === 'hemorragie') etats[etats.length - 1].reveilALArretDuSaignement = true;
      amorcerLaMortParCritiques(c, cat);
    }
  }
  if (!existing) for (const x of etats) if (x.roundsDepuisLaPose && compteDepuis(x.id, id, cat)) x.roundsDepuisLaPose = 0; // LDB 16 l.74 ; CRB 042 l.103
  if (pose.critiqueId && !derivedFrom && etatNonCumulable(id, cat)) {
    const inst = existing ?? etats[etats.length - 1];
    if (!inst.critiquesLies?.includes(pose.critiqueId)) (inst.critiquesLies ??= []).push(pose.critiqueId);
  }
  if (!derivedFrom && etatNonCumulable(id, cat)) lierLePionUnique(existing ?? etats[etats.length - 1], source, partage, regenerable);
  if (parPion && (echeance || verrou || pose.critiqueId || armeQuiEntrave != null || source || magique || entrave || difficulte || blesse || emplacement || regenerable)) {
    const inst = existing ?? etats[etats.length - 1];
    const fin = natifs(inst);
    for (let rang = fin - value + 1; rang <= fin; rang++) {
      (inst.pionsLies ??= []).push({ rang, ...(pose.critiqueId && { critiqueId: pose.critiqueId }), ...verrou, ...echeance,
        ...(armeQuiEntrave != null && { armeQuiEntrave }), ...(source && { source: structuredClone(source) }), ...(magique && { magique }), ...(entrave && { entrave }), ...(difficulte && { difficulty: difficulte }), ...(blesse && { blesse }), ...(emplacement && { emplacement }), ...(regenerable && { regenerable }) });
    }
  }
  if (id === COND.hemorragique || id === COND.inconscient) {
    resoudreHemorragieImmediate(c, suites, cat);
  }
}

// CRB 042 l.55+135
function saignementRetientLeReveil(c: Combatant, cat: Catalogue): boolean {
  return pionsPortes(c, COND.hemorragique) > 0 && regimeDesBlessures(cat).regime === 'crb';
}

/** Consomme la durée du sommeil sans annoncer un réveil empêché. CRB 042 l.55+135 */
export function differerReveilDuDormeur(c: Combatant, echu: (x: ConditionInstance) => boolean, cat: Catalogue): boolean {
  const inc = inscriptible(c).conditions?.find((x) => x.id === COND.inconscient);
  if (!inc || !echu(inc) || !saignementRetientLeReveil(c, cat)) return false;
  delete inc.roundsLeft;
  delete inc.untilTime;
  inc.reveilALArretDuSaignement = true;
  return true;
}

/** Un État est-il VERROUILLÉ ? Quatre formes, d'un même verdict :
 *  - le passif projeté qui le verrouille (op `etatTenace { verrou }`, LSS 38 l.15) ;
 *  - `unlockBy` (acte de soin, LDB 18) : l'acte NOMMÉ le lève, via `releaseConditionLocks` ;
 *  - `lockedUntil` de l'INSTANCE (LDB 18) : prédicat posé par le Critique qui a posé l'État ;
 *  - `lockedUntil` du TYPE (`etats.json`) : prédicat vrai de TOUTE instance de cet État, quelle que soit
 *    son origine — À Terre à 0 Blessure, LDB 18 l.15.
 *  Le prédicat s'évalue contre la vue du porteur (`conditionLockCtx`) ; les sujets hors de cette vue sont
 *  refusés AU PARSE. Tant qu'un verrou tient, le retrait natif (`retirerLEtat`) est inerte sur cet État. */
export function isConditionLocked(inst: ConditionInstance, c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return raisonVerrouEtat(inst, c, cat) !== undefined;
}

/** POURQUOI cet État ne se lève pas maintenant — la raison DU VERROU QUI TIENT, `undefined` si aucun.
 *  Les formes sont évaluées séparément, chacune avec SA raison : l'acte de soin attendu
 *  (`unlockBy`), le passif projeté qui le verrouille (op `etatTenace`, LSS 38 l.15), le prédicat posé par le Critique (`lockedUntil` d'instance), puis celui du TYPE
 *  (`EtatData.lockedUntil`, dont la raison est la donnée `lockedReason`). `isConditionLocked` lit ce
 *  même verdict : une seule évaluation, jamais deux copies du OU. */
export function raisonVerrouEtat(inst: ConditionInstance, c: Combatant, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | undefined {
  // CRB 042 l.55. L'ordre des deux poses n'importe pas et le verrou individuel reste intact.
  if (inst.id === COND.inconscient && saignementRetientLeReveil(c, cat)) return { motif: 'etatVerrouille' };
  const acte = acteQuiLeve(inst);
  if (acte != null) return { motif: inst.unlockBy == null ? 'verrouJusquALaFinDeLaRencontre' : 'verrouParActe', acte };
  const passage = passifsRecus(c).find((m) => m.op.op === 'etatTenace' && m.op.verrou && m.op.etat.id === inst.id)?.src;
  if (passage) return { motif: 'verrouDUnPassif', etat: { id: inst.id }, par: passage };
  if (effetsAgissants(c).some((e) => e.etatRetenu === inst.id)) return { motif: 'etatVerrouille' }; // ZI 13 l.971
  const type = entreeDe('etats', inst.id, cat);
  if (inst.pionsLies && natifs(inst) > 0 && nombreProtege(inst, c, cat) >= natifs(inst)) return { motif: 'etatVerrouille' };
  if (!inst.lockedUntil && !type?.lockedUntil) return undefined; // aucun prédicat : rien à projeter
  const vue = conditionLockCtx(c, cat);
  if (inst.lockedUntil && !evalCondition(inst.lockedUntil, vue, cat)) return { motif: 'etatVerrouille' };
  if (type?.lockedUntil && !evalCondition(type.lockedUntil, vue, cat)) return { motif: 'verrouDeLEtat', etat: { id: inst.id } };
  return undefined;
}

/** La raison du verrou qui tient l'État `name` de `c` (`raisonVerrouEtat`), `undefined` s'il est absent ou libre. */
export function raisonVerrouDe(c: Combatant, name: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | undefined {
  const inst = c.conditions.find((x) => x.id === name);
  return inst && raisonVerrouEtat(inst, c, cat);
}

/** Blessures que la dépense d'un point de Détermination REND en retirant cet État (`EtatData.resolveHeals`,
 *  LDB 17 l.61) — EFFECTIVES : même plafond que le soin lui-même (`cappedHealAmount`, LDB 62 l.250). */
export function soinDeDetermination(c: Combatant, conditionId: string, cat: Catalogue): number {
  exigerUnEtatCompte(conditionId, cat);
  return cappedHealAmount(c, entreeDe('etats', conditionId, cat)?.resolveHeals ?? 0, cat);
}

/** L'acte de soin qui lève `inst` : son verrou d'acte, ou l'Aide médicale qui finit un État de rencontre. LDB 18 l.53 */
const acteQuiLeve = (inst: ConditionInstance): import('./types').ConditionUnlock | undefined =>
  inst.unlockBy ?? (inst.finDeRencontre ? 'medicalAid' : undefined);

/** Un acte `act` LÈVE-t-il un verrou d'État `unlockBy` (LDB 18) ? Le soin magique compte AUSSI comme Aide
 *  Médicale (LDB 18 l.311) → `magic` lève `medicalAid` ET `magic` ; sinon l'acte ne lève que son homonyme
 *  (Aide Médicale ne lève pas un verrou de Chirurgie ; la Chirurgie ne lève pas un verrou magique). */
function actLifts(unlockBy: import('./types').ConditionUnlock, act: import('./types').ConditionUnlock): boolean {
  return unlockBy === act || (act === 'magic' && unlockBy === 'medicalAid');
}

/** `c` porte-t-il un État dont l'acte `act` lève le verrou (`releaseConditionLocks` en retirerait un) ? */
export function aUnVerrouLevePar(c: Combatant, act: import('./types').ConditionUnlock): boolean {
  return [...c.conditions, ...etatsMisDeCote(c)].some((inst) => { const acte = acteQuiLeve(inst); return (acte != null && actLifts(acte, act)) || inst.pionsLies?.some((p) => p.unlockBy && actLifts(p.unlockBy, act)); });
}

/** Les instances d'État que les effets actifs de `c` ont mises de côté (`ActiveEffect.etatMisDeCote`). CRB 042 l.137 */
const etatsMisDeCote = (c: Combatant): ConditionInstance[] => (c.activeEffects ?? []).flatMap((e) => (e.etatMisDeCote ? [e.etatMisDeCote] : []));

/** Applique un acte de soin `act` : RETIRE tout État dont le verrou `unlockBy` est levé par cet acte (LDB 18 :
 *  « ne peut être retiré QUE par [acte] » ⇒ l'acte est ce qui le soigne), et lève le même verrou d'une instance mise de
 *  côté (`etatsMisDeCote`). SOURCE UNIQUE appelée à chaque point de soin (`receiveMedicalAid`/soin magique →
 *  medicalAid/magic ; fin de Chirurgie → surgery). Pur ; renvoie le journal. CRB 042 l.137 */
export function releaseConditionLocks(
  c: Combatant, act: import('./types').ConditionUnlock, cat: Catalogue = catalogueDuProcessus(), critiqueId?: string | null,
): Applique {
  const sortie: Applique = [];
  // Sans plaie sélectionnée, une seule chirurgie vise le premier critique encore verrouillé.
  const choisi = critiqueId !== undefined ? critiqueId : (act === 'surgery'
    ? c.conditions.flatMap((inst) => inst.pionsLies ?? []).find((p) => p.unlockBy === act && p.critiqueId)?.critiqueId : undefined);
  for (const inst of [...inscriptible(c).conditions]) {
    // « cannot be removed until » débloque (l.114), « only ... through » retire le seul pion visé (l.170+172).
    const vises = inst.pionsLies?.filter((p) => p.unlockBy && actLifts(p.unlockBy, act) && (choisi === undefined || p.critiqueId === choisi));
    if (vises?.length) {
      const retraits = new Set(vises.filter((p) => !p.deverrouillerSeulement));
      for (const p of vises) delete p.unlockBy;
      sortie.push(entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: inst.id, valeur: retraits.size ? -retraits.size : 0, verrouLeve: true }));
      if (retraits.size) retirerPionsCibles(c, inst, (p) => retraits.has(p), sortie, cat);
    }
    const acte = acteQuiLeve(inst);
    if (acte == null || !actLifts(acte, act)) continue;
    delete inst.unlockBy; // le verrou tombe → le retrait n'est plus inerte
    delete inst.finDeRencontre;
    const avant = inst.value;
    const consequences: Applique = [];
    retireEtat(c, inst.id, avant, 'natifs', consequences, cat); // LDB 18 l.53, l.308-311
    const apres = c.conditions.find((x) => x.id === inst.id)?.value ?? 0;
    sortie.push(entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: inst.id, valeur: apres - avant, verrouLeve: true }));
    sortie.push(...consequences);
  }
  for (const inst of etatsMisDeCote(c)) {
    for (const p of inst.pionsLies ?? []) if (p.unlockBy && actLifts(p.unlockBy, act) && (choisi === undefined || p.critiqueId === choisi)) delete p.unlockBy;
    const acte = acteQuiLeve(inst);
    if (acte == null || !actLifts(acte, act)) continue;
    delete inst.unlockBy;
    delete inst.finDeRencontre;
  }
  return sortie;
}

/** Le porteur a-t-il un État dont le retrait est VERROUILLÉ par la Chirurgie (LDB 18 : Hémorragie interne) ?
 *  Rend la Chirurgie proposable/soignante à l'Infirmerie même sans Blessure Critique chirurgicale porteuse. */
export function hasSurgeryLockedCondition(c: Combatant): boolean {
  return (c.conditions ?? []).some((x) => x.unlockBy === 'surgery' || x.pionsLies?.some((p) => p.unlockBy === 'surgery'));
}

/**
 * RETRAIT d'État — `porSaSource` réservé à la réconciliation des États DÉRIVÉS : elle EST la source du
 * pion marqué, elle seule peut donc l'emporter. Tout autre retrait (sommeil, soin, Détermination,
 * dissipation) s'arrête à la part NATIVE du pion : un État qu'un fait passif toujours vivant porte ne
 * se retire pas à la main (`LDB 20 l.188` ; le fait le reposerait de toute façon à la réconciliation).
 * Le VERROU (LDB 18) ne protège que des retraits NATIFS : un pion part avec sa source, verrouillé ou
 * non (#1695) — sinon il survivrait au fait qui le porte.
 *
 * Pions de l'État `name` qu'un retrait peut ôter à `c` : aucun si l'État est absent ou verrouillé (LDB 18),
 * hors pions qu'un canal passif porte ; tous par sa source (`parSaSource`) ; au repos (`parLeRepos`), sans ceux qui portent
 * leur propre échéance, et aucun d'un État qu'un passif projeté rend tenace (op `etatTenace`), sauf `eprouve`, son
 * Test réussi. LSS 36 l.9 ; MDG 11 l.205
 */
export function pionsRetirables(c: Combatant, name: string, parSaSource = false, cat: Catalogue = catalogueDuProcessus(), parLeRepos = false, eprouve = false): number {
  etatExige(name, cat);
  const existing = c.conditions.find((x) => x.id === name);
  if (!existing || (!parSaSource && isConditionLocked(existing, c, cat))) return 0;
  if (parLeRepos && passifsPosesSur(c).some((op) => op.op === 'etatTenace' && op.etat.id === name && !(eprouve && op.test))) return 0;
  return parSaSource ? existing.value : Math.max(0, natifs(existing) - nombreProtege(existing, c, cat, parLeRepos));
}

type PionLie = NonNullable<ConditionInstance['pionsLies']>[number];
const natifs = (inst: ConditionInstance) => inst.value - (inst.derivedFrom?.stacks ?? 0);
/** Le pion `p` a-t-il sa propre suite (échéance, verrou, main, arme, Critique), au-delà de sa seule provenance ? */
const aSaSuite = ({ rang: _rang, source: _source, magique: _magique, blesse: _blesse, regenerable: _regenerable, ...suite }: PionLie): boolean => Object.keys(suite).length > 0;

/** Les exceptions que chaque Trait oppose aux Dégâts d'un État (`etatSansDegats`), par id de Trait. VDM 13 l.510 */
const exceptionsDesTraits = memoParIdentite((cat: Catalogue) => {
  const parTrait = new Map<string, NonNullable<NonNullable<EntreeDuDataset<'traits'>['capabilities']>['etatSansDegats']>>();
  for (const { id, capabilities } of collectionDuCatalogue('traits', cat)) if (capabilities?.etatSansDegats) parTrait.set(id, capabilities.etatSansDegats);
  return parTrait;
});

/** L'exception par laquelle les Dégâts de l'État `id` ne blessent pas `c` : celle d'un de ses Traits dont il a le Talent. VDM 13 l.510 */
export const exceptionDeLEtat = (c: Combatant, id: string, cat: Catalogue) => (c.traits ?? [])
  .flatMap((x) => exceptionsDesTraits(cat).get(x.id) ?? [])
  .find((x) => x.etat.id === id && effectiveTalents(c, cat).some((y) => y.talentId === x.talent.id));

/** Les pions de l'État `id` de `c` qui lui infligent leurs Dégâts : aucun sous l'Immunité à leur Type
 *  (`degatsDeLEtatIgnores`) ; les seuls marqués `blesse` sous une exception (`exceptionDeLEtat`), les seuls `magique` quand
 *  il ne subit que les attaques magiques ; sinon tous. Lu par le déclenchement des effets d'État, l'op `wounds` d'un État,
 *  l'entretien hors combat et l'IA. LDB 85 l.134, l.174 ; VDM 13 l.510 */
export function pionsQuiBlessent(c: Combatant, id: string, cat: Catalogue): number {
  const inst = c.conditions?.find((x) => x.id === id);
  if (!inst || degatsDeLEtatIgnores(c.traits, id, cat)) return 0;
  const epargne = !!exceptionDeLEtat(c, id, cat);
  const type = entreeDe('etats', id, cat)?.typeDeDegats?.id;
  const [nullifie, nullifieLaMagie] = [false, true].map((magique) => incomingDamageNullified(c, { types: type ? [type] : [], magique, provenance: 'autre' }, cat));
  if (nullifie && nullifieLaMagie) return 0;
  return epargne || nullifie ? inst.pionsLies?.filter((p) => (!epargne || p.blesse) && (!nullifie || p.magique)).length ?? 0 : inst.value ?? 1;
}

/** Deux provenances sont-elles la même, préparation et lanceur compris ? MSRC 04 l.77-93 ; EDOC 13 l.443 */
const memeProvenance = (a: EffectSource | undefined, b: EffectSource | undefined): boolean =>
  !!a && !!b && a.kind === b.kind && a.id === b.id && a.preparation === b.preparation && a.lancer?.parId === b.lancer?.parId;

/** `c` porte-t-il un pion de l'État `id` venu de `source` ? CRB 071 l.77 */
export const porteUnPionDe = (c: Combatant, id: string, source: EffectSource | undefined): boolean =>
  !!c.conditions.find((x) => x.id === id)?.pionsLies?.some((p) => memeProvenance(p.source, source));

/** L'objet à qui sont dus tous les pions de l'État `id` de `c`, sous une même préparation, `undefined` si l'un d'eux a une
 *  autre cause. CRB 042 l.119+135 */
function objetDeLEtat(c: Combatant, id: string): EffectSource | undefined {
  const inst = c.conditions.find((x) => x.id === id);
  if (!inst) return undefined;
  const causes = Array.from({ length: natifs(inst) }, (_, k) => inst.pionsLies?.find((p) => p.rang === k + 1 && p.source));
  const refs = [...causes.map((p) => (p ? effectRef(p) : undefined)), ...(inst.derivedFrom?.stacks ? [inst.derivedFrom.src] : [])];
  const [premiere] = refs;
  const preparation = causes[0]?.source?.preparation;
  return premiere?.category === 'trappings' && refs.every((r) => memeSource(r, premiere)) && causes.every((p) => p?.source?.preparation === preparation)
    ? { kind: 'objet', id: premiere.id, ...(preparation ? { preparation } : {}) } : undefined;
}

/** La règle qui a posé seule l'État non cumulable `inst`, `undefined` s'il a une autre cause. LSS 38 l.15 */
export function regleDeLaPose(inst: ConditionInstance | undefined, cat: Catalogue): EntreeDuDataset<'regles'> | undefined {
  const source = inst?.pionsLies?.[0]?.source;
  return source?.kind === 'regle' ? entreeDe('regles', source.id, cat) : undefined;
}

/** Le lien neuf du pion unique de `inst`. */
function ajouterLePion(inst: ConditionInstance): PionLie {
  const lien: PionLie = { rang: 1 };
  (inst.pionsLies ??= []).push(lien);
  return lien;
}

/** Le pion d'un État non cumulable n'est dû à sa `source` que s'il l'a posé seul : une autre cause qui le
 *  `partage`, ou le même Sort d'un autre lanceur, le garde. LDB 16 l.115 ; CRB 040 l.7 ; LDB 46 l.119 */
function lierLePionUnique(inst: ConditionInstance, source: EffectSource | undefined, partage: boolean, regenerable?: string): void {
  const lien = inst.pionsLies?.find((p) => p.rang === 1);
  if (partage && lien?.regenerable !== regenerable) delete lien?.regenerable;
  if (!partage && source) { Object.assign(lien ?? ajouterLePion(inst), { source: structuredClone(source), ...(regenerable && { regenerable }) }); return; }
  if (!lien?.source || memeProvenance(source, lien.source)) return;
  delete lien.source;
  if (!aSaSuite(lien)) delete inst.pionsLies;
}

/** Le pion `p` résiste-t-il à un retrait ? Une échéance tient seule un pion de Blessure critique, et tout pion au repos.
 *  CRB 038 l.111-117 ; CRB 028 l.214 ; CRB 042 l.93-95 */
function protege(p: PionLie, c: Combatant, cat: Catalogue, parLeRepos: boolean): boolean {
  return (p.jusquA != null && (parLeRepos || p.critiqueId != null)) || (p.roundsLeft != null && p.critiqueId != null) || p.unlockBy != null || (!!p.lockedUntil && !evalCondition(p.lockedUntil, conditionLockCtx(c, cat), cat));
}

function nombreProtege(inst: ConditionInstance, c: Combatant, cat: Catalogue, parLeRepos = false): number {
  return inst.pionsLies?.filter((p) => protege(p, c, cat, parLeRepos)).length ?? 0;
}

/** Associe la main au dernier saignement natif. CRB 038 l.132 */
export function lierMainAuSaignement(c: Combatant, main: NonNullable<PionLie['main']>): boolean {
  const inst = inscriptible(c).conditions.find((x) => x.id === COND.hemorragique);
  if (!inst || natifs(inst) <= 0) return false;
  const rang = natifs(inst);
  const lien = inst.pionsLies?.find((p) => p.rang === rang);
  if (lien) lien.main = main;
  else (inst.pionsLies ??= []).push({ rang, main });
  return true;
}

/** Le premier pion libre part en premier. Les apports dérivés ne font pas partie des rangs.
 *  À l'échéance, seuls les pions de cette horloge disparaissent. CRB 038 l.111-117+132 */
function retirerPionsLies(c: Combatant, inst: ConditionInstance, n: number, cat: Catalogue, cible?: (p: PionLie) => boolean, portee: PorteeDuRetrait = 'natifs', verrouCompris = false): void {
  if (!inst.pionsLies?.length) return;
  const avant = inst.pionsLies;
  let retraits = 0;
  let precedent = 0;
  const restants: PionLie[] = [];
  for (const p of avant) {
    if (!cible) retraits += Math.min(n - retraits, p.rang - precedent - 1);
    precedent = p.rang;
    if (cible ? cible(p) : retraits < n && (verrouCompris || !protege(p, c, cat, auRepos(portee)))) retraits++;
    else restants.push({ ...p, rang: p.rang - retraits });
  }
  if (restants.length) inst.pionsLies = restants;
  else delete inst.pionsLies;
  if (c.handGates && avant.some((p) => p.main)) {
    c.handGates = c.handGates.filter((main) => !avant.some((p) => p.main === main) || restants.some((p) => p.main === main));
    if (!c.handGates.length) delete c.handGates;
  }
}

/** Les pions liés de l'État `id` de `c` que `vise` désigne passent aux premiers rangs natifs, d'où un retrait part. LDB 16 l.66 */
export function mettreEnTete(c: Combatant, id: ConditionId, vise: (p: PionLie) => boolean): void {
  const inst = inscriptible(c).conditions.find((x) => x.id === id);
  if (!inst?.pionsLies) return;
  const rangs = Array.from({ length: natifs(inst) }, (_, k) => inst.pionsLies?.find((p) => p.rang === k + 1));
  const [vises, autres] = [rangs.filter((p) => p && vise(p)), rangs.filter((p) => !p || !vise(p))];
  inst.pionsLies = [...vises, ...autres].flatMap((p, k) => (p ? [{ ...p, rang: k + 1 }] : []));
}

function retirerPionsCibles(c: Combatant, inst: ConditionInstance, cible: (p: PionLie) => boolean, journal: Applique, cat: Catalogue): void {
  const n = inst.pionsLies?.filter(cible).length;
  if (!n) return;
  retirerPionsLies(c, inst, n, cat, cible);
  inst.value -= n;
  if (!inst.value) purgerEtats(c, (x) => x === inst, journal, cat);
  else journal.push(...solderLesCritiques(c, cat));
}

/** Retire de `c` les pions liés que `vise` désigne dans leur État, sans toucher leurs voisins, chaque retrait dit par son fait,
 *  `tous` quand l'État sort tout entier. CRB 038 l.117+155 ; LDB 62 l.258 ; CRB 086 l.238 */
export function retirerLesPions(c: Combatant, vise: (p: PionLie, inst: ConditionInstance) => boolean, journal: Applique, cat: Catalogue): void {
  for (const inst of [...c.conditions]) {
    const vises = new Set(inst.pionsLies?.filter((p) => vise(p, inst)));
    if (!vises.size) continue;
    journal.push(entreeDeFait(c, { genre: 'etat', cible: c.id, camp: campOf(c), id: inst.id, valeur: -vises.size, ...(vises.size === inst.value ? { tous: true } : {}) }));
    retirerPionsCibles(c, inst, (p) => vises.has(p), journal, cat);
  }
}

/** Retire de `c` les pions de la Blessure critique `occurrence` qu'il régénère ; un pion partagé demeure, délié d'elle.
 *  LDB 85 l.296 ; CRB 115 l.202 */
export function retirerLesPionsRegeneres(c: Combatant, occurrence: string, journal: Applique, cat: Catalogue): void {
  for (const x of inscriptible(c).conditions) if (x.critiquesLies) x.critiquesLies = x.critiquesLies.filter((id) => id !== occurrence);
  retirerLesPions(c, (p) => p.regenerable === occurrence, journal, cat);
}

/** L'arme d'uid `uid` tient-elle un pion d'un des `combattants` ? LDB 62 l.258 ; CRB 086 l.238 */
export function armeTientUnPion(combattants: readonly Combatant[], uid: string): boolean {
  return combattants.some((c) => c.conditions.some((x) => x.pionsLies?.some((p) => p.armeQuiEntrave === uid)));
}

/** Un pion lié dont l'échéance d'horloge est atteinte à la minute `a`. */
export const pionLieEchu = (a: number) => (p: PionLie): boolean => p.jusquA != null && p.jusquA <= a;

/** Retire les pions dont l’échéance individuelle est atteinte à la minute donnée. */
export function echoirPionsLies(c: Combatant, a: number, journal: Applique, cat: Catalogue = catalogueDuProcessus()): void {
  retirerLesPions(c, pionLieEchu(a), journal, cat);
}

/** Les pions qu'un retrait peut ôter : les natifs libres (`pionsRetirables`), les mêmes sans échéance propre, ceux que le Test d'un
 *  État tenace rend au repos, les natifs
 *  verrou compris, ou tous ceux de sa source. CRB 042 l.33, l.93-95 */
type PorteeDuRetrait = 'natifs' | 'parLeRepos' | 'parLeReposEprouve' | 'verrouCompris' | 'parSaSource';

const auRepos = (portee: PorteeDuRetrait): boolean => portee === 'parLeRepos' || portee === 'parLeReposEprouve';

function retireEtat(c: Combatant, name: string, value: number, portee: PorteeDuRetrait, a: Applique, cat: Catalogue, ctx?: OpsCtx): void {
  const existing = inscriptible(c).conditions.find((x) => x.id === name);
  const libres = Math.min(value, pionsRetirables(c, name, portee === 'parSaSource', cat, auRepos(portee), portee === 'parLeReposEprouve'));
  if (!existing) return;
  const n = portee === 'verrouCompris' ? Math.min(value, natifs(existing)) : libres;
  if (n <= 0) return;
  if (portee !== 'parSaSource') retirerPionsLies(c, existing, n, cat, undefined, portee, n > libres);
  existing.value -= n;
  if (existing.value <= 0) {
    const avant = new Set(c.conditions.map((x) => x.id));
    inscriptible(c).conditions = c.conditions.filter((x) => x.id !== name);
    const sansSonEtat = (e: ActiveEffect) => e.tantQueEtat === name && !e.flowAtExpiry;
    if (c.activeEffects?.some(sansSonEtat)) c.activeEffects = c.activeEffects.filter((e) => !sansSonEtat(e)); // CRB 070 l.448
    const sansSuite = portee === 'parSaSource' && existing.derivedFrom?.sansSuite;
    sortirEtats(c, [name], avant, () => !sansSuite, a, cat, ctx);
  }
  // POINT UNIQUE de retrait d'État → une Blessure critique dont tous les États associés sont tombés
  // est GUÉRIE (LDB 18 l.304) : octroie la cicatrice post-guérison (Blessure spectaculaire / Nez cassé, l.61/72).
  a.push(...settleHealedCriticals(c, cat), ...solderLesCritiques(c, cat));
}

/** Les ops que joue la sortie de `id` sur un porteur qui portait `portes` juste avant : `EtatData.aLaSortie`, hors
 *  la pose dont l'`unlessCondition` est portée. #4993 */
function opsDeSortie(id: string, portes: ReadonlySet<string>, cat: Catalogue): GameOp[] {
  return (entreeDe('etats', id, cat)?.aLaSortie ?? []).filter((o) => !(o.op === 'condition' && o.unlessCondition && portes.has(o.unlessCondition.id)));
}

/** Aucun objet ne naît d'une sortie jouée hors de tout contexte d'op. */
const SANS_FABRIQUE: FabriqueDId = () => { throw new Error('sortie d’État : une op qui crée un objet exige le contexte de son retrait'); };

/** LA SORTIE des États `ids`, dont la dernière instance vient de quitter `c`, qui portait `portesAvant` : la
 *  conséquence que chacun déclare (`opsDeSortie`) est jouée (`applyOps`), ses faits émis dans `a`, hors la pose que `garde`
 *  refuse au porteur ; `ctx` : l'op qui retire et son heure, sans laquelle une pose reste sans échéance.
 *  LDB 16 l.58, l.78, l.109, l.119, l.129 ; AA 07 l.11 ; TT 04 l.221. */
function sortirEtats(c: Combatant, ids: readonly string[], portesAvant: ReadonlySet<string>, garde: (x: ConditionInstance) => boolean, a: Applique, cat: Catalogue, ctx?: OpsCtx): void {
  for (const id of ids) {
    // Main ensanglantée (AA 07 l.117) : les gates de main (op `handGate`) durent « tant que vous êtes sous
    // l'effet de cet État ».
    if (id === COND.hemorragique) {
      delete c.handGates;
      if (c.conditions.some((x) => x.reveilALArretDuSaignement)) reprendreConnaissance(c, a, undefined, cat);
    }
    if (id === COND.inconscient) delete c.roundsAvantMortParCritiques; // CRB 038 l.92
    for (const op of opsDeSortie(id, portesAvant, cat)) {
      if (op.op === 'condition') {
        if (!garde({ id: op.id.id, value: 1 })) continue;
        if (ctx?.now === undefined) { a.push(...poserLEtat(c, op.id.id, 1, cat, { auteur: null, ...(etatReserveALaMagie(c, id, cat) && { pose: { magique: true } }) })); continue; }
      }
      a.push(...applyOps(c, [op], {
        idNeuf: ctx?.idNeuf ?? SANS_FABRIQUE, resolveTrapping: ctx?.resolveTrapping, now: ctx?.now, auteurId: null, source: { kind: 'etat', id }, catalogue: cat,
      }));
    }
  }
}

/** PURGE : retire de `c` toute instance d'État que `pred` désigne, verrou compris, par la même sortie que
 *  `retirerLEtat` ; une conséquence que `pred` désignerait n'est pas posée. */
function purgerEtats(c: Combatant, pred: (x: ConditionInstance) => boolean, a: Applique, cat: Catalogue): void {
  const sortis = (c.conditions ?? []).filter(pred).map((x) => x.id);
  if (!sortis.length) return;
  const avant = new Set(c.conditions.map((x) => x.id));
  inscriptible(c).conditions = c.conditions.filter((x) => !pred(x));
  sortirEtats(c, sortis, avant, (x) => !pred(x), a, cat);
  a.push(...settleHealedCriticals(c, cat), ...solderLesCritiques(c, cat));
}

/** La purge des États de `c` que `pred` désigne (`purgerEtats`) : le fait de chaque État sorti tout entier, puis les
 *  suites de sortie. */
export function purgerLesEtats(c: Combatant, pred: (x: ConditionInstance) => boolean, cat: Catalogue): Applique {
  const suites: Applique = [];
  const faits = faitsDesPoses(c, (c.conditions ?? []).filter(pred).map((x) => x.id), () => purgerEtats(c, pred, suites, cat));
  return [...faits.map((f) => entreeDeFait(c, { ...f, tous: true })), ...suites];
}

/** Un Trait de `c` réserve-t-il l'État `id` aux sources magiques (`etatsDeSourceMagique`) ? VDM 13 l.514 */
export const etatReserveALaMagie = (c: Combatant, id: string, cat: Catalogue): boolean =>
  (c.traits ?? []).some((x) => entreeDe('traits', x.id, cat)?.capabilities?.etatsDeSourceMagique?.some((e) => e === id));

/** `entite` est-elle un mal que `c` ne porte que de magie : une maladie, un symptôme, un État réservé
 *  (`etatReserveALaMagie`) ? Ses suites en viennent aussi. VDM 13 l.514, l.518 */
export const suiteDUnMalMagique = (c: Combatant, entite: EffectSource | undefined, cat: Catalogue): boolean =>
  entite?.kind === 'maladie' || entite?.kind === 'symptome' || (entite?.kind === 'etat' && etatReserveALaMagie(c, entite.id, cat));

/** Les ops passives de `c` : ses passifs (`passiveMods`), ses Traits, inhérents compris (`passiveMods` ne lit que ceux
 *  appliqués en direct), et les objets qu'il possède, portés ou non. EERC 008 l.41 */
export function opsPassivesDe(c: Combatant, cat: Catalogue): OpPassive[] {
  return [
    ...passiveMods(c, cat).map((m) => m.op),
    ...(c.traits ?? []).flatMap((tr) => entreeDe('traits', tr.id, cat)?.passive ?? []),
    ...(c.items ?? []).flatMap((it) => it.passive ?? []),
  ];
}

/** `c` est-il immunisé à l'État `id` : un objet, qui n'en subit aucun (`isObjet`), une op `conditionWard` de ses ops passives (`opsPassivesDe`), ou une armure complète qui résiste
 *  à son Type (`etatEcarteParLArmure`). LDB 16 l.5 ; HEPG 09 l.80 ; EERC 008 l.41 ; ZI 13 l.571, l.685 ; AA 06 l.519 */
export function immuniseALEtat(c: Combatant, id: string, cat: Catalogue): boolean {
  return isObjet(c) || etatEcarteParLArmure(c, id, undefined, cat) || opsPassivesDe(c, cat).some((op) => op.op === 'conditionWard' && op.etats.some((e) => e === id));
}

/** La pose de `n` pions de `id` sur `c` : son fait, l'élan que la pose fait perdre, puis ses suites, à la `source` de
 *  `m` ; sur un porteur immunisé (`immuniseALEtat`), sauf `malgreLImmunite`, ou qui réserve l'État à la magie (`etatReserveALaMagie`), rien que la
 *  raison du refus (`entreeDeSansObjet`). Un État qui peut mettre hors de combat (`ETATS_A_AUTEUR`), ou lu d'une donnée,
 *  nomme son auteur. #5347 ; LDB 16 l.7 ; CRB 042 l.55 ; VDM 13 l.514 ; #7465 */
export function poserLEtat<N extends string>(
  c: Combatant, id: N, n: number, cat: Catalogue,
  ...[m]: [N] extends [EtatSansAuteur<N>] ? [m?: ModalitesDePose] : [m: ModalitesDePose & { auteur: string | null }]
): Applique;
export function poserLEtat(c: Combatant, id: string, n: number, cat: Catalogue, m: ModalitesDePose & { auteur?: string | null } = {}): Applique {
  if (n > 0 && !m.malgreLImmunite && immuniseALEtat(c, id, cat)) return [entreeDeSansObjet(nomDe(c), { op: 'condition', etat: id })];
  const suites: Applique = [];
  let perte: FaitDAvantage | null = null;
  const entite = m.source?.entite;
  if (etatReserveALaMagie(c, id, cat) && !m.pose?.magique && !suiteDUnMalMagique(c, entite, cat)) return [entreeDeSansObjet(nomDe(c), { op: 'condition', etat: id, magieSeule: true })];
  const provenance = entite?.kind === 'etat' ? objetDeLEtat(c, entite.id) : entite && ['objet', 'sort', 'priere', 'regle', 'symptome'].includes(entite.kind) || entite?.lancer ? entite : undefined;
  const faits = faitsDesPoses(c, [id], () => { perte = poserEtat(c, id, n, m.auteur ?? null, { ...m.pose, ...(provenance && { source: provenance }) }, m.duree, cat, suites); });
  const duree = m.duree && dureeDuFait(m.duree);
  return [
    ...faits.map((f) => entreeDeFait(c, duree ? { ...f, duree } : f, m.source)),
    ...(perte ? [entreeDeFait(c, perte, m.source)] : []),
    ...suites,
  ];
}

/** Le retrait de `n` pions de l'État `id` de `c`, ou de tous (`'tous'`), à la `portee` du retrait : son fait, à la
 *  `source` qui le cause, puis les suites de sortie. Le fait porte `tous` quand `c` ne porte plus l'État. Le premier
 *  retrait d'un État au retrait différé (`retraitDiffere`) n'ôte rien et consomme le différé. Les États de `c` déclarés
 *  retirés avec `id` (`EtatData.retireAvec`) partent tout entiers au même geste, que `c` porte `id` ou non. `ctx` : le contexte
 *  de l'op qui retire, que joue la sortie (`aLaSortie`).
 *  CRB 115 l.62 ; CRB 042 l.33 ; EER 084 l.77-85 */
export function retirerLEtat(
  c: Combatant, id: ConditionId, n: number | 'tous', cat: Catalogue, source?: SourceDuFait, portee: Exclude<PorteeDuRetrait, 'parSaSource'> = 'natifs', ctx?: OpsCtx,
): Applique {
  const avec = c.conditions.filter((x) => entreeDe('etats', x.id, cat)?.retireAvec?.some((e) => e === id)).map((x) => x.id);
  const vises = [id, ...avec].filter((vise) => {
    const differe = inscriptible(c).conditions.find((x) => x.id === vise && x.retraitDiffere);
    delete differe?.retraitDiffere;
    return !differe;
  });
  const suites: Applique = [];
  const ote = (vise: string): number | 'tous' => (vise === id ? n : 'tous');
  const faits = faitsDesPoses(c, vises, () => {
    for (const vise of vises) {
      const pions = ote(vise);
      retireEtat(c, vise, pions === 'tous' ? pionsPortes(c, vise) : pions, portee, suites, cat, ctx);
    }
  });
  return [...faits.map((f) => entreeDeFait(c, ote(f.id) === 'tous' && !porteEtat(c, f.id) ? { ...f, tous: true } : f, source)), ...suites];
}

/** Les États de `c` reconstruits d'une image `etats` qui les a déjà dits : ni geste, ni fait, ni réaction. Réciproque
 *  des portes de pose et de retrait, comme `reposerLesEffetsActifs` l'est de `removeActiveEffects`. */
export function projeterLesEtats(c: PorteurDEtats, etats: readonly ConditionInstance[]): void {
  inscriptible(c).conditions = [...etats];
}

/** Vérifie un état déjà porté, y compris pendant une partie composée sans sa déclaration. */
function porteEtat(c: PorteurDEtats, id: ConditionId): boolean {
  return c.conditions.some((etat) => etat.id === id);
}

export function hasCondition(c: PorteurDEtats, name: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  exigerUnEtatCompte(name, cat);
  return porteEtat(c, name);
}

/** Pions de l'État `name` POSÉS par la réconciliation d'un canal passif (`ConditionInstance.derivedFrom`).
 *  Lu par les sites qui doivent laisser ces pions-là en place (le sommeil ne dissipe pas un Exténué que
 *  le Malaise porte, LDB 20 l.188 : « dont vous ne pourrez vous défaire qu'une fois votre maladie guérie »). */
export function derivedStacks(c: Combatant, name: string, cat: Catalogue = catalogueDuProcessus()): number {
  exigerUnEtatCompte(name, cat);
  return c.conditions.find((x) => x.id === name)?.derivedFrom?.stacks ?? 0;
}

/** L'op `condition` PASSIVE qui porte l'État `conditionId` chez `c` — retrouvée dans le MÊME
 *  collecteur que la réconciliation (`passiveMods`), par l'identité de source MÉMORISÉE sur le pion
 *  (`derivedFrom.src`). Le collecteur lit sous `cat` tous les porteurs (symptôme, État, mutation, trait, objet, talent). */
function opPorteuseDEtat(c: Combatant, conditionId: string, cat: Catalogue): Extract<GameOp, { op: 'condition' }> | undefined {
  const src = c.conditions.find((x) => x.id === conditionId)?.derivedFrom?.src;
  if (!src) return undefined;
  for (const m of passiveMods(c, cat)) {
    if (m.op.op !== 'condition' || m.op.id.id !== conditionId) continue;
    if (memeSource(m.src, src)) return m.op;
  }
  return undefined;
}

/** La fenêtre du retrait de l'État `conditionId` : celle de la dépense `retirerUnEtat` telle que l'édition de la partie
 *  l'offre, sinon celle que l'op PORTEUSE déclare (`ResolveWindow`), quel que soit le type de son porteur.
 *  LDB 17 l.61 ; CRB 025 l.11 ; CRB 042 l.137 */
const fenetreDuRetrait = (c: Combatant, conditionId: string, cat: Catalogue): ResolveWindow | undefined =>
  depenseOfferteDe('determination', 'retirerUnEtat', cat)?.resolveWindow
    ?? opPorteuseDEtat(c, conditionId, cat)?.resolveWindow;

/**
 * FENÊTRE ouverte par un Point de Détermination sur l'État `conditionId` — `undefined` = REFUS.
 * SOURCE UNIQUE, PURE (`now` injecté), lue par le noyau (`depenserLaDetermination`) et par la raison
 * ci-dessous (`fenetreDuRetrait`).
 */
export function fenetreDetermination(c: Combatant, conditionId: string, now: number, cat: Catalogue = catalogueDuProcessus()): Duration | undefined {
  return resolveWindowDuration(fenetreDuRetrait(c, conditionId, cat), c, now, cat);
}

/**
 * RAISON pour laquelle un Point de Détermination ne peut RIEN sur cet État — `undefined` = la dépense est ouverte.
 * Consommée par le store ET par l'UI (l'affordance porte sa raison au survol). Le verrou de l'État
 * (`raisonVerrouEtat`), sauf dépense `verrouCompris`, puis la fenêtre `'none'` du retrait (`fenetreDuRetrait`). LDB 17 l.61 ;
 * LDB 16 l.117 ; LDB 20 l.188 ; CRB 042 l.33, l.137
 */
export function raisonRefusDetermination(c: Combatant, conditionId: string, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | undefined {
  const inst = c.conditions.find((x) => x.id === conditionId);
  // La dépense REND d'abord les Blessures que l'État déclare (LDB 17 l.61) : le verrou s'évalue sur le
  // porteur TEL QU'IL SERA. Ce qui refuse encore refuserait aussi après le soin (LDB 18). CRB 042 l.33
  if (inst && !depenseOfferteDe('determination', 'retirerUnEtat', cat)?.verrouCompris) {
    const soin = soinDeDetermination(c, conditionId, cat);
    const apres = soin > 0 ? { ...c, wounds: { ...c.wounds, current: c.wounds.current + soin } } : c;
    const verrou = raisonVerrouEtat(inst, apres, cat);
    if (verrou) return verrou;
  }
  const src = inst?.derivedFrom?.src;
  if (!src || fenetreDuRetrait(c, conditionId, cat) !== 'none') return undefined;
  return { motif: 'determinationSansFenetre', etat: { id: conditionId }, source: src };
}

/** Verdict de RÉSERVE d'une dépense de Détermination (LDB 17 l.57) — `undefined` = au moins un point. */
export function refusDeReserveDeDetermination(resolve: number): RaisonDuRefus | undefined {
  return resolve > 0 ? undefined : { motif: 'sansDetermination' };
}

/**
 * Verdict UNIQUE d'une dépense de Détermination — `undefined` = ouverte. Lu par le gate `determination-en-reserve`, par
 * le geste `depenserLaDetermination` et par `DeterminationButton`. `conditionId` absent : la réserve et l'effet qui interdit la
 * dépense (`conditionGating`) comptent seuls ; l'offre de la dépense se juge sur sa donnée (`depense-offerte`). LDB 17 l.59-61
 */
export function refusDeDetermination(c: Combatant, conditionId: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | undefined {
  const reserve = refusDeReserveDeDetermination(determinationDe(c));
  if (reserve) return reserve;
  const source = conditionGating(c, cat).determination;
  if (source) return { motif: 'determinationInterdite', qui: nomDe(c), source };
  if (!conditionId) return undefined;
  if (!c.conditions.some((x) => x.id === conditionId) || !entreeDe('etats', conditionId, cat)) return { motif: 'etatNonPorte' };
  return raisonRefusDetermination(c, conditionId, cat);
}

/** RE-ENTRANCE : la pose d'un État déclenche `onGainCondition` (store), qui peut appliquer des ops — dont
 *  la fin re-appelle la réconciliation. Elle ne se rejoue pas SUR ELLE-MÊME : l'appel externe voit l'état
 *  final, un appel imbriqué rendrait un journal en double. Le verrou est PAR PORTEUR (identité du
 *  Combattant) : un déclencheur qui applique des ops à B pendant la réconciliation de A doit voir B
 *  réconcilié — un drapeau de module l'aurait rendu inerte, et B n'aurait jamais reçu son État. */
const reconciliationEnCours = new WeakSet<Combatant>();

/**
 * RÉCONCILIATION des États PORTÉS par un canal PASSIF — SOCLE UNIQUE (#1599).
 *
 * FAIT SOURCE : les op `condition` que `passiveMods(c)` émet (donc TOUT porteur passif — symptôme,
 * État, mutation, trait, objet —, et déjà filtré par les annulateurs `PASSIVE_CANCELLERS`/`modSurvives`
 * et par la suspension de symptôme `suppressSymptom` : le fait cesse, l'État dérivé part avec lui).
 * CIBLE : un multiset par id d'État. L'écart avec les pions DÉJÀ dérivés (`derivedFrom.stacks`) est
 * comblé par le cœur de la pose et du retrait (`poserEtat`, `retireEtat`) — jamais par une pose en aveugle.
 *
 * Ce que la réconciliation NE touche PAS : les pions NON marqués (un Inconscient de KO à 0 PB,
 * LDB 16 l.113, coexiste avec celui d'une Fièvre (Grave), LDB 20 l.170 — la fièvre qui redescend n'emporte que
 * le sien). Un pion VERROUILLÉ (LDB 18) ne lui résiste PAS : le verrou arrête les retraits natifs, pas
 * la source qui l'a posé (#1695).
 *
 * Un porteur immunisé (`immuniseALEtat`) garde ses pions dérivés et n'en gagne aucun : la source qui dure encore à la
 * fin de l'immunité pose alors les siens.
 *
 * IDEMPOTENTE : rejouée sans changement du fait source, elle n'écrit rien et rend un journal vide.
 * Mute `c`, renvoie le journal et ses faits. `maintenant` : l'heure de la pose, d'où le journal dit la durée d'horloge
 * d'un porteur.
 */
export function syncDerivedConditions(c: Combatant, cat: Catalogue = catalogueDuProcessus(), maintenant?: number): Applique {
  if (reconciliationEnCours.has(c)) return [];
  reconciliationEnCours.add(c);
  try {
    return reconcilierEtatsDerives(c, cat, maintenant);
  } finally {
    reconciliationEnCours.delete(c);
  }
}

/** Ce qui reste à l'effet porteur `d` : ses Rounds, ou ses minutes depuis `maintenant` ; `null` sinon. */
function resteDuPorteur(d: Duration | undefined, maintenant: number | undefined): ResteDuPorteur | null {
  if (d?.scale === 'rounds') return { unite: 'rounds', reste: d.left };
  return d?.scale === 'clock' && maintenant != null ? { unite: 'minutes', reste: d.until - maintenant } : null;
}
type ResteDuPorteur = { unite: 'rounds' | 'minutes'; reste: number };

function reconcilierEtatsDerives(c: Combatant, cat: Catalogue, maintenant: number | undefined): Applique {
  // `reste` : celui du porteur le plus long, `null` dès que deux porteurs ne se comptent pas dans la même unité.
  const cible = new Map<string, { stacks: number; src?: CodexTarget; sansSuite: boolean; reste: ResteDuPorteur | null }>();
  for (const m of passiveMods(c, cat)) {
    if (m.op.op !== 'condition') continue;
    const n = typeof m.op.value === 'number' ? m.op.value : 1;
    const r = resteDuPorteur(m.duration, maintenant);
    const e = cible.get(m.op.id.id);
    const sansSuite = m.op.sansSuite === true;
    if (e) { e.stacks += n; e.sansSuite &&= sansSuite; e.reste = e.reste?.unite === r?.unite && e.reste && r ? { ...r, reste: Math.max(e.reste.reste, r.reste) } : null; }
    else cible.set(m.op.id.id, { stacks: n, ...(m.src ? { src: m.src } : {}), sansSuite, reste: r });
  }
  const sortie: Applique = [];
  // `?? []` : un porteur FORGÉ (coque de navire, sonde de test) peut n'avoir aucune liste d'États — la
  // réconciliation reste inerte sur lui, elle ne lève pas.
  const portees = inscriptible(c).conditions ?? [];
  const ids = new Set([...cible.keys(), ...portees.filter((x) => x.derivedFrom).map((x) => x.id)]);
  for (const id of ids) {
    const voulu = cible.get(id);
    const inst = portees.find((x) => x.id === id);
    const porte = inst?.derivedFrom;
    const porteN = porte?.stacks ?? 0;
    // LDB 16 l.115 (l.37/l.137) : un État `nonCumulable` ne porte qu'UN pion. Le fait passif n'en pose
    // donc qu'un — et AUCUN si un pion NATIF (KO à 0 PB) occupe déjà la place : les deux causes
    // partagent le pion, chacune le tient à son tour sans jamais en ajouter un second.
    let cibleN = voulu?.stacks ?? 0;
    if (cibleN > 0 && etatNonCumulable(id, cat)) cibleN = (inst?.value ?? 0) - porteN > 0 ? 0 : 1;
    if (cibleN === porteN) {
      // Rien à poser ni à retirer, mais le MARQUAGE dit qui porte le fait : le pion natif partagé
      // reste nommé par le fait tant qu'il dure, et redevient anonyme quand le fait cesse.
      if (voulu && inst && cibleN === 0 && !porte) inst.derivedFrom = { stacks: 0, ...(voulu.src ? { src: voulu.src } : {}) };
      else if (!voulu && inst?.derivedFrom) inst.derivedFrom = undefined;
      else if (porte?.src?.tue && !voulu?.src?.tue && inst) inst.derivedFrom = { ...porte, src: voulu?.src };
      continue;
    }
    // Le porteur du NOM à l'écran : l'émetteur courant s'il y en a un (pose), sinon celui MÉMORISÉ par
    // l'instance (retrait — le fait vient de disparaître, il ne peut plus se nommer lui-même).
    const src = voulu?.src ?? porte?.src;
    const marque = { ...(src ? { src } : {}), ...((voulu ? voulu.sansSuite : porte?.sansSuite) ? { sansSuite: true as const } : {}) };
    const fait = { genre: 'etat', cible: c.id, camp: campOf(c), id, porte: src ? { src } : {} } as const;
    if (cibleN > porteN) {
      if (immuniseALEtat(c, id, cat)) continue;
      inscriptible(c).conditions = portees; // la liste EXISTE dès qu'on y pose (porteur forgé sans `conditions`)
      const suites: Applique = [];
      const perte = poserEtat(c, id, cibleN - porteN, null, { derivedFrom: { stacks: cibleN, ...marque } }, undefined, cat, suites);
      // #4948
      const r = voulu?.reste;
      sortie.push(entreeDeFait(c, { ...fait, valeur: cibleN - porteN, ...(r ? { duree: r.unite === 'rounds' ? { rounds: r.reste } : { minutes: r.reste } } : {}) }));
      if (perte) sortie.push(entreeDeFait(c, perte));
      sortie.push(...suites);
      continue;
    }
    const consequences: Applique = [];
    retireEtat(c, id, porteN - cibleN, 'parSaSource', consequences, cat); // la réconciliation EST la source du pion marqué : rien ne l'arrête
    const apres = inscriptible(c).conditions.find((x) => x.id === id);
    if (apres) apres.derivedFrom = cibleN > 0 ? { stacks: cibleN, ...marque } : undefined;
    sortie.push(entreeDeFait(c, { ...fait, valeur: cibleN - porteN }));
    sortie.push(...consequences);
  }
  return sortie;
}

/** `c` dort : son Inconscient porte une durée (`roundsLeft`/`untilTime`) et il a des Blessures. Lu par le réveil à
 *  l'attaque. LDB 47 l.269 ; LDB 72 l.18 */
export function isMagicallyAsleep(c: Combatant): boolean {
  const inc = c.conditions.find((x) => x.id === COND.inconscient);
  return !!inc && (inc.roundsLeft != null || inc.untilTime != null) && c.wounds.current > 0;
}

/** Ce qu'un `testMod` lit du Test pour sa portée (`porteeDuTestMod`). */
export type PorteeDuTest = Pick<EtatTestCtx, 'skill' | 'contexte' | 'psych' | 'vsGroups' | 'psychGroups' | 'domaine' | 'menace' | 'auToucher'>;

/** La portée d'un `testMod`, passif ou effet actif. */
type PorteeDuModificateur = Pick<Extract<GameOp, { op: 'testMod' }>, 'contexte' | 'saufContexte' | 'menace' | 'siVise'> & { skills?: readonly { readonly id: string; readonly spec?: string }[]; psychTypes?: readonly string[]; groupes?: readonly string[]; domains?: readonly string[] };

/** Un `testMod` borné aux Compétences `skills`, au contexte `contexte` ou à tout autre que `saufContexte`, sous le contexte
 *  `psych` aux Traits Psychologiques `psychTypes`, sous le contexte `incantation` aux Domaines `domains`, aux Tests qui résistent
 *  à `menace`, et aux membres de l'un des Groupes `groupes` (l'interlocuteur du Test, la source du Trait sous le contexte
 *  `psych`), porte-t-il sur le Test `ctx` : PRÉDICAT UNIQUE de sa portée, qu'il soit passif ou effet actif ; celui que borne `siVise` se
 *  lit au Contre-sort seul (`drContreLeSortQuiVise`).
 *  LDB 09 l.126 ; CRB 028 l.220 ; DSLF 060 l.49 ; GMB 23 l.23 ; HEPG 16 l.42 ; HEPG 30 l.57 ; MSRC 04 l.128 ; RM 48 l.183 */
export function porteeDuTestMod(portee: PorteeDuModificateur, ctx: PorteeDuTest, cat: Catalogue): boolean {
  return !portee.siVise && (portee.skills == null || portee.skills.some((r) => ctx.skill !== undefined && refCouvre(r, ctx.skill)))
    && (portee.contexte == null || contexteTenu(portee.contexte, ctx, cat))
    && (portee.saufContexte == null || !contexteTenu(portee.saufContexte, ctx, cat))
    && (portee.menace == null || portee.menace === ctx.menace)
    && (portee.domains == null || (ctx.domaine !== undefined && portee.domains.includes(ctx.domaine)))
    && (portee.groupes == null || portee.groupes.some((g) => groupMatch(g, (portee.contexte === 'psych' ? ctx.psychGroups : ctx.vsGroups) ?? [], cat)))
    && (portee.psychTypes == null || (ctx.psych !== undefined && portee.psychTypes.includes(ctx.psych)));
}

/** L'effet `e` porte-t-il sur le Test `ctx` (`porteeDuTestMod`). */
const effetDuTest = (e: ActiveEffect, ctx: PorteeDuTest, cat: Catalogue): boolean =>
  porteeDuTestMod({ skills: e.testModSkills, contexte: e.testModContexte, saufContexte: e.testModSaufContexte, siVise: e.testModSiVise, menace: e.testModMenace as MenaceId | undefined, psychTypes: e.testModPsych, groupes: e.testModGroupes, domains: e.testModDomains }, ctx, cat);

/** Les DR que `c` ajoute à son Contre-sort quand le Sort contré le vise (`testMod.siVise`), de ses passifs et de ses effets. VDM 05 l.282 */
export const drContreLeSortQuiVise = (c: Combatant, cat: Catalogue): LigneDeDR[] => [
  ...effetsAgissants(c).flatMap((e) => (e.testModDR && e.testModSiVise ? [{ label: e.label, dr: e.testModDR, famille: 'jet' as const, ref: cibleEnVue(effectRef(e)) }] : [])),
  ...passifsAvecLesTraits(c, cat).flatMap((m) => {
    if (m.op.op !== 'testMod' || !m.op.siVise) return [];
    const { label, value, ref } = passivePartLine(m, montantDuTestMod(m), cat);
    return [{ label, dr: value, famille: 'jet' as const, ref }];
  }),
];

/** L'effet `e` vaut-il à la Caractéristique du Test `ctx`, et, s'il ne joue qu'en mouvement, à un Test de déplacement ? */
const viseLaCaracDuTest = (e: ActiveEffect, ctx: EtatTestCtx, cat: Catalogue): boolean =>
  (e.testModChar == null || e.testModChar === caracteristiqueDuTest(ctx, cat)) && (!e.testModMovementOnly || impliqueDeplacement(ctx, cat));

/** Les modificateurs de DR que les effets hors d'une main (`testModDR`) et les passifs de `c` hors du
 *  pool des États (`testMod { unite: 'dr' }`) donnent au Test `ctx`, retenus ensemble sous leurs pools (`retenirParPool`),
 *  puis rendus à leur voie : ceux d'un pool et ceux d'un seul usage passent par celle des effets, que la ligne du jet
 *  compose avant son dé, seule à connaître l'autre partie et seule à garder ce que ce dé éteint. LDB 46 l.119 ; LDB 40 l.19 */
function drRetenus(c: Combatant, ctx: EtatTestCtx, cat: Catalogue, milieux: () => readonly string[], surReussite = false): Record<'effets' | 'passifs', LigneDeDR[]> {
  const retenus = retenirParPool([
    ...effetsAgissants(c).flatMap((e) => (!surReussite && e.testModDR && e.testModHand == null && viseLaCaracDuTest(e, ctx, cat) && effetDuTest(e, ctx, cat)
      ? [{ voie: 'effets' as const, label: e.label, value: e.testModDR, ref: cibleEnVue(effectRef(e)), pool: effectPool(e, cat) }] : [])),
    ...drDeCesPassifs(c, passifsAvecLesTraits(c, cat), ctx, milieux, cat, surReussite).map((m) => {
      const { label, value, ref } = passivePartLine(m, montantDuTestMod(m), cat);
      const pool = poolDeNonCumul(m.src, cat);
      return { voie: pool !== undefined || (m.op.op === 'testMod' && m.op.usage !== undefined) ? 'effets' as const : 'passifs' as const, label, value, ref, pool };
    }),
  ].filter((l) => !malusTu(c, caracteristiqueDuTest(ctx, cat), l.value)));
  const voie = (v: 'effets' | 'passifs') => retenus.filter((l) => l.voie === v).map(({ label, value, ref }) => ({ label, dr: value, famille: 'jet' as const, ref }));
  return { effets: voie('effets'), passifs: voie('passifs') };
}

/** Les passifs de `mods` qui donnent un DR au Test `ctx` fait parmi les `milieux`, hors du pool des États : ceux de toute
 *  issue, ou de la seule réussite (`surReussite`). LDB 46 l.119 ; ADE3 34 l.55 */
const drDeCesPassifs = (c: Combatant, mods: readonly PassiveMod[], ctx: EtatTestCtx, milieux: () => readonly string[], cat: Catalogue, surReussite = false): PassiveMod[] => mods.filter((m) =>
  m.op.op === 'testMod' && m.op.unite === 'dr' && !!m.op.surReussite === surReussite && m.kind !== 'etat' && etatScopeApplies(c, m.op, ctx, cat) && dansSonTerrain(m.op, milieux, cat));

/** Les modificateurs de DR des effets actifs hors d'une main (`testModDR`) au Test `ctx`, bornés comme
 *  les `testMod` globaux (`effetDuTest`), les Sorts sous leur pool (`drRetenus`). LDB 46 l.119 ; CRB 070 l.51 ; CRB 024 l.58-63 ; CRB 028 l.220 ; CRB 031 l.98 */
export const drDesEffets = (c: Combatant, ctx: EtatTestCtx, cat: Catalogue): LigneDeDR[] => drRetenus(c, ctx, cat, () => []).effets;

/** Le `testMod` GLOBAL porté par UN effet actif — CRITÈRE UNIQUE. EXCLUT les mods char-QUALIFIÉS
 *  (`testModChar` — Mystracine ±10 par Caractéristique), lus par `testValue` pour la seule carac visée. */
function effectGlobalTestMod(e: ActiveEffect): number {
  return e.testModChar == null && e.testModHand == null ? (e.testMod ?? 0) : 0;
}

/** Lignes des `testMod` GLOBAUX d'effets actifs, et de ceux du corps, de l'équipement, des maladies et des passifs d'effet
 *  (`passiveGlobalTestParts`), chacun borné à ses Tests (`effetDuTest`, `etatScopeApplies`) et au nom de son émetteur : les Sorts entre eux (LDB 46 l.119) et une même
 *  Prière (LDB 40 l.19) gardent meilleur bonus et pire pénalité (`retenirParPool`) ; le reste se somme (LDB 14 l.95).
 *  Hors du pool des États (LDB 16 l.13) et du gate `ignoreStatePenalties`. LDB 09 l.126 ; MSRC 16 l.146 ; ADE II 02 l.750 ; ADE II 04 l.483 */
function lignesGlobalesDeTest(c: Combatant, ctx: EtatTestCtx, cat: Catalogue): ModLine[] {
  const lignes: (ModLine & { pool?: string; lancement?: string })[] = effetsAgissants(c).filter((e) => effetDuTest(e, ctx, cat))
    .map((e) => ({ label: e.label, value: effectGlobalTestMod(e), famille: 'jet', ref: cibleEnVue(effectRef(e)), pool: effectPool(e, cat), lancement: e.lancement }));
  for (const m of passiveGlobalTestParts(c, cat)) {
    if (m.op.op === 'testMod' && etatScopeApplies(c, m.op, ctx, cat)) lignes.push({ ...passivePartLine(m, m.op.amount, cat), pool: poolDeNonCumul(m.src, cat) });
  }
  return retenirParPool(lignes.filter((l) => !malusTu(c, caracteristiqueDuTest(ctx, cat), l.value))).map(({ pool: _pool, lancement: _lancement, ...ligne }) => ligne);
}

/** Les `testMod` portés par les États du combattant (kind `etat`), déjà ×pions (perStack) par le
 *  collecteur, AVEC l'identité Codex de l'État/état psy qui les porte (`PassiveMod.src`). Lus en
 *  « PIRE seul » par combatTestPenaltyParts/testStatePenalty (non-cumul, LDB 16 l.13). */
function etatTestMods(c: Combatant, cat: Catalogue): { op: Extract<OpPassive, { op: 'testMod' }>; src?: CodexTarget }[] {
  const out: { op: Extract<OpPassive, { op: 'testMod' }>; src?: CodexTarget }[] = [];
  for (const m of passiveMods(c, cat)) if (m.kind === 'etat' && m.op.op === 'testMod') out.push({ op: m.op, src: m.src });
  return out;
}

/** Nombre d'États dont les pénalités de Test sont IGNORÉES (op `ignoreStatePenalties{count}` — « Les dames
 *  de L'Anguille », MDG 09 l.244 : « peut ignorer un État », UN seul au choix). Σ des effets actifs porteurs. */
function ignoredStatesCount(c: Combatant): number {
  return effetsAgissants(c).reduce((s, e) => s + (e.ignoreStatesCount ?? 0), 0);
}

/** Un candidat du POOL non-cumul (LDB 16 l.13), avec l'identité de ce qui l'octroie. `nature` = la
 *  FAMILLE du candidat (État, aura de trait…), servie à l'affichage quand `src` manque : un candidat
 *  non identifié ne doit pas emprunter le nom d'une AUTRE famille (une aura n'est pas un État). */
interface PoolCandidate { amount: number; nature: string; src?: CodexTarget }

/** Retire les N PIRES candidats (les plus négatifs) du pool de pénalités d'État — « ignorer UN État » :
 *  le pool non-cumul (le pire seul s'applique, LDB 16 l.13) rend rationnel d'ignorer le pire d'abord.
 *  L'ORDRE DE COLLECTE des survivants est préservé (il départage les ex æquo, cf. `poolWinner`). */
function dropWorst(cand: PoolCandidate[], n: number): PoolCandidate[] {
  if (n <= 0) return cand;
  const dropped = new Set([...cand.keys()].sort((a, b) => cand[a].amount - cand[b].amount).slice(0, n));
  return cand.filter((_, i) => !dropped.has(i));
}

/** Le gagnant du POOL (LDB 16 l.13). Deux candidats de même magnitude portent la MÊME pénalité : seule
 *  la SOURCE affichée les distingue, celle du PREMIER dans l'ordre de collecte (États dans l'ordre de
 *  `Combatant.conditions`, puis états psychologiques, puis auras projetées) — comparaison STRICTE, un
 *  ex æquo ne détrône pas le tenant. */
function poolWinner(cand: PoolCandidate[]): PoolCandidate | undefined {
  return cand.reduce<PoolCandidate | undefined>((best, x) => (best == null || x.amount < best.amount ? x : best), undefined);
}

/** L'unité d'un modificateur d'État au Test : `pourcent` quand son op ne porte pas d'`unite` ; l'Avantage et le cran de
 *  Difficulté, qui ne se posent pas en pool, se lisent à `sourcesDAvantage` et à `cransPassifs`. */
type UniteDuPool = 'pourcent' | Exclude<NonNullable<Extract<GameOp, { op: 'testMod' }>['unite']>, 'avantage' | 'cran'>;

/** Les gagnants du pool des États au Test `ctx`, un par unité, les N États ignorés retirés de chaque unité
 *  (`dropWorst`, MDG 09 l.244), ceux qu'il ignore à ce Test (HEPG 46 l.72) ; rien sous `ignoreStatePenalties` (LDB 42). LDB 16 l.11, l.13 ; CRB 042 l.11, l.13 */
function gagnantsDesEtats(c: Combatant, ctx: EtatTestCtx, cat: Catalogue): Partial<Record<UniteDuPool, PoolCandidate>> {
  if (hasActiveFlag(c, 'ignoreStatePenalties')) return {};
  const cand: Record<UniteDuPool, PoolCandidate[]> = { pourcent: [], dr: [], desavantage: [] };
  const sansEffet = ctx.attaque ? etatsSansEffetSurLAttaque(c, cat) : undefined; // DPG 21 l.195
  const ignores = opsDuPorteur(c, 'ignoreStatePenalties', cat).filter((o) => (o.skills || o.contexte) && (!o.enCombat || c.initiative !== undefined) && porteeDuTestMod({ contexte: o.contexte, skills: o.skills?.map((id) => ({ id })) }, ctx, cat)).flatMap((o) => o.etats ?? []);
  for (const m of etatTestMods(c, cat)) {
    if (m.src && (sansEffet?.has(m.src.id) || ignores.some((id) => id === m.src?.id))) continue;
    if (m.op.unite === 'avantage' || m.op.unite === 'cran' || !etatScopeApplies(c, m.op, ctx, cat)) continue;
    cand[m.op.unite ?? 'pourcent'].push({ amount: m.op.amount, nature: t('cond.natureEtat'), src: m.src });
  }
  const n = ignoredStatesCount(c);
  return { pourcent: poolWinner(dropWorst(cand.pourcent, n)), dr: poolWinner(dropWorst(cand.dr, n)), desavantage: poolWinner(dropWorst(cand.desavantage, n)) };
}

/** Le modificateur de DR que les États de `c` imposent au Test `ctx`, au nom de l'État gagnant. CRB 042 l.11, l.13 */
export function drDesEtats(c: Combatant, ctx: EtatTestCtx, cat: Catalogue): LigneDeDR[] {
  const g = gagnantsDesEtats(c, ctx, cat).dr;
  return g?.amount ? [{ label: srcLabel(g.src, g.nature, cat), dr: g.amount, famille: 'jet', ref: cibleEnVue(g.src) }] : [];
}

/** La source de Désavantage que les États de `c` imposent au Test `ctx`, une au plus, au nom de l'État gagnant.
 *  CRB 042 l.13 ; CRB 024 l.54 */
export function desavantageDesEtats(c: Combatant, ctx: EtatTestCtx, cat: Catalogue): LigneDeSource[] {
  const g = gagnantsDesEtats(c, ctx, cat).desavantage;
  return g?.src ? [{ label: srcLabel(g.src, g.nature, cat), famille: 'jet', ref: cibleEnVue(g.src), sens: 'desavantage', cause: `${g.src.category}/${g.src.id}` }] : [];
}

/** Le Test que jugent les sources d'Avantage du porteur : ce qu'il teste, et son contexte. */
export type SujetDAvantage = SujetDeLaLigneTests & Omit<EtatTestCtx, 'skill' | 'characteristic'>;

/** Les sources d'Avantage que `c` porte au Test `sujet` : une par modificateur passif (`testMod { unite: 'avantage' }`, ou `'desavantage'` hors des États, `desavantageDesEtats`),
 *  ceux de tous ses Traits compris, un Avantage ne se cuisant pas au profil, et une par Talent dont une ligne « Tests »
 *  donne l'Avantage ou le dé des unités (`matchApplies`, `whenHolds` pour ses Conditions). Seul lieu qui les rend.
 *  CRB 024 l.50-54 ; CRB 115 l.62 ; CRB 021 l.5, l.680 */
export function sourcesDAvantage(c: Combatant, sujet: SujetDAvantage, whenHolds: JugeDesConditions, cat: Catalogue): LigneDeSource[] {
  const ctx: EtatTestCtx = { ...sujet, characteristic: effectiveSkillCharKey(c, sujet, undefined, cat) };
  const sources: { ref: CodexTarget; sens: LigneDeSource['sens'] }[] = [
    ...passifsAvecLesTraits(c, cat).flatMap((m) => (m.op.op === 'testMod' && (m.op.unite === 'avantage' || (m.op.unite === 'desavantage' && m.kind !== 'etat')) && m.src && etatScopeApplies(c, m.op, ctx, cat) ? [{ ref: m.src, sens: m.op.unite }] : [])),
    ...effectiveTalents(c, cat)
      .flatMap((t) => {
        const donne = entreeDe('talents', t.talentId, cat)?.test?.matches
          .filter((m) => matchApplies(m, c, t, sujet, whenHolds, cat)).map((m) => m.donne).find((d) => d === 'avantage' || d === 'unites');
        return donne ? [{ ref: { category: 'talents' as const, id: t.talentId }, sens: donne }] : [];
      }),
  ];
  return sources.map(({ ref, sens }) => ({ label: srcLabel(ref, '', cat), famille: 'jet', ref: cibleEnVue(ref), sens, cause: `${ref.category}/${ref.id}` }));
}

/** L'op `op` vaut-elle parmi les `milieux` présents : sans terrain qui la borne, partout ; bornée, dans un de ceux de son
 *  terrain d'élection. CRB 115 l.292 */
function dansSonTerrain(op: PassiveMod['op'], milieux: () => readonly string[], cat: Catalogue): boolean {
  if (op.op !== 'testMod' || !op.terrain) return true;
  return 'id' in op.terrain && trouveDans(milieux(), entreeDe('terrainsDElection', op.terrain.id, cat)?.milieux ?? [], cat);
}

/** Les modificateurs de DR que les passifs de `c` hors du pool des États (`testMod { unite: 'dr' }` : objet porté, Trait,
 *  mutation, séquelle, maladie, effet durable, passif projeté par un autre porteur) donnent au Test `ctx` fait parmi les
 *  `milieux`, un par passif, au nom de ce qui l'octroie, dans son terrain s'il en a un (`dansSonTerrain`). Ils cumulent, sauf
 *  les Sorts (`drRetenus`) et les auras de Trait (`lignesDAura`). LDB 46 l.119 ; CRB 071 l.507 ; CRB 074 l.39 ; CRB 087 l.15, l.79, l.85 ; CRB 084 l.47 ;
 *  CRB 115 l.11, l.96, l.292 ; `surReussite` : ceux de la seule réussite, Sorts compris. ADE3 34 l.55 */
export function drPassifs(c: Combatant, ctx: EtatTestCtx, cat: Catalogue, milieux: () => readonly string[] = () => [], surReussite = false): LigneDeDR[] {
  const projetes = drDeCesPassifs(c, c.passifsProjetes ?? [], ctx, milieux, cat, surReussite).filter((m) => !m.kind && !estAuraDeTrait(m)).map((m) => {
    const { label, value, ref } = passivePartLine(m, montantDuTestMod(m), cat);
    return { label, dr: value, famille: 'jet' as const, ref };
  });
  if (surReussite) return [...Object.values(drRetenus(c, ctx, cat, milieux, true)).flat(), ...projetes];
  return [...drRetenus(c, ctx, cat, milieux).passifs, ...projetes, ...lignesDAura(c, 'dr', ctx, cat).map(({ value, ...ligne }) => ({ ...ligne, dr: value }))];
}

/** Le passif projeté `m` vient-il d'une aura de Trait, qui ne se cumule pas ? LDB 85 l.262 ; CRB 115 l.96 */
const estAuraDeTrait = (m: PassiveMod): boolean => m.src?.category === 'traits';

/** Les modificateurs que projettent sur `c` les auras subies (`passifsProjetes`) au Test `ctx`, toutes en pourcentage, celles
 *  des Traits en DR (`estAuraDeTrait`) : la pire pénalité et le meilleur bonus (`retenirParPool`).
 *  LDB 85 l.262 ; CRB 115 l.96 */
function lignesDAura(c: Combatant, unite: 'dr' | undefined, ctx: EtatTestCtx, cat: Catalogue): Extract<ModLine, { value: number }>[] {
  return retenirParPool((c.passifsProjetes ?? []).flatMap((m) =>
    (!m.kind && m.op.op === 'testMod' && m.op.unite === unite && m.op.characteristic == null && (!unite || estAuraDeTrait(m)) && etatScopeApplies(c, m.op, ctx, cat)
      ? [{ label: srcLabel(m.src, t('cond.natureAura'), cat), value: m.op.amount, famille: 'jet' as const, ref: cibleEnVue(m.src), pool: 'aura' }] : [])))
    .map(({ pool: _pool, ...ligne }) => ligne);
}

/** La Difficulté `atteinte` après `crans` crans (`easeDifficulty`), que `jusqua` arrête sans la ramener en arrière. ISS 15 l.19 */
function apresLesCrans(atteinte: Difficulty, crans: number, jusqua: Difficulty | undefined): Difficulty {
  const suivante = easeDifficulty(atteinte, crans);
  if (!jusqua) return suivante;
  const [de, vers, borne] = [atteinte, suivante, jusqua].map((d) => DIFFICULTY_LADDER.indexOf(d));
  return DIFFICULTY_LADDER[crans > 0 ? Math.max(vers, Math.min(de, borne)) : Math.min(vers, Math.max(de, borne))];
}

/** Les crans de Difficulté que les passifs de `c` (`testMod { unite: 'cran' }`, négatif = plus dur) ajoutent au Test `ctx`
 *  de Difficulté `difficulty`, un par passif, au nom de ce qui l'octroie : ce que l'échelon atteint (`easeDifficulty`) pèse
 *  de plus que le précédent dans la colonne du cœur. ADE II 04 l.160 ; LDB 12 l.92-94 ; CRB 024 l.67-75 */
export function cransPassifs(c: Combatant, ctx: EtatTestCtx, difficulty: Difficulty, cat: Catalogue): (ModLine | LigneDeDR)[] {
  const coeur = coeurDeLaPartie(cat);
  let atteinte = difficulty;
  return passiveMods(c, cat).flatMap((m) => {
    if (m.op.op !== 'testMod' || m.op.unite !== 'cran' || !etatScopeApplies(c, m.op, ctx, cat)) return [];
    const suivante = apresLesCrans(atteinte, m.op.amount, m.op.jusqua);
    const ecart = modificateurDeDifficulte(suivante, coeur) - modificateurDeDifficulte(atteinte, coeur);
    atteinte = suivante;
    if (!ecart) return [];
    const { label, ref } = passivePartLine(m, ecart, cat);
    return [{ label, famille: 'circonstance' as const, ref, ...(POLITIQUES_DU_COEUR[coeur].echelle === 'dr' ? { dr: ecart } : { value: ecart }) }];
  });
}

/** Ce que les effets actifs (`drDesEffets`) et les crans de Difficulté des passifs (`cransPassifs`) de `c` ajoutent à son Test
 *  `sujet` de Difficulté `difficulty` : lu par la ligne d'un jet et par le dé jeté sans elle. LDB 12 l.92-94 ; CRB 024 l.58-75 */
export function lignesDuTesteur(c: Combatant, sujet: SujetContextualise & Pick<EtatTestCtx, 'sense'>, difficulty: Difficulty, cat: Catalogue): ModificateursDuTest {
  const ctx = contexteDesEtats(c, sujet, sujet.sense, cat);
  const lues: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
  verser(lues, ...drDesEffets(c, ctx, cat), ...cransPassifs(c, ctx, difficulty, cat));
  return lues;
}

/** La cible du Test `sujet` de `c`, telle que la lisent son dé et la chance qu'on en annonce : `valeur` et ce que `lignesDuTesteur`
 *  y ajoute, `points` et `dr` de l'appelant en sus. LDB 12 l.92-94 ; CRB 024 l.58-63 */
export function cibleDuTesteur(
  c: Combatant, sujet: Parameters<typeof lignesDuTesteur>[1], difficulty: Difficulty, cat: Catalogue,
  { valeur = testValue(c, sujet, sujet.sense, cat), points = 0, dr = 0 }: { valeur?: number; points?: number; dr?: number } = {},
): Cible {
  const { mods, modsDR } = lignesDuTesteur(c, sujet, difficulty, cat);
  return cibleDuTest(valeur, difficulty, mods.reduce((n, l) => n + l.value, points), getTestPolicy(cat), dr + sommeDesModificateursDR(modsDR));
}

/** Nom d'AFFICHAGE d'un candidat du POOL. RÈGLE GÉNÉRALE (#1153) : une composante se nomme par son
 *  OCTROYEUR, jamais par sa famille — tous les émetteurs d'État/symptôme posent leur `src`, ce chemin
 *  passe donc toujours par `refLabel`. Le repli `nature` ne subsiste que pour la SEULE famille sans
 *  entité identifiable : l'aura PROJETÉE par un tiers (`Combatant.passifsProjetes`, dont le hook d'arène ne
 *  propage pas toujours le trait émetteur) — « Aura » y est un nom de famille assumé, verrouillé par
 *  `etat-test-penalty.test.ts`. Ajouter une famille ici = un ARBITRAGE, pas un défaut technique. */
export function srcLabel(src: CodexTarget | undefined, nature: string, cat: Catalogue): string {
  return src ? libelleDeLaCible(src, cat) : nature;
}

// Le convertisseur UNIQUE `PassiveMod` → composante nommée (`passivePartLine`) vit dans `trauma.ts`,
// avec le collecteur qui produit ces `PassiveMod` : les DEUX canaux (`skillMod`/`testMod` ici,
// `charMod` là-bas) le lisent sans cycle d'import. Ré-exporté pour ses consommateurs.
import { passivePartLine } from './trauma';
import { passifsDesObjetsPortes } from './passifsDObjet';
import { nomDe } from './nom';
import { determinationDe, effectiveTalents } from './talentEffects';
import { matchApplies, type JugeDesConditions, type SujetDeLaLigneTests } from './talentsPossedes';
import { entreeDeSansObjet, type EntreeDuJournal, type RaisonDuRefus, type SourceDuFait } from './journal';
export { passivePartLine };

// `effectRef` (couture UNIQUE effet→fiche Codex) vit dans `types.ts`, à côté de la table
// `CATEGORY_BY_SOURCE_KIND` qu'elle indexe : les DEUX collecteurs la lisent sans cycle d'import.
// Ré-exportée ici pour ses consommateurs historiques — UNE définition, deux chemins d'import.
export { effectRef } from './types';

/**
 * Pénalité des États et des effets aux Tests, en combat et hors combat (LDB 16), DÉCOMPOSÉE en lignes nommées — SOURCE
 * UNIQUE du calcul ET de son affichage. Trois familles, jamais fondues sous un même intitulé :
 *  1. le POOL des États (LDB 16 l.13) — États et états psychologiques : UNE ligne, celle du gagnant,
 *     au nom de SON entité (« −30 Brisé ») avec son renvoi Codex ;
 *  2. le POOL des passifs projetés (`lignesDAura`) : aura de trait (LDB 85 l.262, « une seule fois »), passage
 *     étroit (LSS 38 l.23) : la pire pénalité et le meilleur bonus ;
 *  3. les `testMod` globaux d'effet actif et de passif (`lignesGlobalesDeTest`) : une ligne PAR émetteur.
 * Les familles se SOMMENT entre elles (LDB 14 l.95).
 */
export function combatTestPenaltyParts(c: Combatant, ctx: EtatTestCtx = {}, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  // Auras de combat (`passifsProjetes`, `aurasDuCombat`) : un trait ou un effet, pas un État — hors du gate
  // `ignoreStatePenalties` (LDB 42) et dans leur PROPRE pool (LDB 85 l.262).
  const best = gagnantsDesEtats(c, ctx, cat).pourcent;
  const out: ModLine[] = best?.amount ? [{ label: srcLabel(best.src, best.nature, cat), value: best.amount, famille: 'jet', ref: cibleEnVue(best.src) }] : [];
  out.push(...lignesDAura(c, undefined, ctx, cat));
  out.push(...lignesGlobalesDeTest(c, ctx, cat));
  return out;
}

/** Σ de `combatTestPenaltyParts` — la VALEUR que roule le résolveur (l'affichage et le jet ne peuvent
 *  pas diverger : ils lisent les mêmes composantes). */
export function combatTestPenalty(c: Combatant, ctx: EtatTestCtx = {}, cat: Catalogue = catalogueDuProcessus()): number {
  return combatTestPenaltyParts(c, ctx, cat).reduce((s, p) => s + p.value, 0);
}

// Tests « impliquant un déplacement » (LDB 16 l.35/l.64) — classification DÉRIVÉE de la donnée
// (`SkillData.movement`, éditable au Codex), jamais une liste d'ids en dur. Acrobaties (spé de
// Représentation) non classables à l'id de base → non couvertes.
/** Le Test `skill` est-il classé « déplacement » (`SkillData.movement`) ? Réutilisée par #193
 *  (Épaule luxée/Genou démis : `testMod.movementOnly` = MÊME catégorie que l'État À Terre/Empêtré). */
export function isMovementSkill(skill: string | undefined = undefined, cat: Catalogue): boolean {
  return !!entreeDe('skills', skill, cat)?.movement;
}

/** CONTEXTE d'un Test lu par le pool d'États (LDB 16 l.13) : Compétence testée, sens sollicité,
 *  maladie à laquelle le Test résiste, déplacement déclaré, Caractéristique testée (absente : celle de la Compétence),
 *  portée de l'attaque quand le Test en est une. */
export interface EtatTestCtx { skill?: RefDesignee; sense?: PairedSense; disease?: string; movement?: boolean; characteristic?: CharKey; attaque?: Exclude<PorteeDAssaut, 'all'>; contexte?: ContexteDeTest; psych?: string;
  /** Le Domaine d'une incantation (`JetDeTest.domaine`). */
  domaine?: string;
  /** Il exige de toucher quelqu'un (`JetDeTest.auToucher`). */
  auToucher?: true;
  /** Les Groupes de l'interlocuteur du Test (`FlowTest.vsGroups`). */
  vsGroups?: readonly string[];
  /** Le dieu que sert l'interlocuteur du Test (`culteDe`). LDB 40 l.83 */
  vsCulte?: string;
  /** Les Groupes de la source du Trait Psychologique auquel le Test résiste. GMB 23 l.23 */
  psychGroups?: readonly string[];
  /** L'id de l'autre partie du Test, son Statut et le monde, que lit une Condition `testMod.when`. VDM 08 l.548 ; ADE3 34 l.55 */
  autrePartie?: string;
  vsStatus?: Status;
  /** La Compétence du Test auquel il s'oppose (`JetDeTest.competenceAdverse`). DSLF 024 l.27 */
  competenceAdverse?: string;
  monde?: ConditionCtx['monde'];
  /** La menace à laquelle le Test résiste (`FlowTest.menace`). LDB 10 l.1016-1020 */
  menace?: MenaceId;
  /** L'Activité dont il est le Test (`CadreDuTest.activite`). DSLF 117 l.20 */
  activite?: ActiviteDuTest;
  /** L'État que la réussite du Test retire (`avecLeContexteDEtat`). LDB 48 l.353 */
  etat?: string;
  /** Le `testMod` d'usage `auChoix` que le porteur joue à ce Test ; tout autre s'y tait. PDTC 27 l.363 */
  joue?: GameOp }

/** Le Test implique-t-il un déplacement (LDB 16 l.35, l.64) ? Compétence classée `movement`, ou Test que
 *  l'appelant déclare tel (`movement` — l'Empoignade, LDB 16 l.64). */
function impliqueDeplacement(ctx: EtatTestCtx, cat: Catalogue): boolean {
  return !!ctx.movement || isMovementSkill(ctx.skill?.id, cat);
}

/** La Caractéristique du Test `ctx` : celle qu'il nomme, sinon celle de sa Compétence. */
const caracteristiqueDuTest = (ctx: PorteeDuTest & Pick<EtatTestCtx, 'characteristic'>, cat: Catalogue): CharKey | undefined => ctx.characteristic ?? entreeDe('skills', ctx.skill?.id, cat)?.characteristic;

/** Une pénalité d'État RESTREINTE pèse-t-elle sur ce Test ? Sens (LDB 16 l.29, l.45) : la Compétence
 *  l'implique (`SkillData.senses`) et le Test, s'il nomme son sens, nomme celui-là. Déplacement (LDB 16 l.35, l.64). Contexte et Trait Psychologique
 *  (`porteeDuTestMod`). Maladie
 *  (LDB 16 l.105) : le Test résiste à l'une des maladies visées. Compétences visées ou exclues (LDB 16 l.52 ;
 *  CRB 042 l.61), Caractéristique (CRB 042 l.47), Test d'attaque (CRB 036 l.169), Condition jugée sur le testeur `c` et l'autre
 *  partie (`contexteDuTesteur`, ADE3 34 l.55). */
export function etatScopeApplies(c: Combatant, op: Extract<OpPassive, { op: 'testMod' }>, ctx: EtatTestCtx, cat: Catalogue): boolean {
  return !(op.usage === 'auChoix' && ctx.joue !== op) && !malusTu(c, caracteristiqueDuTest(ctx, cat), op.unite === 'desavantage' ? -1 : op.amount) && porteeAtteinte(c, op, ctx, cat);
}

/** La portée d'un passif, usage à part : celle d'un `testMod`, dont `issueDuTest` prend une part. */
type PorteeDUnPassif = PorteeDuModificateur & Pick<Extract<GameOp, { op: 'testMod' }>, 'movementOnly' | 'sense' | 'skills' | 'exceptSkills' | 'characteristic' | 'attaque' | 'diseases' | 'when'>;

/** La portée `op` d'un passif de `c` atteint-elle le Test `ctx`. */
function porteeAtteinte(c: Combatant, op: PorteeDUnPassif, ctx: EtatTestCtx, cat: Catalogue): boolean {
  if (!porteeDuTestMod(op, ctx, cat)) return false;
  if (op.movementOnly && !impliqueDeplacement(ctx, cat)) return false;
  if (op.sense && !(entreeDe('skills', ctx.skill?.id, cat)?.senses?.includes(op.sense) && (ctx.sense == null || ctx.sense === op.sense))) return false;
  if (op.exceptSkills?.some((r) => r.id === ctx.skill?.id)) return false;
  if (op.characteristic && op.characteristic !== caracteristiqueDuTest(ctx, cat)) return false;
  if (op.attaque && !(ctx.attaque && (op.attaque === 'all' || op.attaque === ctx.attaque))) return false;
  if (op.diseases && !op.diseases.some((id) => id === ctx.disease)) return false;
  return !op.when || evalCondition(op.when, contexteDuTesteur(c, ctx, cat), cat);
}

/** Ce que la portée d'un `testMod` de `c` lit de son jet `jet` ; `null` : un jet qui n'est pas un Test. */
export function contexteDuJetDe(c: Combatant, jet: Omit<JetDeTest, 'porteur'>, cat: Catalogue, monde?: () => ConditionCtx['monde']): EtatTestCtx | null {
  const { teste, contexte, psych, domaine, menace, attaque, autrePartie, cadre, auToucher } = jet;
  return 'puissance' in teste ? null : {
    skill: teste.skill, characteristic: effectiveSkillCharKey(c, teste, undefined, cat), contexte, psych, domaine, menace, autrePartie, auToucher, activite: cadre?.activite,
    ...(attaque ? { attaque: attaque.mode, autrePartie: attaque.contre } : {}),
    get monde() { return monde?.(); },
  };
}

/** Ce qu'est le jet, hors d'un Test ordinaire : l'attaque d'une Empoignade déclarée, ou la relance que paie un Point de Chance. */
type OccasionDuJet = 'empoignade' | 'relanceDeChance';

/** Les ops `issueDuTest` de portée `ctx` à l'occasion `occasion` ; absente, d'un Test ordinaire. */
const donneLIssue = (c: Combatant, op: GameOp, ctx: EtatTestCtx, occasion: OccasionDuJet | undefined, cat: Catalogue): op is Extract<GameOp, { op: 'issueDuTest' }> => {
  if (op.op !== 'issueDuTest') return false;
  const { attaque, relanceDeChance, ...portee } = op;
  if (occasion !== (relanceDeChance ? 'relanceDeChance' : attaque === 'empoignade' ? 'empoignade' : undefined)) return false;
  return porteeAtteinte(c, attaque === 'empoignade' ? portee : { ...portee, attaque }, ctx, cat);
};

/** L'issue que donne l'op `o`. */
const issueDe = ({ plancher, reussite, echec, rate }: Extract<GameOp, { op: 'issueDuTest' }>): IssueImposee => ({ plancher, reussite, echec, ...(rate ? { rate } : {}) });

/** Les issues que les passifs de `c` donnent à son jet `jet` (`issueDuTest`), hors celles qu'il choisit de jouer
 *  (`modificateurAuChoix`), chacune une source que son dé lit ; `occasion` : celles qui n'y valent que là ; `monde` : celui où il
 *  se jette, que lit leur Condition. LDB 43 l.162, l.204 ; VDM 09 l.361 */
export function issuesDuTest(c: Combatant, jet: Omit<JetDeTest, 'porteur'>, cat: Catalogue, occasion?: OccasionDuJet, monde?: () => ConditionCtx['monde']): LigneDeSource[] {
  const ctx = contexteDuJetDe(c, jet, cat, monde);
  if (!ctx) return [];
  return passifsAvecLesTraits(c, cat).flatMap(({ op, src }) => {
    if (!donneLIssue(c, op, ctx, occasion, cat) || op.usage) return [];
    const label = srcLabel(src, t('ecran.jet.issue'), cat);
    return [{ label, famille: 'jet' as const, ref: cibleEnVue(src), sens: 'issue' as const, cause: `${src ? `${src.category}/${src.id}` : label}/issue/${JSON.stringify(issueDe(op))}`, issue: issueDe(op) }];
  });
}

/** Le Test `jet` de `c` se jette-t-il deux fois, le moins bon dé gardé (op `deuxJets`). VDM 07 l.435 */
export function jetteDeuxFois(c: Combatant, jet: Omit<JetDeTest, 'porteur'>, cat: Catalogue): boolean {
  const ctx = contexteDuJetDe(c, jet, cat);
  return !!ctx && passifsAvecLesTraits(c, cat).some(({ op }) => op.op === 'deuxJets' && porteeAtteinte(c, op, ctx, cat));
}

const OBJET_JOUE = 'objet/';
/** Un objet consommé (`modificateurAuChoix`) a-t-il servi au jet de sources `sources` ? VDM 12 l.743 */
export const objetJoueAuJet = (sources: readonly LigneDeSource[] | undefined): boolean => !!sources?.some((x) => x.cause?.startsWith(OBJET_JOUE));

/** Le meilleur passif d'usage `auChoix` que `c` peut jouer au jet `jet` : son effet, ou l'objet tenu que ce jeu consomme (VDM 12 l.743), et la source qui l'y porte, de ce
 *  que le jet gagne avec un `testMod`, les Sorts sous leur pool, ou, faute d'un tel gain, de l'issue que donne un
 *  `issueDuTest` ; `null` sans l'un ni l'autre ; `tientUnObjet` : une main l'y tient (`bonusAuChoixDuJet`). PDTC 27 l.363 ; DSLF 018 l.51 ; DSLF 019 l.21, l.53 ; LDB 46 l.119 */
export function modificateurAuChoix(c: Combatant, jet: JetDeTest, cat: Catalogue, tientUnObjet: boolean): (({ effet: ActiveEffect } | { objet: string }) & { source: LigneDeSource }) | null {
  const ctx = contexteDuJetDe(c, jet, cat);
  if (!ctx) return null;
  const montants = (joue?: GameOp) => {
    const q = { ...ctx, joue };
    return { valeur: combatTestPenalty(c, q, cat), dr: sommeDesModificateursDR([...drDesEffets(c, q, cat), ...drPassifs(c, q, cat)]) };
  };
  const sans = montants();
  type Offre = ({ effet: ActiveEffect } | { objet: string }) & { gain: number; source: LigneDeSource };
  const desEffets = effetsAgissants(c).flatMap((effet) => (effet.passive ?? []).flatMap((op): Offre[] => {
    const ref = effectRef(effet);
    const nom = { label: effet.label, famille: 'jet' as const, ref: cibleEnVue(ref), cause: `${ref ? `${ref.category}/${ref.id}` : effet.label}/auChoix` };
    if (donneLIssue(c, op, ctx, undefined, cat) && op.usage) return [{ effet, gain: 1, source: { ...nom, sens: 'issue' as const, issue: issueDe(op) } }];
    if (op.op !== 'testMod' || op.usage !== 'auChoix') return [];
    const avec = montants(op);
    const leve = { valeur: sans.valeur - avec.valeur, dr: sans.dr - avec.dr };
    return [{ effet, gain: -leve.valeur - 10 * leve.dr, source: { ...nom, sens: 'modificateur' as const, leve } }];
  }));
  const desObjets = (tientUnObjet ? passifsDesObjetsPortes(c, cat) : []).flatMap(({ objet, ops }) => ops.flatMap((op): Offre[] => {
    if (op.op !== 'testMod' || op.usage !== 'auChoix' || op.unite !== 'dr' || typeof op.amount !== 'number' || !porteeAtteinte(c, op, ctx, cat)) return [];
    const ref = objet.trappingId ? { ref: cibleEnVue({ category: 'trappings', id: objet.trappingId }) } : {};
    return [{ objet: objet.uid, gain: 10 * op.amount, source: { label: dataLabel(objet.label), famille: 'jet', ...ref, cause: `${OBJET_JOUE}${objet.uid}`, sens: 'modificateur', leve: { valeur: 0, dr: -op.amount } } }];
  }));
  return [...desEffets, ...desObjets].reduce<Offre | null>((m, o) => (o.gain > (m?.gain ?? 0) ? o : m), null);
}

/** Les effets de `cible` dont un `incomingAttackMod` ne sert qu'à la prochaine attaque qui la vise, et que celle de
 *  `attaquant` éteint, sous l'environnement `milieu` de la Scène. VDM 07 l.452 */
export function prochainesAttaquesConsommees(cible: Combatant, attaquant: Combatant | null, mode: 'melee' | 'distance', milieu: EnvironnementDeScene | undefined, cat: Catalogue): ActiveEffect[] {
  return effetsAgissants(cible).filter((e) => e.passive?.some((o) => o.op === 'incomingAttackMod' && o.usage === 'prochain' && (o.mode === 'all' || o.mode === mode)
    && (!o.environments || (!!milieu && o.environments.includes(milieu))) && !(o.saufAttaquant && attaquant && hasCondition(attaquant, o.saufAttaquant.id, cat))));
}

/** Ce qu'un effet actif qualifié par Caractéristique lit du Test : la main et le déplacement, que filtrent `testModHand` et
 *  `testModMovementOnly`, et sa portée (`porteeDuTestMod`). */
type ContexteDuTestDeCarac = { deuxMains?: boolean; weaponHand?: Main; movement?: boolean } & PorteeDuTest;

/** Les `testMod` actifs qualifiés par la Caractéristique `ck` (#193), lus par `testValue`, `combatValue` et
 *  `defenseValue`, sous le contexte `ctx` du Test. */
export function activeCharTestModParts(c: Combatant, ck: import('./types').CharKey, ctx: ContexteDuTestDeCarac = {}, cat: Catalogue = catalogueDuProcessus()): ModLine[] {
  return effetsDuTestDeCarac(c, ck, ctx, cat).flatMap((e) => (e.testMod ? [{ label: e.label, value: e.testMod, famille: 'jet' as const, ref: cibleEnVue(effectRef(e)) }] : []));
}

/** Les effets ACTIFS qualifiés par Caractéristique qui pèsent sur le Test de `ck` dans le contexte `ctx`. */
function effetsDuTestDeCarac(c: Combatant, ck: import('./types').CharKey, ctx: ContexteDuTestDeCarac, cat: Catalogue): ActiveEffect[] {
  return effetsAgissants(c).filter((e) => (e.testModChar === ck || (e.testModChar == null && e.testModHand != null && e.testModDR != null))
    && (e.testModHand == null || e.testModHand === ctx.weaponHand || (ctx.deuxMains && e.testModChar == null))
    && (!e.testModMovementOnly || !!ctx.movement) && !malusTu(c, ck, e.testMod ?? e.testModDR ?? 0) && effetDuTest(e, ctx, cat));
}

/**
 * Hors attaque et parade, seuls les modificateurs du bras sans Caractéristique
 * s'appliquent aux Tests qui le mobilisent. CRB 038 l.142
 */
export function activeDRDuBras(c: Combatant, ctx: { weaponHand?: Main; deuxMains?: boolean }): LigneDeDR[] {
  return effetsAgissants(c).flatMap((e) => (e.testModDR && e.testModChar == null && e.testModHand != null && (ctx.deuxMains || ctx.weaponHand === e.testModHand)
    ? [{ label: e.label, dr: e.testModDR, famille: 'jet' as const, ref: cibleEnVue(effectRef(e)) }] : []));
}

/** DR au Test de la seule Caractéristique, quelle que soit l'issue. CRB 038 l.159 */
export function drDesTestsBruts(c: Combatant, q: ReverseQuery): LigneDeDR[] {
  if (q.skill || !q.characteristic) return [];
  return effetsAgissants(c).flatMap((e) => (e.drBonus ?? []).filter((b) => 'characteristic' in b && b.testBrut && b.characteristic === q.characteristic)
    .map((b) => ({ label: e.label, dr: b.bonus, famille: 'jet' as const, ref: cibleEnVue(effectRef(e)) })));
}

/** Le pendant de DR de `activeCharTestModParts`, des seuls effets que borne une main ; les autres se lisent à `drDesEffets`. CRB 024 l.58-75 */
export function activeCharTestDRParts(c: Combatant, ck: import('./types').CharKey, ctx: ContexteDuTestDeCarac = {}, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  return effetsDuTestDeCarac(c, ck, ctx, cat).flatMap((e) => (e.testModDR && e.testModHand != null ? [{ label: e.label, dr: e.testModDR, famille: 'jet' as const, ref: cibleEnVue(effectRef(e)) }] : []));
}

/** Σ de `activeCharTestModParts` — SOURCE UNIQUE (l'affichage et le jet lisent les mêmes composantes). */
export function activeCharTestMod(c: Combatant, ck: import('./types').CharKey, ctx: ContexteDuTestDeCarac = {}, cat: Catalogue = catalogueDuProcessus()): number {
  return activeCharTestModParts(c, ck, ctx, cat).reduce((s, p) => s + p.value, 0);
}
/** Pénalité aux Tests HORS COMBAT de la Compétence `skill`, en lignes nommées : celles de `combatTestPenaltyParts`, lues au
 *  contexte de ce Test. `testStatePenalty` en est la somme. */
export const testStatePenaltyParts = (c: Combatant, skill: RefDesignee | undefined = undefined, ctx: Omit<EtatTestCtx, 'skill'> = {}, cat: Catalogue = catalogueDuProcessus()): ModLine[] =>
  combatTestPenaltyParts(c, { ...ctx, skill }, cat);

/** Σ de `testStatePenaltyParts` — la VALEUR que roule `testValue` (l'affichage et le jet ne peuvent
 *  pas diverger : ils lisent les mêmes composantes), miroir de `combatTestPenalty`. */
export function testStatePenalty(c: Combatant, skill: RefDesignee | undefined = undefined, ctx: Omit<EtatTestCtx, 'skill'> = {}, cat: Catalogue = catalogueDuProcessus()): number {
  return testStatePenaltyParts(c, skill, ctx, cat).reduce((s, p) => s + p.value, 0);
}

/**
 * Avantage(s) GAGNÉ(s) par l'assaillant qui attaque `target` à la portée `attaque` — lu en DONNÉES (`passive`
 * `incomingAdvantage`, kind `etat`). LDB 14 l.204 ; LDB 16 l.13, l.125.
 * Non-cumul : le MEILLEUR seul. ≠ bonus de TOUCHE (`incomingAttackLines`).
 */
export function incomingAdvantage(target: Combatant, attaque: Weapon['type'], cat: Catalogue = catalogueDuProcessus()): number {
  let best = 0;
  for (const m of passiveMods(target, cat)) {
    if (m.kind === 'etat' && m.op.op === 'incomingAdvantage' && (m.op.mode === attaque || m.op.mode === 'all')) {
      best = Math.max(best, m.op.amount);
    }
  }
  return best;
}

/** Ce que les STATUTS portés (États, Psychologie) et les effets portés ou projetés (op `restriction`) ôtent à `c` — lu
 *  en DONNÉES (`gatingDeStatutSchema`), jamais par-nom. Seule lecture. Agrégation : `sansCouvertDeStructure`, `rampe`,
 *  `augmentations`, `vol`, `gratuites`, les `ambitions` et les portées `interdit` sont des OU ; `cannotDefend` : `true` d'un seul l'emporte, sinon les
 *  Compétences de chacun s'ajoutent ; `noAction`, `interdit`, `competences`, `elan`, `interlocuteurs` (`evite`) et `determination` nomment qui les
 *  impose ; le Mouvement prend le PIRE
 *  (`none` > `crawl` > `half` > normal). `crawl` (LDB 16 l.35) est une moitié de Mouvement (`effectiveMovement`)
 *  qui ferme en plus la Course (`refusDeCourse`). `sauf` : les États que le lecteur écarte. */
export type MouvementDuStatut = 'normal' | NonNullable<GatingDeStatut['movement']>;
const RANG_DU_MOUVEMENT: Record<MouvementDuStatut, number> = { normal: 0, half: 1, crawl: 2, none: 3 };
export function conditionGating(c: Combatant, cat: Catalogue, sauf?: (etat: ConditionInstance) => boolean): {
  noAction: NomDeDonnee | undefined; cannotDefend: boolean | readonly RefDesignee[]; sansCouvertDeStructure: boolean; movement: MouvementDuStatut; rampe: boolean;
  interdit: ReadonlyMap<Exclude<PorteeDAssaut, 'all'>, NomDeDonnee>; competences: readonly { skill: RefDesignee; source: NomDeDonnee }[];
  augmentationsIgnorees: boolean; determination: NomDeDonnee | undefined; volInterdit: boolean; ambitions: ReadonlySet<string>;
  elanIntransmissible: NomDeDonnee | undefined; gratuitesPerdues: boolean; evite: NomDeDonnee | undefined;
} {
  let noAction: NomDeDonnee | undefined; let rampe = false; let cannotDefend: boolean | readonly RefDesignee[] = false; let sansCouvertDeStructure = false; let movement: MouvementDuStatut = 'normal';
  const interdit = new Map<Exclude<PorteeDAssaut, 'all'>, NomDeDonnee>();
  const competences: { skill: RefDesignee; source: NomDeDonnee }[] = [];
  let augmentationsIgnorees = false; let determination: NomDeDonnee | undefined; let volInterdit = false;
  const ambitions = new Set<string>(); let elanIntransmissible: NomDeDonnee | undefined; let gratuitesPerdues = false; let evite: NomDeDonnee | undefined;
  const apply = (g: GatingDeStatut | undefined, nom: string): void => {
    if (!g) return;
    const source = dataLabel(nom);
    if (g.action === 'none') noAction ??= source;
    if (g.movement === 'crawl') rampe = true;
    if (g.cannotDefend && cannotDefend !== true) cannotDefend = g.cannotDefend === true || [...(cannotDefend || []), ...g.cannotDefend];
    if (g.sansCouvertDeStructure) sansCouvertDeStructure = true;
    if (g.movement && RANG_DU_MOUVEMENT[g.movement] > RANG_DU_MOUVEMENT[movement]) movement = g.movement;
    for (const p of g.interdit ?? []) for (const x of p === 'all' ? ['melee', 'distance'] as const : [p]) if (!interdit.has(x)) interdit.set(x, source);
    for (const skill of g.skills ?? []) competences.push({ skill, source });
    if (g.augmentations) augmentationsIgnorees = true;
    if (g.determination) determination ??= source;
    if (g.vol) volInterdit = true;
    for (const id of g.ambitions ?? []) ambitions.add(id);
    if (g.elan) elanIntransmissible ??= source;
    if (g.gratuites) gratuitesPerdues = true;
    if (g.interlocuteurs) evite ??= source;
  };
  for (const cond of etatsQuiAgissent(c)) if (!sauf?.(cond)) apply(entreeDe('etats', cond.id, cat)?.gating, libelleDeRef('etats', { id: cond.id }, undefined, cat));
  for (const p of afflictionsDe(c, cat)) apply(entreeDe('psychologies', p.type, cat)?.gating, libelleDeRef('psychologies', { id: p.type }, undefined, cat));
  for (const m of passifsSubis(c, cat)) if (m.op.op === 'restriction') apply(m.op.gating, passivePartLine(m, 0, cat).label);
  return { noAction, cannotDefend, sansCouvertDeStructure, movement, rampe, interdit, competences, augmentationsIgnorees, determination, volInterdit, ambitions, elanIntransmissible, gratuitesPerdues, evite };
}

/** Ce que les effets portés ou projetés imposent au tour de `c` (op `tourImpose`), chacun nommé, avec le lanceur et le Sort qui
 *  l'impose. AA 06 l.531 ; PDTC 27 l.15 ; VDM 08 l.345-346 */
export function toursImposes(c: Combatant, cat: Catalogue): { op: Extract<GameOp, { op: 'tourImpose' }>; source: NomDeDonnee; lanceurId: string | undefined; auteur: string | undefined; sort: string | undefined }[] {
  return passifsSubis(c, cat).flatMap((m) => {
    if (m.op.op !== 'tourImpose') return [];
    const effet = effetsAgissants(c).find((e) => e.passive?.some((o) => o === m.op));
    const lancer = effet && lancerDe(effet);
    return [{ op: m.op, source: dataLabel(passivePartLine(m, 0, cat).label), lanceurId: m.de ?? lancer?.casterId, auteur: m.de, sort: lancer?.spellId }];
  });
}

/** Un adversaire de `c` tient-il debout dans `roster` ? VDM 12 l.891 */
const adversaireDebout = (c: Combatant, roster: readonly Combatant[], cat: Catalogue): boolean =>
  roster.some((x) => campOf(x) !== campOf(c) && !isInanimate(x) && !isOutOfAction(x, cat));

/** L'attaque du plus proche que son tour impose à `c`, prise `parmi` ses adversaires ou toutes les créatures, celles-ci aussi sous un
 *  effet `acharne` quand nul adversaire ne tient dans `roster` : celle d'un
 *  effet, nommé (`toursImposes`), sinon celle de la Frénésie ; ou celle de l'adversaire désigné, tant qu'il tient debout dans
 *  `roster`. LDB 21 l.33 ; PDTC 27 l.383 ; LDB 49 l.85 ; VDM 12 l.875, l.891 */
export function attaqueImposee(c: Combatant, cat: Catalogue, roster?: readonly Combatant[]): { parmi: 'adversaires' | 'tous' | 'allies' | 'designee'; designee?: string; acharne?: true; proiesDAbord?: true; source?: NomDeDonnee } | undefined {
  const designee = effetsAgissants(c).find((e) => e.cibleDesignee !== undefined && !roster?.some((x) => x.id === e.cibleDesignee && isOutOfAction(x, cat)))?.cibleDesignee;
  const effets = toursImposes(c, cat).flatMap(({ op, source, auteur }) => (op.geste !== 'attaquer' || (op.parmi === 'designee' && (designee ?? auteur) === undefined) ? []
    : [{ parmi: op.acharne && roster && !adversaireDebout(c, roster, cat) ? 'tous' as const : op.parmi, source, ...(op.acharne ? { acharne: true as const } : {}), ...(op.proiesDAbord ? { proiesDAbord: true as const } : {}), ...(op.parmi === 'designee' ? { designee: designee ?? auteur } : {}) }]));
  return effets.find((e) => e.parmi === 'allies') ?? effets.find((e) => e.parmi === 'tous') ?? effets.find((e) => e.parmi === 'designee') ?? effets[0] ?? (isFrenzied(c) ? { parmi: 'adversaires' } : undefined);
}

/** Un effet porté tient `c` pour sans défense (op `sansDefense`). CRB 036 l.183 */
export const tenuSansDefense = (c: Combatant, cat: Catalogue): boolean => passiveMods(c, cat).some((m) => m.op.op === 'sansDefense');

/** Ne peut pas se défendre lors d'un Test opposé, lu du `gating.cannotDefend` des statuts portés : par aucune
 *  Compétence (Surpris LDB 16 l.135 ; Inconscient LDB 16 l.113), ou par `competence` (Sonné, LDB 16 l.125). */
export function cannotDefend(c: Combatant, cat: Catalogue, competence?: RefDesignee): boolean {
  if (tenuSansDefense(c, cat)) return true;
  const interdit = conditionGating(c, cat).cannotDefend;
  return typeof interdit === 'boolean' ? interdit : !!competence && interdit.some((r) => refCouvre(r, competence));
}

/** Le porteur perd le couvert de Structure au tir : lu du `gating.sansCouvertDeStructure` des statuts portés. AA 10 l.23 */
export function sansCouvertDeStructure(c: Combatant, cat: Catalogue): boolean {
  return conditionGating(c, cat).sansCouvertDeStructure;
}

/** Le combattant peut-il effectuer son Action ce tour ? Faux si un statut porté déclare `gating.action:
 *  'none'` (Sonné « incapable d'effectuer votre Action », LDB 16 l.125 ; Surpris/Inconscient). Données. */
export function canTakeAction(c: Combatant, cat: Catalogue): boolean {
  return !conditionGating(c, cat).noAction;
}

/** Le combattant peut-il ENTRER en Frénésie : un Test de Force Mentale, donc son Action (`canTakeAction`), capable
 *  et pas déjà en Frénésie. Prédicat du geste `entrerEnFrenesie`, joué par le joueur et par l'IA. LDB 21 l.31 ;
 *  LDB 13 l.106 ; LDB 16 l.125 */
export function peutEntrerEnFrenesie(c: Combatant, cat: Catalogue): boolean {
  return canTakeAction(c, cat) && isFrenzyCapable(c, cat) && !isFrenzied(c);
}

/** États portés par `c` dont la DONNÉE déclare `restrictsAction` (Brisé : Mouvement + Action verrouillés
 *  pour fuir/se cacher, LDB 16 l.52) — lus en DONNÉES (etats.json), JAMAIS par-nom. `stacks` = pions portés. */
export function restrictingConditions(c: Combatant, cat: Catalogue): { id: string; stacks: number }[] {
  const out: { id: string; stacks: number }[] = [];
  for (const cond of etatsQuiAgissent(c)) {
    if (entreeDe('etats', cond.id, cat)?.restrictsAction) out.push({ id: cond.id, stacks: cond.value });
  }
  return out;
}

/** Refus de l'État qui verrouille l'Action et le Mouvement du porteur (`restrictsAction`), nommé depuis la
 *  donnée ; `null` s'il est libre. Lu par le gate `hors-verrou-d-etat` et par le clic d'attaque. `LDB 16 l.52`. */
export function refusVerrouDAction(c: Combatant, cat: Catalogue): RaisonDuRefus | null {
  const verrou = restrictingConditions(c, cat)[0];
  return verrou ? { motif: 'stateLockFlee', qui: nomDe(c), etat: { id: verrou.id } } : null;
}

/** Le combattant porte-t-il un État qui VERROUILLE son Action (`restrictsAction`) ? Une seule vérité de
 *  données partagée par le gate de hotbar (`armerLeMode`) ET l'IA (`planProactiveSpend`). */
export function isActionLocked(c: Combatant, cat: Catalogue): boolean {
  return restrictingConditions(c, cat).length > 0;
}

const suffocations = (c: Combatant): ActiveEffect[] => (c.activeEffects ?? []).filter((e) => e.suffocates);

/** Le Round de `c` est-il déjà compté par la suffocation qu'il a reçue à la fin du précédent (`suffoquerDesLaPose`), sans autre qui
 *  l'étouffe ? VDM 09 l.300 */
function roundDeSuffocationCompte(c: Combatant, cat: Catalogue): boolean {
  const comptees = suffocations(c).filter(({ duration }) => duration.scale === 'rounds' && duration.left <= 0);
  return comptees.length > 0 && !manqueDAir({ ...c, activeEffects: c.activeEffects!.filter((e) => !comptees.includes(e)) }, cat);
}

/** Joue `poser`, qui frappe les `corps` après le décompte du Round : la suffocation qu'ils y reçoivent compte ce Round pour son
 *  premier, et le joue s'ils respiraient encore ; qui n'en reçoit plus reprend son souffle. Rend leur journal. VDM 09 l.300 ; LDB 18 l.344-346 */
export function suffoquerDesLaPose(corps: readonly Combatant[], cat: Catalogue, poser: () => void): { c: Combatant; journal: EntreeDuJournal[] }[] {
  const avant = corps.map((c) => ({ c, privees: suffocations(c), etouffe: manqueDAir(c, cat) }));
  poser();
  return avant.flatMap(({ c, privees, etouffe }) => {
    for (const e of suffocations(c)) if (!privees.includes(e)) e.duration = tickRound(e.duration);
    return etouffe || c.outOfRencontre ? [] : [{ c, journal: suffocationTick(c, cat) }];
  });
}

/** L'horloge atteint la minute `a` : les échéances de `c` suspendu reculent du temps passé, au plus jusqu'à la fin de sa
 *  suspension. Rend si elles ont bougé. ADE3 47 l.57 */
export function suivreLaSuspension(c: Combatant, a: number): boolean {
  const depuis = suiviDeLaSuspension(c);
  if (depuis === undefined) return false;
  const tenants = effetsAgissants(c).filter(suspendLeTemps);
  const fin = Math.max(...tenants.map(({ duration: d }) => (d.scale === 'clock' ? d.until : Infinity)));
  const borne = Math.min(a, fin);
  if (borne <= depuis) return false;
  repousserLesEcheances(c, borne - depuis);
  for (const e of tenants) e.suspenduJusqua = borne;
  return true;
}

/** Repousse de `minutes` les échéances d'horloge de `c` : effets, États et leurs pions, contrecoups, cadences, jauges ; hors
 *  celles de la source qui le suspend (`quiSEcoule`). ADE3 47 l.57 */
export function repousserLesEcheances(c: Combatant, minutes: number): void {
  const suspendu = tempsSuspendu(c), ecoule = quiSEcoule(c);
  for (const e of c.activeEffects ?? []) {
    if (suspendu && ecoule.effet(e)) continue;
    if (e.duration.scale === 'clock') e.duration = { ...e.duration, until: e.duration.until + minutes };
    if (e.cadenceDepuis !== undefined) e.cadenceDepuis += minutes;
  }
  for (const x of inscriptible(c).conditions) {
    if (suspendu && ecoule.etat(x)) continue;
    if (x.untilTime !== undefined) x.untilTime += minutes;
    for (const p of x.pionsLies ?? []) if (p.jusquA !== undefined) p.jusquA += minutes;
  }
  for (const p of c.castPenalties ?? []) if (p.untilTime !== undefined) p.untilTime += minutes;
  if (c.cadences) c.cadences = Object.fromEntries(Object.entries(c.cadences).map(([cle, depuis]) => [cle, depuis + minutes]));
  for (const j of Object.values(c.jauges ?? {})) if (j.depuis !== undefined) j.depuis += minutes;
}

/**
 * Fin de Round : ops récurrentes des effets actifs, puis décrément des durées (`tickDurations`). Rend son journal
 * et les effets échus (`RetraitDEffets`). `crochets` : ce que le noyau branche sur ces ops (`crochetsDeBlessure`).
 */
export function endOfRound(
  c: Combatant, idNeuf: FabriqueDId, resolveTrapping: TrappingResolver | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(), now?: number, crochets: Pick<OpsCtx, 'onPerteHorsCoup' | 'martyrDe'> = {},
): RetraitDEffets {
  if (tempsSuspendu(c)) {
    const suivi = suiviDeLaSuspension(c);
    const tic = tickDurations(c, cat);
    // Le Round s'achève à `now`, que l'horloge a pu déjà dépasser.
    if (!tempsSuspendu(c) && suivi !== undefined && now !== undefined) repousserLesEcheances(c, now - suivi);
    return tic;
  }
  const log: EntreeDuJournal[] = [];
  // CRB 038 l.92. Les effets de cette fin de Round peuvent ouvrir un nouveau délai.
  if (regimeDesBlessures(cat).regime === 'crb') tickDeath(c, log, cat);
  // Hémorragique : dégâts par-round (« 1 Blessure par pion, en ignorant les modificateurs », l.104) MIGRÉS
  // en données — etats.json hemorragique `effects: onRoundEnd → wounds {stacks:'self'}` (défaut : ignore
  // BE+PA), moins les pions que ses capacités ignorent (`pionsIgnores`), joué par fireConditionEffects.
  // LDB 16 l.105 ; AA 07 l.7 ; CRB 042 l.55
  // Empoisonné : dégâts par-round (« 1 PB/pion, en ignorant les modificateurs ») MIGRÉS en DONNÉES —
  // `etats.json` empoisonne `effects: onRoundEnd → wounds {stacks:'self'}` (le défaut de `wounds` ignore
  // BE+PA), joués par `fireConditionEffects` au hook order-10. Le Test de Résistance qui élimine l'État
  // reste le hook `poison-resist` (cadence-aware).
  // En Flammes : dégâts par-round MIGRÉS en données (etats.json `effects: onRoundEnd → wounds`,
  // amount {sum:[1d10, pions, −1]} − BE − PA de la Localisation la moins protégée, min 1 ; LDB 16 l.84),
  // joués par fireConditionEffects.
  // Sonné : LDB 16 l.127 en données (`etats.json` sonne `effects`), sa sortie l.129 en `aLaSortie` (`sortirEtats`).
  // Auto-dissipation en fin de Round (Aveuglé l.47 / Assourdi l.29 / Surpris l.139) MIGRÉE en données :
  // `effects: [{trigger:'onRoundEnd', flow:…removeCondition}]` dans etats.json, jouée par fireConditionEffects.
  // Effets RÉCURRENTS portés par un effet actif de sort (op `perRound`) — re-joués tant que l'effet
  // dure (AVANT le décrément : il agit aussi son dernier Round). 1 État X/Round, 1 Ration de
  // « Récolte de Rhya »/Round… Le nombre de répétitions suit roundsLeft (Surincantation de Durée
  // comprise). Snapshot de la liste : les ops récurrentes n'ajoutent pas d'effet actif.
  for (const e of [...effetsAgissants(c)]) {
    if (!e.opsPerRound || (e.duration.scale === 'rounds' && e.duration.left <= 0)) continue;
    // L'ancrage du re-jeu est celui MEMORISE sur l'effet a sa pose (`applyOps` l'y stampe) : il se relaie,
    // il ne se reconstruit pas.
    applyOps(c, e.opsPerRound, {
      auteurId: null, label: e.label, idNeuf, resolveTrapping, catalogue: cat, now, source: e.source, sourceSpell: e.spell, sourceSpellId: e.sourceSpellId, effectId: e.effectId, origineDuCoup: e.origineDuCoup, drDIncantation: e.drDIncantation, critiqueId: e.critiqueId, regenerable: e.regenerable, ...crochets,
    }).forEach((l) => log.push(l));
  }
  // LDB 18 l.344-346 ; CRB 037 l.51 ; CRB 038 l.154. Le dernier Round de suffocation se joue avant la fin de l'effet.
  if (!c.outOfRencontre && !roundDeSuffocationCompte(c, cat)) log.push(...suffocationTick(c, cat));
  // Décrément des durées (effets/États de sort/contrecoups) — SOURCE UNIQUE extraite, même emplacement
  // qu'avant (fin d'`endOfRound`, après les ops récurrentes). RNG-free.
  const tic = tickDurations(c, cat);
  return { journal: [...log, ...tic.journal], echus: tic.echus };
}

/** L'effet actif de `c` d'id `effectId`. */
export function effetActif(c: Pick<Combatant, 'activeEffects'>, effectId: string): ActiveEffect | undefined {
  return c.activeEffects?.find((e) => e.effectId === effectId);
}

/** Retire d'un combattant les ActiveEffect satisfaisant `pred`, en RÉVERSANT proprement leurs octrois
 *  (traits/ressources/armes accordés, Traits psy suspendus) — EXACTEMENT comme l'expiration naturelle.
 *  SOURCE UNIQUE du retrait d'effets actifs : expiration en Rounds (`tickDurations`), horloge, et
 *  DISSIPATION (LDB 46 l.158-162, `engine/dispel`). Renvoie les effets retirés (pour le journal). La fin d'un symptôme
 *  octroyé à Test de fin (`aLaFin`) va à `finsDeSymptome`, comme à la guérison d'une maladie.
 *  Un effet retiré emporte les États qu'il PORTAIT (`ActiveEffect.passive`, #1695, LDB 48 l.495) : la
 *  réconciliation clôt donc CE point unique, jamais chaque appelant. `recueil` reçoit ce qu'elle dit,
 *  lignes et faits, que l'appelant verse à son journal. */
export function removeActiveEffects(c: Combatant, pred: (e: ActiveEffect) => boolean, recueil: Applique, cat: Catalogue = catalogueDuProcessus()): ActiveEffect[] {
  if (!c.activeEffects?.length) return [];
  const removed = c.activeEffects.filter(pred);
  if (!removed.length) return [];
  const restants = c.activeEffects.filter((e) => !pred(e));
  surLesIndicesPropres(c, cat, () => {
    c.activeEffects = restants;
    dropExpiredGrantedTraits(c, removed, cat); // traits accordés (op grantTrait) retirés avec leur effet
  });
  for (const { suppressedSource: s } of removed) if (s?.category === 'spells' && s.id !== undefined) rendreLesOctrois(c, { category: s.category, id: s.id }, cat); // HEPG 42 l.79
  const sequellesLevees = leverLesSequellesPassageres(c, removed);
  if (c.items?.length && (sequellesLevees || removed.some((e) => e.indiceMod))) recomputeLoadout(c, cat);
  const rendus = dropExpiredGrantedResources(c, removed, cat); // Chance/Destin accordés (gainResource) non dépensés
  dropExpiredGrantedWeapons(c, removed, cat); // armes invoquées/naturelles accordées : loadout recomposé
  if (removed.some((e) => e.grantedMutation)) rapprocherDesMutations(c, () => dropExpiredGrantedMutations(c, removed), recueil, cat); // mutation TEMPORISÉE (op rollMutation) détachée
  changerLesAfflictions(c, removed.flatMap((e) => (e.passive ?? []).flatMap((o) => (o.op === 'psychDevient' ? [{ de: o.vers.id, vers: o.de.id }] : []))), cat); // RM 48 l.19
  restoreSuppressedPsych(c, removed); // Traits psy suspendus (Baume, LDB 43 l.70) restitués
  dropExpiredGrantedPsych(c, removed); // Traits psy accordés (op grantPsychTrait à durée) retirés APRÈS la restitution : un Trait échu pendant une suspension n'est pas rendu
  // LDB 20 l.163 ; CRB 039 l.197
  const fins = removed.flatMap(({ grantedSymptom: g, source }) => (g && entreeDe('symptoms', g.symptom, cat)?.aLaFin ? [{ source: source ?? { kind: 'symptome' as const, id: g.symptom }, symptome: g.symptom }] : []));
  if (fins.length) c.finsDeSymptome = [...(c.finsDeSymptome ?? []), ...fins];
  // États PORTÉS par l'effet (#1695) : ils partent au MÊME geste. IDEMPOTENTE. La réconciliation est
  // INCONDITIONNELLE — un `log?.push(...sync())` l'aurait court-circuitée chez tout appelant sans journal.
  const portes = syncDerivedConditions(c, cat);
  recueil.push(...rendus, ...portes);
  for (const e of removed) if (e.etatMisDeCote) recueil.push(...reposerLEtatMisDeCote(c, e.etatMisDeCote, cat));
  reconcilierLesBlessures(c, recueil, cat);
  recueil.push(...solderLesCritiques(c, cat));
  return removed;
}

/** L'instance `inst` mise de côté, reposée telle quelle sur `c` par la pose de son État si son verrou tient encore et que
 *  `c` ne porte pas déjà l'État : le fait de la pose et ses suites. CRB 042 l.137 */
function reposerLEtatMisDeCote(c: Combatant, inst: ConditionInstance, cat: Catalogue): Applique {
  if (porteEtat(c, inst.id) || !raisonVerrouEtat(inst, c, cat)) return [];
  const pose = poserLEtat(c, inst.id, inst.value, cat, { auteur: sourceDeLInstance(inst), pose: { magique: true } });
  inscriptible(c).conditions = c.conditions.map((x) => (x.id === inst.id ? inst : x));
  // CRB 042 l.137 ; CRB 038 l.92
  if (inst.id === COND.inconscient && !isInanimate(c) && regimeDesBlessures(cat).regime === 'crb') amorcerLaMortParCritiques(c, cat);
  return pose;
}

/** Le délai avant la mort d'un porteur de plus de Critiques que sa limite, qui vient de subir l'Inconscient. CRB 038 l.92 */
function amorcerLaMortParCritiques(c: Combatant, cat: Catalogue): void {
  const be = limiteDeCritiques(c, cat);
  if ((c.criticalWounds ?? 0) > be) c.roundsAvantMortParCritiques = be;
}

/** Échéance des effets actifs de `c` : un effet échu (`echu`) dont le Sort source porte le « + » est GELÉ
 *  (`awaitingExtension`), les autres sont retirés (`removeActiveEffects`). Seule règle d'échéance, partagée par le
 *  décompte en Rounds (`tickDurations`) et la purge d'horloge. LDB 47 l.311 ; LRCC 23 l.107 */
export function echoirLesEffets(
  c: Combatant, echu: (e: ActiveEffect) => boolean, recueil: Applique, cat: Catalogue = catalogueDuProcessus(),
): { echus: ActiveEffect[]; geles: ActiveEffect[] } {
  const effets = c.activeEffects;
  if (!effets?.length) return { echus: [], geles: [] };
  const geles = effets.filter((e) => echu(e) && !e.awaitingExtension && spellDurationPlusSource(e, cat));
  for (const e of geles) e.awaitingExtension = true;
  return { geles, echus: removeActiveEffects(c, (e) => echu(e) && !e.awaitingExtension, recueil, cat) };
}

/** Un effet à Durée d'horloge échu à la minute `a` : seule comparaison d'échéance d'horloge. */
export const echuAHorloge = (a: number) => (e: ActiveEffect): boolean => e.duration.scale === 'clock' && e.duration.until <= a;

/** Pose sur `c` les effets actifs `effets` d'un état sauvegardé, avec l'état qu'ils accordent et que seul l'effet
 *  reconstruit : Traits (`grantedTrait`, uid gardé), Traits psy accordés et suspendus, armes naturelles, Blessures
 *  réconciliées. Réciproque de `removeActiveEffects`. LDB 46 l.93 ; CRB 070 l.27 ; #6159 */
export function reposerLesEffetsActifs(c: Combatant, effets: readonly ActiveEffect[], cat: Catalogue = catalogueDuProcessus()): void {
  c.activeEffects = structuredClone([...effets]);
  for (const e of c.activeEffects) delete e.indiceMod?.ecarts;
  surLesIndicesPropres(c, cat, () => {});
  for (const e of c.activeEffects) {
    if (e.grantedTrait) grantTrait(c, e.grantedTrait, undefined, cat);
    if (e.grantedPsychTrait) grantPsychTrait(c, e.grantedPsychTrait.type, e.grantedPsychTrait.cible, e.grantedPsychTrait.src);
    for (const pt of e.suppressedPsych ?? []) c.psychTraits = sansLeTraitPsy(c.psychTraits ?? [], pt) ?? c.psychTraits;
  }
  if (effets.some((e) => effetChangeLesArmes(e, cat) || (e.indiceMod && c.items?.length))) recomputeLoadout(c, cat);
  c.wounds = blessuresReconciliees(c, cat);
}

/** LDB 17 l.60 */
export function poseDeterminationCanceller(c: Combatant, duration: Duration, label: string, a: Applique, cat: Catalogue = catalogueDuProcessus()): void {
  removeActiveEffects(c, annulateurDeSequelles.designe, a, cat);
  applyActiveEffect(c, { label, effectId: annulateurDeSequelles.id, bonus: 0, duration, ignoreCritMods: true }, a, cat);
}

/** Le SORT source d'un effet actif porte-t-il le marqueur « + » de fin de Durée (LDB 47 l.311) ? Lookup
 *  PUR par `spell.spellId`/`sourceSpellId` (posés à l'incantation, cf. `OpsCtx.sourceSpell`/`sourceSpellId`).
 *  Sans sort source (effet non-magique) ou sort introuvable/sans marqueur → false. */
export function spellDurationPlusSource(e: ActiveEffect, cat: Catalogue = catalogueDuProcessus()): boolean {
  const spellId = e.spell?.spellId ?? e.sourceSpellId;
  if (!spellId) return false;
  const d = entreeDe('spells', spellId, cat)?.duration;
  return (d?.kind === 'rounds' || d?.kind === 'clock') && d.plus !== undefined;
}

/** Offre de prolongation d'UN Sort (LDB 47 l.311) : tous les effets GELÉS (`awaitingExtension`) qu'il a posés
 *  sur ce porteur. Un Sort = (sort, lanceur), l'identité de `isFromSpell` ; `casterId` absent = effet sans
 *  `spell` (Prière), keyé par son seul `sourceSpellId`. */
export interface ProlongationEnAttente {
  readonly sourceSpellId: string;
  readonly casterId?: string;
  readonly label: string;
  readonly effets: readonly ActiveEffect[];
}

/** L'effet `e` appartient-il au Sort de l'offre `o` ? */
function duSortDe(e: ActiveEffect, o: ProlongationEnAttente): boolean {
  return o.casterId !== undefined ? isFromSpell(e, o.sourceSpellId, o.casterId) : !e.spell && e.sourceSpellId === o.sourceSpellId;
}

/** L'offre `o` est-elle due à la minute `a` : un effet gelé en Rounds l'est dès son gel, un effet d'horloge à son
 *  échéance (`echuAHorloge`). LDB 47 l.311 ; LRCC 23 l.107 */
export function prolongationDue(o: ProlongationEnAttente, a: number): boolean {
  return o.effets.some((e) => e.duration.scale !== 'clock' || echuAHorloge(a)(e));
}

/** Offres de prolongation en attente d'un combattant, UNE PAR SORT (sort, lanceur ; LDB 47 l.311) — requête PURE
 *  pour le state layer (collecte de cascade héros / résolution PNJ). */
export function pendingPlusExtensions(c: Combatant): ProlongationEnAttente[] {
  const offres: { sourceSpellId: string; casterId?: string; label: string; effets: ActiveEffect[] }[] = [];
  for (const e of c.activeEffects ?? []) {
    const sourceSpellId = e.awaitingExtension && (e.spell?.spellId ?? e.sourceSpellId);
    if (!sourceSpellId) continue;
    const offre = offres.find((o) => duSortDe(e, o));
    if (offre) offre.effets.push(e);
    else offres.push({ sourceSpellId, ...(e.spell && { casterId: e.spell.casterId }), label: e.label, effets: [e] });
  }
  return offres;
}

/** Ce que dit un retrait d'effets actifs, et les effets retirés : l'appelant passe `echus` au collecteur des fins
 *  (`jouerLesFinsDEffet`), qui joue leur `flowAtExpiry`. #6043 */
export interface RetraitDEffets {
  journal: EntreeDuJournal[];
  echus: ActiveEffect[];
}

/** La fin de l'effet `e` que `c` ne porte plus : un effet actif ou un contrecoup d'incantation, et si la source de `e`
 *  tient encore `c` par un autre effet. MSRC 04 l.211 */
export function finDEffet(c: Combatant, e: Pick<ActiveEffect, 'label' | 'source' | 'sourceSpellId'>): EntreeDuJournal {
  const demeure = c.activeEffects?.some((x) => x !== e && memeSource(effectRef(x), effectRef(e)));
  return entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), effetActif: sourceDuLot(e), valeur: -1, ...(demeure ? { demeure } : {}) });
}

/** Résout l'offre de prolongation (LDB 47 l.311) d'UN Sort, pour TOUS ses effets GELÉS : succès (Test
 *  réussi) → +1 Round, effets dégelés ; refus/échec → expiration NORMALE (mêmes réversions
 *  que `removeActiveEffects` — traits/armes/ressources accordés repris). Fonction PARTAGÉE par la
 *  résolution PNJ (inline, hook `end-of-round`) et l'applier de cascade héros (`sortProlongeTest`). */
export function resolvePlusExtension(
  c: Combatant, offre: ProlongationEnAttente, extended: boolean, cat: Catalogue = catalogueDuProcessus(),
): RetraitDEffets {
  if (extended) {
    for (const e of offre.effets) {
      e.awaitingExtension = undefined;
      e.duration = { scale: 'rounds', left: 1 };
    }
    return { journal: offre.effets.map((e) => entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), effetActif: sourceDuLot(e), valeur: 0, duree: { rounds: 1 } })), echus: [] };
  }
  const porte: Applique = []; // États PORTÉS par les effets gelés (#1695) : leur départ se dit au même journal
  const echus = removeActiveEffects(c, (x) => offre.effets.includes(x), porte, cat);
  return { journal: [...echus.map((x) => finDEffet(c, x)), ...porte], echus };
}

/** Le début ou la fin d'un Turn de `parId`, joué ou sauté, ou sa sortie de l'ordre du Round (`sortie`) : les effets de `c`
 *  comptés à ce moment de son Turn en passent un (`tickTurn`), ou tous, et échoient au dernier.
 *  CRB 021 l.63 ; CRB 071 l.219 */
export function ecoulerLeTourDe(c: Combatant, parId: string, moment: 'debut' | 'fin' | 'sortie', cat: Catalogue = catalogueDuProcessus()): RetraitDEffets {
  if (!c.activeEffects?.some((e) => e.duration.scale === 'tours' && e.duration.par === parId)) return { journal: [], echus: [] };
  const ecoule = quiSEcoule(c); // ADE3 47 l.57
  for (const e of c.activeEffects) {
    if (ecoule.effet(e)) e.duration = moment !== 'sortie' ? tickTurn(e.duration, parId, moment) : e.duration.scale === 'tours' && e.duration.par === parId ? { ...e.duration, left: 0 } : e.duration;
  }
  const porte: Applique = [];
  const { echus } = echoirLesEffets(c, (e) => e.duration.scale === 'tours' && e.duration.left <= 0, porte, cat);
  return { journal: [...echus.map((e) => finDEffet(c, e)), ...porte], echus };
}

/** Les effets de `c` que lèvera une Pénitence achevée, ou plusieurs. LDB 40 l.75-85 */
export const effetsAPenitence = (c: Pick<Combatant, 'activeEffects'>): ActiveEffect[] =>
  (c.activeEffects ?? []).filter((e) => e.duration.scale === 'penitences');

/** Une Pénitence que `c` achève : chaque effet à cette échéance en passe une (`tickPenitence`) et échoit à la dernière.
 *  LDB 40 l.78, l.82-83 */
export function acheverUnePenitence(c: Combatant, cat: Catalogue): RetraitDEffets {
  for (const e of effetsAPenitence(c)) e.duration = tickPenitence(e.duration);
  const porte: Applique = [];
  const { echus } = echoirLesEffets(c, (e) => e.duration.scale === 'penitences' && e.duration.left <= 0, porte, cat);
  return { journal: [...echus.map((e) => finDEffet(c, e)), ...porte], echus };
}

/**
 * Décrément des DURÉES à la frontière de Round — SOURCE UNIQUE (effets magiques temporisés, États de
 * sort, contrecoups d'incantation en Rounds, réserve de Focalisation aboutie) : un SEUL point décrémente les
 * `roundsLeft`, appelé par `endOfRound` (hook `end-of-round`, order 10, après les ops récurrentes).
 * L'État à durée dont l'entrée déclare `aLEcheance` rend sa fin parmi les effets échus.
 * RNG-FREE (décrément + filtre + retraits) → n'altère pas le flux déterministe.
 * Rejoué hors combat par `outOfCombatUpkeep` (les durées en Rounds tickent aussi à l'horloge).
 */
export function tickDurations(c: Combatant, cat: Catalogue = catalogueDuProcessus()): RetraitDEffets {
  const log: EntreeDuJournal[] = [];
  let echus: ActiveEffect[] = [];
  const suspendu = tempsSuspendu(c), ecoule = quiSEcoule(c); // ADE3 47 l.57
  // Effets magiques temporisés (Bénédictions, Sorts de bonus) : décrément des durées en Rounds.
  // `tickRound` n'agit que sur l'échelle `rounds` ; les durées d'horloge/permanentes sont inertes ici
  // (les premières sont purgées par l'horloge `purgeClockEffects`).
  if (c.activeEffects?.length) {
    for (const e of c.activeEffects) if (!e.awaitingExtension && ecoule.effet(e)) e.duration = tickRound(e.duration);
    for (const e of c.activeEffects) if (e.roundsDepuisLaPose != null && ecoule.effet(e)) e.roundsDepuisLaPose++;
    // PDTC 35 l.13
    for (const e of c.activeEffects) if (e.regimeDeRelance?.jouee) e.regimeDeRelance = { ...e.regimeDeRelance, jouee: undefined };
    // HEPG 42 l.111
    for (const e of c.activeEffects) if (e.degatsParRound) e.effects = e.effects?.map((x) => ({ ...x, flow: reecrireLesOps(x.flow, (o) => (o.op === 'wounds' ? { ...o, amount: { sum: [o.amount, e.degatsParRound!] } } : o)) }));
    // AA 08 l.236
    for (const e of c.activeEffects) if (e.tantQue && e.duration.scale === 'rounds' && e.duration.left <= 0 && causeDure(c, e.tantQue)) e.duration = { scale: 'rounds', left: 1 };
    // LDB 47 l.311 ; LRCC 23 l.107
    const porte: Applique = []; // l'effet se dissipe D'ABORD au journal, les États qu'il portait partent ENSUITE (#1695)
    echus = echoirLesEffets(c, (e) => e.duration.scale === 'rounds' && e.duration.left <= 0, porte, cat).echus;
    for (const e of echus) log.push(finDEffet(c, e));
    log.push(...porte);
  }
  // CRB 038 l.155
  for (const x of inscriptible(c).conditions) {
    if (!ecoule.etat(x)) continue;
    for (const p of x.pionsLies ?? []) if (p.roundsLeft != null) p.roundsLeft--;
    if (x.roundsDepuisLaPose != null) x.roundsDepuisLaPose++; // CRB 042 l.73
  }
  retirerLesPions(c, (p) => p.roundsLeft != null && p.roundsLeft <= 0, log, cat);
  // États à DURÉE posés par un sort (« qui dure N Rounds ») : décrément, dissipation à 0.
  if (c.conditions.some((x) => x.roundsLeft != null)) {
    for (const x of inscriptible(c).conditions) if (x.roundsLeft != null && ecoule.etat(x)) x.roundsLeft -= 1;
    const echu = (x: ConditionInstance) => x.roundsLeft != null && x.roundsLeft <= 0;
    differerReveilDuDormeur(c, echu, cat);
    // EDOC 07 l.280, l.284
    for (const { id } of c.conditions.filter(echu)) {
      const etat = entreeDe('etats', id, cat);
      if (etat?.aLEcheance) echus.push({ label: etat.label, bonus: 0, duration: { scale: 'rounds', left: 0 }, source: { kind: 'etat', id }, flowAtExpiry: etat.aLEcheance });
    }
    log.push(...purgerLesEtats(c, echu, cat));
  }
  // Contrecoups d'incantation à durée en Rounds (tables d'Imparfaites/Colère, LDB 46/40).
  if (!suspendu && c.castPenalties?.some((p) => p.roundsLeft != null)) {
    for (const p of c.castPenalties) if (p.roundsLeft != null) p.roundsLeft -= 1;
    const done = c.castPenalties.filter((p) => p.roundsLeft != null && p.roundsLeft <= 0);
    for (const p of done) log.push(finDEffet(c, p));
    c.castPenalties = c.castPenalties.filter((p) => !(p.roundsLeft != null && p.roundsLeft <= 0));
  }
  // Réserve de Focalisation aboutie (`roundsDeReserveAboutie`). LDB 46 l.130, l.136
  if (!suspendu && c.focus?.roundsLeft != null) {
    if (c.focus.roundsLeft > 1) c.focus.roundsLeft -= 1;
    else {
      log.push({ sorte: 'focalisation', lanceur: nomDe(c), sort: { id: c.focus.spell }, issue: { genre: 'perdue', dr: c.focus.dr } });
      c.focus = undefined;
    }
  }
  // Un effet qui vient d'EXPIRER peut avoir porté (ou levé) un fait source d'État dérivé : la fenêtre de
  // Détermination de LDB 20 l.170 se referme ici, et l'État repart. Point d'appel de la frontière de
  // Round (`endOfRound` chaîne ici) ET de toute expiration en Rounds — jamais une copie de la logique.
  log.push(...syncDerivedConditions(c, cat));
  return { journal: log, echus };
}

/** Retire de `c` les États que chaque Round passé hors combat lui ôte sans Test, comme au bout d'une journée. #6156 */
export function epuiserLesRoundsHorsCombat(c: Combatant, cat: Catalogue): Applique {
  const passe = ({ id }: ConditionInstance): boolean => (entreeDe('etats', id, cat)?.effects ?? []).some(({ trigger, flow }) =>
    trigger === 'onRoundEnd' && flow.kind === 'si' && flowLitLaCondition(flow, 'roundDeCombat') && evalCondition(flow.condition, { flags: {}, gameTime: 0, roundDeCombat: false }, cat)
    && flowPorteUneOp(flow.alors, (op) => op.op === 'removeCondition' && op.id?.id === id));
  return c.conditions.filter(passe).flatMap(({ id }) => retirerLEtat(c, id, 'tous', cat));
}

/** Ce que teste la nuit d'un Personnage aux Cauchemars. LDB 21 l.95 */
export const TEST_DES_CAUCHEMARS: TestDesigne = { skill: { id: 'calme' } };

const seuilHemorragique = 10;

/** CRB 042 l.55. Le dernier des trois faits déclenche la mort, quel que soit leur ordre. */
export function hemorragieImmediate(c: Combatant, cat: Catalogue): boolean {
  if (c.dead || c.outOfRencontre) return false;
  if (c.mortEnSuspens?.cause.genre === 'hemorragie') return true;
  return c.wounds?.current === 0 && pionsPortes(c, COND.hemorragique) >= seuilHemorragique
    && porteEtat(c, COND.inconscient) && regimeDesBlessures(cat).regime === 'crb' && !hasActiveFlag(c, 'mortSuspendue');
}

/** CRB 042 l.55. Avec Destin, le balayage de la résolution offre le choix avant de constater la mort. */
function resoudreHemorragieImmediate(c: Combatant, sortie: Applique, cat: Catalogue): void {
  if (!hemorragieImmediate(c, cat)) return;
  const auteur = sourceDeLEtat(c, COND.hemorragique);
  if ((c.fate ?? 0) > 0) c.mortEnSuspens ??= { cause: { genre: 'hemorragie' }, auteur };
  else constaterDeces(c, { genre: 'hemorragie' }, auteur, sortie, cat);
}

/** Un dé d'agonie (`deDAgonie`) attend `c` à la fin du Round. AA 07 l.7 ; LDB 16 l.105 ; #2915 */
export function saigneAuRound(c: Readonly<Combatant>): boolean {
  return !c.dead && !c.outOfRencontre && !tempsSuspendu(c) && pionsPortes(c, COND.hemorragique) > 0 && porteEtat(c, COND.inconscient);
}

/** Le dé que l'agonie de `c` lui doit à la fin du Round, et le `seuil` jusqu'où il tue ; `undefined` s'il n'en doit aucun,
 *  sa mort immédiate comprise. LDB 16 l.105 ; AA 07 l.7 ; ISS 14 l.31 ; CRB 042 l.55 */
export function deDAgonie(c: Readonly<Combatant>, cat: Catalogue = catalogueDuProcessus()): { spec: DiceSpec; seuil: number } | undefined {
  if (!saigneAuRound(c) || hemorragieImmediate(c, cat)) return undefined;
  const n = pionsPortes(c, COND.hemorragique);
  if (regimeDesBlessures(cat).regime !== 'crb') return { spec: DE_CENT, seuil: 10 * n };
  return c.wounds.current > 0 || n >= seuilHemorragique ? undefined : { spec: DE_DIX, seuil: n };
}

/** Le dé d'agonie de `c` tombé à `de` contre `seuil` (`deDAgonie`) : la mort qu'il décide, laissée à l'appelant, sinon la
 *  coagulation ou la mort suspendue, qu'il applique et dit. LDB 16 l.105 ; AA 07 l.7 ; ISS 14 l.31 ; CRB 042 l.55 */
export function lireLeDeDAgonie(c: Combatant, de: number, seuil: number, cat: Catalogue = catalogueDuProcessus()): { mort: boolean; applique: Applique } {
  const { regime } = regimeDesBlessures(cat);
  const coagulation = regime === 'crb' ? de === DE_DIX.sides : isDoubleRoll(de);
  const mortel = de <= seuil && (!coagulation || regime === 'aa');
  if (mortel && !hasActiveFlag(c, 'mortSuspendue')) return { mort: true, applique: [] };
  return {
    mort: false,
    applique: [
      ...(mortel ? [entreeDeFait(c, { genre: 'mortSuspendue', cible: c.id, camp: campOf(c), cause: 'hemorragie', valeur: 0 })] : []),
      ...(coagulation ? retirerLEtat(c, COND.hemorragique, 1, cat) : []),
    ],
  };
}

/** LDB 18 l.42-46 ; AA 07 l.65-67 ; CRB 038 l.96-98 ; MDG 13 l.654 ; MSRC 07 l.74 ; EDOC 07 l.334. */
export function usesSuddenDeath(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (estUnHeros(c) || campOf(c) === 'groupe') return false; // LDB 18 l.46 (PJ ; adversaires) ; AA 07 l.67
  if (isInanimate(c)) return false;
  const mode = regle('combat-mort-subite', cat);
  if (mode === 'off') return false;
  const { regime } = regimeDesBlessures(cat);
  // AA 07 l.67 écarte le porteur des figurants. CRB 038 l.98 l'exclut même en mode « tous ».
  const protegeParTalent = regime === 'crb' || (regime === 'aa' && mode === 'figurants');
  if (protegeParTalent && featureLevel(c, 'exclutMortSubite', cat) > 0) return false;
  return mode === 'tous' || regime === 'aa' || !c.important; // LDB 18 l.46
}

/** Mort subite qui met hors de combat à 0 Blessure, sans Inconscient : `aa` seulement (AA 07 l.65). En
 *  `ldb`, la sortie passe par le dépassement (LDB 18 l.46), qui pose l'Inconscient. */
export function horsDeCombatParMortSubite(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!c.wounds && c.wounds.current <= 0 && regimeDesBlessures(cat).regime === 'aa' && usesSuddenDeath(c, cat);
}

/** Terrassé : mort, ou Inconscient, ou figurant sorti par la Mort Subite, ou COQUE coulée, ou objet noté BE et B brisé à 0
 *  Blessure (EDO 11 l.89-95), ou objet INERTE détruit, que nulle Blessure n'abat, ou
 *  créature dont un Trait porte `horsDeCombatAZero` à 0 Blessure (LDB 85 l.98 ; CRB 115 l.88, l.362). Un héros à 0 PB reste actif (À Terre) — pas
 *  terrassé (LDB 18 l.15). Une Structure ou une coque à 0 reste en jeu (AA 10 l.114, MDG 13 l.654, MSRC 07 l.74). */
export function estTerrasse(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (c.dead || c.inert) return c.dead === true;
  if (isVehicle(c)) return ETATS_HORS_DE_COMBAT.vehicule.some((id) => porteEtat(c, id)); // MDG 13 l.672 ; EER 014 l.109
  if (isObjet(c)) return c.wounds.current <= 0;
  return porteEtat(c, ETATS_HORS_DE_COMBAT.personne) || horsDeCombatParMortSubite(c, cat)
    || (c.wounds?.current <= 0 && traitCapability(c.traits, 'horsDeCombatAZero', cat)); // LDB 85 l.98 ; CRB 115 l.88, l.362
}

/** Hors de combat : sorti de la rencontre, sa mort en suspens, ou terrassé. LDB 17 l.29 */
export function isOutOfAction(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return c.outOfRencontre === true || !!c.mortEnSuspens || estTerrasse(c, cat);
}

/** Nulle attaque ne peut prendre `c` pour cible : un Trait le dit, ou son temps est suspendu. VDM 09 l.433 ; ADE3 47 l.57 */
export const inattaquable = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean => traitCapability(c.traits, 'inattaquable', cat) || tempsSuspendu(c);

/** `x` peut-il prendre `cible` pour cible d'une attaque : un adversaire en jeu (`campOf`), ou un combattant que vise sa pulsion
 *  (`pulsion` : `ciblesDePulsion`), qu'aucune capacité ne rend inattaquable et qu'il aperçoit (`apercoit`). LDB 21 l.21 ; VDM 09 l.433 */
export function peutPrendrePourCible(x: Combatant, cible: Combatant, cat: Catalogue = catalogueDuProcessus(), pulsion: readonly Pick<Combatant, 'id'>[] = []): boolean {
  return (campOf(cible) !== campOf(x) || pulsion.some((c) => c.id === cible.id)) && !isOutOfAction(cible, cat) && !inattaquable(cible, cat)
    && apercoit(x, cible, cat, 'adversaire');
}

/** La primitive de bascule : `geste` joué sur `c` ; s'il le met hors de combat (`isOutOfAction`) ou à 0 Blessure, `auteur` en est
 *  l'auteur (`misHorsDeCombatPar`), `null` quand le chemin n'en a pas, et `source`, à 0 Blessure, en est la
 *  cause (`reduitAZero`). #5347 ; #5578 ; EDOC 13 l.443 */
export function basculerHorsDeCombat<T>(c: Combatant, auteur: string | null, geste: () => T, cat: Catalogue = catalogueDuProcessus(), { cause, source }: { cause?: 'maladresseDeSoin'; source?: EffectSource } = {}): T {
  const avant = isOutOfAction(c, cat);
  const pb = c.wounds?.current;
  const issue = geste();
  if (pb != null && c.wounds.current < pb) delete c.soinJusqua; // LDB 43 l.20
  // CRB 038 l.31. Toute perte effective expose une fois dans la journée, même sans Critique.
  if (pb != null && c.wounds.current < pb && !isInanimate(c) && plaiesOuvertesActives(cat)
    && !traitCapability(c.traits, 'etatsDeSourceMagique', cat)) c.plaieOuverte = true; // VDM 13 l.518
  // CRB 038 l.17. Les coups et les pertes hors attaque passent tous par la bascule.
  // Une scène ou un combat sans perte ne rend pas un jet déjà consommé.
  if (!cause && pb != null && c.wounds.current < pb && !c.perteDePBDansLaRencontre && regimeDesBlessures(cat).regime === 'crb') {
    c.soinRencontreUtilise = false;
    if (c.perteDePBDansLaRencontre === false) c.perteDePBDansLaRencontre = true;
  }
  if (!avant && (isOutOfAction(c, cat) || (pb != null && pb > 0 && c.wounds.current <= 0))) c.misHorsDeCombatPar = auteur;
  if (pb != null && pb > 0 && c.wounds.current <= 0) c.reduitAZero = source ? { source: structuredClone(source) } : {}; // #2097
  return issue;
}

/** La source de l'État `inst` : l'auteur de l'instance, ou celui du dernier pion encore présent qui en nomme un. #5347 */
const sourceDeLInstance = (inst: ConditionInstance | undefined): string | null =>
  inst?.sourceId ?? inst?.pionsLies?.flatMap(({ entrave }) => entrave?.sourceId ?? []).pop() ?? null;

/** Les auteurs des États de `c` sous lesquels le frapper est un délit (`delitDeLeFrapper`), `null` pour celui qui n'en nomme pas.
 *  LDB 43 l.281 */
export const auteursDeSaVulnerabilite = (c: Combatant, cat: Catalogue): (string | null)[] =>
  c.conditions.filter((x) => entreeDe('etats', x.id, cat)?.delitDeLeFrapper).map(sourceDeLInstance);

/** La source de l'État `id` que `c` porte (`sourceDeLInstance`), `null` sans source. #5347 */
export const sourceDeLEtat = (c: Combatant, id: ConditionId): string | null => sourceDeLInstance(c.conditions.find((x) => x.id === id));

/** L'Inconscient posé par `auteur` seulement s'il est absent, sans toucher au pion déjà porté : #5693. */
export function poserInconscientSiAbsent(c: Combatant, auteur: string | null, cat: Catalogue = catalogueDuProcessus()): Applique {
  return porteEtat(c, COND.inconscient) ? [] : poserLEtat(c, COND.inconscient, 1, cat, { auteur });
}

/** La sortie vivante de la rencontre, pour `raison`, par `auteur`, émise dans `a` : LDB 17 l.31 ; #215 ; #237. */
export function sortirDeLaRencontre(c: Combatant, raison: RaisonDuRetrait, auteur: string | null, a: Applique, cat: Catalogue = catalogueDuProcessus()): void {
  basculerHorsDeCombat(c, auteur, () => { c.outOfRencontre = true; c.exitReason = raison; }, cat);
  a.push(entreeDeFait(c, { genre: 'presence', cible: c.id, camp: campOf(c), raison, valeur: -1 }));
}

/** `c` a-t-il quitté la rencontre debout : en fuyant, ou à la poursuite de qui fuyait ? LDB 15 l.88-94 ; CRB 032 l.79-126 */
export const partiDebout = (c: Pick<Combatant, 'exitReason'>): boolean => c.exitReason === 'fuite' || c.exitReason === 'poursuite';

/** `c` est-il hors du jeu pour un temps (op `retirerDuJeu`) ? VDM 09 l.382 */
export const absentDuMonde = (c: Pick<Combatant, 'exitReason'>): boolean => c.exitReason === 'horsDuMonde';

/** `c`, hors du jeu, y revient-il en Rounds ou à la fin d'un tour : la rencontre l'attend. VDM 09 l.384-390 */
export const reviendraDansLaRencontre = (c: Pick<Combatant, 'exitReason' | 'activeEffects'>): boolean =>
  absentDuMonde(c) && !!c.activeEffects?.some((e) => e.retireDuJeu && (e.duration.scale === 'rounds' || e.duration.scale === 'tours'));

/** Le retour dans la rencontre de qui en était sorti vivant (`sortirDeLaRencontre`). MDG 13 l.672 ; LDB 15 l.94 */
export function rentrerDansLaRencontre(c: Combatant): void {
  c.outOfRencontre = false;
  c.exitReason = undefined;
  c.misHorsDeCombatPar = undefined;
}

/** Limite de Blessures Critiques actives (`inDeathCondition`). LDB 18 l.34. */
export function limiteDeCritiques(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return bonus(effectiveChar(c, 'endurance', cat));
}

/** Condition de mort lente : LDB 18 l.34, l.346 */
export function inDeathCondition(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (c.dead || c.outOfRencontre || hasActiveFlag(c, 'mortSuspendue')) return false; // ISS 14 l.31
  if (c.suffocationCountdown != null && c.suffocationCountdown <= 0) return true;
  if (regimeDesBlessures(cat).regime === 'crb') return c.roundsAvantMortParCritiques === 0;
  return !!c.criticalWounds && aaDeathByCriticalCount(porteEtat(c, COND.inconscient), c.wounds.current, c.criticalWounds, limiteDeCritiques(c, cat));
}

/** La cause d'une mort lente (`inDeathCondition`). LDB 18 l.34, l.346 */
export const causeDeLaMortLente = (c: Combatant): Extract<CauseDuDeces, { genre: 'agonie' | 'suffocation' }> =>
  (c.suffocationCountdown != null && c.suffocationCountdown <= 0 ? { genre: 'suffocation' } : { genre: 'agonie' });

/** LDB 18 l.15 ; LDB 16 l.105 ; AA 07 l.5 ; AA 10 l.114 ; MDG 13 l.654 ; EW 19 l.122. */
export function applyZeroWounds(c: Combatant, auteur: string | null, a: Applique, cat: Catalogue = catalogueDuProcessus(), source?: EffectSource): void {
  if (c.wounds.current > 0) return;
  if (isInanimate(c)) {
    const etat = isVehicle(c) ? tableDeLaCoque(c, cat)?.etatAZero?.id : undefined;
    if (etat && !porteEtat(c, etat)) a.push(...poserLEtat(c, etat, 1, cat, { auteur }));
    return;
  }
  const { tablesDuCoeur, regime } = regimeDesBlessures(cat);
  // CRB 038 l.9 et l.96-98 ; CRB 042 l.53-55.
  if (REGIMES_DE_CRITIQUE[tablesDuCoeur].aZero === 'critiquesSeules') {
    if (regime === 'crb') {
      resoudreHemorragieImmediate(c, a, cat);
      if (!c.dead && c.wounds.current <= 0 && usesSuddenDeath(c, cat)) appliquerMortSubite(c, auteur, a, cat, source);
    }
    return;
  }
  const aTerre = c.conditions.find((x) => x.id === COND.aTerre);
  if (aTerre) lierLePionUnique(aTerre, undefined, true);
  else a.push(...poserLEtat(c, COND.aTerre, 1, cat));
  if (pionsPortes(c, COND.hemorragique) > 0 && regime === 'ldb') a.push(...poserInconscientDeSaignement(c, auteur, cat));
}

/** Les faits d'État que `poser` a produits sur `c`, pour les États `ids` : la variation de leurs pions, sans ligne. */
function faitsDesPoses(c: Combatant, ids: readonly ConditionId[], poser: () => void): FaitDEtat[] {
  const avant = ids.map((id) => pionsPortes(c, id));
  poser();
  return ids.flatMap((id, i): FaitDEtat[] => {
    const valeur = pionsPortes(c, id) - avant[i];
    return valeur ? [{ genre: 'etat', cible: c.id, camp: campOf(c), id, valeur }] : [];
  });
}

/** Reprendre connaissance (LDB 18 l.15), sauf verrou (LDB 16 l.105) : émet dans `a` le fait `inconscient` retiré, puis
 *  ses suites. SOURCE UNIQUE du réveil par les PB (soin `applyHealWounds`, repos `applyRecoveryDay`). */
export function reprendreConnaissance(c: Combatant, a: Applique, source: SourceDuFait | undefined, cat: Catalogue = catalogueDuProcessus()): void {
  const inc = c.conditions.find((x) => x.id === COND.inconscient);
  if (!inc || isConditionLocked(inc, c, cat)) return;
  if ((inc.roundsLeft != null || inc.untilTime != null) && regimeDesBlessures(cat).regime === 'crb') return;
  a.push(...retirerLEtat(c, COND.inconscient, inc.value, cat, source));
}

/** Verrou de l'Inconscient d'un porteur d'Hémorragique : LDB 16 l.105 ; AA 07 l.7. */
const VERROU_DU_SAIGNEMENT: ConditionLocks = { lockedUntil: { kind: 'compare', subject: { who: 'target', etat: COND.hemorragique }, op: '==', value: 0 } };

/** LDB 16 l.105 ; AA 07 l.5, l.7. */
export function poserInconscientDeSaignement(c: Combatant, auteur: string | null, cat: Catalogue = catalogueDuProcessus()): Applique {
  const crb = regimeDesBlessures(cat).regime === 'crb';
  if (crb && porteEtat(c, COND.inconscient)) return [];
  return poserLEtat(c, COND.inconscient, 1, cat, { auteur, pose: { ...(!crb && VERROU_DU_SAIGNEMENT), causeDInconscience: 'hemorragie' } });
}

/** Ôte à `c` jusqu'à `n` Blessures, de ces Types de Dégâts, et relève celles que le feu prend (`wounds.deFeu`) : SEULE écriture d'une
 *  perte, commune au coup (`preEncaisser`, noyau) et à `loseWounds`. Rend les Points réellement perdus. LDB 85 l.298 ;
 *  CRB 115 l.202 */
export function oterLesBlessures(c: Combatant, n: number, auteur: string | null, types: readonly string[], cat: Catalogue, bascule?: Parameters<typeof basculerHorsDeCombat>[4]): number {
  const perdues = Math.max(0, Math.min(n, c.wounds.current));
  const deFeu = blessuresDeFeu(c) + (estDeFeu(types, cat) ? perdues : 0);
  basculerHorsDeCombat(c, auteur, () => {
    c.wounds.current -= perdues;
    if (deFeu) c.wounds.deFeu = deFeu;
  }, cat, bascule);
  return perdues;
}

/** Perte de Blessures : LDB 18 l.13, l.15 ; LDB 14 l.219 ; AA 11 l.44. Rend les PB réellement perdus et émet dans `a`,
 *  dans l'ordre, le fait de Blessures de la perte réelle, celui de l'Avantage perdu, puis ceux des États posés à 0 PB.
 *  `mitigation` : ce que la perte a déduit ; `null` pour un coup d'arme, qui l'a déjà compté. `types` : ceux de ses Dégâts. Rien ne
 *  blesse, même par magie, qui nullifie tout sans exception (`incomingDamageNullified`). */
export function loseWounds(
  c: Combatant, amount: number, auteur: string | null, a: Applique, mitigation: MitigationDesBlessures | null,
  cat: Catalogue = catalogueDuProcessus(), cause?: 'maladresseDeSoin', source?: SourceDuFait, types: readonly string[] = [],
): number {
  if (amount <= 0 || c.wounds.current <= 0 || incomingDamageNullified(c, undefined, cat)) return 0; // VDM 11 l.509
  const perdues = oterLesBlessures(c, amount, auteur, types, cat, { cause, source: source?.entite });
  a.push(entreeDeFait(c, { genre: 'blessures', cible: c.id, camp: campOf(c), valeur: -perdues, ...(mitigation ? { mitigation } : {}) }, source));
  const perte = elanDe(c) !== 0 && !groupAdvantage(cat) ? perdreLElan(c, 'tout', 'degats', cat, auteur) : null; // LDB 14 l.219 ; CRB 037 l.17
  if (perte) a.push(entreeDeFait(c, perte));
  if (c.wounds.current <= 0 && !c.dead) applyZeroWounds(c, auteur, a, cat, source?.entite);
  onWoundsLost?.(c, perdues, types);
  return perdues;
}

/** La perte hors coup qui ne compte aucune Blessure critique : une prévision, une coque, une armée, les ops propres d'une
 *  Blessure critique (LDB 18 l.53), une chute à 0 sans Coup critique (CRB 037 l.57-59, l.65-67). */
export const perteSansCritique = (cat: Catalogue): NonNullable<OpsCtx['onPerteHorsCoup']> =>
  (cible, { blessures, auteur, mitigation, source, touche, types = touche && typesDeLArme(touche.arme, cat) }, sortie) => loseWounds(cible, blessures, auteur, sortie, mitigation, cat, undefined, source, types);

/** Recale les Blessures de `c` sur leur maximum dérivé (`blessuresReconciliees`), SEULE porte d'un écrivain en jeu :
 *  les Points courants qu'une baisse du maximum emporte sont une perte, dite et réglée par `loseWounds` dans `a`.
 *  LDB 48 l.27, LDB 18 l.15 */
export function reconcilierLesBlessures(c: Combatant, a: Applique, cat: Catalogue = catalogueDuProcessus()): void {
  const avant = c.wounds.current;
  const w = blessuresReconciliees(c, cat);
  if (w.current >= avant || incomingDamageNullified(c, undefined, cat)) {
    c.wounds = w;
    return;
  }
  c.wounds = { ...w, current: avant };
  loseWounds(c, avant - w.current, null, a, null, cat);
}

/** Passer de `avant` à `apres` Rounds à 0 Blessure, au-delà de la `limite`, pose-t-il l'Inconscient de `c` : au
 *  franchissement, ou quand il lui manque. LDB 18 l.15 ; LDB 16 l.115 */
export function inconscientAuSeuil(c: Readonly<Combatant>, avant: number, apres: number, limite: number): boolean {
  return apres > limite && (avant <= limite || !porteEtat(c, COND.inconscient));
}

/** Upkeep de mort à la fin de `rounds` Rounds, émis dans `a` : LDB 18 l.15 ; LDB 16 l.115 ; MDG 13 l.654, l.672. */
export function tickDeath(c: Combatant, a: Applique, cat: Catalogue = catalogueDuProcessus(), rounds = 1): void {
  if (c.dead || c.outOfRencontre || isInanimate(c) || tempsSuspendu(c)) return; // #1595 c.6219992594 (S1) ; MDG 13 l.654, l.672
  const { tablesDuCoeur, regime } = regimeDesBlessures(cat);
  if (REGIMES_DE_CRITIQUE[tablesDuCoeur].aZero === 'critiquesSeules') {
    // CRB 038 l.9 et l.92
    if (regime === 'crb' && c.roundsAvantMortParCritiques != null) c.roundsAvantMortParCritiques = Math.max(0, c.roundsAvantMortParCritiques - rounds);
    return;
  }
  if (c.wounds.current > 0) {
    c.roundsAtZero = 0;
    return;
  }
  const avant = c.roundsAtZero ?? 0;
  const limite = limiteDeCritiques(c, cat);
  c.roundsAtZero = avant + rounds;
  if (inconscientAuSeuil(c, avant, c.roundsAtZero, limite)) {
    a.push(...poserLEtat(c, COND.inconscient, 1, cat, { auteur: null })); // LDB 18 l.15 ; LDB 16 l.115
  }
}
