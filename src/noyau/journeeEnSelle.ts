/** LA JOURNÉE DES BÊTES, en selle ou attelées à un véhicule possédé : celles qu'on pousse au-delà de leur endurance, leurs
 *  Incidents de monte, et le prix de celles qu'on force malgré leurs séquelles. EDOC 043 l.7-39 ; #6408 ; MyEdO/game#7478 */
import { meteoDuLieu } from './meteoDuLieu';
import type { Id } from '../data/schemas/grammaire/ref';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { dayIndex } from '../engine/clock';
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Applique } from '../engine/faits';
import {
  heuresDeSurEndurance,
  mountBE,
  profilDeRoute,
  type Allure,
  type PartyMount,
  type ProfilDeRoute,
  betesDuHeros,
  lignesDesSequelles,
  sequellesPrisesAForcer,
} from '../engine/mountTravel';
import { possessionLabel, type Possession } from '../engine/possession';
import { peutTenter, refusNePeutTenter, skillBaseValue } from '../engine/skills';
import { findTableEntry } from '../engine/tables';
import { mountIncidentDie, sequellesDeLaBete } from '../engine/travelTables';
import { DIFFICULTE_PAR_DEFAUT, verser, type Combatant, type ModificateursDuTest } from '../engine/types';
import { RESISTANCE_DE_LA_BETE } from '../engine/vehicle';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { pushStep } from './cascade';
import { type TableStepDef } from './tableDEtape';
import { risquerLEtrier } from './combat/etrier';
import { routeTriggeredTest } from './combat/testsSubis';
import { drainPendingLog, revealPurpose } from './effets/journal';
import { ouvrirChute } from './effets/ops';
import { journaliser } from './combatLog';
import { touchActors } from './combatOrParty';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { poserLaSequelle } from './incidentsDeBetes';
import { designeGaranti } from './ligneDeJet';
import { porteurParId } from './monde/combatants';
import { jouerLesOpsDuMonde } from './opsDuMonde';
import { detruireLaPossession } from './possessionsFlow';
import { coutureStep } from './etapesSansTest';
import { monoStep } from './rollSeam';
import { pousseSi } from './bandes';
import { stepDetail } from './libellesDeJet';
import { tableStep } from './etapesATable';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { ecrireLEtatDEtape, trajetDEtape } from './voyageursDuTrajet';
import { COND } from '../engine/etatsNommes';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['rythmeEnSelle', 'rythmeEnSelleIncident', 'rythmeEnSelleChute', 'rythmeEnSelleEpuisement', 'rythmeEnSelleBete'] as const;

/** L'id de la table des Incidents de monte. EDOC 043 l.13-20 */
const INCIDENTS_DE_MONTE = 'incidents-monte';

/** Ce qu'une étape ou une heure applique, et les étapes qui la suivent. */
interface Suite { applique: Applique; insert: BuiltCascadeStep[] }

/** La table tirable des Incidents de monte du catalogue lu. EDOC 043 l.13-20 */
const tableDesIncidents = memoParIdentite((cat: Catalogue) => {
  const rangees = collectionDuCatalogue('incidentsMonture', cat);
  return new Map<string, TableStepDef>(rangees.length ? [[INCIDENTS_DE_MONTE, {
    label: t('step.incidentDeMonte'), die: mountIncidentDie(cat),
    rows: rangees.map(({ id, min, max }) => ({ id, min, max })),
    lines: (die) => [dataLabel(findTableEntry(rangees, die).label)],
  }]] : []);
});

type Bete = Possession & { nature: 'bete' };

/** La bête `uid` du registre, encore en vie. */
function possessionDeLaBete(get: Get, uid: string): Bete {
  return garanti(get().possessions.find((p): p is Bete => p.uid === uid && p.nature === 'bete' && !p.destroyed), uid, 'bête en selle');
}

const laBete = (get: Get, uid: string): Combatant => garanti(porteurParId(get(), uid), uid, 'bête en selle');

/** La bête `uid` prend `etats`, un pion de chaque, écrits dans son corps. */
function prendreLesEtats(get: Get, set: Set, uid: string, ...etats: string[]): Applique {
  const bete = laBete(get, uid);
  const applique = etats.flatMap((id) => poserLEtat(bete, id, 1, get().catalogue, { auteur: null }));
  set(touchActors(get()));
  return applique;
}

