/**
 * États (conditions) — Livre de base, chapitre « États ».
 * Gestion minimale pour le combat tactique : ajout, empilement, retrait.
 */
import { groupMatch, groupesDe } from './groups';
import { solderLesCritiques } from './suiviDesCritiques';
import { elanDe, perdreLElan } from './elan';
import { traitCapability } from './traits/dispatch';
import { manqueDAir, suffocationTick } from './suffocation';
import { regimeDesBlessures } from './regimeDesBlessures';
import { constaterDeces } from './fortune';
import type { FabriqueDId } from './fabriqueDId';
import {
  Combatant,
  ActiveEffect,
  ConditionInstance,
  effectRef,
  type ConditionLocks,
  type CauseDuDeces,
  type EffectSource,
} from './types';
import { evalCondition } from './conditionsDuFlux';
import { flowLitLaCondition, reecrireLesOps } from './marcheDuFlux';
import { flowPorteUneOp } from './flowCore';
import { tickPenitence, tickRound, tickTurn, type Duration } from './duration';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { depenseOfferteDe, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { t } from '../i18n';
import { type Applique, type DureeDuFait, type MitigationDesBlessures, entreeDeFait, sourceDuLot } from './faits';
import { campOf } from './relations';
import { groupAdvantage } from './advantagePool';
import { blessuresDeFeu, blessuresReconciliees, poserLesBlessures, caracteristiqueAbsente } from './characteristics';
import { estDeFeu, typesDeLArme } from './typesDeDegats';
import { DE_CENT, DE_DIX, type DiceSpec } from './dice';
import { annulateurDeSequelles, causeDure, passiveMods, leverLesSequellesPassageres, passifsSubis } from './trauma';
import { incomingDamageNullified } from './mitigation';
import { effetsAgissants, memeSource, quiSEcoule, suiviDeLaSuspension, suspendLeTemps, tempsSuspendu } from './suspension';
import { apercoit } from './perception';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { type ResolveWindow, resolveWindowDuration } from './ops/formules';
import { applyOps } from './ops';
import type { CodexTarget } from './ruleRefs';
import { isDoubleRoll } from './tests';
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
import { changerLesAfflictions, restoreSuppressedPsych } from './psychology';
import { etatsQuiAgissent, hasActiveFlag } from './activeFlags';
import { applyActiveEffect } from './effetsActifs';
import { isFromSpell } from './dispel';
import { isVehicle } from './coque';
import { tableDeLaCoque } from './shipBuild';
 // cycle runtime (healing→conditions) : appelé à la dépense, jamais à l'init
// cycle runtime (structures→capabilities→disease→conditions) : appelés à la lecture d'un combattant, jamais à l'init
import { isInanimate } from './structures';
 // cycle runtime (magic→combat→conditions) : appelé à la lecture de la Mort subite, jamais à l'init
import { aaDeathByCriticalCount, REGIMES_DE_CRITIQUE } from './critical';

// Le convertisseur UNIQUE `PassiveMod` → composante nommée (`passivePartLine`) vit dans `trauma.ts`,
// avec le collecteur qui produit ces `PassiveMod` : les DEUX canaux (`skillMod`/`testMod` ici,
// `charMod` là-bas) le lisent sans cycle d'import. Ré-exporté pour ses consommateurs.
import { passivePartLine } from './trauma';
import { nomDe } from './nom';
import { type EntreeDuJournal, type SourceDuFait } from './journal';
import { type RaisonDuRefus } from './raisonsDuRefus';
import {
  amorcerLaMortParCritiques,
  basculerHorsDeCombat,
  differerReveilDuDormeur,
  faitsDesPoses,
  hemorragieImmediate,
  immuniseALEtat,
  isOutOfAction,
  lierLePionUnique,
  limiteDeCritiques,
  porteEtat,
  poserEtat,
  poserLEtat,
  purgerEtats,
  raisonVerrouEtat,
  resoudreHemorragieImmediate,
  retireEtat,
  retirerLesPions,
  retirerLEtat,
  seuilHemorragique,
  soinDeDetermination,
  sourceDeLInstance,
  usesSuddenDeath,
  memeProvenance,
} from './poseDesEtats';
import { etatNonCumulable, exigerUnEtatCompte, inscriptible, onWoundsLost, pionsPortes, type PorteurDEtats } from './pionsDEtat';
import { COND } from './etatsNommes';
import type { RaisonDuRetrait } from './raisonsDePresence';

/** Tous les Points de Blessure de `c` au-delà de `reste` perdus d'un coup, par `auteur`, et le fait de cette perte dans `log`. LDB 16 l.113 ;
 *  LDB 18 l.44, l.46 ; LRCC 23 l.301 */
export function viderLesBlessures(c: Combatant, auteur: string | null, log: EntreeDuJournal[], cat: Catalogue, source?: EffectSource, reste = 0): void {
  const perdues = Math.max(0, c.wounds.current - reste);
  basculerHorsDeCombat(c, auteur, () => poserLesBlessures(c, { ...c.wounds, current: c.wounds.current - perdues }), cat, { source });
  if (perdues > 0) log.push(entreeDeFait(c, { genre: 'blessures', cible: c.id, camp: campOf(c), valeur: -perdues }));
}

/** Mort subite au dépassement (LDB 18 l.44 et l.46) ou dès zéro (AA 45 l.43 ; CRB 038 l.96-98) : la mort de qui porte
 *  `Combatant.meurtSubitement`, l'Inconscient des autres. */
export function appliquerMortSubite(target: Combatant, auteur: string | null, log: EntreeDuJournal[], cat: Catalogue = catalogueDuProcessus(), source?: EffectSource): void {
  if (target.dead || target.outOfRencontre) return;
  viderLesBlessures(target, auteur, log, cat, source);
  if (target.meurtSubitement && !hasActiveFlag(target, 'mortSuspendue')) {
    constaterDeces(target, auteur === null ? { genre: 'effet', ...(source && { source }) } : { genre: 'coup', assaillantId: auteur, ...(source && { source }) }, auteur, log, cat);
    return;
  }
  log.push(...poserInconscientSiAbsent(target, auteur, cat));
}

/** La purge des États de `c` que `pred` désigne (`purgerEtats`) : le fait de chaque État sorti tout entier, puis les
 *  suites de sortie. */
export function purgerLesEtats(c: Combatant, pred: (x: ConditionInstance) => boolean, cat: Catalogue): Applique {
  const suites: Applique = [];
  const faits = faitsDesPoses(c, c.conditions.filter(pred).map((x) => x.id), () => purgerEtats(c, pred, suites, cat));
  return [...faits.map((f) => entreeDeFait(c, { ...f, tous: true })), ...suites];
}

/** Les États de `c` reconstruits d'une image `etats` qui les a déjà dits : ni geste, ni fait, ni réaction. Réciproque
 *  des portes de pose et de retrait, comme `reposerLesEffetsActifs` l'est de `removeActiveEffects`. */
export function projeterLesEtats(c: PorteurDEtats, etats: readonly ConditionInstance[]): void {
  inscriptible(c).conditions = [...etats];
}

/** `c` porte-t-il au moins un pion de l'État `name` ? */
export function hasCondition(c: PorteurDEtats, name: string, cat: Catalogue = catalogueDuProcessus()): boolean {
  exigerUnEtatCompte(name, cat);
  return porteEtat(c, name);
}

/** Pions de l'État `name` POSÉS par la réconciliation d'un canal passif (`ConditionInstance.derivedFrom`).
 *  Lu par les sites qui doivent laisser ces pions-là en place (le sommeil ne dissipe pas un Exténué que
 *  le Malaise porte, LDB 20 l.182 : « dont vous ne pourrez vous défaire qu'une fois votre maladie guérie »). */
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
export function fenetreDetermination(c: Combatant, conditionId: string, now: number, cat: Catalogue = catalogueDuProcessus()): ReturnType<typeof resolveWindowDuration> {
  return resolveWindowDuration(fenetreDuRetrait(c, conditionId, cat), c, now, cat);
}

/**
 * RAISON pour laquelle un Point de Détermination ne peut RIEN sur cet État — `undefined` = la dépense est ouverte.
 * Consommée par le store ET par l'UI (l'affordance porte sa raison au survol). Le verrou de l'État
 * (`raisonVerrouEtat`), sauf dépense `verrouCompris`, puis la fenêtre `'none'` du retrait (`fenetreDuRetrait`). LDB 17 l.61 ;
 * LDB 16 l.117 ; LDB 20 l.182 ; CRB 042 l.33, l.137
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
 * LDB 16 l.113, coexiste avec celui d'une Fièvre (Grave), LDB 20 l.164 — la fièvre qui redescend n'emporte que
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
  const portees = inscriptible(c).conditions;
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
      const perte = poserEtat(c, id, cibleN - porteN, null, { derivedFrom: { stacks: cibleN, ...marque }, ...(src?.category === 'spells' && { causeDInconscience: 'sort' }) }, undefined, cat, suites); // CRB 038 l.92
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

const porteLEtat = (e: ActiveEffect, id: string): boolean => !!e.passive?.some((o) => o.op === 'condition' && o.id.id === id);

/** Les effets actifs venus de `source` qui portent l'État `id` de `c` (op `condition { carried }`). LDB 48 l.493 */
export const porteursDeLEtat = (c: Combatant, id: string, source: EffectSource | undefined): ActiveEffect[] =>
  (c.activeEffects ?? []).filter((e) => porteLEtat(e, id) && memeProvenance(e.source, source));
export { passivePartLine };

// `effectRef` (couture UNIQUE effet→fiche Codex) vit dans `types.ts`, à côté de la table
// `CATEGORY_BY_SOURCE_KIND` qu'elle indexe : les DEUX collecteurs la lisent sans cycle d'import.
// Ré-exportée ici pour ses consommateurs historiques — UNE définition, deux chemins d'import.
export { effectRef } from './types';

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
 *  l'étouffe ? VDM 57 l.64 */
function roundDeSuffocationCompte(c: Combatant, cat: Catalogue): boolean {
  const comptees = suffocations(c).filter(({ duration }) => duration.scale === 'rounds' && duration.left <= 0);
  return comptees.length > 0 && !manqueDAir({ ...c, activeEffects: c.activeEffects!.filter((e) => !comptees.includes(e)) }, cat);
}

/** Joue `poser`, qui frappe les `corps` après le décompte du Round : la suffocation qu'ils y reçoivent compte ce Round pour son
 *  premier, et le joue s'ils respiraient encore ; qui n'en reçoit plus reprend son souffle. Rend leur journal. VDM 57 l.64 ; LDB 18 l.342-344 */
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
  // Lustria 79 l.169
  if (hasCondition(c, 'empoisonne')) for (const dz of c.diseases ?? []) if (dz.phase === 'active' && dz.roundsDePoison !== undefined) dz.roundsDePoison++;
  // CRB 038 l.92. Les effets de cette fin de Round peuvent ouvrir un nouveau délai.
  if (regimeDesBlessures(cat).regime === 'crb') tickDeath(c, log, cat);
  // Hémorragique : dégâts par-round (« 1 Blessure par pion, en ignorant les modificateurs », l.104) MIGRÉS
  // en données — etats.json hemorragique `effects: onRoundEnd → wounds {stacks:'self'}` (défaut : ignore
  // BE+PA), moins les pions que ses capacités ignorent (`pionsIgnores`), joué par fireConditionEffects.
  // LDB 16 l.105 ; AA 42 l.7 ; CRB 042 l.55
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
  // LDB 18 l.342-344 ; CRB 037 l.51 ; CRB 038 l.154. Le dernier Round de suffocation se joue avant la fin de l'effet.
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
 *  DISSIPATION (LDB 46 l.161-165, `engine/dispel`). Renvoie les effets retirés (pour le journal). La fin d'un symptôme
 *  octroyé à Test de fin (`aLaFin`) va à `finsDeSymptome`, comme à la guérison d'une maladie.
 *  Un effet retiré emporte les États qu'il PORTAIT (`ActiveEffect.passive`, #1695, LDB 48 l.493) : la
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
  for (const { suppressedSource: s } of removed) if (s?.category === 'spells' && s.id !== undefined) rendreLesOctrois(c, { category: s.category, id: s.id }, cat); // HEPG 42 l.81
  const sequellesLevees = leverLesSequellesPassageres(c, removed);
  if (c.items?.length && (sequellesLevees || removed.some((e) => e.indiceMod))) recomputeLoadout(c, cat);
  const rendus = dropExpiredGrantedResources(c, removed, cat); // Chance/Destin accordés (gainResource) non dépensés
  dropExpiredGrantedWeapons(c, removed, cat); // armes invoquées/naturelles accordées : loadout recomposé
  if (removed.some((e) => e.grantedMutation)) rapprocherDesMutations(c, () => dropExpiredGrantedMutations(c, removed), recueil, cat); // mutation TEMPORISÉE (op rollMutation) détachée
  changerLesAfflictions(c, removed.flatMap((e) => (e.passive ?? []).flatMap((o) => (o.op === 'psychDevient' ? [{ de: o.vers.id, vers: o.de.id }] : []))), cat); // RM 48 l.19
  restoreSuppressedPsych(c, removed); // Traits psy suspendus (Baume, LDB 43 l.70) restitués
  dropExpiredGrantedPsych(c, removed); // Traits psy accordés (op grantPsychTrait à durée) retirés APRÈS la restitution : un Trait échu pendant une suspension n'est pas rendu
  // LDB 20 l.157 ; CRB 039 l.197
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

/** Échéance des effets actifs de `c` : un effet échu (`echu`) dont le Sort source porte le « + » est GELÉ
 *  (`awaitingExtension`), les autres sont retirés (`removeActiveEffects`). Seule règle d'échéance, partagée par le
 *  décompte en Rounds (`tickDurations`) et la purge d'horloge. LDB 47 l.309 ; LRCC 23 l.107 */
export function echoirLesEffets(
  c: Combatant, echu: (e: ActiveEffect) => boolean, recueil: Applique, cat: Catalogue = catalogueDuProcessus(),
): { echus: ActiveEffect[]; geles: ActiveEffect[] } {
  const effets = c.activeEffects;
  if (!effets?.length) return { echus: [], geles: [] };
  const geles = effets.filter((e) => echu(e) && !e.awaitingExtension && spellDurationPlusSource(e, cat));
  for (const e of geles) e.awaitingExtension = true;
  const finit = (e: ActiveEffect): boolean => echu(e) && !e.awaitingExtension;
  if (effets.some((e) => finit(e) && porteLEtat(e, COND.inconscient))) differerReveilDuDormeur(c, (x) => !!x.derivedFrom?.stacks, cat);
  return { geles, echus: removeActiveEffects(c, finit, recueil, cat) };
}

/** Un effet à Durée d'horloge échu à la minute `a` : seule comparaison d'échéance d'horloge. */
export const echuAHorloge = (a: number) => (e: ActiveEffect): boolean => e.duration.scale === 'clock' && e.duration.until <= a;

/** Pose sur `c` les effets actifs `effets` d'un état sauvegardé, avec l'état qu'ils accordent et que seul l'effet
 *  reconstruit : Traits (`grantedTrait`, uid gardé), Traits psy accordés et suspendus, armes naturelles, Blessures
 *  réconciliées. Réciproque de `removeActiveEffects`. LDB 46 l.96 ; CRB 070 l.27 ; #6159 */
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
  poserLesBlessures(c, blessuresReconciliees(c, cat));
}

