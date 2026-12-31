import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import {
  cargoRaidLossPct, findCargoById, spoilCargoByEnc, spoilCargoByPct, gaterLesLotsNonEtanches, cargoTotalEnc, type CargoLot,
} from '../engine/cargo';
import { entreeDeFait } from '../engine/faits';
import { possessionLabel } from '../engine/possession';
import { applyLandCargoRaid } from './carriers';
import { startCascade } from './cascade';
import { draineEtapes } from './cascade.testkit';
import { seedBattleRng } from './battleRng';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { CascadeStep } from './pendings/cascade';
import type { Possession } from '../engine/possession';
import { vehicleCombatant } from '../engine/vehicle';
import { entreeDe, regle } from '../data/schemas/catalogue/catalogue';
import { voileSansProfil } from '../engine/seaNavigation';
import { effectiveSeaM } from './voyageEnMer/perils';
import { t } from '../i18n';
import { entreeDeNarration } from '../engine/journal';
import { moralDeTest } from '../engine/moralDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const lot = (cargoId: string, enc: number): CargoLot => ({ uid: `lot-${cargoId}`, cargoId, enc, basePriceGold: 2 });

/** Coque du voyage de mer en cours (`travelPlan.vehicle`, posée par `buildSeaPlan`). */
const coque = (vehicleId: string) => vehicleCombatant(entreeDe('vehicles', vehicleId, get().catalogue)!)!;

/** Un héros du groupe (propriétaire du porteur véhicule ci-dessous, SOCLE POSSESSIONS #617/#618). */
function cartHero() {
  return createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
}

/** Un porteur véhicule (charrette EDOC, `chargement` 25) — Possession `nature: 'vehicule'`, chargé de `lots`. */
function cartPossession(ownerId: string, lots: CargoLot[]): Possession {
  return { uid: 'cart-1', ownerId, nature: 'vehicule', vehicleId: 'charrette', location: { kind: 'avec-son-proprietaire' }, items: [], cargo: lots };
}

describe('Risque cargaison — tronc PUR (#327 lot D)', () => {
  it('cargoRaidLossPct : victoire = 0, fuite = fleePct, défaite = lossPct (bornés 0..100)', () => {
    expect(cargoRaidLossPct('victoire', 25, 75)).toBe(0);
    expect(cargoRaidLossPct('fuite', 25, 75)).toBe(25);
    expect(cargoRaidLossPct('defaite', 25, 75)).toBe(75);
    expect(cargoRaidLossPct('defaite', 25, 200)).toBe(100); // borné haut
    expect(cargoRaidLossPct('fuite', -5, 75)).toBe(0); // borné bas
  });

  it('spoilCargoByEnc : retire un montant borné au CONTENU, au fil des lots, sans égard au type ; rend la perte de chaque lot touché', () => {
    const lots = [lot('vin-eau-de-vie', 8), lot('sel', 6)];
    const r = spoilCargoByEnc(lots, 10);
    expect(r.pertes).toEqual([{ cargoId: 'vin-eau-de-vie', enc: 8 }, { cargoId: 'sel', enc: 2 }]);
    expect(cargoTotalEnc(r.lots)).toBe(4); // 14 − 10
    // Plus que le contenu : borné au total, jamais négatif.
    expect(spoilCargoByEnc(lots, 999).pertes).toEqual([{ cargoId: 'vin-eau-de-vie', enc: 8 }, { cargoId: 'sel', enc: 6 }]);
    expect(spoilCargoByEnc([], 5).pertes).toEqual([]);
  });

  it('gaterLesLotsNonEtanches : l’eau gâte chaque lot entier, sauf l’étanche (MDG 70 l.21 ; MSRC 29 l.61)', () => {
    const lots = [lot('vin-eau-de-vie', 8), lot('sel', 6), lot('laine-terre', 3)];
    const r = gaterLesLotsNonEtanches(lots, get().catalogue);
    expect(r.lots).toEqual([lots[0]]);
    expect(r.pertes).toEqual([{ cargoId: 'sel', enc: 6 }, { cargoId: 'laine-terre', enc: 3 }]);
  });

  it('spoilCargoByPct : retire un % de l’Enc total (arrondi), réparti au fil des lots', () => {
    const lots = [lot('vin-eau-de-vie', 30), lot('sel', 10)]; // total 40
    expect(spoilCargoByPct(lots, 100).pertes).toEqual([{ cargoId: 'vin-eau-de-vie', enc: 30 }, { cargoId: 'sel', enc: 10 }]);
    expect(spoilCargoByPct(lots, 25).pertes).toEqual([{ cargoId: 'vin-eau-de-vie', enc: 10 }]);
    expect(spoilCargoByPct(lots, 0).pertes).toEqual([]);
  });
});

