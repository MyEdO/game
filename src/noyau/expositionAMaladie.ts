import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { difficulteDeContraction, expositionDue, diseaseHasCapability, incubationDue, maladieDeclaree, type Disease } from '../engine/disease';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { garanti } from '../lib/garanti';
import type { ContagionSpec } from './contagion';
import type { Get, Set } from './flowTypes';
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

interface PhaseObservee {
  porteurId: string;
  maladieId: string;
  origine: number;
  phase: Disease['phase'];
  minutesLeft: number;
  durationMinutes: number;
  infectedMinutes: number;
}

export interface EtatDeContagion {
  fenetres: FenetreDExposition[];
  sources: PhaseObservee[];
}

type GroupeExpose = readonly Pick<PorteurABord, 'id' | 'porteur'>[];
type InclureIncubation = (porteurId: string, maladieId: string) => boolean;

export const cleDeMaladieDeVoyage = (porteurId: string, maladieId: string): string => `${porteurId}|${maladieId}`;

/** EDOC 09 l.21 */
export function incubationPendantLeVoyage(get: Get): InclureIncubation | undefined {
  const { travelPlan: plan, catalogue } = get();
  if (!plan?.diseasesAtStart || plan.river || plan.sea || plan.air || !regle('voyage-etapes', catalogue)) return undefined;
  const auDepart = new Set(plan.diseasesAtStart);
  return (porteurId, maladieId) => auDepart.has(cleDeMaladieDeVoyage(porteurId, maladieId));
}

/** Le début de la phase de `maladie`, gardé d'une observation à l'autre tant que son décompte est le même, Durée allongée
 *  ou non. LDB 20 l.12-13 */
function origineDeLaPhase(precedente: PhaseObservee | undefined, maladie: Disease, maintenant: number): number {
  if (!precedente) return maintenant;
  const minutesEcoulees = (maladie.infectedMinutes ?? 0) - precedente.infectedMinutes;
  // LDB 20 l.200 ; EDOC 08 l.92
  const allonge = maladie.durationMinutes - precedente.durationMinutes;
  const minutesDecomptees = precedente.minutesLeft - maladie.minutesLeft + (maladieDeclaree(maladie) ? allonge : 0);
  const memeDecompte = precedente.phase === maladie.phase && allonge >= 0 && minutesEcoulees >= 0 && minutesDecomptees === minutesEcoulees;
  if (memeDecompte) {
    const derniereOriginePossible = Math.max(maintenant, precedente.origine);
    return Math.min(derniereOriginePossible, precedente.origine + minutesEcoulees);
  }
  if (precedente.phase === 'incubation' && maladieDeclaree(maladie) && minutesEcoulees >= precedente.minutesLeft) {
    const eclosion = precedente.origine + precedente.minutesLeft;
    const dureeDecomptee = Math.max(0, maladie.durationMinutes - maladie.minutesLeft);
    return eclosion + dureeDecomptee;
  }
  return maintenant;
}

function releverLesSources(
  groupes: readonly GroupeExpose[],
  precedentes: readonly PhaseObservee[],
  debut: number,
  inclureIncubation: InclureIncubation | undefined,
  cat: Catalogue,
) {
  const presentes = new Map(groupes.flatMap((groupe) => groupe.map(({ id, porteur }) => [id, porteur] as const)));
  const observations = new Map(precedentes.map((source) => [cleDeMaladieDeVoyage(source.porteurId, source.maladieId), source]));
  const peutExposer = (phase: Disease['phase'], porteurId: string, maladieId: string) =>
    phase === 'active' || inclureIncubation?.(porteurId, maladieId) !== false;
  const sources = new Map([...observations].filter(([, { phase, porteurId, maladieId }]) =>
    !presentes.has(porteurId) && peutExposer(phase, porteurId, maladieId)));
  for (const [porteurId, porteur] of presentes) {
    for (const maladie of porteur.diseases ?? []) {
      const { id: maladieId, phase, minutesLeft, durationMinutes, infectedMinutes = 0 } = maladie;
      if (!diseaseHasCapability(maladie, 'contagious', cat) || !peutExposer(phase, porteurId, maladieId) || incubationDue(maladie)) continue;
      const cle = cleDeMaladieDeVoyage(porteurId, maladieId);
      const origine = origineDeLaPhase(observations.get(cle), maladie, debut);
      sources.set(cle, { porteurId, maladieId, origine, phase, minutesLeft, durationMinutes, infectedMinutes });
    }
  }
  return sources;
}

/** LDB 20 l.12-13, l.206 */
function periodeContagieuse(maladie: Disease, origine: number, debut: number, fin: number, cat: Catalogue): Intervalle {
  const declaree = maladieDeclaree(maladie);
  const debutContagieux = declaree ? origine : origine + maladie.minutesLeft;
  const duree = declaree ? maladie.minutesLeft : maladie.durationMinutes;
  const attendLeCycle = maladie.tempsDus || maladie.endTestPending || maladie.persistDifficulty
    || diseaseHasCapability(maladie, 'persistentActive', cat) || entreeDe('maladies', maladie.id, cat)?.dureeAuFrais;
  return { debut: Math.max(debut, debutContagieux), fin: attendLeCycle ? fin : Math.min(fin, debutContagieux + duree) };
}

function intervallesParPorteur(
  groupes: readonly GroupeExpose[],
  sources: ReadonlyMap<string, PhaseObservee>,
  debut: number,
  fin: number,
  cat: Catalogue,
) {
  const porteurs = new Map<string, Map<string, Intervalle[]>>();
  for (const groupe of groupes) {
    for (const source of groupe) {
      for (const maladie of source.porteur.diseases ?? []) {
        const phase = sources.get(cleDeMaladieDeVoyage(source.id, maladie.id));
        if (!phase) continue;
        const intervalle = periodeContagieuse(maladie, phase.origine, debut, fin, cat);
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
  const phases = releverLesSources(ensemble, active ? precedent.sources : [], debut, inclureIncubation, catalogue);
  const contacts: ContactExpose[] = [];
  for (const [porteurId, maladies] of intervallesParPorteur(ensemble, phases, debut, finMax, catalogue)) {
    for (const [maladieId, intervalles] of maladies) contacts.push({
      porteurId, maladieId, intervalles: joindreLesIntervalles(intervalles),
      precedente: precedent.fenetres.find((e) => e.porteurId === porteurId && e.maladieId === maladieId && e.fin === debut),
    });
  }
  const fin = aLHeure ? borneAvantLeProchainTest(contacts, debut, finMax) : finMax;
  const porteurs = new Map(ensemble.flatMap((groupe) => groupe.map(({ id, porteur }) => [id, porteur] as const)));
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
        difficulty: difficulteDeContraction(maladieId, garanti(porteurs.get(porteurId), porteurId, 'porteur exposé'), catalogue),
        nombre: bilan.nombre,
        jour,
      });
    }
    if (bilan.fin === fin) fenetres.push({ porteurId, maladieId, fin, prochaineHeure: bilan.prochaineHeure });
  }
  const sources = [...phases.values()];
  if (precedent.fenetres.length || fenetres.length || precedent.sources.length || sources.length) {
    set({ etatDeContagion: { fenetres, sources } });
  }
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
