/**
 * Le Compendium (#4411) : un plein écran de consultation, trois cadres fixes (`../../dispositions.md`, « Par type
 * d'écran », 9) : la barre (retour, recherche dans tout le Compendium, fil, bascule de l'atelier, croix), la liste de la
 * catégorie qui défile, la fiche et ses renvois (`../../outils.md`, section `compendium`). États : `consultation`, un
 * renvoi survolé et son aperçu ; `atelier`, son formulaire, « Supprimer » fermé tant que d'autres données la désignent ;
 * `index`, la surcouche des familles et de leurs catégories ; `recherche`, les résultats à la place de la liste.
 * Le talent Négociateur et sa description : `src/data/talents.json:3325` ; ses renvois : les entrées de
 * `src/data/careerLevels.json`, `creatures.json` et `species.json` qui le désignent ; la liste : `talents.json` dans
 * l'ordre alphabétique ; l'Index : le registre du Codex (`src/noyau/codex/registry`) ; les résultats de « marchand » :
 * les noms de `skills.json`, `careers.json`, `careerLevels.json`, `creatures.json` et `trappings.json` qui le portent.
 */
import type { Bouton, Choix, Element, Entite, Formulaire } from '../../../../../../src/hote/elements.ts';
import { bouton, choix, entite, ligne, puce, type ZonesDuKit } from './elements.ts';
import type { CompendiumAuKit, Ecran } from './maquette.ts';

/** Un nom et ce qui le compte. */
type Compte = [nom: string, nombre: number];

/** Un geste du Compendium, un formulaire d'une saisie. */
const geste = (nom: string) => ({ type: 'compendium', args: [nom] });
const nomme = (id: string, libelle: string, detail: string | null = null, presse = false): Bouton => ({ ...bouton(id, libelle, geste(id), presse), detail });
const saisir = (id: string, libelle: string, valeur: string, type: 'saisieTexte' | 'saisieMultiligne' = 'saisieTexte', aide?: Element[]): Formulaire => ({
  type: 'formulaire', id, libelle, verbe: id, focus: false, refus: null, ...(aide ? { page: entite(id, libelle, aide) } : {}),
  champs: [{ type, id: 'valeur', ton: 'neutre', nom: 'valeur', optionnel: true, libelle, valeur }],
});

/** Les entrées d'une liste, au livre de base sauf celles qui disent le leur ; `lue`, celle que la fiche montre. */
const entrees = (id: string, libelle: string, noms: (string | [string, string])[], lue?: string): Choix =>
  choix(id, libelle, noms.map((n, k) => { const [nom, livre] = typeof n === 'string' ? [n, 'LDB'] : n; return nomme(`${id}/${k}`, nom, livre, nom === lue); }), 'liste');
