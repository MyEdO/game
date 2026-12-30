/**
 * LES FAITS DE POSSESSION (#4574, lot P) : un bien qui entre dans les biens d'un propriétaire ou en sort se dit par UN fait
 * `possession` signé, au nombre d'unités, sur ce propriétaire, par un seul producteur ; l'écriture en rencontre ne fait
 * fuir aucun champ de rencontre vers la copie du groupe. LDB 58 l.9 ; LDB 22 l.107
 */
import { entreeDeFait } from '../engine/faits';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { customTrapping } from '../engine/items/don';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { unitesDuTrapping } from '../engine/items/inventaire';
import { BOURSE_TRAPPING_ID, withBourseMoney } from '../engine/bourse';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant, ItemInstance } from '../engine/types';
import { applyOps } from '../engine/ops';
import { elanFixe } from '../engine/elan.testkit';
import { SORT_SANS_DOMAINE, sortDeTest } from '../engine/grimoireCatalogue.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { livrerLeButin } from './effets/butin';
import { unitIdsOfKind } from '../engine/articles';
import { garanti } from '../lib/garanti';
import { payerLePrix, type PrixResolu } from './bourseFlow';
import { emptyScene } from './monde/scene';
import type { BattleState } from './etat';
import type { MerchantState } from './merchantFlow';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const OBJET = 'objet-de-la-fixture';
const PAQUET = 'paquet-de-la-fixture';
const BAGUE = 'bague-de-la-fixture';
const SORT = 'sort-de-la-fixture';
const fiche = (id: string, label: string) => ({
  id, type: 'trappings', label, accord: 'masculin', categorie: 'trapping', subType: null, enc: 1, availability: 'commune', qualities: [], price: { gold: 0, silver: 1, brass: 0 }, source: SOURCE,
});
/** Le catalogue de la suite : un objet au prix, un paquet de munitions, une bague, et un Sort d'Arcane. */
const CAT = catalogueAvec({
  'trappings.json': [
    fiche(OBJET, 'Objet de la fixture'),
    { ...fiche(PAQUET, 'Paquet de la fixture'), categorie: 'ammunition', subType: { id: 'arc' }, packSize: 12, enc: 0 },
    { ...fiche(BAGUE, 'Bague de la fixture'), enc: 0 },
  ],
  'spells.json': [{ ...sortDeTest(SORT_SANS_DOMAINE), id: SORT, label: 'Sort de la fixture', cn: 6 }],
} as never);

/** La première bête que le commerce vend. */
const BETE_VENDUE = garanti(unitIdsOfKind('bete', CAT)[0], 'bete', 'bête à vendre');

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const objet = (id: string, uid?: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!, ...(uid ? { uid } : {}), equipped: false });
const heros = (id: string, label: string, items: ItemInstance[] = [], brass?: number): Combatant => {
  const h = combattantDeTest({ kind: 'heros', id, label, items });
  return brass === undefined ? h : withBourseMoney(h, { gold: 0, silver: 0, brass }, idsDeTest, CAT);
};
/** Un objet hors catalogue au prix de `gold` couronnes : le plus précieux de son porteur. */
const joyau = (gold: number) => ({ ...customTrapping('Joyau de la fixture', idsDeTest), valeurDeMarche: { gold, silver: 0, brass: 0 } });
const nomDe = (id: string) => objet(id).label;

/** Le groupe `party` dans une scène construite. */
function enScene(party: Combatant[]): void {
  set({ party });
  const scene = emptyScene('scene-test', 6, 6);
  scene.id = 'scene-a';
  scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 2, y: 2 } });
  get().chargerLeProjet({ scenes: [scene], entryId: 'scene-a', projet: null });
}
/** Les entrées que `geste` ajoute au journal. */
function ajoutees(geste: () => void): EntreeDuJournal[] {
  const avant = get().journal.length;
  geste();
  return get().journal.slice(avant);
}
/** Les faits de possession d'entrées : cible, valeur et bien. */
const possessions = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'possession'
  ? [{ cible: e.fait.cible, valeur: e.fait.valeur, objet: e.fait.objet }] : []));
