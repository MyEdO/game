import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etat';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import { applyEffects, jouerFlowEntier } from './combatEffects';
import { finalizeBattle } from './combatFlow';
import { ecrireActeur, inBattleId } from './monde/combatants';
import { seedBattleRng } from './battleRng';
import { bourseOf } from '../engine/bourse';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { ACTION_CANDIDATES } from './actionRegistry';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { Combatant } from '../engine/types';
import { draineEtapes } from './cascade.testkit';
import { effetDArgentDuGroupe } from './monde/flow';
import { PSY } from '../engine/psychology';
import { ciblePsy } from '../engine/psych/ciblage';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// #2312 : un effet de jeu joué en combat écrit le combattant ET le héros du groupe (`ecrireActeur`).

const SOLDAT = { idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 } as const;

function poserGroupe(): Combatant {
  const hero = createHero(SOLDAT);
  hero.talents.push({ talentId: 'magie-mineure', times: 1 });
  hero.spells = [];
  banc.setState({ battle: null, party: [hero], pendingCascade: null, pendingRoundStart: null, journal: [] });
  banc.getState().lancerLaScene(testScene());
  return hero;
}

function entrerEnCombat(): void {
  seedBattleRng(777);
  banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
}

const jouer = (e: Effect) => jouerFlowEntier(applyEffects(() => banc.getState(), banc.setState, [e]));
const auGroupe = (id: string) => banc.getState().party.find((h) => h.id === id)!;
const auCombat = (id: string) => inBattleId(banc.getState().battle, id)!;

/** Chaque handler de la classe : l'effet, et ce qu'il a écrit sur une copie du héros. */
const HANDLERS: { nom: string; effet: (id: string) => Effect; ecrit: (c: Combatant) => unknown; avant?: (id: string) => void }[] = [
  { nom: 'giveTrapping', effet: (id) => ({ type: 'giveTrapping', objet: { id: 'corde' }, heroId: id }), ecrit: (c) => (c.items ?? []).filter((i) => i.trappingId === 'corde').length },
  { nom: 'learnSpell', effet: (id) => ({ type: 'learnSpell', sort: { id: 'sommeil' }, heroId: id }), ecrit: (c) => (c.spells ?? []).includes('sommeil') },
  {
    nom: 'restoreFortune',
    avant: (id) => banc.setState((s) => ecrireActeur(s, id, (h) => ({ ...h, fortune: 0 }))),
    effet: () => ({ type: 'restoreFortune' }),
    ecrit: (c) => c.fortune,
  },
  { nom: 'inflictDisease', effet: (id) => ({ type: 'inflictDisease', disease: 'vers-de-carie', heroId: id }), ecrit: (c) => (c.diseases ?? []).some((d) => d.id === 'vers-de-carie') },
  { nom: 'inflictTrauma', effet: (id) => ({ type: 'inflictTrauma', trauma: { id: 'dechirure-autre-mineure' }, location: 'brasD', heroId: id }), ecrit: (c) => [c.criticalWounds, (c.traumas ?? []).length] },
  { nom: 'inflictNightmares', effet: (id) => ({ type: 'inflictNightmares', heroId: id }), ecrit: (c) => c.nightmares === true },
  { nom: 'giveSin', effet: (id) => ({ type: 'giveSin', amount: 2, heroId: id }), ecrit: (c) => c.sinPoints },
  { nom: 'money au groupe', effet: () => effetDArgentDuGroupe({ gold: 3 }), ecrit: (c) => bourseOf(c).gold },
];

