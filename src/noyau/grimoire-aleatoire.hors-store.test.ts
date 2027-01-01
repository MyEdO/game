/**
 * Le grimoire aléatoire : ses six colonnes, ce que ses Particularités changent au NI et aux PX, et le Test étendu qui ouvre les Sorts
 * d'un livre codé ou incomplet. Les Sorts, les Domaines, les tables et les Particularités sont des fixtures. VDM 76 l.81-95
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { rangeeNommee } from '../data/schemas/catalogue/effectTables';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { desDeclaresDe } from '../engine/faitsDOp';
import { canCastFromGrimoire, carriedGrimoire, ecrireLeGrimoire, grimoiresPortes, spellCost } from '../engine/grimoire';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { porteUneAura, resteAApprendre } from '../engine/items/connaissance';
import { niSansFocalisation } from '../engine/magic';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { makeRNG } from '../engine/dice';
import type { ItemInstance } from '../engine/types';
import { DOMAINE_A, DOMAINE_B, SORT_A, SORT_A_BIS, SORT_B, SORT_COMMUN, catalogueDesVents } from '../engine/ventsDeTest.testkit';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { effectiveSpellOf } from './combat/surincantation';
import { gestesDeLObjet } from './gestesDeLObjet';
import { jouerLeRound, testEtendu } from './testEtendu.testkit';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const LIVRE = 'livre-de-test';
const NI = SORT_A.cn!;
const TROP_HAUT = { ...SORT_A, id: 'sort-a-trop-haut-de-test', cn: NI + 1 } as typeof SORT_A;
const MINEUR = { ...SORT_A, id: 'sort-mineur-de-test', cn: 0, famille: 'mineure', domain: undefined } as typeof SORT_A;

const qualite = (id: string, capabilities?: object, vue = true) => ({
  id, type: 'qualities', label: id, polarite: 'defaut', subType: 'particularite', ...(vue ? { aspect: true } : {}), propreA: 'isGrimoire', desc: 'Particularité de fixture.', source: SOURCE, ...(capabilities ? { capabilities } : {}),
});
const TEST = { skill: { id: 'recherche' }, difficulty: 'intermediaire' };
const QUALITES = [
  qualite('q-nue'), qualite('q-mal-ecrite', { niDesSorts: { avant: 1 } }), qualite('q-claire', { niDesSorts: { apres: -1 } }),
  qualite('q-chere', { pxDesSorts: 50 }), qualite('q-soignee', { pxDesSorts: -50 }), qualite('q-codee', { sortsFermes: { test: TEST, drParSort: 20, minutesParTest: 60 } }),
  qualite('q-fausse', { sansSort: true }, false), qualite('q-un'), qualite('q-deux'),
];

/** Les rangées de chaque étape, à une face chacune, dans l'ordre du dé. */
const ETAPES = {
  type: ['livre', 'rouleau'], nombre: ['deux', 'neuf'], ni: ['bas', 'haut'], domaine: ['a', 'commun', 'mineur', 'a-ou-b'],
  une: ['rien', 'inclut', 'fausse'], autre: ['un', 'deux', 'relance'],
} as const;
type Etape = keyof typeof ETAPES;
const table = ([etape, rangees]: [string, readonly string[]]) => ({
  id: `table-${etape}`, type: 'tables', kind: 'tiree', label: etape, source: SOURCE, die: { n: 1, sides: rangees.length }, stake: { key: { dataset: 'flux', kind: 'tirage-de-generateur' } },
  entries: rangees.map((id, i) => ({ id: `${etape}-${id}`, min: i + 1, max: i + 1, label: id, ops: [] })),
});
const lu = (etape: Etape, parRangee: Record<string, unknown>) => ({ etape: { id: etape }, parRangee: Object.fromEntries(Object.entries(parRangee).map(([id, v]) => [`${etape}-${id}`, v])) });
const qualites = (...ids: string[]) => ({ qualities: ids.map((id) => ({ id })) });
const GENERATEUR = {
  id: 'grimoire-de-test', type: 'generateurs', label: 'Grimoire', source: SOURCE,
  etapes: Object.keys(ETAPES).map((id) => ({ id, label: id, tirage: { sur: 'table', table: { id: `table-${id}`, type: 'table' } } })),
  sortie: {
    genre: 'grimoire', nombre: lu('nombre', { deux: 2, neuf: 9 }), niMax: lu('ni', { bas: NI, haut: NI + 1 }),
    fonds: lu('domaine', { a: { domains: [{ id: DOMAINE_A.id }] }, commun: { communs: true }, mineur: { mineurs: true }, 'a-ou-b': { domains: [{ id: DOMAINE_A.id }, { id: DOMAINE_B.id }] } }),
    apports: [
      lu('type', { livre: {}, rouleau: qualites('q-nue') }),
      lu('une', { rien: {}, inclut: { ajoute: { communs: true, mineurs: true } }, fausse: qualites('q-fausse') }),
      lu('autre', { un: qualites('q-un'), deux: qualites('q-deux', 'q-un'), relance: { relances: 2 } }),
    ],
  },
};

