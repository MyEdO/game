/**
 * Les objets que le moteur emploie à son tour, par les gestes du joueur : le consommable qui sert (LDB 13 l.106), le parchemin
 * (ADE II 21 l.416-422), l'anneau de sort (ADE II 21 l.463) et la baguette des vents (ADE II 21 l.449). MyEdO/game#7545
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { Combatant, ItemInstance } from '../engine/types';
import { SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { combatAdvanceBlocked } from './combatGate';
import { buildAiInput } from './combat/vueIA';
import { gesteVoulu } from './gestesDeLIA';
import { chooseEnemyAction, decisionNotee } from './monde/ai';
import { tientLeTour } from './monde/combatants';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { incantationEnCours } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';

const LIVRE = { book: 'livre-de-base', page: 1 } as const;
const objet = (id: string, champs: object) => ({
  id, type: 'trappings', accord: 'masculin', availability: null, price: null, label: `Objet ${id}`, categorie: 'trapping', subType: null,
  qualities: [], source: LIVRE, ...champs,
}) as never;
const POTION = 'potion-de-test';
const POISON = 'poison-de-test';
const LIT = 'talent-de-lecture-de-test';
const PARCHEMIN = 'parchemin-de-test';
const ANNEAU = 'anneau-a-sort-de-test';
const BAGUETTE = 'baguette-de-test';
const FOUDRE = 'foudre-de-test';
const ETINCELLE = 'etincelle-de-test';
const NUEE = 'nuee-de-test';
const DROGUE = 'drogue-de-test';
const PARCHEMIN_NOIR = 'parchemin-noir-de-test';
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
const brule = (amount: number) => ops({ op: 'wounds', amount, ignoreTB: true, ignoreAP: true });
const CAT = catalogueAvec({
  'talents.json': [{ id: LIT, type: 'talents', label: 'Lecture de test', max: 1, desc: 'Talent de test.', source: LIVRE }] as never,
  'spells.json': [
    { ...SORT_COMMUN, id: FOUDRE, label: 'Foudre de test', cn: 0, effects: brule(8) } as never,
    { ...SORT_COMMUN, id: ETINCELLE, label: 'Étincelle de test', cn: 0, effects: brule(1) } as never,
    { ...SORT_COMMUN, id: NUEE, label: 'Nuée de test', cn: 0, effects: brule(12), target: { kind: 'area', span: 'diameter', metres: 2 } } as never,
  ],
  'trappings.json': [
    objet(POTION, { dose: 'rencontre', consumable: ops({ op: 'heal', amount: 4 }) }),
    objet(POISON, { consumable: ops({ op: 'heal', amount: 1 }, { op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true }) }),
    objet(DROGUE, { consumable: ops({ op: 'heal', amount: 4 }, { op: 'delayed', afterHours: 3, ops: [{ op: 'wounds', amount: 9, ignoreTB: true, ignoreAP: true }] }) }),
    objet(PARCHEMIN_NOIR, {
      specsSource: 'sorts',
      lecture: { talent: { id: LIT }, langue: 'magick', difficulty: 'intermediaire', difficulteDesAutresLangues: 'difficile', effects: ops({ op: 'corruptionExposure', niveau: 'moderee', nature: 'physique' }) },
    }),
    objet(PARCHEMIN, { specsSource: 'sorts', lecture: { talent: { id: LIT }, langue: 'magick', difficulty: 'intermediaire', difficulteDesAutresLangues: 'difficile' } }),
    objet(ANNEAU, { subType: { id: 'vetements-et-accessoires' }, specsSource: 'sorts', lecture: { sansTest: true }, recharge: { heures: 24 } }),
    objet(BAGUETTE, {
      categorie: 'melee', subType: { id: 'base' }, enc: 0, damage: { plusBF: true, flat: 1 }, enMainPrincipale: true, recharge: { heures: 24 },
      consumable: ops({ op: 'effetDurable', effet: 'vents-defavorables-ignores', durationRounds: { dice: { n: 1, sides: 10 } } }),
    }),
  ],
}, { regles: SANS_DEROUTE });

let banc: Banc;
beforeEach(() => ouvrir());
const ouvrir = () => { banc = ouvrirLeBanc({ catalogue: CAT }); banc.getState().ensemencerLeTirage(21); };
const g = () => banc.getState();
const porter = (id: string, spec?: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, uid: id, equipped: true, ...(spec ? { spec } : {}) });
const MAGICK = { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 } as const;

/** Le duel, l'ennemi à `cases` du héros, préparé par `preparer`. */
function duel(preparer: (e: Combatant) => void, { cases = 3 } = {}): { H: Combatant; E: Combatant } {
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  E.pos = { x: H.pos!.x + cases, y: H.pos!.y };
  E.traits = []; E.talents = []; E.skills = []; poserLInventaire(E, []);
  preparer(E);
  banc.setState({ battle: { ...g().battle! } });
  return { H, E };
}

