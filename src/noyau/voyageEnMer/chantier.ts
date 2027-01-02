import { lieuDuGroupe, portDuLieu, accosteEnToutLieu, villeQuiCommerce } from '../worldMap';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { libelleOuAbsence } from '../../data/schemas/catalogue/libelles';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { SHIP_SIZE_ORDER, shipSizeOfLength } from '../../engine/coque';
import { cargoTotalEnc } from '../../engine/cargo';
import { installAmount, installCost, prixDeLaReparation, prixDesCritiquesAuChantier, piecesDeLaReparation } from '../../engine/shipBuild';
import { estUnAeronef } from '../../engine/airNavigation';
import type { TestDesigne } from '../../engine/skills';
import type { Formula } from '../../engine/ops/formules';
import { foulingEffects, prixDuCarenage, reparationMaritime } from '../../engine/seaNavigation';
import { modificateursAuCarenage } from '../../engine/seaVoyage';
import { ameliorationsPosees, facteurDeReparation, navalTraitsDe, vesselNavalTraits, contenanceDuNavire } from '../../engine/navalTraits';
import { toMoney, toBrass } from '../../engine/money';
import { conditionCtxDe, payFromGroup, refusDesPorteurs, porteursDeLaCotisation } from '../bourseFlow';
import { aRemplacer, traitsPrives } from '../../engine/critiquesAuRegistre';
import type { Combatant } from '../../engine/types';
import type { Get, Set } from '../flowTypes';
import { coqueDuVehicule, vehiculesDeRoute, type VehiculePossede } from '../attelage';
import { equiperLeVehicule } from '../monde/coqueDeCampagne';
import type { CampaignVessel, Jeu } from '../etat';
import { refuserGeste } from '../refusVisible';
import { refusAQuai, refusDeGesteAQuai } from '../portFlow';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import { garanti } from '../../lib/garanti';
import { navireVise } from '../navireOps';
import { equipageApte } from '../monde/combatants';
import { openSequence } from '../rollSeam';
import type { StakeRef } from '../../data';
import { etapeDeLEquipageDe, lignesDeLEntretien } from './equipage';
import type { EntreeDuJournal } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { entreeDeFait, faitDAmelioration, faitDeJauge } from '../../engine/faits';
import { blessuresDeCoqueARestaurer } from './croisiere';
import { reparationTemporaireTient } from './reparationTemporaire';
import { reparateurDuGroupe, reparateurs, refusDuReparateur, plafondDeLaReparationDuGroupe } from './reparationDuGroupe';
import { reparerPourDeBon, ouvrirUneReparation } from './reparationPermanente';
import { accorderLeBlindage, fixerLesCritiquesDuNavire } from './coque';
import { ouvrirLesTravaux } from './perils';
import { varierLaJaugeDuNavire } from '../shipCrew';
import { jaugeDuMoral } from '../../engine/crewMorale';
import { candidatsDuTestEtendu, ouvrirLeTestEtenduDuGroupe } from '../effets/testEtendu';
import { MINUTES_PER_DAY } from '../../engine/clock';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { PartDeTable } from '../tablesPosees';

/** Devis du CHANTIER naval d'un navire contre les bourses du groupe `party` (`refusDesPorteurs`) : réparation (MDG 69 l.7-9 ;
 *  MDG 56 l.99) et carénage (MDG 62 l.40-49), avec le refus de chaque geste (`null` : le geste passe).
 *  SOURCE UNIQUE de `reparerAuPort`, `reparerParLeGroupe` (son réparateur et les pièces détachées de `party`),
 *  `portCareenVessel` et de l'écran du port. PUR. */
