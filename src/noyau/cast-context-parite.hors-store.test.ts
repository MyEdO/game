/**
 * #1064, #6639 — PARITÉ du contexte d'incantation : le PREMIER jet (`jetLancer('incantation')`) et la RELANCE
 * (`jetRelancer('incantation')`) lisent le MÊME jet naturel (`jetNaturelDIncantation`) — « N'écoutez point la
 * Sorcière » (LDB 43 l.145), attribut de Domaine (LDB 48 l.201), bonus d'ENVIRONNEMENT de Domaine
 * (Ghyran, LDB 48 l.686), ZdE non posée (LDB 47 l.28). LDB 17 l.23
 */
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { castingValue, incantationArcane } from '../engine/canauxDeMagie';
import { castContextMods } from './combat/contexteDuSort';
import { domainEnvironmentBonus } from '../engine/domainAttributes';
import { findSpellById } from '../data';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import { idDeLIncantation, incantationPosee, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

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
      ...incantationPosee({ casterId: M.id, targetId: M.id, spellId: SPELL, missile: false, result: null }),
    });
    return M;
  }

  it('scène `rural` + Domaine Vie : le bonus d’environnement est DÉJÀ dans la cible du premier jet', () => {
    const M = setup();
    const spell = findSpellById(SPELL)!;
    expect(domainEnvironmentBonus(spell, 'rural', 'incantation')).toBe(10); // la donnée porte bien le bonus
    jeterLIncantation(banc.getState());
    const first = incantationEnCours(banc.getState())!.result!;
    expect(first.target).toBe(castingValue(M as Combatant, incantationArcane()) + 10);
  });

  it('la RELANCE rend la même cible que le premier jet (aucun mod n’apparaît/disparaît)', () => {
    setup();
    jeterLIncantation(banc.getState());
    const first = incantationEnCours(banc.getState())!.result!.target;
    banc.getState().jetRelancer('cascade', idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.result!.target).toBe(first);
  });

  /** ZdE non posée (`castZoneSpell` : cible = le lanceur, centre nul) sous l'aura « N'écoutez point la Sorcière » d'un prêtre
   *  adjacent : aucune cible désignée au jet. */
  function zoneNonPoseeSousLAura(missile: boolean) {
    const M = setup();
    const P = banc.getState().battle!.combatants.find((c) => c.camp === 'ennemis')!;
    M.pos = { x: 10, y: 10 };
    P.pos = { x: 11, y: 10 };
    P.activeEffects = [{ label: 'Aura', bonus: 0, duration: { scale: 'rounds', left: 5 }, castWard: { radiusM: 4, mod: -20 } }];
    banc.setState({
      battle: { ...banc.getState().battle! },
      ...incantationPosee({ casterId: M.id, targetId: M.id, spellId: SPELL, missile, result: null, zone: { center: null } }),
    });
    return M;
  }

  it('ZdE non posée sous une aura : la RELANCE rend la cible du premier jet, sans le ward', () => {
    const M = zoneNonPoseeSousLAura(false);
    jeterLIncantation(banc.getState());
    const first = incantationEnCours(banc.getState())!.result!.target;
    expect(first).toBe(castingValue(M as Combatant, incantationArcane()) + 10);
    banc.getState().jetRelancer('cascade', idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.result!.target).toBe(first);
  });

  it('Projectile en ZdE non posée : ni le premier jet ni la RELANCE ne résolvent le Projectile avant la pose', () => {
    zoneNonPoseeSousLAura(true);
    jeterLIncantation(banc.getState());
    expect(incantationEnCours(banc.getState())!.result!.hit).toBeUndefined();
    banc.getState().jetRelancer('cascade', idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.result!.hit).toBeUndefined();
  });

  it('SOURCE UNIQUE : `castContextMods` porte les trois lignes NOMMÉES et leur total', () => {
    const M = setup();
    const spell = findSpellById(SPELL)!;
    const ctx = castContextMods(banc.getState(), M as Combatant, M as Combatant, spell);
    expect(ctx.env).toBe(10);
    expect(ctx.total).toBe(ctx.ward + ctx.domain + ctx.env);
    expect(ctx.mods).toContainEqual(expect.objectContaining({ value: ctx.env, ref: { category: 'domains', id: spell.domain?.id } }));
  });
});
