/**
 * Ce qu'un Sort change à un jet de son porteur, joué par la fenêtre du jet : issue au choix, relance à cadence, deux dés,
 * jeton d'inversion à échéance, tirage refait, réserve de Chance commune. LDB 12 l.40 ; LDB 48 l.157 ; PDTC 35 l.13 ;
 * EDOC 104 l.90 ; DSLF 022 l.5
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { endOfRound } from '../engine/conditions';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { dissipateSpell } from '../engine/dispel';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { EMPTY_FLOW, spellOps } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { ActiveEffect, Combatant } from '../engine/types';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { runFlow } from './effets/effets';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { combatReduit, heroDuDuel } from './combatDeTest.testkit';
import { doAttack } from './combat/porterLeCoup';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { testFlow } from './monde/flow';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { fermeturesDuFlux } from './verbesOuverts';
import { PASSE } from './laissezPasser.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';

let banc: Banc;
const s = () => banc.getState();
const lu = (id: string): Combatant => (s().battle?.combatants ?? s().party).find((c) => c.id === id)!;
const SORT = { spellId: 'alerte', casterId: 'h1' } as const;
/** Pose `op` sur `id` comme un Sort de cinq Rounds de `h1`. */
const poser = (id: string, op: object, defaultDurationRounds = 5): void => {
  applyOps(lu(id), [op as GameOp], { idNeuf: idsDeTest, auteurId: 'h1', caster: lu('h1'), catalogue: s().catalogue, label: 'sort de fixture', source: { kind: 'sort', id: SORT.spellId }, sourceSpell: SORT, defaultDurationRounds } as never);
};
const des = (...faces: number[]): void => poserBattleRng(deDeLaPartie(desEnSuite(faces, { ensuite: 50 })));
const ouvrir = (skill: string) => runFlow(banc.getState, banc.setState, testFlow({ skill: { id: skill as never }, difficulty: 'intermediaire', drRequis: 0, noSupport: true }, EMPTY_FLOW, EMPTY_FLOW));
/** Le Test de scène de `skill` que jette `h1`, aux faces `faces`, resté ouvert. */
const tester = (skill: string, ...faces: number[]) => { banc.setState({ pendingCascade: null, suspendedCascades: [] }); ouvrir(skill); des(...faces); s().jetLancer('cascade', idDuTest(s())); return testOuvert(s())!; };
const relance = () => fermeturesDuFlux(s(), 'cascade', idDuTest(s())).relancer;
const finDuRound = (id = 'h1'): ActiveEffect[] => endOfRound(lu(id), idsDeTest, undefined, s().catalogue).echus;
const OPS = (ops: object[], on = 'target'): Flow => ({ kind: 'effet', effet: { type: 'ops', on, ops } } as unknown as Flow);

const enScene = (...ids: string[]): void => {
  banc = ouvrirLeBanc({ cadence: 'manuel' });
  banc.setState({ battle: null, mode: 'exploration', party: ids.map((id) => ({ ...heroDuDuel(), id, label: id, fortune: 0, wounds: { ...blessuresDeBase(20), current: 20 } }) as Combatant) });
};
beforeEach(() => enScene('h1'));
afterEach(() => { vi.restoreAllMocks(); });

describe('l’issue dite au choix du porteur', () => {
  const AU_CHOIX = { op: 'issueDuTest', skills: [{ id: 'escalade' }], plancher: 0, usage: 'auChoix' };

  it('non jouée, le Test raté reste raté et l’effet reste ; jouée avant le dé, le Test réussit et l’effet s’éteint', () => {
    poser('h1', AU_CHOIX);
    expect(tester('escalade', 95).success).toBe(false);
    expect(lu('h1').activeEffects).toHaveLength(1);
    enScene('h1');
    poser('h1', AU_CHOIX);
    ouvrir('escalade');
    s().jetJouerLeModificateur('cascade', idDuTest(s()));
    des(95);
    s().jetLancer('cascade', idDuTest(s()));
    expect(testOuvert(s())!.success).toBe(true);
    expect(lu('h1').activeEffects ?? []).toHaveLength(0);
  });
});

