/**
 * MODIFICATEURS DE TOUCHE ORDONNÉS (`HitModifier`, `TablesDuJeu.modificateursDeTouche`) — couture
 * d'extension calquée sur `roundHooks`/`turnHooks`, déclarée ici. Les sauvegardes SYNCHRONES « après la
 * touche » vivent ICI, chacune étant un modifier ordonné par `order` qui TESTE
 * une condition et TRANSFORME `res` (l'`AttackResult`). SITE UNIQUE des trois chemins de touche :
 * le coup physique (`applyAttackResult`), la touche sans jet propre (`encaisserLaToucheSansJet`) et le Projectile magique
 * (`applyCast`/`appliquerTouchePourCible`), qui n'a pas d'arme — la nature du coup se lit sur `ctx.attaque`, jamais sur `weapon.type`. La décision du Destin avant
 * les Dégâts (`destinAvantLesDegats`) y vit aussi pour le sort non Projectile et la manœuvre, qui n'ont pas de chaîne.
 *
 * N'importe aucun module du flux (`derouleDuTour`, `coup`…), seulement `crochetsDeBlessure` (`./perteHorsCoup`), lu à l'écriture. Les helpers propres aux sauvegardes (`martyrGuardOf`,
 * `wardedAgainst`, `organicProjectile`) vivent ici.
 *
 * SÉMANTIQUE DE CHAÎNAGE : `runHitModifiers` enchaîne les modifiers dans l'ordre `order`, chacun
 * RE-TESTANT le `res` COURANT (`toucher`) puis écrivant ce qu'il a réécrit (`ecrire`) avant que le suivant
 * lise (un modifier qui annule déjà les Dégâts fait court-circuiter les suivants via leur propre garde
 * `res.woundsLost`). Renvoie le `res` final ; `toucheAuJet` rend le même sans rien écrire. Un modifier ne suspend
 * qu'en le DÉCLARANT (`IssueDuModifier.seuils`, `IssueDuModifier.amorti`, `IssueDuModifier.destin`, `IssueDuModifier.absorption`) : l'appelant ouvre la fenêtre et la chaîne
 * s'arrête ; autoKill et l'offre de Déviation Critique restent INLINE dans `applyAttackResult`, APRÈS cette chaîne.
 *
 * ORDRE (encodé par `order`, figé par `hitSaves.golden.hors-store.test`) :
 *   5 Réveil d'un dormeur → 8 Bouclier anti-flèches (le projectile est détruit AVANT d'être un coup
 *   reçu) → 10 sauvegarde (Sort que déjoue un objet, traits propres, Trait octroyé par un Dôme) → 15 Test
 *   d'amorti → 20 Destin
 *   avant les Dégâts → 30 absorption d'un objet porté → 35 premier coup amorti → 40 Martyr → 50 mode de touche (Perturbante, Porte-Bouclier, Beat Blade, Disarm)
 *   → 60 Blessures rendues.
 */
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { engagesDe } from '../../engine/engagement';
import { entreeDeFait } from '../../engine/faits';
import type { EntreeDuJournal } from '../../engine/journal';
import { campOf } from '../../engine/relations';
import type { Jeu } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import { opsDuPorteur } from '../../engine/trauma';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { destinGarde } from '../lieutenants';
import { catalogueDu } from '../../engine/catalogueDu';
import type { Combatant, Weapon, HitLocation, ItemInstance } from '../../engine/types';
import { talentPassiveMods } from '../../engine/talentsPossedes';
import type { TraitList } from '../../engine/statEntry';
import { armeDeLaParadeOuDeLaMain, jetPourToucherDe, toucheAvecPrise } from '../../engine/combat';
import { type AttackResult, type CampsDuCoup, type SuiteDuMode } from '../../engine/modeDeCombat';
import { fateSaveOptions } from '../../engine/fortune';
import { sizeGap, tailleCourante } from '../../engine/size';
import { crochetsDeBlessure } from './perteHorsCoup';
import { pousseeAuBouclierPayable } from './porteBouclier';
import { renversementAPrendre } from './advantagePool';
import type { SeuilDeSauvegarde } from '../../engine/traits/dispatch';
import { D10_AU_MOINS, D100_AU_PLUS, wardSaves, traitALaCapacite } from '../../engine/traits/dispatch';
import { sauvegardesDesObjets } from '../../engine/pieceDArmure';
import { sauvegardesDeCoque } from '../../engine/navalTraits';
import { amortiDuPremierCoup, consommerLAmorti, vientDeMagie } from '../../engine/ops/passifs';
import { resolveFormula, valeurSansTirage } from '../../engine/formule';
import { tablesPosees } from '../tablesPosees';
import {
  canPushback,
} from '../../engine/qualities/dispatch';
import { isMagicallyAsleep } from '../../engine/sommeil';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { blessuresARendre, rendreLesBlessures } from '../../engine/reportDesBlessures';
import type { Applique } from '../../engine/faits';
import { dataLabel } from '../../data/schemas/dataLabel';
import type { DiceSpec } from '../../engine/dice';
import type { SpellData } from '../../data';
import { blessuresDuProjectile, isDispellableSpell, sourceDesDegatsDuSort } from '../../engine/testDeMagie';
import { sortAttaqueSaCible } from '../../engine/polariteDesOps';
import {
  amortiParTestDe,
  attenuationsSubies,
  blessuresApresAbsorption,
  incomingDamageNullified,
  traitsContre,
  type AmortiParTest,
  type SourceDeDegats,
} from '../../engine/mitigation';
import { passifsDesObjetsPortes } from '../../engine/passifsDObjet';
import { pouvoirDeLObjet } from '../../engine/consumables';
import { estCharge } from '../../engine/recharge';
import { porteurDeCritique } from '../../engine/critical';
import { isUnarmed } from '../../engine/items/arme';
import { paIgnoresParLaTouche } from '../../engine/items/armure';
import { mitigationDuCoup, woundsFromHit } from '../../engine/woundsCalc';
import { combatantsWithinRadius } from '../monde/combatGeometry';
import { sourceDuCoup, typesDeLArme } from '../../engine/typesDeDegats';
import { porteeEnCases } from '../../engine/grid';
import { reculPerturbant } from '../combatPlacement';
import { distanceDeCombat } from '../monde/lineOfSight';
import { type Scene } from '../monde/scene';
import { echelleDe } from '../../geometry/grid';
import { actorIn } from '../monde/combatants';
import type { FragmentDeTables } from '../tablesPosees';
import { nomDe } from '../../engine/nom';
import { t } from '../../i18n';
import { garanti } from '../../lib/garanti';
import { drDuDesarmement } from '../../engine/combatFeatures/dispatch';
import { pushDie } from '../etapesSansTest';
import { revealPurpose } from '../effets/journal';
import type { SauvegardeSuite } from '../pendings/coup';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { critiqueASubir } from './effetsDuCoup';
import { reveiller } from './reveil';
import { effetsAgissants, traitsAgissants } from '../../engine/suspension';
import type { EffectSource } from '../../engine/lignesDeModificateur';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