describe('Vol terrestre GRADUÉ par l’issue (#327 A5.1) — applyLandCargoRaid', () => {
  const slice = (lots: CargoLot[]) => {
    const h = cartHero();
    return { party: [h], vessel: null, worldMap: null, scene: null, possessions: [cartPossession(h.id, lots)] } as never;
  };

  it('victoire : le convoi est sauf (0 Enc perdu)', () => {
    const r = applyLandCargoRaid(slice([lot('vin-eau-de-vie', 40)]), 'victoire', get().catalogue);
    expect(r.pct).toBe(0);
    expect(r.pertes).toHaveLength(0);
  });

  it('fuite : retire vol-terrestre-fuite-pct (défaut 25 %) de l’Enc du convoi', () => {
    const r = applyLandCargoRaid(slice([lot('vin-eau-de-vie', 40)]), 'fuite', get().catalogue);
    expect(r.pct).toBe(25);
    expect(r.pertes).toEqual([{ porteurId: 'cart-1', pertes: [{ cargoId: 'vin-eau-de-vie', enc: 10 }], reste: 30 }]);
  });

  it('défaite : retire vol-terrestre-defaite-pct (défaut 75 %) — et respecte la surcharge éditable', () => {
    const a = get().catalogue;
    const b = catalogueDeTest({ ...livreDe(a), regles: { ...a.composition.regles, 'vol-terrestre-defaite-pct': 50 } });
    const etat = slice([lot('vin-eau-de-vie', 40)]);
    const pertes = [a, b, a].map((cat) => applyLandCargoRaid(etat, 'defaite', cat).pertes.flatMap((p) => p.pertes).reduce((n, l) => n + l.enc, 0));
    expect(pertes).toEqual([30, 20, 30]);
  });
});

describe('Vol terrestre — dénouement au teardown de combat (store)', () => {
  beforeEach(() => {
    const h = cartHero();
    banc.setState({ party: [h], vessel: null, worldMap: null, scene: null, possessions: [cartPossession(h.id, [lot('vin-eau-de-vie', 40)])], battle: null, cargoRaid: true, journal: [] } as never);
  });

  it('denouerLeVol(defeat) retire 75 % des lots réels du véhicule et éteint le flag', () => {
    get().denouerLeVol('defaite');
    const cart = get().possessions[0];
    expect(cargoTotalEnc(cart.cargo ?? [])).toBe(10); // 40 − 30 (75 %)
    expect(get().cargoRaid).toBe(false);
  });

  /** MUTATION : viser la Possession au lieu de son propriétaire (`faitsDeCargaison`, `carriers.ts`). I-L4.4 (#6869) */
  it('le pillage du convoi : un fait de chargement par lot, sur le propriétaire, la charrette en porteur, sous l’issue', () => {
    const h = get().party[0];
    const cart = get().possessions[0];
    get().denouerLeVol('defaite');
    expect(get().journal).toEqual([entreeDeFait(h, {
      genre: 'chargement', cible: h.id, camp: 'groupe', contenu: 'cargaison', valeur: -30, total: 10,
      objet: { id: 'vin-eau-de-vie', nom: findCargoById('vin-eau-de-vie', get().catalogue)!.label },
      porteur: { id: cart.uid, nom: possessionLabel(cart, get().catalogue) },
    }, { libelle: t('store.cargoRaidBroken') })]);
  });

  it('denouerLeVol(victory) ne retire rien (convoi sauf) et éteint le flag', () => {
    get().denouerLeVol('victoire');
    expect(cargoTotalEnc(get().possessions[0].cargo ?? [])).toBe(40);
    expect(get().cargoRaid).toBe(false);
  });

  /** MUTATION : rétablir la ligne de texte de `denouerLeVol` (`issueDeCombat.ts`) — l'entrée typée manque. */
  it('défaite sur un convoi sans cargaison : le pillage reste sans objet, sujet le convoi (#4574)', () => {
    banc.setState({ possessions: [cartPossession(get().party[0].id, [])] } as never);
    get().denouerLeVol('defaite');
    expect(get().journal).toEqual([{ sorte: 'sansObjet', nom: t('store.leConvoi'), raison: { motif: 'pillageSansCargaison' } }]);
  });

  it('no-op quand aucun vol n’est en cours', () => {
    banc.setState({ cargoRaid: false } as never);
    get().denouerLeVol('defaite');
    expect(cargoTotalEnc(get().possessions[0].cargo ?? [])).toBe(40);
  });
});

