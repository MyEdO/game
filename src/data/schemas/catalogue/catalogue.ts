/**
 * LECTURES du catalogue composé (#5069, `docs/plans/2026-11-25-composition-d-un-jeu.md` § 5.1) : une règle reçoit le
 * `Catalogue` en argument et ne lit que lui.
 */
import type { Catalogue, CollectionDuDataset } from '../_catalogue.generated';
import { DATASET_DE_L_ESPACE } from '../_cles-de-dataset.generated';
import type { ValeurDeRegle } from '../_ids.generated';
import { suivreLeChemin } from '../grammaire/cle-d-espace';
import {
  entreeEffective,
  remplacerLesChamps,
  sousLaVariante,
  varianteActive,
  type AVariantes,
  type LectureDeRegle,
  type VarianteReglee,
} from '../../../engine/variantes';
import type { OptionalRule, RegleOptionnelleId, RuleValue } from '../../../engine/policy';
import type { Coeur } from '../../../engine/modeleDeProgression';
import { garanti } from '../../../lib/garanti';
import { memoParIdentite, memoParValeur } from '../../../lib/memoParIdentite';
import { estObjet } from '../../../lib/objet.mjs';
import { t } from '../../../i18n';
import type { NomDeDonnee } from '../../../i18n/playerText';
import { dataLabel } from '../dataLabel';
import type { Livre, LivreJuge, ModificationsJugees } from './composition';

export type { Catalogue };

/** Ce que retient une partie : les règles optionnelles qu'elle a choisies, sur tous les livres de la bibliothèque, les
 *  modifications de ses entrées et le livre de son jeu, jugés par `composerLaComposition` (`./composition`), le cœur
 *  de règles de son jeu (`coeurDeLaPartie`), et les livres qu'elle ne propose pas (`livreEcarte`). */
export interface Composition {
  readonly regles: Readonly<Record<string, RuleValue>>;
  readonly modifications?: ModificationsJugees;
  readonly livre?: LivreJuge;
  readonly coeur?: Coeur;
  readonly proseVO?: ProseVO;
  readonly livresEcartes?: readonly string[];
}

/** Ce qui se lit d'une entrée dont le livre n'est qu'en VO : sa prose (absent), ou son effet en clair (`DireLaVO`), pour un jeu dont le
 *  joueur ne lit que du français. MyEdO/game#7875 */
export type ProseVO = 'enClair';

/** Le texte français d'un nœud `noeud` dont la prose est en VO, `base` son entrée hors de toute variante quand le
 *  texte de celle-ci est français ; `undefined` : il n'en a pas. */
export type DireLaVO = (noeud: object, base: object | undefined, cat: Catalogue) => string | undefined;

/** Une clé de dataset dont la collection est une liste d'entrées à `id`. */
export type CleDeListe = { [K in keyof CollectionDuDataset]: CollectionDuDataset[K] extends readonly { readonly id: string }[] ? K : never }[keyof CollectionDuDataset];

/** Une entrée du dataset `K`, au type de sa collection dans le `Catalogue`. */
export type EntreeDuDataset<K extends CleDeListe> = CollectionDuDataset[K][number];

const AUCUNE: readonly never[] = Object.freeze([]);

/** Le dataset de chaque collection-LISTE, par sa clé : son fichier et le chemin de sa collection dans sa racine. */
const DATASET_DE_LA_CLE = new Map(Object.values(DATASET_DE_L_ESPACE).map((d) => [d.cle, d] as const));

/** Le fichier du dataset-liste `cle`. */
export const fichierDuDataset = (cle: CleDeListe): string => DATASET_DE_LA_CLE.get(cle)!.fichier;

/** La collection du dataset `K` dans `cat`, au bout de son chemin (`suivreLeChemin`) ; un document absent se lit comme
 *  une collection vide. */