// ── Helpers propres aux sauvegardes ──

/** Le prêtre, vivant et présent, qui reçoit les Dégâts à la place de `target`, et ce qu'il ajoute à son Bonus d'Endurance contre
 *  eux ; ou null. LDB 43 l.107 ; CRB 067 l.288 */
export function martyrGuardOf(etat: Jeu, target: Combatant, cat: Catalogue): { pretre: Combatant; ajoutAuBE: number } | null {
  const garde = effetsAgissants(target).find((e) => e.martyrGuard)?.martyrGuard;
  if (!garde || garde.pretre === target.id) return null;
  const pretre = actorIn(etat, garde.pretre);
  if (!pretre || isOutOfAction(pretre, cat) || pretre.dead) return null;
  return { pretre, ajoutAuBE: resolveFormula(garde.ajoutAuBE, pretre, undefined, undefined, undefined, undefined, undefined, {}, cat) };
}

/** LES AURAS PORTÉES qui COUVRENT la cible (L11 — Bouclier anti-flèches / Dôme) : celles d'un porteur
 *  vivant dont le rayon contient la CIBLE et PAS l'attaquant (« provenant de l'extérieur » /
 *  « s'ils entrent dans la Zone d'Effet »). SITE UNIQUE de cette géométrie — les deux lectures
 *  (présence, charge de l'aura) en dérivent. */
function aurasCouvrant<T extends { radiusM: number }>(
  combatants: Combatant[],
  attacker: Combatant,
  target: Combatant,
  scene: Scene | null,
  lire: (e: NonNullable<Combatant['activeEffects']>[number]) => T | undefined, cat: Catalogue = catalogueDuProcessus()
): T[] {
  const out: T[] = [];
  for (const w of combatants) {
    if (isOutOfAction(w, cat) || !w.pos) continue;
    for (const e of effetsAgissants(w)) {
      const aura = lire(e);
      if (!aura) continue;
      const r = porteeEnCases(aura.radiusM, echelleDe(scene));
      const couverts = combatantsWithinRadius(scene, w.pos, w.altitude, r, [target, attacker], undefined, (_centre, c) => distanceDeCombat(scene, w, c, cat), cat);
      if (couverts.includes(target) && !couverts.includes(attacker)) out.push(aura);
    }
  }
  return out;
}

/** Le tir de `weapon` contre `target` est-il arrêté : sous une garde qui le couvre et non `attacker` (`aurasCouvrant`), ou sous celle qu'il porte
 *  (`arrowWard`) ? Tout tir hors de ses `saufGroupes`, ou les projectiles organiques. LDB 47 l.354 ; DSLF 079 l.61 */
export function wardedAgainst(
  combatants: Combatant[],
  attacker: Combatant,
  target: Combatant,
  weapon: Weapon,
  scene: Scene | null,
  cat: Catalogue,
): boolean {
  const gardes = [...aurasCouvrant(combatants, attacker, target, scene, (e) => e.arrowWard, cat).map((a) => a.saufGroupes), ...opsDuPorteur(target, 'arrowWard', cat).map((o) => o.saufGroupes)];
  return gardes.some((sauf) => (sauf ? !sauf.some((g) => g === weapon.subType) : organicProjectile(weapon)));
}

/** Les Traits que les Dômes couvrant la cible lui OCTROIENT (LDB 47 l.408) — la charge de l'aura est
 *  de la DONNÉE (`domeWard.ward`, posé par l'op du sort), lue par le MÊME collecteur de sauvegardes
 *  que les traits propres du porteur (`engine/traits/dispatch.wardSaves`). */
export function domeWardTraits(
  combatants: Combatant[],
  attacker: Combatant,
  target: Combatant,
  scene: Scene | null, cat: Catalogue = catalogueDuProcessus()
): TraitList {
  return aurasCouvrant(combatants, attacker, target, scene, (e) => e.domeWard, cat).map((a) => a.ward);
}

/** `target` perd-elle les sauvegardes de ses propres Traits : l'un d'eux nomme (`wardSaveLostToEngaged`) un Trait que porte
 *  un combattant Engagé avec elle. TOS 17 l.35 */
function sauvegardesPerduesAuContact(combatants: Combatant[], target: Combatant, cat: Catalogue): boolean {
  const redoutes = new Set<string>(traitsAgissants(target).flatMap((t) => entreeDe('traits', t.id, cat)?.capabilities?.wardSaveLostToEngaged ?? []));
  return redoutes.size > 0 && engagesDe(target, combatants, cat).some((c) => traitsAgissants(c).some((t) => redoutes.has(t.id)));
}

/** La touche est-elle un coup que la cible reçoit, sauvegarde et Destin offerts : elle porte ses Dégâts, ou ses seuls effets
 *  de touche ? LDB 85 l.75, l.98, l.278 ; CRB 025 l.25 */
const estUnCoupRecu = (res: Pick<AttackResult, 'hit' | 'sansPrise'>): boolean =>
  toucheAvecPrise(res) || (res.hit && (res.sansPrise === 'sans-degats' || res.sansPrise === 'ethere'));

/** LES SAUVEGARDES offertes à la cible CONTRE CE COUP : celles de ses propres Traits
 *  (Démoniaque `LDB 85 l.98`, Protection `LDB 85 l.278`), celles qu'une zone lui octroie
 *  (Dôme `LDB 47 l.408` : aucune contre une mêlée qui n'est pas magique), celles que ses effets lui donnent contre cette `source`
 *  (`traitsContre`, `LDB 48 l.260`), lues par UN SEUL collecteur d'Indices
 *  (`engine/traits/dispatch.wardSaves`), et celles des objets qu'elle porte (`sauvegardesDesObjets`, `ADE II 21 l.366`,
 *  `ADE II 21 l.368`, `l.393`) et celles des Traits navals d'une coque (`sauvegardesDeCoque`, `SKC 23 l.33`). La SOURCE voyage avec son seuil : le journal nomme celle qui a réellement sauvé, et `dome` dit
 *  d'où elle vient. */
