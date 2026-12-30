import { cibleEnVue } from '../../data/schemas/catalogue/libelles';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import type { Jeu } from '../etat';
import type { Get } from '../flowTypes';
import type { Combatant, Weapon, CoverClass, LigneDeDR, LigneDeModificateur } from '../../engine/types';
import { effectRef } from '../../engine/types';
import { libelleDeLEntite } from '../codex/mots/noms';
import { visibilityTestDRMods } from '../../engine/seaWeather';
import { assertAttackWeapon, rangeBandName, belowMinRangeBand, crowdMod } from '../../engine/combat';
import type { LignesDeDefense } from '../../engine/combat';
import { ligneDeRegle, ligneParSeuil } from '../../engine/reglesChiffrees';
import { isEngaged, meleeReachTiles, meleeReachRank } from '../../engine/engagement';
import { grappleEnvMod } from '../../engine/grapple';
import { sizeGap } from '../../engine/size';
import { assiseFerme, surnombreDeLAttaque } from './surnombre';
import { ancreDeLaScene, corpsDe, distanceDeContact, directionDesCorps } from '../monde/footprint';
import { resolveQualities, lignesDuTestALObjet } from '../../engine/qualities/dispatch';
import { reglesIgnorees, couvertSelonLesCapacites, surprisesDEnDessous } from '../../engine/combatFeatures/dispatch';
import { incomingAttackLines } from '../../engine/ops/passifs';
import { dataLabel } from '../../data/schemas/dataLabel';
import { isInanimate } from '../../engine/structures';
import { inBattleId, tientLeTour } from '../monde/combatants';
import { groupesDesPresents } from '../personneChoisie';
import { garanti } from '../../lib/garanti';
import { apercoit, vapeursPercees } from '../../engine/perception';
import { campOf } from '../../engine/relations';
import { objetSourceDeLArme } from '../../engine/weaponLoad';
import { porteeDeTir } from '../../engine/items/munitions';
import { REACH_IDS } from '../../engine/items/arme';
import { mouvementDeVol } from '../../engine/encumbrance';
import { lignesDeLaVisee } from './tirIndirect';
import { isOutOfAction, hasCondition, sansCouvertDeStructure } from '../../engine/conditions';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { STEP_MAX_M } from '../monde/relief';
import { terrainSousLeCorps } from '../monde/spawn';
import {
  horsDuTirEnSelle,
  peutTournerSaMonture,
  corpsQuiPorte,
  mountedAttackMods,
  mountedDodgeMods,
  mountMovement,
  combatGeomOf,
  attackGeomOf,
  pickAttackWeaponList,
  tropCourteDuBord,
} from '../mount';
import {
  derriereDesVolets,
  distanceDeCombat,
  couvertDuCoup,
  couvertDuTir,
  lineOfSightCover,
  pointVise,
  corpsInterposes,
  makeLosMemo,
  pointDeVueDe,
} from '../monde/lineOfSight';
import type { PointDeVue } from '../monde/lineOfSight';
import { couvertDepuisDifficulte, couvertLePlusProtecteur } from '../../engine/cover';
import { couvertDuPoste } from '../../engine/navalTraits';
import {
  couvertDuBord,
  shipOfCrew,
  stationTenue,
  vehiculeDeBord,
  mountedWeaponBears,
  crewPosteOf,
  pieceInvisible,
  motifDeSeparation,
} from '../monde/shipPostes';
import { capEnCombat, provenanceDesNavires } from '../planDeNavire';
import { cielAlentour, meteoDuLieu, voileDuLieu } from '../meteoDuLieu';
import { weatherAttackLine } from '../../engine/travelStages';
import { seLargue } from '../../engine/weaponGroup';
import { estUnEspaceClos } from '../monde/path';
import { terrainEntree } from '../monde/terrain';
import { opChargeeDesQualites } from '../../engine/consumables';
import type { OpChargee } from '../../engine/consumables';
import { isFlankOrRear } from '../monde/combatGeometry';
import { eclairagePourLePorteur } from '../visionState';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { teamCommandMod } from '../monde/commandTeam';
import { agitEnHeros } from '../sieges';
import { feinteOfferte } from '../combatManeuvers';
import type { RaisonDuRefus } from '../../engine/journal';
import { tempsSuspendu } from '../../engine/suspension';
import { refusDuDetourne, refusDeLArmeSansCible, engagesDuTirDansLaMelee, crowdEligible, hauteurDeLargage, attackWeaponOf } from './arme';
import type { JeuAvecCatalogue } from './arme';
import { withAttackerAt, tirEmpecheParLeTemps } from './meteo';
import { attaqueEnCours } from './attaqueEnCours';

