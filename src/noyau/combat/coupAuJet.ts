/** Le coup d'une attaque pilotée, résolu à son jet final. */
import type { Get, Set } from '../flowTypes';
import { voileDuLieu } from '../meteoDuLieu';
import type { AttaqueJetee } from '../pendings/attaque';
import type { Combatant } from '../../engine/types';
import { MAIN_RENDUE, type SignalDeSuite } from '../effets/marche';
import { porteurParId } from '../monde/combatants';
import { attackWeaponOf, paireDeLaDoubleFrappe } from './arme';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { openSurfacedDefense } from './defense';
import { avecSesAcquis } from '../../engine/suspension';
import { coupDeLaGratuiteDArme, coupPrincipal, victimeDuCoup } from './resolution';
import { armeAuPalier } from '../../engine/manoeuvreDuCoup';
import { applyAttackResult, pilonner } from './toucheDuCoup';
import { mecheAllumee, optionsDeLaMeche, retardAuPlus } from './mecheDEngin';
import { pushChoice } from '../rollSeam';
import { dataLabel } from '../../data/schemas/dataLabel';
import { payerLeTirRapide } from './oups';
import { EVT, bus } from '../bus';
import { checkBattleOver } from './finDeCombat';
import { attackerFumbled } from './focalisation';
import { dualStrikeDefensePenalty } from '../../engine/combatFeatures/dispatch';
import { poserLeDelai } from '../effetsDeManoeuvre';
import { garanti } from '../../lib/garanti';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { gratuitesDArmeRestantes } from '../refusDuTour';
import { evDuGeste, journaliser } from '../combatLog';
import { nomDe } from '../../engine/nom';
import { agitEnHeros } from '../sieges';
import { prendreToutLeMouvement } from '../mount';
import { echelleDe } from '../../geometry/grid';
import type { EnchainementDuCoup, SuiteDeCoup } from '../pendings/coup';
import { autresDuTourbillon } from './critique';
import { avantageDiffere } from './advantagePool';
import { refermer } from '../stateFields';
import type { TirRetenu } from '../etatDeBataille';

/** Applique le Tir rapide jeté `tir` de `tireur` sur `cibleId` ; il se paie même quand sa cible a quitté le combat. Le tireur n'est PAS actif (`turn: -1`), le tour n'avance pas ; il
 *  épuise son tour NORMAL, l'Action (= ce tir) et le Mouvement, consommés à l'ouverture de son slot normal (loseNext*).
 *  LDB 11 l.97-103 */
export function appliquerLeTirRapide(get: Get, set: Set, tireur: Combatant, cibleId: string, { arme, res, victimeId, passe, retard }: TirRetenu): SignalDeSuite {
  payerLeTirRapide(get, set, tireur);
  const [cible, victime] = [porteurParId(get(), cibleId), porteurParId(get(), victimeId)];
  const meche = retard || mecheAllumee(tireur, arme);
  if (meche && cible && victime?.pos) pilonner(get, set, passe, tireur, cible, arme, res, victime.pos, meche);
  const signal = !meche && cible && victime ? applyAttackResult(get, set, tireur, cible, arme, res, { victime, suite: { passe, enchainement: { mode: 'aucun' } } }) : undefined;
  set({ battle: { ...get().battle! } });
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  return signal;
}

/** RÉSOUDRE LE COUP d'une attaque pilotée au jet FINAL (#5636) : interposition de la défense surfacée, Tir rapide,
 *  pilonnage ou coup normal. Suite de l'étape d'attaque (`jetDAttaque`) et de celle de la défense (`jetDeDefense`) : ce
 *  qu'elle pousse les suit immédiatement, et elle n'avance aucun curseur. `victimeId` : celui que le dé d'un tir au hasard a
 *  désigné (`victimeDuTir`). Rend `MAIN_RENDUE` quand une fenêtre ou le coup tient la main. */
