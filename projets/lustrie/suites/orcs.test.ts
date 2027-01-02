/** Les Orcs sauvages de la région de Skeggi (MyEdO/game#7820) : leur camp lève une bande toutes les huit semaines, qui s'en
 *  prend aux compagnies à sa portée ; vidé de ses hommes à la veille de l'échéance, il n'en lève pas. Lustria 78 l.9-19, l.169 */
import { describe, expect, it } from 'vitest';
import { neLeverQue, seulsAuPays } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { effectifDeLaCompagnie } from '../../../src/noyau/compagnies';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { enScene } from '../../../src/hote/enScene';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { partie } from '../skeggi';
import { leGroupeALaTour, rechargerAvec, type Ouverte } from './skeggi.testkit';

const ORCS = 'orcs-sauvages-de-lustrie';
const CAMP = 'camp-des-orcs';
/** Les factions dont leur bande croise une compagnie. */
const AUTRES = ['defricheurs-du-cap', 'defricheurs-de-la-baie'];

/** Les tours entre deux bandes. */
const RYTHME = 8;

/** Un tour de `x`, les Orcs et `AUTRES` seuls à lever, la séquence qui l'arrête drainée (`drainerCeQuiArrete`). MyEdO/game#7221 */
const jouerUnTour = (x: Ouverte): void => {
  neLeverQue(x.partie, [ORCS, ...AUTRES]);
  drainerCeQuiArrete(x, () => partie.jouerLeTour(x));
};
/** Les parties sauvées à la veille de l'échéance, par graine, leurs sept tours joués une seule fois, sans autre bande au pays. MyEdO/game#5041 */
const veilles = new Map<number, ReturnType<typeof partie.sauver>>();
function aLaVeille(graine = 2): Ouverte {
  let veille = veilles.get(graine);
  if (!veille) {
    const x = ouvrirAuDepartRetenu(partie)(graine);
    try {
      for (let i = 1; i < RYTHME; i++) {
        seulsAuPays(x.partie);
        drainerCeQuiArrete(x, () => partie.jouerLeTour(x));
      }
      veille = partie.sauver(x, '2026-01-01T00:00:00.000Z');
      veilles.set(graine, veille);
    } finally {
      x.partie.fermer();
    }
  }
  return partie.recharger(structuredClone(veille));
}
/** Les rencontres de la bande `id` au tour de `x`. */
const croisees = (x: Ouverte, id: string) => x.partie.etat().faitsDuTour.filter(({ fait }) => fait.genre === 'rencontre' && fait.camps.some((camp) => camp.some((c) => c.id === id)));
const bandes = (x: Ouverte) => x.partie.etat().compagnies.filter((c) => c.faction === ORCS);

describe('les Orcs sauvages (MyEdO/game#7820)', () => {
  it('au huitième tour, le camp lève une bande de quatre Orcs et d’un chamane', () => {
    const x = aLaVeille();
    try {
      expect(bandes(x), 'aucune avant l’échéance').toEqual([]);
      jouerUnTour(x);
      const [bande, ...autres] = bandes(x);
      expect(autres).toEqual([]);
      expect(bande.position?.lieu).toBe(CAMP);
      expect(effectifDeLaCompagnie(x.partie.etat(), bande.id).map((h) => h.creatureId).sort()).toEqual(['chamane-orc-sauvage', ...Array(4).fill('orc-sauvage')]);
    } finally {
      x.partie.fermer();
    }
  }, 180_000);

  it('d’une partie à l’autre, cette bande en croise une autre avant la bande suivante', () => {
    expect([2, 3].some((graine) => {
      const y = aLaVeille(graine);
      try {
        jouerUnTour(y);
        const { id } = bandes(y)[0];
        for (let i = 1; i < RYTHME && !croisees(y, id).length; i++) jouerUnTour(y);
        return croisees(y, id).length > 0;
      } finally {
        y.partie.fermer();
      }
    }), 'une rencontre au moins').toBe(true);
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

  it('qui s’avance entre les feux est vu : il se bat contre tout le camp, ou ressort par où il est entré', () => {
    const x = leGroupeALaTour();
    try {
      const s = () => x.partie.etat();
      const { scene } = s().worldMap!.places.find((p) => p.id === CAMP)!;
      x.partie.entrer({ scene: s().campaignDoc!.scenes.find((c) => c.id === scene.id)! });
      const entree = s().partyPos;
      for (let y = entree.y - 1; y >= 11; y--) s().deplacerLeGroupe({ x: 12, y });
      const { reponses } = enScene(s())!.conversation!;
      expect(reponses.map((r) => r.marques.map((m) => m.genre))).toEqual([['combat'], []]);
      x.partie.envoyer(reponses[1].jeu as never);
      expect([enScene(s())!.conversation, s().battle, s().partyPos]).toEqual([null, null, entree]);
    } finally {
      x.partie.fermer();
    }
  }, 60_000);
});
