/** Les runes naines de talisman et d'ingénierie, celles des objets nommés (LSS) et de Ghal-Maraz, sur la donnée du
 *  catalogue ; les auras, `runes-naines-auras.hors-store.test.ts`. DPG 34 l.175-437 ; LSS 05 l.49 ; EER 084 l.449-453 ; MyEdO/game#7464 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { bonus, effectiveChar } from '../engine/characteristics';
import { resolveMelee, resolveRanged } from '../engine/toucheResolue';
import { type AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { drDuPorteur } from '../engine/apportsDeLaFiche';
import { deDeLaPartie, deFixe, desEnSuite, desDe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { elanDe } from '../engine/elan';
import { setEngaged } from '../engine/engagement';
import { groupsFor } from '../engine/groups';
import { hydratePoste } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { fearSourceFor } from '../engine/psychology';
import { ligneDeRegle } from '../engine/reglesChiffrees';
import { hasQuality } from '../engine/qualities/dispatch';
import { traitSeesInDark } from '../engine/traits/dispatch';
import { fortuneMax } from '../engine/talentEffects';
import { montantDe, type Combatant, type HitLocation, type ItemInstance, type LigneDeModificateur, type Weapon } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { emitCombatEvent } from './combatEvents';
import { draineEtapes } from './cascade.testkit';
import { fireWakeTriggers } from './clockHooks';
import { applyAttackResult } from './combat/toucheDuCoup';
import { firedWeapon } from './combat/arme';
import type { BattleState } from './etatDeBataille';
import { leaveChef } from './monde/shipPostes';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuProcessus();
/** L'objet `id` du catalogue, gravé de `n` exemplaires de `rune` ; hors service sans `porte`. */
const grave = (id: string, rune?: string, porte = true, n = 1): ItemInstance => {
  const o = itemFromTrappingById(id, idsDeTest)!;
  return { ...o, uid: id, equipped: porte, qualities: [...o.qualities, ...(rune ? Array.from({ length: n }, () => ({ id: rune })) : [])] };
};
const heros = (items: ItemInstance[], reste: Partial<Combatant> = {}): Combatant => {
  const arme = items.find((i) => i.kind === 'melee' || i.kind === 'distance');
  const c = combattantDeTest({
    id: 'h', camp: 'groupe', pos: { x: 0, y: 0 }, characteristics: { 'capacite-de-combat': 60, 'capacite-de-tir': 60, endurance: 40 }, wounds: blessuresDeBase(20), items,
    loadouts: [{ id: 'main', main: arme?.uid }] as Combatant['loadouts'], activeLoadoutId: 'main', ...reste,
  });
  recomputeLoadout(c);
  return c;
};
const ennemi = (reste: Partial<Combatant> = {}): Combatant => heros([], { id: 'e', camp: 'ennemis', pos: { x: 1, y: 0 }, wounds: blessuresDeBase(60), ...reste });

