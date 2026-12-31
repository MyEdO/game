/**
 * La foule qu'un Domaine compte autour du lanceur, et la table des Imparfaites qu'il tire, jouées par les verbes du jeu.
 * Le Domaine, sa table et ses Sorts sont des fixtures. TT 11 l.17-23, l.59-84, l.124, l.298 ; CRB 070 l.71, l.109 ; LDB 46 l.104 ; #7695
 */
import { joue } from '../engine/effetsDActivite';
import type { ActivityDef } from '../engine/activities';
import { beforeEach, describe, expect, it } from 'vitest';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { projeterLesEtats } from '../engine/conditions';
import { optionsDuLancement } from '../engine/optionsDuLancement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant, ConditionInstance } from '../engine/types';
import { DOMAINE_A, DOMAINE_B, SORT_A, SORT_B, SORT_COMMUN, catalogueDesVents } from '../engine/ventsDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { jouerDesOps } from './effets/ops';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { jetNaturelDIncantation } from './combat/incantation';
import { etapeDeFocalisation } from './combat/etapeDeFocalisation';
import { refusDAcquerirLeTalent } from './depenseDePx';
import { pratiquer } from './interlude.testkit';
import type { Scene } from './monde/scene';
import { idDeLIncantation, incantationPosee, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const FOULE = {
  compte: { groupes: [{ groupe: { id: 'orcs' } }, { groupe: { id: 'gobelins' }, pour: 2 }] },
  radiusM: { charOf: 'force-mentale' }, tests: ['focalisation'], dr: 1, isole: -2,
} as const;
const { dr: _dr, ...SANS_DR } = FOULE;
const TABLE = 'imparfaites-de-la-foule';
const rangee = (id: string, min: number, max: number | null, reste: object = {}) => ({ id: `foule-${id}`, min, max, label: `Rangée ${id}`, source: SOURCE, ...reste });
const etat = (id: string, value = 1) => ({ op: 'condition', id: { id }, value });
const RANGEES = [
  rangee('rien', 1, 20),
  rangee('dr', 21, 30, { ops: [{ ...etat('sonne'), valueParDR: { every: 1, amount: 1, apresLePremier: true } }] }),
  rangee('hasard', 31, 40, { sortAuHasard: { radiusM: 10 } }),
  rangee('aire', 41, 50, { ops: [etat('extenue')], autour: { radiusM: 10, parmi: { kind: 'has', who: 'target', what: 'group', ref: { id: 'orcs' } }, auLanceur: [etat('a-terre')] } }),
  rangee('oubli', 51, 60, { ops: [{ op: 'oublierLeSort', auHasard: true }] }),
  rangee('poussee', 61, 70, { test: { when: { kind: 'has', who: 'target', what: 'group', ref: { id: 'gobelins' } }, test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' }, echec: [etat('assourdi')] } }),
  rangee('milieu', 71, 100),
  rangee('ouverte', 101, null),
];
const CHANCE = { id: 'chance-de-test', label: 'Chance de test', dr: 1, attribut: [{ trigger: 'onCastResolved', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'gainResource', resource: 'fortune', amount: 1, finDeRencontre: true }] } } }] };
const PETIT = { ...SORT_COMMUN, id: 'petit-sort-de-test', label: 'Petit Sort', famille: 'mineure' as const, commun: undefined, cn: 0 };
const GRAND = { ...SORT_A, id: 'grand-sort-de-la-foule', label: 'Grand Sort', cn: 24 };
const TRAIT = { ...SORT_A, id: 'projectile-de-la-foule', label: 'Projectile de la foule', missile: true, damage: 4, effects: undefined };

const ZONE = { ...SORT_A, id: 'zone-de-la-foule', label: 'Zone de la foule', target: { kind: 'area', span: 'diameter', metres: 6 } as const };
/** Le souffle du Domaine relève les Orcs Brisés d'alentour. TT 11 l.298 */
const RELEVE = {
  trigger: 'onCastResolved', on: { near: 'soi', radiusM: { charOf: 'force-mentale' }, centreCompris: true, parmi: { kind: 'has', who: 'target', what: 'group', ref: { id: 'orcs' } } },
  flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'removeCondition', id: { id: 'brise' }, all: true }] } },
};