/** Tir refusé, quel que soit le porteur — LÉGALITÉ de l'arme employée (tir en étant *Engagé*, `LDB 14 l.41` ; armes à distance
 *  bannies de la rencontre) ou RESSOURCE : arme à défaut Recharge non chargée (LDB 62 l.335) ou plus
 *  de munition compatible — `null` si le tir peut partir. Concern ORTHOGONAL à la géométrie (`attackPlan`),
 *  rejoué À L'IDENTIQUE par le clic (`cliquerLeCombattant`) ET le survol (`hoverTargeting`) pour que
 *  l'affordance ne mente jamais : un réticule de tir sur une arbalète vide DOIT dire « recharger », pas
 *  proposer une attaque qui se solderait par un log silencieux. Mêlée / pas d'arme à distance → `null`
 *  (la Recharge ne concerne que l'arme effectivement tirée, `firedWeapon`). */
export function firedAttackBlock(get: Get, active: Combatant, target: Combatant, weaponUid?: string): Extract<RaisonDuRefus, { motif: 'equipeTropReduite'
  | 'attaqueInterdite' | 'armeQuiEntrave' | 'armeHorsDeSaTaille' | 'sansSpecialisationDeTir' | 'engageSansPistolet' | 'armeARecharger'
  | 'armesADistanceBannies' | 'sansMunition' | 'tirTropProche' | 'tirHorsArc' | 'detourneDeLaCible' | 'pieceDejaTiree' | 'pieceHorsService' | 'vehiculeEpave' | 'reserveDuVehicule' | 'bordFerme' | 'enPlongee' | 'cibleHorsDeLEau' | 'pieceCoincee' | 'allongeDuBord' }> | { motif: 'ligneDeVueMasquee' } | null {
  const b = get().battle;
  const detourne = refusDuDetourne(get, active, target);
  if (detourne) return detourne;
  // Arme effectivement testée + distance PAR CETTE ARME (#BUG-A, poule-et-œuf) : choix EXPLICITE (poste
  // servi → `weaponUid`) sinon chaque candidate de mêlée évaluée avec SA PROPRE géométrie (`pickAttackWeapon`,
  // MÊME arbitrage que `firedWeapon`) — le gate ne doit pas mentir sur une AUTRE arme que celle qui tirera.
  const w = b
    ? pickAttackWeaponList(get().scene, b.combatants, active, target, weaponUid)
    : (weaponUid ? active.weapons.find((x) => x.uid === weaponUid) : undefined) ?? assertAttackWeapon(active.weapons, distanceDeContact(get().scene, active, target, get().catalogue) <= meleeReachTiles(active.weapons, echelleDe(get().scene)), get().catalogue);
  const separation = b && motifDeSeparation(b.combatants, active, target, get().catalogue, w.uid);
  if (separation) return { motif: separation };
  if (b && tropCourteDuBord(b.combatants, active, target, w, get().catalogue)) return { motif: 'allongeDuBord', arme: dataLabel(w.label) };
  const refus = refusDeLArmeSansCible(get, active, w);
  if (refus) return refus;
  if (campOf(target) !== campOf(active) && pieceInvisible(target, get().catalogue)) return { motif: 'ligneDeVueMasquee' };
  if (w.type !== 'distance') return null;
  const resolveTrapping = objetDuNarratif(get().campaignNarratif, get().catalogue);
  // PORTÉE MINIMALE d'une machine de siège (ADE II 8 l.251/253) : REFUS (pas un malus) si la cible est
  // plus PROCHE que la bande minimale de l'arme — machines à distance : pas de Bout Portant (l.253) ;
  // trébuchet/mortier : rien sous la Portée Courte (l.251). DONNÉE générique `w.minRangeBand` (pas un flag par-machine).
  if (w.minRangeBand) {
    const distanceTiles = distanceDeLAttaque(get(), active, target, w, get().catalogue);
    const rangeM = porteeDeTir(resolveTrapping, active, w, get().catalogue);
    if (rangeM != null && belowMinRangeBand(distanceTiles, rangeM, w.minRangeBand, sceneMetresPerTile(get().scene), active, target, get().catalogue))
      return { motif: 'tirTropProche', arme: dataLabel(w.label), bande: dataLabel(garanti(rangeBandName(distanceTiles, rangeM, sceneMetresPerTile(get().scene), active, target, get().catalogue), w.uid, 'bande de portée du tir trop proche')) };
  }
  // Pièce d'artillerie à ARC (poste) : ne porte que dans son arc. NAVAL = relatif au cap de la coque support
  // (`shipOfCrew` → `capEnCombat`, `ship.pos`). EMPLACEMENT AU SOL (siège) : pas de coque (`shipOfCrew`
  // → undefined) → l'arc pivote avec l'orientation-monde ET la position DU CHEF lui-même. KIND-AGNOSTIQUE.
  // `mountSide` absent (arme non montée / pivot libre) → aucune contrainte. NB : l'IA aura le MÊME prédicat.
  if (w.mountSide && target.pos) {
    const battle = get().battle;
    const ship = battle ? shipOfCrew(battle.combatants, active.id) : undefined;
    const heading = capEnCombat(get(), ship?.id ?? active.id);
    const support = corpsDe(ship?.pos ? ship : active), vise = corpsDe(battle ? corpsQuiPorte(battle.combatants, target) : target);
    if (!mountedWeaponBears(w, heading, support && vise && directionDesCorps(get().scene, support, vise, get().catalogue)))
      return { motif: 'tirHorsArc', arme: dataLabel(w.label), cote: w.mountSide };
  }
  return null;
}

