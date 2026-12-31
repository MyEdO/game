/**
 * Kit de test des spécialisations (#3081) — un catalogue de test (`catalogueAvec`, #5070) porte, pour les Compétences
 * et les Talents, une entrée OUVERTE (`specsOpen`), une FERMÉE et une SANS catalogue, les deux premières au même
 * catalogue (`SPEC`, libellé `LIBELLE`). Un test qui juge une spécialisation le fait sous ce catalogue, sur ces fiches
 * fabriquées, jamais sur une entrée du corpus.
 */
import type { Catalogue } from './schemas/catalogue/catalogue';
import { catalogueAvec } from './catalogueAvec.testkit';
import { idDeFixture } from './idDeFixture.testkit';

export const OUVERTE = 'fixture-3081-ouverte';
export const FERMEE = 'fixture-3081-fermee';
export const SANS = 'fixture-3081-sans-catalogue';
export const SPEC = 'spec-du-catalogue';
export const LIBELLE = 'Spécialisation du catalogue';
export const CREEE = 'specialisation-creee';

const SOURCE = { book: idDeFixture('book', 'livre-de-la-fixture-3081'), page: 1 };
const SPECS = [{ id: SPEC, label: LIBELLE }];

/** Ce que chaque id de la fixture déclare : son catalogue, et le marqueur `specsOpen` de l'entrée OUVERTE. */
const DECLARATIONS = [
  { id: OUVERTE, specs: SPECS, specsOpen: true },
  { id: FERMEE, specs: SPECS },
  { id: SANS },
] as const;

const COMPETENCES = DECLARATIONS.map((d) => ({ ...d, type: 'skills' as const, label: d.id, characteristic: 'dexterite' as const, acces: 'base' as const, source: SOURCE }));
const TALENTS = DECLARATIONS.map((d) => ({ ...d, type: 'talents' as const, label: d.id, max: null, test: null, source: SOURCE }));

/** Une Compétence et un Talent de chaque id de la fixture. */
export const LIVRE_DES_SPECS = { 'skills.json': COMPETENCES, 'talents.json': TALENTS };

/** La base vivante augmentée de `LIVRE_DES_SPECS`. */
export const CATALOGUE_DES_SPECS: Catalogue = catalogueAvec(LIVRE_DES_SPECS);
