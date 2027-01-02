/** LES GENS D'UNE VILLE : qui y vit, où il loge, ce qu'il y tient, et la place qu'il occupe à une heure. PUR. MyEdO/game#8162 */
import type { z } from 'zod';
import type { MetierDeMaison } from '../../../data/schemas/grammaire/bati';
import type { Sortie } from '../../../data/schemas/grammaire/journee-type';
import type { emploiSchema, refDeTenueSchema } from '../../../data/schemas/grammaire/mecanique/habitant';
import type { TrainDeVieId } from '../batiment/trainsDeVie';

/** Un point du relevé (m). */
export interface PointDeVille { x: number; z: number }

/** Un logement ou un atelier d'une maison, tel que la ville publiée le sert : ce qu'il couche, ses places assises, ses postes de travail, et le seuil (m, au relevé) par où l'on y entre ; `maison`, l'emprise
 *  dont il est ; `adresse`, celle du guide qu'il sert ; `tenant`, qui le nom de la maison dit y exercer. */
export interface LocalDeVille {
  id: string;
  maison: string;
  adresse?: string;
  tenant?: string;
  quartier: string;
  metier: MetierDeMaison;
  train: TrainDeVieId;
  personnes: number;
  assises: number;
  postes: number;
  acces: PointDeVille;
  niveau: number;
}

/** Où l'on tient quelque chose : un local, une adresse du guide, ou une place nommée de la ville. */
export type RefDeTenue = z.output<typeof refDeTenueSchema>;

/** Ce qu'un habitant fait pour vivre : tenir un lieu (`ou`, un par moment d'emploi de sa journée, en reprenant au premier), aller d'un lieu à l'autre, ou quitter la ville ; en armes, `armes` dit de quel effectif il est. */
export type Emploi = z.output<typeof emploiSchema>;

/** Un habitant et ses liens. `vie`, son métier ou sa situation au peuplement ; `logis` est un local, ou la place dehors d'un sans-logis ; `journees`, ses journées types, une par équipe, la sienne au rang `equipe` ; `habitudes`, où il va à chaque sortie, la préférée d'abord. */
export interface HabitantDeVille {
  id: string;
  quartier: string;
  vie: string;
  niveau?: number;
  logis: RefDeTenue;
  menage: string;
  emploi?: Emploi;
  journees: readonly string[];
  equipe: number;
  habitudes: Readonly<Partial<Record<Sortie, readonly RefDeTenue[]>>>;
}

/** Ce qu'on fait d'un meuble ou d'une place. */
export type UsageDePlace = 'dormir' | 'asseoir' | 'travailler' | 'debout';

/** Où se tient un habitant : au `rang`-ième meuble de cet usage d'un local, au `rang`-ième `devant` un lieu, à une place, hors de la ville, en file `derriere` qui la mène, ou en chemin. */
export type Ou =
  | { local: string; usage: UsageDePlace; rang: number }
  | { devant: RefDeTenue; rang: number }
  | { place: string }
  | { hors: true }
  | { derriere: string; rang: number }
  | { de: RefDeTenue; vers: RefDeTenue };

/** Ce qu'un habitant tient de la minute `debut` à `fin` exclue, comptées depuis l'époque. */
export interface MomentTenu { debut: number; fin: number; ou: Ou }
