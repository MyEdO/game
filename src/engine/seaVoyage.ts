/**
 * LONGS VOYAGES — couche PURE de MDG 78 (l.3-436), données verbatim `sea-events.json` /
 * `sea-cargo.json`. Le rythme du voyage (milles/jour, Progression) vit dans `seaNavigation.ts` ; ici
 * l'HUMEUR DE MANANN, les ÉVÉNEMENTS de bord/de port et le COMMERCE MARITIME.
 *
 * RAW :
 *  - Humeur de Manann (l.83-125) : la jauge que désigne `humeur.jauge`, tenue par le navire (`jauges.ts`).
 *  - Événements de bord (l.89) : « Tous les 1d10 jours … Les lancers dans ce tableau sont modifiés
 *    par le score actuel d'Humeur de Manann ».
 *  - Événements de port (l.127-129) : à l'accostage, au dé de sa table (« dans les 2d10 heures ») ; Humeur
 *    négative → −1 au jet, positive → +1.
 *  - Commerce maritime (l.309-399) : achat (Production/Surplus, taille du lot = (Taille + Richesse +
 *    Surplus) × 1d10 × 10, 1 sur le d10 = rien) ; vente (nombre visé selon la relation du port au
 *    bien, Prix d'offre par Richesse+Taille+Demande) ; brader à 25 % du prix de base (l.399).
 *  - Cargaisons (l.402-436) : type au d100 PAR SAISON, prix de base par saison (Vin : 3d10 CO).
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import { t } from '../i18n';
import type { SeaCargoData, SeaEventsData } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { deDeLaTableTiree, findTableEntryIndex, tableOuverte, type DeDeTable } from './tables';
import { DE_DIX, type DiceSpec, type LancerUnDe } from './dice';
import { etatDeLaJauge, jaugeDuCatalogue, scoreLu, type JaugesPortees } from './jauges';
import type { Difficulty } from './types';
import type { CielEcrit } from '../data/schemas/grammaire/valeurs/meteo';
import type { AggravationMeteo } from './ops/contexte';
import type { Season } from './travelStages';
import type { SignalDuPort } from '../data/schemas/defs/mer/naval-ports';
import { type CargoDef, type Voie, findCargoById, isTradeHubColumn, rollSeasonalCargo } from './cargo';
import { tableTotale } from '../lib/tableTotale';
import { navigationAerienne } from './airNavigation';
import { navigationFluviale } from './riverNavigation';
import type { ProcedureDeVoie } from './coque';

/** La voie du catalogue que porte la table de ce livre (MDG 81 l.98-110). */
export const VOIE_MARITIME: Voie = 'mer';

// ── Types de la donnée ───────────────────────────────────────────────────────────────────────────

/** Modificateur du navire posé par l'op `navireMod` : levé au carénage (`carenage`), au prochain événement de
 *  bord (`evenementDeBord`) ou à son échéance d'horloge (minute `gameTime`). `evite` : les périls que le navire
 *  ne heurte pas ; `intact` : ni sa coque ni ses voiles ne cassent en route. MDG 79 l.72, l.74, l.91, l.92 ; ISS 14 l.19 */
export interface ModificateurDuNavire { label: string; m?: number; manDR?: number; evite?: string[]; intact?: true; jusqua: 'carenage' | 'evenementDeBord' | number }
/** Météo imposée au navire par l'op `meteoImposee`, jusqu'à son échéance d'horloge (minute `gameTime`).
 *  MDG 79 l.73, l.76, l.78, l.86, l.90, l.167, l.175 */
export interface MeteoImposeeDuNavire { label: string; jusqua: number; meteo?: CielEcrit; ventInverse?: true; aggravation?: AggravationMeteo }

/** Les modificateurs encore actifs à la minute `now`. PUR. */
export const modificateursActifs = (mods: readonly ModificateurDuNavire[] | undefined, now: number): ModificateurDuNavire[] =>
  (mods ?? []).filter((m) => typeof m.jusqua !== 'number' || m.jusqua > now);
