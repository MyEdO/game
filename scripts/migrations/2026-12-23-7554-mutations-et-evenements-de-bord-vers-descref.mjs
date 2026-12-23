/**
 * Migration #7554 — les MUTATIONS (LDB 19, EDOC 12) et les événements de bord et d'escale (MDG 15) encore copiés
 * ADRESSENT leur case du livre (`desc` → `descRef`) : le livre en garde la seule copie.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES`  (les SEULS écrits)
 *   - `Source/**`                 (les chapitres cités)
 *   - `src/data/books.json`       (id de livre → dossier d'extraction)
 *
 * Trois mutations (`nuage-de-mouches`, `cri-assourdissant`, `odeur-pestilentielle`) gardent leur `desc` : leurs cases,
 * de même texte et de même page, n'ont pas d'adresse unique (`judge`, `scripts/source/derive-decoupes.mjs`).
 *
 * TABLE FIGÉE, mesurée le 2026-12-23. Le rendu de chaque adresse est PROUVÉ égal à la prose entière, sans perte ni
 * ajout hors des `mots` nommés (`jouerParLecture`, `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui
 * échoue : RIEN n'est écrit, sortie 1 nominative. IDEMPOTENT : un nœud adressé n'a plus de `desc`.
 */
import { jouerParLecture } from './lib/adressesFigees.mjs';

/** Les cases `col` d'une table du livre : nœud sous `prefixe` → la clé de sa ligne ; `mots`, les écarts nommés par nœud. */
const cases = (prefixe, ch, sec, col, lignes, mots = {}) => Object.fromEntries(Object.entries(lignes).map(([noeud, row]) =>
  [`${prefixe}${noeud}`, { ch, sec, secOcc: 1, row, col, mots: mots[noeud] }]));