/** LDB 17 l.60 */
export function poseDeterminationCanceller(c: Combatant, a: Applique, cat: Catalogue = catalogueDuProcessus()): void {
  removeActiveEffects(c, annulateurDeSequelles.designe, a, cat);
  const rounds = 1;
  const effet: ActiveEffect = { label: t('effet.determination.critique'), effectId: annulateurDeSequelles.id, bonus: 0, duration: { scale: 'rounds', left: rounds }, ignoreCritMods: true };
  applyActiveEffect(c, effet, a, cat);
  a.push(debutDEffet(c, effet, { rounds }));
}

/** Le SORT source d'un effet actif porte-t-il le marqueur « + » de fin de Durée (LDB 47 l.309) ? Lookup
 *  PUR par `spell.spellId`/`sourceSpellId` (posés à l'incantation, cf. `OpsCtx.sourceSpell`/`sourceSpellId`).
 *  Sans sort source (effet non-magique), sort introuvable/sans marqueur ou durée propre à l'op (`dureePropre`) → false. */
export function spellDurationPlusSource(e: ActiveEffect, cat: Catalogue = catalogueDuProcessus()): boolean {
  const spellId = e.spell?.spellId ?? e.sourceSpellId;
  if (!spellId || e.dureePropre) return false;
  const d = entreeDe('spells', spellId, cat)?.duration;
  return (d?.kind === 'rounds' || d?.kind === 'clock') && d.plus !== undefined;
}

