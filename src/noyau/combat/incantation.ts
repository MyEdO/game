import { nomDe } from '../../engine/nom';
import { maxBy } from '../../engine/pick';
import type { Jeu, BattleState } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type {
  PendingCast,
  CascadeStep,
  DeclarationDeContreSort,
  RituelEnCours,
  GesteRetenu,
  ToucheDeProjectile,
  LancerDuSort,
  JetDuGroupe,
  SortJoue,
  SupportDuSort,
  PendingZoneADeplacer,
} from '../pendings';
import type { Combatant, Difficulty, LigneDeSource } from '../../engine/types';
import { DIFFICULTE_PAR_DEFAUT, sommeDesModificateursDR } from '../../engine/types';
import { hitLocationByShape } from '../../engine/localisationDuCoup';
import { entiteDAction } from '../combatLog';
import type { SujetDuJet } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { discreetPrayerDifficulty } from '../../engine/prayer';
import { t as tr } from '../../i18n';
import { nomDeSource } from '../../engine/faits';
import { secteurDe } from '../../geometry/dir8';
import { navireVise, refusDuNavireVise } from '../navireOps';
import type { ModLine } from '../../engine/combat';
import { advantageModLine } from '../../engine/combat';
import { detourneDe } from '../../engine/engagement';
import { voieDEmpoignade } from '../../engine/grapple';
import { refusDAttaquer, refusActionDepensee, refusPriereImposee } from '../refusDuTour';
import { aMemeAltitude, distanceDeContact } from '../monde/footprint';
import type { LaissezPasser } from '../../engine/actesReconnus';
import { enfreint, faitsDuSort, franchirLaConscience, franchirLaPorte } from '../infraction';
import { visesDuClic } from '../targetingModes';
import { immuniseAuSort } from '../../engine/traits/dispatch';
import {
  toucheParLIncantation,
  priereFeraitPecher,
  spellTargetCount,
  castBlockedBy,
  prayerSinLock,
  prayerTalentMissing,
  spellSLFor,
  lignesDeResistance,
  sousLaResistance,
  defaultCritChoice,
  castAfterCrit,
  spellRangeTiles,
  effectiveSpellRangeTiles,
  castInfo,
  castingValue,
  castPenaltyLine,
  sujetDIncantation,
  knowsCastingSkill,
  DIFFICULTE_DU_CONTRE_SORT,
  isDispellableSpell,
  soutenuPartners,
  castTestOf,
  cibleDuLancement,
  duChaos,
  lignesDuTestDeMagie,
  counterspellOutcomeFrom,
  formeDeLaZdE,
  porteeDeLaVisee,
  composantLie,
  castInfoIsPrayer,
  estUneRune,
  incantationCritique,
  canauxOuverts,
  coutDuPasDeSurincantation,
  niSansFocalisation,
  sortInfligeDesDegats,
  margeSurLeNi,
  auDomaineDeFocalisation,
  focalisationTestee,
  focalisationValue,
  lancementSansTest,
  resolveMagicMissile,
  resolveCasting,
  castOvercastSurplus,
  RESISTANCE_A_LA_MAGIE,
  peutDissiper,
  voieDuContreSort,
  formeParDefaut,
  reprouve,
  castingCharKey,
  parUnBienDeLaCible,
} from '../../engine/magic';
import type { MagieDuTest, FormeDeZdE, CastResult, CritChoice, MissileResult, SpellLike, SortNomme } from '../../engine/magic';
import type { OvercastAxis } from '../../engine/overcast';
import { overcastSourceOf, cransDOption, drRestantsDeSurincantation, SANS_SURINCANTATION, extraTargetCapacity } from '../../engine/overcast';
import { groupesPris, nombreDePrises, optionsDuLancement, optionsPrises, prisesAuPlus } from '../../engine/optionsDuLancement';
import type { GroupeDuLancement, OptionDuLancement } from '../../engine/optionsDuLancement';
import type { ObjetVise } from '../../engine/items';
import { caseDuRegard } from '../visionState';
import { aPorteeDe } from '../monde/exploreNav';
import { valeurAuDR, valeurSansTirage } from '../../engine/formule';
import type { DrsDuCtx } from '../../engine/formule';
import { evalCondition, cibleLue, spellOps, opsDuSortAuNavire, EMPTY_FLOW, spellEffectOps } from '../../engine/flowCore';
import type { Condition } from '../../engine/flowCore';
import type { Duration } from '../../engine/duration';
import { combatConditionCtx, optionsAdmises } from './flowEval';
import { caseDuCorps, faitsDuLieu } from '../faitsDuLieu';
import type { GameOp, OpsCtx } from '../../engine/ops';
import { invocationsEnScene } from '../summonFlow';
import { documentDesVents } from '../../data/schemas/catalogue/vents-tourbillonnants';
import {
  auDomaineDuLancement,
  domaineAssocie,
  domainesDuLancement,
  canCastFromGrimoire,
  domaineDuLancement,
  refusDeLireAuGrimoire,
  carriedGrimoire,
  talentSuspenduDuSort,
} from '../../engine/grimoire';
import { politiqueDIncantation } from '../../engine/politiqueDIncantation';
import { frappeDe, lectureDe, refusDeLier, runesAFrapper } from '../../engine/lecture';
import type { ParcheminPorte } from '../../engine/lecture';
import { refusDInventaire } from '../verrousDeFiche';
import { sortsDisponibles } from '../../engine/sortsDuPnj';
import { franchiseDuSurmenage } from '../../engine/surmenage';
import { relancer, cibleDe, reverseRoll } from '../../engine/tests';
import type { De, Jeteur } from '../../engine/tests';
import { assiste, soutienDe } from '../../engine/skills';
import type { SupportDetail, TestDesigne, SujetContextualise } from '../../engine/skills';
import { dataLabel } from '../../data/schemas/dataLabel';
import { peutLancerLeTest } from '../../engine/structures';
import { actorIn, autresDuLien, inBattleId, porteurParId, acteursEnJeu, porteursDeSorts } from '../monde/combatants';
import { filtreDeCiblesDuSort, sortARegler } from '../reglagesDIncantation';
import { garanti } from '../../lib/garanti';
import { exposeAuxVents, ventsDuLancement, seaMagicContext, ventsAnnonces } from '../combatOrParty';
import { apercoit } from '../../engine/perception';
import { campOf, estUnHeros, effectivelyHostile } from '../../engine/relations';
import { objetsDuSort } from '../../engine/objetsDuSort';
import { porteurDuLot } from '../objetsAuSol';
import { porteUneFlamme } from '../monde/vision';
import { isOutOfAction, peutPrendrePourCible, hasCondition, cannotDefend, COND, inattaquable } from '../../engine/conditions';
import { relanceTenueDe } from '../../engine/relanceTenue';
import { entreeDeDeplacement, casesDeLaZdE, casesCouvrent, zonesEnJeu, milieuDeLaZone, surLaCarte } from '../monde/zones';
import type { BattleZone, PoseCouverte, PoseDeZone, PartDeZone, VortexDeZone } from '../monde/zones';
import { decorDeLaScene, fermetureDe } from '../monde/decorVise';
import { minutesDuCorpsPerdu } from '../../engine/fortune';
import { issueDeMarge } from '../../engine/issueDeTest';
import { dispellableSpellsOn, isFromSpell, lancerDe, sortsActifs, isSpellActive } from '../../engine/dispel';
import type { DispellableSpell } from '../../engine/dispel';
import { TIME_COST } from '../../engine/timeCost';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { coeurDeLaPartie, entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef, stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import type { Scene } from '../monde/scene';
import { tileAt } from '../monde/scene';
import { echelleDe, echelleDuFait, sceneMetresPerTile } from '../../geometry/grid';
import type { Echelle } from '../../geometry/grid';
import { distanceDeCombat, aCouvertDuPoint } from '../monde/lineOfSight';
import { bordQuiSepare, motifDeSeparation } from '../monde/shipPostes';
import { circonstancesDuGroupe } from '../meteoDuLieu';
import { sousSaMagie } from '../../engine/magieDesObjets';
import { ventExige } from '../../engine/magicEnvironment';
import { magieDuLieu } from '../magieDuLieu';
import { tileKey } from '../monde/path';
import type { Pt } from '../monde/path';
import { estAbsent } from '../monde/terrain';
import { distanceEntre, porteeEnCases } from '../../engine/grid';
import { gardeSaDistance } from '../monde/ai';
import {
  HORIZON_DE_BENEFICE,
  cloneSousLesOps,
  harmOfOps,
  meilleureOption,
  nombreDeDesignations,
  spellActionValue,
  valeurNetteDeZone,
} from '../monde/aiSpellValue';
import { spellIsOffensive, sortDansSaZone } from '../../engine/polariteDesOps';
import { plageNaturelle } from '../../engine/dice';
import { ancreDeLaZdE, choixDuLancement, groupesDuSort, toucheApresSaPose, viseLesMorts, vortexDuSort } from '../../engine/spellRange';
import { meilleurePose } from '../monde/vortex';
import { bus, EVT } from '../bus';
import { combatantAtTile, occupants } from '../monde/combatGeometry';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { drainPendingLog, suiteALaTouche, adjacentAuMeneur, soutiensPossibles } from '../combatEffects';
import { aiDriven, controlsCombatant } from '../netOwnership';
import { agitEnHeros, jetSurfaced } from '../sieges';
import { jouerLaRepartition } from './triggeredTest';
import { objetsPoses } from '../monde/auras';
import type { ObjetPose } from '../monde/auras';
import type { CascadeApplier } from '../cascade';
import { poserLaCourante } from '../cascade';
import { refuserGeste } from '../refusVisible';
import {
  monoStep,
  hostStep,
  idDansLaSequence,
  openSequence,
  tableStep,
  testeurDOffice,
  candidatsDuTest,
  composerLeJet,
  avecLaLigneDe,
  candidatsDeLEtape,
  ouvrirLEtape,
} from '../rollSeam';
import type { HostSpec, LigneDuGroupe } from '../rollSeam';
import { rollLine } from '../ligneDeJet';
import { libelleDuDecor, personnesHorsJeu } from '../revelation';
import type { BuiltCascadeStep } from '../stepBrand';
import { zoneEnPose, zoneNonPosee } from '../targetingHolder';
import type { ZoneEnPose } from '../targetingHolder';
import { entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal, RaisonDuRefus } from '../../engine/journal';
import { suspensionDe, tempsSuspendu } from '../../engine/suspension';
import { chancesDuJet } from '../soldeDuJet';
import { resolveSpell, banRangedActive, refusDuDetourne, refusDuLargage, activeCombatant } from './arme';
import { ouvertureDEmpoignade, etapeDEmpoignade, sortSansVoirSaCible, castTargetSightBlocked, castSightBlocked } from './deplacement';
import type { SpellData, JeuAvecCatalogue } from './arme';
import { estDisparu } from './crochets';
import { castContextMods } from './contexteDuSort';
import { effectiveSpellOf, choixDuLanceur, castOvercastAxes, formeDuMoteur, surincantationFermee, optionsEnTrop } from './surincantation';
import { etapeDeProtection } from './protection';
import { aUneActionADonner, DISSIPATION_KIND, FOCALISATION_KIND, jetNaturelDeFocalisation, sortDeLaFocalisation } from './etapes';
import { zonesDuSort, poseVoisine } from './zoneDuSort';
import { agitApresSaPose, ancreDuLanceur, poseDirecte, aireDuSort, dureeDeLaZone, poserLesVortex, poserLImpact, ctxDuLancer, resteDuBatiment } from './lancer';
import { isStructure } from '../../engine/structures';
import type { ToucheAppliquee } from './lancer';
import { sourceDuLancer } from './critique';
import { placeZoneFromOp } from './coup';

/** Ouvre le tour d'Empoigné de `actor` face à `foe` : le choix d'ouverture quand briser lui est ouvert (`voieDEmpoignade`,
 *  qui garde sa distance selon `gardeSaDistance`, hors de la prise d'un Tentacule), sinon l'étape du Test. LDB 14 l.161 ;
 *  LDB 85 l.405 ; CRB 036 l.225 */
export function startGrapple(get: Get, set: SetFn, passe: LaissezPasser, actor: Combatant, foe: Combatant, membre?: string): void {
  const { battle, catalogue: cat } = get();
  const sorts = sortsDisponibles(actor, cat).flatMap((id) => {
    const data = resolveSpell(id, cat);
    return data && !refusDIncanter(get(), actor, data, undefined) ? [{ data }] : [];
  });
  const voie = voieDEmpoignade(actor, foe, !!refusActionDepensee(battle!), !membre && gardeSaDistance(actor, sorts, banRangedActive(battle), cat), cat);
  const step = voie ? ouvertureDEmpoignade(get, passe, actor, foe, membre, voie) : etapeDEmpoignade(get, passe, actor, foe, membre);
  if (!step) return;
  if (voie) openSequence(get, set, { title: tr('fenetre.empoignade'), purpose: 'test', steps: [step] });
  else ouvrirLEtape(get, set, step, tr('fenetre.empoignade'));
}

// (Le sommeil de groupe vit dans noyau/restFlow — `sleepParty`, source unique de la nuit.)

/** Les Cibles que les options de Surincantation de `spell` lui donnent. LRCC 23 l.191 */
const ciblesDesOptions = (spell: Pick<SpellData, 'surincantation'>) => (spell.surincantation ?? []).flatMap((g) => (g.options ?? []).flatMap((o) => o.sort?.target ?? []));

/** Les filtres de ces Cibles, sans celles qui n'en ont pas. */
const filtresDesOptions = (spell: Pick<SpellData, 'surincantation'>): Condition[] => ciblesDesOptions(spell).flatMap((c) => filtreDeCiblesDuSort(c) ?? []);

/** Le refus de viser `cible` d'un Sort dont la Cible est une bête du lanceur, un navire, un décor ou des cibles à filtre (`SpellTarget`), que
 *  la Cible d'une de ses options admet aussi ; aucun autre Sort ne la refuse. VDM 02 l.336 ; MDG 10 l.262 ; Lustria 53 l.151 ; VDM 10 l.413-415 */
export function refusDeLaCibleNommee(s: Jeu & Partial<CatalogueDeLaPartie>, lanceur: Combatant, spell: Pick<SpellData, 'id' | 'target' | 'effects' | 'surincantation'>, cible: Combatant): RaisonDuRefus | null {
  const { target } = spell;
  if (target?.kind === 'bete') {
    return autresDuLien(s, lanceur, (p) => p.uid === cible.id).some((b) => !!b.traits?.some((t) => target.traits.some((id) => id === t.id)))
      ? null : { motif: 'cibleHorsDesBetes', sort: { id: spell.id } };
  }
  if (target?.kind !== 'navire' && target?.kind !== 'decor' && !(target?.kind === 'count' && target.affects)) return null;
  if (target.kind === 'navire' && !s.battle && opsDuSortAuNavire(spell.effects).length) return refusDuNavireVise(s);
  const cat = catalogueDu(s);
  if (target.kind === 'decor') {
    if (target.quoi.includes('flamme') && porteUneFlamme(cible, cat)) return null;
    const objet = target.quoi.includes('objet'), porte = target.quoi.includes('porte');
    const decor = objet ? decorDeLaScene(s.scene, cible.id) : undefined;
    if ((decor && (!target.vegetal || entreeDe('props', decor.decor?.id, cat)?.vegetal)) || (porte && s.scene && fermetureDe(s.scene, cible.id, cat))) return null;
    if (!target.quoi.includes('structure') && !target.quoi.includes('batiment')) return { motif: objet ? 'sansObjetVise' : 'sansPorteVisee', sort: { id: spell.id } };
  }
  const ctx = combatConditionCtx(cible, { caster: lanceur, now: s.gameTime, catalogue: cat }, faitsDuLieu(() => ({ ...s, catalogue: cat })));
  if (target.kind === 'count') {
    return !target.affects || [filtreDeCiblesDuSort(target), ...ciblesDesOptions(spell).map((c) => filtreDeCiblesDuSort(c))].some((f) => !f || evalCondition(f, ctx, cat)) ? null : { motif: 'conditionDeLancement', sort: { id: spell.id }, condition: target.affects };
  }
  // HEPG 46 l.191
  if (target.kind === 'navire' && filtresDesOptions(spell).some((f) => evalCondition(f, ctx, cat))) return null;
  const nature: Condition = target.kind === 'decor' ? { kind: 'ouvrage', who: 'target', sortes: ['structure'] } : { kind: 'navire', who: 'target' };
  const fermee = [nature, ...(target.kind === 'navire' && target.affects ? [target.affects] : [])].find((c) => !evalCondition(c, ctx, cat));
  return fermee ? { motif: 'conditionDeLancement', sort: { id: spell.id }, condition: fermee } : null;
}

/** Le refus de lancer `spell` de `caster` sur `cible`, ou sur la case où `cible` se tient quand il vise un point : sa Condition de
 *  lancement fermée, ou son usage unique déjà dépensé sur elle. LDB 43 l.91, l.115 ; LDB 42 l.86 ; EDOC 13 l.370 */
export function refusSelonLaCible(s: JeuAvecCatalogue, caster: Combatant, spell: SortJoue, cible: Combatant): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const { conditionDeLancement: condition, uneFois } = spell;
  if (condition && !evalCondition(condition, combatConditionCtx(cible, { caster, now: s.gameTime, catalogue: cat }, faitsDuLieu(() => s)), cat)) {
    return { motif: 'conditionDeLancement', sort: { id: spell.id }, condition };
  }
  const subis = uneFois && cible.sortsSubis?.[spell.id];
  return subis && (uneFois === 'parCible' || subis.includes(domaineDuLancement(caster, spell, cat) ?? ''))
    ? { motif: 'sortDejaActif', qui: nomDe(cible), sort: { id: spell.id }, uneFois } : null;
}

/** Celui de lancer `spell` de `caster` sur la case `pt` (`refusSelonLaCible`) : sa Condition y lit le lieu. */
export const refusSurLaCase = (s: JeuAvecCatalogue, caster: Combatant, spell: SortJoue, pt: Pt): RaisonDuRefus | null =>
  refusSelonLaCible(s, caster, spell, { ...caster, pos: { ...pt } });

