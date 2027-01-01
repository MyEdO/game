/** Ce que l'avance de l'horloge fait finir, hors de l'entretien d'une journée : effets, maladies du pas, premiers du jour. */
import type { Get, Set } from '../flowTypes';
import { type LigneDEntretien, ecrireLesLignes, lignesDEntretien } from './lignes';
import { MINUTES_PER_DAY, dayIndex, toDate } from '../../engine/clock';
import { attendSonDestin } from '../combat/hitModifiers';
import type { EntreeDuJournal } from '../../engine/journal';
import { matinDe, nourrirLesObjets } from '../../engine/magieDesObjets';
import {
  apresLeReport,
  avecLaBataille,
  betesALEntretien,
  betesEntretenues,
  ecrireActeur,
  ecrireLePorteur,
  inBattleId,
  laBeteEnJeu,
  minuteVecue,
  possessionsDesBetesTouchees,
} from '../monde/combatants';
import { regle } from '../../data/schemas/catalogue/catalogue';
import type { FicheDePnjGardee } from '../etatDesCompagnies';
import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { incubationPendantLeVoyage } from '../expositionAMaladie';
import { crochetsDeBlessure } from '../combat/perteHorsCoup';
import { avecLesDus } from '../maladiesALaPorte';
import { facteurDeTemps, tempsSuspendu } from '../../engine/suspension';
import { vivreLesMaladiesDeLaFiche } from '../../engine/rest';
import { avancerLesMaladies } from '../../engine/cycleDesMaladies';
import { tempsALEntretien } from '../../engine/disease';
import { engagerLesRecueillis } from '../shipCrew';
import { porteursABord } from '../conseilDeBord';
import { WORLD_STEP_OWNER } from '../pendings/cascade';
import { accosteEnToutLieu } from '../worldMap';
import { lotPerime, lotsHates, noterLeRepas } from '../../engine/provisions';
import type { CastPenalty, Combatant, ConditionInstance, ItemInstance } from '../../engine/types';
import { herosPlaces, reserveSoumiseALEntretien } from '../compagnies';
import { fichesGardees } from '../monde/sceneNpc';
import { coquesHorsBataille } from '../clockHooks';
import { persistHullWounds } from '../voyageEnMer/coque';
import { daterLesDurees, differerReveilDuDormeur, echoirPionsLies } from '../../engine/poseDesEtats';
import { pionLieEchu } from '../../engine/dureeDesEtats';
import {
  echoirLesEffets,
  echuAHorloge,
  finDEffet,
  purgerLesEtats,
  removeActiveEffects,
  suivreLaSuspension,
  syncDerivedConditions,
} from '../../engine/conditions';
import { isWeatherWarded, mettreALAbri, perilDExposition } from '../../engine/exposure';
import type { Applique } from '../../engine/faits';
import { meteoDuLieu, rendreLeCiel } from '../meteoDuLieu';
import { isIndoor } from '../monde/scene';
import { severiteDExposition } from '../../engine/ciel';
import { fateSaveOrDie } from '../../engine/fortune';
import { jouerLesFinsDEffet } from '../combat/testsSubis';
import { reunirLesBourses } from '../../engine/bourse';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { prisesEntieres, retirerLesUnites } from '../../engine/items/inventaire';
import { garderLesFichesDesPnj } from '../combatPlacement';
import { relacherLesTenues } from '../../engine/jauges';
import { coqueVisee, faitsDesVivres, navireVise } from '../navireOps';
import { touchActors } from '../combatOrParty';
import { t } from '../../i18n';
import { rechargerPourLAventure } from '../../engine/recharge';
import { rendreLesAvaries } from '../reparationEnRoute';
import { estVivante } from '../../engine/possession';
import { refermer } from '../stateFields';
import { cloreLAventureDesRunes } from '../defautsDeRune';


