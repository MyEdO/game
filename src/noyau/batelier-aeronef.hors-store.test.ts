/** Qui mène une barge et qui mène un aéronef : LDB 09 l.569 ; DPG 21 l.31-33 */
import { describe, expect, it } from 'vitest';
import { hasBatelier } from './etatDeLaDescente';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from '../engine/competencesDeTest.testkit';
import type { Combatant } from '../engine/types';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

const cat = catalogueDeTest(LIVRE_DES_COMPETENCES);
const marin = (spec: string) => combattantDeTest({ skills: [{ id: 'voile', spec, characteristic: 'agilite', advances: 10 }] });
const BARGE = { id: 'voile', spec: 'chaland' };
const BALLON = { id: 'voile', spec: 'aeronef' };

describe('le batelier d’une barge et d’un ballon', () => {
  it('l’aéronaute mène le ballon, pas la barge ; le marin mène la barge, pas le ballon', () => {
    const mene = (spec: string) => [BARGE, BALLON].map((competence) => hasBatelier([marin(spec)], competence, cat));
    expect([mene('aeronef'), mene('caravelle')]).toEqual([[false, true], [true, false]]);
  });
  it('une Voile rendue de Base ne fait pas de l’aéronaute un marin', () => {
    const deBase = { ...marin('aeronef'), activeEffects: [{ label: 'effet', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'competenceDeBase', skill: { id: 'voile' } }] }] } as unknown as Combatant;
    expect([BARGE, BALLON].map((competence) => hasBatelier([deBase], competence, cat))).toEqual([false, true]);
  });
});
