/** Les runes naines et le Talent qui inversent un jet, sur la donnée du catalogue, jouées par les flux du noyau sous les deux
 *  cœurs : le verbe du joueur au 4e, l'Avantage au 5e, le Désavantage du jet adverse aux deux. DPG 21 l.145 ; DPG 34 l.103,
 *  l.237, l.249, l.337, l.343, l.349, l.361 ; LSS 05 l.61 ; LSS 10 l.55 ; LSS 25 l.37 ; LDB 12 l.42 ; CRB 024 l.50-54 ;
 *  MyEdO/game#7464 */
import { afterEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { passifsDe } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { resolveMelee } from '../engine/toucheResolue';
import { type AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, desEnSuite, desDe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { inversionsPassives } from '../engine/reverseToken';
import { cibleDuTest } from '../engine/tests';
import type { Combatant, ItemInstance } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng, poserBattleRng } from './battleRng';
import { avanceJusquAuGenre } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { runFlow } from './effets/effets';
import { applyMutation, crochetsDeCorruption, gainCorruption } from './corruptionFlow';
import { EMPTY_FLOW, testFlow } from '../engine/flowCore';
import type { BattleState } from './etatDeBataille';
import { jouerLeJetDeLEtape } from './combatAuto';
import { DEUX_JETS } from './etapesATable';
import { monoStep, openSequence } from './rollSeam';
import { FLOWS } from './rollFlowSpecs';
import { soldeAttendu } from './soldeDuJet';
import { PASSE } from './laissezPasser.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { corruptionDue } from './corruptionDue.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { monterLaDefense, idDeLaDefense } from './defenseReactive.testkit';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee, idDeLAttaque } from './attaque.testkit';
import { rangeeOpposee, validerLeSortOppose } from './oppositionAuSort.testkit';
import { idDeLIncantation, incantationPosee } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { emptyScene } from './monde/sceneNeuve';

const CATS = { '4e': catalogueAvec({}, { regles: {}, coeur: '4e' }), '5e': catalogueAvec({}, { regles: {}, coeur: '5e' }) } as const;
type Coeur = keyof typeof CATS;
const COEURS = ['4e', '5e'] as const;
const rngAvant = battleRng();
afterEach(() => { poserBattleRng(rngAvant); });

const grave = (id: string, runes: string[], arg?: string): ItemInstance => {
  const o = itemFromTrappingById(id, idsDeTest)!;
  return { ...o, uid: id, equipped: true, qualities: [...o.qualities, ...runes.map((rune) => ({ id: rune, ...(arg ? { arg } : {}) }))] };
};
const CARACS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, 'force-mentale': 40, endurance: 40, intelligence: 40, sociabilite: 40 };
const corps = (id: string, x: number, item: ItemInstance | null, reste: Partial<Combatant> = {}): Combatant => {
  const c = combattantDeTest({
    id, camp: 'groupe', pos: { x, y: 0 }, groups: ['nain'], characteristics: CARACS, wounds: blessuresDeBase(60), items: item ? [item] : [],
    ...(item && ['melee', 'distance'].includes(item.kind) ? { loadouts: [{ id: 'main', main: item.uid }] as Combatant['loadouts'], activeLoadoutId: 'main' } : {}), ...reste,
  });
  recomputeLoadout(c);
  return c;
};
const LAME: Partial<Combatant> = { skills: [{ id: 'corps-a-corps', spec: 'base', advances: 5 }] as Combatant['skills'] };
const ennemi = (id: string, x: number, item: ItemInstance | null, reste: Partial<Combatant> = {}): Combatant => corps(id, x, item, { camp: 'ennemis', groups: ['humain'], ...reste });

/** Le combat de `combatants` sous le cœur `coeur`, les d100 à venir `faces`. */
function auCombat(coeur: Coeur, combatants: Combatant[], ...faces: number[]): Banc {
  const banc = ouvrirLeBanc({ catalogue: CATS[coeur] });
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: emptyScene('forge', 20, 4), party: combatants.filter((c) => c.camp === 'groupe'), journal: [], pendingCascade: null, suspendedCascades: [],
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  poserBattleRng(deDeLaPartie(desEnSuite(faces, { ensuite: 50 })));
  return banc;
}
type FluxInversible = 'cascadeEnBande' | 'cascade';
/** Lance le jet du flux `flux`, l'inverse s'il l'offre, et rend le dé retenu. */
function joue(banc: Banc, flux: FluxInversible, de: () => number | null | undefined, pid?: string): number | null | undefined {
  const { getState: get, setState: set } = banc;
  FLOWS[flux].lancer(get, set, pid as never);
  if (FLOWS[flux].reverseAvailable(get, pid as never)) FLOWS[flux].inverser(get, set, pid as never);
  return de();
}

