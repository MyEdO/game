/**
 * LE TOUR DE CAMPAGNE (MyEdO/game#5753, #5695 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3) : chaque compagnie de
 * la carte reçoit un ordre (`ordonner`), celles de l'IA le leur à la révélation ; la révélation (`resoudreLeTour`) fait
 * partir les compagnies qui marchent, avance le temps d'un tour, puis, en clôture (`reprendreLeTour`), fait arriver celles
 * dont la marche s'achève, révèle les rencontres des camps hostiles réunis à un même lieu, donne à une faction seule le
 * lieu qu'elle doit conquérir, et clôt le tour quand aucune n'attend. Une partie neuve pose les compagnies de départ de sa
 * carte (`poserLesCompagniesDeDepart`, plan § 3.12). Un seul écrivain de la position : l'op `deplacerCompagnie`.
 */
import type { Get, Set } from './flowTypes';
import type { Compagnie, Jeu } from './etat';
import type { GesteFermable } from './actionsDuNoyau';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { FragmentDeTables } from './tablesPosees';
import type { IdDeCompagnie, IdDeRoute } from './designations';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Designe, EntreeDuJournal, FaitDuTour } from '../engine/journal';
import type { Possession } from '../engine/possession';
import type { SaveGame } from './persistance/save';
import type { GameOp } from '../engine/ops';
import type { Id } from '../data/schemas/grammaire/ref';
import type { ProfilsDeCompagnie } from './profilsDeCompagnie';
import type { WorldMap } from './worldMap';
import { attitudeEnvers, memeTenant, noeudDe, tenantDe } from '../engine/factions';
import { MINUTES_PER_DAY } from '../engine/clock';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { otherEnd, placeById, routesFrom, type MapRoute } from './worldMap';
import { condCtx } from './bourseFlow';
import { AUCUNE_MARCHE, devisDeTrajet } from './travelFlow';
import { garanti } from '../lib/garanti';
import { jouerLesOpsDuMonde } from './opsDuMonde';
import { comptePorteursDeSuite, confierLaSuite } from './combatEffects';
import { jouerPourLIA } from './cascade';
import { creerLaCompagnie } from './partyFlow';
import { surfaceTientLaMain } from './modalArbiter';
import { refuserGeste } from './refusVisible';
import { battleRng } from './battleRng';
import { WORLD_STEP_OWNER } from './pendings';
import { t } from '../i18n';
import { fluxDerive, makeRNG } from '../engine/dice';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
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

/** Ce qui refuse les compagnies de départ de la carte `carte` (`MapPlace.compagnies`) sous les profils `profils` que le jeu
 *  déclare : une compagnie d'un profil qu'il ne déclare pas ; `null` si elles sont admises. */
export function refusDesCompagniesDeDepart(carte: Pick<WorldMap, 'places'>, profils: ProfilsDeCompagnie): string | null {
  for (const lieu of carte.places) {
    const inconnue = lieu.compagnies?.find((c) => !Object.keys(profils).includes(c.profil));
    if (inconnue) return t('tour.depart.profilInconnu', { lieu: lieu.label, compagnie: inconnue.label, profil: inconnue.profil });
  }
  return null;
}

/** Joue les ops du monde `ops`, sans référent ni héros visé. */
const jouerAuMonde = (get: Get, set: Set, ops: readonly GameOp[]): void =>
  void jouerLesOpsDuMonde(get, set, ops, { rng: battleRng(), referent: () => undefined, heros: () => [] });

/** Pose les compagnies de départ de la carte de `get` (`MapPlace.compagnies`, admises par `refusDesCompagniesDeDepart`),
 *  dans l'ordre de `worldMap.places` puis de chaque liste : chacune créée sous son profil (`creerLaCompagnie`), posée à son
 *  lieu et ralliée à sa faction par les ops du monde `deplacerCompagnie` et `changerDeFaction`. */
function poserLesCompagniesDeDepart(get: Get, set: Set): void {
  for (const lieu of get().worldMap?.places ?? []) {
    for (const { label, profil, faction } of lieu.compagnies ?? []) {
      creerLaCompagnie(get, set, label, profil);
      const { compagnies } = get();
      const { id } = compagnies[compagnies.length - 1];
      jouerAuMonde(get, set, [{ op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: lieu.id } } }, { op: 'changerDeFaction', compagnie: { id }, faction }]);
    }
  }
}

