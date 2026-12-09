/**
 * Les profils de voyage d'une fixture (MyEdO/game#6498), posés par le seam du catalogue (`catalogueDeTest`), leurs ids
 * frappés par `idDeFixtureSousCatalogue` :
 * - l'Empire, par défaut : groupe lent (Mouvement ≤ 3) + la règle `voyage-etapes-groupe-lent`, puis tous en selle à
 *   Mouvement ≥ 6 : moitié (EDOC 08 l.25) ;
 * - la jungle : groupe lent + 1, puis Mouvement ≥ 6 : − 1 (la forme de Lustria 83 l.15) ;
 * - l'ajout d'abord et la moitié d'abord : en selle, + 1 et moitié, dans un ordre puis dans l'autre.
 * Chacun tire les trois tables d'Étape de la fixture, une par catégorie (`tablesDEtapeDeFixture`).
 */
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { Coeur } from './modeleDeProgression';
import { garanti } from '../lib/garanti';
import type { ProfilDeVoyage } from './travelStages';

const VIDE = catalogueDeTest({});

/** L'id de profil de voyage `id` d'une fixture. */
const profilDeTest = (id: string) => idDeFixtureSousCatalogue('profilDeVoyage', id, undefined, VIDE);

export const EMPIRE = profilDeTest('empire-de-fixture');
export const JUNGLE = profilDeTest('jungle-de-fixture');
export const AJOUT_D_ABORD = profilDeTest('ajout-d-abord-de-fixture');
export const MOITIE_D_ABORD = profilDeTest('moitie-d-abord-de-fixture');
const source = { book: 'ennemi-dans-l-ombre-compagnon', page: 31 };

/** Les catégories des tables d'Étape. EDOC 08 l.186 */
const CATEGORIES = ['positives', 'fortuites', 'dangereuses'] as const;
/** Les tables d'Étape que tirent les profils de la fixture, une par catégorie. */
export const TABLES_D_ETAPE = CATEGORIES.map((categorie) => idDeFixtureSousCatalogue('table', `rencontres-${categorie}-de-fixture`, undefined, VIDE));
const tablesDEtape = TABLES_D_ETAPE;

type DocumentDeTable = NonNullable<LivreDeTest['tables.json']>[number];
type RangeeDeTable = DocumentDeTable['entries'][number];
/** Une rangée de table d'Étape de la fixture, sans op par défaut. */
export type RangeeDEtape = Omit<RangeeDeTable, 'ops'> & { ops?: RangeeDeTable['ops'] };
/** Les documents des tables d'Étape de la fixture (`tables.json`), au dé `die`, chacune de ses rangées `rangees`. */
export const tablesDEtapeDeFixture = (die: DocumentDeTable['die'], rangees: (categorie: (typeof CATEGORIES)[number]) => RangeeDEtape[]): DocumentDeTable[] =>
  CATEGORIES.map((categorie, i) => ({
    type: 'tables', id: TABLES_D_ETAPE[i], label: `Rencontres ${categorie}`, source, die, kind: 'rencontre', categorie,
    enjeu: { key: { dataset: 'voyage', kind: 'etape-rencontre' } }, entries: rangees(categorie).map((rangee) => ({ ops: [], ...rangee })),
  }));

/** Les ops de la guérison complète d'une rangée : toutes les Blessures, tous les Exténué. LDB 51 l.212 ; EDOC 08 l.198 */
export const GUERISON: RangeeDEtape['ops'] = [{ op: 'guerisonComplete' }, { op: 'removeCondition', id: { id: 'extenue' }, all: true }];
/** Une rangée de fixture sans effet, sur toute la table. */
export const rangeeDeFixture = (id: string): RangeeDEtape => ({ id, label: id, min: 1, max: 100, ops: [] });
/** Les péripéties de la fixture, à la forme de LDB 51 l.212, l.215 et l.221. */
export const PERIPETIE_REPOSANTE: RangeeDEtape = { ...rangeeDeFixture('peripetie-reposante'), ops: GUERISON };
export const PERIPETIE_EREINTANTE: RangeeDEtape = {
  ...rangeeDeFixture('peripetie-ereintante'),
  consequence: {
    kind: 'test', test: { skill: { id: 'survie-en-exterieur' }, difficulty: 'accessible', stake: { key: { dataset: 'voyage', kind: 'route-peripetie-survie' } } },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }, { op: 'jourDeRetard' }] } },
  },
};
export const PERIPETIE_ATTAQUE: RangeeDEtape = {
  ...rangeeDeFixture('peripetie-attaque'),
  consequence: {
    kind: 'test', test: { skill: { id: 'perception' }, difficulty: 'accessible', stake: { key: { dataset: 'voyage', kind: 'route-peripetie-perception' } } },
    reussite: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'embuscadeDeRoute', surpris: false }] } },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'embuscadeDeRoute', surpris: true }] } },
  },
};
/** Une table du jour d'un modèle de progression (`ModeleDeProgression.voyage.tablesDuJour`), posée en fixture sous son id :
 *  sa seule rangée `rangee`, sur tout son d10, à son lieu `lieu`. */
