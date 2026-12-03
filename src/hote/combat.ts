/**
 * LE COMBAT D'UNE RENCONTRE, capacité commune des projets (H7, #5200) : un projet décrit le groupe et ses adversaires ;
 * `areneDuCombat` en pose l'arène par la couture du noyau (`arena`, `avecRencontres`), que le projet fait entrer dans
 * sa partie ; `jouerLeCombat` joue la rencontre de bout en bout en cadence automatique par la couture de la rencontre
 * (`jouerLaRencontre`). L'hôte ne résout aucune règle : il relève à chaque résultat le plateau projeté
 * (`plateauEnVue`), le terrain connu (`terrainEnVue`), les coups et le journal, pour le rejeu.
 */
import {
  arena, avecRencontres, coupApplique, EVT, porteurEnVue,
  type AuthoredEnemy, type ChargeDAttaque, type FlowDeScene, type Combatant, type EntreeDuCoup, type EntreeDuJournal, type ResultatDeLAppel, type Scene,
} from '../noyau/index';
import type { PartieAuGroupe } from './partie';
import { ordreEnVue, plateauEnVue, terrainEnVue, type CombattantProjete, type TerrainEnVue } from './projection';
import { jouerLaRencontre, type EcouteDeLaRencontre, type IssueDeRencontre, type LotAuSol, type RencontreClose } from './rencontre';

/** Un coup tel que le noyau l'annonce au rendu (`EVT.ANIM_ATTACK`, `ChargeDAttaque`) : `sort`, l'id du sort lancé ;
 *  `coup`, l'entrée d'un coup d'arme appliqué (`coupApplique`), dont les incidents disent ce qui a porté le coup sur sa
 *  cible (tir dévié…). */
export interface Coup { de: string; vers: string; genre: 'melee' | 'distance' | 'creature' | 'spell'; touche: boolean; blessures: number; critique: boolean; defense: 'parade' | 'esquive' | 'aucune'; sort?: string; coup?: EntreeDuCoup }
/** Un État qu'un combattant gagne pendant le pas (`etatGagne` de la partie). */
export interface EtatGagne { porteur: string; etat: string }
/** Un pas du rejeu : les entrées du journal du combat, le plateau projeté, le terrain connu (`terrainEnVue`, l'objet du
 *  pas précédent tant qu'il ne change pas), les coups portés, l'actif et l'ordre du round tels que le groupe les voit
 *  (`ordreEnVue`), l'actif `null` hors de sa vue. */
export interface Pas { journal: EntreeDuJournal[]; plateau: CombattantProjete[]; terrain: TerrainEnVue; round: number; coups: Coup[]; etats: EtatGagne[]; actif: string | null; ordre: string[] }
export interface IssueDuCombat {
  issue: 'victoire' | 'defaite' | 'impasse';
  pas: Pas[];
  /** Le groupe tel que le noyau le rend après le combat (Blessures, États, morts) ; en impasse, tel qu'il est parti. */
  groupe: Combatant[];
  /** Les lots que les héros ont laissés au sol (`RencontreClose.auSol`), vide en impasse. */
  auSol: LotAuSol[];
  /** Les héros tombés pour de bon. */
  morts: string[];
  /** Le Destin que chaque héros a perdu pendant la rencontre (`RencontreClose.destinDepense`), vide en impasse. */
  destinDepense: Record<string, number>;
  /** Les héros que la rencontre a mis hors d'elle vivants, par leur raison (`RencontreClose.sorties`), vide en impasse. */
  sorties: RencontreClose['sorties'];
}

/** Le coup d'une `ChargeDAttaque` : une arme ou une créature touche (`AttackResult.hit`) ; un sort à projectile touche
 *  (`MissileResult.hit`) ; un autre sort porte s'il est lancé et non dissipé (`CastResult.cast`). */
function coupDe(a: ChargeDAttaque): Coup {
  const base = { de: a.from, vers: a.to, genre: a.kind, defense: a.defense };
  if (a.kind === 'spell') {
    const r = a.result;
    const touche = a.projectile ? !!a.result.hit : r.cast && !r.dispelled;
    return { ...base, touche, blessures: a.projectile ? a.result.woundsLost ?? 0 : 0, critique: r.isCritical, sort: a.spell };
  }
  if (a.kind === 'creature') return { ...base, touche: true, blessures: 0, critique: false };
  return { ...base, touche: a.result.hit, blessures: a.result.woundsLost ?? 0, critique: !!a.result.critical, coup: coupApplique(a.result) };
}

/** Un adversaire de la rencontre : un ennemi authoré (créature, statbloc, PNJ prédéfini ou de carrière, son camp et son
 *  pilotage), que l'arène place. */
export type Adversaire = AuthoredEnemy extends infer E ? (E extends unknown ? Omit<E, 'pos'> : never) : never;

/** Ce qu'un projet décrit d'un combat : l'effectif du groupe, ses adversaires, la lumière de la scène (id d'un
 *  `lightLevels`, posé en `ambientLight` ; sans elle, l'arène suit l'horloge), son terrain (id d'un terrain ; sans lui,
 *  celui de l'arène, `arena`), et ce que la victoire octroie (`onVictory` de la rencontre, que l'écran de victoire
 *  relève, `PendingVictory`). */
export interface CampsDuCombat {
  effectif: number;
  adversaires: readonly Adversaire[];
  lumiere?: string;
  terrain?: string;
  victoire?: FlowDeScene;
}

