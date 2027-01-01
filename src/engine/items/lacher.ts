import type { Combatant, ItemInstance, Weapon, ShipPoste } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { objetSourceDeLArme, traitSourceDeLArme, modifierEtatDArmeDuTrait } from '../weaponLoad';
import type { FabriqueDId } from '../fabriqueDId';
import { removeGrantedTrait, sameInstance } from '../grantedTraits';
import { removeActiveEffects } from '../conditions';
import { isFromSpell } from '../dispel';
import { faitDObjet } from '../faits';
import type { Applique, FaitDObjet } from '../faits';
import { objetTenu, itemFromTrappingById } from './gabarit';
import { estUneVraieArme, recomputeLoadout, mainsNuesSiDesarme } from './armesDuPorteur';
import type { TraitInstance } from '../statEntry';
import { activeLoadout, deuxMainsUtilisables } from './lots';
import { poserLInventaire } from './pose';
import { mannedPosteWeapon } from './postes';
import { contexteDeNaissanceDObjet, trappingDuCatalogue } from './naissance';
import { apparencesObjetsDe, choisirApparenceDObjet } from './apparence';

/** `c` lâche la vraie arme tenue `w` (`estUneVraieArme`) : l'objet qui en tombe passe à `onLacher` (dépôt au sol), sans
 *  lui l'arme reste à son porteur, mains nues. Rend le fait du lâcher ; ce que dit la chute de l'objet
 *  (`laisserTomber`) va dans `recueil`. LDB 62 l.278 ; LDB 18 l.107 ; ZI 44 l.55 */
export function lacherLaTenue(
  c: Combatant, w: Weapon, idNeuf: FabriqueDId, onLacher: ((c: Combatant, it: ItemInstance) => void) | undefined, recueil: Applique, cat: Catalogue = catalogueDuProcessus(),
): FaitDObjet {
  const fait = faitDObjet(c, objetTenu(w), 'lachee');
  if (!onLacher) lacherLArme(c, w, cat);
  else {
    const tombe = laisserTomber(c, w, idNeuf, recueil, cat);
    if (tombe) onLacher(c, tombe);
  }
  return fait;
}

/** RE-DÉRIVE l'arme TENUE depuis son OBJET SOURCE (`objetSourceDeLArme`) après une mutation de cet objet —
 *  chemin UNIQUE : objet détruit → `lacherLArme` ; objet de l'inventaire → `recomputeLoadout` ; pièce du
 *  poste servi → `mannedPosteWeapon` remplace la SEULE arme de la pièce, jamais un recalcul qui écraserait
 *  les armes d'un statbloc. Arme sans objet : lâchée si elle demande deux mains à qui ne les a plus
 *  (`deuxMainsUtilisables`), sinon rien à re-dériver. LDB 18 l.261 */
export function rederiverLArmeTenue(c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): void {
  const it = objetSourceDeLArme(c, weapon);
  if (!it) {
    if (estUneVraieArme(weapon) && weapon.hands === 2 && !deuxMainsUtilisables(c, cat)) lacherLArme(c, weapon, cat);
    return;
  }
  if (it.destroyed) { lacherLArme(c, weapon, cat); return; }
  if ((c.items ?? []).includes(it)) { recomputeLoadout(c, cat); return; }
  const w = c.mannedPoste ? mannedPosteWeapon(c, c.mannedPoste, cat) : undefined;
  if (!w) { lacherLArme(c, weapon, cat); return; }
  c.weapons = c.weapons.map((x) => (x.uid === w.uid ? w : x));
}

/** `c`, qui vient de perdre une main ou un bras, garde ce qu'il peut encore tenir. LDB 18 l.115, l.261 */
export function rederiverSesArmes(c: Combatant, cat: Catalogue): void {
  if (c.items?.length) recomputeLoadout(c, cat);
  for (const w of (c.weapons ?? []).filter((x) => x.hands === 2)) rederiverLArmeTenue(c, w, cat);
}

/** L'objet `it` de `c`, et chaque objet qu'il contient. */
export const objetEtContenu = (c: Combatant, it: ItemInstance): ItemInstance[] => [it, ...(c.items ?? []).filter((i) => i.inside === it.uid)];

/** `it` quitte les mains et le corps de `c`, qui le garde. */
export function quitterLePort(c: Combatant, it: ItemInstance): void {
  it.equipped = false;
  for (const lo of c.loadouts ?? []) {
    if (lo.main === it.uid) lo.main = undefined;
    if (lo.secondaire === it.uid) lo.secondaire = undefined;
  }
}

/** L'arme tenue `weapon` de `c` est détruite, avec l'objet dont elle se projette. LDB 62 l.133 ; DPG 34 l.85 */
export function detruireLArmeTenue(c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): void {
  const it = objetSourceDeLArme(c, weapon);
  if (it) it.destroyed = true;
  lacherLArme(c, weapon, cat);
}

/** La coque `coque` perd le poste `poste` : ses servants, parmi `equipage`, ne servent plus rien ; un engin sans autre poste
 *  sort du combat. MDG 70 l.111 ; DPG 34 l.431 ; #1595 */
