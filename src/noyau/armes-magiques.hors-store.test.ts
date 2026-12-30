/** Les armes magiques : ce que la donnée d'une Qualité donne à l'arme, à qui la tient et à qui la porte.
 *  ADE II 21 l.206-249 ; MyEdO/game#739 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { bypassedAP } from '../engine/armourBypass';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import { effectiveChar } from '../engine/characteristics';
import { initiativeEnCombat } from '../engine/modificateursDAttaque';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { combatTestPenalty } from '../engine/porteeDUnTest';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { gardeParFM } from '../engine/ops/contexte';
import { fearSourceFor, isFrenzied, psychImmuneToFrom, sourceCombattant } from '../engine/psychology';
import { hasQuality, qualityDamageStep } from '../engine/qualities/dispatch';
import type { Combatant, ItemInstance } from '../engine/types';
import { woundsFromHit } from '../engine/woundsCalc';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { etatDeTourNeuf } from './combat/tour';
import { initiativeDue } from './combatSetup';
import { wastesAction } from './endTurnGuard';
import { fireTriggers } from './declenchement';
import { emptyScene } from './monde/sceneNeuve';

const qualite = (id: string, champs: object) => ({ ...qualiteDeFixture(id, {}), subType: 'arme', ...champs });
const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
const PEUR = 'effrayant-fx';
const auCoeur = (coeur: '4e' | '5e') => catalogueAvec({
  'qualities.json': [
    qualite('prompte-fx', {}),
    qualite('vive-fx', { selonLObjet: [
      { type: 'melee', confere: [{ id: 'prompte-fx' }], passive: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: 20 }] },
      { type: 'distance', passive: [{ op: 'weaponRollMod', phase: 'caracteristiqueDInitiative', flatMod: 10 }] },
    ] }),
    qualite('hardie-fx', { agit: 'fourreau', passive: [{ op: 'immunitePsy', psychTypes: ['peur'] }] }),
    qualite('hardie-en-main-fx', { passive: [{ op: 'immunitePsy', psychTypes: ['peur'] }] }),
    qualite('vigoureuse-fx', { passive: [{ op: 'ignoreStatePenalties', etats: ['extenue'], enCombat: true }] }),
    qualite('feroce-fx', { passive: [{ op: 'attackWardFM', difficulty: 'complexe', trait: { id: 'bestial' } }] }),
    qualite('bannissante-fx', { passive: [{ op: 'avantageCompte', amount: 3 }] }),
    qualite('terrible-fx', { passive: [{ op: 'grantTalent', talent: { id: PEUR } }] }),
    qualite('magique-fx', { capabilities: { objetMagique: true } }),
    qualite('rageuse-fx', { effects: ['onCombatStart', 'onDegaine'].map((trigger) => ({ trigger, on: 'soi', flow: ops({ op: 'beginPsych', psychType: { id: 'frenesie' } }) })) }),
    qualite('salee-fx', { agit: 'fourreau', passive: [{ op: 'actionSupplementaire', round: 1 }] }),
    qualite('lourde-fx', {}),
    qualite('changeante-fx', { effects: [{ trigger: 'onRoundStart', on: 'soi', flow: ops({ op: 'augmentWeapon', auChoix: ['prompte-fx', 'lourde-fx'], durationRounds: 1 }) }] }),
    qualite('fleau-fx', { specsSource: 'groupesDAppartenance', passive: [{ op: 'multiplieLesBlessures', facteur: 2, envers: { id: '$arg' } }] }),
    qualite('plus-un-fx', { passive: [{ op: 'weaponDamageMod', flat: 1 }] }),
  ] as never,
  'talents.json': [{ id: PEUR, type: 'talents', label: PEUR, max: null, test: null, specs: [], desc: 'Talent de fixture.', source: { book: 'livre-de-base', page: 1 }, combat: { causesFear: true } }] as never,
}, { regles: {}, coeur }); // ids de fixture hors de l'index des ids (`catalogueAvec`)
const CAT_4E = auCoeur('4e');
const CAT_5E = auCoeur('5e');
const COEURS: [string, Catalogue][] = [['4e', CAT_4E], ['5e', CAT_5E]];

const arme = (uid: string, kind: 'melee' | 'distance', ...ids: string[]): ItemInstance =>
  ({ uid, label: uid, kind, qualities: ids.map((id) => ({ id })), enc: 1, damage: { plusBF: true, flat: 0 }, hands: kind === 'melee' ? 1 : 2, subType: kind === 'melee' ? 'base' : 'arc' }) as ItemInstance;

/** Un héros qui tient `tenue`, porte `fourreau` dans un autre set et garde `sac` hors de ses sets. */
function porteur(cat: Catalogue, tenue: ItemInstance | undefined, { fourreau, sac, ...over }: { fourreau?: ItemInstance; sac?: ItemInstance } & Partial<Combatant> = {}): Combatant {
  const c = combattantDeTest({ id: 'h', camp: 'groupe', items: [tenue, fourreau, sac].filter((i) => i !== undefined),
    loadouts: [{ id: 'main', main: tenue?.uid }, { id: 'autre', main: fourreau?.uid }] as Combatant['loadouts'], activeLoadoutId: 'main', ...over });
  recomputeLoadout(c, cat);
  return c;
}
const ennemi = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({ id: 'e', camp: 'ennemis', ...over });

