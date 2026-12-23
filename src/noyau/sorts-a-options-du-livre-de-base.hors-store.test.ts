/**
 * Les options de Surincantation que les Sorts et Miracles du catalogue écrivent, jouées par les verbes du jeu : la fenêtre
 * les offre, le lanceur les reprend, le Sort joue chaque prise ; le moteur les prend sans se tromper de cible.
 * LDB 42 l.13 ; LDB 43 l.9-178 ; LDB 47 l.17, l.340 ; LDB 48 l.196 ; LDB 50 l.81-106 ; VDM 04 l.316 ; EDOC 13 l.317
 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/conditions';
import { makeRNG } from '../engine/dice';
import { contractDisease } from '../engine/disease';
import { priereFeraitPecher } from '../engine/magic';
import { effectiveTalents } from '../engine/talentsPossedes';
import type { Combatant } from '../engine/types';
import { castCommitZone } from './combatFlow';
import {
  auCombat,
  capacite,
  CAT,
  compte,
  cote,
  dits,
  IA,
  jeter,
  MORT_VIVANT,
  plan,
  pose,
  prendre,
  repondre,
  sort,
  valider,
  verifierLOffre,
} from './optionsDeSurincantation.testkit';

/** Une maladie contractée, neuve à chaque appel. */
const malade = (): Partial<Combatant> => ({ diseases: [contractDisease('fievre-du-rongeur', makeRNG(1))!] });

describe('La fenêtre offre les options du texte, et leur prix', () => {
  it.each<[string, [string, number, number?][]]>([
    ['attaques-en-chaine', [['cible', 2]]],
    ['couronne-de-flammes', [['peur', 2], ['seigneur-de-guerre', 2]]],
    ['l-appel-de-vanhel', [['cibles', 2]]],
    ['aneantir-les-morts-vivants', [['zone', 2]]],
    ['feu-de-l-ame', [['zone', 2], ['degats', 2]]],
    ['enfants-de-rhya', [['zone', 2]]],
    ['enchevetrement-2', [['zone', 2], ['empetre', 2]]],
    ['abri-de-rhya', [['individu', 2]]],
    ['riche-pauvre-mendiant-voleur', [['effet', 2]]],
    ['caresse-de-rhya', [['effet', 2]]],
    ['amere-catharsis', [['purge', 2]]],
    ['collet-d-abulla', [['empetre', 1], ['lever', 1, 4]]],
    ['reanimation', [['corps', 2]]],
    ['relever-les-morts', [['squelettes', 2]]],
    ['dechirer-l-aethyr', [['rythme', 5]]],
  ])('%s', (id, options) => {
    verifierLOffre(id, options);
  });
});