/** Les faits d'entrées, réduits à leur genre, leur cible et leur valeur. */
const faits = (entrees: readonly EntreeDuJournal[]) => entrees.map((e) => (e.sorte === 'fait' ? [e.fait.genre, e.fait.cible, e.fait.valeur] : e.sorte));

const planque = { type: 'ops', on: 'groupe', label: 'Mise à sac', ops: [{ op: 'planquePillee', objetSousLeButin: 100000 }] } as Effect;
const payer = (count: number) => ({ type: 'ops', on: 'groupe', label: 'Péage', ops: [{ op: 'payerEnObjets', objet: { id: OBJET }, count }] } as Effect);
const marchand = (extra: Partial<MerchantState> = {}): MerchantState => ({
  entityId: 'vendeur', compagnie: get().compagnieDuGroupe, archetype: 'archetype-de-la-fixture', settlement: 'ville', stock: [],
  buyMarkup: 1, resaleRate: 0.5, cart: [], bargainBuy: null, bargainSell: null, bargainLocked: false, ...extra,
});

beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT, desFixes: true }); });

describe('les sorties d’une op du monde (P1)', () => {
  it('hors rencontre, la planque pillée sous le seuil se dit par EXACTEMENT un fait de possession négatif, sous sa source', () => {
    enScene([heros('p', 'Pia', [joyau(1000)])]);
    get().ouvrirLInterlude(1);
    const entrees = ajoutees(() => applyEffects(get, set, [planque]));
    expect(entrees.map((e) => e.sorte)).toEqual(['fait']);
    expect(possessions(entrees)).toEqual([{ cible: 'p', valeur: -1, objet: { custom: 'Joyau de la fixture' } }]);
    expect(entrees[0]).toMatchObject({ source: { libelle: 'Mise à sac' } });
  });

  it('la planque pillée au-dessus du seuil part en un seul fait de dépôt négatif, son butin en sous ; sans planque, rien (LDB 22 l.107)', () => {
    enScene([heros('p', 'Pia', [joyau(1000)]), heros('q', 'Quentin', [])]);
    get().ouvrirLInterlude(1);
    set({ bank: [{ uid: 'a', heroId: 'p', kind: 'planque', brass: 99000, rate: 10 }, { uid: 'b', heroId: 'p', kind: 'planque', brass: 1000, rate: 10 }] });
    const pia = get().party[0];
    expect(ajoutees(() => applyEffects(get, set, [planque]))).toEqual([
      entreeDeFait(pia, { genre: 'depot', cible: 'p', camp: 'groupe', depot: 'planque', montant: 100000, valeur: -1 }, { libelle: fixtureText('Mise à sac') }),
    ]);
    expect(get().bank).toEqual([]);
  });

  it('en rencontre, la planque pillée et le paiement en objets disent un fait par payeur, et le groupe ne reçoit aucun champ de rencontre', () => {
    enScene([heros('p', 'Pia', [joyau(1000), objet(OBJET)])]);
    get().ouvrirLInterlude(1);
    const actif: Combatant = { ...structuredClone(get().party[0]), pos: { x: 2, y: 2 }, advantage: elanFixe(3) };
    const battle: BattleState = {
      combatants: [actif], order: [actif.id], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    };
    set({ mode: 'battle', battle });
    const enBataille = () => get().battle!.combatants.find((c) => c.id === 'p')!;
    const avantageDuGroupe = get().party[0].advantage;
    expect([get().interlude !== null, enBataille().advantage], 'prémisse : intermède ouvert, Avantage en bataille').toEqual([true, 3]);

    expect(possessions(ajoutees(() => applyEffects(get, set, [planque])))).toEqual([{ cible: 'p', valeur: -1, objet: { custom: 'Joyau de la fixture' } }]);
    expect(possessions(ajoutees(() => applyEffects(get, set, [payer(1)])))).toEqual([{ cible: 'p', valeur: -1, objet: { trapping: OBJET, nom: nomDe(OBJET) } }]);

    expect(get().party[0].advantage, 'l’Avantage de rencontre reste à la copie de bataille').toBe(avantageDuGroupe);
    expect(get().party[0].items!.map((i) => i.uid)).toEqual(enBataille().items!.map((i) => i.uid));
  });
});