/** Les malus de la Visibilité du lieu au tir de `tireur`, aucun s'il perce le brouillard (`vapeursPercees`). MDG 13 l.233-242 ;
 *  MDG 06 l.261 */
export function modificateursDeVisibiliteDuTir(get: Get<Jeu & Partial<CatalogueDeLaPartie>>, tireur: Combatant, distanceM: number): LigneDeDR[] {
  const etat = get();
  if (vapeursPercees(tireur, catalogueDu(etat))) return [];
  return visibilityTestDRMods(cielAlentour(etat, tireur, 'visibilite', meteoDuLieu(etat).visibilite), distanceM, catalogueDu(etat));
}

export function visibiliteDeLAttaque(get: Get<JeuAvecCatalogue>, attacker: Combatant, weapon: Weapon, distanceM: number, tirIndirect = false): LigneDeDR[] {
  return weapon.type === 'distance' && !weapon.resolveChar && !tirIndirect
    ? modificateursDeVisibiliteDuTir(get, attacker, distanceM)
    : [];
}

/** Environnement d'attaque (LdV/couvert/météo/mouvement/tir-mêlée/surnombre/monture) — SOURCE UNIQUE
 *  des modificateurs positionnels/scéniques, partagée par la RÉSOLUTION (`resolveAttack`) ET l'APERÇU
 *  (`previewAttack`), pour que l'aperçu affiche EXACTEMENT ce que le jet appliquera (R4). Pur (lit l'état).
 *  `blocked` = la cause qui empêche le coup (la cible hors d'atteinte de tout coup, pas de Ligne de Vue, un bord fermé, l'eau, le temps, ou le côté que la monture ne laisse pas), `null` s'il part.
 *  `flankRear` : l'attaque de flanc ou de dos, que lit le jet. */
