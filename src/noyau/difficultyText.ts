/**
 * Le TEXTE d'une Difficulté affichée, SOURCE UNIQUE pour tout hôte : la modale de jet, le
 * réticule et les badges du plateau, et tout hôte qui lit la partie sans écran. Le cran de
 * l'échelle quand la composition en atteint un, sinon le modificateur RÉEL nommé par le catalogue
 * (`difficulty.combinee`, `LDB 14 l.89-94`). Jamais le cran VOISIN, jamais la Difficulté déclarée seule quand
 * `combined` est posé.
 *
 * Le moteur et l'état transportent la DONNÉE (`difficulty` + `difficultyCombined`, `engine/modificateursDAttaque.ts`
 * `DifficultyShown`) ; ce module la met en mots par `t()`, et il est la seule maison du mot hors du catalogue
 * i18n (garde `noyau/roll-line-combat.hors-store.test.ts`).
 */
import {
  libelleDeDifficulte,
  type Difficulty,
} from '../engine/types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie } from '../data/schemas/catalogue/catalogue';
import { avecSigne } from '../lib/avecSigne';
import type { DifficultyShown } from '../engine/modificateursDAttaque';
import { t } from '../i18n';

export function difficultyText(difficulty: Difficulty, combined?: number): string {
  return combined != null
    ? t('difficulty.combinee', { mod: avecSigne(combined) })
    : libelleDeDifficulte(difficulty, coeurDeLaPartie(catalogueDuProcessus()));
}

/** Même texte depuis la Difficulté transportée : `null` quand aucune n'a été résolue. */
export function difficultyShownText(d: DifficultyShown | undefined): string | null {
  return d ? difficultyText(d.difficulty, d.difficultyCombined) : null;
}
