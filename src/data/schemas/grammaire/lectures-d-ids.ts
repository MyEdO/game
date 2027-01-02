/** Les LECTURES d'ids d'une référence : la fenêtre du catalogue jugé, les sous-listes, les refus. */
import { ESPACES_DU_FICHIER } from '../_cles-de-dataset.generated';
import {
  cleDesLibelles,
  cleDesSpecs,
  cleFiltree,
  lireCleDEspace,
  marqueurPorte,
  pasDeLaSuite,
  vocabulaireDuFichier,
  type SousListeMarquee,
} from './cle-d-espace';
import { REGISTRE_DU_VOCABULAIRE_D_ART } from '../_vocabulaires-d-art.generated';
import { norm } from '../../../lib/normalize';
import { declarationDeFeuilleDId as declarationLue } from './interne/feuilles';
import type { Catalogue } from '../catalogue/catalogue';
import { entreeOuverte, groupesDeSpecsDe, marqueurDeLaForme, specPoseeEnJeu } from '../catalogue/marqueurs';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import { espaceDe, porteeDeLaFeuille, type PorteeLocale, type TypeEntite, TYPES } from './ref';

/** La portée où l'objet qui l'ouvre (`ouvrirPortees`) juge la valeur `id` de la feuille `noeud` : celle de `ref(portee)`,
 *  ou celle d'une feuille `idDe(type, sousListe, { portee })` pour un id ABSENT de son espace (un id présent, la
 *  feuille le juge) ; sans `id`, la portée que la feuille déclare. `undefined` hors de ces feuilles. */
export function porteeDuJugementLocal(noeud: unknown, id?: string): PorteeLocale | undefined {
  const locale = porteeDeLaFeuille(noeud);
  if (locale !== undefined) return locale;
  const declaration = declarationLue(noeud);
  if (declaration?.portee === undefined) return undefined;
  return id === undefined || !lecteurCourant(espaceDe(declaration.type), siteDuJugementLocal(declaration.type)).has(id) ? declaration.portee : undefined;
}

const siteDuJugementLocal = (type: TypeEntite): string => `idDe('${type}', …, { portee })`;

/** Le refus de l'id `id` de la référence locale `noeud`, absent de la collection de sa portée : sous une portée déclarée
 *  VIDE (`ouvrirPortees(…, 'vide')`), la feuille `idDe(type, sousListe, { portee })` vaut son catalogue seul et refuse
 *  comme lui (`refusDe`) ; sinon `refMorteLocale`. */
export function refusDeLaRefLocale(noeud: unknown, portee: PorteeLocale, id: string, vide: boolean): string {
  const declaration = vide && porteeDeLaFeuille(noeud) === undefined ? declarationLue(noeud) : undefined;
  return (declaration && refusDe(lectureCourante(), declaration.type, declaration.sousListe, siteDuJugementLocal(declaration.type), id)) ?? refMorteLocale(portee, id);
}

/** Lecture des ids d'un espace par sa clé : `undefined`, aucun espace. #5070 */
export type LectureDIds = (cle: string) => ReadonlySet<string> | undefined;

/** Ids d'un espace DÉSIGNÉ, lus par `lire` : une clé absente LÈVE — un désignateur qui vise un espace que la phase 2
 *  ne mesure pas refuserait tout en silence. */
function idsDesignes(lire: LectureDIds, cle: string, site: string): ReadonlySet<string> {
  const ids = lire(cle);
  if (!ids) throw new Error(`${site} : « ${cle} » n'est aucun espace des ids lus (l'INDEX DES IDS, \`npm run gen\`, ou le catalogue jugé).`);
  return ids;
}

/** La FENÊTRE d'un jugement : la lecture des ids, et le catalogue `cat` que lit `catalogueLu` ; sans `cat`, la fenêtre
 *  de FORME (`aLaFormeDe`), où aucun raffinement de catalogue ne juge. */
interface Fenetre {
  readonly ids: LectureDIds;
  readonly cat?: Catalogue;
}

/** Les ids de tout espace, sous la fenêtre de forme : chacun admis. */
const TOUS_LES_IDS: ReadonlySet<string> = new (class extends Set<string> {
  override has(): boolean {
    return true;
  }
})();

/** La fenêtre de FORME : chaque id admis, aucun catalogue. */
export const FENETRE_DE_FORME: Fenetre = { ids: () => TOUS_LES_IDS };

