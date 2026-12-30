/**
 * L'alchimie en interlude (MyEdO/game#7701) : l'alchimiste choisit son produit, le réussit, le reçoit et le vend ; la Haute
 * Alchimie demande Seconde vue, la substance ordinaire puis ses DR. VDM 03 l.634-744
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { setDesFixes } from '../engine/fixedDie';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { toBrass } from '../engine/money';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import type { AxeDe } from './choixDesFenetres';
import { avecLaPosition } from './compagnies';
import { pratiquer, tirerSansEffet, type Composee, activiteOuverte, issueDActivite, idDeLActivite } from './interlude.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';

const [VILLE, BOURG] = ['ville', 'bourg'].map(lieuDeTest);
const ORDINAIRE = 'alchimie-ordinaire';
const HAUTE = 'haute-alchimie';
const VENDRE = 'trouver-un-client';

const objet = (id: string, qty = 1): ItemInstance => ({ ...garanti(itemFromTrappingById(id, idsDeTest), id, 'objet'), qty });
const alchimiste = (talents: string[] = [], items: ItemInstance[] = [objet('laboratoire-alchimique')]): Combatant =>
  withBourseMoney({
    ...combattantDeTest({ id: 'A', label: 'A', camp: 'groupe', skills: [{ id: 'metier', spec: 'alchimiste', characteristic: 'dexterite', advances: 20 }], items }),
    talents: talents.map((id) => ({ talentId: id, times: 1 })),
  }, { gold: 50, silver: 0, brass: 0 }, idsDeTest);

/** Un interlude de quatre semaines du héros au lieu `ici`, une ville et son marché ou un bourg. */
function monter(h: Combatant, ici = VILLE): Banc {
  const banc = ouvrirLeBanc({ graine: 7701, desFixes: true, etat: { party: [h] } });
  const lieu = (id: typeof VILLE, taille: number) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, taille, richesse: 3, services: [{ kind: { id: 'marche' }, label: 'Marché' }, { kind: { id: 'guilde' }, label: 'Guilde' }] });
  banc.setState((s) => ({ worldMap: { id: 'w', label: 'W', routes: [], places: [lieu(VILLE, 4), lieu(BOURG, 2)] }, ...avecLaPosition(s, { lieu: ici }), screen: 'interlude' }) as never);
  banc.actions.ouvrirLInterlude(4);
  tirerSansEffet(banc.getState);
  return banc;
}
const lui = (banc: Banc) => banc.getState().party[0];
const brass = (banc: Banc) => toBrass(bourseOf(lui(banc)));
const reste = (banc: Banc) => banc.getState().interlude!.perHero.A.left;
const quantite = (banc: Banc, id: string) => (lui(banc).items ?? []).filter((i) => i.trappingId === id).reduce((n, i) => n + (i.qty ?? 1), 0);
const reglage = (banc: Banc, axe: AxeDe<'interlude'>) => (reglageDuChoixDeFenetre(banc.getState(), 'interlude', axe, 'A').valeurs ?? []).map((v) => ({ valeur: v.valeur, refus: v.refus?.motif ?? null }));
const refusDEntrer = (banc: Banc, def: string) => reglage(banc, 'activite').find((v) => v.valeur === def)?.refus;
/** La séance de `def`, son Test posé au DR `dr` ; rend la Difficulté de ce Test. */
function seance(banc: Banc, def: string, dr: number, c: Composee = {}) {
  pratiquer(banc.getState, 'A', def, c);
  const difficulte = activiteOuverte(banc.getState())?.difficulty;
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: dr >= 0 ? 1 : 92, success: verdictFixe(dr >= 0), sl: drFixe(dr) }));
  banc.actions.jetValider('cascade');
  return difficulte;
}

beforeEach(() => setDesFixes(true));
afterEach(() => setDesFixes(false));

