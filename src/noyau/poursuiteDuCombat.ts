/**
 * LA POURSUITE D'UN CAMP QUI FUIT LE COMBAT : ses fuyards, que les adversaires encore debout pourchassent
 * (`pursuitFlow.ts`), sèment leurs poursuivants ou rentrent dans la même rencontre, que `checkBattleOver` juge. Le camp
 * que tient un siège choisit de poursuivre ou de laisser partir. LDB 15 l.88-108 ; CRB 032 l.79-126 ; AA 10 l.422-434 ;
 * MyEdO/game#511 ; MyEdO/game#7389
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { COND, hasCondition, isActionLocked, isOutOfAction, rentrerDansLaRencontre, sortirDeLaRencontre } from '../engine/conditions';
import { effectiveMovement } from '../engine/encumbrance';
import { entreeEnPresence, type Applique } from '../engine/faits';
import { DR_DU_COUP_RECU } from '../engine/courseComplexe';
import { regleDElanJoue } from '../engine/elan';
import { gardesDesCommandements } from '../engine/magic';
import {
  DISTANCES_DE_DEPART,
  poursuivisRejoints,
  type VerdictDePoursuite,
  avanceDeRupture,
  type CoureurSorti,
} from '../engine/pursuit';
import { campOf } from '../engine/relations';
import { nomDe } from '../engine/nom';
import { sousLesChamps } from '../engine/persistence';
import type { Combatant } from '../engine/types';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { advanceTurn } from './combat/enchainement';
import { casesDeLaFuite } from './combat/deplacement';
import { checkBattleOver, completeFlee } from './combat/finDeCombat';
import { fuirDevant } from './combat/gratuites';
import { bus, EVT } from './bus';
import { agressionDe, choixAverti, consentir, franchirLaConscience, refuseParSonDieu } from './infraction';
import { entiteDAction, evDuGeste, evLines, journaliser, prolonger } from './combatLog';
import { confierLaSuite } from './effets/suites';
import { sortirDeLHote } from './cascade';
import { plateauAQuitter, surUneIssue } from './combat/sortieDuCombat';
import type { BattleState } from './etat';
import type { Get, Set } from './flowTypes';
import { inBattleId } from './monde/combatants';
import { corpsEnPlace, occupied, placesEnCercles } from './monde/combatGeometry';
import { auContact, footprintN, footprintTiles, rayonDuCorps } from './monde/footprint';
import { distanceDeCombat } from './monde/lineOfSight';
import { tileFromKey, tileKey, type Pt } from './monde/path';
import type { Scene } from './monde/scene';
import { tientSonCamp } from './objectifDeBataille';
import { isMount, mountOf, mouvementDeMarche, movementRemaining } from './mount';
import { tenuParUnSiege } from './coureurs';
import { regleDeLaCourse, type DepartDuPlateau } from './poursuiteComplexe';
import { tableDesObstacles } from './poursuiteParObstacles';
import { ouvrirLaPoursuite } from './pursuitFlow';
import { choiceStep, hostStep, idDansLaSequence, openSequence } from './rollSeam';
import { jetSurfaced } from './sieges';
import { freeTilesNear } from './summonFlow';
import type { Cloture } from './pendings/cloture';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** L'écart du plateau entre les fuyards `proies` et leurs poursuivants, en Marches du poursuivant le mieux placé, dans
 *  les Distances de départ : valeur maison, #511. LDB 15 l.18-31, l.90 */
function ecartDuPlateau(scene: Scene, battle: BattleState, proies: Combatant[], poursuivants: Combatant[], cat: Catalogue): number {
  const metres = sceneMetresPerTile(scene);
  const marches = poursuivants.flatMap((p) => proies.map((h) => (distanceDeCombat(scene, p, h, cat) * metres) / (2 * mouvementDeMarche(battle, p))));
  return Math.max(DISTANCES_DE_DEPART.min, Math.min(DISTANCES_DE_DEPART.max, Math.ceil(Math.min(...marches))));
}

