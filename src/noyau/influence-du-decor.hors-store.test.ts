/** L'Influence corruptrice d'un décor, de la proximité au Test de fin de rencontre. LDB 19 l.40 ; MyEdO/game#5215 */
import { beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import type { Pt } from './monde/path';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { castNearCorruption } from './combat/contagionsDeFin';
import { openCombatEndCascade } from './combat/finDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const g = () => banc.getState();
const combattant = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;

/** Une rencontre dont la scène porte le décor `id` en (10, 10) à l'étage `z` ; le tour est à son premier combattant. */
function rencontreAupresDe(id: string, z = 0): { heros: Combatant; second: Combatant; ennemi: Combatant } {
  const party = groupeDeScenario(idsDeTest, ['soldat', 'tueur']);
  const scene = testScene();
  scene.entities.push({ id: 'le-decor', kind: 'prop', decor: { id }, pos: { x: 10, y: 10 }, z });
  banc.setState({ party });
  g().lancerLaScene(scene);
  g().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const [heros, second] = party.map((h) => combattant(h.id));
  const ennemis = g().battle!.combatants.filter((c) => c.camp === 'ennemis');
  ennemis.forEach((e, i) => { e.traits = []; e.pos = { x: 18, y: 3 + i }; });
  const [ennemi] = ennemis;
  second.pos = { x: 3, y: 3 };
  const order = [second.id, heros.id, ennemi.id];
  banc.setState({ battle: { ...g().battle!, order, baseOrder: order, turn: 0 }, pendingCascade: null, suspendedCascades: [] });
  return { heros, second, ennemi };
}

/** Le tour du héros s'ouvre alors qu'il se tient en `pos`. */
function commenceSonTourEn(heros: Combatant, pos: Pt): void {
  heros.pos = pos;
  advanceTurn(banc.getState, banc.setState);
  expect(g().battle!.order[g().battle!.turn]).toBe(heros.id);
}

/** Les Tests d'Exposition de fin de rencontre, porteur et Degré. */
const expositions = () => (g().pendingCascade?.participants ?? [])
  .filter((s) => s.kind === 'expositionALaCorruption')
  .flatMap((s) => (s.participants ?? []).map((r) => [r.id, s.meta?.niveau]));

const BLOC = 'bloc-de-malepierre';

describe('le décor qui porte un Degré d’Exposition (LDB 19 l.40)', () => {
  it.each([
    ['sur une case voisine', { x: 11, y: 11 }],
    ['sur sa case', { x: 10, y: 10 }],
  ])('commencer son tour %s vaut un Test au Degré du décor, à la fin de la rencontre', (_, pos) => {
    const { heros } = rencontreAupresDe(BLOC);
    commenceSonTourEn(heros, pos);
    expect(expositions(), 'rien ne se joue pendant la rencontre').toEqual([]);
    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    expect(expositions()).toEqual([[heros.id, 'mineure']]);
    expect(combattant(heros.id).corruptionExposure, 'le marqueur est consommé').toBeUndefined();
  });

  it('au contact du décor ET face à un porteur de Corruption modérée, un seul Test, au Degré le plus fort', () => {
    const { heros, second, ennemi } = rencontreAupresDe(BLOC);
    ennemi.traits = [{ id: 'corruption', arg: 'moderee' }] as Combatant['traits'];
    commenceSonTourEn(heros, { x: 11, y: 10 });
    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    expect(expositions()).toEqual([[heros.id, 'moderee'], [second.id, 'moderee']]);
  });

  it.each([
    ['à deux cases', BLOC, { x: 12, y: 10 }, 0],
    ['à un autre étage', BLOC, { x: 11, y: 10 }, 1],
    ['près d’un décor sans Degré', 'tonneau', { x: 11, y: 10 }, 0],
  ])('commencer son tour %s n’expose pas', (_, decor, pos, z) => {
    const { heros } = rencontreAupresDe(decor, z);
    commenceSonTourEn(heros, pos);
    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    expect(expositions()).toEqual([]);
  });

  it('s’en approcher pendant son tour, sans y commencer le suivant, n’expose pas', () => {
    const { heros } = rencontreAupresDe(BLOC);
    commenceSonTourEn(heros, { x: 8, y: 10 });
    g().cliquerLaCase({ x: 9, y: 10 }, undefined, { confirm: true });
    expect(combattant(heros.id).pos).toMatchObject({ x: 9, y: 10 });
    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    expect(expositions()).toEqual([]);
  });

  it('un Sort lancé dans sa scène l’est à proximité d’une Influence corruptrice (LDB 46 l.92)', () => {
    expect(castNearCorruption(g, rencontreAupresDe('tonneau').heros)).toBe(false);
    expect(castNearCorruption(g, rencontreAupresDe(BLOC).heros)).toBe(true);
  });
});