/** L'id de la rencontre de l'arène. */
export const RENCONTRE_DE_L_ARENE = 'rencontre';
/** Les cases entre la ligne des adversaires et la tête du groupe. */
const ECART = 10;

/** L'arène d'un combat des `camps`, à leur mesure, et sa rencontre (`RENCONTRE_DE_L_ARENE`) : les adversaires en ligne
 *  au nord, tournés vers le sud ; le noyau pose le groupe dans son ordre en file depuis son départ
 *  (`formationDeCombat`), que l'arène tourne vers eux, le premier du groupe en tête. */
export function areneDuCombat({ effectif, adversaires, lumiere, terrain, victoire }: CampsDuCombat): Scene {
  const largeur = Math.max(6, Math.max(effectif, adversaires.length) * 2);
  const hauteur = ECART + effectif + 2;
  const scene = arena({ id: 'arene', label: 'Rencontre', w: largeur, h: hauteur, terrain, heroStart: { x: Math.floor(largeur / 2) + 1, y: ECART + 1 } });
  return avecRencontres(lumiere ? { ...scene, ambientLight: lumiere } : scene, [{
    id: RENCONTRE_DE_L_ARENE,
    enemies: adversaires.map((a, i) => ({ ...a, pos: { x: 1 + Math.round((i + 0.5) * (largeur - 2) / adversaires.length - 0.5), y: 1 }, facing: a.facing ?? 'S' }) as AuthoredEnemy),
    ...(victoire ? { onVictory: victoire } : {}),
  }]);
}

/** Le relevé des pas que les résultats laissent sur `o` : `relever` en verse chaque résultat reçu, dans l'ordre, et
 *  rend les pas relevés jusque-là. Un résultat ajoute un pas de ses entrées de journal, du plateau, de ses coups
 *  (`EVT.ANIM_ATTACK`) et de ses États (`etatGagne`) ; sans rien de neuf, il n'en ajoute aucun ; un pas sans journal
 *  ni coup au même plateau reçoit ceux du suivant. Hors combat, aucun : ses coups et ses États passent au pas suivant. */
export function releveDesPas(o: PartieAuGroupe): { relever: (resultat: ResultatDeLAppel) => void; pas: Pas[] } {
  const pas: Pas[] = [];
  let vus = 0;
  let coups: Coup[] = [];
  let etats: EtatGagne[] = [];
  const relever = (res: ResultatDeLAppel): void => {
    for (const e of res.evenements) {
      if (e.type === 'etatGagne') etats.push({ porteur: e.porteur, etat: e.etat });
      if (e.type !== 'emis' || e.evt !== EVT.ANIM_ATTACK) continue;
      coups.push(coupDe(e.payload as ChargeDAttaque));
    }
    const e = o.partie.etat();
    const b = e.battle;
    if (!b) return;
    const journal = b.log.slice(vus).map((l) => l.entree);
    vus = b.log.length;
    const plateau = plateauEnVue(e);
    const tour = b.order[b.turn];
    const actif = tour !== undefined && porteurEnVue(e, tour) ? tour : null;
    const precedent = pas[pas.length - 1];
    const vu = terrainEnVue(e);
    const terrain = precedent && JSON.stringify(precedent.terrain) === JSON.stringify(vu) ? precedent.terrain : vu;
    const memePlateau = precedent && precedent.actif === actif && precedent.terrain === terrain && JSON.stringify(precedent.plateau) === JSON.stringify(plateau);
    if (memePlateau && journal.length === 0 && coups.length === 0 && etats.length === 0) return;
    if (memePlateau && precedent.journal.length === 0 && precedent.coups.length === 0) { precedent.journal.push(...journal); precedent.coups.push(...coups); precedent.etats.push(...etats); }
    else pas.push({ journal, plateau, terrain, round: b.round, coups, etats, actif, ordre: ordreEnVue(e) });
    coups = [];
    etats = [];
  };
  return { relever, pas };
}

/**
 * Joue jusqu'à son issue la rencontre ouverte de `o`, dont les résultats reçus `recus` ne sont pas repris
 * (`jouerLaRencontre`), et relève chaque pas qu'un résultat laisse (`releveDesPas`). `ecoute` répond aux choix sans
 * défaut (`choisir`) et reçoit les reprises de chaque vidage de l'horloge (`surVidage`), comme l'écoute de la rencontre
 * (`EcouteDeLaRencontre`).
 */
export function jouerLeCombat(o: PartieAuGroupe, recus: readonly ResultatDeLAppel[], ecoute: Omit<EcouteDeLaRencontre, 'ecouter'> = {}): IssueDuCombat {
  const groupe = structuredClone(o.partie.etat().party);
  const { relever, pas } = releveDesPas(o);
  return issueDuCombat(jouerLaRencontre(o, recus, { ...ecoute, ecouter: relever }), pas, groupe);
}

/** L'issue du combat de la rencontre `r` relevée en `pas` : close, ce qu'elle rend, ses morts comptés au groupe qu'elle
 *  rend ; en impasse, le groupe `groupe` tel qu'il est parti. */
export function issueDuCombat(r: IssueDeRencontre, pas: Pas[], groupe: Combatant[]): IssueDuCombat {
  if (r.issue === 'impasse') return { issue: 'impasse', pas, groupe, auSol: [], morts: [], destinDepense: {}, sorties: {} };
  return { issue: r.issue, pas, groupe: r.groupe, auSol: r.auSol, morts: r.groupe.filter((c) => c.dead).map((c) => c.id), destinDepense: r.destinDepense, sorties: r.sorties };
}
