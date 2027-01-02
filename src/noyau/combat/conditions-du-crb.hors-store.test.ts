/**
 * Les formes de mécanique des Conditions du CRB, jouées par le moteur sur des États de fixture : chaque État déclare sa
 * forme de base, que le cœur 4e joue, et sa variante `{ when: { coeur: '5e' } }`, que le cœur 5e joue. S'y ajoutent la
 * perte du Momentum à la pose, le refus d'un État hors de l'édition et la cible sans défense.
 * CRB 042 l.7-137 ; CRB 036 l.159-170, l.183-187 ; CRB 086 l.234 ; LDB 16 l.13-137 ; LDB 62 l.248
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../../data/schemas/dataLabel';
import { beforeEach, describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../../data/_racines-vivantes.generated';
import { sourceDuCoeur } from '../../data/catalogueAvec.testkit';
import { composer, entreeDe, type Catalogue, type Composition } from '../../data/schemas/catalogue/catalogue';
import { schema as etatsDef } from '../../data/schemas/defs/combat/etats';
import { champsDeVariante } from '../../data/schemas/grammaire/variantes.testkit';
import { tableTotale } from '../../lib/tableTotale';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { canTakeAction, cannotDefend, conditionGating, desavantageDesEtats, drDesEtats, testStatePenalty } from '../../engine/porteeDUnTest';
import { hasCondition, projeterLesEtats } from '../../engine/conditions';
import { hasSurgeryLockedCondition, poserLEtat, retirerLEtat } from '../../engine/poseDesEtats';
import { stacks } from '../../engine/pionsDEtat';
import { applyOps } from '../../engine/ops';
import { incomingAttackLines } from '../../engine/ops/passifs';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { applyHealWounds, pionsRetiresParSoins, retraitParSoins } from '../../engine/healing';
import { rollMeleeAttacker, tueDOffice } from '../../engine/combat';
import { type AttackResult } from '../../engine/modeDeCombat';
import { cibleBrute, evaluateTest } from '../../engine/tests';
import { critiquesDuCoup } from '../../engine/critical';
import { makeRNG, d100 } from '../../engine/dice';
import { elanDe } from '../../engine/elan';
import { elanFixe } from '../../engine/elan.testkit';
import type { Coeur } from '../../engine/modeleDeProgression';
import type { Combatant, Weapon } from '../../engine/types';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { draineCascade, draineEtapes } from '../cascade.testkit';
import { TIME_COST } from '../../engine/timeCost';
import { jetsEnVue } from '../jetsEnVue';
import { FLOWS } from '../rollFlowSpecs';
import { monoStep, openSequence } from '../rollSeam';
import type { FermetureDuJet } from '../../engine/raisonsDuRefus';
import { applyTriggeredEffects, fireConditionEffects } from '../declenchement';
import { faitsDeLArmeAdverse, sourcesDEtats } from '../triggeredEffects';
import { attaqueEnCours } from './attaqueEnCours';
import { attaquePosee, idDeLAttaque, lancerLAttaque } from '../attaque.testkit';
import { emptyScene } from '../monde/sceneNeuve';

const ENVELOPPE = ['desc', 'descRef', 'source', 'alsoIn', 'maison'];
const VARIANTE_VIDE = tableTotale(champsDeVariante(etatsDef).filter((k) => !ENVELOPPE.includes(k)), () => null);
const ops = (...o: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: o } });
const retrait = (id: string, parDR?: object) => ops({ op: 'removeCondition', id: { id }, value: 1, ...(parDR && { valueParDR: parDR }) });
const testDe = (skill: string, reussite: object, over: object = {}) =>
  ({ kind: 'test', test: { skill: { id: skill }, difficulty: 'intermediaire', label: skill, ...over }, reussite, echec: { kind: 'sequence', etapes: [] } });
const APRES_LE_PREMIER = { every: 1, amount: 1, apresLePremier: true };
/** La perte de fin de Round d'Empoisonné : un pion, une Blessure, sans BE ni PA. CRB 042 l.101 */
const PERTE_DU_POISON = { trigger: 'onRoundEnd', on: 'soi', flow: ops({ op: 'wounds', amount: { stacks: 'self' }, ignoreTB: true, ignoreAP: true }) };
/** #6156 : hors combat, un pion retiré par Round écoulé, sans Test. */
const HORS_COMBAT_SANS_TEST = { trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'si', condition: { kind: 'not', of: { kind: 'roundDeCombat' } }, alors: retrait('sonne') } };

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
    effects: [HORS_COMBAT_SANS_TEST, { trigger: 'onRoundEnd', on: 'soi', flow: testDe('resistance', retrait('sonne'), { when: { kind: 'roundDeCombat' } }) }],
    aLaSortie: [{ op: 'condition', id: { id: 'extenue' }, unlessCondition: { id: 'extenue' } }],
  }, {
    passive: [{ op: 'testMod', amount: -1, unite: 'dr' }], condition: true, perStack: true, gating: { movement: 'half' },
    effects: [
      HORS_COMBAT_SANS_TEST,
      { trigger: 'onRoundEnd', on: 'soi', flow: testDe('resistance', retrait('sonne', APRES_LE_PREMIER), { when: { kind: 'roundDeCombat' } }) },
      { trigger: 'onGainCondition', on: 'soi', condition: 'sonne', flow: {
        kind: 'si', condition: { kind: 'compare', subject: { who: 'target', etat: 'sonne' }, op: '>', value: { who: 'target', characteristic: 'endurance', bonus: true } },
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
  etat('inconscient', { passive: [{ op: 'sansDefense' }], nonCumulable: true, gating: { action: 'none', movement: 'none', cannotDefend: true } }, {
    passive: [{ op: 'sansDefense' }], condition: true, nonCumulable: true, gating: { action: 'none', movement: 'none', cannotDefend: true }, heuresParDefaut: 3,
    effects: [{ trigger: 'onGainCondition', on: 'soi', condition: 'inconscient', flow: ops({ op: 'removeCondition', id: { id: 'sonne' }, all: true }) }],
  }),
  etat('assourdi', { passive: [{ op: 'testMod', amount: -10, sense: 'ouie' }], perStack: true }, {
    passive: [], condition: true, perStack: true,
    effects: [{ trigger: 'onRoundEnd', on: 'soi', tousLes: 6, flow: testDe('resistance', retrait('assourdi', APRES_LE_PREMIER)) }],
  }),
  etat('empoisonne', {
    perStack: true, bloqueLeSoinAZero: true, aLaSortie: [{ op: 'condition', id: { id: 'extenue' } }],
    retireParSoins: { libelle: 'Traiter', difficulty: 'intermediaire' }, effects: [PERTE_DU_POISON],
  }, {
    passive: [{ op: 'testMod', amount: -1, unite: 'dr' }], condition: true, perStack: true, bloqueLeSoinAZero: true,
    aLaSortie: [{ op: 'condition', id: { id: 'extenue' } }],
    retireParSoins: { libelle: 'Traiter', difficulty: 'intermediaire', parDR: APRES_LE_PREMIER }, effects: [PERTE_DU_POISON],
  }),
  etat('en-flammes', {
    perStack: true, effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: ops({ op: 'wounds', amount: { sum: [{ dice: { n: 1, sides: 10 } }, { stacks: 'self' }, -1] }, ignoreTB: false, ignoreAP: false, apFrom: 'least', min: 1 }) }],
  }, {
    condition: true, perStack: true,
    effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: ops({ op: 'wounds', amount: { sum: [{ dice: { n: 1, sides: 10 } }, { stacks: 'self' }, -1] }, ignoreTB: false, ignoreAP: false, apFrom: 'least', critiqueAZero: true }) }],
  }),
  etat('hemorragique', { perStack: true, effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: ops({ op: 'wounds', amount: { stacks: 'self' }, ignoreTB: true, ignoreAP: true }) }] }, {
    condition: true, perStack: true,
    effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: ops({ op: 'wounds', amount: { stacks: 'self' }, ignoreTB: true, ignoreAP: true, jusquAZero: true }) }],
  }),
  etat('munition-logee', { blessureRetenueParPion: true }, { blessureRetenueParPion: true }),
  etat('salissure', { passive: [{ op: 'testMod', amount: -1, characteristic: 'sociabilite', unite: 'desavantage' }], condition: true, nonCumulable: true }),
  etat('marqueur', {}),
  etat('etat-du-ldb', {}, undefined, '4e'),
];

