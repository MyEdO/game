import { idsDeTest } from '../engine/idsDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { couchagesDeLAubergeDeScene } from './worldMap';
import { foodOptions, nourrituresDeTroupe } from './restFlow';
import { type RestPlaces } from './chambresDuRepos';
import { itemFromTrappingById } from '../engine/items/gabarit';

const source = { book: 'livre-du-banc', page: 1 } as const;
const catalogue = catalogueDeTest({
  'lieux-services.json': [{
    id: 'auberge', type: 'lieux-services', label: 'Auberge du banc', profil: 'auberge', hebergement: true,
    couchages: [{ id: 'repas', source }],
  }],
  'trappings.json': [{
    id: 'vivres-du-banc', type: 'trappings', label: 'Vivres du banc', accord: 'masculinPluriel', categorie: 'trapping', subType: null,
    availability: 'commune', qualities: [], price: null, capabilities: { isRations: true }, source,
  }],
});

const sansRation = combattantDeTest({ items: [] });
const avecRation = combattantDeTest({
  items: [itemFromTrappingById('vivres-du-banc', idsDeTest, undefined, undefined, catalogue)!],
});
const A_TERRE = { travelPlan: null, vessel: null, gameTime: 0 };
const nuit = (places: RestPlaces) => ({ places, couchages: places.auberge ? couchagesDeLAubergeDeScene(catalogue) : [] });
const LIEUX: [string, ReturnType<typeof nuit>][] = [['auberge', nuit({ auberge: true })], ['maison', nuit({ maison: true })], ['plein air', nuit({ camp: true })], ['auberge et maison', nuit({ auberge: true, maison: true })]];

describe('pitances du repos : le choix de troupe et celui du héros ont une source (#3059)', () => {
  it('le choix « pour toute la troupe » est le choix d’un héros sans ration, partout', () => {
    for (const [nom, lieu] of LIEUX) expect(nourrituresDeTroupe(lieu), nom).toEqual(foodOptions(A_TERRE, lieu, [sansRation], catalogue));
  });

  it('la ration est personnelle : offerte au héros qui en porte une, jamais au choix de troupe', () => {
    for (const [nom, lieu] of LIEUX) {
      expect(foodOptions(A_TERRE, lieu, [sansRation, avecRation], catalogue), nom).toContain('ration');
      expect(foodOptions(A_TERRE, lieu, [sansRation, avecRation], catalogue).filter((f) => f !== 'ration'), nom).toEqual(nourrituresDeTroupe(lieu));
    }
  });
});
