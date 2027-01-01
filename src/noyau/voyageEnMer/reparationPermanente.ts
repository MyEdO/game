import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { atelierDansLaVille } from '../ateliersDeLaVille';
import { caleSecheDuLieu, estBateauFluvial, lieuDuGroupe, villeQuiCommerce } from '../worldMap';
import type { InstallationsDuLieu, MapPlace } from '../worldMap';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { designeGaranti } from '../ligneDeJet';
import type { StakeRef } from '../../data';
import { etatAZeroTenu, reparationsDeLaCoque, tableDeLaCoque } from '../../engine/shipBuild';
import { rangeesDeCritiqueDeCoque } from '../../data/schemas/catalogue/shipCriticals';
import type { Combatant } from '../../engine/types';
import { estUnAeronef } from '../../engine/airNavigation';
import { formatDice } from '../../engine/dice';
import type { Tirage } from '../../engine/dice';
import { peutTenter, refusPersonneNePeutTenter } from '../../engine/skills';
import type { TestDesigne, VoieDuTest } from '../../engine/skills';
import { facteurDeReparation, vesselNavalTraits } from '../../engine/navalTraits';
import { diviseurDeReparation } from '../../engine/repair';
import { navigationFluviale } from '../../engine/riverNavigation';
import { toMoney, toBrass } from '../../engine/money';
import { conditionCtxDe, faitsDuMouvement, payFromGroup, bourseDeLaCotisation } from '../bourseFlow';
import type { CascadeStep } from '../pendings/cascade';
import type { CascadeStepMeta } from '../pendings/etape';
import type { Get, Set } from '../flowTypes';
import type { Jeu } from '../etat';
import { coqueTenue, ecrireLeRegistre, soignerLaCoque, vehiculeAPortee, type PorteurDeCoque } from '../coqueTenue';
import { refuserGeste } from '../refusVisible';
import { refusAQuai } from '../portFlow';
import { openSequence, idDansLaSequence } from '../rollSeam';
import { startCascade } from '../cascade';
import type { CascadeApplier } from '../cascade';
import { jouerFlowEntier } from '../effets/marche';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import type { PlayerText } from '../../i18n/playerText';
import type { GenreDEtape } from '../tablesPosees';
import { entreeDeRefus } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/journal';
import type { PorteurDeReparation } from './reparationDuGroupe';
import { etapeDeReparation, CONSTRUCTION_DE_BATEAUX, voiesDuConstructeur, reparateurParmi, reparateurs, refusDuReparateur } from './reparationDuGroupe';
import { blessuresDeCoqueARestaurer } from './croisiere';
import { reparationTemporaireTient, leverLaReparationTemporaire } from './reparationTemporaire';
import { passerLesTravaux } from './perils';

export function ouvrirUneReparation(
  get: Get, set: Set, titre: PlayerText, kind: GenreDEtape, garde: PorteurDeCoque, porteur: PorteurDeReparation,
  stake: StakeRef, meta?: CascadeStepMeta,
): void {
  const st = etapeDeReparation(get, idDansLaSequence(get, kind, 'test'), titre, kind, garde, porteur, stake, meta);
  if (!st) return;
  const sequence = { title: titre, icon: 'voyage/reparer' as const, purpose: 'test' as const, steps: [st] };
  // Le curseur résout le Test d'un artisan IA et les dés qu'insère sa réussite reviennent au siège du monde.
  if (kind === TEST_DE_REPARATION_PERMANENTE) startCascade(get, set, sequence);
  else openSequence(get, set, sequence);
}

type VoieDeReparation = 'constructeur' | 'groupe';

/** Ce que le chantier d'un lieu répare pour de bon et à quel prix : la cale sèche du fleuve, l'atelier d'un appareil. MSRC 30 l.5-7 ;
 *  EDOC 047 l.42-46 */
interface BaremeDeReparation {
  nom: PlayerText;
  confier: PlayerText;
  parLeGroupe: PlayerText;
  nomDeLArtisan: PlayerText;
  installations: InstallationsDuLieu;
  artisan: TestDesigne;
  voiesDuGroupe: VoieDuTest[];
  /** Ceux du groupe qui réparent là, et pourquoi nul ne le fait. */
  membres: readonly Combatant[];
  personneDuGroupe: RaisonDuRefus;
  tarif: number;
  degats: Tirage;
  plusLesDR: boolean;
  /** Le dé des heures d'une réussite, ou les minutes de chaque essai. */
  duree: Tirage | { minutes: number };
  repareLesCritiques: boolean;
  enjeux: Record<VoieDeReparation | 'permanente', string>;
}
interface ChantierDuLieu { porteur: PorteurDeCoque; escale?: string; bareme: BaremeDeReparation }

