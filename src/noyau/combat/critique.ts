import { critiqueDUneTete } from '../../engine/tetesMultiples';
import { nomDe } from '../../engine/nom';
import type { CritiqueSuspendu, Jeu, BattleState } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type {
  PendingDeviation,
  PendingCritSeverity,
  CoupSuspendu,
  CoupAReprendre,
  CoupDeTouche,
  DecisionDeCritique,
  DeviationCtx,
  GardeDeSeverite,
  IllusionDeCritique,
  RevealEntry,
} from '../pendings/critique';
import type { AttaqueDue } from '../pendings/attaque';
import type { SouffleAuPoint, Suite, Cloture } from '../pendings/cloture';
import type { CascadeTableDecl, CascadeStep, PendingCascade } from '../pendings/cascade';
import type { CritiqueDeStructureDu, SauvegardeSuite, SortJoue } from '../pendings/coup';
import type { PendingAmorti, EffetDuCoup, QueueDuCoup } from '../pendings/suiteDuCoup';
import type { Combatant, HitLocation, Weapon, EffectSource } from '../../engine/types';
import { ev, prolonger } from '../combatLog';
import type { CombatEvent } from '../combatLog';
import { t as tr } from '../../i18n';
import { gainDeLaVictoire } from '../../engine/elan';
import { entreeDeFait, faitsDe } from '../../engine/faits';
import type { Applique, FaitApplique, FaitDAvantage, FaitDObjet } from '../../engine/faits';
import { tableDeLaCoque } from '../../engine/shipBuild';
import {
  locationLabel,
  compteDuCoup,
  profilDuCoup,
  apresDeviations,
  coupAApplique,
  jugerLaLocalisation,
  toucheATrancher,
  toucheAvecPrise,
  localisationATirer,
  toucheAuJetPose,
} from '../../engine/combat';
import type { CompteDuCoup, AttackResult } from '../../engine/combat';
import { engagesDe, clearEngagementOf, setContact, setEngaged } from '../../engine/engagement';
import { setGrapple } from '../../engine/grapple';
import { avantageDuCoup, avantagesAuJet, appliquerLAvantage, campGain, etatDAvantage } from './advantagePool';
import type { AvantageDuCoup } from './advantagePool';
import type { ModeDeTouche } from '../../data/schemas/grammaire/valeurs/combat';
import { qualiteACapacite, resolveQualities, severiteDesCritiquesDe } from '../../engine/qualities/dispatch';
import type { ResolvedQuality } from '../../engine/qualities/dispatch';
import { faitsDeLArmeAdverse } from '../triggeredEffects';
import type { TriggerCtx } from '../triggeredEffects';
import { degatsDArmureEnPlus, severiteEnPlus } from '../../engine/combatFeatures/dispatch';
import { castInfoIsPrayer } from '../../engine/magic';
import type { SpellLike } from '../../engine/magic';
import { demandesDeDes } from '../../engine/faitsDOp';
import { reecrireLesOps } from '../../engine/flowCore';
import { applyOps } from '../../engine/ops';
import { attribuerLesEffetsPoses, sourceDuCtx, durationFromCtx, type OpsCtx } from '../../engine/ops/contexte';
import { vientDeMagie } from '../../engine/ops/passifs';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { AmortiParTest } from '../../engine/mitigation';
import { critiqueDoc } from '../../data/schemas/catalogue/criticals';
import type { JeuDeCritique } from '../../data/schemas/catalogue/criticals';
import { auDomaineDuLancement } from '../../engine/grimoire';
import { ECHEC_SANS_JET, issueAgregee, reverseRoll } from '../../engine/tests';
import { hitLocationByShape } from '../../engine/localisationDuCoup';
import { ouvrirLesCritiques } from '../critiqueDeNavire';
import { isInanimate } from '../../engine/structures';
import { lireCritiqueDeStructure } from '../../engine/structureCritical';
import { actorIn, autresDuLien, inBattleId, porteurParId, possessionEnJeu, rencontreEngagee } from '../monde/combatants';
import { estLieeAuMaitre, partageLaVie } from '../../engine/possession';
import { detruireLaPossession } from '../possessionsFlow';
import { garanti } from '../../lib/garanti';
import { campOf, effectivelyHostile } from '../../engine/relations';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { weaponWithAmmo, loadedAmmo } from '../../engine/items/munitions';
import { blessuresDeCritiqueEnMoins, damageArmour, deviatableArmourAt, casserLaPieceBaclee } from '../../engine/items/usure';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import { crochetDuSol } from '../objetsAuSol';
import { isOutOfAction, oterLesBlessures, COND, sansReactionAuxEtats, sortirDeLaRencontre, poserLEtat } from '../../engine/conditions';
import { consumeActiveFlag, hasActiveFlag } from '../../engine/activeFlags';
import { zonesEnJeu } from '../monde/zones';
import { auteurDeLaCause, constaterDeces } from '../../engine/fortune';
import { valeurDeLaReserve } from '../../engine/talentEffects';
import {
  resolveCritique,
  findCritEntrySuffered,
  jeuDeCritique,
  jeuDuCritique,
  critiquesDuCoup,
  relanceLaLocalisation,
  estUnCoupCritique,
  porteurDeCritique,
  regimeDePorteur,
  severiteDuPorteur,
  critiqueTriviale,
  critTableKeyFor,
  opsIllusoires,
} from '../../engine/critical';
import type { CauseCoupCritique, OrigineCritique, CompteDesCritiques, CriticalResolved, CritTableKey } from '../../engine/critical';
import { issueDeTest } from '../../engine/issueDeTest';
import { poserDesSequellesPassageres, poserLesSequelles, plaiesDuCoup, reinjuryBleed } from '../../engine/trauma';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { entreeDe, regleActive } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { tableDeLocalisation } from '../tablesDeLocalisation';
import type { Scene } from '../monde/scene';
import { setStructureDown, setTileCollapsed, parapetTilesAbove, heightAt, surfaceDAtterrissage } from '../monde/scene';
import { echelleDe } from '../../geometry/grid';
import { placeCombatant } from '../monde/spawn';
import { distanceDeCombat } from '../monde/lineOfSight';
import { provenanceDuCoup } from '../planDeNavire';
import { ouvrirLUsure } from '../usureDArmure';
import { PSY } from '../../engine/psychology';
import { ouvrirLeTrauma } from '../cibleAcquise';
import type { Pt } from '../monde/path';
import { porteeEnCases } from '../../engine/grid';
import { bus, EVT } from '../bus';
import { estDeFeu, typesDeLArme, typesDuSort } from '../../engine/typesDeDegats';
import { emitCombatEvent } from '../combatEvents';
import { combatantsWithinRadius } from '../monde/combatGeometry';
import { ecrireLesZones, peutSePoser } from '../combatPlacement';
import { resolveWeaponArea, areaTargets, blastRadiusTiles, victimesDeLAire } from '../combatArea';
import type { AreaTargets } from '../combatArea';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { pushReveal, revealPurpose } from '../effets/journal';
import { ouvrirChute, ouvrirLesDes, ouvrirLesEcheances } from '../effets/ops';
import { comptePorteursDeSuite, confierLaSuite } from '../effets/suites';
import { tenuParUnHumain } from '../sieges';
import { routeTriggeredTest } from './triggeredTest';
import { eviterLePremier } from '../../engine/premierEvite';
import { ouvrirLaFenetreDuDestin, toucheAuJet } from './hitModifiers';
import { laisserTomberLesEtapes, pushStep, etapesDeLaFenetre, ouvrirAuSlotLibre } from '../cascade';
import { stepInteraction } from '../interactionDEtape';
import { recompteurDuCoup } from './compteDuCoupSuspendu';
import { confierAuCoup, memeCoup, retenirLesEffets } from './effetsDuCoup';
import { pushTable, pushChoice, pushMono, gardeDeDeuxJets, plusBas, choiceStep, tableStep, stepPrecision } from '../rollSeam';
import type { TableSpec } from '../rollSeam';
import { crochetDeMaladie } from '../maladiesALaPorte';
import { ouvrirLeCritique, cloreLeCritique } from '../../engine/suiviDesCritiques';
import type { BuiltCascadeStep } from '../stepBrand';
import { entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { conditionsTenues } from '../soldeDuJet';
import { accorderLesSols, echangeDevie } from './coup';
import type { JeuAvecCatalogue } from './arme';
import { crowdEligible, attackWeaponOf, gardeDuCritique } from './arme';

/** Mort d'un combattant sous un coup : pour un héros à Destin, suspend (pendingFateSave) au lieu de mourir
 *  (LDB 17 l.29) ; sinon finalise la mort. `avantLeCoup` = le porteur tel qu'avant le coup létal, pris avant
 *  ses Blessures et ses Critiques (`instantaneAvantLeCoup`), que « Comment ça a pu rater ? » restaure (LDB 17 l.32).
 *  `foe` : l'auteur du coup direct, d'où se lisent les Cibles d'une Animosité si le Destin est dépensé
 *  (`ciblesDAnimositeAcquise`, ADE II 09 l.15) ; absent pour la mort lente ; `source` : le sort lancé qui frappe. Le fait de la mort est émis dans `a`. */
export function finalizeHeroDeath(get: Get, set: SetFn, hero: Combatant, avantLeCoup: Combatant, a: Applique, foe?: Combatant, source?: EffectSource): void {
  const cause = { genre: 'coup', ...(foe ? { assaillantId: foe.id } : {}), ...(source ? { source } : {}) } as const;
  if ((hero.fate ?? 0) > 0) {
    ouvrirLaFenetreDuDestin(get, set, { heroId: hero.id, source: 'hit', avantLeCoup, cause });
  } else {
    constaterDeces(hero, cause, foe?.id ?? null, a, get().catalogue);
  }
}

/** La tête de la file du Destin tranchée : la fenêtre suivante prend le slot, et la suite qu'elle portait avec lui, seule couture
 *  où la file avance. Rend la suite de la dernière, que l'appelant joue. */
export function avancerLaFileDuDestin(get: Get, set: SetFn): Suite {
  const [suivante, ...reste] = get().fateSaveQueue;
  const suite = get().pendingFateSave?.suite ?? [];
  set({ pendingFateSave: suivante ? { ...suivante, ...(suite.length ? { suite: [...suite, ...suivante.suite ?? []] } : {}) } : null, fateSaveQueue: reste });
  return suivante ? [] : suite;
}

/** Le porteur tel qu'avant le coup : copie profonde, prise avant toute écriture du coup sur lui (Blessures, Critiques,
 *  séquelles, États). LDB 17 l.32 */
export function instantaneAvantLeCoup(porteur: Combatant): Combatant {
  return structuredClone(porteur);
}

/** `cible` encaisse le coup de `auteur` à l'arme `arme` (`Combatant.dernierCoup`). TOS 29 l.9 ; #7492 */
export function marquerLeCoup(cible: Combatant, auteur: Combatant, arme: Weapon): void {
  cible.dernierCoup = { par: auteur.id, attaque: arme.type };
}

/** Le gain d'Avantage de l'auteur à la mise hors de combat de `c` (`gainDeLaVictoire`), non à la mort de qui l'était déjà ; puis `onKill` sur `auteurId` s'il est debout et adversaire de `c`, qui note la victime (`misHorsDeCombat`), ses lignes
 *  sous l'auteur en tête de `parActeur` ; le type d'attaque est celui du coup d'arme de l'auteur (`dernierCoup`), absent d'une
 *  autre cause. LDB 14 l.207 ; LDB 85 l.17 ; #5347 */
export function crediterLAuteur(get: Get, set: SetFn, bascule: 'horsDeCombat' | 'mort', c: Combatant, auteurId: string | null | undefined, parActeur: { actorId: string; lines: EntreeDuJournal[] }[]): void {
  const auteur = auteurId ? porteurParId(get(), auteurId) : undefined;
  if (!auteur || isOutOfAction(auteur, get().catalogue) || !effectivelyHostile(auteur, c)) return;
  auteur.misHorsDeCombat = [...(auteur.misHorsDeCombat ?? []), c.id];
  const victoire = bascule === 'horsDeCombat' ? campGain(get, auteur, gainDeLaVictoire(c), 'victoire') : null;
  const deLAuteur: EntreeDuJournal[] = victoire ? [entreeDeFait(auteur, victoire)] : [];
  emitCombatEvent('onKill', { get, set, battle: get().battle, self: auteur, sink: (entree) => deLAuteur.push(entree), triggerCtx: { victim: c, ...(c.dernierCoup?.par === auteur.id ? { attackType: c.dernierCoup.attaque } : {}) } });
  parActeur.unshift({ actorId: auteur.id, lines: deLAuteur });
}

/** Ce que la mort de `c` fait à l'autre bout d'un lien de vie, son Test déclenché par `onDeath` joué : ses bêtes reçoivent
 *  `onMortDuMaitre` ; celles qui ne sont que de lui (`estLieeAuMaitre`) sans survivre à sa mort (`partageLaVie`) quittent la
 *  rencontre et disparaissent, où qu'elles soient ; puis chaque survivant lié (`partageLaVie`) reçoit son Trauma, sauf d'une
 *  mort par maladie (`deces`), et une bête qui garde un Point de Destin choisit de vivre en esprit de la nature. Rend les
 *  entrées par acteur. ADE3 70 l.49 ; VDM 13 l.374 */
export function eprouverLeLien(get: Get, set: SetFn, c: Combatant): { actorId: string; lines: EntreeDuJournal[] }[] {
  const cat = get().catalogue;
  const estUneBete = !!possessionEnJeu(get(), c.id);
  const parActeur: { actorId: string; lines: EntreeDuJournal[] }[] = [];
  if (!estUneBete) {
    emitCombatEvent('onMortDuMaitre', {
      get, set, battle: get().battle, audience: autresDuLien(get(), c),
      sink: (entree, bete) => parActeur.push({ actorId: bete?.id ?? c.id, lines: [entree] }),
    });
    for (const { uid } of get().possessions.filter((p) => p.ownerId === c.id && !p.destroyed && p.nature === 'bete' && !p.corps?.dead && estLieeAuMaitre(p, cat) && !partageLaVie(p, cat))) {
      const engagee = inBattleId(get().battle, uid);
      if (engagee?.dead) continue;
      const lines: Applique = [];
      if (engagee) sortirDeLaRencontre(engagee, 'finDInvocation', null, lines, cat);
      lines.push(...detruireLaPossession(get, set, uid, { libelle: tr('cf.mortDuProprietaire', { name: nomDe(c) }) }));
      parActeur.push({ actorId: uid, lines });
    }
  }
  for (const survivant of autresDuLien(get(), c, (p) => partageLaVie(p, cat))) {
    if (c.deces?.genre !== 'maladie') ouvrirLeTrauma(set, survivant, cat, estUneBete ? undefined : PSY.phobie);
    if (!estUneBete && valeurDeLaReserve(survivant, 'fate') > 0) pushStep(set, (i) => choiceStep({
      id: `destinDeLaSurvivante-${survivant.id}-${i}`,
      kind: 'destinDeLaSurvivante', actorId: survivant.id, icon: 'mecanique/psychologie',
      label: tr('step.destinDeLaSurvivante', { name: nomDe(survivant) }),
      options: [{ key: 'esprit', label: tr('opt.espritDeLaNature') }, { key: 'rester', label: tr('opt.resterEnBete') }],
      defaultChoice: 'rester',
    }), revealPurpose('sequence', false));
  }
  return parActeur;
}

/** L'auteur `id` d'une mise hors de combat ou d'une mort, l'autre partie de l'événement. */
export function auteurEnVictime(get: Get, id: string | null | undefined): Partial<TriggerCtx> {
  const victim = id ? porteurParId(get(), id) : undefined;
  return victim ? { victim } : {};
}

/** Tables d'étape des Blessures critiques du LDB (une par table de rattachement — les six Localisations
 *  s'y projettent par `critTableKeyFor`). Les fourchettes et les ids STABLES viennent de la DONNÉE
 *  (`criticals.json`, lue par `critTableRows`, famille mémoïsée sur les datasets du seam) ; la ligne
 *  d'affichage est le libellé de l'entrée atteinte. */
export const CRIT_TABLE_IDS: Record<CritTableKey, string> = {
  tete: 'criticals-tete', bras: 'criticals-bras', corps: 'criticals-corps', jambe: 'criticals-jambe',
};
/** LDB 18 l.53 ; CRB 038 l.45-53 ; AA 07 l.36 ; #974 */
export function tableDeSeverite(jeu: JeuDeCritique, key: CritTableKey, cat: Catalogue): string {
  return jeu === 'ldb' ? CRIT_TABLE_IDS[key] : critiqueDoc(jeu, key, cat).id;
}

/** LDB 18 l.17+53 ; LDB 41 l.170 ; CRB 038 l.45-53 ; AA 07 l.36 */
export function critSeverityDecl(
  target: Combatant, location: HitLocation, overkill: number, twice: boolean | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), severite = 0,
): CascadeTableDecl {
  const jeu = jeuDeCritique(twice, cat);
  return {
    tableId: tableDeSeverite(jeu, critTableKeyFor(location), cat),
    mod: severiteDuPorteur(jeu, target, overkill, cat) + severite, clamp: 'minimum',
    ...(hasActiveFlag(target, 'critiqueFatal') ? { forcedRoll: DE_DU_CRITIQUE_FATAL } : {}),
  };
}
/** VDM 07 l.381 */
const DE_DU_CRITIQUE_FATAL = 100;

