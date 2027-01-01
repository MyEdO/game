/**
 * Effets DÉCLENCHÉS authorés (`TriggeredEffect`) — le pendant « sur événement » des sorts (« au
 * lancement »). GÉNÉRIQUE : un même dispatcher applique les effets portés par les TRAITS de la créature
 * (`TraitData.effects` — Toile, Sang corrosif…) ET par les ATOUTS de son arme (`QualityData.effects` —
 * un Atout « à la touche : 1d10 + Empêtré »). Il REMPLACE les handlers en dur dispersés.
 *
 * Réutilise `runPureFlowLines` (le MÊME vocabulaire d'ops que les sorts, variante pure de
 * `runCombatFlow` → zéro duplication). Pur côté effets (ops via applyOps) ; mute les combattants en
 * place et renvoie le journal. Le référent des formules « (X) » est le PORTEUR (`caster` = la créature
 * qui frappe) — donc « Force de la source » = sa Force.
 */
import { typesDeLArme } from '../engine/typesDeDegats';
import { opsHorsDeLEchec } from './verdictsDInterlude/cibles';
import type { ActivityDef } from '../engine/activities';
import { posteDeLaBataille } from './monde/shipPostes';
import { voileDuLieu } from './meteoDuLieu';
import { campOf, effectivelyHostile, estPersonnageJoueur } from '../engine/relations';
import { groupesPercus } from '../engine/groups';
import { idsDeLaSousListe } from '../data/schemas/catalogue/ids';
import { CIBLE_D_APPARTENANCE } from '../data/schemas/grammaire/sousListes';
import { maxBy } from '../engine/pick';
import { isFromSpell } from '../engine/dispel';
import type { SpellData } from '../data';
import { nomDe } from '../engine/nom';
import { t as tr } from '../i18n';
import { elanDe } from '../engine/elan';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { bordDe, shipOfCrew, bordQuiSepare, vehiculeDeBord } from './monde/shipPostes';
import { tireLaCoque } from '../engine/shipCritical';
import { excesDeProfondeur, isVehicle, seDeplace, voieDePlongee } from '../engine/coque';
import { etatAZeroTenu } from '../engine/shipBuild';
import { collectionDuCatalogue, entreeDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { libelleDeLaCible, qualityRefLabel, refLabel } from '../data/schemas/catalogue/libelles';
import { refKey } from '../engine/careerSlots';
import {
  CATEGORY_BY_SOURCE_KIND,
  memeLancer,
  type CharKey,
  type Combatant,
  type Weapon,
  type HitLocation,
  type EffectSource,
  sourceDuCodex,
  type ItemInstance,
  type Main,
  type ActiveEffect,
} from '../engine/types';
import type { MatiereDObjet } from '../data/schemas/grammaire/valeurs/armure';
import type { Get, Set as SetFn } from './flowTypes';
import type { BattleState, Jeu } from './etat';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { auteurDeLEffet, ctxDeLaDuree, type OpsCtx } from '../engine/ops/contexte';
import { cleDeDe, type DemandeDe } from '../engine/faitsDOp';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PassiveMod } from '../engine/ops/passifs';
import type { PouvoirRechargeable } from '../engine/recharge';
import { nomDeSource } from '../engine/faits';
import { garanti } from '../lib/garanti';
import { libelleDeLEntite } from './codex/mots/noms';
import { onLabel } from './codex/triggerLabels';
import type { EntreeDuJournal } from '../engine/journal';
import { magieDeFicheEndormie, resolveQualities, sourceDeLaQualite, type ResolvedQuality } from '../engine/qualities/dispatch';
import {
  avecLArgument,
  type ArgumentDInstance,
  type EffectTrigger,
  flowHasTest,
  flowHasFreeAttack,
  flowPorteUneOp,
  flowFromEffects,
  type ActeReconnu,
  type EffectTargeting,
  type TriggeredEffect,
  type ActorView,
  type EffectOp,
  reecrireFlow,
  walkFlow,
  flowLitLaCondition,
  flowOuJetteLAuteur,
  evalCondition,
  EMPTY_FLOW,
} from '../engine/flowCore';
import { lierLesTirages } from '../engine/tiragesDeFlow';
import { argumentDeLObjet } from '../engine/argumentDeLObjet';
import { caseDuCorps, faitsDuLieu } from './faitsDuLieu';
import { acteursPlaces } from './revelation';
import { sceneDuLieu } from './magieDuLieu';
import { hebergerLesCibles } from './combatPlacement';
import type { NatureDEntree } from '../data/schemas/grammaire/mecanique/declencheurs';
import { cleDuDonDeQualite } from '../engine/passifsDObjet';
import { viseParLePassif } from '../engine/enversDuPassif';
import { armureUtilisable, donsRetenus, pieceEtendue, qualitesEnVigueur, qualitesQuiServent } from '../engine/pieceDArmure';
import { ficheDObjetPorte } from '../engine/items/naissance';
import { isUnarmed, sourceDeLArme, weaponIdentity } from '../engine/items/arme';
import { type JetPourToucher } from '../engine/items/armure';
import { type TrappingResolver } from '../data/schemas/trappings.types';
import { estUnCoupCritique, type OrigineCritique } from '../engine/critical';
import { pionsIgnores } from '../engine/combatFeatures/dispatch';
import { hasActiveFlag } from '../engine/activeFlags';
import { traitTu } from '../engine/grantedTraits';
import {
  isOutOfAction,
  difficulteDeLEtat,
  pionsRetirables,
  effetsAPenitence,
  pionsQuiBlessent,
} from '../engine/conditions';
import { passiveMods } from '../engine/trauma';
import { referentDuLancer, valeurAuxDes, valeurSansTirage } from '../engine/formule';
import { estPeriodeDHorloge } from '../engine/clock';
import {
  accomplirEnConscience,
  acteDejaPaye,
  acteVise,
  cleDuConsentement,
  estUnGesteFerme,
  periodeEcoulee,
  type FaitAccompli,
  type LaissezPasser,
} from '../engine/actesReconnus';
import { actesDeFoiDe, aUneFauteARacheter, commandementsDe, penitencesDe, culteDe, TEST_DE_PRIERE } from '../engine/magic';
import { modeleDe } from '../engine/modeleDeProgression';
import { lieuDuGroupe } from './worldMap';
import { pushDie, surfaceDuChoix, surfaceDuJet } from './rollSeam';
import { ouiOuNon } from './noeudDeChoix';
import { resolveInlineFlowTest } from './testSansFenetre';
import { tuSi, type CodexTarget } from '../engine/ruleRefs';
import { jaugesTenues } from '../engine/jauges';
import { auteurDeLActe } from './mount';
import {
  acteursEnJeu,
  autresDuLien,
  actorIn,
  inBattleId,
  porteurParId,
  porteursDuGroupe,
  possessionEnJeu,
  surLeTerrain,
  tientLeTour,
} from './monde/combatants';
import { touchActors } from './combatOrParty';
import { endShanty } from './finDuChant';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { engagesDe, isEngagedWith, resteEngageAuRoundSuivant } from '../engine/engagement';
import { cranDeTaille, tailleCourante } from '../engine/size';
import { effectiveSkillCharKey } from '../engine/skills';
import { porteeEnCases } from '../engine/grid';
import { effetsDesAttributs } from '../engine/domainAttributes';
import { distanceDeCombat } from './monde/lineOfSight';
import { combatantsWithinRadius } from './monde/combatGeometry';
import { echelleDe } from '../geometry/grid';
import { isHeld } from '../engine/capabilities';
import { activeSymptoms, lancerLesDureesEnAttente } from '../engine/disease';
import type { TraitInstance } from '../engine/statEntry';
import { isFumble } from '../engine/oups';
import { viseLeTest } from '../engine/talentsPossedes';
import { tablesPosees } from './tablesPosees';
import { difficulteDeLArg, type JetDeTest } from '../engine/tests';
import { combatConditionCtx, runPureFlowLines } from './combat/flowEval';
import { afflictionsDe, cibleEnVue, isAfflictionActive, type CibleEnVue, type PsychAffliction } from '../engine/psychology';
import { estCibleType, selonCible } from '../engine/psych/ciblage';
import { sourcesEnVue, sourcesPsyEnVue } from './monde/porteurs';
import { type IssueDeTest } from '../engine/issueDeTest';
import { determinationDe, effectiveTalents, resolveMax } from '../engine/talentEffects';
import { niveauDuTalent, traitsPortes } from '../engine/talentsPossedes';
import { comptePorteursDeSuite, confierLaSuite } from './effets/suites';
import { crochetDeLOccupant, porterOpsCtx } from './effets/ops';
import { drainPendingLog, enfilerAuJournal, entreesDe } from './effets/journal';
import { campAdvantageHooks } from './combat/advantagePool';
import { alliesAuContactParmi } from './combat/surnombre';
import { buildActorView, sortsDesEtatsDe } from '../engine/actorView';
import { lancerDe } from '../engine/dispel';
import { prodigesDeclenches } from '../engine/petitsProdiges';
import { crochetsDeCorruption } from './corruptionFlow';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { invocationsEnScene } from './summonFlow';
import type { Scene } from './monde/scene';
import {
  ancreDuDeclencheur,
  brancheDuWalkerDeCombat,
  dansUnEvenement,
  routeTriggeredTest,
  runCombatFlow,
  ligneDeDesignation,
} from './combat/triggeredTest';
import {
  effetsAgissants,
  quiSEcoule,
  sourceSuspended,
  tempsSuspendu,
  traitSuspendu,
} from '../engine/suspension';


/** TAGUE des effets authorés de l'ENTITÉ dont ils sont tirés — « les GameOps sont rattachés à quelque
 *  chose » (arbitrage user 2026-07-18). Cette identité voyage jusqu'à l'`OpsCtx` du dispatch, où
 *  `applyOps` la stampe sur les `ActiveEffect` posés : une pastille d'effet ouvre alors la fiche de son
 *  trait/talent/qualité/symptôme/État. Rend une COPIE, jamais authorée en JSON. */
function withSource(effects: TriggeredEffect[], source: EffectSource | undefined): TriggeredEffect[] {
  return effects.map((e) => structuredClone(e.source || !source ? e : { ...e, source })); // #2097
}

/** Les effets déclenchés que porte le passif `m`, au nom de sa source. DPG 34 l.277, l.331, l.355 */
export function effetsDuPassif({ op, src }: PassiveMod): TriggeredEffect[] {
  const source = op.op === 'effetsDeclenches' && src && sourceDuCodex(src);
  return source ? withSource(op.effects, source) : [];
}

/** PARAMÈTRE un effet de Trait ou de Qualité par l'ARGUMENT d'instance du porteur (`avecLArgument`), la Difficulté de ses Tests et
 *  États `argDifficulty` étant celle que désigne l'arg (`difficulteDeLArg`). Immuable. LDB 85 l.423-425 */
function withArg(effects: TriggeredEffect[], arg?: string, value?: number): TriggeredEffect[] {
  return paramettre(effects, { arg, valeur: value, ...(arg ? { difficulty: difficulteDeLArg(arg) } : {}) });
}

const paramettre = (effects: TriggeredEffect[], instance: ArgumentDInstance): TriggeredEffect[] =>
  effects.map((eff) => ({ ...eff, flow: avecLArgument(eff.flow, instance) }));

/** Les déclencheurs qui reçoivent leur arme (`TriggerCtx.weapon`) : celle du coup, ou celle qui sort du fourreau. */
const DECLENCHEURS_D_UNE_ARME: ReadonlySet<EffectTrigger> = new Set(['onHit', 'onCrit', 'onAttackResolved', 'onAttaquePerdue', 'onDegaine', 'onDesarme', 'onTestDArmeGagne']);

/** La source d'effet déclenché de la Qualité `q` de l'exemplaire `uid`, réduite à `effects`, paramétrée par son argument et son Indice (`withArg`). */
const sourceDeQualite = (q: ResolvedQuality, effects: TriggeredEffect[], uid: string | undefined, cat: Catalogue): TriggerSource => {
  const { id, indice, instance: { arg, tue }, def } = q;
  return { effects: withSource(withArg(effects, arg, indice), { ...sourceDeLaQualite(q), ...(uid === undefined ? {} : { exemplaire: uid }) }), cap: 1, key: `qual:${refKey(id, arg)}`, label: arg === undefined || tue ? def.key : qualityRefLabel({ id, arg }, cat) };
};

/** La source d'effet déclenché de la fiche de l'objet `it` de `c`, paramétrée par son exemplaire, `undefined` sans effet ;
 *  rangé, ou sa magie endormie (`agit` faux), il ne garde que ses effets `memeRange`. TOS 20 l.9 */
function sourceDeFiche(c: Combatant, it: ItemInstance, agit: boolean, resolveTrapping: TrappingResolver, cat: Catalogue): TriggerSource | undefined {
  const d = ficheDObjetPorte(it, resolveTrapping);
  const effects = agit ? d?.effects : d?.effects?.filter((e) => e.memeRange);
  return d && effects?.length ? { effects: withSource(paramettre(effects, argumentDeLObjet(it, d, cat, c)), tuSi(it.nomTu !== undefined, { kind: 'objet' as const, id: d.id, exemplaire: it.uid })), cap: 1, key: `item:${it.uid}`, label: it.nomTu === undefined ? d.label : it.label } : undefined;
}

/**
 * SOURCE UNIQUE d'énumération des sources d'effet DÉCLENCHÉ d'un combattant — TOUS les KINDS en UN endroit :
 * Atouts d'arme (`weapon.onHitEffects`), objets portés ou tenus (`TrappingData.effects`) et leurs Qualités, Traits, Qualités de l'arme du coup, Talents, symptômes, MUTATIONS,
 * effets actifs (`ActiveEffect.effects`), effets d'un passif ou d'une aura (op `effetsDeclenches`), JAUGES tenues, règles optionnelles actives, petits prodiges, Motivation, foi, ÉTATS,
 * états PSY. Chaque source
 * est taguée `key`/`cap`/`label` (+ `stacks` pour les statuts, pions réduits d'une capacité de la cible).
 * TOUT le reste en DÉRIVE (zéro énumérateur parallèle) : `fireTriggers` (via `sourcesHorsStatut` +
 * `fireConditionEffects`/`firePsychEffects`), `resolveFreeAttacks` (via `freeAttackSourcesOf`), et le
 * COLLECTEUR jumeau de fin de Round (`collectRoundEndTestSteps`, combat/triggeredTest — les Tests d'un
 * héros MANUEL deviennent des étapes de cascade au lieu d'être joués inline). AJOUTER UN
 * KIND = ICI seulement. Ordre FIGÉ (enchant → objets portés et leurs Qualités → traits → atouts → talents → symptômes → maladie mortelle → mutations →
 * effets actifs → passifs → jauges → voie sous la profondeur sûre → petits prodiges → règles optionnelles → Motivation → foi → États → psy) = déroulé RNG déterministe. */
