/**
 * Le voyage en mer (#4411) : une journée sur la mer des Griffes et son Test d'équipage, puis les arrêts qui la suspendent
 * (la relâche au port, le conseil de bord et sa paie, la fuite de vapeur) (`../../voyage.md`, sections `voyage-en-mer`,
 * `mer-*`). Tests d'équipage : MDG 72 l.6-28, MDG 73 l.7-11 ; vent : MDG 63 l.112-123 ; progression : MDG 78 l.77 ; relâche :
 * MDG 79 l.164, MDG 74 l.29-71 ; conseil de bord : MDG 74 l.9-48 ; fuite de vapeur : MDG 56 l.128-134 ;
 * `src/noyau/voyageEnMer/`, `PendingCouncil`, `resolveVesselWeek`, `tickCampaignVesselWeek` (`src/noyau/conseilDeBord.ts`) ;
 * cadence : `voyageEnVue` (`src/noyau/voyageEnVue.ts`).
 */
import type { Element, Entite } from '../../../../../../src/hote/elements.ts';
import { RESERVES, type Id } from './compagnie.ts';
import { reservesDuJet } from './dome.ts';
import { bouton, choix, entite, jet, ligne, portrait, puce } from './elements.ts';
import type { Ecran } from './maquette.ts';
import { parts } from './negoce.ts';
import { cadence, carte, commettre, compagnie, evenement, journee, navire, testDeLaRoute, voyage, type Dits, type Temps } from './route.ts';

const GRIFFES = { titre: 'La mer des Griffes', de: 'Salzenmund', vers: 'Erengrad' };
const TROISIEME: Temps = { jour: 'Wellentag', date: '21 Sigmarzeit · 3ᵉ jour en mer', meteo: 'nautique/vent', moment: 'Brise fraîche, vent latéral', arche: 'arche-midi' };
/** Le huitième jour, une semaine à régler. */
const HUITIEME = (moment: string): Temps => ({ jour: 'Aubentag', date: '26 Sigmarzeit · 8ᵉ jour en mer', meteo: 'nautique/vent', moment, arche: 'arche-crepuscule' });
const en = (temps: Temps, part: number, corps: Element[], dits?: Dits): Element[] => [...journee('traversee', temps, { ...GRIFFES, part, nuits: [0.1, 0.2], reste: ['385', 'milles'] }), ...corps, ...(dits ? [compagnie(dits)] : [])];
/** Ce qu'un poste apporte au Test d'équipage. */
const role = (id: Id, nom: string, dr: string): Entite => ({ ...entite(`role/${id}`, nom, [portrait(id), puce('dr', 'DR', dr)]), reserves: reservesDuJet(RESERVES[id]) });
const VAPEUR = testDeLaRoute('aldric', 'Aldric', 'Initiative', 38, { poste: { nom: 'Au moteur' } });

