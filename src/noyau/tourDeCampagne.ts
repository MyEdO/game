/**
 * LE TOUR DE CAMPAGNE (MyEdO/game#5753, #5695 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3) : chaque compagnie de
 * la carte reçoit un ordre (`ordonner`), celles de l'IA le leur à la révélation ; la révélation (`resoudreLeTour`) fait
 * partir les compagnies qui marchent, avance le temps d'un tour, puis, en clôture (`reprendreLeTour`), fait arriver celles
 * dont la marche s'achève, révèle les rencontres des camps hostiles réunis à un même lieu, et clôt le tour quand aucune
 * n'attend. Un seul écrivain de la position : l'op `deplacerCompagnie`.
 */
import type { Get, Set } from './flowTypes';
import type { Compagnie, Jeu } from './etat';
import type { GesteFermable } from './actionsDuNoyau';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables } from './tablesPosees';
import type { IdDeCompagnie, IdDeRoute } from './designations';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Designe, FaitDuTour } from '../engine/journal';
import { attitudeEnvers, memeTenant, noeudDe, tenantDe } from '../engine/factions';
import { MINUTES_PER_DAY } from '../engine/clock';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { otherEnd, placeById, routesFrom, type MapRoute } from './worldMap';
import { condCtx } from './bourseFlow';
import { devisDeTrajet } from './travelFlow';
import { jouerLesOpsDuMonde } from './opsDuMonde';
import { comptePorteursDeSuite, confierLaSuite } from './combatEffects';
import { jouerPourLIA } from './cascade';
import { surfaceTientLaMain } from './modalArbiter';
import { refuserGeste } from './refusVisible';
import { battleRng } from './battleRng';
import { WORLD_STEP_OWNER } from './pendings';
import { t } from '../i18n';
import { makeRNG } from '../engine/dice';
import { catalogueDu } from '../engine/catalogueDu';
import { sceneDuRegistre } from './monde/registreDesScenes';

/** L'ordre d'une compagnie pour un tour : tenir son lieu, ou marcher par la route `route` vers le lieu `vers`. */
export type OrdreDeCampagne = { verbe: 'tenir' } | { verbe: 'deplacer'; route: IdDeRoute; vers: RefDeLieu };

/** La marche d'une compagnie, qui survit aux tours jusqu'à son arrivée (`arrivee`, minute de jeu) ; sa position reste
 *  `Compagnie.position`, `null` en route. */
export interface TrajetDuTour { route: IdDeRoute; depuis: RefDeLieu; vers: RefDeLieu; arrivee: number }

/** Une rencontre révélée : le lieu, et les deux camps de compagnies qui s'y affrontent. */
export interface RencontreDuTour { lieu: RefDeLieu; camps: readonly [IdDeCompagnie[], IdDeCompagnie[]] }

/** Le tour de campagne : son numéro, son début (`gameTime`), la graine de reprise du tirage à son ouverture, les ordres
 *  donnés, les marches en cours et les rencontres révélées. `rencontres` non vide : le tour est révélé et les attend ;
 *  vide : il attend ses ordres. */
export interface TourDeCampagne {
  numero: number;
  debut: number;
  graine: number;
  ordres: Partial<Record<IdDeCompagnie, OrdreDeCampagne>>;
  trajets: Partial<Record<IdDeCompagnie, TrajetDuTour>>;
  rencontres: RencontreDuTour[];
}

/** Ce que le jeu déclare du tour : sa durée en minutes, et l'id de la rencontre, à ancre `adversaire`, que porte la
 *  scène de chaque lieu de la carte (`MapPlace.scene`). */
export interface ReglageDuTour { duree: number; rencontre: string }

const TENIR: OrdreDeCampagne = { verbe: 'tenir' };

/** Le tour 1 d'une partie neuve ouverte à la minute `debut` aux dés de la graine `graineDeLaPartie` : sa graine est la
 *  graine de reprise du tirage à l'ouverture (`RNGAGraine.graine`). */