const colifichet = (id: string, champs: object) => ({ id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source: SOURCE, energie: { id: DOMAINE_A.id }, ...champs });
const OBJETS = [
  colifichet('os-de-test', {}),
  colifichet('galet-de-test', { energie: undefined }),
  colifichet('hochet-de-test', { passive: [{ op: 'fouleComptee', groupe: { id: 'orcs' }, count: { dice: { n: 1, sides: 10 } } }] }),
  colifichet('breloque-de-test', { effects: [{ trigger: 'onSortSubi', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [etat('a-terre')] } } }] }),
];

let fond: Catalogue;
let banc: Banc;
const g = () => banc.getState();

function catalogue(coeur: '4e' | '5e' = '4e'): Catalogue {
  const livre = livreDe(catalogueDesVents(fond, { 'magie-vdm-incantation': false }, PETIT, GRAND, TRAIT, ZONE));
  return catalogueDeTest({
    ...livre, coeur,
    'miscast.json': [...livre['miscast.json']!, { id: TABLE, type: 'miscast', label: 'Imparfaites de la foule', die: { n: 1, sides: 100 }, source: SOURCE, entries: RANGEES } as never],
    'trappings.json': [...livre['trappings.json']!, ...OBJETS] as never,
    'activities.json': [...livre['activities.json']!, ...livre['activities.json']!.flatMap((a) => (a.where ? [{ ...a, id: `${a.id}-de-test`, where: undefined }] : []))] as never,
    'domains.json': livre['domains.json']!.map((d) => (d.id === DOMAINE_A.id ? {
      ...d, castBonus: FOULE, sortsSansDomaine: true, surincantation: [{ options: [CHANCE] }], effects: [RELEVE],
      contrecoup: { imparfaites: { table: { id: TABLE }, foule: { radiusM: { bonusOf: 'force-mentale' }, mod: 2 } }, etranger: { sauf: ['orcs'], exposition: 'mineure' } },
      variants: [{ when: { coeur: '5e' }, castBonus: { ...SANS_DR, donne: 'avantage' } }],
    } as never : d.id === DOMAINE_B.id ? { ...d, onlyGroups: ['orcs'] } as never : d)),
  });
}

const SCENE = { id: 's', label: 'Plaine', dimensions: { w: 60, h: 3 }, layers: [{ z: 0, tiles: Array(180).fill('sol') }], entities: [], dialogues: [], triggers: [] } as unknown as Scene;
const pion = (id: string, x: number, groups: string[] = [], over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, camp: 'ennemis', label: id, pos: { x, y: 1 }, wounds: blessuresDeBase(40), groups, ...over } as never);
const orc = (id: string, x = 3, over: Partial<Combatant> = {}) => pion(id, x, ['orcs'], over);
const gobelin = (id: string, x = 4, over: Partial<Combatant> = {}) => pion(id, x, ['gobelins-et-snotlings'], over);
const snotling = (id: string, x = 5) => pion(id, x, ['gobelins-et-snotlings', 'snotlings']);
const porteur = (c: Combatant, id: ConditionInstance['id'], value: number) => { projeterLesEtats(c, [{ id, value }]); return c; };
const chaman = (domaine = DOMAINE_A.id, over: Partial<Combatant> = {}) => pion('w', 2, ['orcs'], {
  camp: 'groupe', characteristics: { 'force-mentale': 40, intelligence: 60 } as never,
  skills: [{ id: 'focalisation', spec: domaine, characteristic: 'force-mentale', advances: 20 }, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }] as never,
  talents: [{ talentId: 'magie-des-arcanes', spec: domaine, times: 1 }, { talentId: 'magie-mineure', times: 1 }] as never,
  spells: [SORT_A.id, SORT_B.id, SORT_COMMUN.id, PETIT.id, GRAND.id, TRAIT.id, ZONE.id], ...over,
});

