/**
 * L'OBJET DE SORCIER, robe ou bâton enchanté, vaut par le Domaine auquel il est lié (`domaineDeLObjet`), né celui de qui le
 * reçoit : la robe ne donne son bonus de Focalisation que pour lui, et, en 4e, coûte −1 DR au Sorcier de Collège, de village
 * ou dissident qui ne le pratique pas. VDM 72 l.5-7, l.19, VDM 73 l.11 ; CRB 099 l.9-11, l.20-22
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { drDuPorteur } from '../engine/apportsDeLaFiche';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ACTIVITE_NI_MODS } from '../engine/grimoire';
import { contexteDeNaissanceDObjet } from '../engine/items/naissance';
import { inventaireDesDotations, recomputeLoadout } from '../engine/items/armesDuPorteur';
import { itemFromTrappingById, itemFromTrappingRef } from '../engine/items/gabarit';
import { castingNumberOf, niSansFocalisation, type CastTestKind } from '../engine/magic';
import { lignesDuTestDeMagie } from '../engine/testDeMagie';
import { MINUTES_PER_DAY } from '../engine/clock';
import { fromBrass } from '../engine/money';
import { withBourseMoney } from '../engine/bourse';
import type { Combatant, ItemInstance } from '../engine/types';
import type { SpellData } from '../data';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, catalogueDuJeu5e, ditParLeGeste, ouvrirLeBanc } from './banc.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { gestesDeLObjet } from './gestesDeLObjet';
import { niDuSortPour } from './fenetreDIncantation';
import type { MerchantState } from './etalDuMarchand';
import { sortDeTest } from './sortDeTest.testkit';
import { corruptionsDues } from './corruptionDue.testkit';

type Domaine = NonNullable<LivreDeTest['domains.json']>[number];
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const source = { book: 'livre-de-base', page: 1 } as const;
const [A, B, SOMBRE] = ['domaine-a-de-la-robe', 'domaine-b-de-la-robe', 'domaine-sombre-de-la-robe'];
const ARCANES = 'magie-des-arcanes-de-la-robe';
const ROBE = 'robe-temoin';
const BATON = 'baton-temoin';
const domaine = (id: string, reste: Partial<Domaine> = {}): Domaine => ({ id, type: 'domains', label: id, arcane: { id: 'feu' }, windModifiers: [], source, ...reste } as Domaine);
const SORT_A = sortDeTest('sort-a-de-la-robe', { domain: { id: A } as never });
const SORT_SOMBRE = sortDeTest('sort-sombre-de-la-robe', { domain: { id: SOMBRE } as never });
const PRIERE = sortDeTest('priere-de-la-robe', { famille: 'beni' });
const sortANi = (nom: string, cn: number, reste: Parameters<typeof sortDeTest>[1]) => sortDeTest(nom, { cn, ...reste });
const anatomie = (domains: readonly string[]) => ({ type: 'Type', domains, xp: 0, components: '', conditions: '', sacrifices: '', consequences: '' });
const SORTS_A_NI = {
  associe: sortANi('associe-au-baton', 3, { domain: { id: A } as never }),
  nul: sortANi('nul-au-baton', 0, { domain: { id: A } as never }),
  autre: sortANi('autre-que-le-baton', 3, { domain: { id: B } as never }),
  commun: sortANi('commun-au-baton', 3, { commun: true }),
  rituel: sortANi('rituel-au-baton', 5, { domain: { id: A } as never, isRitual: true, ritual: anatomie([A]) as never }),
  rituelOuvert: sortANi('rituel-ouvert-au-baton', 5, { isRitual: true, ritual: anatomie([]) as never }),
  mineure: sortANi('mineure-au-baton', 3, { famille: 'mineure' }),
};

const catalogueDeLaRobe = (fond: Catalogue): Catalogue => {
  const livre = livreDe(fond);
  const coeur = fond.composition.coeur;
  return catalogueDeTest({
    ...livre, coeur,
    'domains.json': [...(livre['domains.json'] ?? []), domaine(A), domaine(B), domaine(SOMBRE, { dark: true, windModifiers: undefined })],
    'spells.json': [...(livre['spells.json'] ?? []), SORT_A, SORT_SOMBRE, PRIERE, ...Object.values(SORTS_A_NI)] as never,
    'talents.json': [...(livre['talents.json'] ?? []), { id: ARCANES, type: 'talents', label: ARCANES, max: 1, test: null, specsSource: 'arcaneDomains', source, combat: { castingKind: 'arcane' } }],
    'trappings.json': [...(livre['trappings.json'] ?? []), {
      id: ROBE, type: 'trappings', label: 'Robe témoin', accord: 'feminin', categorie: 'trapping', subType: { id: 'vetements-et-accessoires' }, qualities: [],
      availability: 'commune', price: { gold: 0, silver: 0, brass: 12 }, enc: 1, specsSource: 'arcaneDomains', passive: [{ op: 'skillDRBonus', skill: { id: 'focalisation' }, bonus: 2 }],
      source: { book: coeur === '5e' ? 'core-rulebook-5e' : 'livre-de-base', page: 1 },
    } as Objet, {
      id: BATON, type: 'trappings', label: 'Bâton témoin', accord: 'masculin', categorie: 'melee', subType: { id: 'armes-d-hast' }, qualities: [], hands: 2,
      reach: 'Longue', damage: { plusBF: true, flat: 4 }, availability: 'commune', price: { gold: 0, silver: 0, brass: 12 }, enc: 1, specsSource: 'arcaneDomains',
      passive: [{ op: 'castingNumberMod', modificateur: { delta: -1, min: 0, scope: { domains: ['$arg'], ...(coeur === '5e' ? {} : { commun: true }) }, source } }],
      effects: [{ trigger: 'onHorloge', tousLes: { jours: 1 }, on: 'soi', flow: { kind: 'si', condition: { kind: 'domaineDeLObjet', parmi: [SOMBRE] }, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', niveau: 'mineure', nature: 'physique' }] } } } }],
      source: { book: coeur === '5e' ? 'core-rulebook-5e' : 'livre-de-base', page: 1 },
    } as Objet],
  });
};
const CAT = catalogueDeLaRobe(catalogueDuBanc());
const CAT5 = catalogueDeLaRobe(catalogueDuJeu5e());

const sorcier = (id: string, domaines: readonly string[], items: ItemInstance[] = []): Combatant => combattantDeTest({
  id, label: id, camp: 'groupe', items, talents: domaines.map((spec) => ({ talentId: ARCANES, spec, times: 1 })),
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }] as Combatant['skills'],
});
const robe = (spec?: string, equipped = true, cat = CAT, id = ROBE): ItemInstance => ({ ...garanti(itemFromTrappingRef({ id: id as never, ...(spec ? { spec } : {}) }, idsDeTest, undefined, undefined, cat), id, 'objet'), equipped, uid: 'robe' });

/** Les DR de la robe aux lignes d'un Test de magie, comptés à toute issue : ceux du Test, et ceux du porteur. */
const dr = (c: Combatant, kind: CastTestKind, sort = SORT_A, cat = CAT) => (['toujours', 'porteur'] as const).map((part) =>
  lignesDuTestDeMagie(c, kind, part, { spell: sort, env: {} }, cat).filter((l) => l.ref?.id === ROBE || l.ref?.id === BATON).map((l) => l.dr));

