import { describe, expect, it } from 'vitest';
import { catalogueDeTest, type LivreDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { idDe } from '../data/schemas/grammaire/ref';
import { refusDeLEntite } from '../data/schemas/defs-scenes/scene';
import { navire, navireDuLivreDeTest } from './navireDuLivreDeTest.testkit';

const piece = 'piece-aux-munitions-nommees';
const source = { book: 'livre-de-test-des-munitions-nommees', page: 1 };
const ficheDuGroupe = {
  id: 'groupe-de-la-piece-nommee', type: 'weaponGroups', label: 'Groupe de siège',
  kind: 'weapon', siege: true, source,
} as const;
const catalogueDuGroupe = catalogueDeTest({ 'weaponGroups.json': [ficheDuGroupe] });
const groupe = jugerSousCatalogue(catalogueDuGroupe, () => idDe('weaponGroup').parse(ficheDuGroupe.id));
const idDuBoulet = 'boulet-de-la-piece-nommee';
const idDeLaMitraille = 'mitraille-de-la-piece-nommee';
const munition = (id: string): NonNullable<LivreDeTest['trappings.json']>[number] => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'ammunition', subType: { id: groupe },
  availability: 'commune', price: null, qualities: [], source,
});

const catalogueDesMunitions = catalogueDeTest({
  ...livreDe(catalogueDuGroupe),
  'trappings.json': [munition(idDuBoulet), munition(idDeLaMitraille)],
});
const [boulet, mitraille] = jugerSousCatalogue(catalogueDesMunitions, () => {
  const schema = idDe('trapping', 'ammunition');
  return [schema.parse(idDuBoulet), schema.parse(idDeLaMitraille)];
});

function catalogueDeLaPiece(projectile: typeof boulet) {
  return catalogueDeTest({
    ...livreDe(catalogueDesMunitions),
    'vehicles.json': [navireDuLivreDeTest()],
    'siege-engines.json': [{
      id: piece, type: 'siege-engines', carcasse: { id: 'charrette' }, label: 'Pièce de siège', categorie: 'distance',
      subType: { id: groupe }, munitions: [projectile], qualities: [], availability: 'commune', price: { gold: 0, silver: 0, brass: 0 }, source,
    }],
  });
}

describe('munitions nommées d’un poste', () => {
  // AA 10 l.150, l.198-221 · MDG 12 l.412-426
  it('juge le même coffre selon la liste nommée de la pièce dans chaque catalogue', () => {
    const a = catalogueDeLaPiece(boulet);
    const b = catalogueDeLaPiece(mitraille);
    const entite = navire('N', { postes: [{ engin: { id: piece }, munitions: { [boulet]: 2 } }] });

    expect(refusDeLEntite(entite, a)).toEqual([]);
    expect(refusDeLEntite(entite, b)).toEqual([{
      chemin: ['postes', 0, 'munitions', boulet],
      message: `munition « ${boulet} » que la pièce « ${piece} » ne charge pas`,
    }]);
    expect(refusDeLEntite(entite, a)).toEqual([]);
  });
});
