import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe, type EntreeDuDataset } from './catalogue';
import { catalogueDeTest } from './catalogueDeTest.testkit';
import { careersForSpecies, carriereOuverteA, offreDuJet, porteurDuDeDeCarrieres, tableDeCarrieres } from './carrieresAleatoires';

type Carriere = EntreeDuDataset<'careers'>['id'];

const rangee = (id: Carriere, min: number, max: number) => ({ id, min, max });

function composerLivre(nom: 'A' | 'B', faces: 10 | 100, milieu: Carriere, portion: Carriere, raceDuMarchand: 'humain' | 'nain') {
  const source = { book: 'livre-de-base' as const, page: nom === 'A' ? 1 : 2 };
  const carriere = (id: Carriere) => ({ id, type: 'careers' as const, label: `${nom} ${id}`, class: { id: 'citadins' as const }, source });
  return catalogueDeTest({
    'carrieres-aleatoires.json': [
      { id: 'humain', type: 'carrieres-aleatoires', kind: 'colonne', label: nom, source, tableauDuLdb: true,
        die: { n: 1, sides: faces }, entries: [rangee('agitateur', 1, 1), rangee(milieu, 2, 4), rangee('artisan', 5, faces)] },
      { id: 'cotiers-humain', type: 'carrieres-aleatoires', kind: 'portion', label: nom, source,
        colonne: { id: 'humain' }, entries: [rangee(portion, 2, 4)] },
      { id: 'variantes-cavalier', type: 'carrieres-aleatoires', kind: 'variante', label: nom, source,
        carriere: { id: 'artisan' }, die: { n: 1, sides: 10 }, entries: [rangee('artisan', 1, 5), rangee('marchand', 6, 10)] },
    ],
    'careers.json': [
      carriere('agitateur'), carriere('artisan'), carriere('bourgeois'), carriere('enqueteur'),
      { ...carriere('marchand'), races: [raceDuMarchand] },
      { ...carriere('milicien'), races: ['humain'], aLaPlaceDe: { id: 'marchand' } },
      carriere('apothicaire'),
    ],
    'species.json': [{
      id: 'humains-reiklander', type: 'species', label: nom, source, refChar: { id: 'humain' }, refCareer: { id: 'humain' },
      movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, skills: [], talents: [], grantGroups: [],
      baseChar: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0,
        dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
    }],
  });
}

const livreA = composerLivre('A', 10, 'bourgeois', 'enqueteur', 'humain');
const livreB = composerLivre('B', 100, 'enqueteur', 'bourgeois', 'nain');

/** LDB 05 l.208-214 ; MDG 39 l.9 */
describe('lecteurs du tableau des carrières sous catalogue', () => {
  it('lit le dé de la colonne et remplace la seule étendue de la portion dans chaque livre', () => {
    for (const [cat, faces, milieu, portion] of [
      [livreA, 10, 'bourgeois', 'enqueteur'],
      [livreB, 100, 'enqueteur', 'bourgeois'],
      [livreA, 10, 'bourgeois', 'enqueteur'],
    ] as const) {
      const die = { n: 1, sides: faces };
      for (const [avecPortion, id] of [[false, milieu], [true, portion]] as const) {
        expect(tableDeCarrieres('humain', avecPortion, cat)).toEqual({
          die, entries: [rangee('agitateur', 1, 1), rangee(id, 2, 4), rangee('artisan', 5, faces)],
        });
      }
      const document = entreeDe('carrieresAleatoires', 'cotiers-humain', cat)!;
      expect(porteurDuDeDeCarrieres(document, cat)).toBe(entreeDe('carrieresAleatoires', 'humain', cat));
    }
    expect(() => tableDeCarrieres('humain', true, catalogueDeTest({}))).toThrow(/humain/);
  });

  it('résout la variante et sa substitution dans le livre demandé', () => {
    for (const [cat, detail] of [[livreA, ['marchand', 'milicien']], [livreB, []], [livreA, ['marchand', 'milicien']]] as const) {
      const espece = entreeDe('species', 'humains-reiklander', cat)!;
      expect(offreDuJet(espece, { id: 'artisan', second: { id: 'marchand' } }, cat)).toEqual(detail.length ? detail : ['artisan']);
    }
  });

  /** LDB 05 l.208, l.310-312 ; CRB 013 l.7 */
  it('ouvre au choix de l’espèce les carrières de sa table sans `races` et celles dont les `races` portent la sienne, hors table comprises ; ferme une carrière hors table sans `races`', () => {
    for (const [cat, nom, page, ouvertes] of [
      [livreA, 'A', 1, ['agitateur', 'artisan', 'bourgeois', 'enqueteur', 'marchand', 'milicien']],
      [livreB, 'B', 2, ['agitateur', 'artisan', 'bourgeois', 'enqueteur', 'milicien']],
    ] as const) {
      const espece = entreeDe('species', 'humains-reiklander', cat)!;
      expect(careersForSpecies(espece, false, cat).map(({ id, label, source }) => [id, label, source.page]))
        .toEqual(ouvertes.map((id) => [id, `${nom} ${id}`, page]));
      expect(collectionDuCatalogue('careers', cat).filter((c) => carriereOuverteA(c, espece, cat)).map((c) => c.id)).toEqual(ouvertes);
      expect(careersForSpecies(espece, true, cat).map((c) => c.id)).toContain('apothicaire');
    }
  });
});
