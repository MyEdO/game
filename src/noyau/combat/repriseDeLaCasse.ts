/** La reprise d'une grappe de Maladresse, de casse d'arme ou de Piège-lame, le dé qu'elle attendait tombé. */
import type { Get, Set as SetFn } from '../flowTypes';
import type { CascadeStep } from '../pendings/cascade';
import type { PendingCasseDArme } from '../pendings/suiteDuCoup';
import { dataLabel } from '../../data/schemas/dataLabel';
import { entreeDeConsequencePerdue } from '../../engine/journal';
import { estJete } from '../../engine/tests';
import type { CascadeApplier } from '../cascade';
import { nePeutPasDifferer, jouerFlowEntier, MAIN_RENDUE } from '../effets/marche';
import { entreesDesFaits, porteurParId } from '../monde/combatants';
import { jouerLApresCoup } from './apresLeCoup';
import { applyOups, armeDeLaCasse, CLE_INCIDENT_EVITE, demandesDeLaCasse } from './oups';
import { applyBladeTrap } from './piege';

/**
 * APPLIER d'une étape de la grappe d'une Maladresse ou d'une CASSE D'ARME (#1508 T3b-4) : le dé est tombé (lancé ou POSÉ),
 * qu'il soit lu en SEUIL (Sauvegarde Solide) ou en TABLE (Oups !, Incidents). Le dé rejoint les dés
 * de la grappe et le point d'application est RE-JOUÉ avec eux — c'est lui qui ouvre le dé suivant s'il
 * en reste un (patron de l'applier `operationsDe`), ou qui applique enfin la Maladresse / le Piège-lame.
 */
export const appliquerLeDeDeLaCasse: CascadeApplier = (get, set, step, porteur) => {
  const casse = step.casse;
  if (!casse) return;
  const tirage = step.de?.result?.total ?? step.table?.result?.die;
  if (tirage == null) return; // aucun résultat sur l'étape : elle est ouverte, le goulot repassera
  // Porteur introuvable = conséquence PERDUE : elle se DIT (patron `sauvegarde`/`operationsDe`).
  if (!porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  if (!armeDeLaCasse(get, casse)) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  const des = new Map(casse.des);
  const [demande] = demandesDeLaCasse(get, casse);
  if (!demande) return; // la grappe a changé sous le dé : rien n'est appliqué au hasard
  des.set(demande.cle, tirage);
  if (casse.reprise.mode === 'piegeALame') {
    const defenseur = porteurParId(get(), casse.reprise.defenderId);
    if (!defenseur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    // Le seul dé du Piège-lame vient de tomber : l'application n'a plus rien à ouvrir — et si elle le
    // faisait, le fail-fast le dirait plutôt que de laisser la conséquence jouer devant un dé.
    nePeutPasDifferer(applyBladeTrap(get, set, defenseur, casse.reprise.bt, casse.reprise.net, des), 'reprise du dé de Sauvegarde Solide (Piège-lame)');
    return;
  }
  return reprendreLesOups(get, set, step, casse.reprise, des);
};

/** Rejoue la Maladresse `reprise` avec les dés `des` de sa grappe, puis, appliquée, l'après-coup du coup. LDB 14 l.21-34 */
function reprendreLesOups(get: Get, set: SetFn, step: CascadeStep, reprise: Extract<PendingCasseDArme['reprise'], { mode: 'oups' }>, des: Map<string, number>): ReturnType<CascadeApplier> {
  const c = porteurParId(get(), reprise.actorId);
  if (!c) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  const issue = applyOups(get, set, c, reprise.weapon, reprise.maladresse, des, reprise.coup);
  // Les faits se nomment avant l'après-coup : il clôt parfois la série, et son membre d'équipage avec elle.
  const applique = issue === MAIN_RENDUE ? [] : entreesDesFaits(get(), issue.faits);
  // La Maladresse appliquée, l'APRÈS-COUP du coup reprend au temps que le dé avait suspendu.
  // Rien ne suit que la conclusion du dé de casse : un après-coup qui tient la main emporte sa queue.
  if (issue !== MAIN_RENDUE && reprise.coup) jouerFlowEntier(jouerLApresCoup(get, set, reprise.coup) ? MAIN_RENDUE : undefined);
  // La reprise a journalisé ces faits à son application (`applyOups`) : `dejaDites`.
  return applique.length ? { applique, dejaDites: true } : undefined;
}

/** Le Test qui ignore un Incident de tir est jeté : la Maladresse se rejoue avec son issue. VDM 21 l.96 */
export const appliquerLIncidentEvite: CascadeApplier = (get, set, step) => {
  if (step.casse?.reprise.mode !== 'oups' || !estJete(step.result)) return;
  return reprendreLesOups(get, set, step, step.casse.reprise, new Map(step.casse.des).set(CLE_INCIDENT_EVITE, step.result.success ? 1 : 0));
};
