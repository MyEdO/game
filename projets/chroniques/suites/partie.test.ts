/** La partie du projet ouverte sur la carte du Reikland : le monde de sa projection, le temps qui passe, la sauvegarde
 *  et le rechargement. MyEdO/game#5584 */
import { afterAll, describe, expect, it } from 'vitest';
import { exporterLaSauvegarde, lireSave } from '../../../src/noyau';
import { ouvrir, projeterLaPartie, recharger, sauver } from '../partie';

const DATE = '2026-01-01T00:00:00.000Z';
const o = ouvrir(1);
afterAll(() => o.partie.fermer());

describe('la partie du projet chroniques sur sa carte', () => {
  it('la projection du monde rend un lieu du plan par lieu de la carte', () => {
    const carte = o.partie.etat().worldMap!;
    expect(projeterLaPartie(o).monde!.plan.lieux.map((l) => l.id).sort()).toEqual(carte.places.map((p) => p.id).sort());
  });

  it('le temps passé, sauvée puis rechargée, la partie garde son état et sa carte', () => {
    const avantLeTemps = o.partie.etat().gameTime;
    expect(o.partie.envoyer({ type: 'laisserPasserLeTemps', args: [24 * 60] }).issue).toBe('appliquee');
    expect(o.partie.etat().gameTime).toBe(avantLeTemps + 24 * 60);
    const avant = sauver(o, DATE);
    const lue = lireSave(exporterLaSauvegarde(avant), null);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const rechargee = recharger(lue);
    try {
      expect(rechargee.partie.etat().worldMap).toEqual(o.partie.etat().worldMap);
      expect(projeterLaPartie(rechargee).monde).toEqual(projeterLaPartie(o).monde);
      expect(sauver(rechargee, DATE).data).toEqual({ ...avant.data, screen: 'campaign' });
    } finally {
      rechargee.partie.fermer();
    }
  });
});
