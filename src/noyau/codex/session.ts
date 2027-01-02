/**
 * LA SESSION DU COMPENDIUM (#4020), PURE : la consultation du Codex (famille, catégorie, recherche, facettes, entrée
 * montrée et son instance, renvoi suivi) et l'atelier d'une entrée d'une catégorie éditable (modifier, créer, écrire une
 * valeur, monter un élément de liste, resceller une adresse de prose, identifier, écrire le dé d'en-tête, abandonner, enregistrer, supprimer). Elle
 * lit le registre et les entrées BRUTES des documents de son catalogue (`catalogue`, que l'hôte lui remet), n'en
 * montre que ce qui est offert à son édition (`edition`, `entreeOfferte`), et
 * DÉCRIT la transaction demandée (`transactionDemandee`) ; l'hôte la joue (`jouerLaTransaction`, `src/hote/compendium.ts`)
 * et en rapporte l'issue (`enregistrement`). Le formulaire de l'atelier est
 * celui de l'éditeur de carte (`src/noyau/edition/formulaire.ts`), le `Source/` servi aussi (`SourceServie`).
 */
import {
  ancetreDeSonDe,
  champDeLAncetre,
  designations,
  designationsDeLElement,
  editableDataset,
  editableObjectDataset,
  entreesDeLaCategorie,
  isEditableCategory,
  objetDeLaCategorie,
  refusHorsDuLivre,
  validateEntry,
  type EcritureDEnTete,
  type PaquetLu,
} from '../../data/schemas/catalogue/atelier';
import {
  documentsDe,
  entreeDe,
  entreeDeLaCollection,
  entreeDeLEdition,
  type Catalogue,
  type EntreeEditee,
} from '../../data/schemas/catalogue/catalogue';
import { DATASET_DE_LA_CATEGORIE } from '../../data/schemas/_cles-de-dataset.generated';
import { suivreLeChemin } from '../../data/schemas/grammaire/cle-d-espace';
import type { Coeur } from '../../engine/modeleDeProgression';
import { replier } from '../../lib/ordre.mjs';
import type { DiceSpec } from '../../engine/dice';
import { DATASET_FICHIER_DERIVE } from '../../data/schemas/exposition-derivee';
import { champDeProvenanceEcarte, noeudDeLEntree, noeudsDesEntrees, schemaForFile } from '../../data/schemas/validate';
import { lecteurDesPoints, noeudsAuChemin, type PointDuChemin } from '../../data/schemas/grammaire/descente';
import { apparencesDObjetsSchema } from '../../data/schemas/grammaire/valeurs/objets';
import { deDeTirageSchema } from '../../data/schemas/grammaire/valeurs/des';
import type { Manifeste } from '../../data/schemas/source/chapitres';
import { t as tr } from '../../i18n';
import {
  CODEX_GROUPS,
  categoriesIn,
  categoryByKey,
  clustersIn,
  codexLookupById,
  type CibleDuCompendium,
  type CodexCategory,
  type CodexFacet,
  type CodexCluster,
} from './registry';
import type { CodexGroup, CodexItem, CodexRow, CodexSection } from './fiche';
import { codexMatch, facetRows, filterItems, type FacetSelection } from './search';
import type { PaireDuCodex } from './relations';
import { champsOfferts, identiteFigee, identiteTenue, type FieldDesc } from './editFields';
import { valeurNeuveDe } from '../valeursNeuves';
import { choixDeLaReferenceLocale } from '../porteursDuProjet';
import { choixDesApparencesDObjets } from '../sceneEditLecture';
import { armesDEntite } from '../equipementDessine';
import { auChemin } from '../../lib/objet.mjs';
import { memoByRefDeps } from '../monde/sceneMemo';
import {
  champsDuFormulaire,
  cheminOffert,
  ecritureAuFormulaire,
  monteeAuFormulaire,
  rescellementAuFormulaire,
  retraitAuFormulaire,
  type ChoixDuFormulaire,
  type CheminsOfferts,
  type FormeDuFormulaire,
  type RefusDeValeur,
  type Segment,
} from '../edition/formulaire';
import {
  PHRASE_REFUS,
  adressesDe,
  avecLeChapitreDemande,
  avecLeChapitreRecu,
  choixSousUneAdresse,
  estCheminDerive,
  etatDeLAdresse,
  sourceServie,
  type SourceServie,
} from '../edition/adresseDeProse';

type Entree = Record<string, unknown>;

/** L'entrée ouverte à l'atelier : sa catégorie, son rang dans son dataset-liste (`-1` : création, ou dataset-objet),
 *  l'id qu'elle portait à l'ouverture (`null` : création, ou dataset-objet), son brouillon, le dé d'en-tête saisi de sa
 *  table (`ancetreDeSonDe`), et la transaction demandée, que l'hôte joue. */
export interface AtelierDuCompendium {
  categorie: string;
  index: number;
  idDOrigine: string | null;
  entree: Entree;
  enTete: readonly EcritureDEnTete[];
  enCours: 'enregistrer' | 'supprimer' | null;
}

/** Pourquoi le dernier geste n'a rien changé, dit à l'auteur : en clair, ou le refus d'une valeur écrite à son chemin,
 *  que l'hôte dit (`refusDeValeurDit`). */
export type RefusDuCompendium = string | { chemin: readonly Segment[]; refus: RefusDeValeur };

/** L'historique des entrées montrées d'une session, comme celui d'un navigateur : chacune, et le rang de la montrée,
 *  `-1` avant la première. */
export interface HistoriqueDuCompendium { entrees: readonly CibleDuCompendium[]; rang: number }