export function collectionDuCatalogue<K extends CleDeListe>(cle: K, cat: Catalogue): CollectionDuDataset[K] {
  const { fichier, chemin } = DATASET_DE_LA_CLE.get(cle)!;
  return (suivreLeChemin(Reflect.get(cat, fichier), chemin) ?? AUCUNE) as CollectionDuDataset[K];
}

/** L'action que joue le verbe `run`, celle dont la règle nomme `regle` quand le verbe en sert plusieurs (`seRemettre`,
 *  une par État et par Test qui le retire). */
export const actionDuVerbe = (cat: Catalogue, run: string, regle?: string, autrement = false) =>
  collectionDuCatalogue('actions', cat).find((a) => a.run === run && (regle === undefined || (a.rule?.id === regle && !!a.autrement === autrement)))?.id;

/** L'index par `id` d'une collection, mémoïsé par son identité et par celle du catalogue : le fossile 1
 *  (`src/data/catalogueDuProcessus.ts`) compose sur la base que `src/data/overrides.ts` mute en place. */
const indexDe = new WeakMap<readonly { readonly id: string }[], { readonly cat: Catalogue; readonly index: ReadonlyMap<string, unknown> }>();

/** Entrée d'une collection déjà résolue par un lecteur de catalogue. */
export function entreeDeLaCollection<E extends { readonly id: string }>(
  collection: readonly E[], id: string | null | undefined, cat: Catalogue,
): E | undefined {
  if (id == null) return undefined;
  let retenu = indexDe.get(collection);
  if (retenu?.cat !== cat) {
    retenu = { cat, index: new Map(collection.map((e) => [e.id, e])) };
    indexDe.set(collection, retenu);
  }
  return retenu.index.get(id) as E | undefined;
}

/** L'entrée `id` du dataset `cle` de `cat`, `undefined` si aucune. */
export function entreeDe<K extends CleDeListe>(cle: K, id: string | null | undefined, cat: Catalogue): EntreeDuDataset<K> | undefined {
  if (id == null) return undefined;
  if (dernierLu?.cat !== cat) dernierLu = { cat, index: indexDuCatalogue(cat) };
  const { index } = dernierLu;
  let entrees = index.get(cle);
  if (!entrees) index.set(cle, entrees = new Map((collectionDuCatalogue(cle, cat) as readonly EntreeDuDataset<K>[]).map((e) => [e.id, e])));
  return entrees.get(id) as EntreeDuDataset<K> | undefined;
}

/** Le libellé de l'entrée `id` du dataset-liste `cle`, que sa porte a jugé présente : un id inconnu lève. MyEdO/game#3065 */
export function libelleDe<K extends CleDeListeNommee>(cle: K, id: string, cat: Catalogue): NomDeDonnee {
  return dataLabel(garanti(entreeDe<CleDeListeNommee>(cle, id, cat), id, cle).label);
}

/** Les datasets-listes dont toute entrée porte un `label`. */
type CleDeListeNommee = { [K in CleDeListe]: EntreeDuDataset<K> extends { readonly label: string } ? K : never }[CleDeListe];

/** L'index par `id` de chaque dataset-liste lu dans un catalogue. */
const indexDuCatalogue = memoParIdentite((_cat: Catalogue) => new Map<CleDeListe, ReadonlyMap<string, unknown>>());

/** L'index du dernier catalogue lu par `entreeDe`, la lecture la plus fréquente du jeu. MyEdO/game#5041 */
let dernierLu: { readonly cat: Catalogue; readonly index: ReturnType<typeof indexDuCatalogue> } | undefined;

const bibliotheques = new WeakMap<Catalogue, Readonly<Record<string, unknown>>>();

export function bibliothequeDe(cat: Catalogue): Readonly<Record<string, unknown>> {
  const bibliotheque = bibliotheques.get(cat);
  if (!bibliotheque) throw new Error('Ce catalogue n’a pas été construit par composer.');
  return bibliotheque;
}

/** Les documents bruts de la bibliothèque de `cat`, livre de sa composition compris (`avecLeLivre`) : ceux que le Codex montre
 *  et que son atelier juge. MyEdO/game#5218 */
