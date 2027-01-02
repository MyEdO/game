import type { Id } from '../../data/schemas/grammaire/ref';
import { nomDe } from '../../engine/nom';
import type { SansMarqueNonAffichable } from '../../i18n/playerText';
import type { BattleState } from '../etatDeBataille';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Get, Set as SetFn } from '../flowTypes';
import type { IdDIntimidation } from '../designations';
import type { DecisionDeCritique } from '../pendings/critique';
import type { SouffleAuPoint, MunitionPerdue } from '../pendings/cloture';
import type { ReactionDeBouclier } from '../pendings/test';
import type { SuiteDeCoup, ToucheDeProjectile } from '../pendings/coup';
import type { QueueDuCoup } from '../pendings/suiteDuCoup';
import type { Combatant, HitLocation, Weapon, EffectSource } from '../../engine/types';
import { evDuGeste, journaliser, prolonger } from '../combatLog';
import type { CombatEvent } from '../combatLog';
import { t as tr } from '../../i18n';
import { entreeDeFait, nomDeSource, sourceDuLot } from '../../engine/faits';
import { fortuneMax, varierLaReserve, varierLIndice } from '../../engine/talentEffects';
import type { Applique } from '../../engine/faits';
import { DIR8_DELTA, DIR8_ORDER } from '../../geometry/dir8';
import type { Dir8 } from '../../geometry/dir8';
import type { AttackResult } from '../../engine/modeDeCombat';
import { defenseTestOf } from '../../engine/modeDeCombat';
import { rateSurLocalisationAbsente } from '../../engine/toucheResolue';
import { armeADesarmer } from '../../engine/combat';
import { clearEngagementOf } from '../../engine/engagement';
import { dir8Schema } from '../../data/schemas/grammaire/valeurs/enums';
import { adversairesEngages } from './surnombre';
import { jouerLIssueDuTest } from '../declenchement';
import { agressionDe, enfreint } from '../infraction';
import { contreSurDefenseGagnee, contresEpuisees, esquiveDegage } from '../../engine/combatFeatures/dispatch';
import { formeDuMur } from '../../engine/magic';
import type { FormeDeZdE } from '../../engine/magic';
import { caseOuSeTient } from '../visionState';
import { valeurSansTirage } from '../../engine/formule';
import type { DrsDuCtx } from '../../engine/formule';
import type { Duration } from '../../engine/duration';
import { applyOps } from '../../engine/ops';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../../engine/ops/contexte';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { ECHEC_SANS_JET, isDoubleRoll } from '../../engine/tests';
import { blessuresDeLaRangee, jeuDeCritique } from '../../engine/critical';
import { critiqueDie } from '../../data/schemas/catalogue/criticals';
import { caracteristiquesDeDefense } from '../../engine/skillCombatApps';
import { deSansFenetre } from '../testSansFenetre';
import { dataLabel } from '../../data/schemas/dataLabel';
import { isStructure } from '../../engine/structures';
import { tientLeTour, porteurParId, corpsDuCouple } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { distanceDeDispersion } from '../../engine/scatter';
import { touchActors } from '../combatOrParty';
import { campOf, estUnHeros } from '../../engine/relations';
import { bouclierDeLaDefense, casesDeLaPoussee, reactionsDuBouclier } from './porteBouclier';
import { isOutOfAction, poserLEtat, taireLaParole } from '../../engine/poseDesEtats';
import { finDEffet, removeActiveEffects } from '../../engine/conditions';
import { hasActiveFlag } from '../../engine/activeFlags';
import {
  portesJumelles,
  entreeDeZone,
  clampZoneTiles,
  resolveZoneMeters,
  casesDeLaZdE,
  zoneCovers,
  zoneHorsCombat,
  zonesEnJeu,
  sansLesVapeursChassees,
  structuresDesZones,
  zoneTargets,
  poseurDeLaZone,
  prisesDuRound,
  solPose,
  solsDesZones,
} from '../monde/zones';
import type { BattleZone, PoseDeZone, VortexDeZone } from '../monde/zones';
import { jouerLaPriseDeZone } from './testsSubis';
import { issueDeTest } from '../../engine/issueDeTest';
import { armeSousLaConsequence } from '../../engine/weaponDamage';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { hauteurDe } from '../monde/scene';
import { poserLesSols } from '../monde/sceneDeLaPartie';
import type { SolPose } from '../monde/sceneDeLaPartie';
import { echelleDe } from '../../geometry/grid';
import { placeCombatant, placerLeCouple, terrainSousLeCorps } from '../monde/spawn';
import { corpsQuiRecule, mountMovement, mountOf, desengagerLeCouple } from '../mount';
import { vehiculeDeBord } from '../monde/shipPostes';
import { refreshAllDefendedPsych, clearPsychOf, PSY } from '../../engine/psychology';
import { pushAway } from '../monde/projection';
import type { Pt } from '../monde/path';
import { porteeEnCases } from '../../engine/grid';
import { bus, EVT } from '../bus';
import { moveEnv } from '../monde/combatGeometry';
import { displaceSmaller, applyZoneCrossings, ecrireLesZones, subirLaPerteDuSol, tomberOuSePoser } from '../combatPlacement';
import { enfilerAuJournal, revealPurpose } from '../effets/journal';
import { comptePorteursDeSuite, confierLaSuite } from '../effets/suites';
import { crochetDuSol } from '../objetsAuSol';
import { cesserDeCraindre, FUITE_DE_QUI_OBEIT, noterLInfluence } from '../../engine/influence';
import { fearsBy } from '../../engine/skillCombatApps';
import type { IssueDInfluence } from '../../engine/influence';
import { aiDriven, defenseSurfaced } from '../netOwnership';
import { tenuParUnHumain } from '../sieges';
import { reveiller } from './reveil';
import { pushStep } from '../cascade';
import { APRES_COUP } from '../pendings/suiteDuCoup';
import { worldStep } from '../etapesSansTest';
import { pushChoice } from '../rollSeam';
import { designeGaranti } from '../ligneDeJet';
import { entreeDeSansObjet } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { ouvrirLaDispersion, franchirLesPortes } from './crochets';
import { zoneDeLOp, expulserDeLaZone, solDeLOp } from './zoneDuSort';
import { hauteurDeLargage } from './arme';
import { destinEnAttente } from './hitModifiers';
import { porteursDuDeplacement } from './tourPilote';

