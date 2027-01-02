/**
 * La poursuite d'un camp qui fuit le combat (MyEdO/game#511) : le dernier héros sorti, les adversaires qui le peuvent
 * le pourchassent ; semés, le combat est fui ; rattrapés, les fuyards y rentrent. Le dernier adversaire sorti, le groupe
 * choisit de le poursuivre ou de le laisser partir. LDB 15 l.88-108 ; AA 83 l.113-123 ; CRB 032 l.118-126
 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { fixtureText } from '../i18n/fixtureText';
import { poserLEtat } from '../engine/poseDesEtats';
import { sortirDeLaRencontre } from '../engine/conditions';
import { engage as engager } from '../engine/engagement';
import { setCadence } from '../engine/cadence';
import type { RuptureDeCombat, VerdictDePoursuite } from '../engine/pursuit';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { deAuDR, draineCascade, draineEtapes, naitreDOffice } from './cascade.testkit';
import { refusDeQuitterLeCombat } from './combat/sortieDuCombat';
import { tickCombatAuto } from './combatAuto';
import { advanceTurn } from './combat/passageDuTour';
import { checkBattleOver } from './combat/finDeCombat';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { engage } from './creation/engagement.testkit';
import { inBattleId } from './monde/combatants';
import { mouvementDeCourse, mouvementPar } from './coureurs';
import { adversaireDeCourse } from './pursuit.testkit';
import { distanceDeCombat } from './monde/lineOfSight';
import type { CascadeStep } from './pendings/cascade';
import type { IssueDuCoupDeFuite } from './pendings/gels';
import { courseEnPointsOf } from './etapesDeLaPoursuite';
import { courseDObstaclesOf } from './poursuiteParObstacles';
import { avecLesValeursDeLaPoursuite } from './pursuit.testkit';
import { pursuitOf, startGroundPursuit } from './pursuitFlow';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { startDisengage } from './rompreLeContact';
import { etapeTenue } from './rompreLeContact.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

const combattant = (banc: Banc, id: string): Combatant => inBattleId(banc.getState().battle, id)!;
const ennemis = (banc: Banc): Combatant[] => banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis');

/** `heros` au bord ouest du plateau, chacun sur sa case, face aux trois Mutants de la scène de banc. */
function rencontre(heros: string[], catalogue = catalogueDuBanc(SANS_DEROUTE)): Banc {
  const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue, etat: { tailleDuGroupe: heros.length } });
  banc.getState().lancerLaScene(testScene());
  naitreDOffice(banc.getState);
  for (const id of heros) banc.getState().recruterLeHeros(engage(id, undefined, catalogue));
  banc.getState().lancerLeCombat('enc-mutants');
  heros.forEach((id, i) => { combattant(banc, id).pos = { x: 0, y: 4 + 2 * i }; });
  return banc;
}

/** Chaque héros quitte le combat à son tour, sur la `rupture` de ce tour. */
function fuir(banc: Banc, heros: string[], rupture?: RuptureDeCombat): void {
  for (const id of heros) {
    donnerUnTourNeuf(banc, id);
    banc.setState({ pendingCascade: null, suspendedCascades: [], pendingRoundStart: false, battle: { ...banc.getState().battle!, rupture } } as never);
    banc.getState().quitterLeCombat();
  }
}

const poursuite = (banc: Banc) => pursuitOf(banc.getState());

/** Mène la poursuite jusqu'à sa fin : `distance` avant chaque manche, `choix` aux fenêtres de décision. */
function courir(banc: Banc, distance: number, choix = 'affronter'): void {
  const { chargeUtile, ...seq } = banc.getState().sequence as never as { chargeUtile: object };
  banc.setState({ sequence: { ...seq, chargeUtile: { ...chargeUtile, distance } } } as never);
  draineCascade(banc.getState, 200, undefined, (etape) => etape.options?.find((o) => o.key === choix)?.key ?? etape.options?.[0]?.key as never);
}