export function effectSourcesOf(
  actor: Combatant, resolveTrapping: TrappingResolver, weapon: Weapon | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): TriggerSource[] {
  if (tempsSuspendu(actor)) return sourcesDesEffetsActifs(actor, cat);
  const out: TriggerSource[] = [];
  if (weapon?.onHitEffects?.length) out.push({ effects: withSource(weapon.onHitEffects, sourceDeLArme(weapon)), cap: 1, key: `weapon:${weaponIdentity(weapon)}`, label: weapon.label });
  // #4202 ; #2967 ; ADE II 21 l.214 ; DPG 33 l.19
  const items = actor.items ?? [];
  const donsDe = (qualites: ResolvedQuality[], retenus: (e: TriggeredEffect) => boolean): { q: ResolvedQuality; e: TriggeredEffect }[] =>
    qualites.flatMap((q) => q.effects.filter(retenus).map((e) => ({ q, e })));
  const [donsDeLArme, ...donsDesObjets] = donsRetenus([
    donsDe(resolveQualities(weapon, cat), () => true),
    ...items.map((it) => (it.kind === 'armor' && !armureUtilisable(pieceEtendue(items, it, cat), cat) ? []
      : donsDe(qualitesQuiServent(actor, it, cat), (e) => (it.kind !== 'melee' && it.kind !== 'distance') || !DECLENCHEURS_D_UNE_ARME.has(e.trigger)))),
  ], ({ q, e }) => cleDuDonDeQualite(q, e));
  const sourcesDesDons = (dons: typeof donsDeLArme, uid: string | undefined): TriggerSource[] =>
    [...new Set(dons.map(({ q }) => q))].map((q) => sourceDeQualite(q, dons.filter((d) => d.q === q).map(({ e }) => e), uid, cat));
  for (const [i, it] of items.entries()) {
    const fiche = sourceDeFiche(actor, it, isHeld(actor, it) && !magieDeFicheEndormie(it), resolveTrapping, cat);
    if (fiche) out.push(fiche);
    out.push(...sourcesDesDons(donsDesObjets[i], it.uid));
  }
  // Traits du porteur (`traitsPortes`) que rien ne suspend (EDOC 103 l.60), puis ceux que confère l'attaque de la touche (`Weapon.traitsConferes`, ZI 15 l.19) :
  // un Trait conféré ne tire qu'aux touches de l'attaque qui le confère.
  out.push(...effetsDesTraits([...traitsPortes(actor, cat).filter((t) => !traitSuspendu(actor, t.id) && !traitTu(actor, t) && !sourceSuspended(actor, { category: 'traits', id: t.id })), ...(weapon?.traitsConferes ?? [])], cat));
  // L'argument et l'Indice de l'instance (`Taillade (1A)` → 1) PARAMÈTRENT les effets de la qualité comme l'arg/l'Indice
  // d'un Trait paramètrent les siens — MÊME `withArg`, mêmes gabarits, aucune voie parallèle.
  out.push(...sourcesDesDons(donsDeLArme, weapon?.uid));
  // Un Talent pris sous plusieurs spécialisations ne déclenche ses effets qu'une fois, à son niveau total. HEPG 29 l.11
  for (const id of new Set(effectiveTalents(actor, cat).map((t) => t.talentId))) { const d = entreeDe('talents', id, cat); if (d?.effects?.length) out.push({ effects: withSource(d.effects, { kind: 'talent', id }), cap: niveauDuTalent(actor, id, cat), key: id, label: d.label ?? id }); }
  // Symptômes ACTIFS, de maladie ou octroyés (Crampes abdominales `onOwnTestFailed`, MSRC 53-56) — insérés APRÈS les
  // Talents et AVANT les États : ils composent comme un Trait/passif du CORPS (source NON-statut, sans
  // `stacks`), donc dispatchés par la voie `effectsOf`/`applyTriggeredEffects` (≠ pool à pions des États).
  // Ordre STABLE (porte `activeSymptoms` : maladies, puis effets actifs) → déroulé RNG déterministe.
  for (const { inst } of activeSymptoms(actor)) { const d = entreeDe('symptoms', inst.symptom, cat); if (d?.effects?.length) out.push({ effects: withSource(d.effects, { kind: 'symptome', id: inst.symptom }), cap: 1, key: `symptom:${inst.symptom}`, label: d.label ?? inst.symptom }); }
  // LRCC 65 l.84
  const tueuse = actor.deces?.genre === 'maladie' ? entreeDe('maladies', actor.deces.maladieId, cat) : undefined;
  if (tueuse?.aLaMort) out.push({ effects: withSource([{ trigger: 'onDeath', on: 'soi', flow: tueuse.aLaMort }], { kind: 'maladie', id: tueuse.id }), cap: 1, key: `maladie:${tueuse.id}`, label: tueuse.label });
  // Mutations de Corruption — leurs `effects` sont lus AU REGISTRE (`findMutationById`), jamais sur
  // l'instance portée : `c.mutations` est une copie GELÉE au tirage, une mutation maison (hors
  // `mutations.json`) n'a donc pas d'effets déclenchés. Insérées entre symptômes et États — source
  // NON-statut (sans `stacks`), comme un Trait du corps. Ordre STABLE (ordre de `c.mutations`).
  for (const m of actor.mutations ?? []) { const d = entreeDe('mutations', m.id, cat); if (d?.effects?.length) out.push({ effects: withSource(d.effects, { kind: 'mutation', id: m.id }), cap: 1, key: `mutation:${m.id}`, label: d.label ?? m.id }); }
  out.push(...sourcesDesEffetsActifs(actor, cat));
  // DPG 34 l.277, l.331, l.355 ; HEPG 37 l.115
  for (const [i, m] of [...passiveMods(actor, cat), ...(actor.passifsProjetes ?? []).filter((p) => !p.kind)].entries()) {
    const effects = effetsDuPassif(m);
    if (m.src && effects.length) out.push({ effects, cap: 1, key: `passif:${i}:${refKey(m.src.category, m.src.id)}`, label: libelleDeLaCible(m.src, cat) });
  }
  for (const j of jaugesTenues(actor, cat)) if (j.effects?.length) out.push({ effects: withSource(j.effects, { kind: 'jauge', id: j.id }), cap: 1, key: `jauge:${j.id}`, label: j.label });
  const voie = excesDeProfondeur(actor, cat) > 0 ? entreeDe('voiesDeDeplacement', voieDePlongee(actor.creatureId, cat), cat) : undefined;
  if (voie?.pression) out.push({ effects: withSource(voie.pression.effects, { kind: 'voieDeDeplacement', id: voie.id }), cap: 1, key: `voie:${voie.id}`, label: voie.label }); // DPG 30 l.119
  for (const { id, label, effects } of prodigesDeclenches(actor, cat)) out.push({ effects: withSource(effects!, { kind: 'petitProdige', id }), cap: 1, key: `petitProdige:${id}`, label }); // ADE3 79 l.9
  out.push(...sourcesDesRegles(actor, cat), ...sourceDeLaMotivation(actor, cat), ...sourceDeLaFoi(actor, cat), ...sourceDesPenitences(actor, cat), ...sourcesDEtats(actor, cat), ...sourcesPsychologiques(actor, cat));
  return out;
}

/** Un effet de période `tousLes` joue-t-il au terme de `rounds` Rounds depuis la pose de ce qui le porte ? Sans période en Rounds, toujours.
 *  LDB 16 l.74 ; LDB 48 l.294 ; CRB 042 l.73, l.103 */
const aSaPeriode = (tousLes: TriggeredEffect['tousLes'], rounds: number | undefined, porteur: Combatant, cat: Catalogue): boolean =>
  tousLes == null || estPeriodeDHorloge(tousLes) || (!!rounds && rounds % Math.max(1, valeurSansTirage(tousLes, porteur, cat)) === 0);

/** Les sources des effets actifs qu'une op `effetsDeclenches` a posés sur `actor` et qui agissent, à leur période (`aSaPeriode`), leur
 *  provenance tamponnée à la pose. LRCC 23 l.245 ; CRB 065 l.56 */
export const sourcesDesEffetsActifs = (actor: Combatant, cat: Catalogue): TriggerSource[] =>
  (actor.activeEffects ?? []).flatMap((e, i) => {
    const effects = effetsAgissants(actor).includes(e) && quiSEcoule(actor).effet(e) ? (e.effects ?? []).filter(({ tousLes }) => aSaPeriode(tousLes, e.roundsDepuisLaPose, actor, cat)) : [];
    return effects.length ? [{ effects: effects.map((x) => ({ ...structuredClone(x), ...(e.spell ? { lanceurId: e.spell.casterId } : {}) })), cap: 1, key: `actif:${i}`, label: e.label, actif: e }] : [];
  });

/** Les règles optionnelles actives à effets déclenchés : chaque personnage joueur les porte, ou tout combattant (`chezTous`). GMB 23 l.23 */
function sourcesDesRegles(actor: Combatant, cat: Catalogue): TriggerSource[] {
  const joueur = estPersonnageJoueur(actor);
  return collectionDuCatalogue('reglesOptionnelles', cat).flatMap((r) => (r.kind === 'flag' && r.effects?.length && (joueur || r.chezTous) && regleActive(r.id, cat) === true
    ? [{ effects: withSource(r.effects, { kind: 'regleOptionnelle', id: r.id }), cap: 1, key: `regle:${r.id}`, label: r.label }] : []));
}

/** La Motivation de `actor` sous son modèle, ce que rend un de ses actes et ces actes. LDB 17 l.81-83 */
function motivationDe(actor: Combatant, cat: Catalogue): { id: string; label: string; ruineuse?: true; determination: number; actes: ActeReconnu[] } | undefined {
  const m = actor.motivation && modeleDe(actor).motivation ? entreeDe('motivations', actor.motivation, cat) : undefined;
  if (!m) return undefined;
  const { determination, uneFoisPar } = garanti(entreeDe('regles', 'motivation', cat)?.acteReconnu, 'motivation', 'Détermination d’un acte reconnu');
  return { id: m.id, label: m.label, ...(m.ruineuse ? { ruineuse: true as const } : {}), determination, actes: m.reconnue.map(({ id, label: _label, maison: _maison, ...acte }) => ({ ...acte, cle: `${m.id}/${id}`, uneFoisPar })) };
}

/** Le Flow qui ne joue que `ops`. */
const flowDeSesOps = (ops: GameOp[]): TriggeredEffect['flow'] => flowFromEffects<EffectOp>([{ type: 'ops', ops }]);

/** L'effet d'un acte reconnu : `flow` sur le porteur, à chaque acte. */
const effetDeLActe = (acte: ActeReconnu, flow: TriggeredEffect['flow']): TriggeredEffect => ({ trigger: acte.trigger, on: 'soi', flow, acte });

/** La Motivation de `actor` : chaque acte où le jeu la reconnaît lui rend la Détermination de la règle `motivation`, tant
 *  qu'elle n'est pas à son maximum ; ruineuse, sous sa règle optionnelle, le joueur peut en prendre de plus contre de la
 *  Corruption, tant que sa réserve en a la place. LDB 17 l.81-83 ; GMB 30 l.129-131 */
function sourceDeLaMotivation(actor: Combatant, cat: Catalogue): TriggerSource[] {
  const m = motivationDe(actor, cat);
  if (!m || determinationDe(actor) >= resolveMax(actor, cat)) return [];
  const gain = flowDeSesOps([{ op: 'gainResource', resource: 'determination', amount: m.determination }]);
  const echange = m.ruineuse && regleActive('motivations-ruineuses', cat) && determinationDe(actor) + m.determination < resolveMax(actor, cat)
    ? garanti(entreeDe('regles', 'motivation', cat)?.acteRuineux, 'motivation', 'échange d’un acte ruineux') : undefined;
  const flow: TriggeredEffect['flow'] = echange ? { kind: 'sequence', etapes: [gain, {
    kind: 'choix', auJoueur: true, invite: tr('eff.motivationRuineuse', { ...echange }),
    options: ouiOuNon(flowDeSesOps([{ op: 'gainResource', resource: 'determination', amount: echange.determination }, { op: 'corruption', amount: echange.corruption }])),
  }] } : gain;
  return [{ key: `motivation:${m.id}`, cap: 1, label: m.label, effects: withSource(m.actes.map((acte) => effetDeLActe(acte, flow)), { kind: 'motivation', id: m.id }) }];
}

/** La foi de `actor` : chaque commandement de son dieu qu'il a consenti à enfreindre lui vaut ses Points de Péché.
 *  LDB 40 l.25-31 */
function sourceDeLaFoi(actor: Combatant, cat: Catalogue): TriggerSource[] {
  const commandements = commandementsDe(culteDe(actor, cat), cat);
  if (!commandements.length) return [];
  const [{ dieu }] = commandements;
  return [{
    key: `dieu:${dieu}`, cap: 1, label: refLabel('gods', { id: dieu }, undefined, cat),
    effects: withSource(commandements.map(({ id: _id, label: _label, maison: _maison, dieu: _dieu, peche, ...acte }) => effetDeLActe({ ...acte, consenti: true }, flowDeSesOps([{ op: 'sinMod', amount: peche }]))), { kind: 'dieu', id: dieu }),
  }];
}

/** Le Test d'absolution qu'offre un acte de pénitence : celui de l'Activité `penitence`, ses issues de réussite par palier.
 *  LDB 40 l.50, l.95 ; ACE 93 l.15 */
function flowDAbsolution(cat: Catalogue): TriggeredEffect['flow'] {
  const activite = garanti(entreeDe('activities', 'penitence', cat), 'penitence', 'Activité');
  const enchainement = garanti(activite.flow?.kind === 'test' ? activite.flow : undefined, activite.id, 'Test');
  // Sans Pénitence due, rien à achever.
  const absoudre = (f: NonNullable<ActivityDef['flow']>): TriggeredEffect['flow'] => {
    if (f.kind === 'sequence') return { ...f, etapes: f.etapes.map(absoudre) };
    if (f.kind === 'si') return { kind: 'si', condition: f.condition, alors: absoudre(f.alors), ...(f.sinon ? { sinon: absoudre(f.sinon) } : {}) };
    return flowDeSesOps(opsHorsDeLEchec(f).filter(({ op }) => op !== 'penitenceAchevee'));
  };
  // lecture déclarée : le Test offert reprend celui que l'Activité écrit, décidé à son ouverture
  const { skill, difficulty } = enchainement.test;
  return { kind: 'test', test: { skill, difficulty, label: activite.label }, reussite: absoudre(enchainement.reussite), echec: EMPTY_FLOW };
}

/** Les pénitences de `actor` : chaque acte de son culte achève les Pénitences qu'il doit, ou, sans aucune due, lui offre de se
 *  faire absoudre du Péché qu'il porte. LDB 40 l.50, l.78-83, l.95 */
function sourceDesPenitences(actor: Combatant, cat: Catalogue): TriggerSource[] {
  const penitences = penitencesDe(culteDe(actor, cat), cat);
  const due = effetsAPenitence(actor).length > 0;
  if (!penitences.length || !aUneFauteARacheter(actor)) return [];
  const [{ dieu, cle }] = penitences;
  return [{
    key: cle, cap: 1, label: refLabel('gods', { id: dieu }, undefined, cat),
    effects: withSource(penitences.map(({ id: _id, label: _label, maison: _maison, dieu: _dieu, ...acte }): TriggeredEffect => (due
      ? effetDeLActe(acte, flowDeSesOps([{ op: 'penitenceAchevee' }]))
      : { trigger: acte.trigger, on: 'soi', flow: flowDAbsolution(cat), acte, optional: true })), { kind: 'dieu', id: dieu }),
  }];
}

