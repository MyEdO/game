/**
 * LES OBJETS ET LA PERSONNE DU SCÉNARIO D'UNE BATAILLE (`ScenarioEnBataille`, MyEdO/game#5215) : les objets, posés à l'ouverture, trouvés dans le lieu
 * qui les cache ou au fond de son eau, lâchés par le porteur qui tombe, remis au vainqueur, marqués par uid (aucun autre objet d'un combattant
 * ne se lâche) ; la personne, qui suit qui la rejoint ou reste attachée à son autel. Valeur d'adaptation MyEdO/game#5215
 */
import { sceneZoneTiles } from './monde/zones';
import type { IssuesDesCamps } from '../engine/combat';
import { pireExposition } from '../engine/corruption';
import { itemFromTrappingById, objetTenu } from '../engine/items/gabarit';
import { recevoirLObjet } from '../engine/items/reception';
import { entreeDeGeste } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { bandeDe, campOf, CAMPS_ADVERSES } from '../engine/relations';
import type { ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { journaliser } from './combatLog';
import { aguerrirLesChefs, faireEntrerLaReserve } from './entreeDesHeros';
import type { PersonneEnBataille, ReserveDeScenario } from './etat';
import type { Get, Set as Ecrire } from './flowTypes';
import { inBattleId } from './monde/combatants';
import {
  autourDElle,
  blocEnTete,
  estSeulEn,
  objetsDuScenarioAuSol,
  objetsDuScenarioPortes,
  personneDebout,
  reserveDuCamp,
  tientSonCamp,
  voisines,
} from './objectifDeBataille';
import { blocDuCamp } from './blocs';
import { compagnieDeLaPlace, placeDuHeros } from './compagnies';
import { tileKey } from './monde/path';
import { recompenserLaCompagnie } from './piloteDesCompagnies';
import { deposerAuSol, lacherDuPorteur, ramasserDuSol } from './objetsAuSol';
import type { PoseDuScenario } from './scenariosDeBataille';

/** Un exemplaire neuf de l'objet `id`. */
function exemplaire(get: Get, id: string): ItemInstance {
  const { catalogue, forgerUnId } = get();
  return garanti(itemFromTrappingById(id, forgerUnId, undefined, undefined, catalogue), id, 'objet du scénario');
}

/** Pose le scénario `pose` sur la bataille ouverte, avec la réserve `reserve` tenue hors du plateau : chacun de ses objets,
 *  son contenu dedans, à sa case, sur son porteur, caché dans son lieu ou au fond de l'eau ; sa personne ; ses chefs aguerris au lieu y commandent mieux. */
export function poserLeScenario(get: Get, set: Ecrire, pose: PoseDuScenario, reserve: ReserveDeScenario | undefined): void {
  const { catalogue: cat } = get();
  const lots = pose.objets.map(({ objet, contenu, ou }) => {
    const tete = exemplaire(get, objet);
    return { ou, lot: [tete, ...contenu.map((id) => ({ ...exemplaire(get, id), inside: tete.uid }))] };
  });
  const fond = lots.flatMap(({ ou, lot }) => ('fond' in ou ? [{ lieu: ou.fond, lot }] : []));
  const caches = lots.flatMap(({ ou, lot }) => ('cache' in ou ? [{ lieu: ou.cache, lot }] : []));
  set((s) => ({ battle: { ...s.battle!, scenario: {
    label: pose.label, annonce: pose.annonce, objets: lots.map(({ lot: [tete] }) => tete.uid), exposes: [],
    ...(pose.aguerris.length ? { aguerris: pose.aguerris } : {}),
    ...(pose.exposition ? { exposition: pose.exposition } : {}),
    ...(caches.length ? { cache: { lots: caches, aFouiller: pose.aFouiller } } : {}),
    ...(pose.lachesEnFuite ? { lachesEnFuite: true as const } : {}),
    ...(fond.length ? { fond: { lieu: fond[0].lieu, lots: fond.map(({ lot }) => lot) } } : {}),
    ...(pose.personne ? { personne: pose.personne } : {}),
    ...(pose.encercle ? { encercle: pose.encercle } : {}),
    ...(reserve ? { reserve } : {}),
    ...(pose.piegeurs ? { pieges: { camps: pose.piegeurs, poses: [] } } : {}),
  } } }));
  for (const { ou, lot } of lots) {
    if ('case' in ou) deposerAuSol(get, set, lot, ou.case);
    if ('porteur' in ou) for (const objet of lot) recevoirLObjet(garanti(inBattleId(get().battle!, ou.porteur), ou.porteur, 'porteur du scénario'), objet, cat);
  }
  aguerrirLesChefs(get().battle!, get().battle!.combatants, cat);
}

/** Fouille le lieu où se tient un combattant debout : ce qu'il cache s'y dépose à ses pieds, et il ne se fouille plus. */
function fouillerLesLieux(get: Get, set: Ecrire): void {
  const { battle, scene, catalogue: cat } = get();
  for (const lieu of battle?.scenario?.cache?.aFouiller ?? []) {
    const zone = garanti(scene!.effectZones?.find((z) => z.id === lieu), lieu, 'lieu à fouiller');
    const cases = sceneZoneTiles(zone);
    const fouilleur = battle!.combatants.find((c) => campOf(c) !== 'neutre' && tientSonCamp(get(), c, campOf(c), cat)
      && cases.some((p) => p.x === c.pos?.x && p.y === c.pos.y && (p.z ?? 0) === (c.pos.z ?? 0)));
    if (!fouilleur) continue;
    const { lots, aFouiller } = get().battle!.scenario!.cache!;
    const trouves = lots.filter((l) => l.lieu === lieu);
    const caches = lots.filter((l) => l.lieu !== lieu);
    set((s) => ({ battle: { ...s.battle!, scenario: { ...s.battle!.scenario!, cache: caches.length ? { lots: caches, aFouiller: aFouiller.filter((id) => id !== lieu) } : undefined } } }));
    for (const { lot } of trouves) deposerAuSol(get, set, lot, fouilleur.pos!);
    journaliser(get, set, [entreeDeGeste({ id: fouilleur.id, nom: nomDe(fouilleur) }, {
      verbe: 'fouillerLeLieu', lieu: { id: lieu, nom: zone.label }, trouves: trouves.map(({ lot: [tete] }) => objetTenu(tete)),
    })], 'objet', { actorId: fouilleur.id });
    if (!caches.length) return;
  }
}

/** Tient les objets du scénario à jour, aux mises hors de combat constatées (`constaterLesMisesHorsDeCombat`) : le porteur
 *  tombé les lâche à sa case, le fuyard aussi quand le scénario le veut (`lachesEnFuite`), tout autre sorti garde les siens ; le lieu où l'on entre se fouille ; chaque porteur
 *  debout est exposé (`exposerLesPorteurs`) ; sa personne suit qui l'entoure (`tenirLaPersonne`). */
export function tenirLesObjetsDuScenario(get: Get, set: Ecrire): void {
  const { battle, scene } = get();
  if (!battle?.scenario || battle.over || get().pendingCascade?.combatEndBoundary || !scene) return;
  for (const c of battle.combatants) {
    if (!c.pos || !(c.exitReason ? battle.scenario.lachesEnFuite && c.exitReason === 'fuite' : c.slainNotified)) continue;
    for (const { uid } of objetsDuScenarioPortes(battle, c)) journaliser(get, set, lacherDuPorteur(get, set, c, uid, c.pos), 'objet', { actorId: c.id });
  }
  fouillerLesLieux(get, set);
  exposerLesPorteurs(get, set);
  tenirLaPersonne(get, set);
}

/** Change la personne du scénario de la bataille. */
const changerLaPersonne = (set: Ecrire, change: Partial<PersonneEnBataille>): void =>
  set((s) => ({ battle: { ...s.battle!, scenario: { ...s.battle!.scenario!, personne: { ...s.battle!.scenario!.personne!, ...change } } } }));

/** La personne du scénario suit le bloc qui a le plus de combattants debout à son côté, l'un d'eux la menant (`escorte`) ; à égalité rien ne
 *  change, sinon qu'une escorte tombée ne la mène plus. Attachée, seul un autre bloc que celui de son lien la délivre ; ramenée par lui au pied de
 *  l'autel, elle y est attachée de nouveau. */
function tenirLaPersonne(get: Get, set: Ecrire): void {
  const { battle, catalogue: cat } = get();
  const elle = battle && personneDebout(battle, cat);
  if (!elle) return;
  const { escorte, lien } = battle.scenario!.personne!;
  const gardien = lien && blocDuCamp(battle, lien.camp);
  const guide = escorte ? inBattleId(battle, escorte) : undefined;
  if (guide && !tientSonCamp(get(), guide, campOf(guide), cat)) changerLaPersonne(set, { escorte: undefined });
  const bloc = blocEnTete(autourDElle(get(), battle, elle, cat));
  if (!bloc || (lien?.tient && bloc === gardien)) return;
  const siens = battle.combatants.filter((c) => campOf(c) === bloc && c.pos && !c.outOfRencontre && tientSonCamp(get(), c, bloc, cat) && voisines(c.pos, elle.pos!));
  const mene = siens.find((c) => c.id === escorte) ?? siens[0];
  const dire = (verbe: 'emmener' | 'delivrer' | 'attacher'): void =>
    journaliser(get, set, [entreeDeGeste({ id: mene.id, nom: nomDe(mene) }, { verbe, qui: { id: elle.id, nom: nomDe(elle) } })], 'information', { actorId: mene.id });
  if (lien && bloc === gardien && voisines(lien.autel, elle.pos!)) {
    changerLaPersonne(set, { escorte: undefined, lien: { ...lien, tient: true } });
    return dire('attacher');
  }
  if (mene.id === escorte) return;
  changerLaPersonne(set, { escorte: mene.id, ...(lien ? { lien: { ...lien, tient: false } } : {}) });
  if (lien?.tient) dire('delivrer');
  else if (!guide || campOf(guide) !== bloc) dire('emmener');
}

/** À la fin du Round, chaque combattant debout dans l'eau du lieu où gisent les objets du scénario, nul autre à son côté (`estSeulEn`), en sort un. */
export function puiserAuFond(get: Get, set: Ecrire): void {
  const { battle, scene, catalogue: cat } = get();
  const fond = battle?.scenario?.fond;
  if (!fond || !scene) return;
  const zone = garanti(scene.effectZones?.find((z) => z.id === fond.lieu), fond.lieu, 'lieu où puiser');
  const cases = new Set(sceneZoneTiles(zone).map((p) => tileKey(p.x, p.y, p.z ?? 0)));
  const puiseurs = battle!.combatants.filter((c) => campOf(c) !== 'neutre' && tientSonCamp(get(), c, campOf(c), cat) && c.pos && !c.outOfRencontre
    && cases.has(tileKey(c.pos.x, c.pos.y, c.pos.z ?? 0)) && estSeulEn(get(), battle!, c, c.pos, cat)).slice(0, fond.lots.length);
  if (!puiseurs.length) return;
  puiseurs.forEach((c, i) => {
    for (const objet of fond.lots[i]) recevoirLObjet(c, objet, cat);
    journaliser(get, set, [entreeDeGeste({ id: c.id, nom: nomDe(c) }, { verbe: 'puiser', objet: objetTenu(fond.lots[i][0]) })], 'objet', { actorId: c.id });
  });
  const lots = fond.lots.slice(puiseurs.length);
  set((s) => ({ battle: { ...s.battle!, scenario: { ...s.battle!.scenario!, fond: lots.length ? { ...fond, lots } : undefined } } }));
  exposerLesPorteurs(get, set);
}

/** Expose chaque porteur d'un objet du scénario à son Influence corruptrice, une fois par bataille. LDB 19 l.51 ; CRB 043 l.35 */
function exposerLesPorteurs(get: Get, set: Ecrire): void {
  const { scenario, combatants } = get().battle!;
  const { exposition, exposes } = scenario!;
  if (!exposition) return;
  const neufs = combatants.filter((c) => !exposes.includes(c.id) && objetsDuScenarioPortes(get().battle!, c).length > 0);
  if (!neufs.length) return;
  for (const c of neufs) c.corruptionExposure = pireExposition([c.corruptionExposure, exposition]) ?? undefined;
  set((s) => ({ battle: { ...s.battle!, scenario: { ...s.battle!.scenario!, exposes: [...exposes, ...neufs.map((c) => c.id)] } } }));
}

/** Remet au premier combattant debout d'un camp vainqueur, aux issues `issues`, ce que le scénario laisse au sol, caché ou au fond de l'eau,
 *  la prime de sa personne encore debout s'il ne l'a pas attachée (`PersonneEnBataille.lien`), et l'y expose (`exposerLesPorteurs`) ; un camp vainqueur sans combattant debout fait entrer sa réserve (`faireEntrerLaReserve`). */
export function remettreAuVainqueur(get: Get, set: Ecrire, issues: IssuesDesCamps): void {
  const { battle, catalogue } = get();
  if (!battle?.scenario) return;
  const { cache, fond, personne } = battle.scenario;
  const vainqueurs = CAMPS_ADVERSES.filter((camp) => issues[camp] === 'victoire');
  const prime = personne && personneDebout(battle, catalogue) && !(personne.lien && vainqueurs.includes(personne.lien.camp)) ? personne.prime.map((id) => exemplaire(get, id)) : [];
  const restes = [...(cache?.lots ?? []).map(({ lot }) => lot), ...fond?.lots ?? [], ...prime.map((objet) => [objet])];
  if (!restes.length && !objetsDuScenarioAuSol(get(), battle).length) return;
  const debout = () => vainqueurs.flatMap((camp) => get().battle!.combatants.find((c) => tientSonCamp(get(), c, camp, catalogue, bandeDe)) ?? [])[0];
  if (!debout() && vainqueurs.some((camp) => reserveDuCamp(get(), battle, camp, catalogue))) {
    const { lignes } = faireEntrerLaReserve(get, battle);
    set({ battle: { ...battle } });
    journaliser(get, set, [...lignes], 'detail');
  }
  const vainqueur = debout();
  if (!vainqueur?.pos) return;
  if (prime.length) set((s) => ({ battle: { ...s.battle!, scenario: { ...s.battle!.scenario!, objets: [...s.battle!.scenario!.objets, ...prime.map(({ uid }) => uid)] } } }));
  for (const lot of restes) deposerAuSol(get, set, lot, vainqueur.pos);
  for (const { entityId } of objetsDuScenarioAuSol(get(), get().battle!)) journaliser(get, set, ramasserDuSol(get, set, entityId, vainqueur.id), 'objet', { actorId: vainqueur.id });
  exposerLesPorteurs(get, set);
}

/** Paie aux compagnies du camp qui tenait la personne du scénario attachée, vainqueur aux issues `issues` et elle encore debout, ce que vaut sa mort
 *  (`PersonneEnBataille.lien`, `recompenserLaCompagnie`). */
export function payerLOffrande(get: Get, set: Ecrire, issues: IssuesDesCamps): void {
  const s = get(), { battle } = s;
  const lien = battle?.scenario?.personne?.lien;
  if (!battle || !lien?.offrande || issues[lien.camp] !== 'victoire' || !personneDebout(battle, s.catalogue)) return;
  const places = battle.combatants.filter((c) => c.camp === lien.camp).flatMap((c) => placeDuHeros(s, c.id) ?? []);
  for (const id of new Set(places.map((place) => compagnieDeLaPlace(s, place)))) recompenserLaCompagnie(get, set, id, lien.offrande);
}