/** L'étape de sévérité `etape` d'une Blessure critique que `inflige` porte : doublée par la porte de garde sous
 *  `garde` (`gardeDuCritique`), au choix de l'invocateur qu'elle nomme s'il est en jeu, imposée au plus bas sous `auPlusBas`, son second jet inversé du premier sous
 *  `inversible`. LDB 41 l.170 ; AA 13 l.57 ; CRB 086 l.304 ; ADE II 04 l.248 */
function etapeDeSeverite(get: Get, etape: TableSpec, inflige: string, garde: GardeDeSeverite | undefined): BuiltCascadeStep | undefined {
  if (!garde || etape.table.forcedRoll !== undefined) return tableStep(etape);
  const choisit = garde.choisit && porteurParId(get(), garde.choisit) ? garde.choisit : inflige;
  return gardeDeDeuxJets(get, etape, choisit, { impose: garde.mode === 'auPlusBas' ? plusBas : undefined, inverse: garde.mode === 'inversible' });
}

/** La Blessure critique que le mode de touche ou la règle désigne sur `target`, sans dé. CRB 021 l.191 ; AA 10 l.397 */
export function critiqueDesigne(target: Combatant, location: HitLocation, designe: { modeDeTouche: ModeDeTouche } | { entree: string }, cat: Catalogue): CriticalResolved {
  const jeu = 'entree' in designe ? garanti(findCritEntrySuffered(designe.entree, cat), designe.entree, 'Blessure critique nommée').jeu : jeuDeCritique(false, cat);
  return resolveCritique(jeu, target, location, designe, cat);
}

/** Issue d'une Blessure critique appliquée : `letale` (le caller finalise via `finalizeHeroDeath`),
 *  `subie`, `reportee` — sa file s'ouvre à la porte, et joue son après (`critiqueDeNavire.ts`) —, ou `aucune` —
 *  personne n'encaisse de Blessure critique (EDOC 07 l.334 ; #4202). */
export type IssueDuCritique = 'letale' | 'subie' | 'reportee' | 'aucune';

/** Les faits des Blessures critiques que la reprise d'une fenêtre de Déviation applique sous la révélation déjà montrée
 *  (`suppressReveal`), recueillis le temps de cette reprise (`recueillirLaReprise`), PAR RANG du Critique dans le plan
 *  du coup ; `rang` : celui que `appliquerLesCritiques` applique. `null` hors d'une reprise. */
export let faitsDeLaReprise: { rang: number; parRang: FaitApplique[][] } | null = null;

/** Joue la reprise `reprise` d'une fenêtre de Déviation et rend les faits des Blessures critiques qu'elle applique, par
 *  rang du Critique dans le plan : l'applier `deviation` pose ceux du rang k sur l'étape de la fenêtre k. Ré-entrante :
 *  le collecteur d'une reprise englobante est rendu à la sortie. */
export function recueillirLaReprise(reprise: () => void): FaitApplique[][] {
  const avant = faitsDeLaReprise;
  const recueillis = { rang: 0, parRang: [] as FaitApplique[][] };
  faitsDeLaReprise = recueillis;
  try {
    reprise();
  } finally {
    faitsDeLaReprise = avant;
  }
  return recueillis.parRang;
}

/** Pose `faits` au rang courant de la reprise en cours (`recueillirLaReprise`) ; hors d'une reprise, rien. */
function versLaReprise(faits: readonly FaitApplique[]): void {
  if (faitsDeLaReprise) (faitsDeLaReprise.parRang[faitsDeLaReprise.rang] ??= []).push(...faits);
}

/** Les ops de la Blessure critique `crit` sur `cible`, ses Blessures réduites de celles que l'armure portée à sa
 *  Localisation retranche (`blessuresDeCritiqueEnMoins`). LDB 18 ; ADE3 27 l.34 */
function opsDuCritique(cible: Combatant, crit: CriticalResolved, cat: Catalogue): GameOp[] {
  const moins = blessuresDeCritiqueEnMoins(cible, crit.critique.localisation, cat);
  return moins ? crit.ops.map((o) => (o.op === 'wounds' ? { ...o, extraAP: (o.extraAP ?? 0) + moins } : o)) : crit.ops;
}

/** CRB 038 l.72. Même sans Test ni seconde Blessure, les pertes de la colonne Wounds
 *  viennent après les autres effets, dans leur ordre. La prévision s'arrête au premier dé
 *  de cet ordre. Sous les autres tables, conserver les ops telles quelles. */
function ordonnerLesOpsDuCritique(ops: GameOp[], jeu: JeuDeCritique): GameOp[] {
  if (jeu !== 'crb') return ops;
  return [...ops.filter((o) => o.op !== 'wounds'), ...ops.filter((o) => o.op === 'wounds')];
}

/** CRB 038 l.53+72. Le premier critique qui inflige des Blessures à ce lieu consomme sa
 *  réouverture. Le lieu est celui du critique, jamais le membre tiré pour un effet annexe. */
function rechuteDuCritique(plaies: Map<HitLocation, number>, crit: CriticalResolved): number {
  const lieu = crit.critique.localisation;
  const rechute = plaies.get(lieu);
  if (!rechute || crit.critique.mortelle || !crit.ops.some((o) => o.op === 'wounds' && o.amount !== 0)) return 0;
  plaies.delete(lieu);
  return rechute;
}

type ContexteDuCritique = Pick<OpsCtx, 'location' | 'now' | 'idNeuf' | 'catalogue' | 'onLacher' | 'onTempsDeMaladie' | 'critiqueId' | 'regenerable' | 'magique' | 'typesDesDegats' | 'membreAleatoire' | 'causeDeRetenue'>;

/** Le contexte des ops d'une Blessure critique infligée par `auteur`. `location` : main affectée par l'op `disarm` (#153) ;
 *  `now` : horloge de jeu des effets d'horloge (#153) ; `magique` : le coup l'est (`natureDuCoup`). */
const ctxDuCritique = (contexte: ContexteDuCritique, auteur: string | null): OpsCtx =>
  ({ ...contexte, auteurId: auteur, origineDuCoup: 'critique', source: { kind: 'regle', id: 'blessures-critiques' } });

/** LES OPS d'une Blessure critique appliquées à `cible`, aucune n'attendant de dé (`partagerLesOpsDuCritique`) : partagé par
 *  l'application (`applyCriticalToTarget`) et la prévision (`faitsPrevusDuCritique`). */
function applyOpsDuCritique(cible: Combatant, ops: GameOp[], auteur: string | null, contexte: ContexteDuCritique, rechute = 0): Applique {
  if (!ops.length) return [];
  const ctx = ctxDuCritique(contexte, auteur);
  const applique = applyOps(cible, ops, ctx);
  // Même à zéro PB, des Blessures sont reçues. Le pion d'une plaie antérieure n'appartient
  // pas au nouveau critique. Une prévision arrêtée avant les Blessures n'en pose aucun.
  if (rechute && (ctx.blessuresRecues ?? 0) > 0) applique.push(...poserLEtat(cible, COND.hemorragique, rechute, catalogueDu(contexte), { auteur, pose: { magique: contexte.magique } }));
  return applique;
}

/** Ce que le coup de `ctx` est pour sa `cible` : magique ou non (`vientDeMagie`), par son arme, son Sort ou son auteur, et les Types
 *  de ses Dégâts. Rend ces champs du contexte des ops de sa Blessure critique. VDM 13 l.514 ; LDB 85 l.298 ; CRB 115 l.202 */
type NatureDuCoup = Pick<OpsCtx, 'magique' | 'typesDesDegats'>;
export function natureDuCoup(s: Jeu & Partial<CatalogueDeLaPartie>, ctx: Pick<DeviationCtx, 'attackerId' | 'weaponObj' | 'sourceSpellId' | 'coup' | 'typesDesDegats'> | undefined, cible: Combatant): NatureDuCoup {
  const cat = catalogueDu(s);
  const caster = ctx?.attackerId !== undefined ? porteurParId(s, ctx.attackerId) : undefined;
  const source = { caster, weapon: ctx?.coup?.weapon ?? ctx?.weaponObj, sourceSpellId: ctx?.coup?.touche?.spell.id ?? ctx?.sourceSpellId };
  const sort = entreeDe('spells', source.sourceSpellId, cat);
  const typesDesDegats = [
    ...(ctx?.typesDesDegats ?? []), ...(source.weapon ? typesDeLArme(source.weapon, cat) : []),
    ...(sort ? typesDuSort(sort.id, (caster ? auDomaineDuLancement(caster, sort, cat) : sort).domain?.id, cat) : []),
  ];
  return { ...(vientDeMagie(cible, source, cat) ? { magique: true } : {}), ...(typesDesDegats.length ? { typesDesDegats } : {}) };
}

/** Les séquelles `neuves` d'une Blessure critique, marquées du feu qui l'a causée, sinon de son occurrence `regenerable`.
 *  LDB 85 l.298 ; CRB 115 l.202 */
