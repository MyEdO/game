import { REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const REGLES_D_INCANTATION: NonNullable<LivreDeTest['reglesOptionnelles.json']> = [
  {
    type: 'reglesOptionnelles',
    id: 'magie-vdm-incantation',
    label: 'Incantation révisée',
    ref: 'VDM 02 l.5-7',
    group: 'Magie',
    kind: 'flag',
    default: false,
  },
  {
    type: 'reglesOptionnelles',
    id: 'magie-vdm-environnementale',
    label: 'Magie environnementale',
    ref: 'VDM 14 l.26',
    group: 'Magie',
    kind: 'flag',
    default: false,
  },
];

export const LIVRE_D_INCANTATION = { 'reglesOptionnelles.json': [...REGLES_DES_FLUX, ...REGLES_D_INCANTATION] };
