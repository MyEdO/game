/**
 * LES SORTS ET MIRACLES DU LIVRE DE BASE SELON LE CŒUR 5e, joués : chacun suit le livre de l'édition choisie. CRB 066 ; CRB 067 ; CRB 070 ;
 * CRB 071 ; CRB 072 ; CRB 073 ; CRB 074
 */
import { attaqueImposee } from '../engine/tourImpose';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PASSE } from './laissezPasser.testkit';
import { SANS_DEROUTE, JEU_DE_TEST_5E, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { collectRoundEndPsych } from './combat/psychologie';
import { effectiveSpellOf } from './combat/surincantation';
import { etapeDeProtection } from './combat/protection';
import { etatDeTourNeuf } from './combat/tour';
import { combatConditionCtx } from './combat/flowEval';
import { applyZoneCrossings } from './combatPlacement';
import { casesBarrees, discTiles } from './monde/zones';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { cibleImposee } from './refusDuTour';
import { relanceDOffice } from './relanceImposee';
import { voileDuLieu } from './meteoDuLieu';
import { emitCombatEvent } from './combatEvents';
import { effectiveArmourAt } from '../engine/characteristics';
import type { AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { drDesEffets, drPassifs } from '../engine/porteeDUnTest';
import { hasCondition } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { evalCondition } from '../engine/conditionsDuFlux';
import { opsRetenues } from '../engine/flowCore';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ensureDefaultLoadout, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lignesDeResistance } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { gardeParFM } from '../engine/ops/contexte';
import { overcastAxesFor } from '../engine/overcast';
import { effectivePsychTraits, sourceCombattant, vise } from '../engine/psychology';
import { testValue } from '../engine/skills';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';
import { poserLInventaire } from '../engine/items/pose';

afterEach(() => vi.restoreAllMocks());

type Coeur = '4e' | '5e';
const FM = 40;
const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), characteristics: { 'force-mentale': FM, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40 }, ...plus,
} as Partial<Combatant>);
/** Un adversaire hors de cause : le combat ne finit pas sans lui. */
const loin = () => pion('loin', 'ennemis', 29);
const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'groupe', 5, plus);

