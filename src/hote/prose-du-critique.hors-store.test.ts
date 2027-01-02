import { describe, it, expect, beforeEach } from 'vitest';
import { applyCriticalToTarget } from '../noyau/combat/critique';
import { ouvrirLeCritiqueDeStructure } from '../noyau/combat/critiqueDeStructure';
import { ouvrirLesCritiques } from '../noyau/critiqueDeNavire';
import { subirLesCritiques } from '../noyau/critiqueDeNavire.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { vehicleCombatant } from '../engine/vehicle';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc, type Banc } from '../noyau/banc.testkit';
import { heroFaceAUnEnnemi } from '../noyau/combatDeTest.testkit';
import { seedBattleRng } from '../noyau/battleRng';
import { evLines } from '../noyau/combatLog';
import type { EntreeDuJournal, LigneDuJournal } from '../noyau/index';
import { testScene } from '../scenes/scene.testkit';
import { resolveCritique } from '../engine/critical';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { zonesDeLEtat } from './ecran.testkit';
import { lignesDuJournal } from './ecran/ensemble';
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
  remplacer(structure.entries, 40, 'fixture-structure', { note: PROSE.structure, blessures: 0 });
  const navires = structuredClone(livre['critiques-de-coque.json']!);
  remplacer(navires.find((d) => d.id === 'navire-coque')!.entries, 5, 'fixture-navire', { note: PROSE.navire, shrapnel: 1 });
  return catalogueDeTest({ ...livre, 'criticals.json': criticals, 'structure-criticals.json': structure, 'critiques-de-coque.json': navires });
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

// AGENTS.md règle 5 : la prose d'une rangée de Critique (LDB 18, AA 77 l.24-35, MDG 70) se lit dans la donnée, par l'hôte.
describe('la prose d’une rangée de Critique : l’hôte la lit dans la donnée, le journal n’en porte aucune', () => {
  const cas: [string, string, (log: EntreeDuJournal[]) => void][] = [
    ['combattant (LDB 18)', PROSE.combattant, (log) => {
      const { H, E } = enPlace();
      const crit = resolveCritique('ldb', H, 'tete', { forcedRoll: 63 }, banc.getState().catalogue);
      applyCriticalToTarget(H, 'tete', 0, log, banc.setState, { get: banc.getState, prerolled: crit, ctx: { attackerId: E.id, attackerKind: 'ennemis' } });
    }],
  ];
  it.each(cas)('fenêtre : %s', (_, prose, appliquer) => {
    const log: EntreeDuJournal[] = [];
    appliquer(log);
    expect(effetsDeLaFenetre(), 'la fenêtre dit exactement la prose de la rangée').toEqual([prose]);
    expect(log.map((e) => redigerSansRattache(e)).filter((texte) => texte === prose), 'le journal ne recopie pas la prose').toEqual([]);
  });

  // MDG 70 l.13
  it('navire : la rangée tirée dit sa prose dans la fenêtre de son étape ; le journal ne la recopie pas', () => {
    const { H } = enPlace();
    const coque = { ...garanti(vehicleCombatant(entreeDe('vehicles', 'cogue', catalogueDuProcessus())!), 'cogue', 'coque'), crewIds: [H.id], pos: H.pos };
    const { battle } = banc.getState();
    banc.setState({ battle: { ...battle!, combatants: [...battle!.combatants, coque] } });
    ouvrirLesCritiques(banc.getState, banc.setState, { coqueId: coque.id, file: [{ id: 'coque' }] });
    const { participants, cursor } = banc.getState().pendingCascade!;
    banc.getState().jetImposerLeResultat('cascadeTirage', 5, participants[cursor].id);
    const corps = zonesDeLEtat(banc.getState())['fenetre.corps'];
    expect(corps.flatMap((e) => (e.type === 'ligne' ? [e.texte] : [])), 'la fenêtre dit exactement la prose de la rangée').toEqual([PROSE.navire]);
    banc.getState().jetValider('cascade');
    const journal = banc.getState().battle!.log.map((l) => redigerSansRattache(l.entree));
    expect(journal.filter((texte) => texte?.includes('Fixture fixture-navire'))).toHaveLength(1);
    expect(journal.filter((texte) => texte?.includes(PROSE.navire)), 'le journal ne recopie pas la prose').toEqual([]);
  });

  it('Structure (AA 76) : la rangée tirée dit sa prose dans la fenêtre de son étape, et au détail de sa ligne de journal', () => {
    const { H, E } = enPlace();
    const avant = banc.getState().battle!.log.length;
    ouvrirLeCritiqueDeStructure(banc.getState, banc.setState, E, 0, { auteurId: H.id });
    const { participants, cursor } = banc.getState().pendingCascade!;
    banc.getState().jetImposerLeResultat('cascadeTirage', 40, participants[cursor].id);
    const corps = zonesDeLEtat(banc.getState())['fenetre.corps'];
    expect(corps.flatMap((e) => (e.type === 'ligne' ? [e.texte] : [])), 'la fenêtre dit exactement la prose de la rangée').toEqual([PROSE.structure]);
    banc.getState().jetValider('cascade');
    const log = banc.getState().battle!.log.slice(avant).map((l) => l.entree).filter((e) => e.sorte === 'critiqueDeStructure');
    expect(journalDeCombatRendu(log).map((l) => [l.texte, l.detail])).toEqual([['Critique de Structure : Fixture fixture-structure. (dé fixé)', PROSE.structure]]);
  });

  it('journal de partie, Critique du navire de campagne en mer : la ligne du Critique porte la prose au détail', () => {
    enPlace();
    banc.setState({ battle: null, vessel: { uid: 'cogue-de-campagne', vehicleId: 'cogue', criticals: [] } as never });
    const avant = banc.getState().journal.length;
    subirLesCritiques(banc, { file: [{ id: 'coque' }], equipageEpargne: true }, { critique: 5 });
    const lignes = banc.getState().journal.slice(avant).map((entree): LigneDuJournal => ({ de: 'journal', entree, heure: 0 }));
    expect(lignesDuJournal(banc.getState(), 0, lignes, 0).lignes.map((l) => [l.texte, l.detail])).toEqual([
      ['d10 à 5. (dé fixé)', null],
      ['Critique de véhicule (coque) : Fixture fixture-navire — Éclats 1. (dé fixé)', PROSE.navire],
    ]);
  });
});
