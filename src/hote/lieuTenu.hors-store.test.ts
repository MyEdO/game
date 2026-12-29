/**
 * LE LIEU À TENIR EN ZONES (MyEdO/game#7672) : les services, les textes et les gestes que `zonesDuLieuTenu` donne au gabarit
 * `commerce`, au lieu que le groupe commande et à celui d'un autre.
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from './partie';
import type { TenueAuCommerce } from './commerce';
import { quitteLeLieuTenu, zonesDuLieuTenu } from './lieuTenu';
import type { Bouton, Element, Entite } from './elements';
import type { Jeu } from '../noyau/etat';
import { SOLDAT, deJours, fermer, garnison, groupeDe, guet, milice, partie, sousLesFactionsDeTest, tenue } from '../bancDeLaGarde.testkit';
import { A, B, jouerLesOps } from '../noyau/tourDeCampagne.testkit';
import { heros } from '../noyau/herosDeRencontre.testkit';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { auSiege } from './geste.testkit';

sousLesFactionsDeTest();

const CHEFS = { garnison: { id: SOLDAT, nom: 'Kurt' } };
const zones = (o: PartieAuGroupe, tenueDuLieu: TenueAuCommerce = {}, s: Jeu = o.partie.etat()) => zonesDuLieuTenu(s, tenueDuLieu)!;
const service = (z: ReturnType<typeof zones>, id: string): Entite => z['commerce.services']!.find((x) => x.id === id)!;
const boutons = (e: Entite): Bouton[] => e.page!.elements.filter((x): x is Bouton => x.type === 'bouton');
/** Ce que dit un élément : son texte, ou son libellé et sa valeur. */
const dit = (e: Element): string => (e.type === 'ligne' ? e.texte : e.type === 'puce' ? `${e.libelle} ${e.valeur}` : e.type === 'jauge' ? `${e.libelle} ${e.texte}` : e.type === 'entite' ? `${e.nom} : ${e.elements.map(dit).join(', ')}` : '');
const dits = (es: readonly Element[]) => es.map(dit).filter(Boolean);

