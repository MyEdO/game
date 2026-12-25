/** L'entente de deux factions, en fonctions pures (`src/engine/entente.ts`). MyEdO/game#7194 */
import { describe, expect, it } from 'vitest';
import { attitudeSchema } from '../data/schemas/grammaire/faction';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { MINUTES_PER_DAY } from './clock';
import type { EtatDeJauge } from './jauges';
import { attitudeDuScore, ententeComptee, ententeNotee, ententePosee, pireEntente, scoreDeLAttitude } from './entente';

const cat = catalogueDuProcessus();
const SEMAINE = 8 * MINUTES_PER_DAY;
const compte = (score: number, faits: Parameters<typeof ententeNotee>[1][], { d10 = 5, naturel = 60, plancher = 0, semaines = 1 } = {}) =>
  ententeComptee(faits.reduce<EtatDeJauge>((e, f) => ententeNotee(e, f, cat), { score, depuis: 0 }), { naturel, plancher }, semaines * SEMAINE, ({ n = 1 }) => n * d10, cat).score;

describe('l’attitude que dit une entente', () => {
  it('le milieu de chaque palier dit son attitude, son plus bas score aussi', () => {
    for (const a of attitudeSchema.options) expect([attitudeDuScore(scoreDeLAttitude(a, cat), cat), attitudeDuScore(pireEntente(a, cat), cat), attitudeDuScore(ententePosee(a, 0, cat).score, cat)]).toEqual([a, a, a]);
  });
});

describe('la semaine d’une entente', () => {
  it('des hommes combattus coûtent 1d10, un lieu pris 3d10, une victoire commune rend 1d10', () => {
    expect([compte(60, ['hommesCombattus']), compte(60, ['lieuPris']), compte(60, ['combatCommun'])]).toEqual([55, 45, 65]);
  });

  it('sans rien de neuf, elle revient vers son naturel, sans le passer', () => {
    expect([compte(40, []), compte(58, []), compte(80, []), compte(62, []), compte(60, [])]).toEqual([45, 60, 75, 60, 60]);
    expect(compte(40, [], { semaines: 6 })).toBe(60);
  });

  it('les actes ne la font pas passer sous le plancher ; déjà dessous, elle y reste', () => {
    expect([compte(15, ['aCede'], { d10: 10 }), compte(15, ['aCede'], { d10: 10, plancher: 11 }), compte(8, ['aCede'], { d10: 5, plancher: 11 })]).toEqual([5, 11, 8]);
  });
});