const aUnMembreVivant = (s: Jeu, id: IdDeCompagnie): boolean => effectifDeLaCompagnie(s, id).some((h) => !h.dead);

/** Le lieu `lieu` est-il à conquérir pour la faction `faction` : son tenant n'est pas elle (`tenantDe`) ; sans faction,
 *  tout lieu l'est. Lu par les ordres de l'IA (`ordreDeLIA`) et la prise sans combat (`prendreLesLieuxSansCombat`). */
const aConquerir = (s: Jeu, faction: Id<'faction'> | undefined, lieu: IdDeLieu): boolean =>
  faction === undefined || !memeTenant(tenantDe(s, { lieu }), { faction: { id: faction } });

/** Les routes du lieu `lieu` ouvertes à la marche (`routesFrom`, mode `pied`, hors mer). */
const routesAPied = (s: Jeu, lieu: IdDeLieu): MapRoute[] =>
  (s.worldMap ? routesFrom(s.worldMap, lieu, condCtx(() => s)) : []).filter((r) => r.modes.includes('pied') && !r.sea);

/** Le plan de la marche à pied de la compagnie `id` par la route `route` depuis `lieu` : le devis de son effectif vivant
 *  (`devisDeTrajet`), parti au début de son tour, sans marche faite le jour ; `null` quand elle ne peut pas marcher. */
const planDeMarche = (s: Jeu, id: IdDeCompagnie, route: MapRoute, lieu: IdDeLieu) =>
  devisDeTrajet(s, effectifDeLaCompagnie(s, id).filter((h) => !h.dead), AUCUNE_MARCHE, route, lieu, 'pied').plan;

/** La marche que l'ordre `ordre` fait faire à la compagnie `id` : sa route, son départ et son plan (`planDeMarche`,
 *  `null` : elle ne peut pas marcher) ; `undefined` quand l'ordre ne la fait pas marcher (tenir, route absente de la
 *  carte, compagnie hors de tout lieu). */
function marcheOrdonnee(s: Jeu, id: IdDeCompagnie, ordre: OrdreDeCampagne) {
  const depuis = compagnieParId(s, id)?.position;
  const route = ordre.verbe === 'deplacer' ? s.worldMap?.routes.find((r) => r.id === ordre.route) : undefined;
  return route && depuis ? { route, depuis, plan: planDeMarche(s, id, route, depuis.lieu) } : undefined;
}

/** Les ordres que la compagnie `compagnie` peut recevoir : tenir, et marcher par chaque route à pied de son lieu dont la
 *  marche a un plan (`planDeMarche`). */
function ordresPossibles(s: Jeu, compagnie: IdDeCompagnie): OrdreDeCampagne[] {
  const lieu = compagnieParId(s, compagnie)?.position?.lieu;
  if (lieu === undefined) return [TENIR];
  return [TENIR, ...routesAPied(s, lieu).filter((r) => planDeMarche(s, compagnie, r, lieu))
    .map((r): OrdreDeCampagne => ({ verbe: 'deplacer', route: r.id, vers: { lieu: otherEnd(r, lieu) } }))];
}

const memeOrdre = (a: OrdreDeCampagne, b: OrdreDeCampagne): boolean =>
  a.verbe === 'tenir' ? b.verbe === 'tenir'
    : b.verbe === 'deplacer' && a.route === b.route && a.vers.lieu === b.vers.lieu && a.vers.etablissement === b.vers.etablissement;

/** Le tour déclaré : un réglage et un tour ; sinon le refus. */
const refusSansTour = (s: Jeu): string | null => (s.reglageDuTour && s.tourDeCampagne ? null : t('tour.refus.aucunTour'));

/** Refus du verbe `ordonner` : aucun tour déclaré, sous une fenêtre qui tient la main (`surfaceTientLaMain`), tour
 *  révélé, compagnie inconnue, en route (son trajet la mène), sans membre vivant, hors carte, marche sans plan par une route
 *  à pied de son lieu (`planDeMarche`), ou ordre hors de l'offre (`ordresPossibles`) ; `null` : l'ordre est donné. Verdict
 *  UNIQUE du verbe et de son offre (`ordresOfferts`). PUR. */