describe('le DR d’une robe selon son Domaine (VDM 72 l.7, l.19)', () => {
  /** MUTATION : la garde du Domaine de `skillDRBonusLines` (`ops/passifs.ts`) retirée — le bonus de la robe étrangère reparaît, rouge. */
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

  it('en 5e, le bonus est borné au Domaine de la robe, sans malus (CRB 099 l.9-11)', () => {
    const lus = [A, B].flatMap((d) => (['focalisation', 'langue'] as const).map((id) => {
      const c = sorcier('s', [A], [robe(d, true, CAT5)]);
      const { toute } = drDuPorteur(c, { teste: { skill: { id } }, domaine: A }, false, {}, CAT5);
      return [toute.filter((l) => l.ref?.id === ROBE).map((l) => l.dr), dr(c, id === 'langue' ? 'incantation' : 'focalisation', SORT_A, CAT5)];
    }));
    expect(lus).toEqual([[[2], [[], []]], [[], [[], []]], [[], [[], []]], [[], [[], []]]]);
  });

  it('un bâton d’un autre Domaine, tenu, ne coûte rien (VDM 72 l.19, VDM 73 l.11)', () => {
    const baton = robe(B, true, CAT, BATON);
    const c: Combatant = { ...sorcier('s', [A], [baton]), loadouts: [{ id: 'l', main: baton.uid }] as Combatant['loadouts'], activeLoadoutId: 'l' };
    expect([dr(c, 'focalisation'), dr(c, 'incantation')]).toEqual([[[], []], [[], []]]);
  });
});

