/** Les mentions d'un porteur sur sa fiche, sous leur nature (#4053). */
import { describe, it, expect } from 'vitest';
import { ficheDuCombattant } from './ficheDuPorteur';
import { porterAuParcours } from '../engine/pnjDeCarriere';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { catalogueDuBanc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { sourceDeLaGraine } from './rollSeam';

const documents = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(documents);

describe('ficheDuCombattant — les mentions, une rubrique par nature', () => {
  it('l’Agitateur de Niveau 4 montre ses Pamphlétaires et son Mécène sous « Personnes », comptés', () => {
    const c = combattantDeTest({ id: 'tribun' });
    porterAuParcours(c, { carrieres: { agitateur: 4 } }, sourceDeLaGraine, cat);
    const fiche = ficheDuCombattant(c, () => undefined, cat)!;
    expect(fiche.mentions.find((m) => m.nature === 'personne')).toEqual({
      nature: 'personne',
      titre: 'Personnes',
      mentions: [{ libelle: 'Pamphlétaire', nombre: 1 }, { libelle: 'Pamphlétaires', nombre: 3 }, { libelle: 'Mécène', nombre: 1 }],
    });
  });
});

it('affiche l’espèce du catalogue de la fiche en entrelaçant deux compositions', () => {
  const espece = entreeDe('species', 'humains-reiklander', cat)!;
  const sous = (label: string) => catalogueDeTest({
    ...documents,
    'species.json': collectionDuCatalogue('species', cat).map((entree) =>
      entree.id === espece.id ? { ...entree, label } : entree),
  });
  const a = sous('Humain du Nord');
  const b = sous('Humain du Sud');
  const c = combattantDeTest({ species: espece.id });

  const libelle = (catalogue: typeof cat) => ficheDuCombattant(c, () => undefined, catalogue)?.espece?.libelle;
  expect([libelle(a), libelle(b), libelle(a)]).toEqual(['Humain du Nord', 'Humain du Sud', 'Humain du Nord']);
});
