/**
 * Les formes de mécanique des Conditions du CRB, jouées par le moteur sur des États de fixture : chaque État déclare sa
 * forme de base, que le cœur 4e joue, et sa variante `{ when: { coeur: '5e' } }`, que le cœur 5e joue. S'y ajoutent la
 * perte du Momentum à la pose, le refus d'un État hors de l'édition et la cible sans défense.
 * CRB 042 l.7-137 ; CRB 036 l.159-170, l.183-187 ; CRB 086 l.234 ; LDB 16 l.13-137 ; LDB 62 l.250
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { sourceDuCoeur } from '../../data/catalogueAvec.testkit';
import { composer, type Catalogue, type Composition } from '../../data/schemas/catalogue/catalogue';
import { VARIANT_RESOLVED_FIELDS as CHAMPS_D_ETAT } from '../../data/schemas/defs/etats';
import { tableTotale } from '../../lib/tableTotale';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import {
  canTakeAction, cannotDefend, conditionGating, desavantageDesEtats, drDesEtats, hasCondition, poserEtatAAuteur,
  removeCondition, stacks, testStatePenalty,
} from '../../engine/conditions';
import { incomingAttackLines } from '../../engine/ops';
import { applyHealWounds, pionsRetiresParSoins, retraitParSoins } from '../../engine/healing';
import { rollMeleeAttacker, tueDOffice } from '../../engine/combat';
import { makeRNG } from '../../engine/dice';
import { elanDe } from '../../engine/elan';
import { elanFixe } from '../../engine/elan.testkit';
import type { Coeur } from '../../engine/modeleDeProgression';
import type { Combatant, Weapon } from '../../engine/types';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { fireConditionEffects, sourcesDEtats } from '../triggeredEffects';

const ENVELOPPE = ['desc', 'descRef', 'source', 'alsoIn', 'maison'];
const VARIANTE_VIDE = tableTotale(CHAMPS_D_ETAT.filter((k) => !ENVELOPPE.includes(k)), () => null);
const ops = (...o: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: o } });
const retrait = (id: string, perSL?: object) => ops({ op: 'removeCondition', id: { id }, value: 1, ...(perSL && { valuePerSL: perSL }) });
const testDe = (skill: string, reussite: object, over: object = {}) =>
  ({ kind: 'test', test: { skill: { id: skill }, difficulty: 'intermediaire', label: skill, ...over }, reussite, echec: { kind: 'sequence', etapes: [] } });
const APRES_LE_PREMIER = { every: 1, amount: 1, apresLePremier: true };

/** Un État de fixture : sa forme de base sourcée au LDB, et sa variante du cœur 5e sourcée au CRB ; sans variante, un
 *  État du seul cœur `seul`. */
function etat(id: string, base: object, v5e?: object, seul: Coeur = '5e') {
  return {
    id, type: 'etats', label: id, marqueCouleur: '#606060', source: sourceDuCoeur(v5e ? '4e' : seul), ...base,
    ...(v5e && { variants: [{ ...VARIANTE_VIDE, when: { coeur: '5e' }, source: sourceDuCoeur('5e'), ...v5e }] }),
  };
}