function auCombat(combatants: Combatant[], de = 50, catalogue = cat): Banc {
  const banc = ouvrirLeBanc({ catalogue });
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: emptyScene('forge', 20, 4), party: combatants.filter((c) => c.camp === 'groupe'), journal: [], pendingCascade: null, suspendedCascades: [],
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as unknown as BattleState,
  });
  poserBattleRng(deDeLaPartie(deFixe(de)));
  return banc;
}
const lu = (banc: Banc, id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

const enMelee = (a: Combatant, c: Combatant, jet: number, location: HitLocation = 'corps'): AttackResult =>
  resolveMelee(a, c, a.weapons[0], desDe(desEnSuite([jet], { ensuite: 50 })), { defense: 'aucune', location }, cat);
const auTir = (a: Combatant, c: Combatant, arme: Weapon, jet: number): AttackResult =>
  resolveRanged(() => undefined, a, c, arme, desDe(desEnSuite([jet], { ensuite: 50 })), 4, 'corps', undefined, undefined, 2, false, undefined, { deFace: false }, cat);

/** Le coup `res` de `a` porté à `c` par `arme`, chaque dé de la suite tombé sur 5 : les étapes tirées, et la partie. */
function frapper(a: Combatant, c: Combatant, res: AttackResult, arme = a.weapons[0]) {
  const banc = auCombat([a, c], 5);
  applyAttackResult(banc.getState, banc.setState, a, c, arme, res, { suite: { passe: PASSE } });
  return { etapes: draineEtapes(banc.getState, 50, (e) => 5 * (e.de?.spec.n ?? 1)), banc };
}

describe('talismans : le porteur seul (DPG 34 l.175-261)', () => {
  it('Chance : +1 par rune au maximum de Chance tant que le talisman est porté (l.207)', () => {
    const chance = (porte: boolean, n: number) => fortuneMax(heros([grave('amulette', 'rune-de-chance', porte, n)], { fate: 2, fortune: 2 }), cat);
    expect([[true, 0], [true, 1], [true, 3], [false, 3]].map(([porte, n]) => chance(!!porte, Number(n)))).toEqual([2, 3, 5, 2]);
  });
  it('Rétablissement : le réveil rend le Bonus d’Endurance en Blessures, une fois par rune (l.213)', () => {
    const rendues = (porte: boolean, n: number) => {
      const banc = ouvrirLeBanc();
      banc.setState({ party: [heros([grave('amulette', 'rune-de-retablissement', porte, n)], { wounds: { ...blessuresDeBase(20), current: 5 } })] });
      fireWakeTriggers(banc.getState, banc.setState, banc.getState().party);
      return banc.getState().party[0].wounds.current - 5;
    };
    expect([rendues(true, 0), rendues(true, 1), rendues(true, 3), rendues(false, 3)]).toEqual([0, bonus(40), 3 * bonus(40), 0]);
  });
  it('Garde : −10 par rune aux attaques qui visent le porteur, en mêlée comme au tir (l.231)', () => {
    const [epeiste, archer] = [heros([grave('epee')], { id: 'e' }), heros([grave('arc')], { id: 'e' })];
    const cibles = (n: number) => {
      const c = heros([grave('amulette', 'rune-de-garde', true, n)]);
      return [
        resolveMelee(epeiste, c, epeiste.weapons[0], desDe(desEnSuite([12], { ensuite: 50 })), { defense: 'aucune' }, cat),
        resolveRanged(() => undefined, archer, c, archer.weapons[0], desDe(desEnSuite([12], { ensuite: 50 })), 4, undefined, undefined, undefined, 2, false, undefined, { deFace: false }, cat),
      ].map((r) => r.attackerDetail!.target);
    };
    const nu = cibles(0);
    expect([1, 3].map((n) => cibles(n).map((v, i) => v - nu[i]))).toEqual([[-10, -10], [-30, -30]]);
  });
  it('Dépit : qui blesse le porteur en mêlée subit 2d10 Dégâts, réduits par son Bonus d’Endurance ; ni au tir, ni sans Blessure (l.261)', () => {
    const DEPIT = 'rune-maitresse-de-depit';
    const subies = (arme: string, rune: string | undefined, blessures?: number) => {
      const a = ennemi({ items: [grave(arme)], loadouts: [{ id: 'main', main: arme }] as Combatant['loadouts'] });
      recomputeLoadout(a);
      const h = heros([grave('amulette', rune)], { wounds: blessuresDeBase(60) });
      const res = arme === 'arc' ? auTir(a, h, a.weapons[0], 12) : enMelee(a, h, 12);
      const { banc } = frapper(a, h, blessures === undefined ? res : { ...res, woundsLost: blessures });
      return 60 - lu(banc, 'e').wounds.current;
    };
    expect([subies('epee', DEPIT), subies('epee', undefined), subies('arc', DEPIT), subies('epee', DEPIT, 0)]).toEqual([10 - bonus(40), 0, 0, 0]);
  });
});

describe('talisman : Clairvoyance', () => {
  it('trois runes voient dans l’obscurité, deux non (DPG 34 l.183 ; atlas runes-naines)', () => {
    const voit = (n: number, porte = true) => traitSeesInDark(heros([grave('amulette', 'rune-de-clairvoyance', porte, n)]).traits, cat);
    expect([voit(2), voit(3), voit(3, false)]).toEqual([false, true, false]);
  });
});

describe('runes d’ingénierie : la pièce servie (DPG 34 l.363-389)', () => {
  /** Le chef de pièce d'une baliste gravée de `n` exemplaires de `rune`. */
  const chef = (rune: string, n: number): Combatant => {
    const poste = { ...hydratePoste({ engin: { id: 'baliste' }, side: 'tribord' }, 'poste', cat), crewIds: ['h'] };
    const c = heros([], { mannedPoste: { ...poste, item: { ...poste.item, qualities: [...poste.item.qualities, ...Array.from({ length: n }, () => ({ id: rune }))] } } });
    c.characteristics['capacite-de-tir'] = 10;
    return c;
  };
  const piece = (c: Combatant): Weapon => c.weapons.find((w) => w.uid === 'poste')!;
  const ecarts = (rune: string, lire: (c: Combatant) => number): number[] => [1, 3].map((n) => lire(chef(rune, n)) - lire(chef(rune, 0)));
  const loin = () => ennemi({ pos: { x: 4, y: 0 } });
  it('Précision : +10 par rune pour toucher (l.371)', () => {
    expect(ecarts('rune-de-precision', (c) => auTir(c, loin(), piece(c), 12).attackerDetail!.target)).toEqual([10, 30]);
  });
  it('Pénétration : +2 Dégâts par rune (l.389)', () => {
    expect(ecarts('rune-de-penetration', (c) => auTir(c, loin(), piece(c), 12).damage!)).toEqual([2, 6]);
  });
  it('Traque : +20 par rune pour toucher une cible qui vole, elle seule (l.401)', () => {
    const [vole, marche] = [{ traits: [{ id: 'vol', value: 40 }], flying: true }, {}].map((r) => (c: Combatant) => auTir(c, ennemi({ pos: { x: 4, y: 0 }, ...r }), piece(c), 12).attackerDetail!.target);
    expect([ecarts('rune-de-traque', vole), ecarts('rune-de-traque', marche)]).toEqual([[20, 60], [0, 0]]);
  });
  it('Embrasement : la cible touchée prend un État En flammes par rune (l.377)', () => {
    expect(ecarts('rune-d-embrasement', (c) => {
      const e = loin();
      const { banc } = frapper(c, e, auTir(c, e, piece(c), 12), piece(c));
      return lu(banc, 'e').conditions.find((x) => x.id === 'en-flammes')?.value ?? 0;
    })).toEqual([1, 3]);
  });
});

describe.each(['4e', '5e'] as const)('runes d’ingénierie : les servants, cœur %s', (coeur) => {
  const sous = catalogueAvec({}, { regles: {}, coeur });
  /** Un chef nain, un servant nain et un servant humain à la baliste gravée de `n` runes ; un nain à côté, un ennemi au loin. */
  const equipage = (rune: string, n: number): Banc => {
    const poste = { ...hydratePoste({ engin: { id: 'baliste' }, side: 'tribord' }, 'poste', sous), crewIds: ['h', 'nain', 'humain'] };
    const mannedPoste = { ...poste, item: { ...poste.item, qualities: [...poste.item.qualities, ...Array.from({ length: n }, () => ({ id: rune }))] } };
    const de = (id: string, x: number, groupe: string, reste: Partial<Combatant> = {}) => heros([], { id, pos: { x, y: 0 }, groups: [groupe], ...reste });
    const banc = auCombat([de('h', 0, 'nain', { mannedPoste }), de('nain', 1, 'nain', { mannedPoste }), de('humain', 2, 'humain', { mannedPoste }), de('voisin', 1, 'nain'), ennemi({ pos: { x: 9, y: 0 } })], 50, sous);
    emitCombatEvent('onCombatStart', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, audience: [...banc.getState().battle!.combatants], sink: () => {} });
    return banc;
  };
  const chacun = <T,>(banc: Banc, lire: (c: Combatant) => T): T[] => ['h', 'nain', 'humain', 'voisin'].map((id) => lire(lu(banc, id)));
  it('Inébranlable : un Avantage par rune aux nains servants au début du combat (DPG 34 l.407)', () => {
    const plafond = coeur === '4e' ? 3 : 1; // LDB 14 l.196 ; CRB 037 l.11
    expect([1, 2, 3].map((n) => chacun(equipage('rune-de-l-inebranlable', n), elanDe))).toEqual([1, 2, 3].map((n) => [Math.min(n, plafond), Math.min(n, plafond), 0, 0]));
  });
  it('Inébranlable : ces Avantages, eux seuls, se perdent à quitter la pièce ou à être Engagé (DPG 34 l.407)', () => {
    const banc = equipage('rune-de-l-inebranlable', 1);
    const b = banc.getState().battle!;
    const [h, nain] = [lu(banc, 'h'), lu(banc, 'nain')];
    setEngaged(nain, lu(banc, 'e'));
    expect([elanDe(nain), elanDe(h)]).toEqual([0, 1]);
    leaveChef(h, h.mannedPoste!, b.combatants, sous);
    expect([elanDe(h), h.elanDePoste]).toEqual([0, undefined]);
  });
  it('Vaillant : +10 en Force Mentale par rune aux nains servants (DPG 34 l.413)', () => {
    const fm = (n: number) => chacun(equipage('rune-du-vaillant', n), (c) => effectiveChar(c, 'force-mentale', sous));
    const nue = fm(0);
    expect([1, 2, 3].map((n) => fm(n).map((v, i) => v - nue[i]))).toEqual([[10, 10, 0, 0], [20, 20, 0, 0], [30, 30, 0, 0]]);
  });
  it('Défense : -30 au tir sur tout servant, un couvert plus léger compris ; rien en mêlée (DPG 34 l.419)', () => {
    const archer = heros([grave('arc')], { id: 'e', camp: 'ennemis', pos: { x: 9, y: 0 } });
    archer.characteristics['capacite-de-tir'] = 70;
    const couverts = (['moyenne', 'totale', 'couvert-ou-a-terre'] as const).flatMap((rangee) => ligneDeRegle('cible-sous-couverture', rangee, { canal: 'distance' }, sous) ?? []);
    const cibles = (rune: string, n: number, env: LigneDeModificateur[] = []) => chacun(equipage(rune, n), (c) => resolveRanged(() => undefined, archer, c, archer.weapons[0], desDe(desEnSuite([50], { ensuite: 50 })), 6, undefined, env, undefined, 2, false, undefined, { deFace: false }, sous).attackerDetail!.target);
    const DEFENSE = 'rune-maitresse-de-defense';
    const perte = (env?: LigneDeModificateur[]) => { const nu = cibles(DEFENSE, 0); return cibles(DEFENSE, 1, env).map((v, i) => v - nu[i]); };
    expect(perte()).toEqual([-30, -30, -30, 0]);
    // Un DR vaut 10 : au 5e, le couvert en retire un, et la rune le reste. CRB 024 l.60 ; CRB 036 l.159
    expect(couverts.map((l) => perte([l]))).toEqual(couverts.map((l) => ('dr' in l ? [-20, -20, -20, 0] : [-30, -30, -30, montantDe(l)])));
    expect(couverts).toHaveLength(coeur === '4e' ? 2 : 1);
    const epeiste = ennemi();
    const enMelee = (n: number) => chacun(equipage(DEFENSE, n), (c) => resolveMelee(epeiste, c, epeiste.weapons[0], desDe(desEnSuite([50], { ensuite: 50 })), { defense: 'aucune' }, sous).attackerDetail!.target);
    expect(enMelee(1)).toEqual(enMelee(0));
  });
});

