/**
 * RÉPARER UNE COQUE, navire de campagne ou véhicule possédé (`coqueTenue`), hors bataille, à bord comme à la halte
 * (`tables-de-coque.json › reparations`) : une avarie par ses heures de travail (`avariesDeLaCoque`), un Critique avec
 * le matériel de bord, de fortune un Critique ou des Blessures, qui reviennent à la fin de l'aventure
 * (`rendreLesAvaries`), ou un Critique de navire par la ligne de sa rangée (`reparationDuCritique`), à l'heure, et par un Test
 * étendu quand le temps presse (`etapeDeLOuvrage`). Chaque dé est à la porte. EER 014 l.115 ; DPG 28 l.25 ; MDG 70 l.41 ;
 * EDOC 044 l.72-105, EDOC 047 l.42-46 ; EW 17 l.24-36 ; EW 19 l.135-139 ; #7421 #7491
 */
import { membreDuBord, membresExposes, porteurDuPoste, shipboardSouls } from './registresDuBord';
import { cielSubiPar } from './meteoDuLieu';
import { dataLabel } from '../data/schemas/dataLabel';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { coeurDeLaPartie, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { formatDice } from '../engine/dice';
import { prisesDesObjets, retirerLesUnites, unitesDuTrapping } from '../engine/items/inventaire';
import { formatMoney, toMoney, type Money } from '../engine/money';
import { retirerLEtat } from '../engine/poseDesEtats';
import type { Possession } from '../engine/possession';
import { refLabel } from '../data/schemas/catalogue/libelles';
import {
  oublierLesParts,
  payFromGroup,
  porteursDeLaCotisation,
  refusDesPorteurs,
} from './bourseFlow';
import { coqueTenue, ecrireLeRegistre, garderLaCoqueTenue, garderLeVehicule, perdreLeRafistolage, soignerLaCoque, vehiculeAPortee } from './coqueTenue';
import { METIER, reparateurs, refusDuReparateur, repare } from './voyageEnMer/reparationDuGroupe';
import { artisanDe, atelierDuGroupe, minutesDeLaReparation } from './voyageEnMer/reparationPermanente';
import type { Applique } from '../engine/faits';
import { materielDeBord } from '../engine/feuDeCoque';
import { jaugeDuCatalogue } from '../engine/jauges';
import { applyOps } from '../engine/ops';
import { entreeDeCompte, entreeDeGeste, entreeDeRefus, type EntreeDuJournal, type SourceDuFait } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { nomDe } from '../engine/nom';
import { reparationsDeLaCoque } from '../engine/shipBuild';
import {
  apresLaReparation, critiquesEnVigueur, defaireLeRafistolage, entreeDuCritiqueDeNavire, estRafistole, rafistoler, reparationDuCritique, seRepareAuCombat, type EssaiDeReparation,
  heuresDeReparation,
} from '../engine/critiquesAuRegistre';
import { competencesDuRole } from '../engine/crewMorale';
import { dayIndex } from '../engine/clock';
import { peutTenter, refusPersonneNePeutTenter, testValue, type VoieDuTest } from '../engine/skills';
import { estJete } from '../engine/tests';
import { DIFFICULTE_PAR_DEFAUT, libelleDeDifficulte, type Combatant, type LigneDeDR, type OuvrageDeCoque } from '../engine/types';
import type { PlayerText } from '../i18n/playerText';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { accueilDuMonde } from './sequenceOuverte';
import { pushStep } from './cascade';
import { MAIN_RENDUE } from './effets/marche';
import type { Jeu, PosteDuBord } from './etat';
import type { Get, Set } from './flowTypes';
import { fixerLUsureDuMateriel } from './incendieDeCoque';
import { refusDuService, servicesDuLieu } from './lieuFlow';
import { designeGaranti } from './ligneDeJet';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { touchActors } from './combatOrParty';
import { refCouvre } from '../data/schemas/grammaire/ref';
import { actorIn, coqueParId, equipageApte } from './monde/combatants';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { navireVise } from './navireOps';
import { WORLD_STEP_OWNER, type CascadeStep } from './pendings/cascade';
import { type CascadeStepMeta } from './pendings/metaDEtape';
import { type Suite } from './pendings/cloture';
import { progresDeLEtape } from './progresEtendu';
import { refusAQuai } from './portFlow';
import { refuserGeste } from './refusVisible';
import { type BandeAnnulable, buildBand } from './bandes';
import {
  choiceStep,
  idDansLaSequence,
  monoStep,
  openSequence,
  sourceDeLaGraine,
} from './rollSeam';
import { dieStep, coutureStep } from './etapesSansTest';
import { groupeDUnSeul, participantsDuJet, testeurPrevu } from './jetDeGroupe';
import { noteSeaLine } from './voyageEnMer/journal';
import { fixerLesCritiquesDeLaCoque } from './voyageEnMer/coque';
import { perdreLeTempsDuTrajet } from './voyageEnMer/jour';
import { poursuivreApresLaReparation } from './voyageEnMer/journee';
import { navigationDuNavire, estUnGrandNavire, shipCrewAssignments } from './shipCrew';
import { reparationMaritime } from '../engine/seaNavigation';
import { sorteDuProfil } from './worldMap';
import { payerLesActions } from './combat/etapes';
import { saggrave } from './combat/equipage';
import { etapeDeRecuperation, type CollectifDuBord } from './combat/recover';
import { avariesDeLaCoque, etatsDesCritiques, pionsSansLigne, poserLesEtatsDesCritiques } from '../engine/shipCritical';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { entrepris } from './gardesDuTest';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['choixDeReparation', 'reparationDeCoque', 'blessuresRafistolees', 'rechercheDeCritique', 'reparationDeCritique', 'finDeLOuvrage'] as const;

type EtatAReparer = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qu'on répare : le Critique `critique` du registre avec le matériel de bord, par la ligne de sa rangée (`heures`), ou, de
 *  fortune, ce Critique ou des Blessures sans lui, par le groupe ou l'`artisan` du lieu. EER 014 l.115 ; DPG 28 l.25 ; MDG 70 l.41 ;
 *  EDOC 047 l.46 */
export type GesteDeReparation = { voie: 'critique' | 'fortune' | 'heures'; critique?: string; artisan?: true } | GesteDAvarie;

/** L'avarie que répare le groupe par l'`essai` de sa ligne, ou l'artisan de la ville. EDOC 044 l.74, EDOC 047 l.44 ; MDG 21 l.39 */
type GesteDAvarie = { voie: 'avarie'; critique?: string; etat?: string; jauge?: string; essai: number } | { voie: 'avarie'; critique?: string; etat?: string; jauge?: string; artisan: true };

/** Ce que répare le geste `g`, seul : un Critique, un État, ou la réserve. */
const sujetDe = ({ critique, etat, jauge }: Pick<GesteDAvarie, 'critique' | 'etat' | 'jauge'>) => (critique !== undefined ? { critique } : etat !== undefined ? { etat } : { jauge });

const TERMINER = 'terminer';
const cleDuGesteDeReparation = (g: GesteDeReparation): string =>
  (g.voie === 'avarie' ? `avarie/${g.critique ?? g.etat ?? g.jauge}/${'artisan' in g ? 'artisan' : g.essai}` : [g.voie, ...(g.critique === undefined ? [] : [g.critique]), ...(g.artisan ? ['artisan'] : [])].join('/'));

/** La coque tenue et ce que sa table en laisse réparer ; `undefined` sans rien. PUR. */
function coqueAReparer(s: EtatAReparer, uid?: string) {
  const coque = coqueTenue(s, uid)?.coque;
  const reparations = coque && reparationsDeLaCoque(coque, catalogueDu(s));
  return reparations && { coque, reparations };
}

/** Le navire de campagne se répare-t-il en route ? EER 014 l.115 ; DPG 28 l.25 ; MDG 70 l.41. PUR. */
export const seRepareEnRoute = (s: EtatAReparer): boolean => coqueAReparer(s) !== undefined || offresALHeure(s).length > 0;

type Reparations = NonNullable<ReturnType<typeof coqueAReparer>>['reparations'];
type TestDeReparation = Pick<NonNullable<Reparations['fortune']>, 'skill' | 'characteristic' | 'difficulty' | 'minutes'>;

const ENTRETIEN = 'entretien';

/** Qui répare un Critique à l'heure : un membre du bord compétent, ou l'équipage entier. MDG 70 l.41 ; MDG 73 l.61 */
type AuteurDeLaReparation = { membre: Combatant } | { equipage: true };

/** Le membre du bord sans fiche qui sait l'un des `tests`, ses outils sur lui. MDG 70 l.41 */
function inscritQuiRepare(s: EtatAReparer, tests: readonly Pick<TestDeReparation, 'skill' | 'characteristic'>[]): Combatant | undefined {
  const cat = catalogueDu(s);
  const vus = new Set<string | undefined>();
  for (const { poste } of membresExposes(s)) {
    const { ref } = porteurDuPoste(poste, cat);
    if (vus.has(ref)) continue;
    vus.add(ref);
    const membre = membreDuBord(s, poste, WORLD_STEP_OWNER, sourceDeLaGraine);
    if (tests.some((test) => repare(membre, test, cat))) return membre;
  }
  return undefined;
}

/** Qui répare le Critique `cle` de `coque` à l'heure, ou pourquoi nul ne le fait ici. MDG 70 l.41-112 ; MDG 73 l.61. PUR. */
function auteurDeLaReparation(s: EtatAReparer, coque: Combatant, cle: string): AuteurDeLaReparation | RaisonDuRefus {
  const cat = catalogueDu(s);
  const { lieu, reperage, essais } = garanti(reparationDuCritique(cle, cat), cle, 'réparation du Critique');
  if (lieu === 'caleSeche') return { motif: 'reparationEnCaleSeche' };
  const enCours = coque.reparationsEnCours?.[cle];
  if (reperage && !enCours?.repere && enCours?.essaiLe === dayIndex(s.gameTime)) return { motif: 'avarieNonReperee' };
  const deMembre = essais.flatMap(({ test }) => (test.crewTestType ? [] : [test]));
  const membre = deMembre.map((test) => reparateurs(s.party, test, cat)[0]).find((h) => h !== undefined) ?? inscritQuiRepare(s, deMembre);
  if (membre) return { membre };
  if (deMembre.length < essais.length || estUnGrandNavire(coque, cat)) return shipboardSouls(s).total ? { equipage: true } : { motif: 'entretienSansEquipage' };
  return garanti(refusDuReparateur(s.party, deMembre[0], cat), cle, 'refus du réparateur');
}

type OffreDeReparation = Exclude<GesteDeReparation, GesteDAvarie> & { test?: TestDeReparation; heures?: number; refus?: RaisonDuRefus; restants?: number; valeur?: number; prix?: Money };
/** Une avarie à réparer, son Test, sa pièce de rechange, et qui le tente : ces `membres` du groupe, ou l'artisan, à son prix. */
type OffreDAvarie = GesteDAvarie & { test: TestDeReparation; refus?: RaisonDuRefus; materiel?: string } & ({ membres: Combatant[]; prix?: never } | { membres?: never; valeur: number; prix: Money });

/** Les Critiques de navire que la ligne de leur rangée répare à l'heure, chacun à son refus. MDG 70 l.41. PUR. */
function offresALHeure(s: EtatAReparer): { voie: 'heures'; critique: string; heures: number; refus?: RaisonDuRefus }[] {
  const coque = navireVise(s)?.coque;
  const cat = catalogueDu(s);
  return [...new Set(coque?.critEntriesSuffered)].flatMap((cle) => {
    if (!coque || !reparationDuCritique(cle, cat)?.essais.some((e) => e.dr)) return [];
    const auteur = auteurDeLaReparation(s, coque, cle);
    return [{ voie: 'heures' as const, critique: cle, heures: heuresDeReparation(cle, cat), ...('motif' in auteur ? { refus: auteur } : {}) }];
  });
}

/** Les objets du groupe et du véhicule `vehicule` où se prend une pièce de rechange. */
const porteursDePieces = (s: Pick<Jeu, 'party'>, vehicule: Possession | undefined): Pick<Combatant, 'id' | 'items'>[] =>
  [...(vehicule ? [{ id: vehicule.uid, items: vehicule.items }] : []), ...s.party];

/** Les avaries de la coque tenue, chacune par chaque Test de sa ligne, et par l'artisan d'une ville, chaque geste à son refus. Hors
 *  d'une ville, le groupe a ses outils ; une pièce de rechange en dispense. EDOC 044 l.74, EDOC 047 l.42-46 ; EW 17 l.24-36 ; EW 19 l.135-139. PUR. */
function offresDAvaries(s: EtatAReparer, uid: string | undefined): OffreDAvarie[] {
  const cat = catalogueDu(s);
  const tenue = coqueTenue(s, uid);
  if (!tenue) return [];
  const { artisan, tarif, skill } = reparationsDeLaCoque(tenue.coque, cat)?.chantier ?? {};
  const enVille = atelierDuGroupe(s, skill, cat);
  return avariesDeLaCoque(tenue.coque, cat).flatMap(({ ligne: { essais, lieu }, minutes, nombre: _nombre, ...sujet }): OffreDAvarie[] => {
    const quoi = { voie: 'avarie' as const, ...sujet };
    const duGroupe = essais.map(({ test, materiel }, essai): OffreDAvarie => {
      const membres = enVille || materiel ? equipageApte(s.party).filter((h) => peutTenter(h, test, cat)) : reparateurs(s.party, test, cat);
      const refus: RaisonDuRefus | undefined = materiel && !unitesDuTrapping(porteursDePieces(s, tenue.vehicule), materiel.id) ? { motif: 'sansMaterielDeBord', objet: materiel }
        : lieu === 'atelier' && !enVille && !materiel ? { motif: 'sansAtelierDAppareil' }
        : membres.length ? undefined
        : enVille || materiel ? refusPersonneNePeutTenter(designeGaranti(test, 'offresDAvaries')) : refusDuReparateur(s.party, test, cat);
      return { ...quoi, essai, test: { ...test, minutes }, membres, ...(materiel ? { materiel: materiel.id } : {}), ...(refus ? { refus } : {}) };
    });
    const sien = essais.find(({ materiel }) => !materiel);
    if (!enVille || !sien || artisan === undefined || tarif === undefined) return duGroupe;
    return [...duGroupe, { ...quoi, artisan: true, test: { ...sien.test, minutes }, valeur: artisan, ...prixDuTravail(s, tarif, minutes) }];
  });
}

/** Le prix de `minutes` de travail à `tarif` couronnes l'heure, et pourquoi le groupe ne le paie pas. EDOC 047 l.42-46 */
function prixDuTravail(s: EtatAReparer, tarif: number, minutes: number): { prix: Money; refus?: RaisonDuRefus } {
  const prix = toMoney({ gold: Math.ceil(tarif * minutes / 60) });
  const refus = refusDesPorteurs(porteursDeLaCotisation(s), prix);
  return { prix, ...(refus ? { refus } : {}) };
}

/** Qui rafistole par `test` là où est le groupe : l'artisan d'un établissement ouvert du lieu, ou de l'auberge d'une route qui en a.
 *  EDOC 047 l.46. PUR. */
function rafistoleurDuGroupe(s: EtatAReparer, test: TestDeReparation, cat: Catalogue): EntreeDuDataset<'lieuxServices'>['rafistoleur'] {
  const enRoute = s.travelPlan && s.worldMap?.routes.find((r) => r.id === s.travelPlan?.routeId)?.inns;
  const sortes: string[] = enRoute ? [sorteDuProfil('auberge', cat).id] : servicesDuLieu(s).filter((svc) => refusDuService(s, svc) === null).map((svc) => svc.kind);
  return sortes.map((id) => entreeDe('lieuxServices', id, cat)?.rafistoleur).find((r) => r?.skill && test.skill && refCouvre(r.skill, test.skill));
}

/** Ce que le groupe peut entreprendre sur la coque abîmée, chaque geste à son refus. EER 014 l.115 ; DPG 28 l.25 ; MDG 70 l.41. PUR. */
function offresDeReparation(s: EtatAReparer, uid?: string): (OffreDeReparation | OffreDAvarie)[] {
  const cat = catalogueDu(s);
  const visee = coqueAReparer(s, uid);
  if (!visee) return offresALHeure(s);
  const { coque, reparations: { critique, fortune } } = visee;
  const cles = [...new Set(coque.critEntriesSuffered)];
  const lot = critique && materielDeBord(coque, cat).find((m) => m.objet === critique.materiel.id);
  const refusDeFortune = fortune && refusDuReparateur(s.party, fortune, cat);
  const rafistoleur = fortune && coqueTenue(s, uid)?.vehicule && rafistoleurDuGroupe(s, fortune, cat);
  const deFortune = (critique?: string): OffreDeReparation[] => (!fortune ? [] : [
    { voie: 'fortune', ...(critique === undefined ? {} : { critique }), test: fortune, refus: refusDeFortune },
    ...(rafistoleur ? [{ voie: 'fortune' as const, ...(critique === undefined ? {} : { critique }), artisan: true as const, test: fortune, valeur: rafistoleur.artisan, ...prixDuTravail(s, rafistoleur.tarif, fortune.minutes) }] : []),
  ]);
  return [
    ...offresDAvaries(s, uid),
    ...(critique && lot ? cles.map((cle): OffreDeReparation => ({
      voie: 'critique', critique: cle, test: critique, restants: lot.restants,
      refus: lot.restants ? refusDuReparateur(s.party, critique, cat) : { motif: 'sansMaterielDeBord', objet: critique.materiel },
    })) : []),
    ...critiquesEnVigueur(cles).flatMap(deFortune),
    ...(coque.wounds.current < coque.wounds.max ? deFortune() : []),
  ];
}

/** Le refus de réparer la coque tenue : rien d'abîmé, ou le motif de chaque geste ; `null` : le groupe s'y met.
 *  EER 014 l.115 ; DPG 28 l.25. PUR. */
export function refusDeReparerEnRoute(s: EtatAReparer, uid?: string): RaisonDuRefus | null {
  const offres = offresDeReparation(s, uid);
  if (!offres.length) return { motif: 'hullIntact' };
  return offres.every((o) => o.refus) ? offres[offres.length - 1].refus ?? null : null;
}

/** Le nom d'un Critique du registre, sa marque dite. MDG 70 l.43-112 */
export const nomDuCritique = (cle: string, cat: Catalogue) => {
  const nom = dataLabel(entreeDuCritiqueDeNavire(cle, cat).entree.label);
  return estRafistole(cle) ? t('shipCrit.rafistole', { critique: nom }) : nom;
};

/** Chaque geste de réparation de la coque tenue : son nom, son Test, son temps, ce qu'il use ou coûte, et son refus. EER 014 l.115 ;
 *  DPG 28 l.25 ; EDOC 047 l.42-46. PUR. */
export function reparationsEnVue(s: EtatAReparer, uid?: string): { cle: string; libelle: PlayerText; detail: PlayerText; refus: RaisonDuRefus | null; prix?: Money }[] {
  const cat = catalogueDu(s);
  const fortune = coqueAReparer(s, uid)?.reparations.fortune;
  const degats = fortune ? formatDice(fortune.blessures.dice) : '';
  const testDit = (test: TestDeReparation) => t('extinction.test', { test: testSkillLabel(test, cat) ?? '', difficulte: libelleDeDifficulte(test.difficulty ?? DIFFICULTE_PAR_DEFAUT, coeurDeLaPartie(cat)) });
  const deLAvarie = (o: OffreDAvarie) => {
    const base = { test: testDit(o.test), heures: o.test.minutes / 60 };
    return o.prix ? t('reparation.detailArtisan', { ...base, prix: formatMoney(o.prix) })
      : o.materiel ? t('reparation.detailRechange', { ...base, objet: refLabel('trappings', { id: o.materiel }, undefined, cat) }) : t('reparation.detailAvarie', base);
  };
  const dit = (o: OffreDeReparation) => {
    const { test, voie, critique, restants, heures = 0, prix } = o;
    if (!test) return t('reparation.detailHeures', { heures });
    if (prix) return t(critique === undefined ? 'reparation.detailBlessuresConfiees' : 'reparation.detailFortuneConfiee', { test: testDit(test), minutes: test.minutes, prix: formatMoney(prix), degats });
    const base = { minutes: test.minutes, test: testDit(test) };
    return voie === 'critique' ? t('reparation.detailCritique', { ...base, n: restants ?? 0 })
      : critique === undefined ? t('reparation.detailBlessures', { ...base, degats }) : t('reparation.detailFortune', base);
  };
  const nomme = (o: OffreDeReparation | OffreDAvarie) => (o.voie === 'avarie' ? t(o.prix ? 'reparation.avarieConfiee' : 'reparation.avarie', { avarie: nomDeLAvarie(o, cat) })
    : o.critique === undefined ? t(o.artisan ? 'reparation.blessuresConfiees' : 'reparation.blessures') : t(o.artisan ? 'reparation.fortuneConfiee' : `reparation.${o.voie}`, { critique: nomDuCritique(o.critique, cat) }));
  return offresDeReparation(s, uid).map((o) => ({ cle: cleDuGesteDeReparation(o), libelle: nomme(o), detail: estDAvarie(o) ? deLAvarie(o) : dit(o), refus: o.refus ?? null, ...(o.prix ? { prix: o.prix } : {}) }));
}

const estDAvarie = (o: OffreDeReparation | OffreDAvarie): o is OffreDAvarie => o.voie === 'avarie';

/** Le nom d'une avarie : son Critique, son État, ou sa réserve. */
const nomDeLAvarie = ({ critique, etat, jauge }: Pick<GesteDAvarie, 'critique' | 'etat' | 'jauge'>, cat: Catalogue): PlayerText =>
  (critique !== undefined ? nomDuCritique(critique, cat) : etat !== undefined ? refLabel('etats', { id: etat }, undefined, cat) : t('reparation.casse', { reserve: dataLabel(jaugeDuCatalogue(garanti(jauge, 'avarie', 'réserve à réparer'), cat).label) }));

/** LE CHOIX DE RÉPARER, tenu par le réparateur d'office, ou par le siège du monde quand le groupe n'a personne en état : chaque geste dit son Test, son temps et ce qu'il use ; `undefined`
 *  quand aucun ne se tente. EER 014 l.115 ; DPG 28 l.25 */
export function etapeDuChoixDeReparation(get: Get, { terminer = t('reparation.terminer'), defaut, meta, uid }: { terminer?: PlayerText; defaut?: true; meta?: CascadeStepMeta; uid?: string } = {}): BuiltCascadeStep | undefined {
  const s = get();
  const { catalogue } = s;
  const ouverte = offresDeReparation(s, uid).find((o) => !o.refus);
  if (!ouverte) return undefined;
  const membres = estDAvarie(ouverte) ? ouverte.membres : !ouverte.artisan && ouverte.test && reparateurs(s.party, ouverte.test, catalogue);
  const auteur = membres && ouverte.test ? testeurPrevu({ membres }, ouverte.test, catalogue) : equipageApte(s.party)[0];
  return choiceStep({
    id: idDansLaSequence(get, 'choix-de-reparation'), kind: 'choixDeReparation', icon: 'voyage/reparer',
    label: t(uid !== undefined ? 'step.reparationDuVehicule' : coqueAReparer(s) ? 'step.reparation' : 'step.reparationDuNavire'),
    actorId: auteur?.id ?? WORLD_STEP_OWNER, meta: uid === undefined ? meta : { ...meta, vesselUid: uid },
    options: [
      ...reparationsEnVue(s, uid).map(({ cle, libelle, detail, refus, prix }) => ({
        key: cle, label: libelle, detail, ...(refus ? { refus } : {}), ...(prix ? { commune: { depense: 'navire' as const, montant: prix } } : {}),
      })),
      { key: TERMINER, label: terminer },
    ],
    defaultChoice: defaut ? cleDuGesteDeReparation(ouverte) : TERMINER,
  });
}

/** Le véhicule possédé que répare l'`etape` ; `undefined` : le navire de campagne. */
const vehiculeDeLEtape = ({ meta }: Pick<CascadeStep, 'meta'>): string | undefined => meta?.vesselUid;

/** Le groupe répare son appareil là où il est posé, ou son véhicule `uid`. EER 014 l.115 ; DPG 28 l.25 ; EDOC 047 l.42-46 */
export function reparerEnRoute(get: Get, set: Set, uid?: string): void {
  const refus = (uid === undefined ? refusAQuai(get()) : vehiculeAPortee(get(), uid) ? null : { motif: 'possessionIntrouvable' as const }) ?? refusDeReparerEnRoute(get(), uid);
  if (refus) return void refuserGeste(get, set, refus);
  const choix = etapeDuChoixDeReparation(get, { uid });
  if (choix) openSequence(get, set, { title: garanti(choix.label, choix.id, 'titre du choix'), icon: 'voyage/reparer', purpose: 'test', steps: [choix] });
}

/** Met à la porte le Test de l'avarie `o` : le groupe, ou l'artisan. EDOC 044 l.74, EDOC 047 l.44 ; EW 17 l.24-36 */
function eprouverLAvarie(get: Get, set: Set, { test: { minutes, skill, characteristic, difficulty = DIFFICULTE_PAR_DEFAUT }, membres, refus: _refus, ...o }: OffreDAvarie, uid: string | undefined): void {
  const { catalogue } = get();
  const values = { avarie: nomDeLAvarie(o, catalogue), heures: minutes / 60 };
  const commun = {
    id: idDansLaSequence(get, 'reparation-de-coque'), kind: 'reparationDeCoque' as const, icon: 'voyage/reparer' as const, difficulty, label: t('step.reparationDuVehicule'), contexte: 'reparation' as const,
    meta: { ...(uid === undefined ? {} : { vesselUid: uid }), reparation: { voie: 'avarie' as const, ...sujetDe(o), ...('artisan' in o ? { artisan: o.artisan } : { essai: o.essai }) } },
  };
  const etape = 'valeur' in o ? monoStep({ ...commun, monde: t('chantier.artisan'), ligne: { test: { skill, characteristic }, valeur: o.valeur }, stake: stakeRef('voyage', 'vehicule-avarie-par-l-artisan', { values: { ...values, prix: formatMoney(garanti(o.prix, 'artisan', 'prix de l’avarie')) } }, catalogue) }, catalogue)
    : monoStep({ ...commun, groupe: { membres: garanti(membres, 'avarie', 'réparateurs') }, test: { skill, characteristic }, stake: stakeRef('voyage', 'vehicule-avarie', { values }, catalogue) }, catalogue);
  if (etape) pushStep(set, etape, accueilDuMonde);
}

/** Le groupe paie `prix` à l'artisan ; `fait` : ses bourses l'ont couvert. EDOC 047 l.42-46 */
function payerLArtisan(get: Get, set: Set, prix: Money): { fait: boolean; faits: Applique } {
  const paye = payFromGroup(get, set, prix, { motif: 'navire', source: { libelle: t('step.reparationDuVehicule') } });
  return paye ? { fait: true, faits: paye.faits }
    : { fait: false, faits: [entreeDeRefus({ motif: 'bourseInsuffisante', cout: prix })] };
}

/** L'artisan comme acteur d'un geste au journal. */
const ARTISAN = () => ({ id: WORLD_STEP_OWNER, nom: t('chantier.artisan') });

/** L'avarie du geste `geste`, telle que le véhicule `uid` l'offre à réparer. */
const avarieDuGeste = (get: Get, geste: GesteDAvarie, uid: string | undefined): OffreDAvarie =>
  garanti(offresDAvaries(get(), uid).find((o) => cleDuGesteDeReparation(o) === cleDuGesteDeReparation(geste)), cleDuGesteDeReparation(geste), 'avarie en réparation');

/** Ce que la fin d'un ouvrage lit de l'étape qui l'a ouvert, sans la suite qu'elle porte et rend elle-même. */
function aFinir({ id, actorId, result, meta: { apresSuite: _rendue, ...meta } = {} }: CascadeStep): OuvrageAFinir['etape'] {
  return { id, meta, ...(actorId === undefined ? {} : { actorId }), ...(result ? { result } : {}) };
}

/** L'avarie que répare l'`etape`, son temps passé : réussie, l'artisan se paie ou la pièce de rechange s'use, puis le Critique sort du
 *  registre, l'État rend un pion ou la réserve reprend un point. EDOC 044 l.72-105, EDOC 047 l.27-46 ; EW 17 l.24-36 ; EW 19 l.139 ; MDG 21 l.39 */
function reparerLAvarie(get: Get, set: Set, step: OuvrageAFinir['etape'], geste: GesteDAvarie, uid: string | undefined): Applique {
  const cle = cleDuGesteDeReparation(geste);
  const offre = avarieDuGeste(get, geste, uid);
  const applique: Applique = [];
  const tenue = coqueTenue(get(), uid);
  if (!step.result?.success || !tenue) return applique;
  const { catalogue } = get();
  const source = { libelle: t('step.reparationDuVehicule') };
  if (offre.prix) {
    const paye = payerLArtisan(get, set, offre.prix);
    applique.push(...paye.faits);
    if (!paye.fait) return applique;
  }
  if (offre.materiel) applique.push(...userLaPieceDeRechange(get, set, offre.materiel, uid, source));
  const { critique, etat, jauge } = geste;
  if (critique !== undefined) {
    const acteur = 'artisan' in geste ? undefined : actorIn(get(), step.actorId ?? '');
    const leves = ecrireLeRegistre(get, set, uid, (cles) => sansLePremier(cles, critique), tenue.porteur.blessuresRafistolees);
    return [...applique, entreeDeGeste(acteur ? { id: acteur.id, nom: nomDe(acteur) } : ARTISAN(), { verbe: 'remettreEnEtat', critique: nomDuCritique(critique, catalogue) }), ...leves];
  }
  const coque = garanti(coqueTenue(get(), uid), cle, 'coque réparée').coque;
  if (jauge !== undefined) applique.push(...applyOps(coque, [{ op: 'jauge', jauge: { id: jaugeDuCatalogue(jauge, catalogue).id }, delta: 1 }], { idNeuf: get().forgerUnId, label: source.libelle, auteurId: null }));
  else applique.push(...retirerLEtat(coque, garanti(etat, cle, 'État réparé'), 1, catalogue, source), ...poserLesEtatsDesCritiques(coque, critiquesEnVigueur(coque.critEntriesSuffered), catalogue));
  garderLaCoqueTenue(get, set, { coque, vehicule: tenue.vehicule });
  return applique;
}

/** Les clés `cles` sans la première `cle`. */
const sansLePremier = (cles: readonly string[], cle: string): string[] => { const rang = cles.indexOf(cle); return cles.filter((_, i) => i !== rang); };

/** Une pièce de rechange `objet` est posée : elle sort du chargement du véhicule `uid`, sinon d'un sac du groupe. EDOC 044 l.74 */
function userLaPieceDeRechange(get: Get, set: Set, objet: string, uid: string | undefined, source: SourceDuFait): Applique {
  const { catalogue, party, possessions } = get();
  const tenue = garanti(coqueTenue(get(), uid), objet, 'coque réparée');
  const applique: Applique = [];
  const [[id, prises]] = Object.entries(prisesDesObjets(porteursDePieces(get(), tenue.vehicule), (i) => i.trappingId === objet, 1));
  if (tenue.vehicule && id === tenue.vehicule.uid) {
    const coffre: Combatant = { ...tenue.coque, items: structuredClone(tenue.vehicule.items) };
    retirerLesUnites(coffre, prises, applique, source, catalogue);
    set({ possessions: possessions.map((p) => (p.uid === id ? { ...p, items: coffre.items ?? [] } : p)) });
    return applique;
  }
  const porteurs = party.map((h) => (h.id === id ? structuredClone(h) : h));
  retirerLesUnites(garanti(porteurs.find((h) => h.id === id), id, 'porteur de la pièce de rechange'), prises, applique, source, catalogue);
  set({ party: porteurs });
  return applique;
}

/** Met à la porte le Test du geste `o`, parmi qui a les outils. EER 014 l.115 ; DPG 28 l.25 */
function eprouver(get: Get, set: Set, o: OffreDeReparation & { test: TestDeReparation }, uid: string | undefined): void {
  const { catalogue } = get();
  const { voie, critique, artisan, valeur, prix, test: { minutes, difficulty = DIFFICULTE_PAR_DEFAUT, skill, characteristic } } = o;
  const { fortune } = garanti(coqueAReparer(get(), uid), 'navire', 'coque à réparer').reparations;
  const degats = () => formatDice(garanti(fortune, 'fortune', 'réparation de fortune').blessures.dice);
  const commun = {
    id: idDansLaSequence(get, 'reparation-de-coque'), kind: 'reparationDeCoque' as const, icon: 'voyage/reparer' as const, difficulty,
    label: voie === 'critique' ? t('step.reparation') : t('step.reparationDeFortune'),
    meta: { ...(uid === undefined ? {} : { vesselUid: uid }), reparation: { voie, ...(critique === undefined ? {} : { critique }), ...(artisan ? { artisan } : {}) } },
  };
  const etape = valeur !== undefined && prix ? monoStep({
    ...commun, monde: t('chantier.artisan'), ligne: { test: { skill, characteristic }, valeur }, contexte: 'reparation',
    stake: critique === undefined ? stakeRef('voyage', 'reparation-de-fortune-par-l-artisan', { values: { minutes, prix: formatMoney(prix), degats: degats() } }, catalogue)
      : stakeRef('voyage', 'critique-rafistole-par-l-artisan', { values: { minutes, prix: formatMoney(prix) } }, catalogue),
  }, catalogue) : monoStep({
    ...commun, groupe: { membres: reparateurs(get().party, o.test, catalogue) }, test: { skill, characteristic },
    stake: voie === 'critique' ? stakeRef('voyage', 'reparation-de-coque', { values: { minutes } }, catalogue)
      : critique === undefined ? stakeRef('voyage', 'reparation-de-fortune', { values: { minutes, degats: degats() } }, catalogue)
      : stakeRef('voyage', 'critique-rafistole', { values: { minutes } }, catalogue),
  }, catalogue);
  if (etape) pushStep(set, etape, accueilDuMonde);
}

/** Le choix de réparer du jour en mer, avant sa Progression : un Critique de navire que quelqu'un peut réparer ; l'avarie qui arrête le
 *  navire se répare d'office. `undefined` : rien ne se tente. MDG 70 l.41 */
export function etapeDeReparationDuJour(get: Get, arrete: boolean): BuiltCascadeStep | undefined {
  return offresALHeure(get()).some((o) => !o.refus)
    ? etapeDuChoixDeReparation(get, { terminer: t(arrete ? 'sv.resterSurPlace' : 'sv.reprendreLaRoute'), ...(arrete ? { defaut: true } : {}), meta: { duJour: true } }) : undefined;
}

/** Ce qui empêche de réparer ici chaque Critique de navire, un refus par motif. MDG 70 l.41 */
export function refusDesReparations(s: EtatAReparer): RaisonDuRefus[] {
  const refus = offresALHeure(s).flatMap((o) => o.refus ?? []);
  return refus.filter((r, i) => refus.findIndex((x) => x.motif === r.motif) === i);
}

/** La coque que répare l'`etape` : celle du combat ou du trajet, sinon celle du navire de campagne, à quai. */
const coqueDeLOuvrage = (get: Get, etape: CascadeStep): Combatant => garanti((etape.meta?.hullId === undefined ? undefined : coqueParId(get(), etape.meta.hullId)) ?? navireVise(get())?.coque, etape.id, 'coque à réparer');

/** Rouvre le choix de réparer si un geste se tente encore, ou rend le jour en mer à sa Progression. */
function reprendre(get: Get, set: Set, duJour: unknown, uid?: string): { insert?: BuiltCascadeStep[] } {
  if (duJour) return { insert: poursuivreApresLaReparation(get, set) };
  const choix = etapeDuChoixDeReparation(get, { uid });
  if (choix) pushStep(set, choix, accueilDuMonde);
  return {};
}

/** Ce que l'ouvrage du Critique `cle` de `coque` garde d'un jet au suivant. LDB 12 l.170-174 */
function noterLOuvrage(get: Get, set: Set, coque: Combatant, cle: string, ouvrage: OuvrageDeCoque): void {
  coque.reparationsEnCours = { ...coque.reparationsEnCours, [cle]: { ...coque.reparationsEnCours?.[cle], ...ouvrage } };
  set(touchActors(get()));
  const { vessel } = get();
  if (vessel && estLeNavireDeCampagne(coque, vessel)) fixerLUsureDuMateriel(get, set, { reparationsEnCours: coque.reparationsEnCours });
}

/** Le Test par lequel `membre` avance l'ouvrage de l'un des `essais` : celui qu'il sait, ses outils sur lui, sinon son rôle au Test
 *  d'équipage d'Entretien, à perte quand il remplace un Métier ; `undefined` : il n'y peut rien. MDG 73 l.61-65 */
function ligneDuReparateur(get: Parameters<typeof navigationDuNavire>[0], coque: Combatant, membre: Combatant, essais: readonly EssaiDeReparation[]): { essai: EssaiDeReparation; expert?: true; voies: VoieDuTest[]; surLeDR?: LigneDeDR[] } | undefined {
  const { catalogue } = get();
  const siens = essais.filter(({ test }) => !test.crewTestType && repare(membre, test, catalogue));
  if (siens.length) return { essai: siens[0], expert: true, voies: siens.filter(({ dr }) => dr === siens[0].dr).map(({ test }) => ({ test: designeGaranti(test, coque.id), difficulty: test.difficulty })) };
  const essai = essais.find(({ test }) => test.crewTestType) ?? essais[0];
  const type = essai.test.crewTestType?.id ?? ENTRETIEN;
  const navigation = navigationDuNavire(get, coque);
  const poste = shipCrewAssignments({ ...coque, crewIds: [membre.id] }, [membre], type, navigation, catalogue)[0];
  const role = entreeDe('crewRoles', poste?.roleId, catalogue);
  const voies = role ? competencesDuRole(role, navigation, catalogue).map((skill): VoieDuTest => ({ test: { skill: structuredClone(skill) } })).filter(({ test }) => peutTenter(membre, test, catalogue)) : [];
  return voies.length ? { essai, voies, surLeDR: ligneDeSubstitution(essai, catalogue) } : undefined;
}

/** La perte de l'équipage qui remplace un Métier. MDG 73 l.65 */
const ligneDeSubstitution = ({ test }: EssaiDeReparation, cat: Catalogue): LigneDeDR[] =>
  (test.skill && refCouvre(METIER, test.skill) ? [{ label: t('sv.entretienSansMetier'), famille: 'jet', dr: reparationMaritime(cat).entretienCrewTestDR, ref: { category: 'regles', id: 'test-equipage-entretien' } }] : []);

/** L'étape qui avance, dans un temps limité, l'ouvrage du Critique `cle` de `coque` : son repérage s'il reste à faire, sinon un jet de
 *  son Test étendu, par les `membres` qui y travaillent ; `undefined` quand nul n'y peut rien. MDG 70 l.41 ; MDG 73 l.61-65 */
export function etapeDeLOuvrage(
  get: Get, coque: Combatant, cle: string, membres: readonly Combatant[], carte: { annulable?: BandeAnnulable; meta?: CascadeStepMeta } = {},
): BuiltCascadeStep | undefined {
  const { catalogue } = get();
  const { lieu, reperage, essais } = garanti(reparationDuCritique(cle, catalogue), cle, 'réparation du Critique');
  if (lieu === 'caleSeche') return undefined;
  if (reperage && !coque.reparationsEnCours?.[cle]?.repere) return etapeDuReperage(get, coque, cle, membres, carte);
  const equipe = membres.flatMap((actor) => { const sienne = ligneDuReparateur(get, coque, actor, essais); return sienne ? [{ actor, ...sienne }] : []; });
  const expert = equipe.find((l) => l.expert);
  const lignes = expert ? [expert] : equipe;
  if (!lignes.length) return undefined;
  const { essai } = lignes[0];
  const commun = {
    id: idDansLaSequence(get, 'reparation-de-critique', carte.meta?.auRound ? 'upkeep' : undefined), kind: 'reparationDeCritique' as const, icon: 'voyage/reparer' as const, label: t('reparation.heures', { critique: nomDuCritique(cle, catalogue) }),
    difficulty: garanti(essai.test.difficulty, cle, 'Difficulté de la réparation'), ...(essai.dr ? { extendedDrTarget: essai.dr, extendedDrDone: coque.reparationsEnCours?.[cle]?.dr ?? 0 } : {}), ...carte,
    stake: essai.dr ? stakeRef('voyage', 'ouvrage-de-critique', { values: { dr: essai.dr } }, catalogue) : stakeRef('voyage', 'ouvrage-simple-de-critique', undefined, catalogue),
    meta: { ...carte.meta, hullId: coque.id, reparation: { voie: 'heures' as const, critique: cle } },
  };
  const enLigne = (surLeDR: readonly LigneDeDR[] = []) => ({ surLeDR: () => surLeDR });
  if (lignes.length === 1) return monoStep({ ...commun, groupe: groupeDUnSeul(lignes[0].actor), test: lignes[0].voies, ligne: enLigne(lignes[0].surLeDR) }, catalogue);
  const bande = buildBand(get, { ...commun, porteurs: lignes.map(({ actor, voies, surLeDR }) => ({ actor, voies, ligne: enLigne(surLeDR) })) });
  return bande && { ...bande, aggregate: 'summed-dr' };
}

/** `membre` peut-il avancer d'un jet l'ouvrage du Critique `cle` de `coque` ? MDG 70 l.41. PUR. */
export function peutAvancerLOuvrage(get: Parameters<typeof navigationDuNavire>[0], coque: Combatant, cle: string, membre: Combatant): boolean {
  const ligne = reparationDuCritique(cle, get().catalogue);
  if (!ligne || !seRepareAuCombat(ligne)) return false;
  if (ligne.reperage && !coque.reparationsEnCours?.[cle]?.repere) return peutTenter(membre, designeGaranti(ligne.reperage, cle), get().catalogue);
  return ligneDuReparateur(get, coque, membre, ligne.essais) !== undefined;
}

/** Les membres sans fiche du navire de campagne `coque`, et la valeur du plus nombreux de leurs métiers. MDG 72 l.34 */
function collectifDuBord(s: EtatAReparer, coque: Combatant): CollectifDuBord | undefined {
  if (!estLeNavireDeCampagne(coque, s.vessel)) return undefined;
  const cat = catalogueDu(s);
  const postes = membresExposes(s).map((m) => m.poste);
  const parFiche = new Map<string | undefined, PosteDuBord[]>();
  for (const poste of postes) { const { ref } = porteurDuPoste(poste, cat); parFiche.set(ref, [...(parFiche.get(ref) ?? []), poste]); }
  const [nombreux] = [...parFiche.values()].sort((a, b) => b.length - a.length);
  return nombreux && { hommes: postes.length, valeurDe: (test) => testValue(membreDuBord(s, nombreux[0], WORLD_STEP_OWNER, sourceDeLaGraine), test, undefined, cat) };
}

/** Ce que l'équipage du navire `coque` fait d'un Round hors bataille : l'ouvrage du Critique dont un État s'aggrave, pendant que ceux qui n'y
 *  sont pas luttent contre les États qui s'aggravent, chacun au bout des Rounds qu'il demande (`tache`) ; `undefined` : nul n'y peut
 *  rien. MDG 68 l.24, MDG 70 l.19-41. PUR. */
export function secoursDuRound(get: Get, coque: Combatant, exclus: readonly string[] = []): { etapes: BuiltCascadeStep[]; tache?: Combatant['tache']; attente: number } | undefined {
  const s = get();
  const { catalogue } = s;
  let libres = equipageApte(s.party).filter((h) => !exclus.includes(h.id));
  const meta: CascadeStepMeta = { auRound: true, differeLaSuite: true };
  const etapes: BuiltCascadeStep[] = [];
  let attente = Infinity;
  const occuper = (etape: BuiltCascadeStep) => {
    const pris = new Set([etape.actorId, ...(etape.participants ?? []).map((p) => p.id), ...participantsDuJet(etape)]);
    libres = libres.filter((h) => !pris.has(h.id));
    attente = 1;
    etapes.push(etape);
  };
  for (const cle of new Set(coque.critEntriesSuffered)) {
    if (etapes.length || !reparationDuCritique(cle, catalogue) || ![...etatsDesCritiques([cle], catalogue).keys()].some((etat) => saggrave(etat, catalogue))) continue;
    const ouvrage = etapeDeLOuvrage(get, coque, cle, libres, { meta });
    if (ouvrage) occuper(ouvrage);
  }
  const aCombattre = coque.conditions.flatMap(({ id }) => {
    const recover = saggrave(id, catalogue) && pionsSansLigne(coque, id, catalogue) > 0 ? entreeDe('etats', id, catalogue)?.recover : undefined;
    return recover ? [{ id, rounds: recover.rounds ?? 1 }] : [];
  }).sort((a, b) => a.rounds - b.rounds);
  let { tache } = coque;
  for (const { id, rounds } of aCombattre) {
    const etape = etapeDeRecuperation(get, coque, id, { id: idDansLaSequence(get, `secours-${id}`, 'upkeep'), kind: 'liberation', label: t('fenetre.recuperation'), icon: 'voyage/reparer', meta }, {
      equipage: { membres: libres, ciel: (h) => cielSubiPar(get(), h.id), collectif: collectifDuBord(s, coque) },
    });
    if (!etape) continue;
    const faits = (tache?.etat === id ? tache.rounds : 0) + 1;
    if (faits >= rounds) { occuper(etape); if (tache?.etat === id) tache = undefined; break; }
    tache = { etat: id, rounds: faits };
    attente = Math.min(attente, rounds - faits + 1);
    break;
  }
  return attente === Infinity ? undefined : { etapes, tache, attente };
}

/** Joue le Round de l'équipage du navire `coque` (`secoursDuRound`). MDG 68 l.24, MDG 70 l.19-41 */
export function secourirAuRound(get: Get, set: Set, coque: Combatant, exclus: readonly string[]): void {
  const secours = secoursDuRound(get, coque, exclus);
  if (!secours) return;
  coque.tache = secours.tache;
  if (secours.etapes.length) openSequence(get, set, { title: t('fenetre.recuperation'), icon: 'voyage/reparer', purpose: 'upkeep', steps: secours.etapes });
}

/** Le repérage de l'avarie, avant sa réparation. MDG 70 l.57, l.74 */
function etapeDuReperage(get: Get, coque: Combatant, cle: string, membres: readonly Combatant[], carte: { annulable?: BandeAnnulable; meta?: CascadeStepMeta } = {}): BuiltCascadeStep | undefined {
  const { catalogue } = get();
  const { skill, characteristic, difficulty } = garanti(reparationDuCritique(cle, catalogue)?.reperage, cle, 'repérage de l’avarie');
  return monoStep({
    id: idDansLaSequence(get, 'reperage-de-critique', carte.meta?.auRound ? 'upkeep' : undefined), kind: 'rechercheDeCritique', icon: 'voyage/reparer', difficulty, ...carte,
    label: t('reparation.reperage', { critique: nomDuCritique(cle, catalogue) }), groupe: { membres }, test: { skill, characteristic },
    stake: stakeRef('voyage', 'reperage-de-critique', undefined, catalogue),
    meta: { ...carte.meta, hullId: coque.id, reparation: { voie: 'heures', critique: cle } },
  }, catalogue);
}

/** L'ouvrage que ses heures finissent : l'étape qui l'a ouvert, et qui y répare le Critique `critique` sans jet. */
export interface OuvrageAFinir {
  etape: Pick<CascadeStep, 'id' | 'actorId' | 'result' | 'meta'>;
  alHeure?: { critique: string; qui: { id: string; nom: PlayerText } };
}

type FinDOuvrage = { applique: Applique; insert?: BuiltCascadeStep[] };

/** Les `minutes` de l'`ouvrage` passent, puis il finit (`finirLOuvrage`) : à une étape de couture derrière ce que ce temps a ouvert, quand
 *  il a ouvert quelque chose. #4987 */
function passerLesHeures(get: Get, set: Set, minutes: number, ouvrage: OuvrageAFinir): FinDOuvrage {
  const travaux = entreeDeCompte({ flux: 'voyage', quoi: 'travaux', minutes });
  if (ouvrage.etape.meta?.duJour) noteSeaLine(get, set, [travaux]);
  if (get().avancerLeTemps(minutes) === MAIN_RENDUE) {
    pushStep(set, coutureStep({ id: idDansLaSequence(get, 'fin-de-l-ouvrage'), kind: 'finDeLOuvrage', icon: 'voyage/reparer', label: t('step.reparation'), meta: { ouvrageAFinir: ouvrage } }), accueilDuMonde);
    return { applique: [travaux] };
  }
  const { applique, ...suite } = finirLOuvrage(get, set, ouvrage);
  return { applique: [travaux, ...applique], ...suite };
}

/** L'`ouvrage`, ses heures passées : ce que son Test ou elles réparent, puis le choix de réparer rouvert (`reprendre`). MDG 70 l.41 ; EER 014 l.115 ;
 *  EDOC 044 l.72-105 */
function finirLOuvrage(get: Get, set: Set, { etape, alHeure }: OuvrageAFinir): FinDOuvrage {
  const duJour = etape.meta?.duJour;
  if (alHeure) {
    const coque = navireVise(get())?.coque;
    const applique = coque?.critEntriesSuffered?.includes(alHeure.critique) ? reparerLeCritique(get, set, coque, alHeure.critique, alHeure.qui) : [];
    if (duJour) noteSeaLine(get, set, applique);
    return { applique, ...reprendre(get, set, duJour) };
  }
  const geste = garanti(etape.meta?.reparation, etape.id, 'réparation en cours');
  const uid = vehiculeDeLEtape(etape);
  const reussie = etape.result?.success === true;
  const applique = geste.voie === 'avarie' ? reparerLAvarie(get, set, etape, geste, uid) : reussie ? reussir(get, set, etape, geste) : [];
  if (geste.voie === 'avarie' || !reussie || geste.critique !== undefined) reprendre(get, set, false, uid);
  return { applique };
}

/** Le Critique `cle` se répare en ses heures, que le trajet perd, à l'étape `etape`. MDG 70 l.41 */
function reparerALHeure(get: Get, set: Set, etape: CascadeStep, cle: string): FinDOuvrage {
  const s = get();
  const coque = garanti(navireVise(s)?.coque, 'navire', 'coque réparée');
  const auteur = auteurDeLaReparation(s, coque, cle);
  if ('motif' in auteur) {
    const applique = [entreeDeRefus(auteur)];
    if (etape.meta?.duJour) noteSeaLine(get, set, applique);
    return { applique, ...reprendre(get, set, etape.meta?.duJour) };
  }
  const minutes = heuresDeReparation(cle, s.catalogue) * 60;
  perdreLeTempsDuTrajet(get, set, minutes);
  const qui = 'membre' in auteur ? { id: auteur.membre.id, nom: nomDe(auteur.membre) } : { id: WORLD_STEP_OWNER, nom: t('crew.lEquipage') };
  return passerLesHeures(get, set, minutes, { etape: aFinir(etape), alHeure: { critique: cle, qui } });
}

/** Le Critique `cle` de `coque` est réparé : levé, ou de fortune quand sa ligne le dit. MDG 70 l.41-112 */
function reparerLeCritique(get: Get, set: Set, coque: Combatant, cle: string, qui: { id: string; nom: PlayerText }): Applique {
  const { catalogue } = get();
  return [
    entreeDeGeste(qui, { verbe: 'remettreEnEtat', critique: nomDuCritique(cle, catalogue) }),
    ...fixerLesCritiquesDeLaCoque(get, set, coque, apresLaReparation(coque.critEntriesSuffered ?? [], cle, catalogue)),
  ];
}

/** Une pièce `objet` du matériel de bord est usée ; rend ce qu'il en reste. EER 014 l.115 */
function userLeMateriel(get: Get, set: Set, objet: string): number {
  const coque = garanti(navireVise(get())?.coque, 'navire', 'coque réparée');
  coque.materielUse = { ...coque.materielUse, [objet]: (coque.materielUse?.[objet] ?? 0) + 1 };
  fixerLUsureDuMateriel(get, set, { materielUse: coque.materielUse });
  return garanti(materielDeBord(coque, get().catalogue).find((m) => m.objet === objet), objet, 'matériel de bord').restants;
}

/** Le Test réussi du geste `g` : le Critique sort du registre et use une pièce, ou y reste rafistolé ; le dé des Blessures va à
 *  la porte. EER 014 l.115 ; DPG 28 l.25 */
function reussir(get: Get, set: Set, step: OuvrageAFinir['etape'], g: Exclude<GesteDeReparation, GesteDAvarie>): Applique {
  const { catalogue } = get();
  const uid = vehiculeDeLEtape(step);
  const { reparations: { critique, fortune } } = garanti(coqueAReparer(get(), uid), step.id, 'coque à réparer');
  const offre = g.artisan && offresDeReparation(get(), uid).find((o) => cleDuGesteDeReparation(o) === cleDuGesteDeReparation(g));
  const paye = offre && offre.prix ? payerLArtisan(get, set, offre.prix) : { fait: true, faits: [] };
  if (!paye.fait) return paye.faits;
  if (g.critique === undefined) {
    if (!fortune) return [];
    const de = dieStep({
      id: idDansLaSequence(get, 'blessures-rafistolees'), kind: 'blessuresRafistolees', icon: 'voyage/reparer', actorId: step.actorId, label: t('step.reparationDeFortune'),
      spec: fortune.blessures.dice, mod: garanti(step.result, step.id, 'Test de la réparation').sl, meta: step.meta,
      stake: stakeRef('voyage', 'reparation-de-fortune', { values: { minutes: fortune.minutes, degats: formatDice(fortune.blessures.dice) } }, catalogue),
    });
    if (de) pushStep(set, de, accueilDuMonde);
    return paye.faits;
  }
  const reparateur = g.artisan ? undefined : garanti(actorIn(get(), step.actorId ?? ''), step.id, 'réparateur');
  const objet = g.voie === 'critique' ? garanti(critique, step.id, 'réparation d’un Critique').materiel : undefined;
  const materiel = objet && { objet: { id: objet.id }, restants: userLeMateriel(get, set, objet.id) };
  const { critique: cle } = g;
  const leve = ecrireLeRegistre(get, set, uid, (cles) => cles.flatMap((c, i) => (i !== cles.indexOf(cle) ? [c] : materiel ? [] : [rafistoler(cle)])), coqueTenue(get(), uid)?.porteur.blessuresRafistolees);
  return [
    ...paye.faits,
    ...leve,
    entreeDeGeste(reparateur ? { id: reparateur.id, nom: nomDe(reparateur) } : ARTISAN(), { verbe: 'remettreEnEtat', critique: nomDuCritique(g.critique, catalogue), ...(materiel ? { materiel } : {}) }),
  ];
}

/** Les Blessures rendues de fortune, comptées à part : elles reviennent. DPG 28 l.25 */
function rafistolerLaCoque(get: Get, set: Set, uid: string | undefined, amount: number): Applique {
  const tenue = () => garanti(coqueTenue(get(), uid), uid ?? 'navire', 'coque réparée');
  const avant = tenue().coque.wounds.current;
  const applique = soignerLaCoque(get, set, uid, amount, t('step.reparationDeFortune'));
  const { coque, porteur, vehicule } = tenue();
  const blessuresRafistolees = (porteur.blessuresRafistolees ?? 0) + coque.wounds.current - avant;
  if (vehicule) garderLeVehicule(get, set, coque, { blessuresRafistolees });
  else set({ vessel: { ...garanti(get().vessel, 'navire', 'navire réparé'), blessuresRafistolees } });
  return applique;
}

/** LA FIN DE L'AVENTURE rend au navire de campagne et aux véhicules du groupe ce qui n'était que rafistolé : leurs Critiques font effet,
 *  leurs Blessures sont de nouveau perdues. DPG 28 l.25 ; EDOC 047 l.46 */
export function rendreLesAvaries(get: Get, set: Set): EntreeDuJournal[] {
  const { vessel, possessions, catalogue } = get();
  return [...(vessel ? [vessel] : []), ...possessions.filter((p) => p.nature === 'vehicule')].flatMap(({ uid, blessuresRafistolees = 0, criticals = [] }) => {
    const revenus = criticals.filter(estRafistole).map(defaireLeRafistolage);
    if ((!blessuresRafistolees && !revenus.length) || !coqueTenue(get(), uid)) return [];
    ecrireLeRegistre(get, set, uid, (cles) => cles.map(defaireLeRafistolage), undefined);
    return [
      ...perdreLeRafistolage(get, set, uid, blessuresRafistolees, revenus, t('step.reparationDeFortune')),
      ...revenus.map((cle): EntreeDuJournal => {
        const { entree, localisation } = entreeDuCritiqueDeNavire(cle, catalogue);
        return { sorte: 'critiqueDeNavire', critique: { localisation, rangee: { category: 'rangeesDeCritiqueDeCoque', id: entree.id } } };
      }),
    ];
  });
}

/** En voyage, l'équipage reprend sa manche contre l'eau après un jet de l'ouvrage. MDG 70 l.19-41 */
function suiteDeLOuvrage(get: Get, step: CascadeStep): { suite?: Suite } {
  if (get().battle || step.meta?.auRound) return {};
  const { apresSuite, reparation: _faite, ...meta } = step.meta ?? {};
  return { suite: [{ verbe: 'secourirLaCoque', meta: { ...meta, rounds: 1 } }, ...(apresSuite ?? [])] };
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    choixDeReparation: (get, set, step) => {
      const uid = vehiculeDeLEtape(step);
      const offre = offresDeReparation(get(), uid).find((o) => cleDuGesteDeReparation(o) === step.chosen);
      const duJour = step.meta?.duJour;
      if (!offre?.prix) oublierLesParts(get, set, 'navire');
      if (!offre || offre.refus) return duJour ? { insert: poursuivreApresLaReparation(get, set, true) } : {};
      if (estDAvarie(offre)) return void eprouverLAvarie(get, set, offre, uid);
      const { test, critique } = offre;
      if (test) return void eprouver(get, set, { ...offre, test }, uid);
      const cle = garanti(critique, step.id, 'Critique à réparer');
      const coque = garanti(navireVise(get())?.coque, step.id, 'coque à réparer');
      if (reparationDuCritique(cle, get().catalogue)?.reperage && !coque.reparationsEnCours?.[cle]?.repere) {
        const reperage = etapeDuReperage(get, coque, cle, equipageApte(get().party), { meta: { ...(duJour ? { duJour } : {}), aLHeure: true } });
        return reperage ? { insert: [reperage] } : {};
      }
      return reparerALHeure(get, set, step, cle);
    },
    rechercheDeCritique: entrepris((get, set, step) => {
      if (!estJete(step.result)) return;
      const cle = garanti(step.meta?.reparation?.critique, step.id, 'Critique à repérer');
      const coque = coqueDeLOuvrage(get, step);
      noterLOuvrage(get, set, coque, cle, step.result.success ? { repere: true } : step.meta?.aLHeure ? { essaiLe: dayIndex(get().gameTime) } : {});
      const paye = get().battle ? payerLesActions(get, set, [garanti(step.actorId, step.id, 'guetteur de l’avarie'), ...participantsDuJet(step)], step.meta?.source) : [];
      if (!step.meta?.aLHeure) return { applique: paye, ...suiteDeLOuvrage(get, step) };
      return step.result.success ? reparerALHeure(get, set, step, cle) : { applique: [], ...reprendre(get, set, step.meta.duJour) };
    }),
    // MDG 70 l.41 ; LDB 12 l.170-174 ; CRB 076 l.113
    reparationDeCritique: entrepris((get, set, step) => {
      const { result } = step;
      if (!result) return;
      const cle = garanti(step.meta?.reparation?.critique, step.id, 'Critique à réparer');
      const coque = coqueDeLOuvrage(get, step);
      const auteurs = [...(step.participants?.map((p) => p.id) ?? [garanti(step.actorId, step.id, 'réparateur')]), ...participantsDuJet(step)];
      const chef = garanti(actorIn(get(), auteurs[0]), step.id, 'réparateur');
      const cible = step.extendedDrTarget;
      const { done, total, echoue } = cible === undefined ? { done: result.success, total: 0, echoue: false }
        : progresDeLEtape(result, coque.reparationsEnCours?.[cle]?.dr ?? 0, cible, get().catalogue);
      const objet = nomDuCritique(cle, get().catalogue);
      if (!done && cible !== undefined) noterLOuvrage(get, set, coque, cle, { dr: total });
      const avance: Applique = cible === undefined ? [] : [{ sorte: 'etendu', test: 'reparation', objet, cumul: total, cible, ...(echoue ? { echoue: true } : {}) }];
      if (step.meta?.auRound && !done) return { applique: [] };
      const applique = done ? [...avance, ...reparerLeCritique(get, set, coque, cle, { id: chef.id, nom: nomDe(chef) })] : avance;
      if (get().battle) return { applique: [...applique, ...payerLesActions(get, set, auteurs, step.meta?.source)] };
      return { applique, ...suiteDeLOuvrage(get, step) };
    }),
    reparationDeCoque: entrepris((get, set, step) => {
      const geste = garanti(step.meta?.reparation, step.id, 'réparation en cours');
      if (!estJete(step.result)) return;
      if (!step.result.success) oublierLesParts(get, set, 'navire');
      const uid = vehiculeDeLEtape(step);
      if (geste.voie === 'avarie') {
        return passerLesHeures(get, set, minutesDeLaReparation(get(), { ...step, meta: { ...step.meta, ...artisanDe(step) } }, avarieDuGeste(get, geste, uid).test.minutes, get().catalogue), { etape: aFinir(step) });
      }
      const { critique, fortune } = garanti(coqueAReparer(get(), uid), step.id, 'coque à réparer').reparations;
      return passerLesHeures(get, set, garanti(geste.voie === 'critique' ? critique : fortune, step.id, 'réparation de la coque').minutes, { etape: aFinir(step) });
    }),
    finDeLOuvrage: (get, set, step) => finirLOuvrage(get, set, garanti(step.meta?.ouvrageAFinir, step.id, 'ouvrage à finir')),
    blessuresRafistolees: (get, set, step) => {
      const uid = vehiculeDeLEtape(step);
      const applique = rafistolerLaCoque(get, set, uid, garanti(step.de?.result, step.id, 'dé des Blessures rendues').total);
      reprendre(get, set, false, uid);
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
