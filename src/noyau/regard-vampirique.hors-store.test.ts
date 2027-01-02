/** La manœuvre qui met sa cible aux ordres de son auteur, et ce qui l'en défait à son tour. Lustria 32 l.35 */
import { beforeEach, expect, it } from 'vitest';
import { spellOps } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { projeterLesEtats } from '../engine/conditions';
import { campOf } from '../engine/relations';
import type { Combatant } from '../engine/types';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { emitCombatEvent } from './combatEvents';
import { jouerPourLIA } from './piloteDeCascade';

let banc: Banc;
let H: string;
let E: string;
const lu = (id: string): Combatant => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const regard = () => garanti(collectionDuCatalogue('traits', banc.getState().catalogue).find((x) => x.grantsManeuvers?.some(({ id }) =>
  collectionDuCatalogue('maneuvers', banc.getState().catalogue).find((m) => m.id === id)?.effects?.some(({ flow }) => spellOps(flow, 'target').some((o) => o.op === 'allegeance')))), 'allegeance', 'Trait');

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  banc.getState().ensemencerLeTirage(2);
  const b = banc.getState().battle!;
  const ennemis = b.combatants.filter((c) => c.camp === 'ennemis');
  ennemis.slice(1).forEach((e) => (e.dead = true));
  E = ennemis[0].id;
  H = b.combatants.find((c) => c.camp === 'groupe')!.id;
  lu(H).pos = { x: 10, y: 10 };
  lu(E).pos = { x: 14, y: 10 };
  projeterLesEtats(lu(H), []);
  lu(H).skills = lu(H).skills.filter((s) => s.id !== 'calme');
  lu(E).traits = [{ id: regard().id }];
  banc.setState({ battle: { ...b, turn: b.order.indexOf(E), acted: false } });
});

const fixer = (fmDuVampire: number, fmDeLaCible: number) => {
  lu(E).characteristics['force-mentale'] = fmDuVampire;
  lu(H).characteristics['force-mentale'] = fmDeLaCible;
  jouerPourLIA(banc.getState, E, (a) => {
    a.armerLAttaque(regard().grantsManeuvers![0].id);
    a.cliquerLaCase({ ...lu(H).pos! }, H, { confirm: true });
  });
  draineCascade(banc.getState);
  banc.avancer(4000);
};
const debutDeSonTour = (choix: string) => {
  emitCombatEvent('onTurnStart', { get: banc.getState, set: banc.setState, battle: banc.getState().battle, self: lu(H), audience: [lu(H)], sink: () => {} });
  draineCascade(banc.getState, 60, undefined, (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
};

it('le Test opposé perdu, la cible passe au camp de l’auteur, qui la mène au moins une heure', () => {
  fixer(95, 1);
  expect(campOf(lu(H))).toBe('ennemis');
  const emprise = garanti(lu(H).activeEffects?.find((e) => e.allegeance), H, 'allégeance');
  expect(emprise.allegeance?.conducteur).toBe(E);
  expect(emprise.duration).toMatchObject({ scale: 'rounds' });
  expect((emprise.duration as { left: number }).left).toBeGreaterThanOrEqual(600);
});

it('le Test opposé gagné, le regard glisse', () => {
  fixer(1, 95);
  expect(lu(H).activeEffects?.some((e) => e.allegeance) ?? false).toBe(false);
});

it('à son tour, un Point de Détermination l’en défait ; sans lui, le Test de Calme échoué la laisse sous l’emprise', () => {
  fixer(95, 1);
  lu(H).resolve = 1;
  debutDeSonTour('calme');
  expect([campOf(lu(H)), lu(H).resolve]).toEqual(['ennemis', 1]);
  debutDeSonTour('determination');
  expect([campOf(lu(H)), lu(H).resolve]).toEqual(['groupe', 0]);
});