/** La session du Compendium. `refus` vaut pour le dernier geste seul : tout geste le lève. */
export interface SessionDuCompendium {
  /** L'édition sous laquelle elle consulte : celle de la partie, qui n'en montre que les entrées offertes
   *  (`entreeOfferte`) ; `null` à l'atelier de la donnée, qui montre tout. CRB 116 l.3-35 ; #1816 */
  edition: Coeur | null;
  famille: CodexGroup;
  /** La clé de la catégorie consultée (`CODEX`), `null` avant tout choix. */
  categorie: string | null;
  /** Le terme cherché dans tout le Compendium (`resultatsDeLaRecherche`), vide sans recherche. */
  recherche: string;
  /** Le terme qui filtre les catégories de l'Index sur toutes les familles, vide sans filtre. */
  filtreDeLIndex: string;
  historique: HistoriqueDuCompendium;
  facettes: FacetSelection;
  /** L'entrée montrée, et son instance : le libellé qui porte ses Indices (« 8 Tentacules +8 », `CodexRow` `ref`). */
  montree: { id: string; instance?: string } | null;
  /** L'entrée épinglée, que l'hôte garde à côté de la montrée pour les comparer. #4575 */
  epinglee: CibleDuCompendium | null;
  atelier: AtelierDuCompendium | null;
  refus: RefusDuCompendium | null;
  /** Le `Source/` que l'hôte sert aux adresses de prose du brouillon. */
  source: SourceServie;
  /** Les paquets de campagne que le jeu embarque, où une désignation se cherche aussi (`designations`). */
  paquets: readonly PaquetLu[];
  /** Le catalogue de l'hôte, que la session lit et sous lequel elle juge ; l'hôte le remplace à chaque écriture. */
  catalogue: Catalogue;
}

/** Un geste du Compendium. Consultation : choisir la famille, la catégorie, le terme de recherche, celui du filtre de
 *  l'Index, revenir à l'entrée montrée avant ou après dans l'historique, basculer une valeur de facette, montrer une
 *  entrée, suivre un renvoi vers une entrée d'une autre catégorie, épingler l'entrée montrée à la place de l'épinglée,
 *  détacher l'épinglée. Atelier : modifier l'entrée
 *  montrée, en créer une, écrire une valeur au chemin `chemin` du brouillon (`valeur` absente : le champ se retire), y
 *  monter l'élément d'une liste avant le précédent, y resceller une adresse de prose, donner son identifiant ou, au chemin `chemin`, celui
 *  de l'élément d'une liste à clé, écrire le dé d'en-tête de sa table, abandonner, demander son
 *  enregistrement ou sa suppression, puis l'issue que l'hôte en rapporte ; l'issue du chargement du chapitre attendu. */
export type GesteDuCompendium =
  | { geste: 'famille'; famille: CodexGroup }
  | { geste: 'categorie'; categorie: string }
  | { geste: 'recherche'; terme: string }
  | { geste: 'index'; terme: string }
  | { geste: 'precedent' }
  | { geste: 'suivant' }
  | { geste: 'facette'; cle: string; valeur: string }
  | { geste: 'montrer'; id: string; instance?: string }
  | { geste: 'suivre'; categorie: string; id: string; instance?: string }
  | { geste: 'epingler' }
  | { geste: 'detacher' }
  | { geste: 'modifier' }
  | { geste: 'creer' }
  | { geste: 'dupliquer' }
  | { geste: 'valeur'; chemin: Segment[]; valeur?: unknown }
  | { geste: 'monter'; chemin: Segment[] }
  | { geste: 'resceller'; chemin: Segment[] }
  | { geste: 'identifier'; id: string; chemin?: Segment[] }
  | { geste: 'enTete'; valeur: DiceSpec }
  | { geste: 'abandonner' }
  | { geste: 'enregistrer' }
  | { geste: 'supprimer' }
  | { geste: 'enregistrement'; reussi: boolean; refus?: string }
  | { geste: 'chapitre'; book: string; ch: string; texte: string | null };


/** Le Compendium ouvert sur la première famille, le `Source/` d'index `manifeste` servi, les paquets `paquets` lus, sous
 *  le catalogue `catalogue` et l'édition `edition` (`SessionDuCompendium.edition`) ; sur l'entrée `cible`, si elle est
 *  donnée, comme un renvoi suivi (`suivre`). */
export function ouvrirLeCompendium(manifeste: Manifeste | null, paquets: readonly PaquetLu[], cible: CibleDuCompendium | undefined, catalogue: Catalogue, edition: Coeur | null): SessionDuCompendium {
  const ouverte: SessionDuCompendium = {
    edition,
    famille: CODEX_GROUPS[0],
    categorie: null,
    recherche: '',
    filtreDeLIndex: '',
    historique: { entrees: [], rang: -1 },
    facettes: {},
    montree: null,
    epinglee: null,
    atelier: null,
    refus: null,
    source: sourceServie(manifeste),
    paquets,
    catalogue,
  };
  return cible ? compendium(ouverte, { geste: 'suivre', ...cible }) : ouverte;
}

/** La paire du registre du Codex de `s` : les documents de son catalogue (`documentsDe`), et lui. */
export const paireDuCompendium = (s: SessionDuCompendium): PaireDuCodex => [documentsDe(s.catalogue), s.catalogue];

/** La clé du dataset de la catégorie éditable `categorie` : son dataset-liste, ou son dataset-objet. */
const datasetDe = (categorie: string): string => editableDataset(categorie) ?? editableObjectDataset(categorie)!.ds;

/** Le champ d'identité d'une entrée, que seul `identifier` écrit, et seulement d'un atelier identifiable (`atelierIdentifiable`). */
export const CLE_D_IDENTITE = 'id';

const formesRetenues = memoByRefDeps<Entree, FormeDuFormulaire>();

/** La forme du formulaire de l'atelier `a` sous `cat` : le nœud de son entrée (`noeudDeLEntree`), ouvert sur son cas, chacun de ses
 *  champs offerts (`champsOfferts`) hors de son identité, que change `identifier`, et de ce qu'une adresse de prose
 *  dérive (`estCheminDerive`), aucun retrait déclaré. Retenue par brouillon, catégorie et catalogue. */