function ouvrir(coeur: Coeur, tous: Combatant[], enCombat = true): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE);
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1 }, gameTime: 720, enSceneDepuis: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.camp === 'groupe'),
    battle: enCombat ? { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
  return banc;
}
const lu = (b: Banc, id: string): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
const cat = (b: Banc) => b.getState().catalogue;
const sort = (b: Banc, id: string) => effectiveSpellOf({ spellId: id } as never, lu(b, 'mage'), cat(b))!;
interface Lancer { sur?: string[]; choix?: string; centre?: { x: number; y: number }; rayon?: number; dr?: number; de?: number }
/** `mage` lance `id`, réussi à `dr` DR, et joue ses étapes. */
function lancer(b: Banc, id: string, { sur = ['mage'], choix, centre, rayon = 2, dr = 0, de }: Lancer = {}): void {
  const auteur = lu(b, 'mage');
  const spell = effectiveSpellOf({ spellId: id, effetAuChoix: choix } as Parameters<typeof effectiveSpellOf>[0], auteur, cat(b))!;
  applyCast(b.getState, b.setState, PASSE, auteur, sur.map((x) => lu(b, x)), spell, jet(dr), false, undefined,
    centre ? { pose: { centre, cases: discTiles(centre, rayon), forme: { kind: 'disque', rayon } } } : {});
  draineCascade(b.getState, 200, (e) => (e.target != null ? de : undefined), (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
}
/** Le Round finit et le suivant s'ouvre, les dés de Test posés à `de`. */
const finDuRound = (b: Banc, de?: number): void => {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  advanceTurn(b.getState, b.setState);
  draineCascade(b.getState, 40, (e) => (e.target != null ? de : undefined));
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
};
const traits = (...ids: string[]) => ({ traits: ids.map((id) => ({ id })) }) as Partial<Combatant>;
const car = (characteristics: Record<string, number>, plus: Partial<Combatant> = {}) => ({ characteristics: { 'force-mentale': FM, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40, ...characteristics }, ...plus }) as Partial<Combatant>;
const perdues = (b: Banc, id: string) => 60 - lu(b, id).wounds.current;
const drDe = (b: Banc, id: string, ctx: Record<string, unknown>): number =>
  [...drDesEffets(lu(b, id), ctx as never, cat(b)), ...drPassifs(lu(b, id), ctx as never, cat(b))].reduce((s, l) => s + (l.dr ?? 0), 0);
const invoque = (b: Banc, creatureId: string) => b.getState().battle!.combatants.find((c) => c.creatureId === creatureId)!;
const lame = (plus: Partial<Weapon> = {}) => ({ label: 'Lame', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], matiere: 'metal', ...plus }) as unknown as Weapon;
/** `de` touche `sur` au corps, `lost` Blessures. */
const toucher = (b: Banc, de: string, sur: string, arme = lame(), lost = 3): void => {
  applyAttackResult(b.getState, b.setState, lu(b, de), lu(b, sur), arme, { hit: true, attackerRoll: 30, netSL: 3, location: 'corps', damage: 12, woundsLost: lost, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST } as AttackResult, { suite: { passe: PASSE } });
  draineCascade(b.getState, 60);
};

describe('ce que chaque édition donne à lire', () => {
  it.each([
    ['maudit', 'range', { value: { charOf: 'force-mentale' } }, { value: { charOf: 'initiative' } }],
    ['arme-enchantee', 'range', { kind: 'touch' }, { kind: 'distance', value: 1 }],
    ['mauvais-oeil', 'range', { value: { charOf: 'force-mentale' } }, { value: 10 }],
    ['destruction-de-demon-mineur', 'range', { value: { charOf: 'force-mentale' } }, { value: { bonusOf: 'force-mentale' } }],
    ['malediction-de-malchance', 'range', { unite: 'km' }, { unite: 'm', value: { charOf: 'force-mentale' } }],
    ['encalmine', 'range', { value: { bonusOf: 'initiative' } }, { value: { times: { of: { bonusOf: 'sociabilite' }, facteur: 1.609 } }, unite: 'km' }],
    ['vents-favorables', 'range', { value: { bonusOf: 'initiative' } }, { value: { times: { of: { bonusOf: 'initiative' }, facteur: 1.609 } }, unite: 'km' }],
    ['entraves-a-la-verite', 'range', { value: { charOf: 'sociabilite' } }, { value: { bonusOf: 'sociabilite' } }],
    ['bonne-volonte', 'duration', { kind: 'rounds' }, { kind: 'clock', unite: 'minutes', value: { bonusOf: 'force-mentale' } }],
    ['separer-les-branches', 'duration', { value: { charOf: 'force-mentale' } }, { value: { charOf: 'initiative' } }],
    ['malediction-de-malchance', 'duration', { unite: 'days' }, { unite: 'minutes' }],
    ['roi-de-la-nature', 'duration', { kind: 'rounds' }, { kind: 'clock', unite: 'minutes' }],
    ['trahison-de-tzeentch', 'duration', { value: { bonusOf: 'force-mentale' } }, { value: { bonusOf: 'intelligence' } }],
    ['trahison-de-tzeentch', 'target', { kind: 'count' }, { kind: 'area', metres: { bonusOf: 'initiative' } }],
    ['octogramme', 'target', { metres: { bonusOf: 'force-mentale' } }, { metres: { bonusOf: 'intelligence' } }],
  ] as const)('%s, %s', (id, champ, livreDeBase, coeur5e) => {
    const lire = (c: Coeur) => (sort(ouvrir(c, [mage()]), id) as unknown as Record<string, unknown>)[champ];
    expect(lire('4e')).toMatchObject(livreDeBase);
    expect(lire('5e')).toMatchObject(coeur5e);
  });
  it.each([
    ['mauvais-oeil', ['range', 'targets'], []], ['poussee', ['zone', 'option'], ['option']],
    ['octogramme', ['zone', 'duration'], ['duration']], ['comete-a-deux-queues', ['range'], ['range']],
  ] as const)('%s se surincante de %j au Livre de base, de %j au cœur 5e, où ses mesures sont au maximum', (id, livreDeBase, coeur5e) => {
    const axes = (c: Coeur) => { const b = ouvrir(c, [mage()]); return overcastAxesFor(sort(b, id), false, cat(b)); };
    expect([axes('4e'), axes('5e')]).toEqual([livreDeBase, coeur5e]);
  });
  it.each(['4e', '5e'] as const)('%s : Forêt d’épines et Sang de la Terre se lancent sur les mêmes sols (LDB 48 l.743, l.782 ; CRB 071 l.313, l.333)', (c) => {
    const sols = (id: string) => [...new Set([...opsRetenues(sort(ouvrir(c, [mage()]), id).conditionDeLancement, (n) => n.kind === 'terrain')].flatMap((n) => n.est as string[]))];
    expect(sols('foret-d-epines')).toEqual(sols('sang-de-la-terre'));
  });
  it('avec un bien de la cible, la Malédiction de malchance porte à BFM miles, en kilomètres (CRB 072 l.124)', () => {
    const { avecUnBienDeLaCible } = sort(ouvrir('5e', [mage()]), 'malediction-de-malchance') as unknown as { avecUnBienDeLaCible: { range: unknown } };
    expect(avecUnBienDeLaCible.range).toEqual({ kind: 'distance', value: { times: { of: { bonusOf: 'force-mentale' }, facteur: 1.609 } }, unite: 'km' });
  });
  it.each(['envol', 'pont'] as const)('%s ne se prolonge plus', (id) => {
    const plus = (c: Coeur) => (sort(ouvrir(c, [mage()]), id).duration as { plus?: boolean }).plus;
    expect([plus('4e'), plus('5e')]).toEqual([true, undefined]);
  });
  it.each([
    ['feux-follets', '"characteristic":"force-mentale","difficulty"'], ['seuil-du-portail', '"calme"'],
    ['mer-dechainee', '"athletisme"'], ['manifestation-de-demon-mineur', '"calme"'], ['sang-de-la-terre', '"ethere"'], ['enfants-de-rhya', '"fabrique"'], ['horreur-obsedante', '"familier-cree"'],
  ] as const)('%s se joue par %s en 5e seulement', (id, clause) => {
    const lit = (c: Coeur) => JSON.stringify(sort(ouvrir(c, [mage()]), id).effects).includes(clause);
    expect([lit('4e'), lit('5e')]).toEqual([false, true]);
  });
  it('Lumière se règle par la Force Mentale en 5e', () => {
    const lit = (c: Coeur) => { const b = ouvrir(c, [mage()]); return JSON.stringify(effectiveSpellOf({ spellId: 'lumiere', effetAuChoix: 'lanterne' } as never, lu(b, 'mage'), cat(b))!.effects); };
    expect([lit('4e').includes('"characteristic":"force-mentale"'), lit('5e').includes('"characteristic":"force-mentale"'), lit('4e').includes('"focalisation"')]).toEqual([false, true, true]);
  });
  it('Innocence immaculée remonte à une journée', () => {
    const ouverte = (c: Coeur, il: number) => {
      const b = ouvrir(c, [mage(), pion('h', 'groupe', 6, { derniereCorruption: 720 - il })]);
      return evalCondition(sort(b, 'innocence-immaculee').conditionDeLancement!, combatConditionCtx(lu(b, 'h'), { label: '', caster: lu(b, 'mage'), now: 720, catalogue: cat(b) }), cat(b));
    };
    expect([ouverte('4e', 120), ouverte('5e', 120), ouverte('5e', 1500)]).toEqual([false, true, false]);
  });
});

describe('Bénédictions', () => {
  it.each([['4e', undefined], ['5e', 'calme']] as const)('Bénédiction de Protection, %s : la garde demande %s', (c, skill) => {
    const b = ouvrir(c, [mage(), pion('e', 'ennemis', 6), loin()]);
    lancer(b, 'benediction-de-protection');
    expect(gardeParFM(lu(b, 'e'), lu(b, 'mage'), cat(b))?.skill?.id).toBe(skill);
    expect(gardeParFM(lu(b, 'mage'), lu(b, 'e'), cat(b))).toBeUndefined();
    expect(JSON.stringify(etapeDeProtection(b.getState, lu(b, 'e'), lu(b, 'mage'), {})).includes('"calme"')).toBe(skill === 'calme');
  });
  it('Bénédiction de Ténacité épargne Souillé', () => {
    const b = ouvrir('5e', [mage({ conditions: [{ id: 'besmirched', value: 1 }, { id: 'aveugle', value: 1 }] as never }), loin()]);
    lancer(b, 'benediction-de-tenacite');
    expect(lu(b, 'mage').conditions.map((x) => x.id)).toEqual(['besmirched']);
    lancer(b, 'benediction-de-tenacite');
    expect(lu(b, 'mage').conditions.map((x) => x.id)).toEqual(['besmirched']);
  });
});

describe('Magie mineure et Magie des Arcanes', () => {
  it('Choc sonne jusqu’à la fin du prochain Tour du lanceur (CRB 070 l.347)', () => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 6), loin()]);
    lancer(b, 'choc', { sur: ['e'] });
    expect([hasCondition(lu(b, 'e'), 'sonne'), lu(b, 'e').activeEffects?.map((x) => x.duration)]).toEqual([true, [{ scale: 'tours', par: 'mage', left: 2 }]]);
  });
  it.each([['moyenne', true], ['petite', true], ['grande', false]] as const)('Poussée renverse l’heurté de Taille %s : %s', (size, tombe) => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 6), pion('mur', 'ennemis', 7, { size }), loin()]);
    const avant = lu(b, 'mur').wounds.current;
    lancer(b, 'poussee', { sur: ['e'], centre: { x: 5, y: 5 } });
    expect([hasCondition(lu(b, 'e'), 'a-terre'), hasCondition(lu(b, 'mur'), 'a-terre'), lu(b, 'mur').wounds.current]).toEqual([true, tombe, avant]);
    expect(perdues(b, 'e')).toBeGreaterThan(0);
  });
});

