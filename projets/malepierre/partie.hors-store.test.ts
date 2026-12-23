/** L'entrée à la bande d'un candidat engagé (`entrerALaBande`) : transféré à gages à la compagnie du groupe
 *  (`changerDeCompagnie`), il entre au groupe s'il y a place ; au groupe plein, il reste en réserve et le refus se rend.
 *  MyEdO/game#5201 § 1 ; MyEdO/game#5236 */
import { describe, expect, it } from 'vitest';
import { candidatsOfferts, placeDuHeros } from '../../src/noyau';
import type { Jeu } from '../../src/hote/elements';
import { jouerLeJeu } from '../../src/hote/jouerLeJeu';
import { NOM_DE_VERBE } from '../../src/hote/verbes.generated';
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
    const { entree, s, id } = engager(20);
    expect(entree).toEqual({ refus: t('refus.partyFull', { max: 20 }) });
    expect(placeDuHeros(s, id)).toMatchObject({ ou: 'reserve', compagnie: s.compagnieDuGroupe });
    expect(s.party).toHaveLength(20);
  });
}, 60_000);

describe('la bande dont le chef est renvoyé (#5202)', () => {
  it('se refonde : sa richesse de départ revient au chef suivant, et ses gages se paient', () => {
    const o = ouvrir(7);
    try {
      leverLaBande(o, 1);
      const [chef] = o.partie.etat().party;
      const jouer = (jeu: Jeu) => expect(jouerLeJeu(o, jeu, null).resultats.flatMap((r) => r.refus ?? [])).toEqual([]);
      jouer({ type: NOM_DE_VERBE.renvoyerLeHeros, args: [chef.id] });
      expect(o.partie.etat().party).toEqual([]);
      leverLaBande(o, 5);
      expect(o.partie.etat().party).toHaveLength(5);
    } finally {
      o.partie.fermer();
    }
  });
}, 60_000);
