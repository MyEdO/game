/**
 * Ce qu'un coup fait aux AUTRES attend le Destin de sa victime : « Comment ça a pu rater ? » (LDB 17 l.32) le fait tomber
 * avec le coup ; « Meurs un autre jour » (l.31), le refus, ou un porteur sans Destin le gardent. #2965
 */
import { applyOps } from '../engine/ops';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { heroDuDuel, INCANTATION_CRITIQUE, MELEE, ouvrirLeDuel, SORT_A_DEGATS } from './combatDeTest.testkit';
import { frapper } from './coupHorsBataille.testkit';
import { avanceEtapeCascade, draineCascade, poseSurDeNonTombe, tirerLesLocalisations } from './cascade.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { type ApplicationDuCoup } from './combat/coup';
import { PASSE } from './laissezPasser.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { createHero } from '../engine/character';
import { elanDe, poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { setEngaged } from '../engine/engagement';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';
import { naitreLaTouche } from '../engine/modeDeCombat';

afterEach(() => { vi.restoreAllMocks(); });

const vivant = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

/** Le héros H, à 1 Blessure et `fate` Points de Destin, et son allié T, Engagés à E. */
function duel(regles: Parameters<typeof catalogueDuBanc>[0] = {}, fate = 1) {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ ...SANS_DEROUTE, 'combat-deviation-critique': false, ...regles }) });
  const { H, E, T } = ouvrirLeDuel(banc, { scene: testScene(), party: [heroDuDuel(), createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'T', seed: 2 })] }, 'enc-mutants', 'groupe');
  poserLesBlessures(H, { ...H.wounds, current: 1 });
  H.fate = fate;
  setEngaged(E, H);
  setEngaged(E, T!);
  return { banc, H, E, T: T! };
}

/** Le coup de E sur H, d'un double qui le dépasse : Mâchoire fracturée, puis Décapitation (LDB 18 l.53). */
function coupLetal(banc: Banc, H: Combatant, E: Combatant, arme: Weapon = MELEE): void {
  frapper(banc, E, H, [11, 90, 1], arme);
  tirerLesLocalisations(banc.getState);
  expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(53), () => 'subir')).toBe('deviation');
  expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100), () => 'subir')).toBe('deviation');
}