export interface AttackEnv { env: LigneDeModificateur[]; blocked: null | 'ligneDeVue' | 'temps' | 'horsDuTirEnSelle' | 'bordFerme' | 'enPlongee' | 'cibleHorsDeLEau' | 'cibleInattaquable' | 'allongeDuBord'; flankRear?: boolean; }
export function attackEnv(
  get: Get<JeuAvecCatalogue>,
  attacker: Combatant,
  target: Combatant,
  weapon: Weapon,
  opts?: { dansLeTas?: boolean; tirImmobile?: boolean },
): AttackEnv {
  const s = get();
  const scene = s.scene!;
  const cat = catalogueDu(s);
  if (tempsSuspendu(target)) return { env: [], blocked: 'cibleInattaquable' };
  if (!apercoit(attacker, target, cat, 'adversaire')) return { env: [], blocked: 'ligneDeVue' };
  // Environnement composé sur le combat où l'attaquant est DÉJÀ à sa case d'attaque (Charge/rejoindre) ; hors
  // bataille (série d'attaques subies, `serieSubie`), aucune file de combat.
  const enBataille = s.battle && withAttackerAt(s.battle, attacker);
  const separation = enBataille && motifDeSeparation(enBataille.combatants, attacker, target, cat, weapon.uid);
  if (separation) return { env: [], blocked: separation };
  if (enBataille && tropCourteDuBord(enBataille.combatants, attacker, target, weapon, cat)) return { env: [], blocked: 'allongeDuBord' };
  const { temps, subi } = meteoDuLieu(s);
  const canal = weapon.type === 'distance' ? 'distance' : 'melee';
  const env: LigneDeModificateur[] = [];
  const poser = (l: LigneDeModificateur | null) => { if (l) env.push(l); };
  // En contrebas, en hauteur : LDB 14 l.67 ; CRB 036 l.169, l.171 ; seuil `STEP_MAX_M` (relief.ts) sur `pos.h`.
  const denivele = (target.pos?.h ?? 0) - (attacker.pos?.h ?? 0);
  // L'attaque d'en dessous qui surprend : DPG 21 l.195.
  if (denivele > STEP_MAX_M) for (const { etat, mod, source } of surprisesDEnDessous(attacker, cat)) {
    if (!hasCondition(target, etat.id, cat)) continue;
    poser({ label: libelleDeLEntite(source, cat), value: mod, famille: 'circonstance', ref: cibleEnVue(effectRef({ source })) });
  }
  env.push(...lignesDuTestALObjet(weapon, () => groupesDesPresents(s, attacker), cat)); // ADE II 04 l.168
  // L'éclairage de la case de la cible pour l'attaquant, chaque rangée de son état sur son canal : LDB 14 l.75, l.79,
  // l.85 ; CRB 024 l.31 ; CRB 036 l.160. Hors bataille, la cible se tient à la case du groupe et l'assaillant à son contact.
  const caseCible = target.pos ?? s.partyPos;
  // Un invisible repéré prend sa rangée au lieu de celles de l'éclairage, hors du tir au noir : VDM 12 l.554.
  const eclairage = eclairagePourLePorteur({ ...s, battle: enBataille ?? null }, attacker, attacker.pos ?? caseCible, caseCible, cat);
  const obscurite = (!apercoit(attacker, target, cat, 'net') && !(eclairage === 'noir' && canal === 'distance') ? ['invisible'] as const : ({
    plein: [],
    penombre: ['penombre'],
    noir: ['noir', 'combat-rapproche-dans-le-noir', 'obscurite'],
  } as const)[eclairage])
    .map((cle) => ligneDeRegle('cible-dissimulee', cle, { canal }, cat));
  const enVol = () => (reglesIgnorees(attacker, weapon, cat).has('tir-en-vol') ? null : ligneDeRegle('tir-en-vol', 'tir-en-vol', undefined, cat));
  if (seLargue(weapon, cat)) { // DPG 27 l.115
    const lignes = [...lignesDuTestALObjet(weapon, () => groupesDesPresents(s, attacker), cat), subi && weatherAttackLine(subi, canal, cat), ...obscurite, enVol()];
    return { env: lignes.filter((l): l is LigneDeModificateur => !!l), blocked: tirEmpecheParLeTemps(temps, weapon, objetSourceDeLArme(attacker, weapon), cat) ? 'temps' : null };
  }
  // Le sol sous l'attaquant (`terrains.json › terrainDifficile`), sur le canal de sa rangée : LDB 14 l.82 ; CRB 036 l.167.
  const caseAttaquant = attacker.pos ?? caseCible;
  const sol = terrainEntree(terrainSousLeCorps(scene, caseAttaquant, cat), cat)?.terrainDifficile;
  if (sol) poser(ligneDeRegle('neige-eau-terrain-difficile', sol, { canal }, cat));
  if (scene.environment) env.push(...incomingAttackLines(target, canal, { attaquant: attacker, milieu: scene.environment }, cat)); // ADE II 04 l.504
  // Empoignade (LDB 14 l.169) : un attaquant NON partie à l'Empoignade, mêlée comme tir.
  poser(grappleEnvMod(attacker, target, enBataille?.combatants ?? [], cat));
  // Couvert de la cible (LDB 14 l.72, l.81, l.86 ; CRB 036 l.159) sur le canal de sa rangée.
  // Le tireur qui en ignore la règle n'en subit rien. CRB 021 l.588
  const couvrir = (couvert: CoverClass) => {
    const cover = couvertSelonLesCapacites(couvert, attacker, target, weapon, cat); // DPG 21 l.71, l.85
    if (cover === 'none' || reglesIgnorees(attacker, weapon, cat).has('cible-sous-couverture')) return;
    poser(ligneDeRegle('cible-sous-couverture', cover, { canal }, cat));
    poser(ligneDeRegle('cible-sous-couverture', 'couvert-ou-a-terre', { canal }, cat));
  };
  const voile = voileDuLieu(s, attacker);
  // Le point visé de la cible (`pointVise`) : la face exposée d'une structure, le pont d'un navire sur ses ponts.
  const voit = makeLosMemo(scene, voile, cat).clear;
  const viseeDe = (from: PointDeVue) => pointVise(scene, from, target, voit, cat);
  // Corps du couvert d'arête : l'attaquant par sa géométrie d'attaque (`attackGeomOf`) ; la cible avec le corps qui
  // la porte (`corpsQuiPorte`), ou son point visé quand sa `pos` n'est qu'une ancre de la scène (`ancreDeLaScene`).
  const corpsA = corpsDe(enBataille ? attackGeomOf(enBataille, attacker, weapon) : attacker);
  const corpsVise = corpsDe(enBataille ? corpsQuiPorte(enBataille.combatants, target) : target);
  const corpsC = ancreDeLaScene(target) ? corpsA && { pos: viseeDe(pointDeVueDe({ ...corpsA, altitude: attacker.altitude }, corpsA.pos)) } : corpsVise;
  if (weapon.type === 'distance') {
    const battle = garanti(enBataille, attacker.id, 'combat du tir');
    // Les corps des autres combattants couvrent ; un objet inanimé n'est pas un corps (MSRC 14 l.161).
    const occupants = battle.combatants
      .filter((c) => c.id !== attacker.id && c.id !== target.id && !isOutOfAction(c, cat) && !isInanimate(c));
    const depuis = pointDeVueDe(attacker, attacker.pos!);
    const los = lineOfSightCover(scene, depuis, viseeDe(depuis), corpsInterposes(occupants), voile, cat);
    // Temps du lieu (`meteoDuLieu`) : EDOC 8 l.76, l.82, l.127.
    if (tirEmpecheParLeTemps(temps, weapon, objetSourceDeLArme(attacker, weapon), cat)) return { env, blocked: 'temps' };
    if (los.blocked && !weapon.indirect) return { env, blocked: 'ligneDeVue' }; // LDB 13 l.114 ; DPG 27 l.38
    lignesDeLaVisee(battle, attacker, target, weapon, los.blocked, (oeil) => voit(oeil, viseeDe(oeil)), cat).forEach(poser);
    // AA 09 l.40 ; la monture qui peut encore se mouvoir se tourne vers la cible, et le tir se fait en mouvement : `maison`, #6388.
    const tourne = horsDuTirEnSelle(s, battle, attacker, target, weapon, cat);
    if (tourne && !peutTournerSaMonture(battle, attacker, echelleDe(scene), !!opts?.tirImmobile, cat)) return { env, blocked: 'horsDuTirEnSelle' };
    if (subi) poser(weatherAttackLine(subi, canal, cat));
    // Commandant d'équipe (AA 13 l.29-35) : un chef de pièce dirigé tire au score de Projectiles de son
    // commandant — re-validé ICI (vivant + à portée de voix) → un delta sur la base du chef (aperçu ET résolution).
    poser(teamCommandMod(scene, attacker, weapon, battle.combatants));
    // Couvert de PONT du défenseur (#248) : le servant d'un poste (`crewPosteOf`, chef ET support) ou qui se tient sur
    // une case des ponts d'une coque posée (`provenanceDesNavires`), ou à bord d'un véhicule sans ponts (`vehiculeDeBord`), reçoit le couvert de la coque (`couvertDuPoste`), celui d'un Sabord derrière ses volets ouverts (`derriereDesVolets`),
    // le plus protecteur avec celui du terrain et celui de sa station (`stationTenue`). Une cible au statut `sansCouvertDeStructure` perd le couvert de Structure
    // (arêtes et coque), une cible inanimée celui de la coque. MDG 12 l.364 ; MSRC 12 l.85 ; AA 10 l.23 ; MSRC 12 l.111.
    const exposee = sansCouvertDeStructure(target, cat);
    const abord = vehiculeDeBord(battle.combatants, target, cat);
    const servi = crewPosteOf(target.id, battle.combatants);
    const bord = target.pos && provenanceDesNavires(scene, cat).cases.get(`${target.pos.x},${target.pos.y},${target.pos.z ?? 0}`);
    const coque = exposee || isInanimate(target) ? undefined : servi?.hull ?? abord ?? (bord === undefined ? undefined : inBattleId(battle, bord));
    const station = exposee ? undefined : stationTenue(battle.combatants, target, cat)?.cover;
    const cover = los.blocked ? 'none' : exposee ? los.cover : couvertDuTir(scene, los.cover, corpsA!, corpsC!, cat);
    couvrir(couvertLePlusProtecteur(couvertLePlusProtecteur(cover, exposee ? 'none' : couvertDuBord(battle.combatants, attacker, target, cat)), couvertLePlusProtecteur(coque ? couvertDuPoste(coque, servi?.poste, cat, !!servi || !!abord || derriereDesVolets(scene, corpsA!, corpsC!, cat)) : 'none', station ?? 'none')));
    obscurite.forEach(poser); // sommée sous le plafond de `combineMods` (LDB 14 l.95)
    // Tir en bougeant (LDB 14 l.70 ; CRB 036 l.161) : sous `avantLeTir`, le seul déplacement déjà parcouru avant l'Action de
    // qui tient le tour ; sinon si l'on bouge ET tire au même Round. Le Mouvement étant
    // DÉCOMPOSABLE (on peut bouger APRÈS le tir), qui agit en héros (`agitEnHeros`) et garde sa mobilité encaisse la pénalité par défaut ;
    // il ne l'évite qu'en décidant de tirer IMMOBILE (tirImmobile → consomme son Mouvement, cf. `coupAuJet.resoudreLeCoup`)
    // — ou s'il NE PEUT PAS bouger (Mouvement effectif 0 : Empêtré/Surpris…), il est immobile d'office.
    // L'IA/ennemi (pas d'option) : seulement s'il a effectivement bougé ce Tour. À bord d'un véhicule sans ponts, on ne
    // tire pas en bougeant.
    const mobileShot = !vehiculeDeBord(battle.combatants, attacker, cat) && (tourne || (entreeDe('regles', 'tir-en-mouvement', cat)?.avantLeTir ? battle.movedPreAction && tientLeTour(battle, attacker.id)
      : agitEnHeros(get(), attacker)
      ? (battle.movementUsed > 0 || (mountMovement(battle, attacker, echelleDe(scene), cat) > 0 && !opts?.tirImmobile))
      : battle.movementUsed > 0));
    if (mobileShot) poser(ligneDeRegle('tir-en-mouvement', 'tir-en-mouvement', undefined, cat));
    if ((attacker.altitude ?? 0) > 0 || (mobileShot && mouvementDeVol(attacker, cat) != null)) poser(enVol());
    // Tir dans la mêlée : sa ligne, quand la cible a des engagés qui la font ; sans eux, ni pénalité NI tir dévié.
    // LDB 14 l.112-116 ; CRB 036 l.203
    if (!opts?.dansLeTas && engagesDuTirDansLaMelee(battle, attacker, target, cat).length) poser(ligneDeRegle('tir-dans-un-combat-au-corps-a-corps', 'tir-dans-la-melee', { canal }, cat)); // « Tirer dans le tas » la REMPLACE (LDB 14 l.116 ; CRB 036 l.205)
    env.push(...mountedAttackMods(battle, attacker, target, weapon, cat)); // LDB 14 l.180 ; CRB 036 l.240 ; SWC 05 l.157
    // « Tirer dans le tas » (LDB 14 l.106) : selon la taille du groupe serré.
    if (opts?.dansLeTas) poser(crowdMod(crowdEligible(scene, battle, attacker, target, cat).length, cat));
    return { env, blocked: null };
  }
  if (subi) poser(weatherAttackLine(subi, canal, cat)); // LDB 14 l.76
  obscurite.forEach(poser);
  // L'espace clos de l'attaquant, au rang d'Allonge de son arme : LDB 14 l.74 ; CRB 036 l.168 ; LDB 10 « Combattant en espace clos ».
  const rang = meleeReachRank(weapon);
  const moyenne = REACH_IDS.indexOf('moyenne');
  if (rang !== null && rang >= moyenne && !reglesIgnorees(attacker, weapon, cat).has('espace-clos') && estUnEspaceClos(scene, caseAttaquant, cat))
    poser(ligneDeRegle('espace-clos', rang > moyenne ? 'allonge-superieure' : 'allonge-moyenne', { canal }, cat));
  // Le coup par-dessus une arête : arbitrages #4105 du 2026-11-13 et #4291 du 2026-11-15 ; croisée, règle `combat-croisee-melee-difficulte`.
  if (corpsA && corpsC) {
    const croisee = couvertDepuisDifficulte(regle('combat-croisee-melee-difficulte', cat));
    couvrir(couvertDuCoup(scene, corpsA, corpsC, () => croisee, cat));
  }
  if (enBataille && !sansCouvertDeStructure(target, cat)) couvrir(couvertDuBord(enBataille.combatants, attacker, target, cat));
  // Météo « Tests physiques » (EDOC 8 l.82) : canal unique `weatherTestMods` (attackModifiers, `attacker.envWeather`),
  // pour l'attaque, la défense et les activités (#341).
  // Flanc/dos (LDB 14 l.62) : attaquer un adversaire ENGAGÉ dans le dos ou sur les côtés —
  // orientation du défenseur AVANT cette attaque (il se retourne vers l'attaquant ENSUITE, applyAttackResult) ; DPG 26 l.34.
  const tFacing = capEnCombat(get(), target.id);
  const flankRear = !!(tFacing && isEngaged(target, get().battle?.combatants ?? []) && corpsA && corpsVise && isFlankOrRear(tFacing, directionDesCorps(scene, corpsVise, corpsA, cat)));
  if (flankRear && !assiseFerme(target, cat)) poser(ligneDeRegle('attaque-de-flanc-ou-de-dos', 'flanc-ou-dos', undefined, cat));
  if (denivele > STEP_MAX_M && !reglesIgnorees(attacker, weapon, cat).has('cible-en-contrebas')) poser(ligneDeRegle('cible-en-contrebas', 'en-contrebas', undefined, cat));
  if (-denivele > STEP_MAX_M) poser(ligneDeRegle('cible-en-contrebas', 'en-hauteur', undefined, cat));
  if (enBataille) {
    poser(surnombreDeLAttaque(scene, enBataille.combatants, attacker, target, cat)); // LDB 14 l.110 ; CRB 036 l.167, l.195
    env.push(...mountedAttackMods(enBataille, attacker, target, weapon, cat)); // LDB 14 l.180-181 ; CRB 036 l.240-241 ; SWC 05 l.157
  }
  return { env, blocked: null, flankRear };
}

