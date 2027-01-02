import type { PlayerText } from '../../i18n/playerText';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import type { IconId } from '../../data/schemas/icons';
import type { Jeu } from '../etat';
import type { BattleState } from '../etatDeBataille';
import type { MembreEmbarque } from '../registresDuBord';
import type { Get, PatchDeFlux, Set as SetFn } from '../flowTypes';
import type { AttaqueDue } from '../pendings/attaque';
import type { CascadeStep } from '../pendings/cascade';
import type { DepenseDuTir, TirsDeBordee, SuiteDeCoup } from '../pendings/coup';
import type { CoupRetenu } from '../pendings/gels';
import type { Suite } from '../pendings/cloture';
import type { Combatant, Weapon, Main } from '../../engine/types';
import { brasDeLaMain } from '../../engine/localisations';
import { entiteDAction, journaliser } from '../combatLog';
import { t as tr } from '../../i18n';
import type { Applique } from '../../engine/faits';
import type { AttackResult } from '../../engine/modeDeCombat';
import { attackHandGate } from '../../engine/combat';
import { detourneDe, reachTiles } from '../../engine/engagement';
import { cibleImposee, gratuitesDArmeRestantes, hasFreeWeaponAttack } from '../refusDuTour';
import { auContact } from '../monde/footprint';
import { qualiteACapacite } from '../../engine/qualities/dispatch';
import type { LaissezPasser } from '../../engine/actesReconnus';
import { agressionDe, enfreint, franchirLaPorte } from '../infraction';
import { applyOps } from '../../engine/ops';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { bonusDe } from '../../engine/characteristics';
import { ouvrirLesNaissancesPuis } from '../naissances';
import { porteurDuPoste } from '../registresDuBord';
import { actorIn, inBattleId, porteurParId } from '../monde/combatants';
import { checkPartyWiped } from '../partyWipe';
import { garanti } from '../../lib/garanti';
import { isWeaponActive } from '../../engine/weaponLoad';
import { auService } from '../../engine/items/postes';
import { crochetDuSol } from '../objetsAuSol';
import { isOutOfAction, estTue } from '../../engine/poseDesEtats';
import {
  peutPrendrePourCible,
} from '../../engine/conditions';
import { sortieDeRencontre } from '../../engine/persistence';
import { catalogueDu } from '../../engine/catalogueDu';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { echelleDe } from '../../geometry/grid';
import { placerLeCouple } from '../monde/spawn';
import { posteDeLaBataille } from '../monde/shipPostes';
import { mountOf } from '../mount';
import { voileDuLieu, type EtatDeLaMeteo } from '../meteoDuLieu';
import type { Pt } from '../monde/path';
import { displaceSmaller, ancreSurLaCaseLiberee } from '../combatPlacement';
import { combatAdvanceBlocked } from '../combatGate';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { cloturer, comptePorteursDeSuite, confierLaSuite, jouerLesClotures } from '../effets/suites';
import { revealPurpose } from '../effets/journal';
import { rendreALEquipage } from '../effets/equipage';
import { MAIN_RENDUE } from '../effets/marche';
import type { SignalDeSuite } from '../effets/marche';
import { aiDriven } from '../netOwnership';
import { tenuParUnHumain } from '../sieges';
import { laisserTomberLesEtapes } from '../piloteDeCascade';
import { pushStep } from '../cascade';
import { purposeDeLaCascadeEnCours } from '../sequenceOuverte';
import { chargeDuCoup } from '../etapeDAttaque';
import { declarerSurLOffre, frappeSuivante, offreEnAttente } from './attaqueEnCours';
import { displayStep, pushDie } from '../etapesSansTest';
import { monoStep, idDansLaSequence, openSequence, ouvrirLEtape } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import type { EntreeDuJournal } from '../../engine/journal';
import { withArmedStance } from './defense';
import { etapeDeProtection } from './protection';
import { attackWeaponOf, firedWeapon, refusDuDetourne, activeCombatant } from './arme';
import { ciblesDeLaDoubleFrappe, resolveDualSecond } from './resolution';
import { atteintsDeLAttaque } from './critique';
import { constaterLesMisesHorsDeCombat } from './finDeCombat';
import { ouvrirLaFinDeRencontre } from './contagionsDeFin';
import { changerDePiece } from './pieces';
import { servirLeTir, faireAttaquerLaMonture } from './gratuites';
import { distanceDeLAttaque } from './environnement';
import type { JeuAvecCatalogue } from './arme';
import { jouerSousLePiloteIA, jouerLOffre, offreDuGeste, frappePiloteeEnAttente } from './tourPilote';
import { aiCreatureFreeAttacks } from './vueIA';
import { refermer } from '../stateFields';