describe('ecrireActeur — chaque handler migré écrit là où le jeu lit (#2312)', () => {
  for (const h of HANDLERS) {
    it(`${h.nom} hors combat : le héros du groupe change`, () => {
      const hero = poserGroupe();
      h.avant?.(hero.id);
      const avant = h.ecrit(auGroupe(hero.id));
      jouer(h.effet(hero.id));
      expect(h.ecrit(auGroupe(hero.id))).not.toEqual(avant);
    });

    it(`${h.nom} en combat : le combattant ET le héros du groupe changent, à l'identique`, () => {
      const hero = poserGroupe();
      entrerEnCombat();
      h.avant?.(hero.id);
      const avant = h.ecrit(auCombat(hero.id));
      jouer(h.effet(hero.id));
      expect(h.ecrit(auCombat(hero.id)), 'le combattant, que le jeu lit en combat').not.toEqual(avant);
      expect(h.ecrit(auGroupe(hero.id)), 'le héros du groupe, qui survit au combat').toEqual(h.ecrit(auCombat(hero.id)));
    });
  }

  it('ambitionLost en combat : le Trauma choisi atteint le combattant, puis le héros du groupe après finalizeBattle', () => {
    banc.recomposer(catalogueDuBanc({ 'psycho-acquisition-optionnelle': true }));
    const hero = poserGroupe();
    entrerEnCombat();
    const traumaOuvert = () => !!banc.getState().pendingCascade?.participants.some((e) => e.kind === 'traitDeTraumatisme');
    // Le Test de Calme se tire au dé de bataille : on rejoue jusqu'au premier échec.
    for (let graine = 1; graine < 200 && !traumaOuvert(); graine++) {
      seedBattleRng(graine);
      jouer({ type: 'ambitionLost', heroId: hero.id });
    }
    expect(traumaOuvert()).toBe(true);
    draineEtapes(() => banc.getState(), 20, undefined, (e) => (e.kind === 'traitDeTraumatisme' ? PSY.haine : e.kind === 'cibleAcquise' ? ciblePsy.groupe('mutants') : undefined));
    const haine = [{ type: PSY.haine, cible: ciblePsy.groupe('mutants') }];
    expect(auCombat(hero.id).psychTraits).toEqual(haine);
    finalizeBattle(() => banc.getState(), banc.setState);
    expect(auGroupe(hero.id).psychTraits).toEqual(haine);
  });

  it('un repas donné au groupe en combat nourrit le combattant, puis le héros après finalizeBattle', () => {
    const hero = poserGroupe();
    entrerEnCombat();
    jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'nourrir' }] });
    expect(auCombat(hero.id).hunger?.coveredDay).toBe(true);
    finalizeBattle(() => banc.getState(), banc.setState);
    expect(auGroupe(hero.id).hunger?.coveredDay).toBe(true);
  });

  it('un objet donné en combat est sur le combattant, puis sur le héros après finalizeBattle', () => {
    const hero = poserGroupe();
    entrerEnCombat();
    const avant = (auGroupe(hero.id).items ?? []).length;
    jouer({ type: 'giveTrapping', objet: { id: 'corde' }, heroId: hero.id });
    expect((auCombat(hero.id).items ?? []).length).toBe(avant + 1);
    finalizeBattle(() => banc.getState(), banc.setState);
    expect((auGroupe(hero.id).items ?? []).length).toBe(avant + 1);
  });

  it('un sort appris en combat est lançable dans ce combat, et gardé après lui', () => {
    const hero = poserGroupe();
    entrerEnCombat();
    jouer({ type: 'learnSpell', sort: { id: 'sommeil' }, heroId: hero.id });
    const battle = banc.getState().battle as BattleState;
    const sorts = ACTION_CANDIDATES['sorts-du-heros']({ active: auCombat(hero.id), battle, state: banc.getState() } as never);
    expect(sorts).toContainEqual({ id: 'sommeil', label: entreeDe('spells', 'sommeil', banc.getState().catalogue)!.label });
    finalizeBattle(() => banc.getState(), banc.setState);
    expect(auGroupe(hero.id).spells).toContain('sommeil');
  });

  it('affecterAuRoleABord en combat : le combattant ET le groupe portent le rôle', () => {
    const hero = poserGroupe();
    entrerEnCombat();
    banc.getState().affecterAuRoleABord(hero.id, 'vigie');
    expect(auCombat(hero.id).shipRole).toBe('vigie');
    expect(auGroupe(hero.id).shipRole).toBe('vigie');
  });
});
