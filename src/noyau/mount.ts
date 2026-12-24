/**
 * Combat monté (LDB 14 l.175-187) — APPAIRAGE cavalier↔monture, DYNAMIQUE (Monter/Descendre en jeu).
 * Un cavalier (`mountId`) et sa monture (`riderId`) sont deux Combattants distincts ; le couple PARTAGE
 * la position et l'empreinte de la MONTURE (souvent Grande → 2×2). Module-feuille pur (aucun import de
 * combatFlow) : mute les combattants, l'appelant (store) re-set la bataille + émet SCENE_DIRTY.
 */
import type { EntreeDuJournal } from '../engine/journal';
import { entreeDeFait, type Applique } from '../engine/faits';
import { campOf } from '../engine/relations';
import type { Combatant, Weapon } from '../engine/types';
import { armeTientUnPion, isOutOfAction } from '../engine/conditions';
import { effectiveMovement, mouvementDeVol } from '../engine/encumbrance';
import { sizeGap, type SizeCategory } from '../engine/size';
import { fearSizeAsMount, reglesIgnorees, runMovementBonus } from '../engine/combatFeatures/dispatch';
import type { AttackOptions } from '../engine/combat';
import type { LigneDeModificateur, LigneDeSource } from '../engine/types';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { bonusDeForce } from '../engine/characteristics';
import { assertAttackWeapon } from '../engine/combat';
import { ligneDeRegle, rangeeDeRegle } from '../engine/reglesChiffrees';
import { disengageFrom, reachTiles, meleeReachTiles, meleeReachRank } from '../engine/engagement';
import { Scene, isWalkable } from './monde/scene';
import { echelleDe, sceneMetresPerTile, type Echelle } from '../geometry/grid';
import {
  occupiesTile,
  footprintN,
  distanceDeContact,
  porteParLaScene,
  auContact,
  EN_DECA_M,
  rayonDuCorps,
} from './monde/footprint';
import { corpsEnPlace, placesEnCercles } from './monde/combatGeometry';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { placeCombatant } from './monde/spawn';
import { accepteUnCavalier, isSkittishMount } from '../engine/traits/dispatch';
import { meleeWarMachineHullOf } from './siegePush';
import { vehiculeDeBord } from './monde/shipPostes';
import { structureImmune } from '../engine/structures';
import { approcheUtile, type Pt } from './monde/path';
import type { BattleState, Jeu } from './etat';
import { corpsDuCouple, inBattleId, possessionEnJeu } from './monde/combatants';
import { casesDansLaPortee, distanceEntre, porteeEnCases } from '../engine/grid';
import { distanceDeCourse } from '../engine/movement';
import { hasCapability, itemCapability } from '../engine/capabilities';
import { equipConflicts, reachRankOf, recomputeLoadout } from '../engine/items';
import { nomDe } from '../engine/nom';

/** Ce combattant chevauche-t-il une monture (= cavalier) ? */
export const isRider = (c: Combatant): boolean => !!c.mountId;
/** Ce combattant porte-t-il un cavalier (= monture) ? */
export const isMount = (c: Combatant): boolean => !!c.riderId;

/** La bête `c` de `combatants` n'a pas de tour d'initiative propre (exclue de `battle.order`) : montée, si un de ses Traits
 *  porte `skittishMount` sous `cat` ; à la station d'une propulsion de son véhicule, si elle n'est pas dressée pour la guerre
 *  (`montureNonDressee`). LDB 14 l.182 ; CRB 115 l.274 ; SWC 05 l.157 */
export function sansTourPropre(combatants: readonly Combatant[], c: Combatant, cat: Catalogue): boolean {
  if (c.riderId) return isSkittishMount(c.traits, cat);
  return !!vehiculeDeBord(combatants, c, cat) && montureNonDressee(c, cat)
    && collectionDuCatalogue('propulsions', cat).some((p) => p.station?.id === c.station);
}