/**
 * OUVRE l'Action d'attaque `pa` (geste d'attaque, Tir rapide, Pilonnage) : le Test que la cible d'un Tir rapide exige avant un acte
 * hostile (`etapeDeProtection`), que `cliquerLeCombattant` joue pour tout autre geste ; puis le Test de main (`testerLaMain`) quand
 * l'arme du coup est tenue dans une main gatée (`attackHandGate`), dont l'applier ouvre l'attaque ; sinon le Test qui
 * pointe l'arme (`pointerLArme`) ; sinon la fenêtre d'attaque. `pa.weaponUid` résolu ; absent, la main directrice. Le
 * balayage et la 2ᵉ frappe continuent la MÊME Action. AA 46 l.49 ; DPG 27 l.133
 */
export function openAttackCascade(get: Get, set: SetFn, pa0: AttaqueDue, title: PlayerText, icon: IconId, franchis: readonly 'protection'[] = []): void {
  const pa = withArmedStance(get, pa0);
  const attacker = actorIn(get(), pa.attackerId);
  const cible = pa.interrupt && !franchis.includes('protection') ? actorIn(get(), pa.targetId) : undefined;
  const garde: CoupRetenu = { mode: 'declaration', pa, title, icon, franchis: ['protection'] };
  const etape = attacker && cible && etapeDeProtection(get, attacker, cible, { coupRetenu: garde });
  if (etape) {
    jouerAvantLeCoup(get, set, garde, () => etape);
    return;
  }
  const hand = attacker ? attackHandGate(attacker, pa.weaponUid) : null;
  if (attacker && hand) {
    testerLaMain(get, set, attacker, hand, { mode: 'declaration', pa, title, icon });
    return;
  }
  if (!attacker || !pointerLArme(get, set, attacker, { mode: 'declaration', pa, title, icon })) poserLEtapeDAttaque(get, set, pa, title, icon);
}

/** Joue le Test qui pointe l'arme du coup déclaré `coup`, si une de ses qualités en demande un : l'étape `pointage`, dont
 *  l'applier fait partir le tir. RENVOIE si le Test est joué. DPG 27 l.133 */
function pointerLArme(get: Get, set: SetFn, tireur: Combatant, coup: Extract<CoupRetenu, { mode: 'declaration' }>): boolean {
  const { battle, campaignNarratif, scene, catalogue: cat } = get();
  const cible = battle && inBattleId(battle, coup.pa.targetId);
  if (!battle || !cible) return false;
  const arme = attackWeaponOf(objetDuNarratif(campaignNarratif, cat), scene, battle, tireur, cible, coup.pa, cat, voileDuLieu(get(), tireur));
  const test = qualiteACapacite(arme, 'pointage', cat)?.qualite.caps?.pointage;
  const uid = arme.uid;
  if (!test || !uid) return false;
  jouerAvantLeCoup(get, set, coup, () => monoStep({
    id: idDansLaSequence(get, 'pointage'), kind: 'pointage', label: tr('fenetre.visee', { weapon: arme.label }), actor: tireur,
    ligne: { test: { skill: test.skill } }, difficulty: test.difficulty,
    stake: stakeRef('flux', 'pointage-test', undefined, cat),
    meta: { source: entiteDAction('attaque'), armePointee: uid, malusParDR: test.parDR, coupRetenu: coup },
    annulable: {},
  }, cat));
  return true;
}

/** Joue le Test (`mainEnsanglantee`) de `porteur` avant le coup `coup`, tenu dans la main gatée `main` : l'étape du même
 *  genre, dont l'applier rend le coup à son cours (`rendreLeCoup`). LDB 18 l.112 ; AA 46 l.49 ; CRB 038 l.132 */
export function testerLaMain(get: Get, set: SetFn, porteur: Combatant, main: Main, coup: CoupRetenu): void {
  const cat = get().catalogue;
  const { characteristic, difficulty } = garanti(entreeDe('regles', 'blessures-critiques', cat)?.mainEnsanglantee, 'blessures-critiques', 'Test de la main ensanglantée');
  jouerAvantLeCoup(get, set, coup, () => monoStep({
    id: idDansLaSequence(get, 'main-ensanglantee'), kind: 'mainEnsanglantee', label: tr('fenetre.mainEnsanglantee'), actor: porteur,
    ligne: { test: { characteristic } }, difficulty,
    stake: stakeRef('flux', 'main-ensanglantee-test', undefined, cat),
    meta: { source: entiteDAction('attaque'), mainGatee: main, coupRetenu: coup },
    ...(coup.mode === 'declaration' ? { annulable: {} } : {}),
  }, cat));
}