const sequellesDuCoup = (neuves: CriticalResolved['traumas'], { typesDesDegats = [] }: NatureDuCoup, cat: Catalogue, regenerable?: string): CriticalResolved['traumas'] =>
  (estDeFeu(typesDesDegats, cat) ? neuves.map((t) => ({ ...t, deFeu: true })) : regenerable ? neuves.map((t) => ({ ...t, regenerable })) : neuves);

/** Les ops d'une Blessure critique qui s'appliquent d'emblée, et celles qui attendent les dés de la porte : de la première qui en
 *  demande un, ou du désarmement dont la retenue dure autant que les effets de la liste (AA 08 l.236), à la dernière. Au membre
 *  tiré (CRB 038 l.160), toutes l'attendent. */
function partagerLesOpsDuCritique(cible: Combatant, ops: GameOp[], ctx: OpsCtx): { immediates: GameOp[]; auxDes: GameOp[] } {
  const demandes = (liste: GameOp[]) => demandesDeDes(liste, cible, { ...ctx }).length > 0;
  if (!demandes(ops)) return { immediates: ops, auxDes: [] };
  const rang = ctx.membreAleatoire ? 0 : ops.findIndex((o) => o.op === 'disarm' || demandes([o]));
  return { immediates: ops.slice(0, rang), auxDes: ops.slice(rang) };
}

/** Les faits que la Blessure critique `crit` fait à `cible` (mutée) sans dé ni réaction. `borne` : des ops attendent un dé, la
 *  copie n'est plus fidèle au-delà, la prévision s'arrête. */
function faitsSansDe(cible: Combatant, crit: CriticalResolved, jeu: JeuDeCritique, contexte: Pick<OpsCtx, 'now' | 'catalogue' | keyof NatureDuCoup>, rechute: number): { faits: FaitApplique[]; borne: boolean } {
  const ctx: ContexteDuCritique = { ...contexte, location: crit.critique.localisation, membreAleatoire: crit.membreAleatoire, idNeuf: () => 'prevision', onTempsDeMaladie: () => {} };
  const { immediates, auxDes } = partagerLesOpsDuCritique(cible, ordonnerLesOpsDuCritique(opsDuCritique(cible, crit, catalogueDu(contexte)), jeu), ctxDuCritique(ctx, null));
  const faits = faitsDe(sansReactionAuxEtats(() => applyOpsDuCritique(cible, immediates, null, ctx, rechute)));
  return { faits, borne: auxDes.length > 0 };
}

/** Les Dégâts de `coup` avant absorption, ceux de la cible qui les reçoit réellement. CRB 038 l.166 ; EDOC 07 l.347 */
export function degatsRecus(coup: CoupSuspendu): number {
  const touche = coup.mode === 'sansJet' ? coup.sansJet : coup;
  if (touche.mode === 'melee' && !toucheAvecPrise(touche.res)) return 0;
  const resultat = touche.mode === 'melee' ? touche.res : touche.touche.mres;
  return resultat.degatsTransferes ? 0 : resultat.damage ?? 0;
}

/** CRB 038 l.166. Un coup absorbé peut encore rouvrir une plaie artérielle. */
export function plaieSurDegats(cible: Combatant, lieu: HitLocation, coup: AttackResult): boolean {
  return toucheAvecPrise(coup) && !coup.degatsTransferes && (coup.damage ?? 0) > 0
    && !!cible.traumas?.some((t) => t.location === lieu && t.reouvertureSur === 'degats');
}

/** Le lancer de `spell` par `parId` au DR `dr`, `drDOption` à son option : la source de tout ce que le sort fait. EDOC 13 l.443 ; VDM 10 l.511 */
export const sourceDuLancer = (parId: string, spell: SortJoue, dr: number, drDOption = 0): EffectSource =>
  ({ kind: castInfoIsPrayer(spell) ? 'priere' : 'sort', id: spell.id, lancer: { parId, dr, ...(drDOption ? { drDOption } : {}) } });

/** Le sort lancé qui porte le coup : celui de son Projectile magique, aucun pour une arme. LDB 46 l.30 */
export function sortDuCoup(coup: CoupSuspendu): EffectSource | undefined {
  const touche = coup.mode === 'sansJet' ? coup.sansJet : coup;
  return touche.mode === 'projectile' ? sourceDuLancer(touche.touche.casterId, touche.touche.spell, touche.touche.mres.sl) : undefined;
}

/** LES BLESSURES DU COUP sur `cible`, avant ses Blessures critiques : LDB 13 l.161 ; puis la réouverture d'une plaie
 *  critique (LDB 18 ; AA 07). Rend la pose d'Hémorragique de la rechute. Partagé par l'encaissement et la prévision
 *  d'une fenêtre de Blessure critique (`faitsPrevusDuCritique`), qui le joue sur une copie. */
export function preEncaisser(cible: Combatant, lieu: HitLocation, blessures: number, coup: CoupSuspendu, auteur: string | null, { magique, typesDesDegats }: NatureDuCoup, cat: Catalogue): Applique {
  oterLesBlessures(cible, blessures, auteur, typesDesDegats ?? [], cat, { source: sortDuCoup(coup) });
  if (isInanimate(cible)) return [];
  const rechute = reinjuryBleed(cible, lieu, { degats: degatsRecus(coup), blessures });
  return rechute > 0 ? poserLEtat(cible, COND.hemorragique, rechute, cat, { auteur, pose: magique ? { magique } : {} }) : [];
}

/**
 * LA PRÉVISION d'une fenêtre de Blessure critique (#4574) : les faits que « Subir » appliquera à SA Blessure critique,
 * calculés à la lecture sur une copie de la cible — les Blessures du coup (`preEncaisser`, compte après les Déviations
 * tranchées), puis les Blessures critiques subies aux fenêtres d'avant, qui font évoluer la copie sans être publiées
 * (leurs faits vont à leurs étapes), puis la sienne : sa Localisation, ses séquelles (`poserLesSequelles`, le constructeur
 * de l'application), puis les faits de ses ops. Une Blessure létale (LDB 18 l.53) arrête la prévision après les séquelles ;
 * une op qui tire un dé (`faitsSansDe`) à une fenêtre d'avant l'arrête à la Localisation, que le compte du coup fixe : la
 * copie n'est plus fidèle au-delà.
 */
export function faitsPrevusDuCritique(s: Jeu & Partial<CatalogueDeLaPartie>, dev: PendingDeviation): FaitApplique[] {
  const cat = catalogueDu(s);
  const porteur = porteurParId(s, dev.targetId);
  if (!porteur) return [];
  const cible = structuredClone(porteur);
  const lieu = dev.crit.critique.localisation;
  let dejaBlesse: HitLocation | undefined;
  const nature = natureDuCoup(s, dev.mode === 'self' ? dev.ctx : { attackerId: dev.attackerId, coup: dev.mode === 'sansJet' ? dev.sansJet : dev }, cible);
  const avant = dev.mode === 'self' ? [] : dev.decides.flatMap((d) => (d.deviation !== 'devier' && d.crit ? [d.crit] : []));
  if (dev.mode !== 'self') {
    const attaquant = porteurParId(s, dev.attackerId);
    if (!attaquant && dev.mode !== 'sansJet') return [];
    const { compte, lieu: duCoup } = recompteurDuCoup(attaquant, porteur, dev, cat)(dev.decides.filter((d) => d.deviation === 'devier').length);
    if (compte.blessures > 0) dejaBlesse = duCoup;
    sansReactionAuxEtats(() => preEncaisser(cible, duCoup, compte.blessures, dev, null, nature, cat));
  }
  const jeu = jeuDuCritique(dev.crit, cat);
  const plaies = jeu === 'crb' ? plaiesDuCoup(porteur, dejaBlesse) : new Map<HitLocation, number>();
  const ctx = { now: s.gameTime, catalogue: cat, ...nature };
  const localisation: FaitApplique = { genre: 'localisation', cible: cible.id, camp: campOf(cible), valeur: lieu };
  for (const crit of avant) {
    poserLesSequelles(cible, sequellesDuCoup(crit.traumas, nature, cat));
    if (faitsSansDe(cible, crit, jeu, ctx, rechuteDuCritique(plaies, crit)).borne) return [localisation];
  }
  const sequelles = faitsDe(poserLesSequelles(cible, sequellesDuCoup(dev.crit.traumas, nature, cat)));
  return dev.crit.critique.mortelle ? [localisation, ...sequelles] : [localisation, ...sequelles, ...faitsSansDe(cible, dev.crit, jeu, ctx, rechuteDuCritique(plaies, dev.crit)).faits];
}

type FinDeCritique = Extract<Cloture, { verbe: 'cloreLeCritique' }>;
export interface FinsDuCoup { fins: FinDeCritique[]; enAttente: boolean }

/** CRB 038 l.72+76. Une seule fin de Blessure en ligne comme à la reprise. */
export function finirLeCritique(get: Get, set: SetFn, cible: Combatant, fin: FinDeCritique, log: EntreeDuJournal[]): void {
  const { catalogue, forgerUnId, gameTime } = get();
  if (fin.pertes.length && !cible.dead) {
    const applique = applyOpsDuCritique(cible, fin.pertes, fin.auteurId, {
      idNeuf: forgerUnId, now: gameTime, location: fin.location, critiqueId: fin.critiqueId, regenerable: fin.regenerable, catalogue, ...(fin.magique && { magique: fin.magique }), ...(fin.typesDesDegats && { typesDesDegats: fin.typesDesDegats }), ...crochetDuSol(get, set),
    }, fin.rechute);
    for (const l of applique) log.push({ ...l, rattache: true });
  }
  log.push(...cloreLeCritique(cible, fin.critiqueId, catalogue));
}

export function finirLesCritiques(get: Get, set: SetFn, cible: Combatant, lot: FinsDuCoup, log: EntreeDuJournal[]): void {
  if (lot.enAttente) confierLaSuite(set, lot.fins);
  else for (const fin of lot.fins) finirLeCritique(get, set, cible, fin, log);
}

/** Applique une Blessure critique (Coup Critique ou overkill) à `target` : PB (ignore BE+PA,
 *  plancher 0) + États + compteur. RETOURNE son issue (`IssueDuCritique`). Pousse le journal dans `log`. */
