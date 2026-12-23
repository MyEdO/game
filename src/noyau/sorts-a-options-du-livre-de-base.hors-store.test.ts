/**
 * Les options de Surincantation que les Sorts et Miracles du catalogue écrivent, jouées par les verbes du jeu : la fenêtre
 * les offre, le lanceur les reprend, le Sort joue chaque prise ; le moteur les prend sans se tromper de cible.
 * LDB 42 l.13 ; LDB 43 l.9-178 ; LDB 47 l.17, l.340 ; LDB 48 l.23, l.196 ; LDB 50 l.81-106 ; VDM 04 l.316 ; EDOC 13 l.317
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/conditions';
import { makeRNG } from '../engine/dice';
import { contractDisease } from '../engine/disease';
import { castInfo, castPenaltyLine, castPenaltyMod, castingValue, focalisationValue, priereFeraitPecher, type CastResult } from '../engine/magic';
import { liveMorphRef } from '../engine/polymorph';
import { cleDuTrait } from '../engine/statEntry';
import { tailleCourante } from '../engine/size';
import { effectiveTalents } from '../engine/talentsPossedes';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { aiOvercastPlan, castCommitZone } from './combatFlow';
import { cliquerSurLeCombattant } from './combatOrParty';
import type { BattleState } from './etat';
import { fenetreDIncantation, refusDesOptionsDeSurincantation } from './fenetreDIncantation';
import { emptyScene } from './monde/scene';

const CAT = catalogueDuProcessus();
const sort = (id: string) => entreeDe('spells', id, CAT)!;
const cles = (id: string, ...options: string[]) => options.map((o) => `spells:${id}:${o}`);
/** Une maladie contractée et déclarée, neuve à chaque appel. */
const malade = (): Partial<Combatant> => ({ diseases: [contractDisease('fievre-du-rongeur', makeRNG(1), { incubation: 0 })!] });
const MORT_VIVANT = { traits: [{ id: 'mort-vivant' }] } as Partial<Combatant>;

/** Un lanceur aux Bonus de 4 (3 en Force Mentale) en (2, 4) et les combattants `autres`, cases de 2 m. */
function auCombat(...autres: { id: string; x: number; kind?: Combatant['kind']; plus?: Partial<Combatant> }[]) {
  const lanceur = combattantDeTest({
    id: 'l', label: 'L', kind: 'heros', pos: { x: 2, y: 4 }, wounds: blessuresDeBase(40),
    characteristics: { intelligence: 40, 'force-mentale': 30, sociabilite: 40, initiative: 40 },
    skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 45 }, { id: 'priere', characteristic: 'sociabilite', advances: 45 }],
    talents: ['morr', 'sigmar', 'rhya', 'taal', 'ranald', 'shallya', 'handrich', 'solkan'].map((spec) => ({ talentId: 'invocation', spec, times: 1 })),
    spells: CAT['spells.json'].map((s) => s.id),
  } as Partial<Combatant>);
  const combatants = [lanceur, ...autres.map(({ id, x, kind = 'ennemi', plus }) =>
    combattantDeTest({ id, label: id, kind, pos: { x, y: 4 }, wounds: blessuresDeBase(60), ...plus }))];
  const order = combatants.map((c) => c.id);
  const battle: BattleState = {
    combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  banc.setState({ mode: 'battle', scene: { ...emptyScene('options'), metresPerTile: 2 }, battle, party: combatants.filter((c) => c.kind === 'heros'), net: { ...banc.getState().net, gmSeat: 0 } });
  const qui = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  return { banc, qui };
}

/** Incante `id`, Focalisé, sur `cible`, l'effet racine `effet` retenu : le jet tombe à `de` sous 85. Rend le surplus à dépenser. */
function tomber({ banc, qui }: ReturnType<typeof auCombat>, id: string, cible: string, de: number, effet?: string): number {
  const jeu = banc.getState;
  const cn = sort(id).cn;
  if (cn) qui('l').focus = { spell: id, dr: cn } as Combatant['focus'];
  jeu().incanterLeSort('l', id);
  if (!jeu().pendingCast) cliquerSurLeCombattant(jeu, cible, { confirm: true });
  if (effet) jeu().jetRegler('incantation', 'effetAuChoix', effet);
  jeu().jetLancer('incantation');
  jeu().jetImposerLeResultat('incantation', de);
  return fenetreDIncantation(jeu())?.surincantation?.option?.surplus ?? 0;
}

