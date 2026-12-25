import { describe, it, expect } from 'vitest';
import { meteoDuLieu } from './meteoDuLieu';
import { voyageSous } from './meteoDuLieu.testkit';
import type { Jeu } from './etat';
import type { Scene } from './monde/scene';

/** La météo du lieu, repliée axe par axe (#2533 c.6071899887 ; EDOC 08 l.82). */
const lieu = (scene: Partial<Scene> | null, travelPlan: unknown = null) =>
  meteoDuLieu({ scene: scene && ({ ambiance: 'exterieur', ...scene } as Scene), travelPlan, gameTime: 0, meteosDuCiel: [] as Jeu['meteosDuCiel'] } as Pick<Jeu, 'scene' | 'travelPlan' | 'gameTime' | 'meteosDuCiel'>);
const enMer = (visibilite: string) => ({ sea: { weather: { visibilite } } });

describe('meteoDuLieu — le temps et la visibilité du lieu, chacun replié seul', () => {
  it('hors voyage : ceux que la scène authore', () => {
    expect(lieu({ weather: { id: 'pluie' }, visibilite: { id: 'brume' } })).toEqual({ temps: 'pluie', visibilite: 'brume' });
  });
  it('rien d’authoré ni de voyage : aucun axe', () => {
    expect(lieu({})).toEqual({});
    expect(lieu(null)).toEqual({});
  });
  it('un jour de voyage terrestre pose son temps et laisse la visibilité authorée', () => {
    expect(lieu({ weather: { id: 'pluie' }, visibilite: { id: 'brouillard' } }, voyageSous('neige'))).toEqual({ temps: 'neige', visibilite: 'brouillard' });
  });
  it('un jour de mer pose sa visibilité et laisse le temps authoré', () => {
    expect(lieu({ weather: { id: 'neige' }, visibilite: { id: 'brouillard' } }, enMer('degage'))).toEqual({ temps: 'neige', visibilite: 'degage' });
  });
  it('en intérieur, le lieu n’a ni temps ni visibilité, jour de voyage compris', () => {
    expect(lieu({ ambiance: 'interieur', weather: { id: 'pluie' }, visibilite: { id: 'brume' } }, voyageSous('blizzard'))).toEqual({});
  });
});
