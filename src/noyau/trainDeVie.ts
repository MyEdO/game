/**
 * Conserver les apparences au fil des jours : la semaine du train de vie se juge à l'entretien quotidien
 * (`jugerLesTrainsDeVie`, `upkeep.ts`), et une semaine sous le seuil s'offre à régler au héros, à son siège
 * (`etapesDuTrainDeVie`), là où l'entretien en a un. Règle `conserver-les-apparences`. LDB 08 l.93-101 ; LDB 57 l.36
 */
import type { ActiveEffect, Combatant } from '../engine/types';
import { avancerLeCompte, compteOuvert, coutDUnJour, effetsApresLaSemaine, trainDeVieCompte, type SemaineJugee, type TrainDeVie } from '../engine/trainDeVie';
import { garanti } from '../lib/garanti';
import { actorStatus } from '../engine/social';
import { formatMoney, fromBrass, libelleDuStatut } from '../engine/money';
import { nomDe } from '../engine/nom';
import { ligneDeTexte, type EntreeDuJournal } from '../engine/journal';
import { t } from '../i18n';
import { choiceStep } from './rollSeam';
import { startCascade } from './cascade';
import { debitBourse, refusDeBourse } from './bourseFlow';
import { ecrireActeur } from './monde/combatants';
import { membreParId } from './compagnies';
import type { BuiltCascadeStep } from './stepBrand';
import type { Get, Set } from './flowTypes';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

const REGLEMENT = 'reglementDuTrainDeVie';

/** Les effets actifs de `h` après une semaine tenue ou manquée, et la ligne qui dit son Standing perçu ; `null` sans
 *  changement. LDB 08 l.97-101 */
function apresLaSemaine(h: Combatant, tenue: boolean): { activeEffects: ActiveEffect[]; ligne: EntreeDuJournal } | null {
  const activeEffects = effetsApresLaSemaine(h, tenue);
  if (!activeEffects) return null;
  const statut = libelleDuStatut(actorStatus({ ...h, activeEffects }));
  return { activeEffects, ligne: ligneDeTexte(t(tenue ? 'trainDeVie.regagne' : 'trainDeVie.perdu', { name: nomDe(h), statut })) };
}

/** Applique au Standing de `h` la tête de ses semaines jugées tant qu'elle est tenue (un Point rendu, dans la limite
 *  des Points perdus), dans l'ordre ; une semaine à régler arrête la file jusqu'à son règlement. Rend les effets et la
 *  file restante, et pousse les lignes dans `lignes`. LDB 08 l.97-99 */
function appliquerLesTenues(h: Combatant, jugees: readonly SemaineJugee[], lignes: EntreeDuJournal[]): { activeEffects?: ActiveEffect[]; jugees: SemaineJugee[] } {
  let activeEffects = h.activeEffects;
  let i = 0;
  for (; i < jugees.length && jugees[i]!.manque === undefined; i++) {
    const apres = apresLaSemaine({ ...h, activeEffects }, true);
    if (!apres) continue;
    activeEffects = apres.activeEffects;
    lignes.push(apres.ligne);
  }
  return { ...(activeEffects ? { activeEffects } : {}), jugees: jugees.slice(i) };
}

/** Le compte `compte` dont la file des semaines jugées est `jugees`. */
const avecLesJugees = ({ semaine, jours, depense, veilleNourrie }: TrainDeVie, jugees: SemaineJugee[]): TrainDeVie =>
  ({ semaine, jours, depense, ...(veilleNourrie ? { veilleNourrie } : {}), ...(jugees.length ? { jugees } : {}) });

/** Compte les jours `dernierJour + 1` à `jour` au train de vie de chaque héros vivant du groupe et juge chaque semaine
 *  franchie (`avancerLeCompte`), puis applique les semaines tenues en tête de file (`appliquerLesTenues`) ; une semaine
 *  sous le seuil attend son règlement. Rend les lignes du bilan. EDO 12 l.21-30 */
export function jugerLesTrainsDeVie(get: Get, set: Set, dernierJour: number, jour: number, nourri: boolean): { entree: EntreeDuJournal; actorId: string }[] {
  const lignes: { entree: EntreeDuJournal; actorId: string }[] = [];
  const ecrits: Record<string, { trainDeVie: TrainDeVie; activeEffects?: ActiveEffect[] }> = {};
  for (const h of get().party) {
    if (h.dead || !trainDeVieCompte(h)) continue;
    const avant = compteOuvert(h, dernierJour);
    const compte = avancerLeCompte(avant, dernierJour, jour, nourri, coutDUnJour(h));
    const du: EntreeDuJournal[] = [];
    for (const jugee of compte.jugees?.slice(avant.jugees?.length ?? 0) ?? []) {
      if (jugee.manque !== undefined) du.push(ligneDeTexte(t('trainDeVie.manque', { name: nomDe(h), cost: formatMoney(fromBrass(jugee.manque)) })));
    }
    const { activeEffects, jugees } = appliquerLesTenues(h, compte.jugees ?? [], du);
    lignes.push(...du.map((entree) => ({ entree, actorId: h.id })));
    ecrits[h.id] = { trainDeVie: avecLesJugees(compte, jugees), ...(activeEffects ? { activeEffects } : {}) };
  }
  const ids = Object.keys(ecrits);
  if (ids.length) set((s) => ecrireActeur(s, ids, (h) => ({ ...h, ...structuredClone(ecrits[h.id]!) })));
  return lignes;
}

