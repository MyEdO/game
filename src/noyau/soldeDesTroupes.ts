/**
 * LA SOLDE DES TROUPES (MyEdO/game#7672, MyEdO/game#5349) : ce que coûte chaque jour une compagnie qui mène des hommes en
 * nombre (`Compagnie.effectif`), sous la règle optionnelle `cout-de-la-guerre`. ADE II 08 l.55-56
 */
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { EffectSource } from '../engine/types';
import type { FaitDuTour, RaisonDuRefus } from '../engine/journal';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CascadeStep } from './pendings';
import type { BuiltCascadeStep } from './stepBrand';
import { nombreDHommes, troupesDe } from '../engine/effectifs';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex } from '../engine/clock';
import { fromBrass, statusBudgetBrass, toBrass, type Money } from '../engine/money';
import type { ModLine } from '../engine/types';
import { ligneDeValeur, testDeRegle } from '../engine/reglesChiffrees';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { statutTenu } from '../engine/social';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { payerLesGages } from './bourseFlow';
import { avecLaCompagnie, compagnieParId, designeLaCompagnie, membresDebout } from './compagnies';
import { compteLesSiens, rejoindreUnLieu } from './garde';
import { refuserGeste } from './refusVisible';
import { monoStep, openSequence } from './rollSeam';
import { constater } from './viesDesChefs';
import { designeLeLieu } from './worldMap';

/** La règle de la solde, enjeu de son Test et source de ses lignes. ADE II 08 l.55-56 */
export const REGLE_DE_LA_SOLDE = { kind: 'regle', id: 'cout-de-la-guerre' } as const satisfies EffectSource;
/** Les jours impayés au bout desquels la troupe part. ADE II 08 l.56 */
const JOURS_SANS_SOLDE = 2;

/** Ce que coûtent par jour les hommes en nombre de la compagnie `c` : la somme de leurs Statuts, celui de la carrière de leur profil
 *  (`creatures.carriere`). PUR. ADE II 08 l.56 */
export function soldeDuJour(c: Pick<Compagnie, 'effectif'>, cat: Catalogue): Money {
  return fromBrass(troupesDe(c.effectif).reduce((somme, { id, nombre }) => {
    const carriere = entreeDe('creatures', id, cat)?.carriere;
    const { tier, standing } = statutTenu(carriere ? { career: carriere.id, careerLevel: carriere.niveau } : {}, cat);
    return somme + nombre * statusBudgetBrass(tier, standing);
  }, 0));
}

/** Ce que la solde des compagnies `ids` ajoute aux Tests de Puissance de leur camp : la pire ligne de celles de leurs hommes en
 *  nombre, demi-solde, ou impayés que leur commandant retient ; vide sinon. PUR. ADE II 08 l.56 */
export function lignesDeLaSolde(s: Pick<Jeu, 'compagnies'> & Partial<CatalogueDeLaPartie>, ids: readonly IdDeCompagnie[]): ModLine[] {
  const cat = catalogueDu(s);
  if (!regle('cout-de-la-guerre', cat)) return [];
  const soldes = ids.flatMap((id) => {
    const c = compagnieParId(s, id);
    return c && nombreDHommes(c.effectif) > 0 ? [c.solde] : [];
  });
  const cle = soldes.some((x) => x?.impayee?.tenueJusquA !== undefined) ? 'solde-impayee' as const : soldes.some((x) => x?.demie) ? 'demi-solde' as const : undefined;
  const ligne = cle && ligneDeValeur('cout-de-la-guerre', cle, {}, cat);
  return ligne ? [ligne] : [];
}

/** Ce qui refuse à la compagnie `id` de fixer la solde de ses hommes : la règle éteinte, en combat, sous une rencontre révélée,
 *  une compagnie inconnue, ou sans homme en nombre ; `null` : elle la fixe. PUR. */
export function refusDeFixerLaSolde(s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie): RaisonDuRefus | null {
  if (!regle('cout-de-la-guerre', catalogueDu(s))) return { motif: 'regleEteinte', regle: { id: 'cout-de-la-guerre' } };
  if (s.battle) return { motif: 'tourApresLeCombat' };
  if (s.tourDeCampagne?.rencontres.length) return { motif: 'tourRevele' };
  const c = compagnieParId(s, id);
  if (!c) return { motif: 'compagnieHorsDeLaPartie' };
  return nombreDHommes(c.effectif) === 0 ? { motif: 'sansTroupe', compagnie: dataLabel(c.label) } : null;
}

/** Écrit la solde `solde` de la compagnie `id`, absente quand elle est entière et payée. */
const ecrireLaSolde = (set: Set, id: IdDeCompagnie, solde: Compagnie['solde']): void =>
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, ({ solde: _solde, ...c }) => (solde?.demie || solde?.impayee ? { ...c, solde } : c)) }));

const dire = (get: Get, fait: FaitDuTour): void => void get().ecrireAuJournal({ sorte: 'tour', fait });