const ETATS = [
  etat('extenue', { passive: [{ op: 'testMod', amount: -10 }], perStack: true },
    { passive: [{ op: 'testMod', amount: -1, unite: 'dr' }], condition: true, perStack: true }),
  etat('sonne', {
    passive: [{ op: 'testMod', amount: -10 }], perStack: true, gating: { action: 'none', movement: 'half' },
    effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: testDe('resistance', retrait('sonne'), { gate: { kind: 'roundDeCombat' } }) }],
    aLaSortie: [{ op: 'condition', id: { id: 'extenue' }, unlessCondition: { id: 'extenue' } }],
  }, {
    passive: [{ op: 'testMod', amount: -1, unite: 'dr' }], condition: true, perStack: true, gating: { movement: 'half' },
    effects: [
      { trigger: 'onRoundEnd', on: 'soi', flow: testDe('resistance', retrait('sonne', APRES_LE_PREMIER)) },
      { trigger: 'onGainCondition', on: 'soi', condition: 'sonne', flow: {
        kind: 'si', condition: { kind: 'compare', subject: { who: 'target', condition: 'sonne' }, op: '>', value: { who: 'target', characteristic: 'endurance', bonus: true } },
        alors: ops({ op: 'condition', id: { id: 'inconscient' }, value: 1, durationHours: 3 }) } },
    ],
    aLaSortie: [{ op: 'condition', id: { id: 'extenue' }, unlessCondition: { id: 'extenue' } }],
  }),
  etat('brise', { passive: [{ op: 'testMod', amount: -10, exceptSkills: [{ id: 'athletisme' }, { id: 'discretion' }] }], perStack: true },
    { passive: [{ op: 'testMod', amount: -1, unite: 'dr', exceptSkills: [{ id: 'athletisme' }, { id: 'discretion' }] }], condition: true, perStack: true }),
  etat('aveugle', { passive: [{ op: 'incomingAttackMod', mode: 'melee', amount: 10 }, { op: 'testMod', amount: -10, sense: 'vue' }], perStack: true }, {
    passive: [
      { op: 'testMod', amount: -1, unite: 'desavantage', attaque: 'melee' },
      { op: 'testMod', amount: -1, unite: 'desavantage', sense: 'vue' },
      { op: 'testMod', amount: -1, unite: 'desavantage', skills: [{ id: 'escalade' }, { id: 'chevaucher' }] },
      { op: 'incomingAttackMod', mode: 'melee', amount: 1, unite: 'avantage', saufAttaquant: { id: 'aveugle' } },
    ],
    condition: true, perStack: true, gating: { interdit: ['distance'] },
  }),
  etat('empetre', { passive: [{ op: 'testMod', amount: -10, movementOnly: true }], perStack: true, gating: { movement: 'none' } }, {
    passive: [{ op: 'testMod', amount: -1, unite: 'dr', movementOnly: true }, { op: 'incomingAttackMod', mode: 'melee', amount: 1, unite: 'dr' }],
    condition: true, perStack: true, gating: { movement: 'none' },
  }),
  etat('a-terre', { passive: [{ op: 'incomingAttackMod', mode: 'melee', amount: 20 }], nonCumulable: true, gating: { movement: 'crawl' } }, {
    passive: [
      { op: 'testMod', amount: -1, unite: 'desavantage', movementOnly: true },
      { op: 'testMod', amount: -1, unite: 'dr', attaque: 'melee' },
      { op: 'incomingAttackMod', mode: 'melee', amount: 1, unite: 'avantage' },
      { op: 'incomingAttackMod', mode: 'distance', amount: -1, unite: 'dr', rangee: 'couvert' },
    ],
    condition: true, nonCumulable: true, gating: { movement: 'crawl' },
  }),
  etat('surpris', { passive: [{ op: 'incomingAttackMod', mode: 'melee', amount: 20 }], nonCumulable: true, gating: { action: 'none', movement: 'none', cannotDefend: true } }, {
    passive: [{ op: 'incomingAttackMod', mode: 'melee', amount: 2, unite: 'dr' }, { op: 'incomingAttackMod', mode: 'distance', amount: 1, unite: 'dr' }],
    condition: true, nonCumulable: true, gating: { action: 'none', movement: 'none', cannotDefend: true },
    effects: [{ trigger: 'onAttacked', on: 'soi', flow: retrait('surpris') }],
  }),
  etat('inconscient', { nonCumulable: true, gating: { action: 'none', movement: 'none', cannotDefend: true } }, {
    condition: true, nonCumulable: true, gating: { action: 'none', movement: 'none', cannotDefend: true },
    effects: [{ trigger: 'onGainCondition', on: 'soi', condition: 'inconscient', flow: ops({ op: 'removeCondition', id: { id: 'sonne' }, all: true }) }],
  }),
  etat('assourdi', { passive: [{ op: 'testMod', amount: -10, sense: 'ouie' }], perStack: true }, {
    passive: [], condition: true, perStack: true,
    effects: [{ trigger: 'onRoundEnd', on: 'soi', tousLes: 6, flow: testDe('resistance', retrait('assourdi', APRES_LE_PREMIER)) }],
  }),
  etat('empoisonne', {
    perStack: true, bloqueLeSoinAZero: true, aLaSortie: [{ op: 'condition', id: { id: 'extenue' } }],
    retireParSoins: { libelle: 'Traiter', difficulty: 'intermediaire' },
  }, {
    passive: [{ op: 'testMod', amount: -1, unite: 'dr' }], condition: true, perStack: true, bloqueLeSoinAZero: true,
    aLaSortie: [{ op: 'condition', id: { id: 'extenue' } }],
    retireParSoins: { libelle: 'Traiter', difficulty: 'intermediaire', perSL: APRES_LE_PREMIER },
  }),
  etat('en-flammes', {
    perStack: true, effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: ops({ op: 'wounds', amount: { sum: [{ dice: { n: 1, sides: 10 } }, { stacks: 'self' }, -1] }, ignoreTB: false, ignoreAP: false, apFrom: 'least', min: 1 }) }],
  }, {
    condition: true, perStack: true,
    effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: ops({ op: 'wounds', amount: { sum: [{ dice: { n: 1, sides: 10 } }, { stacks: 'self' }, -1] }, ignoreTB: false, ignoreAP: false, apFrom: 'least' }) }],
  }),
  etat('munition-logee', { blessureRetenueParPion: true }, { blessureRetenueParPion: true }),
  etat('salissure', { passive: [{ op: 'testMod', amount: -1, characteristic: 'sociabilite', unite: 'desavantage' }], condition: true, nonCumulable: true }),
  etat('marqueur', {}),
  etat('etat-du-ldb', {}, undefined, '4e'),
];