function formeDeLAtelier(a: AtelierDuCompendium, cat: Catalogue): FormeDuFormulaire {
  return formesRetenues(a.entree, [a.categorie, cat], () => {
    const dataset = datasetDe(a.categorie);
    const noeud = noeudDeLEntree(dataset, a.entree, cat);
    const provenanceEcartee = champDeProvenanceEcarte(DATASET_FICHIER_DERIVE[dataset], a.entree);
    const champs = champsOfferts(noeud, a.entree, [CLE_D_IDENTITE], cat)
      .filter((f) => f.key !== provenanceEcartee && !estCheminDerive(noeud, a.entree, [f.key]))
      .map((f) => [f.key]);
    return { noeud, champs, retraits: [] };
  });
}

/** Les choix que le contexte de l'atelier `a`, de nœud `noeud`, pose sous `cat` à un chemin de son brouillon : sous une adresse de
 *  prose, ceux du `Source/` `source` (`choixSousUneAdresse`) ; sous une apparence d'objets, ceux des armes de l'entrée
 *  (`choixSousLesApparencesDObjets`) ; d'une référence locale, ceux de la portée que l'entrée ou la racine de son fichier
 *  ouvre dans les documents de `cat` (`choixDeLaReferenceLocale`) ; sinon ceux du nœud. */
function choixDeLAtelier(a: AtelierDuCompendium, noeud: unknown, source: SourceServie, cat: Catalogue): ChoixDuFormulaire {
  const fichier = DATASET_FICHIER_DERIVE[datasetDe(a.categorie)];
  const ouvreurs = [[noeud, a.entree], [schemaForFile(fichier), documentsDe(cat)[fichier]]] as const;
  const lire = lecteurDesPoints(noeud, a.entree);
  return (chemin) =>
    choixSousUneAdresse(lire, chemin, source) ??
    choixSousLesApparencesDObjets(lire, a.entree, chemin, cat) ??
    choixDeLaReferenceLocale(lire(chemin).noeuds, ouvreurs, undefined, cat);
}

/** Les choix que l'entrée `entree`, que lit `lire` (`lecteurDesPoints`), pose au chemin `chemin` sous la première
 *  apparence d'objets (`apparencesDObjetsSchema`) qu'il traverse ou désigne : ceux des armes de son profil
 *  (`armesDEntite`) sous `cat`, comme un PNJ (`choixDuPreset`), par `choixDesApparencesDObjets` ; `undefined` hors d'elle. #2948 */
function choixSousLesApparencesDObjets(lire: (chemin: readonly Segment[]) => PointDuChemin, entree: Entree, chemin: readonly Segment[], cat: Catalogue): ReturnType<ChoixDuFormulaire> {
  for (let k = 0; k <= chemin.length; k++) {
    if (lire(chemin.slice(0, k)).noeuds.includes(apparencesDObjetsSchema)) {
      const { traits, char } = entree as NonNullable<Parameters<typeof armesDEntite>[2]>;
      const objet = (id: string) => entreeDe('trappings', id, cat);
      return choixDesApparencesDObjets(() => armesDEntite(objet, undefined, { traits, char }, cat), objet, chemin.slice(k), cat);
    }
  }
  return undefined;
}

/** Ce dont l'hôte tire les éléments du formulaire de l'atelier (`elementsDuFormulaireTire`) : ses champs décrits
 *  (`champsDuFormulaire`), le brouillon, le retrait de chaque champ (`retraitAuFormulaire`) et ses retraits déclarés ;
 *  `undefined` sans atelier. */
export function formulaireDeLAtelier(s: SessionDuCompendium): { champs: FieldDesc[]; donnee: Entree; retire: (chemin: readonly Segment[]) => boolean; retraits: CheminsOfferts } | undefined {
  const a = s.atelier;
  if (!a) return undefined;
  const forme = formeDeLAtelier(a, s.catalogue);
  const choix = choixDeLAtelier(a, forme.noeud, s.source, s.catalogue);
  return { champs: champsDuFormulaire(forme, a.entree, choix, s.source, s.catalogue), donnee: a.entree, retire: retraitAuFormulaire(forme, a.entree, choix, s.catalogue), retraits: forme.retraits };
}

/** La transaction que l'atelier de `s` demande, que l'hôte joue : l'enregistrement de son brouillon à son rang, son dé
 *  d'en-tête avec lui, ou la suppression de l'entrée à son rang ; `null` sans demande. */
export type TransactionDuCompendium =
  | { sorte: 'enregistrer'; categorie: string; entree: Entree; index: number; enTete: readonly EcritureDEnTete[] }
  | { sorte: 'supprimer'; categorie: string; index: number };

/** La transaction demandée de `s` (`TransactionDuCompendium`), `null` sans elle. */
export function transactionDemandee(s: SessionDuCompendium): TransactionDuCompendium | null {
  const a = s.atelier;
  if (!a?.enCours) return null;
  return a.enCours === 'enregistrer'
    ? { sorte: 'enregistrer', categorie: a.categorie, entree: a.entree, index: a.index, enTete: a.enTete }
    : { sorte: 'supprimer', categorie: a.categorie, index: a.index };
}

/** L'entrée de l'atelier `a` porte-t-elle un identifiant : une entrée d'un dataset-liste, jamais une configuration unique. */
export const atelierIdentifiable = (a: AtelierDuCompendium): boolean => editableDataset(a.categorie) !== undefined;

/** Le dé d'en-tête de la table de l'atelier `a` dans les documents de `cat` (`ancetreDeSonDe`), saisi sinon imprimé ;
 *  `undefined` si sa table n'en porte pas. */
export function deDeLAtelier(a: AtelierDuCompendium, cat: Catalogue): DiceSpec | undefined {
  const bib = documentsDe(cat);
  const ancetre = ancetreDeSonDe(a.categorie, bib);
  if (ancetre === undefined) return undefined;
  const saisi = a.enTete.find((e) => e.champ === 'die');
  return (saisi ? saisi.valeur : champDeLAncetre(a.categorie, ancetre, 'die', bib)) as DiceSpec;
}

