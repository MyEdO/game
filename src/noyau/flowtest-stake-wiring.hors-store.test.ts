import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { resolveStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { runFlow } from './effets/effets';
import { EMPTY_FLOW, testFlow } from '../engine/flowCore';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { combatStakeRef, findSpellById } from '../data';
import { routeTriggeredTest } from './combat/testsSubis';
import { type Scene } from './monde/scene';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * CÂBLAGE de l'ENJEU sur la voie `runFlow` (#1117) — la SECONDE porte d'un `FlowTest`, à côté de
 * `runCombatFlow` : `openSkillTest` (`effets/testDuFlux.ts`) bâtit lui-même l'étape qui lance, donc c'est
 * LUI qui doit faire descendre `FlowTest.stake` jusqu'à elle. Sans ce transport, un enjeu authoré au
 * site est une donnée MORTE : le cliquet le voit posé, le joueur ne le lit jamais.
 *
 * Mesuré sur le CHEMIN RÉEL : `runFlow` → `openSkillTest` → `pendingCascade.steps[0]`, l'étape que
 * `CascadeModal` rend (`cur.stake` → `StakeNote`/`StakeRule`), et le texte est celui que `resolveStake`
 * produit — trous remplis par les valeurs du producteur.
 */
const hero = (): Combatant => (blessuresSurLeProfil({
  id: 'h1', name: 'Grimpeur', camp: 'groupe',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 40, agilite: 35, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4,
  skills: [{ id: 'escalade', characteristic: 'force', advances: 0 }], talents: [], weapons: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
}) as unknown as Combatant);

/** Falaise de 4 m (patron `climbMove.test.ts`) : pied en (2,1) à 0 m, sommet (2,0) à 4 m, arête N
 *  grimpable en `surface` — la hauteur RÉELLE du décor fait l'enjeu. */
function cliff(): Scene {
  const s = emptyScene('scene-test', 4, 4);
  const h = new Array(4 * 4).fill(0) as number[];
  h[0 * 4 + 2] = 4;
  s.layers[0].height = h;
  s.walls = [{ x: 2, y: 1, side: 'N', climb: { kind: 'surface' } }];
  return s;
}

/** L'étape qui LANCE d'une cascade fraîche (`startCascade` la pose en `participants[0]`). */
const firstStep = () => banc.getState().pendingCascade!.participants[0];

describe('l’enjeu d’un `FlowTest` DESCEND jusqu’à l’étape qui lance, voie `runFlow` (#1117)', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingCascade: null, party: [hero()] }); });

  it('`openSkillTest` transporte `spec.stake` jusqu’à l’étape de la cascade', () => {
    const stake = combatStakeRef('escalade-test', { values: { metres: 4 } });
    runFlow(banc.getState, banc.setState, testFlow<Effect>({ skill: { id: 'escalade' }, stake, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const step = firstStep();
    expect(step.stake, 'étape muette : le joueur ne saurait pas ce que ce jet met en jeu').toEqual(stake);
    expect(resolveStake(step.stake!, catalogueDuProcessus()).text).toContain('4 m de chute');
    expect(resolveStake(step.stake!, catalogueDuProcessus()).rule).toEqual({ category: 'skills', id: 'escalade' });
  });

  it('sans enjeu déclaré NI porteur, l’étape dit celui du Test simple (LDB 12 l.7-15)', () => {
    runFlow(banc.getState, banc.setState, testFlow<Effect>({ skill: { id: 'escalade' }, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect(firstStep().stake).toEqual({ key: { dataset: 'flux', kind: 'test-simple' } });
  });

  /**
   * LES DEUX ÉTAGES du contrat (#1262 V2 L6d, arbitrage user 2026-08-12 : « Le socle dérive l'enjeu de
   * l'entité porteuse […]. Un auteur PEUT toujours surcharger par un texte authoré. ») — mesurés sur le
   * CHEMIN RÉEL du Test déclenché (`routeTriggeredTest` → l'étape qui lance), pas sur la fonction pure :
   *  · étage 2 — un `FlowTest` de DONNÉE, muet, exigé par une entité : l'étape dit « ce qui se joue »
   *    en NOMMANT cette entité, et son renvoi Codex vise SA fiche ;
   *  · étage 1 — le même jet, déclaré : l'enjeu déclaré PRIME, le porteur ne le recouvre pas.
   */
  it('étage 2 : un jet MUET exigé par une entité DÉRIVE son enjeu du porteur, jusqu’à l’étape', () => {
    routeTriggeredTest(banc.getState, banc.setState, banc.getState().party[0], banc.getState().party[0],
      testFlow<Effect>({ skill: { id: 'escalade' }, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW), { auteurId: null, idNeuf: idsDeTest, source: { kind: 'sort', id: 'chute' } });
    const stake = firstStep().stake;
    expect(stake, 'jet muet : le porteur n’a pas été lu').toBeTruthy();
    const resolu = resolveStake(stake!, catalogueDuProcessus());
    expect(resolu.text, 'l’enjeu doit NOMMER l’entité porteuse').toContain(findSpellById('chute')!.label);
    expect(resolu.rule, 'le renvoi Codex vise la fiche de l’entité').toEqual({ category: 'spells', id: 'chute' });
  });

  it('étage 1 : l’enjeu DÉCLARÉ prime — la dérivation ne recouvre jamais l’auteur', () => {
    const stake = combatStakeRef('escalade-test', { values: { metres: 4 } });
    routeTriggeredTest(banc.getState, banc.setState, banc.getState().party[0], banc.getState().party[0],
      testFlow<Effect>({ skill: { id: 'escalade' }, stake, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW), { auteurId: null, idNeuf: idsDeTest, source: { kind: 'sort', id: 'chute' } });
    expect(firstStep().stake).toEqual(stake);
  });

  /**
   * ENJEU AUTHORÉ (#1262 V2 L6c, arbitrage user 2026-08-12) — la forme que porte un Flow de DOCUMENT :
   * le texte voyage avec la scène, et il descend par le MÊME transport que la référence de dataset,
   * jusqu'à la MÊME zone de la fenêtre (`resolveStake`, porte unique). Le transport n'invente toujours
   * rien : ce qui s'affiche est mot pour mot ce que l'auteur a écrit.
   */
  it('un enjeu AUTHORÉ par le document descend jusqu’à l’étape et se résout tel qu’écrit', () => {
    const stake = { authored: 'Franchir la corniche sans tomber : sinon la chute, et l’alerte donnée.' };
    runFlow(banc.getState, banc.setState, testFlow<Effect>({ skill: { id: 'escalade' }, stake, drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const step = firstStep();
    expect(step.stake).toEqual(stake);
    expect(resolveStake(step.stake!, catalogueDuProcessus()).text).toBe(stake.authored);
    expect(resolveStake(step.stake!, catalogueDuProcessus()).rule, 'un document ne renvoie à aucune fiche Codex').toBeUndefined();
  });

  it('FAIL-CLOSED : un enjeu authoré VIDE jette au lieu d’afficher un blanc', () => {
    expect(() => resolveStake({ authored: '   ' }, catalogueDuProcessus())).toThrow(/enjeu vide/);
  });

  it('en descente, l’enjeu d’Escalade annonce le seuil, la hauteur et le retour à l’appui sur les autres échecs', () => {
    banc.setState({ scene: cliff(), mode: 'exploration', partyPos: { x: 2, y: 0 } });
    banc.getState().franchirLArete({ x: 2, y: 1 }, 'escalade');
    const resolu = resolveStake(firstStep().stake!, catalogueDuProcessus());
    expect(resolu.text).toContain('−4 DR ou moins ou une Maladresse entraîne 4 m de chute');
    expect(resolu.text).toContain('Sur les autres échecs, vous restez à votre point de départ');
    expect(resolu.rule).toEqual({ category: 'skills', id: 'escalade' });
  });
});