/** Réinsère `id` dans une liste d'ordre triée par Initiative DÉCROISSANTE (une bête sans tour propre, `sansTourPropre`,
 *  qui le retrouve) — avant le premier combattant d'Initiative strictement inférieure. PUR. */
export function insertByInitiative(orderIds: string[], combatants: Combatant[], id: string): string[] {
  if (orderIds.includes(id)) return orderIds;
  const init = (cid: string) => combatants.find((c) => c.id === cid)?.initiative ?? -Infinity;
  const mi = init(id);
  const at = orderIds.findIndex((cid) => init(cid) < mi);
  const pos = at < 0 ? orderIds.length : at;
  return [...orderIds.slice(0, pos), id, ...orderIds.slice(pos)];
}

/** La monture chevauchée par `rider` (ou undefined). */
export const mountOf = (battle: BattleState, rider: Combatant): Combatant | undefined =>
  rider.mountId ? inBattleId(battle, rider.mountId) : undefined;

/** Le Bonus de Force et la Taille des Dégâts d'une Charge montée, selon `chargeAvecLaTailleDeLaMonture` de la fiche
 *  `combat-monte` sous `cat` ; `undefined` hors Charge ou sans monture. SOURCE UNIQUE du jet d'origine et de ses
 *  re-dérivations. LDB 14 l.183 ; CRB 036 l.243 */
export const chargeDmgProxy = (combatants: Combatant[] | undefined, rider: Combatant, fromCharge: boolean | undefined, cat: Catalogue): AttackOptions['dmgProxy'] => {
  const m = fromCharge && rider.mountId ? combatants?.find((c) => c.id === rider.mountId) : undefined;
  if (!m) return undefined;
  return entreeDe('regles', 'combat-monte', cat)?.chargeAvecLaTailleDeLaMonture
    ? { sb: bonusDeForce(m, cat), size: m.size }
    : { sb: Math.max(bonusDeForce(rider, cat), bonusDeForce(m, cat)), size: rider.size };
};

/** Le corps qui porte `c` parmi `combatants`, dont il partage la case et l'empreinte : sa monture, ou le véhicule sans
 *  ponts où il tient une station (`vehiculeDeBord`), sinon le sien. LDB 14 l.179 ; #7491 */
export const corpsQuiPorte = (combatants: readonly Combatant[], c: Combatant): Combatant =>
  (c.mountId ? combatants.find((x) => x.id === c.mountId) : undefined) ?? vehiculeDeBord(combatants, c) ?? c;

/** Le corps qu'un recul, une traction ou une poussée de `c` déplace : celui qui le porte (`corpsQuiPorte`) ; aucun quand
 *  la scène tient ce corps (`porteParLaScene`). LDB 14 l.179 ; #7491 */
export function corpsQuiRecule(combatants: readonly Combatant[], c: Combatant): Combatant | undefined {
  const corps = corpsQuiPorte(combatants, c);
  return corps !== c && porteParLaScene(corps) ? undefined : corps;
}

/** Géométrie de COMBAT d'un combattant, à partir d'une liste brute de combattants (utilisable hors
 *  `BattleState` complet, ex. `firedWeapon`). */
export const combatGeomOfList = (combatants: Combatant[], c: Combatant): Combatant => {
  const corps = corpsQuiPorte(combatants, c);
  return corps !== c ? corps : meleeWarMachineHullOf(c, combatants) ?? c;
};

/** Géométrie de COMBAT d'un combattant : le corps qui le porte (`corpsQuiPorte`), la COQUE de la pièce de mêlée qu'il sert s'il est chef d'un engin de siège de mêlée servi
 *  (#210 — bélier ADE II 8 : c'est la pièce qui frappe, pas le chef qui la sert), sinon lui-même.
 *  Substitution PAR-ACTEUR (indépendante de toute arme) : réservée au côté DÉFENSEUR/cible d'une attaque
 *  (l'arme employée par l'attaquant est hors-sujet pour la géométrie de SA cible) et aux usages hors attaque
 *  (mouvement, Peur, distance de combat générique). Côté ATTAQUANT d'une attaque → `attackGeomOf`
 *  (PAR-arme, #BUG-A) : une arme personnelle ne doit JAMAIS hériter de l'allonge de la coque servie. */
