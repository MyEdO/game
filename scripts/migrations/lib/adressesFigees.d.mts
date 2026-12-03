import type { CibleFigee, LecteurDeLivres } from '../../source/lieux.mjs';

export function migrerParAdressesFigees(brut: string, adresses: Readonly<Record<string, CibleFigee>>, fichier: string, lecteur?: LecteurDeLivres): {
  texte: string;
  gestes: { id: string; adresse: string }[];
  restantes: string[];
  echecs: string[];
};
