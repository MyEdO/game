/**
 * DES SORTS DES ARCHIVES, DE LA MER DES GRIFFES ET DU REIKLAND, joués : chacun fait ce que son livre annonce. ADE3 34 ; ADE3 47 ; ADE3 56 ;
 * ADE3 64 ; MDG 07-12 ; MDG 10 ; MDG 11 ; RM 48
 */
import { describe, expect, it } from 'vitest';
import { SANS_DEROUTE, JEU_DE_TEST_5E, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { structureCombatant } from '../engine/structures';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { draineCascade } from './cascade.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyCast } from './combat/resolutionDuSort';
import { castTargetBlock, refusDIncanter } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { etatDeTourNeuf } from './combat/tour';
import { combatConditionCtx } from './combat/flowEval';
import { avecLaPosition } from './compagnies';
import { type Scene } from './monde/scene';
import { discTiles } from './monde/zones';
import { ventSurLaCoque } from './conseilDeBord';
import { fireTriggers } from './declenchement';
import { carteEcrite } from './worldMap';
import { boireLEauDuBord, litresParTonneau } from '../engine/seaNavigation';
import { campOf } from '../engine/relations';
import { minutesDeCalendrier } from '../engine/clock';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { drDesEffets, drDesEtats, drPassifs } from '../engine/porteeDUnTest';
import { hasCondition } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { evalCondition } from '../engine/conditionsDuFlux';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { castBlockedBy, testDuLancement } from '../engine/canauxDeMagie';
import { lignesDuTestDeMagie } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { drDuPorteur } from '../engine/apportsDeLaFiche';
import { degatsReduits } from '../engine/mitigation';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { navalMoveMod, navalTestTypeDR } from '../engine/navalTraits';
import { applyOps } from '../engine/ops';
import { scoreDHumeur } from '../engine/seaVoyage';
import { testValue } from '../engine/skills';
import { tempsSuspendu } from '../engine/suspension';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { PASSE } from './laissezPasser.testkit';
import { resolveMeleePassive } from '../engine/attaqueSansOpposition';
import { emptyScene } from './monde/sceneNeuve';

type Coeur = '4e' | '5e';
const COEURS: Coeur[] = ['4e', '5e'];
const FM = 40;
const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), characteristics: { 'force-mentale': FM, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40 }, ...plus,
} as Partial<Combatant>);
const INVOCATION = [{ talentId: 'invocation', times: 1 }] as never;
/** Un adversaire hors de cause : le combat ne finit pas sans lui. */
const loin = () => pion('loin', 'ennemis', 29);
const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'groupe', 5, { talents: INVOCATION, ...plus });