export interface DevisDeChantier {
  max: number; current: number; missing: number; facteur: number;
  /** Les Critiques que le constructeur répare : tous, sauf ce qui se remplace. MDG 70 l.41, l.110-112 */
  critiques: string[];
  reparationGold: number; refusReparation: RaisonDuRefus | null;
  /** Refus de la réparation par le groupe lui-même (`reparerParLeGroupe`), `null` : le geste passe. MDG 69 l.5 */
  refusReparationParLeGroupe: RaisonDuRefus | null;
  /** Refus de la même réparation par un Test d'équipage d'Entretien (`reparerAvecLEquipage`). MDG 73 l.61-67 */
  refusReparationParLEquipage: RaisonDuRefus | null;
  foulLevel: number; carenagePct: number; carenageGold: number; refusCarenage: RaisonDuRefus | null;
}

export function devisDeChantier(
  vessel: CampaignVessel, refusDuQuai: RaisonDuRefus | null, party: readonly Combatant[], porteurs: readonly Combatant[], cat: Catalogue = catalogueDuProcessus(),
): DevisDeChantier {
  const { max, current, missing } = blessuresDeCoqueARestaurer(vessel, cat);
  const facteur = facteurDeReparation(vesselNavalTraits(vessel, cat), cat);
  const critiques = (vessel.criticals ?? []).filter((cle) => !aRemplacer(cle, cat));
  const { ship } = garanti(entreeDe('vehicles', vessel.vehicleId, cat), vessel.vehicleId, 'navire au chantier');
  const reparationGold = Math.ceil(prixDeLaReparation(missing, facteur, cat) + (ship ? prixDesCritiquesAuChantier(critiques.length, ship.longueurM, cat) : 0));
  const foulLevel = vessel.fouling?.niveau ?? 0;
  const carenagePct = foulingEffects(foulLevel, cat).repairPctOfBase;
  const carenageGold = prixDuCarenage(vessel.vehicleId, foulLevel, cat);
  // MDG 69 l.5 ; MDG 80 l.43
  const refusSansConstructeur = (sansReparateur: RaisonDuRefus | null): RaisonDuRefus | null => refusDuQuai ?? (missing <= 0 && !reparationTemporaireTient(vessel) ? { motif: 'aucuneBlessureARestaurer' }
    : sansReparateur ?? (missing > 0 && plafondDeLaReparationDuGroupe(vessel, party, cat) <= 0 ? { motif: 'sansPiecesDetachees', enc: piecesDeLaReparation(1, facteur, cat) } : null));
  return {
    max, current, missing, facteur, critiques, reparationGold, foulLevel, carenagePct, carenageGold,
    refusReparation: refusDuQuai ?? (missing <= 0 && !critiques.length && !reparationTemporaireTient(vessel) ? { motif: 'hullIntact' }
      : refusDesPorteurs(porteurs, toMoney({ gold: reparationGold }))),
    refusReparationParLeGroupe: refusSansConstructeur(reparateurDuGroupe(party, cat) ? null : { motif: 'sansReparateurEnMer' }),
    refusReparationParLEquipage: refusSansConstructeur(equipageApte(party).length ? null : { motif: 'entretienSansEquipage' }),
    refusCarenage: refusDuQuai ?? (foulLevel <= 0 && !modificateursAuCarenage(vessel.modificateurs).length ? { motif: 'hullClean' }
      : refusDesPorteurs(porteurs, toMoney({ gold: carenageGold }))),
  };
}

/** Ce que teste le constructeur naval du port, sans fiche. MDG 69 l.7 */
export const METIER_DU_CONSTRUCTEUR_DE_NAVIRES: TestDesigne = { skill: { id: 'metier', spec: 'constructeur-de-navires' } };

/** RÉPARATION par le groupe au chantier : UN Test de Métier de son réparateur (`reparateurDuGroupe`), sous le refus du
 *  devis ; l'issue se joue à l'applier `mer-reparation-du-groupe`. MDG 69 l.5-7 */
