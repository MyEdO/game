import { describe, it, expect, afterEach } from 'vitest';
import { appliquerMortSubite, applyZeroWounds, tickDeath, hasCondition, inDeathCondition } from './conditions';
import { isOutOfAction, usesSuddenDeath, poserLEtat } from './poseDesEtats';
import { setConditionGainedHook, stacks } from './pionsDEtat';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { composer } from '../data/schemas/catalogue/catalogue';
import { REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { setRule, resetRule } from './policy';
import type { Combatant } from './types';
import { ELAN_NUL } from './elan';
import type { Applique } from './faits';
import { donneeDe, faitDEtat } from './journal.testkit';
import { blessuresDeBase, blessuresSurLeProfil, blesseDeTest, FICHE_DE_TEST } from './combattantDeTest.testkit';

const mk = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    name: 'C',
    camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 }, // BE=3
    wounds: blessuresDeBase(12, 10),
    conditions: [],
    skills: [],
    advantage: ELAN_NUL,
    ...over,
  })) as unknown as Combatant;

describe('Modèle de mort (LDB 18-Traumatisme)', () => {
  it("héros à 0 PB n'est PAS hors de combat (À Terre, agit encore)", () => {
    expect(isOutOfAction(mk({ wounds: blessuresDeBase(12, 0) }))).toBe(false);
  });
  describe('figurant à 0 PB exact : la Mort Subite suit le déclencheur du mode', () => {
    afterEach(() => resetRule('combat-aa-blessures'));
    const e = () => mk({ camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, wounds: blessuresDeBase(12, 0) });
    it("'ldb' : à 0 exact, ni dépassement ni sortie (LDB 18 l.46) — À Terre, horloge de LDB 18 l.15", () => {
      const f = e();
      expect(usesSuddenDeath(f)).toBe(true);
      expect(isOutOfAction(f)).toBe(false);
      applyZeroWounds(f, null, []);
      expect(hasCondition(f, 'a-terre')).toBe(true);
      tickDeath(f, []);
      expect(f.roundsAtZero).toBe(1);
    });
    it("'aa' : atteindre 0 Blessure met hors de combat (AA 45 l.43)", () => {
      setRule('combat-aa-blessures', 'aa');
      expect(isOutOfAction(e())).toBe(true);
    });
    it("'aa' : un PNJ à Talent Chanceux n'est pas un figurant (AA 45 l.45)", () => {
      setRule('combat-aa-blessures', 'aa');
      const chanceux = mk({ camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, important: false, talents: [{ talentId: 'chanceux', times: 1 }], wounds: { current: 0, max: 12 } } as Partial<Combatant>);
      expect(usesSuddenDeath(chanceux)).toBe(false);
      expect(isOutOfAction(chanceux)).toBe(false);
      const important = mk({ camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, important: true, wounds: { current: 0, max: 12 } } as Partial<Combatant>);
      expect(usesSuddenDeath(important)).toBe(true);
    });
  });
  it('Mort subite : les Blessures restantes perdues, puis l’Inconscient du figurant, chacun par son fait (LDB 18 l.44, l.46)', () => {
    const f = blesseDeTest(2, { id: 'f', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST });
    const log: Applique = [];
    appliquerMortSubite(f, null, log);
    expect(log.map(donneeDe)).toEqual([{ genre: 'blessures', cible: 'f', camp: 'ennemis', valeur: -2 }, faitDEtat('f', 'inconscient')]);
  });
  describe('Mort Subite — portée réglable (LDB 18 l.42) ; jamais les PJ', () => {
    afterEach(() => resetRule('combat-mort-subite'));
    const fig = mk({ camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST });
    const vip = mk({ camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, important: true } as Partial<Combatant>);
    const hero = mk({ camp: 'groupe' });
    it.each(['groupe', 'ennemis'] as const)('un héros né de la création, au camp %s : figurant quand son engagement le dit, jamais important ni joueur, quel que soit le mode (LDB 18 l.46 ; MyEdO/game#5979)', (camp) => {
      for (const mode of ['figurants', 'tous', 'off'] as const) {
        setRule('combat-mort-subite', mode);
        expect([false, true, undefined].map((important) => usesSuddenDeath(mk({ camp, important }))), mode).toEqual([mode !== 'off', false, false]);
      }
    });
    it("'figurants' (défaut) : figurants oui, PNJ important non, PJ non", () => {
      expect(usesSuddenDeath(fig)).toBe(true);
      expect(usesSuddenDeath(vip)).toBe(false);
      expect(usesSuddenDeath(hero)).toBe(false);
    });
    it("'tous' : tous les non-héros (PNJ important inclus), PJ jamais", () => {
      setRule('combat-mort-subite', 'tous');
      expect(usesSuddenDeath(vip)).toBe(true);
      expect(usesSuddenDeath(hero)).toBe(false);
    });
    it("'off' : personne, même les figurants", () => {
      setRule('combat-mort-subite', 'off');
      expect(usesSuddenDeath(fig)).toBe(false);
    });
  });
  it('Inconscient ou mort = hors de combat', () => {
    expect(isOutOfAction(mk({ conditions: [{ id: 'inconscient', value: 1 }] }))).toBe(true);
    expect(isOutOfAction(mk({ dead: true }))).toBe(true);
  });
  it('applyZeroWounds : à 0 PB → À Terre', () => {
    const h = mk({ wounds: blessuresDeBase(12, 0) });
    applyZeroWounds(h, null, []);
    expect(hasCondition(h, 'a-terre')).toBe(true);
  });
  it('tickDeath : à 0 PB, Inconscient après BE rounds, dit par son fait (LDB 18 l.15)', () => {
    const h = mk({ id: 'h', wounds: blessuresDeBase(12, 0), roundsAtZero: 3 }); // BE=3 ; 3→4 > 3
    const a: Applique = [];
    tickDeath(h, a);
    expect(a.map(donneeDe)).toEqual([faitDEtat('h', 'inconscient')]);
  });
  it('tickDeath : mode AA, à 0 PB, Inconscient après BE Rounds (LDB 18 l.15 ; #1595 c.6219559935)', () => {
    setRule('combat-aa-blessures', 'aa');
    try {
      const h = mk({ wounds: blessuresDeBase(12, 0), roundsAtZero: 3 }); // BE=3 ; 3→4 > 3
      tickDeath(h, []);
      expect(hasCondition(h, 'inconscient')).toBe(true);
    } finally { resetRule('combat-aa-blessures'); }
  });
  it('tickDeath : mode AA, contrôle sous le seuil — à 0 PB depuis BE Rounds, encore conscient', () => {
    setRule('combat-aa-blessures', 'aa');
    try {
      const h = mk({ wounds: blessuresDeBase(12, 0), roundsAtZero: 2 }); // BE=3 ; 2→3, pas > 3
      tickDeath(h, []);
      expect(hasCondition(h, 'inconscient')).toBe(false);
      expect(h.roundsAtZero).toBe(3);
    } finally { resetRule('combat-aa-blessures'); }
  });
  it('tickDeath : à 0 PB Inconscient + critiques > BE → condition de mort remplie, sans mort (LDB 18 l.34)', () => {
    const h = mk({ wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }], criticalWounds: 4 }); // BE=3
    tickDeath(h, []);
    expect(h.dead ?? false).toBe(false);
    expect(inDeathCondition(h)).toBe(true);
  });
  it.each(['ldb', 'aa'] as const)("tickDeath (%s) : passé le seuil, l'Inconscient porté ne se regagne pas (LDB 18 l.15 ; LDB 16 l.115)", (regime) => {
    if (regime === 'aa') setRule('combat-aa-blessures', 'aa');
    const rounds: number[] = [];
    let round = 0;
    const precedent = setConditionGainedHook((_c, id) => { if (id === 'inconscient') rounds.push(round); });
    try {
      const h = mk({ wounds: blessuresDeBase(12, 0) }); // BE=3
      for (round = 1; round <= 10; round++) tickDeath(h, []);
      expect(rounds).toEqual([4]);
      expect(stacks(h, 'inconscient')).toBe(1);
    } finally {
      setConditionGainedHook(precedent);
      resetRule('combat-aa-blessures');
    }
  });
  it("tickDeath : l'Inconscient d'une Critique porté avant le seuil devient durable au franchissement, une réaction, puis plus rien (LDB 18 l.15, l.53)", () => {
    const h = mk({ wounds: blessuresDeBase(12, 0) }); // BE=3
    poserLEtat(h, 'inconscient', 1, catalogueDuProcessus(), { auteur: 'source', duree: { finDeRencontre: true } });
    const rounds: number[] = [];
    let round = 0;
    const precedent = setConditionGainedHook((_c, id) => { if (id === 'inconscient') rounds.push(round); });
    try {
      const duree = () => h.conditions.find((x) => x.id === 'inconscient')?.finDeRencontre;
      for (round = 1; round <= 3; round++) tickDeath(h, []);
      expect(duree()).toBe(true);
      for (; round <= 10; round++) tickDeath(h, []);
      expect(rounds).toEqual([4]);
      expect(duree()).toBeUndefined();
      expect(stacks(h, 'inconscient')).toBe(1);
    } finally {
      setConditionGainedHook(precedent);
    }
  });
  it.each(['ldb', 'aa'] as const)("tickDeath (%s) : la limite passée sous le compte sans franchissement pose l'Inconscient absent, une fois (LDB 18 l.15)", (regime) => {
    if (regime === 'aa') setRule('combat-aa-blessures', 'aa');
    const rounds: number[] = [];
    let round = 0;
    const precedent = setConditionGainedHook((_c, id) => { if (id === 'inconscient') rounds.push(round); });
    try {
      const h = mk({ wounds: blessuresDeBase(12, 0) });
      h.characteristics.endurance = 40; // BE=4
      for (round = 1; round <= 4; round++) tickDeath(h, []);
      h.characteristics.endurance = 20; // BE=2, sous le compte de 4
      for (; round <= 10; round++) tickDeath(h, []);
      expect(rounds).toEqual([5]);
      expect(stacks(h, 'inconscient')).toBe(1);
    } finally {
      setConditionGainedHook(precedent);
      resetRule('combat-aa-blessures');
    }
  });
  describe.each(['ldb', 'aa'] as const)('tickDeath (%s) : n Rounds d’un appel valent n appels (LDB 18 l.15)', (regime) => {
    it.each([
      { depart: 0, n: 2 }, { depart: 1, n: 3 }, { depart: 2, n: 4 }, { depart: 0, n: 9 }, { depart: 5, n: 3 },
    ])('à $depart Rounds à 0, $n Rounds', ({ depart, n }) => {
      if (regime === 'aa') setRule('combat-aa-blessures', 'aa');
      try {
        const dUnCoup = mk({ id: 'h', wounds: blessuresDeBase(12, 0), roundsAtZero: depart });
        const unParUn = mk({ id: 'h', wounds: blessuresDeBase(12, 0), roundsAtZero: depart });
        const a: Applique = [];
        const b: Applique = [];
        tickDeath(dUnCoup, a, catalogueDuProcessus(), n);
        for (let i = 0; i < n; i++) tickDeath(unParUn, b);
        expect(dUnCoup).toEqual(unParUn);
        expect(a.map(donneeDe)).toEqual(b.map(donneeDe));
      } finally {
        resetRule('combat-aa-blessures');
      }
    });
  });
  it.each([2, 3, 5, 8])('tickDeath (crb) : %i Rounds d’un appel décomptent la mort lente comme autant d’appels, plancher 0 (CRB 038 l.92)', (n) => {
    const cat = composer({ 'reglesOptionnelles.json': REGLES_DES_FLUX }, { coeur: '5e', regles: {} });
    const dUnCoup = mk({ wounds: blessuresDeBase(12, 0), roundsAvantMortParCritiques: 5 });
    const unParUn = mk({ wounds: blessuresDeBase(12, 0), roundsAvantMortParCritiques: 5 });
    tickDeath(dUnCoup, [], cat, n);
    for (let i = 0; i < n; i++) tickDeath(unParUn, [], cat);
    expect(dUnCoup).toEqual(unParUn);
    expect(dUnCoup.roundsAvantMortParCritiques).toBe(Math.max(0, 5 - n));
  });
  it('tickDeath : un combattant guéri (PB>0) remet roundsAtZero à 0', () => {
    const h = mk({ wounds: blessuresDeBase(12, 5), roundsAtZero: 2 });
    tickDeath(h, []);
    expect(h.roundsAtZero).toBe(0);
  });
});