function ouvrir(coeur: Coeur, tous: Combatant[], scene: Partial<Scene> = {}, enCombat = true): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE);
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  const order = tous.map((c) => c.id);
  banc.setState({
    enSceneDepuis: 0,
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1, ...scene }, gameTime: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.camp === 'groupe'),
    battle: enCombat ? { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
  return banc;
}
const lu = (b: Banc, id: string): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
const cat = (b: Banc) => b.getState().catalogue;
interface Lancer { sur?: (string | Combatant)[]; choix?: string; centre?: { x: number; y: number }; rayon?: number; dr?: number; option?: number; de?: number }
/** `mage` lance `id`, réussi à `dr` DR, et joue ses étapes. */
function lancer(b: Banc, id: string, { sur = ['mage'], choix, centre, rayon = 2, dr = 0, option, de }: Lancer = {}): void {
  const auteur = lu(b, 'mage');
  const spell = effectiveSpellOf({ spellId: id, effetAuChoix: choix } as Parameters<typeof effectiveSpellOf>[0], auteur, cat(b))!;
  const cibles = sur.map((x) => (typeof x === 'string' ? lu(b, x) : x));
  applyCast(b.getState, b.setState, PASSE, auteur, cibles, spell, jet(dr), false, undefined, {
    ...(option ? { drDOption: option } : {}),
    ...(centre ? { pose: { centre, cases: discTiles(centre, rayon), forme: { kind: 'disque', rayon } } } : {}),
  });
  draineCascade(b.getState, 200, (e) => (e.target != null ? de : undefined), (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
}
/** Le Round finit et le suivant s'ouvre, les dés de Test posés à `de`. */
const finDuRound = (b: Banc, de?: number, choix?: string): void => {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  advanceTurn(b.getState, b.setState);
  draineCascade(b.getState, 40, (e) => (e.target != null ? de : undefined), (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
};
const sort = (b: Banc, id: string) => effectiveSpellOf({ spellId: id } as never, lu(b, 'mage'), cat(b))!;
const refus = (b: Banc, id: string, sur = 'mage') => (refusDIncanter(b.getState(), lu(b, 'mage'), sort(b, id) as never) ?? castTargetBlock(b.getState, lu(b, 'mage'), sort(b, id) as never, lu(b, sur))?.refus)?.motif;
/** Le groupe se tient en un lieu dont la région est de `milieu`. */
const auSite = (b: Banc, milieu: string): void => {
  const id = 'site', provenanceDesMilieux = { maison: 'fixture' };
  const worldMap = carteEcrite({ id: 'carte', label: 'Carte', regions: [{ id, label: id, milieux: [milieu], provenanceDesMilieux }], places: [{ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, region: { id } }], routes: [] } as never);
  b.setState({ worldMap, ...avecLaPosition(b.getState(), { lieu: lieuDeTest(id) }) });
};
const traits = (...ids: string[]) => ({ traits: ids.map((id) => ({ id })) }) as Partial<Combatant>;
const effetsDe = (c: Combatant, id: string) => (c.activeEffects ?? []).filter((e) => e.sourceSpellId === id);

/** Les DR du Test réussi `ctx`. */
const drDe = (b: Banc, id: string, ctx: Record<string, unknown>): number => {
  const c = lu(b, id);
  return [...drDesEffets(c, ctx as never, cat(b)), ...drPassifs(c, ctx as never, cat(b)), ...drPassifs(c, ctx as never, cat(b), undefined, true)].reduce((s, l) => s + (l.dr ?? 0), 0);
};
/** Ceux de `ids` que la Cible en zone de `id` atteint. */
const atteints = (b: Banc, id: string, ids: string[]): string[] => {
  const { affects } = sort(b, id).target as unknown as { affects: never };
  return ids.filter((x) => evalCondition(affects, combatConditionCtx(lu(b, x), { label: '', caster: lu(b, 'mage'), now: 0, catalogue: cat(b) }), cat(b)));
};
const coque = (plus: Partial<Combatant> = {}) => combattantDeTest({ id: 'nef', label: 'nef', camp: 'ennemis', bodyShape: 'vehicule', creatureId: 'cogue', pos: { x: 9, y: 5 }, conditions: [], weapons: [], ...plus });
const passer = (b: Banc, minutes: number): void => { b.getState().avancerLeTemps(minutes); draineCascade(b.getState, 40); };
const chance = (b: Banc) => ['mage', 'h'].map((x) => lu(b, x).fortune ?? 0);

describe('Handrich', () => {
  it.each([[1, 'abondance', [-1]], [25, 'abondance', [-1]], [35, 'abondance', []], [1, 'penurie', [1]], [99, 'penurie', []]] as const)('L’offre et la demande, Ragot au dé %i, « %s »', (de, choix, crans) => {
    const b = ouvrir('4e', [mage()], {}, false);
    lancer(b, 'l-offre-et-la-demande', { choix, de });
    expect((lu(b, 'mage').activeEffects ?? []).flatMap((e) => e.disponibiliteAuTroc?.crans ?? [])).toEqual(crans);
  });
  it.each([[1, 200, 0, 'laisser', [1, 1]], [1, 200, 0, 'prendre', [0, 2]], [1, 200, 9, 'prendre', [2, 0]], [1, -200, 0, 'prendre', [2, 0]], [0, -200, 0, 'prendre', [1, 0]]] as const)('Revers de fortune, %i Chance, Sociabilité %i contre une Prière à %i DR, « %s »', (fortune, sociabilite, dr, choix, attendu) => {
    const b = ouvrir('4e', [mage({ fortune: 1 }), pion('h', 'groupe', 6, { fortune, characteristics: { sociabilite } as never })]);
    lancer(b, 'revers-de-fortune', { sur: ['h'], choix, dr, de: 40 });
    expect(chance(b)).toEqual(attendu);
  });
});

describe('Solkan', () => {
  it.each([[{ corruption: 1 }, true], [{ sinPoints: 1 }, true], [{}, false]] as const)('Pureté absolue brûle %o : %s', (plus, brule) => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 8, { corruption: 0, sinPoints: 0, ...plus } as never), loin()]);
    lancer(b, 'purete-absolue', { sur: ['e'] });
    expect(lu(b, 'e').wounds.current < 60).toBe(brule);
  });
  it('Lumière de stase suspend le temps et le tour, Round après Round, puis le rend', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 8, { conditions: [{ id: 'hemorragique', value: 1 }] as never }), loin()]);
    lancer(b, 'lumiere-de-stase', { sur: ['e'] });
    finDuRound(b); finDuRound(b);
    expect([tempsSuspendu(lu(b, 'e')), lu(b, 'e').wounds.current, hasCondition(lu(b, 'e'), 'hemorragique')]).toEqual([true, 60, true]);
    for (let i = 0; i < 4; i++) finDuRound(b);
    expect(tempsSuspendu(lu(b, 'e'))).toBe(false);
  });
  it('Apaiser les vents dissipe les Sorts en cours et ferme la magie', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 8), loin()]);
    lancer(b, 'revigorer', { sur: ['e'] });
    expect(effetsDe(lu(b, 'e'), 'revigorer').length).toBeGreaterThan(0);
    lancer(b, 'apaiser-les-vents', { sur: ['e'], centre: { x: 8, y: 5 } });
    expect([effetsDe(lu(b, 'e'), 'revigorer').length, !!castBlockedBy(lu(b, 'e'), 'langue', cat(b)), !!castBlockedBy(lu(b, 'loin'), 'langue', cat(b))]).toEqual([0, true, false]);
  });
});

