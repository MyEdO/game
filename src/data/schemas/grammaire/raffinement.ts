/** Les contrôles de schéma qui lisent les catalogues : ce qu'ils lisent, et leurs dépendances déclarées. */
import { z } from 'zod';
import type { Catalogue } from '../catalogue/catalogue';
import {
  admiseSansSpecialisation,
  entreeOuverte,
  type FormeDeMarqueur,
  groupesDeSpecsDe,
  marqueurDeLaForme,
  type MarqueurDe,
  porteLeMarqueur,
} from '../catalogue/marqueurs';
import {
  catalogueDeLaFenetre,
  cleDuMarqueur,
  DESIGNATIONS,
  idsCourants,
  jugeLeCatalogue,
  lectureCourante,
  lecturesDesIds,
  type LecturesDesIds,
  messageDeRefusDeSpec,
  refusDe,
  refusDeLEntree,
  type RefusDeSpec,
  type SousListe,
} from './lectures-d-ids';
import { espaceDe, specDe, type TypeEntite } from './ref';

type LecturesDeCatalogue<T extends TypeEntite> = {
  readonly ids: () => ReadonlySet<string>;
  readonly refus: (id: string, sousListe?: SousListe) => string | null;
  readonly refusDeLEntree: (sousListe: SousListe, entree: { readonly id: string }) => string | null;
  readonly porteLeMarqueur: (marqueur: MarqueurDe<T>) => (id: string) => boolean;
};

type LecturesDeSpecialisations = {
  readonly refus: (id: string, spec: string) => RefusDeSpec | null;
  readonly message: (id: string, spec: string, refus: RefusDeSpec, admetChoix: boolean) => string;
  readonly estSpecialisable: (id: string) => boolean;
  /** L'entrée exige-t-elle une spécialisation, désignée ou au choix ? LDB 09 l.36-40, l.250 */
  readonly exigeUneSpecialisation: (id: string) => boolean;
  readonly specAuCatalogue: (id: string, spec: string) => boolean;
  /** Les ids des groupes de spécialisations de l'entrée (`groupesDeSpecsDe`). LDB 08 l.140 */
  readonly groupes: (id: string) => readonly string[];
  readonly marqueurDeLaForme: (id: string, spec: string) => FormeDeMarqueur | undefined;
  readonly specDe: (id: string) => z.ZodType<string>;
};

type LecturesDeLaSpecialisation = {
  readonly refus: (spec: string) => RefusDeSpec | null;
  readonly message: (spec: string, refus: RefusDeSpec, admetChoix: boolean) => string;
  readonly entreeOuverte: () => boolean;
};

export type LecturesDuRaffinement = {
  readonly catalogue: <T extends TypeEntite>(type: T, site?: string) => LecturesDeCatalogue<T>;
  /** Déclare les espaces de `lus` (un type d'entité, ou un document du `Catalogue` qu'aucun type ne désigne), et rend
   *  l'accès PARESSEUX au catalogue jugé (`catalogueDeLaFenetre`). */
  readonly catalogueLu: (...lus: readonly (TypeEntite | DocumentDuCatalogue)[]) => () => Catalogue;
  readonly specialisations: (type: TypeEntite) => LecturesDeSpecialisations;
  readonly specialisation: (type: TypeEntite, id: string) => LecturesDeLaSpecialisation;
};

/** Un document du `Catalogue` par sa clé de fichier, inscrite telle quelle au registre (`lireCleDEspace`). */
type DocumentDuCatalogue = Extract<keyof Catalogue, `${string}.json`>;

/** Aucun `TypeEntite` ne finit par `.json`. */
const estDocumentDuCatalogue = (lu: TypeEntite | DocumentDuCatalogue): lu is DocumentDuCatalogue => lu.endsWith('.json');

type SpecialisationsLues = { readonly espace: string; readonly id?: string };
type DependancesDuRaffinement = {
  readonly espaces: readonly string[];
  readonly specialisations: readonly SpecialisationsLues[];
};

const DEPENDANCES_PAR_RAFFINEMENT = new WeakMap<object, DependancesDuRaffinement>();