function poser(autres: Combatant[] = [], c = chaman(), enCombat = true) {
  const tous = [c, ...autres];
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', enSceneDepuis: 0, scene: SCENE as never, partyPos: { x: 2, y: 1 } as never,
    party: tous.filter((x) => x.camp === 'groupe'), pendingCascade: null, suspendedCascades: [], pendingLogQueue: [], journal: [], flags: {},
    battle: enCombat ? { combatants: tous, order: tous.map((x) => x.id), turn: 0, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: false } as never : null,
  });
  return g().battle?.combatants[0] ?? g().party[0];
}
/** Un exemplaire de l'objet de fixture `id`, porté ou au sac. */
const objet = (id: string, uid: string, equipped = true) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, g().catalogue)!, uid, equipped });
const sortDe = (id: string) => entreeDe('spells', id, g().catalogue)!;
const jetDIncantation = (c: Combatant, sort: string) => jetNaturelDIncantation(g(), { missile: false }, c, c, sortDe(sort), g().catalogue);
/** Ce que la foule écrit à la Focalisation et à l'Incantation du Grand Sort : ses lignes de DR, ses sources d'Avantage. */
function auxTests(c: Combatant) {
  const lignes = (l: readonly { label: unknown; dr: number }[] = []) => l.map(({ label, dr }) => [label, dr]);
  const f = etapeDeFocalisation(g, c, sortDe(GRAND.id))!;
  const i = jetDIncantation(c, GRAND.id);
  return { focalisation: lignes(f.modsDR), incantation: lignes(i.env.foule), avantages: { focalisation: ('sources' in f && f.sources) || [], incantation: i.sources } };
}
/** Le Test d'Incantation de `sort` tombe à `de` ; rend le tirage d'Imparfaite qu'il ouvre. */
function incanter(de: number, sort: string, cible = 'w') {
  if (g().battle) banc.setState({ ...incantationPosee({ casterId: 'w', targetId: cible, spellId: sort, missile: false, result: null }) });
  else g().incanterLeSort('w', sort, cible);
  jeterLIncantation(g());
  g().jetImposerLeResultat('cascade', de, idDeLIncantation(g()));
  if (incantationEnCours(g())?.result?.isCritical) g().jetRegler('cascade', 'effetCritique', 'ineluctable', idDeLIncantation(g()));
  g().jetValider('cascade');
  return (g().pendingCascade?.participants ?? []).flatMap((p) => (p.incantationImparfaite ? [p.incantationImparfaite] : []))[0];
}
const drainer = (de: number, autre = 1) => draineCascade(g, 200, (etape) => (etape.incantationImparfaite ? de : autre));
const etatsDe = (id: string) => Object.fromEntries(g().battle!.combatants.find((c) => c.id === id)!.conditions.map((e) => [e.id, e.value]));
const blessuresDe = (id: string) => 40 - g().battle!.combatants.find((c) => c.id === id)!.wounds.current;

const recomposer = (coeur: '4e' | '5e' = '4e') => { banc.recomposer(catalogue(coeur)); };
beforeEach(() => {
  banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  fond = g().catalogue;
  recomposer();
});

