/**
 * Les PORTEURS de passifs (`porteursDuCatalogue.testkit.ts`) posés sur la base du processus : l'entrée de catalogue
 * fabriquée d'un porteur (Trait, État, État psychologique, symptôme, talent) se pose par le seam `setDataset` ;
 * `resetData` la retire.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { CHAMPS_DE_L_ENTREE, CLE_PAR_CHAMP, ID_DE_PORTEUR, PORTEURS_DU_CATALOGUE, type CleDuPorteur, type Porteur } from './porteursDuCatalogue.testkit';
import { setDataset } from '../data/overrides';

export { ID_DE_PORTEUR, type Porteur } from './porteursDuCatalogue.testkit';

/** Ajoute au dataset `cle` une entrée fabriquée qui porte `passive`, par le seam `setDataset`. */
const ajouterAuCatalogue = (cle: CleDuPorteur, entree: Record<string, unknown>) =>
  setDataset(cle, [...collectionDuCatalogue(cle, catalogueDuProcessus()), { id: ID_DE_PORTEUR, label: 'Porteur de test', ...entree }] as never);

/** Chaque porteur du collecteur, son entrée de catalogue posée sur la base du processus. */
export const PORTEURS: readonly Porteur[] = PORTEURS_DU_CATALOGUE.map(([nom, champ, poser]): Porteur => [nom, champ, (c, passive) => {
  const cle = CLE_PAR_CHAMP[champ];
  if (cle) ajouterAuCatalogue(cle, { ...CHAMPS_DE_L_ENTREE[cle], passive });
  poser(c, passive);
}]);