/** La règle de la cible sans défense : le Coup Critique forcé de sa base, le résultat choisi de sa variante 5e. */
const CIBLE_SANS_DEFENSE = {
  id: 'cible-sans-defense', type: 'regles', label: 'Cible sans défense', desc: 'fixture', source: sourceDuCoeur('4e'), resultatChoisi: false,
  variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), resultatChoisi: true }],
};
const REGLES = [...(BIBLIOTHEQUE['regles.json'] as { id: string }[]).filter((r) => r.id !== CIBLE_SANS_DEFENSE.id), CIBLE_SANS_DEFENSE];
const sous = (coeur: Coeur, regles: Composition['regles'] = {}): Catalogue => composer({ ...BIBLIOTHEQUE, 'etats.json': ETATS, 'regles.json': REGLES }, { regles, coeur });
const CRB = sous('5e');
const LDB = sous('4e');

function porteur(cat: Catalogue, etats: [string, number][], over: Parameters<typeof combattantDeTest>[0] = {}): Combatant {
  const c = combattantDeTest({ id: 'porteur', camp: 'groupe', wounds: blessuresDeBase(30), ...over });
  for (const [id, n] of etats) poserLEtat(c, id, n, cat, { auteur: null });
  return c;
}
const dr = (c: Combatant, ctx: Parameters<typeof drDesEtats>[1]) => drDesEtats(c, ctx, CRB).reduce((n, l) => n + l.dr, 0);
const desavantage = (c: Combatant, ctx: Parameters<typeof drDesEtats>[1]) => desavantageDesEtats(c, ctx, CRB).length;
const attaquant = (c: Combatant, mode: 'melee' | 'distance', cat = CRB, par?: Combatant) =>
  incomingAttackLines(c, mode, par ? { attaquant: par } : {}, cat).map((l) => ('dr' in l ? `dr${l.dr}` : 'sens' in l ? l.sens : `v${l.value}`));