/** `tomber` à 13, 7 DR. */
function jeter(combat: ReturnType<typeof auCombat>, id: string, cible = 'l', effet?: string): number {
  const surplus = tomber(combat, id, cible, 13, effet);
  expect(surplus, `${id} : prémisse, des DR à dépenser`).toBeGreaterThanOrEqual(6);
  return surplus;
}
const prendre = (banc: Banc, id: string, ...options: string[]) => {
  banc.getState().jetRegler('incantation', 'optionsDeSurincantation', cles(id, ...options));
  expect(banc.getState().pendingCast?.optionsDeSurincantation ?? []).toHaveLength(options.length);
};
const cote = (banc: Banc) => (fenetreDIncantation(banc.getState())!.zone!.forme as { cote: number }).cote;
const capacite = (banc: Banc) => fenetreDIncantation(banc.getState())!.surincantation!.cibles?.capacite ?? 0;
const valider = (banc: Banc) => banc.getState().jetValider('incantation');
/** Les étapes de choix qui s'ouvrent l'une après l'autre, répondues par `reponses`. */
function repondre(banc: Banc, ...reponses: string[]): void {
  for (const r of reponses) {
    const c = banc.getState().pendingCascade;
    expect(c?.participants[c.cursor]?.options?.map((o) => o.key)).toContain(r);
    avanceEtapeCascade(banc.getState, undefined, () => r);
  }
}
const dits = (banc: Banc) => JSON.stringify([banc.getState().battle?.log, banc.getState().pendingLogQueue]);

describe('La fenêtre offre les options du texte, et leur prix', () => {
  it.each<[string, [string, number, number?][]]>([
    ['forme-bestiale', [['facultatif', 2]]],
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
    const combat = auCombat({ id: 'c', x: 3 });
    const surplus = jeter(combat, id, sort(id).range?.kind === 'self' ? 'l' : 'c');
    const { options: offre } = fenetreDIncantation(combat.banc.getState())!;
    expect(offre?.options.map((o) => [o.valeur, o.refus?.motif ?? null])).toEqual(options.map(([o]) => [cles(id, o), null]));
    for (const [o, dr, max = Infinity] of options) {
      const auPlus = Math.min(Math.floor(surplus / dr), max);
      const refus = (n: number) => refusDesOptionsDeSurincantation(combat.banc.getState(), cles(id, ...Array.from({ length: n }, () => o)))?.motif ?? null;
      expect([refus(auPlus), refus(auPlus + 1)], o).toEqual([null, auPlus === max ? 'choixHorsBornes' : 'surincantationEpuisee']);
    }
    expect(fenetreDIncantation(combat.banc.getState())!.surincantation!.axes.map((a) => a.axe), 'plus aucune échelle à côté des options').not.toContain('option');
  });
});