export const combatGeomOf = (battle: BattleState, c: Combatant): Combatant => combatGeomOfList(battle.combatants, c);

/** Géométrie D'ATTAQUE d'un combattant pour UNE arme donnée (#BUG-A, suite #210) : le corps qui le porte
 *  (`corpsQuiPorte`), quelle que soit l'arme tenue, la COQUE de la pièce de mêlée servie
 *  SEULEMENT si `weapon` EST cette pièce (identité du poste) — une arme personnelle du chef (épée…) ne
 *  bénéficie JAMAIS de l'allonge de l'engin qu'il sert, et réciproquement. SOURCE UNIQUE pour un site
 *  d'ATTAQUE (aperçu/plan/résolution/tir/choix d'arme) : `combatGeomOf` (par-acteur) reste réservé au
 *  DÉFENSEUR/cible et aux usages hors attaque. */
export const attackGeomOfList = (combatants: Combatant[], c: Combatant, weapon: Weapon | null | undefined): Combatant => {
  const corps = corpsQuiPorte(combatants, c);
  if (corps !== c) return corps;
  if (weapon?.uid && weapon.uid === c.mannedPoste?.item.uid) {
    const hull = meleeWarMachineHullOf(c, combatants);
    if (hull) return hull;
  }
  return c;
};
export const attackGeomOf = (battle: BattleState, c: Combatant, weapon: Weapon | null | undefined): Combatant =>
  attackGeomOfList(battle.combatants, c, weapon);

/** Arme de MÊLÉE de `attacker` la plus UTILE contre `target` — chaque candidate évaluée avec SA PROPRE
 *  géométrie (`attackGeomOfList`, #BUG-A) et parmi celles À PORTÉE, celle qui peut effectivement BLESSER
 *  `target` gagne sur celle qui ne le peut pas (`structureImmune`, ADE II 8 l.249 : seul un Bélier
 *  abîme une porte) — jamais un `if` bélier : règle GÉNÉRALE « utile bat inutile », qui rejoue pour toute
 *  future immunité d'arme/cible. Repli sur la 1ʳᵉ candidate à portée (même immunisée) si aucune n'est utile
 *  — mieux vaut un choix cohérent qu'aucun. `undefined` si aucune arme de mêlée n'atteint la cible. */
export function meleeWeaponInRangeList(scene: Scene | null, combatants: Combatant[], attacker: Combatant, target: Combatant, weapons: Weapon[] = attacker.weapons, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  const tGeom = combatGeomOfList(combatants, target);
  const inRange = weapons.filter((w) => w.type === 'melee' && distanceDeContact(scene, attackGeomOfList(combatants, attacker, w), tGeom, cat) <= reachTiles(w, echelleDe(scene)));
  return inRange.find((w) => !structureImmune(w, target)) ?? inRange[0];
}
export function meleeWeaponInRange(scene: Scene | null, battle: BattleState, attacker: Combatant, target: Combatant): Weapon | undefined {
  return meleeWeaponInRangeList(scene, battle.combatants, attacker, target);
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
 * `engine/items.ts`) : un uid d'arme possédée mais non tenue n'y est PAS. Retomber en silence sur le
 * re-choix (la mêlée l'emporte dès qu'elle est à portée) faisait d'un tir une frappe au 2ᵉ passage.
 */
export const ARME_INTROUVABLE = { vues: 0, dites: new Set<string>() };

