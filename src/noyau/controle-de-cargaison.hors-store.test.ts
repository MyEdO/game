/**
 * LE CONTRÔLE D'UNE CARGAISON (MyEdO/game#7473) : à l'entrée d'un lieu qui déclare une table (`MapPlace.controle`), le
 * propriétaire du porteur du pire lot illicite répond de la cargaison, soudoie ou plaide ; chaque lot n'est contrôlé qu'une
 * fois par entrée. Salzenmund 69 l.31-48 ; DSLF 084 l.27-33 ; DSLF 096 l.5-26.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc, type EntreesDuBanc } from './banc.testkit';
import { avanceEtapeCascade, naitreDOffice } from './cascade.testkit';
import { etapeCourante, lotOuvert } from './cargaison.testkit';
import { confirmerLeTestDuFlow } from './interlude.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { garanti } from '../lib/garanti';
import type { CargoLot } from '../engine/cargo';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Casier } from '../engine/justice';
import type { Flow, FlowTest } from '../engine/flowCore';
import { walkFlow } from '../engine/flowCore';
import { resoudreLePrix } from './bourseFlow';
import { applyEffects } from './effets/effets';
import { persistCarriersCargo } from './carriers';
import { avecLaPosition, estDetention, placeDuHeros } from './compagnies';
import { beginShipwreck } from './shipwreck';
import { testOuvert } from './testDeScene.testkit';

const [A, B, C] = ['depart', 'poterne', 'bourg'].map((id) => lieuDeTest(`controle-${id}`));
const [CHARRETTE, NAVIRE] = ['charrette-de-fixture', 'navire-de-fixture'];
const CONTROLE = 'controle-des-cargaisons';
/** Les deux copies du faussaire, la réussie puis la ratée, dans l'ordre où le garde se les voit offrir. */
const FAUX = ['faux-papiers', 'faux-papiers-grossiers'];
const lot = (uid: string, nature?: string, plus: Partial<CargoLot> = {}): CargoLot => ({ uid, cargoId: 'laine-terre', enc: 10, basePriceGold: 2, passe: A, ...(nature ? { nature } : {}), ...plus });
/** 10 Enc à 2 CO : 20 CO, dont 10 % font 2 CO. */
const TAXE = lot('taxe', 'taxee-courante');
const AMENDE = 480;

interface Montage {
  lots?: CargoLot[]; cale?: CargoLot[]; brass?: number; casier?: Casier; controle?: string | null; presence?: number;
  loi?: number; suborneur?: boolean; faux?: readonly string[]; entrees?: EntreesDuBanc;
}
/** g1, meneur, et g2, propriétaire d'une charrette aux lots `lots`, en A ; B a un contrôle et un marché, C ni l'un ni l'autre. */
function monter({ lots = [TAXE], cale, brass = 1000, casier, controle = CONTROLE, presence = 0, loi, suborneur, faux = [], entrees = {} }: Montage = {}): Banc {
  const heros = (id: string) => {
    const h = withBourseMoney(combattantDeTest({ id, label: id, camp: 'groupe' }), fromBrass(brass), idsDeTest);
    return { ...h, items: [...(h.items ?? []), ...(h.id === 'g2' ? faux : []).map((id) => ({ ...itemFromTrappingById(id as never, idsDeTest)!, equipped: true }))], ...(suborneur ? { talents: [{ talentId: 'suborneur', times: 1 }] } : {}), characteristics: { ...h.characteristics, agilite: 1 }, skills: loi === undefined ? h.skills : [...h.skills, { id: 'savoir', spec: 'loi', characteristic: 'intelligence' as const, advances: loi }] };
  };
  const lieu = (id: typeof A, x: number, plus: object = {}) => ({ id, label: id, pos: { x, y: 0 }, scene: { id: `scene-${id}` }, ...plus });
  const route = (id: string, a: typeof A, b: typeof A) => ({ id, a: { id: a }, b: { id: b }, km: 2, modes: ['pied'], perilDie: 0 });
  const banc = ouvrirLeBanc({ graine: 3, desFixes: true, ...entrees, etat: {
    party: [heros('g1'), { ...heros('g2'), ...(casier ? { casier } : {}) }],
    worldMap: { id: 'w', label: 'W', routes: [route('a-b', A, B), route('b-c', B, C)], places: [
      lieu(A, 0), lieu(B, 10, { taille: 2, richesse: 2, market: { produits: [] }, presenceDuGuet: presence, ...(controle ? { controle: { id: controle } } : {}) }), lieu(C, 20),
    ] } as never, // ids littéraux de la fixture
    possessions: [{ uid: CHARRETTE, ownerId: 'g2', nature: 'vehicule', vehicleId: 'charrette', location: { kind: 'avec-son-proprietaire' }, items: [] }],
    ...(cale ? { vessel: { uid: NAVIRE, vehicleId: 'cogue', jauges: moralDeTest() } } : {}),
  } });
  banc.setState((s) => avecLaPosition(s, { lieu: A }));
  banc.setState((s) => persistCarriersCargo(s, [{ carrierId: CHARRETTE, cargo: lots }, ...(cale ? [{ carrierId: NAVIRE, cargo: cale }] : [])]));
  return banc;
}
const jouer = (banc: Banc, heroId: string, ...ops: GameOp[]) => applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId, ops }], undefined, undefined, { heroId });
const aller = (banc: Banc, lieu: typeof A) => jouer(banc, 'g1', { op: 'deplacerCompagnie', vers: { lieu: { id: lieu } } });

