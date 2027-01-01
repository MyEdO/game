/**
 * Les avantages du bassinet, de la salade et de l'armet (#7468) : le tir de face, le Critique à la tête, le dé d'usure et
 * le mécanisme bloqué. ADE3 25 l.34 ; ADE3 27 l.15, l.21-28, l.34
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { jeterLeD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { reprendreApresSauvegarde } from './combat/critiquesDuCoup';
import { applyCriticalToTarget } from './combat/critique';
import { resolveAttack } from './combat/resolution';
import { type ApplicationDuCoup } from './combat/coup';
import { resolveManeuver } from './combatManeuvers';
import { butinDesVaincus, livrerLeButin } from './effets/butin';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { battle as batailleDeTest } from './pionsEtages.testkit';
import { provenanceDuCoup } from './planDeNavire';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { toucheAuJetPose } from '../engine/toucheResolue';
import { woundsAtCritLocation } from '../engine/combat';
import { type AttackResult } from '../engine/modeDeCombat';
import { bonus, poserLesBlessures } from '../engine/characteristics';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { drFixe } from '../engine/tests.testkit';
import { cibleDuJetDeCombat, evaluateTest } from '../engine/tests';
import { resolveCritique } from '../engine/critical';
import { lancerDuTableau } from '../engine/critical.testkit';
import { attaqueDeCle } from '../engine/creatureAttacks';
import type { FaitDObjet } from '../engine/faits';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { armuresSousLesRegles, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { damageArmour } from '../engine/items/usure';
import { ignoredArmourAP } from '../engine/items/armure';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { refusDOter } from '../engine/items/mecanisme';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { remettreEnEtat } from '../engine/repair';
import type { ItemInstance, Weapon } from '../engine/types';
import type { Dir8 } from '../geometry/dir8';
import { zonesDeLaFiche } from '../hote/fiche';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { PASSE } from './laissezPasser.testkit';
import { elanDe } from '../engine/elan';
import { porteurParId } from './monde/combatants';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

const ADE3 = catalogueDuBanc({ 'armures-ade3': true, 'combat-deviation-critique': true });
const ETEINTE = catalogueDuBanc();

afterEach(() => { vi.restoreAllMocks(); });

const objet = (id: string, plus: Partial<ItemInstance> = {}): ItemInstance =>
  ({ ...garanti(itemFromTrappingById(id, idsDeTest, undefined, undefined, ADE3), id, 'objet de test'), uid: id, ...plus });
const porte = (id: string, plus: Partial<ItemInstance> = {}): ItemInstance => objet(id, { equipped: true, ...plus });

/** Un banc : `h`, qui a `items`, et `b`, forgeron outillé, sur une place où tient un armurier. */
function place(items: ItemInstance[], { catalogue = ADE3, metier = true } = {}) {
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, catalogue });
  const h = combattantDeTest({ id: 'h', camp: 'groupe', items });
  recomputeLoadout(h, catalogue);
  const b = combattantDeTest({
    id: 'b', camp: 'groupe', items: [objet('outils-professionnels-forgeron')],
    skills: metier ? [{ id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 20 }] : [],
  });
  const scene = emptyScene('place', 6, 6);
  scene.entities.push({ id: 'armurier', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 1 }, merchant: { merchantArchetype: { id: 'armurier' }, settlement: 'ville' } });
  banc.setState({ party: [h, b], scene, partyPos: { x: 1, y: 1 } });
  const { getState: s } = banc;
  const lu = () => s().battle?.combatants.find((c) => c.id === 'h') ?? s().party[0];
  const casque = () => lu().items!.find((i) => i.uid === items[0].uid);
  return {
    banc, s, lu, casque, refus: () => s().refus?.raison, gestes: () => gestesDeLObjet(s(), 'h', items[0].uid)!,
    drainer: (n?: number) => draineEtapes(s, 9, () => n),
  };
}

