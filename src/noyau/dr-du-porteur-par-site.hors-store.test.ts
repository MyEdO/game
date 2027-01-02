/**
 * Le DR du porteur d'un jet, compté une fois à chaque porte de son dé (jeté, forcé, choisi, inversé, relancé) et dans ses
 * chances, son Talent à Condition compris. LDB 10 l.19 ; LDB 12 l.42 ; LDB 17 l.68 ; CRB 024 l.50-63
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { lancerLeSoin, soinTenu } from './soin.testkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deFixe } from '../engine/dice.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { armourCastDRPenalty, castingValue, focalisationValue, incantationArcane } from '../engine/canauxDeMagie';
import { avecSource, cibleDe, cibleDuTest, estJete, jeterLeDe } from '../engine/tests';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { Combatant, Weapon } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuBanc, catalogueDuJeu5e, JEU_DE_TEST, JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { MELEE } from './combatDeTest.testkit';
import { runFlow } from './effets/effets';
import { ouvrirLaDefense, idDeLaDefense } from './defenseReactive.testkit';
import { frequenceDuDe } from './frequenceDuDe.testkit';
import { hitProbability } from './monde/chanceDeToucher';
import { testFlow } from './monde/flow';
import { candidatsDuTest } from './jetDeGroupe';
import { monoStep, openSequence, rejeter } from './rollSeam';
import { jetsEnVue } from './jetsEnVue';
import { dataLabel } from '../data/schemas/dataLabel';
import { chancesDuJet } from './soldeDuJet';
import { tableTotale } from '../lib/tableTotale';
import { PASSE } from './laissezPasser.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import type { Jeu } from './etat';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee, lancerLAttaque, idDeLAttaque } from './attaque.testkit';
import { jeterLeRole, rangeeDuRole, forcerLeRole } from './equipageEnCombat.testkit';
import { faireFuir, etapeTenue, prendreLaVoie } from './rompreLeContact.testkit';
import { startDisengage } from './rompreLeContact';
import { draineEtapes } from './cascade.testkit';
import { rangeeOpposee, validerLeSortOppose } from './oppositionAuSort.testkit';
import { drFixe } from '../engine/tests.testkit';
import { garanti } from '../lib/garanti';
import type { CascadeRoll } from './pendings/cascade';
import { emptyScene } from './monde/sceneNeuve';

type Coeur = '4e' | '5e';
const JEU: Record<Coeur, Catalogue> = { '4e': catalogueDuBanc(), '5e': catalogueDuJeu5e() };
const ARME: Weapon = { ...MELEE, uid: 'lame' };
const effet = (id: string, bonus: number): Partial<Combatant> => ({ activeEffects: [{ label: 'DR', bonus: 0, duration: { scale: 'rounds', left: 9 }, drBonus: [{ skill: { id }, bonus }] }] });
const EXTENUE: Partial<Combatant> = { conditions: [{ id: 'extenue', value: 1 }] };
const DESORIENTE: Partial<Combatant> = { diseases: [{ id: 'thought-fog', phase: 'active', symptoms: [{ symptom: 'desorientation-lustria' }] }] as never };
/** Une déchirure majeure dans sa première phase : −2 DR à tout Test. CRB 038 l.246 */
const SEQUELLE: Partial<Combatant> = { traumas: [{ uid: 't', label: fixtureText('Déchirure'), kind: 'dechirure', severity: 'majeur', location: 'jambeG', crb: true, recoveryDays: 30, recoveryTotal: 30 }] as never };