describe('testMod en DR : le pire entre Conditions, une portée d’exception (CRB 042 l.11-13, l.67, l.93, l.115)', () => {
  it('2 pions à −1 DR par pion et 1 pion à −1 DR font −2 DR, pas −3', () => {
    expect(dr(porteur(CRB, [['extenue', 2], ['sonne', 1]]), { skill: { id: 'perception' } })).toBe(-2);
  });
  it('exceptSkills épargne les Compétences nommées', () => {
    const c = porteur(CRB, [['brise', 1]]);
    expect([dr(c, { skill: { id: 'calme' } }), dr(c, { skill: { id: 'athletisme' } }), dr(c, { skill: { id: 'discretion' } })]).toEqual([-1, 0, 0]);
  });
  it('la ligne du jet nomme sa Difficulté et l’État en DR, comme la porte des jets les compte (CRB 024 l.58-63 ; MyEdO/game#7024)', () => {
    const banc = ouvrirLeBanc({ catalogue: CRB });
    const c = porteur(CRB, [['extenue', 2]]);
    banc.setState({ party: [c] });
    const etape = monoStep({
      id: 'guet', kind: 'fouilleDuSite', actor: c, label: dataLabel(c.label), rollLabel: dataLabel(c.label), difficulty: 'complexe', stake: stakeRef('flux', 'site-decouverte', undefined, catalogueDuProcessus()),
      ligne: { test: { skill: { id: 'perception' } } },
    }, CRB);
    openSequence(banc.getState, banc.setState, { title: dataLabel(c.label), purpose: 'test', steps: [etape!] });
    const ligne = () => { const l = jetsEnVue(banc.getState())[0].lignes[0]; return l.genre === 'test' ? { parts: l.modsDR?.map((m) => m.dr), dr: l.jet?.dr } : null; };
    expect(ligne()).toEqual({ parts: [-1, -2], dr: undefined });
  });
  it('témoin 4e : la forme de base joue −10 par pion (LDB 16 l.90)', () => {
    expect(testStatePenalty(porteur(LDB, [['extenue', 2]]), { id: 'perception' }, {}, LDB)).toBe(-20);
  });
});