/** La clé de l'acte `acte` à la scène, ou hors scène au lieu du groupe, quand il compte par lieu. LDB 17 l.83 */
const cleDeLActe = (s: Jeu, { cle, parLieu }: ActeReconnu): string => (parLieu ? `${cle}@${s.scene?.id ?? lieuDuGroupe(s)?.id ?? ''}` : cle);

/** L'acte `acte` a-t-il déjà payé `c` de la période, au lieu où il compte ? LDB 17 l.83 */
const dejaPaye = (s: Jeu, c: Combatant, acte: ActeReconnu, cat: Catalogue): boolean => acteDejaPaye(c, { ...acte, cle: cleDeLActe(s, acte) }, s.gameTime, cat);

/** Une offre de l'acte `acte` attend-elle la réponse de `c`, à la fenêtre ou dans la pile ? LDB 40 l.95 */
const offreSansReponse = (s: Jeu, c: Combatant, { cle }: ActeReconnu): boolean =>
  [s.pendingCascade, ...s.suspendedCascades].some((k) => k?.participants.some((e, i) => i >= k.cursor && e.actorId === c.id && e.meta?.acteOffert?.cle === cle));

/** `c` accepte ce qu'offre l'acte `acte` : il le paie, et le rend `true`, sauf s'il a déjà payé de la période. LDB 40 l.95 */
export function prendreLActe(get: Get, c: Combatant, acte: ActeReconnu): boolean {
  const s = get();
  const cat = catalogueDu(s);
  if (dejaPaye(s, c, acte, cat)) return false;
  payerLActe(s, c, acte, cat);
  return true;
}

/** L'acte `acte` de `c` paie-t-il : il n'a pas payé de la période, et le fait accompli est celui qu'il vise ; un acte à
 *  consentir, celui auquel `c` a consenti, sa victime jugée à la porte (`franchirLaPorte`), car le coup la change.
 *  LDB 17 l.81-83 ; LDB 40 l.25-31 */
function acteAPayer(s: Jeu, c: Combatant, acte: ActeReconnu, fait: FaitAccompli, cat: Catalogue): boolean {
  if (dejaPaye(s, c, acte, cat)) return false;
  if (!acte.consenti) return acteVise(acte, c, fait, cat);
  return !!c.infractionsConsenties?.includes(cleDuConsentement(acte.cle, fait.victime)) && acteVise({ ...acte, target: undefined }, c, fait, cat);
}

/** Note sur `c` que l'acte `acte` vient de payer, consentement consommé, et oublie ceux dont la période a tourné.
 *  LDB 17 l.83 ; LDB 40 l.25-31 */
function payerLActe(s: Jeu, c: Combatant, acte: ActeReconnu, cat: Catalogue): void {
  const culte = culteDe(c, cat);
  const periodes = new Map([...motivationDe(c, cat)?.actes ?? [], ...commandementsDe(culte, cat), ...penitencesDe(culte, cat)].map((a) => [a.cle, a.uneFoisPar]));
  const court = ([cle, paye]: [string, number]): boolean => {
    const uneFoisPar = estUnGesteFerme(cle) ? actesDeFoiDe(cat).gesteFerme : periodes.get(cle.split('@')[0]);
    return uneFoisPar !== undefined && !periodeEcoulee(paye, s.gameTime, uneFoisPar, cat);
  };
  c.actesReconnus = { ...Object.fromEntries(Object.entries(c.actesReconnus ?? {}).filter(court)), [cleDeLActe(s, acte)]: s.gameTime };
  if (acte.consenti) c.infractionsConsenties = c.infractionsConsenties?.filter((cle) => cle !== acte.cle && !cle.startsWith(`${acte.cle}@`));
}

/** `c` porte-t-il ce qui l'expose chaque jour à une Influence corruptrice : une source dont l'effet `onHorloge` quotidien sur `soi`
 *  mène, ses Conditions tenues, à une op `corruptionExposure` ? ADE II 21 l.166, l.181 ; LDB 46 l.92 */
export function exposeChaqueJour(get: Get, c: Combatant): boolean {
  const { campaignNarratif, gameTime, catalogue: cat } = get();
  const cc = combatConditionCtx(c, { catalogue: cat, caster: c, now: gameTime }, faitsDuLieu(get));
  return effectSourcesOf(c, objetDuNarratif(campaignNarratif, cat), undefined, cat).some(({ effects }) => effects.some((e) =>
    e.trigger === 'onHorloge' && estPeriodeDHorloge(e.tousLes) && 'jours' in e.tousLes && e.tousLes.jours === 1 && e.on === 'soi' && !walkFlow(e.flow, (n) => {
      if (n.kind === 'si') return evalCondition(n.condition, cc, cat) ? 'alors' : 'sinon';
      return n.kind === 'effet' && n.effet.type === 'ops' && n.effet.ops.some((o) => o.op === 'corruptionExposure' && o.niveau) ? 'stop' : undefined;
    })));
}

/** Les sources d'effet déclenché des Traits `traits`, portés ou conférés par une attaque : les effets de chaque
 *  Trait paramétrés par son instance (`withArg`) et tamponnés de leur provenance (`withSource`). SOURCE UNIQUE de
 *  la composition « Trait → effets », lue par `effectSourcesOf` et par les effets d'une manœuvre
 *  (`applyManeuverEffects`). ZI 15 l.19 */
export function effetsDesTraits(traits: readonly TraitInstance[], cat: Catalogue): TriggerSource[] {
  return traits.flatMap((tr) => {
    const d = entreeDe('traits', tr.id, cat);
    return d?.effects?.length ? [{ effects: withSource(withArg(d.effects, tr.arg, tr.value), { kind: 'trait', id: tr.id }), cap: 1, key: `trait:${tr.id}`, label: d.label ?? tr.id }] : [];
  });
}

/** `porteur` vient d'utiliser l'objet `it`, qu'il le garde ou non : SEUL émetteur d'`onObjetUtilise`, aux effets de cet objet seul,
 *  sa fiche puis ses Qualités en vigueur, une Qualité à `recharge` pour le seul pouvoir `depense` ; rien quand sa magie dort. Rend le
 *  journal de ces effets. L'engin dont l'objet est une pièce en est la victime ; `sortLu`, le Sort qu'il y lit. ADE II 21 l.162, l.169, l.210 ;
 *  LSS 09 l.59 ; DPG 34 l.431 ; VDM 76 l.76 */
export function utiliserLObjetPorte(get: Get, set: SetFn, porteur: Combatant, it: ItemInstance, depense?: PouvoirRechargeable | null, sortLu?: string): EntreeDuJournal[] {
  if (it.magieEndormie !== undefined) return [];
  const etat = get();
  const cat = catalogueDu(etat);
  const fiche = sourceDeFiche(porteur, it, true, objetDuNarratif(etat.campaignNarratif, cat), cat);
  const toutes = qualitesEnVigueur(porteur, it, cat);
  const payee = depense?.src.kind === 'qualite' ? toutes.find((q) => q.id === depense.src.id) : undefined;
  const qualites = toutes.filter((q) => q === payee || !q.data?.recharge).map((q) => sourceDeQualite(q, q.effects, it.uid, cat));
  const effets = [...(fiche ? [fiche] : []), ...qualites].flatMap((s) => s.effects);
  const engin = posteDeLaBataille(it.uid, etat.battle?.combatants ?? [])?.porteur;
  const lignes = applyTriggeredEffects(get, porteur, effets, 'onObjetUtilise', { set, victim: engin, objetUtilise: it.uid, ...(sortLu === undefined ? {} : { sort: () => ({ sourceSpellId: sortLu }) }) });
  return [...lignes, ...drainPendingLog(get, set).map((e) => e.entree)];
}

/** Un tag de STATUT (État ou état psy) — il porte `stacks` et son dispatch (`fireConditionEffects`/
 *  `firePsychEffects`) injecte ses pions ; les KINDS « durs » (arme/trait/qualité/talent) n'en ont pas. */
const isStatusSource = (s: TriggerSource): boolean => s.key.startsWith('cond:') || s.key.startsWith('psy:');

/** Effets déclenchés NON-statut (Atouts d'arme → Traits → Qualités → Talents) — sous-vue de `effectSourcesOf`, ceux de
 *  chaque effet actif à part, avec lui, les autres à plat. Les États/psy ont leur propre dispatch (avec pions), d'où le
 *  filtre. Ordre RNG figé. */
function effectsOf(actor: Combatant, resolveTrapping: TrappingResolver, weapon: Weapon | undefined, cat: Catalogue): Pick<TriggerSource, 'effects' | 'actif'>[] {
  const lots: Pick<TriggerSource, 'effects' | 'actif'>[] = [];
  for (const { effects, actif } of effectSourcesOf(actor, resolveTrapping, weapon, cat).filter((s) => !isStatusSource(s))) {
    const dernier = lots[lots.length - 1];
    if (lots.length && !dernier.actif && !actif) dernier.effects = [...dernier.effects, ...effects];
    else lots.push({ effects, actif });
  }
  return lots;
}

/** Ce que l'effet actif `e` transmet à ce que ses effets déclenchés posent : sa durée restante et le Sort qui l'a posé.
 *  LDB 46 l.122, l.163 */
export const sortDeLEffet = ({ duration, spell, sourceSpellId, casesDeZone }: ActiveEffect): Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime' | 'defaultDuree' | 'sourceSpell' | 'sourceSpellId' | 'casesDeZone'> => ({
  ...ctxDeLaDuree(duration), ...(casesDeZone ? { casesDeZone } : {}),
  ...(spell ? { sourceSpell: spell } : {}), ...(sourceSpellId ? { sourceSpellId } : {}),
});

/** Une SOURCE d'effets déclenchés du combattant, AVEC son identité (`key`) et son plafond (`cap`) —
 *  nécessaires aux ATTAQUES GRATUITES (imputation /Round par source ; plafond par source). `stacks` = pions
 *  de la source quand c'est un STATUT (État/psy), injectés dans le `ctx` du dispatch ; absent sinon. */
export interface TriggerSource { effects: TriggeredEffect[]; cap: number; key: string; label: string; stacks?: number;
  /** L'instance d'affliction psychologique que la source représente (statut `psy:`). */
  affliction?: PsychAffliction;
  /** L'effet actif que la source représente (`actif:`). */
  actif?: ActiveEffect;
  /** L'État source est une Condition du livre (`EtatData.condition`). CRB 042 l.13 */
  condition?: true; }

/** Sources d'attaque gratuite DÉCLENCHÉE = LES MÊMES sources que le dispatcher (`effectSourcesOf`, source
 *  unique, arme de la touche comprise) — `resolveFreeAttacks` joue celles qui portent un `grantFreeAttack`
 *  (`flowHasFreeAttack`), que le bus saute, quel que soit le KIND (Atout d'arme/Trait/Qualité/Talent/État/psy). NB : l'attaque libre « disponible » de la
 *  Frénésie vit dans son `passive` (`when:'available'`) → `hasFreeWeaponAttack`/`aiAvailableFreeAttack`, pas ici. */
export function freeAttackSourcesOf(
  actor: Combatant, resolveTrapping: TrappingResolver, weapon: Weapon | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): TriggerSource[] {
  return effectSourcesOf(actor, resolveTrapping, weapon, cat);
}

/** Les combattants qu'un effet atteint, ou le dé que son rayon ou sa cible au hasard attend à la porte ; `candidats` :
 *  les ids que ce dé départage, sa face `n` désignant le `n`-ième. */
type Ciblage = { cibles: Combatant[] } | { demande: DemandeDe; candidats?: string[] };

/** Les gens vivants à bord de la coque `coque` : son équipage en bataille, sauf qui la tire (`tireLaCoque`), et de même pour celle que le
 *  navire du trajet a mise à l'eau (`TravelPlan.aLEau`) ; ceux du groupe qui n'y sont pas pour celle du trajet ; personne pour une autre. */
export function vivantsABord(s: Jeu, coque: Combatant, cat: Catalogue): Combatant[] {
  const gens = s.battle?.combatants.some((c) => c.id === coque.id) ? s.battle.combatants.filter((c) => shipOfCrew(s.battle!.combatants, c.id)?.id === coque.id && !tireLaCoque(c, cat))
    : s.travelPlan?.aLEau?.id === coque.id ? porteursDuGroupe(s).filter((c) => coque.crewIds?.includes(c.id))
    : s.travelPlan?.vehicle?.id === coque.id ? porteursDuGroupe(s).filter((c) => !s.travelPlan?.aLEau?.crewIds?.includes(c.id)) : [];
  return gens.filter((c) => !c.dead);
}
/** Le véhicule d'un effet à `on: 'sonVehicule'` : celui où `acteur` est à bord, ou lui-même s'il en est un. EW 17 l.24 ; EW 18 l.9 */
const vehiculeDeLActeur = (combatants: Combatant[], acteur: Combatant, cat: Catalogue): Combatant | undefined =>
  (isVehicle(acteur) ? acteur : vehiculeDeBord(combatants, acteur, cat));

/** Hors combat, ceux que le rayon de `actor` peut atteindre, chacun à sa place : autour du groupe dans la scène où il se tient ; sans elle,
 *  ceux du groupe qui sont là, ou le seul `actor` en intermède. LDB 47 l.28 ; VDM 12 l.295 */
function placesHorsCombat(s: ReturnType<Get>, actor: Combatant): { acteur: Combatant; place: Combatant }[] {
  const ensemble = (gens: readonly Combatant[]) => gens.map((acteur) => ({ acteur, place: { ...acteur, pos: { x: 0, y: 0 } } }));
  if (s.interlude) return ensemble([actor]);
  return sceneDuLieu(s) ? acteursPlaces(s) : ensemble(porteursDuGroupe(s).filter((c) => !!caseDuCorps(s, c)));
}

