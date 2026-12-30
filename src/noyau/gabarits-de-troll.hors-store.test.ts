/**
 * Règles des gabarits de Troll jouées par le noyau (TT 10 l.153, l.167, l.181, l.227), et l'Effondrement du fanatique (EER 079 l.315) : le Trait que l'attaque de zone
 * confère tire à ses touches (`appliquerLaManoeuvreSurCible`), le dé d'un Trait divisé par un passif (`jetDeTraitDivise`), un Trait
 * accordé tant que le porteur n'a ni bougé ni agi (`aBougeOuAgi`), un Trait accordé hors de son terrain
 * (`horsDeSonTerrain`). Les Traits du livre sont des fixtures de même forme, posées au catalogue du banc.
 */
import { issueDeMarge } from '../engine/issueDeTest';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { appliquerLaManoeuvreSurCible } from './combatManeuvers';
import { fireTriggers } from './triggeredEffects';
import { fireTurnEndTriggers } from './combat/turnHooks';
import { placeCombatant } from './monde/spawn';
import { attaqueDeCle } from '../engine/creatureAttacks';
import { bonus } from '../engine/characteristics';
import { draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { setCadence } from '../engine/cadence';
import type { Combatant } from '../engine/types';
import type { Scene } from './monde/scene';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { corruptionDue } from './corruptionDue.testkit';

const ops = (o: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: o } });
const aLeTrait = (id: string) => ({ kind: 'has', who: 'target', what: 'trait', ref: { id } });
const source = { book: 'tribes-and-tribulations', page: 88 };
const exposition = (niveau: string) => [{ trigger: 'onHit', on: 'victime', flow: ops([{ op: 'corruptionExposure', niveau, nature: 'physique' }]) }];
const sage = {
  kind: 'si', condition: { kind: 'horsDeSonTerrain' },
  alors: { kind: 'si', condition: { kind: 'not', of: aLeTrait('stupide') }, alors: ops([{ op: 'grantTrait', trait: { id: 'stupide' } }]) },
  sinon: ops([{ op: 'removeTrait', trait: { id: 'stupide' } }]),
};
/** LDB 85 l.300 (Régénération), à la forme de sa donnée. */
const regeneration = {
  kind: 'si', condition: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '>=', value: 1 },
  alors: ops([{ op: 'rollThreshold', sides: 10, seuils: [{ atLeast: 1, ops: [{ op: 'heal', amount: { rolled: true } }] }, { atLeast: 10, ops: [{ op: 'cureCriticalWound', count: 1 }] }] }]),
  sinon: ops([{ op: 'rollThreshold', sides: 10, seuils: [{ atLeast: 8, ops: [{ op: 'heal', amount: 1 }] }, { atLeast: 10, ops: [{ op: 'cureCriticalWound', count: 1 }] }] }]),
};
const TRAITS_DE_TEST = [
  { id: 'vomi-de-test', type: 'traits', label: 'Vomi', source, effects: exposition('moderee'), rendu: null },
  { id: 'souillure-de-test', type: 'traits', label: 'Souillure', source, effects: exposition('mineure'), rendu: null },
  { id: 'regeneration-de-test', type: 'traits', label: 'Régénération', source, effects: [{ trigger: 'onRoundStart', on: 'soi', flow: regeneration }] },
  { id: 'regeneration-divisee-de-test', type: 'traits', label: 'Régénération divisée', source, passive: [{ op: 'jetDeTraitDivise', trait: { id: 'regeneration-de-test' }, parTranche: 2 }] },
  { id: 'discret-de-test', type: 'traits', label: 'Discret', source, passive: [{ op: 'skillDRBonus', skill: { id: 'discretion' }, bonus: { bonusOf: 'agilite' } }] },
  { id: 'butte-de-test', type: 'traits', label: 'Butte', source, rendu: null, effects: [
    { trigger: 'onCombatStart', on: 'soi', flow: { kind: 'si', condition: { kind: 'not', of: aLeTrait('discret-de-test') }, alors: ops([{ op: 'grantTrait', trait: { id: 'discret-de-test' } }]) } },
    { trigger: 'onTurnEnd', on: 'soi', flow: { kind: 'si', condition: { kind: 'aBougeOuAgi' }, alors: ops([{ op: 'removeTrait', trait: { id: 'discret-de-test' } }]) } },
  ] },
  { id: 'aquatique-de-test', type: 'traits', label: 'Aquatique', source, passive: [{ op: 'offTerrainMod', terrain: { id: 'eau' } }] },
  { id: 'sage-de-test', type: 'traits', label: 'Sage', source, rendu: null, effects: [{ trigger: 'onCombatStart', on: 'soi', flow: sage }, { trigger: 'onTurnEnd', on: 'soi', flow: sage }] },
];
const livre = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({ ...livre, 'traits.json': [...(livre['traits.json'] ?? []), ...TRAITS_DE_TEST] as never });