/** Le lieu du groupe a-t-il un atelier du Métier `metier` : une ville qui commerce, ou un établissement qui l'ouvre
 *  (`atelierDansLaVille`) ? PUR. EDOC 047 l.42-46 */
export function atelierDuGroupe(s: Jeu, metier: RefDesignee | undefined, cat: Catalogue): boolean {
  const lieu = lieuDuGroupe(s), ctx = conditionCtxDe(s);
  return lieu !== undefined && (villeQuiCommerce(lieu, ctx, cat)
    || (metier !== undefined && ctx.monde !== undefined && atelierDansLaVille(s.worldMap?.places ?? [], lieu.id, ctx.monde, metier, cat)));
}

/** Une avarie de la table de coque `tableId` se répare-t-elle par son propre travail ? EDOC 047 l.27-46 ; EW 17 l.24-36. PUR. */
const avariesAPart = (tableId: string, cat: Catalogue): boolean =>
  rangeesDeCritiqueDeCoque(cat).some(({ document, rangee: { reparation } }) => document.tables.some((id) => id === tableId) && typeof reparation === 'object' && reparation.minutes !== undefined);

/** Le barème de la coque que garde `porteur` au lieu `lieu` : celui de ses réparations (`reparationsDeLaCoque`), à l'atelier d'une ville ou,
 *  si la table le dit et que la coque n'est pas une épave, partout avec ses outils ; sinon la cale sèche du fleuve ;
 *  `undefined` où rien ne la répare. PUR. MSRC 30 l.5-7, MSRC 39 l.37 ; EDOC 047 l.42-46 ; EW 19 l.135-139 */
function baremeDeReparation(s: Jeu, porteur: PorteurDeCoque, lieu: MapPlace | undefined, cat: Catalogue): BaremeDeReparation | undefined {
  const coque = { creatureId: porteur.vehicleId, voie: undefined, conditions: porteur.conditions ?? [] };
  const table = tableDeLaCoque(coque, cat);
  const reparations = reparationsDeLaCoque(coque, cat);
  if (table && reparations) {
    const { minutes, blessures, artisan, tarif, partout, ...sujet } = reparations.chantier;
    const test = designeGaranti(sujet, porteur.vehicleId);
    const enVille = atelierDuGroupe(s, test.skill, cat);
    if (!enVille && !(partout && !etatAZeroTenu(coque, cat))) return undefined;
    const aPart = avariesAPart(table.id, cat);
    return {
      nom: t(aPart ? 'step.reparationDuVehicule' : 'sv.reparationDuGroupe'), confier: t(aPart ? 'chantier.confierLesBlessures' : 'chantier.confierALArtisan'), parLeGroupe: t(aPart ? 'chantier.reparerLesBlessures' : 'chantier.reparerParLeGroupe'), nomDeLArtisan: t('chantier.artisan'),
      installations: { ...(enVille ? { constructeur: artisan } : {}), materiauxPourLeGroupe: true }, artisan: test, voiesDuGroupe: [{ test }],
      membres: enVille ? s.party : reparateurs(s.party, test, cat), personneDuGroupe: (enVille ? undefined : refusDuReparateur(s.party, test, cat)) ?? refusPersonneNePeutTenter(test),
      tarif, degats: blessures, plusLesDR: true, duree: { minutes }, repareLesCritiques: !aPart,
      enjeux: aPart ? { constructeur: 'vehicule-reparation-par-l-artisan', groupe: 'vehicule-reparation-par-le-groupe', permanente: 'appareil-reparation-permanente' }
        : { constructeur: 'appareil-reparation-par-l-artisan', groupe: 'appareil-reparation-par-le-groupe', permanente: 'appareil-reparation-permanente' },
    };
  }
  if (!lieu) return undefined;
  const installations = caleSecheDuLieu(lieu);
  if (!installations || !estBateauFluvial(porteur, cat)) return undefined;
  const { permanentRepairGoldPerDamage, permanentRepairWounds, permanentRepairHours } = navigationFluviale(cat);
  return {
    nom: t('fleuve.caleSeche'), confier: t('fleuve.reparerParLeConstructeur'), parLeGroupe: t('chantier.reparerParLeGroupe'), nomDeLArtisan: t('ecran.commerce.constructeur'), installations,
    artisan: { skill: { id: 'metier', spec: CONSTRUCTION_DE_BATEAUX } }, voiesDuGroupe: voiesDuConstructeur(true, cat), membres: s.party, personneDuGroupe: { motif: 'sansReparateur' },
    tarif: permanentRepairGoldPerDamage * facteurDeReparation(vesselNavalTraits(porteur, cat), cat), degats: permanentRepairWounds, plusLesDR: false, duree: permanentRepairHours, repareLesCritiques: false,
    enjeux: { constructeur: 'fleuve-reparation-par-le-constructeur', groupe: 'fleuve-reparation-par-le-groupe', permanente: 'fleuve-reparation-permanente' },
  };
}