/** Les modificateurs qui survivent à un événement de bord : il lève ceux qui tiennent « jusqu'au prochain ». PUR. */
export const modificateursApresUnEvenement = (mods: readonly ModificateurDuNavire[] | undefined): ModificateurDuNavire[] =>
  (mods ?? []).filter((m) => m.jusqua !== 'evenementDeBord');
/** Le modificateur actif à la minute `now` qui fait éviter le péril `perilId`, s'il y en a un. PUR. */
export const evitementDuPeril = (mods: readonly ModificateurDuNavire[] | undefined, now: number, perilId: string): ModificateurDuNavire | undefined =>
  modificateursActifs(mods, now).find((m) => m.evite?.includes(perilId));
/** Un modificateur actif à la minute `now` garde-t-il le navire de la casse ? ISS 14 l.19. PUR. */
export const navireIntact = (mods: readonly ModificateurDuNavire[] | undefined, now: number): boolean => modificateursActifs(mods, now).some((m) => m.intact);
/** Les modificateurs levés au carénage (« jusqu'à ce que la coque soit raclée », MDG 79 l.72). PUR. */
export const modificateursAuCarenage = (mods: readonly ModificateurDuNavire[] | undefined): ModificateurDuNavire[] =>
  (mods ?? []).filter((m) => m.jusqua === 'carenage');
/** Somme d'un axe (`m`, `manDR`) des modificateurs actifs à la minute `now`. PUR. */
export const sommeDesModificateurs = (mods: readonly ModificateurDuNavire[] | undefined, now: number, axe: 'm' | 'manDR'): number =>
  modificateursActifs(mods, now).reduce((s, m) => s + (m[axe] ?? 0), 0);
/** Les météos imposées encore actives à la minute `now`, dans leur ordre de pose. PUR. */
export const meteosActives = <M extends { jusqua: number }>(meteos: readonly M[] | undefined, now: number): M[] =>
  (meteos ?? []).filter((m) => m.jusqua > now);

/** Un Événement de bord ou d'escale (MDG 79 l.54, l.162), joué par `runFlow` (`consequence`). */
export type SeaEventDef = SeaEventsData['boardEvents']['entries'][number];

/** Palier de SURCHARGE de la cale (MDG 54 l.71-76 ; MSRC 32 l.31 ; EER 014 l.37) : `pctDepuis` = seuil en % de la Contenance, strict sauf `seuilInclus`,
 *  `mMod`/`drDeManoeuvre` = −M et −DR Manœuvre appliqués au navire. */
type BaremeDeSurcharge = SeaCargoData['surcharge'];
type OverloadPalier = BaremeDeSurcharge['paliers'][number];

const cargaisonsMaritimes = (cat: Catalogue): SeaCargoData =>
  garanti(cat['sea-cargo.json'], 'sea-cargo.json', 'document du commerce maritime');

const evenementsMaritimes = (cat: Catalogue): SeaEventsData => {
  const document: SeaEventsData = cat['sea-events.json'];
  return garanti(document, 'sea-events.json', 'document des événements maritimes');
};

/** MDG 79 l.11-50/52-181 */
const tableDesEvenementsDeBord = memoParIdentite((cat: Catalogue) => tableOuverte(evenementsMaritimes(cat).boardEvents.entries));
/** Les rangées de la table des événements à bord. MDG 79 l.11-50/52-181 */
export const evenementsDeBord = (cat: Catalogue = catalogueDuProcessus()) => tableDesEvenementsDeBord(cat);

/** MDG 79 l.11/52-94 */
export const deDesEvenementsDeBord = (cat: Catalogue): DeDeTable => deDeLaTableTiree(evenementsMaritimes(cat).boardEvents);

/** MDG 79 l.48-50/158-181 */
export const evenementsDePort = memoParIdentite((cat: Catalogue) => tableOuverte(evenementsMaritimes(cat).portEvents.entries));

/** MDG 79 l.48-50/158-181 */
export const deDesEvenementsDePort = (cat: Catalogue): DeDeTable => deDeLaTableTiree(evenementsMaritimes(cat).portEvents);

