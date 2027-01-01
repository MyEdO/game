/** Carte des structures de la donnée (`docs/structures-donnees.md`) : les documents, leurs collections à clé, les formes
 *  que la grammaire y pose, leurs ops et leurs références, tels que le schéma de chaque document les lit.
 *  Usage : `npm run docs:structures`. */
import { execFileSync } from 'node:child_process';
import { lancerDepuisCLI } from './lib/ecriture-derives.mjs';
import { lireDocuments, RACINE_DES_DONNEES, RACINE_DES_PAQUETS } from './lib/documents-de-donnee.mjs';
import { clesJamaisPortees, formesPosees } from './lib/entrees-des-documents.mjs';
import { defsDeDocument, COMPOSITIONS, opsDuParse, registreDesSlots, slotsDuParse } from './lib/slots-registre.mjs';
import { estObjet } from '../../src/lib/objet.mjs';
import { collectionsDesDocuments } from '../../src/data/schemas/grammaire/collection-cle';
import { cheminsDesProjetsLivres } from '../guards/lib/projetsLivres.mjs';
import { paquetsDuCommun } from '../guards/lib/paquetsDuCommun.mjs';
import { parUnitesDeCode } from '../guards/lib/lister.mjs';

const code = (s: string) => `\`${s.replace(/\|/g, '\\|')}\``;
const tableau = (entetes: readonly string[], lignes: readonly (readonly (string | number)[])[]) =>
  [`| ${entetes.join(' | ')} |`, `|${entetes.map(() => '---').join('|')}|`, ...lignes.map((l) => `| ${l.join(' | ')} |`)].join('\n') + '\n\n';

/** Les occurrences de chaque ligne `cles`, triées par ces clés. */
function compter(lignes: Iterable<readonly string[]>): { cles: readonly string[]; n: number }[] {
  const comptes = new Map<string, { cles: readonly string[]; n: number }>();
  for (const cles of lignes) {
    const k = cles.join('\u0000');
    const vu = comptes.get(k);
    if (vu) vu.n += 1;
    else comptes.set(k, { cles, n: 1 });
  }
  return [...comptes].sort(([a], [b]) => parUnitesDeCode(a, b)).map(([, l]) => l);
}

