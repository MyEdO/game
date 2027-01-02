/** LDB 61 l.31-48 ; CRB 085 l.32-51 */
import type { Combatant, ItemInstance } from './types';
import { encombrementPorte, itemsEncumbrance, maxEncumbrance } from './items/charge';
import { conditionGating } from './porteeDUnTest';
import { regleDeLaPose } from './poseDesEtats';
import { piedsIndisponibles } from './jambes';
import { passifsRecus } from './suspension';
import { echelleDeMouvement, passiveMods, passiveMoveMod, prosthesisMoveRestore } from './trauma';
import { offTerrainMoveCap } from './ops/passifs';
import { flyMeters } from './traits/dispatch';
import { malusAuPlancher } from './characteristics';
import type { EntreeDe } from '../data/schemas/datasets';
import type * as encumbranceTiersDef from '../data/schemas/defs/objets/encumbranceTiers';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';

/** Un palier d'Encombrement et ses malus. */
export type EncumbrancePenalties = EntreeDe<typeof encumbranceTiersDef>;

/** Profil de pénalité du palier `tier` au catalogue `cat` (`encumbranceTiers.json`) ; le palier immobilisé porte
 *  aucun `movePenalty`, que `immobile` court-circuite. LDB 61 l.35-40 ; CRB 085 l.38-43 */
export const palierDEncombrement = (tier: EncumbrancePenalties['tier'], cat: Catalogue): EncumbrancePenalties =>
  ({ ...garanti(collectionDuCatalogue('encumbranceTiers', cat).find((p) => p.tier === tier), tier, 'palier d’Encombrement') });

/** Ce qu'une bête attelée ou montée porte et tire (`enc`), sur ce qu'elle peut porter (`cap`). SWC 05 l.13 ; EDOC 041 l.99-122 */
export interface ChargeDeTrait { enc: number; cap: number }

/** Palier d'Encombrement atteint par `c`, sous sa `charge` de trait quand elle en a une : multiples de sa capacité, sans lire la donnée des paliers, et ce que ses effets y changent
 *  (`paliersDeCharge`). LDB 61 l.35-40 ; CRB 085 l.38-43 ; LDB 48 ; SWC 05 l.13 */
export function palierAtteint(c: Combatant, cat: Catalogue = catalogueDuProcessus(), charge?: ChargeDeTrait): EncumbrancePenalties['tier'] {
  const paliers = passiveMods(c, cat).flatMap(({ op }) => (op.op === 'paliersDeCharge' ? [op] : []));
  if (paliers.some((o) => o.aucun)) return 0;
  const propre = charge ? palierDe(charge) : palierDeLaCharge(c, cat);
  return PALIERS[Math.min(PALIERS.length - 1, paliers.reduce<number>((n, o) => n + (o.mod ?? 0), propre))];
}

const PALIERS = [0, 1, 2, 3] as const satisfies readonly EncumbrancePenalties['tier'][];

/** Le palier que donne la seule charge de `c` ; une Possession de départ (`possessionDeDepart`) qui l'immobiliserait à elle
 *  seule est à sa mesure et n'y compte pas. LDB 61 l.35-40 ; CRB 085 l.38-43 ; MyEdO/game#7836 */
function palierDeLaCharge(c: Combatant, cat: Catalogue): EncumbrancePenalties['tier'] {
  const cap = maxEncumbrance(c, cat);
  const aSaMesure = (i: ItemInstance): boolean => i.possessionDeDepart === c.id && encombrementPorte(i, c, cat) > cap * 3;
  return palierDe({ enc: itemsEncumbrance((c.items ?? []).filter((i) => !aSaMesure(i)), cat, c), cap });
}

/** Le palier de la charge `enc` sur la capacité `cap`. LDB 61 l.35-40 ; CRB 085 l.38-43 */
function palierDe({ enc, cap }: ChargeDeTrait): EncumbrancePenalties['tier'] {
  // Capacité non finie (combattant sans F/E — données incomplètes) : aucun palier (et surtout pas
  // « immobile », ce que donneraient les comparaisons `enc <= NaN` toutes fausses).
  if (!Number.isFinite(cap) || enc <= cap) return 0;
  if (enc <= cap * 2) return 1;
  if (enc <= cap * 3) return 2;
  return 3;
}

/** Pénalités d'Encombrement d'un combattant, sous sa `charge` de trait s'il en a une : les VALEURS du palier atteint (`palierAtteint`), lues dans la donnée.
 *  LDB 61 l.35-40 ; CRB 085 l.38-43 */
export function encumbrancePenalties(c: Combatant, cat: Catalogue = catalogueDuProcessus(), charge?: ChargeDeTrait): EncumbrancePenalties {
  return palierDEncombrement(palierAtteint(c, cat, charge), cat);
}

/** Part du Mouvement que les États de `c` lui laissent à l'allure `allure`, lue en DONNÉES (`gating.movement`) :
 *  un vol interdit (`gating.vol`) LRCC 23 l.279 ; Empêtré LDB 16 l.64, Surpris l.133 (`none`) ; Sonné l.125 (`half`) ; À Terre l.35 (`crawl`), hors marche sous un État
 *  que la règle d'un passage a posé (op `marcheSousEtat`, LSS 38 l.15, l.25). */
