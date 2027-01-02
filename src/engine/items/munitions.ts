import type { Combatant, ItemInstance, Weapon, WeaponDamageSpec, QualityInstance, ShipPoste, AuthoredShipPoste } from '../types';
import { bonusDe, bonusDeForce } from '../characteristics';
import { effectiveWeaponRange } from '../weaponDamage';
import { groupeAPoudre, groupeLance } from '../weaponGroup';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { porteLeMarqueur } from '../../data/schemas/catalogue/marqueurs';
import { groupeDeSiege, qualityInstance } from '../../data/schemas/catalogue/objets';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import { t } from '../../i18n';
import type { MsgKey } from '../../i18n';
import type { NomDeDonnee } from '../../i18n/playerText';
import { SANS_ATOUT } from '../atoutsOptionnels';
import { indiceDeRecharge, sansMagieEndormie, magazineSize, qualiteACapacite } from '../qualities/dispatch';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { loadRegister, chambrePleine, weaponLoaded } from '../weaponLoad';
import type { WeaponLoadState } from '../weaponLoad';
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreeDeFait, faitDePossession, objetPossede } from '../faits';
import type { Applique } from '../faits';
import type { SourceDuFait } from '../journal';
import { estUnHeros } from '../relations';
import { profilDuPorteur } from '../statblock';
import { ficheDObjetPorte } from './naissance';
import { poserLInventaire } from './pose';
import { gabaritDObjet, instanceDuGabarit } from './gabarit';
import { objetAuProfilEffectif } from './profilEffectif';

/** Famille générique de munitions. LDB 14 l.140 ; LDB 62 l.74-76, l.99, l.101, l.106-129. */
export function ammoFamily(subType: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): string {
  const s = subType ?? ''; // `subType` = id de Groupe
  if (groupeLance(s, cat) || porteLeMarqueur('weaponGroup', 'sansMunition', s, cat)) return '';
  if (groupeAPoudre(s, cat)) return 'poudre-ingenierie';
  // AA 78 l.17 ; MDG 57 l.45-59
  if (groupeDeSiege(s, cat) || porteLeMarqueur('weaponGroup', 'munitionDeSiege', s, cat)) return 'artillerie';
  return s;
}

/** Libellé JOUEUR de la munition attendue par une arme à distance (hint d'achat/chargement quand le
 *  carquois du tireur ET le coffre du poste sont vides) : la munition REPRÉSENTATIVE de l'ARME
 *  (`defaultAmmo`, résolu par id) si connue, sinon celle de son Groupe (`GroupeDArme.nomDesMunitions`), sinon celle de la famille générique (`ammoFamily`) —
 *  `armes-de-siege` seul ne discrimine pas pierrier/canon/baliste/mortier (MDG 57 l.45-59), d'où le
 *  besoin du `defaultAmmo` par arme. Affichage FR pur (aide de saisie), jamais un id de logique. */
export function ammoFamilyLabel(
  resolveTrapping: TrappingResolver,
  subType: string | undefined = undefined,
  defaultAmmo: string | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): NomDeDonnee {
  if (defaultAmmo) {
    const label = resolveTrapping(defaultAmmo)?.label;
    if (label) return dataLabel(label);
  }
  const groupe = entreeDe('weaponGroups', subType, cat);
  if (groupe?.kind === 'weapon' && groupe.nomDesMunitions) return dataLabel(groupe.nomDesMunitions);
  let cle: MsgKey;
  switch (ammoFamily(subType, cat)) {
    case 'artillerie': cle = 'ammo.artillerie'; break;
    case 'poudre-ingenierie': cle = 'ammo.poudreIngenierie'; break;
    default: cle = 'ammo.generic';
  }
  // eslint-disable-next-line murs/marques -- #6853 : minteur de `NomDeDonnee` — le libellé de la famille de munition.
  return t(cle) as NomDeDonnee;
}