/** L'entrée `id` de la catégorie `categorie` est-elle offerte à l'édition de `s` (`entreeDeLEdition`) : sans édition
 *  (l'atelier), sans entrée de dataset qui la porte, ou sans livre, elle l'est. CRB 116 l.3-35 ; #1816 ; #7066 */
export function entreeOfferte(s: SessionDuCompendium, categorie: string, id: string): boolean {
  const dataset = DATASET_DE_LA_CATEGORIE[categorie];
  if (s.edition === null || !dataset) return true;
  const collection = suivreLeChemin(Reflect.get(s.catalogue, dataset.fichier), dataset.chemin);
  if (!Array.isArray(collection)) return true;
  const entrees = collection as readonly EntreeEditee[];
  const entree = entreeDeLaCollection(entrees, id, s.catalogue);
  return !entree?.source?.book || entreeDeLEdition(entree, entrees, s.edition, s.catalogue);
}

const offertesRetenues = new WeakMap<readonly CodexItem[], Map<string, CodexItem[]>>();

/** Les entrées de la catégorie `c` offertes à l'édition de `s` (`entreeOfferte`), retenues par entrées et édition. */
function entreesOffertes(s: SessionDuCompendium, c: CodexCategory): CodexItem[] {
  const items = c.items;
  if (s.edition === null) return items;
  const parEdition = offertesRetenues.get(items) ?? new Map<string, CodexItem[]>();
  offertesRetenues.set(items, parEdition);
  let offertes = parEdition.get(s.edition);
  if (!offertes) {
    offertes = items.filter((i) => entreeOfferte(s, c.key, i.id));
    parEdition.set(s.edition, offertes);
  }
  return offertes;
}

/** La catégorie `c` est-elle montrée sous l'édition de `s` : l'une de ses entrées offerte, ou vide et éditable. */
const categorieMontree = (s: SessionDuCompendium, c: CodexCategory): boolean => (c.items.length ? entreesOffertes(s, c).length > 0 : isEditableCategory(c.key));

/** Une catégorie montrée de `s` (`categorieMontree`), et ses entrées offertes. */
export interface CategorieOfferte { categorie: CodexCategory; entrees: CodexItem[] }

/** La catégorie `cle` de `s`, montrée sous son édition, et ses entrées offertes ; `undefined` sans elle. */
export function categorieOfferte(s: SessionDuCompendium, cle: string | null): CategorieOfferte | undefined {
  const c = cle === null ? undefined : categoryByKey(cle, ...paireDuCompendium(s));
  return c && categorieMontree(s, c) ? { categorie: c, entrees: entreesOffertes(s, c) } : undefined;
}

/** Les catégories montrées de la famille `famille` de `s` (`categorieMontree`). */
export const categoriesOffertes = (s: SessionDuCompendium, famille: CodexGroup = s.famille): CategorieOfferte[] =>
  categoriesIn(famille, ...paireDuCompendium(s)).filter((c) => categorieMontree(s, c)).map((c) => ({ categorie: c, entrees: entreesOffertes(s, c) }));

/** Les catégories montrées de la famille de `s`, à plat et par sous-groupe (`clustersIn`). */
export function categoriesDeLaFamille(s: SessionDuCompendium): { flat: CodexCategory[]; clusters: CodexCluster[] } {
  const { flat, clusters } = clustersIn(s.famille, ...paireDuCompendium(s));
  const montree = (c: CodexCategory) => categorieMontree(s, c);
  return { flat: flat.filter(montree), clusters: clusters.map((k) => ({ ...k, cats: k.cats.filter(montree) })).filter((k) => k.cats.length) };
}

/** Les catégories montrées de toutes les familles de `s` dont le libellé porte le filtre de son Index (`replier`), par
 *  famille ; aucune sans filtre. */
export function categoriesFiltrees(s: SessionDuCompendium): { famille: CodexGroup; categories: CategorieOfferte[] }[] {
  const terme = replier(s.filtreDeLIndex.trim());
  if (!terme) return [];
  return CODEX_GROUPS.map((famille) => ({ famille, categories: categoriesOffertes(s, famille).filter(({ categorie }) => replier(categorie.label).includes(terme)) }))
    .filter((f) => f.categories.length);
}

/** Les entrées `items` de la catégorie `c` dans l'ordre de sa liste : l'ordre imprimé d'une catégorie `ordre: 'livre'`,
 *  sinon l'ordre alphabétique de leur libellé. */
const dansLOrdreDeLaListe = (c: CodexCategory, items: CodexItem[]): CodexItem[] =>
  c.ordre === 'livre' ? items : [...items].sort((a, b) => a.label.localeCompare(b.label, 'fr'));

/** Les entrées offertes de la catégorie de `s` qui passent ses facettes (`filterItems`), dans l'ordre de sa liste
 *  (`dansLOrdreDeLaListe`) ; aucune sans catégorie. */
export function entreesListees(s: SessionDuCompendium): CodexItem[] {
  const o = categorieOfferte(s, s.categorie);
  return o ? dansLOrdreDeLaListe(o.categorie, filterItems(o.entrees, '', o.categorie.facets ?? [], s.facettes)) : [];
}

/** Ce que la liste de `s` montre avant ses facettes cochées, et les facettes qu'elle offre : sous une recherche, chaque
 *  catégorie montrée de chaque famille dont une entrée porte le terme, réduite à celles qui le portent, et les facettes
 *  qu'elles déclarent, une clé que deux d'entre elles nomment autrement exclue ; sinon sa catégorie et les siennes. */
function listeAFiltrer(s: SessionDuCompendium): { offertes: CategorieOfferte[]; facettes: CodexFacet[] } {
  const o = categorieOfferte(s, s.categorie);
  if (!s.recherche.trim()) return { offertes: o ? [o] : [], facettes: o?.categorie.facets ?? [] };
  const offertes = CODEX_GROUPS.flatMap((famille) => categoriesOffertes(s, famille))
    .map(({ categorie, entrees }) => ({ categorie, entrees: filterItems(entrees, s.recherche) }))
    .filter((r) => r.entrees.length);
  const declarees = offertes.flatMap((o) => o.categorie.facets ?? []);
  const facettes = declarees.filter((f, k) => declarees.findIndex((g) => g.key === f.key) === k
    && declarees.every((g) => g.key !== f.key || g.nom === f.nom));
  return { offertes, facettes };
}

