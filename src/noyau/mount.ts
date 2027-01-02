/**
 * Combat monté (LDB 14 l.173-185) — APPAIRAGE cavalier↔monture, DYNAMIQUE (Monter/Descendre en jeu).
 * Un cavalier (`mountId`) et sa monture (`riderId`) sont deux Combattants distincts ; le couple PARTAGE
 * la position et l'empreinte de la MONTURE (souvent Grande → 2×2). Module-feuille pur (aucun import de
 * combat/) : mute les combattants, l'appelant (store) re-set la bataille + émet SCENE_DIRTY.
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { entreeDeFait, type Applique } from '../engine/faits';
import { campOf } from '../engine/relations';
import type { Combatant, Weapon } from '../engine/types';
import { armeTientUnPion, isOutOfAction } from '../engine/poseDesEtats';
import { conditionGating } from '../engine/porteeDUnTest';
import { hasCondition, peutPrendrePourCible } from '../engine/conditions';
import { combinerLElan, partenaireDElan, priveDElan, quitterLaReserve, type ElanEnSelle } from '../engine/elan';
import { groupAdvantage, mirrorPools } from '../engine/advantagePool';
import { hasSkillAdvance, possesses, testValue } from '../engine/skills';
import { sujetDansLEau } from '../engine/nage';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { effectiveMovement, mouvementDeVol } from '../engine/encumbrance';
import { hullNavalTraits } from '../engine/navalTraits';
import { RANGEES_DE_REGLE, estRegleAUneRangee, type RegleChiffree } from '../engine/ruleRefs';
import { stationOuverte, tireLaCoque } from '../engine/shipCritical';
import { sizeFromTraits, sizeGap, type SizeCategory, tailleCourante } from '../engine/size';
import { isVehicle, seDeplace } from '../engine/coque';
import { dirigeSansAction, fearSizeAsMount, fleeMovementBonus, reglesIgnorees, runMovementBonus, verseUnMoveDeFuite } from '../engine/combatFeatures/dispatch';
import type { AttackOptions } from '../engine/modeDeCombat';
import type { LigneDeModificateur, LigneDeSource } from '../engine/types';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { bonusDeForce } from '../engine/characteristics';
import { passiveMods } from '../engine/trauma';
import { assertAttackWeapon } from '../engine/combat';
import { weaponLoaded } from '../engine/weaponLoad';
import { ligneDeRegle, rangeeDeRegle, rangeesDeRegle } from '../engine/reglesChiffrees';
import type { TestDe } from '../engine/ruleRefs';
import { cibleDeMeleeOuverte, detourneDe, disengageFrom, isEngagedWith, reachTiles, meleeReachTiles, meleeReachRank } from '../engine/engagement';
import { Scene, heightAt, isWalkable } from './monde/scene';
import { gradeBetween } from './monde/relief';
import { tileKey } from './monde/path';
import { gacherLaVisee } from './visee';
import { echelleDe, estContinue, sceneMetresPerTile, type Echelle } from '../geometry/grid';
import {
  occupiesTile,
  corpsDe,
  directionDesCorps,
  footprintN,
  distanceDeContact,
  porteParLaScene,
  auContact,
  EN_DECA_M,
  rayonDuCorps,
} from './monde/footprint';
import { casesTenues, corpsEnPlace, isFlankOrRear, placesEnCercles } from './monde/combatGeometry';
import { capEnCombat } from './planDeNavire';
import { rotateDir8 } from '../geometry/dir8';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { placeCombatant } from './monde/spawn';
import { accepteUnCavalier, hasNoRun, isSkittishMount, multiplicateurDeFoulee, runMultiplier, traitCapability } from '../engine/traits/dispatch';
import { meleeWarMachineHullOf } from './siegePush';
import {
  shipOfCrew,
  stationTenue,
  vehiculeDeBord,
  bordDe,
  bordTenu,
} from './monde/shipPostes';
import { isInanimate, structureImmune } from '../engine/structures';
import {
  approcheUtile,
  type Pt,
  nApprochePas,
} from './monde/path';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import { unTourDeMoins, type OpsCtx } from '../engine/ops/contexte';
import { corpsDuCouple, inBattleId, possessionEnJeu, tientLeTour } from './monde/combatants';
import { casesDansLaPortee, distanceEntre, porteeEnCases } from '../engine/grid';
import { distanceDeCourse, metresParPointDeMouvement } from '../engine/movement';
import { hasCapability, itemCapability } from '../engine/capabilities';
import { equipConflicts, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { reachRankOf } from '../engine/items/arme';
import { armeTenueDe } from '../engine/items/lots';
import { poserLInventaire } from '../engine/items/pose';
import { nomDe } from '../engine/nom';
import { profilDeLaBete, type Possession } from '../engine/possession';
import { profilDuPorteur } from '../engine/statblock';
import type { RefDesignee } from '../data/schemas/grammaire/ref';

/** Ce combattant chevauche-t-il une monture (= cavalier) ? */
export const isRider = (c: Combatant): boolean => !!c.mountId;
/** Ce combattant porte-t-il un cavalier (= monture) ? */
export const isMount = (c: Combatant): boolean => !!c.riderId;

/** La bête `c` de `combatants` n'a pas de tour d'initiative propre (exclue de `battle.order`) : montée, si un de ses Traits
 *  porte `skittishMount` sous `cat` ou, quand `montureNonDresseeSansTour` de la fiche `diriger-la-monture` le dit, si aucun
 *  dressage n'en fait une `montureDeGuerre` ; tirant son véhicule (`tireLaCoque`), si elle n'est pas dressée pour la guerre
 *  (`montureNonDressee`). LDB 14 l.180 ; AA 67 l.29-31 ; CRB 115 l.274 ; SWC 05 l.157 */
export function sansTourPropre(combatants: readonly Combatant[], c: Combatant, cat: Catalogue): boolean {
  if (c.riderId) return isSkittishMount(c, cat) || (!!entreeDe('regles', DIRIGER, cat)?.montureNonDresseeSansTour && montureNonDressee(c, cat));
  return !!vehiculeDeBord(combatants, c, cat) && tireLaCoque(c, cat) && montureNonDressee(c, cat);
}

/** `c` tire-t-il un navire en état (`tireLaCoque`), dont le cap et l'allure mènent seuls sa place ? TOS 24 l.11 */
function retenuAuHarnais(combatants: readonly Combatant[], c: Combatant, cat: Catalogue): boolean {
  if (!tireLaCoque(c, cat) || !stationTenue(combatants, c, cat) || vehiculeDeBord(combatants, c, cat)) return false;
  const coque = shipOfCrew(combatants, c.id);
  return !!coque && !isOutOfAction(coque, cat);
}

/** La fiche de l'Action dirigée, et la clé d'imputation (`freeAttacksThisRound`) de l'Action de la monture. */
export const DIRIGER = 'diriger-la-monture';

/** `monture` a-t-elle déjà joué son Action de ce Round, à son tour (`advanceTurn`) ou dirigée par son cavalier ? AA 67 l.13 */
export const actionDeLaMonturePrise = (monture: Combatant): boolean => !!monture.freeAttacksThisRound?.[DIRIGER];

/** L'Action de ce Round de `monture` est prise. AA 67 l.13 */
export function prendreLActionDeLaMonture(monture: Combatant): void {
  monture.freeAttacksThisRound = { ...monture.freeAttacksThisRound, [DIRIGER]: (monture.freeAttacksThisRound?.[DIRIGER] ?? 0) + 1 };
}

/** Celui dont le geste de `c` est l'acte : le cavalier qui a dirigé l'Action de sa monture à son Tour, sinon `c`. AA 67 l.13-15 ; LDB 40 l.25-31 */
export function auteurDeLActe(battle: BattleState | null, c: Combatant, cat: Catalogue): Combatant {
  const cavalier = battle && c.riderId && sansTourPropre(battle.combatants, c, cat) && actionDeLaMonturePrise(c) ? inBattleId(battle, c.riderId) : undefined;
  return cavalier && tientLeTour(battle, cavalier.id) ? cavalier : c;
}

/** `cavalier` dirige-t-il `monture` sans Test ni Action : le Talent (`dirigeSansAction`), et la Compétence Chevaucher de cette
 *  monture (`chevaucher`). AA 67 l.15 ; LDB 10 l.152 ; CRB 021 l.538 */
export const dirigeLibrement = (cavalier: Combatant, monture: Combatant, cat: Catalogue): boolean =>
  dirigeSansAction(cavalier, cat) && possesses(cavalier, chevaucher(monture, cat), cat);