/** Les liens de bataille d'une cible hors de combat, levés : LDB 13 ; l'Amour re-mesuré (LDB 21 l.75) ; sa parole tue (LDB 10 l.95) ; rend les sorties de
 *  Psychologie, à écrire par l'appelant. */
export function delierLeHorsDeCombat(get: Get, cible: Combatant): Applique {
  const battle = get().battle;
  if (!battle || !isOutOfAction(cible, get().catalogue)) return [];
  clearEngagementOf(battle.combatants, cible.id);
  const sorties = [...clearPsychOf(battle.combatants, cible.id, get().catalogue), ...taireLaParole(battle.combatants, cible.id, get().catalogue)];
  refreshAllDefendedPsych(battle.combatants);
  return sorties;
}

/** Le journal d'un coup appliqué : sous bataille, son `battle.log`, Action scellée selon `acted` ;
 *  hors bataille, `journaliser` puis `touchActors` (le groupe muté en place). */
export function journaliserLeCoup(get: Get, set: SetFn, battle: BattleState | null, lignes: CombatEvent[], acted: boolean): void {
  if (battle) set({ battle: { ...battle, acted: acted || battle.acted, action: null, log: prolonger(get(), battle.log, lignes) } });
  else {
    journaliser(get, set, lignes.map((l) => l.entree));
    set(touchActors(get()));
  }
}

/** Les décisions de fenêtre qu'une touche de Projectile laisse à sa cible quand elle en change. LDB 85 l.98 ; CRB 025 l.25 */
export const SANS_DECISION = { critiques: undefined, sauvegarde: undefined, destin: undefined, absorption: undefined, amorti: undefined } satisfies Partial<ToucheDeProjectile>;

/**
 * CE QUI FAIT DE CE COUP CE COUP, à son application.
 */
export interface ApplicationDuCoup {
  /** Les Blessures critiques du coup déjà tranchées à leur fenêtre, dans l'ordre (#1426 ; LDB 63 l.30) —
   *  posées par la seule reprise de la fenêtre. */
  critiques?: readonly DecisionDeCritique[];
  /** CE QUE L'APPELANT FERA APRÈS CE COUP (#1508) — les drapeaux qui font de ce coup CE coup (Avantage
   *  différé du Maniement de deux armes, Empoignade) et ce qui reste à jouer derrière lui (maillon de
   *  balayage, attaque gratuite, réaction de Porte-Bouclier). Donnée d'ENTRÉE : toute fenêtre ouverte
   *  ici l'emporte dans sa charge et la rend à la reprise, si bien qu'une fenêtre de plus ne la perd pas. */
  suite: SuiteDeCoup;
  /** Celui que le tir frappe à la place de la cible visée (`victimeDuTir`) : il reçoit la touche, la cible visée garde
   *  les suites de sa défense (`jouerLaDefenseVisee`). LDB 14 l.114 ; CRB 036 l.203 */
  victime?: Combatant;
}

/** `suite` telle que la reçoit la victime d'un tir dont la cible visée `cible` s'est défendue : la réaction et la Riposte
 *  déclarées, puis l'enchaînement, partent avec l'échange visé `vise`. LDB 14 l.114 */
export function suiteSurLaVictime(attacker: Combatant, cible: Combatant, weapon: Weapon, vise: AttackResult, { reaction, riposte, enchainement, ...suite }: SuiteDeCoup): SuiteDeCoup {
  const deLaDefense: SuiteDeCoup = { passe: suite.passe, ...(reaction ? { reaction } : {}), ...(riposte != null ? { riposte } : {}), ...(enchainement ? { enchainement } : {}), volee: { restantes: 0 } };
  return { ...suite, enchainement: { mode: 'defenseVisee', queue: { attackerId: attacker.id, targetId: cible.id, weapon, res: vise, suite: deLaDefense, depuis: 'oupsDefenseur' } } };
}

/** Chez tous les combattants, ce que l'action `actionId` d'`auteur` y tient prend fin : sa Peur, et l'interdit de l'attaquer.
 *  LDB 09 l.108, l.219, l.287 */