/** Joue le tour de `E` par le pilote, fenêtres comprises ; rend ses usages d'objet, l'objet de son incantation, et s'il
 *  s'est déplacé. */
function tour({ H, E }: { H: Combatant; E: Combatant }) {
  const usages: string[] = [];
  const supports: (string | undefined)[] = [];
  const { utiliserLObjet } = g();
  const depart = { ...E.pos! };
  banc.setState({ utiliserLObjet: (uid, usage) => { usages.push(uid); utiliserLObjet(uid, usage); } });
  const fin = banc.subscribe((s, avant) => {
    if (incantationEnCours(s)?.casterId === E.id && !incantationEnCours(avant)) supports.push(incantationEnCours(s)!.support?.uid);
  });
  try {
    jouerLeTourDeLIA(banc, H.id, E.id);
    // Le dé d'un usage (`operationsDe`) se joue, puis le tour reprend.
    if (usages.length && g().pendingCascade) {
      draineCascade(g);
      banc.jusquA((s) => combatAdvanceBlocked(s) || !tientLeTour(s.battle, E.id));
    }
    if (incantationEnCours(g())) {
      if (!incantationEnCours(g())!.result) jeterLIncantation(g());
      g().jetValider('cascade');
    }
    draineCascade(g);
  } finally { fin(); banc.setState({ utiliserLObjet }); }
  const { x, y } = reluDans(g, E).pos!;
  return { usages, supports, bouge: x !== depart.x || y !== depart.y };
}
const objetDe = (E: Combatant, uid: string) => reluDans(g, E).items?.find((i) => i.uid === uid);

describe('le consommable qui sert', () => {
  /** Le buveur, l'épée en main : son paquetage relu après la gorgée la lui garde. */
  const buveur = (id: string, manque: number) => duel((e) => {
    poserLInventaire(e, [porter(id), porter('epee')]);
    e.loadouts = [{ id: 'main', main: 'epee' }];
    e.activeLoadoutId = 'main';
    recomputeLoadout(e, CAT);
    poserLesBlessures(e, { ...e.wounds, current: e.wounds.max - manque });
  }, { cases: 1 });

  it('blessé, il boit la potion qui soigne et garde son Action', () => {
    const d = buveur(POTION, 5);
    const avant = d.E.wounds.current;
    const frappes: string[] = [];
    const fin = banc.subscribe((s, precedent) => { const d = defenseEnCours(s); if (d && !defenseEnCours(precedent)) frappes.push(d.attackerId); });
    expect(tour(d).usages).toEqual([POTION]);
    fin();
    expect([reluDans(g, d.E).wounds.current - avant, objetDe(d.E, POTION)]).toEqual([4, undefined]);
    expect(frappes, 'il frappe encore').toEqual([d.E.id]);
  });
  it('indemne, il s’abstient', () => {
    const d = buveur(POTION, 0);
    expect([tour(d).usages, !!objetDe(d.E, POTION)]).toEqual([[], true]);
  });
  it('égratigné, il garde la potion dont il perdrait le plus gros', () => {
    expect([tour(buveur(POTION, 1)).usages, tour(buveur(POTION, 3)).usages]).toEqual([[], [POTION]]);
  });
  it('le contrecoup d’après le combat ne retient que le camp du groupe, qui le vivra', () => {
    expect(tour(buveur(DROGUE, 5)).usages).toEqual([DROGUE]);
    const { E } = buveur(DROGUE, 5);
    E.camp = 'groupe';
    const avale = () => {
      const input = buildAiInput(E, g);
      return gesteVoulu({ get: g, moi: E, input, decision: decisionNotee(input) })?.actionId === 'usage-objet';
    };
    const voulu = avale();
    E.camp = 'ennemis';
    expect([voulu, avale()]).toEqual([false, true]);
  });
  it('il ne reprend pas la dose que la rencontre lui refuse (LDB 72 l.24)', () => {
    const d = buveur(POTION, 9);
    poserLInventaire(d.E, [...d.E.items!, { ...porter(POTION), uid: 'seconde' }]);
    expect(tour(d).usages).toEqual([POTION]);
    expect(objetDe(d.E, 'seconde')).toBeDefined();
  });
  it('il ne boit pas ce qui lui coûte plus qu’il ne rend', () => {
    expect(tour(buveur(POISON, 5)).usages).toEqual([]);
  });
});