export function reparerParLeGroupe(get: Get, set: Set): void {
  const vessel = get().vessel;
  if (!vessel) { refuserGeste(get, set, { motif: 'sansNavire' }); return; }
  if (!garanti(entreeDe('vehicles', vessel.vehicleId, get().catalogue), vessel.vehicleId, 'navire à réparer').hull) { refuserGeste(get, set, { motif: 'navireSansCoque' }); return; }
  if (accosteEnToutLieu(vessel, get().catalogue)) return reparerPourDeBon(get, set, 'groupe');
  const party = get().party;
  const devis = devisDeChantier(vessel, refusDeGesteAQuai(get()), party, porteursDeLaCotisation(get()), get().catalogue);
  if (devis.refusReparationParLeGroupe) { refuserGeste(get, set, devis.refusReparationParLeGroupe); return; }
  const reparateur = garanti(reparateurDuGroupe(party, get().catalogue), 'groupe', 'réparateur du navire');
  ouvrirUneReparation(get, set, t('sv.reparationDuGroupe'), 'mer-reparation-du-groupe', vessel, reparateur, enjeuSansConstructeur(get, vessel, devis));
}

/** L'enjeu de la réparation d'un `devis` sans constructeur. MDG 69 l.5-7 ; MDG 80 l.43 */
const enjeuSansConstructeur = (get: Get, vessel: CampaignVessel, { missing }: DevisDeChantier): StakeRef => {
  const { party, catalogue } = get();
  return missing > 0
    ? stakeRef('voyage', 'mer-reparation-du-groupe', { values: { plafond: plafondDeLaReparationDuGroupe(vessel, party, catalogue) } }, catalogue)
    : stakeRef('voyage', 'mer-reparation-du-groupe-permanente', undefined, catalogue);
};

/** RÉPARATION au chantier par l'équipage : son Test d'Entretien au lieu du Test de Métier, même issue. MDG 73 l.61-67 */
export function reparerAvecLEquipage(get: Get, set: Set): void {
  const vessel = get().vessel;
  if (!vessel) { refuserGeste(get, set, { motif: 'sansNavire' }); return; }
  const { party, catalogue } = get();
  const ship = navireVise(get())?.coque;
  if (!ship) { refuserGeste(get, set, { motif: 'navireSansCoque' }); return; }
  const devis = devisDeChantier(vessel, refusDeGesteAQuai(get()), party, porteursDeLaCotisation(get()), catalogue);
  if (devis.refusReparationParLEquipage) { refuserGeste(get, set, devis.refusReparationParLEquipage); return; }
  const kind = 'mer-reparation-du-groupe';
  const etape = garanti(etapeDeLEquipageDe(get, ship, 'entretien', kind, enjeuSansConstructeur(get, vessel, devis), {
    icon: 'voyage/reparer', surLeDR: lignesDeLEntretien(catalogue),
  }), vessel.vehicleId, 'équipage de l’Entretien');
  openSequence(get, set, { title: t('sv.reparationDuGroupe'), icon: 'voyage/reparer', purpose: 'test', steps: [etape] });
}

/** CARÉNAGE en cale sèche (Salissures, MDG 62 l.40-49) : « pour récurer un bateau de Taille Moyenne ou
 *  plus, il doit être emmené dans une cale sèche » — coût = % du coût de base par NIVEAU (colonne
 *  Réparation du tableau). Lève aussi les modificateurs « jusqu'au carénage » (`modificateursAuCarenage`). */
export function portCareenVessel(get: Get, set: Set): EntreeDuJournal[] {
  const vessel = get().vessel;
  if (!vessel) { refuserGeste(get, set, { motif: 'sansNavire' }); return []; }
  const devis = devisDeChantier(vessel, refusDeGesteAQuai(get()), get().party, porteursDeLaCotisation(get()), get().catalogue);
  if (devis.refusCarenage) { refuserGeste(get, set, devis.refusCarenage); return []; }
  const cost = toMoney({ gold: devis.carenageGold });
  const source = { libelle: t('fleuve.caleSeche') };
  const paye = devis.carenageGold > 0 ? garanti(payFromGroup(get, set, cost, { motif: 'navire', source }), vessel.vehicleId, 'débit du carénage que le devis couvre').faits : [];
  set({ vessel: { ...vessel, fouling: { ...vessel.fouling, niveau: 0 }, modificateurs: (vessel.modificateurs ?? []).filter((m) => m.jusqua !== 'carenage') } }); // MDG 79 l.72
  accorderLeBlindage(get, set);
  const coque = garanti(navireVise(get())?.coque, vessel.vehicleId, 'coque du navire caréné');
  return [
    ...(devis.foulLevel > 0 ? [entreeDeFait(coque, faitDeJauge(coque, 'salissures', -devis.foulLevel, 0), source)] : []),
    ...paye,
  ];
}

