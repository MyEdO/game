/**
 * LE CARACTÈRE DES GENS DE SKEGGI (MyEdO/game#7915) : ce que le joueur lit d'un compagnon qu'il engage, dit comme on le
 * dirait de quelqu'un du port, et ce qui a pu lier deux d'entre eux à Skeggi. Valeurs d'adaptation : les tirages restent
 * ceux des tables du livre (GMI 01 l.38-64 ; GMB 36 l.154-209), celle des liens a ses propres rangées.
 */
const TRAITS = {
  arrogance: 'Toujours raison, même dans l’erreur',
  grivoiserie: 'Des blagues salées à chaque repas',
  impetuosite: 'Fonce d’abord, réfléchit ensuite',
  calcul: 'Ne fait rien sans y gagner',
  desinvolture: 'Prend tout à la légère',
  charme: 'Plaît à tout le monde',
  froideur: 'Ne montre rien de ce qui fait mal',
  assurance: 'Ne doute de rien',
  grossierete: 'Jure à chaque phrase',
  malhonnetete: 'Ment, même pour rien',
  ferocite: 'Cherche la bagarre',
  melancolie: 'Pense souvent au pays',
  bienveillance: 'Donne sa part aux autres',
  sociabilite: 'Parle à tout le monde',
  honnetete: 'Dit toujours la vérité, même quand ça gêne',
  indignation: 'Se fâche contre toutes les injustices',
  naivete: 'Croit tout ce qu’on lui raconte',
  obsession: 'N’a qu’une idée en tête : l’or',
  discretion: 'Se fait oublier',
  reserve: 'Parle peu',
  impolitesse: 'Dit ce qui lui passe par la tête',
  perspicacite: 'Voit ce que les autres ratent',
  vanite: 'Soigne son allure, même dans la boue',
  inquietude: 'S’attend toujours au pire',
  zele: 'Travaille trop, et veut que ça se sache',
};

const MANIES = {
  'talent-magique-sur-le-tard': 'Fait des rêves qui se réalisent',
  'dependance-a-des-substances-ou-actes-illicites': 'Boit dès le matin',
  'malchance-chronique': 'Casse ou perd tout ce qu’on lui confie',
  'dettes-envers-les-mauvaises-personnes': 'Doit de l’argent à des gens de Skeggi',
  'au-bord-de-l-heresie': 'Pose trop de questions sur les dieux',
  'piete-extreme': 'Prie avant chaque repas',
  'chance-recente': 'A gagné gros aux dés, et le raconte',
  'commerages-et-trop-bien-au-courant': 'Connaît les secrets de tout le port',
  'talent-cache': 'Chante très bien, et s’en cache',
  'tres-mauvaise-memoire-immediate': 'Oublie les noms',
  'mutation-mineure-dissimulee': 'Garde toujours ses gants',
  'ideaux-revolutionnaires': 'Dit que les sterks volent tout le monde',
  'en-quete-d-investisseurs-pour-un-nouveau-projet': 'Cherche de l’argent pour une affaire sûre',
  'superstition-sans-raison': 'Crache par terre avant chaque départ',
  'fausse-identite': 'Ne répond pas toujours à son nom',
  'en-fuite-d-un-passe-sombre': 'Se retourne souvent',
  'banni-par-les-siens': 'Ne peut pas rentrer au pays',
  'aventurier-tout-juste-retire': 'Avait juré d’arrêter l’aventure',
  'se-repete-sans-cesse': 'Raconte toujours la même histoire',
  'reputation-scandaleuse': 'Fait taire une taverne en entrant',
  'prieres-a-des-puissances-obscures': 'Parle tout bas, la nuit, à personne',
  'reputation-sans-tache': 'N’a jamais volé, et tout le port le sait',
  'etonnamment-lettre-ou-illettre': 'Lit et écrit mieux que les marchands',
  'sans-le-sou-au-desespoir': 'N’a que les vêtements qu’on lui voit',
  'figure-connue-de-sa-communaute': 'Salue tout le monde par son nom',
};

const LIENS = {
  'meme-navire': 'Arrivés par le même navire',
  dette: 'Une dette, et pas d’accord sur la somme',
  'nuits-de-garde': 'Des nuits de garde sur la même palissade',
  'meme-village': 'Le même village, au pays',
  'bagarre-pour-rire': 'Une bagarre de taverne, dont on rit encore',
  'bagarre-rancuniere': 'Une bagarre de taverne, dont on ne rit pas',
  'meme-fievre': 'La même fièvre, la même semaine',
  'ami-enterre': 'Un ami commun, enterré à Skeggi',
  'expedition-perdue': 'Une expédition dont peu sont revenus',
  vol: 'Un vol : l’un sait qui l’a fait, l’autre le cherche encore',
  'meme-sterk': 'Le même sterk, quitté la même semaine',
  'vie-sauvee': 'Une vie sauvée, jamais remboursée',
  'mariage-manque': 'Un mariage manqué entre leurs familles',
  'fausse-carte': 'Une carte achetée à deux, et fausse',
  'meme-metier': 'Le même métier, et chacun se croit meilleur',
  cousins: 'Des cousins éloignés',
  'nuit-dans-la-jungle': 'Une nuit perdus dans la jungle',
  cachot: 'Un cachot partagé à la Pierre aux Chaînes',
  'partie-de-des': 'Une partie de dés qui dure depuis un an',
  'rien-en-commun': 'Rien en commun, et déjà une dispute',
};

/** Les rangées `textes` d'une table tirée au d100, à parts égales, sous les ids que `prefixe` ouvre. */
function rangees(prefixe: string, textes: Readonly<Record<string, string>>) {
  const part = 100 / Object.keys(textes).length;
  return Object.entries(textes).map(([id, label], i) => ({ id: `${prefixe}-${id}`, min: i * part + 1, max: (i + 1) * part, label, ops: [] }));
}

/** Les tables de caractère telles que Skeggi les dit. */
export const CARACTERES_DE_SKEGGI = {
  'caractere-trait': { entries: rangees('caractere-trait', TRAITS), maison: 'Les vingt-cinq traits du livre, au même dé, dits en une phrase comme on parle de quelqu’un.' },
  'caractere-manie': { entries: rangees('caractere-manie', MANIES), maison: 'Les vingt-cinq manies du livre, au même dé, dites par ce qu’on voit de la personne à Skeggi.' },
  'liens-entre-personnages': { entries: rangees('lien', LIENS), maison: 'Les liens du livre se nouent dans l’Empire (Altdorf, Nordland, Sartosa) ; ceux-ci se nouent à Skeggi, au port, à la palissade ou dans la jungle.' },
};
