/**
 * CLÉ D'ESPACE (#1463) — la graphie UNIQUE d'un espace de noms : `fichier` pour la collection de
 * racine, `fichier#…` pour une collection nichée (`skills.json#[art].specs`, `sizes.json#cranCRB`),
 * suffixée d'un FILTRE : `?champ=valeur` (les éléments dont le champ DISCRIMINANT vaut la valeur,
 * `materials.json?domain=prop`), `?champ` (les éléments qui PORTENT le champ MARQUEUR,
 * `props.json?volume`), `?champ|champ` (ceux qui portent l'UN de ces marqueurs,
 * `gods.json?miracles|prieresAuChoix`) ou `?!champ,…` (la `SousListeMarquee` : ceux qui ne portent aucun de ces marqueurs,
 * `marqueurPorte`) ; un marqueur niché s'écrit en chemin (`rune.dr`), et `&` joint des filtres que l'élément passe
 * TOUS (`qualities.json?rune.dr&rune.majeure`). Les filtres sont les paramètres `espace` de la marque de la collection
 * (`grammaire/collection-cle.ts`) ; la table `IDS_PAR_ESPACE` (`_ids.generated.ts`) est keyée ici.
 *
 * Une suite nichée à pas `[]` désigne des ids CITÉS (`idsCites`) : ceux que portent les références à ce chemin
 * (`regles.json#[remedes-du-commerce].groupesDeSymptomes[].symptomes`).
 *
 * Deux formes de plus : `vocabulaire:<nom>`, l'espace d'un VOCABULAIRE du moteur
 * (`grammaire/vocabulaires.ts`), qui n'est aucun document ; et le suffixe `!libellés`, l'espace des
 * LIBELLÉS des éléments d'un espace (`!libellés=champ,…` : lus aux champs nommés, le premier non vide).
 *
 * FEUILLE : aucun import exécutable (le type de la marque s'efface à la compilation) —
 * `grammaire/ref.ts` l'atteint sans passer par les defs, que le registre généré importe.
 */
import type { EspaceDeNoms, MarqueDeCollection } from './collection-cle';
import { estObjet } from '../../../lib/objet.mjs';

/** Les champs discriminants d'un espace de noms (`EspaceDeNoms.discriminant`), en liste — vide sans eux. */
export const champsDiscriminants = (espace: EspaceDeNoms): readonly string[] =>
  espace.discriminant === undefined ? [] : typeof espace.discriminant === 'string' ? [espace.discriminant] : espace.discriminant;

/** SOUS-LISTE MARQUÉE : les éléments d'un espace qui ne portent aucun de ses marqueurs (paramètre
 *  `espace.marqueurs` du def ; `grammaire/sousListes.ts`), retenus par `marqueurPorte`. */
export type SousListeMarquee = { readonly horsMarqueurs: readonly string[] };

/** UN filtre : `vaut` posé = discriminant ; sinon marqueur ; `horsMarqueurs` = une `SousListeMarquee` ;
 *  `unDesMarqueurs` = l'union des espaces de ces marqueurs. */
type FiltreSimple =
  | { readonly champ: string; readonly vaut?: string; readonly horsMarqueurs?: undefined; readonly unDesMarqueurs?: undefined; readonly tous?: undefined }
  | (SousListeMarquee & { readonly champ?: undefined; readonly vaut?: undefined; readonly unDesMarqueurs?: undefined; readonly tous?: undefined })
  | { readonly unDesMarqueurs: readonly string[]; readonly champ?: undefined; readonly vaut?: undefined; readonly horsMarqueurs?: undefined; readonly tous?: undefined };

/** Filtre d'une clé d'espace : un filtre, ou la conjonction `tous`. */
export type FiltreDEspace = FiltreSimple | { readonly tous: readonly FiltreSimple[]; readonly champ?: undefined; readonly vaut?: undefined; readonly horsMarqueurs?: undefined; readonly unDesMarqueurs?: undefined };

/** Les filtres que passe un élément retenu par `filtre`. */
export const filtresSimples = (filtre: FiltreDEspace): readonly FiltreSimple[] => filtre.tous ?? [filtre];

/** Une clé d'espace lue : son fichier, sa suite nichée (après `#`), son filtre (après `?`), et
 *  `libelles` pour une clé de LIBELLÉS — les champs nommés, vide pour ceux que l'espace déclare. */