const TALENTS = entrees('entrees', 'Talents', [
  'Mains agiles', 'Maître artisan', 'Maître en déguisement', 'Maîtrise des dés', 'Maîtrise du combat', 'Maniement de deux armes', 'Marinier',
  ['Massif', 'ADE II'], 'Menaçant', 'Menteur', 'Nageur endurant', 'Nanti', 'Négociateur', 'Noblesse', 'Noctambule', 'Nomade', 'Numismate',
  'Obstiné', 'Œil du chasseur', 'Orateur', 'Oreille absolue', 'Pansement de fortune', 'Pas de côté', 'Pêcheur', 'Perception de la magie',
  'Persévérant', 'Perspicace', 'Petit', 'Pharmacologie', 'Pied marin',
], 'Négociateur');
const DESCRIPTION = [
  'Vous êtes un homme d\'affaires expérimenté qui sait comment conclure un marché. Quand vous utilisez la Compétence Marchandage, vous réduisez ou augmentez le prix des produits de 10 % supplémentaires.',
  '**Remarque:** le MJ peut imposer une réduction inférieure des prix pour montrer qu\'un vendeur refuse de vendre à perte.',
];
const CARRIERES: [string, number, string?][] = [
  ['Apothicaire', 2], ['Arnaqueur', 3], ['Artisan', 2], ['Artiste de renom', 3], ['Bourgeois', 2], ['Brocanteur', 1], ['Capitaine Cavalier Léger', 4, 'AA'],
  ['Chef de bord', 3], ['Chef de troupe', 4], ['Colporteur', 2], ['Contrebandier', 2], ['Contremaître', 3], ['Diplomate', 3], ['Échevin', 3],
  ['Herboriste', 2], ['Magnat', 3], ['Maître Cartographe', 4, 'AA'], ['Maître cocher', 3], ['Maître des plages', 4, 'MDG'], ['Messager vétéran', 4],
  ['Nautonier', 2], ['Nautonier', 2, 'MDG'], ['Négociant', 1], ['Souteneur', 3],
];
const CREATURES = [
  'Alfric « Demi-nez » Brisenclume', 'Andrea Bruhn', 'Bourgmestre', 'Chef Contrebandier', 'Citadin', 'Fourgue', 'Gerdon Salzwed', 'Jaego Roth',
  'Le vieil Otto', 'Maistre Faussaire', 'Maistre Marchand', 'Maistre Marchand', 'Marchand', 'Marchand', 'Notable', 'Receleur', 'Ritta',
  'Roi du Trafic', 'Wulfric Tore',
];
/** Les catégories de « Tables », la famille la plus fournie, ouverte à l'Index : à plat, puis par sous-groupe. */
const TABLES = {
  plates: [
    ['Disponibilité & Troc', 1], ['Tailles — barres par catégorie', 1], ['Diagramme de Dispersion', 10], ['Capricieux (Tableau)', 5],
    ['Réaction au Statut (Tableau)', 3], ['Ivresse (Tableau)', 5], ['Surchargé — Paliers d’Encombrement', 4], ['Empoignade — mécanique', 1],
    ['Enjeux de jet', 146], ['Niveaux de carrière', 432], ['Oups !', 8], ['Entre deux aventures', 31], ['Activités', 64], ['Semences de scène', 1],
    ['Défauts de compilation', 1], ['Obsessions (table)', 19], ['Talents aléatoires (table)', 1], ['Carrières aléatoires (table)', 27],
    ['Races aléatoires (table)', 4], ['Cargaisons aléatoires (table)', 8], ['Corps ou esprit de la mutation (table)', 7], ['Règles optionnelles', 105],
    ['Tableau de Surincantation', 7],
  ],
  groupes: {
    'Création de personnage': [['Coût des Augmentations', 15], ['Couleur des yeux', 10], ['Couleur des cheveux', 10], ['Apparences', 21], ['Pré-tirés', 15], ['Détails de création', 1], ['Banque de noms', 7]],
    'Voyage terrestre': [['Accidents de Conduite d’attelage', 4], ['Météo de voyage', 4], ['Conditions météo', 6], ['Péripéties de voyage', 10], ['Incidents de monte', 4], ['Problèmes de véhicule', 4], ['Commerce terrestre et fluvial (Vin, Achat, Vente, Rumeurs)', 1]],
    'Mer & rivière': [['Navigation fluviale (Vent, Chavirage, Échouage)', 1], ['Humeur de Manann — Facteurs', 26], ['Événements de bord (mer)', 40], ['Événements de port (mer)', 18], ['Voyage rapide (mer)', 5], ['Exposition à l’eau (maladies hydriques)', 1], ['Progression de navire (DR de Navigation → Mouvement)', 5], ['Navigation maritime (Progression, Salissures, Orientation, Phares, Poursuite…)', 1], ['Périls en mer (Échouage, Icebergs, Détroits, Tourbillons)', 1], ['Météo de la Mer des Griffes', 1], ['Commerce maritime (Achat, Vente, Surcharge, Commerce d’opportunité)', 1]],
    Calendrier: [['Calendrier — Mois', 12], ['Calendrier — Jours intercalaires', 6], ['Calendrier — Jours de la semaine', 8], ['Calendrier — Phases du jour', 7]],
    'Bataille de masse': [['Bataille de masse — Estimation de Puissance', 5], ['Bataille de masse — Modificateurs de Puissance', 9], ['Bataille de masse — Machines de guerre', 10], ['Bataille de masse — Structures', 5], ['Bataille de masse — Aléas de bataille', 10]],
    Rencontres: [['Rencontres — Positives', 7], ['Rencontres — Fortuites', 10], ['Rencontres — Dangereuses', 9]],
    'Équipage & navire': [['Moral d’équipage — Facteurs', 28], ['Moral d’équipage — Effets', 4], ['Pannes de navire à vapeur', 6]],
  },
} as { plates: Compte[]; groupes: Record<string, Compte[]> };


