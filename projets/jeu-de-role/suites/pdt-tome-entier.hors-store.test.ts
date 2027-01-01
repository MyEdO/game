/**
 * « Le Pouvoir derrière le Trône » d'un bout à l'autre sur le paquet RÉEL : la semaine du Carnaval, le repaire, la nuit des deux Grafs, la maison du traître et le petit-déjeuner.
 * Aucune donnée de fixture. #7705
 */
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';
import { afterEach, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  banc,
  dialogue,
  duo,
  get,
  jouerLaCampagne,
  lancer,
  objectifs,
  offertes,
  passerLaNuit,
  repondre,
  sonner,
  tomber,
  toucher,
  unPas,
  vaincre,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const TEMPLIER = 'pdt-armes-du-templier', OSTWALD = 'pdt-ostwald', REPAIRE = 'pdt-repaire', EHRLICH = 'pdt-chez-ehrlich', PALAIS = 'pdt-palais', WASMEIER = 'pdt-chez-wasmeier', VIADUC = 'pdt-viaduc-sud';
const su = (id: string) => get().flags[`pdt-${id}`] === true, ou = () => get().scene?.id;
/** Tout ce qui s'enchaîne se joue, Tests et combats gagnés ou perdus, par une réponse de `prefere` ou la première, jusqu'à ce que le groupe ait la main ou soit en `ici`. */
function enchainer(gagne: boolean, prefere: string[] = [], ici?: string): void {
  const dites = new Set<string>();
  for (let i = 0; i < 90 && (!ici || ou() !== ici); i++) {
    if (get().battle) {
      if (gagne) { vaincre(...get().battle!.combatants.filter((c) => c.camp === 'ennemis').map((c) => c.id)); get().fenetreFermer('victoire'); } else tomber();
    } else if (get().pendingRest) { passerLaNuit(); if (get().pendingRest) get().fenetreFermer('repos'); } else if (get().dialogue) {
      const page = `${dialogue()!}/${get().dialogue!.nodeId}`, neuves = offertes().filter((x) => !dites.has(`${page}/${x}`)), dite = prefere.find((x) => neuves.includes(x)) ?? neuves[0] ?? offertes().slice(-1)[0];
      dites.add(`${page}/${dite}`); repondre(dite, gagne ? 1 : 99);
    } else { unPas(); if (!get().dialogue && !get().battle && !get().pendingRest) break; }
  }
}

it.each([true, false])('le tome se joue jusqu’à sa fin (Tests et combats gagnés : %s)', (gagne) => {
  lancer(duo(), TEMPLIER, { 'msr-ch8-clos': true, 'pdt-arrives': true, 'pdt-ch1-clos': true, 'pdt-veille': true });
  creditBourse(get, banc.setState, get().party[0].id, { gold: 60, silver: 0, brass: 0 }, SOURCE_DE_TEST);
  enchainer(gagne, ['fin']);
  for (let j = 1; j <= 8; j++) { voir('uli-breitner'); repondre('chambre'); enchainer(gagne, ['fin']); expect([ou(), su(`jour-${j}`)]).toEqual([TEMPLIER, true]); }
  sonner(20); voir('uli-breitner'); repondre('chambre'); enchainer(gagne, ['homme', 'verre', 'fin']); expect(su('repaire-su')).toBe(true);
  get().quitterLaScene(OSTWALD); enchainer(gagne, ['fin']); toucher('la-trappe', 'soulever'); enchainer(gagne, ['code', 'attendre'], REPAIRE);
  enchainer(gagne, ['battre', 'fin', 'partir']); expect([ou(), objectifs()]).toEqual([REPAIRE, ['pdt-le-complot']]);
  toucher('l-escalier-de-la-cave', 'monter'); enchainer(gagne, ['courir']); expect(ou()).toBe(EHRLICH);
  toucher('la-porte-verte', 'frapper'); enchainer(gagne, ['fin'], PALAIS); expect(ou()).toBe(PALAIS);
  enchainer(gagne, [], WASMEIER); expect([ou(), su('graf-sauve'), su('doppelganger-mort')]).toEqual([WASMEIER, true, gagne]);
  enchainer(gagne, ['fin']); toucher('le-heurtoir', 'frapper'); enchainer(gagne, ['entrer', 'demander', 'livres', 'pousser', 'suivre'], VIADUC); expect(ou()).toBe(VIADUC);
  enchainer(gagne, ['courir'], TEMPLIER); enchainer(gagne, ['proposition', 'oui']);
  expect([ou(), su('clos'), su('au-service-de-schutzmann'), objectifs()]).toEqual([TEMPLIER, true, true, []]);
});
