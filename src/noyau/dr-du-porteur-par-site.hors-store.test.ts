/**
 * Le DR du porteur d'un jet, compté une fois à chaque porte de son dé (jeté, forcé, choisi, inversé, relancé) et dans ses
 * chances, son Talent à Condition compris. LDB 10 l.19 ; LDB 12 l.42 ; LDB 17 l.68 ; CRB 024 l.50-63
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deFixe } from '../engine/dice.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { armourCastDRPenalty, castingValue, focalisationValue, incantationArcane } from '../engine/magic';
import { cibleDe, cibleDuTest, estJete, jeterLeDe } from '../engine/tests';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items';
import type { Combatant, Weapon } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuBanc, catalogueDuJeu5e, JEU_DE_TEST, JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { MELEE } from './combatDeTest.testkit';
import { runFlow } from './combatEffects';
import { ouvrirLaDefense } from './defenseReactive.testkit';
import { frequenceDuDe } from './frequenceDuDe.testkit';
import { hitProbability } from './monde/aiSpellValue';
import { testFlow } from './monde/flow';
import { emptyScene } from './monde/scene';
import { fleeBackstab } from './pendings';
import { candidatsDuTest, monoStep, openSequence } from './rollSeam';
import { flowStakeRef } from '../data';
import { jetsEnVue } from './jetsEnVue';
import { dataLabel } from '../data/schemas/dataLabel';
import { chancesDuJet } from './soldeDuJet';
import { rollCrewRole } from '../engine/crewMorale';
import { forceCrewRole } from './shipManeuver';
import { tableTotale } from '../lib/tableTotale';
import { PASSE } from './laissezPasser.testkit';

type Coeur = '4e' | '5e';
const JEU: Record<Coeur, Catalogue> = { '4e': catalogueDuBanc(), '5e': catalogueDuJeu5e() };
const ARME: Weapon = { ...MELEE, uid: 'lame' };
const effet = (id: string, bonus: number): Partial<Combatant> => ({ activeEffects: [{ label: 'DR', bonus: 0, duration: { scale: 'rounds', left: 9 }, drBonus: [{ skill: { id }, bonus }] }] });
const EXTENUE: Partial<Combatant> = { conditions: [{ id: 'extenue', value: 1 }] };
const DESORIENTE: Partial<Combatant> = { diseases: [{ id: 'thought-fog', phase: 'active', symptoms: [{ symptomId: 'desorientation-lustria' }] }] as never };
/** Une déchirure majeure dans sa première phase : −2 DR à tout Test. CRB 038 l.246 */
const SEQUELLE: Partial<Combatant> = { traumas: [{ uid: 't', label: fixtureText('Déchirure'), kind: 'dechirure', severity: 'majeur', location: 'jambeG', crb: true, recoveryDays: 30, recoveryTotal: 30 }] as never };

