/**
 * Main ensanglantée : l'étape `mainEnsanglantee` d'un Test de Dextérité Accessible avant le coup, la même pour le joueur et
 * pour la machine. Réussi, le coup retenu part ; raté, l'objet glisse et le porteur renonce à ce coup. AA 46 l.49
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { openAttackCascade } from './combat/attaque';
import { runPreemptShots } from './combat/tirsPreventifs';
import { seedBattleRng } from './battleRng';
import { etapeDuGenre } from './cargaison.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { emptyScene } from './monde/scene';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { issuesDesTestsDe } from '../engine/journal.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { fixtureText } from '../i18n/fixtureText';
import { regles } from '../data';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { composer } from '../data/schemas/catalogue/catalogue';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const CHARS = (dex: number) => ({ 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: dex, intelligence: 30, 'force-mentale': 30, sociabilite: 30 });
const ARM = () => ({ tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 });
const SWORD = (uid: string): Weapon => ({ uid, label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [], hand: 'main', hands: 1 } as unknown as Weapon);
const SWORD_ITEM = (uid: string): ItemInstance => ({ uid, label: 'Épée', kind: 'melee', qualities: [] } as unknown as ItemInstance);

const mkHero = (over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'h', label: 'H', camp: 'groupe', pos: { x: 0, y: 0 }, size: 'moyenne',
  characteristics: CHARS(40), skills: [], talents: [], advantage: elanFixe(0), conditions: [],
  wounds: blessuresDeBase(12),
  weapons: [SWORD('m')], items: [SWORD_ITEM('m')],
  loadouts: [{ id: 'lo', main: 'm' }], activeLoadoutId: 'lo',
  armour: ARM(), ...over,
}) as unknown as Combatant);

const mkFoe = (id: string, over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id, label: id, camp: 'ennemis', pos: { x: 1, y: 0 }, size: 'moyenne',
  characteristics: CHARS(40), skills: [], talents: [], advantage: elanFixe(0), conditions: [],
  wounds: blessuresDeBase(10),
  weapons: [SWORD('e')], items: [SWORD_ITEM('e')],
  loadouts: [{ id: 'loe', main: 'e' }], activeLoadoutId: 'loe',
  armour: ARM(), ...over,
}) as unknown as Combatant);

function setup(h: Combatant, f: Combatant) {
  banc.setState({
    scene: emptyScene('scene-test', 8, 4),
    gameTime: 0,
    battle: { combatants: [h, f], order: ['h', f.id], turn: 0, round: 1, log: [],
      acted: false, movementUsed: 0, movedPreAction: false, loadoutSwapped: false, reachable: new Map() } as never,
  });
  const b = banc.getState().battle!;
  return { h: b.combatants.find((c) => c.id === 'h')!, f: b.combatants.find((c) => c.id === f.id)! };
}

/** L'issue de chaque Test de Dextérité au journal du combat. */
const testsDeMain = () => issuesDesTestsDe('dexterite', banc.getState().battle!.log.map((l) => l.entree));
const etape = () => etapeDuGenre(banc.getState, 'mainEnsanglantee');
const vif = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
/** L'attaque de `attaquant` sur `cible`, déclarée à l'arme `weaponUid`. */
const declarer = (attaquant: Combatant, cible: Combatant, weaponUid?: string) =>
  openAttackCascade(banc.getState, banc.setState, { attackerId: attaquant.id, targetId: cible.id, location: null, result: null, weaponUid }, fixtureText('Attaque'), 'action/attaquer');
/** L'étape de main courante, son d100 posé à `de`, puis validée. */
const jeter = (de: number) => expect(avanceEtapeCascade(banc.getState, () => de)).toBe('mainEnsanglantee');

const bleeding = (over: Partial<Combatant> = {}): Partial<Combatant> => ({ handGates: [{ main: 'main', tantQue: 'hemorragique' }], conditions: [{ id: 'hemorragique', value: 2 }], ...over });

beforeEach(() => { banc.setState({ gameTime: 0 }); seedBattleRng(1); });