export function leverLEffetDeLAction(get: Get, auteur: Combatant, actionId: Id<'action'>): EntreeDuJournal[] {
  const { battle, catalogue: cat } = get();
  if (!battle) return [];
  const sortie: Applique = [];
  for (const c of battle.combatants) {
    const leves = removeActiveEffects(c, (e) => e.detournement?.de === auteur.id && e.source?.kind === 'action' && e.source.id === actionId, sortie, cat);
    sortie.push(...leves.map((e) => finDEffet(c, e)));
  }
  return [...opsDeLAction(get, battle, battle.combatants, { op: 'endPsych', psychType: { id: PSY.peur }, sourceId: auteur.id, cause: { id: actionId } }, auteur, actionId), ...sortie];
}

/** L'essai de l'influence `actionId` d'`auteur` sur `cibles`, d'issue `issue` : gagné, elles ne l'attaquent plus de ce Round ;
 *  perdu, plus personne n'en est détourné. Couture UNIQUE de l'action et de la défense. LDB 09 l.105-108, l.219 ; LDB 12 l.160 */
export function jouerLInfluence(get: Get, battle: BattleState, auteur: Combatant, actionId: Id<'action'>, cibles: readonly Combatant[], issue: IssueDInfluence): EntreeDuJournal[] {
  noterLInfluence(auteur, actionId, issue);
  if (issue === 'gagne') return opsDeLAction(get, battle, cibles, { op: 'detourneDeLAuteur' }, auteur, actionId, 1);
  return issue === 'perdu' ? leverLEffetDeLAction(get, auteur, actionId) : [];
}

/** `auteur` rate un Test ultérieur contre ceux que son action `actionId` effraie : tous cessent de le craindre, et il ne les
 *  reprend qu'à un prochain Round (`cesserDeCraindre`). LDB 09 l.287 */
export function cesserDEffrayer(get: Get, battle: BattleState, auteur: Combatant, actionId: Id<'action'>): EntreeDuJournal[] {
  for (const c of battle.combatants) if (fearsBy(c, auteur, actionId)) cesserDeCraindre(c, auteur, actionId);
  return leverLEffetDeLAction(get, auteur, actionId);
}

/** L'op `op` de l'action `actionId` de `auteur`, appliquée à chacune des `cibles`, pour `rounds` Rounds quand l'action les
 *  borne : la pose d'Intimider, de Dresser et de l'Emprise, la levée de leur Peur. LDB 09 l.204, l.217, l.287 */
export const opsDeLAction = (get: Get, battle: BattleState, cibles: readonly Combatant[], op: GameOp, auteur: Combatant, actionId: string, rounds?: number): EntreeDuJournal[] =>
  opDeLaSource(get, battle, cibles, op, auteur, { kind: 'action', id: actionId }, { ...(rounds !== undefined ? { defaultDurationRounds: rounds } : {}), label: nomDe(auteur) });

/** L'op `op` de `auteur`, appliquée à chacune des `cibles` au nom de `source`. */
export function opDeLaSource(get: Get, battle: BattleState | null, cibles: readonly Combatant[], op: GameOp, auteur: Combatant, source: OpsCtx['source'], reste: Pick<OpsCtx, 'label' | 'defaultDurationRounds' | 'armeVisee' | 'onLacher' | 'resolveTrapping'> = {}): EntreeDuJournal[] {
  const cat = get().catalogue;
  return cibles.flatMap((c) => applyOps(c, [op], { ...reste, source, idNeuf: get().forgerUnId, auteurId: auteur.id, tourDeLAuteur: !!battle && tientLeTour(battle, auteur.id), catalogue: cat }));
}

/** L'ordre `ordre` de l'action `action` de `mover` : ceux des `cibles` qui cèdent lâchent leur arme ou prennent la fuite ; à son
 *  Test raté, `tenu` faux, ceux que son Intimidation effrayait ne le craignent plus (`leveSurEchec`). LDB 09 l.207, l.287 */
export function jouerLOrdre(get: Get, set: SetFn, battle: BattleState, mover: Combatant, action: IdDIntimidation, ordre: NonNullable<EntreeDuDataset<'regles'>['ordre']>, cibles: readonly Combatant[], tenu: boolean): EntreeDuJournal[] {
  const cat = get().catalogue;
  const leve = entreeDe('skills', ordre.skill.id, cat)?.combatSubstitute?.leveSurEchec;
  if (!tenu) return leve ? cesserDEffrayer(get, battle, mover, leve.id) : [];
  const source = { kind: 'action' as const, id: action };
  const sol = crochetDuSol(get, set);
  return cibles.flatMap((c) => {
    if (ordre.effet === 'fuir') return opDeLaSource(get, battle, [c], FUITE_DE_QUI_OBEIT, mover, source, { label: nomDe(mover) });
    const armeVisee = armeADesarmer(c, sol.resolveTrapping, cat);
    return armeVisee ? opDeLaSource(get, battle, [c], { op: 'disarm' }, mover, source, { label: nomDe(mover), armeVisee, ...sol }) : [];
  });
}

/** Attaquer un allié lève de `auteur` le plafond qui tenait jusqu'à sa trahison (`ActiveEffect.regainDeFortune`), et lui rend toute sa
 *  Chance à `rendTout`, une fois : la tentation reste, pour le Destin (`destinDeLaTrahison`). CRB 070 l.206 ; LDB 46 l.79 */
