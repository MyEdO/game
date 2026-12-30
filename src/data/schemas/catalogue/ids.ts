/**
 * LECTURES d'ids et de spécialisations sous un CATALOGUE passé (#5070, `docs/plans/2026-11-25-composition-d-un-jeu.md`
 * § 5.1, point 2) : les lectures de `lecturesDesIds` (`grammaire/ref.ts`) sous la lecture des ids de `cat`
 * (`lecteurDe`, `references.ts`), au `cat` reçu en dernier paramètre ; dans un raffinement, ce `cat` est celui de
 * `lire.catalogueLu(…)`. #5256
 */
import { carriereOfferte } from './carrieresAleatoires';
import { collectionDuCatalogue, entreeDe, fichierDuDataset, type Catalogue } from './catalogue';
import type { SpecEntry } from './libelles';
import { groupeDeSpecs, groupeDuChoix } from './marqueurs';
import { groupeLuSous, supportRunique } from './objets';
import { lecteurDe } from './references';
import { lecturesDesIds, type RefusDeSpec, type SousListe } from '../grammaire/lectures-d-ids';
import { type Id, memeSpecialisation, type RefASpecialisation, refCouvre, type TypeEntite } from '../grammaire/ref';
import type { SkillRef } from './refFormatLivre';
import { lireCleDEspace } from '../grammaire/cle-d-espace';
import { competenceDeLaSource, sourceAuCatalogue, SOURCES_DE_SPECS, type SourceDeCatalogue } from '../grammaire/sourcesDeSpecs';
import type { SpecsSource } from '../grammaire/valeurs/sources';
import { castingKindSchema } from '../grammaire/valeurs/incantation';
import { libelleDeValeur } from '../grammaire/meta';

/** Les lectures liées à `cat`. */
const sous = (cat: Catalogue) => lecturesDesIds(lecteurDe(cat), cat);

/** Les ids de l'espace `cle` de `cat`, `undefined` si aucun espace ne porte cette clé. */
export const idsDeLEspaceSous = (cle: string, cat: Catalogue): ReadonlySet<string> | undefined => sous(cat).idsDeLEspace(cle);

/** Ids admis de `type` sous `cat` — l'ensemble que juge `idDe(type)`. */
export const idsDe = (type: TypeEntite, cat: Catalogue): ReadonlySet<string> => sous(cat).idsDe(type);

/** Les ids ADMIS par `idDe(type, sousListe)` sous `cat`, dans l'ordre de la donnée. */
export const idsDeLaSousListe = (type: TypeEntite, sousListe: SousListe, cat: Catalogue): readonly string[] => sous(cat).idsDeLaSousListe(type, sousListe);

/** Le refus de la sous-liste `sousListe` de `type`, jugé sur l'ENTRÉE résolue sous `cat`, `null` si elle l'admet. */
export const refusDeLEntree = (type: TypeEntite, sousListe: SousListe, entree: { readonly id: string }, cat: Catalogue): string | null =>
  sous(cat).refusDeLEntree(type, sousListe, entree);

/** Le catalogue de spécialisations de l'entrée `id` de `type` sous `cat`. */
export const catalogueSpecs = (type: TypeEntite, id: string, cat: Catalogue): readonly string[] => sous(cat).catalogueSpecs(type, id);

/** La spécialisation `spec` désigne-t-elle une entrée du catalogue de l'entrée `id` de `type` sous `cat` ? */
export const specAuCatalogue = (type: TypeEntite, id: string, spec: string, cat: Catalogue): boolean => sous(cat).specAuCatalogue(type, id, spec);

/** L'entrée `id` de `type` porte-t-elle des Spécialisations sous `cat` ? */
export const estSpecialisable = (type: TypeEntite, id: string, cat: Catalogue): boolean => sous(cat).estSpecialisable(type, id);

/** Le refus de la spécialisation `spec` de l'entrée `id` de `type` sous `cat`, `null` si elle est admise. */
export const refusDeSpec = (type: TypeEntite, id: string, spec: string, cat: Catalogue): RefusDeSpec | null => sous(cat).refusDeSpec(type, id, spec);

/** Les listes de Sorts que nomme un Trait de lanceur hors des Domaines d'Arcane : la Magie mineure, les Sorts d'Arcane communs, et
 *  chaque dieu du Chaos qui offre des Sorts ; aucune pour un Trait qui n'est pas de lanceur. LDB 85 l.207 ; LDB 47 l.5-11, l.307 ; VDM 96 l.75 ; Lustria 19 l.37 */
export const listesHorsDesDomaines = (idDuTrait: string, cat: Catalogue): { id: string; label: string }[] =>
  !entreeDe('traits', idDuTrait, cat)?.capabilities?.spellcaster ? [] : [
    ...[castingKindSchema.enum.mineure, castingKindSchema.enum.arcane].map((id) => ({ id, label: libelleDeValeur(castingKindSchema, id) })),
    ...collectionDuCatalogue('gods', cat).filter((dieu) => dieu.chaosSpells?.length).map(({ id, label }) => ({ id, label })),
  ];