/** Les résultats de la recherche de `s` dans tout le Compendium, par catégorie (`listeAFiltrer`) : les entrées qui
 *  passent les facettes cochées qu'elle offre, dans l'ordre de sa liste (`dansLOrdreDeLaListe`), celles qui en ont ;
 *  aucun sans terme. */
export function resultatsDeLaRecherche(s: SessionDuCompendium): CategorieOfferte[] {
  if (!s.recherche.trim()) return [];
  const { offertes, facettes } = listeAFiltrer(s);
  return offertes
    .map(({ categorie, entrees }) => ({ categorie, entrees: dansLOrdreDeLaListe(categorie, filterItems(entrees, '', facettes, s.facettes)) }))
    .filter((r) => r.entrees.length);
}

/** Les facettes utiles de la liste de `s`, résultats d'une recherche ou catégorie (`listeAFiltrer`), chacune avec ses
 *  valeurs comptées (`facetRows`). */
export function facettesOffertes(s: SessionDuCompendium): ReturnType<typeof facetRows> {
  const { offertes, facettes } = listeAFiltrer(s);
  return facetRows(offertes.flatMap((o) => o.entrees), '', facettes, s.facettes);
}

/** La rangée `r` sous l'édition de `s` : une référence à une entrée non offerte (`entreeOfferte`) tombe, un couple
 *  clé/valeur qui en lie une perd son lien. */
function rangeeOfferte(s: SessionDuCompendium, r: CodexRow): CodexRow[] {
  if (r.t === 'ref') return entreeOfferte(s, r.category, r.id) ? [r] : [];
  if (r.t === 'kv' && r.kref && !entreeOfferte(s, r.kref.category, r.kref.id)) {
    const { kref: _, ...nue } = r;
    return [nue];
  }
  return [r];
}

/** Les sections `sections` sous l'édition de `s` (`rangeeOfferte`), une section vidée tombe. */
const sectionsOffertes = (s: SessionDuCompendium, sections: readonly CodexSection[]): CodexSection[] =>
  sections.map((sec) => ({ ...sec, rows: sec.rows.flatMap((r) => rangeeOfferte(s, r)) })).filter((sec) => sec.rows.length);

/** Le fait `f` d'une fiche sous l'édition de `s` : un fait qui lie une entrée non offerte (`entreeOfferte`) perd son lien. */
const faitOffert = (s: SessionDuCompendium) => (f: NonNullable<CodexItem['meta']>[number]): NonNullable<CodexItem['meta']>[number] => {
  if (!f.kref || entreeOfferte(s, f.kref.category, f.kref.id)) return f;
  const { kref: _, ...nu } = f;
  return nu;
};

/** La fiche de l'entrée montrée de `s` (`entreeLue`), `undefined` sans elle. */
export const entreeMontree = (s: SessionDuCompendium): CodexItem | undefined =>
  s.montree && s.categorie !== null ? entreeLue(s, { categorie: s.categorie, ...s.montree }) : undefined;

/** La fiche de l'entrée épinglée de `s` (`entreeLue`), `undefined` sans elle. */
export const entreeEpinglee = (s: SessionDuCompendium): CodexItem | undefined => s.epinglee ? entreeLue(s, s.epinglee) : undefined;

/** L'entrée montrée de `s` est-elle son épinglée. */
export const montreeEpinglee = (s: SessionDuCompendium): boolean =>
  s.epinglee !== null && s.epinglee.categorie === s.categorie && s.epinglee.id === s.montree?.id && s.epinglee.instance === s.montree.instance;

/** La fiche de l'entrée `cible` (`codexLookupById`) sous l'édition de `s` : ses références à une entrée non offerte
 *  retirées (`rangeeOfferte`), sections, onglets, faits et statbloc ; `undefined` sans elle. */
function entreeLue(s: SessionDuCompendium, cible: CibleDuCompendium): CodexItem | undefined {
  const item = codexLookupById(cible.categorie, cible.id, ...paireDuCompendium(s));
  if (!item || s.edition === null) return item;
  return {
    ...item,
    ...(item.meta ? { meta: item.meta.map(faitOffert(s)) } : {}),
    ...(item.sections ? { sections: sectionsOffertes(s, item.sections) } : {}),
    ...(item.tabs ? { tabs: item.tabs.map((o) => ({ ...o, sections: sectionsOffertes(s, o.sections) })).filter((o) => o.sections.length) } : {}),
    ...(item.statblock ? { statblock: { ...item.statblock, traits: item.statblock.traits.flatMap((r) => rangeeOfferte(s, r)) } } : {}),
  };
}

/** L'entrée montrée de `s` après l'avoir montrée sur la cible `cible` : sa famille, sa catégorie ; sa recherche et ses
 *  facettes gardées si l'entrée les passe, levées sinon ; refusée hors d'une entrée offerte de sa catégorie. */
function surLaCible(s: SessionDuCompendium, cible: CibleDuCompendium): SessionDuCompendium {
  const o = categorieOfferte(s, cible.categorie);
  const item = codexLookupById(cible.categorie, cible.id, ...paireDuCompendium(s));
  if (!item) return refusee(s, tr('ecran.compendium.refus.entreeInconnue', { id: cible.id, categorie: cible.categorie }));
  if (!o || !entreeOfferte(s, o.categorie.key, cible.id)) return refusee(s, tr('ecran.compendium.refus.horsEdition', { libelle: item.label, edition: s.edition ?? '' }));
  const c = o.categorie;
  const deLaListe = s.recherche.trim() || s.categorie === c.key ? listeAFiltrer(s).facettes : [];
  const facettes = Object.fromEntries(deLaListe.flatMap((f) => (s.facettes[f.key] ? [[f.key, s.facettes[f.key]]] : [])));
  const passe = codexMatch(item, s.recherche) && filterItems([item], '', deLaListe, facettes).length > 0;
  const montree = { id: cible.id, ...(cible.instance === undefined ? {} : { instance: cible.instance }) };
  return { ...s, famille: c.group, categorie: c.key, recherche: passe ? s.recherche : '', facettes: passe ? facettes : {}, montree };
}