export function seuilsDeSauvegarde(
  combatants: Combatant[],
  attacker: Combatant,
  target: Combatant,
  attaque: TypeDAttaque,
  scene: Scene | null,
  source: SourceDeDegats,
  lieu: HitLocation,
  cat: Catalogue,
): SeuilDeSauvegarde[] {
  const coup = { projectileMagique: attaque === 'magique', magique: source.magique };
  const octroyes = attaque === 'melee' && !source.magique ? [] : domeWardTraits(combatants, attacker, target, scene, cat);
  // CHOIX D'IMPLÉMENTATION non sourcé — le RAW (LDB 47 l.408) OCTROIE le Trait et reste MUET sur le
  // cumul : ici un Trait ne se possède qu'UNE fois, donc deux dômes couvrants (ou un dôme sur un porteur
  // qui a déjà le Trait) n'offrent pas deux dés : UN seul par id de Trait, au meilleur Indice, la
  // PROVENANCE restant celle de la première source vue. Deux Traits DISTINCTS (Démoniaque + Protection)
  // restent deux sauvegardes.
  const meilleur = new Map<string, { thr: number; trait: TraitList[number]; dome: boolean }>();
  for (const { t, dome } of [
    ...(sauvegardesPerduesAuContact(combatants, target, cat) ? [] : traitsAgissants(target)).map((t) => ({ t, dome: false })),
    ...traitsContre(target, source, cat).map((t) => ({ t, dome: false })),
    ...octroyes.map((t) => ({ t, dome: true })),
  ]) {
    const thr = wardSaves({ traits: [t] }, cat, source.magique)[0];
    if (thr == null) continue;
    const vu = meilleur.get(t.id);
    if (!vu) meilleur.set(t.id, { thr, trait: t, dome });
    else if (thr < vu.thr) meilleur.set(t.id, { thr, trait: t, dome: vu.dome });
  }
  return [
    ...[...meilleur.values()].map(({ thr, trait, dome }) => ({ ...D10_AU_MOINS, indice: thr, source: { kind: 'trait' as const, id: trait.id }, dome })),
    ...sauvegardesDesObjets(target, lieu, coup, cat).map(({ source, sauvegarde: { faces, sens, indice } }) =>
      ({ faces, sens, indice, source, dome: false })),
    ...sauvegardesDeCoque(target, coup, cat).map(({ id, sauvegarde: { faces, sens, indice } }) =>
      ({ faces, sens, indice, source: { kind: 'naval' as const, id }, dome: false })),
  ];
}

/**
 * CE QUE SAUVER FAIT À UNE TOUCHE — « le coup est ignoré, même s'il s'agit d'un critique »
 * (LDB 85 l.98, LDB 85 l.278). ÉCRITURE UNIQUE lue par TOUS les sites qui jugent la touche : les modificateurs à la
 * ré-entrée, les effets d'une attaque gratuite, la reprise d'un maillon de balayage. PURE.
 *
 * CE QUI EST IGNORÉ est ce que le livre nomme : les Dégâts, les Blessures, le Critique, les effets de
 * touche (`toucheNonIgnoree`) — et le coup de grâce d'un Inconscient (LDB 16 l.113), qui est lui aussi
 * « un coup reçu ».
 *
 * CE QUI RESTE VRAI : la touche a bien EU LIEU (`hit`). Le livre lie le gain d'Avantage au Test, pas
 * aux Blessures — « Si vous remportez le Test, vous touchez votre adversaire et gagnez +1 Avantage »
 * (LDB 13 l.123), « Sur un succès, vous touchez votre adversaire et gagnez +1 Avantage »
 * (LDB 13 l.125) : un coup sauvé garde donc son Avantage, son Engagement et sa ligne de journal.
 */
export function toucheSauvee(res: AttackResult): AttackResult {
  return { ...res, woundsLost: 0, damage: 0, autoKill: false, sansPrise: 'sauvegarde' };
}

/** Le Destin de `cible` sur une attaque qui la touche, SITE UNIQUE de sa décision (coup, Projectile, sort, manœuvre) :
 *  `decision` déjà prise à sa fenêtre, `nie` ou `garde` ; sinon `offert` quand la cible en a plus que le jeu ne lui en garde (`destinGarde`) et que le cœur l'offre
 *  avant les Dégâts. CRB 025 l.25 ; CRB 076 l.71 ; lecture #6166 du 2026-12-14 */
export function destinAvantLesDegats(s: Parameters<typeof destinGarde>[0] & Partial<CatalogueDeLaPartie>, cible: Combatant, decision: AttackResult['destin']): 'offert' | 'nie' | 'garde' {
  if (decision) return decision.nie ? 'nie' : 'garde';
  return (cible.fate ?? 0) > destinGarde(s, cible.id) && fateSaveOptions('avantLesDegats', catalogueDu(s)).includes('eviter') ? 'offert' : 'garde';
}

/** L'issue d'une attaque niée par le Destin de `cible` : tenue pour manquée. CRB 025 l.25 */
export function issueNiee(attaquant: Combatant, cible: Combatant, sort: CampsDuCoup['sort']): CampsDuCoup & { genre: 'manque' } {
  return { genre: 'manque', attaquant: nomDe(attaquant), cible: nomDe(cible), ...(sort ? { sort } : {}) };
}

/** Ouvre la fenêtre de Destin `p` : elle prend le slot `pendingFateSave` s'il est libre, sinon son rang dans la file
 *  (`fateSaveQueue`) ; une fenêtre en vol n'est jamais écrasée. LDB 17 l.29 ; CRB 025 l.25 */
export function ouvrirLaFenetreDuDestin(get: Get, set: SetFn, p: NonNullable<Jeu['pendingFateSave']>): void {
  if (get().pendingFateSave) set({ fateSaveQueue: [...get().fateSaveQueue, p] });
  else set({ pendingFateSave: p });
}

/**
 * POUSSE l'étape de SAUVEGARDE (#1508) — FABRIQUE UNIQUE des chemins de touche
 * (coup physique, touche sans jet, manœuvre, Projectile magique et Sort non projectile, ADE II 21 l.477) : même étape, même lecture, un seul endroit à changer.
 *
 * AUCUNE gate de possession sur le TIRAGE, comme pour la table d'un Critique : l'étape est poussée pour
 * TOUT porteur (héros, PNJ, démon) et c'est le SOCLE qui décide de la fenêtre — un porteur qu'aucun siège
 * humain ne tient voit son dé résolu D'OFFICE et franchi, visible au bilan.
 *
 * GRAPPE : un seul dé ouvert à la fois (`seuils[0]`), le suivant n'étant poussé par l'applier que si
 * celui-ci a RATÉ (LDB 85 l.98 / l.278 : chaque Trait offre SA sauvegarde, aucune n'est mintée d'avance).
 */
export function pousserSauvegarde(set: SetFn, porteurId: string, seuils: SeuilDeSauvegarde[], suite: SauvegardeSuite, rattrape?: true): void {
  pushDie(set, {
    id: `sauvegarde-${porteurId}`,
    kind: 'sauvegarde',
    label: t(rattrape ? 'step.coupRattrape' : 'step.sauvegarde'),
    icon: 'journal/critique',
    spec: { n: 1, sides: seuils[0].faces },
    actorId: porteurId,
    seuil: seuils[0],
    wardSave: { seuils, suite, ...(rattrape ? { rattrape } : {}) },
    ...(suite.mode === 'projectile' ? { meta: { differeLaSuite: true } } : {}),
  }, revealPurpose('sequence', false));
}

/** POUSSE l'étape du dé que l'objet porté `absorption.objet` retranche des Blessures du coup de `suite`, tiré par son
 *  porteur. ADE II 21 l.479 */
