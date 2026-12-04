/**
 * L'ENTRÉE D'UN TRANSFERT (MyEdO/game#5236) : le héros passé de la réserve d'une compagnie à la compagnie du groupe
 * (`changerDeCompagnie`) y entre à la place de toute recrue de cette compagnie (`entreeDansLaCompagnie`) : au groupe
 * s'il y a place, à la réserve au groupe plein d'un jeu qui en tient une ; le refus annoncé avant l'envoi
 * (`refusDeTransfererLeReserviste`) est celui que rend le verbe. MyEdO/game#5251
 */
import { describe, expect, it } from 'vitest';
import { ENTREES_DU_BANC, ouvrirLeBanc } from './banc.testkit';
import { creerPartie } from './partie';
import { refusDeTransfererLeReserviste } from './partyFlow';
import { engage } from './creation/engagement.testkit';
import { deuxCompagnies } from './compagnies.testkit';
import { placeDuHeros } from './compagnies';

/** Le candidat `m` de la compagnie Candidats passé à la Bande, qui tient une réserve et engage déjà `membres`, par
 *  l'intention `changerDeCompagnie` envoyée à une partie (`creerPartie`) d'un groupe de 3. Rend l'issue, le refus annoncé
 *  avant l'envoi et l'état d'après. */
function transfert(membres: readonly string[]) {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 3, tientUneReserve: true } });
  const { bande, candidats } = deuxCompagnies(banc.getState);
  for (const id of membres) banc.getState().recruterLeHeros(engage(id));
  banc.getState().recruterLeHeros(engage('m'), candidats);
  const p = creerPartie(banc.getState(), ENTREES_DU_BANC);
  try {
    const annonce = refusDeTransfererLeReserviste(p.etat(), 'm', bande);
    const retour = p.envoyer({ type: 'changerDeCompagnie', args: ['m', bande] });
    return { annonce, retour, s: p.etat(), bande };
  } finally {
    p.fermer();
  }
}

describe('l’entrée d’un transfert vers la compagnie du groupe', () => {
  it('avec place, il entre au groupe, à un rang du siège, la réserve de Candidats vidée', () => {
    const { annonce, retour, s } = transfert(['b1']);
    expect(annonce).toBeNull();
    expect(retour).toMatchObject({ issue: 'appliquee' });
    expect(placeDuHeros(s, 'm')).toMatchObject({ ou: 'groupe' });
    expect(s.party.map((h) => h.id)).toEqual(['b1', 'm']);
    expect(s.net.rangs?.m).toBeDefined();
    expect(s.compagnies.flatMap((c) => c.reserve)).toEqual([]);
  });

  it('au groupe plein d’un jeu qui tient une réserve, il entre à la réserve de la compagnie du groupe', () => {
    const { annonce, retour, s, bande } = transfert(['b1', 'b2', 'b3']);
    expect(annonce).toBeNull();
    expect(retour).toMatchObject({ issue: 'appliquee' });
    expect(placeDuHeros(s, 'm')).toMatchObject({ ou: 'reserve', compagnie: bande });
    expect(s.party.map((h) => h.id)).toEqual(['b1', 'b2', 'b3']);
  });
});
