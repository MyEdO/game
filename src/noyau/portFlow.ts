/**
 * ÉCRAN PORT (MDG 78 « Longs voyages ») — services au navire de campagne à quai, orchestrés côté
 * state (le moteur PUR vit dans `engine/seaVoyage` + `engine/shipBuild`, déjà testé) :
 *  - RÉPARATION / CARÉNAGE / AMÉLIORATIONS : `reparerAuPort` / `portCareenVessel` /
 *    `installerLAmelioration` (`voyageEnMer/chantier`, #30), actions du store ;
 *  - COMMERCE MARITIME (l.309-436) : achat (Type/Taille/Marchandage) et vente (Trouver un
 *    acheteur/Prix d'offre/Marchandage) + bradage (l.399), résolus ICI contre le moteur.
 *
 * Marchandage : MDG 81 l.29, l.78 ; LDB 59 l.43 — étape de cascade facultative, opposée au jet figé du commerçant
 * (`negoceDeCargaison`). L'achat se marchande ou se paie au prix plein (`etapeDAchat`), puis est annoncé et appliqué par
 * sa décision (`decisionDAchatAuPort`) ; la vente s'ouvre sur son étape de conclusion (`etapeDeConclusion`), qui
 * marchande, se conclut par `decisionDeVenteAuPort` ou se refuse.
 *
 * VENTE (`vendreAuPort`) : Ragot (jet de héros), recherche d'acheteur (dé de MONDE, `openWorldTest`), moitié du lot,
 * Marchandage, conclusion : chacun une étape de cascade, que l'applier de la précédente enchaîne (`chainStep`) ou
 * insère. Le BRADAGE (`jeterAuPort`) est synchrone : MDG 81 l.92.
 */