export const documentsDe = memoParIdentite((cat: Catalogue): Readonly<Record<string, unknown>> => avecLeLivre(bibliothequeDe(cat), cat.composition.livre));

const origineParEntreeEffective = new WeakMap<object, object>();

/** La fiche de l'entrée sous le seul cœur de `cat`, avant application d'une variante de règle optionnelle, sa modification
 *  appliquée : celle dont naît un objet de la partie. #1816 ; #6968 */
export function entreeDuCoeurDe<K extends CleDeListe>(cle: K, id: string | null | undefined, cat: Catalogue): EntreeDuDataset<K> | undefined {
  const effective = entreeDe(cle, id, cat);
  if (effective === undefined) return undefined;
  return (origineParEntreeEffective.get(effective) as EntreeDuDataset<K> | undefined) ?? effective;
}

/** Le cœur de règles qu'une composition déclare, `'4e'` sans lui. #6161 #6167 */
export const coeurDeLaComposition = (composition: { readonly coeur?: Coeur }): Coeur => composition.coeur ?? '4e';

/** Le cœur de règles de la partie de `cat` : celui de sa composition (`coeurDeLaComposition`), `'4e'` sans partie
 *  (`null`). #6161 */
export function coeurDeLaPartie(cat: Catalogue | null): Coeur {
  return coeurDeLaComposition(cat?.composition ?? {});
}

/** La règle optionnelle `regle` est-elle offerte sous le cœur `coeur` : sans cœur, elle l'est sous tous. #6161 */
export const regleOffertePour = (regle: OptionalRule, coeur: Coeur): boolean => regle.coeur === undefined || regle.coeur === coeur;

/** AA 41 l.5 ; CRB 116 l.7 ; #6164 */
export function blessuresAuxArmesOffertes(cat: Catalogue): boolean {
  const option = entreeDe('reglesOptionnelles', 'combat-aa-blessures', cat);
  return !!option && regleOffertePour(option, coeurDeLaPartie(cat)) && !!entreeDe('books', 'aux-armes', cat);
}

/** La clé historique ldb désigne les tables du cœur de partie. AA 41 l.5 ; CRB 116 l.7 ; #6164 */
export function varianteDesBlessures(cat: Catalogue): 'aa' | 'ldb' {
  return cat.composition.regles['combat-aa-blessures'] === 'aa' && blessuresAuxArmesOffertes(cat) ? 'aa' : 'ldb';
}

// La garde lit le régime effectif, même sans règle dans le livre de la partie. AA 41 l.5 ; CRB 116 l.7
function blessuresEnVigueur(cat: Catalogue): 'coeur' | 'aa' {
  return varianteDesBlessures(cat) === 'aa' ? 'aa' : 'coeur';
}

/** Le panneau garde le registre de l'hôte. Pour une règle à variantes, il lit la fiche du Codex de la
 *  partie, ou applique la même projection au registre quand le livre de la partie n'a pas cette fiche. */
export function regleDuPanneau(regle: OptionalRule, cat: Catalogue): OptionalRule {
  if (!regle.variants) return regle;
  const fiche = entreeDe('reglesOptionnelles', regle.id, cat);
  if (fiche) return fiche;
  return entreeEffective(regle, (id) => regleActive(id, cat), coeurDeLaPartie(cat), blessuresEnVigueur(cat));
}

/** La règle `id` du registre de `cat`, offerte sous son cœur : un id hors du registre, ou une règle d'un autre cœur, LÈVE.
 *  #6162 */
function regleOfferte(id: RegleOptionnelleId, cat: Catalogue): EntreeDuDataset<'reglesOptionnelles'> {
  const def = entreeDe('reglesOptionnelles', id, cat);
  if (!def) throw new Error(t('refus.regleOptionnelleInconnue', { id }));
  const coeur = coeurDeLaPartie(cat);
  if (!regleOffertePour(def, coeur)) throw new Error(t('houseRules.refus.horsCoeur', { id, coeur }));
  return def;
}