describe('Chaque prise joue la clause', () => {
  it('Attaques en chaîne : Bonus de Force Mentale rebonds, un de plus par +2 DR', () => {
    const abattus = (dr: number) => {
      const { banc, qui } = auCombat(...Array.from({ length: 8 }, (_, i) => ({ id: `e${i}`, x: 3 + i, plus: { wounds: blessuresDeBase(1) } })));
      jeter({ banc, qui }, 'attaques-en-chaine', 'e0');
      if (dr) banc.getState().jetRegler('incantation', 'surincantationOption', dr);
      expect(banc.getState().pendingCast?.overcast?.option ?? 0).toBe(dr);
      valider(banc);
      draineCascade(banc.getState);
      return Array.from({ length: 8 }, (_, i) => qui(`e${i}`)).filter((c) => c.wounds.current <= 0).length;
    };
    expect([abattus(0), abattus(2), abattus(6)]).toEqual([1 + 3, 1 + 4, 1 + 6]);
  });

  describe('Forme bestiale', () => {
    const facultatif = (pose: object) => `facultatif/${cleDuTrait(pose)}`;
    const enLoup = (...reponses: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 12 });
      jeter({ banc, qui }, 'forme-bestiale', 'l', 'forme/loup');
      prendre(banc, 'forme-bestiale', ...reponses.map(() => 'facultatif'));
      valider(banc);
      repondre(banc, ...reponses);
      return { banc, qui };
    };
    const offre = (banc: Banc) => { const c = banc.getState().pendingCascade; return c?.participants[c.cursor]?.options?.map((o) => o.key) ?? []; };

    it('chaque prise ajoute un Trait facultatif de la forme, et finit avec elle', () => {
      const { qui } = enLoup(facultatif({ id: 'frenesie' }), facultatif({ id: 'taille', arg: 'grande' }));
      expect(liveMorphRef(qui('l'))).toBe('loup');
      expect(qui('l').traits!.map((t) => t.id)).toEqual(expect.arrayContaining(['foulee', 'pisteur', 'frenesie', 'taille']));
      expect(tailleCourante(qui('l'))).toBe('grande');
      const effets = qui('l').activeEffects!.filter((e) => e.label === 'Forme bestiale');
      expect(effets.some((e) => e.grantedTrait?.id === 'frenesie')).toBe(true);
      expect(new Set(effets.map((e) => JSON.stringify(e.duration))).size, 'une seule échéance').toBe(1);
    });

    it('la forme prise offre ses Traits facultatifs, jamais deux fois le même, ou aucun', () => {
      const { banc, qui } = auCombat({ id: 'c', x: 12 });
      jeter({ banc, qui }, 'forme-bestiale', 'l', 'forme/pigeon');
      prendre(banc, 'forme-bestiale', 'facultatif', 'facultatif');
      valider(banc);
      const pigeon = entreeDe('creatures', 'pigeon', CAT)!.optionals.map(facultatif);
      expect(offre(banc)).toEqual([...pigeon, 'aucun']);
      repondre(banc, pigeon[0]);
      expect(offre(banc)).toEqual([...pigeon.slice(1), 'aucun']);
    });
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

  it('Couronne de Flammes : +10 pour Focaliser et Incanter avec Aqshy, rien avec un autre Vent ni au Contre-sort', () => {
    const { banc, qui } = auCombat({ id: 'c', x: 3 });
    const valeurs = () => [
      ...['cauteriser', 'comete-de-cassandora'].map((id) => castingValue(qui('l'), castInfo(sort(id)), CAT)),
      ...['feu', 'cieux'].map((spec) => focalisationValue(qui('l'), { id: 'focalisation', spec }, CAT)),
    ];
    const avant = valeurs();
    jeter({ banc, qui }, 'couronne-de-flammes');
    valider(banc);
    expect(valeurs().map((v, i) => v - avant[i])).toEqual([10, 0, 10, 0]);
    expect([castPenaltyMod(qui('l'), 'langue', undefined, CAT), castPenaltyLine(qui('l'), 'langue', undefined, CAT)]).toEqual([0, null]);
    qui('l').talents = [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }];
    expect(castPenaltyMod(qui('l'), 'langue', 'carreau', CAT), 'un Sort commun se lance avec le Vent du lanceur').toBe(10);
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

    it('le poison ne s’offre qu’à une cible empoisonnée, la maladie qu’à une malade ; ne rien purger ne coûte rien', () => {
      expect(() => purger(malade(), [], ['poison'])).toThrow();
      expect(() => purger(empoisonnee(), [], ['maladie'])).toThrow();
      expect(purger(malade(), [], ['aucune'])).toMatchObject({ maladies: 1, subies: 0 });
      expect(purger({}, ['purge'], []).subies).toBe(0);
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
  ])('%s : le même compte de nouveau par prise, tous À Terre', (id, option, creature, base, parPrise) => {
    const compte = (...options: string[]) => {
      const { banc, qui } = auCombat({ id: 'c', x: 12 });
      jeter({ banc, qui }, id);
      prendre(banc, id, ...options);
      castCommitZone(banc.getState, banc.setState, { x: 6, y: 4 });
      const venus = banc.getState().battle!.combatants.filter((c) => c.summon && c.id.startsWith('summon-'));
      expect(venus.every((c) => stacks(c, 'a-terre') === 1)).toBe(true);
      expect(dits(banc)).not.toContain('en jeu avec l');
      return venus.length;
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
  const jet: CastResult = { cast: true, sl: drFixe(4), niRequired: 0, roll: 10, target: 85, isCritical: false, isFumble: false };
  const pose = (id: string, kind: Combatant['kind'], x: number, plus: Partial<Combatant> = {}) => combattantDeTest({ id, label: id, kind, pos: { x, y: 0 }, wounds: blessuresDeBase(20), ...plus });
  const IA = () => pose('ia', 'ennemi', 0, { characteristics: { sociabilite: 20, 'force-mentale': 40, intelligence: 40 } } as Partial<Combatant>);
  const plan = (id: string, cibleId: string, pool: Combatant[], enZone?: { x: number; y: number }) => {
    const ia = IA();
    return aiOvercastPlan(null, ia, { targetId: cibleId, ...(enZone ? { zone: { center: null, autoCenter: enZone } } : {}) }, sort(id), jet, [ia, ...pool]);
  };
  const compte = (p: ReturnType<typeof plan>) => Object.fromEntries([...new Set(p.optionsDeSurincantation ?? [])].map((k) => [k.split(':')[2], p.optionsDeSurincantation!.filter((x) => x === k).length]));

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

describe('Les cibles imprimées se désignent toutes, sans surplus', () => {
  it.each([
    ['fortune-genereuse', 3],
    ['ruissellement', 3],
    ['lumiere-de-stase', 2],
    ['l-appel-de-vanhel', 3],
  ])('%s : %i au-delà de la première, par le joueur', (id, auDela) => {
    const ids = Array.from({ length: 5 }, (_, i) => `a${i}`);
    const combat = auCombat(...ids.map((i, k) => ({ id: i, x: 3, kind: (id === 'lumiere-de-stase' ? 'ennemi' : 'heros') as Combatant['kind'], plus: { ...MORT_VIVANT, pos: { x: 3, y: 2 + k } } })));
    const { banc } = combat;
    const cn = sort(id).cn;
    expect(tomber(combat, id, 'a2', cn ? 13 : 80)).toBeLessThanOrEqual(cn ? 7 : 0);
    expect(fenetreDIncantation(banc.getState())!.surincantation?.cibles).toMatchObject({ capacite: auDela, designees: 0, surLaCarte: true });
    const autres = ids.filter((i) => i !== 'a2').slice(0, auDela);
    banc.getState().jetRegler('incantation', 'ciblesSupplementaires', autres);
    expect(banc.getState().pendingCast?.extraTargetIds).toEqual(autres);
    banc.getState().jetRegler('incantation', 'ciblesSupplementaires', ids.filter((i) => i !== 'a2'));
    expect(banc.getState().pendingCast?.extraTargetIds, 'jamais plus que la Cible imprimée').toEqual(autres);
  });

  it('un Sort à une seule cible n’ouvre rien sans surplus', () => {
    const combat = auCombat({ id: 'c', x: 3, kind: 'heros' });
    tomber(combat, 'amere-catharsis', 'c', 80);
    expect(fenetreDIncantation(combat.banc.getState())!.surincantation?.cibles ?? null).toBeNull();
  });

  it('le moteur les désigne toutes, et aucune quand le Sort ne part pas', () => {
    const heros = ['h1', 'h2', 'h3', 'h4'].map((id, i) => combattantDeTest({ id, label: id, kind: 'heros', pos: { x: 1, y: i }, wounds: blessuresDeBase(20) }));
    const ia = combattantDeTest({ id: 'ia', label: 'ia', kind: 'ennemi', pos: { x: 0, y: 0 }, characteristics: { sociabilite: 40 } } as Partial<Combatant>);
    const jet = (cast: boolean): CastResult => ({ cast, sl: drFixe(0), niRequired: 0, roll: 80, target: 85, isCritical: false, isFumble: false });
    const plan = (cast: boolean) => aiOvercastPlan({ ...emptyScene('ia'), metresPerTile: 1 }, ia, { targetId: 'h1' }, sort('lumiere-de-stase'), jet(cast), [ia, ...heros]);
    expect(plan(true).extraTargetIds).toEqual(['h2', 'h3']);
    expect(plan(false)).toEqual({});
  });
});