/** `h` et l'archer `e`, en bataille : `h` en (2, 2) tourné vers `cap`, l'archer deux cases au nord. */
function bataille(items: ItemInstance[], { cap = 'N' as Dir8, catalogue = ADE3 } = {}) {
  const f = place(items, { catalogue });
  const h = { ...f.s().party[0], pos: { x: 2, y: 2 }, wounds: blessuresDeBase(10) };
  const e = combattantDeTest({ id: 'e', camp: 'ennemis', items: [], pos: { x: 2, y: 0 }, traits: [{ id: 'vomissement', value: 0 }] });
  f.banc.setState({ battle: { ...batailleDeTest([h, e]), order: ['h', 'e'], turn: 0, round: 1, movementUsed: 0, acted: false, over: null, log: [] }, party: [h, f.s().party[1]], facing: { h: cap } });
  return { ...f, e };
}

const ARC = { label: 'Arc', type: 'distance', subType: 'arc', qualities: [], damage: { flat: 4 }, range: 50 } as unknown as Weapon;
const EPEE = { label: 'Épée', type: 'melee', subType: 'base', qualities: [], damage: { flat: 4 } } as unknown as Weapon;

describe('le bassinet contre un tir de face (ADE3 27 l.15)', () => {
  const pa = (items: ItemInstance[], tirDeFace: boolean, catalogue = ADE3) => {
    const h = combattantDeTest({ items });
    recomputeLoadout(h, catalogue);
    return h.armour.tete - ignoredArmourAP(h, 'tete', { roll: 12, critical: false, empaleuse: false, tirDeFace }, catalogue);
  };

  it('4 PA de face, 3 sinon ; ni visière ouverte, ni brisé, ni un autre casque, ni règle éteinte', () => {
    expect([pa([porte('bassinet')], true), pa([porte('bassinet')], false)]).toEqual([4, 3]);
    expect([pa([porte('salade')], true), pa([porte('bassinet')], true, ETEINTE)]).toEqual([3, 3]);
    // Visière ouverte, le jet 12 frappe la Localisation 21, impaire : le casque Partiel garde ses PA.
    expect(pa([porte('bassinet', { visiereOuverte: true })], true)).toBe(3);
    expect(pa([porte('bassinet', { usure: { tete: 4 } })], true)).toBe(0);
  });

  it.each<[Dir8, boolean]>([['N', true], ['NE', true], ['E', false], ['S', false], ['SO', false], ['NO', true]])('cible tournée vers %s, tireur au nord : de face %s', (cap, attendu) => {
    const f = bataille([porte('bassinet')], { cap });
    expect(provenanceDuCoup(f.s(), f.e, f.lu()).deFace).toBe(attendu);
  });

  /** Les Blessures d'une touche à la tête par `arme`, au même jet, `h` tourné vers `cap`. */
  const touche = (arme: Weapon, cap: Dir8, items = [porte('bassinet')]): AttackResult => {
    const f = bataille(items, { cap });
    if (arme.type === 'melee') f.e.pos = { x: 2, y: 1 };
    for (let i = 0; i < 60; i++) {
      const r = resolveAttack(f.banc.getState, f.e, f.lu(), arme, jeterLeD100, 'tete');
      if (r?.res.hit && !r.res.critical) return r.res;
    }
    throw new Error('aucune touche');
  };
  const absorbe = (r: AttackResult) => garanti(r.damage, 'd', 'Dégâts') - garanti(r.woundsLost, 'b', 'Blessures');

  it('une flèche de face perd un Dégât de plus que de dos, un coup de mêlée non', () => {
    expect(absorbe(touche(ARC, 'N')) - absorbe(touche(ARC, 'S'))).toBe(1);
    expect(absorbe(touche(EPEE, 'N')) - absorbe(touche(EPEE, 'S'))).toBe(0);
  });

  it('le marin d’un Critique de coque à l’Équipage perd une Blessure de moins de face que de dos (MDG 68 l.20)', () => {
    const perdues = (cap: Dir8) => {
      const f = bataille([porte('bassinet')], { cap });
      const { battle } = f.s();
      const marin = f.lu();
      poserLesBlessures(marin, blessuresDeBase(40));
      const nav = { ...spawnEnemy({ vehicule: 'cogue' }, 'nav', { x: 5, y: 5 }, sourceDeLaGraine), crewIds: ['h'] };
      f.banc.setState({ battle: { ...battle!, combatants: [...battle!.combatants, nav] } });
      const jet = { label: 'CT', base: 60, modifier: 0, difficulty: 'intermediaire' as const, ...evaluateTest(40, cibleDuJetDeCombat(60)) };
      const res = toucheAuJetPose(f.e, nav, ARC, jet, 8, { deFace: false, catalogue: ADE3 });
      const ctx = { attackerId: 'e', coup: { mode: 'melee' as const, weapon: ARC, res } };
      subirLesCritiques(f.banc, { coqueId: nav.id, auteurId: 'e', file: ['aTirer'], coup: { ctx, lieu: 'corps', origine: 'coup-critique' } }, { localisation: 5 });
      return 40 - f.lu().wounds.current;
    };
    expect(perdues('N')).toBeGreaterThan(0);
    expect(perdues('S') - perdues('N')).toBe(1);
  });

  it('relue à la Localisation du Critique, la flèche garde sa face', () => {
    const f = bataille([porte('bassinet')]);
    const res = { hit: true, attackerRoll: 12, netSL: 0, damage: 12, critical: true } as AttackResult;
    const blessures = (r: AttackResult) => woundsAtCritLocation(r, ARC, undefined, f.lu(), 'tete', ADE3);
    expect(blessures(res) - blessures({ ...res, tirDeFace: true })).toBe(1);
  });
});