/** La session `s` montrant la cible `cible` (`surLaCible`), inscrite à son historique après la montrée, ce qui suivait
 *  la montrée oublié ; une cible déjà montrée ne s'y redit pas. */
function montrerLaCible(s: SessionDuCompendium, cible: CibleDuCompendium): SessionDuCompendium {
  const suite = surLaCible(s, cible);
  if (suite.refus !== null) return suite;
  const { entrees, rang } = s.historique;
  const courante = entrees[rang];
  const inscrite = { categorie: suite.categorie!, ...suite.montree! };
  if (courante && courante.categorie === inscrite.categorie && courante.id === inscrite.id && courante.instance === inscrite.instance) return suite;
  return { ...suite, historique: { entrees: [...entrees.slice(0, rang + 1), inscrite], rang: rang + 1 } };
}

/** La session `s` revenue de `pas` rangs dans son historique (`surLaCible`) ; refusée au-delà de ses bords. */
function dansLHistorique(s: SessionDuCompendium, pas: -1 | 1): SessionDuCompendium {
  const rang = s.historique.rang + pas;
  const cible = s.historique.entrees[rang];
  if (!cible) return refusee(s, tr(pas < 0 ? 'ecran.compendium.refus.sansPrecedent' : 'ecran.compendium.refus.sansSuivant'));
  const suite = surLaCible(s, cible);
  return suite.refus === null ? { ...suite, historique: { ...s.historique, rang } } : suite;
}

/** La session `s` où le geste n'a rien changé, pour `refus`. */
const refusee = (s: SessionDuCompendium, refus: RefusDuCompendium): SessionDuCompendium => ({ ...s, refus });

/** Les désignations de l'entrée d'origine de l'atelier `a`, dites en une ligne ; `undefined` si rien ne la désigne. */
function designee(s: SessionDuCompendium, a: AtelierDuCompendium): string | undefined {
  const par = a.idDOrigine === null ? [] : designations(a.categorie, a.idDOrigine, s.paquets, s.catalogue);
  return par.length ? par.join(' ; ') : undefined;
}

/** La session `s` où le geste de consultation `g` est joué : refusé tant qu'un atelier est ouvert. */
function consulter(s: SessionDuCompendium, g: Extract<GesteDuCompendium, { geste: 'famille' | 'categorie' | 'recherche' | 'index' | 'precedent' | 'suivant' | 'facette' | 'montrer' | 'suivre' }>): SessionDuCompendium {
  if (s.atelier) return refusee(s, tr('ecran.compendium.refus.atelierOuvert'));
  switch (g.geste) {
    case 'famille':
      return CODEX_GROUPS.includes(g.famille) ? { ...s, famille: g.famille } : refusee(s, tr('ecran.compendium.refus.familleInconnue', { famille: g.famille }));
    case 'categorie': {
      const c = categorieOfferte(s, g.categorie)?.categorie;
      return c ? { ...s, famille: c.group, categorie: c.key, recherche: '', facettes: {}, montree: null } : refusee(s, tr('ecran.compendium.refus.categorieInconnue', { categorie: g.categorie }));
    }
    case 'recherche':
      return { ...s, recherche: g.terme };
    case 'index':
      return { ...s, filtreDeLIndex: g.terme };
    case 'precedent':
      return dansLHistorique(s, -1);
    case 'suivant':
      return dansLHistorique(s, 1);
    case 'facette': {
      if (!listeAFiltrer(s).facettes.some((f) => f.key === g.cle)) return refusee(s, tr('ecran.compendium.refus.facetteInconnue', { cle: g.cle }));
      const cochees = s.facettes[g.cle] ?? [];
      return { ...s, facettes: { ...s.facettes, [g.cle]: cochees.includes(g.valeur) ? cochees.filter((v) => v !== g.valeur) : [...cochees, g.valeur] } };
    }
    case 'montrer':
      if (s.categorie === null) return refusee(s, tr('ecran.compendium.refus.sansCategorie'));
      return montrerLaCible(s, { categorie: s.categorie, id: g.id, ...(g.instance === undefined ? {} : { instance: g.instance }) });
    case 'suivre':
      return montrerLaCible(s, { categorie: g.categorie, id: g.id, ...(g.instance === undefined ? {} : { instance: g.instance }) });
  }
}

/** L'atelier ouvert sur la catégorie de `s` par le geste `g` : l'entrée montrée, BRUTE, des documents de son
 *  catalogue, ou une entrée neuve, valeur neuve du nœud du premier cas de ses entrées (`noeudsDesEntrees`,
 *  `valeurNeuveDe`), ou une copie de l'entrée montrée, son identifiant suivi du premier rang libre ; refusé hors d'une catégorie
 *  éditable, d'une entrée montrée à modifier ou à copier, ou du livre que l'atelier écrit (`refusHorsDuLivre`). */