/** La source `src` puise-t-elle ses spécialisations parmi les Groupes d'armes ? */
const sourceDeGroupes = (src: SpecsSource | undefined): boolean =>
  !!src && sourceAuCatalogue(src) && lireCleDEspace(SOURCES_DE_SPECS[src].univers).fichier === fichierDuDataset('weaponGroups');

/** Les entrées `specs[]` que lit une Compétence ou un Talent : les siennes, ou celles de la Compétence dont sa `specsSource`
 *  tire la liste ; aucune sous une autre source. LDB 10 l.739 */
export function entreesDeSpecs<E extends { readonly id: string }>(def: { readonly specsSource?: SpecsSource; readonly specs?: readonly E[] }, cat: Catalogue): readonly (E | SpecEntry)[] {
  if (!def.specsSource) return def.specs ?? [];
  const competence = competenceDeLaSource(def.specsSource);
  return competence === undefined ? [] : entreeDe('skills', competence, cat)?.specs ?? [];
}

/** Le POOL de spécialisations d'une Compétence ou d'un Talent sous `cat` : celui de sa `specsSource` (`LDB 09 l.40`),
 *  sans le Groupe qui se lit sous un autre (`groupeLuSous`), les Carrières offertes (`carriereOfferte`), les Groupes du Tableau de créature aléatoire, aucun pour une source de lieux, dont le sujet se pose en
 *  jeu, sinon ses entrées `specs[]` sans `pool: false`. CRB 020 l.169 ; ADE II 21 l.118-133 ; #6163 */
export function poolDeSpecs(def: { readonly specsSource?: SpecsSource; readonly specs?: readonly { readonly id: string; readonly pool?: boolean }[] }, cat: Catalogue): string[] {
  if (!def.specsSource || competenceDeLaSource(def.specsSource)) return entreesDeSpecs<{ readonly id: string; readonly pool?: boolean }>(def, cat).filter((e) => e.pool !== false).map((e) => e.id);
  if (!sourceAuCatalogue(def.specsSource)) return [];
  const source: SourceDeCatalogue = SOURCES_DE_SPECS[def.specsSource];
  const sauf = source.sauf === undefined ? undefined : idsDeLEspaceSous(source.sauf, cat);
  const pool = [...(idsDeLEspaceSous(source.pool ?? source.univers, cat) ?? [])].filter((id) => !sauf?.has(id));
  if (def.specsSource === 'careers') return collectionDuCatalogue('careers', cat).flatMap((c) => (carriereOfferte(c, cat) ? [c.id] : []));
  if (def.specsSource === 'creaturesVisees') return entreeDe('effectTables', 'creature-aleatoire', cat)?.entries.flatMap((e) => e.id ?? []) ?? [];
  return sourceDeGroupes(def.specsSource) ? pool.filter((id) => groupeLuSous(id, cat) === id) : pool;
}

/** Les runes de la source `source` qui se gravent sur la forme `genre`. DPG 33 l.27-29 */
export const runesDuGenre = (source: 'runes' | 'runesMajeures', genre: Id<'artefact'>, cat: Catalogue): string[] =>
  poolDeSpecs({ specsSource: source }, cat).filter((id) => entreeDe('qualities', id, cat)?.artefacts?.some((a) => a === genre));

/** Une référence d'avancement, et les formes de rune où elle se borne. DPG 21 l.147-173 */
export type RefBornee = RefASpecialisation & { readonly formes?: readonly Id<'artefact'>[] };

/** Les spécialisations que nomme l'emplacement `ref` lu sous `cat` : sa liste, ou les membres de son groupe ; `undefined`
 *  s'il n'en nomme aucune. LDB 08 l.140 ; LDB 09 l.502 */
export function specsNommees(dataset: 'skills' | 'talents', ref: RefASpecialisation, cat: Catalogue): string[] | undefined {
  const groupe = groupeDuChoix(ref);
  if (groupe !== undefined) return [...groupeDeSpecs(dataset, ref.id, groupe, cat).membres];
  return Array.isArray(ref.choix) ? specsLuesSous(entreeDe(dataset, ref.id, cat), ref.choix, cat) : undefined;
}

/** Les spécialisations où se borne le choix de l'emplacement `ref` lu sous `cat` : celles qu'il nomme (`specsNommees`), les
 *  runes de ses `formes`, `undefined` s'il ouvre tout le pool. DPG 21 l.147-173 */
export function specsBornees(dataset: 'skills' | 'talents', ref: RefBornee, cat: Catalogue): string[] | undefined {
  const source = entreeDe(dataset, ref.id, cat)?.specsSource;
  if (ref.formes && (source === 'runes' || source === 'runesMajeures')) return ref.formes.flatMap((f) => runesDuGenre(source, f, cat));
  return specsNommees(dataset, ref, cat);
}