/** Purge les effets à durée d'HORLOGE arrivés à échéance (`untilTime` ≤ maintenant) : contrecoups
 *  d'incantation (LDB 46/40) ET buffs de sort à durée en minutes/heures/jours (LDB 47 — cascade #T3).
 *  Appelée par la COUTURE du temps (`purgeSurAvanceDHorloge`, tirée par `avancerLHorloge`) ET par
 *  l'entretien quotidien, sur les porteurs que l'horloge suit (`surLesPorteursDHorloge`).
 *  `ecoulees`, les minutes de l'avance, disent le jour franchi (`rendreLePremierDegat`) et les matins passés
 *  (`nourrirLesObjets`).
 *  RENVOIE les dissipations (reprises dans le rapport du jour au franchissement). */
export function purgeClockEffects(get: Get, set: Set, ecoulees = 0): LigneDEntretien[] {
  const { gameTime: now } = get();
  const nouveauJour = dayIndex(now) > dayIndex(now - ecoulees);
  const expiredLog: LigneDEntretien[] = [];
  surLesPorteursDHorloge(get, set, (h) => {
    if (attendSonDestin(get(), h)) return false;
    const purge = purgerLHorlogeDuPorteur(get, set, h, now);
    expiredLog.push(...lignesDEntretien(purge.lignes, h.id));
    const rendu = nouveauJour && rendreLePremierDegat(h);
    const matin: EntreeDuJournal[] = [];
    const nourri = nourrirLesObjets(h, now - ecoulees, now, matin, get().catalogue);
    expiredLog.push(...lignesDEntretien(matin, h.id));
    return purge.mute || rendu || nourri || purge.lignes.length > 0;
  });
  ecrireLesLignes(get, expiredLog);
  return expiredLog;
}

/** Date à l'heure courante, avant qu'elle avance, les durées d'horloge que les porteurs ont reçues sans elle (`daterLesDurees`). */
export function daterLesPosesSansHeure(get: Get, set: Set): void {
  const { gameTime } = get();
  surLesPorteursDHorloge(get, set, (h) => daterLesDurees(h, gameTime));
}

/** Ajoute à l'âge de chaque porteur vivant les Nouvel An passés depuis la minute `depuis` (règle
 *  `vieillissement-au-nouvel-an`). */
export function vieillirAuNouvelAn(get: Get, set: Set, depuis: number): void {
  const { catalogue: cat, gameTime } = get();
  surLesPorteursDHorloge(get, set, (h) => {
    if (h.dead || h.details?.age === undefined) return false;
    const ans = toDate(gameTime, cat).annee - toDate(Math.max(depuis, minuteVecue(get(), h.id) ?? depuis), cat).annee;
    if (ans <= 0 || !regle('vieillissement-au-nouvel-an', cat)) return false;
    h.details = { ...h.details, age: h.details.age + ans };
    return true;
  });
}

/** Le premier minuit que l'entretien quotidien n'a pas encore joué : aucune fiche ne vit au-delà. */
const minuitNonEntretenu = (s: Pick<Jeu, 'lastUpkeepDay'>): number => (s.lastUpkeepDay + 1) * MINUTES_PER_DAY;

/** Fait vivre aux maladies le pas d'horloge parti de la minute `depuis` : celles d'une fiche suivie jusqu'au minuit que
 *  l'entretien doit encore (`minuitNonEntretenu`), celles de l'équipage collectif jusqu'à l'heure, leurs minuits et ses repas à
 *  l'escale compris. Sous `maladie-mode` éteinte, ou son temps suspendu, une fiche ne vit pas ce temps, qui ne lui sera plus dû. Ce qu'elles doivent
 *  s'ouvre à la porte (`avecLesDus`) ; les lignes attendent le prochain bilan. LDB 20 l.10-14 ; MDG 72 l.34, MDG 75 l.7, l.31 ; ADE3 47 l.57 */