describe('la relance à cadence', () => {
  it('une par Round : jouée, elle se ferme jusqu’à la fin du Round, puis se rouvre ; la Chance n’est pas touchée', () => {
    poser('h1', { op: 'freeReroll', cadence: 'round' });
    tester('escalade', 95, 90);
    expect(relance()).toBeNull();
    s().jetRelancer('cascade', idDuTest(s()));
    expect(testOuvert(s())!.roll).toBe(90);
    tester('escalade', 95);
    expect(relance()).not.toBeNull();
    finDuRound();
    tester('escalade', 95);
    expect(relance()).toBeNull();
  });

  it('illimitée : chaque Test se relance une fois, un Test relancé ne se relance pas (LDB 12 l.40)', () => {
    poser('h1', { op: 'freeReroll', cadence: 'illimitee' });
    for (let i = 0; i < 3; i++) {
      tester('escalade', 95, 94, 1);
      expect(relance()).toBeNull();
      s().jetRelancer('cascade', idDuTest(s()));
      expect(relance()).not.toBeNull();
      s().jetRelancer('cascade', idDuTest(s()));
      expect(testOuvert(s())!.roll).toBe(94);
    }
  });

  it('bornée aux attaques, elle ne s’offre pas à un Test qui n’en est pas une', () => {
    poser('h1', { op: 'freeReroll', cadence: 'round', attaque: true });
    tester('escalade', 95);
    expect(relance()).not.toBeNull();
  });

  it('son coût se joue après elle, à chaque relance', () => {
    poser('h1', { op: 'freeReroll', cadence: 'illimitee', cout: OPS([{ op: 'wounds', amount: 2, ignoreTB: true, ignoreAP: true }]) });
    const pv = lu('h1').wounds.current;
    tester('escalade', 95, 94);
    expect(lu('h1').wounds.current).toBe(pv);
    s().jetRelancer('cascade', idDuTest(s()));
    expect(lu('h1').wounds.current).toBe(pv - 2);
    tester('escalade', 95, 94);
    s().jetRelancer('cascade', idDuTest(s()));
    expect(lu('h1').wounds.current).toBe(pv - 4);
  });
});

describe('deux dés, le moins bon des deux', () => {
  const DEUX = { op: 'deuxJets', skills: [{ id: 'escalade' }] };

  it.each([[[10, 80], 80], [[80, 10], 80]])('les faces %j gardent %i, et un Test hors de sa portée n’en jette qu’un', (faces, garde) => {
    poser('h1', DEUX);
    expect(tester('escalade', ...faces).roll).toBe(garde);
    expect(tester('ragot', ...faces).roll).toBe(faces[0]);
  });

  it('l’attaque de l’IA les jette aussi', () => {
    const roll = (op?: object): number => {
      banc = ouvrirLeBanc({ cadence: 'manuel' });
      const [e] = combatReduit(banc, testScene(), [{ ...heroDuDuel(), id: 'h1', label: 'h1' }], 1).E;
      if (op) poser(e.id, op);
      des(10, 80);
      doAttack(banc.getState, banc.setState, PASSE, lu(e.id), lu('h1'));
      return defenseEnCours(s())!.atk.roll;
    };
    expect([roll(), roll({ op: 'deuxJets', characteristic: 'capacite-de-combat' })]).toEqual([10, 80]);
  });
});

describe('le jeton d’inversion à échéance', () => {
  it('sans sens nommé, il vit ses Rounds et s’éteint à l’échéance', () => {
    const JETON = { op: 'grantReverseToken', characteristic: 'force', durationRounds: 2 };
    expect(gameOpSchema.safeParse(JETON).success).toBe(true);
    poser('h1', JETON);
    const jetons = () => (lu('h1').activeEffects ?? []).filter((e) => e.reverseToken).length;
    expect(jetons()).toBe(1);
    finDuRound();
    expect(jetons()).toBe(1);
    finDuRound();
    expect(jetons()).toBe(0);
  });
});

