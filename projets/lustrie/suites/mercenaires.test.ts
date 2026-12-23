/** Les mercenaires de la Côte : l'offre d'un lieu se paie en route et sert à l'interlude suivant.
 *  HOW 02 l.17, HOW 09 l.7-11, HOW 14 l.5-11 ; MyEdO/game#7489 */
import { afterEach, describe, expect, it } from 'vitest';
import { bourseBrass } from '../../../src/engine/bourse';
import { actorStatus } from '../../../src/engine/social';
import { jouerLeJeu, jouerLeResultat } from '../../../src/hote/jouerLeJeu';
import { entreesDuJeu, ouvrirAuGroupe } from '../../../src/hote/partie';
import { interludeEnVue, lancementDuProjet, paquetDuJeu } from '../../../src/noyau';
import { colons } from '../colons';
import { COTE } from '../cote';
import { JEU, ouvrirLInterlude } from '../partie';
import { pilote } from '../pilote.testkit';

let fermer = () => {};
afterEach(() => fermer());

/** Les colons au lieu `lieu` de la Côte, 100 CO en bourse. */
function auLieu(lieu: string) {
  const o = { ...ouvrirAuGroupe(entreesDuJeu(3, JEU.composition.regles), JEU, () => {}), lignes: 0, jour: null };
  fermer = () => o.partie.fermer();
  const { etat } = o.partie;
  const { catalogue, forgerUnId } = etat();
  const { worldMap, scenes } = paquetDuJeu(COTE);
  const { scene } = worldMap!.places.find((x) => x.id === lieu)!;
  const depart = lancementDuProjet({ worldMap, scenes }, colons(o.partie, forgerUnId, catalogue, 3), scene.id, null);
  jouerLeResultat(o, o.partie.lancer({ ...depart, bourse: { gold: 100, silver: 0, brass: 0 } }), null);
  const bourse = () => etat().party.reduce((n, h) => n + bourseBrass(h), 0);
  /** Prend l'offre et rend ce qu'elle a coûté ; lève son refus. */
  const prendre = (offre: string) => {
    const avant = bourse();
    jouerLeJeu(o, { type: 'prendreLOffre', args: ['lieu-de-divertissement-1', offre] }, null);
    return avant - bourse();
  };
  return { o, etat, prendre, passer: pilote(o).passer };
}

describe('mercenaires de la Côte', () => {
  it('Port Reaver : l’espion elfe payé 3 CO jette son Test à l’interlude, sans dépenser d’Activité', () => {
    const { o, etat, prendre, passer } = auLieu('port-reaver');
    expect(prendre('espion-observe')).toBe(720);
    const [{ heroId }] = etat().pendingOrders;
    jouerLeResultat(o, ouvrirLInterlude(o), null);
    let jete = false;
    passer(() => {
      jete ||= !!etat().pendingCascade?.participants.some((x) => x.kind === 'activiteConfiee');
      return etat().interlude?.phase === 'activities' && !etat().pendingCascade;
    });
    expect(jete).toBe(true);
    expect(etat().pendingOrders).toEqual([]);
    expect(interludeEnVue(etat())!.heros.find((h) => h.id === heroId)?.restantes).toBe(1);
  }, 60_000);

  it('Port Reaver : l’espion elfe payé 9 pistoles aide à l’interlude suivant', () => {
    const { o, etat, prendre, passer } = auLieu('port-reaver');
    expect(prendre('espion-aide-a-observer')).toBe(108);
    jouerLeResultat(o, ouvrirLInterlude(o), null);
    passer(() => etat().interlude?.phase === 'activities' && !etat().pendingCascade);
    expect(Object.values(etat().interlude!.perHero).flatMap((h) => h.modificateurs ?? [])).toContainEqual(
      expect.objectContaining({ op: 'modificateurDActivite', activites: ['observer-une-cible', 'observer-une-cible-5e'], mod: 20 }));
  }, 60_000);

  it('Santa Magritta : la gouvernante refuse un groupe de Statut Bronze', () => {
    const { etat, prendre } = auLieu('santa-magritta');
    expect(new Set(etat().party.map((h) => actorStatus(h, etat().catalogue).tier))).toEqual(new Set(['bronze']));
    expect(() => prendre('gouvernante-reputation')).toThrow('Elle ne servira pas quelqu’un de Statut Bronze.');
  }, 60_000);
});
