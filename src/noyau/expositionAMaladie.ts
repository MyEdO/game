import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import {
  contractionDue,
  difficulteDeContraction,
  diseaseHasCapability,
  incubationDue,
  maladieDeclaree,
  sansEcheance,
  type Disease,
} from '../engine/disease';
import {
  cadenceDeContagion,
  exposerALaMaladie,
  exposeSesProches,
  sExposeAuJour,
  trierLesExpositions,
} from '../engine/expositionDeMaladie';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { easeDifficulty } from '../engine/tests';
import { garanti } from '../lib/garanti';
import type { ContagionSpec } from './contagion';
import type { Get, Set } from './flowTypes';
import { membresALaSceneDuGroupe, membresAuMemeLieu } from './lieuDeLaReserve';
import { actorIn, betesALEntretien } from './monde/combatants';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { porteursABord, type PorteurABord } from './conseilDeBord';
import { porteursDeMaladies, porteursDesBetes } from './shipCrew';
import type { Combatant } from '../engine/types';
import type { Jeu } from './etat';

interface Intervalle {
  debut: number;
  fin: number;
}

interface FenetreDExposition {
  porteurId: string;
  maladieId: string;
  fin: number;
  prochainTest: number;
}

export interface EtatDeContagion { fenetres: FenetreDExposition[] }

/** Des porteurs qui partagent un lieu. */
export type GroupeExpose = readonly Pick<PorteurABord, 'id' | 'porteur'>[];
type InclureIncubation = (porteurId: string, maladieId: string) => boolean;

/** Les vivants de `membres` à exposer, chacun sur sa copie en jeu. */
export const exposer = (s: Jeu, membres: readonly Combatant[]): GroupeExpose =>
  membres.map((h) => actorIn(s, h.id) ?? h).filter((h) => !h.dead).map((h) => ({ id: h.id, porteur: h }));

/** Ceux qui passent ensemble le pas d'horloge du groupe engagé : ses héros, ses bêtes, l'équipage quand le navire de campagne
 *  les porte, et la réserve logée à sa scène. LDB 20 l.199-200 ; MDG 75 l.7 ; MyEdO/game#5315 */
export function groupeAuMemeLieu(get: Get, set: Set): GroupeExpose {
  const { travelPlan, vessel } = get();
  const aBord = travelPlan?.sea != null || estLeNavireDeCampagne(travelPlan?.vehicle, vessel);
  return [
    ...porteursABord(get, set).filter(({ id }) => aBord || id !== WORLD_STEP_OWNER), ...porteursDesBetes(get, set),
    ...exposer(get(), membresALaSceneDuGroupe(get()).map(({ heros }) => heros)),
  ];
}

export const cleDeMaladieDeVoyage = (porteurId: string, maladieId: string): string => `${porteurId}|${maladieId}`;

/** L'incubation d'une maladie contractée sur la route par un voyageur du groupe ne s'achève pas avant l'arrivée ; celle de
 *  tout autre porteur suit l'horloge. EDOC 055 l.13 */
export function incubationPendantLeVoyage(get: Get): InclureIncubation | undefined {
  const { travelPlan: plan, party, catalogue } = get();
  if (!plan || plan.river || plan.sea || plan.air || !regle('voyage-etapes', catalogue)) return undefined;
  const auDepart = new Set(plan.diseasesAtStart);
  const voyageurs = new Set([...party, ...betesALEntretien(get())].map((c) => c.id));
  return (porteurId, maladieId) => !voyageurs.has(porteurId) || auDepart.has(cleDeMaladieDeVoyage(porteurId, maladieId));
}

/** La maladie `id` passe-t-elle par contact : elle se transmet dès l'infection, incubation comprise, et une vie commune
 *  reprise avant son prochain Test n'en ouvre pas un autre ; celle d'un symptôme contagieux attend d'être déclarée et en ouvre
 *  un. LDB 20 l.12, l.200 ; MSR 53 l.21 ; EDO 81 l.13 */
const passeParContact = (id: string, cat: Catalogue): boolean => !!entreeDe('maladies', id, cat)?.contagionParContact;

/** La période de `debut` à `fin` où `maladie` est contagieuse, lue de la minute jusqu'où elle a vécu. LDB 20 l.12-13, l.200 ;
 *  MSR 53 l.21 */