describe('Cogue pirate — se soumettre : pillage + tribut (#327 A5.3)', () => {
  const hailStep = (): CascadeStep => ({
    id: 'merPiratesSommation', kind: 'merPiratesSommation', label: fixtureText('Cogue pirate'), defaultChoice: 'fuir',
    options: [
      { key: 'fuir', label: fixtureText('Fuir') }, { key: 'combattre', label: fixtureText('Combattre') }, { key: 'soumettre', label: fixtureText('Se soumettre') },
    ],
  });

  beforeEach(() => {
    seedBattleRng(5);
    banc.setState({
      party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })],
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), cargo: [lot('vin', 30), lot('sel', 20)], crew: [{ role: 'mousse', count: 15 }] } as never,
      worldMap: null, scene: null, battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      travelPlan: { interrupted: true, vehicle: coque('cogue'), sea: { lines: [], heading: 'est', weather: { vent: 'brise-fraiche', visibilite: 'degage' }, windFrom: 'ouest' } },
    } as never);
  });

  it('soumission : pillage pirate-pillage-pct (100 %) de la cale puis insère le choix du tribut ; livrer retire un marin', () => {
    expect(Number(regle('pirate-pillage-pct', get().catalogue))).toBe(100);
    startCascade(get, set, { title: fixtureText('Cogue pirate'), purpose: 'test', steps: [hailStep()] });
    get().jetRegler('cascade', 'choix', 'soumettre', 'merPiratesSommation');
    get().jetValider('cascade');
    // Cale VIDÉE (100 %) + étape de tribut insérée.
    expect(cargoTotalEnc(get().vessel!.cargo ?? [])).toBe(0);
    // C6-a — MUTATION : agréger les lots (`spoilCargoByEnc`, `engine/cargo.ts`). I-L4.2 (#6869)
    const nom = (id: string) => findCargoById(id, get().catalogue)!.label;
    expect(get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'chargement' ? [e.fait] : []))).toEqual([
      expect.objectContaining({ contenu: 'cargaison', objet: { id: 'vin', nom: nom('vin') }, valeur: -30, total: 20 }),
      expect.objectContaining({ contenu: 'cargaison', objet: { id: 'sel', nom: nom('sel') }, valeur: -20, total: 0 }),
    ]);
    const p = get().pendingCascade;
    expect(p?.participants.some((s) => s.kind === 'merPiratesTribut')).toBe(true);
    // Livrer un marin : un inscrit de moins.
    get().jetRegler('cascade', 'choix', 'livrer', 'merPiratesTribut');
    get().jetValider('cascade');
    expect(get().vessel!.crew).toEqual([{ role: 'mousse', count: 14 }]);
  });

  it('tribut entre plusieurs postes : le dé des inscrits désigne le marin livré, retiré quand il tombe (#7587)', () => {
    set((s) => ({ vessel: { ...s.vessel!, crew: [{ role: 'mousse', count: 3 }, { role: 'navigateur', count: 2 }] } as never }));
    startCascade(get, set, { title: fixtureText('Cogue pirate'), purpose: 'test', steps: [hailStep()] });
    get().jetRegler('cascade', 'choix', 'soumettre', 'merPiratesSommation');
    get().jetValider('cascade');
    get().jetRegler('cascade', 'choix', 'livrer', 'merPiratesTribut');
    get().jetValider('cascade');
    expect(get().vessel!.crew!.map((h) => h.count)).toEqual([3, 2]);
    draineEtapes(get, 5, (e) => (e.kind === 'merPiratesMarin' ? (expect(e.de?.spec).toEqual({ n: 1, sides: 5 }), 4) : undefined));
    expect(get().vessel!.crew!.map((h) => [h.role, h.count])).toEqual([['mousse', 3], ['navigateur', 1]]);
  });

  /** MUTATION : rétablir la ligne de texte de la soumission (`merPiratesSommation`, `voyageEnMer/`) — l'entrée typée manque. */
  it('soumission sur une cale vide : le pillage reste sans objet, sujet le navire hostile, la même raison que sur terre (#4574)', () => {
    set({
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), cargo: [] } as never,
      travelPlan: { interrupted: true, vehicle: coque('cogue'), sea: { lines: [], heading: 'est', weather: { vent: 'brise-fraiche', visibilite: 'degage' }, windFrom: 'ouest', boarding: { shipRef: 'cogue', crewRef: 'humain', count: 25, label: 'La Dent de Manann' } } } as never,
    } as never);
    startCascade(get, set, { title: fixtureText('Cogue pirate'), purpose: 'test', steps: [hailStep()] });
    get().jetRegler('cascade', 'choix', 'soumettre', 'merPiratesSommation');
    get().jetValider('cascade');
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([{ sorte: 'sansObjet', nom: 'La Dent de Manann', raison: { motif: 'pillageSansCargaison' } }]);
  });

  it('tribut REFUSÉ → un ABORDAGE RÉEL s’ouvre (deux coques, ennemis présents), annoncé au journal avant le combat', () => {
    // Navire hostile de l'événement (cogue pirate) porté sur l'état naval → l'abordage se DÉRIVE (aucune
    // route authorée requise). Coque de campagne = `vessel.vehicleId` (barge — coque distincte de l'ennemi).
    set({
      vessel: { uid: 'navire-1', vehicleId: 'barge-fluviale', jauges: moralDeTest(), cargo: [] } as never,
      travelPlan: { interrupted: true, vehicle: coque('barge-fluviale'), sea: { lines: [], heading: 'est', weather: { vent: 'brise-fraiche', visibilite: 'degage' }, windFrom: 'ouest', boarding: { shipRef: 'cogue', crewRef: 'humain', chefRef: 'jaego-roth', count: 25, label: 'Cogue pirate' } } } as never,
    } as never);
    startCascade(get, set, { title: fixtureText('Cogue pirate'), purpose: 'test', steps: [hailStep()] });
    get().jetRegler('cascade', 'choix', 'soumettre', 'merPiratesSommation');
    get().jetValider('cascade');
    const crewBefore = get().vessel!.crew;
    get().jetRegler('cascade', 'choix', 'refuser', 'merPiratesTribut');
    get().jetValider('cascade');
    expect(get().vessel!.crew).toEqual(crewBefore); // refuser ne sacrifie aucun marin
    const battle = get().battle!;
    expect(battle).toBeTruthy();
    expect(battle.combatants.some((c) => c.camp === 'ennemis' && c.wounds.current > 0)).toBe(true);
    // Deux coques bord à bord : la cogue ennemie + la coque de campagne (ralliée au camp allié).
    expect(battle.combatants.filter((c) => c.creatureId === 'cogue').length).toBe(1);
    expect(battle.combatants.filter((c) => c.creatureId === 'barge-fluviale').length).toBe(1);
    // Le hail suspendu à sa DERNIÈRE étape n'a plus rien à jouer : il se FINALISE au lieu d'être parqué (#1014), et l'abordage
    // s'annonce au journal, avant le combat : rien n'attend sa fin.
    expect(get().suspendedCascades.map((c) => c.purpose)).toEqual([]);
    expect(get().journal).toContainEqual(entreeDeNarration(t('sv.boardingStart', { ship: 'Cogue pirate' })));
  });

  it('fuir → la poursuite porte le navire hostile posé par `openPirateHail`, à son M de conception sous le vent du jour (Cogue : M 5, MDG 54-58)', () => {
    set({ travelPlan: { interrupted: true, vehicle: coque('cogue'), sea: { lines: [], heading: 'est', weather: { vent: 'brise-fraiche', visibilite: 'degage' }, windFrom: 'ouest', boarding: { shipRef: 'cogue', crewRef: 'humain', count: 25, label: 'La Dent de Manann' } } } as never } as never);
    startCascade(get, set, { title: fixtureText('Cogue pirate'), purpose: 'test', steps: [hailStep()] });
    get().jetRegler('cascade', 'choix', 'fuir', 'merPiratesSommation');
    get().jetValider('cascade');
    expect(get().travelPlan!.sea!.crisis).toMatchObject({ kind: 'poursuite', label: 'La Dent de Manann', foeM: 6 });
  });

  it('fuir : le vent du jour porte le poursuivant comme sa proie, un même navire garde un même M (MDG 65 l.64 ; MDG 63 l.112-122)', () => {
    const m = [];
    for (const [windFrom, vent] of [['ouest', 'brise-fraiche'], ['est', 'brise-fraiche'], ['nord', 'calme-plat']] as const) {
      set({ travelPlan: { interrupted: true, vehicle: coque('cogue'), sea: { lines: [], heading: 'est', weather: { vent, visibilite: 'degage' }, windFrom, boarding: { shipRef: 'cogue', crewRef: 'humain', count: 25, label: 'La Dent de Manann' } } } as never } as never);
      startCascade(get, set, { title: fixtureText('Cogue pirate'), purpose: 'test', steps: [hailStep()] });
      get().jetRegler('cascade', 'choix', 'fuir', 'merPiratesSommation');
      get().jetValider('cascade');
      const crise = get().travelPlan!.sea!.crisis;
      m.push(crise?.kind === 'poursuite' ? crise.foeM : undefined);
      expect(m[m.length - 1], `${vent} de l’${windFrom}`).toBe(effectiveSeaM(get).m ?? 1);
    }
    expect(m[0]).toBeGreaterThan(m[1]!);
  });

  it('fuir → le poursuivant navigue à la meilleure Voile de son chef et de son équipage, à défaut à la Voile maison (MDG 65 l.25)', () => {
    const voileDe = (id: string) => entreeDe('creatures', id, get().catalogue)?.skills?.find((s) => s.id === 'voile')?.value;
    expect(voileDe('humain')).toBeUndefined();
    const cas: [string | undefined, number | undefined][] = [['jaego-roth', voileDe('jaego-roth')], [undefined, voileSansProfil(get().catalogue)]];
    for (const [chefRef, attendu] of cas) {
      expect(attendu).toBeDefined();
      set({ travelPlan: { interrupted: true, vehicle: coque('cogue'), sea: { lines: [], heading: 'est', weather: { vent: 'brise-fraiche', visibilite: 'degage' }, windFrom: 'ouest', boarding: { shipRef: 'cogue', crewRef: 'humain', ...(chefRef ? { chefRef } : {}), count: 25, label: 'La Dent de Manann' } } } as never } as never);
      startCascade(get, set, { title: fixtureText('Cogue pirate'), purpose: 'test', steps: [hailStep()] });
      get().jetRegler('cascade', 'choix', 'fuir', 'merPiratesSommation');
      get().jetValider('cascade');
      expect(get().travelPlan!.sea!.crisis).toMatchObject({ kind: 'poursuite', foeSkill: attendu });
    }
  });

  it('fuir sans navire hostile en vue : erreur nommée, jamais un pirate au nom inventé (#1906)', () => {
    set({ travelPlan: { interrupted: true, sea: { lines: [], heading: 'est', weather: { vent: 'brise-fraiche', visibilite: 'degage' }, windFrom: 'ouest' } } as never } as never);
    startCascade(get, set, { title: fixtureText('Cogue pirate'), purpose: 'test', steps: [hailStep()] });
    get().jetRegler('cascade', 'choix', 'fuir', 'merPiratesSommation');
    expect(() => get().jetValider('cascade')).toThrow(/navire hostile en vue.*merPiratesSommation/);
  });

  it('combattre d’emblée → même abordage dérivé (deux coques, ennemis présents)', () => {
    set({
      vessel: { uid: 'navire-1', vehicleId: 'barge-fluviale', jauges: moralDeTest(), cargo: [] } as never,
      travelPlan: { interrupted: true, vehicle: coque('barge-fluviale'), sea: { lines: [], heading: 'est', weather: { vent: 'brise-fraiche', visibilite: 'degage' }, windFrom: 'ouest', boarding: { shipRef: 'cogue', crewRef: 'humain', chefRef: 'jaego-roth', count: 25, label: 'Cogue pirate' } } } as never,
    } as never);
    startCascade(get, set, { title: fixtureText('Cogue pirate'), purpose: 'test', steps: [hailStep()] });
    get().jetRegler('cascade', 'choix', 'combattre', 'merPiratesSommation');
    get().jetValider('cascade');
    const battle = get().battle!;
    expect(battle).toBeTruthy();
    expect(battle.combatants.filter((c) => c.creatureId === 'cogue').length).toBe(1);
    expect(battle.combatants.filter((c) => c.creatureId === 'barge-fluviale').length).toBe(1);
  });

  it('combattre sans navire hostile en vue : erreur nommée, aucun abordage inventé (#6861)', () => {
    set({
      worldMap: null, scene: null, battle: null,
      travelPlan: { interrupted: true, sea: { lines: [] } } as never, // pas de `boarding` dérivable
      journal: [],
    } as never);
    startCascade(get, set, { title: fixtureText('Cogue pirate'), purpose: 'test', steps: [hailStep()] });
    get().jetRegler('cascade', 'choix', 'combattre', 'merPiratesSommation');
    expect(() => get().jetValider('cascade')).toThrow(/navire hostile en vue.*abordage/);
    expect(get().battle).toBeNull();
  });
});