export function vivreLesMaladiesDuPas(get: Get, set: Set, depuis: number): void {
  const { gameTime, vessel, catalogue: cat } = get();
  const jusqua = Math.min(gameTime, minuitNonEntretenu(get()));
  const eteinte = regle('maladie-mode', cat) === 'off';
  const incubation = incubationPendantLeVoyage(get);
  const perdre = crochetsDeBlessure(get, set).onPerteHorsCoup;
  avecLesDus(get, set, (ouvrir, differer) => {
    const lignes: LigneDEntretien[] = [];
    surLesPorteursDHorloge(get, set, (h, { suivi, sceneId }) => {
      if (!suivi || h.dead || attendSonDestin(get(), h) || !(h.diseases?.length || h.finsDeSymptome)) return false;
      if (eteinte || tempsSuspendu(h)) for (const dz of h.diseases ?? []) dz.vecueJusqua = gameTime;
      else {
        const defer = differer(h, sceneId);
        lignes.push(...lignesDEntretien(vivreLesMaladiesDeLaFiche(h, { depuis, jusqua }, tempsALEntretien(defer, cat), defer, incubation && ((id) => incubation(h.id, id)), cat, perdre), h.id));
      }
      return true;
    });
    const equipage = porteursABord(get, set).find((p) => p.id === WORLD_STEP_OWNER);
    if (equipage) {
      const aTerre = vessel?.escale !== undefined && !accosteEnToutLieu(vessel, cat);
      lignes.push(...lignesDEntretien(avancerLesMaladies(equipage.porteur, depuis, gameTime, ouvrir, cat, () => {
        if (aTerre) noterLeRepas(equipage.porteur, 'repas', cat);
      })));
      equipage.ecrire();
    }
    ecrireLesLignes(get, lignes);
    garderPourLeBilan(set, lignes);
  });
}

/** Ceux dont l'entretien joue les Rounds et l'horloge hors combat : le groupe, la réserve suivie, les détenus, les bêtes et
 *  serviteurs suivis. MyEdO/game#5302 ; #6159 ; #6536 */
export const suivisDeLEntretien = (s: Jeu & CatalogueDeLaPartie): Combatant[] =>
  [...s.party, ...reserveSoumiseALEntretien(s).map((m) => m.heros), ...s.detenus.map((d) => d.heros), ...betesEntretenues(s).map((b) => b.heros)];

/** Joue `geste` sur chaque porteur que l'horloge suit : le groupe, les réservistes suivis (MyEdO/game#5302), les détenus,
 *  les bêtes et serviteurs suivis (`betesEntretenues`, #6159, #6536, #7726), la coque du trajet et celle du navire de campagne, les combattants
 *  d'une bataille en cours, les fiches de PNJ gardées et, hors d'une bataille, la coque du trajet. `geste` reçoit si l'entretien suit aussi ce porteur (un adversaire n'en
 *  est pas) et la scène qui garde sa fiche ; il rend `true` s'il a touché son porteur ; l'état s'écrit alors. */
function surLesPorteursDHorloge(get: Get, set: Set, geste: (h: Combatant, place: { suivi: boolean; sceneId?: string }) => boolean): void {
  const reserve = reserveSoumiseALEntretien(get()).map((m) => m.heros);
  const detenus = get().detenus.map((d) => d.heros);
  const gardees = fichesGardees(get());
  // Chaque porteur une fois, sur sa copie vivante : un héros ou un PNJ de scène en bataille l'est par sa copie, que la
  // sortie de rencontre reporte sur sa fiche (`REPORT_DE_COMBATTANT`).
  const coques = coquesHorsBataille(get());
  const suivis = [...suivisDeLEntretien(get()), ...coques, ...gardees.map((g) => g.fiche)];
  const idsSuivis = new Set(suivis.map((h) => h.id));
  const touches = new Set<string>();
  for (const h of avecLaBataille(get(), suivis)) {
    if (geste(h, { suivi: idsSuivis.has(h.id), sceneId: gardees.find((g) => g.fiche.id === h.id)?.sceneId })) touches.add(h.id);
  }
  if (touches.size) {
    const { travelPlan } = get();
    const { compagnies, detenus: gardes } = ecrireActeur(get(), [...reserve, ...detenus].map((h) => h.id).filter((id) => touches.has(id)), (h) => h);
    set({ party: [...get().party], compagnies, detenus: gardes, possessions: possessionsDesBetesTouchees(get()), ...(travelPlan?.vehicle && coques.includes(travelPlan.vehicle) ? { travelPlan: { ...travelPlan } } : {}) });
    // Une fiche que la fin d'un effet a retirée de sa scène n'y revient pas. VDM 12 l.364
    const restent = new Set(fichesGardees(get()).map((g) => g.fiche.id));
    garderSousLeursScenes(get, set, gardees.filter((g) => restent.has(g.fiche.id)));
    for (const coque of coques) persistHullWounds(get, set, coque);
  }
}