/** Les runes, maîtresses ou non selon `classe`, dont chacun des objets `ids` peut naître gravé : celles des formes dont il
 *  est un support, ou que le livre lui donne (`runique.dotes`), sans celles qui demandent une cible. DPG 34 l.9, l.53, l.119 */
export function runesDeDotation(classe: 'rune' | 'runeMaitresse', ids: readonly string[], cat: Catalogue): string[] {
  const formes = collectionDuCatalogue('artefacts', cat).filter(({ id, runique }) => runique
    && ids.every((objet) => supportRunique(id, { type: 'trapping', id: objet }, cat) === 'support' || runique.dotes?.some((d) => d === objet)));
  return formes.flatMap(({ id }) => runesDuGenre(classe === 'rune' ? 'runes' : 'runesMajeures', id, cat)).filter((id) => !entreeDe('qualities', id, cat)?.specsSource);
}

/** Les spécialisations `specs` de l'entrée `def` désignées sous `cat`, sans doublon : pour une source de Groupes
 *  d'armes, chacune sous le Groupe où elle se lit (`groupeLuSous`), les autres telles quelles. Q8 (#6163, 2026-12-07) ;
 *  CRB 020 l.169 */
export function specsLuesSous<S extends string | undefined>(def: { readonly specsSource?: SpecsSource } | undefined, specs: readonly S[], cat: Catalogue): S[] {
  if (!sourceDeGroupes(def?.specsSource)) return [...specs];
  return [...new Set(specs.map((s) => (s === undefined ? s : groupeLuSous(s, cat)) as S))];
}

/** La référence `ref` d'une Compétence ou d'un Talent désignée sous `cat` : sa spécialisation fixe ou ses
 *  spécialisations au choix lues par `specsLuesSous`. Q8 (#6163, 2026-12-07) */
export function refLueSous<R extends RefASpecialisation>(dataset: 'skills' | 'talents', ref: R, cat: Catalogue): R {
  const def = entreeDe(dataset, ref.id, cat);
  if (Array.isArray(ref.choix)) return { ...ref, choix: specsLuesSous(def, ref.choix, cat) };
  const [spec] = specsLuesSous(def, [ref.spec], cat);
  return spec === ref.spec ? ref : { ...ref, spec };
}

/** Les Compétences imprimées `list` d'un profil, ou offertes par une espèce, sous `cat`, chacune lue par `refLueSous` : une
 *  spécialisation relue sous une autre fusionne avec l'instance qu'elle rejoint, à la valeur imprimée la plus haute. Q8 (#6163, 2026-12-07) */
export function competencesLuesSous<R extends RefASpecialisation & Partial<Pick<SkillRef, 'value'>>>(list: readonly R[], cat: Catalogue): R[] {
  const lues = list.map((ref) => {
    const lue = refLueSous('skills', ref, cat);
    return { ref: lue, relue: lue.spec !== ref.spec };
  });
  const absorbee = ({ ref: d, relue }: (typeof lues)[number], i: number) => lues.some((x, j) => j !== i && (x.relue || relue)
    && x.ref.choix == null && d.choix == null && x.ref.id === d.id && memeSpecialisation(x.ref.spec, d.spec)
    && ((x.ref.value ?? 0) > (d.value ?? 0) || (x.ref.value === d.value && j < i)));
  return lues.filter((l, i) => !absorbee(l, i)).map((l) => l.ref);
}

/** LDB 09 l.40 */
export function specCatalogOf(def: { specsSource?: SpecsSource; specs?: readonly { readonly id: string }[] }, cat: Catalogue): string[] {
  return def.specsSource && !competenceDeLaSource(def.specsSource) ? poolDeSpecs(def, cat) : entreesDeSpecs(def, cat).map((e) => e.id);
}

/** La Spécialisation `spec` de la Compétence `skill` est-elle isolée de ses sœurs (`specsSchema`) ? DPG 21 l.31-33 */
export const specIsolee = (skill: string, spec: string | undefined, cat: Catalogue): boolean =>
  spec !== undefined && entreeDe('skills', skill, cat)?.specs?.some((e) => e.id === spec && e.isolee === true) === true;

/** La Compétence `instance` d'une fiche répond-elle à la référence `ref` ? `refCouvre`, sauf une Spécialisation isolée que
 *  `ref` ne nomme pas. LDB 09 l.44 ; DPG 21 l.31-33 */
export const competenceCouverte = (
  ref: { readonly id: string; readonly spec?: string | undefined }, instance: { readonly id: string; readonly spec?: string | undefined }, cat: Catalogue,
): boolean => refCouvre(ref, instance) && (ref.spec != null || !specIsolee(instance.id, instance.spec, cat));