/** Ce qu'un chantier équipe : le navire de campagne, ou un véhicule possédé. */
type CoqueAuChantier = Pick<CampaignVessel, 'vehicleId' | 'upgrades'> & Partial<Pick<CampaignVessel, 'criticals' | 'cargo' | 'constructeurDEscale'>>;

/** Pourquoi `coque` ne prend pas l'Amélioration `traitId` : une autre qu'elle exige lui manque, ou sa pose ôterait ce qu'une autre
 *  exige ; `null` : rien ne s'y oppose. PUR. EW 20 l.23-38 */
function refusDeLaCombinaison(coque: CoqueAuChantier, traitId: string, cat: Catalogue): RaisonDuRefus | null {
  const { exige = [], remplace = [] } = entreeDe('navalTraits', traitId, cat) ?? {};
  const posees = ameliorationsPosees(entreeDe('vehicles', coque.vehicleId, cat), coque.upgrades, cat).map(({ id }) => id);
  const manque = exige.find((id) => !posees.includes(id));
  if (manque !== undefined) return { motif: 'upgradeRequires', amelioration: { id: traitId }, autre: { id: manque } };
  const privee = posees.find((id) => !remplace.some((x) => x === id) && entreeDe('navalTraits', id, cat)?.exige?.some((x) => remplace.includes(x)));
  return privee === undefined ? null : { motif: 'upgradeSupports', amelioration: { id: traitId }, autre: { id: privee } };
}

/** L'Amélioration `traitId` est-elle abîmée parmi `upgrades` ? MSRC 39 l.35 */
const estAbimee = (upgrades: CampaignVessel['upgrades'], traitId: string): boolean => !!upgrades?.some(({ id, endommagee }) => id === traitId && endommagee);

/** Devis de POSE d'une Amélioration sur la coque `vessel` (MDG 56 l.3-170 ; MSRC 39 l.21-25, l.53-131) : coût et poids
 *  (`installCost`), durée en jours (`duree`, tirée à la porte), et refus (`null` : la pose passe) contre les bourses
 *  de `porteurs` (`refusDesPorteurs`) et le port `portRef` (`MapPlace.port.navalPort`, `naval-ports.json`). SOURCE UNIQUE de
 *  `installerLAmelioration`, de l'écran du port et de la fiche du véhicule. PUR. MDG 79 l.173 ; MDG 56 l.37 ; EW 20 */
export type DevisDAmelioration = { traitId: string; label: PlayerText; enc: number | null; modele?: string } & ({ refus: null; gold: number; duree: Formula } | { refus: RaisonDuRefus; gold: number | null; duree: Formula | null });

