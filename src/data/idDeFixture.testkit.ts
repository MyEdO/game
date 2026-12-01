import type { Id, TypeEntite } from './schemas/grammaire/ref';
import { idDeFixtureSousCatalogue } from './schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from './catalogueDuProcessus';

export const idDeFixture = <T extends TypeEntite, S extends string | undefined = undefined>(type: T, id: string, sousListe?: S): Id<T, S> =>
  idDeFixtureSousCatalogue(type, id, sousListe, catalogueDuProcessus());