describe('Bête, Cieux et Feu', () => {
  it('Vol du destin aveugle sous la nuée et frappe à la tête', () => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 9, { armour: { corps: 9, tete: 0, brasG: 9, brasD: 9, jambeG: 9, jambeD: 9 } as never }), loin()]);
    lancer(b, 'vol-du-destin', { centre: { x: 9, y: 5 } });
    expect([hasCondition(lu(b, 'e'), 'aveugle'), hasCondition(lu(b, 'mage'), 'aveugle')]).toEqual([true, false]);
    finDuRound(b);
    expect(perdues(b, 'e')).toBe(4);
  });
  it('Bouclier céruléen : 3 PA contre le métal, et 6 Dégâts à qui touche', () => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 6), loin()]);
    lancer(b, 'bouclier-ceruleen', { dr: 5 });
    const pa = (arme: Weapon) => effectiveArmourAt(lu(b, 'mage'), 'corps', cat(b), arme);
    expect([pa(lame()), pa(lame({ matiere: 'bois' as never })), pa(lame({ type: 'distance', matiere: 'bois' as never }))]).toEqual([3, 0, 3]);
    toucher(b, 'e', 'mage', lame({ matiere: 'bois' as never }));
    expect(perdues(b, 'e')).toBe(0);
    toucher(b, 'e', 'mage');
    expect(perdues(b, 'e')).toBe(3);
  });
  it('Couronne de flammes : +1 DR à canaliser et à incanter Aqshy seul', () => {
    const b = ouvrir('5e', [mage(), loin()]);
    lancer(b, 'couronne-de-flammes');
    const c = lu(b, 'mage');
    expect([skillDRBonus(c, { id: 'focalisation', spec: 'feu' } as never, { domaine: 'feu' } as never, cat(b)), skillDRBonus(c, { id: 'focalisation', spec: 'bete' } as never, { domaine: 'bete' } as never, cat(b))]).toEqual([1, 0]);
    expect([drDe(b, 'mage', { skill: { id: 'langue' }, contexte: 'incantation', domaine: 'feu' }), drDe(b, 'mage', { skill: { id: 'langue' }, contexte: 'incantation', domaine: 'bete' })]).toEqual([1, 0]);
  });
});

