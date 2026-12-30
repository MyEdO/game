/**
 * Le livre de la création de personnage (`engine/creation`) : espèces de quatre races dont deux gatées par leur règle,
 * le Tableau des Races aléatoires de chaque combinaison de ces règles, les documents de race et de couleur, un
 * Tableau des Signes à sous-tirage, et une colonne du Tableau des Carrières avec sa portion et une variante.
 * LDB 04 l.91-101 ; LDB 05 l.214-299, LDB 06 l.385-452 ; NADJ 50 l.11-20 ; ADE II 08 l.11-20 ; ADE II 18 l.9-36 ;
 * MDG 39 l.9 ; AA 10 l.5-24
 */
import { catalogueDeTest, documentDeRaceDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { profilDeTest } from './combattantDeTest.testkit';

type Espece = NonNullable<LivreDeTest['species.json']>[number];
type Carriere = NonNullable<LivreDeTest['careers.json']>[number];
type DocumentDeCarrieres = NonNullable<LivreDeTest['carrieres-aleatoires.json']>[number];
type TableDesRaces = NonNullable<LivreDeTest['especes-aleatoires.json']>[number];
type Signe = NonNullable<LivreDeTest['stars.json']>['entries'][number];

const source = { book: 'livre-de-base', page: 1 } as const;

/** La règle qui ouvre le Gnome, celle qui ouvre l'Ogre, celle qui ouvre la substitution du Soldat. */
export const REGLE_DU_GNOME = 'creation-gnome-jouable' as const;
export const REGLE_DE_L_OGRE = 'creation-ogre-jouable' as const;
export const REGLE_DE_LA_SUBSTITUTION = 'creation-chevaucheur-de-blaireau' as const;

const espece = (id: Espece['id'], refChar: Espece['refChar']['id'], refCareer: NonNullable<Espece['refCareer']>['id'], gate?: NonNullable<Espece['gatedByRule']>['id']): Espece => ({
  id, type: 'species', label: id, refChar: { id: refChar }, refCareer: { id: refCareer }, movement: 4,
  fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: profilDeTest(), skills: [], talents: [], grantGroups: [], source,
  ...(gate ? { gatedByRule: { id: gate } } : {}),
});

const tableDesRaces = (id: string, entries: TableDesRaces['entries']): TableDesRaces =>
  ({ id, type: 'especes-aleatoires', label: id, die: { n: 1, sides: 10 }, source, entries });

const regle = (id: string) => ({ id, type: 'reglesOptionnelles' as const, label: id, citation: 'LDB 04 l.91', group: 'Création', kind: 'flag' as const, default: false });

const signe = (id: string, min: number, max: number, o: Partial<Signe> = {}): Signe => ({
  id, label: id, min, max, source, desc: 'Signe de test.', signe: 'Signe', classique: 'Classique', ascendant: 'Ascendant',
  dates: 'Dates', dieux: 'Dieux', appearance: 'Apparence', ...o,
});

/** Une variante d'une rangée à sous-tirage : sa plage, son sous-tirage et ses effets, sans les champs imprimés de la rangée. */
const variante = (id: string, min: number, max: number, sub: NonNullable<Signe['sub']>, ops?: Signe['ops']): Signe =>
  ({ id, label: id, min, max, sub, source, ...(ops ? { ops } : {}) });

const carriere = (id: Carriere['id'], classe: Carriere['class']['id'], o: Partial<Carriere> = {}): Carriere =>
  ({ id, type: 'careers', label: id, class: { id: classe }, races: ['humain', 'halfling'], source, ...o });

/** Les documents du Tableau des Carrières, à leur type déclaré. */
const documentsDeCarrieres = (documents: DocumentDeCarrieres[]) => documents;

export const LIVRE_DE_CREATION = {
  'species.json': [
    espece('humains-reiklander', 'humain', 'humain'), espece('humains-middenheim', 'humain', 'humain'),
    espece('halflings', 'halfling', 'halfling'), espece('nains', 'nain', 'nain'),
    espece('gnomes', 'gnome', 'gnome', REGLE_DU_GNOME), espece('ogres', 'ogre', 'ogre', REGLE_DE_L_OGRE),
  ],
  'especes-aleatoires.json': [
    tableDesRaces('races-de-base', [{ id: 'humains-reiklander', min: 1, max: 7 }, { id: 'halflings', min: 8, max: 9 }, { id: 'nains', min: 10, max: 10 }]),
    tableDesRaces('races-gnome', [{ id: 'humains-reiklander', min: 1, max: 6 }, { id: 'halflings', min: 7, max: 8 }, { id: 'nains', min: 9, max: 9 }, { id: 'gnomes', min: 10, max: 10 }]),
    tableDesRaces('races-ogre', [{ id: 'humains-reiklander', min: 1, max: 6 }, { id: 'halflings', min: 7, max: 8 }, { id: 'nains', min: 9, max: 9 }, { id: 'ogres', min: 10, max: 10 }]),
    tableDesRaces('races-gnome-ogre', [{ id: 'humains-reiklander', min: 1, max: 5 }, { id: 'halflings', min: 6, max: 7 }, { id: 'nains', min: 8, max: 8 }, { id: 'gnomes', min: 9, max: 9 }, { id: 'ogres', min: 10, max: 10 }]),
  ],
  'reglesOptionnelles.json': [regle(REGLE_DU_GNOME), regle(REGLE_DE_L_OGRE), regle(REGLE_DE_LA_SUBSTITUTION)],
  'races.json': [
    documentDeRaceDeTest('humain', source), documentDeRaceDeTest('halfling', source),
    { ...documentDeRaceDeTest('nain', source), age: { dice: { n: 3, sides: 10, plus: 15 }, source } },
    { ...documentDeRaceDeTest('gnome', source), yeux: { source, tirages: 2, entries: [
      { id: 'yeux-clairs', label: 'Yeux clairs', min: 2, max: 10 }, { id: 'yeux-sombres', label: 'Yeux sombres', min: 11, max: 20 },
    ] } },
    documentDeRaceDeTest('ogre', source),
  ],
  'eyes.json': { id: 'couleur-des-yeux', type: 'eyes', label: 'Yeux', source, tirage: { die: { n: 2, sides: 10 } } },
  'hairs.json': { id: 'couleur-des-cheveux', type: 'hairs', label: 'Cheveux', source, tirage: { die: { n: 2, sides: 10 } } },
  'stars.json': {
    id: 'signes-astrologiques', type: 'stars', label: 'Signes', source, die: { n: 1, sides: 10 }, sub: { die: { n: 1, sides: 4 } },
    entries: [
      signe('signe-a-caracteristiques', 1, 5, { ops: [{ op: 'charMod', characteristic: 'sociabilite', mod: 2 }, { op: 'charMod', characteristic: 'intelligence', mod: -3 }] }),
      signe('signe-a-talent', 6, 8, { ops: [{ op: 'charMod', characteristic: 'force-mentale', mod: -3 }, { op: 'grantTalent', talent: { id: 'chanceux' } }] }),
      signe('signe-a-variantes', 9, 10),
      variante('signe-variante-a', 9, 10, { min: 1, max: 2 }),
      variante('signe-variante-b', 9, 10, { min: 3, max: 4 }, [{ op: 'grantTalent', talent: { id: 'maitre-artisan', choix: true } }]),
    ],
  },
  'classes.json': [
    { id: 'guerriers', type: 'classes', label: 'Guerriers de test', desc: 'Classe de test.', source, trappings: [] },
    { id: 'citadins', type: 'classes', label: 'Citadins de test', desc: 'Classe de test.', source, trappings: [] },
  ],
  'careers.json': [
    carriere('agitateur', 'citadins'), carriere('artisan', 'citadins'), carriere('soldat', 'guerriers'),
    carriere('archer', 'guerriers'), carriere('marin-cotier', 'citadins'), carriere('enqueteur', 'citadins'),
    carriere('joueur-d-epee', 'guerriers', { races: ['humain'] }),
    carriere('chevaucheur-de-blaireau', 'guerriers', { races: ['halfling'], aLaPlaceDe: { id: 'soldat' }, especesALaPlaceDe: ['halflings'], gatedByRule: { id: REGLE_DE_LA_SUBSTITUTION } }),
  ],
  'carrieres-aleatoires.json': documentsDeCarrieres([
    { id: 'humain', type: 'carrieres-aleatoires', kind: 'colonne', label: 'Colonne humaine', source, tableauDuLdb: true, die: { n: 1, sides: 10 },
      entries: [{ id: 'agitateur', min: 1, max: 2 }, { id: 'artisan', min: 3, max: 6 }, { id: 'soldat', min: 7, max: 10 }] },
    { id: 'cotiers-humain', type: 'carrieres-aleatoires', kind: 'portion', label: 'Portion côtière', source, colonne: { id: 'humain' },
      entries: [{ id: 'marin-cotier', min: 3, max: 4 }, { id: 'enqueteur', min: 5, max: 6 }] },
    { id: 'halfling', type: 'carrieres-aleatoires', kind: 'colonne', label: 'Colonne halfling', source, tableauDuLdb: true, die: { n: 1, sides: 10 },
      entries: [{ id: 'artisan', min: 1, max: 5 }, { id: 'soldat', min: 6, max: 10 }] },
    { id: 'variantes-soldat', type: 'carrieres-aleatoires', kind: 'variante', label: 'Variante du Soldat', source, carriere: { id: 'soldat' }, die: { n: 1, sides: 4 },
      entries: [{ id: 'soldat', min: 1, max: 2 }, { id: 'archer', min: 3, max: 3 }, { id: 'joueur-d-epee', min: 4, max: 4 }] },
  ]),
} satisfies LivreDeTest;

/** Le catalogue de la création, `livre` remplaçant ses documents et posant ses règles. */
export const catalogueDeCreation = (livre: LivreDeTest = {}) => catalogueDeTest({ ...LIVRE_DE_CREATION, ...livre });

/** Le livre de création, le dé du document `id` de `carrieres-aleatoires.json` remplacé par `faces`. */
export const catalogueDeCreationAuDe = (id: string, faces: number) => catalogueDeCreation({
  'carrieres-aleatoires.json': LIVRE_DE_CREATION['carrieres-aleatoires.json'].map((d) => (d.id === id && d.kind !== 'portion' ? { ...d, die: { n: 1, sides: faces } } : d)),
});