type ArmePourMunitions = Pick<Weapon, 'trappingId' | 'subType' | 'defaultAmmo'>;

function munitionsDeLArme(resolveTrapping: TrappingResolver, arme: ArmePourMunitions, cat: Catalogue): readonly string[] | string {
  const fiche = groupeDeSiege(arme.subType, cat)
    ? entreeDe('siegeEngines', arme.trappingId, cat)
    : ficheDObjetPorte(arme, resolveTrapping);
  return fiche?.munitions ?? ammoFamily(arme.subType, cat);
}

/** Libellé du projectile requis au tir, ou `undefined` pour une arme qui s'utilise seule. */
export function libelleMunitionRequise(
  resolveTrapping: TrappingResolver,
  arme: ArmePourMunitions,
  cat: Catalogue = catalogueDuProcessus(),
): NomDeDonnee | undefined {
  const munitions = munitionsDeLArme(resolveTrapping, arme, cat);
  if (!munitions.length) return undefined;
  return ammoFamilyLabel(resolveTrapping, arme.subType, typeof munitions === 'string' ? arme.defaultAmmo : munitions[0], cat);
}

/** LDB 62 l.127-129 ; AA 78 l.17, l.61-84 ; #4360 */
const munitionsReservees = memoParIdentite((cat: Catalogue) =>
  new Set<string>([...collectionDuCatalogue('trappings', cat), ...collectionDuCatalogue('siegeEngines', cat)]
    .flatMap((arme) => arme.munitions ?? [])),
);

/** LDB 62 l.129 · AA 64 l.5, l.9, l.21 · AA 78 l.17 · MDG 57 l.45-59 · ADE II 12 l.43-44, l.67, l.75 · #4360 */
export function chargeLArme(
  resolveTrapping: TrappingResolver,
  munition: { trappingId?: string; subType?: string },
  arme: ArmePourMunitions,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const munitions = munitionsDeLArme(resolveTrapping, arme, cat);
  if (typeof munitions !== 'string' && (!munitions.length || munitions.some((id) => id === munition.trappingId))) return munitions.length > 0;
  const famille = ammoFamily(arme.subType, cat);
  if (!famille || ammoFamily(munition.subType, cat) !== famille) return false;
  if (entreeDe('trappings', munition.trappingId, cat)?.qualitesHorsArme) return true; // ADE I 41 l.99
  return typeof munitions === 'string' && !munitionsReservees(cat).has(munition.trappingId ?? '');
}

/** Les munitions du coffre d'une pièce montée qu'elle ne charge pas. MDG 57 l.45-59 */
export function munitionsRefusees(piece: Pick<AuthoredShipPoste, 'engin' | 'munitions'>, cat: Catalogue): string[] {
  const objetDe = (id: string) => entreeDe('trappings', id, cat);
  const arme = { trappingId: piece.engin.id, subType: entreeDe('siegeEngines', piece.engin.id, cat)?.subType?.id };
  return Object.keys(piece.munitions ?? {}).filter((id) => !chargeLArme(objetDe, { trappingId: id, subType: objetDe(id)?.subType?.id }, arme, cat));
}

/** Ce que la munition donne à une arme de sa famille qui ne la nomme pas (`TrappingData.qualitesHorsArme`). ADE I 41 l.99 */
function qualitesHorsArme(munition: { trappingId?: string }, arme: ArmePourMunitions, cat: Catalogue): QualityInstance[] {
  const qualites = entreeDe('trappings', munition.trappingId, cat)?.qualitesHorsArme;
  if (!qualites || arme.defaultAmmo === munition.trappingId) return [];
  return entreeDe('trappings', arme.trappingId, cat)?.munitions?.some((id) => id === munition.trappingId) ? [] : qualites.map(qualityInstance);
}

/** `c` compte-t-il les munitions de son `arme` : un héros toujours ; une fiche, quand son profil ou le coffre de la pièce qu'elle
 *  sert en note qui la chargent, le Trait À distance n'en demandant pas. LDB 85 l.9 ; MyEdO/game#7417 */
