/**
 * LA ROBE DE SORCIER vaut par le Domaine auquel elle est liée (`domaineDeLaRobe`) : née au Domaine de qui la reçoit, elle ne
 * donne son bonus de Focalisation que pour lui, et coûte −1 DR au Sorcier de Collège, de village ou dissident qui ne le
 * pratique pas. VDM 12 l.9-11, l.23
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { contexteDeNaissanceDObjet, inventaireDesDotations, itemFromTrappingById, itemFromTrappingRef } from '../engine/items';
import { lignesDuTestDeMagie, type CastTestKind } from '../engine/magic';
import { fromBrass } from '../engine/money';
import { withBourseMoney } from '../engine/bourse';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, catalogueDuJeu5e, ditParLeGeste, ouvrirLeBanc } from './banc.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { gestesDeLObjet } from './gestesDeLObjet';
import type { MerchantState } from './merchantFlow';
import { sortDeTest } from './sortDeTest.testkit';

type Domaine = NonNullable<LivreDeTest['domains.json']>[number];
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const source = { book: 'livre-de-base', page: 1 } as const;
const [A, B, SOMBRE] = ['domaine-a-de-la-robe', 'domaine-b-de-la-robe', 'domaine-sombre-de-la-robe'];
const ARCANES = 'magie-des-arcanes-de-la-robe';
const ROBE = 'robe-temoin';
const domaine = (id: string, reste: Partial<Domaine> = {}): Domaine => ({ id, type: 'domains', label: id, arcane: { id: 'feu' }, source, ...reste } as Domaine);
const SORT_A = sortDeTest('sort-a-de-la-robe', { domainId: { id: A } as never });
const SORT_SOMBRE = sortDeTest('sort-sombre-de-la-robe', { domainId: { id: SOMBRE } as never });
const PRIERE = sortDeTest('priere-de-la-robe', { family: 'beni' });

const catalogueDeLaRobe = (fond: Catalogue): Catalogue => {
  const livre = livreDe(fond);
  const coeur = fond.composition.coeur;
  return catalogueDeTest({
    ...livre, coeur,
    'domains.json': [...(livre['domains.json'] ?? []), domaine(A), domaine(B), domaine(SOMBRE, { dark: true })],
    'spells.json': [...(livre['spells.json'] ?? []), SORT_A, SORT_SOMBRE, PRIERE] as never,
    'talents.json': [...(livre['talents.json'] ?? []), { id: ARCANES, type: 'talents', label: ARCANES, max: 1, test: null, specsSource: 'arcaneDomains', source, combat: { castingKind: 'arcane' } }],
    'trappings.json': [...(livre['trappings.json'] ?? []), {
      id: ROBE, type: 'trappings', label: 'Robe témoin', accord: 'feminin', categorie: 'trapping', subType: { id: 'vetements-et-accessoires' }, qualities: [],
      availability: 'commune', price: { gold: 0, silver: 0, brass: 12 }, enc: 1, specsSource: 'arcaneDomains', passive: [{ op: 'skillDRBonus', skill: { id: 'focalisation' }, bonus: 2 }],
      source: { book: coeur === '5e' ? 'core-rulebook-5e' : 'livre-de-base', page: 1 },
    } as Objet],
  });
};
const CAT = catalogueDeLaRobe(catalogueDuBanc());

const sorcier = (id: string, domaines: readonly string[], items: ItemInstance[] = []): Combatant => combattantDeTest({
  id, label: id, kind: 'heros', items, talents: domaines.map((spec) => ({ talentId: ARCANES, spec, times: 1 })),
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }] as Combatant['skills'],
});
const robe = (spec?: string, equipped = true, cat = CAT): ItemInstance => ({ ...garanti(itemFromTrappingRef({ id: ROBE as never, ...(spec ? { spec } : {}) }, idsDeTest, undefined, undefined, cat), ROBE, 'robe'), equipped, uid: 'robe' });

/** Les DR de la robe aux lignes d'un Test de magie : ce qu'elle compte en toute issue, et sur une réussite. */
const dr = (c: Combatant, kind: CastTestKind, sort = SORT_A, cat = CAT) => (['toujours', 'reussite'] as const).map((part) =>
  lignesDuTestDeMagie(c, kind, part, { spell: sort, env: {} }, cat).filter((l) => l.ref?.id === ROBE).map((l) => l.dr));

