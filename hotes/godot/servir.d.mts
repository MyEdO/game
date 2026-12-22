// Types du serveur de l'export : mêmes signatures que servir.mjs.
import type { CorpusForge } from '../../scripts/source/porteDuSource.mjs';

/** L'accès au corpus `Source/` que sert `servirLaSource` (`scripts/source/prose-source-plugin.mjs`, `CORPUS_DISQUE`). */
export interface CorpusServi extends CorpusForge {
  dossiers(): string[];
  texte(book: string, ch: string): string | null;
  oublier(book: string, ch: string): boolean;
  livres(): string[];
  abbr(book: string): string;
  chapitres(book: string): string[];
}

export function servir(options: { web?: string; modeles?: string; textures?: string; depot?: string; statique?: boolean; attendreLeListage?: boolean; listageFige?: string; corpus?: CorpusServi }): Promise<{ url: string; fermer: () => void }>;
