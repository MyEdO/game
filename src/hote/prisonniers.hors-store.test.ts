/**
 * LES PRISONNIERS EN SCÈNE (MyEdO/game#7707 ; MyEdO/game#7801) : ceux que chaque service montre debout, sa feuille et ses voies (`garderEnScene`),
 * pour ceux que le groupe garde et pour les siens captifs.
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from './partie';
import type { TenueAuCommerce } from './commerce';
import { dits, voies, vus } from './domaineEnScene.testkit';
import { garderEnScene } from './prisonniers';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import type { Jeu } from '../noyau/etat';
import { SOLDAT, deJours, fermer, garnison, groupeDe, partie, sousLesFactionsDeTest } from '../bancDeLaGarde.testkit';
import { A, D, jouerLesOps } from '../noyau/tourDeCampagne.testkit';
import { heros } from '../noyau/herosDeRencontre.testkit';

const [LA_GUILDE, LA_LIGUE] = LIVRE_DES_FACTIONS['factions.json'];
sousLesFactionsDeTest([{ ...LA_GUILDE, captifs: 'rancon' }, { ...LA_LIGUE, captifs: 'enrolement' }]);

/** Le groupe tient A, clos, aux dix hommes ; la Ligue tient D. */
function seigneur(): PartieAuGroupe {
  const o = partie({ [A]: garnison(2), [D]: garnison(5) }, { sous: deJours(1), enceintes: [A], tenants: { [D]: LIGUE }, party: [heros('meneur', 40, []), heros('lena', 40, [])] });
  jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: groupeDe(o) }, faction: { id: GUILDE } } as never, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: A } } } as never,
    { op: 'changerDeTenant', lieu: { lieu: { id: A } }, tenant: { compagnie: { id: groupeDe(o) } } } as never);
  return o;
}
const LOTS = (s: Jeu): Jeu['postesDesLieux'] => ({ ...s.postesDesLieux, [A]: { prisonniers: [
  { id: 'konrad', faction: { id: LIGUE }, depuis: s.gameTime - 3 * 1440, hommes: garnison(1), chef: { lieu: D as never, poste: 'garnison', nom: 'Konrad' } },
  { id: 'rang', faction: { id: LIGUE }, depuis: s.gameTime, hommes: { garnison: [{ id: SOLDAT, count: 24 }] } },
] } });
const lenaPrise = (s: Jeu): Partial<Jeu> => ({
  party: s.party.filter((h) => h.id !== 'lena'),
  detenus: [{ heros: s.party.find((h) => h.id === 'lena')!, compagnie: s.compagnieDuGroupe, lieu: { lieu: D as never }, geole: 'poste', gravite: 'mineur', depuis: s.gameTime - 5 * 1440, amende: 480, captif: {} }],
});
const page = (s: Jeu, tenue: TenueAuCommerce = {}) => garderEnScene(s, tenue)!;

describe('les prisonniers en scène', () => {
  it('sans prisonnier ni captif des siens, l’écran ne s’ouvre pas', () => {
    const o = seigneur();
    fermer(o, () => expect(garderEnScene(o.partie.etat(), {})).toBeNull());
  });

  it('un chef captif et une troupe : qui ils sont, ce qu’ils valent, leur garde, et les sorts que rien ne ferme', () => {
    const o = seigneur();
    fermer(o, () => {
      const s: Jeu = { ...o.partie.etat(), postesDesLieux: LOTS(o.partie.etat()) };
      const chef = page(s);
      expect(vus(chef)).toEqual([['Konrad', expect.stringMatching(/ · \d/), 1], ['La garnison', expect.stringMatching(/^24 hommes · /), 5]]);
      expect(chef.feuille.sous).toBe('Commandait la garnison de Lieu 3');
      expect(dits(chef)).toEqual([expect.stringMatching(/^Les siens ligue$/i), 'Pris il y a 3 jours', 'Trop peu de gardes : 5 s’échapperont à la fin du tour.']);
      expect(chef.comptes!.map((c) => c.valeur)).toEqual(['4 gardes', '25 prisonniers', expect.any(String)]);
      expect(voies(chef).map((b) => [b.libelle, b.refus])).toEqual([
        ['Demander rançon', 'Les siens n’ont pas cette somme.'], ['L’échanger', 'Les siens ne tiennent aucun des vôtres.'], ['L’enrôler', null], ['Le livrer à la justice', 'La justice n’a rien à lui reprocher.'], ['Le relâcher', null],
      ]);
      expect(voies(chef).map((b) => b.presse)).toEqual([false, false, true, false, false]);
      const troupe = page(s, { choisi: 'captif/rang' });
      expect(voies(troupe)[2]).toMatchObject({ libelle: 'Les enrôler', exige: expect.stringMatching(/^Commandement contre Calme · \d+ hommes? et un par DR$/), prix: expect.stringMatching(/^\d+ %$/) });
      expect(voies(troupe)[3].jeu).toMatchObject({ type: 'deciderDuCaptif', args: [groupeDe(o), 'rang', 'liberation'] });
    });
  });

  it('un des siens captif : payer, échanger contre un captif d’au moins son prix, ou s’évader', () => {
    const o = seigneur();
    fermer(o, () => {
      const s = o.partie.etat();
      const seule = page({ ...s, ...lenaPrise(s) });
      expect(seule.debout.map((f) => f.figures), 'son propre visage, non celui d’un inconnu de sa carrière').toEqual([['lena']]);
      expect([seule.feuille.titre, seule.feuille.sous, ...dits(seule)]).toEqual(['lena', expect.stringMatching(/^Aux mains de : ligue$/i), 'Gardé à Lieu 3', 'Pris il y a 5 jours', 'Libre sans rançon dans 4 semaines']);
      expect(voies(seule).map((b) => [b.libelle, b.refus])).toEqual([['Payer la rançon', expect.any(String)], ['Proposer un échange', 'Vous ne gardez aucun des leurs.'], ['Tenter de s’évader', null]]);
      expect(voies(seule)[2]).toMatchObject({ exige: expect.stringMatching(/^Discrétion · .+ · un essai par semaine$/), prix: expect.stringMatching(/^\d+ %$/) });
      const avecLots = page({ ...s, ...lenaPrise(s), postesDesLieux: LOTS(s) }, { service: 'siens' });
      expect(voies(avecLots)[1]).toMatchObject({ refus: null, jeu: { type: 'echangerDesCaptifs', args: [groupeDe(o), 'konrad', 'lena'] } });
      expect(voies(page({ ...s, ...lenaPrise(s), postesDesLieux: LOTS(s) }))[1]).toMatchObject({ refus: null, exige: expect.stringContaining('lena') });
    });
  });
});