/** `c` lance-t-il sa monture à la Course sans y mettre son Action (`dirigeLibrement`) ? AA 67 l.15 */
export function courtSansAction(battle: BattleState, c: Combatant, cat: Catalogue): boolean {
  const monture = mountOf(battle, c);
  return !!monture && dirigeLibrement(c, monture, cat);
}

/** Les adversaires que `monture` peut frapper à son Allonge, moins `exclus`. Dressée pour la guerre, ou de tour
 *  propre (`sansTourPropre`), tous ; sinon ceux qui se sont Engagés avec elle, à défaut tous, à défaut aucun si elle est
 *  Nerveuse. AA 67 l.29-38 ; LDB 13 l.169-171 ; LDB 09 l.219 */
export function ciblesDeLaMonture(scene: Scene | null, battle: BattleState, monture: Combatant, cat: Catalogue, exclus: readonly string[] = []): Combatant[] {
  const allonge = meleeReachTiles(monture.weapons, echelleDe(scene));
  const aPortee = battle.combatants.filter((c) => peutPrendrePourCible(monture, c, cat) && !!c.pos && !exclus.includes(c.id)
    && !detourneDe(monture, c, battle.combatants, cat) && cibleDeMeleeOuverte(monture, c, battle.combatants, cat) && distanceDeContact(scene, monture, c, cat) <= allonge);
  if (!montureNonDressee(monture, cat) || !sansTourPropre(battle.combatants, monture, cat)) return aPortee;
  const assaillants = aPortee.filter((c) => isEngagedWith(monture, c, cat));
  return assaillants.length || isSkittishMount(monture, cat) ? assaillants : aPortee;
}

/** Les cibles parmi lesquelles `cavalier` dirige sa monture : toutes celles d'une monture dressée pour la guerre ; d'une autre, la
 *  seule qu'elle prend. AA 67 l.33-38 */
export function ciblesDirigees(scene: Scene | null, battle: BattleState, cavalier: Combatant, cat: Catalogue): Combatant[] {
  const monture = mountOf(battle, cavalier);
  if (!monture) return [];
  const cibles = ciblesDeLaMonture(scene, battle, monture, cat);
  return montureNonDressee(monture, cat) ? cibles.slice(0, 1) : cibles;
}

/** La monture chevauchée par `rider` (ou undefined). */
export const mountOf = (battle: Pick<BattleState, 'combatants'>, rider: Combatant): Combatant | undefined =>
  rider.mountId ? inBattleId(battle, rider.mountId) : undefined;

/** Le Bonus de Force et la Taille des Dégâts d'une Charge montée, selon `chargeAvecLaTailleDeLaMonture` de la fiche
 *  `combat-monte` sous `cat` ; `undefined` hors Charge ou sans monture. SOURCE UNIQUE du jet d'origine et de ses
 *  re-dérivations. LDB 14 l.181 ; CRB 036 l.243 */
export const chargeDmgProxy = (combatants: Combatant[] | undefined, rider: Combatant, fromCharge: boolean | undefined, cat: Catalogue): AttackOptions['dmgProxy'] => {
  const m = fromCharge && rider.mountId ? combatants?.find((c) => c.id === rider.mountId) : undefined;
  if (!m) return undefined;
  return entreeDe('regles', 'combat-monte', cat)?.chargeAvecLaTailleDeLaMonture
    ? { sb: bonusDeForce(m, cat), size: tailleCourante(m) }
    : { sb: Math.max(bonusDeForce(rider, cat), bonusDeForce(m, cat)), size: tailleCourante(rider) };
};

/** Ce qui change les Dégâts d'un coup de `attacker` sans toucher à son jet : la Charge montée (`chargeDmgProxy`), et la
 *  marque d'une attaque gratuite ou supplémentaire. LDB 14 l.181 ; CRB 115 l.220 */
export const dmgProxyDuCoup = (combatants: Combatant[] | undefined, attacker: Combatant, coup: { fromCharge?: boolean; gratuite?: boolean }, cat: Catalogue): AttackOptions['dmgProxy'] => {
  const charge = chargeDmgProxy(combatants, attacker, coup.fromCharge, cat);
  return coup.gratuite ? { ...charge, gratuite: true } : charge;
};
/** Le corps qui porte `c` parmi `combatants`, dont il partage la case et l'empreinte : sa monture, ou le véhicule sans
 *  ponts où il tient une station (`vehiculeDeBord`), sinon le sien. LDB 14 l.177 ; #7491 */