/** Choix d'arme d'ATTAQUE PAR-ARME (#BUG-A) : l'arme EXPLICITE `weaponUid` si posée (pièce servie
 *  épinglée par l'option « Servir », ou choix de l'IA), sinon la mêlée PERSONNELLE la plus UTILE à
 *  portée, hors l'arme qui tient un pion (`armeTientUnPion`, LDB 62 l.258) (`meleeWeaponInRangeList` sur `personalWeaponsOf` — géométrie propre + `structureImmune` ; la
 *  pièce de siège servie n'est JAMAIS auto-choisie, cf. `personalWeaponsOf`), sinon le fallback générique
 *  `assertAttackWeapon` (préfère une arme à distance). Remplace tout `assertAttackWeapon(weapons, adj)`
 *  où `adj` était calculé PAR-ACTEUR (bug vécu : une arme personnelle héritait de l'allonge de la coque
 *  servie — #203/#210 suite). Variante `List` utilisable hors `BattleState` complet (ex. `firedWeapon`).
 *
 *  Un `weaponUid` fourni et INTROUVABLE n'est jamais un choix par défaut : c'est un appelant qui
 *  désigne une arme que le combattant ne TIENT pas. Le fait se crie (DEV) au lieu de se traduire en
 *  arme différente — la re-dérivation d'un jet déjà résolu en dépendait. */
export function pickAttackWeaponList(scene: Scene | null, combatants: Combatant[] | undefined, attacker: Combatant, target: Combatant, weaponUid?: string): Weapon {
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
  if (!combatants) return assertAttackWeapon(personal, distanceDeContact(scene, attacker, target) <= meleeReachTiles(personal, echelleDe(scene)));
  return meleeWeaponInRangeList(scene, combatants, attacker, target, personal.filter((w) => !w.uid || !armeTientUnPion(combatants, w.uid))) ?? assertAttackWeapon(personal, false);
}
export function pickAttackWeapon(scene: Scene | null, battle: BattleState, attacker: Combatant, target: Combatant, weaponUid?: string): Weapon {
  return pickAttackWeaponList(scene, battle.combatants, attacker, target, weaponUid);
}

/** Cavalier émérite (AA 13 l.25) : Taille EFFECTIVE de `self` face à la Peur/Terreur causée par la TAILLE
 *  de l'adversaire. Le porteur du Talent, une fois monté, compte la Taille de sa MONTURE (« confiant une
 *  fois monté »). `undefined` (→ l'appelant retombe sur `self.size`) s'il n'a pas le Talent ou n'est pas
 *  monté. Passé à `fearSourceFor(self, foe, ⇐)` : seul le versant Taille est concerné, jamais un
 *  `causesPeur`/`causesTerreur` de statbloc (un démon fait toujours peur, RAW). */
export function riderFearSize(battle: BattleState, self: Combatant): SizeCategory | undefined {
  if (!fearSizeAsMount(self)) return undefined;
  return mountOf(battle, self)?.size;
}

/** Le cavalier porté par `mount` (ou undefined). */
export const riderOf = (battle: BattleState, mount: Combatant): Combatant | undefined =>
  mount.riderId ? inBattleId(battle, mount.riderId) : undefined;

/** `c` et l'autre corps de son couple (`corpsDuCouple`) quittent l'Engagement de `foe`. CRB 035 l.57 ; arbitrage
 *  #4202 */
export function desengagerLeCouple(battle: Pick<BattleState, 'combatants'>, c: Combatant, foe: Combatant): void {
  for (const corps of corpsDuCouple(battle, c)) disengageFrom(corps, foe);
}

/** Distance de Chebyshev entre une case et l'empreinte d'un combattant (0 = sur l'empreinte). */
function tileToFootprint(c: Combatant, x: number, y: number): number {
  if (!c.pos) return Infinity;
  const n = footprintN(c);
  const dx = x < c.pos.x ? c.pos.x - x : x > c.pos.x + n - 1 ? x - (c.pos.x + n - 1) : 0;
  const dy = y < c.pos.y ? c.pos.y - y : y > c.pos.y + n - 1 ? y - (c.pos.y + n - 1) : 0;
  return Math.max(dx, dy);
}

/** `rider` (à pied, libre) peut-il enfourcher `mount` ? Monture vivante, SANS cavalier, qui l'accepte (`accepteUnCavalier`),
 *  au contact (`auContact`, arête, plafond et hauteur compris) ou sur son empreinte, et `rider` n'est pas déjà monté. */
