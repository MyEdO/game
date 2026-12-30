/**
 * Une bête possédée déclarée par sa suite (#6159) : un profil d'auteur (`ref.custom`) à Trait psy, et le catalogue qui
 * déclare ses Traits de fixture, un Trait armé et un Trait psy.
 */
import type { Possession } from '../../engine/possession';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';

const source = { book: 'livre-de-base', page: 1 } as const;

/** L'id du Trait armé de la fixture. */
export const TRAIT_ARME_DE_LA_FIXTURE = 'crocs-de-la-fixture';

/** Le catalogue du banc, ses Traits et ceux de la fixture. */
export const catalogueDeLaBete = () => catalogueDeTest({
  ...livreDe(catalogueDuBanc()),
  'traits.json': [
    ...collectionDuCatalogue('traits', catalogueDuBanc()),
    { id: TRAIT_ARME_DE_LA_FIXTURE, type: 'traits', label: 'Crocs de la fixture', specsOpen: true, indice: { label: 'Indice' }, source,
      capabilities: { naturalWeapon: {} }, attaque: true, bfInclus: true },
    { id: 'haine-de-la-fixture', type: 'traits', label: 'Haine de la fixture', specsSource: 'ciblesPsy', source, capabilities: { psychType: 'haine' } },
  ],
});

/** La bête de la fixture, possédée par `ownerId` et avec lui. */
export const beteDeTest = (ownerId: string): Possession & { nature: 'bete' } => ({
  uid: 'pos-fixture', nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [],
  ref: { custom: { type: 'statblock', label: 'Bête de la fixture', char: { force: 30, endurance: 30, 'force-mentale': 20 }, traits: [{ id: 'haine-de-la-fixture', arg: 'humain' }] } },
});
