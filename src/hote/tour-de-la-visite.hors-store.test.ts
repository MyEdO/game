/**
 * L'HÔTE DU TOUR ET LA VISITE (MyEdO/game#7015) : `jouerLeTourDeCampagne` s'arrête sur une visite en attente et la laisse
 * à l'appelant, sans combat ; `ouvrirLaRencontre` l'entre à la scène de son lieu, sans combat ; `rendreLaRencontreJouee`
 * la rend sans issue. Carte et scènes CONSTRUITES, banc de l'expédition (`bancDeLExpedition.testkit.ts`).
 */
import { describe, expect, it } from 'vitest';
import { RANGEES, RUINES, carteAuSite } from '../noyau/sites.testkit';
import { defricheurs, jeuAccompagne, lancer, poserLeBancDeLExpedition } from '../bancDeLExpedition.testkit';
import { jouerLeTourDeCampagne, ouvrirLaRencontre, rendreLaRencontreJouee } from './tour';

poserLeBancDeLExpedition();
const JEU = jeuAccompagne();

describe('l’hôte du tour devant une visite (MyEdO/game#7015)', () => {
  it('le tour s’arrête sur la visite et la rend à l’appelant ; ouverte, elle entre à la scène de son lieu sans combat ; rendue sans issue, la file se vide', () => {
    const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), JEU);
    try {
      const c = defricheurs(o);
      const tour = jouerLeTourDeCampagne(o, JEU as never);
      expect([tour.rencontres, o.partie.etat().tourDeCampagne!.rencontres.map((r) => 'visite' in r && r.visite)], 'aucun combat joué ; la visite attend l’appelant')
        .toEqual([[], [c]]);
      const derivee = ouvrirLaRencontre(o, JEU as never);
      try {
        const e = derivee.partie.etat();
        expect({ scene: e.scene?.id, combat: e.battle, groupe: e.compagnieDuGroupe }, 'la scène du lieu, sans combat').toEqual({ scene: `scene-${RUINES}`, combat: null, groupe: c });
      } catch (erreur) {
        derivee.partie.fermer();
        throw erreur;
      }
      const { rapport } = rendreLaRencontreJouee(o, derivee);
      expect(['issue' in rapport, 'site' in rapport, o.partie.etat().tourDeCampagne!.rencontres], 'un rapport de visite, sans issue ; la file vide').toEqual([false, true, []]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);
});
