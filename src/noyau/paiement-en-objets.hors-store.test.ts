import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, capterLeJournal, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { emptyScene } from './monde/scene';
import { applyEffects } from './combatEffects';
import { condCtx } from './bourseFlow';
import { evalCondition } from '../engine/flowCore';
import { avecObjet, itemFromTrappingById, unitesDuTrapping } from '../engine/items';
import { applyOps } from '../engine/ops';
import { makeRNG } from '../engine/dice';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { Combatant } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import { t } from '../i18n';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { emptyNarratif } from './monde/campaignNarratif';

const CAT = catalogueDuBanc();

const TROPHEE = 'trophee';

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

/** Le héros `h` portant `n` Trophées, un objet par unité ; `paquet` en ajoute un seul de cette quantité. */
function porteur(h: Combatant, n: number, paquet?: number): Combatant {
  let c = h;
  for (let i = 0; i < n; i++) c = avecObjet(c, itemFromTrappingById(TROPHEE, idsDeTest, undefined, undefined, CAT)!, CAT);
  if (paquet) c = avecObjet(c, { ...itemFromTrappingById(TROPHEE, idsDeTest, undefined, undefined, CAT)!, qty: paquet }, CAT);
  return c;
}

const payer = (count: number, objet = TROPHEE): Effect => ({ type: 'ops', on: 'groupe', ops: [{ op: 'payerEnObjets', objet: { id: objet }, count }] });
const stocks = () => get().party.map((h) => unitesDuTrapping([h], TROPHEE));
/** Les faits de possession d'un journal : cible, valeur, nom du bien. */
const possessions = (journal: readonly EntreeDuJournal[]) => journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'possession' && 'trapping' in e.fait.objet
  ? [[e.fait.cible, e.fait.valeur, e.fait.objet.nom]] : []));

beforeEach(() => {
  banc = ouvrirLeBanc({ etat: { tientUneReserve: true } });
  const [a, b, c] = tousLesHerosDeScenario(idsDeTest);
  set({
    party: [porteur(a, 2), porteur(b, 1), porteur(c, 0, 3)],
    scene: { ...emptyScene('hameau', 2, 2), label: 'Hameau', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null, flags: {}, journal: [],
  });
});

describe('payer en objets : un coût en trapping prélevé sur les inventaires du groupe, tout ou rien (#5305)', () => {
  it('prélève 5 Trophées répartis sur trois héros, dans l’ordre du groupe, puis refuse ce qui dépasse le stock', () => {
    expect(stocks(), 'prémisse : 2 + 1 + un paquet de 3').toEqual([2, 1, 3]);
    const journal = capterLeJournal(banc);

    applyEffects(get, set, [payer(5)]);
    expect(stocks()).toEqual([0, 0, 1]);
    expect(get().party[2].items!.filter((i) => i.trappingId === TROPHEE).map((i) => i.qty)).toEqual([1]);
    expect(possessions(get().journal), 'un fait par payeur, au nombre d’unités prises').toEqual(get().party.map((h, i) => [h.id, [-2, -1, -2][i], 'Trophée']));

    applyEffects(get, set, [payer(2)]);
    expect(stocks()).toEqual([0, 0, 1]);
    expect(journal).toContain(t('eff.paiementEnObjetsRefuse', { n: 2, item: 'Trophée', stock: 1 }));
  });

  // LDB 62 l.28
  it('dit le paiement par le bien de son instance et recompose les Mains nues sous le catalogue de la partie', () => {
    const catalogueDuPaiement = (trophee: string, mainsNues: string) => ({
      ...CAT,
      'trappings.json': collectionDuCatalogue('trappings', CAT).map((objet) => {
        if (objet.id === TROPHEE) return { ...objet, label: trophee };
        if (objet.id === 'mains-nues') return { ...objet, label: mainsNues };
        return objet;
      }),
    });
    const a = catalogueDuPaiement('Insigne', 'Poings');
    const b = catalogueDuPaiement('Fanion', 'Paumes');
    const heros = combattantDeTest({ kind: 'heros', items: [itemFromTrappingById(TROPHEE, idsDeTest, undefined, undefined, CAT)!] });
    const cible = banc;
    const ambiant = ouvrirLeBanc({ catalogue: CAT });
    expect(catalogueDuProcessus()).toBe(ambiant.getState().catalogue);

    for (const [catalogue, arme] of [[a, 'Poings'], [b, 'Paumes'], [a, 'Poings']] as const) {
      cible.recomposer(catalogue);
      cible.setState({ party: [heros] });
      expect(cible.getState().catalogue).toBe(catalogue);
      expect(catalogueDuProcessus()).toBe(CAT);
      const debut = cible.getState().journal.length;
      applyEffects(cible.getState, cible.setState, [payer(1)]);
      expect(possessions(cible.getState().journal.slice(debut)), 'le bien se nomme par son instance').toEqual([[heros.id, -1, heros.items![0].label]]);
      expect(unitesDuTrapping(cible.getState().party, TROPHEE)).toBe(0);
      expect(cible.getState().party[0].weapons).toContainEqual(expect.objectContaining({ builtinId: 'mains-nues', label: arme }));
    }
  });

  it('un objet de campagne se nomme par la campagne dans la ligne du journal', () => {
    set({ campaignNarratif: { ...emptyNarratif(), objets: [objetDeCampagne({ id: 'cle-du-hameau', label: 'Clé du hameau' }, CAT)] } });
    const journal = capterLeJournal(banc);
    applyEffects(get, set, [payer(1, 'cle-du-hameau')]);
    expect(journal).toContain(t('eff.paiementEnObjetsRefuse', { n: 1, item: 'Clé du hameau', stock: 0 }));
  });

  it('la Condition `hasItem` compte les unités qu’un paiement prélève, paquet compris', () => {
    expect(evalCondition({ kind: 'hasItem', objet: { id: TROPHEE }, count: 6 }, condCtx(get))).toBe(true);
    expect(evalCondition({ kind: 'hasItem', objet: { id: TROPHEE }, count: 7 }, condCtx(get))).toBe(false);
  });

  it('l’objet détenu en réserve compte pour la même portée que le paiement', () => {
    const id = get().party[2].id;
    get().mettreEnReserve(id);
    expect(get().party).toHaveLength(2);
    const check = { kind: 'hasItem', objet: { id: TROPHEE }, count: 5 } as const;
    expect(evalCondition(check, condCtx(get))).toBe(false);
    expect(evalCondition({ ...check, portee: 'compagnie' }, condCtx(get))).toBe(true);
    applyEffects(get, set, [{ type: 'ops', ops: [{ op: 'payerEnObjets', objet: { id: TROPHEE }, count: 5, portee: 'compagnie' }] }]);
    expect(stocks()).toEqual([0, 0]);
    expect(unitesDuTrapping(get().compagnies[0].reserve.map((m) => m.heros), TROPHEE)).toBe(1);
  });

  it('l’op est inerte dans `applyOps` : le paiement se résout à la feuille d’Effet', () => {
    const h = get().party[0];
    expect(applyOps(h, [{ op: 'payerEnObjets', objet: { id: TROPHEE }, count: 1 }], { idNeuf: idsDeTest, rng: makeRNG(1) } as never)).toEqual([]);
    expect(unitesDuTrapping([h], TROPHEE)).toBe(2);
  });
});
