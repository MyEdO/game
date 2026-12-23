/**
 * Migration #7554 — 106 entrées tirées de huit livres (Archives de l'Empire I et II, L'Ennemi dans l'Ombre et son
 * Compagnon, le Compagnon de Mort sur le Reik, Aux Armes, Zoo impérial, Altdorf) ADRESSENT leur prose
 * (`desc` → `descRef`) : le livre en garde la seule copie.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES`        (les SEULS écrits)
 *   - `Source/**`                        (les chapitres cités)
 *   - `src/data/books.json`              (id de livre → dossier d'extraction)
 *
 * TABLE FIGÉE `ADRESSES`, mesurée le 2026-12-22 : la plus petite unité du livre qui contient la prose, au lieu
 * unique qui la porte. Chaque cible est PROUVÉE avant d'être écrite (`migrerParAdressesFigees`,
 * `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative.
 * IDEMPOTENT : une entrée adressée n'a plus de `desc`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrerParAdressesFigees } from './lib/adressesFigees.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

export const ADRESSES = Object.freeze({
  'src/data/activities.json': {
    convalescence: { ch: '09', sec: 'nouvelle-activite-convalescence', secOcc: 1, b0: 0, b1: 0 },
    'rassembler-des-forces': { ch: '08', sec: 'rassembler-des-forces', secOcc: 1, b0: 0, b1: 0 },
    motivation: { ch: '08', sec: 'motivation', secOcc: 1, b0: 0, b1: 0 },
    'pluie-de-fleches': { ch: '08', sec: 'pluie-de-fleches', secOcc: 1, b0: 0, b1: 0 },
    protection: { ch: '08', sec: 'protection', secOcc: 1, b0: 0, b1: 0 },
    'tenez-votre-position': { ch: '08', sec: 'tenez-votre-position', secOcc: 1, b0: 0, b1: 0 },
    'compte-a-rebours': { ch: '08', sec: 'compte-a-rebours', secOcc: 1, b0: 0, b1: 0 },
    percee: { ch: '08', sec: 'percee', secOcc: 1, b0: 0, b1: 0 },
    charge: { ch: '08', sec: 'charge', secOcc: 1, b0: 0, b1: 0 },
    duel: { ch: '08', sec: 'duel', secOcc: 1, b0: 0, b1: 0 },
    intrus: { ch: '08', sec: 'intrus', secOcc: 1, b0: 0, b1: 0 },
    rassemblement: { ch: '08', sec: 'la-bataille', secOcc: 1, b0: 4, b1: 4 },
    'plein-air': { ch: '08', sec: 'plein-air', secOcc: 1, b0: 0, b1: 0 },
    approvisionnement: { ch: '08', sec: 'approvisionnement', secOcc: 1, b0: 0, b1: 0 },
    'recueillir-informations': { ch: '08', sec: 'recueillir-des-informations', secOcc: 1, b0: 0, b1: 0 },
    'rester-aux-aguets': { ch: '08', sec: 'rester-aux-aguets', secOcc: 1, b0: 0, b1: 0 },
    'etablir-cartes': { ch: '08', sec: 'etablir-des-cartes', secOcc: 1, b0: 0, b1: 1 },
    'pratiquer-competence': { ch: '08', sec: 'pratiquer-une-competence', secOcc: 1, b0: 0, b1: 0 },
    'monter-camp': { ch: '08', sec: 'monter-un-camp', secOcc: 1, b0: 0, b1: 0 },
    leitdorf: { ch: '12', sec: 'defense-de-leitdorf-guerriers', secOcc: 1, b0: 0, b1: 4 },
    punchausen: { ch: '12', sec: 'fabuleuse-vente-des-aventures-du-comte-de-punchausen-guerriers', secOcc: 1, b0: 0, b1: 1 },
    penitence: { ch: '12', sec: 'penitence', secOcc: 1, b0: 0, b1: 2 },
    'entrainement-arme-inhabituelle': { ch: '12', sec: 'entrainement-avec-une-arme-inhabituelle', secOcc: 1, b0: 0, b1: 1 },
    'tester-objets-magiques': { ch: '12', sec: 'tester-des-objets-magiques', secOcc: 1, b0: 0, b1: 2 },
    mecenat: { ch: '12', sec: 'mecenat', secOcc: 1, b0: 0, b1: 1 },
  },
  'src/data/careers.json': {
    'chevalier-errant': { ch: '03', sec: 'incursion-forestiere', secOcc: 1, b0: 2, b1: 4 },
    'chevalier-du-loup-blanc': { ch: '03', sec: 'chevalier-commandant-or-3', secOcc: 1, b0: 2, b1: 3 },
  },
  'src/data/creatures.json': {
    'isrogdal-lempresse': { ch: '01', sec: 'capitaine-hrothyogg', secOcc: 1, b0: 3, b1: 3 },
    'nazzaalta-affabule': { ch: '02', sec: 'nazzaalta-affabule', secOcc: 1, b0: 0, b1: 2 },
    'chien-de-trait': { ch: '07', sec: 'animaux-de-trait-et-montures', secOcc: 1, b0: 1, b1: 1 },
    'eusapia-balacanon': { ch: '09', sec: 'eusapia-balacanon', secOcc: 1, b0: 0, b1: 0 },
    'brochet-du-stir-fluvial': { ch: '15', sec: 'brochets-du-stir', secOcc: 1, b0: 0, b1: 0 },
    'anguille-du-reik': { ch: '15', sec: 'anguilles-du-reik', secOcc: 1, b0: 0, b1: 1 },
    'sangsue-geante': { ch: '15', sec: 'sangsues-geantes', secOcc: 1, b0: 0, b1: 1 },
    'sangsue-des-arbres': { ch: '15', sec: 'sangsues-des-arbres', secOcc: 1, b0: 0, b1: 0 },
    naiade: { ch: '15', sec: 'naiades', secOcc: 1, b0: 0, b1: 0 },
    'destrier-cheval-de-guerre-lourd': { ch: '03', sec: 'les-chevaux', secOcc: 1, b0: 0, b1: 1 },
  },
  'src/data/maladies.json': {
    'fievre-cerebrale-pourpre': { ch: '11', sec: 'la-fievre-cerebrale-pourpre', secOcc: 1, b0: 0, b1: 0 },
    pneumonie: { ch: '08', sec: 'pneumonie', secOcc: 1, b0: 0, b1: 0 },
    'rhume-commun': { ch: '08', sec: 'rhume-commun', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/mutations.json': {
    'tete-bestiale-chien': { ch: '11', sec: 'tete-bestiale-chien', secOcc: 1, b0: 1, b1: 1 },
  },
  'src/data/naval-traits.json': {
    cale: { ch: '07', sec: 'superstructure', secOcc: 1, b0: 0, b1: 0 },
    bouteur: { ch: '12', sec: 'bouteur', secOcc: 1, b0: 2, b1: 2 },
    'murs-blindes': { ch: '12', sec: 'murs-blindes', secOcc: 1, b0: 2, b1: 2 },
    safran: { ch: '12', sec: 'safran', secOcc: 1, b0: 2, b1: 2 },
    'plat-bord': { ch: '12', sec: 'plat-bord', secOcc: 1, b0: 2, b1: 2 },
    allegement: { ch: '12', sec: 'allegement', secOcc: 1, b0: 2, b1: 2 },
    'greement-de-course': { ch: '12', sec: 'greement-de-course', secOcc: 1, b0: 2, b1: 3 },
    fourquines: { ch: '12', sec: 'fourquines', secOcc: 1, b0: 2, b1: 2 },
  },
  'src/data/qualities.json': {
    siege: { ch: '08', sec: 'atout-siege', secOcc: 1, b0: 0, b1: 0 },
    magique: { ch: '04', sec: 'atouts-d-armes-magiques', secOcc: 1, b0: 3, b1: 3 },
    'filet-barbele': { ch: '02', sec: 'filets', secOcc: 1, b0: 1, b1: 1 },
  },
  'src/data/reseau-routier.json': {
    'route-imperiale': { ch: '06', sec: 'les-routes', secOcc: 1, b0: 3, b1: 3 },
    'route-principale': { ch: '06', sec: 'routes-principales', secOcc: 1, b0: 0, b1: 0 },
    'route-secondaire': { ch: '06', sec: 'routes-secondaires', secOcc: 1, b0: 0, b1: 0 },
    'auberge-relais': { ch: '06', sec: 'auberges-relais', secOcc: 1, b0: 0, b1: 0 },
    'poste-de-peage': { ch: '10', sec: 'postes-de-peage', secOcc: 1, b0: 1, b1: 2 },
  },
  'src/data/species.json': {
    'halflings-piedpaille': { ch: '02', sec: 'piedpaille', secOcc: 1, b0: 0, b1: 2 },
  },
  'src/data/spells.json': {
    'festin-des-damnes': { ch: '02', sec: 'festin-des-damnes', secOcc: 1, b0: 2, b1: 3 },
    'avantage-de-tzeentch': { ch: '13', sec: 'avantage-de-tzeentch', secOcc: 1, b0: 2, b1: 3 },
    'feu-bleu-de-tzeentch': { ch: '13', sec: 'feu-bleu-de-tzeentch', secOcc: 1, b0: 3, b1: 4 },
    'feu-rose-de-tzeentch': { ch: '13', sec: 'feu-rose-de-tzeentch', secOcc: 1, b0: 4, b1: 5 },
    'tempete-de-feu-de-tzeentch': { ch: '13', sec: 'tempete-de-feu-de-tzeentch', secOcc: 1, b0: 4, b1: 5 },
    'transformation-de-tzeentch': { ch: '13', sec: 'transformation-de-tzeentch', secOcc: 1, b0: 4, b1: 4 },
    'commander-la-legion': { ch: '06', sec: 'commander-la-legion', secOcc: 1, b0: 3, b1: 3 },
    'en-bon-ordre': { ch: '06', sec: 'en-bon-ordre', secOcc: 1, b0: 4, b1: 4 },
    'connais-ton-ennemi': { ch: '06', sec: 'connais-ton-ennemi', secOcc: 1, b0: 2, b1: 2 },
    'devotion-de-la-vierge-guerriere': { ch: '06', sec: 'devotion-de-la-vierge-guerriere', secOcc: 1, b0: 3, b1: 3 },
    'fureur-vengeresse': { ch: '06', sec: 'fureur-vengeresse', secOcc: 1, b0: 1, b1: 1 },
    'nuee-d-escampette': { ch: '01', sec: 'exemples-de-miracles-de-la-deesse-araignee', secOcc: 1, b0: 8, b1: 8 },
  },
  'src/data/symptoms.json': {
    'crampes-abdominales': { ch: '16', sec: 'crampes-abdominales', secOcc: 1, b0: 0, b1: 4 },
  },
  'src/data/talents.json': {
    'sang-neuf': { ch: '06', sec: 'sang-neuf', secOcc: 1, b0: 2, b1: 2 },
    'benediction-de-tzeentch': { ch: '13', sec: 'benediction-de-tzeentch', secOcc: 1, b0: 1, b1: 1 },
    'disciple-du-changement': { ch: '13', sec: 'disciple-du-changement', secOcc: 1, b0: 1, b1: 1 },
    'double-vie': { ch: '13', sec: 'double-vie', secOcc: 1, b0: 1, b1: 1 },
  },
  'src/data/traits.json': {
    resistant: { ch: '08', sec: 'atout-resistant', secOcc: 1, b0: 0, b1: 0 },
    'impenetrable-structure': { ch: '08', sec: 'atout-impenetrable', secOcc: 1, b0: 0, b1: 0 },
    ogre: { ch: '02', sec: 'un-lourd-fardeau', secOcc: 1, b0: 0, b1: 0 },
    entete: { ch: '07', sec: 'animaux-de-trait-et-montures', secOcc: 1, b0: 8, b1: 8 },
    'forme-de-guerriere-naiade': { ch: '15', sec: 'forme-de-guerriere-naiade', secOcc: 1, b0: 0, b1: 5 },
    aquatique: { ch: '15', sec: 'aquatique', secOcc: 1, b0: 0, b1: 0 },
    's-accrocher-pour-se-nourrir': { ch: '15', sec: 's-accrocher-pour-se-nourrir', secOcc: 1, b0: 0, b1: 2 },
    engloutir: { ch: '15', sec: 'engloutir', secOcc: 1, b0: 0, b1: 0 },
    hallucinogene: { ch: '15', sec: 'hallucinogene', secOcc: 1, b0: 0, b1: 0 },
    rampant: { ch: '15', sec: 'rampant', secOcc: 1, b0: 0, b1: 0 },
    'salive-analgesique': { ch: '15', sec: 'salive-analgesique', secOcc: 1, b0: 0, b1: 0 },
    'salive-anticoagulante': { ch: '15', sec: 'salive-anticoagulante', secOcc: 1, b0: 0, b1: 0 },
    'dresse-cavalerie-de-choc': { ch: '09', sec: 'nouveau-trait-dresse-cavalerie-de-choc', secOcc: 1, b0: 0, b1: 2 },
  },
  'src/data/trappings.json': {
    'massue-ogre': { ch: '02', sec: 'massues-ogres', secOcc: 1, b0: 0, b1: 1 },
    'poing-de-fer': { ch: '02', sec: 'poing-de-fer', secOcc: 1, b0: 0, b1: 0 },
    'grande-massue-ogre': { ch: '02', sec: 'massues-ogres', secOcc: 1, b0: 0, b1: 1 },
    'lance-harpon': { ch: '02', sec: 'lance-harpon', secOcc: 1, b0: 0, b1: 0 },
    'piege-a-chaines': { ch: '02', sec: 'piege-a-chaines', secOcc: 1, b0: 0, b1: 0 },
    'grande-lance': { ch: '02', sec: 'grande-lance', secOcc: 1, b0: 0, b1: 0 },
    'canon-crache-plomb': { ch: '02', sec: 'canon-crache-plomb', secOcc: 1, b0: 0, b1: 0 },
    'pistolet-ogre': { ch: '02', sec: 'pistolet-ogre', secOcc: 1, b0: 0, b1: 0 },
    gesundheit: { ch: '04', sec: 'gesundheit-preparation-cataplasme', secOcc: 1, b0: 0, b1: 0 },
    'racine-des-tombes': { ch: '04', sec: 'racine-des-tombes', secOcc: 1, b0: 1, b1: 3 },
    'rouille-mouchetee': { ch: '04', sec: 'rouille-mouchetee', secOcc: 1, b0: 1, b1: 2 },
    'baton-pointu': { ch: '08', sec: 'les-munitions', secOcc: 1, b0: 1, b1: 2 },
    caillou: { ch: '08', sec: 'les-munitions', secOcc: 1, b0: 1, b1: 1 },
    'broyeur-d-os': { ch: '13', sec: 'broyeur-d-os', secOcc: 1, b0: 2, b1: 2 },
    silence: { ch: '13', sec: 'silence', secOcc: 1, b0: 3, b1: 5 },
    'vision-de-vie': { ch: '13', sec: 'vision-de-vie', secOcc: 1, b0: 2, b1: 3 },
  },
  'src/data/vehicles.json': {
    charrette: { ch: '07', sec: 'charrettes', secOcc: 1, b0: 0, b1: 0 },
    'charrette-a-bras': { ch: '07', sec: 'charrettes-a-bras', secOcc: 1, b0: 0, b1: 0 },
  },
});

/** Migre le TEXTE du document `fichier`, entrée par entrée : deux entrées peuvent porter la même prose, l'ancre
 *  n'est unique que dans la sienne. Sur panne, le texte rendu est l'entrée intacte.
 *  @param {string} brut @param {string} fichier */
