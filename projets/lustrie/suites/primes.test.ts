/** La prime de Skeggi (MyEdO/game#7467) : le déserteur levé au Naufragé est affiché au tableau de la tour d'Eriksson, à
 *  côté de la chasse au butin ; la compagnie du joueur prend l'avis, le rejoint, le prend, et la Bande du sterk, à qui il
 *  est remis, paie cinq couronnes. Lustria 22 l.17 ; DSLF 102 ; DSLF 104 l.15-29, l.83 */
import { describe, expect, it } from 'vitest';
import { bourseDeLaCompagnie, idDeLieuSchema, PA_PER_CO, placeDuHeros, toBrass } from '../../../src/noyau';
import { contratsOuverts } from '../../../src/noyau/lieuFlow';
import { mandatsOuverts } from '../../../src/noyau/mandats';
import { garanti } from '../../../src/lib/garanti';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { poserLesDes } from '../../../src/engine/desDesTests.testkit';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { partie } from '../skeggi';
import { avecLaCompagnieSauvee, deLaFaction, rechargerAvec, type Ouverte } from './skeggi.testkit';

const [TOUR, CAST_AWAY] = ['tour-d-eriksson', 'cast-away'].map((l) => idDeLieuSchema.parse(l));

/** La compagnie `id`, posée au lieu `lieu`, au joueur. */
const auJoueurEn = (x: Ouverte, id: string, lieu: typeof TOUR): Ouverte =>
  rechargerAvec(x, (data) => avecLaCompagnieSauvee(data, id, ({ pilotage: _ia, ...c }) => ({ ...c, position: { lieu } })));

/** Un tour de `x`, la séquence qui l'arrête drainée (`drainerCeQuiArrete`). MyEdO/game#7221 */
const jouerUnTour = (x: Ouverte): void => drainerCeQuiArrete(x, () => partie.jouerLeTour(x));

describe('la prime du déserteur, au tableau de la tour d’Eriksson (MyEdO/game#7467)', () => {
  it('levé au Naufragé, affiché à la tour ; pris par le joueur, il est remis à la Bande, qui paie cinq couronnes', () => {
    let x = ouvrirAuDepartRetenu(partie)(1);
    try {
      jouerUnTour(x);
      const [mandat] = mandatsOuverts(x.partie.etat());
      expect(mandat, 'le déserteur de la semaine').toMatchObject({ mandat: { lieu: TOUR, vivant: 5 * PA_PER_CO, poseur: 'bande-du-sterk' } });
      const cible = mandat.cible.id;
      const preneur = deLaFaction(partie.sauver(x, '2026-01-01T00:00:00.000Z').data, 'defricheurs-du-cap').id;
      x = auJoueurEn(x, preneur, TOUR);
      expect(contratsOuverts(x.partie.etat(), TOUR, preneur).length, 'l’avis au tableau').toBe(1);
      x.partie.envoyer({ type: 'prendreLOffre', args: ['tableau-de-la-place', `mandat-${TOUR}-${cible}`, preneur] } as never);
      expect(x.partie.etat().objectives.filter((o) => o.mandat)).toMatchObject([{ mandat: { target: cible, lieu: TOUR } }]);
      const payeur = garanti(x.partie.etat().objectives.find((o) => o.mandat)?.poseur, 'payeur', cible);
      x = auJoueurEn(x, payeur, TOUR);
      x = auJoueurEn(x, preneur, CAST_AWAY);
      poserLesDes({ intimidation: 1, calme: 99 });
      jouerUnTour(x);
      expect(x.partie.etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === 'chasse' ? [fait] : []))).toMatchObject([{ issue: 'pris', chasseur: { id: preneur }, cible: { id: cible } }]);
      const place = placeDuHeros(x.partie.etat(), cible)!;
      expect(place, 'remis à qui paie').toMatchObject({ compagnie: payeur });
      expect(x.partie.etat().compagnies.find((c) => c.id === payeur)?.faction).toBe('bande-du-sterk');
      x = auJoueurEn(x, preneur, TOUR);
      const avant = toBrass(bourseDeLaCompagnie(x.partie.etat(), preneur));
      jouerUnTour(x);
      expect(x.partie.etat().objectives.filter((o) => o.montantAuSolde === 5 * PA_PER_CO && o.id.startsWith('mandat-'))).toEqual([]);
      expect(x.partie.etat().faitsDuTour.some(({ fait }) => fait.genre === 'objectif-rempli' && fait.porteur?.id === preneur && fait.paye === 5 * PA_PER_CO), 'la prime touchée').toBe(true);
      expect(toBrass(bourseDeLaCompagnie(x.partie.etat(), preneur))).toBeGreaterThan(avant);
    } finally {
      x.partie.fermer();
    }
  }, 180_000);
});