const heros = (over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => combattantDeTest({
  id: 'h', label: 'H', kind: 'heros', pos: { x: 1, y: 1 }, weapons: [ARME], fate: 3, fortune: 3, resilience: 3, wounds: blessuresDeBase(80),
  characteristics: { 'capacite-de-combat': 45, agilite: 45, initiative: 45, intelligence: 45, sociabilite: 45 }, ...over,
});
const ennemi = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id: 'e', label: 'E', kind: 'ennemi', pos: { x: 2, y: 1 }, weapons: [ARME], characteristics: { 'capacite-de-combat': 45 }, wounds: blessuresDeBase(80), ...over,
});
function enCombat(h: Combatant, e: Combatant, cat: Catalogue): Banc {
  const banc = ouvrirLeBanc({ catalogue: cat, desFixes: true, cadence: 'manuel' });
  banc.setState({
    scene: emptyScene('duel'), party: [h], mode: 'battle',
    battle: { combatants: [h, e], order: ['h', 'e'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null } as never,
  });
  return banc;
}
afterEach(() => { vi.restoreAllMocks(); });

type Flux = 'attaque' | 'defense' | 'fuite';
type FluxDeFenetre = Flux | 'opposition' | 'enfoncerLaPorte' | 'chansonDeMarin' | 'desengagement';
type Lu = { roll: number; sl: number; success: boolean };
/** Un jet de combat du héros : son flux, la Compétence de son Test, son ouverture et son issue rangée. */
const SITES: Record<string, { flux: Flux; pid?: string; skill: string; ouvrir: (over: Partial<Combatant>, cat: Catalogue) => Banc; lu: (b: Banc) => Lu }> = {
  attaque: {
    flux: 'attaque', skill: 'corps-a-corps',
    ouvrir: (over, cat) => {
      const banc = enCombat(heros(over), ennemi({ weapons: [], conditions: [{ id: 'surpris', value: 1 }] }), cat);
      banc.setState({ pendingAttack: { attackerId: 'h', targetId: 'e', location: null, result: null } as never });
      return banc;
    },
    lu: (b) => b.getState().pendingAttack!.result!.attackerDetail!,
  },
  ...tableTotale(['parade', 'esquive'] as const, (mode) => ({
    flux: 'defense' as const, skill: mode === 'parade' ? 'corps-a-corps' : 'esquive',
    ouvrir: (over: Partial<Combatant>, cat: Catalogue) => {
      const [h, e] = [heros(over), ennemi()];
      const banc = enCombat(h, e, cat);
      imposerLesD100(40);
      ouvrirLaDefense(banc.getState, banc.setState, e, h, ARME, { passe: PASSE });
      banc.setState({ pendingDefense: { ...banc.getState().pendingDefense!, mode } });
      return banc;
    },
    lu: (b: Banc) => b.getState().pendingDefense!.result!.defenderDetail!,
  })),
  'coup dans le dos': {
    flux: 'fuite', pid: 'h', skill: 'corps-a-corps',
    ouvrir: (over, cat) => {
      const banc = enCombat(heros(over), ennemi(), cat);
      banc.setState({ pendingDisengage: { moverId: 'e', foeId: 'h', canSacrifice: false, phase: 'fuir', atk: null, def: null, result: null, fuir: { participants: [{ id: 'h', kind: 'backstab', interactive: true, result: null }] } } as never });
      return banc;
    },
    lu: (b) => fleeBackstab(b.getState().pendingDisengage!)!.result!.attackerDetail!,
  },
};
const issue = ({ roll, sl, success }: Lu): Lu => ({ roll, sl, success });
/** Les issues du dé 1 : jeté, forcé, choisi deux fois sur ce jet forcé, puis fixé deux fois sur un jet de 98. Le 5e force
 *  avant de jeter. LDB 17 l.68 ; CRB 025 l.32 */
function auMeilleurDe(site: string, over: Partial<Combatant>, coeur: Coeur): Lu[] {
  const { flux, pid, ouvrir, lu } = SITES[site];
  const jet = (de: number, forcer: boolean): Banc => {
    const banc = ouvrir(over, JEU[coeur]);
    imposerLesD100(de);
    if (!forcer || coeur === '4e') banc.getState().jetLancer(flux, pid);
    if (forcer) banc.getState().jetForcerLaReussite(flux, pid);
    return banc;
  };
  const choisir = (banc: Banc): Lu => { banc.getState().jetImposerLeResultat(flux, 1, pid); return issue(lu(banc)); };
  const [force, rate] = [jet(98, true), jet(98, false)];
  expect(lu(rate).success, 'prémisse : le dé posé rate').toBe(false);
  return [issue(lu(jet(1, false))), issue(lu(force)), choisir(force), choisir(force), choisir(rate), choisir(rate)];
}

describe.each(Object.keys(SITES))('%s au cœur 5e : jeté 1 = forcé = choisi 1 = rechoisi 1 = fixé 1 (CRB 024 l.58-63)', (site) => {
  const { skill } = SITES[site];
  it.each<[string, Partial<Combatant>, number]>([
    ['un effet à +2', effet(skill, 2), 2], ['un effet à −1', effet(skill, -1), -1], ['un État', EXTENUE, -1], ['un État et un effet à +2', { ...EXTENUE, ...effet(skill, 2) }, 1],
  ])('%s', (_quoi, over, dr) => {
    const [jete, ...choisis] = auMeilleurDe(site, over, '5e');
    expect(choisis).toEqual(choisis.map(() => jete));
    expect(jete.sl - auMeilleurDe(site, {}, '5e')[0].sl).toBe(dr);
  });
});

/** Les autres flux dont le jet se lance de sa fenêtre : leur Compétence, leur ouverture et leur jet rangé. */
const FENETRES: Record<string, { enValeur?: true; flux: FluxDeFenetre; pid?: string; skill: string; ouvrir: (over: Partial<Combatant>, cat: Catalogue) => Banc; lu: (b: Banc) => { sl: number } }> = {
  ...SITES,
  'coup dans le dos': { ...SITES['coup dans le dos'], enValeur: true },
  opposition: {
    flux: 'opposition', pid: 'h', skill: 'calme',
    ouvrir: (over, cat) => {
      const banc = enCombat(heros(over), ennemi(), cat);
      banc.setState({
        pendingCast: { casterId: 'e', targetId: 'h', spellId: 'sommeil', missile: false, result: { cast: true, roll: 21, target: 60, sl: 4, isCritical: false, isFumble: false } } as never,
        pendingCastOpposition: { test: { skill: { id: 'calme' } }, participants: [{ id: 'h', interactive: true, result: null }] } as never,
      });
      return banc;
    },
    lu: (b) => b.getState().pendingCastOpposition!.participants[0].result!.oppose,
  },
  porte: {
    flux: 'enfoncerLaPorte', pid: 'h', skill: 'corps-a-corps',
    ouvrir: (over, cat) => {
      const banc = enCombat(heros(over), ennemi(), cat);
      banc.setState({ pendingForceDoor: { label: 'Porte', doorBE: 0, doorB: 99, participants: [{ id: 'h', interactive: true, result: null }] } as never });
      return banc;
    },
    lu: (b) => b.getState().pendingForceDoor!.participants[0].result!,
  },
  chanson: {
    flux: 'chansonDeMarin', skill: 'divertissement',
    ouvrir: (over, cat) => {
      const banc = enCombat(heros(over), ennemi(), cat);
      banc.setState({ pendingShanty: { singerId: 'h', shantyId: 'x', result: null } as never });
      return banc;
    },
    lu: (b) => b.getState().pendingShanty!.result!,
  },
  desengagement: {
    flux: 'desengagement', skill: 'esquive',
    ouvrir: (over, cat) => {
      const banc = enCombat(heros(over), ennemi(), cat);
      banc.setState({ pendingDisengage: { moverId: 'h', foeId: 'e', canSacrifice: false, phase: 'choix', atk: null, def: null, result: null } as never });
      return banc;
    },
    lu: (b) => b.getState().pendingDisengage!.def!,
  },
  fuyard: {
    flux: 'fuite', pid: 'h', skill: 'calme',
    ouvrir: (over, cat) => {
      const banc = enCombat(heros(over), ennemi(), cat);
      const test = { label: 'Calme', skill: { id: 'calme' }, difficulty: 'intermediaire' };
      banc.setState({ pendingDisengage: { moverId: 'h', foeId: 'e', canSacrifice: false, phase: 'fuir', atk: null, def: null, result: null, fuir: { participants: [{ id: 'h', kind: 'touche', interactive: true, test, jet: null }] } } as never });
      return banc;
    },
    lu: (b) => (b.getState().pendingDisengage!.fuir!.participants[0] as { jet: { sl: number } }).jet,
  },
};

describe.each(Object.keys(FENETRES).flatMap((site) => (['4e', '5e'] as const).map((coeur) => [site, coeur] as const)))('%s au cœur %s', (site, coeur) => {
  it('le jet relancé garde l’ajout d’un seul usage que le jet refait avait pris (LDB 12 l.40)', () => {
    const { enValeur, flux, pid, skill, ouvrir, lu } = FENETRES[site];
    const prochain = { activeEffects: [{ label: 'Ajout', bonus: 0, duration: { scale: 'rounds', left: 9 }, passive: [{ op: 'testMod', ...(enValeur ? { amount: 20 } : { amount: 2, unite: 'dr' }), skills: [{ id: skill }], usage: 'prochain' }] }] } as unknown as Partial<Combatant>;
    const issues = (over: Partial<Combatant>): number[] => {
      const jeter = (premier: number): Banc => { const banc = ouvrir(over, JEU[coeur]); imposerLesD100(premier, premier); banc.getState().jetLancer(flux, pid); return banc; };
      const refait = jeter(98);
      imposerLesD100(12);
      refait.getState().jetRelancer(flux, pid);
      return [lu(jeter(12)).sl, lu(refait).sl];
    };
    const [nu, ajoute] = [issues({}), issues(prochain)];
    expect([nu[1], ajoute]).toEqual([nu[0], [nu[0] + 2, nu[0] + 2]]);
  });
});

describe('au cœur 4e, la Désorientation d’une Esquive (Lustria 79 l.140)', () => {
  it('compte une fois au dé jeté, forcé, choisi', () => {
    const [jete, ...choisis] = auMeilleurDe('esquive', DESORIENTE, '4e');
    expect(choisis).toEqual(choisis.map(() => jete));
    expect(jete.sl - auMeilleurDe('esquive', {}, '4e')[0].sl).toBe(-1);
  });

  it('reste sur le dé inversé, et n’y compte pas deux fois au dé fixé ensuite (LDB 12 l.42)', () => {
    const inverse = (over: Partial<Combatant>): Lu => {
      const jeton = { label: 'Jeton', bonus: 0, duration: { scale: 'adventure' }, reverseToken: { skill: { id: 'esquive' } } } as never;
      const banc = SITES.esquive.ouvrir({ ...over, activeEffects: [jeton] }, JEU['4e']);
      imposerLesD100(72);
      banc.getState().jetLancer('defense');
      banc.getState().jetInverser('defense');
      const relu = issue(SITES.esquive.lu(banc));
      banc.getState().jetImposerLeResultat('defense', 27);
      expect(issue(SITES.esquive.lu(banc))).toEqual(relu);
      return relu;
    };
    const [nu, desoriente] = [inverse({}), inverse(DESORIENTE)];
    expect([nu.roll, desoriente.roll]).toEqual([27, 27]);
    expect(desoriente.sl - nu.sl).toBe(-1);
  });
});

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
const talent = (id: string, matches: NonNullable<Talent['test']>['matches']): Talent => ({ id, type: 'talents', label: id, source: { book: 'livre-de-base', page: 1 }, max: 3, test: { matches } });
/** Des Talents dont le texte imprime le DR par Niveau, donc sous les deux cœurs. LDB 10 l.19 ; CRB 021 l.5 ; MDG 09 l.54 */
const TALENTS = [
  talent('engage', [{ skill: { id: 'chevaucher' }, when: { kind: 'engaged' }, donne: 'drParNiveau' }]),
  talent('d-equipage', [{ skill: { id: 'commandement' }, contexte: 'equipage', donne: 'drParNiveau' }]),
  talent('soignant', [{ skill: { id: 'guerison' }, donne: 'drParNiveau' }]),
];
const TEMOIN: Record<Coeur, Catalogue> = {
  '4e': catalogueAvec({ 'talents.json': TALENTS }, JEU_DE_TEST.composition), '5e': catalogueAvec({ 'talents.json': TALENTS }, JEU_DE_TEST_5E.composition),
};
const possede = (id: string, times = 1): Partial<Combatant> => ({ talents: [{ talentId: id, times }] });

describe('le DR d’un Talent à Condition juge le dé 5e et entre dans ses chances (CRB 024 l.61)', () => {
  const CHEVAUCHER = { porteur: 'h', teste: { skill: { id: 'chevaucher' } } } as const;
  const lie = (engage: boolean, cat: Catalogue) => enCombat(
    heros({ ...possede('engage'), ...(engage ? { engagedWith: ['e'] } : {}) }), ennemi(engage ? { engagedWith: ['h'] } : {}), cat);
  const cible = cibleDuTest(43);

  it('Engagé : +1 au dé raté, une fois, et aux chances ; pas Engagé : rien', () => {
    const [oui, non] = [true, false].map((engage) => {
      const s = lie(engage, TEMOIN['5e']).getState();
      const { success, sl } = jeterLeDe(CHEVAUCHER, 47, cible);
      return { success, sl, chances: chancesDuJet(s, CHEVAUCHER, cible) };
    });
    expect([oui.success, oui.sl, non.success, non.sl]).toEqual([true, 1, false, 0]);
    expect(oui.chances).toBeGreaterThan(non.chances);
  });

  it.each([['5e', 1], ['4e', 0]] as const)('le Test d’équipage du capitaine au cœur %s : le dé juste au-dessus du seuil en gagne %i', (coeur, gagne) => {
    const cat = TEMOIN[coeur];
    const joue = (over: Partial<Combatant>, de: number) => {
      const h = heros(over);
      enCombat(h, ennemi(), cat);
      const { result } = rollCrewRole(h, 'capitaine', { id: 'voile' }, deFixe(de), false, undefined, undefined, cat)!;
      if (!estJete(result)) throw new Error('rôle non tentable');
      return { h, result };
    };
    const [nu, avec] = [{}, possede('d-equipage')].map((over) => joue(over, 47).result);
    expect(avec.sl - nu.sl).toBe(gagne);
    const [reussi, bonifie] = [{}, possede('d-equipage')].map((over) => joue(over, 32).result);
    expect(bonifie.sl - reussi.sl, 'une réussite le reçoit une fois').toBe(1);
    const { h } = joue(possede('d-equipage'), 1);
    expect(forceCrewRole(h, 'capitaine', { id: 'voile' }, false, undefined, undefined, cat)!.sl).toBe(joue(possede('d-equipage'), 1).result.sl);
  });

  it('un Test de Commandement hors du Test d’équipage ne le reçoit pas', () => {
    enCombat(heros(possede('d-equipage')), ennemi(), TEMOIN['5e']);
    const teste = { skill: { id: 'commandement' } } as const;
    expect([jeterLeDe({ porteur: 'h', teste }, 47, cible).sl, jeterLeDe({ porteur: 'h', teste, contexte: 'equipage' }, 47, cible).sl]).toEqual([0, 1]);
  });
});

describe('les estimations lisent toute la modulation du jet au cœur 5e (CRB 024 l.50-63)', () => {
  const cat = JEU['5e'];
  it.each<[string, Partial<Combatant>]>([['nu', {}], ['un effet', effet('corps-a-corps', -2)], ['un État', EXTENUE], ['une séquelle', SEQUELLE]])('la touche de l’IA est la fréquence du dé : %s', (_quoi, over) => {
    const touches = Array.from({ length: 100 }, (_, i) => {
      const banc = SITES.attaque.ouvrir(over, cat);
      imposerLesD100(i + 1);
      banc.getState().jetLancer('attaque');
      return banc.getState().pendingAttack!.result!.attackerDetail!.success;
    }).filter(Boolean).length;
    const { battle } = SITES.attaque.ouvrir(over, cat).getState();
    const [h, e] = battle!.combatants;
    expect(hitProbability(h, e, ARME, { kind: 'melee' }, cat)).toBeCloseTo(touches / 100, 10);
  });

  it.each<[string, Partial<Combatant>, string]>([['nu', {}, 'esquive'], ['Désorienté', DESORIENTE, 'escalade'], ['un effet contraire', effet('esquive', -3), 'escalade']])('la voie proposée d’un Test à voies est la plus sûre au dé : %s', (_quoi, over, attendue) => {
    const h = heros({ characteristics: { force: 43, agilite: 45 }, skills: [], ...over });
    ouvrirLeBanc({ catalogue: cat }).setState({ battle: null, party: [h] });
    const voies = (['escalade', 'esquive'] as const).map((id) => ({ test: { skill: { id } } }));
    const g = candidatsDuTest({ membres: [h] }, voies, { difficulty: 'intermediaire' }, cat)!;
    const chances = Object.fromEntries(Object.entries(g.voies!).map(([cle, { candidats }]) => [cle, frequenceDuDe(h, candidats[0].teste!, cibleDe(candidats[0].lignes[0]!), cat)]));
    expect(g.propose.teste).toEqual({ skill: { id: attendue } });
    expect(chances[g.voie!]).toBe(Math.max(...Object.values(chances)));
  });
});

describe('l’annonce de la cascade nomme chaque DR du porteur, celui que son dé compte (CRB 024 l.58-63)', () => {
  const PERTE: Partial<Combatant> = { activeEffects: [...effet('escalade', 2).activeEffects!, { label: 'Entrave', bonus: 0, duration: { scale: 'rounds', left: 9 }, drBonus: [{ characteristic: 'force', bonus: -1 }] }] };
  it.each<[string, Partial<Combatant>, [string, number][]]>([
    ['un effet favorable', effet('escalade', 2), [['DR', 2]]],
    ['un effet contraire', effet('escalade', -2), [['DR', -2]]],
    ['deux effets, à la Compétence et à la Caractéristique', PERTE, [['DR', 2], ['Entrave', -1]]],
    ['un effet et une séquelle', { ...effet('escalade', 2), ...SEQUELLE }, [['Déchirure', -2], ['DR', 2]]],
    ['un effet à une autre Compétence', effet('esquive', 2), []],
  ])('%s', (_quoi, over, attendues) => {
    const banc = ouvrirLeBanc({ catalogue: JEU['5e'], desFixes: true, cadence: 'manuel' });
    const h = heros(over);
    banc.setState({ battle: null, mode: 'exploration', party: [h] });
    const etape = monoStep({
      id: 'mur', kind: 'fouilleDuSite', actor: h, label: dataLabel('H'), rollLabel: dataLabel('H'), difficulty: 'intermediaire', stake: flowStakeRef('site-decouverte'),
      ligne: { test: { skill: { id: 'escalade' } } },
    }, JEU['5e'])!;
    openSequence(banc.getState, banc.setState, { title: dataLabel('H'), purpose: 'test', steps: [etape] });
    const nommees = () => { const l = jetsEnVue(banc.getState())[0].lignes[0]; return l.genre === 'test' ? (l.modsDR ?? []).map((m) => [m.label, m.dr]) : null; };
    expect(nommees()).toEqual(attendues);
    imposerLesD100(21);
    banc.getState().jetLancer('cascade');
    const jete = banc.getState().pendingCascade!.participants[0];
    expect(estJete(jete.result) && (jete.result.drDeSequelle ?? 0)).toBe(attendues.reduce((n, [, dr]) => n + dr, 0));
    expect(nommees()).toEqual(attendues);
  });
});

describe('un jet relancé ne garde rien de l’ancien porteur (CRB 024 l.58-63)', () => {
  it('l’effet qui finit entre le jet et sa relance quitte la cible rangée du Test de scène', () => {
    const banc = ouvrirLeBanc({ catalogue: JEU['5e'], desFixes: true, cadence: 'manuel' });
    const h = heros(effet('escalade', -2));
    banc.setState({ battle: null, mode: 'exploration', party: [h] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'escalade' }, difficulty: 'intermediaire', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    imposerLesD100(72, 21);
    banc.getState().jetLancer('test');
    expect(banc.getState().pendingTest).toMatchObject({ drComptes: -2, drDeSequelle: -2 });
    banc.setState({ party: banc.getState().party.map((c) => ({ ...c, activeEffects: [] })) });
    banc.getState().jetRelancer('test');
    const p = banc.getState().pendingTest!;
    expect(p.roll).toBe(21);
    expect([p.drComptes, p.drDeSequelle, p.drDAvantage]).toEqual([undefined, undefined, undefined]);
  });
});

describe('un PNJ soigneur jette sous les DR de sa fiche de scène (LDB 10 l.19 ; CRB 024 l.61)', () => {
  const soin = (coeur: Coeur, talents: { id: string }[], de: number) => {
    const banc = ouvrirLeBanc({ catalogue: TEMOIN[coeur], desFixes: true, cadence: 'manuel' });
    const scene = emptyScene('barbier');
    scene.entities.push({ id: 'barbier', kind: 'personnage', pos: { x: 1, y: 1 }, statblock: { type: 'statblock', label: 'Barbier', char: { intelligence: 43 }, skills: [{ id: 'guerison', value: 43 }], talents } } as never);
    banc.setState({
      battle: null, mode: 'exploration', scene, party: [heros({ wounds: blessuresDeBase(24, 2) })],
      medic: { patientId: 'h', npc: { id: 'barbier', label: fixtureText('Barbier') as never, skill: { id: 'guerison', value: 43 }, intBonus: 4, acts: [{ act: 'blessures' }] } },
    });
    imposerLesD100(de);
    banc.getState().jetLancer('soins');
    const { success, sl } = banc.getState().pendingHeal!;
    return { success, sl };
  };
  it.each([['5e', 1, true], ['4e', 0, false]] as const)('au cœur %s, le dé juste au-dessus du seuil gagne %i DR', (coeur, dr, success) => {
    const [nu, avec] = [[], [{ id: 'soignant' }]].map((talents) => soin(coeur, talents, 47));
    expect(avec).toEqual({ success, sl: nu.sl + dr });
    const [reussi, bonifie] = [[], [{ id: 'soignant' }]].map((talents) => soin(coeur, talents, 32));
    expect(bonifie.sl - reussi.sl).toBe(1);
  });
});

describe.each(['4e', '5e'] as const)('au cœur %s, l’armure d’un lanceur ne pèse sur sa magie que par le DR de ses PA (LDB 46 l.150 ; CRB 070 l.143)', (coeur) => {
  it('le port d’une armure de plates ne touche ni la valeur de Langue (Magick) ni celle de Focalisation', () => {
    const cat = JEU[coeur];
    const mage = (ids: string[]) => heros({
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 5 }, { id: 'focalisation', characteristic: 'force-mentale', advances: 5 }],
      items: ids.map((id) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, equipped: true })),
    });
    const [nu, arme] = [mage([]), mage(['heaume', 'plastron', 'jambieres-d-acier'])];
    expect([armourCastDRPenalty(nu, undefined, undefined, cat), armourCastDRPenalty(arme, undefined, undefined, cat)]).toEqual([0, 2]);
    const valeurs = (c: Combatant) => [castingValue(c, incantationArcane(), cat), focalisationValue(c, { id: 'focalisation' }, cat)];
    expect(valeurs(arme)).toEqual(valeurs(nu));
  });
});
