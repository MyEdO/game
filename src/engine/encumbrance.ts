/** LDB 61 l.31-48 ; CRB 085 l.32-51 */
import { Combatant } from './types';
import { maxEncumbrance, totalEncumbrance } from './items';
import { conditionGating, regleDeLaPose } from './conditions';
import { piedsIndisponibles } from './jambes';
import { traumaMovementHalved, passiveMoveMod, prosthesisMoveRestore } from './trauma';
import { offTerrainMoveCap } from './ops';
import { flyMeters } from './traits/dispatch';
import { malusAuPlancher } from './characteristics';
import type { EntreeDe } from '../data/schemas/datasets';
import type * as encumbranceTiersDef from '../data/schemas/defs/encumbranceTiers';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { effetsAgissants } from './suspension';
import { garanti } from '../lib/garanti';

export type EncumbrancePenalties = EntreeDe<typeof encumbranceTiersDef>;

/** Profil de pénalité du palier `tier` au catalogue `cat` (`encumbranceTiers.json`) ; le palier immobilisé porte
 *  `movePenalty: null`, que `immobile` court-circuite. LDB 61 l.35-40 ; CRB 085 l.38-43 */
const palier = (tier: EncumbrancePenalties['tier'], cat: Catalogue): EncumbrancePenalties =>
  ({ ...garanti(collectionDuCatalogue('encumbranceTiers', cat).find((p) => p.tier === tier), tier, 'palier d’Encombrement') });

/** Palier d'Encombrement atteint par `c` : multiples de sa capacité, et ce qu'un effet y change (op `surcharge`), sans lire la donnée des paliers. LDB 61 l.35-40 ;
 *  CRB 085 l.38-43 ; LDB 48 l.480-486 ; CRB 071 l.454-464 */
export function palierAtteint(c: Combatant, cat: Catalogue = catalogueDuProcessus()): EncumbrancePenalties['tier'] {
  const cap = maxEncumbrance(c, cat);
  const enc = totalEncumbrance(c, cat);
  // Capacité non finie (combattant sans F/E — données incomplètes) : aucun palier (et surtout pas
  // « immobile », ce que donneraient les comparaisons `enc <= NaN` toutes fausses).
  const propre = !Number.isFinite(cap) || enc <= cap ? 0 : enc <= cap * 2 ? 1 : enc <= cap * 3 ? 2 : 3;
  const imposes = effetsAgissants(c).flatMap((e) => (e.passive ?? []).flatMap((o) => (o.op === 'surcharge' ? [o.paliers] : [])));
  if (imposes.includes('aucun')) return 0;
  return imposes.reduce<EncumbrancePenalties['tier']>((n, p) => (n + Number(p) >= 3 ? 3 : n + Number(p) === 2 ? 2 : 1), propre);
}

/** Pénalités d'Encombrement d'un combattant : les VALEURS du palier atteint (`palierAtteint`), lues dans la donnée.
 *  LDB 61 l.35-40 ; CRB 085 l.38-43 */
export function encumbrancePenalties(c: Combatant, cat: Catalogue = catalogueDuProcessus()): EncumbrancePenalties {
  return palier(palierAtteint(c, cat), cat);
}

/** Part du Mouvement que les États de `c` lui laissent à l'allure `allure`, lue en DONNÉES (`gating.movement`) :
 *  Empêtré LDB 16 l.64, Surpris l.132 (`none`) ; Sonné l.125 (`half`) ; À Terre l.35 (`crawl`), hors marche sous un État
 *  que la règle d'un passage a posé (op `marcheSousEtat`, LSS 38 l.15, l.25). */
function partSousLesEtats(c: Combatant, allure: 'marche' | 'vol', cat: Catalogue): 0 | 0.5 | 1 {
  const marches = allure === 'marche' ? (c.passifsProjetes ?? []).flatMap((m) => (m.op.op === 'marcheSousEtat' ? [m.op.etat.id] : [])) : [];
  const gate = conditionGating(c, cat, (x) => marches.some((id) => id === x.id) && regleDeLaPose(x, cat)?.passage !== undefined).movement;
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

/** Mouvement de `c` avant son Encombrement et ses États.
 *  `moveMod` ADDITIF du collecteur passif unifié : mutation PERMANENTE (Pattes d'animaux +1 / Corpulent /
 *  Court sur pattes −1, kind `intrinseque`) + sort actif (kind `magique`) — sommés avant tout demi-Mouvement.
 *  HORS de son terrain (op `offTerrainMod`, gaté par `c.offTerrain`) : le M est REMPLACÉ (Créature marine
 *  « son M tombe à 1 » MDG 16 l.17 ; Aquatique → 0, MSRC 15 l.139) — les gates/demi-Mouvement s'appliquent dessus. */
export const mouvementSansCharge = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): number =>
  offTerrainMoveCap(c, cat) ?? Math.max(0, c.movement + passiveMoveMod(c, cat));

/** Malus d'Encombrement du Mouvement de `c`, borné par le plancher du palier (`moveFloor`). LDB 61 l.38-40 ; CRB 085 l.41-43 */
export function chargeSurLeMouvement(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const p = encumbrancePenalties(c, cat);
  return malusAuPlancher(-(p.movePenalty ?? 0), p.moveFloor, mouvementSansCharge(c, cat));
}

/** Mouvement effectif après pénalité d'Encombrement (`malusAuPlancher`) ; 0 si immobilisé. LDB 61 l.38-40 ; CRB 085 l.41-43 */
export function effectiveMovement(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  const p = encumbrancePenalties(c, cat);
  const part = partSousLesEtats(c, 'marche', cat);
  if (p.immobile || part === 0) return 0;
  const base = mouvementSansCharge(c, cat) + chargeSurLeMouvement(c, cat);
  // Demi-Mouvement : part des États (`partSousLesEtats`) OU traumatisme de jambe/torse (LDB 18 :
  // Déchirure/Fracture). Un seul halving (pas de cumul inventé). Fausse jambe PORTÉE mais pas encore
  // entraînée au Mouvement (100 PX, LDB 73 l.23) : +1 PM ignoré POST-halving (`prosthesisMoveRestore`) —
  // 0 hors ce cas précis (pas de trauma de jambe concerné, ou ÷2 déjà levé par l'entraînement).
  const pieds = piedsIndisponibles(c, 'movement');
  const mouvement = pieds ? (pieds >= 2 ? Math.min(base, 1) : Math.ceil(base / 2))
    : (part === 0.5 || traumaMovementHalved(c, cat)) ? Math.floor(base / 2) + prosthesisMoveRestore(c) : base;
  // CRB 037 l.65 : boire lève le plafond, une immobilisation prime toujours.
  return c.thirst?.joursAvantMort != null ? Math.min(mouvement, 1) : mouvement;
}