describe('fuir un combat ouvre une poursuite', () => {
  it('les fuyards contre les adversaires debout qui le peuvent, à leur écart sur le plateau', () => {
    const banc = rencontre(['h1', 'h2']);
    const [brise, immobile, coureur] = ennemis(banc);
    poserLEtat(brise, COND.brise, 1, banc.getState().catalogue);
    immobile.movement = 0;
    fuir(banc, ['h1']);
    expect(poursuite(banc), 'un héros encore au combat : aucune poursuite').toBeNull();
    fuir(banc, ['h2']);
    expect(poursuite(banc)).toMatchObject({ fuyards: [{ id: 'h1' }, { id: 'h2' }], poursuivants: [{ id: coureur.id }] });
    expect(poursuite(banc)!.distance).toBeGreaterThanOrEqual(1);
    expect(poursuite(banc)!.distance).toBeLessThanOrEqual(8);
    expect(banc.getState().battle!.over).toBeNull();
  });

  it.each([
    [{ voie: 'avantage', depense: 2 }, 2], [{ voie: 'esquive' }, 1], [{ voie: 'fuite', sansCoup: false }, 3], [{ voie: 'fuite', sansCoup: true }, 1],
  ] as const)('la rupture du tour %j donne l’avance %i de la table : AA 83 l.118-123', (rupture, avance) => {
    const banc = rencontre(['h1']);
    fuir(banc, ['h1'], rupture);
    expect(poursuite(banc)!.distance).toBe(avance);
  });

  it.each([[{ auPlusPres: 6 }, 6], [{ auPlusLoin: 1 }, 1]] as const)('l’écart du plateau se borne à %j (LDB 15 l.90)', (bornes, distance) => {
    const cat = avecLesValeursDeLaPoursuite(catalogueDuBanc(SANS_DEROUTE), bornes);
    const [neutre, borne] = [rencontre(['h1']), rencontre(['h1'], cat)];
    for (const banc of [neutre, borne]) fuir(banc, ['h1']);
    expect([poursuite(neutre)!.distance === distance, poursuite(borne)!.distance]).toEqual([false, distance]);
  });

  it('une poursuite déjà ouverte attend sous le combat : le fuir le clôt, et elle reste seule en cours (#4123)', () => {
    const banc = rencontre(['h1']);
    startGroundPursuit(banc.getState, banc.setState, { partyRole: 'fleeing', distance: 4, skill: 'athletisme', foes: [{ id: 'gobelin' }] });
    const attend = banc.getState().sequence;
    expect(attend, 'prémisse : une poursuite est ouverte').not.toBeNull();
    fuir(banc, ['h1']);
    draineCascade(banc.getState);
    expect(banc.getState().battle?.over?.groupe).toBe('fuite');
    expect(banc.getState().sequence).toEqual(attend);
  });

  it('semés, le combat est fui, sans autre poursuite', () => {
    const banc = rencontre(['h1', 'h2']);
    fuir(banc, ['h1', 'h2']);
    courir(banc, 60);
    expect(poursuite(banc)).toBeNull();
    expect(banc.getState().battle).toMatchObject({ over: { groupe: 'fuite' }, semes: ['h1', 'h2'] });
  });

  it('rattrapés, ils rentrent dans le même combat, un poursuivant à leur contact', () => {
    const banc = rencontre(['h1', 'h2']);
    fuir(banc, ['h1', 'h2']);
    courir(banc, -60);
    const { battle, scene } = banc.getState();
    expect(poursuite(banc)).toBeNull();
    expect(battle!.over).toBeNull();
    for (const id of ['h1', 'h2']) expect(combattant(banc, id)).toMatchObject({ outOfRencontre: false, exitReason: undefined });
    expect(battle!.bandes!.groupe, 'la bande du groupe est dissoute').toBeUndefined();
    expect(ennemis(banc).map((e) => distanceDeCombat(scene, e, combattant(banc, 'h1'))).sort()[0]).toBe(1);
    expect(battle!.order[battle!.turn], 'le tour passe').not.toBe('h2');
  });

  it.each([['4e', catalogueDuBanc(SANS_DEROUTE)], ['5e', catalogueDuJeu5e()]] as const)('passée en Auto-combat, la poursuite va seule à son issue, manche après manche (%s)', (_edition, catalogue) => {
    const banc = rencontre(['h1', 'h2'], catalogue);
    for (const e of ennemis(banc)) e.movement = 4;
    mettreEnFuite(banc, ['h1', 'h2'].map((id) => combattant(banc, id)), 0);
    expect(banc.getState().sequence, 'la poursuite est ouverte').not.toBeNull();
    setCadence('auto');
    tickCombatAuto(banc.getState, banc.setState);
    banc.jusquA((s) => !s.sequence, 200);
    expect(banc.getState().sequence).toBeNull();
  });

  it('un volontaire s’arrête : il rentre seul face à qui s’arrête, ou sème les siens', () => {
    const banc = rencontre(['h1', 'h2']);
    fuir(banc, ['h1', 'h2']);
    courir(banc, 0, 'laisser:h2');
    const { battle } = banc.getState();
    if (combattant(banc, 'h1').outOfRencontre) {
      expect(battle!.semes).toEqual(['h1']);
      expect(ennemis(banc).filter((e) => e.exitReason === 'poursuite').length).toBe(ennemis(banc).length - 1);
    }
    expect(combattant(banc, 'h2').outOfRencontre).toBe(false);
    expect(battle!.over).toBeNull();
  });
});

