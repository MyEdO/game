import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { difficulteDeContraction, expositionDue, diseaseHasCapability, incubationDue, maladieDeclaree, sansEcheance, type Disease } from '../engine/disease';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import type { ContagionSpec } from './contagion';
import type { Get, Set } from './flowTypes';
import { betesALEntretien } from './monde/combatants';
import type { PorteurABord } from './shipCrew';

interface Intervalle {
  debut: number;
  fin: number;
}

interface FenetreDExposition {
  porteurId: string;
  maladieId: string;
  fin: number;
  prochaineHeure: number;
}

export interface EtatDeContagion { fenetres: FenetreDExposition[] }

type GroupeExpose = readonly Pick<PorteurABord, 'id' | 'porteur'>[];
type InclureIncubation = (porteurId: string, maladieId: string) => boolean;

export const cleDeMaladieDeVoyage = (porteurId: string, maladieId: string): string => `${porteurId}|${maladieId}`;

/** L'incubation d'une maladie contractée sur la route par un voyageur du groupe ne s'achève pas avant l'arrivée ; celle de
 *  tout autre porteur suit l'horloge. EDOC 09 l.21 */
export function incubationPendantLeVoyage(get: Get): InclureIncubation | undefined {
  const { travelPlan: plan, party, catalogue } = get();
  if (!plan?.diseasesAtStart || plan.river || plan.sea || !regle('voyage-etapes', catalogue)) return undefined;
  const auDepart = new Set(plan.diseasesAtStart);
  const voyageurs = new Set([...party, ...betesALEntretien(get())].map((c) => c.id));
  return (porteurId, maladieId) => !voyageurs.has(porteurId) || auDepart.has(cleDeMaladieDeVoyage(porteurId, maladieId));
}

/** La période de `debut` à `fin` où `maladie` est contagieuse, lue de la minute jusqu'où elle a vécu. LDB 20 l.12-13, l.206 */
function periodeContagieuse(maladie: Disease, debut: number, fin: number, cat: Catalogue): Intervalle {
  const vecue = maladie.vecueJusqua ?? debut;
  const declaree = maladieDeclaree(maladie);
  const debutContagieux = declaree ? vecue : vecue + maladie.minutesLeft;
  const duree = declaree ? maladie.minutesLeft : maladie.durationMinutes;
  const attendLeCycle = maladie.tempsDus || maladie.endTestPending || maladie.persistDifficulty
    || sansEcheance(maladie) || (maladie.fin !== 'echeance' && (diseaseHasCapability(maladie, 'persistentActive', cat) || entreeDe('maladies', maladie.id, cat)?.dureeAuFrais));
  return { debut: Math.max(debut, debutContagieux), fin: attendLeCycle ? fin : Math.min(fin, debutContagieux + duree) };
}

function intervallesParPorteur(
  groupes: readonly GroupeExpose[],
  debut: number,
  fin: number,
  inclureIncubation: InclureIncubation | undefined,
  cat: Catalogue,
) {
  const porteurs = new Map<string, Map<string, Intervalle[]>>();
  for (const groupe of groupes) {
    for (const source of groupe) {
      for (const maladie of source.porteur.diseases ?? []) {
        const expose = maladieDeclaree(maladie) || inclureIncubation?.(source.id, maladie.id) !== false;
        if (!expose || !diseaseHasCapability(maladie, 'contagious', cat) || incubationDue(maladie)) continue;
        const intervalle = periodeContagieuse(maladie, debut, fin, cat);
        if (intervalle.debut >= intervalle.fin) continue;
        for (const cible of groupe) {
          if (cible.id === source.id || !expositionDue(cible.porteur, maladie.id, dayIndex(debut), cat)) continue;
          const maladies = porteurs.get(cible.id) ?? new Map<string, Intervalle[]>();
          const intervalles = maladies.get(maladie.id) ?? [];
          intervalles.push(intervalle);
          maladies.set(maladie.id, intervalles);
          porteurs.set(cible.id, maladies);
        }
      }
    }
  }
  return porteurs;
}

const MINUTES_PAR_HEURE = 60;

function joindreLesIntervalles(intervalles: Intervalle[]): Intervalle[] {
  const joints: Intervalle[] = [];
  for (const { debut, fin } of intervalles.sort((a, b) => a.debut - b.debut)) {
    const dernier = joints[joints.length - 1];
    if (dernier && debut <= dernier.fin) dernier.fin = Math.max(dernier.fin, fin);
    else joints.push({ debut, fin });
  }
  return joints;
}

interface ContactExpose {
  porteurId: string;
  maladieId: string;
  intervalles: Intervalle[];
  precedente?: FenetreDExposition;
}