/**
 * Ce qui met la CIBLE hors d'atteinte d'un Sort (portée LDB 47, puis Ligne de Vue LDB 46 l.121 :
 * « vous devez toujours être capable de voir […] votre cible » — binaire, pas de malus de couvert),
 * ou `null`. MESURE UNIQUE : `castSpell` la journalise (héros ET IA) et le CLIC du joueur
 * (`castClickCommit`) la DIT au point du geste. `range` null = portée non chiffrable (« le lanceur »,
 * spécial) → pas de gate. Une option de Surincantation qui étend la Portée admet la cible qu'elle atteint
 * (`porteeAvecSesOptions`).
 */
export function castTargetBlock(get: Get<JeuAvecCatalogue>, caster: Combatant, spell: SpellData, target: Combatant): { reason: 'range' | 'los' | 'cible-invalide'; refus: RaisonDuRefus } | null {
  const s = get();
  const cat = catalogueDu(s);
  const bien = parUnBienDeLaCible(spell, caster, target.id);
  if (!bien && sortSansVoirSaCible(s, caster, target)) return { reason: 'los', refus: { motif: 'sansLigneDeVue', sort: { id: spell.id } } };
  if (ancreDeLaZdE(spell) === 'target'
    && (!s.battle || !target.pos || isOutOfAction(target, cat) || campOf(target) === 'neutre' || !effectivelyHostile(caster, target))) {
    return { reason: 'cible-invalide', refus: { motif: 'projectileSansCible', sort: { id: spell.id } } };
  }
  if (spellIsOffensive(spell, cat) && (tempsSuspendu(target) || campOf(target) !== campOf(caster)) && (inattaquable(target, cat) || !apercoit(caster, target, cat, 'adversaire'))) {
    return { reason: 'cible-invalide', refus: { motif: 'cibleInattaquable', qui: nomDe(target), sort: { id: spell.id } } };
  }
  if (spell.unSeulParCible && sortsActifs([target], [], cat).some((a) => a.spellId === spell.id && a.casterId === caster.id)) {
    return { reason: 'cible-invalide', refus: { motif: 'sortDejaActif', qui: nomDe(caster), sort: { id: spell.id } } };
  }
  if (target.dead && (minutesDuCorpsPerdu(target, s.gameTime) > 0 || (spell.domainId && target.corpsConsacre?.includes(spell.domainId.id)))) {
    return { reason: 'cible-invalide', refus: { motif: 'corpsConsacre', qui: nomDe(target), sort: { id: spell.id } } };
  }
  const refuse = refusSelonLaCible(s, caster, spell, target);
  if (refuse) return { reason: 'cible-invalide', refus: refuse };
  if (caster.id !== target.id && estDisparu(s.battle, target.id)) return { reason: 'los', refus: { motif: 'sansLigneDeVue', sort: { id: spell.id } } };
  const horsDeLaCible = refusDeLaCibleNommee(s, caster, spell, target);
  if (horsDeLaCible) return { reason: 'cible-invalide', refus: horsDeLaCible };
  const detourne = toucheParLIncantation(spell) ? refusDuDetourne(get, caster, target) : null;
  if (detourne) return { reason: 'cible-invalide', refus: detourne };
  if (spell.cibleObjet && !spell.cibleObjet.facultatif && !objetsQueViseLeSort(s, caster, target, spell, undefined).length) return { reason: 'cible-invalide', refus: { motif: 'sansObjetVise', sort: { id: spell.id } } };
  if (!s.battle || !caster.pos || !target.pos || caster.id === target.id) return null;
  const range = porteeAvecSesOptions(caster, { ...spell, ...bien }, echelleDe(s.scene), cat);
  const auContact = spell.range?.kind === 'touch';
  if (motifDeSeparation(s.battle.combatants, caster, target, cat) === 'enPlongee') return { reason: 'los', refus: { motif: 'enPlongee' } };
  if (auContact && !aMemeAltitude(caster, target, cat)) return { reason: 'range', refus: { motif: 'enVol', qui: nomDe(target.altitude ? target : caster) } }; // LDB 85 l.437
  if (range != null && (auContact ? distanceDeContact : distanceDeCombat)(s.scene, caster, target, cat) > range)
    return { reason: 'range', refus: { motif: 'sortHorsDePortee', sort: { id: spell.id }, portee: range, ...echelleDuFait(s.scene) } };
  if (!bien && castTargetSightBlocked(get, caster, target))
    return { reason: 'los', refus: { motif: 'sansLigneDeVue', sort: { id: spell.id } } };
  return null;
}

/** Refus d'un cast (sort introuvable, contrecoup bloquant, hors portée/LdV…) : dit par `refuserGeste` quand le siège
 *  local ou agissant contrôle le lanceur ; le geste refusé d'un lanceur qu'il ne contrôle pas n'est pas dit. */
export function castRefused(get: Get, set: SetFn, actor: Combatant, raison: RaisonDuRefus): void {
  if (controlsCombatant(get(), actor)) refuserGeste(get, set, raison);
}

/** Le contexte du jet naturel d'Incantation `p` de `lanceur` sur `cible` : sa Difficulté, son modificateur et ses lignes
 *  (`castContextMods` et Vents Tourbillonnants), le Soutien du lancement, que son modificateur compte, et ses sources d'Avantage,
 *  la mer, la magie du lieu et ce que `cible` ôte au Test (`MagieDuTest`), et sa résolution en Projectile (`missile`). Une ZdE
 *  non posée n'a ni cible désignée (ni ward individuel ni Résistance) ni Projectile : ses Dégâts se dérivent du même jet à la pose
 *  (`evaluateMissile`). Lu par `lancerLIncantation` et le flux `incantation` (relance, dé saisi, Résilience, +1 DR), et
 *  avant le dé (`jete` faux : les seuls Vents que `lanceur` a perçus, `ventsAnnonces`) par l'aperçu (`previewCast`) et l'estimation de
 *  l'IA (`buildAiInput`).
 *  LDB 43 l.145 ; LDB 48 l.203, l.690 ; LDB 40 l.40-42 ; LDB 46 l.179-190 ; LDB 47 l.28 ; CRB 024 l.58-63 ; CRB 115 l.174 */
export function jetNaturelDIncantation(
  s: Jeu, p: Pick<PendingCast, 'zone' | 'missile' | 'discreet' | 'vents' | 'rituel'>, lanceur: Combatant, cible: Combatant, spell: SpellLike, cat: Catalogue, jete = true,
): { difficulty: Difficulty; extraMod: number; mods: ModLine[]; sea: ReturnType<typeof seaMagicContext>; env: MagieDuTest; missile: boolean; soutien?: SupportDetail; sources: readonly LigneDeSource[] } {
  const sansCible = zoneNonPosee(p);
  const ctx = castContextMods(s, lanceur, cible, spell, { skipWard: sansCible, rituel: p.rituel }, cat);
  const vents = ventsAnnonces(ventsDuLancement(s, p), lanceur, spell, jete);
  const soutien = soutienDeLIncantation(s, lanceur, spell, cat);
  const missile = p.missile && !sansCible;
  const discreet = !!p.discreet && castInfoIsPrayer(spell) && !!regle('priere-conviction', cat);
  const resistance = sansCible ? [] : lignesDeResistance([cible], spell, cat);
  return {
    difficulty: discreetPrayerDifficulty(castInfo(spell).difficulte ?? DIFFICULTE_PAR_DEFAUT, discreet && !missile), sea: seaMagicContext(s, lanceur), env: { ...magieDuLieu(s, lanceur), foule: ctx.foule.dr, ...(resistance.length ? { resistance } : {}) }, missile,
    extraMod: ctx.total + (vents?.value ?? 0) + (soutien?.bonus ?? 0), mods: vents ? [...ctx.mods, vents] : ctx.mods,
    ...(soutien ? { soutien } : {}), sources: [...ctx.foule.sources, ...(soutien?.avantage ?? [])],
  };
}

/** Le Test de groupe qu'est l'Incantation de `sort` par `lanceur`, seul jeteur, que soutient qui l'assiste
 *  (`assistantsLibres`) ; `null` quand personne ne l'assiste, qu'il ne sait pas incanter ou que le Sort se lance sans Test. ADE3 71 l.11 ; LDB 46 l.24 ;
 *  LDB 12 l.187-198 */
function groupeDeLIncantation(s: Jeu, lanceur: Combatant, sort: SpellLike, cat: Catalogue): ReturnType<typeof candidatsDuTest> {
  const info = castInfo(sort);
  const test = sujetDIncantation(lanceur, info, cat);
  const assistants = !info.sansTest && knowsCastingSkill(lanceur, info.skill, cat) ? assistantsLibres(s, lanceur, test) : [];
  if (!assistants.length) return null;
  return candidatsDuTest({
    membres: [lanceur], impose: lanceur, soutiens: () => assistants, valeurEtrangere: castingValue(lanceur, info, cat),
  }, test, { difficulty: info.difficulte ?? DIFFICULTE_PAR_DEFAUT }, cat);
}

/** Le Soutien de l'Incantation de `sort` par `lanceur` : celui du lancement en attente, sinon celui qui lui serait proposé
 *  (`groupeDeLIncantation`). ADE3 71 l.11 */
function soutienDeLIncantation(s: Jeu, lanceur: Combatant, sort: SpellLike, cat: Catalogue): SupportDetail | undefined {
  const pc = s.pendingCast;
  return pc?.casterId === lanceur.id && pc.spellId === sort.id ? pc.soutien : groupeDeLIncantation(s, lanceur, sort, cat)?.propose.support;
}

/** Le Soutien de qui assiste `lanceur` (`assistantsLibres`) à sa Focalisation de `sort`. ADE3 71 l.11 ; VDM 13 l.493 */
export function soutienDeLaFocalisation(s: Jeu, lanceur: Combatant, sort: SpellLike, cat: Catalogue): SupportDetail | undefined {
  const skill = focalisationTestee(lanceur, sort, cat);
  return skill ? soutienDe(lanceur, { skill }, assistantsLibres(s, lanceur, { skill }).map((c) => c.id), cat) : undefined;
}

/** Pose l'issue du Sort en attente qui se lance sans Test, quand sa fenêtre n'a rien à jeter (`FLOWS.incantation.sansJet`) :
 *  celle d'un Projectile en jette la Localisation. ADE II 04 l.459, l.465 */
function lancerSansTest(get: Get, set: SetFn): void {
  const { pendingCast: pc, catalogue } = get();
  const spell = pc && effectiveSpellOf(pc, porteurParId(get(), pc.casterId), catalogue);
  const caster = pc && actorIn(get(), pc.casterId);
  if (spell && caster && !pc.missile && castInfo(spell).sansTest) poserLIncantation(get, set, pc, caster, spell, lancementSansTest());
}

/** Le jet d'Incantation `de` de l'attente `p` de `lanceur` sur `cible`, à son contexte naturel (`jetNaturelDIncantation`) ; celui
 *  qui en refait un se juge contre la cible du jet posé (`cibleDuLancement`). LDB 12 l.40 */
export function jeterLIncantation(s: Jeu, p: PendingCast, lanceur: Combatant, cible: Combatant, spell: SortNomme, de: De, cat: Catalogue): CastResult {
  const { difficulty, extraMod, sources, sea, env, missile } = jetNaturelDIncantation(s, p, lanceur, cible, spell, cat);
  const posee = p.result && p.result.target > 0 ? cibleDe(cibleDuLancement(p.result)) : undefined;
  return missile
    ? resolveMagicMissile(lanceur, cible, spell, de, extraMod, sea, undefined, env, cat, sources, posee)
    : resolveCasting(lanceur, spell, de, difficulty, extraMod, sea, undefined, env, p.rituel?.niMods, cat, sources, posee);
}

/** Test d'Incantation (verbe `lancer` du flux `incantation`, `FLOWS.incantation.onRoll`). */
export function lancerLIncantation(get: Get, set: SetFn, jeter: Jeteur): void {
  const { pendingCast: pc } = get();
  if (!pc) return;
  const caster = actorIn(get(), pc.casterId);
  const target = actorIn(get(), pc.targetId);
  const spell = effectiveSpellOf(pc, caster, get().catalogue); // NI ×2 si lecture au grimoire (LDB 47 l.21)
  if (!caster || !target || !spell) return;
  const incanter = (attente: PendingCast): CastResult => jeterLIncantation(get(), attente, caster, target, spell, jeter, get().catalogue);
  const premier = incanter(pc);
  // Conduit par le moteur, il relance une réussite qui ne lance pas le Sort. TT 11 l.96
  const relance = aiDriven(get(), caster) && !premier.cast && castTestOf(premier, get().catalogue).success && relanceTenueDe(caster, 'incantation', undefined, get().catalogue);
  poserLIncantation(get, set, pc, caster, spell, relance ? relancer(() => incanter({ ...pc, result: premier })) : premier);
}

/** Pose l'issue `res` de l'Incantation en attente `pc`, avec les choix du moteur pour le lanceur qu'il conduit. */
function poserLIncantation(get: Get, set: SetFn, pc: PendingCast, caster: Combatant, spell: SpellData, res: CastResult): void {
  // Lanceur conduit par le moteur : sa Surincantation se planifie (`aiOvercastPlan`). LDB 47 l.13-17 ; LDB 41 l.21-27 ; LDB 42 l.9-13
  // Lanceur CONDUIT PAR LE MOTEUR (IA, cadence auto) : il n'a pas de modale pour trancher son
  // Incantation Critique — sa politique (`defaultCritChoice`) est son CHOIX, et elle s'ÉCRIT ici
  // (LDB 46 l.28-32 : « vous pouvez aussi choisir »). Un lanceur piloté par un humain n'a aucun défaut.
  const critIA = aiDriven(get(), caster) && incantationCritique(res, spell, get().catalogue)
    ? { critChoice: defaultCritChoice(res, sortInfligeDesDegats(spell)) }
    : {};
  const auto = surincantationDuMoteur(get(), pc, caster, spell, res, critIA.critChoice);
  set({ pendingCast: { ...pc, result: res, ...auto, ...critIA } });
}

/** Refus d'incanter `spell`, AVANT toute modale, sinon null — porte UNIQUE de `castSpell` et de
 *  `castZoneSpell` : Sort quand l'Action est due à une Prière (LDB 40 l.74), sort hostile de qui aucune attaque n'est permise (`refusDAttaquer`, CRB 042 l.61), contrecoup bloquant
 *  (« Propos ésotériques », « Vous abusez de ma patience »…, LDB 46/40), Talent de Prière que le lanceur ne possède pas (LDB 10 l.109, l.625), Talent suspendu (CRB 070 l.193), verrou de Péché du
 *  culte lu en DONNÉE (`GodData.sinLocks`, MDG 11 l.148), Sort sans NI chiffré (VDM 02 l.567, l.620, l.718 ; VDM 15 l.407), composant
 *  que son Domaine exige (`composant.requis`, CRB 072 l.9), sauf de qui lit le Sort sur l'objet `supportUid` et d'un PNJ, Sort ou
 *  Prière déjà actif (`refusDuSortActif`) ; et la Condition de lancement que le lanceur et le lieu suffisent à juger
 *  (`cibleLue`), sauf d'un Sort qu'il inscrit. */
export function refusDIncanter(s: JeuAvecCatalogue & Parameters<typeof magieDuLieu>[0], caster: Combatant, spell: SpellData, supportUid?: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const priere = castInfoIsPrayer(spell);
  const imposee = priere ? null : refusPriereImposee(caster);
  if (imposee) return imposee;
  if (estUneRune(spell)) return null;
  const interdite = spellIsOffensive(spell, cat) ? refusDAttaquer(caster, 'all', cat) : null;
  if (interdite) return interdite;
  const blocked = castBlockedBy(caster, priere ? 'priere' : 'langue', cat, spell.id);
  if (blocked) return { motif: priere ? 'priereBloquee' : 'incantationBloquee', qui: nomDe(caster), par: dataLabel(blocked) };
  const vent = ventExige(spell, magieDuLieu(s, caster), caster, cat);
  if (vent) return { motif: 'ventAbsent', qui: nomDe(caster), sort: { id: spell.id }, domaine: { id: vent } };
  const suspension = suspensionDe(caster, { category: 'spells', id: spell.id }); // HEPG 42 l.79
  if (suspension) return { motif: priere ? 'priereBloquee' : 'incantationBloquee', qui: nomDe(caster), par: dataLabel(suspension.label) };
  if (!s.battle && spell.target?.kind !== 'navire' && opsDuSortAuNavire(spell.effects).length && !navireVise(s)) return { motif: 'sansNavire' };
  if (!priere && spell.cn === null) return { motif: 'rituelNoFormula', sort: { id: spell.id } };
  const talentManquant = prayerTalentMissing(caster, spell, cat);
  if (talentManquant) return { motif: 'talentDePriereManquant', qui: nomDe(caster), talent: talentManquant };
  const suspendu = talentSuspenduDuSort(caster, spell, cat);
  if (suspendu) return { motif: 'talentSuspendu', qui: nomDe(caster), talent: { id: suspendu } };
  const sinLock = prayerSinLock(caster, spell, cat);
  if (!priere && supportUid === undefined && estUnHeros(caster) && !composantLie(caster, spell.id) && !(caster.focus?.spell === spell.id && caster.focus.composant)
    && entreeDe('domains', domaineDuLancement(caster, spell, cat), cat)?.composant?.requis) return { motif: 'composantRequis', qui: nomDe(caster), sort: { id: spell.id } };
  if (sinLock) return { motif: 'talentRetireParLePeche', qui: nomDe(caster), talent: sinLock.family, culte: { id: sinLock.cult }, peche: caster.sinPoints ?? 0, seuil: sinLock.threshold };
  const actif = refusDuSortActif(s, caster, spell);
  if (actif || caster.items?.some((i) => i.uid === supportUid && i.ebauche)) return actif;
  const surSoi = spell.range?.kind === 'self' || spell.target?.kind === 'self';
  return spell.conditionDeLancement && (surSoi || !cibleLue(spell.conditionDeLancement)) ? refusSelonLaCible(s, caster, spell, caster) : null;
}

