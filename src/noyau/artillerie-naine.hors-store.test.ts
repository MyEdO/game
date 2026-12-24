/** La portée d'une pièce, l'Incident de Tir d'une arme et celui d'une bordée. LDB 62 l.198-206 ; DPG 27 l.9-18 ;
 *  MDG 12 l.410-424, l.464 ; MDG 14 l.39, l.128 */
import { beforeEach, describe, expect, it } from 'vitest';
import type { AttackResult, JetDePiece } from '../engine/combat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deFixe } from '../engine/dice.testkit';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { hydratePoste } from '../engine/items';
import { weaponLoaded } from '../engine/weaponLoad';
import { dataLabel } from '../data/schemas/dataLabel';
import type { AuthoredShipPoste, Combatant, ShipPoste, Weapon } from '../engine/types';
import { resolveVolley } from '../engine/volley';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, type PoseDe } from './cascade.testkit';
import { advanceTurn, applyAttackResult, firedAttackBlock, jouerLesTirsDeBordee, runEnemyAI } from './combatFlow';
import { seedBattleRng } from './battleRng';
import { chooseEnemyAction } from './monde/ai';
import { emptyScene } from './monde/scene';
import { serveChef } from './monde/shipPostes';
import { capEnCombat } from './planDeNavire';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { currentTargetingMode } from './targetingModes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); seedBattleRng(7); });
const g = () => banc.getState();
const de = (id: string): Combatant => g().battle!.combatants.find((c) => c.id === id)!;
const perdues = (id: string): number => de(id).wounds.max - de(id).wounds.current;
const pieces = (id = 'nef'): ShipPoste[] => de(id).postes!;

/** Le long boulet : dix fois la Portée de la pièce. */
const LONG_BOULET = 'long-boulet';
/** Une Qualité d'arme et une Qualité de munition, chacune à sa table. */
const ENRAYAGE = 'enrayage';
const FUSEE = 'fusee-capricieuse';
const SOURCE = { book: 'livre-de-base', page: 1 };
const rangee = (id: string, reste: object) => ({ id, min: 1, max: 10, label: id, source: SOURCE, ...reste });
const qualite = (id: string, incidentDeTir: object) => ({ id, type: 'qualities', label: id, polarite: 'defaut', subType: 'arme', source: SOURCE, capabilities: { incidentDeTir } });

/** Le catalogue du banc et ses fixtures : deux Qualités à table propre, le long boulet et le boulet à fusée. */
function avecLesFixtures(cat: Catalogue): Catalogue {
  const livre = livreDe(cat);
  const boulet = livre['trappings.json']!.find((t) => t.id === 'boulet-et-poudre')!;
  return catalogueDeTest({
    ...livre,
    'trappings.json': [...livre['trappings.json']!,
      { ...boulet, id: LONG_BOULET, label: 'Long boulet', ammoRangeMod: { mult: 10 } },
      { ...boulet, id: 'boulet-a-fusee', label: 'Boulet à fusée', qualities: [{ id: FUSEE }] }] as never,
    'siege-engines.json': livre['siege-engines.json']!.map((e) => (e.id === 'canon-breaker' ? { ...e, munitions: [...e.munitions!, LONG_BOULET, 'boulet-a-fusee'] }
      : e.id === 'pierrier-eer' ? { ...e, qualities: [...e.qualities!, { id: 'artillerie-naine' }] } : e)) as never,
    'qualities.json': [...livre['qualities.json']!,
      qualite(ENRAYAGE, { jets: [55], table: { die: { n: 1, sides: 10 }, entries: [rangee('enrayee', { indisponible: { n: 1, sides: 6 } })] } }),
      qualite(FUSEE, { jets: 'doubles', table: { die: { n: 1, sides: 10 }, entries: [rangee('fusee', { explosion: { dr: 3 } })] } })] as never,
  });
}