/** Environnement de défense — SOURCE UNIQUE des lignes de contexte du jet de défense de `defenseur`, par mode,
 *  symétrique d'`attackEnv` : l'aperçu et le jet les lisent, l'attente (`AttaqueDue`, `DefenseDue`) les fige à
 *  sa création ; le réglage de l'arme de parade (`armeDeParade`, celle que le jet lira) les recalcule. Esquive : la monture ou
 *  la plate-forme (`mountedDodgeMods`) et le sol profond sous le défenseur. Parade : `attaquant` dans le noir pour le défenseur
 *  (`eclairagePourLePorteur` sous le champ de lumière de l'attaque), les rangées de `cible-dissimulee` au canal
 *  du Corps à corps, contre la mêlée comme contre le tir ; l'espace clos du pareur à l'Allonge de `armeDeParade` ; la
 *  rangée de `defense-contre-les-grosses-creatures` à l'écart de Taille, hors Nuée. Sans attaquant (Désengagement),
 *  l'Esquive seule. PUR.
 *  LDB 14 l.74, l.79, l.82, l.184 ; LDB 85 l.253, l.370 ; CRB 024 l.31 ; CRB 036 l.72-74, l.151 ; CRB 115 l.230, l.308 */
export function defenseEnv(s: JeuAvecCatalogue, defenseur: Combatant, attaquant: Combatant | undefined, armeDeParade: Weapon | undefined): LignesDeDefense {
  const cat = catalogueDu(s);
  const caseDuDefenseur = defenseur.pos ?? s.partyPos;
  // Le sol sous le défenseur (`terrains.json › terrainDifficile`) : LDB 14 l.82.
  const sol = s.scene ? terrainEntree(terrainSousLeCorps(s.scene, caseDuDefenseur, cat), cat)?.terrainDifficile : undefined;
  const esquive = [
    ...mountedDodgeMods(s.battle?.combatants ?? [], defenseur, cat),
    ...(sol === 'profond' ? [ligneDeRegle('neige-eau-terrain-difficile', 'esquive-en-terrain-profond', undefined, cat)].filter((l) => l !== null) : []),
  ];
  if (!attaquant) return { parade: [], esquive };
  const enBataille = s.battle && withAttackerAt(s.battle, attaquant);
  const eclairage = eclairagePourLePorteur({ ...s, battle: enBataille ?? null }, defenseur, caseDuDefenseur, attaquant.pos ?? caseDuDefenseur, cat);
  const noir = !apercoit(defenseur, attaquant, cat, 'net')
    ? [ligneDeRegle('cible-dissimulee', 'invisible', { canal: 'melee' }, cat)] // VDM 12 l.554
    : eclairage === 'noir'
    ? (['combat-rapproche-dans-le-noir', 'obscurite'] as const).map((cle) => ligneDeRegle('cible-dissimulee', cle, { canal: 'melee' }, cat))
    : [];
  const rang = meleeReachRank(armeDeParade);
  const clos = rang !== null && rang > REACH_IDS.indexOf('moyenne') && !reglesIgnorees(defenseur, armeDeParade, cat).has('espace-clos') && estUnEspaceClos(s.scene!, caseDuDefenseur, cat)
    ? [ligneDeRegle('espace-clos', 'parade-allonge-superieure', { canal: 'melee' }, cat)]
    : [];
  const plusGrand = attaquant.swarm || defenseur.swarm ? null : ligneParSeuil('defense-contre-les-grosses-creatures', sizeGap(attaquant.size, defenseur.size, cat), cat);
  const deLArme = lignesDuTestALObjet(armeDeParade, () => groupesDesPresents(s, defenseur), cat); // ADE II 04 l.168
  const sansAllonge = reglesIgnorees(attaquant, undefined, cat).has('allonge-longueur-d-arme'); // CRB 021 l.336
  return { parade: [...noir, ...clos, plusGrand, ...deLArme].filter((l) => l !== null), esquive, autrePartie: attaquant.id, ...(sansAllonge ? { sansAllonge } : {}) };
}