/** Refus de relancer `spell`, actif (`isSpellActive`), à son lanceur : la Prière aux deux cœurs, le Sort au cœur 4e. Un Sort Instantané
 *  a pris fin ; celui qui en permet plusieurs (`plusieursExemplaires`) reste ouvert, jusqu'au nombre d'effets actifs qu'il dit, l'enduit d'une arme excepté.
 *  LDB 46 l.119 ; LDB 40 l.17 ; CRB 065 l.17 ; LRCC 23 l.361 */
function refusDuSortActif(s: JeuAvecCatalogue, caster: Combatant, spell: SpellData): RaisonDuRefus | null {
  const { plusieursExemplaires } = spell;
  if (plusieursExemplaires === true || spell.duration?.kind === 'instant') return null;
  if (plusieursExemplaires) {
    const actifs = (caster.activeEffects ?? []).filter((e) => !e.enchantRef && isFromSpell(e, spell.id, caster.id)).length;
    return actifs < valeurSansTirage(plusieursExemplaires, caster, catalogueDu(s)) ? null : { motif: 'sortDejaActif', qui: nomDe(caster), sort: { id: spell.id } };
  }
  if (!castInfoIsPrayer(spell) && coeurDeLaPartie(catalogueDu(s)) === '5e') return null;
  return isSpellActive(spell.id, caster.id, porteursDeSorts(s), zonesEnJeu(s), catalogueDu(s)) ? { motif: 'sortDejaActif', qui: nomDe(caster), sort: { id: spell.id } } : null;
}

/** Les objets posés à portée de main de `c` (`aPorteeDe`). DPG 34 l.441 */
const posesAPortee = (s: Pick<Jeu, 'scene' | 'objetsAuSol'> & Partial<CatalogueDeLaPartie>, c: Combatant): ObjetPose[] =>
  (c.pos ? objetsPoses(s.scene, s.objetsAuSol, catalogueDu(s)).filter(({ pos }) => aPorteeDe(s.scene, { ...c.pos!, altitude: c.altitude }, { pos, z: pos.z }, catalogueDu(s))) : []);

/** Les runes que `c` sait frapper sur les objets posés à portée de main (`runesAFrapper`). DPG 34 l.441-443 */
export const runesAPortee = (s: Pick<Jeu, 'scene' | 'objetsAuSol'> & Partial<CatalogueDeLaPartie>, c: Combatant): (ParcheminPorte & Pick<ObjetPose, 'pos'>)[] =>
  posesAPortee(s, c).flatMap(({ objet, pos }) => runesAFrapper(c, objet, catalogueDu(s)).map((sort) => ({ item: objet, sort, pos })));

/** L'objet `uid` où `lanceur` lit `spell`, ou ce qui l'en empêche : l'objet posé où il frappe une rune (`frappeDe`,
 *  DPG 34 l.441-443), un parchemin (`lectureDe`, ADE II 04 l.420), ou l'écrit à achever où il l'inscrit (VDM 12 l.75-79). */
export function supportDuSort(s: JeuAvecCatalogue & Pick<Jeu, 'campaignNarratif' | 'gameTime' | 'scene' | 'objetsAuSol'>, lanceur: Combatant, spell: SpellData, uid: string): { support: SupportDuSort } | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const pose = estUneRune(spell) ? posesAPortee(s, lanceur).find((p) => p.objet.uid === uid) : undefined;
  if (pose) {
    const frappe = frappeDe(lanceur, pose.objet, pose.pos, spell.id, cat);
    return 'refus' in frappe ? frappe : { support: frappe.lecture };
  }
  const item = lanceur.items?.find((i) => i.uid === uid && !i.destroyed);
  if (!item) return { refus: { motif: 'supportSansCeSort', qui: nomDe(lanceur), sort: { id: spell.id } } };
  if (item.ebauche && item.spec === spell.id) {
    const refus = refusDInventaire(s) ?? refusDeLier(lanceur, spell.id, cat);
    return refus ? { refus } : { support: { uid, grimoire: canCastFromGrimoire(lanceur, spell, cat), inscription: true } };
  }
  const tient = (condition: Condition): boolean => sousSaMagie(condition, lanceur, item, circonstancesDuGroupe(s), cat);
  const lue = lectureDe(lanceur, item, spell.id, s.gameTime, tient, objetDuNarratif(s.campaignNarratif, cat), cat);
  return 'refus' in lue ? lue : { support: lue.lecture };
}

/** Le refus de lire `spell` sur l'objet `uid` (`supportDuSort`), ou sans objet au grimoire (`refusDeLireAuGrimoire`) ;
 *  `null` s'il se lance. */
export function refusDuSupport(s: JeuAvecCatalogue, lanceur: Combatant, spell: SpellData, uid: string | undefined): RaisonDuRefus | null {
  if (uid === undefined && estUneRune(spell)) return { motif: 'supportSansCeSort', qui: nomDe(lanceur), sort: { id: spell.id } };
  if (uid === undefined) return refusDeLireAuGrimoire(lanceur, spell, !!s.battle, catalogueDu(s));
  const lu = supportDuSort(s, lanceur, spell, uid);
  return 'refus' in lu ? lu.refus : null;
}

/** L'objet où `lanceur` lit `spell`, tel que le pose un lancement que `refusDuSupport` a admis : l'objet `uid`, ou le
 *  grimoire d'un Sort qu'il n'a pas mémorisé (LDB 47 l.21). */
export function poseDuSupport(s: JeuAvecCatalogue, lanceur: Combatant, spell: SpellData, uid: string | undefined): Pick<PendingCast, 'support'> {
  if (uid === undefined) {
    const grimoire = canCastFromGrimoire(lanceur, spell, catalogueDu(s)) ? carriedGrimoire(lanceur, spell.id) : undefined;
    return grimoire ? { support: { uid: grimoire.uid, grimoire: true } } : {};
  }
  const lu = supportDuSort(s, lanceur, spell, uid);
  return 'support' in lu ? lu : {};
}

/** Le sort élu de l'action d'incantation de `active` (`selectedSpellId`, `selectedSupportUid`), tel que son lancement le joue. */
export function sortElu(s: JeuAvecCatalogue, active: Combatant): SortJoue | undefined {
  const cat = catalogueDu(s);
  const spell = s.battle?.selectedSpellId ? entreeDe('spells', s.battle.selectedSpellId, cat) : undefined;
  return spell && sortAuSupport(s, active, spell, s.battle?.selectedSupportUid);
}

/** Refus de lancer `spell` de `lanceur` sur `cible` : `refusDIncanter`, puis l'objet où il le lit (`refusDuSupport`), puis la cible hors d'atteinte (`castTargetBlock`) — ou `null`. Verdict UNIQUE de `castSpell` et de l'incantation hors combat (`refusDIncantation`, `combatSlice.ts`). */
export function refusDuLancer(s: JeuAvecCatalogue, lanceur: Combatant, cible: Combatant, spell: SpellData, supportUid?: string): RaisonDuRefus | null {
  return refusDIncanter(s, lanceur, spell, supportUid)
    ?? refusDuSupport(s, lanceur, spell, supportUid)
    ?? castTargetBlock(() => s, lanceur, sortAuSupport(s, lanceur, spell, supportUid), cible)?.refus
    ?? null;
}

/** Ce que `caster` attend du Sort `spell` qui touche après sa pose (`meilleurePose`) ; `undefined` hors grille. */
export function poseAttendue(s: JeuAvecCatalogue, caster: Combatant, spell: SpellData): ReturnType<typeof meilleurePose> | undefined {
  const cat = catalogueDu(s);
  const echelle = echelleDe(s.scene);
  const forme = formeDeLaZdE(spell, caster, SANS_PALIER, echelle, cat);
  if (!s.battle || !caster.pos || forme?.kind !== 'disque') return undefined;
  return meilleurePose({ ...caster, pos: caster.pos }, spell, forme.rayon, s.battle.combatants.filter((c) => !isOutOfAction(c, cat)),
    (c) => aPorteeEnVue(s.scene, caster, c, spell, 0, spellSightOf(() => s), cat), s.scene, { landProb: 1, refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue: cat, lieu: faitsDuLieu(() => s) }, cat);
}

/** L'option du choix de lancement (`choixDuLancement`) retenue à l'ouverture de l'incantation : la première admise, parmi celles
 *  que son dieu ne réprouve pas tant qu'il en reste (LDB 40 l.25-31), la meilleure
 *  pour un lanceur que le moteur conduit (`meilleureOption`, `meilleurePose`). VDM 09 l.311 ; VDM 07 l.465 */
export function optionDeDepart(s: JeuAvecCatalogue, caster: Combatant, target: Combatant, spell: SpellData): Pick<PendingCast, 'effetAuChoix'> {
  const choix = choixDuLancement(spell.effects), lieu = faitsDuLieu(() => s);
  if (!choix) return {};
  const cat = catalogueDu(s);
  const ouvertes = optionsAdmises(choix.noeud.options, caster, target, cat, lieu);
  const permises = ouvertes.filter((o) => !faitsDuSort(caster, [target], { ...spell, effects: choix.sous(o.flow) as typeof spell.effects }, cat, 'aChoisir').some((f) => reprouve(caster, f, cat)));
  const admises = permises.length ? permises : ouvertes;
  const pose = aiDriven(s, caster) && toucheApresSaPose(choix.noeud) ? poseAttendue(s, caster, spell)?.option : undefined;
  if (pose !== undefined) return { effetAuChoix: pose };
  const retenue = aiDriven(s, caster) ? meilleureOption(caster, admises, (o) => o.flow, [target], { refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue: catalogueDu(s), lieu }) : admises[0];
  return { effetAuChoix: retenue.id };
}

/** Le Domaine que le moteur retient pour le lanceur qu'il conduit : celui du lancement, sinon le premier possible auquel
 *  `cible` n'est pas immunisée ; rien pour un lanceur joué, qui le règle (`domaine`). HEPG 35 l.29 ; VDM 13 l.24 */
function domaineDeLIA(s: JeuAvecCatalogue, lanceur: Combatant, cible: Combatant, spell: SpellData): Pick<PendingCast, 'domaine'> {
  const cat = catalogueDu(s);
  if (!s.battle || !aiDriven(s, lanceur)) return {};
  const domaine = [domaineDuLancement(lanceur, spell, cat), ...domainesDuLancement(lanceur, spell, cat)].find((d) => d !== undefined && !immuniseAuSort(cible.traits, { family: spell.family, domaine: d }, cat));
  return domaine ? { domaine } : {};
}

/** Le Sort `spell` tel que `lanceur` le joue sur l'objet `uid` (`effectiveSpellOf`). */
export const sortAuSupport = (s: JeuAvecCatalogue, lanceur: Combatant, spell: SpellData, uid: string | undefined): SortJoue =>
  effectiveSpellOf({ spellId: spell.id, ...poseDuSupport(s, lanceur, spell, uid) }, lanceur, catalogueDu(s)) ?? spell;

/** La porte d'infraction retient-elle `caster`, avant tout dé et tout coût, de lancer de l'objet `supportUid` le sort `spell` sur ceux que `vises` lui
 *  trouve ? `geste`, que rejoue le joueur averti ; `null` quand nul joueur ne choisit ce lancement. LDB 40 l.25-31 ; LDB 41 l.76 */
function lancementRetenu(get: Get, set: SetFn, caster: Combatant, spell: SpellData, supportUid: string | undefined, geste: GesteRetenu | null, vises: (sort: SortJoue) => readonly Combatant[]): boolean {
  const { catalogue: cat } = get();
  const sort = sortARegler({ spellId: spell.id, ...poseDuSupport(get(), caster, spell, supportUid) }, cat) ?? spell;
  const faits = faitsDuSort(caster, vises(sort), sort, cat, 'aChoisir');
  return !(geste ? franchirLaPorte(get, set, caster, faits, geste) : franchirLaConscience(get, set, caster, faits));
}

/** Ouvre la modale d'incantation (jet différé, façon attaque) : pose `pendingCast` sans lancer, la porte franchie (`lancementRetenu`). */
export function castSpell(
  get: Get,
  set: SetFn,
  caster: Combatant,
  target: Combatant,
  spellId: string,
  geste: GesteRetenu | null,
  supportUid?: string,
  rituel?: RituelEnCours,
  libre?: true,
  gardeFranchie = false,
) {
  const spell = resolveSpell(spellId, get().catalogue);
  if (!spell) {
    castRefused(get, set, caster, { motif: 'sortAbsent', id: spellId });
    return;
  }
  const refus = refusDuLancer(get(), caster, target, spell, supportUid);
  if (refus) {
    castRefused(get, set, caster, refus);
    return;
  }
  if (lancementRetenu(get, set, caster, spell, supportUid, geste, (sort) => visesDuClic(get(), caster, sort, target))) return;
  const garde = gardeFranchie || !get().battle || !spellIsOffensive(spell, get().catalogue) ? undefined : etapeDeProtection(get, caster, target, { sortRetenu: { spellId, ...(supportUid ? { supportUid } : {}), ...(libre ? { libre } : {}) } });
  if (garde) return void ouvrirLEtape(get, set, garde, tr('fenetre.protection'));
  const domaineDuMoteur = domaineDeLIA(get(), caster, target, spell);
  const support = poseDuSupport(get(), caster, spell, supportUid);
  const option = optionDeDepart(get(), caster, target, sortARegler({ spellId: spell.id, ...support, ...domaineDuMoteur }, get().catalogue) ?? spell);
  set({
    pendingCast: {
      casterId: caster.id, targetId: target.id, spellId: spell.id, missile: toucheParLIncantation(sortAuSupport(get(), caster, spell, supportUid)),
      result: null, ...domaineDuMoteur, ...option, ...support, ...formeParDefaut(caster, spellEffectOps(spell.effects), get().catalogue), ...(rituel ? { rituel } : {}), ...(libre ? { libre } : {}),
    },
  });
  lancerSansTest(get, set);
  openCastCascade(get, set, caster); // « Une situation = une modale » : hôte la situation d'incantation dans la cascade
  // Lanceur PILOTÉ PAR L'IA : le MOTEUR roule l'incantation (plus de « Lancer » joueur — on ne lance pas
  // le dé d'un combattant automate) ; son « Valider » cède ensuite la main au Contre-sort comme pour tout lanceur.
  // Lanceur dont l'étape est tenue (ennemi `groupOwner`, héros en Auto-combat) : sans fenêtre, la modale
  // pré-roulée sert de RÉVÉLATION (résultat + « Appliquer », sans « Lancer ») ; non tenue, `jouerLHoteDOffice` (#3892).
  if (aiDriven(get(), caster) && get().battle) get().jetLancer('incantation');
}

/**
 * Le Sort FIGÉ de `pc` est-il encore dissipable ? GARDE UNIQUE du Contre-sort (`LDB 46 l.156`), lue
 * par l'aiguilleur ET par le jet inline — plus deux gardes divergentes.
 *  - `isDispellableSpell` : `LDB 46 l.156` (« Si un Sort vous cible ») ;
 *  - effet d'Incantation Critique EFFECTIVEMENT CHOISI (`pc.critChoice` ÉCRIT — aucun défaut lu ici,
 *    `LDB 46 l.28` : sans choix, l'effet retenu est le lancer sur les Imparfaites Mineures, pas un des
 *    trois) = Force inéluctable → indissipable, sur un DR suffisant (`LDB 46 l.32`, `pc.result.cast`) ou au
 *    choix seul (`VDM 02 l.56` ; `CRB 070 l.17`).
 *    « Puissance totale » (`LDB 46 l.31`, `VDM 02 l.55`) reste dissipable, et l'ABOUTISSEMENT du Sort
 *    n'est PAS une condition : `l.156` fait de l'incantation l'objet du Test opposé et rend sa
 *    réussite POSTÉRIEURE.
 */
export function isDispellableCast(pc: PendingCast, spell: SpellLike, cat: Catalogue): boolean {
  // Un refus d'incanter n'a pas de Test d'Incantation à opposer. LDB 46 l.156
  if (!pc.result || pc.result.dispelled || (pc.result.target <= 0 && !pc.result.sansTest)) return false;
  if (!isDispellableSpell(spell)) return false;
  const ineluctable = pc.critChoice === 'ineluctable'
    && (!politiqueDIncantation('forceIneluctableExigeLeNi', cat) || pc.result.cast);
  return !ineluctable;
}

/** Ce que la valeur du Contre-sort de `c` fond hors du Test (`castingValue`) : ses contrecoups à Langue (Magick) et son
 *  Avantage. LDB 46 l.125 */
const lignesDuContreSort = (cat: Catalogue, voie: VoieDeDissipation) => (c: Combatant): ModLine[] =>
  [voie(c).skill ? castPenaltyLine(c, 'langue', undefined, cat) : null, advantageModLine(c, cat)].filter((l): l is ModLine => l !== null);

/** Ce que le Sort contré ajoute à la ligne des jeteurs : son Domaine et leurs lignes au DR. */
export type LigneDuContreSort = Pick<LigneDuGroupe, 'domaine' | 'surLeDR'>;

/** Ce que chaque contre-lanceur teste (`voieDuContreSort`, ou `RESISTANCE_A_LA_MAGIE` seule). */
export type VoieDeDissipation = (c: Combatant) => SujetContextualise;

/** Le contre-lanceur qui contre seul parmi `membres`, qu'aucun siège ne tient : le proposé de la porte du Test de groupe.
 *  LDB 12 l.189 */
export function contreLanceurDOffice(membres: readonly Combatant[], cat: Catalogue): Combatant | undefined {
  const voie: VoieDeDissipation = (c) => voieDuContreSort(c, cat);
  const lignes = lignesDuContreSort(cat, voie);
  return testeurDOffice({
    membres,
    extraMod: (c) => lignes(c).reduce((n, l) => n + l.value, 0),
    tenter: (c) => peutDissiper(c, cat),
  }, voie, 'sansSiege', cat)?.actor;
}

/** La chance que `contreur`, contre seul, laisse aboutir une incantation réussie de `spell` (`CastTestModsContext.passeLeContreSort`),
 *  `chances` gardant celles de ses Tests pour la décision. LDB 46 l.156 ; CRB 070 l.149 */
