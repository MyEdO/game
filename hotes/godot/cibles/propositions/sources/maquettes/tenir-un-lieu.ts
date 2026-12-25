/**
 * Tenir un lieu (#7672) : Grünburg, dont le groupe commande la garnison, à la page de ses services : ses hommes par poste,
 * ses travaux de défense, ses chefs, ses habitants ; le même lieu vu d'un groupe qui n'y commande rien
 * (MSRC 13 l.276-282 ; EERC 103 l.11-41 ; EERC 104 l.25 ; EERC 108 l.5-17 ; ADE II 08 l.55-56).
 */
import type { Bouton, Element, Entite, Jeu } from '../../../../../../src/hote/elements.ts';
import { bouton, choix, entite, jauge, ligne, puce } from './elements.ts';
import { commerce } from './negoce.ts';
import type { Commerce, Ecran } from './maquette.ts';

/** Les services d'un lieu que l'on tient, leur dessin. */
const SERVICES = { hommes: ['Les hommes', 'objet/bouclier'], travaux: ['Travaux de défense', 'objet/marteau'], chefs: ['Commandement', 'objet/couronne'], habitants: ['Les habitants', 'scenario/village'] } as const;
const PIED = 'Vous commandez la garnison de Grünburg.', DEHORS = 'Vos compagnons ne commandent pas les hommes de ce lieu.';

/** Le lieu ouvert sur le service `ouvert` : ce qui se pose dans sa scène, sa `page`, le choix tenu ; `pied`, la note du rail. */
const tenir = (nom: string, ouvert: keyof typeof SERVICES, scene: Entite[], page: Entite, { choisi, pied = PIED }: { choisi?: string; pied?: string } = {}): Commerce => ({
  ...commerce(nom, 'champ', {
    'exploration.lieu': [{ ...entite('lieu', 'Grünburg', [ligne('sous', 'Ville close · Reikland'), ligne('services', 'Tenir le lieu'), ligne('pied', pied),
      ...(pied === PIED ? [{ ...puce('greta', 'commande la garnison', null), icone: 'objet/couronne' }] : [])]), icone: 'scenario/siege' }],
    'commerce.services': Object.entries(SERVICES).map(([id, [n, icone]]) => ({ ...entite(id, n, id === ouvert ? scene : []), icone, ...(id === ouvert ? { page } : {}) })),
  }, 'Quitter le lieu', { service: ouvert, ...(choisi ? { choisi } : {}) }),
});

const affecter = (...args: unknown[]): Jeu => ({ type: 'affecterDesHommes', args });
/** Un poste à la page : son chef, ses hommes au poste. */
const rang = (id: string, nom: string, chef: string, nombre: number): Entite => entite(`poste/${id}`, nom, [ligne('sous', chef), puce('nombre', 'Au poste', String(nombre))]);
/** Un nombre d'hommes à régler. */
const combien = (libelle: string, valeur: number, max: number): Element => ({ type: 'curseur', id: 'hommes', ton: 'neutre', libelle, valeur, min: 1, max, pas: 1, verbe: 'fenetreChoisir', arguments: ['lieuTenu', 'hommes'], refus: null });

/** Les hommes du lieu, à la scène : la garnison et ce qu'elle a mis aux travaux, le Guet et son complet. */
const hommes = (garnison: number, travaux: number): Entite[] => [
  { ...entite('garnison', 'La garnison', [ligne('sous', 'Soldats de métier'), puce('poste', 'Au poste', String(garnison)), puce('travaux', 'Aux travaux', String(travaux)), puce('manquants', 'À remplacer', '5')]), icone: 'objet/bouclier' },
  { ...entite('guet', 'Le Guet', [ligne('sous', 'Tient les rues'), { ...jauge('presence', 'Au complet', 17, 20) }]), icone: 'interface/oeil' },
];
const postes = (garnison: number, chef: string) => [rang('garnison', 'Garnison', chef, garnison), rang('guet', 'Guet', 'Capitaine du Guet', 17), rang('milice', 'Milice', 'Ne quitte pas le lieu', 100)];

/** Un travail de défense : ce qu'il a reçu de journées, ce qu'il vaut ; `refus`, la raison qui le ferme. */
const travail = (id: string, nom: string, dessin: string, exige: string, prix: string, detail: string, presse = false, refus: string | null = null): Bouton =>
  ({ ...bouton(id, nom, affecter(id), presse, refus), dessin, exige, prix, detail });
/** Un chef de poste : son nom ou sa vacance. */
const chef = (id: string, poste: string, sous: string, etat: string): Entite => entite(`chef/${id}`, poste, [ligne('sous', sous), puce('prix', '', etat)]);

/** Un chef dans la scène : son caractère, sa loyauté envers qui il sert, ce qu'il pense du groupe. */
const portrait = (nom: string, sous: string, palier: string, loyaute: number, estime: number): Entite =>
  ({ ...entite('chef', nom, [ligne('sous', sous), jauge('loyaute', `Loyauté · ${palier}`, loyaute, 100), jauge('estime', 'Estime pour vous', estime, 100)]), icone: 'objet/couronne' });