function rendu() {
  const path = 'docs/structures-donnees.md';
  const racine = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
  const { docs, brutParNom } = lireDocuments(racine);
  const defs = defsDeDocument();
  const parFichier = new Map(defs.map((d) => [d.file, d]));
  const nom = (d: { chemin: string }) => code(d.chemin);

  let out = '# Structures de la donnée\n\n';
  out += '> Fichier généré par `npm run docs:structures`, jamais édité à la main.\n>\n';
  out += '> Sous quelle forme un concept est-il écrit, dans quel document, sous quel champ ? Les défauts de forme se refusent\n';
  out += '> aux gardes : `src/data/references-jugees.test.ts`, `src/data/redeclarations.test.ts`,\n';
  out += '> `scripts/guards/lib/formesDeNotion.mts`.\n>\n';
  out += `> **Périmètre mesuré / angles morts** : les documents de ${code(RACINE_DES_DONNEES)} et les paquets de ${code(RACINE_DES_PAQUETS)}, lus à leur\n`;
  out += '> def ; les livres des projets livrés ne comptent qu’aux clés que rien ne porte. Ne sont pas lus : la donnée écrite en\n';
  out += '> TypeScript, et une forme que la grammaire ne pose pas (`src/data/schemas/grammaire/concepts.ts`).\n\n';

  out += '## 1. Documents\n\n';
  for (const [id, retenus] of [[RACINE_DES_DONNEES, 'ses `*.json`'], [RACINE_DES_PAQUETS, 'ses paquets']] as const)
    out += `- ${code(id)}, ${retenus} : **${docs.filter((d) => d.racine === id).length}**.\n`;
  const sansDef = docs.filter((d) => !parFichier.has(d.nom));
  out += `- Documents qu’aucune def ne déclare : **${sansDef.length}**${sansDef.length ? ` (${sansDef.map(nom).join(' ')})` : ''}.\n\n`;
  out += tableau(['Document', 'Famille', 'Entrées', 'Clés portées (entrées)'], docs.map((d) => {
    const def = parFichier.get(d.nom);
    const brut = brutParNom.get(d.nom);
    const entrees: unknown[] = Array.isArray(brut) ? brut : def?.famille === 'record' ? Object.values((brut as { entries: object }).entries) : [brut];
    const cles = compter(entrees.flatMap((e) => (estObjet(e) ? Object.keys(e).map((k) => [k]) : [])));
    return [nom(d), def?.famille ?? '—', entrees.length, cles.map(({ cles: [k], n }) => `${code(k!)} ${n}`).join(' · ') || '—'];
  }));

  const jamais = clesJamaisPortees(defs, corpusLivre(racine, brutParNom));
  out += '### Clés déclarées que rien ne porte\n\n';
  out += `Ni une entrée, ni une variante, ni une entrée partielle embarquée, ni le livre d’un projet livré : **${jamais.reduce((n, j) => n + j.cles.length, 0)}**.\n\n`;
  out += tableau(['Document', 'Clés'], jamais.map((j) => [code(j.file), j.cles.map(code).join(' ')]));

  const collections = collectionsDesDocuments(defs, brutParNom);
  out += '## 2. Collections à clé\n\n';
  out += 'Un champ dont les éléments se désignent par une clé unique ; un espace de noms est une collection que d’autres champs désignent.\n\n';
  out += tableau(['Document', 'Collections', 'Dont espaces de noms'], compter(collections.map((c) => [c.dataset]))
    .map(({ cles: [dataset], n }) => [code(dataset!), n, collections.filter((c) => c.dataset === dataset && c.marque.espace).length]));

  const formes = compter(formesPosees(defs, brutParNom).map((f) => [f.concept, f.dataset, f.path, f.cles.join(',')]));
  out += '## 3. Formes de la grammaire\n\n';
  out += 'Un concept se reconnaît au nœud de schéma que la grammaire pose (`src/data/schemas/grammaire/concepts.ts`).\n\n';
  for (const concept of new Set(formes.map((f) => f.cles[0]!))) {
    const siennes = formes.filter((f) => f.cles[0] === concept);
    out += `### ${code(concept)} (${siennes.reduce((n, f) => n + f.n, 0)})\n\n`;
    out += tableau(['Document', 'Path', 'Clés', 'Occurrences'], siennes.map(({ cles: [, dataset, p, cles], n }) => [code(dataset!), code(p!), code(cles!), n]));
  }

  const ops = opsDuParse(brutParNom, defs);
  out += '## 4. Ops\n\n';
  out += `**${ops.length}** ops, de **${new Set(ops.map((o) => o.op.op)).size}** noms.\n\n`;
  out += tableau(['Op', 'Charge', 'Document', 'Occurrences'], compter(ops.map((o) => [String(o.op.op), Object.keys(o.op).filter((k) => k !== 'op').sort(parUnitesDeCode).join(','), o.dataset]))
    .map(({ cles: [op, charge, dataset], n }) => [code(op!), charge ? code(charge) : '—', code(dataset!), n]));

  const slots = slotsDuParse(brutParNom, defs);
  const registre = registreDesSlots(slots);
  out += '## 5. Références\n\n';
  out += `**${slots.length}** valeurs jugées contre un catalogue, sur **${registre.length}** paths. Un rang s’écrit \`[]\`, une clé de record qui porte la référence \`{}\`.\n\n`;
  out += tableau(['Document', 'Path', 'Type', 'Valeurs'], registre.map((l) => [code(l.dataset), code(l.path), code(l.type), l.valeurs]));

  return {
    out,
    path,
    staleMsg: `docs:structures — ${path} est PÉRIMÉ (diverge de la donnée ou des defs).`,
    rerunMsg: '  → relancer `npm run docs:structures` (dérivé jamais commité, #2203).',
    okMsg: `docs:structures — OK (${path} à jour, ${docs.length} documents)`,
    writeMsg: `${path} — ${docs.length} documents, ${collections.length} collections, ${formes.length} lignes de forme, ${ops.length} ops, ${slots.length} références.`,
  };
}

/** Les données où une clé déclarée peut être portée : les documents, les paquets des projets livrés et leurs livres. */
function corpusLivre(racine: string, brutParNom: ReadonlyMap<string, unknown>): [string, unknown][] {
  const paquets = lireDocuments(racine, [...paquetsDuCommun(racine), ...cheminsDesProjetsLivres(racine)]).brutParNom;
  return [...new Map([...brutParNom, ...paquets]), ...[...COMPOSITIONS.values()].flatMap(({ livre = {} }) => Object.entries(livre))];
}

/** Contrat `rendre()` de `GENERATORS` (scripts/docs/build-all.mjs) : cible → texte, sans écrire. */
export function rendre() {
  const { path, out } = rendu();
  return new Map([[path, out]]);
}

export function* produire() {
  yield rendu();
}

if (import.meta.main) await lancerDepuisCLI(import.meta, produire);