/** MDG 78 l.30-37 */
export const paliersDeVoyageRapide = memoParIdentite((cat: Catalogue) => tableOuverte(evenementsMaritimes(cat).fastVoyage.entries));

/** MDG 78 l.21-37 */
export const deDuVoyageRapide = (cat: Catalogue = catalogueDuProcessus()): DeDeTable => deDeLaTableTiree(evenementsMaritimes(cat).fastVoyage);
/** Le commerce d'opportunité des cargaisons maritimes. */
export const commerceDOpportunite = (cat: Catalogue): SeaCargoData['opportunite'] => cargaisonsMaritimes(cat).opportunite;
/** La table du Prix d'offre telle que `findTableEntry` la lit (`tableOuverte`, tronc commun — sa
 *  dernière bande est OUVERTE, MDG 81 l.76 « 4 ou plus »). */
const bandesDuPrixDOffre = memoParIdentite((cat: Catalogue) => tableOuverte(cargaisonsMaritimes(cat).vente.prixDOffre));

// ── Surcharge de la cale (MDG 54 l.71-76 ; MSRC 32 l.31 ; EER 014 l.37) ───────────────────────────────────────────

const surchargeDesBateaux = (cat: Catalogue): BaremeDeSurcharge => cargaisonsMaritimes(cat).surcharge;

/** Le barème de surcharge de chaque procédure de voie. MDG 54 l.71-76 ; MSRC 32 l.31 ; EER 014 l.37 */
const BAREMES_DE_SURCHARGE: Record<ProcedureDeVoie, (cat: Catalogue) => BaremeDeSurcharge> = {
  route: surchargeDesBateaux,
  fleuve: (cat) => navigationFluviale(cat).surcharge,
  mer: surchargeDesBateaux,
  plongee: surchargeDesBateaux,
  air: (cat) => navigationAerienne(cat).surcharge,
};

/** Plafond DUR de charge (% de la Contenance) du barème de la `procedure`. MDG 54 l.76 */
export const overloadHardCapPct = (procedure: ProcedureDeVoie, cat: Catalogue = catalogueDuProcessus()): number => BAREMES_DE_SURCHARGE[procedure](cat).pctPlafond;

/** État de SURCHARGE d'une cale : palier RAW atteint + effets, et `canSail` = false au-delà du plafond dur. */
export interface CargoOverload {
  /** Charge en % de la Contenance (affichage). */
  ratioPct: number;
  /** id du palier atteint (`null` = charge ≤ Contenance, aucun effet). */
  palierId: string | null;
  label: string;
  /** −M appliqué au navire (MDG 54 l.73-75). */
  mMod: number;
  /** −DR Manœuvre appliqué au navire (MDG 54 l.73-75). */
  drDeManoeuvre: number;
  /** `false` au-delà du plafond dur (> 150 % — MDG 54 l.76 : impossible de prendre la mer). */
  canSail: boolean;
}

/** Palier de surcharge d'une cale chargée à `enc` Enc pour une Contenance `capacity`, au barème de la `procedure` de sa
 *  voie. Seuils STRICTS, ou inclus où le barème le dit (fraction non arrondie pour éviter le faux palier aux bornes).
 *  MDG 54 l.71-76 ; MSRC 32 l.31 ; EER 014 l.37. PUR. */
export function cargoOverload(enc: number, capacity: number, procedure: ProcedureDeVoie, cat: Catalogue = catalogueDuProcessus()): CargoOverload {
  const ratio = capacity > 0 ? enc / capacity : 0;
  const { paliers, seuilInclus, pctPlafond } = BAREMES_DE_SURCHARGE[procedure](cat);
  let chosen: OverloadPalier | null = null;
  for (const p of paliers) if (seuilInclus ? ratio >= p.pctDepuis / 100 : ratio > p.pctDepuis / 100) chosen = p; // paliers croissants → dernier franchi
  return {
    ratioPct: Math.round(ratio * 100),
    palierId: chosen?.id ?? null,
    label: chosen ? chosen.label : t('cargo.chargeNominale'),
    mMod: chosen?.mMod ?? 0,
    drDeManoeuvre: chosen?.drDeManoeuvre ?? 0,
    canSail: ratio <= pctPlafond / 100,
  };
}