export interface CleLue {
  readonly fichier: string;
  readonly niche?: string;
  readonly filtre?: FiltreDEspace;
  readonly libelles?: readonly string[];
}

/** Caractères qu'un pas `[clé]`, une valeur de discriminant ou un marqueur ne portent jamais. */
export const HORS_DE_LA_GRAPHIE = /[?=#!|&]/;

/** Suffixe d'une clé de LIBELLÉS. */
const SUFFIXE_DES_LIBELLES = '!libellés';

/** Clé de l'espace des LIBELLÉS des éléments de l'espace `cle` : lus aux `champs` (le premier non vide),
 *  ou, sans `champs`, là où l'espace les déclare (`lectureDeLEspace`). */
export function cleDesLibelles(cle: string, champs?: readonly string[]): string {
  return champs?.length ? `${cle}${SUFFIXE_DES_LIBELLES}=${champs.join(',')}` : `${cle}${SUFFIXE_DES_LIBELLES}`;
}

/** Préfixe de la clé d'un VOCABULAIRE du moteur. */
const PREFIXE_DE_VOCABULAIRE = 'vocabulaire:';

/** Clé de l'espace du vocabulaire `nom` (`grammaire/vocabulaires.ts`). */
export const cleDuVocabulaire = (nom: string): string => `${PREFIXE_DE_VOCABULAIRE}${nom}`;

/** Le nom du vocabulaire dont `fichier` est la clé, `undefined` si c'est un document. */
export const vocabulaireDuFichier = (fichier: string): string | undefined =>
  fichier.startsWith(PREFIXE_DE_VOCABULAIRE) ? fichier.slice(PREFIXE_DE_VOCABULAIRE.length) : undefined;

/** Un PAS de suite nichée : un `champ`, l'élément `[clé]` d'une liste marquée, ou le `rang` (`[]`)
 *  d'un élément d'une liste non marquée. */
export type PasDeSuite = { readonly champ: string } | { readonly cle: string } | { readonly rang: true };

/** SEUL écrivain d'une suite nichée : `suite` prolongée de `pas` — premier pas sans point, `.champ`
 *  ensuite, `[clé]` et `[]` collés (`[art].specs`, `cranCRB`, `lots[].items`). */
export function suiteAvecPas(suite: string, pas: PasDeSuite): string {
  if ('champ' in pas) return suite === '' ? pas.champ : `${suite}.${pas.champ}`;
  return 'cle' in pas ? `${suite}[${pas.cle}]` : `${suite}[]`;
}

/** Un pas de suite RÉSOLU contre son schéma, lisible sans lui : un `champ`, ou l'élément d'une liste
 *  dont le champ `par` (le nom de la clé de la marque) vaut `cle`. */
export type PasResolu = { readonly champ: string } | { readonly cle: string; readonly par: string };

/** La valeur au bout de `chemin` dans `racine` ; `undefined` dès qu'un pas ne mène nulle part. */
export function suivreLeChemin(racine: unknown, chemin: readonly PasResolu[]): unknown {
  let v = racine;
  for (const pas of chemin) {
    if ('champ' in pas) v = estObjet(v) ? v[pas.champ] : undefined;
    else v = Array.isArray(v) ? v.find((el: unknown) => el !== null && typeof el === 'object' && (el as Record<string, unknown>)[pas.par] === pas.cle) : undefined;
  }
  return v;
}

/** Lecture d'une suite nichée en pas — l'inverse de `suiteAvecPas`, `[]` y redevient `rang`. */
export function pasDeLaSuite(suite: string): PasDeSuite[] {
  const pas: PasDeSuite[] = [];
  for (let i = 0; i < suite.length; ) {
    if (suite[i] === '[') {
      const fin = suite.indexOf(']', i);
      if (fin < 0) throw new Error(`suite nichée « ${suite} » : « [ » sans « ] ».`);
      const cle = suite.slice(i + 1, fin);
      pas.push(cle === '' ? { rang: true } : { cle });
      i = fin + 1;
      continue;
    }
    const debut = suite[i] === '.' ? i + 1 : i;
    const fin = [suite.indexOf('.', debut), suite.indexOf('[', debut)].filter((j) => j >= 0).reduce((a, b) => Math.min(a, b), suite.length);
    pas.push({ champ: suite.slice(debut, fin) });
    i = fin;
  }
  return pas;
}

/** Les pas de la suite nichée d'un univers de spécialisations, chaque `[clé]` lu au champ `id` ; LÈVE sur un pas `[]`. */
export function pasParId(suite: string): PasResolu[] {
  return pasDeLaSuite(suite).map((pas) => {
    if ('rang' in pas) throw new Error(`suite nichée « ${suite} » : pas « [] », qui ne désigne pas UN point.`);
    return 'cle' in pas ? { cle: pas.cle, par: 'id' } : pas;
  });
}

/** La suite `suite` désigne-t-elle des ids CITÉS (`idsCites`) : porte-t-elle un pas `[]` ? */
export const suiteCitante = (suite: string): boolean => pasDeLaSuite(suite).some((pas) => 'rang' in pas);

/** Les ids que CITENT les références de `racine` au chemin de `suite`, sans doublon, dans l'ordre de la donnée : `[]` y passe par
 *  chaque élément d'une liste, `[clé]` par celui dont l'`id` vaut la clé ; une référence s'y écrit en id ou en `{ id }`. */
export function idsCites(racine: unknown, suite: string): string[] {
  const elements = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
  const atteints = pasDeLaSuite(suite).reduce<unknown[]>((points, pas) => points.flatMap((v) => ('rang' in pas ? elements(v) : [suivreLeChemin(v, ['cle' in pas ? { cle: pas.cle, par: 'id' } : pas])])), [racine]);
  return [...new Set(atteints.flatMap((v) => (Array.isArray(v) ? v as unknown[] : [v])).map((v) => (estObjet(v) ? v.id : v)).filter((id): id is string => typeof id === 'string'))];
}

/** `prefixe` est-elle la suite d'un point sur le chemin de `suite` (`''`, `suite` elle-même, ou suivie
 *  d'un pas `.champ` ou `[…]`) ? */
export function estPrefixeDeSuite(prefixe: string, suite: string): boolean {
  return prefixe === '' || prefixe === suite || (suite.startsWith(prefixe) && (suite[prefixe.length] === '.' || suite[prefixe.length] === '['));
}

/** Clé d'une collection NICHÉE sous `base` (un fichier, ou déjà une clé nichée) : `suite` est le pas
 *  qui y mène, `[clé]` d'un élément ou `champ` (`skills.json#[art].specs`, `sizes.json#cranCRB`) ;
 *  une suite vide désigne `base` elle-même. */
export function cleNichee(base: string, suite: string): string {
  if (suite === '') return base;
  if (!base.includes('#')) return `${base}#${suite}`;
  return suite.startsWith('[') ? `${base}${suite}` : `${base}.${suite}`;
}

/** Clé de l'espace des `specs` de l'élément `id` de l'espace `espace`. */
export function cleDesSpecs(espace: string, id: string): string {
  return cleNichee(espace, suiteAvecPas(suiteAvecPas('', { cle: id }), { champ: 'specs' }));
}

/** Suite de la liste `entries` de l'élément `id` (`[id].entries`). */
export const suiteDesEntrees = (id: string): string => suiteAvecPas(suiteAvecPas('', { cle: id }), { champ: 'entries' });

/** La clé NON FILTRÉE d'une clé lue : `fichier`, ou `fichier#…`. */
export function baseDe(lue: CleLue): string {
  return lue.niche === undefined ? lue.fichier : `${lue.fichier}#${lue.niche}`;
}

/** Préfixe du filtre d'une SOUS-LISTE MARQUÉE. */
const PREFIXE_DE_SOUS_LISTE = '!';

/** Séparateur des marqueurs d'une union. */
const SEPARATEUR_D_UNION = '|';

/** Joint les filtres d'une conjonction. */
const JOINT_DES_FILTRES = '&';

const graphieDuFiltre = (filtre: FiltreSimple): string => {
  if (filtre.horsMarqueurs) return `${PREFIXE_DE_SOUS_LISTE}${filtre.horsMarqueurs.join(',')}`;
  if (filtre.unDesMarqueurs) return filtre.unDesMarqueurs.join(SEPARATEUR_D_UNION);
  return filtre.vaut === undefined ? filtre.champ : `${filtre.champ}=${filtre.vaut}`;
};

/** Clé d'espace filtrée d'un espace `base` ; d'une `SousListeMarquee` de `grammaire/sousListes.ts`, la clé
 *  de la sous-liste. */
export function cleFiltree(base: string, filtre: FiltreDEspace): string {
  return `${base}?${filtresSimples(filtre).map(graphieDuFiltre).join(JOINT_DES_FILTRES)}`;
}

/** La clé d'une lecture : l'inverse de `lireCleDEspace`. */
export function cleDeLaLecture(lue: CleLue): string {
  const cle = lue.filtre ? cleFiltree(baseDe(lue), lue.filtre) : baseDe(lue);
  return lue.libelles ? cleDesLibelles(cle, lue.libelles) : cle;
}

/** Les marqueurs d'un filtre de sous-liste (après `?!`) ou d'union, séparés par `separateur` : chacun non vide, sans `=`. */
function lireLesMarqueurs(cle: string, liste: string, separateur: string): readonly string[] {
  const marqueurs = liste.split(separateur);
  if (marqueurs.some((m) => m === '' || m.includes('=')))
    throw new Error(`clé d'espace « ${cle} » : une sous-liste ou une union ne nomme que des marqueurs, chacun non vide.`);
  return marqueurs;
}

/** Lecture d'un filtre d'une clé d'espace. */
function lireLeFiltre(cle: string, suite: string): FiltreSimple {
  if (suite.startsWith(PREFIXE_DE_SOUS_LISTE)) return { horsMarqueurs: lireLesMarqueurs(cle, suite.slice(PREFIXE_DE_SOUS_LISTE.length), ',') };
  if (suite.includes(SEPARATEUR_D_UNION)) return { unDesMarqueurs: lireLesMarqueurs(cle, suite, SEPARATEUR_D_UNION) };
  const e = suite.indexOf('=');
  return e < 0 ? { champ: suite } : { champ: suite.slice(0, e), vaut: suite.slice(e + 1) };
}

/** Lecture d'une clé d'espace. */
export function lireCleDEspace(cle: string): CleLue {
  const l = cle.indexOf(SUFFIXE_DES_LIBELLES);
  if (l >= 0) {
    const suite = cle.slice(l + SUFFIXE_DES_LIBELLES.length);
    if (suite !== '' && !suite.startsWith('=')) throw new Error(`clé d'espace « ${cle} » : « ${SUFFIXE_DES_LIBELLES} » suivi de « ${suite} ».`);
    return { ...lireCleDEspace(cle.slice(0, l)), libelles: suite === '' ? [] : suite.slice(1).split(',') };
  }
  const q = cle.indexOf('?');
  const base = q < 0 ? cle : cle.slice(0, q);
  const d = base.indexOf('#');
  const fichier = d < 0 ? base : base.slice(0, d);
  const niche = d < 0 ? undefined : base.slice(d + 1);
  if (q < 0) return niche === undefined ? { fichier } : { fichier, niche };
  const [premier, ...suivants] = cle.slice(q + 1).split(JOINT_DES_FILTRES).map((suite) => lireLeFiltre(cle, suite));
  const filtre: FiltreDEspace = suivants.length ? { tous: [premier, ...suivants] } : premier;
  return niche === undefined ? { fichier, filtre } : { fichier, niche, filtre };
}

/**
 * Un élément PORTE-t-il le champ marqueur `champ` ? Présent, autre que `false` (la case à cocher
 * générique du Codex, `editFields.ts`, écrit `false` au décochage), et autre qu'une liste vide
 * (`gods.json › blessings: []`). `champ` : un champ de l'élément, ou un chemin (`rune.dr`). SEUL prédicat du marqueur.
 */
export function porteLeChampMarqueur(e: Readonly<Record<string, unknown>>, champ: string): boolean {
  const v = champ.includes('.') ? suivreLeChemin(e, pasParId(champ)) : e[champ];
  return v !== undefined && v !== null && v !== false && v !== '' && !(Array.isArray(v) && v.length === 0);
}

/** Le premier marqueur de la sous-liste que porte l'élément `e`, `undefined` s'il est dans la sous-liste.
 *  SEUL prédicat de la `SousListeMarquee`. */
export const marqueurPorte = (sousListe: SousListeMarquee, e: object): string | undefined =>
  sousListe.horsMarqueurs.find((m) => porteLeChampMarqueur(e as Readonly<Record<string, unknown>>, m));

/** La valeur du champ DISCRIMINANT `champ` de l'élément `e` : une chaîne, ou l'`id` d'une référence
 *  `{ id }` (`trappings.json › subType`) ; `undefined` sinon. SEUL lecteur, pour le générateur des clés
 *  (`scripts/gen-espaces.mts`) comme pour le filtre (`retenuParFiltre`). */
export function valeurDuDiscriminant(e: Readonly<Record<string, unknown>>, champ: string): string | undefined {
  const v = e[champ];
  if (typeof v === 'string') return v;
  return estObjet(v) && typeof v.id === 'string' ? v.id : undefined;
}

/** L'élément `e` est-il retenu par le filtre ? SEUL prédicat de filtre, lu par `idsDeCollection`. */
export function retenuParFiltre(filtre: FiltreDEspace, e: Readonly<Record<string, unknown>>): boolean {
  return filtresSimples(filtre).every((f) => {
    if (f.horsMarqueurs) return marqueurPorte(f, e) === undefined;
    if (f.unDesMarqueurs) return f.unDesMarqueurs.some((m) => porteLeChampMarqueur(e, m));
    return f.vaut === undefined ? porteLeChampMarqueur(e, f.champ) : valeurDuDiscriminant(e, f.champ) === f.vaut;
  });
}

/**
 * SEUL lecteur des ids d'une collection à clé, par sa MARQUE (`grammaire/collection-cle.ts`), dans
 * l'ordre de la donnée : la clé de chaque élément d'une liste (un élément sans clé lisible n'en porte
 * pas), les noms de propriété d'un record. `filtre` : les éléments d'une liste qu'il retient
 * (`retenuParFiltre`) ; sur un record, il LÈVE.
 */
export function idsDeCollection(marque: MarqueDeCollection, valeur: unknown, filtre?: FiltreDEspace): string[] {
  if (marque.forme === 'liste')
    return Array.isArray(valeur)
      ? valeur.flatMap((el) => {
          const cle = marque.de(el);
          return cle !== undefined && (!filtre || (estObjet(el) && retenuParFiltre(filtre, el))) ? [cle] : [];
        })
      : [];
  if (filtre) throw new Error(`filtre « ${cleFiltree('', filtre)} » sur un record : un filtre d'espace ne se lit que sur une liste.`);
  const carte = carteDuRecord(marque, valeur);
  return estObjet(carte) ? Object.keys(carte) : [];
}

/** Le LIBELLÉ d'un élément : le premier de ses `champs` qui porte une chaîne non vide. SEUL lecteur, pour
 *  un espace de libellés (`libellesDeCollection`) comme pour un id (`SPEC_SOURCES`, `src/data/index.ts`). */
export function libelleDeLElement(el: Readonly<Record<string, unknown>>, champs: readonly string[]): string | undefined {
  return champs.map((c) => el[c]).find((v): v is string => typeof v === 'string' && v !== '');
}

/**
 * SEUL lecteur des LIBELLÉS d'une collection-LISTE marquée : pour chaque élément que `filtre` retient,
 * le premier de ses `champs` qui porte une chaîne non vide, sans doublon, dans l'ordre de la donnée. Une
 * collection-record ne porte aucun libellé : `undefined`.
 */
export function libellesDeCollection(marque: MarqueDeCollection, valeur: unknown, champs: readonly string[], filtre?: FiltreDEspace): string[] | undefined {
  if (marque.forme !== 'liste') return undefined;
  const libelles = new Set<string>();
  for (const el of Array.isArray(valeur) ? valeur : []) {
    if (!estObjet(el) || marque.de(el) === undefined || (filtre && !retenuParFiltre(filtre, el))) continue;
    const libelle = libelleDeLElement(el, champs);
    if (libelle !== undefined) libelles.add(libelle);
  }
  return [...libelles];
}

/** La CARTE d'un record marqué dans sa valeur : la valeur elle-même, ou son champ `sous`. Lue par
 *  `idsDeCollection` et le scan des strates (`scripts/docs/lib/structures-scan.mts`). */
export function carteDuRecord(marque: Extract<MarqueDeCollection, { forme: 'record' }>, valeur: unknown): unknown {
  return marque.sous === undefined ? valeur : estObjet(valeur) ? valeur[marque.sous] : undefined;
}