/** Les combattants à portée du centre de l'aire `on` : tous ceux du combat, ou ceux de `placesHorsCombat`. */
function ceuxDeLAire(get: Get, actor: Combatant, on: Extract<EffectTargeting, { near: unknown }>, source: EffectSource | undefined, ctx: Partial<TriggerCtx>, cat: Catalogue): Ciblage {
  const { battle } = get();
  if (!battle && on.near !== 'soi') return { cibles: [] };
  const places = battle ? battle.combatants.map((c) => ({ acteur: c, place: c })) : placesHorsCombat(get(), actor);
  const presents = places.map((p) => p.place);
  const scene = battle || sceneDuLieu(get()) ? get().scene : null;
  const acteurs = (retenus: readonly Combatant[]) => places.filter((p) => retenus.includes(p.place)).map((p) => p.acteur);
  const center = on.near !== 'soi' ? ctx.victim : battle ? actor : presents.find((c) => c.id === actor.id);
  if (!center?.pos) return { cibles: [] };
  const cleDeLaCible = cleDeDe(0, 'cible');
  const face = ctx.des?.get(cleDeLaCible);
  if (ctx.candidats && face !== undefined) return { cibles: acteurs(presents.filter((c) => c.id === ctx.candidats![face - 1])) };
  const label = source ? libelleDeLEntite(source, cat) : nomDeSource(undefined);
  const echelle = echelleDe(scene);
  let manque: DemandeDe | undefined;
  const metres = valeurAuxDes(on.radiusM, ctx.lanceur ?? actor, (spec, rang) => {
    const cle = cleDeDe(rang, 'rayon');
    const tombe = ctx.des?.get(cle);
    if (tombe === undefined) manque ??= { cle, spec, libelle: tr('eff.ciblage.rayon', { label, cibles: onLabel(on, cat) }), ...(typeof on.radiusM === 'object' && 'dice' in on.radiusM ? { unite: 'm' } : {}) };
    return tombe ?? 0;
  }, cat, ctx.indice, ctx.stacks, ctx.engagedAdvantageGap, ctx.woundsDealt, { issue: ctx.issue });
  if (manque) return { demande: manque };
  const radius = porteeEnCases(metres, echelle);
  const inner = on.radiusInnerM === undefined ? undefined : porteeEnCases(on.radiusInnerM, echelle);
  const dist = (c: Combatant) => distanceDeCombat(scene, center, c, cat);
  const inclus = on.centreCompris ? center.id : undefined; // #4202
  // ORCHESTRATEUR d'aire PARTAGÉ (combatantsWithinRadius), distance d'EMPREINTE (la Taille compte) : un effet
  // déclenché SOURCE-AGNOSTIQUE (Trait/Talent/Atout/État portant `on:{near,radiusM}`) applique son Flow
  // de GameOps à TOUTES les cibles du rayon — MÊME collecte que munitions/zoneBlast/manœuvres.
  const { parmi } = on;
  const candidats = combatantsWithinRadius(scene, center.pos, center.altitude, radius, presents,
    (c) => (c.id === inclus || (c.id !== center.id && c.id !== actor.id)) && !isOutOfAction(c, cat) && !bordQuiSepare(presents, center.id !== actor.id && isVehicle(center) ? undefined : center, c, cat)
      && (inner === undefined || dist(c) > inner)
      && (!parmi || evalCondition(parmi, combatConditionCtx(c, { caster: actor, centreDeZone: center.pos, catalogue: cat }, faitsDuLieu(get)), cat)),
    (_ctr, c) => dist(c));
  if (!on.auHasard || candidats.length < 2) return { cibles: acteurs(candidats) };
  return {
    demande: { cle: cleDeLaCible, spec: { n: 1, sides: candidats.length }, libelle: tr('eff.ciblage.cible', { label, candidats: candidats.map((c, i) => `${i + 1} ${nomDe(c)}`).join(', ') }) },
    candidats: candidats.map((c) => c.id),
  };
}

/** Combattants visés par `eff` selon son `on` (le porteur, la victime touchée, ou TOUS ceux Engagés
 *  avec lui — Sang corrosif : « tous ceux qui sont Engagés avec elle », alliés compris). PUR : les dés du rayon et de la
 *  cible au hasard se lisent dans `ctx.des`, le premier qui manque est rendu en demande. Un seul candidat ne se tire pas. */
function targetsFor(get: Get, actor: Combatant, { trigger, on, source }: TriggeredEffect, ctx: Partial<TriggerCtx>, cat: Catalogue): Ciblage {
  const { victim } = ctx;
  if (on === 'soi') return { cibles: [actor] };
  if (on === 'victime') return { cibles: victim ? [victim] : [] };
  if (on === 'maitre') return { cibles: possessionEnJeu(get(), actor.id) ? autresDuLien(get(), actor) : (get().battle?.combatants ?? []).filter((c) => c.id === actor.summon?.byId) }; // HEPG 42 l.181
  if (on === 'aBord' && isVehicle(actor)) return { cibles: vivantsABord(get(), actor, cat) }; // DPG 30 l.117
  const { battle } = get();
  if (on === 'sonVehicule') { // EW 18 l.9 ; EW 19 l.122 ; DPG 30 l.117
    const vehicule = vehiculeDeLActeur(battle?.combatants ?? [], actor, cat);
    return { cibles: vehicule && !etatAZeroTenu(vehicule, cat) ? [vehicule] : [] };
  }
  if (on === 'invocation') { // LSS 55 l.49 ; ADE3 64 l.29
    return { cibles: [...(battle?.combatants ?? []), ...invocationsEnScene(get())].filter((c) => c.summon?.byId === actor.id && (source?.kind === 'sort' || source?.kind === 'priere') && c.summon.spellId === source.id && (ctx.actif?.lancement === undefined || c.summon.lancement === ctx.actif.lancement) && (trigger !== 'onInvocation' || c.id === victim?.id)) };
  }
  if (on === 'porteurs') { // HEPG 42 l.197 ; VDM 57 l.31
    return { cibles: acteursEnJeu(get()).filter((c) => source?.kind === 'sort' && [...c.activeEffects ?? [], ...c.conditions.flatMap((x) => x.pionsLies ?? [])].some((e) => isFromSpell(e, source.id, actor.id))) };
  }
  if (typeof on === 'object' && 'near' in on) return ceuxDeLAire(get, actor, on, source, ctx, cat);
  if (!battle) return { cibles: [] };
  if (on === 'cavalier') return { cibles: battle.combatants.filter((c) => c.id === actor.riderId) };
  if (on === 'empoigne') { // les adversaires EMPOIGNÉS par le porteur (`grapplingWith`) — la victime absorbée
    const held = new Set(actor.grapplingWith ?? []);
    return { cibles: battle.combatants.filter((c) => held.has(c.id)) };
  }
  if (on === 'aBord') { // SWC 05 l.107
    return { cibles: bordDe(battle.combatants, actor, cat)?.gens.filter((c) => c.id !== actor.id) ?? [] };
  }
  if (on === 'temoins') {
    const { scene } = get();
    return { cibles: scene ? battle.combatants.filter((f) => campOf(f) !== campOf(actor) && !isOutOfAction(f, cat)
      && !sourcesEnVue(battle, scene, voileDuLieu(get(), f), f, (c) => c.id === actor.id, cat).next().done) : [] };
  }
  if (typeof on === 'object') {
    if ('station' in on) { // SWC 05 l.163
      const bord = bordDe(battle.combatants, actor, cat);
      if (!bord || (on.enMarche && !seDeplace(bord.vehicule))) return { cibles: [] };
      const tenants = bord.corps.filter((c) => c.station === on.station.id && !isOutOfAction(c, cat));
      return { cibles: on.vacante ? (tenants.length ? [] : [bord.vehicule]) : tenants };
    }
    if ('pick' in on) {
      // SÉLECTION d'un nombre LIMITÉ d'adversaires Engagés à engloutir (Absorption : « UN adversaire de taille
      // égale ou inférieure », un à la fois). Capacité restante = `max` − empoignés déjà tenus (un seul à la
      // fois pour max:1) ; candidats = Engagés vivants non encore tenus, de Taille ≤ la sienne, les + proches.
      const held = actor.grapplingWith ?? [];
      const capacity = Math.max(0, on.max - held.length);
      if (capacity === 0) return { cibles: [] };
      const selfSize = cranDeTaille(tailleCourante(actor), cat);
      const eligible = battle.combatants.filter((c) =>
        c.id !== actor.id && campOf(c) !== campOf(actor)
        && isEngagedWith(actor, c, cat) && !held.includes(c.id)
        && (on.sizeAtMost !== 'soi' || cranDeTaille(tailleCourante(c), cat) <= selfSize));
      eligible.sort((a, b) => distanceDeCombat(get().scene, actor, a, cat) - distanceDeCombat(get().scene, actor, b, cat)); // les plus proches d'abord
      return { cibles: eligible.slice(0, capacity) };
    }
  }
  return { cibles: engagesDe(actor, battle.combatants, cat) }; // 'engages'
}

/** Contexte d'application d'effets déclenchés. `issue` (l'issue du jet du porteur de l'effet) alimente les
 *  échelles de DR et la Condition `maladresse` ; `woundsDealt` alimente le Vol de vie (op `lifeSteal`). */
export interface TriggerCtx {
  /** Le Sort dont l'attribut se joue, sa durée et son identité dissipable : versés aux seuls effets qui lisent `sortEnJeu`.
   *  CRB 071 l.507 ; CRB 074 l.11, l.39 */
  sort?: () => Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime' | 'sourceSpell' | 'sourceSpellId'>;
  /** L'effet actif qui porte ces effets (`TriggerSource.actif`) : ce qu'ils posent en hérite (`sortDeLEffet`). LDB 46 l.122, l.163 */
  actif?: ActiveEffect;
  victim?: Combatant; weapon?: Weapon; issue?: IssueDeTest; woundsDealt?: number;
  /** Le jet pour toucher de la touche (`OpsCtx.jet`). */
  jet?: JetPourToucher;
  /** Le Round que l'effet joue hors bataille : celui d'un jour de route. MDG 70 l.64 */
  round?: number;
  /** Minute de l'événement (`OpsCtx.now`) : celle de l'échéance pour `onHorloge`, à défaut l'heure de la partie. */
  now?: number;
  /** Le porteur est au feu d'un camp (`OpsCtx.auFeuDuCamp`). */
  auFeuDuCamp?: true;
  /** Les dés tombés à la porte pour le ciblage de l'effet, par clé (`cleDeDe`), et les ids que départage celui de la cible
   *  au hasard : posés par la reprise de l'étape `ciblesDeLEffet`. */
  des?: ReadonlyMap<string, number>;
  candidats?: readonly string[];
  /** Blessures que la victime reçoit de la touche (`OpsCtx.blessuresRecues`). CRB 086 l.262 */
  blessuresRecues?: number;
  /** Les défenses de la victime contre cette attaque (`OpsCtx.defenses`). ADE II 21 l.479 ; LSS 42 l.65 */
  defenses?: OpsCtx['defenses'];
  /** Indice de l'attaque naturelle d'une MANŒUVRE, ou NI du Sort dont l'attribut se joue (TOS 28 l.11 ; CCF 14 l.29) — alimente les Formula `{indiceOf}` (Dégâts en GameOp). */
  indice?: number;
  /** Nombre de PIONS de l'État qui déclenche un `effects: onRoundEnd` — alimente les Formula `{stacks:'self'}`
   *  (Empoisonné « 1 PB/pion »). Posé par `fireConditionEffects`. */
  stacks?: number;
  /** Écart d'Avantage avec les adversaires Engagés — alimente la Formula `{engagedAdvantageGap}` ET la
   *  Condition `engagedAdvantageGap` (Instable). Calculé par `applyTriggeredEffects` sur la `battle`. */
  engagedAdvantageGap?: number;
  /** Avance d'Avantage SIGNÉE sur tous les adversaires Engagés — alimente la Condition `engagedAdvantageLead`
   *  (Absorption). Calculée par `applyTriggeredEffects` sur la `battle`. */
  engagedAdvantageLead?: number;
  /** Localisation de la touche courante (dé inversé) — alimente la Condition Flow `location` (Assommante). */
  location?: HitLocation;
  /** L'emplacement de coque touché (`OpsCtx.emplacement`). EER 014 l.49 */
  emplacement?: string;
  /** DR du Test d'Incantation dont naît l'effet joué : celui de l'effet actif qui le porte, ou du Sort qui touche.
   *  VDM 63 l.267 ; LDB 48 l.106 */
  drDIncantation?: OpsCtx['drDIncantation'];
  /** Le sort lancé qui cause l'événement (`onZeroWounds`, `onDeath`, `onMutation`) — alimente la Condition `parCeSort`.
   *  EDOC 104 l.52, l.78 */
  cause?: EffectSource;
  /** Le lanceur du sort dont l'effet joue (`SpellData.declenches`) : le référent et l'auteur de ses ops, à la place du porteur. */
  lanceur?: Combatant;
  /** KIND de l'attaque courante (`creatureAttackKind` : 'morsure'/'cornes'/…) — alimente la Condition Flow
   *  `attackKind` (Vampirique : Vol de vie sur Morsure seulement). */
  attackKind?: string;
  /** Faits de l'arme qui touche ou attaque le porteur (`onHitTaken`, `onAttacked`), jamais l'arme elle-même, qui ferait d'elle une source
   *  d'effets du porteur : sa matière et le contact du corps (`natural` ou mains nues) alimentent la Condition
   *  `armeAdverse` ; sa main (`Weapon.hand`). LRCC 23 l.245 */
  matiereAdverse?: MatiereDObjet;
  contactDuCorps?: boolean;
  mainAdverse?: Main;
  /** Groupe de l'arme du coup (`groupeDeLArme`), aussi à `onCrit` — alimente la Condition `armeDuGroupe`. CRB 086 l.232-234 */
  groupeAdverse?: string;
  /** CAUSE de l'effarouchement courant ('noise'/'magic', LDB 85 l.197) — alimente la Condition Flow
   *  `startleCause` (exemption Dressé : Guerre ignore les bruits, Magie ignore la magie). Posé par les
   *  émetteurs `onStartled` (arme à feu/Explosion → 'noise' ; incantation → 'magic'). */
  startleCause?: 'noise' | 'magic';
  /** L'instance d'affliction psychologique dont les effets sont joués — posée par `firePsychEffects`. */
  affliction?: PsychAffliction;
  /** L'effet entre au pool des pertes de fin de Round entre Conditions (`OpsCtx.pertesDeFinDeRound`). */
  pertesDeFinDeRound?: true;
  /** ID de l'État qui vient d'être GAGNÉ (déclencheur `onGainCondition`) ou que tenait le Sort (`onMortDUnAffecte`) — filtre les effets dont
   *  `condition` ne le matche pas (Mâchoires d'acier : `condition:'sonne'`). */
  conditionName?: string;
  /** Le sort que le porteur vient de dissiper (`onSortDissipe`) : alimente `OpsCtx.sortDissipe`. DPG 34 l.225 */
  sortDissipe?: string;
  /** La nature du lieu où le porteur va entrer (`onAvantDEntrer`). VDM 67 l.20 */
  entree?: NatureDEntree;
  /** Le Trait Psychologique qui vient d'emporter le porteur (`onEtatPsychologique`) — filtre les effets par `psych`. */
  etatPsychologique?: string;
  /** La pose de l'État `conditionName` met-elle l'élan du porteur en jeu (`FaitsDeLaPose`, `onGainCondition`) — alimente
   *  la Condition `elanEnJeu`. CRB 021 l.518 */
  elanEnJeu?: boolean;
  /** Les Types des Dégâts de la perte (`onWoundLoss`) — alimentent la Condition `typeDesDegats`. LDB 85 l.59 ; CRB 115 l.23 */
  typesDesDegats?: readonly string[];
  /** L'arme tenue que vise l'événement (`onDesarmement`, `onSaisieEnLAir`, `onTestDArmeGagne`) — alimente `OpsCtx.armeVisee`. CRB 021 l.195 ; DPG 34 l.85 */
  armeVisee?: Weapon;
  /** Uid de l'objet utilisé (`onObjetUtilise`) — alimente `OpsCtx.objetUtilise`. DPG 34 l.431 */
  objetUtilise?: string;
  /** Qui recueille les Expositions à la Corruption, à la place des crochets de `set` (`jouerLEcheance`). */
  onCorruptionExposure?: OpsCtx['onCorruptionExposure'];
  /** Où tombe l'objet que lâche la victime (`onDesarmement`) — alimente `OpsCtx.onLacher`. CRB 021 l.195 */
  onLacher?: OpsCtx['onLacher'];
  /** TYPE de l'attaque courante (`weapon.type` : 'melee'/'distance') — filtre les effets `onHit`/`onKill`
   *  dont `attackType` ne le matche pas. Posé par les émetteurs onHit/onHitTaken/onAttacked/onKill. */
  attackType?: 'melee' | 'distance';
  /** Le Sort abouti d'`onCastResolved` — filtre les effets `domains` —, ou celui de l'Imparfaite d'`onMiscast` — filtre les effets
   *  `surLeSortOuvert`. */
  sortLance?: { id: string; domain?: SpellData['domain'] };
  /** D'où naît la Blessure critique (`onCrit`) — filtre les effets `coupCritique` par `estUnCoupCritique`. */
  origine?: OrigineCritique;
  /** Le Critique ne pose aucune Blessure critique (`onCrit`) — seuls les effets `coupCritique` s'exercent.
   *  EDOC 047 l.25 ; #4202. */
  sansBlessureCritique?: boolean;
  /** `set` du store — fourni quand un Test de trigger peut être routé en cascade influençable (héros
   *  manuel) ou résolu inline (ennemi/auto). Câblé sur tous les `fireTriggers` de combat (onHit/
   *  onWoundLoss/onKill/onStartled/onRoundStart/Domaine + manœuvres) ; INERTE tant qu'aucune donnée de
   *  trigger ne porte un nœud Flow `test` au 1ᵉʳ niveau (seul Mâchoires d'acier en a un, `onGainCondition`,
   *  câblé via le hook du store). Absent → pas de routage (les flows non-`test` passent par
   *  `runPureFlowLines`, qui rend les entrées tissées inline par l'appelant). */
  set?: SetFn;
  /** Les frappes qu'accordent les effets d'une manœuvre se jouent ici, en file (`mettreLesFrappesEnFile`) : leur clé
   *  d'imputation, et les porteurs de suite (`comptePorteursDeSuite`) d'avant la manœuvre, au-delà desquels la main est
   *  tenue et chaque effet se confie. #7491 */
  frappes?: { key: string; porteurs: number };
  /** Compte des effets EXERCÉS (passés par l'enveloppe `ciblesDeLEffet`), tenu par l'émetteur qui le fournit
   *  (`emitCombatEvent`). */
  exercices?: { n: number };
  /** Le Test dont l'issue se joue (`jouerLIssueDuTest`). */
  test?: JetDeTest;
  /** Ce que met en usage, accomplit ou augmente le porteur (`onPort`, `onActivite`, `onAugmentation`). */
  objets?: FaitAccompli['objets'];
  activite?: FaitAccompli['activite'];
  caracteristique?: FaitAccompli['caracteristique'];
  /** Pose le drapeau `deferInteractiveTest` sur la résolution d'un Test routé : un porteur SURFACÉ
   *  (`surfaceOf` — un siège humain QUELCONQUE le tient, cadence manuelle) ne pousse PAS son étape ICI
   *  (la cascade n'est pas ouverte au moment où le hook `end-of-round` diffuse) — elle est COLLECTÉE par
   *  `collectHeroRoundEndUpkeep`, qui porte le prédicat MIROIR. Ce que personne ne tient (IA, cadence
   *  auto) reste résolu inline. */
  deferInteractiveTest?: boolean;
  /** Un sous-Test se résout sur place, sans router ; un dé s'ouvre à la porte quand même (`exercerSurLaCible`). */
  enLigne?: boolean; }

