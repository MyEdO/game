/** Le temps d'un départ de Malepierre et l'empreinte de sa partie, graine par graine (`GRAINES`, 4 par défaut) : accéléré sans rien
 *  changer, le départ garde son empreinte. MyEdO/game#7875 */
import { createHash } from 'node:crypto';
import type { Bande } from '../../projets/malepierre/livre';
import { partie } from '../../projets/malepierre/partie';

const BANDES: readonly Bande[] = ['bande-de-mordheim', 'clan-eshin'];
for (let graine = 1; graine <= Number(process.env.GRAINES ?? 4); graine++) {
  const debut = performance.now();
  const o = partie.ouvrir(graine, { humaines: [BANDES[graine % BANDES.length]] });
  partie.jouerLOuverture(o);
  const ms = Math.round(performance.now() - debut);
  const texte = JSON.stringify(partie.sauver(o, '2026-01-01T00:00:00.000Z').data);
  console.log(`graine ${graine} : ${ms} ms, ${createHash('sha256').update(texte).digest('hex').slice(0, 12)}`);
  o.partie.fermer();
}
