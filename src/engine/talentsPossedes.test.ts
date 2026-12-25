/**
 * Un symptôme déclaré suspend les Talents que son passif `suppressTalents` nomme, tant qu'il dure : la porte de
 * possession `effectiveTalents` ne les rend plus. En incubation, sous suspension du symptôme ou sans le passif (cœur 4e
 * de la fixture), elle les rend. CRB 039 l.187
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Coeur } from './modeleDeProgression';
import { combattantDeTest } from './combattantDeTest.testkit';
import { suspendSymptom, type Disease } from './disease';
import { effectiveTalents } from './talentsPossedes';

type Symptome = NonNullable<LivreDeTest['symptoms.json']>[number];

const TALENT = 'sens-de-fixture';
const SYMPTOME = {
  id: 'malaise-de-fixture', type: 'symptoms', label: 'Malaise de fixture', desc: 'Symptôme de fixture.', source: sourceDuCoeur('4e'),
  variants: [{
    when: { coeur: '5e' }, source: sourceDuCoeur('5e'),
    passive: [{ op: 'suppressTalents', talents: [{ id: TALENT }] }],
    passiveBySeverity: null, effects: null, onTick: null, aLaFin: null, visiblePassive: null, visibleLocations: null, capabilities: null,
  }],
} as unknown as Symptome;

const sous = (coeur: Coeur) => catalogueAvec({ 'symptoms.json': [SYMPTOME] }, { ...catalogueDuProcessus().composition, coeur });
const maladie = (phase: Disease['phase']): Disease =>
  ({ id: 'maladie-de-fixture', phase, minutesLeft: 100, durationMinutes: 100, symptoms: [{ symptomId: SYMPTOME.id }] });
const possede = (coeur: Coeur, phase: Disease['phase'], suspendu = false): boolean => {
  const c = combattantDeTest({ talents: [{ talentId: TALENT, spec: 'Vue', times: 1 }], diseases: [maladie(phase)] });
  if (suspendu) suspendSymptom(c, SYMPTOME.id, { scale: 'rounds', left: 3 }, 'Remède');
  return effectiveTalents(c, sous(coeur)).some((t) => t.talentId === TALENT);
};

describe('Talents suspendus par un symptôme déclaré (CRB 039 l.187)', () => {
  it('déclaré sous le cœur qui porte le passif : le Talent n’est plus possédé', () => {
    expect(possede('5e', 'active')).toBe(false);
  });
  it('en incubation, le Talent reste possédé', () => {
    expect(possede('5e', 'incubation')).toBe(true);
  });
  it('le symptôme suspendu ne suspend plus rien', () => {
    expect(possede('5e', 'active', true)).toBe(true);
  });
  it('sans le passif (cœur 4e de la fixture), le Talent reste possédé', () => {
    expect(possede('4e', 'active')).toBe(true);
  });
});

describe('un Talent octroyé qui s’ajoute (`grantTalent.sAjoute`, DPG 34 l.45)', () => {
  const PLAFONNE = 'talent-plafonne-7464';
  const source = { book: 'guide-des-nains', page: 1 };
  const avec = catalogueAvec({
    'talents.json': [{ id: PLAFONNE, type: 'talents', label: 'Talent plafonné', max: 2, desc: 'Talent de fixture.', source }] as never,
    'qualities.json': [true, undefined].map((sAjoute) => ({
      id: sAjoute ? 'ajoute-7464' : 'octroie-7464', type: 'qualities', label: 'Qualité', polarite: 'atout', subType: 'objet', desc: 'Qualité de fixture.', source,
      capabilities: { repetable: true }, passive: [{ op: 'grantTalent', talent: { id: PLAFONNE }, ...(sAjoute ? { sAjoute } : {}) }],
    })) as never,
  });
  const niveau = (qualite: string, n: number, propres: number): number | undefined => {
    const bague = { uid: 'bague', label: 'Bague', kind: 'misc' as const, enc: 0, equipped: true, qualities: Array.from({ length: n }, () => ({ id: qualite })) };
    const c = combattantDeTest({ items: [bague], talents: propres ? [{ talentId: PLAFONNE, times: propres }] : [] });
    return effectiveTalents(c, avec).find((t) => t.talentId === PLAFONNE)?.times;
  };
  it('chaque exemplaire donne un Niveau de plus, au-delà du Maxi', () => {
    expect([niveau('ajoute-7464', 1, 0), niveau('ajoute-7464', 3, 0), niveau('ajoute-7464', 2, 2)]).toEqual([1, 3, 4]);
  });
  it('sans lui, l’octroi répété ne donne qu’un Niveau, et rien à qui a déjà le Talent', () => {
    expect([niveau('octroie-7464', 3, 0), niveau('octroie-7464', 3, 2)]).toEqual([1, 2]);
  });
});
