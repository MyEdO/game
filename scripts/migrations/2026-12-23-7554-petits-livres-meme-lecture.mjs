/**
 * Migration #7554 — 105 entrées tirées de onze livres (Archives de l'Empire I et II, Aux Armes, L'Ennemi dans
 * l'Ombre et son Compagnon, le Compagnon de Mort sur le Reik, Zoo impérial, Middenheim, Altdorf, Pouvoir derrière le
 * trône, Nuits agitées et dures journées) ADRESSENT leur prose
 * (`desc` → `descRef`) : le livre en garde la seule copie. Leur prose et le passage du livre se lisent pareil, aux
 * blancs, à l'emphase Markdown et à la typographie près (guillemets, apostrophes, tirets, puces, points de suspension).
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES` et de `MONTAGES`  (les SEULS écrits)
 *   - `Source/**`                                  (les chapitres cités)
 *   - `src/data/books.json`                        (id de livre → dossier d'extraction)
 *
 * TABLES FIGÉES, mesurées le 2026-12-23. `ADRESSES` : un passage, blocs entiers ou case de table. `MONTAGES` : la prose
 * réunit des passages disjoints d'un chapitre. Le rendu de chaque adresse est PROUVÉ égal à la prose entière,
 * sans perte ni ajout (`jouerParLecture`, `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative. IDEMPOTENT : une entrée
 * adressée n'a plus de `desc`.
 */
import { jouerParLecture } from './lib/adressesFigees.mjs';