/** L'heure de trop de la bête `uid`, `heures` restant à courir avec elle : un État Exténué, puis son Test de Résistance.
 *  EDOC 043 l.11 */
function heureDeTrop(get: Get, set: Set, uid: string, heures: number): Suite {
  const applique = prendreLesEtats(get, set, uid, COND.extenue);
  const insert: BuiltCascadeStep[] = [];
  const bete = laBete(get, uid);
  pousseSi(insert, monoStep({
    id: `en-selle-${uid}-${heures}`, kind: 'rythmeEnSelle', icon: 'voyage/en-selle',
    label: stepDetail(t('step.auDelaDeLEndurance'), dataLabel(possessionLabel(possessionDeLaBete(get, uid), get().catalogue))),
    actor: bete, difficulty: 'intermediaire', ligne: { test: RESISTANCE_DE_LA_BETE, ciel: meteoDuLieu(get()).subi },
    stake: stakeRef('voyage', 'route-monture-poussee', undefined, get().catalogue),
    meta: { beteLiee: uid, hours: heures - 1 },
  }, get().catalogue));
  return { applique, insert };
}

/** La bête `uid` après une heure de trop : plus d'États Exténué que son Bonus d'Endurance, elle s'effondre ; sinon elle
 *  court les `heures` qui restent. EDOC 043 l.11 */
function suiteDeLHeure(get: Get, set: Set, uid: string, heures: number): Suite {
  const cat = get().catalogue;
  const possession = possessionDeLaBete(get, uid);
  if (stacks(laBete(get, uid), COND.extenue, cat) <= mountBE(profilDeRoute(laBete(get, uid), cat))) return heures > 0 ? heureDeTrop(get, set, uid, heures) : { applique: [], insert: [] };
  const applique = prendreLesEtats(get, set, uid, COND.sonne, COND.aTerre);
  const insert: BuiltCascadeStep[] = [];
  const bete = laBete(get, uid);
  pousseSi(insert, monoStep({
    id: `en-selle-${uid}-effondree`, kind: 'rythmeEnSelleEpuisement', icon: 'voyage/en-selle',
    label: stepDetail(t('step.effondrementDeLaMonture'), dataLabel(possessionLabel(possession, cat))),
    actor: bete, difficulty: 'intermediaire',
    ligne: { test: RESISTANCE_DE_LA_BETE, valeur: skillBaseValue(bete, RESISTANCE_DE_LA_BETE, cat), valeurEtrangere: true, ciel: meteoDuLieu(get()).subi },
    stake: stakeRef('voyage', 'route-monture-effondree', undefined, cat),
    meta: { beteLiee: uid },
  }, cat));
  return { applique, insert };
}

/** La fatigue du jour des `betes`, en selle ou attelées, à l'`allure` choisie, pour `heures` de route après `dejaFaites` le même jour : ce
 *  que prend chacune, forcée au-delà de l'allure que ses séquelles imposent, et sa première heure de trop.
 *  EDOC 043 l.7-11, l.32 ; #340 ; #6875 ; MyEdO/game#7478 */
export function fatigueDuJour(get: Get, set: Set, betes: readonly { profile: ProfilDeRoute; possession: PartyMount['possession'] }[], heures: number, allure: Allure, dejaFaites: number): Suite {
  const cat = get().catalogue;
  const suites = betes.flatMap((m): Suite[] => {
    const prises = sequellesPrisesAForcer(m, allure, cat).flatMap((id) => poserLaSequelle(get, set, possessionDeLaBete(get, m.possession.uid), id));
    const enTrop = heuresDeSurEndurance(m, heures, allure, dejaFaites, cat);
    return [{ applique: prises, insert: [] }, ...(enTrop > 0 ? [heureDeTrop(get, set, m.possession.uid, enTrop)] : [])];
  });
  return { applique: suites.flatMap((s) => s.applique), insert: suites.flatMap((s) => s.insert) };
}

/** Les bêtes que les héros valides du groupe emmènent avec eux. */
const betesMenees = (s: Pick<Jeu, 'party' | 'possessions'>): Bete[] =>
  s.party.filter((h) => !h.dead && !h.outOfRencontre).flatMap((h) => betesDuHeros(h, s.possessions));

