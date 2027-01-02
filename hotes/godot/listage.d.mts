// Types du dossier des modèles et de son listage : mêmes signatures que listage.mjs.

import type { fichiersDuModele } from './asset/modeles.ts';
import type { verdictsDuDossier } from './asset/release.ts';

export const DOSSIER_DES_MODELES: string;

export function listage(
  dossier: string,
  assets?: () => Promise<{ fichiersDuModele: typeof fichiersDuModele; verdictsDuDossier: typeof verdictsDuDossier }>,
): Promise<{ manifestes: Record<string, unknown>; osDesRigides: Record<string, string[]>; erreurs: string[] }>;

export const LISTAGE: string;
