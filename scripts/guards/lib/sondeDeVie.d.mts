import type * as ts from 'typescript/ast';
import type { ContexteImports } from './liaisonsDuProgramme.mjs';

/** Mécanique d'une construction réservée : son nom, son coupe-circuit et son prédicat. */
export interface Construction {
  readonly nom: string;
  /** Faux quand la construction ne peut pas apparaître dans le texte du fichier : le scan ne parse pas. */
  readonly indice?: (texte: string) => boolean;
  /** Autorise le prédicat à lire les nœuds JSDoc, ignorés par défaut. */
  readonly avecJSDoc?: boolean;
  /** La phrase de la trouvaille sur ce nœud, ou `null`. */
  readonly reconnait: (noeud: ts.Node, sf: ts.SourceFile, contexte: ContexteImports) => string | null;
}
export const VIE_SUR_PID_LU: Construction;
export function englobanteDe(n: ts.Node): string;
