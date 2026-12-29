import { describe, it, expect } from 'vitest';
import { meteoDuLieu, tempsSubiPar, type EtatDeLaMeteo } from './meteoDuLieu';
import { catalogueSousLesTempsDeTest, voyageSous } from './meteoDuLieu.testkit';
import { weatherVisibiliteM, type Weather } from '../engine/travelStages';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { StageOutcome } from '../engine/activities';
import type { Scene } from './monde/scene';

/** Le temps `w` et la portée où il borne la vue. EDOC 052 l.31, l.35, l.39, l.80 */
const temps = (w: Weather) => { const m = weatherVisibiliteM(w, catalogueDuProcessus()); return { temps: w, ...(m !== undefined && { visibiliteM: m }) }; };
/** La météo du lieu, repliée axe par axe (#2533 c.6071899887 ; EDOC 052 l.35). */
const lieu = (scene: Partial<Scene> | null, travelPlan: unknown = null, reste: Partial<EtatDeLaMeteo> = {}) =>
  meteoDuLieu({ scene: scene && ({ ambiance: 'exterieur', ...scene } as Scene), travelPlan, gameTime: 0, ...reste } as EtatDeLaMeteo);
const enMer = (visibilite: string) => ({ sea: { weather: { visibilite } } });

describe('meteoDuLieu — le temps et la visibilité du lieu, chacun replié seul', () => {
  it('hors voyage : ceux que la scène authore', () => {
    expect(lieu({ weather: { id: 'pluie' }, visibilite: { id: 'brume' } })).toEqual({ ...temps('pluie'), subi: 'pluie', visibilite: 'brume' });
  });
  it('rien d’authoré ni de voyage : aucun axe', () => {
    expect(lieu({})).toEqual({});
    expect(lieu(null)).toEqual({});
  });
  it('un jour de voyage terrestre pose son temps et laisse la visibilité authorée', () => {
    expect(lieu({ weather: { id: 'pluie' }, visibilite: { id: 'brouillard' } }, voyageSous('neige'))).toEqual({ ...temps('neige'), subi: 'neige', visibilite: 'brouillard' });
  });
  it('un jour de mer pose sa visibilité et laisse le temps authoré', () => {
    expect(lieu({ weather: { id: 'neige' }, visibilite: { id: 'brouillard' } }, enMer('degage'))).toEqual({ ...temps('neige'), subi: 'neige', visibilite: 'degage' });
  });
  it('en intérieur, le lieu n’a ni temps ni visibilité, jour de voyage compris', () => {
    expect(lieu({ ambiance: 'interieur', weather: { id: 'pluie' }, visibilite: { id: 'brume' } }, voyageSous('blizzard'))).toEqual({});
  });
});

describe('meteoDuLieu — le temps subi (`subi`) : à son créneau, et sans abri d’Étape ; Lustria 83 l.48, l.72', () => {
  const catalogue = catalogueSousLesTempsDeTest();
  const etape = (...issues: [StageOutcome, boolean][]) => ({
    stage: { weather: 'pluie', results: issues.map(([stageOutcome, success]) => ({ activityId: 'x', actorId: 'h', success, sl: 0, stageOutcome })) },
  });
  it('un temps à créneau reste le temps du lieu et ne pénalise qu’à ses heures, de la borne ouvrante à la borne fermante exclue', () => {
    const subi = (heure: number) => lieu({ weather: { id: 'brume-du-matin' as never } }, null, { catalogue, gameTime: heure * 60 });
    expect([4.9, 5, 8.9, 9, 14].map(subi).map((m) => [m.temps, m.subi, m.visibiliteM])).toEqual([
      ['brume-du-matin', undefined, undefined], ['brume-du-matin', 'brume-du-matin', 7], ['brume-du-matin', 'brume-du-matin', 7], ['brume-du-matin', undefined, undefined], ['brume-du-matin', undefined, undefined],
    ]);
  });
  it('une Étape sous un temps à créneau le subit à toute heure', () => {
    const plan = { ...voyageSous('brume-du-matin' as never), stage: { weather: 'brume-du-matin', results: [] } };
    expect(lieu({}, plan, { catalogue, gameTime: 14 * 60 })).toEqual({ temps: 'brume-du-matin', subi: 'brume-du-matin', visibiliteM: 7 });
  });
  it('un abri trouvé à l’Étape lève les pénalités de son temps ; un Test raté ou une autre issue, non', () => {
    const sous = (...issues: [StageOutcome, boolean][]) => lieu({}, { ...voyageSous('pluie'), ...etape(...issues) }).subi;
    expect([sous(['abri', true]), sous(['abri', false]), sous(['suppressExposure', true]), sous()]).toEqual([undefined, 'pluie', 'pluie', 'pluie']);
  });
  it('au tour de campagne, le temps est celui de l’Étape de la compagnie du groupe', () => {
    const tour = (...issues: [StageOutcome, boolean][]) => lieu({ weather: { id: 'neige' } }, null, { compagnieDuGroupe: 'c' as never, tourDeCampagne: { trajets: { c: etape(...issues), d: { stage: { weather: 'blizzard', results: [] } } } } as never });
    expect([tour(), tour(['abri', true])]).toEqual([{ ...temps('pluie'), subi: 'pluie' }, temps('pluie')]);
  });
  it('un héros subit le temps de l’Étape de sa compagnie, celui de la scène ne vaut que pour le groupe, aucun en geôle', () => {
    const etat = {
      scene: { ambiance: 'exterieur', weather: { id: 'neige' } }, travelPlan: null, gameTime: 0, compagnieDuGroupe: 'c',
      party: [{ id: 'engage' }], possessions: [], detenus: [{ heros: { id: 'detenu' }, compagnie: 'c' }],
      compagnies: [{ id: 'd', reserve: [{ heros: { id: 'en-route' } }] }, { id: 'e', reserve: [{ heros: { id: 'au-bourg' } }] }],
      tourDeCampagne: { trajets: { d: etape() } },
    } as unknown as Parameters<typeof tempsSubiPar>[0];
    expect(['engage', 'en-route', 'au-bourg', 'detenu'].map((id) => tempsSubiPar(etat, id))).toEqual(['neige', 'pluie', undefined, undefined]);
  });
});