/** Joue le Test qui retient le coup `coup` : celui d'une séquence de combat en cours y pousse son étape, devant l'offre que
 *  prend un coup déclaré ; les autres l'ouvrent seule (`ouvrirLEtape`). */
export function jouerAvantLeCoup(get: Get, set: SetFn, coup: CoupRetenu, etape: () => BuiltCascadeStep | undefined): void {
  if (purposeDeLaCascadeEnCours(get()) === 'combat') return pushStep(set, etape, 'combat', coup.mode === 'declaration' || coup.mode === 'deuxArmes' ? { avantLeCurseur: true } : {});
  const st = etape();
  if (st) ouvrirLEtape(get, set, st, garanti(st.label, st.id, 'titre du Test'));
}

/** La suite confiée à l'étape `step`, quand ce que son applier ouvre tient la main (`signal`) : elle passe à ce qu'il a
 *  ouvert ; sinon elle se joue au commit de l'étape. */
export function confierLaSuiteDeLEtape(set: SetFn, step: CascadeStep, signal: SignalDeSuite): { suite?: Suite } {
  const suite = step.meta?.apresSuite ?? [];
  if (signal !== MAIN_RENDUE || !suite.length) return {};
  confierLaSuite(set, suite);
  return { suite: [] };
}

/** La 2ᵉ frappe du Maniement de deux armes sur `targetId`. LDB 10 l.763-769 */
export function frapperDeLaSeconde(get: Get, set: SetFn, targetId: string): void {
  const { battle, pendingDualStrike: ds } = get();
  if (!battle || !ds) return;
  const attacker = inBattleId(battle, ds.attackerId);
  const target = inBattleId(battle, targetId);
  if (!attacker || !target) return;
  const off = attacker.weapons.find((w) => w.uid === ds.offWeaponUid);
  if (!off) { fermerLEnchainement(get, set, refermer('pendingDualStrike')); return; }
  if (!ciblesDeLaDoubleFrappe(get()).some((t) => t.id === targetId)) return;
  const frappe: AttaqueDue = { attackerId: attacker.id, targetId, location: null, result: null, weaponUid: off.uid, dualSecond: true };
  const passe = franchirLaPorte(get, set, attacker, atteintsDeLAttaque(get, frappe).map(agressionDe), { verbe: 'frapperDeLaSecondeArme', args: [targetId] }, { enchaine: true });
  if (!passe) return;
  // 2ᵉ frappe : jet IMPOSÉ + pénalité main 2nde + nouveau jet de défense (LDB 10 l.763-769).
  const { res, defenseEnv } = resolveDualSecond(get, set, attacker, target, off, ds.jet);
  // Elle se déclare avec les lignes de défense que son jet a lues.
  declarerSurLOffre(get, set, { attackerId: attacker.id, targetId, location: res.location ?? null, result: res, defenseEnv, passe, dualSecond: true, weaponUid: off.uid });
}

/** Pose l'étape qui joue l'attaque `pa`, appendue à la séquence de combat ouverte ou dans une séquence neuve
 *  (`openAttackCascade`). La frappe suivante d'un enchaînement se déclare sur l'offre que le coup a poussée (`declarerSurLOffre`). */
export function poserLEtapeDAttaque(get: Get, set: SetFn, pa: AttaqueDue, title: PlayerText, icon?: IconId): void {
  // Une chaîne d'attaques (gratuite, volée) rejoint la séquence déjà ouverte : l'id se distingue par le compteur de la
  // séquence d'accueil (#1852).
  openSequence(get, set, { title, icon, purpose: 'combat', steps: [{ ...etapeDAttaque(idDansLaSequence(get, 'attack-jet', 'combat'), pa.attackerId), ...chargeDuCoup(pa, get().catalogue) }] });
}

/** L'étape d'attaque `id` de `acteurId`, sans attaque due : l'offre de frappe suivante. */
const etapeDAttaque = (id: string, acteurId: string): BuiltCascadeStep =>
  displayStep({ id, kind: 'jetDAttaque', label: tr('jet.attaque'), actorId: acteurId, annulable: {} });

/** Le Test de Main ensanglantée raté de `attacker` : l'objet de la main `hand` glisse (op `disarm`). Rend les lignes, et
 *  `tient` quand rien n'a glissé (gantelet verrouillé, objet qu'on n'arrache pas) : l'Action se poursuit alors.
 *  AA 46 l.49 ; AA 55 l.15 ; ADE II 12 l.93 */
