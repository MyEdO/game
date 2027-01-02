/**
 * Conserver les apparences au fil des jours : la semaine du train de vie se juge à l'entretien quotidien
 * (`jugerLesTrainsDeVie`, `upkeep.ts`), et une semaine sous le seuil s'offre à régler au héros, à son siège
 * (`etapesDuTrainDeVie`), là où l'entretien en a un. Règle `conserver-les-apparences`. LDB 08 l.93-101 ; LDB 58 l.36
 */
import type { ActiveEffect, Combatant } from '../engine/types';
import { avancerLeCompte, compteOuvert, coutDUnJour, effetsApresLaSemaine, trainDeVieCompte, type SemaineJugee, type TrainDeVie } from '../engine/trainDeVie';
import { garanti } from '../lib/garanti';
import { actorStatus } from '../engine/social';
import { formatMoney, fromBrass } from '../engine/money';
import { nomDe } from '../engine/nom';
import { campOf } from '../engine/relations';
import { entreeDeFait, type Applique } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { t } from '../i18n';
import { choiceStep } from './rollSeam';
import { startCascade } from './cascade';
import { debitBourse, refusDeBourse } from './bourseFlow';
import { ecrireActeur } from './monde/combatants';
import { membreParId, membresDeLaCompagnieDuGroupe } from './compagnies';
import type { BuiltCascadeStep } from './stepBrand';
import type { Get, Set } from './flowTypes';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

const REGLEMENT = 'reglementDuTrainDeVie';

/** Les effets actifs de `h` après une semaine tenue ou manquée, dont le fait de Standing perçu s'émet dans `a` ;
 *  `null` sans changement. LDB 08 l.97-101 */
function apresLaSemaine(h: Combatant, tenue: boolean, a: Applique, cat: Catalogue = catalogueDuProcessus()): ActiveEffect[] | null {
  const activeEffects = effetsApresLaSemaine(h, tenue, cat);
  if (!activeEffects) return null;
  a.push(entreeDeFait(h, { genre: 'standing', cible: h.id, camp: campOf(h), valeur: tenue ? 1 : -1, statut: actorStatus({ ...h, activeEffects }, cat) }));
  return activeEffects;
}

/** Applique au Standing de `h` la tête de ses semaines jugées tant qu'elle est tenue (un Point rendu, dans la limite
 *  des Points perdus), dans l'ordre ; une semaine à régler arrête la file jusqu'à son règlement. Rend les effets et la
 *  file restante, et émet les faits dans `a`. LDB 08 l.97-99 */
function appliquerLesTenues(h: Combatant, jugees: readonly SemaineJugee[], a: Applique, cat: Catalogue = catalogueDuProcessus()): { activeEffects?: ActiveEffect[]; jugees: SemaineJugee[] } {
  let activeEffects = h.activeEffects;
  let i = 0;
  for (; i < jugees.length && jugees[i]!.manque === undefined; i++) {
    activeEffects = apresLaSemaine({ ...h, activeEffects }, true, a, cat) ?? activeEffects;
  }
  return { ...(activeEffects ? { activeEffects } : {}), jugees: jugees.slice(i) };
}

/** Le compte `compte` dont la file des semaines jugées est `jugees`. */
const avecLesJugees = ({ semaine, jours, depense, veilleNourrie }: TrainDeVie, jugees: SemaineJugee[]): TrainDeVie =>
  ({ semaine, jours, depense, ...(veilleNourrie ? { veilleNourrie } : {}), ...(jugees.length ? { jugees } : {}) });

/** Compte au train de vie de chaque héros vivant de `heros`, par id, les jours du lendemain de son `dernierJour` à `jour`, avec ses dépenses datées
 *  (`depenses`, héros → jour → sous de cuivre), et juge chaque semaine franchie (`avancerLeCompte`), puis applique les semaines tenues en tête de file (`appliquerLesTenues`) ; une semaine
 *  sous le seuil attend son règlement. Rend les lignes du bilan. EDO 84 l.13-22 */