/** Les `fuyards` de `banc` au bord du plateau en colonne `x`, tous sortis en fuyant : le combat juge l'issue. */
function mettreEnFuite(banc: Banc, fuyards = ennemis(banc), x = 15): void {
  banc.setState({ pendingCascade: null, suspendedCascades: [], pendingRoundStart: false } as never);
  for (const [i, e] of fuyards.entries()) {
    e.pos = { x, y: 4 + 2 * i };
    sortirDeLaRencontre(e, 'fuite', null, [], banc.getState().catalogue);
  }
  checkBattleOver(banc.getState, banc.setState);
}
const choixOffert = (banc: Banc): CascadeStep | undefined => banc.getState().pendingCascade?.participants.find((e) => e.kind === 'poursuivreLesFuyards');
/** Joue la poursuite de `banc` : `choix` aux fenêtres de décision, `dr` le DR visé de chaque jet. */
const jouer = (banc: Banc, choix: readonly string[], dr: (etape: CascadeStep) => number = () => 0): CascadeStep[] =>
  draineEtapes(banc.getState, 200, (etape, rang) => (etape.table ? 1 : deAuDR(rang ?? etape, dr(etape))),
    (etape) => etape.options?.find((o) => choix.includes(o.key))?.key as never);

describe('partir debout n’est ni une perte ni une défaite (MyEdO/game#511)', () => {
  it('qui poursuit ailleurs ne compte pas à la déroute des siens', () => {
    const banc = rencontre(['h1', 'h2', 'h3'], catalogueDuBanc());
    const { battle, catalogue } = banc.getState();
    battle!.bandes = { groupe: { effectif: ['h1', 'h2', 'h3'], pertes: [] } };
    for (const id of ['h1', 'h2']) sortirDeLaRencontre(combattant(banc, id), 'poursuite', null, [], catalogue);
    checkBattleOver(banc.getState, banc.setState);
    expect(banc.getState().battle!.bandes!.groupe!.pertes).toEqual([]);
    expect(combattant(banc, 'h3').outOfRencontre).toBeFalsy();
  });

  it('les siens tombés, le combat est fui et non perdu', () => {
    const banc = rencontre(['h1', 'h2']);
    banc.setState({ pendingCascade: null, suspendedCascades: [], pendingRoundStart: false } as never);
    sortirDeLaRencontre(combattant(banc, 'h1'), 'poursuite', null, [], banc.getState().catalogue);
    combattant(banc, 'h2').dead = true;
    checkBattleOver(banc.getState, banc.setState);
    jouer(banc, []);
    expect(banc.getState().battle!.over?.groupe).toBe('fuite');
  });
});