/** Ce que joue la suite : le dé du contrôle, celui de l'intégrité et du prix, la Discrétion, le choix de plaider, la Subornation, la
 *  plaidoirie (`maladresse` : son dé à 100), l'amende payée, les faux papiers montrés (l'option de ce rang) et s'ils trompent. */
interface Issues { controle?: number; de?: number; cache?: boolean; plaider?: boolean; soudoyer?: boolean; plaide?: boolean | 'maladresse'; payer?: boolean; montrer?: number; trompe?: boolean }
interface Joue { qui?: string; gardes: number[]; genres: string[]; tests: { skill: string; difficulty: string; qui: string }[]; invites: string[] }
/** Joue ce qui attend jusqu'au bout, et rend le héros du contrôle, les étapes, les Tests et les choix rencontrés. */
function mener(banc: Banc, o: Issues = {}): Joue {
  const vu: Joue = { gardes: [], genres: [], tests: [], invites: [] };
  let des = 0;
  for (let i = 0; i < 80; i++) {
    const test = testOuvert(banc.getState());
    const p = banc.getState().pendingCascade;
    if (test) {
      const skill = garanti(test.sujet.skill, 'test', 'Compétence du Test').id;
      vu.tests.push({ skill, difficulty: test.difficulty, qui: test.actorId });
      const reussi = skill === 'subornation' ? o.soudoyer === true : o.plaide === true;
      confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1, reussi ? 5 : o.plaide === 'maladresse' ? 100 : 95);
    } else if (p) {
      const cur = p.participants[p.cursor];
      if (cur) vu.genres.push(cur.kind);
      if (cur?.kind === 'choixDeFlux') vu.invites.push(cur.label ?? '');
      if (cur?.kind === 'testOppose') { vu.qui = cur.actorId; vu.gardes.push(garanti(cur.meta?.opposed, cur.id, 'jet du garde').aT.target); }
      if (cur?.kind === 'testDeChacun') vu.gardes.push(garanti(cur.target, cur.id, 'cible du garde'));
      const faux = cur?.options?.length === 3 || (cur?.options ?? []).some((c) => c.key === 'non') && !(cur?.options ?? []).some((c) => c.key === 'oui');
      avanceEtapeCascade(banc.getState,
        (e) => (e.de && !e.de.result ? (des++ ? o.de ?? 5 : o.controle ?? 6) : e.kind === 'testOppose' ? (o.cache ? 1 : 100) : e.kind === 'testDeChacun' ? (o.trompe ? 100 : 1) : undefined),
        (e) => (e.kind !== 'choixDeFlux' ? undefined : faux ? cur?.options?.[o.montrer ?? cur.options.length - 1].key as never : (/Plaider/.test(e.label ?? '') ? o.plaider !== false : o.payer !== false) ? 'oui' : 'non'));
    } else return vu;
  }
  throw new Error('le contrôle ne finit pas');
}
const lots = (banc: Banc) => garanti(banc.getState().possessions.find((p) => p.uid === CHARRETTE), CHARRETTE, 'charrette').cargo ?? [];
const heros = (banc: Banc, id = 'g2') => garanti(placeDuHeros(banc.getState(), id), id, 'héros placé').heros;
const caisse = (banc: Banc) => ['g1', 'g2'].reduce((n, id) => n + toBrass(bourseOf(heros(banc, id))), 0);
const geole = (banc: Banc) => banc.getState().detenus.filter(estDetention).map((d) => [d.heros.id, d.geole]);
/** L'arrivée en B menée sous `o`, et ce qu'elle laisse. */
function entrer(m: Montage, o: Issues) {
  const banc = monter(m);
  const avant = caisse(banc);
  aller(banc, B);
  const vu = mener(banc, o);
  return { banc, vu, reste: { lots: lots(banc).map((l) => [l.uid, l.papiers]), casier: heros(banc).casier, paye: avant - caisse(banc), geole: geole(banc) } };
}
const skills = (vu: Joue) => vu.tests.map((t) => t.skill);

