/**
 * LES RÉGIONS DE LA CARTE À LA PORTE DE LA SAUVEGARDE (MyEdO/game#5490) : une save dont la carte porte une région à
 * tenant ou présence hors du catalogue, à parente ou chef-lieu absents, des régions qui se contiennent, un lieu ou une route rangés
 * dans une région absente, un décalage de météo hors de sa porte ou un lieu de départ absent est refusée ; la carte
 * saine passe.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from '../banc.testkit';
import { sauverLeBanc } from './save.testkit';
import { lireSave } from './save';
import { catalogueDu } from '../../engine/catalogueDu';
import { carteEcrite, type Region, type WorldMap } from '../worldMap';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { bibliothequeAvecLesFactions, factionDeTest, GUILDE } from '../../engine/factionsDeTest.testkit';
import { lieuDeTest, regionDeTest } from '../../engine/lieuDeTest.testkit';

/** Un duché, son fief tenu par la guilde où se range le lieu a ; le lieu b hors région ; la route de a à b. */
const CARTE = carteEcrite({
  id: 'c', label: 'C',
  regions: [{ id: 'duche', label: 'Duché' }, { id: 'fief', label: 'Fief', parent: { id: 'duche' }, tenant: { faction: { id: GUILDE } } }],
  places: [
    { id: 'a', label: 'A', pos: { x: 10, y: 10 }, scene: { id: 'a' }, region: { id: 'fief' } },
    { id: 'b', label: 'B', pos: { x: 50, y: 50 }, scene: { id: 'b' } },
  ],
  routes: [{ id: 'ab', a: { id: 'a' }, b: { id: 'b' }, km: 3, modes: ['pied'] }],
});

/** La carte `CARTE` dont la région de rang `rang` devient `f(region)`. */
const region = (rang: number, f: (r: Region) => Region): WorldMap =>
  ({ ...CARTE, regions: CARTE.regions!.map((r, i) => (i === rang ? f(r) : r)) });

/** Le verdict de la porte sur la save d'un banc dont la carte est `carte`. */
function verdict(carte: WorldMap): 'acceptée' | 'refusée' {
  const banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLesFactions(), etat: { party: [combattantDeTest({ id: 'h' })] } });
  banc.setState({ worldMap: carte });
  return typeof lireSave(sauverLeBanc(banc), null, catalogueDu(banc.getState())) === 'string' ? 'refusée' : 'acceptée';
}

const KISLEV = { id: regionDeTest('kislev') };

describe('les régions de la carte à la porte de la sauvegarde (MyEdO/game#5490)', () => {
  it('la carte saine passe', () => {
    expect(verdict(CARTE)).toBe('acceptée');
  });

  it.each<[string, WorldMap]>([
    ['un tenant hors du catalogue', region(1, (r) => ({ ...r, tenant: { faction: { id: factionDeTest('inconnue') } } }))],
    ['une présence hors du catalogue', region(1, (r) => ({ ...r, presences: [factionDeTest('inconnue')] }))],
    ['un chef-lieu absent', region(1, ({ tenant: _tenant, ...r }) => ({ ...r, chefLieu: { id: lieuDeTest('nulle-part') } }))],
    ['une parente absente', region(1, (r) => ({ ...r, parent: KISLEV }))],
    ['deux régions qui se contiennent', region(0, (r) => ({ ...r, parent: { id: regionDeTest('fief') } }))],
    ['un lieu rangé dans une région absente', { ...CARTE, places: CARTE.places.map((p) => ({ ...p, region: KISLEV })) }],
    ['une route rangée dans une région absente', { ...CARTE, routes: CARTE.routes.map((r) => ({ ...r, region: KISLEV })) }],
    ['un décalage de météo hors de sa porte', region(0, (r) => ({ ...r, decalageMeteo: 200, provenanceDuDecalage: { maison: 'Valeur de test' } }))],
    ['un lieu de départ absent', { ...CARTE, depart: { id: lieuDeTest('nulle-part') } }],
  ])('refuse %s', (_cas, carte) => {
    expect(verdict(carte)).toBe('refusée');
  });
});
