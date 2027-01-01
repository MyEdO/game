/**
 * LA SOLDE DES TROUPES (MyEdO/game#7672, MyEdO/game#5349) : ce que coûte chaque jour une compagnie qui mène des hommes en
 * nombre (`Compagnie.effectif`), sous la règle optionnelle `cout-de-la-guerre`. ADE II 27 l.41-42
 */
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { Combatant, EffectSource } from '../engine/types';
import type { FaitDuTour } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CascadeStep } from './pendings/cascade';
import type { BuiltCascadeStep } from './stepBrand';
import { nombreDHommes, troupesDe } from '../engine/effectifs';
import { catalogueDu } from '../engine/catalogueDu';
import { dayIndex, joursParSemaine } from '../engine/clock';
import { gagesHebdo } from '../engine/gages';
import { fromBrass, statusBudgetBrass, toBrass, type Money } from '../engine/money';
import type { ModLine } from '../engine/types';
import { ligneDeValeur, testDeRegle } from '../engine/reglesChiffrees';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { actorStatus, statutTenu } from '../engine/social';
import { traitCapability } from '../engine/traits/dispatch';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import type { PlayerText } from '../i18n/playerText';
import { garanti } from '../lib/garanti';
import { payeursDeLaCompagnie, puiser } from './bourseDuLieu';
import { avecLaCompagnie, changerLaCompagnie, compagnieParId, designeLaCompagnie, membresDebout, type EtatDesCompagnies } from './compagnies';
import { laRegie } from './constructionsDuLieu';
import { rejoindreUnLieu } from './garde';
import { refuserGeste } from './refusVisible';
import { monoStep, openSequence } from './rollSeam';
import { constater } from './viesDesChefs';
import { designeLeLieu } from './worldMap';
import { t } from '../i18n';
import type { GestesDe } from './classesDesActions';

/** La règle de la solde, enjeu de son Test et source de ses lignes. ADE II 27 l.41-42 */
export const REGLE_DE_LA_SOLDE = { kind: 'regle', id: 'cout-de-la-guerre' } as const satisfies EffectSource;
/** Les jours impayés au bout desquels la troupe part. ADE II 27 l.42 */
const JOURS_SANS_SOLDE = 2;

/** Ce que font, au jour `jour`, des hommes à la solde `solde` que l'on ne paie pas depuis `jours` jours de plus : ils attendent, se retiennent par un Test, ou partent, retenus une
 *  fois déjà ; et les jours qu'on leur doit. PUR. ADE II 27 l.42 */
export function suiteDesImpayes({ impayee }: NonNullable<Compagnie['solde']>, jours: number, jour: number): { suite: 'attendent' | 'seRetiennent' | 'partent'; jours: number } {
  const dus = (impayee?.jours ?? 0) + jours;
  if (dus < JOURS_SANS_SOLDE || (impayee?.tenueJusquA ?? -1) >= jour) return { suite: 'attendent', jours: dus };
  return { suite: impayee?.tenueJusquA === undefined ? 'seRetiennent' : 'partent', jours: dus };
}

/** L'étape du Test qui retient des hommes impayés, dits `label`, que jettent `membres`. ADE II 27 l.42 */
export function etapeDeLaSolde(id: string, label: PlayerText, membres: readonly Combatant[], meta: NonNullable<CascadeStep['meta']>, cat: Catalogue): BuiltCascadeStep {
  const test = testDeRegle('cout-de-la-guerre', 'retenir', cat);
  return garanti(monoStep({
    id: `solde-${id}`, kind: 'solde', label, difficulty: test.difficulty, stake: derivedStake(REGLE_DE_LA_SOLDE, cat),
    test: { skill: test.skill }, groupe: { membres }, meta: { ...meta, differeLaSuite: true },
  }, cat), id, 'Test qui retient la troupe');
}

/** Ce que coûtent par jour les hommes en nombre de la compagnie `c` : la somme de leurs Statuts, celui de la carrière de leur profil
 *  (`creatures.carriere`) ; un mort-vivant (capacité `undead`) n'en touche pas. PUR. ADE II 27 l.42 */
export function soldeDuJour(c: Pick<Compagnie, 'effectif'>, cat: Catalogue): Money {
  return fromBrass(troupesDe(c.effectif).reduce((somme, { id, nombre }) => {
    const profil = entreeDe('creatures', id, cat);
    if (traitCapability(profil?.traits, 'undead', cat)) return somme;
    const carriere = profil?.carriere;
    const { tier, standing } = statutTenu(carriere ? { career: carriere.id, careerLevel: carriere.niveau } : {}, cat);
    return somme + nombre * statusBudgetBrass(tier, standing);
  }, 0));
}