function partSousLesEtats(c: Combatant, allure: 'marche' | 'vol', cat: Catalogue): 0 | 0.5 | 1 {
  const marches = allure === 'marche' ? passifsRecus(c).flatMap((m) => (m.op.op === 'marcheSousEtat' ? [m.op.etat.id] : [])) : [];
  const { movement: gate, volInterdit } = conditionGating(c, cat, (x) => marches.some((id) => id === x.id) && regleDeLaPose(x, cat)?.passage !== undefined);
  if (allure === 'vol' && volInterdit) return 0;
  if (gate === 'none' || (gate === 'crawl' && allure === 'vol')) return 0;
  return gate === 'half' || gate === 'crawl' ? 0.5 : 1;
}

/** Vol (Indice) de `c` en MÈTRES sous ses États (`partSousLesEtats`) et son Encombrement ; `null` quand il
 *  ne peut pas voler maintenant. SOURCE UNIQUE du Vol, lue sur la géométrie porteuse par le geste (`mountMovement`,
 *  `traverseeDe`) et par la décision de l'IA (`buildAiInput`). LDB 85 l.431-439 ; LDB 61 l.35-40 */
export function mouvementDeVol(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number | null {
  const metres = flyMeters(c, cat);
  const part = partSousLesEtats(c, 'vol', cat);
  if (metres == null || part === 0 || echelleDeMouvement(c, cat).reduit === 0 || encumbrancePenalties(c, cat).immobile) return null;
  return metres * part;
}

/** Mouvement de `c` avant son Encombrement et ses États.
 *  `moveMod` ADDITIF du collecteur passif unifié : mutation PERMANENTE (Pattes d'animaux +1 / Corpulent /
 *  Court sur pattes −1, kind `intrinseque`) + sort actif (kind `magique`) — sommés avant tout demi-Mouvement.
 *  HORS de son terrain (op `offTerrainMod`, gaté par `c.offTerrain`) : le M est REMPLACÉ (Créature marine
 *  « son M tombe à 1 » MDG 82 l.17 ; Aquatique → 0, MSRC 52 l.9) — les gates/demi-Mouvement s'appliquent dessus. */
export const mouvementSansCharge = (c: Combatant, cat: Catalogue = catalogueDuProcessus()): number =>
  offTerrainMoveCap(c, cat) ?? Math.max(0, c.movement + passiveMoveMod(c, cat));

/** Ce que la `charge` d'une monture laisse du Mouvement `m` de son profil de route ; 0 quand elle la cloue sur place. LDB 61 l.17, l.35-40 */
export function mouvementSousLaCharge(m: number, charge: ChargeDeTrait, cat: Catalogue): number {
  const p = palierDEncombrement(palierDe(charge), cat);
  return p.immobile ? 0 : m + malusAuPlancher(-(p.movePenalty ?? 0), p.moveFloor, m);
}

/** Malus d'Encombrement du Mouvement de `c`, borné par le plancher du palier (`moveFloor`). LDB 61 l.38-40 ; CRB 085 l.41-43 */
export function chargeSurLeMouvement(c: Combatant, cat: Catalogue = catalogueDuProcessus(), charge?: ChargeDeTrait): number {
  const p = encumbrancePenalties(c, cat, charge);
  return malusAuPlancher(-(p.movePenalty ?? 0), p.moveFloor, mouvementSansCharge(c, cat));
}

/** Mouvement effectif après pénalité d'Encombrement (`malusAuPlancher`), celle de sa `charge` de trait s'il en a une ; 0 si immobilisé. LDB 61 l.38-40 ; CRB 085 l.41-43 */
export function effectiveMovement(c: Combatant, cat: Catalogue = catalogueDuProcessus(), charge?: ChargeDeTrait): number {
  const p = encumbrancePenalties(c, cat, charge);
  const part = partSousLesEtats(c, 'marche', cat);
  const { reduit, augmente } = echelleDeMouvement(c, cat);
  if (p.immobile || part === 0 || reduit === 0) return 0;
  const base = (mouvementSansCharge(c, cat) + chargeSurLeMouvement(c, cat, charge)) * augmente;
  // Mouvement réduit : la pire de la part des États (`partSousLesEtats`) et de la fraction écrite (`echelleDeMouvement`), une
  // seule fois (pas de cumul inventé). Fausse jambe PORTÉE mais pas encore
  // entraînée au Mouvement (100 PX, LDB 73 l.23) : +1 PM ignoré POST-halving (`prosthesisMoveRestore`) —
  // 0 hors ce cas précis (pas de trauma de jambe concerné, ou ÷2 déjà levé par l'entraînement).
  const pieds = piedsIndisponibles(c, 'movement');
  const mouvement = pieds ? (pieds >= 2 ? Math.min(base, 1) : Math.ceil(base / 2))
    : Math.min(part, reduit) < 1 ? Math.floor(base * Math.min(part, reduit)) + prosthesisMoveRestore(c) : base;
  // CRB 037 l.65 : boire lève le plafond, une immobilisation prime toujours.
  return c.thirst?.joursAvantMort != null ? Math.min(mouvement, 1) : mouvement;
}
