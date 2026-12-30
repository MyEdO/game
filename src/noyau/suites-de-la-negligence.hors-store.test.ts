/**
 * Les suites de la négligence d'une bête (#6281) : une bête négligée qui rate son Test de Résistance alors qu'elle est
 * déjà Exténuée tire la table de ses suites, portée par son propriétaire, la bête liée. AA 09 l.15 ; EDOC 07 l.146 ;
 * LDB 20 l.110 ; LDB 22 l.24
 */
import { describe, it, expect } from 'vitest';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { entreeDeFait, faitDePossession } from '../engine/faits';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { dayIndex } from '../engine/clock';
import { fixtureText } from '../i18n/fixtureText';
import { lesDesA } from './battleRng.testkit';
import { sleepParty } from './restFlow';
import { avecLesTables } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { livreAugmente } from '../data/schemas/catalogue/catalogue';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import type { CascadeApplier } from './cascade';
import { tableTotale } from '../lib/tableTotale';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { draineEtapes } from './cascade.testkit';

type Bete = Possession & { nature: 'bete' };
type Livre = LivreDeTest;

const vide = catalogueDeTest({});
const VEROLE = idDeFixtureSousCatalogue('maladie', 'maladie-de-bete-a', undefined, vide);
const PARASITES = idDeFixtureSousCatalogue('maladie', 'maladie-de-bete-b', undefined, vide);
const TABLE = 'animal-neglige-suite';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const JOURS = { dice: { n: 1, sides: 10 }, unite: 'days' } as const;
const SOIN_AUX_ANIMAUX = { id: 'soin-aux-animaux', characteristic: 'intelligence', advances: 10 } as const;

type Maladie = NonNullable<Livre['maladies.json']>[number];
const maladie = (id: typeof VEROLE): Maladie => ({
  id, type: 'maladies', label: `Maladie ${id}`, source: SOURCE, contractDifficulty: 'intermediaire', incubation: JOURS, duration: JOURS, symptoms: [],
});
const expose = (id: typeof VEROLE) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'exposeDisease', disease: { id } }] } }) as const;

/** La table des suites, déclarée ici sous l'id que lit la nuit : les bandes de la valeur maison, maladies de fixture. */
const tableDeFixture = {
  id: TABLE, type: 'tables', kind: 'tiree', label: 'Suites de fixture', source: SOURCE, die: { n: 1, sides: 10 },
  stake: { key: { dataset: 'nuit', kind: TABLE } },
  entries: [
    { id: 'suite-fixture-rien', min: 1, max: 3, label: 'Rien', ops: [] },
    { id: 'suite-fixture-maladie', min: 4, max: 5, label: 'Maladie', ops: [{ op: 'contractDisease', disease: { id: VEROLE } }], consequence: expose(VEROLE) },
    { id: 'suite-fixture-fer', min: 6, max: 7, label: 'Fer', ops: [{ op: 'sequelleDeMonte', incident: { id: 'perte-d-un-fer' } }] },
    { id: 'suite-fixture-parasites', min: 8, max: 9, label: 'Parasites', ops: [{ op: 'contractDisease', disease: { id: PARASITES } }], consequence: expose(PARASITES) },
    { id: 'suite-fixture-fuite', min: 10, max: 10, label: 'Fuite', ops: [{ op: 'incidentDeBete', target: 'animal', skill: { id: 'dressage' }, difficulty: 'accessible' }] },
  ],
} as const;
const [RIEN, MALADIE, FER, PARASITE, FUITE] = tableDeFixture.entries.map((r) => r.min);

/** La créature de fixture, montable, animal par son Trait Dressé (Dompté). */
const [creatureDeFixture] = LIVRE_DE_LA_BETE['creatures.json']!;

const livre = (regles: Livre['regles'] = {}): Livre => {
  const base = livreDe(catalogueDuBanc());
  return {
    ...base,
    regles: { ...base.regles, ...regles },
    ...livreAugmente(base, { ...LIVRE_DE_LA_BETE, 'creatures.json': [{ ...creatureDeFixture, traits: [{ id: 'dresse-dompte' }] }] }),
    'maladies.json': [...(base['maladies.json'] ?? []), maladie(VEROLE), maladie(PARASITES)],
    'tables.json': [...(base['tables.json'] ?? []).filter((t) => t.id !== TABLE), tableDeFixture],
  } as Livre;
};

const heros = (id: string, soigneur = false): Combatant =>
  combattantDeTest({ id, camp: 'groupe', label: id, ...(soigneur ? { skills: [{ ...SOIN_AUX_ANIMAUX }] } : {}) });