let banc: Banc;
const g = () => banc.getState();
/** Le catalogue `fond`, ses seuls Sorts, tables et générateur de grimoire ceux des fixtures. */
function composer(fond: Catalogue): Catalogue {
  const base = livreDe(catalogueDesVents(fond, { 'grimoire-rituel-pourcent': 0 }, TROP_HAUT, MINEUR));
  return catalogueDeTest({
    ...base,
    'spells.json': [SORT_A, SORT_A_BIS, TROP_HAUT, SORT_B, SORT_COMMUN, MINEUR],
    'qualities.json': [...base['qualities.json']!, ...QUALITES],
    'tables.json': [...base['tables.json']!, ...Object.entries(ETAPES).map(table)],
    'generateurs.json': [GENERATEUR],
  } as never);
}
beforeEach(() => {
  banc = ouvrirLeBanc({ desFixes: false });
  banc.recomposer(composer(g().catalogue));
});

/** Le grimoire né des rangées `rangees`, la première de chaque étape sinon ; `relances` : les rangées des jets de plus. */
function tirer(rangees: Partial<Record<Etape, string>> = {}, relances: string[] = [], objet = objetDeTest('grimoire', { uid: LIVRE })): { livre: ItemInstance; champs: string[] } {
  const champs: string[] = [];
  const livre = ecrireLeGrimoire(objet, (champ) => {
    champs.push(champ);
    const [, etape, rang] = /^rangee-([a-z]+)(?:-(\d+))?$/.exec(champ) ?? [];
    if (!etape) return champ === 'grimoire' ? 100 : 1;
    const noms: readonly string[] = ETAPES[etape as Etape];
    const voulue = rang ? relances[Number(rang) - 1] : rangees[etape as Etape];
    return 1 + (voulue === undefined ? 0 : noms.indexOf(voulue));
  }, g().catalogue);
  return { livre, champs };
}
const ids = ({ livre }: { livre: ItemInstance }) => [...livre.sortsEcrits!].sort();
const posees = ({ livre }: { livre: ItemInstance }) => livre.qualities.map((q) => q.id);
const tri = (...sorts: { id: string }[]) => sorts.map((s) => s.id).sort();