export function compteSesMunitions(resolveTrapping: TrappingResolver, c: Combatant, arme: Weapon, cat: Catalogue): boolean {
  if (estUnHeros(c)) return true;
  if (c.mannedPoste?.item.uid === arme.uid) return c.mannedPoste?.ammo !== undefined;
  return (profilDuPorteur(c.porteurDeFiche, cat)?.trappings ?? []).some((r) => {
    const objet = 'id' in r ? resolveTrapping(r.id) : undefined;
    return objet?.categorie === 'ammunition' && chargeLArme(resolveTrapping, { trappingId: objet.id, subType: objet.subType?.id }, arme, cat);
  });
}

/** Munitions disponibles : le coffre de la pièce servie, puis l'inventaire du porteur. MDG 57 l.45-59 */
function munitionsDisponibles(c: Combatant, weapon: Weapon): ItemInstance[] {
  if (weapon.type !== 'distance') return [];
  const poste = c.mannedPoste;
  const coffre = poste?.item.uid === weapon.uid ? poste?.ammo ?? [] : [];
  return [...coffre, ...(c.items ?? [])].filter((i) => i.kind === 'ammo' && (i.qty ?? 0) > 0);
}

/** Munitions disponibles qui chargent cette arme (`chargeLArme`). */
export function compatibleAmmo(resolveTrapping: TrappingResolver, c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): ItemInstance[] {
  return munitionsDisponibles(c, weapon).filter((i) => chargeLArme(resolveTrapping, i, weapon, cat));
}

// Les LECTEURS du cycle de charge (`loadRegister`/`weaponLoaded`/`reloadProgressOf`) vivent dans le module
// FEUILLE `engine/weaponLoad` (aucune dépendance) ; ce fichier porte les ÉCRIVAINS ci-dessous.

/** Munition CHOISIE pour le PROCHAIN chargement de CETTE arme : le choix porté par l'arme (`weapon.ammoUid`,
 *  hotbar) s'il est compatible, sinon la sélection PERSISTANTE du poste servi (`poste.ammoUid`, fiche du
 *  navire — MDG 54-58 : boulet/mitraille), sinon la 1re compatible qui ne lui donne rien d'étranger (`qualitesHorsArme`). PUR (inventaire/famille). Ce qui part au
 *  coup suivant, ce n'est PAS ce choix mais la munition CAPTURÉE (`loadedAmmo`). `undefined` = pas de munition. */