describe('le jet de l’arme', () => {
  const VISEES = [
    ['rune-maitresse-du-tueur', 'demon', 'demon', 'mort-vivant'],
    ['rune-maitresse-de-tuegeant', undefined, 'geants', 'humain'],
    ['rune-maitresse-du-tueur-de-gobelins', undefined, 'gobelins-et-snotlings', 'humain'],
  ] as const;
  describe.each(COEURS)('cœur %s', (coeur) => {
    it.each(VISEES)('%s : le Test d’attaque contre sa cible s’inverse, contre une autre non (DPG 34 l.103 ; LSS 05 l.61 ; LSS 25 l.37)', (rune, arg, visee, autre) => {
      const attaque = (groupe: string, ...runes: string[]) => {
        const banc = auCombat(coeur, [corps('h', 0, grave('epee', runes, arg), LAME), ennemi('e', 1, null, { groups: [groupe] })], 82);
        banc.setState({ ...attaquePosee({ attackerId: 'h', targetId: 'e', location: null, result: null } as never) });
        return joue(banc, 'cascade', () => attaqueEnCours(banc.getState())?.result?.attackerDetail?.roll, idDeLAttaque(banc.getState()));
      };
      expect([attaque(visee), attaque(visee, rune), attaque(autre, rune)]).toEqual([82, 28, 82]);
    });
    it('le combattant qu’aucun humain ne tient inverse son attaque manquée, jamais sa réussite (DPG 34 l.103)', () => {
      const pertes = (de: number, ...runes: string[]) => {
        const cible = corps('h', 1, null, { groups: ['geants'], aiControlled: true });
        const banc = auCombat(coeur, [ennemi('e', 0, grave('epee', runes), LAME), cible], de);
        banc.setState({ ...attaquePosee({ attackerId: 'e', targetId: 'h', location: null, result: null } as never) });
        jouerLeJetDeLEtape(banc.getState, idDeLAttaque(banc.getState()));
        const h = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
        return h.wounds.current < h.wounds.max;
      };
      const RUNE = 'rune-maitresse-de-tuegeant';
      expect([pertes(82), pertes(82, RUNE), pertes(28), pertes(28, RUNE)]).toEqual([false, true, true, true]);
    });
    it.each(VISEES)('%s : la Blessure critique infligée à sa cible se choisit entre le jet et son inversé (DPG 34 l.103)', (rune, arg, visee, autre) => {
      const critique = (groupe: string, ...runes: string[]) => {
        const a = corps('h', 0, grave('epee', runes, arg));
        const c = ennemi('e', 1, null, { groups: [groupe] });
        const res: AttackResult = { ...resolveMelee(a, c, a.weapons[0], desDe(desEnSuite([11], { ensuite: 50 })), { defense: 'aucune', location: 'corps' }, CATS[coeur]), critical: true, critLocation: 'corps' };
        const banc = auCombat(coeur, [a, c], 28);
        applyAttackResult(banc.getState, banc.setState, a, c, a.weapons[0], res, { suite: { passe: PASSE } });
        return banc.getState().pendingCascade?.participants.find((e) => e.kind === DEUX_JETS)?.deuxJets?.jets.map((j) => j.roll);
      };
      expect([critique(visee), critique(visee, rune), critique(autre, rune)]).toEqual([undefined, [28, 82], undefined]);
    });
    it('Parade : la parade de cette arme contre une attaque de mêlée s’inverse, non son Esquive ni contre un tir (LSS 10 l.55)', () => {
      const defense = (mode: 'parade' | 'esquive', attaquante: string, ...runes: string[]) => {
        const h = corps('h', 0, grave('epee', runes), { skills: [{ id: 'corps-a-corps', spec: 'base', advances: 5 }, { id: 'esquive', advances: 5 }] as Combatant['skills'] });
        const e = ennemi('e', 1, grave(attaquante, []));
        const banc = auCombat(coeur, [h, e], 82);
        const atk = { roll: 30, target: 40, base: 40, success: verdictFixe(true), sl: drFixe(1), isDouble: false };
        monterLaDefense(banc.getState, banc.setState, { attackerId: 'e', defenderId: 'h', weapon: e.weapons[0], location: null, atk, mode, suite: { mode: 'machine', coup: { passe: PASSE } } });
        return joue(banc, 'cascade', () => defenseEnCours(banc.getState())?.def?.roll, idDeLaDefense(banc.getState()));
      };
      const RUNE = 'rune-de-parade';
      expect([defense('parade', 'epee'), defense('parade', 'epee', RUNE), defense('esquive', 'epee', RUNE), defense('parade', 'arc', RUNE)]).toEqual([82, 28, 82, 82]);
    });
  });
  it('la parade qu’aucune fenêtre ne tient s’inverse quand elle y gagne (LSS 10 l.55)', () => {
    const parade = (de: number, ...runes: string[]) => {
      const [a, c] = [corps('h', 0, grave('epee', [])), ennemi('e', 1, grave('epee', runes), LAME)];
      return resolveMelee(a, c, a.weapons[0], desDe(desEnSuite([30, de], { ensuite: de })), { defense: 'parade', location: 'corps' }, CATS['4e']).defenderDetail?.roll;
    };
    expect([parade(82), parade(82, 'rune-de-parade'), parade(28, 'rune-de-parade')]).toEqual([82, 28, 28]);
  });
});