export default {
  etats: [
    voyage('voyage-en-mer', 'traversee', en(TROISIEME, 0.3, [
      cadence('commande'), ...evenement('En mer · Journée en mer', 'Brise fraîche par le travers : la cogue vire de bord et garde son cap. L’équipage tient la cadence, la côte du Nordland s’efface.'),
      navire('La Sterne', [['coque', 'Coque', '50 / 50', 1], ['moral', 'Moral', '75', 0.75], ['eau', 'Eau douce', '2 900 L'], ['vivres', 'Vivres', '735 rations']]),
    ], {
      bjorn: ['Vigie : rien que des mouettes à l’horizon', 'interface/oeil'], mira: ['Timonier : vire de bord sans perdre le vent', 'action/tenir-la-barre'],
      aldric: ['Navigateur : fait le point à midi, le cap est bon', 'interface/etoile'], greta: ['Capitaine : tient l’équipage à la manœuvre', 'objet/couronne'],
    }), {
      survol: 'heros/mira',
      portes: { mira: [{ ...jet('jet', { libelle: 'Progression', poste: { nom: 'Test d’équipage' }, resultat: '6', dr: '+6 DR', ton: 'reussite' }),
        page: entite('roles', 'Progression', [role('greta', 'Greta Hartmann, Capitaine', '+2 DR ×2'), role('mira', 'Mira, Timonier', '+1 DR'), role('aldric', 'Aldric, Navigateur', '+1 DR')]) }] },
      zones: { 'exploration.gestes': [
        { ...bouton('dossier', 'Dossier du navire', { type: 'ouvrir', args: ['dossier'] }), icone: 'nautique/coque', place: 'ecrans' }, { ...bouton('postes', 'Postes de bord', { type: 'ouvrir', args: ['postes'] }), icone: 'nautique/cordage', place: 'ecrans' }] },
    }),
    voyage('mer-relache', 'traversee', en(HUITIEME('Brise légère, à quai'), 1, [
      ligne('relache/port', 'Erengrad · à l’accostage'),
      ligne('cascade/enjeu', 'Si l’équipage reçoit la permission de faire relâche à terre, lancez 1d100 pour chaque membre d’équipage. Sur un résultat de 04 ou moins, ce membre ne revient pas sur le bateau.'),
    ], { bjorn: 'compte les marins au bastingage', mira: 'amarre la cogue au quai des Kislévites', aldric: 'range les cartes, le port est levé', greta: 'Capitaine : l’équipage attend sa parole' }), { zones: {
      'fenetre.titre': [ligne('titre', 'Relâche à terre')],
      'fenetre.gestes': [choix('fenetreChoisir@relacheATerre#accorder', 'Relâche', [
        carte('relache', 'accorder', 'Accorder la relâche', ['Moral +1d10 au prochain conseil', 'désertion sur 04 ou moins'], { presse: true }),
        carte('relache', 'refuser', 'Refuser la relâche', ['Moral –2d10 au prochain conseil', 'l’équipage reste à bord'])]), commettre('Accorder la relâche')],
    } }),
    voyage('mer-conseil-de-bord', 'traversee', en(HUITIEME('Brise légère, vent arrière'), 0.8, [
      navire('La Sterne', [['marins', 'Marins', '15']]),
      puce('conseil/solde', 'Solde due pour une semaine', '46 CO 16/–'),
      ligne('cascade/enjeu', 'Un équipage bien dirigé, bien nourri, payé régulièrement et protégé contre le danger et la maladie va sans doute rester fidèle à son capitaine.'),
      ...parts([['bjorn', 'Bjorn', '11 CO 14/–', '30 CO'], ['mira', 'Mira', '11 CO 14/–', '18 CO'], ['aldric', 'Aldric', '11 CO 14/–', '25 CO'], ['greta', 'Greta', '11 CO 14/–', '12 CO']], '46 CO 16/–'),
    ], { bjorn: 'compte les pistoles sur le tonneau', mira: 'tient le rôle d’équipage', aldric: 'inscrit la solde au livre de bord', greta: 'Capitaine : préside le conseil' }), { zones: {
      'fenetre.titre': [ligne('titre', 'La paie de la semaine')],
      'fenetre.gestes': [choix('fenetreChoisir@conseil#paie', 'Payer', [
        carte('paie', 'reguliere', 'La paie est régulière', ['Moral +1d10', '46 CO 16/–'], { presse: true }), carte('paie', 'genereuse', 'La paie est généreuse', ['Moral +2d10', '93 CO 12/–'], { refus: 'Bourse insuffisante.' }),
        carte('paie', 'chiche', 'La paie est chiche', ['Moral –2d10', '23 CO 8/–']), carte('paie', 'aucune', 'Pas de paie', ['Moral –3d10', 'rien'])]), commettre('Payer')],
    }, survol: 'genereuse' }),
    voyage('mer-fuite-de-vapeur', 'traversee', en(TROISIEME, 0.3, [
      { type: 'icone', id: 'voyage/fuite', icone: 'voyage/navire-a-voile' },
      ligne('voyage/enjeu', 'Un jet de vapeur jaillit de la chaudière. La personne qui s’occupe du moteur doit réussir un Test d’Initiative sous peine d’être ébouillantée et de subir 1d10–5 Dégâts (1 minimum), qui ignorent l’Armure.', 'alerte'),
      ...VAPEUR.corps,
    ]), { vapeur: true, zones: { 'fenetre.titre': [ligne('titre', 'Voyage')], 'fenetre.etape': [ligne('etape', 'Fuite de vapeur')], 'fenetre.gestes': VAPEUR.gestes } }),
  ],
} satisfies Ecran;