/** Les renvois d'un groupe de la fiche : ce que son titre tait, chaque entrée et sa note. */
const renvois = (id: string, nom: string, noms: Bouton[], note?: string): Entite => entite(`renvoi/${id}`, nom, [...(note ? [ligne('note', note)] : []), ...noms]);
const COLPORTEUR = {
  nom: 'Colporteur', nature: 'Carrière, rang 2', pied: 'LDB p. 79',
  texte: 'Plein de sagesse et à l\'abri de toute ingérence, vous voyagez à travers l\'Empire afin de vendre vos biens où bon vous semble, sans entraves.',
};
const FICHE: Entite[] = [
  entite('tete', 'Négociateur', [
    ligne('genre', 'Talent'), puce('meta/0', 'Max', 'Bonus de Sociabilité'),
    { ...nomme('meta/1', 'Test : Marchandage'), couple: { rubrique: 'Test', valeur: 'Marchandage' } }, ligne('source', 'LDB p. 142'),
  ]),
  entite('prose', 'Description', [ligne('texte', DESCRIPTION.join('\n\n')), nomme('lien/0', 'Marchandage')]),
  renvois('careers', 'Carrières', CARRIERES.map(([nom, rang, livre], k) => ({ ...nomme(`careers/${k}`, nom, `N${rang}${livre ? ` · ${livre}` : ''}`), ...(nom === COLPORTEUR.nom ? { apercu: COLPORTEUR } : {}) })), 'par rang'),
  renvois('creatures', 'Créatures', CREATURES.map((nom, k) => nomme(`creatures/${k}`, nom))),
  renvois('especes', 'Races', ['Halflings (Piedfoin)', 'Halflings (Rumster)'].map((nom, k) => nomme(`especes/${k}`, nom))),
];

const FAMILLES: Compte[] = [['Personnage', 6], ['Compétences', 3], ['Équipement', 8], ['Effets', 30], ['Magie', 10], ['Monde', 20], ['Tables', 63]];
const LIVRES: Compte[] = [['LDB', 168], ['VDM', 8], ['EDOC', 4], ['ADE II', 2], ['MDG', 2], ['AA', 1], ['ADE I', 1], ['NADJ', 1]];
const categories = (id: string, libelle: string, noms: Compte[]) => choix(id, libelle, noms.map(([nom, n], k) => nomme(`${id}/${k}`, nom, String(n))), 'liste');

/** L'état `nom` : la fiche de Négociateur parmi les Talents, `zones` à la place des siennes ; des 187 Talents, la liste n'en
 *  écrit que trente (`extrait`, leur compte et leurs initiales). */