const sous = (coeur: Coeur, regles: Composition['regles'] = {}): Catalogue => composer({ ...BIBLIOTHEQUE, 'etats.json': ETATS }, { regles, coeur });
const CRB = sous('5e');
const LDB = sous('4e');

function porteur(cat: Catalogue, etats: [string, number][], over: Parameters<typeof combattantDeTest>[0] = {}): Combatant {
  const c = combattantDeTest({ id: 'porteur', kind: 'heros', wounds: blessuresDeBase(30), ...over });
  for (const [id, n] of etats) poserEtatAAuteur(c, id, n, null, {}, undefined, cat);
  return c;
}
const dr = (c: Combatant, ctx: Parameters<typeof drDesEtats>[1]) => drDesEtats(c, ctx, CRB).reduce((n, l) => n + l.dr, 0);
const desavantage = (c: Combatant, ctx: Parameters<typeof drDesEtats>[1]) => desavantageDesEtats(c, ctx, CRB).length;
const attaquant = (c: Combatant, mode: 'melee' | 'distance', cat = CRB, par?: Combatant) =>
  incomingAttackLines(c, mode, par ? { attaquant: par } : {}, cat).map((l) => ('dr' in l ? `dr${l.dr}` : 'sens' in l ? l.sens : `v${l.value}`));

describe('testMod en DR : le pire entre Conditions, une portée d’exception (CRB 042 l.11-13, l.67, l.93, l.115)', () => {
  it('2 pions à −1 DR par pion et 1 pion à −1 DR font −2 DR, pas −3', () => {
    expect(dr(porteur(CRB, [['extenue', 2], ['sonne', 1]]), { skill: 'perception' })).toBe(-2);
  });
  it('exceptSkills épargne les Compétences nommées', () => {
    const c = porteur(CRB, [['brise', 1]]);
    expect([dr(c, { skill: 'calme' }), dr(c, { skill: 'athletisme' }), dr(c, { skill: 'discretion' })]).toEqual([-1, 0, 0]);
  });
  it('témoin 4e : la forme de base joue −10 par pion (LDB 16 l.90)', () => {
    expect(testStatePenalty(porteur(LDB, [['extenue', 2]]), 'perception', {}, LDB)).toBe(-20);
  });
});

