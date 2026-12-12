/**
 * Pénalités d'Encombrement — Livre de base, « Surchargé » (p.295).
 *
 * Capacité sans pénalité = Bonus de Force + Bonus d'Endurance (cf. maxEncumbrance).
 * Au-delà, le Personnage est Surchargé, par paliers exprimés en multiples de la
 * capacité :
 *
 *   | Enc porté                | Pénalité                                   |
 *   |--------------------------|--------------------------------------------|
 *   | ≤ capacité               | aucune                                     |
 *   | ≤ 2× capacité (palier 1) | −1 Mouvement (min 3), −10 Agilité, +1 Fat. |
 *   | ≤ 3× capacité (palier 2) | −2 Mouvement (min 2), −20 Agilité, +2 Fat. |
 *   | > 3× capacité (palier 3) | immobilisé                                 |
 *
 * « Des pénalités de Mouvement […] sont appliquées immédiatement. » La Fatigue
 * du voyage (États Exténué) s'accumule en fin de journée de voyage — échelle
 * voyage, non appliquée automatiquement en combat tactique.
 */
import { Combatant } from './types';
import { maxEncumbrance, totalEncumbrance } from './items';
import { conditionGating } from './conditions';
import { piedsIndisponibles } from './jambes';
import { traumaMovementHalved, passiveMoveMod, prosthesisMoveRestore } from './trauma';
import { offTerrainMoveCap } from './ops';
import { flyMeters } from './traits/dispatch';
import type { EntreeDe } from '../data/schemas/datasets';
import type * as encumbranceTiersDef from '../data/schemas/defs/encumbranceTiers';
import { coeurDeLaPartie, collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';

export type EncumbrancePenalties = EntreeDe<typeof encumbranceTiersDef>;

/** Profil de pénalité du palier `tier` (LDB 61 l.35-40) au catalogue `cat` (`encumbranceTiers.json`). Le palier 3
 *  porte `movePenalty: null` (immobilisé : le flag `immobile` court-circuite, plus d'`Infinity`). */
const palier = (tier: EncumbrancePenalties['tier'], cat: Catalogue): EncumbrancePenalties =>
  ({ ...garanti(collectionDuCatalogue('encumbranceTiers', cat).find((p) => p.tier === tier), tier, 'palier d’Encombrement') });

/** Pénalités d'Encombrement d'un combattant selon le Livre de base (p.295). Le PALIER (multiples de la
 *  capacité) est calculé ici ; les VALEURS du palier viennent de la donnée. */
export function encumbrancePenalties(c: Combatant, cat: Catalogue = catalogueDuProcessus()): EncumbrancePenalties {
  const cap = maxEncumbrance(c);
  const enc = totalEncumbrance(c, cat);

  // Capacité non finie (combattant sans F/E — données incomplètes) : aucun palier (et surtout pas
  // « immobile », ce que donneraient les comparaisons `enc <= NaN` toutes fausses).
  if (!Number.isFinite(cap) || enc <= cap) return palier(0, cat);
  if (enc <= cap * 2) return palier(1, cat);
  if (enc <= cap * 3) return palier(2, cat);
  return palier(3, cat); // > 3× la capacité : « Vous ne pouvez pas vous déplacer. »
}

/** Part du Mouvement que les États de `c` lui laissent à l'allure `allure`, lue en DONNÉES (`gating.movement`) :
 *  Empêtré LDB 16 l.64, Surpris l.132 (`none`) ; Sonné l.125 (`half`) ; À Terre l.35 (`crawl`). */
function partSousLesEtats(c: Combatant, allure: 'marche' | 'vol', cat: Catalogue): 0 | 0.5 | 1 {
  const gate = conditionGating(c, cat).movement;
  if (gate === 'none' || (gate === 'crawl' && allure === 'vol')) return 0;
  return gate === 'half' || gate === 'crawl' ? 0.5 : 1;
}

/** Vol (Indice) de `c` en MÈTRES sous ses États (`partSousLesEtats`) et son Encombrement ; `null` quand il
 *  ne peut pas voler maintenant. SOURCE UNIQUE du Vol, lue sur la géométrie porteuse par le geste (`mountMovement`,
 *  `moveReachFor`) et par la décision de l'IA (`buildAiInput`). LDB 85 l.431-439 ; LDB 61 l.35-40 */
export function mouvementDeVol(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number | null {
  const metres = flyMeters(c.traits, cat);
  const part = partSousLesEtats(c, 'vol', cat);
  if (metres == null || part === 0 || encumbrancePenalties(c, cat).immobile) return null;
  return metres * part;
}

/**
 * Mouvement effectif après pénalité d'Encombrement.
 * effM = min(baseM, max(baseM − pénalité, plancher)) — le plancher n'augmente
 * jamais un Mouvement déjà inférieur ; 0 si immobilisé.
 */
export function effectiveMovement(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const p = encumbrancePenalties(c, cat);
  const part = partSousLesEtats(c, 'marche', cat);
  if (p.immobile || part === 0) return 0;
  // `moveMod` ADDITIF du collecteur passif unifié : mutation PERMANENTE (Pattes d'animaux +1 / Corpulent /
  // Court sur pattes −1, kind `intrinseque`) + sort actif (kind `magique`) — sommés avant tout demi-Mouvement.
  // HORS de son terrain (op `offTerrainMod`, gaté par `c.offTerrain`) : le M est REMPLACÉ (Créature marine
  // « son M tombe à 1 » MDG 16 l.17 ; Aquatique → 0, MSRC 15 l.139) — les gates/demi-Mouvement s'appliquent dessus.
  const mv = offTerrainMoveCap(c, cat) ?? Math.max(0, c.movement + passiveMoveMod(c, cat));
  // `movePenalty` n'est null que sur le palier immobilisé (déjà court-circuité ci-dessus) → `?? 0` sûr.
  const base = p.tier === 0 ? mv : Math.min(mv, Math.max(mv - (p.movePenalty ?? 0), p.moveFloor));
  // Demi-Mouvement : part des États (`partSousLesEtats`) OU traumatisme de jambe/torse (LDB 18 :
  // Déchirure/Fracture). Un seul halving (pas de cumul inventé). Fausse jambe PORTÉE mais pas encore
  // entraînée au Mouvement (100 PX, LDB 73 l.23) : +1 PM ignoré POST-halving (`prosthesisMoveRestore`) —
  // 0 hors ce cas précis (pas de trauma de jambe concerné, ou ÷2 déjà levé par l'entraînement).
  const pieds = piedsIndisponibles(c, 'movement');
  const mouvement = pieds ? (pieds >= 2 ? Math.min(base, 1) : Math.ceil(base / 2))
    : (part === 0.5 || traumaMovementHalved(c, cat)) ? Math.floor(base / 2) + prosthesisMoveRestore(c) : base;
  // CRB 037 l.65 : boire lève le plafond, une immobilisation prime toujours.
  return c.thirst?.joursAvantMort != null && coeurDeLaPartie(cat) === '5e' ? Math.min(mouvement, 1) : mouvement;
}

/** Modificateur signé aux tests d'Agilité dû à l'Encombrement (0 / −10 / −20). */
export function agilityTestPenalty(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return encumbrancePenalties(c, cat).agilityPenalty;
}
