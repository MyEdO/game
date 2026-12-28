import { caleSecheDuLieu, estBateauFluvial, lieuDuGroupe, villeQuiCommerce } from '../worldMap';
import type { InstallationsDuLieu, MapPlace } from '../worldMap';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { designeGaranti } from '../ligneDeJet';
import type { StakeRef } from '../../data';
import { tableDeLaCoque } from '../../engine/shipBuild';
import { estUnAeronef } from '../../engine/airNavigation';
import { formatDice } from '../../engine/dice';
import type { Tirage } from '../../engine/dice';
import { peutTenter, refusPersonneNePeutTenter } from '../../engine/skills';
import type { TestDesigne, VoieDuTest } from '../../engine/skills';
import { diviseurDeReparation } from '../../engine/repair';
import { navigationFluviale } from '../../engine/riverNavigation';
import { toMoney, toBrass } from '../../engine/money';
import { conditionCtxDe, faitsDuMouvement, payFromGroup, bourseDeLaCotisation } from '../bourseFlow';
import type { CascadeStep } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/etape';
import type { Get, Set } from '../flowTypes';
import type { CampaignVessel, Jeu } from '../etat';
import { refuserGeste } from '../refusVisible';
import { refusAQuai } from '../portFlow';
import { openSequence, idDansLaSequence } from '../rollSeam';
import { startCascade } from '../cascade';
import type { CascadeApplier } from '../cascade';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { appliquerAuNavire } from '../navireOps';
import type { PlayerText } from '../../i18n/playerText';
import type { GenreDEtape } from '../tablesPosees';
import { entreeDeRefus } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/journal';
import type { PorteurDeReparation } from './reparationDuGroupe';
import { etapeDeReparation, CONSTRUCTION_DE_BATEAUX, voiesDuConstructeur, reparateurParmi } from './reparationDuGroupe';
import { blessuresDeCoqueARestaurer } from './croisiere';
import { reparationTemporaireTient, leverLaReparationTemporaire } from './reparationTemporaire';
import { fixerLesCritiquesDuNavire } from './coque';
import { passerLesTravaux } from './perils';

export function ouvrirUneReparation(
  get: Get, set: Set, titre: PlayerText, kind: GenreDEtape, porteur: PorteurDeReparation,
  stake: StakeRef, meta?: CascadeStepMeta,
): void {
  const st = etapeDeReparation(get, idDansLaSequence(get, kind, 'test'), titre, kind, porteur, stake, meta);
  if (!st) return;
  const sequence = { title: titre, icon: 'voyage/reparer' as const, purpose: 'test' as const, steps: [st] };
  // Le curseur résout le Test d'un artisan IA et les dés qu'insère sa réussite reviennent au siège du monde.
  if (kind === TEST_DE_REPARATION_PERMANENTE) startCascade(get, set, sequence);
  else openSequence(get, set, sequence);
}

type VoieDeReparation = 'constructeur' | 'groupe';

/** Ce que le chantier d'un lieu répare pour de bon et à quel prix : la cale sèche du fleuve, l'atelier d'un appareil. MSRC 7 l.109-111 ;
 *  EDOC 07 l.351-355 */
interface BaremeDeReparation {
  nom: PlayerText;
  confier: PlayerText;
  nomDeLArtisan: PlayerText;
  installations: InstallationsDuLieu;
  artisan: TestDesigne;
  voiesDuGroupe: VoieDuTest[];
  personneDuGroupe: RaisonDuRefus;
  tarif: number;
  degats: Tirage;
  plusLesDR: boolean;
  /** Le dé des heures d'une réussite, ou les minutes de chaque essai. */
  duree: Tirage | { minutes: number };
  repareLesCritiques: boolean;
  enjeux: Record<VoieDeReparation | 'permanente', string>;
}
interface ChantierDuLieu { vessel: CampaignVessel; escale: string; bareme: BaremeDeReparation }

/** Le barème du navire `vessel` au lieu `lieu` : celui de sa table de coque (`reparations.chantier`), sinon la cale sèche du fleuve ;
 *  `undefined` où rien ne le répare. PUR. MSRC 7 l.109-111 ; EDOC 07 l.351-355 */