/** Les séquelles de la bête `p` dont le forçage a un prix. EDOC 043 l.24 */
const sequellesAPrix = (p: Bete, cat: Catalogue) => sequellesDeLaBete(p, cat).filter((i) => i.mount?.siForcee?.price);

/** La bête `p` doit-elle le prix de ses séquelles pour un jour de route : forcée, ou emmenée avec sa cargaison ? EDOC 043 l.24 */
const obligee = (p: Bete, cat: Catalogue): boolean =>
  sequellesAPrix(p, cat).length > 0 && (!!p.forcage?.ordre || !!p.cargo?.some((lot) => lot.enc > 0));

/** Une bête du groupe allonge-t-elle d'une Étape (`etapeDePlus`) son trajet par Étapes, que nulle n'a encore allongé ? EDOC 043 l.24 */
function allongentLeTrajet(get: Get): boolean {
  const trajet = trajetDEtape(get(), 'groupe');
  return trajet?.etapes !== undefined && !trajet.etapeDesBetes
    && betesMenees(get()).some((p) => sequellesDeLaBete(p, get().catalogue).some((i) => i.mount?.etapeDePlus));
}

/** La bête `uid` paie le prix du jour de chacune de ses séquelles à prix, joué sur elle ; rien quand elle l'a payé ce jour.
 *  EDOC 043 l.24 ; MyEdO/game#7478 */
export function payerLePrixDuJour(get: Get, set: Set, uid: string): void {
  const jour = dayIndex(get().gameTime);
  const p = possessionDeLaBete(get, uid);
  const dues = sequellesAPrix(p, get().catalogue);
  if (!dues.length || p.forcage?.paye === jour) return;
  set((s) => ({ possessions: s.possessions.map((b) => (b.uid === uid && b.nature === 'bete' ? { ...b, forcage: { ...b.forcage, paye: jour } } : b)) }));
  for (const { label, mount } of dues) {
    const bete = laBete(get, uid);
    routeTriggeredTest(get, set, bete, bete, structuredClone(garanti(mount?.siForcee?.price, uid, 'prix de la bête forcée')), { idNeuf: get().forgerUnId, auteurId: null, label: dataLabel(label) });
  }
  journaliser(get, set, [], 'information', { extra: drainPendingLog(get, set) });
}

/** Ce que les bêtes blessées qu'on emmène coûtent au jour de route qui s'ouvre : le prix de celles qu'on oblige ce matin,
 *  puis l'Étape de plus du trajet ; aucune étape quand rien n'est dû. EDOC 043 l.24 ; MyEdO/game#7478 */