/** Le chantier de la coque tenue, au lieu du groupe : le navire de campagne à quai, ou le véhicule possédé `uid` à sa portée. PUR. */
function chantierDuLieu(s: Jeu, cat: Catalogue, uid?: string): ChantierDuLieu | undefined {
  const duVehicule = uid !== undefined && uid !== s.vessel?.uid;
  const porteur = duVehicule ? coqueTenue(s, uid)?.porteur : s.vessel;
  const lieu = lieuDuGroupe(s);
  if (!porteur || (duVehicule ? !vehiculeAPortee(s, uid) : !lieu || refusAQuai(s))) return undefined;
  const bareme = baremeDeReparation(s, porteur, lieu, cat);
  return bareme && { porteur, escale: lieu?.id, bareme };
}

/** Le devis d'une réparation permanente : des Blessures rafistolées comptent comme perdues. MSRC 30 l.5-7 ; EDOC 047 l.42-46 ;
 *  DPG 28 l.25 */
function devisDeReparationPermanente(
  s: Jeu, { porteur: garde, bareme }: ChantierDuLieu, voie: VoieDeReparation,
  accord: { plafond: number; tarif: number } | undefined, cat: Catalogue,
) {
  const { current, missing: perdues } = blessuresDeCoqueARestaurer(garde, cat);
  const rafistolees = Math.min(garde.blessuresRafistolees ?? 0, current);
  const missing = perdues + rafistolees;
  const tarif = accord?.tarif ?? (voie === 'constructeur' ? bareme.tarif : 0);
  const limite = Math.max(0, Math.min(missing, accord?.plafond ?? missing));
  const plafond = tarif > 0 && limite > 0
    ? Math.min(limite, Math.floor(toBrass(bourseDeLaCotisation(s)) / toBrass(toMoney({ gold: tarif }))))
    : limite;
  const { constructeur: valeur, materiauxPourLeGroupe } = bareme.installations;
  const porteur: PorteurDeReparation | null = voie === 'constructeur'
    ? valeur === undefined ? null : { monde: bareme.nomDeLArtisan, ligne: { test: bareme.artisan, valeur } }
    : materiauxPourLeGroupe ? reparateurParmi(bareme.membres, bareme.voiesDuGroupe, cat) : null;
  const refus: RaisonDuRefus | null = !porteur
    ? voie === 'constructeur' ? { motif: 'sansConstructeur' } : materiauxPourLeGroupe ? bareme.personneDuGroupe : { motif: 'sansMateriaux' }
    : !accord && missing <= 0 && !reparationTemporaireTient(garde) && !(bareme.repareLesCritiques && garde.criticals?.length) ? { motif: 'aucuneBlessureARestaurer' }
    : !accord && limite > 0 && plafond <= 0 ? { motif: 'bourseInsuffisante', cout: toMoney({ gold: tarif }) }
    : null;
  return { perdues, rafistolees, missing, plafond, tarif, porteur, refus };
}

/** Ce que le chantier offre à la coque tenue, sa durée et son prix ; `null` : il n'y en a pas. PUR. MSRC 30 l.5-7 ; EDOC 047 l.42-46 */
export function chantierEnVue(s: Jeu, cat: Catalogue, uid?: string): { nom: PlayerText; offres: { voie: VoieDeReparation; libelle: PlayerText; detail: PlayerText; refus: RaisonDuRefus | null }[] } | null {
  const chantier = chantierDuLieu(s, cat, uid);
  if (!chantier) return null;
  const { nom, confier, parLeGroupe, installations, duree, degats, tarif } = chantier.bareme;
  const base = { degats: formatDice(degats.dice), heures: 'minutes' in duree ? String(duree.minutes / 60) : formatDice(duree.dice) };
  const voies: { voie: VoieDeReparation; libelle: PlayerText }[] = [
    ...(installations.constructeur !== undefined ? [{ voie: 'constructeur' as const, libelle: confier }] : []),
    ...(installations.materiauxPourLeGroupe ? [{ voie: 'groupe' as const, libelle: parLeGroupe }] : []),
  ];
  return { nom, offres: voies.map((v) => ({ ...v, detail: v.voie === 'constructeur' ? t('chantier.detailDeLArtisan', { ...base, tarif }) : t('chantier.detail', base), refus: devisDeReparationPermanente(s, chantier, v.voie, undefined, cat).refus })) };
}

