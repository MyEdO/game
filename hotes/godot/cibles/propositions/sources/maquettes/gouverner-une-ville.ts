/**
 * Gouverner une ville (#7769) : qui tranche à Diesdorf, un conseil qui vote (EERC 100 l.63 ; EERC 102) ; à Middenheim, un Graf
 * sous influence (PDT 05 l.122-140) ; un siège à prendre à Kemperbad (MSR 04 l.303) ; ce que la ville a et doit (EDOC 05 l.238-240 ;
 * EERC 108).
 */
import type { Bouton, Entite, Jeu } from '../../../../../../src/hote/elements.ts';
import { bouton, choix, entite, jauge, ligne, puce } from './elements.ts';
import { commerce } from './negoce.ts';
import type { Commerce, Ecran } from './maquette.ts';

/** Les services d'une ville que l'on gouverne, leur dessin. */
const SERVICES = { affaires: ['Les affaires', 'fichier/document'], voix: ['Les voix', 'journal/dialogue'], charges: ['Les charges', 'objet/couronne'], ville: ['La ville', 'scenario/village'] } as const;
const geste = (type: string, ...args: unknown[]): Jeu => ({ type, args });

/** La ville `lieu` ouverte sur `ouvert` : ce qui se pose dans sa salle, sa `page`, ce qu'y tient un héros. */
const siege = (nom: string, lieu: string, sous: string, ouvert: keyof typeof SERVICES, scene: Entite[], page: Entite, { pied, choisi, tient = [] }: { pied: string; choisi?: string; tient?: [heros: string, dit: string][] }): Commerce => ({
  ...commerce(nom, 'salle', {
    'exploration.lieu': [{ ...entite('lieu', lieu, [ligne('sous', sous), ligne('services', 'Gouverner'), ligne('pied', pied),
      ...tient.map(([h, dit]) => ({ ...puce(h, dit, null), icone: 'objet/couronne' }))]), icone: 'scenario/village' }],
    'commerce.services': Object.entries(SERVICES).map(([id, [n, icone]]) => ({ ...entite(id, n, id === ouvert ? scene : []), icone, ...(id === ouvert ? { page } : {}) })),
  }, 'Quitter la salle', { service: ouvert, ...(choisi ? { choisi } : {}) }),
});

/** Une ligne à choisir : une affaire, une voix, une charge ; ce qu'on en lit au bout. */
const rang = (id: string, nom: string, sous: string, etat: string): Entite => entite(id, nom, [ligne('sous', sous), puce('prix', '', etat)]);
/** Une voie : une issue d'une affaire, une façon de peser sur une voix. */
const voie = (id: string, nom: string, dessin: string, exige: string, prix: string, presse = false, refus: string | null = null): Bouton => ({ ...bouton(id, nom, geste('trancher', id), presse, refus), dessin, exige, prix, detail: exige });
/** Un conseiller, dans la salle : ce qu'il est, vers quoi il penche. */
const conseiller = (id: string, nom: string, qui: string, icone: string, penche: string, attitude: string): Entite => ({ ...entite(id, nom, [ligne('sous', qui), puce('penche', 'Penche', penche), puce('attitude', 'Envers vous', attitude)]), icone });

const SIEGENT: [string, string][] = [['bjorn', 'siège au conseil'], ['mira', 'siège au conseil'], ['aldric', 'siège au conseil'], ['greta', 'siège au conseil']];

