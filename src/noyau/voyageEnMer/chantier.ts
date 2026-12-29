import { lieuDuGroupe, portDuLieu, accosteEnToutLieu } from '../worldMap';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { libelleOuAbsence } from '../../data/schemas/catalogue/libelles';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { SHIP_SIZE_ORDER, shipSizeOfLength } from '../../engine/coque';
import { cargoTotalEnc } from '../../engine/cargo';
import { installAmount, installCost, prixDeLaReparation, piecesDeLaReparation } from '../../engine/shipBuild';
import { estUnAeronef } from '../../engine/airNavigation';
import type { TestDesigne } from '../../engine/skills';
import type { Formula } from '../../engine/ops/formules';
import { foulingEffects, reparationMaritime } from '../../engine/seaNavigation';
import { modificateursAuCarenage } from '../../engine/seaVoyage';
import { navalTraitsDe, shipHasNavalTrait, vesselNavalTraits, contenanceDuNavire } from '../../engine/navalTraits';
import { toMoney, toBrass } from '../../engine/money';
import { conditionCtxDe, faitsDuMouvement, payFromGroup, refusDesPorteurs, porteursDeLaCotisation } from '../bourseFlow';
import { traitsPrives } from '../../engine/critiquesAuRegistre';
import type { Combatant } from '../../engine/types';
import type { Get, Set } from '../flowTypes';
import type { CampaignVessel } from '../etat';
import { refuserGeste } from '../refusVisible';
import { refusAQuai, refusDeGesteAQuai } from '../portFlow';
import { dataLabel } from '../../data/schemas/dataLabel';
import { t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import { garanti } from '../../lib/garanti';
import { navireVise } from '../navireOps';
import type { EntreeDuJournal, RaisonDuRefus } from '../../engine/journal';
import { entreeDeFait, faitDAmelioration, faitDeJauge } from '../../engine/faits';
import { blessuresDeCoqueARestaurer } from './croisiere';
import { reparationTemporaireTient } from './reparationTemporaire';
import { reparateurDuGroupe, plafondDeLaReparationDuGroupe } from './reparationDuGroupe';
import { reparerPourDeBon, ouvrirUneReparation } from './reparationPermanente';
import { fixerLesCritiquesDuNavire } from './coque';
import { ouvrirLesTravaux } from './perils';

/** Devis du CHANTIER naval d'un navire contre les bourses du groupe `party` (`refusDesPorteurs`) : réparation (ch.13 l.643 ;
 *  ch.12 l.295) et carénage (ch.13 l.150-159), avec le refus de chaque geste (`null` : le geste passe).
 *  SOURCE UNIQUE de `reparerAuPort`, `reparerParLeGroupe` (son réparateur et les pièces détachées de `party`),
 *  `portCareenVessel` et de l'écran du port. PUR. */
export interface DevisDeChantier {
  max: number; current: number; missing: number; lissage: boolean; reparationGold: number; refusReparation: RaisonDuRefus | null;
  /** Refus de la réparation par le groupe lui-même (`reparerParLeGroupe`), `null` : le geste passe. MDG 13 l.639 */
  refusReparationParLeGroupe: RaisonDuRefus | null;
  foulLevel: number; carenagePct: number; carenageGold: number; refusCarenage: RaisonDuRefus | null;
}

export function devisDeChantier(
  vessel: CampaignVessel, refusDuQuai: RaisonDuRefus | null, party: readonly Combatant[], porteurs: readonly Combatant[], cat: Catalogue = catalogueDuProcessus(),
): DevisDeChantier {
  const v = entreeDe('vehicles', vessel.vehicleId, cat);
  const { max, current, missing } = blessuresDeCoqueARestaurer(vessel, cat);
  const lissage = shipHasNavalTrait(vesselNavalTraits(vessel, cat), 'lissage');
  const reparationGold = Math.ceil(prixDeLaReparation(missing, lissage, cat));
  const foulLevel = vessel.fouling?.niveau ?? 0;
  const carenagePct = foulingEffects(foulLevel, cat).repairPctOfBase;
  const carenageGold = Math.ceil((v?.purchase?.price?.gold ?? 0) * (carenagePct / 100));
  return {
    max, current, missing, lissage, reparationGold, foulLevel, carenagePct, carenageGold,
    refusReparation: refusDuQuai ?? (missing <= 0 && !vessel.criticals?.length && !reparationTemporaireTient(vessel) ? { motif: 'hullIntact' }
      : refusDesPorteurs(porteurs, toMoney({ gold: reparationGold }))),
    // MDG 13 l.639 ; MDG 15 l.305
    refusReparationParLeGroupe: refusDuQuai ?? (missing <= 0 && !reparationTemporaireTient(vessel) ? { motif: 'aucuneBlessureARestaurer' }
      : !reparateurDuGroupe(party, cat) ? { motif: 'sansReparateurEnMer' }
      : missing > 0 && plafondDeLaReparationDuGroupe(vessel, party, cat) <= 0 ? { motif: 'sansPiecesDetachees', enc: piecesDeLaReparation(1, lissage, cat) }
      : null),
    refusCarenage: refusDuQuai ?? (foulLevel <= 0 && !modificateursAuCarenage(vessel.modificateurs).length ? { motif: 'hullClean' }
      : refusDesPorteurs(porteurs, toMoney({ gold: carenageGold }))),
  };
}

/** Ce que teste le constructeur naval du port, sans fiche. MDG 13 l.641 */
export const METIER_DU_CONSTRUCTEUR_DE_NAVIRES: TestDesigne = { skill: { id: 'metier', spec: 'constructeur-de-navires' } };

/** RÉPARATION par le groupe au chantier : UN Test de Métier de son réparateur (`reparateurDuGroupe`), sous le refus du
 *  devis ; l'issue se joue à l'applier `mer-reparation-du-groupe`. MDG 13 l.639-641 */
export function reparerParLeGroupe(get: Get, set: Set): void {
  const vessel = get().vessel;
  if (!vessel) { refuserGeste(get, set, { motif: 'sansNavire' }); return; }
  if (!garanti(entreeDe('vehicles', vessel.vehicleId, get().catalogue), vessel.vehicleId, 'navire à réparer').hull) { refuserGeste(get, set, { motif: 'navireSansCoque' }); return; }
  if (accosteEnToutLieu(vessel, get().catalogue)) return reparerPourDeBon(get, set, 'groupe');
  const party = get().party;
  const devis = devisDeChantier(vessel, refusDeGesteAQuai(get()), party, porteursDeLaCotisation(get()), get().catalogue);
  if (devis.refusReparationParLeGroupe) { refuserGeste(get, set, devis.refusReparationParLeGroupe); return; }
  const reparateur = garanti(reparateurDuGroupe(party, get().catalogue), 'groupe', 'réparateur du navire');
  const plafond = plafondDeLaReparationDuGroupe(vessel, party, get().catalogue);
  const stake = devis.missing > 0
    ? stakeRef('voyage', 'mer-reparation-du-groupe', { values: { plafond } }, get().catalogue)
    : stakeRef('voyage', 'mer-reparation-du-groupe-permanente', undefined, get().catalogue);
  ouvrirUneReparation(get, set, t('sv.reparationDuGroupe'), 'mer-reparation-du-groupe', reparateur, stake);
}

/** CARÉNAGE en cale sèche (Salissures, ch.13 l.150-159) : « pour récurer un bateau de Taille Moyenne ou
 *  plus, il doit être emmené dans une cale sèche » — coût = % du coût de base par NIVEAU (colonne
 *  Réparation du tableau). Lève aussi les modificateurs « jusqu'au carénage » (`modificateursAuCarenage`). */
export function portCareenVessel(get: Get, set: Set): EntreeDuJournal[] {
  const vessel = get().vessel;
  if (!vessel) { refuserGeste(get, set, { motif: 'sansNavire' }); return []; }
  const devis = devisDeChantier(vessel, refusDeGesteAQuai(get()), get().party, porteursDeLaCotisation(get()), get().catalogue);
  if (devis.refusCarenage) { refuserGeste(get, set, devis.refusCarenage); return []; }
  const cost = toMoney({ gold: devis.carenageGold });
  const debits = devis.carenageGold > 0 ? garanti(payFromGroup(get, set, cost, { motif: 'navire' }), vessel.vehicleId, 'débit du carénage que le devis couvre') : {};
  set({ vessel: { ...vessel, fouling: { ...vessel.fouling, niveau: 0 }, modificateurs: (vessel.modificateurs ?? []).filter((m) => m.jusqua !== 'carenage') } }); // MDG 15 l.151
  const coque = garanti(navireVise(get())?.coque, vessel.vehicleId, 'coque du navire caréné');
  const source = { libelle: t('fleuve.caleSeche') };
  return [
    ...(devis.foulLevel > 0 ? [entreeDeFait(coque, faitDeJauge(coque, 'salissures', -devis.foulLevel, 0), source)] : []),
    ...faitsDuMouvement(get(), debits, -1, source),
  ];
}

/** Devis de POSE d'une Amélioration navale (MDG 12 l.197-366 ; MSRC 12 l.21-25, l.54-135) : coût et poids
 *  (`installCost`), durée en jours (`duree`, tirée à la porte), et refus (`null` : la pose passe) contre les bourses
 *  de `porteurs` (`refusDesPorteurs`) et le port `portRef` (`MapPlace.port.ref`, `naval-ports.json`). SOURCE UNIQUE de
 *  `installerLAmelioration` et de l'écran du port. PUR. MDG 15 l.253 ; MDG 12 l.232 */
export type DevisDAmelioration = { traitId: string; label: PlayerText; enc: number | null; modele?: string } & ({ refus: null; gold: number; duree: Formula } | { refus: RaisonDuRefus; gold: number | null; duree: Formula | null });

export function devisDAmelioration(vessel: CampaignVessel | null, traitId: string, units: number, porteurs: readonly Combatant[], refusDuQuai: RaisonDuRefus | null, portRef: string | undefined, cat: Catalogue = catalogueDuProcessus(), modele?: string): DevisDAmelioration {
  const v = vessel ? entreeDe('vehicles', vessel.vehicleId, cat) : undefined;
  const entry = entreeDe('navalTraits', traitId, cat);
  const label = libelleOuAbsence(entry, 'amelioration', traitId);
  if (!vessel || !v?.ship || !entry) return { traitId, label, gold: null, enc: null, duree: null, refus: { motif: 'upgradeNotFound' } };
  if (entry.kind !== 'amelioration') return { traitId, label, gold: null, enc: null, duree: null, refus: { motif: 'upgradeIsTrait', amelioration: { id: traitId } } };
  if (!entry.install) return { traitId, label, gold: null, enc: null, duree: null, refus: { motif: 'upgradeNoPrice', amelioration: { id: traitId } } };
  const coque = { id: v.id, voies: v.voies, ship: v.ship };
  const { gold, enc } = installCost(entry.install, coque, units, cat);
  const duree: Formula = vessel.constructeurDEscale?.duration
    ?? (entry.install.jours && installAmount(entry.install.jours, coque, 1, entry.install.voie?.id, cat))
    ?? reparationMaritime(cat).joursDePose;
  if (gold == null) {
    const embarquee = embarcationsDuBord(vessel, cat).find(({ id }) => id === modele);
    if (!embarquee) return { traitId, label, gold, enc, duree, refus: { motif: 'upgradeEmbedded', amelioration: { id: traitId } } };
    const { prix } = embarquee;
    const commun = { traitId, modele, label: t('sv.embarcationDuModele', { amelioration: label, modele: dataLabel(embarquee.label) }), gold: toBrass(prix) / toBrass(toMoney({ gold: 1 })), enc: embarquee.enc, duree };
    const refus = refusDuQuai ?? refusDesPorteurs(porteurs, prix);
    return refus ? { ...commun, refus } : { ...commun, refus: null };
  }
  if (entry.install.chantierSpecialise && !(portRef && entreeDe('navalPorts', portRef, cat)?.chantierNavalSpecialise)) return { traitId, label, gold, enc, duree, refus: { motif: 'upgradeNeedsShipyard', amelioration: { id: traitId } } };
  if (refusDuQuai) return { traitId, label, gold, enc, duree, refus: refusDuQuai };
  const refus = refusDesPorteurs(porteurs, toMoney({ gold }));
  return refus ? { traitId, label, gold, enc, duree, refus } : { traitId, label, gold, enc, duree, refus: null };
}

/** Les modèles d'Embarcation de bord que le navire `vessel` peut prendre : un bateau du marché, de Taille Minuscule à Très Petite, dont
 *  l'Encombrement tient dans ce que sa cale laisse. PUR. MDG 12 l.264-274 */
function embarcationsDuBord(vessel: CampaignVessel, cat: Catalogue) {
  const place = contenanceDuNavire(vessel.vehicleId, vessel.upgrades, cat) - cargoTotalEnc(vessel.cargo ?? []);
  return collectionDuCatalogue('vehicles', cat).flatMap((v) => {
    const { purchase, enc, ship } = v;
    return ship && purchase?.price && enc != null && enc <= place && !estUnAeronef(v.id, cat)
      && SHIP_SIZE_ORDER[shipSizeOfLength(ship.longueurM, cat)] <= SHIP_SIZE_ORDER['tres-petite'] ? [{ id: v.id, label: v.label, prix: purchase.price, enc }] : [];
  });
}

/** Améliorations proposées au chantier : celles à pose chiffrée que le navire ne porte pas encore, ou dont un Critique le prive
 *  (`traitsPrives`), chacune avec son devis (une unité), l'Embarcation de bord un devis par modèle (`embarcationsDuBord`). MDG 13 l.711, l.724, l.762, l.764 */
export function ameliorationsAuChantier(vessel: CampaignVessel, porteurs: readonly Combatant[], refusDuQuai: RaisonDuRefus | null, portRef: string | undefined, cat: Catalogue = catalogueDuProcessus()): DevisDAmelioration[] {
  const prives = traitsPrives(vessel.criticals, cat);
  const owned = new Set((vessel.upgrades ?? []).map((u) => u.id).filter((id) => !prives.has(id)));
  return collectionDuCatalogue('navalTraits', cat)
    .filter((tr) => tr.kind === 'amelioration' && tr.install && !owned.has(tr.id))
    .flatMap((tr) => (tr.install?.installation === 'modele' ? embarcationsDuBord(vessel, cat).map(({ id }) => id) : [undefined])
      .map((modele) => devisDAmelioration(vessel, tr.id, 1, porteurs, refusDuQuai, portRef, cat, modele)))
    .filter((d) => d.gold != null);
}

/** POSE d'une Amélioration navale : le refus de `devisDAmelioration` tombe avant tout débit ; la réf rejoint
 *  `vessel.upgrades` (recopiée sur la coque à chaque départ), un Critique qui en privait le navire la lui rend, et les jours de la pose passent. `units` = cabines
 *  multiples, etc. Les jours se tirent à la porte (`ouvrirLesTravaux`). MDG 12 l.232 ; MDG 12 l.295 ; MDG 15 l.253 */
export function installerLAmelioration(get: Get, set: Set, traitId: string, units = 1, modele?: string): void {
  const s = get();
  const { vessel } = s;
  const ici = lieuDuGroupe(s);
  const port = ici && portDuLieu(ici, conditionCtxDe(s));
  const refusDuQuai = port ? refusAQuai(s) : refusDeGesteAQuai(s);
  const devis = devisDAmelioration(vessel, traitId, units, porteursDeLaCotisation(s), refusDuQuai, port?.ref, get().catalogue, modele);
  if (devis.refus !== null) { refuserGeste(get, set, devis.refus); return; }
  const navire = garanti(vessel, 'vessel', 'navire du devis d’Amélioration');
  const { gold, label } = devis;
  const debits = garanti(payFromGroup(get, set, toMoney({ gold }), { motif: 'navire' }), traitId, 'débit de l’Amélioration que le devis couvre');
  const cles = navire.criticals ?? [];
  const restent = cles.filter((cle) => !traitsPrives([cle], s.catalogue).has(traitId));
  const possede = navalTraitsDe(navire.vehicleId, navire.upgrades, undefined, s.catalogue).some(({ id }) => id === traitId);
  if (restent.length === cles.length || !possede) set({ vessel: { ...navire, upgrades: [...(navire.upgrades ?? []), { id: traitId, ...(units > 1 ? { value: units } : {}) }] } });
  const leves = restent.length === cles.length ? [] : fixerLesCritiquesDuNavire(get, set, garanti(get().vessel, navire.uid, 'navire amélioré'), restent);
  const coque = garanti(navireVise(get())?.coque, navire.vehicleId, 'coque du navire amélioré');
  get().ecrireAuJournal([
    ...leves,
    entreeDeFait(coque, faitDAmelioration(coque, { id: traitId, nom: label }, units)),
    ...faitsDuMouvement(get(), debits, -1, { libelle: label }),
  ]);
  ouvrirLesTravaux(get, set, devis.duree, label);
}