/** Les lectures d'ids et de spécialisations à la lecture courante, sous le catalogue de la fenêtre. */
const lecturesCourantes = (): LecturesDesIds => lecturesDesIds(lectureCourante(), catalogueDeLaFenetre());

/** Un contrôle de schéma et les lectures des catalogues qu'il construit. */
export function raffinementDeCatalogue<V = unknown>(
  construire: (lire: LecturesDuRaffinement) => (valeur: V, ctx: z.RefinementCtx) => void,
): z.core.$ZodCheck<V> {
  const espaces = new Set<string>();
  const specialisations: SpecialisationsLues[] = [];
  const juger = construire({
    catalogue: (type, site = `raffinementDeCatalogue('${type}')`) => {
      espaces.add(espaceDe(type));
      return {
        ids: () => idsCourants(type),
        refus: (id, sousListe) => refusDe(lectureCourante(), type, sousListe, site, id),
        refusDeLEntree: (sousListe, entree) => refusDeLEntree(lectureCourante(), type, sousListe, entree),
        porteLeMarqueur: (marqueur) => {
          DESIGNATIONS.add(cleDuMarqueur(type, marqueur));
          return (id) => porteLeMarqueur(type, marqueur, id, catalogueDeLaFenetre());
        },
      };
    },
    catalogueLu: (...lus) => {
      for (const lu of lus) espaces.add(estDocumentDuCatalogue(lu) ? lu : espaceDe(lu));
      return catalogueDeLaFenetre;
    },
    specialisations: (type) => {
      const espace = espaceDe(type);
      espaces.add(espace);
      specialisations.push({ espace });
      return {
        refus: (id, spec) => lecturesCourantes().refusDeSpec(type, id, spec),
        message: (id, spec, refus, admetChoix) => messageDeRefusDeSpec(type, id, spec, refus, admetChoix, catalogueDeLaFenetre()),
        estSpecialisable: (id) => lecturesCourantes().estSpecialisable(type, id),
        exigeUneSpecialisation: (id) => lecturesCourantes().estSpecialisable(type, id) && !admiseSansSpecialisation(type, id, catalogueDeLaFenetre()),
        specAuCatalogue: (id, spec) => lecturesCourantes().specAuCatalogue(type, id, spec),
        groupes: (id) => groupesDeSpecsDe(type, id, catalogueDeLaFenetre()).map((g) => g.id),
        marqueurDeLaForme: (id, spec) => marqueurDeLaForme(type, id, spec, catalogueDeLaFenetre()),
        specDe: (id) => specDe(type, id),
      };
    },
    specialisation: (type, id) => {
      const espace = espaceDe(type);
      espaces.add(espace);
      specialisations.push({ espace, id });
      return {
        refus: (spec) => lecturesCourantes().refusDeSpec(type, id, spec),
        message: (spec, refus, admetChoix) => messageDeRefusDeSpec(type, id, spec, refus, admetChoix, catalogueDeLaFenetre()),
        entreeOuverte: () => entreeOuverte(type, id, catalogueDeLaFenetre()),
      };
    },
  });
  const controle = z.superRefine<V>((valeur, ctx) => (jugeLeCatalogue() ? juger(valeur, ctx) : undefined));
  DEPENDANCES_PAR_RAFFINEMENT.set(controle, { espaces: [...espaces], specialisations });
  return controle;
}

/** Pose un raffinement de catalogue sur un nœud en conservant le type de ce dernier. */
export function affinerAvecCatalogues<S extends z.ZodType>(
  schema: S,
  construire: (lire: LecturesDuRaffinement) => (valeur: z.output<S>, ctx: z.RefinementCtx) => void,
): S {
  return schema.check(raffinementDeCatalogue(construire));
}

/** Les catalogues directs et les univers de spécialisations lus par ce contrôle. */
export function dependancesDuRaffinement(controle: unknown): DependancesDuRaffinement | undefined {
  return typeof controle === 'object' && controle !== null ? DEPENDANCES_PAR_RAFFINEMENT.get(controle) : undefined;
}
