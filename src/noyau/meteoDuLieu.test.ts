import { describe, it, expect } from 'vitest';
import { meteoDuLieu, cielSubiPar, type EtatDeLaMeteo } from './meteoDuLieu';
import { catalogueSousLesTempsDeTest, voyageSous } from './meteoDuLieu.testkit';
import { weatherVisibiliteM, type Weather } from '../engine/travelStages';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { cielPose } from '../engine/ciel';
import type { Scene } from './monde/scene';
import { type StageOutcome } from '../engine/resolutionDActivite';

/** Le temps `w` et la portée où il borne la vue. EDOC 052 l.29, l.33, l.37, l.78 */
const temps = (w: Weather) => { const m = weatherVisibiliteM(w, catalogueDuProcessus()); return { temps: w, ...(m !== undefined && { visibiliteM: m }) }; };
/** La météo du lieu, repliée axe par axe (#2533 c.6071899887 ; EDOC 052 l.33). */
const lieu = (scene: Partial<Scene> | null, travelPlan: unknown = null, reste: Partial<EtatDeLaMeteo> = {}) =>
  meteoDuLieu({ scene: scene && ({ ambiance: 'exterieur', ...scene } as Scene), travelPlan, gameTime: 0, ...reste } as EtatDeLaMeteo);

describe('meteoDuLieu — le temps et la visibilité du lieu, chacun replié seul', () => {
  it('hors voyage : ceux que la scène authore', () => {
    expect(lieu({ meteo: { temps: { id: 'pluie' }, visibilite: { id: 'brume' } } })).toEqual({ ...temps('pluie'), subi: { temps: 'pluie' }, visibilite: 'brume' });
  });
  it('rien d’authoré ni de voyage : aucun axe', () => {
    expect(lieu({})).toEqual({});
    expect(lieu(null)).toEqual({});
  });
  it('un jour de voyage terrestre pose son temps et laisse la visibilité authorée', () => {
    expect(lieu({ meteo: { temps: { id: 'pluie' }, visibilite: { id: 'brouillard' } } }, voyageSous('neige'))).toEqual({ ...temps('neige'), subi: { temps: 'neige' }, visibilite: 'brouillard' });
  });
  it('en intérieur, le lieu n’a ni temps ni visibilité, jour de voyage compris', () => {
    expect(lieu({ ambiance: 'interieur', meteo: { temps: { id: 'pluie' }, visibilite: { id: 'brume' } } }, voyageSous('blizzard'))).toEqual({});
  });
});

describe('meteoDuLieu — la mer, d’une scène ou d’un jour de traversée (MDG 63 l.3-87)', () => {
  const TEMPETE = { precipitations: { id: 'tres-abondantes' }, temperature: { id: 'froide' }, visibilite: { id: 'brume' }, vent: { id: 'vent-violent' } } as const;
  const JOUR = { precipitations: 'aucune', temperature: 'mediane', visibilite: 'degage', vent: 'legere-brise' } as const;
  const AU_JOUR = { ...JOUR, subi: { precipitations: 'aucune', vent: 'legere-brise' } };
  it('hors d’un voyage, une scène navale pose ses quatre axes, et ses précipitations pèsent sur le pont (MDG 63 l.26)', () => {
    expect(lieu({ meteo: TEMPETE })).toEqual({ ...cielPose(TEMPETE), subi: { precipitations: 'tres-abondantes', vent: 'vent-violent' } });
  });
  it('un temps dit déjà ce qui en tombe : les précipitations écrites avec lui ne s’y ajoutent pas', () => {
    expect(lieu({ meteo: { temps: { id: 'pluie' }, precipitations: { id: 'abondantes' } } })).toEqual({ ...temps('pluie'), subi: { temps: 'pluie' } });
  });
  it('la scène du port de départ ne dit rien du ciel d’un jour de mer', () => {
    expect(lieu({ meteo: { ...TEMPETE, temps: { id: 'neige' } } }, { sea: { weather: JOUR } })).toEqual(AU_JOUR);
  });
  it('embarqué depuis un intérieur, le groupe est sous le ciel de la mer', () => {
    expect(lieu({ ambiance: 'interieur' }, { sea: { weather: JOUR } })).toEqual(AU_JOUR);
  });
  it('la scène qu’ouvre une traversée interrompue prime sur le jour, axe par axe', () => {
    expect(lieu({ meteo: { visibilite: { id: 'brouillard' }, vent: { id: 'vent-violent' } } }, { sea: { weather: JOUR }, interrupted: true }))
      .toEqual({ ...JOUR, visibilite: 'brouillard', vent: 'vent-violent', subi: { precipitations: 'aucune', vent: 'vent-violent' } });
  });
});

