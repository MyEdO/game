/**
 * L'immunité à un État nommé (op `conditionWard`), jugée à la porte de pose (`poserLEtat`) et par `opSansObjet` : un
 * objet qu'on possède, une potion à durée. L'État déjà porté reste. EERC 008 l.41 ; ZI 47 l.137, l.247 ; VDM 75 l.515
 */
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { opValue } from './monde/aiSpellValue';
import { humanizeOp } from './codex/humanize';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { stacks } from '../engine/pionsDEtat';
import { hasCondition, projeterLesEtats, removeActiveEffects, syncDerivedConditions } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { nomDe } from '../engine/nom';
import { applyOps } from '../engine/ops';
import { opSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { COND } from '../engine/etatsNommes';

const source = { book: 'livre-de-test', page: 1 };
const objet = { type: 'trappings', accord: 'masculin', categorie: 'trapping', subType: { id: 'possessions-diverses' }, availability: null, price: null, qualities: [], source };
/** Une relique qui immunise à En flammes qui la possède, comme le crâne d'Englebrecht. EERC 008 l.41 */
const RELIQUE = { ...objet, id: 'relique-ignifuge', label: 'Relique ignifuge', passive: [{ op: 'conditionWard', etats: ['en-flammes'] }] };
/** Une potion d'une heure qui immunise à Exténué, puis le pose à son terme, comme le Tonifiant de lucidité. VDM 75 l.515 */
const TONIQUE = {
  ...objet, id: 'tonique-du-banc', label: 'Tonique du banc', consumableDuration: { heures: 1 },
  consumable: { kind: 'effet', effet: { type: 'ops', ops: [
    { op: 'conditionWard', etats: ['extenue'] },
    { op: 'atExpiry', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 3 }] } } },
  ] } },
};
/** Un Projectile magique qui blesse et enflamme. */
const TRAIT_DE_FEU = {
  type: 'spells', id: 'trait-de-feu-du-banc', label: 'Trait de feu du banc', ecole: 'Magie des Arcanes', subType: 'Feu', cn: 6,
  range: { kind: 'distance', value: { charOf: 'force-mentale' }, unite: 'm' }, target: { kind: 'special', texte: 'Spécial' }, desc: 'Texte.', source,
  domain: { id: 'feu' }, famille: 'arcane', duration: { kind: 'instant' }, missile: true, damage: 4,
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes' } }] } },
} as unknown as EntreeDuDataset<'spells'>;
/** Un Trait et un Talent qui portent la même op, pour un autre État. */
const passive = [{ op: 'conditionWard', etats: ['sonne', 'brise'] }];
const TRAIT = { type: 'traits', id: 'trait-immunisant-du-banc', label: 'Trait du banc', desc: 'Texte.', source, passive };
const TALENT = { type: 'talents', id: 'talent-immunisant-du-banc', label: 'Talent du banc', max: 1, test: null, specs: [], source, passive };
const LIVRE = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({
  ...LIVRE,
  'trappings.json': [...(LIVRE['trappings.json'] ?? []), RELIQUE, TONIQUE] as never,
  'spells.json': [...(LIVRE['spells.json'] ?? []), TRAIT_DE_FEU] as never,
  'traits.json': [...(LIVRE['traits.json'] ?? []), TRAIT] as never,
  'talents.json': [...(LIVRE['talents.json'] ?? []), TALENT] as never,
});

const ENFLAMMER: GameOp = { op: 'condition', id: { id: 'en-flammes' } };
const PROTEGER: GameOp = { op: 'conditionWard', etats: ['en-flammes'] };
const REFUS = { op: 'condition', etat: 'en-flammes' };
const ctx = () => ({ auteurId: null, idNeuf: idsDeTest, catalogue: CAT });
const porte = (id: string) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid: `${id}-1`, equipped: false });
const porteur = (items: readonly ItemInstance[] = []) => combattantDeTest({ id: 'p', items });
const sousProtection = () => { const c = porteur(); applyOps(c, [PROTEGER], { ...ctx(), defaultDurationRounds: 3 }); return c; };

