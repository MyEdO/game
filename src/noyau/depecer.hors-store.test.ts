/**
 * DÉPECER UN GIBIER, sans store (#7466) : l'usage d'une bête prise, à la fiche de son porteur et hors combat, rend une
 * ration de viande par jour de nourriture et sa dépouille ; la viande nourrit, la bête entière se vend à son prix.
 * DSLF 124 l.5, l.7-24
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { isConsumable, VIANDE_DE_GIBIER } from '../engine/consumables';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { isRation } from '../engine/items/inventaire';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { trappingDuCatalogue } from '../engine/items/naissance';
import { entreeEnRencontre } from '../engine/persistence';
import { dailyFoodUpkeep, rationsDuSac } from '../engine/provisions';
import { catalogueDuBanc, ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { gestesDeLObjet } from './gestesDeLObjet';
import { sellGain, sellRefusal } from './merchantFlow';
import { poserLInventaire } from '../engine/items/pose';

type ObjetDuBanc = Extract<NonNullable<LivreDeTest['trappings.json']>[number], { categorie: 'trapping' }>;
const objet = (id: string, champs: Partial<ObjetDuBanc> = {}): ObjetDuBanc => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null,
  source: { book: 'livre-du-banc', page: 1 }, ...champs,
});
const BETE = 'bete-du-banc';
const NUISIBLE = 'nuisible-du-banc';
const PEAU = 'peau-du-banc';
const base = livreDe(catalogueDuBanc());
const catalogue = catalogueDeTest({
  ...base,
  'trappings.json': [
    ...(base['trappings.json'] ?? []).filter((t) => t.id !== VIANDE_DE_GIBIER),
    objet(VIANDE_DE_GIBIER, { capabilities: { isRations: true } }),
    objet(PEAU, { price: { gold: 0, silver: 1, brass: 3 }, valeurDeRevente: true }),
    objet(BETE, { price: { gold: 0, silver: 5, brass: 0 }, valeurDeRevente: true, gibier: { jours: 3, difficulty: 'complexe', depouille: { id: PEAU as never } } }),
    objet(NUISIBLE, { price: { gold: 0, silver: 0, brass: 4 }, valeurDeRevente: true, gibier: { jours: 1, difficulty: 'intermediaire' } }),
  ],
});
const instance = (id: string, uid: string) => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, catalogue)!, uid });

function avecLaBete(id: string): Banc {
  const h = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe' });
  poserLInventaire(h, [instance(id, 'bete')]);
  return ouvrirLeBanc({ catalogue, etat: { party: [h] } });
}
const heros = (banc: Banc) => banc.getState().party[0];
const sac = (banc: Banc) => (heros(banc).items ?? []).map((i) => i.trappingId).sort();
const depecer = (banc: Banc) => gestesDeLObjet(banc.getState(), 'h', 'bete')!.utiliser;

describe('Dépecer un gibier (DSLF 124 l.7-24)', () => {
  it('la bête rend une ration par jour de nourriture et sa dépouille, et n’est plus au sac', () => {
    const banc = avecLaBete(BETE);
    expect(depecer(banc)).toEqual({ refus: null, geste: { verbe: 'utiliserLObjet', args: ['bete'] }, depece: true });
    banc.actions.utiliserLObjet('bete');
    expect(sac(banc)).toEqual([PEAU, VIANDE_DE_GIBIER, VIANDE_DE_GIBIER, VIANDE_DE_GIBIER].sort());
  });

  it('une bête sans dépouille ne rend que sa viande', () => {
    const banc = avecLaBete(NUISIBLE);
    banc.actions.utiliserLObjet('bete');
    expect(sac(banc)).toEqual([VIANDE_DE_GIBIER]);
  });

  it('en combat : refusé et dit, la bête gardée, et elle n’est pas un consommable de la barre', () => {
    const banc = avecLaBete(BETE);
    const H = { ...entreeEnRencontre(heros(banc), []), pos: { x: 1, y: 1 } };
    banc.setState({ battle: { combatants: [H], order: ['h'], turn: 0, round: 1, acted: false, log: [], over: null } as never });
    expect(depecer(banc)?.refus).not.toBeNull();
    expect(ditParLeGeste(banc, () => banc.actions.utiliserLObjet('bete'))).toEqual({ journal: [], refus: { motif: 'depecageEnCombat' } });
    expect(banc.getState().battle!.combatants[0].items?.map((i) => i.uid)).toEqual(['bete']);
    expect(isConsumable({ trappingId: BETE }, trappingDuCatalogue(catalogue))).toBe(false);
  });

  it('la viande nourrit son porteur, un jour par ration', () => {
    const banc = avecLaBete(BETE);
    banc.actions.utiliserLObjet('bete');
    const h = structuredClone(heros(banc));
    const repas = dailyFoodUpkeep(h, rationsDuSac(h), 30, () => expect.unreachable('repu, aucun Test de privation'), catalogue);
    expect([repas.ate, repas.rationConsumed, h.items!.filter((i) => isRation(i)).length]).toEqual([true, true, 2]);
  });
});

describe('Vendre un gibier (DSLF 124 l.5, l.24)', () => {
  it('la bête et sa dépouille se vendent à leur prix avant Marchandage, la viande ne se vend pas', () => {
    const resoudre = trappingDuCatalogue(catalogue);
    const etal = { entityId: 'p', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'armurier', settlement: 'ville' as const, resaleRate: 0.5, stock: [], cart: [], bargainLocked: false };
    const gain = (id: string) => sellGain(instance(id, id), etal, resoudre, undefined, catalogue);
    expect(gain(BETE)).toEqual({ gold: 0, silver: 5, brass: 0 });
    expect(gain(PEAU)).toEqual({ gold: 0, silver: 1, brass: 3 });
    expect(sellRefusal(instance(BETE, 'b'), resoudre, undefined, catalogue)).toBeNull();
    expect(sellRefusal(instance(VIANDE_DE_GIBIER, 'v'), resoudre, undefined, catalogue)).toMatchObject({ motif: 'outOfTrade' });
  });
});