export function canMount(scene: Scene | null, rider: Combatant, mount: Combatant): boolean {
  if (rider.id === mount.id || rider.mountId || mount.riderId) return false;
  if (isOutOfAction(rider) || isOutOfAction(mount) || !rider.pos || !mount.pos) return false;
  if (!accepteUnCavalier(mount, rider)) return false;
  return auContact(scene, rider, mount);
}

/** `rider` enfourche `mount` : appairage + le cavalier monte SUR la monture (partage sa position) ; le lien posé, émis dans
 *  `a`. LDB 14 l.179 */
export function mountUp(rider: Combatant, mount: Combatant, a: Applique): void {
  rider.mountId = mount.id;
  mount.riderId = rider.id;
  if (mount.pos) rider.pos = { ...mount.pos };
  a.push(entreeDeFait(rider, { genre: 'monture', cible: rider.id, camp: campOf(rider), monture: { id: mount.id, nom: nomDe(mount) }, valeur: 1 }));
}

/** AA 09 l.184 ; #4135. */
export function harnacher(rider: Combatant, mount: Combatant): void {
  const bardes = (rider.items ?? []).filter((it) => itemCapability(it, 'armureDeMonture'));
  if (!bardes.length) return;
  rider.items = (rider.items ?? []).filter((it) => !bardes.includes(it));
  const items = [...mount.items ?? []];
  for (const it of bardes) items.push({ ...it, equipped: !equipConflicts({ items }, it).length });
  mount.items = items;
  recomputeLoadout(rider);
  recomputeLoadout(mount);
}

/** Case libre la plus proche pour reposer À PIED (1×1) un cavalier ou un occupant autour du corps qui le portait, sur l'ÉTAGE
 *  de ce corps (z-aware, #802) : une monture démontée en pleine muraille (`pos.z>0`) rend son
 *  cavalier au chemin de ronde, jamais téléporté au sol en contrebas. Au déplacement libre, `placesEnCercles`. */
export function nearestFreeFoot(battle: BattleState, scene: Scene, mount: Combatant, rider: Combatant): Pt | undefined {
  const p = mount.pos;
  if (!p) return undefined;
  if (scene.deplacement === 'libre') return placesEnCercles(scene, p, [rayonDuCorps(rider, sceneMetresPerTile(scene))], corpsEnPlace(scene, battle.combatants, (c) => c.id !== rider.id, catalogueDuProcessus()))[0];
  const z = p.z ?? 0;
  const n = footprintN(mount);
  const occupied = (x: number, y: number): boolean =>
    battle.combatants.some((c) => c.id !== rider.id && c.id !== mount.id && !isOutOfAction(c) && c.pos && (c.pos.z ?? 0) === z && occupiesTile(c.pos, footprintN(c), x, y));
  let best: Pt | undefined;
  let bestD = Infinity;
  for (let y = p.y - 3; y <= p.y + n + 2; y++)
    for (let x = p.x - 3; x <= p.x + n + 2; x++) {
      if (occupiesTile(p, footprintN(mount), x, y) || !isWalkable(scene, x, y, z) || occupied(x, y)) continue;
      const d = Math.max(tileToFootprint(mount, x, y), 0);
      if (d > 0 && d < bestD) { bestD = d; best = { x, y, ...(z ? { z } : {}) }; }
    }
  return best;
}

/** Le cavalier descend : on défait l'appairage et il prend la case libre la plus proche (à pied) ; le lien défait, émis
 *  dans `a`. */
export function dismount(battle: BattleState, scene: Scene, rider: Combatant, a: Applique): boolean {
  const mount = mountOf(battle, rider);
  rider.mountId = undefined;
  if (mount) {
    mount.riderId = undefined;
    const free = nearestFreeFoot(battle, scene, mount, rider);
    if (free) placeCombatant(rider, scene, free);
    a.push(entreeDeFait(rider, { genre: 'monture', cible: rider.id, camp: campOf(rider), monture: { id: mount.id, nom: nomDe(mount) }, valeur: -1 }));
  }
  return true;
}

