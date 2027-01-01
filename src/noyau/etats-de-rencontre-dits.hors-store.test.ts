/**
 * Les États qu'une rencontre purge à l'entrée et à la sortie sont dits, chacun tout entier, avant leurs suites (#6842).
 * LDB 18 l.15, l.53
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { finalizeBattle } from './combat/victoire';
import { seedBattleRng } from './battleRng';
import { createHero } from '../engine/character';
import { poserLEtat } from '../engine/poseDesEtats';
import { projeterLesEtats } from '../engine/conditions';
import { poserLElan } from '../engine/elan';
import { faitsDe, type FaitApplique } from '../engine/faits';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { declarerLesSorties } from '../engine/sortiesDeTest.testkit';
import { inBattleId } from './monde/combatants';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import { COND } from '../engine/etatsNommes';

declarerLesSorties({ [COND.sonne]: [{ op: 'condition', id: { id: COND.extenue } }] });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const heros = (): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  projeterLesEtats(h, []);
  return h;
};
/** Les faits d'État de `id` parmi `faits`. */
const etatsDe = (faits: readonly FaitApplique[], id: string) => faits.flatMap((f) => (f.genre === 'etat' && f.cible === id ? [f] : []));
const sonnePurge = (id: string) => [
  { genre: 'etat', cible: id, camp: 'groupe', id: COND.sonne, valeur: -1, tous: true },
  { genre: 'etat', cible: id, camp: 'groupe', id: COND.extenue, valeur: 1 },
];

function lancer(h: Combatant): void {
  banc.setState({ battle: null, party: [h], pendingCascade: null, pendingRoundStart: null, journal: [] });
  banc.getState().lancerLaScene(testScene());
  seedBattleRng(777);
  banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
  banc.abandonner();
}

describe('les États de rencontre purgés sont dits (LDB 18 l.15, l.53)', () => {
  it('un héros Sonné qui entre en combat : le journal d’ouverture dit la purge, puis sa suite', () => {
    const h = heros();
    poserLEtat(h, COND.sonne, 1, banc.getState().catalogue);
    lancer(h);
    expect(etatsDe(faitsDe(banc.getState().battle!.log.map((e) => e.entree)), h.id)).toEqual(sonnePurge(h.id));
  });

  it('un héros Sonné à 2 Avantages en fin de combat : la purge, puis sa suite, sans l’élan d’une copie qui ne sort pas', () => {
    const h = heros();
    lancer(h);
    const c = inBattleId(banc.getState().battle, h.id)!;
    poserLEtat(c, COND.sonne, 1, banc.getState().catalogue);
    poserLElan(c, 2);
    const entrees = capterLesEntrees(banc);
    finalizeBattle(() => banc.getState(), banc.setState);
    expect(faitsDe(entrees).filter((f) => (f.genre === 'etat' || f.genre === 'avantage') && f.cible === h.id)).toEqual(sonnePurge(h.id));
  });
});