/** Les faits à plat de l'arme qui touche ou attaque, pour le contexte d'`onHitTaken` et d'`onAttacked` du visé et d'`onCrit` de
 *  l'auteur. LRCC 23 l.245 ; LDB 48 l.134 ; LDB 62 l.28 ; CRB 086 l.232-234 */
export function faitsDeLArmeAdverse(weapon: Weapon, cat: Catalogue): Pick<TriggerCtx, 'matiereAdverse' | 'contactDuCorps' | 'mainAdverse' | 'groupeAdverse' | 'attackKind' | 'attackType' | 'typesDesDegats'> {
  return { typesDesDegats: typesDeLArme(weapon, cat), matiereAdverse: weapon.matiere, contactDuCorps: weapon.natural === true || isUnarmed(weapon), mainAdverse: weapon.hand, groupeAdverse: groupeDeLArme(weapon, cat), attackKind: weapon.attackKind, attackType: weapon.type };
}

/** Flow INTERACTIF (`flowHasTest`) atteint SANS `set` (la voie cadence-aware `routeTriggeredTest` en exige un) : un `test` TOP-LEVEL se joue
 *  inline ; toute autre forme n'a pas de voie d'interaction ici — ses parties PURES jouent (l'État
 *  automatique d'un Critique de Taillade), le nœud `choix` n'est PAS offert. Un `test` ENFOUI lève
 *  toujours (`resolveInlineFlowTest`) : une branche de jet muette n'est jamais acceptable. */
function resoudreSansRouteur(t: Combatant, actor: Combatant, flow: Flow, ctx: OpsCtx, get: Get, set?: SetFn): EntreeDuJournal[] {
  if (flow.kind === 'test' || !flowHasChoiceSeulement(flow)) return resolveInlineFlowTest(t, actor, flow, ctx, get, set);
  return runPureFlowLines(t, actor, flow, ctx, faitsDuLieu(get));
}

/** Le Flow ne doit son caractère interactif qu'à des nœuds `choix` (aucun `test` à jouer). */
function flowHasChoiceSeulement(flow: Flow): boolean {
  switch (flow.kind) {
    case 'effet': return true;
    case 'test': return false;
    // Un `choix` n'est PAS une feuille : ses branches portent souvent LE Test (« Vous pouvez… » →
    // jet, Déstabilisante). Sans descendre, un `test` enfoui sous un `choix` serait rendu MUET par
    // `runPureFlowLines`, qui n'a aucun `case 'choix'`.
    case 'choix': return flow.options.every((o) => !o.flow || flowHasChoiceSeulement(o.flow));
    case 'repartition': return !flow.effects || flowHasChoiceSeulement(flow.effects);
    case 'sequence': return flow.etapes.every(flowHasChoiceSeulement);
    case 'si': return flowHasChoiceSeulement(flow.alors) && (flow.sinon ? flowHasChoiceSeulement(flow.sinon) : true);
    case 'pourChaque':
    case 'repeter': return flowHasChoiceSeulement(flow.faire);
    case 'quantite': return false;
  }
}

/** Écart d'Avantage de `actor` avec ses adversaires ENGAGÉS : `max(0, meilleur Avantage ennemi engagé −
 *  le sien)`, 0 hors combat ou sans adversaire engagé ; chaque ennemi compte en plus son `avantageCompte`. Instable :
 *  LDB 85 l.199 ; CRB 115 l.362 ; ADE II 21 l.239 */
function engagedAdvantageGap(get: Get, actor: Combatant, cat: Catalogue): number {
  const battle = get().battle;
  if (!battle) return 0;
  const foes = engagesDe(actor, battle.combatants, cat).filter((e) => campOf(e) !== campOf(actor));
  if (!foes.length) return 0;
  const compte = (e: Combatant): number => passiveMods(e, cat).reduce((n, { op }) => n + (op.op === 'avantageCompte' && !op.attaque && viseParLePassif(op, { attaquant: e, cible: actor }, cat) ? op.amount : 0), elanDe(e));
  return Math.max(0, Math.max(...foes.map(compte)) - elanDe(actor));
}

/** AVANCE d'Avantage de `actor` sur TOUS ses adversaires ENGAGÉS : `son Avantage − le meilleur Avantage
 *  ennemi engagé`, SIGNÉE et non bornée (≠ `engagedAdvantageGap` qui clampe à ≥ 0 l'excès ENNEMI). `> 0` =
 *  Avantage STRICTEMENT supérieur à tous (Absorption « si la créature a un Avantage plus élevé que tous les
 *  adversaires engagés », EDO 82 l.53). Hors combat / sans foe engagé = 0. Valeur RELATIONNELLE de l'arène. */
function engagedAdvantageLead(get: Get, actor: Combatant, cat: Catalogue): number {
  const battle = get().battle;
  if (!battle) return 0;
  const foes = engagesDe(actor, battle.combatants, cat).filter((e) => campOf(e) !== campOf(actor));
  if (!foes.length) return 0;
  return elanDe(actor) - Math.max(...foes.map((e) => elanDe(e)));
}

/** Les alliés au contact d'`actor` parmi `combatants` (`alliesAuContactParmi`), que lit la Condition `allieAuContact` : en vues
 *  d'acteur À PLAT (sans accesseur), portables par le `meta` d'une étape différée. LDB 85 l.335 */
export const vuesDesAlliesAuContact = (scene: Scene | null, combatants: readonly Combatant[], actor: Combatant, cat: Catalogue): ActorView[] =>
  (actor.pos ? alliesAuContactParmi(scene, combatants, actor, cat) : []).flatMap((allie) => {
    const vue = buildActorView(allie, cat);
    return vue ? [{ ...vue }] : [];
  });

/** Le relevé d'arène (`vuesDesAlliesAuContact`) que le dispatcher pose au début du Round. */
export function releveDeRound(get: Get, actor: Combatant): ActorView[] {
  const etat = get();
  return etat.battle ? vuesDesAlliesAuContact(etat.scene, etat.battle.combatants, actor, catalogueDu(etat)) : [];
}

/** Verdict `cibleEnVue` de `actor` sur la cible que retient le Sort de son effet `actif` (op `localisationVisee`), à défaut sur qui l'a
 *  lancé, vivant et en Ligne de Vue ; `undefined` hors d'un Sort. PDTC 27 l.63 ; LDB 43 l.129 */
function cibleDuSortEnVue(get: Get, actor: Combatant, actif: ActiveEffect | undefined): CibleEnVue | undefined {
  const { battle, scene, catalogue: cat } = get();
  const retenue = !actif?.sourceSpellId ? undefined : effetsAgissants(actor).filter((e) => e.sourceSpellId === actif.sourceSpellId)
    .flatMap((e) => e.passive ?? []).find((op) => op.op === 'localisationVisee');
  const autre = retenue?.cibleDuSort ?? (actif && lancerDe(actif)?.casterId);
  if (!battle || !scene || autre === undefined) return undefined;
  if (autre === actor.id) return { present: true, hostile: false };
  const vue = [...sourcesEnVue(battle, scene, voileDuLieu(get(), actor), actor, (c) => c.id === autre && !c.dead, cat)][0];
  return { present: !!vue, hostile: !!vue && campOf(vue) !== campOf(actor) };
}

/** Verdict `cibleEnVue` de l'instance `affliction` de `actor` parmi les sources en vue (combattants en Ligne
 *  de Vue, étiquette de la scène) ; `undefined` hors combat, sans instance ou sans Cible. */
function mesurerCibleEnVue(get: Get, actor: Combatant, affliction: PsychAffliction | undefined): CibleEnVue | undefined {
  const { battle, scene, campaignNarratif, catalogue: cat } = get();
  if (!battle || !scene || affliction?.cible === undefined) return undefined;
  return cibleEnVue(actor, affliction, sourcesPsyEnVue(battle, scene, voileDuLieu(get(), actor), actor, (s) => !s.dead, objetDuNarratif(campaignNarratif, cat), cat), cat);
}

/** ENVELOPPE d'un effet déclenché : les combattants où `eff` s'exerce pour `trigger` dans `ctx` — vide
 *  quand l'effet ne réagit pas à cet événement — ou le dé que son ciblage attend. SOURCE UNIQUE lue par le bus (`applyTriggeredEffects`) et par le
 *  résolveur des attaques gratuites (`resolveFreeAttacks`, combat/gratuites) : un effet s'exerce aux MÊMES conditions
 *  quel que soit son émetteur. L'effet y ressort ses valeurs liées tombées (`lierLesValeurs`). */
export function ciblesDeLEffet(
  get: Get, actor: Combatant, eff: TriggeredEffect, trigger: EffectTrigger,
  ctx: Partial<TriggerCtx>,
): (Extract<Ciblage, { cibles: Combatant[] }> & { eff: TriggeredEffect }) | Extract<Ciblage, { demande: DemandeDe }> {
  const aucune = { cibles: [], eff };
  if (eff.trigger !== trigger) return aucune;
  // Filtre `onGainCondition` et `onMortDUnAffecte` : ne réagit qu'à l'État de l'événement (Mâchoires → 'sonne').
  if (eff.etat && eff.etat !== ctx.conditionName) return aucune;
  if (eff.psychType && eff.psychType !== (ctx.etatPsychologique ?? ctx.test?.psych)) return aucune;
  if (eff.skills && !eff.skills.some((s) => s.id === ctx.test?.teste.skill?.id)) return aucune;
  if (eff.characteristic && (!ctx.test || effectiveSkillCharKey(actor, ctx.test.teste, undefined, get().catalogue) !== eff.characteristic)) return aucune;
  if (eff.enDefense && !ctx.test?.enDefense && ctx.test?.contexte !== 'dissipation') return aucune;
  if (eff.retient || (eff.entree && eff.entree !== ctx.entree)) return aucune;
  // Filtre par TYPE d'attaque : un effet `attackType` ne réagit qu'à ce type.
  if (eff.attackType && eff.attackType !== ctx.attackType) return aucune;
  if (eff.domains && (!ctx.sortLance || (eff.source?.kind === 'sort' && eff.source.id === ctx.sortLance.id) || !eff.domains.some((id) => id === ctx.sortLance!.domain?.id))) return aucune;
  if (eff.spells && !eff.spells.some((id) => id === ctx.sortLance?.id)) return aucune;
  if (eff.surLeSortOuvert && !actor.activeEffects?.some((e) => e.sortOuvert && e.sortOuvert.spell === ctx.sortLance?.id && e.source?.kind === eff.source?.kind && e.source?.id === eff.source?.id)) return aucune;
  if (eff.parLeLanceur && (!eff.lanceurId || eff.lanceurId !== ctx.victim?.id)) return aucune;
  if (eff.coupCritique && !estUnCoupCritique(ctx.origine)) return aucune;
  if (ctx.sansBlessureCritique && !eff.coupCritique) return aucune;
  const cat = catalogueDu(get());
  if (eff.acte && !acteAPayer(get(), actor, eff.acte, { trigger, victime: ctx.victim, objets: ctx.objets, activite: ctx.activite, caracteristique: ctx.caracteristique, test: ctx.test }, cat)) return aucune;
  const ciblage = targetsFor(get, actor, eff, ctx, cat);
  if ('demande' in ciblage) return ciblage;
  const cibles = ciblage.cibles.filter((t) =>
    // LDB 13 l.171 ; #4372
    (eff.on !== 'engages' || trigger !== 'onRoundStart' || resteEngageAuRoundSuivant(actor, t))
    // On n'applique pas un effet à une cible DÉJÀ hors de combat (pas d'éclaboussure sur un cadavre) —
    // SAUF le PORTEUR réagissant à SON PROPRE événement (`on:'self'`) : une unité doit pouvoir réagir à
    // sa propre chute (Démoniaque banni à 0 PB, futur « éclate/se dédouble à la mort »), et SAUF la victime
    // d'`onKill`, hors de combat par définition. Les déclencheurs
    // de FRONTIÈRE de round (`onRoundEnd`/`onRoundStart`) filtrent eux-mêmes les hors-combat côté appelant.
    // Le `maitre` éprouvé l'est jusqu'à sa mort (`autresDuLien`). ADE3 70 l.49
    // Les gens d'une coque (`vivantsABord`) le subissent évanouis, comme les porteurs du Sort. LDB 18 l.344 ; VDM 57 l.29-31
    && !(isOutOfAction(t, cat) && t.id !== actor.id && eff.on !== 'maitre' && !(eff.on === 'porteurs' && !t.dead) && trigger !== 'onKill' && !(eff.on === 'aBord' && isVehicle(actor)))
    // Effet OPT-IN (`optional`, RAW « Vous pouvez… » — Contrôle de la Frénésie LDB 10) : seul un porteur
    // SURFACÉ décide (`surfaceDuChoix` — le siège qui le tient, quel qu'il soit, hors cadence Auto ; fin de
    // Round : sauté par le bus, COLLECTÉ en étape de CHOIX par
    // `collectRoundEndTestSteps`). IA / cadence auto ne l'exercent JAMAIS — ni décision silencieuse ni
    // jet caché (la sortie rationnelle de l'IA — plus d'ennemi en vue — est déjà l'effet AUTO de
    // psychology.json). MÊME prédicat que la porte du choix (`resolveFlowChoice`). L'offre d'un acte reconnu se prend
    // d'office hors combat.
    && !(eff.optional && !surfaceDuChoix(get, t.id) && !(eff.acte && !inBattleId(get().battle, t.id))));
  return cibles.length ? lierLesValeurs(actor, eff, cibles, ctx, cat) : aucune;
}

