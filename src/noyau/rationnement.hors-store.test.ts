/**
 * DES VIVRES ASSURÉS POUR L'AVENTURE (Rationing, MyEdO/game#5480 lot E-b) : l'Activité pose à la clôture de l'interlude
 * l'effet « vivres assurés » pour l'aventure qui suit ; tant qu'un membre du groupe le porte, l'entretien du jour nourrit
 * et désaltère tout le groupe sans rien prendre aux sacs. Lustria 88 l.62-68 ; LDB 18 l.337-342
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeLaColonie, colon, colonieDeBanc, GRENIER, RATIONNEMENT } from './colonie-lustrienne.testkit';
import { clore, pratiquer } from './interlude.testkit';
import { runDailyUpkeep } from './upkeep';
import { hasActiveFlag } from '../engine/activeFlags';
import { dayIndex } from '../engine/clock';
import type { Banc } from './banc.testkit';
import { applyOps } from '../engine/ops';
import { battleRng } from './battleRng';

/** Le banc de deux colons, `rationne` : le premier a pratiqué le rationnement ; l'interlude clos, l'eau rare, `preparer`
 *  joué, un jour d'entretien passé. Le repos de clôture est nourri (`argent-a-gaspiller`). */
function apresUnJour(rationne: boolean, preparer: (banc: Banc) => void = () => {}): Banc {
  const banc = colonieDeBanc({ sortes: [GRENIER], party: [colon('colon'), colon('compagnon')], regles: { 'argent-a-gaspiller': true, 'penurie-d-eau': false }, interlude: true });
  if (rationne) pratiquer(banc.getState, 'colon', RATIONNEMENT);
  clore(banc);
  banc.recomposer(catalogueDeLaColonie({ 'penurie-d-eau': true }));
  preparer(banc);
  banc.setState({ lastUpkeepDay: dayIndex(banc.getState().gameTime) - 1, lastNightDay: -1, pendingCascade: null });
  runDailyUpkeep(banc.getState, banc.setState, { onDeferTest: () => {}, onContagion: () => {} });
  return banc;
}
/** Faim et soif installées de chaque membre du groupe. */
const privations = (banc: Banc) => banc.getState().party.map((h) => [(h.hunger?.days ?? 0) > 0, (h.thirst?.days ?? 0) > 0]);

describe('Rationnement (Lustria 88 l.62-68)', () => {
  it('pose les vivres assurés pour l’aventure à la clôture de l’interlude', () => {
    const banc = colonieDeBanc({ sortes: [GRENIER], interlude: true });
    pratiquer(banc.getState, 'colon', RATIONNEMENT);
    const avant = hasActiveFlag(banc.getState().party[0], 'vivresAssures');
    clore(banc);
    expect([avant, hasActiveFlag(banc.getState().party[0], 'vivresAssures')]).toEqual([false, true]);
  });

  it('nourrit et désaltère tout le groupe, sacs vides et eau rare ; sans eux, faim et soif s’installent', () => {
    expect([privations(apresUnJour(true)), privations(apresUnJour(false))]).toEqual([[[false, false], [false, false]], [[true, true], [true, true]]]);
  });

  it('l’eau trouvée pour des jours désaltère tout le groupe, sans le nourrir ; LSS 36 l.15', () => {
    const banc = apresUnJour(false, ({ getState: get }) => applyOps(get().party[1], [{ op: 'vivresAssures', eauSeule: true, durationDays: 2 }], { rng: battleRng(), idNeuf: get().forgerUnId, auteurId: null, now: get().gameTime }));
    expect(privations(banc)).toEqual([[true, false], [true, false]]);
  });
});
