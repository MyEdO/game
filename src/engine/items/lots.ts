import type { Combatant, ItemInstance, Weapon, WeaponLoadout, Main } from '../types';
import { applyEnchants } from '../weaponDamage';
import { partieDuBrasInutilisable } from '../bras';
import { cannotWieldTwoHanded, handAmputated } from '../trauma';
import { mainsDesContenants } from './contenants';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { porteLeMarqueur } from '../../data/schemas/catalogue/marqueurs';
import { groupeDeSiege, qualityInstance } from '../../data/schemas/catalogue/objets';
import {
  bouclierQuiAFrappe,
  bouclierSangle,
  maniementAvecSangle,
  indiceDeRecharge,
  qualiteACapacite,
  resolveQualities,
  sansMagieEndormie,
  sourceDeLaQualite,
} from '../qualities/dispatch';
import { nextEntityId } from '../../lib/entityId';
import { isShieldItem, construireLeProfilDArme, copierIntrinseques } from './arme';
import { itemLabel } from './don';
import type { ContexteDeManiement } from './maniement';
import type { ProfilDArmePorte } from './profilEffectif';
import type { GabaritDObjet } from './gabarit';
import { objetAuProfilEffectif, appliquerProfilDuTrait } from './profilEffectif';
import { weaponHands, setADeuxMains } from './maniement';

/** CRB 021 l.592 ; CRB 087 l.38 */
function profilDuBouclierSangle(c: Pick<Combatant, 'weapons' | 'items'>, cat: Catalogue): Weapon | undefined {
  const objet = bouclierSangle(c, cat);
  return objet && maniementAvecSangle(c, objet, cat) ? weaponFromItem(objet, undefined, undefined, undefined, cat) : undefined;
}

/** Le bouclier que porte `c`, même celui dont il vient de frapper. CRB 021 l.592 */
export const bouclierPorte = (c: Pick<Combatant, 'weapons' | 'items'>, cat: Catalogue): Weapon | undefined =>
  c.weapons.find(isShieldItem) ?? profilDuBouclierSangle(c, cat);

/** Le bouclier dont `c` peut prêter les PA. CRB 021 l.592 ; CRB 087 l.40 */
export const bouclierUtilisable = (c: Pick<Combatant, 'weapons' | 'items' | 'bouclierAFrappe'>, cat: Catalogue): Weapon | undefined => {
  const tenu = c.weapons.find((w) => isShieldItem(w) && !bouclierQuiAFrappe(c, w));
  if (tenu) return tenu;
  const sangle = profilDuBouclierSangle(c, cat);
  return sangle && !bouclierQuiAFrappe(c, sangle) ? sangle : undefined;
};

/** Libellé AUTO d'un set d'armes, DÉRIVÉ de son CONTENU (façon Dragon Age / Pillars) : nom de l'arme
 *  `main` (+ « + » nom de l'`secondaire` quand il y en a une), ou « Mains nues » si le set est vide. Les noms sont
 *  lus dans l'inventaire du combattant (`c.items`). Remplace l'affichage du champ `name` (« Set I/II »). PUR. */
export function loadoutLabel(lo: WeaponLoadout, c: Combatant, cat: Catalogue = catalogueDuProcessus()): string {
  const items = c.items ?? [];
  const nameOf = (uid?: string) => {
    const it = uid ? items.find((i) => i.uid === uid) : undefined;
    return it ? itemLabel(it, cat) : undefined;
  };
  const main = nameOf(lo.main);
  const off = nameOf(lo.secondaire);
  if (main && off) return `${main} + ${off}`;
  return main ?? off ?? 'Mains nues';
}

/** Loadout actif d'un combattant, ou null si le combattant n'a aucun set (cas traité par ensureDefaultLoadout dans recomputeLoadout). */
export function activeLoadout(c: Combatant): WeaponLoadout | null {
  if (!c.loadouts?.length) return null;
  return c.loadouts.find((l) => l.id === c.activeLoadoutId) ?? c.loadouts[0];
}

/** Caractéristique qui remplace la Compétence pour manier `it` : la Force, à une arme de mêlée d'un Groupe
 *  `meleeParLaForce`. Lu par `combatValue` (`Weapon.resolveChar`). ADE II 08 l.233 */
function warMachineResolveChar(it: Pick<ItemInstance, 'kind' | 'weaponGroup'>, cat: Catalogue): 'force' | undefined {
  return it.kind === 'melee' && !!it.weaponGroup && porteLeMarqueur('weaponGroup', 'meleeParLaForce', it.weaponGroup, cat) ? 'force' : undefined;
}

/** Machine de guerre nécessitant une ÉQUIPE (ADE II 8 l.233, capacité `posteServi` ; Groupe d'engins de siège) :
 *  n'occupe aucun slot de set (`objetDeSlot`) ; elle se sert en poste (`mannedPosteWeapon`/`serveAtPoste`). */