export function pousserAbsorption(set: SetFn, porteurId: string, { objet, dice }: AbsorptionDUnObjet, suite: SauvegardeSuite): void {
  pushDie(set, {
    id: `absorption-${porteurId}`, kind: 'absorption', icon: 'journal/critique',
    label: t('step.absorption', { objet: dataLabel(objet.label) }),
    spec: dice, actorId: porteurId, absorption: { objet: objet.uid, suite },
    ...(suite.mode === 'projectile' ? { meta: { differeLaSuite: true } } : {}),
  }, revealPurpose('sequence', false));
}

/** La fenêtre de Destin que `porteurId` attend de trancher, au slot ou dans la file ; aucune sinon. LDB 17 l.29 */
export function destinEnAttente(s: Pick<Jeu, 'pendingFateSave' | 'fateSaveQueue'>, porteurId: string): Jeu['pendingFateSave'] {
  return [s.pendingFateSave, ...s.fateSaveQueue].find((p) => p?.heroId === porteurId) ?? null;
}

/** Le porteur `c` attend-il le choix de son Destin : sa mort en suspens (`mortEnSuspens`), ou une fenêtre ouverte ou en file
 *  (`destinEnAttente`) ? Il ne vit alors ni Round, ni nuit, ni jour. LDB 17 l.29-32 */
export const attendSonDestin = (s: Pick<Jeu, 'pendingFateSave' | 'fateSaveQueue'>, c: Readonly<Combatant>): boolean =>
  !!c.mortEnSuspens || !!destinEnAttente(s, c.id);

/** `porteurId` tel qu'avant le coup que son Destin peut encore éviter : sa mort attend son choix, ou il lui reste une
 *  Blessure critique de ce coup à subir ; aucun sinon. LDB 17 l.29-32 */
export function avantLeCoupEnSuspens(s: Pick<Jeu, 'pendingFateSave' | 'fateSaveQueue' | 'critiquesSuspendus' | 'pendingCascade' | 'suspendedCascades'>, porteurId: string): Combatant | undefined {
  const destin = destinEnAttente(s, porteurId);
  if (destin?.source === 'hit') return destin.avantLeCoup;
  return s.critiquesSuspendus.find((c) => c.porteurId === porteurId && (c.avantLeCoup.fate ?? 0) > 0 && critiqueASubir(s, c))?.avantLeCoup;
}

/** Projectile « constitué de matière organique » (Bouclier anti-flèches, LDB 47) — flag maison
 *  éditable, keyé par id (`Weapon.organicProjectile`). */
export function organicProjectile(w: Weapon): boolean {
  return !!w.organicProjectile;
}

/** Les seuils des objets portés et des Talents de `cible` qui font échouer sur elle le Sort hostile `sort` : une Prière n'est pas un
 *  Sort. ADE II 21 l.477 */
export function seuilsContreLeSort(cible: Combatant, sort: SpellData, cat: Catalogue): SeuilDeSauvegarde[] {
  if (!sortAttaqueSaCible(sort, cat) || !isDispellableSpell(sort)) return [];
  const passifs = [
    ...passifsDesObjetsPortes(cible, cat).flatMap(({ src: { kind, id }, ops }) => ops.map((op) => ({ source: { kind, id }, op }))),
    ...talentPassiveMods(cible, cat).flatMap(({ src, op }) => (src ? [{ source: { kind: 'talent' as const, id: src.id }, op }] : [])),
  ];
  return passifs.flatMap(({ source, op }) => (op.op === 'echecDuSortHostile' ? [{ ...D100_AU_PLUS, indice: op.chance, source, dome: false }] : []));
}

/** Les seuils des Traits que ses effets donnent à `cible` contre `source` (`traitsContre`), un par Trait, au meilleur Indice :
 *  la sauvegarde d'un Sort sans Projectile et d'une manœuvre. LDB 48 l.260 ; CRB 071 l.153 */
export function seuilsContre(cible: Combatant, source: SourceDeDegats, cat: Catalogue): SeuilDeSauvegarde[] {
  if (incomingDamageNullified(cible, source, cat)) return [];
  const traits = traitsContre(cible, source, cat);
  return [...new Set(traits.map((t) => t.id))].flatMap((id) => {
    const seuils = wardSaves({ traits: traits.filter((t) => t.id === id) }, cat, source.magique);
    return seuils.length ? [{ ...D10_AU_MOINS, indice: Math.min(...seuils), source: { kind: 'trait' as const, id }, dome: false }] : [];
  });
}

/** L'objet porté de `cible`, chargé, qui retranche un dé des Blessures de l'attaque qu'elle subit. ADE II 21 l.479 */
export function absorptionDeLaCible(etat: Pick<Jeu, 'campaignNarratif' | 'gameTime'>, cible: Combatant, cat: Catalogue): AbsorptionDUnObjet | undefined {
  const resoudre = objetDuNarratif(etat.campaignNarratif, cat);
  for (const { op, objet } of attenuationsSubies(cible, 'blessures', cat)) {
    if (!objet) continue;
    const pouvoir = pouvoirDeLObjet(objet, resoudre, cat);
    if (!pouvoir || estCharge(objet, pouvoir, etat.gameTime)) return { objet, dice: op.dice };
  }
  return undefined;
}

/** La touche ignore-t-elle le Bonus d'Endurance de `porteur` : par son arme, ou par le Sort qui la porte ? ACE 33 l.89 ; LDB 46 l.104 */
function ignoreLeBE({ weapon, attacker, res, spell }: Pick<LectureDeTouche, 'weapon' | 'attacker' | 'res' | 'spell'>, porteur: Combatant, cat: Catalogue): boolean {
  return spell ? !!spell.ignoreBE : mitigationDuCoup(weapon, porteur, res.location, attacker, cat).be === 'ignore';
}

// ── Mode de touche ────────────────────────────────────────────────────────────────────────────────

/** Ce que fait la touche réussie d'un mode : son issue, et ce qu'elle écrit ; `null` quand le mode ne joue pas sur elle
 *  et que la touche garde ses Dégâts. */
type EffetDuMode = () => { issue: AttackResult['issue']; ecrire: (ctx: Pick<HitModifierCtx, 'get' | 'set'>) => Applique; suite?: SuiteDuMode } | null;

/** L'effet du mode de touche armé de l'attaquant `l.attacker` quand cette attaque le porte (elle le consomme alors),
 *  `null` sinon, comme pour une frappe passive. LDB 62 l.270-272 ; CRB 021 l.63 ; CRB 021 l.191 ; CRB 021 l.592 ; CRB 037 l.11 ; LDB 10 l.1008, l.1033 */