export function etapeDesBetesMenees(get: Get): BuiltCascadeStep[] {
  const cat = get().catalogue;
  const betesObligees = betesMenees(get()).filter((p) => obligee(p, cat)).map((p) => p.uid);
  if (!betesObligees.length && !allongentLeTrajet(get)) return [];
  return [coutureStep({ id: 'betes-menees', kind: 'rythmeEnSelleBete', icon: 'voyage/en-selle', label: t('step.betesMenees'), meta: { betesObligees } })];
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** EDOC 043 l.11 */
    rythmeEnSelle: (get, set, step) => {
      if (!step.result) return;
      const uid = garanti(step.meta?.beteLiee, step.id, 'bête en selle');
      const hours = Number(garanti(step.meta?.hours, step.id, 'heures à courir'));
      if (step.result.success) return suiteDeLHeure(get, set, uid, hours);
      const applique = prendreLesEtats(get, set, uid, COND.extenue);
      const insert: BuiltCascadeStep[] = [];
      pousseSi(insert, tableStep({
        id: `${step.id}-incident`, kind: 'rythmeEnSelleIncident', icon: 'voyage/en-selle',
        label: t('step.incidentDeMonte'), actorId: possessionDeLaBete(get, uid).ownerId, table: { tableId: INCIDENTS_DE_MONTE },
        stake: stakeRef('voyage', 'route-incident-de-monte', undefined, get().catalogue),
        meta: { beteLiee: uid, hours },
      }));
      return { applique, insert };
    },
    /** EDOC 043 l.13-39 */
    rythmeEnSelleIncident: (get, set, step, cavalier) => {
      const tiree = step.table?.result;
      if (!tiree || !cavalier) return;
      const cat = get().catalogue;
      const uid = garanti(step.meta?.beteLiee, step.id, 'bête en selle');
      const hours = Number(garanti(step.meta?.hours, step.id, 'heures à courir'));
      const bete = possessionDeLaBete(get, uid);
      const dejaSubies = lignesDesSequelles(bete, cat);
      const applique = poserLaSequelle(get, set, bete, tiree.id as Id<'incidentDeMonte'>);
      const suites = garanti(entreeDe('incidentsMonture', tiree.id, cat), tiree.id, 'Incident de monte').mount;
      if (suites?.notHealedByCare) return { applique: [...applique, ...detruireLaPossession(get, set, uid, { libelle: t('tf.abandonSurLaRoute') })] };
      if (suites?.preventsMount && applique.length) return { applique };
      if (!suites?.riderTest || bete.atteleeA !== undefined) {
        const suite = suiteDeLHeure(get, set, uid, hours);
        return { applique: [...applique, ...suite.applique], insert: suite.insert };
      }
      const { skill, characteristic, difficulty = DIFFICULTE_PAR_DEFAUT } = suites.riderTest.test;
      const test = designeGaranti({ skill, characteristic }, tiree.id);
      const malus: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
      verser(malus, ...dejaSubies);
      const insert: BuiltCascadeStep[] = [];
      pousseSi(insert, monoStep({
        id: `${step.id}-chute`, kind: 'rythmeEnSelleChute', icon: 'voyage/en-selle', label: t('step.resterEnSelle'),
        actor: cavalier, difficulty,
        ligne: { test, ciel: meteoDuLieu(get()).subi, surLaCible: malus.mods, surLeDR: malus.modsDR, ...(peutTenter(cavalier, test, cat) ? {} : { refus: refusNePeutTenter(cavalier, test) }) },
        stake: stakeRef('voyage', 'route-chute-de-selle', undefined, cat),
        meta: { beteLiee: uid, hours, chuteMetres: suites.riderTest.fallM },
      }, cat));
      return { applique, insert };
    },
    /** EDOC 043 l.32, l.39, l.45 */
    rythmeEnSelleChute: (get, set, step, cavalier) => {
      if (!step.result || !cavalier) return;
      const uid = garanti(step.meta?.beteLiee, step.id, 'bête en selle');
      if (!step.result.success) {
        ouvrirChute(get, set, cavalier, Number(garanti(step.meta?.chuteMetres, step.id, 'hauteur de la chute')));
        risquerLEtrier(get, set, cavalier, laBete(get, uid), { reussi: step.result.success, sl: step.result.sl }, get().travelPlan?.allure === 'pas');
      }
      const suite = suiteDeLHeure(get, set, uid, Number(garanti(step.meta?.hours, step.id, 'heures à courir')));
      if (step.result.success) return suite;
      // L'heure suivante attend, après la chute et l'étrier qui viennent de se pousser. EDOC 043 l.32, l.45
      suite.insert.forEach((etape) => pushStep(set, etape, revealPurpose('travelDay', false)));
      return { ...suite, insert: [] };
    },
    /** EDOC 043 l.24 */
    rythmeEnSelleBete: (get, set, step) => {
      const obligees = garanti(step.meta?.betesObligees, step.id, 'bêtes obligées') as string[];
      for (const p of betesMenees(get()).filter((b) => obligees.includes(b.uid))) payerLePrixDuJour(get, set, p.uid);
      if (!allongentLeTrajet(get)) return;
      ecrireLEtatDEtape(set, 'groupe', (e) => ({ ...e, etapeDesBetes: true }));
      const { lignes } = jouerLesOpsDuMonde(get, set, [{ op: 'etapes', n: 1 }], { label: step.label, referent: () => undefined, heros: () => get().party.map((h) => h.id) });
      return { applique: lignes };
    },
    /** EDOC 043 l.11 */
    rythmeEnSelleEpuisement: (get, set, step) => {
      if (!step.result || step.result.success) return;
      return { applique: detruireLaPossession(get, set, garanti(step.meta?.beteLiee, step.id, 'bête effondrée'), { libelle: t('tf.mortDEpuisement') }, { genre: 'effet', source: { kind: 'etat', id: COND.extenue } }) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tableDesIncidents],
} satisfies FragmentDeTables;