/** Mort/retrait de la monture : son cavalier descend (`dismount`), émis dans `a`. LDB 14 l.182 ; AA 09 l.124 ; #6388 */
export function handleMountDeath(battle: BattleState, scene: Scene, mount: Combatant, a: Applique): Combatant | undefined {
  const rider = riderOf(battle, mount);
  if (rider) dismount(battle, scene, rider, a);
  return rider;
}

/** Balayage post-résolution : toute monture mise hors de combat désarçonne son cavalier (à pied). Rend les faits des
 *  désarçonnements (vide si rien). Appelé depuis checkBattleOver, donc déclenché quelle que soit la cause de mise hors
 *  de combat (touche, sort de zone, mort lente, Nuée). */
export function sweepDismountDeaths(battle: BattleState, scene: Scene): EntreeDuJournal[] {
  const a: Applique = [];
  for (const mount of battle.combatants) {
    if (mount.riderId && isOutOfAction(mount)) handleMountDeath(battle, scene, mount, a);
  }
  return a;
}

// ── Combat monté : Mouvement & modificateurs de combat (LDB 14 l.179-184) ──────────────────────────
/** Le Mouvement (caractéristique) effectif d'un combattant : celui de sa MONTURE s'il est cavalier (LDB 14 l.179),
 *  sinon le sien. Celui que lisent la Course et la Charge (LDB 15 l.18-31). */
export function mouvementDeMarche(battle: BattleState, c: Combatant): number {
  return effectiveMovement(mountOf(battle, c) ?? c);
}

/** Le budget de Déplacement du Tour en CASES à l'échelle `echelle` : la Marche `2·M` mètres
 *  (`mouvementDeMarche`), ou le Vol en mètres (`mouvementDeVol`) s'il porte plus loin. LDB 15 l.18-31 ; LDB 85 l.433.
 *  Plancher d'une case de `casesDansLaPortee` sur la Marche : `maison`, lacune (LDB 15 l.12 ne règle que la grille à
 *  2 m), #4127. */
export function mountMovement(battle: BattleState, c: Combatant, echelle: Echelle): number {
  const vol = mouvementDeVol(mountOf(battle, c) ?? c) ?? 0;
  return Math.max(casesDansLaPortee(2 * mouvementDeMarche(battle, c), echelle), casesDansLaPortee(vol, echelle));
}

/** Ce qu'écrit le Mouvement du Tour de `c`, donné ou perdu tout entier (`mountMovement`). */
export const mouvementDonne = (scene: Scene | null, battle: BattleState, c: Combatant): Pick<BattleState, 'movementUsed'> =>
  ({ movementUsed: mountMovement(battle, c, sceneMetresPerTile(scene)) });

/** Le Mouvement qui compte pour la Course : celui de la Marche (`mouvementDeMarche`, LDB 14 l.179) + le Sprinter de
 *  celui qui agit (LDB 11 l.41-47). Lu par `budgetDuTourDeCourse`. */
export function mouvementDeCourse(battle: BattleState, c: Combatant): number {
  return mouvementDeMarche(battle, c) + runMovementBonus(c);
}

/** Le budget du Tour de Course en CASES, le parcouru compris : le Déplacement du Tour (`mountMovement`) ou la Marche
 *  plus la Course jouée (`distanceDeCourse` du DR `dr`) s'ils portent plus loin. LDB 15 l.41. SOURCE UNIQUE du budget
 *  joué (`battle.runBudget`) et de la zone nominale (`budgetDeCourse`, `dr` 0). */
export function budgetDuTourDeCourse(battle: BattleState, c: Combatant, dr: number, echelle: Echelle): number {
  return Math.max(mountMovement(battle, c, echelle), distanceDeCourse(mouvementDeMarche(battle, c), mouvementDeCourse(battle, c), dr, echelle));
}

