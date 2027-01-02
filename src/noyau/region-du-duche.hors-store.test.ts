/**
 * La portée d'une mauvaise récolte (MyEdO/game#5490, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.8) : un duché à deux
 * fiefs tenus par deux maisons, le premier divisé en un domaine. La récolte, tirée là où se tient le groupe, touche la
 * région du tirage et ses sous-régions, jamais une région sœur ni la région parente. LDB 22 l.64 ; EDOC 013 l.5-7, EDOC 014 l.3-5
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { carteEcrite, regionDe, ouSeTient } from './worldMap';
import { avecLaPosition } from './compagnies';
import { facteurDuPrixDesAliments, jouerLOpDIntermede } from './opsDIntermede';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { bibliothequeAvecLesFactions, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { tirerSansEffet } from './interlude.testkit';
import { sourceDeRangee } from '../engine/types';

const carte = carteEcrite({
  id: 'duche', label: 'Le duché',
  regions: [
    { id: 'duche', label: 'Le duché' },
    { id: 'fief-nord', label: 'Le fief du nord', parent: { id: 'duche' }, tenant: { faction: { id: GUILDE } } },
    { id: 'fief-sud', label: 'Le fief du sud', parent: { id: 'duche' }, tenant: { faction: { id: LIGUE } } },
    { id: 'domaine-du-moulin', label: 'Le domaine du moulin', parent: { id: 'fief-nord' } },
  ],
  places: [
    { id: 'capitale', label: 'Capitale', pos: { x: 50, y: 50 }, scene: { id: 'capitale' }, region: { id: 'duche' } },
    { id: 'bourg-nord', label: 'Bourg du nord', pos: { x: 50, y: 20 }, scene: { id: 'bourg-nord' }, region: { id: 'fief-nord' } },
    { id: 'moulin', label: 'Moulin', pos: { x: 60, y: 10 }, scene: { id: 'moulin' }, region: { id: 'domaine-du-moulin' } },
    { id: 'bourg-sud', label: 'Bourg du sud', pos: { x: 50, y: 80 }, scene: { id: 'bourg-sud' }, region: { id: 'fief-sud' } },
  ],
  routes: [],
});

let banc: Banc;
const get = () => banc.getState();
/** Le facteur du prix des aliments au lieu `lieu`. */
const facteurA = (lieu: string) => facteurDuPrixDesAliments(get(), { region: regionDe(carte, { lieu: lieuDeTest(lieu) }) });

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLesFactions(), etat: { party: [combattantDeTest({ id: 'meunier' })], screen: 'interlude' } });
  banc.setState((s) => ({ worldMap: carte, ...avecLaPosition(s, { lieu: lieuDeTest('bourg-nord') }) }));
  banc.actions.ouvrirLInterlude(1);
  tirerSansEffet(get);
  jouerLOpDIntermede(get, banc.setState, { op: 'modificateurDuMarche', prixDesAlimentsPct: 100, aLaRegionDuTirage: true }, [], { source: sourceDeRangee('mauvaise-recolte') });
});

describe('une mauvaise récolte tirée dans un fief', () => {
  it('se pose à la région où se tient le groupe', () => {
    expect(regionDe(carte, ouSeTient(get()))?.id).toBe('fief-nord');
    expect(get().modificateursDuMarcheDIntermede).toEqual([{ source: 'mauvaise-recolte', region: 'fief-nord', prixDesAlimentsPct: 100, disponibiliteNonExotique: undefined }]);
  });

  it('touche le fief et son domaine, ni le fief voisin ni le duché', () => {
    expect([facteurA('bourg-nord'), facteurA('moulin'), facteurA('bourg-sud'), facteurA('capitale')]).toEqual([2, 2, 1, 1]);
  });
});