/** L'effet `eff` de `porteur`, ses valeurs liées (`{tire, de}`) tirées une fois pour toutes ses `cibles` : lues des dés tombés
 *  (`ctx.des`), le premier qui manque rendu en demande ; `surLaCible` y lit la cible quand elle est seule. CRB 115 l.74 ; VDM 80 l.55 */
function lierLesValeurs(porteur: Combatant, eff: TriggeredEffect, cibles: Combatant[], ctx: Partial<TriggerCtx>, cat: Catalogue): ReturnType<typeof ciblesDeLEffet> {
  let manque: DemandeDe | undefined;
  const referent = cibles.length === 1 ? referentDuLancer(porteur, cibles[0], cat) : porteur;
  const flow = lierLesTirages(eff.flow, (de, nom) => valeurAuxDes(de, referent, (spec, rang) => {
    const cle = cleDeDe(rang, nom);
    const tombe = ctx.des?.get(cle);
    if (tombe === undefined) manque ??= { cle, spec, libelle: tr('eff.valeurLiee.de', { label: eff.source ? libelleDeLEntite(eff.source, cat) : nomDeSource(undefined) }) };
    return tombe ?? 0;
  }, cat));
  if (manque) return { demande: manque, ...(ctx.candidats ? { candidats: [...ctx.candidats] } : {}) };
  return { cibles, eff: { ...eff, flow } };
}

/** Les personnages joueurs du camp de `porteur`, conscients, qui l'ont en Ligne de Vue : les témoins de ce qui lui arrive.
 *  GMB 23 l.23 */
function temoinsDe(s: ReturnType<Get>, porteur: Combatant): Combatant[] {
  const { battle, scene, catalogue: cat } = s;
  if (!battle || !scene) return [];
  return battle.combatants.filter((c) => c.id !== porteur.id && estPersonnageJoueur(c) && campOf(c) === campOf(porteur) && !isOutOfAction(c, cat)
    && !sourcesEnVue(battle, scene, voileDuLieu(s, c), c, (vu) => vu.id === porteur.id, cat).next().done);
}

/** Le Groupe que portent, tel que perçu, le plus d'adversaires debout de `porteur` ; à égalité, le premier du catalogue ;
 *  `undefined` sans adversaire. HEPG 49 l.45 */
function groupeAdverseDe({ battle, catalogue: cat }: ReturnType<Get>, porteur: Combatant): string | undefined {
  const portes = (battle?.combatants ?? []).filter((c) => effectivelyHostile(c, porteur) && !isOutOfAction(c, cat)).flatMap((c) => groupesPercus(c, cat));
  return maxBy(idsDeLaSousListe('groupe', CIBLE_D_APPARTENANCE, cat).filter((id) => portes.includes(id)), (id) => portes.filter((g) => g === id).length)?.item;
}

/** L'effet `eff` de `porteur`, ce que son Flow lit de l'événement FIGÉ, au moment où chaque émetteur le joue (le bus, le
 *  collecteur de fin de Round `collectRoundEndTestSteps`, `resolveFreeAttacks`) : chaque feuille `on:'compagnonsTemoins'` en une
 *  `sequence` d'une feuille par témoin (`temoinsDe`), `on:'groupe'` en une par membre de son camp, leur libellé au nom du porteur, `testMod.groupesAdverses` en les
 *  Groupes perçus des adversaires en présence, et `grantPsychTrait.groupeAdverse` en la Cible `groupeAdverseDe`. Ce que l'événement n'a pas tombe ; `undefined` : il n'en reste aucune
 *  feuille. Immuable. GMB 23 l.23 ; HEPG 49 l.45 */
export function figerLEvenement(s: ReturnType<Get>, porteur: Combatant, eff: TriggeredEffect): TriggeredEffect | undefined {
  const { flow, source } = eff;
  const auxTemoins = !walkFlow(flow, (n) => (n.kind === 'effet' && n.effet.type === 'ops' && n.effet.on === 'compagnonsTemoins' ? 'stop' : undefined));
  const aLaCompagnie = !walkFlow(flow, (n) => (n.kind === 'effet' && n.effet.type === 'ops' && n.effet.on === 'groupe' ? 'stop' : undefined));
  if (!auxTemoins && !aLaCompagnie && !flowPorteUneOp(flow, (o) => (o.op === 'testMod' && !!o.groupesAdverses) || (o.op === 'grantPsychTrait' && !!o.groupeAdverse))) return eff;
  const designes = { compagnonsTemoins: auxTemoins ? temoinsDe(s, porteur) : [], groupe: aLaCompagnie ? surLeTerrain(s).filter((c) => campOf(c) === campOf(porteur)) : [] };
  const adverses = new Set((s.battle?.combatants ?? []).filter((c) => effectivelyHostile(c, porteur)).flatMap((c) => groupesPercus(c, s.catalogue)));
  const groupes = collectionDuCatalogue('groups', s.catalogue).map((g) => g.id).filter((id) => adverses.has(id));
  const adverse = groupeAdverseDe(s, porteur);
  const label = tr('op.souvenir', { evenement: source ? libelleDeLEntite(source, s.catalogue) : nomDeSource(undefined), nom: nomDe(porteur) });
  const fige = reecrireFlow(flow, (n) => {
    if (n.kind !== 'effet' || n.effet.type !== 'ops') return n;
    const effet = { ...n.effet, ops: n.effet.ops.flatMap((o) => {
      if (o.op === 'grantPsychTrait' && o.groupeAdverse) {
        const { groupeAdverse: _lu, ...op } = o;
        return adverse === undefined ? [] : [{ ...op, target: { id: adverse } }];
      }
      if (o.op !== 'testMod' || !o.groupesAdverses) return [o];
      const { groupesAdverses: _lus, ...op } = o;
      return groupes.length ? [{ ...op, groupes }] : [];
    }) };
    if (!effet.ops.length) return EMPTY_FLOW;
    return effet.on === 'compagnonsTemoins' || effet.on === 'groupe'
      ? { kind: 'sequence', etapes: designes[effet.on].map(({ id }): TriggeredEffect['flow'] => ({ kind: 'effet', effet: { ...effet, on: 'heros', heroId: id, label } })) }
      : { ...n, effet };
  });
  return walkFlow(fige, (n) => (n.kind === 'effet' ? 'stop' : undefined)) ? undefined : { ...eff, flow: fige };
}

/** `eff` attend-il la réponse de son porteur (`flowOffert`) ? */
const estOffert = (eff: TriggeredEffect): boolean => !!eff.optional && flowHasTest(eff.flow);

/** Le Flow qu'un porteur SURFACÉ joue pour `eff` : un effet OPT-IN est emballé dans un nœud `choix`
 *  (Oui/Renoncer) — le « Vous pouvez » RAW devient une étape de choix. */
export function flowOffert(eff: TriggeredEffect): Flow {
  return eff.optional
    ? { kind: 'choix', invite: eff.flow.kind === 'test' ? (eff.flow.test.label ?? 'Réaction') : 'Réaction', options: ouiOuNon(eff.flow) }
    : eff.flow;
}

/** `actor` est-il le combattant actif de `battle`, et a-t-il bougé ou agi pendant ce tour ? */
function aBougeOuAgiCeTour(battle: BattleState | null, actor: Combatant): boolean {
  return tientLeTour(battle, actor.id) && (battle.movementUsed > 0 || battle.movedPreAction || battle.acted);
}

/** OUVRE à la porte le dé `demande` du ciblage de `eff`, jeté par son porteur `actor` : l'effet attend sa chute et se joue à
 *  l'applier `ciblesDeLEffet` (`combat/triggeredTest.ts`), dans le contexte `flowCtx` porté. L'événement a déjà passé les
 *  filtres de l'effet, que l'étape ne porte pas. */
export function ouvrirLeDeDuCiblage(
  set: SetFn, actor: Combatant, { trigger, on, flow, source, optional }: TriggeredEffect, flowCtx: OpsCtx,
  { demande, candidats }: Extract<Ciblage, { demande: DemandeDe }>, victimeId: string | undefined, groupe?: string,
): void {
  pushDie(set, {
    id: `ciblesDeLEffet-${actor.id}-${demande.cle}`,
    kind: 'ciblesDeLEffet',
    label: demande.libelle,
    icon: 'navigation/des',
    actorId: actor.id,
    spec: demande.spec,
    ...(demande.unite ? { unite: demande.unite } : {}),
    meta: {
      differeLaSuite: true,
      effetDeclenche: [structuredClone({ trigger, on, flow, ...(source ? { source } : {}), ...(optional ? { optional } : {}) })],
      ...(source ? { source } : {}),
      opsDeCle: demande.cle,
      opsDeCtx: porterOpsCtx(flowCtx),
      ...(groupe ? { opsDeGroupe: groupe } : {}),
      ...(victimeId !== undefined ? { choiceTargetId: victimeId } : {}),
      ...(candidats ? { candidats } : {}),
    },
  }, ancreDuDeclencheur);
}

/** Les riders « à la touche » des attributs du lancement sur `cible` (`effetsDesAttributs`), un effet du Sort : joués par
 *  l'application par cible, une fois sa touche non ignorée, au DR et à la Localisation du lancer. LDB 48 l.106 ; LRCC 23 l.105 ; LDB 85 l.98 ; CRB 025 l.25 ; CRB 074 */
export function riderDesAttributs(get: Get, set: SetFn, caster: Combatant, spell: SpellData, cible: Combatant, lancer: Required<Pick<TriggerCtx, 'issue' | 'woundsDealt' | 'drDIncantation' | 'location' | 'sort'>>): EntreeDuJournal[] {
  return applyTriggeredEffects(get, caster, effetsDesAttributs(caster, spell, get().catalogue), 'onHit', { victim: cible, set, indice: spell.cn ?? undefined, ...lancer });
}

/** CŒUR d'application : applique une LISTE d'effets `TriggeredEffect` de `actor` correspondant à
 *  `trigger`, chacun via `runPureFlowLines` aux cibles résolues (`on`) — via `runCombatFlow` si
 *  `brancheDuWalkerDeCombat` l'exige et que le contexte porte `set`. Source UNIQUE : utilisé par
 *  `fireTriggers` (effets de traits/atouts) ET par les manœuvres (effets du profil de manœuvre).
 *  Un effet dont le Flow est un nœud `test` ET pour lequel `ctx.set` est fourni (hook
 *  `onGainCondition`) est ROUTÉ vers la voie cadence-aware (jamais la branche succès silencieuse).
 *  Un Flow qui accorde une attaque gratuite (`flowHasFreeAttack`) n'est joué ici que pour une manœuvre (`ctx.frappes`) ;
 *  sinon son seul émetteur est `resolveFreeAttacks` (combat/gratuites), qui tient le tiers visé (LDB 10 l.498). */