export function devisDAmelioration(vessel: CoqueAuChantier | null, traitId: string, units: number, porteurs: readonly Combatant[], refusDuQuai: RaisonDuRefus | null, portRef: string | undefined, cat: Catalogue = catalogueDuProcessus(), modele?: string): DevisDAmelioration {
  const v = vessel ? entreeDe('vehicles', vessel.vehicleId, cat) : undefined;
  const entry = entreeDe('navalTraits', traitId, cat);
  const abimee = estAbimee(vessel?.upgrades, traitId), nom = libelleOuAbsence(entry, 'amelioration', traitId);
  const label = abimee ? t('sv.ameliorationAReparer', { amelioration: nom }) : nom;
  if (!vessel || !v || !entry) return { traitId, label, gold: null, enc: null, duree: null, refus: { motif: 'upgradeNotFound' } };
  if (entry.kind !== 'amelioration') return { traitId, label, gold: null, enc: null, duree: null, refus: { motif: 'upgradeIsTrait', amelioration: { id: traitId } } };
  if (!entry.install) return { traitId, label, gold: null, enc: null, duree: null, refus: { motif: 'upgradeNoPrice', amelioration: { id: traitId } } };
  const coque = { id: v.id, voies: v.voies, ship: v.ship };
  const { gold: pose, enc } = installCost(entry.install, coque, units, cat);
  const gold = pose != null && abimee && entry.allure ? (pose * entry.allure.avarie.prixPct) / 100 : pose; // MSRC 39 l.35
  const duree: Formula = vessel.constructeurDEscale?.duration
    ?? (entry.install.jours && installAmount(entry.install.jours, coque, 1, entry.install.voie?.id, cat))
    ?? reparationMaritime(cat).joursDePose;
  if (gold == null && entry.install.installation !== 'modele') return { traitId, label, gold, enc, duree, refus: { motif: 'upgradeNoPrice', amelioration: { id: traitId } } };
  if (gold == null) {
    const embarquee = embarcationsDuBord(vessel, cat).find(({ id }) => id === modele);
    if (!embarquee) return { traitId, label, gold, enc, duree, refus: { motif: 'upgradeEmbedded', amelioration: { id: traitId } } };
    const { prix } = embarquee;
    const commun = { traitId, modele, label: t('sv.embarcationDuModele', { amelioration: label, modele: dataLabel(embarquee.label) }), gold: toBrass(prix) / toBrass(toMoney({ gold: 1 })), enc: embarquee.enc, duree };
    const refus = refusDuQuai ?? refusDesPorteurs(porteurs, prix);
    return refus ? { ...commun, refus } : { ...commun, refus: null };
  }
  if (entry.install.chantierSpecialise && !(portRef && entreeDe('navalPorts', portRef, cat)?.chantierNavalSpecialise)) return { traitId, label, gold, enc, duree, refus: { motif: 'upgradeNeedsShipyard', amelioration: { id: traitId } } };
  const refus = refusDuQuai ?? refusDeLaCombinaison(vessel, traitId, cat) ?? refusDesPorteurs(porteurs, toMoney({ gold }));
  return refus ? { traitId, label, gold, enc, duree, refus } : { traitId, label, gold, enc, duree, refus: null };
}

/** Les modèles d'Embarcation de bord que le navire `vessel` peut prendre : un bateau du marché, de Taille Minuscule à Très Petite, dont
 *  l'Encombrement tient dans ce que sa cale laisse. PUR. MDG 56 l.69-79 */
function embarcationsDuBord(vessel: CoqueAuChantier, cat: Catalogue) {
  const place = contenanceDuNavire(vessel.vehicleId, vessel.upgrades, cat) - cargoTotalEnc(vessel.cargo ?? []);
  return collectionDuCatalogue('vehicles', cat).flatMap((v) => {
    const { purchase, enc, ship } = v;
    return ship && purchase?.price && enc != null && enc <= place && !estUnAeronef(v.id, cat)
      && SHIP_SIZE_ORDER[shipSizeOfLength(ship.longueurM, cat)] <= SHIP_SIZE_ORDER['tres-petite'] ? [{ id: v.id, label: v.label, prix: purchase.price, enc }] : [];
  });
}

/** Améliorations proposées au chantier : celles dont la pose est chiffrée pour cette coque et qu'elle ne porte pas encore, qu'elle porte abîmées, ou dont un Critique le prive
 *  (`traitsPrives`), chacune avec son devis (une unité), l'Embarcation de bord un devis par modèle (`embarcationsDuBord`). MDG 70 l.61, l.73, l.110, l.112 */