describe('runes des objets nommés', () => {
  it('Skaldour : 4 Dégâts de moins à qui porte la pièce ; un coup à 0 Dégât ne blesse pas (LSS 05 l.53)', () => {
    const perdues = (rune: string | undefined, force: number, endurance = 0) => enMelee(
      heros([grave('epee')], { characteristics: { 'capacite-de-combat': 80, force } as Combatant['characteristics'] }),
      heros([grave('plastron-en-gromril', rune)], { id: 'e', characteristics: { endurance } as Combatant['characteristics'] }), 60, 'brasD').woundsLost!;
    const SKALDOUR = 'rune-maitresse-de-skaldour';
    expect(perdues(undefined, 60) - perdues(SKALDOUR, 60)).toBe(4);
    expect([perdues(undefined, 60, 99), perdues(SKALDOUR, 60, 99)]).toEqual([1, 1]);
    expect([perdues(undefined, 0), perdues(SKALDOUR, 0)]).toEqual([4, 0]);
  });
  it('Écrasement : les Blessures infligées doublent, plus quatre ; rien si le coup ne blesse pas (LSS 09 l.45)', () => {
    const perdues = (rune?: string, reste: Partial<Combatant> = {}) => enMelee(heros([grave('epee', rune)]), ennemi(reste), 12).woundsLost!;
    const ECRASEMENT = 'rune-maitresse-d-ecrasement';
    expect(perdues(ECRASEMENT)).toBe(2 * perdues() + 4);
    expect(perdues(ECRASEMENT, { inert: true })).toBe(0);
  });
  it('Préservation : sans Points faibles, un Coup Critique Empaleur n’ignore plus les PA (LSS 05 l.49)', () => {
    const perdues = (rune?: string) => enMelee(heros([grave('rapiere')]), heros([grave('plastron-en-gromril', rune)], { id: 'e' }), 11).woundsLost!;
    expect(perdues() - perdues('rune-de-preservation')).toBe(3);
  });
  const GHAL_MARAZ = 'ghal-maraz-regenere';
  it('Courage : +2 DR par rune au Calme contre la Peur et la Terreur, à qui tient le marteau (EER 084 l.452)', () => {
    const dr = (psych: string, arme = GHAL_MARAZ, rune?: string) => drDuPorteur(heros([grave(arme, rune)]), { teste: { skill: { id: 'calme' } }, contexte: 'psych', psych } as never, false, {}, cat)
      .toute.filter((m) => m.dr).map((m) => [m.ref?.id, m.dr]);
    const COURAGE = ['rune-de-courage', 2];
    expect([dr('peur'), dr('terreur'), dr('haine'), dr('peur', 'ghal-maraz'), dr('peur', GHAL_MARAZ, 'rune-de-courage')]).toEqual([[COURAGE], [COURAGE], [], [], [COURAGE, COURAGE]]);
  });
  it('Tuegobelin : l’arme est Percutante contre orc, gobelin, snotling ou hobgobelin, et contre eux seuls (EER 010 l.539)', () => {
    const arme = (id: string, groups: string[]) => {
      const [a, c] = [heros([grave(id)], { skills: ['base', 'deux-mains'].map((spec) => ({ id: 'corps-a-corps', spec, advances: 5 })) as Combatant['skills'] }), ennemi({ groups })];
      const banc = auCombat([a, c]);
      return hasQuality(firedWeapon(() => undefined, banc.getState().scene, a, c, a.weapons[0].uid, [a, c], undefined, undefined, cat), 'percutante', cat);
    };
    const BESTIAIRE = ['orc', 'gobelin', 'snotling', 'hobgobelin', 'troll', 'skaven'].map((id) => groupsFor({ creature: entreeDe('creatures', id, cat) }, cat));
    expect(BESTIAIRE.map((g) => arme('imitation-de-ghal-maraz', g))).toEqual([true, true, true, true, false, false]);
    expect(arme('ghal-maraz', BESTIAIRE[0])).toBe(true);
    expect(arme('epee', BESTIAIRE[0])).toBe(false);
  });
  it('Ghal-Maraz : les gobelins craignent son porteur, Peur 1 ; ni les orcs, ni les hobgobelins, ni l’imitation (EER 084 l.450 ; EER 010 l.539)', () => {
    const peur = (id: string, creatureId: string) => fearSourceFor(ennemi({ creatureId }), { genre: 'combattant', c: heros([grave(id)]) }, undefined, cat);
    expect(['gobelin', 'gobelin-de-la-nuit', 'gobelin-hcvm', 'orc', 'hobgobelin'].map((g) => peur('ghal-maraz', g)?.indice ?? 0)).toEqual([1, 1, 1, 0, 0]);
    expect([peur(GHAL_MARAZ, 'gobelin'), peur('imitation-de-ghal-maraz', 'gobelin')]).toEqual([{ kind: 'peur', indice: 1 }, null]);
  });
  it('Bris de crânes de Smednir : +40 au Coup Critique à la tête seule (EER 084 l.449)', () => {
    const severite = (lieu: HitLocation, arme = GHAL_MARAZ) => {
      const [a, c] = [heros([grave(arme)]), ennemi({ wounds: blessuresDeBase(200) })];
      const { etapes } = frapper(a, c, { ...enMelee(a, c, 11, lieu), critLocation: lieu });
      return etapes.find((e) => e.kind === 'deviation')!.table!.mod ?? 0;
    };
    expect([severite('tete'), severite('tete', 'epee'), severite('corps')]).toEqual([40, 0, 0]);
  });
});
