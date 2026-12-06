import { adresseDeTest, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { vehiculeDuLivreDeTest } from '../navireDuLivreDeTest.testkit';
import { decorBoiteDeTest, LIVRE_DE_SCENE } from './sceneCatalogue.testkit';

export const CHARRETTE_SOLIDE = { ...decorBoiteDeTest('charrette', 3, 1), solid: true };

const coque = vehiculeDuLivreDeTest('charrette');
export const CHARRETTE_A_PONT = {
  ...coque,
  hull: { ...coque.hull!, footprint: 2, propulsion: 'terrestre' },
  ponts: [[['+ + + + + + + + + +', ' c c c c c c c c c ', '+ + + + + + + + + +'].join('\n')], { c: 0 }],
} satisfies NonNullable<LivreDeTest['vehicles.json']>[number];

const source = { book: 'livre-de-base', page: 161 };
const regle = { type: 'regles' as const, source, descRef: adresseDeTest(source.book) };

export const LIVRE_DES_REGLES_DE_SCENE = {
  ...LIVRE_DE_SCENE,
  'props.json': [
    CHARRETTE_SOLIDE,
    { ...decorBoiteDeTest('tente', 3, 3), solid: true },
    { ...decorBoiteDeTest('feu-camp'), solid: true },
    { ...decorBoiteDeTest('barriere'), solid: true },
    decorBoiteDeTest('coffre'),
  ],
  'reglesOptionnelles.json': [
    { id: 'combat-longueur-arme', type: 'reglesOptionnelles', label: 'Longueur d’arme',
      ref: 'LDB 62 l.172', group: 'Combat', kind: 'flag', default: false },
    { id: 'combat-plafond-bonus-difficulte', type: 'reglesOptionnelles', label: 'Plafond des bonus de Difficulté',
      ref: 'LDB 14 l.95', group: 'Combat', kind: 'param', default: 60, min: 0, max: 100 },
    { id: 'combat-plafond-malus-difficulte', type: 'reglesOptionnelles', label: 'Plafond des malus de Difficulté',
      ref: 'LDB 14 l.95', group: 'Combat', kind: 'param', default: 30, min: 0, max: 100 },
  ],
  'regles.json': [
    { ...regle, id: 'climat-extreme', label: 'Attaque sous la tempête',
      rangees: [{ id: 'climat-extreme', label: 'Tempête', palier: 'difficile', famille: 'circonstance' }] },
    { ...regle, id: 'neige-eau-terrain-difficile', label: 'Attaque ou esquive dans la neige épaisse',
      rangees: [{ id: 'neige-eau-terrain-difficile', label: 'Neige épaisse', palier: 'tresDifficile', famille: 'circonstance' }] },
    { ...regle, id: 'combat-monte', label: 'Combat monté',
      rangees: [
        { id: 'cible-plus-petite', label: 'Cible plus petite', valeur: 20, famille: 'circonstance' },
        { id: 'cibler-le-cavalier', label: 'Cibler le cavalier', valeur: -10, famille: 'circonstance' },
        { id: 'esquive-a-cheval', label: 'Esquive à cheval', palier: 'difficile', famille: 'circonstance' },
      ] },
  ],
  'etats.json': [{
    id: 'a-terre', type: 'etats', label: 'À Terre', source, nonCumulable: true, marqueCouleur: '#b08a5a',
    passive: [{ op: 'incomingAttackMod', mode: 'melee', amount: 20 }],
  }],
} satisfies LivreDeTest;

const cotes = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 };
export const LIVRE_DES_EMPREINTES = {
  ...LIVRE_DE_SCENE,
  'sizes.json': { id: 'sizes', type: 'sizes', label: 'Tailles du banc', rangedMod: cotes, shipboardEnc: cotes, footprintSide: cotes },
} satisfies LivreDeTest;