export function passeLeContreSortDe(s: JeuAvecCatalogue, contreur: Combatant, spell: SpellData, env: MagieDuTest, chances: Map<string, number>): (incante: CastResult) => number {
  const cat = catalogueDu(s);
  const jet = contreSortUni([contreur], [contreur.id], cat, [], { surLeDR: (c) => lignesDuTestDeMagie(c, 'dissipation', 'toujours', { env, dissipe: spell }, cat) });
  if ('refus' in jet) return () => 1;
  const teste = garanti(jet.teste, contreur.id, 'ce que teste le Contre-sort');
  const drNet = politiqueDIncantation('drApresContreSort', cat) !== 'incantation';
  const parDR = new Map<number, number>();
  return (incante) => {
    const connue = parDR.get(incante.sl);
    if (connue !== undefined) return connue;
    const fige = castTestOf(incante, cat);
    const egalitePerdue = counterspellOutcomeFrom(contreur, fige, fige, cat, teste).dispelled;
    const ni = drNet ? incante.niRequired ?? 0 : 0;
    const drQuiContre = Math.max(0, ni > 0 ? incante.sl - ni + 1 : incante.sl + (egalitePerdue ? 0 : 1));
    const cle = `${contreur.id}|${sommeDesModificateursDR(jet.modsDR ?? [])}|${drQuiContre}`;
    const contre = chances.get(cle) ?? chancesDuJet(s, { porteur: contreur.id, teste, contexte: 'dissipation' }, cibleDe(jet), drQuiContre);
    chances.set(cle, contre);
    parDR.set(incante.sl, 1 - contre);
    return 1 - contre;
  };
}

/** Le jet du Contre-sort uni que composent les `participants` parmi `membres` et `aides`, qui ne jettent pas
 *  (`composerLeJet`), ou son refus : aidants du même Domaine non hostiles (`soutenuPartners`) ou qui assistent le jeteur
 *  (`assiste`), sans l'adjacence de LDB 12 l.196, arbitrage [entériné 2026-08-04] #1042 ;
 *  un membre que ses statuts empêchent de se défendre par sa `voie` (`cannotDefend`) ne le jette pas ; une Résistance à la
 *  Magie n'a pas de Domaine et ne s'unit à aucune. `surLeDR` : les lignes au DR de chaque jeteur ; aucune n'entre dans un
 *  refus. LDB 12 l.187-198 ; LDB 46 l.162 ; LDB 16 l.125 ; ADE3 71 l.11 */
export function contreSortUni(
  membres: readonly Combatant[], participants: readonly string[], cat: Catalogue, aides: readonly Combatant[] = [], ligne: LigneDuContreSort = {},
  voie: VoieDeDissipation = (c) => voieDuContreSort(c, cat),
): JetDuGroupe | { refus: RaisonDuRefus } {
  const tous = [...membres, ...aides];
  const porte = candidatsDuTest({
    membres,
    soutiens: () => tous,
    eligible: (aidant, jeteur, sujet) => assiste(jeteur, aidant, sujet) || (!!voie(aidant).skill && !!voie(jeteur).skill && soutenuPartners(jeteur, [aidant], cat).length > 0),
    tenter: (c) => peutDissiper(c, cat) && !cannotDefend(c, cat, voie(c).skill),
    dansLaValeur: lignesDuContreSort(cat, voie),
  }, voie, { difficulty: DIFFICULTE_DU_CONTRE_SORT, contexte: 'dissipation', ...ligne }, cat);
  if (!porte) return { refus: { motif: 'sansJeteur' } };
  return composerLeJet(porte.candidats, participants, (id) => tous.find((c) => c.id === id));
}

/** Ceux d'`aides` que le jet des `participants` admet, chacun après les précédents (`composerLeJet`). LDB 12 l.198 */
export const aidesAdmises = (participants: readonly string[], aides: readonly string[], composer: (ids: readonly string[]) => JetDuGroupe | { refus: RaisonDuRefus }): string[] =>
  aides.reduce<string[]>((admis, id) => ('refus' in composer([...participants, ...admis, id]) ? admis : [...admis, id]), []);

/** Ceux dont l'aura assiste `meneur` sur `sujet` (`assiste`) et qui ont encore, en combat, une Action à donner.
 *  ADE3 71 l.11 ; LDB 13 l.23 */
export const assistantsLibres = (s: Jeu, meneur: Combatant, sujet: SujetDuJet): Combatant[] =>
  soutiensPossibles(s, meneur, sujet, []).filter((c) => assiste(meneur, c, sujet) && (!s.battle || aUneActionADonner(s.battle, c)));

/** Combattants des candidats au Contre-sort `candidats` (ids → acteurs vivants de l'état). PUR. */
export function counterspellActors(s: Jeu, candidats: readonly { id: string }[]): Combatant[] {
  return candidats.map((p) => porteurParId(s, p.id)).filter((c): c is Combatant => !!c);
}

/** Pourquoi le candidat `id` ne peut pas S'UNIR au Test Soutenu, `null` s'il le peut : aucun autre des `candidats` ne
 *  partage son Domaine sans lui être hostile (`soutenuPartners`, LDB 46 l.162), ou les candidats déjà unis et lui ne
 *  composent pas le jet (`composerLeJet`, LDB 12 l.189, l.195-198). Lu par l'étape de déclaration du Contre-sort
 *  (`pousserLaSuiteDuContreSort`), dont l'option `soutenu` porte ce refus. */
export function refusDeSUnir(s: Jeu & Partial<CatalogueDeLaPartie>, candidats: readonly DeclarationDeContreSort[], id: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const actors = counterspellActors(s, candidats);
  const me = actors.find((c) => c.id === id);
  if (me && !soutenuPartners(me, actors, cat).length) return { motif: 'sansPartenaire' };
  const unis = new Set([...candidats.filter((p) => p.choix === 'soutenu').map((p) => p.id), id]);
  const jet = contreSortUni(actors.filter((c) => unis.has(c.id)), [...unis], cat);
  return 'refus' in jet ? jet.refus : null;
}

/**
 * Bascule l'étape `jet:'incantation'` COURANTE en étape de GROUPE (`groupOwner` → owner de modale '*') dès
 * qu'un participant JOUÉ de la fenêtre d'incantation n'est pas le lanceur : la fenêtre porte alors les
 * jets de PLUSIEURS sièges (opposition de cible, Contre-sort), et l'arbitre `cascade` doit l'ouvrir à
 * tous — chacun n'influence que SA rangée (gating par rangée + `intentAllowedFor` par participant).
 * SOURCE UNIQUE des deux ouvertures multi de la situation de cast. NB : lanceur ENNEMI en combat → l'étape naît
 * déjà `groupOwner` (`openCastCascade`), cet appel est alors inerte.
 *
 * La bascule REMINTE l'étape au lieu de la muter : `hostStep` est le seul mint qui expose `groupOwner`
 * (#1262 B6), et il revérifie au passage que `pendingCast` — la donnée que la fenêtre partagée rend —
 * est toujours posé. Une étape hôte ne porte que sa déclaration : la situation vit dans `pendingCast`,
 * il n'y a donc rien à reprendre de plus que les champs redonnés ici.
 */
export function shareCastStep(get: Get, set: SetFn, playedIds: string[], casterId: string): void {
  const cascade = get().pendingCascade;
  if (!cascade) return;
  const cur = cascade.participants[cascade.cursor];
  if (cur?.jet !== 'incantation' || cur.groupOwner) return;
  if (!playedIds.some((id) => id !== casterId)) return;
  const step = hostStep(get, {
    id: cur.id, kind: cur.kind, actorId: cur.actorId ?? casterId, jet: 'incantation', groupOwner: true,
    ...(cur.label ? { label: cur.label } : {}),
    ...(cur.icon ? { icon: cur.icon } : {}),
    ...(cur.stake ? { stake: cur.stake } : {}),
    ...(cur.meta ? { meta: cur.meta } : {}),
  });
  if (!step) return;
  poserLaCourante(get, set, step);
}

/** Ouvre le multijet d'OPPOSITION d'un Sort `spec.opposed` (Fauche-démon → FM, Parole de Tzeentch →
 *  Int) : chaque cible (vivante, qui peut lancer ce Test : `peutLancerLeTest`, LDB 12 l.160) dont la garde
 *  `opposed.garde` est vraie oppose son Test à l'incantation FIGÉE, DANS
 *  la modale de cast ; les autres subissent le Sort sans s'opposer (#6035).
 *  Cible dont un siège tient le jet (`jetSurfaced`) = rangée INTERACTIVE ; toute autre = rangée TÉMOIN
 *  (jet auto-roulé ici). MÊME table de vérité que le gate d'affichage de la rangée
 *  (`influencesLocally`) : une rangée marquée interactive que personne ne peut jouer ne
 *  serait NI cliquable NI auto-roulée, et `jetValider('opposition')` refuserait d'avancer. Renvoie false (→ le
 *  Sort s'applique normalement) si le Sort n'oppose pas ou s'il n'y a aucune cible. GARDE `pendingCast`. */
export function openCastOpposition(get: Get, set: SetFn, pc: PendingCast, targets: Combatant[]): boolean {
  const caster = actorIn(get(), pc.casterId);
  const spell = effectiveSpellOf(pc, caster, get().catalogue);
  const opposed = spell?.opposed;
  if (!spell || !opposed) return false;
  const test = testDOppositionDeSort(spell.id, opposed);
  const participants = targets
    .filter((t) => !isOutOfAction(t, get().catalogue) && peutLancerLeTest(t, test))
    .filter((t) => !opposed.garde || evalCondition(opposed.garde, combatConditionCtx(t, { caster, now: get().gameTime }, faitsDuLieu(get))))
    .map((t) => ({ id: t.id, interactive: jetSurfaced(get(), t), ligne: rollLine({ actor: t, test: { ...test, menace: 'magie', adversaire: actorIn(get(), pc.casterId) }, difficulty: 'intermediaire' }, get().catalogue), result: null }));
  if (!participants.length) return false;
  // `menace: 'magie'` : le Test opposé « résiste au Sort » → Résistance (Menace : Magie) offerte (LDB 10).
  set({ pendingCastOpposition: { participants, test, menace: 'magie' } });
  // Une rangée d'opposition INTERACTIVE tenue par un autre acteur joué que le lanceur → l'étape `cast`
  // devient de GROUPE (calque `disengage`/`forceDoor`) : sans cela l'owner de l'étape reste le lanceur,
  // la cible ne voit JAMAIS la fenêtre où se tient son Test et le sort s'appliquerait sans opposition.
  shareCastStep(get, set, participants.filter((p) => p.interactive).map((p) => p.id), pc.casterId);
  // Cibles IA (témoin) : jet auto-roulé immédiatement (révélé dans la modale, jamais caché).
  for (const p of participants) if (!p.interactive) get().jetLancer('opposition', p.id);
  return true;
}

/** Le Test que la cible oppose au Sort (`SpellData.opposed`) : la Compétence déclarée, sinon la Caractéristique. */
function testDOppositionDeSort(spellId: string, opposed: NonNullable<SpellData['opposed']>): TestDesigne {
  return opposed.skill ? { skill: structuredClone(opposed.skill) } : { characteristic: garanti(opposed.characteristic, spellId, 'opposition de sort') }; // #2097
}

/** Une option prise tourne-t-elle vers autrui un Sort qui ne vise que son lanceur ? Ses cibles se désignent alors toutes après
 *  le jet. VDM 11 l.467 */
const viseAutrui = (spell: SortJoue): boolean =>
  spell.initiales?.target?.kind === 'self' && spell.target?.kind !== 'self' && spell.target?.kind !== 'area';

/** Les cibles d'une incantation figée, la principale en tête : `pc.targetId` puis les supplémentaires (LDB 47 l.28-31), ou les
 *  seules désignées d'un Sort tourné vers autrui (`viseAutrui`), tenues dans leur capacité par leurs poseurs
 *  (`capaciteDeCibles`) ; hors combat, ceux que couvre sa Zone d'Effet (`couvertsHorsCombat`). SOURCE UNIQUE de l'application, de l'opposition, du Contre-sort et de l'issue montrée. */
export function ciblesDeLIncantation(s: JeuAvecCatalogue, pc: PendingCast, spell: SortJoue): Combatant[] {
  const lanceur = s.battle ? undefined : actorIn(s, pc.casterId);
  const couverts = lanceur && couvertsHorsCombat(s, lanceur, spell, pc.overcast?.zone ?? 0, { sl: pc.result?.sl ?? 0, resistance: pc.result?.resistance }, pc.choixDeCibles);
  if (couverts) return couverts;
  const designees = pc.extraTargetIds ?? [];
  const ids = designees.length && viseAutrui(spell) ? designees : [pc.targetId, ...designees];
  return ids.map((id) => actorIn(s, id)).filter((x): x is Combatant => !!x);
}

/** Étape « Test opposé de la/des cible(s) » d'une incantation figée (`SpellSpec.opposed`) : ouvre le
 *  multijet DANS la modale de cast et renvoie true quand l'application doit être DIFFÉRÉE (GARDE
 *  `pendingCast`). Une ZdE non posée n'y entre pas : sa pose passe d'abord (`jetValider('incantation')`). */
export function openCastOppositionStep(get: Get, set: SetFn): boolean {
  const pc = get().pendingCast;
  if (!pc?.result || !castAfterCrit(pc.result, pc.critChoice) || pc.opposedOutcome || !get().battle) return false;
  // IDEMPOTENT : une fenêtre d'opposition ouverte est CELLE de cette incantation — `pendingCast` suffit
  // comme clé d'identité (producteur UNIQUE `openCastOpposition`, terminal UNIQUE `jetValider('opposition')`,
  // qui écrit `opposedOutcome` sur ce même `pendingCast` et interdit tout second passage par la garde
  // ci-dessus). Sans ceci, tout ré-appel (2ᵉ « Appliquer », intent réseau, beat d'auto-cadence) la
  // RECONSTRUISAIT participants NEUFS : les Tests déjà opposés étaient perdus. Ici : rien n'est touché,
  // et l'application reste DIFFÉRÉE (la fenêtre due est toujours là).
  if (get().pendingCastOpposition) return true;
  if (zoneNonPosee(pc)) return false;
  const caster = actorIn(get(), pc.casterId);
  const spell = effectiveSpellOf(pc, caster, get().catalogue);
  const cibles = spell ? ciblesDeLIncantation(get(), pc, spell) : [];
  if (!caster || !spell || !cibles.length) return false;
  if (!castAfterCrit(sousLaResistance(pc.result, cibles, spell, get().catalogue).res, pc.critChoice)) return false;
  return openCastOpposition(get, set, pc, cibles);
}

/** La portée en cases d'un Sort que son champ Portée ne chiffre pas : celle de son Souffle ; `null` sinon. LDB 47 l.509 ;
 *  CRB 070 l.443 */
export const porteePropreDuSort = (caster: Combatant, spell: SortJoue, echelle: Echelle, cat: Catalogue): number | null =>
  spell.breathAttack?.portee !== undefined ? porteeEnCases(valeurSansTirage(spell.breathAttack.portee, caster, cat), echelle) : null;

/** La portée en cases du Sort tel qu'il se joue, `null` non chiffrée. */
export const porteeDuSort = (caster: Combatant, spell: SortJoue, echelle: Echelle, cat: Catalogue): number | null =>
  porteePropreDuSort(caster, spell, echelle, cat) ?? spellRangeTiles(spell, caster, echelle, cat);

/** Les options de Surincantation ouvertes à `caster` qui changent la Portée de `spell`. LDB 47 l.17 ; CRB 072 l.150 */
export const optionsDePortee = (caster: Combatant, spell: SortJoue, cat: Catalogue): OptionDuLancement[] =>
  optionsDuLancement(caster, spell, cat).filter((g) => g.ouvert).flatMap((g) => g.options).filter((o) => o.sort?.range);

/** La plus grande portée en cases que le Sort ou une de ses options (`optionsDePortee`) atteint ; `null` non chiffrée. */
function porteeAvecSesOptions(caster: Combatant, spell: SortJoue, echelle: Echelle, cat: Catalogue): number | null {
  const portees = [spell, ...optionsDePortee(caster, spell, cat).map((o) => choixDuLanceur(spell, {}, [o]))].map((s) => porteeDuSort(caster, s, echelle, cat));
  return portees.some((p) => p === null) ? null : Math.max(...portees.map(Number));
}

/** Les objets que vise `spell` de `caster` sur `cible` (`objetsDuSort`), et ceux du sol et les décors à sa portée quand le lanceur se
 *  prend pour cible (`cibleObjet.sol`, `cibleObjet.decor`). MyEdO/game#6255 */
export function objetsQueViseLeSort(s: JeuAvecCatalogue, caster: Combatant, cible: Combatant, spell: SortJoue, drs: DrsDuCtx | undefined): ObjetVise[] {
  const cat = catalogueDu(s);
  const surLaCible = objetsDuSort(caster, cible, spell, drs, cat);
  const { scene, objetsAuSol } = s;
  const depuis = caseDuRegard(s, caster);
  if (!spell.cibleObjet?.sol || caster.id !== cible.id || !scene || !depuis) return surLaCible;
  const portee = porteeAvecSesOptions(caster, spell, echelleDe(scene), cat);
  const auSol = scene.entities.filter((e) => objetsAuSol[e.id] && (portee === null ? aPorteeDe(scene, depuis, e, cat) : distanceEntre(echelleDe(scene), depuis, e.pos) <= portee));
  const decors = !spell.cibleObjet.decor ? [] : scene.entities.filter((e) => e.kind === 'prop' && !objetsAuSol[e.id] && aPorteeDe(scene, depuis, e, cat, portee === null ? 0 : portee * sceneMetresPerTile(scene)));
  return [...surLaCible, ...auSol.flatMap((e) => objetsDuSort(caster, porteurDuLot(caster, objetsAuSol[e.id]), spell, drs, cat).map((o): ObjetVise => ({ ...o, lieu: 'auSol' }))),
    ...decors.map((e): ObjetVise => ({ uid: e.id, label: libelleDuDecor(e, cat), lieu: 'decor' }))];
}

/** Ce que `spell` joue des `objets` qu'il admet (`ObjetVise.uid`) : tous sous `cibleObjet.nombre`, sinon le `choisi`, à défaut le premier.
 *  CRB 071 l.444 ; DSLF 018 l.49 */
