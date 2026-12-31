import { pasDe } from './carrieres';
import type { PartieDuRoguelite, Heros } from './etat';
import type { CibleDuPas } from '../noyau';

/** Ce que coûte un pas de `cible` au héros, `null` sans pas (`pasDe`). */
export const prixDuPas = (e: PartieDuRoguelite, h: Heros, cible: CibleDuPas): number | null => pasDe(e, h, cible)?.prix ?? null;
