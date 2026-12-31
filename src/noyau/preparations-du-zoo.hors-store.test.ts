/** Les quinze préparations du Zoo impérial, jouées par le noyau. ZI 47 l.93-279 ; LDB 62 l.103 */
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { resolveRanged } from '../engine/toucheResolue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { pionsPortes } from '../engine/pionsDEtat';
import { raisonVerrouEtat, retirerLEtat } from '../engine/poseDesEtats';
import { deDeLaPartie, deFixe, deMin, desDe } from '../engine/dice.testkit';
import { detourneDe } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponFromItem } from '../engine/items/lots';
import { applyOps } from '../engine/ops';
import { applyReverse, reverseAvailable } from '../engine/reverseToken';
import { cibleDuTest } from '../engine/tests';
import { traitsPortes } from '../engine/talentsPossedes';
import type { Combatant } from '../engine/types';
import type { PreparationId } from '../data/schemas/grammaire/valeurs/enums';
import { catalogueDuJeu5e, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng, poserBattleRng } from './battleRng';
import { draineEtapes, type ChoisitCle } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { PASSE } from './laissezPasser.testkit';
import { freeAttackCost } from './effetsDeManoeuvre';
import type { BattleState } from './etatDeBataille';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { franchirLeRound, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { fireTriggers } from './declenchement';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuProcessus();
const rngAvant = battleRng();
afterEach(() => poserBattleRng(rngAvant));

const porteur = (id: string, camp: Combatant['camp'], x: number, objets: string[] = [], reste: Partial<Combatant> = {}, c = cat): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 0 }, groups: ['humain', 'vivant'], wounds: blessuresDeBase(20),
  items: objets.map((o, i) => ({ ...itemFromTrappingById(o, idsDeTest, undefined, undefined, c)!, uid: `${o}-${i}` })), ...reste,
});
/** Le héros `h`, hors combat, à qui le groupe laisse `objets`. */
const enPaix = (objets: string[], reste: Partial<Combatant> = {}, catalogue = cat): Banc =>
  ouvrirLeBanc({ catalogue, etat: { party: [porteur('h', 'groupe', 0, objets, reste, catalogue)], gameTime: 720 } });
