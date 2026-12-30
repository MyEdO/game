/**
 * LA DOSE D'UNE HERBE OU D'UNE POTION, sans store (#4839) : un même buveur ne prend qu'une dose de l'objet par
 * période (rencontre, jour de jeu, Blessure Critique subie) ; la dose de trop est refusée et dite, l'objet gardé, par
 * le verdict unique `refusDeConsommer`, celui que rend aussi le geste `utiliser` de `gestesDeLObjet`. La période
 * suivante la rouvre. LDB 72 l.22, l.24, l.28, l.30
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { poserLEtat } from '../engine/poseDesEtats';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { entreeEnRencontre, sortieDeRencontre } from '../engine/persistence';
import { resolveCritique } from '../engine/critical';
import { lancerDuTableau } from '../engine/critical.testkit';
import { desEnSuite } from '../engine/dice.testkit';
import type { Combatant } from '../engine/types';
import { gestesDeLObjet } from './gestesDeLObjet';
import { applyCriticalToTarget } from './combat/critique';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';

/** Un banc dont le Vétéran porte deux doses du produit `trappingId` (uids `dose-1`, `dose-2`), sa fiche ajustée par
 *  `fiche`. */
function avecDeuxDoses(trappingId: string, fiche: (h: Combatant) => void = () => {}): Banc {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Vétéran', seed: 1601 });
  poserLInventaire(h, [...(h.items ?? []), ...['dose-1', 'dose-2'].map((uid) => ({ ...itemFromTrappingById(trappingId, idsDeTest)!, uid }))]);
  fiche(h);
  return ouvrirLeBanc({ graine: 7, etat: { party: [h] } });
}

const veteran = (banc: Banc) => banc.getState().party[0];
const porte = (banc: Banc, uid: string) => !!veteran(banc).items?.some((i) => i.uid === uid);


/** Retouche la fiche du Vétéran. */
function retoucher(banc: Banc, f: (h: Combatant) => void): void {
  const h = structuredClone(veteran(banc));
  f(h);
  banc.setState({ party: [h] });
}

const grandBlesse = (h: Combatant) => { poserLesBlessures(h, { ...h.wounds, current: 1 }); };

describe('Dose — une par période et par buveur', () => {
  it('Potion de guérison : la seconde de la rencontre est refusée et dite, comme le geste de la fiche la ferme', () => {
    const banc = avecDeuxDoses('potion-de-guerison', grandBlesse);
    banc.actions.utiliserLObjet('dose-1');
    expect(porte(banc, 'dose-1'), 'la première est bue').toBe(false);
    const refus = { motif: 'doseDejaPrise', qui: 'Vétéran', objet: 'Potion de guérison', periode: 'rencontre' };
    expect(gestesDeLObjet(banc.getState(), veteran(banc).id, 'dose-2')?.utiliser?.refus).toEqual(refus);
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('dose-2'))).toEqual({ journal: [], refus });
    expect(porte(banc, 'dose-2'), 'l’objet est gardé').toBe(true);
  });

  it('En combat : la seconde Potion de la rencontre est refusée, la dose suit le héros hors du combat, le combat suivant la rouvre', () => {
    const banc = avecDeuxDoses('potion-de-guerison', grandBlesse);
    const h = veteran(banc);
    const H = { ...entreeEnRencontre(h, []), pos: { x: 1, y: 1 } };
    const E = { ...entreeEnRencontre(h, []), id: 'ennemi', camp: 'ennemis' as const, items: [], pos: { x: 3, y: 1 } };
    banc.setState({ battle: { combatants: [H, E], order: [H.id, E.id], turn: 0, round: 1, acted: false, log: [], over: null } as never });
    banc.actions.utiliserLObjet('dose-1');
    banc.actions.utiliserLObjet('dose-2');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'doseDejaPrise', qui: 'Vétéran', objet: 'Potion de guérison', periode: 'rencontre' });
    const combattant = banc.getState().battle!.combatants.find((c) => c.id === h.id)!;
    expect(['dose-1', 'dose-2'].map((uid) => !!combattant.items?.some((i) => i.uid === uid)), 'la première bue, la seconde gardée').toEqual([false, true]);
    const sorti = sortieDeRencontre(h, combattant, []);
    expect(sorti.dosesDeRencontre, 'la dose suit le héros hors du combat').toEqual(['potion-de-guerison']);
    expect(entreeEnRencontre(sorti, []).dosesDeRencontre, 'le combat suivant la rouvre').toEqual([]);
  });

  it('Soude commune : une par rencontre', () => {
    const banc = avecDeuxDoses('soude-commune', (h) => poserLEtat(h, 'sonne', 2, catalogueDuProcessus()));
    banc.actions.utiliserLObjet('dose-1');
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('dose-2')))
      .toEqual({ journal: [], refus: { motif: 'doseDejaPrise', qui: 'Vétéran', objet: 'Soude commune', periode: 'rencontre' } });
  });

  it('Racine de terre : une par jour, le jour suivant la rouvre', () => {
    const banc = avecDeuxDoses('racine-de-terre');
    banc.actions.utiliserLObjet('dose-1');
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('dose-2')))
      .toEqual({ journal: [], refus: { motif: 'doseDejaPrise', qui: 'Vétéran', objet: 'Racine de terre', periode: 'jour' } });
    banc.setState({ gameTime: banc.getState().gameTime + MINUTES_PER_DAY });
    banc.actions.utiliserLObjet('dose-2');
    expect(porte(banc, 'dose-2'), 'bue le jour suivant').toBe(false);
  });

  it('Faxtoryll : une par Blessure Critique, la Critique suivante la rouvre', () => {
    const hemorragique = (h: Combatant) => poserLEtat(h, 'hemorragique', 2, catalogueDuProcessus(), { auteur: null });
    const banc = avecDeuxDoses('faxtoryll', hemorragique);
    banc.actions.utiliserLObjet('dose-1');
    retoucher(banc, hemorragique);
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('dose-2')))
      .toEqual({ journal: [], refus: { motif: 'doseDejaPrise', qui: 'Vétéran', objet: 'Faxtoryll', periode: 'blessureCritique' } });
    retoucher(banc, (h) => {
      const crit = resolveCritique('ldb', h, 'brasD', { forcedRoll: lancerDuTableau('ldb', 'brasD', desEnSuite([5], { boucle: true, borne: true })), overkill: 0 });
      applyCriticalToTarget(h, 'brasD', 0, [], () => {}, { prerolled: crit, suppressReveal: true, get: banc.getState });
    });
    banc.actions.utiliserLObjet('dose-2');
    expect(porte(banc, 'dose-2'), 'appliqué sur la nouvelle Critique').toBe(false);
  });

  it('Potion de vitalité, sans Dose : se boit à volonté', () => {
    const banc = avecDeuxDoses('potion-de-vitalite', (h) => poserLEtat(h, 'extenue', 2, catalogueDuProcessus()));
    banc.actions.utiliserLObjet('dose-1');
    retoucher(banc, (h) => poserLEtat(h, 'extenue', 1, catalogueDuProcessus()));
    banc.actions.utiliserLObjet('dose-2');
    expect([porte(banc, 'dose-1'), porte(banc, 'dose-2')]).toEqual([false, false]);
  });
});