/** Offre de prolongation d'UN Sort (LDB 47 l.309) : tous les effets GELÉS (`awaitingExtension`) qu'il a posés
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
 *  échéance (`echuAHorloge`). LDB 47 l.309 ; LRCC 23 l.107 */
export function prolongationDue(o: ProlongationEnAttente, a: number): boolean {
  return o.effets.some((e) => e.duration.scale !== 'clock' || echuAHorloge(a)(e));
}

/** Offres de prolongation en attente d'un combattant, UNE PAR SORT (sort, lanceur ; LDB 47 l.309). */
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

/** La pose sur `c`, hors de toute op, de l'effet actif `e`, pour `duree`. LDB 17 l.59-61 */
export const debutDEffet = (c: Combatant, e: Pick<ActiveEffect, 'label' | 'source'>, duree: Exclude<DureeDuFait, { parRound: number }>): EntreeDuJournal =>
  entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), effetActif: sourceDuLot(e), valeur: 1, duree });

/** La fin de l'effet `e` que `c` ne porte plus : un effet actif ou un contrecoup d'incantation, et si la source de `e`
 *  tient encore `c` par un autre effet. MSRC 10 l.113 */
export function finDEffet(c: Combatant, e: Pick<ActiveEffect, 'label' | 'source' | 'sourceSpellId'>): EntreeDuJournal {
  const demeure = c.activeEffects?.some((x) => x !== e && memeSource(effectRef(x), effectRef(e)));
  return entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), effetActif: sourceDuLot(e), valeur: -1, ...(demeure ? { demeure } : {}) });
}