describe.each(COEURS)('ce que la Qualité donne selon le type de l’arme (ADE II 21 l.222, l.231), cœur %s', (_nom, cat) => {
  it('au corps à corps : la Qualité conférée et la Caractéristique ; à distance : ni l’une ni l’autre', () => {
    const base = effectiveChar(porteur(cat, arme('epee', 'melee')), 'capacite-de-combat', cat);
    const [lame, arc] = [porteur(cat, arme('epee', 'melee', 'vive-fx')), porteur(cat, arme('arc', 'distance', 'vive-fx'))];
    expect([lame, arc].map((c) => [hasQuality(c.weapons[0], 'prompte-fx' as never, cat), effectiveChar(c, 'capacite-de-combat', cat) - base])).toEqual([[true, 20], [false, 0]]);
  });
  it('à distance : +10 à la Caractéristique d’Initiative en combat, rien hors du combat', () => {
    const [nu, arc] = [porteur(cat, arme('arc', 'distance')), porteur(cat, arme('arc', 'distance', 'vive-fx'))];
    expect(initiativeEnCombat(arc, [], cat) - initiativeEnCombat(nu, [], cat)).toBe(10);
    expect(effectiveChar(arc, 'initiative', cat)).toBe(effectiveChar(nu, 'initiative', cat));
  });
});

it('l’Initiative de combat au cœur 4e compte l’ajout de l’arme (LDB 13 l.29)', () => {
  const valeur = (...ids: string[]) => {
    const due = initiativeDue(porteur(CAT_4E, arme('arc', 'distance', ...ids)), [], CAT_4E);
    return due.par === 'valeur' ? due.valeur : NaN;
  };
  expect(valeur('vive-fx') - valeur()).toBe(10);
});

describe.each(COEURS)('utilisateur et porteur (ADE II 21 l.210), cœur %s', (_nom, cat) => {
  const immunise = (c: Combatant) => psychImmuneToFrom(c, sourceCombattant(ennemi()), 'peur', cat);
  it('une Qualité `agit: fourreau` immunise l’arme tenue ou rangée dans un set, jamais au fond du sac', () => {
    const hardie = () => arme('hardie', 'melee', 'hardie-fx');
    const epee = () => arme('epee', 'melee');
    expect([porteur(cat, hardie()), porteur(cat, epee(), { fourreau: hardie() }), porteur(cat, epee(), { sac: hardie() })].map(immunise)).toEqual([true, true, false]);
  });
  it('sans `agit: fourreau`, seule l’arme tenue compte', () => {
    const hardie = () => arme('hardie', 'melee', 'hardie-en-main-fx');
    expect([porteur(cat, hardie()), porteur(cat, arme('epee', 'melee'), { fourreau: hardie() })].map(immunise)).toEqual([true, false]);
  });
  it('la Peur que donne l’arme se lit tant qu’elle est tenue (ADE II 21 l.221)', () => {
    const peur = (c: Combatant) => fearSourceFor(ennemi(), sourceCombattant(c), undefined, cat);
    expect([porteur(cat, arme('terrible', 'melee', 'terrible-fx')), porteur(cat, arme('epee', 'melee'), { fourreau: arme('terrible', 'melee', 'terrible-fx') })].map(peur))
      .toEqual([{ kind: 'peur', indice: 1 }, null]);
  });
  it('les États nommés se taisent pendant un combat, et pèsent hors de lui (ADE II 21 l.224)', () => {
    const extenue = (over: Partial<Combatant>) => porteur(cat, arme('v', 'melee', 'vigoureuse-fx'), { conditions: [{ id: 'extenue', value: 2 }] as Combatant['conditions'], ...over });
    const penalite = (c: Combatant) => combatTestPenalty(c, {}, cat);
    const nu = porteur(cat, arme('epee', 'melee'), { conditions: [{ id: 'extenue', value: 2 }] as Combatant['conditions'], initiative: 30 });
    expect(penalite(extenue({ initiative: 30 }))).toBe(0);
    expect(penalite(extenue({}))).toBe(penalite(nu));
  });
});

