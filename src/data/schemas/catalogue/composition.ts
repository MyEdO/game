/**
 * LA COMPOSITION D'UN JEU ET SON CONTRÔLE (#5232, #5218, `docs/plans/2026-11-25-composition-d-un-jeu.md` P3 et P4,
 * `docs/plans/2026-11-30-composition-premier-client-roguelite.md` § 4.1) : les règles optionnelles, les modifications
 * d'entrées et le livre qu'un jeu déclare, et le seul chemin qui juge ces modifications et ces ajouts avant de les
 * appliquer (`composerLaComposition`). Une composition incohérente est refusée, la chaîne cassée nommée.
 */
import type { CleDeRacine } from '../_catalogue.generated';
import { DATASET_DE_L_ESPACE } from '../_cles-de-dataset.generated';
import type { ValeurDeRegle } from '../_ids.generated';
import type { RegleOptionnelleId } from '../../../engine/policy';
import type { Coeur } from '../../../engine/modeleDeProgression';
import type { Id, TypeEntite, TYPES } from '../grammaire/ref';
import { remplacerLesChamps, type Rechange } from '../../../engine/variantes';
import { estObjet } from '../../../lib/objet.mjs';
import { fichiersLisantLeCatalogue, validateDataset } from '../validate';
import { versDisque } from '../grammaire/prose';
import { renvoiSousCatalogue } from './references';
import {
  avecLeLivre,
  composer,
  fichierDuDataset,
  type Catalogue,
  type CleDeListe,
  type Composition,
  type DireLaVO,
  type EntreeDuDataset,
  type ProseVO,
} from './catalogue';

/** Une clé de dataset dont les entrées se modifient : une liste à la racine de son document. */
export type CleModifiable = Extract<CleDeRacine, CleDeListe>;

/** Les champs d'une entrée qu'aucune modification ne touche : son identité, sa provenance et ses variantes. */
type ChampsDeLEntree = 'id' | 'type' | 'source' | 'alsoIn' | 'variants';

/** La modification d'une entrée du dataset `K` : des champs de l'entrée, chacun remplacé en entier, ou retiré (`null`). */
export type ModificationDe<K extends CleModifiable> = EntreeDuDataset<K> extends infer E
  ? E extends unknown ? Rechange<Omit<E, ChampsDeLEntree>> : never
  : never;

/** Les modifications d'une composition : par dataset, l'id de l'entrée et sa modification. */
export type Modifications = { readonly [K in CleModifiable]?: Readonly<Record<string, ModificationDe<K>>> };

/** Le livre d'un jeu : par fichier de dataset, les entrées qu'il ajoute à la liste de même fichier de la bibliothèque,
 *  dans la forme de la bibliothèque. */
export type Livre = Readonly<Record<string, readonly unknown[]>>;

/** Le livre d'un jeu qui n'en déclare pas : aucune entrée dans aucun fichier. */
export type LivreVide = { readonly [fichier: string]: readonly never[] };

/** Les ids qu'ajoute le livre `L` à l'espace du type `T` : ceux d'un livre littéral (`as const`), aucun d'un livre vide,
 *  tout id d'un livre large (`Livre`). MyEdO/game#5849 */
export type IdDuLivre<L extends Livre, T extends TypeEntite> = L[(typeof TYPES)[T]['espace']] extends readonly (infer E)[]
  ? (E extends { readonly id: infer I extends string } ? I : unknown extends E ? string : never)
  : never;

/** Un id de type `T` sous le catalogue d'un jeu : la base (`Id`) plus son livre `L`. MyEdO/game#5849 */
export type IdDuJeu<T extends TypeEntite, L extends Livre> = Id<T> | IdDuLivre<L, T>;

declare const JUGEES: unique symbol;

/** Des modifications jugées par `composerLaComposition`, ou tenues pour jugées par `composerSansJuger`, le seul module qui
 *  les marque (`jugee`) : `composer` n'en applique pas d'autres. */
export type ModificationsJugees = Modifications & { readonly [JUGEES]: true };

/** Un livre jugé par `composerLaComposition`, ou tenu pour jugé par `composerSansJuger`, le seul module qui le marque
 *  (`jugee`) : `composer` n'en ajoute pas d'autre. */