/** Le livre `book` est-il écarté de la partie de `cat` : elle ne propose plus au joueur ce qu'il apporte (`estPropose`), que
 *  la campagne et les personnages gardent. #4919 ; #5372 */
export const livreEcarte = (book: string | undefined, cat: Catalogue): boolean =>
  book !== undefined && (cat.composition.livresEcartes?.includes(book) ?? false);

/** L'entrée se propose-t-elle au joueur sous `cat` : un des livres qui la publient (`source`, `alsoIn`) n'est pas écarté
 *  (`livreEcarte`). Ce que la partie tient déjà ne s'y juge pas. #4919 */
export const estPropose = (
  entree: { readonly source?: { readonly book: string }; readonly alsoIn?: readonly { readonly book: string }[] },
  cat: Catalogue,
): boolean => !livreEcarte(entree.source?.book, cat) || !!entree.alsoIn?.some((s) => !livreEcarte(s.book, cat));

/** La valeur de la règle `def` que la composition de `cat` ne règle pas : son défaut, et « non » pour l'option d'un livre
 *  écarté (`livreEcarte`). #4919 */
export const defautDeLaRegle = (def: OptionalRule, cat: Catalogue): RuleValue =>
  def.kind === 'flag' && livreEcarte(def.source?.book, cat) ? false : def.default;

/** Valeur EFFECTIVE de la règle optionnelle `id` sous `cat` : le choix de sa composition, sinon son défaut
 *  (`defautDeLaRegle`). Un id hors du registre, ou une règle non offerte sous le cœur de `cat`, LÈVE. */
export function regle<I extends RegleOptionnelleId>(id: I, cat: Catalogue): ValeurDeRegle[I];
export function regle(id: RegleOptionnelleId, cat: Catalogue): RuleValue {
  const def = regleOfferte(id, cat);
  return cat.composition.regles[id] ?? defautDeLaRegle(def, cat);
}

/** `regle` pour un lecteur piloté par la donnée, qui nomme une règle sans connaître son cœur : `undefined` pour une
 *  règle non offerte sous le cœur de `cat`, que son lecteur lit inactive. #6162 */
export function regleActive<I extends RegleOptionnelleId>(id: I, cat: Catalogue): ValeurDeRegle[I] | undefined;
export function regleActive(id: RegleOptionnelleId, cat: Catalogue): RuleValue | undefined {
  const def = entreeDe('reglesOptionnelles', id, cat);
  return def && !regleOffertePour(def, coeurDeLaPartie(cat)) ? undefined : regle(id, cat);
}

/** Entrée OUVERTE sous `cat` (carrière, espèce, objet, Activité, température, jauge, option de création, palier de Saturation, phénomène arcanique) : sans `gatedByRule`, ou sa règle optionnelle active.
 *  ADE I 40 l.9 ; NADJ 48 l.5 ; ADE II 08 l.9 ; EDOC 052 l.41 ; VDM 85 l.16 ; #4208 ; #7422 */
export const ouvertParSaRegle = (
  entree: Pick<EntreeDuDataset<'careers'> | EntreeDuDataset<'species'> | EntreeDuDataset<'trappings'> | EntreeDuDataset<'activities'> | EntreeDuDataset<'weatherTemperatures'> | EntreeDuDataset<'jauges'> | EntreeDuDataset<'optionsDeCreation'>, 'gatedByRule'>,
  cat: Catalogue,
): boolean =>
  !entree.gatedByRule || !!regleActive(entree.gatedByRule.id, cat);

/** L'édition de l'entrée sous `cat` : son `coeur` propre, sinon celui de son livre source, aucune pour un supplément.
 *  #1816 ; #6168 */
export const coeurDeLEntree = (
  entree: { readonly source: { readonly book: string }; readonly coeur?: Coeur | null },
  cat: Catalogue,
): Coeur | null | undefined => entree.coeur ?? entreeDe('books', entree.source.book, cat)?.coeur;