export function applyCriticalToTarget(
  target: Combatant,
  location: HitLocation,
  overkill: number,
  log: EntreeDuJournal[],
  set: SetFn,
  opts: {
    ctx?: DeviationCtx; // qui inflige le coup + l'arme (→ modale enrichie) ; critTwice = garde de la sévérité
    /** Le Critique d'un Personnage, tombé à l'étape de sa sévérité (`ouvrirLaSeverite`), ou que `ctx.entree` nomme. */
    prerolled?: CriticalResolved;
    suppressReveal?: boolean; // la modale de déviation a DÉJÀ affiché le Critique → ne pas re-pousser une révélation
    /** D'où naît la Blessure (Personnage) : titre de sa révélation. */
    origine?: OrigineCritique;
    finsDuCoup?: FinsDuCoup;
    plaies?: Map<HitLocation, number>;
    /** REQUIS : résout l'ÉQUIPAGE (`crewIds`) d'un navire, et OUVRE par la porte le Test que la rangée
     *  impose (`CriticalResolved.testFlow`) — un appelant sans `get` perdrait ce jet en silence. */
    get: Get;
  },
): IssueDuCritique {
  const { ctx, prerolled, suppressReveal, get, origine } = opts;
  const { catalogue: cat } = get();
  // Aiguillage par porteur : `porteurDeCritique` (AA 10 l.114 ; MDG 13 l.654 ; EDOC 07 l.334).
  const porteur = porteurDeCritique(target);
  if (porteur === 'structure') {
    ouvrirLeCritiqueDeStructure(get, set, target, overkill, {
      ...(ctx?.attackerId === undefined ? {} : { auteurId: ctx.attackerId }),
      ...(ctx ? { coup: { ctx, lieu: location, origine: garanti(origine, target.id, 'origine du Critique de Structure') } } : {}),
    });
    return 'reportee';
  }
  if (porteur === 'immunise') {
    log.push(entreeDeSansObjet(nomDe(target), { motif: 'critiqueEcartee', cause: 'immunite' })); // EERC 030 l.17
    return 'aucune';
  }
  if (porteur === 'coque') {
    const panne = entreeDe('vehicles', target.creatureId, cat)?.hull?.critique;
    if (panne) {
      log.push(...poserLEtat(target, panne.id, 1, cat, { auteur: ctx?.attackerId ?? null }));
      return 'subie'; // DPG 28 l.49, l.61
    }
    const emplacement = ctx?.coup?.mode === 'melee' ? ctx.coup.res.emplacement : ctx?.coup?.mode === 'projectile' ? ctx.coup.touche.mres.emplacement : ctx?.emplacement;
    const table = tableDeLaCoque(target, cat);
    if (!emplacement && !table?.tirage && !table?.parDefaut) {
      log.push(entreeDeSansObjet(nomDe(target), { motif: 'critiqueEcartee', cause: 'sansTable' })); // EDOC 07 l.334
      return 'aucune';
    }
    const auteur = ctx?.attackerId === undefined ? undefined : actorIn(get(), ctx.attackerId);
    const { cote } = auteur ? provenanceDuCoup(get(), auteur, target) : {};
    log.push(...ouvrirLesCritiques(get, set, {
      coqueId: target.id, ...(cote ? { cote } : {}), ...(ctx?.attackerId === undefined ? {} : { auteurId: ctx.attackerId }), file: [emplacement ?? 'aTirer'],
      ...(ctx ? { coup: { ctx, lieu: location, origine: garanti(origine, target.id, 'origine du Critique de navire') } } : {}),
    }));
    return 'reportee';
  }
  if (porteur === 'inerte') throw new Error(`applyCriticalToTarget : « ${target.label} » est inerte, REGIMES_DE_PORTEUR ne lui compte aucune Blessure critique.`);
  if (eviterLePremier(target, { quoi: 'blessureCritique' }, cat)) {
    log.push(entreeDeSansObjet(nomDe(target), { motif: 'critiqueEcartee', cause: 'premiereDuJour' }));
    return 'aucune';
  }
  const tire = critiqueDUneTete(target, prerolled ?? critiqueDesigne(target, location, { entree: garanti(ctx?.entree, target.id, 'Blessure critique tombée ou nommée') }, cat), cat);
  const crit = ctx?.sansFracture ? { ...tire, traumas: tire.traumas.filter((s) => s.kind !== 'fracture') } : tire;
  consumeActiveFlag(target, 'critiqueFatal'); // VDM 07 l.381
  // AA 07 l.79
  const jeu = jeuDuCritique(crit, cat);
  const aaTrivial = critiqueTriviale(jeu, crit.critique.localisation, crit.roll, cat);
  const critiqueId = ouvrirLeCritique(target, crit.critique.rangee.id, jeu);
  if (!critiqueId && !aaTrivial) target.criticalWounds = (target.criticalWounds ?? 0) + 1;
  if (rencontreEngagee(get())) target.tookCriticalThisFight = true; // LDB 20 l.90
  // Historique d'occurrence PAR ID D'ENTRÉE (LDB 18 l.71) : appendé après résolution — persiste à vie (jamais
  // réinitialisé au combat). `resolveCritique` l'a LU avant (`onRepeat` sur une 2e occurrence).
  target.critEntriesSuffered = [...(target.critEntriesSuffered ?? []), crit.critique.rangee.id];
  const ligneDuCritique: EntreeDuJournal = { sorte: 'critique', critique: crit.critique };
  log.push(ligneDuCritique);
  const revealLines: EntreeDuJournal[] = [ligneDuCritique];
  const portees = target.traumas?.length ?? 0;
  const rechute = critiqueId ? rechuteDuCritique(opts.plaies ?? plaiesDuCoup(target), crit) : 0;
  const auteurId = ctx?.attackerId ?? null;
  const nature = natureDuCoup(get(), ctx, target);
  const occurrence = critiqueId ?? `${crit.critique.rangee.id}#${target.critEntriesSuffered.length - 1}`;
  const duCritique = estDeFeu(nature.typesDesDegats ?? [], cat) ? {} : { regenerable: occurrence };
  const sequelles = poserLesSequelles(target, sequellesDuCoup(crit.traumas, nature, cat, occurrence), critiqueId);
  // `now` : horloge de jeu — sans elle, un effet d'HORLOGE (durée en jours, #153) calculerait son
  // échéance depuis 0 → expirerait immédiatement au tick suivant (`purgeClockEffects` compare à `get().gameTime`
  // réel). `location` : main affectée par l'op `disarm` (#153, convention DROITIER `brasD`→main/`brasG`→off).
  const contexte: ContexteDuCritique = {
    ...crochetDeMaladie(get, set), ...crochetDuSol(get, set),
    idNeuf: get().forgerUnId, now: get().gameTime, location, critiqueId, ...duCritique, catalogue: cat, ...nature,
    ...(crit.membreAleatoire ? { membreAleatoire: crit.membreAleatoire } : {}),
    causeDeRetenue: { sequelles: (target.traumas ?? []).slice(portees).map((t) => t.uid) },
  };
  const ops = opsDuCritique(target, crit, cat);
  const { immediates, auxDes } = crit.critique.mortelle ? { immediates: [], auxDes: [] }
    : partagerLesOpsDuCritique(target, ordonnerLesOpsDuCritique(ops, jeu), ctxDuCritique(contexte, auteurId));
  const differerLesPertes = critiqueId && (opts.finsDuCoup || crit.testFlow || auxDes.length) && !crit.critique.mortelle;
  const sansPertes = (liste: GameOp[]): GameOp[] => (differerLesPertes ? liste.filter((op) => op.op !== 'wounds') : liste);
  for (const l of sequelles) log.push({ ...l, rattache: true });
  const faits: FaitApplique[] = [{ genre: 'localisation', cible: target.id, camp: campOf(target), valeur: location }, ...faitsDe(sequelles)];
  if (!crit.critique.mortelle) {
    // Effet immédiat (PB ignorant BE+PA + États) — langue GameOp. Toute entrée va au journal ; la modale porte les
    // faits, et reprend les autres entrées.
    const applique = applyOpsDuCritique(target, sansPertes(immediates), auteurId, contexte, differerLesPertes ? 0 : rechute);
    for (const l of applique) log.push({ ...l, rattache: true });
    for (const l of applique.filter((e) => e.sorte !== 'fait')) revealLines.push({ ...l, rattache: true });
    faits.push(...faitsDe(applique));
  }
  // Sous la révélation déjà montrée (fenêtre de Déviation), les faits vont à l'étape que la reprise valide.
  if (suppressReveal) versLaReprise(faits);
  // « Un jet = une modale » : modale de Coup Critique COMPLÈTE (qui inflige + arme + dé + localisation +
  // Blessures + États + effets expliqués), au niveau de la modale d'attaque. (Sautée si la modale de
  // déviation l'a déjà affichée — la déviation fusionne choix ET révélation sur une seule modale.)
  // SEULEMENT si un héros est concerné — il le SUBIT ou l'INFLIGE (arbitrage 2026-06-11, spec coop
  // §4bis) ; un critique purement ennemi↔ennemi reste au journal/bandeau (les lignes sont déjà dans `log`).
  // Hors bataille, un héros qu'aucun siège ne tient (compagnie de l'IA) y reste aussi. MyEdO/game#7420
  const heroConcerned = (target.kind === 'heros' || ctx?.attackerKind === 'heros') && (!!get().battle || tenuParUnHumain(get(), target.id));
  if (!suppressReveal && heroConcerned) {
    pushReveal(get, set, {
      kind: 'critique', title: tr(estUnCoupCritique(origine) ? 'step.coupCritique' : 'step.blessureCritique'), ...(crit.naturel === undefined ? {} : { dice: crit.roll }), lines: revealLines, subjectId: target.id,
      ...(origine ? { origine } : {}),
      actorId: ctx?.attackerId, weapon: ctx?.weapon,
    }, { faits });
  }
  // Le(s) Test(s) que la Blessure impose (LDB 18 : « Réussissez un Test de Résistance… » ; l.74 pour un
  // déclencheur de séquelle) passent par la PORTE canonique, APRÈS la révélation du Critique : le SOCLE
  // seul décide de la surface (porteur tenu → étape influençable ; sinon voie inline). Patron
  // `MiscastResult.testFlow` (`finishMiscast`). Létal : le RAW n'applique aucun effet supplémentaire (l'`applyOps`
  // ci-dessus est gaté pareillement) — le Test n'a plus d'objet.
  const avantLesDes = comptePorteursDeSuite(get());
  ouvrirLesEcheances(get, set, target, portees);
  if (auxDes.length) ouvrirLesDes(get, set, target, sansPertes(auxDes), { ...ctxDuCritique(contexte, auteurId) });
  if (crit.testFlow && !crit.critique.mortelle) routeTriggeredTest(get, set, target, target, crit.testFlow, {
    idNeuf: get().forgerUnId, label: crit.label, auteurId, ...nature, ...duCritique,
    ...(critiqueId ? { critiqueId, origineDuCoup: 'critique', location } : {}),
  });
  if (critiqueId) {
    const lot: FinsDuCoup = opts.finsDuCoup ?? { fins: [], enAttente: false };
    lot.enAttente ||= comptePorteursDeSuite(get()) > avantLesDes;
    lot.fins.push({
      verbe: 'cloreLeCritique', cibleId: target.id, critiqueId, ...duCritique, auteurId, location, label: crit.label, ...nature,
      ...(differerLesPertes && rechute ? { rechute } : {}),
      pertes: differerLesPertes ? ops.filter((op) => op.op === 'wounds') : [],
    });
    if (!opts.finsDuCoup) finirLesCritiques(get, set, target, lot, log);
  }
  return crit.critique.mortelle ? 'letale' : 'subie'; // LDB 17 l.29
}

/** AA 10 l.116-127 */
export const STRUCTURE_CRIT_TABLE = 'structure-criticals';

/** Ouvre à la porte le Critique de Structure de `target`, au dépassement `overkill` du coup ; l'applier
 *  `critiqueDeStructure` l'applique une fois son dé tombé. AA 10 l.112-127 ; AA 07 l.36 ; LDB 18 l.17 */
export function ouvrirLeCritiqueDeStructure(get: Get, set: SetFn, target: Combatant, overkill: number, du: Omit<CritiqueDeStructureDu, 'structureId'> = {}): void {
  const { catalogue } = get();
  pushTable(set, {
    id: `critique-de-structure-${target.id}`, kind: 'critiqueDeStructure', actorId: target.id, icon: 'journal/critique', label: tr('step.critiqueStructure'),
    table: { tableId: STRUCTURE_CRIT_TABLE, mod: severiteDuPorteur(jeuDeCritique(false, catalogue), target, overkill, catalogue), clamp: 'minimum' },
    stake: combatStakeRef('structure-critique', undefined, catalogue),
    meta: { differeLaSuite: true, critiqueDeStructure: { structureId: target.id, ...du } },
  });
}

/** Applique à `target` la rangée que son Critique de Structure a tirée au dé effectif `die` ; rend le Critique, puis ce
 *  qu'il a appliqué. AA 10 l.112-127 */
export function appliquerLeCritiqueDeStructure(get: Get, target: Combatant, die: number, auteurId: string | null): Applique {
  const { catalogue, forgerUnId } = get();
  const { critique, wounds } = lireCritiqueDeStructure(die, catalogue);
  if (!critique.triviale) target.criticalWounds = (target.criticalWounds ?? 0) + 1; // AA 07 l.79
  if (critique.effondree) target.effondree = true; // AA 10 l.127
  const applique = wounds > 0 ? applyOps(target, [{ op: 'wounds', amount: wounds }], { idNeuf: forgerUnId, auteurId, catalogue }) : [];
  return [{ sorte: 'critiqueDeStructure', critique }, ...applique.map((l) => ({ ...l, rattache: true as const }))];
}

/** Effondrement d'une STRUCTURE de siège (AA 10 l.127) → BRÈCHE franchissable : pose le flag
 *  `structureDown` sur l'arête (`structureEdge`), RETIRE le Combattant inerte de la bataille et re-render
 *  (SCENE_DIRTY). Appelée par le balayage de `checkBattleOver` (APRÈS le `set` qui réécrit `battle` depuis sa capture)
 *  → pas de clobber. No-op (réf inchangée pour la scène) si la cible n'a pas d'arête (structure hors scène). */