export const objetEnJeu = (spell: SortJoue, objets: readonly ObjetVise[], choisi?: string): string | readonly string[] | undefined =>
  (spell.cibleObjet?.nombre === 'tous' ? objets.map((o) => o.uid) : (objets.find((o) => o.uid === choisi) ?? objets[0])?.uid);

/** Le Domaine du Sort effectif `spell`, pour la charge de ses appels. */
export const domaineDe = (spell: Pick<SpellData, 'domainId'>): { domaine?: string } => (spell.domainId ? { domaine: spell.domainId.id } : {});

/** Aucun pas de Surincantation : la forme initiale d'une ZdE. */
export const SANS_PALIER = { zone: 0, range: 0 } as const;

/** La forme de la ZdE du lancement `pc`, après ses pas de Surincantation, à l'échelle de la scène (#1507) : dérivée du
 *  lancement, jamais cachée sur lui. LDB 47 l.15 */
export function formeDuLancer(
  s: Pick<Jeu, 'scene'>, pc: Pick<PendingCast, 'overcast'>, spell: Pick<SpellData, 'target' | 'range' | 'family' | 'effects'>, caster: Combatant, cat: Catalogue = catalogueDuProcessus(),
): FormeDeZdE | null {
  return formeDeLaZdE(spell, caster, { zone: pc.overcast?.zone ?? 0, range: pc.overcast?.range ?? 0, option: pc.overcast?.option ?? 0 }, echelleDe(s.scene), cat);
}

/** Ouvre le jet et le gabarit d'une ZdE centrée sur un point ou le lanceur. Les occupants
 *  sont recensés à la pose, après la Surincantation ; la porte (`lancementRetenu`) juge d'abord ceux de la zone ancrée au lanceur. LDB 47 l.15, l.28. */
export function castZoneSpell(get: Get, set: SetFn, caster: Combatant, label: string, geste: GesteRetenu | null, supportUid?: string, libre?: true): boolean {
  const spell = resolveSpell(label, get().catalogue);
  if (!spell || ancreDeLaZdE(spell) === 'target') return false;
  if (!formeDeLaZdE(spell, caster, SANS_PALIER, echelleDe(get().scene), get().catalogue)) return false;
  const refus = refusDIncanter(get(), caster, spell, supportUid) ?? refusDuSupport(get(), caster, spell, supportUid);
  if (refus) {
    castRefused(get, set, caster, refus);
    return true; // c'était bien une zone — l'entrée est consommée (refus signalé)
  }
  if (lancementRetenu(get, set, caster, spell, supportUid, geste, (sort) => visesAutourDuLanceur(get(), caster, sort))) return true;
  const support = poseDuSupport(get(), caster, spell, supportUid);
  set({
    pendingCast: {
      casterId: caster.id, targetId: caster.id, spellId: spell.id, missile: toucheParLIncantation(spell),
      result: null, ...optionDeDepart(get(), caster, caster, sortARegler({ spellId: spell.id, ...support }, get().catalogue) ?? spell), ...support, ...formeParDefaut(caster, spellEffectOps(spell.effects), get().catalogue), ...(libre ? { libre } : {}),
      zone: { center: null },
    },
  });
  lancerSansTest(get, set);
  openCastCascade(get, set, caster); // hôte la situation d'incantation (jet → pose de zone → effets) dans la cascade
  return true;
}

/** L'étape-hôte d'incantation de `caster`, d'id `id` : celle qu'ouvre `openCastCascade` et celle qui reprend le jet
 *  figé derrière le Contre-sort (`jetValider('incantation')`). Lanceur ENNEMI en combat qui n'agit pas en héros (`agitEnHeros`) → `groupOwner:true` (l'arbitre
 *  `cascade` met l'owner à '*' : moment partagé en coop) ; sinon owner dérivé de `actorId` (le lanceur). */
export function hoteDIncantation(get: Get, caster: Combatant, id: string): HostSpec {
  return { id, kind: 'incantation', jet: 'incantation', actorId: caster.id, ...(campOf(caster) === 'hostile' && get().battle && !agitEnHeros(get(), caster) ? { groupOwner: true } : {}) };
}

/** « Une situation = une modale » (pattern wrapper-fold) : OUVRE une cascade `combat` à UNE étape
 *  `jet:'incantation'` (`hoteDIncantation`) qui HÔTE la situation d'incantation (jet → Contre-sort → opposition de cible →
 *  Surincantation/pose de zone → Critique → effets). `pendingCast` reste le porteur de données ; ses
 *  résolveurs (`jetValider('incantation')`/`jetAnnuler('incantation')`/`castCommitZone`/`jetValider('opposition')`)
 *  ferment LES DEUX au point terminal. Le Contre-sort dû fait céder la main à l'hôte (`jetValider('incantation')`) :
 *  ses étapes, puis un second hôte au jet figé. Hôte aussi l'incantation HORS
 *  COMBAT (couture D) : la fenêtre lit les acteurs en jeu (`actorIn`), l'owner = le lanceur — héros, ou PNJ de scène
 *  hébergé (`pnjsHeberges`) qu'aucun humain ne tient, dont l'étape se joue d'office (`jouerLHoteDOffice`) —, et les
 *  résolveurs de cast ferment le pending directement (jamais la sortie du bilan → pas de reprise IA). L'hôte porte
 *  les candidats du Test, et le lancement son Soutien proposé (`groupeDeLIncantation`).
 *
 *  RENVOIE si la fenêtre s'est ouverte : le mint refuse l'étape sans `pendingCast`, et l'appelant reste
 *  maître de la dégradation (il vient de poser le pending, il sait quoi en faire). */
export function openCastCascade(get: Get, set: SetFn, caster: Combatant): boolean {
  const { pendingCast: pc, catalogue } = get();
  const sort = pc && !pc.result ? effectiveSpellOf(pc, caster, catalogue) : undefined;
  const groupe = sort ? groupeDeLIncantation(get(), caster, sort, catalogue) : null;
  if (pc && groupe) set({ pendingCast: { ...pc, soutien: groupe.propose.support } });
  const step = hostStep(get, { ...hoteDIncantation(get, caster, idDansLaSequence(get, `incantation-${caster.id}`, 'combat')), ...(groupe ? { candidats: groupe.candidats } : {}) });
  if (!step) return false;
  const sequence = { title: tr(pc?.rituel ? 'step.rituel' : 'step.incantation'), icon: 'action/incanter', purpose: 'combat' } as const;
  // Les Vents d'un lanceur que nul siège ne tient se tirent sur place : son hôte ouvre au curseur.
  const vents = etapeDesVents(get, caster);
  if (vents) openSequence(get, set, { ...sequence, steps: [vents] });
  openSequence(get, set, { ...sequence, steps: [step] });
  return true;
}

/** L'étape où l'Incantation en attente de `lanceur` tire la force des Vents avant son Test : près d'un objet qui les attire
 *  (`exposeAuxVents`), sauf Vents déjà tirés au combat, Prière ou Sort sans Test. ADE II 04 l.181 ; LDB 46 l.183-190 */
function etapeDesVents(get: Get, lanceur: Combatant): BuiltCascadeStep | undefined {
  const { battle, pendingCast: pc, catalogue } = get();
  const spell = pc && effectiveSpellOf(pc, lanceur, catalogue);
  if (!spell || battle?.windsOfMagic || castInfoIsPrayer(spell) || estUneRune(spell) || castInfo(spell).sansTest || !exposeAuxVents(get(), lanceur, catalogue)) return undefined;
  return tableStep({
    id: idDansLaSequence(get, `vents-${lanceur.id}`, 'combat'), kind: 'ventsDuLancement', actorId: lanceur.id, icon: 'magie/puissance',
    label: tr('step.ventsDuLancement'), table: { tableId: documentDesVents(catalogue).id },
    stake: combatStakeRef('vents-tourbillonnants-table', undefined, catalogue),
  });
}

/** `aVue` : le point se pose en Ligne de Vue de l'ancre. `forme` : celle de la ZdE, `null` quand le lancement n'en chiffre aucune (lanceur hors du plateau, Cible non chiffrable). */
export type PlacingZone = { source: ZoneEnPose['source']; sort?: SortJoue; label: string; casterId: string; forme: FormeDeZdE | null; rangeTiles: number | null; aVue: boolean };
/** Gabarit de la zone EN POSE, celui qui suit le curseur : projection de `zoneEnPose`
 *  (`targetingHolder.ts`), qui en choisit la source (sort ou miracle à ZdE, pilonnage indirect).
 *  Ici se projettent libellé, ancre (`casterId`) et portée. Tout consommateur de `ZoneEnPose['source']`
 *  est TOTAL (`switch` fermé par `satisfies never`, ou table `satisfies Record<…['source'], …>`) :
 *  une source neuve fait nommer par le compilateur chaque site à compléter. Souffle et
 *  Vomissement n'en sont pas : LDB 85, `resolveManeuver`. */
export function placingZoneOf(s: Pick<Jeu, 'pendingCast' | 'pendingSiegeAim' | 'pendingZoneADeplacer' | 'battle' | 'scene'>, cat: Catalogue = catalogueDuProcessus()): PlacingZone | null {
  const zp = zoneEnPose(s);
  switch (zp?.source) {
    case 'deplacement': return zoneADeplacerEnPose(s, zp.zone, cat);
    case 'incantation': {
      const pc = zp.cast;
      const caster = inBattleId(s.battle, pc.casterId);
      const spell = effectiveSpellOf(pc, caster, cat);
      const forme = spell && caster ? formeDuLancer(s, pc, spell, caster, cat) : null;
      return {
        source: 'incantation', aVue: true, ...(spell ? { sort: spell } : {}), label: spell?.label ?? pc.spellId, casterId: pc.casterId, forme,
        rangeTiles: spell && caster ? porteeDeLaVisee(forme, spell, caster, pc.overcast?.range ?? 0, echelleDe(s.scene), cat) : null,
      };
    }
    // Pilonnage INDIRECT (AA 10 l.169/171 ; DPG 27 l.38, l.54) : l'ancre est le servant (`casterId`).
    case 'siege': return { source: 'siege', aVue: false, label: 'Pilonnage', casterId: zp.aim.gunnerId, forme: { kind: 'disque', rayon: zp.aim.radius }, rangeTiles: zp.aim.rangeTiles };
    case undefined: return null;
    default: return zp satisfies never;
  }
}

/** Les zones en jeu du Sort `spellId` de `casterId`. */
export const zonesDuLancer = (battle: BattleState | null, { spellId, casterId }: PendingZoneADeplacer): BattleZone[] => zonesEnJeu({ battle }).filter((z) => isFromSpell(z, spellId, casterId));
/** Celles que `deplacee` déplace : toutes, ou celle qui attend sa place. */
const zonesADeplacer = (battle: BattleState | null, deplacee: PendingZoneADeplacer): BattleZone[] =>
  zonesDuLancer(battle, deplacee).filter((z) => deplacee.zoneId === undefined || z.id === deplacee.zoneId);

/** Le gabarit des zones que déplace un geste offert, à la portée de leur Sort. LDB 48 l.100 ; LRCC 23 l.269 */
function zoneADeplacerEnPose(s: Pick<Jeu, 'battle' | 'scene'>, deplacee: PendingZoneADeplacer, cat: Catalogue): PlacingZone | null {
  const [zone] = zonesADeplacer(s.battle, deplacee);
  const caster = inBattleId(s.battle, deplacee.casterId);
  const sort = resolveSpell(deplacee.spellId, cat);
  if (!zone?.forme || !caster || !sort) return null;
  return { source: 'deplacement', aVue: true, sort, label: zone.label, casterId: caster.id, forme: zone.forme, rangeTiles: porteeDeLaVisee(zone.forme, sort, caster, 0, echelleDe(s.scene), cat) };
}

/** La moyenne de `v`. */
const moyenne = (v: readonly number[]): number => v.reduce((s, x) => s + x, 0) / Math.max(1, v.length);

/** Les zones du Sort `deplacee` se déplacent d'un même pas, la première sur `pt`, chacune sur la carte. LDB 47 l.160 ; LDB 48 l.100 ;
 *  LRCC 23 l.269 ; VDM 07 l.402 */
export function deplacerLesZones(get: Get, set: SetFn, deplacee: PendingZoneADeplacer, pt: Pt): EntreeDuJournal[] {
  const { battle, scene } = get();
  const origine = inBattleId(battle, deplacee.casterId)?.pos;
  if (!battle || !origine) return [];
  const siennes = zonesADeplacer(battle, deplacee), ancre = siennes[0] && milieuDeLaZone(siennes[0]);
  const mues = siennes.flatMap((z) => {
    const milieu = milieuDeLaZone(z);
    if (!z.forme || !milieu || !ancre) return [];
    const centre = surLaCarte({ ...pt, x: pt.x + milieu.x - ancre.x, y: pt.y + milieu.y - ancre.y }, scene?.dimensions);
    return [{ z, centre, tiles: casesDeLaZdE(z.forme, origine, centre, centre.z, scene) }];
  });
  set({ battle: { ...battle, zones: battle.zones?.map((z) => {
    const mue = mues.find((m) => m.z === z);
    return mue ? { ...z, tiles: mue.tiles, ...(z.solAVenir ? { solAVenir: { ...z.solAVenir, tenus: 0 } } : {}), ...(typeof z.lumiere === 'object' ? { lumiere: { ...z.lumiere, centre: mue.centre } } : {}) } : z;
  }) } });
  for (const { z, centre, tiles } of mues) bus.emit(EVT.ANIM_AOE, { de: deplacee.casterId, centre: { ...centre }, tiles, sort: deplacee.spellId, ...(z.rendu ? { rendu: z.rendu.id } : {}) });
  bus.emit(EVT.SCENE_DIRTY);
  return mues.slice(0, 1).map(({ z, tiles }) => {
    const [de, vers] = [z.tiles, tiles].map((cases) => ({ x: moyenne(cases.map((c) => c.x)), y: moyenne(cases.map((c) => c.y)) }));
    const [dx, dy] = [vers.x - de.x, vers.y - de.y];
    return entreeDeDeplacement(z, dx || dy ? secteurDe({ x: dx, y: dy }) : null, Math.round(Math.hypot(dx, dy) * sceneMetresPerTile(scene)));
  });
}

/** La case d'adversaire où les zones du Sort `deplacee` couvrent le plus d'adversaires de leur lanceur, ses alliés déduits, et ceux
 *  qu'elles y couvrent ; `null` quand aucune ne vaut mieux que la place qu'elles tiennent. */
export function meilleureZone(get: Get, deplacee: PendingZoneADeplacer): { pt: Pt; couverts: Combatant[] } | null {
  const { battle, scene, catalogue: cat } = get();
  const caster = inBattleId(battle, deplacee.casterId);
  const pz = zoneADeplacerEnPose(get(), deplacee, cat);
  if (!battle || !caster?.pos || !pz?.forme) return null;
  const { forme } = pz, origine = caster.pos;
  const actifs = battle.combatants.filter((c) => c.pos && !isOutOfAction(c, cat));
  const juger = (tiles: readonly PartDeZone[]): { couverts: Combatant[]; valeur: number } => {
    const dedans = actifs.filter((c) => casesCouvrent(tiles, c, scene, cat));
    const couverts = dedans.filter((c) => effectivelyHostile(caster, c));
    return { couverts, valeur: 2 * couverts.length - dedans.length };
  };
  const tenue = juger(zonesDuLancer(battle, deplacee)[0].tiles).valeur;
  const [meilleure] = actifs.filter((c) => effectivelyHostile(caster, c)).flatMap(({ pos }) => (pos && placedZoneValidAt(get, pz, pos)
    ? [{ pt: { ...pos }, ...juger(casesDeLaZdE(forme, origine, pos, pos.z, scene)) }] : []))
    .filter((v) => v.valeur > tenue).sort((a, b) => b.valeur - a.valeur || a.pt.x - b.pt.x || a.pt.y - b.pt.y);
  return meilleure ?? null;
}

/** Le crochet d'`applyOps` qui JOUE l'op `deplacerLaZone` (`OpsCtx.onZoneDeplacee`) : le lanceur que tient un siège choisit la case
 *  (`pendingZoneADeplacer`), le moteur prend la meilleure (`meilleureZone`) ; à `entendueAM`, elles s'entendent à cette distance, sans bouger. LDB 48 l.100 ; LRCC 23 l.269 ; CRB 070 l.365 */
export function crochetDeZoneDeplacee(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onZoneDeplacee'>> {
  return {
    onZoneDeplacee: (lanceur, ctx, entendueAM) => {
      const lancer = lancerDe(ctx);
      const deplacee = lancer && { spellId: lancer.spellId, casterId: lancer.casterId };
      if (!deplacee || !zoneADeplacerEnPose(get(), deplacee, get().catalogue)) return [entreeDeSansObjet(dataLabel(nomDeSource(ctx)), { motif: 'zoneSansPlace' })];
      const battle = get().battle;
      if (battle && entendueAM !== undefined) {
        const siennes = zonesADeplacer(battle, deplacee);
        set({ battle: { ...battle, zones: battle.zones?.map((z) => (z.quiLEntend && siennes.includes(z) ? { ...z, entendueAM } : z)) } });
        return [];
      }
      if (!aiDriven(get(), lanceur)) { set({ pendingZoneADeplacer: deplacee }); return []; }
      const cible = meilleureZone(get, deplacee);
      return cible ? deplacerLesZones(get, set, deplacee, cible.pt) : [];
    },
  };
}

/** Où un sort pose sa zone en visant `pt` : à l'altitude dite, sinon à celle du corps en vol qui tient la case, sinon au sol.
 *  LDB 85 l.437 */
export function poseDuSort(get: Get<JeuAvecCatalogue>, pt: PoseDeZone['centre']): PoseDeZone['centre'] {
  const enVol = get().battle?.combatants.filter((c) => !!c.altitude) ?? [];
  return { ...pt, altitude: pt.altitude ?? combatantAtTile(get().scene, enVol, pt.x, pt.y, pt.z, catalogueDu(get()))?.altitude };
}

