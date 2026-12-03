/**
 * LA COMPOSITION D'UN JEU ET SON CONTRÔLE (#5232, `docs/plans/2026-11-25-composition-d-un-jeu.md` P3 et P4,
 * `docs/plans/2026-11-30-composition-premier-client-roguelite.md` § 4.1) : les règles optionnelles et les modifications
 * d'entrées qu'un jeu déclare, et le seul chemin qui juge ces modifications avant de les appliquer
 * (`composerLaComposition`). Une composition incohérente est refusée, la chaîne cassée nommée.
 */
import type { CleDeRacine } from '../_catalogue.generated';
import type { ValeurDeRegle } from '../_ids.generated';
import type { RegleOptionnelleId } from '../../../engine/policy';
import { remplacerLesChamps } from '../../../engine/variantes';
import { fichiersLisantLeCatalogue, validateDataset } from '../validate';
import { versDisque } from '../grammaire/prose';
import { renvoiSousCatalogue } from './references';
import { composer, fichierDuDataset, type Catalogue, type CleDeListe, type Composition, type EntreeDuDataset } from './catalogue';

/** Une clé de dataset dont les entrées se modifient : une liste à la racine de son document. */
export type CleModifiable = Extract<CleDeRacine, CleDeListe>;

/** Les champs d'une entrée qu'aucune modification ne touche : son identité, sa provenance et ses variantes. */
type ChampsDeLEntree = 'id' | 'type' | 'source' | 'alsoIn' | 'variants';

/** La modification d'une entrée du dataset `K` : des champs de l'entrée, chacun remplacé en entier. */
export type ModificationDe<K extends CleModifiable> = EntreeDuDataset<K> extends infer E
  ? E extends unknown ? Partial<Omit<E, ChampsDeLEntree>> : never
  : never;

/** Les modifications d'une composition : par dataset, l'id de l'entrée et sa modification. */
export type Modifications = { readonly [K in CleModifiable]?: Readonly<Record<string, ModificationDe<K>>> };

declare const JUGEES: unique symbol;

/** Des modifications jugées par `composerLaComposition`, le seul module qui les marque : `composer` n'en applique pas
 *  d'autres. */
export type ModificationsJugees = Modifications & { readonly [JUGEES]: true };

/** La composition qu'un jeu déclare : ses règles, fermées au registre des règles optionnelles, et ses modifications. */
export interface CompositionDeclaree {
  readonly regles: { readonly [I in RegleOptionnelleId]?: ValeurDeRegle[I] };
  readonly modifications?: Modifications;
}

/** Ce que `composerLaComposition` reçoit : les règles d'un catalogue ou d'un jeu, et ses modifications. */
export interface CompositionAJuger {
  readonly regles: Composition['regles'];
  readonly modifications?: Modifications;
}

/** Un refus de composition : une modification sans entrée, ou une modification qui casse son document ou un lecteur
 *  (`chaine` : le document modifié, puis le lecteur qui casse). */
export type RefusDeComposition =
  | { readonly kind: 'modification-orpheline'; readonly cle: CleModifiable; readonly id: string }
  | { readonly kind: 'modification-invalide'; readonly fichier: string; readonly message: string; readonly chaine?: readonly [modifie: string, lecteur: string] };

/** Le texte d'un refus de composition. */
export const texteDuRefus = (refus: RefusDeComposition): string =>
  refus.kind === 'modification-orpheline'
    ? `modification orpheline : aucune entrée « ${refus.id} » dans ${refus.cle}`
    : `modification invalide${refus.chaine ? ` (${refus.chaine.join(' → ')})` : ''} : ${refus.message}`;

/** Le refus de la racine de `fichier` dans `bibliotheque`, puis des racines des lecteurs de son catalogue présents dans
 *  `bibliotheque`, sous `cat` : le fichier qui casse et son message ; `null` si tout passe. */
export function refusDuDocumentEtDeSesLecteurs(
  fichier: string, bibliotheque: Readonly<Record<string, unknown>>, cat: Catalogue,
): { readonly fichier: string; readonly message: string } | null {
  const refus = validateDataset(fichier, versDisque(bibliotheque[fichier]), cat);
  if (refus) return { fichier, message: refus };
  for (const lecteur of fichiersLisantLeCatalogue(fichier, (cle) => renvoiSousCatalogue(cle, cat), cat) ?? []) {
    if (!(lecteur in bibliotheque)) continue;
    const refusDuLecteur = validateDataset(lecteur, versDisque(bibliotheque[lecteur]), cat);
    if (refusDuLecteur) return { fichier: lecteur, message: refusDuLecteur };
  }
  return null;
}

/** `modifications`, jugées : LE MÊME objet, marqué, dont l'identité tient lieu de clé (`composerLeJeu`). */
const jugees = (modifications: Modifications): ModificationsJugees =>
  // eslint-disable-next-line murs/marques -- #5232 : l'unique cast de la marque — la marquer après jugement EST le corps de métier de `composerLaComposition` (cf. JSDoc).
  modifications as ModificationsJugees;

type Entree = Readonly<Record<string, unknown>> & { readonly id: string };

/**
 * Le catalogue de `composition` sur `bibliotheque`, ou ses refus. Sans modification : `composer` sous ses règles. Avec :
 * chaque modification nomme une entrée de sa collection (`modification-orpheline`), puis chaque document modifié et ses
 * lecteurs se valident sous le catalogue composé (`modification-invalide`).
 */
export function composerLaComposition(
  bibliotheque: Readonly<Record<string, unknown>>, composition: CompositionAJuger,
): { readonly ok: true; readonly catalogue: Catalogue } | { readonly ok: false; readonly refus: readonly RefusDeComposition[] } {
  const { regles, modifications } = composition;
  const parCle = Object.entries(modifications ?? {})
    .map(([cle, parId]) => ({ cle: cle as CleModifiable, parId: new Map(Object.entries(parId as Readonly<Record<string, object>>)) }))
    .filter(({ parId }) => parId.size > 0);
  if (!modifications || !parCle.length) return { ok: true, catalogue: composer(bibliotheque, { regles }) };

  const racineDe = (cle: CleModifiable): readonly Entree[] => (bibliotheque[fichierDuDataset(cle)] as readonly Entree[] | undefined) ?? [];
  const orphelines: RefusDeComposition[] = parCle.flatMap(({ cle, parId }) => {
    const ids = new Set(racineDe(cle).map((e) => e.id));
    return [...parId.keys()].filter((id) => !ids.has(id)).map((id) => ({ kind: 'modification-orpheline' as const, cle, id }));
  });
  if (orphelines.length) return { ok: false, refus: orphelines };

  const catalogue = composer(bibliotheque, { regles, modifications: jugees(modifications) });
  const modifiee = {
    ...bibliotheque,
    ...Object.fromEntries(parCle.map(({ cle, parId }) => [
      fichierDuDataset(cle),
      racineDe(cle).map((e) => { const patch = parId.get(e.id); return patch ? remplacerLesChamps(e, patch) : e; }),
    ])),
  };
  const invalides = parCle.flatMap(({ cle }): RefusDeComposition[] => {
    const fichier = fichierDuDataset(cle);
    const casse = refusDuDocumentEtDeSesLecteurs(fichier, modifiee, catalogue);
    if (!casse) return [];
    return [{ kind: 'modification-invalide', fichier: casse.fichier, message: casse.message, ...(casse.fichier === fichier ? {} : { chaine: [fichier, casse.fichier] as const }) }];
  });
  return invalides.length ? { ok: false, refus: invalides } : { ok: true, catalogue };
}
