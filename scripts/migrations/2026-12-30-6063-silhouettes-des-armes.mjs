#!/usr/bin/env node
/**
 * MIGRATION (#6063) — `apparences.json` : la famille de dessin de chaque arme et de chaque bouclier (`silhouette`) ;
 * `garde-robe.json` : où se dessine l'arme rangée à chaque emplacement (`armeRangee`).
 *
 * ENTRÉES : les valeurs que dessinait le pion, à l'identique.
 * REJOUABLE : une entrée qui porte déjà son champ reste telle. FAIL-FAST : une entrée absente arrête tout, avant écriture.
 *
 *   node scripts/migrations/2026-12-30-6063-silhouettes-des-armes.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { serializeDataset } from '../../src/data/schemas/serialize.ts';

const chemin = (fichier) => new URL(`../../src/data/${fichier}`, import.meta.url);
const SILHOUETTES = {
  epee: ['epee', 'rapiere', 'fleuret', 'epee_cour', 'sabre', 'cimeterre', 'lame_bois_cerf'],
  dague: ['dague', 'couteau', 'main_gauche', 'dague_ballock', 'brise_epee', 'couteau_lancer', 'dague_funeste', 'surin_aigle', 'flechette'],
  'grande-epee': ['epee_batarde', 'zweihander', 'zweihander_flamberge'],
  hache: ['hache', 'hache_lancer', 'grande_hache', 'hache_armes'],
  marteau: ['marteau_guerre', 'bec_de_corbin'],
  pioche: ['pioche_2m'],
  massue: ['masse', 'massue', 'gourdin', 'improvisee', 'broyeur_os'],
  couperet: ['couperet', 'serpe', 'crochet'],
  fleau: ['fleau', 'fleau_armes', 'fleau_grain'],
  lance: ['lance', 'demi_lance', 'lance_cavalerie', 'pique', 'pique_armes', 'ahlspiess', 'javelot', 'gaffe', 'fourche', 'pelle', 'harpon', 'trident', 'boutefeu', 'ecouvillon'],
  hallebarde: ['hallebarde', 'pertuisane', 'serpe_guerre', 'hallebarde_arquebuse', 'attrape_coquin', 'faux'],
  baton: ['baton'],
  arc: ['arc', 'arc_court', 'arc_long', 'arc_elfique'],
  arbalete: ['arbalete', 'arbalete_poing', 'arbalete_lourde'],
  fronde: ['fronde', 'fustibale'],
  fouet: ['fouet'],
  griffes: ['griffe_tigre', 'gantelet_pointes'],
  bombe: ['bombe', 'bombe_incendiaire', 'fiole'],
  pistolet: ['pistolet', 'pistolet_rep', 'pistolet_griffon', 'pistolet_malepierre', 'poivriere'],
  fusil: ['arquebuse', 'arquebus_rep', 'hochland', 'arquebuse_double', 'arquebuse_meche', 'hache_arquebuse', 'haquebute', 'jezail', 'tromblon', 'tromblon_meche', 'mortier_main', 'canon_ratling'],
  rond: ['rond'],
  targe: ['targe'],
  grand: ['grand', 'pavois'],
};
const RANGEES = {
  dos: ['dos', 'charge_dos', 'bandouliere'],
  gauche: ['ceinture_g', 'cuisse_g'],
  droite: ['ceinture_d', 'ceinture_avant', 'ceinture_avant_d', 'ceinture_arriere', 'cuisse_d'],
};

/** `fichier` et ses entrées, chacune sous le `champ` que nomme `table` (valeur → ids). */
function poser(fichier, champ, table) {
  const entrees = JSON.parse(readFileSync(chemin(fichier), 'utf8'));
  const valeurs = new Map(Object.entries(table).flatMap(([valeur, ids]) => ids.map((id) => [id, valeur])));
  const absents = [...valeurs.keys()].filter((id) => !entrees.some((e) => e.id === id));
  if (absents.length) {
    console.error(`ARRÊT — aucune écriture : entrée absente de ${fichier} : ${absents.join(', ')}`);
    process.exit(1);
  }
  const aPoser = entrees.filter((e) => valeurs.has(e.id) && e[champ] === undefined);
  return { fichier, champ, combien: aPoser.length, texte: serializeDataset(entrees.map((e) => (aPoser.includes(e) ? { ...e, [champ]: valeurs.get(e.id) } : e))) };
}

const poses = [poser('apparences.json', 'silhouette', SILHOUETTES), poser('garde-robe.json', 'armeRangee', RANGEES)];
for (const { fichier, champ, combien, texte } of poses) {
  if (combien) writeFileSync(chemin(fichier), texte);
  console.log(`${fichier} : ${combien} entrée(s) sous \`${champ}\`.`);
}