describe('Lumière, Mort et Ombres', () => {
  const demon = (endurance: number) => pion('d', 'ennemis', 7, car({ endurance }, { ...traits('demoniaque'), groups: ['demon'] as never }));
  it.each([[20, 'banni'], [40, 30], [79, 30], [80, 60]] as const)('Fauche-démon, Endurance %i contre Intelligence 40 : %s', (endurance, attendu) => {
    const b = ouvrir('5e', [mage(), demon(endurance), pion('temoin', 'ennemis', 9, { facing: 'O' } as never), loin()]);
    lancer(b, 'fauche-demon', { sur: ['d'] });
    const d = b.getState().battle!.combatants.find((c) => c.id === 'd');
    expect(!d || d.dead ? 'banni' : d.wounds.max).toBe(attendu);
    expect(!!d?.activeEffects?.some((e) => e.finDeRencontre)).toBe(attendu === 30);
  });
  it('Filet d’Amyntok cloue et sonne l’Intelligence du lanceur en Rounds', () => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 7, car({ intelligence: 10 })), pion('loup', 'ennemis', 8, traits('bestial')), loin()]);
    lancer(b, 'filet-d-amyntok', { sur: ['e'] });
    lancer(b, 'filet-d-amyntok', { sur: ['loup'] });
    for (let i = 0; i < 3; i++) finDuRound(b, 1);
    expect([hasCondition(lu(b, 'e'), 'sonne'), hasCondition(lu(b, 'loup'), 'sonne')]).toEqual([true, false]);
    finDuRound(b, 99); finDuRound(b, 1);
    expect(hasCondition(lu(b, 'e'), 'sonne')).toBe(false);
  });
  it.each([['mort-vivant', true], ['demoniaque', true], ['bestial', false]] as const)('Protection de Phâ, Trait %s : Brisé tant qu’il y est, %s', (trait, brise) => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 6, traits(trait)), loin()]);
    lancer(b, 'protection-de-pha', { centre: { x: 5, y: 5 } });
    expect(hasCondition(lu(b, 'e'), 'brise')).toBe(brise);
    const zone = b.getState().battle!.zones!.slice(-1)[0];
    expect([!!zone.noCorruption, casesBarrees([zone], { ...lu(b, 'e'), pos: { x: 20, y: 5 } }, [], b.getState().scene, cat(b)).length > 0]).toEqual([true, brise]);
  });
  it.each(['octogramme', 'sanctifier'] as const)('%s ferme son bord dans les deux sens à son Trait, sans regarder la Force Mentale', (id) => {
    const trait = id === 'octogramme' ? 'demoniaque' : 'mort-vivant';
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 20, car({ 'force-mentale': 99 }, traits(trait))), loin()]);
    lancer(b, id, { centre: { x: 6, y: 5 } });
    const zone = b.getState().battle!.zones!.slice(-1)[0];
    expect(zone.barriere).toEqual({ deuxSens: true });
    expect([casesBarrees([zone], lu(b, 'e'), [], b.getState().scene, cat(b)).length > 0, casesBarrees([zone], lu(b, 'loin'), [], b.getState().scene, cat(b)).length]).toEqual([true, 0]);
  });
  it('La faux de Shyish a les qualités de la hallebarde', () => {
    const b = ouvrir('5e', [mage(), loin()]);
    lancer(b, 'la-faux-de-shyish');
    const faux = lu(b, 'mage').weapons.find((w) => w.label === 'Faux de Shyish')!;
    expect(faux.qualities.map((q) => q.id).sort()).toEqual(['defensive', 'empaleuse', 'magique', 'taille']);
    expect(faux.damage).toMatchObject({ plusBF: true, flat: 8 }); // CRB 071 l.119
  });
  it('l’arme que Rhuin embrase ou que Myrmidia consacre est Dévastatrice et Magique (CRB 071 l.195 ; CRB 067 l.151)', () => {
    const atouts = (id: string, objet: string) => {
      const b = ouvrir('5e', [mage(), loin()]);
      poserLInventaire(lu(b, 'mage'), [itemFromTrappingById(objet, idsDeTest)!]);
      ensureDefaultLoadout(lu(b, 'mage'), cat(b));
      recomputeLoadout(lu(b, 'mage'), cat(b));
      lancer(b, id);
      return lu(b, 'mage').weapons[0].qualities.map((q) => q.id).filter((q) => ['magique', 'devastatrice', 'percutante'].includes(q)).sort();
    };
    expect([atouts('l-epee-ardente-de-rhuin', 'epee'), atouts('lance-de-myrmidia', 'lance')]).toEqual([['devastatrice', 'magique'], ['devastatrice', 'magique']]);
  });
  it('Feu de l’âme et Vaincre les impies visent orcs et gobelins, pas toute Peau-Verte (CRB 067 l.340, l.358)', () => {
    const vert = (id: string, x: number, ...groupes: string[]) => pion(id, 'ennemis', x, { groups: [...groupes, 'peau-verte'] as never });
    const b = ouvrir('5e', [mage(), vert('orc', 6, 'orcs'), vert('gob', 6, 'gobelins-et-snotlings'), vert('snot', 6, 'gobelins-et-snotlings', 'snotlings'), loin()]);
    lesDesA(5, 5, () => lancer(b, 'feu-de-l-ame', { sur: ['orc', 'gob', 'snot'], dr: 3 }));
    expect(['orc', 'gob', 'snot'].map((x) => perdues(b, x))).toEqual([8, 8, 5]);
    lancer(b, 'vaincre-les-impies');
    expect(['orc', 'gob', 'snot'].map((x) => effectivePsychTraits(lu(b, 'mage'), cat(b)).some((p) => p.type === 'haine' && vise(p.cible!, sourceCombattant(lu(b, x)), 'percu', lu(b, 'mage'), cat(b))))).toEqual([true, true, false]);
  });
  it('Destrier d’ombre : hors du soleil, ni Furtif ni Foulée ; ±2 DR au cavalier', () => {
    const b = ouvrir('5e', [mage(), loin()]);
    lancer(b, 'destrier-d-ombre');
    const cheval = invoque(b, 'cheval');
    const op = JSON.stringify(cheval.activeEffects);
    expect(['infravision', 'ethere', 'magique', 'insensible-a-la-douleur', 'furtif', 'foulee'].filter((t) => op.includes(`"id":"${t}"`))).toEqual(['infravision', 'ethere', 'magique', 'insensible-a-la-douleur']);
    expect(op).toContain('"amount":2,"when"');
  });
  it.each([true, false])('Destrier d’ombre, en combat %s : ses Traits lui viennent dès sa venue', (enCombat) => {
    const b = ouvrir('5e', enCombat ? [mage(), loin()] : [mage()], enCombat);
    lancer(b, 'destrier-d-ombre');
    const corps = enCombat ? invoque(b, 'cheval') : [...b.getState().pnjsHeberges, ...b.getState().fichesDesPnj].find(({ fiche }) => fiche.creatureId === 'cheval')?.fiche;
    expect(JSON.stringify(corps?.activeEffects ?? [])).toContain('"id":"ethere"');
  });
  it('Miasme mystifiant se dissipe sans sonner', () => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 9), loin()]);
    lancer(b, 'miasme-mystifiant', { sur: ['e'], centre: { x: 9, y: 5 } });
    expect(['aveugle', 'assourdi', 'extenue'].map((x) => stacks(lu(b, 'e'), x as never))).toEqual([1, 1, 1]);
    for (let i = 0; i < 5; i++) finDuRound(b, 99);
    expect(['aveugle', 'assourdi', 'extenue', 'sonne'].map((x) => stacks(lu(b, 'e'), x as never))).toEqual([0, 0, 0, 0]);
  });
});

