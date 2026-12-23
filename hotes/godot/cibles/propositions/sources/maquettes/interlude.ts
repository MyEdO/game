/**
 * L'interlude en ville (#4411) : entre deux aventures, chaque héros envoie ses Activités dans un lieu de Bögenhafen ;
 * avant une bataille de masse, le camp de l'armée hors les murs offre celles de la préparation (LDB 22 l.5,
 * LDB 23 l.5-15, l.132-240 ; ADE II 08 l.60-108) (`../../lieux-et-nuit.md`, section `interlude`, et `../../combat-suite.md`,
 * section `bataille-de-masse-preparation`).
 */
import type { Bouton, Element, Entite, LieuDuGeste } from '../../../../../../src/hote/elements.ts';
import { groupeAuBandeau, type Id } from './compagnie.ts';
import { bouton, choix, entite, jauge, ligne, puce } from './elements.ts';
import type { Ecran, Interlude } from './maquette.ts';

/** Les lieux de la ville : leur rang du haut au bas de la carte, leur dessin, ce qu'on y fait. */
const LIEUX = {
  camp: { id: 'camp', nom: 'Le camp de l’armée', icone: 'objet/arme', rang: 0, quoi: 'Préparer la bataille', quartier: 'Hors les murs', sous: 'Armée des Personnages 50 · Horde ennemie 55', attend: 'À envoyer au camp' },
  taverne: { id: 'taverne', nom: 'Taverne d’Altstadt', icone: 'repos/chope', rang: 4, quoi: 'Dernières nouvelles', quartier: 'Altstadt', hote: { portrait: 'hote', nom: 'Le tenancier', dit: 'Les bateliers parlent, pour peu qu’on paie la tournée.' } },
  temple: { id: 'temple', nom: 'Temple de Verena', icone: 'navigation/compendium', rang: 2, quoi: 'Recherche de savoir' },
  forge: { id: 'forge', nom: 'La forge', icone: 'navigation/atelier', rang: 1, quoi: 'Passer commande' },
  caserne: { id: 'caserne', nom: 'Caserne du Guet', icone: 'objet/bouclier', rang: 3, quoi: 'Entraînement au combat' },
  comptoir: { id: 'comptoir', nom: 'Comptoir de change', icone: 'marchand/pieces', rang: 5, quoi: 'Opérations bancaires' },
  quais: { id: 'quais', nom: 'Les quais', icone: 'voyage/ancre', rang: 6, quoi: 'Revenus' },
  armes: { id: 'armes', nom: 'Le maître d’armes', icone: 'objet/arme', rang: 7, quoi: 'Entraînement' },
} satisfies Record<string, LieuDuGeste>;
type Lieu = keyof typeof LIEUX;

/** Une Activité : son nom, son dessin, ce que son Test demande, ce qu'elle vaut, la raison qui la ferme. */
interface Activite { id: string; nom: string; dessin: string; test?: string; enjeu?: string; refus?: string }
const REVENUS: Activite = { id: 'revenus', nom: 'Revenus', dessin: 'voyage/ancre' };
const activite = (a: Activite, lieu: Lieu, prise = false): Bouton => ({
  ...bouton(`activite/${a.id}`, a.nom, { type: 'fenetreChoisir', args: ['interlude', 'activite', a.id, 'mira'] }, prise, a.refus ?? null),
  dessin: a.dessin, lieu: LIEUX[lieu], ...(a.refus ? {} : { apercu: { nom: a.nom, faits: a.test, texte: a.enjeu } }),
});
/** L'Activité que mène un héros : ce qu'il y fait, son dessin, son lieu. */
const menee = (nom: string, icone: string, lieu: Lieu, enjeu?: string): Entite =>
  ({ ...entite('composee', nom, [{ type: 'icone', id: 'icone', icone }, ...(enjeu ? [ligne('enjeu', enjeu)] : [])]), lieu: LIEUX[lieu] });
/** Un héros à l'interlude : son Événement, ses Activités sur trois, celle qu'il mène, ses gestes. */
const heros = (id: Id, nom: string, evenement: string, restantes: number, elements: Element[]): Entite =>
  entite(`repit/${id}`, nom, [puce('evenement', 'Événement', evenement), jauge('restantes', 'Activités restantes', restantes, 3), ...elements]);