export const premierTour = (debut: number, graineDeLaPartie: number): TourDeCampagne =>
  ({ numero: 1, debut, graine: makeRNG(graineDeLaPartie).graine(), ordres: {}, trajets: {}, rencontres: [] });

/** Ce qui refuse le réglage `r` sur la carte de `s` : une durée non entière ou nulle, un lieu dont la scène manque au
 *  registre des scènes (`sceneDuRegistre`) ou ne porte pas la rencontre du réglage à ancre `adversaire` ; `null` s'il est
 *  admis. */
export function refusDuReglageDuTour(r: ReglageDuTour, s: Pick<Jeu, 'worldMap'>): string | null {
  if (!Number.isInteger(r.duree) || r.duree <= 0) return t('tour.reglage.duree', { duree: r.duree });
  for (const lieu of s.worldMap?.places ?? []) {
    const doc = sceneDuRegistre(lieu.scene.id);
    if (!doc) return t('tour.reglage.sceneAbsente', { lieu: lieu.label, scene: lieu.scene.id });
    if (!doc.encounters?.some((e) => e.id === r.rencontre && e.adversaire !== undefined)) {
      return t('tour.reglage.sansRencontre', { lieu: lieu.label, scene: lieu.scene.id, rencontre: r.rencontre });
    }
  }
  return null;
}

const aUnMembreVivant = (s: Jeu, id: IdDeCompagnie): boolean => effectifDeLaCompagnie(s, id).some((h) => !h.dead);

/** Les routes du lieu `lieu` ouvertes à la marche (`routesFrom`, mode `pied`, hors mer). */
const routesAPied = (s: Jeu, lieu: IdDeLieu): MapRoute[] =>
  (s.worldMap ? routesFrom(s.worldMap, lieu, condCtx(() => s)) : []).filter((r) => r.modes.includes('pied') && !r.sea);

/** Les ordres que la compagnie `compagnie` peut recevoir : tenir, et marcher par chaque route à pied de son lieu. */
function ordresPossibles(s: Jeu, compagnie: IdDeCompagnie): OrdreDeCampagne[] {
  const lieu = compagnieParId(s, compagnie)?.position?.lieu;
  if (lieu === undefined) return [TENIR];
  return [TENIR, ...routesAPied(s, lieu).map((r): OrdreDeCampagne => ({ verbe: 'deplacer', route: r.id, vers: { lieu: otherEnd(r, lieu) } }))];
}

const memeOrdre = (a: OrdreDeCampagne, b: OrdreDeCampagne): boolean =>
  a.verbe === 'tenir' ? b.verbe === 'tenir'
    : b.verbe === 'deplacer' && a.route === b.route && a.vers.lieu === b.vers.lieu && a.vers.etablissement === b.vers.etablissement;

/** Le tour déclaré : un réglage et un tour ; sinon le refus. */
const refusSansTour = (s: Jeu): string | null => (s.reglageDuTour && s.tourDeCampagne ? null : t('tour.refus.aucunTour'));

/** Refus du verbe `ordonner` : aucun tour déclaré, tour révélé, compagnie inconnue, en route (son trajet la mène), sans
 *  membre vivant, hors carte, ou ordre hors de l'offre (`ordresPossibles`) ; `null` : l'ordre est donné. Verdict UNIQUE du
 *  verbe et de son offre (`ordresOfferts`). PUR. */
function refusDOrdonner(s: Jeu, compagnie: IdDeCompagnie, ordre: OrdreDeCampagne): string | null {
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  if (s.tourDeCampagne!.rencontres.length) return t('tour.refus.revele');
  const c = compagnieParId(s, compagnie);
  if (!c) return t('tour.refus.compagnieInconnue', { compagnie });
  if (s.tourDeCampagne!.trajets[compagnie]) return t('tour.refus.enRoute', { compagnie: c.label });
  if (!aUnMembreVivant(s, compagnie)) return t('tour.refus.sansMembre', { compagnie: c.label });
  if (!c.position || !noeudDe(s.worldMap, c.position)) return t('tour.refus.horsCarte', { compagnie: c.label });
  return ordresPossibles(s, compagnie).some((o) => memeOrdre(o, ordre)) ? null : t('tour.refus.horsOffre');
}