export function requiresCrewedPoste(it: Pick<ItemInstance, 'subType' | 'qualities'>, cat: Catalogue): boolean {
  return groupeDeSiege(it.subType, cat) || !!qualiteACapacite(it, 'posteServi', cat);
}

/**
 * PROJECTION UNIQUE `ItemInstance` → `Weapon` : la SEULE dérivation d'une arme jouable depuis une
 * Possession, quel qu'en soit le canal — loadout de héros (`recomputeLoadout`), poste d'artillerie servi
 * (`mannedPosteWeapon`), armement d'entité de scène (`creatureEquip`). Le constructeur partagé avec
 * `buildWeapon` couvre le profil complet (identité, Portée `{bf}`, effets à la touche, portée minimale, Taille
 * prévue) puis replie les altérations PORTÉES PAR L'OBJET (`applyEnchants`) → l'arme rendue est déjà
 * Magique/+Dégâts/onHit, visible partout ET appliquée à la résolution.
 * `hand` = main qui la tient (absent hors loadout) ; `ctx.mounted` alimente `weaponHands` (LDB 62 l.142-143).
 * Les VETOS de port restent chez l'appelant : arme détruite et machine à Équipe (`objetDeSlot`),
 * amputation (`recomputeLoadout`, `mannedPosteWeapon`).
 */
