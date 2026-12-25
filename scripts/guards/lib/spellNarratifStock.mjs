// STOCK CLIQUETÉ des sorts NARRATIFS (DoD de #838) — consommé par `src/data/spell-narratifs.test.ts`,
// GÉNÉRÉ par `npx tsx scripts/guards/lib/regenStock.mts scripts/data/lib/sortsNarratifs.ts` depuis la mesure
// `sitesNarratifs` (`scripts/data/lib/sortsNarratifs.ts`), qui classe par `spellSupportOf`
// (`src/engine/spellspec.ts`) — la MÊME classification que `docs/sorts-implementation.md` et la fiche.
//
// FORME DES ENTRÉES — `{ fichier, ref, occurrence }` (`cleDeSite`, `scripts/guards/lib/stock.mjs`) :
// `fichier` = `src/data/spells.json`, le dataset qui déclare le sort, `ref` = son id.
//
// UN SEUL CONTRAT : l'ensemble EXACT, dans les deux sens (`ecartDuVolet`) — un sort narratif hors
// stock échoue, une entrée qui n'est plus narrative échoue. Aucun PLAFOND. Une entrée se solde en
// MÉCANISANT le sort (`effects`), puis en relançant le régénérateur. Toute prose posée ENTRE les
// entrées est mangée à la régénération.

export const SPELL_NARRATIF_STOCK = [
  { fichier: 'src/data/spells.json', ref: 'abondance-de-rhya', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'almanach', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'apaiser-les-eaux', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'appat', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'art-de-la-malediction', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'aspect-sublime', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'avantage-de-tzeentch', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'benediction-de-conscience', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'bruits', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'capuche-vengeresse', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'caresse-maudite', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'chevaucher-l-obscurite', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'comprehension-parfaite', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'configuration-du-terrain', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'connais-ton-ennemi', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'corrompre-une-pierre-gardienne', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'creer-une-pierre-de-pouvoir', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'creer-une-propriete-de-pierre-gardienne', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'ecouler-le-butin', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'en-catimini', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'excretions-incontrolables', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'faire-fi-de-l-humeur-de-manann', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'fermentation', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'frappe-rapide', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'glamour', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'graver-une-pierre-d-ogham', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'invitation', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'invocation-de-demon', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'la-main-pourpre', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'les-faux-croisees', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'lever-une-malediction', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'libere-ton-esprit', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'lier-un-esprit-a-une-pierre-de-pouvoir', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'lier-une-bete-monstrueuse', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'longue-allonge', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'malediction-de-la-langue-traitresse', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'malediction-de-la-maitresse-cruelle', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'miroir-mystique', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'murmure-de-la-nature', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'murmures', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'nepenthes', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'odieux-messager', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'orbe-de-hysh', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'perte-de-memoire', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'preservation', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'purification-de-l-eau', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'que-d-eau-que-d-eau', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'rigidite-de-l-acier', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'seigneur-de-la-chasse', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'serrure-ouverte', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'tourbillon', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'un-pigeon-ideal', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'visage-oublie', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'voie-des-terres-sauvages', occurrence: 1 },
];
