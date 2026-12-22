/** Les primes de Chroniques (MyEdO/game#7467) : le tribunal recherche un brigand caché dans le Reikland, sa prime
 *  s'affiche au tableau d'annonces le plus proche de sa cachette. DSLF 102 */
import { describe, expect, it } from 'vitest';
import { jouerLeTour, ouvrir } from '../partie';

describe('les primes de Chroniques (MyEdO/game#7467)', () => {
  it('un recherché se cache, son mandat affiché en un lieu à tableau d’annonces', () => {
    const o = ouvrir(1);
    try {
      const recherches = () => o.partie.etat().compagnies.filter((c) => c.faction === 'recherches');
      for (let jour = 0; jour < 8 && !recherches().length; jour++) jouerLeTour(o);
      const { places } = o.partie.etat().worldMap!;
      expect(recherches().length).toBeGreaterThan(0);
      for (const { cachee, reserve: [{ heros }] } of recherches()) {
        expect(cachee).toBe(true);
        const [{ lieu }] = heros.casier!.mandats!;
        expect(places.find((p) => p.id === lieu)?.services?.map((s) => s.kind.id)).toContain('tableau-d-annonces');
      }
    } finally {
      o.partie.fermer();
    }
  }, 240_000);
});