describe('le butin des vaincus (P1)', () => {
  it('deux lots livrés d’un coup à un héros qui a sa Bourse disent +1 de l’objet et l’argent de la Bourse fondue, une fois', () => {
    set({ party: [heros('b', 'Bruno', [], 12)] });
    const bourse = { ...heros('gob', 'Gob', [], 7).items!.find((i) => i.trappingId === BOURSE_TRAPPING_ID)!, uid: 'bourse-gob' };
    const entrees = ajoutees(() => livrerLeButin(get, set, [
      { uid: 'l1', label: 'Bourse', magic: false, transfert: { porteur: 'gob', lot: [bourse] } },
      { uid: 'l2', label: 'Objet', magic: false, transfert: { porteur: 'gob', lot: [objet(OBJET, 'objet-gob')] } },
    ] as never, { l1: 'b', l2: 'b' }));
    expect(faits(entrees)).toEqual([['possession', 'b', 1], ['argent', 'b', 7]]);
    expect(possessions(entrees)[0].objet).toEqual({ trapping: OBJET, nom: nomDe(OBJET) });
  });

  it('la Bourse garnie d’un vaincu fondue chez son receveur dit son contenu et son argent, aucune Bourse', () => {
    set({ party: [heros('b', 'Bruno', [], 12)] });
    const bourse = { ...heros('gob', 'Gob', [], 7).items!.find((i) => i.trappingId === BOURSE_TRAPPING_ID)!, uid: 'bourse-gob' };
    const entrees = ajoutees(() => livrerLeButin(get, set, [
      { uid: 'l1', label: 'Bourse', magic: false, transfert: { porteur: 'gob', lot: [bourse, { ...objet(BAGUE, 'bague-gob'), inside: bourse.uid }] } },
    ] as never, { l1: 'b' }));
    expect(faits(entrees)).toEqual([['possession', 'b', 1], ['argent', 'b', 7]]);
    expect(possessions(entrees)[0].objet).toEqual({ trapping: BAGUE, nom: nomDe(BAGUE) });
  });
});

describe('le prix payé en objets (P1)', () => {
  it('les objets d’un prix se disent par le fait de possession de chaque payeur, sous ce qui le fait payer', () => {
    set({ party: [heros('a', 'Anna', [objet(OBJET)])] });
    const prix: PrixResolu = { montant: { gold: 0, silver: 0, brass: 0 }, objets: [{ objet: OBJET, nombre: 1 }], fret: [], payeur: 'groupe', cotisation: undefined };
    const entrees = ajoutees(() => expect(payerLePrix(get, set, prix, { libelle: 'Passeur' } as never)).toBeNull());
    expect(possessions(entrees)).toEqual([{ cible: 'a', valeur: -1, objet: { trapping: OBJET, nom: nomDe(OBJET) } }]);
    expect(entrees[0]).toMatchObject({ source: { libelle: 'Passeur' } });
  });
});

describe('l’unité du compteur (P1)', () => {
  it('l’op `giveTrapping` d’un paquet compte ses unités, non ses instances', () => {
    const c = heros('h', 'Cobaye');
    const entrees = applyOps(c, [{ op: 'giveTrapping', objet: { id: PAQUET }, count: 1 }], { auteurId: null, idNeuf: idsDeTest, catalogue: CAT });
    const unites = unitesDuTrapping([c], PAQUET);
    expect(unites, 'prémisse : un paquet de plusieurs unités').toBeGreaterThan(1);
    expect(possessions(entrees)).toEqual([{ cible: 'h', valeur: unites, objet: { trapping: PAQUET, nom: nomDe(PAQUET) } }]);
  });
});