/** Cases de Mouvement encore disponibles ce Tour : budget du Tour moins le Mouvement déjà parcouru
 *  (déplacement DÉCOMPOSABLE — règle maison, cf. `BattleState.movementUsed`). Le budget est la Marche
 *  (de la monture si cavalier), ÉTENDU par la Course (`battle.runBudget` = Marche + Course + DR, LDB 15 l.41). Le
 *  reliquat ne se dépense que si `refusDuMouvement` l'admet (aucune Marche avant l'Action). */
export function movementRemaining(battle: BattleState, c: Combatant, echelle: Echelle): number {
  return resteDuBudget(battle, Math.max(battle.runBudget ?? 0, mountMovement(battle, c, echelle)), echelle);
}

/** Ce que le Mouvement déjà parcouru laisse de `budget`, nul quand il ne vaut plus un pas au-delà de l'en-deçà d'un arrêt
 *  (`approcheUtile`, `EN_DECA_M`). */
export function resteDuBudget(battle: Pick<BattleState, 'movementUsed'>, budget: number, echelle: Echelle): number {
  const reste = budget - (battle.movementUsed ?? 0);
  return approcheUtile(echelle, reste, porteeEnCases(EN_DECA_M, echelle)) ? Math.max(0, reste) : 0;
}

/** Le Mouvement du Tour EN COURS, tel que la jauge le montre (#2898) : ce qui reste (`movementRemaining`) et le
 *  budget du Tour, le parcouru compris. Lu par la console et par l'hôte texte. */
export function mouvementDuTour(battle: BattleState, c: Combatant, echelle: Echelle): { restant: number; total: number } {
  const restant = movementRemaining(battle, c, echelle);
  return { restant, total: restant + (battle.movementUsed ?? 0) };
}

/** Ce qui interdit à ce combattant de (encore) se déplacer librement ce Tour, sinon `null`. Mouvement décomposable,
 *  mais NON entrelacé avec l'Action (règle maison) : `mouvementEntrelace` une fois l'Action prise SI du Mouvement a
 *  déjà été parcouru avant elle (pas de « Mouvement → Action → Mouvement ») ; `mouvementEpuise` sans Mouvement
 *  restant. Faire « Action puis Mouvement » reste permis. À bord d'un véhicule sans ponts, on ne marche pas :
 *  `piedATerreRequis`. */
export function refusDuMouvement(battle: BattleState, c: Combatant, echelle: Echelle): 'mouvementEpuise' | 'mouvementEntrelace' | 'piedATerreRequis' | null {
  if (vehiculeDeBord(battle.combatants, c)) return 'piedATerreRequis';
  if (battle.acted && battle.movedPreAction) return 'mouvementEntrelace';
  return movementRemaining(battle, c, echelle) > 0 ? null : 'mouvementEpuise';
}

/** Les lignes de Combat monté de l'attaque de `attacker` sur `target` avec `weapon`, sur le canal de l'arme : la cible plus
 *  petite que la monture du cavalier, bornée au Groupe `armeDuGroupe` de sa rangée ; le cavalier ciblé par plus petit que
 *  sa monture, sauf l'arme d'Allonge `exempteDesLAllonge` ou plus longue. LDB 14 l.180-181 ; CRB 036 l.240-241 */
export function mountedAttackMods(battle: BattleState, attacker: Combatant, target: Combatant | null, weapon: Weapon, cat: Catalogue): LigneDeModificateur[] {
  if (!target) return [];
  const canal = weapon.type === 'distance' ? 'distance' : 'melee';
  const attMount = mountOf(battle, attacker);
  const tgtMount = mountOf(battle, target);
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
    attMount && sizeGap(attMount.size, target.size, cat) >= 1 && duGroupe() ? ligneDeRegle('combat-monte', 'cible-plus-petite', { canal }, cat) : null,
    tgtMount && sizeGap(attacker.size, tgtMount.size, cat) <= -1 && !exempteParLAllonge() ? ligneDeRegle('combat-monte', 'cibler-le-cavalier', { canal }, cat) : null,
  ].filter((l): l is LigneDeModificateur => l !== null);
}