/** Les mètres du plateau entre chaque coureur et son adversaire le plus proche. AA 10 l.310-329 */
function metresDesCoureurs(scene: Scene, proies: Combatant[], poursuivants: Combatant[], cat: Catalogue): DepartDuPlateau['metres'] {
  const metres = sceneMetresPerTile(scene);
  const ecarts = (camp: Combatant[], face: Combatant[]) => camp.map((c) => [c.id, metres * Math.min(...face.map((x) => distanceDeCombat(scene, c, x, cat)))] as const);
  return Object.fromEntries([...ecarts(proies, poursuivants), ...ecarts(poursuivants, proies)]);
}

/** Les coureurs de la poursuite du camp `camp` qui a fui le combat : ses fuyards, et les adversaires qui tiennent le
 *  leur, ont un Mouvement et nul État qui verrouille leur Action ; `null` quand il n'en reste aucun, que chaque fuyard a semé les siens
 *  (`BattleState.semes`), qu'aucun siège ne tient un coureur (`tenuParUnSiege`, valeur maison, #511), ou que le plateau n'a
 *  pas d'issue ou est une Scène de bataille de masse. AA 10 l.422-434 */
function coureursDuCombat(s: ReturnType<Get>, camp: 'groupe' | 'hostile'): { battle: BattleState; scene: Scene; proies: Combatant[]; poursuivants: Combatant[] } | null {
  const { battle, scene, catalogue: cat } = s;
  if (!battle || s.massBattle || !plateauAQuitter(scene)) return null;
  const proies = battle.combatants.filter((c) => campOf(c) === camp && c.exitReason === 'fuite' && !c.dead && !isMount(c) && !battle.semes?.includes(c.id));
  const poursuivants = battle.combatants.filter((c) => tientSonCamp(s, c, camp === 'groupe' ? 'hostile' : 'groupe', cat)
    && !isMount(c) && mouvementDeMarche(battle, c) > 0 && !isActionLocked(c, cat));
  return proies.length && poursuivants.length && tenuParUnSiege(s, {}, [...proies, ...poursuivants]) ? { battle, scene, proies, poursuivants } : null;
}

/** Ouvre la poursuite des fuyards du camp `camp` (`coureursDuCombat`) ; `false` quand elle n'a pas ses coureurs.
 *  AA 10 l.422-434 ; CRB 032 l.79-81 */