const marin = (id: string, over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, kind: 'heros', pos: { x: 5, y: 5 }, characteristics: { 'capacite-de-tir': 40, endurance: 30, force: 30 }, wounds: blessuresDeBase(60),
  skills: [{ id: 'projectiles', spec: 'ingenierie', characteristic: 'capacite-de-tir', advances: 30 }, { id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 60 }] as never, ...over,
});
const coque = (id: string, over: Partial<Combatant>): Combatant => combattantDeTest({
  id, label: id, bodyShape: 'vehicule', creatureId: 'cogue', wounds: blessuresDeBase(400), characteristics: { endurance: 40 }, ...over,
});
const breaker = (over: Partial<AuthoredShipPoste> = {}): AuthoredShipPoste => ({
  engin: { id: 'canon-breaker' }, side: 'tribord', crewIds: ['chef', 'aide'], ammo: { 'boulet-et-poudre': 5, 'mitraille-et-poudre': 5 }, ...over,
} as AuthoredShipPoste);

interface Monture { postes: AuthoredShipPoste[]; cases: number; metres?: number; equipage?: string[]; camp?: 'heros' | 'ennemi' }
/** La nef et ses pièces au travers d'une cible à `cases` cases de `metres` mètres. */
function monter({ postes, cases, metres = 2, equipage = ['chef', 'aide', 'mousse'], camp = 'heros' }: Monture): void {
  const cat = g().catalogue;
  const marins = equipage.map((id) => marin(id, { kind: camp }));
  const nef = coque('nef', { kind: camp, crewIds: equipage, pos: { x: 5, y: 5 }, postes: postes.map((p, i) => hydratePoste(p, `nef-poste-${i}`, cat)) });
  const cible = coque('cible', { kind: camp === 'heros' ? 'ennemi' : 'heros', pos: { x: 5 + cases, y: 5 }, crewIds: ['vigie'] });
  const vigie = marin('vigie', { kind: cible.kind, pos: cible.pos });
  for (const poste of nef.postes!) { const chef = marins.find((m) => m.id === poste.crewIds?.[0]); if (chef) serveChef(chef, poste, cat); }
  banc.setState({
    scene: { ...emptyScene('mer', 120, 12), metresPerTile: metres }, party: [], facing: { nef: 'N', cible: 'N' }, refus: null, pendingCascade: null, suspendedCascades: [], pendingShipBattery: null,
    battle: { combatants: [nef, ...marins, cible, vigie], order: ['nef', 'cible'], turn: 0, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: false, action: 'bordee' } as never,
  });
}
const survolRefuse = (): unknown => currentTargetingMode(banc.getState).affordance?.(banc.getState, de('nef'), de('cible'));
const refusDuGeste = () => { banc.setState({ refus: null }); g().ouvrirLaBordee('nef', 'cible'); const r = g().refus?.raison ?? null; banc.setState({ pendingShipBattery: null }); return r; };

/** Le tir du chef de pièce, raté ou non sur `jet`, par la couture du coup. */
function tirer(jet: number, success = false): Weapon {
  const chef = de('chef');
  const arme = chef.weapons.find((w) => w.uid === pieces()[0].item.uid)!;
  const res = { hit: false, attackerRoll: jet, netSL: -3, location: null, damage: 0, woundsLost: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST, attackerDetail: { roll: jet, success, sl: -3 } } as unknown as AttackResult;
  applyAttackResult(banc.getState, banc.setState, chef, de('cible'), arme, res);
  return arme;
}
/** Les coups que le chef a portés à la cible. */
const tirs = (): number => g().battle!.log.filter((l) => l.entree.sorte === 'coup' && l.actorId === 'chef' && l.targetId === 'cible').length;
/** Les dés posés par genre d'étape et par table. */
const poses = (parTable: Record<string, number>, parGenre: Record<string, number> = {}): PoseDe => (e) =>
  (e.table && !e.table.result ? parTable[e.table.tableId] ?? 50 : e.de && !e.de.result ? parGenre[e.kind] ?? 1 : undefined);
