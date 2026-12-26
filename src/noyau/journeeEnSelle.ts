/** LA JOURNÉE DES BÊTES, en selle ou attelées à un véhicule possédé : celles poussées au-delà de leur endurance et leurs Incidents de monte. EDOC 07 l.142-174 ; #6408 */
import { meteoDuLieu } from './meteoDuLieu';
import type { Id } from '../data/schemas/grammaire/ref';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { COND, poserLEtat, stacks } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { heuresDeSurEndurance, ligneDeLaSequelle, mountBE, profilDeRoute, type Allure, type PartyMount, type ProfilDeRoute } from '../engine/mountTravel';
import { possessionLabel, type Possession } from '../engine/possession';
import { peutTenter, refusNePeutTenter, skillBaseValue } from '../engine/skills';
import { findTableEntry } from '../engine/tables';
import { mountIncidentDie } from '../engine/travelTables';
import { DIFFICULTE_PAR_DEFAUT, verser, type Combatant, type ModificateursDuTest } from '../engine/types';
import { RESISTANCE_DE_LA_BETE } from '../engine/vehicle';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { TableStepDef } from './cascade';
import { risquerLEtrier } from './combat/etrier';
import { ouvrirChute } from './combatEffects';
import { touchActors } from './combatOrParty';
import type { Get, Set } from './flowTypes';
import { poserLaSequelle } from './incidentsDeBetes';
import { designeGaranti } from './ligneDeJet';
import { porteurParId } from './monde/combatants';
import { detruireLaPossession } from './possessionsFlow';
import { monoStep, pousseSi, stepDetail, tableStep } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['rythmeEnSelle', 'rythmeEnSelleIncident', 'rythmeEnSelleChute', 'rythmeEnSelleEpuisement'] as const;

/** L'id de la table des Incidents de monte. EDOC 07 l.148-155 */
const INCIDENTS_DE_MONTE = 'incidents-monte';

/** Ce qu'une étape ou une heure applique, et les étapes qui la suivent. */
interface Suite { applique: Applique; insert: BuiltCascadeStep[] }

/** La table tirable des Incidents de monte du catalogue lu. EDOC 07 l.148-155 */
const tableDesIncidents = memoParIdentite((cat: Catalogue) => {
  const rangees = collectionDuCatalogue('incidentsMonture', cat);
  return new Map<string, TableStepDef>(rangees.length ? [[INCIDENTS_DE_MONTE, {
    label: t('step.incidentDeMonte'), die: mountIncidentDie(cat),
    rows: rangees.map(({ id, min, max }) => ({ id, min, max })),
    lines: (die) => [dataLabel(findTableEntry(rangees, die).label)],
  }]] : []);
});

/** La bête `uid` du registre, encore en vie. */
function possessionDeLaBete(get: Get, uid: string): Possession & { nature: 'bete' } {
  return garanti(get().possessions.find((p): p is Possession & { nature: 'bete' } => p.uid === uid && p.nature === 'bete' && !p.destroyed), uid, 'bête en selle');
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
 *  EDOC 07 l.146 */
function heureDeTrop(get: Get, set: Set, uid: string, heures: number): Suite {
  const applique = prendreLesEtats(get, set, uid, COND.extenue);
  const insert: BuiltCascadeStep[] = [];
  const bete = laBete(get, uid);
  pousseSi(insert, monoStep({
    id: `en-selle-${uid}-${heures}`, kind: 'rythmeEnSelle', icon: 'voyage/en-selle',
    label: stepDetail(t('step.auDelaDeLEndurance'), dataLabel(possessionLabel(possessionDeLaBete(get, uid), get().catalogue))),
    actor: bete, difficulty: 'intermediaire', ligne: { test: RESISTANCE_DE_LA_BETE, temps: meteoDuLieu(get()).subi },
    stake: stakeRef('voyage', 'route-monture-poussee', undefined, get().catalogue),
    meta: { beteLiee: uid, hours: heures - 1 },
  }, get().catalogue));
  return { applique, insert };
}

/** La bête `uid` après une heure de trop : plus d'États Exténué que son Bonus d'Endurance, elle s'effondre ; sinon elle
 *  court les `heures` qui restent. EDOC 07 l.146 */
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
    ligne: { test: RESISTANCE_DE_LA_BETE, valeur: skillBaseValue(bete, RESISTANCE_DE_LA_BETE, cat), valeurEtrangere: true, temps: meteoDuLieu(get()).subi },
    stake: stakeRef('voyage', 'route-monture-effondree', undefined, cat),
    meta: { beteLiee: uid },
  }, cat));
  return { applique, insert };
}