export default {
  etats: [
    siege('conseil-qui-vote', 'Diesdorf', 'Ville close · Conseil municipal', 'affaires', [
      conseiller('kurtz', 'Sœur Cordula Kurtz', 'Culte de Shallya', 'foi/priere', 'Pour brûler', 'Bien disposée'),
      conseiller('pielstock', 'Johann Pielstock', 'Maître de guilde', 'objet/marteau', 'Contre', 'Neutre'),
    ], entite('page', 'Diesdorf', [
      ligne('titre', 'Les affaires du conseil'), ligne('sous', '4 à trancher'), ligne('note', 'La majorité des présents l’emporte. Le capitaine Hayek départage.'),
      rang('affaire/theatre', 'Le théâtre Sinkel', 'Deux prêtres de Sigmar', 'Ce soir'), rang('affaire/rats', 'La prime aux rats', 'Travaux publics', '2 jours'),
      rang('affaire/refugies', 'Les malades', 'Réfugiés aux portes', 'Ce soir'), rang('affaire/nains', 'Les nains', 'Leur doyenne', '3 jours'),
      choix('voies', 'La décision', [
        voie('bruler', 'Brûler le théâtre', 'feu/flamme', 'Contente les dévots, fâche les artistes', '1 voix'),
        voie('piece', 'Commander une pièce pieuse', 'fichier/document', 'Coûte 6 CO à la ville · remonte la Popularité', '5 voix', true),
        voie('rien', 'Ne rien faire', 'interface/fermer', 'Les plaignants reviendront plus nombreux', '0 voix'),
      ]),
    ]), { choisi: 'affaire/theatre', pied: 'Vos quatre compagnons siègent au conseil.', tient: SIEGENT }),
    siege('seigneur-sous-influence', 'Middenheim', 'Cité-État · Graf Boris Todbringer', 'voix', [
      { ...entite('graf', 'Le Graf Boris', [ligne('sous', 'Décide seul, écoute sa cour'), jauge('pour', 'Pour les taxes', 9, 17), puce('faut', 'Il en faut', '9')]), icone: 'objet/couronne' },
      conseiller('champion', 'Schmiedehammer', 'Champion du Graf', 'objet/arme', 'Pour', 'Neutre'),
    ], entite('page', 'Middenheim', [
      ligne('titre', 'Les voix de la cour'), ligne('sous', 'Les nouvelles taxes'), ligne('note', 'À neuf voix, le Graf maintient les taxes.'),
      rang('voix/lois', 'Seigneurs des Lois', 'Pour', '3'), rang('voix/chancelier', 'Le Chancelier', 'Pour', '2'), rang('voix/emmanuelle', 'Emmanuelle', 'Pour', '2'),
      rang('voix/champion', 'Le Champion', 'Pour', '1'), rang('voix/ar-ulric', 'Ar-Ulric', 'Pour', '1'), rang('voix/contre', 'Six autres', 'Indécis', '8'),
      choix('voies', 'Peser sur cette voix', [
        voie('charme', 'Convaincre', 'journal/dialogue', 'Charme · Accessible (+20)', '40 %', true),
        voie('intimider', 'Faire pression', 'melee/poing', 'Intimidation · Accessible (+20) · peut le rendre hostile', '58 %'),
        voie('soudoyer', 'Soudoyer', 'scenario/tresor', 'Subornation · Intermédiaire (+0) · il dit son prix', '38 %'),
        voie('mentir', 'Mentir', 'objet/masque', 'Charme contre Intuition', '30 contre 45'),
        voie('discours', 'Parler à tout le conseil', 'action/commander', 'Charme contre Force Mentale', '40 contre 35'),
      ]),
    ]), { choisi: 'voix/champion', pied: 'Vous n’avez pas de charge à la cour.' }),
    siege('charge-a-prendre', 'Kemperbad', 'Ville libre · Conseil des treize', 'charges', [
      { ...entite('siege', 'Un siège vacant', [ligne('sous', 'Élu par les guildes et les familles'), jauge('soutiens', 'Appuis d’Aldric', 4, 9), puce('faut', 'Il en faut', '5')]), icone: 'objet/couronne' },
      { ...entite('rivale', 'Une rivale', [ligne('sous', 'Guilde des Marchands'), jauge('soutiens', 'Ses appuis', 3, 9), puce('attitude', 'Envers vous', 'Méfiante')]), icone: 'marchand/panier' },
    ], entite('page', 'Kemperbad', [
      ligne('titre', 'Les charges de la ville'), ligne('sous', 'Élection dans 12 jours'), ligne('note', 'L’Empereur peut refuser un conseiller.'),
      rang('charge/conseiller', 'Conseiller', 'Siège des artisans', 'Vacant'), rang('charge/guet', 'Capitaine du Guet', 'Nommé par le conseil', 'Pris'), rang('charge/magistrat', 'Magistrat', 'Nommé par le conseil', 'Pris'), rang('charge/tresor', 'Trésorier', 'Choisi parmi les treize', 'Vacant'),
      puce('voie', 'Ouvert à', 'Bourgeois, Artisan, Érudit'), puce('statut', 'Statut exigé', 'Argent 3', 'Aldric : Argent 4'), puce('pouvoir', 'Ce que donne la charge', 'Une voix, une affaire par mois'),
      bouton('presenter', 'Aldric se présente', geste('briguerLaCharge', 'aldric')), bouton('rival', 'Écarter la rivale', geste('intriguer', 'rivale')),
    ]), { choisi: 'charge/conseiller', pied: 'Vous n’avez pas encore de charge ici.' }),
    siege('ville-que-l-on-gouverne', 'Kemperbad', 'Ville libre · Conseil des treize', 'ville', [
      { ...entite('humeur', 'L’humeur de la ville', [ligne('sous', 'Des habitants satisfaits'), jauge('popularite', 'Popularité', 71, 100)]), icone: 'scenario/village' },
      { ...entite('caisse', 'La caisse de la ville', [ligne('sous', 'Cette semaine'), puce('entrees', 'Impôts et péages', '+38 CO'), puce('sorties', 'Guet, rues, chantiers', '−31 CO')]), icone: 'ressource/bourse' },
    ], entite('page', 'Kemperbad', [
      ligne('titre', 'La ville'), ligne('sous', 'Caisse : 412 CO'), ligne('note', 'Changer une règle de la ville se vote au prochain conseil.'),
      rang('regle/impot', 'Impôt par tête', '10/– par an', 'Moyen'), rang('regle/portes', 'Droits aux portes', 'Marchandises', 'Élevés'), rang('regle/guet', 'Le Guet', '60 hommes sur 80', 'Réduit'), rang('regle/rues', 'Les rues', '20 ouvriers', 'Tenues'),
      choix('voies', 'Proposer au conseil', [
        voie('baisser', 'Baisser l’impôt', 'ressource/bourse', 'Caisse −9 CO par semaine · Popularité en hausse', '8 voix', true),
        voie('hausser', 'Hausser l’impôt', 'ressource/bourse', 'Caisse +9 CO par semaine · Popularité en baisse', '3 voix'),
      ]),
    ]), { choisi: 'regle/impot', pied: 'Aldric siège au Conseil des treize.', tient: [['aldric', 'conseiller de la ville']] }),
  ],
} satisfies Ecran;
