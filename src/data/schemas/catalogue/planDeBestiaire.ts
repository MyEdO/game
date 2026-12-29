import { entreeDe, type Catalogue } from './catalogue';

/** Le plan de bestiaire (#2993) d'une espèce : celui de la race d'apparence d'une espèce jouable (`refChar`), sinon
 *  celui de l'espèce. */
export const planDeLEspece = (species: string | undefined, cat: Catalogue) =>
  entreeDe('planDeBestiaire', entreeDe('species', species, cat)?.refChar.id ?? species, cat);