export function collapseStructure(get: Get, set: SetFn, target: Combatant): void {
  const e = target.structureEdge;
  const tenues = target.zoneTenue ? zonesEnJeu(get()).filter((z) => z.id === target.id) : [];
  if (tenues.length) { ecrireLesZones(get, set, zonesEnJeu(get()).filter((z) => !tenues.includes(z))); accorderLesSols(get, set, tenues); }
  // QUI tombe et de QUELLE hauteur — LU AVANT la transaction, sur la scène et la file courantes : un
  // updater Zustand est une fonction PURE de l'état, il ne remplit pas un tableau au passage (il peut
  // être rejoué). Le 1d10 des Dégâts est un dé comme un autre et part à la porte APRÈS (#1508,
  // `ouvrirChute`) — la transaction ci-dessous ne fait que la brèche, le déplacement et le journal.
  const avant = get();
  // La scène APRÈS l'effondrement (brèche + tuiles de passerelle effondrées), puis, SUR ELLE, l'atterrissage
  // de chaque occupant (`surfaceDAtterrissage`) : la tuile effondrée n'est plus une surface.
  const tuiles = e && avant.scene ? parapetTilesAbove(avant.scene, e, get().catalogue) : [];
  let sceneApres = e && avant.scene ? setStructureDown(avant.scene, e.x, e.y, e.side, e.z ?? 0, true) : avant.scene;
  for (const tl of tuiles) sceneApres = setTileCollapsed(sceneApres!, tl.x, tl.y, tl.z);
  const tombants = !avant.scene ? [] : tuiles.flatMap((tl) => {
    const hDepart = heightAt(avant.scene!, tl.x, tl.y, tl.z);
    const sol = surfaceDAtterrissage(sceneApres!, tl.x, tl.y, hDepart, undefined, undefined, get().catalogue);
    // Cas nommé `aucune-surface` (AA 10 l.125 → LDB 15 l.80, muets sur le lieu) : couche de base de la case.
    const sansSurface = sol.kind === 'aucune-surface';
    const to: Pt = sol.kind === 'surface' ? sol.to : { x: tl.x, y: tl.y, z: 0 };
    const metres = Math.max(0, hDepart - (sol.kind === 'surface' ? sol.hauteur : heightAt(sceneApres!, tl.x, tl.y, 0)));
    return (avant.battle?.combatants ?? [])
      .filter((c) => c.id !== target.id && c.pos?.x === tl.x && c.pos?.y === tl.y && (c.pos?.z ?? 0) === tl.z)
      .map((c) => ({ id: c.id, to, metres, sansSurface, enVol: peutSePoser(avant, c) }));
  });
  set((s: Jeu) => {
    const chutes: CombatEvent[] = [];
    const combatants = (s.battle?.combatants.filter((c) => c.id !== target.id) ?? []).map((c) => {
      const tb = tombants.find((x) => x.id === c.id);
      if (!tb) return c;
      const fallen = { ...c, wounds: { ...c.wounds }, conditions: c.conditions.map((x) => ({ ...x })) };
      placeCombatant(fallen, sceneApres, tb.to, get().catalogue); // atterrit sur la surface d'en dessous + hauteur rafraîchie
      chutes.push(ev(tb.enVol ? 'detail' : 'degats', { sorte: 'chuteDeLaPasserelle', nom: nomDe(c), sansSurface: tb.sansSurface, enVol: tb.enVol }, c.id));
      return fallen;
    });
    return { scene: sceneApres, battle: s.battle ? { ...s.battle, combatants, log: prolonger(s, s.battle.log, [ev('mort', { sorte: 'effondrementDeStructure', structure: nomDe(target) }, target.id), ...chutes]) } : s.battle };
  });
  for (const tb of tombants) {
    const c = inBattleId(get().battle, tb.id);
    if (c && !tb.enVol) ouvrirChute(get, set, c, tb.metres);
  }
  clearEngagementOf(get().battle?.combatants ?? [], target.id); // l'attaquant n'est plus Engagé avec la brèche
  bus.emit(EVT.SCENE_DIRTY);
}

/** Construit la révélation d'affichage d'un Coup Critique PRÉ-TIRÉ, SANS muter la cible (pour la modale
 *  de déviation : on montre le Critique qui menace avant le choix Dévier/Subir). Ses faits, séquelles comprises, se
 *  prévoient à la lecture (`faitsPrevusDuCritique`). */
export function previewCritEntry(target: Combatant, crit: CriticalResolved, origine: OrigineCritique, ctx?: { attackerId?: string; weapon?: string }): RevealEntry {
  return {
    kind: 'critique', title: tr(estUnCoupCritique(origine) ? 'step.coupCritique' : 'step.blessureCritique'), ...(crit.naturel === undefined ? {} : { dice: crit.roll }), lines: [{ sorte: 'critique', critique: crit.critique }], subjectId: target.id,
    actorId: ctx?.attackerId, weapon: ctx?.weapon, origine,
  };
}

/** Le coup d'une Déviation, que le dé de la pièce déviée recompte (`recompterLeCoupDevie`). */
export type CoupDevie = Required<Pick<CritiqueSuspendu, 'avantLeCoup' | 'ctx'>>;

/** « Dévier » tranché à une fenêtre (`damageArmour`) : le fait de l'armure entamée va au journal, et à l'étape que la
 *  reprise valide. Rend `false` sans PA à sacrifier : la Déviation n'a pas lieu. LDB 63 l.30 */
export function devierALaReprise(get: Get, set: SetFn, target: Combatant, location: HitLocation, log: EntreeDuJournal[], coup: CoupDevie): boolean {
  const fait = damageArmour(target, location, get().catalogue);
  if (!fait) return false;
  ouvrirLUsure(get, set, target, fait, coup);
  log.push(entreeDeFait(target, fait));
  versLaReprise([fait]);
  return true;
}

/**
 * DÉVIATION DÉCIDÉE PAR L'AUTOMATE (LDB 63 l.30) : rule-gated, sacrifie 1 PA à la loc du Critique si
 * possible → Critique ignoré. RETOURNE true si la Déviation a eu lieu. Révélation « dévié » si un héros
 * est concerné (parité avec la révélation du Critique subi). Source UNIQUE pour les 3 chemins.
 *
 * KIND-AGNOSTIQUE : son corps ne lit que la règle, l'armure et la cible. QUI décide est la question des
 * appelants, et elle a UNE réponse (#1426) — `tenuParUnHumain` : le RAW donne le choix à la victime
 * (« Cela ne se produit que si vous le choisissez », LDB 63 l.30), donc l'automate ne tranche que pour un
 * porteur qu'AUCUN siège humain ne tient. Un ennemi sous siège MJ reçoit l'étape Dévier/Subir comme un héros.
 */
export function autoDeviate(
  get: Get, set: SetFn, target: Combatant, location: HitLocation,
  ctx: { attackerId?: string; weapon?: string }, roll: number, log: EntreeDuJournal[], heroConcerned: boolean, coup?: CoupDevie,
): boolean {
  const cat = get().catalogue;
  if (!regleActive('combat-deviation-critique', cat)) return false;
  if (!deviatableArmourAt(target, location, cat)) return false;
  const armure = damageArmour(target, location, cat);
  if (!armure) return false;
  ouvrirLUsure(get, set, target, armure, coup);
  log.push(entreeDeFait(target, armure));
  if (heroConcerned)
    pushReveal(get, set, {
      kind: 'critique', title: tr('cf.titreDuCritiqueDevie'), dice: roll,
      lines: [],
      subjectId: target.id, actorId: ctx.attackerId, weapon: ctx.weapon,
    }, { faits: [{ genre: 'localisation', cible: target.id, camp: campOf(target), valeur: location }, armure] });
  return true;
}

/** DÉCLARATION de l'étape UNIQUE d'une Blessure critique (#1426) : le d100 de SÉVÉRITÉ (LDB 18) et la
 *  décision Dévier/Subir (LDB 63 l.30) sont la MÊME fenêtre. `severite` = la table reste à tirer (le
 *  Critique n'existe qu'APRÈS le dé — il est posé par le PLI post-dé, table `plis`) ;
 *  `pretire` = le mode de touche désigne la rangée (`critiqueDesigne`), le Critique voyage alors dans la charge dès le
 *  mint. CRB 021 l.191 */
interface DeviationStepSpec {
  targetId: string;
  /** La décision est-elle OFFERTE ? Sans voies, l'étape ne porte que le tirage — le Critique est subi. */
  offerte: boolean;
  severite?: PendingCritSeverity;
  pretire?: PendingDeviation;
}

/** Pousse l'étape « Blessure critique » — tirage de sévérité et/ou choix Dévier/Subir dans UNE fenêtre, la sévérité
 *  doublée par sa garde (`etapeDeSeverite`). Builder UNIQUE des 3 chemins. Rend l'id de l'étape poussée. */
export function pushDeviationStep(get: Get, set: SetFn, spec: DeviationStepSpec, cat: Catalogue): string {
  let etapeId = '';
  const options = spec.offerte
    ? [{ key: 'devier', label: tr('opt.devier') }, { key: 'subir', label: tr('opt.subir') }]
    : undefined;
  // UNE INSTANCE = UN ID : deux Critiques sur la MÊME cible à la MÊME localisation dans la même
  // séquence (Balayage, deux frappes du Maniement de deux armes) portaient le même id d'étape — les
  // seams keyés par id (`liveMerge` de `commitStep`, la pose du dé `jetImposerLeResultat('cascadeTirage')`) ne les
  // distinguaient plus. L'INDEX d'append est le discriminant canonique de la porte (`rollSeam`, forme
  // FABRIQUE : « il distingue deux étapes de MÊME clé dans une séquence »).
  if (spec.severite) {
    const { location, overkill, attackerId, ctx } = spec.severite;
    const cible = garanti(porteurParId(get(), spec.targetId), spec.targetId, 'cible de la Blessure critique');
    const auteur = porteurParId(get(), attackerId);
    pushStep(set, (index) => etapeDeSeverite(get, {
      id: (etapeId = `cons-deviation-${spec.targetId}-${location}-${index}`),
      // Le titre d'étape porte la LOCALISATION : c'est elle qui dit sur QUELLE table le dé se pose.
      kind: 'deviation', actorId: spec.targetId, icon: 'journal/critique',
      label: stepPrecision(tr('step.blessureCritique'), locationLabel(location, cible.bodyShape)),
      table: critSeverityDecl(cible, location, overkill, !!ctx.critTwice, cat, ctx.severite),
      critSeverity: spec.severite,
      meta: { differeLaSuite: true },
      ...(options ? { options, defaultChoice: 'devier' } : {}),
      // Avant le dé, l'enjeu est celui du TABLEAU (fiche `blessures-critiques`) ; après, la re-pose
      // le fait descendre à la Blessure tirée (catégorie déclarée par la table de la Localisation).
      stake: combatStakeRef('critique-severite', undefined, cat),
    }, attackerId || spec.targetId, ctx.critTwice), 'combat');
    if (auteur) while (consumeActiveFlag(auteur, 'deuxJetsUneFois')); // CRB 066 l.175
    return etapeId;
  }
  const dev = spec.pretire!;
  pushChoice(set, (index) => ({
    id: (etapeId = `cons-deviation-${dev.targetId}-${index}`), kind: 'deviation', actorId: dev.targetId, icon: 'feu/explosif',
    label: tr('step.critDevier'),
    options: options ?? [{ key: 'devier', label: tr('opt.devier') }, { key: 'subir', label: tr('opt.subir') }],
    defaultChoice: 'devier', deviation: dev, reveal: dev.reveal, meta: { differeLaSuite: true },
  }));
  return etapeId;
}

/** Ouvre l'étape de sévérité d'une Blessure critique auto-contenue, sa Déviation `offerte` ou non, et la suspend avec le
 *  porteur d'avant le coup. LDB 18 l.53 ; LDB 63 l.30 */
export function ouvrirLaSeverite(get: Get, set: SetFn, severite: Extract<PendingCritSeverity, { mode: 'self' }>, offerte: boolean, avantLeCoup: Combatant): void {
  ouvrirAuSlotLibre(get, set, () => {
    const etapeId = pushDeviationStep(get, set, { targetId: severite.targetId, offerte, severite }, get().catalogue);
    suspendreLeCritique(set, etapeId, severite.targetId, avantLeCoup);
  });
}

/** Suspend à l'étape `etapeId` la Blessure critique de `porteurId`, avec le porteur d'avant le coup, et le coup qu'elle
 *  recompte (`ctx`). LDB 17 l.32 */
export function suspendreLeCritique(set: SetFn, etapeId: string, porteurId: string, avantLeCoup: Combatant, ctx?: DeviationCtx): void {
  set((s: Jeu) => ({ critiquesSuspendus: [...s.critiquesSuspendus, { etapeId, porteurId, avantLeCoup, ...(ctx ? { ctx } : {}) }] }));
}

/** Le porteur d'avant le coup de la Blessure critique suspendue à l'étape `etapeId`, retirée des suspendues ; les effets qui
 *  l'attendaient se retiennent jusqu'à `solderLeCoup`. */
export function reprendreLeCritiqueSuspendu(get: Get, set: SetFn, etapeId: string): Combatant {
  const suspendu = garanti(get().critiquesSuspendus.find((c) => c.etapeId === etapeId), etapeId, 'Blessure critique suspendue');
  set((s: Jeu) => ({ critiquesSuspendus: s.critiquesSuspendus.filter((c) => c !== suspendu) }));
  if (suspendu.effets) retenirLesEffets(suspendu.avantLeCoup, get().catalogue, suspendu.effets);
  return suspendu.avantLeCoup;
}

/** Relève les étapes en vol au début d'un coup sur `porteurId` ; le geste rendu, joué à sa
 *  fin, suspend au coup celles qu'il a posées depuis et qui attendent encore une conséquence sur ce porteur. LDB 17 l.32 */
export function releverLesEtapesDuCoup(get: Get, set: SetFn, porteurId: string, avantLeCoup: Combatant): () => void {
  const enVol = (): readonly CascadeStep[] => [...(get().pendingCascade?.participants ?? []), ...etapesDeLaFenetre()];
  const anterieures = new Set(enVol().map((st) => st.id));
  return () => {
    const suspendues = new Set(get().critiquesSuspendus.map((c) => c.etapeId));
    for (const st of enVol()) {
      if (anterieures.has(st.id) || suspendues.has(st.id) || st.committed || stepInteraction(st) === 'affichage') continue;
      if (st.actorId === porteurId || st.meta?.choiceTargetId === porteurId) suspendreLeCritique(set, st.id, porteurId, avantLeCoup);
    }
  };
}

/** Un coup neuf commence sur `porteurId` : ce que les coups d'avant lui laissent à la fin de la séquence (`CascadeStep.attendLaFin`) leur est acquis,
 *  sauf d'un coup dont une autre étape attend encore. LDB 17 l.32 */