/** Enc entier maximum SANS surcharge : sous le premier palier du barème de la `procedure` (`cargoOverload`), au plus le
 *  plafond dur. MDG 54 l.71-76 ; MSRC 32 l.31 ; EER 014 l.37. PUR. */
export function overloadNominalMaxEnc(capacity: number, procedure: ProcedureDeVoie, cat: Catalogue = catalogueDuProcessus()): number {
  const { pctPlafond, paliers, seuilInclus } = BAREMES_DE_SURCHARGE[procedure](cat);
  const seuil = Math.min(pctPlafond, ...paliers.map((p) => p.pctDepuis));
  const enc = capacity * seuil / 100;
  return seuilInclus && seuil < pctPlafond ? Math.max(0, Math.ceil(enc) - 1) : Math.floor(enc);
}

/** Enc maximum EMBARQUABLE sous le plafond dur du barème de la `procedure`. MDG 54 l.76. PUR. */
export function overloadMaxEnc(capacity: number, procedure: ProcedureDeVoie, cat: Catalogue = catalogueDuProcessus()): number {
  return Math.floor(capacity * overloadHardCapPct(procedure, cat) / 100);
}

// ── Humeur de Manann (MDG 79 l.5-47) ──────────────────────────────────────────────────────────────────

/** Le score d'Humeur de Manann parmi les jauges `portees` d'un navire : celui de la jauge que désigne `humeur.jauge`. */
export const scoreDHumeur = (portees: JaugesPortees | undefined, cat: Catalogue): number =>
  scoreLu(etatDeLaJauge(portees, jaugeDuCatalogue(evenementsMaritimes(cat).humeur.jauge.id, cat)));

// ── Événements (MDG 79 l.11 + MDG 79 l.49-51) ────────────────────────────────────────────────────────────────

/** Les jours d'un événement de bord au suivant. MDG 79 l.11 */
export const JOURS_ENTRE_EVENEMENTS_DE_BORD: DiceSpec = { n: 1, sides: 10 };
/** Les heures de l'accostage à l'événement de port. MDG 79 l.50 */
export const HEURES_AVANT_L_EVENEMENT_DE_PORT: DiceSpec = { n: 2, sides: 10 };

/** Événement de bord NOMMÉ par son `id`. Pour forcer un tirage en recette (#332). */
export const seaBoardEventById = (id: string, cat: Catalogue = catalogueDuProcessus()): SeaEventDef | undefined => entreeDe('seaBoardEvents', id, cat);

/** Ce que l'Humeur `humeur` ajoute au dé des événements de port. MDG 79 l.50 */
export const modDeLEvenementDePort = (humeur: number, cat: Catalogue): number =>
  (humeur === 0 ? 0 : Math.sign(humeur) * evenementsMaritimes(cat).humeur.modDePort);

// ── Longs voyages TRÈS RAPIDES (MDG 78 l.21-37) ─────────────────────────────────────────────────────────

/** Ce que les DR de la Rude épreuve, l'Humeur `manannScore` et les semaines en mer ajoutent au dé du voyage rapide.
 *  MDG 78 l.28 */
export const modDuVoyageRapide = (crewDR: number, manannScore: number, semaines: number): number =>
  crewDR + Math.trunc(manannScore / 10) - semaines;

// ── Commerce maritime (MDG 81 l.4-129) ────────────────────────────────────────────────────────────────

/** Profil COMMERCIAL d'un port (Index des ports, MDG 81 l.132-195) — porté par le LIEU de la carte du monde
 *  (`MapPlace.port`, donnée d'auteur). `production` : ids de cargaison, ou `'commerce-mer'`/`'minimum-vital'`. */