/** Une semaine des épées de la compagnie `id` : la solde qu'elle verse à ses hommes en nombre, entière ou à demi, et les gages de chaque membre debout. PUR. ADE II 27 l.41-42 ; LDB 75 l.5 */
export function semaineDesEpees(s: EtatDesCompagnies & CatalogueDeLaPartie, id: IdDeCompagnie): Money {
  const c = compagnieParId(s, id);
  const cat = s.catalogue;
  const hommes = joursParSemaine(cat) * toBrass(soldeDuJour(c ?? {}, cat));
  return fromBrass(Math.ceil(hommes / (c?.solde?.demie ? 2 : 1)) + membresDebout(s, id).reduce((somme, h) => somme + toBrass(gagesHebdo(actorStatus(h, cat), cat)), 0));
}

/** Ce que coûtent `jours` jours de la compagnie `c` à qui la paie : la solde de ses hommes en nombre, entière ou à demi ; d'une compagnie franche, ses épées
 *  (`semaineDesEpees`), membres compris. PUR. ADE II 27 l.41-42 ; AA 21 l.5 */
const duPour = (s: EtatDesCompagnies & CatalogueDeLaPartie, c: Compagnie, jours: number): Money => fromBrass(Math.ceil(c.franche
  ? (toBrass(semaineDesEpees(s, c.id)) * jours) / joursParSemaine(s.catalogue)
  : (toBrass(soldeDuJour(c, s.catalogue)) * jours) / (c.solde?.demie ? 2 : 1)));

/** Ce que la solde des compagnies `ids` ajoute aux Tests de Puissance de leur camp : la pire ligne de celles de leurs hommes en
 *  nombre, demi-solde, ou impayés que leur commandant retient ; vide sinon. PUR. ADE II 27 l.42 */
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
  changerLaCompagnie(set, id, ({ solde: _solde, ...c }) => (solde?.demie || solde?.impayee ? { ...c, solde } : c));

const dire = (get: Get, fait: FaitDuTour): void => void get().ecrireAuJournal({ sorte: 'tour', fait });

/** Les hommes impayés de la compagnie `id` la quittent : ils rejoignent un lieu de sa faction (`rejoindreUnLieu`), ou se dispersent ; fait `troupe-partie`. Franche, elle
 *  ne se défait pas : son contrat est rompu (`suivreLesFranches`). */
function laisserPartirLaTroupe(get: Get, set: Set, id: IdDeCompagnie): void {
  const s = get();
  const c = garanti(compagnieParId(s, id), id, 'compagnie impayée');
  if (c.franche) return void set((x: Jeu) => ({ compagnies: avecLaCompagnie(x.compagnies, id, (y) => ({ ...y, franche: { ...c.franche!, jusqua: s.gameTime } })) }));
  const depuis = c.position?.lieu ?? s.tourDeCampagne!.trajets[id]?.vers.lieu;
  const hommes = nombreDHommes(c.effectif);
  constater(get, set, { compagnie: id }, 'sansGages');
  const refuge = depuis === undefined ? undefined : rejoindreUnLieu(get, set, c.faction, depuis, c.effectif!);
  set((x: Jeu) => ({ compagnies: avecLaCompagnie(x.compagnies, id, ({ effectif: _effectif, solde: _solde, ...reste }) => reste) }));
  dire(get, { genre: 'troupe-partie', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, id), hommes, ...(refuge === undefined ? {} : { refuge: designeLeLieu(s.worldMap, refuge) }) });
}

/** La solde des jours franchis depuis la minute `debut`, à la clôture d'un tour, sous la règle `cout-de-la-guerre` : chaque compagnie hors
 *  d'une garde, et de la faction des déserteurs, qui vit de ce qu'elle prend (`ReglageDuTour.deserteurs`), paie ses hommes en nombre, entiers ou à demi ; une compagnie de l'IA dont la faction compte des hommes à un lieu (`compteLesSiens`)
 *  est payée par lui, valeur maison, et sous la règle `regie-des-lieux` par le trésor de sa faction, puis sa bourse, entière ou à demi ; une compagnie franche sous contrat l'est par qui l'emploie, sans cette règle aussi, une faction s'acquittant toujours. Impayés deux jours, ils partent, sauf si le meilleur commandant debout de qui les paie réussit le Test qui les retient
 *  autant de jours que son DR (`retenirLaTroupe`), posé en une séquence, après ceux des garnisons (`steps`, `tenirLaRegie`). ADE II 27 l.41-42 */