/** La ligne d'Esquive d'un cavalier, sauf qui ignore la règle `esquive-montee` ; aucune à pied. Producteur de l'Esquive
 *  de `defenseEnv`, que lisent le jet résolu, la défense réactive et le pré-jet (#1153 L4). LDB 14 l.184 ; LDB 10 l.30 ;
 *  CRB 036 l.244 ; CRB 021 l.698-700 */
export function mountedDodgeMods(defender: Combatant, cat: Catalogue): LigneDeModificateur[] {
  const l = defender.mountId && !reglesIgnorees(defender, undefined, cat).has('esquive-montee') ? ligneDeRegle('esquive-montee', 'esquive-montee', undefined, cat) : null;
  return l ? [l] : [];
}

/** `monture` n'a pas la capacité `montureDeGuerre`. CRB 032 l.55 ; CRB 115 l.354 */
export const montureNonDressee = (monture: Combatant, cat: Catalogue): boolean => !hasCapability(monture, 'montureDeGuerre', cat);

/** Les sources du Test que fait `c` en bataille sous `s`, monture chevauchée ou cavalier, quand cette monture n'a pas la
 *  capacité `montureDeGuerre` : la rangée `monture-non-dressee` de `combat-monte` en vigueur sous `cat` ; aucune hors
 *  bataille, à pied ou sous une monture de guerre ; un Test qui les vise n'en reçoit aucune, lecture maison de #6163.
 *  CRB 032 l.55 ; CRB 115 l.354 ; CRB 036 l.242 */
export function sourcesDeMonture(s: Pick<Jeu, 'battle'>, c: Combatant, cat: Catalogue): LigneDeSource[] {
  const battle = s.battle;
  if (!battle || !inBattleId(battle, c.id)) return [];
  const monture = c.riderId ? c : mountOf(battle, c);
  if (!monture || !monture.riderId || !montureNonDressee(monture, cat)) return [];
  const l = ligneDeRegle('combat-monte', 'monture-non-dressee', undefined, cat);
  if (l && !('sens' in l)) throw new Error('Règle « combat-monte » : la rangée « monture-non-dressee » en vigueur n’est pas une source de Désavantage.');
  return l ? [l] : [];
}

/** Montures LIBRES que `rider` (à pied) peut enfourcher, de la plus proche à la plus lointaine :
 *  aucune à bord d'un véhicule ; marquées `mountable`, du MÊME camp (on n'enfourche pas la monture d'un ennemi), sans cavalier, à une
 *  case de leur empreinte (LDB 14) ; une possession en jeu (`possessionEnJeu`) ne s'offre qu'à son propriétaire (#4804).
 *  SOURCE UNIQUE de la disponibilité de « Monter » — la pastille de CHAQUE monture en naît, et le dispatcher y retrouve
 *  celle qu'on a désignée. */
export function mountablesNear(s: Pick<Jeu, 'possessions'>, battle: BattleState, scene: Scene | null, rider: Combatant): Combatant[] {
  if (vehiculeDeBord(battle.combatants, rider)) return [];
  return battle.combatants
    .filter((m) => m.mountable && campOf(m) === campOf(rider) && canMount(scene, rider, m) && (possessionEnJeu(s, m.id)?.ownerId ?? rider.id) === rider.id)
    .map((m) => ({ m, d: m.pos && rider.pos ? distanceEntre(echelleDe(scene), m.pos, rider.pos) : Infinity }))
    .sort((a, b) => a.d - b.d)
    .map((x) => x.m);
}

/** La PLUS PROCHE des montures enfourchables (`mountablesNear`) — le défaut quand aucune n'est désignée. */
export function mountableNear(s: Pick<Jeu, 'possessions'>, battle: BattleState, scene: Scene | null, rider: Combatant): Combatant | undefined {
  return mountablesNear(s, battle, scene, rider)[0];
}
