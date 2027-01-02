// LE RENOMMAGE DE CLÉS D'UNE MIGRATION (#1463) : les clés de données qu'un lot renomme, chacune par une règle, dans les
// documents que le noyau lit. Une clé que deux notions portent prend une règle par porteur, la première qui tient.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { serializeDataset } from '../../../src/data/schemas/serialize.ts';
import { estObjet } from '../../../src/lib/objet.mjs';
import { cheminsDesProjetsLivres } from '../../guards/lib/projetsLivres.mjs';

const canoniqueDeScene = (doc) => `${JSON.stringify(doc, null, 1)}\n`;

/** Les documents du renommage : les jeux de données, les villes, le paquet de test, les projets livrés et leur composition,
 *  et les textes d'ops des sorts qu'une migration passée pose. */
const documentsDe = (racine) => [
  ...readdirSync(join(racine, 'src/data')).filter((f) => f.endsWith('.json')).map((f) => `src/data/${f}`),
  ...readdirSync(join(racine, 'src/scenes/villes')).filter((f) => f.endsWith('.json')).map((f) => `src/scenes/villes/${f}`),
  'src/scenes/fixtures/paquet-de-test.json',
  'scripts/migrations/entrees/2026-12-06-5332-narratives-des-sorts.json',
  ...cheminsDesProjetsLivres(racine),
  ...new Set(cheminsDesProjetsLivres(racine).map((rel) => `${dirname(rel)}/composition.json`).filter((rel) => existsSync(join(racine, rel)))),
];

/** Les clés que `chemin` porte sont des ids de jeu de données et d'entrée, jamais des champs. */
const estUneCleDEntree = (rel, chemin) => rel.endsWith('/composition.json') && chemin[0] === 'modifications' && chemin.length <= 2;

/** `doc` où chaque clé suit la première des `regles` (`{ cle, nom, ou? }`, `ou(porteur, chemin, rel)`) qui tient, à son
 *  rang ; une règle sans `nom` garde la clé. Compte les gestes par `cle→nom` dans `compte`, et pousse à `fautes` une
 *  clé dont le porteur a déjà le nom. */
export function renommerLesCles(doc, regles, rel, compte, fautes) {
  const parCle = Map.groupBy(regles, (r) => r.cle);
  const visiter = (v, chemin) => {
    if (Array.isArray(v)) return v.map((x) => visiter(x, chemin));
    if (!estObjet(v)) return v;
    return Object.fromEntries(Object.entries(v).map(([k, x]) => {
      const nom = estUneCleDEntree(rel, chemin) ? k : parCle.get(k)?.find((r) => !r.ou || r.ou(v, chemin, rel))?.nom ?? k;
      if (nom !== k) {
        if (Object.hasOwn(v, nom)) fautes.push(`${rel} › ${chemin.join('.')} : \`${k}\` ET \`${nom}\``);
        compte[`${k}→${nom}`] = (compte[`${k}→${nom}`] ?? 0) + 1;
      }
      return [nom, visiter(x, [...chemin, k])];
    }));
  };
  return visiter(doc, []);
}

/** Joue le renommage `regles` sur les documents de `racine`, puis `ensuite(doc, rel, compte)` (une valeur qui suit sa clé).
 *  Rien ne s'écrit si une clé en double, un formatage hors de sa forme ou un compte autre que `cardinal` paraît ; rejoué sur l'état
 *  final, 0 geste. */
export function jouerLeRenommage({ racine, titre, regles, cardinal, ensuite }) {
  const compte = {};
  const fautes = [];
  const aEcrire = [];
  for (const rel of documentsDe(racine)) {
    const texte = readFileSync(join(racine, rel), 'utf8');
    const lu = JSON.parse(texte);
    const doc = renommerLesCles(lu, regles, rel, compte, fautes);
    ensuite?.(doc, rel, compte);
    const canonique = [serializeDataset, canoniqueDeScene].find((f) => f(lu) === texte);
    if (JSON.stringify(doc) === JSON.stringify(lu)) continue;
    if (!canonique) { fautes.push(`${rel} : formatage hors de sa forme`); continue; }
    aEcrire.push([join(racine, rel), canonique(doc)]);
  }
  const attendu = JSON.stringify(Object.entries(cardinal).sort());
  if (aEcrire.length && JSON.stringify(Object.entries(compte).sort()) !== attendu) fautes.push(`gestes ${JSON.stringify(compte)}, attendus ${JSON.stringify(cardinal)}`);
  if (fautes.length) {
    console.error(`ARRÊT, rien n'est écrit :\n${fautes.join('\n')}`);
    process.exit(1);
  }
  for (const [chemin, sortie] of aEcrire) writeFileSync(chemin, sortie);
  console.log(aEcrire.length ? `${titre} : ${JSON.stringify(compte)} dans ${aEcrire.length} fichier(s).` : `RIEN À FAIRE : ${titre}, déjà jouée.`);
}