import { bateauxAQuai } from './bateauDuVoyage';
import { avecSigne } from '../lib/avecSigne';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Combatant } from '../engine/types';
import type { LancerUnDe } from '../engine/dice';
import { ouvrirEtal, ouvrirLeLot, rangerLEtal, type ContextesDeLot, type EtatDeLEtal, type RenduDuLot, type TirerAuLot } from './etalLotFlow';
import { accosteEnToutLieu, commerceDuLieu, lieuDuGroupe, placeById, portDuLieu, type MapPlace } from './worldMap';
import { visiblePlaces } from './routesDuPlan';
import { materielDeBord } from '../engine/feuDeCoque';
import { fixerLUsureDuMateriel } from './incendieDeCoque';
import { regarnirLesPieces } from './monde/coqueDeCampagne';
import { peutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import { bumpSL, estJete } from '../engine/tests';
import { entreeDeFait, faitDEquipage, type Applique } from '../engine/faits';
import {
  appliqueDuChoixDeNegoce,
  marchandeurDuGroupe,
  appliqueDuMarchandageDeVente,
  etapeDAchat,
  etapeDeConclusion,
  etapeDeLaMoitie,
  etapeDeMarchandage,
  entreesDuNegoce,
  issueDuNegoce,
  issueFigee,
  opposantMaritime,
  entreesDuPrixTelQuel,
  oppositionDuMarchand,
  ouvrirLeChoixDeNegoce,
  encPayable,
  porteurDuChoix,
  prixDeCargaisonLocale,
  prixDeVenteLocal,
  refusDuNegoce,
  sansMarchander,
  sourceDeVente,
  sansMarchandeur,
  type PrixAu,
  type TermesDeBradage,
  type DecisionDuNegoce,
  type IssueConclue,
  type IssueDuNegoce,
} from './negoceDeCargaison';
import { toBrass, fromBrass, PA_PER_CO, auSou, enCo, priceToMoney, type Money } from '../engine/money';
import {
  payFromGroup, distributeCredit, conditionCtxDe, refusDuMontant, debitsDesPorteurs, faitsDuMouvement, mouvementDeLaBourseDuGroupe, partsDuGain,
  porteursDeLaCotisation, type EtatDesConditions,
} from './bourseFlow';
import { remiseMaximaleDeMarchandage } from './etalDuMarchand';
import { refuserGeste } from './refusVisible';
import type { CrewRoleData } from '../data';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { navigationMaritime } from '../engine/seaNavigation';
import { catalogueDu } from '../engine/catalogueDu';
import { premiereVoie } from '../engine/coque';
import { propulsionsDuNavire } from '../engine/shipBuild';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { ajouterDeLEau, ajouterDesRations, embarquerLaCargaison, navireVise } from './navireOps';
import { applyVesselCrewLoss, effectifNominal, inscrireLesRecrues } from './shipCrew';
import { t } from '../i18n';
import { soldeDuRole, weeklyCrewWageBrass } from '../engine/crewMorale';
import {
  rollCargoAvailability, drDesCampsALAchat, rollRandomCargo,
  sellChance, offerPricePct, dumpingPricePct,
  alterationsDuPort, profilDuMarche,
  type PortProfile, type AlterationDuMarche,
} from '../engine/seaVoyage';
import { surLesDesTombes, type DemandeDe } from '../engine/faitsDOp';
import type { Formula } from '../engine/ops/formules';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { natureAuLieu } from '../engine/contrebande';
import {
  cargoBasePrice,
  cargoTotalEnc,
  findCargoById,
  isTradeHubColumn,
  prixParPointDEnc,
  type CargoLot,
  type CargoDef,
} from '../engine/cargo';
import { currentSeason } from '../engine/saisons';
import { MINUTES_PER_DAY } from '../engine/clock';
import { chainStep } from './enchainerEtape';
import type { CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import { openPartyTest, openWorldTest, ouvrirLEtape } from './rollSeam';
import { garanti } from '../lib/garanti';
import type { Get, Set } from './flowTypes';
import type { CampaignVessel, Jeu } from './etat';
import { vivrePerissable, type QuantitesDeCarburant, type QuantitesDeVivres } from '../engine/provisions';
import { facteurDuPrixDesAliments, refusDuPrixDesAliments } from './opsDIntermede';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeCargaison, IdDePorteurDeCargaison, IdDeRoleABord } from './designations';
import {
  encEmbarquable,
  encLibreNominale,
  surchargeDuNavireDeCampagne,
  espacesDEquipageOccupes,
  faitsDeCargaison,
  type NavireAuPort,
  naviresAuPort,
  leNavireChange,
} from './carriers';

import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { dataLabel } from '../data/schemas/dataLabel';
import type { PlayerText } from '../i18n/playerText';
import { entreeDeCompte, entreeDeDonnee, entreeDeRefus, entreeDeSansObjet, type EntreeDuJournal, type SourceDuFait } from '../engine/journal';
import { refermer } from './stateFields';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { entrepris } from './gardesDuTest';
import type { GestesDe } from './classesDesActions';

/** Une offre d'achat générée à l'escale (MDG 81 l.14-26) — Enc disponible + prix de base NOTÉ (le Vin fige son 3d10). */
export interface PortOffer {
  cargoId: string;
  label: string;
  enc: number;
  basePrice: number;
  /** Remise du vendeur sur le prix de base (op `marcheDuPort`, `offre`) : le prix demandé, pas le prix de base du lot
   *  embarqué. MDG 79 l.174 */
  remisePct?: number;
  /** Cargaison en Surplus du port (MDG 81 l.35 — écart de camp ouvert en #3002). */
  surplus: boolean;
  /** L'issue du Marchandage d'achat de l'offre, conclu ou refusé : un rachat se fait à son prix, sans remarchander.
   *  Absente tant que l'offre n'a pas été marchandée. CRB 028 l.182 */
  marchandage?: IssueConclue;
}

/** État PORT ouvert (généré une fois à l'escale — le d10 de disponibilité ne se re-tire pas par rendu). */
export interface PortState {
  placeId: IdDeLieu;
  label: string;
  /** id `naval-ports.json` du lieu-port (#217, `MapPlace.port.navalPort`) — source de la desc/région du
   *  catalogue pour l'en-tête du hub. Absent = port authoré sans référence de catalogue. */
  navalPort?: { id: string };
  port: PortProfile;
  offers: PortOffer[];
  /** L'achat en composition (`fenetreChoisir('port', …)`). */
  achat?: import('./cargaison').BrouillonDAchat;
}

const log = (get: Get, _set: Set, lines: EntreeDuJournal[]) => {
  if (lines.length) get().ecrireAuJournal(lines);
};

/** Lieu portuaire courant (place de la carte dont la scène EST la scène courante + `port`), son profil de marché à la
 *  Taille et à la Richesse en jeu du lieu (`portDuLieu`) sous les altérations actives (`profilDuMarche`). */
export function currentPort(get: () => EtatDeLEtal): { placeId: IdDeLieu; label: string; navalPort?: { id: string }; port: PortProfile; cosmopolite: boolean } | null {
  const s = get();
  const place = lieuDuGroupe(s);
  const duLieu = place && portDuLieu(place, conditionCtxDe(s));
  if (!place || !duLieu) return null;
  const port = profilDuMarche(duLieu, alterationsDuPort(s.alterationsDuMarche, place.id, s.gameTime), s.catalogue);
  return { placeId: place.id, label: place.label, navalPort: duLieu.navalPort, port, cosmopolite: !!duLieu.cosmopolite };
}

/** Les ports en fonction de la carte (`portDuLieu`) que le groupe connaît (`visiblePlaces`), hors le lieu de l'escale
 *  (`vessel.escale`). MDG 79 l.177, l.179 ; Lustria 86 l.30 ; MyEdO/game#7023 */
function autresPorts(s: EtatDeLEtal): MapPlace[] {
  const ctx = conditionCtxDe(s);
  return (s.worldMap ? visiblePlaces(s.worldMap, ctx) : []).filter((p) => p.id !== s.vessel?.escale && portDuLieu(p, ctx));
}

/** L'un des autres ports (`autresPorts`) au dé `lancer`, demandé dès qu'il y en a plusieurs ; `undefined` sans autre port. */
export function autrePortAuHasard(s: EtatDeLEtal, lancer: LancerUnDe): MapPlace | undefined {
  const ports = autresPorts(s);
  return ports[ports.length > 1 ? lancer({ n: 1, sides: ports.length }) - 1 : 0];
}

/** Résout l'op `marcheDuPort` sous la source `label`, ses quantités lues par `quantite` ; rend les lignes du journal, ou le dé
 *  qui manque encore à `des`. Le port de l'escale est le lieu où le navire est à quai (`vessel.escale`) ; la Demande vise un
 *  autre port de la carte tiré au hasard. MDG 79 l.171, l.174, l.177, l.181 */
export function alterLeMarche(
  get: Get, set: Set, o: Extract<GameOp, { op: 'marcheDuPort' }>, label: PlayerText, quantite: (f: Formula) => number, des: ReadonlyMap<string, number> | undefined,
): EntreeDuJournal[] | DemandeDe {
  const { gameTime: now, catalogue, worldMap } = get();
  const escale = get().vessel?.escale;
  const ici = escale && worldMap ? placeById(worldMap, escale) : undefined;
  const poser = (a: AlterationDuMarche): void => set({ alterationsDuMarche: [...get().alterationsDuMarche.filter((x) => x.jusqua === 'escale' || x.jusqua > now), a] });
  const marchandise = (tirer: (champ: string, libelle: PlayerText) => LancerUnDe) =>
    rollRandomCargo(currentSeason(now, catalogue), tirer('marchandise', t('op.marche.deMarchandise')), catalogue);
  if (o.demande !== undefined) {
    const tire = surLesDesTombes(des, (tirer) => {
      const port = autrePortAuHasard(get(), tirer('port', t('op.marche.dePort')));
      return port && { port, cargo: marchandise(tirer) };
    });
    if (tire.manque) return tire.manque;
    if (!tire.rendu) return [entreeDeSansObjet(label, { op: 'marcheDuPort', cause: 'sansAutrePort' })];
    const { port, cargo } = tire.rendu;
    const jours = quantite(o.jours);
    poser({ placeId: port.id, jusqua: now + jours * MINUTES_PER_DAY, demande: { cargoId: cargo.id, delta: o.demande } });
    return [entreeDeCompte({ flux: 'marche', quoi: 'demande', cargaison: { category: 'cargoes', id: cargo.id }, port: { id: port.id, nom: dataLabel(port.label) }, delta: o.demande, jours })];
  }
  if (!ici || !portDuLieu(ici, conditionCtxDe(get()))) return [entreeDeSansObjet(label, { op: 'marcheDuPort', cause: 'horsPort' })];
  if (o.colonnes !== undefined) {
    poser({ placeId: ici.id, jusqua: 'escale', colonnes: o.colonnes });
    return [entreeDeCompte({ flux: 'marche', quoi: o.colonnes, port: { id: ici.id, nom: dataLabel(ici.label) } })];
  }
  const tire = surLesDesTombes(des, marchandise);
  if (tire.manque) return tire.manque;
  const cargoId = tire.rendu.id;
  const enc = quantite(o.offre.enc);
  poser({ placeId: ici.id, jusqua: 'escale', offre: { cargoId, enc, remisePct: o.offre.remisePct } });
  return [entreeDeCompte({ flux: 'marche', quoi: 'offre', cargaison: { category: 'cargoes', id: cargoId }, enc, remisePct: o.offre.remisePct })];
}

/** Le navire du groupe `uid` qui commerce au port (`naviresAuPort`). PUR. */
const navireDuPort = (s: Jeu, uid: string | undefined): NavireAuPort | undefined => naviresAuPort(s).find((n) => n.uid === uid);

/** Prix de `enc` de l'offre `offre` en CO (MDG 81 l.13-43, MDG 79 l.174) : sa remise, puis `pct`, l'effet du Marchandage. */
function termesDAchatAuPort(s: Jeu & Partial<CatalogueDeLaPartie>, offre: Pick<PortOffer, 'cargoId' | 'basePrice' | 'remisePct'>) {
  const { facteur, refus } = prixDeCargaisonLocale(s, s.port?.placeId, offre.cargoId, catalogueDu(s));
  const prixGoldAu = (enc: number, pct: number) => auSou(enc * offre.basePrice * facteur * (1 - (offre.remisePct ?? 0) / 100) * (1 + pct / 100));
  return { prixGoldAu, refus };
}

/** Devis d'achat d'une cargaison à l'escale, AVANT Marchandage (après, au Marchandage consigné de l'offre) : Enc retenu (défaut : ce que la bourse paie,
 *  `encPayable`, de l'offre dans la place libre nominale, au moins 1) et sa borne `max` (l'offre ∩ le plafond dur, MDG 54 l.76), estimation, PLANCHER
 *  au meilleur Marchandage possible du groupe (`remiseMaximaleDeMarchandage`), entrée en surcharge
 *  (MDG 54 l.71-76), refus (`null` : le geste passe au Marchandage). Une bourse sous le plancher refuse avant
 *  le jet ; entre le plancher et le prix, elle se juge après le jet (`decisionDAchatAuPort`). SOURCE UNIQUE de
 *  `acheterAuPort` et de l'écran du port. PUR. */
export type DevisDAchatEnPort = { enc: number; max: number; estimationGold: number; plancherGold: number; surcharge: boolean } & (
  | { refus: null; offre: PortOffer }
  | { refus: RaisonDuRefus; offre?: PortOffer }
);

export function devisDAchatEnPort(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: IdDePorteurDeCargaison, cargoId: string, enc?: number): DevisDAchatEnPort {
  const offre = s.port?.offers.find((o) => o.cargoId === cargoId);
  const cat = catalogueDu(s);
  const navire = navireDuPort(s, porteurId);
  const libre = navire ? encLibreNominale(s, cat, navire) : 0;
  const max = offre && navire ? Math.min(offre.enc, encEmbarquable(s, cat, navire)) : 0;
  const termes = offre ? termesDAchatAuPort(s, offre) : null;
  // Une offre déjà marchandée se rachète à son issue consignée, sans remarchander. CRB 028 l.182
  const consigne = offre?.marchandage?.pct;
  const voulu = enc ?? (termes ? encPayable(s, 1, Math.min(max, Math.max(libre, 1)), (n) => enCo(termes.prixGoldAu(n, consigne ?? 0))) : 0);
  const want = Math.max(0, Math.min(Math.floor(voulu), max));
  const plancherGold = termes?.prixGoldAu(want, consigne ?? -remiseMaximaleDeMarchandage(s.party, cat)) ?? 0;
  const base = { enc: want, max, estimationGold: termes?.prixGoldAu(want, consigne ?? 0) ?? 0, plancherGold, surcharge: want > libre, offre };
  if (!offre) return { ...base, refus: { motif: 'offreRetiree' } };
  const plancher = enCo(plancherGold), horsBourse = refusDuMontant(s, plancher);
  const refus: RaisonDuRefus | null = !navire ? { motif: 'horsDuNavire' } : want <= 0 ? { motif: 'calePleine' }
    : termes?.refus?.raison ?? (horsBourse && plancherGold < base.estimationGold ? { motif: 'bourseSousPlancher', plancher } : horsBourse);
  return refus === null ? { ...base, offre, refus } : { ...base, refus };
}

/** Présence du navire de campagne à quai au lieu du groupe. MDG 81 l.13 ; MSRC 30 l.5-7 */
export function refusAQuai(s: Pick<Jeu, 'vessel' | 'compagnies' | 'compagnieDuGroupe' | 'worldMap'>): RaisonDuRefus | null {
  if (!s.vessel) return { motif: 'sansNavire' };
  return s.vessel.escale !== undefined && s.vessel.escale === lieuDuGroupe(s)?.id ? null : { motif: 'pasAQuai' };
}

/** Refus d'un geste maritime à quai : chantier, équipage, vivres et eau douce. */
export function refusDeGesteAQuai(s: Pick<Jeu, 'vessel' | 'compagnies' | 'compagnieDuGroupe' | 'worldMap'> & Partial<CatalogueDeLaPartie>): RaisonDuRefus | null {
  return refusAQuai(s)
    ?? (s.vessel && accosteEnToutLieu(s.vessel, catalogueDu(s)) ? { motif: 'gesteMaritimeIndisponible' } : null);
}

/** Génère les offres d'ACHAT de l'escale (MDG 81 l.14-26) : Production + Surplus (Enc = (Taille+Richesse+
 *  Surplus)×1d10×10, 1 → rien), et une cargaison aléatoire par « commerce » (3× si cosmopolite, MDG 81 l.41). */
export function ouvrirLePort(get: Get, set: Set): void {
  const refus = refusDuPort(get());
  if (refus) return void refuserGeste(get, set, refus);
  const { placeId, label } = garanti(currentPort(get), 'port', 'port du lieu');
  ouvrirEtal(get, set, { cible: 'port' }, placeId, t('port.titre', { lieu: label }));
}

/** Refus de `ouvrirLePort` : le lieu où se tient le groupe n'a pas de Port en fonction (`portDuLieu`), puis aucun
 *  de ses navires n'y est à quai, ni l'un des siens (`bateauxAQuai`), ni celui de campagne (`refusAQuai`) ; `null` : il s'ouvre. PUR. MDG 81 l.13 ; Lustria 86 l.30 */
export function refusDuPort(s: EtatDesConditions & Pick<Jeu, 'vessel' | 'possessions' | 'compagnies' | 'compagnieDuGroupe' | 'worldMap'>): RaisonDuRefus | null {
  const ici = lieuDuGroupe(s);
  if (!ici || !portDuLieu(ici, conditionCtxDe(s))) return { motif: 'sansPort' };
  return bateauxAQuai(s, s.compagnieDuGroupe).length ? null : refusAQuai(s);
}

/** Le GÉNÉRATEUR de l'étal portuaire. MDG 81 l.13-41 */
function genererEtalPort(s: EtatDeLEtal, _lot: object, tirer: TirerAuLot): RenduDuLot | null {
  const cur = currentPort(() => s);
  if (!cur) return null;
  const { gameTime, catalogue } = s;
  const season = currentSeason(gameTime, catalogue);
  const { port } = cur;
  const ids = new Set<string>();
  // Seules les MARCHANDISES de la colonne Production entrent au négoce : un marqueur de l'Index
  // (`echangeable: false`) n'est pas résolu par `findCargoById` et ne produit donc aucune offre.
  for (const p of port.production) if (findCargoById(p, catalogue)) ids.add(p);
  for (const surplus of Object.keys(port.surplus ?? {})) ids.add(surplus);
  const alterations = alterationsDuPort(s.alterationsDuMarche, cur.placeId, gameTime);
  // « commerce » → cargaison(s) aléatoire(s) (MDG 81 l.15/41), qu'une Pénurie retire avec la Production (MDG 79 l.171).
  if (isTradeHubColumn(port.production, catalogue) && !alterations.some((a) => a.colonnes === 'penurie')) {
    const draws = cur.cosmopolite ? 3 : 1;
    for (let n = 1; n <= draws; n++) ids.add(rollRandomCargo(season, (spec) => tirer({ id: `commerce-${n}`, label: t('port.de.commerce', { n }), spec }), catalogue).id);
  }
  const prixDeBase = (id: string, cargo: CargoDef): number => // le Vin fige son 3d10 ici (MDG 81 l.128)
    cargoBasePrice(cargo, season, (spec) => tirer({ id, label: t('lm.de.prix', { cargaison: cargo.label }), spec }), catalogue);
  // Une offre par cargaison à l'étal : le lot remisé tient la place de l'offre ordinaire tant qu'il en reste.
  const remisees = alterations.flatMap((a) => (a.offre && a.offre.enc > 0 ? [a.offre] : []));
  const offers: PortOffer[] = [];
  for (const cargoId of ids) {
    const cargo = findCargoById(cargoId, catalogue);
    if (!cargo || remisees.some((o) => o.cargoId === cargoId)) continue;
    const { enc } = rollCargoAvailability(port, cargoId, (spec) => tirer({ id: `disponibilite-${cargoId}`, label: t('port.de.disponibilite', { cargaison: cargo.label }), spec }), catalogue);
    if (enc <= 0) continue; // 1 sur le d10 → aucune de ce type (MDG 81 l.21)
    offers.push({ cargoId, label: cargo.label, enc, basePrice: prixDeBase(`prix-${cargoId}`, cargo), surplus: (port.surplus?.[cargoId] ?? 0) > 0 });
  }
  // MDG 79 l.174
  for (const [i, o] of remisees.entries()) {
    const cargo = garanti(findCargoById(o.cargoId, catalogue), o.cargoId, 'cargaison offerte');
    offers.push({
      cargoId: o.cargoId, label: t('port.offreRemisee', { label: cargo.label, pct: o.remisePct }), enc: o.enc,
      basePrice: prixDeBase(`prix-remise-${i + 1}`, cargo), remisePct: o.remisePct, surplus: false,
    });
  }
  return { offres: offers, poser: (_get, set) => set({ port: { placeId: cur.placeId, label: cur.label, navalPort: cur.navalPort, port: structuredClone(port), offers } }) }; // #2097
}

/** L'achat qu'une étape de Marchandage d'achat porte (`meta`), ou que le chemin sans marchandeur conclut, chargé sur le navire `porteurId`. */
export interface AchatAuPort { porteurId: IdDePorteurDeCargaison; cargoId: string; want: number; basePrice: number }

const achatDeLEtape = (step: CascadeStep): AchatAuPort => ({
  porteurId: step.meta?.porteurId ?? '', cargoId: step.meta?.cargoId ?? '', want: step.meta?.want ?? 0, basePrice: step.meta?.basePrice ?? 0,
});

/** Le dénouement de l'ACHAT au Marchandage `issue`, lu sur l'état : l'offre et la cale relues, l'Enc re-plafonné au
 *  plafond DUR de surcharge (MDG 54 l.76), le prix (MDG 81 l.13-43), le refus (offre disparue, cale pleine, bourse
 *  insuffisante), la surcharge (MDG 54 l.71-76). SOURCE UNIQUE de l'annonce, de l'applier
 *  `PORT_BUY_BARGAIN_KIND` et du chemin sans marchandeur. PUR. */
function decisionDAchatAuPort(s: Jeu & Partial<CatalogueDeLaPartie>, a: AchatAuPort, issue: IssueDuNegoce): DecisionDuNegoce<{ source: SourceDuFait; port: PortState; navire: NavireAuPort; offre: PortOffer; enc: number; prix: Money }> {
  const port = s.port;
  const navire = navireDuPort(s, a.porteurId);
  const offre = port?.offers.find((o) => o.cargoId === a.cargoId);
  if (!port || !navire || !offre) return refusDuNegoce([]);
  const cat = catalogueDu(s);
  const enc = Math.max(0, Math.min(a.want, offre.enc, encEmbarquable(s, cat, navire)));
  if (enc <= 0) return refusDuNegoce([entreeDeRefus({ motif: 'calePleine' })]);
  const { prixGoldAu, refus } = termesDAchatAuPort(s, { ...offre, basePrice: a.basePrice });
  if (refus) return refusDuNegoce([refus.entree]);
  const prixAu: PrixAu = (pct) => enCo(prixGoldAu(enc, pct));
  const prix = prixAu(issue.pct);
  const refusDeLaBourse = refusDuMontant(s, prix);
  if (refusDeLaBourse) return refusDuNegoce([...entreesDuPrixTelQuel(issue), entreeDeRefus(refusDeLaBourse), ...entreesDuNegoce(issue, 'achat', prixAu)]);
  const source = { libelle: t('port.actionBuy') };
  const lignes = [
    ...entreesDuPrixTelQuel(issue),
    ...faitsDeCargaison(s, navire.uid, [{ cargoId: a.cargoId, enc }], cargoTotalEnc(navire.cargo ?? []) + enc, source),
    ...faitsDuMouvement(s, debitsDesPorteurs(porteursDeLaCotisation(s), toBrass(prix)), -1, source),
  ];
  const over = navire.uid === s.vessel?.uid ? surchargeDuNavireDeCampagne(s, cat, enc) : null;
  if (over?.palierId) lignes.push(entreeDeDonnee({ category: 'vehicles', id: navire.vehicleId }, { nature: 'caleSurchargee', palier: dataLabel(over.label), pct: over.ratioPct, m: over.mMod, dr: over.drDeManoeuvre }));
  return { refus: false, port, navire, offre, enc, prix, source, applique: [...lignes, ...entreesDuNegoce(issue, 'achat', prixAu)] };
}

/** Conclut l'ACHAT décidé par `decisionDAchatAuPort` : débité, cargaison ajoutée à la cale, offre et altération
 *  épuisées. */
function conclureLAchatAuPort(get: Get, set: Set, a: AchatAuPort, issue: IssueDuNegoce): Applique {
  const d = decisionDAchatAuPort(get(), a, issue);
  if (d.refus) return d.applique;
  const { port: st, navire, enc } = d;
  const cargo: CargoLot = { uid: get().forgerUnId('it'), cargoId: a.cargoId, enc, basePriceGold: a.basePrice };
  payFromGroup(get, set, d.prix, { motif: 'cargaison', source: d.source });
  set({
    ...leNavireChange(get(), navire.uid, (n) => ({ ...n, cargo: [...(n.cargo ?? []), cargo] })),
    port: { ...st, offers: st.offers.map((o) => o.cargoId === a.cargoId ? { ...o, enc: o.enc - enc } : o).filter((o) => o.enc > 0) },
    // Le lot d'une offre d'escale s'épuise aussi dans son altération : l'étal regénéré ne le remet pas.
    alterationsDuMarche: get().alterationsDuMarche.map((x): AlterationDuMarche => (x.placeId === st.placeId && x.offre?.cargoId === a.cargoId
      ? { placeId: x.placeId, jusqua: x.jusqua, offre: { ...x.offre, enc: x.offre.enc - enc } } : x)),
  });
  return d.applique;
}

/** L'issue de l'étape de Marchandage d'achat jetée `step`. MDG 81 l.29-35 */
function issueDAchatAuPort(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep): IssueDuNegoce {
  return issueDuNegoce(s, step, 'achat', !!step.meta?.merchantNegotiator, catalogueDu(s));
}

/** L'étape de Marchandage d'achat sur la transaction et l'opposition `meta`. MDG 81 l.29-35 */
const marchandageDAchatAuPort = (s: Jeu & Partial<CatalogueDeLaPartie>, meta: CascadeStepMeta) => etapeDeMarchandage(s, s.party, PORT_BUY_BARGAIN_KIND, t('port.actionBuy'),
  combatStakeRef(PORT_BUY_BARGAIN_KIND, { values: { drDuVendeur: avecSigne(meta.drDuVendeur ?? 0), drDeLAcheteur: avecSigne(meta.drDeLAcheteur ?? 0) } }, catalogueDu(s)), meta, {}, catalogueDu(s));

/** ACHAT d'une cargaison : refus du devis, puis Marchandage opposé contre le commerçant (MDG 81 l.13-43), son jet
 *  et son DR de camp figés à l'ouverture (MDG 81 l.29-35). Le marchandeur marchande ou achète au prix plein
 *  (`etapeDAchat`) ; une bourse qui ne couvre pas le prix plein marchande d'office. Sans marchandeur dans le groupe,
 *  l'achat se conclut au prix de l'offre, et une offre déjà marchandée (`marchandage`), à son prix consigné, sans
 *  remarchander (CRB 028 l.182). */
export function acheterAuPort(get: Get, set: Set, porteurId: IdDePorteurDeCargaison, cargoId: string, enc: number): void {
  const devis = devisDAchatEnPort(get(), porteurId, cargoId, enc);
  if (devis.refus !== null) { refuserGeste(get, set, devis.refus); return; }
  const { offre: offer, enc: want } = devis;
  const achat: AchatAuPort = { porteurId, cargoId, want, basePrice: offer.basePrice };
  if (offer.marchandage || !marchandeurDuGroupe(get().party, get().catalogue)) {
    log(get, set, conclureLAchatAuPort(get, set, achat, offer.marchandage ? { pct: offer.marchandage.pct, negociateur: null } : sansMarchandeur()));
    return;
  }
  ouvrirLeLot(get, set, { cible: 'achatAuPort', ...achat }, t('cargo.leMarchand'));
}

/** Les dés du commerçant d'un achat au port, puis le choix du marchandeur, ou le Marchandage d'office d'une bourse qui ne
 *  couvre pas le prix plein. MDG 81 l.29-35 ; #3002 */
function genererLAchatAuPort(s: EtatDeLEtal, { porteurId, cargoId, want, basePrice }: AchatAuPort, tirer: TirerAuLot): RenduDuLot | null {
  const st = s.port;
  const offre = st?.offers.find((o) => o.cargoId === cargoId);
  if (!st || !offre) return null;
  const achat: AchatAuPort = { porteurId, cargoId, want, basePrice };
  const { label, jet, negociateur } = opposantMaritime(!!st.port.cosmopolite, t('cargo.leMarchand'), tirer, s.catalogue);
  const { drDuVendeur, drDeLAcheteur } = drDesCampsALAchat(want < offre.enc, offre.surplus, s.catalogue);
  return { poser: (get, set) => {
    const best = garanti(marchandeurDuGroupe(get().party, get().catalogue), cargoId, 'marchandeur de l’achat');
    const meta = { ...achat, merchantNegotiator: negociateur, drDuVendeur, drDeLAcheteur, opposed: oppositionDuMarchand(bumpSL(jet, drDuVendeur, undefined, s.catalogue), label, drDeLAcheteur) };
    const plein = decisionDAchatAuPort(get(), achat, sansMarchander(best));
    if (plein.refus) ouvrirLEtape(get, set, marchandageDAchatAuPort(get(), meta), t('port.actionBuy'));
    else ouvrirLeChoixDeNegoce(get, set, etapeDAchat(PORT_BUY_CHOICE_KIND, best, meta, plein), t('port.actionBuy'));
  } };
}

const PORT_BUY_CHOICE_KIND = 'port-achat-choix';
const PORT_BUY_BARGAIN_KIND = 'port-achat-marchandage';

/** Le lot `lotId` de la cale d'un navire du groupe (`naviresAuPort`), et le navire, au port ouvert. */
function lotALaCale(s: Jeu, lotId: IdDeCargaison) {
  const st = s.port;
  if (!st) return null;
  for (const navire of naviresAuPort(s)) {
    const lot = navire.cargo?.find((l) => l.uid === lotId);
    if (lot) return { st, navire, lot };
  }
  return null;
}

/** La vente qu'une étape de Marchandage de vente ou de conclusion porte (`meta`). */
interface VenteAuPort { lotId: IdDeCargaison; sellEnc: number; offerPct: number }

const venteDeLEtape = (step: Pick<CascadeStep, 'meta'>): VenteAuPort => ({
  lotId: step.meta?.lotId ?? '', sellEnc: step.meta?.sellEnc ?? 0, offerPct: step.meta?.offerPct ?? 100,
});

/** Le prix de la vente `v` du lot `lot` à la variation `pct` du Marchandage. MDG 81 l.76-90. PUR. */
function termesDeVenteAuPort(s: Jeu & Partial<CatalogueDeLaPartie>, v: VenteAuPort, lot: CargoLot) {
  const { facteur, taxePct, refus } = prixDeVenteLocal(s, s.port?.placeId, lot.cargoId, catalogueDu(s));
  const prixAu: PrixAu = (pct) =>
    enCo(v.sellEnc * lot.basePriceGold * (v.offerPct / 100) * (1 + pct / 100) * facteur);
  return { prixAu, taxePct, refus };
}

/** Le prix de la vente que l'étape de Marchandage `step` porte, son lot à la cale. */
const prixDuMarchandageDeVenteAuPort = (s: Jeu, step: CascadeStep): PrixAu => {
  const v = venteDeLEtape(step);
  return termesDeVenteAuPort(s, v, garanti(lotALaCale(s, v.lotId), v.lotId, 'lot de la vente marchandée').lot).prixAu;
};

/** Le dénouement de la VENTE au Marchandage `issue`, lu sur l'état : le lot relu, son prix (`termesDeVenteAuPort`).
 *  SOURCE UNIQUE de l'étape de conclusion, qui l'affiche, et de son application. Le prix fait par le Marchandage est un
 *  fait de son étape (`appliqueDuMarchandageDeVente`). PUR. */
function decisionDeVenteAuPort(s: Jeu & Partial<CatalogueDeLaPartie>, v: VenteAuPort, issue: IssueConclue): DecisionDuNegoce<{ source: SourceDuFait; navire: NavireAuPort; lot: CargoLot; prix: Money; credits: Record<string, Money> }> {
  const cale = lotALaCale(s, v.lotId);
  if (!cale) return refusDuNegoce([]);
  const { navire, lot } = cale;
  const { prixAu, taxePct, refus } = termesDeVenteAuPort(s, v, lot);
  if (refus) return refusDuNegoce([refus.entree]);
  const prix = prixAu(issue.pct);
  const credits = partsDuGain(s, prix);
  const source = sourceDeVente(t('port.actionSell'), taxePct);
  return { refus: false, navire, lot, prix, credits, source, applique: [
    ...entreesDuPrixTelQuel(issue),
    ...faitsDeCargaison(s, navire.uid, [{ cargoId: lot.cargoId, enc: -v.sellEnc }], cargoTotalEnc(navire.cargo ?? []) - v.sellEnc, source),
    ...faitsDuMouvement(s, credits, 1, source),
  ] };
}

/** Conclut la VENTE décidée par `decisionDeVenteAuPort` : retire le lot (ou la fraction vendue) de la cale, crédite
 *  la bourse. */
function conclureLaVenteAuPort(get: Get, set: Set, v: VenteAuPort, issue: IssueConclue): Applique {
  const d = decisionDeVenteAuPort(get(), v, issue);
  if (d.refus) return d.applique;
  const { navire, lot } = d;
  const cale = navire.cargo ?? [];
  const cargo = v.sellEnc >= lot.enc ? cale.filter((l) => l.uid !== v.lotId) : cale.map((l) => l.uid === v.lotId ? { ...l, enc: l.enc - v.sellEnc } : l);
  distributeCredit(get, set, d.prix, d.source, d.credits);
  set(leNavireChange(get(), navire.uid, (n) => ({ ...n, cargo })));
  return d.applique;
}

/** L'issue de l'étape de Marchandage de vente jetée `step`. MDG 81 l.82-90 */
function issueDeVenteAuPort(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep): IssueDuNegoce {
  return issueDuNegoce(s, step, 'vente', !!step.meta?.merchantNegotiator, catalogueDu(s));
}

/** L'étape de conclusion de la vente `v` à l'issue `issue`, lue sur l'état ; avec l'`opposition` du Marchandage pas
 *  encore joué, elle le propose. MDG 81 l.78 */
const conclusionDeVenteAuPort = (s: Jeu & Partial<CatalogueDeLaPartie>, v: VenteAuPort, issue: IssueDuNegoce, opposition?: CascadeStepMeta) =>
  etapeDeConclusion(s, PORT_SELL_CONCLUSION_KIND, { ...v }, issue, decisionDeVenteAuPort(s, v, issue), opposition, undefined, catalogueDu(s));

/** L'étape de Marchandage de vente sur la transaction et l'opposition `meta` ; annulée, la conclusion au prix d'offre,
 *  au marchandeur `porteur`, la remplace. MDG 81 l.78-90 */
const marchandageDeVenteAuPort = (s: Jeu & Partial<CatalogueDeLaPartie>, meta: CascadeStepMeta, porteur: Combatant) => etapeDeMarchandage(s, s.party, PORT_SELL_BARGAIN_KIND, t('port.actionSell'),
  combatStakeRef(PORT_SELL_BARGAIN_KIND, { values: { drDuVendeur: avecSigne(meta.drDuVendeur ?? 0) } }, catalogueDu(s)), meta,
  { remplacement: [conclusionDeVenteAuPort(s, venteDeLEtape({ meta }), sansMarchander(porteur))] }, catalogueDu(s));

/** 3. La conclusion au prix d'offre, qui propose le Marchandage opposé contre l'acheteur (`genererLaVenteAuPort`) ; sans
 *  marchandeur dans le groupe, elle s'ouvre sans Marchandage. MDG 81 l.78-90 */
function openPortSellBargainStep(get: Get, set: Set, lotId: IdDeCargaison, sellEnc: number): void {
  const s = get();
  const cale = lotALaCale(s, lotId);
  if (!cale) return;
  if (!marchandeurDuGroupe(s.party, s.catalogue)) {
    ouvrirLeChoixDeNegoce(get, set, conclusionDeVenteAuPort(s, venteALOffre(s, cale, sellEnc), sansMarchandeur()), t('cargo.conclusionDeVente'));
    return;
  }
  ouvrirLeLot(get, set, { cible: 'venteAuPort', lotId, sellEnc }, t('cargo.lAcheteur'));
}

/** La vente de `sellEnc` points du lot à la cale, au prix d'offre du port. MDG 81 l.76 */
const venteALOffre = (s: EtatDeLEtal, { st, lot }: NonNullable<ReturnType<typeof lotALaCale>>, sellEnc: number): VenteAuPort =>
  ({ lotId: lot.uid, sellEnc, offerPct: offerPricePct(st.port, lot.cargoId, s.catalogue) });

/** Les dés de l'acheteur d'une vente au port, puis sa conclusion, le DR de relation du port au bien porté par le groupe.
 *  MDG 81 l.78-90 */
function genererLaVenteAuPort(s: EtatDeLEtal, { lotId, sellEnc }: ContextesDeLot['venteAuPort'], tirer: TirerAuLot): RenduDuLot | null {
  const cale = lotALaCale(s, lotId);
  if (!cale) return null;
  const { label, jet, negociateur } = opposantMaritime(!!cale.st.port.cosmopolite, t('cargo.lAcheteur'), tirer, s.catalogue);
  const { drDuVendeur } = sellChance(cale.st.port, cale.lot.cargoId, cale.navire.lastVoyageMilles ?? 0, s.catalogue);
  const vente = venteALOffre(s, cale, sellEnc);
  return { poser: (get, set) => {
    const best = garanti(marchandeurDuGroupe(get().party, get().catalogue), lotId, 'marchandeur de la vente');
    const opposition = { merchantNegotiator: negociateur, drDuVendeur, opposed: oppositionDuMarchand(jet, label, drDuVendeur) };
    ouvrirLeChoixDeNegoce(get, set, conclusionDeVenteAuPort(get(), vente, sansMarchander(best), opposition), t('cargo.conclusionDeVente'));
  } };
}

const PORT_SELL_BARGAIN_KIND = 'port-vente-marchandage';
const PORT_SELL_CONCLUSION_KIND = 'port-vente-conclusion';
// Le devis du jet tient compte de la remise du port et de la fraction vendue.
export function devisMarchandeAuPort(s: Jeu & Partial<CatalogueDeLaPartie>, step: CascadeStep) {
  if (step.kind === PORT_BUY_BARGAIN_KIND) {
    const a = achatDeLEtape(step);
    const offre = s.port?.offers.find((o) => o.cargoId === a.cargoId);
    const navire = navireDuPort(s, a.porteurId);
    if (!offre || !navire) return;
    const enc = Math.min(a.want, offre.enc, encEmbarquable(s, catalogueDu(s), navire));
    const { prixGoldAu } = termesDAchatAuPort(s, { ...offre, basePrice: a.basePrice });
    return { sens: 'achat' as const, lot: offre.label, enc, estimation: enCo(prixGoldAu(enc, 0)) };
  }
  if (step.kind !== PORT_SELL_BARGAIN_KIND) return;
  const v = venteDeLEtape(step);
  const lot = lotALaCale(s, v.lotId)?.lot;
  if (!lot) return;
  return { sens: 'vente' as const, lot: findCargoById(lot.cargoId, catalogueDu(s))?.label, enc: v.sellEnc, estimation: termesDeVenteAuPort(s, v, lot).prixAu(0) };
}

const PORT_SELL_HALF_KIND = 'port-vente-moitie';

/** 2. Trouver un acheteur (dé de MONDE par `openWorldTest`, MDG 81 l.55) : cible = `chance.cible`.
 *  Échec sur la 1ʳᵉ tentative SANS Ragot préalable → le meneur propose la moitié du lot (`etapeDeLaMoitie`), 2ᵉ
 *  tentative (`attempt:2`), ou renonce. */
function openPortSellBuyerStep(get: Get, set: Set, lotId: IdDeCargaison, sellEnc: number, allowHalfRetry: boolean, attempt: 1 | 2): void {
  const cale = lotALaCale(get(), lotId);
  if (!cale) return;
  const { st, navire, lot } = cale;
  const milles = navire.lastVoyageMilles ?? 0;
  const chance = sellChance(st.port, lot.cargoId, milles, get().catalogue);
  openWorldTest(get, set, {
    actionLabel: t('port.buyerSearch'),
    cible: chance.cible,
    verdict: { reussite: t('seuil.acheteurTrouve'), echec: t('seuil.aucunAcheteur') },
  }, PORT_SELL_BUYER_KIND, { lotId, sellEnc, retryHalf: allowHalfRetry, attempt });
}

const PORT_SELL_BUYER_KIND = 'acheteurAuPort';

/** 1. Test de Ragot PRÉALABLE éventuel (port qui produit / Surplus, MDG 81 l.60-66, jet de héros). Aucun
 *  candidat au Ragot : le Test que personne ne peut tenter (`refusPersonneNePeutTenter`), aucun jet à ouvrir. */
const PORT_SELL_GOSSIP_KIND = 'port-vente-ragot';

/** Refus d'un lot illicite au lieu du port `st` : il ne s'y vend ni ne s'y brade, papiers compris ; `null` sinon.
 *  MyEdO/game#7473 */
function refusDeLIllicite(s: Jeu & Partial<CatalogueDeLaPartie>, st: PortState, lot: CargoLot): RaisonDuRefus | null {
  const trafic = s.worldMap ? placeById(s.worldMap, st.placeId)?.market?.trafic : undefined;
  return natureAuLieu(lot, trafic, catalogueDu(s)) === undefined ? null : { motif: 'cargaisonIllicite', cargaison: { id: lot.cargoId } };
}

export function refusDeVenteAuPort(s: Jeu & Partial<CatalogueDeLaPartie>, lot: CargoLot): RaisonDuRefus | null {
  return s.port ? refusDeLIllicite(s, s.port, lot) ?? prixDeCargaisonLocale(s, s.port.placeId, lot.cargoId, catalogueDu(s)).refus?.raison ?? null : null;
}

/** VENTE d'un lot de cargaison (MDG 81 l.46-91) : trouver un acheteur (relation du port au bien),
 *  Prix d'offre (% du prix de base par Richesse+Taille+Demande), Marchandage opposé (vendeur PJ +DR).
 *  Retire le lot vendu de la cale, crédite la bourse. CASCADE (Ragot → acheteur → Marchandage → conclusion) —
 *  chaque étape routée par la policy M/V/I (cf. docstring d'en-tête). */
export function vendreAuPort(get: Get, set: Set, lotId: IdDeCargaison): void {
  const s = get();
  if (!s.port) return;
  const cale = lotALaCale(s, lotId);
  if (!cale) { refuserGeste(get, set, { motif: 'horsDuNavire' }); return; }
  const refus = refusDeVenteAuPort(s, cale.lot);
  if (refus) { refuserGeste(get, set, refus); return; }
  if (decharger(get, set, lotId)) return;
  const { st, navire, lot } = garanti(lotALaCale(get(), lotId), lotId, 'lot vendu');
  const milles = navire.lastVoyageMilles ?? 0;
  const chance = sellChance(st.port, lot.cargoId, milles, get().catalogue);

  if (chance.ragot) {
    if (!s.party.some((h) => peutTenter(h, { skill: { id: 'ragot' } }, s.catalogue))) {
      log(get, set, [entreeDeRefus(refusPersonneNePeutTenter({ skill: { id: 'ragot' } }))]);
      return;
    }
    openPartyTest(get, set, {
      skill: { id: 'ragot' },
      actionLabel: t('port.buyerSearch'),
      difficulty: chance.ragot.difficulty,
      stake: combatStakeRef(PORT_SELL_GOSSIP_KIND, undefined, s.catalogue),
    }, PORT_SELL_GOSSIP_KIND, { lotId });
    return;
  }
  openPortSellBuyerStep(get, set, lotId, lot.enc, true, 1);
}

/** Décharge le lot `lotId` (`dechargerLeLot`) ; `true` quand la perte l'a vidé : il n'y a plus rien à vendre. */
function decharger(get: Get, set: Set, lotId: IdDeCargaison): boolean {
  const lignes = dechargerLeLot(get, set, lotId);
  if (lignes.length) log(get, set, lignes);
  return !lotALaCale(get(), lotId);
}

/** Au DÉCHARGEMENT du lot `uid` dans le port de l'escale : la perte en attente (`perteAuDechargement`) le
 *  frappe, puis est levée ; rend le journal. MDG 79 l.169 */
function dechargerLeLot(get: Get, set: Set, uid: string): EntreeDuJournal[] {
  const { navire, lot } = garanti(lotALaCale(get(), uid), uid, 'lot déchargé');
  const perte = navire.perteAuDechargement;
  if (perte === undefined) return [];
  const perdus = Math.min(perte, lot.enc);
  const cargo = (navire.cargo ?? []).flatMap((l) => (l.uid !== uid ? [l] : l.enc > perdus ? [{ ...l, enc: l.enc - perdus }] : []));
  set(leNavireChange(get(), navire.uid, (n) => {
    const reste = { ...n, cargo };
    delete reste.perteAuDechargement;
    return reste;
  }));
  return perdus ? faitsDeCargaison(get(), navire.uid, [{ cargoId: lot.cargoId, enc: -perdus }], cargoTotalEnc(cargo), { libelle: t('eff.sourcePerteAuDechargement') }) : [];
}

/** Termes et refus de bradage du lot `lot` au port ouvert : lot illicite (`refusDeLIllicite`), port qui ne rachète pas ce lot (`dumpingPricePct` nul,
 *  MDG 81 l.92) ; `null` sinon. Tombe dans `jeterAuPort`, lu par l'écran. */
function termesDeBradageAuPort(s: Jeu & Partial<CatalogueDeLaPartie>, st: PortState, lot: CargoLot): TermesDeBradage {
  const cat = catalogueDu(s);
  const { cargoId } = lot;
  const pct = dumpingPricePct(st.port, cargoId, cat);
  const local = prixDeVenteLocal(s, st.placeId, cargoId, cat);
  return { pct, facteur: local.facteur, taxePct: local.taxePct,
    refus: refusDeLIllicite(s, st, lot) ?? (pct == null ? { motif: 'dumpRefused', cargaison: { id: cargoId } } : local.refus?.raison ?? null) };
}

export function refusDeBradageEnPort(s: Jeu & Partial<CatalogueDeLaPartie>, lot: CargoLot): RaisonDuRefus | null {
  return s.port ? termesDeBradageAuPort(s, s.port, lot).refus : null;
}

const prixBradeAuPort = (lot: CargoLot, pct: number, facteur: number) =>
  enCo(lot.enc * lot.basePriceGold * (pct / 100) * facteur);

/** Prix d'offre du lot entier. Le Ragot éventuel précède le dé d'acheteur. MDG 81 l.55-92 */
export function devisDeVenteAuPort(s: Jeu, lot: CargoLot, cat: Catalogue) {
  const st = garanti(s.port, lot.uid, 'port de la vente');
  const chance = sellChance(st.port, lot.cargoId, lotALaCale(s, lot.uid)?.navire.lastVoyageMilles ?? 0, cat);
  const offerPct = offerPricePct(st.port, lot.cargoId, cat);
  const vente = termesDeVenteAuPort(s, { lotId: lot.uid, sellEnc: lot.enc, offerPct }, lot);
  const bradage = termesDeBradageAuPort(s, st, lot);
  return {
    cible: chance.cible, ragot: !!chance.ragot,
    estimation: vente.prixAu(0), taxePct: vente.taxePct,
    braderie: bradage.pct == null || bradage.refus ? null : prixBradeAuPort(lot, bradage.pct, bradage.facteur),
  };
}

/** BRADER un lot (MDG 81 l.92) : ¼ du prix de base dans un port « commerce » ou en Demande — sinon refus. */
export function jeterAuPort(get: Get, set: Set, lotId: IdDeCargaison): void {
  if (!get().port) return;
  const cale = lotALaCale(get(), lotId);
  if (!cale) { refuserGeste(get, set, { motif: 'horsDuNavire' }); return; }
  const termes = termesDeBradageAuPort(get(), cale.st, cale.lot);
  if (termes.refus) { refuserGeste(get, set, termes.refus); return; }
  if (decharger(get, set, lotId)) return;
  const { navire, lot } = garanti(lotALaCale(get(), lotId), lotId, 'lot bradé');
  const pct = garanti(termes.pct, lot.cargoId, 'pourcentage de bradage');
  const prix = prixBradeAuPort(lot, pct, termes.facteur);
  const cargo = (navire.cargo ?? []).filter((l) => l.uid !== lotId);
  const source = sourceDeVente(t('ecran.marche.braderie'), termes.taxePct);
  const credits = mouvementDeLaBourseDuGroupe(get, set, toBrass(prix), source);
  set(leNavireChange(get(), navire.uid, (n) => ({ ...n, cargo })));
  log(get, set, [
    ...faitsDeCargaison(get(), navire.uid, [{ cargoId: lot.cargoId, enc: -lot.enc }], cargoTotalEnc(cargo), source),
    ...credits,
  ]);
}

/** Rôles recrutables à quai : ceux dont le profil porte un barème d'embauche (`soldeDuRole`, MDG 77 l.11-20). */
export function rolesRecrutables(cat: Catalogue = catalogueDuProcessus()): CrewRoleData[] {
  return collectionDuCatalogue('crewRoles', cat).filter((r) => soldeDuRole(r, cat));
}

/** Refus d'embaucher au rôle `roleId` : `refusDuQuai` (`refusDeGesteAQuai`), ou rôle sans barème ; `null` sinon.
 *  Tombe dans `recruterLEquipage`, lu par l'écran d'escale. */
export function refusDEmbauche(roleId: string, refusDuQuai: RaisonDuRefus | null, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const role = entreeDe('crewRoles', roleId, cat);
  return refusDuQuai ?? (role && soldeDuRole(role, cat) ? null : { motif: 'roleSansSolde', role: { id: roleId } });
}

/** Refus de débarquer un membre du rôle `roleId` : `refusDuQuai` (`refusDeGesteAQuai`), ou aucun membre de ce rôle
 *  à bord ; `null` sinon. Tombe dans `renvoyerLEquipage`, lu par l'écran d'escale. */
export function refusDeDebarquement(vessel: Jeu['vessel'], roleId: string, refusDuQuai: RaisonDuRefus | null): RaisonDuRefus | null {
  return refusDuQuai ?? (vessel?.crew?.some((h) => h.role === roleId && h.count > 0) ? null : { motif: 'aucunABord', role: { id: roleId } });
}

/** RECRUTEMENT à quai (#228, escale-hub) : embauche `count` PNJ salariés au rôle `roleId` — fusionné
 *  dans le roster `vessel.crew` (`CrewHire[]`, #216). La solde HEBDOMADAIRE (`soldeDuRole`,
 *  MDG 77 l.11-20) est prélevée à l'entretien (`resolveVesselWeek`) : le moteur ne débite JAMAIS à
 *  l'embauche (aucune avance dans le modèle), la bourse ne bouge pas ici. Un rôle sans barème n'est
 *  pas recrutable. Renvoie le journal (fait `equipage` `recrue`, solde totale recalculée). */
export function recruterLEquipage(get: Get, set: Set, roleId: string, count = 1): EntreeDuJournal[] {
  const etat = get();
  const refus = refusDEmbauche(roleId, refusDeGesteAQuai(etat), etat.catalogue);
  if (refus) { refuserGeste(get, set, refus); return []; }
  const vessel = garanti(etat.vessel, 'vessel', 'navire de l’embauche');
  const role = garanti(entreeDe('crewRoles', roleId, etat.catalogue), roleId, 'rôle d’équipage');
  const solde = soldeDuRole(role, etat.catalogue);
  if (count <= 0 || !solde) return [];
  const recrute = inscrireLesRecrues(etat, roleId, count, etat.catalogue);
  if (!recrute.admis) { refuserGeste(get, set, { motif: 'equipageComplet' }); return []; }
  set({ vessel: recrute.vessel });
  const coque = garanti(navireVise(get())?.coque, vessel.vehicleId, 'coque du navire de l’embauche');
  const lines = [entreeDeFait(coque, faitDEquipage(coque, 'recrue', recrute.admis, espacesDEquipageOccupes(get(), recrute.vessel, etat.catalogue), effectifNominal(recrute.vessel, etat.catalogue), {
    role: { id: role.id, nom: role.label }, solde: weeklyCrewWageBrass(recrute.vessel.crew, etat.catalogue),
  }))];
  log(get, set, lines);
  return lines;
}

/** DÉBARQUEMENT d'un membre salarié à quai (#228) : retire `count` PNJ du rôle `roleId` (poste supprimé
 *  s'il tombe à 0). Aucune indemnité modélisée (le moteur ne débite qu'à la paie). Renvoie le journal. */
export function renvoyerLEquipage(get: Get, set: Set, roleId: string, count = 1): EntreeDuJournal[] {
  const etat = get();
  const refus = refusDeDebarquement(etat.vessel, roleId, refusDeGesteAQuai(etat));
  if (refus) { refuserGeste(get, set, refus); return []; }
  const vessel = garanti(get().vessel, 'vessel', 'navire du débarquement');
  const inscrits = (vessel.crew ?? []).reduce((n, h) => n + (h.role === roleId ? h.count : 0), 0);
  const demandes = Math.max(0, Math.min(Math.floor(count), inscrits));
  const { applique } = applyVesselCrewLoss(get, set, demandes, { role: roleId, registre: 'crew' }, 'congedie');
  log(get, set, applique);
  return applique;
}

/** Les vivres de la cale qui s'achètent à quai, au prix de l'unité (ration-jour) : ceux que le catalogue fait tenir
 *  en mer (`isRations`) au prix du catalogue, les autres au prix de l'escale s'il est posé (`vessel.rationsDEscale`).
 *  MDG 76 l.5, l.14-18 ; MDG 79 l.180 */
export function vivresAchetables(vessel: CampaignVessel, facteurAliments = 1, cat: Catalogue = catalogueDuProcessus()): { id: Id<'trapping'>; prix: Money }[] {
  const vivres = navigationMaritime(cat).longsVoyages.vivresDeCale.flatMap(({ id }) => {
    const objet = garanti(entreeDe('trappings', id, cat), id, 'vivre de la cale');
    if (!vivrePerissable(id, cat)) return [{ id, prix: priceToMoney(objet.price ?? null) }];
    return vessel.rationsDEscale !== undefined ? [{ id, prix: fromBrass(vessel.rationsDEscale) }] : [];
  });
  return facteurAliments === 1 ? vivres
    : vivres.map(({ id, prix }) => ({ id, prix: fromBrass(toBrass(prix) * facteurAliments) }));
}

/** Les marchandises que brûlent les propulsions du navire, leur prix de la saison en CO par point d'Enc ; celle dont le
 *  prix se tire aux dés n'a de prix qu'à l'étal. EER 014 l.43 ; MSRC 40 l.76-87 */
function carburantsAchetables(s: Jeu, vessel: CampaignVessel, cat: Catalogue): { id: Id<'cargo'>; prixGold: number }[] {
  const saison = currentSeason(s.gameTime, cat);
  const brulees = propulsionsDuNavire(vessel.vehicleId, vessel.upgrades, premiereVoie(vessel.vehicleId, cat), cat)
    .flatMap(({ carburant }) => (carburant?.cargo ? [carburant.cargo.cargo.id] : []));
  return [...new Set(brulees)].flatMap((id) => {
    const cargo = garanti(findCargoById(id, cat), id, 'marchandise que brûle le navire');
    return 'dice' in cargo.price ? [] : [{ id, prixGold: prixParPointDEnc(cargo.price[saison], cargo.voie, cat) }];
  });
}

/** Le matériel de bord entamé (`materielDeBord`), les pièces d'artillerie perdues et les munitions qui manquent aux coffres
 *  (`regarnirLesPieces`), qui se remplacent, au prix du catalogue, `max` unités au plus. EER 014 l.79 ; MDG 57 l.45-59 */
const materielARemplacer = (vessel: CampaignVessel, quantites: QuantitesDeVivres, cat: Catalogue): MaterielARemplacer[] => {
  const { perdues, munitions } = regarnirLesPieces(vessel, quantites, cat);
  const objets = (id: Id<'trapping'>, max: number): MaterielARemplacer[] =>
    (max ? [{ categorie: 'trappings', id, max, prix: priceToMoney(entreeDe('trappings', id, cat)?.price ?? null) }] : []);
  return [
    ...materielDeBord({ creatureId: vessel.vehicleId, materielUse: vessel.materielUse }, cat)
      .flatMap(({ objet, usages, total, restants }) => objets(objet, Math.ceil((total - restants) / usages))),
    ...[...perdues].map(([id, max]): MaterielARemplacer => ({ categorie: 'siegeEngines', id, max, prix: garanti(entreeDe('siegeEngines', id, cat), id, 'pièce de série').price })),
    ...[...munitions].flatMap(([id, max]) => objets(id, max)),
  ];
};

/** Un article que le quai remplace, dans son catalogue. EER 014 l.79 ; MDG 57 l.45-59 */
export type MaterielARemplacer = { prix: Money; max: number } & ({ categorie: 'trappings'; id: Id<'trapping'> } | { categorie: 'siegeEngines'; id: Id<'engin'> });

/** Devis d'AVITAILLEMENT de la cale à quai : `quantites` rations-jour par vivre (`vivresAchetables`), `tonneaux`
 *  tonneaux d'eau douce au prix du catalogue, et, dans un lieu qui commerce (`commerceDuLieu`), le matériel de bord et
 *  l'armement (`materielARemplacer`), prises dans `quantites`, et `carburants` (`carburantsAchetables`) ; `refus` est `null` quand l'achat passe, `refusDuCarburant` avant toute quantité.
 *  SOURCE UNIQUE d'`avitaillerLeNavire` et de l'écran d'escale. PUR.
 *  LDB 22 l.64 ; CRB 046 l.89 ; MDG 76 l.5, l.14-18 ; MDG 79 l.180 ; EER 014 l.43, l.79 */
export interface DevisDAvitaillement {
  vivres: { id: Id<'trapping'>; prix: Money }[]; tonneau: Money; materiel: MaterielARemplacer[]; carburants: { id: Id<'cargo'>; prixGold: number }[]; total: Money;
  refus: RaisonDuRefus | null; refusDuCarburant: RaisonDuRefus | null;
}

export function devisDAvitaillement(s: Jeu & Partial<CatalogueDeLaPartie>, quantites: QuantitesDeVivres, tonneaux: number, carburants: QuantitesDeCarburant = {}): DevisDAvitaillement {
  const { vessel } = s;
  const cat = catalogueDu(s);
  const { id } = navigationMaritime(cat).longsVoyages.tonneauDeCale;
  const tonneau = priceToMoney(garanti(entreeDe('trappings', id, cat), id, 'objet de cale').price ?? null);
  const vivres = vessel ? vivresAchetables(vessel, facteurDuPrixDesAliments(s), cat) : [];
  const materiel = vessel ? materielARemplacer(vessel, quantites, cat) : [];
  const demandes = (Object.entries(quantites) as [Id<'trapping'>, number][]).map(([id, n]) => {
    const piece = materiel.find((m) => m.id === id);
    const prix = piece && n > piece.max ? undefined : (piece ?? vivres.find((v) => v.id === id))?.prix;
    return { id, n, deBord: !!piece, brass: prix && toBrass(prix) };
  });
  const enVente = vessel ? carburantsAchetables(s, vessel, cat) : [];
  const pleins = (Object.entries(carburants) as [Id<'cargo'>, number][]).map(([id, n]) => ({ id, n, prixGold: enVente.find((c) => c.id === id)?.prixGold }));
  const rations = demandes.reduce((sum, { n, deBord }) => sum + (deBord ? 0 : n), 0);
  const pieces = demandes.reduce((sum, { n, deBord }) => sum + (deBord ? n : 0), 0);
  const enc = pleins.reduce((sum, { n }) => sum + n, 0);
  const horsVente = demandes.find(({ n, brass }) => n > 0 && brass === undefined)?.id;
  const total = fromBrass(demandes.reduce((sum, { n, brass }) => sum + n * (brass ?? 0), 0) + tonneaux * toBrass(tonneau) + pleins.reduce((sum, { n, prixGold }) => sum + Math.round(n * (prixGold ?? 0) * PA_PER_CO), 0));
  const refusAliments = demandes.some(({ n, deBord, brass }) => !deBord && n > 0 && (brass ?? 0) > 0) ? refusDuPrixDesAliments(s) : null;
  const horsSoute = pleins.find(({ n, prixGold }) => n > 0 && prixGold === undefined)?.id;
  const lieu = lieuDuGroupe(s);
  const refusDuCarburant = refusAQuai(s)
    ?? (lieu && !commerceDuLieu(lieu, conditionCtxDe(s)) ? { motif: 'sansCommerce', qui: dataLabel(lieu.label) } : null);
  const refus = (enc + pieces > 0 ? refusDuCarburant : null) ?? (rations + tonneaux > 0 || enc + pieces === 0 ? refusDeGesteAQuai(s) : null) ?? (!vessel ? { motif: 'sansNavire' }
    : [tonneaux, ...demandes.map(({ n }) => n), ...pleins.map(({ n }) => n)].some((n) => !Number.isInteger(n) || n < 0) || rations + tonneaux + enc + pieces === 0 ? { motif: 'avitaillementVide' }
    : horsSoute !== undefined ? { motif: 'carburantHorsVente', cargaison: { id: horsSoute } }
    : enc > encEmbarquable(s, cat) ? { motif: 'calePleine' }
    : horsVente !== undefined ? { motif: 'vivreHorsVente', vivre: { id: horsVente } }
    : rations > 0 && vessel.provisions == null ? { motif: 'vivresSansSuivi' }
    : tonneaux > 0 && vessel.waterLitres == null ? { motif: 'eauSansSuivi' }
    : refusAliments ?? refusDuMontant(s, total));
  return { vivres, tonneau, materiel, carburants: enVente, total, refus, refusDuCarburant };
}

/** Chaque article acheté rend ses usages au matériel de bord, ou sa place à l'armement. EER 014 l.79 ; MDG 57 l.45-59 */
function remplacerLeMateriel(get: Get, set: Set, quantites: QuantitesDeVivres): void {
  const { vessel, catalogue } = get();
  if (!vessel) return;
  fixerLUsureDuMateriel(get, set, {
    ...(vessel.materielUse ? { materielUse: Object.fromEntries(materielDeBord({ creatureId: vessel.vehicleId, materielUse: vessel.materielUse }, catalogue)
      .map(({ objet, usages, total, restants }) => [objet, Math.max(0, total - restants - (quantites[objet] ?? 0) * usages)])) } : {}),
    ...(vessel.pieces ? { pieces: regarnirLesPieces(vessel, quantites, catalogue).pieces } : {}),
  });
}

/** AVITAILLEMENT de la cale à quai : le groupe paie le devis (`devisDAvitaillement`), chaque vivre va à sa part des
 *  vivres de la cale, les tonneaux à son eau douce, chaque carburant à sa cargaison, chaque article à son matériel de bord ou à l'armement. Renvoie le journal.
 *  MDG 76 l.5-18 ; MDG 79 l.180 ; EER 014 l.43, l.79 */
export function avitaillerLeNavire(get: Get, set: Set, quantites: QuantitesDeVivres, tonneaux: number, carburants: QuantitesDeCarburant = {}): EntreeDuJournal[] {
  const devis = devisDAvitaillement(get(), quantites, tonneaux, carburants);
  if (devis.refus) { refuserGeste(get, set, devis.refus); return []; }
  const source = { libelle: t('ecran.escale.avitailler') };
  const paye = garanti(payFromGroup(get, set, devis.total, { motif: 'avitaillement', source }), 'avitaillement', 'débit de l’avitaillement que le devis couvre');
  remplacerLeMateriel(get, set, quantites);
  const lines = [
    ...devis.vivres.flatMap(({ id }) => (quantites[id] ? ajouterDesRations(get, set, quantites[id], id, source) : [])),
    ...(tonneaux > 0 ? ajouterDeLEau(get, set, tonneaux, source) : []),
    ...devis.carburants.flatMap(({ id, prixGold }) => {
      const enc = carburants[id];
      return enc ? embarquerLaCargaison(get, set, { cargoId: id, enc, basePriceGold: prixGold }, source) : [];
    }),
    ...paye.faits,
  ];
  get().ecrireAuJournal(lines);
  return lines;
}

export function sortiesDuPort(get: Get, set: Set) {
  return { port: () => { const { port } = get(); set({ ...refermer('port'), ...(port && { etalsDuJour: rangerLEtal(get(), { cible: 'port', etal: { ...port, achat: undefined } }) }) }); } } satisfies Partial<SortiesDeFenetre>;
}

/** Les actions que `creerActionsDuPort` joue. */
export interface ActionsDuPort {
  /** Ouvre l'écran Port si le groupe est à un lieu portuaire de la carte avec un navire de campagne. */
  ouvrirLePort: () => void;
  /** Recrute `count` PNJ salariés au rôle `roleId` (escale-hub #228 — barème `crew-roles.json`, MDG 77 l.11-20). */
  recruterLEquipage: (roleId: IdDeRoleABord, count?: number) => void;
  /** Débarque `count` PNJ salariés du rôle `roleId` (#228). */
  renvoyerLEquipage: (roleId: IdDeRoleABord, count?: number) => void;
  /** Achète à quai `quantites` rations-jour par vivre de la cale, `tonneaux` tonneaux d'eau douce et
   *  `carburants` Enc de chaque marchandise que brûle le navire
   *  (`devisDAvitaillement`, MDG 76 l.5, l.14-18 ; MDG 79 l.180 ; EER 014 l.43). */
  avitaillerLeNavire: (quantites: QuantitesDeVivres, tonneaux: number, carburants?: QuantitesDeCarburant) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  ouvrirLePort: { classe: 'monde', sujets: [] },
  recruterLEquipage: { classe: 'monde', sujets: [] },
  renvoyerLEquipage: { classe: 'monde', sujets: [] },
  avitaillerLeNavire: { classe: 'monde', sujets: [] },
} as const satisfies GestesDe<ActionsDuPort>;

export function creerActionsDuPort(get: Get, set: Set) {
  return {
    ouvrirLePort: () => ouvrirLePort(get, set),
    recruterLEquipage: (roleId, count) => recruterLEquipage(get, set, roleId, count),
    renvoyerLEquipage: (roleId, count) => renvoyerLEquipage(get, set, roleId, count),
    avitaillerLeNavire: (quantites, tonneaux, carburants) => avitaillerLeNavire(get, set, quantites, tonneaux, carburants),
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  PORT_BUY_CHOICE_KIND, PORT_BUY_BARGAIN_KIND, PORT_SELL_BARGAIN_KIND, PORT_SELL_CONCLUSION_KIND, PORT_SELL_HALF_KIND,
  PORT_SELL_BUYER_KIND, PORT_SELL_GOSSIP_KIND,
] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [PORT_BUY_CHOICE_KIND]: (get, set, step) => appliqueDuChoixDeNegoce(step, 'acheter',
      () => conclureLAchatAuPort(get, set, achatDeLEtape(step), sansMarchander(porteurDuChoix(get(), step))),
      (meta) => marchandageDAchatAuPort(get(), meta)),
    [PORT_BUY_BARGAIN_KIND]: entrepris((get, set, step) => {
      if (!estJete(step.result)) return {};
      const a = achatDeLEtape(step);
      const issue = issueDAchatAuPort(get(), step);
      const applique = step.chosen === 'conclure' ? conclureLAchatAuPort(get, set, a, issue) : [];
      const st = get().port;
      if (st) set({ port: { ...st, offers: st.offers.map((o) => (o.cargoId === a.cargoId ? { ...o, marchandage: { pct: issue.pct } } : o)) } });
      return { applique };
    }),
    [PORT_SELL_BARGAIN_KIND]: entrepris((get, set, step) => {
      if (!estJete(step.result) || step.chosen !== 'conclure') return {};
      const issue = issueDeVenteAuPort(get(), step);
      const prix = appliqueDuMarchandageDeVente(issue, prixDuMarchandageDeVenteAuPort(get(), step));
      return { applique: [...prix, ...conclureLaVenteAuPort(get, set, venteDeLEtape(step), issue)] };
    }),
    [PORT_SELL_CONCLUSION_KIND]: (get, set, step) => appliqueDuChoixDeNegoce(step, 'conclure',
      () => conclureLaVenteAuPort(get, set, venteDeLEtape(step), issueFigee(step)),
      (meta) => marchandageDeVenteAuPort(get(), meta, porteurDuChoix(get(), step))),
    [PORT_SELL_HALF_KIND]: (get, set, step) => {
      if (step.chosen === 'moitie') chainStep(get, () => openPortSellBuyerStep(get, set, step.meta?.lotId ?? '', step.meta?.sellEnc ?? 0, false, 2));
      return {};
    },
    [PORT_SELL_BUYER_KIND]: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const lotId = step.meta?.lotId ?? '';
      const sellEnc = step.meta?.sellEnc ?? 0;
      const retryHalf = !!step.meta?.retryHalf;
      const attempt = step.meta?.attempt ?? 1;
      const cale = lotALaCale(get(), lotId);
      if (!cale) return {};
      const { lot } = cale;
      if (step.result.success) {
        chainStep(get, () => openPortSellBargainStep(get, set, lotId, sellEnc));
        return {};
      }
      if (attempt === 1 && retryHalf) {
        const half = Math.max(1, Math.floor(lot.enc / 2));
        chainStep(get, () => ouvrirLeChoixDeNegoce(get, set, etapeDeLaMoitie(get(), PORT_SELL_HALF_KIND, lotId, half, get().catalogue), t('port.buyerSearch')));
      }
      return {};
    },
    [PORT_SELL_GOSSIP_KIND]: entrepris((get, set, step) => {
      if (!step.result) return {};
      const lotId = step.meta?.lotId ?? '';
      const cale = lotALaCale(get(), lotId);
      if (!cale) return {};
      if (step.result.success) chainStep(get, () => openPortSellBuyerStep(get, set, lotId, cale.lot.enc, false, 1));
      return {};
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  annonces: {
    [PORT_BUY_BARGAIN_KIND]: (s, step) => decisionDAchatAuPort(s, achatDeLEtape(step), issueDAchatAuPort(s, step)).applique,
    [PORT_SELL_BARGAIN_KIND]: (s, step) => {
      const issue = issueDeVenteAuPort(s, step);
      return [...appliqueDuMarchandageDeVente(issue, prixDuMarchandageDeVenteAuPort(s, step)), ...decisionDeVenteAuPort(s, venteDeLEtape(step), issue).applique];
    },
  } satisfies PartDeTable<'annonces', readonly [typeof PORT_BUY_BARGAIN_KIND, typeof PORT_SELL_BARGAIN_KIND]>,
  generateursDEtal: {
    port: { gen: genererEtalPort },
    achatAuPort: { gen: genererLAchatAuPort },
    venteAuPort: { gen: genererLaVenteAuPort },
  },
} satisfies FragmentDeTables;
