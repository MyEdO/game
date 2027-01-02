/**
 * DÉCIDER DU SORT D'UN CAPTIF (MyEdO/game#7707) : ce qu'une compagnie fait d'un prisonnier qu'elle garde, sa rançon, son enrôlement, sa liberté ou la
 * justice, un échange contre un des siens, ou une fin de captivité de sa faction (`factions.captifs.voies`) ; et ce qu'elle fait pour les siens, payer leur rançon ou tenter l'évasion. LDB 09 l.124 ; DSLF 095 l.5-15
 */
import type { CaptifARegler } from './etatDesCompagnies';
import type { Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDActivite, IdDeCaptif, IdDeCompagnie } from './designations';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { CascadeStep } from './pendings/cascade';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { DIFFICULTE_PAR_DEFAUT, type Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { activityById } from '../engine/activities';
import { catalogueDu } from '../engine/catalogueDu';
import { bonusDe } from '../engine/characteristics';
import { minutesParSemaine } from '../engine/clock';
import { presenceDuGuet, troupesDe } from '../engine/effectifs';
import { avecLeDelit, sansMandat, type Casier } from '../engine/justice';
import { testDeRegle } from '../engine/reglesChiffrees';
import { testValue } from '../engine/skills';
import { cibleDe, cibleDuTest, estJete} from '../engine/tests';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { captifDAilleurs, captifsEnJeu, laisserAuMonde, prixDuCaptif, toucherLaRancon, voiesDeCaptivite, type Captif } from './captifs';
import { oppositionDeLEtape, resoudreOppositionDeCascade } from './jetDeLEtape';
import { cloturer, comptePorteursDeSuite, confierLaSuite, sequenceEnAttente } from './effets/suites';
import { MAIN_RENDUE } from './effets/marche';
import {
  compagnieParId,
  detentionDe,
  membresDebout,
  placeDuHeros,
  changerLaCompagnie,
} from './compagnies';
import { ouvrirLEvasion } from './evasionFlow';
import { commandeLeLieu, ecrireLesPrisonniers } from './garde';
import { TABLE_DU_CAPTIF } from './justiceDuTour';
import { ecrireLeCasier, ecrireLeDetenu, liberer, payerLAmende } from './justiceFlow';
import { spawnEnemy } from './monde/spawn';
import { jouerLesOpsDuTour } from './opsDuTour';
import {
  acheverLeRachat,
  auxMainsDeLIA,
  chefRendu,
  demanderLaRancon,
  direLeSort,
  enrolerLeCaptif,
  factionGardienne,
  finirLaCaptivite,
  payeurDe,
  racheterLeCaptif,
  refusDeLaVoie,
  refusDePayer,
  REGLE_DES_PRISONNIERS,
  rendreLaLiberte,
} from './prisonniers';
import { refuserGeste } from './refusVisible';
import { monoStep, openSequence, sourceDeLaGraine } from './rollSeam';
import { jetSansPorteur } from './testSansFenetre';
import { evadeursPossibles } from './verdictsDInterlude/revenus';
import { juger } from './viesDesChefs';
import { noterLEntente, partiesDe } from './ententes';
import { placeById } from './worldMap';
import { entrepris } from './gardesDuTest';
import { jetsDesCentDes } from '../engine/probabilitesDeTest';
import type { GestesDe } from './classesDesActions';
import { getTestPolicy } from '../engine/testPolicy';

type EnJeu = Jeu & CatalogueDeLaPartie;

/** Ce qu'une compagnie décide d'un captif qu'elle garde. */
export const SORTS_D_UN_CAPTIF = ['rancon', 'enrolement', 'liberation', 'justice'] as const;
export type SortDUnCaptif = (typeof SORTS_D_UN_CAPTIF)[number];

/** L'Activité dont l'évasion joue le Test. DSLF 095 */
const EVASION = 'evasion';

/** Ce que la compagnie `compagnie` fait au tour, hors de son ordre, est-il fermé maintenant : en combat, sous une rencontre révélée, ou inconnue. PUR. */
export function refusDAgir(s: Jeu, compagnie: IdDeCompagnie): RaisonDuRefus | null {
  if (s.battle) return { motif: 'tourApresLeCombat' };
  if (s.tourDeCampagne?.rencontres.length) return { motif: 'tourRevele' };
  return compagnieParId(s, compagnie) ? null : { motif: 'compagnieHorsDeLaPartie' };
}

const captifDe = (s: EnJeu, id: string): Captif | undefined => captifsEnJeu(s).find((c) => c.id === id);

/** La compagnie `id` décide-t-elle du captif `c` : elle le garde, ou elle commande le lieu où il est et s'y tient. PUR. */
export function decideDuCaptif(s: EnJeu, id: IdDeCompagnie, c: Captif): boolean {
  const compagnie = compagnieParId(s, id);
  return compagnie !== undefined && (c.gardien !== undefined ? c.gardien === id : compagnie.position?.lieu === c.lieu && commandeLeLieu(s, c.lieu, compagnie));
}

/** Le captif `c` est-il des siens pour la compagnie `id` : un des siens, ou des hommes de sa faction. PUR. */
export function estDesSiens(s: EnJeu, id: IdDeCompagnie, c: Captif): boolean {
  const faction = compagnieParId(s, id)?.faction;
  return c.detenu ? c.detenu.compagnie === id : faction !== undefined && faction === c.faction;
}

/** La compagnie `compagnie` a-t-elle déjà décidé du captif `id`, au monde de le régler (`Compagnie.captifsARegler`), sans laisser personne captif ? PUR. */
const dejaRegle = (s: EnJeu, compagnie: IdDeCompagnie, id: string): boolean =>
  compagnieParId(s, compagnie)?.captifsARegler?.some((a) => 'captif' in a && (a.captif === id || (a.sort === 'echange' && a.contre === id))
    && (a.sort !== 'enrolement' || a.hommes >= (captifDe(s, id)?.nombre ?? 0))) ?? false;

/** Moins d'une semaine après l'essai `essai`. PUR. */
const essaiRecent = (s: EnJeu, essai: number | undefined): boolean => essai !== undefined && s.gameTime - essai < minutesParSemaine(catalogueDu(s));

/** Le mandat que le tribunal du lieu `lieu` porte contre le casier `casier`. PUR. */
export const mandatDuTribunal = (casier: Casier | undefined, lieu: IdDeLieu) => casier?.mandats?.find((m) => m.poseur === undefined && m.lieu === lieu);

/** Ce qui refuse à la compagnie `compagnie` le sort `sort` pour le captif `id` : elle ne le garde pas ; son sort déjà laissé au monde (`dejaRegle`) ; sa rançon déjà demandée, ou que les siens ne peuvent pas payer (`payeurDe`) ; un héros de joueur, qui ne sert que les
 *  siens, un essai de la semaine, ou personne debout pour l'enrôler ; un captif sans délit ni mandat, ou un lieu sans Guet, pour la justice ; `null` : elle en décide. PUR. */
export function refusDeDecider(s: EnJeu, compagnie: IdDeCompagnie, id: string, sort: SortDUnCaptif): RaisonDuRefus | null {
  const refus = refusDAgir(s, compagnie);
  if (refus) return refus;
  const c = captifDe(s, id);
  if (!c || !decideDuCaptif(s, compagnie, c)) return { motif: 'captifHorsDePortee' };
  if (dejaRegle(s, compagnie, id)) return { motif: 'captifARegler' };
  switch (sort) {
    case 'rancon': return c.rancon !== undefined ? { motif: 'ranconDemandee' } : payeurDe(s, c, prixDuCaptif(s, c)) ? null : { motif: 'siensSansArgent' };
    case 'enrolement':
      if (voiesDeCaptivite(s, compagnieParId(s, compagnie)?.faction)) return { motif: 'captifFidele' };
      if (c.detenu && !compagnieParId(s, c.detenu.compagnie)?.pilotage) return { motif: 'captifFidele' };
      if (essaiRecent(s, c.essai)) return { motif: 'essaiRecent' };
      return membresDebout(s, compagnie).length ? null : { motif: 'chefAbsent', compagnie: dataLabel(compagnieParId(s, compagnie)!.label) };
    case 'liberation': return null;
    case 'justice': {
      const casier = c.detenu?.heros.casier;
      if (casier?.gravite === undefined && !mandatDuTribunal(casier, c.lieu)) return { motif: 'captifSansDelit' };
      return presenceDuGuet(placeById(s.worldMap!, c.lieu)) === undefined ? { motif: 'lieuSansGuet' } : null;
    }
  }
}

/** La fin de captivité `activite` de la faction de la compagnie `compagnie` (`voiesDeCaptivite`) ; `undefined` : elle ne la mène pas. PUR. */
const voieDe = (s: EnJeu, compagnie: IdDeCompagnie, activite: string) =>
  voiesDeCaptivite(s, compagnieParId(s, compagnie)?.faction)?.voies.find((v) => v.id === activite);

/** Ce qui refuse à la compagnie `compagnie` de finir la captivité du captif `id` par l'Activité `activite` : elle ne le garde pas, son sort est déjà laissé au monde, sa faction ne la
 *  mène pas, ou son enchaînement (`refusDeLaVoie`) ; `null` : elle le fait. PUR. MyEdO/game#5215 */
export function refusDeFinir(s: EnJeu, compagnie: IdDeCompagnie, id: string, activite: string): RaisonDuRefus | null {
  const refus = refusDAgir(s, compagnie);
  if (refus) return refus;
  const c = captifDe(s, id);
  if (!c || !decideDuCaptif(s, compagnie, c)) return { motif: 'captifHorsDePortee' };
  if (dejaRegle(s, compagnie, id)) return { motif: 'captifARegler' };
  const voie = voieDe(s, compagnie, activite);
  return voie ? refusDeLaVoie(s, compagnie, voie) : { motif: 'entiteAbsente', id: activite };
}

/** Ce qui refuse à la compagnie `compagnie` de rendre le captif `rendu` contre `recu` : elle ne garde pas l'un, l'autre n'est pas des siens, ou un joueur le garde ; ses gardiens
 *  veulent un des leurs, qui vaille au moins ce qu'ils rendent (`prixDuCaptif`) ; `null` : ils acceptent. PUR. */
export function refusDEchanger(s: EnJeu, compagnie: IdDeCompagnie, rendu: string, recu: string): RaisonDuRefus | null {
  const refus = refusDAgir(s, compagnie);
  if (refus) return refus;
  const [a, b] = [captifDe(s, rendu), captifDe(s, recu)];
  if (!a || !decideDuCaptif(s, compagnie, a)) return { motif: 'captifHorsDePortee' };
  if (!b || !estDesSiens(s, compagnie, b)) return { motif: 'captifDesAutres' };
  if (dejaRegle(s, compagnie, rendu) || dejaRegle(s, compagnie, recu)) return { motif: 'captifARegler' };
  if (!auxMainsDeLIA(s, b)) return { motif: 'captifDUnJoueur' };
  return a.faction !== undefined && a.faction === factionGardienne(s, b) && prixDuCaptif(s, a) >= prixDuCaptif(s, b) ? null : { motif: 'echangeInegal' };
}

/** Le détenu de la compagnie `compagnie`, ou les hommes captifs de sa faction, d'id `id`, et ce qu'il en coûte de les libérer ; `undefined` : aucun des siens. PUR. */
function leSien(s: EnJeu, compagnie: IdDeCompagnie, id: string): { montant: number | undefined; captif?: Captif } | undefined {
  const detenu = detentionDe(s, id);
  if (detenu) return detenu.compagnie === compagnie ? { montant: detenu.amende } : undefined;
  const captif = captifDe(s, id);
  return captif && estDesSiens(s, compagnie, captif) ? { montant: captif.rancon, captif } : undefined;
}

/** Ce qui refuse à la compagnie `compagnie` de payer l'amende ou la rançon du sien `id` : il n'est pas des siens, on n'en demande pas, ou ses bourses n'y suffisent pas ; `null` : elle paie. PUR. */
export function refusDeRacheter(s: EnJeu, compagnie: IdDeCompagnie, id: string): RaisonDuRefus | null {
  const refus = refusDAgir(s, compagnie);
  if (refus) return refus;
  const sien = leSien(s, compagnie, id);
  if (!sien) return { motif: 'captifDesAutres' };
  if (dejaRegle(s, compagnie, id)) return { motif: 'captifARegler' };
  if (sien.montant === undefined) return { motif: 'sansRancon' };
  return refusDePayer(s, { detenu: detentionDe(s, id) }, sien.montant, compagnie);
}

/** Ce qui refuse au détenu `id` de la compagnie `compagnie` de tenter l'évasion au tour : il n'est pas des siens ; un interlude est ouvert, où elle se joue en Activité ; il a essayé cette
 *  semaine ; ou nul n'est en état de la tenter (`evadeursPossibles`) ; `null` : elle se joue. PUR. DSLF 095 l.5 */
export function refusDeSEvader(s: EnJeu, compagnie: IdDeCompagnie, id: string): RaisonDuRefus | null {
  const refus = refusDAgir(s, compagnie);
  if (refus) return refus;
  const detenu = detentionDe(s, id);
  if (detenu?.compagnie !== compagnie) return { motif: 'captifDesAutres' };
  if (dejaRegle(s, compagnie, id)) return { motif: 'captifARegler' };
  if (s.interlude) return { motif: 'interludeDejaOuvert' };
  if (essaiRecent(s, detenu.essai)) return { motif: 'essaiRecent' };
  return evadeursPossibles(s, id, lEvasion(s)).length ? null : { motif: 'unableToAct' };
}

export const lEvasion = (s: EnJeu) => garanti(activityById(EVASION, s.catalogue), EVASION, 'Activité d’évasion');

/** Écrit la minute `essai` de l'essai tenté sur le captif, ou par le détenu, `id`. */
function noterLEssai(get: Get, set: SetFn, id: string, essai = get().gameTime): void {
  const lot = captifDe(get(), id)?.lot;
  if (!lot) return ecrireLeDetenu(set, id, (d) => ({ ...d, essai }));
  ecrireLesPrisonniers(get, set, captifDe(get(), id)!.lieu, (lots) => lots.map((l) => (l.id === id ? { ...l, essai } : l)));
}

/** L'enrôlement du captif `c` par la compagnie `compagnie` : le Test de Commandement de ses membres debout, et celui de Calme, à sa valeur `base`, du captif ou d'un homme du
 *  lot. PUR. LDB 09 l.124 */
export function epreuveDEnrolement(s: EnJeu, compagnie: IdDeCompagnie, c: Captif) {
  const cat = catalogueDu(s);
  const [enroler, refuser] = (['enroler', 'refuser'] as const).map((cle) => testDeRegle(REGLE_DES_PRISONNIERS.id, cle, cat));
  const oppose = c.detenu?.heros ?? spawnEnemy({ ref: troupesDe(c.lot!.hommes)[0].id }, c.id, undefined, sourceDeLaGraine, undefined, cat);
  return {
    refuser, base: testValue(oppose, { skill: refuser.skill }, undefined, cat),
    etape: garanti(monoStep({
      id: `enrolement-${c.id}`, kind: 'enrolement', label: dataLabel(c.nom ?? t('tour.journal.prisonniers.hommes', { n: c.nombre })), difficulty: enroler.difficulty, stake: derivedStake(REGLE_DES_PRISONNIERS, cat),
      test: { skill: enroler.skill }, groupe: { membres: membresDebout(s, compagnie) }, meta: { captif: c.id, compagnies: [compagnie] },
    }, cat), c.id, 'Test d’enrôlement'),
  };
}

/** Les chances, en pour cent, que l'épreuve `epreuve` enrôle le captif : la part des paires de dés que gagne qui parle. PUR. LDB 12 l.160 ; CRB 024 l.81-83 */
export function chanceDEnrolement({ etape, refuser, base }: ReturnType<typeof epreuveDEnrolement>, cat: Catalogue): number {
  const siens = jetsDesCentDes(cibleDuTest(base, refuser.difficulty, 0, getTestPolicy(cat)), cat).map((jet) => ({ ...jet, base }));
  const gagnes = jetsDesCentDes(cibleDe({ ...etape, target: garanti(etape.target, etape.id, 'cible du Test d’enrôlement') }), cat).reduce((n, jet) => n + siens.filter((aT) => resoudreOppositionDeCascade(jet, { aT }, etape.base, cat).winner === 'defenseur').length, 0);
  return Math.round(gagnes / 100);
}

/** Ouvre l'enrôlement du captif `c` (`epreuveDEnrolement`), le Calme jeté d'abord. */
function tenterDEnroler(get: Get, set: SetFn, compagnie: IdDeCompagnie, c: Captif): void {
  const { etape, refuser, base } = epreuveDEnrolement(get(), compagnie, c);
  noterLEssai(get, set, c.id);
  openSequence(get, set, { title: dataLabel(garanti(entreeDe('regles', REGLE_DES_PRISONNIERS.id, get().catalogue), REGLE_DES_PRISONNIERS.id, 'règle des prisonniers').label), purpose: 'test', steps: [{
    ...etape, meta: { ...etape.meta, opposed: { test: { skill: refuser.skill }, aT: { ...jetSansPorteur(get, { skill: refuser.skill }, base, refuser.difficulty), base }, attackerName: garanti(etape.label, etape.id, 'nom du captif'), difficulty: DIFFICULTE_PAR_DEFAUT } },
  }] });
}

/** Les hommes du captif `c` qui suivraient la compagnie de `heros` à `dr` DR : lui seul en fiche ; d'un lot, le Bonus de Sociabilité et le DR. PUR. LDB 09 l.124 */
export const enrolesPar = (s: EnJeu, { nombre }: Captif, heros: Combatant, dr = 0): number =>
  Math.min(nombre, Math.max(1, bonusDe(heros, 'sociabilite', undefined, catalogueDu(s)) + Math.max(0, dr)));

/** L'enrôlement tenté à l'étape `step` : gagné, un captif en fiche suit la compagnie, et d'un lot, le Bonus de Sociabilité de qui a parlé et son DR ; sinon il reste fidèle aux
 *  siens, fait `fideles`. LDB 09 l.124 */
function jugerLEnrolement(get: Get, set: SetFn, step: CascadeStep): void {
  const s = get();
  const c = captifDe(s, garanti(step.meta?.captif, step.id, 'captif'));
  const [compagnie] = garanti(step.meta?.compagnies, step.id, 'compagnie qui enrôle');
  if (!c || !compagnieParId(s, compagnie)) return;
  const jet = garanti(step.result, step.id, 'jet de l’enrôlement');
  const conclure = (hommes: number): void => decider(get, set, compagnie, { captif: c.id, sort: 'enrolement', hommes, essai: garanti(c.essai, c.id, 'minute de l’essai') });
  if (!jet.success || (estJete(jet) && jet.statuQuo)) {
    direLeSort(get, 'fideles', c, c.nombre);
    return conclure(0);
  }
  const heros = garanti(placeDuHeros(s, garanti(step.actorId, step.id, 'héros qui enrôle')), step.id, 'héros qui enrôle').heros;
  const dr = (estJete(jet) ? oppositionDeLEtape(step, jet, s.catalogue)?.netSL : undefined) ?? jet.sl;
  conclure(enrolesPar(s, c, heros, dr));
}

/** La compagnie `compagnie` livre le captif `c` à la justice du lieu : la prime de son mandat lui est versée, il répond de son délit sans plus de mandat, et passe en
 *  jugement ; ce que le jugement n'emprisonne pas est libre (`relacherLeCaptif`). DSLF 102 l.21-25 ; DSLF 085 l.5-11 */
function livrerALaJustice(get: Get, set: SetFn, compagnie: IdDeCompagnie, c: Captif): void {
  const { heros } = garanti(c.detenu, c.id, 'captif livré');
  const mandat = mandatDuTribunal(heros.casier, c.lieu);
  if (mandat) toucherLaRancon(get, set, { lieu: c.lieu, gardien: compagnie }, mandat.vivant);
  const gravite = heros.casier?.gravite ?? mandat?.gravite;
  ecrireLeCasier(get, set, heros, (casier) => (gravite ? avecLeDelit(sansMandat(casier), { gravite }) : sansMandat(casier)));
  ecrireLeDetenu(set, c.id, ({ amende: _rancon, ...d }) => d);
  direLeSort(get, 'livres', c, 1);
  jouerLesOpsDuTour(get, set, {
    heros: c.id, label: garanti(entreeDe('effectTables', TABLE_DU_CAPTIF, get().catalogue), TABLE_DU_CAPTIF, 'table de la justice').label,
    ops: [{ op: 'rangeeDeTable', table: { id: TABLE_DU_CAPTIF }, value: 1 }], detenu: true,
  }, [{ verbe: 'relacherLeCaptif', captif: c.id }]);
}

/** La compagnie `compagnie` rend sa liberté au captif `c` qu'elle garde, ce dont se souviennent les siens et leur chef. */
function relacher(get: Get, set: SetFn, compagnie: IdDeCompagnie, c: Captif): void {
  rendreLaLiberte(get, set, c, 'relaches');
  noterLEntente(get, set, [c.faction], partiesDe(get(), [compagnie]), 'captifsRendus');
  const ref = chefRendu(get(), c);
  if (ref) juger(get, set, ref, compagnie, 'relache');
}

/** Règle `affaire`, que la compagnie `compagnie` a décidée ; rien si le captif n'est plus en jeu. */
function reglerLeCaptif(get: Get, set: SetFn, compagnie: IdDeCompagnie, affaire: CaptifARegler): void {
  if ('verse' in affaire) return toucherLaRancon(get, set, affaire, affaire.verse);
  if (affaire.sort === 'rachat') return acheverLeRachat(get, set, compagnie, affaire);
  const c = captifDe(get(), affaire.captif);
  if (!c) return;
  switch (affaire.sort) {
    case 'rancon': return demanderLaRancon(get, set, c);
    case 'liberation': return relacher(get, set, compagnie, c);
    case 'justice': return livrerALaJustice(get, set, compagnie, c);
    case 'enrolement':
      noterLEssai(get, set, c.id, affaire.essai);
      return affaire.hommes ? enrolerLeCaptif(get, set, c, compagnie, Math.min(affaire.hommes, c.nombre)) : undefined;
    case 'voie': {
      const voie = voieDe(get(), compagnie, affaire.activite);
      return voie && refusDeLaVoie(get(), compagnie, voie) === null ? finirLaCaptivite(get, set, c, compagnie, voie) : undefined;
    }
    case 'echange': {
      const contre = captifDe(get(), affaire.contre);
      if (contre) for (const x of [c, contre]) rendreLaLiberte(get, set, x, 'echanges');
    }
  }
}

/** Règle `affaire`, que décide la compagnie `compagnie` : tout de suite, ou au départ du tour si l'un de ses captifs est d'ailleurs (`captifDAilleurs`). */
function decider(get: Get, set: SetFn, compagnie: IdDeCompagnie, affaire: Extract<CaptifARegler, { captif: string }>): void {
  const enCause = [affaire.captif, ...(affaire.sort === 'echange' ? [affaire.contre] : [])].flatMap((id) => captifDe(get(), id) ?? []);
  if (enCause.some((c) => captifDAilleurs(get(), c))) laisserAuMonde(set, compagnie, affaire);
  else reglerLeCaptif(get, set, compagnie, affaire);
}

/** Règle ce que les compagnies ont laissé au monde (`Compagnie.captifsARegler`), dans leur ordre, chacun à la suite du précédent (`cloturer`). MyEdO/game#5325 */
function reglerLesCaptifs(get: Get, set: SetFn): void {
  const c = get().compagnies.find((x) => x.captifsARegler);
  if (!c) return;
  const { captifsARegler: [affaire, ...reste] = [], ...sans } = c;
  changerLaCompagnie(set, c.id, () => (reste.length ? { ...sans, captifsARegler: reste } : sans));
  const avant = comptePorteursDeSuite(get());
  if (affaire) reglerLeCaptif(get, set, c.id, affaire);
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'reglerLesCaptifs' }]);
}

