/**
 * Le port (#4411) : Salzenmund en escale, puis la page des services du port ouverte sur l'un d'eux, la cale du navire pour seul porteur
 * (MDG 62 l.40-49, MDG 69 l.7 ; MDG 56 l.3-170 ; MDG 76 l.3-49, MDG 77 l.3-20 ; MDG 79 l.173, MDG 81 l.15-128) (`../../commerce.md`, sections
 * `port*`).
 */
import type { Element, Entite } from '../../../../../../src/hote/elements.ts';
import { bouton, choix, entite, jauge, ligne, puce } from './elements.ts';
import { groupeAuBandeau } from './compagnie.ts';
import { achat, brouillon, cargaison, charge, commerce, curseur, depart, gestesDeLEscale, offre, parts, porteur, voie } from './negoce.ts';
import type { Commerce, Ecran } from './maquette.ts';

/** Les services du port, leur dessin. */
const SERVICES = { negoce: ['Négoce de cargaison', 'marchand/ballot'], chantier: ['Chantier naval', 'objet/marteau'], recrutement: ['Recrutement', 'nautique/equipage'], avitaillement: ['Avitaillement', 'objet/tonneau'] } as const;
/** Le port ouvert sur le service `ouvert` : ce qui se pose dans sa scène, sa `page` quand il n'en a qu'une ; `marchande`, Aldric
 *  mènera le Marchandage. */
const services = (ouvert: keyof typeof SERVICES, nom: string, scene: Entite[], { page, choisi, marchande = false }: { page?: Entite; choisi?: string; marchande?: boolean } = {}): Commerce => commerce(nom, 'quai', {
  'exploration.lieu': [{ ...entite('lieu', 'Le port', [ligne('sous', 'Salzenmund · printemps'), ligne('services', 'Services du port'), ligne('pied', 'Le navire reste à quai'), ...(marchande ? [{ ...puce('aldric', 'mènera le Marchandage', null), icone: 'interface/balance' }] : [])]), icone: 'voyage/ancre' }],
  'commerce.services': Object.entries(SERVICES).map(([id, [n, icone]]) => ({ ...entite(id, n, id === ouvert ? scene : []), icone, ...(id === ouvert && page ? { page } : {}) })),
  'commerce.rumeur': [],
}, 'Quitter le port', { service: ouvert, ...(choisi ? { choisi } : {}) });

const LUXE = offre('luxe', 'Produits de luxe', 'scenario/tresor', 'Un négociant du quai', '360 Enc', '25 CO / Enc', null, [bouton('acheter', 'Acheter', brouillon('offre', 'luxe'))], true);
/** L'offre de bois du quai ; `compose`, l'achat de 60 Enc qui se compose à sa page. */
const bois = (compose = false): Entite => ({
  ...offre('bois', 'Bois', 'voyage/reparer', 'Un négociant du quai', '320 Enc', '1 CO 10/– / Enc', '90 CO', [bouton('acheter', 'Acheter', brouillon('offre', 'bois'), compose)]),
  ...(compose ? { page: achat('Bois', 'Achat en composition', {
    porteurs: [cargaison('cale', 'La cale', 'voyage/navire-a-voile', 60, 300, 60, true)], quantite: [60, 1, 240],
    compte: [puce('base', 'Prix de base', '90 CO', '60 Enc à 1 CO 10/–'), puce('partage', 'Lot partagé', 'vendeur +1 DR'), puce('total', 'Estimation', '90 CO')],
    parts: lesParts('22 CO 10/–', '90 CO'),
  }) } : {}),
});
/** La cale de la cogue, 60 Enc portés ; ses `lots`, l'`ajout` prévu, ses vivres. */
const cale = (lots: Entite[], o: { ajout?: number; mesures?: Element[] } = {}) => porteur('cale', 'La cale', 'voyage/navire-a-voile', 60, 300, lots, { sous: 'Cogue du groupe', ...o });
const CEREALES: Entite = {
  ...entite('lot/cereales', 'Céréales', [puce('quantite', 'Quantité', '60 Enc')]), icone: 'marchand/grain',
  page: entite('page', 'Céréales', [
    ligne('titre', 'Le lot'), ligne('sous', '60 Enc dans la cale'), ligne('note', 'Au port, seule la cale du navire se négocie.'),
    puce('base', 'Prix de base', '120 CO', '60 Enc à 2 CO'), puce('demande', 'Salzenmund', 'demande des céréales +1'), puce('offre', 'Prix d’offre', 'le prix de base'), puce('marchandage', 'Marchandage du vendeur', '+2 DR'),
    choix('voies', 'Le lot', [
      voie('vendre', 'Vendre', 'interface/balance', 'Acheteur ≤ 80, puis Marchandage', 'Un acheteur se trouve sur 80 ou moins au d100 ; sinon la moitié du lot se propose.', '120 CO'),
      voie('brader', 'Brader', 'interface/partiel', 'Sans Test', 'Un port de commerce, ou qui demande la denrée, la reprend au quart de son prix de base.', '30 CO'),
    ]),
  ]),
};
/** La cogue du groupe à quai et ses `mesures`. */
const cogue = (mesures: Element[], sous = 'Navire du groupe'): Entite => ({ ...entite('navire', 'Votre cogue', [ligne('sous', sous), ...mesures]), icone: 'voyage/navire-a-voile' });
/** Les parts d'un groupe qui vient de vendre ses céréales : la `part` de chacun ; celle d'Aldric se règle. */
const lesParts = (part: string, total: string) => parts([['bjorn', 'Bjorn', part, '31 CO'], ['mira', 'Mira', part, '30 CO 9/–'], ['aldric', 'Aldric', part, '32 CO 6/–'], ['greta', 'Greta Hartmann', part, '31 CO 3/–']], total, 'aldric');

