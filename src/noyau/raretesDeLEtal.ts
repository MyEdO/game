import type { Catalogue } from '../data/schemas/_catalogue.generated';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { MerchantArchetypeDef } from '../data/schemas/merchants.types';
import { clesDeLObjet } from '../engine/articles';
import { parseRefKey } from '../engine/careerSlots';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { IdDArticle } from './designations';
import type { MerchantState } from './etalDuMarchand';
import type { TirerAuLot } from './etalLotFlow';
import type { SceneEntity } from './monde/scene';

/** Le rayon et les exclusions de l'étal de l'entité `ent`, d'archétype `arch` : ses raretés ne s'y vendent qu'à leur tirage. */
export const rayonDeLEtal = (ent: SceneEntity | undefined, arch: MerchantArchetypeDef) => ({
  rayon: ent?.merchant?.rayon ?? arch.rayon,
  exclus: [...(ent?.merchant?.exclus ?? arch.exclus ?? []), ...(arch.raretes ?? []).flatMap((r) => r.parmi)],
});

/** L'article `id` est-il une des raretés que tire l'étal `m`. MyEdO/game#5215 */
export const estUneRarete = (m: Pick<MerchantState, 'archetype'>, id: IdDArticle, cat: Catalogue): boolean =>
  !!entreeDe('merchants', m.archetype, cat)?.raretes?.some((r) => r.parmi.some((x) => x === parseRefKey(id).id));

/** Les raretés qu'expose un réassort de l'archétype `arch`, `enPlus` de plus à chaque tirage : des objets distincts, chacun à une seule de ses
 *  spécialisations. MyEdO/game#5215 */
export function raretesTirees({ raretes = [] }: MerchantArchetypeDef, enPlus: number, tirer: TirerAuLot, cat: Catalogue): IdDArticle[] {
  return raretes.flatMap(({ count, parmi }, n) => {
    const un = <T,>(liste: readonly T[], de: string): number => (liste.length === 1 ? 0 : tirer({ id: `rarete-${n}-${de}`, label: t('mf.de.rarete'), spec: { n: 1, sides: liste.length }, auMJ: true }) - 1);
    const restantes = [...parmi];
    return Array.from({ length: Math.min(count + enPlus, parmi.length) }, (_, rang) => {
      const [id] = restantes.splice(un(restantes, `${rang}`), 1);
      const cles = clesDeLObjet(garanti(entreeDe('trappings', id, cat), id, 'rareté du rayon'), cat);
      return cles[un(cles, `${rang}-sorte`)];
    });
  });
}