describe('testMod en Désavantage et incomingAttackMod en Avantage (CRB 042 l.61-63)', () => {
  it('Désavantage à l’attaque de corps à corps, aux Compétences nommées, au sens ; rien ailleurs', () => {
    const c = porteur(CRB, [['aveugle', 1]]);
    expect([desavantage(c, { attaque: 'melee' }), desavantage(c, { skill: { id: 'escalade' } }), desavantage(c, { skill: { id: 'chevaucher' } }), desavantage(c, { skill: { id: 'calme' } })]).toEqual([1, 1, 1, 0]);
  });
  it('l’attaquant gagne l’Avantage sauf s’il porte l’État nommé par saufAttaquant ; gating.interdit ferme le tir', () => {
    const c = porteur(CRB, [['aveugle', 1]]);
    expect(attaquant(c, 'melee')).toEqual(['avantage']);
    expect(attaquant(c, 'melee', CRB, porteur(CRB, [['aveugle', 1]]))).toEqual([]);
    expect([...conditionGating(c, CRB).interdit]).toEqual([['distance', 'aveugle']]);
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
    expect([dr(c, { movement: true }), dr(c, { skill: { id: 'calme' } })]).toEqual([-1, 0]);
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
    fireConditionEffects(banc.getState, c, 'onAttacked', { set: banc.setState });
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
    const c = combattantDeTest({ id: 'porteur', camp: 'groupe', wounds: blessuresDeBase(30), characteristics: { endurance: 20 } });
    banc.setState({ party: [c], battle: null });
    return c;
  };
  it('gating.movement half sans retirer l’Action', () => {
    const c = porteur(CRB, [['sonne', 1]]);
    expect([conditionGating(c, CRB).movement, canTakeAction(c, CRB)]).toEqual(['half', true]);
  });
  it('plus de pions que le Bonus d’Endurance : l’État posé au gain retire tous les pions, dont la sortie pose un Fatigued', () => {
    const c = endurci();
    poserLEtat(c, 'sonne', 3, CRB);
    expect([stacks(c, 'sonne', CRB), hasCondition(c, 'inconscient', CRB), stacks(c, 'extenue', CRB)]).toEqual([0, true, 1]);
  });
  it('autant de pions que le Bonus d’Endurance : rien posé', () => {
    const c = endurci();
    poserLEtat(c, 'sonne', 2, CRB);
    expect([stacks(c, 'sonne', CRB), hasCondition(c, 'inconscient', CRB)]).toEqual([2, false]);
  });
  it.each([['5e', CRB], ['4e', LDB]] as const)('hors combat, 480 Rounds écoulés retirent tous les Sonné sans ouvrir de Test, au cœur %s (#6156)', (_, cat) => {
    const b = ouvrirLeBanc({ catalogue: cat });
    b.setState({ party: [porteur(cat, [['sonne', 2]], { characteristics: { endurance: 30 } })], battle: null });
    b.getState().avancerLeTemps(480 * TIME_COST.combatRound);
    const apres = b.getState().party.find((h) => h.id === 'porteur')!;
    expect([stacks(apres, 'sonne', cat), b.getState().pendingCascade]).toEqual([0, null]);
  });
});

describe('tousLes : un Test toutes les minutes depuis la pose (CRB 042 l.73)', () => {
  it('le Test n’est offert qu’au sixième Round, sans malus de sens', () => {
    const c = porteur(CRB, [['assourdi', 1]]);
    const offerts = [5, 6].map((n) => { projeterLesEtats(c, [{ ...c.conditions[0], roundsDepuisLaPose: n }, ...c.conditions.slice(1)]); return sourcesDEtats(c, CRB).length; });
    expect(offerts).toEqual([0, 1]);
    expect(testStatePenalty(c, { id: 'perception' }, { sense: 'ouie' }, CRB)).toBe(0);
  });
  it('témoin 4e : −10 à l’ouïe (LDB 16 l.29)', () => {
    expect(testStatePenalty(porteur(LDB, [['assourdi', 1]]), { id: 'perception' }, { sense: 'ouie' }, LDB)).toBe(-10);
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
    retirerLEtat(c, 'empoisonne', 2, CRB);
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
    expect(draineCascade(banc.getState)).toEqual(['operationsDe']);
    return 30 - banc.getState().party.find((h) => h.id === 'porteur')!.wounds.current;
  };
  it('un Bonus d’Endurance de 10 absorbe 1d10 au 5e ; la base garde 1 Blessure', () => {
    expect([perte(CRB), perte(LDB)]).toEqual([0, 1]);
  });
});

describe('la Blessure critique d’une perte hors coup (CRB 038 l.9 ; CRB 042 l.41, l.101 ; lectures A10, A19)', () => {
  const FIXES = new Set(ETATS.map((e) => e.id));
  /** Les États que posent les tables de Critiques jouées, les États de fixture en premier. */
  const avecLesCritiques = (coeur: Coeur): Catalogue => composer({
    ...BIBLIOTHEQUE, 'regles.json': REGLES,
    'etats.json': [...(BIBLIOTHEQUE['etats.json'] as { id: string }[]).filter((e) => !FIXES.has(e.id)), ...ETATS],
  }, { regles: {}, coeur });
  /** Les Blessures critiques, les Blessures restantes, la mort et les pions par État (triés), après un Round écoulé hors combat,
   *  d'un porteur à `blessures` Blessures sous `etats`, posés dans cet ordre. */
  const apresUnRound = (coeur: Coeur, etats: [string, number][], blessures: number): [number, number, boolean, string[]] => {
    const cat = avecLesCritiques(coeur);
    const banc = ouvrirLeBanc({ catalogue: cat });
    banc.setState({ party: [porteur(cat, etats, { wounds: blessuresDeBase(30, blessures) })], battle: null });
    banc.getState().avancerLeTemps(1);
    draineEtapes(banc.getState, 200, (e) => (e.target == null ? undefined : 1));
    const h = banc.getState().party.find((c) => c.id === 'porteur')!;
    return [h.criticalWounds ?? 0, h.wounds.current, !!h.dead, h.conditions.map((e) => `${e.id}:${e.value ?? 1}`).sort()];
  };
  const critiquesApresUnRound = (coeur: Coeur, etat: string, blessures: number): number => apresUnRound(coeur, [[etat, 1]], blessures)[0];
  it('au 5e, la perte d’Empoisonné à 0 Blessure ouvre une Blessure critique ; celle qui mène à 0 n’en ouvre pas', () => {
    expect([critiquesApresUnRound('5e', 'empoisonne', 0), critiquesApresUnRound('5e', 'empoisonne', 1)]).toEqual([1, 0]);
  });
  it('en 4e aussi, la perte d’Empoisonné à 0 Blessure ouvre une Blessure critique ; celle qui mène à 0 n’en ouvre pas (LDB 16 l.72 ; LDB 18 l.17)', () => {
    expect([critiquesApresUnRound('4e', 'empoisonne', 0), critiquesApresUnRound('4e', 'empoisonne', 1)]).toEqual([1, 0]);
  });
  it('jusquAZero : au 5e, dix pions d’Hémorragie à 2 Blessures n’en retirent que 2, sans Blessure critique (CRB 042 l.53)', () => {
    expect(apresUnRound('5e', [['hemorragique', 10]], 2).slice(0, 3)).toEqual([0, 0, false]);
  });
  it('jusquAZero : à 0 Blessure, seule la perte d’Empoisonné du même Round ouvre son Critique, dans les deux ordres', () => {
    const [avant, apres] = [apresUnRound('5e', [['hemorragique', 2], ['empoisonne', 1]], 0), apresUnRound('5e', [['empoisonne', 1], ['hemorragique', 2]], 0)];
    expect(avant.slice(0, 3)).toEqual([1, 0, false]);
    expect(apres).toEqual(avant);
  });
  it('critiqueAZero : la perte qui mène à 0 Blessure ouvre la Blessure critique, et non la seule perte au-delà', () => {
    const compte = (critiqueAZero: boolean, current: number, blessures: number) => critiquesDuCoup(porteur(CRB, []), {
      coupCritique: null, prise: true, touche: false, relance: false, current, blessures, critiqueAZero,
    }, 'crb', CRB).critiques.length;
    expect([compte(true, 3, 3), compte(false, 3, 3), compte(true, 3, 2), compte(true, 0, 1)]).toEqual([1, 0, 0, 1]);
  });
});

describe('la munition logée selon l’arme du coup (CRB 086 l.232-234 ; lecture A54)', () => {
  const pose = (extra: object = {}) => ops({ op: 'condition', id: { id: 'munition-logee' }, ...extra });
  const AU_CRITIQUE = { trigger: 'onCrit', on: 'victime', attackType: 'distance', coupCritique: true };
  const EMPALEUSE = {
    id: 'empaleuse', type: 'qualities', label: 'Empaleuse', polarite: 'atout', subType: 'arme', desc: 'fixture', source: sourceDuCoeur('4e'),
    effects: [{ ...AU_CRITIQUE, flow: pose() }],
    variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), effects: [{ ...AU_CRITIQUE, flow: {
      kind: 'si', condition: { kind: 'not', of: { kind: 'armeDuGroupe', marqueur: 'lancee' } },
      alors: { kind: 'si', condition: { kind: 'armeDuGroupe', marqueur: 'poudre' }, alors: pose({ pionDistinct: true, unlockBy: 'surgery' }), sinon: pose() },
    } }] }],
  };
  const groupe = (id: string, marqueur: object = {}) => ({ id, type: 'weaponGroups', label: id, source: sourceDuCoeur('4e'), kind: 'weapon', combat: 'distance', ...marqueur });
  const GROUPES = [groupe('tir-de-fixture'), groupe('feu-de-fixture', { poudre: true }), groupe('jet-de-fixture', { lancee: true })];
  const remplace = (doc: string, fixes: { id: string }[]) => [...(BIBLIOTHEQUE[doc as 'regles.json'] as { id: string }[]).filter((e) => !fixes.some((f) => f.id === e.id)), ...fixes];
  const avecLArme = (coeur: Coeur): Catalogue => composer({
    ...BIBLIOTHEQUE, 'etats.json': ETATS, 'regles.json': REGLES, 'qualities.json': remplace('qualities.json', [EMPALEUSE]), 'weaponGroups.json': remplace('weaponGroups.json', GROUPES),
  }, { regles: {}, coeur });
  /** Ce que loge un Coup Critique à distance de l'arme du Groupe `groupe`, Empaleuse : pions, et verrou de chirurgie. */
  const loge = (coeur: Coeur, groupeDeLArme: string): [number, boolean] => {
    const cat = avecLArme(coeur);
    const banc = ouvrirLeBanc({ catalogue: cat });
    const tireur = combattantDeTest({ id: 'tireur', camp: 'groupe' });
    const cible = porteur(cat, []);
    banc.setState({ party: [tireur, cible], battle: null });
    const arme = { label: 'Arme', type: 'distance', damage: { plusBF: false, flat: 8 }, qualities: [{ id: 'empaleuse' }], subType: groupeDeLArme } as unknown as Weapon;
    applyTriggeredEffects(banc.getState, tireur, entreeDe('qualities', 'empaleuse', cat)!.effects ?? [], 'onCrit', {
      victim: cible, ...faitsDeLArmeAdverse(arme, cat), origine: 'coup-critique',
    });
    return [stacks(cible, 'munition-logee', cat), hasSurgeryLockedCondition(cible)];
  };
  it('au 5e, la flèche loge un pion, la balle un pion que seul un chirurgien retire, l’arme de jet rien', () => {
    expect([loge('5e', 'tir-de-fixture'), loge('5e', 'feu-de-fixture'), loge('5e', 'jet-de-fixture')]).toEqual([[1, false], [1, true], [0, false]]);
  });
  it('témoin 4e : la flèche loge un pion (LDB 62 l.248)', () => {
    expect(loge('4e', 'tir-de-fixture')).toEqual([1, false]);
  });
});