it('la garde par Force Mentale ne vaut que contre le Trait qu’elle nomme ; la plus dure l’emporte (ADE II 21 l.238)', () => {
  const feroce = porteur(CAT_4E, arme('f', 'melee', 'feroce-fx'));
  const [bete, homme] = [ennemi({ traits: [{ id: 'bestial' }] as Combatant['traits'] }), ennemi()];
  expect([bete, homme].map((a) => gardeParFM(a, feroce, CAT_4E)?.difficulty)).toEqual(['complexe', undefined]);
  feroce.activeEffects = [{ label: 'Garde', bonus: 0, duration: { scale: 'rounds', left: 3 }, passive: [{ op: 'attackWardFM', difficulty: 'accessible' }] }];
  expect([bete, homme].map((a) => gardeParFM(a, feroce, CAT_4E)?.difficulty)).toEqual(['complexe', 'accessible']);
});

describe('Avantage compté en plus face à une créature Instable (ADE II 21 l.239)', () => {
  let banc: Banc;
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT_4E }); });
  const pertes = (...ids: string[]) => {
    const z = ennemi({ id: 'z', traits: [{ id: 'instable' }] as Combatant['traits'], engagedWith: ['h'] });
    const h = porteur(CAT_4E, arme('b', 'melee', ...ids), { engagedWith: ['z'] });
    banc.setState({ battle: { combatants: [z, h], order: ['z', 'h'], baseOrder: ['z', 'h'], turn: 0, round: 1, acted: false, log: [], zones: [] } as never, scene: emptyScene('s', 5, 5) });
    const vif = banc.getState().battle!.combatants[0];
    const avant = vif.wounds.current;
    fireTriggers(banc.getState, vif, 'onRoundEnd', {});
    return avant - vif.wounds.current;
  };
  it('à Avantage égal, l’arme fait perdre 3 Blessures ; une arme ordinaire, aucune', () => {
    expect([pertes('bannissante-fx'), pertes()]).toEqual([3, 0]);
  });
});

it('contre l’arme qui ignore les armures non magiques, la pièce magique protège (ADE II 21 l.219)', () => {
  const vetu = (...ids: string[]) => combattantDeTest({ items: [{ uid: 'plastron', label: 'plastron', kind: 'armor', subType: 'plaque', pa: 2, locs: ['corps'], enc: 1, equipped: true, qualities: ids.map((id) => ({ id })) }] as ItemInstance[] });
  expect([vetu(), vetu('magique-fx')].map((c) => bypassedAP(c, 'corps', 'nonMagic', 2, CAT_4E))).toEqual([2, 0]);
});

it('les Dégâts fixes d’une Qualité s’ajoutent au coup (ADE II 21 l.282)', () => {
  expect(qualityDamageStep({ qualities: [{ id: 'plus-un-fx' }] }, { effDR: 2, units: 7 }, [], CAT_4E)).toEqual({ dmgDR: 2, bonus: 1 });
});

it('les Blessures d’une arme de fléau doublent contre la créature nommée, elle seule (ADE II 21 l.243)', () => {
  const lame = { ...porteur(CAT_4E, arme('f', 'melee')).weapons[0], qualities: [{ id: 'fleau-fx', arg: 'fimir' }] } as Combatant['weapons'][number];
  const pertes = (degats: number, ...groups: string[]) => woundsFromHit(lame, ennemi({ groups }), 'corps', degats, 0, 1, undefined, CAT_4E);
  const nue = pertes(12);
  expect([pertes(12, 'fimir'), pertes(12, 'nain'), pertes(0, 'fimir')]).toEqual([nue * 2, nue, 2]);
});

