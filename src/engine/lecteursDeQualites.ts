/** Ce qu'un objet tient d'une famille de Qualités, lu à chaque objet d'une scène : module sans import du moteur, que ses lecteurs composent à
 *  leur chargement. */
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { collectionDuCatalogue, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { QualityCarrier } from './qualities/dispatch';

type QualiteDuCatalogue = EntreeDuDataset<'qualities'>;

/** Lit si un objet a, en propre ou de famille, une Qualité que `retient` garde, ou qui en confère une (`confere`).
 *  ADE II 21 l.171, l.210, l.214 */
export function lecteurDeQualites(retient: (q: QualiteDuCatalogue) => boolean): (it: QualityCarrier, cat: Catalogue) => boolean {
  const retenues = memoParIdentite((cat: Catalogue): { ids: ReadonlySet<string>; groupes: ReadonlySet<string> } => {
    const qualites = collectionDuCatalogue('qualities', cat);
    const directes = new Set(qualites.filter(retient).map((q) => q.id));
    const conferees = (q: QualiteDuCatalogue) => [...(q.confere ?? []), ...(q.selonLObjet ?? []).flatMap((c) => c.confere ?? [])];
    const ids = new Set([...directes, ...qualites.filter((q) => conferees(q).some((x) => directes.has(x.id))).map((q) => q.id)]);
    return { ids, groupes: new Set(collectionDuCatalogue('weaponGroups', cat).filter((g) => g.qualities?.some((q) => ids.has(q.id))).map((g) => g.id)) };
  });
  return (it, cat) => {
    const { ids, groupes } = retenues(cat);
    if (it.qualities?.some((q) => ids.has(q.id))) return true;
    const groupe = groupes.size ? groupeDeLArme(it, cat) : undefined;
    return !!groupe && groupes.has(groupe);
  };
}

/** Lit si un objet a une Qualité dont `retient` garde une op passive, ses clauses comprises. ADE II 21 l.214 */
export const lecteurDePassifsDeQualite = (retient: (op: OpPassive) => boolean): ReturnType<typeof lecteurDeQualites> =>
  lecteurDeQualites((q) => [...(q.passive ?? []), ...(q.selonLObjet ?? []).flatMap((c) => c.passive ?? [])].some(retient));