/** L'offre des ordres de la compagnie `compagnie` (`ordonner`) : chaque ordre possible et son refus, `refusDOrdonner`.
 *  PUR. */
export const ordresOfferts = (s: Jeu, compagnie: IdDeCompagnie): GesteFermable[] =>
  ordresPossibles(s, compagnie).map((ordre) => ({ geste: { verbe: 'ordonner', args: [compagnie, ordre] }, refus: refusDOrdonner(s, compagnie, ordre) }));

/** Refus du verbe `resoudreLeTour` : aucun tour déclaré, en combat, sous une fenêtre qui tient la main
 *  (`surfaceTientLaMain`), tour déjà révélé, ou la compagnie du groupe sur la carte avec un membre vivant (garde du lot A,
 *  plan § 3.4) ; `null` : le tour se résout. Verdict UNIQUE du verbe et de son offre (`gesteDeResoudreLeTour`). PUR. */
function refusDeResoudreLeTour(s: Jeu): string | null {
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  if (s.battle) return t('tour.refus.enCombat');
  if (surfaceTientLaMain(s)) return t('tour.refus.mainTenue');
  if (s.tourDeCampagne!.rencontres.length) return t('tour.refus.revele');
  const groupe = compagnieParId(s, s.compagnieDuGroupe);
  return groupe?.position && aUnMembreVivant(s, s.compagnieDuGroupe) ? t('tour.refus.groupeSurLaCarte') : null;
}

/** L'offre de résoudre le tour (`resoudreLeTour`) : son refus, `refusDeResoudreLeTour`. PUR. */
export const gesteDeResoudreLeTour = (s: Jeu): GesteFermable =>
  ({ geste: { verbe: 'resoudreLeTour', args: [] }, refus: refusDeResoudreLeTour(s) });

/** L'ordre que l'IA donne à la compagnie `id` sous son profil : sans `ordres`, tenir ; sous `conquerir`, marcher par la
 *  route du premier pas vers le lieu le plus proche (Dijkstra en km sur les routes à pied, égalité par id) dont le tenant
 *  n'est pas sa faction ; tenir sur un tel lieu, ou s'il n'en est aucun. Aucun dé. PUR. */
export function ordreDeLIA(s: Jeu, id: IdDeCompagnie): OrdreDeCampagne {
  const c = compagnieParId(s, id);
  const profil = c?.pilotage ? s.profilsDeCompagnie[c.pilotage.profil] : undefined;
  const depart = c?.position?.lieu;
  if (profil?.ordres?.cible !== 'conquerir' || depart === undefined) return TENIR;
  const faction = c!.faction;
  const aConquerir = (lieu: IdDeLieu) => faction === undefined || !memeTenant(tenantDe(s, { lieu }), { faction: { id: faction } });
  const distance = new Map<IdDeLieu, number>([[depart, 0]]);
  const premierPas = new Map<IdDeLieu, MapRoute>();
  const atteints = new Set<IdDeLieu>();
  for (;;) {
    let ici: IdDeLieu | undefined;
    for (const [lieu, d] of distance) {
      if (atteints.has(lieu)) continue;
      if (ici === undefined || d < distance.get(ici)! || (d === distance.get(ici)! && lieu < ici)) ici = lieu;
    }
    if (ici === undefined) return TENIR;
    atteints.add(ici);
    if (aConquerir(ici)) {
      const pas = premierPas.get(ici);
      return pas ? { verbe: 'deplacer', route: pas.id, vers: { lieu: otherEnd(pas, depart) } } : TENIR;
    }
    for (const r of routesAPied(s, ici)) {
      const la = otherEnd(r, ici);
      const d = distance.get(ici)! + r.km;
      if (atteints.has(la) || (distance.has(la) && distance.get(la)! <= d)) continue;
      distance.set(la, d);
      premierPas.set(la, premierPas.get(ici) ?? r);
    }
  }
}