describe('les six colonnes (VDM 76 l.81-95)', () => {
  it('se tirent toutes les six, une fois', () => {
    expect(tirer().champs.filter((c) => c.startsWith('rangee-'))).toEqual(Object.keys(ETAPES).map((e) => `rangee-${e}`));
  });
  it('rien ne s’écrit tant qu’un jet manque', () => {
    const vierge = objetDeTest('grimoire');
    expect(ecrireLeGrimoire(vierge, (champ) => (champ === 'rangee-autre' ? undefined : 1), g().catalogue)).toBe(vierge);
  });
  it('bornent le nombre et le NI ; tous y sont quand ils sont moins', () => {
    expect([ids(tirer()), ids(tirer({ nombre: 'neuf' })), ids(tirer({ nombre: 'neuf', ni: 'haut' }))]).toEqual([
      tri(SORT_A, SORT_A_BIS), tri(SORT_A, SORT_A_BIS), tri(SORT_A, SORT_A_BIS, TROP_HAUT),
    ]);
    expect(ids(tirer({ ni: 'haut' }))).toHaveLength(2);
  });
  it('un Domaine ne donne que les siens, « Arcane » les communs, « Mineur » les mineurs, et plusieurs Domaines un seul, au dé', () => {
    const avec = (domaine: string) => tirer({ nombre: 'neuf', domaine });
    expect([ids(avec('commun')), ids(avec('mineur')), ids(avec('a-ou-b'))]).toEqual([tri(SORT_COMMUN), tri(MINEUR), tri(SORT_A, SORT_A_BIS)]);
    expect(avec('a-ou-b').champs).toContain('domaine');
  });
  it('« Inclut » ajoute les Sorts communs et mineurs à ceux du Domaine', () => {
    expect(ids(tirer({ nombre: 'neuf', une: 'inclut' }))).toEqual(tri(SORT_A, SORT_A_BIS, SORT_COMMUN, MINEUR));
  });
  it('« Relancez deux fois » : deux jets de plus, sans doublon ni troisième tour', () => {
    const { champs, ...double } = tirer({ autre: 'relance' }, ['un', 'deux']);
    expect(champs.filter((c) => c.startsWith('rangee-autre'))).toEqual(['rangee-autre', 'rangee-autre-1', 'rangee-autre-2']);
    expect(posees({ ...double })).toEqual(['q-un', 'q-deux']);
    const rouverte = tirer({ autre: 'relance' }, ['relance', 'un']);
    expect([posees(rouverte), rouverte.champs.filter((c) => c.startsWith('rangee-autre')).length]).toEqual([['q-un'], 3]);
  });
  it('un faux affiche des Sorts comme un vrai, ne se dit pas faux, et n’est pas magique ; ce qui se voit est su', () => {
    const { livre } = tirer({ type: 'rouleau', une: 'fausse' });
    expect([ids({ livre }), livre.qualities]).toEqual([tri(SORT_A, SORT_A_BIS), [{ id: 'q-nue' }, { id: 'q-fausse', tue: true }, { id: 'q-un' }]]);
    expect([resteAApprendre(livre), porteUneAura(livre, g().catalogue)]).toEqual([true, false]);
    expect(resteAApprendre(tirer().livre)).toBe(false);
  });
  it('don d’un Effet : ses jets se déclarent sur leurs tables, puis se lisent', () => {
    const cat = g().catalogue;
    const c = combattantDeTest({ id: 'w', camp: 'groupe', items: [] });
    const don = { op: 'giveTrapping', objet: { id: 'grimoire' } } as never;
    const ctx = { auteurId: null, idNeuf: idsDeTest, catalogue: cat };
    expect(desDeclaresDe(don, c, { ...ctx, des: new Map([['#0.grimoire', 100]]) } as never).map((d) => d.table?.tableId)).toEqual([undefined, ...Object.keys(ETAPES).map((e) => `table-${e}`)]);
    opsAuxDes(c, [don], ctx as never, makeRNG(3));
    const [recu] = grimoiresPortes(c);
    expect([!!recu.sortsEcrits, recu.qualities.some((q) => ['q-un', 'q-deux'].includes(q.id))]).toEqual([true, true]);
  });
});