describe.each(COEURS)('le jet adverse, cœur %s', (coeur) => {
  /** Le dé d'un Sort (ou d'une Prière) de l'ennemi `lanceur` sur `cible`, réussi à 28. */
  const incantation = (cible: string, heros: Combatant[], sort = 'sommeil', mur = false) => {
    const mage = ennemi('mage', 4, null, { spells: [sort], skills: [{ id: 'langue', spec: 'magick', advances: 10 }, { id: 'priere', advances: 10 }] as Combatant['skills'] });
    const banc = auCombat(coeur, [mage, ...heros], 28);
    if (mur) banc.setState({ scene: { ...banc.getState().scene!, walls: [0, 1, 2, 3].map((y) => ({ x: 2, y, side: 'E' as const })) } });
    banc.setState({ ...incantationPosee({ casterId: 'mage', targetId: cible, spellId: sort, missile: false, result: null }) });
    FLOWS.cascade.lancer(banc.getState, banc.setState, idDeLIncantation(banc.getState()));
    return incantationEnCours(banc.getState())?.result?.roll;
  };
  const GRUNGNI = grave('relique', ['rune-maitresse-de-grungni']);
  const EQUILIBRE = grave('amulette', ['rune-maitresse-d-equilibre']);
  it('Grungni : le Sort d’un ennemi contre un nain de l’aura s’inverse, contre un autre ou une Prière non (DPG 34 l.349)', () => {
    const jets = (item: ItemInstance | null, cible = 'n', sort?: string) => incantation(cible, [corps('h', 0, item), corps('n', 1, null), corps('humain', 1, null, { groups: ['humain'] })], sort);
    expect([jets(null), jets(GRUNGNI), jets(GRUNGNI, 'h'), jets(GRUNGNI, 'humain'), jets(GRUNGNI, 'n', 'benediction-de-bataille')]).toEqual([28, 82, 82, 28, 28]);
  });
  it('Équilibre : le Sort d’un ennemi en vue s’inverse, quelle que soit sa cible, hors de vue non (DPG 34 l.237)', () => {
    const jets = (item: ItemInstance | null, mur = false) => incantation('mage', [corps('h', 0, item)], undefined, mur);
    expect([jets(null), jets(EQUILIBRE), jets(EQUILIBRE, true)]).toEqual([28, 82, 28]);
  });
  it('Grimnir : le tir d’un ennemi contre un nain de l’aura s’inverse, ni sa mêlée ni le tir sur un autre (DPG 34 l.343)', () => {
    const attaque = (item: ItemInstance | null, arme: string, cible = 'n') => {
      const e = ennemi('e', arme === 'arc' ? 6 : 2, grave(arme, []), { skills: [{ id: 'projectiles', spec: 'arc', advances: 5 }] as Combatant['skills'] });
      const banc = auCombat(coeur, [e, corps('h', 0, item), corps('n', 1, null), corps('humain', 1, null, { groups: ['humain'] })], 28);
      banc.setState({ ...attaquePosee({ attackerId: 'e', targetId: cible, location: null, result: null } as never) });
      FLOWS.cascade.lancer(banc.getState, banc.setState, idDeLAttaque(banc.getState()));
      return attaqueEnCours(banc.getState())?.result?.attackerDetail?.roll;
    };
    const GRIMNIR = grave('relique', ['rune-maitresse-de-grimnir']);
    expect([attaque(null, 'arc'), attaque(GRIMNIR, 'arc'), attaque(GRIMNIR, 'epee'), attaque(GRIMNIR, 'arc', 'humain')]).toEqual([28, 82, 28, 28]);
  });
});