const TABLE = 'incidentDeTir:artillerie-naine';
const incident = (die: number, rounds = 1): PoseDe => poses({ [TABLE]: die }, { toucheDeMaladresse: rounds });
const joues = (poser: PoseDe): string[] => draineEtapes(banc.getState, 40, poser).map((e) => e.table?.tableId ?? e.kind);
/** Passe au Round suivant, la pause de son début refermée. */
function roundSuivant(): void {
  const battle = g().battle!;
  banc.setState({ battle: { ...battle, turn: battle.order.length - 1 } });
  advanceTurn(banc.getState, banc.setState);
  g().fenetreValider('debutDuRound');
}
const refusDuChef = () => firedAttackBlock(banc.getState, de('chef'), de('cible'), pieces()[0].item.uid);

describe('portée d’une pièce : celle de la munition qu’elle porte (LDB 62 l.198-206 ; MDG 12 l.410-424)', () => {
  const servie = { postes: [breaker({ selectedAmmo: { id: 'mitraille-et-poudre' } })] };
  const abstraite = (postes: AuthoredShipPoste[], metres: number) => ({ postes: postes.map((p) => ({ ...p, crewIds: [] })), metres });

  it.each([
    ['servie', { ...servie, metres: 2 }],
    ['à l’équipage abstrait', abstraite(servie.postes, 4)],
  ])('mitraille, pièce %s : 44 m portent, 48 m se refusent à l’offre, au geste et à l’IA', (_cas, monture) => {
    monter({ ...monture, cases: 44 / monture.metres });
    expect([survolRefuse(), refusDuGeste()]).toEqual([expect.objectContaining({ kind: 'ok' }), null]);
    monter({ ...monture, cases: 48 / monture.metres });
    expect([survolRefuse(), refusDuGeste(), g().tirerLaBordee('nef', 'cible')])
      .toEqual([{ kind: 'invalid', reason: 'range' }, { motif: 'bordeeHorsPortee', navire: 'nef' }, false]);
    monter({ ...monture, postes: monture.postes.map((p) => ({ ...p, selectedAmmo: { id: 'boulet-et-poudre' } })) as AuthoredShipPoste[], cases: 48 / monture.metres });
    expect([refusDuGeste(), g().tirerLaBordee('nef', 'cible')], 'le boulet y porte').toEqual([null, true]);
  });

  it('une munition à Portée ×10 tire à 900 m, où le boulet se refuse', () => {
    banc.recomposer(avecLesFixtures(g().catalogue));
    const a900m = (id: string) => { monter({ postes: [breaker({ ammo: { [id]: 5 }, selectedAmmo: { id } })], cases: 90, metres: 10 }); return refusDuGeste(); };
    expect([a900m(LONG_BOULET), a900m('boulet-et-poudre')]).toEqual([null, { motif: 'bordeeHorsPortee', navire: 'nef' }]);
  });

  it('dans la volée, la pièce hors de sa bande ne tire pas et ne se décharge pas', () => {
    monter({ postes: [breaker(), breaker({ crewIds: ['mousse'], selectedAmmo: { id: 'mitraille-et-poudre' } })], cases: 30 });
    expect(g().tirerLaBordee('nef', 'cible')).toBe(true);
    expect(pieces().map((p) => p.loaded)).toEqual([false, true]);
  });

  it('l’IA de la coque fait feu dans la bande du joueur, et approche au-delà', () => {
    const tour = (cases: number) => { monter({ postes: [breaker()], cases, camp: 'ennemi' }); runEnemyAI(banc.getState, banc.setState, 'nef'); return { chargee: pieces()[0].loaded, cap: capEnCombat(g(), 'nef') }; };
    expect(tour(89), '178 m : bande Extrême').toEqual({ chargee: false, cap: 'N' });
    expect(tour(91), '182 m : au-delà, elle vire vers la cible').toEqual({ chargee: true, cap: 'E' });
  });
});