function periodeContagieuse(maladie: Disease, debut: number, fin: number, cat: Catalogue): Intervalle {
  const vecue = maladie.vecueJusqua ?? debut;
  const declaree = maladieDeclaree(maladie);
  const debutContagieux = declaree ? vecue : vecue + maladie.minutesLeft;
  const desLInfection = passeParContact(maladie.id, cat);
  const duree = declaree ? maladie.minutesLeft : maladie.durationMinutes;
  const attendLeCycle = maladie.tempsDus || maladie.endTestPending || maladie.persistDifficulty
    || sansEcheance(maladie) || (maladie.fin !== 'echeance' && (diseaseHasCapability(maladie, 'persistentActive', cat) || entreeDe('maladies', maladie.id, cat)?.dureeAuFrais));
  return { debut: desLInfection ? debut : Math.max(debut, debutContagieux), fin: attendLeCycle ? fin : Math.min(fin, debutContagieux + duree) };
}

interface ContactExpose {
  porteurId: string;
  maladieId: string;
  /** Les minutes de contact qui valent un Test (`cadenceDeContagion`). */
  cadence: number;
  /** Son prochain Test survit à une séparation (`contagionParContact`). MSR 53 l.21 */
  survit: boolean;
  intervalles: Intervalle[];
  precedente?: FenetreDExposition;
}

function contactsDuPas(
  groupes: readonly GroupeExpose[],
  debut: number,
  fin: number,
  inclureIncubation: InclureIncubation | undefined,
  precedentes: readonly FenetreDExposition[],
  cat: Catalogue,
): ContactExpose[] {
  const contacts = new Map<string, ContactExpose>();
  for (const groupe of groupes) {
    for (const source of groupe) {
      for (const maladie of source.porteur.diseases ?? []) {
        const cadence = cadenceDeContagion(maladie, cat);
        if (cadence === undefined) continue;
        const survit = passeParContact(maladie.id, cat);
        // LDB 20 l.12, l.200 ; EDOC 055 l.13
        const seDeclare = maladieDeclaree(maladie) || (inclureIncubation?.(source.id, maladie.id) !== false && !incubationDue(maladie));
        if (!survit && !seDeclare) continue;
        // MDG 75 l.7
        const exposes = survit ? groupe.filter(({ id }) => id !== WORLD_STEP_OWNER) : groupe;
        if (!exposes.includes(source)) continue;
        const intervalle = periodeContagieuse(maladie, debut, fin, cat);
        if (intervalle.debut >= intervalle.fin) continue;
        for (const cible of exposes) {
          if (cible.id === source.id || !contractionDue(cible.porteur, maladie.id, cat)) continue;
          const cle = cleDeMaladieDeVoyage(cible.id, maladie.id);
          const contact = contacts.get(cle) ?? {
            porteurId: cible.id, maladieId: maladie.id, cadence, survit, intervalles: [],
            precedente: precedentes.find((e) => e.porteurId === cible.id && e.maladieId === maladie.id),
          };
          contacts.set(cle, { ...contact, cadence: Math.min(contact.cadence, cadence), intervalles: [...contact.intervalles, intervalle] });
        }
      }
    }
  }
  return [...contacts.values()].map((contact) => ({ ...contact, intervalles: joindreLesIntervalles(contact.intervalles) }));
}

function joindreLesIntervalles(intervalles: Intervalle[]): Intervalle[] {
  const joints: Intervalle[] = [];
  for (const { debut, fin } of intervalles.sort((a, b) => a.debut - b.debut)) {
    const dernier = joints[joints.length - 1];
    if (dernier && debut <= dernier.fin) dernier.fin = Math.max(dernier.fin, fin);
    else joints.push({ debut, fin });
  }
  return joints;
}

type SuiviDuContact = Pick<FenetreDExposition, 'fin' | 'prochainTest'>;
const PREMIER_CONTACT: SuiviDuContact = { fin: -Infinity, prochainTest: -Infinity };

/** La minute du prochain Test d'un contact qui commence, ou se poursuit, à `debut`. LDB 20 l.200 ; MSR 53 l.21 */
const prochainTestA = ({ survit }: ContactExpose, debut: number, { fin, prochainTest }: SuiviDuContact): number =>
  (survit || debut <= fin ? Math.max(prochainTest, debut) : debut);

