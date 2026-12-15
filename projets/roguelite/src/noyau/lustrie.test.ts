/** La fondation et la reprise de la colonie, dans la vraie partie du roguelite. MyEdO/game#6497 */
import { describe, expect, it } from 'vitest';
import { AUTO_SLOT, cleDEmplacement } from '../../../../src/hote/sauvegardes';
import { stockageEnMemoire, stockageQuiLeve } from '../../../../src/lib/stockage.testkit';
import { domainesEnVue, fenetreDuJeu, snapshotSave } from '../../../../src/noyau';
import { COLONIE } from './cote';
import { garder, ouvrir, reprendre } from './lustrie';
import { JEU_DU_ROGUELITE } from './partie';

const DATE = '2026-12-12T12:00:00.000Z';

describe('le comptoir de Lustrie', () => {
  it('la compagnie tient sa colonie et commence sa semaine avec le bois au fret et la cogue au quai', () => {
    const o = ouvrir(7);
    try {
      const etat = o.partie.etat();
      expect([etat.catalogue.composition.coeur, etat.catalogue.composition.regles]).toMatchObject(['5e', {
        'voyage-etapes': true, 'interlude-avancement-par-endeavour': true,
      }]);
      expect(etat.party).toHaveLength(4);
      expect(etat.tenants[COLONIE]).toEqual({ compagnie: { id: etat.compagnieDuGroupe } });
      expect(etat.interlude?.weeks).toBe(1);
      expect(etat.vessel).toMatchObject({ vehicleId: 'cogue', escale: COLONIE });
      expect(domainesEnVue(etat).find((d) => d.ici)).toMatchObject({
        id: COLONIE, taille: 1, richesse: 1, fret: [{ enc: 200 }], port: true,
      });
    } finally { o.partie.fermer(); }
  });

  it('la reprise conserve le tirage et la fenêtre sans rejouer la fondation ni écrire sur Grisefosse', () => {
    const stockage = stockageEnMemoire();
    const autre = cleDEmplacement(JEU_DU_ROGUELITE, AUTO_SLOT);
    stockage.setItem(autre, 'intacte');
    expect(reprendre(stockage)).toBeNull();
    const o = ouvrir(7);
    try {
      const s = o.partie.etat();
      const avant = snapshotSave(s, DATE);
      const fenetre = fenetreDuJeu(s)?.cle;
      expect(fenetre).toBeDefined();
      expect(garder(o, stockageQuiLeve, DATE)).toBe(false);
      expect(garder(o, stockage, DATE)).toBe(true);
      expect(garder(o, stockage, DATE, 1)).toBe(true);
      expect(stockage.getItem(autre)).toBe('intacte');
      expect(reprendre(stockage, 2)).toBeNull();
      for (const slot of [AUTO_SLOT, 1] as const) {
        const reprise = reprendre(stockage, slot)!;
        try {
          const relu = reprise.partie.etat();
          expect(fenetreDuJeu(relu)?.cle).toBe(fenetre);
          expect(relu.party.map((h) => h.id)).toEqual(s.party.map((h) => h.id));
          expect(relu.interlude).toEqual(avant.data.interlude);
          expect(relu.tenants).toEqual(avant.data.tenants);
          expect(relu.fretDesLieux).toEqual(avant.data.fretDesLieux);
          expect(relu.vessel?.escale).toBe(COLONIE);
          expect(snapshotSave(relu, DATE).tirage).toEqual(avant.tirage);
        } finally { reprise.partie.fermer(); }
      }
    } finally { o.partie.fermer(); }
  });
});