export function leverParLaTrahison(get: Get, set: SetFn, auteur: Combatant, cible: Combatant): void {
  if (auteur.id === cible.id || cible.dead || campOf(auteur) !== campOf(cible)) return;
  const sortie: Applique = [];
  const leves = removeActiveEffects(auteur, (e) => e.regainDeFortune?.jusqua === 'intermedeOuTrahison' && e.regainDeFortune.plafond !== undefined, sortie, get().catalogue);
  const tentations = (auteur.activeEffects ?? []).flatMap(({ regainDeFortune: r }) => (r?.rendTout ? [r] : []));
  for (const r of tentations) delete r.rendTout;
  const manque = tentations.length ? fortuneMax(auteur, get().catalogue) - (auteur.fortune ?? 0) : 0;
  const regain = manque > 0 ? varierLaReserve(auteur, 'fortune', manque, get().catalogue) : null;
  if (leves.length || regain) enfilerAuJournal(get, set, [...leves.map((e) => finDEffet(auteur, e)), ...sortie, ...(regain ? [entreeDeFait(auteur, regain)] : [])], auteur.id);
}

/** Le Point de Destin que gagne `auteurId`, tenté de trahir (`ActiveEffect.regainDeFortune` sans plafond), quand `victime`, un autre
 *  Personnage, vient d'en perdre un par sa faute. LDB 46 l.79 ; VDM 10 l.263 */
export function destinDeLaTrahison(get: Get, auteurId: string | null | undefined, victime: Combatant): Applique {
  const auteur = auteurId == null || auteurId === victime.id || !estUnHeros(victime) ? undefined : porteurParId(get(), auteurId);
  if (!auteur?.activeEffects?.some((e) => e.regainDeFortune?.jusqua === 'intermedeOuTrahison' && e.regainDeFortune.plafond === undefined)) return [];
  return varierLIndice(auteur, 'fate', 1, get().catalogue).map((fait) => entreeDeFait(auteur, fait));
}

/** L'issue du Test de défense de `target`, que ses effets lisent ; celle d'un coup que son Destin peut éviter attend son choix.
 *  MSRC 56 l.9 ; LDB 17 l.32, l.81 */
export function issueDeLaDefense(get: Get, set: SetFn, target: Combatant, res: AttackResult): EntreeDuJournal[] {
  const { defenderDetail: parade } = res;
  const cat = get().catalogue;
  const jet = hasActiveFlag(target, 'maladresseIgnoree') ? ECHEC_SANS_JET : parade;
  return jet && parade?.mode ? jouerLIssueDuTest(get, target, { issue: issueDeTest(jet, { gagne: parade.success, net: parade.sl }, cat), de: parade.roll, jet: { porteur: target.id, teste: designeGaranti(defenseTestOf(target, parade.mode, res.parryWeapon, parade.competenceSubstituee, cat), target.id), enDefense: true }, ...(!res.hit ? { oppose: 'gagne' as const } : destinEnAttente(get(), target.id)?.source === 'hit' ? {} : { oppose: 'perdu' as const }), set }) : [];
}

/** La défense Critique de `defenseur` par une Caractéristique donne à `attaquant` autant d'États que la Blessure tirée à la tête fait perdre de
 *  Blessures (op `defenseParCaracteristique`). VDM 67 l.19 */
export function effroiDeLaDefense(get: Get, attaquant: Combatant, defenseur: Combatant, { defenderDetail: jet }: AttackResult): Applique {
  const cat = get().catalogue, carac = jet?.competenceSubstituee?.id === undefined ? jet?.competenceSubstituee?.characteristic : undefined;
  if (!jet || !carac || !jet.success || !isDoubleRoll(jet.roll) || attaquant.dead) return [];
  const op = caracteristiquesDeDefense(defenseur, attaquant, cat).find((o) => o.characteristic === carac && o.etat);
  if (!op?.etat) return [];
  const jeu = jeuDeCritique(false, cat);
  return poserLEtat(attaquant, op.etat.id, blessuresDeLaRangee(jeu, 'tete', deSansFenetre(critiqueDie(jeu, 'tete', cat)), cat), cat, { auteur: defenseur.id });
}

/** L'échange contre la cible visée d'un tir qui a dévié dans la mêlée ; absent pour tout autre coup. LDB 14 l.114 */
export const echangeDevie = ({ echangeVise, incidents }: Pick<AttackResult, 'echangeVise' | 'incidents'>): AttackResult['echangeVise'] =>
  incidents?.some((i) => 'reussiteDueAuBonus' in i) ? undefined : echangeVise;

/** Le souffle `s` éclate où la Dispersion le porte depuis la case `vers`, d'au plus `plafondM` mètres.
 *  LDB 14 l.140-149 ; DPG 27 l.115-117 */
export function disperserLeSouffle(set: SetFn, attacker: Combatant, s: SouffleAuPoint, vers: Pt, plafondM: number, cat: Catalogue): void {
  ouvrirLaDispersion(set, {
    depuis: attacker.pos ?? vers, vers, distance: distanceDeDispersion(cat), unite: 'm', plafondM,
    chute: { genre: 'explosion', ...s },
  }, cat);
}