describe('la tenue appropriée au Vent (LDB 46 l.153), règle optionnelle éteinte par défaut', () => {
  const [VENT_A, VENT_B] = ['vent-a-de-la-tenue', 'vent-b-de-la-tenue'];
  const [SORT_VA, SORT_VB] = [VENT_A, VENT_B].map((id) => sortDeTest(`sort-${id}`, { domain: { id } as never }));
  const sousLaRegle = (cat: Catalogue, active?: boolean): Catalogue => {
    const livre = livreDe(cat);
    const c = catalogueDeTest({
      ...livre, coeur: cat.composition.coeur,
      'domains.json': [...(livre['domains.json'] ?? []), domaine(VENT_A, { ventDeMagie: 'Vent A' } as Partial<Domaine>), domaine(VENT_B, { ventDeMagie: 'Vent B' } as Partial<Domaine>)],
      'spells.json': [...(livre['spells.json'] ?? []), SORT_VA, SORT_VB] as never,
    });
    return active === undefined ? c : { ...c, composition: { ...c.composition, regles: { ...c.composition.regles, 'magie-tenue-du-vent': active } } };
  };
  const ETEINTE = sousLaRegle(CAT);
  const ALLUMEE = sousLaRegle(CAT, true);
  /** Les lignes « jet » de l'Incantation puis de la Focalisation : leur règle ou leur objet, et leur DR. */
  const lignes = (c: Combatant, sort = SORT_VA, cat = ALLUMEE) => (['incantation', 'focalisation'] as const).map((kind) =>
    lignesDuTestDeMagie(c, kind, 'toujours', { spell: sort, env: {} }, cat).map((l) => [l.label, l.dr]));
  const TENUE = ['Tenue inappropriée au Vent : Vent A', -1];

  it('éteinte par défaut : rien', () => {
    expect(lignes(sorcier('s', [VENT_A]), SORT_VA, ETEINTE)).toEqual([[], []]);
  });

  it('allumée : −1 DR à l’Incantation et à la Focalisation sans la robe du Vent, rien sous elle ; rangée, elle ne vêt pas', () => {
    expect(lignes(sorcier('s', [VENT_A]))).toEqual([[TENUE], [TENUE]]);
    expect(lignes(sorcier('s', [VENT_A], [robe(VENT_A)]))).toEqual([[], []]);
    expect(lignes(sorcier('s', [VENT_A], [robe(VENT_A, false)]))).toEqual([[TENUE], [TENUE]]);
    expect(lignes(sorcier('s', [VENT_A], [robe(VENT_A, true, CAT, BATON)]))).toEqual([[TENUE], [TENUE]]);
  });

  it('la robe d’un autre Vent pratiqué : −1 ; d’un Domaine non pratiqué, le seul −1 de la robe (VDM 72 l.19)', () => {
    expect(lignes(sorcier('s', [VENT_A, VENT_B], [robe(VENT_B)]))).toEqual([[TENUE], [TENUE]]);
    expect(lignes(sorcier('s', [VENT_A, VENT_B], [robe(VENT_B)]), SORT_VB)).toEqual([[], []]);
    const etrangere = lignes(sorcier('s', [VENT_A], [robe(VENT_B)]));
    expect(etrangere.map((l) => l.map(([label, d]) => [String(label).includes('Robe témoin'), d]))).toEqual([[[true, -1]], [[true, -1]]]);
  });

  it('elle s’ajoute à l’armure', () => {
    const plastron = { uid: 'p', id: 'p', kind: 'armor', label: 'Plastron', equipped: true, pa: 2, locs: ['corps'] } as unknown as ItemInstance;
    expect(lignes(sorcier('s', [VENT_A], [plastron]))).toEqual([[['Armure', -2], TENUE], [['Armure', -2], TENUE]]);
  });

  it('ni la dissipation, ni une Prière, ni un Domaine sans Vent', () => {
    const c = sorcier('s', [VENT_A]);
    expect(lignesDuTestDeMagie(c, 'dissipation', 'toujours', { spell: SORT_VA, env: {} }, ALLUMEE)).toEqual([]);
    expect(lignes(c, PRIERE)).toEqual([[], []]);
    expect(lignes(sorcier('s', [SOMBRE]), SORT_SOMBRE)).toEqual([[], []]);
  });

  it('un Sort d’Arcane commun : le Vent du Domaine où il se lance', () => {
    const commun = SORTS_A_NI.commun;
    expect(lignes(sorcier('s', [VENT_A], [robe(VENT_A)]), commun)).toEqual([[], []]);
    expect(lignes(sorcier('s', [VENT_A]), commun)).toEqual([[TENUE], [TENUE]]);
  });

  it('la règle ne s’offre pas en 5e (CRB 099 l.9-11)', () => {
    expect(lignes(sorcier('s', [VENT_A]), SORT_VA, sousLaRegle(CAT5))).toEqual([[], []]);
  });
});