describe('Magie naturelle et Sorcellerie', () => {
  it('Charme protecteur : +2 DR contre la magie et la Corruption', () => {
    const b = ouvrir('5e', [mage(), loin()]);
    lancer(b, 'charme-protecteur');
    expect(['magie', 'corruption', 'poison'].map((menace) => drDe(b, 'mage', { skill: { id: 'calme' }, menace }))).toEqual([2, 2, 0]);
  });
  it('Bonne volonté : +1 DR aux Tests de Sociabilité dans la zone', () => {
    const b = ouvrir('5e', [mage(), pion('h', 'groupe', 6), loin()]);
    lancer(b, 'bonne-volonte', { centre: { x: 5, y: 5 } });
    expect(['h', 'loin'].map((id) => drDe(b, id, { characteristic: 'sociabilite' }))).toEqual([1, 0]);
  });
  it.each([[1, 1], [99, 6]])('Douleur paralysante à la tête, Résistance au dé %i : %i Sonné, qui durent le temps du sort', (de, n) => {
    const b = ouvrir('5e', [mage(), pion('e', 'groupe', 9), loin()]);
    lancer(b, 'malediction-de-douleur-paralysante', { sur: ['e'], choix: 'tete', de });
    expect(stacks(lu(b, 'e'), 'sonne')).toBe(n);
    for (let i = 0; i < 5; i++) finDuRound(b, 99);
    expect(stacks(lu(b, 'e'), 'sonne')).toBe(0);
  });
  it('Douleur paralysante : au geste répété, la cible, et non le lanceur, résiste au coup à la tête', () => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 9), loin()]);
    lancer(b, 'malediction-de-douleur-paralysante', { sur: ['e'], choix: 'corps', de: 1 });
    donnerUnTourNeuf(b, 'mage');
    b.getState().jouerLeGesteOffert('mage', 'spells/malediction-de-douleur-paralysante', 'e');
    const vus: unknown[] = [];
    draineCascade(b.getState, 60, (e) => { if (e.target != null) vus.push([e.kind, e.actorId]); return e.target != null ? 1 : undefined; }, (e) => (e.options?.some((o) => o.key === 'tete') ? 'tete' : undefined));
    expect([stacks(lu(b, 'e'), 'sonne') > 0, stacks(lu(b, 'mage'), 'sonne')]).toEqual([true, 0]);
  });
  it.each([[0, 5, true], [0, 6, false], [1, 5, false]] as const)('Malédiction de malchance, %i Chance, dé %i : relancé %s', (fortune, de, relance) => {
    const b = ouvrir('5e', [mage(), pion('h', 'groupe', 9, { fortune }), loin()]);
    lancer(b, 'malediction-de-malchance', { sur: ['h'] });
    expect([relanceDOffice(b.getState(), 'h', de), relanceDOffice(b.getState(), 'mage', de)]).toEqual([relance, false]);
    expect(drDe(b, 'h', { skill: { id: 'calme' } })).toBe(-1);
  });
  it.each([[false, 1], [true, 6]] as const)('Malédiction de malchance posée %s : au premier dé de 5, la Résistance laisse %i Sonné', (maudite, n) => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 9), loin()]);
    if (maudite) lancer(b, 'malediction-de-malchance', { sur: ['e'] });
    imposerLesD100(5, 88);
    lancer(b, 'malediction-de-douleur-paralysante', { sur: ['e'], choix: 'tete' });
    expect(stacks(lu(b, 'e'), 'sonne')).toBe(n);
  });
  it.each([[0, 2, false], [5, 3, true]] as const)('Mauvais œil à %i DR : %i Exténué, Brisé %s, Peur 1', (dr, extenue, brise) => {
    const b = ouvrir('5e', [mage(car({ force: 90 }, { camp: 'ennemis' })), pion('e', 'groupe', 9)]);
    lancer(b, 'mauvais-oeil', { sur: ['e'], dr, de: 40 });
    expect([stacks(lu(b, 'e'), 'extenue'), hasCondition(lu(b, 'e'), 'brise')]).toEqual([extenue, brise]);
    expect(lu(b, 'e').psychState?.map((p) => [p.type, p.sourceId])).toEqual([['peur', 'mage']]);
  });
});