/** Au jour neuf, les objets de `h` ignorent de nouveau leur premier Dégât ; rend si l'un l'avait fait. ADE II 21 l.347 */
function rendreLePremierDegat(h: Combatant): boolean {
  const uses = (h.items ?? []).filter((it) => it.premierDegatDuJour);
  for (const it of uses) delete it.premierDegatDuJour;
  return uses.length > 0;
}

/** Un contrecoup d'incantation échu à la minute `a`. */
const contrecoupEchu = (a: number) => (p: CastPenalty): boolean => p.untilTime != null && p.untilTime <= a;
/** Un État d'horloge échu à la minute `a`. LDB 72 l.18 */
const etatEchu = (a: number) => (x: ConditionInstance): boolean => x.untilTime != null && x.untilTime <= a;

/** L'objet resté hors du monde à son échéance `jusquA`, passée à la minute `a`. VDM 51 l.246 */
const horsDuMondeEchu = (a: number) => (i: ItemInstance): boolean => i.horsDuMonde?.jusquA !== undefined && i.horsDuMonde.jusquA <= a;

/** L'état qu'un sort a posé sur l'objet (`ItemInstance.etat`) échoit-il à la minute `a` ? LDB 47 l.97 ; ISS 14 l.19 */
const etatDObjetEchu = (a: number) => (i: ItemInstance): boolean => (i.etat?.jusquA ?? Infinity) <= a;

/** Une purge d'horloge est-elle due chez `h` d'ici la minute `a` (`purgerLHorlogeDuPorteur`), lue sur ses prédicats
 *  d'échéance : contrecoup, effet, État ou pion lié échu, objet perdu hors du monde (`horsDuMondeEchu`), ou péril d'exposition à rejuger. #6400 */
export function purgeDHorlogeDue(h: Readonly<Combatant>, a: number): boolean {
  return (h.castPenalties ?? []).some(contrecoupEchu(a))
    || (h.items ?? []).some((i) => horsDuMondeEchu(a)(i) || etatDObjetEchu(a)(i))
    || (h.activeEffects ?? []).some((e) => echuAHorloge(a)(e) || perilDExposition(e))
    || h.conditions.some((x) => etatEchu(a)(x) || !!x.pionsLies?.some(pionLieEchu(a)));
}

/** Ce qui, chez `h`, est échu à la minute `a` : contrecoups, effets (`echoirLesEffets` : le « + » gelé, le reste
 *  retiré, fins jouées), États d'horloge et objets restés hors du monde (`horsDuMondeEchu`), perdus. Rend le journal, et si un gel a muté le porteur sans rien dire. */