/** La fenêtre posée, le temps d'un `sousLaFenetre` ; `undefined` hors de lui. */
let fenetre: Fenetre | undefined;

/** La fenêtre posée ; hors d'elle, une lecture d'ids ou de catalogue LÈVE : un jugement se fait sous un catalogue
 *  (`parserSousCatalogue`, `jugerSousCatalogue`, `schemas/catalogue/references.ts`). */
function fenetreCourante(): Fenetre {
  if (!fenetre) throw new Error('Lecture d’ids hors de la fenêtre d’un catalogue : jugez sous `parserSousCatalogue` ou `jugerSousCatalogue` (`schemas/catalogue/references.ts`).');
  return fenetre;
}

/** La lecture des ids que lit un jugement : celle de la fenêtre. */
export const lectureCourante = (): LectureDIds => fenetreCourante().ids;

/** Ids d'un espace DÉSIGNÉ, à la lecture courante. */
export const lecteurCourant = (cle: string, site: string): ReadonlySet<string> => idsDesignes(lectureCourante(), cle, site);

/** `juger()` sous la fenêtre `{ ids, cat }`, rendue à la précédente en sortie, levée comprise : la porte d'un parse sous
 *  un catalogue (`schemas/catalogue/references.ts`). */
export function sousLeCatalogue<T>(ids: LectureDIds, cat: Catalogue, juger: () => T): T {
  return sousLaFenetre({ ids, cat }, juger);
}

/** `juger()` sous la fenêtre `f`, rendue à la précédente en sortie, levée comprise. */
export function sousLaFenetre<T>(f: Fenetre, juger: () => T): T {
  const precedente = fenetre;
  fenetre = f;
  try {
    return juger();
  } finally {
    fenetre = precedente;
  }
}

/** Le catalogue que juge un raffinement : celui de la fenêtre ; la fenêtre de forme n'en porte aucun. */
export const catalogueDeLaFenetre = (): Catalogue => {
  const { cat } = fenetreCourante();
  if (!cat) throw new Error('La fenêtre de forme ne porte aucun catalogue.');
  return cat;
};

/** Un raffinement de catalogue juge-t-il ? Pas sous la fenêtre de forme. */
export const jugeLeCatalogue = (): boolean => fenetreCourante().cat !== undefined;

/** Les champs DISCRIMINANTS et les MARQUEURS que le plan généré (`ESPACES_DU_FICHIER`) déclare à l'espace `espace`
 *  (paramètres `espace.discriminant` et `espace.marqueurs` de son def). */
function filtresDuPlan(espace: string): { readonly discriminants: readonly string[]; readonly marqueurs: readonly string[] } {
  const lue = lireCleDEspace(espace);
  const pas = JSON.stringify(pasDeLaSuite(lue.niche ?? ''));
  const site = (ESPACES_DU_FICHIER[lue.fichier] ?? []).find((e) => JSON.stringify(e.pas) === pas);
  return site?.forme === 'liste' ? { discriminants: site.discriminant ?? [], marqueurs: site.marqueurs ?? [] } : { discriminants: [], marqueurs: [] };
}

/**
 * Clé d'espace de la sous-liste `valeur` d'un type, parmi ses filtres candidats : la sous-liste MARQUÉE (`<espace>?<valeur>`)
 * quand le plan déclare le marqueur `valeur`, et la sous-liste DISCRIMINÉE (`<espace>?<champ>=<valeur>`) de chacun de ses
 * champs discriminants. Le candidat dont la sous-liste, lue par `lire`, porte un id ; aucun, le premier (sous-liste vide).
 * Une valeur que plusieurs filtres portent (`weaponGroups.json` : `combat`, `kind` ; un marqueur homonyme d'une valeur
 * discriminée) lève : une sous-liste se désigne par une valeur qu'UN SEUL filtre porte.
 */
function cleDeSousListe(lire: LectureDIds, type: TypeEntite, valeur: string, site: string): string {
  const espace = espaceDe(type);
  const { discriminants, marqueurs } = filtresDuPlan(espace);
  const cles = [...(marqueurs.includes(valeur) ? [cleFiltree(espace, { champ: valeur })] : []), ...discriminants.map((champ) => cleFiltree(espace, { champ, vaut: valeur }))];
  if (!cles.length) throw new Error(`${site} : ${espace} n'a aucun champ discriminant ni marqueur « ${valeur} » (paramètres \`espace.discriminant\` et \`espace.marqueurs\` de son def).`);
  const portees = cles.filter((cle) => (lire(cle)?.size ?? 0) > 0);
  if (portees.length > 1) throw new Error(`${site} : ${espace} porte la valeur « ${valeur} » sous ${portees.length} filtres (${portees.join(', ')}).`);
  return portees[0] ?? cles[0];
}