export function glisseDeLaMain(get: Get, set: SetFn, attacker: Combatant, hand: Main): { lignes: EntreeDuJournal[]; tient: boolean } {
  const tenues = attacker.weapons.flatMap((w) => (w.uid ? [w.uid] : []));
  const lignes = applyOps(attacker, [{ op: 'disarm' }], { idNeuf: get().forgerUnId, auteurId: null, catalogue: get().catalogue, location: brasDeLaMain(hand), causeDeRetenue: { mainGatee: hand }, ...crochetDuSol(get, set) });
  return { lignes, tient: tenues.every((uid) => isWeaponActive(attacker, uid)) };
}

/** Un coup que le jeu porte hors du geste d'attaque : gratuite, projectile d'une volée, maillon d'un balayage, Tir rapide
 *  ou attaque de la machine, 2ᵉ frappe. `suite` dit ce qui le suit, le prix étant déjà payé. */
export interface CoupAPorter {
  attaquant: Combatant;
  cible: Combatant;
  arme: Weapon;
  suite: SuiteDeCoup;
  fromCharge?: boolean;
  /** Nul ne s'oppose à ce coup. CRB 086 l.246 */
  sansOpposition?: boolean;
  /** La feinte que la machine déclare. CRB 021 l.262 */
  feinte?: RefDesignee;
  /** Le tir dont le Mouvement est déjà payé. LDB 14 l.70 */
  tirImmobile?: boolean;
  /** Le jet d'attaquant déjà tombé. LDB 10 l.769 */
  resolu?: ReturnType<typeof resolveDualSecond>;
}

/** L'arme d'un coup instantané de `attaquant` sur `cible`, hors bataille comprise. */
export const armeDuCoupInstantane = (get: Get, attaquant: Combatant, cible: Combatant): Weapon =>
  firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, attaquant, cible, undefined, get().battle?.combatants, undefined, undefined, get().catalogue, false, voileDuLieu(get(), attaquant));

/** La cible de la série d'attaques subies : un héros du groupe, ou le `membre` du bord tiré. */
export type CibleDeLaSerie = { heros: Combatant } | { membre: MembreEmbarque };

/** OUVRE à la porte le dé `nombre` de l'op `attaquesSubies` sur la `cible` (patron `ouvrirChute`), ou l'étape sans dé d'une
 *  attaque seule : l'op voyage dans le `meta` de l'étape ; le héros est son `actorId`, le membre du bord est porté par le monde
 *  (`worldOwner`) et voyage dans le `meta`. L'applier `nombreDAttaquesSubies` ouvre la série au dé tombé.
 *  MDG 79 l.65, l.69 */
export function ouvrirLeNombreDAttaquesSubies(set: SetFn, op: Extract<GameOp, { op: 'attaquesSubies' }>, cible: CibleDeLaSerie): void {
  const attaquesSubies: [typeof op] = [op];
  const etape = {
    id: `nombreDAttaquesSubies-${'heros' in cible ? cible.heros.id : 'equipage'}`,
    kind: 'nombreDAttaquesSubies' as const,
    icon: 'action/attaquer' as const,
    ...('heros' in cible ? { actorId: cible.heros.id } : { worldOwner: true as const }),
    meta: { differeLaSuite: true as const, attaquesSubies, ...('membre' in cible ? { membreDuBord: cible.membre } : {}) },
  };
  const purpose = revealPurpose('sequence', false);
  if (op.count) pushDie(set, { ...etape, label: tr('step.nombreDAttaquesSubies'), spec: op.count.dice }, purpose);
  else pushStep(set, displayStep({ ...etape, label: tr('step.attaqueSubie', { assaillant: dataLabel(op.assaillant.statblock.label) }) }), purpose);
}

/** Ouvre la SÉRIE D'ATTAQUES SUBIES de `op` sur la `cible`, hors bataille : l'assaillant naît de son statbloc
 *  (`spawnEnemy`, sans case), ses dés et ceux du membre du bord à la porte d'abord (`ouvrirLesNaissancesPuis`, puis la
 *  clôture `commencerLaSerieSubie`) ; un héros entre dans la rencontre (`entreeEnRencontre`) et le groupe l'héberge, un membre
 *  du bord naît, sous l'id qu'il y a, au profil de son rôle (`membreDuBord`) et la série l'héberge. `restantes` est le dé tombé
 *  à la porte, `apresSuite` la suite que ce dé faisait attendre (#1508), gardée par la série jusqu'à sa fermeture ;
 *  puis la première attaque part par `attaqueDeLaSerie`.
 *  MDG 79 l.65, l.69 */
