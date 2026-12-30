/** Un Sort que deux lanceurs unissent au même Round, chacun à son Domaine et à son NI. VDM 98 l.35-45, VDM 99 l.3-5 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { castingNumberOf } from '../engine/magic';
import { effectiveChar } from '../engine/characteristics';
import type { Combatant } from '../engine/types';
import { buildAiInput } from './combat/vueIA';
import { refusDuLancer } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { cat, finDuRound, lancer, loin, lu, ouvrir, pion } from './sortsJoues.testkit';

const SORT = 'peau-d-ecorce-et-d-os';
const magister = (id: string, domaine: string, fm: number, x: number): Combatant => pion(id, 'groupe', x, {
  spells: [SORT], talents: [{ talentId: 'magie-des-arcanes', times: 1, spec: domaine }] as never,
  characteristics: { 'force-mentale': fm, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40 } as never,
});
const banc = () => ouvrir('4e', [magister('vie', 'vie', 30, 5), magister('bete', 'bete', 50, 6), magister('vie2', 'vie', 40, 7), loin()]);
type Banc = ReturnType<typeof banc>;
const endurance = (b: Banc, id: string) => effectiveChar(lu(b, id), 'endurance', cat(b));
const refus = (b: Banc, de: string, sur: string) => refusDuLancer(b.getState(), lu(b, de), lu(b, sur), entreeDe('spells', SORT, cat(b))!)?.motif;
const ni = (b: Banc, id: string) => castingNumberOf(effectiveSpellOf({ spellId: SORT }, lu(b, id), cat(b))!, { }, [], lu(b, id), cat(b));

describe('Peau d’écorce et d’os (VDM 98 l.35-45, VDM 99 l.3-5)', () => {
  it('chaque lanceur l’incante au NI de son Vent', () => {
    const b = banc();
    expect([ni(b, 'vie'), ni(b, 'bete')]).toEqual([1, 3]);
  });

  it('une part seule reste sans effet, et la suivante du même Vent aussi', () => {
    const b = banc();
    lancer(b, SORT, { auteur: 'vie', sur: ['vie'] });
    lancer(b, SORT, { auteur: 'vie2', sur: ['vie2'] });
    expect(['vie', 'vie2'].map((id) => endurance(b, id))).toEqual([30, 30]);
  });

  it('les deux parts au même Round durcissent l’un des deux lanceurs, pour la Durée du plus fort', () => {
    const b = banc();
    lancer(b, SORT, { auteur: 'bete', sur: ['bete'] });
    expect(refus(b, 'vie', 'bete')).toBeUndefined();
    expect(refus(b, 'vie', 'vie2')).toBe('sortDeDeuxLanceurs');
    lancer(b, SORT, { auteur: 'vie', sur: ['bete'] });
    expect([endurance(b, 'vie'), endurance(b, 'bete')]).toEqual([30, 50]);
    expect(lu(b, 'bete').activeEffects?.find((e) => e.sourceSpellId === SORT)?.duration).toEqual({ scale: 'rounds', left: 5 });
    lancer(b, SORT, { auteur: 'vie2', sur: ['vie2'] });
    expect(endurance(b, 'vie2')).toBe(30);
  });

  it('la part se perd à la fin du Round', () => {
    const b = banc();
    lancer(b, SORT, { auteur: 'bete', sur: ['bete'] });
    finDuRound(b);
    lancer(b, SORT, { auteur: 'vie', sur: ['vie'] });
    expect([endurance(b, 'vie'), endurance(b, 'bete')]).toEqual([30, 30]);
  });

  it('l’IA ne lance sa part que pour finir celle d’un autre', () => {
    const b = banc();
    const offert = () => buildAiInput(lu(b, 'vie'), b.getState).spells.some((s) => s.id === SORT);
    expect(offert()).toBe(false);
    lancer(b, SORT, { auteur: 'bete', sur: ['bete'] });
    expect(offert()).toBe(true);
  });
});
