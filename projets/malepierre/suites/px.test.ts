/** Les PX de la bataille des ruines (MyEdO/game#5204, conception MyEdO/game#5201 § 7) : la victoire rapporte l'objectif
 *  principal au groupe ; le solde, après l'issue, victoire comme défaite, la survie et l'antagoniste si sa bande a mis
 *  le chef adverse hors de combat ; chaque Homme de main en reçoit la moitié par son patron. CRB 076 l.129, l.132,
 *  l.137 ; CRB 101 l.17 */
import { describe, expect, it } from 'vitest';
import type { Combatant } from '../../../src/engine/types';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import { livrerBataille, solderLaBataille } from '../bataille';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { deuxBandes } from './bandes.testkit';

/** Les PX de chaque héros des deux bandes de `o`, par id. */
const pxDes = (o: PartieAuGroupe): Map<string, number> => {
  const s = o.partie.etat();
  return new Map([...s.party, ...s.compagnies.flatMap((c) => c.reserve.map((m) => m.heros))].map((h) => [h.id, h.xp ?? 0]));
};
/** Les PX gagnés par chaque héros depuis `avant`. */
const gainsDepuis = (o: PartieAuGroupe, avant: Map<string, number>) => new Map([...pxDes(o)].map(([id, xp]) => [id, xp - avant.get(id)!]));

/** La bataille de la graine `graine` entre deux bandes de `effectifs`, puis son solde : l'issue, le groupe et les auteurs
 *  de la mise hors de combat du chef adverse, la bande adverse, les gains après l'issue puis après le solde. */
function bataille(graine: number, effectifs: readonly [number, number]) {
  const { o, adversaire } = deuxBandes(graine, effectifs);
  try {
    const avant = pxDes(o);
    const { issue, chefAdverse } = livrerBataille(o, adversaire);
    const groupe: Combatant[] = o.partie.etat().party;
    const auteurs = groupe.filter((h) => h.misHorsDeCombat?.includes(chefAdverse));
    const apresLIssue = gainsDepuis(o, avant);
    expect(solderLaBataille(o, chefAdverse).issue).toBe('appliquee');
    return { issue, groupe, auteurs, adversaire: adversaire.membres, apresLIssue, apresLeSolde: gainsDepuis(o, avant) };
  } finally {
    o.partie.fermer();
  }
}

describe('les PX de la bataille des ruines', () => {
  sousLaCadence('auto');

  it('graine 4, victoire, le chef adverse mis hors de combat par un Homme de main : 50 au chef du groupe, puis la survie et 15 ; la moitié à ses Hommes de main ; rien à la bande vaincue', () => {
    const { issue, groupe, auteurs, adversaire, apresLIssue, apresLeSolde } = bataille(4, [3, 2]);
    expect(issue).toBe('victoire');
    expect(auteurs.map((h) => h.patron), 'seul un Homme de main a mis le chef adverse hors de combat').toEqual([groupe[0]!.id]);
    expect(groupe.map((h) => apresLIssue.get(h.id))).toEqual([50, 25, 25]);
    expect(groupe.map((h) => apresLeSolde.get(h.id))).toEqual([115, 57, 57]);
    expect(adversaire.map((id) => apresLeSolde.get(id))).toEqual([0, 0]);
  }, 60_000);

  it('graine 1, victoire, le chef adverse jamais mis hors de combat par le groupe : 50, puis la survie', () => {
    const { issue, groupe, auteurs, adversaire, apresLIssue, apresLeSolde } = bataille(1, [3, 2]);
    expect(issue).toBe('victoire');
    expect(auteurs).toEqual([]);
    expect(groupe.map((h) => apresLIssue.get(h.id))).toEqual([50, 25, 25]);
    expect(groupe.map((h) => apresLeSolde.get(h.id))).toEqual([100, 50, 50]);
    expect(adversaire.map((id) => apresLeSolde.get(id))).toEqual([0, 0]);
  }, 60_000);

  it('graine 6, défaite, le chef adverse jamais mis hors de combat par le groupe : la survie seule, aux membres vivants du groupe', () => {
    const { issue, groupe, auteurs, adversaire, apresLIssue, apresLeSolde } = bataille(6, [3, 2]);
    expect(issue).toBe('defaite');
    expect(auteurs).toEqual([]);
    expect(groupe.map((h) => [h.dead ?? false, apresLIssue.get(h.id)])).toEqual([[false, 0], [false, 0], [false, 0]]);
    expect(groupe.map((h) => apresLeSolde.get(h.id))).toEqual([50, 25, 25]);
    expect(adversaire.map((id) => apresLeSolde.get(id))).toEqual([0, 0]);
  }, 60_000);

  it('graine 17, défaite, le chef adverse mis hors de combat par l’Homme de main : la survie et 15 au chef du groupe, la moitié à son Homme de main', () => {
    const { issue, groupe, auteurs, adversaire, apresLIssue, apresLeSolde } = bataille(17, [2, 3]);
    expect(issue).toBe('defaite');
    expect(auteurs.map((h) => h.patron), 'seul l’Homme de main a mis le chef adverse hors de combat').toEqual([groupe[0]!.id]);
    expect(groupe.map((h) => apresLIssue.get(h.id))).toEqual([0, 0]);
    expect(groupe.map((h) => apresLeSolde.get(h.id))).toEqual([65, 32]);
    expect(adversaire.map((id) => apresLeSolde.get(id))).toEqual([0, 0, 0]);
  }, 60_000);
});