describe('canon Breaker : l’Incident de Tir de l’artillerie naine (DPG 27 l.9-18)', () => {
  beforeEach(() => monter({ postes: [breaker()], cases: 30 }));

  it('raté sur 33, il tire sur sa table ; raté sur 34 ou réussi sur 33, rien', () => {
    tirer(34); expect(joues(incident(1))).toEqual([]);
    monter({ postes: [breaker()], cases: 30 });
    tirer(33, true); expect(joues(incident(1))).toEqual([]);
    monter({ postes: [breaker()], cases: 30 });
    tirer(33); expect(joues(incident(1))).toEqual([TABLE, 'toucheDeMaladresse']);
    expect(g().battle!.log.map((l) => l.entree), 'le journal renvoie à la Qualité qui porte la table').toContainEqual(expect.objectContaining({ sorte: 'donnee', cible: { category: 'qualities', id: 'artillerie-naine' }, detail: expect.objectContaining({ nature: 'maladresse', jet: 1 }) }));
  });

  it('01-45, deux Rounds : le refus les dit, ni recharge ni tir de l’IA ; au 3e Round, la pièce est chargée', () => {
    tirer(33); joues(incident(45, 2));
    const refus = (rounds: number) => ({ motif: 'armeIndisponible', qui: 'chef', arme: dataLabel('Canon Breaker'), rounds });
    const ia = () => chooseEnemyAction({ enemy: de('chef'), heroes: [de('cible')], combatants: g().battle!.combatants, scene: g().scene!, speed: 0, spells: [], env: {}, catalogue: g().catalogue } as never).kind;
    expect([refusDuChef(), refusDuGeste(), g().tirerLaBordee('nef', 'cible'), perdues('chef')]).toEqual([refus(2), { ...refus(2), qui: 'nef' }, false, 0]);
    expect(['tir', 'recharger', 'rechargement'], 'l’IA ne tire ni ne recharge').not.toContain(ia());
    roundSuivant();
    expect(refusDuChef()).toEqual(refus(1));
    g().rechargerLArme(pieces()[0].item.uid);
    expect(refusDuChef(), 'elle ne se recharge pas').toEqual(refus(1));
    roundSuivant();
    expect([refusDuChef(), pieces()[0].loaded, pieces()[0].indisponible]).toEqual([null, true, undefined]);
  });

  it('au dernier Round, la pièce sans servant ni équipage reste vide', () => {
    tirer(33); joues(incident(45, 1));
    for (const id of ['chef', 'aide', 'mousse']) de(id).dead = true;
    roundSuivant();
    expect([pieces()[0].loaded, pieces()[0].indisponible]).toEqual([false, undefined]);
  });

  it('86-00, équipe de deux : chacun prend 12 + 9 (Dévastatrice), moins son BE, à sa Localisation ; la pièce est détruite', () => {
    tirer(33);
    expect(joues(incident(86)).filter((t) => t !== TABLE)).toHaveLength(2);
    expect([perdues('chef'), perdues('aide'), perdues('mousse'), !!pieces()[0].item.destroyed]).toEqual([18, 18, 0, true]);
  });

  describe('46-85, long feu : un d100 au début du Round suivant', () => {
    const etapes = (poser: PoseDe) => draineEtapes(banc.getState, 40, poser);
    /** Les Blessures que la cible et la munition perdent au Round suivant, le d100 tombé sur `die`. */
    const auRoundSuivant = (die: number) => {
      const boulets = () => pieces()[0].ammo!.find((a) => a.trappingId === 'boulet-et-poudre')!.qty;
      const reste = boulets();
      roundSuivant();
      const jouees = etapes(poses({}, { coupEnRetard: die })).map((e) => e.kind);
      return { jouees, munition: reste! - boulets()!, tirs: tirs() };
    };

    it('50 : le coup part, sans munition ni Action de plus ; la pièce est à recharger', () => {
      tirer(33); joues(incident(46, 3));
      const avant = tirs();
      const r = auRoundSuivant(50);
      expect(r).toEqual({ jouees: expect.arrayContaining(['coupEnRetard']), munition: 0, tirs: avant + 1 });
      expect([refusDuChef()?.motif, g().battle!.acted]).toEqual(['armeARecharger', false]);
    });

    it('51 : il ne part pas, et la pièce garde ses Rounds', () => {
      tirer(33); joues(incident(85, 3));
      const avant = tirs();
      expect(auRoundSuivant(51).tirs).toBe(avant);
      expect(refusDuChef()).toMatchObject({ motif: 'armeIndisponible', rounds: 2 });
    });

    it('la cible hors de combat entre-temps : le coup est perdu', () => {
      const autre = coque('autre', { kind: 'ennemi', pos: { x: 60, y: 9 }, crewIds: [] });
      banc.setState({ battle: { ...g().battle!, combatants: [...g().battle!.combatants, autre, marin('gabier', { kind: 'ennemi', pos: autre.pos })], order: [...g().battle!.order, 'autre'] } });
      tirer(33); joues(incident(46, 3));
      const avant = tirs();
      de('cible').wounds.current = 0; de('cible').dead = true;
      const r = auRoundSuivant(1);
      expect([r.jouees, r.tirs, refusDuChef()?.motif]).toEqual([['coupEnRetard'], avant, 'armeARecharger']);
    });
  });
});