describe('le contrôle à l’entrée d’un lieu', () => {
  it('5 et moins, la cargaison passe, et chaque lot est marqué ; 6 et plus, le propriétaire du porteur la cache ou non', () => {
    const passe = entrer({ lots: [TAXE, lot('licite')] }, { controle: 5 });
    expect([passe.vu.genres.length, passe.vu.qui, passe.reste.casier]).toEqual([1, undefined, undefined]);
    expect(lots(passe.banc).map((l) => l.passe)).toEqual([B, B]);
    const cachee = entrer({}, { controle: 6, cache: true });
    expect([cachee.vu.qui, cachee.vu.invites, cachee.reste]).toEqual(['g2', [], { lots: [['taxe', undefined]], casier: undefined, paye: 0, geole: [] }]);
  });

  it('trouvée, la cargaison passe sous de faux papiers si le garde ne les reconnaît pas ; réussis, il s’y trompe à −30 ; ils ne servent qu’une fois (DSLF 041 l.91)', () => {
    const papiers = (o: Issues, m: Montage = {}) => {
      const e = entrer({ faux: FAUX, ...m }, { ...o, plaide: false });
      return { ...e, restants: (heros(e.banc).items ?? []).flatMap((i) => (FAUX.includes(i.trappingId ?? '') ? [i.trappingId] : [])) };
    };
    const [bons, grossiers] = [papiers({ montrer: 0, trompe: true }), papiers({ montrer: 1, trompe: true })];
    for (const { reste } of [bons, grossiers]) expect(reste).toEqual({ lots: [['taxe', 'taxee-courante']], casier: undefined, paye: 0, geole: [] });
    expect([bons.restants, grossiers.restants]).toEqual([[FAUX[1]], [FAUX[0]]]);
    expect(grossiers.vu.gardes[1] - bons.vu.gardes[1]).toBe(30);
    const reconnus = papiers({ montrer: 0 });
    expect([reconnus.restants, reconnus.reste.lots, skills(reconnus.vu)]).toEqual([[FAUX[1]], [], ['charme']]);
    const caches = papiers({});
    expect([caches.restants, caches.vu.gardes.length, skills(caches.vu)]).toEqual([[...FAUX], 1, ['charme']]);
  });

  it('le garde lit les papiers comme tout document : ce qui gêne sa lecture le gêne (ADE II 21 l.496)', () => {
    const regard = (...plus: string[]) => entrer({ faux: [...FAUX, ...plus] }, { montrer: 1, trompe: true, plaide: false }).vu.gardes[1];
    expect(regard() - regard('decret-du-cinquieme-domaine')).toBe(30);
  });

  it('de faux papiers couvrent jusqu’à une marchandise interdite, jamais une subversive', () => {
    const invite = (lots: Montage['lots']) => entrer({ faux: FAUX, lots }, { plaide: false }).vu.invites.some((i) => /papiers/.test(i));
    expect([[TAXE], [lot('interdit', 'interdite')], [lot('subversif', 'subversive')], [TAXE, lot('subversif', 'subversive')]].map(invite)).toEqual([true, true, false, false]);
  });

  it('la présence du Guet s’ajoute au dé, bornée à la table', () => {
    expect([entrer({ presence: 1 }, { controle: 5, cache: true }).vu.qui, entrer({ presence: -1 }, { controle: 6 }).vu.qui, entrer({ presence: 3 }, { controle: 10, cache: true }).vu.qui]).toEqual(['g2', undefined, 'g2']);
  });

  it('ne se joue ni sans contrôle au lieu, ni sans lot illicite, ni sur des papiers ou un lot déjà passé ; un lot n’est contrôlé qu’une fois par entrée', () => {
    for (const m of [{ controle: null }, { lots: [lot('licite')] }, { lots: [lot('regle', 'interdite', { papiers: 'interdite' })] }, { lots: [lot('ici', 'interdite', { passe: B })] }])
      expect(entrer(m, {}).vu.genres, JSON.stringify(m)).toEqual([]);
    const { banc } = entrer({}, { cache: true });
    aller(banc, B);
    expect(banc.getState().pendingCascade, 'sur place').toBeNull();
    aller(banc, C);
    expect(lots(banc)[0].passe).toBe(C);
    aller(banc, B);
    expect(mener(banc, { cache: true }).qui, 'revenu par un autre lieu').toBe('g2');
  });

  // Salzenmund 71 l.49
  it('cachée sous autant de marchandises licites, chez chaque porteur, la Discrétion gagne 20', () => {
    const couverture = (m: Montage) => {
      const banc = monter(m);
      aller(banc, B);
      avanceEtapeCascade(banc.getState, (e) => (e.de && !e.de.result ? 6 : undefined));
      naitreDOffice(banc.getState);
      const { mods = [] } = etapeCourante(banc.getState);
      return mods.filter((x) => x.label === 'Cargaison de couverture').map((x) => x.value);
    };
    expect(couverture({})).toEqual([]);
    expect(couverture({ lots: [TAXE, lot('laine', undefined, { enc: 9 })] })).toEqual([]);
    expect(couverture({ lots: [TAXE, lot('laine')] })).toEqual([20]);
    expect(couverture({ lots: [TAXE, lot('regle', 'interdite', { papiers: 'interdite' })] }), 'des papiers font un lot licite').toEqual([20]);
    expect(couverture({ lots: [TAXE, lot('laine')], cale: [lot('fond', 'taxee-courante')] }), 'la cale reste à découvert').toEqual([]);
  });

  it('du navire, le meneur répond ; le pire lot désigne le porteur', () => {
    expect(entrer({ lots: [TAXE], cale: [lot('tracts', 'subversive')] }, { cache: true }).vu.qui).toBe('g1');
    expect(entrer({ lots: [lot('armes', 'interdite')], cale: [TAXE] }, { cache: true }).vu.qui).toBe('g2');
  });

  it('une autre table posée au lieu joue le même déclencheur', () => {
    const table = { id: 'peage-de-fixture', type: 'tables', kind: 'tiree', label: 'Péage', source: { book: 'livre-de-base', page: 1 }, die: { n: 1, sides: 10 }, entries: [{ id: 'peage-paye', min: 1, max: 10, label: 'Payé', ops: [{ op: 'money', montant: { brass: -7 } }] }] };
    const catalogue = catalogueAvec({ 'tables.json': [table] } as never);
    const { reste, vu } = entrer({ controle: idDeFixtureSousCatalogue('table', table.id, undefined, catalogue), entrees: { catalogue } }, {});
    expect([vu.genres.length, reste.paye]).toEqual([1, 7]);
  });
});