export function ouvrirLaSerieSubie(get: Get, set: SetFn, cible: CibleDeLaSerie, op: Extract<GameOp, { op: 'attaquesSubies' }>, restantes: number, apresSuite: Suite | undefined): void {
  const assaillant = { id: get().forgerUnId('assaillant'), porteur: { statblock: op.assaillant.statblock } };
  const membre = 'membre' in cible ? cible.membre : undefined;
  ouvrirLesNaissancesPuis(get, set, { individus: [assaillant, ...(membre ? [{ id: membre.id, porteur: porteurDuPoste(membre.poste, get().catalogue), sansBourse: true as const }] : [])] }, {
    verbe: 'commencerLaSerieSubie', assaillant: assaillant.id, op, restantes, ...(apresSuite ? { apresSuite } : {}),
    cible: 'heros' in cible ? { heros: cible.heros.id } : garanti(membre, 'membre', 'membre du bord visé'),
  });
}

/** Ferme la série d'attaques subies, sa sortie unique : les mises hors de combat constatées (`constaterLesMisesHorsDeCombat`)
 *  tant que l'assaillant est en jeu et la marque de la cible intacte, puis la fin de rencontre décidée sur ses combattants
 *  (`ouvrirLaFinDeRencontre`), ses Tests en étapes de la séquence. La cible sort de la série (`sortirDeLaSerieSubie`) après
 *  ceux dont la conséquence se fait attendre, amputation différée en tête : leurs États sont de la rencontre, comme en
 *  bataille (`combatEndBoundary`). Hôte groupe : la décision porte sur le héros et l'assaillant ; hôte série, sur
 *  l'assaillant seul. Un Test ou un choix poussé par le dernier coup est déjà résolu : il portait l'après-coup qui ferme la
 *  série (`applyAttackResult`, #4011). Rend `MAIN_RENDUE` quand la sortie attend.
 *  LDB 18 l.53, l.171 ; LDB 20 l.25, l.86 ; MDG 79 l.65 ; #4984 */
export function fermerLaSerieSubie(get: Get, set: SetFn): SignalDeSuite {
  constaterLesMisesHorsDeCombat(get, set);
  const serie = garanti(get().serieSubie, 'serieSubie', 'série d’attaques subies');
  const cible = garanti(porteurParId(get(), serie.cibleId), serie.cibleId, 'cible de la série d’attaques subies');
  const avant = comptePorteursDeSuite(get());
  ouvrirLaFinDeRencontre(get, set, serie.avant ? [cible, serie.assaillant] : [serie.assaillant]);
  const enAttente = comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined;
  cloturer(get, set, enAttente, [{ verbe: 'sortirDeLaSerieSubie' }]);
  return enAttente;
}

/** La cible de la série close rendue à son hôte et la série vidée, PUIS sa suite jouée (`jouerLesClotures`). Le héros revient
 *  au groupe par la couture de retour (`sortieDeRencontre`), la défaite du groupe constatée (`checkPartyWiped`, qui purge la
 *  suite et les Tests ouverts) ; le membre revient à l'équipage (`rendreALEquipage`). Dans cet ordre : la suite s'applique à
 *  la cible rendue, que la sortie n'écrase plus, et hors de toute série, qu'elle peut rouvrir. */
export function sortirDeLaSerieSubie(get: Get, set: SetFn): void {
  const serie = garanti(get().serieSubie, 'serieSubie', 'série d’attaques subies');
  const cible = garanti(porteurParId(get(), serie.cibleId), serie.cibleId, 'cible de la série d’attaques subies');
  const { avant, membre } = serie;
  const sortieDuReport: Applique = [];
  set((s: Jeu) => ({ ...(avant ? { party: s.party.map((h) => (h.id === serie.cibleId ? sortieDeRencontre(avant, h, sortieDuReport, get().catalogue) : h)) } : {}), serieSubie: null }));
  if (sortieDuReport.length) get().ecrireAuJournal(sortieDuReport);
  if (membre) get().ecrireAuJournal(rendreALEquipage(get, set, cible, membre.poste));
  else if (checkPartyWiped(get, set)) return;
  jouerLesClotures(get, set, serie.apresSuite ?? []);
}

/** Ce que dépense la pièce de `tir`, que son tireur sert (`changerDePiece`). MDG 73 l.73 ; MDG 57 l.45-59 */
export function depenserLeTirDeBordee(get: Get, set: SetFn, passe: LaissezPasser, battle: BattleState, targetId: string, tir: TirsDeBordee['tirs'][number]): DepenseDuTir {
  const tireur = inBattleId(battle, tir.tireurId);
  const cible = inBattleId(battle, targetId);
  if (!tireur || !cible) return {};
  changerDePiece(get, set, passe, tireur, tir.weapon.uid);
  const lignes: EntreeDuJournal[] = [];
  const poste = posteDeLaBataille(garanti(tir.weapon.uid, tireur.id, 'pièce de la bordée'), battle.combatants)?.poste;
  const depense = servirLeTir(get, set, poste ? auService(tireur, poste) : tireur, tir.weapon, lignes, { cible, res: { hit: tir.issue.success } });
  journaliser(get, set, lignes, 'tir', { actorId: tireur.id });
  return depense;
}