describe("OBJET INERTE (affût d'artillerie) — ni À Terre ni Inconscient à 0 PB", () => {
  const engin = (over: Partial<Combatant> = {}): Combatant =>
    mk(blessuresSurLeProfil({ inert: true, bodyShape: 'engin', wounds: blessuresDeBase(0),
      characteristics: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 }, ...over }) as unknown as Partial<Combatant>);
  it("inert allié (camp: 'groupe') à 0 PB : applyZeroWounds ne pose PAS À Terre", () => {
    const e = engin({ camp: 'groupe' });
    applyZeroWounds(e, null, []);
    expect(hasCondition(e, 'a-terre')).toBe(false);
  });
  it("inert allié : tickDeath ne pose PAS Inconscient même après plusieurs rounds (BE=0)", () => {
    const e = engin({ camp: 'groupe', roundsAtZero: 5 } as Partial<Combatant>);
    tickDeath(e, []);
    expect(hasCondition(e, 'inconscient')).toBe(false);
  });
  it("inert ennemi (camp: 'ennemis') : ni À Terre ni Inconscient", () => {
    const e = engin({ camp: 'ennemis', roundsAtZero: 5 } as Partial<Combatant>);
    applyZeroWounds(e, null, []); tickDeath(e, []);
    expect(hasCondition(e, 'a-terre')).toBe(false);
    expect(hasCondition(e, 'inconscient')).toBe(false);
  });
  it('hors de combat à 0 PB, détruit ou éjecté', () => {
    expect(isOutOfAction(engin({ wounds: blessuresDeBase(35) }))).toBe(false);
    expect(isOutOfAction(engin())).toBe(true);
    expect(isOutOfAction(engin({ dead: true }))).toBe(true);
    expect(isOutOfAction(engin({ outOfRencontre: true }))).toBe(true);
  });
});

describe('Destin — états dérivés', () => {
  const dying = (over: Partial<Combatant> = {}): Combatant =>
    mk({ wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }], criticalWounds: 4, ...over }); // BE=3
  it('outOfRencontre = hors de combat (mais pas mort)', () => {
    const h = mk({ outOfRencontre: true });
    expect(isOutOfAction(h)).toBe(true);
    expect(h.dead ?? false).toBe(false);
  });
  it('inDeathCondition : Inconscient + 0 PB + critiques > BE', () => {
    expect(inDeathCondition(dying())).toBe(true);
    expect(inDeathCondition(mk({ wounds: blessuresDeBase(12, 5) }))).toBe(false); // pas à 0
    expect(inDeathCondition(dying({ dead: true }))).toBe(false); // déjà mort
    expect(inDeathCondition(dying({ outOfRencontre: true }))).toBe(false); // déjà éjecté
  });
});