describe('Démonologie et Chaos', () => {
  it.each([['moyenne', 30, 4, true], ['moyenne', 30, 0, false], ['grande', 30, 4, false]] as const)('Destruction de démon mineur, Taille %s, Endurance %i, à %i DR : détruit %s', (size, endurance, dr, detruit) => {
    const b = ouvrir('5e', [mage(), pion('d', 'ennemis', 7, car({ endurance }, { ...traits('demoniaque'), size, groups: ['demon'] as never })), loin()]);
    lancer(b, 'destruction-de-demon-mineur', { sur: ['d'], dr, choix: 'force' });
    expect(!!lu(b, 'd').dead).toBe(detruit);
  });
  it('la cible imposée parmi les alliés prime celle parmi tous', () => {
    const porte = (parmi: 'tous' | 'allies') => ({ label: 'x', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'tourImpose', geste: 'attaquer', parmi }] });
    const c = pion('e', 'ennemis', 6, { activeEffects: [porte('tous'), porte('allies')] as never });
    expect(attaqueImposee(c, cat(ouvrir('5e', [mage()])))?.parmi).toBe('allies');
  });
  it.each([[99, 'h'], [1, undefined]] as const)('Trahison de Tzeentch, un Critique et un Calme au dé %i : sa cible imposée est %s', (de, cible) => {
    const b = ouvrir('5e', [mage(), pion('h', 'groupe', 12), pion('e', 'groupe', 9), loin()]);
    lancer(b, 'trahison-de-tzeentch', { sur: ['e'], centre: { x: 9, y: 5 } });
    const imposee = () => cibleImposee(b.getState(), () => voileDuLieu(b.getState(), lu(b, 'e')), lu(b, 'e'), cat(b))?.id;
    expect(imposee()).toBeUndefined();
    emitCombatEvent('onCrit', { get: b.getState, set: b.setState, battle: b.getState().battle, self: lu(b, 'e'), sink: () => {}, triggerCtx: { victim: lu(b, 'loin'), weapon: lame() } });
    draineCascade(b.getState, 60, () => de);
    expect(imposee()).toBe(cible);
    for (let i = 0; i < 2; i++) {
      finDuRound(b, 1);
      draineCascade(b.getState, 60, () => 1);
    }
    expect(imposee()).toBeUndefined();
  });
});

