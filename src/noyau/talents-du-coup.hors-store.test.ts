/**
 * Ce qu'un Talent change à un coup d'arme : la Localisation que son porteur déplace, l'Avantage que son porteur ne vaut pas, et
 * le bond qui le relève selon la Force du coup. LDB 10 l.492, l.611, l.1053 ; talents de fixture.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { elanDe } from '../engine/elan';
import type { Combatant, EffectSource, HitLocation, Weapon } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { openAttackCascade } from './combat/attaque';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { departagerLElan } from './combat/elanDeLOppose';
import { fenetreDAttaque } from './fenetreDAttaque';
import { emptyScene } from './monde/sceneNeuve';
import { poserLEtat } from '../engine/poseDesEtats';

const source = { book: 'livre-de-base', page: 1 };
const VISEUR = 'viseur-de-fixture';
const HUMBLE = 'humble-de-fixture';
const BONDISSANT = 'bondissant-de-fixture';
const base = livreDe(catalogueDuBanc(SANS_DEROUTE));
const talent = (id: string, champs: object) => ({ id, type: 'talents', label: id, source, max: 4, ...champs });
const CAT = catalogueDeTest({
  ...base,
  'talents.json': [...(base['talents.json'] ?? []),
    talent(VISEUR, { combat: { deplaceLaLocalisation: 10 } }),
    talent(HUMBLE, { combat: { vaincuSansMerite: true } }),
    talent(BONDISSANT, { rendu: null, effects: [{ trigger: 'onGainCondition', etat: 'a-terre', on: 'soi', contreLaForceDuCoup: true, flow: {
      kind: 'test', test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire', label: 'Bond' },
      reussite: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'removeCondition', id: { id: 'a-terre' } }] } }, echec: { kind: 'sequence', etapes: [] },
    } }] }),
  ] as never,
});

const CHARS = { 'capacite-de-combat': 60, 'capacite-de-tir': 60, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const ARC = { uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 100, qualities: [] } as unknown as Weapon;
const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] } as unknown as Weapon;
const combattant = (camp: 'groupe' | 'ennemis', id: string, x: number, over: SurchargeDeCombattant = {}): Combatant => combattantDeTest({
  id, label: id, camp, ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }), pos: { x, y: 10 }, movement: 4, characteristics: CHARS,
  weapons: [EPEE], conditions: [], skills: [], talents: [], wounds: blessuresDeBase(60), advantage: elanFixe(0), engagedWith: [], psychState: [],
  ...over,
});
const porteur = (id: string, times = 1) => ({ talents: [{ talentId: id, times }] });

let banc: Banc;
const lui = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
function face(ecart: number, h: SurchargeDeCombattant = {}, e: SurchargeDeCombattant = {}): void {
  banc = ouvrirLeBanc({ catalogue: CAT });
  banc.setState({ mode: 'battle', scene: emptyScene('champ', 60, 21), party: [], pendingCascade: null,
    battle: { combatants: [combattant('groupe', 'h', 5, h), combattant('ennemis', 'e', 5 + ecart, e)], order: ['h', 'e'], baseOrder: ['h', 'e'], turn: 0, round: 2, log: [], over: null, action: null, selectedSpellId: null, reachable: new Map(), acted: false, movementUsed: 0, movedPreAction: false } as never });
}
afterEach(() => { vi.restoreAllMocks(); });

describe('la Localisation déplacée (LDB 10 l.492)', () => {
  /** L'attaque de `h`, à `niveaux` du Talent, au dé `de` : `vise`, la Localisation déclarée avant le jet. */
  const frapper = (arme: Weapon, niveaux: number, de: number, vise: HitLocation | null = null) => {
    face(arme === ARC ? 6 : 1, { weapons: [arme], ...(niveaux ? porteur(VISEUR, niveaux) : {}) });
    openAttackCascade(banc.getState, banc.setState, { attackerId: 'h', targetId: 'e', location: vise, result: null }, fixtureText('Attaque'), 'action/attaquer');
    imposerLesD100(de, 95);
    lancerLAttaque(banc.getState());
    expect(attaqueEnCours(banc.getState())!.result!.attackerDetail!.roll).toBe(de);
    return fenetreDAttaque(banc.getState())!.localisationChoisie?.options.map((o) => o.valeur) ?? null;
  };
  const lieu = () => attaqueEnCours(banc.getState())!.result!.location;

  it.each([['à l’arc', ARC], ['à l’épée', EPEE]])('%s, le jet 43 inversé en 34 : ±10 par niveau', (_n, arme) => {
    expect([0, 1, 2].map((n) => frapper(arme, n, 43)?.slice().sort() ?? null)).toEqual([null, ['brasD', 'brasG'], ['brasD', 'brasG', 'corps']]);
  });

  it('la touche se porte où le porteur le choisit, et nulle part ailleurs', () => {
    frapper(ARC, 1, 43);
    const regler = (l: HitLocation) => { banc.getState().jetRegler('cascade', 'localisationChoisie', l, idDeLAttaque(banc.getState())); return lieu(); };
    const avant = lieu();
    expect([avant, regler('tete'), regler('brasG'), regler('brasD')]).toEqual(['brasD', 'brasD', 'brasG', 'brasD']);
  });

  it('rien à choisir quand le déplacement ne change rien, ni quand la Localisation est visée', () => {
    expect([frapper(ARC, 1, 6), frapper(ARC, 1, 43, 'tete')]).toEqual([null, null]);
  });
});