export interface PortProfile {
  /** Taille du Lieu (1-4). */
  taille: number;
  /** Richesse du Lieu. */
  richesse: number;
  /** Colonne Production : ids de cargaison de la voie `mer`, marqueurs compris (`commerce-mer`, `minimum-vital`). */
  production: string[];
  /** Colonne Surplus : id → indice (+1, +2). */
  surplus?: Record<string, number>;
  /** Colonne Demande : id → indice. */
  demande?: Record<string, number>;
  /** Grand port cosmopolite (Marienburg/Lothern, MDG 81 l.38-44) : 3 cargaisons « commerce », marchands à 3d10+55. */
  cosmopolite?: boolean;
  /** Signal qui guide les navires vers le port (phare ou clocher) ; absent, aucun. MDG 64 l.29-47 */
  signal?: SignalDuPort;
}

/** ALTÉRATION du marché du port `placeId` posée par l'op `marcheDuPort`, jusqu'au départ du navire (`escale`)
 *  ou à son échéance d'horloge (minute `gameTime`) : bascule des colonnes de l'Index (`colonnes`),
 *  Demande accrue d'une cargaison (`demande`), ou lot offert à l'achat sous son prix de base (`offre`).
 *  MDG 79 l.171, l.174, l.177, l.181 */
export type AlterationDuMarche = { placeId: IdDeLieu; jusqua: 'escale' | number } & (
  | { colonnes: 'penurie' | 'saturation'; demande?: never; offre?: never }
  | { demande: { cargoId: string; delta: number }; colonnes?: never; offre?: never }
  | { offre: { cargoId: string; enc: number; remisePct: number }; colonnes?: never; demande?: never }
);

/** Les altérations du port `placeId` encore actives à la minute `now`, dans leur ordre de pose. PUR. */
export const alterationsDuPort = (alterations: readonly AlterationDuMarche[], placeId: IdDeLieu, now: number): AlterationDuMarche[] =>
  alterations.filter((a) => a.placeId === placeId && (a.jusqua === 'escale' || a.jusqua > now));

/** Le profil de marché du port sous ses altérations, dans leur ordre de pose. Pénurie (MDG 79 l.171) : les marchandises
 *  de la Production ne sont plus disponibles, celles du Surplus passent en Production. Saturation (MDG 79 l.181) : les
 *  marchandises de la Production passent en Surplus à +1, le Surplus double. Les marqueurs de la colonne
 *  Production (`commerce-mer`, `minimum-vital`) restent. Demande (MDG 79 l.177) : l'indice de la cargaison croît. PUR. */
export function profilDuMarche(port: PortProfile, alterations: readonly AlterationDuMarche[], cat: Catalogue = catalogueDuProcessus()): PortProfile {
  return alterations.reduce<PortProfile>((p, a) => {
    if (a.demande) return { ...p, demande: { ...p.demande, [a.demande.cargoId]: (p.demande?.[a.demande.cargoId] ?? 0) + a.demande.delta } };
    if (!a.colonnes) return p;
    const marqueurs = p.production.filter((id) => !findCargoById(id, cat));
    const marchandises = p.production.filter((id) => findCargoById(id, cat));
    const surplus = p.surplus ?? {};
    if (a.colonnes === 'penurie') return { ...p, production: [...marqueurs, ...Object.keys(surplus).filter((id) => !marqueurs.includes(id))], surplus: {} };
    return {
      ...p,
      production: marqueurs,
      surplus: { ...tableTotale(marchandises, () => 1), ...Object.fromEntries(Object.entries(surplus).map(([id, n]) => [id, n * 2])) },
    };
  }, port);
}

/** Cargaison ALÉATOIRE de la saison (MDG 81 l.95-111) : d100 dans la colonne saisonnière (tableau MARITIME). PUR. */
export function rollRandomCargo(season: Season, lancer: LancerUnDe, cat: Catalogue = catalogueDuProcessus()): CargoDef {
  return rollSeasonalCargo(VOIE_MARITIME, season, lancer, cat);
}