export type LivreJuge = Livre & { readonly [JUGEES]: true };

/** La composition qu'un jeu déclare : ses règles, fermées au registre des règles optionnelles, ses modifications,
 *  son livre, son cœur de règles (absent : `'4e'`, `coeurDeLaPartie`), ce qui se lit de la VO (`ProseVO`) et les livres qu'il ne
 *  propose pas (`livreEcarte`). */
export interface CompositionDeclaree {
  readonly regles: { readonly [I in RegleOptionnelleId]?: ValeurDeRegle[I] };
  readonly modifications?: Modifications;
  readonly livre?: Livre;
  readonly coeur?: Coeur;
  readonly proseVO?: ProseVO;
  readonly livresEcartes?: Composition['livresEcartes'];
}

/** Ce que `composerLaComposition` reçoit : les règles d'un catalogue ou d'un jeu, ses modifications, son livre et son
 *  cœur. */
export interface CompositionAJuger {
  readonly regles: Composition['regles'];
  readonly modifications?: Modifications;
  readonly livre?: Livre;
  readonly coeur?: Coeur;
  readonly proseVO?: ProseVO;
  readonly livresEcartes?: Composition['livresEcartes'];
}

/** Ce que le fichier de composition d'un projet (`composition.json`) ajoute à la base et ce qu'il en change : ce sous quoi
 *  tout lecteur juge son paquet. MyEdO/game#5215 ; MyEdO/game#8116 */
export type CompositionDuProjet = Pick<CompositionAJuger, 'livre' | 'modifications'>;

/** Un refus de composition : une modification sans entrée, une modification qui casse son document ou un lecteur
 *  (`chaine` : le document modifié, puis le lecteur qui casse), une entrée du livre qui reprend un id de la bibliothèque,
 *  ou un document du livre hors d'une liste de racine ou qui casse son document ou un lecteur (`chaine` : le document
 *  augmenté, puis le lecteur qui casse). */
export type RefusDeComposition =
  | { readonly kind: 'modification-orpheline'; readonly cle: CleModifiable; readonly id: string }
  | { readonly kind: 'modification-invalide'; readonly fichier: string; readonly message: string; readonly chaine?: readonly [modifie: string, lecteur: string] }
  | { readonly kind: 'id-pris'; readonly fichier: string; readonly id: string }
  | { readonly kind: 'ajout-invalide'; readonly fichier: string; readonly message: string; readonly chaine?: readonly [augmente: string, lecteur: string] };

const enChaine = (chaine: readonly string[] | undefined): string => (chaine ? ` (${chaine.join(' → ')})` : '');

/** Le texte d'un refus de composition. */
export function texteDuRefus(refus: RefusDeComposition): string {
  switch (refus.kind) {
    case 'modification-orpheline': return `modification orpheline : aucune entrée « ${refus.id} » dans ${refus.cle}`;
    case 'modification-invalide': return `modification invalide${enChaine(refus.chaine)} : ${refus.message}`;
    case 'id-pris': return `id pris : « ${refus.id} » est déjà une entrée de ${refus.fichier}`;
    case 'ajout-invalide': return `ajout invalide${enChaine(refus.chaine)} : ${refus.message}`;
  }
}

/** Les fichiers dont la collection est une liste à la racine du document : les seuls auxquels un livre ajoute. */
const FICHIERS_DE_LISTE = new Set(Object.values(DATASET_DE_L_ESPACE).filter((d) => d.chemin.length === 0).map((d) => d.fichier));

/** Le juge des racines de `bibliotheque` sous `cat` : le message d'une racine qui casse, `null` si elle passe. Chaque racine s'y
 *  juge une fois, fût-elle lectrice de plusieurs documents. */
function jugeDesRacines(bibliotheque: Readonly<Record<string, unknown>>, cat: Catalogue): (fichier: string) => string | null {
  const jugees = new Map<string, string | null>();
  return (fichier) => {
    if (!jugees.has(fichier)) jugees.set(fichier, validateDataset(fichier, versDisque(bibliotheque[fichier]), cat));
    return jugees.get(fichier)!;
  };
}

