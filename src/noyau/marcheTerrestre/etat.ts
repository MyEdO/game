/** L'état du marché d'une halle et ce que l'achat et la vente en partagent. */
import type { IdDeLieu } from '../../lib/idDeLieu';
import { type TestResult } from '../../engine/tests';
import { type TirerAuLot } from '../etalLotFlow';
import type { PlayerText } from '../../i18n/playerText';
import { t } from '../../i18n';
import { jetDeLOpposant, type IssueConclue } from '../negoceDeCargaison';
import { garanti } from '../../lib/garanti';
import { auSou } from '../../engine/money';
import { type LandMarketProfile, rollMerchantSkill, partialSurchargePct, type RumeurDePrix, type QualiteSecreteDuVin } from '../../engine/landCargo';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import type { IdDeCompagnie } from '../designations';
import { rumeursDePrix } from '../rumeurs';
import type { Jeu } from '../etat';
import { avecSigne } from '../../lib/avecSigne';
import type { TermesDuNegoce } from '../../engine/bargain';
import type { Get, Set } from '../flowTypes';
import { type EntreeDuJournal } from '../../engine/journal';
import { LAND_BUY_BARGAIN_KIND, LAND_SELL_BARGAIN_KIND } from './genres';

/** Une offre d'achat générée à l'étape (MSRC 40 l.33-39) — Enc disponible + prix de base NOTÉ en CO par point d'Enc
 *  (`landCargoBasePrice` ; le Vin fige sa qualité secrète / son prix ICI, MSRC 40 l.89-100). `wine` : cargaison à
 *  qualité incertaine. `id` désigne l'offre dans toute la halle : sa cargaison, précédée de son statut sous le manteau ;
 *  `statut` et `nature` : ceux d'une offre de contrebande ; `stockDe` : l'offre dont elle remplace la marchandise et dont
 *  elle partage la quantité. Salzenmund 71 l.71-81 ; AA 22 l.88 */
export interface LandOffer {
  id: string;
  stockDe?: string;
  cargoId: string;
  statut?: string;
  nature?: string;
  label: string;
  enc: number;
  basePrice: number;
  wine: boolean;
  qualiteSecreteDuVin?: QualiteSecreteDuVin;
  /** Vin évalué (l.95) : le rang révélé (`wineEvalReveal`) dans `qualiteSecreteDuVin.libelles`, et `fiable` : le Test
   *  d'Évaluation a réussi. Absent tant que le lot n'a pas été évalué. */
  vinEvalue?: { rang: number; fiable: boolean };
  /** L'issue du Marchandage d'achat de l'offre, conclu ou refusé : un rachat se fait à son prix, sans remarchander.
   *  Absente tant que l'offre n'a pas été marchandée. CRB 028 l.182 */
  marchandage?: IssueConclue;
}

/** État MARCHÉ TERRESTRE ouvert (généré une fois à l'arrivée — les d100 de disponibilité ne se re-tirent pas
 *  par rendu, comme l'écran Port). La rumeur commerciale n'est PAS ici : elle vit sur le board persistant
 *  `store.rumeurs` (MSRC 40 l.174 : elle vise un AUTRE Lieu), relue au carnet (`carnetEnVue`). */
export interface LandMarketState {
  /** La compagnie qui s'y tient ; absente : celle du groupe. MyEdO/game#7625 */
  compagnie?: IdDeCompagnie;
  placeId: IdDeLieu;
  label: string;
  market: LandMarketProfile;
  offers: LandOffer[];
  /** Réplique de halle de l'hôte (surcharge de lieu `market.hostLine`, sinon défaut partagé du catalogue
   *  `lieux-services.json` id `marche`) — rendue par le bandeau `SpeakerBanner`. */
  hostLine?: string;
  /** Bande d'ambiance (surcharge de lieu `market.backdrop`, sinon défaut du catalogue) — slot `backdrop`
   *  du `ScreenShell`. */
  backdrop?: string;
  /** L'achat en composition (`fenetreChoisir('marcheDeTerre', …)`). */
  achat?: import('../cargaison').BrouillonDAchat;
}

export const log = (get: Get, _set: Set, lines: EntreeDuJournal[]) => {
  if (lines.length) get().ecrireAuJournal(lines);
};

/** La rumeur du milieu que la compagnie du groupe a entendue et qui offre une cargaison à la halle `st`. Salzenmund 71 l.98-113 */
export const rumeurDOffre = (s: Jeu, st: LandMarketState): RumeurDePrix | undefined =>
  rumeursDePrix(s).find((r) => r.table === 'contrebande.json' && r.sens === 'offre' && r.porteur === s.compagnieDuGroupe && r.placeId === st.placeId);

/** Le statut `id` du générateur de contrebande. Salzenmund 71 l.71-81 */
export const statutDeContrebande = (id: string, cat: Catalogue) =>
  garanti(cat['contrebande.json'].generateur.entries.find((e) => e.id === id), id, 'statut de contrebande');

/** Prix d'un lot en CO, arrondi au sou : `basePrice` en CO par point d'Enc, majoré pour un lot `partiel`
 *  (MSRC 40 l.126), puis `pct`, l'effet du Marchandage (MSRC 40 l.122). */
export function prixDuLotDeCargaison(enc: number, basePrice: number, partiel: boolean, pct: number, cat: Catalogue = catalogueDuProcessus()): number {
  return auSou(enc * basePrice * (1 + (partiel ? partialSurchargePct(cat) : 0) / 100) * (1 + pct / 100));
}

/** L'enjeu du Marchandage à la halle, au genre `kind` : celui du commerce, ou celui de la contrebande, `illicite`, à ses
 *  `termes`. MSRC 40 l.122, l.152 ; Salzenmund 71 l.59, l.81 */
export function enjeuDuMarchandage(kind: typeof LAND_BUY_BARGAIN_KIND | typeof LAND_SELL_BARGAIN_KIND, illicite: 'contrebande-achat-marchandage' | 'contrebande-vente-marchandage', termes: TermesDuNegoce | undefined, cat: Catalogue) {
  if (!termes) return combatStakeRef(kind, undefined, cat);
  const { gagne, perdu } = termes;
  return combatStakeRef(illicite, { values: {
    gagne: avecSigne(gagne.pct), gagneNegociateur: avecSigne(gagne.pctNegociateur ?? gagne.pct),
    perdu: avecSigne(perdu.pct), perduNegociateur: avecSigne(perdu.pctNegociateur ?? perdu.pct),
  } }, cat);
}

/** Le marchand de rencontre, nommé `label`, sa valeur de Marchandage au lot, et son jet. MSRC 40 l.124 */
export function opposantDeRencontre(label: PlayerText, tirer: TirerAuLot, cat: Catalogue): { label: PlayerText; jet: TestResult } {
  const valeur = rollMerchantSkill((spec) => tirer({ id: 'competence', label: t('cargo.de.competence'), spec, auMJ: true }), cat);
  return { label, jet: jetDeLOpposant({ label, valeur }, tirer, cat) };
}
