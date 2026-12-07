// Partie fixe de la recette, produite par la même SaveGame que l'hôte.
import { membresDeLaCompagnieDuGroupe } from '../../../src/noyau';
import * as J from '../src/jeu';
import { poserLaBourse } from '../src/jeu/bourse.testkit';
import { poserLeNiveau } from '../src/jeu/hameau.testkit';
import { auComptoir } from '../src/jeu/outils';
import { opsSurUnMembre, sauvegarderLaPartieDuRoguelite, TROPHEE } from '../src/noyau';
import { CLE_DE_LA_SAUVEGARDE } from '../src/sauvegarde';

function partieFixe() {
  const e = J.nouvellePartie(42);
  try {
    poserLaBourse(e, 900);
    auComptoir(e, opsSurUnMembre(e.roster[0].c.id, [{ op: 'giveTrapping', objet: { id: TROPHEE }, count: 5 }]));
    for (const { id } of J.ETABLISSEMENTS) poserLeNiveau(e, id, 1);
    auComptoir(e, J.flowDuSolde(J.ETABLISSEMENTS.flatMap(({ id }) => J.etapesQueSoldeLePalier(e, id, 1))));
    J.passerLeTutoriel(e);
    const save = sauvegarderLaPartieDuRoguelite(e.session, '2026-11-30T00:00:00.000Z');
    for (const h of membresDeLaCompagnieDuGroupe(save.data)) h.xp = 400;
    return { cle: CLE_DE_LA_SAUVEGARDE, save };
  } finally { e.session.partie.fermer(); }
}

if (import.meta.main) process.stdout.write(JSON.stringify(partieFixe()));
