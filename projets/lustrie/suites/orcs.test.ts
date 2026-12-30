/** Les Orcs sauvages de la région de Skeggi (MyEdO/game#7820) : leur camp lève une bande toutes les huit semaines, qui s'en
 *  prend aux compagnies à sa portée ; vidé de ses hommes à la veille de l'échéance, il n'en lève pas. Lustria 78 l.9-19, l.169 */
import { describe, expect, it } from 'vitest';
import { effectifDeLaCompagnie } from '../../../src/noyau/compagnies';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { partie } from '../skeggi';
import { rechargerAvec, type Ouverte } from './skeggi.testkit';

const ORCS = 'orcs-sauvages-de-lustrie';
const CAMP = 'camp-des-orcs';

/** Les tours entre deux bandes. */
const RYTHME = 8;

/** Un tour de `x`, la séquence qui l'arrête drainée (`drainerCeQuiArrete`). MyEdO/game#7221 */
const jouerUnTour = (x: Ouverte): void => drainerCeQuiArrete(x, () => partie.jouerLeTour(x));
/** La partie sauvée à la veille de l'échéance, sept tours joués une seule fois. MyEdO/game#5041 */
let veille: ReturnType<typeof partie.sauver> | undefined;
function aLaVeille(): Ouverte {
  if (!veille) {
    const x = ouvrirAuDepartRetenu(partie)(1);
    try {
      for (let i = 1; i < RYTHME; i++) jouerUnTour(x);
      veille = partie.sauver(x, '2026-01-01T00:00:00.000Z');
    } finally {
      x.partie.fermer();
    }
  }
  return partie.recharger(structuredClone(veille));
}
const bandes = (x: Ouverte) => x.partie.etat().compagnies.filter((c) => c.faction === ORCS);

describe('les Orcs sauvages (MyEdO/game#7820)', () => {
  it('au huitième tour, le camp lève une bande de quatre Orcs et d’un chamane, qui croise une autre faction avant la bande suivante', () => {
    const x = aLaVeille();
    try {
      expect(bandes(x), 'aucune avant l’échéance').toEqual([]);
      jouerUnTour(x);
      const [bande, ...autres] = bandes(x);
      expect(autres).toEqual([]);
      expect(bande.position?.lieu).toBe(CAMP);
      expect(effectifDeLaCompagnie(x.partie.etat(), bande.id).map((h) => h.creatureId).sort()).toEqual(['chamane-orc-sauvage', ...Array(4).fill('orc-sauvage')]);
      const croisees = () => x.partie.etat().faitsDuTour.filter(({ fait }) => fait.genre === 'rencontre' && fait.camps.some((camp) => camp.some((c) => c.id === bande.id)));
      for (let i = 1; i < RYTHME && !croisees().length; i++) jouerUnTour(x);
      expect(croisees().length, 'une rencontre au moins').toBeGreaterThan(0);
    } finally {
      x.partie.fermer();
    }
  }, 180_000);

  it('le camp sans un homme ne lève rien', () => {
    const x = rechargerAvec(aLaVeille(), (data) => ({
      ...data, worldMap: { ...data.worldMap!, places: data.worldMap!.places.map((p) => (p.id === CAMP ? { ...p, effectif: { garnison: [] } } : p)) },
    }));
    try {
      jouerUnTour(x);
      expect(bandes(x)).toEqual([]);
    } finally {
      x.partie.fermer();
    }
  }, 120_000);
});