function refusDOrdonner(s: Jeu, compagnie: IdDeCompagnie, ordre: OrdreDeCampagne): string | null {
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  if (surfaceTientLaMain(s)) return t('tour.refus.mainTenue');
  if (s.tourDeCampagne!.rencontres.length) return t('tour.refus.revele');
  const c = compagnieParId(s, compagnie);
  if (!c) return t('tour.refus.compagnieInconnue', { compagnie });
  if (s.tourDeCampagne!.trajets[compagnie]) return t('tour.refus.enRoute', { compagnie: c.label });
  if (!aUnMembreVivant(s, compagnie)) return t('tour.refus.sansMembre', { compagnie: c.label });
  if (!c.position || !noeudDe(s.worldMap, c.position)) return t('tour.refus.horsCarte', { compagnie: c.label });
  const lieu = c.position.lieu;
  const route = ordre.verbe === 'deplacer' ? routesAPied(s, lieu).find((r) => r.id === ordre.route) : undefined;
  if (route && !planDeMarche(s, compagnie, route, lieu)) return t('tour.refus.sansPlan', { compagnie: c.label });
  return ordresPossibles(s, compagnie).some((o) => memeOrdre(o, ordre)) ? null : t('tour.refus.horsOffre');
}

/** L'offre des ordres de la compagnie `compagnie` (`ordonner`) : chaque ordre possible et son refus, `refusDOrdonner`.
 *  PUR. */
export const ordresOfferts = (s: Jeu, compagnie: IdDeCompagnie): GesteFermable[] =>
  ordresPossibles(s, compagnie).map((ordre) => ({ geste: { verbe: 'ordonner', args: [compagnie, ordre] }, refus: refusDOrdonner(s, compagnie, ordre) }));

/** Refus du verbe `resoudreLeTour` : aucun tour déclaré, en combat, sous une fenêtre qui tient la main
 *  (`surfaceTientLaMain`), tour déjà révélé, la compagnie du groupe sur la carte avec un membre vivant (garde du lot A,
 *  plan § 3.4), ou une compagnie dont l'ordre de marche n'a plus de plan (`marcheOrdonnee`) ; `null` : le tour se résout. Verdict UNIQUE du verbe et de son offre (`gesteDeResoudreLeTour`). PUR. */