describe('la cargaison trouvée', () => {
  it('soudoyer : à la Difficulté de la nature, le prix du garde, et le délit s’éteint sans papiers', () => {
    for (const [nature, difficulty] of [['taxee-courante', 'intermediaire'], ['taxee-de-luxe', 'complexe'], ['interdite', 'difficile']] as const) {
      const { vu, reste } = entrer({ lots: [lot('l', nature)] }, { plaider: false, soudoyer: true });
      expect(vu.tests).toEqual([{ skill: 'subornation', difficulty, qui: 'g2' }]);
      expect([vu.invites.length, reste.lots, reste.casier?.gravite]).toEqual([2, [['l', undefined]], undefined]);
      expect(reste.paye).toBe(5 * 12 * (nature === 'interdite' ? 5 : 3));
    }
  });

  it('au cœur 5e, le Suborneur sait le prix du garde sans Test (CRB 021 l.93)', () => {
    const { vu, reste } = entrer({ suborneur: true, entrees: { catalogue: composer(BIBLIOTHEQUE, { regles: {}, coeur: '5e' }) } }, { plaider: false });
    expect([vu.tests, reste.casier?.gravite, reste.paye]).toEqual([[], undefined, 5 * 12 * 3]);
  });

  it('payé par le groupe, un pot-de-vin se négocie par son Suborneur, où qu’il marche (LDB 11 l.63)', () => {
    const du = (qui: 'g1' | 'g2') => {
      const banc = monter();
      banc.setState((s) => ({ party: s.party.map((h) => (h.id === qui ? { ...h, talents: [{ talentId: 'suborneur', times: 3 }] } : h)) }));
      return toBrass(resoudreLePrix(banc.getState(), { montant: { brass: 1000 }, payeur: 'groupe', potDeVin: true }, 'g1').montant);
    };
    expect([du('g1'), du('g2')]).toEqual([700, 700]);
  });

  it('soudoyer raté, ou son prix refusé, on plaide, une seule fois', () => {
    const rate = entrer({}, { plaider: false, soudoyer: false, plaide: true });
    expect([skills(rate.vu), rate.reste.lots]).toEqual([['subornation', 'charme'], [['taxe', 'taxee-courante']]]);
    const refuse = entrer({}, { plaider: false, soudoyer: true, payer: false, plaide: 'maladresse' });
    expect([skills(refuse.vu), refuse.reste.geole]).toEqual([['subornation', 'charme'], [['g2', 'poste']]]);
  });

  it('plaider réussi et payé : des papiers, le casier vide, et nul second contrôle ailleurs', () => {
    const { banc, vu, reste } = entrer({}, { plaide: true });
    expect([vu.tests, reste]).toEqual([[{ skill: 'charme', difficulty: 'intermediaire', qui: 'g2' }], { lots: [['taxe', 'taxee-courante']], casier: {}, paye: AMENDE, geole: [] }]);
    aller(banc, C);
    aller(banc, B);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('plaider réussi, l’amende refusée ou hors de sa portée : saisi et condamné', () => {
    const condamne = (paye: number) => ({ lots: [], casier: { condamnations: 1 }, paye, geole: [] });
    expect(entrer({}, { plaide: true, payer: false }).reste).toEqual(condamne(0));
    const pauvre = entrer({ brass: 100 }, { plaide: true });
    expect([pauvre.vu.invites.length, pauvre.reste]).toEqual([1, condamne(0)]);
  });

  it('plaider raté : l’amende dans la limite des bourses, saisi, condamné ; d’une Maladresse, l’amende, la saisie et l’arrestation', () => {
    expect(entrer({}, { plaide: false }).reste).toEqual({ lots: [], casier: { condamnations: 1 }, paye: AMENDE, geole: [] });
    expect(entrer({ brass: 100 }, { plaide: false }).reste.paye).toBe(200);
    expect(entrer({}, { plaide: 'maladresse' }).reste).toEqual({ lots: [], casier: { gravite: 'modere', contrebande: true }, paye: AMENDE, geole: [['g2', 'poste']] });
  });

  it('subversif ou récidiviste : aucune amende offerte ; saisi et condamné, ou arrêté', () => {
    for (const m of [{ lots: [lot('l', 'subversive')] }, { casier: { condamnations: 1 } }] as Montage[]) {
      const [tenu, rate] = [true, false].map((plaide) => entrer(m, { plaide }));
      expect([tenu.vu.invites.length, tenu.reste]).toEqual([1, { lots: [], casier: { condamnations: (m.casier?.condamnations ?? 0) + 1 }, paye: 0, geole: [] }]);
      expect([rate.vu.invites.length, rate.reste.lots, rate.reste.paye, rate.reste.geole]).toEqual([1, [], 0, [['g2', 'poste']]]);
    }
    expect(entrer({ lots: [lot('l', 'subversive')] }, { plaide: true }).vu.tests[0].difficulty).toBe('tresDifficile');
  });

  it('un autre délit en attente mène à la sanction du Guet, sans plaidoyer', () => {
    const { vu, reste } = entrer({ casier: { gravite: 'odieux' } }, {});
    expect([vu.tests, vu.invites, reste.geole]).toEqual([[], [], [['g2', 'poste']]]);
  });

  it('le Test se plaide au Savoir (Loi) quand il est le plus sûr', () => {
    expect(skills(entrer({ loi: 60 }, { plaide: true }).vu)).toEqual(['savoir']);
  });

  it('l’automate plaide et paie l’amende', () => {
    const vues = [1, 2, 3, 4].map((graine) => {
      const banc = monter({ presence: 9, entrees: { cadence: 'auto', graine } });
      banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, characteristics: { ...h.characteristics, sociabilite: 90 } })) }));
      aller(banc, B);
      banc.avancer(60_000);
      const { genres } = mener(banc);
      return [genres, lots(banc)[0]?.papiers, heros(banc).casier];
    });
    expect(vues).toContainEqual([[], 'taxee-courante', {}]);
  });
});