/** L'étape de choix qui offre à `h`, à son siège, de régler la semaine en tête de sa file si elle est restée sous le
 *  seuil : compléter ce qui manque, refusé si sa bourse ne le couvre pas, ou renoncer, sans choix par défaut. LDB 08
 *  l.97-99 */
function etapeDuTrainDeVie(h: Combatant): BuiltCascadeStep | undefined {
  const tete = h.trainDeVie?.jugees?.[0];
  if (h.dead || !trainDeVieCompte(h) || tete?.manque === undefined) return undefined;
  const cout = fromBrass(tete.manque);
  const refus = refusDeBourse(h, cout, 'trainDeVie.refusBourse');
  return choiceStep({
    id: `${REGLEMENT}-${h.id}-${tete.semaine}`, kind: REGLEMENT, actorId: h.id, icon: 'ressource/bourse',
    label: t('step.reglementDuTrainDeVie', { name: nomDe(h) }),
    options: [
      { key: 'completer', label: t('opt.completerLeTrainDeVie', { cost: formatMoney(cout) }), ...(refus ? { refus } : {}) },
      { key: 'renoncer', label: t('opt.renoncer') },
    ],
    meta: { semaineARegler: tete.semaine },
  });
}

/** L'étape du train de vie de chaque héros du groupe qui en a une (`etapeDuTrainDeVie`), sauf celle déjà offerte à la
 *  cascade ouverte ou suspendue. */
export function etapesDuTrainDeVie(get: Get): BuiltCascadeStep[] {
  const s = get();
  const offertes = new Set([s.pendingCascade, ...s.suspendedCascades].flatMap((c) => c?.participants.map((x) => x.id) ?? []));
  return s.party.flatMap((h) => {
    const etape = etapeDuTrainDeVie(h);
    return etape && !offertes.has(etape.id) ? [etape] : [];
  });
}

/** Ouvre les étapes du train de vie (`etapesDuTrainDeVie`) en cascade d'entretien, s'il y en a. */
export function offrirLeTrainDeVie(get: Get, set: Set): void {
  startCascade(get, set, { title: t('trainDeVie.titre'), icon: 'ressource/bourse', purpose: 'upkeep', steps: etapesDuTrainDeVie(get) });
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [REGLEMENT] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le règlement d'une semaine : compléter la tient si la bourse paie, sinon elle est manquée ; la semaine sort des
     *  semaines à régler. LDB 08 l.97-101 */
    [REGLEMENT]: (get, set, step) => {
      const semaine = step.meta?.semaineARegler;
      const heroId = step.actorId;
      if (semaine === undefined || !heroId || (step.chosen !== 'completer' && step.chosen !== 'renoncer')) return;
      const tete = membreParId(get(), heroId)?.trainDeVie?.jugees?.[0];
      if (tete?.semaine !== semaine || tete.manque === undefined) return { applique: { lignes: [], faits: [] } };
      const tenue = step.chosen === 'completer' && debitBourse(get, set, heroId, fromBrass(tete.manque), { motif: 'trainDeVie' });
      const h = garanti(membreParId(get(), heroId), heroId, 'héros du règlement');
      const compte = garanti(h.trainDeVie, heroId, 'train de vie du règlement');
      const lignes: EntreeDuJournal[] = [];
      const apres = apresLaSemaine(h, tenue);
      if (apres) lignes.push(apres.ligne);
      const suite = appliquerLesTenues({ ...h, ...(apres ? { activeEffects: apres.activeEffects } : {}) }, compte.jugees?.slice(1) ?? [], lignes);
      const ecrit = { trainDeVie: avecLesJugees(compte, suite.jugees), ...(suite.activeEffects ? { activeEffects: suite.activeEffects } : {}) };
      set((s) => ecrireActeur(s, heroId, (c) => ({ ...c, ...structuredClone(ecrit) })));
      const prochaine = etapeDuTrainDeVie(garanti(membreParId(get(), heroId), heroId, 'héros du règlement'));
      return { applique: { lignes, faits: [] }, ...(prochaine ? { insert: [prochaine] } : {}) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