export interface TableDuJourDeFixture { id: IdsParEspace['tables.json']; lieu?: 'route' | 'riviere'; rangee: RangeeDEtape }

/** Le catalogue `cat` sous le cœur `coeur`, les tables du jour `tables` posées en fixture à la place des siennes.
 *  LDB 51 l.208 ; CRB 076 l.183 */
export function avecLesTablesDuJour(cat: Catalogue, tables: readonly TableDuJourDeFixture[], coeur: Coeur): Catalogue {
  const poses: DocumentDeTable[] = tables.map(({ id, lieu, rangee }) => ({
    type: 'tables', id, label: id, source: { book: 'livre-de-base', page: 263 }, die: { n: 1, sides: 10 }, kind: 'rencontre',
    enjeu: { key: { dataset: 'voyage', kind: 'route-peripetie-table' } }, ...(lieu ? { lieu: { id: lieu } } : {}), entries: [{ ops: [], ...rangee, min: 1, max: 10 }],
  }));
  const { regles, ...fond } = livreDe(cat);
  return composer({ ...fond, 'tables.json': [...(fond['tables.json'] ?? []).filter((d) => !tables.some((t) => t.id === d.id)), ...poses] }, { regles: regles ?? {}, coeur });
}

type Modificateur = ProfilDeVoyage['modificateurs'][number];
const lent: Modificateur['quand'] = { kind: 'mouvementDuGroupe', op: '<=', value: 3 };
const ajoutDuGroupeLent: Modificateur = { quand: lent, effet: { ajoute: { rule: 'voyage-etapes-groupe-lent' } } };
const moitie: Modificateur = { quand: { kind: 'all', of: [{ kind: 'groupeEnSelle' }, { kind: 'mouvementDuGroupe', op: '>=', value: 6 }] }, effet: { divise: 2 } };
const unEnSelle: Modificateur = { quand: { kind: 'groupeEnSelle' }, effet: { ajoute: 1 } };
const moitieEnSelle: Modificateur = { quand: { kind: 'groupeEnSelle' }, effet: { divise: 2 } };

/** Le document des profils de la fixture ; l'Empire est le profil par défaut. */
export const LIVRE_DES_PROFILS = {
  'profils-de-voyage.json': [
    { type: 'profils-de-voyage', id: EMPIRE, label: 'Empire', source, parDefaut: true, modificateurs: [ajoutDuGroupeLent, moitie], tablesDEtape },
    { type: 'profils-de-voyage', id: JUNGLE, label: 'Jungle', source, modificateurs: [
      { quand: lent, effet: { ajoute: 1 } },
      { quand: { kind: 'mouvementDuGroupe', op: '>=', value: 6 }, effet: { ajoute: -1 } },
    ], tablesDEtape },
    { type: 'profils-de-voyage', id: AJOUT_D_ABORD, label: 'Ajout d’abord', source, modificateurs: [unEnSelle, moitieEnSelle], tablesDEtape },
    { type: 'profils-de-voyage', id: MOITIE_D_ABORD, label: 'Moitié d’abord', source, modificateurs: [moitieEnSelle, unEnSelle], tablesDEtape },
  ],
} satisfies LivreDeTest;

/** Le catalogue `cat`, ses profils de voyage remplacés par ceux de la fixture. */
export const avecLesProfils = (cat: Catalogue): Catalogue => {
  const { regles, ...documents } = livreDe(cat);
  return composer({ ...documents, ...LIVRE_DES_PROFILS }, { regles: regles ?? {} });
};

/** Le profil `id` de la fixture, lu sous `cat` (`avecLesProfils`). */
export const profilDe = (id: string, cat: Catalogue): ProfilDeVoyage => garanti(entreeDe('profilsDeVoyage', id, cat), id, 'profil de voyage de fixture');
