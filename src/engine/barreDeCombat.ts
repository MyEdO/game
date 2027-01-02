/** Les emplacements rapides de la barre de combat d'un combattant (`Combatant.barre`). */
import type { ActionId } from '../data/index';

/** Le rang d'un EMPLACEMENT RAPIDE de la barre de combat, sa touche avec lui. */
export type RangRapide = 0 | 1 | 2 | 3 | 4 | 5;

/** UNE case posée : l'action du registre (`src/data/actions.json`) et la CLÉ DÉCLARÉE de la case,
 *  qui distingue les N cases d'une même action (`sort-<spellId>`, `avantage-<skillId>`,
 *  `q-objet-<trappingId>`, `q-parchemin-<trappingId>/<spellId>`, `attaque-<attackId>`, `soi-<maneuverId>`), l'id de
 *  l'action pour celle qui s'offre une seule fois.
 *  Cette clé est une identité de MODÈLE, déclarée au site de la case — jamais un uid d'INSTANCE
 *  (boire une potion changerait l'uid et tuerait l'adresse), jamais un libellé. */
export interface EntreeBarre {
  actionId: ActionId;
  cle: string;
}

/** CE QUE PORTENT les emplacements rapides, PAR RANG : `null` = case vidée par le joueur, rang ABSENT = case encore
 *  libre, que la déduction garnit. Objet creux, jamais un tableau à trous : le snapshot de partie sérialise en JSON, où un
 *  trou deviendrait `null`, donc « vidée ». `connues` : l'identité (`cleEntree`) de chaque entrée posée un jour, que la
 *  déduction n'écrit pas une seconde fois. Écriture : `poserDansBarre` du noyau (`src/noyau/dispositionConsole.ts`). */
export interface DispositionConsole {
  rangs: Partial<Record<RangRapide, EntreeBarre | null>>;
  connues: string[];
}

/** Le préfixe de clé (`EntreeBarre.cle`) d'un sort. */
export const CLE_DE_SORT = 'sort-';
/** Le préfixe de clé (`EntreeBarre.cle`) d'un modèle d'objet. */
export const CLE_D_OBJET = 'q-objet-';
/** Le préfixe de clé (`EntreeBarre.cle`) d'un modèle de parchemin. */
export const CLE_DE_PARCHEMIN = 'q-parchemin-';
/** Le préfixe de clé (`EntreeBarre.cle`) d'une Compétence. */
export const CLE_DE_COMPETENCE = 'avantage-';
/** Le préfixe de clé (`EntreeBarre.cle`) d'une Compétence de défense. */
export const CLE_DE_DEFENSE = 'defense-';
/** Le préfixe de clé (`EntreeBarre.cle`) d'une attaque de trait. */
export const CLE_D_ATTAQUE = 'attaque-';
/** Le préfixe de clé (`EntreeBarre.cle`) d'une manœuvre sur soi. */
export const CLE_DE_MANOEUVRE = 'soi-';
/** Le préfixe de clé (`EntreeBarre.cle`) d'un geste offert. */
export const CLE_DE_GESTE = 'geste-';
