import type { CibleFigee, LecteurDeLivres } from '../../source/lieux.mjs';

export function migrerParAdressesFigees(brut: string, adresses: Readonly<Record<string, CibleFigee>>, fichier: string, lecteur?: LecteurDeLivres, preuveDe?: (entree: object, cible: object, lecteur: LecteurDeLivres) => { ref?: object; erreur?: string }): {
  texte: string;
  gestes: { id: string; adresse: string }[];
  restantes: string[];
  echecs: string[];
};

export function jouerParLecture(...tables: Readonly<Record<string, Readonly<Record<string, object>>>>[]): void;