describe('meteoDuLieu — le temps subi (`subi`) : à son créneau, et sans abri d’Étape ; Lustria 83 l.48, l.72', () => {
  const catalogue = catalogueSousLesTempsDeTest();
  const etape = (...issues: [StageOutcome, boolean][]) => ({
    stage: { weather: 'pluie', results: issues.map(([stageOutcome, success]) => ({ activityId: 'x', actorId: 'h', success, sl: 0, stageOutcome })) },
  });
  it('un temps à créneau reste le temps du lieu et ne pénalise qu’à ses heures, de la borne ouvrante à la borne fermante exclue', () => {
    const subi = (heure: number) => lieu({ meteo: { temps: { id: 'brume-du-matin' as never } } }, null, { catalogue, gameTime: heure * 60 });
    expect([4.9, 5, 8.9, 9, 14].map(subi).map((m) => [m.temps, m.subi?.temps, m.visibiliteM])).toEqual([
      ['brume-du-matin', undefined, undefined], ['brume-du-matin', 'brume-du-matin', 7], ['brume-du-matin', 'brume-du-matin', 7], ['brume-du-matin', undefined, undefined], ['brume-du-matin', undefined, undefined],
    ]);
  });
  it('une Étape sous un temps à créneau le subit à toute heure', () => {
    const plan = { ...voyageSous('brume-du-matin' as never), stage: { weather: 'brume-du-matin', results: [] } };
    expect(lieu({}, plan, { catalogue, gameTime: 14 * 60 })).toEqual({ temps: 'brume-du-matin', subi: { temps: 'brume-du-matin' }, visibiliteM: 7 });
  });
  it('un abri trouvé à l’Étape lève les pénalités de son temps ; un Test raté ou une autre issue, non', () => {
    const sous = (...issues: [StageOutcome, boolean][]) => lieu({}, { ...voyageSous('pluie'), ...etape(...issues) }).subi?.temps;
    expect([sous(['abri', true]), sous(['abri', false]), sous(['suppressExposure', true]), sous()]).toEqual([undefined, 'pluie', 'pluie', 'pluie']);
  });
  it('au tour de campagne, le temps est celui de l’Étape de la compagnie du groupe', () => {
    const tour = (...issues: [StageOutcome, boolean][]) => lieu({ meteo: { temps: { id: 'neige' } } }, null, { compagnieDuGroupe: 'c' as never, tourDeCampagne: { trajets: { c: etape(...issues), d: { stage: { weather: 'blizzard', results: [] } } } } as never });
    expect([tour(), tour(['abri', true])]).toEqual([{ ...temps('pluie'), subi: { temps: 'pluie' } }, temps('pluie')]);
  });
  it('un héros subit le temps de l’Étape de sa compagnie, celui de la scène ne vaut que pour le groupe, aucun en geôle', () => {
    const etat = {
      scene: { ambiance: 'exterieur', meteo: { temps: { id: 'neige' } } }, travelPlan: null, gameTime: 0, compagnieDuGroupe: 'c',
      party: [{ id: 'engage' }], possessions: [], detenus: [{ heros: { id: 'detenu' }, compagnie: 'c' }],
      compagnies: [{ id: 'd', reserve: [{ heros: { id: 'en-route' } }] }, { id: 'e', reserve: [{ heros: { id: 'au-bourg' } }] }],
      tourDeCampagne: { trajets: { d: etape() } },
    } as unknown as Parameters<typeof cielSubiPar>[0];
    expect(['engage', 'en-route', 'au-bourg', 'detenu'].map((id) => cielSubiPar(etat, id))).toEqual([{ temps: 'neige' }, { temps: 'pluie' }, undefined, undefined]);
  });

  it('ce qui tombe frappe le pont, pas qui dort à bord (MDG 63 l.26)', () => {
    const nuit = (lodging?: string) => ({
      scene: null, gameTime: 0, party: [{ id: 'h' }], possessions: [], travelPlan: { sea: { weather: { precipitations: 'abondantes', vent: 'fort' } } },
      ...(lodging ? { pendingRest: { perHero: { h: { lodging } } } } : {}),
    }) as unknown as Parameters<typeof cielSubiPar>[0];
    expect([nuit(), nuit('dehors'), nuit('bord')].map((etat) => Object.keys(cielSubiPar(etat, 'h') ?? {}))).toEqual([['precipitations', 'vent'], ['precipitations', 'vent'], ['vent']]);
  });
});
