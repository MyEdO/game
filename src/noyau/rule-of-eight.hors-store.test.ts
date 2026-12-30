/**
 * Influences malfaisantes — « Règle du 8 » (LDB 46 l.89) : câblage du noyau. Près d'une source de
 * Corruption (flag de scène/campagne `corruption`), un Test de Langue (Magick) dont le dé des unités
 * vaut 8 déclenche une Incantation Imparfaite Mineure, même si le Sort réussit par ailleurs.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtLit } from './cascade.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { findSpellById } from '../data';
import type { CastResult } from '../engine/magic';
import { testScene } from '../scenes/test-fixture';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { drFixe } from '../engine/tests.testkit';
import { incantationPosee } from './incantation.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function castFrozen(casterId: string, spellId: string, roll: number, corruption: boolean) {
  const spell = findSpellById(spellId)!;
  const result: CastResult = { cast: true, roll, target: 60, sl: drFixe(2), isCritical: false, isFumble: false };
  banc.setState({
    ...(corruption ? { flags: { corruption: true } } : { flags: {} }),
    ...incantationPosee({ casterId, targetId: casterId, spellId: spell.id, missile: !!spell.missile, result }),
  });
  banc.getState().jetValider('cascade');
}

describe('Règle du 8 — câblage store (LDB 46 l.89)', () => {
  beforeEach(() => { banc.getState().ensemencerLeTirage(7); });

  it('dé des unités = 8 près d’une Corruption → Incantation Imparfaite', () => {
    const mage = herosDeScenario(idsDeTest, 'sorcier');
    banc.setState({ party: [mage] });
    castFrozen(mage.id, 'flechette', 38, true); // réussite, unités 8, lieu corrompu
    expect(draineEtLit(banc.getState, texteRedige).join('\n')).toMatch(/Imparfaite/);
  });

  it('même dé, mais AUCUNE Corruption à proximité → pas d’Imparfaite', () => {
    const mage = herosDeScenario(idsDeTest, 'sorcier');
    banc.setState({ party: [mage] });
    castFrozen(mage.id, 'flechette', 38, false);
    expect(draineEtLit(banc.getState, texteRedige).join('\n')).not.toMatch(/Imparfaite/);
  });

  it('Corruption à proximité mais dé des unités ≠ 8 → pas d’Imparfaite', () => {
    const mage = herosDeScenario(idsDeTest, 'sorcier');
    banc.setState({ party: [mage] });
    castFrozen(mage.id, 'flechette', 37, true);
    expect(draineEtLit(banc.getState, texteRedige).join('\n')).not.toMatch(/Imparfaite/);
  });

  it.each([['ligne-de-dhar', true, true], ['reserve-de-dhar', true, true], ['ligne-de-force-naturelle', true, false], ['ligne-de-dhar', false, false]] as const)('au lieu où passe %s, sa règle ouverte : %s, le 8 est funeste : %s (VDM 14 l.221, l.278)', (id, ouverte, funeste) => {
    const mage = herosDeScenario(idsDeTest, 'sorcier');
    reglerLaPartie('magie-vdm-environnementale', ouverte);
    banc.setState({ party: [mage], scene: { ...testScene(), magie: { phenomena: [{ id }] } } as never, enSceneDepuis: 0 });
    castFrozen(mage.id, 'flechette', 38, false);
    const lu = draineEtLit(banc.getState, texteRedige).join('\n');
    if (funeste) expect(lu).toMatch(/Imparfaite/); else expect(lu).not.toMatch(/Imparfaite/);
  });
});