export function migrer(brut, fichier) {
  const gestes = [];
  const echecs = [];
  const texte = brut.replace(/^ {2}\{\n[^]*?\n {2}\}/gmu, (entree) => {
    const bilan = migrerParAdressesFigees(`[${entree}]`, ADRESSES[fichier], fichier);
    gestes.push(...bilan.gestes);
    echecs.push(...bilan.echecs);
    return bilan.texte.slice(1, -1);
  });
  return { texte: echecs.length ? brut : texte, gestes, echecs };
}

if (import.meta.main) {
  const bilans = Object.keys(ADRESSES).map((fichier) => {
    const cible = path.join(ROOT, fichier);
    const brut = readFileSync(cible, 'utf8');
    return { fichier, cible, brut, ...migrer(brut, fichier) };
  });
  const echecs = bilans.flatMap((b) => b.echecs);
  if (echecs.length) {
    console.error(`PANNE — ${echecs.length} adresse(s) refusée(s), RIEN n'a été écrit :`);
    for (const e of echecs) console.error(`  ${e}`);
    process.exit(1);
  }
  for (const b of bilans) {
    if (b.texte !== b.brut) writeFileSync(b.cible, b.texte, 'utf8');
    console.log(`${b.fichier} — ${b.gestes.length} adressée(s)`);
    for (const g of b.gestes) console.log(`  ${g.id.padEnd(40)} ${g.adresse}`);
  }
}