/** Résout l'offre de prolongation (LDB 47 l.309) d'UN Sort, pour TOUS ses effets GELÉS : succès (Test
 *  réussi) → +1 Round, effets dégelés ; refus/échec → expiration NORMALE (mêmes réversions
 *  que `removeActiveEffects` — traits/armes/ressources accordés repris). */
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
    for (const e of c.activeEffects) if (!e.awaitingExtension && ecoule.effet(e) && !(e.morsureIndolore && c.grapplingWith?.includes(e.morsureIndolore.par))) e.duration = tickRound(e.duration);
    for (const e of c.activeEffects) if (e.roundsDepuisLaPose != null && ecoule.effet(e)) e.roundsDepuisLaPose++;
    // PDTC 35 l.13
    for (const e of c.activeEffects) if (e.regimeDeRelance?.jouee) e.regimeDeRelance = { ...e.regimeDeRelance, jouee: undefined };
    // HEPG 42 l.111
    for (const e of c.activeEffects) if (e.degatsParRound) e.effects = e.effects?.map((x) => ({ ...x, flow: reecrireLesOps(x.flow, (o) => (o.op === 'wounds' ? { ...o, amount: { sum: [o.amount, e.degatsParRound!] } } : o)) }));
    // AA 55 l.15
    for (const e of c.activeEffects) if (e.tantQue && e.duration.scale === 'rounds' && e.duration.left <= 0 && causeDure(c, e.tantQue)) e.duration = { scale: 'rounds', left: 1 };
    // LDB 47 l.309 ; LRCC 23 l.107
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
    // EDOC 044 l.99, l.103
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
  // Réserve de Focalisation aboutie (`roundsDeReserveAboutie`). LDB 46 l.133, l.139
  if (!suspendu && c.focus?.roundsLeft != null) {
    if (c.focus.roundsLeft > 1) c.focus.roundsLeft -= 1;
    else {
      log.push({ sorte: 'focalisation', lanceur: nomDe(c), sort: { id: c.focus.spell }, issue: { genre: 'perdue', dr: c.focus.dr } });
      c.focus = undefined;
    }
  }
  // Un effet qui vient d'EXPIRER peut avoir porté (ou levé) un fait source d'État dérivé : la fenêtre de
  // Détermination de LDB 20 l.164 se referme ici, et l'État repart. Point d'appel de la frontière de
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

