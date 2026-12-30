/**
 * IA d'ennemi — couche de DÉCISION pure et testable.
 *
 * `chooseEnemyAction` ne mute rien et ne tire aucun dé : elle choisit l'action
 * d'un ennemi à partir de l'état tactique (positions, Blessures, armes, sorts).
 * La RÉSOLUTION (jets, dégâts, animations, timers) reste dans le store.
 *
 * Aucune règle inventée : le déplacement réutilise le BFS de `path.ts`, l'ESPÉRANCE de dégâts
 * (`expectedDamage`) réutilise les fonctions du moteur (`attackModifiers`/`combineMods`/`woundsFromHit`/
 * `missileDamage`), le positionnement réutilise la géométrie (`isFlankOrRear`/`lineOfSightCover`). Les
 * HEURISTIQUES de CHOIX (menace, positionnement) ne sont pas des règles canon (latitude permise), mais
 * chaque chiffre dérive d'une fonction du moteur — pas de constante magique « pifométrique » — et toute
 * action jouée passe par la résolution RAW (LoS LDB 13 l.114, bandes de portée appliquées au jet).
 *
 * Lot 3 — l'IA vise par MENACE (`targetThreat`, plus le « PV le plus bas »), achève proprement
 * (`killSecure`), ne s'acharne pas (`overkillPenalty`), valorise les États infligés (`MESURE_DES_OPS`,
 * data-driven), couvre les paquets en ZdE et se POSITIONNE (flanc/dos, couvert, portée préférée —
 * `positionValue`).
 *
 * Lot 4 — CONTEXTE D'ESCOUADE (`squad` en entrée, OPTIONNEL : absent → comportement Lot 3 inchangé) :
 * FEU CONCENTRÉ via le Surnombre (LDB 14 l.108),
 * ÉVITEMENT du DANGER (`dangerAt` : danger-map des héros, l'ennemi fuit les cases exposées) et COHÉSION
 * légère (ne pas s'isoler de l'escouade). Aucun nouveau MODIFICATEUR de combat n'est inventé.
 */
import { surFichesFigees } from '../../engine/fichesFigees';
import { gestesDesEffets } from '../../engine/gesteOffert';
import { canTakeAction } from '../../engine/porteeDUnTest';
import { effectiveMovement } from '../../engine/encumbrance';
import { hasAutoClimb } from '../../engine/traits/dispatch';
import { isFrenzied } from '../../engine/psychology';
import type { EnemyTurnInput, EnemyAction, DecisionDeLIA } from './ai/contrat';
import { cleCase, combattantsDeLaDecision, permisSousPriereImposee, coqueQuiSePerd } from './ai/frappe';
import type { Choix } from './ai/etapes';
import { malDuTrajet, zonesEnVue } from './ai/perils';
import type { Pt } from './path';
import { type Candidate, argmax, SANS_L_ACTION, tracerLeClassement, DU_MOUVEMENT } from './ai/candidats';
import { threatOf, noter, forced, imposer } from './ai/lecture';
import { situationDe, arsenalDe, moyensDe, choixDe } from './ai/montee';
import {
  sansPersonneAAttaquer,
  capaciteAFaireServir,
  aUnMoyenDAgir,
  chercherUnAdversaire,
  fuiteImposee,
  repliDuBlesse,
  resoudreLaPrise,
} from './ai/gardes';
import {
  proposerSesCapacites,
  proposerLesGestesOfferts,
  proposerLesAttaquesDeZone,
  proposerSaPriere,
  proposerLesSorts,
  proposerLaRecharge,
  proposerLesTirs,
  proposerLaMelee,
  proposerLesAssauts,
  proposerLesDeuxArmes,
  proposerLaReposition,
  proposerLesPostes,
  proposerLeBut,
} from './ai/propositions';
import { restrict } from './ai/valeurs';

/** Choisit l'action d'un ennemi pour son tour. Pure et déterministe. */
export const chooseEnemyAction = (input: EnemyTurnInput): EnemyAction => decisionNotee(input).action;
/** La décision d'un ennemi pour son tour (`DecisionDeLIA`). Pure et déterministe. */
export const decisionNotee = (input: EnemyTurnInput): DecisionDeLIA =>
  surFichesFigees([input.enemy, ...combattantsDeLaDecision(input)], () => decider(input));
