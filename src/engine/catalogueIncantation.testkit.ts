import { REGLES_DE_MAGIE, REGLES_DES_FLUX, TABLES_DE_SURINCANTATION, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import localisation from '../data/localisation.json';
import skills from '../data/skills.json';
import { datasetDe } from '../data/schemas/datasets';
import type * as localisationDef from '../data/schemas/defs/combat/localisation';
import type * as skillsDef from '../data/schemas/defs/personnages/skills';

export const REGLES_D_INCANTATION: NonNullable<LivreDeTest['reglesOptionnelles.json']> = [
  {
    type: 'reglesOptionnelles',
    id: 'magie-vdm-incantation',
    label: 'Incantation révisée',
    citation: 'VDM 10 l.5-7',
    group: 'Magie',
    kind: 'flag',
    default: false,
    coeur: '4e',
  },
  {
    type: 'reglesOptionnelles',
    id: 'magie-vdm-environnementale',
    label: 'Magie environnementale',
    citation: 'VDM 85 l.16',
    group: 'Magie',
    kind: 'flag',
    default: false,
  },
  {
    type: 'reglesOptionnelles',
    id: 'magie-tenue-du-vent',
    label: 'Tenue appropriée au Vent',
    citation: 'LDB 46 l.153',
    group: 'Magie',
    kind: 'flag',
    default: false,
  },
];

/** La ligne d'Avantage que lit la valeur d'incantation (`advantageModLine`). LDB 14 l.213 ; LDB 46 l.128 */
const REGLE_D_AVANTAGE: NonNullable<LivreDeTest['regles.json']> = [{
  id: 'avantage', type: 'regles', label: 'Avantage', desc: '', source: { book: 'livre-de-base', page: 164 },
  rangees: [{ id: 'par-point', label: 'Avantage', value: 10, famille: 'jet' }],
}];

export const LIVRE_D_INCANTATION = {
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, ...REGLES_D_INCANTATION],
  'regles.json': [...REGLE_D_AVANTAGE, ...REGLES_DE_MAGIE],
  'surincantation.json': TABLES_DE_SURINCANTATION,
  'localisation.json': datasetDe<typeof localisationDef>(localisation),
  'skills.json': datasetDe<typeof skillsDef>(skills),
} satisfies LivreDeTest;
