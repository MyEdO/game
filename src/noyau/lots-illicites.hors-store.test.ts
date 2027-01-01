/**
 * LA CARGAISON ILLICITE DU GROUPE (MyEdO/game#7473) : la Condition, l'op du monde et la formule de `lotsIllicites` lisent les
 * lots de chaque porteur de vrac, au `trafic` du marché où le groupe se tient ; leur porte de sauvegarde. Salzenmund 69 l.35-46.
 */
import { describe, expect, it } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { evalCondition } from '../engine/conditionsDuFlux';
import { type Condition } from '../engine/flowCore';
import { toBrass } from '../engine/money';
import type { CargoLot } from '../engine/cargo';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Prix } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { applyEffects } from './effets/effets';
import { conditionCtxDe, resoudreLePrix } from './bourseFlow';
import { avecLaPosition } from './compagnies';
import { persistCarriersCargo } from './carriers';
import { sauverLeBanc } from './persistance/save.testkit';
import { lireSave } from './persistance/save';
import { A, B, carte } from './tourDeCampagne.testkit';
import type { WorldMap } from './worldMap';

const [CHARRETTE, NAVIRE] = ['charrette-de-fixture', 'navire-de-fixture'];
const lot = (uid: string, cargoId: string, plus: Partial<CargoLot> = {}): CargoLot => ({ uid, cargoId, enc: 10, basePriceGold: 2, ...plus });
const [SEL, LAINE] = [lot('sel', 'sel'), lot('laine', 'laine-terre')];
const VIN = lot('vin', 'vin-eau-de-vie', { nature: 'taxee-courante' });
const TRACT = lot('tract', 'laine-terre', { nature: 'subversive', enc: 5 });

/** La carte du tour sans ses tenants de fixture, le sel interdit au marché de B. */
const carteAuSelInterdit = (): WorldMap => {
  const c = carte();
  const market = { produits: [], trafic: [{ statut: { id: 'interdite-courante' }, cargaisons: [{ cargo: { id: 'sel' }, nature: { id: 'interdite' } }] }] };
  return { ...c, places: c.places.map(({ tenant: _tenant, ...p }) => (p.id === B ? { ...p, market } : p)) } as never; // ids littéraux du catalogue
};

/** Le héros g1 et sa charrette au lieu `ici`, avec un navire de campagne dès que `cale` est donnée. */
function monter({ charrette = [], cale, ici = A }: { charrette?: CargoLot[]; cale?: CargoLot[]; ici?: typeof A | null }): Banc {
  const banc = ouvrirLeBanc({ etat: {
    party: [combattantDeTest({ id: 'g1', label: 'g1', camp: 'groupe' })], worldMap: carteAuSelInterdit(),
    possessions: [{ uid: CHARRETTE, ownerId: 'g1', nature: 'vehicule', vehicleId: 'charrette', location: { kind: 'avec-son-proprietaire' }, items: [] }],
    ...(cale ? { vessel: { uid: NAVIRE, vehicleId: 'cogue', jauges: moralDeTest() } } : {}),
  } });
  banc.setState((s) => avecLaPosition(s, ici && { lieu: ici }));
  banc.setState((s) => persistCarriersCargo(s, [{ carrierId: CHARRETTE, cargo: charrette }, ...(cale ? [{ carrierId: NAVIRE, cargo: cale }] : [])]));
  return banc;
}
const illicites = (banc: Banc, nature?: string, compagnie?: string) =>
  evalCondition({ kind: 'lotsIllicites', ...(nature ? { nature: { id: nature } } : {}) } as Condition, conditionCtxDe(banc.getState(), compagnie as never));
const jouer = (banc: Banc, op: GameOp) => {
  const entrees = capterLesEntrees(banc);
  applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: 'g1', ops: [op] }], undefined, undefined, { heroId: 'g1' });
  return entrees.flatMap((e) => (e.sorte === 'fait' ? [e.fait] : []));
};
const porte = (banc: Banc) => [banc.getState().possessions[0].cargo, banc.getState().vessel?.cargo];

describe('la Condition `lotsIllicites`', () => {
  it('vraie sur une charrette comme en cale, fausse sans lot illicite', () => {
    expect([monter({ charrette: [VIN] }), monter({ cale: [VIN] }), monter({ charrette: [LAINE], cale: [SEL] })].map((b) => illicites(b))).toEqual([true, true, false]);
  });

  it('ne compte que les lots de sa nature ou d’une pire', () => {
    const banc = monter({ charrette: [VIN, { ...LAINE, nature: 'interdite' }] });
    expect(['taxee-courante', 'interdite', 'subversive'].map((n) => illicites(banc, n))).toEqual([true, true, false]);
  });

  it('lit le trafic du marché où se tient le groupe : hors de lui, la nature du lot seule', () => {
    expect([A, B, null].map((ici) => illicites(monter({ charrette: [SEL], ici })))).toEqual([false, true, false]);
    expect(illicites(monter({ charrette: [VIN], ici: null }))).toBe(true);
  });

  it('les papiers d’une taxe ne couvrent pas l’interdiction du lieu', () => {
    const taxe = { ...SEL, nature: 'taxee-courante', papiers: 'taxee-courante' };
    expect([A, B].map((ici) => illicites(monter({ charrette: [taxe], ici })))).toEqual([false, true]);
  });

  it('fausse pour une autre compagnie que celle du groupe', () => {
    expect(illicites(monter({ charrette: [VIN] }), undefined, 'autre-compagnie')).toBe(false);
  });
});

