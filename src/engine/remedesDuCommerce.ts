/**
 * Remèdes : le groupe de Symptômes d'un remède, ou des ingrédients dont on le fait, fixe la Difficulté du Test qui l'emploie et son
 * prix. Les groupes vivent une fois, dans la règle `remedes-du-commerce` (`regles.json › groupesDeSymptomes`), chacun avec ses
 * Symptômes et ses objets. CRB 031 l.58-64 ; CRB 039 l.205-215 ; CRB 097 l.15-17, l.37
 */
import { entreeDe, entreeOfferteDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { TrappingData } from '../data/schemas/trappings.types';

/** Un groupe de Symptômes de la règle des remèdes : ses Symptômes et ses objets. */
export type GroupeDeRemedes = NonNullable<EntreeDuDataset<'regles'>['groupesDeSymptomes']>[number];

/** Un objet d'un groupe : la Difficulté du Test qui l'emploie, et son prix s'il se vend. */
export type ObjetDuGroupe = GroupeDeRemedes['objets'][number];

/** Les groupes de Symptômes des remèdes sous `cat`, dans l'ordre de la règle ; `undefined` quand la règle n'est pas offerte au
 *  cœur de la partie (`entreeOfferteDe`). CRB 039 l.211-215 */
export const groupesDeRemedes = (cat: Catalogue): readonly GroupeDeRemedes[] | undefined =>
  entreeOfferteDe('regles', 'remedes-du-commerce', cat)?.groupesDeSymptomes;

/** Le groupe de remèdes du symptôme `symptomId` sous `cat`, `undefined` si aucun ne le nomme ou que la règle n'est pas
 *  offerte. CRB 039 l.211-215 */
export const groupeDeRemedeDe = (symptomId: string, cat: Catalogue): GroupeDeRemedes | undefined =>
  groupesDeRemedes(cat)?.find((g) => g.symptomes.some((id) => id === symptomId));

/** Le libellé du groupe `g` : les libellés de ses symptômes sous `cat`, dans l'ordre de la donnée. CRB 039 l.211-215 */
export const libelleDuGroupeDeRemedes = (g: GroupeDeRemedes, cat: Catalogue): string =>
  g.symptomes.map((id) => entreeDe('symptoms', id, cat)!.label).join(', ');

/** Ce que la spécialisation `spec` d'un objet de la fiche `t` lui fixe : celui du groupe du symptôme qu'il soigne ; `undefined` pour
 *  tout autre objet. CRB 031 l.58-64 ; CRB 097 l.15-17 */
export function sujetDeLObjet(t: Pick<TrappingData, 'id'> | undefined, spec: string | undefined, cat: Catalogue): ObjetDuGroupe | undefined {
  return t && spec !== undefined ? groupeDeRemedeDe(spec, cat)?.objets.find((o) => o.id === t.id) : undefined;
}