function ouvrir(s: SessionDuCompendium, g: { geste: 'modifier' | 'creer' | 'dupliquer' }): SessionDuCompendium {
  if (s.atelier) return refusee(s, tr('ecran.compendium.refus.atelierOuvert'));
  const categorie = s.categorie;
  if (categorie === null) return refusee(s, tr('ecran.compendium.refus.sansCategorie'));
  if (!isEditableCategory(categorie)) return refusee(s, tr('ecran.compendium.refus.lectureSeule', { categorie }));
  const ds = editableDataset(categorie);
  const atelier = (entree: Entree, index: number, idDOrigine: string | null): SessionDuCompendium => {
    const hors = refusHorsDuLivre(categorie, index, s.catalogue);
    return hors ? refusee(s, hors) : { ...s, atelier: { categorie, index, idDOrigine, entree: structuredClone(entree), enTete: [], enCours: null } };
  };
  if (g.geste !== 'modifier' && !ds) return refusee(s, tr('ecran.compendium.refus.creerConfiguration'));
  if (g.geste === 'creer') return atelier(valeurNeuveDe(noeudsDesEntrees(ds!)[0], s.catalogue) as Entree, -1, null);
  const bib = documentsDe(s.catalogue);
  if (!ds) return atelier(objetDeLaCategorie(categorie, bib) as Entree, -1, null);
  const entrees = entreesDeLaCategorie(categorie, bib);
  const id = s.montree?.id;
  const index = id === undefined ? -1 : entrees.findIndex((e) => e[CLE_D_IDENTITE] === id);
  if (index < 0) return refusee(s, tr('ecran.compendium.refus.sansEntree'));
  if (g.geste === 'modifier') return atelier(entrees[index], index, id!);
  const pris = new Set(entrees.map((e) => e[CLE_D_IDENTITE]));
  let n = 2;
  while (pris.has(`${id}-${n}`)) n += 1;
  return atelier({ ...entrees[index], [CLE_D_IDENTITE]: `${id}-${n}` }, -1, null);
}

/** La session `s` où l'identité `actuel` devient `brut`, rogné, écrite par `ecrire` ; refusée vide, déjà prise (le refus
 *  que dit `pris`), ou, changée, désignée (`designations`). */
function renommee(s: SessionDuCompendium, brut: string, actuel: string | null, pris: (id: string) => string | false, designations: () => string | undefined, ecrire: (id: string) => SessionDuCompendium): SessionDuCompendium {
  const id = brut.trim();
  if (!id) return refusee(s, tr('ecran.compendium.refus.idVide'));
  const refus = pris(id);
  if (refus) return refusee(s, refus);
  const par = id === actuel ? undefined : designations();
  return par ? refusee(s, tr('ecran.compendium.refus.idDesigne', { id: actuel!, designations: par })) : ecrire(id);
}

/** La session `s` où l'élément au chemin `chemin` du brouillon de l'atelier `a`, élément d'une liste à clé
 *  (`identiteTenue`), prend l'identifiant `brut` (`renommee`) : refusée hors d'un tel élément, d'une clé que le code fige
 *  (`identiteFigee`), d'un identifiant que porte un autre élément de sa liste, ou de l'élément enregistré que d'autres
 *  données désignent (`designationsDeLElement`). */
function identifierLElement(s: SessionDuCompendium, a: AtelierDuCompendium, chemin: readonly Segment[], brut: string): SessionDuCompendium {
  const liste = chemin.slice(0, -1);
  const rang = chemin[chemin.length - 1];
  const { noeud } = formeDeLAtelier(a, s.catalogue);
  const elements = auChemin(a.entree, liste);
  const element = Array.isArray(elements) && typeof rang === 'number' ? elements[rang] : undefined;
  const noeudDeLaListe = element === undefined ? undefined : noeudsAuChemin(noeud, a.entree, liste).find((n) => identiteTenue(n, element).length);
  if (noeudDeLaListe === undefined) return refusee(s, tr('ecran.compendium.refus.elementSansIdentite'));
  const [cle] = identiteTenue(noeudDeLaListe, element);
  const actuel = String((element as Entree)[cle]);
  if (identiteFigee(noeudDeLaListe, element, s.catalogue)) return refusee(s, tr('ecran.compendium.refus.idFige', { id: actuel }));
  const soeurs = elements as readonly Entree[];
  const pris = (id: string) => soeurs.some((e, i) => i !== rang && e[cle] === id) && tr('ecran.compendium.refus.idPrisDansLaListe', { id });
  const par = () => designationsDeLElement(a.categorie, a.index, liste, cle, actuel, s.paquets, s.catalogue).join(' ; ') || undefined;
  return renommee(s, brut, actuel, pris, par, (id) => {
    const entree = structuredClone(a.entree);
    (auChemin(entree, liste) as Entree[])[rang as number][cle] = id;
    return { ...s, atelier: { ...a, entree } };
  });
}

/** Ce que dit à l'auteur chaque adresse de prose du brouillon de `a` que son chapitre chargé ne résout pas. */
const adressesRefusees = (s: SessionDuCompendium, a: AtelierDuCompendium): string[] =>
  adressesDe(formeDeLAtelier(a, s.catalogue).noeud, a.entree).flatMap(({ adresse }) => {
    const lue = etatDeLAdresse(s.source, adresse);
    return lue.etat === 'refusee' ? [PHRASE_REFUS[lue.erreur.error]] : [];
  });