export const corpsQuiPorte = (combatants: readonly Combatant[], c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant =>
  (c.mountId ? combatants.find((x) => x.id === c.mountId) : undefined) ?? vehiculeDeBord(combatants, c, cat) ?? c;

/** Le corps qu'un recul, une traction ou une poussée de `c` déplace : celui qui le porte (`corpsQuiPorte`) ; aucun quand
 *  la scène tient ce corps (`porteParLaScene`). LDB 14 l.177 ; #7491 */
export function corpsQuiRecule(combatants: readonly Combatant[], c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const corps = corpsQuiPorte(combatants, c, cat);
  return corps !== c && porteParLaScene(corps, cat) ? undefined : corps;
}

/** Géométrie de COMBAT d'un combattant, à partir d'une liste brute de combattants (utilisable hors
 *  `BattleState` complet, ex. `firedWeapon`). */
export const combatGeomOfList = (combatants: Combatant[], c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant => {
  const corps = corpsQuiPorte(combatants, c, cat);
  return corps !== c ? corps : meleeWarMachineHullOf(c, combatants, cat) ?? c;
};

/** Géométrie de COMBAT d'un combattant : le corps qui le porte (`corpsQuiPorte`), la COQUE de la pièce de mêlée qu'il sert s'il est chef d'un engin de siège de mêlée servi
 *  (#210 — bélier ADE II 29 : c'est la pièce qui frappe, pas le chef qui la sert), sinon lui-même.
 *  Substitution PAR-ACTEUR (indépendante de toute arme) : réservée au côté DÉFENSEUR/cible d'une attaque
 *  (l'arme employée par l'attaquant est hors-sujet pour la géométrie de SA cible) et aux usages hors attaque
 *  (mouvement, Peur, distance de combat générique). Côté ATTAQUANT d'une attaque → `attackGeomOf`
 *  (PAR-arme, #BUG-A) : une arme personnelle ne doit JAMAIS hériter de l'allonge de la coque servie. */
export const combatGeomOf = (battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant => combatGeomOfList(battle.combatants, c, cat);

/** Géométrie D'ATTAQUE d'un combattant pour UNE arme donnée (#BUG-A, suite #210) : le corps qui le porte
 *  (`corpsQuiPorte`), quelle que soit l'arme tenue, la COQUE de la pièce de mêlée servie
 *  SEULEMENT si `weapon` EST cette pièce (identité du poste) — une arme personnelle du chef (épée…) ne
 *  bénéficie JAMAIS de l'allonge de l'engin qu'il sert, et réciproquement. SOURCE UNIQUE pour un site
 *  d'ATTAQUE (aperçu/plan/résolution/tir/choix d'arme) : `combatGeomOf` (par-acteur) reste réservé au
 *  DÉFENSEUR/cible et aux usages hors attaque. */
export const attackGeomOfList = (combatants: Combatant[], c: Combatant, weapon: Weapon | null | undefined, cat: Catalogue = catalogueDuProcessus()): Combatant => {
  const corps = corpsQuiPorte(combatants, c, cat);
  if (corps !== c) return corps;
  if (weapon?.uid && weapon.uid === c.mannedPoste?.item.uid) {
    const hull = meleeWarMachineHullOf(c, combatants, cat);
    if (hull) return hull;
  }
  return c;
};
export const attackGeomOf = (battle: BattleState, c: Combatant, weapon: Weapon | null | undefined, cat: Catalogue = catalogueDuProcessus()): Combatant =>
  attackGeomOfList(battle.combatants, c, weapon, cat);

/** Arme de MÊLÉE de `attacker` la plus UTILE contre `target` — chaque candidate évaluée avec SA PROPRE
 *  géométrie (`attackGeomOfList`, #BUG-A) et parmi celles À PORTÉE, celle qui peut effectivement BLESSER
 *  `target` gagne sur celle qui ne le peut pas (`structureImmune`, ADE II 29 l.140 : seul un Bélier
 *  abîme une porte) — jamais un `if` bélier : règle GÉNÉRALE « utile bat inutile », qui rejoue pour toute
 *  future immunité d'arme/cible. Repli sur la 1ʳᵉ candidate à portée (même immunisée) si aucune n'est utile
 *  — mieux vaut un choix cohérent qu'aucun. `undefined` si aucune arme de mêlée n'atteint la cible. */
export function meleeWeaponInRangeList(scene: Scene | null, combatants: Combatant[], attacker: Combatant, target: Combatant, weapons: Weapon[] = attacker.weapons, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  const tGeom = combatGeomOfList(combatants, target, cat);
  const inRange = weapons.filter((w) => w.type === 'melee' && distanceDeContact(scene, attackGeomOfList(combatants, attacker, w, cat), tGeom, cat) <= reachTiles(w, echelleDe(scene)));
  return inRange.find((w) => !structureImmune(w, target, cat)) ?? inRange[0];
}
export function meleeWeaponInRange(scene: Scene | null, battle: BattleState, attacker: Combatant, target: Combatant, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  return meleeWeaponInRangeList(scene, battle.combatants, attacker, target, undefined, cat);
}

/** Armes PERSONNELLES d'un combattant — HORS l'arme dérivée du poste qu'il sert (`mannedPoste`), si un
 *  poste est servi. « Un intent, une entrée » : l'option d'attaque GÉNÉRIQUE ('arme', `availableAttacks`)
 *  et l'option DÉDIÉE « Servir <pièce> » (`weaponUid` épinglé) se recouvraient sinon pour une pièce de
 *  MÊLÉE servie (l'auto-choix générique prenait l'épée OU le bélier au hasard des géométries) — la pièce
 *  servie reste accessible UNIQUEMENT par choix explicite (`weaponUid`, posé par l'option 'poste' et par
 *  l'IA). PUR. */
function personalWeaponsOf(attacker: Combatant): Weapon[] {
  const posteUid = attacker.mannedPoste?.item.uid;
  return posteUid ? attacker.weapons.filter((w) => w.uid !== posteUid) : attacker.weapons;
}

/**
 * COMPTEUR des `weaponUid` FOURNIS mais INTROUVABLES dans `attacker.weapons` (#1153) — sonde partagée,
 * patron `REDERIVATIONS`/`ANONYMES`. `c.weapons` ne contient que le loadout ACTIF (`recomputeLoadout`,
 * `engine/items/armesDuPorteur.ts`) : un uid d'arme possédée mais non tenue n'y est PAS. Retomber en silence sur le
 * re-choix (la mêlée l'emporte dès qu'elle est à portée) faisait d'un tir une frappe au 2ᵉ passage.
 */
export const ARME_INTROUVABLE = { vues: 0, dites: new Set<string>() };

/** Choix d'arme d'ATTAQUE PAR-ARME (#BUG-A) : l'arme EXPLICITE `weaponUid` si posée (pièce servie
 *  épinglée par l'option « Servir », ou choix de l'IA), sinon la mêlée PERSONNELLE la plus UTILE à
 *  portée, hors l'arme qui tient un pion (`armeTientUnPion`, LDB 62 l.256) (`meleeWeaponInRangeList` sur `personalWeaponsOf` — géométrie propre + `structureImmune` ; la
 *  pièce de siège servie n'est JAMAIS auto-choisie, cf. `personalWeaponsOf`), sinon le fallback générique
 *  `assertAttackWeapon` (préfère une arme à distance, la première prête, `weaponLoaded`). Remplace tout `assertAttackWeapon(weapons, adj)`
 *  où `adj` était calculé PAR-ACTEUR (bug vécu : une arme personnelle héritait de l'allonge de la coque
 *  servie — #203/#210 suite). Variante `List` utilisable hors `BattleState` complet (ex. `firedWeapon`).
 *
 *  Un `weaponUid` fourni et INTROUVABLE n'est jamais un choix par défaut : c'est un appelant qui
 *  désigne une arme que le combattant ne TIENT pas. Le fait se crie (DEV) au lieu de se traduire en
 *  arme différente — la re-dérivation d'un jet déjà résolu en dépendait. */
export function pickAttackWeaponList(scene: Scene | null, combatants: Combatant[] | undefined, attacker: Combatant, target: Combatant, weaponUid?: string, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const chosen = weaponUid ? attacker.weapons.find((w) => w.uid === weaponUid) : undefined;
  if (chosen) return chosen;
  if (weaponUid) {
    ARME_INTROUVABLE.vues += 1;
    // UNE fois par uid : les chemins de RENDU (aperçu d'attaque, viseur) rejouent cette résolution à
    // chaque image — un cri par frame noierait le signal au lieu de le porter.
    if (!ARME_INTROUVABLE.dites.has(weaponUid)) {
      ARME_INTROUVABLE.dites.add(weaponUid);
      console.error(`[combat] arme « ${weaponUid} » demandée mais absente des armes TENUES de ${attacker.label ?? attacker.id} `
        + `(${attacker.weapons.map((w) => w.uid ?? '—').join(', ') || 'aucune'}) — \`weapons\` ne porte que le loadout ACTIF. `
        + 'Le choix retombe sur l\'auto-sélection : un jet déjà résolu peut changer d\'arme.');
    }
  }
  const personal = personalWeaponsOf(attacker);
  const parDefaut = (auContact: boolean) => (auContact ? undefined : personal.find((w) => w.type === 'distance' && weaponLoaded(attacker, w))) ?? assertAttackWeapon(personal, auContact, cat);
  if (!combatants) return parDefaut(distanceDeContact(scene, attacker, target, cat) <= meleeReachTiles(personal, echelleDe(scene)));
  return meleeWeaponInRangeList(scene, combatants, attacker, target, personal.filter((w) => { const { uid } = armeTenueDe(w, personal); return !uid || !armeTientUnPion(combatants, uid); }), cat) ?? parDefaut(false);
}
export function pickAttackWeapon(scene: Scene | null, battle: BattleState, attacker: Combatant, target: Combatant, weaponUid?: string, cat: Catalogue = catalogueDuProcessus()): Weapon {
  return pickAttackWeaponList(scene, battle.combatants, attacker, target, weaponUid, cat);
}

/** Cavalier émérite (AA 86 l.25) : Taille EFFECTIVE de `self` face à la Peur/Terreur causée par la TAILLE
 *  de l'adversaire. Le porteur du Talent, une fois monté, compte la Taille de sa MONTURE (« confiant une
 *  fois monté »). `undefined` (→ l'appelant retombe sur la Taille de `self`) s'il n'a pas le Talent ou n'est pas
 *  monté. Passé à `fearSourceFor(self, foe, ⇐)` : seul le versant Taille est concerné, jamais un
 *  `causesPeur`/`causesTerreur` de statbloc (un démon fait toujours peur, RAW). */
export function riderFearSize(battle: BattleState, self: Combatant, cat: Catalogue = catalogueDuProcessus()): SizeCategory | undefined {
  if (!fearSizeAsMount(self, cat)) return undefined;
  const monture = mountOf(battle, self);
  return monture && tailleCourante(monture);
}

/** Le Test que fait le cavalier de `monture` : Chevaucher, à la Spécialisation de cette monture quand son profil en porte une que
 *  la Compétence connaît. LDB 14 l.177 ; LDB 09 l.112 ; AA 67 l.44 */
export function chevaucher(monture: Combatant | undefined, cat: Catalogue): RefDesignee {
  const spec = profilDuPorteur(monture?.porteurDeFiche, cat)?.specialisationDeDressage;
  return { id: 'chevaucher', ...(spec && entreeDe('skills', 'chevaucher', cat)?.specs?.some((s) => s.id === spec) ? { spec } : {}) };
}

/** Le Test de fiche que jette `c` dans `battle`, sur la seule voie de Chevaucher en selle (`chevaucher`), à la nage dans l'eau
 *  (`sujetDansLEau`) : la Course, le saut et la poursuite. LDB 14 l.177 ; LDB 09 l.374 ; CRB 032 l.47 ; CRB 036 l.239 */
export function testDuCavalier<T extends SujetDuJet & { readonly ou?: unknown }>(battle: BattleState, c: Combatant, test: T, cat: Catalogue): T {
  const monture = mountOf(battle, c);
  return monture ? { ...test, skill: chevaucher(monture, cat), ou: undefined } : sujetDansLEau(c, test, cat);
}

/** Le sujet du geste inhabituel que `c` fait en selle : la plus basse de sa Compétence `sujet` et de Chevaucher
 *  (`chevaucher`) ; `sujet` à pied. CRB 032 l.53 */
export function sujetDuGesteEnSelle<T extends SujetDuJet>(battle: BattleState, c: Combatant, sujet: T, cat: Catalogue): T {
  const monture = mountOf(battle, c);
  if (!monture) return sujet;
  const enSelle = { ...sujet, skill: chevaucher(monture, cat), characteristic: undefined };
  return testValue(c, enSelle, undefined, cat) < testValue(c, sujet, undefined, cat) ? enSelle : sujet;
}

/** Le corps qui porte `c` se tient-il en l'air de ses propres ailes, ni véhicule ni à bord ? LDB 85 l.433-437 ; CRB 115 l.108 */
export function enLAir(battle: Pick<BattleState, 'combatants'>, c: Combatant): boolean {
  const corps = mountOf(battle, c) ?? c;
  return (corps.altitude ?? 0) > 0 && !isVehicle(corps) && !shipOfCrew(battle.combatants, corps.id);
}

/** `c`, en l'air ou parti en vol ce Tour (`BattleState.partiEnVol`), ne se déplace qu'au Vol : le geste qui part du sol lui est
 *  refusé. LDB 85 l.435 ; CRB 115 l.108 */
export const refusEnVol = (battle: Pick<BattleState, 'combatants' | 'partiEnVol'>, c: Combatant): RaisonDuRefus | null =>
  (battle.partiEnVol === c.id || enLAir(battle, c) ? { motif: 'enVol', qui: nomDe(c) } : null);

/** Le cavalier porté par `mount` (ou undefined). */
export const riderOf = (battle: BattleState, mount: Combatant): Combatant | undefined =>
  mount.riderId ? inBattleId(battle, mount.riderId) : undefined;

/** `c` et l'autre corps de son couple (`corpsDuCouple`) quittent l'Engagement de `foe`. CRB 035 l.57 ; arbitrage
 *  #4202 */
export function desengagerLeCouple(battle: Pick<BattleState, 'combatants'>, c: Combatant, foe: Combatant): void {
  for (const corps of corpsDuCouple(battle, c)) disengageFrom(corps, foe);
}

/** Distance de Chebyshev entre une case et l'empreinte d'un combattant (0 = sur l'empreinte). */
function tileToFootprint(c: Combatant, x: number, y: number, cat: Catalogue = catalogueDuProcessus()): number {
  if (!c.pos) return Infinity;
  const n = footprintN(c, cat);
  const dx = x < c.pos.x ? c.pos.x - x : x > c.pos.x + n - 1 ? x - (c.pos.x + n - 1) : 0;
  const dy = y < c.pos.y ? c.pos.y - y : y > c.pos.y + n - 1 ? y - (c.pos.y + n - 1) : 0;
  return Math.max(dx, dy);
}

/** `rider` (à pied, libre) peut-il enfourcher `mount` ? Monture vivante, SANS cavalier, qui l'accepte (`accepteUnCavalier`),
 *  au contact (`auContact`, arête, plafond et hauteur compris) ou sur son empreinte, et `rider` n'est pas déjà monté. */
export function canMount(scene: Scene | null, rider: Combatant, mount: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (rider.id === mount.id || rider.mountId || mount.riderId) return false;
  if (isOutOfAction(rider, cat) || isOutOfAction(mount, cat) || !rider.pos || !mount.pos) return false;
  if (!accepteUnCavalier(mount, rider, cat)) return false;
  return auContact(scene, rider, mount, cat);
}

/** `rider` enfourche `mount` : appairage + le cavalier monte SUR la monture (partage sa position), hors de
 *  l'eau (`estEauProfonde`) ; le lien posé, émis dans `a`. LDB 14 l.177 */
export function mountUp(rider: Combatant, mount: Combatant, a: Applique, cat: Catalogue = catalogueDuProcessus()): void {
  rider.mountId = mount.id;
  mount.riderId = rider.id;
  if (mount.pos) rider.pos = { ...mount.pos };
  delete rider.dansLEau;
  if (!groupAdvantage(cat) || priveDElan(mount)) combinerLElan(rider, mount, cat);
  a.push(entreeDeFait(rider, { genre: 'monture', cible: rider.id, camp: campOf(rider), monture: { id: mount.id, nom: nomDe(mount) }, valeur: 1 }));
}

/** AA 70 l.46 ; #4135. */
export function harnacher(rider: Combatant, mount: Combatant, cat: Catalogue = catalogueDuProcessus()): void {
  const bardes = (rider.items ?? []).filter((it) => itemCapability(it, 'armureDeMonture'));
  if (!bardes.length) return;
  poserLInventaire(rider, (rider.items ?? []).filter((it) => !bardes.includes(it)));
  const items = [...mount.items ?? []];
  for (const it of bardes) items.push({ ...it, equipped: !equipConflicts({ items }, it, cat).length });
  poserLInventaire(mount, items);
  recomputeLoadout(rider, cat);
  recomputeLoadout(mount, cat);
}

/** Case libre la plus proche pour reposer À PIED (1×1) un cavalier ou un occupant autour du corps qui le portait, sur l'ÉTAGE
 *  de ce corps (z-aware, #802) : une monture démontée en pleine muraille (`pos.z>0`) rend son
 *  cavalier au chemin de ronde, jamais téléporté au sol en contrebas, d'abord là où aucune falaise ne l'en sépare (`gradeBetween`). Au déplacement libre, `placesEnCercles`. */
export function nearestFreeFoot(battle: BattleState, scene: Scene, mount: Combatant, rider: Combatant, cat: Catalogue = catalogueDuProcessus()): Pt | undefined {
  const p = mount.pos;
  if (!p) return undefined;
  if (scene.deplacement === 'libre') return placesEnCercles(scene, p, [rayonDuCorps(rider, sceneMetresPerTile(scene), cat)], corpsEnPlace(scene, battle.combatants, rider.altitude, (c) => c.id !== rider.id, cat), cat)[0];
  const z = p.z ?? 0;
  const n = footprintN(mount, cat);
  const tenues = casesTenues(battle.combatants, rider.altitude, (c) => c.id !== rider.id && c.id !== mount.id, cat);
  const pied = heightAt(scene, p.x, p.y, z);
  /** Au-delà de toute distance de la fenêtre balayée. */
  const FALAISE = 100;
  let best: Pt | undefined;
  let bestD = Infinity;
  for (let y = p.y - 3; y <= p.y + n + 2; y++)
    for (let x = p.x - 3; x <= p.x + n + 2; x++) {
      if (occupiesTile(p, footprintN(mount, cat), x, y) || !isWalkable(scene, x, y, z, undefined, cat) || tenues.has(tileKey(x, y, z))) continue;
      const ecart = tileToFootprint(mount, x, y, cat);
      const d = ecart > 0 && gradeBetween(pied, heightAt(scene, x, y, z)) === 'cliff' ? FALAISE + ecart : ecart;
      if (d > 0 && d < bestD) { bestD = d; best = { x, y, ...(z ? { z } : {}) }; }
    }
  return best;
}

/** Le cavalier descend : on défait l'appairage et il prend la case libre la plus proche (à pied), au sol quand la monture
 *  vole ; le lien défait, émis dans `a`. */
export function dismount(battle: BattleState, scene: Scene, rider: Combatant, a: Applique, cat: Catalogue = catalogueDuProcessus()): boolean {
  const mount = mountOf(battle, rider);
  const partage = partenaireDElan(rider);
  rider.mountId = undefined;
  if (mount) {
    mount.riderId = undefined;
    if (enLAir(battle, mount)) delete rider.altitude;
    if (battle.advantagePools && groupAdvantage(cat)) mirrorPools(battle.advantagePools, battle.combatants);
    else if (partage) quitterLaReserve(mount);
    const free = nearestFreeFoot(battle, scene, mount, rider, cat);
    if (free) placeCombatant(rider, scene, free, cat, battle);
    a.push(entreeDeFait(rider, { genre: 'monture', cible: rider.id, camp: campOf(rider), monture: { id: mount.id, nom: nomDe(mount) }, valeur: -1 }));
  }
  return true;
}

/** Le corps qui compte à un Test opposé de Force : `c`, à la Taille de sa monture quand il s'y est accroché
 *  (`ConditionInstance.tenuEnSelle`). AA 69 l.29 */
export function corpsQuiForce(battle: BattleState | null | undefined, c: Combatant): Combatant {
  const monture = battle && c.conditions.some((e) => e.tenuEnSelle) ? mountOf(battle, c) : undefined;
  return monture ? { ...c, size: tailleCourante(monture), activeEffects: c.activeEffects?.filter((e) => !e.grantedTrait || sizeFromTraits([e.grantedTrait]) === null) } : c;
}

// ── Combat monté : Mouvement & modificateurs de combat (LDB 14 l.177-182) ──────────────────────────
/** Le Mouvement (caractéristique) effectif d'un combattant : celui de sa MONTURE s'il est cavalier (LDB 14 l.177),
 *  sinon le sien. Celui que lisent la Course et la Charge (LDB 15 l.18-31). */
export function mouvementDeMarche(battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return effectiveMovement(mountOf(battle, c) ?? c, cat);
}

/** Combien de fois sa Marche le corps `geom` parcourt-il de son Mouvement du tour ? 1, ou la Course de la table, Foulée
 *  comprise, quand la fiche `mouvement` porte `allure: 'course'` et que rien ne le retient à la Marche : ni Trait
 *  `noRun`, ni statut qui ne laisse que ramper. CRB 035 l.9 ; CRB 115 l.284 ; CRB 042 l.109 */
function allureDuMouvement(geom: Combatant, cat: Catalogue): number {
  const court = entreeDe('regles', 'mouvement', cat)?.allure === 'course' && !hasNoRun(geom, cat) && conditionGating(geom, cat).movement !== 'crawl';
  return court ? (metresParPointDeMouvement(cat).course / metresParPointDeMouvement(cat).marche) * multiplicateurDeFoulee(geom, cat) : 1;
}

/** Les mètres que couvre à pied le Mouvement du tour de `c`, à son allure (`allureDuMouvement`). LDB 15 l.18-31 ; CRB 035 l.9-25 */
export function metresDuMouvement(battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return metresParPointDeMouvement(cat).marche * mouvementDeMarche(battle, c, cat) * allureDuMouvement(mountOf(battle, c) ?? c, cat);
}

/** L'échelle des coûts à demi-vitesse (`climbMovementCost`) dans le budget de Mouvement de `c` : celle de la scène à la
 *  Marche, sa part quand le Mouvement se court. LDB 15 l.55 ; CRB 032 l.13 */
export function echelleDeMarche(battle: BattleState, c: Combatant, echelle: Echelle, cat: Catalogue = catalogueDuProcessus()): Echelle {
  const allure = allureDuMouvement(mountOf(battle, c) ?? c, cat);
  return estContinue(echelle) ? { metresParUnite: echelle.metresParUnite / allure } : echelle / allure;
}

/** La Fuite est-elle une Course, non un Mouvement de plus ? LDB 15 l.68 ; CRB 035 l.55 */
export const laFuiteCourt = (cat: Catalogue): boolean => entreeDe('regles', 'mouvement', cat)?.allure !== 'course';

/** Le tour en cours a-t-il déjà sa Course jouée, dont le reste se court encore (`appliquerLaCourse`) ? */
export const tourDeCourse = (battle: Pick<BattleState, 'runBudget' | 'reserveDeMouvement'>): boolean => battle.runBudget != null || !!battle.reserveDeMouvement?.reste;

/** Les mètres que couvre la Fuite de `c`, son Mouvement augmenté de `fleeMovementBonus` : le Mouvement du tour quand il se
 *  court (`allure`, fiche `mouvement`), sinon la Course de la table et ses Traits (`runMultiplier`), Rampant n'interdisant
 *  que l'Action de Course (MSRC 52 l.41). LDB 15 l.68 ; CRB 035 l.55 */
export function metresDeFuite(battle: BattleState, c: Combatant, cat: Catalogue): number {
  const geom = mountOf(battle, c) ?? c;
  const m = mouvementDeMarche(battle, c, cat) + fleeMovementBonus(c, cat);
  return laFuiteCourt(cat)
    ? metresParPointDeMouvement(cat).course * m * (runMultiplier(geom, cat) || 1)
    : metresParPointDeMouvement(cat).marche * m * allureDuMouvement(geom, cat);
}

/** Le budget de Déplacement du Tour en CASES à l'échelle `echelle` : le Mouvement à pied (`metresDuMouvement`), ou
 *  le Vol en mètres (`mouvementDeVol`) s'il porte plus loin, le Vol seul de qui ouvre son tour en l'air (`refusEnVol`). LDB 15 l.18-31 ; CRB 035 l.9 ; LDB 85 l.433-435.
 *  Plancher d'une case de `casesDansLaPortee` sur la Marche : `maison`, lacune (LDB 15 l.12 ne règle que la grille à
 *  2 m), #4127. Les mètres accordés à qui agit (`actionSupplementaire`) l'emportent s'ils portent plus loin. Nul au harnais d'un navire
 *  (`retenuAuHarnais`). VDM 57 l.264 */
export function mountMovement(battle: BattleState, c: Combatant, echelle: Echelle, cat: Catalogue = catalogueDuProcessus()): number {
  if (retenuAuHarnais(battle.combatants, c, cat)) return 0;
  const vol = mouvementDeVol(mountOf(battle, c) ?? c, cat) ?? 0;
  const accordes = passiveMods(c, cat).flatMap(({ op }) => (op.op === 'actionSupplementaire' && (op.round ?? battle.round) === battle.round ? op.metres ?? [] : []));
  return Math.max(refusEnVol(battle, c) ? 0 : casesDansLaPortee(metresDuMouvement(battle, c, cat), echelle), casesDansLaPortee(vol, echelle), ...accordes.map((m) => casesDansLaPortee(m, echelle)));
}

/** Ce qu'écrit le Mouvement du Tour de `c`, perdu tout entier (`mountMovement`) ; un geste qui le prend passe par
 *  `prendreToutLeMouvement`. */
export const mouvementDonne = (scene: Scene | null, battle: BattleState, c: Combatant, cat: Catalogue): Pick<BattleState, 'movementUsed'> =>
  ({ movementUsed: mountMovement(battle, c, echelleDe(scene), cat) });

/** Ce que `loseTurn` doit au Tour de `c` (`loseNextAction`, `loseNextMovement`), pris sur le budget rendu : au repli de
 *  `ouvrirLeTour`, ou sur le Tour ouvert (`crochetDuTourPerdu`). VDM 10 l.141 */
export function prendreLesPertes({ scene, catalogue }: Pick<ReturnType<Get>, 'scene' | 'catalogue'>, battle: BattleState, c: Combatant): Partial<Pick<BattleState, 'movementUsed' | 'acted' | 'reserveTenue'>> {
  const { loseNextAction: action, loseNextMovement: mouvement } = c;
  c.loseNextAction = action && unTourDeMoins(action);
  c.loseNextMovement = mouvement && unTourDeMoins(mouvement);
  return {
    ...(mouvement ? mouvementDonne(scene, battle, c, catalogue) : {}),
    ...(action ? { acted: true, reserveTenue: action.cause === 'perdue' ? 'actionPerdue' as const : undefined } : {}),
  };
}

/** Le Tour que perd `c` après l'avoir ouvert, à un Test de son ouverture, lui est pris sur-le-champ. HEPG 42 l.127 */
export const crochetDuTourPerdu = (get: Get, set: SetFn): Required<Pick<OpsCtx, 'onTourPerdu'>> => ({
  onTourPerdu: (c) => {
    const { battle } = get();
    if (tientLeTour(battle, c.id)) set({ battle: { ...battle, ...prendreLesPertes(get(), battle, c) } });
  },
});

/** Le Mouvement qui compte pour la Course : celui de la Marche (`mouvementDeMarche`, LDB 14 l.177) + le Sprinter de
 *  celui qui agit (LDB 11 l.41-47). Lu par `courseEnCases`. */
export function mouvementDeCourse(battle: BattleState, c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return mouvementDeMarche(battle, c, cat) + runMovementBonus(c, cat);
}

/** La Course de `c` au DR `dr` en CASES, en plus des `metresDuTour` du Mouvement du tour, aux Traits du corps qui court
 *  (`runMultiplier`). LDB 15 l.41 ; LDB 85 l.63, l.146 ; CRB 035 l.37 ; CRB 115 l.37, l.284 */
function courseEnCases(battle: BattleState, c: Combatant, metresDuTour: number, dr: number, echelle: Echelle, cat: Catalogue): number {
  return distanceDeCourse(metresDuTour, mouvementDeCourse(battle, c, cat), runMultiplier(mountOf(battle, c) ?? c, cat), dr, echelle, cat);
}

/** Le budget du Tour de Course en CASES, le parcouru compris : le Déplacement du Tour (`mountMovement`) ou le Mouvement
 *  plus la Course jouée (`courseEnCases` au DR `dr`) s'ils portent plus loin. LDB 15 l.41. SOURCE UNIQUE du budget
 *  joué (`battle.runBudget`) et de la zone nominale (`budgetDeCourse`, `dr` 0). */
export function budgetDuTourDeCourse(battle: BattleState, c: Combatant, dr: number, echelle: Echelle, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.max(mountMovement(battle, c, echelle, cat), courseEnCases(battle, c, metresDuMouvement(battle, c, cat), dr, echelle, cat));
}

/** La réserve de déplacement que verse la Course de `c` qui n'a pas coûté l'Action, au DR `dr` : sa distance seule, au
 *  corps qui court. CRB 035 l.37 ; CRB 036 l.239 */
export function reserveDeCourse(battle: BattleState, c: Combatant, dr: number, echelle: Echelle, cat: Catalogue): NonNullable<BattleState['reserveDeMouvement']> {
  const total = courseEnCases(battle, c, 0, dr, echelle, cat);
  return { corps: (mountOf(battle, c) ?? c).id, total, reste: total };
}

/** Le Move de plus que le Désengagement réussi verse à `c`, un Mouvement entier du corps qui se déplace, loin de `devant` ;
 *  aucun sans le Talent (`verseUnMoveDeFuite`) ni adversaire. CRB 021 l.278 ; CRB 036 l.239 */
export function moveDeFuiteDe(battle: BattleState, c: Combatant, devant: Combatant | undefined, echelle: Echelle, cat: Catalogue): BattleState['moveDeFuite'] {
  if (!devant || !verseUnMoveDeFuite(c, cat)) return null;
  const total = mountMovement(battle, c, echelle, cat);
  return { corps: (mountOf(battle, c) ?? c).id, total, reste: total, devant: devant.id };
}

/** Le pas de `c` vers `vers` n'approche-t-il pas l'adversaire de son Move de fuite (`BattleState.moveDeFuite`), seul pas qui
 *  le dépense ? CRB 021 l.278 */
export function fuitSonAdversaire(battle: BattleState, c: Combatant, vers: Pt, echelle: Echelle): boolean {
  const devant = inBattleId(battle, battle.moveDeFuite?.devant)?.pos;
  return !!devant && !!c.pos && nApprochePas(echelle, c.pos, vers, devant);
}

type ReserveDeCases = 'reserveDeMouvement' | 'moveDeFuite';

/** Les cases de la réserve `laquelle` que `c` peut encore dépenser : celles du corps qui le porte. */
const resteDeLaReserve = (battle: BattleState, c: Combatant, laquelle: ReserveDeCases): number =>
  battle[laquelle]?.corps === (c.mountId ?? c.id) ? battle[laquelle]!.reste : 0;

const parcouruSurLaReserve = (battle: BattleState, laquelle: ReserveDeCases): number =>
  battle[laquelle] ? battle[laquelle]!.total - battle[laquelle]!.reste : 0;

/** Le Mouvement du Tour, entamé avant l'Action prise, est clos (règle maison, `refusDuMouvement`) ; ce qu'a porté la seule
 *  réserve ne l'entame pas. */
const mouvementClos = (battle: BattleState): boolean =>
  battle.acted && battle.movedPreAction && !((battle.reserveDeMouvement || battle.moveDeFuite) && (battle.movementUsed ?? 0) === 0);

/** Les cases parcourues ce Tour, celles des réserves comprises. */
export const casesParcourues = (battle: BattleState): number =>
  (battle.movementUsed ?? 0) + parcouruSurLaReserve(battle, 'reserveDeMouvement') + parcouruSurLaReserve(battle, 'moveDeFuite');

/** Un segment du Tour a-t-il dépensé du Mouvement ou du Move de fuite ? Le premier capture l'instantané
 *  d'`annulerLeDeplacement` ; lu par lui, sa porte et les gestes qui posent un segment. */
export const segmentJoue = (battle: BattleState): boolean =>
  (battle.movementUsed ?? 0) > 0 || parcouruSurLaReserve(battle, 'moveDeFuite') > 0;

/** L'état du tour une fois `cases` parcourues par `c` : le Move de fuite d'abord, si le pas `fuit` (`fuitSonAdversaire`, lu
 *  avant le déplacement), puis la réserve, le Mouvement du Tour pour le reste. SOURCE UNIQUE de la dépense d'un segment de
 *  déplacement, qui gâche la visée de l'actif (`gacherLaVisee`). */
export function depenserLeMouvement(battle: BattleState, c: Combatant, cases: number, cat: Catalogue, fuit = false): Pick<BattleState, 'movementUsed' | 'movedPreAction' | 'reserveDeMouvement' | 'moveDeFuite'> {
  gacherLaVisee(battle, inBattleId(battle, battle.order[battle.turn]), 'mouvement', cat);
  const enFuite = fuit ? Math.min(resteDeLaReserve(battle, c, 'moveDeFuite'), cases) : 0;
  const surLaReserve = Math.min(resteDeLaReserve(battle, c, 'reserveDeMouvement'), cases - enFuite);
  return {
    movementUsed: (battle.movementUsed ?? 0) + cases - enFuite - surLaReserve, movedPreAction: battle.movedPreAction || !battle.acted,
    ...(battle.reserveDeMouvement ? { reserveDeMouvement: { ...battle.reserveDeMouvement, reste: battle.reserveDeMouvement.reste - surLaReserve } } : {}),
    ...(battle.moveDeFuite ? { moveDeFuite: { ...battle.moveDeFuite, reste: battle.moveDeFuite.reste - enFuite } } : {}),
  };
}

/** L'état du tour une fois que le geste de l'actif `c` prend tout son Mouvement (`mountMovement`) : SOURCE UNIQUE de cette
 *  dépense, qui gâche sa visée (`gacherLaVisee`). Un Mouvement que `c` perd sans rien faire n'en est pas une. */
export function prendreToutLeMouvement(battle: BattleState, c: Combatant, echelle: Echelle, cat: Catalogue): Pick<BattleState, 'movementUsed'> {
  gacherLaVisee(battle, c, 'mouvement', cat);
  return { movementUsed: mountMovement(battle, c, echelle, cat) };
}

/** Cases de Mouvement encore disponibles ce Tour : budget du Tour moins le Mouvement déjà parcouru
 *  (déplacement DÉCOMPOSABLE — règle maison, cf. `BattleState.movementUsed`). Le budget est la Marche
 *  (de la monture si cavalier), ÉTENDU par la Course (`battle.runBudget` = Marche + Course + DR, LDB 15 l.41), plus la
 *  réserve (`resteDeLaReserve`), le Move de fuite compris pour un pas qui `fuit` (`fuitSonAdversaire`) ; elles seules quand
 *  le Mouvement est clos. Le reliquat ne se dépense que si `refusDuMouvement` l'admet (aucune Marche avant l'Action). */
export function movementRemaining(battle: BattleState, c: Combatant, echelle: Echelle, cat: Catalogue = catalogueDuProcessus(), fuit = false): number {
  const enFuite = resteDeLaReserve(battle, c, 'moveDeFuite');
  const reserve = resteUtile(resteDeLaReserve(battle, c, 'reserveDeMouvement') + (fuit ? enFuite : 0), echelle);
  if ((reserve || enFuite) && mouvementClos(battle)) return reserve;
  return resteDuBudget(battle, Math.max(battle.runBudget ?? 0, mountMovement(battle, c, echelle, cat)), echelle) + reserve;
}

/** Ce que le Mouvement déjà parcouru laisse de `budget`. */
export const resteDuBudget = (battle: Pick<BattleState, 'movementUsed'>, budget: number, echelle: Echelle): number =>
  resteUtile(budget - (battle.movementUsed ?? 0), echelle);

/** Le reste `reste` d'un déplacement, nul quand il ne vaut plus un pas au-delà de l'en-deçà d'un arrêt (`approcheUtile`,
 *  `EN_DECA_M`). */
function resteUtile(reste: number, echelle: Echelle): number {
  return approcheUtile(echelle, reste, porteeEnCases(EN_DECA_M, echelle)) ? Math.max(0, reste) : 0;
}

/** Le Mouvement du Tour EN COURS, tel que la jauge le montre (#2898) : ce qui reste (`movementRemaining`) et le
 *  budget du Tour, le parcouru compris. Lu par la console et par l'hôte texte. */
export function mouvementDuTour(battle: BattleState, c: Combatant, echelle: Echelle, cat: Catalogue = catalogueDuProcessus()): { restant: number; total: number } {
  const restant = movementRemaining(battle, c, echelle, cat, true);
  return { restant, total: restant + casesParcourues(battle) };
}

/** Ce qui interdit à ce combattant de (encore) se déplacer librement ce Tour, sinon `null`. Mouvement décomposable,
 *  mais NON entrelacé avec l'Action (règle maison) : `mouvementEntrelace` une fois l'Action prise SI du Mouvement a
 *  déjà été parcouru avant elle (pas de « Mouvement → Action → Mouvement »), sauf les réserves, qui ne sont pas le
 *  Mouvement du Tour ; `mouvementEpuise` sans Mouvement restant. Faire « Action puis Mouvement » reste permis. À bord d'un véhicule sans ponts, on ne marche pas :
 *  `piedATerreRequis`. Sur une paroi, on ne fait que grimper (`enGrimpant`) : `surLaParoi`. */
export function refusDuMouvement(battle: BattleState, c: Combatant, echelle: Echelle, cat: Catalogue = catalogueDuProcessus(), enGrimpant = false): 'mouvementEpuise' | 'mouvementEntrelace' | 'piedATerreRequis' | 'surLaParoi' | null {
  if (c.escalade && !enGrimpant) return 'surLaParoi';
  if (vehiculeDeBord(battle.combatants, c, cat)) return 'piedATerreRequis';
  if (mouvementClos(battle) && !resteDeLaReserve(battle, c, 'reserveDeMouvement') && !resteDeLaReserve(battle, c, 'moveDeFuite')) return 'mouvementEntrelace';
  return movementRemaining(battle, c, echelle, cat, true) > 0 ? null : 'mouvementEpuise';
}

/** Le refus que dit à `c` ce qui le retient de se déplacer (`refusDuMouvement`). */
export const raisonDuMouvementRefuse = (c: Combatant, motif: NonNullable<ReturnType<typeof refusDuMouvement>>): RaisonDuRefus =>
  (motif === 'piedATerreRequis' ? { motif, action: { id: 'pied-a-terre' } } : { motif, qui: nomDe(c) });

/** Le cavalier `c` peut-il encore tourner sa monture ? À son tour, tant qu'il lui reste du Mouvement qu'il n'a pas cédé
 *  (`immobile`). AA 67 l.13, l.25 */
export const peutTournerSaMonture = (battle: BattleState, c: Combatant, echelle: Echelle, immobile: boolean, cat: Catalogue): boolean =>
  !immobile && battle.order[battle.turn] === c.id && refusDuMouvement(battle, c, echelle, cat) === null;

/** Ce que donne à `c`, sans monture et parmi les gens d'un véhicule (`bordDe`), la station de celui-ci qui porte une
 *  `regle` : la coque, les bêtes en état qui la tirent, et la règle, absente quand `c` ou la coque porte un État de
 *  `perdueSous`. SWC 05 l.95, l.157, l.165 */
function plateFormeDe(combatants: readonly Combatant[], c: Combatant, cat: Catalogue): { coque: Combatant; betes: Combatant[]; regle?: RegleChiffree } | undefined {
  const bord = c.mountId ? undefined : bordDe(combatants, c, cat);
  if (!bord?.gens.some((x) => x.id === c.id)) return undefined;
  const { vehicule: coque, betes } = bord;
  const station = collectionDuCatalogue('stations', cat).find((s) => s.rule && stationOuverte(coque.creatureId, hullNavalTraits(coque, cat), s.id, cat));
  if (!station?.rule) return undefined;
  const { rule: { id }, perdueSous } = station;
  const perdue = perdueSous?.some((etat) => hasCondition(c, etat, cat) || hasCondition(coque, etat, cat));
  return { coque, betes: betes.filter((b) => !isOutOfAction(b, cat)), ...(!perdue && estRegleAUneRangee(id) ? { regle: id } : {}) };
}

/** Ce qu'exige et donne à l'attaque de Corps à corps d'`attaquant`, debout à un bord que couvre une Amélioration de son véhicule, un adversaire `cible` à
 *  pied (`naval-traits.json › frappeDuBord`) ; `undefined` ailleurs ou contre un autre. EW 20 l.54 */
function frappeDuBordDe(combatants: readonly Combatant[], attaquant: Combatant, cible: Combatant, cat: Catalogue) {
  const vehicule = vehiculeDeBord(combatants, attaquant, cat);
  if (!vehicule || isInanimate(cible) || cible.mountId || vehiculeDeBord(combatants, cible, cat)) return undefined;
  const bord = bordTenu(vehicule, attaquant, cat);
  return hullNavalTraits(vehicule, cat).flatMap(({ id }) => { const a = entreeDe('navalTraits', id, cat); return a?.frappeDuBord && a.bordCouvert === bord ? [a.frappeDuBord] : []; })[0];
}

/** L'arme `weapon` d'`attaquant` est-elle trop courte pour frapper `cible` du bord où il se tient (`frappeDuBordDe`) ? EW 20 l.54 */
export function tropCourteDuBord(combatants: readonly Combatant[], attaquant: Combatant, cible: Combatant, weapon: Weapon, cat: Catalogue): boolean {
  const minimum = weapon.type === 'melee' ? reachRankOf(frappeDuBordDe(combatants, attaquant, cible, cat)?.reach) : null;
  return minimum !== null && (meleeReachRank(weapon) ?? -1) < minimum;
}

/** Les lignes de l'attaque de `attacker` sur `target` avec `weapon` quand l'un ou l'autre est porté, sur le canal de l'arme.
 *  Qui frappe plus petit que ce qui le porte : sa monture, dans le Groupe `armeDuGroupe` de la rangée, sinon la
 *  plate-forme (`plateFormeDe`). Qui vise une cible portée en étant plus petit que sa monture, ou qu'une bête en état du
 *  véhicule dont elle tient la plate-forme, sauf l'arme d'Allonge `exempteDesLAllonge` ou plus longue.
 *  Qui frappe du bord d'un véhicule une cible à pied : la règle de ce bord (`frappeDuBordDe`).
 *  LDB 14 l.178-179 ; CRB 036 l.240-241 ; SWC 05 l.157 ; EW 20 l.54 */
export function mountedAttackMods(battle: Pick<BattleState, 'combatants'>, attacker: Combatant, target: Combatant | null, weapon: Weapon, cat: Catalogue): LigneDeModificateur[] {
  if (!target) return [];
  const canal = weapon.type === 'distance' ? 'distance' : 'melee';
  const attMount = mountOf(battle, attacker);
  const attPlateForme = plateFormeDe(battle.combatants, attacker, cat);
  const frappe = canal === 'melee' ? frappeDuBordDe(battle.combatants, attacker, target, cat)?.rule.id : undefined;
  const tgtMount = mountOf(battle, target);
  const tgtPlateForme = plateFormeDe(battle.combatants, target, cat);
  const porteurs = tgtMount ? [tgtMount] : tgtPlateForme?.regle ? tgtPlateForme.betes : [];
  const duGroupe = (): boolean => {
    const groupe = rangeeDeRegle('combat-monte', 'cible-plus-petite', cat)?.armeDuGroupe;
    return !groupe || groupeDeLArme(weapon, cat) === groupe.id;
  };
  const exempteParLAllonge = (): boolean => {
    const exempte = rangeeDeRegle('combat-monte', 'cibler-le-cavalier', cat)?.exempteDesLAllonge;
    const rang = meleeReachRank(weapon);
    const seuil = reachRankOf(exempte);
    return seuil !== null && rang !== null && rang >= seuil;
  };
  return [
    attMount && sizeGap(tailleCourante(attMount), tailleCourante(target), cat) >= 1 && duGroupe() ? ligneDeRegle('combat-monte', 'cible-plus-petite', { canal }, cat) : null,
    attPlateForme?.regle && sizeGap(tailleCourante(attPlateForme.coque), tailleCourante(target), cat) >= 1 ? ligneDeRegle(attPlateForme.regle, RANGEES_DE_REGLE[attPlateForme.regle][0], { canal }, cat) : null,
    frappe && estRegleAUneRangee(frappe) ? ligneDeRegle(frappe, RANGEES_DE_REGLE[frappe][0], { canal }, cat) : null,
    porteurs.some((p) => sizeGap(tailleCourante(attacker), tailleCourante(p), cat) <= -1) && !exempteParLAllonge() ? ligneDeRegle('combat-monte', 'cibler-le-cavalier', { canal }, cat) : null,
  ].filter((l): l is LigneDeModificateur => l !== null);
}

/** La ligne d'Esquive d'un cavalier ou des gens d'un véhicule à plate-forme, même perdue (`plateFormeDe`), sauf qui ignore la
 *  règle `esquive-montee` ; aucune à pied. Producteur de l'Esquive de `defenseEnv`, que lisent le jet résolu, la défense
 *  réactive et le pré-jet (#1153 L4). LDB 14 l.182 ; LDB 10 l.30 ; CRB 036 l.244 ; CRB 021 l.698-700 ; SWC 05 l.157 */
export function mountedDodgeMods(combatants: readonly Combatant[], defender: Combatant, cat: Catalogue): LigneDeModificateur[] {
  const l = (defender.mountId || plateFormeDe(combatants, defender, cat)) && !reglesIgnorees(defender, undefined, cat).has('esquive-montee') ? ligneDeRegle('esquive-montee', 'esquive-montee', undefined, cat) : null;
  return l ? [l] : [];
}

/** Le cavalier `tireur` à l'arme `arme` tire-t-il hors des côtés que sa monture lui laisse (`tirEnSelle`), au cap de celle-ci ?
 *  Faux à pied, sans cap, et à qui ignore la règle. AA 67 l.25 */
export function horsDuTirEnSelle(etat: Parameters<typeof capEnCombat>[0], battle: BattleState, tireur: Combatant, cible: Combatant, arme: Weapon, cat: Catalogue): boolean {
  const monture = mountOf(battle, tireur);
  const cotes = entreeDe('regles', 'tir-en-selle', cat)?.tirEnSelle?.[arme.hands === 2 ? 'deuxMains' : 'uneMain'];
  const cap = monture && capEnCombat(etat, monture.id);
  const de = monture && corpsDe(monture), a = corpsDe(corpsQuiPorte(battle.combatants, cible, cat));
  if (!cotes || !cap || !de || !a || reglesIgnorees(tireur, arme, cat).has('tir-en-selle')) return false;
  const vers = directionDesCorps(etat.scene, de, a, cat);
  return cotes.every((c) => isFlankOrRear(c === 'avant' ? cap : rotateDir8(cap, arme.hand === 'secondaire' ? -2 : 2), vers));
}

/** `monture` n'a pas la capacité `montureDeGuerre`. CRB 032 l.55 ; CRB 115 l.354 */
export const montureNonDressee = (monture: Combatant, cat: Catalogue): boolean => !hasCapability(monture, 'montureDeGuerre', cat);

/** Ce que la selle fait de l'élan de `c` dans `battle` (`elanEnSelle`, `src/engine/elan.ts`), d'après la fiche `avantages-de-la-monture` ;
 *  `undefined` à pied, et au couple qui garde deux réserves. AA 67 l.41-44 */
export function elanEnSelle(battle: BattleState | null | undefined, c: Combatant, cat: Catalogue): ElanEnSelle | undefined {
  const regle = battle && entreeDe('regles', 'avantages-de-la-monture', cat)?.elanEnSelle;
  if (!regle) return undefined;
  const autre = c.riderId ? riderOf(battle, c) : mountOf(battle, c);
  if (!autre) return undefined;
  const [monture, cavalier] = c.riderId ? [c, autre] : [autre, c];
  if (montureNonDressee(monture, cat)) return c === monture ? 'prive' : undefined;
  if (!hasSkillAdvance(cavalier, chevaucher(monture, cat), cat, regle.augmentations)) return undefined;
  return { partage: true, ...(inBattleId(battle, c.id) === c ? { autre } : {}) };
}

/** Les sources du Test que fait `c` parmi les combattants d'une bataille, monture chevauchée ou cavalier, quand cette monture n'a pas la
 *  capacité `montureDeGuerre` : la rangée `monture-non-dressee` de `combat-monte` en vigueur sous `cat` ; aucune hors
 *  bataille, à pied ou sous une monture de guerre ; un Test qui les vise n'en reçoit aucune, lecture maison de #6163.
 *  CRB 032 l.55 ; CRB 115 l.354 ; CRB 036 l.242 */
export function sourcesDeMonture(combattants: readonly Combatant[] | undefined, c: Combatant, cat: Catalogue = catalogueDuProcessus()): LigneDeSource[] {
  if (!combattants?.some((x) => x.id === c.id)) return [];
  const monture = c.riderId ? c : combattants.find((x) => x.id === c.mountId);
  if (!monture || !monture.riderId || !montureNonDressee(monture, cat)) return [];
  const l = ligneDeRegle('combat-monte', 'monture-non-dressee', undefined, cat);
  if (l && !('sens' in l)) throw new Error('Règle « combat-monte » : la rangée « monture-non-dressee » en vigueur n’est pas une source de Désavantage.');
  return l ? [l] : [];
}

/** La monture `p`, une possession en jeu ou aucune, est à `rider` et l'accepte (`accepteUnCavalier`). AA 70 l.21 ; #4804 */
const accepteSonMaitre = (p: Possession | undefined, rider: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean =>
  p?.nature !== 'bete' || (p.ownerId === rider.id && accepteUnCavalier(profilDeLaBete(p, cat), rider, cat));

/** Le Test que `c` passe pour sauter sur `corps`, véhicule ou monture (règle `sauter-en-marche`) : aucun à l'arrêt ; à la même
 *  allure quand le corps qu'il quitte tient la même bande de `conduite-de-coque` (`maison`). EDOC 047 l.19-21 */
export function sautVers(combatants: readonly Combatant[], c: Combatant, corps: Combatant, cat: Catalogue): TestDe<'sauter-en-marche'> | undefined {
  if (!seDeplace(corps)) return undefined;
  const bande = (v: Combatant) => rangeesDeRegle('conduite-de-coque', cat).filter(({ seuil }) => (seuil ?? 0) <= (v.conduite?.allure ?? 0)).length;
  return bande(corpsQuiPorte(combatants, c, cat)) === bande(corps) ? 'meme-allure' : 'allure-differente';
}

/** `corps`, une monture, vient de suivre `chemin` : son allure de ce Round, en points de Mouvement. EDOC 043 l.47, EDOC 047 l.21 */
export function noterLAllure(battle: BattleState, scene: Scene, corps: Combatant, chemin: readonly Pt[], cat: Catalogue): void {
  if (isVehicle(corps) || (!corps.mountable && !corps.riderId)) return;
  const unites = chemin.slice(1).reduce((n, p, i) => n + distanceEntre(echelleDe(scene), chemin[i], p), 0);
  const deja = corps.conduite?.avanceAuRound === battle.round ? corps.conduite.allure : 0;
  corps.conduite = { allure: deja + Math.ceil((unites * sceneMetresPerTile(scene)) / metresParPointDeMouvement(cat).marche), avanceAuRound: battle.round };
}

/** `m` se laisse monter : une monture (`mountable`), ou qu'un effet rend telle par un Trait octroyé de capacité `monture`. HEPG 46 l.99 */
const seMonte = (m: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean => !!m.mountable || !!m.activeEffects?.some((e) => e.grantedTrait && traitCapability({ traits: [e.grantedTrait] }, 'monture', cat));

/** La monture en marche `m` que `c` peut rejoindre d'un saut, à pied, en selle ou à bord : au contact du corps qui le porte,
 *  libre et de son camp, ou montée par quiconque. EDOC 047 l.19 */
const peutYSauter = (battle: BattleState, scene: Scene | null, c: Combatant, m: Combatant, cat: Catalogue): boolean =>
  seDeplace(m) && !isVehicle(m) && m.id !== c.mountId && !c.riderId && !isOutOfAction(c, cat) && !isOutOfAction(m, cat) && !!c.pos && !!m.pos
  && (!!m.riderId || (seMonte(m, cat) && campOf(m) === campOf(c))) && accepteUnCavalier(m, c, cat) && auContact(scene, corpsQuiPorte(battle.combatants, c, cat), m, cat);

/** Montures que `rider` peut enfourcher, de la plus proche à la plus lointaine : les LIBRES, à pied, et celles en marche qu'il
 *  peut rejoindre d'un saut (`peutYSauter`) ; les libres :
 *  aucune à bord d'un véhicule ; marquées `mountable`, du MÊME camp (on n'enfourche pas la monture d'un ennemi), sans cavalier, à une
 *  case de leur empreinte (LDB 14) ; une possession en jeu (`possessionEnJeu`) ne s'offre qu'à son propriétaire (#4804).
 *  SOURCE UNIQUE de la disponibilité de « Monter » — la pastille de CHAQUE monture en naît, et le dispatcher y retrouve
 *  celle qu'on a désignée. */
export function mountablesNear(s: Pick<Jeu, 'possessions'>, battle: BattleState, scene: Scene | null, rider: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const aBord = !!vehiculeDeBord(battle.combatants, rider, cat);
  const libre = (m: Combatant) => !aBord && seMonte(m, cat) && campOf(m) === campOf(rider) && canMount(scene, rider, m, cat);
  return battle.combatants
    .filter((m) => (libre(m) || peutYSauter(battle, scene, rider, m, cat)) && (!!m.riderId || accepteSonMaitre(possessionEnJeu(s, m.id), rider, cat)))
    .map((m) => ({ m, d: m.pos && rider.pos ? distanceEntre(echelleDe(scene), m.pos, rider.pos) : Infinity }))
    .sort((a, b) => a.d - b.d)
    .map((x) => x.m);
}

/** La PLUS PROCHE des montures enfourchables sans Test (`mountablesNear`, à l'arrêt). */
export function mountableNear(s: Pick<Jeu, 'possessions'>, battle: BattleState, scene: Scene | null, rider: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  return mountablesNear(s, battle, scene, rider, cat).find((m) => !seDeplace(m));
}