/** Un grimoire de `SORT_A` et `SORT_A_BIS`, de Qualité `id`. */
const ecrit = (id?: string, uid = LIVRE): ItemInstance => ({ ...objetDeTest('grimoire', { uid, sortsEcrits: [SORT_A.id, SORT_A_BIS.id] }), qualities: id ? [{ id: id as never }] : [] });
/** Un sorcier d'Intelligence 50 du Domaine A, `livres` au sac ; `savoir` : ses Améliorations de Recherche. */
function sorcier(livres: ItemInstance[], { savoir = 40, spells = [] as string[] } = {}) {
  const w = combattantDeTest({
    id: 'w', label: 'W', camp: 'groupe', characteristics: { intelligence: 50, 'force-mentale': 40 }, spells, items: livres,
    talents: [{ talentId: 'magie-des-arcanes', spec: DOMAINE_A.id, times: 1 }, { talentId: 'lire-ecrire', times: 1 }],
    skills: savoir ? [{ id: 'recherche', characteristic: 'intelligence', advances: savoir }] : [],
  });
  banc.setState({ party: [w] });
  return w;
}
const fiche = (id = SORT_A.id) => entreeDe('spells', id, g().catalogue)!;

describe('le NI et les PX du livre (VDM 76 l.23, l.87-90)', () => {
  it.each([[undefined, 2 * NI], ['q-mal-ecrite', 2 * (NI + 1)], ['q-claire', 2 * NI - 1]])('le livre %s lit le Sort au NI %i, à l’écran comme à la Focalisation', (id, ni) => {
    const w = sorcier([ecrit(id)]);
    const cat = g().catalogue;
    expect([effectiveSpellOf({ spellId: SORT_A.id, support: { uid: LIVRE, grimoire: true } }, w, cat)?.cn, niSansFocalisation(fiche(), w, {}, cat)]).toEqual([ni, ni]);
  });
  it('de deux livres, celui au NI le plus bas', () => {
    expect(carriedGrimoire(sorcier([ecrit('q-mal-ecrite', 'x'), ecrit(undefined, 'y'), ecrit('q-claire', 'z')]), SORT_A.id, g().catalogue)?.uid).toBe('z');
  });
  it('mémoriser coûte 50 PX de plus ou de moins, jamais sous zéro ; le livre le moins cher gagne', () => {
    const prix = (livres: ItemInstance[], id = SORT_A.id) => spellCost(sorcier(livres), fiche(id), g().catalogue);
    const nu = prix([])!;
    expect(nu).toBeGreaterThanOrEqual(50);
    expect([prix([ecrit()]), prix([ecrit('q-chere')]), prix([ecrit('q-soignee')]), prix([ecrit('q-chere', 'x'), ecrit('q-soignee', 'y')]), prix([ecrit('q-chere', 'x'), ecrit(undefined, 'y')])])
      .toEqual([nu, nu + 50, nu - 50, nu - 50, nu]);
    expect(prix([ecrit('q-chere')], TROP_HAUT.id), 'un Sort que le livre n’a pas').toBe(nu);
  });
});

describe('un livre codé ou incomplet (VDM 76 l.92, l.94)', () => {
  const gestes = (uid = LIVRE) => gestesDeLObjet(g(), 'w', uid)!;
  const w = () => g().party[0];
  const lit = (id: string) => canCastFromGrimoire(w(), fiche(id), g().catalogue);
  it('ne se lit, ne s’apprend ni ne se copie, puis s’ouvre Sort par Sort au Test étendu, le temps passant', () => {
    const chere = { ...ecrit('q-codee'), qualities: [{ id: 'q-codee' as never }, { id: 'q-chere' as never }] };
    sorcier([chere, objetDeTest('grimoire', { uid: 'vierge', sortsEcrits: [] })]);
    const nu = spellCost(w(), fiche(), g().catalogue)!;
    expect([lit(SORT_A.id), gestes('vierge').ecrire, gestes().dechiffrer?.refus, gestes().dechiffrer?.choix.map((c) => c.geste.args)]).toEqual([false, null, null, [[LIVRE, SORT_A.id], [LIVRE, SORT_A_BIS.id]]]);
    const avant = g().gameTime;
    banc.actions.ecrireLeSort(LIVRE, SORT_A.id);
    expect(testEtendu(g())).toMatchObject({ drCible: 20, target: 90 });
    jouerLeRound(banc, 12);
    jouerLeRound(banc, 12);
    expect([testEtendu(g()), g().gameTime - avant]).toEqual([null, 120]);
    expect([lit(SORT_A.id), lit(SORT_A_BIS.id)]).toEqual([true, false]);
    expect([gestes().dechiffrer?.choix.map((c) => c.cible?.id), [...new Set(gestes('vierge').ecrire?.choix.map((c) => c.cible.id))]]).toEqual([[SORT_A_BIS.id], [SORT_A.id]]);
    expect(spellCost(w(), fiche(), g().catalogue), 'ouvert, le livre fixe son prix').toBe(nu + 50);
  });
  it('se refuse à qui n’a pas la Compétence', () => {
    sorcier([ecrit('q-codee')], { savoir: 0 });
    expect(gestes().dechiffrer?.refus).toMatchObject({ motif: 'nonTentable' });
    banc.actions.ecrireLeSort(LIVRE, SORT_A.id);
    expect(testEtendu(g())).toBeNull();
  });
  it('le Sort que son porteur y copie s’y lit', () => {
    sorcier([{ ...ecrit('q-codee'), sortsEcrits: [] }], { spells: [SORT_A.id] });
    banc.actions.ecrireLeSort(LIVRE, SORT_A.id);
    expect([w().items![0].sortsEcrits, gestes().dechiffrer]).toEqual([[SORT_A.id], null]);
  });
});

