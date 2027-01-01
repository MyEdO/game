/**
 * Armes INVOQUÉES temporaires (op `grantWeapon` — Arme aethyrique LDB 47, Faux de Shyish / Épée
 * ardente de Rhuin LDB 48). Une arme invoquée est un `ItemInstance` ORDINAIRE marqué `conjured`,
 * posé en inventaire et injecté en tête de `c.weapons` par `recomputeLoadout` (via le même `toWeapon`
 * que les armes tenues — aucune arme synthétique). Elle est retirée à l'expiration du Sort. Le SYSTÈME
 * réutilise donc entièrement la base d'armes (`itemFromTrapping`) et le loadout : seuls les Dégâts
 * (= BFM…) et l'Atout Magique sont surchargés par le Sort.
 */
import { type ActiveEffect, Combatant, ItemInstance, type EffectSource } from './types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import type { WeaponSpec } from './items/arme';
import { recomputeLoadout, effetChangeLesArmes, ensureDefaultLoadout } from './items/armesDuPorteur';
import { gabaritDObjet } from './items/gabarit';
import { newLoadoutId } from './items/lots';
import { poserLInventaire } from './items/pose';
import { isUnarmed, isShieldItem } from './items/arme';
import { champsDeLaMatiere } from './items/usure';
import { weaponPassiveOps } from './qualities/dispatch';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { trappingsInstanciables } from '../data/schemas/catalogue/trappingsInstanciables';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { garanti } from '../lib/garanti';

type ConjuredSet = NonNullable<NonNullable<Combatant['activeEffects']>[number]['conjuredSet']>;

type OpDArme = Extract<GameOp, { op: 'grantWeapon' }>;
/** L'op qui prend le profil entier de la forme choisie. CRB 070 l.415 */
export type OpDArmeAuProfil = Extract<OpDArme, { profilDeLaForme: true }>;

/** L'arme de l'op `grantWeapon`, Dégâts `flat` et Portée `range` (mètres) déjà résolus : son registre (`type`) est
 *  celui de son Groupe. #2967 ; LRCC 23 l.69 */
export function specDArmeInvoquee(
  resolveTrapping: TrappingResolver,
  op: Exclude<OpDArme, OpDArmeAuProfil>,
  flat: number,
  range: number | undefined,
  source: EffectSource | undefined,
  form: string | null,
  uid: string,
  cat: Catalogue = catalogueDuProcessus(),
): WeaponSpec & { conjured: true } {
  const modele = form ? resolveTrapping(form) : op.objet ? resolveTrapping(op.objet.id) : undefined;
  const subType = form ? modele?.subType?.id : op.subType?.id;
  const groupe = subType ? entreeDe('weaponGroups', subType, cat) : undefined;
  return {
    label: form ? `${op.label} (${modele?.label ?? form})` : op.label,
    type: groupe?.kind === 'weapon' && groupe.combat === 'distance' ? 'distance' : 'melee',
    damage: { plusBF: !!op.plusBF, flat },
    subType,
    ...(range === undefined ? {} : { range }),
    reach: form ? modele?.reach : ('reach' in op ? (op.reach ?? null) : null),
    hands: form ? (modele?.hands ?? 1) : (op.hands ?? 1),
    qualities: (op.qualities ?? []).map((id) => ({ id })),
    ...('passifDArme' in op && op.passifDArme ? { passifDArme: op.passifDArme } : {}),
    conjured: true,
    uid,
    ...(op.teinte ? { teinte: op.teinte.id } : {}),
    shape: modele?.shape,
    source,
  };
}

/** L'objet que pose l'op : l'arme `forme` telle que sa fiche la décrit, avec les Qualités de l'op. CRB 070 l.415 */
export function armeAuProfilDeLaForme(
  op: OpDArmeAuProfil, forme: string, uid: string, source: EffectSource | undefined, resolveTrapping: TrappingResolver | undefined, cat: Catalogue,
): ItemInstance {
  const gabarit = garanti(gabaritDObjet(forme, resolveTrapping, undefined, cat), forme, 'arme invoquée au profil de sa forme');
  return {
    ...gabarit, uid, label: `${op.label} (${gabarit.label})`, conjured: true, enc: 0, equipped: false, source,
    qualities: [...(gabarit.qualities ?? []), ...(op.qualities ?? []).map((id) => ({ id }))],
    ...(op.teinte ? { teinte: op.teinte.id } : {}),
  };
}

/** Pose l'objet invoqué dans un SET d'armes DÉDIÉ (« Arme invoquée ») et l'active — l'arme devient
 *  l'arme du set actif, convertie par `recomputeLoadout` comme toute arme tenue (zéro injection
 *  parallèle). Garantit d'abord les sets réels (Set I/II) pour une restauration propre. Mute `c`. */
export function equipConjuredWeapon(
  c: Combatant, item: ItemInstance, cat: Catalogue = catalogueDuProcessus(),
): ConjuredSet {
  ensureDefaultLoadout(c, cat); // sets réels, composés AVANT l'arrivée de l'objet invoqué → restoreLoadoutId pointe un vrai set
  poserLInventaire(c, [...(c.items ?? []), item]);
  const restoreLoadoutId = c.activeLoadoutId;
  const loadoutId = newLoadoutId(c);
  c.loadouts = [...(c.loadouts ?? []), { id: loadoutId, main: item.uid }];
  c.activeLoadoutId = loadoutId;
  recomputeLoadout(c, cat);
  return { itemUid: item.uid, loadoutId, ...(restoreLoadoutId ? { restoreLoadoutId } : {}) };
}