describe('bordée ratée : chaque pièce lit son Incident sur son d100 (MDG 14 l.128)', () => {
  /** La volée ratée des pièces de la nef, leurs d100 à `jets`. */
  function volee(jets: number[], merScale = false): boolean {
    const nef = de('nef');
    const tirs = nef.postes!.flatMap((p, i) => resolveVolley(nef, [p], -2, false, nef.crewIds!.map(de), deFixe(jets[i]), { merScale }, g().catalogue))
      .map((s) => ({ tireurId: s.tireur.id, weapon: s.weapon, jet: s.jet satisfies JetDePiece }));
    return jouerLesTirsDeBordee(banc.getState, banc.setState, { targetId: 'cible', actedAvant: false, tirs });
  }

  it('deux pièces, 33 et 34 : la première seule', () => {
    monter({ postes: [breaker(), breaker({ crewIds: ['mousse'] })], cases: 30 });
    volee([33, 34]); joues(incident(1, 2));
    expect(pieces().map((p) => p.indisponible?.rounds)).toEqual([2, undefined]);
  });

  it('une bordée réussie sur 33 n’en a aucun', () => {
    monter({ postes: [breaker()], cases: 30 });
    const nef = de('nef');
    const [s] = resolveVolley(nef, nef.postes!, 2, true, nef.crewIds!.map(de), deFixe(33), {}, g().catalogue);
    jouerLesTirsDeBordee(banc.getState, banc.setState, { targetId: 'cible', actedAvant: false, tirs: [{ tireurId: s.tireur.id, weapon: s.weapon, jet: s.jet }] });
    expect(joues(incident(1))).not.toContain(TABLE);
  });

  it('équipage abstrait : l’explosion touche l’équipage exposé jusqu’à l’effectif de la pièce, et la détruit', () => {
    monter({ postes: [breaker({ crewIds: [] })], cases: 15, metres: 4 });
    volee([33], true); joues(incident(100));
    expect([perdues('chef'), perdues('aide'), perdues('mousse'), !!pieces()[0].item.destroyed]).toEqual([18, 18, 0, true]);
  });

  it('équipage abstrait : un long feu refait le Test d’attaque du même tireur', () => {
    monter({ postes: [breaker({ crewIds: [] })], cases: 15, metres: 4 });
    for (const id of ['chef', 'aide', 'mousse']) de(id).pos = undefined; // passagers de leur navire
    volee([33], true); joues(incident(46, 3));
    const avant = tirs();
    roundSuivant(); joues(poses({}, { coupEnRetard: 1 }));
    expect([tirs() - avant, pieces()[0].indisponible, pieces()[0].loaded]).toEqual([1, undefined, false]);
  });

  it('canon de MDG au cœur 4e : raté sur 44, l’arme explose sur son équipe ; sur 33, ni Incident ni Oups', () => {
    const canon = { ...breaker(), engin: { id: 'canon-petit' } } as AuthoredShipPoste;
    monter({ postes: [canon], cases: 20 });
    volee([33]); expect(joues(poses({}))).toEqual([]);
    expect([perdues('chef'), !!pieces()[0].item.destroyed]).toEqual([0, false]);
    monter({ postes: [canon], cases: 20 });
    volee([44]); expect(joues(poses({}))).toEqual([]);
    expect([perdues('chef'), perdues('aide'), !!pieces()[0].item.destroyed], '10 + DR 4 − BE 3').toEqual([11, 11, true]);
  });

  it('deux pièces ratées : l’une après l’autre, la partie rechargée au milieu de la première grappe', () => {
    monter({ postes: [breaker(), breaker({ crewIds: ['mousse'] })], cases: 30 });
    expect(volee([33, 55])).toBe(true);
    draineEtapes(banc.getState, 1, incident(1, 3));
    const texte = sauverLeBanc(banc);
    banc = ouvrirLeBanc();
    chargerSurLeBanc(banc, texte);
    expect(joues(incident(1, 3)).filter((t) => t === TABLE), 'la grappe de la seconde').toHaveLength(1);
    expect(pieces().map((p) => p.indisponible?.rounds)).toEqual([3, 3]);
  });
});

