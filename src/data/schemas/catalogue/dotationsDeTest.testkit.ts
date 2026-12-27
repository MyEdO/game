import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from './catalogue';
import { catalogueDeTest, livreDe } from './catalogueDeTest.testkit';

type DotationsDeTest = {
  classe?: EntreeDuDataset<'classes'>['trappings'];
  niveau?: EntreeDuDataset<'careerLevels'>['trappings'];
};

/** Le même livre, avec les dotations déclarées pour la classe et le premier niveau de cette carrière. */
export function catalogueAvecDotations(cat: Catalogue, careerId: string, dotations: DotationsDeTest): Catalogue {
  const livre = livreDe(cat);
  const classeId = entreeDe('careers', careerId, cat)?.class.id;
  const { classe, niveau } = dotations;
  return catalogueDeTest({
    ...livre,
    ...(classe && { 'classes.json': collectionDuCatalogue('classes', cat).map((c) => c.id === classeId ? { ...c, trappings: classe } : c) }),
    ...(niveau && { 'careerLevels.json': collectionDuCatalogue('careerLevels', cat).map((l) =>
      l.carriere?.id === careerId && l.niveau === 1 ? { ...l, trappings: niveau } : l) }),
  });
}

/** Artiste (classe Courtisans) : un emplacement de Classe à branche imbriquée, et au Niveau 1 un joker,
 *  un objet, un `{pick, of}` dont une branche est un `{pick, of}` à joker, un objet de qualité, un `{pick, of}` dont
 *  une branche est un lot, un joker d'un Groupe d'armes, un joker à Atout au choix. */
export const CARRIERE_FIXTURE = 'artiste';
export const DOTATIONS_FIXTURE: { classe: EntreeDuDataset<'classes'>['trappings']; niveau: EntreeDuDataset<'careerLevels'>['trappings'] } = {
  classe: [{ pick: 1, of: [{ id: 'miroir-a-main' }, { id: 'fleuret', qualityChoice: 'qualite' }] }],
  niveau: [
    { wildcard: 'arme' },
    { id: 'pinceau' },
    { pick: 1, of: [{ pick: 1, of: [{ id: 'dague' }, { wildcard: 'arme' }] }, { id: 'grande-hache' }] },
    { id: 'fleuret', qualityChoice: 'qualite' },
    { pick: 1, of: [{ id: 'dague' }, { lot: [{ id: 'arc' }, { id: 'fleche', count: { fixed: 10 } }] }] },
    { wildcard: 'arme', groupe: { id: 'deux-mains' } },
    { wildcard: 'arme', qualityChoice: 'qualite' },
  ],
};