export function ameliorationsAuChantier(vessel: CoqueAuChantier, porteurs: readonly Combatant[], refusDuQuai: RaisonDuRefus | null, portRef: string | undefined, cat: Catalogue = catalogueDuProcessus()): DevisDAmelioration[] {
  const prives = traitsPrives(vessel.criticals, cat);
  const owned = new Set(ameliorationsPosees(entreeDe('vehicles', vessel.vehicleId, cat), vessel.upgrades, cat).filter((u) => !u.endommagee && !prives.has(u.id)).map((u) => u.id));
  return collectionDuCatalogue('navalTraits', cat)
    .filter((tr) => tr.kind === 'amelioration' && tr.install && !owned.has(tr.id))
    .flatMap((tr) => (tr.install?.installation === 'modele' ? embarcationsDuBord(vessel, cat).map(({ id }) => id) : [undefined])
      .map((modele) => devisDAmelioration(vessel, tr.id, 1, porteurs, refusDuQuai, portRef, cat, modele)))
    .filter((d) => d.gold != null);
}

/** Pourquoi l'atelier d'une ville n'équipe pas ici un véhicule du groupe ; `null` : il le fait. PUR. EDOC 047 l.46 */
function refusDeLAtelier(s: Jeu, cat: Catalogue): RaisonDuRefus | null {
  const ici = lieuDuGroupe(s);
  return ici && villeQuiCommerce(ici, conditionCtxDe(s), cat) ? null : { motif: 'sansAtelierDAppareil' };
}

/** Pourquoi des travaux de plusieurs jours n'occupent pas le groupe ; `null` : ils passent, un tour de campagne se clôt à leur terme. PUR. */
const refusDesTravaux = (s: Jeu): RaisonDuRefus | null => (s.battle ? { motif: 'tempsEnRounds' } : null);

/** Les Améliorations que l'atelier d'une ville pose au véhicule possédé `p` (`ameliorationsAuChantier`), aucune loin du groupe. PUR. EW 20 */
export const ameliorationsALAtelier = (s: Jeu, p: VehiculePossede, cat: Catalogue): DevisDAmelioration[] =>
  (vehiculesDeRoute(s, cat).includes(p) ? ameliorationsAuChantier(p, porteursDeLaCotisation(s), refusDeLAtelier(s, cat) ?? refusDesTravaux(s), undefined, cat) : []);

/** La liste d'Améliorations `upgrades` une fois `traitId` posée, au modèle `modele` : celles qu'elle remplace en sortent, et la même d'un
 *  autre modèle. PUR. EW 20 l.23-38 ; MDG 56 l.73-79 */
const unePoseDePlus = (upgrades: CampaignVessel['upgrades'], traitId: string, units: number, cat: Catalogue, modele?: string): NonNullable<CampaignVessel['upgrades']> => {
  const otees = entreeDe('navalTraits', traitId, cat)?.remplace ?? [];
  return [...(upgrades ?? []).filter(({ id, endommagee }) => !otees.some((x) => x === id) && !((modele || endommagee) && id === traitId)),
    { id: traitId, ...(units > 1 ? { value: units } : {}), ...(modele ? { modele: { id: modele } } : {}) }];
};

/** Le Test étendu par lequel le groupe pose lui-même l'Amélioration `traitId` au véhicule possédé `p`, un jour par Test, ce que la donnée en dit (`pose`), ceux
 *  qui le mènent (`parmi`), et son refus ; `undefined` : seul un artisan la pose. Hors d'une ville, où la donnée le permet (`partout`), ils ont leurs outils.
 *  SOURCE UNIQUE d'`equiperAuLieu` et de la fiche. PUR. LDB 12 l.170-185 ; EW 19 l.143 ; EW 20 */
