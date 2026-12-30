/**
 * LE DESTIN D'UN COMBATTANT QUE L'IA CONDUIT (#5252) : un héros adverse mourant garde son Destin (LDB 17 l.9, l.29) ; la
 * décision de le dépenser ne se pose à aucun siège, même en cadence manuelle : l'IA la tranche par le choix de
 * l'Auto-combat (`tickCombatAuto`), et il survit hors de la rencontre (LDB 17 l.31).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { buildScene } from './mapSpec';
import { resolveRoundBoundary } from './combat/passageDuTour';
import { limiteDeCritiques, poserLEtat } from '../engine/poseDesEtats';
import { cadence } from '../engine/cadence';
import type { Scene } from './index';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

/** Une clairière dont la rencontre `duel` ancre son adversaire au point d'entrée `adverse`. */
function clairiere(): Scene {
  const s = buildScene({ id: 'clairiere', label: 'Clairière', size: [12, 8], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour', entryPoints: { adverse: [9, 2] }, encounters: [{ id: 'duel' }] });
  return { ...s, encounters: s.encounters.map((e) => ({ ...e, adversaire: { id: 'adverse' } })) };
}

describe('#5252 — le Destin d’un héros adverse se tranche sans siège', () => {
  it('en cadence manuelle, le héros adverse mourant dépense son Destin et quitte la rencontre vivant', () => {
    const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 1 } });
    const get = banc.getState;
    const { candidats } = deuxCompagnies(get);
    get().recruterLeHeros(engage('b1'));
    get().recruterLeHeros(engage('c1'), candidats);
    get().lancerLaScene(clairiere());
    get().lancerLeCombat('duel', undefined, { camps: { adverses: [[{ compagnie: candidats, membres: ['c1'] }]] } });
    banc.abandonner();
    expect(cadence()).toBe('manuel');
    const membre = () => get().battle!.combatants.find((c) => c.id === 'c1')!;
    const destin = membre().fate!;
    expect(destin, 'le membre n’a pas de Destin à dépenser').toBeGreaterThan(0);
    // LDB 18 l.34 : Inconscient, 0 Blessure, plus de Blessures critiques que son Bonus d'Endurance.
    const c1 = membre();
    poserLesBlessures(c1, { ...c1.wounds, current: 0 });
    c1.criticalWounds = limiteDeCritiques(c1) + 1;
    poserLEtat(c1, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    resolveRoundBoundary(get, banc.setState);
    expect(get().pendingFateSave).toMatchObject({ heroId: 'c1', source: 'slow' });
    banc.jusquA((s) => !s.pendingFateSave, 20);
    expect(get().pendingFateSave, 'le Destin du héros adverse attend un siège').toBeNull();
    expect([membre().fate, !!membre().dead, membre().outOfRencontre]).toEqual([destin - 1, false, true]);
  });
});
