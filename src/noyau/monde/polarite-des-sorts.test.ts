/**
 * POLARITÉ d'un sort (#6035) : l'effet VISÉ (`spellOpsVisees`) décide du côté qu'un sort vise, pour l'IA
 * (`spellIsOffensive` → `chooseEnemyAction`) comme pour le ciblage joueur (`spellAffinity`) ; l'effet que la cible
 * résiste (branche de réussite de son Test) n'en décide pas. Une opposition gardée (`opposed.garde`) ne décote que
 * les cibles qu'elle désigne (`oppositionDiscount`). LRCC 23 l.129 ; VDM 39 l.55 ; LDB 46 l.106-108 ; LDB 48 l.373
 */
import { elanFixe } from '../../engine/elan.testkit';
import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { chooseEnemyAction } from './ai';
import type { EnemyTurnInput, CastableSpell } from './ai/contrat';
import { oppositionDiscount, spellActionValue } from './valeurDUneManoeuvre';
import { sortDansSaZone, spellAffinity, spellIsOffensive } from '../../engine/polariteDesOps';
import { doctrines } from '../../data';
import type { Catalogue, EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, MAINS_NUES_DE_TEST } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { ETATS_DU_COMBAT, REGLES_DU_COMBAT } from '../../engine/armesDeTest.testkit';
import { brancherLeCatalogue, catalogueBranche } from '../../engine/policy';
import { LIVRE_DE_LA_PSYCHOLOGIE } from '../../engine/psychologieDeTest.testkit';
import type { Combatant, Weapon } from '../../engine/types';
import { blessuresDeBase, blessuresSurLeProfil } from '../../engine/combattantDeTest.testkit';
import { LIVRE_D_AMBIANCE } from './ambianceCatalogue.testkit';
import { LIVRE_DU_PERSONNAGE } from './sceneCatalogue.testkit';
import { emptyScene } from './sceneNeuve';

type SpellData = EntreeDuDataset<'spells'>;
const CAT = catalogueDeTest({
  ...LIVRE_D_AMBIANCE,
  'doctrines.json': doctrines,
  'trappings.json': [...LIVRE_D_AMBIANCE['trappings.json'], MAINS_NUES_DE_TEST],
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT, {
    id: 'priere-repetee-peche', type: 'reglesOptionnelles', label: 'Prière répétée du test',
    citation: 'LDB 41 l.17', group: 'Prières', kind: 'param', default: 1, min: 0, max: 3,
  }],
  'etats.json': [...ETATS_DU_COMBAT, ...LIVRE_DE_LA_PSYCHOLOGIE['etats.json']],
  'traits.json': [
    ...LIVRE_DE_LA_PSYCHOLOGIE['traits.json'],
    { id: 'trait-nu', type: 'traits', label: 'Trait nu', source: { book: 'livre-de-base', page: 1 } },
    { id: 'trait-mele', type: 'traits', label: 'Trait mêlé', source: { book: 'livre-de-base', page: 1 }, passive: [{ op: 'charMod', characteristic: 'force', mod: 10 }, { op: 'charMod', characteristic: 'agilite', mod: -5 }] },
    {
      id: 'trait-du-mal', type: 'traits', label: 'Trait du mal', source: { book: 'livre-de-base', page: 1 },
      effects: [{ trigger: 'onWake', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } } }],
    },
  ],
  'psychology.json': LIVRE_DE_LA_PSYCHOLOGIE['psychology.json'].map((p) => (p.id === 'frenesie' ? { ...p, passive: [{ op: 'grantFreeAttack', weapon: 'held', when: 'available' }] }
    : p.id === 'peur' ? { ...p, attackDR: { amount: -1, vs: 'source' } } : p)),
});
let avant: Catalogue | null = null;
beforeEach(() => { avant = catalogueBranche(); brancherLeCatalogue(() => CAT); });
afterEach(() => { const precedent = avant; brancherLeCatalogue(precedent ? () => precedent : null); });

const MELEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
const CARACS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 60, 'force-mentale': 60, sociabilite: 60 };

function combattant(id: string, camp: Combatant['camp'], pos: { x: number; y: number }, opts: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id, label: id, camp, pos, characteristics: CARACS,
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], weapons: [MELEE],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, ...opts,
  }) as Combatant;
}