// ---------------------------------------------------------------------------
// Frappe Mortelle — balayage (LDB 14 - Critiques et Maladresses.md l.9-12 + LDB 85 l.362)
// ---------------------------------------------------------------------------

/** Cibles de balayage à portée de l'arme qui jouera le maillon. LDB 14 l.9 ; LDB 62 l.161-162 */
export function cleaveTargets(s: EtatDeLaMeteo & Pick<Jeu, 'campaignNarratif'> & { battle: BattleState }, attacker: Combatant, hitIds: string[], cat: Catalogue = catalogueDu(s)): Combatant[] {
  const { scene, battle } = s;
  const echelle = echelleDe(scene), resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  return battle.combatants.filter((c) => {
    if (!peutPrendrePourCible(attacker, c, cat) || hitIds.includes(c.id) || detourneDe(attacker, c, battle.combatants, cat)) return false;
    const weapon = firedWeapon(resolveTrapping, scene, attacker, c, undefined, battle.combatants, undefined, undefined, cat);
    return weapon.type === 'melee' && distanceDeLAttaque(s, attacker, c, weapon, cat) <= reachTiles(weapon, echelle);
  });
}

/** Les cibles que le balayage en attente (`pendingCleave`) peut frapper maintenant (`cleaveTargets`), aucune passé ses
 *  BCC enchaînements (LDB 14 l.9) : celles que `frapperEnBalayage` accepte. */
export function ciblesDuBalayage(s: JeuAvecCatalogue): Combatant[] {
  const pc = s.pendingCleave;
  const attaquant = pc && s.battle ? inBattleId(s.battle, pc.attackerId) : undefined;
  if (!pc || !s.battle || !attaquant || pc.count >= bonusDe(attaquant, 'capacite-de-combat', undefined, catalogueDu(s))) return [];
  return cleaveTargets({ ...s, battle: s.battle }, attaquant, pc.hitIds);
}

/** Recalage du balayage, y compris le corps qui porte le cavalier, d'où son empreinte tient (`ancreSurLaCaseLiberee`).
 *  LDB 14 l.9, l.173-185 ; LDB 85 l.373-374 */
export function placerSurLaCaseLiberee(get: Get, set: SetFn, attacker: Combatant, pos: Pt): void {
  const { battle, scene, catalogue: cat } = get();
  const corps = (battle && mountOf(battle, attacker)) ?? attacker;
  const ancre = battle && scene && ancreSurLaCaseLiberee(scene, battle, corps, pos, cat);
  if (!ancre) return;
  placerLeCouple(battle, scene, attacker, ancre, cat);
  displaceSmaller(get, set, corps);
}

/** Ouvre la chaîne de balayage du Tour de `attaquant` : `true` si la sienne s'y est déjà ouverte, alors aucune autre
 *  ne naît. LDB 14 l.9 ; LDB 85 l.362 ; ADE II 11 l.44 ; arbitrage #5031 du 2026-11-25 */
export function ouvrirLeBalayageDuTour(get: Get, attaquant: Combatant): boolean {
  const battle = get().battle;
  if (!battle) return false;
  if (battle.balayagesDuTour?.includes(attaquant.id)) return true;
  battle.balayagesDuTour = [...(battle.balayagesDuTour ?? []), attaquant.id];
  return false;
}

/** Balayage d'un HÉROS (interactif) : appelé après l'application d'une attaque. Démarre le balayage
 *  sur une touche d'un plus grand (`res.cleave`), ou le poursuit si `wasChain` (un enchaînement vient
 *  d'être résolu). Ouvre/maintient `pendingCleave` tant qu'il reste des cibles à portée ET que le
 *  nombre d'enchaînements reste < BCC (LDB 14 l.9) ; sinon le ferme. Déplacement sur la case d'une
 *  cible tuée (l.9). Un attaquant hors de combat la ferme. Rend `true` quand la chaîne reste ouverte :
 *  elle emporte alors la `restitution` du coup qui l'a ouverte. */
