/**
 * LA DISPONIBILITÉ D'UNE HERBE HORS SAISON (MyEdO/game#5491) : hors de ses saisons, une herbe se tient un cran plus rare
 * à l'étal, et une Exotique y est introuvable. MSRC 07 l.9
 *
 * Carte, échoppe et herbes DÉCLARÉES par la suite ; le marché sans Disponibilité tient en stock toute marchandise
 * Commune, Limitée ou Rare et jamais une Exotique (LDB 59 l.15-34).
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { placeServiceMerchantId, type WorldMap } from './worldMap';
import { fromDate } from '../engine/clock';
import type { Availability } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';

const ARCHETYPE = 'herboriste-de-test';
const SORTE = 'officine-de-test';
const PRINTANIERE = 'herbe-printaniere-de-test';
const COMMUNE = 'herbe-commune-de-test';
const source = { book: 'mort-sur-le-reik-compagnon', page: 9 };
const herbe = (id: string, availability: Availability) => ({
  type: 'trappings', id, label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability,
  price: { gold: 1, silver: 0, brass: 0 }, saisons: ['printemps'], source,
});
const CATALOGUE = catalogueAvec({
  'trappings.json': [herbe(PRINTANIERE, 'rare'), herbe(COMMUNE, 'commune')],
  'merchants.json': [{ id: ARCHETYPE, type: 'merchants', label: 'Herboriste de test', categorie: { categories: ['trapping'] }, resaleRate: 0.5 }],
  'lieux-services.json': [{ id: SORTE, type: 'lieux-services', label: 'Officine de test', merchantArchetype: { id: ARCHETYPE }, offres: [{ id: 'entrer', label: 'Entrer', temps: { minutes: 0 }, flow: { kind: 'effet', effet: { type: 'ouvrirLEtablissement', ecran: 'boutique' } } }] }],
} as never, { ...catalogueDuProcessus().composition, regles: { ...catalogueDuProcessus().composition.regles, 'marche-mode': 'sans-disponibilite' } }); // ids de fixture hors de l'index des ids (`catalogueAvec`)
const BOURG = lieuDeTest('bourg');
const OFFICINE = etablissementDeTest('officine');
const ETAL = placeServiceMerchantId({ lieu: BOURG, etablissement: OFFICINE });

const CARTE: WorldMap = {
  id: 'carte', label: 'Carte', routes: [],
  places: [{
    id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' }, taille: 3,
    services: [{ id: OFFICINE, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) }, label: 'L’officine' }],
  }],
};

/** Les herbes de la suite en stock à l'officine, le groupe au Bourg au mois `mois` (Pflugzeit 2 : printemps ; Brauzeit 8 :
 *  automne). */
function enStock(mois: string): string[] {
  resetSceneRegistry();
  const scene = { ...emptyScene('scene-bourg', 6, 6), label: 'Bourg' };
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  const banc: Banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'scene-bourg', worldMap: CARTE, projet: null });
  banc.setState({ gameTime: fromDate({ annee: 2512, mois, jour: 10, heure: 12, minute: 0 }, CATALOGUE) });
  banc.getState().recruterLeHeros(engage('a1'));
  banc.getState().ouvrirLaBoutique(OFFICINE);
  return (banc.getState().merchantStocks[ETAL]?.stock ?? []).map((l) => l.id).filter((id) => id === PRINTANIERE || id === COMMUNE);
}

describe('la Disponibilité d’une herbe hors saison (MSRC 07 l.9)', () => {
  it('en saison, l’étal tient l’herbe Rare et l’herbe Commune', () => {
    expect(enStock('pflugzeit').sort()).toEqual([COMMUNE, PRINTANIERE].sort());
  });

  it('hors saison, la Rare devient Exotique et quitte l’étal ; la Commune, devenue Limitée, y reste', () => {
    expect(enStock('brauzeit')).toEqual([COMMUNE]);
  });
});