/**
 * SOUS-LISTE qu'une feuille `idDe` retient de l'espace de son type : une chaîne, la sous-liste
 * MARQUÉE par ce marqueur (`idDe('crewTestType', 'heuresParTest')`) ou DISCRIMINÉE de cette valeur
 * (`idDe('material', 'prop')`) ; une `SousListeMarquee`, l'espace PRIVÉ des
 * sous-listes MARQUÉES qu'elle nomme — `idDe('trapping', INSTANCIABLE_PAR_ID)`.
 */
export type SousListe = string | SousListeMarquee;

/** Clé de la sous-liste marquée `marqueur` de l'espace d'un type (paramètre `espace.marqueurs` du def). */
export const cleDuMarqueur = (type: TypeEntite, marqueur: string): string => cleFiltree(espaceDe(type), { champ: marqueur });

/** Refus d'une référence à l'entrée `id` qui porte le marqueur `marqueur`, ou `null` sans marqueur. */
const refusDeMarqueur = (type: TypeEntite, id: string, marqueur: string | undefined): string | null =>
  marqueur === undefined
    ? null
    : `« ${id} » porte le marqueur « ${marqueur} » : cette référence l'exclut du catalogue des ${TYPES[type].catalogue} (${espaceDe(type)}).`;

/** Le refus d'un id PRÉSENT dans l'espace de son type par une sous-liste marquée, lu par `lire` — `null` s'il est ADMIS. */
function refusDuMarqueur(lire: LectureDIds, type: TypeEntite, sousListe: SousListeMarquee, site: string, id: string): string | null {
  return refusDeMarqueur(type, id, sousListe.horsMarqueurs.find((m) => idsDesignes(lire, cleDuMarqueur(type, m), site).has(id)));
}

/** Le refus d'un id par une sous-liste NOMMÉE par une chaîne, marquée ou discriminée (`cleDeSousListe`), lu par `lire` —
 *  `null` s'il est ADMIS. */
const refusDeLaSousListeNommee = (lire: LectureDIds, type: TypeEntite, sousListe: string, site: string, id: string): string | null =>
  idsDesignes(lire, cleDeSousListe(lire, type, sousListe, site), site).has(id)
    ? null
    : `« ${id} » est hors de la sous-liste « ${sousListe} » du catalogue des ${TYPES[type].catalogue} (${espaceDe(type)}).`;

/** Le refus d'une sous-liste, jugé sur l'ENTRÉE résolue (objet du catalogue ou de la campagne) — la
 *  `SousListeMarquee` sur ses champs (`marqueurPorte`), la sous-liste nommée sur son id, lue par `lire` —, lu par le sélecteur qui
 *  résout une saisie hors du registre. */
export function refusDeLEntree(lire: LectureDIds, type: TypeEntite, sousListe: SousListe, entree: { readonly id: string }): string | null {
  return typeof sousListe === 'string'
    ? refusDeLaSousListeNommee(lire, type, sousListe, `refusDeLEntree('${type}')`, entree.id)
    : refusDeMarqueur(type, entree.id, marqueurPorte(sousListe, entree));
}

/** Le refus d'un id par une feuille `idDe(type, sousListe?)`, lu par `lire` — `null` s'il est ADMIS —, lu à chaque
 *  validation. */
export function refusDe(lire: LectureDIds, type: TypeEntite, sousListe: SousListe | undefined, site: string, id: string): string | null {
  if (typeof sousListe === 'string') return refusDeLaSousListeNommee(lire, type, sousListe, site, id);
  if (!idsDesignes(lire, espaceDe(type), site).has(id)) return refMorte(type, id);
  return sousListe === undefined ? null : refusDuMarqueur(lire, type, sousListe, site, id);
}

/**
 * L'ENTRÉE résolue appartient-elle à la sous-liste marquée ? Le runtime juge l'entrée elle-même (objet
 * du catalogue OU de la campagne, `noyau/monde/resolveursDuNarratif.ts`) par `marqueurPorte`, le prédicat
 * qui bâtit les clés `<espace>?!<marqueur>,…` que `refusDuMarqueur` lit au schéma.
 */