describe('testMod en Désavantage et incomingAttackMod en Avantage (CRB 042 l.61-63)', () => {
  it('Désavantage à l’attaque de corps à corps, aux Compétences nommées, au sens ; rien ailleurs', () => {
    const c = porteur(CRB, [['aveugle', 1]]);
    expect([desavantage(c, { attaque: 'melee' }), desavantage(c, { skill: 'escalade' }), desavantage(c, { skill: 'chevaucher' }), desavantage(c, { skill: 'calme' })]).toEqual([1, 1, 1, 0]);
  });
  it('l’attaquant gagne l’Avantage sauf s’il porte l’État nommé par saufAttaquant ; gating.interdit ferme le tir', () => {
    const c = porteur(CRB, [['aveugle', 1]]);
    expect(attaquant(c, 'melee')).toEqual(['avantage']);
    expect(attaquant(c, 'melee', CRB, porteur(CRB, [['aveugle', 1]]))).toEqual([]);
    expect([...conditionGating(c, CRB).interdit]).toEqual(['distance']);
  });
  it('témoin 4e : la forme de base donne +10 à l’attaquant, aucun tir interdit (LDB 16 l.45)', () => {
    const c = porteur(LDB, [['aveugle', 1]]);
    expect(attaquant(c, 'melee', LDB)).toEqual(['v10']);
    expect(conditionGating(c, LDB).interdit.size).toBe(0);
  });
});

describe('ce que reçoit l’attaquant (CRB 036 l.159, l.168-170 ; CRB 042 l.77, l.109, l.123)', () => {
  it('movementOnly en DR, incomingAttackMod en DR, aucun Mouvement', () => {
    const c = porteur(CRB, [['empetre', 1]]);
    expect([dr(c, { movement: true }), dr(c, { skill: 'calme' })]).toEqual([-1, 0]);
    expect(attaquant(c, 'melee')).toEqual(['dr1']);
    expect(conditionGating(c, CRB).movement).toBe('none');
  });
  it('Désavantage au mouvement, −1 DR à sa propre attaque, Avantage au corps à corps et −1 DR rangé au couvert pour le tir', () => {
    const c = porteur(CRB, [['a-terre', 1]]);
    expect([desavantage(c, { movement: true }), dr(c, { attaque: 'melee' }), dr(c, { attaque: 'distance' })]).toEqual([1, -1, 0]);
    expect(attaquant(c, 'melee')).toEqual(['avantage']);
    expect(attaquant(c, 'distance')).toEqual(['dr-1']);
  });
  it('+2 DR au corps à corps, +1 DR au tir ; sans Action, Mouvement ni défense ; onAttacked retire le pion', () => {
    const banc = ouvrirLeBanc({ catalogue: CRB });
    const c = porteur(CRB, [['surpris', 1]]);
    expect([attaquant(c, 'melee'), attaquant(c, 'distance')]).toEqual([['dr2'], ['dr1']]);
    expect([canTakeAction(c, CRB), cannotDefend(c, CRB), conditionGating(c, CRB).movement]).toEqual([false, true, 'none']);
    fireConditionEffects(banc.getState, c, 'onAttacked', { rng: makeRNG(1), set: banc.setState });
    expect(hasCondition(c, 'surpris', CRB)).toBe(false);
  });
  it('témoin 4e : +20 au corps à corps, rien au tir (LDB 16 l.127)', () => {
    const c = porteur(LDB, [['surpris', 1]]);
    expect([attaquant(c, 'melee', LDB), attaquant(c, 'distance', LDB)]).toEqual([['v20'], []]);
  });
});

