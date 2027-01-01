// GATE `comptes:plage` (#2705, #3021) : aucun changement de la plage `merge-base(origin/main, HEAD)..HEAD` ne fait
// monter le compte d'un site sous la porte, n'y fait naître un site, ni ne fait céder un plancher (`jugerLesComptes`,
// scripts/guards/lib/corpusDesComptes.mts). `--base <ref>` remplace `origin/main` ; `--base` sans ref lève. Rend 1 au refus.
// `--index` juge la porte du commit (`porte-du-commit.mjs`).
import { readFileSync } from 'node:fs';
import { INDEX, TRONC } from './lib/git/reperes.mjs';
import { depotDe } from './lib/gitPorte.mjs';
import { porteDeTousLesProjets } from './lib/porteDesProjets.mjs';
import { jugerLesComptes } from './lib/corpusDesComptes.mts';

if (import.meta.main) {
  const rang = process.argv.indexOf('--base');
  const valeur = process.argv[rang + 1];
  if (rang !== -1 && (!valeur || valeur.startsWith('--'))) throw new Error(`comptes:plage : \`--base\` attend une ref, reçu ${valeur ? `\`${valeur}\`` : 'rien'}`);
  const base = rang === -1 ? TRONC.suivi : valeur;
  const debut = Date.now();
  const { ok, texte } = await jugerLesComptes({ depot: depotDe(process.cwd(), { porte: porteDeTousLesProjets }), base,
    ...(process.argv.includes('--index') ? { tete: INDEX, message: readFileSync(0, 'utf8') } : {}) });
  const ligne = `[comptes:plage] ${texte} (${((Date.now() - debut) / 1000).toFixed(1)} s)\n`;
  if (ok) process.stdout.write(ligne);
  else {
    process.stderr.write(ligne);
    process.exitCode = 1;
  }
}