/** Les actions que `creerActionsDesCaptifs` joue. */
export interface ActionsDesCaptifs {
  /** La compagnie `compagnie` décide du sort `sort` du captif de guerre `captif` qu'elle garde, ou que garde le lieu où elle se tient et qu'elle commande (noyau/sortDesCaptifs). Refus DIT
   *  (`refusDeDecider`). LDB 09 l.124 ; MyEdO/game#7707 */
  deciderDuCaptif: (compagnie: IdDeCompagnie, captif: IdDeCaptif, sort: SortDUnCaptif) => void;
  /** Elle rend le captif `rendu` contre `recu`, un des siens que garde l'IA. Refus DIT (`refusDEchanger`). MyEdO/game#7707 */
  echangerDesCaptifs: (compagnie: IdDeCompagnie, rendu: IdDeCaptif, recu: IdDeCaptif) => void;
  /** Elle finit la captivité du captif `captif` par l'Activité `activite` de sa faction. Refus DIT (`refusDeFinir`). MyEdO/game#5215 */
  deciderDeLaCaptivite: (compagnie: IdDeCompagnie, captif: IdDeCaptif, activite: IdDActivite) => void;
  /** Elle paie la rançon, ou l'amende, du sien `captif`. Refus DIT (`refusDeRacheter`). DSLF 090 l.9 ; MyEdO/game#7707 */
  racheterLeSien: (compagnie: IdDeCompagnie, captif: IdDeCaptif) => void;
  /** Le détenu `captif` de la compagnie `compagnie` tente l'évasion au tour de campagne. Refus DIT (`refusDeSEvader`). DSLF 095 ; MyEdO/game#7707 */
  tenterLEvasion: (compagnie: IdDeCompagnie, captif: IdDeCaptif) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  deciderDuCaptif: { classe: 'invité', qui: 'compagnieArg0' },
  echangerDesCaptifs: { classe: 'invité', qui: 'compagnieArg0' },
  deciderDeLaCaptivite: { classe: 'invité', qui: 'compagnieArg0' },
  racheterLeSien: { classe: 'invité', qui: 'compagnieArg0' },
  tenterLEvasion: { classe: 'invité', qui: 'compagnieArg0' },
} as const satisfies GestesDe<ActionsDesCaptifs>;