describe('ce que la foule donne à la Focalisation (TT 11 l.21-22)', () => {
  it('+1 DR par Orc, +1 par paire de Gobelins, à l’inférieur ; ni le lanceur ni un Snotling ne comptent', () => {
    const vu = auxTests(poser([orc('o1'), orc('o2'), gobelin('g1'), gobelin('g2'), gobelin('g3'), snotling('s1'), snotling('s2'), pion('humain', 3)]));
    expect(vu.focalisation).toEqual([['2 × Orcs', 2], ['3 × Gobelins', 1]]);
    expect(vu.incantation).toEqual([]);
  });

  it('hors de portée ou hors de combat, un Orc ne compte pas ; il suffit à rompre l’isolement s’il vit', () => {
    const loin = orc('loin', 50), sonne = porteur(orc('ko'), 'inconscient', 1);
    expect(auxTests(poser([loin, sonne])).focalisation).toEqual([]);
    expect(auxTests(poser([orc('mort', 3, { dead: true })])).focalisation).toEqual([['Seul de son peuple', -2]]);
  });

  it('seul de son peuple : −2 DR aux deux Tests, au Sort du Domaine comme au Sort sans Domaine', () => {
    for (const sort of [GRAND.id, PETIT.id]) {
      const c = poser([snotling('s1'), pion('humain', 3)]);
      expect(jetDIncantation(c, sort).env.foule, sort).toEqual([expect.objectContaining({ label: 'Seul de son peuple', dr: -2 })]);
    }
  });

  it('hors combat, le groupe compte à ses côtés', () => {
    const c = poser([orc('o1', 3, { camp: 'groupe' })], undefined, false);
    expect(auxTests(c).focalisation).toEqual([['1 × Orcs', 1]]);
  });

  it('le praticien d’un autre Domaine n’en reçoit rien', () => {
    const c = poser([], chaman(DOMAINE_B.id));
    const jet = jetDIncantation(c, SORT_B.id);
    expect(jet.env.foule).toEqual([]);
    const imparfaite = incanter(33, SORT_B.id);
    expect(imparfaite).toMatchObject({ severity: 'mineure' });
    expect(imparfaite).not.toHaveProperty('table');
  });

  it('5e : l’Avantage remplace le DR à la Focalisation seule, dès une unité ; l’isolement demeure', () => {
    recomposer('5e');
    const avec = auxTests(poser([orc('o1'), orc('o2')]));
    expect(avec.focalisation).toEqual([]);
    expect(avec.avantages).toEqual({ focalisation: [expect.objectContaining({ sens: 'avantage' })], incantation: [] });
    expect(auxTests(poser([orc('loin', 50)])).avantages.focalisation).toEqual([]);
    expect(auxTests(poser()).incantation).toEqual([['Seul de son peuple', -2]]);
  });
});

describe('la table des Imparfaites du Domaine (TT 11 l.17, l.23)', () => {
  /** Quatre mètres de rayon (Bonus de Force Mentale) : `loin` est dehors. */
  const foule = () => [orc('o1', 3), gobelin('g1', 3), gobelin('g2', 4), orc('loin', 12)];

  it.each([SORT_A.id, SORT_COMMUN.id, PETIT.id])('%s : sa table, +2 par unité à portée', (sort) => {
    poser(foule());
    expect(incanter(33, sort)).toMatchObject({ severity: 'mineure', table: TABLE, mod: 4 });
  });

  it('la Majeure d’une Maladresse de Focalisation la tire aussi', () => {
    poser(foule());
    g().focaliserLeSort('w', GRAND.id);
    avanceEtapeCascade(g, () => 88);
    expect((g().pendingCascade?.participants ?? []).flatMap((p) => p.incantationImparfaite ?? [])).toEqual([expect.objectContaining({ severity: 'majeure', table: TABLE, mod: 4 })]);
  });

  it('le modificateur porte le jet dans la rangée ouverte, et la fenêtre le montre', () => {
    poser(foule());
    incanter(33, SORT_A.id);
    const etape = () => g().pendingCascade!.participants.find((p) => p.incantationImparfaite)!;
    expect(etape().table).toMatchObject({ tableId: TABLE, mod: 4 });
    drainer(98);
    expect(JSON.stringify([g().journal, g().battle!.log])).toContain('foule-ouverte');
  });
});

