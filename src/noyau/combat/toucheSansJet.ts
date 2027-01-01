/** Une touche que nul jet n'a portée : un tir de batterie, un marin frappé, une zone. */

import type { Get, Set as SetFn } from '../flowTypes';
import type { DecisionDeCritique, DeviationCtx, ToucheSansJet } from '../pendings/critique';
import type { Combatant, Weapon } from '../../engine/types';
import type { EntreeDuJournal } from '../../engine/journal';
import { instantaneAvantLeCoup, reprendreLeCritiqueSuspendu, sourceDuLancer, suspendreLeCritique, pousserLeTestDAmorti } from './critique';
import { planifierLesCritiques } from './deroulementDesCritiques';
import { coupDeLaPerte } from './effetsDuCoup';
import { actorIn, inBattleId, porteurParId } from '../monde/combatants';
import { aSaLocalisation, coupDuProjectile, toucheDuMemeJet } from './lancer';
import { type AttackResult } from '../../engine/modeDeCombat';
import { blessuresApresAbsorption, causeDuCoupCritique, jugerLaLocalisation, toucheAvecPrise } from '../../engine/combat';
import { coupApplique, rateSurLocalisationAbsente, toucheNonIgnoree } from '../../engine/toucheResolue';
import type { SauvegardeSuite } from '../pendings/coup';
import { garanti } from '../../lib/garanti';
import { ouvrirLaFenetreDuDestin, pousserAbsorption, pousserSauvegarde, runHitModifiers } from './hitModifiers';
import { jouerFlowEntier } from '../effets/marche';
import { encaisserLeCoup, infligerLeCritiqueSansTouche, jouerOuConfier } from './critiquesDuCoup';
import { porteurDeCritique, relanceLaLocalisation } from '../../engine/critical';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { loseWounds } from '../../engine/conditions';
import { typesDeLArme } from '../../engine/typesDeDegats';
import { journaliser } from '../combatLog';
import { entreeDeFait } from '../../engine/faits';
import { campOf } from '../../engine/relations';
import { groupAdvantage } from '../../engine/advantagePool';
import { perdreToutLElan } from './tourPilote';
import { checkFocusInterruption } from './focalisation';
import type { PerteHorsCoup } from '../../engine/ops/contexte';
import { nomDe } from '../../engine/nom';
import { dataLabel } from '../../data/schemas/dataLabel';


/** LA TOUCHE SANS JET PROPRE ENCAISSÉE par `cible` (`ToucheSansJet`), par le pipeline du coup : les modificateurs de touche
 *  (`runHitModifiers`) quand elle a un auteur, le compte et le plan des Critiques, l'application, puis les effets de touche
 *  de l'arme (`onHit`) ; ignorée, sa seule ligne. Ré-entrante : `recu` est une donnée sérialisable, `decides` les Blessures
 *  critiques déjà tranchées, absent tant que la touche n'a pas passé les modificateurs. Seul un Personnage compte des
 *  Blessures critiques. Rend les lignes du journal, ou `null` quand une fenêtre de la cible a SUSPENDU la touche.
 *  LDB 85 l.98, l.278 ; CRB 025 l.25 ; LDB 13 l.161 ; AA 45 l.15, l.21 ; LDB 62 l.252 ; LDB 63 l.30 ; MDG 68 l.20 */