export function retirerLePoste(coque: Combatant, poste: ShipPoste, equipage: readonly Combatant[], cat: Catalogue = catalogueDuProcessus()): void {
  coque.postes = coque.postes?.filter((p) => p !== poste);
  for (const servant of equipage.filter((c) => c.mannedPoste?.item.uid === poste.item.uid)) {
    servant.mannedPoste = undefined;
    const piece = (servant.weapons ?? []).find((w) => w.uid === poste.item.uid);
    if (piece) lacherLArme(servant, piece, cat);
  }
  if (coque.inert && !coque.postes?.length) coque.dead = true;
}

/** `c` ne tient plus `weapon` ; tenue à deux mains, elle quitte le set actif avec sa case secondaire, comme elle y entre
 *  (`loadoutSetSlot`). LDB 60 l.50 ; LDB 14 l.34 ; LDB 62 l.278 ; AA 79 l.48-50 ; #2064 */
export function lacherLArme(c: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): void {
  if (weapon.natural) return;
  const it = objetSourceDeLArme(c, weapon);
  if (it && (c.items ?? []).includes(it)) {
    const actif = activeLoadout(c);
    if (weapon.hands === 2 && actif?.main === it.uid) actif.secondaire = undefined;
    for (const lo of c.loadouts ?? []) {
      if (lo.main === it.uid) lo.main = undefined;
      if (lo.secondaire === it.uid) lo.secondaire = undefined;
    }
    recomputeLoadout(c, cat);
    return;
  }
  const trait = !it ? traitSourceDeLArme(c, weapon) : undefined;
  if (trait) modifierEtatDArmeDuTrait(c, trait).lachee = true;
  c.weapons = c.weapons.filter((w) => w !== weapon && (weapon.uid == null || w.uid !== weapon.uid));
  mainsNuesSiDesarme(c, c.weapons, undefined, cat);
}

/** Le Trait dont `c` tient l'arme `weapon`, qui peut encore tomber : au profil du catalogue, jamais lâchée. LDB 85 l.31 */
function traitQuiTombe(c: Combatant, weapon: Weapon): TraitInstance | undefined {
  const trait = !weapon.natural && weapon.trappingId && !objetSourceDeLArme(c, weapon) ? traitSourceDeLArme(c, weapon) : undefined;
  return trait?.etatDArme?.lachee ? undefined : trait;
}

/** L'arme tenue `weapon`, lâchée par `c`, laisse-t-elle un objet à ramasser (`laisserTomber`) ? Ni une attaque naturelle, ni
 *  les mains nues, ni la pièce d'un poste. CRB 036 l.80 */
export function laisseUnObjet(c: Combatant, weapon: Weapon): boolean {
  if (!estUneVraieArme(weapon) || weapon.derivedFromItem != null) return false;
  const it = objetSourceDeLArme(c, weapon);
  return it ? (c.items ?? []).includes(it) : !!traitQuiTombe(c, weapon);
}

/**
 * Rend l'objet abandonné, marqué de qui le lâche (`ItemInstance.lachePar`) et de qui il vient (`ItemInstance.provenance`), avec son état de charge et son usure, à déposer au sol par l'appelant ; ce que le retrait de
 * l'effet qui accordait l'arme dit va dans `recueil`. Une arme conjurée ne tombe pas : son Sort prend fin (valeur maison, MyEdO/game#5459).
 * LRCC 23 l.69 ; LDB 60 l.50 ; LDB 62 l.278 ; CRB 036 l.80 ; LDB 14 l.140 ; LDB 85 l.31 ; #4330
 */
export function laisserTomber(c: Combatant, weapon: Weapon, idNeuf: FabriqueDId, recueil: Applique, cat: Catalogue = catalogueDuProcessus()): ItemInstance | undefined {
  if (weapon.natural) return undefined;
  const it = objetSourceDeLArme(c, weapon);
  if (it?.conjured) {
    const pose = c.activeEffects?.find((e) => e.conjuredSet?.itemUid === it.uid);
    removeActiveEffects(c, (e) => e === pose || (!!pose?.spell && isFromSpell(e, pose.spell.spellId, pose.spell.casterId)), recueil, cat);
    return undefined;
  }
  if (it && (c.items ?? []).includes(it)) {
    lacherLArme(c, weapon, cat);
    poserLInventaire(c, c.items!.filter((i) => i !== it));
    recomputeLoadout(c, cat);
    return { provenance: c.id, ...it, lachePar: c.id };
  }
  const trait = traitQuiTombe(c, weapon);
  const catalogue = trait
    ? itemFromTrappingById(weapon.trappingId!, idNeuf, undefined, contexteDeNaissanceDObjet(c, cat), cat)
    : undefined;
  if (!trait || !catalogue) {
    lacherLArme(c, weapon, cat);
    return undefined;
  }
  const apparence = apparencesObjetsDe(c.appearanceOverride, c.creatureId, cat)[weapon.trappingId!]?.id;
  if (apparence !== undefined) choisirApparenceDObjet(catalogue, apparence, trappingDuCatalogue(cat), cat);
  Object.assign(catalogue, trait.etatDArme);
  const efface = removeActiveEffects(c, (effet) => !!effet.grantedTrait && sameInstance(effet.grantedTrait, trait), recueil, cat);
  if (!efface.length) removeGrantedTrait(c, trait, cat);
  return { ...catalogue, provenance: c.id, lachePar: c.id };
}