describe('l’achat d’unités (P1)', () => {
  it('deux bêtes achetées par un héros disent deux faits +1, chacun à l’uid de sa Possession au registre', () => {
    set({ party: [heros('a', 'Anna', [], 10000)] });
    set({ merchant: marchand({ pendingDistribution: [{ uid: 'l1', heroId: 'a', unit: { kind: 'bete', id: BETE_VENDUE } }, { uid: 'l2', heroId: 'a', unit: { kind: 'bete', id: BETE_VENDUE } }] }) });
    const entrees = ajoutees(() => get().fenetreValider('marchand'));
    const uids = get().possessions.filter((p) => p.ownerId === 'a').map((p) => p.uid);
    expect(uids).toHaveLength(2);
    expect(possessions(entrees)).toEqual(uids.map((uid) => ({ cible: 'a', valeur: 1, objet: { possession: { id: uid, nom: expect.any(String) } } })));
  });
});

describe('les entrées dites par un fait (P2)', () => {
  it('l’Effet `giveTrapping` et l’op `giveTrapping` d’un même objet disent la même forme de fait, au nombre d’unités', () => {
    const a = heros('a', 'Anna');
    set({ party: [a] });
    const parLEffet = possessions(ajoutees(() => applyEffects(get, set, [{ type: 'giveTrapping', objet: { id: OBJET }, heroId: 'a' }])));
    const parLOp = possessions(applyOps(structuredClone(a), [{ op: 'giveTrapping', objet: { id: OBJET } }], { auteurId: null, idNeuf: idsDeTest, catalogue: CAT }));
    expect(parLEffet).toEqual([{ cible: 'a', valeur: 1, objet: { trapping: OBJET, nom: nomDe(OBJET) } }]);
    expect(parLOp).toEqual(parLEffet);
  });

  it('l’Effet `giveTrapping` à un héros absent dit sa conséquence perdue et ne donne rien', () => {
    set({ party: [heros('a', 'Anna')] });
    const entrees = ajoutees(() => applyEffects(get, set, [{ type: 'giveTrapping', objet: { id: OBJET }, heroId: 'absent' }]));
    expect(entrees).toEqual([expect.objectContaining({ sorte: 'consequencePerdue', absent: 'cible' })]);
    expect(get().party[0].items).toEqual([]);
  });

  it('l’Effet `givePossession` dit +1 de la Possession, à son uid au registre', () => {
    set({ party: [heros('a', 'Anna')] });
    const bete = { type: 'statblock', label: 'Bête de la fixture', char: { force: 30, endurance: 30 }, traits: [] };
    const entrees = ajoutees(() => applyEffects(get, set, [{ type: 'givePossession', nature: 'bete', possession: { custom: bete }, heroId: 'a' } as Effect]));
    const [mule] = get().possessions;
    expect(possessions(entrees)).toEqual([{ cible: 'a', valeur: 1, objet: { possession: { id: mule.uid, nom: 'Bête de la fixture' } } }]);
  });

  it('la commande livrée à l’ouverture de l’intermède dit +1 de l’objet commandé, sous « Passer commande » (LDB 23 l.180)', () => {
    enScene([heros('a', 'Anna')]);
    set({ pendingOrders: [{ heroId: 'a', articleId: OBJET }] } as never);
    const entrees = ajoutees(() => get().ouvrirLInterlude(1));
    expect(possessions(entrees)).toEqual([{ cible: 'a', valeur: 1, objet: { trapping: OBJET, nom: nomDe(OBJET) } }]);
    expect(entrees.find((e) => e.sorte === 'fait')).toMatchObject({ source: { entite: { kind: 'activite', id: 'passer-commande' } } });
  });

  it('l’achat d’un composant dit EXACTEMENT l’argent payé et le composant reçu, sous le Sort (LDB 46 l.116)', () => {
    set({ party: [{ ...heros('m', 'Mage', [], 10000), spells: [SORT] }] });
    const entrees = ajoutees(() => get().acheterLaComposante('m', SORT));
    expect(entrees.map((e) => (e.sorte === 'fait' ? [e.fait.genre, Number(e.fait.valeur) > 0] : e.sorte))).toEqual([['argent', false], ['possession', true]]);
    expect(entrees.map((e) => e.sorte === 'fait' && e.source)).toEqual([{ entite: { kind: 'sort', id: SORT } }, { entite: { kind: 'sort', id: SORT } }]);
  });
});

