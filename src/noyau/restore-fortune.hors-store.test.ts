import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { restoreFortune } from '../engine/fortune';
import { fortuneMax } from '../engine/talentEffects';
import type { Combatant } from '../engine/types';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { entreeDeFait } from '../engine/faits';
import { campOf } from '../engine/relations';
import { libelleEffet } from '../data/schemas/defs-scenes/effets';

const talent = 'chance-du-test';
const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'talents.json': [{
    id: talent, type: 'talents', label: 'Chance du test', max: 2, test: null, specs: [],
    source: { book: 'livre-de-base', page: 122 }, passive: [{ op: 'attrMod', attr: 'fortune', mod: 1 }],
  }],
});
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });

const hero = (p: Partial<Combatant>): Combatant =>
  combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', fate: 3, fortune: 0, ...p });

describe('Effet restoreFortune — Chance regagnée en début de session (LDB 17 l.41)', () => {
  beforeEach(() => { banc.setState({ battle: null, mode: 'exploration' }); });

  it('chaque héros regagne sa Chance jusqu’au maximum = Destin actuel', () => {
    const a = hero({ id: 'a', fate: 3, fortune: 0 });
    const b = hero({ id: 'b', fate: 2, fortune: 1 });
    banc.setState({ party: [a, b] });
    applyEffects(banc.getState, banc.setState, [{ type: 'restoreFortune' }]);
    const p = banc.getState().party;
    expect(p.find((h) => h.id === 'a')!.fortune).toBe(3); // 0 → Destin 3
    expect(p.find((h) => h.id === 'b')!.fortune).toBe(2); // 1 → Destin 2
  });

  it('le journal reçoit EXACTEMENT la Chance regagnée de chaque héros dont elle varie, à la source de l’Effet', () => {
    const h1 = hero({ id: 'h1', fate: 3, fortune: 1 });
    const h2 = hero({ id: 'h2', fate: 3, fortune: 3 });
    banc.setState({ party: [h1, h2] });
    const journal = capterLesEntrees(banc);
    applyEffects(banc.getState, banc.setState, [{ type: 'restoreFortune' }]);
    expect(journal).toEqual([entreeDeFait(h1, {
      genre: 'reserve', cible: 'h1', camp: campOf(h1), champ: 'fortune', valeur: 2, total: 3,
    }, { libelle: libelleEffet('restoreFortune') })]);
  });

  it('n’affecte pas un combattant sans Destin (ennemi)', () => {
    const enemy = hero({ id: 'e', camp: 'ennemis', fate: undefined, fortune: 0 });
    banc.setState({ party: [enemy] });
    applyEffects(banc.getState, banc.setState, [{ type: 'restoreFortune' }]);
    expect(banc.getState().party[0].fortune).toBe(0); // inchangé
  });
});

describe('engine/fortune.restoreFortune — helper PUR partagé (LDB 17 l.41)', () => {
  it('ramène la Chance d’un héros à son Destin, rend un non-héros tel quel', () => {
    const a = hero({ id: 'a', fate: 3, fortune: 0 });
    const b = hero({ id: 'b', fate: 2, fortune: 1 });
    const enemy = hero({ id: 'e', camp: 'ennemis', fate: undefined, fortune: 0 });
    expect(restoreFortune(a, cat).heros.fortune).toBe(3);
    expect(restoreFortune(b, cat).heros.fortune).toBe(2);
    expect(restoreFortune(enemy, cat)).toEqual({ heros: enemy, fait: null }); // pas de Destin → inchangé
  });

  // Le plafond de Chance n'est PAS l'Indice de Destin nu : « Votre maximum de Points de Chance est à
  // présent égal à votre nombre actuel de Points de Destin, plus le nombre de fois que vous avez pris
  // Chanceux. » (LDB 10 l.160). La restauration de séance vise donc `fortuneMax`, jamais `fate`.
  it('restaure au plafond RÉEL : Destin 2 + Chanceux ×2 → 4 (fortuneMax), et Destin nu → fate', () => {
    const chanceux = hero({ id: 'c', fate: 2, fortune: 0, talents: [{ talentId: talent, times: 2 }] });
    const nu = hero({ id: 'n', fate: 2, fortune: 0 });
    expect(fortuneMax(chanceux, cat)).toBe(4); // le plafond mesuré, pas une valeur forcée
    expect(restoreFortune(chanceux, cat).heros.fortune).toBe(4);
    expect(restoreFortune(nu, cat).heros.fortune).toBe(2);
  });

  it('la voie « Longues Séances de Jeu » (store.restaurerLaFortune, LDB 17 l.47) tient le MÊME plafond', () => {
    const chanceux = hero({ id: 'c', fate: 2, fortune: 0, talents: [{ talentId: talent, times: 2 }] });
    banc.setState({ party: [chanceux], battle: null, mode: 'exploration' });
    banc.getState().restaurerLaFortune();
    expect(banc.getState().party[0].fortune).toBe(4);
  });

  it('logique IDENTIQUE au case Effet `restoreFortune` (pas de duplication)', () => {
    const party = [hero({ id: 'a', fate: 4, fortune: 1 }), hero({ id: 'b', fate: 2, fortune: 0 })];
    // Référence : l'Effet de scène (applyEffects → case restoreFortune).
    banc.setState({ party: party.map((h) => ({ ...h })) });
    applyEffects(banc.getState, banc.setState, [{ type: 'restoreFortune' }]);
    const viaEffect = banc.getState().party.map((h) => h.fortune);
    // Le helper pur doit produire EXACTEMENT le même résultat.
    const viaHelper = party.map((h) => restoreFortune({ ...h }, cat).heros.fortune);
    expect(viaHelper).toEqual(viaEffect);
  });
});

describe('store.restaurerLaFortune — règle « Longues Séances de Jeu » mode manual (LDB 17 l.47)', () => {
  beforeEach(() => { banc.setState({ battle: null, mode: 'exploration' }); });

  it('un héros fortune < fate voit sa Chance remise à fate', () => {
    const a = hero({ id: 'a', fate: 3, fortune: 1 });
    const b = hero({ id: 'b', fate: 2, fortune: 0 });
    banc.setState({ party: [a, b] });
    banc.getState().restaurerLaFortune();
    const p = banc.getState().party;
    expect(p.find((h) => h.id === 'a')!.fortune).toBe(3);
    expect(p.find((h) => h.id === 'b')!.fortune).toBe(2);
  });

  it('produit le MÊME état que l’Effet `restoreFortune` (réutilise la même logique)', () => {
    const mk = () => [hero({ id: 'a', fate: 5, fortune: 2 }), hero({ id: 'b', fate: 3, fortune: 3 })];
    // Via l'action du noyau.
    banc.setState({ party: mk() });
    banc.getState().restaurerLaFortune();
    const viaAction = banc.getState().party.map((h) => h.fortune);
    // Via l'Effet de scène.
    banc.setState({ party: mk() });
    applyEffects(banc.getState, banc.setState, [{ type: 'restoreFortune' }]);
    const viaEffect = banc.getState().party.map((h) => h.fortune);
    expect(viaAction).toEqual(viaEffect);
  });
});