/** Entrée OFFERTE à l'édition `edition` sous `cat` : sans édition (`coeurDeLEntree`, supplément), ou de celle-là.
 *  CRB 116 l.3-35 ; #1816 */
export const offertASonEdition = (
  entree: { readonly source: { readonly book: string }; readonly coeur?: Coeur | null },
  edition: string,
  cat: Catalogue,
): boolean => {
  const coeur = coeurDeLEntree(entree, cat);
  return coeur == null || coeur === edition;
};

/** Une entrée datée par son édition (`coeurDeLEntree`), qui peut nommer celle qu'elle remplace (`aLaPlaceDe`) ou se
 *  dire propre à son édition (`editionExclusive`). */
export type EntreeEditee = {
  readonly id: string;
  readonly source: { readonly book: string };
  readonly coeur?: Coeur | null;
  readonly editionExclusive?: true;
  readonly aLaPlaceDe?: { readonly id: string };
};

/** Par catalogue puis par collection : les ids que remplace une entrée de la collection, avec l'édition de chacune
 *  de leurs remplaçantes (`aLaPlaceDe`, `coeurDeLEntree`). */
const remplacantesRetenues = new WeakMap<Catalogue, WeakMap<readonly EntreeEditee[], ReadonlyMap<string, ReadonlySet<string | null | undefined>>>>();
function editionsDesRemplacantes(collection: readonly EntreeEditee[], cat: Catalogue): ReadonlyMap<string, ReadonlySet<string | null | undefined>> {
  const parCollection = remplacantesRetenues.get(cat) ?? new WeakMap();
  remplacantesRetenues.set(cat, parCollection);
  let index = parCollection.get(collection);
  if (!index) {
    const bati = new Map<string, Set<string | null | undefined>>();
    for (const x of collection) {
      if (x.aLaPlaceDe) bati.set(x.aLaPlaceDe.id, (bati.get(x.aLaPlaceDe.id) ?? new Set()).add(coeurDeLEntree(x, cat)));
    }
    index = bati;
    parCollection.set(collection, index);
  }
  return index;
}

/** Entrée de l'édition `edition` sous `cat`, dans sa `collection` : partagée, sauf si son édition (`coeurDeLEntree`)
 *  en est une autre ET qu'elle est propre à la sienne — son `coeur` à elle, `editionExclusive`, ou une entrée de
 *  `edition` qui prend sa place (`aLaPlaceDe`). CRB 013 l.9-13 ; CRB 116 l.3-35 ; #1816 ; #7066 */
export const entreeDeLEdition = (
  entree: EntreeEditee,
  collection: readonly EntreeEditee[],
  edition: string,
  cat: Catalogue,
): boolean => {
  const coeur = coeurDeLEntree(entree, cat);
  if (coeur == null || coeur === edition) return true;
  return !(entree.coeur != null || entree.editionExclusive || editionsDesRemplacantes(collection, cat).get(entree.id)?.has(edition));
};

/** L'entrée `id` du dataset `cle` de `cat`, effective et offerte à l'édition de la partie (`offertASonEdition`), `undefined`
 *  si aucune ou si son livre est d'un autre cœur. `cle` ne nomme qu'un dataset dont toute entrée porte sa `source`.
 *  CRB 116 l.3-35 ; #1816 */
export function entreeOfferteDe<K extends CleDeListe>(
  cle: K & { [C in CleDeListe]: EntreeDuDataset<C> extends { readonly source: { readonly book: string } } ? C : never }[CleDeListe],
  id: string | null | undefined,
  cat: Catalogue,
): EntreeDuDataset<K> | undefined {
  const entree = entreeDe(cle, id, cat) as (EntreeDuDataset<K> & { readonly source: { readonly book: string } }) | undefined;
  return entree && offertASonEdition(entree, coeurDeLaPartie(cat), cat) ? entree : undefined;
}