function baremeDeReparation(s: Jeu, vessel: CampaignVessel, lieu: MapPlace, cat: Catalogue): BaremeDeReparation | undefined {
  const appareil = tableDeLaCoque({ creatureId: vessel.vehicleId, voie: undefined }, cat)?.reparations?.chantier;
  if (appareil) {
    const { minutes, blessures, artisan, tarif, ...sujet } = appareil;
    const test = designeGaranti(sujet, vessel.vehicleId);
    return villeQuiCommerce(lieu, conditionCtxDe(s), cat) ? {
      nom: t('sv.reparationDuGroupe'), confier: t('chantier.confierALArtisan'), nomDeLArtisan: t('chantier.artisan'), installations: { constructeur: artisan, materiauxPourLeGroupe: true },
      artisan: test, voiesDuGroupe: [{ test }], personneDuGroupe: refusPersonneNePeutTenter(test),
      tarif, degats: blessures, plusLesDR: true, duree: { minutes }, repareLesCritiques: true,
      enjeux: { constructeur: 'appareil-reparation-par-l-artisan', groupe: 'appareil-reparation-par-le-groupe', permanente: 'appareil-reparation-permanente' },
    } : undefined;
  }
  const installations = caleSecheDuLieu(lieu);
  if (!installations || !estBateauFluvial(vessel, cat)) return undefined;
  const { permanentRepairGoldPerDamage, permanentRepairWounds, permanentRepairHours } = navigationFluviale(cat);
  return {
    nom: t('fleuve.caleSeche'), confier: t('fleuve.reparerParLeConstructeur'), nomDeLArtisan: t('ecran.commerce.constructeur'), installations,
    artisan: { skill: { id: 'metier', spec: CONSTRUCTION_DE_BATEAUX } }, voiesDuGroupe: voiesDuConstructeur(true, cat), personneDuGroupe: { motif: 'sansReparateur' },
    tarif: permanentRepairGoldPerDamage, degats: permanentRepairWounds, plusLesDR: false, duree: permanentRepairHours, repareLesCritiques: false,
    enjeux: { constructeur: 'fleuve-reparation-par-le-constructeur', groupe: 'fleuve-reparation-par-le-groupe', permanente: 'fleuve-reparation-permanente' },
  };
}

/** Le chantier où le navire de campagne est posé, au lieu du groupe. PUR. */
function chantierDuLieu(s: Jeu, cat: Catalogue): ChantierDuLieu | undefined {
  const { vessel } = s;
  const lieu = lieuDuGroupe(s);
  if (!vessel || !lieu || refusAQuai(s)) return undefined;
  const bareme = baremeDeReparation(s, vessel, lieu, cat);
  return bareme && { vessel, escale: lieu.id, bareme };
}

/** Le devis d'une réparation permanente : des Blessures rafistolées comptent comme perdues. MSRC 7 l.109-111 ; EDOC 07 l.351-355 ;
 *  DPG 28 l.25 */
function devisDeReparationPermanente(
  s: Jeu, { vessel, bareme }: ChantierDuLieu, voie: VoieDeReparation,
  accord: { plafond: number; tarif: number } | undefined, cat: Catalogue,
) {
  const { current, missing: perdues } = blessuresDeCoqueARestaurer(vessel, cat);
  const rafistolees = Math.min(vessel.blessuresRafistolees ?? 0, current);
  const missing = perdues + rafistolees;
  const tarif = accord?.tarif ?? (voie === 'constructeur' ? bareme.tarif : 0);
  const limite = Math.max(0, Math.min(missing, accord?.plafond ?? missing));
  const plafond = tarif > 0 && limite > 0
    ? Math.min(limite, Math.floor(toBrass(bourseDeLaCotisation(s)) / toBrass(toMoney({ gold: tarif }))))
    : limite;
  const { constructeur: valeur, materiauxPourLeGroupe } = bareme.installations;
  const porteur: PorteurDeReparation | null = voie === 'constructeur'
    ? valeur === undefined ? null : { monde: bareme.nomDeLArtisan, ligne: { test: bareme.artisan, valeur } }
    : materiauxPourLeGroupe ? reparateurParmi(s.party, bareme.voiesDuGroupe, cat) : null;
  const refus: RaisonDuRefus | null = !porteur
    ? voie === 'constructeur' ? { motif: 'sansConstructeur' } : materiauxPourLeGroupe ? bareme.personneDuGroupe : { motif: 'sansMateriaux' }
    : !accord && missing <= 0 && !reparationTemporaireTient(vessel) && !(bareme.repareLesCritiques && vessel.criticals?.length) ? { motif: 'aucuneBlessureARestaurer' }
    : !accord && limite > 0 && plafond <= 0 ? { motif: 'bourseInsuffisante', cout: toMoney({ gold: tarif }) }
    : null;
  return { perdues, rafistolees, missing, plafond, tarif, porteur, refus };
}