export function resoudreLeCoup(get: Get, set: Set, pa: AttaqueJetee, victimeId?: string): SignalDeSuite {
  const { battle } = get();
  // Hors bataille, l'assaillant est celui de la série d'attaques subies (`porteurParId`). MDG 79 l.83-84
  const attacker = porteurParId(get(), pa.attackerId);
  const target = porteurParId(get(), pa.targetId);
  const wasChain = !!pa.cleave; // cette attaque faisait-elle partie d'un balayage en cours ?
  const restitutionDeChaine = wasChain ? get().pendingCleave?.restitution : undefined;
  // Arme RÉELLEMENT employée (arme naturelle d'une manœuvre de trait comprise) : primitive
  // PARTAGÉE avec la modale d'attaque (#1026) — deux résolutions divergentes rendraient deux
  // verdicts d'interposition opposés pour le même `pa`.
  const portee = attacker && target ? attackWeaponOf(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, battle, attacker, target, pa, get().catalogue, voileDuLieu(get(), attacker)) : undefined;
  // Défense SURFACÉE du défenseur (#989) : le jet d'attaquant est FINAL (influence jouée) — SA fenêtre de
  // défense s'interpose AVANT toute application : son étape est la suite immédiate de l'hôte, et
  // rend la main ICI avec le résultat opposé → un seul chemin d'application, l'interruption Tir
  // rapide comprise (#997). Un tir dans le tas et le pilonnage de zone n'opposent personne
  // (LDB 14 l.104 ; AA 78 l.33) : gardes portées par `surfacedDefensePending`, prédicat PARTAGÉ avec l'affichage de la
  // modale d'attaque (#1004).
  if (!attacker || !target || !portee) return undefined;
  if (openSurfacedDefense(get, set, attacker, target, portee, pa)) return MAIN_RENDUE;
  target.activeEffects = avecSesAcquis(target).activeEffects; // AA 85 l.30
  // Au jet final, défense close : la touche est à celui que le sort désigne. LDB 14 l.104, l.114 ; CRB 036 l.203
  const porte = victimeDuCoup(get, set, attacker, target, portee, pa, victimeId);
  if (!porte) return MAIN_RENDUE;
  const { victime: victim, lance } = porte;
  const weapon = armeAuPalier(portee, lance.attackerDetail?.sl ?? 0, get().catalogue); // AA 85 l.11-16
  // Le coup porté hors du geste d'attaque (`porterLeCoup`) : son prix est payé, et sa suite déclarée.
  if (pa.suite) {
    const { suite, reaction, riposte } = pa;
    return applyAttackResult(get, set, attacker, target, weapon, lance, { victime: victim, suite: { ...suite, ...(reaction ? { reaction } : {}), ...(riposte != null ? { riposte } : {}) } });
  }
  if (!battle) return undefined;
  const auPlus = pa.siege ? undefined : retardAuPlus(weapon, get().catalogue);
  if (auPlus && pa.retard === undefined) {
    pushChoice(set, (index) => ({
      id: `retardDuCoup-${attacker.id}-${index}`, kind: 'retardDuCoup', actorId: attacker.id, label: dataLabel(weapon.label),
      options: optionsDeLaMeche(0, auPlus), defaultChoice: '0', meta: { differeLaSuite: true, retardDuCoup: structuredClone({ pa, victimeId }) }, // #2097
    }));
    return MAIN_RENDUE;
  }
  if (pa.interrupt) {
    // Tir rapide (INTERRUPTION, LDB 11 l.97-103) : la fenêtre du défenseur surfacé s'est interposée plus haut (#997), on
    // arrive ici avec le résultat opposé. À plusieurs au rang, il se retient jusqu'aux jets des autres.
    const tir: TirRetenu = { arme: weapon, res: lance, victimeId: victim.id, passe: pa.passe, ...(pa.retard ? { retard: pa.retard } : {}) };
    const tirs = battle.tirsRapides ?? [];
    const seul = tirs.filter((t) => t.auRang).length < 2;
    set({ battle: { ...get().battle!, tirsRapides: tirs.flatMap((t) => (t.id !== attacker.id ? [t] : seul ? [] : [{ ...t, tir }])) } });
    return seul ? appliquerLeTirRapide(get, set, attacker, target.id, tir) : undefined;
  }
  const meche = pa.retard || mecheAllumee(attacker, weapon); // AA 64 l.13-15 ; LRCC 21 l.121
  const centre = pa.siege ? pa.center : meche ? victim.pos : undefined;
  if (centre) {
    pilonner(get, set, pa.passe, attacker, target, weapon, lance, centre, meche);
    return undefined;
  }
  const prevActed = battle.acted; // restitution d'une gratuite (LDB 85 l.43)
  const isDualMain = !!pa.dualMode && !pa.dualSecond; // main directrice d'un dual
  const isDualSecond = !!pa.dualSecond; // 2ᵉ frappe (off-hand)
  // Maladresse de l'attaquant (LDB 14 l.19) : ÉCRITE par le temps `oupsAttaquant` de l'après-coup ;
  // mesurée ICI parce qu'elle exclut le balayage que ce site déclare ci-dessous.
  const fumbled = attackerFumbled(lance, weapon, attacker, get().catalogue);
  const off = isDualMain ? paireDeLaDoubleFrappe(get, attacker)?.secondaire : undefined;
  const principal = coupPrincipal(get(), attacker, pa);
  // LDB 21 l.33 ; EDOC 084 l.59 — `grantFreeAttack{available}` : la suite rend l'Action (`restitution`) ;
  // plafond /Round via `freeAttacksThisTurn['arme']`.
  const gratuiteDArme = coupDeLaGratuiteDArme(get(), attacker, pa);
  // LES PRIX DE LA DÉCLARATION, dus quelle que soit l'issue du coup : payés AVANT lui.
  if (fumbled) set(refermer('pendingCleave')); // la Maladresse interrompt le balayage
  // Maniement de deux armes, pénalité de défense (LDB 10 l.769) : `dualStrikeDefensePenalty`.
  if (isDualMain) {
    attacker.dualStrikeDefensePenalty = dualStrikeDefensePenalty(attacker, get().catalogue);
    set({ battle: { ...get().battle! } });
  }
  if (isDualSecond) set({ ...refermer('pendingDualStrike'), battle: { ...get().battle! } });
  // Attaque gratuite de mêlée : compteur dû dès la déclaration, plafond `plafondParTour`. LDB 85 l.237
  if (pa.freeManeuverId) {
    attacker.freeAttacksThisTurn = { ...attacker.freeAttacksThisTurn, [pa.freeManeuverId]: (attacker.freeAttacksThisTurn?.[pa.freeManeuverId] ?? 0) + 1 };
    poserLeDelai(get, attacker, garanti(entreeDe('maneuvers', pa.freeManeuverId, get().catalogue), pa.freeManeuverId, 'manœuvre de l’attaque gratuite'));
    set({ battle: { ...get().battle! } });
  }
  if (gratuiteDArme) {
    const entite = garanti(gratuitesDArmeRestantes(attacker, get().catalogue)[0], attacker.id, 'source de l’attaque gratuite');
    attacker.freeAttacksThisTurn = { ...attacker.freeAttacksThisTurn, arme: (attacker.freeAttacksThisTurn?.['arme'] ?? 0) + 1 };
    journaliser(get, set, [], 'information', { extra: [evDuGeste('attaque', { id: attacker.id, nom: nomDe(attacker) }, { verbe: 'joue', entite })] });
  }
  // Tir IMMOBILE (LDB 14 l.70) : le héros a renoncé à bouger pour annuler le −10 → on consomme son
  // Mouvement du Tour. Seule CETTE posture tombe : elle a un PRIX (le Mouvement). « Dans le tas » ne
  // coûte rien (`LDB 14 l.104`). HÉROS SEUL — parité stricte avec `attackEnv` et `heldGroundStanceBlock`.
  if (pa.tirImmobile && weapon.type === 'distance' && agitEnHeros(get(), attacker)) {
    const b2 = get().battle;
    if (b2) {
      const { tirImmobile: _depensee, ...restantes } = b2.stances?.[attacker.id] ?? {};
      set({ battle: { ...b2, ...prendreToutLeMouvement(b2, attacker, echelleDe(get().scene), get().catalogue), stances: { ...b2.stances, [attacker.id]: restantes } } });
    }
  }
  // CE QUE CE SITE FERA APRÈS LE COUP (#1508) — donnée d'ENTRÉE : tout ce qui DÉPEND de l'issue du
  // coup (Frappe Mortelle qui exige la mort LDB 14 l.9, ouverture de la 2ᵉ frappe qui lit l'étape de
  // Critique, effets de la manœuvre gratuite, Action rendue, gratuites « à la touche ») voyage avec
  // lui et se joue quand elle est connue — une fenêtre ouverte ici l'emporte dans sa charge.
  // Maniement de deux armes : l'Avantage des deux frappes est différé. `pa.grapple` = Empoignade
  // (LDB 14 l.157) : pose l'Empoignade au lieu des Dégâts.
  // DPG 21 l.203
  const tourbillon: EnchainementDuCoup | undefined = pa.tourbillon && lance.hit && lance.attackerDetail
    ? { mode: 'tourbillon', cibles: autresDuTourbillon(battle, attacker, victim, get().catalogue).map((c) => c.id),
      touche: { attackerDetail: lance.attackerDetail, netSL: lance.netSL, ...(lance.location ? { location: lance.location } : {}), ...(lance.dmgProxy ? { dmgProxy: lance.dmgProxy } : {}) } }
    : undefined;
  const suite: SuiteDeCoup = {
    passe: pa.passe,
    deferAttackerAdvantage: avantageDiffere(pa),
    grapple: pa.grapple,
    ...(pa.freeManeuverId || gratuiteDArme ? { restitution: { prevActed } } : restitutionDeChaine ? { restitution: restitutionDeChaine } : {}),
    ...(pa.freeManeuverId ?? pa.manoeuvre ? { manoeuvre: { id: (pa.freeManeuverId ?? pa.manoeuvre)! } } : {}),
    // Talents d'attaque DÉCLENCHÉE (Assaut féroce, LDB 10 l.72) : `grantFreeAttack{onHit, immediate}`.
    ...(principal ? { gratuitesALaTouche: true } : {}),
    // L'ENCHAÎNEMENT se DÉCLARE, toujours : une Maladresse de l'attaquant ou une frappe du Maniement
    // de deux armes n'en ouvrent AUCUN (`aucun`) — sans déclaration, la queue partagée tomberait dans
    // le balayage de la machine (LDB 85 l.362), que ce site écarte. Manœuvre gratuite : LDB 14 l.9.
    enchainement: tourbillon ?? (fumbled || isDualMain || isDualSecond || pa.tourbillon ? { mode: 'aucun' } : { mode: 'balayage', wasChain }),
    ...(isDualMain && off?.uid ? { dualMain: { offWeaponUid: off.uid } } : {}),
    ...(isDualSecond ? { secondeFrappe: true as const } : {}),
    ...(pa.tirImmobile ? { tirImmobile: true as const } : {}),
    ...(pa.reaction ? { reaction: pa.reaction } : {}),
    ...(weapon.manoeuvre?.acquisAdversesSuspendus ? { riposte: false } : pa.riposte != null ? { riposte: pa.riposte } : {}), // LDB 10 l.1033 ; AA 85 l.30
  };
  return applyAttackResult(get, set, attacker, target, weapon, lance, { victime: victim, suite });
}