describe('les rangées (TT 11 l.65, l.70, l.71)', () => {
  it('le DR du Test qui a raté compte à la rangée', () => {
    poser([orc('loin', 50)]);
    const { dr } = incanter(33, SORT_A.id)!;
    expect(dr, 'prémisse : plus d’un DR').toBeGreaterThan(1);
    drainer(25);
    expect(etatsDe('w').sonne).toBe(dr);
  });

  it('`auLanceur` au lanceur, le reste à ceux que `parmi` retient', () => {
    poser([orc('o1', 3), pion('humain', 3)]);
    incanter(33, SORT_A.id, 'humain');
    drainer(45);
    expect([etatsDe('w'), etatsDe('o1'), etatsDe('humain')]).toEqual([{ 'a-terre': 1 }, { extenue: 1 }, {}]);
  });

  it('le Sort au hasard : un dé tire sa cible parmi ceux de l’aire, le lanceur compris', () => {
    poser([orc('o1', 3), pion('humain', 4), orc('loin', 50)]);
    incanter(33, SORT_A.id, 'loin');
    const avant = blessuresDe('humain');
    const kinds = draineCascade(g, 200, (etape) => (etape.incantationImparfaite ? 35 : etape.kind === 'sortAuHasard' ? 3 : 1));
    expect(kinds).toContain('sortAuHasard');
    expect([blessuresDe('humain') - avant, blessuresDe('o1'), blessuresDe('w')]).toEqual([1, 0, 0]);
  });

  it('la Zone d’Effet du Sort détourné frappe aussi les voisins de sa cible', () => {
    poser([orc('o1', 5), orc('o2', 6), orc('loin', 50)]);
    incanter(33, ZONE.id, 'loin');
    const avant = ['o1', 'o2', 'w'].map(blessuresDe);
    draineCascade(g, 200, (etape) => (etape.incantationImparfaite ? 35 : etape.kind === 'sortAuHasard' ? 2 : 1));
    expect(['o1', 'o2', 'w'].map(blessuresDe).map((b, i) => b - avant[i])).toEqual([1, 1, 0]);
  });

  it('seul dans l’aire, le lanceur prend son Sort sans tirage ; un Projectile lui inflige ses Dégâts', () => {
    poser([orc('loin', 50)]);
    banc.setState({ ...incantationPosee({ casterId: 'w', targetId: 'loin', spellId: TRAIT.id, missile: true, result: null }) });
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', 33, idDeLIncantation(g()));
    g().jetRegler('cascade', 'effetCritique', 'ineluctable', idDeLIncantation(g()));
    g().jetValider('cascade');
    expect(blessuresDe('w')).toBe(0);
    expect(drainer(35)).not.toContain('sortAuHasard');
    expect(blessuresDe('w')).toBeGreaterThan(0);
  });
});

describe('ce que le lanceur compte au-delà de la scène (TT 11 l.92, l.112, l.276)', () => {
  type Comptee = Extract<GameOp, { op: 'fouleComptee' }>;
  const quiCompte = (...ops: Omit<Comptee, 'op'>[]) => {
    const c = chaman();
    applyOps(c, ops.map((o) => ({ op: 'fouleComptee', ...o })), { idNeuf: idsDeTest, auteurId: null, catalogue: g().catalogue });
    return c;
  };
  const imparfaite = () => incanter(33, SORT_A.id)?.mod;

  it('toujours isolé : la foule ne donne rien, ni au Test ni à l’Imparfaite', () => {
    expect(auxTests(poser([orc('o1'), orc('o2')], quiCompte({ isole: true })))).toMatchObject({ focalisation: [['Seul de son peuple', -2]], incantation: [['Seul de son peuple', -2]] });
    expect(imparfaite() ?? 0).toBe(0);
  });

  it('les membres comptés s’ajoutent à ceux de la scène, aux Tests comme à l’Imparfaite, et rompent l’isolement', () => {
    const c = quiCompte({ groupe: { id: 'orcs' }, count: 3 });
    expect(auxTests(poser([], c))).toMatchObject({ focalisation: [['3 × Orcs', 3]], incantation: [] });
    expect(auxTests(poser([orc('o1')], c)).focalisation).toEqual([['4 × Orcs', 4]]);
    expect(imparfaite()).toBe(8);
  });

  it('le nombre brut s’ajoute tel quel à l’Imparfaite, sans compter deux fois', () => {
    const c = quiCompte({ groupe: { id: 'gobelins' }, count: 7, brutAuxImparfaites: true });
    expect(auxTests(poser([orc('o1'), gobelin('g1')], c)).focalisation).toEqual([['1 × Orcs', 1], ['8 × Gobelins', 4]]);
    expect(imparfaite()).toBe(2 + 7);
  });
});