/** Scène 3×1 : eau | sol | sol. */
const SCENE = { id: 's', label: 'Rive', dimensions: { w: 3, h: 1 }, layers: [{ z: 0, tiles: ['eau', 'sol', 'sol'] }], entities: [], dialogues: [], triggers: [] } as unknown as Scene;
const EAU = { x: 0, y: 0 };
const SOL = { x: 1, y: 0 };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); setCadence('rapide'); });
const get = () => banc.getState();
const relu = (id: string): Combatant => get().battle!.combatants.find((c) => c.id === id)!;

/** Le Troll `traits` actif face à un héros, en combat sur la rive. */
function combat(traits: Combatant['traits'], over: Partial<Combatant> = {}): Combatant {
  const troll = combattantDeTest({ id: 't', camp: 'ennemis', label: 'Troll', traits, wounds: blessuresDeBase(30), pos: SOL, ...over });
  const heros = combattantDeTest({ id: 'h', camp: 'groupe', label: 'Héros', pos: { x: 2, y: 0 } });
  banc.setState({
    scene: SCENE, party: [heros], pendingLogQueue: [],
    battle: { combatants: [troll, heros], order: ['t', 'h'], turn: 0, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: false } as never,
  });
  return relu('t');
}

describe('Vomi corrupteur — le Trait que l’attaque de zone confère tire à ses touches (TT 10 l.153 ; ZI 03 l.75, l.77)', () => {
  const vomir = (traits: Combatant['traits']) => {
    const troll = combat(traits);
    const def = attaqueDeCle(troll.traits!, 'vomissement', CAT)!.def;
    appliquerLaManoeuvreSurCible(get, banc.setState, { attackerId: troll.id, targetId: 'h', def, indice: 9, issues: { attaquant: issueDeMarge(2), cible: issueDeMarge(-2) } });
    return corruptionDue(get());
  };

  it('la victime du Vomissement est exposée au niveau du Trait conféré', () => {
    expect(vomir([{ id: 'vomissement', confere: [{ id: 'vomi-de-test' }] }, { id: 'souillure-de-test' }])).toMatchObject({ heroId: 'h', niveau: 'moderee' });
  });

  it('un Trait à touche du porteur que l’attaque ne confère pas ne tire pas', () => {
    expect(vomir([{ id: 'vomissement' }, { id: 'souillure-de-test' }])).toBeNull();
  });
});

describe('Régénération pourrie — le dé du Trait divisé, ses seuils au dé (TT 10 l.167 ; LDB 85 l.300)', () => {
  /** Les Blessures que la Régénération rend au porteur sur le dé `n`, posé à la porte des jets (porteur tenu par un joueur,
   *  cadence manuelle), et ses Blessures critiques restantes. */
  const regenerer = (traits: Combatant['traits'], n: number, blessures = 5) => {
    const troll = combat(traits, { camp: 'groupe', wounds: blessuresDeBase(30, blessures), criticalWounds: 1, traumas: [{ uid: 'f', label: 'Fracture', traumaId: 'fracture-bras-mineure', location: 'brasG', kind: 'fracture' }] });
    setCadence('manuel');
    fireTriggers(get, troll, 'onRoundStart', { set: banc.setState });
    draineEtapes(get, 50, poseSurDeNonTombe(n));
    return { soin: relu('t').wounds.current - blessures, critiques: relu('t').criticalWounds ?? 0 };
  };
  const POURRIE = [{ id: 'regeneration-de-test' }, { id: 'regeneration-divisee-de-test' }];

  it('d10 = 7 : 3 Blessures, 7 sans le passif', () => {
    expect(regenerer(POURRIE, 7).soin).toBe(3);
    expect(regenerer([{ id: 'regeneration-de-test' }], 7).soin).toBe(7);
  });

  it('d10 = 10 : 5 Blessures et une Blessure critique guérie, au dé', () => {
    expect(regenerer(POURRIE, 10)).toEqual({ soin: 5, critiques: 0 });
  });

  it('à 0 Blessure, 8+ : 1 Blessure, hors du dé divisé', () => {
    expect(regenerer(POURRIE, 8, 0).soin).toBe(1);
  });
});