describe('onGainCondition et aLaSortie (CRB 042 l.115-119, l.131-133)', () => {
  let banc: Banc;
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CRB }); });
  const endurci = () => {
    const c = combattantDeTest({ id: 'porteur', kind: 'heros', wounds: blessuresDeBase(30), characteristics: { endurance: 20 } });
    banc.setState({ party: [c], battle: null });
    return c;
  };
  it('gating.movement half sans retirer l’Action', () => {
    const c = porteur(CRB, [['sonne', 1]]);
    expect([conditionGating(c, CRB).movement, canTakeAction(c, CRB)]).toEqual(['half', true]);
  });
  it('plus de pions que le Bonus d’Endurance : l’État posé au gain retire tous les pions, dont la sortie pose un Fatigued', () => {
    const c = endurci();
    poserEtatAAuteur(c, 'sonne', 3, null, {}, undefined, CRB);
    expect([stacks(c, 'sonne', CRB), hasCondition(c, 'inconscient', CRB), stacks(c, 'extenue', CRB)]).toEqual([0, true, 1]);
  });
  it('autant de pions que le Bonus d’Endurance : rien posé', () => {
    const c = endurci();
    poserEtatAAuteur(c, 'sonne', 2, null, {}, undefined, CRB);
    expect([stacks(c, 'sonne', CRB), hasCondition(c, 'inconscient', CRB)]).toEqual([2, false]);
  });
  it('le Test sans gate joue hors combat au 5e ; la base le garde au Round de combat (#6156)', () => {
    const gate = (cat: Catalogue) => sourcesDEtats(porteur(cat, [['sonne', 1]]), cat)[0].effects.some((e) => e.flow.kind === 'test' && e.flow.test.gate?.kind === 'roundDeCombat');
    expect([gate(CRB), gate(LDB)]).toEqual([false, true]);
  });
});

describe('tousLes : un Test toutes les minutes depuis la pose (CRB 042 l.73)', () => {
  it('le Test n’est offert qu’au sixième Round, sans malus de sens', () => {
    const c = porteur(CRB, [['assourdi', 1]]);
    const offerts = [5, 6].map((n) => { c.conditions[0].roundsDepuisLaPose = n; return sourcesDEtats(c, CRB).length; });
    expect(offerts).toEqual([0, 1]);
    expect(testStatePenalty(c, 'perception', { sense: 'ouie' }, CRB)).toBe(0);
  });
  it('témoin 4e : −10 à l’ouïe (LDB 16 l.29)', () => {
    expect(testStatePenalty(porteur(LDB, [['assourdi', 1]]), 'perception', { sense: 'ouie' }, LDB)).toBe(-10);
  });
});

describe('retireParSoins, bloqueLeSoinAZero et blessureRetenueParPion (CRB 042 l.101-105 ; CRB 086 l.234)', () => {
  it('le soin d’autrui retire un pion de plus par DR au-delà du premier ; la base, un par DR', () => {
    const p = { test: 'guerison', bandages: false } as const;
    const retire = (cat: Catalogue) => pionsRetiresParSoins(retraitParSoins('empoisonne', cat)!, 3, 9, true, p, cat);
    expect([retire(CRB), retire(LDB)]).toEqual([3, 4]);
  });
  it('à 0 Blessure, aucun soin ; le dernier pion retiré pose un Fatigued', () => {
    const c = porteur(CRB, [['empoisonne', 2]], { wounds: blessuresDeBase(30, 0) });
    expect(applyHealWounds(c, 5, [], {}, CRB)).toBe(0);
    removeCondition(c, 'empoisonne', 2, [], CRB);
    expect(stacks(c, 'extenue', CRB)).toBe(1);
  });
  it('chaque pion retient une Blessure que le soin ne rend pas, sous les deux cœurs', () => {
    const soigne = (cat: Catalogue) => applyHealWounds(porteur(cat, [['munition-logee', 2]], { wounds: blessuresDeBase(30, 20) }), 20, [], {}, cat);
    expect([soigne(CRB), soigne(LDB)]).toEqual([8, 8]);
  });
});

