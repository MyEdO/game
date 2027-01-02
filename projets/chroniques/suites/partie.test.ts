/** La partie du projet ouverte sur la carte du Reikland : le monde de sa projection, ses compagnies de départ, le temps
 *  qui ne passe que par le tour, la sauvegarde et le rechargement, qui garde la carte, les compagnies, les tenants et le
 *  tour. MyEdO/game#5584 ; MyEdO/game#5585 */
import { afterAll, describe, expect, it } from 'vitest';
import { exporterLaSauvegarde, lireSave } from '../../../src/noyau';
import { effectifDeLaCompagnie } from '../../../src/noyau/compagnies';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { jouerLeTour, partie, projeterLaPartie, recharger, sauver } from '../partie';
import { MINUTES_PER_DAY } from '../../../src/engine/clock';
import { contenu } from '../contenu';

const DATE = '2026-01-01T00:00:00.000Z';
const o = ouvrirAuDepartRetenu(partie)(7);
afterAll(() => o.partie.fermer());

describe('la partie du projet chroniques sur sa carte', () => {
  it('la projection du monde rend un lieu du plan par lieu de la carte', () => {
    const carte = o.partie.etat().worldMap!;
    expect(projeterLaPartie(o).monde!.lieux.map((l) => l.id).sort()).toEqual(carte.places.map((p) => p.id).sort());
  });

  it('chaque compagnie de départ de la carte est posée à son lieu, ralliée à sa faction', () => {
    const attendues = o.partie.etat().worldMap!.places.flatMap((p) => (p.compagnies ?? []).map((c) => ({ label: c.label, faction: c.faction?.id, position: { lieu: p.id } })));
    const posees = o.partie.etat().compagnies.filter((c) => c.pilotage).map(({ label, faction, position }) => ({ label, faction, position }));
    expect(posees).toEqual(attendues);
  });

  it('le guerrier de la Couronne rouge porte Corruption choisie, le Talent de carrière que vise son plan (MyEdO/game#6002)', () => {
    const s = o.partie.etat();
    const guerriers = s.compagnies.filter((c) => c.pilotage).flatMap((c) => effectifDeLaCompagnie(s, c.id)).filter((h) => h.career === 'guerrier-de-tzeentch');
    expect(guerriers.length).toBeGreaterThan(0);
    expect(guerriers.filter((h) => !h.talents.some((t) => t.talentId === 'corruption-choisie')).map((h) => h.id)).toEqual([]);
  });

  it('le tour passe la durée du réglage ; la partie sauvée puis rechargée garde son état et sa carte', () => {
    const avantLeTemps = o.partie.etat().gameTime;
    const numero = o.partie.etat().tourDeCampagne!.numero;
    jouerLeTour(o);
    expect(contenu.reglageDuTour!.duree, 'le tour d’un jour').toBe(MINUTES_PER_DAY);
    expect(o.partie.etat().gameTime).toBe(avantLeTemps + MINUTES_PER_DAY);
    expect(o.partie.etat().tourDeCampagne?.numero).toBe(numero + 1);
    const avant = sauver(o, DATE);
    const lue = lireSave(exporterLaSauvegarde(avant), null);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const rechargee = recharger(lue);
    try {
      expect(rechargee.partie.etat().worldMap).toEqual(o.partie.etat().worldMap);
      expect(projeterLaPartie(rechargee).monde).toEqual(projeterLaPartie(o).monde);
      const monde = ({ compagnies, tenants, tourDeCampagne, gameTime }: typeof avant.data) => ({ compagnies, tenants, tourDeCampagne, gameTime });
      expect(monde(sauver(rechargee, DATE).data)).toEqual(monde(avant.data));
    } finally {
      rechargee.partie.fermer();
    }
  }, 60_000);

  it('le tour observé se joue quand un membre d’une compagnie brûle encore (MyEdO/game#7763)', () => {
    const save = sauver(o, DATE);
    const sienne = save.data.compagnies.find((c) => c.pilotage && c.reserve.length)!, { heros } = sienne.reserve[0];
    save.data.compagnies = save.data.compagnies.filter((c) => c === sienne || !c.pilotage);
    Object.assign(heros, { wounds: { ...heros.wounds, current: 0 }, conditions: [{ id: 'en-flammes', value: 1 }, { id: 'inconscient', value: 1 }], fate: 0 });
    const observee = recharger(save);
    try {
      const { numero } = observee.partie.etat().tourDeCampagne!;
      jouerLeTour(observee);
      expect(observee.partie.etat().tourDeCampagne!.numero).toBe(numero + 1);
    } finally {
      observee.partie.fermer();
    }
  }, 120_000);
});
