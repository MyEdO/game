/**
 * Migration #7554 — les RANGÉES des tables tirées ou lues (LDB 09, MDG 13 et 15, MSRC 13) ADRESSENT leur case du livre (`desc` → `descRef`) : le
 * livre en garde la seule copie.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES`  (les SEULS écrits)
 *   - `Source/**`                 (les chapitres cités)
 *   - `src/data/books.json`       (id de livre → dossier d'extraction)
 *
 * TABLE FIGÉE, mesurée le 2026-12-23. Le rendu de chaque adresse est PROUVÉ égal à la prose entière, sans perte ni
 * ajout (`jouerParLecture`, `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : RIEN n'est écrit,
 * sortie 1 nominative. IDEMPOTENT : un nœud adressé n'a plus de `desc`.
 */
import { jouerParLecture } from './lib/adressesFigees.mjs';

/** Les cases `col` d'une table du livre : nœud sous `prefixe` → la clé de sa ligne
 *  que `judge` (`scripts/source/derive-decoupes.mjs`) désigne. */
const cases = (prefixe, ch, sec, col, lignes) => Object.fromEntries(Object.entries(lignes).map(([noeud, row]) =>
  [`${prefixe}.${noeud}`, { ch, sec, secOcc: 1, row, col }]));

export const ADRESSES = Object.freeze({
  'src/data/sea-events.json': {
    ...cases('sea-events.boardEvents.entries', '15', 'tableau-des-evenements-de-bord', 'Événement', {
      'puissant-vortex': '–46 à –49',
      'calme-plat': '10 à 18',
      bruine: '38 à 43',
      usure: '44 à 47',
      'navigation-ordinaire': '48 à 80',
      'beau-temps': '103 à 109',
      'bonne-humeur': '110 à 115',
      'vents-favorables': '131 à 134',
      'marsouin-amical': '135 à 140',
    }),
    ...cases('sea-events.fastVoyage.entries', '15', 'longs-voyages-tres-rapides', 'Effet', {
      desastreux: '0 ou moins',
      ereintant: '1 à 2',
      difficile: '3 à 5',
      'sans-encombre': '6 à 9',
      parfait: '10 ou plus',
    }),
    ...cases('sea-events.portEvents.entries', '15', 'tableau-des-evenements-de-bord', 'Événement', {
      embrigadement: '1',
      'pretre-de-manann': '2',
      'controle-a-quai': '3',
      tempete: '4',
      'port-desert': '5',
      'gangs-des-quais': '6',
      penuries: '8',
      'pas-d-evenement': '9 à 12',
      'constructeur-de-navires-itinerant': '13',
      'trop-beau-pour-etre-vrai': '14',
      'beau-temps-au-port': '15',
      'passager-clandestin': '16',
      'rumeurs-commerciales': '17',
      'fete-de-manann': '18',
      'offre-de-mission': '19',
      'bonne-peche': '20',
      'saturation-de-produits': '21',
    }),
  },
  'src/data/land-cargo.json': {
    ...cases('land-cargo.rumeurs.entries', '13', 'index-geographique-de-la-freistadt-d-auerswald-2512-ci', 'Rumeur', {
      'rumeur-mariage': 'Produits de luxe, Vin, Vivres',
      'rumeur-rival-arme': 'Armement',
      'rumeur-incendie-d-entrepot': 'Vivres, Métal, Bois',
      'rumeur-temple-de-sigmar': 'Bois, Produits de luxe',
      'rumeur-verole-bleue': '21-25',
      'rumeur-concours-de-tartes': 'Vivres',
      'rumeur-fanatique-du-metal': '31-35',
      'rumeur-sorcier-en-amont': 'Métal, Bois, Produits de luxe',
      'rumeur-bandits': '41-45',
      'rumeur-bois-hantes': 'Vivres, Bois',
      'rumeur-communaute-etrange': '51-55',
      'rumeur-elfe': '56-60',
      'rumeur-repurgateur': '61-65',
      'rumeur-famine': 'Armement, Vivres, Laine',
      'rumeur-artiste': '71-75',
      'rumeur-nains-en-aval': 'Métal, Bois, Vin ou Eau-de-vie',
      'rumeur-hommes-betes': '81-85',
      'rumeur-ogre-de-la-milice': '86-90',
      'rumeur-naine-forgeron': 'Métal',
      'rumeur-puines-desherites': 'Armement, Vivres, Produits de luxe, Bois, Vin ou Eau-de-vie, Laine',
    }),
  },
  'src/data/sea-navigation.json': {
    ...cases('sea-navigation.orientation.changementDeCap.entries', '13', 'orientation', 'Conséquences', {
      0: '1-3',
      1: '4-6',
      2: '7-9',
      3: '10-11',
      4: '12',
    }),
    ...cases('sea-navigation.orientation.reperes', '13', 'orientation', 'Effets', {
      0: '4 ou plus',
      1: '0 à 3',
      2: '–2 à –0',
      3: '–3 à –4',
      4: '–5 ou moins',
    }),
    ...cases('sea-navigation.salissures.levels', '13', 'salissures', 'Description', {
      0: '–1 DR sur les Manœuvres',
      1: '–1 DR sur les Manœuvres, –1 M',
      2: '–2 DR sur les Manœuvres, –1 M',
      3: '–2 DR sur les Manœuvres, –2 M',
      4: '–3 DR sur les Manœuvres, –2 M, –1 DR sur tous les Tests de Navigation',
    }),
  },
  'src/data/drunkenness.json': {
    ...cases('ivresse.entries', '09', 'resistance-a-l-alcool-e-de-base', 'Ivre', {
      'bravoure-marienburgher': '1–2',
    }),
  },
  'src/data/naval-progression.json': {
    ...cases('progression-de-navire.entries', '13', 'irregularites-numeriques', 'Effet', {
      plus2: '4 ou plus',
      plus1: '1 à 3',
      normal: '–2 à 0',
      minus1: '–3 à –4',
      half: '–5 ou moins',
    }),
  },
  'src/data/driving-mishap.json': {
    ...cases('accidents-conduite-attelage.entries', '09', 'conduite-d-attelage-ag-de-base', 'Résultat', {
      'harnais-casse': '1–2',
      cahots: '3–5',
      'roue-brisee': '6–8',
      'essieu-casse': '9–10',
    }),
  },
});

if (import.meta.main) jouerParLecture(ADRESSES);