const heros = (over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => combattantDeTest({
  id: 'h', label: 'H', camp: 'groupe', pos: { x: 1, y: 1 }, weapons: [ARME], fate: 3, fortune: 3, resilience: 3, wounds: blessuresDeBase(80),
  characteristics: { 'capacite-de-combat': 45, agilite: 45, initiative: 45, intelligence: 45, sociabilite: 45 }, ...over,
});
const ennemi = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id: 'e', label: 'E', camp: 'ennemis', pos: { x: 2, y: 1 }, weapons: [ARME], characteristics: { 'capacite-de-combat': 45 }, wounds: blessuresDeBase(80), ...over,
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

type Lu = { roll: number; sl: number; success: boolean };
/** Un jet de combat du héros : son étape, la Compétence de son Test, son ouverture et son issue rangée. */
const SITES: Record<string, { idDuJet: (s: Jeu) => string; skill: string; ouvrir: (over: Partial<Combatant>, cat: Catalogue) => Banc; lu: (b: Banc) => Lu }> = {
  attaque: {
    idDuJet: idDeLAttaque, skill: 'corps-a-corps',
    ouvrir: (over, cat) => {
      const banc = enCombat(heros(over), ennemi({ weapons: [], conditions: [{ id: 'surpris', value: 1 }] }), cat);
      banc.setState({ ...attaquePosee({ attackerId: 'h', targetId: 'e', location: null, result: null } as never) });
      return banc;
    },
    lu: (b) => attaqueEnCours(b.getState())!.result!.attackerDetail!,
  },
  ...tableTotale(['parade', 'esquive'] as const, (mode) => ({
    idDuJet: idDeLaDefense, skill: mode === 'parade' ? 'corps-a-corps' : 'esquive',
    ouvrir: (over: Partial<Combatant>, cat: Catalogue) => {
      const [h, e] = [heros(over), ennemi()];
      const banc = enCombat(h, e, cat);
      imposerLesD100(40);
      ouvrirLaDefense(banc.getState, banc.setState, e, h, ARME, { passe: PASSE });
      banc.getState().jetRegler('cascade', 'reaction', mode, idDeLaDefense(banc.getState()));
      return banc;
    },
    lu: (b: Banc) => defenseEnCours(b.getState())!.result!.defenderDetail!,
  })),
};
const issue = ({ roll, sl, success }: Lu): Lu => ({ roll, sl, success });
/** Les issues du dé 1 : jeté, forcé, choisi deux fois sur ce jet forcé, puis fixé deux fois sur un jet de 98. Le 5e force
 *  avant de jeter. LDB 17 l.68 ; CRB 025 l.32 */
function auMeilleurDe(site: string, over: Partial<Combatant>, coeur: Coeur): Lu[] {
  const { idDuJet, ouvrir, lu } = SITES[site];
  const jet = (de: number, forcer: boolean): Banc => {
    const banc = ouvrir(over, JEU[coeur]);
    imposerLesD100(de);
    if (!forcer || coeur === '4e') banc.getState().jetLancer('cascade', idDuJet(banc.getState()));
    if (forcer) banc.getState().jetForcerLaReussite('cascade', idDuJet(banc.getState()));
    return banc;
  };
  const choisir = (banc: Banc): Lu => { banc.getState().jetImposerLeResultat('cascade', 1, idDuJet(banc.getState())); return issue(lu(banc)); };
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

/** Un jet qu'un ajout au prochain Test vise : son étape ou sa rangée, son ouverture, son issue rangée ;
 *  `vise` : ce que l'ajout y vise ; `coeurs` : les cœurs qui jouent ce jet, tous à défaut. */
interface JetAide { coeurs?: Coeur[]; flux?: 'cascadeEnBande'; idDuJet: (s: Jeu) => string; vise: object; ouvrir: (over: Partial<Combatant>, cat: Catalogue) => Banc; lu: (b: Banc) => { sl: number } }
const etapeAuCurseur = (s: Pick<Jeu, 'pendingCascade'>) => garanti(s.pendingCascade?.participants[s.pendingCascade.cursor], 'cascade', 'étape au curseur');
const AIDES: Record<string, JetAide> = {
  ...Object.fromEntries(Object.entries(SITES).map(([site, { skill, ...jet }]) => [site, { ...jet, vise: { skills: [{ id: skill }] } }])),
  'coup dans le dos': {
    coeurs: ['4e'], idDuJet: (s) => etapeAuCurseur(s).id, vise: { skills: [{ id: 'corps-a-corps' }] },
    ouvrir: (over, cat) => {
      const banc = enCombat(heros({ ...over, engagedWith: ['e'] }), ennemi({ engagedWith: ['h'] }), cat);
      banc.setState({ battle: { ...banc.getState().battle!, turn: 1 } });
      faireFuir(banc.getState, banc.setState, banc.getState().battle!.combatants[1]);
      if (etapeTenue(banc.getState(), 'frapperLesFuyards')) draineEtapes(banc.getState, 1, undefined, () => 'frapper');
      return banc;
    },
    lu: (b) => garanti(etapeTenue(b.getState(), 'coupDansLeDos')?.result, 'coupDansLeDos', 'jet du coup') as CascadeRoll,
  },
  opposition: {
    flux: 'cascadeEnBande', idDuJet: () => 'h', vise: { skills: [{ id: 'calme' }] },
    ouvrir: (over, cat) => {
      const banc = enCombat(heros(over), ennemi({ spells: ['facon-d-ame'] }), cat);
      validerLeSortOppose(banc, 'e', 'h', { cast: true, roll: 21, target: 60, sl: drFixe(4), isCritical: false, isFumble: false, niRequired: 0 }, 'facon-d-ame');
      return banc;
    },
    lu: (b) => rangeeOpposee(b.getState(), 'h').result!,
  },
  desengagement: {
    idDuJet: (s) => etapeAuCurseur(s).id, vise: { skills: [{ id: 'esquive' }] },
    ouvrir: (over, cat) => {
      const banc = enCombat(heros({ ...over, engagedWith: ['e'] }), ennemi({ engagedWith: ['h'] }), cat);
      startDisengage(banc.getState, banc.setState, banc.getState().battle!.combatants[0]);
      prendreLaVoie(banc.getState, 'esquive');
      return banc;
    },
    lu: (b) => garanti(etapeTenue(b.getState(), 'esquiveDuDesengagement')?.result, 'esquive', 'jet du Désengagement') as CascadeRoll,
  },
};

describe.each(Object.keys(AIDES).flatMap((site) => (AIDES[site].coeurs ?? (['4e', '5e'] as const)).map((coeur) => [site, coeur] as const)))('%s au cœur %s', (site, coeur) => {
  it('le jet relancé garde l’ajout d’un seul usage que le jet refait avait pris (LDB 12 l.40)', () => {
    const { flux = 'cascade', idDuJet, vise, ouvrir, lu } = AIDES[site];
    const prochain = { activeEffects: [{ label: 'Ajout', bonus: 0, duration: { scale: 'rounds', left: 9 }, passive: [{ op: 'testMod', amount: 2, unite: 'dr', ...vise, usage: 'prochain' }] }] } as unknown as Partial<Combatant>;
    const issues = (over: Partial<Combatant>): number[] => {
      const jeter = (premier: number): Banc => { const banc = ouvrir(over, JEU[coeur]); imposerLesD100(premier, premier); banc.getState().jetLancer(flux, idDuJet(banc.getState())); return banc; };
      const refait = jeter(98);
      imposerLesD100(12);
      refait.getState().jetRelancer(flux, idDuJet(refait.getState()));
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
      banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
      banc.getState().jetInverser('cascade', idDeLaDefense(banc.getState()));
      const relu = issue(SITES.esquive.lu(banc));
      banc.getState().jetImposerLeResultat('cascade', 27, idDeLaDefense(banc.getState()));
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
/** Des Talents dont le texte imprime le DR par Niveau, donc sous les deux cœurs. LDB 10 l.19 ; CRB 021 l.5 ; MDG 39 l.54 */
const TALENTS = [
  talent('engage', [{ skill: { id: 'chevaucher' }, when: { kind: 'engaged' }, donne: 'drParNiveau' }]),
  talent('d-equipage', [{ skill: { id: 'commandement' }, contexte: 'equipage', donne: 'drParNiveau' }]),
  talent('soignant', [{ skill: { id: 'guerison' }, donne: 'drParNiveau' }]),
];
const TEMOIN: Record<Coeur, Catalogue> = {
  '4e': catalogueAvec({ 'talents.json': TALENTS }, JEU_DE_TEST.composition), '5e': catalogueAvec({ 'talents.json': TALENTS }, JEU_DE_TEST_5E.composition),
};
const possede = (id: string, times = 1): Partial<Combatant> => ({ talents: [{ id: id, times }] });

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
      return jeterLeRole(enCombat(h, ennemi(), cat).getState, h, 'capitaine', deFixe(de));
    };
    const [nu, avec] = [{}, possede('d-equipage')].map((over) => joue(over, 47));
    expect(avec.sl - nu.sl).toBe(gagne);
    const [reussi, bonifie] = [{}, possede('d-equipage')].map((over) => joue(over, 32));
    expect(bonifie.sl - reussi.sl, 'une réussite le reçoit une fois').toBe(1);
  });

  it('une réussite forcée le compte comme une réussite jetée (LDB 17 l.68)', () => {
    const h = heros(possede('d-equipage'));
    const banc = enCombat(h, ennemi(), TEMOIN['4e']);
    const rangee = rangeeDuRole(banc.getState, h, 'capitaine');
    expect(forcerLeRole(banc, rangee).result!.sl).toBe(jeterLeRole(banc.getState, h, 'capitaine', deFixe(1)).sl);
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
      lancerLAttaque(banc.getState());
      return attaqueEnCours(banc.getState())!.result!.attackerDetail!.success;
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
      id: 'mur', kind: 'fouilleDuSite', actor: h, label: dataLabel('H'), rollLabel: dataLabel('H'), difficulty: 'intermediaire', stake: stakeRef('flux', 'site-decouverte', undefined, catalogueDuProcessus()),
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
  it('le DR de son Avantage se recompte, une fois : deux sources, +1 DR au jet comme à sa relance (CRB 024 l.54)', () => {
    const cat = JEU['5e'];
    enCombat(heros(), ennemi(), cat);
    const jet = { porteur: 'h', teste: { skill: { id: 'escalade' } } } as const;
    const source = (cause: string) => ({ label: fixtureText(cause), famille: 'circonstance', ref: { category: 'regles', id: 'relance' }, sens: 'avantage', cause }) as const;
    const pose = jeterLeDe(jet, 11, ['a', 'b'].reduce((c, s) => avecSource(c, source(s)), cibleDuTest(60)), undefined, undefined, cat);
    expect(pose.drDAvantage).toBe(1);
    imposerLesD100(11);
    expect(rejeter(jet, pose, cat)).toEqual({ ...pose, relance: true });
  });

  it('l’effet qui finit entre le jet et sa relance quitte la cible rangée du Test de scène', () => {
    const banc = ouvrirLeBanc({ catalogue: JEU['5e'], desFixes: true, cadence: 'manuel' });
    const h = heros(effet('escalade', -2));
    banc.setState({ battle: null, mode: 'exploration', party: [h] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'escalade' }, difficulty: 'intermediaire', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    imposerLesD100(72, 21);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())).toMatchObject({ drComptes: -2, drDeSequelle: -2 });
    banc.setState({ party: banc.getState().party.map((c) => ({ ...c, activeEffects: [] })) });
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    const p = testOuvert(banc.getState())!;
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
    lancerLeSoin(banc);
    const { success, sl } = soinTenu(banc.getState())!;
    return { success, sl };
  };
  it.each([['5e', 1, true], ['4e', 0, false]] as const)('au cœur %s, le dé juste au-dessus du seuil gagne %i DR', (coeur, dr, success) => {
    const [nu, avec] = [[], [{ id: 'soignant' }]].map((talents) => soin(coeur, talents, 47));
    expect(avec).toEqual({ success, sl: nu.sl + dr });
    const [reussi, bonifie] = [[], [{ id: 'soignant' }]].map((talents) => soin(coeur, talents, 32));
    expect(bonifie.sl - reussi.sl).toBe(1);
  });
});

describe.each(['4e', '5e'] as const)('au cœur %s, l’armure d’un lanceur ne pèse sur sa magie que par le DR de ses PA (LDB 46 l.153 ; CRB 070 l.143)', (coeur) => {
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
