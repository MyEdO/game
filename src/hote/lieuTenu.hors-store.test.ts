/**
 * LE LIEU À TENIR EN SCÈNE (MyEdO/game#7672 ; MyEdO/game#7801) : les services, ceux que chacun montre debout, sa feuille et ses gestes
 * (`tenirEnScene`), au lieu que le groupe commande et à celui d'un autre.
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from './partie';
import type { TenueAuCommerce } from './commerce';
import type { Choix } from './elements';
import { dits, services, voies, vus } from './domaineEnScene.testkit';
import { tenirEnScene } from './lieuTenu';
import type { Jeu } from '../noyau/etat';
import { SOLDAT, deJours, fermer, garnison, groupeDe, guet, milice, partie, seigneurDeA, sousLesFactionsDeTest, tenue } from '../bancDeLaGarde.testkit';
import { A, B, jouerLesOps } from '../noyau/tourDeCampagne.testkit';
import { LIGUE } from '../engine/factionsDeTest.testkit';
import { heros } from '../noyau/herosDeRencontre.testkit';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest } from '../engine/lieuDeTest.testkit';
import { garanti } from '../lib/garanti';
import { auSiege } from './geste.testkit';

sousLesFactionsDeTest();

const CHEFS = { garnison: { id: SOLDAT, nom: 'Kurt' } };
const page = (o: PartieAuGroupe, tenueDuLieu: TenueAuCommerce = {}, s: Jeu = o.partie.etat()) => tenirEnScene(s, tenueDuLieu)!;
const gestes = ({ feuille }: ReturnType<typeof page>) => feuille.gestes!.map((b) => [b.libelle, b.refus]);

describe('le lieu à tenir en scène', () => {
  it('le lieu clos que le groupe tient offre ses quatre services, le lieu ouvert et sans chefs, les hommes et les habitants', () => {
    const o = tenue(milice(80, guet(3, garnison(10))), deJours(1), 0, CHEFS);
    fermer(o, () => {
      const hommes = page(o);
      expect(services(hommes)).toEqual(['Les hommes', 'Les travaux', 'Le commandement', 'Les habitants']);
      expect(vus(hommes)).toEqual([['La garnison', '10 · Kurt', 4], ['Le Guet', '3 · Tient les rues', 3], ['La milice', '80 · Ne quitte pas le lieu', 6]]);
      expect(hommes.debout[1].mesure).toEqual({ nom: 'Au complet', dit: '3 / 4', jauge: [3, 4] });
      expect(hommes.feuille.scores!.map((x) => `${x.nom} ${x.valeur}`)).toEqual(['Au poste 10', 'Aux travaux 0', 'À remplacer 0']);
      expect(gestes(hommes)).toEqual([['Mobiliser un homme', null], ['Laisser au lieu', 'Aucun homme dans vos rangs.']]);
      expect(gestes(page(o, { hommes: 4 }))[0]).toEqual(['Mobiliser 4 hommes', null]);
      const s = o.partie.etat();
      const enB: Jeu = { ...s, compagnies: s.compagnies.map((c) => (c.id === groupeDe(o) ? { ...c, position: { lieu: B } } : c)) };
      expect(services(page(o, {}, enB))).toEqual(['Les hommes', 'Les habitants']);
    });
  });

  it('un lieu qui croît en colonie ouvre d’abord la colonie : son ravitaillement, ce que demande sa croissance, la ruine annoncée', () => {
    const o = tenue(milice(80, guet(3, garnison(10))), deJours(1), 0);
    fermer(o, () => {
      const s = o.partie.etat();
      const colonie: Jeu = {
        ...s, ruinesAnnoncees: { [A]: true },
        worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === A ? { ...p, croissance: { id: 'colonie' as never } } : p)) },
      };
      const vue = page(o, {}, colonie);
      expect(services(vue)[0]).toBe('La colonie');
      expect(vue.comptes).toEqual([
        { id: 'ravitaillement', nom: 'Ravitaillement', valeur: '0' },
        { id: 'palier/Pour une Taille de 2', nom: 'Pour une Taille de 2', mesure: { nom: 'Structures', dit: '0 / 5', jauge: [0, 5] } },
      ]);
      expect(vue.feuille.blocs![0]).toMatchObject({ id: 'menace/0', ton: 'alerte' });
    });
  });

  it('une colonie ouverte offre ses récoltes : le bois dit ce qu’il rend et quand, la chasse ce qu’elle nourrit', () => {
    const o = tenue(guet(3, garnison(48)), deJours(1), 0);
    fermer(o, () => {
      const s = o.partie.etat();
      const colonie: Jeu = { ...s, worldMap: { ...s.worldMap!, places: s.worldMap!.places.map(({ assaut: _, ...p }) => (p.id === A ? { ...p, croissance: { id: 'colonie' as never } } : p)) } };
      const bois = page(o, { service: 'travaux', voie: 'abattage', hommes: 48 }, colonie);
      expect(bois.feuille.titre).toBe('Les travaux');
      expect(voies(bois).map((b) => [b.libelle, b.prix, b.exige])).toEqual([['Abattre la forêt', '+10', 'Bois · 96 journées à faire'], ['Chasser pour la colonie', '+1', 'Ravitaillement · 12 hommes à plein temps']]);
      expect(dits(bois)).toContain('10 Bois dans 2 jours');
      expect(dits(page(o, { service: 'travaux', voie: 'chasse', hommes: 25 }, colonie))).toContain('Ravitaillement +2');
    });
  });

  it('leur poste vidé par un travail, les hommes passent de celui-ci à un autre', () => {
    const o = tenue(guet(3, garnison(48)), deJours(1), 0);
    fermer(o, () => {
      const s = o.partie.etat();
      const colonie: Jeu = {
        ...s, postesDesLieux: { [A]: { travaux: { abattage: { journees: 0, equipe: { garnison: [{ id: SOLDAT, count: 48 }] } } } } },
        worldMap: { ...s.worldMap!, places: s.worldMap!.places.map(({ assaut: _, ...p }) => (p.id === A ? { ...p, croissance: { id: 'colonie' as never }, effectif: { garnison: [] } } : p)) },
      };
      const chasse = page(o, { service: 'travaux', voie: 'chasse', hommes: 24 }, colonie);
      expect(dits(chasse)).toContain('Ravitaillement +2');
      const affecter = garanti(voies(chasse).find((b) => b.id === 'chasse'), 'chasse', 'travail offert');
      expect(affecter.jeu).toMatchObject({ args: [groupeDe(o), { nombre: 24, de: { travail: 'abattage' }, vers: { travail: 'chasse' } }] });
    });
  });

  it('les structures pareilles se comptent sur une ligne, l’inoccupée à part', () => {
    const o = tenue(guet(1, garnison(10)), deJours(1), 0);
    fermer(o, () => {
      const s = o.partie.etat();
      const ferme = (id: string) => ({ id: etablissementDeTest(id), kind: { id: 'ferme' as never }, niveau: 1 });
      const colonie: Jeu = { ...s, worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === A ? { ...p, croissance: { id: 'colonie' as never }, services: ['ferme', 'ferme-2', 'ferme-3'].map(ferme) } : p)) } };
      const { feuille } = page(o, {}, colonie);
      expect(feuille.blocs!.filter((b) => b.id.startsWith('etablissement/'))).toEqual([expect.objectContaining({ id: 'etablissement/ferme', libelle: 'Ferme ×3' })]);
    });
  });

  it('l’équipe à composer se voit debout avant de partir ; en place, son travail se ferme', () => {
    const o = tenue(guet(1, garnison(10)));
    fermer(o, () => {
      const composee = page(o, { service: 'travaux', voie: 'remplir-les-douves', hommes: 6 });
      expect(vus(composee)).toEqual([['Aux travaux', '6 hommes', 3], ['La garnison', '4 · Au poste', 3], ['Le Guet', '1 · Au poste', 1]]);
      expect(dits(composee)).toContain('Fini dans 25 jours');
      const s = o.partie.etat();
      const auTravail: Jeu = { ...s, postesDesLieux: { [A]: { travaux: { 'remplir-les-douves': { journees: 0, equipe: { garnison: [{ id: SOLDAT, count: 6 }] } } } } } };
      expect(voies(page(o, { service: 'travaux' }, auTravail)).map((b) => [b.libelle, b.presse, b.refus]))
        .toEqual(expect.arrayContaining([['Remplir les douves', true, 'Cette équipe est déjà au travail.'], ['Condamner des portes', false, null]]));
    });
  });

  it('un poste vacant dit depuis quand et si son chef est mort, ne montre personne, et nomme le héros qui le prendrait', () => {
    const o = tenue(guet(1, garnison(10)), deJours(1), 1, CHEFS);
    fermer(o, () => {
      const s = o.partie.etat();
      const chefs = (jours: number, mort?: true) => page(o, { service: 'chefs' }, { ...s, postesDesLieux: { [A]: { chefs: { garnison: { id: SOLDAT, vacantDepuis: s.gameTime - jours * 1440, ...(mort ? { mort } : {}) } } } } });
      expect(vus(chefs(2, true))[0]).toEqual(['Mort il y a 2 jours', 'Garnison · Vacant', 0]);
      expect(vus(chefs(0))[0]).toEqual(['Parti aujourd’hui', 'Garnison · Vacant', 0]);
      expect(voies(chefs(2)).map((b) => [b.libelle, b.refus])).toEqual([['meneur prend le poste', null]]);
    });
  });

  it('un poste vacant s’offre à chaque héros du groupe, le meilleur au Commandement d’abord, à son score', () => {
    const party = ([['meneur', 30], ['capitaine', 50], ['guide', 20]] as const).map(([id, sociabilite]) => { const h = heros(id, 40, []); h.characteristics.sociabilite = sociabilite; return h; });
    const o = seigneurDeA(LIGUE, { party });
    fermer(o, () => {
      const s = o.partie.etat();
      const { feuille } = page(o, { service: 'chefs' }, { ...s, postesDesLieux: { ...s.postesDesLieux, [A]: { chefs: { garnison: { id: SOLDAT, vacantDepuis: s.gameTime } } } } });
      const [offre] = feuille.blocs as Choix[];
      expect(offre.libelle).toBe('Qui prend ce poste ?');
      expect(offre.valeurs.map((b) => [b.libelle, b.exige, b.prix, b.presse, b.refus, 'type' in b.jeu && b.jeu.args[1]])).toEqual([
        ['capitaine prend le poste', 'Commandement', '50', true, null, 'capitaine'],
        ['meneur prend le poste', 'Commandement', '30', false, null, 'meneur'],
        ['guide prend le poste', 'Commandement', '20', false, null, 'guide'],
      ]);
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
      const chefs = page(o, { service: 'chefs' }, { ...s, postesDesLieux: { [A]: { chefs: { garnison: { ...CHEFS.garnison, vie } } } } } as never);
      expect(chefs.debout[0]).toMatchObject({ nom: 'Kurt', sous: 'Garnison', tenu: true, mesure: { nom: 'Loyauté', dit: 'Entamée', jauge: [44, 100] } });
      expect([chefs.feuille.titre, chefs.feuille.sous, chefs.feuille.scores!.map((x) => `${x.nom} ${x.valeur}`)]).toEqual(['Kurt', 'Garnison · sert par orgueil', ['Les hommes 10', 'Loyauté 44', 'Estime pour vous 50']]);
      expect(dits(chefs)).toEqual(['Ces dernières semaines : Battu sans secours −23, Une victoire +6']);
      expect(voies(chefs).map((b) => [b.libelle, b.exige, b.prix, b.presse, b.refus])).toEqual([
        ['Parler', '', '', true, 'Vous lui avez déjà parlé cette semaine.'],
        ['Faire un présent', 'Une fois par semaine', '1 CO 4/–', false, 'Pas assez d’argent : il faut 1 couronne 4 pistoles.'],
        ['Demander des hommes', undefined, '', false, 'Il ne vous estime pas assez.'],
        ['Promouvoir', undefined, '', false, 'Aucun poste au-dessus du sien n’est vacant.'],
        ['Relever de son poste', 'C’est un affront', '5 hommes partiraient', false, null],
      ]);
    });
  });

  it('au lieu d’un autre, ses hommes se lisent et leur mobilisation est refusée au nom des compagnons', () => {
    const o = partie({ [A]: garnison(6) }, { party: [heros('meneur', 40, [])] });
    fermer(o, () => {
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: A } } } as never);
      o.partie.etat().ouvrirLeLieu();
      const hommes = page(o);
      expect(gestes(hommes)).toEqual([['Mobiliser', 'Vos compagnons ne commandent pas les hommes de ce lieu.']]);
      expect(hommes.feuille.blocs).toEqual([]);
    });
  });

  it('la garnison que l’on ne paie plus, ou à moitié, le dit en tête de la feuille des hommes', () => {
    const o = tenue(guet(1, garnison(10)));
    fermer(o, () => {
      const s = o.partie.etat();
      const dit = (solde: object) => dits(page(o, {}, { ...s, postesDesLieux: { [A]: { solde } } } as never))[0];
      expect([dit({ impayee: { jours: 3 } }), dit({ demie: true })]).toEqual(['La garnison n’est pas payée depuis 3 jours : elle finira par partir.', 'La garnison ne touche que la moitié de sa solde.']);
    });
  });

  it('un village tenu sans un homme ouvre ses constructions ; une construction ordonnée s’y lit, et ferme les autres tant que dure son chantier', () => {
    const meneur = withBourseMoney(heros('meneur', 40, []), { gold: 300, silver: 0, brass: 0 }, idsDeTest);
    const o = partie({}, { party: [meneur], regles: { 'regie-des-lieux': true }, lieux: { [A]: { habitants: 900, taille: 2, richesse: 2 } } });
    fermer(o, () => {
      const groupe = { id: groupeDe(o) };
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: groupe, vers: { lieu: { id: A } } } as never, { op: 'changerDeTenant', lieu: { lieu: { id: A } }, tenant: { compagnie: groupe } } as never);
      o.partie.etat().ouvrirLeLieu();
      const constructions = () => page(o, { service: 'constructions', choisi: 'sert/defense' });
      expect(services(page(o))).toEqual(['Constructions', 'Les habitants']);
      const avant = constructions();
      expect(vus(avant)[0]).toEqual(['Le chantier', 'Rien ne s’y bâtit', 0]);
      expect(avant.comptes![0]).toMatchObject({ nom: 'Déjà bâti', valeur: '0' });
      expect(avant.feuille.sujets!.find((x) => x.tenu)!.nom).toBe('La défense');
      const prise = voies(avant).find((b) => b.presse)!;
      expect([prise.refus, gestes(avant)]).toEqual([null, [[`Bâtir : ${prise.libelle}`, null]]]);
      expect(gestes(page(o, { service: 'constructions', choisi: 'sert/defense', voie: 'fortification' }))).toEqual([['Bâtir : Fortification', null]]);
      auSiege(o, 'faireBatir', [groupeDe(o), 'fortification']);
      const ouvert = constructions();
      expect(vus(ouvert)[0]).toEqual(['Le chantier', 'Fortification', 3]);
      expect(ouvert.debout[0].mesure).toMatchObject({ nom: 'Fini dans', dit: '20 jours' });
      expect([new Set(voies(ouvert).map((b) => b.refus !== null)), ouvert.feuille.gestes], 'un chantier à la fois').toEqual([new Set([true]), []]);
    });
  });
});