function auCombat(objets: string[], reste: Partial<Combatant> = {}, catalogue = cat): Banc {
  const combatants = [porteur('h', 'groupe', 0, objets, reste, catalogue), porteur('e', 'ennemis', 1, [], {}, catalogue)];
  const order = combatants.map((c) => c.id);
  const banc = ouvrirLeBanc({ catalogue });
  banc.setState({
    mode: 'battle', scene: emptyScene('scene-des-preparations', 40, 3), party: [combatants[0]], gameTime: 720, journal: [],
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  return banc;
}
const lu = (banc: Banc, id = 'h'): Combatant => (banc.getState().battle?.combatants ?? banc.getState().party).find((c) => c.id === id)!;
const etats = (c: Combatant): Record<string, number> => Object.fromEntries(c.conditions.map((e) => [e.id, pionsPortes(c, e.id)]));
const trait = (banc: Banc, id: string, catalogue = cat) => traitsPortes(lu(banc), catalogue).find((t) => t.id === id);
/** Prend `uid`, tout d100 et tout autre dé posés à `jet`, la voie `voie` choisie. */
function prendre(banc: Banc, uid: string, jet = 1, { forme, voie }: { forme?: PreparationId; voie?: ChoisitCle } = {}) {
  poserBattleRng(deDeLaPartie(deFixe(jet)));
  if (forme === 'cru') lu(banc).items!.find((i) => i.uid === uid)!.preparee = { le: 720, etat: 'frais' };
  const { refus } = ditParLeGeste(banc, () => banc.actions.utiliserLObjet(uid, forme));
  draineEtapes(banc.getState, 60, () => jet, voie);
  return refus;
}
const minutesRestantes = (c: Combatant) => (c.activeEffects ?? []).flatMap((e) => (e.duration.scale === 'clock' ? [e.duration.until - 720] : []));
/** Passe `n` Rounds, tout jet à `jet`. */
const passerLesRounds = (banc: Banc, n: number, jet = 96) => {
  poserBattleRng(deDeLaPartie(deFixe(jet)));
  for (let i = 0; i < n; i++) { franchirLeRound(banc, ['h', 'e']); draineEtapes(banc.getState, 60, () => jet); lancerLeRoundDu(banc); }
};

describe('Potion à deux têtes (ZI 47 l.93)', () => {
  it.each(['potion', 'onguent', 'cru'] as const)('sous forme %s, +40 contre tout poison', (forme) => {
    const banc = enPaix(['potion-a-deux-tetes']);
    expect(prendre(banc, 'potion-a-deux-tetes-0', 1, { forme })).toBeNull();
    expect(lu(banc).activeEffects!.filter((e) => e.testMod)).toMatchObject([{ testMod: 40, testModMenace: 'poison' }]);
  });
});

describe('Remède de Lurek (ZI 47 l.103)', () => {
  it('Exténue 10 heures moins le Bonus d’Endurance', () => {
    const banc = enPaix(['remede-de-lurek']);
    prendre(banc, 'remede-de-lurek-0');
    expect(etats(lu(banc))).toEqual({ extenue: 1 });
    expect(lu(banc).conditions[0].pionsLies).toMatchObject([{ jusquA: 720 + (10 - Math.floor(lu(banc).characteristics.endurance / 10)) * 60 }]);
  });
});

describe('Camouflarbre (ZI 47 l.148-152)', () => {
  const discretion = (banc: Banc) => (lu(banc).activeEffects ?? []).flatMap((e) => (e.passive ?? []).flatMap((o) => (o.op === 'testMod' ? [o.amount] : [])));
  it('tout le corps : +40 et la dose entière', () => {
    const banc = enPaix(['camouflarbre']);
    expect([prendre(banc, 'camouflarbre-0'), discretion(banc), lu(banc).items!.length]).toEqual([null, [40], 0]);
  });
  it('le visage et les mains : +10 et un quart de dose ; le corps entier ne se couvre plus', () => {
    const banc = enPaix(['camouflarbre']);
    expect([prendre(banc, 'camouflarbre-0', 1, { forme: 'onguent-partiel' }), discretion(banc), lu(banc).items!.length]).toEqual([null, [10], 1]);
    expect(prendre(banc, 'camouflarbre-0')).toMatchObject({ motif: 'dosesInsuffisantes', restent: 3, demande: 4 });
    for (let i = 0; i < 3; i++) prendre(banc, 'camouflarbre-0', 1, { forme: 'onguent-partiel' });
    expect(lu(banc).items).toEqual([]);
  });
});

describe('Dernier souffle (ZI 47 l.159)', () => {
  const chose = (voie: string) => {
    const banc = auCombat(['dernier-souffle']);
    prendre(banc, 'dernier-souffle-0', 1, { voie: () => voie });
    return banc.getState().battle!.combatants.filter((c) => c.creatureId === 'choses-du-bois-mort').map((c) => c.camp);
  };
  it('la quatrième question lève une chose du Bois mort, hostile à tous', () => {
    expect([chose('trois'), chose('quatre')]).toEqual([[], ['ennemis']]);
  });
  it('hors rencontre, elle en ouvre une, et ses mutations se tirent', () => {
    const banc = enPaix(['dernier-souffle']);
    banc.setState({ scene: emptyScene('scene-des-preparations', 40, 3), enSceneDepuis: 720, partyPos: { x: 5, y: 1 } });
    prendre(banc, 'dernier-souffle-0', 1, { voie: () => 'quatre' });
    const { battle, party } = banc.getState();
    expect(battle!.combatants.map((c) => [c.creatureId ?? c.id, c.camp])).toEqual([['h', 'groupe'], ['choses-du-bois-mort', 'ennemis']]);
    expect([party[0].items, battle!.combatants[0].items]).toEqual([[], []]);
  });
});

describe('Esprit clair (ZI 47 l.168-170)', () => {
  it('donne À sang-froid et garde l’État Surpris à son premier retrait', () => {
    const banc = enPaix(['esprit-clair']);
    prendre(banc, 'esprit-clair-0');
    const c = lu(banc);
    expect([!!trait(banc, 'a-sang-froid'), reverseAvailable(c, { characteristic: 'force-mentale' }, 71, cibleDuTest(50), undefined, undefined, cat)]).toEqual([true, true]);
    applyOps(c, [{ op: 'condition', id: { id: 'surpris' } }], { auteurId: null, idNeuf: idsDeTest, catalogue: cat } as never);
    retirerLEtat(c, 'surpris', 1, cat);
    expect(etats(c)).toEqual({ surpris: 1 });
    retirerLEtat(c, 'surpris', 1, cat);
    expect(etats(c)).toEqual({});
  });
});

describe('Feu de Carroburg (ZI 47 l.183)', () => {
  const souffle = entreeDe('maneuvers', 'souffle', cat)!;
  it('le souffle offert ne coûte aucun Avantage, puis l’effet tombe et la Résistance ratée enflamme', () => {
    for (const [jet, flammes] of [[96, { 'en-flammes': 1 }], [1, {}]] as const) {
      const banc = auCombat(['feu-de-carroburg']);
      prendre(banc, 'feu-de-carroburg-0');
      expect([trait(banc, 'souffle'), freeAttackCost(banc.getState().battle!, lu(banc), souffle as never, cat).advantage]).toMatchObject([{ value: 10, arg: 'feu' }, 0]);
      poserBattleRng(deDeLaPartie(deFixe(jet)));
      banc.actions.armerLAttaque('souffle');
      cliquerSurLeCombattant(banc.getState, 'e');
      draineEtapes(banc.getState, 60, () => jet);
      expect([trait(banc, 'souffle'), etats(lu(banc))]).toEqual([undefined, flammes]);
    }
  });
});

describe('les flasques qui se lancent', () => {
  function lancer(id: string, catalogue = cat): Banc {
    const banc = auCombat([id], {}, catalogue);
    const h = lu(banc);
    const arme = weaponFromItem(h.items![0], undefined, undefined, undefined, catalogue);
    h.weapons = [arme];
    const res = resolveRanged((t) => entreeDe('trappings', t, catalogue), h, lu(banc, 'e'), arme, desDe(deMin), 1, undefined, [], undefined, 1, false, undefined, { deFace: false }, catalogue);
    expect(res.hit).toBe(true);
    applyAttackResult(banc.getState, banc.setState, h, lu(banc, 'e'), arme, { ...res, netSL: 3 }, { suite: { passe: PASSE } });
    draineEtapes(banc.getState, 60, () => 1);
    return banc;
  }
  const verrou = (c: Combatant) => !!raisonVerrouEtat(c.conditions.find((x) => x.id === 'en-flammes')!, c);
  it('la bombe incendiaire donne +DR En flammes à la cible (LDB 62 l.103)', () => {
    const e = lu(lancer('bombe-incendiaire'), 'e');
    expect([etats(e)['en-flammes'], verrou(e)]).toEqual([3, false]);
  });
  it('le feu liquide aussi, que rien n’éteint pendant 3 Rounds (ZI 47 l.193)', () => {
    const e = lu(lancer('feu-liquide'), 'e');
    expect([etats(e)['en-flammes'], verrou(e), e.activeEffects!.find((a) => a.etatRetenu)!.duration]).toEqual([3, true, { scale: 'rounds', left: 3 }]);
  });
  it('l’acide de troll blesse de 9 (ZI 47 l.128-130)', () => expect(lu(lancer('acide-de-troll'), 'e').wounds.current).toBeLessThan(20));
});

describe('Fléau de la sorcière (ZI 47 l.204-206)', () => {
  it('chaque dose de plus ajoute 1 à l’Indice et une heure à toutes', () => {
    const banc = enPaix(['fleau-de-la-sorciere', 'fleau-de-la-sorciere', 'fleau-de-la-sorciere']);
    const mesure = () => [trait(banc, 'resistance-a-la-magie')?.value, [...new Set(minutesRestantes(lu(banc)))]];
    const vus = [0, 1, 2].map((i) => { prendre(banc, `fleau-de-la-sorciere-${i}`); return mesure(); });
    expect(vus).toEqual([[3, [60]], [4, [120]], [5, [180]]]);
  });
  it('la Résistance ratée empoisonne à chaque Round, puis tout se dissipe au dixième', () => {
    const banc = auCombat(['fleau-de-la-sorciere', 'fleau-de-la-sorciere'], { wounds: blessuresDeBase(500) });
    prendre(banc, 'fleau-de-la-sorciere-0');
    prendre(banc, 'fleau-de-la-sorciere-1', 96);
    expect([etats(lu(banc)).empoisonne, trait(banc, 'resistance-a-la-magie')?.value]).toEqual([undefined, 4]);
    passerLesRounds(banc, 4);
    expect(etats(lu(banc)).empoisonne).toBeGreaterThan(0);
    passerLesRounds(banc, 20);
    expect([etats(lu(banc)).empoisonne, trait(banc, 'resistance-a-la-magie')]).toEqual([undefined, undefined]);
  });
});

describe('Furie du preyton (ZI 47 l.211)', () => {
  const furieux = (banc: Banc) => (lu(banc).psychState ?? []).some((p) => p.type === 'frenesie');
  it.each([['4e', cat], ['5e', catalogueDuJeu5e()]] as const)('en %s, rien ne calme la Frénésie avant 1d10 Rounds, puis elle Exténue', (_coeur, catalogue) => {
    const banc = auCombat(['furie-du-preyton'], {}, catalogue);
    prendre(banc, 'furie-du-preyton-0', 3);
    applyOps(lu(banc), [{ op: 'condition', id: { id: 'sonne' } }], { get: banc.getState, set: banc.setState, auteurId: null, idNeuf: idsDeTest, catalogue } as never);
    fireTriggers(banc.getState, lu(banc), 'onGainCondition', { condition: 'sonne', set: banc.setState } as never);
    expect([furieux(banc), etats(lu(banc)).extenue]).toEqual([true, undefined]);
    passerLesRounds(banc, 4);
    expect([furieux(banc), etats(lu(banc)).extenue]).toEqual([false, 1]);
  });
});

describe('Liqueur de serpent du prophète (ZI 47 l.217)', () => {
  const requete = { skill: { id: 'calme' } } as const;
  it('réussie, un point de Chance inverse un Test raté pendant une heure ; sans Chance, rien', () => {
    const banc = enPaix(['liqueur-de-serpent-du-prophete'], { fortune: 2 } as never);
    prendre(banc, 'liqueur-de-serpent-du-prophete-0');
    const c = lu(banc);
    const inverse = (jet: number) => applyReverse(c, requete, jet, cibleDuTest(50), [], undefined, undefined, cat)?.roll ?? null;
    expect([inverse(12), inverse(71), c.fortune, inverse(61), c.fortune, inverse(71)]).toEqual([null, 17, 1, 16, 0, null]);
  });
  it('ratée, les visions seules', () => {
    const banc = enPaix(['liqueur-de-serpent-du-prophete'], { fortune: 2 } as never);
    prendre(banc, 'liqueur-de-serpent-du-prophete-0', 96);
    expect(reverseAvailable(lu(banc), requete, 71, cibleDuTest(50), undefined, undefined, cat)).toBe(false);
  });
});

describe('Malveillance (ZI 47 l.225)', () => {
  it('réussie, Sang corrosif 3+DR Rounds ; ratée, deux Empoisonné', () => {
    const [reussie, ratee] = [1, 96].map((jet) => { const banc = auCombat(['malveillance']); prendre(banc, 'malveillance-0', jet); return banc; });
    const duree = lu(reussie).activeEffects!.find((e) => e.grantedTrait)!.duration as { left: number };
    expect([!!trait(reussie, 'sang-corrosif'), duree.left > 3, trait(ratee, 'sang-corrosif'), etats(lu(ratee))]).toEqual([true, true, undefined, { empoisonne: 2 }]);
  });
  it('la créature Bestiale blessée par sa propre morsure ne mord plus le buveur du combat, mais l’attaque autrement', () => {
    const banc = auCombat(['malveillance']);
    prendre(banc, 'malveillance-0');
    const e = lu(banc, 'e');
    e.traits = [{ id: 'bestial' }] as never;
    fireTriggers(banc.getState, lu(banc), 'onHitTaken', { victim: e, attackKind: 'morsure', attackType: 'melee', woundsDealt: 2, set: banc.setState } as never);
    const roster = banc.getState().battle!.combatants;
    expect(['morsure', 'cornes'].map((m) => detourneDe(lu(banc, 'e'), lu(banc), roster, cat, m))).toEqual([true, false]);
  });
});

describe('Razorflamme (ZI 47 l.260-262)', () => {
  const magique = (banc: Banc) => lu(banc).weapons[0].qualities!.some((q) => q.id === 'magique');
  /** Le héros hors combat, `arme` en main et la razorflamme au sac. */
  const tenant = (arme: string): Banc => {
    const h = porteur('h', 'groupe', 0, [arme, 'razorflamme'], { loadouts: [{ id: 'main', main: `${arme}-0` }] as never, activeLoadoutId: 'main' } as never);
    h.items![0].equipped = true;
    recomputeLoadout(h);
    return ouvrirLeBanc({ etat: { party: [h], gameTime: 720 } });
  };
  it('charge une bombe incendiaire, qui devient Magique', () => {
    const banc = tenant('bombe-incendiaire');
    prendre(banc, 'razorflamme-1');
    expect([lu(banc).items!.length, magique(banc)]).toEqual([1, true]);
  });
  it('sans bombe en main, la fiole reste', () => {
    const banc = tenant('epee');
    expect(prendre(banc, 'razorflamme-1')).not.toBeNull();
    expect(lu(banc).items!.length).toBe(2);
  });
  it('en onguent, l’arme tenue est Magique et enflamme, 1d10 Rounds', () => {
    const banc = tenant('epee');
    prendre(banc, 'razorflamme-1', 4, { forme: 'onguent' });
    expect([magique(banc), lu(banc).weapons[0].onHitEffects?.length]).toEqual([true, 1]);
  });
});

describe('Sang-douleur (ZI 47 l.268-270)', () => {
  it.each(['potion', 'cru'] as const)('sous forme %s, Insensible à la douleur une heure', (forme) => {
    const banc = enPaix(['sang-douleur']);
    prendre(banc, 'sang-douleur-0', 1, { forme });
    expect([!!trait(banc, 'insensible-a-la-douleur'), minutesRestantes(lu(banc))]).toEqual([true, [60]]);
  });
});

describe('Sang de la mer (ZI 47 l.279)', () => {
  it('3 Empoisonné, le Bonus d’Endurance en Blessures, et la Régénération tant que le poison dure', () => {
    const banc = auCombat(['sang-de-la-mer'], { wounds: blessuresDeBase(20, 5) });
    prendre(banc, 'sang-de-la-mer-0');
    const bonus = Math.floor(lu(banc).characteristics.endurance / 10);
    expect([etats(lu(banc)), lu(banc).wounds.current, !!trait(banc, 'regeneration')]).toEqual([{ empoisonne: 3 }, 5 + bonus, true]);
    retirerLEtat(lu(banc), 'empoisonne', 'tous', cat);
    fireTriggers(banc.getState, lu(banc), 'onRoundEnd', { set: banc.setState } as never);
    expect(trait(banc, 'regeneration')).toBeUndefined();
  });
});