/** Un dé d'agonie (`deDAgonie`) attend `c` à la fin du Round. AA 42 l.7 ; LDB 16 l.105 ; #2915 */
export function saigneAuRound(c: Readonly<Combatant>): boolean {
  return !c.dead && !c.outOfRencontre && !tempsSuspendu(c) && pionsPortes(c, COND.hemorragique) > 0 && porteEtat(c, COND.inconscient);
}

/** Le dé que l'agonie de `c` lui doit à la fin du Round, et le `seuil` jusqu'où il tue ; `undefined` s'il n'en doit aucun,
 *  sa mort immédiate comprise. LDB 16 l.105 ; AA 42 l.7 ; ISS 14 l.31 ; CRB 042 l.55 */
export function deDAgonie(c: Readonly<Combatant>, cat: Catalogue = catalogueDuProcessus()): { spec: DiceSpec; seuil: number } | undefined {
  if (!saigneAuRound(c) || hemorragieImmediate(c, cat)) return undefined;
  const n = pionsPortes(c, COND.hemorragique);
  if (regimeDesBlessures(cat).regime !== 'crb') return { spec: DE_CENT, seuil: 10 * n };
  return c.wounds.current > 0 || n >= seuilHemorragique ? undefined : { spec: DE_DIX, seuil: n };
}