describe('les sorties et les transferts dits par un fait (P3)', () => {
  const mule = (uid: string, ownerId: string) => ({
    uid, ownerId, nature: 'bete', location: { kind: 'avec-son-proprietaire' }, items: [],
    ref: { custom: { type: 'statblock', label: 'Mule de la fixture', char: { force: 30, endurance: 30 }, traits: [] } },
  });
  /** Anna (30 sous et un objet), Bruno (12 sous et un objet), Cora (sans Bourse), la mule de Bruno et celle d'Anna. */
  function groupe() {
    enScene([heros('a', 'Anna', [objet(OBJET, 'objet-a')], 30), heros('b', 'Bruno', [objet(OBJET, 'objet-b')], 12), heros('c', 'Cora')]);
    set({ possessions: [mule('mule-b', 'b'), mule('mule-a', 'a')] } as never);
  }
  const bourseDe = (id: string) => get().party.find((h) => h.id === id)!.items!.find((i) => i.trappingId === BOURSE_TRAPPING_ID)!;
  const argents = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' ? [[e.fait.cible, e.fait.valeur]] : []));
  const lui = (cible: string, valeur: number) => ({ cible, valeur, objet: { trapping: OBJET, nom: nomDe(OBJET) } });

  it('un don entre deux héros dit EXACTEMENT −1 chez le donneur et +1 chez le receveur, sous « Don »', () => {
    groupe();
    const entrees = ajoutees(() => get().transmettreLObjet('objet-a', 'b'));
    expect(possessions(entrees)).toEqual([lui('a', -1), lui('b', 1)]);
    expect(entrees.map((e) => e.sorte === 'fait' && e.source)).toEqual([{ libelle: 'Don' }, { libelle: 'Don' }]);
  });

  it('un don à la mule d’un autre héros se dit chez son propriétaire ; un rangement sur sa propre mule ne dit aucune possession', () => {
    groupe();
    expect(possessions(ajoutees(() => get().transmettreLObjet('objet-a', 'mule-b')))).toEqual([lui('a', -1), lui('b', 1)]);
    expect(ajoutees(() => get().transmettreLObjet('objet-b', 'mule-b'))).toEqual([{
      sorte: 'geste', acteur: { id: 'b', nom: 'Bruno' },
      geste: { verbe: 'transmettre', objet: { id: 'objet-de-la-fixture', nom: 'Objet de la fixture' }, a: { id: 'mule-b', nom: 'Mule de la fixture' } },
    }]);
  });

  it('la Bourse donnée dit le même argent chez le donneur, que le receveur la fonde dans la sienne ou la garde', () => {
    groupe();
    const versBruno = ajoutees(() => get().transmettreLObjet(bourseDe('a').uid, 'b'));
    expect([possessions(versBruno).map((f) => [f.cible, f.valeur]), argents(versBruno)], 'fondue : aucune Bourse ne reste au receveur').toEqual([[['a', -1]], [['a', -30], ['b', 30]]]);
    groupe();
    const versCora = ajoutees(() => get().transmettreLObjet(bourseDe('a').uid, 'c'));
    expect([possessions(versCora).map((f) => [f.cible, f.valeur]), argents(versCora)], 'gardée : la Bourse passe au receveur').toEqual([[['a', -1], ['c', 1]], [['a', -30], ['c', 30]]]);
  });

  it('la Bourse rangée sur sa propre mule dit l’argent qui quitte le héros, sans possession', () => {
    groupe();
    const entrees = ajoutees(() => get().transmettreLObjet(bourseDe('a').uid, 'mule-a'));
    expect([possessions(entrees), argents(entrees)]).toEqual([[], [['a', -30]]]);
  });

  it('la pose au sol dit −1 chez le porteur, sous l’action de dépôt ; le ramassage +1, sous l’action de ramasser', () => {
    groupe();
    const posee = ajoutees(() => get().poserLObjet('objet-a'));
    expect(possessions(posee)).toEqual([lui('a', -1)]);
    expect(posee[0]).toMatchObject({ source: { entite: { kind: 'action', id: 'depot' } } });
    const decor = get().scene!.entities.find((e) => e.id in get().objetsAuSol)!;
    const ramasse = ajoutees(() => get().ramasserLObjet(decor.id, 'objet-a', 'c'));
    expect(possessions(ramasse)).toEqual([lui('c', 1)]);
    expect(ramasse[0]).toMatchObject({ source: { entite: { kind: 'action', id: 'ramassage' } } });
  });

  it('la vente de deux objets de deux héros dit, chez chacun, −1 de son objet et l’argent qu’il gagne, sous « Vente » (LDB 59 l.54)', () => {
    groupe();
    set({ merchant: marchand() });
    get().fenetreChoisir('marchand', 'ajouterALaVente', 'objet-a');
    get().fenetreChoisir('marchand', 'ajouterALaVente', 'objet-b');
    const entrees = ajoutees(() => get().fenetreChoisir('marchand', 'vendre', true));
    expect(entrees.map((e) => (e.sorte === 'fait' ? [e.fait.genre, e.fait.cible, Number(e.fait.valeur) > 0] : e.sorte))).toEqual([
      ['possession', 'a', false], ['possession', 'b', false], ['argent', 'a', true], ['argent', 'b', true],
    ]);
    expect(new Set(entrees.map((e) => e.sorte === 'fait' && e.source?.libelle))).toEqual(new Set(['Vente']));
  });
});