function modeDeLaTouche(l: LectureDeTouche): EffetDuMode | null {
  const { attacker, weapon, attaque } = l, cat = catalogueDu(l.etat);
  if (!attacker.modeDeTouche || attaque !== 'melee' || !weapon || l.res.frappePassive) return null;
  if (attacker.modeDeTouche === 'battement') return () => battement(l);
  if (attacker.modeDeTouche === 'desarmement') return () => desarmement(l);
  if (attacker.modeDeTouche === 'coupBas') return isUnarmed(weapon) ? () => coupBas(l, cat) : null;
  if (attacker.modeDeTouche === 'renversement') return l.differe ? null : () => renversement(l);
  if (canPushback(weapon, cat)) return () => repoussePerturbante(l);
  return pousseeAuBouclierPayable(l.etat.battle, attacker, l.target, weapon, l.res, l.differe, cat) ? () => repousseAuBouclier(l) : null;
}

/** Perturbante : la prévision du recul (`reculPerturbant`), que l'après-coup joue (`SUITES_DU_MODE`). LDB 62 l.270-272 */
function repoussePerturbante({ etat, attacker, target, res }: LectureDeTouche): ReturnType<EffetDuMode> {
  const meters = Math.max(0, res.netSL);
  const recul = reculPerturbant(etat, attacker, target, meters, catalogueDu(etat));
  return {
    issue: { genre: 'repoussement', attaquant: nomDe(attacker), cible: nomDe(target), metres: meters, bloque: recul?.bloque ?? meters > 0 },
    ecrire: () => [], suite: 'repoussePerturbante',
  };
}

/** Porte-Bouclier : le Test opposé de Corps à corps gagné, la touche renonce à ses Dégâts pour la réaction, que
 *  l'après-coup joue (`applyShieldReaction`) ; une touche sans Test opposé garde ses Dégâts. CRB 021 l.592 */
function repousseAuBouclier({ attacker, target, res }: LectureDeTouche): ReturnType<EffetDuMode> {
  if (!res.defenderDetail) return null;
  return { issue: { genre: 'repousseAuBouclier', attaquant: nomDe(attacker), cible: nomDe(target) }, ecrire: () => [], suite: 'repousseAuBouclier' };
}

/** Beat Blade : la touche renonce à ses Dégâts, et son après-coup joue l'événement `onBattement` ; contre un adversaire
 *  de Taille supérieure, la touche garde ses Dégâts. CRB 021 l.63 ; CRB 115 l.204-215 */
function battement({ etat, attacker, target }: LectureDeTouche): ReturnType<EffetDuMode> {
  if (sizeGap(tailleCourante(target), tailleCourante(attacker), catalogueDu(etat)) > 0) return null;
  return { issue: { genre: 'battement', attaquant: nomDe(attacker), cible: nomDe(target) }, ecrire: () => [], suite: 'battement' };
}

/** Disarm : la frappe de l'attaquant au DR final (CRB 036 l.40) de son Talent (`drDuDesarmement`) ou plus renonce à ses Dégâts, et son après-coup fait perdre à la
 *  cible l'arme tenue (`armeDeLaParadeOuDeLaMain`) ; contre un adversaire de Taille supérieure ou sans arme à perdre, la touche garde
 *  ses Dégâts. CRB 021 l.195 ; CRB 115 l.204-215 */
function desarmement({ etat, attacker, target, res }: LectureDeTouche): ReturnType<EffetDuMode> {
  const requis = drDuDesarmement(attacker, catalogueDu(etat));
  if (requis === undefined || res.netSL < requis || sizeGap(tailleCourante(target), tailleCourante(attacker), catalogueDu(etat)) > 0) return null;
  if (!armeDeLaParadeOuDeLaMain(target, res.parryWeapon, objetDuNarratif(etat.campaignNarratif, catalogueDu(etat)), catalogueDu(etat))) return null;
  return { issue: { genre: 'desarmement', attaquant: nomDe(attacker), cible: nomDe(target) }, ecrire: () => [], suite: 'desarmement' };
}

/** Dirty Fighting : la frappe à mains nues au corps qui inflige une Blessure renonce à ses Dégâts, et son après-coup
 *  inflige la Blessure critique du mode ; une cible sans tableau de Critiques de Personnage garde les Dégâts.
 *  CRB 021 l.191 */
function coupBas({ attacker, target, res }: LectureDeTouche, cat: Catalogue = catalogueDuProcessus()): ReturnType<EffetDuMode> {
  if (res.location !== 'corps' || !(res.woundsLost ?? 0) || porteurDeCritique(target, cat) !== 'personnage') return null;
  return { issue: { genre: 'coupBas', attaquant: nomDe(attacker), cible: nomDe(target) }, ecrire: () => [], suite: 'coupBas' };
}

/** Renversement : le Test opposé gagné, la touche renonce à ses Dégâts, et son Avantage prend celui de l'adversaire
 *  (`avantageDuCoup`) ; sans rien à prendre, elle garde les deux. LDB 10 l.1008 ; AA 86 l.93 */
function renversement({ etat, attacker, target, res }: LectureDeTouche): ReturnType<EffetDuMode> {
  if (!res.defenderDetail || res.advantageTo !== 'attaquant' || !renversementAPrendre(etat.battle, attacker, target, catalogueDu(etat))) return null;
  return { issue: { genre: 'renversement', attaquant: nomDe(attacker), cible: nomDe(target) }, ecrire: () => [] };
}

// ── Registre ──────────────────────────────────────────────────────────────────────────────────────

/** Contexte de l'application de la chaîne : la lecture de l'état, les protagonistes et le `res` COURANT ; les
 *  incidents d'un modifier vont dans `res.incidents`. */
export interface HitModifierCtx {
  get: Get;
  set: SetFn;
  attacker: Combatant;
  target: Combatant;
  /** L'ARME du coup — absente quand la touche n'en a pas (Projectile magique) : les modifiers qui la
   *  lisent (Bouclier anti-flèches, Perturbante) sont alors hors de leur cas. */
  weapon?: Weapon;
  /** NATURE de l'attaque, la seule que les modifiers interrogent : une règle qui vise les attaques
   *  magiques ou à distance (LDB 47 l.408) ne se lit pas sur `weapon.type`, qu'un Projectile magique
   *  n'a pas. */
  attaque: TypeDAttaque;
  res: AttackResult;
  /** L'Avantage que la touche gagne à l'attaquant est différé (Maniement de deux armes, `avantageDuCoup`). */
  differe: boolean;
  /** LA PORTE des dés d'une SAUVEGARDE (#1508) : un modifier ne ROULE pas, il DÉCLARE ses seuils et la
   *  touche telle qu'il la voit — l'appelant pousse l'étape de dé (`pousserSauvegarde`) et SUSPEND sa
   *  résolution avant toute mutation. Canal REQUIS : c'est la seule façon d'obtenir un dé ici. */
  ouvrirSauvegarde: (seuils: SeuilDeSauvegarde[], res: AttackResult) => void;
  /** LA PORTE du choix du Destin avant les Dégâts (CRB 025 l.25) : l'appelant ouvre la fenêtre de Destin de la cible sur
   *  la touche `res` et SUSPEND sa résolution avant toute mutation. Canal REQUIS, comme `ouvrirSauvegarde`. #6166 */
  ouvrirLeDestin: (res: AttackResult) => void;
  /** LA PORTE du dé que l'objet de la cible retranche des Blessures (ADE II 21 l.479) : l'appelant pousse l'étape de dé
   *  sur la touche `res` et SUSPEND sa résolution. Canal REQUIS, comme `ouvrirSauvegarde`. */
  ouvrirAbsorption: (absorption: AbsorptionDUnObjet, res: AttackResult) => void;
  /** LA PORTE du Test de la cible qui amortit un coup d'arme (VDM 69 l.50) : l'appelant pousse l'étape sur la touche `res` et
   *  SUSPEND sa résolution. Absente d'un Projectile, qu'aucun Test n'amortit. */
  ouvrirLeTestDAmorti?: (op: AmortiParTest, res: AttackResult) => void;
  /** Le Projectile magique qui porte cette touche. */
  spell?: SpellData;
  /** Un TIERS a encaissé à la place de la cible (Martyr) — l'appelant en tire ce qui ne relève pas des
   *  modificateurs (l'interruption de Focalisation vit dans `combat/focalisation`, que ce module n'importe pas). */
  encaisse?: (c: Combatant, pb: number) => void;
}