export function acquerirLesEtapesDuCoup(get: Get, set: SetFn, porteurId: string): void {
  const { pendingCascade, suspendedCascades, critiquesSuspendus } = get();
  const aLaFin = new Set([...[pendingCascade, ...suspendedCascades].flatMap((p) => p?.participants ?? []), ...etapesDeLaFenetre()].filter((e) => e.attendLaFin).map((e) => e.id));
  const siens = critiquesSuspendus.filter((c) => c.porteurId === porteurId);
  const acquis = siens.filter((c) => aLaFin.has(c.etapeId) && !siens.some((x) => !aLaFin.has(x.etapeId) && memeCoup(x.avantLeCoup, c.avantLeCoup)));
  if (acquis.length) set({ critiquesSuspendus: critiquesSuspendus.filter((c) => !acquis.includes(c)) });
}

/** Le coup de la queue `q` est-il celui que `assaillantId` porte à `porteurId` : la frappe, ou le Critique de la défense
 *  (LDB 13 l.183) ? */
export const estLeCoupDe = (q: QueueDuCoup, porteurId: string, assaillantId: string | null): boolean =>
  (q.targetId === porteurId && q.attackerId === assaillantId) || (q.attackerId === porteurId && q.targetId === assaillantId);

/** Les séquences de `s`, l'après-coup du coup que `assaillantId` porte à `porteurId` marqué évité par `porteurId`, où
 *  qu'il attende : confié à une étape, à une séquence, ou au dé d'une casse d'arme. Le reste d'un effet que les étapes
 *  `duCoup` faisaient attendre sur ce porteur part avec elles. LDB 17 l.32 */
function marquerLeCoupEvite(s: Jeu, porteurId: string, assaillantId: string | null, duCoup: readonly string[]): Pick<Jeu, 'pendingCascade' | 'suspendedCascades'> {
  const queue = (q: QueueDuCoup): QueueDuCoup => (estLeCoupDe(q, porteurId, assaillantId) ? { ...q, evitePar: [...(q.evitePar ?? []), porteurId] } : q);
  const suite = (x: Suite): Suite => x.map((c) => (c.verbe === 'apresCoup' ? { ...c, queue: queue(c.queue) } : c));
  const sansLeReste = (x: Suite): Suite => x.filter((c) => c.verbe !== 'reprendreFlowDeCombat' || c.cibleId !== porteurId);
  const etape = (st: CascadeStep): CascadeStep => ({
    ...st,
    ...(st.meta?.apresSuite ? { meta: { ...st.meta, apresSuite: suite(duCoup.includes(st.id) ? sansLeReste(st.meta.apresSuite) : st.meta.apresSuite) } } : {}),
    ...(st.casse?.reprise.mode === 'oups' && st.casse.reprise.coup ? { casse: { ...st.casse, reprise: { ...st.casse.reprise, coup: queue(st.casse.reprise.coup) } } } : {}),
  });
  const sequence = (p: PendingCascade): PendingCascade => ({ ...p, participants: p.participants.map(etape), ...(p.apresSequence ? { apresSequence: suite(p.apresSequence) } : {}) });
  return { pendingCascade: s.pendingCascade && sequence(s.pendingCascade), suspendedCascades: s.suspendedCascades.map(sequence) };
}

/** Ce que le coup évité par `porteurId`, pris à `avantLeCoup`, laisse suspendu tombe sans se jouer ; ce qu'un autre coup a
 *  suspendu reste. L'instantané se compare en valeur, une sauvegarde en séparant les copies. LDB 17 l.32 */
export function laisserTomberLeCoup(get: Get, set: SetFn, { heroId: porteurId, avantLeCoup, cause }: Extract<NonNullable<Jeu['pendingFateSave']>, { source: 'hit' }>): void {
  const estLeCoup = (c: Combatant): boolean => memeCoup(c, avantLeCoup);
  const duCoup = get().critiquesSuspendus.filter((c) => c.porteurId === porteurId && estLeCoup(c.avantLeCoup));
  const etapes = duCoup.map((c) => c.etapeId);
  set((s: Jeu) => ({ ...marquerLeCoupEvite(s, porteurId, auteurDeLaCause(cause), etapes), critiquesSuspendus: s.critiquesSuspendus.filter((c) => !duCoup.includes(c)) }));
  laisserTomberLesEtapes(get, set, etapes);
}

/** LDB 60 l.50. */
export function breakBacleArmour(target: Combatant, loc: HitLocation, log: EntreeDuJournal[], cat: Catalogue): void {
  const fait = casserLaPieceBaclee(target, loc, cat);
  if (fait) log.push(entreeDeFait(target, fait));
}

/** L'armure de `loc` ignore la Blessure critique de `victime` (`critiqueIgnore`). LDB 60 l.50 */
export function ecarterLeCritique(victime: Combatant, loc: HitLocation, log: EntreeDuJournal[], cat: Catalogue): void {
  log.push(entreeDeSansObjet(nomDe(victime), { motif: 'critiqueEcartee', cause: 'armure', localisation: loc, ...(victime.bodyShape ? { forme: victime.bodyShape } : {}) }));
  breakBacleArmour(victime, loc, log, cat);
}

/** Le compte d'une Blessure critique sans touche. LDB 14 l.3 ; LDB 46 l.30 : un seul Critique ; LDB 18 l.44, l.46 (Mort subite). */
export function compteDuCritiqueSansTouche(victim: Combatant, cause: CauseCoupCritique, cat: Catalogue): CompteDesCritiques {
  const coup = { coupCritique: cause, prise: true, current: victim.wounds.current };
  return critiquesDuCoup(victim, { ...coup, touche: true, relance: relanceLaLocalisation(victim, coup, undefined, cat), blessures: 0 }, undefined, cat);
}

/** Ce que lit l'après d'un Critique. */
export interface ApresLeCritique {
  get: Get;
  set: SetFn;
  auteur: Combatant | undefined;
  cible: Combatant;
  lieu: HitLocation;
  log: EntreeDuJournal[];
  ctx: Pick<DeviationCtx, 'weaponObj' | 'woundsDealt'>;
  /** La cible avant le coup (`instantaneAvantLeCoup`). */
  avantLeCoup: Combatant;
}

/** Les événements d'un Critique, chez qui le subit puis chez son auteur. */
export function emettreLeCritique(get: Get, set: SetFn, { subie, origine, cibleId, auteurId, lieu, arme, woundsDealt }: Extract<EffetDuCoup, { genre: 'critique' }>): EntreeDuJournal[] {
  const { battle } = get();
  const cible = porteurParId(get(), cibleId);
  if (!battle || !cible) return [];
  const auteur = auteurId === undefined ? undefined : porteurParId(get(), auteurId);
  const lignes: EntreeDuJournal[] = [];
  if (subie) emitCombatEvent('onCritSubi', {
    get, set, battle, self: cible, audience: [cible], sink: (entree) => lignes.push(entree),
    triggerCtx: { victim: auteur, location: lieu, woundsDealt, origine },
  });
  if (auteur) emitCombatEvent('onCrit', {
    get, set, battle, self: auteur, sink: (entree) => lignes.push(entree),
    triggerCtx: { victim: cible, weapon: arme, location: lieu, woundsDealt, ...(arme && faitsDeLArmeAdverse(arme, get().catalogue)), origine, sansBlessureCritique: !subie },
  });
  return lignes;
}

/** L'Avantage du coup de `attacker` sur `target`, pris à `avantLeCoup`, à sa phase `phase` : appliqué, et confié au coup, qui le
 *  défait s'il est évité. LDB 13 l.123 ; LDB 14 l.219 ; LDB 17 l.32 */
export function jouerLAvantageDuCoup(
  get: Get, set: SetFn, phase: 'touche' | 'apresCoup', attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, differe: boolean, avantLeCoup: Combatant,
): AvantageDuCoup {
  const opposant = opposantDuCoup(get(), target, res);
  const gain = avantageDuCoup(phase, res, weapon, attacker, opposant, etatDAvantage(get().battle, attacker, opposant), differe, get().catalogue);
  appliquerLAvantage(get, gain.faits, [attacker, opposant]);
  confierLAvantage(get, set, avantLeCoup, gain.faits, res.hit, gain.aGagne ? (phase === 'touche' ? attacker : opposant) : null);
  return gain;
}

/** Marque `gagnant` d'Avantage gagné ce Round et confie au coup pris à `avantLeCoup` ce qu'il a déplacé. LDB 17 l.32 */
function confierLAvantage(get: Get, set: SetFn, avantLeCoup: Combatant, faits: readonly FaitDAvantage[], touche: boolean, gagnant: Combatant | null): void {
  const premier = gagnant && !gagnant.gainedAdvThisRound ? gagnant.id : undefined;
  if (gagnant) gagnant.gainedAdvThisRound = true;
  if (faits.length || premier !== undefined) confierAuCoup(get, set, avantLeCoup, { genre: 'avantage', faits, touche, ...(premier !== undefined ? { gagnant: premier } : {}) });
}

/** Les deux armes de `attacker` ont touché : l'Avantage du coup de la seconde, `res`. LDB 10 l.773 ; LDB 13 l.123 ; CRB 037 l.11 */
export function gagnerParLesDeuxArmes(get: Get, set: SetFn, attacker: Combatant, weapon: Weapon, res: AttackResult, avantLeCoup: Combatant): void {
  if (res.advantageTo !== 'attaquant') return;
  const gagnait = !!attacker.gainedAdvThisRound;
  const fait = campGain(get, attacker, 1, weapon.type === 'melee' ? 'opposeDeMeleeGagne' : 'toucheSansOpposition');
  attacker.gainedAdvThisRound = gagnait;
  confierLAvantage(get, set, avantLeCoup, fait ? [fait] : [], res.hit, attacker);
}

/** Une ligne de l'effet d'un coup, et le combattant dont elle part au journal. */
export interface LigneDuCoup { entree: EntreeDuJournal; de: string }

/** Les événements d'une touche sans jet propre : l'arme de l'attaquant touche, le touché réagit. ADE II 08 l.243 */
export function emettreLaToucheSansJet(get: Get, set: SetFn, { attackerId, targetId, weapon, location, jet, issue, blessures }: Extract<EffetDuCoup, { genre: 'toucheSansJet' }>): LigneDuCoup[] {
  const { battle, catalogue: cat } = get();
  const attacker = porteurParId(get(), attackerId);
  const target = porteurParId(get(), targetId);
  const lignes: LigneDuCoup[] = [];
  if (!attacker || !target) return lignes;
  const sink = (entree: EntreeDuJournal): void => { lignes.push({ entree, de: attacker.id }); };
  emitCombatEvent('onHit', { get, set, battle, self: attacker, sink, triggerCtx: { victim: target, weapon, jet, woundsDealt: blessures, blessuresRecues: blessures, issue, location, attackType: weapon.type } });
  emitCombatEvent('onHitTaken', { get, set, battle, self: target, audience: [target], location, sink, triggerCtx: { victim: attacker, woundsDealt: blessures, issue: issue && issueDeTest(ECHEC_SANS_JET, { gagne: false, net: -issue.sl }, cat), location, ...faitsDeLArmeAdverse(weapon, cat) } });
  return lignes;
}

/** Les liens qu'avait `porteur` avant le coup pris à `avantLeCoup`, levés par sa mise hors de combat (`clearEngagementOf`),
 *  reposés des deux côtés sur les vivants ; un lien vers un absent ou un hors de combat tombe. LDB 13 l.169-171 */
export function relierDAvantLeCoup(get: Get, porteur: Combatant, avantLeCoup: Combatant): void {
  for (const [cle, lier] of [['engagedWith', setEngaged], ['contactWith', setContact], ['grapplingWith', setGrapple]] as const) {
    const vivants = (avantLeCoup[cle] ?? []).map((id) => porteurParId(get(), id)).filter((o): o is Combatant => !!o && !isOutOfAction(o, get().catalogue));
    if (avantLeCoup[cle]) porteur[cle] = vivants.map((o) => o.id);
    for (const o of vivants) lier(porteur, o);
  }
}

/** Les effets d'un coup que sa victime déclenche encore dans la mêlée, avant que sa mise hors de combat ne l'en délie. */
export const AVANT_DE_DELIER: ReadonlySet<EffetDuCoup['genre']> = new Set(['critique', 'perte']);

/** Celui à qui le coup `res`, encaissé par `cible`, s'en prenait : la visée d'un tir dévié, sinon `cible`. LDB 14 l.116 ; LDB 40 l.29 */
export function viseeDuCoup(battle: BattleState | null, cible: Combatant, res: Pick<AttackResult, 'echangeVise' | 'incidents'>): Combatant {
  const visee = echangeDevie(res)?.cibleId;
  return (visee !== undefined && inBattleId(battle, visee)) || cible;
}

/** Ceux qu'un coup de `attaquant` à l'arme `arme` peut atteindre : `cible`, ou tout le tas où il tire (`dansLeTas`), et, d'un
 *  tir, ceux que l'aire de l'arme prend autour de chacun, ou de la case `center` d'un pilonnage, dont `cible` n'est que le
 *  repère. Lu par la porte d'infraction et la Conscience ; la résolution lit la même aire (`resolveWeaponArea`).
 *  LDB 40 l.29-31 ; LDB 14 l.106 ; LDB 62 l.254 ; AA 08 l.93 ; AA 10 l.169 */