describe('Chaque prise joue la clause', () => {
  it('Attaques en chaîne : une cible de plus par prise, frappée du même jet', () => {
    const { banc, qui } = auCombat({ id: 'a', x: 4 }, { id: 'b', x: 5 }, { id: 'c', x: 6 });
    jeter({ banc, qui }, 'attaques-en-chaine', 'a');
    expect(capacite(banc)).toBe(0);
    prendre(banc, 'attaques-en-chaine', 'cible', 'cible');
    expect(capacite(banc)).toBe(2);
    banc.getState().jetRegler('incantation', 'ciblesSupplementaires', ['b', 'c']);
    valider(banc);
    expect(['a', 'b', 'c'].map((id) => qui(id).wounds.current < 60)).toEqual([true, true, true]);
  });

  it('Couronne de Flammes : Peur 1, Peur +1 par prise, Seigneur de guerre de nouveau', () => {
    const peurEtTalent = (...options: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3 });
      jeter({ banc, qui }, 'couronne-de-flammes');
      prendre(banc, 'couronne-de-flammes', ...options);
      valider(banc);
      return [qui('l').traits!.filter((t) => t.id === 'peur').map((t) => t.value), effectiveTalents(qui('l')).find((t) => t.talentId === 'seigneur-de-guerre')?.times ?? 1];
    };
    expect([peurEtTalent(), peurEtTalent('peur', 'peur', 'seigneur-de-guerre')]).toEqual([[[1], 1], [[3], 2]]);
  });

  it('L’appel de Vanhel : Bonus d’Intelligence cibles, autant de plus par prise', () => {
    const { banc, qui } = auCombat(...Array.from({ length: 9 }, (_, i) => ({ id: `z${i}`, x: 3 + i, kind: 'heros' as const, plus: MORT_VIVANT })));
    jeter({ banc, qui }, 'l-appel-de-vanhel', 'z0');
    expect(capacite(banc), 'quatre cibles, dont la première').toBe(3);
    prendre(banc, 'l-appel-de-vanhel', 'cibles');
    expect(capacite(banc)).toBe(7);
  });

  it.each([
    ['aneantir-les-morts-vivants', 'mètres de rayon : 4, puis 8', 5, 9],
    ['feu-de-l-ame', 'mètres de rayon : 4, puis 8', 5, 9],
    ['enchevetrement-2', 'mètres de rayon : 4, puis 8', 5, 9],
    ['enfants-de-rhya', 'mètres de rayon : 40, puis 80', 41, 81],
  ])('%s, %s', (id, _mesure, avant, apres) => {
    const { banc, qui } = auCombat({ id: 'c', x: 4 });
    jeter({ banc, qui }, id, sort(id).range?.kind === 'self' ? 'l' : 'c');
    const imprimee = cote(banc);
    prendre(banc, id, 'zone');
    expect([imprimee, cote(banc)]).toEqual([avant, apres]);
  });

  it('Anéantir les morts-vivants : la zone élargie ne frappe que les morts-vivants', () => {
    const { banc, qui } = auCombat({ id: 'pres', x: 4, plus: MORT_VIVANT }, { id: 'loin', x: 6, plus: MORT_VIVANT }, { id: 'vivant', x: 5 });
    jeter({ banc, qui }, 'aneantir-les-morts-vivants');
    prendre(banc, 'aneantir-les-morts-vivants', 'zone');
    valider(banc);
    expect(['pres', 'loin', 'vivant'].map((id) => qui(id).wounds.current < 60)).toEqual([true, true, false]);
  });

  it('Feu de l’âme : +2 Dégâts par prise aux seuls morts-vivants, peaux-vertes et serviteurs du Chaos', () => {
    const perdues = (...options: string[]) => {
      const { banc, qui } = auCombat({ id: 'mort', x: 4, plus: MORT_VIVANT }, { id: 'vivant', x: 3 });
      banc.getState().ensemencerLeTirage(7);
      jeter({ banc, qui }, 'feu-de-l-ame');
      prendre(banc, 'feu-de-l-ame', ...options);
      valider(banc);
      return ['mort', 'vivant'].map((id) => 60 - qui(id).wounds.current);
    };
    const [mort, vivant] = perdues();
    expect(vivant).toBeGreaterThan(0);
    expect(perdues('degats', 'degats')).toEqual([mort + 4, vivant]);
  });

  it('Enchevêtrement : toutes les cibles de la zone, un État Empêtré de plus par prise', () => {
    const { banc, qui } = auCombat({ id: 'a', x: 6 }, { id: 'b', x: 7 }, { id: 'loin', x: 12 });
    jeter({ banc, qui }, 'enchevetrement-2', 'a');
    prendre(banc, 'enchevetrement-2', 'empetre', 'empetre');
    castCommitZone(banc.getState, banc.setState, { x: 6, y: 4 });
    expect(['a', 'b', 'loin'].map((id) => stacks(qui(id), 'empetre'))).toEqual([3, 3, 0]);
  });

  it('Collet d’Abulla : deux États Empêtré, un de plus par prise, et la hauteur au choix', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 4 });
    jeter({ banc, qui }, 'collet-d-abulla', 'c');
    prendre(banc, 'collet-d-abulla', 'empetre', 'empetre', 'empetre', 'lever', 'lever');
    valider(banc);
    expect(stacks(qui('c'), 'empetre')).toBe(5);
    expect(dits(banc).split('la faire léviter de 2 mètres de plus').length - 1).toBe(2);
  });

  it('Caresse de Rhya : le même effet de nouveau, ou l’autre', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3, kind: 'heros', plus: { wounds: { ...blessuresDeBase(60), current: 10 }, ...malade() } });
    jeter({ banc, qui }, 'caresse-de-rhya', 'c');
    prendre(banc, 'caresse-de-rhya', 'effet', 'effet');
    valider(banc);
    repondre(banc, 'blessures', 'blessures', 'maladie');
    expect([qui('c').wounds.current, qui('c').diseases]).toEqual([18, []]);
  });

  describe('Amère catharsis', () => {
    const purger = (plus: Partial<Combatant>, options: string[], reponses: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 3, kind: 'heros', plus });
      qui('l').characteristics.sociabilite = 9; // Bonus 0 : chaque purge coûte 1d10
      banc.getState().ensemencerLeTirage(3);
      const s = qui('l').skills!.find((k) => k.id === 'priere')!;
      s.advances = 76;
      jeter({ banc, qui }, 'amere-catharsis', 'c');
      prendre(banc, 'amere-catharsis', ...options);
      valider(banc);
      repondre(banc, ...reponses);
      return { empoisonne: stacks(qui('c'), 'empoisonne'), maladies: qui('c').diseases?.length ?? 0, subies: 40 - qui('l').wounds.current };
    };
    const empoisonnee = () => ({ conditions: [{ id: 'empoisonne', value: 2 }] }) as Partial<Combatant>;

    it('un poison puis une maladie, et les Blessures de chacune', () => {
      const une = purger({ ...empoisonnee(), ...malade() }, [], ['poison']);
      const deux = purger({ ...empoisonnee(), ...malade() }, ['purge'], ['poison', 'maladie']);
      expect([une.empoisonne, une.maladies, deux.empoisonne, deux.maladies]).toEqual([0, 1, 0, 0]);
      expect(une.subies).toBeGreaterThan(0);
      expect(deux.subies).toBeGreaterThan(une.subies);
    });

    it('le poison ne s’offre qu’à une cible empoisonnée ; ne rien purger ne coûte rien', () => {
      expect(() => purger({}, [], ['poison'])).toThrow();
      expect(purger({}, [], ['aucune']).subies).toBe(0);
    });
  });

  it('Riche, pauvre, mendiant, voleur : un effet de plus par prise, choisi à part, une fois pour tout le lancer', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3 });
    // LDB 42 l.191 : 1 mètre
    qui('c').pos = { x: 2, y: 4 };
    jeter({ banc, qui }, 'riche-pauvre-mendiant-voleur', 'c');
    prendre(banc, 'riche-pauvre-mendiant-voleur', 'effet', 'effet');
    valider(banc);
    repondre(banc, 'bourse-vide', 'tenue-riche', 'objet-cache');
    for (const texte of ['semble vide', 'riche et bien taillée', 'impossible à percevoir']) expect(dits(banc)).toContain(texte);
  });

  it.each([
    ['reanimation', 'corps', 'zombie', 3 + 7, 3 + 7],
    ['relever-les-morts', 'squelettes', 'squelette', 1 + 7, 7],
  ])('%s : le même compte de nouveau par prise', (id, option, creature, base, parPrise) => {
    const compte = (...options: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 12 });
      jeter({ banc, qui }, id);
      prendre(banc, id, ...options);
      castCommitZone(banc.getState, banc.setState, { x: 6, y: 4 });
      return banc.getState().battle!.combatants.filter((c) => c.summon && c.id.startsWith('summon-')).length;
    };
    expect(entreeDe('creatures', creature, CAT)).toBeTruthy();
    expect([compte(), compte(option)]).toEqual([base, base + parPrise]);
  });

  it.each([
    ['abri-de-rhya', 'individu', 'il autorise un individu supplémentaire'],
    ['dechirer-l-aethyr', 'rythme', 'augmenter le rythme d’arrivée des démons de +1'],
  ])('%s : la clause se dit une fois par prise, jamais sans prise', (id, option, clause) => {
    const fois = (...options: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 4 });
      jeter({ banc, qui }, id, sort(id).range?.kind === 'self' ? 'l' : 'c');
      prendre(banc, id, ...options);
      valider(banc);
      return dits(banc).split(clause).length - 1;
    };
    expect([fois(), fois(option)]).toEqual([0, 1]);
  });
});