/** L'objet d'une cible et le dé qu'il retranche des Blessures d'une touche. */
export interface AbsorptionDUnObjet { objet: ItemInstance; dice: DiceSpec }

/** Les natures d'attaque qu'une sauvegarde peut distinguer — union FERMÉE : le corps à corps, le tir,
 *  et le Projectile magique (LDB 46), qui n'est porté par aucune arme. */
export type TypeDAttaque = 'melee' | 'distance' | 'magique';

/** Ce qu'un modifier lit d'une touche, sans rien écrire : l'état, les protagonistes, l'arme, la nature de l'attaque et
 *  le `res` COURANT. */
export type LectureDeTouche = Pick<HitModifierCtx, 'attacker' | 'target' | 'weapon' | 'attaque' | 'res' | 'differe' | 'spell'>
  & { etat: Jeu & Partial<CatalogueDeLaPartie> };

/** Ce qu'un modifier fait d'une touche : le `res` réécrit ; les seuils d'une sauvegarde, ou le choix du Destin de la
 *  cible, à DÉCLARER (la chaîne s'arrête là) ; le tiers qui encaisse à la place de la cible (Martyr) ; l'écriture que
 *  l'application joue, et ses lignes. */
export interface IssueDuModifier {
  res: AttackResult;
  seuils?: SeuilDeSauvegarde[];
  destin?: true;
  absorption?: AbsorptionDUnObjet;
  amorti?: AmortiParTest;
  encaisse?: { porteur: Combatant; pb: number };
  ecrire?: (ctx: Pick<HitModifierCtx, 'get' | 'set'>) => EntreeDuJournal[];
}

/** Un modifier de touche = une sauvegarde NOMMÉE qui TRANSFORME `res`. `order` fixe sa position dans la séquence
 *  (l'ordre RAW est encodé par `order`). `toucher` RE-TESTE `res` et le réécrit, PUR : l'application (`runHitModifiers`)
 *  joue son écriture, la prévision (`toucheAuJet`) ne la joue pas. Un modifier ne suspend RIEN lui-même : quand il lui
 *  faut un dé, il en rend les seuils ; un choix du Destin, il le déclare (`destin`), comme le dé d'une
 *  `absorption`. */
export interface HitModifier {
  id: string;
  order: number;
  toucher(l: LectureDeTouche): IssueDuModifier;
}

/** Les modifiers posés, triés par `order` croissant (tri STABLE), une fois par table posée. */
const tries = new WeakMap<readonly HitModifier[], readonly HitModifier[]>();
function modifiersPoses(): readonly HitModifier[] {
  const poses = tablesPosees().modificateursDeTouche;
  let liste = tries.get(poses);
  if (!liste) {
    liste = [...poses].sort((a, b) => a.order - b.order);
    tries.set(poses, liste);
  }
  return liste;
}

/**
 * CE QUE LA CHAÎNE REND : la touche threadée, et le fait qu'un dé ait été DÉCLARÉ — auquel cas la
 * chaîne s'est ARRÊTÉE là. Champ de RETOUR, jamais un drapeau sur `AttackResult` : la suspension est
 * un fait de FLUX, pas une propriété de la touche — posé sur `res`, il voyagerait dans la charge
 * sérialisée de l'étape et reviendrait VRAI à la ré-entrée. Le type oblige chaque appelant à le voir.
 */
export interface ToucheApresModifiers {
  res: AttackResult;
  suspendu: boolean;
  /** Ce que les modifiers ont appliqué en écrivant, journalisé à la suite de la ligne du coup. */
  consequences: EntreeDuJournal[];
}

/** Enchaîne les modifiers dans l'ordre `order`, chacun lisant le `res` laissé par le précédent ; `surIssue` reçoit
 *  chaque issue sans suspension et rend le `res` que lit le suivant. Un seuil, un Test d'amorti, un choix du Destin ou une absorption rendu ARRÊTE la
 *  chaîne et la rend suspendue. */
function enchainer(
  lire: () => LectureDeTouche['etat'], l: Omit<LectureDeTouche, 'etat'>, surIssue: (issue: IssueDuModifier) => AttackResult,
): { res: AttackResult; suspendu: boolean } & Pick<IssueDuModifier, 'seuils' | 'destin' | 'absorption' | 'amorti'> {
  let res = l.res;
  for (const h of modifiersPoses()) {
    const issue = h.toucher({ ...l, etat: lire(), res });
    if (issue.seuils) return { res, suspendu: true, seuils: issue.seuils };
    if (issue.destin) return { res, suspendu: true, destin: true };
    if (issue.absorption) return { res, suspendu: true, absorption: issue.absorption };
    if (issue.amorti) return { res, suspendu: true, amorti: issue.amorti };
    res = surIssue(issue);
  }
  return { res, suspendu: false };
}

/** L'APPLICATION de la chaîne : chaque modifier écrit ce qu'il a réécrit, avant que le suivant lise.
 *
 *  UN DÉ DÉCLARÉ ARRÊTE LA CHAÎNE (#1508) : tant que la sauvegarde n'est pas tombée, la touche n'est
 *  pas connue — un modifier d'ordre supérieur qui muterait l'état (Martyr `perdreDesBlessures`, Perturbante
 *  `poserLeRecul`) le ferait AVANT le dé, puis une SECONDE fois à la ré-entrée. L'arrêt vit ICI, dans
 *  le socle : aucun appelant ne peut l'oublier.
 *  À la ré-entrée (`res.sauvegarde` posée), `ward-saves` est TRAVERSANT et la chaîne tourne UNE fois. */
