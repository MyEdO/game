/**
 * ÉTAT DE CHARGE — module FEUILLE (aucun import runtime) : les LECTEURS purs du cycle de charge.
 * La munition se choisit au chargement, et chaque arme porte la sienne (`docs/plans/2026-08-16-hud-combat.md`, §1).
 * Les ÉCRIVAINS (`loadWeapon`/`unloadWeapon`, engine/items/munitions.ts) sont les seuls à poser/effacer.
 */
import type { Combatant, ItemInstance, MinuterieDePiece, ShipPoste, Weapon, WeaponLoadout } from './types';
import type { TraitInstance } from './statEntry';

/** L'état de charge que porte chaque arme (`Weapon`) et chaque objet-arme possédé (`ItemInstance`) : l'objet le garde quand
 *  `recomputeLoadout` reconstruit les armes du set, qui ne téléporte donc aucun coup chargé. Une pièce servie porte le sien sur
 *  `ShipPoste`. Le registre d'une arme se résout par `loadRegister`. */
export interface WeaponLoadState {
  /** Munition CHOISIE pour le prochain chargement de l'arme (uid d'un ItemInstance `kind 'ammo'`). */
  ammoUid?: string;
  /** Munition CAPTURÉE dans le coup chargé : posée au chargement, consommée au tir. */
  loadedAmmoUid?: string;
  /** L'arme est-elle chargée ? (Recharge 0 : toujours ; Recharge N : faux après un tir.) */
  loaded?: boolean;
  /** DR cumulés du Test étendu de Projectiles vers son Indice `reload` (pas des Actions). LDB 62 l.333 */
  reloadProgress?: number;
  /** Les Actions qui dégagent et rechargent l'arme après un Incident de Tir, à la place de sa Recharge. DPG 27 l.16 */
  degagement?: number;
  /** À répétition (Indice) : munitions restantes dans le chargeur. LDB 62 l.227, l.229 */
  chambered?: number;
  /** L'Atout au choix du chargeur entamé, que gardent ses coups restants. Lustria 38 l.23, l.33 ; HEPG 11 l.52 */
  atoutEntame?: string;
  /** Les Dégâts de plus de l'arme qui chauffe, les Rounds d'emploi qui lui restent avant d'exploser, et le dernier compté. LRC 073 l.51 */
  surchauffe?: { damage: number; emplois: number; round?: number };
  /** Les Rounds avant que la mèche du coup chargé ne le fasse éclater, tiré ou non. AA 64 l.13-15 */
  meche?: number;
  /** Le coup coincé dans une pièce de siège (`ShipPoste.minuterie`). DPG 30 l.165-167 */
  minuterie?: MinuterieDePiece;
}

const CHAMPS_DE_CHARGE = ['ammoUid', 'loadedAmmoUid', 'loaded', 'reloadProgress', 'chambered', 'meche'] as const satisfies readonly (keyof WeaponLoadState)[];

/** L'état de charge que l'instance `arme` porte elle-même, ses seuls champs posés : celui d'une arme sans autre registre
 *  (`loadRegister`). #7589 */
export function chargeDeLInstance(arme: WeaponLoadState): WeaponLoadState {
  return Object.fromEntries(CHAMPS_DE_CHARGE.flatMap((cle) => (arme[cle] === undefined ? [] : [[cle, arme[cle]]])));
}

/** L'OBJET SOURCE de l'arme tenue : l'objet PORTÉ d'une arme dérivée (`derivedFromItem`), la pièce du poste
 *  SERVI (`mannedPoste.item`), sinon l'objet possédé de même `uid` (`c.items`). `undefined` pour une arme
 *  sans objet (statbloc, arme naturelle, Mains nues). */
export function objetSourceDeLArme(c: Combatant, weapon: Weapon): ItemInstance | undefined {
  if (weapon.derivedFromItem != null) return (c.items ?? []).find((i) => i.uid === weapon.derivedFromItem);
  if (weapon.uid == null) return undefined;
  if (c.mannedPoste?.item?.uid === weapon.uid) return c.mannedPoste.item;
  return (c.items ?? []).find((i) => i.uid === weapon.uid);
}

