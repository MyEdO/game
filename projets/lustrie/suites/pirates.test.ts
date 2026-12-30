/** La course sur la mer de Skeggi (MyEdO/game#8024) : un équipage marchand porte les lances à Port Reaver sur son knarr, un équipage de
 *  pirates y guette la route. Lustria 23 l.7-9 ; Lustria 86 l.52, l.58 */
import { expect, it } from 'vitest';
import { hasSkillAdvance } from '../../../src/engine/skills';
import { effectifDeLaCompagnie } from '../../../src/noyau/compagnies';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { visiblePlaces } from '../../../src/noyau/worldMap';
import { drainerCeQuiArrete } from '../../../src/tourAuSiege.testkit';
import { partie } from '../skeggi';
import { deLaFaction, leGroupeALaTour, sauver, type Ouverte } from './skeggi.testkit';

const MARINS = 'marins-de-skeggi', PIRATES = 'pirates-de-port-reaver', KNARR = 'knarr', LANCE = 'lance';
const jouerUnTour = (x: Ouverte): void => drainerCeQuiArrete(x, () => partie.jouerLeTour(x));
const gensDe = (x: Ouverte, faction: string) => effectifDeLaCompagnie(x.partie.etat(), deLaFaction(sauver(x).data, faction).id);
const lancesDe = (x: Ouverte) => gensDe(x, MARINS).flatMap((h) => h.items ?? []).filter((i) => i.trappingId === LANCE).reduce((n, i) => n + (i.qty ?? 1), 0);

it('à l’ouverture, trois marins à la Playa et quatre pirates à Port Reaver, un knarr à quai et de quoi le mener à la voile', () => {
  const x = partie.ouvrir(1);
  try {
    for (const [faction, lieu, effectif] of [[MARINS, 'playa', 3], [PIRATES, 'port-reaver', 4]] as const) {
      const gens = gensDe(x, faction), s = x.partie.etat();
      expect(gens).toHaveLength(effectif);
      expect(s.possessions.filter((p) => gens.some((h) => h.id === p.ownerId))).toMatchObject([{ nature: 'navire', vehicleId: KNARR, location: { kind: 'au-lieu', ref: { lieu } } }]);
      expect(gens.filter((h) => hasSkillAdvance(h, { id: 'voile', spec: 'drakkar' }, s.catalogue)).length, 'la voile en demande deux').toBeGreaterThanOrEqual(2);
    }
  } finally {
    x.partie.fermer();
  }
}, 60_000);

it('les marins prennent les lances d’Aldegonde, les livrent à Port Reaver par la mer et rentrent, sans rien montrer des ports à qui ne les connaît pas', () => {
  const x = leGroupeALaTour();
  try {
    x.partie.envoyer({ type: 'ouvrirLeLieu', args: [] });
    const lieux: (string | undefined)[] = [], lances: number[] = [];
    for (let i = 0; i < 3; i++) {
      jouerUnTour(x);
      lieux.push(deLaFaction(sauver(x).data, MARINS).position?.lieu);
      lances.push(lancesDe(x));
    }
    expect(lieux).toEqual(['playa', 'port-reaver', 'playa']);
    expect(lances).toEqual([10, 0, 0]);
    const s = x.partie.etat();
    expect(visiblePlaces(s.worldMap!, conditionCtxDe(s)).map((p) => p.id)).not.toContain('port-reaver');
    expect(s.journal.filter((e) => !e.ailleurs && JSON.stringify(e).includes(deLaFaction(sauver(x).data, PIRATES).id)), 'le journal du groupe ignore les pirates').toEqual([]);
  } finally {
    x.partie.fermer();
  }
}, 180_000);