describe('l’op du monde `lotsIllicites`', () => {
  it('saisit les lots illicites de chaque porteur et le dit porteur par porteur', () => {
    const banc = monter({ charrette: [LAINE, SEL, VIN], cale: [TRACT, LAINE], ici: B });
    expect(jouer(banc, { op: 'lotsIllicites', devenir: 'saisis' })).toMatchObject([
      { genre: 'chargement', cible: 'g1', contenu: 'cargaison', valeur: -10, total: 20, objet: { id: 'sel' }, porteur: { id: CHARRETTE } },
      { genre: 'chargement', cible: 'g1', contenu: 'cargaison', valeur: -10, total: 10, objet: { id: 'vin-eau-de-vie' }, porteur: { id: CHARRETTE } },
      { genre: 'chargement', contenu: 'cargaison', valeur: -5, total: 10, objet: { id: 'laine-terre' } },
    ]);
    expect(porte(banc)).toEqual([[LAINE], [LAINE]]);
  });

  it('met chacun en règle pour la nature dont il répond là, sans toucher aux licites', () => {
    const banc = monter({ charrette: [LAINE, SEL, VIN], cale: [TRACT], ici: B });
    const op = { op: 'lotsIllicites', devenir: 'enRegle' } as const;
    const faits = jouer(banc, op);
    expect(faits).toMatchObject([{ genre: 'effet', cible: 'g1', op, valeur: 1 }, { genre: 'effet', op, valeur: 1 }]);
    expect(faits.map((f) => f.cible)).toHaveLength(new Set(faits.map((f) => f.cible)).size);
    expect(porte(banc)).toEqual([[LAINE, { ...SEL, papiers: 'interdite' }, { ...VIN, papiers: 'taxee-courante' }], [{ ...TRACT, papiers: 'subversive' }]]);
    expect(illicites(banc)).toBe(false);
  });

  it('sans lot illicite, ne change ni ne dit rien, en route comprise', () => {
    const banc = monter({ charrette: [LAINE], ici: null });
    const avant = porte(banc);
    expect([jouer(banc, { op: 'lotsIllicites', devenir: 'saisis' }), porte(banc)]).toEqual([[], avant]);
  });
});

describe('la formule `valeurCargaison: illicite`', () => {
  const dixPourCent = (banc: Banc, lots: true | 'illicite') => (['heros', 'groupe', 'compagnie'] as const).map((payeur) =>
    toBrass(resoudreLePrix(banc.getState(), { montant: { brass: { parTranche: 10, of: { valeurCargaison: lots } } }, payeur } as Prix, 'g1').montant));

  it('vaut 10 % des seuls lots illicites pour chaque payeur, sans navire', () => {
    const banc = monter({ charrette: [LAINE, VIN] });
    expect(dixPourCent(banc, 'illicite')).toEqual([480, 480, 480]); // 10 Enc à 2 CO de 240 sous
    expect(dixPourCent(banc, true)).toEqual([0, 0, 0]);
  });

  it('compte la charrette et la cale avec un navire, quand `true` ne lit que la cale', () => {
    const banc = monter({ charrette: [VIN], cale: [TRACT, LAINE, { ...LAINE, uid: 'laine-2' }] });
    expect(dixPourCent(banc, 'illicite')).toEqual([720, 720, 720]);
    expect(dixPourCent(banc, true)).toEqual([0, 1200, 1200]);
  });
});

describe('l’op `delit` de contrebande', () => {
  const casierApres = (...ops: GameOp[]) => {
    const banc = monter({});
    for (const op of ops) jouer(banc, op);
    const { casier } = banc.getState().party[0];
    return [casier, evalCondition({ kind: 'casier', contrebande: true }, conditionCtxDe(banc.getState()))];
  };
  const PASSE = { op: 'delit', gravite: 'modere', contrebande: true } as const;
  it('marque le casier vierge, jamais celui dont un meurtre attend', () => {
    expect(casierApres(PASSE)).toEqual([{ gravite: 'modere', contrebande: true }, true]);
    expect(casierApres({ op: 'delit', gravite: 'odieux' }, PASSE)).toEqual([{ gravite: 'odieux' }, false]);
  });
});

describe('la porte de sauvegarde des lots portés', () => {
  const PLEIN = lot('plein', 'vin-eau-de-vie', { nature: 'interdite', papiers: 'taxee-de-luxe', achat: { lieu: A, jour: 1, prixGold: 1.5 }, refus: { lieu: B, jour: 2 }, passe: B });
  type Lue = { data: { vessel: { cargo: object[] }; possessions: { cargo: object[] }[]; party: { casier?: object }[] } };
  const sauver = () => {
    const banc = monter({ charrette: [PLEIN], cale: [PLEIN] });
    jouer(banc, { op: 'delit', gravite: 'modere', contrebande: true });
    const save = JSON.parse(sauverLeBanc(banc)) as Lue;
    return { save, lire: () => lireSave(JSON.stringify(save), null, catalogueDu(banc.getState())) };
  };

  it('garde chaque champ d’un lot et le casier de contrebande', () => {
    const lue = sauver().lire();
    expect(lue).toMatchObject({ data: { vessel: { cargo: [PLEIN] }, possessions: [{ cargo: [PLEIN] }], party: [{ casier: { gravite: 'modere', contrebande: true } }] } });
  });

  it.each([{ nature: 'inconnue' }, { papiers: 'inconnue' }, { cargoId: 'inconnue' }, { etranger: 1 }])('refuse %o, en cale comme sur une charrette', (faute) => {
    for (const cible of [(s: Lue) => s.data.vessel, (s: Lue) => s.data.possessions[0]]) {
      const { save, lire } = sauver();
      Object.assign(cible(save).cargo[0], faute);
      expect(lire()).toBe('sceneInvalide');
    }
  });
});