/** La bombe qui vient d'éclater en `centre` rebondit une fois, si sa pièce le dit (`rebond`). DPG 27 l.117 */
export function rebondir(get: Get, set: SetFn, attacker: Combatant, s: SouffleAuPoint, centre: Pt): void {
  const { battle, catalogue: cat } = get();
  const rebond = entreeDe('siegeEngines', s.arme.trappingId, cat)?.rebond;
  if (rebond && !s.rebond && battle && !battle.over) disperserLeSouffle(set, attacker, { ...s, arme: armeSousLaConsequence(s.arme, rebond), rebond: true }, centre, hauteurDeLargage(attacker) / 2, cat);
}

/** L'après-coup `q` passé à son temps suivant, le dernier restant le dernier. */
export const apresLeTemps = (q: QueueDuCoup): QueueDuCoup => ({ ...q, depuis: APRES_COUP[APRES_COUP.indexOf(q.depuis) + 1] ?? q.depuis });

/** Le reste de la volée `q`, son projectile suivant tiré, ou perdu pour la cible `epargnee`, qu'aucun autre ne vise plus. */
export const voleeEntamee = (q: QueueDuCoup, epargnee?: string): QueueDuCoup => {
  const { restantes = 0, epargnees = [] } = q.suite.volee ?? {};
  const toutes = epargnee === undefined ? epargnees : [...epargnees, epargnee];
  return { ...q, suite: { ...q.suite, volee: { restantes: restantes - 1, ...(toutes.length ? { epargnees: toutes } : {}) } } };
};

/** Ouvre le dé qui dit si la munition magique `perdue`, tirée par `tireur` et qui a manqué sa cible, se retrouve intacte.
 *  ADE II 21 l.276 */
export function ouvrirLaRecuperationDeMunition(get: Get, set: SetFn, tireur: Combatant, perdue: MunitionPerdue): void {
  const { scene, catalogue: cat } = get();
  const { chance, chanceSurSolDefavorable, solsDefavorables } = garanti(entreeDe('regles', 'recuperation-de-munition-magique', cat)?.recuperationDeMunition, 'recuperation-de-munition-magique', 'chance de retrouver une munition magique');
  const sol = scene ? terrainSousLeCorps(scene, perdue.pos, cat) : undefined;
  pushStep(set, (index) => worldStep({
    id: `recuperationDeMunition-${tireur.id}-${index}`, kind: 'recuperationDeMunition', actorId: tireur.id, icon: 'objet/arme',
    label: tr('step.recuperationDeMunition', { item: perdue.objet.label }),
    cible: solsDefavorables.some((t) => t === sol) ? chanceSurSolDefavorable : chance,
    verdict: { reussite: tr('seuil.munitionRetrouvee'), echec: tr('seuil.munitionPerdue') },
    meta: { differeLaSuite: true, munitionPerdue: perdue },
  }), revealPurpose('sequence', false));
}

/** Accorde les sols de la scène aux zones en jeu (`solsDesZones`), les poses permanentes `neuves` en plus, et y repose les corps dont
 *  le sol change ; ceux des zones `finies` le perdent (`subirLaPerteDuSol`), celui qu'une illusion réservait à ses dupes compris, et leurs
 *  Structures avec (`structuresDesZones`). VDM 27 l.78 ; VDM 51 l.154 */