export function runHitModifiers(ctx: HitModifierCtx): ToucheApresModifiers {
  const consequences: EntreeDuJournal[] = [];
  const fin = enchainer(ctx.get, ctx, (issue) => {
    consequences.push(...(issue.ecrire?.(ctx) ?? []));
    return issue.res;
  });
  if (fin.seuils) ctx.ouvrirSauvegarde(fin.seuils, fin.res);
  if (fin.destin) ctx.ouvrirLeDestin(fin.res);
  if (fin.absorption) ctx.ouvrirAbsorption(fin.absorption, fin.res);
  if (fin.amorti) garanti(ctx.ouvrirLeTestDAmorti, ctx.target.id, 'porte du Test d’amorti')(fin.amorti, fin.res);
  return { res: fin.res, suspendu: fin.suspendu, consequences };
}

/** LA PRÉVISION de la chaîne (#4574) : la touche que l'application rendra, et les tiers qui encaisseront, lus de l'état
 *  `etat` sans rien écrire ; `suspendu` quand un dé de sauvegarde reste à tirer, l'issue du mode de touche déjà posée. PUR. */
export function toucheAuJet(
  etat: LectureDeTouche['etat'], l: Omit<LectureDeTouche, 'etat'>,
): { res: AttackResult; suspendu: boolean; encaisses: { porteur: Combatant; pb: number }[] } {
  const encaisses: { porteur: Combatant; pb: number }[] = [];
  const fin = enchainer(() => etat, l, (issue) => {
    if (issue.encaisse) encaisses.push(issue.encaisse);
    return issue.res;
  });
  const mode = fin.suspendu && fin.res.hit ? modeDeLaTouche({ ...l, etat, res: fin.res })?.() : null;
  return { res: mode ? { ...fin.res, issue: mode.issue } : fin.res, suspendu: fin.suspendu, encaisses };
}

/** Modifiers posés (diagnostic / garde-fou de test). @internal */
export function hitModifiers(): readonly HitModifier[] {
  return modifiersPoses();
}

/** Pose sur le dormeur `target` la morsure que la salive de `attacker` lui cache, à la place de la précédente. MSRC 52 l.45 */
function mordreSansReveiller(attacker: Combatant, target: Combatant, salive: EffectSource, cat: Catalogue): Applique {
  const trait = garanti(entreeDe('traits', salive.id, cat), salive.id, 'Trait de la morsure');
  target.activeEffects = [...(target.activeEffects ?? []).filter((e) => e.morsureIndolore?.par !== attacker.id), {
    label: dataLabel(trait.label), bonus: 0, source: salive, morsureIndolore: { par: attacker.id },
    duration: { scale: 'rounds', left: valeurSansTirage(garanti(trait.capabilities?.wakelessBite, salive.id, 'durée de la morsure'), target, cat) },
  }];
  return [];
}