/** Une dépense de réserve (`characteristics.options`), effective sous le cœur de la partie. */
export type DepenseDeReserve = NonNullable<EntreeDuDataset<'characteristics'>['options']>[number];

/** La dépense `id` de la réserve `reserve` telle que l'édition de la partie l'offre (`characteristics.options`, variante
 *  de son cœur), `undefined` si aucune. LDB 17 l.19-68 ; CRB 025 l.7-32 */
export const depenseOfferteDe = (reserve: EntreeDuDataset<'characteristics'>['id'], id: string, cat: Catalogue): DepenseDeReserve | undefined =>
  entreeDe('characteristics', reserve, cat)?.options?.find((o) => o.id === id);

/** Chaque entrée telle que chacune de ses variantes la republie (`sousLaVariante`), une fois par cœur et régime de blessures :
 *  son origine (`origineParEntreeEffective`) ne dépend que d'eux. */
const publieesSous = memoParValeur((_regime: string) =>
  memoParIdentite((entree: AVariantes) => memoParIdentite((variante: VarianteReglee): object => sousLaVariante(entree, variante))));

/** L'entrée porte-t-elle des variantes réglées ? */
const aDesVariantes = (e: unknown): e is { readonly variants: readonly VarianteReglee[] } => estObjet(e) && Array.isArray(e.variants);

/** Les documents et leur composition, au type du `Catalogue` : la bibliothèque est validée par ses schémas
 *  (`src/data/schemas/validate.test.ts`), une suite déclare ses documents à leur type (`LivreDeTest`). */
const enCatalogue = (documents: Readonly<Record<string, unknown>>, composition: Composition): Catalogue =>
  ({ ...documents, composition }) as Catalogue;

type Champs = Readonly<Record<string, unknown>>;

/** Les documents de `livre`, chacun à la suite de la liste de même fichier de `bibliotheque`, seul si elle n'en porte
 *  aucune. MyEdO/game#7131 */
export function livreAugmente<L extends Livre>(bibliotheque: { readonly [F in keyof L]?: unknown }, livre: L): L {
  const augmente: Livre = Object.fromEntries(Object.entries(livre).map(([fichier, ajout]) =>
    [fichier, [...((bibliotheque[fichier as keyof L] as readonly unknown[] | undefined) ?? []), ...ajout]]));
  return augmente as L;
}

/** `bibliotheque` augmentée de `livre` (`livreAugmente`). */
export const avecLeLivre = (
  bibliotheque: Readonly<Record<string, unknown>>, livre: Livre | undefined,
): Readonly<Record<string, unknown>> =>
  livre ? { ...bibliotheque, ...livreAugmente(bibliotheque, livre) } : bibliotheque;

/** Les modifications de `modifications`, par fichier puis par id d'entrée. */
const modificationsParFichier = (modifications: ModificationsJugees | undefined): ReadonlyMap<string, ReadonlyMap<string, Champs>> =>
  new Map(Object.entries(modifications ?? {}).map(([cle, parId]) => [
    fichierDuDataset(cle as CleDeListe),
    new Map(Object.entries(parId as Readonly<Record<string, Champs>>)),
  ]));

/** La copie d'un document : ses sous-objets et ses listes, neufs, que l'édition de la base réécrit en place
 *  (`setObjectDataset`, `src/data/overrides.ts`) ; les entrées de ses listes, partagées, que rien ne réécrit. */
const copie = (v: unknown): unknown =>
  Array.isArray(v) ? [...v] : estObjet(v) ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, copie(x)])) : v;

type Ouvertures = { readonly [F in 'skills.json' | 'careers.json' | 'careerLevels.json']?: readonly unknown[] };

/** Les niveaux de Carrière de `effectifs`, le premier de chaque Carrière portant en plus les Compétences qu'une règle optionnelle active lui ouvre
 *  (`ouverteAux`), ou ouvre à celle dont elle prend la place. PDT 73 l.32-43 ; #915 */