describe('testMod en Désavantage sur une Caractéristique (CRB 042 l.47)', () => {
  it('pèse sur une Compétence de Sociabilité, pas sur une autre', () => {
    const c = porteur(CRB, [['salissure', 1]]);
    expect([desavantage(c, { skill: { id: 'charme' } }), desavantage(c, { skill: { id: 'calme' } })]).toEqual([1, 0]);
  });
});

describe('la perte du Momentum à la pose d’une Condition (CRB 042 l.7)', () => {
  const elanApres = (id: string, n: number, portes: [string, number][] = []) => {
    const c = combattantDeTest({ advantage: elanFixe(1), conditions: portes.map(([p, v]) => ({ id: p, value: v })) });
    poserLEtat(c, id, n, CRB, { auteur: null });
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

describe('heuresParDefaut : la durée d’un pion posé sans durée (CRB 042 l.135 ; lecture A23)', () => {
  const pose = (cat: Catalogue, op: object, ctx: object = {}) => {
    const c = porteur(cat, []);
    applyOps(c, [{ op: 'condition', id: { id: 'inconscient' }, ...op } as never], { auteurId: null, idNeuf: idsDeTest, catalogue: cat, now: 100, ...ctx });
    return c.conditions.find((x) => x.id === 'inconscient')?.untilTime ?? null;
  };
  it('au 5e, sans durée : réveil 3 heures après la pose ; une durée posée, un verrou ou un Critique l’emportent', () => {
    expect([pose(CRB, {}), pose(CRB, { durationHours: 1 }), pose(CRB, { lockedUntil: { kind: 'engaged' } }), pose(CRB, {}, { critiqueId: 'k' })]).toEqual([280, 160, null, null]);
  });
  it('témoin 4e : sans durée, aucune échéance (LDB 16 l.111-115)', () => {
    expect(pose(LDB, {})).toBeNull();
  });
});

describe('la cible sans défense (CRB 036 l.183-187)', () => {
  const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
  const frappe = (cat: Catalogue) => rollMeleeAttacker(combattantDeTest({ id: 'a', characteristics: { 'capacite-de-combat': 40 } }), porteur(cat, [['inconscient', 1]]), epee, d100(makeRNG(7)), undefined, [], undefined, cat);
  it('au 5e, l’attaquant prend la réussite au meilleur DR, Critique compris', () => {
    const r = frappe(CRB);
    expect([r.roll, r.success, r.isDouble]).toEqual([11, true, true]);
  });
  it('témoin 4e : réussite forcée en Critique sur le dé tiré (LDB 16 l.113)', () => {
    const r = frappe(LDB);
    expect([r.success, r.isDouble]).toEqual([true, true]);
  });
  /** Contre une cible sans défense, sans l'option « Dés fixés » : la fermeture du dé posé que lit l'hôte, le dé de l'attaque,
   *  puis l'issue de l'attaque quand le joueur pose 21 (réussite sans double, hors du meilleur dé). */
  const poseLeDe = (cat: Catalogue): [FermetureDuJet | null, number, AttackResult] => {
    const banc = ouvrirLeBanc({ catalogue: cat, desFixes: false, cadence: 'manuel' });
    const a = combattantDeTest({ id: 'a', camp: 'groupe', pos: { x: 1, y: 1 }, weapons: [epee], characteristics: { 'capacite-de-combat': 40 } });
    const c = porteur(cat, [['inconscient', 1]], { id: 'c', camp: 'ennemis', pos: { x: 2, y: 1 }, weapons: [epee] });
    banc.setState({ scene: emptyScene('duel'), party: [a], mode: 'battle', battle: {
      combatants: [a, c], order: ['a', 'c'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    }, ...attaquePosee({ attackerId: 'a', targetId: 'c', location: null, result: null }) });
    lancerLAttaque(banc.getState());
    const fermeture = FLOWS.cascade.fermetures(banc.getState, idDeLAttaque(banc.getState())).imposerLeResultat;
    const avant = attaqueEnCours(banc.getState())!.result!.attackerRoll;
    banc.getState().jetImposerLeResultat('cascade', 21, idDeLAttaque(banc.getState()));
    return [fermeture, avant, attaqueEnCours(banc.getState())!.result!];
  };
  it('au 5e, le joueur pose le dé de son choix sans l’option « Dés fixés », sur le meilleur dé par défaut', () => {
    const [fermeture, avant, issue] = poseLeDe(CRB);
    const pose = evaluateTest(21, cibleBrute(issue.attackerDetail!), undefined, undefined, CRB);
    expect([fermeture, avant, issue.attackerRoll, issue.attackerDetail!.sl, issue.hit, issue.critical]).toEqual([null, 11, 21, pose.sl, true, false]);
    expect(pose.isDouble).toBe(false);
  });
  it('témoin 4e : le dé posé reste fermé sans l’option « Dés fixés » (LDB 16 l.113)', () => {
    expect(poseLeDe(LDB)[0]).toBe('desFixesInactifs');
  });
  it('la règle létale du 5e tue de corps à corps ou à bout portant, jamais de plus loin, et reste inactive par défaut', () => {
    const letal = sous('5e', { 'combat-cible-sans-defense-letale': true });
    const ko = (cat: Catalogue) => porteur(cat, [['inconscient', 1]]);
    expect((['melee', 'bout-portant', 'distance'] as const).map((p) => tueDOffice(ko(letal), p, letal))).toEqual([true, true, false]);
    expect(tueDOffice(ko(CRB), 'melee', CRB)).toBe(false);
  });
});
