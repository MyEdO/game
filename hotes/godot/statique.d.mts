// Types du service de fichiers de l'hôte Godot : mêmes signatures que statique.mjs.
import type { IncomingMessage, ServerResponse } from 'node:http';

export const TYPES: Record<string, string>;

export function rendre(res: ServerResponse, base: string | null, chemin: string, entetes?: Record<string, string>): Promise<void>;

export function ecouter(traiter: (req: IncomingMessage, res: ServerResponse, rel: string) => unknown): Promise<{ url: string; fermer: () => void }>;