/** L'interlude à Bögenhafen, Mira choisie : ses `activites` au lieu ouvert, la première prise ; celles qu'offrent les
 *  `autres` lieux, une chacun ; l'envoi au pied, le retour. */
const enVille = (nom: string, ouvert: Lieu, activites: Activite[], envoi: string, retour: string): Interlude => {
  const [prise] = activites, autres = (Object.keys(LIEUX) as Lieu[]).filter((l) => l !== ouvert && l !== 'camp');
  return {
    nom, gabarit: 'lieu-et-voyage', decor: 'ville', kit: 'lieu', tenue: { selection: { membre: 'repit/mira' } },
    zones: {
      'fenetre.titre': [ligne('titre', 'Bögenhafen')], 'fenetre.etape': [], 'fenetre.reglages': [], 'journal.lignes': [], 'groupe.heros': groupeAuBandeau(),
      'fenetre.corps': [
        ligne('repit/semaines', 'Entre deux aventures', 'neutre', 'Une par semaine, trois au plus'),
        ligne('repit/cloture', 'À la reprise, les bourses seront vides : seul l’argent déposé au comptoir est gardé.'),
        heros('bjorn', 'Bjorn', 'Profits abondants', 1, [menee('décharge les barges sur les quais', 'voyage/ancre', 'quais')]),
        heros('mira', 'Mira', 'Rien à signaler', 2, [
          menee(prise.nom, prise.dessin, ouvert, prise.enjeu),
          choix('activite', 'Activité', [...activites.map((a) => activite(a, ouvert, a === prise)), ...autres.map((l) => activite({ ...REVENUS, id: l, nom: LIEUX[l].quoi }, l))]),
          bouton('pratiquer', envoi, { type: 'pratiquerActivite', args: ['mira'] }),
        ]),
        heros('aldric', 'Aldric', 'Enchères ésotériques', 1, [menee('fouille les registres du temple', 'navigation/compendium', 'temple')]),
        heros('greta', 'Greta', 'Festivités', 2, [menee('s’exerce avec les hommes du Guet', 'objet/bouclier', 'caserne')]),
      ],
      'fenetre.gestes': [bouton('reprendre', retour, { type: 'fenetreValider', args: ['interlude'] })],
    },
  };
};

export default {
  etats: [
    enVille('interlude-en-ville', 'taverne', [
      { id: 'nouvelles', nom: 'Dernières nouvelles', dessin: 'journal/dialogue', test: 'Ragot · une Activité', enjeu: 'Une rumeur venue de loin, et une de plus par degré de réussite.' },
      { id: 'dissension', nom: 'Semer la dissension', dessin: 'etat/hemorragique', test: 'Ragot, puis Charme · deux Activités', enjeu: 'Monter le quartier contre un homme, une guilde ou le Guet.' },
    ], 'Envoyer Mira à la taverne', 'Reprendre la route'),
    { ...enVille('bataille-de-masse-preparation', 'camp', [
      { id: 'planification', nom: 'Planification', dessin: 'expedition/cartographie', test: 'Savoir (Guerre) · une Activité · Soutien', enjeu: 'Réussite : +10 à tous les Tests de Puissance de ton armée pendant la bataille, +20 à partir de +6 DR.' },
      { id: 'discours', nom: 'Discours inspirant', dessin: 'journal/dialogue', test: 'Commandement · une Activité' },
      { id: 'reperage', nom: 'Repérage', dessin: 'interface/oeil', test: 'Chevaucher et Perception · une Activité' },
      { id: 'forces', nom: 'Rassembler des forces', dessin: 'navigation/en-ligne', test: 'Commandement, Charme ou Intimidation' },
      { id: 'infiltration', nom: 'Infiltration', dessin: 'interface/cle', refus: 'Exige une Planification réussie au préalable.' },
      { id: 'sabotage', nom: 'Sabotage', dessin: 'feu/flamme', refus: 'Exige un Repérage réussi au préalable.' },
    ], 'Envoyer Mira au camp', 'Livrer bataille'), survol: 'activite/sabotage' },
  ],
} satisfies Ecran;