describe('la salade et les Blessures d’un Critique à la tête (ADE3 27 l.34)', () => {
  /** Les Blessures que perd `h` à la Blessure critique de dé `de` à `lieu`. */
  const perdues = (items: ItemInstance[], lieu: 'tete' | 'brasD', de: number, catalogue = ADE3) => {
    const f = bataille(items, { catalogue });
    const h = f.lu();
    const crit = resolveCritique('ldb', h, lieu, { forcedRoll: lancerDuTableau('ldb', lieu, { int: () => de } as never), overkill: 0 });
    applyCriticalToTarget(h, lieu, 0, [], f.banc.setState, { prerolled: crit, get: f.banc.getState });
    const annoncees = crit.ops.reduce((n, o) => n + (o.op === 'wounds' && typeof o.amount === 'number' ? o.amount : 0), 0);
    return { annoncees, subies: 10 - h.wounds.current };
  };

  it('une de moins à la tête, jamais sous 0 ; le bras inchangé', () => {
    const une = perdues([porte('salade')], 'tete', 5);
    expect([une.annoncees, une.subies]).toEqual([1, 0]);
    const trois = perdues([porte('salade')], 'tete', 55);
    expect([trois.annoncees, trois.subies]).toEqual([3, 2]);
    const bras = perdues([porte('salade')], 'brasD', 50);
    expect(bras.subies).toBe(bras.annoncees);
  });

  it('visière ouverte, brisée, un autre casque ou règle éteinte : rien', () => {
    for (const [it, cat] of [[porte('salade', { visiereOuverte: true }), ADE3], [porte('salade', { usure: { tete: 4 } }), ADE3], [porte('armet'), ADE3], [porte('salade'), ETEINTE]] as const) {
      const r = perdues([it], 'tete', 5, cat);
      expect(r.subies, it.uid).toBe(r.annoncees);
    }
  });
});