describe('Miracles', () => {
  it.each([['masque-mortuaire', ['e', 'nu']], ['couronne-de-flammes', ['nu']]] as const)('%s effraie %j', (id, effrayes) => {
    const immunise = (x: string, n: number, groupe: string) => pion(x, 'ennemis', n, { psychImmune: true, groups: [groupe] as never });
    const b = ouvrir('5e', [mage(), immunise('e', 9, 'mort-vivant'), immunise('d', 10, 'demon'), pion('nu', 'ennemis', 11)]);
    lancer(b, id);
    expect(['e', 'd', 'nu'].filter((x) => collectRoundEndPsych(b.getState, lu(b, x), 1).some((due) => due.kind === 'peur' && due.sourceId === 'mage'))).toEqual([...effrayes]);
  });
  it('Martyr : la Sociabilité du prêtre s’ajoute à son Endurance', () => {
    const prises = (c: Coeur) => {
      const b = ouvrir(c, [mage(car({ sociabilite: 60 })), pion('h', 'groupe', 6), pion('e', 'ennemis', 7), loin()]);
      lancer(b, 'martyr', { sur: ['h'] });
      toucher(b, 'e', 'h', lame(), 9);
      return [perdues(b, 'h'), perdues(b, 'mage')];
    };
    expect([prises('4e'), prises('5e')]).toEqual([[0, 6], [0, 3]]);
  });
  it('Secours de Rhya : +1 DR à qui n’a plus d’État', () => {
    const b = ouvrir('5e', [mage({ conditions: [{ id: 'aveugle', value: 1 }] as never }), loin()]);
    lancer(b, 'secours-de-rhya');
    expect([hasCondition(lu(b, 'mage'), 'aveugle'), drDe(b, 'mage', { skill: { id: 'calme' } })]).toEqual([false, 1]);
  });
  it.each([[['e', 'h'], ['e', 'h']], [['h'], ['mage']]] as const)('Comète à deux queues sur %j frappe %j', (dans, frappes) => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 12), pion('h', 'groupe', 13), loin()]);
    lancer(b, 'comete-a-deux-queues', { sur: [...dans], centre: { x: 12, y: 5 }, dr: 3 });
    expect(['mage', 'e', 'h'].filter((x) => perdues(b, x) > 0).sort()).toEqual([...frappes].sort());
    expect(perdues(b, frappes[0])).toBeGreaterThanOrEqual(4);
    expect(hasCondition(lu(b, frappes[0]), 'en-flammes')).toBe(true);
  });
  it('N’écoutez point la sorcière : −2 DR à tout Sort qui vise la zone', () => {
    const b = ouvrir('5e', [mage(), pion('h', 'groupe', 7), loin()]);
    lancer(b, 'n-ecoutez-point-la-sorciere');
    const dr = (id: string, vise: string) => lignesDeResistance([lu(b, vise)], sort(b, id) as never, cat(b)).reduce((s, l) => s + l.dr, 0);
    expect([dr('choc', 'h'), dr('envol', 'h'), dr('choc', 'mage'), dr('choc', 'loin')]).toEqual([-2, -2, -2, 0]);
  });
  it('Vaincre les impies ne prend que les alliés', () => {
    const b = ouvrir('5e', [mage(), pion('h', 'groupe', 6), pion('e', 'ennemis', 7)]);
    const { affects } = sort(b, 'vaincre-les-impies').target as unknown as { affects: never };
    expect(['mage', 'h', 'e'].filter((x) => evalCondition(affects, combatConditionCtx(lu(b, x), { label: '', caster: lu(b, 'mage'), now: 0, catalogue: cat(b) }), cat(b)))).toEqual(['mage', 'h']);
    lancer(b, 'vaincre-les-impies', { sur: ['h'] });
    expect(JSON.stringify(lu(b, 'h').activeEffects ?? []) + JSON.stringify(lu(b, 'h').traits)).toMatch(/chaos/);
  });
  it('Hurlement du loup : Capacité de Combat 45, Force Mentale 35', () => {
    const b = ouvrir('5e', [mage(), loin()]);
    lancer(b, 'hurlement-du-loup');
    const { characteristics, size, traits: siens } = invoque(b, 'loup');
    expect([characteristics['capacite-de-combat'], characteristics['force-mentale'], size, siens?.filter((t) => t.id === 'morsure').length]).toEqual([45, 35, 'grande', 1]);
  });
  it('Œil de l’aigle : Perception 55 et Vol 80', () => {
    const b = ouvrir('5e', [mage(), loin()]);
    lancer(b, 'oeil-de-l-aigle');
    const aigle = invoque(b, 'aigle-spectral');
    expect([testValue(aigle, { skill: { id: 'perception' } } as never), aigle.traits?.find((t) => t.id === 'vol')?.value]).toEqual([55, 80]);
  });
  it.each([['criminel', true], ['vivant', false]] as const)('Entraves à la vérité sur un %s : Empêtré %s jusqu’au bout, sans Péché', (groupe, empetre) => {
    const b = ouvrir('5e', [mage({ sinPoints: 0 }), pion('e', 'ennemis', 7, { groups: [groupe] as never }), loin()]);
    lancer(b, 'entraves-a-la-verite', { sur: ['e'] });
    finDuRound(b, 1);
    expect([hasCondition(lu(b, 'e'), 'empetre'), lu(b, 'mage').sinPoints ?? 0]).toEqual([empetre, 0]);
  });
});