describe('le Sort lu sur un objet', () => {
  const lecteur = ({ lit = true, magick = true, uid = PARCHEMIN, sort = FOUDRE } = {}) => duel((e) => {
    poserLInventaire(e, [porter(uid, sort)]);
    if (lit) e.talents = [{ talentId: LIT, times: 1 }];
    if (magick) e.skills = [{ ...MAGICK }];
    e.characteristics.intelligence = 39;
  });

  it('il lit le parchemin offensif sur un adversaire à portée, et le parchemin se détruit (ADE II 21 l.420)', () => {
    const d = lecteur();
    const avant = d.H.wounds.current;
    expect(tour(d).supports).toEqual([PARCHEMIN]);
    expect([objetDe(d.E, PARCHEMIN), reluDans(g, d.H).wounds.current < avant]).toEqual([undefined, true]);
  });
  it('il lit de même un Sort de Zone', () => {
    const d = lecteur({ sort: NUEE });
    const avant = d.H.wounds.current;
    expect(tour(d).supports).toEqual([PARCHEMIN]);
    expect([objetDe(d.E, PARCHEMIN), reluDans(g, d.H).wounds.current < avant]).toEqual([undefined, true]);
  });
  it.each([['le Talent', { lit: false }], ['la Langue', { magick: false }]])('sans %s qu’il exige, il s’abstient (ADE II 21 l.418)', (_, manque) => {
    const d = lecteur(manque);
    expect(tour(d), 'il approche au lieu de lire').toEqual({ usages: [], supports: [], bouge: true });
    expect(objetDe(d.E, PARCHEMIN)).toBeDefined();
  });
  it('à qui reçoit la Corruption, celle que coûte la lecture se compte (ADE II 21 l.416)', () => {
    const lit = (uid: string, sort: string, followsCharacterRules: boolean) => {
      const d = lecteur({ uid, sort });
      Object.assign(d.E, { followsCharacterRules });
      return tour(d).supports;
    };
    expect(lit(PARCHEMIN_NOIR, ETINCELLE, true), 'une étincelle ne la vaut pas').toEqual([]);
    expect([lit(PARCHEMIN_NOIR, ETINCELLE, false), lit(PARCHEMIN, ETINCELLE, true), lit(PARCHEMIN_NOIR, FOUDRE, true)]).toEqual([[PARCHEMIN_NOIR], [PARCHEMIN], [PARCHEMIN_NOIR]]);
  });
  it('il lance l’anneau une fois, puis plus pendant sa recharge (ADE II 21 l.463)', () => {
    const d = lecteur({ lit: false, magick: false, uid: ANNEAU });
    expect(tour(d).supports).toEqual([ANNEAU]);
    expect(objetDe(d.E, ANNEAU)?.usagesDePouvoir).toBeDefined();
    poserLesBlessures(d.H, { ...d.H.wounds, current: d.H.wounds.max });
    expect(tour(d), 'il approche au lieu de le relancer').toEqual({ usages: [], supports: [], bouge: true });
  });
  it('un tireur garde son arme face à un parchemin moins fort', () => {
    const d = lecteur({ sort: ETINCELLE });
    d.E.weapons = [{ uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 50, qualities: [] }];
    expect(chooseEnemyAction(buildAiInput(d.E, g))).toMatchObject({ kind: 'tir', targetId: d.H.id });
  });
  it('même graine, même suite', () => {
    const jouer = () => { ouvrir(); const d = lecteur(); tour(d); return JSON.stringify(g().battle!.log.map((l) => l.entree)).split(d.H.id).join('H'); };
    const premiere = jouer();
    expect(jouer()).toBe(premiere);
  });
});

describe('la baguette sous les Vents (ADE II 21 l.449)', () => {
  const lanceur = (mod: number) => {
    const d = duel((e) => {
      poserLInventaire(e, [porter(BAGUETTE)]);
      e.loadouts = [{ id: 'set', main: BAGUETTE }] as Combatant['loadouts'];
      recomputeLoadout(e, CAT);
      e.talents = [{ talentId: 'magie-des-arcanes', times: 1 }];
      e.spells = [FOUDRE];
      e.skills = [{ ...MAGICK, advances: 20 }];
    });
    banc.setState({ battle: { ...g().battle!, windsOfMagic: { roll: 1, mod, connusDe: ['groupe', 'ennemis'] } } });
    return d;
  };
  it('défavorables, il en use, puis lance son Sort', () => {
    const { usages, supports } = tour(lanceur(-30));
    expect([usages, supports]).toEqual([[BAGUETTE], [undefined]]);
  });
  it('défavorables sans que son camp les connaisse, il s’abstient', () => {
    const d = lanceur(-30);
    banc.setState({ battle: { ...g().battle!, windsOfMagic: { roll: 1, mod: -30, connusDe: ['groupe'] } } });
    expect(tour(d).usages).toEqual([]);
  });
  it('favorables, il s’abstient et lance son Sort', () => {
    const { usages, supports } = tour(lanceur(10));
    expect([usages, supports]).toEqual([[], [undefined]]);
  });
});