describe.each(COEURS)('le jet du porteur, cœur %s', (coeur) => {
  it('Royauté : Charme, Intimidation et Commandement envers un nain s’inversent, ni un autre Test ni un autre peuple (DPG 34 l.249)', () => {
    const social = (skill: string, groupe: 'nain' | 'elfe', ...runes: string[]) => {
      const banc = ouvrirLeBanc({ catalogue: CATS[coeur] });
      banc.setState({ battle: null, scene: emptyScene('forge', 6, 4), party: [corps('h', 0, grave('amulette', runes), { skills: [{ id: skill, advances: 5 }] as Combatant['skills'] })], pendingCascade: null });
      poserBattleRng(deDeLaPartie(desEnSuite([82], { ensuite: 50 })));
      runFlow(banc.getState, banc.setState, testFlow({ skill: { id: skill }, vsGroups: [groupe] }, EMPTY_FLOW, EMPTY_FLOW));
      return joue(banc, 'cascade', () => testOuvert(banc.getState())?.roll, idDuTest(banc.getState()));
    };
    const RUNE = 'rune-maitresse-de-royaute';
    expect([social('charme', 'nain'), ...['charme', 'intimidation', 'commandement', 'ragot'].map((s) => social(s, 'nain', RUNE)), social('charme', 'elfe', RUNE)]).toEqual([82, 28, 28, 28, 82, 82]);
  });
  const BANNISSEMENT = 'rune-maitresse-de-bannissement-du-chaos';
  const allies = (...runes: string[]) => [corps('h', 0, grave('relique', runes)), corps('n', 1, null, { corruption: 20, species: 'nain' })];
  it('Bannissement du Chaos : le Test d’exposition et celui du seuil d’un allié s’inversent (DPG 34 l.337)', () => {
    const jet = (ouvre: (b: Banc, n: Combatant) => void, ...runes: string[]) => {
      const banc = auCombat(coeur, allies(...runes), 82);
      ouvre(banc, banc.getState().battle!.combatants[1]);
      return joue(banc, 'cascadeEnBande', () => corruptionDue(banc.getState())?.roll, 'n');
    };
    const exposition = (b: Banc, n: Combatant) => { crochetsDeCorruption(b.getState, b.setState).onCorruptionExposure(n, { niveau: 'mineure', auteurId: null }, 'physique', undefined, []); };
    const seuil = (b: Banc, n: Combatant) => { gainCorruption(b.getState, b.setState, n, 1); };
    expect([jet(exposition), jet(exposition, BANNISSEMENT), jet(seuil), jet(seuil, BANNISSEMENT)]).toEqual([82, 28, 82, 28]);
  });
  it('Bannissement du Chaos : le jet du Tableau de Corruption se choisit entre lui et son inversé (DPG 34 l.337)', () => {
    const tableau = (...runes: string[]) => {
      const banc = auCombat(coeur, allies(...runes), 10, 28);
      applyMutation(banc.getState, banc.setState, banc.getState().battle!.combatants[1]);
      const etape = avanceJusquAuGenre(banc.getState, runes.length ? DEUX_JETS : 'mutationTable');
      return etape.deuxJets?.jets.map((j) => j.roll);
    };
    const [sans, avec] = [tableau(), tableau(BANNISSEMENT)];
    expect(sans).toBeUndefined();
    expect(String(avec![1]).padStart(2, '0')).toBe([...String(avec![0]).padStart(2, '0')].reverse().join(''));
  });
  const DEFI = { talents: [{ talentId: 'defi-a-la-magie', times: 1 }] };
  it('Défi à la magie : le Test qu’un Sort impose s’inverse, un autre non (DPG 21 l.145)', () => {
    const oppose = (reste: Partial<Combatant>) => {
      const banc = auCombat(coeur, [ennemi('mage', 4, null), corps('h', 0, null, reste)], 82);
      validerLeSortOppose(banc, 'mage', 'h', { cast: true, roll: 12, target: 60, base: 60, sl: drFixe(5), isCritical: false, isFumble: false }, 'chair-de-pierre');
      return joue(banc, 'cascadeEnBande', () => rangeeOpposee(banc.getState(), 'h').result?.roll, 'h');
    };
    const etape = (menace: 'magie' | 'poison', reste: Partial<Combatant>) => {
      const banc = auCombat(coeur, [corps('h', 0, null, reste)], 82);
      const actor = banc.getState().battle!.combatants[0];
      const st = monoStep({ id: 'st0', kind: 'maladieDeFinDeCombat', actor, menace, label: fixtureText('Sort'), rollLabel: fixtureText('Résistance'), ligne: { test: { skill: { id: 'resistance' } } }, stake: { key: { dataset: 'flux', kind: 'battement-test' } }, difficulty: 'intermediaire' } as never, CATS[coeur])!;
      openSequence(banc.getState, banc.setState, { title: fixtureText('Sort'), purpose: 'combat', steps: [st] } as never);
      return joue(banc, 'cascade', () => banc.getState().pendingCascade?.participants[0].result?.roll, 'st0');
    };
    expect([oppose({}), oppose(DEFI), etape('magie', {}), etape('magie', DEFI), etape('poison', DEFI)]).toEqual([82, 28, 82, 28, 82]);
  });
});