describe('un objet possédé immunise son porteur à l’État qu’il nomme (EERC 008 l.41)', () => {
  /** Le Projectile de feu, par le chemin du jeu, sur un ennemi qui possède `items`. */
  function projeterSur(items: readonly ItemInstance[]): Combatant {
    const heros = combattantDeTest({ id: 'h', camp: 'groupe', wounds: blessuresDeBase(20) });
    const banc = ouvrirLeBanc({ catalogue: CAT, graine: 2, etat: { party: [heros] } });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const { combatants } = banc.getState().battle!;
    const lanceur = combatants.find((c) => c.camp === 'groupe')!;
    const cible = combatants.find((c) => c.camp === 'ennemis')!;
    poserLesBlessures(cible, blessuresDeBase(40, 40, cible));
    poserLInventaire(cible, items);
    const lance: CastResult = { cast: true, roll: 21, target: 70, sl: drFixe(2), isCritical: false, isFumble: false };
    const sort = entreeDe('spells', TRAIT_DE_FEU.id, CAT)!;
    applyCast(banc.getState, banc.setState, PASSE, lanceur, [cible], sort, evaluateMissile(lanceur, cible, sort, lance), true);
    draineCascade(banc.getState);
    return banc.getState().battle!.combatants.find((c) => c.id === cible.id)!;
  }

  /** MUTATION : retirer les objets possédés d'`immuniseALEtat` (`engine/poseDesEtats.ts`) — la relique au sac ne protège plus. */
  it('le Projectile blesse le porteur de la relique sans l’enflammer, et enflamme qui ne l’a pas', () => {
    const avec = projeterSur([porte(RELIQUE.id)]);
    const sans = projeterSur([]);
    for (const c of [avec, sans]) expect(c.wounds.current).toBeLessThan(40);
    expect([avec, sans].map((c) => hasCondition(c, COND.enFlammes, CAT))).toEqual([false, true]);
  });
});

describe('la porte de pose refuse l’État et le dit', () => {
  /** MUTATION : retirer la garde de `poserLEtat` (`engine/poseDesEtats.ts`) — l'État se pose. */
  it('`poserLEtat` ne pose rien et rend la raison ; un autre État se pose', () => {
    const c = porteur([porte(RELIQUE.id)]);
    expect(poserLEtat(c, 'en-flammes', 2, CAT, { auteur: null })).toEqual([{ sorte: 'sansObjet', nom: nomDe(c), raison: REFUS }]);
    expect(c.conditions).toEqual([]);
    poserLEtat(c, 'extenue', 1, CAT);
    expect(stacks(c, 'extenue', CAT)).toBe(1);
  });

  /** MUTATION : retirer le `case 'condition'` d'`opSansObjet` (`engine/ops/sansObjet.ts`) — l'IA valorise encore l'État. */
  it('`opSansObjet` la lit : `applyOps` saute l’op, l’IA n’y voit aucune valeur', () => {
    const c = sousProtection();
    const valeur = (cible: Combatant) => opValue(ENFLAMMER, porteur(), cible, { refEnemy: null, horizon: 1, catalogue: CAT });
    expect(opSansObjet(c, ENFLAMMER, { catalogue: CAT })).toEqual(REFUS);
    expect(applyOps(c, [ENFLAMMER], ctx())).toEqual([]);
    expect(c.conditions).toEqual([]);
    expect(valeur(c)).toBe(0);
    expect(valeur(porteur())).toBeGreaterThan(0);
  });

  it('une pose récurrente s’installe et se juge à chaque Round', () => {
    const c = sousProtection();
    const o: GameOp = { ...ENFLAMMER, perRound: true, durationRounds: 5 };
    expect(opSansObjet(c, o, { catalogue: CAT })).toBeNull();
    applyOps(c, [o], ctx());
    const rejeu = c.activeEffects!.flatMap((e) => e.opsPerRound ?? []);
    applyOps(c, rejeu, ctx());
    expect(c.conditions).toEqual([]);
    removeActiveEffects(c, (e) => !!e.passive, [], CAT);
    applyOps(c, rejeu, ctx());
    expect(stacks(c, 'en-flammes', CAT)).toBe(1);
  });
});