export function encaisserLaToucheSansJet(get: Get, set: SetFn, recu: ToucheSansJet, decides: readonly DecisionDeCritique[] | undefined, cible: Combatant): EntreeDuJournal[] | null {
  const cat = get().catalogue;
  const lignes: EntreeDuJournal[] = [];
  const jeteur = recu.mode === 'projectile' ? actorIn(get(), recu.touche.casterId) : undefined;
  let coup: ToucheSansJet = recu.mode === 'projectile' && jeteur ? { ...recu, touche: aSaLocalisation(recu.touche, jeteur, cible, cat) } : recu; // PDTC 78 l.222
  const echange = coup.avantLeCoup;
  if (echange !== undefined && !get().critiquesSuspendus.some((c) => c.etapeId === echange)) return lignes; // LDB 17 l.32
  const avantLeCoup = echange !== undefined ? reprendreLeCritiqueSuspendu(get, set, echange) : coupDeLaPerte(cible) ?? instantaneAvantLeCoup(cible);
  if (cible.dead) return lignes;
  const auteur = coup.attackerId !== null && coup.attackerId !== cible.id ? porteurParId(get(), coup.attackerId) : undefined; // #5347
  const touche = coup.mode === 'melee'
    ? { hit: coup.res.hit, roll: coup.res.attackerRoll, arme: coup.weapon as Weapon | undefined, libelle: coup.weapon.label }
    : { hit: !!coup.touche.mres.hit, roll: coup.touche.mres.roll ?? 0, arme: undefined, libelle: coup.touche.spell.label };
  if (!coup.critiqueSansTouche) {
    const ne = coup.mode === 'melee' ? coup.res : coup.touche.mres.issue && coupDuProjectile(coup.touche, coup.touche.mres.issue);
    const juge = ne && jugerLaLocalisation(ne, auteur ?? cible, cible, cat);
    if (juge && rateSurLocalisationAbsente(juge)) return [coupApplique(juge)]; // EERC 030 l.39
  }
  if (!touche.hit) return lignes;
  const frappeur = decides || coup.attackerId === null ? undefined : porteurParId(get(), coup.attackerId);
  if (frappeur) {
    const { spell, mres } = coup.touche ?? {};
    const deMelee = coup.mode === 'melee' ? coup : undefined;
    const laSuite = (courant: AttackResult): Extract<SauvegardeSuite, { mode: 'sansJet' }> =>
      ({ mode: 'sansJet', sansJet: coup.mode === 'melee' ? { ...coup, res: courant } : coup });
    const res: AttackResult = coup.mode === 'melee' ? { ...coup.res, frappePassive: true } : coupDuProjectile(coup.touche, garanti(coup.touche.mres.issue, cible.id, 'issue du Projectile magique'));
    const apresModifiers = runHitModifiers({
      get, set, attacker: frappeur, target: cible, weapon: touche.arme, res, differe: false,
      attaque: coup.mode === 'projectile' ? 'magique' : coup.weapon.type,
      ...(spell ? { spell } : {}),
      ouvrirSauvegarde: (seuils, courant) => { pousserSauvegarde(set, cible.id, seuils, laSuite(courant)); },
      ouvrirAbsorption: (absorption, courant) => { pousserAbsorption(set, cible.id, absorption, laSuite(courant)); },
      ouvrirLeTestDAmorti: (op, courant) => { if (deMelee) pousserLeTestDAmorti(get, set, cible, op, { mode: 'sansJet', sansJet: { ...deMelee, res: courant } }); },
      ouvrirLeDestin: (courant) => {
        ouvrirLaFenetreDuDestin(get, set, { heroId: cible.id, source: 'avantLesDegats', touche: laSuite(courant), cause: { genre: 'coup', assaillantId: frappeur.id, ...(spell && mres ? { source: sourceDuLancer(frappeur.id, spell, mres.sl) } : {}) } });
      },
    });
    if (apresModifiers.suspendu) {
      if (echange !== undefined) suspendreLeCritique(set, echange, cible.id, avantLeCoup);
      return null;
    }
    const { res: finale, consequences } = apresModifiers;
    if (!toucheNonIgnoree(finale)) return [coupApplique(finale), ...consequences];
    lignes.push(...(finale.degatsTransferes ? [coupApplique(finale)] : []), ...consequences); // LDB 43 l.107
    coup = coup.mode === 'melee' ? { ...coup, res: finale }
      : { ...coup, touche: { ...coup.touche, mres: { ...coup.touche.mres, woundsLost: finale.woundsLost, damage: finale.damage, incidents: finale.incidents, degatsTransferes: finale.degatsTransferes }, amorti: finale.amorti } };
  }
  if (coup.critiqueSansTouche) {
    jouerFlowEntier(infligerLeCritiqueSansTouche(get, set, cible, coup.critiqueSansTouche, null, lignes, auteur, avantLeCoup));
    return lignes;
  }
  let recues: number;
  if (coup.mode === 'melee' && porteurDeCritique(cible) !== 'personnage') {
    recues = blessuresApresAbsorption(coup.res.woundsLost ?? 0, coup.res);
    loseWounds(cible, recues, coup.attackerId, lignes, null, cat, undefined, coup.source, typesDeLArme(coup.weapon, cat)); // LDB 62 l.252
  } else {
    // AA 45 l.5, l.11 ; LDB 18 l.53, l.55
    const aRelocaliser = coup.mode === 'melee' && !decides?.length && coup.res.critLocation === undefined
      && relanceLaLocalisation(cible, { coupCritique: causeDuCoupCritique(coup.res), prise: toucheAvecPrise(coup.res), current: cible.wounds.current }, undefined, cat);
    const sansJet: ToucheSansJet = aRelocaliser && coup.mode === 'melee' ? { ...coup, res: { ...coup.res, critLocation: 'aTirer' as const } } : coup;
    const planifie = planifierLesCritiques(get, set, { attacker: auteur, target: cible, coup: { mode: 'sansJet', sansJet }, decides: decides ?? [] });
    if (!planifie) {
      if (lignes.length) journaliser(get, set, lignes, 'information', { actorId: coup.attackerId ?? cible.id, targetId: cible.id });
      return null;
    }
    recues = planifie.compte.compte.blessures;
    const perdues = Math.min(recues, cible.wounds.current);
    if (perdues > 0) {
      lignes.push(entreeDeFait(cible, { genre: 'blessures', cible: cible.id, camp: campOf(cible), valeur: -perdues }, coup.source));
      if (!groupAdvantage(cat)) lignes.push(...perdreToutLElan(cible, 'degats', cat).map((e) => e.entree)); // LDB 14 l.217 ; CRB 037 l.17
    }
    encaisserLeCoup({
      get, set, auteur, cible, coup: { mode: 'sansJet', sansJet }, compte: planifie.compte, plan: planifie.plan, log: lignes, roll: touche.roll, arme: touche.arme, avantLeCoup,
      ctx: { ...(coup.attackerId !== null ? { attackerId: coup.attackerId } : {}), ...(auteur ? { attackerKind: auteur.camp } : {}), weapon: touche.libelle, coup: sansJet },
    });
    if (recues > 0) checkFocusInterruption(get, set, cible); // LDB 46 l.147 ; CRB 070 l.65
  }
  // L'arme à Dégâts « Spéciaux » pose son État à 0 Blessure. ADE II 29 l.134
  if (coup.mode === 'melee' && coup.onHit && auteur && !isOutOfAction(cible, cat)) {
    const { weapon, res: { location }, onHit: { jet, issue } } = coup;
    jouerOuConfier(get, set, avantLeCoup, { genre: 'toucheSansJet', attackerId: auteur.id, targetId: cible.id, weapon, location, jet, issue, blessures: recues }, lignes);
  }
  return lignes;
}