export function dansLaSousListe(sousListe: SousListeMarquee, entree: object): boolean {
  return marqueurPorte(sousListe, entree) === undefined;
}

/** Les ids ADMIS par `idDe(type, sousListe)`, dans l'ordre de la donnée, lus par `lire` — les options d'un sélecteur
 *  et les producteurs qui énumèrent la sous-liste. */
function idsDeLaSousListe(lire: LectureDIds, type: TypeEntite, sousListe: SousListe): readonly string[] {
  const site = `idsDeLaSousListe('${type}')`;
  if (typeof sousListe === 'string') return [...idsDesignes(lire, cleDeSousListe(lire, type, sousListe, site), site)];
  return [...idsDesignes(lire, espaceDe(type), site)].filter((id) => refusDuMarqueur(lire, type, sousListe, site, id) === null);
}

/** Ids admis de `type`, lus par `lire` — l'ensemble que juge `idDe(type)`. */
const idsDe = (lire: LectureDIds, type: TypeEntite): ReadonlySet<string> => idsDesignes(lire, espaceDe(type), `idsDe('${type}')`);

/** Ids admis de `type` à la lecture courante. */
export const idsCourants = (type: TypeEntite): ReadonlySet<string> => idsDe(lectureCourante(), type);

const AUCUN_ID: ReadonlySet<string> = new Set();

/** Catalogue de spécialisations d'UNE entrée, lu par `lire` (vide = l'entrée n'en déclare aucune, ou `id` n'est aucune
 *  entrée de `type`) : l'espace de ses `specs` (`<espace>#[<id>].specs`), l'univers de sa `specsSource` compris
 *  (`lectureDeLEspace`). */
function catalogueSpecs(lire: LectureDIds, type: TypeEntite, id: string): readonly string[] {
  return lire(espaceDe(type))?.has(id) ? [...(lire(cleDesSpecs(espaceDe(type), id)) ?? AUCUN_ID)] : [];
}

/** La spécialisation `spec` DÉSIGNE-t-elle une entrée du catalogue de l'entrée `id` de `type`
 *  (`catalogueSpecs`) ? Appartenance seule — la résolution d'un id en libellé, le parse inverse d'un
 *  libellé, une garde « la spéc imprimée est au catalogue » ; l'ADMISSION se juge par `refusDeSpec`,
 *  qui la lit. */
const specAuCatalogue = (lire: LectureDIds, type: TypeEntite, id: string, spec: string): boolean => catalogueSpecs(lire, type, id).includes(spec);

/**
 * L'entrée porte-t-elle des Spécialisations ? La DONNÉE le dit, par un catalogue NON VIDE — `specs[]`
 * inline ou univers d'une `specsSource` —, ou par le marqueur `specsOpen` d'une entrée OUVERTE de `cat`
 * (`entreeOuverte`), dont la spécialisation peut être un texte libre sans catalogue (l'Aspect d'un
 * Trait, `LDB 85 l.81-83`). Sinon, ni `spec` ni `choix` n'ont de sens : la réf est un `ref(type)` nu.
 * Pour les Compétences, ce catalogue est celui des Compétences Groupées (`LDB 09 l.36`) ; pour les
 * autres types, c'est une déclaration du catalogue app-owned, sans équivalent au livre.
 */
const estSpecialisable = (lire: LectureDIds, cat: Catalogue, type: TypeEntite, id: string): boolean =>
  catalogueSpecs(lire, type, id).length > 0 || entreeOuverte(type, id, cat);

/** Les lectures d'ids et de spécialisations sous la lecture `lire` et le catalogue `cat`. */
export interface LecturesDesIds {
  readonly idsDeLEspace: LectureDIds;
  readonly idsDe: (type: TypeEntite) => ReadonlySet<string>;
  readonly idsDeLaSousListe: (type: TypeEntite, sousListe: SousListe) => readonly string[];
  readonly refusDeLEntree: (type: TypeEntite, sousListe: SousListe, entree: { readonly id: string }) => string | null;
  readonly catalogueSpecs: (type: TypeEntite, id: string) => readonly string[];
  readonly specAuCatalogue: (type: TypeEntite, id: string, spec: string) => boolean;
  readonly estSpecialisable: (type: TypeEntite, id: string) => boolean;
  readonly refusDeSpec: (type: TypeEntite, id: string, spec: string) => RefusDeSpec | null;
}