/** Le dé d'agonie de `c` tombé à `de` contre `seuil` (`deDAgonie`) : la mort qu'il décide, laissée à l'appelant, sinon la
 *  coagulation ou la mort suspendue, qu'il applique et dit. LDB 16 l.105 ; AA 42 l.7 ; ISS 14 l.31 ; CRB 042 l.55 */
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

/** Le passif `inattaquable` de `c` vaut-il devant `par` : de ses Groupes, sans Intelligence, hors de ceux que `c` a attaqués ce Round, chacun s'il le
 *  dit. MSR 54 l.183 ; ADE3 81 l.15 */
export const epargneDe = (op: Extract<GameOp, { op: 'inattaquable' }>, c: Combatant, par: Combatant, cat: Catalogue): boolean =>
  (!op.groupes || op.groupes.some((g) => groupMatch(g, groupesDe(par, cat), cat))) && !(op.sansEsprit && !caracteristiqueAbsente(par, 'intelligence', cat))
  && !(op.saufRiposte && c.attackedThisRound?.includes(par.id));

/** Nulle attaque de `par` ne peut prendre `c` pour cible : un Trait le dit, son temps est suspendu, ou un passif l'en garde (op
 *  `inattaquable`). VDM 57 l.199 ; ADE3 47 l.57 ; MSR 54 l.183 */