/** Le refus de la racine de `fichier` dans `bibliotheque`, puis des racines des lecteurs de son catalogue présents dans
 *  `bibliotheque` et hors de `jugesDirectement`, sous `cat`, au juge `juger` (`jugeDesRacines`) : le fichier qui casse et son
 *  message ; `null` si tout passe. */
export function refusDuDocumentEtDeSesLecteurs(
  fichier: string, bibliotheque: Readonly<Record<string, unknown>>, cat: Catalogue, jugesDirectement?: ReadonlySet<string>,
  juger = jugeDesRacines(bibliotheque, cat),
): { readonly fichier: string; readonly message: string } | null {
  const refus = juger(fichier);
  if (refus) return { fichier, message: refus };
  for (const lecteur of fichiersLisantLeCatalogue(fichier, (cle) => renvoiSousCatalogue(cle, cat), cat) ?? []) {
    if (!(lecteur in bibliotheque) || jugesDirectement?.has(lecteur)) continue;
    const refusDuLecteur = juger(lecteur);
    if (refusDuLecteur) return { fichier: lecteur, message: refusDuLecteur };
  }
  return null;
}

/** `valeur`, jugée : LE MÊME objet, marqué, dont l'identité tient lieu de clé (`composerLeJeu`). */
function jugee(valeur: Modifications): ModificationsJugees;
function jugee(valeur: Livre): LivreJuge;
function jugee(valeur: Modifications | Livre): ModificationsJugees | LivreJuge {
  // eslint-disable-next-line murs/marques -- #5232 : l'unique cast de la marque, que posent `composerLaComposition` après jugement et `composerSansJuger` (cf. JSDoc).
  return valeur as ModificationsJugees | LivreJuge;
}

/**
 * Le catalogue de `composition` sur `bibliotheque`, sans la juger : celle qu'un projet déclare sur la bibliothèque commitée,
 * que ses suites jugent (`composerLaComposition`), et qu'une page construite n'a pas à rejuger. #7810
 */
export function composerSansJuger(bibliotheque: Readonly<Record<string, unknown>>, { livre, modifications, ...fondement }: CompositionAJuger, dire?: DireLaVO): Catalogue {
  return composer(bibliotheque, { ...fondement, ...(livre ? { livre: jugee(livre) } : {}), ...(modifications ? { modifications: jugee(modifications) } : {}) }, dire);
}

type Entree = Readonly<Record<string, unknown>> & { readonly id: string };

type Resultat = { readonly ok: true; readonly catalogue: Catalogue } | { readonly ok: false; readonly refus: readonly RefusDeComposition[] };

/** Les refus des documents augmentés ou modifiés `fichiers` de `candidate`, et de leurs autres lecteurs, sous `cat`, au genre
 *  `kind`, chaque racine jugée une fois (`jugeDesRacines`). */
function refusDuGenre(
  kind: 'ajout-invalide' | 'modification-invalide', fichiers: ReadonlySet<string>, candidate: Readonly<Record<string, unknown>>, cat: Catalogue,
): RefusDeComposition[] {
  const juger = jugeDesRacines(candidate, cat);
  return [...fichiers].flatMap((fichier) => {
    const casse = refusDuDocumentEtDeSesLecteurs(fichier, candidate, cat, fichiers, juger);
    if (!casse) return [];
    return [{ kind, fichier: casse.fichier, message: casse.message, ...(casse.fichier === fichier ? {} : { chaine: [fichier, casse.fichier] as const }) }];
  });
}

/** Les refus du livre `livre` sur `bibliotheque` : un document hors d'une liste de racine (`ajout-invalide`), puis une
 *  entrée qui reprend un id de la liste de même fichier (`id-pris`). */