/** LDB 20 l.200 */
function borneAvantLeProchainTest(contacts: readonly ContactExpose[], debut: number, fin: number): number {
  for (const contact of contacts) {
    for (const intervalle of contact.intervalles) {
      const prochainTest = prochainTestA(contact, intervalle.debut, contact.precedente ?? PREMIER_CONTACT);
      if (prochainTest >= intervalle.fin) continue;
      fin = Math.min(fin, prochainTest === debut ? debut + contact.cadence : prochainTest);
    }
  }
  return fin;
}

/** LDB 20 l.200 */
function compterLesTests(contact: ContactExpose, intervalles: readonly Intervalle[], suivi: SuiviDuContact, finDuPas: number): SuiviDuContact & { nombre: number } {
  let { fin, prochainTest } = suivi;
  let nombre = 0;
  for (const intervalle of intervalles) {
    if (intervalle.debut >= finDuPas) break;
    prochainTest = prochainTestA(contact, intervalle.debut, { fin, prochainTest });
    fin = Math.min(intervalle.fin, finDuPas);
    const nouveaux = Math.max(0, Math.ceil((fin - prochainTest) / contact.cadence));
    nombre += nouveaux;
    prochainTest += nouveaux * contact.cadence;
  }
  return { nombre, fin, prochainTest };
}

/** Une maladie qui se teste à la fin du jour (`sExposeAuJour`) attend-elle minuit chez quelqu'un que l'horloge suit : il la porte,
 *  ou il y a été exposé ? LRCC 65 l.59 */
export const attendLaFinDuJour = (get: Get, set: Set): boolean => porteursDeMaladies(get, set).some(({ porteur }) =>
  porteur.diseases?.some((dz) => sExposeAuJour(dz.id, get().catalogue)) || (porteur as Partial<Combatant>).diseaseExposure?.some((e) => sExposeAuJour(e.disease, get().catalogue)));

/** Les Tests de Contraction que doit la fin de chaque jour franchi de `debut` à `fin`, un par maladie, à la source la plus dure de
 *  ce jour : les expositions que chacun a retenues (`Combatant.diseaseExposure`), et la vie partagée avec un malade parmi `groupes`.
 *  Celles du jour entamé restent retenues. LRCC 65 l.59-66 */
function testsDeFinDeJour(get: Get, set: Set, groupes: readonly GroupeExpose[], debut: number, fin: number): ContagionSpec[] {
  const { catalogue: cat } = get();
  const tests: ContagionSpec[] = [];
  for (const { id, porteur, ecrire } of porteursDeMaladies(get, set)) {
    if (!('characteristics' in porteur)) continue;
    const c = porteur as Combatant;
    const malades = groupes.filter((groupe) => groupe.some((membre) => membre.id === id))
      .flatMap((groupe) => groupe.filter((membre) => membre.id !== id).flatMap(({ porteur: p }) => (p.diseases ?? []).flatMap((dz) => exposeSesProches(dz, cat) ?? [])));
    const { dues, duJour } = trierLesExpositions(c.diseaseExposure, cat);
    if (!malades.length && !duJour) continue;
    const avecLesMalades = (retenues: typeof duJour) => malades.reduce((liste, o) => exposerALaMaladie(liste, o), retenues ?? []);
    let retenues = duJour;
    for (let jour = dayIndex(debut); (jour + 1) * MINUTES_PER_DAY <= fin; jour++) {
      if (regle('maladie-mode', cat) !== 'off') {
        for (const { disease, difficultyShift } of avecLesMalades(retenues)) {
          const retenue = retenues?.some((e) => e.disease === disease) ? { retenue: true as const } : {};
          if (!contractionDue(c, disease, cat, !!retenue.retenue)) continue;
          tests.push({ porteurId: id, diseaseName: disease, difficulty: easeDifficulty(difficulteDeContraction(disease, c, cat), difficultyShift ?? 0), nombre: 1, jour, ...retenue });
        }
      }
      retenues = undefined;
    }
    const restent = [...dues, ...(fin % MINUTES_PER_DAY ? avecLesMalades(retenues) : retenues ?? [])];
    c.diseaseExposure = restent.length ? restent : undefined;
    ecrire();
  }
  return tests;
}