describe('les objets du chaman (TT 11 l.108, l.112)', () => {
  it('le nombre de l’exemplaire se tire une fois pour toutes', () => {
    const compte = (uid: string) => auxTests(poser([], chaman(DOMAINE_A.id, { items: [objet('hochet-de-test', uid)] }))).focalisation[0]?.[1];
    const tires = Array.from({ length: 12 }, (_, i) => compte(`hochet-${i}`));
    expect(tires.every((n) => typeof n === 'number' && n >= 1 && n <= 10)).toBe(true);
    expect(new Set(tires).size).toBeGreaterThan(1);
    expect(Array.from({ length: 12 }, (_, i) => compte(`hochet-${i}`))).toEqual(tires);
  });

  it('un Sort lancé éveille l’objet de sa cible ; manqué, ou lancé sur un autre, non', () => {
    const joue = (de: number, cible: string) => {
      poser([orc('o1', 3, { items: [objet('breloque-de-test', 'b')] }), pion('humain', 3)]);
      incanter(de, SORT_A.id, cible);
      drainer(75);
      return etatsDe('o1')['a-terre'] ?? 0;
    };
    expect([joue(21, 'o1'), joue(97, 'o1'), joue(21, 'humain')]).toEqual([1, 0, 0]);
  });
});

describe('l’Imparfaite qu’une op ouvre (TT 11 l.17)', () => {
  const ouvrir = (c: Combatant) => {
    poser([orc('o1')], c);
    jouerDesOps(g, banc.setState, g().battle!.combatants[0], [{ op: 'incantationImparfaite', gravite: 'mineure' }], { idNeuf: g().forgerUnId, auteurId: null, catalogue: g().catalogue });
    return (g().pendingCascade?.participants ?? []).flatMap((p) => p.incantationImparfaite ?? [])[0];
  };

  it('tire la table de son Domaine et sa foule ; celui d’un autre Domaine, la commune', () => {
    expect(ouvrir(chaman())).toMatchObject({ severity: 'mineure', table: TABLE, mod: 2 });
    expect(ouvrir(chaman(DOMAINE_B.id))).not.toHaveProperty('table');
  });
});

describe('l’Imparfaite qu’il garde de relancer (TT 11 l.294)', () => {
  it('se retire une fois à la même table, et le second tirage tient', () => {
    const c = chaman();
    applyOps(c, [{ op: 'relanceTenue', jets: ['imparfaite'] }], { idNeuf: idsDeTest, auteurId: null, catalogue: g().catalogue });
    poser([orc('loin', 50)], c);
    const { dr } = incanter(33, SORT_A.id)!;
    const tables: (string | undefined)[] = [];
    let des = [55, 25];
    const kinds = draineCascade(g, 200, (etape) => {
      if (etape.kind === 'imparfaiteARelancer' || !etape.incantationImparfaite) return 1;
      tables.push(etape.table?.tableId);
      const [de, ...reste] = des;
      des = reste;
      return de;
    });
    expect([kinds.filter((k) => k === 'imparfaiteARelancer').length, tables]).toEqual([1, [TABLE, TABLE]]);
    expect([g().battle!.combatants[0].spells!.length, etatsDe('w').sonne]).toEqual([7, dr]);
  });
});

describe('les rangées d’oubli et de Test gardé (TT 11 l.66, l.80)', () => {
  it('l’oubli : un dé tire le Sort perdu parmi ceux du chaman, et lui seul', () => {
    const { spells } = poser([orc('loin', 50)]);
    const avant = [...spells!];
    incanter(33, SORT_A.id);
    draineCascade(g, 200, (etape) => (etape.incantationImparfaite ? 55 : 2));
    expect(g().battle!.combatants[0].spells).toEqual(avant.filter((_, i) => i !== 1));
  });

  it.each([[['orcs'], undefined], [['orcs', 'gobelins-et-snotlings'], 1]])('du Groupe %j, le Test de la rangée laisse %s Assourdi', (groups, assourdi) => {
    poser([orc('loin', 50)], chaman(DOMAINE_A.id, { groups }));
    incanter(33, SORT_A.id);
    drainer(65, 99);
    expect(etatsDe('w').assourdi).toBe(assourdi);
  });
});