export function applyTriggeredEffects(
  get: Get, actor: Combatant, effects: TriggeredEffect[], trigger: EffectTrigger, ctx: TriggerCtx,
): EntreeDuJournal[] {
  const lines: EntreeDuJournal[] = [];
  if (!effects.some((e) => e.trigger === trigger)) return lines;
  const etat = get();
  const cat = catalogueDu(etat);
  const resolveTrapping = objetDuNarratif(etat.campaignNarratif, cat);
  // Valeur RELATIONNELLE de combat calculée UNE fois pour le porteur (battle-aware) : écart d'Avantage
  // avec ses adversaires Engagés (Instable, LDB 85 l.177). Voyage dans l'opsCtx → Formula/Condition.
  const gap = ctx.engagedAdvantageGap ?? engagedAdvantageGap(get, actor, cat);
  const lead = ctx.engagedAdvantageLead ?? engagedAdvantageLead(get, actor, cat);
  // Relevé d'arène du Round, au seul déclencheur dont la grammaire admet `allieAuContact`. LDB 85 l.335
  const alliesAuContact = trigger === 'onRoundStart' ? releveDeRound(get, actor) : undefined;
  // Budget du tour qui s'achève, lu à sa fin seulement : le tour suivant le remet à zéro. TT 10 l.181
  const aBougeOuAgi = trigger === 'onTurnEnd' ? aBougeOuAgiCeTour(etat.battle, actor) : undefined;
  // Verdict de l'instance sur sa Cible en vue (Condition `cibleEnVue`), mesuré au premier effet qui joue.
  let verdict: { v: CibleEnVue | undefined } | undefined;
  const cibleEnVueDeLInstance = (): CibleEnVue | undefined => (verdict ??= { v: ctx.affliction ? mesurerCibleEnVue(get, actor, ctx.affliction) : cibleDuSortEnVue(get, actor, ctx.actif) }).v;
  for (const declare of effects) {
    const frappes = flowHasFreeAttack(declare.flow) ? ctx.frappes : undefined;
    if (declare.trigger !== trigger || (flowHasFreeAttack(declare.flow) && !frappes)) continue;
    const eff = figerLEvenement(get(), actor, declare);
    if (!eff || (eff.acte && estOffert(eff) && offreSansReponse(get(), actor, eff.acte))) continue;
    const ciblage = ciblesDeLEffet(get, actor, eff, trigger, { ...ctx, engagedAdvantageGap: gap });
    if ('cibles' in ciblage && !ciblage.cibles.length) continue;
    // HEPG 42 l.137
    const jeteur = eff.lanceurId && flowOuJetteLAuteur(eff.flow) ? porteurParId(get(), eff.lanceurId) ?? null : undefined;
    if (jeteur === null || jeteur && isOutOfAction(jeteur, cat)) continue;
    // Le contexte de la touche (`woundsDealt`/`issue`/`location`/`attackKind`) voyage dans l'opsCtx pour les Conditions `si`.
    const contexte = (): OpsCtx => {
      const auteurId = ctx.lanceur?.id ?? auteurDeLEffet(actor, eff.source);
      const battle = get().battle;
      // L'échéance « fin du prochain Tour de l'auteur » se lit au Tour courant, pour les seuls effets qui la posent. CRB 021 l.63 ; CRB 021 l.199
      const tourDeLAuteur = flowPorteUneOp(eff.flow, (o) => 'jusquALaFinDuProchainTour' in o && !!o.jusquALaFinDuProchainTour) && tientLeTour(battle, auteurId);
      const hull = battle && eff.on === 'sonVehicule' ? vehiculeDeLActeur(battle.combatants, actor, cat) : undefined;
      const horsDuTour = trigger === 'onCombatStart' || trigger === 'onRoundStart' || trigger === 'onRoundEnd';
      return { catalogue: cat, idNeuf: get().forgerUnId, resolveTrapping, caster: ctx.lanceur ?? actor, ...(hull ? { hull } : {}), ...(horsDuTour ? { horsDuTour } : {}), ...(ctx.victim ? { victime: ctx.victim } : {}), auteurId, round: ctx.round ?? battle?.round, now: ctx.now ?? get().gameTime, ...(ctx.auFeuDuCamp ? { auFeuDuCamp: true } : {}), tourDeLAuteur, ...(trigger === 'onTurnStart' ? { tourQuiSOuvre: true } : {}), issue: ctx.issue, source: eff.source, causeDeLEvenement: ctx.cause, woundsDealt: ctx.woundsDealt, blessuresRecues: ctx.blessuresRecues, indice: ctx.indice, stacks: ctx.stacks, pertesDeFinDeRound: ctx.pertesDeFinDeRound, engagedAdvantageGap: gap, engagedAdvantageLead: lead, affliction: ctx.affliction, cibleEnVue: cibleEnVueDeLInstance(), location: ctx.location, emplacement: ctx.emplacement, ...(ctx.drDIncantation !== undefined ? { drDIncantation: ctx.drDIncantation } : {}), jet: ctx.jet, attackKind: ctx.attackKind, matiereAdverse: ctx.matiereAdverse, contactDuCorps: ctx.contactDuCorps, groupeAdverse: ctx.groupeAdverse, mainAdverse: ctx.mainAdverse, weapon: ctx.weapon, startleCause: ctx.startleCause, aBougeOuAgi, elanEnJeu: ctx.elanEnJeu, typesDesDegats: ctx.typesDesDegats, armeVisee: ctx.armeVisee, ...(ctx.objetUtilise === undefined ? {} : { objetUtilise: ctx.objetUtilise, objet: ctx.objetUtilise, crew: battle?.combatants }), sortDissipe: ctx.sortDissipe, ...(ctx.onLacher ? { onLacher: ctx.onLacher } : {}), alliesAuContact, ...campAdvantageHooks(get),
        ...(ctx.defenses ? { defenses: ctx.defenses } : {}),
        ...(ctx.actif ? sortDeLEffet(ctx.actif) : {}),
        ...(ctx.sort && flowLitLaCondition(eff.flow, 'sortEnJeu') ? ctx.sort() : {}),
        origineDuCoup: trigger === 'onCrit' || trigger === 'onCritSubi' ? 'critique'
          : ctx.attackType || trigger === 'onHit' || trigger === 'onHitTaken' || trigger === 'onToucheMalgreLaDefense' ? 'attaque' : undefined,
        ...(ctx.set ? { ...crochetsDeCorruption(get, ctx.set), ...crochetsDeBlessure(get, ctx.set), ...crochetDeLOccupant(get, ctx.set) } : {}),
        ...(ctx.onCorruptionExposure ? { onCorruptionExposure: ctx.onCorruptionExposure } : {}),
        // Tampon de ré-entrance : l'issue d'un sous-Test (FM de palier 2 des Crampes, MSRC 56 l.13) routé en cascade
        // ne se joue pas (son étape porte `meta.issueTue`, cf. resolveFlowTest/commitStep).
        ...(ctx.test ? { issueTue: true } : {}) };
    };
    if ('demande' in ciblage) {
      if (ctx.exercices) ctx.exercices.n++;
      ouvrirLeDeDuCiblage(garanti(ctx.set, actor.id, 'store où ouvrir le dé du ciblage'), actor, eff, contexte(), ciblage, ctx.victim?.id);
      continue;
    }
    for (const t of ctx.set ? hebergerLesCibles(get, ctx.set, ciblage.cibles) : ciblage.cibles) {
      if (ctx.exercices) ctx.exercices.n++;
      if (eff.acte && !estOffert(eff)) payerLActe(etat, actor, eff.acte, cat);
      if (frappes && ctx.set) {
        const flowCtx = contexte();
        const [freeAttack, label] = [{ key: frappes.key }, nomDeSource(flowCtx)];
        enfilerAuJournal(get, ctx.set, lines.splice(0), t.id);
        if (comptePorteursDeSuite(get()) > frappes.porteurs) confierLaSuite(ctx.set, [{ verbe: 'reprendreFlowDeCombat', flow: flowOffert(eff), cibleId: t.id, ctx: porterOpsCtx(flowCtx), label, freeAttack }]);
        else runCombatFlow({ get, set: ctx.set, target: t, caster: actor, label, opsCtx: flowCtx, freeAttack }, flowOffert(eff));
        continue;
      }
      lines.push(...exercerSurLaCible(get, ctx.set, t, jeteur ?? ctx.lanceur ?? actor, ciblage.eff, { ...contexte(), ...(jeteur ? { caster: jeteur, auteurId: jeteur.id } : {}) }, ctx.deferInteractiveTest, ctx.enLigne));
    }
  }
  return lines;
}

/** Joue `eff` de `actor` sur sa cible `t`, dans le contexte `flowCtx` ; une cible tirée au hasard est d'abord nommée. */
export function exercerSurLaCible(
  get: Get, set: SetFn | undefined, t: Combatant, actor: Combatant, eff: TriggeredEffect, flowCtx: OpsCtx, deferInteractiveTest?: boolean, enLigne?: boolean,
): EntreeDuJournal[] {
  const designee = typeof eff.on === 'object' && 'near' in eff.on && eff.on.auHasard
    ? [ligneDeDesignation(actor, { id: t.id, label: nomDe(t) }, flowCtx)] : [];
  // Flow PORTANT un nœud `test` (à n'importe quelle profondeur — top-level Mâchoires, ou enfoui sous
  // `si`/`sequence` : Venin/Hurlement/2 enchants) routé vers la voie cadence-aware (héros manuel → cascade
  // influençable ; ennemi/auto → inline) plutôt qu'avalé silencieusement — seulement si l'appelant
  // fournit `set`. Un Flow `test` non routé (pas de `set`) atteindrait
  // `runPureFlowLines`, qui LÈVE (jamais de branche succès muette).
  if (flowHasTest(eff.flow)) {
    // Test de FIN DE ROUND (`deferInteractiveTest`, posé par le hook `end-of-round` : la cascade n'est
    // pas encore ouverte) : un porteur SURFACÉ (`surfaceOf` — un siège humain QUELCONQUE le tient,
    // cadence manuelle) est COLLECTÉ par `collectHeroRoundEndUpkeep` (on saute ici), comme l'offre `optional`, que
    // `ciblesDeLEffet` n'admet qu'au porteur qui la tranche ; personne au pilotage / cadence auto → résolu INLINE (lignes RENDUES → sinkées dans le journal comme les dégâts).
    // Prédicat MIROIR de celui du collecteur : le décaler d'un côté PERD le Test (ni différé ni collecté)
    // ou le DOUBLE (inline + étape).
    if (deferInteractiveTest) return eff.optional || surfaceDuJet(get, t.id) ? designee : [...designee, ...resoudreSansRouteur(t, actor, eff.flow, flowCtx, get, set)];
    // Le gain et l'entretien des États confient leur suite à la cascade pendant le Test.
    // Les effets opt-in passent par le même Flow de choix.
    if (set && !enLigne) {
      routeTriggeredTest(get, set, t, actor, flowOffert(eff), flowCtx, eff.trigger === 'onGainCondition' || eff.trigger === 'onEtatPsychologique' || eff.trigger === 'onRoundEnd' || eff.trigger === 'onHorloge', estOffert(eff) ? eff.acte : undefined);
      return designee;
    }
    return eff.optional ? designee : [...designee, ...resoudreSansRouteur(t, actor, eff.flow, flowCtx, get, set)];
  }
  // Témoin figé (`figerLEvenement`), op IMPURE (`zone`…), à DÉ (`rollThreshold`…) ou à CHOIX : le walker de COMBAT relit le
  // témoin par son id, résout l'op par son crochet ou ouvre son dé à la porte, le chemin pur l'avalerait. Son journal
  // part dans la file différée (`enfilerAuJournal`), drainée par l'émetteur.
  if (set && brancheDuWalkerDeCombat(eff.flow)) {
    runCombatFlow({ get, set, target: t, caster: actor, label: nomDeSource(flowCtx), opsCtx: flowCtx }, eff.flow);
    return designee;
  }
  return [...designee, ...dansUnEvenement(() => runPureFlowLines(t, actor, eff.flow, flowCtx, faitsDuLieu(get)))];
}

/** Les `declenches` des sorts lancés dont dépend l'événement que vit `actor` : celui qui le cause (`ctx.cause`) et ceux qui
 *  tiennent un pion de ses États (`sortsDesEtatsDe`), une fois par lanceur, au DR de leur lancer ; ce que cause un État dû à un
 *  sort, ce sort le cause. EDOC 104 l.52, l.78, l.171 ;
 *  VDM 63 l.267 */
function declenchesDesSorts(get: Get, actor: Combatant, trigger: EffectTrigger, ctx: TriggerCtx, cat: Catalogue): EntreeDuJournal[] {
  const parEtat = sortsDesEtatsDe(actor);
  const candidats = [...(ctx.cause?.lancer ? [ctx.cause] : []), ...parEtat.flatMap(([, sorts]) => sorts)];
  const dusA = (etat: string, sort: EffectSource): boolean => parEtat.some(([id, sorts]) => id === etat && sorts.some((s) => memeLancer(s, sort)));
  const lancers = candidats.filter((s, i) => candidats.findIndex((autre) => memeLancer(autre, s)) === i);
  return lancers.flatMap((sort) => {
    const effets = entreeDe('spells', sort.id, cat)?.declenches?.filter((e) => e.trigger === trigger);
    if (!effets?.length || !sort.lancer) return [];
    const cause = ctx.cause?.kind === 'etat' && dusA(ctx.cause.id, sort) ? sort : ctx.cause;
    return applyTriggeredEffects(get, actor, withSource(effets, sort), trigger, { ...ctx, cause, lanceur: porteurParId(get(), sort.lancer.parId), drDIncantation: sort.lancer.dr });
  });
}

/**
 * DISPATCHER UNIQUE des effets déclenchés de `actor` pour un `trigger` — SOURCE UNIQUE, sans code
 * spécifique par KIND d'entité ni par trigger. Réunit TOUTES les sources d'effets portées par le
 * combattant : Traits, Talents, Atouts d'arme (`sourcesHorsStatut`) ET États (`fireConditionEffects`, qui
 * apporte le `stacks` de chaque État). Maladies et Mutations portent AUSSI leurs propres `effects`
 * (symptômes actifs ; `mutations.json` résolu au registre) — énumérés par `effectSourcesOf` comme
 * les autres, sans chemin dédié. Ajouter une source =
 * l'AJOUTER ICI, jamais un nouveau chemin de dispatch. (Effets propres à une MANŒUVRE = scoped à son
 * profil via `applyFreeAttackEffects`.)
 */
export function fireTriggers(get: Get, actor: Combatant, trigger: EffectTrigger, ctx: TriggerCtx): EntreeDuJournal[] {
  const etat = get();
  const cat = catalogueDu(etat);
  const lines = effectsOf(actor, objetDuNarratif(etat.campaignNarratif, cat), ctx.weapon, cat)
    .flatMap(({ effects, actif }) => (effects.some((e) => e.trigger === trigger)
      ? applyTriggeredEffects(get, actor, effects, trigger, { ...ctx, actif, ...(actif?.drDIncantation === undefined ? {} : { drDIncantation: actif.drDIncantation }) }) : [])); // VDM 63 l.267
  lines.push(...declenchesDesSorts(get, actor, trigger, ctx, cat));
  lines.push(...fireConditionEffects(get, actor, trigger, ctx)); // États dispatchés EXACTEMENT comme Traits
  lines.push(...firePsychEffects(get, actor, trigger, ctx)); // états PSY (Frénésie…) — MÊME folding générique
  return lines;
}

/** Garde de RÉ-ENTRANCE de `jouerLIssueDuTest` : un Test résolu PENDANT le traitement (le FM de palier 2 des Crampes,
 *  MSRC 56 l.13) ne joue pas la sienne. Drapeau MODULE (le traitement est synchrone : pose→fireTriggers→dépose). */
let issueEnCours = false;

/** Reset du drapeau de ré-entrance `issueEnCours` pour le point de reset CANONIQUE des singletons de test
 *  (`src/test-setup.ts`, `isolate:false`). */
export function resetIssueDuTest(): void { issueEnCours = false; }

/** L'issue d'un Test joué, à son propre DR, son dé naturel (`null` : aucun dé, ou un dé dont la Colère s'est jouée au
 *  corps du geste), le Test, `tue` : elle naît d'une issue de Test, seule sa Colère se joue, comme à l'égalité d'un Test
 *  opposé (`statuQuo`), dont `oppose` dit l'issue ; `peche` : les Points de Péché d'avant le Test, absents quand rien n'a pu les changer depuis.
 *  LDB 40 l.36, l.46 */
export interface IssueDuTest { issue: IssueDeTest; de: number | null; jet: JetDeTest; tue?: boolean; peche?: number; statuQuo?: true; oppose?: 'gagne' | 'perdu' }

/**
 * ÉMETTEUR UNIQUE de l'issue d'un Test du porteur (`DECLENCHEURS_DE_L_ISSUE_D_UN_TEST`) : `onOwnTestPassed` s'il est
 * réussi, `onOwnTestFailed` sinon ; un statu quo n'est ni l'un ni l'autre. `issue`, celle du Test à son propre DR, que
 * lisent les paliers `slThreshold` ; `jet`, le Test joué. Garde-fous : (a) EARLY-OUT si
 * l'acteur est mort ou ne porte aucune source de ce déclencheur ; (b) RÉ-ENTRANCE : inerte si déjà en cours d'émission. La Colère d'un
 * Test de Prière se joue hors de ces deux garde-fous (`jouerLaColereDuTest`), dès que `set` est fourni, et un Test opposé perdu
 * finit la Chanson de marin du porteur (`endShanty`). LDB 40 l.36, l.46 ; MDG 39 l.38. `actor` : le Combatant ou son id. CADENCE-AWARE : `set` fourni ⇒ un
 * sous-Test est routé (héros → modale influençable ; PNJ → inline) ; absent, ou `enLigne` ⇒ inline. La ré-entrance tient dans les deux
 * cadences (drapeau module pour l'inline synchrone, tampon `issueTue` sur l'étape de cascade).
 */