function niveauxOuverts(effectifs: Ouvertures, lire: LectureDeRegle): readonly unknown[] | undefined {
  const niveaux = effectifs['careerLevels.json'] as readonly EntreeDuDataset<'careerLevels'>[] | undefined;
  const ouvertes = (effectifs['skills.json'] as readonly EntreeDuDataset<'skills'>[] | undefined)?.filter((s) => s.ouverteAux) ?? [];
  const actives = niveaux ? ouvertes.filter((s) => lire(s.ouverteAux!.gatedByRule.id) === true) : [];
  if (!niveaux || !actives.length) return niveaux;
  const remplacees = new Map((effectifs['careers.json'] as readonly EntreeDuDataset<'careers'>[]).map((c) => [c.id as string, c.aLaPlaceDe?.id as string | undefined]));
  const lignee = (id: string | undefined): readonly string[] => (id === undefined ? [] : [id, ...lignee(remplacees.get(id))]);
  return niveaux.map((n) => {
    if (n.niveau !== 1) return n;
    const places = new Set(lignee(n.carriere?.id));
    const skills = actives.filter((s) => s.ouverteAux!.carrieres.some((c) => places.has(c)) && !n.skills.some((k) => 'id' in k && k.id === s.id)).map(({ id }) => ({ id }));
    if (!skills.length) return n;
    const ouvert = { ...n, skills: [...n.skills, ...skills] };
    origineParEntreeEffective.set(ouvert, origineParEntreeEffective.get(n) ?? n);
    return ouvert;
  });
}

/**
 * Le CATALOGUE de `composition` sur `bibliotheque` (fichier → racine) : une valeur neuve, dont l'identité tient lieu de
 * version, et qui ne partage aucune collection avec la bibliothèque. Les entrées du livre de la composition s'ajoutent à
 * la bibliothèque (`avecLeLivre`) ; chaque entrée à variantes d'une liste de racine, et un document de racine à variantes,
 * y est EFFECTIF (`entreeEffective`) sous les règles et le cœur de la composition, puis chaque entrée modifiée reçoit sa
 * modification (`remplacerLesChamps`) et perd ses `variants`, et l'adresse au livre d'une prose que la modification
 * remplace ; aucune entrée n'est retirée.
 * `bibliothequeDe` rend `bibliotheque`, sans le livre.
 */
export function composer(bibliotheque: Readonly<Record<string, unknown>>, composition: Composition, dire?: DireLaVO): Catalogue {
  const documents = avecLeLivre(bibliotheque, composition.livre);
  const brut = enCatalogue(documents, composition);
  const lire: LectureDeRegle = (id) => regleActive(id, brut);
  const blessures = blessuresEnVigueur(brut);
  const coeur = coeurDeLaPartie(brut);
  const modificationsDu = modificationsParFichier(composition.modifications);
  const publiees = publieesSous(`${coeur}|${blessures}`);
  const sousLeRegime = (entree: AVariantes, lecture: LectureDeRegle): object => {
    const variante = varianteActive(entree.variants, lecture, coeur, blessures);
    return variante ? publiees(entree)(variante) : entree;
  };
  function projeter(entree: unknown, modifications: ReadonlyMap<string, Champs> | undefined): unknown {
    const effective = aDesVariantes(entree) ? sousLeRegime(entree, lire) : entree;
    const origine = aDesVariantes(entree) ? sousLeRegime(entree, () => undefined) : entree;
    const patch = estObjet(entree) ? modifications?.get(entree.id as string) : undefined;
    if (patch) {
      const modifiee: { variants?: unknown; descRef?: unknown } = remplacerLesChamps(effective as Champs, patch);
      delete modifiee.variants;
      if (typeof patch.desc === 'string') delete modifiee.descRef;
      if (aDesVariantes(entree)) origineParEntreeEffective.set(modifiee, remplacerLesChamps(origine as Champs, patch));
      return modifiee;
    }
    if (effective !== entree) origineParEntreeEffective.set(effective as object, origine as object);
    return effective;
  }
  const projetes = Object.fromEntries(
    Object.entries(documents).map(([fichier, racine]) => {
      const modifications = modificationsDu.get(fichier);
      return [
        fichier,
        Array.isArray(racine) ? racine.map((e) => projeter(e, modifications)) : projeter(copie(racine), undefined),
      ];
    }),
  );
  const niveaux = niveauxOuverts(projetes, lire);
  const effectifs = niveaux ? { ...projetes, 'careerLevels.json': niveaux } : projetes;
  const cat = enCatalogue(effectifs, composition);
  bibliotheques.set(cat, bibliotheque);
  if (composition.proseVO !== 'enClair' || !dire) return cat;
  const enClair = enCatalogue(proseDite(effectifs, documents, cat, dire), composition);
  bibliotheques.set(enClair, bibliotheque);
  return enClair;
}

