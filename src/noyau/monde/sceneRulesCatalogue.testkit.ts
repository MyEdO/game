import type { LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { BLESSURES_DU_BANC } from '../../engine/tailles.testkit';
import { vehiculeDuLivreDeTest } from '../navireDuLivreDeTest.testkit';
import { decorBoiteDeTest, LIVRE_DE_SCENE } from './sceneCatalogue.testkit';

export const CHARRETTE_SOLIDE = { ...decorBoiteDeTest('charrette', 3, 1), solid: true };

const coque = vehiculeDuLivreDeTest('charrette');
export const CHARRETTE_A_PONT = {
  ...coque,
  hull: { ...coque.hull!, footprint: 2 }, voies: [{ voie: { id: 'terrestre' } }],
  ponts: [[['+ + + + + + + + + +', ' c c c c c c c c c ', '+ + + + + + + + + +'].join('\n')], { c: 0 }],
} satisfies NonNullable<LivreDeTest['vehicles.json']>[number];

export const LIVRE_DES_REGLES_DE_SCENE = {
  ...LIVRE_DE_SCENE,
  'props.json': [
    CHARRETTE_SOLIDE,
    { ...decorBoiteDeTest('tente', 3, 3), solid: true },
    { ...decorBoiteDeTest('feu-camp'), solid: true },
    { ...decorBoiteDeTest('barriere'), solid: true },
    decorBoiteDeTest('coffre'),
  ],
} satisfies LivreDeTest;

const cotes = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 };
export const LIVRE_DES_EMPREINTES = {
  ...LIVRE_DE_SCENE,
  'sizes.json': { id: 'sizes', type: 'sizes', valeur: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles du banc', blessures: BLESSURES_DU_BANC, cranCRB: cotes, compteAuSurnombre: cotes, shipboardEnc: cotes, vehicleEnc: cotes, footprintSide: cotes },
} satisfies LivreDeTest;