/** Les hommes impayés de la compagnie `id` la quittent : ils rejoignent un lieu de sa faction (`rejoindreUnLieu`), ou se dispersent ; fait `troupe-partie`. */
function laisserPartirLaTroupe(get: Get, set: Set, id: IdDeCompagnie): void {
  const s = get();
  const c = garanti(compagnieParId(s, id), id, 'compagnie impayée');
  const depuis = c.position?.lieu ?? s.tourDeCampagne!.trajets[id]?.vers.lieu;
  const hommes = nombreDHommes(c.effectif);
  constater(get, set, { compagnie: id }, 'sansGages');
  const refuge = depuis === undefined ? undefined : rejoindreUnLieu(get, set, c.faction, depuis, c.effectif!);
  set((x: Jeu) => ({ compagnies: avecLaCompagnie(x.compagnies, id, ({ effectif: _effectif, solde: _solde, ...reste }) => reste) }));
  dire(get, { genre: 'troupe-partie', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, id), hommes, ...(refuge === undefined ? {} : { refuge: designeLeLieu(s.worldMap, refuge) }) });
}

/** La solde des jours franchis depuis la minute `debut`, à la clôture d'un tour, sous la règle `cout-de-la-guerre` : chaque compagnie hors
 *  d'une garde, et de la faction des déserteurs, qui vit de ce qu'elle prend (`ReglageDuTour.deserteurs`), paie ses hommes en nombre, entiers ou à demi ; une compagnie de l'IA dont la faction compte des hommes à un lieu (`compteLesSiens`)
 *  est payée par lui, valeur maison. Impayés deux jours, ils partent, sauf si son meilleur commandant debout réussit le Test qui les retient
 *  autant de jours que son DR (`retenirLaTroupe`), posé en une séquence. ADE II 08 l.55-56 */
export function solderLesTroupes(get: Get, set: Set, debut: number): void {
  const cat = catalogueDu(get());
  const jour = dayIndex(get().gameTime);
  const jours = jour - dayIndex(debut);
  if (!regle('cout-de-la-guerre', cat) || jours <= 0) return;
  const { numero } = get().tourDeCampagne!;
  const steps: BuiltCascadeStep[] = [];
  for (const { id, garde } of get().compagnies) {
    const s = get();
    const c = compagnieParId(s, id)!;
    if (garde || nombreDHommes(c.effectif) === 0 || (c.faction !== undefined && c.faction === s.reglageDuTour?.deserteurs?.faction)) continue;
    const { demie, impayee } = c.solde ?? {};
    const du = fromBrass(Math.ceil((toBrass(soldeDuJour(c, cat)) * jours) / (demie ? 2 : 1)));
    if ((c.pilotage && compteLesSiens(s, c.faction)) || payerLesGages(get, set, du, { compagnie: id }) === null) {
      ecrireLaSolde(set, id, demie ? { demie } : undefined);
      continue;
    }
    const manques = (impayee?.jours ?? 0) + jours;
    const debout = membresDebout(s, id);
    if (manques < JOURS_SANS_SOLDE || (impayee?.tenueJusquA ?? -1) >= jour) {
      ecrireLaSolde(set, id, { ...c.solde, impayee: { ...impayee, jours: manques } });
      dire(get, { genre: 'solde', numero, compagnie: designeLaCompagnie(s, id), etat: 'impayee', jours: manques });
      constater(get, set, { compagnie: id }, 'sansGages');
    } else if (impayee?.tenueJusquA !== undefined || !debout.length) laisserPartirLaTroupe(get, set, id);
    else {
      ecrireLaSolde(set, id, { ...c.solde, impayee: { jours: manques } });
      const test = testDeRegle('cout-de-la-guerre', 'retenir', cat);
      steps.push(garanti(monoStep({
        id: `solde-${id}`, kind: 'solde', label: dataLabel(c.label), difficulty: test.difficulty, stake: derivedStake(REGLE_DE_LA_SOLDE, cat),
        test: { skill: test.skill }, groupe: { membres: debout }, meta: { compagnies: [id], differeLaSuite: true },
      }, cat), id, 'Test qui retient la troupe'));
    }
  }
  if (steps.length) openSequence(get, set, { title: garanti(entreeDe('regles', REGLE_DE_LA_SOLDE.id, cat), REGLE_DE_LA_SOLDE.id, 'règle de la solde').label, purpose: 'test', steps });
}

/** L'issue du Test `step` qui retient une troupe impayée : réussi, elle tient encore autant de jours que son DR ; raté, elle part
 *  (`laisserPartirLaTroupe`). ADE II 08 l.56 */
export function retenirLaTroupe(get: Get, set: Set, step: CascadeStep): void {
  const s = get();
  const [id] = garanti(step.meta?.compagnies, step.id, 'compagnie impayée');
  const { success, sl } = garanti(step.result, step.id, 'jet du commandant');
  if (!success) return laisserPartirLaTroupe(get, set, id);
  const c = garanti(compagnieParId(s, id), id, 'compagnie impayée');
  ecrireLaSolde(set, id, { ...c.solde, impayee: { ...garanti(c.solde?.impayee, id, 'jours impayés'), tenueJusquA: dayIndex(s.gameTime) + sl } });
  dire(get, { genre: 'solde', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, id), etat: 'retenue', jours: sl });
}

/** Le verbe de la solde. */
export function creerActionsDeLaSolde(get: Get, set: Set) {
  return {
    fixerLaSolde: (compagnie: IdDeCompagnie, demie: boolean) => {
      const refus = refusDeFixerLaSolde(get(), compagnie);
      if (refus) return void refuserGeste(get, set, refus);
      const { impayee } = compagnieParId(get(), compagnie)!.solde ?? {};
      ecrireLaSolde(set, compagnie, { ...(demie ? { demie } : {}), ...(impayee ? { impayee } : {}) });
    },
  } satisfies FabriqueDuNoyau;
}