describe('attaque déclarée du joueur', () => {
  it('main gatée, arme tenue dans cette main : le Test s’ouvre, l’attaque attend', () => {
    const { h, f } = setup(mkHero(bleeding()), mkFoe('f'));
    declarer(h, f, 'm');
    expect(etape()).toMatchObject({
      actorId: 'h', result: null, target: 60, difficulty: 'accessible', annulable: {},
      stake: { key: { dataset: 'flux', kind: 'main-ensanglantee-test' } }, meta: { mainGatee: 'main', coupRetenu: { mode: 'declaration' } },
    });
    expect(attaqueEnCours(banc.getState())).toBeNull();
  });

  it('sa Caractéristique et sa Difficulté sont celles de la fiche des Blessures critiques', () => {
    const { composition } = catalogueDuProcessus();
    const fiche = { ...regles.find((r) => r.id === 'blessures-critiques')!, mainEnsanglantee: { characteristic: 'agilite', difficulty: 'difficile' } };
    banc = ouvrirLeBanc({ catalogue: composer({ ...BIBLIOTHEQUE, ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', [fiche]) }, composition) });
    const { h, f } = setup(mkHero(bleeding()), mkFoe('f'));
    declarer(h, f, 'm');
    expect(etape()).toMatchObject({ target: 10, difficulty: 'difficile' });
  });

  it('main non gatée : la fenêtre d’attaque s’ouvre aussitôt', () => {
    const { h, f } = setup(mkHero(), mkFoe('f'));
    declarer(h, f, 'm');
    const s = banc.getState();
    expect(etape()).toBeUndefined();
    expect(attaqueEnCours(s)).toBeTruthy();
    expect(s.pendingCascade?.participants[0].kind).toBe('jetDAttaque');
  });

  it('réussite : l’attaque déclarée s’ouvre, sans second Test', () => {
    const { h, f } = setup(mkHero(bleeding()), mkFoe('f'));
    declarer(h, f, 'm');
    jeter(1);
    banc.jusquA((st) => !!attaqueEnCours(st));
    const s = banc.getState();
    expect(attaqueEnCours(s)).toMatchObject({ attackerId: 'h', targetId: 'f', weaponUid: 'm', result: null });
    expect(s.pendingCascade?.participants.map((p) => p.kind)).toEqual(['jetDAttaque']);
    expect(vif('h').loadouts![0].main).toBe('m');
  });

  it('échec : l’objet glisse, sans attaque ni Action prise ; le journal dit l’arme lâchée une fois', () => {
    const { h, f } = setup(mkHero(bleeding()), mkFoe('f'));
    declarer(h, f, 'm');
    jeter(99);
    banc.jusquA((st) => !!attaqueEnCours(st));
    const s = banc.getState();
    expect([attaqueEnCours(s), s.pendingCascade, s.battle!.acted]).toEqual([null, null, false]);
    expect(vif('h').loadouts![0].main).toBeUndefined();
    expect(faitsDe(s.battle!.log.map((l) => l.entree)).filter((x) => x.genre === 'objet')).toEqual([expect.objectContaining({ cible: 'h', issue: 'lachee' })]);
  });

  it('annulé avant le dé : rien n’est consommé', () => {
    const { h, f } = setup(mkHero(bleeding()), mkFoe('f'));
    declarer(h, f, 'm');
    banc.getState().jetAnnuler('cascade');
    const s = banc.getState();
    expect([attaqueEnCours(s), s.pendingCascade, s.battle!.acted]).toEqual([null, null, false]);
    expect(vif('h').loadouts![0].main).toBe('m');
  });
});

describe('attaque déclarée de la machine : la même étape, jouée d’office', () => {
  it('réussite : le Test au journal, puis l’attaque', () => {
    const { h, f } = setup(mkHero(), mkFoe('f', bleeding()));
    deDeCombat(1);
    declarer(f, h);
    expect(etape(), 'aucune fenêtre du Test').toBeUndefined();
    expect(testsDeMain()).toEqual([true]);
    expect(defenseEnCours(banc.getState()), 'le coup part, la Défense du héros s’ouvre').toMatchObject({ attackerId: 'f', defenderId: 'h' });
  });

  it('échec : elle lâche son arme et renonce au coup', () => {
    const { h, f } = setup(mkHero(), mkFoe('f', bleeding()));
    deDeCombat(99);
    declarer(f, h);
    expect(testsDeMain()).toEqual([false]);
    expect(vif('f').loadouts![0].main).toBeUndefined();
    expect([attaqueEnCours(banc.getState()), banc.getState().pendingCascade]).toEqual([null, null]);
  });

  it('l’arme du coup hors de la main gatée : aucun Test, même la main directrice ensanglantée', () => {
    const { h, f } = setup(mkHero(), mkFoe('f', bleeding({ loadouts: [{ id: 'loe', secondaire: 'e' }] as never })));
    declarer(f, h, 'e');
    expect(testsDeMain()).toEqual([]);
    expect(defenseEnCours(banc.getState()), 'le coup part, la Défense du héros s’ouvre').toMatchObject({ attackerId: 'f', defenderId: 'h' });
  });
});

// Le tireur porte un ARC (Recharge 0) : l'état de charge vit sur l'ARME, et `armesDuTirRapide`
// (« arme à distance CHARGÉE », LDB 10) répond OUI pour une arme SANS cycle de charge — elle est prête par
// nature (rien à recharger, LDB 62 l.333) : la fixture n'a rien à poser.
describe('Tir rapide de la machine : la même étape avant le tir', () => {
  const BOW = (uid: string): Weapon => ({ uid, label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 30, qualities: [] } as unknown as Weapon);
  const BOW_ITEM = (uid: string): ItemInstance => ({ uid, label: 'Arc', kind: 'distance', qualities: [] } as unknown as ItemInstance);
  const shooter = (over: Partial<Combatant> = {}): Combatant => mkFoe('f', {
    pos: { x: 2, y: 0 }, talents: [{ talentId: 'tir-rapide', times: 1 }] as never,
    weapons: [BOW('bow')], items: [BOW_ITEM('bow')], loadouts: [{ id: 'lob', main: 'bow' }] as never, activeLoadoutId: 'lob',
    handGates: [{ main: 'main', tantQue: 'hemorragique' }], conditions: [{ id: 'hemorragique', value: 2 }], ...over,
  });

  it('réussite : le Test au journal, puis le tir, payé', () => {
    setup(mkHero({ pos: { x: 0, y: 0 } }), shooter());
    deDeCombat(1);
    runPreemptShots(banc.getState, banc.setState);
    expect(testsDeMain()).toEqual([true]);
    expect(vif('f').loseNextAction).toEqual({ kind: 'talent', id: 'tir-rapide', cause: 'prise' });
  });

  it('échec : le tireur lâche son arc et renonce au tir sans le payer ; le tireur suivant tire, puis le Round s’ouvre', () => {
    const second = { ...shooter(), id: 'f2', label: 'f2', pos: { x: 3, y: 0 }, handGates: undefined, conditions: [] } as Combatant;
    setup(mkHero({ pos: { x: 0, y: 0 } }), shooter());
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, combatants: [...b.combatants, second], order: ['h', 'f', 'f2'], baseOrder: ['h', 'f', 'f2'], turn: -1 } });
    deDeCombat(99);
    runPreemptShots(banc.getState, banc.setState);
    expect(vif('f').loadouts![0].main).toBeUndefined();
    expect(vif('f').loseNextAction).toBeFalsy();
    expect(vif('f2').loseNextAction, 'la boucle reprend au tireur suivant').toEqual({ kind: 'talent', id: 'tir-rapide', cause: 'prise' });
    expect(testsDeMain(), 'un Test par tireur gaté').toHaveLength(1);
  });

  // #188 : la cible la plus proche HORS Ligne de Vue ne doit PAS provoquer un 2ᵉ Test de Main ensanglantée.
  // La LdV se tranche AVANT le gate → le gate ne joue qu'UNE fois, sur la cible réellement tirée (une seule
  // ligne de journal « Main ensanglantée » pour cette interruption « tire UNE fois »).
  it('cible la plus proche masquée : le gate ne joue qu\'UNE fois (pas de re-Test par candidat)', () => {
    // Mur opaque en (2,0) : masque la LdV du tireur (0,0) vers l\'ennemi le PLUS proche en (4,0) ; l\'ennemi
    // en (0,6) reste dégagé (colonne libre). Tir attendu sur le second, avec un SEUL Test de Dextérité.
    const tiles = Array(80).fill('sol'); tiles[2] = 'mur'; // index (2,0) = 0*10+2
    const sh = shooter({ pos: { x: 0, y: 0 } });
    const near = mkHero({ id: 'near', pos: { x: 4, y: 0 } });
    const far = mkHero({ id: 'far', pos: { x: 0, y: 6 } });
    banc.setState({
      scene: { ...emptyScene('scene-test', 10, 8), layers: [{ z: 0, tiles }] },
      gameTime: 0,
      battle: { combatants: [sh, near, far], order: ['near', 'far', 'f'], turn: 0, round: 1, log: [], // tireur DERNIER : la boucle finie ouvre le Round (`ouvrirLeRound`), qui consommerait son dû
        acted: false, movementUsed: 0, movedPreAction: false, loadoutSwapped: false, reachable: new Map() } as never,
    });
    deDeCombat(1);
    runPreemptShots(banc.getState, banc.setState);
    expect(testsDeMain()).toHaveLength(1);
    expect(vif('f').loseNextAction).toEqual({ kind: 'talent', id: 'tir-rapide', cause: 'prise' }); // il a bien tiré (sur la cible dégagée)
  });
});
