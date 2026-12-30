/**
 * RÉPARER UNE COQUE EN ROUTE, hors bataille, à bord comme à la halte (`tables-de-coque.json › reparations`) : un Critique avec
 * le matériel de bord, de fortune un Critique ou des Blessures, qui reviennent à la fin de l'aventure
 * (`rendreLesAvaries`), ou un Critique de navire par la ligne de sa rangée (`reparationDuCritique`), à l'heure, et par un Test
 * étendu quand le temps presse (`etapeDeLOuvrage`). Chaque dé est à la porte. EER 014 l.115 ; DPG 28 l.25 ; MDG 70 l.41 ; #7421
 */
import { dataLabel } from '../data/schemas/dataLabel';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { formatDice } from '../engine/dice';
import { sertLeMetier } from '../engine/items/gabarit';
import type { Applique } from '../engine/faits';
import { materielDeBord } from '../engine/feuDeCoque';
import { entreeDeCompte, entreeDeGeste, entreeDeRefus, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { tableDeLaCoque } from '../engine/shipBuild';
import {
  apresLaReparation, critiquesEnVigueur, defaireLeRafistolage, entreeDuCritiqueDeNavire, estRafistole, rafistoler, reparationDuCritique, type EssaiDeReparation,
} from '../engine/critiquesAuRegistre';
import { competencesDuRole } from '../engine/crewMorale';
import { dayIndex } from '../engine/clock';
import { peutTenter, refusPersonneNePeutTenter, testValue, type VoieDuTest } from '../engine/skills';
import { estJete } from '../engine/tests';
import { DIFFICULTE_PAR_DEFAUT, libelleDeDifficulte, type Combatant, type LigneDeDR, type OuvrageDeCoque } from '../engine/types';
import type { PlayerText } from '../i18n/playerText';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { accueilDuMonde, pushStep } from './cascade';
import type { Jeu, PosteDuBord } from './etat';
import type { Get, Set } from './flowTypes';
import { fixerLUsureDuMateriel } from './incendieDeCoque';
import { designeGaranti } from './ligneDeJet';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { touchActors } from './combatOrParty';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { actorIn, coqueParId, equipageApte } from './monde/combatants';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { damageHull } from './monde/shipDamage';
import { appliquerAuNavire, navireVise } from './navireOps';
import { WORLD_STEP_OWNER, type CascadeStep } from './pendings/cascade';
import { type CascadeStepMeta } from './pendings/etape';
import { type Suite } from './pendings/cloture';
import { progresDeLEtape } from './progresEtendu';
import { refusAQuai } from './portFlow';
import { refuserGeste } from './refusVisible';
import { type BandeAnnulable, buildBand } from './bandes';
import { choiceStep, idDansLaSequence, monoStep, openSequence, sourceDeLaGraine } from './rollSeam';
import { dieStep } from './etapesSansTest';
import { groupeDUnSeul, participantsDuJet, testeurPrevu } from './jetDeGroupe';
import { activeSeaPrecipitation, noteSeaLine } from './voyageEnMer/journal';
import { fixerLesCritiquesDeLaCoque, fixerLesCritiquesDuNavire, setVesselHull } from './voyageEnMer/coque';
import { perdreLeTempsDuTrajet } from './voyageEnMer/jour';
import { poursuivreApresLaReparation } from './voyageEnMer/journee';
import { membreDuBord, membresExposes, navigationDuNavire, porteurDuPoste, estUnGrandNavire, shipboardSouls, shipCrewAssignments } from './shipCrew';
import { reparationMaritime } from '../engine/seaNavigation';
import { payerLesActions } from './combat/etapes';
import { saggrave } from './combat/equipage';
import { etapeDeRecuperation, type CollectifDuBord } from './combat/recover';
import { etatsDesCritiques, pionsSansLigne } from '../engine/shipCritical';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['choixDeReparation', 'reparationDeCoque', 'blessuresRafistolees', 'rechercheDeCritique', 'reparationDeCritique'] as const;

type EtatAReparer = Jeu & Partial<CatalogueDeLaPartie>;

/** Ce qu'on répare : le Critique `critique` du registre avec le matériel de bord, par la ligne de sa rangée (`heures`), ou, de
 *  fortune, ce Critique ou des Blessures sans lui. EER 014 l.115 ; DPG 28 l.25 ; MDG 70 l.41 */
export interface GesteDeReparation { voie: 'critique' | 'fortune' | 'heures'; critique?: string }

const TERMINER = 'terminer';
const cleDuGesteDeReparation = ({ voie, critique }: GesteDeReparation): string => (critique === undefined ? voie : `${voie}/${critique}`);

/** La coque du navire de campagne et ce que sa table en laisse réparer en route ; `undefined` sans rien. PUR. */
function coqueAReparer(s: EtatAReparer) {
  const coque = navireVise(s)?.coque;
  const reparations = coque && tableDeLaCoque(coque, catalogueDu(s))?.reparations;
  return reparations && { coque, reparations };
}

/** Le navire de campagne se répare-t-il en route ? EER 014 l.115 ; DPG 28 l.25 ; MDG 70 l.41. PUR. */
export const seRepareEnRoute = (s: EtatAReparer): boolean => coqueAReparer(s) !== undefined || offresALHeure(s).length > 0;

type Reparations = NonNullable<ReturnType<typeof coqueAReparer>>['reparations'];
type TestDeReparation = Pick<Reparations['fortune'], 'skill' | 'characteristic' | 'difficulty' | 'minutes'>;

/** Les membres du groupe qui portent les outils du Métier de `test` et peuvent le tenter. EER 014 l.115 ; DPG 28 l.25 */
const reparateurs = (s: EtatAReparer, test: Pick<TestDeReparation, 'skill' | 'characteristic'>): Combatant[] =>
  equipageApte(s.party).filter((h) => repare(h, test, catalogueDu(s)));

/** `c` sait-il le Test `test`, avec ses outils quand c'est un Métier ? MDG 70 l.41 */
const repare = (c: Combatant, test: Pick<TestDeReparation, 'skill' | 'characteristic'>, cat: Catalogue): boolean => {
  const { skill } = test;
  return peutTenter(c, test, cat) && (!skill || !refCouvre(METIER, skill) || (c.items ?? []).some((i) => sertLeMetier({ id: i.trappingId, spec: i.spec }, 'outils', skill, cat)));
};

function refusDuReparateur(s: EtatAReparer, test: Pick<TestDeReparation, 'skill' | 'characteristic'>): RaisonDuRefus | undefined {
  if (reparateurs(s, test).length) return undefined;
  const savant = equipageApte(s.party).find((h) => peutTenter(h, test, catalogueDu(s)));
  return savant && test.skill ? { motif: 'sansOutils', qui: nomDe(savant), metier: { ...test.skill } } : refusPersonneNePeutTenter(designeGaranti(test, 'refusDuReparateur'));
}

/** Le Métier : le seul Test de réparation qui veut des outils, et que l'équipage remplace à perte. MDG 70 l.41 ; MDG 73 l.65 */
const METIER: RefDesignee = { id: 'metier' };
const ENTRETIEN = 'entretien';

/** Qui répare un Critique à l'heure : un membre du bord compétent, ou l'équipage entier. MDG 70 l.41 ; MDG 73 l.61 */
type AuteurDeLaReparation = { membre: Combatant } | { equipage: true };

/** Le membre du bord sans fiche qui sait l'un des `tests`, ses outils sur lui. MDG 70 l.41 */
function inscritQuiRepare(s: EtatAReparer, tests: readonly Pick<TestDeReparation, 'skill' | 'characteristic'>[]): Combatant | undefined {
  const cat = catalogueDu(s);
  const vus = new Set<string | undefined>();
  for (const poste of membresExposes(s)) {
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
  const membre = deMembre.map((test) => reparateurs(s, test)[0]).find((h) => h !== undefined) ?? inscritQuiRepare(s, deMembre);
  if (membre) return { membre };
  if (deMembre.length < essais.length || estUnGrandNavire(coque, cat)) return shipboardSouls(s).total ? { equipage: true } : { motif: 'entretienSansEquipage' };
  return garanti(refusDuReparateur(s, deMembre[0]), cle, 'refus du réparateur');
}

/** Les heures que demande la réparation du Critique `cle` : le chiffre de sa rangée. MDG 70 l.41 */
const heuresDeReparation = (cle: string, cat: Catalogue): number => garanti(entreeDuCritiqueDeNavire(cle, cat).entree.min, cle, 'heures de la réparation');

type OffreDeReparation = GesteDeReparation & { test?: TestDeReparation; heures?: number; refus?: RaisonDuRefus; restants?: number };

/** Les Critiques de navire que la ligne de leur rangée répare à l'heure, chacun à son refus. MDG 70 l.41. PUR. */
function offresALHeure(s: EtatAReparer): (OffreDeReparation & { critique: string; heures: number })[] {
  const coque = navireVise(s)?.coque;
  const cat = catalogueDu(s);
  return [...new Set(coque?.critEntriesSuffered)].flatMap((cle) => {
    if (!coque || !reparationDuCritique(cle, cat)?.essais.some((e) => e.dr)) return [];
    const auteur = auteurDeLaReparation(s, coque, cle);
    return [{ voie: 'heures' as const, critique: cle, heures: heuresDeReparation(cle, cat), ...('motif' in auteur ? { refus: auteur } : {}) }];
  });
}

/** Ce que le groupe peut entreprendre sur la coque abîmée, chaque geste à son refus. EER 014 l.115 ; DPG 28 l.25 ; MDG 70 l.41. PUR. */
function offresDeReparation(s: EtatAReparer): OffreDeReparation[] {
  const visee = coqueAReparer(s);
  if (!visee) return offresALHeure(s);
  const { coque, reparations: { critique, fortune } } = visee;
  const cles = [...new Set(coque.critEntriesSuffered)];
  const lot = critique && materielDeBord(coque, catalogueDu(s)).find((m) => m.objet === critique.materiel.id);
  const refusDeFortune = refusDuReparateur(s, fortune);
  return [
    ...(critique && lot ? cles.map((cle): OffreDeReparation => ({
      voie: 'critique', critique: cle, test: critique, restants: lot.restants,
      refus: lot.restants ? refusDuReparateur(s, critique) : { motif: 'sansMaterielDeBord', objet: critique.materiel },
    })) : []),
    ...critiquesEnVigueur(cles).map((cle): OffreDeReparation => ({ voie: 'fortune', critique: cle, test: fortune, refus: refusDeFortune })),
    ...(coque.wounds.current < coque.wounds.max ? [{ voie: 'fortune', test: fortune, refus: refusDeFortune } satisfies OffreDeReparation] : []),
  ];
}

/** Le refus de réparer en route le navire de campagne : rien d'abîmé, ou le motif de chaque geste ; `null` : le groupe s'y met.
 *  EER 014 l.115 ; DPG 28 l.25. PUR. */
export function refusDeReparerEnRoute(s: EtatAReparer): RaisonDuRefus | null {
  const offres = offresDeReparation(s);
  if (!offres.length) return { motif: 'hullIntact' };
  return offres.every((o) => o.refus) ? offres[offres.length - 1].refus ?? null : null;
}

/** Le nom d'un Critique du registre, sa marque dite. MDG 70 l.43-112 */
export const nomDuCritique = (cle: string, cat: Catalogue) => {
  const nom = dataLabel(entreeDuCritiqueDeNavire(cle, cat).entree.label);
  return estRafistole(cle) ? t('shipCrit.rafistole', { critique: nom }) : nom;
};

/** LE CHOIX DE RÉPARER, tenu par le réparateur d'office, ou par le siège du monde quand le groupe n'a personne en état : chaque geste dit son Test, son temps et ce qu'il use ; `undefined`
 *  quand aucun ne se tente. EER 014 l.115 ; DPG 28 l.25 */
export function etapeDuChoixDeReparation(get: Get, { terminer = t('reparation.terminer'), defaut, meta }: { terminer?: PlayerText; defaut?: true; meta?: CascadeStepMeta } = {}): BuiltCascadeStep | undefined {
  const s = get();
  const { catalogue } = s;
  const offres = offresDeReparation(s);
  const ouverte = offres.find((o) => !o.refus);
  if (!ouverte) return undefined;
  const fortune = coqueAReparer(s)?.reparations.fortune;
  const degats = fortune ? formatDice(fortune.blessures.dice) : '';
  const dit = ({ test, voie, critique, restants, heures = 0 }: OffreDeReparation) => {
    if (!test) return t('reparation.detailHeures', { heures });
    const base = {
      minutes: test.minutes,
      test: t('extinction.test', { test: testSkillLabel(test, catalogue) ?? '', difficulte: libelleDeDifficulte(test.difficulty ?? DIFFICULTE_PAR_DEFAUT, coeurDeLaPartie(catalogue)) }),
    };
    return voie === 'critique' ? t('reparation.detailCritique', { ...base, n: restants ?? 0 })
      : critique === undefined ? t('reparation.detailBlessures', { ...base, degats }) : t('reparation.detailFortune', base);
  };
  const auteur = ouverte.test ? testeurPrevu({ membres: reparateurs(s, ouverte.test) }, ouverte.test, catalogue) : equipageApte(s.party)[0];
  return choiceStep({
    id: idDansLaSequence(get, 'choix-de-reparation'), kind: 'choixDeReparation', label: t(coqueAReparer(s) ? 'step.reparation' : 'step.reparationDuNavire'), icon: 'voyage/reparer',
    actorId: auteur?.id ?? WORLD_STEP_OWNER, meta,
    options: [
      ...offres.map((o) => ({
        key: cleDuGesteDeReparation(o),
        label: o.critique === undefined ? t('reparation.blessures') : t(`reparation.${o.voie}`, { critique: nomDuCritique(o.critique, catalogue) }),
        detail: dit(o), ...(o.refus ? { refus: o.refus } : {}),
      })),
      { key: TERMINER, label: terminer },
    ],
    defaultChoice: defaut ? cleDuGesteDeReparation(ouverte) : TERMINER,
  });
}

/** Le groupe répare son appareil là où il est posé. EER 014 l.115 ; DPG 28 l.25 */
export function reparerEnRoute(get: Get, set: Set): void {
  const refus = refusAQuai(get()) ?? refusDeReparerEnRoute(get());
  if (refus) return void refuserGeste(get, set, refus);
  const choix = etapeDuChoixDeReparation(get);
  if (choix) openSequence(get, set, { title: garanti(choix.label, choix.id, 'titre du choix'), icon: 'voyage/reparer', purpose: 'test', steps: [choix] });
}

/** Met à la porte le Test du geste `o`, parmi qui a les outils. EER 014 l.115 ; DPG 28 l.25 */
function eprouver(get: Get, set: Set, o: OffreDeReparation & { test: TestDeReparation }): void {
  const { catalogue } = get();
  const { voie, critique, test: { minutes, difficulty = DIFFICULTE_PAR_DEFAUT, skill, characteristic } } = o;
  const { fortune } = garanti(coqueAReparer(get()), 'navire', 'coque à réparer').reparations;
  const etape = monoStep({
    id: idDansLaSequence(get, 'reparation-de-coque'), kind: 'reparationDeCoque', icon: 'voyage/reparer', difficulty,
    label: voie === 'critique' ? t('step.reparation') : t('step.reparationDeFortune'),
    groupe: { membres: reparateurs(get(), o.test) }, test: { skill, characteristic },
    stake: voie === 'critique' ? stakeRef('voyage', 'reparation-de-coque', { values: { minutes } }, catalogue)
      : critique === undefined ? stakeRef('voyage', 'reparation-de-fortune', { values: { minutes, degats: formatDice(fortune.blessures.dice) } }, catalogue)
      : stakeRef('voyage', 'critique-rafistole', { values: { minutes } }, catalogue),
    meta: { reparation: { voie, ...(critique === undefined ? {} : { critique }) } },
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
const coqueDeLOuvrage = (get: Get, etape: CascadeStep): Combatant => garanti(coqueParId(get(), String(etape.meta?.hullId)) ?? navireVise(get())?.coque, etape.id, 'coque à réparer');

/** Rouvre le choix de réparer si un geste se tente encore, ou rend le jour en mer à sa Progression. */
function reprendre(get: Get, set: Set, duJour: unknown): { insert?: BuiltCascadeStep[] } {
  if (duJour) return { insert: poursuivreApresLaReparation(get, set) };
  const choix = etapeDuChoixDeReparation(get);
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
    difficulty: garanti(essai.test.difficulty, cle, 'Difficulté de la réparation'), ...(essai.dr ? { extendedDrTarget: essai.dr } : {}), ...carte,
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
  if (!ligne || ligne.lieu === 'caleSeche') return false;
  if (ligne.reperage && !coque.reparationsEnCours?.[cle]?.repere) return peutTenter(membre, designeGaranti(ligne.reperage, cle), get().catalogue);
  return ligneDuReparateur(get, coque, membre, ligne.essais) !== undefined;
}

/** Les membres sans fiche du navire de campagne `coque`, et la valeur du plus nombreux de leurs métiers. MDG 72 l.34 */
function collectifDuBord(s: EtatAReparer, coque: Combatant): CollectifDuBord | undefined {
  if (!estLeNavireDeCampagne(coque, s.vessel)) return undefined;
  const cat = catalogueDu(s);
  const postes = membresExposes(s);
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
      equipage: { membres: libres, pont: activeSeaPrecipitation(get), collectif: collectifDuBord(s, coque) },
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

/** Le Critique `cle` se répare en ses heures, que le trajet perd. MDG 70 l.41 */
function reparerALHeure(get: Get, set: Set, cle: string): Applique {
  const s = get();
  const coque = garanti(navireVise(s)?.coque, 'navire', 'coque réparée');
  const auteur = auteurDeLaReparation(s, coque, cle);
  if ('motif' in auteur) return [entreeDeRefus(auteur)];
  const minutes = heuresDeReparation(cle, s.catalogue) * 60;
  perdreLeTempsDuTrajet(get, set, minutes);
  get().avancerLeTemps(minutes);
  const coqueApres = navireVise(get())?.coque;
  if (!coqueApres?.critEntriesSuffered?.includes(cle)) return [];
  const qui = 'membre' in auteur ? { id: auteur.membre.id, nom: nomDe(auteur.membre) } : { id: WORLD_STEP_OWNER, nom: t('crew.lEquipage') };
  return [entreeDeCompte({ flux: 'voyage', quoi: 'travaux', minutes }), ...reparerLeCritique(get, set, coqueApres, cle, qui)];
}

/** Le Critique `cle` de `coque` est réparé : levé, ou de fortune quand sa ligne le dit. MDG 70 l.41-112 */
function reparerLeCritique(get: Get, set: Set, coque: Combatant, cle: string, qui: { id: string; nom: PlayerText }): Applique {
  const { catalogue } = get();
  return [
    entreeDeGeste(qui, { verbe: 'remettreEnEtat', critique: nomDuCritique(cle, catalogue) }),
    ...fixerLesCritiquesDeLaCoque(get, set, coque, apresLaReparation(coque.critEntriesSuffered ?? [], cle, catalogue)),
  ];
}

/** Le Critique `cle` devient `suite` au registre, ou en sort. */
function changerLeCritique(get: Get, set: Set, cle: string, suite: readonly string[]): Applique {
  const vessel = garanti(get().vessel, 'navire', 'navire réparé');
  const cles = vessel.criticals ?? [];
  const rang = cles.indexOf(cle);
  return fixerLesCritiquesDuNavire(get, set, vessel, cles.flatMap((c, i) => (i === rang ? suite : [c])));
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
function reussir(get: Get, set: Set, step: CascadeStep, g: GesteDeReparation): Applique {
  const { catalogue } = get();
  const { reparations: { critique, fortune } } = garanti(coqueAReparer(get()), step.id, 'coque à réparer');
  if (g.critique === undefined) {
    const de = dieStep({
      id: idDansLaSequence(get, 'blessures-rafistolees'), kind: 'blessuresRafistolees', icon: 'voyage/reparer', actorId: step.actorId, label: t('step.reparationDeFortune'),
      spec: fortune.blessures.dice, mod: garanti(step.result, step.id, 'Test de la réparation').sl, meta: step.meta,
      stake: stakeRef('voyage', 'reparation-de-fortune', { values: { minutes: fortune.minutes, degats: formatDice(fortune.blessures.dice) } }, catalogue),
    });
    if (de) pushStep(set, de, accueilDuMonde);
    return [];
  }
  const reparateur = garanti(actorIn(get(), step.actorId ?? ''), step.id, 'réparateur');
  const objet = g.voie === 'critique' ? garanti(critique, step.id, 'réparation d’un Critique').materiel : undefined;
  const materiel = objet && { objet: { id: objet.id }, restants: userLeMateriel(get, set, objet.id) };
  const leve = changerLeCritique(get, set, g.critique, materiel ? [] : [rafistoler(g.critique)]);
  return [
    ...leve,
    entreeDeGeste({ id: reparateur.id, nom: nomDe(reparateur) }, { verbe: 'remettreEnEtat', critique: nomDuCritique(g.critique, catalogue), ...(materiel ? { materiel } : {}) }),
  ];
}

/** Les Blessures rendues de fortune, comptées à part : elles reviennent. DPG 28 l.25 */
function rafistolerLaCoque(get: Get, set: Set, amount: number): Applique {
  const blessures = () => garanti(navireVise(get())?.coque, 'navire', 'coque réparée').wounds.current;
  const avant = blessures();
  const applique = appliquerAuNavire(get, set, { type: 'ops', on: 'navire', ops: [{ op: 'heal', amount }] }, { idNeuf: get().forgerUnId, auteurId: null, label: t('step.reparationDeFortune') });
  const vessel = garanti(get().vessel, 'navire', 'navire réparé');
  set({ vessel: { ...vessel, blessuresRafistolees: (vessel.blessuresRafistolees ?? 0) + blessures() - avant } });
  return applique;
}

/** LA FIN DE L'AVENTURE rend au navire de campagne ce qui n'était que rafistolé : ses Critiques font effet, ses Blessures sont de
 *  nouveau perdues. DPG 28 l.25 */
export function rendreLesAvaries(get: Get, set: Set): EntreeDuJournal[] {
  const { vessel, catalogue } = get();
  if (!vessel) return [];
  const { blessuresRafistolees = 0, criticals = [] } = vessel;
  const revenus = criticals.filter(estRafistole).map(defaireLeRafistolage);
  if (!blessuresRafistolees && !revenus.length) return [];
  fixerLesCritiquesDuNavire(get, set, { ...vessel, blessuresRafistolees: undefined }, criticals.map(defaireLeRafistolage));
  const { coque } = garanti(navireVise(get()), vessel.uid, 'coque du navire de campagne');
  const pertes = damageHull(coque, Math.min(blessuresRafistolees, coque.wounds.current), { label: t('step.reparationDeFortune'), sansDeduction: true, idNeuf: get().forgerUnId });
  setVesselHull(get, set, coque.wounds.current, coque.wounds.max);
  return [
    ...pertes,
    ...revenus.map((cle): EntreeDuJournal => {
      const { entree, localisation } = entreeDuCritiqueDeNavire(cle, catalogue);
      return { sorte: 'critiqueDeNavire', critique: { localisation, rangee: { category: 'rangeesDeCritiqueDeCoque', id: entree.id } } };
    }),
  ];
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
      const offre = offresDeReparation(get()).find((o) => cleDuGesteDeReparation(o) === step.chosen);
      const duJour = step.meta?.duJour;
      if (!offre || offre.refus) return duJour ? { insert: poursuivreApresLaReparation(get, set, true) } : {};
      const { test, critique } = offre;
      if (test) return void eprouver(get, set, { ...offre, test });
      const cle = garanti(critique, step.id, 'Critique à réparer');
      const coque = garanti(navireVise(get())?.coque, step.id, 'coque à réparer');
      if (reparationDuCritique(cle, get().catalogue)?.reperage && !coque.reparationsEnCours?.[cle]?.repere) {
        const reperage = etapeDuReperage(get, coque, cle, equipageApte(get().party), { meta: { ...(duJour ? { duJour } : {}), aLHeure: true } });
        return reperage ? { insert: [reperage] } : {};
      }
      const applique = reparerALHeure(get, set, cle);
      if (duJour) noteSeaLine(get, set, applique);
      return { applique, ...reprendre(get, set, duJour) };
    },
    rechercheDeCritique: (get, set, step) => {
      if (!estJete(step.result)) return;
      const cle = garanti(step.meta?.reparation?.critique, step.id, 'Critique à repérer');
      const coque = coqueDeLOuvrage(get, step);
      noterLOuvrage(get, set, coque, cle, step.result.success ? { repere: true } : step.meta?.aLHeure ? { essaiLe: dayIndex(get().gameTime) } : {});
      const paye = get().battle ? payerLesActions(get, set, [garanti(step.actorId, step.id, 'guetteur de l’avarie'), ...participantsDuJet(step)], step.meta?.source) : [];
      if (!step.meta?.aLHeure) return { applique: paye, ...suiteDeLOuvrage(get, step) };
      const applique = step.result.success ? reparerALHeure(get, set, cle) : [];
      if (step.meta.duJour) noteSeaLine(get, set, applique);
      return { applique, ...reprendre(get, set, step.meta.duJour) };
    },
    // MDG 70 l.41 ; LDB 12 l.170-174 ; CRB 076 l.113
    reparationDeCritique: (get, set, step) => {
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
      if (!done && cible !== undefined) noterLOuvrage(get, set, coque, cle, { dr: echoue ? 0 : total });
      const avance: Applique = cible === undefined ? [] : [{ sorte: 'etendu', test: 'reparation', objet, cumul: echoue ? 0 : total, cible, ...(echoue ? { echoue: true } : {}) }];
      if (step.meta?.auRound && !done) return { applique: [] };
      const applique = done ? [...avance, ...reparerLeCritique(get, set, coque, cle, { id: chef.id, nom: nomDe(chef) })] : avance;
      if (get().battle) return { applique: [...applique, ...payerLesActions(get, set, auteurs, step.meta?.source)] };
      return { applique, ...suiteDeLOuvrage(get, step) };
    },
    reparationDeCoque: (get, set, step) => {
      const geste = garanti(step.meta?.reparation, step.id, 'réparation en cours');
      if (!estJete(step.result)) return;
      const { critique, fortune } = garanti(coqueAReparer(get()), step.id, 'coque à réparer').reparations;
      const { minutes } = garanti(geste.voie === 'critique' ? critique : fortune, step.id, 'réparation de la coque');
      get().avancerLeTemps(minutes);
      const applique = [entreeDeCompte({ flux: 'voyage', quoi: 'travaux', minutes }), ...(step.result.success ? reussir(get, set, step, geste) : [])];
      if (!step.result.success || geste.critique !== undefined) reprendre(get, set, false);
      return { applique };
    },
    blessuresRafistolees: (get, set, step) => {
      const applique = rafistolerLaCoque(get, set, garanti(step.de?.result, step.id, 'dé des Blessures rendues').total);
      reprendre(get, set, false);
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