describe('hors du Livre de base', () => {
  it.each([
    ['pieu-funeste-demons', 'demon', true], ['pieu-funeste-demons', 'mort-vivant', false],
    ['pieu-funeste-morts-vivants', 'mort-vivant', true], ['pieu-funeste-morts-vivants', 'demon', false],
  ] as const)('%s, un « %s » entre dans l’aire, son Test de Calme raté : Brisé %s (ADE3 56)', (id, groupe, brise) => {
    const b = ouvrir('4e', [mage(), pion('x', 'ennemis', 20, { groups: [groupe] as never }), loin()]);
    lancer(b, id, { centre: { x: 6, y: 5 }, rayon: 3 });
    imposerLesD100(99);
    applyZoneCrossings(b.getState, b.setState, lu(b, 'x'), { x: 20, y: 5 }, Array.from({ length: 14 }, (_x, i) => ({ x: 19 - i, y: 5 })));
    draineCascade(b.getState, 40);
    expect(hasCondition(lu(b, 'x'), 'brise')).toBe(brise);
  });
  it.each([[1, true], [99, false]] as const)('Pieu funeste : qui se remet de Brisé, au Test d’Intuition jeté %i, comprend %s (ADE3 56 l.35)', (de, compris) => {
    const b = ouvrir('4e', [mage(), pion('gob', 'ennemis', 20, { groups: ['peau-verte'] as never }), loin()]);
    lancer(b, 'pieu-funeste-peaux-vertes', { centre: { x: 6, y: 5 }, rayon: 3 });
    imposerLesD100(99);
    applyZoneCrossings(b.getState, b.setState, lu(b, 'gob'), { x: 20, y: 5 }, Array.from({ length: 14 }, (_x, i) => ({ x: 19 - i, y: 5 })));
    draineCascade(b.getState, 40);
    expect(hasCondition(lu(b, 'gob'), 'brise')).toBe(true);
    const dit = () => JSON.stringify([b.getState().journal, b.getState().battle!.log]).includes('"quoi":"sorts","nom":"gob","ids":["pieu-funeste-peaux-vertes"]');
    b.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'gob' ? { ...c, conditions: [] } : c)) } }));
    imposerLesD100(de);
    finDuRound(b, de);
    expect(dit()).toBe(compris);
  });
});