/** Les lectures liées, mémoïsées par la lecture puis par le catalogue. */
const lecturesParLecture = memoParIdentite((lire: LectureDIds) =>
  memoParIdentite((cat: Catalogue): LecturesDesIds => ({
    idsDeLEspace: lire,
    idsDe: (type) => idsDe(lire, type),
    idsDeLaSousListe: (type, sousListe) => idsDeLaSousListe(lire, type, sousListe),
    refusDeLEntree: (type, sousListe, entree) => refusDeLEntree(lire, type, sousListe, entree),
    catalogueSpecs: (type, id) => catalogueSpecs(lire, type, id),
    specAuCatalogue: (type, id, spec) => specAuCatalogue(lire, type, id, spec),
    estSpecialisable: (type, id) => estSpecialisable(lire, cat, type, id),
    refusDeSpec: (type, id, spec) => refusDeSpec(lire, cat, type, id, spec),
  })));

/** Les lectures d'ids et de spécialisations sous la lecture `lire` et le catalogue `cat` (#5070), les entrées lues sur
 *  `cat` (`schemas/catalogue/marqueurs.ts`) : la porte de `schemas/catalogue/ids.ts`. */
export const lecturesDesIds = (lire: LectureDIds, cat: Catalogue): LecturesDesIds => lecturesParLecture(lire)(cat);

/** Refus d'un id qu'aucune entrée du catalogue de `type` ne porte : l'espace, et le registre d'un
 *  vocabulaire d'art (`REGISTRE_DU_VOCABULAIRE_D_ART`). */
export function refMorte(type: TypeEntite, id: string): string {
  const espace = espaceDe(type);
  const art = vocabulaireDuFichier(espace);
  const registre = art === undefined ? undefined : REGISTRE_DU_VOCABULAIRE_D_ART[art];
  return `« ${id} » est absent du catalogue des ${TYPES[type].catalogue} (${registre === undefined ? espace : `${espace}, registre ${registre}`}).`;
}

/** Refus d'un id qu'aucune entrée de la collection d'une portée locale ne porte. */
export const refMorteLocale = (portee: PorteeLocale, id: string): string =>
  `« ${id} » est absent du catalogue des ${portee.catalogue} (collection « ${portee.collection} » du document).`;

/** Les espaces que les feuilles `idDe` et les `lire.catalogue(…).porteLeMarqueur` construits désignent : une clé d'espace
 *  (`SousListeMarquee` comprise), ou `<espace>\0<valeur>` pour une sous-liste nommée, marquée ou discriminée — la cible que
 *  `espaces-contrat.test.ts` exige à l'INDEX DES IDS. */
export const DESIGNATIONS = new Set<string>();

/** Chaque désignation construite, en clé d'espace (la valeur nommée résolue par `cleDeSousListe`). @internal */
export function espacesDesignes(lire: LectureDIds): string[] {
  return [...DESIGNATIONS].map((d) => {
    const [espace, valeur] = d.split('\u0000');
    if (valeur === undefined) return espace;
    const type = (Object.keys(TYPES) as TypeEntite[]).find((t) => espaceDe(t) === espace)!;
    return cleDeSousListe(lire, type, valeur, `idDe('${type}', '${valeur}')`);
  });
}

/**
 * Le littéral que le livre imprime à la place d'une spécialisation — Compétence : `LDB 09 l.40` ;
 * Talent : `LDB 10 l.17`. Ce n'est pas une
 * spécialisation, c'est un EMPLACEMENT non désigné — la grammaire l'écrit `choix`. Refusé AU SCHÉMA
 * (et non par un seul contrat de dataset) : le verrou couvre du même geste `src/data` et `src/scenes`,
 * y compris les entrées OUVERTES (`entreeOuverte`) que le catalogue ne filtre pas.
 */
const SENTINELLE_DE_SPEC = /^au[\s-]+choix$/i;

/** Pourquoi une spécialisation est refusée (`refusDeSpec`). */
export type RefusDeSpec = 'nonSpecialisable' | 'sentinelle' | 'marqueur' | 'groupe' | 'horsCatalogue' | 'libelle';