function purgerLHorlogeDuPorteur(get: Get, set: Set, h: Combatant, a: number): { lignes: EntreeDuJournal[]; mute: boolean } {
  const { catalogue: cat } = get();
  const lignes: EntreeDuJournal[] = [];
  const repoussees = suivreLaSuspension(h, a);
  const exp = (h.castPenalties ?? []).filter(contrecoupEchu(a));
  const abri: Applique = [];
  if (exp.length) {
    h.castPenalties = h.castPenalties!.filter((p) => !contrecoupEchu(a)(p));
  }
  // CRB 037 l.57-59 ; #6164 c.7652158286. La protection peut elle-même expirer dans le lot.
  const volet = h.activeEffects?.find(perilDExposition)?.perilDExposition;
  if (volet) {
    const { scene, party, battle } = get();
    const ici = party.some((p) => p.id === h.id) || inBattleId(battle, h.id) || betesALEntretien(get()).some((b) => b.id === h.id);
    const meteo = meteoDuLieu(get());
    if (isWeatherWarded(h, volet, cat) || (ici && ((scene && isIndoor(scene)) || ((meteo.temps ?? meteo.temperature) !== undefined && severiteDExposition(meteo, cat) === 'clement')))) {
      abri.push(...mettreALAbri(h, cat));
    }
  }
  for (const p of exp) lignes.push(finDEffet(h, p));
  lignes.push(...abri);
  const porte: Applique = []; // l'effet se dissipe D'ABORD au journal, les États qu'il portait partent ENSUITE (#1695)
  const { echus, geles } = echoirLesEffets(h, echuAHorloge(a), porte, cat);
  for (const e of echus) {
    if (perilDExposition(e)) {
      if (!h.dead) fateSaveOrDie(h, { genre: 'effet', source: e.source }, null, !apresLeReport(get()) && !!inBattleId(get().battle, h.id), lignes, cat);
    } else lignes.push(finDEffet(h, e));
  }
  lignes.push(...jouerLesFinsDEffet(get, set, h, echus), ...porte);
  const echu = etatEchu(a);
  const reveilDiffere = differerReveilDuDormeur(h, echu, cat);
  const sortie: Applique = [];
  echoirPionsLies(h, a, sortie, cat);
  lignes.push(...sortie, ...purgerLesEtats(h, echu, cat));
  // DSLF 018 l.49
  const rendus = (h.items ?? []).filter((i) => i.horsDuMonde?.rendu && horsDuMondeEchu(a)(i));
  for (const it of rendus) delete it.horsDuMonde;
  if (rendus.length) reunirLesBourses(h);
  if (rendus.length) recomputeLoadout(h, cat);
  for (const it of (h.items ?? []).filter(horsDuMondeEchu(a))) {
    if (h.items!.includes(it)) retirerLesUnites(h, prisesEntieres(h, [it]), lignes, { entite: { kind: 'sort', id: it.horsDuMonde!.sort } }, cat);
  }
  const libres = (h.items ?? []).filter(etatDObjetEchu(a));
  for (const it of libres) delete it.etat;
  // LDB 20 l.164
  lignes.push(...syncDerivedConditions(h, cat));
  return { lignes, mute: repoussees || reveilDiffere || geles.length > 0 || rendus.length > 0 || libres.length > 0 };
}

/** La purge d'horloge de `h` à l'instant `a` d'un Round écoulé hors combat (`reprendreEntretienDesRounds`) ou d'une
 *  échéance (`jouerLesEcheances`) : ses
 *  dissipations attendent le prochain bilan comme celles de la couture du temps (`purgeSurAvanceDHorloge`). */
export function purgerLHorlogeAuRound(get: Get, set: Set, h: Combatant, a: number): EntreeDuJournal[] {
  const { lignes } = purgerLHorlogeDuPorteur(get, set, h, a);
  garderPourLeBilan(set, lignesDEntretien(lignes, h.id));
  return lignes;
}

/** Les fiches gardées `gardees` (`fichesGardees`), chacune écrite sous SA scène (`garderLesFichesDesPnj`). #2333 #5350 */
export function garderSousLeursScenes(get: Get, set: Set, gardees: readonly FicheDePnjGardee[]): void {
  for (const sceneId of new Set(gardees.map((g) => g.sceneId))) garderLesFichesDesPnj(get, set, gardees.flatMap((g) => (g.sceneId === sceneId ? [g.fiche] : [])), sceneId);
}

/** Garde `lignes` pour le prochain bilan d'entretien (`Jeu.dissipationsDHorloge`). #5159 */
export function garderPourLeBilan(set: Set, lignes: readonly LigneDEntretien[]): void {
  if (lignes.length) set((s) => ({ dissipationsDHorloge: [...s.dissipationsDHorloge, ...lignes] }));
}