/** `c`, le bâton lié à `spec` en main, ou rangé hors du set actif. */
const auBaton = (domaines: readonly string[], spec?: string, tenu = true, cat = CAT, reste: ItemInstance[] = []): Combatant => {
  const baton = robe(spec, false, cat, BATON);
  const c: Combatant = { ...sorcier('s', domaines, [baton, ...reste]), loadouts: [{ id: 'l', main: tenu ? baton.uid : undefined }] as Combatant['loadouts'], activeLoadoutId: 'l' };
  recomputeLoadout(c, cat);
  return c;
};

describe('le NI sous un bâton (VDM 73 l.11 ; CRB 099 l.9, l.20)', () => {
  const nis = (c: Combatant, cat = CAT) => Object.fromEntries(Object.entries(SORTS_A_NI).map(([k, s]) => [k, castingNumberOf(s, {}, [], c, cat)]));
  const IMPRIMES = { associe: 3, nul: 0, autre: 3, commun: 3, rituel: 5, rituelOuvert: 5, mineure: 3 };

  it('en 4e : le Domaine associé, Rituel compris, et tout Sort d’Arcane sans Domaine propre, quel que soit le bâton', () => {
    expect(nis(auBaton([A], A))).toEqual({ ...IMPRIMES, associe: 2, commun: 2, rituel: 4, rituelOuvert: 4 });
    expect(nis(auBaton([A], B))).toEqual({ ...IMPRIMES, autre: 2, commun: 2, rituelOuvert: 4 });
  });

  it('en 5e : le seul Domaine associé, un Sort commun ou un Rituel ouvert au Domaine où il se lance', () => {
    expect(nis(auBaton([A], A, true, CAT5), CAT5)).toEqual({ ...IMPRIMES, associe: 2, commun: 2, rituel: 4, rituelOuvert: 4 });
    expect(nis(auBaton([A], B, true, CAT5), CAT5)).toEqual({ ...IMPRIMES, autre: 2 });
  });

  it('rangé, il ne vaut rien ; sans Domaine nommé, il vaut au Domaine de son porteur', () => {
    expect(nis(auBaton([A], A, false))).toEqual(IMPRIMES);
    expect(nis(auBaton([A]))).toEqual({ ...IMPRIMES, associe: 2, commun: 2, rituel: 4, rituelOuvert: 4 });
  });

  it('la cible de la Focalisation et le NI à dissiper le lisent, une seule fois', () => {
    expect(niSansFocalisation(SORTS_A_NI.associe, auBaton([A], A), {}, CAT)).toBe(2);
  });

  it('le grimoire, lu des deux mains, exclut le bâton (LDB 47 l.21 ; VDM 76 l.26)', () => {
    const livre = { uid: 'g', label: 'Livre', kind: 'misc', capabilities: { isGrimoire: true }, qualities: [], enc: 0, equipped: false, sortsEcrits: [SORTS_A_NI.associe.id] } as unknown as ItemInstance;
    const c = auBaton([A], A, true, CAT, [livre]);
    expect(niSansFocalisation(SORTS_A_NI.associe, c, {}, CAT)).toBe(6);
    expect(castingNumberOf({ ...SORTS_A_NI.associe, cn: 6 }, {}, [], c, CAT)).toBe(6);
  });

  it('la page du Sort le montre, grimoire compris ; aucun pour une Prière', () => {
    const { getState } = ouvrirLeBanc({ catalogue: CAT });
    const page = (c: Combatant, sort: typeof PRIERE) => niDuSortPour(getState(), c, sort as SpellData, CAT);
    const livre = { uid: 'g', label: 'Livre', kind: 'misc', capabilities: { isGrimoire: true }, qualities: [], enc: 0, equipped: false, sortsEcrits: [SORTS_A_NI.associe.id] } as unknown as ItemInstance;
    expect([page(auBaton([A], A), SORTS_A_NI.associe), page(auBaton([A], A, true, CAT, [livre]), SORTS_A_NI.associe), page(auBaton([A], A), PRIERE)]).toEqual([2, 6, null]);
  });

  it('le Rituel d’intermède : la moitié du NI réduit (VDM 13 l.13)', () => {
    expect(niSansFocalisation(SORTS_A_NI.rituel, auBaton([A], A), {}, CAT, ACTIVITE_NI_MODS)).toBe(2);
  });
});

