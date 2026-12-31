/**
 * Le déroulé d'une incantation au journal, en données (#7058) : l'effet critique et le lancer garanti portés par l'issue,
 * les étapes qu'aucune issue ni aucun fait ne dit (`etapeDuSort`), les étapes restées sans objet (`sortResiste`,
 * `sortSousLeNi`, `souffleSansType`, `imparfaiteAbsorbee`), et les lignes qu'une Vue ou un fait disent déjà, jouées sur le
 * flux réel du banc.
 * LDB 46 l.24, l.28-32, l.114, l.126-128, l.139, l.143 ; LDB 85 l.302 ; LDB 10 l.342, l.554 ; LDB 47 l.28-31, l.338, l.505 ;
 * LDB 40 l.36 ; LDB 14 l.217 ; LDB 43 l.139-145 ; LDB 12 l.160
 */
import { issueDeMarge } from '../engine/issueDeTest';
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import {
  catalogueDeTest,
  MAINS_NUES_DE_TEST,
  REGLES_DE_MAGIE,
  REGLES_DES_FLUX,
  TABLES_DE_SURINCANTATION,
  type LivreDeTest,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { ETATS_DU_COMBAT, LOCALISATION_DU_COMBAT } from '../engine/armesDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { LIVRE_DES_COMPETENCES } from '../engine/competencesDeTest.testkit';
import { combattantDeTest, blessuresDeBase, distraitDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { entreeDEtapeDuSort, type EntreeDuJournal, type EtapeDuSort, type Designe, type IssueDeLIncantation } from '../engine/journal';
import { entreeDeFait, sourceDuLot } from '../engine/faits';
import { campOf } from '../engine/relations';
import { nomDe } from '../engine/nom';
import { drFixe } from '../engine/tests.testkit';
import { effectRef, type ActiveEffect, type Combatant } from '../engine/types';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import type { SpellData } from '../data';
import { useSpellComponent } from './combat/gratuites';
import { applyEffects } from './effets/effets';
import { fenetreDIncantation } from './fenetreDIncantation';
import type { IncantationEnCours } from './pendings/incantation';
import type { Scene } from './monde/scene';
import { incantationPosee, jeterLIncantation } from './incantation.testkit';

type Sort = NonNullable<LivreDeTest['spells.json']>[number];

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const LANCEUR = 'lanceur-de-test';
const DICTION = 'diction-de-test';
const HARMONIE = 'harmonie-de-test';
const RM = 'resistance-de-test';
const FEU = 'feu-de-test';
const COMPOSANT = 'composant-de-test';

const S = 's-de-test';
const S4 = 's4-de-test';
const SO = 'so-de-test';
const SC = 'sc-de-test';
const SP = 'sp-de-test';
const SF = 'sf-de-test';
const SB = 'sb-de-test';
const P = 'p-de-test';
const PP = 'pp-de-test';

const FORCE: Sort['effects'] = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'force', mod: 30 }] } };
const RIEN: Sort['effects'] = { kind: 'sequence', etapes: [] };
const sort = (id: string, champs: Partial<Sort> = {}): Sort => ({
  id, type: 'spells', label: id, famille: 'arcane', ecole: 'Magie des Arcanes', subType: null, cn: 2,
  range: { kind: 'distance', value: 20, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'rounds', value: 3 },
  desc: 'Sort de test.', source: SOURCE, effects: FORCE, ...champs,
});
const projectile = (id: string, champs: Partial<Sort>): Sort =>
  sort(id, { duration: { kind: 'instant' }, missile: true, effects: RIEN, ...champs });
const talent = (id: string, combat: object) => ({ id, type: 'talents', label: id, max: 1, test: null, source: SOURCE, combat }) as never;
const drapeau = (id: string, ref: string) => ({ type: 'reglesOptionnelles', id, label: id, citation: ref, group: 'Magie', kind: 'flag', default: false }) as never;
const enjeu = (id: string, cascade: 'combat' | 'flux') => ({ id, type: 'stakes', label: id, cascade, template: 'Enjeu de test.', form: 'descripteur', source: SOURCE }) as never;

