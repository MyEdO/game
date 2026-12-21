/** L'entrée à la bande d'un candidat engagé (`entrerALaBande`) : transféré à gages à la compagnie du groupe
 *  (`changerDeCompagnie`), il entre au groupe s'il y a place ; au groupe plein, il reste en réserve et le refus se rend.
 *  MyEdO/game#5201 § 1 ; MyEdO/game#5236 */
import { describe, expect, it } from 'vitest';
import { candidatsOfferts, placeDuHeros } from '../../src/noyau';
import { jouerLeJeu } from '../../src/hote/jouerLeJeu';
import { t } from '../../src/i18n';
import { entrerALaBande, leverLaBande, leverLesCandidats, ouvrir } from './partie';

/** La partie de la graine 7, sa bande levée à `membres` membres et un candidat, engagé à gages par son intention
 *  (`candidatsOfferts`), puis entré à la bande. Rend l'entrée, l'état d'après et l'id du candidat. */
function engager(membres: number) {
  const o = ouvrir(7);
  try {
    leverLaBande(o, membres);
    leverLesCandidats(o, 1);
    const [candidat] = candidatsOfferts(o.partie.etat());
    jouerLeJeu(o, candidat!.engagement, null);
    const entree = entrerALaBande(o, candidat!.id);
    return { entree, s: o.partie.etat(), id: candidat!.id };
  } finally {
    o.partie.fermer();
  }
}

describe('l’entrée à la bande d’un candidat engagé', () => {
  it('avec place, il entre au groupe', () => {
    const { entree, s, id } = engager(1);
    expect(entree).not.toHaveProperty('refus');
    expect(placeDuHeros(s, id)).toMatchObject({ ou: 'groupe' });
    expect(s.compagnies.find((c) => c.id === s.compagnieDuGroupe)!.reserve).toEqual([]);
  });

  it('au groupe plein, il reste à la réserve de la compagnie du groupe et le refus se rend', () => {
    const { entree, s, id } = engager(15);
    expect(entree).toEqual({ refus: t('refus.partyFull', { max: 15 }) });
    expect(placeDuHeros(s, id)).toMatchObject({ ou: 'reserve', compagnie: s.compagnieDuGroupe });
    expect(s.party).toHaveLength(15);
  });
}, 60_000);