export function maybeHeroCleave(get: Get, set: SetFn, attacker: Combatant, target: Combatant, res: AttackResult, wasChain: boolean, restitution?: SuiteDeCoup['restitution']): boolean {
  // SURFACE (#1426), jamais l'affordance LOCALE : le balayage d'un héros possédé par un siège DISTANT
  // est une FENÊTRE qui appartient à ce siège (`pendingCleave` → `modalArbiter`). Les deux chemins du
  // balayage se PARTAGENT tous les porteurs sans trou : ici ceux qu'un siège humain tient, `autoCleave`
  // (gaté `aiDriven`) ceux qu'un automate conduit — un prédicat seat-local laisserait un porteur entre
  // les deux, donc un enchaînement dû (LDB 14 l.9 / LDB 85 l.362) jamais offert ni résolu.
  const enAction = !isOutOfAction(attacker, get().catalogue);
  const pc = get().pendingCleave;
  if (enAction && !pc && !tenuParUnHumain(get(), attacker.id)) return false;
  const sizeCleave = !!res.cleave; // Taille : enchaîne sur une simple TOUCHE (LDB 85 l.362)
  // Démarrage Frappe Mortelle (option, hors Taille) : la cible doit être TUÉE en un coup (LDB 14 l.9).
  const fmStart = !pc && !sizeCleave && !!regle('combat-frappe-mortelle', get().catalogue) && estTue(target, get().catalogue, res);
  if (!pc && ((!sizeCleave && !fmStart) || ouvrirLeBalayageDuTour(get, attacker))) return false; // ni balayage en cours, ni déclenché par cette touche
  const fm = pc ? !!pc.fm : fmStart; // mode porté par le pending (Taille vs Frappe Mortelle)
  const count = wasChain ? (pc?.count ?? 0) + 1 : pc?.count ?? 0; // un enchaînement résolu consomme une attaque
  const hitIds = pc ? [...new Set([...pc.hitIds, target.id])] : [target.id];
  if (enAction && estTue(target, get().catalogue, res) && target.pos) placerSurLaCaseLiberee(get, set, attacker, target.pos);
  const battle = get().battle!;
  const bcc = bonusDe(attacker, 'capacite-de-combat', undefined, get().catalogue);
  const remaining = cleaveTargets({ ...get(), battle }, attacker, hitIds);
  // Frappe Mortelle : la poursuite EXIGE d'avoir tué la cible enchaînée (LDB 14 l.9) ; la Taille enchaîne sur une touche.
  const fmStop = wasChain && !(fm ? estTue(target, get().catalogue, res) : res.hit);
  if (enAction && !battle.over && count < bcc && remaining.length && !fmStop) {
    // La chaîne garde la restitution du coup qui l'a ouverte : une gratuite qui la rejoint en cours
    // (Assaut féroce sur la cible primaire) ne la remplace pas.
    const portee = pc?.restitution ?? restitution;
    set({ pendingCleave: { attackerId: attacker.id, hitIds, count, fm, ...(portee ? { restitution: portee } : {}) }, battle: { ...battle } });
    return true;
  }
  set({ ...refermer('pendingCleave'), battle: { ...battle } });
  return false;
}

/**
 * L'OFFRE DE FRAPPE SUIVANTE (#5636), jouée au temps `suite` de l'après-coup juste après `jouerLaSuiteDuCoup`, donc
 * après les gratuites « à la touche » et la défense qu'elles ouvrent : un
 * enchaînement ouvert (`pendingCleave`, `pendingDualStrike`) de l'attaquant a UNE étape d'attaque sans coup déclaré dans
 * la séquence de combat, poussée derrière ce que le coup a poussé ; un enchaînement fermé n'en garde aucune
 * (`fermerLEnchainement`). Réconciliation : un coup qui rouvre l'enchaînement déjà offert n'en pousse pas une seconde.
 */
export function reconcilierLOffre(get: Get, set: SetFn, attacker: Combatant): void {
  const s = get();
  const ouvert = s.pendingCleave?.attackerId === attacker.id || s.pendingDualStrike?.attackerId === attacker.id;
  const offerte = offreEnAttente(s, attacker.id);
  if (ouvert && !offerte) pushStep(set, (index) => etapeDAttaque(`attack-jet-${index}`, attacker.id), 'combat');
  else if (!ouvert && offerte) fermerLEnchainement(get, set, {});
}

/**
 * FERMER L'ENCHAÎNEMENT (#5636) — renoncer, 2ᵉ main ratée, arme absente, maillon annulé, fermeture par un coup :
 * la frappe suivante (`frappeSuivante`) tombe (`laisserTomberLesEtapes`), dans le même état que la fenêtre fermée (`libere` : le pending
 * d'enchaînement, la restitution de l'Action).
 */
export function fermerLEnchainement(get: Get, set: SetFn, libere: Pick<PatchDeFlux, 'pendingCleave' | 'pendingDualStrike' | 'battle'>): void {
  const suivante = frappeSuivante(get());
  if (suivante) laisserTomberLesEtapes(get, set, [suivante.id], libere);
  else set(libere);
}