describe('qui apprend le Domaine d’un peuple (TT 11 l.25-57)', () => {
  it('le Talent du Domaine réservé se refuse hors de ses Groupes', () => {
    const refus = (groups: string[], spec: string) => refusDAcquerirLeTalent(chaman('aucun', { groups, talents: [] }), 'magie-des-arcanes', spec, g().catalogue);
    expect(refus(['orcs'], DOMAINE_B.id)).toBeNull();
    expect(refus([], DOMAINE_B.id)).toMatchObject({ raison: { motif: 'interditALEspece' } });
    expect(refus([], DOMAINE_A.id)).toBeNull();
  });
});

describe('l’étranger qui manie l’énergie du Domaine (TT 11 l.114-120)', () => {
  const imparfaitesDe = () => (g().pendingCascade?.participants ?? []).flatMap((p) => p.incantationImparfaite ?? []);
  const exposition = () => JSON.stringify([g().pendingCascade, g().suspendedCascades, g().battle!.log]).includes('orruption');

  it('un Test manqué : une Exposition et un tirage sur sa table ; celui des siens, rien', () => {
    poser([orc('o1')], chaman(DOMAINE_A.id, { groups: [] }));
    incanter(97, SORT_A.id);
    expect(imparfaitesDe()).toEqual([expect.objectContaining({ severity: 'mineure', table: TABLE })]);
    expect(exposition()).toBe(true);
    poser([orc('o1')]);
    incanter(97, SORT_A.id);
    expect([imparfaitesDe(), exposition()]).toEqual([[], false]);
  });

  it('une réussite, ou le Sort d’un autre Domaine, ne l’expose pas', () => {
    poser([orc('o1')], chaman(DOMAINE_A.id, { groups: [] }));
    incanter(21, SORT_A.id);
    expect([imparfaitesDe(), exposition()]).toEqual([[], false]);
    poser([orc('o1')], chaman(DOMAINE_B.id, { groups: [] }));
    incanter(97, SORT_B.id);
    expect([imparfaitesDe(), exposition()]).toEqual([[], false]);
  });

  it.each([[true, 1], [false, 0]] as const)('l’objet qu’il tient (%s) l’expose à tout Test de magie manqué, posé il ne l’expose plus', (equipped, n) => {
    poser([orc('o1')], chaman(DOMAINE_B.id, { groups: [], items: [objet('os-de-test', 'os', equipped)] }));
    incanter(97, SORT_B.id);
    expect(imparfaitesDe().filter((x) => x.table === TABLE)).toHaveLength(n);
  });

  const risques = () => [imparfaitesDe().filter((x) => x.table === TABLE).length, JSON.stringify([g().pendingCascade, g().suspendedCascades, g().journal]).includes('orruption')];
  const SAVANT = [
    { id: 'savoir', spec: 'magie', characteristic: 'intelligence', advances: 10 },
    ...['recherche', 'evaluation', 'intuition'].map((id) => ({ id, characteristic: 'intelligence', advances: 10 })),
  ] as never;
  const curieux = (groups: string[], over: Partial<Combatant> = {}) => chaman(DOMAINE_B.id, {
    groups, skills: SAVANT, talents: [{ talentId: 'detection-d-artefact', times: 1 }] as never,
    items: ['os-de-test', 'galet-de-test'].map((id) => ({ ...objet(id, id, false), identified: false })), ...over,
  });
  /** L'Activité que `qui` reconnaît, son Test au dé `de`. */
  function sActiver(c: Combatant, qui: (a: ActivityDef) => boolean, cibles: Parameters<typeof pratiquer>[3], de: number) {
    poser([], c, false);
    banc.setState({ interlude: { semaines: 1, phase: 'activities', perHero: { w: { left: 3, granted: 3, revenueBrass: 0 } } } });
    pratiquer(g, 'w', g().catalogue['activities.json']!.find((a) => qui(a) && !a.where)!.id, cibles);
    avanceEtapeCascade(g, () => de);
  }

  it.each(['visible', 'activation'])('l’étude de l’objet (%s) : l’étranger qui la rate s’expose et tire une fois ; les siens, l’objet sans énergie et la réussite, rien', (apprend) => {
    for (const [groups, itemUid, de, du] of [[[], 'os-de-test', 75, [1, true]], [['orcs'], 'os-de-test', 75, [0, false]], [[], 'galet-de-test', 75, [0, false]], [[], 'os-de-test', 5, [0, false]]] as const) {
      sActiver(curieux([...groups]), (a) => JSON.stringify(a.flow ?? {}).includes(`"apprend":"${apprend}"`), { itemUid }, de);
      expect(risques(), `${groups} ${itemUid} ${de}`).toEqual(du);
    }
  });

  it('l’apprentissage d’un de ses Sorts : de même', () => {
    for (const [groups, de, du] of [[[], 95, [1, true]], [['orcs'], 95, [0, false]], [[], 5, [0, false]]] as const) {
      const c = chaman(DOMAINE_A.id, { groups: [...groups], skills: SAVANT, xp: 1000, characteristics: { 'force-mentale': 10, intelligence: 19 } as never, spells: [SORT_COMMUN.id, GRAND.id, TRAIT.id] } as never);
      sActiver(c, joue('memoriserLeSort'), { spellId: SORT_A.id }, de);
      expect(risques(), `${groups} ${de}`).toEqual(du);
    }
  });

  it.each(['evaluation', 'detection'] as const)('le Test de l’objet qu’il examine (%s) : de même', (mode) => {
    for (const [groups, uid, de, du] of [[[], 'os-de-test', 95, [1, true]], [['orcs'], 'os-de-test', 95, [0, false]], [[], 'galet-de-test', 95, [0, false]], [[], 'os-de-test', 5, [0, false]]] as const) {
      poser([], curieux([...groups]), false);
      g().evaluerLObjet(uid, mode);
      avanceEtapeCascade(g, () => de);
      expect(risques(), `${groups} ${uid} ${de}`).toEqual(du);
    }
  });

  it('le Test manqué qui tire déjà sa table ne la tire qu’une fois', () => {
    poser([orc('o1')], chaman(DOMAINE_A.id, { groups: [] }));
    incanter(99, SORT_A.id);
    expect(imparfaitesDe()).toHaveLength(1);
  });
});

