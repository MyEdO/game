/**
 * Remèdes du commerce : le groupe de Symptômes d'un remède fixe son prix et la Difficulté du Test qui le fait agir. Les
 * groupes vivent une fois, dans la règle `remedes-du-commerce` (`regles.json › groupesDeSymptomes`) ; chaque symptôme
 * nomme le sien (`symptoms.json › groupeDeRemede`). CRB 039 l.205-215 ; CRB 097 l.15-17, l.37
 */
import { collectionDuCatalogue, entreeDe, entreeOfferteDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { TrappingData } from '../data/schemas/trappings.types';

/** Un groupe de Symptômes de la règle des remèdes du commerce : son prix et sa Difficulté. */
export type GroupeDeRemedes = NonNullable<EntreeDuDataset<'regles'>['groupesDeSymptomes']>[number];

/** Les groupes de Symptômes des remèdes du commerce sous `cat`, dans l'ordre de la règle ; `undefined` quand la règle
 *  n'est pas offerte au cœur de la partie (`entreeOfferteDe`). CRB 039 l.211-215 */
export const groupesDeRemedes = (cat: Catalogue): readonly GroupeDeRemedes[] | undefined =>
  entreeOfferteDe('regles', 'remedes-du-commerce', cat)?.groupesDeSymptomes;

/** Le groupe de remèdes du symptôme `symptomId` sous `cat` (`groupeDeRemede`, résolu au chargement), `undefined` s'il
 *  n'en nomme aucun ou que la règle n'est pas offerte. CRB 039 l.211-215 */
export function groupeDeRemedeDe(symptomId: string, cat: Catalogue): GroupeDeRemedes | undefined {
  const id = entreeDe('symptoms', symptomId, cat)?.groupeDeRemede?.id;
  return id === undefined ? undefined : groupesDeRemedes(cat)?.find((g) => g.id === id);
}

/** Le libellé du groupe `g` : les libellés de ses symptômes sous `cat` (`groupeDeRemede`), dans l'ordre de la donnée.
 *  CRB 039 l.211-215 */
export const libelleDuGroupeDeRemedes = (g: GroupeDeRemedes, cat: Catalogue): string =>
  collectionDuCatalogue('symptoms', cat).filter((s) => s.groupeDeRemede?.id === g.id).map((s) => s.label).join(', ');

/** Ce que la spécialisation `spec` d'un objet de la fiche `t` lui fixe : pour un remède (`specsSource: 'remedes'`), le
 *  groupe du symptôme qu'il soigne ; `undefined` pour tout autre objet. CRB 097 l.15-17 */
export function sujetDeLObjet(t: Pick<TrappingData, 'specsSource'> | undefined, spec: string | undefined, cat: Catalogue): GroupeDeRemedes | undefined {
  return t?.specsSource === 'remedes' && spec ? groupeDeRemedeDe(spec, cat) : undefined;
}
