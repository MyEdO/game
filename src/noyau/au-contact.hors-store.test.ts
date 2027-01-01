/**
 * Au contact, étape de la cascade. LDB 62 l.174 ; LDB 12 l.160 ; LDB 14 l.206, l.213, l.217 ; règle `combat-longueur-arme`
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { elanDe } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { engage, setContact, areInContact } from '../engine/engagement';
import type { Combatant, Weapon } from '../engine/types';
import { firedWeapon } from './combat/arme';
import { availableAttacks, refusAuContact } from './effetsDeManoeuvre';
import { imposerLesD100 } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { emptyScene } from './monde/sceneNeuve';

const catalogueAuContact = (actif: boolean) => catalogueDeTest({ ...livreDe(catalogueDuBanc()), regles: { 'combat-longueur-arme': actif } });
const CAT = catalogueAuContact(true);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
afterEach(() => { vi.restoreAllMocks(); });

const LONGUE: Weapon = { label: 'Pertuisane', type: 'melee', reach: 'Longue', damage: { plusBF: true, flat: 5 }, qualities: [{ id: 'empaleuse' }], uid: 'longue' };
const COURTE: Weapon = { label: 'Dague', type: 'melee', reach: 'Courte', damage: { plusBF: true, flat: 1 }, qualities: [], uid: 'courte' };
const MOYENNE: Weapon = { label: 'Arme simple', type: 'melee', reach: 'Moyenne', damage: { plusBF: true, flat: 4 }, qualities: [], uid: 'moyenne' };
const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };

function combattant(p: Partial<Combatant> & { id: string }): Combatant {
  return blessuresSurLeProfil({
    label: p.id, camp: 'groupe', characteristics: CARS, wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0, ...p,
  }) as Combatant;
}

/** Le héros `h` (arme Longue) Engagé avec l'ennemi `e`, à son tour, son Action libre. */
function duel(h: Partial<Combatant> = {}, e: Partial<Combatant> = {}): void {
  const H = combattant({ id: 'h', pos: { x: 2, y: 2 }, weapons: [LONGUE], ...h });
  const E = combattant({ id: 'e', camp: 'ennemis', pos: { x: 3, y: 2 }, weapons: [MOYENNE], ...e });
  engage(H, E);
  const order = ['h', 'e'];
  banc.setState({
    mode: 'battle', party: [H], scene: emptyScene('au-contact'), pendingCascade: null,
    battle: { combatants: [H, E], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}

const etape = (kind: string) => banc.getState().pendingCascade?.participants.find((s) => s.kind === kind);
const vif = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const gestes = () => banc.getState().battle!.log.flatMap((e) => e.entree.sorte === 'geste' ? [e.entree] : []);
/** Le geste Au contact de `acteur` sur `cible` ; `deFixe` quand il clôt l'Opposé lui-même, aux dés imposés (`jeter`). */
const auContact = (acteur: string, cible: string, choix: 'contact' | 'normal' | null, deFixe?: true) =>
  ({ sorte: 'geste', acteur: { id: acteur, nom: acteur }, geste: { verbe: 'auContact', cible: { id: cible, nom: cible }, choix }, ...(deFixe ? { deFixe } : {}) });
/** Ouvre l'Au contact du héros, le jet figé de l'adversaire à `adverse`, puis joue le Test du héros à `meneur`. */
function jeter(adverse: number, meneur: number): void {
  imposerLesD100(adverse);
  banc.getState().ouvrirLAuContact('e');
  avanceEtapeCascade(banc.getState, (e) => (e.kind === 'auContact' ? meneur : undefined));
}

describe('Au contact : l’option (LDB 62 l.174)', () => {
  it('règle ON, adversaire Engagé, une arme plus longue que Courte : l’option est offerte', () => {
    duel();
    expect(availableAttacks(banc.getState().scene, vif('h'), banc.getState().battle!, CAT).some((o) => o.id === 'aucontact' && o.targeting === 'aucontact')).toBe(true);
  });

  it('règle OFF : aucune option', () => {
    banc.recomposer(catalogueAuContact(false));
    duel();
    expect(availableAttacks(banc.getState().scene, vif('h'), banc.getState().battle!, banc.getState().catalogue).some((o) => o.id === 'aucontact')).toBe(false);
  });

  it('règle OFF : le geste joué quand même est refusé en le disant, sans jet ni Action prise ; règle ON, il s’ouvre', () => {
    for (const actif of [false, true]) {
      banc.recomposer(catalogueAuContact(actif));
      duel();
      expect(refusAuContact(vif('h'), vif('e'), banc.getState().catalogue)?.motif).toBe(actif ? undefined : 'regleEteinte');
      imposerLesD100(37);
      banc.getState().ouvrirLAuContact('e');
      expect([etape('auContact')?.actorId, banc.getState().battle!.acted]).toEqual([actif ? 'h' : undefined, false]);
    }
  });
});

describe('Au contact, étape de la cascade (LDB 62 l.174 ; LDB 12 l.160)', () => {
  it('l’étape : Test de Corps à corps du héros, Avantage compris, opposé au jet figé de l’adversaire, annulable avant le dé', () => {
    duel({ advantage: elanFixe(2) });
    imposerLesD100(37);
    banc.getState().ouvrirLAuContact('e');
    expect(etape('auContact')).toMatchObject({
      actorId: 'h', result: null, target: 60, stake: { key: { dataset: 'flux', kind: 'au-contact-test' } }, annulable: {},
      meta: { opposed: { attackerId: 'e', aT: { roll: 37, base: 40, target: 40 }, defenderMustWin: true } },
    });
  });

  it('le héros l’emporte : l’étape de son choix suit, combat normal par défaut face à une arme plus courte ; l’Action est prise', () => {
    duel();
    jeter(90, 10);
    const choix = etape('issueDAuContact')!;
    expect([choix.actorId, choix.options?.map((o) => o.key), choix.defaultChoice, banc.getState().battle!.acted]).toEqual(['h', ['normal', 'contact'], 'normal', true]);
  });

  it('le héros l’emporte et choisit « au contact » : l’état est posé', () => {
    duel();
    jeter(90, 10);
    draineCascade(banc.getState, 5, undefined, () => 'contact');
    expect([areInContact(vif('h'), vif('e')), banc.getState().pendingCascade]).toEqual([true, null]);
    expect(gestes()).toEqual([auContact('h', 'e', 'contact')]);
  });

  it('le héros l’emporte et choisit « combat normal » : l’état au contact est retiré', () => {
    duel();
    setContact(vif('h'), vif('e'));
    jeter(90, 10);
    draineCascade(banc.getState, 5, undefined, () => 'normal');
    expect(areInContact(vif('h'), vif('e'))).toBe(false);
  });

  it('le défaut du héros vainqueur face à une arme plus longue que la sienne : au contact', () => {
    duel({ weapons: [COURTE] }, { weapons: [LONGUE] });
    jeter(90, 10);
    expect(etape('issueDAuContact')?.defaultChoice).toBe('contact');
  });

  it('l’adversaire l’emporte avec l’arme la plus courte : il passe au contact, sans étape de choix', () => {
    duel({}, { weapons: [COURTE] });
    jeter(10, 90);
    expect([areInContact(vif('h'), vif('e')), banc.getState().pendingCascade, banc.getState().battle!.acted]).toEqual([true, null, true]);
  });

  it('l’adversaire l’emporte avec l’arme la plus longue : le combat reste normal', () => {
    duel({ weapons: [COURTE] }, { weapons: [LONGUE] });
    setContact(vif('h'), vif('e'));
    jeter(10, 90);
    expect(areInContact(vif('h'), vif('e'))).toBe(false);
    expect(gestes(), 'le vainqueur garde le combat à distance d’arme').toEqual([auContact('e', 'h', 'normal', true)]);
  });

  it('l’adversaire sans arme de mêlée (Mains nues, Personnelle) l’emporte face à une arme Moyenne : au contact (LDB 62 l.28, l.154)', () => {
    duel({ weapons: [MOYENNE] }, { weapons: [] });
    jeter(10, 90);
    expect(areInContact(vif('h'), vif('e'))).toBe(true);
  });

  it('égalité parfaite (même DR, même valeur) : statu quo, l’Action est prise (LDB 12 l.160)', () => {
    duel();
    jeter(30, 30);
    expect([areInContact(vif('h'), vif('e')), banc.getState().pendingCascade, banc.getState().battle!.acted]).toEqual([false, null, true]);
    expect(gestes()).toEqual([auContact('h', 'e', null, true)]);
  });

  it('le vainqueur gagne +1 Avantage, le vaincu perd les siens (LDB 14 l.206, l.217)', () => {
    duel({}, { advantage: elanFixe(2) });
    jeter(99, 1);
    expect([elanDe(vif('h')), elanDe(vif('e'))]).toEqual([1, 0]);
    expect([vif('h').gainedAdvThisRound, !!vif('e').gainedAdvThisRound]).toEqual([true, false]);
  });

  it('égalité parfaite : l’Avantage des deux reste le sien (LDB 12 l.160)', () => {
    duel({ advantage: elanFixe(1) }, { advantage: elanFixe(1) });
    jeter(30, 30);
    expect([elanDe(vif('h')), elanDe(vif('e'))]).toEqual([1, 1]);
  });

  it('renoncer avant le dé : rien n’est consommé', () => {
    duel();
    banc.getState().ouvrirLAuContact('e');
    banc.getState().jetAnnuler('cascade');
    expect([banc.getState().pendingCascade, banc.getState().battle!.acted]).toEqual([null, false]);
  });

});

describe('Au contact : l’arme plus longue que Courte devient improvisée (LDB 62 l.174)', () => {
  it('deux combattants au contact : `firedWeapon` d’une arme Longue tombe au profil improvisé', () => {
    duel();
    const resoudre = (id: string) => entreeDe('trappings', id, CAT);
    expect(firedWeapon(resoudre, banc.getState().scene, vif('h'), vif('e')).damage).toEqual(LONGUE.damage);
    setContact(vif('h'), vif('e'));
    const fired = firedWeapon(resoudre, banc.getState().scene, vif('h'), vif('e'));
    expect([fired.damage, fired.qualities]).toEqual([{ plusBF: true, flat: 1 }, [{ id: 'inoffensive' }]]);
  });
});
