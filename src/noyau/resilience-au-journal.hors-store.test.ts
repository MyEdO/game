import { describe, it, expect, afterEach } from 'vitest';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { ouvrirLeBanc, capterLesEntrees, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { runFlow } from './combatEffects';
import { EMPTY_FLOW, testFlow } from '../engine/flowCore';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { faitsDe, type FaitApplique, type FaitDeResilience } from '../engine/faits';
import type { EntreeDuJournal, IssueDeLaFocalisation } from '../engine/journal';

/** Les faits `resilience` des entrées `entrees`. */
const resilienceDe = (entrees: readonly EntreeDuJournal[]): FaitApplique[] => faitsDe(entrees).filter((f) => f.genre === 'resilience');

/** Un Test de scène d'Agilité ouvert par son flux, pour un héros d'Agilité `agilite` à 2 Points de Résilience. */
function ouvrirUnTestDeScene(banc: Banc, agilite: number) {
  const [h] = tousLesHerosDeScenario(idsDeTest);
  h.characteristics['agilite'] = agilite;
  h.resilience = 2;
  banc.setState({ battle: null, pendingTest: null, pendingCascade: null, party: [h] });
  runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'agilite', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
  return h;
}

afterEach(() => resetDesFixes());

/** LDB 17 l.65-68 : le Point de Résilience sacrifié se dit une fois, au goulot qui le dépense, sur le canal du moment. */
describe('la Résilience dépensée est un fait unique du journal (#4574)', () => {
  it('hors combat : forcer un Test de scène raté écrit un fait `resilience` sur son porteur, et l’acquittement rien d’autre', () => {
    const banc = ouvrirLeBanc();
    const h = ouvrirUnTestDeScene(banc, 1);
    const entrees = capterLesEntrees(banc);
    banc.getState().jetLancer('test');
    expect(banc.getState().pendingTest?.success).toBe(false);
    banc.getState().jetForcerLaReussite('test');
    expect(entrees).toEqual([{ sorte: 'fait', fait: { genre: 'resilience', cible: h.id, camp: 'groupe', valeur: -1 }, nom: h.label }]);
    expect(banc.getState().party[0].resilience).toBe(1);
    banc.getState().jetValider('test');
    banc.reprendreTout();
    expect(entrees, 'le Test de scène n’écrit aucune issue : sa rangée la dit').toHaveLength(1);
  });

  it('forcer après un dé fixé : le fait n’hérite pas du dé fixé que la Résilience remplace', () => {
    const banc = ouvrirLeBanc();
    const h = ouvrirUnTestDeScene(banc, 1);
    setDesFixes(true);
    banc.getState().jetLancer('test');
    banc.getState().jetImposerLeResultat('test', 95);
    expect(banc.getState().pendingTest).toMatchObject({ fixed: true, success: false });
    const j0 = banc.getState().journal.length;
    banc.getState().jetForcerLaReussite('test');
    expect(banc.getState().journal.slice(j0), 'le journal tel que le puits l’écrit')
      .toEqual([{ sorte: 'fait', fait: { genre: 'resilience', cible: h.id, camp: 'groupe', valeur: -1 }, nom: h.label }]);
  });

  it('hors combat : un Test de scène réussi ou raté, sans forçage, n’écrit rien', () => {
    for (const agilite of [1, 95]) {
      const banc = ouvrirLeBanc();
      ouvrirUnTestDeScene(banc, agilite);
      const entrees = capterLesEntrees(banc);
      banc.getState().jetLancer('test');
      banc.getState().jetValider('test');
      banc.reprendreTout();
      expect(entrees, `Agilité ${agilite}`).toEqual([]);
    }
  });

  it('sans dépense, aucun fait : forcer un Test déjà réussi ne coûte rien', () => {
    const banc = ouvrirLeBanc();
    ouvrirUnTestDeScene(banc, 95);
    const entrees = capterLesEntrees(banc);
    banc.getState().jetLancer('test');
    expect(banc.getState().pendingTest?.success).toBe(true);
    banc.getState().jetForcerLaReussite('test');
    expect(resilienceDe(entrees)).toEqual([]);
    expect(banc.getState().party[0].resilience).toBe(2);
  });

  it('en combat : forcer la Frénésie écrit un fait `resilience` au journal de combat, une fois, rien au journal d’exploration', () => {
    const banc = ouvrirLeBanc();
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: 'frenesie' }];
    H.characteristics['force-mentale'] = 1;
    H.resilience = 1;
    banc.getState().entrerEnFrenesie();
    banc.getState().jetLancer('frenesie');
    const entrees = capterLesEntrees(banc);
    const l0 = banc.getState().battle!.log.length;
    banc.getState().jetForcerLaReussite('frenesie');
    banc.getState().jetValider('frenesie');
    const auCombat = banc.getState().battle!.log.slice(l0).map((e) => e.entree);
    expect(resilienceDe(auCombat)).toEqual([{ genre: 'resilience', cible: H.id, camp: 'groupe', valeur: -1 }]);
    expect(resilienceDe(entrees)).toEqual([]);
  });

  it('« Je te renie ! » sacrifie le même Point : un fait `resilience`, puis le refus de la mutation, dont la révélation porte le fait', () => {
    const banc = ouvrirLeBanc();
    const [h] = tousLesHerosDeScenario(idsDeTest);
    h.resilience = 2;
    banc.setState({ battle: null, party: [h], pendingCascade: null, pendingRenounce: { heroId: h.id, testRoll: 90, testTarget: 30 } });
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreChoisir('renier', 'renier', true);
    const fait = { genre: 'resilience', cible: h.id, camp: 'groupe', valeur: -1 };
    expect(entrees.map((e) => e.sorte)).toEqual(['fait', 'ligne']);
    expect(resilienceDe(entrees)).toEqual([fait]);
    expect(banc.getState().pendingCascade?.participants.flatMap((st) => st.faits ?? [])).toEqual([fait]);
    expect(banc.getState().party[0].resilience).toBe(1);
  });

  it('la forme refuse une autre valeur que −1 et l’issue de Focalisation `forcee`', () => {
    // @ts-expect-error un Point de Résilience à la fois
    const deux: FaitDeResilience = { genre: 'resilience', cible: 'h', camp: 'groupe', valeur: -2 };
    // @ts-expect-error la réussite forcée se dit par son issue `reussie` et le fait `resilience`
    const forcee: IssueDeLaFocalisation = { id: 'forcee' };
    expect([deux, forcee]).toHaveLength(2);
  });
});