/** La langue d'un livre dont la prose n'est qu'en VO (`books.json`). */
const LANGUE_VO = 'VO';

/** Les racines `effectifs`, chaque prose VO dite par `dire` quand elle se LIT : la page garde au complément la prose et l'adresse au livre
 *  qui en donne la langue (`scripts/web/complement/completer.ts`), et sa composition ne demande ni l'une ni l'autre. `documents` : les
 *  entrées hors de toute variante. Un nœud sans adresse au livre garde son identité. MyEdO/game#7977 */
function proseDite(effectifs: Readonly<Record<string, unknown>>, documents: Readonly<Record<string, unknown>>, cat: Catalogue, dire: DireLaVO): Record<string, unknown> {
  const enVO = (n: Champs): boolean => typeof n.desc === 'string' && estObjet(n.descRef) && entreeDe('books', n.descRef.book as string, cat)?.langue === LANGUE_VO;
  /** La prose du nœud `v` ; `racine` : son entrée hors de toute variante, quand il est une entrée de racine ; un autre nœud muet garde son nom. */
  const proseDe = (v: Champs, racine: { readonly base: unknown } | undefined): unknown => {
    if (!enVO(v)) return v.desc;
    const base = racine?.base;
    return dire(v, estObjet(base) && !enVO(base) ? base : undefined, cat) ?? (racine ? undefined : v.label);
  };
  function dite(v: unknown, racine?: { readonly base: unknown }): unknown {
    const liste = Array.isArray(v);
    if (!liste && !estObjet(v)) return v;
    const champs = Object.getOwnPropertyDescriptors(v);
    let change = false;
    for (const [cle, champ] of Object.entries(champs)) {
      const y = champ.get || HORS_DE_LA_LECTURE.has(cle) ? champ.value : dite(champ.value);
      if (y !== champ.value) { champs[cle] = { ...champ, value: y }; change = true; }
    }
    if (!liste && 'desc' in champs && 'descRef' in champs) {
      let lue: { readonly prose: unknown } | undefined;
      champs.desc = { enumerable: true, configurable: true, get: () => (lue ??= { prose: proseDe(v, racine) }).prose };
      change = true;
    }
    return change ? Object.defineProperties(liste ? [] : {}, champs as PropertyDescriptorMap) : v;
  }
  return Object.fromEntries(Object.entries(effectifs).map(([fichier, racine]) => {
    if (!Array.isArray(racine)) return [fichier, dite(racine)];
    const bases = documents[fichier] as readonly unknown[];
    const neuve = racine.map((e, i) => {
      const x = dite(e, { base: bases[i] });
      const origine = x !== e && origineParEntreeEffective.get(e as object);
      if (origine) origineParEntreeEffective.set(x as object, origine);
      return x;
    });
    return [fichier, neuve];
  }));
}

/** Les champs d'une entrée qu'aucun écran ne lit : ses variantes et ses autres mentions. */
const HORS_DE_LA_LECTURE: ReadonlySet<string> = new Set(['variants', 'alsoIn']);