export function jugerLesTrainsDeVie(
  get: Get, set: Set, heros: readonly { id: string; dernierJour: number; nourri: (jour: number) => boolean }[], jour: number, depenses: ReadonlyMap<string, ReadonlyMap<number, number>>,
): { entree: EntreeDuJournal; actorId: string }[] {
  const lignes: { entree: EntreeDuJournal; actorId: string }[] = [];
  const ecrits: Record<string, { trainDeVie: TrainDeVie; activeEffects?: ActiveEffect[] }> = {};
  for (const { id, dernierJour, nourri } of heros) {
    const h = membreParId(get(), id);
    const datees = depenses.get(id);
    if (!h || h.dead || !trainDeVieCompte(h, get().catalogue) || (jour <= dernierJour && !datees)) continue;
    const avant = compteOuvert(h, dernierJour, get().catalogue);
    const compte = avancerLeCompte(avant, dernierJour, jour, nourri, coutDUnJour(h, get().catalogue), datees ?? new Map(), get().catalogue);
    const a: Applique = [];
    for (const jugee of compte.jugees?.slice(avant.jugees?.length ?? 0) ?? []) {
      if (jugee.manque !== undefined) a.push(entreeDeFait(h, { genre: 'trainDeVie', cible: h.id, camp: campOf(h), valeur: -jugee.manque }));
    }
    const { activeEffects, jugees } = appliquerLesTenues(h, compte.jugees ?? [], a, get().catalogue);
    lignes.push(...a.map((entree) => ({ entree, actorId: h.id })));
    ecrits[h.id] = { trainDeVie: avecLesJugees(compte, jugees), ...(activeEffects ? { activeEffects } : {}) };
  }
  const ids = Object.keys(ecrits);
  if (ids.length) set((s) => ecrireActeur(s, ids, (h) => ({ ...h, ...structuredClone(ecrits[h.id]!) })));
  return lignes;
}

/** L'étape de choix qui offre à `h`, à son siège, de régler la semaine en tête de sa file si elle est restée sous le
 *  seuil : compléter ce qui manque, refusé si sa bourse ne le couvre pas, ou renoncer, sans choix par défaut.
 *  LDB 08 l.97-99 */
function etapeDuTrainDeVie(h: Combatant, cat: Catalogue = catalogueDuProcessus()): BuiltCascadeStep | undefined {
  const tete = h.trainDeVie?.jugees?.[0];
  if (h.dead || !trainDeVieCompte(h, cat) || tete?.manque === undefined) return undefined;
  const cout = fromBrass(tete.manque);
  const refus = refusDeBourse(h, cout, (qui, prix) => ({ motif: 'bourseDuHerosInsuffisante', qui, cout: prix }));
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

/** L'étape du train de vie de chaque membre de la compagnie du groupe, réserve comprise, qui en a une (`etapeDuTrainDeVie`), sauf celle déjà offerte à la
 *  cascade ouverte ou suspendue. */
export function etapesDuTrainDeVie(get: Get): BuiltCascadeStep[] {
  const s = get();
  const offertes = new Set([s.pendingCascade, ...s.suspendedCascades].flatMap((c) => c?.participants.map((x) => x.id) ?? []));
  return membresDeLaCompagnieDuGroupe(s).flatMap((h) => {
    const etape = etapeDuTrainDeVie(h, s.catalogue);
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
      if (tete?.semaine !== semaine || tete.manque === undefined) return { applique: [] };
      const paye = step.chosen === 'completer' ? debitBourse(get, set, heroId, fromBrass(tete.manque), { motif: 'trainDeVie', source: { libelle: dataLabel(step.label) } }) : null;
      const h = garanti(membreParId(get(), heroId), heroId, 'héros du règlement');
      const compte = garanti(h.trainDeVie, heroId, 'train de vie du règlement');
      const applique: Applique = [...paye ?? []];
      const apres = apresLaSemaine(h, paye !== null, applique, get().catalogue);
      const suite = appliquerLesTenues({ ...h, ...(apres ? { activeEffects: apres } : {}) }, compte.jugees?.slice(1) ?? [], applique, get().catalogue);
      const ecrit = { trainDeVie: avecLesJugees(compte, suite.jugees), ...(suite.activeEffects ? { activeEffects: suite.activeEffects } : {}) };
      set((s) => ecrireActeur(s, heroId, (c) => ({ ...c, ...structuredClone(ecrit) })));
      const prochaine = etapeDuTrainDeVie(garanti(membreParId(get(), heroId), heroId, 'héros du règlement'), get().catalogue);
      return { applique, ...(prochaine ? { insert: [prochaine] } : {}) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