export const TEST_DE_REPARATION_PERMANENTE = 'reparation-permanente';
export const DEGATS_DE_REPARATION_PERMANENTE = 'reparation-permanente-degats';
export const DUREE_DE_REPARATION_PERMANENTE = 'reparation-permanente-duree';
const REPARATION_PERMANENTE: readonly string[] = [TEST_DE_REPARATION_PERMANENTE, DEGATS_DE_REPARATION_PERMANENTE, DUREE_DE_REPARATION_PERMANENTE];

/** MSRC 30 l.5-7 ; EDOC 047 l.42-46 */
export function reparerPourDeBon(get: Get, set: Set, voie: VoieDeReparation, uid?: string): void {
  const s = get();
  const chantier = chantierDuLieu(s, s.catalogue, uid);
  if (!chantier) {
    if (uid !== undefined) return void refuserGeste(get, set, { motif: vehiculeAPortee(s, uid) ? 'sansAtelierDAppareil' : 'possessionIntrouvable' });
    refuserGeste(get, set, refusAQuai(s) ?? { motif: s.vessel && estUnAeronef(s.vessel.vehicleId, s.catalogue) ? 'sansAtelierDAppareil' : 'sansCaleSeche' });
    return;
  }
  if ([s.pendingCascade, ...s.suspendedCascades].some((p) => p?.participants.slice(p.cursor).some((st) => REPARATION_PERMANENTE.includes(st.kind)))) {
    refuserGeste(get, set, { motif: 'reparationEnCours' });
    return;
  }
  const devis = devisDeReparationPermanente(s, chantier, voie, undefined, s.catalogue);
  if (devis.refus) { refuserGeste(get, set, devis.refus); return; }
  const { porteur: garde, escale, bareme } = chantier;
  const porteur = garanti(devis.porteur, voie, 'réparateur au chantier');
  const stake = stakeRef('voyage', bareme.enjeux[devis.missing <= 0 ? 'permanente' : voie], { values: {
    degats: formatDice(bareme.degats.dice), plafond: devis.plafond, tarif: devis.tarif,
    ...('minutes' in bareme.duree ? { minutes: bareme.duree.minutes } : { heures: formatDice(bareme.duree.dice) }),
  } }, s.catalogue);
  ouvrirUneReparation(get, set, bareme.nom, TEST_DE_REPARATION_PERMANENTE, garde, porteur, stake, {
    vesselUid: garde.uid, escale, plafondReparation: devis.plafond, tarifReparation: devis.tarif,
    ...(porteur.monde ? { constructeur: porteur.ligne.valeur } : {}),
  });
}

export function chantierDeLaReparation(s: Jeu, step: CascadeStep, cat: Catalogue): ChantierDuLieu | undefined {
  const uid = step.meta?.vesselUid;
  const chantier = typeof uid === 'string' ? chantierDuLieu(s, cat, uid) : undefined;
  if (!chantier || chantier.porteur.uid !== uid || !step.meta || chantier.escale !== step.meta.escale) return undefined;
  const { constructeur, artisanId, specialiteReparation } = step.meta;
  const { installations, voiesDuGroupe } = chantier.bareme;
  if (constructeur !== undefined) return installations.constructeur === constructeur ? chantier : undefined;
  const artisan = installations.materiauxPourLeGroupe && chantier.bareme.membres.find((hero) => hero.id === artisanId);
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

/** La réparation permanente se conclut : elle rend les Blessures perdues, puis les rafistolées, pour de bon, et se paie. MSRC 30 l.5-7 ;
 *  EDOC 047 l.42-46 ; DPG 28 l.25 */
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
  const { uid } = chantier.porteur;
  const soin = rendues > 0 ? soignerLaCoque(get, set, uid, rendues, nom) : [];
  const critiques = permanente && (repareLesCritiques || devis.rafistolees > 0)
    ? ecrireLeRegistre(get, set, uid, (cles) => (repareLesCritiques ? [] : [...cles]), devis.rafistolees - (n - rendues) || undefined) : [];
  const levee = permanente ? leverLaReparationTemporaire(get, set, source) : [];
  const travaux = 'minutes' in duree ? [passerLesTravaux(get, minutesDeLaReparation(s, step, duree.minutes, s.catalogue))] : [];
  if (step.kind === DUREE_DE_REPARATION_PERMANENTE) jouerFlowEntier(get().avancerLeTemps(minutesDeLaReparation(s, step, garanti(step.de?.result, step.id, 'dé des heures').total * 60, s.catalogue)));
  const refus = permanente ? [] : [entreeDeRefus(devis.missing > 0
    ? { motif: 'bourseInsuffisante', cout: toMoney({ gold: devis.tarif }) } : { motif: 'aucuneBlessureARestaurer' })];
  return { applique: [...refus, ...soin, ...critiques, ...levee, ...faitsDuMouvement(get(), debits, -1, source), ...travaux] };
};