/** Ce que coûtent à l'acteur d'`input` les zones en vue s'il suit `chemin`, sa case d'abord. */
export function malDuChemin(input: EnemyTurnInput, chemin: readonly Pt[]): number {
  if (!input.zones?.length) return 0;
  const ia = situationDe(input), { traversee, round } = malDuTrajet(ia, zonesEnVue(ia), chemin, chemin[chemin.length - 1]);
  return traversee + round;
}
/** Compte à chaque candidat sur les siens (`appui`) la menace de la cible de la meilleure attaque de `permis`. */
function compterLesAppuis(ia: Choix, permis: readonly Candidate[]): void {
  const visee = argmax(permis.filter((c) => !c.appui && ia.adversaires.some((h) => h.id === c.targetId)))?.targetId;
  const attaque = ia.adversaires.find((h) => h.id === visee);
  if (attaque) ia.menaceEnJeu = ia.Weff.threat * threatOf(ia, attaque);
  for (const c of ia.candidates) c.utility += (c.appui ?? 0) * ia.menaceEnJeu;
}
/** Retire à chaque candidat ce que lui coûtent les zones de son chemin et de la case où il finit (`malVers`). */
function compterLesPerils(ia: Choix): void {
  if (!ia.input.zones?.length || ia.frenzied) return;
  const cout = (k: string): number => { const { traversee, round } = ia.malVers(k); return traversee + round; };
  for (const c of ia.candidates) c.utility -= ia.Weff.damageDealt * cout(c.action.kind === 'deplacement' ? cleCase(c.action.to) : ia.hereKey);
}
/** Le meilleur candidat que les refus du tour laissent jouable (utilité pondérée + départage déterministe) ; faute d'aucun,
 *  l'effet qu'il porte, sinon la défensive. */
function choisir(ia: Choix): DecisionDeLIA {
  const { input, enemy, frenzied, priereImposee } = ia;
  const jouables = ia.candidates.filter((c) => !((c.kind === 'melee' || c.kind === 'tir') && input.attaqueRetenue?.(c.targetId))
    && !input.cibleInterdite?.(c.targetId)
    && (!input.sansAction || SANS_L_ACTION.has(c.kind)) && (!input.incantationSeule || c.kind === 'incantation' || c.kind === 'incantationDeZone'));
  const permis = priereImposee ? jouables.filter((c) => permisSousPriereImposee(c.action, ia.spells, hasAutoClimb(enemy.traits, input.catalogue))) : jouables;
  compterLesAppuis(ia, permis);
  compterLesPerils(ia);
  tracerLeClassement(ia.candidates);
  const meilleur = argmax(permis);
  // Un geste offert gratuit, ou d'un Mouvement que l'action retenue ne prend pas, ne remplace rien : il se joue avant elle.
  const enPlus = argmax(permis.filter(({ action }) => {
    if (action.kind !== 'gesteOffert') return false;
    const cout = gestesDesEffets(enemy).find((g) => g.id === action.gesteId)?.effet.gesteOffert.cout;
    return cout === 'gratuit' || (cout === 'mouvement' && !!meilleur && !DU_MOUVEMENT.has(meilleur.kind));
  }));
  const chosen = enPlus ?? meilleur;
  if (chosen) return { ...noter(ia, chosen.action, chosen.utility), ...(frenzied ? { imposee: isFrenzied(enemy) ? 'frenesie' : 'cibleImposee' } : {}) };
  const repli: EnemyAction | undefined = priereImposee || input.sansAction ? undefined : ia.fauteDeMieux ?? (input.defensiveOuverte && !frenzied ? { kind: 'defensive' } : undefined);
  return noter(ia, repli ?? { kind: 'fin' }, 0);
}
/** Les gardes RAW et de psychologie, puis le moteur Utility : des candidats par cible et par case, scorés à l'échelle des
 *  Blessures (`Weff`, choisis par la doctrine, qui ne touche aucune garde), et leur argmax. */
function decider(input: EnemyTurnInput): DecisionDeLIA {
  const situation = situationDe(input);
  const { enemy, cat, combattants } = situation;
  if (sansPersonneAAttaquer(situation) && !capaciteAFaireServir(situation)) return forced(situation, { kind: 'fin' });
  if (!canTakeAction(enemy, cat) && effectiveMovement(enemy, cat) === 0) return forced(situation, { kind: 'fin' }); // LDB 16 l.135
  const arsenal = arsenalDe(situation);
  if (!isFrenzied(enemy) && !arsenal.priereImposee && canTakeAction(enemy, cat) && coqueQuiSePerd([...combattants], enemy, cat)) return imposer(arsenal, 'incendie', { kind: 'eteindreLaCoque' });
  if (!aUnMoyenDAgir(arsenal)) return forced(arsenal, { kind: 'fin' });
  const moyens = moyensDe(arsenal);
  const forcee = chercherUnAdversaire(moyens) ?? fuiteImposee(moyens) ?? repliDuBlesse(moyens) ?? resoudreLaPrise(moyens);
  if (forcee) return forcee;

  const ia = choixDe(moyens);
  proposerSesCapacites(ia);
  proposerLesGestesOfferts(ia);
  proposerLesAttaquesDeZone(ia);
  proposerSaPriere(ia);
  proposerLesSorts(ia);
  proposerLaRecharge(ia);
  if (ia.canShoot) proposerLesTirs(ia, restrict(ia, ia.fpick ? [ia.fpick].filter((h) => ia.shootPool.includes(h)) : ia.shootPool));
  proposerLaMelee(ia);
  if (ia.tirPossible) proposerLesTirs(ia, ia.shootableStructures);
  proposerLesAssauts(ia);
  proposerLesDeuxArmes(ia);
  proposerLaReposition(ia);
  proposerLesPostes(ia);
  proposerLeBut(ia);
  return choisir(ia);
}