// ── Sauvegardes post-touche ────────────────────────────────────────────────────────────

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  modificateursDeTouche: [
    {
      // LDB 47 l.275 ; LDB 16 l.113 ; MSRC 10 l.157 ; la seule morsure de qui a la capacité `wakelessBite`, MSRC 52 l.45
      id: 'wake-sleeper',
      order: 5,
      toucher: ({ attacker, target, weapon, res, etat }) => {
        if (!res.hit || !isMagicallyAsleep(target)) return { res };
        const salive = weapon?.attackKind === 'morsure' ? traitALaCapacite(attacker, 'wakelessBite', catalogueDu(etat)) : undefined;
        if (salive) return { res, ecrire: ({ get }) => mordreSansReveiller(attacker, target, salive, get().catalogue) };
        return {
          res: { ...res, autoKill: false, incidents: [...(res.incidents ?? []), { genre: 'reveil' }] },
          ecrire: ({ get, set }) => reveiller(get, set, target, { par: 'attaque', auteur: attacker }),
        };
      },
    },
    {
      // SITE UNIQUE de la sauvegarde (Démoniaque LDB 85 l.98, Protection LDB 85 l.278, le Trait qu'un Dôme
      // octroie, LDB 47 l.408, l'objet porté, ADE II 21 l.366) : un seul collecteur d'Indices, quelle que soit la
      // provenance. Ce modifier ne ROULE RIEN (#1508) : il DÉCLARE ses seuils à la porte, qui pousse l'étape
      // de dé pour TOUT porteur (`pousserSauvegarde`) ; la touche revient ici avec sa sauvegarde
      // DÉCIDÉE (`res.sauvegarde`), et c'est ce champ qui interdit un second dé quand le même coup repasse
      // par les modificateurs après une autre fenêtre (Déviation Critique).
      id: 'ward-saves',
      order: 10,
      toucher: ({ etat, attacker, target, weapon, attaque, res, spell }) => {
        if (!estUnCoupRecu(res)) return { res };
        // Sauvegarde déjà tombée : on APPLIQUE son issue. « le coup est ignoré, même s'il s'agit d'un
        // critique » (LDB 85 l.98) — le dé, lui, se lit à sa rangée ou à sa trace (`unwitnessedTraceLines`).
        if (res.sauvegarde) return { res: res.sauvegarde.sauve ? toucheSauvee(res) : res };
        const cat = catalogueDu(etat);
        const source: SourceDeDegats = spell ? sourceDesDegatsDuSort(attacker, spell, cat)
          : { ...sourceDuCoup(weapon, attacker, cat), magique: attaque === 'magique' || vientDeMagie(target, { weapon, caster: attacker }, cat) };
        const seuils = [...(spell ? seuilsContreLeSort(target, spell, cat) : []), ...seuilsDeSauvegarde(etat.battle?.combatants ?? [], attacker, target, attaque, etat.scene, source, res.location ?? 'corps', cat)];
        // GRAPPE DÉPENDANTE : les seuils partent ENSEMBLE à la porte, qui n'en ouvre qu'UN à la fois — le
        // suivant n'existe que si le précédent a raté, aucun dé n'est minté d'avance.
        return seuils.length ? { res, seuils } : { res };
      },
    },
    {
      // Bouclier anti-flèches (LDB 47 — L11) : projectile ORGANIQUE entrant dans la zone → détruit,
      // « n'infligeant aucun Dégât à leur cible ». Le tir et la munition sont consommés normalement.
      // AVANT les sauvegardes : un projectile détruit en vol n'est pas un coup reçu (LDB 85 l.98), il n'y a
      // donc aucun dé de sauvegarde à jeter contre lui.
      id: 'arrow-ward',
      order: 8,
      toucher: ({ etat, attacker, target, weapon, attaque, res }) => {
        if (res.hit && attaque === 'distance' && weapon && wardedAgainst(etat.battle?.combatants ?? [], attacker, target, weapon, etat.scene, catalogueDu(etat))) {
          return { res: { ...res, woundsLost: 0, damage: 0, autoKill: false, sansPrise: 'bouclier-anti-fleches' } };
        }
        return { res };
      },
    },
    {
      // VDM 69 l.50 : le coup d'arme qui touche ; la touche revient ici amortie (`res.amortiParTest`).
      id: 'coup-amorti-par-test',
      order: 15,
      toucher: ({ etat, attacker, target, weapon, attaque, res }) => {
        if (res.amortiParTest || !toucheAvecPrise(res) || !weapon || attaque === 'magique' || res.autoKill || !res.damage) return { res };
        const cat = catalogueDu(etat);
        const amorti = amortiParTestDe(target, sourceDuCoup(weapon, attacker, cat), cat);
        return amorti ? { res, amorti } : { res };
      },
    },
    {
      // CRB 025 l.25 ; CRB 076 l.71 ; CRB 070 l.31 : la touche d'une attaque, Projectile magique compris, sur un porteur de Destin, au cœur qui offre `eviter` avant les
      // Dégâts, attend son choix ; niée, elle compte comme manquée (lecture #6166 du 2026-12-14). Après la sauvegarde
      // « 1d10 ≥ Indice », dé de l'attaque (CRB 115 l.378), avant Martyr et le mode de touche, qui écrivent.
      id: 'destin-avant-les-degats',
      order: 20,
      toucher: ({ etat, attacker, target, res }) => {
        if (!res.destin && !estUnCoupRecu(res)) return { res };
        const destin = destinAvantLesDegats(etat, target, res.destin);
        if (destin === 'offert') return { res, destin: true };
        if (destin === 'garde') return { res };
        const sort = 'cible' in res.issue ? res.issue.sort : undefined;
        return { res: { ...toucheSauvee(res), sansPrise: 'destin', advantageTo: null, issue: issueNiee(attacker, target, sort) } };
      },
    },
    {
      // ADE II 21 l.479 : la touche qui inflige des Blessures à la cible. Avant Martyr et le mode de touche, qui écrivent ;
      // l'objet ne se dépense que sur la touche qu'ils laissent passer.
      id: 'absorption-d-un-objet',
      order: 30,
      toucher: (l) => {
        const { etat, target, res } = l;
        if (res.absorption !== undefined || !toucheAvecPrise(res) || !res.woundsLost || res.autoKill || res.degatsTransferes) return { res };
        const cat = catalogueDu(etat);
        const absorption = absorptionDeLaCible(etat, target, cat);
        return absorption && !martyrGuardOf(etat, target, cat) && !modeDeLaTouche(l)?.() ? { res, absorption } : { res };
      },
    },
    {
      // LSS 42 l.65 : le premier coup qui inflige des Blessures à la cible ; l'amorti ne se consomme que sur la touche que
      // Martyr et le mode de touche laissent passer.
      id: 'premier-coup-amorti',
      order: 35,
      toucher: (l) => {
        const { etat, attacker, target, weapon, spell, res } = l;
        if (res.amorti !== undefined || !toucheAvecPrise(res) || !res.woundsLost || res.autoKill || res.degatsTransferes) return { res };
        const cat = catalogueDu(etat);
        const amorti = amortiDuPremierCoup(target, spell ? sourceDesDegatsDuSort(attacker, spell, cat) : sourceDuCoup(weapon, attacker, cat), cat);
        if (amorti === undefined || martyrGuardOf(etat, target, cat) || modeDeLaTouche(l)?.()) return { res };
        return { res: { ...res, amorti: ignoreLeBE(l, target, cat) ? 0 : amorti }, ecrire: () => consommerLAmorti(target) };
      },
    },
    {
      // Martyr : LDB 43 l.107 ; CRB 067 l.288 ; le Critique reste sur la cible (LDB 14 l.3, LDB 13 l.159).
      id: 'martyr',
      order: 40,
      toucher: ({ etat, attacker, target, weapon, res, spell }) => {
        const raw = res.damage ?? res.woundsLost;
        const cat = catalogueDu(etat);
        const martyr = toucheAvecPrise(res) && !res.degatsTransferes && raw ? martyrGuardOf(etat, target, cat) : null;
        if (!martyr || !raw) return { res };
        const { pretre: priest } = martyr;
        // LDB 13 l.159
        const lieu = res.location ?? 'corps';
        const amorti = ignoreLeBE({ weapon, attacker, res, spell }, priest, cat) ? 0 : martyr.ajoutAuBE;
        const taken = spell
          ? blessuresApresAbsorption(blessuresDuProjectile(attacker, priest, spell, raw, lieu, cat), { amorti })
          : woundsFromHit(weapon, priest, lieu, raw - amorti, -paIgnoresParLaTouche(priest, lieu, weapon, jetPourToucherDe(res), cat), 1, attacker, cat, 0, res.netSL);
        return {
          res: { ...res, woundsLost: 0, degatsTransferes: true, incidents: [...(res.incidents ?? []), { genre: 'martyr', pretre: nomDe(priest) }] },
          encaisse: { porteur: priest, pb: taken },
          ecrire: ({ get, set }) => {
            const consequences: Applique = [];
            crochetsDeBlessure(get, set).onPerteHorsCoup(priest, { blessures: taken, lieu, auteur: attacker.id, mitigation: null, ...(weapon ? { types: typesDeLArme(weapon, cat) } : {}) }, consequences);
            return consequences;
          },
        };
      },
    },
    {
      // Le mode de touche armé (`Combatant.modeDeTouche`) : la Melee Attack qui le porte (`modeDeLaTouche`) le
      // consomme, réussie ou non ; touchée, elle renonce à ses Dégâts pour l'effet du mode, le Coup Critique demeurant
      // (#1595 c.6221792068 Q2 ; CRB 036 l.74). LDB 62 l.270-272 ; CRB 021 l.63 ; CRB 021 l.592 ; CRB 021 l.191, l.195
      id: 'mode-de-touche',
      order: 50,
      toucher: (l) => {
        const effet = modeDeLaTouche(l);
        if (!effet) return { res: l.res };
        const consommer = (): void => { l.attacker.modeDeTouche = undefined; };
        const joue = l.res.hit ? effet() : null;
        if (!joue) return { res: l.res, ecrire: () => { consommer(); return []; } };
        return {
          res: { ...l.res, woundsLost: 0, damage: 0, issue: joue.issue, ...(joue.suite ? { suiteDuMode: joue.suite } : {}) },
          ecrire: (ctx) => { consommer(); return joue.ecrire(ctx); },
        };
      },
    },
    {
      // DSLF 024 l.11 : les Blessures reçues d'un adversaire plus fort, rendues à la touche qui le blesse, une fois connu
      // qui l'encaisse et ce que le mode de touche en laisse.
      id: 'blessures-rendues',
      order: 60,
      toucher: ({ attacker, target, res }) => {
        if (res.report !== undefined || !toucheAvecPrise(res) || !res.woundsLost || res.degatsTransferes) return { res };
        const report = blessuresARendre(attacker, target.id);
        return report ? { res: { ...res, report }, ecrire: () => rendreLesBlessures(attacker, target.id).map((libelle) =>
          entreeDeFait(attacker, { genre: 'effet', cible: attacker.id, camp: campOf(attacker), op: { op: 'reportDesBlessures' }, valeur: -1 }, { libelle: dataLabel(libelle) })) } : { res };
      },
    },
  ],
} satisfies FragmentDeTables;
