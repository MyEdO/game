/**
 * L'allure d'un déplacement (#5871) : chaque site qui résout une action la nomme sur le bus, la Course, la Charge et le
 * recul d'une arme Perturbante en `allure` de leur déplacement (`EVT.ANIM_MOVE`) ; une Marche n'en nomme aucune.
 */
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { effectiveMovement } from '../engine/encumbrance';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { poserLeRecul } from './combat/coup';
import { bus, EVT, type ChargeDeDeplacement } from './bus';
import type { Combatant } from '../engine/types';
import { avanceEtapeCascade } from './cascade.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';

let banc: Banc;
let deplacements: ChargeDeDeplacement[];
beforeEach(() => {
  banc = ouvrirLeBanc();
  deplacements = [];
  return bus.on(EVT.ANIM_MOVE, (p) => void deplacements.push(p));
});

/** Un héros à son tour en (6, 10), les ennemis loin de lui sauf `E`, à deux cases. */
function setup(): { H: Combatant; E: Combatant } {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 3 });
  banc.setState({ party: [hero] });
  banc.getState().ensemencerLeTirage(7);
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const [E, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
  autres.forEach((c, i) => { c.pos = { x: 20 + i, y: 20 }; c.dead = true; });
  H.pos = { x: 6, y: 10 };
  poserLElan(H, 0);
  E.pos = { x: 8, y: 10 };
  H.engagedWith = [];
  E.engagedWith = [];
  donnerUnTourNeuf(banc, H.id, { movedPreAction: false });
  deplacements = [];
  return { H, E };
}

describe('l’allure d’un déplacement, nommée par le site qui résout son action', () => {
  it('une Marche ne nomme aucune allure', () => {
    const { H } = setup();
    const dest = { x: H.pos!.x - 2, y: H.pos!.y };
    banc.getState().cliquerLaCase(dest);
    banc.getState().cliquerLaCase(dest);
    expect(deplacements.filter((d) => d.id === H.id).map((d) => d.allure)).toEqual([undefined]);
  });

  it('une Course : `course` (LDB 15 l.39-41)', () => {
    const { H } = setup();
    const M = effectiveMovement(H);
    const dest = { x: H.pos!.x - M - 2, y: H.pos!.y };
    banc.getState().ouvrirLaCourse(dest);
    expect(avanceEtapeCascade(banc.getState, () => 10)).toBe('course');
    expect(deplacements.filter((d) => d.id === H.id).map((d) => d.allure)).toEqual(['course']);
  });

  it('une Charge : `charge` (LDB 15 l.33-37)', () => {
    const { H, E } = setup();
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true, intentionId: 'charge' });
    banc.reprendreLesEnAttente();
    expect(attaqueEnCours(banc.getState())?.fromCharge).toBe(true);
    expect(deplacements.filter((d) => d.id === H.id).map((d) => d.allure)).toEqual(['charge']);
  });

  it('le recul d’une arme Perturbante : `repousse`, de la case quittée à celle du recul (LDB 62 l.270-272)', () => {
    const { E } = setup();
    const depart = { ...E.pos! }, dest = { x: depart.x + 1, y: depart.y };
    poserLeRecul(banc.getState, banc.setState, E, { dest, chemin: [dest] }, 'repousse');
    expect(deplacements).toEqual([{ id: E.id, path: [depart, dest], allure: 'repousse' }]);
  });
});
