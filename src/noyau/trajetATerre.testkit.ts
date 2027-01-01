/** Le banc d’un trajet à terre : ses scènes, ses tables de voyage et ses étapes. */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { LIVRE_DES_PROFILS, avecLesTablesDEtape, avecLesTablesDuJour, rangeeDeFixture, tablesDEtapeDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { Scene } from './monde/scene';
import { avecRencontres } from './monde/encounterAuthoring';
import { type MapRouteTrace, type WorldMap } from './worldMap';
import { campaignStart } from '../engine/clock';
import { type Combatant, type ItemInstance } from '../engine/types';
import { draineCascade, avanceEtapeCascade, type PoseDe } from './cascade.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

export let banc: Banc;
/** Rouvre le banc de l'essai, au contenu `contenu`. */
export const rouvrirLeBanc = (contenu?: Parameters<typeof ouvrirLeBanc>[0]): void => { banc = ouvrirLeBanc(contenu); };

export const get = () => banc.getState();
export const set: Banc['setState'] = (e) => banc.setState(e);

export const ration = (uid: string): ItemInstance => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid, enc: 0 });
export const hero = (p: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'h', label: 'Hilda', camp: 'groupe',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  items: [], movement: 4, ...p,
}) as Combatant);
export function sceneA(surprise?: 'groupe' | 'ennemis'): Scene {
  const s = emptyScene('scene-test', 10, 10); s.id = 'lieu-a-scene'; s.label = 'A';
  return avecRencontres(s, [{
    id: 'enc-test',
    surprise,
    enemies: [{ statblock: { type: 'statblock', label: 'Brigand', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 29, B: 8 } }, pos: { x: 5, y: 5 } }],
  }]);
}
export function sceneB(): Scene { const s = emptyScene('scene-test', 10, 10); s.id = 'lieu-b-scene'; s.label = 'B'; return s; }
export function map(rp: Partial<MapRouteTrace> = {}): WorldMap {
  return { id: 'c', label: 'c', places: [
    { id: lieuDeTest('pa'), label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a-scene' } },
    { id: lieuDeTest('pb'), label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b-scene' } },
  ], routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 12, modes: ['pied'], perilDie: 0, ...rp }] };
}
export function setup(wm: WorldMap, party: Combatant[], scenes = [sceneA(), sceneB()]) {
  banc.setState({ party, gameTime: campaignStart(), travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
  get().chargerLeProjet({ scenes, entryId: 'lieu-a-scene', worldMap: wm, projet: null });
  banc.setState({ gameTime: campaignStart() });
}

type CategorieDEtape = Parameters<Parameters<typeof tablesDEtapeDeFixture>[1]>[0];
/** Pose au banc les tables du voyage en fixture : la table du jour du modèle 4e (`peripeties`) à la seule rangée
 *  `peripetie`, les profils de voyage de la fixture et ses tables d'Étape (d100), chaque catégorie à la seule rangée
 *  que `etape` lui donne. */
export function poserLesTablesDuVoyage(peripetie = rangeeDeFixture('peripetie-de-fixture'), etape = (c: CategorieDEtape) => rangeeDeFixture(`rencontre-${c}`)): void {
  const { regles, ...livre } = livreDe(avecLesTablesDuJour(get().catalogue, [{ id: 'peripeties', rangee: peripetie }], '4e'));
  banc.recomposer(catalogueDeTest({ ...livre, regles, ...LIVRE_DES_PROFILS, 'tables.json': avecLesTablesDEtape(livre['tables.json'] ?? [], { n: 1, sides: 100 }, (c) => [etape(c)]) }));
}

/** Déroule la cascade OUVERTE (jour ou nuit) — pilote PARTAGé `cascade.testkit › draineCascade`. */
export function drainCascade(): void {
  draineCascade(get);
}
/** Draine la cascade OUVERTE au geste `pose` ; le Test de scène qu'une conséquence de Rencontre y ouvre
 *  (`testDeScene`) se joue au dé `de` s'il est posé. Rend les genres d'étape
 *  joués et ce Test (sa Compétence, son dé, son verdict). LDB 51 l.215-221 */
export function draineEtJoueLeTest(pose?: PoseDe, de?: number) {
  let test: { skill: string | undefined; roll: number | null | undefined; success: boolean | undefined } | undefined;
  const etapes: string[] = [];
  for (let i = 0; i < 40 && get().pendingCascade; i++) {
    const p = get().pendingCascade!;
    const cur = p.participants[p.cursor];
    if (cur) etapes.push(cur.kind);
    avanceEtapeCascade(get, cur?.kind === 'testDeScene' ? () => de : pose, undefined, () => {
      const jete = testOuvert(get());
      if (jete) test = { skill: jete.sujet.skill?.id, roll: jete.roll, success: jete.success };
    });
  }
  return { etapes, test };
}
/** Va au bout d'un voyage : draine cascades du jour, dort les haltes, jusqu'à l'arrivée (ou blocage). */
export function runToEnd(maxSteps = 60): void {
  for (let i = 0; i < maxSteps; i++) {
    if (get().pendingCascade) { drainCascade(); continue; }
    if (get().pendingRest) { get().fenetreValider('repos'); drainCascade(); continue; }
    if (!get().travelPlan) return;
  }
}

/** Franchit la Météo d'Étape — étape à TABLE en tête du jour (#1426) dont l'applier INSÈRE les pas qui
 *  dépendent du temps qu'il fait (Résistance de traversée, postes). Sans elle, la séquence du jour n'a
 *  encore qu'une étape : c'est le dé de monde qui fait exister la suite. En cadence MANUELLE la table
 *  attend sa fenêtre : le pilote partagé (`cascade.testkit › avanceEtapeCascade`) la LANCE puis valide,
 *  exactement comme le joueur qui voit la rangée et clique. */
export function passerLaMeteo(): void {
  if (get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind !== 'etape-meteo') return;
  avanceEtapeCascade(get);
}
