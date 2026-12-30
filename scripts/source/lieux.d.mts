import type { Ajout } from '../../src/data/schemas/source/decoupe/unites.ts';
import type { BlocDuFil, ErreurResolution } from '../../src/data/schemas/source/decoupe/chapitre.ts';
import type { ChapitreParse, DescRef } from '../../src/data/schemas/source/decoupe/bloc.ts';

/** Une adresse FIGÉE d'une table de migration : un intervalle d'une section, et l'`ajoute` consigné. */
export interface CibleFigee { ch: string; sec: string; secOcc: number; b0: number; b1: number; ajoute?: readonly Ajout[] }
export interface Lieu { ch: string; depart: BlocDuFil; fin: BlocDuFil; blocs: number }

/** L'accès au Source d'un module qui le lit : un chapitre parsé, ou `null` ; les chapitres d'un livre, dans l'ordre. */
export interface LecteurDeLivres { lire: (bookId: string, ch: string) => ChapitreParse | null; chapitres: (bookId: string) => string[] }
/** Le lecteur complet : les chapitres parsés, et le TEXTE brut de chaque `.md` d'un livre, sommaire compris, dans l'ordre du listage. */
export interface LecteurDesFolios extends LecteurDeLivres { textes: (bookId: string) => { fichier: string; texte: string }[] }

/** Le lecteur du disque sous `racine` (celle du dépôt par défaut), qui rend aussi le texte brut de chaque `.md` d'un livre. */
export function lecteurDuDisque(racine?: string): Readonly<LecteurDesFolios>;
export const LECTEUR_DU_DISQUE: ReturnType<typeof lecteurDuDisque>;
/** Les chapitres d'un livre au lecteur reçu, dans l'ordre : nom de base du fichier, texte et parse. */
export function chapitresDuLecteur(
  bookId: string,
  lecteur?: LecteurDesFolios,
): { fichier: string; texte: string; parse: ChapitreParse }[];
export function lieuxDe(livre: string, desc: string, lecteur?: LecteurDeLivres): Lieu[];
export function plusPetiteUnite(livre: string, ch: string, chapitre: ChapitreParse, lieu: Pick<Lieu, 'depart' | 'fin'>): DescRef | ErreurResolution;
export function ouDeLaCible(cible: CibleFigee): string;
export function prouver(
  entree: { id: string; desc: string; source: { book: string } },
  cible: CibleFigee,
  lecteur?: LecteurDeLivres,
): { ref: DescRef; preuve: { unites: number; ajoute: Ajout[]; ecartDeLongueurNormalisee: number; lieux: number }; erreur?: undefined }
  | { erreur: string; ref?: undefined; preuve?: undefined };