/** Porte à `cible` la touche `perte.touche`, sans jet propre, de Blessures `perte.blessures` : une attaque, comptée comme
 *  telle, Déviation et auteur compris. Rend les Blessures perdues à cet instant : aucune quand elle est suspendue. AA 45 l.15 ;
 *  LDB 13 l.161 ; LDB 63 l.30 */
export function porterUneTouche(
  get: Get, set: SetFn, cible: Combatant, { blessures, lieu, auteur, source }: PerteHorsCoup, { arme, degats, jet, onHit, dejaJugee }: NonNullable<PerteHorsCoup['touche']>, log: EntreeDuJournal[],
): number {
  const avant = cible.wounds.current;
  const frappeur = auteur === null ? undefined : porteurParId(get(), auteur);
  const res: AttackResult = {
    hit: true, attackerRoll: jet.roll, netSL: 0, critical: false, location: lieu, damage: degats, woundsLost: blessures,
    ...(jet.defautsIgnores ? { defautsIgnores: jet.defautsIgnores } : {}), ...(jet.tirDeFace ? { tirDeFace: true as const } : {}),
    ...(dejaJugee ? { sauvegarde: { sauve: false }, destin: { nie: false } } : {}),
    ...(blessures > 0 ? {} : { sansPrise: 'sans-degats' as const }), advantageTo: null, defenderDefeated: false,
    issue: { genre: 'touche', attaquant: frappeur ? nomDe(frappeur) : dataLabel(arme.label), cible: nomDe(cible), forme: cible.bodyShape, mitigation: { pa: 'touches', be: 'deduit' } },
  };
  const coup: ToucheSansJet = {
    mode: 'melee', weapon: arme, res, attackerId: auteur, targetId: cible.id,
    ...(source ? { source } : {}), ...(onHit ? { onHit: { jet, ...onHit } } : {}),
  };
  log.push(...(encaisserLaToucheSansJet(get, set, coup, undefined, cible) ?? []));
  return Math.max(0, avant - cible.wounds.current);
}

/** Le coup du contexte `ctx`, porté sur le navire, frappe `marin`, exposé : rend les lignes du journal, aucune quand une
 *  fenêtre de Blessure critique du marin le suspend. MDG 68 l.20 */
export function frapperLeMarin(get: Get, set: SetFn, ctx: DeviationCtx, marin: Combatant): EntreeDuJournal[] {
  const coup = garanti(ctx.coup, marin.id, "coup qui porte le Critique d'Équipage");
  const attaquant = garanti(inBattleId(get().battle, ctx.attackerId), ctx.attackerId, "auteur du coup qui porte le Critique d'Équipage");
  return encaisserLaToucheSansJet(get, set, toucheDuMemeJet(get(), coup, attaquant, marin), undefined, marin) ?? [];
}
