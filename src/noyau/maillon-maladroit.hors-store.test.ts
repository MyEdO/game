/**
 * LE MAILLON MALADROIT (#5590) : un PNJ plus grand frappe un héros Brisé, son coup balaie sur le voisin (LDB 85 l.362), et
 * ce second coup est une Maladresse (LDB 14 l.19). La défense du maillon s'ouvre derrière la défense validée du coup
 * primaire : le curseur la rejoint, chaque fenêtre rend la donnée de SON étape, et la séquence va au bout.
 */
import { describe, it, beforeEach, afterEach, expect, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { openAttackCascade } from './combat/attaque';
import { testScene } from '../scenes/scene.testkit';
import { fenetreDuJeu } from './combatAuto';
import type { Combatant } from '../engine/types';
import { combattantDeTest, blessuresDeBase, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { jouerLaDefense } from './defenseReactive.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });

const ARMURE_NULLE = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };

/** Le PNJ Énorme au contact de deux héros Brisés, à son tour. */
function auContact(): { pnj: Combatant; h1: Combatant; h2: Combatant } {
  const pnj = combattantDeTest({
    id: 'pnj', label: 'Loup', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, size: 'enorme', pos: { x: 1, y: 0 }, wounds: blessuresDeBase(200),
    characteristics: { 'capacite-de-combat': 80 },
    weapons: [{ label: 'Crocs', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [], uid: 'crocs' }],
  });
  const heros = (id: string, pos: { x: number; y: number }) => combattantDeTest({
    id, label: id, camp: 'groupe', size: 'moyenne', pos, wounds: blessuresDeBase(200), armour: ARMURE_NULLE,
    conditions: [{ id: 'brise', value: 1 }], characteristics: { 'capacite-de-combat': 5, agilite: 5 },
  });
  const [h1, h2] = [heros('h1', { x: 0, y: 0 }), heros('h2', { x: 1, y: 1 })];
  const combatants = [pnj, h1, h2];
  const battle = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: testScene(), pendingCascade: null });
  return { pnj, h1, h2 };
}

/** L'étape au curseur : son jet et son porteur. */
const auCurseur = () => {
  const seq = banc.getState().pendingCascade!;
  const etape = seq.participants[seq.cursor];
  return [etape?.kind, etape?.actorId];
};

describe('le maillon maladroit d’un PNJ qui balaie (#5590)', () => {
  it('la défense du maillon tient le curseur, la Maladresse se joue, la séquence se dénoue', () => {
    const { pnj, h1, h2 } = auContact();
    const get = banc.getState;
    // 10 : le coup primaire touche ; 96 : la défense de h1 rate ; 88 : le maillon, raté et double, est une Maladresse.
    imposerLesD100(10, 96, 88);
    openAttackCascade(get, banc.setState, { attackerId: pnj.id, targetId: h1.id, location: null, result: null, weaponUid: 'crocs' }, fixtureText('Attaque'), 'action/attaquer');
    expect(auCurseur(), 'prémisse : la défense du coup primaire').toEqual(['jetDeDefense', h1.id]);
    jouerLaDefense(get);

    expect(defenseEnCours(get())?.defenderId, 'prémisse : le coup balaie sur h2').toBe(h2.id);
    expect(auCurseur(), 'la défense au curseur est celle du maillon').toEqual(['jetDeDefense', h2.id]);
    jouerLaDefense(get);
    const journal = get().battle!.log.map((l) => texteRedige(l.entree));
    expect(journal.filter((l) => l.startsWith('Loup — Maladresse !')), journal.join(' | ')).toHaveLength(1);
    draineCascade(get);
    expect([defenseEnCours(get()), get().pendingCascade, get().suspendedCascades], 'la séquence est allée au bout').toEqual([null, null, []]);
  });
});

describe('la retraite pendant la défense du maillon (#5590)', () => {
  it('le groupe qui quitte la scène sans jouer la fenêtre n’emporte ni combat, ni séquence, ni fenêtre', () => {
    const { pnj, h1, h2 } = auContact();
    const get = banc.getState;
    imposerLesD100(10, 96, 88);
    openAttackCascade(get, banc.setState, { attackerId: pnj.id, targetId: h1.id, location: null, result: null, weaponUid: 'crocs' }, fixtureText('Attaque'), 'action/attaquer');
    jouerLaDefense(get);
    expect([defenseEnCours(get())?.defenderId, get().pendingCascade?.purpose], 'prémisse : la défense du maillon tient la main').toEqual([h2.id, 'combat']);

    get().entrerDansLaScene({ ...emptyScene('scene-test', 6, 6), id: 'repli' });
    const e = get();
    expect([e.battle, e.pendingCascade, e.suspendedCascades, fenetreDuJeu(e)?.cle ?? null]).toEqual([null, null, [], null]);
  });
});
