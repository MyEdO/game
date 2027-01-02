/**
 * Les postes que donne une route selon les vivres de ses marcheurs (`postesDeLaRoute`) et ce qu'en dit la vue des rôles
 * (`marcheursEnVue`). LDB 09 l.560-562 ; LDB 18 l.336 ; LDB 51 l.195 ; Lustria 88 l.68 ; MyEdO/game#7616
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { WorldMap } from './worldMap';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { activitiesFor, activityById } from '../engine/activities';
import { stageAssignmentFromRoles } from '../engine/postesDEtape';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { dataLabel } from '../data/schemas/dataLabel';
import { gaterLesVivres } from './travelPostes';
import { marcheursEnVue } from './rolesDeMarche';
import { etatInitialDEtape, postesDeLaRoute } from './voyageursDuTrajet';
import type { Combatant } from '../engine/types';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  reglerLaPartie('voyage-etapes', true);
  banc.setState({ party: ['a', 'b', 'c'].map((id) => heros(id)), worldMap: carte(false) });
});

const carte = (inns: boolean): WorldMap => ({
  id: 'carte-test', label: 'Carte de test',
  places: [{ id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'scene-de-test' } }, { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'scene-de-test' } }],
  routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 24, modes: ['pied'], perilDie: 0, ...(inns ? { inns } : {}) }],
});

/** Un guetteur aux vivres de `jours` jours. */
function heros(id: string, jours = 0, over: Partial<Combatant> = {}): Combatant {
  const h = blessuresSurLeProfil({
    id, label: id, camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 60, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], talents: [], skills: [{ id: 'perception', characteristic: 'initiative', advances: 20 }],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [], movement: 4, ...over,
  } as Combatant) as Combatant;
  let n = 0;
  poserLInventaire(h, Array.from({ length: jours }, () => itemFromTrappingById('ration', () => `${id}-ration-${n++}`, undefined, contexteDeNaissanceDObjet(h))!));
  return h;
}

const cat = () => banc.getState().catalogue;
/** Le devis d'une Étape de neuf jours. */
const DEVIS = { etapes: 1, contourne: false, plan: { days: 9 } as never };
/** Combien partent chercher à manger sur la route de `jours` jours. */
const fourrageurs = (jours: number) => Object.values(postesDeLaRoute(banc.getState(), 'groupe', 'r1', false, jours)!).filter((p) => activityById(p.activityId, cat())!.fourrage).length;

describe('Les postes d’une route selon les vivres (MyEdO/game#7616)', () => {
  it('nul ne fourrage quand chaque sac couvre la route ; un sac trop court envoie de quoi le nourrir ; tous les sacs vides, tout le monde', () => {
    banc.setState({ party: [heros('a', 5), heros('b', 5), heros('c', 5)] });
    expect([fourrageurs(5), fourrageurs(6)]).toEqual([0, 3]);
    banc.setState({ party: [heros('a', 5), heros('b', 1), heros('c', 5)] });
    expect(fourrageurs(5)).toBe(1);
  });

  it('une route à auberges et des vivres assurés dispensent de chercher', () => {
    const auDepart = () => Object.values(etatInitialDEtape(banc.getState(), 'groupe', 'r1', DEVIS).postes!).filter((p) => activityById(p.activityId, cat())!.fourrage).length;
    expect(auDepart(), 'prémisse : les sacs vides').toBe(3);
    banc.setState({ worldMap: carte(true) });
    expect(auDepart()).toBe(0);
    banc.setState({ worldMap: carte(false), party: [heros('a', 0, { activeEffects: [{ id: 'v', label: 'v', vivresAssures: {}, duration: { kind: 'permanent' } }] as never }), heros('b')] });
    expect(auDepart()).toBe(0);
  });

  it('le rôle que le joueur a choisi est tenu tel quel, et compte s’il nourrit', () => {
    const epingle = (activityId: string) => heros('a', 0, { travelRole: { activityId } });
    const poste = () => postesDeLaRoute(banc.getState(), 'groupe', 'r1', false, 9)!.a.activityId;
    const guet = postesDeLaRoute(banc.getState(), 'groupe', 'r1', false, 0)!.a.activityId;
    banc.setState({ party: [epingle(guet), heros('b')] });
    expect([poste(), fourrageurs(9)]).toEqual([guet, 1]);
  });

  it('des vivres gâtés en route envoient chercher ceux que rien ne nourrit plus (Lustria 83 l.119)', () => {
    const assures = { id: 'v', label: 'v', vivresAssures: {}, duration: { kind: 'permanent' } };
    banc.setState({ party: [heros('a', 9, { activeEffects: [assures] as never }), heros('b', 9)] });
    const s = banc.getState();
    const stage = { index: 0, weather: 'beau', season: 'ete', livingIds: ['a', 'b'], results: [], relevesDuCamp: [], ravitailles: {} };
    banc.setState({ travelPlan: { routeId: 'r1', km: 24, mode: 'pied', ...etatInitialDEtape(s, 'groupe', 'r1', DEVIS), stage } as never });
    const fourragent = () => Object.values(banc.getState().travelPlan!.postes!).filter((p) => activityById(p.activityId, cat())!.fourrage).length;
    expect(fourragent()).toBe(0);
    gaterLesVivres(banc.getState, banc.setState, 'groupe', undefined);
    expect(fourragent()).toBe(2);
    expect(banc.getState().party.flatMap((h) => h.activeEffects ?? []), 'les vivres assurés du départ sont gâtés aussi').toEqual([]);
  });

  it('la vue des rôles dit l’Activité au mieux et celle que prend le héros à court de vivres', () => {
    const [role] = marcheursEnVue(banc.getState())[0].roles;
    const { party } = banc.getState();
    const nom = (bouches: number) => dataLabel(activityById(stageAssignmentFromRoles(party, activitiesFor('voyage', cat()), cat(), bouches).a.activityId, cat())!.label);
    expect(role.id).toBe('au-mieux');
    expect(role.libelle).toContain(nom(0));
    expect(role.libelle).toContain(nom(9));
  });
});
