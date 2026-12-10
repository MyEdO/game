/**
 * Le rechargement au journal (#4574) : une entrée `recharge` dit le cumul de DR vers l'Indice de l'arme, rédigée par
 * l'hôte ; son jet n'y entre que quand aucune surface ne l'a montré. LDB 62 l.335
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { redigerLEntree } from '../hote/journal';
import { seedBattleRng } from './battleRng';
import type { EntreeDuJournal } from '../engine/journal';
import type { CombatEvent } from './combatLog';
import type { Combatant, Weapon } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Arbalète déchargée à Recharge `indice`. */
const arbalete = (indice: number): Weapon => ({
  uid: 'w-arb', label: 'Arbalète lourde', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 100,
  qualities: [{ id: 'recharge', value: indice }], subType: 'Arbalète', reload: indice, loaded: false, reloadProgress: 0,
});

/** Le jet et la recharge que l'étape `recharge` de `id` a journalisés depuis `l0`. */
const duRechargement = (b: Banc, id: string, l0: number): EntreeDuJournal[] =>
  b.getState().battle!.log.slice(l0).filter((e: CombatEvent) => e.actorId === id && (e.entree.sorte === 'jet' || e.entree.sorte === 'recharge')).map((e) => e.entree);

/** H recharge son arbalète par la fenêtre, le d100 posé à `roll` ; rend les entrées du flux. */
function recharger(b: Banc, H: Combatant, roll: number): EntreeDuJournal[] {
  b.setState({ battle: { ...b.getState().battle!, acted: false } });
  const l0 = b.getState().battle!.log.length;
  b.getState().rechargerLArme();
  avanceEtapeCascade(b.getState, () => roll);
  return duRechargement(b, H.id, l0);
}

describe('Rechargement — l’entrée `recharge` dit le cumul vers l’Indice (LDB 62 l.335)', () => {
  it('partiel puis complet : exactement une entrée `recharge` chacun, rédigée par l’hôte', () => {
    /** Une recharge au d100 11 (CT 30 : DR 2) d'une arbalète à Recharge 3, depuis le cumul `avant`. */
    const uneRecharge = (avant: number) => {
      banc = ouvrirLeBanc();
      const { H } = heroFaceAUnEnnemi(banc, testScene());
      H.weapons = [{ ...arbalete(3), reloadProgress: avant }];
      H.characteristics['capacite-de-tir'] = 30;
      H.resilience = 2;
      banc.setState({ battle: { ...banc.getState().battle! } });
      return { H, entrees: recharger(banc, H, 11) };
    };
    const { entrees: partiel } = uneRecharge(0);
    const { H, entrees: complet } = uneRecharge(2);
    // Le d100 posé (dés fixés) marque l'entrée ; la recharge seule est l'objet du test.
    const entrees = [...partiel, ...complet].map(({ deFixe: _pose, ...e }) => e as EntreeDuJournal);
    expect(entrees).toEqual([
      { sorte: 'recharge', porteur: H.label, arme: 'Arbalète lourde', cumul: 2, indice: 3 },
      { sorte: 'recharge', porteur: H.label, arme: 'Arbalète lourde', cumul: 4, indice: 3 },
    ]);
    expect(entrees.map(redigerLEntree)).toEqual([
      `${H.label} recharge Arbalète lourde (2/3 DR).`,
      `${H.label} a rechargé Arbalète lourde.`,
    ]);
    const arme = banc.getState().battle!.combatants.find((c) => c.id === H.id)!.weapons[0];
    expect(arme.loaded).toBe(true);
  });

  it('forme : le cumul et l’Indice sont des nombres, le porteur et l’arme des textes joueur', () => {
    const entree: EntreeDuJournal = { sorte: 'recharge', porteur: fixtureText('Ada'), arme: fixtureText('Arbalète'), cumul: 1, indice: 2 };
    // @ts-expect-error -- l'arme est un texte joueur, jamais une chaîne nue
    const nue: EntreeDuJournal = { sorte: 'recharge', porteur: fixtureText('Ada'), arme: 'Arbalète', cumul: 1, indice: 2 };
    // @ts-expect-error -- le cumul est un nombre de DR, jamais une phrase
    const phrase: EntreeDuJournal = { sorte: 'recharge', porteur: fixtureText('Ada'), arme: fixtureText('Arbalète'), cumul: '1/2', indice: 2 };
    expect([entree, nue, phrase].map((e) => e.sorte)).toEqual(['recharge', 'recharge', 'recharge']);
  });
});

describe('Rechargement — le jet n’entre au journal que sans témoin', () => {
  it('humain à la fenêtre : aucune entrée `jet`', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.weapons = [arbalete(1)];
    banc.setState({ battle: { ...banc.getState().battle! } });
    seedBattleRng(1);
    const l0 = banc.getState().battle!.log.length;
    banc.getState().rechargerLArme();
    avanceEtapeCascade(banc.getState);
    expect(duRechargement(banc, H.id, l0).map((e) => e.sorte)).toEqual(['recharge']);
  });

  it('cadence Rapide (autorité) : exactement une entrée `jet`, puis la `recharge`', () => {
    banc = ouvrirLeBanc({ cadence: 'rapide' });
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.weapons = [arbalete(1)];
    banc.setState({ battle: { ...banc.getState().battle! } });
    seedBattleRng(1);
    const l0 = banc.getState().battle!.log.length;
    banc.getState().rechargerLArme();
    banc.reprendreTout();
    const entrees = duRechargement(banc, H.id, l0);
    expect(entrees.map((e) => e.sorte)).toEqual(['jet', 'recharge']);
    expect(entrees[0]).toMatchObject({ sorte: 'jet', camp: { nom: H.label, sujet: { teste: { characteristic: 'capacite-de-tir' } } } }); // sans Projectiles : LDB 09 l.44
  });
});