describe('Myrmidia', () => {
  it('En Terrain Dangereux : l’allié ne reçoit aucun État Brisé, l’ennemi si (AA 40 l.57)', () => {
    const b = ouvrir('4e', [mage(), pion('a', 'groupe', 6), pion('e', 'ennemis', 7), loin()]);
    lancer(b, 'en-terrain-dangereux', { sur: atteints(b, 'en-terrain-dangereux', ['a', 'e']) });
    const brise = (id: string) => { applyOps(lu(b, id), [{ op: 'condition', id: { id: 'brise' } }, { op: 'condition', id: { id: 'sonne' } }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat(b) }); return [hasCondition(lu(b, id), 'brise'), hasCondition(lu(b, id), 'sonne')]; };
    expect(['a', 'e'].map(brise)).toEqual([[false, true], [true, true]]);
  });
});

describe('Rhya', () => {
  it('Exigence de Rhya laisse la prêtresse et les bêtes', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6), pion('loup', 'ennemis', 7, traits('bestial'))]);
    expect([atteints(b, 'exigence-de-rhya', ['h', 'loup']), sort(b, 'exigence-de-rhya').target]).toEqual([['h'], expect.objectContaining({ excludesCaster: true })]);
  });
  it.each([[720, 599, 1], [1380, 359, 1]])('Domination de Rhya : né à la minute %i, l’esprit sert jusqu’au prochain lever ou coucher', (gameTime, avant, restants) => {
    const b = ouvrir('4e', [mage()], {}, false);
    b.setState({ gameTime });
    lancer(b, 'domination-de-rhya');
    const esprits = () => b.getState().fichesDesPnj.filter(({ fiche }) => fiche.creatureId === 'esprit-des-bois' && !fiche.dead).length;
    passer(b, avant);
    expect(esprits()).toBe(restants);
    passer(b, 2);
    expect(esprits()).toBe(0);
  });
  it('Troupeau de Rhya soumet les animaux domestiques seuls', () => {
    const b = ouvrir('4e', [mage(), pion('boeuf', 'ennemis', 8, { groups: ['animaux-domestiques'] as never }), pion('e', 'ennemis', 9), loin()]);
    expect(atteints(b, 'troupeau-de-rhya', ['boeuf', 'e'])).toEqual(['boeuf']);
    lancer(b, 'troupeau-de-rhya', { sur: ['boeuf'] });
    expect([campOf(lu(b, 'boeuf')), campOf(lu(b, 'e'))]).toEqual(['groupe', 'ennemis']);
  });
  it.each([[1, [], true], [99, [], false], [1, ['corruption'], false]] as const)('Apprivoisement de Rhya, Emprise au dé %i, Traits %j : docile %s', (de, plus, docile) => {
    const b = ouvrir('4e', [mage(), pion('loup', 'ennemis', 6, { ...traits('bestial', ...plus), groups: ['bete', 'animaux-sauvages'] as never }), loin()]);
    lancer(b, 'apprivoisement-de-rhya', { sur: ['loup'], de });
    expect((lu(b, 'loup').activeEffects ?? []).some((e) => e.passive?.some((o) => o.op === 'restriction'))).toBe(docile);
  });
  it('Apprivoisement : la docilité cesse au coucher du soleil', () => {
    const b = ouvrir('4e', [mage({ ...traits('bestial'), groups: ['bete', 'animaux-sauvages'] as never })], {}, false);
    lancer(b, 'apprivoisement-de-rhya', { de: 1 });
    passer(b, 599);
    expect(effetsDe(lu(b, 'mage'), 'apprivoisement-de-rhya').length).toBeGreaterThan(0);
    passer(b, 2);
    expect(effetsDe(lu(b, 'mage'), 'apprivoisement-de-rhya')).toEqual([]);
  });
  it('Rage de Rhya ne s’invoque qu’en un lieu habité', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    auSite(b, 'foret');
    expect(refus(b, 'rage-de-rhya')).toBe('conditionDeLancement');
    auSite(b, 'village');
    expect(refus(b, 'rage-de-rhya')).toBeUndefined();
  });
});