/** Enc DISPONIBLE d'une cargaison à l'achat (MDG 81 l.18-26) : « additionnez la Taille et la Richesse du
 *  Lieu à tout Surplus de cette cargaison et multipliez le résultat par 1d10 × 10. Si le d10 donne
 *  un 1 … aucune cargaison de ce type ». PUR. */
export function rollCargoAvailability(port: PortProfile, cargoId: string, lancer: LancerUnDe, cat: Catalogue = catalogueDuProcessus()): { d: number; enc: number } {
  const d = lancer(DE_DIX);
  if (d === 1) return { d, enc: 0 };
  const surplus = port.surplus?.[cargoId] ?? 0;
  return { d, enc: (port.taille + port.richesse + surplus) * d * cargaisonsMaritimes(cat).achat.multiplicateurDeDisponibilite };
}

/** Compétence Marchandage d'un commerçant pris au hasard (MDG 81 l.31 : 3d10+40 ; deux 10+ → Négociateur.
 *  Marienburg/Lothern MDG 81 l.43 : 3d10+55 ; un 10 suffit). PUR. */
export function rollMerchantSkill(cosmopolite: boolean, lancer: (de: DiceSpec, rang: number) => number, cat: Catalogue = catalogueDuProcessus()): { value: number; negotiator: boolean } {
  const { achat } = cargaisonsMaritimes(cat);
  const spec = cosmopolite ? achat.competenceGrandPort : achat.competenceDuMarchand;
  const dice = Array.from({ length: spec.d10 }, (_, k) => lancer(DE_DIX, k + 1));
  const tens = dice.filter((d) => d >= 10).length;
  return { value: dice.reduce((a, b) => a + b, 0) + spec.plus, negotiator: cosmopolite ? tens >= 1 : tens >= 2 };
}

/** DR de camp du Marchandage d'ACHAT (MDG 81 l.29-35). PUR — écart de camp ouvert en #3002. */
export function buySellerDR(partial: boolean, surplus: boolean, cat: Catalogue = catalogueDuProcessus()): number {
  const { achat } = cargaisonsMaritimes(cat);
  return (partial ? achat.drVendeurAchatPartiel : 0) + (surplus ? achat.drVendeurSurplus : 0);
}

/** Relation d'un port à une cargaison à la VENTE (MDG 81 l.54-66). PUR. */
export type SellRelation = 'sansProduction' | 'production' | 'surplus';
/** La `SellRelation` du port `port` à la cargaison `cargoId`. */
export function sellRelation(port: PortProfile, cargoId: string, cat: Catalogue = catalogueDuProcessus()): SellRelation {
  if ((port.surplus?.[cargoId] ?? 0) > 0) return 'surplus';
  if (port.production.includes(cargoId) && !isTradeHubColumn(port.production, cat)) return 'production';
  return 'sansProduction';
}

/** Les Tests qu'une vente de cargaison demande dans un port. */
export interface SellChance {
  /** Test de Ragot PRÉALABLE requis (ports qui produisent le bien) — `null` = pas de Test. */
  ragot: { difficulty: Difficulty } | null;
  /** Nombre visé du d100 « trouver un acheteur » (après le Ragot éventuel). */
  cible: number;
  /** ±DR du vendeur aux Tests de Marchandage de la vente (MDG 81 l.81-91). */
  drDuVendeur: number;
}

/** Chances de TROUVER UN ACHETEUR + DR de Marchandage à la vente (MDG 81 l.50-91). `milles` = distance
 *  parcourue par le bateau (MDG 81 l.59 : « plus de 100 milles » requis pour vendre à un port producteur —
 *  sinon traité comme un port en Surplus, MDG 81 l.61). PUR. */