export function atteintsDuCoup(get: Get<JeuAvecCatalogue>, attaquant: Combatant, cible: Combatant, arme: Weapon, { dansLeTas, center, emplacement }: Pick<AttaqueDue, 'dansLeTas' | 'center' | 'emplacement'> = {}): Combatant[] {
  const s = get();
  const { battle } = s;
  const cat = catalogueDu(s);
  if (!battle || arme.type !== 'distance') return [cible];
  const munition = loadedAmmo(objetDuNarratif(s.campaignNarratif, cat), attaquant, arme, cat);
  const aire = (primaire: Combatant | undefined): Combatant[] => victimesDeLAire(get, {
    attacker: attaquant, primaryTarget: primaire, weapon: arme, distanceTiles: distanceDeCombat(s.scene, attaquant, primaire ?? cible, cat), center,
    ...(primaire === cible && emplacement ? { emplacement: emplacement.id } : {}), ...(munition ? { munition } : {}),
  }, battleAreaTargets(get));
  const directs = dansLeTas ? [cible, ...crowdEligible(s.scene, battle, attaquant, cible, cat)] : [cible];
  const atteints = center ? aire(undefined) : directs.flatMap((c) => [c, ...aire(c)]);
  return [...new Set(atteints)].filter((c) => c.id !== attaquant.id);
}

/** Les Engagés de `attaquant` que son tourbillon frappe après `victime`. DPG 21 l.203 */
export const autresDuTourbillon = (battle: BattleState, attaquant: Combatant, victime: Combatant, cat: Catalogue): Combatant[] =>
  engagesDe(attaquant, battle.combatants, cat).filter((c) => c.id !== victime.id && campOf(c) !== campOf(attaquant));

/** Ceux que l'attaque déclarée `pa` peut atteindre (`atteintsDuCoup`), à l'arme qu'elle emploiera (`attackWeaponOf`), son
 *  tourbillon compris (`autresDuTourbillon`). */
export function atteintsDeLAttaque(get: Get, pa: AttaqueDue): Combatant[] {
  const { battle, scene, campaignNarratif, catalogue: cat } = get();
  const attaquant = inBattleId(battle, pa.attackerId);
  const cible = inBattleId(battle, pa.targetId);
  if (!battle || !attaquant || !cible) return [];
  const atteints = atteintsDuCoup(get, attaquant, cible, attackWeaponOf(objetDuNarratif(campaignNarratif, cat), scene, battle, attaquant, cible, pa, cat), pa);
  return pa.tourbillon ? [...atteints, ...autresDuTourbillon(battle, attaquant, cible, cat)] : atteints;
}

/** Fabrique de cibles d'aire pour le combat COURANT (terre = rayon métrique à l'échelle de la scène ;
 *  navire = équipage exposé via `crewIds`) — SOURCE UNIQUE de la résolution `crewOf`, partagée par l'aire du
 *  tir individuel (`applyAttackResult`) ET le PILONNAGE INDIRECT (`poserLePointDImpact`). Évite la re-duplication. */
export function battleAreaTargets(get: Get<JeuAvecCatalogue>): (qualite: ResolvedQuality) => AreaTargets {
  const { battle, scene } = get();
  const combat = garanti(battle, 'aire', 'combat en cours');
  return areaTargets(scene, combat.combatants, echelleDe(scene), (ship) => (ship.crewIds ?? []).map((id) => inBattleId(combat, id)).filter((c): c is Combatant => !!c));
}

/** Rayon (cases) de l'aire d'une pièce indirecte servie par `gunner` (munition CHARGÉE prise en compte —
 *  l'Explosion vient de la bombe), à l'échelle de la scène. Sert à dimensionner le placeur de case. */
export function siegeBlastRadiusTiles(resolveTrapping: TrappingResolver, gunner: Combatant, weapon: Weapon, scene: Scene | null, cat: Catalogue = catalogueDuProcessus()): number {
  const ammo = loadedAmmo(resolveTrapping, gunner, weapon, cat);
  const eff = ammo ? weaponWithAmmo(weapon, ammo, cat) : weapon;
  return Math.max(0, ...resolveQualities(eff, cat).filter((r) => r.caps?.explosion || r.caps?.areaFire).map((r) => blastRadiusTiles(r, echelleDe(scene))));
}

/** POUSSE le Test de `porteur` qui amortit le coup de `suite`. VDM 11 l.288 */
export function pousserLeTestDAmorti(get: Get, set: SetFn, porteur: Combatant, op: AmortiParTest, suite: PendingAmorti['suite']): void {
  const { difficulty, ...test } = op.test;
  const cat = get().catalogue;
  pushMono(set, (index) => ({
    id: `amortiDuCoup-${porteur.id}-${index}`, kind: 'amortiDuCoup', icon: 'journal/critique', label: tr('step.amortiDuCoup'), actor: porteur,
    ligne: { test, whenHolds: conditionsTenues(get()) }, difficulty, stake: combatStakeRef('combat-coup-amorti', undefined, cat), meta: { amortiDuCoup: { op, suite } },
  }), cat);
}

/** Le coup d'arme que porte la `suite` d'un Test d'amorti, porté ou sans jet propre. VDM 11 l.288 */
export const coupDeLAmorti = (suite: PendingAmorti['suite']): { attackerId: string | null; weapon: Weapon; res: AttackResult } => (suite.mode === 'sansJet' ? suite.sansJet : suite);

/** La `suite` d'un Test d'amorti, sa touche devenue `res`. VDM 11 l.288 */
export const avecLaTouche = (suite: PendingAmorti['suite'], res: AttackResult): PendingAmorti['suite'] =>
  (suite.mode === 'sansJet' ? { ...suite, sansJet: { ...suite.sansJet, res } } : { ...suite, res });

/** Le coup manqué de `suite`, fait touche à `dr` DR par le même jet, à la Localisation du jet et sans Coup Critique. VDM 12 l.866 */
export function rattraperLeCoup(s: Jeu & Partial<CatalogueDeLaPartie>, suite: Extract<SauvegardeSuite, { mode: 'melee' }>, dr: number): typeof suite {
  const cat = catalogueDu(s);
  const [attaquant, cible] = [porteurParId(s, suite.attackerId), porteurParId(s, suite.targetId)];
  const jet = suite.res.attackerDetail;
  if (!attaquant || !cible || !jet) return suite;
  const res = toucheAuJetPose(attaquant, cible, suite.weapon, { ...jet, ...issueAgregee(dr, true) }, dr, { ...provenanceDuCoup(s, attaquant, cible), catalogue: cat }, !!suite.res.retenu, suite.res.dmgProxy, hitLocationByShape(reverseRoll(jet.roll), cible.bodyShape, cat));
  return { ...suite, res: { ...res, rattrape: true } };
}

/** Le rayon où se renvoie un tir, en mètres. VDM 11 l.288 */
const RAYON_DU_RENVOI_M = 2;

/** Les corps que peut toucher le coup que `porteur` renvoie : l'assaillant au corps à corps, ceux des 2 m au tir. VDM 11 l.288 */
export function corpsDuRenvoi(s: Jeu, porteur: Combatant, assaillant: Combatant, weapon: Weapon): Combatant[] {
  if (weapon.type !== 'distance') return [assaillant];
  return porteur.pos ? combatantsWithinRadius(s.scene, porteur.pos, porteur.altitude, porteeEnCases(RAYON_DU_RENVOI_M, echelleDe(s.scene)), s.battle?.combatants ?? [], (c) => c.id !== porteur.id && !c.dead) : [];
}

/** Ce que le plan des Blessures critiques d'un coup lit — arme ou Projectile. */
interface PlanDesCritiques {
  /** Absent d'une touche sans auteur. */
  attacker: Combatant | undefined;
  target: Combatant;
  /** Le coup que la fenêtre suspend, et que sa reprise ré-entre. */
  coup: CoupSuspendu;
  /** Les décisions déjà tranchées (reprise). */
  decides: readonly DecisionDeCritique[];
}

/** L'arme du coup, absente d'un Projectile magique. */
export const armeDuCoup = (coup: CoupSuspendu): Weapon | undefined => {
  if (coup.mode === 'sansJet') return armeDuCoup(coup.sansJet);
  return coup.mode === 'melee' ? coup.weapon : undefined;
};

const libelleDuCoup = (coup: CoupSuspendu): string | undefined => {
  if (coup.mode === 'sansJet') return libelleDuCoup(coup.sansJet);
  return coup.mode === 'melee' ? coup.weapon?.label : coup.touche.spell.label;
};

/** Le Projectile magique du coup, absent d'un coup d'arme. */
const projectileDuCoup = (coup: CoupSuspendu): SpellLike | undefined => {
  if (coup.mode === 'sansJet') return projectileDuCoup(coup.sansJet);
  return coup.mode === 'projectile' ? coup.touche.spell : undefined;
};

/** Ce que le coup d'`auteur` ajoute au jet d'une Blessure critique d'origine `origine` à `lieu` : son Projectile magique,
 *  sinon les Qualités de son arme `arme` (`severiteDesCritiquesDe`), et les capacités de l'auteur sur un Coup Critique
 *  seul. ADE II 04 l.147 ; HEPG 30 l.45 ; DPG 21 l.109 */
export const severiteDuCritique = (auteur: Combatant | undefined, coup: CoupSuspendu | undefined, arme: Weapon | undefined, origine: OrigineCritique, lieu: HitLocation, cat: Catalogue): number =>
  ((coup && projectileDuCoup(coup))?.severiteDesCritiques ?? severiteDesCritiquesDe(arme, lieu, cat))
  + (auteur && arme && estUnCoupCritique(origine) ? severiteEnPlus(auteur, arme, cat) : 0);

/**
 * LES BLESSURES CRITIQUES D'UN COUP, PLANIFIÉES (#1426 ; #1595 c.6220635824) — UNE fenêtre par Blessure
 * critique : le d100 de SÉVÉRITÉ (LDB 18) et la décision Dévier/Subir (LDB 63 l.30) sont la MÊME étape. Le
 * compte se refait à chaque entrée APRÈS les Déviations déjà tranchées (LDB 63 l.32) : Dévier la première
 * peut faire naître le dépassement (LDB 18 l.17). Rien n'est muté avant la dernière décision. Rend le plan
 * complet, ou `null` quand une fenêtre a SUSPENDU le coup — sa reprise ré-entre avec une décision de plus.
 *
 * AUCUNE gate de possession sur le TIRAGE : l'étape est poussée pour TOUT porteur, et c'est le SOCLE qui
 * décide de la fenêtre au rang du curseur (`cascade.poserLeCurseur`). La DÉCISION Dévier/Subir, elle, est
 * gatée par `tenuParUnHumain` (LDB 63 l.30) : sans humain, l'automate tranche AVANT toute poussée.
 */
export function planifierLesCritiques(get: Get, set: SetFn, p: PlanDesCritiques & { coup: CoupAReprendre }): { plan: DecisionDeCritique[]; compte: CompteDuCoup } | null {
  const { target } = p;
  const s = get();
  if (coupATirer(p.coup)) {
    pousserLaNouvelleLocalisation(get, set, target, 'localisationDuCoup', { coupALocaliser: { ...p.coup, attackerId: p.attacker?.id ?? '', targetId: target.id } });
    return null; // suspendu — la résolution part de l'applier 'localisationDuCoup'
  }
  const { plan, compte, fenetre } = deroulerLesCritiques(s, p, s.catalogue);
  if (!fenetre) return { plan, compte };
  const { entree, lieu: cloc, deviable, twice } = fenetre;
  const severite = severiteDuCritique(p.attacker, p.coup, armeDuCoup(p.coup), entree.origine, cloc, s.catalogue);
  pushDeviationStep(get, set, { targetId: target.id, offerte: deviable, severite: {
    ...p.coup, attackerId: p.attacker?.id ?? '', targetId: target.id, decides: plan, location: cloc, overkill: entree.overkill, origine: entree.origine,
    ctx: { attackerId: p.attacker?.id, weapon: libelleDuCoup(p.coup), ...(twice ? { critTwice: twice } : {}), severite },
  } }, s.catalogue);
  return null; // suspendu — la résolution part de l'applier 'deviation'
}

/** Le coup `coup` doit-il encore tirer sa nouvelle Localisation ? LDB 18 l.53 ; AA 07 l.32 */
function coupATirer(coup: CoupSuspendu): boolean {
  const touche = coup.mode === 'sansJet' ? coup.sansJet : coup;
  return localisationATirer(touche.mode === 'melee' ? touche.res : { hit: !!touche.touche.mres.hit, critLocation: touche.touche.critLocation });
}

/** La touche `touche`, sa nouvelle Localisation tombée sur `critLocation`. */
export function toucheLocalisee<T extends CoupDeTouche>(touche: T, critLocation: HitLocation): T {
  return touche.mode === 'melee' ? { ...touche, res: { ...touche.res, critLocation } } : { ...touche, touche: { ...touche.touche, critLocation } };
}

/** Pousse le tirage de la nouvelle Localisation de `porteur` sur la table de sa forme, à l'étape `kind` dont l'applier
 *  reprend ce que `meta` a suspendu. Rend l'id de l'étape. LDB 18 l.53 ; AA 07 l.32 ; CRB 038 l.51 */