/** À l'expiration d'effets accordant des armes : (a) arme INVOQUÉE → retire l'objet ET son set et
 *  réactive le set d'origine ; (b) arme NATURELLE accordée (op grantNaturalWeapon) → simple recompute
 *  (l'effet porteur a déjà été retiré). Recompose le loadout si besoin. Pur ; mute `c`. */
export function dropExpiredGrantedWeapons(
  c: Combatant,
  expired: Pick<ActiveEffect, 'conjuredSet' | 'enchantRef' | 'naturalWeapon' | 'passive' | 'grantedTalent'>[],
  cat: Catalogue = catalogueDuProcessus(),
): void {
  const sets = expired.map((e) => e.conjuredSet).filter((s): s is ConjuredSet => !!s);
  for (const s of sets) {
    poserLInventaire(c, (c.items ?? []).filter((it) => it.uid !== s.itemUid));
    c.loadouts = (c.loadouts ?? []).filter((lo) => lo.id !== s.loadoutId);
    if (c.activeLoadoutId === s.loadoutId) c.activeLoadoutId = s.restoreLoadoutId ?? c.loadouts?.[0]?.id;
  }
  // Enchantements TEMPORISÉS (op augmentWeapon) : retirer l'enchant expiré de SON objet (l'objet reste).
  let enchantCleared = false;
  for (const e of expired) {
    if (!e.enchantRef) continue;
    const it = (c.items ?? []).find((i) => i.uid === e.enchantRef!.itemUid);
    if (it?.enchants?.length) {
      const origine = it.enchants.find((x) => x.id === e.enchantRef!.enchantId)?.origine;
      if (origine) Object.assign(it, champsDeLaMatiere(origine));
      it.enchants = it.enchants.filter((x) => x.id !== e.enchantRef!.enchantId);
      if (!it.enchants.length) delete it.enchants;
      enchantCleared = true;
    }
  }
  if (sets.length || enchantCleared || expired.some((e) => effetChangeLesArmes(e, cat))) recomputeLoadout(c, cat);
}

/** FORME d'arme invoquée à forme libre (Arme aethyrique : « n'importe quelle forme, n'importe quelle
 *  Compétence de Corps à corps que vous possédez », LDB 47). `weapon` = arme RÉELLE de la base dont on
 *  clone le profil (Groupe/allonge/mains) ; `group` = sa Spécialisation de Corps à corps. */
export interface ConjureForm {
  weapon: string; // `id` d'une arme réelle (trapping) — son profil est cloné (label résolu à l'affichage)
  group: string; // `id` du Groupe / Spé de Corps à corps appliquée par combatValue
}

/** LDB 47 ; #2240 */
function isConjurableWeapon(
  it: Pick<ItemInstance, 'qualities' | 'unarmed' | 'improvised' | 'shield'>, cat: Catalogue,
): boolean {
  if (isUnarmed(it) || it.improvised === true || isShieldItem(it)) return false;
  if (weaponPassiveOps(it, cat).some((op) => op.op === 'weaponDamageMod' && op.sansMinimumDeBlessure)) return false;
  return true;
}

/** Formes proposées au lanceur : « n'importe quelle Compétence de Corps à corps que vous POSSÉDEZ »
 *  (LDB 47) → TOUTES les armes réelles des Spécialisations de Corps à corps connues (le lanceur
 *  CHOISIT son arme), les Spé les mieux entraînées d'abord. Aucune Spé → l'arme de base par défaut.
 *  Sous `formesDe`, les armes de mêlée de cette page, sans égard aux Compétences. CRB 070 l.415 */
export function conjureFormOptions(caster: Pick<Combatant, 'skills'>, cat: Catalogue = catalogueDuProcessus(), formesDe?: OpDArmeAuProfil['formesDe']): ConjureForm[] {
  const groupAdv = new Map<string, number>(); // id de Groupe → meilleures avances connues
  // « Compétence de Corps à corps » = compétence dont les SPÉ sont les Groupes d'armes de mêlée : c'est
  // la déclaration `specsSource` de son entrée de `skills.json` — et c'est exactement la garantie dont la
  // suite a besoin (`s.spec` EST alors un id de Groupe, comparable au Groupe de l'arme, `groupeDeLArme`).
  for (const s of caster.skills ?? []) {
    if (entreeDe('skills', s.id, cat)?.specsSource === 'weaponGroupsMelee' && s.spec) {
      groupAdv.set(s.spec, Math.max(groupAdv.get(s.spec) ?? 0, s.advances ?? 0));
    }
  }
  if (!groupAdv.size) groupAdv.set('base', 0); // mage sans Spé → armes de base
  const out: { weapon: string; group: string; adv: number }[] = [];
  for (const t of trappingsInstanciables(cat)) {
    if (formesDe && (t.source.book !== formesDe.book || t.source.page !== formesDe.page)) continue;
    const it = gabaritDObjet(t.id, undefined, undefined, cat);
    const groupe = it?.kind === 'melee' ? groupeDeLArme(it, cat) : undefined;
    if (!it || !groupe || !(formesDe ? !isUnarmed(it) && !it.improvised : isConjurableWeapon(it, cat))) continue;
    const adv = groupAdv.get(groupe) ?? (formesDe ? -1 : undefined);
    if (adv === undefined) continue;
    out.push({ weapon: t.id, group: groupe, adv });
  }
  out.sort((a, b) => b.adv - a.adv); // meilleure Spé d'abord (l'ordre des armes dans la base sinon)
  const forms = out.map(({ weapon, group }) => ({ weapon, group }));
  return forms.length ? forms : [{ weapon: 'arme-simple', group: 'base' }];
}