export function weaponFromItem(
  objet: ItemInstance,
  hand: Main | undefined = undefined,
  ctx: ContexteDeManiement | undefined = undefined,
  profil: ProfilDArmePorte | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Weapon {
  return projeterLArmeDeLObjet(objet, objet.uid, hand, ctx, profil, cat);
}

/** Profil de lecture d'un gabarit du catalogue, sans identité d'instance. */
export function profilDArmeDuGabarit(objet: GabaritDObjet, cat: Catalogue = catalogueDuProcessus()): Weapon {
  return projeterLArmeDeLObjet(objet, undefined, undefined, undefined, undefined, cat);
}

function projeterLArmeDeLObjet(
  objet: GabaritDObjet, uid: string | undefined, hand: Main | undefined,
  ctx: ContexteDeManiement | undefined, profil: ProfilDArmePorte | undefined, cat: Catalogue,
): Weapon {
  const it = sansMagieEndormie(objetAuProfilEffectif(objet, cat), cat);
  const arme = construireLeProfilDArme({
    ...copierIntrinseques(it, true),
    label: itemLabel(it, cat), ...(it.nomTu === undefined ? {} : { nomTu: it.nomTu }), trappingId: it.trappingId, type: it.kind as 'melee' | 'distance',
    // Possession de catalogue SANS profil de Dégâts (munitions de trait) : Dégâts « – ».
    // Convention UNIQUE du profil d'arme — elle vit ICI, aucun appelant ne la redéclare.
    damage: it.damage ?? { aucun: true },
    qualities: it.qualities, subType: it.subType, weaponGroup: it.weaponGroup, defaultAmmo: it.defaultAmmo,
    reload: indiceDeRecharge(it, cat), damageTaken: it.damageTaken,
    ...(it.teinte ? { teinte: it.teinte } : {}), apparence: it.apparence, hands: weaponHands(it, ctx, cat), hand, uid,
    mountSide: it.mountSide, resolveChar: warMachineResolveChar(it, cat),
  });
  return applyEnchants(appliquerProfilDuTrait(arme, profil, cat, objet), it.enchants ?? []);
}

/** Les cases qu'un set de `c` peut garnir : ses mains valides (`mainsValides`), la secondaire puis la principale cédées aux
 *  contenants qu'il porte à la main (`mainsDesContenants`). LDB 64 l.31-35 ; CRB 088 l.35-37 */
export function casesDeMain(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Record<Main, boolean> {
  const { main, secondaire } = mainsValides(c, cat);
  const libres = Number(main) + Number(secondaire) - mainsDesContenants(c, cat);
  return { main: main && libres > 0, secondaire: secondaire && libres > Number(main) };
}

/** Le set attribue sa case principale à la seule main restante. LDB 18 l.263 */
function mainsValides(c: Combatant, cat: Catalogue): Record<Main, boolean> {
  // En cas de perte localisée, l'autre emplacement garde sa main réelle. CRB 038 l.260+280
  const main = partieDuBrasInutilisable(c, 'main');
  const secondairePerdue = partieDuBrasInutilisable(c, 'secondaire');
  if (main || secondairePerdue) return { main: !main, secondaire: !secondairePerdue };
  const principale = !handAmputated(c, 'main', cat);
  const secondaire = !handAmputated(c, 'secondaire', cat);
  return { main: principale || secondaire, secondaire: principale && secondaire };
}

/** `c` a l'usage de ses deux mains à la fois. LDB 18 l.263 */
export function deuxMainsUtilisables(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return casesDeMain(c, cat).main && !partieDuBrasInutilisable(c, 'secondaire') && !cannotWieldTwoHanded(c, cat);
}

/** `w` est-elle le second profil d'une arme de `armes` (`profilsAjoutes`) ? */
export const estUnProfilAjoute = (w: Weapon, armes: readonly Weapon[]): boolean =>
  w.derivedFromItem !== undefined && armes.some((a) => a.uid === w.derivedFromItem);

/** L'arme de `armes` que l'on tient pour frapper du profil `w` : celle dont il dérive, sinon `w`. AA 08 l.442 ; CRB 086 l.64 */
export const armeTenueDe = (w: Weapon, armes: readonly Weapon[]): Weapon =>
  (w.derivedFromItem === undefined ? undefined : armes.find((a) => a.uid === w.derivedFromItem)) ?? w;

/** Les profils que les Qualités de l'arme tenue `w` lui ajoutent : l'arme lancée, puis le tir sans Dégâts. DPG 34 l.39, l.91 */
export function profilsAjoutes(w: Weapon, cat: Catalogue): Weapon[] {
  return resolveQualities(w, cat).flatMap((q): Weapon[] => {
    const { id, def } = q;
    const { armeDeJet, projection } = q.caps ?? {};
    const commun = { type: 'distance' as const, reload: 0, derivedFromItem: w.uid, source: sourceDeLaQualite(q) };
    return [
      ...(armeDeJet ? [{
        ...w, ...commun, uid: `${w.uid}-${id}-lancee`, label: `${w.label} (${def.key})`, subType: armeDeJet.groupe.id, weaponGroup: undefined, manieAussi: undefined, reach: undefined, range: structuredClone(armeDeJet.range),
        qualities: [...w.qualities, ...armeDeJet.qualities.map(qualityInstance)], ...(armeDeJet.revient ? { revientEnMain: true as const } : {}),
      }] : []),
      ...(projection ? [{
        ...commun, uid: `${w.uid}-${id}-tir`, label: `${w.label} (${def.key})`, hands: w.hands, hand: w.hand, damage: { aucun: true as const }, resolveChar: projection.jet, porteeDuBonus: projection.porteeDuBonus,
        qualities: projection.qualities.map(qualityInstance), onHitEffects: structuredClone(projection.effects),
      }] : []),
    ];
  });
}

export const PREFIXE_DE_SET = 'lo';

/** Id d'un set d'armes neuf de `c` : libre parmi les ids de SES sets (`nextEntityId`). PUR. */
export function newLoadoutId(c: Combatant): string {
  return nextEntityId(PREFIXE_DE_SET, (c.loadouts ?? []).map((l) => l.id));
}

/** Le set sans arme de `c`, créé s'il n'en a pas. LDB 13 l.106 */
export function loadoutVide(c: Combatant): WeaponLoadout {
  const connu = c.loadouts?.find((l) => !l.main && !l.secondaire);
  if (connu) return connu;
  const neuf: WeaponLoadout = { id: newLoadoutId(c) };
  c.loadouts = [...(c.loadouts ?? []), neuf];
  return neuf;
}

/** Crée un loadout vide, le rend actif, et renvoie son id. */
export function loadoutCreate(c: Combatant): string {
  const id = newLoadoutId(c);
  c.loadouts = [...(c.loadouts ?? []), { id }];
  c.activeLoadoutId = id;
  return id;
}

/** Supprime un loadout ; si c'était l'actif, bascule sur le 1ᵉʳ restant (ou undefined). */
export function loadoutDelete(c: Combatant, id: string): void {
  c.loadouts = (c.loadouts ?? []).filter((l) => l.id !== id);
  if (c.activeLoadoutId === id) c.activeLoadoutId = c.loadouts[0]?.id;
}

export function loadoutSetActive(c: Combatant, id: string): void {
  if (c.loadouts?.some((l) => l.id === id)) c.activeLoadoutId = id;
}

/** Assigne (ou retire si `uid` null) une arme à un slot. Une arme à 2 mains en `main` vide le slot `secondaire` ;
 *  une même arme ne peut occuper les DEUX mains (l'assigner à une main la retire de l'autre). L'objet mis
 *  en main sort de son contenant (`inside`), comme à l'équipement (`partyFlow.applyEquip`) : un objet
 *  rangé n'est pas en main (`recomputeLoadout`, `slotDead`). */
export function loadoutSetSlot(c: Combatant, id: string, slot: Main, uid: string | null, cat: Catalogue = catalogueDuProcessus()): void {
  const lo = c.loadouts?.find((l) => l.id === id);
  if (!lo) return;
  lo[slot] = uid ?? undefined;
  if (uid) {
    const it = (c.items ?? []).find((i) => i.uid === uid);
    if (it) it.inside = undefined;
    const other = slot === 'main' ? 'secondaire' : 'main';
    if (lo[other] === uid) lo[other] = undefined; // une arme ne peut pas être tenue des deux mains à la fois
    if (slot === 'main' && setADeuxMains(c, lo, cat)) lo.secondaire = undefined; // 2 mains → pas de secondaire
  }
}
