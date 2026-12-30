/**
 * LES OBJETS DU SCÉNARIO D'UNE BATAILLE (`ScenarioEnBataille`, MyEdO/game#5215) : posés à l'ouverture, trouvés dans le lieu
 * qui les cache, lâchés par le porteur qui tombe, remis au vainqueur. Marqués par uid : aucun autre objet d'un combattant
 * ne se lâche. Valeur d'adaptation MyEdO/game#5215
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
import type { ReserveDeScenario } from './etat';
import type { Get, Set } from './flowTypes';
import { inBattleId } from './monde/combatants';
import { reserveDuCamp, tientSonCamp, objetsDuScenarioAuSol, objetsDuScenarioPortes } from './objectifDeBataille';
import { deposerAuSol, lacherDuPorteur, ramasserDuSol } from './objetsAuSol';
import type { PoseDuScenario } from './scenariosDeBataille';

/** Pose le scénario `pose` sur la bataille ouverte, avec la réserve `reserve` tenue hors du plateau : chacun de ses objets,
 *  son contenu dedans, à sa case, sur son porteur, ou caché dans son lieu ; ses chefs aguerris au lieu y commandent mieux. */
export function poserLeScenario(get: Get, set: Set, pose: PoseDuScenario, reserve: ReserveDeScenario | undefined): void {
  const { catalogue: cat, forgerUnId } = get();
  const exemplaire = (id: string): ItemInstance => garanti(itemFromTrappingById(id, forgerUnId, undefined, undefined, cat), id, 'objet du scénario');
  const lots = pose.objets.map(({ objet, contenu, ou }) => {
    const tete = exemplaire(objet);
    return { ou, lot: [tete, ...contenu.map((id) => ({ ...exemplaire(id), inside: tete.uid }))] };
  });
  const caches = lots.flatMap(({ ou, lot }) => ('cache' in ou ? [{ lieu: ou.cache, lot }] : []));
  set((s) => ({ battle: { ...s.battle!, scenario: {
    label: pose.label, annonce: pose.annonce, objets: lots.map(({ lot: [tete] }) => tete.uid), exposes: [],
    ...(pose.aguerris.length ? { aguerris: pose.aguerris } : {}),
    ...(pose.exposition ? { exposition: pose.exposition } : {}),
    ...(caches.length ? { cache: { lots: caches, aFouiller: pose.aFouiller } } : {}),
    ...(reserve ? { reserve } : {}),
  } } }));
  for (const { ou, lot } of lots) {
    if ('case' in ou) deposerAuSol(get, set, lot, ou.case);
    if ('porteur' in ou) for (const objet of lot) recevoirLObjet(garanti(inBattleId(get().battle!, ou.porteur), ou.porteur, 'porteur du scénario'), objet, cat);
  }
  aguerrirLesChefs(get().battle!, get().battle!.combatants);
}

/** Fouille le lieu où se tient un combattant debout : ce qu'il cache s'y dépose à ses pieds, et il ne se fouille plus. */
function fouillerLesLieux(get: Get, set: Set): void {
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
 *  tombé les lâche à sa case, le fuyard et le sorti gardent les leurs ; le lieu où l'on entre se fouille ; chaque porteur
 *  debout est exposé (`exposerLesPorteurs`). */
export function tenirLesObjetsDuScenario(get: Get, set: Set): void {
  const { battle, scene } = get();
  if (!battle?.scenario || battle.over || get().pendingCascade?.combatEndBoundary || !scene) return;
  for (const c of battle.combatants) {
    if (!c.slainNotified || c.exitReason || !c.pos) continue;
    for (const { uid } of objetsDuScenarioPortes(battle, c)) journaliser(get, set, lacherDuPorteur(get, set, c, uid, c.pos), 'objet', { actorId: c.id });
  }
  fouillerLesLieux(get, set);
  exposerLesPorteurs(get, set);
}

/** Expose chaque porteur d'un objet du scénario à son Influence corruptrice, une fois par bataille. LDB 19 l.51 ; CRB 043 l.35 */
function exposerLesPorteurs(get: Get, set: Set): void {
  const { scenario, combatants } = get().battle!;
  const { exposition, exposes } = scenario!;
  if (!exposition) return;
  const neufs = combatants.filter((c) => !exposes.includes(c.id) && objetsDuScenarioPortes(get().battle!, c).length > 0);
  if (!neufs.length) return;
  for (const c of neufs) c.corruptionExposure = pireExposition([c.corruptionExposure, exposition]) ?? undefined;
  set((s) => ({ battle: { ...s.battle!, scenario: { ...s.battle!.scenario!, exposes: [...exposes, ...neufs.map((c) => c.id)] } } }));
}

/** Remet au premier combattant debout d'un camp vainqueur, aux issues `issues`, ce que le scénario laisse au sol ou caché,
 *  et l'y expose (`exposerLesPorteurs`) ; un camp vainqueur sans combattant debout fait entrer sa réserve (`faireEntrerLaReserve`). */
export function remettreAuVainqueur(get: Get, set: Set, issues: IssuesDesCamps): void {
  const { battle, catalogue } = get();
  if (!battle?.scenario) return;
  const caches = battle.scenario.cache?.lots ?? [];
  if (!caches.length && !objetsDuScenarioAuSol(get(), battle).length) return;
  const vainqueurs = CAMPS_ADVERSES.filter((camp) => issues[camp] === 'victoire');
  const debout = () => vainqueurs.flatMap((camp) => get().battle!.combatants.find((c) => tientSonCamp(get(), c, camp, catalogue, bandeDe)) ?? [])[0];
  if (!debout() && vainqueurs.some((camp) => reserveDuCamp(get(), battle, camp, catalogue))) {
    const { journal } = faireEntrerLaReserve(get, battle);
    set({ battle: { ...battle } });
    journaliser(get, set, [...journal], 'detail');
  }
  const vainqueur = debout();
  if (!vainqueur?.pos) return;
  for (const { lot } of caches) deposerAuSol(get, set, lot, vainqueur.pos);
  for (const { entityId } of objetsDuScenarioAuSol(get(), get().battle!)) journaliser(get, set, ramasserDuSol(get, set, entityId, vainqueur.id), 'objet', { actorId: vainqueur.id });
  exposerLesPorteurs(get, set);
}
