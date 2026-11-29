// Une partie fixe pour les instantanés : graine 42, bourse de 900 CO posée sans déplacer le tirage de la partie neuve,
// bâtiments au premier palier, PX à dépenser, une séquelle ; une partie en cours, sans tutoriel.
// Usage : npx tsx projets/roguelite/recette/partie-fixe.ts > fixe.json
import * as J from '../src/jeu';
import { poserLaBourse } from '../src/jeu/bourse.testkit';
import { poserLesReglesDuRoguelite } from '../src/noyau';

/** La partie fixe des instantanés. */
function partieFixe(): J.Etat {
  const e = J.nouvellePartie(42);
  const graine = e.graine;
  poserLaBourse(e, 900);
  e.graine = graine;
  e.trophees = 5;
  for (const k of Object.keys(e.batiments) as J.IdBatiment[]) e.batiments[k] = 1;
  for (const h of e.roster) h.c.xp = 400;
  e.tutoriel = null;
  return e;
}

if (import.meta.main) {
  poserLesReglesDuRoguelite();
  process.stdout.write(JSON.stringify(partieFixe()));
}
