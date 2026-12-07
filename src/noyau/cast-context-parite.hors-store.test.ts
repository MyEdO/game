/**
 * #1064 — PARITÉ du contexte d'incantation : le PREMIER jet (`jetLancer('incantation')`) et la RELANCE
 * (`FLOWS.incantation.reresolve`) lisent le MÊME contexte (`castContextMods`) — « N'écoutez point la
 * Sorcière » (LDB 42), attribut de Domaine (LDB 48 l.157) et bonus d'ENVIRONNEMENT de Domaine
 * (Ghyran, LDB 48 l.690). Avant ce lot, le bonus d'environnement n'était appliqué QU'À LA RELANCE :
 * relancer un Sort de Vie en zone rurale changeait la cible sous le joueur.
 */
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { castingValue, incantationArcane } from '../engine/magic';
import { castContextMods } from './combatFlow';
import { domainEnvironmentBonus } from '../engine/domainAttributes';
import { findSpellById } from '../data';
import { testScene } from '../scenes/test-fixture';
import type { Combatant } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const SPELL = 'ecorce'; // Domaine Vie (Ghyran), NI 3, portée Contact

describe('Incantation — le contexte est le MÊME au premier jet et à la relance', () => {
  function setup() {
    const mage = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'M', seed: 3 });
    banc.setState({ party: [mage] });
    banc.getState().lancerLaScene({ ...testScene(), environment: 'rural' } as never);
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const M = b.combatants.find((c) => c.label === 'M')!;
    M.spells = [SPELL];
    M.skills.push({ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 });
    M.characteristics.intelligence = 40;
    poserLElan(M, 0);
    M.fortune = 3; // de quoi relancer
    banc.setState({
      battle: { ...banc.getState().battle! },
      pendingCast: { casterId: M.id, targetId: M.id, spellId: SPELL, missile: false, result: null },
    });
    return M;
  }

  it('scène `rural` + Domaine Vie : le bonus d’environnement est DÉJÀ dans la cible du premier jet', () => {
    const M = setup();
    const spell = findSpellById(SPELL)!;
    expect(domainEnvironmentBonus(spell, 'rural')).toBe(10); // la donnée porte bien le bonus
    banc.getState().jetLancer('incantation');
    const first = banc.getState().pendingCast!.result!;
    expect(first.target).toBe(castingValue(M as Combatant, incantationArcane()) + 10);
  });

  it('la RELANCE rend la même cible que le premier jet (aucun mod n’apparaît/disparaît)', () => {
    setup();
    banc.getState().jetLancer('incantation');
    const first = banc.getState().pendingCast!.result!.target;
    banc.getState().jetRelancer('incantation');
    expect(banc.getState().pendingCast!.result!.target).toBe(first);
  });

  it('SOURCE UNIQUE : `castContextMods` porte les trois lignes NOMMÉES et leur total', () => {
    const M = setup();
    const spell = findSpellById(SPELL)!;
    const ctx = castContextMods(banc.getState(), M as Combatant, M as Combatant, spell);
    expect(ctx.env).toBe(10);
    expect(ctx.total).toBe(ctx.ward + ctx.domain + ctx.env);
    expect(ctx.mods).toContainEqual(expect.objectContaining({ value: ctx.env, ref: { category: 'domains', id: spell.domainId?.id } }));
  });
});