/** Ce que le chantier du lieu offre au navire de campagne ; `null` : il n'y en a pas. PUR. MSRC 7 l.109-111 ; EDOC 07 l.351-355 */
export function chantierEnVue(s: Jeu, cat: Catalogue): { nom: PlayerText; offres: { voie: VoieDeReparation; libelle: PlayerText; refus: RaisonDuRefus | null }[] } | null {
  const chantier = chantierDuLieu(s, cat);
  if (!chantier) return null;
  const { nom, confier, installations } = chantier.bareme;
  const voies: { voie: VoieDeReparation; libelle: PlayerText }[] = [
    ...(installations.constructeur !== undefined ? [{ voie: 'constructeur' as const, libelle: confier }] : []),
    ...(installations.materiauxPourLeGroupe ? [{ voie: 'groupe' as const, libelle: t('chantier.reparerParLeGroupe') }] : []),
  ];
  return { nom, offres: voies.map((v) => ({ ...v, refus: devisDeReparationPermanente(s, chantier, v.voie, undefined, cat).refus })) };
}

export const TEST_DE_REPARATION_PERMANENTE = 'reparation-permanente';
export const DEGATS_DE_REPARATION_PERMANENTE = 'reparation-permanente-degats';
export const DUREE_DE_REPARATION_PERMANENTE = 'reparation-permanente-duree';
const REPARATION_PERMANENTE: readonly string[] = [TEST_DE_REPARATION_PERMANENTE, DEGATS_DE_REPARATION_PERMANENTE, DUREE_DE_REPARATION_PERMANENTE];

/** MSRC 7 l.109-111 ; EDOC 07 l.351-355 */
export function reparerPourDeBon(get: Get, set: Set, voie: VoieDeReparation): void {
  const s = get();
  const chantier = chantierDuLieu(s, s.catalogue);
  if (!chantier) {
    refuserGeste(get, set, refusAQuai(s) ?? { motif: s.vessel && estUnAeronef(s.vessel.vehicleId, s.catalogue) ? 'sansAtelierDAppareil' : 'sansCaleSeche' });
    return;
  }
  if ([s.pendingCascade, ...s.suspendedCascades].some((p) => p?.participants.slice(p.cursor).some((st) => REPARATION_PERMANENTE.includes(st.kind)))) {
    refuserGeste(get, set, { motif: 'reparationEnCours' });
    return;
  }
  const devis = devisDeReparationPermanente(s, chantier, voie, undefined, s.catalogue);
  if (devis.refus) { refuserGeste(get, set, devis.refus); return; }
  const { vessel, escale, bareme } = chantier;
  const porteur = garanti(devis.porteur, voie, 'réparateur au chantier');
  const stake = stakeRef('voyage', bareme.enjeux[devis.missing <= 0 ? 'permanente' : voie], { values: {
    degats: formatDice(bareme.degats.dice), plafond: devis.plafond, tarif: devis.tarif,
    ...('minutes' in bareme.duree ? { minutes: bareme.duree.minutes } : { heures: formatDice(bareme.duree.dice) }),
  } }, s.catalogue);
  ouvrirUneReparation(get, set, bareme.nom, TEST_DE_REPARATION_PERMANENTE, porteur, stake, {
    vesselUid: vessel.uid, escale, plafondReparation: devis.plafond, tarifReparation: devis.tarif,
    ...(porteur.monde ? { constructeur: porteur.ligne.valeur } : {}),
  });
}

export function chantierDeLaReparation(s: Jeu, step: CascadeStep, cat: Catalogue): ChantierDuLieu | undefined {
  const chantier = chantierDuLieu(s, cat);
  if (!chantier || chantier.vessel.uid !== step.meta?.vesselUid || chantier.escale !== step.meta.escale) return undefined;
  const { constructeur, artisanId, specialiteReparation } = step.meta;
  const { installations, voiesDuGroupe } = chantier.bareme;
  if (constructeur !== undefined) return installations.constructeur === constructeur ? chantier : undefined;
  const artisan = installations.materiauxPourLeGroupe && s.party.find((hero) => hero.id === artisanId);
  return artisan && voiesDuGroupe.some(({ test }) => test.skill?.spec === specialiteReparation && peutTenter(artisan, { ...test, contexte: 'reparation' }, cat)) ? chantier : undefined;
}