describe('le lieu à tenir en zones', () => {
  it('le lieu clos que le groupe tient offre ses quatre services, le lieu ouvert et sans chefs, les hommes et les habitants ; son retour le referme', () => {
    const o = tenue(milice(80, guet(3, garnison(10))), deJours(1), 0, CHEFS);
    fermer(o, () => {
      const z = zones(o);
      expect(z['commerce.services']!.map((x) => x.nom)).toEqual(['Les hommes', 'Travaux de défense', 'Commandement', 'Les habitants']);
      expect(dits(service(z, 'hommes').elements)).toEqual(['La garnison : Soldats de métier, Au poste 10, Aux travaux 0, À remplacer 0', 'Le Guet : Tient les rues, Au complet 3 / 4']);
      expect(boutons(service(z, 'hommes')).map((b) => [b.libelle, b.refus])).toEqual([['Mobiliser', null], ['Laisser au lieu', 'Aucun homme dans vos rangs.']]);
      const [quitter] = z['fenetre.gestes'] as Bouton[];
      expect([quitter.libelle, quitteLeLieuTenu(quitter.jeu!), quitteLeLieuTenu({ type: 'tenir' })]).toEqual(['Quitter le lieu', true, false]);
      const s = o.partie.etat();
      const enB: Jeu = { ...s, compagnies: s.compagnies.map((c) => (c.id === groupeDe(o) ? { ...c, position: { lieu: B } } : c)) };
      expect(zones(o, {}, enB)['commerce.services']!.map((x) => x.id)).toEqual(['hommes', 'habitants']);
    });
  });

  it('l’équipe à composer se lit à la scène avant de partir ; en place, son travail se ferme', () => {
    const o = tenue(guet(1, garnison(10)));
    fermer(o, () => {
      const travaux = (hommes: number) => service(zones(o, { service: 'travaux', voie: 'remplir-les-douves', hommes }), 'travaux');
      expect(dits(travaux(6).elements)[1]).toBe('La garnison : Soldats de métier, Au poste 4, Aux travaux 6, À remplacer 0');
      expect(dits(travaux(6).page!.elements)).toContain('Fini dans 25 jours');
      const s = o.partie.etat();
      const auTravail: Jeu = { ...s, postesDesLieux: { [A]: { travaux: { 'remplir-les-douves': { journees: 0, equipe: { garnison: [{ id: SOLDAT, count: 6 }] } } } } } };
      const voies = service(zones(o, { service: 'travaux' }, auTravail), 'travaux').page!.elements.flatMap((x) => (x.type === 'choix' ? x.valeurs : []));
      expect(voies.map((b) => [b.libelle, b.presse, b.refus])).toEqual(expect.arrayContaining([['Remplir les douves', true, 'Cette équipe est déjà au travail.'], ['Condamner des portes', false, null]]));
    });
  });

  it('un poste vacant dit depuis quand et si son chef est mort, et nomme le héros qui le prendrait', () => {
    const o = tenue(guet(1, garnison(10)), deJours(1), 1, CHEFS);
    fermer(o, () => {
      const s = o.partie.etat();
      const chefs = (jours: number, mort?: true) => service(zones(o, {}, { ...s, postesDesLieux: { [A]: { chefs: { garnison: { id: SOLDAT, vacantDepuis: s.gameTime - jours * 1440, ...(mort ? { mort } : {}) } } } } }), 'chefs');
      expect(dits(chefs(2, true).page!.elements)[3]).toBe('Garnison : Mort il y a 2 jours,  Vacant');
      expect(dits(chefs(0).page!.elements)[3]).toBe('Garnison : Parti aujourd’hui,  Vacant');
      expect(boutons(chefs(2)).map((b) => [b.libelle, b.refus])).toEqual([['meneur prend le poste', null]]);
    });
  });

  it('un chef en poste montre sa loyauté, son estime, ses souvenirs et ce que l’on fait de lui', () => {
    const o = tenue(guet(1, garnison(10)), deJours(1), 1, CHEFS);
    fermer(o, () => {
      const s = o.partie.etat();
      const vie = {
        caractere: 'orgueil', jauges: { 'loyaute-d-un-chef': { score: 44 } }, gestes: { [groupeDe(o)]: { parole: s.gameTime } },
        souvenirs: [{ jauge: 'loyaute-d-un-chef', facteur: 'battu-sans-secours', effet: -23 }, { jauge: 'loyaute-d-un-chef', facteur: 'victoire', effet: 6 }],
      };
      const chefs = service(zones(o, {}, { ...s, postesDesLieux: { [A]: { chefs: { garnison: { ...CHEFS.garnison, vie } } } } as never }), 'chefs');
      expect(dits(chefs.elements)).toEqual(['Kurt : Garnison · sert par orgueil, Loyauté · entamée 44 / 100, Estime pour vous 50 / 100', 'Ces dernières semaines : Battu sans secours −23, Une victoire +6']);
      expect(dits(chefs.page!.elements)).toContain('Garnison : Kurt,  Entamée');
      const voies = chefs.page!.elements.flatMap((x) => (x.type === 'choix' ? x.valeurs : []));
      expect(voies.map((b) => [b.libelle, b.exige, b.prix, b.presse, b.refus])).toEqual([
        ['Parler', 'Vous lui avez déjà parlé cette semaine.', '', true, 'Vous lui avez déjà parlé cette semaine.'],
        ['Faire un présent', 'Pas assez d’argent : il faut 1 couronne 4 pistoles.', '1 CO 4/–', false, 'Pas assez d’argent : il faut 1 couronne 4 pistoles.'],
        ['Demander des hommes', 'Un chef ami en envoie', '', false, 'Il ne vous estime pas assez.'],
        ['Promouvoir', 'À un poste vacant', '', false, 'Aucun poste au-dessus du sien n’est vacant.'],
        ['Relever de son poste', 'C’est un affront', '5 hommes partiraient', false, null],
      ]);
    });
  });

  it('au lieu d’un autre, ses hommes se lisent et leur mobilisation est refusée au nom des compagnons', () => {
    const o = partie({ [A]: garnison(6) }, { party: [heros('meneur', 40, [])] });
    fermer(o, () => {
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: A } } } as never);
      o.partie.etat().ouvrirLeLieu();
      const hommes = service(zones(o), 'hommes');
      expect(boutons(hommes).map((b) => [b.libelle, b.refus])).toEqual([['Mobiliser', 'Vos compagnons ne commandent pas les hommes de ce lieu.']]);
      expect(hommes.page!.elements.some((x) => x.type === 'curseur')).toBe(false);
    });
  });

  it('un village tenu sans un homme ouvre ses constructions ; une construction ordonnée s’y lit, et ferme les autres tant que dure son chantier', () => {
    const meneur = withBourseMoney(heros('meneur', 40, []), { gold: 300, silver: 0, brass: 0 }, idsDeTest);
    const o = partie({}, { party: [meneur], regles: { 'regie-des-lieux': true }, lieux: { [A]: { habitants: 900, taille: 2, richesse: 2 } } });
    fermer(o, () => {
      const groupe = { id: groupeDe(o) };
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: groupe, vers: { lieu: { id: A } } } as never, { op: 'changerDeTenant', lieu: { lieu: { id: A } }, tenant: { compagnie: groupe } } as never);
      o.partie.etat().ouvrirLeLieu();
      const constructions = () => service(zones(o, { service: 'constructions', voie: 'sert/defense' }), 'constructions');
      const voies = () => constructions().page!.elements.flatMap((x) => (x.type === 'choix' ? x.valeurs : []));
      expect(zones(o)['commerce.services']!.map((x) => x.id)).toEqual(['constructions', 'habitants']);
      expect(dits(constructions().elements)).toEqual(['Le chantier : Rien ne s’y bâtit', 'Déjà bâti : 0 construction']);
      expect(voies().map((b) => b.refus)).toContain(null);
      auSiege(o, 'faireBatir', [groupeDe(o), 'fortification']);
      expect(dits(constructions().elements)[0]).toContain('Fortification');
      expect(new Set(voies().map((b) => b.refus !== null)), 'un chantier à la fois').toEqual(new Set([true]));
    });
  });
});