/** Distance en cases entre les corps qui portent l'attaque et sa cible (LDB 14 l.175-187). */
export function distanceDeLAttaque(
  { scene, battle }: Pick<Jeu, 'scene' | 'battle'>,
  attacker: Combatant, target: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus(),
): number {
  if (seLargue(weapon, cat)) return hauteurDeLargage(attacker) / sceneMetresPerTile(scene);
  const mesurer = weapon.type === 'distance' ? distanceDeCombat : distanceDeContact;
  return battle
    ? mesurer(scene, attackGeomOf(battle, attacker, weapon), combatGeomOf(battle, target), cat)
    : mesurer(scene, attacker, target, cat);
}

/** La feinte que la Melee Attack en cours (`attaqueEnCours`) offre à son attaquant (`feinteOfferte`), `undefined` hors
 *  mêlée. CRB 021 l.262 */
export function feinteDuCoupEnAttente(s: Jeu & Partial<CatalogueDeLaPartie>): RefDesignee | undefined {
  const { battle } = s;
  const pa = attaqueEnCours(s);
  const attaquant = pa && battle ? inBattleId(battle, pa.attackerId) : undefined;
  const cible = pa && battle ? inBattleId(battle, pa.targetId) : undefined;
  if (!pa || !battle || !attaquant || !cible) return undefined;
  const cat = catalogueDu(s);
  const arme = attackWeaponOf(objetDuNarratif(s.campaignNarratif, cat), s.scene, battle, attaquant, cible, pa, cat);
  return arme.type === 'melee' ? feinteOfferte(battle, attaquant, cible, cat) : undefined;
}

/** Le dé que l'arme de l'attaque en cours (`attaqueEnCours`) peut, au su du groupe, imposer au tir, chargé, `undefined` sans lui. DPG 34 l.437 */
export function tirImposeEnAttente(s: Jeu & Partial<CatalogueDeLaPartie>): OpChargee<'imposeLeDe'> | undefined {
  const { battle } = s;
  const pa = attaqueEnCours(s);
  const attaquant = pa && battle ? inBattleId(battle, pa.attackerId) : undefined;
  const cible = pa && battle ? inBattleId(battle, pa.targetId) : undefined;
  if (!pa || !battle || !attaquant || !cible) return undefined;
  const cat = catalogueDu(s);
  const arme = attackWeaponOf(objetDuNarratif(s.campaignNarratif, cat), s.scene, battle, attaquant, cible, pa, cat);
  const objet = arme.type === 'distance' ? objetSourceDeLArme(attaquant, arme) : undefined;
  return objet && opChargeeDesQualites(objet, resolveQualities(objet, cat), 'imposeLeDe', s.gameTime, (op) => op.test === 'tirCritique');
}