export function accorderLesSols(get: Get, set: SetFn, finies?: readonly BattleZone[], neuves: readonly SolPose[] = []): void {
  const { scene, battle, catalogue: cat } = get();
  if (battle) battle.combatants = structuresDesZones(battle.combatants, zonesEnJeu({ battle }), scene, cat);
  if (!scene) return;
  for (const z of finies ?? []) if (battle && z.sol && z.qui) {
    const caster = poseurDeLaZone(z, battle.combatants);
    const portes = battle.combatants.filter((c) => !isStructure(c) && !c.dead && zoneCovers(z, c, scene, cat) && zoneTargets(z, c, caster, cat));
    subirLaPerteDuSol(get, set, poserLesSols(scene, [...(scene.solsPoses?.poses ?? []), solPose(z.sol, z.tiles)]), portes.map((c) => ({ c, pos: { ...c.pos! } })));
  }
  const accordee = solsDesZones(scene, zonesEnJeu({ battle, scene }));
  const apres = neuves.length ? poserLesSols(accordee, [...(accordee.solsPoses?.poses ?? []), ...neuves]) : accordee;
  if (apres === scene) return;
  set({ scene: apres });
  const corps = (battle?.combatants ?? []).flatMap((c) => (c.pos && !isStructure(c) ? [{ c, pos: { ...c.pos } }] : []));
  for (const { c, pos } of corps)
    if (hauteurDe(scene, pos) !== hauteurDe(apres, pos) || terrainSousLeCorps(scene, pos, cat) !== terrainSousLeCorps(apres, pos, cat)) placeCombatant(c, apres, pos, cat, battle);
  if (finies) subirLaPerteDuSol(get, set, scene, corps);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Qui déplace ou bouscule `c` le réveille (`reveiller`), au journal. LDB 47 l.275 */
export function reveillerAuContact(get: Get, set: SetFn, c: Combatant): void {
  const lignes = reveiller(get, set, c, { par: 'contact' });
  if (lignes.length) journaliser(get, set, lignes, 'etat', { actorId: c.id });
}

/** Pose `c` et les corps qu'il emmène (`placerLeCouple`) où sa projection `recul` (`pushAway`, `pullToward`) l'arrête,
 *  dégage les plus petits sous lui au pied d'une chute (`displaceSmaller`), leur fait traverser les zones de son chemin, puis
 *  fait tomber chacun de son couple (`tomberOuSePoser`) ; rend si le corps a bougé et si une étape attend. Un corps que la scène porte
 *  (`porteParLaScene`) ne bouge pas. LDB 14 l.177 ; LDB 15 l.80 ; LDB 85 l.373-374 ; CRB 021 l.109 */
export function poserLeRecul(get: Get, set: SetFn, c: Combatant, recul: { dest: Pt; chemin: Pt[]; chute?: number }, allure?: 'repousse'): { bouge: boolean; attend: boolean } {
  reveillerAuContact(get, set, c);
  const { battle, scene, catalogue: cat } = get();
  const corps = battle && corpsQuiRecule(battle.combatants, c);
  if (!battle || !scene || !corps?.pos) return { bouge: false, attend: false };
  const porteurs = comptePorteursDeSuite(get()), depart = { ...corps.pos };
  if (!placerLeCouple(battle, scene, c, recul.dest, cat)) return { bouge: false, attend: false };
  if (recul.chute !== undefined) displaceSmaller(get, set, corps);
  for (const id of porteursDuDeplacement(battle, c)) bus.emit(EVT.ANIM_MOVE, { id, path: [depart, { ...recul.dest }], allure });
  applyZoneCrossings(get, set, c, depart, recul.chemin);
  franchirLesPortes(get, set, c, recul.chemin);
  if (recul.chute !== undefined) for (const { id } of corpsDuCouple(battle, c)) {
    const tombant = porteurParId(get(), id);
    if (tombant && !tombant.dead) tomberOuSePoser(get, set, tombant, recul.chute);
  }
  bus.emit(EVT.SCENE_DIRTY);
  return { bouge: true, attend: comptePorteursDeSuite(get()) > porteurs };
}

/** Les places où l'Esquive de `esquiveur` contre `attaquant` peut l'écarter, par sens de boussole : au plus
 *  `casesDeLaPoussee`, plus loin de l'attaquant, la plus éloignée d'abord, avec le chemin qui y mène, arrêté au bord d'où
 *  `pushAway` le ferait tomber ; aucune à qui tient une station d'un véhicule (`vehiculeDeBord`). CRB 021 l.616 */
export function ecartsDeLEsquive(get: Get, attaquant: Combatant, esquiveur: Combatant): { sens: Dir8; dest: Pt; chemin: Pt[] }[] {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return [];
  const corps = mountOf(battle, esquiveur) ?? esquiveur;
  const depart = corps.pos;
  if (!depart || !attaquant.pos || vehiculeDeBord(battle.combatants, esquiveur, cat) || isOutOfAction(esquiveur, cat) || mountMovement(battle, esquiveur, echelleDe(scene), cat) <= 0) return [];
  const pas = esquiveDegage(esquiveur, cat);
  if (!pas) return [];
  const foe = attaquant.pos;
  const env = moveEnv(scene, battle, corps, cat);
  const distance = (p: Pt) => Math.hypot(p.x - foe.x, p.y - foe.y);
  return DIR8_ORDER.flatMap((sens) => {
    const r = pushAway(scene, DIR8_DELTA[sens], depart, casesDeLaPoussee(pas.metres, scene), env, cat);
    const chemin = r.chute === undefined ? r.chemin : r.chemin.slice(0, -1), dest = chemin[chemin.length - 1];
    return chemin.length && distance(dest) > distance(depart) ? [{ sens, dest, chemin }] : [];
  }).sort((a, b) => distance(b.dest) - distance(a.dest));
}

/** Pose `esquiveur` à la place de son écart (`ecartsDeLEsquive`) et le dégage de tous ses adversaires, dont `attaquant`,
 *  sans attaque gratuite. CRB 021 l.616 */
export function ecarterLEsquiveur(get: Get, set: SetFn, attaquant: Combatant, esquiveur: Combatant, { dest, chemin }: { dest: Pt; chemin: Pt[] }): void {
  const { battle, scene, catalogue: cat } = get();
  const corps = battle && (mountOf(battle, esquiveur) ?? esquiveur);
  if (!battle || !scene || !corps?.pos) return;
  const depart = { ...corps.pos };
  for (const f of adversairesEngages({ active: esquiveur, battle }, cat)) desengagerLeCouple(battle, esquiveur, f);
  placerLeCouple(battle, scene, esquiveur, dest, cat);
  for (const id of porteursDuDeplacement(battle, esquiveur)) bus.emit(EVT.ANIM_MOVE, { id, path: [depart, { ...dest }] });
  applyZoneCrossings(get, set, esquiveur, depart, chemin);
  franchirLesPortes(get, set, esquiveur, chemin);
  journaliser(get, set, [], 'deplacement', { extra: [evDuGeste('deplacement', { id: esquiveur.id, nom: nomDe(esquiveur) }, { verbe: 'seDesengager', voie: 'esquive', cible: { id: attaquant.id, nom: nomDe(attaquant) }, reussi: true })] });
  bus.emit(EVT.SCENE_DIRTY);
}

/** L'après-coup d'une Esquive réussie de `target` contre `attacker` : l'écart (`ecartsDeLEsquive`) offert au joueur (étape
 *  `ecartDeLEsquive`), pris au plus loin par l'IA. `true` quand l'étape attend. CRB 021 l.616 */
export function proposerLEcart(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup, suivant: QueueDuCoup): boolean {
  if (q.res.hit || rateSurLocalisationAbsente(q.res) || q.res.defenderDetail?.mode !== 'esquive' || !esquiveDegage(target, get().catalogue)) return false;
  const ecarts = ecartsDeLEsquive(get, attacker, target);
  if (!ecarts.length) return false;
  if (!tenuParUnHumain(get(), target.id)) {
    ecarterLEsquiveur(get, set, attacker, target, ecarts[0]);
    return false;
  }
  pushChoice(set, (index) => ({
    id: `ecartDeLEsquive-${target.id}-${index}`, kind: 'ecartDeLEsquive', actorId: target.id, icon: 'action/se-desengager',
    label: tr('step.ecartDeLEsquive', { foe: nomDe(attacker) }),
    options: [
      ...ecarts.map(({ sens }) => ({ key: sens, label: tr('step.ecartDeLEsquive.vers', { direction: libelleDeValeur(dir8Schema, sens) }) })),
      { key: 'rester', label: tr('step.ecartDeLEsquive.rester') },
    ],
    defaultChoice: ecarts[0].sens,
    meta: { differeLaSuite: true, esquiveContreId: attacker.id },
  }));
  confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
  return true;
}

/** Ce que la défense d'un coup lit de lui : son arme, son issue, et ce que le défenseur y a déclaré. */
export type DefenseDuCoup = Pick<QueueDuCoup, 'weapon' | 'res'> & { suite: Pick<QueueDuCoup['suite'], 'reaction' | 'riposte'> };

/** La réaction de Porte-bouclier déclarée sur ce coup, son bouclier et le sort de la défense ; la machine n'en prend pas les
 *  Dégâts contre qui le dieu du défenseur protège (`enfreint`), et nul après un Renversement (`res.renverse`). AA 86 l.79, l.93 ; CRB 021 l.592 ; LDB 40 l.25-31 */
export function reactionDeBouclierDeclaree(s: Jeu & Partial<CatalogueDeLaPartie>, attacker: Combatant, target: Combatant, q: DefenseDuCoup): { reaction: ReactionDeBouclier; bouclier: Weapon; gagnee: boolean } | undefined {
  const cat = catalogueDu(s);
  const reaction = q.suite.reaction ?? (defenseSurfaced(s, target) ? undefined
    : reactionsDuBouclier(cat).find((r) => r !== 'degats' || (!q.res.renverse && !enfreint(target, [agressionDe(attacker)], s.gameTime, cat))));
  if (reaction === 'degats' && q.res.renverse) return undefined;
  const bouclier = bouclierDeLaDefense(target, q.res.parryWeapon, cat);
  return reaction && bouclier ? { reaction, bouclier, gagnee: defenseGagneeEnMelee(attacker, target, q.weapon, q.res, cat) } : undefined;
}

/** La frappe passive du défenseur est-elle due sur ce coup ? Test opposé de défense GAGNÉ en mêlée, plafond
 *  du Round non atteint, déclarée quand le porteur la choisit ; la machine n'en choisit aucune contre qui le dieu du
 *  défenseur protège (`enfreint`). LDB 10 l.1030, l.1033 ; LDB 85 l.71 ; LDB 13 l.123 ; LDB 40 l.25-31 ;
 *  #1595 c.6237601266. */
export function riposteDeclaree(s: Jeu & Partial<CatalogueDeLaPartie>, attacker: Combatant, target: Combatant, q: DefenseDuCoup): boolean {
  const cat = catalogueDu(s);
  const { res } = q;
  if (!defenseGagneeEnMelee(attacker, target, q.weapon, res, cat)) return false;
  const contre = contreSurDefenseGagnee(target, res.parryWeapon, cat);
  if (!contre) return false;
  if (contresEpuisees(target, contre) != null) return false;
  return !contre.choisie || (q.suite.riposte !== false && !(aiDriven(s, target) && enfreint(target, [agressionDe(attacker)], s.gameTime, cat)));
}

/** Le Test opposé de défense est-il GAGNÉ en mêlée, les deux camps encore en état de frapper et d'être
 *  frappés ? LDB 13 l.123 ; LDB 12 l.160. */
export function defenseGagneeEnMelee(attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (weapon.type !== 'melee' || res.advantageTo !== 'defenseur' || !res.defenderDetail || res.opposant !== undefined) return false;
  return !isOutOfAction(target, cat) && !isOutOfAction(attacker, cat);
}

/** Pose une zone persistante sur les cases du gabarit. Sans elles, ou plus petit qu'elles, le disque tire son rayon de l'op.
 *  Le Test de traversée tire son enjeu de l'identité de source conservée sur la zone (#1262 V2 L6d). */
export function placeZoneFromOp(get: Get, set: SetFn, caster: Combatant, pose: PoseDeZone, opDeZone: Extract<GameOp, { op: 'zone' }>, label: SansMarqueNonAffichable, duration: Duration, drs: DrsDuCtx, logLines: EntreeDuJournal[], sourceRecue?: EffectSource, domaineLance?: string, location?: HitLocation, vortex?: VortexDeZone): void {
  const { pz, source } = structuredClone({ pz: opDeZone, source: sourceRecue }); // #2097
  const { battle } = get(), ici = caseOuSeTient(get(), caster);
  if (!ici || (!battle && !get().scene)) { logLines.push(entreeDeSansObjet(dataLabel(label), { motif: 'zoneSansPlace' })); return; }
  const { centre } = pose;
  const echelle = echelleDe(get().scene);
  const disque = { kind: 'disque', rayon: porteeEnCases(Math.max(0, valeurSansTirage(pz.radiusM ?? 2, caster, get().catalogue)), echelle) } as const;
  const enSonSein = pz.shape === 'disc' && pz.radiusM !== undefined && pose.forme?.kind === 'disque' && disque.rayon < pose.forme.rayon;
  const forme: FormeDeZdE = enSonSein ? disque : pose.forme ?? (pz.shape === 'wall'
    ? formeDuMur(pz, resolveZoneMeters(garanti(pz.longueurM, 'longueurM', 'longueur du mur'), pz.longueurParDR, caster, drs, get().catalogue), caster, echelle, get().catalogue)
    : disque);
  const tiles = clampZoneTiles((enSonSein ? undefined : pose.cases) ?? casesDeLaZdE(forme, ici, centre, centre.z, get().scene), get().scene?.dimensions);
  const zone: BattleZone = { ...zoneDeLOp(get, caster, pz, label, { tiles, altitude: centre.altitude }, centre, duration, drs, source, domaineLance, location), forme, ...(vortex ? { id: get().forgerUnId('zone'), vortex } : {}) };
  if (pz.expulse) expulserDeLaZone(get, set, zone, centre);
  const posees = pz.jumelle ? portesJumelles(zone, centre, ici, () => get().forgerUnId('zone'), battle?.combatants ?? [], get().scene, get().catalogue) : [zone];
  if (battle) battle.zones = sansLesVapeursChassees([...zonesEnJeu({ battle }), ...posees]);
  else ecrireLesZones(get, set, sansLesVapeursChassees([...zonesEnJeu(get()), ...posees.flatMap((z) => zoneHorsCombat(z, get().gameTime))]));
  accorderLesSols(get, set, undefined, pz.sol?.permanent && pz.sol.apresRounds === undefined ? [solPose(solDeLOp(pz.sol, caster, drs, get().catalogue), tiles)] : []);
  logLines.push(entreeDeZone(zone, 'posee', get().gameTime));
  for (const z of posees) bus.emit(EVT.ANIM_AOE, { de: caster.id, centre: { ...(z.porte?.centre ?? centre) }, tiles: z.tiles, ...(source?.kind === 'sort' ? { sort: source.id, ...(zone.domain ? { domaine: zone.domain.id } : {}) } : {}), ...(pz.rendu ? { rendu: pz.rendu.id } : {}) });
}

/** Le crochet d'`applyOps` qui POSE la zone d'une op `zone` portant sa durée (`OpsCtx.onZone`) : au point
 *  `centreDeZone`, sinon sur la cible ; le poseur est le porteur de l'effet. #4202 */
export function crochetDeZone(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onZone'>> {
  return {
    onZone: (op, rounds, cible, ctx) => {
      const lines: EntreeDuJournal[] = [];
      const ici = caseOuSeTient(get(), cible);
      const centre = ctx.centreDeZone ?? (ici && { ...ici, altitude: cible.altitude });
      if (!centre) return [entreeDeSansObjet(dataLabel(nomDeSource(ctx)), { motif: 'zoneSansPlace' })];
      if (op.shape === 'disc' && op.radiusM === undefined) throw new Error(`op « zone » de ${nomDeSource(ctx)} : disque sans « radiusM » — hors sort, aucune Zone d'Effet ne le donne.`);
      const cat = get().catalogue;
      const nom = ctx.label ?? (ctx.source?.kind === 'objet' ? entreeDe('trappings', ctx.source.id, cat)?.label : undefined) ?? nomDeSource(ctx);
      if (rounds <= 0) return [{ sorte: 'zone', zone: sourceDuLot({ label: nom, ...(ctx.source ? { source: ctx.source } : {}) }), issue: 'dissipee' }]; // LRCC 21 l.179
      placeZoneFromOp(get, set, ctx.caster ?? cible, { centre }, op, nom, { scale: 'rounds', left: rounds }, ctx, lines, ctx.source);
      const { battle, scene } = get();
      const posee = op.parRoundDes === 'pose' ? battle?.zones?.[battle.zones.length - 1] : undefined;
      if (battle && posee) for (const prise of prisesDuRound({ ...posee, duLanceur: undefined, quiLaVoit: undefined, quiLEntend: undefined }, battle.combatants, scene, cat)) lines.push(...jouerLaPriseDeZone(get, set, prise).map((e) => e.entree)); // LRCC 21 l.179
      return lines;
    },
  };
}