const commune = { nature: 'bete', label: 'mule', location: { kind: 'avec-son-proprietaire' } } as const;
/** Une bête de statbloc sans profil de monture, animal sauf `animal: false` (jamais négligée). */
const beteDeStatbloc = (uid: string, ownerId: string, animal = true): Bete => ({
  ...commune, items: [], uid, ownerId,
  ref: { custom: { type: 'statblock', label: `Bête ${uid}`, char: { M: 4, force: 30, endurance: 30, B: 12 }, traits: animal ? [{ id: 'dresse-dompte' }] : [] } },
});
/** La créature de fixture, animal à profil de monture. */
const monture = (uid: string, ownerId: string, extra: Partial<Bete> = {}): Bete => ({ ...commune, items: [], uid, ownerId, ref: { id: BETE_DE_FIXTURE }, ...extra });

const banc = (possessions: Bete[], regles: Livre['regles'] = {}, party = [heros('h1')]): Banc =>
  ouvrirLeBanc({ catalogue: catalogueDeTest(livre(regles)), etat: { party, possessions } });

const possession = (b: Banc, uid: string): Bete => {
  const p = b.getState().possessions.find((x) => x.uid === uid);
  if (p?.nature !== 'bete') throw new Error(`bête ${uid} absente`);
  return p;
};
const maladiesDeLaBete = (b: Banc, uid: string): string[] => (possession(b, uid).corps?.diseases ?? []).map((d) => d.id);
const maladiesDuHeros = (b: Banc, id: string): string[] => (b.getState().party.find((h) => h.id === id)?.diseases ?? []).map((d) => d.id);

const ECHEC = 96;
const REUSSITE = 5;

/** Les étapes que reçoivent les appliers `kinds` du jeu, chacun joué tel quel, avec la longueur du journal et le jour
 *  à cet instant. */
function etapesVues(kinds: readonly string[]): (CascadeStep & { rangAuJournal: number; jour: number })[] {
  const vues: (CascadeStep & { rangAuJournal: number; jour: number })[] = [];
  const jeu = tablesDuJeu().appliers;
  avecLesTables({
    appliers: {
      ...jeu,
      ...tableTotale(kinds, (kind): CascadeApplier => (g, s, step, h, c) => { vues.push({ ...structuredClone(step), rangAuJournal: g().journal.length, jour: dayIndex(g().gameTime) }); return jeu[kind]!(g, s, step, h, c); }),
    },
  });
  return vues;
}

/** Une nuit, le groupe nourri, les d10 à `d10` et les d100 à `d100`. */
const nuit = (b: Banc, d10 = 5, d100 = ECHEC) => lesDesA(d10, d100, () => { sleepParty(b.getState, b.setState as never, 1, { fedDaily: 'offert' }); draineEtapes(b.getState); });
/** Le rang au journal de la dernière ligne que le sommeil écrit, celle d'un repos qui ne soigne rien. */
const finDeNuit = (b: Banc): number => b.getState().journal.map((e) => e.sorte === 'sansObjet').lastIndexOf(true);

describe('la bête négligée déjà Exténuée tire ses suites (AA 09 l.15)', () => {
  it('premier Échec, sans Exténué : aucune suite', () => {
    const b = banc([monture('mule', 'h1')]);
    const vues = etapesVues(['tableDuRepos']);
    nuit(b);
    expect(possession(b, 'mule').corps?.conditions?.find((c) => c.id === 'extenue')?.value, 'prémisse : Exténuée').toBe(1);
    expect(vues).toEqual([]);
  });

  it('Échec déjà Exténuée : la table passe par la porte, portée par le propriétaire, la bête liée', () => {
    const b = banc([monture('mule', 'h1')]);
    const vues = etapesVues(['tableDuRepos']);
    nuit(b);
    nuit(b, RIEN);
    expect(vues).toMatchObject([{ kind: 'tableDuRepos', actorId: 'h1', meta: { beteLiee: 'mule' }, table: { tableId: TABLE, result: { id: 'suite-fixture-rien' } } }]);
  });

  it('règle désactivée : aucune suite', () => {
    const b = banc([monture('mule', 'h1')], { 'entretien-des-animaux-suites': false });
    const vues = etapesVues(['tableDuRepos']);
    nuit(b);
    nuit(b, FUITE);
    expect(vues).toEqual([]);
    expect(possession(b, 'mule').destroyed ?? false).toBe(false);
  });

  it('soins repris puis repos : l’Échec suivant redevient le premier', () => {
    const b = banc([monture('mule', 'h1')]);
    const vues = etapesVues(['tableDuRepos']);
    nuit(b);
    b.setState({ party: [heros('h1', true)] });
    nuit(b, 5, REUSSITE);
    expect(possession(b, 'mule').corps?.conditions?.find((c) => c.id === 'extenue'), 'prémisse : l’Exténué s’est dissipé').toBeUndefined();
    b.setState({ party: [heros('h1')] });
    nuit(b, FUITE);
    expect(vues).toEqual([]);
  });
});