/** À appeler au début du segment, avec les groupes de l'appelant qui y partagent le même espace ; ceux de la réserve
 *  (`membresAuMemeLieu`) s'y ajoutent, sans borner le pas. LDB 20 l.200 ; MDG 75 l.7 ; MyEdO/game#5315 */
function preparerLePasDExposition(
  get: Get,
  set: Set,
  minutes: number,
  groupes: readonly GroupeExpose[],
  inclureIncubation: InclureIncubation | undefined,
  aLHeure: boolean,
): { minutes: number; tests: ContagionSpec[] } {
  if (minutes <= 0) return { minutes: 0, tests: [] };
  const etat = get();
  const { gameTime: debut, etatDeContagion: precedent, catalogue } = etat;
  const finMax = debut + minutes;
  const places = new Set(groupes.flatMap((groupe) => groupe.map(({ id }) => id)));
  const deLaReserve = membresAuMemeLieu(etat).map((membres) => exposer(etat, membres.filter((h) => !places.has(h.id))));
  const ensemble = regle('maladie-mode', catalogue) !== 'off' ? [...groupes, ...deLaReserve] : [];
  const contacts = contactsDuPas(ensemble, debut, finMax, inclureIncubation, precedent.fenetres, catalogue);
  const fin = aLHeure ? borneAvantLeProchainTest(contacts.filter(({ porteurId }) => places.has(porteurId)), debut, finMax) : finMax;
  const poursuivis = new Set(contacts.map(({ porteurId, maladieId }) => cleDeMaladieDeVoyage(porteurId, maladieId)));
  const fenetres = precedent.fenetres.filter(({ porteurId, maladieId, prochainTest }) =>
    prochainTest > fin && passeParContact(maladieId, catalogue) && !poursuivis.has(cleDeMaladieDeVoyage(porteurId, maladieId)));
  const porteurs = new Map(ensemble.flatMap((groupe) => groupe.map(({ id, porteur }) => [id, porteur] as const)));
  const tests = testsDeFinDeJour(get, set, ensemble, debut, fin);
  for (const contact of contacts) {
    const { porteurId, maladieId, survit } = contact;
    // Les Tests se comptent par jour : une protection ne couvre que le sien. CRB 039 l.29, l.201 ; LDB 09 l.265
    let suivi = contact.precedente ?? PREMIER_CONTACT;
    for (let jour = dayIndex(debut); jour * MINUTES_PER_DAY < fin; jour++) {
      const minuit = jour * MINUTES_PER_DAY;
      const intervalles = contact.intervalles.filter((i) => i.fin > minuit).map((i) => ({ debut: Math.max(i.debut, minuit), fin: i.fin }));
      const { nombre, ...suite } = compterLesTests(contact, intervalles, suivi, Math.min(fin, minuit + MINUTES_PER_DAY));
      suivi = suite;
      if (nombre > 0) tests.push({ porteurId, diseaseName: maladieId, difficulty: difficulteDeContraction(maladieId, garanti(porteurs.get(porteurId), porteurId, 'porteur exposé'), catalogue), nombre, jour });
    }
    if (suivi.fin === fin || (survit && suivi.prochainTest > fin)) fenetres.push({ porteurId, maladieId, fin: suivi.fin, prochainTest: suivi.prochainTest });
  }
  if (precedent.fenetres.length || fenetres.length) set({ etatDeContagion: { fenetres } });
  return { minutes: fin - debut, tests };
}

/** À appeler au début du segment, avec les groupes qui y partagent le même espace. LDB 20 l.200 ; MDG 75 l.7 */
export function calculerLesTestsDExposition(
  get: Get, set: Set, minutes: number, groupes: readonly GroupeExpose[], inclureIncubation?: InclureIncubation,
): ContagionSpec[] {
  return preparerLePasDExposition(get, set, minutes, groupes, inclureIncubation, false).tests;
}

/** Les Tests du pas sont dus à son début. Le prochain Test ouvre le pas suivant. LDB 20 l.200 */
export function calculerLePasDExposition(
  get: Get, set: Set, minutes: number, groupes: readonly GroupeExpose[],
): { minutes: number; tests: ContagionSpec[] } {
  return preparerLePasDExposition(get, set, minutes, groupes, undefined, true);
}