/** L'artisan de l'étape `step` et sa Spécialisation, tels que ses dés les portent (`minutesDeLaReparation`). */
export const artisanDe = (step: CascadeStep): CascadeStepMeta => ({ artisanId: step.actorId, specialiteReparation: step.teste?.skill?.spec });

/** Les minutes que prennent les `minutes` nominales de la réparation que porte `step`, à l'allure de son artisan
 *  (`diviseurDeReparation`). CRB 021 l.688 */
export function minutesDeLaReparation(s: Jeu, step: CascadeStep, minutes: number, cat: Catalogue): number {
  const { artisanId, specialiteReparation } = step.meta ?? {};
  const artisan = s.party.find((h) => h.id === artisanId);
  const allure = artisan && typeof specialiteReparation === 'string' ? diviseurDeReparation(artisan, { id: 'metier', spec: specialiteReparation }, cat) : 1;
  return minutes / allure;
}

/** La réparation permanente se conclut : elle rend les Blessures perdues, puis les rafistolées, pour de bon, et se paie. MSRC 7 l.109-111 ;
 *  EDOC 07 l.351-355 ; DPG 28 l.25 */
export const acheverLaReparationPermanente: CascadeApplier = (get, set, step, _hero, { steps, index }) => {
  const s = get();
  const chantier = chantierDeLaReparation(s, step, s.catalogue);
  const degats = step.kind === DEGATS_DE_REPARATION_PERMANENTE ? step : steps[index - 1];
  const tirees = degats?.kind === DEGATS_DE_REPARATION_PERMANENTE ? degats.de?.result?.total : undefined;
  const { constructeur, plafondReparation, tarifReparation } = step.meta ?? {};
  if (!chantier || tirees === undefined || typeof plafondReparation !== 'number' || typeof tarifReparation !== 'number') {
    return { applique: [entreeDeRefus({ motif: 'chantierInterrompu' })] };
  }
  const { nom, duree, repareLesCritiques } = chantier.bareme;
  const source = { libelle: nom };
  const voie = constructeur === undefined ? 'groupe' : 'constructeur';
  const devis = devisDeReparationPermanente(s, chantier, voie, { plafond: plafondReparation, tarif: tarifReparation }, s.catalogue);
  if (devis.refus) return { applique: [entreeDeRefus(devis.refus)] };
  const n = Math.max(0, Math.min(tirees, devis.plafond));
  const rendues = Math.min(n, devis.perdues);
  const prix = toMoney({ gold: n * devis.tarif });
  const debits = prix.gold > 0 ? payFromGroup(get, set, prix, { motif: 'navire' }) : {};
  if (!debits) return { applique: [entreeDeRefus({ motif: 'bourseInsuffisante', cout: prix })] };
  const permanente = n > 0 || plafondReparation === 0 || devis.tarif === 0;
  const soin = rendues > 0 ? appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount: rendues }] }, {
    idNeuf: get().forgerUnId, auteurId: null, label: nom,
  }) : [];
  const critiques = permanente && repareLesCritiques ? fixerLesCritiquesDuNavire(get, set, {
    ...garanti(get().vessel, 'navire', 'navire réparé au chantier'), blessuresRafistolees: devis.rafistolees - (n - rendues) || undefined,
  }, []) : [];
  const levee = permanente ? leverLaReparationTemporaire(get, set, source) : [];
  const travaux = 'minutes' in duree ? [passerLesTravaux(get, minutesDeLaReparation(s, step, duree.minutes, s.catalogue))] : [];
  if (step.kind === DUREE_DE_REPARATION_PERMANENTE) get().avancerLeTemps(minutesDeLaReparation(s, step, garanti(step.de?.result, step.id, 'dé des heures').total * 60, s.catalogue));
  const refus = permanente ? [] : [entreeDeRefus(devis.missing > 0
    ? { motif: 'bourseInsuffisante', cout: toMoney({ gold: devis.tarif }) } : { motif: 'aucuneBlessureARestaurer' })];
  return { applique: [...refus, ...soin, ...critiques, ...levee, ...faitsDuMouvement(get(), debits, -1, source), ...travaux] };
};