describe('le DR d’une robe selon son Domaine (VDM 12 l.11, l.23)', () => {
  /** MUTATION : la garde du Domaine de `skillDRBonusLines` (`ops.ts`) retirée — le bonus de la robe étrangère reparaît, rouge. */
  it('la robe de son Domaine donne son bonus à la seule Focalisation', () => {
    const c = sorcier('s', [A], [robe(A)]);
    expect([dr(c, 'focalisation'), dr(c, 'incantation'), dr(c, 'dissipation')]).toEqual([[[], [2]], [[], []], [[], []]]);
  });

  it('la robe d’un Domaine non pratiqué coûte 1 DR à l’Incantation et à la Focalisation, jamais à la dissipation, et ne donne rien', () => {
    const c = sorcier('s', [A], [robe(B)]);
    expect([dr(c, 'focalisation'), dr(c, 'incantation'), dr(c, 'dissipation')]).toEqual([[[-1], []], [[-1], []], [[], []]]);
    expect(lignesDuTestDeMagie(c, 'incantation', 'toujours', { spell: SORT_A, env: {} }, CAT)[0].label).toContain('Robe témoin');
  });

  it('ni une robe rangée, ni une Prière', () => {
    expect(dr(sorcier('s', [A], [robe(B, false)]), 'incantation')).toEqual([[], []]);
    expect(dr(sorcier('s', [A], [robe(B)]), 'incantation', PRIERE)).toEqual([[], []]);
  });

  it('qui pratique deux Domaines ne perd rien sous la robe de l’un, dont le bonus ne sert pas l’autre', () => {
    expect(dr(sorcier('s', [A, B], [robe(B)]), 'focalisation')).toEqual([[], []]);
    expect(dr(sorcier('s', [A, B], [robe(A)]), 'focalisation')).toEqual([[], [2]]);
  });

  it('un nécromancien ou un démonologue n’est pas visé, sans bonus d’un autre Domaine que le sien', () => {
    const c = sorcier('s', [SOMBRE], [robe(A)]);
    expect([dr(c, 'focalisation', SORT_SOMBRE), dr(c, 'incantation', SORT_SOMBRE)]).toEqual([[[], []], [[], []]]);
  });

  it('une robe sans Domaine garde son bonus et ne coûte rien', () => {
    expect(dr(sorcier('s', [A], [robe()]), 'focalisation')).toEqual([[], [2]]);
  });

  it('en 5e, ni malus ni bonus borné', () => {
    const cat5 = catalogueDeLaRobe(catalogueDuJeu5e());
    expect(dr(sorcier('s', [A], [robe(B, true, cat5)]), 'focalisation', SORT_A, cat5)).toEqual([[], [2]]);
  });
});

describe('le Domaine d’une robe à sa naissance', () => {
  it('dotation : celui du porteur, le premier s’il en pratique plusieurs, aucun s’il n’en pratique pas ; celui que la dotation nomme l’emporte', () => {
    const nee = (domaines: readonly string[], spec?: string) =>
      inventaireDesDotations([{ ref: { id: ROBE, ...(spec ? { spec } : {}) } as never, n: 1 }], idsDeTest, contexteDeNaissanceDObjet(sorcier('s', domaines), CAT), undefined, CAT)[0].spec;
    expect([nee([A]), nee([B, A]), nee([]), nee([A], B)]).toEqual([A, B, undefined, B]);
  });

  it('en 5e, une robe naît sans Domaine', () => {
    const cat5 = catalogueDeLaRobe(catalogueDuJeu5e());
    expect(itemFromTrappingById(ROBE, idsDeTest, undefined, contexteDeNaissanceDObjet(sorcier('s', [A]), cat5), cat5)?.spec).toBeUndefined();
  });

  /** MUTATION : `sujetALaNaissance` retiré de `objetDuDestinataire` (`items.ts`) — rouge. */
  it('achat : celui de qui reçoit la robe à la répartition', () => {
    const marchand: MerchantState = {
      entityId: 'vendeur', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'armurier', settlement: 'ville', stock: [{ id: ROBE, qty: 1 }], buyMarkup: 1, resaleRate: 0.5,
      cart: [{ id: ROBE, qty: 1 }], pendingDistribution: null, bargainBuy: null, bargainSell: null, bargainLocked: false,
    };
    const banc = ouvrirLeBanc({ catalogue: CAT });
    banc.setState({ party: [sorcier('a', [A]), sorcier('b', [B])].map((h) => withBourseMoney(h, fromBrass(1000), idsDeTest)), merchant: marchand });
    banc.getState().fenetreChoisir('marchand', 'payer', true);
    banc.getState().fenetreChoisir('marchand', 'repartition', banc.getState().merchant!.pendingDistribution![0].uid, 'b');
    banc.getState().fenetreValider('marchand');
    expect(banc.getState().party[1].items!.find((i) => i.trappingId === ROBE)?.spec).toBe(B);
  });
});

describe('lier sa robe à un autre de ses Domaines (`designerLObjet`)', () => {
  const banc = (c: Combatant) => ouvrirLeBanc({ catalogue: CAT, etat: { party: [c] } });
  const lier = (b: ReturnType<typeof banc>) => gestesDeLObjet(b.getState(), 's', 'robe')!.lier?.choix.map((c) => c.geste) ?? null;

  it('qui pratique deux Domaines choisit, et le journal le dit', () => {
    const b = banc(sorcier('s', [A, B], [robe(A)]));
    expect(lier(b)).toEqual([{ verbe: 'designerLObjet', args: ['robe', B] }]);
    const dit = ditParLeGeste(b, () => b.actions.designerLObjet('robe', B));
    expect(dit.refus).toBeNull();
    expect(b.getState().party[0].items![0].spec).toBe(B);
    expect(JSON.stringify(dit.journal)).toContain(`"domaine":{"id":"${B}"}`);
  });

  it('ni un Domaine non pratiqué, ni la robe d’un autre Domaine que les siens', () => {
    for (const [portee, vise, etranger] of [[A, SOMBRE, SOMBRE], [SOMBRE, A, SOMBRE]]) {
      const b = banc(sorcier('s', [A, B], [robe(portee)]));
      expect(ditParLeGeste(b, () => b.actions.designerLObjet('robe', vise)).refus).toMatchObject({ motif: 'domaineNonPratique', domaine: { id: etranger } });
      expect(b.getState().party[0].items![0].spec).toBe(portee);
    }
    expect(lier(banc(sorcier('s', [A, B], [robe(SOMBRE)])))).toBeNull();
    expect(lier(banc(sorcier('s', [A], [robe(A)])))).toBeNull();
  });
});

it('les trois robes de VDM 12 se lient à un Domaine', () => {
  for (const id of ['robe-de-sorcier-fonctionnelle', 'robe-de-sorcier-ordinaire', 'robe-de-sorcier-elaboree']) expect(entreeDe('trappings', id, catalogueDuBanc())?.specsSource, id).toBe('arcaneDomains');
});