describe('le dé de l’armet (ADE3 27 l.21-28)', () => {
  /** Le Vomissement de `e` sur `h`, dont l'acide use tout ce qu'il porte. LDB 85 l.361 */
  const vomir = (f: ReturnType<typeof bataille>) => {
    const { getState, setState } = f.banc;
    const e = f.s().battle!.combatants.find((c) => c.id === 'e')!;
    const a = garanti(attaqueDeCle(garanti(e.traits, 'e', 'Traits'), 'vomissement', f.s().catalogue), 'vomissement', 'attaque');
    resolveManeuver(getState, setState, PASSE, e, a.def, a.indice, evaluateTest(11, cibleDuJetDeCombat(90), 90), 0, f.lu());
  };

  it.each<[number, { usure?: ItemInstance['usure']; bloque?: true }]>([
    [1, { usure: { tete: 1 } }], [5, { usure: { tete: 1 } }], [6, {}], [9, {}], [10, { bloque: true }],
  ])('au %i', (n, attendu) => {
    const f = bataille([porte('armet')]);
    vomir(f);
    expect(f.casque()!.usure).toBeUndefined();
    expect(f.drainer(n).filter((e) => e.kind === 'usureDArmure')).toHaveLength(1);
    expect([f.casque()!.usure, f.casque()!.mecanismeBloque]).toEqual([attendu.usure, attendu.bloque]);
  });

  it('un dé par PA menacé ; un autre casque, la visière ouverte ou la règle éteinte n’en tirent aucun', () => {
    const f = bataille([porte('armet')]);
    const des = [1, 2].flatMap(() => { vomir(f); return f.drainer(3).filter((e) => e.kind === 'usureDArmure'); });
    expect(des).toHaveLength(2);
    expect(f.casque()!.usure).toEqual({ tete: 2 });
    for (const [it, cat] of [[porte('salade'), ADE3], [porte('armet', { visiereOuverte: true }), ADE3], [porte('armet'), ETEINTE]] as const) {
      const g = bataille([it], { catalogue: cat });
      vomir(g);
      expect([g.drainer().filter((e) => e.kind === 'usureDArmure'), g.casque()!.usure]).toEqual([[], { tete: 1 }]);
    }
  });

  it('une prévision ne tire aucun dé et n’use rien', () => {
    const f = place([porte('armet')]);
    const copie = structuredClone(f.lu());
    const fait = damageArmour(copie, 'tete', ADE3) as FaitDObjet;
    expect([fait.issue, copie.items![0].usure, f.s().pendingCascade]).toEqual(['menacee', undefined, null]);
  });

  it('un armet magique sous une pierre de l’aube : la pierre se brise, puis le premier Dégât du jour s’ignore, puis le dé menace (ADE II 21 l.347, l.478)', () => {
    const { qualities } = objet('armet');
    const h = combattantDeTest({ id: 'h', camp: 'groupe', items: [porte('armet', { qualities: [...qualities, { id: 'armure-magique' }] }), porte('pierre-de-l-aube')] });
    recomputeLoadout(h, ADE3);
    expect([1, 2, 3].map(() => damageArmour(h, 'tete', ADE3)?.issue)).toEqual(['brisee', 'epargnee', 'menacee']);
    expect([h.items![0].usure, h.items![1].destroyed]).toEqual([undefined, true]);
  });

  it('la Déviation annule le Critique même quand le dé épargne le casque (LDB 63 l.30)', () => {
    const f = bataille([]);
    poserLInventaire(f.e, [porte('armet')]);
    recomputeLoadout(f.e, ADE3);
    poserLesBlessures(f.e, blessuresDeBase(10));
    const res = {
      hit: true, attackerRoll: 22, netSL: 1, location: 'tete', critLocation: 'tete', damage: 4, woundsLost: 1, critical: true, advantageTo: 'attaquant', defenderDefeated: false,
      issue: TOUCHE_DE_TEST,
    } as unknown as AttackResult;
    applyAttackResult(f.banc.getState, f.banc.setState, f.lu(), f.e, EPEE, res, { suite: { passe: PASSE } });
    expect(f.drainer(8).map((x) => x.kind)).toContain('usureDArmure');
    const e = f.s().battle!.combatants.find((c) => c.id === 'e')!;
    expect([e.criticalWounds ?? 0, e.critEntriesSuffered ?? [], e.items![0].usure]).toEqual([0, [], undefined]);
  });

  /** Un coup de 22 à la tête, dévié : `h`, héros qui choisit, ou `e`, que l'automate tient, porte `casque`. */
  const devier = (casque: ItemInstance, cible: 'h' | 'e', de: number, { pb = 40, degats = 12, pa = 3, sort = false } = {}) => {
    const f = bataille(cible === 'h' ? [casque] : []);
    const de_ = (id: string) => f.s().battle!.combatants.find((c) => c.id === id)!;
    const c = de_(cible);
    poserLInventaire(c, [casque]);
    recomputeLoadout(c, ADE3);
    poserLesBlessures(c, blessuresDeBase(pb));
    const res = {
      hit: true, attackerRoll: 22, netSL: 1, location: 'tete', critLocation: 'tete', damage: degats, woundsLost: degats - bonus(c.characteristics.endurance) - pa, critical: true,
      advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
    } as unknown as AttackResult;
    const auteur = de_(cible === 'h' ? 'e' : 'h');
    const spell = garanti(entreeDe('spells', 'carreau', ADE3), 'carreau', 'sort');
    const jet: CastResult = { cast: true, roll: 40, target: 90, sl: drFixe(4), isCritical: true, isFumble: false };
    const touche = {
      casterId: auteur.id, de: auteur.id, targetId: c.id, spell, margeSurLeNi: 0, zoneTalentMod: 0, critWound: true, overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0,
      critLocation: 'tete' as const, mres: evaluateMissile(auteur, c, spell, jet, 'tete', 0, ADE3),
    };
    if (sort) reprendreApresSauvegarde(f.banc.getState, f.banc.setState, { mode: 'projectile', touche }, {});
    else applyAttackResult(f.banc.getState, f.banc.setState, auteur, c, EPEE, res, { suite: { passe: PASSE } });
    const etapes = f.drainer(de).map((x) => x.kind);
    const fin = de_(cible);
    return {
      etapes,
      etat: { pb: fin.wounds.current, usure: fin.items![0].usure, critiques: fin.criticalWounds ?? 0, etats: fin.conditions, mort: !!fin.dead },
    };
  };

  it.each([['h', false], ['e', false], ['h', true], ['e', true]] as const)('dévié au 1-5, l’armet laisse %s dans l’état d’un heaume, sort %s ; au 6-10, rien de plus (LDB 63 l.32)', (cible, sort) => {
    const heaume = devier(porte('heaume'), cible, 3, { sort });
    const armet = devier(porte('armet'), cible, 3, { sort });
    expect(armet.etapes).toContain('usureDArmure');
    expect(armet.etat).toEqual(heaume.etat);
    const epargne = devier(porte('armet'), cible, 8, { sort });
    expect(epargne.etat).toEqual({ ...heaume.etat, pb: heaume.etat.pb + 1, usure: undefined });
  });

  it.each(['h', 'e'] as const)('la Blessure de plus de %s le fait tomber à 0, puis dépasse ses Blessures, comme sous un heaume', (cible) => {
    const { pb } = devier(porte('heaume'), cible, 3).etat;
    const perdues = 40 - pb;
    for (const reste of [perdues, perdues - 1, perdues - 2]) {
      const heaume = devier(porte('heaume'), cible, 3, { pb: reste });
      const armet = devier(porte('armet'), cible, 3, { pb: reste });
      expect(armet.etat, `${reste} PB`).toEqual(heaume.etat);
    }
  });

  describe('« Comment ça a pu rater ? » ne laisse rien du coup, dé de l’armet compris (LDB 17 l.32)', () => {
    const SANS_DEVIATION = catalogueDuBanc({ 'armures-ade3': true, 'combat-deviation-critique': false });
    const TAILLE = { ...EPEE, qualities: [{ id: 'taille' }] } as Weapon;
    /** Le héros `h`, à `pb` Blessures et un Point de Destin, sous `casque` ; `frapper` lui porte un coup de `e` à la tête. */
    const heros = (casque: ItemInstance, pb: number, catalogue = ADE3) => {
      const f = bataille([casque], { catalogue });
      Object.assign(f.lu(), { fate: 1, wounds: blessuresDeBase(pb) });
      const frapper = (arme: Weapon, critical: boolean, coup: ApplicationDuCoup = { suite: { passe: PASSE } }) => applyAttackResult(f.banc.getState, f.banc.setState, f.e, f.lu(), arme, {
        hit: true, attackerRoll: critical ? 22 : 41, netSL: 1, location: 'tete', ...(critical ? { critLocation: 'tete' } : {}), damage: 12,
        woundsLost: 12 - bonus(f.lu().characteristics.endurance) - f.lu().armour.tete, critical, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
      } as unknown as AttackResult, coup);
      const des = () => (f.s().pendingCascade?.participants ?? []).filter((x) => x.kind === 'usureDArmure' && !x.committed);
      const etat = () => ({ pb: f.lu().wounds.current, usure: f.casque()!.usure, critiques: f.lu().criticalWounds ?? 0, etats: f.lu().conditions, destin: f.lu().fate, suspendus: f.s().critiquesSuspendus });
      /** Joue les étapes, chaque Blessure critique létale, « Dévier » d'abord s'il s'offre, jusqu'au Destin, qui évite. */
      const eviter = () => {
        let offertes = 0;
        for (let i = 0; i < 9 && f.s().pendingCascade && !f.s().pendingFateSave; i++)
          avanceEtapeCascade(f.s, (x) => (x.kind === 'usureDArmure' ? 3 : 100), () => (offertes++ ? 'subir' : 'devier'));
        expect(f.s().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: 'h', source: 'hit' });
        const attendus = des().length;
        f.s().fenetreChoisir('destin', 'issue', 'eviter');
        return attendus;
      };
      return { ...f, frapper, des, etat, eviter };
    };

    it.each(['heaume', 'armet'])('l’Avantage des deux armes se défait avec le coup, sous le %s (LDB 10 l.769)', (id) => {
      const f = heros(porte(id), 2);
      f.frapper(EPEE, true, { suite: { passe: PASSE, enchainement: { mode: 'aucun' }, deferAttackerAdvantage: true, secondeFrappe: true } } as ApplicationDuCoup);
      const deE = () => elanDe(porteurParId(f.s(), f.e.id)!);
      f.eviter();
      expect(deE()).toBe(0);
    });

    const intact = (pb: number) => ({ pb, usure: undefined, critiques: 0, etats: [], destin: 0, suspendus: [] });

    it.each<[string, Weapon, number, typeof ADE3]>([
      ['un Critique dévié, le suivant létal', EPEE, 2, ADE3], ['une arme à Taille, Déviation éteinte', TAILLE, 20, SANS_DEVIATION],
    ])('%s : l’armet comme le heaume', (_cas, arme, pb, catalogue) => {
      for (const [id, des] of [['heaume', 0], ['armet', 1]] as const) {
        const f = heros(porte(id), pb, catalogue);
        f.frapper(arme, true);
        expect(f.eviter(), `chemin : dés en attente sous ${id}`).toBe(des);
        f.drainer(3);
        expect([f.etat(), f.s().pendingCascade], id).toEqual([intact(pb), null]);
        expect(elanDe(porteurParId(f.s(), f.e.id)!), `l’Avantage du coup évité, sous ${id}`).toBe(0);
      }
    });

    it('le dé d’un coup précédent se joue, et son usure reste', () => {
      const f = heros(porte('armet'), 40, catalogueDuBanc({ 'armures-ade3': true, 'combat-deviation-critique': false, 'combat-aa-blessures': 'aa' }));
      f.frapper(TAILLE, false);
      expect(f.des()).toHaveLength(1);
      const avant = f.lu().wounds.current;
      f.frapper(TAILLE, true);
      chargerSurLeBanc(f.banc, sauverLeBanc(f.banc)); // la relecture sépare les copies de l'instantané
      expect(f.eviter(), 'chemin : le seul dé du coup létal en attente').toBe(1);
      expect(f.des()).toEqual([]);
      f.drainer(3);
      expect(f.etat()).toEqual({ ...intact(avant), usure: { tete: 1 } });
    });
  });

  it('un coup à arme de Taille ouvre le dé dans la séquence du combat', () => {
    const f = bataille([porte('armet')]);
    const hache = { ...EPEE, qualities: [{ id: 'taille' }] } as Weapon;
    const res = {
      hit: true, attackerRoll: 41, netSL: 1, location: 'tete', damage: 4, woundsLost: 1, critical: false, advantageTo: 'attaquant', defenderDefeated: false,
      issue: TOUCHE_DE_TEST,
    } as unknown as AttackResult;
    applyAttackResult(f.banc.getState, f.banc.setState, f.e, f.lu(), hache, res, { suite: { passe: PASSE } });
    expect(f.casque()!.usure).toBeUndefined();
    expect(f.drainer(2).map((e) => e.kind)).toContain('usureDArmure');
    expect(f.casque()!.usure).toEqual({ tete: 1 });
  });
});