/** LDB 85 l.320, à la forme de sa donnée. */
const SOUFFLE = {
  id: 'souffle', type: 'maneuvers', label: 'Souffle', kind: 'souffle', activation: 'free', coutEnAvantage: 2, stat: 'capacite-de-tir', defense: 'esquive',
  ciblage: 'zone', range: { bonusOf: 'endurance', plus: 20 }, blast: { bonusOf: 'force' }, magic: true, source: SOURCE, rendu: { id: 'souffle' },
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { indiceOf: true }, ignoreTB: false, ignoreAP: false }] } } }],
};

const CAT = catalogueDeTest({
  'reglesOptionnelles.json': [
    ...REGLES_DES_FLUX, drapeau('magie-vdm-incantation', 'VDM 10 l.5-7'), drapeau('magie-sorcellerie', 'LDB 49 l.5'), drapeau('magie-vdm-environnementale', 'VDM 85 l.16'), drapeau('magie-tenue-du-vent', 'LDB 46 l.153'),
    drapeau('combat-plafond-avantage-bi', 'LDB 14 l.195'),
    { type: 'reglesOptionnelles', id: 'combat-plafond-avantage', label: 'Plafond d’Avantage', citation: 'LDB 14 l.196', group: 'Combat', kind: 'param', default: 10, min: 1, max: 20 },
    { type: 'reglesOptionnelles', id: 'priere-repetee-peche', label: 'Péché d’une Prière répétée', citation: 'LDB 41 l.17', maison: 'fixture', group: 'Prières', kind: 'param', default: 1, min: 0, max: 3 }],
  'skills.json': [{ id: 'focalisation', type: 'skills', label: 'Focalisation', characteristic: 'force-mentale', acces: 'avancee', source: SOURCE }, { id: 'langue', type: 'skills', label: 'Langue', characteristic: 'intelligence', acces: 'avancee', source: SOURCE }],
  'regles.json': [...LIVRE_DES_COMPETENCES['regles.json'], ...REGLES_DE_MAGIE],
  'surincantation.json': TABLES_DE_SURINCANTATION,
  'localisation.json': LOCALISATION_DU_COMBAT,
  'etats.json': [...ETATS_DU_COMBAT, { id: 'a-terre', type: 'etats', label: 'À terre', marqueCouleur: '#6a6a90', source: SOURCE }],
  'stakes.json': [enjeu('colere-des-dieux', 'combat'), enjeu('incantation-imparfaite-table', 'combat'), enjeu('combat-manoeuvre-defense', 'combat'), enjeu('focalisation-test', 'flux')],
  'miscast.json': (['mineure', 'majeure', 'colere'] as const).map((gravite) => ({
    id: `miscast-${gravite}`, type: 'miscast', label: gravite, gravite, die: { n: 1, sides: 100 }, source: SOURCE,
    entries: [{ id: `${gravite}-de-test`, label: gravite, min: 1, max: null }],
  })),
  'talents.json': [
    talent(LANCEUR, { castingKind: 'arcane' }),
    talent(DICTION, { castNoMiscastOnDouble: true }),
    talent(HARMONIE, { focusNoMiscastOnDouble: true }),
  ],
  'traits.json': [{ id: RM, type: 'traits', label: RM, source: SOURCE, passive: [{ op: 'incomingSpellDRMod', amount: -2 }] }] as never,
  'domains.json': [{ id: FEU, type: 'domains', label: FEU, desc: 'Domaine de test.', source: SOURCE }] as never,
  'trappings.json': [MAINS_NUES_DE_TEST, {
    id: COMPOSANT, type: 'trappings', label: 'Composant de test', accord: 'masculin', capabilities: { isSpellComponent: true }, categorie: 'trapping',
    subType: null, enc: 0, availability: null, reach: null, localisation: null, pa: null, damage: null, qualities: [], price: null, source: SOURCE,
  }] as never,
  'maneuvers.json': [SOUFFLE] as never,
  'spells.json': [
    sort(S),
    sort(S4, { cn: 4 }),
    sort(SO, { opposed: { characteristic: 'force-mentale' } }),
    projectile(SC, {
      damage: 4,
      effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'chain', when: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '<=', value: 0 }, dansLaPortee: true, maxBounces: { bonusOf: 'force-mentale' }, hopM: { bonusOf: 'force-mentale' } }] } }] },
    }),
    projectile(SP, { cn: 4, damage: 8 }),
    sort(SF, { domain: { id: FEU } as never }),
    projectile(SB, { breathAttack: { indice: { bonusOf: 'endurance' }, range: { sum: [20, { bonusOf: 'endurance' }] } } }),
    sort(P, { famille: 'invocation', ecole: 'Invocation' }),
    projectile(PP, { famille: 'invocation', ecole: 'Invocation', damage: 4 }),
  ],
});