describe('au cœur 5e', () => {
  it('aucune colonne ne se tire, et aucune Particularité ne joue', () => {
    banc = ouvrirLeBanc({ desFixes: false, catalogue: catalogueDuJeu5e() });
    banc.recomposer(composer(g().catalogue));
    const cat = g().catalogue;
    const { livre, champs } = tirer({ une: 'fausse' });
    expect([champs.filter((c) => c.startsWith('rangee-')), livre.qualities]).toEqual([[], []]);
    const ni = (id?: string) => effectiveSpellOf({ spellId: SORT_A.id, support: { uid: LIVRE, grimoire: true } }, sorcier([ecrit(id)]), cat)?.cn;
    expect([ni('q-mal-ecrite'), ni('q-claire')]).toEqual([ni(), ni()]);
    expect(canCastFromGrimoire(sorcier([ecrit('q-codee')]), fiche(), cat)).toBe(canCastFromGrimoire(sorcier([ecrit()]), fiche(), cat));
    expect(gestesDeLObjet(g(), 'w', LIVRE)!.dechiffrer).toBeNull();
  });
});

describe('le générateur livré (VDM 76 l.83-95)', () => {
  const cat = catalogueDuProcessus();
  const gen = collectionDuCatalogue('generateurs', cat).find((x) => x.sortie.genre === 'grimoire')!;
  const sortie = gen.sortie as Extract<typeof gen.sortie, { genre: 'grimoire' }>;
  /** Ce que lit `lecture` à la face `de` de sa table. */
  const a = <V>({ etape, parRangee }: { etape: { id: string }; parRangee: Readonly<Record<string, V>> }, de: number): V | undefined => {
    const { tirage } = gen.etapes.find((e) => e.id === etape.id)!;
    const t = entreeDe('effectTables', tirage.sur === 'table' ? tirage.table.id : '', cat)!;
    const rangee = t.entries.find((r) => de >= r.min! && de <= r.max!)!;
    expect(rangeeNommee(t.id, rangee.id!, cat)).toBeDefined();
    return parRangee[rangee.id!];
  };
  it('chaque face a sa valeur dans chaque colonne', () => {
    for (let de = 1; de <= 100; de++) for (const l of [sortie.nombre, sortie.niMax, sortie.fonds, ...sortie.apports]) expect(a<unknown>(l, de), `${l.etape.id} ${de}`).toBeDefined();
  });
  it('chaque Particularité est celle d’un grimoire, posée par une rangée', () => {
    const servies = new Set(sortie.apports.flatMap((l) => Object.values(l.parRangee).flatMap((x) => x.qualities?.map((q) => q.id as string) ?? [])));
    expect(collectionDuCatalogue('qualities', cat).filter((q) => q.propreA === 'isGrimoire').map((q) => q.id as string).sort()).toEqual([...servies].sort());
  });
});
