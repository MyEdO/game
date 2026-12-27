/**
 * Le surmenage magique que le Domaine d'un lancement fait courir à son lanceur (`domains.surmenage`) : qui le court, et
 * les DR de Surincantation qu'il dépense sans risque. HEPG 39 l.11-15 ; HEPG 41 l.21
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { valeurSansTirage } from './formule';
import { groupesDe, groupMatch } from './groups';
import type { Combatant } from './types';

/** Le surmenage que déclare un Domaine. */
export type Surmenage = NonNullable<EntreeDuDataset<'domains'>['surmenage']>;

/** Le surmenage que court `c` à lancer dans `domaine`, `undefined` s'il en est exempt. */
export function surmenageEncouru(c: Combatant, domaine: string | undefined, cat: Catalogue = catalogueDuProcessus()): Surmenage | undefined {
  const surmenage = entreeDe('domains', domaine, cat)?.surmenage;
  const groupes = surmenage && groupesDe(c, cat);
  return groupes && surmenage.onlyGroups.some((g) => groupMatch(g, groupes, cat)) ? surmenage : undefined;
}

/** Le risque de surmenage, en %, que `c` court à dépenser `depenses` DR de Surincantation dans `domaine`. HEPG 39 l.13 */
export const chanceDeSurmenage = (c: Combatant, domaine: string | undefined, depenses: number, cat: Catalogue = catalogueDuProcessus()): number =>
  Math.max(0, depenses - franchiseDuSurmenage(c, domaine, cat));

/** Les DR de Surincantation que `c` dépense sans risque dans `domaine` : sans borne pour qui est exempt. */
export function franchiseDuSurmenage(c: Combatant, domaine: string | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  const surmenage = surmenageEncouru(c, domaine, cat);
  return surmenage ? valeurSansTirage(surmenage.franchise, c, cat) : Infinity;
}