type Flow = NonNullable<SpellData['effects']>;
type Ops = Extract<Flow, { kind: 'effet' }>['effet']['ops'];
const surLaCible = (ops: Ops): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
const ADVERSAIRE = { kind: 'relation', who: 'target', is: 'adversaire' } as const;

function sort(id: string, champs: Pick<SpellData, 'effects' | 'opposed'>): SpellData {
  return { id: idDeFixtureSousCatalogue('spell', id, undefined, CAT), type: 'spells', label: id, ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: null, target: null, duration: null, desc: '', source: { book: 'LDB', page: 0 }, ...champs };
}

const FRENESIE = surLaCible([{ op: 'grantTrait', trait: { id: 'frenesie' } }]);
/** Forme de Frénésie mortelle : un adversaire jette un Test de Calme (réussite : 1 Blessure ; échec : Frénésie), toute
 *  autre cible reçoit la Frénésie. */
const FORME_FRENESIE = sort('forme-frenesie', {
  effects: {
    kind: 'si', condition: ADVERSAIRE,
    alors: { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire' }, reussite: surLaCible([{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }]), echec: FRENESIE },
    sinon: FRENESIE,
  },
});
const OPPOSE_GARDE = sort('oppose-garde', {
  opposed: { characteristic: 'force-mentale', garde: ADVERSAIRE },
  effects: surLaCible([{ op: 'charMod', characteristic: 'force', mod: 30 }]),
});

const scene = emptyScene('scene-test', 20, 20, CAT);
const castable = (data: SpellData): CastableSpell => ({ id: data.id, data, range: 20, shape: 'single', landProb: () => 1, focusState: 'none' });
function tour(enemy: Combatant, heroes: Combatant[], extra: Partial<EnemyTurnInput>): EnemyTurnInput {
  return { enemy, heroes, scene, catalogue: CAT, env: { blocked: new Set(heroes.map((h) => `${h.pos!.x},${h.pos!.y}`)) }, movement: enemy.movement, manoeuvresSurSoiOffertes: [], spells: [], ...extra };
}

describe('IA : un sort dont l’effet visé est un bienfait ne vise jamais un ennemi', () => {
  it('forme Frénésie mortelle, seul un ennemi en vue : aucune incantation sur lui', () => {
    const lanceur = combattant('lanceur', 'ennemis', { x: 5, y: 5 }, { weapons: [] });
    const heros = combattant('heros', 'groupe', { x: 5, y: 10 });
    const action = chooseEnemyAction(tour(lanceur, [heros], { spells: [castable(FORME_FRENESIE)] }));
    expect(action).not.toMatchObject({ kind: 'incantation', targetId: 'heros' });
  });

  it('forme Frénésie mortelle, un allié armé à portée : l’incantation le vise', () => {
    const lanceur = combattant('lanceur', 'ennemis', { x: 5, y: 5 }, { weapons: [] });
    const allie = combattant('allie', 'ennemis', { x: 6, y: 5 });
    const heros = combattant('heros', 'groupe', { x: 5, y: 14 });
    const action = chooseEnemyAction(tour(lanceur, [heros], { squad: [allie], spells: [castable(FORME_FRENESIE)] }));
    expect(action).toMatchObject({ kind: 'incantation', targetId: 'allie' });
  });
});

describe('spellAffinity : côté visé par l’effet visé', () => {
  it('forme Frénésie mortelle (un effet pour chaque relation) → tout', () => {
    expect(spellAffinity(FORME_FRENESIE, CAT)).toBe('tout');
  });
  it('opposition gardée (forme Chair de pierre) → tout', () => {
    expect(spellAffinity(OPPOSE_GARDE, CAT)).toBe('tout');
  });
  it('opposition sans garde → ennemi', () => {
    expect(spellAffinity(sort('oppose', { opposed: { characteristic: 'force-mentale' }, effects: OPPOSE_GARDE.effects }), CAT)).toBe('ennemi');
  });
  it('soin, et Corruption retirée sur la réussite de la cible (forme Lumière de guérison) → allie', () => {
    const lumiere = sort('forme-lumiere', {
      effects: {
        kind: 'sequence', etapes: [
          surLaCible([{ op: 'heal', amount: { bonusOf: 'intelligence' } }]),
          { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'difficile' }, reussite: surLaCible([{ op: 'corruption', amount: -1 }]), echec: { kind: 'sequence', etapes: [] } },
        ],
      },
    });
    expect(spellAffinity(lumiere, CAT)).toBe('allie');
  });
});