/** La case `pt` est-elle une POSE valide pour la zone en cours ? Portée depuis l'ancre + Ligne
 *  de Vue vers le point si elle l'exige (`aVue`, LDB 46 l.121), et la case que le sort admet (`refusSurLaCase`) — partagé par le gabarit (couleur) et
 *  le clic. */
export function placedZoneValidAt(get: Get<JeuAvecCatalogue>, pz: Pick<PlacingZone, 'source' | 'casterId' | 'rangeTiles' | 'sort' | 'aVue'>, pt: Pt): boolean {
  const caster = inBattleId(get().battle, pz.casterId);
  if (!caster?.pos) return false;
  const piece = pz.source === 'siege' ? caster.weapons.find((w) => w.uid === get().pendingSiegeAim?.weaponUid) : undefined;
  if (piece && refusDuLargage(get(), caster, piece, pt)) return false;
  if (pz.rangeTiles != null && distanceEntre(echelleDe(get().scene), caster.pos, pt) > pz.rangeTiles) return false;
  if (pz.sort && refusSurLaCase(get(), caster, pz.sort, pt)) return false;
  return !pz.aVue || !castSightBlocked(get, caster, pz.source === 'siege' ? pt : poseDuSort(get, pt));
}

/** Le gabarit de zone sous le curseur `hover` : la zone EN POSE (`placingZoneOf`), sinon l'aperçu à la forme initiale
 *  du sort de ZdE que le héros actif a sélectionné sans modale ouverte ; ses cases (`casesDeLaZdE`, depuis le lanceur)
 *  et la validité de la pose (`placedZoneValidAt`, la règle du clic). `null` sans gabarit, ou sans lanceur posé sur le
 *  plateau. */
export function zoneSousLeCurseur(get: Get<JeuAvecCatalogue>, hover: Pt): { cases: PartDeZone[]; valide: boolean } | null {
  const s = get();
  const { battle } = s;
  if (!battle) return null;
  const cat = catalogueDu(s);
  const pz = placingZoneOf(s, cat);
  if (pz) {
    const origine = inBattleId(battle, pz.casterId)?.pos;
    return origine && pz.forme ? { cases: casesDeLaZdE(pz.forme, origine, hover, hover.z, s.scene), valide: placedZoneValidAt(get, pz, hover) } : null;
  }
  const active = s.mode === 'battle' ? activeCombatant(battle) : undefined;
  if (battle.action !== 'incantation' || !battle.selectedSpellId || !active || !agitEnHeros(s, active) || s.pendingCast || !active.pos) return null;
  const spell = resolveSpell(battle.selectedSpellId, cat);
  if (!spell || ancreDeLaZdE(spell) !== 'point') return null;
  const echelle = echelleDe(s.scene);
  const forme = formeDeLaZdE(spell, active, SANS_PALIER, echelle, cat);
  if (!forme) return null;
  return {
    cases: casesDeLaZdE(forme, active.pos, hover, hover.z, s.scene),
    valide: placedZoneValidAt(get, { source: 'incantation', casterId: active.id, aVue: true, sort: spell, rangeTiles: porteeDeLaVisee(forme, spell, active, 0, echelle, cat) }, hover),
  };
}

/** Les cases de la scène où la zone EN POSE se pose (`placedZoneValidAt`, la règle du clic), et leur distance au lanceur ; un
 *  étage n'a que ses cases bâties. Vide sans zone en pose. */
export function casesDeLaPose(get: Get<JeuAvecCatalogue>): Map<string, number> {
  const s = get(), { scene, battle } = s, cat = catalogueDu(s);
  const pz = placingZoneOf(s, cat), origine = pz?.forme && inBattleId(battle, pz.casterId)?.pos;
  const cases = new Map<string, number>();
  if (!scene || !pz || !origine) return cases;
  const { w, h } = scene.dimensions;
  for (const { z } of scene.layers) {
    for (let i = 0; i < w * h; i++) {
      const pt: Pt = { x: i % w, y: Math.floor(i / w), ...(z ? { z } : {}) };
      if (z && estAbsent(tileAt(scene, pt.x, pt.y, z, cat), cat)) continue;
      if (placedZoneValidAt(get, pz, pt)) cases.set(tileKey(pt.x, pt.y, pt.z), distanceEntre(echelleDe(scene), origine, pt));
    }
  }
  return cases;
}

/** Les cases et les visés du sort jeté `pc`, sa zone `forme` posée en `centre`. LDB 47 l.28 */
export function visesDeLaPose(s: JeuAvecCatalogue, pc: PendingCast, caster: Combatant, spell: SortJoue, forme: FormeDeZdE, centre: PoseDeZone['centre']): { cases: PartDeZone[]; vises: Combatant[] } {
  const { sl, resistance } = garanti(pc.result, pc.spellId, 'Test du sort en pose');
  const cases = casesDeLaZdE(forme, garanti(caster.pos, caster.id, 'case du lanceur'), centre, centre.z, s.scene);
  return { cases, vises: occupantsVises(s.scene, garanti(s.battle, pc.spellId, 'combat du sort en pose').combatants, caster, spell, forme, { centre, cases }, pc.choixDeCibles, { now: s.gameTime, sl, resistance }, catalogueDu(s), faitsDuLieu(() => s))
    .filter((c) => pc.gardes?.[c.id] !== false) };
}

/** Ceux que toucherait la zone EN POSE déposée sur `pt` : les visés du sort, les occupants d'un pilonnage ou d'une zone déplacée. */
export function touchesDeLaPose(get: Get<JeuAvecCatalogue>, pt: Pt): Combatant[] {
  const s = get(), cat = catalogueDu(s);
  const zp = zoneEnPose(s), pz = placingZoneOf(s, cat);
  const poseur = pz?.forme && inBattleId(s.battle, pz.casterId);
  if (!zp || !pz?.forme || !poseur?.pos) return [];
  if (zp.source !== 'incantation') return occupants(s.scene, s.battle!.combatants, { centre: pt, cases: casesDeLaZdE(pz.forme, poseur.pos, pt, pt.z, s.scene) }, cat);
  const spell = effectiveSpellOf(zp.cast, poseur, cat);
  return spell ? visesDeLaPose(s, zp.cast, poseur, spell, pz.forme, poseDuSort(get, pt)).vises : [];
}

/** Le centre que l'IA donne à la zone de `pc` quand son tour ne l'a pas décidé (`zone.autoCenter`), l'incantation d'un joueur
 *  reprise en route : la case valide d'un adversaire où la zone prend le plus d'adversaires en sus des siens ;
 *  `undefined` : aucune. LDB 47 l.28 */
export function centreDeLIA(get: Get, pc: PendingCast, caster: Combatant, spell: SortJoue, res: CastResult): PoseDeZone['centre'] | undefined {
  const s = get();
  const { battle, catalogue: cat } = s;
  const forme = formeDuLancer(s, pc, spell, caster, cat);
  if (!battle || !forme || !caster.pos) return undefined;
  const rangeTiles = porteeDeLaVisee(forme, spell, caster, pc.overcast?.range ?? 0, sceneMetresPerTile(s.scene), cat);
  const gain = (centre: PoseDeZone['centre']): number => occupantsVises(s.scene, battle.combatants, caster, spell, forme, { centre, cases: casesDeLaZdE(forme, caster.pos!, centre, centre.z, s.scene) }, pc.choixDeCibles, { now: s.gameTime, sl: res.sl, resistance: res.resistance }, cat, faitsDuLieu(get))
    .reduce((n, c) => n + (campOf(c) === campOf(caster) ? -1 : 1), 0);
  const cases = battle.combatants.flatMap((c) => (campOf(c) !== campOf(caster) && !isOutOfAction(c, cat) && c.pos && placedZoneValidAt(get, { source: 'incantation', casterId: caster.id, aVue: true, rangeTiles }, c.pos) ? [{ ...c.pos, altitude: c.altitude ?? 0 }] : []));
  const meilleure = maxBy(cases, gain);
  return meilleure && meilleure.value > 0 ? meilleure.item : undefined;
}

/** Le choix `choisi` que le lanceur fait pour le sort en attente, son effet ou la forme de son arme, passe-t-il la porte d'infraction ? `geste` le
 *  refait. LDB 40 l.25-31 ; LDB 41 l.76 */
export function choixDuSortPermis(get: Get, set: SetFn, choisi: Pick<PendingCast, 'effetAuChoix'> | Pick<PendingCast, 'formeChoisie'>, geste: GesteRetenu): boolean {
  const { catalogue: cat, pendingCast } = get();
  const pc = { ...garanti(pendingCast, 'pendingCast', 'choix du sort'), ...choisi };
  const caster = garanti(actorIn(get(), pc.casterId), pc.casterId, 'lanceur');
  const spell = garanti(effectiveSpellOf(pc, caster, cat), pc.spellId, 'sort');
  const cibles = pc.zone ? visesAutourDuLanceur(get(), caster, spell) : ciblesDeLIncantation(get(), pc, spell);
  return !!franchirLaPorte(get, set, caster, faitsDuSort(caster, cibles, spell, cat, pc.formeChoisie), geste, { enchaine: true });
}

/** Les combattants de `pool` que la ZdE `forme` de `spell` vise à la pose `pose`. LDB 47 l.28 ; ADE3 47 l.57 */
function occupantsVises(
  scene: Scene | null, pool: readonly Combatant[], caster: Combatant, spell: SortJoue, forme: FormeDeZdE, pose: PoseCouverte, choixDeCibles: string | undefined, ctx: { now?: number; sl: number; resistance?: number }, cat: Catalogue, lieu?: ReturnType<typeof faitsDuLieu>,
): Combatant[] {
  // `excludesCaster` (`SpellTarget` kind:'area', `src/engine/spellRange.ts`) : le lanceur n'est pas
  // compté parmi les combattants touchés par sa propre Zone d'Effet.
  const excludesCaster = spell.target?.kind === 'area' && spell.target.excludesCaster === true;
  const admis = (c: Combatant): boolean => !tempsSuspendu(c) && (c.dead ? viseLesMorts(spell) : !isOutOfAction(c, cat) || (spell.target?.kind === 'area' && !!spell.target.inconscients && hasCondition(c, COND.inconscient)));
  const abrites = zonesDuSort(spell, caster, cat).some((z) => z.abri);
  return occupants(scene, pool, pose, cat, caster.pos && { forme, origine: caster.pos }, admis)
    .filter((c) => (!excludesCaster || c.id !== caster.id) && !bordQuiSepare(pool, caster, c, cat) && !(abrites && scene && c.pos && aCouvertDuPoint(scene, c, pose.centre, cat)) && viseParLeSort(caster, c, spell, choixDeCibles, { ...ctx, centreDeZone: pose.centre }, cat, lieu));
}

/** Le Sort `spell` vise-t-il `c`, à la Condition `affects` de sa Zone (`SpellTarget`) ou de son choix de cibles ? Sans elle, tous.
 *  Le DR confronté est celui que SUBIT `c`. LDB 47 l.28 ; LDB 85 l.302 ; LDB 10 l.1026 */
export function viseParLeSort(
  caster: Combatant, c: Combatant, spell: SortJoue, choixDeCibles: string | undefined, ctx: { now?: number; sl: number; resistance?: number; centreDeZone?: PoseDeZone['centre'] }, cat: Catalogue, lieu?: ReturnType<typeof faitsDuLieu>,
): boolean {
  const affects = filtreDeCiblesDuSort(spell.target, choixDeCibles);
  return affects == null || evalCondition(affects, combatConditionCtx(c, { caster, now: ctx.now, centreDeZone: ctx.centreDeZone, issue: issueDeMarge(spellSLFor(sousLaResistance(ctx, [c], spell, cat).res.sl, c, undefined, cat, auDomaineDuLancement(caster, spell, cat))), catalogue: cat }, lieu), cat);
}

/** Ceux sur qui un Sort peut tenir et, hors combat, les personnes de la scène, chacun à la case où il se tient (`caseDuCorps`) ; la coque du trajet, à celle
 *  du groupe qu'elle porte. */
const acteursPlaces = (s: JeuAvecCatalogue): { acteur: Combatant; place: Combatant }[] =>
  [...porteursDeSorts(s), ...(s.battle ? [] : personnesHorsJeu({ ...s, catalogue: catalogueDu(s) }))].flatMap((acteur) => { const pos = !s.battle && acteur.id === s.travelPlan?.vehicle?.id ? s.partyPos : caseDuCorps(s, acteur); return pos ? [{ acteur, place: { ...acteur, pos } }] : []; });

/** Hors combat, ceux que vise la Zone d'Effet de `spell` autour de la place du groupe, sans placeur (`occupantsVises`) ; `undefined` en combat, et
 *  pour un Sort sans Zone chiffrée, ancré à sa cible ou qui agit après sa pose. LDB 47 l.28 */
export function couvertsHorsCombat(s: JeuAvecCatalogue, caster: Combatant, spell: SortJoue, paliers: number, ctx: { sl: number; resistance?: number }, choixDeCibles?: string): Combatant[] | undefined {
  const ancrage = ancreDeLaZdE(spell);
  if (s.battle || !ancrage || ancrage === 'target' || agitApresSaPose(spell)) return undefined;
  const cat = catalogueDu(s), centre = { ...s.partyPos }, echelle = echelleDe(s.scene);
  const forme = formeDeLaZdE(spell, caster, { zone: paliers, range: 0 }, echelle, cat);
  if (!forme) return undefined;
  const places = acteursPlaces(s), lanceur = { ...caster, pos: caseDuCorps(s, caster) ?? centre };
  const vises = occupantsVises(s.scene, places.map((p) => p.place), lanceur, spell, forme, { centre, cases: casesDeLaZdE(forme, lanceur.pos, centre, centre.z, s.scene) }, choixDeCibles, { ...ctx, now: s.gameTime }, cat, faitsDuLieu(() => s));
  return places.filter((p) => vises.includes(p.place)).map((p) => p.acteur);
}

/** Les combattants que viserait, sans Surincantation, la ZdE que `spell` ancre à son lanceur ; aucun pour un autre ancrage. LDB 47 l.28 */
export function visesAutourDuLanceur(s: JeuAvecCatalogue, caster: Combatant, spell: SortJoue): Combatant[] {
  if (!s.battle) return couvertsHorsCombat(s, caster, spell, 0, { sl: 0 }) ?? [];
  const cat = catalogueDu(s);
  const echelle = echelleDe(s.scene);
  const forme = caster.pos && ancreDeLaZdE(spell) === 'caster' ? formeDeLaZdE(spell, caster, SANS_PALIER, echelle, cat) : null;
  return forme ? occupantsVises(s.scene, s.battle.combatants, caster, spell, forme, { centre: caster.pos!, cases: casesDeLaZdE(forme, caster.pos!, caster.pos!, caster.pos!.z, s.scene) }, undefined, { now: s.gameTime, sl: 0 }, cat, faitsDuLieu(() => s)) : [];
}

/** Contexte de visibilité OPTIONNEL pour filtrer des cibles de sort par Ligne de Vue
 *  (LDB 46 l.121) : l'état du combat. Absent/null (hors combat, tests purs) : pas de filtre. */
export type SpellSight = JeuAvecCatalogue | null;
const spellSightBlocked = (sight: SpellSight | undefined, caster: Combatant, t: Combatant): boolean =>
  !!sight && !!caster.pos && !!t.pos && (sortSansVoirSaCible(sight, caster, t) || castTargetSightBlocked(() => sight, caster, t));
/** SpellSight depuis l'état courant, null hors combat. */
export const spellSightOf = (get: Get<JeuAvecCatalogue>): SpellSight =>
  get().scene && get().battle ? get() : null;

/** Les Sorts dissipables en jeu, au NI de leur lanceur pour ce qui n'en porte pas. LDB 46 l.158-160 */
export function sortsDissipables(s: JeuAvecCatalogue): DispellableSpell[] {
  const cat = catalogueDu(s);
  const presents = [...porteursDeSorts(s), ...(s.battle ? [] : invocationsEnScene(s))];
  return dispellableSpellsOn(presents, zonesEnJeu(s), ({ spellId, casterId }) => {
    const sort = resolveSpell(spellId, cat);
    const lanceur = presents.find((c) => c.id === casterId);
    return sort && lanceur && !castInfoIsPrayer(sort) ? niSansFocalisation(sort, lanceur, magieDuLieu(s, lanceur), cat) : undefined;
  }, cat);
}

/** Les cibles à désigner après le jet : celles de la Cible de `spell` sous ses options, sans la première, visée avant le jet, sauf
 *  Sort tourné vers autrui (`viseAutrui`), et celles que `pas` pas de Cible ouvrent. LDB 47 l.15-17 */
export function capaciteDeCibles(spell: SortJoue, pas: number, caster: Combatant, cat: Catalogue): number {
  const imprimee = spellTargetCount(spell, caster, cat);
  const sousOptions = spellTargetCount({ target: spell.target }, caster, cat);
  return extraTargetCapacity(overcastSourceOf(spell), pas, imprimee, cat) + sousOptions - (viseAutrui(spell) ? 0 : 1);
}

/** L'allocation de `pc` après un geste, ramenée à ce que son Sort permet : un axe fermé ou un cran perdu rend ses DR, les
 *  cibles supplémentaires restent éligibles et dans la capacité, les jets sur le Tableau dans les pas de Durée.
 *  LDB 47 l.15-31 ; EDOC 13 l.276 */
export function surincantationRejugee(s: JeuAvecCatalogue, pc: PendingCast): PendingCast {
  const cat = catalogueDu(s);
  const caster = actorIn(s, pc.casterId);
  const spell = effectiveSpellOf(pc, caster, cat);
  if (!caster || !spell) return pc;
  const axes = castOvercastAxes(pc, spell, cat);
  const permis = (axe: OvercastAxis, pas: number): number => (axes.includes(axe) && (axe !== 'option' || cransDOption(spell, pas, cat).includes(pas)) ? pas : 0);
  const oc = pc.overcast;
  const overcast = oc && {
    range: permis('range', oc.range), zone: permis('zone', oc.zone), duration: permis('duration', oc.duration),
    targets: permis('targets', oc.targets), damage: permis('damage', oc.damage), option: permis('option', oc.option),
  };
  const eligibles = pc.extraTargetIds?.length
    ? candidatesDeLIncantation(s, { ...pc, overcast }, caster, spell, spellSightOf(() => s)).map((c) => c.id) : [];
  return {
    ...pc,
    ...(overcast ? { overcast } : {}),
    ...(pc.extraTargetIds ? { extraTargetIds: pc.extraTargetIds.filter((id) => eligibles.includes(id)).slice(0, capaciteDeCibles(spell, overcast?.targets ?? 0, caster, cat)) } : {}),
    ...(pc.chosenTableRolls != null ? { chosenTableRolls: Math.min(pc.chosenTableRolls, overcast?.duration ?? 0) } : {}),
  };
}