/** Rend les lignes gardées pour le bilan (`garderPourLeBilan`), et les retire de l'état. #5159 */
export function reprendreLesDissipations(get: Get, set: Set): LigneDEntretien[] {
  const { dissipationsDHorloge } = get();
  if (dissipationsDHorloge.length) set(refermer('dissipationsDHorloge'));
  return dissipationsDHorloge;
}

/** Purge d'horloge tirée par la COUTURE UNIQUE de l'avance du temps : tout chemin qui la signale
 *  (`avancerLHorloge`, écrivain unique de `gameTime` : avancerLeTemps, repos, voyages terrestre, fluvial et en
 *  mer, chantier naval) dissipe ce qui est échu, y compris ceux qui n'appellent PAS `runDailyUpkeep` (le voyage terrestre et la journée de
 *  mer diffèrent l'entretien à la cascade de nuit). Les lignes attendent le prochain bilan. */
export function purgeSurAvanceDHorloge(get: Get, set: Set, minutes: number): void {
  rouvrirLesPremiersDuJour(get, set, minutes);
  rendreLeCiel(get, set);
  garderPourLeBilan(set, [
    ...purgeClockEffects(get, set, minutes),
    ...lignesDEntretien(purgerLesEffetsDuNavire(get, set)),
    ...lignesDEntretien(jeterLesVivresPourris(get, set, minutes)),
    ...lignesDEntretien(engagerLesRecueillisEchus(get, set)),
  ]);
  const { vessel, gameTime } = get();
  const jauges = vessel && relacherLesTenues(vessel.jauges, gameTime);
  if (vessel && jauges && jauges !== vessel.jauges) set({ vessel: { ...vessel, jauges } });
}

/** Dissipe les effets échus que porte le navire de campagne hors de la bataille, qui purge sa propre coque. HEPG 46 l.137 */
function purgerLesEffetsDuNavire(get: Get, set: Set): EntreeDuJournal[] {
  const { vessel, gameTime } = get();
  if (!vessel?.effets?.some(echuAHorloge(gameTime))) return [];
  const visee = coqueVisee(get, set);
  if (!visee) return [];
  const { lignes } = purgerLHorlogeDuPorteur(get, set, visee.coque, gameTime);
  visee.persister([]);
  return lignes;
}

/** Au changement de jour, puis à l'aube, ce qui s'évite une fois par période s'évite de nouveau (`eviterLePremier`).
 *  ADE II 21 l.483, l.501 ; RM 48 l.153 */
function rouvrirLesPremiersDuJour(get: Get, set: Set, minutes: number): void {
  const { gameTime: now, catalogue: cat } = get();
  const periodes = [['premiersDuJour', dayIndex], ['premiersDeLAube', (minute: number) => matinDe(minute, cat)]] as const;
  const heros = herosPlaces(get());
  const echus = periodes.flatMap(([champ, periodeDe]) => (heros.some((h) => h[champ]) && periodeDe(now) !== periodeDe(now - minutes) ? [champ] : []));
  const porteurs = heros.filter((h) => echus.some((champ) => h[champ]));
  if (!porteurs.length) return;
  for (const h of porteurs) for (const champ of echus) delete h[champ];
  set(touchActors(get()));
}

/** MDG 79 l.81 */
function engagerLesRecueillisEchus(get: Get, set: Set): EntreeDuJournal[] {
  const lignes = engagerLesRecueillis(get, set, (jusqua) => jusqua !== undefined && jusqua <= get().gameTime);
  get().ecrireAuJournal(lignes);
  return lignes;
}

/** Fait vieillir les vivres du navire des `minutes` passées, que hâte ou retient une aura du groupe à bord, et jette les pourris.
 *  MDG 76 l.5 ; LDB 47 l.93-97 ; VDM 37 l.27 */