function refusDeResoudreLeTour(s: Jeu): string | null {
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  if (s.battle) return t('tour.refus.enCombat');
  if (surfaceTientLaMain(s)) return t('tour.refus.mainTenue');
  if (s.tourDeCampagne!.rencontres.length) return t('tour.refus.revele');
  const groupe = compagnieParId(s, s.compagnieDuGroupe);
  if (groupe?.position && aUnMembreVivant(s, s.compagnieDuGroupe)) return t('tour.refus.groupeSurLaCarte');
  const { ordres } = s.tourDeCampagne!;
  const sansPlan = s.compagnies.find((c) => {
    const ordre = ordres[c.id];
    return ordre && marcheOrdonnee(s, c.id, ordre)?.plan === null;
  });
  return sansPlan ? t('tour.refus.ordreSansPlan', { compagnie: sansPlan.label }) : null;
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
    if (aConquerir(s, faction, ici)) {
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

const designeLaCompagnie = (s: Pick<Jeu, 'compagnies'>, id: IdDeCompagnie): Designe => ({ id, nom: compagnieParId(s, id)?.label ?? id });
const designeLeLieu = (s: Pick<Jeu, 'worldMap'>, ref: RefDeLieu): Designe => ({ id: ref.lieu, nom: (s.worldMap && placeById(s.worldMap, ref.lieu)?.label) ?? ref.lieu });

/** Écrit le fait du tour `fait` au journal du noyau, en entrée de sorte `tour`. */
const journaliser = (get: Get, fait: FaitDuTour): void => get().ecrireAuJournal({ sorte: 'tour', fait });

/** Joue l'op du monde `deplacerCompagnie` de la compagnie `id` vers `vers` (`null` : sur la route). */
function deplacer(get: Get, set: Set, id: IdDeCompagnie, vers: RefDeLieu | null): void {
  const ecrite = vers && { lieu: { id: vers.lieu }, ...(vers.etablissement ? { etablissement: { id: vers.etablissement } } : {}) };
  jouerAuMonde(get, set, [{ op: 'deplacerCompagnie', compagnie: { id }, vers: ecrite }]);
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
 *  plan de sa marche (`marcheOrdonnee`, que `refusDeResoudreLeTour` et `refusDOrdonner` garantissent, chaque jour entamé
 *  comptant 24 h), et prend la route. */
function revelerEtPartir(get: Get, set: Set): void {
  for (const { id } of get().compagnies) {
    const s = get();
    const { numero, debut, ordres } = s.tourDeCampagne!;
    const ordre = ordres[id];
    if (!ordre) continue;
    journaliser(get, { genre: 'ordre', numero, compagnie: designeLaCompagnie(s, id), vers: ordre.verbe === 'tenir' ? null : designeLeLieu(s, ordre.vers) });
    const marche = marcheOrdonnee(s, id, ordre);
    if (ordre.verbe !== 'deplacer' || !marche) continue;
    const { route, depuis } = marche;
    const plan = garanti(marche.plan, id, 'plan de la marche ordonnée');
    const arrivee = debut + (plan.days - 1) * MINUTES_PER_DAY + Math.round(plan.hoursLastDay * 60);
    avecLeTour(set, (tour) => ({ ...tour, trajets: { ...tour.trajets, [id]: { route: route.id, depuis, vers: ordre.vers, arrivee } } }));
    deplacer(get, set, id, null);
    journaliser(get, { genre: 'depart', numero, compagnie: designeLaCompagnie(get(), id), vers: designeLeLieu(s, ordre.vers), arrivee });
  }
}

/** Étapes 4 à 6, clôture du temps du tour : les arrivées échues, les rencontres révélées, la prise sans combat
 *  (`prendreLesLieuxSansCombat`), et sans rencontre, la clôture du tour (numéro suivant, début à `gameTime`, ordres vidés,
 *  graine de reprise du tirage). */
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
  prendreLesLieuxSansCombat(get, set);
  if (rencontres.length) return avecLeTour(set, (tour) => ({ ...tour, rencontres }));
  cloreLeTour(get, set);
}

/** Étape 6, la clôture du tour : numéro suivant, début à `gameTime`, ordres vidés, graine de reprise du tirage. */
function cloreLeTour(get: Get, set: Set): void {
  const numero = get().tourDeCampagne!.numero;
  avecLeTour(set, (tour) => ({ ...tour, numero: numero + 1, debut: get().gameTime, graine: battleRng().graine(), ordres: {} }));
  journaliser(get, { genre: 'cloture', numero });
}

/** Ce qu'une rencontre jouée dans sa partie dérivée rend au monde (`rendreLaRencontre`) : son lieu et son tour, son issue
 *  lue au camp du groupe, les compagnies de ses deux camps telles qu'elle les laisse, les possessions de leurs membres et
 *  son journal. */
export interface RapportDeRencontre {
  lieu: RefDeLieu;
  numero: number;
  issue: 'victoire' | 'defaite' | 'impasse';
  compagnies: Compagnie[];
  possessions: Possession[];
  journal: EntreeDuJournal[];
}

const compagniesDe = (r: RencontreDuTour): IdDeCompagnie[] => [...r.camps[0], ...r.camps[1]];
const idsDesMembres = (c: Compagnie): string[] => c.reserve.map((m) => m.heros.id);
const membresDe = (compagnies: readonly Compagnie[]): ReadonlySet<string> => new Set(compagnies.flatMap(idsDesMembres));

/** La partie dérivée de la première rencontre en attente de la sauvegarde du monde `monde` : sans scène ni journal, sa
 *  compagnie du groupe vide et hors carte, ses seules compagnies de la rencontre et les possessions de leurs membres, son
 *  tour réduit à cette rencontre, et le tirage du flux dérivé du tour à son lieu (`fluxDerive`). PUR. */
export function partieDeLaRencontre(monde: SaveGame): SaveGame {
  const { data } = monde;
  const tour = garanti(data.tourDeCampagne, 'tourDeCampagne', 'tour de la partie du monde');
  const rencontre = garanti(tour.rencontres[0], tour.numero, 'rencontre en attente du tour');
  const ids = new Set(compagniesDe(rencontre));
  const compagnies = data.compagnies.flatMap((c) => (c.id === data.compagnieDuGroupe ? [{ ...c, reserve: [], position: null }] : ids.has(c.id) ? [c] : []));
  const membres = membresDe(compagnies);
  const deLaRencontre = <T>(par: Partial<Record<IdDeCompagnie, T>>) => Object.fromEntries(Object.entries(par).filter(([id]) => ids.has(id)));
  return {
    ...monde,
    sceneLabel: designeLeLieu(data, rencontre.lieu).nom,
    data: {
      ...data, scene: null, party: [], journal: [], compagnies,
      possessions: data.possessions.filter((p) => membres.has(p.ownerId)),
      tourDeCampagne: { ...tour, ordres: deLaRencontre(tour.ordres), trajets: deLaRencontre(tour.trajets), rencontres: [rencontre] },
    },
    tirage: fluxDerive(tour.graine, tour.numero, cleDuNoeud(rencontre.lieu)).graine(),
  };
}

/** Le rapport de la rencontre jouée dans la partie dérivée `partie` (`partieDeLaRencontre`), d'issue `issue` : son lieu
 *  et son tour, les compagnies de ses camps, les possessions de leurs membres et son journal. PUR. */
export function rapportDeLaRencontre(partie: Pick<Jeu, 'tourDeCampagne' | 'compagnies' | 'possessions' | 'journal'>, issue: RapportDeRencontre['issue']): RapportDeRencontre {
  const tour = garanti(partie.tourDeCampagne, 'tourDeCampagne', 'tour de la partie dérivée');
  const rencontre = garanti(tour.rencontres[0], tour.numero, 'rencontre de la partie dérivée');
  const compagnies = compagniesDe(rencontre).map((id) => garanti(compagnieParId(partie, id), id, 'compagnie de la rencontre'));
  const membres = membresDe(compagnies);
  return {
    lieu: rencontre.lieu, numero: tour.numero, issue, compagnies,
    possessions: partie.possessions.filter((p) => membres.has(p.ownerId)), journal: [...partie.journal],
  };
}

const memeLieu = (a: RefDeLieu, b: RefDeLieu): boolean => cleDuNoeud(a) === cleDuNoeud(b);
/** `a` et `b` portent les mêmes ids, chacun autant de fois (multiensembles). */
const memesIds = (a: readonly string[], b: readonly string[]): boolean => {
  const [x, y] = [[...a].sort(), [...b].sort()];
  return x.length === y.length && x.every((id, i) => id === y[i]);
};

/** Refus de `rendreLaRencontre`, appel de l'hôte (`Partie.rendreLaRencontre`) : aucun tour déclaré, en combat, sous une
 *  fenêtre qui tient la main, aucune rencontre en attente, un rapport d'un autre lieu ou d'un autre tour que la première,
 *  d'autres compagnies que les siennes, une compagnie dont la réserve rendue ne porte pas exactement ses membres (un membre
 *  passé d'une compagnie à l'autre ou en double compris), ou une possession d'un autre propriétaire ; `null` : le rapport
 *  est rendu. PUR. */
function refusDeRendreLaRencontre(s: Jeu, rapport: RapportDeRencontre): string | null {
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  if (s.battle) return t('tour.refus.enCombat');
  if (surfaceTientLaMain(s)) return t('tour.refus.mainTenue');
  const rencontre = s.tourDeCampagne!.rencontres[0];
  if (!rencontre) return t('tour.refus.sansRencontre');
  if (rapport.numero !== s.tourDeCampagne!.numero || !memeLieu(rapport.lieu, rencontre.lieu)) return t('tour.refus.autreRencontre');
  const ids = compagniesDe(rencontre);
  if (!memesIds(rapport.compagnies.map((c) => c.id), ids)) return t('tour.refus.autresCompagnies');
  if (rapport.compagnies.some((c) => !memesIds(idsDesMembres(c), idsDesMembres(compagnieParId(s, c.id)!)))) return t('tour.refus.autresMembres');
  const membres = membresDe(rapport.compagnies);
  return rapport.possessions.every((p) => membres.has(p.ownerId)) ? null : t('tour.refus.autrePossession');
}

/** Le lieu `ref` passe à la faction `faction` (op `changerDeTenant`), fait `prise` au journal : la prise après une
 *  rencontre (`prendreLeLieu`) et sans combat (`prendreLesLieuxSansCombat`). */
function passerALaFaction(get: Get, set: Set, ref: RefDeLieu, faction: Id<'faction'>): void {
  const lieu = { lieu: { id: ref.lieu }, ...(ref.etablissement ? { etablissement: { id: ref.etablissement } } : {}) };
  jouerAuMonde(get, set, [{ op: 'changerDeTenant', lieu, tenant: { faction: { id: faction } } }]);
  const nom = entreeDe('factions', faction, catalogueDu(get()))?.label ?? faction;
  journaliser(get, { genre: 'prise', numero: get().tourDeCampagne!.numero, lieu: designeLeLieu(get(), ref), tenant: { id: faction, nom } });
}

/** La prise sans combat, valeur maison du tour, plan § 3.12 : chaque lieu, dans l'ordre de `worldMap.places`, où ne se
 *  tiennent que des compagnies à membre vivant d'une seule faction, et que cette faction doit conquérir (`aConquerir`),
 *  passe à elle (`passerALaFaction`). */
function prendreLesLieuxSansCombat(get: Get, set: Set): void {
  for (const p of get().worldMap?.places ?? []) {
    const s = get();
    const factions = new Set(s.compagnies.filter((c) => c.position?.lieu === p.id && aUnMembreVivant(s, c.id)).map((c) => c.faction));
    const [faction] = factions;
    if (factions.size === 1 && faction !== undefined && aConquerir(s, faction, p.id)) passerALaFaction(get, set, { lieu: p.id }, faction);
  }
}

/** La prise du lieu de la rencontre `r` à l'issue `issue` : si son tenant est une faction du camp vaincu, ou personne, la
 *  faction de la première compagnie du camp vainqueur devient son tenant (op `changerDeTenant`), fait `prise` au journal ;
 *  une impasse ne prend rien. Valeur maison du tour, plan § 3.8. */
function prendreLeLieu(get: Get, set: Set, r: RencontreDuTour, issue: RapportDeRencontre['issue']): void {
  if (issue === 'impasse') return;
  const [vainqueur, vaincu] = issue === 'victoire' ? r.camps : [r.camps[1], r.camps[0]];
  const s = get();
  const faction = compagnieParId(s, vainqueur[0])?.faction;
  const tenant = tenantDe(s, r.lieu);
  const tenuParLeVaincu = tenant === null || vaincu.some((id) => {
    const f = compagnieParId(s, id)?.faction;
    return f !== undefined && memeTenant(tenant, { faction: { id: f } });
  });
  if (faction !== undefined && tenuParLeVaincu) passerALaFaction(get, set, r.lieu, faction);
}

/** Rend au monde de `get` le rapport `rapport` de sa première rencontre en attente, jouée dans sa partie dérivée : la
 *  réserve de ses compagnies (jamais leur position ni leur faction) et les possessions de leurs membres remplacées, le
 *  compteur d'ids avancé au-delà des ids portés (`marquerLesIdsPortes`), son journal ajouté, son issue journalisée, la
 *  rencontre retirée, la prise du lieu (`prendreLeLieu`), puis la clôture du tour quand aucune n'attend plus. Rend le
 *  refus (`refusDeRendreLaRencontre`), sans rien écrire ; `null` : le rapport est rendu. */
export function rendreLaRencontre(get: Get, set: Set, rapport: RapportDeRencontre): string | null {
  const refus = refusDeRendreLaRencontre(get(), rapport);
  if (refus) return refus;
  const { numero, rencontres: [rencontre] } = get().tourDeCampagne!;
  const rendues = new Map(rapport.compagnies.map((c) => [c.id, c.reserve]));
  const membres = membresDe(rapport.compagnies);
  set((s: Jeu) => ({
    compagnies: s.compagnies.map((c) => (rendues.has(c.id) ? { ...c, reserve: rendues.get(c.id)! } : c)),
    possessions: [...s.possessions.filter((p) => !membres.has(p.ownerId)), ...rapport.possessions],
  }));
  get().marquerLesIdsPortes(rapport);
  if (rapport.journal.length) get().ecrireAuJournal(rapport.journal);
  const vainqueurs = rapport.issue === 'impasse' ? null : rencontre.camps[rapport.issue === 'victoire' ? 0 : 1].map((c) => designeLaCompagnie(get(), c));
  journaliser(get, { genre: 'issue', numero, lieu: designeLeLieu(get(), rencontre.lieu), vainqueurs });
  avecLeTour(set, (tour) => ({ ...tour, rencontres: tour.rencontres.slice(1) }));
  prendreLeLieu(get, set, rencontre, rapport.issue);
  if (!get().tourDeCampagne!.rencontres.length) cloreLeTour(get, set);
  return null;
}

export function creerActionsDuTourDeCampagne(get: Get, set: Set) {
  return {
    poserLesCompagniesDeDepart: () => poserLesCompagniesDeDepart(get, set),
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