// ---------------------------------------------------------------------------
// Piétinement — action gratuite à 1 Avantage (LDB 85 - Traits de creature.md l.387)
// ---------------------------------------------------------------------------

/** L'attaque d'Arme GRATUITE « disponible » (`grantFreeAttack {when:'available'}`, la Frénésie, LDB 21 l.33) d'un
 *  combattant que l'IA conduit (`aiDriven`), par le GESTE du joueur (#5042) : l'offre de l'arme tenue, sans coût
 *  d'Action (`availableAttacks`), cliquée sur un adversaire au contact que son dieu ne protège pas (`enfreint`,
 *  LDB 40 l.25-31), celui que son tour lui impose s'il y en a un (`cibleImposee`) ; le joueur la joue lui-même.
 *
 *  REND SA SUSPENSION (#1852) : une frappe qui ouvre une fenêtre ARRÊTE la file — une attaque gratuite est un
 *  Test d'attaque COMPLET (LDB 85 l.41-43), résolu entièrement avant que la suivante soit déclarée. */
export function aiAvailableFreeAttack(get: Get, actor: Combatant): boolean {
  if (!aiDriven(get(), actor) || isOutOfAction(actor, get().catalogue) || !hasFreeWeaponAttack(actor, get().catalogue)) return false;
  const battle = get().battle;
  if (!battle || battle.over || !actor.pos) return false;
  const imposee = cibleImposee(get(), () => voileDuLieu(get(), actor), actor, get().catalogue);
  const target = battle.combatants.find(
    (t) => (imposee ? t.id === imposee.id : peutPrendrePourCible(actor, t, get().catalogue)) && !!t.pos && !refusDuDetourne(get, actor, t) && auContact(get().scene, actor, t, get().catalogue)
      && !enfreint(actor, [agressionDe(t)], get().gameTime, get().catalogue),
  );
  if (!target) return false;
  jouerSousLePiloteIA(get, actor, () => jouerLOffre(get, offreDuGeste(get, actor, undefined), target), target.id);
  return !get().battle!.over && (combatAdvanceBlocked(get()) || frappePiloteeEnAttente(get().battle!, actor.id));
}

/**
 * LES GRATUITES D'UN COMBATTANT, EN UNE FILE (#1852) — les attaques d'Arme « disponibles »
 * (`gratuitesDArmeRestantes`, LDB 21 l.33 ; EDOC 084 l.59) PUIS les gratuites de créature (Morsure/Caudale/Piétinement…, LDB 85), dans l'ordre du
 * code existant (inchangé : le RAW est muet sur l'ordre de N gratuites). UN SEUL appel pour les sites qui
 * chaînaient les deux résolveurs sans lire le verdict du premier (le tour d'IA, la reprise de manœuvre) : la file S'ARRÊTE à la PREMIÈRE fenêtre ouverte, et l'appelant qui
 * reçoit `true` ne reprend NI le tour NI la suite. Les unités NON consommées restent en tête de
 * `pendingFreeAttacks` ; la fermeture les rappelle : `resumeManeuverDefense`, et `resumeSuspendedAI` au
 * dénouement de la séquence de combat (défense et Blessure critique comprises).
 *
 * L'attaque de la monture que dirige librement son cavalier part la première (`faireAttaquerLaMonture`). AA 67 l.15
 *
 * Les gratuites d'Arme partent quand l'Action de ce tour est faite par l'acteur actif (LDB 21 l.33) : un
 * état de la bataille, jamais une déclaration du site qui reprend la main (#4011).
 *
 * Les gratuites de créature ne partent qu'au TOUR de la créature (garde d'entrée d'`aiCreatureFreeAttacks`,
 * LDB 13 l.14, LDB 85 l.43) : hors de son tour, la file reste intacte et l'appelant reprend sa suite.
 */
export function drainerLesGratuites(get: Get, actor: Combatant): boolean {
  if (combatAdvanceBlocked(get())) return true; // une fenêtre tient la main (barre tenue) : la file attend sa fermeture
  const battle = get().battle;
  const aSonTour = !!battle && activeCombatant(battle)?.id === actor.id;
  if (aSonTour && faireAttaquerLaMonture(get, actor)) return true;
  const restantes = (): number => gratuitesDArmeRestantes(actor, get().catalogue).length;
  for (let n = restantes(), avant = Infinity; aSonTour && battle.acted && n < avant; avant = n, n = restantes()) {
    if (aiAvailableFreeAttack(get, actor)) return true;
  }
  return aiCreatureFreeAttacks(get, actor);
}