describe('Magie naturelle', () => {
  it.each([['ethere', 6], ['corruption', 6], ['bestial', 0]])('Dague de l’Art contre le Trait %s : %i Dégâts de plus', (t, plus) => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 6, traits(t)), loin()]);
    lancer(b, 'dague-de-l-art');
    const dague = lu(b, 'mage').weapons.find((w) => w.uid?.startsWith('conjure-'))!;
    const degats = (sur: string) => resolveMeleePassive(lu(b, 'mage'), lu(b, sur), dague, { roll: 41, target: 90, success: verdictFixe(true), sl: drFixe(2), isDouble: false }, { catalogue: cat(b) }).damage!;
    expect(degats('e') - degats('loin')).toBe(plus);
  });
  it.each([['pieu-funeste', 'homme-bete'], ['pieu-funeste-demons', 'demon'], ['pieu-funeste-peaux-vertes', 'peau-verte'], ['pieu-funeste-ogres', 'ogre'], ['pieu-funeste-fimirs', 'fimir'], ['pieu-funeste-trolls', 'trolls'], ['pieu-funeste-morts-vivants', 'mort-vivant']])('%s : le type se fixe à l’apprentissage, et le pieu garde contre le seul Groupe %s, 100 mètres, un mois (ADE3 56 l.29-31)', (id, groupe) => {
    const b = ouvrir('4e', [mage(), pion('gob', 'ennemis', 20, { groups: [groupe] as never }), pion('e', 'ennemis', 21, { groups: [groupe === 'peau-verte' ? 'ogre' : 'peau-verte'] as never })]);
    lancer(b, id, { centre: { x: 6, y: 5 }, rayon: 3 });
    const [zone] = b.getState().battle!.zones!;
    const vise = (id: string) => evalCondition(zone.qui as never, combatConditionCtx(lu(b, id), { label: '', caster: lu(b, 'mage'), now: 0, catalogue: cat(b) }), cat(b));
    expect([vise('gob'), vise('e'), zone.franchit]).toEqual([true, false, 'entree']);
    expect([sort(b, id).effects?.kind, sort(b, id).target, sort(b, id).duration]).toEqual(['effet', { kind: 'area', span: 'radius', metres: 100 }, { kind: 'clock', value: 1, unite: 'months' }]);
  });
  it.each(COEURS)('Revigorer ôte le malus d’Exténué sans ôter l’État (%s)', (c) => {
    const b = ouvrir(c, [mage(), pion('h', 'groupe', 6, { conditions: [{ id: 'extenue', value: 2 }] as never })]);
    const calme = () => testValue(lu(b, 'h'), { skill: { id: 'calme' } } as never, undefined, cat(b)) + 10 * drDesEtats(lu(b, 'h'), { skill: { id: 'calme' } }, cat(b)).reduce((s, l) => s + l.dr, 0);
    const avant = calme();
    lancer(b, 'revigorer', { sur: ['h'] });
    expect([calme() > avant, stacks(lu(b, 'h'), 'extenue')]).toEqual([true, 2]);
  });
  it('Lien d’amour attache à la personne choisie, jusqu’à minuit', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6), pion('x', 'groupe', 7)], {}, false);
    lancer(b, 'lien-d-amour', { sur: ['h'] });
    const amour = () => (lu(b, 'h').psychTraits ?? []).filter((t) => t.type === 'amour').length;
    expect(amour()).toBe(1);
    passer(b, 719);
    expect(amour()).toBe(1);
    passer(b, 2);
    expect(amour()).toBe(0);
  });
  it('Bourse de protection : la magie, la peur des morts-vivants, la maladie et le poison, 1 semaine + 1 par DR', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6)], {}, false);
    const poison = () => testValue(lu(b, 'h'), { skill: { id: 'resistance' }, menace: 'poison' } as never, undefined, cat(b));
    const nu = poison();
    lancer(b, 'bourse-de-protection', { sur: ['h'], dr: 2 });
    const peur = (g: string) => drDe(b, 'h', { skill: { id: 'calme' }, contexte: 'psych', psych: 'peur', psychGroups: [g] });
    expect([drDe(b, 'h', { skill: { id: 'calme' }, menace: 'magie' }), drDe(b, 'h', { skill: { id: 'calme' } }), peur('mort-vivant'), peur('bete'), poison() - nu]).toEqual([1, 0, 1, 0, 10]);
    expect(effetsDe(lu(b, 'h'), 'bourse-de-protection')[0].duration).toEqual({ scale: 'clock', until: 720 + minutesDeCalendrier(720, 'weeks', 3, cat(b)) });
  });
  it('Pas voilé : +2 DR à la Discrétion envers un démon ou un esprit seuls', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    lancer(b, 'pas-voile');
    const face = (g: string) => drDe(b, 'mage', { skill: { id: 'discretion' }, vsGroups: [g] });
    expect([face('demon'), face('morts-vivants-etheres'), face('humain')]).toEqual([2, 2, 0]);
  });
  it.each([['ruine', -2], ['peste', -2], ['ruse', -2], ['necromancie', -2], ['feu', 0]])('Garde du wyrd, Domaine %s : %i DR', (domaine, dr) => {
    const b = ouvrir('4e', [mage({ characteristics: { 'force-mentale': 200 } as never }), pion('e', 'ennemis', 6, { characteristics: { 'force-mentale': 1 } as never }), loin()]);
    lancer(b, 'garde-du-wyrd', { sur: ['e'], de: 10 });
    expect(['langue', 'focalisation'].map((id) => skillDRBonus(lu(b, 'e'), id === 'langue' ? { id, spec: 'magick' } : { id }, { domaine }, cat(b)))).toEqual([dr, dr]);
  });
  it.each([['4e', -2], ['5e', -2]] as const)('Garde du wyrd ôte 2 DR à qui lance ou focalise un Sort du Chaos sans Domaine, pas un autre Sort (ADE3 56 l.167, cœur %s)', (coeur, dr) => {
    const b = ouvrir(coeur, [mage({ characteristics: { 'force-mentale': 200 } as never }), pion('e', 'ennemis', 6, { characteristics: { 'force-mentale': 1 } as never }), loin()]);
    const malus = (id: string) => {
      const e = lu(b, 'e'), spell = entreeDe('spells', id, cat(b))! as never;
      return drDuPorteur(e, { ...testDuLancement(e, spell, cat(b)), composeSonDR: undefined }, false, {}, cat(b)).toute.reduce((n, l) => n + l.dr, 0);
    };
    const avant = ['obsession', 'alerte'].map(malus);
    lancer(b, 'garde-du-wyrd', { sur: ['e'], de: 10 });
    expect(['obsession', 'alerte'].map((id, i) => malus(id) - avant[i])).toEqual([dr, 0]);
    expect(['obsession', 'alerte'].map((id) => lignesDuTestDeMagie(lu(b, 'e'), 'focalisation', 'porteur', { spell: entreeDe('spells', id, cat(b)) as never, env: {} }, cat(b)).reduce((n, l) => n + l.dr, 0))).toEqual([coeur === '4e' ? dr : 0, 0]);
  });
  it('Malveillance attire parfois un esprit malveillant, hostile au groupe', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 6)]);
    const esprits = () => b.getState().battle!.combatants.filter((c) => c.creatureId === 'fantome');
    for (let i = 0; i < 12 && !esprits().length; i++) lancer(b, 'malveillance', { sur: ['e'] });
    expect(esprits().map(campOf)).toEqual(['ennemis']);
  });
  it('Fertilité garantit la récolte du lieu', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    auSite(b, 'village');
    lancer(b, 'fertilite');
    expect(b.getState().etatsPosesDesLieux[lieuDeTest('site')]).toMatchObject({ garantie: expect.any(Number) });
  });
});