/** Les rencontres du monde `s`, lieu par lieu dans l'ordre de `worldMap.places` : les compagnies présentes à membre vivant
 *  se partagent en deux camps, la première et toute compagnie qui ne lui est pas hostile, puis celles qui lui sont hostiles
 *  (`hostile` dans un sens ou l'autre, `attitudeEnvers` ; sans faction : neutre) ; un second camp vide ne fait aucune
 *  rencontre. PUR. */
export function rencontresDuMonde(s: Jeu & Partial<CatalogueDeLaPartie>): RencontreDuTour[] {
  const monde = { attitudes: s.attitudes, cat: catalogueDu(s) };
  const hostiles = (a: Compagnie, b: Compagnie) => a.faction !== undefined && b.faction !== undefined
    && (attitudeEnvers(monde, a.faction, b.faction) === 'hostile' || attitudeEnvers(monde, b.faction, a.faction) === 'hostile');
  return (s.worldMap?.places ?? []).flatMap((p): RencontreDuTour[] => {
    const presentes = s.compagnies.filter((c) => c.position?.lieu === p.id && aUnMembreVivant(s, c.id));
    const adverses = presentes.filter((c) => hostiles(presentes[0], c));
    if (!adverses.length) return [];
    return [{ lieu: { lieu: p.id }, camps: [presentes.filter((c) => !adverses.includes(c)).map((c) => c.id), adverses.map((c) => c.id)] }];
  });
}

const designeLaCompagnie = (s: Jeu, id: IdDeCompagnie): Designe => ({ id, nom: compagnieParId(s, id)?.label ?? id });
const designeLeLieu = (s: Jeu, ref: RefDeLieu): Designe => ({ id: ref.lieu, nom: (s.worldMap && placeById(s.worldMap, ref.lieu)?.label) ?? ref.lieu });

/** Écrit le fait du tour `fait` au journal du noyau, en entrée de sorte `tour`. */
const journaliser = (get: Get, fait: FaitDuTour): void => get().ecrireAuJournal({ sorte: 'tour', fait });

/** Joue l'op du monde `deplacerCompagnie` de la compagnie `id` vers `vers` (`null` : sur la route). */
function deplacer(get: Get, set: Set, id: IdDeCompagnie, vers: RefDeLieu | null): void {
  const ecrite = vers && { lieu: { id: vers.lieu }, ...(vers.etablissement ? { etablissement: { id: vers.etablissement } } : {}) };
  jouerLesOpsDuMonde(get, set, [{ op: 'deplacerCompagnie', compagnie: { id }, vers: ecrite }], { rng: battleRng(), referent: () => undefined, heros: () => [] });
}

const avecLeTour = (set: Set, changer: (tour: TourDeCampagne) => TourDeCampagne): void =>
  set((s: Jeu) => ({ tourDeCampagne: s.tourDeCampagne && changer(s.tourDeCampagne) }));

/** Étape 1 : chaque compagnie pilotée sans ordre que l'offre admet donne le sien par `jouerPourLIA` et le verbe
 *  `ordonner`, au siège du monde (`WORLD_STEP_OWNER`). */
function donnerLesOrdresDeLIA(get: Get): void {
  for (const { id } of get().compagnies) {
    const s = get();
    if (!compagnieParId(s, id)?.pilotage || s.tourDeCampagne!.ordres[id]) continue;
    const ordre = ordreDeLIA(s, id);
    if (refusDOrdonner(s, id, ordre) === null) jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => actions.ordonner(id, ordre));
  }
}

/** Étape 2 : chaque ordre révélé s'écrit au journal ; chaque compagnie qui marche pose son trajet, son arrivée lue sur le
 *  devis de sa marche à pied (`devisDeTrajet`, son effectif vivant, chaque jour entamé comptant 24 h), et prend la route. */