const SCENE = { id: 's', label: 'Plaine', dimensions: { w: 12, h: 3 }, layers: [{ z: 0, tiles: Array(36).fill('sol') }], entities: [], dialogues: [], triggers: [] } as unknown as Scene;

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT, desFixes: true }); });
const get = () => banc.getState();
const relu = (id: string): Combatant => (get().battle?.combatants ?? get().party).find((c) => c.id === id)!;
const sortDe = (id: string): SpellData => entreeDe('spells', id, CAT)!;

/** Un combattant de test en (`x`, 1), 30 Blessures, `talents` par id. */
const pion = (id: string, camp: Combatant['camp'], x: number, talents: string[] = [], over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, camp, label: id, pos: { x, y: 1 }, wounds: blessuresDeBase(30), talents: talents.map((talentId) => ({ talentId, times: 1 })), ...over });
const porteurDeRM = (id: string, x: number): Combatant => pion(id, 'ennemis', x, [], { traits: [{ id: RM }] });

/** Le combat de `tous`, au Round 1. */
function combat(tous: Combatant[]): void {
  banc.setState({
    scene: SCENE, party: tous.filter((c) => c.camp === 'groupe'), pendingLogQueue: [], pendingCascade: null,
    battle: { combatants: tous, order: tous.map((c) => c.id), turn: 0, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: false } as never,
  });
}

/** Le groupe `heros`, hors combat. */
function horsCombat(heros: Combatant[]): void {
  banc.setState({ scene: SCENE, party: heros, battle: null, pendingLogQueue: [], pendingCascade: null, journal: [] });
}

/** Un banc neuf, pour un témoin. */
function bancNeuf(): void { banc = ouvrirLeBanc({ catalogue: CAT, desFixes: true }); }

const D = (c: Combatant): Designe => ({ id: c.id, nom: nomDe(c) });
const E = (etape: EtapeDuSort): EntreeDuJournal => entreeDEtapeDuSort(etape);
const INC = (c: Combatant, sort: string, issue: IssueDeLIncantation): EntreeDuJournal => ({ sorte: 'incantation', lanceur: nomDe(c), sort: { id: sort }, issue });
/** L'effet que le lancer de `par`, à `dr` DR, pose sur `c`. */
const EFF = (c: Combatant, par: Combatant, dr: number, sort = S, duree: { rounds: number } = { rounds: 3 }, kind: 'sort' | 'priere' = 'sort'): EntreeDuJournal =>
  entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'charMod', characteristic: 'force', mod: 30 }, valeur: 1, duree }, sourceDuLot({ source: { kind, id: sort, lancer: { parId: par.id, dr } }, label: sortDe(sort).label }));
const SO_ = (c: Combatant, raison: Extract<EntreeDuJournal, { sorte: 'sansObjet' }>['raison']): EntreeDuJournal => ({ sorte: 'sansObjet', nom: nomDe(c), raison });

/** Le jet d'incantation figé. */
const jet = (r: Partial<Omit<CastResult, 'sl'>> & { sl: number }): CastResult =>
  ({ cast: true, roll: 33, target: 70, isCritical: false, isFumble: false, ...r, sl: drFixe(r.sl) });

/** Les entrées que le geste pousse au journal du combat. */
function tranche(geste: () => void): EntreeDuJournal[] {
  const avant = get().battle!.log.length;
  geste();
  return get().battle!.log.slice(avant).map((e) => e.entree);
}

/** `lanceur` lance `sort` sur `cible` au jet `result`, puis valide comme la modale ; le jet d'un Projectile porte sa touche
 *  sur la cible, comme au lancer. */
function valider(lanceur: Combatant, cible: Combatant, sort: string, result: CastResult, champs: Partial<IncantationEnCours> = {}): void {
  const jete = champs.missile ? evaluateMissile(relu(lanceur.id), relu(cible.id), sortDe(sort), result, undefined, 0, CAT) : result;
  banc.setState({ ...incantationPosee({ casterId: lanceur.id, targetId: cible.id, spellId: sort, missile: false, result: jete, ...champs }) });
  get().jetValider('cascade');
}
const lancer = (...args: Parameters<typeof valider>): EntreeDuJournal[] => tranche(() => valider(...args));