describe('Pas une butte — Furtif tant que le Troll n’a ni bougé ni agi (TT 10 l.181)', () => {
  const discretion = (c: Combatant) => skillDRBonus(c, { id: 'discretion' }, undefined, CAT);
  const ouvrir = (traits: Combatant['traits']) => {
    const troll = combat(traits);
    fireTriggers(get, troll, 'onCombatStart', { set: banc.setState });
    return relu('t');
  };
  const finirLeTour = (budget: { movementUsed?: number; acted?: boolean }) => {
    banc.setState({ battle: { ...get().battle!, ...budget } });
    fireTurnEndTriggers(get, banc.setState, relu('t'));
    return relu('t');
  };

  it('le bonus de Discrétion dès l’ouverture du combat, gardé après un tour sans bouger ni agir', () => {
    const troll = ouvrir([{ id: 'butte-de-test' }]);
    expect(discretion(troll)).toBe(bonus(troll.characteristics.agilite));
    expect(discretion(finirLeTour({}))).toBe(bonus(troll.characteristics.agilite));
  });

  it('perdu après un tour où il a bougé', () => {
    ouvrir([{ id: 'butte-de-test' }]);
    expect(discretion(finirLeTour({ movementUsed: 2 }))).toBe(0);
  });

  it('perdu après un tour où il a agi', () => {
    ouvrir([{ id: 'butte-de-test' }]);
    expect(discretion(finirLeTour({ acted: true }))).toBe(0);
  });

  it('un Troll déjà Furtif le garde, sans double compte', () => {
    const troll = ouvrir([{ id: 'discret-de-test' }, { id: 'butte-de-test' }]);
    expect(discretion(troll)).toBe(bonus(troll.characteristics.agilite));
    expect(discretion(finirLeTour({ movementUsed: 2 }))).toBe(bonus(troll.characteristics.agilite));
  });
});

describe('Effondrement du fanatique — une chance sur cinq par tour, après le premier où il a tournoyé (EER 079 l.315)', () => {
  const effondre = () => (relu('t').conditions ?? []).some((c) => c.id === 'inconscient');
  /** Un combat de `tours` fins de tour, le fanatique y agissant ou non : s'est-il effondré, tour par tour ? */
  const jouer = (tours: number, acted: boolean) => {
    combat([{ id: 'effondrement-du-fanatique' }]);
    return Array.from({ length: tours }, () => {
      banc.setState({ battle: { ...get().battle!, acted } });
      fireTurnEndTriggers(get, banc.setState, relu('t'));
      draineEtapes(get);
      return effondre();
    });
  };

  it('jamais au premier tour, ni sans avoir agi', () => {
    expect(Array.from({ length: 60 }, () => [jouer(1, true), jouer(4, false)].flat().some(Boolean)).some(Boolean)).toBe(false);
  });

  it('au deuxième, environ un sur cinq', () => {
    const chutes = Array.from({ length: 200 }, () => jouer(2, true)[1]).filter(Boolean).length;
    expect(chutes).toBeGreaterThan(20);
    expect(chutes).toBeLessThan(60);
  });
});

describe('Sage des eaux — Stupide hors de l’eau seulement (TT 10 l.227)', () => {
  /** Les Tests de Stupide que joue le début de Round de la Sorcière posée en `ici`, après l'ouverture du combat. */
  const debutDeRound = (ici: { x: number; y: number }) => {
    const sorciere = combat([{ id: 'aquatique-de-test' }, { id: 'sage-de-test' }]);
    placeCombatant(sorciere, SCENE, ici, CAT);
    fireTriggers(get, sorciere, 'onCombatStart', { set: banc.setState });
    fireTriggers(get, relu('t'), 'onRoundStart', { set: banc.setState });
    return get().pendingLogQueue.flatMap(({ entree }) => {
      const sujet = entree.sorte === 'jet' ? entree.camp.sujet : undefined;
      return sujet && 'teste' in sujet && sujet.precision?.entite?.id === 'stupide' ? [sujet.teste] : [];
    });
  };
  const stupide = () => (relu('t').traits ?? []).some((t) => t.id === 'stupide');

  it('dans l’eau : ni Stupide, ni Test d’Intelligence au début du Round', () => {
    expect(debutDeRound(EAU)).toEqual([]);
    expect(stupide()).toBe(false);
  });

  it('sur la terre ferme : Stupide, et son Test d’Intelligence au début du Round', () => {
    expect(debutDeRound(SOL)).toEqual([{ characteristic: 'intelligence' }]);
    expect(stupide()).toBe(true);
  });

  it('Stupide suit la Sorcière à la fin de son tour : rentrée dans l’eau, elle le perd', () => {
    debutDeRound(SOL);
    placeCombatant(relu('t'), SCENE, EAU, CAT);
    fireTurnEndTriggers(get, banc.setState, relu('t'));
    expect(stupide()).toBe(false);
  });
});
