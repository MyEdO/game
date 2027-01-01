import { describe, it, expect, afterEach } from 'vitest';
import { resetDesFixes, setDesFixes } from '../engine/fixedDie';
import { ouvrirLeBanc, capterLesEntrees, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { t } from '../i18n';
import { runFlow } from './effets/effets';
import { EMPTY_FLOW, testFlow } from '../engine/flowCore';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { faitsDe, type FaitApplique, type FaitDeReserve } from '../engine/faits';
import type { EntreeDuJournal, IssueDeLaFocalisation } from '../engine/journal';
import { modeleDe } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import { reniementAPoser, trancherLeReniement } from './corruptionDue.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';

/** Les faits `reserve` des entrées `entrees`. */
const reservesDe = (entrees: readonly EntreeDuJournal[]): FaitApplique[] => faitsDe(entrees).filter((f) => f.genre === 'reserve');

/** Le fait d'un Point de Résilience sacrifié par `h`, laissant `total` au champ que le modèle de son édition diminue. */
const sacrifie = (h: Combatant, total: number): FaitDeReserve =>
  ({ genre: 'reserve', cible: h.id, camp: 'groupe', champ: modeleDe(h).reserves.perteDeResilience, valeur: -1, total });

/** Un Test de scène d'Agilité ouvert par son flux, pour un héros d'Agilité `agilite` à 2 Points de Résilience. */
function ouvrirUnTestDeScene(banc: Banc, agilite: number) {
  const [h] = tousLesHerosDeScenario(idsDeTest);
  h.characteristics['agilite'] = agilite;
  h.resilience = 2;
  h.resolve = 1;
  banc.setState({ battle: null, pendingCascade: null, party: [h] });
  runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'agilite', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
  return h;
}

afterEach(() => resetDesFixes());

/** LDB 17 l.65-68 : le Point de Résilience sacrifié se dit une fois, au goulot qui le dépense, sur le canal du moment. */
describe('la Résilience dépensée est un fait unique du journal (#4574)', () => {
  it('hors combat : forcer un Test de scène raté écrit un fait `reserve` sur son porteur, et l’acquittement rien d’autre', () => {
    const banc = ouvrirLeBanc();
    const h = ouvrirUnTestDeScene(banc, 1);
    const entrees = capterLesEntrees(banc);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())?.success).toBe(false);
    banc.getState().jetForcerLaReussite('cascade', idDuTest(banc.getState()));
    expect(entrees).toEqual([{ sorte: 'fait', fait: sacrifie(h, 1), nom: h.label }]);
    expect(banc.getState().party[0].resilience).toBe(1);
    banc.getState().jetValider('cascade');
    banc.reprendreTout();
    expect(entrees, 'le Test de scène n’écrit aucune issue : sa rangée la dit').toHaveLength(1);
  });

  it('forcer après un dé fixé : le fait n’hérite pas du dé fixé que la Résilience remplace', () => {
    const banc = ouvrirLeBanc();
    const h = ouvrirUnTestDeScene(banc, 1);
    setDesFixes(true);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', 95, idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())).toMatchObject({ fixed: true, success: false });
    const j0 = banc.getState().journal.length;
    banc.getState().jetForcerLaReussite('cascade', idDuTest(banc.getState()));
    expect(banc.getState().journal.slice(j0), 'le journal tel que le puits l’écrit')
      .toEqual([{ sorte: 'fait', fait: sacrifie(h, 1), nom: h.label }]);
  });

  it('hors combat : un Test de scène réussi ou raté, sans forçage, n’écrit rien', () => {
    for (const agilite of [1, 95]) {
      const banc = ouvrirLeBanc();
      ouvrirUnTestDeScene(banc, agilite);
      const entrees = capterLesEntrees(banc);
      banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
      banc.getState().jetValider('cascade');
      banc.reprendreTout();
      expect(entrees, `Agilité ${agilite}`).toEqual([]);
    }
  });

  it('sans dépense, aucun fait : forcer un Test déjà réussi ne coûte rien', () => {
    const banc = ouvrirLeBanc();
    ouvrirUnTestDeScene(banc, 95);
    const entrees = capterLesEntrees(banc);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())?.success).toBe(true);
    banc.getState().jetForcerLaReussite('cascade', idDuTest(banc.getState()));
    expect(reservesDe(entrees)).toEqual([]);
    expect(banc.getState().party[0].resilience).toBe(2);
  });

  it('en combat : forcer la Frénésie écrit un fait `reserve` au journal de combat, une fois, rien au journal d’exploration', () => {
    const banc = ouvrirLeBanc();
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: 'frenesie' }];
    H.characteristics['force-mentale'] = 1;
    H.resilience = 1;
    H.resolve = 0;
    banc.getState().entrerEnFrenesie();
    banc.getState().jetLancer('cascade', banc.getState().pendingCascade!.participants[0].id);
    const entrees = capterLesEntrees(banc);
    const l0 = banc.getState().battle!.log.length;
    banc.getState().jetForcerLaReussite('cascade', banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    const auCombat = banc.getState().battle!.log.slice(l0).map((e) => e.entree);
    expect(reservesDe(auCombat)).toEqual([sacrifie(H, 0)]);
    expect(reservesDe(entrees)).toEqual([]);
  });

  it('« Je te renie ! » sacrifie le même Point : le journal porte son fait et la Détermination qui ne tient plus dans sa réserve (LDB 17 l.7), à sa source', () => {
    const banc = ouvrirLeBanc();
    const [h] = tousLesHerosDeScenario(idsDeTest);
    h.resilience = 2;
    h.resolve = 2;
    banc.setState({ battle: null, party: [h], ...reniementAPoser(h.id) });
    trancherLeReniement(banc.getState, true);
    const fait = sacrifie(h, 1);
    expect(banc.getState().journal).toEqual([fait, { ...fait, champ: 'resolve' }].map((f) => ({ sorte: 'fait', fait: f, nom: h.label, source: { libelle: t('cor.renounceTitle') } })));
    expect([banc.getState().party[0].resilience, banc.getState().party[0].resolve]).toEqual([1, 1]);
  });

  it('la forme refuse l’issue de Focalisation `forcee`', () => {
    // @ts-expect-error la réussite forcée se dit par son issue `reussie` et le fait `reserve`
    const forcee: IssueDeLaFocalisation = { genre: 'forcee' };
    expect([forcee]).toHaveLength(1);
  });
});