describe('effet d’Incantation Critique et Diction instinctive (LDB 46 l.28-32 ; LDB 10 l.342)', () => {
  it('C1 : l’effet choisi est dit par l’issue, l’Imparfaite du double est absorbée par le Talent', () => {
    const H = pion('h', 'groupe', 0, [LANCEUR, DICTION]);
    const A = pion('a', 'groupe', 1);
    combat([H, A, pion('e', 'ennemis', 8)]);
    const t = lancer(H, A, S, jet({ roll: 33, sl: 4, isCritical: true }), { critChoice: 'ineluctable' });
    expect(t).toEqual([
      INC(H, S, { genre: 'lance', dr: 4, critique: 'ineluctable' }),
      SO_(H, { motif: 'imparfaiteAbsorbee', par: { kind: 'talent', id: DICTION } }),
      EFF(relu(A.id), H, 4),
    ]);
  });

  it('C2 : la Puissance totale est l’issue, sans autre effet critique (LDB 46 l.31)', () => {
    const H = pion('h', 'groupe', 0, [LANCEUR, DICTION]);
    const A = pion('a', 'groupe', 1);
    combat([H, A, pion('e', 'ennemis', 8)]);
    const t = lancer(H, A, S, jet({ cast: false, roll: 22, sl: 0, isCritical: true, niRequired: 2 }), { critChoice: 'puissance' });
    expect(t).toEqual([
      INC(H, S, { genre: 'puissanceTotale' }),
      SO_(H, { motif: 'imparfaiteAbsorbee', par: { kind: 'talent', id: DICTION } }),
      EFF(relu(A.id), H, 0),
    ]);
  });
});

describe('Résistance à la Magie et Sort sous son NI (LDB 85 l.302 ; LDB 46 l.24)', () => {
  it('C3 : la réduction du DR est une étape, le Sort qui tient son NI atteint la cible', () => {
    const H = pion('h', 'groupe', 0, [LANCEUR]);
    const X = porteurDeRM('e', 1);
    combat([H, X]);
    const t = lancer(H, X, S, jet({ sl: 4, niRequired: 2 }));
    expect(t).toEqual([
      INC(H, S, { genre: 'lance', dr: 4 }),
      E({ etape: 'resistanceALaMagie', cible: D(X), reduction: 2 }),
      EFF(relu(X.id), H, 2),
    ]);
  });

  it('C4 : réduit sous son NI, le Sort reste sans objet sur la cible, à son DR et son NI', () => {
    const H = pion('h', 'groupe', 0, [LANCEUR]);
    const X = porteurDeRM('e', 1);
    combat([H, X]);
    const t = lancer(H, X, S4, jet({ sl: 5, niRequired: 4 }));
    expect(t).toEqual([
      INC(H, S4, { genre: 'lance', dr: 5 }),
      E({ etape: 'resistanceALaMagie', cible: D(X), reduction: 2 }),
      SO_(X, { motif: 'sortSousLeNi', sort: S4, dr: 3, ni: 4 }),
    ]);
  });

  it('C16 : un Projectile raté ne se dit ni résisté ni sous son NI', () => {
    const tranches = [porteurDeRM('e', 5), pion('e', 'ennemis', 5)].map((X) => {
      bancNeuf();
      const H = pion('h', 'groupe', 0, [LANCEUR]);
      combat([H, X]);
      return lancer(H, X, SP, jet({ cast: false, roll: 87, sl: -2, niRequired: 4 }), { missile: true });
    });
    const H = relu('h');
    expect(tranches).toEqual([[INC(H, SP, { genre: 'echec' })], [INC(H, SP, { genre: 'echec' })]]);
  });
});

describe('Sort résisté (LDB 12 l.160)', () => {
  it('C5 : la cible qui l’emporte reste sans objet, nommée avec le Sort', () => {
    const H = pion('h', 'groupe', 0, [LANCEUR]);
    const X = pion('e', 'ennemis', 1);
    combat([H, X]);
    const t = lancer(H, X, SO, jet({ sl: 4, niRequired: 2 }), { opposedOutcome: { [X.id]: issueDeMarge(0) } });
    expect(t).toEqual([INC(H, SO, { genre: 'lance', dr: 4 }), SO_(X, { motif: 'sortResiste', sort: SO })]);
  });
});