function refusDuLivre(bibliotheque: Readonly<Record<string, unknown>>, livre: Livre): RefusDeComposition[] {
  const horsListe = Object.entries(livre)
    .filter(([fichier]) => !FICHIERS_DE_LISTE.has(fichier))
    .map(([fichier]): RefusDeComposition => ({ kind: 'ajout-invalide', fichier, message: `${fichier} n'est pas une liste d'entrées à la racine de son document : un livre n'y ajoute rien` }));
  if (horsListe.length) return horsListe;
  return Object.entries(livre).flatMap(([fichier, ajout]) => {
    const ids = new Set(((bibliotheque[fichier] as readonly Entree[] | undefined) ?? []).map((e) => e.id));
    return ajout.filter((e): e is Entree => estObjet(e) && ids.has(e.id as string)).map((e) => ({ kind: 'id-pris' as const, fichier, id: e.id }));
  });
}

/**
 * Le catalogue de `composition` sur `bibliotheque`, sous son cœur, ou ses refus. Sans livre ni modification : `composer` sous ses
 * règles. Avec un livre : chaque document du livre augmente une liste de racine sans reprendre un id (`ajout-invalide`,
 * `id-pris`), puis chaque document augmenté et ses lecteurs hors du livre se valident sous le catalogue du livre
 * (`ajout-invalide`) : un document du livre se juge une fois, directement.
 * Avec des modifications : chaque modification nomme une entrée de sa collection, livre compris
 * (`modification-orpheline`), puis chaque document modifié et ses lecteurs hors des modifiés se valident sous le
 * catalogue composé (`modification-invalide`) : un document modifié se juge une fois, directement.
 */
export function composerLaComposition(bibliotheque: Readonly<Record<string, unknown>>, composition: CompositionAJuger, dire?: DireLaVO): Resultat {
  const { modifications, livre } = composition;
  const fondement: Composition = { regles: composition.regles, ...(composition.coeur ? { coeur: composition.coeur } : {}), ...(composition.proseVO ? { proseVO: composition.proseVO } : {}), ...(composition.livresEcartes?.length ? { livresEcartes: composition.livresEcartes } : {}) };
  const parCle = Object.entries(modifications ?? {})
    .map(([cle, parId]) => ({ cle: cle as CleModifiable, parId: new Map(Object.entries(parId as Readonly<Record<string, object>>)) }))
    .filter(({ parId }) => parId.size > 0);

  const refusDuLivreSeul = livre ? refusDuLivre(bibliotheque, livre) : [];
  if (refusDuLivreSeul.length) return { ok: false, refus: refusDuLivreSeul };
  const avecLivre = livre ? { livre: jugee(livre) } : {};
  const augmentee = avecLeLivre(bibliotheque, livre);
  if (livre) {
    const catalogueDuLivre = composer(bibliotheque, { ...fondement, ...avecLivre }, dire);
    const invalides = refusDuGenre('ajout-invalide', new Set(Object.keys(livre)), augmentee, catalogueDuLivre);
    if (invalides.length) return { ok: false, refus: invalides };
    if (!parCle.length) return { ok: true, catalogue: catalogueDuLivre };
  }
  if (!modifications || !parCle.length) return { ok: true, catalogue: composer(bibliotheque, fondement, dire) };

  const racineDe = (cle: CleModifiable): readonly Entree[] => (augmentee[fichierDuDataset(cle)] as readonly Entree[] | undefined) ?? [];
  const orphelines: RefusDeComposition[] = parCle.flatMap(({ cle, parId }) => {
    const ids = new Set(racineDe(cle).map((e) => e.id));
    return [...parId.keys()].filter((id) => !ids.has(id)).map((id) => ({ kind: 'modification-orpheline' as const, cle, id }));
  });
  if (orphelines.length) return { ok: false, refus: orphelines };

  const catalogue = composer(bibliotheque, { ...fondement, ...avecLivre, modifications: jugee(modifications) }, dire);
  const modifiee = {
    ...augmentee,
    ...Object.fromEntries(parCle.map(({ cle, parId }) => [
      fichierDuDataset(cle),
      racineDe(cle).map((e) => { const patch = parId.get(e.id); return patch ? remplacerLesChamps(e, patch) : e; }),
    ])),
  };
  const invalides = refusDuGenre('modification-invalide', new Set(parCle.map(({ cle }) => fichierDuDataset(cle))), modifiee, catalogue);
  return invalides.length ? { ok: false, refus: invalides } : { ok: true, catalogue };
}