/**
 * La spécialisation `spec` de l'entrée `id` de `type`, lue par `lire` sous `cat`, est-elle ADMISE, et sinon pourquoi — prédicat
 * UNIQUE de la validité d'une spécialisation, lu par le nœud à spécialisation ci-dessous, par `specDe`,
 * par la couverture d'un emplacement (`slotCovers`, `engine/careerSlots.ts`) et par la référence de
 * Talent (`talentRefSchema`, `grammaire/reference.ts`). `LDB 09 l.40`, `LDB 08 l.140`.
 * `nonSpecialisable` (ni catalogue ni entrée ouverte),
 * `sentinelle` (un emplacement non désigné), `marqueur` (la forme d'un champ que l'entrée déclare par
 * un marqueur, `marqueurDeLaForme`), `groupe` (l'id ou le libellé d'un groupe où choisir, `groupesDeSpecsDe`), `horsCatalogue` (entrée FERMÉE, spec absente de son catalogue),
 * `libelle` (entrée OUVERTE, spec égale — aux marques, à la casse et aux blancs de bord près, `norm`, `src/lib/normalize.ts` —
 * au LIBELLÉ d'une spécialisation de son catalogue, qui se désigne par son id), ou `null` (admise).
 */
function refusDeSpec(lire: LectureDIds, cat: Catalogue, type: TypeEntite, id: string, spec: string): RefusDeSpec | null {
  if (SENTINELLE_DE_SPEC.test(spec)) return 'sentinelle';
  if (!estSpecialisable(lire, cat, type, id)) return 'nonSpecialisable';
  if (marqueurDeLaForme(type, id, spec, cat)) return 'marqueur';
  if (specAuCatalogue(lire, type, id, spec)) return null;
  const saisie = norm(spec);
  if (groupesDeSpecsDe(type, id, cat).some((g) => g.id === spec || norm(g.label) === saisie)) return 'groupe';
  if (!entreeOuverte(type, id, cat)) return 'horsCatalogue';
  if (catalogueSpecs(lire, type, id).length === 0) return null;
  return [...(lire(cleDesLibelles(cleDesSpecs(espaceDe(type), id))) ?? AUCUN_ID)].some((l) => norm(l) === saisie) ? 'libelle' : null;
}

/** Message UNIQUE d'un refus de `refusDeSpec` sous `cat` : le nœud à spécialisation, `specDe` et `talentRefSchema`
 *  le lisent. `admetChoix` : le porteur admet l'emplacement `choix`, que le refus `sentinelle` désigne alors. */
export function messageDeRefusDeSpec(type: TypeEntite, id: string, spec: string, refus: RefusDeSpec, admetChoix: boolean, cat: Catalogue): string {
  const catalogue = TYPES[type].catalogue;
  const espace = espaceDe(type);
  switch (refus) {
    case 'nonSpecialisable':
      if (specPoseeEnJeu(type, id, cat)) return `La spécialisation de « ${id} » (catalogue des ${catalogue}, ${espace}) désigne un lieu de la carte du monde : elle se pose en jeu, à la naissance de l'objet, jamais dans la donnée.`;
      return `« ${id} » ne déclare aucune spécialisation au catalogue des ${catalogue} (${espace}) — « spec » et « choix » ne s'y appliquent pas.`;
    case 'sentinelle':
      return `« ${spec} » n'est pas une spécialisation mais un EMPLACEMENT non désigné de « ${id} » (catalogue des ${catalogue}, ${espace}) — ${admetChoix ? "s'écrit « choix »" : 'ce champ DÉSIGNE une spécialisation'}.`;
    case 'marqueur': {
      const forme = marqueurDeLaForme(type, id, spec, cat);
      return `« ${spec} » est ${forme?.nature} de « ${id} » (catalogue des ${catalogue}, ${espace}) — il s'écrit en « ${forme?.champ} », jamais en spécialisation.`;
    }
    case 'groupe':
      return `« ${spec} » est un GROUPE de spécialisations de « ${id} » (catalogue des ${catalogue}, ${espace}) — ${admetChoix ? "il s'écrit « choix: { groupe } »" : 'ce champ DÉSIGNE une spécialisation'}.`;
    case 'horsCatalogue':
      return `« ${spec} » est absente des spécialisations de « ${id} » au catalogue des ${catalogue} (${espace}).`;
    case 'libelle':
      return `« ${spec} » est le LIBELLÉ d'une spécialisation de « ${id} » (catalogue des ${catalogue}, ${espace}) — une spécialisation se désigne par son id.`;
  }
}