export const ADRESSES = Object.freeze({
  'src/data/mutations.json': {
    ...cases('', '19', 'tableau-de-corruption-physique', 'Effet', {
      'articulation-supplementaire-aux-jambes': 'Articulation supp. aux jambes',
      'langue-pendante': 'Langue pendante',
      'plumes-eparses': 'Plumes éparses',
    }, {
      'langue-pendante': [[' Effectuez deux lancers sur le Tableau des Localisations pour déterminer où ces plumes', '']],
      'plumes-eparses': [['apparaissent.', 'Effectuez deux lancers sur le Tableau des Localisations pour déterminer où ces plumes apparaissent.']],
    }),
    ...cases('', '19', 'tableau-de-corruption-mentale', 'Effet', {
      'totalement-desequilibre': 'Totalement déséquilibré',
      'infinie-malveillance': 'Infinie malveillance',
    }, {
      'totalement-desequilibre': [[' -10 à tous les Tests qui ne sont pas destinés à blesser autrui. +10 à tous les Tests destinés à', '']],
      'infinie-malveillance': [['blesser autrui.', '-10 à tous les Tests qui ne sont pas destinés à blesser autrui. +10 à tous les Tests destinés à blesser autrui.']],
    }),
    ...cases('', '12', 'mutations-mentales', 'Effets', {
      'fuite-aethyrique': 'Fuite aethyrique',
      'esprit-animal': 'Esprit animal',
      'modele-de-corruption': 'Modèle de corruption',
      'douleur-transcendee': 'Douleur transcendée',
      'ame-blasphematoire': 'Âme blasphématoire',
      'esprit-aneanti': 'Esprit anéanti',
      'haine-sporadique': 'Haine sporadique',
      'corruption-sublime': 'Corruption sublime',
      'desespoir-obsedant': 'Désespoir obsédant',
      'masochisme-pressant': 'Masochisme pressant',
      'repugnance-persistante': 'Répugnance persistante',
      'errance-mentale': 'Errance mentale',
      'paranoia-galopante': 'Paranoïa galopante',
      'panique-extreme': 'Panique extrême',
      'faim-intense': 'Faim intense',
      'maladie-de-l-ame': "Maladie de l'âme",
      'terribles-phobies': 'Terribles phobies',
    }, {
      'corruption-sublime': [['n’est gagné', 'n’est pas gagné']],
    }),
    ...cases('', '12', 'mutations-physiques', 'Effets', {
      'sang-acide': 'Sang acide',
      bec: 'Bec³',
      'tete-bestiale': 'Tête bestiale³',
      'extremites-armees': 'Extrémités armées³',
      'grandes-oreilles': 'Grandes oreilles¹',
      'pattes-d-oiseau': "Pattes d'oiseau³",
      'visage-sans-traits': 'Visage sans traits¹',
      'souffle-du-feu': 'Souffle du feu',
      exophtalmie: 'Exophtalmie¹',
      'peau-ardente': 'Peau ardente³',
      carapace: 'Carapace¹',
      griffes: 'Griffes³',
      'crete-sur-la-tete': 'Crête sur la tête³',
      'bras-elastiques': 'Bras élastiques',
      'mauvais-oeil': 'Mauvais œil³',
      'oeil-pedoncule': 'Œil pédonculé³',
      fourrure: 'Fourrure³',
      branchies: 'Branchies¹',
      'sans-tete': 'Sans tête³',
      sauteur: 'Sauteur³',
      'longs-bras': 'Longs bras³',
      'longues-jambes': 'Longues jambes³',
      'long-cou': 'Long cou³',
      'bras-multiples': 'Bras multiples³',
      'jambes-multiples': 'Jambes multiples³',
      'oeil-unique': 'Œil unique¹',
      'visage-difforme': 'Visage difforme¹',
      'couleurs-changeantes': 'Couleurs changeantes³',
      'tete-de-mort': 'Tête de mort¹',
      'peau-herissee-de-pointes': 'Peau hérissée de pointes¹',
      'mains-et-pieds-a-ventouses': 'Mains et pieds à ventouses¹',
      queue: 'Queue¹',
      'peau-transparente': 'Peau tranparente³',
      bicephale: 'Bicéphale³',
      'peau-etrange': 'Peau étrange³',
      malefrenesie: 'Malefrénésie',
      'pieds-palmes': 'Pieds palmés¹',
      ailes: 'Ailes¹',
      'ecailles-epineuses-edoc': 'Écailles épineuses¹',
      'trois-yeux': 'Trois yeux¹',
    }, {
      'peau-herissee-de-pointes': [['Localisations gagne', 'Localisations ; gagne']],
      queue: [['\n-10 Dex ; -10 Soc ; +1 Point d\'Armure à toutes les Localisations', '']],
    }),
    ...cases('', '12', 'tete-bestiale', 'Effets', {
      'tete-bestiale-ours': 'Ours',
      'tete-bestiale-sanglier': 'Sanglier',
      'tete-bestiale-taureau': 'Taureau',
      'tete-bestiale-aigle': 'Aigle',
      'tete-bestiale-rat': 'Rat',
      'tete-bestiale-araignee-geante': 'Araignée géante',
      'tete-bestiale-chevre': 'Chèvre',
      'tete-bestiale-loup': 'Loup',
      'tete-bestiale-serpent': 'Serpent',
    }),
  },
  'src/data/sea-events.json': {
    ...cases('sea-events.boardEvents.entries.', '15', 'tableau-des-evenements-de-bord', 'Événement', {
      triton: '–65 ou moins',
      maelstrom: '–60 à –64',
      'puissant-monstre-marin': '–54 à –59',
      ouragan: '–50 à –53',
      nemesis: '–44 à –45',
      'langskip-skaeling': '–40 à –43',
      'bateau-endommage': '–35 à –39',
      'culte-de-la-personnalite': '–31 à –34',
      'infestation-de-rats-geants': '–29 à –30',
      'monstre-marin': '–24 à –28',
      'penurie-de-nourriture': '–19 à –23',
      'cogue-pirate': '–11 à –18',
      'infestation-de-rats': '–6 à –10',
      'figure-de-proue-prophetique': '–01 à –05',
      'collision-soudaine': '00 à 05',
      'infestation-de-crabes-boxeurs': '06 à 09',
      'vaisseau-fantome-litteralement': '19 à 23',
      'vaisseau-de-pestiferes': '24 à 27',
      'vents-inhabituels': '28 à 30',
      'presage-divin-albatros': '31 à 37',
      'message-dans-une-bouteille': '81 à 84',
      'autres-voyageurs': '85 à 88',
      'debris-marins': '89 à 95',
      'rafale-de-ghyran': '96 à 98',
      'canot-de-sauvetage': '99 à 102',
      'ile-inconnue': '116 à 120',
      'vaisseau-fantome-figurativement': '121 à 125',
      'ciel-degage': '126 à 130',
      'presage-divin-feu-bleu': '141 à 145',
      'chance-du-navigateur': '146 à 149',
      'manne-de-manann': '150 ou plus',
    }),
    ...cases('sea-events.portEvents.entries.', '15', 'tableau-des-evenements-de-bord', 'Événement', {
      'la-tache-noire': '7',
    }),
  },
});

if (import.meta.main) jouerParLecture(ADRESSES);
