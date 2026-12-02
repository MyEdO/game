import { describe, expect, it } from 'vitest';
import { exporterLaSauvegarde, lireSave } from '../../../src/noyau';
import { ouvrir, recharger, sauver } from '../partie';

const DATE = '2026-01-01T00:00:00.000Z';

describe('recette du projet chroniques', () => {
  it('la partie jouée, sauvée puis rechargée par son point d’entrée garde son état par sa seule sauvegarde', () => {
    const o = ouvrir(1);
    expect(o.partie.envoyer({ type: 'laisserPasserLeTemps', args: [60] }).issue).toBe('appliquee');
    const avant = sauver(o, DATE);
    const lue = lireSave(exporterLaSauvegarde(avant), null);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const rechargee = recharger(lue);
    expect(rechargee.partie.etat().tailleDuGroupe).toBe(o.partie.etat().tailleDuGroupe);
    expect(sauver(rechargee, DATE).data).toEqual({ ...avant.data, screen: 'campaign' });
  });
});