export function selectedAmmo(
  resolveTrapping: TrappingResolver,
  c: Combatant,
  weapon: Weapon,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance | undefined {
  const compat = compatibleAmmo(resolveTrapping, c, weapon, cat);
  const reg = loadRegister(c, weapon);
  const poste = c.mannedPoste;
  const posteUid = poste && poste.item.uid === weapon.uid ? poste.ammoUid : undefined;
  return compat.find((a) => a.uid === reg.ammoUid) ?? compat.find((a) => a.uid === posteUid) ?? compat.find((a) => !qualitesHorsArme(a, weapon, cat).length);
}

/** Munition RÉELLEMENT dans l'arme — celle que le tir consomme et qui augmente le coup (`weaponWithAmmo`,
 *  bandes de portée). Capturée au chargement par `loadWeapon` (PROPRIÉTAIRE UNIQUE de `loadedAmmoUid`).
 *  `docs/plans/2026-08-16-hud-combat.md` §1.
 *  La capture reste le coup courant tant que sa pile est disponible. La compatibilité gouverne le prochain
 *  chargement. Sans cycle de chargement, sans capture ou si sa pile a disparu, le choix courant vaut coup. */
export function loadedAmmo(
  resolveTrapping: TrappingResolver,
  c: Combatant,
  weapon: Weapon,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance | undefined {
  const uid = (weapon.reload ?? 0) > 0 ? loadRegister(c, weapon).loadedAmmoUid : undefined;
  const capture = uid !== undefined ? munitionsDisponibles(c, weapon).find((munition) => munition.uid === uid) : undefined;
  return capture ?? selectedAmmo(resolveTrapping, c, weapon, cat);
}

/** La munition du coup de `weapon` : celle qu'elle a chargée (`loadedAmmo`), ou, d'une fiche qui n'en compte aucune, la représentative
 *  (`Weapon.defaultAmmo`) d'une arme d'équipe, que rien ne décompte. LDB 85 l.9 ; LRCC 21 l.267-288 */
export function munitionDuCoup(resolveTrapping: TrappingResolver, c: Combatant, weapon: Weapon, cat: Catalogue): ItemInstance | undefined {
  const chargee = loadedAmmo(resolveTrapping, c, weapon, cat);
  if (chargee || !weapon.defaultAmmo || !qualiteACapacite(weapon, 'crewedTeam', cat) || compteSesMunitions(resolveTrapping, c, weapon, cat)) return chargee;
  const gabarit = gabaritDObjet(weapon.defaultAmmo, resolveTrapping, undefined, cat);
  return gabarit ? instanceDuGabarit(gabarit, weapon.defaultAmmo) : undefined;
}

/** La munition que `w` réclame et que `c`, qui compte les siennes (`compteSesMunitions`), n'a plus ; `undefined` : rien ne lui manque.
 *  Lue par le refus de tirer, la recharge du Tour et la décision de l'IA. LDB 62 l.99, l.333 */
export function munitionQuiManque(resolveTrapping: TrappingResolver, c: Combatant, w: Weapon, cat: Catalogue): NomDeDonnee | undefined {
  return compteSesMunitions(resolveTrapping, c, w, cat) && !loadedAmmo(resolveTrapping, c, w, cat) ? libelleMunitionRequise(resolveTrapping, w, cat) : undefined;
}

/** La Portée et les Dégâts de `w` que tire `munition` : ceux de sa munition ordinaire (`Weapon.munitionOrdinaire`) quand celle-ci n'a
 *  pas l'Atout nommé. LRCC 21 l.185 */
const profilSousLaMunition = (w: Weapon, munition: Pick<ItemInstance, 'qualities'>): Pick<Weapon, 'range' | 'damage'> =>
  w.munitionOrdinaire && !munition.qualities.some((q) => q.id === w.munitionOrdinaire!.sans.id) ? w.munitionOrdinaire : w;

/** Portée de TIR de l'arme `w` aux mains de `c` (mètres) : sa munition chargée (`loadedAmmo`) et le BF
 *  courant du tireur (paresseux). SOURCE UNIQUE des sites de combat (bandes, gates, IA, rendu). LDB 62. */
export function porteeDeTir(resolveTrapping: TrappingResolver, c: Combatant, w: Weapon, cat: Catalogue = catalogueDuProcessus()): number | null {
  if (w.porteeDuBonus) return bonusDe(c, w.porteeDuBonus, undefined, cat);
  const munition = munitionDuCoup(resolveTrapping, c, w, cat);
  return effectiveWeaponRange(munition ? profilSousLaMunition(w, munition) : w, munition?.ammoRangeMod, () => bonusDeForce(c, cat));
}

/** Les Rounds dont la mèche de `objet` se règle au plus (`ItemCapabilities.meche`). AA 64 l.13-15 ; LRCC 21 l.121 */
export const mecheAuPlus = (objet: { trappingId?: string } | undefined, cat: Catalogue): number | undefined => entreeDe('trappings', objet?.trappingId, cat)?.capabilities?.meche;

/** CHARGE une arme : pose ENSEMBLE, DANS SON REGISTRE, l'état de charge (`loaded`, `reloadProgress`,
 *  `chambered`) et la munition CAPTURÉE (`loadedAmmoUid`). PROPRIÉTAIRE UNIQUE de la pose : fin de rechargement
 *  (joueur ET IA), début de combat, spawn, prise d'une pièce. Mute en place. LDB 62 l.227, l.229, l.333 ; CRB 086 l.264-266 */
export function loadWeapon(
  resolveTrapping: TrappingResolver,
  c: Combatant,
  weapon: Weapon | undefined = undefined,
  poste: ShipPoste | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): void {
  if (!weapon && !poste) return;
  // Munition capturée : celle choisie pour CETTE arme ; pour une pièce dont l'arme n'est pas résolue
  // (équipage sans arme dérivée), la sélection persistante de la pièce fait foi (MDG 58).
  const munition = weapon && selectedAmmo(resolveTrapping, c, weapon, cat);
  const captured = weapon ? munition?.uid : poste?.ammoUid;
  const reg: WeaponLoadState = poste ?? loadRegister(c, weapon!, 'ecriture');
  reg.loaded = true;
  reg.reloadProgress = 0;
  reg.degagement = undefined;
  reg.atoutEntame = undefined;
  reg.minuterie = undefined;
  reg.loadedAmmoUid = captured;
  const tiree = weapon && munitionDuCoup(resolveTrapping, c, weapon, cat);
  reg.meche = mecheAuPlus(tiree, cat);
  if (weapon) reg.chambered = magazineSize(tiree ? weaponWithAmmo(weapon, tiree, cat) : weapon, cat); // LDB 62 l.227, l.229 ; TOS 19 l.50
}

/** La Recharge atteinte de `weapon` de `c` : un tir de plus au chargeur d'une Salve, le plein de toute autre (`loadWeapon`).
 *  Mute en place. AA 78 l.59 ; DPG 24 l.17 ; EW 19 l.34 */
export function acheverLaRecharge(resolveTrapping: TrappingResolver, c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): void {
  const restants = weaponLoaded(c, weapon) ? loadRegister(c, weapon).chambered ?? 0 : 0;
  loadWeapon(resolveTrapping, c, weapon, undefined, cat);
  const reg = loadRegister(c, weapon, 'ecriture');
  if (reg.chambered !== undefined && qualiteACapacite(weapon, 'salvo', cat)) reg.chambered = Math.min(reg.chambered, restants + 1);
}

/** Un coup resté en chambre : `weapon` de `c` garde sa charge, un tir de plus que son chargeur entamé, et la `munition` qu'il
 *  a décomptée revient là où elle vivait, tirée au coup suivant ; revenue à `c`, son fait `possession` se dit dans `a`, sous `source`. Mute en place. DPG 27 l.17 */
export function garderLeCoup(
  resolveTrapping: TrappingResolver, c: Combatant, weapon: Weapon, munition: ItemInstance | undefined, a: Applique, source: SourceDuFait, cat: Catalogue = catalogueDuProcessus(),
): void {
  const restants = loadRegister(c, weapon).chambered ?? 0;
  if (munition) {
    const pile = munitionsDisponibles(c, weapon).find((i) => i.uid === munition.uid);
    const poste = c.mannedPoste?.item.uid === weapon.uid ? c.mannedPoste : undefined;
    const n = munition.qty ?? 1;
    if (pile) pile.qty = (pile.qty ?? 0) + n;
    else if (poste) poste.ammo = [...(poste.ammo ?? []), { ...munition }];
    else poserLInventaire(c, [...(c.items ?? []), { ...munition }]);
    if (!poste?.ammo?.some((i) => i.uid === munition.uid)) a.push(entreeDeFait(c, faitDePossession(c, objetPossede(munition, cat), n), source));
  }
  loadWeapon(resolveTrapping, c, weapon, undefined, cat);
  const reg = loadRegister(c, weapon, 'ecriture');
  if (munition) reg.loadedAmmoUid = munition.uid;
  if (reg.meche) reg.meche = 1; // AA 64 l.15
  if (reg.chambered !== undefined) reg.chambered = restants + 1;
}

/** DÉCHARGE une arme : efface ENSEMBLE, DANS SON REGISTRE, l'état de charge et la munition capturée.
 *  PROPRIÉTAIRE UNIQUE de l'effacement : coup parti, bordée, bascule de munition sur une arme chargée
 *  (`docs/plans/2026-08-16-hud-combat.md` §1). `poste` fourni SANS arme = décharge de la seule pièce (bordée).
 *  Aucune munition n'est détruite : le décompte du stock n'a lieu qu'au tir (`consumeAmmo`). `degagement` : les Actions qui
 *  la rechargent à la place de sa Recharge (DPG 27 l.16). Mute en place. */
export function unloadWeapon(c?: Combatant, weapon?: Weapon, poste?: ShipPoste, degagement?: number): void {
  const regs: WeaponLoadState[] = [];
  if (poste) regs.push(poste);
  if (c && weapon) {
    const reg = loadRegister(c, weapon, 'ecriture');
    if (reg !== poste) regs.push(reg);
  }
  for (const reg of regs) {
    reg.loaded = false;
    reg.reloadProgress = 0;
    reg.degagement = degagement;
    reg.loadedAmmoUid = undefined;
    reg.chambered = undefined; // LDB 62 l.227, l.229
    reg.atoutEntame = undefined;
    reg.minuterie = undefined;
    reg.meche = undefined;
  }
}

/** Écrivain UNIQUE du cumul du rechargement de CETTE arme (`reloadProgressOf`), DANS son registre (pièce servie, objet
 *  possédé ou instance d'arme) ; `poste` = pièce visée explicitement, seule écrite sans arme résolue. Mute en place.
 *  LDB 62 l.333 ; CRB 086 l.296 */
export function setReloadProgress(c: Combatant | undefined, weapon: Weapon | undefined, dr: number, poste?: ShipPoste): void {
  const reg: WeaponLoadState | undefined = poste ?? (c && weapon ? loadRegister(c, weapon, 'ecriture') : undefined);
  if (reg) reg.reloadProgress = Math.max(0, dr);
}

/** Il reste `tirs` tirs au chargeur de `weapon`, DANS son registre. Mute en place. LRCC 21 l.288 */
export function regarnirLeChargeur(c: Combatant, weapon: Weapon, tirs: number): void {
  loadRegister(c, weapon, 'ecriture').chambered = tirs;
}

/** Choisit `uid` pour munition de `weapon` (ou de la pièce `poste`) ; rend vrai quand le coup chargé n'est plus celui
 *  choisi, l'arme à décharger par l'appelant. LDB 62 l.333 ; MDG 57 l.45-59 ; `docs/plans/2026-08-16-hud-combat.md` §1. */
export function choisirLaMunition(
  resolveTrapping: TrappingResolver,
  c: Combatant | undefined,
  weapon: Weapon | undefined,
  uid: string | undefined,
  poste: ShipPoste | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const arme = c && weapon ? { c, weapon } : undefined;
  const reg: WeaponLoadState | undefined = poste ?? (arme ? loadRegister(arme.c, arme.weapon, 'ecriture') : undefined);
  if (!reg) return false;
  const chargee = !reg.minuterie && !reg.meche && (arme ? chambrePleine(arme.c, arme.weapon) : reg.loaded !== false);
  const coup = arme ? loadedAmmo(resolveTrapping, arme.c, arme.weapon, cat)?.uid : reg.loadedAmmoUid ?? reg.ammoUid;
  reg.ammoUid = uid;
  return chargee && coup !== uid;
}

/** LDB 62 l.227, l.229 */
export function spendChamberedRound(c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  const mag = magazineSize(weapon, cat);
  if (mag == null) return false; // pas de chargeur : un coup = l'arme est vide
  const reg = loadRegister(c, weapon, 'ecriture');
  reg.chambered = (reg.chambered ?? mag) - 1;
  const entame = reg.chambered > 0;
  reg.atoutEntame = entame && !weapon.atoutsPayants ? weapon.atoutOptionnel : undefined;
  return entame;
}

/** Arme à distance « augmentée » par la munition tirée : Dégâts combinés (flats additionnés, BF si l'un
 *  l'utilise ; arme à Dégâts « – » : ceux de la munition, AA 78 l.56) et Atouts fusionnés (ex. Empaleuse
 *  de la Flèche). Qualité de la munition : majorée, l'Indice de l'arme + `majoration`, 1 au moins (`majoration` si l'arme ne
 *  l'a pas, rien d'une négative : VDM 21 l.95) ; à Indice, il remplace celui de l'arme ; sans Indice, ajoutée si l'arme ne l'a pas. #4346 ; #4361 ;
 *  `reload` se redérive de la Recharge fusionnée. Les retraits de la munition (`removedQualities`) s'ajoutent à ceux de
 *  l'arme ; un Atout payant ne vaut que choisi (`atoutChoisi`). LDB 62 l.121, l.333 ; AA 62 l.64-65 ; ADE I 41 l.82,
 *  ADE I 41 l.99 ; DPG 25 l.64 */
export function weaponWithAmmo(weapon: Weapon, munition: ItemInstance, cat: Catalogue = catalogueDuProcessus(), atoutChoisi: string | undefined = undefined): Weapon {
  const ammo = sansMagieEndormie(objetAuProfilEffectif(munition, cat), cat);
  const payants = ammo.qualities.filter((q) => entreeDe('trappings', munition.trappingId, cat)?.atoutsPayants?.some((id) => id === q.id));
  const retenu = payants.find((q) => q.id === atoutChoisi);
  const w = profilSousLaMunition(weapon, ammo).damage;
  const a = ammo.damage;
  const qualities: QualityInstance[] = weapon.qualities.map((q) => ({ ...q }));
  for (const q of [...ammo.qualities, ...qualitesHorsArme(munition, weapon, cat)]) {
    if (payants.includes(q) && q !== retenu) continue;
    const i = qualities.findIndex((x) => x.id === q.id && x.arg === q.arg);
    const deLArme = i < 0 ? undefined : qualities[i];
    if (q.majoration != null && q.majoration < 0 && !deLArme) continue;
    const fusionnee: QualityInstance = q.majoration != null ? { id: q.id, value: Math.max(1, (deLArme?.value ?? 0) + q.majoration) }
      : q.value != null ? { ...q }
        : deLArme ?? { ...q };
    if (i < 0) qualities.push(fusionnee);
    else qualities[i] = fusionnee;
  }
  const damage: WeaponDamageSpec = 'flat' in w
    ? { plusBF: w.plusBF || (a != null && 'plusBF' in a && a.plusBF), flat: w.flat + (a != null && 'flat' in a ? a.flat : 0), ...(w.talentsInclus ? { talentsInclus: w.talentsInclus } : {}) }
    : 'aucun' in w ? (a ?? w) : w; // arme « Spécial » (literal) → inchangée
  const fusionnee: Weapon = {
    ...weapon, range: profilSousLaMunition(weapon, ammo).range, damage, qualities,
    ...(munition.trappingId !== undefined ? { munition: munition.trappingId } : {}),
    ...(ammo.removedQualities ? { removedQualities: [...new Set([...(weapon.removedQualities ?? []), ...ammo.removedQualities])] } : {}),
    ...(ammo.onHitEffects ? { onHitEffects: [...(weapon.onHitEffects ?? []), ...ammo.onHitEffects] } : {}),
    ...(payants.length ? { atoutsPayants: payants, atoutOptionnel: retenu?.id ?? SANS_ATOUT } : {}),
  };
  return { ...fusionnee, reload: indiceDeRecharge(fusionnee, cat) };
}