describe('l’alchimie ordinaire (VDM 03 l.634-681)', () => {
  it('le produit choisi se paie, se réussit, se reçoit, puis se vend à son prix', () => {
    const banc = monter(alchimiste());
    const [avant, avantReste] = [brass(banc), reste(banc)];
    expect(seance(banc, ORDINAIRE, 0, { options: ['produit|poudreAmelioree'] })).toBe('intermediaire');
    expect([avant - brass(banc), quantite(banc, 'tonnelet-de-poudre-noire-amelioree'), avantReste - reste(banc)]).toEqual([48, 1, 1]);
    const paye = brass(banc);
    const { uid } = lui(banc).items!.find((i) => i.trappingId === 'tonnelet-de-poudre-noire-amelioree')!;
    pratiquer(banc.getState, 'A', VENDRE, { itemUid: uid });
    expect(testOuvert(banc.getState())).toMatchObject({ sujet: { skill: { id: 'ragot' } }, difficulty: 'complexe' });
    banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
    banc.actions.jetImposerLeResultat('cascade', 5, idDuTest(banc.getState()));
    banc.actions.jetValider('cascade');
    expect([brass(banc) - paye, quantite(banc, 'tonnelet-de-poudre-noire-amelioree')]).toEqual([480, 0]);
  });

  it.each([[0, 12], [1, 12], [2, 13], [4, 14], [9, 14]])('à %i DR, douze vessies de gaz en font %i', (dr, n) => {
    const banc = monter(alchimiste());
    seance(banc, ORDINAIRE, dr, { options: ['produit|vessies'] });
    expect(quantite(banc, 'vessie-de-gaz-porteur')).toBe(n);
  });

  it('un échec coûte les matériaux et ne rend rien', () => {
    const banc = monter(alchimiste());
    const avant = brass(banc);
    seance(banc, ORDINAIRE, -1, { options: ['produit|savon'] });
    expect([avant - brass(banc), quantite(banc, 'savon')]).toEqual([96, 0]);
  });

  it.each<[string, Combatant, string | null | undefined]>([
    ['sans laboratoire', alchimiste([], []), 'refusee'],
    ['par Concocter', alchimiste(['concocter'], []), null],
    ['par le laboratoire portatif', alchimiste([], [objet('laboratoire-alchimique-portatif')]), null],
  ])('%s', (_cas, h, attendu) => {
    const refus = refusDEntrer(monter(h), ORDINAIRE);
    if (attendu === null) expect(refus).toBeNull(); else expect(refus).not.toBeNull();
  });
});

describe('trouver un client (VDM 03 l.683-705)', () => {
  it('hors d’une ville, seul l’argent se vend', () => {
    const banc = monter(alchimiste([], [objet('demi-kilo-d-argent'), objet('teinture-verte-ou-jaune', 120), objet('epee')]), BOURG);
    banc.actions.fenetreChoisir('interlude', 'activite', VENDRE, 'A');
    const offerts = reglage(banc, 'objet').filter((v) => v.refus === null).map((v) => lui(banc).items!.find((i) => i.uid === v.valeur)?.trappingId);
    expect(offerts).toEqual(['demi-kilo-d-argent']);
  });
});

describe('la Haute Alchimie (VDM 03 l.732-744)', () => {
  it('demande Seconde vue, en plus du laboratoire', () => {
    expect(refusDEntrer(monter(alchimiste()), HAUTE)).not.toBeNull();
    expect(refusDEntrer(monter(alchimiste(['seconde-vue'], [])), HAUTE)).not.toBeNull();
    expect(refusDEntrer(monter(alchimiste(['seconde-vue'])), HAUTE)).toBeNull();
  });

  it('la substance ordinaire réussie ouvre le Test étendu ; à 20 DR le produit est fait, ses matériaux payés une fois', () => {
    const banc = monter(alchimiste(['seconde-vue']));
    const avant = brass(banc);
    expect(seance(banc, HAUTE, 6, { options: ['produit|poudreDeLeonardo'] })).toBe('intermediaire');
    expect(lui(banc).ouvrages).toMatchObject([{ activite: HAUTE, fait: 0, cible: 20 }]);
    expect(seance(banc, HAUTE, 12)).toBe('complexe');
    expect([lui(banc).ouvrages?.[0].fait, quantite(banc, 'poudre-alchimique-de-leonardo')]).toEqual([12, 0]);
    seance(banc, HAUTE, 8);
    expect([lui(banc).ouvrages ?? [], quantite(banc, 'poudre-alchimique-de-leonardo'), avant - brass(banc)]).toEqual([[], 12, 36]);
  });

  it('la substance ordinaire manquée se refait', () => {
    const banc = monter(alchimiste(['seconde-vue']));
    seance(banc, HAUTE, -1, { options: ['produit|prisme'] });
    expect(seance(banc, HAUTE, 3)).toBe('intermediaire');
    expect(seance(banc, HAUTE, 3)).toBe('difficile');
  });
});
