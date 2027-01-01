/**
 * CE QUE JOUENT LES HERBES : une menace résistée, des doses comptées dans la journée, une incantation favorisée une fois, une
 * convalescence raccourcie, une journée de récupération soignée, une maladie reçue d'une sorte de créature. Objets de fixture.
 * MSRC 10 l.23, l.35, l.55, l.77, l.127-129, l.141, l.177, l.201
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Condition } from '../engine/flowCore';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { combatTestPenalty } from '../engine/porteeDUnTest';
import { desDuTest, deFixe } from '../engine/dice.testkit';
import type { RNG } from '../engine/dice';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { auxDes } from '../engine/maladie.testkit';
import { applyContraction, diseaseTestModLines } from '../engine/disease';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { castPenaltyMod } from '../engine/canauxDeMagie';
import { opSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { applyRecoveryDay, journeesDeRepos, testDeRecuperation } from '../engine/rest';
import { testValue } from '../engine/skills';
import { avecSequelles, MARQUE_DE_CONVALESCENCE } from '../engine/trauma';
import { dechirureFractureFicheId, echeanceTombee, traumaAvecConvalescence } from '../engine/evolutionDesTraumas';
import type { Combatant, ItemInstance } from '../engine/types';
import { catalogueDuBanc, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { emitCombatEvent } from './combatEvents';
import { runDailyUpkeep } from './upkeep';

const source = { book: 'core-rulebook-5e', page: 183 } as const;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const objet = (id: string, reste: object): Objet => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source, ...reste,
} as Objet);
const feuille = (...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', ops } });
const agilite = (mod: number): GameOp => ({ op: 'charMod', characteristic: 'agilite', mod });

const COMPTEE = 'herbe-comptee';
const AUTRE = 'herbe-non-comptee';
const TIREE = 'herbe-tiree';
const A_DE = 'herbe-a-de';
const deuxiemeDose = (id: string): Condition => ({ kind: 'compare', subject: { who: 'target', dosesDuJour: { id } }, op: '>=', value: 2 } as Condition);
const livre = livreDe(catalogueDuBanc());
const CAT: Catalogue = composer({
  ...livre,
  'trappings.json': [...(livre['trappings.json'] ?? []),
    objet(COMPTEE, { preparation: 'cru', dose: 'comptee', consumable: { kind: 'sequence', etapes: [feuille(agilite(1)), { kind: 'si', condition: deuxiemeDose(COMPTEE), alors: feuille(agilite(-20)) }] } }),
    objet(AUTRE, { preparation: 'cru', consumable: { kind: 'sequence', etapes: [feuille(agilite(1)), { kind: 'si', condition: deuxiemeDose(AUTRE), alors: feuille(agilite(-20)) }] } }),
    objet(A_DE, { preparation: 'cru', dose: 'comptee', consumable: { kind: 'sequence', etapes: [feuille({ op: 'heal', amount: { dice: { n: 1, sides: 10 } } }), { kind: 'si', condition: deuxiemeDose(A_DE), alors: feuille(agilite(-20)) }] } }),
    objet(TIREE, {
      preparation: 'cru', dose: 'comptee',
      consumable: feuille({ op: 'rollThreshold', sides: 10, seuils: [{ atLeast: { dosesDuJour: { id: TIREE } }, ops: [
        { op: 'castPenalty', skill: { id: 'langue', spec: 'magick' }, mod: 10 },
        { op: 'effetsDeclenches', effects: [{ trigger: 'onCastResolved', on: 'soi', flow: feuille({ op: 'leverLEffetDurable', origine: { id: TIREE } }) }] },
      ] }] } as GameOp),
    }),
  ],
}, { regles: {}, coeur: '4e' });

const porte = (id: string, uid: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid });
const heros = (over: SurchargeDeCombattant = {}): Combatant => combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', wounds: blessuresDeBase(20), ...over });
const bancDe = (c: Combatant): Banc => ouvrirLeBanc({ catalogue: CAT, cadence: 'manuel', desFixes: true, etat: { party: [c] } });
const h = (banc: Banc) => banc.getState().party[0];
const bonus = (c: Combatant) => (c.activeEffects ?? []).filter((e) => e.characteristic === 'agilite').map((e) => e.bonus);
const jouer = (c: Combatant, ops: GameOp[], ctx: Partial<OpsCtx> = {}, de: RNG = desDuTest) => opsAuxDes(c, ops, { idNeuf: idsDeTest, auteurId: null, now: 0, catalogue: CAT, ...ctx }, de);

describe('testMod.menace : le Test qui résiste à la menace nommée (MSRC 10 l.35)', () => {
  it('pèse sur le Test qui résiste à la magie, pas sur celui du poison ni sur un Test sans menace', () => {
    const [nu, protege] = [heros(), heros()];
    jouer(protege, [{ op: 'testMod', amount: 10, menace: 'magie' }]);
    const gain = (menace?: 'magie' | 'poison') => {
      const sujet = { skill: { id: 'resistance' }, characteristic: 'endurance', ...(menace ? { menace } : {}) } as const;
      return testValue(protege, sujet, undefined, CAT) - testValue(nu, sujet, undefined, CAT);
    };
    expect([gain('magie'), gain('poison'), gain()]).toEqual([10, 0, 0]);
    expect([combatTestPenalty(protege, { menace: 'magie' }, CAT), combatTestPenalty(protege, {}, CAT)]).toEqual([10, 0]);
  });
});

describe('skillMod d’un effet actif : son bonus joue comme son malus (MSRC 10 l.167)', () => {
  it('le bonus et le malus s’ajoutent à la Compétence nommée, à aucune autre', () => {
    const c = heros();
    const nu = { calme: testValue(c, { skill: { id: 'calme' } }, undefined, CAT), charme: testValue(c, { skill: { id: 'charme' } }, undefined, CAT) };
    jouer(c, [{ op: 'skillMod', skill: { id: 'calme' }, mod: 20 }, { op: 'skillMod', skill: { id: 'calme' }, mod: -5 }]);
    expect([testValue(c, { skill: { id: 'calme' } }, undefined, CAT) - nu.calme, testValue(c, { skill: { id: 'charme' } }, undefined, CAT) - nu.charme]).toEqual([15, 0]);
  });

  it('deux bonus de Sorts ne se cumulent pas : le meilleur reste', () => {
    const c = heros();
    const nu = testValue(c, { skill: { id: 'calme' } }, undefined, CAT);
    const sort = Object.keys(Object.fromEntries((livre['spells.json'] ?? []).map((x) => [x.id, 1])))[0];
    for (const mod of [20, 10]) jouer(c, [{ op: 'skillMod', skill: { id: 'calme' }, mod }], { source: { kind: 'sort', id: sort } });
    expect(testValue(c, { skill: { id: 'calme' } }, undefined, CAT) - nu).toBe(20);
  });
});

describe('la Dose comptée (MSRC 10 l.55, l.77, l.141)', () => {
  it('ne refuse aucune dose ; la deuxième de la journée joue sa suite, la première du lendemain non', () => {
    const banc = bancDe(heros({ items: ['a', 'b', 'c'].map((uid) => porte(COMPTEE, uid)) }));
    const prendre = (uid: string) => ditParLeGeste(banc, () => banc.actions.utiliserLObjet(uid)).refus;
    expect(prendre('a')).toBeNull();
    expect([bonus(h(banc)), h(banc).dosesDuJour]).toEqual([[1], { [COMPTEE]: 1 }]);
    expect(prendre('b')).toBeNull();
    expect([bonus(h(banc)), h(banc).dosesDuJour]).toEqual([[1, 1, -20], { [COMPTEE]: 2 }]);
    banc.setState({ lastUpkeepDay: dayIndex(banc.getState().gameTime) });
    banc.getState().avancerLHorloge(MINUTES_PER_DAY);
    runDailyUpkeep(banc.getState, banc.setState, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} });
    expect(h(banc).dosesDuJour, 'le jour nouveau oublie le compte').toBeUndefined();
    const avant = bonus(h(banc));
    expect(prendre('c')).toBeNull();
    expect(bonus(h(banc))).toEqual([...avant, 1]);
  });

  it('la suite d’un dé tombé à la porte se juge encore sur le buveur, fût-il le second du groupe', () => {
    const banc = bancDe(heros({ id: 'autre', label: 'Autre' }));
    banc.setState({ party: [h(banc), heros({ wounds: blessuresDeBase(20, 1), items: ['a', 'b'].map((uid) => porte(A_DE, uid)) })] });
    const buveur = () => banc.getState().party[1];
    const prendre = (uid: string) => { banc.actions.utiliserLObjet(uid); return draineEtapes(banc.getState, 10, () => 2).map((e) => e.kind); };
    expect([prendre('a'), bonus(buveur())]).toEqual([['operationsDe'], []]);
    expect([prendre('b'), bonus(buveur()), bonus(h(banc))]).toEqual([['operationsDe'], [-20], []]);
  });

  it('un objet sans Dose comptée ne tient aucun compte', () => {
    const banc = bancDe(heros({ items: ['a', 'b'].map((uid) => porte(AUTRE, uid)) }));
    banc.actions.utiliserLObjet('a');
    banc.actions.utiliserLObjet('b');
    expect([bonus(h(banc)), h(banc).dosesDuJour]).toEqual([[1, 1], undefined]);
  });

  it('le dé d’une dose doit dépasser les doses déjà prises : au dé 1 la première agit, la deuxième non ; au dé 2 elle agit', () => {
    const avecDoses = (n: number, de: number) => {
      const c = heros({ dosesDuJour: { [TIREE]: n } });
      jouer(c, [{ op: 'rollThreshold', sides: 10, seuils: [{ atLeast: { dosesDuJour: { id: TIREE } }, ops: [agilite(1)] }] }], {}, deFixe(de));
      return bonus(c);
    };
    expect([avecDoses(1, 1), avecDoses(2, 1), avecDoses(2, 2)]).toEqual([[1], [], [1]]);
  });
});

describe('leverLEffetDurable lève aussi les modificateurs d’incantation de l’objet (MSRC 10 l.77)', () => {
  it('le bonus vaut pour la prochaine incantation résolue, puis tombe ; celui d’une autre source reste', () => {
    const banc = bancDe(heros({ items: [porte(TIREE, 'a')], castPenalties: [{ label: 'Contrecoup', skill: 'langue', mod: -5 }] as unknown as Combatant['castPenalties'] }));
    banc.actions.utiliserLObjet('a');
    draineEtapes(banc.getState, 10, () => 10);
    expect(castPenaltyMod(h(banc), 'langue', undefined, CAT)).toBe(5);
    const c = structuredClone(h(banc));
    banc.setState({ party: [c] });
    const lignes: unknown[] = [];
    emitCombatEvent('onCastResolved', { get: banc.getState, set: banc.setState, battle: undefined as never, self: c, sink: (e) => lignes.push(e), triggerCtx: {} });
    expect(castPenaltyMod(c, 'langue', undefined, CAT)).toBe(-5);
    expect(c.activeEffects ?? []).toEqual([]);
    expect([...lignes, ...banc.getState().pendingLogQueue].length).toBeGreaterThan(0);
  });

  it('un objet qui n’a rien posé n’a rien à lever', () => {
    const c = heros({ castPenalties: [{ label: 'Contrecoup', skill: 'langue', mod: -5 }] as unknown as Combatant['castPenalties'] });
    expect(opSansObjet(c, { op: 'leverLEffetDurable', origine: { id: TIREE } } as GameOp, { catalogue: CAT })).not.toBeNull();
  });
});

describe('convalescenceAbregee (MSRC 10 l.23)', () => {
  const trauma = (sorte: 'fracture' | 'dechirure', jours: number) => {
    const t = traumaAvecConvalescence(dechirureFractureFicheId(sorte, 'mineur', 'brasD'), 3, 'brasD', CAT);
    if (t.joursDus) echeanceTombee(t, jours);
    return t;
  };
  const op: GameOp = { op: 'convalescenceAbregee', lesions: ['fracture', 'luxation'], jours: 1 };

  it('retire un jour à la plus longue fracture seule, la déchirure n’est pas de ses lésions', () => {
    const c = heros({ traumas: avecSequelles(undefined, [trauma('fracture', 32), trauma('fracture', 37), trauma('dechirure', 1)]) });
    const avant = c.traumas!.map((x) => x.recoveryDays!);
    jouer(c, [op]);
    expect(c.traumas!.map((x) => x.recoveryDays!)).toEqual([avant[0], avant[1] - 1, avant[2]]);
  });

  it('avance d’un jour la fin des séquelles d’un membre remis en place', () => {
    const c = heros();
    jouer(c, [agilite(-10)], { effectId: MARQUE_DE_CONVALESCENCE.luxation, defaultUntilTime: 10 * MINUTES_PER_DAY });
    jouer(c, [agilite(-3)], { defaultUntilTime: 10 * MINUTES_PER_DAY });
    jouer(c, [op]);
    expect(c.activeEffects!.map((e) => e.duration)).toEqual([{ scale: 'clock', until: 9 * MINUTES_PER_DAY }, { scale: 'clock', until: 10 * MINUTES_PER_DAY }]);
  });

  it('est sans objet sur une déchirure seule, et sur la dernière journée d’une fracture', () => {
    const [dechire, presqueGueri] = [heros({ traumas: avecSequelles(undefined, [trauma('dechirure', 1)]) }), heros({ traumas: avecSequelles(undefined, [trauma('fracture', 1)]) })];
    expect([dechire, presqueGueri].map((c) => opSansObjet(c, op, { catalogue: CAT }))).toEqual([{ op: 'convalescenceAbregee' }, { op: 'convalescenceAbregee' }]);
  });
});

describe('guerisonDuJour (MSRC 10 l.177, l.201)', () => {
  const blesse = (...ops: GameOp[]) => {
    const c = heros({ wounds: blessuresDeBase(20, 1), characteristics: { endurance: 30 } });
    if (ops.length) jouer(c, ops, { now: 3 * MINUTES_PER_DAY + 60 });
    return c;
  };

  it('change la Difficulté du Test de récupération de sa journée, pas de la suivante', () => {
    const c = blesse({ op: 'guerisonDuJour', difficulty: 'tresFacile' });
    expect([3, 4].map((jour) => testDeRecuperation(c, jour).difficulty)).toEqual(['tresFacile', 'accessible']);
  });

  it('de deux Difficultés le même jour, la plus facile vaut', () => {
    const [remede, camp] = (['tresFacile', 'complexe'] as const).map((difficulty): GameOp => ({ op: 'guerisonDuJour', difficulty }));
    expect([blesse(remede, camp), blesse(camp, remede)].map((c) => testDeRecuperation(c, 3).difficulty)).toEqual(['tresFacile', 'tresFacile']);
  });

  it('vaut une journée de repos, deux si le porteur se repose, aucune un autre jour', () => {
    const rendues = (c: Combatant, jour: number, reposDepuis?: number) => {
      applyRecoveryDay(c, { sl: -4, success: false }, [], CAT, { journeesDeRepos: journeesDeRepos(c, { jour, ...(reposDepuis === undefined ? {} : { reposDepuis }) }, CAT) });
      return c.wounds.current - 1;
    };
    const op: GameOp = { op: 'guerisonDuJour', repos: true };
    const aube = 3 * MINUTES_PER_DAY;
    expect([rendues(blesse(), 3), rendues(blesse(op), 3), rendues(blesse(), 3, aube), rendues(blesse(op), 3, aube), rendues(blesse(op), 4)]).toEqual([0, 3, 3, 6, 0]);
  });
});

describe('diseaseTestMod.transmise : la maladie reçue d’une sorte de créature (MSRC 10 l.127)', () => {
  const MALADIE = 'plaie-de-test';
  const MAL = catalogueDeTest({
    'maladies.json': [{ type: 'maladies', id: MALADIE, label: 'Plaie', source: { book: 'livre-de-base', page: 188 }, contractDifficulty: 'intermediaire', incubation: { dice: { n: 1, sides: 10 }, unite: 'days' }, duration: { dice: { n: 1, sides: 10 }, unite: 'days' }, symptoms: [] }],
  });
  const recueDe = (groupe: string | null, trait: string | null) => {
    const c = heros();
    const auteur = combattantDeTest({ id: 'e', label: 'E', camp: 'ennemis', groups: groupe ? [groupe] : [], traits: trait ? [{ id: trait }] : [] } as SurchargeDeCombattant);
    jouer(c, [{ op: 'exposeDisease', disease: { id: MALADIE } } as GameOp], { caster: auteur, catalogue: MAL });
    const [exposition] = c.diseaseExposure!;
    applyContraction(c, MALADIE, false, auxDes(desDuTest, MAL), 0, { instant: true, transmetteur: exposition.transmetteur }, MAL);
    jouer(c, [{ op: 'diseaseTestMod', transmise: { groupe: { id: 'mort-vivant' }, trait: { id: 'infecte' } }, amount: 20 }], { catalogue: MAL });
    return diseaseTestModLines(c, MALADIE, MAL).mods.map((l) => l.value);
  };

  it('aide contre celle du Mort-vivant Infecté, pas contre celle d’un vivant ni d’un Mort-vivant sans le Trait', () => {
    expect([recueDe('mort-vivant', 'infecte'), recueDe('peaux-vertes', 'infecte'), recueDe('mort-vivant', null)]).toEqual([[20], [], []]);
  });

  it('une maladie dont la source est inconnue n’en profite pas', () => {
    const c = heros();
    applyContraction(c, MALADIE, false, auxDes(desDuTest, MAL), 0, { instant: true }, MAL);
    jouer(c, [{ op: 'diseaseTestMod', transmise: { groupe: { id: 'mort-vivant' } }, amount: 20 }, { op: 'diseaseTestMod', amount: 5 }], { catalogue: MAL });
    expect(diseaseTestModLines(c, MALADIE, MAL).mods.map((l) => l.value)).toEqual([5]);
  });
});

describe('effetDurable suit la durée de la prise (MSRC 10 l.129)', () => {
  it('dure ce que dure l’objet, et reste sans terme quand rien n’en donne', () => {
    const [date, sansTerme] = [heros(), heros()];
    jouer(date, [{ op: 'effetDurable', effet: 'paleur-cadaverique' }], { defaultUntilTime: 180 });
    jouer(sansTerme, [{ op: 'effetDurable', effet: 'paleur-cadaverique' }]);
    expect([date, sansTerme].map((c) => c.activeEffects![0].duration)).toEqual([{ scale: 'clock', until: 180 }, { scale: 'permanent' }]);
  });
});