describe('Attaques en chaîne (LDB 47 l.338)', () => {
  /** H (BFM 1) en (0, 1), un ennemi lointain qui garde le combat ouvert, et `ennemis`. */
  const chaine = (ennemis: Combatant[]): Combatant => {
    const H = pion('h', 'groupe', 0, [LANCEUR], { characteristics: { 'force-mentale': 15 } } as Partial<Combatant>);
    combat([H, ...ennemis, pion('f', 'ennemis', 11)]);
    return H;
  };
  /** À 1 Blessure, BE 8 : la touche le réduit à 0 sans Blessure critique. */
  const E1 = () => pion('e1', 'ennemis', 5, [], { wounds: blessuresDeBase(30, 1), characteristics: { endurance: 80 } } as Partial<Combatant>);
  const E2 = () => pion('e2', 'ennemis', 6);
  const tir = jet({ sl: 4, niRequired: 2 });

  it('C6 : le rebond est une étape, entre la touche qui abat et celle du maillon', () => {
    const t1 = lancer(chaine([E1()]), E1(), SC, tir, { missile: true });
    bancNeuf();
    const t2 = lancer(chaine([E2()]), E2(), SC, tir, { missile: true });
    bancNeuf();
    const H = chaine([E1(), E2()]);
    const t = lancer(H, E1(), SC, tir, { missile: true });
    expect(t).toEqual([...t1, E({ etape: 'rebond', sort: { id: SC }, cible: D(relu('e2')) }), ...t2]);
  });
});

describe('Colère des dieux (LDB 40 l.36, l.46)', () => {
  it('C7 : le dé des unités sous les Péchés est une étape, la table de la Colère s’ouvre', () => {
    const H = pion('h', 'groupe', 0, [], { sinPoints: 3 });
    const A = pion('a', 'groupe', 1);
    combat([H, A, pion('e', 'ennemis', 8)]);
    const t = lancer(H, A, P, jet({ roll: 22, sl: 2 }));
    expect({ tranche: t, table: get().pendingCascade?.participants.find((e) => e.table)?.table?.tableId }).toEqual({
      tranche: [INC(H, P, { genre: 'lance', dr: 2 }), EFF(relu(A.id), H, 2, P, { rounds: 3 }, 'priere'), E({ etape: 'colere', lanceur: D(H), unites: 2, peche: 3 })],
      table: 'miscast-colere',
    });
  });
});

describe('Maladresse d’une Prière (LDB 40 l.46)', () => {
  it.each([[P, false], [PP, true]] as const)('C7b : %s, Projectile magique %s : la Colère des dieux', (sort, missile) => {
    const H = pion('h', 'groupe', 0, [LANCEUR]);
    const X = pion('e', 'ennemis', 5);
    combat([H, X]);
    valider(H, X, sort, jet({ cast: false, roll: 99, sl: -2, isFumble: true }), { missile });
    expect(get().pendingCascade?.participants.flatMap((p) => (p.incantationImparfaite ? [p.incantationImparfaite.severity] : []))).toEqual(['colere']);
  });
});

describe('Vents convergents (LDB 46 l.126-128 ; LDB 14 l.217)', () => {
  /** H puis A lancent SF sur le même ennemi au même Round : la tranche du second. */
  const secondLancer = (a: Partial<Combatant> = {}): { tranche: EntreeDuJournal[]; A: Combatant; X: Combatant } => {
    const H = pion('h', 'groupe', 0, [LANCEUR]);
    const A = pion('a', 'groupe', 1, [LANCEUR], a);
    const X = pion('e', 'ennemis', 2);
    combat([H, A, X]);
    lancer(H, X, SF, jet({ sl: 4, niRequired: 2 }));
    return { tranche: lancer(relu(A.id), relu(X.id), SF, jet({ sl: 4, niRequired: 2 })), A: relu(A.id), X: relu(X.id) };
  };

  it('C8 : l’Avantage gagné est un fait, sous le Domaine, et gagné ce Round', () => {
    const { tranche: t, A, X } = secondLancer();
    expect({ tranche: t, drapeau: !!A.gainedAdvThisRound }).toEqual({
      tranche: [
        INC(A, SF, { genre: 'lance', dr: 4 }),
        entreeDeFait(A, { genre: 'avantage', cible: A.id, camp: 'groupe', unite: 'avantage', valeur: 1, total: 1 }, { entite: { kind: 'domaine', id: FEU } }),
        EFF(X, A, 4, SF),
      ],
      drapeau: true,
    });
  });

  it('C8b : sans gain, ni fait ni Avantage gagné ce Round', () => {
    const { tranche: t, A, X } = secondLancer({ activeEffects: [distraitDeTest()] });
    expect({ tranche: t, drapeau: !!A.gainedAdvThisRound }).toEqual({ tranche: [INC(A, SF, { genre: 'lance', dr: 4 }), EFF(X, A, 4, SF)], drapeau: false });
  });
});