describe('l’option que le Domaine ouvre (TT 11 l.124)', () => {
  const offertes = (c: Combatant, sort: string) => optionsDuLancement(c, sortDe(sort), g().catalogue).flatMap((grp) => (grp.options ?? []).map((o) => o.cle));

  it('à tout Sort de qui le pratique, sans Domaine compris, à nul autre praticien', () => {
    const cle = `domains:${DOMAINE_A.id}:chance-de-test`;
    for (const sort of [SORT_A.id, PETIT.id]) expect(offertes(chaman(), sort)).toContain(cle);
    expect(offertes(chaman(DOMAINE_B.id), PETIT.id)).not.toContain(cle);
  });

  it('achetée d’un DR, elle donne un Point de Chance au-delà du maximum', () => {
    poser([orc('o1')], chaman(DOMAINE_A.id, { fortune: 2, fate: { value: 2 } } as never));
    banc.setState({ ...incantationPosee({ casterId: 'w', targetId: 'o1', spellId: SORT_A.id, missile: false, result: null }) });
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', 21, idDeLIncantation(g()));
    g().jetRegler('cascade', 'optionsDeSurincantation', [`domains:${DOMAINE_A.id}:chance-de-test`], idDeLIncantation(g()));
    const avant = g().battle!.combatants[0].fortune;
    g().jetValider('cascade');
    expect(g().battle!.combatants[0].fortune).toBe((avant ?? 0) + 1);
  });
});

describe('ce que fait le Domaine à l’Incantation résolue (TT 11 l.298)', () => {
  it('l’attribut relève les membres de son Groupe à portée, et eux seuls', () => {
    poser([orc('o1', 4), pion('humain', 4), orc('loin', 50)].map((c) => porteur(c, 'brise', 2)));
    incanter(21, SORT_A.id, 'loin');
    expect(['o1', 'humain', 'loin'].map((id) => etatsDe(id).brise ?? 0)).toEqual([0, 2, 2]);
  });
});