const etat = (nom: string, { ouverte = 'Compétences', recherche = '', ...o }: Omit<CompendiumAuKit, 'nom' | 'gabarit' | 'kit' | 'zones' | 'extrait'> & { ouverte?: string; recherche?: string }, zones: Partial<ZonesDuKit<'compendium'>> = {}): CompendiumAuKit => ({
  nom, gabarit: 'consultation', kit: 'compendium', extrait: { lettres: 'ABCDEFGHILMNOŒPRSTV', ...(recherche ? {} : { entrees: 187 }) }, ...o,
  zones: {
    'compendium.historique': [{ ...nomme('precedent', 'Précédent'), icone: 'interface/precedent' }, { ...bouton('suivant', 'Suivant', geste('suivant'), false, 'Aucune entrée n’a été montrée après celle-ci.'), icone: 'interface/suivant' }],
    'compendium.gestes': [nomme('fermer', 'Fermer'), nomme('epingler', 'Épingler pour comparer')],
    'compendium.familles': [choix('familles', 'Familles', FAMILLES.map(([f, n]) => nomme(f, f, String(n), f === ouverte))), saisir('index', `Filtrer les ${FAMILLES.reduce((n, [, k]) => n + k, 0)} catégories`, ''), puce('entrees', 'entrées', '4774')],
    'compendium.categories': [],
    'compendium.recherche': [saisir('recherche', 'Rechercher dans tout le Compendium', recherche), choix('facette/book', 'Livre', LIVRES.map(([l, n]) => nomme(`livre/${l}`, l, String(n))), 'liste')],
    'compendium.liste': [{ ...TALENTS, famille: 'Compétences' }],
    'compendium.fiche': FICHE,
    'compendium.atelier': [nomme('modifier', 'Modifier')],
    'compendium.etat': [],
    ...zones,
  },
});

export default {
  etats: [
    etat('consultation', { survol: 'careers/9' }),
    etat('atelier', { survol: 'supprimer', tenue: { enSaisie: true } }, {
      'compendium.atelier': [
        ligne('titre', 'Atelier : Talents'),
        saisir('valeur/label', 'Nom', 'Négociateur'),
        saisir('valeur/max', 'Maximum', 'Bonus de Sociabilité', 'saisieTexte', [ligne('aide', 'Nombre maximum d’achats du Talent')]),
        saisir('valeur/test', 'Test associé', 'Marchandage', 'saisieTexte', [ligne('aide', 'Correspondances :'), nomme('correspondance', 'Compétence Marchandage')]),
        saisir('valeur/desc', 'Description', DESCRIPTION.join('\n\n'), 'saisieMultiligne'),
        saisir('valeur/source/book', 'Livre', 'Livre de base'), saisir('valeur/source/page', 'Page', '142'),
        ...['Spécialisations', 'Taille requise', 'Trait conféré', 'Effets passifs'].map((n) => nomme(`valeur/${n}/ajouter`, `+ ${n}`)),
        saisir('identifier', 'Identifiant', 'negociateur'),
        nomme('abandonner', 'Abandonner'), nomme('enregistrer', 'Enregistrer'),
        bouton('supprimer', 'Supprimer', geste('supprimer'), false, 'D’autres données désignent cette entrée, elle ne se supprime pas : 24 carrières, 19 créatures, 2 races'),
      ],
    }),
    etat('index', { ouverte: 'Tables', tenue: { index: true } }, {
      'compendium.categories': [categories('categories', 'Catégories', TABLES.plates), ...Object.entries(TABLES.groupes).map(([nom, cats]) => categories(`groupe/${nom}`, nom, cats))],
    }),
    etat('recherche', { recherche: 'marchand', tenue: { enSaisie: true } }, {
      'compendium.liste': [
        entrees('resultats/skills', 'Compétences', ['Marchandage']),
        entrees('resultats/careers', 'Carrières', ['Marchand']),
        entrees('resultats/careerLevels', 'Niveaux de carrière', ['Marchand', 'Maître Marchand', 'Prince Marchand']),
        entrees('resultats/creatures', 'Créatures', [['Maistre Marchand', 'HCVM'], ['Maistre Marchand', 'HCVM'], ['Marchand', 'HCVM'], ['Marchand', 'HCVM']]),
        entrees('resultats/trappings', 'Possessions', ['Marchandises']),
      ],
    }),
  ],
} satisfies Ecran;
