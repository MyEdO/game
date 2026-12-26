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
  { fichier: 'src/data/spells.json', ref: 'almanach', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'art-de-la-malediction', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'connais-ton-ennemi', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'corrompre-une-pierre-gardienne', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'creer-une-pierre-de-pouvoir', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'creer-une-propriete-de-pierre-gardienne', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'enchanter-une-plante', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'envoi-psychique', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'excretions-incontrolables', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'frappe-rapide', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'fureur-de-l-ocean', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'glamour', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'graver-une-pierre-d-ogham', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'invocation-de-demon', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'les-faux-croisees', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'lever-une-malediction', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'lien-avec-les-poissons', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'lien-spirituel-superieur', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'lier-un-esprit-a-une-pierre-de-pouvoir', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'lier-une-bete-monstrueuse', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'main-verte', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'mots-primordiaux', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'oeil-invisible', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'sens-des-tempetes', occurrence: 1 },
  { fichier: 'src/data/spells.json', ref: 'visage-oublie', occurrence: 1 },
];
