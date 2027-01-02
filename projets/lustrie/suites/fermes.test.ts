/** Les dix fermes de Skeggi et les structures qu'elles nourrissent, comptées sur toute la ville. Lustria 86 l.19, l.30 ; MyEdO/game#7733 */
import { afterEach, describe, expect, it } from 'vitest';
import { ravitaillementDuLieu, structuresVacantes } from '../../../src/engine/croissances';
import { garanti } from '../../../src/lib/garanti';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { partie } from '../skeggi';
import { rechargerAvec, type Ouverte } from './skeggi.testkit';

const STRUCTURES = { stockade: ['port-de-la-dodvakt', 'eureka'], 'kings-hill': ['highholt'] };

let o: Ouverte;
afterEach(() => o.partie.fermer());

const lieu = (id: string) => garanti(o.partie.etat().worldMap!.places.find((p) => p.id === id), id, 'lieu de Skeggi');
const monde = () => garanti(conditionCtxDe(o.partie.etat()).monde, 'monde', 'monde de la partie');

/** Les vacants des lieux de `STRUCTURES`. */
const vacants = () => Object.keys(STRUCTURES).flatMap((id) => [...structuresVacantes(lieu(id), monde())]);

describe('le ravitaillement de Skeggi', () => {
  it('à l’ouverture, ses dix fermes nourrissent toute la ville : le port de la Dodvakt, l’Eureka et le Highholt sont en fonction', () => {
    o = ouvrirAuDepartRetenu(partie)(1);
    for (const [id, structures] of Object.entries(STRUCTURES)) expect(lieu(id).services!.map((s) => s.id), 'prémisse : les structures sont bâties').toEqual(expect.arrayContaining(structures));
    expect(lieu('fermes').services!.filter((s) => s.kind.id === 'ferme')).toHaveLength(10);
    expect(vacants()).toEqual([]);
    expect(ravitaillementDuLieu(lieu('stockade'), monde()), 'le même compte de chaque quartier').toBe(ravitaillementDuLieu(lieu('fermes'), monde()));
  });

  it('réduites à une seule, elle ne nourrit plus qu’une des trois', () => {
    o = rechargerAvec(ouvrirAuDepartRetenu(partie)(1), (data) => ({
      ...data,
      worldMap: { ...data.worldMap!, places: data.worldMap!.places.map((p) => (p.id === 'fermes' ? { ...p, services: p.services!.filter((s) => s.kind.id !== 'ferme' || s.id === 'ferme-1') } : p)) },
    }));
    expect(vacants()).toHaveLength(2);
  });
});