export function poseParLeGroupe(s: Jeu, p: VehiculePossede, traitId: string, cat: Catalogue) {
  const entree = entreeDe('navalTraits', traitId, cat);
  const pose = entree?.install?.parLeGroupe;
  if (!pose) return undefined;
  const label = libelleOuAbsence(entree, 'amelioration', traitId);
  const test: Extract<Effect, { type: 'extendedTest' }> = {
    type: 'extendedTest', skill: pose.metier, difficulty: pose.difficulty, label: t('ecran.escale.poser', { nom: label }), drCible: pose.dr,
    stake: stakeRef('flux', 'pose-d-une-amelioration', { entryId: traitId }, cat),
  };
  const loinDeLAtelier = refusDeLAtelier(s, cat), surLeTerrain = loinDeLAtelier !== null && pose.partout === true;
  const parmi = surLeTerrain ? reparateurs(s.party, { skill: pose.metier }, cat).map(({ id }) => id) : undefined;
  const groupe = candidatsDuTestEtendu(s, test, { parmi });
  const refus = (surLeTerrain ? refusDuReparateur(s.party, { skill: pose.metier }, cat) : loinDeLAtelier) ?? refusDeLaCombinaison(p, traitId, cat) ?? refusDesPorteurs(porteursDeLaCotisation(s), toMoney({ gold: pose.price }))
    ?? refusDesTravaux(s) ?? ('refus' in groupe ? groupe.refus : null);
  return { label, test, pose, parmi, refus };
}

/** L'Amélioration `traitId` posée au véhicule possédé `p` pour `gold` CO : le prix payé, la réf rejoint `upgrades` ; ce que le journal en dit. EW 20 */
function poserAuVehicule(get: Get, set: Set, p: VehiculePossede, traitId: string, gold: number, label: PlayerText): EntreeDuJournal[] {
  const cat = get().catalogue;
  const paye = garanti(payFromGroup(get, set, toMoney({ gold }), { motif: 'achat', source: { libelle: label } }), traitId, 'débit de l’Amélioration que le devis couvre');
  const equipe = equiperLeVehicule(p, unePoseDePlus(p.upgrades, traitId, 1, cat), cat);
  set({ possessions: get().possessions.map((x) => (x.uid === p.uid ? equipe : x)) });
  const coque = garanti(coqueDuVehicule(p, cat), p.uid, 'coque du véhicule amélioré');
  return [entreeDeFait(coque, faitDAmelioration(coque, { id: traitId, nom: label }, 1)), ...paye.faits];
}

/** Équipe le véhicule possédé `uid` de l'Amélioration `traitId` : à l'atelier, posée au prix de l'artisan, puis ses jours passent ; `parLeGroupe`, au
 *  Test étendu du groupe (`poseParLeGroupe`). EW 20 */
function equiperAuLieu(get: Get, set: Set, uid: string, traitId: string, parLeGroupe: boolean): void {
  const s = get(), cat = s.catalogue;
  const p = vehiculesDeRoute(s, cat).find((x) => x.uid === uid);
  if (!p) { refuserGeste(get, set, { motif: 'possessionIntrouvable' }); return; }
  const devis = ameliorationsALAtelier(s, p, cat).find((d) => d.traitId === traitId);
  if (!devis) { refuserGeste(get, set, { motif: 'upgradeNoPrice', amelioration: { id: traitId } }); return; }
  const travail = parLeGroupe ? poseParLeGroupe(s, p, traitId, cat) : undefined;
  if (travail) {
    if (travail.refus) return void refuserGeste(get, set, travail.refus);
    ouvrirLeTestEtenduDuGroupe(get, travail.test, { parmi: travail.parmi, minutesParRound: MINUTES_PER_DAY, outcome: { kind: 'poseDAmelioration', meta: { vehicule: uid, amelioration: traitId } } });
    return;
  }
  if (devis.refus !== null) { refuserGeste(get, set, devis.refus); return; }
  get().ecrireAuJournal(poserAuVehicule(get, set, p, traitId, devis.gold, devis.label));
  ouvrirLesTravaux(get, set, devis.duree, devis.label);
}