describe('le bâton qui attire Dhar (VDM 73 l.13)', () => {
  /** Les Expositions ouvertes chez `c` par `jours` jours. */
  const expositions = (c: Combatant, jours: number, cat = CAT) => {
    const b = ouvrirLeBanc({ catalogue: cat, etat: { party: [c] } });
    const niveaux: string[] = [];
    for (let j = 0; j < jours; j++) {
      b.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
      niveaux.push(...corruptionsDues(b.getState()).flatMap((p) => (p ? [`${p.heroId}:${p.niveau}`] : [])));
      b.setState({ pendingCascade: null, suspendedCascades: [] } as never);
    }
    return niveaux;
  };

  it('une Exposition Mineure par jour tant qu’il est en main', () => {
    expect(expositions(auBaton([SOMBRE], SOMBRE), 2)).toEqual(['s:mineure', 's:mineure']);
    expect(expositions(auBaton([A], SOMBRE), 1), 'le bâton, non son porteur').toEqual(['s:mineure']);
  });

  it('ni rangé, ni lié à un autre Domaine, ni celui d’un porteur sans Domaine sombre', () => {
    for (const c of [auBaton([SOMBRE], SOMBRE, false), auBaton([SOMBRE], A), auBaton([A])]) expect(expositions(c, 1)).toEqual([]);
  });
});

describe('le Domaine d’un objet de sorcier à sa naissance', () => {
  it('dotation : celui du porteur, le premier s’il en pratique plusieurs, aucun s’il n’en pratique pas ; celui que la dotation nomme l’emporte', () => {
    const nee = (domaines: readonly string[], spec?: string) =>
      inventaireDesDotations([{ ref: { id: ROBE, ...(spec ? { spec } : {}) } as never, n: 1 }], idsDeTest, contexteDeNaissanceDObjet(sorcier('s', domaines), CAT), undefined, CAT)[0].spec;
    expect([nee([A]), nee([B, A]), nee([]), nee([A], B)]).toEqual([A, B, undefined, B]);
  });

  it('robe et bâton, en 4e comme en 5e (VDM 73 l.11 ; CRB 099 l.9)', () => {
    const nes = [CAT, CAT5].flatMap((cat) => [ROBE, BATON].map((id) => itemFromTrappingById(id, idsDeTest, undefined, contexteDeNaissanceDObjet(sorcier('s', [A]), cat), cat)?.spec));
    expect(nes).toEqual([A, A, A, A]);
  });

  /** MUTATION : `sujetALaNaissance` retiré de `objetDuDestinataire` (`items/naissance.ts`) — rouge. */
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

describe('lier son objet de sorcier à un autre de ses Domaines (`designerLObjet`)', () => {
  const banc = (c: Combatant, catalogue = CAT) => ouvrirLeBanc({ catalogue, etat: { party: [c] } });
  const lier = (b: ReturnType<typeof banc>) => gestesDeLObjet(b.getState(), 's', 'robe')!.lier?.choix.map((c) => c.geste) ?? null;

  it('qui pratique deux Domaines choisit, et le journal le dit', () => {
    const b = banc(sorcier('s', [A, B], [robe(A)]));
    expect(lier(b)).toEqual([{ verbe: 'designerLObjet', args: ['robe', B] }]);
    const dit = ditParLeGeste(b, () => b.actions.designerLObjet('robe', B));
    expect(dit.refus).toBeNull();
    expect(b.getState().party[0].items![0].spec).toBe(B);
    expect(JSON.stringify(dit.journal)).toContain(`"domaine":{"id":"${B}"}`);
  });

  it('le bâton aussi, et en 5e (VDM 73 l.11 ; CRB 099 l.9)', () => {
    for (const [cat, id] of [[CAT, BATON], [CAT5, ROBE], [CAT5, BATON]] as const) {
      const b = banc(sorcier('s', [A, B], [robe(A, true, cat, id)]), cat);
      expect(lier(b), id).toEqual([{ verbe: 'designerLObjet', args: ['robe', B] }]);
      expect(ditParLeGeste(b, () => b.actions.designerLObjet('robe', B)).refus).toBeNull();
      expect(b.getState().party[0].items![0].spec).toBe(B);
    }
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

it('les trois robes et le bâton enchanté se lient à un Domaine, dans les deux éditions (VDM 72 l.19, VDM 73 l.11 ; CRB 099 l.9)', () => {
  for (const cat of [catalogueDuBanc(), catalogueDuJeu5e()])
    for (const id of ['robe-de-sorcier-fonctionnelle', 'robe-de-sorcier-ordinaire', 'robe-de-sorcier-elaboree', 'baton-enchante']) expect(entreeDe('trappings', id, cat)?.specsSource, id).toBe('arcaneDomains');
});
