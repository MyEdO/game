/** LA BATAILLE de deux bandes (MyEdO/game#5203), jouée par le combat commun (`jouerLeCombat`, `src/hote/combat.ts`), et
 *  ses PX (MyEdO/game#5204). */
import { jouerLeCombat, type IssueDuCombat } from '../../src/hote/combat';
import type { PartieAuGroupe } from '../../src/hote/partie';
import type { EcouteDeLaRencontre } from '../../src/hote/rencontre';
import { flowFromEffects, placeDuHeros, type AdversaireDuCombat, type FlowDeScene, type ResultatDeLAppel } from '../../src/noyau';
import { t } from '../../src/i18n';
import { RENCONTRE_DE_LA_BATAILLE, ruines } from './ruines';

/** L'objectif principal, au groupe, à la victoire ; valeur de MyEdO/game#5201 § 7. CRB 076 l.137 */
const PX_DE_LA_VICTOIRE: FlowDeScene = flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: { bareme: 'objectifPrincipal', valeur: 50 } }] }]);

/** Le solde de la bataille au groupe : la survie, puis l'antagoniste vaincu si le groupe a mis `chef` hors de combat ;
 *  valeurs de MyEdO/game#5201 § 7. CRB 076 l.129, l.132 */
const pxDuSolde = (chef: string): FlowDeScene => flowFromEffects([{ type: 'ops', on: 'groupe', ops: [
  { op: 'px', amount: { bareme: 'survie' } },
  { op: 'px', amount: { times: { of: { bareme: 'antagoniste', valeur: 15 }, factor: { misHorsDeCombat: true, victime: chef } } } },
] }]);

/** Le chef de la bande `adversaire` : son premier membre sans patron (`placeDuHeros`). */
function chefDe(o: PartieAuGroupe, adversaire: AdversaireDuCombat): string {
  const etat = o.partie.etat();
  return adversaire.membres.find((id) => placeDuHeros(etat, id)?.heros.patron === undefined)!;
}

/** L'issue de la bataille et `chefAdverse`, le chef de la bande adverse tel qu'il était à l'entrée. */
export type IssueDeLaBataille = IssueDuCombat & { chefAdverse: string };

/** Le groupe de `o` entre dans les ruines et y affronte la bande `adversaire` jusqu'à l'issue, `ecoute` répondant aux
 *  choix et recevant les reprises de l'horloge (`jouerLeCombat`) ; la victoire rapporte l'objectif principal. */
export function livrerBataille(o: PartieAuGroupe, adversaire: AdversaireDuCombat, ecoute?: Omit<EcouteDeLaRencontre, 'ecouter'>): IssueDeLaBataille {
  const chefAdverse = chefDe(o, adversaire);
  const entree = o.partie.entrer({ scene: ruines(), combat: { rencontre: RENCONTRE_DE_LA_BATAILLE, camps: { adverses: [adversaire] }, onVictory: PX_DE_LA_VICTOIRE } });
  return { ...jouerLeCombat(o, [entree], ecoute), chefAdverse };
}

/** Solde la bataille livrée contre la bande de `chefAdverse`, victoire comme défaite (`pxDuSolde`), aux membres vivants
 *  du groupe. */
export const solderLaBataille = (o: PartieAuGroupe, chefAdverse: string): ResultatDeLAppel =>
  o.partie.jouerLeFlowDeScene({ flow: pxDuSolde(chefAdverse), label: t('malepierre.solde') });