describe('spellAffinity : une op se classe par sa polarité signée', () => {
  const cas: [string, Ops[number], ReturnType<typeof spellAffinity>][] = [
    ['testMod négatif', { op: 'testMod', amount: -10 }, 'ennemi'],
    ['testMod positif', { op: 'testMod', amount: 10 }, 'allie'],
    ['critTwice', { op: 'critTwice' }, 'allie'],
    ['suppressPsych', { op: 'suppressPsych' }, 'allie'],
    ['loseTurn', { op: 'loseTurn' }, 'ennemi'],
    ['un Trait qui ne fait que du mal à son porteur', { op: 'grantTrait', trait: { id: 'trait-du-mal' } }, 'ennemi'],
    ['un Trait qui le sert aussi', { op: 'grantTrait', trait: { id: 'trait-mele' } }, 'allie'],
    ['un Trait sans effet sur lui', { op: 'grantTrait', trait: { id: 'trait-nu' } }, 'allie'],
  ];
  it.each(cas)('%s → %s', (_nom, op, cote) => {
    expect(spellAffinity(sort('signe', { effects: surLaCible([op]) }), CAT)).toBe(cote);
  });
  it('bienfait et malus visés ensemble → tout', () => {
    expect(spellAffinity(sort('mixte', { effects: surLaCible([{ op: 'charMod', characteristic: 'endurance', mod: 20 }, { op: 'charMod', characteristic: 'agilite', mod: -10 }]) }), CAT)).toBe('tout');
    expect(spellAffinity(sort('mixte-au-bonus', { effects: surLaCible([{ op: 'bonusMod', characteristic: 'endurance', amount: 2 }, { op: 'charMod', characteristic: 'agilite', mod: -10 }]) }), CAT)).toBe('tout');
  });
});

describe('la garde qu’un sort pose autour de son lanceur vaut pour chacun de ceux qu’elle couvre (LDB 47 l.354, l.408)', () => {
  it.each([{ op: 'domeWard', trait: { id: 'protection', value: 6 } }, { op: 'arrowWard' }] as Ops)('$op : un allié couvert ajoute à sa valeur', (op) => {
    const [lanceur, allie, archer] = [combattant('lanceur', 'ennemis', { x: 0, y: 0 }), combattant('allie', 'ennemis', { x: 1, y: 0 }), combattant('heros', 'groupe', { x: 9, y: 0 }, { weapons: [{ ...MELEE, label: 'Arc', type: 'distance', range: 30, organicProjectile: true }] })];
    const s = sortDansSaZone(sort('garde', { effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [op] } } as Flow }));
    const valeur = (covered: Combatant[]) => spellActionValue(lanceur, s, { kind: 'area', covered }, { landProb: 1, refEnemy: archer, horizon: 3, catalogue: CAT });
    expect(valeur([lanceur])).toBeGreaterThan(0);
    expect(valeur([lanceur, allie])).toBeGreaterThan(valeur([lanceur]));
  });
});

describe('ce que la zone d’un sort joue sur qui la voit en fait la polarité et la valeur (VDM 51 l.136 ; EDOC 103 l.64)', () => {
  const peur = surLaCible([{ op: 'beginPsych', psychType: { id: 'peur' }, indice: 1 }]);
  const zone = (plus: object): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'zone', shape: 'disc', quiLaVoit: peur, ...plus }] } }) as Flow;
  const valeur = (effects: Flow) => spellActionValue(combattant('lanceur', 'ennemis', { x: 0, y: 0 }), sortDansSaZone(sort('vue', { effects })), { kind: 'area', covered: [combattant('heros', 'groupe', { x: 1, y: 0 })] },
    { landProb: 1, refEnemy: null, horizon: 1, catalogue: CAT });
  it.each([
    ['elle prend quiconque la voit : comme la même Peur à la cible', {}, 'ennemi', true],
    ['elle trie qui elle prend : rien', { who: { kind: 'has', who: 'target', what: 'group', ref: { id: 'vivant' } } }, 'tout', false],
  ] as const)('%s', (_nom, plus, cote, offensif) => {
    const s = sort('vue', { effects: zone(plus) });
    expect([spellAffinity(s, CAT), spellIsOffensive(s, CAT)]).toEqual([cote, offensif]);
    expect(valeur(peur), 'prémisse : la Peur à la cible vaut').toBeGreaterThan(0);
    expect(valeur(zone(plus))).toBe(offensif ? valeur(peur) : 0);
  });
});