describe('la Fuite du dernier adversaire laisse choisir le coup ou la course (AA 83 l.123)', () => {
  const fuite = (choix: IssueDuCoupDeFuite): Banc => {
    const banc = rencontre(['h1']);
    const [mutant, ...autres] = ennemis(banc);
    for (const e of autres) e.dead = true;
    combattant(banc, 'h1').pos = { x: 4, y: 4 };
    mutant.pos = { x: 3, y: 4 };
    engager(combattant(banc, 'h1'), mutant);
    banc.setState({ pendingCascade: null, suspendedCascades: [], pendingRoundStart: false } as never);
    donnerUnTourNeuf(banc, mutant.id, { acted: true });
    startDisengage(banc.getState, banc.setState, mutant);
    draineEtapes(banc.getState, 1, undefined, () => choix);
    return banc;
  };

  it('renoncer au coup laisse partir le fuyard, sa rupture sans coup', () => {
    const banc = fuite('poursuivre');
    expect(banc.getState().battle!.rupture).toEqual({ voie: 'fuite', sansCoup: true });
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('frapper ouvre le coup dans le dos', () => {
    expect(etapeTenue(fuite('frapper').getState(), 'coupDansLeDos')).toMatchObject({ actorId: 'h1' });
  });

  it('le laisser filer ne lui prend pas son avance (LDB 15 l.63)', () => {
    const banc = fuite('laisser');
    expect(banc.getState().battle!.rupture).toEqual({ voie: 'fuite', sansCoup: false });
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('une issue que la Marche ne laisse pas quitter à ce Tour n’offre pas la course', () => {
    const banc = rencontre(['h1']);
    const [mutant, ...autres] = ennemis(banc);
    for (const e of autres) e.dead = true;
    combattant(banc, 'h1').pos = { x: 8, y: 8 };
    mutant.pos = { x: 7, y: 8 };
    engager(combattant(banc, 'h1'), mutant);
    donnerUnTourNeuf(banc, mutant.id, { acted: true });
    startDisengage(banc.getState, banc.setState, mutant);
    expect(banc.getState().pendingCascade?.participants.find((e) => e.kind === 'frapperLesFuyards')?.options?.map((o) => o.key)).toEqual(['frapper', 'laisser']);
  });

  it('un compagnon encore debout n’offre pas la course', () => {
    const banc = rencontre(['h1']);
    const [mutant] = ennemis(banc);
    engager(combattant(banc, 'h1'), mutant);
    donnerUnTourNeuf(banc, mutant.id, { acted: true });
    startDisengage(banc.getState, banc.setState, mutant);
    expect(banc.getState().pendingCascade?.participants.find((e) => e.kind === 'frapperLesFuyards')?.options?.map((o) => o.key)).toEqual(['frapper', 'laisser']);
  });
});

describe('mettre l’adversaire en fuite offre sa poursuite', () => {
  it('laissés partir, le combat est gagné, sans autre offre', () => {
    const banc = rencontre(['h1', 'h2']);
    mettreEnFuite(banc);
    expect(choixOffert(banc)).toMatchObject({ defaultChoice: 'laisserPartir', options: [{ key: 'poursuivre' }, { key: 'laisserPartir' }] });
    expect(banc.getState().battle!.over).toBeNull();
    const etapes = jouer(banc, ['laisserPartir']);
    expect(etapes.filter((e) => e.kind === 'poursuivreLesFuyards')).toHaveLength(1);
    expect(banc.getState().battle).toMatchObject({ over: { groupe: 'victoire' }, semes: ennemis(banc).map((e) => e.id) });
  });

  it('à un héros corrompu, la voix propose de les laisser s’échapper contre 1 Point de Corruption, une fois par jour (LDB 19 l.99-101)', () => {
    const offerte = (corruption: number, catalogue = catalogueDuBanc(SANS_DEROUTE)) => {
      const banc = rencontre(['h1', 'h2'], catalogue);
      combattant(banc, 'h2').corruption = corruption;
      mettreEnFuite(banc);
      return banc;
    };
    const cles = (banc: Banc) => choixOffert(banc)?.options?.map((o) => o.key);
    const banc = offerte(3);
    expect([choixOffert(banc)?.actorId, cles(banc), cles(offerte(0))]).toEqual(['h2', ['poursuivre', 'laisserPartir', 'murmures'], ['poursuivre', 'laisserPartir']]);
    expect(cles(offerte(3, catalogueDuBanc({ ...SANS_DEROUTE, 'sombres-murmures': false })))).toEqual(['poursuivre', 'laisserPartir']);
    const [cede, tient] = ['murmures', 'laisserPartir'].map((choix) => {
      const joue = offerte(3);
      jouer(joue, [choix]);
      expect(joue.getState().battle).toMatchObject({ over: { groupe: 'victoire' }, semes: ennemis(joue).map((e) => e.id) });
      expect(combattant(joue, 'h2').premiersDuJour).toEqual(['sombres-murmures']);
      return combattant(joue, 'h2').corruption!;
    });
    expect(tient - cede).toBe(1);
  });

  it('la rencontre du tour garde ceux qui l’ont fuie, que son rapport rend au monde (MyEdO/game#7467)', () => {
    const banc = rencontre(['h1']);
    banc.setState({ tourDeCampagne: { numero: 1, trajets: {}, rencontres: [{ route: 'r', minute: 0, camps: [[], []], fait: 0 }] } } as never);
    mettreEnFuite(banc);
    jouer(banc, ['laisserPartir']);
    const [jouee] = banc.getState().tourDeCampagne!.rencontres;
    expect(jouee).toMatchObject({ enfuis: ennemis(banc).map((e) => e.id) });
  });

  it('poursuivis et rattrapés, ils rentrent dans le combat ; semant le groupe, ils le lui laissent', () => {
    for (const [distance, over] of [[-60, null], [60, 'victoire']] as const) {
      const banc = rencontre(['h1', 'h2']);
      mettreEnFuite(banc);
      draineEtapes(banc.getState, 1, undefined, () => 'poursuivre');
      expect(poursuite(banc)).toMatchObject({ poursuivants: [{ id: 'h1' }, { id: 'h2' }], fuyards: ennemis(banc).map((e) => ({ id: e.id })) });
      courir(banc, distance);
      expect([poursuite(banc), banc.getState().battle!.over?.groupe ?? null, ennemis(banc).every((e) => !!e.outOfRencontre)]).toEqual([null, over, over !== null]);
    }
  });

  it('sans héros capable de courir, le combat est gagné sans offre', () => {
    const banc = rencontre(['h1']);
    combattant(banc, 'h1').movement = 0;
    mettreEnFuite(banc);
    expect(choixOffert(banc)).toBeUndefined();
    jouer(banc, []);
    expect(banc.getState().battle!.over?.groupe).toBe('victoire');
  });
});

describe('le Mouvement du coureur hors d’un combat (LDB 15 l.92 ; CRB 032 l.81)', () => {
  const surPied = (): { banc: Banc; h: Combatant } => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    banc.getState().recruterLeHeros(engage('h1'));
    return { banc, h: banc.getState().party[0] };
  };

  it('en selle, celui de sa monture avec lui, sous Chevaucher ; à la nage, le sien', () => {
    const { banc, h } = surPied();
    const bete = { uid: 'b', nature: 'bete' as const, ownerId: h.id, location: { kind: 'avec-son-proprietaire' as const }, items: [], ref: { custom: { type: 'statblock' as const, label: fixtureText('Monture'), char: { force: 40, endurance: 40, M: 9 }, traits: [{ id: 'dresse-monture' as const }, { id: 'taille' as const, arg: 'grande' }] } } };
    banc.setState({ possessions: [bete] } as never);
    const s = banc.getState();
    expect([mouvementPar(s, h, 'athletisme'), mouvementDeCourse(s, h, 'fleeing', 'athletisme')]).toEqual(['chevaucher', 9]);
    expect([mouvementPar(s, h, 'natation'), mouvementDeCourse(s, h, 'fleeing', 'natation')]).toEqual(['natation', h.movement]);
  });

  it('à l’attelage, celui du véhicule du groupe en route', () => {
    const { banc, h } = surPied();
    const [vehicule] = collectionDuCatalogue('vehicles', banc.getState().catalogue).filter((v) => v.travel);
    banc.setState({ travelPlan: { mode: vehicule.id } } as never);
    expect(mouvementDeCourse(banc.getState(), h, 'fleeing', 'conduite-d-attelage')).toBe(vehicule.travel!.movement);
    expect(mouvementDeCourse(banc.getState(), adversaireDeCourse('x', 'x', 3), 'pursuing', 'conduite-d-attelage'), 'le poursuivant court à pied').toBe(3);
  });
});

describe('la rencontre où mène une poursuite de scène (LDB 15 l.94 ; CRB 032 l.118-126)', () => {
  /** La rencontre où mène `verdict`, un seul Mutant ayant couru : `foe-1`, Exténué et blessé en chemin. */
  function mener(verdict: Partial<VerdictDePoursuite>): Banc {
    const catalogue = catalogueDuJeu5e();
    const banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true, catalogue, etat: { tailleDuGroupe: 2 } });
    banc.getState().lancerLaScene(testScene());
    naitreDOffice(banc.getState);
    for (const id of ['h1', 'h2']) banc.getState().recruterLeHeros(engage(id, undefined, catalogue));
    const coureur = spawnEnemy({ ref: 'mutant' }, 'foe-1', undefined, sourceDeLaGraine, undefined, catalogue);
    poserLesBlessures(coureur, { ...coureur.wounds, current: coureur.wounds.current - 3 });
    poserLEtat(coureur, COND.extenue, 2, catalogue);
    banc.getState().lancerLeCombat('enc-mutants', undefined, { poursuite: { rejoints: false, fuyards: [], poursuivants: [], abandonnes: [], fiches: [coureur], ...verdict } });
    return banc;
  }

  it('le poursuivi parti sans les siens n’y est pas ; les rejoints y sont acculés', () => {
    const banc = mener({ rejoints: true, fuyards: ['h1'], poursuivants: ['foe-1'], abandonnes: [{ id: 'h2' }] });
    expect(combattant(banc, 'h2')).toMatchObject({ outOfRencontre: true, exitReason: 'fuite' });
    expect(banc.getState().battle).toMatchObject({ semes: ['h2'], accules: { ids: ['h1'], jusqua: 2 } });
    expect(ennemis(banc).some((e) => e.outOfRencontre)).toBe(false);
  });

  it('l’adversaire qui a couru y entre dans l’état où la course l’a laissé, sous son id de rencontre', () => {
    const banc = mener({ rejoints: true, fuyards: ['h1', 'h2'], poursuivants: ['foe-1'] });
    const etat = ennemis(banc).map((e) => [e.wounds.max - e.wounds.current, e.conditions.find((c) => c.id === COND.extenue)?.value ?? 0]);
    expect(etat.sort()).toEqual([[0, 0], [0, 0], [3, 2]]);
    expect(new Set(ennemis(banc).map((e) => e.id)).size).toBe(3);
    expect(ennemis(banc).some((e) => e.id === 'foe-1')).toBe(false);
  });

  it('le poursuivant lancé seul y trouve le seul adversaire le plus lent, pour une occasion', () => {
    const banc = mener({ poursuivants: ['h2'], abandonnes: [{ id: 'foe-1', face: 'h1' }] });
    expect(combattant(banc, 'h2').exitReason).toBe('poursuite');
    const [proie, ...autres] = ennemis(banc).filter((e) => !e.outOfRencontre);
    expect(autres).toEqual([]);
    expect(banc.getState().battle).toMatchObject({ occasion: { proie: proie.id, chasseurs: ['h1'] } });
    expect(distanceDeCombat(banc.getState().scene!, combattant(banc, 'h1'), proie), 'à son contact').toBe(1);
  });
});

describe('la poursuite d’un combat par Obstacles : CRB 032 l.118-126', () => {
  const auxObstacles = (franchis: readonly string[]) => (e: CascadeStep): number => (e.kind === 'poursuiteFranchir' ? (franchis.includes(e.actorId!) ? 2 : -2) : 0);
  /** Le groupe `heros` poursuit les adversaires en fuite, `franchis` passant leur Obstacle ; `partir`, son choix ensuite. */
  function poursuivre(heros: string[], franchis: readonly string[], partir: 'partir' | 'rester' = 'rester'): { banc: Banc; round: number; etapes: CascadeStep[] } {
    const banc = rencontre(heros, catalogueDuJeu5e());
    for (const e of ennemis(banc)) e.movement = 4;
    mettreEnFuite(banc);
    const { round } = banc.getState().battle!;
    return { banc, round, etapes: jouer(banc, ['poursuivre', partir], auxObstacles(franchis)) };
  }

  it('rejoints, ils sont acculés : aucun ne quitte le combat avant la fin du Round suivant', () => {
    const { banc, round } = poursuivre(['h1', 'h2'], ['h1', 'h2']);
    const { battle, scene, catalogue } = banc.getState();
    expect(courseDObstaclesOf(banc.getState())).toBeUndefined();
    expect(battle).toMatchObject({ over: null, accules: { ids: ennemis(banc).map((e) => e.id), jusqua: round + 1 } });
    const [proie] = ennemis(banc);
    const refus = (r: number) => refusDeQuitterLeCombat({ scene, battle: { ...battle!, round: r }, active: { ...proie, engagedWith: [] } }, catalogue);
    expect(refus(round + 1)).toEqual({ motif: 'accule' });
    expect(refus(round + 2)?.motif).not.toBe('accule');
  });

  it('le groupe semé, qui a franchi son Obstacle peut continuer seul face au plus lent', () => {
    const { banc, etapes } = poursuivre(['h1', 'h2', 'h3', 'h4'], ['h1'], 'partir');
    expect(etapes.filter((e) => e.kind === 'poursuiteDepart').map((e) => e.actorId)).toEqual(['h1']);
    const { battle } = banc.getState();
    expect(battle!.over).toBeNull();
    expect(ennemis(banc).filter((e) => !e.outOfRencontre)).toHaveLength(1);
    expect(['h1', 'h2', 'h3', 'h4'].map((id) => combattant(banc, id).exitReason)).toEqual([undefined, 'poursuite', 'poursuite', 'poursuite']);
    expect(battle!.accules, 'personne n’a rejoint le groupe').toBeUndefined();
    const [proie] = ennemis(banc).filter((e) => !e.outOfRencontre);
    expect(battle!.occasion).toMatchObject({ proie: proie.id, chasseurs: ['h1'] });
  });

  /** Le poursuivant lancé seul finit son Tour, la proie sous `etat` ; rend la rencontre après lui. */
  function finirSonOccasion(etat?: typeof COND.empetre) {
    const { banc } = poursuivre(['h1', 'h2', 'h3', 'h4'], ['h1'], 'partir');
    const [proie] = ennemis(banc).filter((e) => !e.outOfRencontre);
    if (etat) poserLEtat(proie, etat, 1, banc.getState().catalogue);
    const order = banc.getState().battle!.combatants.map((c) => c.id);
    banc.setState({ battle: { ...banc.getState().battle!, order, baseOrder: order } } as never);
    donnerUnTourNeuf(banc, 'h1');
    banc.setState({ pendingCascade: null, suspendedCascades: [], pendingRoundStart: false } as never);
    advanceTurn(banc.getState, banc.setState);
    return { banc, proie: combattant(banc, proie.id) };
  }

  it('son Tour passé, la proie encore debout s’échappe : une seule occasion (CRB 032 l.126)', () => {
    const { banc, proie } = finirSonOccasion();
    jouer(banc, []);
    expect(proie.exitReason).toBe('fuite');
    expect(banc.getState().battle).toMatchObject({ over: { groupe: 'victoire' }, occasion: undefined });
    expect(banc.getState().battle!.semes).toContain(proie.id);
  });

  it('Empêtrée à cette occasion, elle reste au combat', () => {
    const { banc, proie } = finirSonOccasion(COND.empetre);
    expect(proie.outOfRencontre).toBe(false);
    expect(banc.getState().battle).toMatchObject({ over: null, occasion: undefined });
  });

  it('la vitesse conclut d’office : les fuyards rentrent et le Tour du fuyard ne reprend pas (CRB 032 l.83)', () => {
    const banc = rencontre(['h1'], catalogueDuJeu5e());
    for (const e of ennemis(banc)) e.movement = 2;
    const order = banc.getState().battle!.combatants.map((c) => c.id);
    const [actif] = ennemis(banc);
    banc.setState({ battle: { ...banc.getState().battle!, order, baseOrder: order } } as never);
    donnerUnTourNeuf(banc, actif.id);
    mettreEnFuite(banc);
    draineEtapes(banc.getState, 1, undefined, () => 'poursuivre');
    const { battle } = banc.getState();
    expect(battle!.accules?.ids).toEqual(ennemis(banc).map((e) => e.id));
    expect(battle!.order[battle!.turn]).not.toBe(actif.id);
  });

  it('s’il renonce, le combat est gagné et les fuyards ont semé le groupe', () => {
    const { banc } = poursuivre(['h1', 'h2', 'h3', 'h4'], ['h1']);
    expect(banc.getState().battle).toMatchObject({ over: { groupe: 'victoire' } });
    expect(banc.getState().battle!.semes).toHaveLength(ennemis(banc).length);
  });
});

describe('sous la Poursuite complexe (AA 83 l.3-48, AA 83 l.50-123 ; MyEdO/game#451)', () => {
  const catalogue = catalogueDuBanc({ ...SANS_DEROUTE, 'poursuite-complexe': true });
  const course = (banc: Banc) => courseEnPointsOf(banc.getState());

  it.each([
    [{ voie: 'avantage', depense: 3 }, 'courseObstacle', 2], [{ voie: 'esquive' }, 'courseObstacle', 1], [{ voie: 'fuite', sansCoup: false }, 'courseRupture', undefined],
  ] as const)('la rupture %j ouvre la course sur %s', (rupture, genre, avance) => {
    const banc = rencontre(['h1'], catalogue);
    fuir(banc, ['h1'], rupture);
    const { pendingCascade } = banc.getState();
    expect([poursuite(banc), pendingCascade?.participants[pendingCascade.cursor].kind, avance && course(banc)?.positions.h1]).toEqual([null, genre, avance]);
  });

  it('chaque coureur part de sa distance au plateau', () => {
    const banc = rencontre(['h1', 'h2'], catalogue);
    fuir(banc, ['h1', 'h2']);
    const p = course(banc)!;
    expect(Object.keys(p.positions).sort()).toEqual(['h1', 'h2', ...p.poursuivants.map((c) => c.id)].sort());
    expect(p.positions.h1).toBeGreaterThanOrEqual(1);
  });

  it.each([[0, 'rejoints'], [60, 'semés']] as const)('placés à %i points, les fuyards sont %s : le combat reprend ou finit', (position, sort) => {
    const banc = rencontre(['h1', 'h2'], catalogue);
    fuir(banc, ['h1', 'h2']);
    const { chargeUtile, ...seq } = banc.getState().sequence as never as { chargeUtile: object };
    banc.setState({ sequence: { ...seq, chargeUtile: { ...chargeUtile, positions: { ...course(banc)!.positions, h1: position, h2: position }, obstacles: [] } } } as never);
    draineCascade(banc.getState, 400);
    expect(course(banc)).toBeUndefined();
    const { battle } = banc.getState();
    if (sort === 'semés') expect(battle).toMatchObject({ over: { groupe: 'fuite' }, semes: ['h1', 'h2'] });
    else expect([battle!.over, combattant(banc, 'h1').outOfRencontre]).toEqual([null, false]);
  });
});