/** LDB 20 l.206 */
function borneAvantLeProchainTest(contacts: readonly ContactExpose[], debut: number, fin: number): number {
  for (const { intervalles, precedente } of contacts) {
    for (const intervalle of intervalles) {
      const prochaineHeure = intervalle.debut === debut ? (precedente?.prochaineHeure ?? debut) : intervalle.debut;
      if (prochaineHeure >= intervalle.fin) continue;
      const borne = prochaineHeure === debut ? debut + MINUTES_PAR_HEURE : prochaineHeure;
      fin = Math.min(fin, borne);
    }
  }
  return fin;
}

/** LDB 20 l.206 */
function compterLesHeures({ intervalles, precedente }: ContactExpose, finDuPas: number) {
  let fin = precedente?.fin ?? -Infinity;
  let prochaineHeure = precedente?.prochaineHeure ?? -Infinity;
  let nombre = 0;
  for (const intervalle of intervalles) {
    if (intervalle.debut >= finDuPas) break;
    if (intervalle.debut > fin) prochaineHeure = intervalle.debut;
    fin = Math.min(intervalle.fin, finDuPas);
    const nouvelles = Math.max(0, Math.ceil((fin - prochaineHeure) / MINUTES_PAR_HEURE));
    nombre += nouvelles;
    prochaineHeure += nouvelles * MINUTES_PAR_HEURE;
  }
  return { nombre, fin, prochaineHeure };
}

/** À appeler au début du segment, avec les groupes qui y partagent le même espace. LDB 20 l.206 ; MDG 14 l.208 */
function preparerLePasDExposition(
  get: Get,
  set: Set,
  minutes: number,
  groupes: readonly GroupeExpose[],
  inclureIncubation: InclureIncubation | undefined,
  aLHeure: boolean,
): { minutes: number; tests: ContagionSpec[] } {
  if (minutes <= 0) return { minutes: 0, tests: [] };
  const { gameTime: debut, etatDeContagion: precedent, catalogue } = get();
  const finMax = debut + minutes;
  const active = regle('maladie-mode', catalogue) !== 'off';
  const ensemble = active ? groupes : [];
  const contacts: ContactExpose[] = [];
  for (const [porteurId, maladies] of intervallesParPorteur(ensemble, debut, finMax, inclureIncubation, catalogue)) {
    for (const [maladieId, intervalles] of maladies) contacts.push({
      porteurId, maladieId, intervalles: joindreLesIntervalles(intervalles),
      precedente: precedent.fenetres.find((e) => e.porteurId === porteurId && e.maladieId === maladieId && e.fin === debut),
    });
  }
  const fin = aLHeure ? borneAvantLeProchainTest(contacts, debut, finMax) : finMax;
  const fenetres: FenetreDExposition[] = [];
  const tests: ContagionSpec[] = [];
  for (const contact of contacts) {
    const { porteurId, maladieId } = contact;
    // Les heures se comptent par jour : une protection ne couvre que le sien. CRB 039 l.29, l.201 ; LDB 09 l.265
    let bilan = { nombre: 0, fin: contact.precedente?.fin ?? -Infinity, prochaineHeure: contact.precedente?.prochaineHeure ?? -Infinity };
    for (let jour = dayIndex(debut); jour * MINUTES_PER_DAY < fin; jour++) {
      const minuit = jour * MINUTES_PER_DAY;
      bilan = compterLesHeures({
        ...contact,
        intervalles: contact.intervalles.filter((i) => i.fin > minuit).map((i) => ({ debut: Math.max(i.debut, minuit), fin: i.fin })),
        precedente: { porteurId, maladieId, fin: bilan.fin, prochaineHeure: bilan.prochaineHeure },
      }, Math.min(fin, minuit + MINUTES_PER_DAY));
      if (bilan.nombre > 0) tests.push({
        porteurId,
        diseaseName: maladieId,
        difficulty: difficulteDeContraction(maladieId, catalogue),
        nombre: bilan.nombre,
        jour,
      });
    }
    if (bilan.fin === fin) fenetres.push({ porteurId, maladieId, fin, prochaineHeure: bilan.prochaineHeure });
  }
  if (precedent.fenetres.length || fenetres.length) set({ etatDeContagion: { fenetres } });
  return { minutes: fin - debut, tests };
}

/** À appeler au début du segment, avec les groupes qui y partagent le même espace. LDB 20 l.206 ; MDG 14 l.208 */
export function calculerLesTestsDExposition(
  get: Get, set: Set, minutes: number, groupes: readonly GroupeExpose[], inclureIncubation?: InclureIncubation,
): ContagionSpec[] {
  return preparerLePasDExposition(get, set, minutes, groupes, inclureIncubation, false).tests;
}

/** Les Tests du pas sont dus à son début. La prochaine heure ouvre le pas suivant. LDB 20 l.206 */
export function calculerLePasDExposition(
  get: Get, set: Set, minutes: number, groupes: readonly GroupeExpose[],
): { minutes: number; tests: ContagionSpec[] } {
  return preparerLePasDExposition(get, set, minutes, groupes, undefined, true);
}