/** Une Amélioration que pose le constructeur : son Encombrement, son prix, la raison qui la ferme. */
const pose = (id: string, nom: string, enc: number, prix: string, refus: string | null = null): Entite =>
  entite(`pose/${id}`, nom, [...(enc ? [puce('enc', 'Encombrement', `${enc} Enc`)] : []), puce('prix', 'Prix', prix), bouton('poser', nom, { type: 'installerLAmelioration', args: [id, 1] }, false, refus)]);
/** Un rôle à bord : sa solde, ses inscrits. */
const role = (id: string, nom: string, solde: string, inscrits: number): Entite => entite(`role/${id}`, nom, [puce('prix', 'Solde', solde), puce('nombre', 'À bord', String(inscrits))]);
/** Une provision ou un tonneau : son prix, la quantité que l'avitaillement embarque. */
const provision = (id: string, nom: string, sous: string, prix: string, nombre: number, aide?: string): Entite => entite(`vivres/${id}`, nom, [ligne('sous', sous), puce('prix', 'Prix', prix), curseur('vivres', nom, nombre, 0, 999, { aide })]);

export default {
  etats: [
    {
      nom: 'port', gabarit: 'lieu-et-voyage', decor: 'quai', kit: 'escale',
      zones: {
        'exploration.lieu': [{ ...entite('lieu', 'Salzenmund', [ligne('sous', 'Port · Nordland'), { ...puce('ciel', 'Beau temps', null), icone: 'meteo/beau' }, ligne('departs', 'Prendre la mer'),
          ligne('recit', 'Capitale du Nordland, Grand Temple d’Ulric et temple de Manann Resplendissant. Votre cogue est amarrée au quai des marchands.'),
          puce('bjorn', 'a le pied marin, enfin', null), { ...puce('greta', 'se remet du mal de mer', null, null, 'alerte'), icone: 'etat/hemorragique' }]), icone: 'voyage/ancre' }],
        'escale.services': [
          { ...entite('service/entrepot', 'L’entrepôt', [ligne('sous', 'Négoce de cargaison'), ligne('accueil', 'Bienvenue à quai ! Amarrage, fret et passage — ici on négocie tout ce qui flotte, et le reste aussi.'), { ...bouton('entrer', 'Entrer', { type: 'ouvrirLePort', args: [] }), icone: 'outil-de-carte/porte' }]), icone: 'marchand/ballot' },
          cogue([jauge('coque', 'Coque', 52, 60), { ...charge(60, 300, 0), libelle: 'Cale' }]),
          { ...entite('service/chantier', 'Chantier naval', [ligne('sous', 'Réparer · caréner')]), icone: 'objet/marteau' },
          { ...entite('service/marins', 'La taverne', [ligne('sous', 'Recruter l’équipage')]), icone: 'nautique/equipage' },
          { ...entite('service/avitailleur', 'L’avitailleur', [ligne('sous', 'Vivres et eau douce')]), icone: 'objet/tonneau' },
        ],
        'escale.departs': [depart('norden', 'Norden', 'Par la mer des Griffes · 90 milles', [['voyage/navire-a-voile', '3 j', 'En navire']]), depart('hargendorf', 'Hargendorf', 'Par la mer des Griffes · 60 milles', [['voyage/navire-a-voile', '2 j', 'En navire']])],
        'groupe.heros': groupeAuBandeau(),
        'fenetre.gestes': gestesDeLEscale,
      },
    },
    services('negoce', 'port-negoce', [bois(), LUXE, cale([CEREALES])], { choisi: 'lot/cereales', marchande: true }),
    services('negoce', 'port-achat', [LUXE, bois(true), cale([CEREALES], { ajout: 60 })], { marchande: true }),
    services('chantier', 'port-chantier', [
      { ...entite('constructeur', 'Le constructeur naval', [ligne('sous', 'Améliorations à poser'), pose('ancre', 'Ancre', 50, '10 CO'), pose('belier', 'Bélier', 60, '30 CO'), pose('proue', 'Figure de proue', 10, '2 CO'), pose('vigie', 'Nid-de-pie', 5, '5 CO'), pose('sabord', 'Sabord', 0, '15 CO'), pose('blindage', 'Blindage (bronze)', 875, '1 250 CO', 'Les bourses du groupe ne la paient pas.')]), icone: 'objet/marteau' },
      cogue([jauge('coque', 'Coque', 52, 60), puce('salissures', 'Salissures', 'niveau 1')], 'Navire du groupe · 25 m · à quai'),
    ], { choisi: 'pose/vigie', page: entite('page', 'Votre cogue', [
      ligne('titre', 'Le chantier'), ligne('sous', 'Un travail à la fois'), ligne('note', 'Le temps du travail passe à quai.'),
      choix('voies', 'Le travail', [
        voie('reparer', 'Réparer la coque', 'objet/marteau', '8 Blessures · Métier (Constructeur de navires)', '1 CO par Blessure restaurée ; chaque Test réussi prend 1d10 heures et restaure 1d10 Blessures.', '8 CO'),
        voie('carener', 'Caréner', 'etat/hemorragique', 'Cale sèche · Salissures de niveau 1', '5 % du coût de base du navire ; la coque repart propre.', '15 CO'),
        voie('poser', 'Poser : Nid-de-pie', 'interface/ajouter', 'Amélioration · 5 Enc', 'La pose prend 1d10 jours.', '5 CO'),
      ]), ...lesParts('2 CO', '8 CO'),
    ]) }),
    ...([['port-recrutement', 82, 57, []], ['port-recrutement-surcharge', 27, 7, ['Cale SURCHARGÉE (110 % de la Contenance) : Surchargé — -1 M, -1 DR Manœuvre.']]] as const).map(([nom, embarquables, sansSurcharge, avis]) => services('recrutement', nom, [
      { ...entite('marins', 'Taverne des marins', [ligne('sous', 'Recruter l’équipage')]), icone: 'nautique/equipage' },
      cogue([puce('places', 'Recrues embarquables', String(embarquables)), puce('sansSurcharge', 'Recrues sans surcharge', String(sansSurcharge)), puce('solde', 'Solde par semaine', '15 CO 12/–')]),
    ], { choisi: 'role/mousse', page: entite('page', 'Les salariés du bord', [
      ligne('titre', 'L’équipage'), ligne('sous', 'Solde par semaine · à bord'), ligne('note', 'Rien n’est débité à l’embauche : la solde se règle chaque semaine.'),
      ...['Aucun Capitaine à bord.', ...avis].map((a, k) => ligne(`avis/${k}`, a, 'alerte')),
      role('capitaine', 'Capitaine', '5 CO', 0), role('timonier', 'Timonier', '3 CO 12/–', 1), role('vigie', 'Vigie', '3 CO 12/–', 1), role('mousse', 'Mousse', '1 CO 4/–', 6), role('navigateur', 'Navigateur', '5 CO', 0), role('artilleur', 'Artilleur', '3 CO 12/–', 0),
      role('cuisinier', 'Cuisinier', '1 CO 4/–', 1), role('chirurgien', 'Chirurgien', '5 CO', 0), role('chansonnier', 'Chansonnier', '3 CO 12/–', 0),
      curseur('recrues', 'Mousses à embaucher', 2, 1, embarquables), puce('ajoutee', 'Solde ajoutée', '2 CO 8/–', '2 à 1 CO 4/–'), puce('total', 'Solde de l’équipage', '18 CO'),
      bouton('embaucher', 'Embaucher', { type: 'recruterLEquipage', args: ['mousse', 2] }), bouton('debarquer', 'Débarquer', { type: 'renvoyerLEquipage', args: ['mousse', 2] }),
    ]) })),
    services('avitaillement', 'port-avitaillement', [
      { ...entite('avitailleur', 'L’avitailleur', [ligne('sous', 'Vivres et eau douce')]), icone: 'objet/tonneau' },
      cale([], { ajout: 72, mesures: [puce('vivres', 'Vivres · eau douce', '40 rations-jour · 290 L')] }),
    ], { page: entite('page', 'Vivres et eau douce', [
      ligne('titre', 'L’avitaillement'), ligne('sous', 'Achat en composition'),
      provision('biscuits', 'Biscuits de mer', 'ration pour un jour', '1/–', 120), provision('preservee', 'Nourriture préservée', 'ration pour un jour', '2/–', 60),
      provision('tonneaux', 'Tonneau d’eau douce', '9 Enc · 145 litres', '8/– 6 sc', 8, 'Un tonneau contient 145 litres d’eau. Un membre d’équipage boit 2 à 3 litres d’eau par jour.'),
      puce('biscuits', 'Biscuits de mer', '6 CO', '120 à 1/–'), puce('preservee', 'Nourriture préservée', '6 CO', '60 à 2/–'), puce('eau', 'Eau douce', '3 CO 8/–', '8 à 8/– 6 sc'), puce('total', 'Devis', '15 CO 8/–'),
      ...lesParts('3 CO 17/–', '15 CO 8/–'), bouton('avitailler', 'Avitailler la cale', { type: 'avitaillerLeNavire', args: [] }),
    ]) }),
  ],
} satisfies Ecran;
