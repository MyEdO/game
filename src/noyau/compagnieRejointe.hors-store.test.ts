/**
 * LA COMPAGNIE REJOINTE (MyEdO/game#7024) : à l'écran du lieu, le groupe part avec une compagnie qui s'y tient, ses héros
 * détachés auprès d'elle, et la quitte de même. Carte et scènes CONSTRUITES, banc de l'expédition
 * (`src/bancDeLExpedition.testkit.ts`), gestes joués par la porte des intentions.
 */
import { describe, expect, it } from 'vitest';
import { defricheurs, jeuAccompagne, jeuDeLExpedition, lancer, poserLeBancDeLExpedition, resoudreLeTour } from '../bancDeLExpedition.testkit';
import { auSiege } from '../hote/geste.testkit';
import type { PartieAuGroupe } from '../hote/partie';
import { engage } from './creation/engagement.testkit';
import { compagnieParId, employeurDuGroupe, herosDuGroupeEmployes } from './compagnies';
import { lieuEnVue } from './lieuEnVue';
import { RANGEES, carteAuSite } from './sites.testkit';

poserLeBancDeLExpedition();

/** Le groupe au comptoir, les héros `heros` recrutés, les Défricheurs au même lieu, l'écran du lieu ouvert. */
function auComptoir(heros: readonly string[], jeu = jeuAccompagne()): { o: PartieAuGroupe; c: string } {
  const o = lancer(carteAuSite({ rangee: RANGEES.profanee }), jeu);
  const c = defricheurs(o, false);
  for (const id of heros) o.partie.etat().recruterLeHeros(engage(id));
  o.partie.etat().ouvrirLeLieu();
  return { o, c };
}
const auLieu = (o: PartieAuGroupe) => lieuEnVue(o.partie.etat())!.compagnies.map((x) => [x.id, x.geste.id, x.geste.refus]);
const choisir = (o: PartieAuGroupe, axe: 'rejoindre' | 'quitter', c: string) => auSiege(o, 'fenetreChoisir', ['ecranDuLieu', axe, c]);

describe('la compagnie rejointe à l’écran du lieu', () => {
  it('le groupe part avec elle : ses héros passent à sa réserve, elle l’emploie, et l’écran n’offre plus que de la quitter', () => {
    const { o, c } = auComptoir(['r1']);
    try {
      expect(auLieu(o)).toEqual([[c, 'rejoindre', null]]);
      choisir(o, 'rejoindre', c);
      const s = o.partie.etat();
      expect({ groupe: s.party, employeur: employeurDuGroupe(s)?.id, employes: herosDuGroupeEmployes(s, c).map((h) => h.id) })
        .toEqual({ groupe: [], employeur: c, employes: ['r1'] });
      expect(auLieu(o)).toEqual([[c, 'quitter', null]]);
      choisir(o, 'quitter', c);
      expect({ groupe: o.partie.etat().party.map((h) => h.id), employeur: employeurDuGroupe(o.partie.etat()) }).toEqual({ groupe: ['r1'], employeur: undefined });
      expect(auLieu(o)).toEqual([[c, 'rejoindre', null]]);
    } finally {
      o.partie.fermer();
    }
  });

  it('en route avec elle, le groupe ne la quitte plus : elle n’est plus à son lieu', () => {
    const { o, c } = auComptoir(['r1']);
    try {
      choisir(o, 'rejoindre', c);
      resoudreLeTour(o);
      expect(compagnieParId(o.partie.etat(), c)!.position).not.toEqual(compagnieParId(o.partie.etat(), o.partie.etat().compagnieDuGroupe)!.position);
      if (!o.partie.etat().lieuOuvert) o.partie.etat().ouvrirLeLieu();
      expect(auLieu(o).filter(([, , refus]) => refus === null)).toEqual([]);
    } finally {
      o.partie.fermer();
    }
  });

  it('un groupe sans héros, ou un jeu sans réserve, ne rejoint personne', () => {
    for (const { o } of [auComptoir([]), auComptoir(['r1'], jeuDeLExpedition())]) {
      try {
        expect(auLieu(o)).toEqual([]);
      } finally {
        o.partie.fermer();
      }
    }
  });
});
