/**
 * Le BRASSAGE d'une potion (`trappings.json › fabrication.brassage`, `regles.json › brassage`) : ses voies, ses Activités et
 * ses ingrédients. VDM 75 l.234-284
 */
import type { ActivityDef } from './equipageDEtape';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { trappingsEnVente } from '../data/schemas/catalogue/objets';
import type { BrassageDePotion, VoieDeBrassage } from '../data/schemas/grammaire/fabrication';
import type { OuvrageFixe } from '../data/schemas/grammaire/ouvrage';
import type { Id, RefDesignee } from '../data/schemas/grammaire/ref';
import type { TrappingData } from '../data/schemas/trappings.types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { objetsAuMonde } from './capabilities';
import { MINUTES_PER_DAY } from './clock';
import { enEtatDeServir } from './items/etat';
import { sertLeMetier } from './items/gabarit';
import { toBrass } from './money';
import { ouvrageFixeDe } from './ouvrages';
import { possesses } from './skills';
import type { Combatant, ItemInstance } from './types';

/** La cuvée qu'un Test de brassage vient de trancher : la potion, ce qu'en gardent ses doses, celles que ses Talents y ajoutent, si
 *  sa voie se passe de laboratoire, et le Talent qui ne la fait durer qu'un interlude. VDM 75 l.280-282 ; CRB 021 l.149, l.482 */
export interface Cuvee { potion: Id<'trapping'>; preparee: NonNullable<ItemInstance['preparee']>; dosesEnPlus?: number; sansAtelier?: true; concoction?: string }

/** `def` brasse-t-elle une potion ? VDM 13 l.30 */
export const brasse = ({ ouvrage }: Pick<ActivityDef, 'ouvrage'>): boolean => ouvrage?.cote === 'brassage';

/** Les règles du brassage. VDM 75 l.234-284 */
export const regleDuBrassage = (cat: Catalogue): BrassageDePotion =>
  garanti(entreeDe('regles', 'brassage-de-potion', cat)?.brassage, 'brassage-de-potion', 'règles du brassage');

/** La voie de brassage `id`. VDM 75 l.238-245 */
export const voieDeBrassage = (id: string, cat: Catalogue): VoieDeBrassage =>
  garanti(regleDuBrassage(cat).voies.find((v) => v.id === id), id, 'voie de brassage');

/** Ce que demande la potion `id` à qui la brasse ; `undefined` d'un autre objet. VDM 75 l.234-284 */
export const brassageDe = (id: string | undefined, cat: Catalogue): NonNullable<TrappingData['fabrication']>['brassage'] =>
  entreeDe('trappings', id, cat)?.fabrication?.brassage;

/** Les potions qui se brassent. VDM 75 l.288 */
export const potionsABrasser = (cat: Catalogue): TrappingData[] => trappingsEnVente(cat).filter((x) => x.fabrication?.brassage);

/** Les Activités que prend le brassage de la potion `id`. VDM 75 l.280 */
export function activitesDuBrassage(id: string, cat: Catalogue): number {
  const { jours, auPlus } = regleDuBrassage(cat).activites;
  return Math.min(auPlus, Math.ceil((brassageDe(id, cat)?.jours ?? 0) / jours));
}

/** Le prix des ingrédients d'une cuvée de la potion `id` par la voie `voie`, en sous de cuivre. VDM 75 l.253 */
export const prixDesIngredients = (id: string, voie: Pick<VoieDeBrassage, 'facteurDesIngredients'>, cat: Catalogue): number =>
  toBrass(garanti(brassageDe(id, cat), id, 'potion à brasser').ingredients) * voie.facteurDesIngredients;

/** L'objet `it` est-il de ces ingrédients qu'une cuvée consomme ? VDM 75 l.255 */
const estIngredient = (it: Pick<ItemInstance, 'trappingId'>, cat: Catalogue): boolean =>
  it.trappingId !== undefined && it.trappingId === entreeDe('regles', 'brassage-de-potion', cat)?.brassage?.ingredients.id;