export function solderLesTroupes(get: Get, set: Set, debut: number, steps: BuiltCascadeStep[] = []): void {
  const cat = catalogueDu(get());
  const jour = dayIndex(get().gameTime);
  const jours = jour - dayIndex(debut);
  if (jours <= 0) return;
  const laGuerreCoute = regle('cout-de-la-guerre', cat);
  const { numero } = get().tourDeCampagne!;
  for (const { id, garde } of get().compagnies) {
    const s = get();
    const c = compagnieParId(s, id)!;
    const employeur = c.franche ? c.sert : id;
    if (garde || (c.franche ? c.franche.jusqua === undefined : !laGuerreCoute || nombreDHommes(c.effectif) === 0) || (c.faction !== undefined && c.faction === s.reglageDuTour?.deserteurs?.faction)) continue;
    const { demie } = c.solde ?? {};
    const payeurs = employeur === id ? payeursDeLaCompagnie(s, c) : employeur !== undefined ? [{ compagnie: employeur }] : laRegie(s) && c.faction !== undefined ? [{ faction: c.faction }] : [];
    const auTresor = payeurs.some((b) => 'faction' in b);
    const du = toBrass(duPour(s, auTresor ? { ...c, solde: undefined } : c, jours));
    const payes = (montant: number) => payeurs.some((b) => puiser(get, set, b, montant, t('bourse.source.troupe')));
    if (!payeurs.length || payes(du)) {
      ecrireLaSolde(set, id, demie && !auTresor ? { demie } : undefined);
      continue;
    }
    if (auTresor && !c.franche && payes(Math.ceil(du / 2))) {
      ecrireLaSolde(set, id, { demie: true });
      continue;
    }
    const { suite, jours: dus } = suiteDesImpayes(c.solde ?? {}, jours, jour);
    const debout = employeur === undefined ? [] : membresDebout(s, employeur);
    if (suite === 'attendent') {
      ecrireLaSolde(set, id, { ...c.solde, impayee: { ...c.solde?.impayee, jours: dus } });
      dire(get, { genre: 'solde', numero, compagnie: designeLaCompagnie(s, id), etat: 'impayee', jours: dus });
      constater(get, set, { compagnie: id }, 'sansGages');
    } else if (suite === 'partent' || !debout.length) laisserPartirLaTroupe(get, set, id);
    else {
      ecrireLaSolde(set, id, { ...c.solde, impayee: { jours: dus } });
      steps.push(etapeDeLaSolde(id, dataLabel(c.label), debout, { compagnies: [id] }, cat));
    }
  }
  if (steps.length) openSequence(get, set, { title: dataLabel(garanti(entreeDe('regles', REGLE_DE_LA_SOLDE.id, cat), REGLE_DE_LA_SOLDE.id, 'règle de la solde').label), purpose: 'test', steps });
}

/** L'issue du Test `step` qui retient une troupe impayée : réussi, elle tient encore autant de jours que son DR ; raté, elle part
 *  (`laisserPartirLaTroupe`). ADE II 27 l.42 */
export function retenirLaTroupe(get: Get, set: Set, step: CascadeStep): void {
  const s = get();
  const [id] = garanti(step.meta?.compagnies, step.id, 'compagnie impayée');
  const { success, sl } = garanti(step.result, step.id, 'jet du commandant');
  if (!success) return laisserPartirLaTroupe(get, set, id);
  const c = garanti(compagnieParId(s, id), id, 'compagnie impayée');
  ecrireLaSolde(set, id, { ...c.solde, impayee: { ...garanti(c.solde?.impayee, id, 'jours impayés'), tenueJusquA: dayIndex(s.gameTime) + sl } });
  dire(get, { genre: 'solde', numero: s.tourDeCampagne!.numero, compagnie: designeLaCompagnie(s, id), etat: 'retenue', jours: sl });
}

/** Les actions que `creerActionsDeLaSolde` joue. */
export interface ActionsDeLaSolde {
  /** Fixe la solde des hommes en nombre de la compagnie `compagnie`, à demi quand `demie` (noyau/soldeDesTroupes). Refus DIT
   *  (`refusDeFixerLaSolde`). ADE II 27 l.41-42 */
  fixerLaSolde: (compagnie: IdDeCompagnie, demie: boolean) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  fixerLaSolde: { classe: 'invité', qui: 'compagnieArg0' },
} as const satisfies GestesDe<ActionsDeLaSolde>;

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
