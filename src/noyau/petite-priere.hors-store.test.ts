/**
 * « Petites Prières » (LDB 25 l.22-24) — câblage effet de scène : un NON-Béni qui prie sur un site
 * sacré peut être exaucé (1d100 secret, seuil relevé par la Compétence Prière) ; exaucé → la récompense
 * authorée (Flow) s'applique. Gaté par l'option `priere-petites`.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, afterEach, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './combatEffects';
import { flowFromEffects } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { hasTalent } from '../engine/magic';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant } from '../engine/types';
import { campDuJet, type EntreeDuJournal } from '../engine/journal';
import { texteDe } from '../engine/journal.testkit';
import { nomDe } from '../engine/nom';
import { poserBattleRng, seedBattleRng } from './battleRng';
import { deDeLaPartie, deFixe } from '../engine/dice.testkit';
import { t } from '../i18n';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const reward = flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 50 }] }]);

/** Un héros NON-Béni à `advances` Augmentations de Prière (200 : seuil très haut, « entendu » garanti). */
function laypersonSurePray(advances = 200): Combatant {
  const p = tousLesHerosDeScenario(idsDeTest).find((h) => !hasTalent(h as Combatant, 'beni', banc.getState().catalogue))! as Combatant;
  const sk = p.skills.find((s) => s.id === 'priere');
  if (sk) sk.advances = advances; else p.skills.push({ id: 'priere', characteristic: 'sociabilite', advances } as never);
  p.xp = 0;
  return p;
}

afterEach(() => seedBattleRng(1));

/** Le d100 de la prière de `p` sans Prière (seuil 1) imposé à `de` : l'entrée de son jet. */
function prierAuDe(de: number): { p: Combatant; jet: EntreeDuJournal } {
  reglerLaPartie('priere-petites', true);
  const p = laypersonSurePray(0);
  banc.setState({ party: [p], journal: [] });
  poserBattleRng(deDeLaPartie(deFixe(de)));
  applyEffects(banc.getState, banc.setState, [{ type: 'petitePriere', heroId: p.id, reward }]);
  return { p, jet: { sorte: 'jet', camp: campDuJet(nomDe(p), { libelle: t('eff.petitePriereLabel') }, { roll: de, target: 1 }), reussi: de <= 1, contexte: { id: 'petitePriere' } } };
}


describe('Petites Prières (LDB 25) — effet de scène', () => {
  it('option active + non-Béni entendu : la récompense authorée s’applique', () => {
    reglerLaPartie('priere-petites', true);
    const p = laypersonSurePray();
    banc.setState({ party: [p], journal: [] });
    banc.getState().ensemencerLeTirage(1);
    applyEffects(banc.getState, banc.setState, [{ type: 'petitePriere', heroId: p.id, reward }]);
    expect(banc.getState().party[0].xp).toBe(50); // reward (op px) exécuté
  });

  it('le d100 au journal : à 01 le jet exaucé ouvre la récompense ; à 50 le jet sans réponse, rien d’autre (LDB 25 l.24)', () => {
    const exaucee = prierAuDe(1);
    expect(banc.getState().journal[0], 'le jet d’abord, au contexte qui dit l’issue').toEqual(exaucee.jet);
    expect(banc.getState().party[0].xp, 'puis la récompense').toBe(50);
    const muette = prierAuDe(50);
    expect(banc.getState().journal, 'le jet seul').toEqual([muette.jet]);
    expect(banc.getState().party[0].xp).toBe(0);
  });

  it('option désactivée : aucun effet (rien n’est joué)', () => {
    reglerLaPartie('priere-petites', false);
    const p = laypersonSurePray();
    banc.setState({ party: [p], journal: [] });
    applyEffects(banc.getState, banc.setState, [{ type: 'petitePriere', heroId: p.id, reward }]);
    expect(banc.getState().party[0].xp).toBe(0);
    expect(banc.getState().journal).toHaveLength(0);
  });

  it('un Béni est renvoyé à la prière normale (pas de Petite Prière)', () => {
    reglerLaPartie('priere-petites', true);
    const beni = tousLesHerosDeScenario(idsDeTest).find((h) => hasTalent(h as Combatant, 'beni', banc.getState().catalogue)) as Combatant | undefined;
    if (!beni) return; // aucun Béni dans les pregens → cas non applicable
    beni.xp = 0;
    banc.setState({ party: [beni], journal: [] });
    applyEffects(banc.getState, banc.setState, [{ type: 'petitePriere', heroId: beni.id, reward: EMPTY_FLOW }]);
    expect(banc.getState().party[0].xp).toBe(0);
    expect(banc.getState().journal.map((e) => texteDe(e)).join('\n')).toMatch(/est Béni/);
  });
});