describe('Le moteur prend l’option sans se tromper de cible', () => {
  it('Attaques en chaîne : les autres héros, jamais un allié', () => {
    const p = plan('attaques-en-chaine', 'h1', [pose('h1', 'heros', 2), pose('h2', 'heros', 3), pose('h3', 'heros', 4), pose('allie', 'ennemi', 1)]);
    expect([compte(p), p.extraTargetIds]).toEqual([{ cible: 2 }, ['h2', 'h3']]);
  });

  it('Feu de l’âme : la zone pour un héros de plus, les Dégâts pour un mort-vivant seul, rien pour ses alliés', () => {
    expect(compte(plan('feu-de-l-ame', 'ia', [pose('h1', 'heros', 2), pose('h2', 'heros', 4)], { x: 0, y: 0 }))).toEqual({ zone: 1 });
    expect(compte(plan('feu-de-l-ame', 'ia', [pose('h1', 'heros', 1, MORT_VIVANT)], { x: 0, y: 0 }))).toEqual({ degats: 2 });
    expect(compte(plan('feu-de-l-ame', 'ia', [pose('h1', 'heros', 1), pose('allie', 'ennemi', 4)], { x: 0, y: 0 }))).toEqual({});
  });

  it('Enchevêtrement : l’État de plus sur les héros couverts, sans élargir la zone sur les siens', () => {
    expect(compte(plan('enchevetrement-2', 'h1', [pose('h1', 'heros', 6), pose('a1', 'ennemi', 9), pose('a2', 'ennemi', 9, { pos: { x: 9, y: 1 } })], { x: 6, y: 0 })).zone).toBeUndefined();
  });

  it('Caresse de Rhya : un soin de plus au blessé', () => {
    const blesse = pose('b', 'ennemi', 1, { wounds: { ...blessuresDeBase(20), current: 2 } });
    expect(priereFeraitPecher(IA(), 'caresse-de-rhya', 'b', CAT)).toBe(false);
    expect(compte(plan('caresse-de-rhya', 'b', [blesse]))).toEqual({ effet: 2 });
  });
});
