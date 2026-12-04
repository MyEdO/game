import { describe, it, expect, beforeEach } from 'vitest';
import { applyCriticalToTarget, applyHullCriticalToTarget, applyStructureCriticalToTarget } from '../noyau/combatFlow';
import { applyVesselCritical } from '../noyau/seaVoyageFlow';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { heroFaceAUnEnnemi } from '../noyau/combatDeTest.testkit';
import { seedBattleRng, battleRng } from '../noyau/battleRng';
import { evLines } from '../noyau/combatLog';
import type { EntreeDuJournal, LigneDuJournal } from '../noyau/index';
import { testScene } from '../scenes/test-fixture';
import { resolveCritique } from '../engine/critical';
import { rollShipCritical } from '../engine/shipCritical';
import { desEnSuite } from '../engine/dice.testkit';
import { faitsDe } from '../engine/faits';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { zonesDeLEtat } from './ecran.testkit';
import { lignesDuJournal } from './ecran';
import { redigerSansRattache } from './journal';

const PROSE = { combattant: 'PROSE SENTINELLE COMBATTANT', structure: 'PROSE SENTINELLE STRUCTURE', navire: 'PROSE SENTINELLE NAVIRE' };

/** La rangée de `rangees` qu'atteint le dé `de`, remplacée par une rangée de fixture `id` portant `champs`. */
function remplacer<R extends { min?: number | null; max?: number | null }>(rangees: R[], de: number, id: string, champs: Partial<R>): void {
  const i = rangees.findIndex((r) => (r.min ?? 0) <= de && de <= (r.max ?? r.min ?? 0));
  rangees[i] = { ...rangees[i], id, label: `Fixture ${id}`, ...champs };
}

/** Le catalogue vivant dont les trois documents de Critique sont REMPLACÉS par des copies à rangée de fixture : prose
 *  sentinelle ; la Structure n'inflige aucune Blessure, le navire porte des Éclats 1. */
function catalogueDesCritiques() {
  const livre = livreDe(catalogueDuProcessus());
  const criticals = structuredClone(livre['criticals.json']!);
  remplacer(criticals.find((d) => d.id === 'criticals-ldb-tete')!.entries, 63, 'fixture-combattant', { desc: PROSE.combattant });
  const structure = structuredClone(livre['structure-criticals.json']!);
  remplacer(structure.entries, 40, 'fixture-structure', { note: PROSE.structure, wounds: 0 });
  const navires = structuredClone(livre['ship-criticals.json']!);
  remplacer(navires.tables.coque, 5, 'fixture-navire', { note: PROSE.navire, shrapnel: 1 });
  return catalogueDeTest({ ...livre, 'criticals.json': criticals, 'structure-criticals.json': structure, 'ship-criticals.json': navires });
}

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Le héros face à l'ennemi, sous le catalogue des Critiques de fixture. */
function enPlace() {
  const duel = heroFaceAUnEnnemi(banc, testScene());
  banc.setState({ catalogue: catalogueDesCritiques() });
  seedBattleRng(1);
  return duel;
}

/** Les lignes de prose de la fenêtre de l'étape courante (`critique/effet/i`). */
const effetsDeLaFenetre = (): string[] =>
  zonesDeLEtat(banc.getState())['fenetre.corps'].flatMap((e) => (e.type === 'ligne' && e.id.startsWith('critique/effet/') ? [e.texte] : []));

/** Le journal de combat `log` tel que l'hôte le rend (`lignesDuJournal`). */
const journalDeCombatRendu = (log: EntreeDuJournal[]) =>
  lignesDuJournal(banc.getState(), 0, evLines(log, 'critique').map((evenement): LigneDuJournal => ({ de: 'combat', evenement, heure: 0 })), 0).lignes;

// AGENTS.md règle 5 : la prose d'une rangée de Critique (LDB 18, AA 10 l.116-127, MDG 13) se lit dans la donnée, par l'hôte.
describe('la prose d’une rangée de Critique : l’hôte la lit dans la donnée, le journal n’en porte aucune', () => {
  const cas: [string, string, (log: EntreeDuJournal[]) => void][] = [
    ['combattant (LDB 18)', PROSE.combattant, (log) => {
      const { H, E } = enPlace();
      const crit = resolveCritique('ldb', H, 'tete', desEnSuite([5], { boucle: true }), { forcedRoll: 63 }, banc.getState().catalogue);
      applyCriticalToTarget(H, 'tete', 0, log, banc.setState, { get: banc.getState, prerolled: crit, ctx: { attackerId: E.id, attackerKind: 'ennemi' } });
    }],
    ['Structure (AA 10)', PROSE.structure, (log) => {
      const { H, E } = enPlace();
      applyStructureCriticalToTarget(banc.getState, banc.setState, E, { attackerId: H.id, attackerKind: 'heros' }, log, { forcedRoll: 40 });
    }],
    ['navire (MDG 13)', PROSE.navire, (log) => {
      const { H, E } = enPlace();
      E.crewIds = [H.id];
      applyHullCriticalToTarget(E, 'voile', log, banc.setState, { get: banc.getState, ctx: { attackerId: H.id, attackerKind: 'heros' }, forcedLocRoll: 50, forcedCritRoll: 5 });
    }],
  ];
  it.each(cas)('fenêtre : %s', (_, prose, appliquer) => {
    const log: EntreeDuJournal[] = [];
    appliquer(log);
    expect(effetsDeLaFenetre(), 'la fenêtre dit exactement la prose de la rangée').toEqual([prose]);
    expect(log.map(redigerSansRattache).filter((texte) => texte === prose), 'le journal ne recopie pas la prose').toEqual([]);
  });

  // MDG 13 l.664
  it('navire : la fenêtre porte en puce les faits de son Critique (Éclats sur l’équipage)', () => {
    const log: EntreeDuJournal[] = [];
    cas[2][2](log);
    const faits = faitsDe(log);
    expect(faits.length, 'le Critique de coque applique ses Éclats à l’équipage').toBe(1);
    expect(zonesDeLEtat(banc.getState())['fenetre.corps'].filter((e) => e.type === 'puce').map((e) => e.id)).toEqual(faits.map((f, i) => `critique/${f.genre}/${i}`));
  });

  it('journal de combat, Structure entre ennemis (sans fenêtre) : la ligne du Critique porte la prose au détail', () => {
    const { E } = enPlace();
    const log: EntreeDuJournal[] = [];
    applyStructureCriticalToTarget(banc.getState, banc.setState, E, { attackerId: 'autre', attackerKind: 'ennemi' }, log, { forcedRoll: 40 });
    expect(banc.getState().pendingCascade, 'aucune fenêtre : seul le journal le dit').toBeNull();
    expect(journalDeCombatRendu(log).map((l) => [l.texte, l.detail])).toEqual([['Critique de Structure : Fixture fixture-structure.', PROSE.structure]]);
  });

  it('journal de partie, Critique du navire de campagne en mer : la ligne du Critique porte la prose au détail', () => {
    const { E } = enPlace();
    banc.setState({ vessel: { criticals: [] } as never });
    const avant = banc.getState().journal.length;
    applyVesselCritical(banc.getState, banc.setState, rollShipCritical('coque', battleRng(), 5, undefined, banc.getState().catalogue), true, E);
    const lignes = banc.getState().journal.slice(avant).map((entree): LigneDuJournal => ({ de: 'journal', entree, heure: 0 }));
    expect(lignesDuJournal(banc.getState(), 0, lignes, 0).lignes.map((l) => [l.texte, l.detail])).toEqual([['Critique navire (coque) : Fixture fixture-navire — Éclats 1.', PROSE.navire]]);
  });
});
