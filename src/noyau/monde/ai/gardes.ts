/** Ce qui décide avant toute balance : fuite, repli, prise, recherche d'un adversaire. */
import { entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { Combatant } from '../../../engine/types';
import { bouclierDuBinome } from '../../combat/surnombre';
import { maxBy } from '../../../engine/pick';
import { canTakeAction, conditionGating } from '../../../engine/porteeDUnTest';
import { isActionLocked } from '../../../engine/conditions';
import { pionsQuiBlessent, raisonVerrouEtat } from '../../../engine/poseDesEtats';
import { isTerritorial } from '../../../engine/traits/dispatch';
import { areGrappling, membreDeLaPrise, voieDEmpoignade } from '../../../engine/grapple';
import type { Tour, Marche, Moyens } from './etapes';
import {
  capacitesSurSoi,
  approcheVers,
  forced,
  frappableAuContact,
  meleeLibreContre,
  gesteVersLaPorte,
  pasVers,
  planProactiveSpend,
  valeurSurSoi,
  imposer,
  fleeMove,
  engage,
} from './lecture';
import type { Approche, DecisionDeLIA, EnemyAction } from './contrat';
import { argmax } from './candidats';
import { catalogueDu } from '../../../engine/catalogueDu';

// === GARDES : ce qui décide avant tout scoring.

export const sansPersonneAAttaquer = (ia: Tour): boolean => ia.adversaires.length === 0 && ia.structuresDeMelee.length === 0;
/** La capacité sur soi qui sert un acteur sans personne à attaquer. EW 16 l.17-31 ; EW 19 l.13 */
export const capaciteAFaireServir = (ia: Tour) => (sansPersonneAAttaquer(ia) ? maxBy(capacitesSurSoi(ia, null), ({ valeur }) => valeur)?.item : undefined);
/** A-t-il un moyen d'agir ? Un sort (offensif OU soutien) compte comme une capacité d'action → un lanceur de pur soutien DOIT
 *  pouvoir agir. Servir une pièce de siège adjacente (`servablePostes`) compte AUSSI (un servant désarmé prend sa pièce),
 *  comme un geste offert (`gestesOfferts`) ou une attaque immédiate. */
export const aUnMoyenDAgir = ({ spells, enemy, input }: Tour): boolean => spells.length > 0 || enemy.weapons.length > 0
  || !!input.servablePostes?.length || !!input.gestesOfferts?.length || !!input.attaquesDeZone?.length;
/** Le plus proche de `cibles` par la distance à fermer ; sans route vers aucun, rien à approcher. */
const lePlusProche = (ia: Marche, cibles: readonly Combatant[], parLesPortes?: true) => {
  let closest: { c: Combatant; approche: Approche; reste: number } | null = null;
  for (const c of cibles) {
    const approche = c.pos ? approcheVers(ia, c) : null;
    const reste = approche?.vers(ia.hereKey);
    if (approche && approche.parLesPortes === parLesPortes && reste !== undefined && (!closest || reste < closest.reste)) closest = { c, approche, reste };
  }
  return closest;
};
/** ANTI-IMMOBILISME (combat ENGAGÉ, fidélité LDB 13 l.114) : si la perception ne montre AUCUNE cible
 *  (lumière/Ligne de Vue) mais que des adversaires EXISTENT, l'ennemi avance d'un cran vers le plus
 *  proche NON perçu — il ne tire/lance PAS dessus (pas de vue), il se RAPPROCHE seulement (mouvement
 *  seul), au lieu de passer son tour planté. Au contact, il le frappe à l'aveugle (LDB 14 l.79 ; CRB 024 l.31).
 *  EXCEPTION (AA 78 l.5) : une pièce de siège peut n'avoir QUE la STRUCTURE en vue (défenseurs cachés
 *  derrière le parapet) — elle a alors un vrai coup jouable (brécher la porte, ou recharger pour la brécher),
 *  on ne la fait pas errer.
 *  Celui qui prie pèse sa prière contre le reste (`proposerSaPriere`).
 *  Un assaillant sans route vers aucun adversaire marche sur la structure la plus proche qu'il abîme en mêlée. */
export function chercherUnAdversaire(ia: Moyens): DecisionDeLIA | null {
  if (ia.heroes.length > 0 || ia.input.prieresTenues?.length || ia.shootableStructures.length > 0
    || ia.attaquesDeStructure.some(({ attaque, poussee }) => attaque || poussee)) return null;
  if (ia.tenirLeBut !== null) return forced(ia, ia.auBut);
  const marche = argmax(ia.versLeBut);
  if (marche) return forced(ia, marche.action);
  const auContact = !ia.priereImposee && !ia.input.sansAction && ia.adversaires.find((h) => h.pos && frappableAuContact(ia, h) && meleeLibreContre(ia, h));
  if (auContact) return forced(ia, { kind: 'melee', targetId: auContact.id });
  const closest = lePlusProche(ia, ia.adversaires)
    ?? lePlusProche(ia, ia.attaquesDeStructure.flatMap(({ cible, approche }) => (approche ? [cible] : [])))
    ?? lePlusProche(ia, ia.adversaires, true);
  if (!closest) {
    const servie = capaciteAFaireServir(ia);
    return servie ? { ...forced(ia, servie.action), utilite: ia.Weff.damageDealt * servie.valeur } : forced(ia, { kind: 'fin' });
  }
  const porte = closest.approche.parLesPortes && gesteVersLaPorte(ia, closest.approche, closest.c);
  if (porte) return forced(ia, porte);
  // Un tireur sans vue quitte sa case même sans en trouver une plus proche : la vue s'ouvre ailleurs.
  const seuil = ia.isShooterOrCaster ? Infinity : closest.reste;
  const meilleur = pasVers(ia, closest.c, closest.approche).reduce<{ action: EnemyAction; reste: number } | null>((m, p) => (p.reste < (m?.reste ?? seuil) ? p : m), null);
  return forced(ia, meilleur?.action ?? gesteHorsDeVue(ia, closest.c) ?? { kind: 'fin' });
}
/** Le geste à son gré (`gestesOfferts`) qui sert le mieux l'acteur que personne ne voit, face à `adverse`, le plus proche ; aucun ne valant, `undefined`. CRB 027 l.31 */
const gesteHorsDeVue = (ia: Tour, adverse: Combatant): EnemyAction | undefined => maxBy((ia.input.gestesOfferts ?? []).flatMap(({ gesteId, geste: { flow }, genre, cibleId }) => {
  const valeur = cibleId === undefined ? valeurSurSoi(ia, flow, adverse, genre) : 0;
  return valeur > 0 ? [{ action: { kind: 'gesteOffert' as const, gesteId }, valeur }] : [];
}), ({ valeur }) => valeur)?.item.action;
/** Verrouillage d'Action data-driven (`restrictsAction`, ex. Brisé LDB 16 l.52) : Mouvement + Action doivent
 *  servir à fuir/se cacher, Engagé compris (son geste passe alors par le Désengagement, LDB 15 l.43-61). AVANT de
 *  fuir, l'IA tente de se RESSAISIR par la Détermination. */
export function fuiteImposee(ia: Moyens): DecisionDeLIA | null {
  const verrouille = isActionLocked(ia.enemy, ia.cat);
  if (!verrouille && !ia.input.doitFuir) return null;
  const spend = planProactiveSpend(ia);
  return spend ? forced(ia, spend) : imposer(ia, verrouille ? 'fuite' : 'montureEmportee', fleeMove(ia, true));
}
/** Le repli d'un blessé libre de tout engagement : le Bestial sous la moitié de ses Blessures (LDB 85 l.59), sauf Territorial,
 *  puis celui de la doctrine (`retreatBelow`, latitude de moteur, aucune règle ne la porte), qu'un Bestial et le bouclier d'un
 *  binôme (ZI 44 l.53) n'ont pas. L'État qu'une Action retire passe avant la fuite. LDB 16 l.66, l.84 */
export function repliDuBlesse(ia: Moyens): DecisionDeLIA | null {
  const { enemy, cat } = ia;
  if (ia.frenzied || engage(ia)) return null;
  const seuil = !ia.bestial ? ia.retreatBelow : isTerritorial(enemy, cat) ? undefined : 1 / 2;
  if (seuil == null || enemy.wounds.current >= enemy.wounds.max * seuil) return null;
  const aRetirer = !ia.input.sansAction && enemy.conditions.some((e) => entreeDe('etats', e.id, cat)?.recover && pionsQuiBlessent(enemy, e.id, cat) > 0 && !raisonVerrouEtat(e, enemy, cat));
  if (aRetirer || (!ia.bestial && bouclierDuBinome(ia.input.scene, [enemy, ...ia.squad], enemy, cat))) return null;
  return imposer(ia, 'fuite', fleeMove(ia));
}
/** Empoigné, son Action est le Test opposé de Force, ou « Briser » s'il veut sa distance (tireur, lanceur) tant que son
 *  Action n'est pas dépensée (`sansAction` d'un porteur en état d'agir) ; une prise que tient l'un de ses Tentacules se
 *  résout par sa gratuite (`aiCreatureFreeAttacks`) et lui laisse son Action. La mêlée interdite ferme le Test
 *  (`refusDuPrixDeLEmpoignade`). LDB 14 l.159 ; LDB 85 l.405 */
export function resoudreLaPrise(ia: Moyens): DecisionDeLIA | null {
  const { input, enemy, cat } = ia;
  const foe = ia.heroes.find((h) => areGrappling(enemy, h) && membreDeLaPrise(enemy, h) !== 'tentacules');
  if (!foe) return null;
  const resolution: 'briser' | 'test' = voieDEmpoignade(enemy, foe, !!input.sansAction && canTakeAction(enemy, cat), ia.isShooterOrCaster, catalogueDu(input)) === 'briser' ? 'briser' : 'test';
  if (resolution === 'test' && conditionGating(enemy, cat).interdit.has('melee')) return null;
  return imposer(ia, 'empoignade', { kind: 'empoignade', targetId: foe.id, resolution });
}
