import { nommerNoeud } from '../meta';
import { tableTotale } from '../../../../lib/tableTotale';
import { z } from 'zod';
import type { ConditionUnlock } from '../../../../engine/types';
import { COUVERT_DIFFICULTES, DIFFICULTY_NAMES } from '../../../../engine/types';
import { enumNomme } from './enums';

/**
 * Niveau de `Difficulty` (`src/engine/types.ts`) tel qu'il apparaît en DONNÉE — vu sur plusieurs
 * datasets naval-commerce (`sea-navigation.json`, `sea-cargo.json`, `land-cargo.json`) qui portent tous des champs `difficulty`/`*Difficulty` typés `Difficulty` par
 * leurs consommateurs (`DATA as unknown as { ... difficulty: Difficulty ... }`). Les 10 valeurs du
 * type canon (LDB Tests + extrêmes EDO 78-82) — pas seulement le sous-ensemble présent aujourd'hui —
 * car c'est le type que les consommateurs attendent, une future entrée peut légitimement en ajouter.
 */
export const difficultySchema = enumNomme(DIFFICULTY_NAMES);

/** Les dés NATURELS des étapes d'un générateur (`grammaire/generateur.ts`), par id d'étape : ceux qu'un tirage garde, ou
 *  qu'un Effet impose. MyEdO/game#7489 */
export const desDesEtapesSchema = z.record(z.string().min(1), nommerNoeud(z.number().int().min(1), { nom: 'dé' }));

/** Acte qui lève le verrou d'un État (`ConditionUnlock`, `engine/types.ts`). LDB 18 ; LDB 46 l.68 */
export const acteDeDeverrouillageSchema = enumNomme({ medicalAid: 'Aide Médicale', surgery: 'Chirurgie', magic: 'Soin magique', priere: 'Test de Prière', toilette: 'Toilette' } satisfies Record<ConditionUnlock, string>);

/**
 * Sous-ensemble de `difficultySchema` que la colonne « Pénalité de Couvert » d'une Structure peut porter
 * (`AA 76 l.19-42`) : les quatre échelons auxquels une classe de couvert répond (`CoverClass`,
 * `engine/cover.ts`). DÉRIVE du tuple canon `COUVERT_DIFFICULTES` (`src/engine/types.ts`) et des
 * noms canon `DIFFICULTY_NAMES` — il ne re-tape rien, et garde ses libellés (son propre `enumNomme`).
 */
export const couvertDifficultySchema = enumNomme(tableTotale(COUVERT_DIFFICULTES, (d) => DIFFICULTY_NAMES[d]));
