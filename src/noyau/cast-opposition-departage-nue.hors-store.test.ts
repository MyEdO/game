import { projeterLesEtats } from '../engine/conditions';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { mettreLeMJ, ouvrirLeBanc, type Banc } from './banc.testkit';
import { rangeeOpposee } from './oppositionAuSort.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { castingBaseValue, castingValue, incantationArcane } from '../engine/canauxDeMagie';
import { castTestOf, evaluateCasting } from '../engine/testDeMagie';
import { evaluateTest, cibleDuTest } from '../engine/tests';
import { resolveOpposed, REPLIS_DEUX_CIBLES } from '../engine/testOppose';
import { testValue, skillBaseValue } from '../engine/skills';
import { findSpellById } from '../data';
import type { Combatant } from '../engine/types';
import { incantationPosee } from './incantation.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Départage d'égalité de l'INCANTATION OPPOSÉE (`SpellSpec.opposed`, multijet de la modale de cast)
 * — `LDB 12 l.160` : « Si les deux participants obtiennent le même DR, c'est le groupe avec la
 * Compétence ou la Caractéristique la plus élevée qui l'emporte. »
 *
 * Le lanceur porte sa nue depuis `evaluateCasting` (`castingBaseValue`) ; ce cas verrouille celle de
 * la CIBLE (`skillBaseValue`), sans laquelle le départage retombait sur les deux CIBLES modifiées —
 * l'Avantage du lanceur (`LDB 46 l.126-128`) et les États de la cible décidant à la place du RAW.
 */
describe('LDB 12 l.160 — l’opposition à un Sort départage sur les nues des DEUX camps', () => {
  /** Sorcier (Langue (Magick) NUE 44) chargé de 3 Avantage → valeur TESTÉE 74. Cible de Force Mentale
   *  NUE 90 chargée de 2 Exténué → valeur TESTÉE 70 : les deux ordres sont INVERSÉS. */
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest,
      speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W',
      careerTalent: { id: 'magie-mineure' }, seed: 13,
    });
    hero.spells = ['charme-changeant'];
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
    enemies.slice(1).forEach((e) => (e.dead = true));
    const E = enemies[0];
    H.pos = { x: 10, y: 10 }; E.pos = { x: 11, y: 10 };
    poserLElan(H, 3); // +30 à la valeur TESTÉE d'incantation, +0 au Niveau de Compétence
    E.characteristics['force-mentale'] = 90;
    projeterLesEtats(E, [{ id: 'extenue', value: 2 }] as never); // −20 à sa valeur TESTÉE
    banc.setState({ battle: { ...b } });
    return { H, E };
  }

  /** Incantation RÉUSSIE figée, produite par la composition RÉELLE (`evaluateCasting`) — elle seule
   *  pose la nue du lanceur. Dé 5 sur cible 74 → DR 7, au-delà du NI du Sort. */
  function frozenCast(H: Combatant, E: Combatant) {
    const spell = findSpellById('charme-changeant')!;
    const res = evaluateCasting(H, spell, evaluateTest(5, cibleDuTest(castingValue(H, incantationArcane()))), undefined, {});
    banc.setState({
      ...incantationPosee({
        casterId: H.id, targetId: E.id, spellId: 'charme-changeant', missile: false, result: res,
      } as never),
    });
    return res;
  }

  it('à DR ÉGAL, la CIBLE l’emporte par sa nue (90 contre 44) alors que les valeurs testées disent l’inverse', () => {
    banc.getState().ensemencerLeTirage(11);
    const { H, E } = setup();
    const nueH = castingBaseValue(H, incantationArcane());
    const nueE = skillBaseValue(E, { characteristic: 'force-mentale' });
    const testeeE = testValue(E, { characteristic: 'force-mentale' });
    const testeeH = castingValue(H, incantationArcane());
    expect([nueH, testeeH], 'lanceur : Niveau de Compétence 44, valeur testée 74 (3 Avantage)').toEqual([44, 74]);
    expect([nueE, testeeE], 'cible : Force Mentale nue 90, valeur testée 70 (2 Exténué)').toEqual([90, 70]);
    expect(testeeH, 'les valeurs TESTÉES sont inversées par rapport aux nues').toBeGreaterThan(testeeE);

    const cast = frozenCast(H, E);
    expect(cast.cast, 'DR 7 au-delà du NI du Sort : l’incantation passe').toBe(true);
    expect(cast.sl).toBe(7);
    expect(cast.base, 'le lanceur porte sa nue depuis `evaluateCasting`').toBe(44);
    mettreLeMJ(banc);
    banc.getState().jetValider('cascade');

    // Dé de la cible FIXÉ au premier qui produit le MÊME DR que l'incantation → le départage joue.
    const de = Array.from({ length: 100 }, (_, i) => i + 1)
      .find((r) => { const t = evaluateTest(r, cibleDuTest(testeeE)); return t.success && t.sl === cast.sl; });
    expect(de, `aucun dé ne donne DR ${cast.sl} sur une cible de ${testeeE}`).toBe(1);
    banc.getState().jetLancer('cascadeEnBande', E.id);
    banc.getState().jetImposerLeResultat('cascadeEnBande', de!, E.id);

    const rangee = rangeeOpposee(banc.getState(), E.id);
    expect(rangee, 'DR égal : le départage tranche, la cible résiste (ses 70 testés perdaient contre 74)').toMatchObject({ base: 90, target: 70, result: { sl: cast.sl, success: true } });
    expect(castTestOf(cast).base, 'et celle du lanceur voyage jusqu’à l’opposition').toBe(44);
  });

  it('CONTRAT : le flux d’opposition ne déclenche AUCUN repli deux-cibles (sonde REPLIS_DEUX_CIBLES)', () => {
    banc.getState().ensemencerLeTirage(11);
    const { H, E } = setup();
    frozenCast(H, E);
    // La sonde est VIVANTE dans ce runtime : deux jets SANS nue la font compter.
    const temoin = REPLIS_DEUX_CIBLES.count;
    resolveOpposed(evaluateTest(30, cibleDuTest(50)), evaluateTest(40, cibleDuTest(50)));
    expect(REPLIS_DEUX_CIBLES.count, 'sonde inerte : la preuve ci-dessous ne vaudrait rien').toBe(temoin + 1);

    const avant = REPLIS_DEUX_CIBLES.count;
    mettreLeMJ(banc);
    banc.getState().jetValider('cascade');
    banc.getState().jetLancer('cascadeEnBande', E.id);
    banc.getState().jetImposerLeResultat('cascadeEnBande', 42, E.id);
    banc.getState().jetAjouterUnDR('cascadeEnBande', E.id);
    expect(REPLIS_DEUX_CIBLES.count, 'un départage de l’opposition est retombé sur les cibles').toBe(avant);
  });
});
