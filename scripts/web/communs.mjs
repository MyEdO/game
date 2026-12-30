// Range une fois, sous `communs/`, ce que les pages d'un site (`construire-le-site.mjs`) portent chacune à côté d'elles : les compléments
// de leur donnée, les polices du kit, les textures et les modèles 3D. Une page seule garde les siens et s'ouvre sans le site.
// MyEdO/game#8044
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, sep } from 'node:path';

const COMMUNS = 'communs';
/** Les dossiers d'une page qui vont aux communs. */
const DOSSIERS = ['complements', 'polices', 'textures', 'modeles'];
/** Ce qu'une page y choisit pour elle : les seuls modèles de ses villes. */
const PROPRE = join('modeles', 'listage.json');

const fichiersDe = (dossier) => readdirSync(dossier, { recursive: true, withFileTypes: true }).filter((f) => f.isFile()).map((f) => join(f.parentPath, f.name));

/** Range les communs des pages du dossier `site`, chaque document portant un `index.html`. */
export function rangerLesCommuns(site) {
  const pages = fichiersDe(site).filter((f) => f.endsWith(`${sep}index.html`)).map(dirname);
  for (const page of pages) {
    const vers = `${relative(page, join(site, COMMUNS)).split(sep).join('/')}/`;
    for (const dossier of DOSSIERS) {
      if (!existsSync(join(page, dossier))) continue;
      for (const fichier of fichiersDe(join(page, dossier))) {
        const nom = relative(page, fichier), range = join(site, COMMUNS, nom);
        if (nom === PROPRE) continue;
        if (!existsSync(range)) {
          mkdirSync(dirname(range), { recursive: true });
          renameSync(fichier, range);
        } else if (readFileSync(range).equals(readFileSync(fichier))) rmSync(fichier);
        else throw new Error(`Deux pages portent sous ${nom} des contenus différents : ${relative(site, page)} et une page d'avant elle.`);
      }
    }
    for (const nom of readdirSync(page)) {
      const fichier = join(page, nom);
      if (!/\.(?:js|css)$/.test(nom)) continue;
      const texte = readFileSync(fichier, 'utf8'), range = texte.replace(/(["'`(])((?:complements|polices)\/)/g, `$1${vers}$2`);
      if (range !== texte) writeFileSync(fichier, range);
    }
    const document = join(page, 'index.html'), html = readFileSync(document, 'utf8');
    writeFileSync(document, html.replace('<meta charset="utf-8">', `$&<meta name="communs" content="${vers}">`));
  }
}

/** Ce que pèse (octets) chaque dossier de tête du `site`, le plus lourd d'abord. */
export function peserLeSite(site) {
  const poids = new Map();
  for (const f of fichiersDe(site)) {
    const [tete, ...reste] = relative(site, f).split(sep), dossier = reste.length ? tete : '.';
    poids.set(dossier, (poids.get(dossier) ?? 0) + statSync(f).size);
  }
  return [...poids].sort(([, a], [, b]) => b - a);
}