/** La Surincantation que le moteur dépense pour le lanceur `caster` qu'il conduit, sur le jet `res` de `pc` ({} pour un
 *  lanceur piloté par un humain) : point d'entrée unique du jet, de sa relance et du Contre-sort. LDB 47 l.13-17 ;
 *  LDB 41 l.21-27 ; LDB 42 l.9-13 */
export function surincantationDuMoteur(
  s: JeuAvecCatalogue, pc: PendingCast, caster: Combatant, spell: SpellData, res: CastResult, critChoice: CritChoice | undefined,
): ReturnType<typeof aiOvercastPlan> & Pick<PendingCast, 'formeChoisie'> {
  if (!aiDriven(s, caster)) return {};
  const cat = catalogueDu(s);
  const lieu = faitsDuLieu(() => s);
  const formeChoisie = formeDuMoteur(caster, spell, cat, lieu);
  return {
    ...(formeChoisie ? { formeChoisie } : {}),
    ...aiOvercastPlan(s.scene, caster, { ...pc, formeChoisie }, spell, res, acteursEnJeu(s), spellSightOf(() => s), critChoice, cat, lieu,
      (sort, c) => enfreint(caster, faitsDuSort(caster, [c], sort, cat, 'aChoisir'), s.gameTime, cat)),
  };
}

/** Surincantation d'un lanceur conduit par le moteur, pour toute source : le budget (`castOvercastBudget`) se
 *  dépense sur les axes du joueur (`castOvercastAxes`), vers ses candidats (`overcastTargetCandidates`) dans sa
 *  capacité (`capaciteDeCibles`). Les options à prix fixe passent d'abord : tant qu'une option ouverte, payable et sous son maximum (`prisesAuPlus`) gagne en
 *  valeur (`spellActionValue`, `valeurNetteDeZone`, prix déduit), celle qui gagne le plus par DR, jamais une dont le prix, au
 *  pire de ses dés, met le lanceur à 0 Blessure. L'échelle à prix ne se paie que d'un gain qui passe ce prix. Cibles
 *  retenues : de valeur positive, hors les adversaires d'un Sort tourné vers autrui (`viseAutrui`) et celles que la Prière ferait pécher (`priereFeraitPecher`) et celles que le dieu du
 *  lanceur protège (`interdite`), au plus proche ; une zone élargie sur l'une d'elles perd à la couvrir, comme sur un allié. Le
 *  partage Portée/Cible couvre le plus de cibles au moins de pas ; le reliquat va au plus haut cran payable de l'option du Sort (`cransDOption`), puis aux Dégâts, sinon
 *  à la Durée ; une option exclusive ne se prend que si rien d'autre n'est dépensé. Des options gratuites qu'une marge ouvre (`marge`), la première. Rend le patch du pendingCast ({} si rien). LDB 47 l.13-17, l.28 ; LDB 41 l.21-27 ; LDB 42 l.9-13 ; VDM 02 l.198 ; CRB 070 l.75-79 ; #885 */
export function aiOvercastPlan(
  scene: Scene | null,
  caster: Combatant,
  pc: Pick<PendingCast, 'targetId' | 'zone' | 'support' | 'choixDeCibles' | 'formeChoisie'>,
  spell: SpellData,
  res: CastResult,
  pool: readonly Combatant[],
  sight: SpellSight | undefined = undefined,
  critChoice: CritChoice | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
  lieu?: ReturnType<typeof faitsDuLieu>,
  interdite: (sort: SortJoue, c: Combatant) => boolean = () => false,
): Pick<PendingCast, 'overcast' | 'extraTargetIds' | 'optionsDeSurincantation'> {
  const coutDuPas = coutDuPasDeSurincantation(caster, spell, cat);
  if (!castAfterCrit(res, critChoice)) return {};
  const surplus = Math.min(castOvercastSurplus(spell, res, critChoice, caster, cat), franchiseDuSurmenage(caster, domaineDuLancement(caster, spell, cat), cat)); // HEPG 39 l.13
  const evalCtx = { landProb: 1, refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue: cat, formeChoisie: pc.formeChoisie, lieu };
  const cible = pool.find((c) => c.id === pc.targetId);
  // Un Sort bénéfique donné à un adversaire de son lanceur sert le camp de cette cible.
  const sens = cible && !spellIsOffensive(spell, cat) && effectivelyHostile(caster, cible) ? -1 : 1;
  const retenues = (sort: SortJoue, r: number, capacite: number): Combatant[] => (capacite <= 0 ? [] : overcastTargetCandidates(scene, pool, caster, pc.targetId, sort, r, sight, cat, capacite)
    .filter((t) => !(viseAutrui(sort) && effectivelyHostile(caster, t)) && sens * spellActionValue(caster, sort, { kind: 'unit', subject: t }, evalCtx) > 0 && !priereFeraitPecher(caster, sort.id, t.id, cat) && !interdite(sort, t))
    // Hors combat, sans position, l'écart est NaN : 0 garde l'ordre du groupe.
    .sort((a, b) => distanceDeCombat(scene, caster, a, cat) - distanceDeCombat(scene, caster, b, cat) || 0)
    .slice(0, capacite));

  const groupes = surincantationFermee(pc, cat) ? [] : optionsDuLancement(caster, spell, cat, pc.formeChoisie, cible);
  const sousOptions = (prises: readonly OptionDuLancement[]): SortJoue => (prises.length ? choixDuLanceur(spell, {}, prises) : spell);
  const clesDe = (prises: readonly OptionDuLancement[]) => prises.map((o) => o.cle);
  const survitAuPrix = (prises: readonly OptionDuLancement[], drDOption = 0): boolean => {
    const prix = groupesPris(groupes, clesDe(prises), drDOption).flatMap((g) => g.prix ?? []);
    return !prix.length || cloneSousLesOps(caster, prix, undefined, cat, {}, (de) => plageNaturelle(de).max).wounds.current > 0;
  };
  const valeurDuSort = (sort: SortJoue, extras: readonly Combatant[], drDOption?: number): number => {
    const ctx = drDOption === undefined ? evalCtx : { ...evalCtx, drDOption };
    if (pc.zone) {
      const centre = (ancreDeLaZdE(sort) === 'caster' ? ancreDuLanceur(sort, caster) : undefined) ?? pc.zone.autoCenter;
      const forme = formeDeLaZdE(sort, caster, SANS_PALIER, echelleDe(scene), cat);
      if (!centre || !caster.pos || !forme) return 0;
      const couverts = occupantsVises(scene, pool, caster, sort, forme, { centre, cases: casesDeLaZdE(forme, caster.pos, centre, centre.z, scene) }, pc.choixDeCibles, { sl: res.sl, resistance: res.resistance }, cat, lieu);
      const visee = (c: Combatant): boolean => effectivelyHostile(caster, c) && !interdite(sort, c);
      return valeurNetteDeZone(caster, sortDansSaZone(sort), couverts.filter(visee), couverts.filter((c) => !visee(c)), ctx);
    }
    return [...(cible && !(extras.length && viseAutrui(sort)) ? [cible] : []), ...extras]
      .reduce((n, c) => n + sens * spellActionValue(caster, sort, c.id === caster.id ? { kind: 'self' } : { kind: 'unit', subject: c }, ctx), 0);
  };
  const coutDe = (dus: readonly GroupeDuLancement[]): number => dus.reduce((n, g) => n + harmOfOps(caster, caster, g.prix ?? [], cat, lieu), 0);
  const valeur = (prises: readonly OptionDuLancement[]): number => {
    const sort = sousOptions(prises);
    return valeurDuSort(sort, pc.zone ? [] : retenues(sort, 0, capaciteDeCibles(sort, 0, caster, cat))) - coutDe(groupesPris(groupes, clesDe(prises)));
  };
  let prises: OptionDuLancement[] = [];
  for (;;) {
    const payables = groupes.filter((g) => g.ouvert && g.marge === undefined && !g.exclusif).flatMap((g) => g.options)
      .filter((o) => o.dr > 0 && nombreDePrises(clesDe(prises), o.cle) < prisesAuPlus(o, caster, cat) && o.dr <= drRestantsDeSurincantation(coutDuPas, surplus, {}, prises))
      .map((o) => ({ dr: o.dr, avec: optionsPrises(groupes, [...clesDe(prises), o.cle]) }))
      .filter(({ avec }) => survitAuPrix(avec) && !optionsEnTrop(avec, sousOptions(avec).effects, spell.effects));
    if (!payables.length) break;
    const acquis = valeur(prises);
    const gains = payables.map(({ dr, avec }) => ({ avec, parDR: (valeur(avec) - acquis) / Math.max(1, dr) })).filter((g) => g.parDR > 0);
    const meilleur = maxBy(gains, (g) => g.parDR)?.item;
    if (!meilleur) break;
    prises = meilleur.avec;
  }

  const gratuite = groupes.find((g) => g.ouvert && g.marge !== undefined && margeSurLeNi(res) >= g.marge)?.options[0]; // TOS 28 l.5
  if (gratuite) prises = optionsPrises(groupes, [...clesDe(prises), gratuite.cle]);
  const sort = sousOptions(prises);
  const budget = Math.floor(drRestantsDeSurincantation(coutDuPas, surplus, {}, prises) / coutDuPas);
  const axes = castOvercastAxes(pc, sort, cat);
  let plan = { range: 0, targets: 0, extras: [] as Combatant[] };
  for (let r = 0; r <= (axes.includes('range') ? budget : 0); r++) {
    const pasDeCible = axes.includes('targets') ? budget - r : 0;
    const extras = retenues(sort, r, capaciteDeCibles(sort, pasDeCible, caster, cat));
    const targets = Array.from({ length: pasDeCible }, (_, n) => n).find((n) => capaciteDeCibles(sort, n, caster, cat) >= extras.length) ?? pasDeCible;
    if (extras.length > plan.extras.length) plan = { range: r, targets, extras };
  }
  const reste = drRestantsDeSurincantation(coutDuPas, surplus, { range: plan.range, targets: plan.targets }, prises);
  const echelle = groupes.find((g) => g.echelle);
  const echelleOuverte = axes.includes('option') && (!echelle || (echelle.ouvert && survitAuPrix(prises, 1)));
  const cran = echelleOuverte ? Math.max(0, ...cransDOption(sort, reste, cat)) : 0;
  const due = echelle?.prix && !groupesPris(groupes, clesDe(prises)).includes(echelle) ? echelle : undefined;
  const option = !due || valeurDuSort(sort, plan.extras, cran) - valeurDuSort(sort, plan.extras, 0) > coutDe([due]) ? cran : 0;
  const reliquat = Math.floor((reste - option) / coutDuPas);
  const damage = axes.includes('damage') ? reliquat : 0;
  const duration = !damage && axes.includes('duration') ? reliquat : 0;
  const autre = plan.extras.length || option || damage || duration;
  // TT 11 l.124
  const exclusive = autre || prises.length ? undefined
    : groupes.filter((g) => g.ouvert && g.exclusif).flatMap((g) => g.options).find((o) => o.dr <= surplus && survitAuPrix([o]));
  if (exclusive) prises = [exclusive];
  const options = prises.length ? { optionsDeSurincantation: clesDe(prises) } : {};
  if (!autre) return options;
  return { ...options, overcast: { ...SANS_SURINCANTATION, range: plan.range, duration, targets: plan.targets, damage, option }, extraTargetIds: plan.extras.map((t) => t.id) };
}

/** Cibles SUPPLÉMENTAIRES proposables pour la Surincantation « Cible », hors cible principale, à portée quand les
 *  positions existent, en état d'être ciblées : un sort offensif (`spellIsOffensive`) vise un adversaire encore en
 *  combat, un sort bénéfique un allié de la cible principale non mort ni évacué ; tourné vers autrui (`viseAutrui`), les deux camps ; un
 *  Sort qui ouvre le sol entre ses cibles (`entreLesCibles`), les `capacite` autres bâtiments les plus proches de la première (Lustria 53 l.162).
 *  LDB 47 l.28-31 ; LDB 18 l.42-46 ; VDM 11 l.467 */
export function overcastTargetCandidates(
  scene: Scene | null,
  pool: readonly Combatant[],
  caster: Combatant,
  targetId: string,
  spell: SortJoue,
  // `rangeSteps` 0 = portée de base ; étendre la Portée élargit l'ensemble des cibles atteignables. LDB 47 ; LDB 41 ; LDB 42
  rangeSteps: number,
  sight: SpellSight | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
  capacite = Infinity,
): Combatant[] {
  const offensif = spellIsOffensive(spell, cat);
  const premiere = pool.find((m) => m.id === targetId);
  const camp = campOf(premiere ?? caster);
  const candidats = pool.filter((m) => {
    if (m.id === targetId || (toucheParLIncantation(spell) && detourneDe(caster, m, pool, cat))) return false;
    if (viseAutrui(spell) ? m.dead || m.outOfRencontre
      : offensif ? !peutPrendrePourCible(caster, m, cat) : campOf(m) !== camp || m.dead || m.outOfRencontre) return false;
    return aPorteeEnVue(scene, caster, m, spell, rangeSteps, sight, cat);
  });
  if (!premiere || spell.target?.kind !== 'decor' || !spell.target.entreLesCibles) return candidats;
  const batiment = (c: Combatant): string[] => [c, ...resteDuBatiment({ battle: { combatants: pool }, scene, catalogue: cat }, spell, c)].map((x) => x.id);
  const ecart = (c: Combatant): number => distanceDeCombat(scene, premiere, c, cat);
  const pris = new Set(batiment(premiere)), retenues: Combatant[] = [];
  for (const c of candidats.filter(isStructure).sort((a, b) => ecart(a) - ecart(b))) {
    if (retenues.length >= capacite || pris.has(c.id)) continue;
    retenues.push(c);
    for (const id of batiment(c)) pris.add(id);
  }
  return retenues;
}

/** Les cibles supplémentaires (`overcastTargetCandidates`) que l'incantation `pc` peut désigner, à ses pas de Surincantation. */
export const candidatesDeLIncantation = (s: JeuAvecCatalogue, pc: PendingCast, caster: Combatant, spell: SortJoue, sight?: SpellSight): Combatant[] =>
  overcastTargetCandidates(s.scene, acteursEnJeu(s), caster, pc.targetId, spell, pc.overcast?.range ?? 0, sight, catalogueDu(s), capaciteDeCibles(spell, pc.overcast?.targets ?? 0, caster, catalogueDu(s)));

/** `m` est-il à la Portée du Sort `spell` de `caster`, étendue de `pasDePortee` pas, quand les positions existent, et visible de
 *  lui ? Au contact, un Sort de Toucher. LDB 46 l.121 */
function aPorteeEnVue(scene: Scene | null, caster: Combatant, m: Combatant, spell: SortJoue, pasDePortee: number, sight: SpellSight | undefined, cat: Catalogue): boolean {
  const range = effectiveSpellRangeTiles(spell, caster, pasDePortee, echelleDe(scene), cat);
  const mesure = spell.range?.kind === 'touch' && pasDePortee <= 0 ? distanceDeContact : distanceDeCombat;
  return !(range != null && caster.pos && m.pos && mesure(scene, caster, m, cat) > range) && !spellSightBlocked(sight, caster, m);
}

/** Ids que les répartitions du Sort laissent désigner (`OpsCtx.ciblesDesignables`) : `atteintes`, celles qu'il touche, pour un
 *  Sort à zone ou à nombre de cibles ; sinon tout combattant en jeu à sa portée, étendue de `pasDePortee` pas de Surincantation. VDM 06 l.427 ; VDM 09 l.340 ; Lustria 78 l.77, l.105 */
export function ciblesDesignables(get: Get, caster: Combatant, spell: SortJoue, pasDePortee: number, atteintes: () => readonly Combatant[]): string[] {
  if (spell.target?.kind === 'area' || spell.target?.kind === 'count') return atteintes().map((c) => c.id);
  return aPorteeDuLanceur(get, caster, spell, pasDePortee).map((c) => c.id);
}

/** Les combattants en jeu à portée et en vue de `caster` pour le Sort `spell`, sa Portée étendue de `pasDePortee` pas. LDB 46 l.121 */
function aPorteeDuLanceur(get: Get, caster: Combatant, spell: SortJoue, pasDePortee: number): Combatant[] {
  const s = get();
  const cat = s.catalogue;
  return acteursEnJeu(s).filter((c) => !c.dead && !c.outOfRencontre && aPorteeEnVue(s.scene, caster, c, spell, pasDePortee, spellSightOf(get), cat));
}

/** Les Blessures de la dernière touche de Projectile close pendant la reprise en cours (`rendreLaTouche`) ; `null` hors d'elle. */
let toucheDeLaReprise: Parameters<typeof suiteALaTouche>[1] | null = null;

/** Joue `reprise` de l'étape `step` ; close, sa touche de Projectile écrit ses Blessures dans la suite du Flow qui l'a émise
 *  (`suiteALaTouche`). Ré-entrante. LDB 48 l.43 ; VDM 10 l.552 */
export function rendreLaTouche(step: CascadeStep, reprise: () => ReturnType<CascadeApplier>): ReturnType<CascadeApplier> {
  const avant = toucheDeLaReprise;
  toucheDeLaReprise = {};
  try {
    const rendu = reprise();
    const suite = step.meta?.apresSuite;
    return suite && toucheDeLaReprise.blessuresRecues !== undefined ? { ...rendu, suite: suiteALaTouche(suite, toucheDeLaReprise) } : rendu;
  } finally {
    toucheDeLaReprise = avant;
  }
}