describe('le mécanisme bloqué (ADE3 27 l.28)', () => {
  const bloque = (plus: Partial<ItemInstance> = {}) => porte('armet', { mecanismeBloque: true, ...plus });
  const raison = { motif: 'mecanismeBloque', objet: dataLabel(objet('armet').label) };

  it.each<[string, (f: ReturnType<typeof place>) => void]>([
    ['ôter', (f) => f.s().equiperLObjet('armet', false)],
    ['échanger', (f) => f.s().equiperLObjet('salade', true)],
    ['ranger', (f) => f.s().rangerLObjet('armet', 'sac-a-dos')],
    ['poser au sol', (f) => f.s().poserLObjet('armet')],
    ['céder', (f) => f.s().transmettreLObjet('armet', 'b')],
    ['bouger la visière', (f) => f.s().basculerLaVisiere('armet')],
  ])('refuse de l’%s', (_porte, geste) => {
    const f = place([bloque(), objet('salade'), objet('sac-a-dos')]);
    geste(f);
    expect([f.refus(), f.casque()?.equipped, f.casque()?.visiereOuverte]).toEqual([raison, true, undefined]);
  });

  it('refuse sa vente', () => {
    const f = place([bloque()]);
    f.s().ouvrirLeMarchand('armurier');
    f.s().fenetreChoisir('marchand', 'ajouterALaVente', 'armet');
    f.s().fenetreChoisir('marchand', 'vendre', true);
    expect(f.casque()?.equipped).toBe(true);
  });

  it('la fiche le dit, et refuse d’avance les mêmes gestes', () => {
    const f = place([bloque(), objet('sac-a-dos')]);
    const g = f.gestes();
    expect([g.porter!.refus, g.ranger!.refus, g.donner!.refus, g.poser.refus, g.visiere!.refus]).toEqual(Array(5).fill(raison));
    expect([g.mecanisme!.reparer.refus, g.mecanisme!.forcer.refus]).toEqual([null, null]);
    expect(JSON.stringify(zonesDeLaFiche(f.s(), { porteur: 'h', objet: 'armet' }))).toContain(t('ecran.objet.mecanisme'));
  });

  it('le report des armures le laisse sur la tête', () => {
    const items = [bloque(), porte('salade', { pa: 5 })];
    expect(armuresSousLesRegles(items, ADE3).map((i) => i.equipped)).toEqual([true, false]);
  });

  it('réparé en une heure par un Test Difficile de Métier (Forgeron) réussi, pas par un échec', () => {
    for (const [de, reste] of [[1, undefined], [95, true]] as const) {
      const f = place([bloque()]);
      const avant = f.s().gameTime;
      f.s().reparerLeMecanisme('armet');
      expect(f.s().pendingCascade!.participants[0]).toMatchObject({ kind: 'deblocageDuMecanisme', actorId: 'b' });
      f.s().jetImposerLeResultat('test' as never, de as never);
      f.drainer(de);
      expect([f.casque()!.mecanismeBloque, f.casque()!.usure, f.s().gameTime - avant]).toEqual([reste, undefined, 60]);
    }
  });

  it('se refuse sans le Métier, sans les outils, et sans mécanisme bloqué', () => {
    const f = place([bloque()], { metier: false });
    f.s().reparerLeMecanisme('armet');
    expect(f.refus()).toMatchObject({ motif: 'nonTentable' });
    const sansOutils = place([bloque()]);
    sansOutils.banc.setState((s) => ({ party: [s.party[0], { ...s.party[1], items: [] }] }));
    sansOutils.s().reparerLeMecanisme('armet');
    expect(sansOutils.refus()).toEqual({ motif: 'accesReserve', texte: entreeDe('trappings', 'armet', ADE3)!.avantagesDuModele!.usure!.deblocage.refus!.texte });
    const libre = place([porte('armet')]);
    libre.s().forcerLeMecanisme('armet');
    expect([libre.refus(), libre.gestes().mecanisme]).toEqual([{ ...raison, motif: 'mecanismeLibre' }, null]);
  });

  it('forcé, il se brise à la tête et libère son porteur', () => {
    const f = place([bloque()]);
    f.s().forcerLeMecanisme('armet');
    expect([f.casque()!.usure, f.lu().armour.tete, f.casque()!.mecanismeBloque]).toEqual([{ tete: 4 }, 0, undefined]);
    f.s().equiperLObjet('armet', false);
    expect(f.casque()!.equipped).toBe(false);
  });

  it('l’artisan qui remet la pièce en état le débloque, le héros qui lui rend ses PA non', () => {
    const artisan = bloque({ usure: { tete: 1 } });
    remettreEnEtat(artisan, ADE3);
    const heros = bloque({ usure: { tete: 1 } });
    remettreEnEtat(heros, ADE3, 1);
    expect([artisan.mecanismeBloque, heros.mecanismeBloque, heros.usure]).toEqual([undefined, true, undefined]);
  });

  it('pris sur un vaincu, il ne se porte pas avant sa réparation', () => {
    const f = place([]);
    const e = combattantDeTest({ id: 'e', camp: 'ennemis', items: [bloque()], dead: true });
    const [ligne] = butinDesVaincus([e], idsDeTest, ADE3);
    livrerLeButin(f.banc.getState, f.banc.setState, [ligne], { [ligne.uid]: 'h' });
    const lu = () => garanti(f.s().party[0].items!.find((i) => i.trappingId === 'armet'), 'armet', 'butin');
    const { uid } = lu();
    const gestes = () => gestesDeLObjet(f.s(), 'h', uid)!;
    expect([lu().equipped, gestes().porter!.refus, gestes().visiere!.refus, gestes().donner!.refus, gestes().poser.refus]).toEqual([false, raison, raison, null, null]);
    expect([gestes().mecanisme!.reparer.refus, gestes().mecanisme!.forcer.refus]).toEqual([null, null]);
    f.s().equiperLObjet(uid, true);
    expect([f.refus(), lu().equipped]).toEqual([raison, false]);
    f.s().basculerLaVisiere(uid);
    expect(lu().visiereOuverte).toBeUndefined();
    f.s().reparerLeMecanisme(uid);
    f.s().jetImposerLeResultat('test' as never, 1 as never);
    f.drainer(1);
    f.s().equiperLObjet(uid, true);
    f.drainer(1);
    expect([lu().mecanismeBloque, lu().equipped]).toEqual([undefined, true]);
  });

  it('règle éteinte, il se porte ; rallumée, il retient son porteur et se répare', () => {
    const f = place([bloque({ equipped: false })], { catalogue: ETEINTE });
    f.s().equiperLObjet('armet', true);
    expect([f.casque()!.equipped, f.gestes().mecanisme]).toEqual([true, null]);
    f.banc.setState({ catalogue: ADE3 });
    f.s().equiperLObjet('armet', false);
    expect([f.refus(), f.casque()!.equipped, f.gestes().mecanisme!.reparer.refus]).toEqual([raison, true, null]);
  });

  it('règle éteinte, visière ouverte ; rallumée, il retient encore son porteur, et se répare ou se force', () => {
    const f = place([bloque()], { catalogue: ETEINTE });
    f.s().basculerLaVisiere('armet');
    f.banc.setState({ catalogue: ADE3 });
    expect([f.casque()!.visiereOuverte, refusDOter(f.casque()!, ADE3)]).toEqual([true, raison]);
    f.s().equiperLObjet('armet', false);
    expect([f.refus(), f.casque()!.equipped]).toEqual([raison, true]);
    expect([f.gestes().visiere!.refus, f.gestes().mecanisme!.reparer.refus, f.gestes().mecanisme!.forcer.refus]).toEqual([raison, null, null]);
    f.s().reparerLeMecanisme('armet');
    f.s().jetImposerLeResultat('test' as never, 1 as never);
    f.drainer(1);
    expect(f.casque()!.mecanismeBloque).toBeUndefined();
  });

  it('survit à la sauvegarde', () => {
    const f = place([bloque()]);
    chargerSurLeBanc(f.banc, sauverLeBanc(f.banc));
    expect(f.casque()!.mecanismeBloque).toBe(true);
  });
});
