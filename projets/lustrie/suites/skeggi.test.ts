/** La partie de campagne de Skeggi et Pahuax sur la carte de son paquet : l'ouverture sous le cœur 5e, d'un héros, ses
 *  compagnies de départ, le tour d'une semaine et ses levées, la sauvegarde et le rechargement, qui rejoue le tour
 *  suivant à l'identique. MyEdO/game#7011 */
import { afterAll, describe, expect, it } from 'vitest';
import { exporterLaSauvegarde, lireSave, paquetDuJeu, type SaveGame } from '../../../src/noyau';
import { dureeEnJours, minutesParSemaine, MINUTES_PER_DAY } from '../../../src/engine/clock';
import { contenu, partie } from '../skeggi';

const DATE = '2026-01-01T00:00:00.000Z';
const o = partie.ouvrir(1);
afterAll(() => o.partie.fermer());

/** Ce que la sauvegarde `save` garde du monde : ses compagnies, ses tenants, son tour, son heure et l'archive de ses faits. */
const monde = ({ data: { compagnies, tenants, tourDeCampagne, gameTime, faitsDuTour } }: SaveGame) => ({ compagnies, tenants, tourDeCampagne, gameTime, faitsDuTour });

describe('la partie de Skeggi et Pahuax sur sa carte', () => {
  it('s’ouvre sur la carte du paquet, sous le cœur 5e, pour un héros ; chaque compagnie de départ est posée à son lieu, ralliée à sa faction', () => {
    const s = o.partie.etat();
    expect(s.worldMap).toEqual(paquetDuJeu(contenu.campagnes[0]).worldMap);
    expect(sauver(o).coeur).toBe('5e');
    expect(s.tailleDuGroupe).toBe(1);
    const attendues = s.worldMap!.places.flatMap((p) => (p.compagnies ?? []).map((c) => ({ label: c.label, faction: c.faction.id, position: { lieu: p.id } })));
    const posees = s.compagnies.filter((c) => c.pilotage).map(({ label, faction, position }) => ({ label, faction, position }));
    expect(posees).toEqual(attendues);
  });

  it('un tour passe la durée du réglage ; chaque levée échue lève une compagnie, sous son plafond, à un lieu que sa faction tient ou fréquente', () => {
    const avant = o.partie.etat();
    const reglage = contenu.reglageDuTour!;
    const tour = partie.jouerLeTour(o);
    const s = o.partie.etat();
    expect(reglage.duree, 'le tour d’une semaine du calendrier').toEqual({ semaines: 1 });
    expect(s.gameTime).toBe(avant.gameTime + minutesParSemaine(s.catalogue));
    const factionDe = new Map(s.compagnies.map((c) => [c.id, c.faction]));
    const levees = tour.journal.flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'levee' ? [{ faction: factionDe.get(e.fait.compagnie.id), lieu: e.fait.lieu.id }] : []));
    for (const [faction, levee] of Object.entries(reglage.levees ?? {})) {
      const periode = dureeEnJours(levee!.rythme, s.catalogue) * MINUTES_PER_DAY;
      const echues = Math.floor(s.gameTime / periode) - Math.floor(avant.gameTime / periode);
      const siennes = (etat: typeof s) => etat.compagnies.filter((c) => c.faction === faction).length;
      const leveesSiennes = levees.filter((l) => l.faction === faction);
      expect(leveesSiennes.length, `levées de ${faction}`).toBe(Math.min(echues, levee!.plafond - siennes(avant)));
      expect(siennes(s), `compagnies de ${faction}`).toBeLessThanOrEqual(levee!.plafond);
      for (const { lieu } of leveesSiennes) {
        const p = s.worldMap!.places.find((x) => x.id === lieu)!;
        expect(p.tenant?.faction.id === faction || (p.presences ?? []).includes(faction as never), `${faction} lève à ${lieu}`).toBe(true);
      }
    }
  });

  it('deux tours, sauvée puis rechargée : le monde est égal, et le tour suivant le reste', () => {
    partie.jouerLeTour(o);
    const avant = sauver(o);
    const lue = lireSave(exporterLaSauvegarde(avant), null);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const rechargee = partie.recharger(lue);
    try {
      expect(rechargee.partie.etat().worldMap).toEqual(o.partie.etat().worldMap);
      expect(monde(sauver(rechargee))).toEqual(monde(avant));
      const ici = partie.jouerLeTour(o);
      const la = partie.jouerLeTour(rechargee);
      expect(la.rencontres.map((r) => r.camps)).toEqual(ici.rencontres.map((r) => r.camps));
      expect(monde(sauver(rechargee))).toEqual(monde(sauver(o)));
    } finally {
      rechargee.partie.fermer();
    }
  }, 60_000);
});

/** La sauvegarde de la partie `x`. */
function sauver(x: typeof o): SaveGame {
  return partie.sauver(x, DATE);
}