/** Les issues de Test étendu que ce module déclare (table `issuesDeTestEtendu`). */
export const ISSUES_DE_TEST_ETENDU = ['poseDAmelioration'] as const;

export const issuesDeTestEtendu = {
  /** Atteint, l'Amélioration se pose et ses pièces se paient ; arrêté, rien. EW 20 */
  poseDAmelioration: (get, set, { outcome }, atteint) => {
    const { vehicule, amelioration } = outcome?.meta ?? {};
    const s = get(), traitId = garanti(amelioration, outcome?.kind, 'Amélioration posée');
    const p = vehiculesDeRoute(s, s.catalogue).find((x) => x.uid === vehicule);
    const travail = atteint && p && poseParLeGroupe(s, p, traitId, s.catalogue);
    if (!travail) return;
    return { applique: poserAuVehicule(get, set, p, traitId, travail.pose.price, travail.label) };
  },
} satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>;

/** POSE d'une Amélioration, au navire de campagne ou au véhicule possédé `vehicule` (`equiperAuLieu`) : le refus de `devisDAmelioration` tombe avant tout débit ; la réf rejoint
 *  `vessel.upgrades` (recopiée sur la coque à chaque départ), un Critique qui en privait le navire la lui rend, et les jours de la pose passent. `units` = cabines
 *  multiples, etc. Les jours se tirent à la porte (`ouvrirLesTravaux`). MDG 56 l.37, l.89 ; MDG 56 l.97 ; MDG 79 l.173 */
export function installerLAmelioration(get: Get, set: Set, traitId: string, units = 1, modele?: string, vehicule?: string, parLeGroupe = false): void {
  if (vehicule !== undefined) return equiperAuLieu(get, set, vehicule, traitId, parLeGroupe);
  const s = get();
  const { vessel } = s;
  const ici = lieuDuGroupe(s);
  const port = ici && portDuLieu(ici, conditionCtxDe(s));
  const refusDuQuai = port ? refusAQuai(s) : refusDeGesteAQuai(s);
  const devis = devisDAmelioration(vessel, traitId, units, porteursDeLaCotisation(s), refusDuQuai, port?.navalPort?.id, get().catalogue, modele);
  if (devis.refus !== null) { refuserGeste(get, set, devis.refus); return; }
  const navire = garanti(vessel, 'vessel', 'navire du devis d’Amélioration');
  const { gold, label, modele: embarque } = devis;
  const paye = garanti(payFromGroup(get, set, toMoney({ gold }), { motif: 'navire', source: { libelle: label } }), traitId, 'débit de l’Amélioration que le devis couvre');
  const cles = navire.criticals ?? [];
  const restent = cles.filter((cle) => !traitsPrives([cle], s.catalogue).has(traitId));
  const possede = navalTraitsDe(navire.vehicleId, navire.upgrades, undefined, s.catalogue).some(({ id }) => id === traitId);
  if (restent.length === cles.length || !possede || embarque || estAbimee(navire.upgrades, traitId)) set({ vessel: { ...navire, upgrades: unePoseDePlus(navire.upgrades, traitId, units, s.catalogue, embarque) } });
  const leves = restent.length === cles.length ? [] : fixerLesCritiquesDuNavire(get, set, garanti(get().vessel, navire.uid, 'navire amélioré'), restent);
  const coque = garanti(navireVise(get())?.coque, navire.vehicleId, 'coque du navire amélioré');
  get().ecrireAuJournal([
    ...leves,
    entreeDeFait(coque, faitDAmelioration(coque, { id: traitId, nom: label }, units)),
    // MDG 56 l.89
    ...(possede ? [] : varierLaJaugeDuNavire(get, set, coque, jaugeDuMoral(s.catalogue), entreeDe('navalTraits', traitId, s.catalogue)?.moral ?? 0, { libelle: label })),
    ...paye.faits,
  ]);
  ouvrirLesTravaux(get, set, devis.duree, label);
}