export function pousserLaNouvelleLocalisation(
  get: Get, set: SetFn, porteur: Combatant, kind: 'localisationDuCoup' | 'localisationDuCritiqueSansTouche' | 'localisationDeCritique',
  meta: CascadeStep['meta'], tableId = tableDeLocalisation(porteur.bodyShape ?? 'humanoide', get().catalogue),
): string {
  let id = '';
  pushStep(set, (index) => tableStep({
    id: (id = `${kind}-${porteur.id}-${index}`), kind, label: tr('step.localisation'), icon: 'journal/critique', actorId: porteur.id,
    table: { tableId }, stake: combatStakeRef('critique-localisation', undefined, get().catalogue), meta: { ...meta, differeLaSuite: true },
  }), revealPurpose('sequence', false));
  return id;
}

/** La première fenêtre du déroulé : la Blessure critique de rang `plan.length`, sa Localisation, la Déviation offerte, la
 *  garde de sa sévérité (`gardeDuCritique`). */
interface FenetreDuPlan { entree: CompteDuCoup['compte']['critiques'][number]; lieu: HitLocation; deviable: boolean; twice: GardeDeSeverite | undefined }

/** LE DÉROULÉ des Blessures critiques d'un coup jusqu'à sa première fenêtre, sans rien pousser ni muter : le compte
 *  après les Déviations décidées (`recompteurDuCoup`), les Déviations de l'automate, les entrées sans fenêtre. PUR ;
 *  partagé par le plan (`planifierLesCritiques`) et la prévision (`faitsAuJet`). LDB 18 l.53 ; LDB 63 l.30, l.32 ;
 *  LDB 60 l.50 ; #1595 c.6228496170 Q1. */
function deroulerLesCritiques(s: Jeu, p: PlanDesCritiques, cat: Catalogue): { plan: DecisionDeCritique[]; compte: CompteDuCoup; fenetre: FenetreDuPlan | null } {
  const { target } = p;
  const regime = regimeDePorteur(target, cat);
  const tenu = tenuParUnHumain(s, target.id);
  const recompter = recompteurDuCoup(p.attacker, target, p.coup, cat);
  const plan: DecisionDeCritique[] = [...p.decides];
  const devies = (): number => plan.filter((d) => d.deviation === 'devier').length;
  const subieLetale = (): boolean => plan.some((d) => d.deviation !== 'devier' && !!d.crit?.critique.mortelle); // LDB 18 l.53
  let compte = recompter(devies());
  for (; compte.compte.critiques[plan.length] && !subieLetale(); compte = recompter(devies())) {
    const entree = compte.compte.critiques[plan.length];
    const lieu = estUnCoupCritique(entree.origine) ? compte.lieuDuDouble ?? compte.lieu : compte.lieu;
    // La casse suit le Coup Critique : l'entrée qui le porte voit encore sa pièce (`appliquerLesCritiques`).
    const casse = compte.coupCritique && !compte.compte.critiques.slice(plan.length).some((c) => estUnCoupCritique(c.origine));
    const devie = apresDeviations(target, lieu, devies(), { casse }, cat);
    const deviable = regime.fenetre && !!regleActive('combat-deviation-critique', cat) && deviatableArmourAt(devie, lieu, cat);
    const twice = gardeDuCritique(p.attacker, armeDuCoup(p.coup), devie, lieu, cat);
    if (deviable && !tenu) { plan.push({ deviation: 'devier', auto: true }); continue; }
    if (!regime.fenetre) { plan.push({}); continue; }
    return { plan, compte, fenetre: { entree, lieu, deviable, twice } };
  }
  return { plan, compte, fenetre: null };
}

/** L'Atout Taille du coup de `auteur` entame l'armure de `cible` à `lieu`, d'un PA et de ceux que ses capacités ajoutent
 *  (`degatsDArmureEnPlus`) : le fait de la dernière pièce entamée. LDB 62 l.307 ; DPG 21 l.71 */
export function entamerLArmure(res: AttackResult, arme: Weapon, auteur: Combatant, cible: Combatant, lieu: HitLocation, cat: Catalogue): FaitDObjet | null {
  const profil = res.retenu ? profilDuCoup(arme, true, cat) : arme;
  if (!toucheAvecPrise(res) || !qualiteACapacite(profil, 'damagesArmour', cat)) return null;
  let fait: FaitDObjet | null = null;
  for (let i = 0; i <= degatsDArmureEnPlus(auteur, profil, cat); i++) fait = damageArmour(cible, lieu, cat) ?? fait;
  return fait;
}

/** Qui a opposé son Test au coup `res` porté à `cible` (`AttackResult.opposant`), la cible sans lui. DPG 28 l.23 */
export const opposantDuCoup = ({ battle }: Pick<Jeu, 'battle'>, cible: Combatant, { opposant }: Pick<AttackResult, 'opposant'>): Combatant =>
  (opposant === undefined ? undefined : inBattleId(battle, opposant)) ?? cible;

/**
 * LES FAITS AU JET d'une touche d'arme (#4574), ceux que son application posera. La touche passe d'abord par les
 * modificateurs de touche sans rien écrire (`toucheAuJet`), puis par l'Empoignade déclarée (`coupAApplique`) : sa
 * Localisation, les Blessures que la cible perdra et l'armure qu'entame l'Atout Taille, lus du déroulé de ses Blessures
 * critiques (`deroulerLesCritiques`) sur une copie de la cible, les Blessures d'un tiers qui encaisse à sa place, puis
 * son Avantage (`avantagesAuJet`). Une Déviation qu'un humain tranche borne la touche à sa Localisation ; un dé de
 * sauvegarde ou une nouvelle Localisation à tirer, ou un Destin à trancher, la borne aussi, avec l'Avantage de la touche seul ;
 * rien tant que la Localisation à tirer décide de la touche (`toucheATrancher`). Une mort automatique perd les Blessures
 * courantes. PUR. LDB 13 l.161 ; LDB 14 l.159 ; LDB 16 l.113 ; LDB 18 l.53 ; LDB 60 l.50 ; LDB 62 l.307 ;
 * LDB 63 l.30, l.32 ; LDB 85 l.98, l.278 ; LDB 43 l.107.
 */
export function faitsAuJet(
  s: Jeu & Partial<CatalogueDeLaPartie>, jete: AttackResult, arme: Weapon, attaquant: Combatant, cible: Combatant,
  grapple: boolean | undefined, differe: boolean,
): FaitApplique[] {
  const cat = catalogueDu(s);
  if (toucheATrancher(jete, cible, cat)) return [];
  jete = jugerLaLocalisation(jete, attaquant, cible, cat);
  const blessures = (c: Combatant, n: number): FaitApplique[] => (n > 0 ? [{ genre: 'blessures', cible: c.id, camp: campOf(c), valeur: -n }] : []);
  const localisation = (valeur: HitLocation): FaitApplique => ({ genre: 'localisation', cible: cible.id, camp: campOf(cible), valeur });
  const opposant = opposantDuCoup(s, cible, jete);
  const touche = toucheAuJet(s, { attacker: attaquant, target: cible, weapon: arme, attaque: arme.type === 'melee' ? 'melee' : 'distance', res: jete, differe });
  const res = coupAApplique(touche.res, grapple, cible);
  if (touche.suspendu || (localisationATirer(res) && !res.autoKill)) {
    const avantage = res.hit && res.autoKill ? [] : avantageDuCoup('touche', res, arme, attaquant, opposant, etatDAvantage(s.battle, attaquant, opposant), differe, cat).faits;
    const { lieu, lieuATirer } = compteDuCoup(res, arme, attaquant, cible, 0, cat);
    return [...(res.hit && !lieuATirer ? [localisation(lieu)] : []), ...avantage];
  }
  if (res.hit && res.autoKill) return [localisation(res.location ?? 'corps'), ...blessures(cible, cible.wounds.current)];
  const tiers = touche.encaisses.flatMap(({ porteur, pb }) => blessures(porteur, Math.min(pb, porteur.wounds.current)));
  const p: PlanDesCritiques = {
    attacker: attaquant, target: cible, coup: { mode: 'melee', weapon: arme, res },
    decides: [],
  };
  let d = deroulerLesCritiques(s, p, cat);
  for (; d.fenetre && !d.fenetre.deviable; d = deroulerLesCritiques(s, { ...p, decides: [...d.plan, {}] }, cat));
  const aTirer = { ...d.compte.compte, critiques: d.compte.compte.critiques.filter((_, i) => d.plan[i]?.deviation !== 'devier') };
  const avantages = avantagesAuJet(s.battle, res, arme, attaquant, opposant, aTirer, differe, cat);
  if (!res.hit) return avantages;
  const { compte, lieu, coupCritique } = d.compte;
  if (d.fenetre) return [localisation(lieu), ...tiers, ...avantages];
  const devies = d.plan.filter((x) => x.deviation === 'devier').length;
  const taille = entamerLArmure(res, arme, attaquant, structuredClone(apresDeviations(cible, lieu, devies, { casse: coupCritique }, cat)), lieu, cat);
  return [localisation(lieu), ...blessures(cible, Math.min(compte.blessures, cible.wounds.current)), ...(taille ? [taille] : []), ...tiers, ...avantages];
}

/** Ce que l'application des Blessures critiques planifiées lit. */
export interface ApplicationDesCritiques {
  get: Get;
  set: SetFn;
  target: Combatant;
  compte: CompteDuCoup;
  plan: readonly DecisionDeCritique[];
  log: EntreeDuJournal[];
  ctx: Omit<DeviationCtx, 'critTwice' | 'severite'>;
  auteur: Combatant | undefined;
  arme?: Weapon;
  /** Le porteur AVANT les Blessures du coup (restauration Destin, LDB 17 l.32). */
  avantLeCoup: Combatant;
  /** Le jet de toucher (révélation d'une Déviation de l'automate). */
  roll: number;
  /** Après une Blessure critique INFLIGÉE (Frappe blessante, `onCrit`). */
  apres?: (issue: IssueDuCritique, origine: OrigineCritique, lieu?: HitLocation) => void;
}

/** Ce que lit l'encaissement d'un coup d'arme planifié. */
export interface EncaissementDuCoup {
  coup: CoupSuspendu;
  get: Get;
  set: SetFn;
  auteur: Combatant | undefined;
  cible: Combatant;
  compte: CompteDuCoup;
  plan: readonly DecisionDeCritique[];
  log: EntreeDuJournal[];
  ctx: ApplicationDesCritiques['ctx'];
  /** Le jet de toucher (révélation d'une Déviation de l'automate). */
  roll: number;
  arme?: Weapon;
  /** La cible avant toute écriture du coup sur elle (`instantaneAvantLeCoup`, LDB 17 l.32). */
  avantLeCoup: Combatant;
}

/** La Blessure critique illusoire `crit` que le Sort `sort` fait croire à `porteur` à `lieu` : ses États et ses séquelles
 *  partent avec lui. RM 48 l.403-405 */
export function croireLeCritique(get: Get, set: SetFn, porteur: Combatant, lieu: HitLocation, crit: CriticalResolved, { sauf, mortelle, sort }: IllusionDeCritique, log: EntreeDuJournal[]): void {
  const cat = get().catalogue;
  const ctx: OpsCtx = {
    ...sort, idNeuf: get().forgerUnId, now: get().gameTime, location: lieu, auteurId: null, catalogue: cat,
    ...(crit.membreAleatoire ? { membreAleatoire: crit.membreAleatoire } : {}),
  };
  const rounds = sort.defaultDurationRounds;
  const { immediates, auxDes } = partagerLesOpsDuCritique(porteur, crit.critique.mortelle
    ? [{ op: 'condition', id: mortelle, carried: true, sansSuite: true }]
    : opsIllusoires(crit.ops, sauf, rounds), ctx);
  log.push({ sorte: 'critique', critique: crit.critique }, ...applyOps(porteur, immediates, ctx));
  if (crit.critique.mortelle) return;
  const avant = new Set(porteur.activeEffects);
  log.push(...poserDesSequellesPassageres(porteur, crit.traumas, durationFromCtx(ctx), crit.label, sourceDuCtx(ctx)));
  attribuerLesEffetsPoses(porteur, avant, ctx);
  if (porteur.items?.length) recomputeLoadout(porteur, cat);
  if (auxDes.length) ouvrirLesDes(get, set, porteur, auxDes, ctx);
  if (crit.testFlow) routeTriggeredTest(get, set, porteur, porteur, reecrireLesOps(crit.testFlow, (o) => opsIllusoires([o], sauf, rounds)), ctx);
}

/** Le souffle `s` de `attacker` sur la case `centre`. LDB 62 l.254 */
export const exploser = (get: Get, set: SetFn, attacker: Combatant, s: SouffleAuPoint, centre: Pt): EntreeDuJournal[] => resolveWeaponArea(get, set,
  { passe: s.passe, attacker, weapon: s.arme, damage: s.degats, jet: s.jet, issue: s.issue, location: s.lieu, distanceTiles: s.distanceTiles, center: centre, ...(s.margin === undefined ? {} : { margin: s.margin }) }, battleAreaTargets(get)).lines;