export function jouerLIssueDuTest(
  get: Get, actor: Combatant | string, opts: IssueDuTest & { set?: SetFn; enLigne?: true },
): EntreeDuJournal[] {
  const a = typeof actor === 'string' ? porteurParId(get(), actor) : actor;
  if (!a || a.dead) return [];
  const chant = opts.oppose === 'perdu' ? endShanty(get, a) : [];
  const colere = opts.set && viseLeTest(TEST_DE_PRIERE, opts.jet.teste, catalogueDu(get()))
    ? tablesPosees().jouerLaColereDuTest(get, opts.set, a, { de: opts.de, maladresse: opts.de !== null && isFumble(opts.de, opts.issue.reussi), peche: opts.peche }) : [];
  const etat = get();
  const cat = catalogueDu(etat);
  const { teste } = opts.jet;
  lancerLesDureesEnAttente(a, teste.characteristic ?? entreeDe('skills', teste.skill?.id, cat)?.characteristic);
  if (issueEnCours || opts.tue || opts.statuQuo) return colere;
  const trigger = opts.issue.reussi ? 'onOwnTestPassed' : 'onOwnTestFailed';
  if (!effectSourcesOf(a, objetDuNarratif(etat.campaignNarratif, cat), undefined, cat).some((s) => s.effects.some((e) => e.trigger === trigger))) return [...chant, ...colere];
  issueEnCours = true;
  try {
    const ctx = { issue: opts.issue, test: opts.jet, set: opts.set, enLigne: opts.enLigne };
    return [...chant, ...colere, ...(opts.issue.reussi ? fireTriggers(get, a, 'onOwnTestPassed', ctx) : fireTriggers(get, a, 'onOwnTestFailed', ctx))];
  } finally {
    issueEnCours = false;
  }
}

/** ÉMETTEUR UNIQUE du gain de Corruption de `c`, en combat comme hors combat (`gainCorruption`), et de celui que l'`auteur` lui a provoqué.
 *  HEPG 16 l.23 ; EDOC 084 l.167 */
export const jouerLeGainDeCorruption = (get: Get, set: SetFn, c: Combatant, auteur?: Combatant): EntreeDuJournal[] =>
  entreesDe(get, set, () => [...fireTriggers(get, c, 'onGainDeCorruption', { set }), ...(auteur ? fireTriggers(get, auteur, 'onCorruptionProvoquee', { set }) : [])]);

/** ÉMETTEUR UNIQUE d'`onDepouille` : `pilleur` vient de prendre sur le `corps` d'un mort, au nom du lanceur du Sort qui le garde.
 *  VDM 57 l.179 */
export function jouerLaDepouille(get: Get, set: SetFn, corps: Combatant, pilleur: Combatant): EntreeDuJournal[] {
  const garde = corps.dead && corps.activeEffects?.find((e) => e.effects?.some((x) => x.trigger === 'onDepouille'));
  if (!garde) return [];
  const lancer = lancerDe(garde), lanceur = lancer && porteurParId(get(), lancer.casterId);
  return entreesDe(get, set, () => fireTriggers(get, corps, 'onDepouille', { set, victim: pilleur, ...(lanceur ? { lanceur } : {}) }));
}

/** ÉMETTEUR UNIQUE du trigger `onBoisson` : `buveur` boit de l'alcool, avant le Test que ce verre lui demande. DPG 21 l.127 */
export const fireBoisson = (get: Get, buveur: Combatant): EntreeDuJournal[] => fireTriggers(get, buveur, 'onBoisson', {});

/** Les ops `ops` sont-elles celles d'un verre d'alcool, dont l'Ivresse se joue à un Test ? LDB 09 l.473 */
export const estUnVerre = (ops: readonly GameOp[] | undefined): boolean => !!ops?.some((o) => o.op === 'intoxicate' && !o.ivre);

/** ÉMETTEUR UNIQUE de l'issue décidée d'un Test clos du porteur `actorId` : les effets de la seule entité `de` dont vient
 *  l'usage. HEPG 17 l.21 */
export function jouerLIssueChoisie(get: Get, set: SetFn, actorId: string, de: CodexTarget): EntreeDuJournal[] {
  const etat = get();
  const c = porteurParId(etat, actorId);
  if (!c) return [];
  const cat = catalogueDu(etat);
  const source = effectSourcesOf(c, objetDuNarratif(etat.campaignNarratif, cat), undefined, cat)
    .find(({ effects: [{ source: s }] }) => !!s && CATEGORY_BY_SOURCE_KIND[s.kind] === de.category && s.id === de.id);
  return source ? applyTriggeredEffects(get, c, source.effects, 'onIssueChoisie', { set, stacks: source.stacks }) : [];
}

/** ÉMETTEUR UNIQUE du délit que commet `c` (`commettre`, `noyau/justiceFlow.ts`), ou dont il répond : l'attaque d'un porteur d'État
 *  à `delitDeLeFrapper`, à son auteur et à celui de l'État (`jouerLesDelitsDuCoup`). GF p.120 ; LDB 43 l.281 */
export const jouerLeDelit = (get: Get, set: SetFn, c: Combatant): EntreeDuJournal[] =>
  entreesDe(get, set, () => fireTriggers(get, c, 'onDelit', { set }));

/** Les délits du coup de l'attaquant sur une cible que `vulnerable` (`auteursDeSaVulnerabilite`) livrait à lui : le sien, puis
 *  celui de chaque auteur, `emettre` recevant ses lignes et qui l'a commis. LDB 43 l.281 */
export function jouerLesDelitsDuCoup(get: Get, set: SetFn, attaquantId: string, vulnerable: readonly (string | null)[], emettre: (lignes: EntreeDuJournal[], id: string) => void): void {
  for (const id of new Set(vulnerable.length ? [attaquantId, ...vulnerable] : [])) {
    const delinquant = inBattleId(get().battle, id ?? undefined);
    if (delinquant) emettre(jouerLeDelit(get, set, delinquant), delinquant.id);
  }
}

/** Joue `emettre` sur le membre `heroId` relu de l'état, ses lignes au journal, et propage ce qu'il a changé. */
export function accomplirLActe(get: Get, set: SetFn, heroId: string, emettre: (heros: Combatant) => EntreeDuJournal[]): void {
  const heros = actorIn(get(), heroId);
  if (!heros) return;
  const lignes = emettre(heros);
  set(touchActors(get()));
  if (lignes.length) get().ecrireAuJournal(lignes);
}

/** ÉMETTEUR UNIQUE d'un acte admis (`passe`), celui de `c` (`auteurDeLActe`), par lequel `porteur` s'en prend à `victime`, à sa résolution. LDB 40 l.25-31 */
export const jouerLAgression = (get: Get, set: SetFn, _passe: LaissezPasser, porteur: Combatant, victime: Combatant): EntreeDuJournal[] => {
  const c = auteurDeLActe(get().battle, porteur, catalogueDu(get()));
  accomplirEnConscience(c, victime);
  return [...fireTriggers(get, c, 'onAgression', { victim: victime, set }), ...fireTriggers(get, victime, 'onAgresse', { victim: c, set })];
};

/** ÉMETTEUR UNIQUE des objets `objets` que `c`, admis (`passe`), vient de porter ou de prendre en main. LDB 40 l.25-31 */
export const jouerLePort = (get: Get, set: SetFn, _passe: LaissezPasser, c: Combatant, objets: readonly ItemInstance[]): EntreeDuJournal[] => {
  accomplirEnConscience(c, undefined);
  return fireTriggers(get, c, 'onPort', { objets, set });
};

/** ÉMETTEUR UNIQUE de l'Activité `activite` que `c` vient d'accomplir. LDB 40 l.25-31 */
export const jouerLActivite = (get: Get, set: SetFn, c: Combatant, activite: string): EntreeDuJournal[] => fireTriggers(get, c, 'onActivite', { activite, set });

/** ÉMETTEUR UNIQUE de l'Augmentation de `caracteristique` que `c` vient d'acheter. MDG 51 l.71-73 */
export const jouerLAugmentation = (get: Get, set: SetFn, c: Combatant, caracteristique: CharKey): EntreeDuJournal[] => fireTriggers(get, c, 'onAugmentation', { caracteristique, set });

/** CŒUR GÉNÉRIQUE du folding des STATUTS portés (États OU psy) : applique les `effects` de
 *  chaque statut pour `trigger`, avec son nombre de pions (`stacks`). SOURCE UNIQUE — `fireConditionEffects`
 *  et `firePsychEffects` y délèguent (zéro copie du cœur `applyTriggeredEffects`). Le `[...snapshot]` côté
 *  appelant protège l'itération d'une auto-dissipation (`removeCondition`/`endPsych`) qui mute la collection. */
function fireStatusEffects(
  get: Get, c: Combatant, trigger: EffectTrigger, ctx: TriggerCtx,
  statuses: { effects?: TriggeredEffect[]; stacks: number; affliction?: PsychAffliction; condition?: true }[],
): EntreeDuJournal[] {
  const finDeRound = trigger === 'onRoundEnd'; // CRB 042 l.11, l.13
  const jouer = (): EntreeDuJournal[] => statuses.flatMap((s) => (s.effects?.length
    ? applyTriggeredEffects(get, c, s.effects, trigger, { ...ctx, stacks: s.stacks, ...(s.affliction ? { affliction: s.affliction } : {}), ...(s.condition && finDeRound ? { pertesDeFinDeRound: true } : {}) }) : []));
  // Les États qui partagent une perte de fin de Round n'en font qu'une. CRB 042 l.11, l.13
  return finDeRound && statuses.some((s) => s.condition) ? dansUnEvenement(jouer) : jouer();
}

/**
 * Déclenche les `effects` data-driven des ÉTATS portés par `c` (Empoisonné « 1 PB/pion » via `onRoundEnd`…).
 * Chaque État est joué avec `ctx.stacks = ses pions`, moins ceux que
 * ses capacités ignorent (`pionsIgnores`, LDB 10 « Endurci »). Inerte sans `effects`.
 */
export function sourcesDEtats(actor: Combatant, cat: Catalogue = catalogueDuProcessus()): TriggerSource[] {
  const out: TriggerSource[] = [];
  if (tempsSuspendu(actor)) return out; // ADE3 47 l.57
  const sansEffet = hasActiveFlag(actor, 'sansEffetDEtat');
  for (const cond of actor.conditions ?? []) {
    const d = entreeDe('etats', cond.id, cat);
    if (!d?.effects?.length) continue;
    const blessent = pionsQuiBlessent(actor, cond.id, cat);
    const reduce = pionsIgnores(actor, cond.id, 'finDeRound', cat);
    // Part DÉRIVÉE du pion (`derivedFrom.stacks`, socle #1599) : un fait passif vivant la porte, donc elle n'est ni
    // récupérable ni dissipable (`retireEtat` y est déjà inerte). D'un pion ENTIÈREMENT dérivé, seul le GAIN joue ses
    // effets : ceux de sa récupération rouleraient un Test qui ne peut rien lever (#1695, LDB 48 l.493 ; CRB 042 l.119).
    // Un pion NATIF posé par-dessus reste, lui, pleinement joué, sur sa part native seule.
    const derive = cond.derivedFrom?.stacks ?? 0;
    const natifs = (cond.value ?? 1) - derive;
    // Des pions sans prise ne taisent que les Dégâts de l'État. LDB 85 l.134, l.174 ; VDM 83 l.151
    const joues = (natifs <= 0 ? d.effects.filter(({ trigger }) => trigger === 'onGainCondition') : d.effects)
      .filter(({ flow }) => blessent > 0 || !flowPorteUneOp(flow, (op) => op.op === 'wounds'));
    // CRB 042 l.73, l.103
    const aSonRound = joues.filter(({ tousLes }) => aSaPeriode(tousLes, cond.roundsDepuisLaPose, actor, cat));
    // LDB 18 l.120, l.150, l.179
    const leLeve = ({ flow }: (typeof aSonRound)[number]): boolean => flowPorteUneOp(flow, (op) => op.op === 'removeCondition' && op.id?.id === cond.id);
    const agissants = sansEffet ? aSonRound.filter(leLeve) : aSonRound; // TT 11 l.310
    const effects = pionsRetirables(actor, cond.id, false, cat) > 0 ? agissants : agissants.filter((e) => e.trigger !== 'onRoundEnd' || !leLeve(e));
    if (!effects.length) continue;
    out.push({ effects: withSource(withArg(effects, difficulteDeLEtat(cond, cat)), { kind: 'etat', id: cond.id }), cap: 1, key: `cond:${cond.id}`, label: d.label ?? cond.id, stacks: Math.max(0, (blessent ? Math.min(blessent, natifs) : natifs) - reduce), ...(d.condition ? { condition: true as const } : {}) });
  }
  return out;
}

/** Les sources des états psychologiques de `actor`, dans l'ordre de `effectSourcesOf`. */
function sourcesPsychologiques(actor: Combatant, cat: Catalogue): TriggerSource[] {
  const out: TriggerSource[] = [];
  if (tempsSuspendu(actor)) return out; // ADE3 47 l.57
  // Une affliction CIBLÉE émet par INSTANCE, et seulement ACTIVE : sa fin la désactive (LDB 21 l.9). L'instance
  // voyage avec la source (`affliction`), et le Groupe qu'elle vise en est l'argument (`withArg`).
  for (const p of afflictionsDe(actor, cat)) {
    const d = entreeDe('psychologies', p.type, cat);
    if (!d?.effects?.length || (estCibleType(p.type, cat) && !isAfflictionActive(p, cat))) continue;
    out.push({ effects: withSource(withArg(d.effects, p.cible && selonCible(p.cible, { groupe: (id) => id, individu: () => undefined })), { kind: 'psychologie', id: p.type }), cap: 1, key: `psy:${p.type}`, label: d.label, stacks: 1, affliction: p });
  }
  return out;
}

export function fireConditionEffects(get: Get, c: Combatant, trigger: EffectTrigger, ctx: TriggerCtx): EntreeDuJournal[] {
  return fireStatusEffects(get, c, trigger, ctx, sourcesDEtats(c, catalogueDu(get())).map((s) => ({ effects: s.effects, stacks: s.stacks ?? 1, ...(s.condition ? { condition: s.condition } : {}) })));
}

/**
 * Déclenche les `effects` data-driven des états PSYCHOLOGIQUES portés par `c` (leurs fins, LDB 21 l.19, l.35,
 * l.39, l.48), une instance ciblée avec son `affliction`. MÊME cœur que les États (`fireStatusEffects`) ; la donnée
 * vit dans `psychology.json`. Inerte tant que `psychState` ne porte aucun type doté d'`effects`.
 */
export function firePsychEffects(get: Get, c: Combatant, trigger: EffectTrigger, ctx: TriggerCtx): EntreeDuJournal[] {
  return fireStatusEffects(get, c, trigger, ctx, sourcesPsychologiques(c, catalogueDu(get())).map((s) => ({ effects: s.effects, stacks: s.stacks ?? 1, affliction: s.affliction })));
}

/** Effets AUTHORÉS d'une MANŒUVRE, tagués de leur manœuvre source (`withSource`) — SOURCE UNIQUE des
 *  deux entrées : le chemin de mêlée FREE (`applyFreeAttackEffects`) et la résolution de manœuvre
 *  (`applyManeuverEffects`, qui tient déjà la `def`). L'identité de l'entité voyage donc dans l'`OpsCtx`
 *  jusqu'aux `ActiveEffect` posés ET jusqu'à l'enjeu d'un Test qu'elle exige (#1262 V2 L6d). */
export function maneuverEffects(def: { id: string; effects?: TriggeredEffect[] }): TriggeredEffect[] {
  return withSource(def.effects ?? [], { kind: 'manoeuvre', id: def.id });
}
