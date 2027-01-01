import type { Combatant, ItemInstance } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDuCoeurDe, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { coucheDArmureSchema } from '../../data/schemas/grammaire/valeurs/armure';
import type { CoucheDArmure } from '../../data/schemas/grammaire/valeurs/armure';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import { peutSeSangler, qualiteACapacite } from '../qualities/dispatch';
import type { QualityCarrier } from '../qualities/dispatch';
import { itemCapability } from '../capabilities';
import { isHeld } from '../weaponLoad';
import type { GabaritDObjet } from './gabarit';
import { ficheDObjetPorte } from './naissance';
import { estUnGanteletVerrouille } from './retenue';
import { refusDOter } from './mecanisme';

/** Les couches d'armure, la table de la fiche dans cet ordre. LDB 63 l.58, l.72 */
export const COUCHES_D_ARMURE = coucheDArmureSchema.options;

/** Le type de l'armure `it` tel qu'il règle son port : sous les règles en vigueur, sous le seul cœur pour une armure
 *  d'une pièce. LDB 63 l.95 ; ADE3 25 l.52-64 */
function typeDePort(it: PieceAPorter, cat: Catalogue) {
  return (entreeDe('trappings', it.trappingId, cat)?.remplace ? entreeDuCoeurDe : entreeDe)('weaponGroups', it.subType, cat);
}

type PieceAPorter = QualityCarrier & Pick<GabaritDObjet, 'trappingId'>;

/** LDB 63 l.58, l.72 ; CRB 087 l.26, l.83 ; ADE3 25 l.56-64 */
export function armourLayer(it: PieceAPorter, cat: Catalogue = catalogueDuProcessus()): CoucheDArmure {
  return typeDePort(it, cat)?.rangDePort ?? (qualiteACapacite(it, 'layerable', cat) ? 'flexible' : 'rigide');
}

/** L'armure `dessus` se porte-t-elle sur `dessous`, d'une couche inférieure ? LDB 63 l.58, l.72 ; ADE3 25 l.26, l.52-64 */
export function seSuperpose(dessus: PieceAPorter, dessous: PieceAPorter, cat: Catalogue): boolean {
  const couche = armourLayer(dessous, cat);
  if (COUCHES_D_ARMURE.indexOf(armourLayer(dessus, cat)) <= COUCHES_D_ARMURE.indexOf(couche)) return false;
  const admises = typeDePort(dessus, cat)?.dessousAdmis;
  return !admises || admises.includes(couche) || qualiteACapacite(dessus, 'pardessus', cat) !== undefined;
}

/** Les types d'armure que l'armure `it` représente : ceux qu'elle remplace (armure d'une pièce), sinon le sien. */
export function typesDArmure(it: GabaritDObjet, cat: Catalogue): readonly string[] {
  return (it.trappingId && entreeDe('trappings', it.trappingId, cat)?.remplace) || (it.subType ? [it.subType] : []);
}

/** L'armure d'une pièce `a` remplace-t-elle tous les types de l'armure `b` ? LDB 63 l.95 ; CRB 087 l.89 */
export function remplaceLArmure(a: GabaritDObjet, b: GabaritDObjet, cat: Catalogue): boolean {
  const remplace: readonly string[] | undefined = a.trappingId ? entreeDe('trappings', a.trappingId, cat)?.remplace : undefined;
  const types = typesDArmure(b, cat);
  return !!remplace && types.length > 0 && types.every((t) => remplace.includes(t));
}

/** Cape/manteau (« Vêtements et Accessoires », sans stats) : PORTABLE dans l'emplacement Cape de la
 *  fiche — purement cosmétique, une seule à la fois. Détecté par la capacité
 *  par-OBJET `weatherProtection` (catalogue, ≠ nom — un objet `misc` qui protège des intempéries =
 *  un vêtement de dos). */
export function isCapeItem(it: GabaritDObjet): boolean {
  return it.kind === 'misc' && itemCapability(it, 'weatherProtection');
}

/** Le port sanglé se choisit sur la fiche. CRB 087 l.38 ; AA 55 l.13 */
export function isWearable(it: GabaritDObjet, cat: Catalogue = catalogueDuProcessus()): boolean {
  return sePorteAReception(it) || peutSeSangler(it, cat);
}

/** L'objet se met en usage sur la fiche : il se porte (`isWearable`), ou il sert à son porteur tant qu'il l'emploie, par ses
 *  passifs, ses effets déclenchés, ou le bonus d'une Qualité laissé à son choix. ADE II 21 l.492-503 ; VDM 77 l.26 */
export function seMetEnUsage(it: GabaritDObjet, resolveTrapping: TrappingResolver, cat: Catalogue = catalogueDuProcessus()): boolean {
  return isWearable(it, cat) || (it.kind === 'misc' && (!!it.passive?.length || it.qualities.some((q) => entreeDe('qualities', q.id, cat)?.passive?.some((o) => o.op === 'testMod' && o.usage === 'auChoix')) || !!ficheDObjetPorte(it, resolveTrapping)?.effects?.some((e) => !e.memeRange)));
}

/** L'objet `it` de `c` lui sert-il : ce qui se porte ne vaut que porté, le reste vaut possédé. DSLF 125 l.16 ; MDG 76 l.41 */
export function sertAuPorteur(c: Combatant, it: ItemInstance, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !isWearable(it, cat) || isHeld(c, it);
}

/** Les objets portés dès la remise. LDB 61 l.21 ; AA 55 l.13 */
export function sePorteAReception(it: GabaritDObjet): boolean {
  if (it.kind === 'armor' || estUnGanteletVerrouille(it)) return true;
  // misc porté sur le corps : Vêtements et Accessoires (LDB 61 l.21), prothèses (LDB 73), sac au dos ou en bandoulière (LDB 64 l.25, l.35) ; le reste se transporte.
  if (it.container?.porte) return true;
  return it.kind === 'misc' && (it.subType === 'vetements-et-accessoires' || it.subType === 'protheses');
}

/** Manque-t-il à l'armure `it`, à l'une de ses Localisations, une armure portée de `items` de la couche qu'elle exige
 *  dessous (`dessousRequis`) ? ADE3 25 l.46 */
export function manqueDeDoublure(items: readonly ItemInstance[], it: ItemInstance, cat: Catalogue): boolean {
  const couche = qualiteACapacite(it, 'dessousRequis', cat)?.qualite.caps?.dessousRequis;
  return !!couche && (it.locs ?? []).some((l) =>
    !items.some((d) => d.equipped && d.kind === 'armor' && !!d.locs?.includes(l) && armourLayer(d, cat) === couche));
}

/** Les armures portées de `apres` qui n'ont plus la couche qu'elles exigent dessous (`manqueDeDoublure`) et l'avaient dans
 *  `avant` : la doublure qui sort du port les emporte. PUR. ADE3 25 l.46 */
export function armuresSansLeurDoublure(avant: readonly ItemInstance[], apres: readonly ItemInstance[], cat: Catalogue): ItemInstance[] {
  return apres.filter((i) => i.equipped && !refusDOter(i, cat) && manqueDeDoublure(apres, i, cat)
    && avant.some((x) => x.uid === i.uid && x.equipped && !manqueDeDoublure(avant, x, cat)));
}