export function sellChance(port: PortProfile, cargoId: string, milles: number, cat: Catalogue = catalogueDuProcessus()): SellChance {
  const { vente } = cargaisonsMaritimes(cat);
  let rel = sellRelation(port, cargoId, cat);
  if (rel === 'production' && milles < vente.ragotSiProduction.millesMin) rel = 'surplus'; // MDG 81 l.61
  const demand = port.demande?.[cargoId] ?? 0;
  if (rel === 'sansProduction') {
    return {
      ragot: null,
      cible: (port.taille + demand) * vente.cibleParTailleSansProduction + (isTradeHubColumn(port.production, cat) ? vente.bonusDeCommerce : 0),
      drDuVendeur: vente.drDuVendeur.sansProduction + (demand > 0 ? vente.drDuVendeur.demande : 0),
    };
  }
  if (rel === 'production') {
    return { ragot: { difficulty: vente.ragotSiProduction.difficulty }, cible: port.taille * vente.ragotSiProduction.cibleParTaille, drDuVendeur: vente.drDuVendeur.production };
  }
  return { ragot: { difficulty: vente.ragotSiSurplus.difficulty }, cible: port.taille * vente.ragotSiSurplus.cibleParTaille, drDuVendeur: vente.drDuVendeur.surplus };
}

/** PRIX D'OFFRE d'un acheteur trouvé (MDG 81 l.68-77) : % du prix de base selon Richesse + Taille + Demande. PUR.
 *  La table commence à 1 et sa dernière bande est ouverte : une somme SOUS la table ne peut venir que
 *  d'un profil hors des indices imprimés (`defs-scenes/worldmap.ts` borne la saisie à 1..4 / 1..5).
 *  Le refus nomme la somme, ses termes et la cargaison. MDG 81 l.71-76 */
export function offerPricePct(port: PortProfile, cargoId: string, cat: Catalogue = catalogueDuProcessus()): number {
  const sum = port.richesse + port.taille + (port.demande?.[cargoId] ?? 0);
  const bandes = bandesDuPrixDOffre(cat);
  const i = findTableEntryIndex(bandes, sum);
  if (i < 0) {
    throw new Error(
      `Prix d'offre : Richesse (${port.richesse}) + Taille (${port.taille}) + Demande (${port.demande?.[cargoId] ?? 0}) = ${sum}, hors du tableau (MDG 81 l.71-76, bandes 1 à « 4 ou plus ») — cargaison ${cargoId}.`,
    );
  }
  return 100 + bandes[i].pct;
}

/** BRADER une cargaison invendable (MDG 81 l.92) : « pour un quart de son prix de base dans n'importe quel
 *  Lieu … "commerce" … ou … Demande pour ce bien ». `null` si le port ne s'y prête pas. PUR. */
export function dumpingPricePct(port: PortProfile, cargoId: string, cat: Catalogue = catalogueDuProcessus()): number | null {
  return isTradeHubColumn(port.production, cat) || (port.demande?.[cargoId] ?? 0) > 0 ? cargaisonsMaritimes(cat).vente.pctDeBradage : null;
}

/** Issue du COMMERCE D'OPPORTUNITÉ (Activité en mer, MDG 80 l.13-23) : Test étendu de Marchandage Complexe
 *  (−10), 10 DR en ≤ 3 tentatives — échec de 6 DR → tout perdu ; échec → moitié ; succès → +10 % ;
 *  succès de 6 DR (16+) → +20 %. Renvoie le % de l'investissement récupéré. PUR. */
export function opportunityTradePct(totalDR: number, cat: Catalogue = catalogueDuProcessus()): number {
  const { drCible: need, issues: outcomes } = commerceDOpportunite(cat);
  for (const o of outcomes) {
    if (o.on === 'echec' && o.manquantMin != null && totalDR <= need - o.manquantMin) return 100 + o.pct;
  }
  if (totalDR < need) return 100 + (outcomes.find((o) => o.on === 'echec' && o.manquantMin == null)?.pct ?? -50);
  for (const o of outcomes) {
    if (o.on === 'reussite' && o.drSupplementaireMin != null && totalDR >= need + o.drSupplementaireMin) return 100 + o.pct;
  }
  return 100 + (outcomes.find((o) => o.on === 'reussite' && o.drSupplementaireMin == null)?.pct ?? 10);
}