describe('wounds sans min : aucun plancher d’une Blessure au 5e (CRB 042 l.41 ; lecture A9)', () => {
  const perte = (cat: Catalogue) => {
    const banc = ouvrirLeBanc({ catalogue: cat });
    const c = porteur(cat, [['en-flammes', 1]], { characteristics: { endurance: 100 } });
    banc.setState({ party: [c], battle: null });
    banc.getState().avancerLeTemps(1);
    return 30 - banc.getState().party.find((h) => h.id === 'porteur')!.wounds.current;
  };
  it('un Bonus d’Endurance de 10 absorbe 1d10 au 5e ; la base garde 1 Blessure', () => {
    expect([perte(CRB), perte(LDB)]).toEqual([0, 1]);
  });
});

describe('testMod en Désavantage sur une Caractéristique (CRB 042 l.47)', () => {
  it('pèse sur une Compétence de Sociabilité, pas sur une autre', () => {
    const c = porteur(CRB, [['salissure', 1]]);
    expect([desavantage(c, { skill: 'charme' }), desavantage(c, { skill: 'calme' })]).toEqual([1, 0]);
  });
});

describe('la perte du Momentum à la pose d’une Condition (CRB 042 l.7)', () => {
  const elanApres = (id: string, n: number, portes: [string, number][] = []) => {
    const c = combattantDeTest({ advantage: elanFixe(1), conditions: portes.map(([p, v]) => ({ id: p, value: v })) });
    poserEtatAAuteur(c, id, n, null, {}, undefined, CRB);
    return elanDe(c);
  };
  it('une Condition non cumulable re-posée sur elle-même : rien gagné, rien perdu', () => {
    expect(elanApres('surpris', 1, [['surpris', 1]])).toBe(1);
  });
  it('trois pions d’une Condition d’un coup : perdu', () => {
    expect(elanApres('sonne', 3)).toBe(0);
  });
  it('un État qui n’est pas une Condition : gardé', () => {
    expect(elanApres('marqueur', 1)).toBe(1);
  });
});

describe('un État hors de l’édition de la partie ne se pose pas (CRB 116 l.3-35)', () => {
  it('un État du seul LDB est refusé sous le cœur 5e, un État du seul CRB sous le cœur 4e', () => {
    const pose = (id: string, cat: Catalogue) => stacks(porteur(cat, [[id, 1]]), id, cat);
    expect([pose('etat-du-ldb', CRB), pose('etat-du-ldb', LDB), pose('salissure', CRB), pose('salissure', LDB)]).toEqual([0, 1, 1, 0]);
  });
});

describe('la cible sans défense (CRB 036 l.183-187)', () => {
  const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
  const frappe = (cat: Catalogue) => rollMeleeAttacker(combattantDeTest({ id: 'a', characteristics: { 'capacite-de-combat': 40 } }), porteur(cat, [['inconscient', 1]]), epee, makeRNG(7), undefined, [], undefined, cat);
  it('au 5e, l’attaquant prend la réussite au meilleur DR, Critique compris', () => {
    const r = frappe(CRB);
    expect([r.roll, r.success, r.isDouble]).toEqual([11, true, true]);
  });
  it('témoin 4e : réussite forcée en Critique sur le dé tiré (LDB 16 l.113)', () => {
    const r = frappe(LDB);
    expect([r.success, r.isDouble]).toEqual([true, true]);
  });
  it('la règle létale du 5e tue de corps à corps ou à bout portant, jamais de plus loin, et reste inactive par défaut', () => {
    const letal = sous('5e', { 'combat-cible-sans-defense-letale': true });
    const ko = (cat: Catalogue) => porteur(cat, [['inconscient', 1]]);
    expect((['melee', 'bout-portant', 'distance'] as const).map((p) => tueDOffice(ko(letal), p, letal))).toEqual([true, true, false]);
    expect(tueDOffice(ko(CRB), 'melee', CRB)).toBe(false);
  });
});