function revelerEtPartir(get: Get, set: Set): void {
  for (const { id } of get().compagnies) {
    const s = get();
    const { numero, debut, ordres } = s.tourDeCampagne!;
    const ordre = ordres[id];
    if (!ordre) continue;
    journaliser(get, { genre: 'ordre', numero, compagnie: designeLaCompagnie(s, id), vers: ordre.verbe === 'tenir' ? null : designeLeLieu(s, ordre.vers) });
    const depuis = compagnieParId(s, id)?.position;
    const route = ordre.verbe === 'deplacer' ? s.worldMap?.routes.find((r) => r.id === ordre.route) : undefined;
    if (ordre.verbe !== 'deplacer' || !route || !depuis) continue;
    const plan = devisDeTrajet(s, effectifDeLaCompagnie(s, id).filter((h) => !h.dead), route, depuis.lieu, 'pied').plan;
    if (!plan) continue;
    const arrivee = debut + (plan.days - 1) * MINUTES_PER_DAY + Math.round(plan.hoursLastDay * 60);
    avecLeTour(set, (tour) => ({ ...tour, trajets: { ...tour.trajets, [id]: { route: route.id, depuis, vers: ordre.vers, arrivee } } }));
    deplacer(get, set, id, null);
    journaliser(get, { genre: 'depart', numero, compagnie: designeLaCompagnie(get(), id), vers: designeLeLieu(s, ordre.vers), arrivee });
  }
}

/** Étapes 4 à 6, clôture du temps du tour : les arrivées échues, les rencontres révélées, et sans rencontre, la clôture du
 *  tour (numéro suivant, début à `gameTime`, ordres vidés, graine de reprise du tirage). */
function reprendreLeTour(get: Get, set: Set): void {
  const numero = get().tourDeCampagne!.numero;
  for (const { id } of get().compagnies) {
    const trajet = get().tourDeCampagne!.trajets[id];
    if (!trajet || trajet.arrivee > get().gameTime) continue;
    deplacer(get, set, id, trajet.vers);
    avecLeTour(set, (tour) => ({ ...tour, trajets: Object.fromEntries(Object.entries(tour.trajets).filter(([c]) => c !== id)) }));
    journaliser(get, { genre: 'arrivee', numero, compagnie: designeLaCompagnie(get(), id), lieu: designeLeLieu(get(), trajet.vers) });
  }
  const s = get();
  const rencontres = rencontresDuMonde(s);
  for (const r of rencontres) {
    journaliser(get, { genre: 'rencontre', numero, lieu: designeLeLieu(s, r.lieu), camps: [r.camps[0].map((c) => designeLaCompagnie(s, c)), r.camps[1].map((c) => designeLaCompagnie(s, c))] });
  }
  if (rencontres.length) return avecLeTour(set, (tour) => ({ ...tour, rencontres }));
  avecLeTour(set, (tour) => ({ ...tour, numero: numero + 1, debut: get().gameTime, graine: battleRng().graine(), ordres: {} }));
  journaliser(get, { genre: 'cloture', numero });
}

export function creerActionsDuTourDeCampagne(get: Get, set: Set) {
  return {
    ordonner: (compagnie, ordre) => {
      const refus = refusDOrdonner(get(), compagnie, ordre);
      if (refus) return void refuserGeste(get, set, refus);
      avecLeTour(set, (tour) => ({ ...tour, ordres: { ...tour.ordres, [compagnie]: ordre } }));
    },
    resoudreLeTour: () => {
      const refus = refusDeResoudreLeTour(get());
      if (refus) return void refuserGeste(get, set, refus);
      donnerLesOrdresDeLIA(get);
      revelerEtPartir(get, set);
      const avant = comptePorteursDeSuite(get());
      get().avancerLeTemps(get().reglageDuTour!.duree);
      if (comptePorteursDeSuite(get()) > avant) return void confierLaSuite(set, [{ verbe: 'reprendreLeTour' }]);
      reprendreLeTour(get, set);
    },
  } satisfies FabriqueDuNoyau;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    /** Le tour reprend APRÈS l'entretien de son temps — verbe de CLÔTURE (#1508). */
    reprendreLeTour: (get, set) => reprendreLeTour(get, set),
  },
} satisfies FragmentDeTables;