describe.each(COEURS)('ce que l’arme change au tour, cœur %s', (_nom, cat) => {
  let banc: Banc;
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });
  const vif = () => banc.getState().battle!.combatants[0];
  /** `h`, à son tour du Round `round`, face à `e`. */
  const auTour = (h: Combatant, round = 1) => banc.setState({ scene: emptyScene('s', 9, 9), battle: {
    combatants: [{ ...h, pos: { x: 1, y: 1 } }, ennemi({ pos: { x: 6, y: 6 } })], order: ['h', 'e'], baseOrder: ['h', 'e'], turn: 0, round, log: [], zones: [], ...etatDeTourNeuf(),
  } as never });
  const degaines = () => banc.getState().battle!.log.filter(({ entree }) => entree.sorte === 'geste' && entree.geste.verbe === 'degainer').length;

  it('l’arme qui sort du fourreau déclenche ce qu’elle porte ; celle que l’autre set tient aussi, non (ADE II 21 l.223)', () => {
    const rage = () => arme('rage', 'melee', 'rageuse-fx');
    auTour(porteur(cat, arme('epee', 'melee'), { fourreau: rage() }));
    banc.getState().prendreLaPanoplie('h', 'autre');
    expect([isFrenzied(vif()), degaines()]).toEqual([true, 1]);
    const tenue = porteur(cat, rage());
    tenue.loadouts = [{ id: 'main', main: 'rage' }, { id: 'autre', main: 'rage' }] as Combatant['loadouts'];
    auTour(tenue);
    banc.getState().prendreLaPanoplie('h', 'autre');
    expect(isFrenzied(vif())).toBe(false);
  });

  it('l’Action de plus : une au Round nommé, l’Action prise, l’arme tenue ou au fourreau (ADE II 21 l.236)', () => {
    const offerte = (h: Combatant, round = 1, acted = true) => {
      auTour(h, round);
      banc.setState({ battle: { ...banc.getState().battle!, acted } });
      banc.getState().prendreLActionDePlus();
      const premiere = banc.getState().battle!.acted === false && acted;
      banc.setState({ battle: { ...banc.getState().battle!, acted: true } });
      banc.getState().prendreLActionDePlus();
      return [premiere, !banc.getState().battle!.acted];
    };
    const salee = () => arme('salee', 'melee', 'salee-fx');
    expect(offerte(porteur(cat, salee()))).toEqual([true, false]);
    expect(offerte(porteur(cat, arme('epee', 'melee'), { fourreau: salee() }))).toEqual([true, false]);
    expect(offerte(porteur(cat, salee()), 2)).toEqual([false, false]);
    expect(offerte(porteur(cat, arme('epee', 'melee')))).toEqual([false, false]);
  });

  it('finir le tour avec l’Action de plus à prendre demande un second geste', () => {
    auTour(porteur(cat, arme('salee', 'melee', 'salee-fx')));
    const battle = { ...banc.getState().battle!, acted: true };
    expect([battle, { ...battle, actionsDePlus: 1 }].map((b) => wastesAction(vif(), b, null, cat))).toEqual([true, false]);
  });

  it('au début du Round, le joueur choisit un Atout que l’arme n’a pas, pour ce Round (ADE II 21 l.247)', () => {
    auTour(porteur(cat, arme('m', 'melee', 'changeante-fx', 'lourde-fx')));
    const options = () => banc.getState().pendingCascade?.participants.find((e) => e.kind === 'choixDOp')?.options?.map((o) => o.key);
    const declencher = () => fireTriggers(banc.getState, vif(), 'onRoundStart', { set: banc.setState });
    declencher();
    expect(options()).toEqual(['prompte-fx']);
    banc.getState().jetRegler('cascade', 'choix', 'prompte-fx', banc.getState().pendingCascade!.participants[0].id);
    banc.getState().jetValider('cascade');
    expect(hasQuality(vif().weapons[0], 'prompte-fx' as never, cat)).toBe(true);
    expect(vif().activeEffects?.map((e) => e.duration)).toEqual([{ scale: 'rounds', left: 1 }]);
  });

  it('sans siège qui le tienne, le porteur prend le premier Atout qui manque à l’arme', () => {
    const m = porteur(cat, arme('m', 'melee', 'changeante-fx', 'prompte-fx'));
    auTour({ ...m, camp: 'ennemis' });
    fireTriggers(banc.getState, vif(), 'onRoundStart', { set: banc.setState });
    expect(hasQuality(vif().weapons[0], 'lourde-fx' as never, cat)).toBe(true);
  });
});