/** LA CLÔTURE d'une touche de Projectile, seul émetteur de son `ANIM_ATTACK`. LDB 46 l.30 ; LDB 18 l.17. */
export function clore(get: Get, touche: ToucheDeProjectile, lignes: EntreeDuJournal[], resultat: CastResult & Partial<MissileResult>, critiques: number, blessures = 0, perdues = blessures): ToucheAppliquee {
  const result = { ...resultat, critiques };
  if (toucheDeLaReprise) toucheDeLaReprise = { blessuresRecues: blessures, woundsDealt: perdues };
  if (get().battle) bus.emit(EVT.ANIM_ATTACK, { from: touche.de, to: touche.targetId, result, kind: 'spell', projectile: true, spell: touche.spell.id, ...domaineDe(touche.spell), defense: 'aucune' });
  return { issue: 'appliquee', lignes, blessures };
}

/** Les acteurs en jeu que `pose` couvre, encore au combat, hors de `sauf`. LDB 47 l.28 */
function occupantsDeLaPose(get: Get, pose: PoseCouverte, sauf: readonly Combatant[] = []): Combatant[] {
  const s = get(), { battle, scene, catalogue } = s;
  const places = battle ? battle.combatants.map((c) => ({ acteur: c, place: c })) : acteursPlaces(s);
  const couverts = occupants(scene, places.map((p) => p.place), pose, catalogue);
  return places.filter(({ acteur, place }) => couverts.includes(place) && !sauf.includes(acteur)).map((p) => p.acteur);
}

/** Les autres cibles de la Zone centrée en `centre`, ou de celle de `voisins.metres`, tout camp, que ses `voisins` admettent (`parmi`),
 *  hors du lanceur que le Sort exclut. LDB 48 l.252 ; CRB 071 l.207 ; HEPG 45 l.135 */
export function voisinsDeLaZone(get: Get, caster: Combatant, spell: SortJoue, centre: PoseDeZone['centre'] | undefined, frappees: readonly Combatant[], paliers: number): Combatant[] {
  const { target, voisins } = spell;
  const aire = target?.kind === 'area' ? target : undefined;
  const large = aire && voisins?.metres !== undefined ? { ...spell, target: { ...aire, meters: voisins.metres } } : spell;
  const { cases } = poseDirecte(get, caster, large, centre, paliers) ?? {};
  if (!centre || !cases) return [];
  const { catalogue, gameTime: now } = get(), parmi = voisins?.parmi;
  return occupantsDeLaPose(get, { centre, cases }, aire?.excludesCaster ? [...frappees, caster] : frappees)
    .filter((c) => !bordQuiSepare(get().battle?.combatants ?? [], caster, c, catalogue) && (!parmi || evalCondition(parmi, combatConditionCtx(c, { caster, now, catalogue, centreDeZone: centre }, faitsDuLieu(get)), catalogue)));
}

/** Les Rounds où la zone de `spell` reste où elle est posée : ceux de sa Durée initiale, quand son lanceur ne la mène qu'aux Rounds ajoutés. Lustria 53 l.113 */
const roundsSansMouvement = ({ dirige }: VortexDeZone['mouvement'], { duration }: SortJoue, caster: Combatant, drs: DrsDuCtx, cat: Catalogue): number =>
  (dirige?.auxRoundsAjoutes && duration?.kind === 'rounds' ? valeurAuDR(duration.value, caster, drs, cat) : 0);

/** Pose les zones du lancer `opts.lancer` (`zonesDuSort`) à la pose choisie ou au centre direct de son ancrage, pour sa durée ; dirigée
 *  par son lanceur, une zone le garde (`vortex`), et hors du combat les effets du Sort à sa cible se posent sans elle. Seul poseur d'une zone
 *  sans durée : `applyLeafOps` ne la joue pas. #5676 ; HEPG 46 l.243 */
export function poserLaZoneDuSort(
  get: Get, set: SetFn, caster: Combatant, ancre: Combatant | undefined, centreDirect: PoseDeZone['centre'] | undefined,
  opts: { pose?: PoseDeZone; paliers: number; drs: DrsDuCtx; lancer: LancerDuSort; jet?: number }, logLines: EntreeDuJournal[],
): void {
  const { spell, duree } = opts.lancer;
  const { battle, catalogue: cat } = get();
  const zones = zonesDuSort(spell, caster, cat).filter((z) => !z.vortex || battle || !spellOps(spell.effects, 'target').length);
  if (!zones.length) return;
  const pose = opts.pose ?? poseDirecte(get, caster, spell, centreDirect, opts.paliers);
  if (!pose && (!ancre || (ancreDeLaZdE(spell) === 'point' && battle))) return;
  const rayon = aireDuSort(get, caster, spell, pose?.centre, opts.paliers)?.rayon;
  const vortexDe = (mouvement: VortexDeZone['mouvement'] | undefined): VortexDeZone | undefined => (mouvement && battle && pose && rayon !== undefined
    ? structuredClone({ centre: pose.centre, rayon, deplaceAu: battle.round - 1 + roundsSansMouvement(mouvement, spell, caster, opts.drs, cat), mouvement, lancer: opts.lancer }) : undefined); // #2097
  placeSpellZone(get, set, caster, pose, spell, zones.map((pz) => ({ pz, vortex: vortexDe(pz.vortex) })), opts.drs, dureeDeLaZone(spell, duree), logLines, opts.jet);
}

/** LDB 47 l.15, l.28 ; LDB 48 l.252, l.284. */
function placeSpellZone(
  get: Get,
  set: SetFn,
  caster: Combatant,
  pose: PoseDeZone | undefined,
  spell: SortJoue,
  zones: readonly { pz: Extract<GameOp, { op: 'zone' }>; vortex?: VortexDeZone }[],
  drs: DrsDuCtx,
  duration: Duration,
  logLines: EntreeDuJournal[],
  jet?: number,
): void {
  if (!pose) { logLines.push(entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansPlace' })); return; }
  const source = sourceDuLancer(caster.id, spell, drs.drDIncantation ?? 0), { scene, catalogue } = get();
  for (const { pz, vortex } of zones) {
    const nombre = pz.nombre === undefined ? 1 : Math.max(1, Math.floor(valeurSansTirage(pz.nombre, caster, catalogue)));
    for (let n = 0; n < nombre; n++) placeZoneFromOp(get, set, caster, n ? poseVoisine(pose, n, scene) : pose, pz, spell.label, duration, drs, logLines, source,
      spell.domainId?.id, spell.missile && jet !== undefined ? hitLocationByShape(reverseRoll(jet), undefined, catalogue) : undefined, vortex); // LDB 46 l.101 ; LDB 48 l.286
    if (nombre > 1 && get().battle && !aiDriven(get(), caster)) {
      const deplacee = { spellId: spell.id, casterId: caster.id }, seconde = zonesDuLancer(get().battle, deplacee)[1]?.id;
      if (seconde !== undefined) set({ pendingZoneADeplacer: { ...deplacee, zoneId: seconde } });
    }
  }
}

/** Pose ce que touche le lancer `lancer` après le Sort : ses vortex, son impact différé au point `centre`, ou les groupes que le lanceur
 *  désigne. VDM 02 l.78 ; VDM 07 l.465 ; LDB 48 l.147 */
export function poserApresLeLancer(get: Get, set: SetFn, caster: Combatant, lancer: LancerDuSort, paliers: { zone: number; range: number }, centre: PoseDeZone['centre'] | undefined, logLines: EntreeDuJournal[]): void {
  if (vortexDuSort(lancer.spell.effects)) poserLesVortex(get, set, caster, lancer, paliers.zone, centre, logLines);
  else if (lancer.spell.impactDiffere) poserLImpact(get, set, caster, lancer, paliers.zone, centre, logLines);
  else designerLesGroupes(get, set, caster, lancer, paliers, logLines);
}

/** Fait désigner au lanceur les groupes du lancer `lancer` (`groupesDuSort`), chacun la Zone d'Effet autour d'une cible à portée,
 *  par la répartition (`jouerLaRepartition`). VDM 07 l.465 */
function designerLesGroupes(get: Get, set: SetFn, caster: Combatant, lancer: LancerDuSort, paliers: { zone: number; range: number }, logLines: EntreeDuJournal[]): void {
  const { spell, res } = lancer;
  const { catalogue: cat, battle, scene } = get();
  const noeud = groupesDuSort(spell.effects);
  const forme = formeDeLaZdE(spell, caster, { zone: paliers.zone, range: 0 }, echelleDe(scene), cat);
  if (!battle || !caster.pos || !noeud || !forme) {
    logLines.push(entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansPlace' }));
    return;
  }
  const { pos } = caster;
  const centres = aPorteeDuLanceur(get, caster, spell, paliers.range).flatMap((c) => (c.pos ? [{ id: c.id, pos: c.pos, altitude: c.altitude }] : []));
  const couverts = Object.fromEntries(centres.map((c) => [c.id,
    occupantsVises(scene, battle.combatants, caster, spell, forme, { centre: { ...c.pos, altitude: c.altitude }, cases: casesDeLaZdE(forme, pos, c.pos, c.pos.z, scene) }, undefined, { now: get().gameTime, sl: res.sl, resistance: res.resistance }, cat, faitsDuLieu(get)).map((v) => v.id)]));
  const opsCtx = ctxDuLancer(get, set, caster, spell, { sl: res.sl, drDOption: lancer.drDOption, duree: lancer.duree, sourceSpell: lancer.sourceSpell });
  jouerLaRepartition({ get, set, target: caster, caster, label: spell.label, opsCtx },
    { noeud: structuredClone(noeud), rang: 1, total: nombreDeDesignations(noeud, opsCtx, caster, cat), ids: centres.map((c) => c.id), groupes: { lancer: structuredClone(lancer), couverts } }, EMPTY_FLOW); // #2097
  logLines.push(...drainPendingLog(get, set).map((e) => e.entree));
}

/** L'étape de la dissipation du Sort `cible` par `lanceur` : tentée par le lanceur et les lanceurs du même Domaine qui ne
 *  lui sont pas hostiles (`soutenuPartners`) et ont encore leur Action, chacun sur sa Caractéristique d'incantation, un
 *  aidant adjacent au jeteur en combat ; ou par la Résistance à la Magie du lanceur que rien ne borne (`resisteSansPortee`),
 *  au dé `impose` ; `seul` : le lanceur sans autre lanceur, `gratuite` sans dépenser d'Action. Qui assiste le jeteur (`assistantsLibres`) le soutient sans être lanceur, et le jet proposé le compte.
 *  LDB 46 l.158-162 ; VDM 02 l.182-184 ; LDB 12 l.187-200 ; ADE3 71 l.11 ; HEPG 42 l.151 ; DPG 34 l.219, l.361 */
export function etapeDeDissipation(get: Get, lanceur: Combatant, cible: Omit<DispellableSpell, 'carriers'>, seul?: { impose: number } | { gratuite: true }): BuiltCascadeStep | undefined {
  const s = get();
  const cat = s.catalogue;
  const battle = s.battle;
  const impose = seul && 'impose' in seul ? seul.impose : undefined;
  const gratuite = !!seul && 'gratuite' in seul;
  const partenaires = !seul ? soutenuPartners(lanceur, acteursEnJeu(s), cat).filter((c) => !battle || aUneActionADonner(battle, c)) : [];
  const membres = [lanceur, ...partenaires];
  const voie: VoieDeDissipation = impose === undefined ? (c) => voieDuContreSort(c, cat, true) : () => RESISTANCE_A_LA_MAGIE;
  const sort = entreeDe('spells', cible.spellId, cat);
  const domaine = sort && domaineAssocie(sort, cat);
  const montee = monoStep({
    id: idDansLaSequence(get, DISSIPATION_KIND), kind: DISSIPATION_KIND, label: dataLabel(cible.label), difficulty: 'intermediaire', contexte: 'dissipation', ...(domaine ? { domaine } : {}),
    stake: stakeRef('flux', 'dissipation-test', { values: { ni: cible.ni } }, cat),
    groupe: {
      membres,
      sansAidantPropose: true,
      soutiens: (jeteur, sujet) => [...membres, ...assistantsLibres(s, jeteur, sujet).filter((c) => !membres.some((m) => m.id === c.id))],
      eligible: (aidant, jeteur, sujet) => (assiste(jeteur, aidant, sujet) || (!!voie(aidant).skill && !!voie(jeteur).skill && soutenuPartners(jeteur, [aidant], cat).length > 0)) && (adjacentAuMeneur(s, jeteur, sujet, cat)?.(aidant) ?? true),
      tenter: (c) => peutDissiper(c, cat, true),
    },
    test: voie,
    ligne: { surLeDR: (jeteur) => lignesDuTestDeMagie(jeteur, 'dissipation', 'toujours', { env: magieDuLieu(s, jeteur) }, cat) },
    extendedDrTarget: cible.ni,
    meta: { lanceur: lanceur.id, sort: cible.spellId, lanceurDuSort: cible.casterId, libelle: cible.label, source: entiteDAction('dissipation-sort'), ...(gratuite ? { sansAction: true } : {}) },
    ...(gratuite ? {} : { annulable: {} }),
  }, cat);
  const etape = montee && impose !== undefined ? { ...montee, deImpose: impose } : montee;
  const candidats = gratuite ? null : candidatsDeLEtape(etape);
  const jeteur = membres.find((c) => c.id === etape?.actorId);
  if (!etape || !candidats || !jeteur) return etape;
  const composer = (ids: readonly string[]) => composerLeJet(candidats, ids, (id) => porteurParId(s, id));
  const jet = composer([jeteur.id, ...aidesAdmises([jeteur.id], assistantsLibres(s, jeteur, voie(jeteur)).map((c) => c.id), composer)]);
  return 'refus' in jet ? etape : avecLaLigneDe(etape, jet);
}

/** L'étape d'un Round de Test étendu de Focalisation de `spell` par `lanceur`, vers le NI du Sort sans sa réserve
 *  (`niSansFocalisation`) : sa valeur (`focalisationValue`), son contexte (`jetNaturelDeFocalisation`), et au DR les lignes de tout
 *  jet (`lignesDuTestDeMagie`), sous le Domaine où il le lance. Le lanceur jette, que seul
 *  soutient qui l'assiste (`assiste`) et a encore son Action. `undefined` quand
 *  la porte des jets la refuse (`monoStep`). Lue par `focaliserLeSort` après le verdict `refusDeFocalisation`, et par le tour
 *  de l'IA. Le Test d'un Rituel `rituel` vise son NI, ne s'annule pas, fait passer son Round (`TIME_COST.combatRound`) et
 *  rend la main à sa boucle. LDB 46 l.128-132, l.179-190 ; LDB 10 l.19 ; ADE3 71 l.11 ; CRB 024 l.58-63 ; VDM 02 l.129-141, l.777 */
export function etapeDeFocalisation(get: Get, lanceur: Combatant, sort: SpellData & Pick<SpellLike, 'canal'>, { id = idDansLaSequence(get, FOCALISATION_KIND), rituel }: { id?: string; rituel?: RituelEnCours } = {}): BuiltCascadeStep | undefined {
  const s = get();
  const cat = s.catalogue;
  const spell = auDomaineDeFocalisation(lanceur, sort, cat);
  const skill = garanti(focalisationTestee(lanceur, spell, cat), lanceur.id, 'Compétence Focalisation du lanceur');
  const { sea, env, mods, sources } = jetNaturelDeFocalisation(s, lanceur, spell, cat, true, rituel);
  const ni = garanti(niSansFocalisation(spell, lanceur, env, cat, rituel?.niMods), spell.id, 'NI du Sort focalisé');
  const ctx = { spell, sea, env };
  const contrecoups = castPenaltyLine(lanceur, 'focalisation', undefined, cat, skill.spec);
  return monoStep({
    id, kind: FOCALISATION_KIND, label: dataLabel(spell.label), difficulty: 'intermediaire',
    test: { skill, characteristic: castingCharKey(lanceur, { skill }, cat) },
    groupe: {
      membres: [lanceur], impose: lanceur,
      valeurEtrangere: focalisationValue(lanceur, skill, cat), dansLaValeur: () => (contrecoups ? [contrecoups] : []),
      soutiens: (jeteur, sujet) => assistantsLibres(s, jeteur, sujet),
    },
    ligne: { ...(sources.length ? { sources: () => sources } : {}), surLaCible: mods, surLeDR: () => lignesDuTestDeMagie(lanceur, 'focalisation', 'toujours', ctx, cat) },
    stake: stakeRef('flux', 'focalisation-test', { values: { ni } }, cat),
    domaine: domaineDuLancement(lanceur, spell, cat), ...duChaos(spell, cat),
    extendedDrTarget: ni,
    meta: { sort: spell.id, ...domaineDe(spell), ...(sort.canal ? { canal: sort.canal } : {}), source: entiteDAction('focalisation'), ...(rituel ? { apresSuite: [{ verbe: 'avancerHorloge', minutes: TIME_COST.combatRound }, { verbe: 'poursuivreLeRituel', rituel, etape: 'tour' }] } : {}) },
    ...(rituel ? {} : { annulable: {} }),
  }, cat);
}

/** Le Domaine de l'étape courante de Focalisation devient `domaine`, ou son Vent, si `domaine` est un canal ouvert au Sort
 *  (`canauxOuverts`) : l'étape se refait avec lui, à son id. HEPG 35 l.29 ; EDOC 13 l.416 */
export function poserLeDomaineDeFocalisation(get: Get, set: SetFn, domaine: string): void {
  const pc = get().pendingCascade;
  const etape = pc?.participants[pc.cursor];
  const lanceur = etape?.kind === FOCALISATION_KIND ? actorIn(get(), etape.actorId ?? '') : undefined;
  if (!pc || !etape || !lanceur) return;
  const { canal: _canal, ...meta } = etape.meta ?? {};
  const choix = canauxOuverts(lanceur, { id: String(meta.sort) }).includes(domaine) ? { canal: domaine } : { domaine };
  const refaite = etapeDeFocalisation(get, lanceur, sortDeLaFocalisation({ meta: { ...meta, ...choix } }, get().catalogue), { id: etape.id });
  if (refaite) poserLaCourante(get, set, refaite);
}