describe('le tirage que sa cible garde ou refait', () => {
  const perte = (amount: number) => [{ op: 'wounds', amount, ignoreTB: true, ignoreAP: true }];
  const TIRAGE = { op: 'rollTable', die: { n: 1, sides: 10 }, relance: { auChoix: true }, entries: [{ min: 1, max: 5, ops: perte(1) }, { min: 6, max: 10, ops: perte(7) }] };
  /** Joue le tirage : premier dé `a`, second `b`, la décision `cle` ; rend les Blessures perdues et le choix offert. */
  const tirer = (a: number, b: number, cle: string) => {
    const pv = lu('h1').wounds.current;
    des(a, b);
    runFlow(banc.getState, banc.setState, OPS([TIRAGE], 'groupe'));
    let offre: { options?: string[]; defaut?: string } = {};
    draineEtapes(banc.getState, 12, undefined, (etape) => {
      offre = { options: etape.options!.map((o) => o.key), defaut: etape.defaultChoice };
      return cle;
    });
    return { perdues: pv - lu('h1').wounds.current, ...offre };
  };

  it('gardé, le premier dé tient ; refait, le second tient, même pire ; garder est présélectionné', () => {
    expect(tirer(2, 9, 'garder')).toEqual({ perdues: 1, options: ['garder', 'relancer'], defaut: 'garder' });
    enScene('h1');
    expect(tirer(2, 9, 'relancer').perdues).toBe(7);
  });
  it('« Un pigeon idéal » laisse refaire un tirage sur ses deux tables, le second tient ; hors du Miracle, ou sur une autre table, aucun choix : DSLF 022 l.11', () => {
    /** Fouille la bourse, 5 (à sec) puis 9 (un mouchoir) : ce que le héros en a, et si le choix lui fut offert. */
    const fouiller = (cle: string, table = 'contenu-d-une-bourse') => {
      let offert = false;
      des(2, 3, 4, 5);
      runFlow(banc.getState, banc.setState, OPS([{ op: 'tirageCommun', table: { id: table }, target: 'heros' }], 'heros'), undefined, { heroId: 'h1' });
      draineEtapes(banc.getState, 12, undefined, () => { offert = true; return cle; });
      return { offert, mouchoir: !!lu('h1').items?.some((i) => i.label.includes('Mouchoir')) };
    };
    const miracle = () => { enScene('h1'); spellOps(entreeDe('spells', 'un-pigeon-ideal', s().catalogue)!.effects, 'target').forEach((o) => poser('h1', o, 3)); };
    enScene('h1');
    expect(fouiller('relancer')).toEqual({ offert: false, mouchoir: false });
    miracle();
    expect(fouiller('garder')).toEqual({ offert: true, mouchoir: false });
    miracle();
    expect(fouiller('relancer')).toEqual({ offert: true, mouchoir: true });
    expect(fouiller('garder', 'manies-d-une-victime').offert).toBe(true);
    expect(fouiller('garder', 'objet-compromettant').offert).toBe(false);
  });
});

describe('la réserve de Chance commune (LDB 48 l.157)', () => {
  const chances = () => ['h1', 'h2', 'h3'].map((id) => lu(id).fortune);
  const lier = (...points: number[]): void => {
    enScene('h1', 'h2', 'h3');
    points.forEach((n, i) => { s().party[i].fortune = n; });
    poser('h1', { op: 'reserveDeChance', partage: 'commune' }, 1);
    poser('h2', { op: 'reserveDeChance', partage: 'commune' }, 1);
  };

  it('le lié sans Point relance sur ceux de l’autre, jamais sur ceux d’un tiers ; réserve vide, plus rien', () => {
    lier(0, 1, 3);
    tester('escalade', 95, 90);
    expect(relance()).toBeNull();
    s().jetRelancer('cascade', idDuTest(s()));
    expect([testOuvert(s())!.roll, chances()]).toEqual([90, [0, 0, 3]]);
    tester('escalade', 95);
    expect(relance()).toBe('sansChance');
  });

  it('à l’échéance, les Points restants se partagent, une seule fois', () => {
    lier(0, 5, 3);
    for (const id of ['h1', 'h2']) jouerLesFinsDEffet(banc.getState, banc.setState, lu(id), finDuRound(id));
    expect(chances()).toEqual([3, 2, 3]);
  });

  it('dissipée, elle se partage, le mort laissant ses Points aux vivants', () => {
    const dissiper = (): void => {
      const retraits = dissipateSpell(s().party, SORT.spellId, SORT.casterId, [], s().catalogue);
      expect(retraits).toHaveLength(2);
      for (const { porteur, echus } of retraits) jouerLesFinsDEffet(banc.getState, banc.setState, porteur, echus, true, retraits);
    };
    lier(4, 0, 3);
    dissiper();
    expect(chances()).toEqual([2, 2, 3]);
    lier(1, 4, 3);
    lu('h2').dead = true;
    dissiper();
    expect(chances()).toEqual([5, 0, 3]);
  });

  it('la réserve survit à la sauvegarde', () => {
    lier(0, 2, 3);
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(s(), '2026-12-24T00:00:00Z')), null, s().catalogue);
    if (typeof lue === 'string') throw new Error(lue);
    banc.setState({ party: chargerLaSave(lue, s().catalogue).etat.party });
    tester('escalade', 95, 90);
    s().jetRelancer('cascade', idDuTest(s()));
    expect(chances()).toEqual([0, 1, 3]);
  });
});