describe('une arme nomme son Incident de Tir, et sa munition l’emporte (DPG 27 l.11)', () => {
  beforeEach(() => banc.recomposer(avecLesFixtures(g().catalogue)));

  it('une arbalète à table propre, sans poudre : raté sur 55, elle s’enraye ; raté sur 44, le Tableau des Oups !', () => {
    const arbalete: Weapon = { uid: 'arbalete', label: 'Arbalète', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, reload: 0, qualities: [{ id: ENRAYAGE }] } as unknown as Weapon;
    const jouer = (jet: number) => {
      monter({ postes: [], cases: 10 });
      const chef = de('chef'); chef.weapons = [{ ...arbalete }];
      const res = { hit: false, attackerRoll: jet, netSL: -3, location: null, damage: 0, woundsLost: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST, attackerDetail: { roll: jet, success: false, sl: -3 } } as unknown as AttackResult;
      applyAttackResult(banc.getState, banc.setState, chef, de('cible'), chef.weapons[0], res);
      return joues(poses({}, { toucheDeMaladresse: 4 }))[0];
    };
    expect([jouer(44), jouer(55)]).toEqual(['oups', `incidentDeTir:${ENRAYAGE}`]);
    expect(firedAttackBlock(banc.getState, de('chef'), de('cible'), 'arbalete')).toMatchObject({ motif: 'armeIndisponible', rounds: 4 });
    expect(weaponLoaded(de('chef'), de('chef').weapons[0]), 'sans Recharge, elle n’est pas prête pour autant').toBe(false);
  });

  it('une pièce sans « Arme d’équipe » : l’explosion sur l’équipe touche ses servants', () => {
    monter({ postes: [{ ...breaker(), engin: { id: 'pierrier-eer' } } as AuthoredShipPoste], cases: 20 });
    tirer(33); joues(incident(100));
    expect([perdues('chef') > 0, perdues('aide') > 0, perdues('mousse')]).toEqual([true, true, 0]);
  });

  it('le boulet à fusée du Breaker : la table de la munition, non celle de la pièce', () => {
    monter({ postes: [breaker({ ammo: { 'boulet-a-fusee': 5 }, selectedAmmo: { id: 'boulet-a-fusee' } })], cases: 30 });
    const nef = de('nef');
    const [s] = resolveVolley(nef, nef.postes!, -2, false, nef.crewIds!.map(de), deFixe(33), {}, g().catalogue);
    jouerLesTirsDeBordee(banc.getState, banc.setState, { targetId: 'cible', actedAvant: false, tirs: [{ tireurId: s.tireur.id, weapon: s.weapon, jet: s.jet }] });
    expect(joues(poses({}))).toEqual([`incidentDeTir:${FUSEE}`]);
    expect([perdues('chef'), perdues('aide')], '12 + DR 3 − BE 3').toEqual([12, 12]);
  });
});