export function poursuivreLesFuyards(get: Get, set: Set, camp: 'groupe' | 'hostile'): boolean {
  const course = coureursDuCombat(get(), camp);
  if (!course) return false;
  const { battle, scene, proies, poursuivants } = course;
  const cat = get().catalogue;
  const enTour = battle.order[battle.turn];
  const rompu = battle.rupture && proies.some((c) => c.id === enTour) ? { id: enTour, rupture: battle.rupture } : undefined;
  ouvrirLaPoursuite(get, set, {
    fuyards: proies.map(({ id }) => ({ id })), poursuivants: poursuivants.map(({ id }) => ({ id })),
    distance: rompu ? avanceDeRupture(rompu.rupture) : ecartDuPlateau(scene, battle, proies, poursuivants, cat),
    plateau: { metres: metresDesCoureurs(scene, proies, poursuivants, cat), ...(rompu ? { rompu } : {}) },
    suite: { verbe: 'reprendreLeCombat' },
  });
  return true;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['poursuivreLesFuyards', 'frapperLesFuyards'] as const;

/** Le titre d'un choix de fuite ou de poursuite : le nom de sa règle. */
const titreDeLaRegle = (id: 'fuite' | 'poursuite', cat: Catalogue) => dataLabel(garanti(entreeDe('regles', id, cat), id, 'règle du choix').label);

/** Offre au siège qui tient un poursuivant de courir après les adversaires en fuite, ou de les laisser partir, par
 *  défaut ; `false` quand la poursuite n'a pas ses coureurs, ou qu'aucun siège ne la tient. Valeur maison, #511.
 *  LDB 15 l.88 ; CRB 032 l.79 */
export function offrirLaPoursuite(get: Get, set: Set): boolean {
  const s = get();
  const meneur = coureursDuCombat(s, 'hostile')?.poursuivants.find((c) => jetSurfaced(s, c));
  if (!meneur) return false;
  openSequence(get, set, {
    title: titreDeLaRegle('poursuite', s.catalogue), icon: 'voyage/a-pied', purpose: 'combat',
    steps: [garanti(choiceStep({
      id: idDansLaSequence(get, 'poursuivre-les-fuyards', 'combat'), kind: 'poursuivreLesFuyards', icon: 'voyage/a-pied', label: t('step.poursuite.fuyards'), actorId: meneur.id,
      options: [
        { key: 'poursuivre', label: t('opt.poursuite.poursuivre') },
        { key: 'laisserPartir', label: t('opt.poursuite.laisserPartir'), detail: t('opt.poursuite.laisserPartirDetail') },
      ],
      defaultChoice: 'laisserPartir', stakeRule: { category: 'regles', id: 'poursuite' },
    }), 'poursuivre-les-fuyards', 'choix de la poursuite')],
  });
  return true;
}

/** Le dernier de son camp `mover` quitterait-il le plateau à ce Tour en fuyant `foe`, que son adversaire peut alors poursuivre
 *  de plus près s'il renonce à son coup ? AA 10 l.434 */
function peutQuitterLePlateau(s: ReturnType<Get>, mover: Combatant, foe: Combatant): boolean {
  const { battle, scene, catalogue: cat } = s;
  if (!battle || s.massBattle || !plateauAQuitter(scene) || tableDesObstacles(cat)
    || battle.combatants.some((c) => c.id !== mover.id && tientSonCamp(s, c, campOf(mover), cat))) return false;
  const corps = mountOf(battle, mover) ?? mover;
  const reste = movementRemaining(battle, mover, echelleDe(scene));
  return [...casesDeLaFuite(scene, battle, mover, foe, cat)].some(([k, cout]) => cout < reste && surUneIssue(scene, { ...corps, pos: tileFromKey(k) }, cat));
}

/** Tranche le coup dans le dos que `foe` porterait à `mover` qui le fuit : le siège de `foe` choisit de le porter ou d'y
 *  renoncer ; la machine le porte, sauf si son dieu ou sa Conscience la retient. `true` quand la Fuite reprend par
 *  `jouerLaFuite`. LDB 15 l.63 ; LDB 40 l.25-31 ; LDB 41 l.76 */
export function trancherLeCoupDeLaFuite(get: Get, set: Set, mover: Combatant, foe: Combatant): boolean {
  const { catalogue: cat, pendingDisengage } = get();
  if (offrirLeCoup(get, set, mover, foe)) return true;
  if (!pendingDisengage || !regleDElanJoue('fuiteDuLDB', cat)) return false;
  const faits = [agressionDe(mover)];
  const retenue = refuseParSonDieu(get, set, foe, faits);
  if (retenue || gardesDesCommandements(foe).length) {
    sortirDeLHote(get, set, { pendingDisengage: null }, () => jouerLaFuite(get, set, { verbe: 'jouerLaFuite', moverId: mover.id, foeId: foe.id, issue: retenue ? 'laisser' : 'frapper' }));
    return true;
  }
  set({ pendingDisengage: { ...pendingDisengage, coup: garanti(franchirLaConscience(get, set, foe, faits), foe.id, 'laissez-passer du coup dans le dos') } });
  return false;
}

/** Offre au siège de `foe` de frapper `mover` qui le fuit, de le laisser filer, ou de le poursuivre de plus près
 *  (`peutQuitterLePlateau`) ; `false` sans siège, ou sans rien à choisir. LDB 15 l.63 ; AA 10 l.434 */
function offrirLeCoup(get: Get, set: Set, mover: Combatant, foe: Combatant): boolean {
  const s = get();
  const { catalogue: cat } = s;
  const poursuivable = peutQuitterLePlateau(s, mover, foe);
  const gratuite = regleDElanJoue('fuiteDuLDB', cat);
  if (!jetSurfaced(s, foe) || !(gratuite || poursuivable)) return false;
  const regle = poursuivable ? 'poursuite' : 'fuite';
  const avance = (sansCoup: boolean) => (regleDeLaCourse(cat)
    ? t(sansCoup ? 'opt.poursuite.avanceTestee' : 'opt.poursuite.avanceDuCoup', { dr: DR_DU_COUP_RECU })
    : t('opt.poursuite.avance', { distance: avanceDeRupture({ voie: 'fuite', sansCoup }) }));
  const { options, defaultChoice } = choixAverti(s, foe, {
    options: [
      { key: 'frapper', label: t('opt.poursuite.frapper'), ...(poursuivable ? { detail: avance(false) } : {}) },
      ...(gratuite ? [{ key: 'laisser', label: t('opt.poursuite.laisserFiler') }] : []),
      ...(poursuivable ? [{ key: 'poursuivre', label: t('opt.poursuite.renoncerAuCoup'), detail: avance(true) }] : []),
    ],
    defaultChoice: 'frapper',
  }, ['frapper'], [agressionDe(mover)], gratuite ? 'laisser' : 'poursuivre', cat);
  sortirDeLHote(get, set, { pendingDisengage: null }, () => void openSequence(get, set, {
    title: titreDeLaRegle(regle, cat), icon: 'voyage/a-pied', purpose: 'combat',
    steps: [garanti(choiceStep({
      id: idDansLaSequence(get, 'frapper-le-fuyard', 'combat'), kind: 'frapperLesFuyards', icon: 'voyage/a-pied', label: t(poursuivable ? 'step.poursuite.coup' : 'step.fuite.coup', { nom: nomDe(mover) }), actorId: foe.id,
      options, defaultChoice, stakeRule: { category: 'regles', id: regle }, meta: { choiceTargetId: mover.id },
    }), 'frapper-le-fuyard', 'choix du coup')],
  }));
  return true;
}

/** `mover` part devant `foe` qui ne le frappe pas : le journal le dit, puis la Fuite s'accomplit, l'avance moindre si `moindre`.
 *  AA 10 l.434 ; AA 06 l.507 */
export function partirSansCoup(get: Get, set: Set, mover: Combatant, foe: Combatant, moindre: boolean): void {
  journaliser(get, set, [], 'fuite', { extra: [evDuGeste('fuite', { id: mover.id, nom: nomDe(mover) }, { verbe: 'seDesengager', voie: 'fuite', cible: { id: foe.id, nom: nomDe(foe) } }, entiteDAction('desengagement'))] });
  completeFlee(get, set, mover.id, foe.id, 0, moindre);
}

/** Joue la Fuite de `moverId` devant `foeId` selon ce que celui-ci fait de son coup : porté dans le dos
 *  (`desengagement.fuir`), sa Conscience franchie, ou non, l'avance moindre s'il poursuit. LDB 15 l.63 ; LDB 41 l.76 ; AA 10 l.434 */
function jouerLaFuite(get: Get, set: Set, { moverId, foeId, issue }: Extract<Cloture, { verbe: 'jouerLaFuite' }>): void {
  const { battle, gameTime, catalogue: cat } = get();
  const mover = garanti(inBattleId(battle, moverId), moverId, 'fuyard');
  const foe = garanti(inBattleId(battle, foeId), foeId, 'adversaire de la Fuite');
  if (issue !== 'frapper') {
    fuirDevant(get, set, mover, foe, (suite) => suite());
    partirSansCoup(get, set, mover, foe, issue === 'poursuivre');
    return;
  }
  const faits = [agressionDe(mover)];
  consentir(foe, faits, gameTime, cat);
  const coup = franchirLaConscience(get, set, foe, faits, { reprise: { mode: 'fuite', fuyardId: moverId } });
  if (coup === 'attend') return;
  if (coup === 'perdu') return jouerLaFuite(get, set, { verbe: 'jouerLaFuite', moverId, foeId, issue: 'laisser' });
  set({ pendingDisengage: { moverId, foeId, canSacrifice: false, coup, phase: 'choix', atk: null, def: null, result: null } });
  const hote = hostStep(get, { id: idDansLaSequence(get, 'disengage', 'combat'), kind: 'desengagement', jet: 'desengagement', actorId: moverId });
  if (hote) openSequence(get, set, { title: t('step.seDesengager'), icon: 'action/se-desengager', purpose: 'combat', steps: [hote] });
  get().jetRegler('desengagement', 'fuir', true);
}

/** Pose `c`, et sa monture sous lui, à la case libre la plus proche de `centre`, `centre` même quand elle est libre ; au
 *  déplacement libre, `placesEnCercles`. */
export function poserPresDe(scene: Scene, battle: BattleState, c: Combatant, centre: NonNullable<Combatant['pos']>, cat: Catalogue): void {
  const corps = mountOf(battle, c) ?? c;
  const place = (): Pt | undefined => {
    if (scene.deplacement === 'libre') return placesEnCercles(scene, centre, [rayonDuCorps(corps, sceneMetresPerTile(scene), cat)], corpsEnPlace(scene, battle.combatants, corps.altitude, (o) => o !== c && o !== corps, cat), cat)[0];
    const prises = occupied(scene, battle, corps.id, cat);
    const libre = footprintTiles(centre, footprintN(corps, cat)).every((t) => !prises.has(tileKey(t.x, t.y, centre.z ?? 0)));
    return libre ? centre : freeTilesNear(scene, battle, centre, 1, corps, cat)[0];
  };
  const pos = place();
  if (pos) for (const x of [c, corps]) x.pos = { ...pos };
}

/** L'occasion unique des poursuivants lancés sans les leurs contre la `proie`, sous la règle aux Obstacles. CRB 032 l.126 */
const occasionDe = (proie: string | undefined, chasseurs: string[], cat: Catalogue): BattleState['occasion'] =>
  (proie !== undefined && chasseurs.length && tableDesObstacles(cat) ? { proie, chasseurs } : undefined);

/** Les poursuivis `ids`, acculés jusqu'au Round `jusqua` compris, sous la règle aux Obstacles. CRB 032 l.122-124 */
const acculesDe = (ids: string[], jusqua: number, cat: Catalogue): BattleState['accules'] => (tableDesObstacles(cat) ? { ids, jusqua } : undefined);

/** Chaque adversaire de la rencontre `debout` que la course hébergeait parmi ses `fiches`, à l'`id` de son coureur : celui
 *  du même profil, qui y entre dans l'état où la course l'a laissé (`CoureurSorti`), sinon le suivant, du plus
 *  lent au plus rapide (valeur maison, #7389). LDB 15 l.94 */
function reprendreLesCoureurs(debout: readonly Combatant[], fiches: readonly CoureurSorti[], cat: Catalogue): Map<Combatant, string> {
  const pris = new Map<Combatant, string>();
  const parAllure = [...fiches].sort((x, y) => x.movement - y.movement);
  const memeProfil = (c: Combatant, f: CoureurSorti) => c.creatureId === f.creatureId && c.movement === f.movement && c.wounds.max === f.wounds.max;
  for (const meme of [true, false]) {
    for (const f of parAllure.filter((x) => ![...pris.values()].includes(x.id))) {
      const c = debout.find((x) => !pris.has(x) && (!meme || memeProfil(x, f)));
      if (!c) continue;
      pris.set(c, f.id);
      if (meme) Object.assign(c, sousLesChamps(c, { ...f, id: c.id, idDeRoster: c.idDeRoster, label: c.label }, cat));
    }
  }
  return pris;
}

/** Ouvre une rencontre sur le verdict de la poursuite qui y mène : y entrent les coureurs rejoints et ceux qui se sont
 *  fait face, et, les poursuivis rejoints, les adversaires qui ne couraient pas ; les autres en sortent, échappés ou restés
 *  derrière. LDB 15 l.94 ; CRB 032 l.118-126 */
export function entrerParLaPoursuite(heros: readonly Combatant[], adversaires: readonly Combatant[], v: VerdictDePoursuite, a: Applique, cat: Catalogue): Pick<BattleState, 'semes' | 'accules' | 'occasion'> {
  const arretes = v.abandonnes.filter((x) => x.face !== undefined);
  const enJeu = [...(v.rejoints ? [...v.fuyards, ...v.poursuivants] : []), ...arretes.flatMap((x) => [x.id, x.face!])];
  const proies = [...v.fuyards, ...v.abandonnes.map((x) => x.id)];
  const groupeFuit = heros.some((h) => proies.includes(h.id));
  const mouvement = (c: Combatant): number => effectiveMovement(adversaires.find((m) => m.id === c.mountId) ?? c, cat);
  const debout = adversaires.filter((c) => campOf(c) === 'hostile' && !c.inert && !c.mountable && !isOutOfAction(c, cat)).sort((x, y) => mouvement(x) - mouvement(y));
  const coureurs = reprendreLesCoureurs(debout, v.fiches ?? [], cat);
  const engages = debout.filter((c) => (coureurs.has(c) ? enJeu.includes(coureurs.get(c)!) : v.rejoints));
  const partis = [...heros.filter((h) => !enJeu.includes(h.id)), ...debout.filter((c) => !engages.includes(c))];
  const fuit = (c: Combatant): boolean => heros.includes(c) === groupeFuit;
  for (const c of partis) for (const x of [c, adversaires.find((m) => m.id === c.mountId)]) if (x) sortirDeLaRencontre(x, fuit(c) ? 'fuite' : 'poursuite', null, a, cat);
  const ids = (camp: readonly Combatant[]): string[] => camp.map((c) => c.id);
  return {
    semes: ids(partis.filter(fuit)),
    accules: v.rejoints ? acculesDe(ids(groupeFuit ? heros.filter((h) => !partis.includes(h)) : engages), 2, cat) : undefined,
    occasion: !v.rejoints && !groupeFuit ? occasionDe(engages[0]?.id, arretes.map((x) => x.face!), cat) : undefined,
  };
}

/** Pose chaque poursuivant lancé seul au contact de la proie qu'il a rejointe. CRB 032 l.126 */
export function mettreAuContactDeLaProie(scene: Scene, battle: BattleState, cat: Catalogue): void {
  const proie = battle.occasion && inBattleId(battle, battle.occasion.proie);
  for (const id of battle.occasion?.chasseurs ?? []) if (proie?.pos) poserPresDe(scene, battle, garanti(inBattleId(battle, id), id, 'poursuivant lancé seul'), proie.pos, cat);
}

/** Joue le verdict de la poursuite sur le combat : les poursuivis rejoints, et chaque sacrifié face à qui s'est arrêté
 *  pour lui, y rentrent près de leur sortie, leurs poursuivants auprès d'eux, leur bande dissoute ; les autres ont semé
 *  les leurs, et ceux qui couraient encore après eux quittent la rencontre quand elle reprend. Rejoints à la course
 *  d'Obstacles, ils sont acculés jusqu'à la fin du Round suivant (valeur maison, #7389). LDB 15 l.94 ; CRB 032 l.118-126 */
function reprendreLeCombat(get: Get, set: Set, verdict: VerdictDePoursuite): void {
  const { rejoints, fuyards, poursuivants, abandonnes } = verdict;
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return;
  const enJeu = (ids: readonly string[]) => ids.flatMap((id) => inBattleId(battle, id) ?? []);
  const arretes = abandonnes.filter((x) => x.face !== undefined);
  const revenants = enJeu(poursuivisRejoints(verdict));
  const a: Applique = [];
  for (const c of revenants) {
    for (const x of [c, mountOf(battle, c)]) if (x) rentrerDansLaRencontre(x);
    a.push(entreeEnPresence(c, 'rejoint'));
    if (c.pos) poserPresDe(scene, battle, c, c.pos, cat);
  }
  if (!rejoints && revenants.length) for (const c of enJeu(poursuivants)) for (const x of [c, mountOf(battle, c)]) if (x) sortirDeLaRencontre(x, 'poursuite', null, a, cat);
  const proies = rejoints ? enJeu(fuyards) : [];
  for (const [i, id] of (rejoints ? poursuivants : []).entries()) rejoindre(id, proies[i % proies.length]);
  for (const x of arretes) rejoindre(x.face!, inBattleId(battle, x.id));
  function rejoindre(id: string, proie: Combatant | undefined): void {
    const chasseur = inBattleId(battle, id);
    if (chasseur && proie?.pos && !auContact(scene, chasseur, proie, cat)) poserPresDe(scene!, battle!, chasseur, proie.pos, cat);
  }
  const semes = [...(rejoints ? [] : fuyards), ...abandonnes.filter((x) => x.face === undefined).map((x) => x.id)];
  const bandes = { ...battle.bandes };
  for (const c of revenants) delete bandes[campOf(c)];
  const accules = rejoints ? acculesDe([...fuyards], battle.round + 1, cat) : undefined;
  const lancee = rejoints ? undefined : occasionDe(arretes[0]?.id, arretes.map((x) => x.face!), cat);
  set({ battle: { ...battle, bandes, rupture: undefined, accules, occasion: lancee && { ...lancee, aVenir: true }, semes: [...(battle.semes ?? []), ...semes], log: prolonger(get(), battle.log, evLines(a, 'fuite')) } });
  bus.emit(EVT.SCENE_DIRTY);
  if (!checkBattleOver(get, set)) advanceTurn(get, set);
}

/** La fin du Tour de `c` passe son occasion de frapper ou d'entraver la proie qu'il a rejointe seul. La dernière passée,
 *  la proie encore debout et non Empêtrée s'échappe : rend `true` à cette sortie. CRB 032 l.126 */
export function passerLOccasion(get: Get, set: Set, c: Combatant | undefined): boolean {
  const { battle, catalogue: cat } = get();
  if (!battle?.occasion) return false;
  const { proie: id, aVenir } = battle.occasion;
  const chasseurs = battle.occasion.chasseurs.filter((x) => (aVenir || x !== c?.id) && !isOutOfAction(garanti(inBattleId(battle, x), x, 'poursuivant lancé seul'), cat));
  if (chasseurs.length) { set({ battle: { ...battle, occasion: { proie: id, chasseurs } } }); return false; }
  const proie = garanti(inBattleId(battle, id), id, 'proie rejointe');
  const a: Applique = [];
  const echappee = !isOutOfAction(proie, cat) && !hasCondition(proie, COND.empetre, cat);
  if (echappee) for (const x of [proie, mountOf(battle, proie)]) if (x) sortirDeLaRencontre(x, 'fuite', null, a, cat);
  set({ battle: { ...battle, occasion: undefined, semes: [...(battle.semes ?? []), ...(echappee ? [id] : [])], log: prolonger(get(), battle.log, evLines(a, 'fuite')) } });
  if (echappee) bus.emit(EVT.SCENE_DIRTY);
  return echappee;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    poursuivreLesFuyards: (get, set, step) => {
      const { battle } = get();
      if (!battle) return;
      if (step.chosen === 'poursuivre') return void confierLaSuite(set, [{ verbe: 'poursuivreLesFuyards' }]);
      const partis = coureursDuCombat(get(), 'hostile')?.proies ?? [];
      set({ battle: { ...battle, semes: [...(battle.semes ?? []), ...partis.map((c) => c.id)] } });
    },
    frapperLesFuyards: (_get, set, step) => {
      const moverId = garanti(step.meta?.choiceTargetId, step.id, 'fuyard du choix');
      confierLaSuite(set, [{ verbe: 'jouerLaFuite', moverId, foeId: garanti(step.actorId, step.id, 'adversaire du choix'), issue: step.chosen === 'poursuivre' || step.chosen === 'laisser' ? step.chosen : 'frapper' }]);
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: { poursuivreLesFuyards: (get, set) => { poursuivreLesFuyards(get, set, 'hostile'); }, jouerLaFuite, reprendreLeCombat: (get, set, { verdict }) => reprendreLeCombat(get, set, verdict) },
} satisfies FragmentDeTables;
