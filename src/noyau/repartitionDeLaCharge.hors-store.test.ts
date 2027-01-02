/**
 * LA CHARGE D'UNE BANDE (`repartirLaCharge`, `butinDuSac`, les dons et les poses par unités ; MyEdO/game#7875) : ce qui change de sac,
 * ce qui reste à chacun, et ce que l'homme de main reçoit. Banc du plan. LDB 61 l.5, l.35-40 ; CRB 085 l.38-43 ; CRB 101 l.17
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { maxEncumbrance, totalEncumbrance } from '../engine/items/charge';
import type { ItemInstance } from '../engine/types';
import { redigerLEntree } from '../hote/journal';
import { garanti } from '../lib/garanti';
import { engage } from './creation/engagement.testkit';
import { ARTICLE, CATALOGUE, DECLARES, ouvrirLeBancDuPlan, type BancDuPlan } from './delegationDuPlan.testkit';
import type { EtatDeJeu } from './etat';
import { estHommeDeMain } from './lieutenants';
import { ecrireActeur } from './monde/combatants';
import { butinDuSac, refusDeRepartir, surchargeDe } from './repartitionDeLaCharge';
import { REGLAGE } from './tourDeCampagne.testkit';

const BALLOT = 'marchandises';
const { composition } = catalogueDuProcessus();
const A_GAGES = catalogueAvec(DECLARES as never, { ...composition, regles: { ...composition.regles, 'solde-des-hommes-de-main': true } });

const objet = (trapping: string, uid: string, plus: Partial<ItemInstance> = {}): ItemInstance => ({ ...garanti(itemFromTrappingById(trapping, idsDeTest, undefined, undefined, CATALOGUE), trapping, 'objet'), uid, ...plus });
const ballots = (n: number) => Array.from({ length: n }, (_, i) => objet(BALLOT, `b${i}`));

/** Le groupe `a1`, `a2`, `a3`, les mains vides ; `a3` homme de main de `a1` sous `catalogue`. */
function bande(catalogue = CATALOGUE) {
  const lu = ouvrirLeBancDuPlan(0, false, false, catalogue);
  const { getState: g, setState } = lu.banc;
  setState({ tailleDuGroupe: 4, reglageDuTour: { ...REGLAGE, lieutenants: { max: 5, niveau: 2 } } as EtatDeJeu['reglageDuTour'] } as never);
  g().recruterLeHeros(engage('a2'));
  setState((s) => ecrireActeur(s, ['a2'], (h) => ({ ...h, careerLevel: 2 })));
  g().designerLeLieutenant('a2');
  g().recruterLeHeros(engage('a3'), undefined, { aGages: true });
  g().affecterAuPatron('a3', 'a1');
  setState((s) => ecrireActeur(s, ['a1', 'a2', 'a3'], (h) => ({ ...withBourseMoney(h, { gold: 0, silver: 0, brass: 0 }, idsDeTest), items: [], loadouts: [], weapons: [] })));
  return lu;
}
const donner = (lu: BancDuPlan, id: string, ...items: ItemInstance[]) => lu.banc.setState((s) => ecrireActeur(s, [id], (h) => ({ ...h, items: [...h.items ?? [], ...items] })));
const uids = (lu: BancDuPlan, id: string) => (lu.heros(id).items ?? []).map((i) => i.uid);
const limite = (lu: BancDuPlan, id: string) => maxEncumbrance(lu.heros(id), lu.banc.getState().catalogue);
const porte = (lu: BancDuPlan, id: string) => totalEncumbrance(lu.heros(id), lu.banc.getState().catalogue);
const repartir = (lu: BancDuPlan) => lu.banc.getState().repartirLaCharge();
/** Ce que le journal dit du dernier partage. */
const dit = (lu: BancDuPlan) => {
  const e = lu.banc.getState().journal.filter((x) => x.sorte === 'geste' && x.geste.verbe === 'repartir').pop();
  return e ? redigerLEntree(e) : null;
};