describe('les portes du contrôle', () => {
  /** Le navire du groupe sombre près de B avec g1 à son bord ; g1 nage, la charrette de g2 est restée à terre. */
  const echouer = (): Banc => {
    const banc = monter({ cale: [] });
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, characteristics: { ...h.characteristics, force: 200 } })),
      travelPlan: { routeId: 'a-b', fromPlaceId: A, toPlaceId: B, mode: 'mer', km: 2, kmDone: 1.9, hoursPerDay: 24, interrupted: false } as never }));
    beginShipwreck(banc.getState, banc.setState, { aboardIds: ['g1'] });
    expect(mener(banc).genres.filter((g) => g !== 'naufrageNatation')).toEqual([]);
    return banc;
  };

  it('l’arrivée d’un trajet', () => {
    const banc = monter();
    banc.actions.partirEnVoyage('a-b' as never, 'pied' as never);
    expect(mener(banc, { controle: 6, cache: true }).qui).toBe('g2');
    expect([banc.getState().travelPlan, lots(banc)[0].passe]).toEqual([null, B]);
  });

  it('le naufrage : le contrôle suit les étapes de nage et le document', () => {
    const banc = echouer();
    expect([banc.getState().document?.genre, banc.getState().pendingCascade]).toEqual(['naufrage', null]);
    banc.actions.fenetreFermer('document');
    expect(mener(banc, { cache: true }).qui).toBe('g2');
  });

  it('un lot remisé puis repris est contrôlé à l’ouverture du marché, et l’étal s’ouvre après', () => {
    const banc = monter();
    banc.actions.remiserLaPossession(CHARRETTE as never);
    banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, location: { kind: 'au-lieu', ref: { lieu: B } } }) as typeof p) }));
    aller(banc, B);
    expect(banc.getState().pendingCascade, 'la charrette attend en B').toBeNull();
    banc.actions.recupererLaPossession(CHARRETTE as never);
    const etal = () => banc.getState().landMarket !== null || lotOuvert(banc.getState()) !== null;
    banc.actions.ouvrirLeMarche();
    expect([banc.getState().pendingCascade !== null, etal()]).toEqual([true, false]);
    const { qui } = mener(banc, { plaide: true });
    expect([qui, lots(banc)[0].papiers, lots(banc)[0].passe, etal()]).toEqual(['g2', 'taxee-courante', B, true]);
  });

  it('un déplacement refusé ne marque ni ne contrôle rien', () => {
    const banc = monter();
    banc.setState({ travelPlan: { routeId: 'a-b', fromPlaceId: A, toPlaceId: B, mode: 'pied', km: 2, kmDone: 0, hoursPerDay: 8, interrupted: false } as never });
    aller(banc, B);
    expect([banc.getState().pendingCascade, lots(banc)[0].passe]).toEqual([null, A]);
  });

  it('parti ou défait de ses lots avant que le contrôle se joue, le groupe n’est pas contrôlé', () => {
    for (const quitter of [(b: Banc) => b.setState((s) => ({ ...avecLaPosition(s, { lieu: C }), worldMap: { ...s.worldMap, places: s.worldMap?.places.map((p) => ({ ...p, controle: { id: CONTROLE } })) } as never })), (b: Banc) => b.setState((s) => persistCarriersCargo(s, [{ carrierId: CHARRETTE, cargo: [] }]))]) {
      const banc = echouer();
      quitter(banc);
      banc.actions.fenetreFermer('document');
      expect(banc.getState().pendingCascade).toBeNull();
    }
  });
});

describe('les Tests de la contrebande dans les tables', () => {
  it('un Test réglé sur la nature transportée suit les Difficultés du document, de la pire nature à la moindre', () => {
    const cat = catalogueDuProcessus();
    const [moindre, ...pires] = cat['contrebande.json'].natures;
    const tests: FlowTest[] = [];
    for (const { consequence } of cat['tables.json'].flatMap((t) => t.entries as { consequence?: Flow }[]))
      if (consequence) walkFlow(consequence, (n) => {
        const test = n.kind === 'test' ? (n.test as FlowTest) : undefined;
        if (test?.difficultyBy?.some((d) => d.when.kind === 'lotsIllicites')) tests.push(test);
        return undefined;
      });
    expect(tests.length).toBeGreaterThan(0);
    for (const t of tests) expect([t.difficulty, t.difficultyBy]).toEqual([moindre.difficulty, pires.map((n) => ({ when: { kind: 'lotsIllicites', nature: { id: n.id } }, difficulty: n.difficulty })).reverse()]);
  });
});