describe('les navires', () => {
  const enMer = (plus: Partial<Combatant> = {}, ...autres: Combatant[]) => ouvrir('4e', [mage(), coque(plus), loin(), ...autres]);
  const manoeuvre = (b: Banc) => navalTestTypeDR(lu(b, 'nef'), 'manoeuvre', cat(b));
  const allure = (b: Banc) => navalMoveMod(lu(b, 'nef'), cat(b));
  it.each([['contre-courants', -1, -1], ['bourbier-vivant', -2, -3]])('%s : %i M, %i DR à la manœuvre', (id, m, dr) => {
    const b = enMer();
    const avant = [allure(b), manoeuvre(b)];
    expect(refus(b, id, 'loin')).toBeDefined();
    lancer(b, id, { sur: ['nef'] });
    expect([allure(b) - avant[0], manoeuvre(b) - avant[1]]).toEqual([m, dr]);
  });
  it('Que d’eau, que d’eau remplit les tonneaux vidés, jamais au-delà (MDG 11 l.39)', () => {
    const b = enMer(), eau = () => b.getState().vessel!.waterLitres;
    b.setState((s) => ({ vessel: { ...s.vessel, uid: 'nef', label: 'nef', vehicleId: 'cogue', jauges: {}, ...boireLEauDuBord({ waterLitres: 7 * litresParTonneau(s.catalogue) }, 800, s.catalogue) } as never }));
    const bue = eau();
    expect(refus(b, 'que-d-eau-que-d-eau', 'loin')).toBeDefined();
    for (const _fois of [1, 2]) lancer(b, 'que-d-eau-que-d-eau', { sur: ['nef'] });
    expect([bue, eau()]).toEqual([215, 1015]);
  });
  it('Solution de tir optimal : +1 DR aux canons, pas à la manœuvre', () => {
    const b = enMer();
    const avant = navalTestTypeDR(lu(b, 'nef'), 'batterie', cat(b));
    lancer(b, 'solution-de-tir-optimal-de-niezlib', { sur: ['nef'] });
    expect([navalTestTypeDR(lu(b, 'nef'), 'batterie', cat(b)) - avant, manoeuvre(b)]).toEqual([1, 0]);
  });
  it.each([[0, 'conditionDeLancement', 0], [2, undefined, 4]])('Sacrifice à Stromfels double %i Voie d’eau', (n, motif, apres) => {
    const b = enMer({ conditions: n ? [{ id: 'voie-d-eau', value: n }] as never : [] });
    expect(refus(b, 'sacrifice-a-stromfels', 'nef')).toBe(motif);
    if (motif) return;
    lancer(b, 'sacrifice-a-stromfels', { sur: ['nef'] });
    expect(stacks(lu(b, 'nef'), 'voie-d-eau')).toBe(apres);
  });
  it('Vents de tempête et Mer d’huile changent le vent de la coque', () => {
    const vents = (['vents-de-tempete', 'mer-d-huile'] as const).map((id) => { const b = enMer(); const avant = ventSurLaCoque(b.getState(), lu(b, 'nef')); lancer(b, id, { sur: ['nef'] }); return [avant, ventSurLaCoque(b.getState(), lu(b, 'nef'))]; });
    for (const [avant, apres] of vents) expect(apres).not.toEqual(avant);
    expect(atteints(enMer(), 'mer-d-huile', ['nef', 'loin'])).toEqual(['nef']);
  });
  it('Malédiction de la mer : 2 Dégâts de plus aux coups que reçoit l’équipage impie, à bord seulement', () => {
    const marin = (id: string, x: number, groupes: string[]) => pion(id, 'ennemis', x, { groups: groupes as never });
    const b = enMer({}, marin('gob', 9, ['gobelins-et-snotlings', 'peau-verte']), marin('snot', 9, ['gobelins-et-snotlings', 'snotlings', 'peau-verte']), marin('pie', 9, ['humain']), marin('aterre', 25, ['gobelins-et-snotlings', 'peau-verte']));
    lancer(b, 'malediction-de-la-mer', { sur: ['nef'] });
    const subis = (id: string) => degatsReduits(lu(b, id), 10, { types: [], magique: false, provenance: 'melee' }, cat(b)).degats;
    expect(['gob', 'snot', 'pie', 'aterre'].map(subis)).toEqual([12, 10, 10, 10]); // MDG 50 l.49
  });
  it('Bénédiction de l’albatros : la coque ne naufrage plus, et l’albatros vole au camp du prêtre', () => {
    const b = enMer();
    lancer(b, 'benediction-de-l-albatros', { sur: ['nef'] });
    const oiseau = b.getState().battle!.combatants.find((c) => c.creatureId === 'albatros-de-manann')!;
    expect([campOf(oiseau), oiseau.wounds.max, oiseau.size]).toEqual(['groupe', 3, 'petite']);
    applyOps(lu(b, 'nef'), [{ op: 'condition', id: { id: 'naufrage' } }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat(b) });
    expect(hasCondition(lu(b, 'nef'), 'naufrage')).toBe(false);
  });
  it('Navigation bénie élève l’Humeur de Manann de 2d10', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    b.setState({ vessel: { uid: 'n', vehicleId: 'cogue', jauges: moralDeTest(), crew: [] } as never, travelPlan: { vehicle: coque({ camp: 'groupe' }) } as never });
    lancer(b, 'navigation-benie', { sur: [b.getState().travelPlan!.vehicle!] });
    const score = scoreDHumeur(b.getState().vessel!.jauges, cat(b));
    expect([score >= 2, score <= 20]).toEqual([true, true]);
  });
  it.each([['aquatique', undefined], ['creature-marine', undefined], ['bestial', 'conditionDeLancement']])('Repousser une créature marine, Trait %s : %s', (t, motif) => {
    const b = ouvrir('4e', [mage(), pion('k', 'ennemis', 8, traits(t)), loin()]);
    expect(refus(b, 'repousser-une-creature-marine', 'k')).toBe(motif);
  });
  it.each(['onWoundLoss', 'onGainCondition'] as const)('la créature marine repoussée n’attaque plus, jusqu’à ce qu’on lui nuise (%s)', (trigger) => {
    const b = ouvrir('4e', [mage(), pion('k', 'ennemis', 8, traits('aquatique')), loin()]);
    lancer(b, 'repousser-une-creature-marine', { sur: ['k'] });
    expect(effetsDe(lu(b, 'k'), 'repousser-une-creature-marine').length).toBeGreaterThan(0);
    applyOps(lu(b, 'k'), [trigger === 'onWoundLoss' ? { op: 'wounds', amount: 2, ignoreTB: true, ignoreAP: true } : { op: 'condition', id: { id: 'aveugle' } }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat(b) });
    fireTriggers(b.getState, lu(b, 'k'), trigger, { set: b.setState });
    expect(effetsDe(lu(b, 'k'), 'repousser-une-creature-marine')).toEqual([]);
  });
  it('Flairer le sang : +40 en Pistage sur la piste d’un blessé, nulle autre', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    const piste = (contexte?: string) => testValue(lu(b, 'mage'), { skill: { id: 'pistage' }, ...(contexte ? { contexte } : {}) } as never, undefined, cat(b));
    const nu = piste('pisteDeBlesse');
    lancer(b, 'flairer-le-sang');
    expect([piste('pisteDeBlesse') - nu, piste() - nu]).toEqual([40, 0]);
  });
  it('Lame de fond inflige 15 Dégâts, près de l’eau seulement', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 8), loin()]);
    auSite(b, 'desert');
    expect(refus(b, 'lame-de-fond', 'e')).toBe('conditionDeLancement');
    auSite(b, 'mer');
    expect(refus(b, 'lame-de-fond', 'e')).toBeUndefined();
    lancer(b, 'lame-de-fond', { sur: ['e'] });
    expect(60 - lu(b, 'e').wounds.current).toBe(12);
  });
  it('Lame de fond s’abat sur un bateau, comme sur un ouvrage de la rive (MDG 53 l.42)', () => {
    const mur = structureCombatant(entreeDe('structures', 'porte', catalogueDuBanc(SANS_DEROUTE))!, 'phare', catalogueDuBanc(SANS_DEROUTE));
    const b = enMer({}, { ...mur, pos: { x: 8, y: 5 }, structureEdge: { x: 8, y: 5, side: 'E', z: 0 } } as Combatant);
    auSite(b, 'mer');
    const avant = lu(b, 'nef').wounds.current;
    expect(refus(b, 'lame-de-fond', 'nef')).toBeUndefined();
    lancer(b, 'lame-de-fond', { sur: ['nef'] });
    expect(refus(b, 'lame-de-fond', 'phare')).toBeUndefined();
    lancer(b, 'lame-de-fond', { sur: ['phare'] });
    expect(lu(b, 'phare').wounds.max - lu(b, 'phare').wounds.current).toBeGreaterThan(0);
    expect(avant - lu(b, 'nef').wounds.current).toBe(12);
  });
});