it('dissiper par Force Mentale : Valaya et le Défi à la magie y donnent l’Avantage, à nul autre Test (DPG 34 l.361 ; DPG 21 l.145)', () => {
  const solde = (contexte: 'dissipation' | undefined, h: Combatant) => {
    const banc = auCombat('5e', [h]);
    return soldeAttendu(banc.getState(), { porteur: 'h', teste: { characteristic: 'force-mentale' }, contexte }, cibleDuTest(40));
  };
  const VALAYA = () => corps('h', 0, grave('relique', ['rune-maitresse-de-valaya']));
  const DEFI = () => corps('h', 0, null, { talents: [{ talentId: 'defi-a-la-magie', times: 1 }] });
  expect([solde('dissipation', corps('h', 0, null)), solde('dissipation', VALAYA()), solde('dissipation', DEFI()), solde(undefined, VALAYA()), solde(undefined, DEFI())]).toEqual([0, 1, 1, 0, 0]);
});

describe('aucune inversion passive ne passe le schéma sans jouer', () => {
  const accepte = (ops: readonly object[]) => parserSousCatalogue(passifsDe(), ops, CATS['4e']).success;
  /** Les `grantReverseToken` de toute liste `passive` de `v`. */
  const passives = (v: unknown, dansPassive = false): Extract<OpPassive, { op: 'grantReverseToken' }>[] => {
    if (Array.isArray(v)) return v.flatMap((x) => passives(x, dansPassive));
    if (typeof v !== 'object' || v === null) return [];
    const o = v as Record<string, unknown>;
    return [...(dansPassive && o.op === 'grantReverseToken' ? [o as never] : []), ...Object.entries(o).flatMap(([k, x]) => passives(x, k === 'passive'))];
  };
  const ecrites = Object.values(BIBLIOTHEQUE).flatMap((d) => passives(d));
  it('chaque inversion écrite en passif joue sur le Test qu’elle nomme', () => {
    expect(ecrites.length).toBeGreaterThanOrEqual(9);
    const propres = ecrites.filter((op) => !op.incantationAdverse);
    const sources = propres.map((op) => {
      const c = combattantDeTest({ id: 'h', characteristics: CARACS });
      c.mutations = [{ type: 'mutations', id: 'corpulent', label: 'Porteur', desc: '', kind: 'physique', roll: 1, passive: [op] }] as never;
      const { skill, characteristic, contexte, menace, groupes } = op;
      return [inversionsPassives(c, { skill, characteristic, contexte, menace, vsGroups: groupes }, CATS['5e']).length, inversionsPassives(c, { skill: { id: 'soin-aux-animaux' } }, CATS['5e']).length];
    });
    expect(sources).toEqual(propres.map(() => [1, 0]));
  });
  it.each([
    { sens: 'avantage' }, { illimite: true }, { movementOnly: true }, { durationRounds: 1 }, { jusquALaFinDuTourDuPorteur: true }, { activite: { id: 'entrainement' } },
    { entreDeuxAventures: true }, { sort: { id: 'sommeil' } }, { deLaBenediction: true }, { pourLaProchaineAventure: true }, { incantationAdverse: 'enVue', menace: 'magie' },
  ])('le schéma refuse en passif %o, que rien n’y lit', (champ) => {
    expect(accepte([{ op: 'grantReverseToken', characteristic: 'force-mentale' }])).toBe(true);
    expect(accepte([{ op: 'grantReverseToken', ...champ }])).toBe(false);
  });
  it.each([{ phase: 'critique' }, { phase: 'critique', flatMod: 10 }, { phase: 'defenseAdverse', inversion: true }, { phase: 'attaque', inversion: true, flatMod: 10 }])('et sur une arme %o', (champ) => {
    expect(accepte([{ op: 'weaponRollMod', ...champ }])).toBe(false);
  });
});