type Issue = 'eviter' | 'survivre' | 'accepter';
/** Le Destin de H tranché, puis ce qui attendait joué. */
function trancher(banc: Banc, H: Combatant, issue: Issue): void {
  expect(banc.getState().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
  banc.getState().fenetreChoisir('destin', 'issue', issue);
  draineCascade(banc.getState);
}

/** Les effets d'un coup sur les autres : ce que le montage pose, ce qu'un coup qui porte laisse, ce que laisse un coup évité. */
const EFFETS: Record<string, { regles?: Parameters<typeof catalogueDuBanc>[0]; poser?: (d: ReturnType<typeof duel>) => void; arme?: Weapon; lire: (d: ReturnType<typeof duel>) => unknown; porte: unknown; evite: unknown }> = {
  'l’Avantage de la touche, le Renversement connu mais non armé (LDB 14 l.217 ; LDB 10 l.1008)': {
    poser: ({ H, E }) => { E.talents = [...E.talents, { talentId: 'renversement', times: 1 }]; poserLElan(H, 3); },
    lire: ({ banc, E }) => elanDe(vivant(banc, E.id)), porte: 1, evite: 0,
  },
  'l’Avantage de groupe de la touche, le Renversement connu mais non armé (AA 86 l.87-93)': {
    regles: { 'combat-aa-avantage-groupe': true },
    poser: ({ banc, E }) => { E.talents = [...E.talents, { talentId: 'renversement', times: 1 }]; banc.getState().battle!.advantagePools = { groupe: 3, ennemis: 1 }; },
    lire: ({ banc }) => banc.getState().battle!.advantagePools, porte: { groupe: 3, ennemis: 2 }, evite: { groupe: 3, ennemis: 1 },
  },
  'le Critique non létal qui précède le Critique létal (`onCrit`)': {
    arme: { ...MELEE, qualities: [{ id: 'ramure-prise-de-force' }] },
    lire: ({ banc, E }) => hasCondition(vivant(banc, E.id), COND.hemorragique), porte: true, evite: false,
  },
};

describe('« Comment ça a pu rater ? » : le coup évité ne laisse rien aux autres (LDB 17 l.32)', () => {
  for (const [cas, { regles, poser, arme, lire, porte, evite }] of Object.entries(EFFETS)) {
    for (const [issue, attendu] of [['eviter', evite], ['survivre', porte], ['accepter', porte]] as const) {
      it(`${cas} : ${issue}`, () => {
        const d = duel(regles);
        poser?.(d);
        coupLetal(d.banc, d.H, d.E, arme);
        trancher(d.banc, d.H, issue);
        expect(lire(d)).toEqual(attendu);
      });
    }
    it(`${cas} : sans Destin, le coup le garde`, () => {
      const d = duel(regles, 0);
      poser?.(d);
      coupLetal(d.banc, d.H, d.E, arme);
      draineCascade(d.banc.getState);
      expect(d.banc.getState().pendingFateSave).toBeNull();
      expect(lire(d)).toEqual(porte);
    });
  }

  it.each([['eviter', 4], ['survivre', 4], ['accepter', 3]] as const)('l’attaquant au Cœur de traître gagne le Destin que son coup fait perdre : %s (LDB 46 l.79)', (issue, attendu) => {
    const { banc, H, E } = duel();
    E.fate = 3;
    applyOps(E, [{ op: 'regainDeFortune', jusqua: 'intermedeOuTrahison', rendTout: true }], { idNeuf: idsDeTest, auteurId: null, catalogue: banc.getState().catalogue });
    coupLetal(banc, H, E);
    trancher(banc, H, issue);
    expect(vivant(banc, E.id).fate).toBe(attendu);
  });

  for (const groupe of [false, true]) {
    it.each([['eviter', 1], ['survivre', 0], ['accepter', 1]] as const)(`l’échange perdu par E, dont le Critique tue H, garde son issue${groupe ? ', réserves de camp' : ''} (LDB 14 l.3, l.217) : %s`, (issue, deH) => {
      const { banc, H, E } = duel({ 'combat-aa-avantage-groupe': groupe });
      for (const c of [H, E]) c.characteristics['capacite-de-combat'] = 60;
      poserLElan(E, 3);
      if (groupe) banc.getState().battle!.advantagePools = { groupe: 0, ennemis: 3 };
      const res = frapper(banc, E, H, [22, 5, 1, 100, 100, 100], MELEE);
      expect(res, 'chemin : E perd l’échange, son double reste un Critique').toMatchObject({ hit: false, advantageTo: 'defenseur' });
      const reserves = () => ({ ...banc.getState().battle!.advantagePools! });
      const gagnees = groupe ? reserves() : null;
      tirerLesLocalisations(banc.getState);
      while (!banc.getState().pendingFateSave) expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100), () => 'subir'), 'chemin : une étape du coup').toBeDefined();
      trancher(banc, H, issue);
      if (gagnees) expect([reserves(), elanDe(vivant(banc, H.id))], 'l’issue de l’échange reste').toEqual([gagnees, gagnees.groupe]);
      else expect([elanDe(vivant(banc, E.id)), elanDe(vivant(banc, H.id))]).toEqual([0, deH]);
      if (issue === 'eviter') expect(vivant(banc, H.id).gainedAdvThisRound, 'il a gagné un Avantage ce Round (LDB 14 l.217)').toBe(true);
    });
  }

  it.each([['eviter'], ['survivre']] as const)('H, qui attaque et perd l’échange, évite le Critique de la parade, pas la perte de ses Avantages (LDB 14 l.217) : %s', (issue) => {
    const { banc, H, E } = duel();
    for (const c of [H, E]) c.characteristics['capacite-de-combat'] = 60;
    poserLElan(H, 3);
    frapper(banc, H, E, [85, 11, ...Array<number>(30).fill(100)]);
    while (!banc.getState().pendingFateSave) expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100), () => 'subir'), 'chemin : une étape du coup').toBeDefined();
    trancher(banc, H, issue);
    expect(elanDe(vivant(banc, H.id))).toBe(0);
  });

  it.each([['survivre'], ['accepter']] as const)('une perte de E pendant le coup lui ôte l’Avantage pour de bon (LDB 14 l.217) : %s', (issue) => {
    const { banc, H, E } = duel();
    poserLElan(E, 3);
    poserLesBlessures(E, { ...E.wounds, current: 40 });
    H.traits = [...(H.traits ?? []), { id: 'sang-corrosif' }];
    coupLetal(banc, H, E);
    const avant = elanDe(vivant(banc, E.id));
    expect(avant, 'chemin : E a gagné le coup').toBe(4);
    trancher(banc, H, issue);
    expect([vivant(banc, E.id).wounds.current < 40, elanDe(vivant(banc, E.id))]).toEqual([true, 0]);
  });

  it.each([[0, null, 1], [1, 'eviter', 0], [1, 'survivre', 1]] as const)('la seconde arme qui tue d’office un Inconscient vaut son Avantage (LDB 10 l.769 ; LDB 16 l.113) : Destin %s, %s', (fate, issue, gagne) => {
    const { banc, H, E } = duel({ 'combat-cible-inconsciente': 'mort-auto' }, fate);
    poserLEtat(H, COND.inconscient, 1, banc.getState().catalogue, { auteur: null });
    const res = naitreLaTouche({ autoKill: true, attackerRoll: 12, netSL: 1, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee');
    applyAttackResult(banc.getState, banc.setState, E, H, MELEE, res, { suite: { passe: PASSE, enchainement: { mode: 'aucun' }, deferAttackerAdvantage: true, secondeFrappe: true } } as ApplicationDuCoup);
    if (issue) trancher(banc, H, issue);
    expect(elanDe(vivant(banc, E.id))).toBe(gagne);
  });

  it('le premier gain d’Avantage du Round se défait avec le coup (LDB 13 l.123)', () => {
    for (const [issue, gagne] of [['eviter', false], ['survivre', true]] as const) {
      const { banc, H, E } = duel();
      coupLetal(banc, H, E);
      expect(vivant(banc, E.id).gainedAdvThisRound).toBe(true);
      trancher(banc, H, issue);
      expect(!!vivant(banc, E.id).gainedAdvThisRound, issue).toBe(gagne);
    }
  });

  /** L'éclair d'un Sort des Cieux frappe, autour de sa cible H, son allié T. LDB 48 l.106 */
  for (const critique of [true, false]) {
    it.each([['eviter', false], ['survivre', true]] as const)(`l’attribut des Cieux d’un Sort${critique ? ' à l’Incantation Critique' : ''} épargne les voisins d’un coup évité : %s`, (issue, touche) => {
      const { banc, H, E, T } = duel();
      H.characteristics.endurance = 15;
      poserLesBlessures(T, { ...T.wounds, current: 12 });
      E.pos = { x: 5, y: 5 };
      H.pos = { x: 10, y: 10 };
      T.pos = { x: 10, y: 11 };
      imposerLesD100(...Array<number>(40).fill(100));
      applyCast(banc.getState, banc.setState, PASSE, E, [H], { ...(SORT_A_DEGATS as object), domain: { id: 'cieux' } } as typeof SORT_A_DEGATS, { ...INCANTATION_CRITIQUE, isCritical: critique }, false, ...(critique ? ['critique' as const] : []));
      while (!banc.getState().pendingFateSave) expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100), () => 'subir'), 'chemin : une étape du coup').toBeDefined();
      expect(vivant(banc, T.id).wounds.current, 'il attend le choix').toBe(12);
      trancher(banc, H, issue);
      expect(vivant(banc, T.id).wounds.current < 12).toBe(touche);
    });
  }

  /** Sang corrosif : les Engagés de H, dont E, perdent 1d10 Blessures à sa perte. LDB 85 l.310 */
  const corrosif = (d: ReturnType<typeof duel>) => { d.H.traits = [...(d.H.traits ?? []), { id: 'sang-corrosif' }]; poserLesBlessures(d.E, { ...d.E.wounds, current: 40 }); return d; };
  for (const relue of [false, true]) {
    it(`le Sang corrosif de la victime${relue ? ', partie relue avant le choix' : ''} : évité, aucun Engagé ne perd rien`, () => {
      const { banc, H, E } = corrosif(duel());
      coupLetal(banc, H, E);
      expect(vivant(banc, E.id).wounds.current, 'il attend le choix').toBe(40);
      if (relue) chargerSurLeBanc(banc, sauverLeBanc(banc));
      trancher(banc, H, 'eviter');
      expect(vivant(banc, E.id).wounds.current).toBe(40);
    });
    it(`le Sang corrosif de la victime${relue ? ', partie relue avant le choix' : ''} : survécue ou morte, ses Engagés le subissent`, () => {
      for (const issue of ['survivre', 'accepter'] as const) {
        const { banc, H, E } = corrosif(duel());
        coupLetal(banc, H, E);
        if (relue) chargerSurLeBanc(banc, sauverLeBanc(banc));
        trancher(banc, H, issue);
        expect(vivant(banc, E.id).wounds.current, issue).toBeLessThan(40);
      }
    });
  }

  it.each([['eviter', false], ['survivre', true], ['accepter', true]] as const)('le Sang corrosif d’une victime Inconsciente, que sa mort délie avant le choix : %s', (issue, perdu) => {
    const { banc, H, E } = corrosif(duel());
    poserLEtat(H, COND.inconscient, 1, banc.getState().catalogue, { auteur: null });
    coupLetal(banc, H, E);
    expect([vivant(banc, H.id).engagedWith, vivant(banc, E.id).wounds.current], 'chemin : H délié, son Sang attend').toEqual([[], 40]);
    trancher(banc, H, issue);
    expect([vivant(banc, E.id).wounds.current < 40, vivant(banc, E.id).engagedWith?.includes(H.id)]).toEqual([perdu, issue === 'eviter']);
  });

  for (const relue of [false, true]) {
    it.each([['eviter', false], ['survivre', true], ['accepter', true]] as const)(`le Sang corrosif du Sort dont le Critique attend l’étape Dévier/Subir${relue ? ', partie relue avant elle' : ''} : %s`, (issue, perdu) => {
      const { banc, H, E } = corrosif(duel({ 'combat-deviation-critique': true }));
      poserLesBlessures(H, { ...H.wounds, current: 12 });
      H.armour = { tete: 6, brasG: 6, brasD: 6, corps: 6, jambeG: 6, jambeD: 6 };
      E.talents = [...E.talents, { talentId: 'diction-instinctive', times: 1 }];
      imposerLesD100(1, 100);
      applyCast(banc.getState, banc.setState, PASSE, E, [H], SORT_A_DEGATS, INCANTATION_CRITIQUE, false, 'critique');
      expect([vivant(banc, H.id).wounds.current, vivant(banc, E.id).wounds.current], 'chemin : le Sort a blessé H, son Sang attend').toEqual([9, 40]);
      if (relue) { chargerSurLeBanc(banc, sauverLeBanc(banc)); imposerLesD100(1, 100); }
      tirerLesLocalisations(banc.getState);
      while (!banc.getState().pendingFateSave) expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100), () => 'subir'), 'chemin : une étape du coup').toBeDefined();
      expect(vivant(banc, E.id).wounds.current, 'il attend le choix').toBe(40);
      trancher(banc, H, issue);
      expect(vivant(banc, E.id).wounds.current < 40).toBe(perdu);
    });
  }

  it('le Sang corrosif du Sort dont le Critique est dévié se joue une fois l’étape close', () => {
    const { banc, H, E } = corrosif(duel({ 'combat-deviation-critique': true }));
    poserLesBlessures(H, { ...H.wounds, current: 12 });
    H.armour = { tete: 6, brasG: 6, brasD: 6, corps: 6, jambeG: 6, jambeD: 6 };
    E.talents = [...E.talents, { talentId: 'diction-instinctive', times: 1 }];
    imposerLesD100(1, 100);
    applyCast(banc.getState, banc.setState, PASSE, E, [H], SORT_A_DEGATS, INCANTATION_CRITIQUE, false, 'critique');
    expect(vivant(banc, E.id).wounds.current).toBe(40);
    draineCascade(banc.getState, 20, undefined, () => 'devier');
    expect(banc.getState().pendingFateSave).toBeNull();
    expect(vivant(banc, E.id).wounds.current).toBeLessThan(40);
  });

  /** H chante, T sous l'effet de sa Chanson. MDG 39 l.38 */
  const chant = (d: ReturnType<typeof duel>) => {
    d.H.singingShanty = { shantyId: 'chant-de-test', label: 'Chant' } as never;
    d.T.activeEffects = [{ label: 'Chant', bonus: 0, duration: { scale: 'permanent' }, effectId: 'chant-de-test' }] as never;
    return d;
  };
  it.each([['eviter', 1], ['survivre', 0]] as const)('la Chanson de marin de la victime : %s', (issue, restent) => {
    const { banc, H, E, T } = chant(duel());
    coupLetal(banc, H, E);
    trancher(banc, H, issue);
    expect((vivant(banc, T.id).activeEffects ?? []).filter((e) => e.effectId === 'chant-de-test')).toHaveLength(restent);
    expect(!!vivant(banc, H.id).singingShanty).toBe(!!restent);
  });

  it('la Chanson de marin prend fin aux Dégâts d’un Sort (MDG 39 l.38)', () => {
    const { banc, H, E, T } = chant(duel());
    poserLesBlessures(H, { ...H.wounds, current: 12 });
    applyCast(banc.getState, banc.setState, PASSE, E, [H], SORT_A_DEGATS, { ...INCANTATION_CRITIQUE, isCritical: false }, false);
    expect(vivant(banc, H.id).wounds.current).toBe(9);
    expect((vivant(banc, T.id).activeEffects ?? []).filter((e) => e.effectId === 'chant-de-test')).toEqual([]);
  });

  it.each([['eviter', 0], ['survivre', 1]] as const)('le balayage d’une créature de grande Taille n’enchaîne que sur un coup qui a porté (LDB 85 l.362) : %s', (issue, enchaines) => {
    const { banc, H, E, T } = duel();
    E.size = 'grande';
    E.pos = { x: 11, y: 10 };
    H.pos = { x: 10, y: 10 };
    T.pos = { x: 10, y: 11 };
    for (const c of [H, T]) poserLEtat(c, COND.surpris, 1, banc.getState().catalogue);
    frapper(banc, E, H, [10, 90], MELEE);
    expect(avanceEtapeCascade(banc.getState, poseSurDeNonTombe(100), () => 'subir')).toBe('deviation');
    const coups = () => banc.getState().battle!.log.filter((l) => l.actorId === E.id && l.targetId === T.id && l.entree.sorte === 'coup').length;
    expect(coups(), 'il attend le choix').toBe(0);
    trancher(banc, H, issue);
    expect(coups()).toBe(enchaines);
  });
});
