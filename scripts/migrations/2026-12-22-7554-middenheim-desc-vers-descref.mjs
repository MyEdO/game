/**
 * Migration #7554 — 45 entrées tirées de Middenheim ADRESSENT leur prose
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
  'src/data/careers.json': {
    'frere-loup': { ch: '09', sec: 'humains-du-nordland', secOcc: 1, b0: 5, b1: 9 },
  },
  'src/data/creatures.json': {
    'enfant-d-ulric': { ch: '04', sec: 'enfant-d-ulric', secOcc: 1, b0: 0, b1: 3 },
    'enfant-d-ulric-humain': { ch: '04', sec: 'enfant-d-ulric', secOcc: 1, b0: 0, b1: 3 },
    'loup-blanc': { ch: '04', sec: 'loup-blanc', secOcc: 1, b0: 0, b1: 1 },
    babrakkos: { ch: '10', sec: 'babrakkos-liche', secOcc: 1, b0: 0, b1: 1 },
    'grain-d-achillee': { ch: '02', sec: 'grain-d-achillee-le-lutin', secOcc: 1, b0: 0, b1: 2 },
    'gnawretch-skrray': { ch: '02', sec: 'chatelain-chef-de-guerre-gnawretch-skrray', secOcc: 1, b0: 0, b1: 4 },
    'kanker-flett': { ch: '02', sec: 'archiprelat-kanker-flett', secOcc: 1, b0: 0, b1: 2 },
    'maitre-moulder-skree': { ch: '02', sec: 'maitre-moulder-skree', secOcc: 1, b0: 0, b1: 2 },
    'wolfgard-hohmann': { ch: '02', sec: 'sergent-wolfgard-hohmann', secOcc: 1, b0: 0, b1: 2 },
    'wereburga-krotpreffer': { ch: '02', sec: 'sergent-wereburga-krotpreffer', secOcc: 1, b0: 0, b1: 2 },
    'moritz-valgeir': { ch: '02', sec: 'capitaine-moritz-valgeir', secOcc: 1, b0: 0, b1: 1 },
    'stefan-hochen': { ch: '02', sec: 'stefan-hochen', secOcc: 1, b0: 0, b1: 1 },
    'marta-gerbenshreiber': { ch: '02', sec: 'marta-gerbenshreiber', secOcc: 1, b0: 0, b1: 1 },
    'wulfric-tore': { ch: '02', sec: 'wulfric-tore', secOcc: 1, b0: 0, b1: 2 },
    'waldtraud-blass': { ch: '02', sec: 'waldtraud-blass', secOcc: 1, b0: 0, b1: 2 },
    ritta: { ch: '02', sec: 'ritta', secOcc: 1, b0: 0, b1: 1 },
    'wulfrum-viert': { ch: '02', sec: 'wulfrum-viert', secOcc: 1, b0: 0, b1: 1 },
    'emmille-munzstatter': { ch: '02', sec: 'emmille-munzstatter', secOcc: 1, b0: 0, b1: 2 },
    'yanni-weber': { ch: '02', sec: 'yanni-weber', secOcc: 1, b0: 0, b1: 2 },
    johen: { ch: '02', sec: 'johen', secOcc: 1, b0: 0, b1: 2 },
    'frere-bengt': { ch: '02', sec: 'frere-bengt', secOcc: 1, b0: 0, b1: 1 },
    'grand-vizir-bhar': { ch: '02', sec: 'grand-vizir-bhar', secOcc: 1, b0: 0, b1: 2 },
    'hugo-vallonvert': { ch: '07', sec: 'magister-hugo-vallonvert', secOcc: 1, b0: 0, b1: 2 },
    'alfric-demi-nez-brisenclume': { ch: '02', sec: 'alfric-demi-nez-brisenclume', secOcc: 1, b0: 0, b1: 2 },
    'agna-lottrisdottir': { ch: '02', sec: 'agna-lottrisdottir', secOcc: 1, b0: 0, b1: 2 },
    'helmut-beckenbauer': { ch: '02', sec: 'helmut-beckenbauer', secOcc: 1, b0: 0, b1: 1 },
    'walpurga-wurklich': { ch: '02', sec: 'walpurga-wurklich', secOcc: 1, b0: 0, b1: 2 },
    'andrea-bruhn': { ch: '02', sec: 'andrea-bruhn', secOcc: 1, b0: 0, b1: 3 },
    'jacopo-schmidt': { ch: '03', sec: 'jacopo-schmidt', secOcc: 1, b0: 0, b1: 3 },
    'traudl-bauer': { ch: '03', sec: 'traudl-bauer', secOcc: 1, b0: 0, b1: 3 },
    'beate-moser': { ch: '07', sec: 'beate-moser', secOcc: 1, b0: 0, b1: 2 },
    'le-vieil-otto': { ch: '07', sec: 'le-vieil-otto', secOcc: 1, b0: 0, b1: 2 },
    brute: { ch: '08', sec: 'joueurs-de-middenball', secOcc: 1, b0: 0, b1: 0 },
    athlete: { ch: '08', sec: 'joueurs-de-middenball', secOcc: 1, b0: 0, b1: 0 },
    'gerdon-salzwed': { ch: '09', sec: 'gerdon-salzwed', secOcc: 1, b0: 0, b1: 1 },
    'hasso-schroeter': { ch: '09', sec: 'hasso-schroeter', secOcc: 1, b0: 0, b1: 2 },
    'kat-sperber': { ch: '09', sec: 'kat-sperber', secOcc: 1, b0: 0, b1: 1 },
    'theresia-kleist': { ch: '09', sec: 'theresia-kleist', secOcc: 1, b0: 0, b1: 1 },
  },
  'src/data/maladies.json': {
    'verole-cerebrale-a-taches-vertes': { ch: '05', sec: 'verole-cerebrale-a-taches-vertes', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/species.json': {
    'humains-middenheim': { ch: '09', sec: 'humains-de-middenheim', secOcc: 1, b0: 0, b1: 0 },
    'humains-middenland': { ch: '09', sec: 'humains-du-middenland', secOcc: 1, b0: 0, b1: 0 },
    'humains-nordland': { ch: '09', sec: 'humains-du-nordland', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/spells.json': {
    'infecte-benediction': { ch: '02', sec: 'infecte-benediction', secOcc: 1, b0: 4, b1: 4 },
  },
  'src/data/symptoms.json': {
    'rage-meurtriere': { ch: '05', sec: 'rage-meurtriere', secOcc: 1, b0: 0, b1: 1 },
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