describe('Focalisation : composant et Harmonisation aethyrique (LDB 46 l.114, l.139, l.143 ; LDB 10 l.554)', () => {
  const focaliseur = (talents: string[], items: Combatant['items'] = []): Combatant => pion('h', 'groupe', 0, talents, {
    characteristics: { 'force-mentale': 30 }, spells: [S], items,
    skills: [{ id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 10 }],
  } as Partial<Combatant>);
  const composantLie = () => Object.assign(itemFromTrappingById(COMPOSANT, idsDeTest, undefined, undefined, CAT)!, { uid: 'comp', sortLie: S });

  /** Un Round de Focalisation de `H` hors combat, au dé `de` : les entrées que sa validation écrit et les tables ouvertes. */
  function focaliser(H: Combatant, de: number): { entrees: EntreeDuJournal[]; tables: (string | undefined)[] } {
    horsCombat([H]);
    get().focaliserLeSort(H.id, S);
    const id = get().pendingCascade!.participants.find((st) => st.kind === 'focalisation')!.id;
    get().jetLancer('cascade', id);
    get().jetImposerLeResultat('cascade', de, id);
    const entrees = capterLesEntrees(banc);
    get().jetValider('cascade');
    return { entrees, tables: (get().pendingCascade?.participants ?? []).filter((st) => st.table).map((st) => st.table?.tableId) };
  }

  it('C9 : le composant ramène la Maladresse Majeure à Mineure, en étape', () => {
    const t = focaliser(focaliseur([]), 88).entrees;
    bancNeuf();
    const poss: EntreeDuJournal[] = [];
    useSpellComponent(focaliseur([], [composantLie()]), S, poss, CAT);
    bancNeuf();
    const H = focaliseur([], [composantLie()]);
    const { entrees, tables } = focaliser(H, 88);
    expect({ entrees, table: tables[0] }).toEqual({
      entrees: [t[0], ...poss, ...t.slice(1), E({ etape: 'imparfaiteDegradee', lanceur: D(H) })],
      table: 'miscast-mineure',
    });
  });

  it('C10 : l’Harmonisation aethyrique absorbe l’Imparfaite d’une Focalisation critique, nommée', () => {
    const H = focaliseur([HARMONIE]);
    const { entrees, tables } = focaliser(H, 33);
    const apres = relu(H.id);
    expect({ entrees, tables }).toEqual({
      entrees: [
        { sorte: 'focalisation', lanceur: nomDe(H), sort: { id: S }, issue: { genre: 'reussie', dr: 1, critique: 'lancable' } },
        SO_(H, { motif: 'imparfaiteAbsorbee', par: { kind: 'talent', id: HARMONIE } }),
        { sorte: 'etendu', test: 'focalisation', porteur: nomDe(H), objet: dataLabel(sortDe(S).label), cumul: apres.focus!.dr, cible: 2 },
      ],
      tables: [],
    });
  });
});

describe('lancer garanti d’un Effet d’auteur (#98)', () => {
  it('C11 : le lancer garanti se dit après l’effet, à DR = NI', () => {
    const H = pion('h', 'groupe', 0, [LANCEUR]);
    const A = pion('a', 'groupe', 1);
    horsCombat([H, A]);
    const entrees = capterLesEntrees(banc);
    applyEffects(get, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: H.id } }, spell: { id: S }, target: { kind: 'entite', entityId: { id: A.id } }, mode: 'forcerLaReussite' }]);
    expect(entrees).toEqual([EFF(relu(A.id), H, 2), INC(H, S, { genre: 'lance', dr: 2, garanti: true })]);
  });
});