describe('tout porteur de passifs porte l’immunité, à tout État du catalogue', () => {
  /** MUTATION : retirer les Traits d'`immuniseALEtat` (`engine/poseDesEtats.ts`) — le Trait inhérent ne protège plus. */
  it.each<[string, Partial<Combatant>]>([
    ['un Trait inhérent', { traits: [{ id: TRAIT.id }] }],
    ['un Talent', { talents: [{ talentId: TALENT.id, times: 1 }] }],
    ['une mutation', { mutations: [{ id: 'mutation-du-banc', label: 'Mutation du banc', passive }] as never }],
    ['un effet actif de sort', { activeEffects: [{ label: 'Sort', bonus: 0, duration: { scale: 'rounds', left: 3 }, passive }] as never }],
  ])('%s', (_, fiche) => {
    const c = combattantDeTest({ id: 'p', ...fiche });
    for (const etat of ['sonne', 'brise', 'extenue']) applyOps(c, [{ op: 'condition', id: { id: etat } }], ctx());
    expect(c.conditions.map((x) => x.id)).toEqual(['extenue']);
  });
});

describe('l’immunité ne vaut que pour l’État à venir (ZI 47 l.247)', () => {
  it('l’État déjà porté reste, et ne grossit plus', () => {
    const c = porteur();
    poserLEtat(c, 'en-flammes', 2, CAT, { auteur: null });
    applyOps(c, [PROTEGER], { ...ctx(), defaultDurationRounds: 3 });
    expect(stacks(c, 'en-flammes', CAT)).toBe(2);
    applyOps(c, [ENFLAMMER], ctx());
    expect(stacks(c, 'en-flammes', CAT)).toBe(2);
  });

  /** MUTATION : retirer la garde de `reconcilierEtatsDerives` (`engine/conditions.ts`) — l'effet pose son État. */
  it('un État porté par un effet : gardé s’il précède l’immunité, sinon posé à la fin de celle-ci', () => {
    const effet = { label: 'Porteur', bonus: 0, duration: { scale: 'rounds' as const, left: 9 }, passive: [{ op: 'condition' as const, id: { id: 'en-flammes' }, value: 1 }] };
    const avant = porteur();
    avant.activeEffects = [effet];
    syncDerivedConditions(avant, CAT);
    applyOps(avant, [PROTEGER], { ...ctx(), defaultDurationRounds: 3 });
    expect(stacks(avant, 'en-flammes', CAT)).toBe(1);

    const apres = sousProtection();
    apres.activeEffects!.push(structuredClone(effet));
    expect(syncDerivedConditions(apres, CAT)).toEqual([]);
    expect(apres.conditions).toEqual([]);
    removeActiveEffects(apres, (e) => !!e.passive?.some((o) => o.op === 'conditionWard'), [], CAT);
    expect(stacks(apres, 'en-flammes', CAT)).toBe(1);
  });

  it('un État recopié d’une image déjà dite reste posé sur le porteur immunisé', () => {
    const c = sousProtection();
    projeterLesEtats(c, [{ id: 'en-flammes', value: 1 }]);
    expect(stacks(c, 'en-flammes', CAT)).toBe(1);
  });
});

describe('une potion immunise pour sa durée (ZI 47 l.137, l.247 ; VDM 75 l.515)', () => {
  it('bue par le geste du jeu : Exténué refusé pendant l’heure, et posé par son propre terme', () => {
    const buveur = combattantDeTest({ id: 'b', camp: 'groupe', wounds: blessuresDeBase(20), items: [porte(TONIQUE.id)] });
    const banc = ouvrirLeBanc({ catalogue: CAT, etat: { party: [buveur] } });
    const heros = () => banc.getState().party[0];
    banc.getState().utiliserLObjet(`${TONIQUE.id}-1`);
    expect(opSansObjet(heros(), { op: 'condition', id: { id: 'extenue' } }, { catalogue: CAT })).toEqual({ op: 'condition', etat: 'extenue' });
    banc.getState().laisserPasserLeTemps(61);
    draineCascade(banc.getState);
    expect(stacks(heros(), 'extenue', CAT)).toBe(3);
  });
});

it('la fiche du Codex nomme l’État refusé', () => {
  expect(humanizeOp(PROTEGER, CAT)).toBe(`ne reçoit pas l’État ${entreeDe('etats', 'en-flammes', CAT)!.label}`);
});