describe('répartir la charge', () => {
  it('ce qui déborde passe à qui a de la place, sans que nul dépasse sa limite, et une ligne le dit (LDB 61 l.5)', () => {
    const lu = bande();
    donner(lu, 'a1', ...ballots(limite(lu, 'a1') + 3));
    repartir(lu);
    expect(['a1', 'a2', 'a3'].map((id) => surchargeDe(lu.heros(id), CATALOGUE))).toEqual([0, 0, 0]);
    expect(porte(lu, 'a1'), 'rien de plus que ce qui débordait').toBe(limite(lu, 'a1'));
    expect(porte(lu, 'a2') + porte(lu, 'a3')).toBe(3);
    expect(dit(lu)).toBe('Trois objets changent de sac, plus personne n’est surchargé.');
  });

  it('ce qui est porté, en main ou dans une panoplie, les munitions et ce que son plan attend lui restent', () => {
    const lu = bande();
    const siens = [objet('arme-simple', 'en-main'), objet('dague', 'de-panoplie'), objet(ARTICLE, 'du-plan', { enc: 1 } as never), objet('fleche', 'munitions', { qty: 40 })];
    donner(lu, 'a1', ...siens, ...ballots(limite(lu, 'a1') + 2));
    lu.banc.setState((s) => ecrireActeur(s, ['a1'], (h) => ({ ...h, loadouts: [{ id: 'p', name: 'P', main: 'en-main', secondaire: 'de-panoplie' }], activeLoadoutId: 'p' } as never)));
    repartir(lu);
    expect(uids(lu, 'a1')).toEqual(expect.arrayContaining(siens.map((i) => i.uid)));
    expect(surchargeDe(lu.heros('a1'), CATALOGUE)).toBe(0);
  });

  it('quand la place manque, elle le dit : qui déborde encore, et de combien', () => {
    const lu = bande();
    for (const id of ['a2', 'a3']) donner(lu, id, ...ballots(limite(lu, id) - (id === 'a2' ? 1 : 0)).map((b) => ({ ...b, uid: `${id}-${b.uid}` })));
    donner(lu, 'a1', ...ballots(limite(lu, 'a1') + 3));
    repartir(lu);
    expect(dit(lu)).toBe('Un objet change de sac, mais Héros a1 déborde encore de 2.'.replace('Héros a1', lu.heros('a1').label));
    const avant = uids(lu, 'a1');
    expect(refusDeRepartir(lu.banc.getState()), 'plus un sac libre').toEqual({ motif: 'chargeSansPreneur' });
    repartir(lu);
    expect(uids(lu, 'a1')).toEqual(avant);
  });

  it('sans personne de trop chargé, elle se refuse', () => {
    expect(refusDeRepartir(bande().banc.getState())).toEqual({ motif: 'personneTropCharge' });
  });

  it('l’homme de main qui s’équipe de sa solde ne reçoit que ce qui se reprend à lui (`solde-des-hommes-de-main`, CRB 101 l.17)', () => {
    const essai = (trapping: string) => {
      const lu = bande(A_GAGES);
      expect(estHommeDeMain(lu.banc.getState(), lu.heros('a3'))).toBe(true);
      donner(lu, 'a2', ...ballots(limite(lu, 'a2')).map((b) => ({ ...b, uid: `a2-${b.uid}` })));
      donner(lu, 'a1', ...ballots(limite(lu, 'a1')), objet(trapping, 'x1'), objet(trapping, 'x2'));
      repartir(lu);
      return (lu.heros('a3').items ?? []).length;
    };
    expect(essai(BALLOT), 'un bien ordinaire deviendrait le sien').toBe(0);
    expect(essai('or-plat-decoratif'), 'une prise à revendre reste à la bande').toBe(2);
  });
});

describe('le butin d’un sac', () => {
  it('n’est ni ce qu’il porte ou tient, ni son plan, ses munitions, ses vivres et ses bandages', () => {
    const lu = bande();
    donner(lu, 'a1', objet('dague', 'en-main'), objet(ARTICLE, 'du-plan'), objet('fleche', 'munitions'), objet('ration', 'vivres'), objet('bandages', 'bandages'), objet('arme-simple', 'butin'), objet(BALLOT, 'ballot'));
    lu.banc.setState((s) => ecrireActeur(s, ['a1'], (h) => ({ ...h, loadouts: [{ id: 'p', name: 'P', main: 'en-main' }], activeLoadoutId: 'p' } as never)));
    expect(butinDuSac(lu.banc.getState(), lu.heros('a1')).map((i) => i.uid)).toEqual(['butin', 'ballot']);
  });
});

describe('une part d’un paquet', () => {
  const quantites = (lu: BancDuPlan, id: string) => (lu.heros(id).items ?? []).map((i) => i.qty ?? 1);
  it('se donne et se pose, le reste au sac ; sans compte, il part entier', () => {
    const lu = bande(), { getState: g } = lu.banc;
    donner(lu, 'a1', objet('fleche', 'paquet', { qty: 12 }));
    g().transmettreLObjet('paquet', 'a2', 5);
    expect([quantites(lu, 'a1'), quantites(lu, 'a2')]).toEqual([[7], [5]]);
    g().poserLObjet('paquet', 2);
    expect([quantites(lu, 'a1'), Object.values(g().objetsAuSol).flat().map((o) => o.qty)]).toEqual([[5], [2]]);
    g().transmettreLObjet('paquet', 'a2');
    expect(quantites(lu, 'a1')).toEqual([]);
  });
});