/** Date à la minute `le` les ingrédients de potion `it` ; un autre objet reste tel quel. Mute `it`. VDM 75 l.259 */
export function daterLesIngredients(it: ItemInstance, le: number | undefined, cat: Catalogue): void {
  if (estIngredient(it, cat)) it.preparee = { le: garanti(le, it.uid, 'heure de jeu') };
}

/** Les ingrédients de la potion `potion` que `h` porte et que la voie `voie` admet à la minute `maintenant` : ni gâtés, ni récoltés sans
 *  la Compétence qu'elle demande. VDM 75 l.40, l.259 */
export function ingredientsUtilisables(h: Combatant, potion: string, voie: VoieDeBrassage, maintenant: number, cat: Catalogue): ItemInstance[] {
  const recolte = !voie.recoltePar || possesses(h, voie.recoltePar, cat);
  return objetsAuMonde(h).filter((it) => !it.destroyed && estIngredient(it, cat) && it.spec === potion && (recolte || !it.sauvage)
    && (!it.preparee || maintenant - it.preparee.le < voie.joursDesIngredients * MINUTES_PER_DAY));
}

/** L'objet de `h` qu'emploie la voie `voie`, et que ses catastrophes visent : son laboratoire en état de servir, ou, sans laboratoire, ce qu'elle
 *  perd au feu ; `undefined` : il travaille chez autrui. VDM 75 l.282 */
export const materielDuBrassage = (h: Combatant, voie: Pick<VoieDeBrassage, 'atelier' | 'perduAuFeu'>, cat: Catalogue): ItemInstance | undefined =>
  (voie.atelier ? atelierDuHeros(h, voie.atelier, cat) : objetsAuMonde(h).find((it) => enEtatDeServir(it, cat) && it.trappingId === voie.perduAuFeu?.id));

/** L'atelier du Métier `metier` que `h` a en propre, en état de servir. VDM 75 l.247 */
export const atelierDuHeros = (h: Combatant, metier: RefDesignee, cat: Catalogue): ItemInstance | undefined =>
  objetsAuMonde(h).find((it) => enEtatDeServir(it, cat) && sertLeMetier({ id: it.trappingId, spec: it.spec }, 'atelier', metier, cat));

/** D'où viennent les ingrédients d'un brassage. VDM 75 l.253-255 */
const ORIGINES_DES_INGREDIENTS = ['siens', 'achetes'] as const;
/** Une origine des ingrédients (`ORIGINES_DES_INGREDIENTS`). VDM 75 l.253-255 */
export type OrigineDesIngredients = (typeof ORIGINES_DES_INGREDIENTS)[number];

/** L'origine des ingrédients que nomme le choix `id` d'un brassage. VDM 75 l.253-255 */
export const origineDesIngredients = (id: string): OrigineDesIngredients =>
  garanti(ORIGINES_DES_INGREDIENTS.find((o) => o === id), id, 'origine des ingrédients');

/** Les choix d'un brassage, en groupes d'options : la voie, et d'où viennent les ingrédients. VDM 75 l.238-255 */
const choixDuBrassage = (cat: Catalogue): OuvrageFixe => ({
  cote: 'fixe',
  options: [
    { id: 'voie', label: t('ouvrage.brassage.voie'), valeurs: regleDuBrassage(cat).voies.map(({ id, label }) => ({ id, label })) },
    { id: 'ingredients', label: t('ouvrage.brassage.ingredients'), valeurs: ORIGINES_DES_INGREDIENTS.map((id) => ({ id, label: t(`ouvrage.brassage.${id}`) })) },
  ],
});

/** Le travail dont `def` offre les options : à DR fixe, ou un brassage ; `undefined` sans option. LSS 42 l.17-40 ; VDM 75 l.238-255 */
export const travailAOptions = (def: Pick<ActivityDef, 'ouvrage'>, cat: Catalogue): OuvrageFixe | undefined => ouvrageFixeDe(def) ?? (brasse(def) ? choixDuBrassage(cat) : undefined);