/** La fatigue du jour des `betes`, en selle ou attelées, à l'`allure` choisie, pour `heures` de route après `dejaFaites` le même jour : la
 *  première heure de trop de chacune. EDOC 07 l.142-146 ; #340 ; #6875 */
export function fatigueDuJour(get: Get, set: Set, betes: readonly { profile: ProfilDeRoute; possession: PartyMount['possession'] }[], heures: number, allure: Allure, dejaFaites: number): Suite {
  const cat = get().catalogue;
  const suites = betes.flatMap((m) => {
    const enTrop = heuresDeSurEndurance(m, heures, allure, dejaFaites, cat);
    return enTrop > 0 ? [heureDeTrop(get, set, m.possession.uid, enTrop)] : [];
  });
  return { applique: suites.flatMap((s) => s.applique), insert: suites.flatMap((s) => s.insert) };
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** EDOC 07 l.146 */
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
    /** EDOC 07 l.148-174 */
    rythmeEnSelleIncident: (get, set, step, cavalier) => {
      const tiree = step.table?.result;
      if (!tiree || !cavalier) return;
      const cat = get().catalogue;
      const uid = garanti(step.meta?.beteLiee, step.id, 'bête en selle');
      const hours = Number(garanti(step.meta?.hours, step.id, 'heures à courir'));
      const bete = possessionDeLaBete(get, uid);
      const dejaSubie = ligneDeLaSequelle(bete.mountInjury, cat);
      const applique = poserLaSequelle(get, set, bete, tiree.id as Id<'incidentDeMonte'>);
      const suites = garanti(entreeDe('incidentsMonture', tiree.id, cat), tiree.id, 'Incident de monte').mount;
      if (suites?.notHealedByCare) return { applique: [...applique, ...detruireLaPossession(get, set, uid, { libelle: t('tf.abandonSurLaRoute') })] };
      if (suites?.preventsMount) return { applique };
      if (!suites?.riderTest || bete.atteleeA !== undefined) {
        const suite = suiteDeLHeure(get, set, uid, hours);
        return { applique: [...applique, ...suite.applique], insert: suite.insert };
      }
      const { skill, characteristic, difficulty = DIFFICULTE_PAR_DEFAUT } = suites.riderTest.test;
      const test = designeGaranti({ skill, characteristic }, tiree.id);
      const malus: ModificateursDuTest = { mods: [], modsDR: [], sources: [] };
      verser(malus, dejaSubie);
      const insert: BuiltCascadeStep[] = [];
      pousseSi(insert, monoStep({
        id: `${step.id}-chute`, kind: 'rythmeEnSelleChute', icon: 'voyage/en-selle', label: t('step.resterEnSelle'),
        actor: cavalier, difficulty,
        ligne: { test, temps: meteoDuLieu(get()).subi, surLaCible: malus.mods, surLeDR: malus.modsDR, ...(peutTenter(cavalier, test, cat) ? {} : { refus: refusNePeutTenter(cavalier, test) }) },
        stake: stakeRef('voyage', 'route-chute-de-selle', undefined, cat),
        meta: { beteLiee: uid, hours, chuteMetres: suites.riderTest.fallM },
      }, cat));
      return { applique, insert };
    },
    /** EDOC 07 l.167, l.174, l.180 */
    rythmeEnSelleChute: (get, set, step, cavalier) => {
      if (!step.result || !cavalier) return;
      const uid = garanti(step.meta?.beteLiee, step.id, 'bête en selle');
      if (!step.result.success) {
        ouvrirChute(get, set, cavalier, Number(garanti(step.meta?.chuteMetres, step.id, 'hauteur de la chute')));
        risquerLEtrier(get, set, cavalier, laBete(get, uid), { reussi: step.result.success, sl: step.result.sl }, get().travelPlan?.allure === 'pas');
      }
      return suiteDeLHeure(get, set, uid, Number(garanti(step.meta?.hours, step.id, 'heures à courir')));
    },
    /** EDOC 07 l.146 */
    rythmeEnSelleEpuisement: (get, set, step) => {
      if (!step.result || step.result.success) return;
      return { applique: detruireLaPossession(get, set, garanti(step.meta?.beteLiee, step.id, 'bête effondrée'), { libelle: t('tf.mortDEpuisement') }, { genre: 'effet', source: { kind: 'etat', id: COND.extenue } }) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tableDesIncidents],
} satisfies FragmentDeTables;