export const inattaquable = (c: Combatant, par: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean => traitCapability(c, 'inattaquable', cat) || tempsSuspendu(c)
  || passifsSubis(c, cat).some(({ op }) => op.op === 'inattaquable' && !op.siAutreCible && epargneDe(op, c, par, cat));

/** `par` ménage-t-il `c` (op `coupsMenages`) : il ne tire ni ne lance de Projectile magique sur lui, et retient ses coups. VDM 95 l.95 */
export const estMenage = (c: Combatant, par: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean =>
  passifsSubis(c, cat).some(({ op }) => op.op === 'coupsMenages' && op.groupes.some((g) => groupMatch(g, groupesDe(par, cat), cat)));

/** `x` peut-il prendre `cible` pour cible d'une attaque : un adversaire en jeu (`campOf`), ou un combattant que vise sa pulsion
 *  (`pulsion` : `ciblesDePulsion`), qu'aucune capacité ne rend inattaquable et qu'il aperçoit (`apercoit`). LDB 21 l.21 ; VDM 57 l.199 */
export function peutPrendrePourCible(x: Combatant, cible: Combatant, cat: Catalogue = catalogueDuProcessus(), pulsion: readonly Pick<Combatant, 'id'>[] = []): boolean {
  return (campOf(cible) !== campOf(x) || pulsion.some((c) => c.id === cible.id)) && !isOutOfAction(cible, cat) && !inattaquable(cible, x, cat)
    && apercoit(x, cible, cat, 'adversaire');
}

/** Les auteurs des États de `c` sous lesquels le frapper est un délit (`delitDeLeFrapper`), `null` pour celui qui n'en nomme pas.
 *  LDB 43 l.281 */
export const auteursDeSaVulnerabilite = (c: Combatant, cat: Catalogue): (string | null)[] =>
  c.conditions.filter((x) => entreeDe('etats', x.id, cat)?.delitDeLeFrapper).map(sourceDeLInstance);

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

/** `c` est-il hors du jeu pour un temps (op `retirerDuJeu`) ? VDM 57 l.148 */
export const absentDuMonde = (c: Pick<Combatant, 'exitReason'>): boolean => c.exitReason === 'horsDuMonde';

/** `c`, hors du jeu, y revient-il en Rounds ou à la fin d'un tour : la rencontre l'attend. VDM 57 l.148-154 */
export const reviendraDansLaRencontre = (c: Pick<Combatant, 'exitReason' | 'activeEffects'>): boolean =>
  absentDuMonde(c) && !!c.activeEffects?.some((e) => e.retireDuJeu && (e.duration.scale === 'rounds' || e.duration.scale === 'tours'));

/** Le retour dans la rencontre de qui en était sorti vivant (`sortirDeLaRencontre`). MDG 70 l.23 ; LDB 15 l.94 */
export function rentrerDansLaRencontre(c: Combatant): void {
  c.outOfRencontre = false;
  c.exitReason = undefined;
  c.misHorsDeCombatPar = undefined;
}

/** Condition de mort lente : LDB 18 l.34, l.344 */
export function inDeathCondition(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (c.dead || c.outOfRencontre || hasActiveFlag(c, 'mortSuspendue')) return false; // ISS 14 l.31
  if (c.suffocationCountdown != null && c.suffocationCountdown <= 0) return true;
  if (regimeDesBlessures(cat).regime === 'crb') return c.roundsAvantMortParCritiques === 0;
  return !!c.criticalWounds && aaDeathByCriticalCount(porteEtat(c, COND.inconscient), c.wounds.current, c.criticalWounds, limiteDeCritiques(c, cat));
}

/** La cause d'une mort lente (`inDeathCondition`). LDB 18 l.34, l.344 */
export const causeDeLaMortLente = (c: Combatant): Extract<CauseDuDeces, { genre: 'agonie' | 'suffocation' }> =>
  (c.suffocationCountdown != null && c.suffocationCountdown <= 0 ? { genre: 'suffocation' } : { genre: 'agonie' });

/** LDB 18 l.15 ; LDB 16 l.105 ; AA 42 l.5 ; AA 77 l.22 ; MDG 70 l.5 ; EW 19 l.122. */
export function applyZeroWounds(c: Combatant, auteur: string | null, a: Applique, cat: Catalogue = catalogueDuProcessus(), source?: EffectSource): void {
  if (c.wounds.current > 0) return;
  if (isInanimate(c)) {
    const etat = isVehicle(c) ? tableDeLaCoque(c, cat)?.etatAZero?.id : undefined;
    if (etat && !porteEtat(c, etat)) a.push(...poserLEtat(c, etat, 1, cat, { auteur }));
    return;
  }
  const { tablesDuCoeur, regime } = regimeDesBlessures(cat);
  if (regime === 'aa' && c.meurtSubitement && usesSuddenDeath(c, cat)) return appliquerMortSubite(c, auteur, a, cat, source); // AA 45 l.43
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

/** Verrou de l'Inconscient d'un porteur d'Hémorragique : LDB 16 l.105 ; AA 42 l.7. */
const VERROU_DU_SAIGNEMENT: ConditionLocks = { lockedUntil: { kind: 'compare', subject: { who: 'target', etat: COND.hemorragique }, op: '==', value: 0 } };

/** LDB 16 l.105 ; AA 42 l.5, l.7. */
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
  basculerHorsDeCombat(c, auteur, () => poserLesBlessures(c, { ...c.wounds, current: c.wounds.current - perdues, ...(deFeu ? { deFeu } : {}) }), cat, bascule);
  return perdues;
}

/** Perte de Blessures : LDB 18 l.13, l.15 ; LDB 14 l.217 ; AA 84 l.43. Rend les PB réellement perdus et émet dans `a`,
 *  dans l'ordre, le fait de Blessures de la perte réelle, celui de l'Avantage perdu, puis ceux des États posés à 0 PB.
 *  `mitigation` : ce que la perte a déduit ; `null` pour un coup d'arme, qui l'a déjà compté. `types` : ceux de ses Dégâts. Rien ne
 *  blesse, même par magie, qui nullifie tout sans exception (`incomingDamageNullified`). */
export function loseWounds(
  c: Combatant, amount: number, auteur: string | null, a: Applique, mitigation: MitigationDesBlessures | null,
  cat: Catalogue = catalogueDuProcessus(), cause?: 'maladresseDeSoin', source?: SourceDuFait, types: readonly string[] = [],
): number {
  if (amount <= 0 || c.wounds.current <= 0 || incomingDamageNullified(c, undefined, cat)) return 0; // VDM 69 l.271
  const perdues = oterLesBlessures(c, amount, auteur, types, cat, { cause, source: source?.entite });
  a.push(entreeDeFait(c, { genre: 'blessures', cible: c.id, camp: campOf(c), valeur: -perdues, ...(mitigation ? { mitigation } : {}) }, source));
  const perte = elanDe(c) !== 0 && !groupAdvantage(cat) ? perdreLElan(c, 'tout', 'degats', cat, auteur) : null; // LDB 14 l.217 ; CRB 037 l.17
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
    poserLesBlessures(c, w);
    return;
  }
  poserLesBlessures(c, { ...w, current: avant });
  loseWounds(c, avant - w.current, null, a, null, cat);
}

/** Passer de `avant` à `apres` Rounds à 0 Blessure, au-delà de la `limite`, pose-t-il l'Inconscient de `c` : au
 *  franchissement, ou quand il lui manque. LDB 18 l.15 ; LDB 16 l.115 */
export function inconscientAuSeuil(c: Readonly<Combatant>, avant: number, apres: number, limite: number): boolean {
  return apres > limite && (avant <= limite || !porteEtat(c, COND.inconscient));
}

/** Upkeep de mort à la fin de `rounds` Rounds, émis dans `a` : LDB 18 l.15 ; LDB 16 l.115 ; MDG 70 l.5, l.23. */
export function tickDeath(c: Combatant, a: Applique, cat: Catalogue = catalogueDuProcessus(), rounds = 1): void {
  if (c.dead || c.outOfRencontre || isInanimate(c) || tempsSuspendu(c)) return; // #1595 c.6219992594 (S1) ; MDG 70 l.5, l.23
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