describe('le Test opposé qu’une rangée des suites ouvre', () => {
  it('repos réglé de deux nuits, héros indemne : il se joue la nuit du tirage, avant toute étape de la suivante', () => {
    const base = livre();
    const rangee = { id: 'suite-fixture-opposee', min: 1, max: 10, label: 'Opposée', ops: [], consequence: {
      kind: 'test', test: { skill: { id: 'perception' }, difficulty: 'intermediaire', opposed: { attacker: 'dexterite', attackerSkill: { id: 'escamotage' }, adversaire: { id: 'voleur' } } },
      reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] },
    } };
    const b = ouvrirLeBanc({
      catalogue: catalogueDeTest({ ...base, 'tables.json': base['tables.json']!.map((x) => (x.id === TABLE ? { ...tableDeFixture, entries: [rangee] } : x)) } as Livre),
      etat: { party: [heros('h1')], possessions: [monture('mule', 'h1')] },
    });
    nuit(b);
    const vues = etapesVues(['tableDuRepos', 'testOppose']);
    b.getState().offrirLeRepos({ lieu: { nom: fixtureText('Logis') }, places: { maison: true }, jours: 2 });
    const depart = dayIndex(b.getState().gameTime);
    lesDesA(5, ECHEC, () => { b.getState().fenetreValider('repos'); draineEtapes(b.getState); });
    expect(vues.map((e) => [e.kind, e.jour - depart])).toEqual([['tableDuRepos', 1], ['testOppose', 1], ['tableDuRepos', 2], ['testOppose', 2]]);
  });
});

describe('les bandes de la table des suites (AA 09 l.15)', () => {
  it('rien de plus : ni maladie, ni séquelle, ni fuite', () => {
    const b = banc([monture('mule', 'h1')]);
    nuit(b);
    nuit(b, RIEN);
    expect([maladiesDeLaBete(b, 'mule'), possession(b, 'mule').mountInjuries, possession(b, 'mule').destroyed]).toEqual([[], undefined, undefined]);
  });

  it.each([
    ['maladie', MALADIE, VEROLE],
    ['parasites', PARASITE, PARASITES],
  ] as const)('%s : la bête la contracte au corps, et le Test de Contraction du propriétaire s’ouvre puis se clôt, la nuit va à son terme (LDB 20 l.110)', (_cas, de, id) => {
    const b = banc([monture('mule', 'h1')]);
    const vues = etapesVues(['maladieDeFinDeCombat']);
    nuit(b);
    nuit(b, de);
    expect(maladiesDeLaBete(b, 'mule')).toEqual([id]);
    expect(vues.flatMap((s) => s.participants?.map((r) => r.id) ?? []), 'le Test de Contraction du propriétaire').toEqual(['h1']);
    expect(maladiesDuHeros(b, 'h1'), 'Échec : le propriétaire la contracte').toEqual([id]);
    expect([b.getState().pendingCascade, b.getState().suspendedCascades], 'aucune séquence en vol ni en suspens').toEqual([null, []]);
    expect(finDeNuit(b), 'la nuit se clôt après le Test de Contraction').toBeGreaterThanOrEqual(vues[0].rangAuJournal);
  });

  it.each([
    ['monture sans séquelle', monture('mule', 'h1'), ['perte-d-un-fer']],
    ['bête sans profil de monture', beteDeStatbloc('mule', 'h1'), undefined],
    ['monture déjà blessée', monture('mule', 'h1', { mountInjuries: ['boiteux'] }), ['boiteux', 'perte-d-un-fer']],
  ] as const)('fer perdu, %s', (_cas, bete, sequelle) => {
    const b = banc([bete]);
    nuit(b);
    nuit(b, FER);
    expect(possession(b, 'mule').mountInjuries).toEqual(sequelle);
  });

  it('fuite : le propriétaire tente son Test sur la bête liée seule, et la perd sur un Échec (LDB 22 l.24)', () => {
    const b = banc([beteDeStatbloc('autre', 'h1', false), monture('mule', 'h1')]);
    const vues = etapesVues(['testDeBete', 'choixDeBete']);
    nuit(b);
    const journal = capterLesEntrees(b);
    nuit(b, FUITE);
    expect(vues).toMatchObject([{ kind: 'testDeBete', actorId: 'h1', difficulty: 'accessible', meta: { beteLiee: 'mule' } }]);
    expect([possession(b, 'mule').destroyed, possession(b, 'autre').destroyed]).toEqual([true, undefined]);
    const h1 = b.getState().party[0];
    expect(journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession'), 'la perte dite chez le propriétaire, sous la rangée qui la cause').toEqual([
      entreeDeFait(h1, faitDePossession(h1, { possession: { id: 'mule', nom: 'mule' } }, -1), { libelle: refLabel('effectTableRows', { id: 'suite-fixture-fuite' }, undefined, b.getState().catalogue) }),
    ]);
  });
});