/** Ce que ses dernières semaines ont fait à un chef. */
const memoire = (...faits: [string, string][]): Entite => ({ ...entite('memoire', 'Ces dernières semaines', faits.map(([nom, effet], i) => puce(`fait-${i}`, nom, effet))), icone: 'journal/dialogue' });
/** Un geste envers un chef : ce qu'il demande, ce qu'il coûte ou vaut. */
const envers = (id: string, nom: string, dessin: string, exige: string, prix: string, presse = false, refus: string | null = null): Bouton =>
  ({ ...bouton(id, nom, { type: 'traiterAvecLeChef', args: [id] }, presse, refus), dessin, exige, prix, detail: exige });

export default {
  etats: [
    tenir('lieu-hommes', 'hommes', hommes(15, 5), entite('page', 'Grünburg', [
      ligne('titre', 'Les hommes du lieu'), ligne('sous', '132 hommes au poste · 5 aux travaux'), ligne('note', 'Les hommes mobilisés marchent avec votre compagnie.'),
      ...postes(15, 'Greta Hartmann'), rang('rangs', 'Vos rangs', 'Marchent avec vous', 0), combien('Soldats à mobiliser', 10, 15),
      puce('reste', 'Restent à la garnison', '5'), puce('solde', 'Solde par jour', '1 CO 10/–', '10 à 3/–'),
      bouton('mobiliser', 'Mobiliser', affecter('garnison', 'rangs', 10)), bouton('rejoindre', 'Laisser au lieu', affecter('rangs', 'garnison', 10), false, 'Aucun homme dans vos rangs.'),
    ]), { choisi: 'poste/garnison' }),
    tenir('lieu-travaux', 'travaux', [
      { ...entite('chantiers', 'Les défenses', [ligne('sous', 'Au prochain siège'), puce('puissance', 'Puissance gagnée', '+4'), jauge('portes', 'Portes condamnées', 120, 300)]), icone: 'scenario/siege' },
      hommes(5, 15)[0],
    ], entite('page', 'Grünburg', [
      ligne('titre', 'Travaux de défense'), ligne('sous', 'Une journée par homme et par jour'), ligne('note', 'Un homme aux travaux ne garde plus son poste.'),
      choix('voies', 'Le travail', [
        travail('affecter', 'Condamner des portes', 'interface/verrou', '180 journées à faire · 100 hommes par jour au plus', '+10', 'Terminé, ce travail ajoute 10 à la Puissance du lieu assiégé.', true),
        travail('faubourgs', 'Raser les faubourgs', 'objet/marteau', '1 000 journées à faire · mécontente les habitants', '+5', 'Terminé, ce travail ajoute 5 à la Puissance du lieu assiégé et retire 3d10 à la Popularité.'),
        travail('douves', 'Remplir les douves', 'meteo/pluie', '150 journées · fini', '+4', '', false, 'Ce travail est fini : Remplir les douves.'),
      ]),
      combien('Soldats au travail', 15, 20), puce('fin', 'Fini dans', '12 jours', '15 hommes'),
    ])),
    tenir('lieu-chefs', 'chefs', hommes(15, 5), entite('page', 'Grünburg', [
      ligne('titre', 'Le commandement'), ligne('sous', 'Un chef par poste'), ligne('note', 'Sans chef une semaine, un homme du rang prend la place.'),
      chef('garnison', 'Garnison', 'Greta Hartmann', 'En poste'), chef('guet', 'Guet', 'Mort il y a 2 jours', 'Vacant'), chef('milice', 'Milice', 'Chef de la Garde', 'En poste'),
      puce('effet', 'Le chef du Guet commande', '17 hommes'),
      bouton('prendre', 'Aldric prend le poste', { type: 'prendreLePoste', args: ['groupe', 'aldric', 'guet'] }), bouton('quitter', 'Quitter un poste', { type: 'quitterLeCommandement', args: ['groupe', 'greta'] }),
    ]), { choisi: 'chef/guet' }),
    tenir('chef-mecontent', 'chefs', [portrait('Konrad Weiss', 'Garnison · sert par orgueil', 'entamée', 44, 52), memoire(['Battu sans secours', '−23'], ['Ses soldats mis aux travaux', '−14'], ['Une victoire', '+6'])], entite('page', 'Grünburg', [
      ligne('titre', 'Le commandement'), ligne('sous', 'Un chef par poste'), ligne('note', 'À bout de loyauté, un chef change de camp avec ses hommes.'),
      chef('garnison', 'Garnison', 'Konrad Weiss', 'Entamée'), chef('guet', 'Guet', 'Hanna Sievers', 'Solide'), chef('milice', 'Milice', 'Chef de la Garde', 'Solide'),
      choix('voies', 'Ce chef', [
        envers('parler', 'Parler', 'journal/dialogue', 'Charme · Intermédiaire (+0) · une fois par semaine', '52 %'),
        envers('present', 'Faire un présent', 'ressource/bourse', 'Une fois par semaine', '2 CO', true),
        envers('appel', 'Demander des hommes', 'action/commander', 'Un chef ami en envoie', '', false, 'Il faut 65 d’estime pour vous.'),
        envers('promouvoir', 'Promouvoir', 'objet/couronne', 'À un poste vacant', '', false, 'Nul poste au-dessus du sien n’est vacant.'),
        envers('relever', 'Relever de son poste', 'interface/verrou', 'C’est un affront', '7 hommes partiraient'),
      ]),
    ]), { choisi: 'chef/garnison', pied: 'Votre compagnie tient ce lieu.' }),
    tenir('chef-ami', 'chefs', [portrait('Hanna Sievers', 'Garnison · sert par devoir', 'solide', 81, 72), memoire(['Une victoire à vos côtés', '+9'], ['Un présent', '+8'])], entite('page', 'Grünburg', [
      ligne('titre', 'Le commandement'), ligne('sous', 'Un chef par poste'), ligne('note', 'Ses hommes vous rejoignent, et son estime redescend.'),
      chef('garnison', 'Garnison', 'Hanna Sievers', 'Solide'), chef('guet', 'Guet', 'Capitaine du Guet', 'Solide'), chef('milice', 'Milice', 'Chef de la Garde', 'Solide'),
      choix('voies', 'Ce chef', [
        envers('parler', 'Parler', 'journal/dialogue', 'Vous lui avez parlé cette semaine', '', false, 'Vous lui avez parlé cette semaine.'),
        envers('present', 'Faire un présent', 'ressource/bourse', 'Une fois par semaine', '2 CO'),
        envers('appel', 'Demander des hommes', 'action/commander', 'Le quart de ses soldats vous rejoint', '5 hommes', true),
      ]),
    ]), { choisi: 'chef/garnison', pied: 'L’armée régulière du Reikland tient ce lieu.' }),
    tenir('chef-a-debaucher', 'chefs', [portrait('Otto Krebs', 'Bande de Sterk · sert par intérêt', 'ébranlée', 18, 44), memoire(['Une semaine sans solde', '−24'], ['Une défaite', '−8'])], entite('page', 'Grünburg', [
      ligne('titre', 'Le commandement'), ligne('sous', 'Chefs présents au lieu'), ligne('note', 'La loyauté va à la bourse la plus remplie.'),
      chef('garnison', 'Garnison', 'Konrad Weiss', 'Solide'), chef('guet', 'Guet', 'Capitaine du Guet', 'Solide'), chef('sterk', 'Bande de Sterk', 'Otto Krebs', 'Ébranlée'),
      choix('voies', 'Ce chef', [
        envers('parler', 'Parler', 'journal/dialogue', 'Charme · Intermédiaire (+0) · une fois par semaine', '52 %'),
        envers('present', 'Faire un présent', 'ressource/bourse', 'Compte double pour qui sert par intérêt', '1 CO 4/–'),
        envers('debaucher', 'Débaucher', 'journal/reddition', 'Passe à votre camp avec ses hommes', '14 CO', true),
      ]),
    ]), { choisi: 'chef/sterk', pied: 'L’armée régulière du Reikland tient ce lieu.' }),
    tenir('lieu-habitants', 'habitants', [
      { ...entite('humeur', 'L’humeur du lieu', [ligne('sous', 'Des manifestations'), jauge('popularite', 'Popularité', 44, 100)]), icone: 'scenario/village' },
      hommes(15, 5)[1],
    ], entite('page', 'Grünburg', [
      ligne('titre', 'Les habitants'), ligne('sous', 'Cette semaine'), ligne('note', 'La Popularité se compte chaque semaine.'),
      puce('faubourgs', 'Les faubourgs sont rasés', '−3d10'), puce('corvee', 'Des habitants sont mis aux travaux', '−1d10'), puce('guet', 'Le Guet tient les rues', '+1d10'), puce('indemnite', 'Si vous les indemnisez', '+2d10'),
      ligne('avis/milice', 'Sous 26, la milice refuse de servir.', 'alerte'),
      bouton('indemniser', 'Indemniser · 6 CO 17/–', { type: 'indemniserLesHabitants', args: ['groupe'] }),
    ])),
    tenir('lieu-vu-du-dehors', 'hommes', hommes(20, 0), entite('page', 'Grünburg', [
      ligne('titre', 'Les hommes du lieu'), ligne('sous', 'Armée régulière du Reikland'),
      ...postes(20, 'Sous-officier'), bouton('mobiliser', 'Mobiliser', affecter('garnison', 'rangs', 1), false, DEHORS),
    ]), { choisi: 'poste/garnison', pied: 'L’armée régulière du Reikland tient ce lieu.' }),
  ],
} satisfies Ecran;