/** La session `s` où le geste d'atelier `g` est joué sur l'atelier `a` ; refusé pendant une transaction demandée. */
function travailler(s: SessionDuCompendium, a: AtelierDuCompendium, g: Extract<GesteDuCompendium, { geste: 'valeur' | 'monter' | 'resceller' | 'identifier' | 'enTete' | 'enregistrer' | 'supprimer' }>): SessionDuCompendium {
  if (a.enCours) return refusee(s, tr('ecran.compendium.refus.enCours'));
  const avec = (atelier: Partial<AtelierDuCompendium>): SessionDuCompendium => ({ ...s, atelier: { ...a, ...atelier } });
  const ds = editableDataset(a.categorie);
  const bib = documentsDe(s.catalogue);
  switch (g.geste) {
    case 'valeur':
    case 'monter':
    case 'resceller': {
      const forme = formeDeLAtelier(a, s.catalogue);
      const choix = () => choixDeLAtelier(a, forme.noeud, s.source, s.catalogue);
      const ecrite = g.geste === 'valeur' ? ecritureAuFormulaire(forme, a.entree, g.chemin, g.valeur, choix(), s.source, s.catalogue)
        : g.geste === 'monter' ? monteeAuFormulaire(forme, a.entree, g.chemin, choix(), s.source, s.catalogue)
        : rescellementAuFormulaire(forme, a.entree, g.chemin, s.source);
      return ecrite.ok ? avec({ entree: ecrite.valeur }) : refusee(s, { chemin: g.chemin, refus: ecrite.refus });
    }
    case 'identifier': {
      if (g.chemin !== undefined) return identifierLElement(s, a, g.chemin, g.id);
      if (!ds) return refusee(s, tr('ecran.compendium.refus.sansIdentite'));
      const pris = (id: string) => entreesDeLaCategorie(a.categorie, bib).some((e, i) => i !== a.index && e[CLE_D_IDENTITE] === id) && tr('ecran.compendium.refus.idPris', { id });
      return renommee(s, g.id, a.idDOrigine, pris, () => designee(s, a), (id) => avec({ entree: { ...a.entree, [CLE_D_IDENTITE]: id } }));
    }
    case 'enTete': {
      const ancetre = ancetreDeSonDe(a.categorie, bib);
      if (ancetre === undefined) return refusee(s, tr('ecran.compendium.refus.sansDe'));
      const lu = deDeTirageSchema.safeParse(g.valeur);
      if (!lu.success) return refusee(s, lu.error.issues[0]!.message);
      const imprime = champDeLAncetre(a.categorie, ancetre, 'die', bib) as DiceSpec;
      return avec({ enTete: g.valeur.n === imprime.n && g.valeur.sides === imprime.sides ? [] : [{ ancetre, champ: 'die', valeur: g.valeur }] });
    }
    case 'enregistrer': {
      const adresse = adressesRefusees(s, a)[0];
      if (adresse) return refusee(s, adresse);
      const erreurs = ds ? validateEntry(a.categorie, a.entree, a.index, s.catalogue) : [];
      return erreurs.length ? refusee(s, tr('ecran.compendium.refus.invalide', { erreurs: erreurs.join(' ; ') })) : avec({ enCours: 'enregistrer' });
    }
    case 'supprimer': {
      if (!ds) return refusee(s, tr('ecran.compendium.refus.supprimerConfiguration'));
      if (a.idDOrigine === null) return refusee(s, tr('ecran.compendium.refus.supprimerCreation'));
      const par = designee(s, a);
      return par ? refusee(s, tr('ecran.compendium.refus.designee', { designations: par })) : avec({ enCours: 'supprimer' });
    }
  }
}

/** La session `s` où l'issue `g` de la transaction demandée est reçue : réussie, l'atelier se ferme sur l'entrée
 *  enregistrée, montrée (rien après une suppression), l'épinglée suivant son entrée ; échouée, l'atelier reste ouvert, son refus dit. */
function recevoir(s: SessionDuCompendium, g: Extract<GesteDuCompendium, { geste: 'enregistrement' }>): SessionDuCompendium {
  const a = s.atelier;
  if (!a?.enCours) return refusee(s, tr('ecran.compendium.refus.aucuneTransaction'));
  if (!g.reussi) return { ...s, atelier: { ...a, enCours: null }, refus: g.refus ?? tr('ecran.compendium.refus.echec') };
  const id = a.entree[CLE_D_IDENTITE];
  const montree = a.enCours === 'supprimer' ? null : typeof id === 'string' && editableDataset(a.categorie) ? { id } : s.montree;
  const epinglee = s.epinglee && s.epinglee.categorie === a.categorie && s.epinglee.id === a.idDOrigine ? montree && { ...s.epinglee, id: montree.id } : s.epinglee;
  return { ...s, atelier: null, montree, epinglee };
}

/** La session `s` après le geste `g`, sans atelier, ou l'atelier ouvert sur une catégorie éditable : jouer son geste
 *  (`consulter`, `ouvrir`, `travailler`, `recevoir`). */
function jouer(s: SessionDuCompendium, g: GesteDuCompendium): SessionDuCompendium {
  switch (g.geste) {
    case 'famille':
    case 'categorie':
    case 'recherche':
    case 'index':
    case 'precedent':
    case 'suivant':
    case 'facette':
    case 'montrer':
    case 'suivre':
      return consulter(s, g);
    case 'epingler':
      return s.montree && s.categorie !== null ? { ...s, epinglee: { categorie: s.categorie, ...s.montree } } : refusee(s, tr('ecran.compendium.refus.sansMontree'));
    case 'detacher':
      return s.epinglee ? { ...s, epinglee: null } : refusee(s, tr('ecran.compendium.refus.sansEpinglee'));
    case 'modifier':
    case 'creer':
    case 'dupliquer':
      return ouvrir(s, g);
    case 'abandonner':
      return s.atelier ? { ...s, atelier: null } : refusee(s, tr('ecran.compendium.refus.sansAtelier'));
    case 'enregistrement':
      return recevoir(s, g);
    case 'chapitre': {
      const source = avecLeChapitreRecu(s.source, g.book, g.ch, g.texte);
      return source === s.source ? s : { ...s, source };
    }
    default:
      return s.atelier ? travailler(s, s.atelier, g) : refusee(s, tr('ecran.compendium.refus.sansAtelier'));
  }
}

/** La session `s`, le chapitre qu'elle attend demandé (`avecLeChapitreDemande`) parmi les adresses de prose du
 *  brouillon de son atelier (`adressesDe`), sous un champ qu'il offre (`cheminOffert`) ; `s` elle-même sans atelier. */
function avecSonChapitreDemande(s: SessionDuCompendium): SessionDuCompendium {
  const a = s.atelier;
  if (!a) return s;
  const { noeud, champs } = formeDeLAtelier(a, s.catalogue);
  const adresses = adressesDe(noeud, a.entree).filter(({ chemin }) => cheminOffert(champs, chemin)).map(({ adresse }) => adresse);
  const source = avecLeChapitreDemande(s.source, adresses);
  return source === s.source ? s : { ...s, source };
}

/** La session après le geste `g` (`jouer`), son refus levé ou posé, le chapitre qu'elle attend demandé
 *  (`avecSonChapitreDemande`). */
export function compendium(s: SessionDuCompendium, g: GesteDuCompendium): SessionDuCompendium {
  return avecSonChapitreDemande(jouer({ ...s, refus: null }, g));
}