/** Les verbes des captifs. */
export function creerActionsDesCaptifs(get: Get, set: SetFn) {
  const jouer = (refus: RaisonDuRefus | null, f: () => void): void => (refus ? void refuserGeste(get, set, refus) : f());
  return {
    deciderDuCaptif: (compagnie: IdDeCompagnie, captif: IdDeCaptif, sort: SortDUnCaptif) => jouer(refusDeDecider(get(), compagnie, captif, sort), () =>
      (sort === 'enrolement' ? tenterDEnroler(get, set, compagnie, captifDe(get(), captif)!) : decider(get, set, compagnie, { captif, sort }))),
    echangerDesCaptifs: (compagnie: IdDeCompagnie, rendu: IdDeCaptif, recu: IdDeCaptif) => jouer(refusDEchanger(get(), compagnie, rendu, recu), () =>
      decider(get, set, compagnie, { captif: rendu, sort: 'echange', contre: recu })),
    deciderDeLaCaptivite: (compagnie: IdDeCompagnie, captif: IdDeCaptif, activite: IdDActivite) => jouer(refusDeFinir(get(), compagnie, captif, activite), () =>
      decider(get, set, compagnie, { captif, sort: 'voie', activite: activite as Id<'activity'> })),
    racheterLeSien: (compagnie: IdDeCompagnie, captif: IdDeCaptif) => jouer(refusDeRacheter(get(), compagnie, captif), () => {
      const c = captifDe(get(), captif);
      if (c?.lot) racheterLeCaptif(get, set, c, compagnie);
      else payerLAmende(get, set, captif);
    }),
    tenterLEvasion: (compagnie: IdDeCompagnie, captif: IdDeCaptif) => jouer(refusDeSEvader(get(), compagnie, captif), () => {
      noterLEssai(get, set, captif);
      ouvrirLEvasion(get, captif, lEvasion(get()));
    }),
  } satisfies FabriqueDuNoyau;
}

/** Les genres d'étape que ce module déclare. */
export const GENRES_D_ETAPE = ['enrolement'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** L'enrôlement d'un captif de guerre. LDB 09 l.124 */
    enrolement: entrepris((get, set, step) => jugerLEnrolement(get, set, step)),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    /** Les captifs laissés au monde (`Compagnie.captifsARegler`) — verbe de CLÔTURE (#1508) : tant qu'une séquence
     *  attend, ils s'y confient. MyEdO/game#5325 */
    reglerLesCaptifs: (get, set, fin) => (sequenceEnAttente(get()) ? confierLaSuite(set, [fin]) : reglerLesCaptifs(get, set)),
    /** Ce que la justice laisse d'un captif livré (`livrerALaJustice`) : libre, si nulle peine ne le tient ni ne l'a tué — verbe de CLÔTURE (#1508). MyEdO/game#7707 */
    relacherLeCaptif: (get, set, { captif }) => {
      const c = captifDe(get(), captif);
      if (c?.detenu?.heros.dead) liberer(get, set, c.detenu);
      else if (c) rendreLaLiberte(get, set, c, 'relaches');
    },
  },
} satisfies FragmentDeTables;