describe('l’adversaire sans mérite (LDB 10 l.611)', () => {
  const NOTABLE = { activeEffects: [{ label: 'Rang', bonus: 0, echelonMod: 1, duration: { scale: 'rounds' as const, left: 9 } }] };
  /** L'élan de `h` et de `e` après un Test opposé de Corps à corps que `h` remporte, ou perd. */
  const elans = (h: SurchargeDeCombattant, e: SurchargeDeCombattant, hGagne = true) => {
    face(1, h, e);
    const teste = { skill: { id: 'corps-a-corps', spec: 'base' } } as const;
    departagerLElan(banc.getState, { c: lui('h'), teste }, { c: lui('e'), teste }, { success: hGagne }, {});
    return [elanDe(lui('h')), elanDe(lui('e'))];
  };
  it('qui est d’un Échelon plus haut ne gagne pas d’Avantage à le battre ; son égal, si', () => {
    expect([elans(NOTABLE, porteur(HUMBLE)), elans({}, porteur(HUMBLE)), elans(NOTABLE, {})]).toEqual([[0, 0], [1, 0], [1, 0]]);
  });
  it('lui gagne le sien à battre un plus haut que lui', () => {
    expect(elans(NOTABLE, porteur(HUMBLE), false)).toEqual([0, 1]);
  });

  it.each([['un notable', NOTABLE, 0], ['un égal', {}, 1]])('le coup de %s qui le touche au Corps à corps', (_n, h, gain) => {
    face(1, h, porteur(HUMBLE));
    openAttackCascade(banc.getState, banc.setState, { attackerId: 'h', targetId: 'e', location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
    imposerLesD100(21, 95);
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    draineCascade(banc.getState);
    expect(lui('e').wounds.current, 'prémisse : il est touché').toBeLessThan(60);
    expect(elanDe(lui('h'))).toBe(gain);
  });
});

/** L'État tel que l'op le lit de sa donnée. */
const A_TERRE: string = 'a-terre';

describe('le bond selon la Force du coup (LDB 10 l.1053)', () => {
  /** Ce que le coup de `e`, de Force `force`, ajoute au Test de qui vient de tomber, l'État né de `source`. */
  const auTest = (force: number, source?: EffectSource): number => {
    face(1, porteur(BONDISSANT), { characteristics: { ...CHARS, force } });
    poserLEtat(lui('h'), A_TERRE, 1, CAT, { auteur: 'e', ...(source ? { source: { entite: source } } : {}) });
    const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    return (etape.mods ?? []).filter((m) => m.ref?.id !== 'a-terre').reduce((n, m) => n + m.value, 0);
  };
  it.each([[30, 0], [50, -20], [10, 20], [39, 0]])('un coup de Force %i contre une Endurance de 30 : %i au Test, en plus de ce que vaut À Terre', (force, mod) => {
    expect(auTest(force)).toBe(mod);
  });
  it('un Sort qui le jette à terre n’a pas de Force', () => {
    expect(auTest(50, { kind: 'sort', id: 'sommeil' })).toBe(0);
  });
});