function jeterLesVivresPourris(get: Get, set: Set, minutes: number): EntreeDuJournal[] {
  const { vessel, party, gameTime: now, catalogue: cat } = get();
  if (!vessel?.provisions) return [];
  const facteur = party.length && vessel.escale === undefined ? Math.min(...party.map((h) => facteurDeTemps(h, 'vivres'))) : 1;
  const lots = facteur === 1 ? vessel.provisions : lotsHates(vessel.provisions, minutes, facteur, now, cat);
  const provisions = lots.filter((l) => !lotPerime(l, now, cat));
  if (lots === vessel.provisions && provisions.length === lots.length) return [];
  set({ vessel: { ...vessel, provisions } });
  if (provisions.length === lots.length) return [];
  const coque = navireVise(get())?.coque;
  const lignes = coque ? faitsDesVivres(coque, vessel.provisions, provisions, { libelle: t('upkeep.sourceVivresPourris') }, cat) : [];
  get().ecrireAuJournal(lignes);
  return lignes;
}

/** La pièce `it`, ses usages par aventure rendus. */
const rechargee = (it: ItemInstance): ItemInstance => {
  const rendue = structuredClone(it);
  rechargerPourLAventure(rendue);
  return rendue;
};

/** Rend leurs usages par aventure aux objets de chaque héros placé (`herosPlaces`), aux `items` de chaque possession non détruite, à la pièce d'un engin
 *  et à celles du navire de campagne (MyEdO/game#7464 ; #6267), mène à terme les défauts de rune (`cloreLAventureDesRunes`), et purge des héros, des bêtes et des serviteurs les effets d'une aventure (`ActiveEffect.duration.scale === 'adventure'` —
 *  LDB 23 l.207/216/232 : Entraînement au Combat, Observer une cible, Réputation ; l'échange de ravitaillement et le
 *  blocus et le Guet renforcé des lieux, Lustria 86 l.37, Lustria 87 l.75, DSLF 084 l.18 ; les réparations de fortune du navire, DPG 28 l.25) : la borne « fin d'aventure » n'a pas d'échéance chiffrable à la pose — elle est la PROCHAINE
 *  ouverture d'interlude (`ouvrirLInterlude`, seul appelant). RENVOIE les dissipations, déjà au journal. */
export function purgeAdventureEffects(get: Get, set: Set): EntreeDuJournal[] {
  const { catalogue: cat } = get();
  const expiredLog = rendreLesAvaries(get, set);
  if (get().modificateursDuMarcheDIntermede.length || Object.keys(get().ravitaillementEchange).length || Object.keys(get().blocus).length
    || Object.keys(get().guetRenforce).length) {
    set({ modificateursDuMarcheDIntermede: [], ravitaillementEchange: {}, blocus: {}, guetRenforce: {} });
  }
  const betes = get().possessions.flatMap((p) => (estVivante(p) && !p.destroyed ? [laBeteEnJeu(get(), p)] : []));
  const heros = herosPlaces(get());
  for (const h of heros) for (const it of h.items ?? []) rechargerPourLAventure(it);
  for (const h of [...heros, ...betes]) {
    const porte: Applique = [];
    const fx = removeActiveEffects(h, (e) => e.duration.scale === 'adventure', porte, cat);
    const contrecoups = (h.castPenalties ?? []).filter((p) => p.aventure);
    if (contrecoups.length) h.castPenalties = h.castPenalties!.filter((p) => !p.aventure);
    for (const e of [...fx, ...contrecoups]) expiredLog.push(finDEffet(h, e));
    expiredLog.push(...porte);
  }
  set(touchActors(get()));
  set((s) => ecrireLePorteur(s, betes.map((b) => b.id), (c) => c));
  set((s) => ({
    possessions: s.possessions.map((p) => {
      if (p.destroyed) return p;
      const items = p.items.map(rechargee);
      return p.nature === 'engin' ? { ...p, items, exemplaire: rechargee(p.exemplaire) } : { ...p, items };
    }),
    ...(s.vessel?.pieces ? { vessel: { ...s.vessel, pieces: s.vessel.pieces.map((p) => ({ ...p, item: rechargee(p.item) })) } } : {}),
  }));
  expiredLog.push(...cloreLAventureDesRunes(get, set));
  if (expiredLog.length) get().ecrireAuJournal(expiredLog);
  return expiredLog;
}