describe('oppositionDiscount : la garde de l’opposition désigne qui s’oppose', () => {
  const lanceur = combattant('lanceur', 'ennemis', { x: 0, y: 0 });
  it('un adversaire résiste : décote', () => {
    expect(oppositionDiscount(OPPOSE_GARDE, lanceur, combattant('heros', 'groupe', { x: 1, y: 0 }), CAT)).toBeLessThan(1);
  });
  it('un allié ne s’oppose pas : aucune décote', () => {
    expect(oppositionDiscount(OPPOSE_GARDE, lanceur, combattant('allie', 'ennemis', { x: 1, y: 0 }), CAT)).toBe(1);
  });
});

describe('IA : une op hostile sur son propre camp n’est jamais un gain', () => {
  const lanceur = () => combattant('lanceur', 'ennemis', { x: 1, y: 1 });
  const herosLointain = () => combattant('heros', 'groupe', { x: 18, y: 18 });
  const surSoi = (data: SpellData): CastableSpell => ({ ...castable(data), range: 0, shape: 'self' });

  const MALUS_SUR_SOI = sort('malus-sur-soi', {
    effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'skillDRBonus', skill: { id: 'perception' }, bonus: -2 }] } },
  });
  it('sort sur soi à seul malus de DR au lanceur (forme Yeux de Volans) : valeur 0, jamais lancé', () => {
    const e = lanceur();
    const h = herosLointain();
    expect(spellActionValue(e, MALUS_SUR_SOI, { kind: 'self' }, { landProb: 1, refEnemy: h, horizon: 1, catalogue: CAT })).toBe(0);
    expect(chooseEnemyAction(tour(e, [h], { spells: [surSoi(MALUS_SUR_SOI)] }))).not.toMatchObject({ kind: 'incantation' });
  });

  it('sort sur soi dont la cible perd son tour (forme Danse du désespoir) : un coût pour le lanceur', () => {
    const tourPerdu = sort('tour-perdu-sur-soi', { effects: surLaCible([{ op: 'loseTurn', what: 'action' }]) });
    expect(spellActionValue(lanceur(), tourPerdu, { kind: 'self' }, { landProb: 1, refEnemy: herosLointain(), horizon: 1, catalogue: CAT })).toBeLessThan(0);
  });

  it('manœuvre sur soi qui ne fait que coûter l’Action (forme Reprendre forme humaine), héros au loin : jamais choisie', () => {
    const catalogue = catalogueDeTest({
      ...livreDe(CAT),
      'maneuvers.json': [{
        id: 'forme-perdue-de-test', type: 'maneuvers', label: 'Forme perdue', kind: 'technique', activation: 'action', coutEnAvantage: 0, ciblage: 'soi',
        effects: [{ trigger: 'onHit', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'endTransform', tag: 'forme-de-test' }, { op: 'loseTurn', what: 'action' }] } } }],
        source: { book: 'livre-de-base', page: 1 }, stakeForm: 'descripteur', rendu: null,
      }],
      'traits.json': [{ id: 'metamorphose-de-test', type: 'traits', label: 'Métamorphose de test', grantsManeuvers: [{ id: idDeFixtureSousCatalogue('maneuver', 'forme-perdue-de-test', undefined, CAT) }], source: { book: 'livre-de-base', page: 1 } }],
    });
    const e = lanceur();
    e.traits = [{ id: idDeFixtureSousCatalogue('trait', 'metamorphose-de-test', undefined, catalogue) }];
    const action = chooseEnemyAction(tour(e, [herosLointain()], { catalogue, manoeuvresSurSoiOffertes: ['forme-perdue-de-test'] }));
    expect(action).not.toMatchObject({ kind: 'manoeuvreSurSoi' });
  });
});