export const ADRESSES = Object.freeze({
  'src/data/activities.json': {
    inspire: { ch: '08', sec: 'discours-inspirant', secOcc: 1, b0: 0, b1: 0 },
    planification: { ch: '08', sec: 'planification', secOcc: 1, b0: 0, b1: 0 },
    infiltration: { ch: '08', sec: 'infiltration', secOcc: 1, b0: 0, b1: 0 },
    reperage: { ch: '08', sec: 'reperage', secOcc: 1, b0: 0, b1: 0 },
    sabotage: { ch: '08', sec: 'sabotage', secOcc: 1, b0: 0, b1: 0 },
    'ligne-de-mire': { ch: '08', sec: 'ligne-de-mire', secOcc: 1, b0: 0, b1: 0 },
    'tuez-la-bete': { ch: '08', sec: 'tuez-la-bete', secOcc: 1, b0: 0, b1: 0 },
    survol: { ch: '08', sec: 'survol', secOcc: 1, b0: 0, b1: 0 },
    'remaniement-contremaitre': { ch: '12', sec: 'remaniement-du-contremaitre-guerriers', secOcc: 1, b0: 0, b1: 4 },
  },
  'src/data/careers.json': {
    'mangeur-d-hommes': { ch: '02', sec: 'mangeur-d-hommes', secOcc: 1, b0: 1, b1: 5 },
    'patrouilleur-des-karak': { ch: '07', sec: 'capitaine-gardechamps-argent-5', secOcc: 1, b0: 6, b1: 9 },
    'cavalier-leger': { ch: '04', sec: 'tarifs', secOcc: 1, b0: 1, b1: 4 },
    'chevalier-panthere': { ch: '03', sec: 'au-combat', secOcc: 2, b0: 1, b1: 5 },
    'pretre-de-myrmidia': { ch: '06', sec: 'les-reliques-sacrees', secOcc: 1, b0: 5, b1: 10 },
    archer: { ch: '02', sec: 'dix-competences', secOcc: 1, b0: 3, b1: 8 },
    arquebusier: { ch: '02', sec: 'archers-non-humains', secOcc: 1, b0: 2, b1: 5 },
    cartographe: { ch: '02', sec: 'cartographe', secOcc: 1, b0: 1, b1: 4 },
  },
  'src/data/creatures.json': {
    'predateur-sanglant': { ch: '04', sec: 'predateur-sanglant', secOcc: 1, b0: 0, b1: 1 },
    'spectre-middenheim': { ch: '04', sec: 'spectre', secOcc: 1, b0: 0, b1: 1 },
    'ugrik-legaree': { ch: '01', sec: 'ugrik-l-egaree', secOcc: 1, b0: 0, b1: 0 },
    'artur-piedmarteau': { ch: '02', sec: 'artur-piedmarteau', secOcc: 1, b0: 0, b1: 2 },
    'brigitte-schleigel': { ch: '07', sec: 'brigitte-schleigel', secOcc: 1, b0: 0, b1: 2 },
    'furie-du-chaos': { ch: '13', sec: 'furies-du-chaos', secOcc: 1, b0: 0, b1: 2 },
    'horreur-rose': { ch: '13', sec: 'horreurs-de-tzeentch', secOcc: 1, b0: 0, b1: 3 },
    'horreur-bleue': { ch: '13', sec: 'horreurs-de-tzeentch', secOcc: 1, b0: 0, b1: 3 },
  },
  'src/data/mutations.json': {
    'chair-necrosee': { ch: '11', sec: 'chair-necrosee', secOcc: 1, b0: 2, b1: 2 },
    cretin: { ch: '11', sec: 'cretin', secOcc: 1, b0: 1, b1: 1 },
    'pattes-chevre': { ch: '11', sec: 'pattes-chevre', secOcc: 1, b0: 2, b1: 2 },
    'tete-pointue': { ch: '11', sec: 'tete-pointue', secOcc: 1, b0: 1, b1: 1 },
  },
  'src/data/qualities.json': {
    filet: { ch: '02', sec: 'filets', secOcc: 1, b0: 0, b1: 0 },
    salve: { ch: '10', sec: 'salve', secOcc: 1, b0: 0, b1: 1 },
  },
  'src/data/reseau-routier.json': {
    'diligences-quatre-saisons': { ch: '06', sec: 'les-diligences-des-quatre-saisons', secOcc: 1, b0: 0, b1: 1 },
    'lignes-rochet': { ch: '06', sec: 'les-lignes-rochet', secOcc: 1, b0: 0, b1: 3 },
    'diligences-tour-du-roc': { ch: '06', sec: 'les-diligences-de-la-tour-du-roc', secOcc: 1, b0: 0, b1: 2 },
  },
  'src/data/skills.json': {
    hypnotisme: { ch: '12', sec: 'hypnotisme-int-avancee', secOcc: 1, b0: 0, b1: 2 },
  },
  'src/data/species.json': {
    'halflings-cendreplaine': { ch: '02', sec: 'cendreplaine', secOcc: 1, b0: 0, b1: 2 },
    'halflings-basseronce': { ch: '02', sec: 'basseronce', secOcc: 1, b0: 0, b1: 2 },
    'halflings-piedfoin-piedpaille': { ch: '02', sec: 'piedfoin-piedpaille', secOcc: 1, b0: 0, b1: 2 },
    'halflings-pochegaree': { ch: '02', sec: 'pochegaree', secOcc: 1, b0: 0, b1: 2 },
    'halflings-havrebas': { ch: '02', sec: 'havrebas-dit-basfond', secOcc: 1, b0: 0, b1: 1 },
    'halflings-rumster': { ch: '02', sec: 'rumster', secOcc: 1, b0: 0, b1: 1 },
    'halflings-pavederonces': { ch: '02', sec: 'pavederonces', secOcc: 1, b0: 0, b1: 1 },
    'halflings-fraisedebois': { ch: '02', sec: 'fraisedebois', secOcc: 1, b0: 0, b1: 1 },
  },
  'src/data/spells.json': {
    'aspect-sublime': { ch: '13', sec: 'aspect-sublime', secOcc: 1, b0: 4, b1: 4 },
    'decharge-de-corruption': { ch: '13', sec: 'decharge-de-corruption', secOcc: 1, b0: 4, b1: 4 },
    'dechirer-l-aethyr': { ch: '13', sec: 'dechirer-l-aethyr', secOcc: 1, b0: 4, b1: 8 },
    'esclave-des-tenebres': { ch: '13', sec: 'esclave-des-tenebres', secOcc: 1, b0: 4, b1: 5 },
    'explosion-de-corruption': { ch: '13', sec: 'explosion-de-corruption', secOcc: 1, b0: 4, b1: 4 },
    obsession: { ch: '13', sec: 'obsession', secOcc: 1, b0: 3, b1: 5 },
    'odieux-messager': { ch: '13', sec: 'odieux-messager', secOcc: 1, b0: 3, b1: 3 },
    'pouvoir-du-chaos': { ch: '13', sec: 'pouvoir-du-chaos', secOcc: 1, b0: 4, b1: 4 },
    'aura-doree-de-tzeentch': { ch: '13', sec: 'aura-doree-de-tzeentch', secOcc: 1, b0: 2, b1: 2 },
    'eclair-du-changement': { ch: '13', sec: 'eclair-du-changement', secOcc: 1, b0: 4, b1: 4 },
    'feu-spirituel': { ch: '13', sec: 'feu-spirituel', secOcc: 1, b0: 4, b1: 4 },
    'flammes-vacillantes-du-capricieux-destin': { ch: '13', sec: 'flammes-vacillantes-du-capricieux-destin', secOcc: 1, b0: 4, b1: 4 },
    'la-main-pourpre': { ch: '13', sec: 'la-main-pourpre', secOcc: 1, b0: 3, b1: 4 },
    'malediction-de-tzeentch': { ch: '13', sec: 'malediction-de-tzeentch', secOcc: 1, b0: 4, b1: 5 },
    'maitre-du-destin': { ch: '13', sec: 'maitre-du-destin', secOcc: 1, b0: 3, b1: 4 },
    'parole-de-tzeentch': { ch: '13', sec: 'parole-de-tzeentch', secOcc: 1, b0: 4, b1: 6 },
    'terrifier-l-ennemi': { ch: '06', sec: 'terrifier-l-ennemi', secOcc: 1, b0: 1, b1: 2 },
    'en-terrain-dangereux': { ch: '06', sec: 'en-terrain-dangereux', secOcc: 1, b0: 4, b1: 4 },
    'frappe-rapide': { ch: '06', sec: 'frappe-rapide', secOcc: 1, b0: 1, b1: 1 },
    'bon-baiser-d-la-fosse-noire': { ch: '01', sec: 'exemples-de-miracles-de-la-deesse-araignee', secOcc: 1, b0: 3, b1: 3 },
    'bouf-crane': { ch: '02', sec: 'bouf-crane', secOcc: 1, b0: 3, b1: 3 },
    'broyeur-d-os': { ch: '02', sec: 'broyeur-d-os', secOcc: 1, b0: 4, b1: 4 },
    'goinfre-costaud': { ch: '02', sec: 'goinfre-costaud', secOcc: 1, b0: 4, b1: 5 },
    goutemort: { ch: '02', sec: 'goutemort', secOcc: 1, b0: 2, b1: 2 },
    'la-gueule': { ch: '02', sec: 'la-gueule', secOcc: 1, b0: 3, b1: 6 },
    trollboyaux: { ch: '02', sec: 'trollboyaux', secOcc: 1, b0: 4, b1: 4 },
  },
  'src/data/symptoms.json': {
    delire: { ch: '11', sec: 'delire', secOcc: 1, b0: 0, b1: 3 },
  },
  'src/data/talents.json': {
    massif: { ch: '02', sec: 'massif', secOcc: 1, b0: 1, b1: 1 },
    vice: { ch: '02', sec: 'vice-cible', secOcc: 1, b0: 2, b1: 2 },
    'commandant-d-equipe': { ch: '13', sec: 'commandant-d-equipe', secOcc: 1, b0: 2, b1: 2 },
    'empreint-d-ulgu': { ch: '15', sec: 'max-1', secOcc: 1, b0: 1, b1: 1 },
  },
  'src/data/traits.json': {
    'voleur-de-chair': { ch: '11', sec: 'voleur-de-chair', secOcc: 1, b0: 0, b1: 1 },
    fouissement: { ch: '14', sec: 'nouveau-trait-de-creature-fouissement', secOcc: 1, b0: 0, b1: 1 },
    capricieux: { ch: '15', sec: 'capricieux', secOcc: 1, b0: 0, b1: 1 },
    destabilisant: { ch: '14', sec: 'nouveau-trait-de-creature-fouissement', secOcc: 1, row: 'Déstabilisant', col: 'Description' },
    'marque-de-tzeentch': { ch: '13', sec: 'nouveau-trait-de-creature-marque-de-tzeentch', secOcc: 1, b0: 0, b1: 1 },
    absorption: { ch: '11', sec: 'absorption', secOcc: 1, b0: 0, b1: 0 },
    amorphe: { ch: '11', sec: 'amorphe', secOcc: 1, b0: 0, b1: 0 },
    contagieux: { ch: '11', sec: 'contagieux-type', secOcc: 1, b0: 0, b1: 0 },
    decerebre: { ch: '11', sec: 'decerebre', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/trappings.json': {
    filet: { ch: '02', sec: 'filets', secOcc: 1, b0: 0, b1: 0 },
    'baiser-de-la-vouivre': { ch: '13', sec: 'baiser-de-la-vouivre', secOcc: 1, b0: 2, b1: 2 },
    boursoufleur: { ch: '13', sec: 'boursoufleur', secOcc: 1, b0: 2, b1: 4 },
    sibilance: { ch: '13', sec: 'sibilance', secOcc: 1, b0: 2, b1: 3 },
  },
  'src/data/vehicles.json': {
    'chariot-lourd': { ch: '07', sec: 'chariots', secOcc: 1, b0: 0, b1: 0 },
    'chariot-leger': { ch: '07', sec: 'chariots', secOcc: 1, b0: 0, b1: 0 },
    'chariot-moyen': { ch: '07', sec: 'chariots', secOcc: 1, b0: 0, b1: 0 },
  },
});

export const MONTAGES = Object.freeze({
  'src/data/activities.json': {
    'recherche-universitaire': { ch: '12', parts: [{ sec: 'recherche-universitaire', secOcc: 1, b0: 0, b1: 1 }, { sec: 'recherche-universitaire', secOcc: 1, b0: 3, b1: 3 }] },
  },
  'src/data/careers.json': {
    'chevaucheur-de-blaireau': { ch: '07', parts: [{ sec: 'chevaucheur-de-blaireau', secOcc: 2, b0: 0, b1: 1 }, { sec: 'maitre-blaireau-or-1', secOcc: 1, b0: 3, b1: 5 }] },
    gardechamps: { ch: '07', parts: [{ sec: 'maitre-blaireau-or-1', secOcc: 1, b0: 6, b1: 6 }, { sec: 'capitaine-gardechamps-argent-5', secOcc: 1, b0: 2, b1: 5 }] },
    'boucher-ogre': { ch: '02', parts: [{ sec: 'boucher-ogre-ogre', secOcc: 1, b0: 0, b1: 0 }, { sec: 'maitre-massacreur-argent-4', secOcc: 1, b0: 4, b1: 6 }] },
    hallebardier: { ch: '02', parts: [{ sec: 'frontieres-genantes', secOcc: 1, b0: 1, b1: 1 }, { sec: 'frontieres-genantes', secOcc: 1, b0: 3, b1: 5 }, { sec: 'frontieres-genantes', secOcc: 1, b0: 2, b1: 2 }] },
    'joueur-d-epee': { ch: '02', parts: [{ sec: 'la-garde-von-kragsburg', secOcc: 1, b0: 1, b1: 1 }, { sec: 'capitaine-joueur-d-epee-or-2', secOcc: 1, b0: 3, b1: 4 }, { sec: 'la-garde-von-kragsburg', secOcc: 1, b0: 2, b1: 2 }] },
    artilleur: { ch: '02', parts: [{ sec: 'les-arquebusiers-de-ferlangen', secOcc: 1, b0: 2, b1: 2 }, { sec: 'les-arquebusiers-de-ferlangen', secOcc: 1, b0: 4, b1: 5 }, { sec: 'les-arquebusiers-de-ferlangen', secOcc: 1, b0: 3, b1: 3 }] },
  },
  'src/data/creatures.json': {
    'technomage-du-clan-skryre': { ch: '13', parts: [{ sec: 'technomage-du-clan-skryre', secOcc: 1, b0: 5, b1: 5 }, { sec: 'technomage-du-clan-skryre', secOcc: 1, b0: 3, b1: 3 }] },
  },
  'src/data/naval-traits.json': {
    'coque-de-course': { ch: '12', parts: [{ sec: 'coque-de-course', secOcc: 1, b0: 2, b1: 2 }, { sec: 'le-bateau-le-plus-rapide-du-reik', secOcc: 1, b0: 2, b1: 3 }] },
  },
  'src/data/reseau-routier.json': {
    'patrouille-routiere': { ch: '10', parts: [{ sec: 'patrouilles-routieres', secOcc: 1, b0: 0, b1: 0 }, { sec: 'les-justiciers', secOcc: 1, b0: 1, b1: 1 }] },
  },
  'src/data/species.json': {
    'halflings-tuilecaramel': { ch: '02', parts: [{ sec: 'tuilecaramel', secOcc: 1, b0: 0, b1: 0 }, { sec: 'tuilecaramel', secOcc: 1, b0: 2, b1: 3 }] },
  },
  'src/data/symptoms.json': {
    gonflement: { ch: '11', parts: [{ sec: 'gonflement', secOcc: 1, b0: 0, b1: 3 }, { sec: 'options-mais-c-est-impossible', secOcc: 1, b0: 3, b1: 4 }] },
    'vers-de-carie': { ch: '16', parts: [{ sec: 'effets-des-vers-de-carie', secOcc: 1, b0: 1, b1: 1 }, { sec: 'effets-des-vers-de-carie', secOcc: 1, b0: 3, b1: 4 }] },
  },
  'src/data/trappings.json': {
    'long-sommeil': { ch: '13', parts: [{ sec: 'long-sommeil', secOcc: 1, b0: 2, b1: 2 }, { sec: 'apothicaire-ou-sorcier-dissident', secOcc: 1, b0: 2, b1: 2 }] },
    'anneau-d-opsianon': { ch: '11', parts: [{ sec: 'anneau-d-opsianon', secOcc: 1, b0: 0, b1: 1 }, { sec: 'regles', secOcc: 1, b0: 0, b1: 2 }] },
  },
});

if (import.meta.main) jouerParLecture(ADRESSES, MONTAGES);