describe('la Bourse fondue et son contenu (P3)', () => {
  /** Anna (30 sous, une Bague dans sa Bourse) et Bruno (12 sous dans la sienne), dans une scène. */
  function bourseGarnie() {
    const a = heros('a', 'Anna', [], 30);
    const sienne = a.items!.find((i) => i.trappingId === BOURSE_TRAPPING_ID)!;
    enScene([{ ...a, items: [...a.items!, { ...objet(BAGUE, 'bague-a'), inside: sienne.uid }] }, heros('b', 'Bruno', [], 12)]);
    return sienne;
  }

  it('donnée à un héros qui a la sienne, elle dit −1 Bourse chez le donneur, la Bague et l’argent chez le receveur', () => {
    const bourse = bourseGarnie();
    const entrees = ajoutees(() => get().transmettreLObjet(bourse.uid, 'b'));
    expect(faits(entrees)).toEqual([['possession', 'a', -1], ['possession', 'b', 1], ['argent', 'a', -30], ['argent', 'b', 30]]);
    expect(possessions(entrees).map((f) => f.objet)).toEqual([expect.objectContaining({ trapping: BOURSE_TRAPPING_ID }), { trapping: BAGUE, nom: nomDe(BAGUE) }]);
  });

  it('ramassée par un héros qui a la sienne, elle dit la Bague et l’argent, aucune Bourse', () => {
    const bourse = bourseGarnie();
    get().poserLObjet(bourse.uid);
    const decor = get().scene!.entities.find((e) => e.id in get().objetsAuSol)!;
    const entrees = ajoutees(() => get().ramasserLObjet(decor.id, bourse.uid, 'b'));
    expect(faits(entrees)).toEqual([['possession', 'b', 1], ['argent', 'b', 30]]);
    expect(possessions(entrees)[0].objet).toEqual({ trapping: BAGUE, nom: nomDe(BAGUE) });
  });
});