describe('Surincantation en Durée (LDB 47 l.28-31)', () => {
  it('C12 : la durée surincantée est celle du fait, sans ligne propre', () => {
    const H = pion('h', 'groupe', 0, [LANCEUR]);
    const A = pion('a', 'groupe', 1);
    combat([H, A, pion('e', 'ennemis', 8)]);
    const t = lancer(H, A, S, jet({ sl: 4, niRequired: 2 }), { overcast: { range: 0, zone: 0, duration: 1, targets: 0, damage: 0, option: 0 } } as Partial<IncantationEnCours>);
    expect(t).toEqual([INC(H, S, { genre: 'lance', dr: 4 }), EFF(relu(A.id), H, 4, S, { rounds: 6 })]);
  });
});

describe('Sort Souffle (LDB 47 l.505 ; LDB 51 l.17)', () => {
  it('C13 : hors combat, le Souffle reste sans place', () => {
    const H = pion('h', 'groupe', 0, [LANCEUR]);
    const A = pion('a', 'groupe', 1);
    horsCombat([H, A]);
    const entrees = capterLesEntrees(banc);
    valider(H, A, SB, jet({ sl: 4, niRequired: 2 }));
    expect(entrees).toEqual([INC(H, SB, { genre: 'lance', dr: 4 }), { sorte: 'sansObjet', nom: dataLabel(sortDe(SB).label), raison: { motif: 'zoneSansPlace' } }]);
  });

  it('C14 : l\'incantation se dit, et l\'absence de Type de Souffle, puis le Test de CT du lanceur s\'ouvre à l\'étape', () => {
    const H = pion('h', 'groupe', 0, [LANCEUR]);
    const X = pion('e', 'ennemis', 3);
    combat([H, X, pion('f', 'ennemis', 11)]);
    expect(lancer(H, X, SB, jet({ sl: 4, niRequired: 2 }))).toEqual([INC(H, SB, { genre: 'lance', dr: 4 }), SO_(H, { motif: 'souffleSansType' })]);
    const [, etape] = get().pendingCascade!.participants;
    expect(etape).toMatchObject({ kind: 'souffleDeSort', actorId: H.id, meta: { souffleDeSort: { cible: X.id, projectile: { sort: { id: SB } } } } });
    expect(etape.result ?? null, 'le dé reste à jeter').toBeNull();
    const suite = tranche(() => { get().jetLancer('cascade', etape.id); get().jetValider('cascade'); });
    expect(suite.some((e) => e.sorte === 'geste' && e.acteur?.id === H.id), 'la manœuvre se joue à la validation').toBe(true);
  });
});

describe('aura anti-Sort (LDB 43 l.139-145)', () => {
  const AURA: ActiveEffect = { label: 'Aura de test', bonus: 0, duration: { scale: 'rounds', left: 5 }, castWard: { radiusM: 4, mod: -20 } };

  /** H vise un ennemi près de W, porteur ou non de l'aura, et lance : les modificateurs du jet, les entrées écrites. */
  function viser(aura: boolean): { mods: unknown; entrees: EntreeDuJournal[] } {
    bancNeuf();
    const H = pion('h', 'groupe', 0, [LANCEUR], {
      characteristics: { intelligence: 40 },
      skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }],
    } as Partial<Combatant>);
    const W = pion('w', 'ennemis', 6, [], aura ? { activeEffects: [AURA] } : {});
    const X = pion('e', 'ennemis', 5);
    combat([H, X, W]);
    const capte = capterLesEntrees(banc);
    banc.setState({ ...incantationPosee({ casterId: H.id, targetId: X.id, spellId: S, missile: false, result: null }) });
    const t = tranche(() => jeterLIncantation(get()));
    return { mods: fenetreDIncantation(get())!.ligne!.mods, entrees: [...t, ...capte] };
  }

  it('C15 : l’aura est un modificateur nommé du jet, jamais une ligne', () => {
    const m = viser(false).mods as unknown[];
    const W = pion('w', 'ennemis', 6);
    const WARD = { label: AURA.label, value: -20, famille: 'jet', ref: effectRef(AURA), by: [{ id: W.id }] };
    expect(viser(true)).toEqual({ mods: [WARD, ...m], entrees: [] });
  });
});
