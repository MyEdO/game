// @vitest-environment jsdom
/** L'espionne elfe de Port Reaver : payée en route, elle sert à l'interlude suivant. HOW 02 l.17 ; HOW 14 l.5-11 ; MyEdO/game#7489 */
import { describe, expect, it } from 'vitest';
import { bourseDeLaCompagnie, flowFromEffects, toBrass } from '../../../src/noyau';
import { draineCascade, poseSansEffet } from '../../../src/noyau/cascade.testkit';
import { partie } from '../skeggi';
import { avec, conteur, type JoueurDeSkeggi } from './conteur.testkit';

/** Répond `reponse` à l'espionne, puis ouvre l'interlude suivant ; rend ce que le groupe a payé et les genres d'étape joués à l'ouverture. */
function payer(j: JoueurDeSkeggi, s: JoueurDeSkeggi['o']['partie']['etat'], reponse: string) {
  const { parler, clore } = conteur(j, s, 'envie_riche');
  const bourse = () => toBrass(bourseDeLaCompagnie(s(), s().compagnieDuGroupe));
  const avant = bourse();
  parler('la-quille-en-l-air', 'faelwen', reponse);
  clore();
  const paye = avant - bourse();
  expect(s().pendingOrders).toHaveLength(1);
  j.o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'interlude', semaines: 1 }]) });
  const participants = new Set<string>();
  draineCascade(() => {
    for (const x of s().pendingCascade?.participants ?? []) participants.add(x.kind);
    return s();
  }, 60, poseSansEffet);
  expect(s().pendingOrders).toEqual([]);
  return { paye, participants };
}

describe('l’espionne de Port Reaver', () => {
  it.each(['r1', 'r2'])('payée trois couronnes, elle jette elle-même son Test à l’interlude (%s)', (reponse) => avec(partie.prets[0].id, (j, s) => {
    const { paye, participants } = payer(j, s, reponse);
    expect(paye).toBe(720);
    expect([...participants]).toContain('activiteConfiee');
  }), 60_000);

  it('payée neuf pistoles, elle aide le héros à l’interlude suivant', () => avec(partie.prets[0].id, (j, s) => {
    expect(payer(j, s, 'r3').paye).toBe(108);
    expect(Object.values(s().interlude!.perHero).flatMap((h) => h.modificateurs ?? [])).toContainEqual(
      expect.objectContaining({ op: 'modificateurDActivite', mod: 20 }));
  }, 2), 60_000);
});