/** Le Trait source de cette arme autonome. #3693 */
export function traitSourceDeLArme(c: Combatant, weapon: Weapon): TraitInstance | undefined {
  return weapon.uid === undefined ? undefined : c.traits?.find((trait) => trait.uid === weapon.uid);
}

/** Détache le registre du Trait des descripteurs de profil partagés. #3693 */
export function modifierEtatDArmeDuTrait(c: Combatant, trait: TraitInstance): NonNullable<TraitInstance['etatDArme']> {
  if (!c.liveTraits?.includes(trait)) return trait.etatDArme ??= {};
  const etatDArme = { ...trait.etatDArme };
  c.traits = c.traits!.map((t) => t === trait ? { ...t, etatDArme } : t);
  return etatDArme;
}

/** Registre de charge : poste servi, objet, Trait d'arme ou instance de l'arme. #2907, #3693 */
export function loadRegister(c: Combatant, weapon: Weapon, mode: 'lecture' | 'ecriture' = 'lecture'): WeaponLoadState {
  const poste: ShipPoste | undefined = c.mannedPoste;
  if (poste && weapon.uid != null && poste.item?.uid === weapon.uid) return poste;
  if (weapon.uid == null) return weapon;
  const objet = objetSourceDeLArme(c, weapon);
  if (objet) return objet;
  const trait = traitSourceDeLArme(c, weapon);
  if (trait?.etatDArme) return mode === 'ecriture' ? modifierEtatDArmeDuTrait(c, trait) : trait.etatDArme;
  return (c.weapons ?? []).find((w) => w.uid === weapon.uid) ?? weapon;
}

/** CETTE arme est-elle prête à tirer : une PIÈCE non renseignée est réputée amorcée (`loaded !== false`), une arme
 *  personnelle chargée (`loaded === true`). LDB 62 l.333 */
export function weaponLoaded(c: Combatant, weapon: Weapon): boolean {
  const reg = loadRegister(c, weapon);
  if ((weapon.reload ?? 0) <= 0) return true;
  return reg === c.mannedPoste ? reg.loaded !== false : reg.loaded === true;
}

/** CETTE arme à distance a-t-elle un cycle de charge à faire (`weaponLoaded` faux). LDB 62 l.333 */
export function aRecharger(c: Combatant, weapon: Weapon): boolean {
  return weapon.type === 'distance' && (weapon.reload ?? 0) > 0 && !weaponLoaded(c, weapon);
}

/** La chambre de CETTE arme est-elle pleine (`weaponLoaded`). LDB 62 l.333 */
export function chambrePleine(c: Combatant, weapon: Weapon): boolean {
  return (weapon.reload ?? 0) > 0 && weaponLoaded(c, weapon);
}

/** Le cumul du rechargement de CETTE arme : DR au Test étendu, ou Actions. LDB 62 l.333 ; CRB 086 l.296 */
export function reloadProgressOf(c: Combatant, weapon: Weapon): number {
  return loadRegister(c, weapon).reloadProgress ?? 0;
}

/** Une arme (par `uid` d'ItemInstance) est-elle ACTIVE dans le loadout courant ? Source de vérité = les
 *  armes DÉRIVÉES `c.weapons` (elles gèrent déjà contrainte 2 mains, amputation, destruction). Remplace la
 *  lecture de `it.equipped` pour les ARMES : « équipé » d'une arme = « tenue dans le set actif ». */
export function isWeaponActive(c: { weapons?: readonly { uid?: string }[] }, uid?: string): boolean {
  return uid != null && (c.weapons ?? []).some((w) => w.uid === uid);
}

/** Arme de l'un des sets de `c` qu'il ne tient pas (`isWeaponActive`) : au fourreau. ADE II 21 l.210 */
export function estAuFourreau(c: { weapons?: readonly { uid?: string }[]; loadouts?: readonly WeaponLoadout[] }, uid?: string): boolean {
  return uid != null && !isWeaponActive(c, uid) && !!c.loadouts?.some((lo) => lo.main === uid || lo.secondaire === uid);
}

/** Objet porté (`equipped`) ou tenu par une arme du loadout actif (`isWeaponActive`). */
export function isHeld(c: { weapons?: readonly { uid?: string }[] }, it: Partial<Pick<ItemInstance, 'uid' | 'equipped'>>): boolean {
  return !!it.equipped || isWeaponActive(c, it.uid);
}
