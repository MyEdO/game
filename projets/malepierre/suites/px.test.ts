/** Les PX de la bataille des ruines (MyEdO/game#5204, conception MyEdO/game#5201 § 7) : le solde rapporte aux
 *  vivants du groupe, victoire comme défaite, la survie, et l'antagoniste si l'un d'eux a mis le chef adverse hors de
 *  combat ; chaque Homme de main en reçoit la moitié par son patron. CRB 076 l.129, l.132 ; CRB 101 l.17 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import { effectifDeLaCompagnie } from '../../../src/noyau';
import { solderLaBataille } from '../bataille';
import { sceneDuPaquet } from '../contenu';
import { recharger, sauver } from '../partie';
import { deuxBandes } from './bandes.testkit';

/** Les PX de chaque héros des deux bandes de `o`, par id. */
const pxDes = (o: PartieAuGroupe): Map<string, number> => {
  const s = o.partie.etat();
  return new Map([...s.party, ...s.compagnies.flatMap((c) => c.reserve.map((m) => m.heros))].map((h) => [h.id, h.xp ?? 0]));
};
/** Les PX que le solde donne à chacun des quatre membres du groupe, le chef en tête, puis des trois de la bande adverse :
 *  `auteur`, le rang au groupe de celui qui a mis le chef adverse hors de combat ; `mort`, le rang d'un membre mort. */
function gainsDuSolde({ auteur, mort }: { auteur?: number; mort?: number }): number[][] {
  const { o: neuve, adversaire } = deuxBandes(1, [4, 3]);
  const save = structuredClone(sauver(neuve, '2026-01-01T00:00:00.000Z'));
  const [chefAdverse] = effectifDeLaCompagnie(neuve.partie.etat(), adversaire.compagnie).filter((h) => h.patron === undefined);
  neuve.partie.fermer();
  const { party } = save.data;
  if (auteur !== undefined) party[auteur]!.misHorsDeCombat = [chefAdverse!.id];
  if (mort !== undefined) party[mort]!.dead = true;
  const o = recharger(save);
  o.partie.entrer({ scene: sceneDuPaquet('ruines') });
  try {
    const avant = pxDes(o);
    expect(solderLaBataille(o, chefAdverse!.id).issue).toBe('appliquee');
    const apres = pxDes(o);
    return [party.map((h) => h.id), adversaire.membres].map((ids) => ids.map((id) => apres.get(id)! - avant.get(id)!));
  } finally {
    o.partie.fermer();
  }
}

describe('les PX de la bataille des ruines', () => {
  it.each([
    ['le chef adverse jamais mis hors de combat par le groupe : la survie, la moitié aux Hommes de main', {}, [50, 25, 25, 25]],
    ['le chef adverse mis hors de combat par un Homme de main : la survie et 15 au chef du groupe, la moitié à ses Hommes de main', { auteur: 2 }, [65, 32, 32, 32]],
    ['le chef adverse mis hors de combat par le chef du groupe : la même part', { auteur: 0 }, [65, 32, 32, 32]],
    ['un Homme de main mort ne reçoit rien', { mort: 1 }, [50, 0, 25, 25]],
  ])('%s ; rien à la bande adverse', (_, cas, attendus) => {
    expect(gainsDuSolde(cas)).toEqual([attendus, [0, 0, 0]]);
  });
});
