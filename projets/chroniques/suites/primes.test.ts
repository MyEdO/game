/** Les primes de Chroniques (MyEdO/game#7467) : le tribunal recherche un brigand caché dans le Reikland, sa prime
 *  s'affiche au tableau d'annonces le plus proche de sa cachette ; Brunner, seul, laisse les petites primes. DSLF 102 ;
 *  DSLF 105 l.21, l.43 */
import { describe, expect, it } from 'vitest';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { changer } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { jouerLeTour, partie } from '../partie';

describe('les primes de Chroniques (MyEdO/game#7467)', () => {
  it('un recherché se cache, son mandat affiché en un lieu à tableau d’annonces', () => {
    const o = ouvrirAuDepartRetenu(partie)(1);
    try {
      changer(o.partie, ({ compagnies, compagnieDuGroupe }) => ({ compagnies: compagnies.filter((c) => c.id === compagnieDuGroupe || c.faction === 'brunner') }));
      const recherches = () => o.partie.etat().compagnies.filter((c) => c.faction === 'recherches');
      for (let jour = 0; jour < 8 && !recherches().length; jour++) jouerLeTour(o);
      const { places } = o.partie.etat().worldMap!;
      expect(recherches().length).toBeGreaterThan(0);
      for (const { cachee, reserve: [{ heros }] } of recherches()) {
        expect(cachee).toBe(true);
        const [{ lieu }] = heros.casier!.mandats!;
        expect(places.find((p) => p.id === lieu)?.services?.map((s) => s.kind.id)).toContain('tableau-d-annonces');
      }
      const brunner = o.partie.etat().compagnies.find((c) => c.faction === 'brunner')!;
      expect(brunner.reserve, 'Brunner chasse seul').toHaveLength(1);
      const siennes = o.partie.etat().objectives.filter((x) => x.porteur && 'compagnie' in x.porteur && x.porteur.compagnie === brunner.id);
      expect(siennes.filter((x) => (x.montantAuSolde ?? 0) < 20 * 240), 'aucune petite prime').toEqual([]);
    } finally {
      o.partie.fermer();
    }
  }, 240_000);
});
