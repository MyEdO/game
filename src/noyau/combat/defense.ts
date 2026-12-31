import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { sansLesDR } from '../../engine/drDeLEchange';
import { voileDuLieu } from '../meteoDuLieu';
import { nomDe } from '../../engine/nom';
import type { Jeu, BattleState, ShootingStanceKey } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type { AttaqueJetee, AttaqueDue } from '../pendings/attaque';
import type { PendingBladeTrap } from '../pendings/incident';
import type { DefenseDue } from '../pendings/defense';
import type { SuiteDeCoup } from '../pendings/coup';
import type { Combatant, Weapon } from '../../engine/types';
import { t as tr } from '../../i18n';
import {
  DEFENSE_LABEL,
  bestRangedDefense,
  composeAttack,
  crowdMod,
  defenseTargetMods,
  frozenDifficulty,
  hydrateAttackTR,
  rangedDefenseModes,
  testeSubstitue,
} from '../../engine/combat';
import type { AttackResult, RollBreakdown, LignesDeDefense } from '../../engine/combat';
import { reachTiles } from '../../engine/engagement';
import { spendableAdvantage } from './advantagePool';
import { bouclierDuBinomeEnJeu } from './surnombre';
import { hasBladeTrap } from '../../engine/qualities/dispatch';
import { effectSourcesOf } from '../triggeredEffects';
import { choixAverti, enfreint } from '../infraction';
import { cibleMesuree, type TestResult } from '../../engine/tests';
import { isInanimate } from '../../engine/structures';
import { auContactDeLaSerie, inBattleId, porteurParId } from '../monde/combatants';
import { defautInterne } from '../../lib/defautInterne';
import { garanti } from '../../lib/garanti';
import type { QualityCapabilities } from '../../data/schemas/defs/objets/qualities';
import { choisitSaPostureDeTir } from '../../engine/relations';
import { objetSourceDeLArme } from '../../engine/weaponLoad';
import { objetTenu } from '../../engine/items/gabarit';
import { mainLibrePour } from '../../engine/items/reception';
import { isOutOfAction, cannotDefend } from '../../engine/conditions';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { catalogueDu } from '../../engine/catalogueDu';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import type { Scene } from '../monde/scene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import type { Echelle } from '../../geometry/grid';
import { mountMovement } from '../mount';
import { vehiculeDeBord, motifDeSeparation } from '../monde/shipPostes';
import { defenseDuPilote } from '../airVoyageFlow';
import { quiDefend } from '../conduiteDeCoque';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { defenseSurfaced } from '../netOwnership';
import { payeurHumain } from '../relanceImposee';
import { tenuParUnHumain } from '../sieges';
import { defenseDeMelee, feinteOfferte } from '../combatManeuvers';
import { displayStep, idDansLaSequence, libelleDuTeste, monoStep, openSequence, pushChoice } from '../rollSeam';
import type { ChoiceSpec } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import { entreeDeGeste } from '../../engine/journal';
import type { RaisonDuRefus } from '../../engine/journal';
import { recapDe } from '../recapLine';
import { faitsDeLaSaisie } from './crochets';
import { suspendreLeCritique, instantaneAvantLeCoup } from './critique';
import type { JeuAvecCatalogue } from './arme';
import { distanceDeLAttaque, attackEnv } from './environnement';
import type { resolveAttack } from './resolution';
import { crowdEligible, engagesDuTirDansLaMelee, attackWeaponOf } from './arme';
import { ligneDeDefense } from './apercu';
import { defenseSubOf, etapeDeLaDefense, parryWeaponOf, testeDeLaDefense } from './oppositionDuCoup';
import { etapeEnAttente, reposerLaCourante } from '../cascade';
import { chargeDuCoup } from '../etapeDAttaque';

/**
 * UN COUP EST-IL EN COURS ? (#1852) — l'attaque ou la défense qu'une étape joue (`etapeEnAttente`), lue par la couture des
 * coups (`porterLeCoup`), par le geste du balayage et par les FILES de frappes (`resolveFreeAttacks`,
 * `poursuivreLesFrappes`, l'après-coup). LDB 85 l.41-43 : une attaque gratuite est un Test d'attaque COMPLET, donc résolue
 * entièrement — fenêtres de l'attaquant et du défenseur comprises — avant que la suivante soit déclarée. Une file qui
 * le lit s'ARRÊTE sans rien consommer : sa frappe est reprise à la fermeture.
 */
export function coupEnCours(s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>): boolean {
  return etapeEnAttente(s, (st) => !!(st.meta?.coup || st.meta?.defense)) != null;
}

/** Un coup autre que celui de `attackerId` sur `targetId`, dont l'étape se ferme, tient-il la main ? LDB 85 l.41-43 */
export const autreCoupEnCours = (s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>, { attackerId, targetId }: { attackerId: string; targetId: string }): boolean =>
  etapeEnAttente(s, ({ meta }) => (!!meta?.coup && !(meta.coup.attackerId === attackerId && meta.coup.targetId === targetId))
    || (!!meta?.defense && !(meta.defense.attackerId === attackerId && meta.defense.defenderId === targetId))) != null;

/** L'étape de choix Piéger ou Critique d'une parade Piège-lame, avec ses lignes de portée et d'issue : le flux de la mêlée
 *  et l'outillage de recette la poussent (`pushChoice`). Sous `arrachement`, chaque option dit aussi si le défenseur saisit
 *  la lame (offert quand `saisie`) et s'il tente de la briser. Le défaut est le choix de l'IA : piéger, saisir si elle le
 *  peut, tenter la brisure ; le geste du Critique en parade, lame à portée. LDB 62 l.276-278 ; CRB 086 l.270-272 */
export function choixPiegeLame(
  pbt: PendingBladeTrap, defenseur: Combatant, attaquant: Combatant, parade: Weapon, regime: NonNullable<QualityCapabilities['piegeALame']>, saisie: boolean,
): ChoiceSpec {
  const arrachement = regime === 'arrachement';
  const pieger = arrachement
    ? [
      ...(saisie ? [{ key: 'saisirEtBriser', label: tr('opt.saisirEtBriserLaLame') }, { key: 'saisir', label: tr('opt.saisirLaLame') }] : []),
      { key: 'briser', label: tr('opt.piegerEtBriserLaLame') }, { key: 'piege', label: tr('opt.piegerLame') },
    ]
    : [{ key: 'piege', label: tr('opt.piegerLame') }];
  return {
    id: `cons-piege-a-lame-${pbt.defenderId}`, kind: 'piegeALame', actorId: pbt.defenderId, icon: 'objet/arme',
    label: tr('step.paradePiegerLame'),
    options: [...pieger, { key: 'critique', label: tr('opt.coupCritique') }],
    defaultChoice: pieger[0].key, piegeLame: pbt, meta: { differeLaSuite: true },
    outcome: recapDe([entreeDeGeste({ id: defenseur.id, nom: nomDe(defenseur) }, {
      verbe: 'placerUnCritique', cible: { id: attaquant.id, nom: nomDe(attaquant) }, circonstance: 'enDefense', piege: { parade: objetTenu(parade), lame: objetTenu(pbt.weapon) },
    })]),
  };
}

/** Pousse le choix Piéger/Critique (`choixPiegeLame`) et y suspend le Coup Critique sur l'attaquant, avec l'attaquant
 *  d'avant le coup. Sous `arrachement`, la saisie au vol est offerte au défenseur qui porte un effet `onSaisieEnLAir`, a
 *  du Momentum à dépenser et une main libre qui peut tenir la lame. LDB 62 l.276 ; LDB 17 l.32 ; CRB 086 l.272 ;
 *  CRB 021 l.195 */
export function proposerLePiegeALame(get: Get, set: SetFn, pbt: PendingBladeTrap, defenseur: Combatant, attaquant: Combatant, parade: Weapon): void {
  const etat = get();
  const cat = etat.catalogue;
  const regime = garanti(hasBladeTrap(parade, cat), parade.uid, 'régime de la parade Piège-lame');
  const objet = objetSourceDeLArme(attaquant, pbt.weapon);
  const saisie = regime === 'arrachement' && spendableAdvantage(etat.battle, defenseur) > 0 && !!objet && !!mainLibrePour(defenseur, objet, cat)
    && effectSourcesOf(defenseur, objetDuNarratif(etat.campaignNarratif, cat), undefined, cat).some((src) => src.effects.some((e) => e.trigger === 'onSaisieEnLAir'));
  const faits = faitsDeLaSaisie(defenseur, attaquant, pbt.weapon, cat);
  const offerte = saisie && (tenuParUnHumain(etat, defenseur.id) || !enfreint(defenseur, faits, etat.gameTime, cat));
  const base = choixPiegeLame(pbt, defenseur, attaquant, parade, regime, offerte);
  const choix = { ...base, ...choixAverti(etat, defenseur, { options: [...base.options], defaultChoice: garanti(base.defaultChoice, base.id, 'défaut du Piège-lame') }, ['saisirEtBriser', 'saisir'], faits, 'briser', cat) };
  pushChoice(set, choix);
  suspendreLeCritique(set, choix.id, attaquant.id, instantaneAvantLeCoup(attaquant));
}

/** Les modes de défense de `target` contre le tir de `attacker` à `distanceTiles` cases, qui que tienne `target` ; vide
 *  quand aucune défense n'est due. Le SEUL prédicat de l'ouverture (`verdictDeDefenseReactive`, `surfacedDefensePending`) et du
 *  hasard qui l'attend (`tirAuHasard`). LDB 14 l.40, l.44, l.114 ; LDB 62 l.294 */
export function modesDeDefenseDus(s: JeuAvecCatalogue, attacker: Combatant, target: Combatant, weapon: Weapon, distanceTiles?: number): ReturnType<typeof rangedDefenseModes> {
  if (etapeDeLaDefense(s) || isInanimate(target)) return [];
  const cat = catalogueDu(s);
  return rangedDefenseModes(objetDuNarratif(s.campaignNarratif, cat), attacker, target, weapon, distanceTiles ?? distanceDeLAttaque(s, attacker, target, weapon, cat), true, sceneMetresPerTile(s.scene), bouclierDuBinomeEnJeu(s, target, cat), cat);
}

/** REFUS d'ouverture : un producteur déclare une frappe par-dessus un coup vivant (`coupEnCours`). DEV = throw
 *  (le producteur fautif se voit au premier passage) ; PROD = journal. CE QUI EST GARANTI : la frappe
 *  n'est jamais résolue SANS ses fenêtres (LDB 85 l.41-43), et le `true` rendu empêche
 *  l'appelant de retomber sur la résolution instantanée. CE QUI NE L'EST PAS : cette frappe-là est
 *  ABANDONNÉE — aucun producteur ne la remet en file ; la file de frappes du tour est #1858. */
export function refuserLeCoup(attacker: Combatant, target: Combatant): boolean {
  defautInterne(`[combat] coup déjà en cours : ${attacker.label} déclare une frappe sur ${target.label} `
    + 'avant que la précédente soit résolue — la frappe est refusée.');
  return true;
}

/** Le libellé du Test qu'une défense oppose : sa réaction, ou la Compétence substituée. LDB 13 l.123 ; LDB 09 l.207, l.287 */
export const libelleDeLaDefense = (p: Pick<DefenseDue, 'mode' | 'competenceSubstituee' | 'defenderId'>, cat: Catalogue): string =>
  (p.mode === 'substituee' ? libelleDuTeste(testeSubstitue(garanti(p.competenceSubstituee, p.defenderId, 'Compétence substituée')), cat) : DEFENSE_LABEL[p.mode]);

/** L'étape qui joue la défense `due` : le Test de sa réaction, ou, sans dé à jeter (renoncement, coup que rien n'oppose), le
 *  coup à valider ; son enjeu, celui de la manœuvre que joue le coup (`chargeDuCoup`), sinon celui de la défense. Le journal dit le
 *  jet avec le coup (`jetAuCoup`). LDB 13 l.118, l.123 ; CRB 036 l.187 */
function etapeDeDefense(get: Get, due: DefenseDue, id = idDansLaSequence(get, 'defense-jet', 'combat')): BuiltCascadeStep | undefined {
  const s = get();
  const cat = s.catalogue;
  const commun = { id, kind: 'jetDeDefense', label: tr('step.defense'), icon: 'action/se-defendre', meta: { defense: due, jetAuCoup: true, differeLaSuite: true } } as const;
  if (due.renonce || due.sansOpposition) return displayStep({ ...commun, actorId: due.defenderId });
  const actor = garanti(porteurParId(s, due.defenderId), due.defenderId, 'défenseur');
  const [parryWeapon, sub] = [parryWeaponOf(actor, due, cat), defenseSubOf(s, actor, due)];
  const { attackerId, defenderId: targetId, location, suite } = due;
  const { stake = stakeRef('flux', 'defense-opposee', undefined, cat) } = chargeDuCoup(suite.mode === 'pilotee' ? suite.pa : { attackerId, targetId, location, result: null, suite: suite.coup }, cat);
  const defCompo = composeAttack(defenseTargetMods(actor, due.mode, due.defenseEnv, parryWeapon, due.weapon, cat, sub), cat);
  return monoStep({
    ...commun, meta: { ...commun.meta, defense: { ...due, defCompo } }, actor, enDefense: true, ...(due.mode === 'parade' ? { arme: parryWeapon } : {}), difficulty: 'intermediaire', rollLabel: libelleDeLaDefense(due, cat), stake,
    montee: ligneDeDefense(actor, { mode: due.mode, parryWeapon, vsWeapon: due.weapon, defenseEnv: due.defenseEnv, sub }, cat),
    teste: testeDeLaDefense(actor, due, cat),
  }, cat);
}

/** L'étape de défense `step`, son jet tombé au détail `jete`, avec les modificateurs qu'il a comptés. LDB 12 l.40 */
function dejaJetee(step: BuiltCascadeStep, jete: RollBreakdown): BuiltCascadeStep {
  const { roll, sl, success, modsDR } = jete;
  const defense = garanti(step.meta?.defense, step.id, 'défense de l’étape');
  return { ...step, result: { roll, sl, success, ...cibleMesuree(jete) }, modsDR, meta: { ...step.meta, defense: { ...defense, defCompo: frozenDifficulty(jete) } } };
}

/** Ouvre l'étape de la défense `due`, son jet déjà posé quand `jete` en porte le détail ; faux quand la porte la refuse : le coup se
 *  résout sans elle. */
function ouvrirLaDefense(get: Get, set: SetFn, due: DefenseDue, jete?: RollBreakdown): boolean {
  const step = etapeDeDefense(get, due);
  if (!step) return false;
  openSequence(get, set, { title: tr('step.defense'), icon: 'action/se-defendre', purpose: 'combat', steps: [jete ? dejaJetee(step, jete) : step] });
  return true;
}

/** L'étape courante se refait pour la défense `due` (`reposerLaCourante`). */
export function reglerLaDefense(get: Get, set: SetFn, due: DefenseDue): void {
  const etape = garanti(etapeDeLaDefense(get()) ?? undefined, due.defenderId, 'défense à régler');
  const refaite = etapeDeDefense(get, due, etape.id);
  if (refaite) reposerLaCourante(get, set, refaite);
}

/** Pourquoi la fenêtre de Défense réactive ne s'ouvre pas (`maybeOpenDefense`) ; `null` : elle s'ouvre. */
type RefusDeDefenseReactive = 'defense-en-cours' | 'bord-ferme' | 'non-surfacee' | 'tir-non-opposable' | 'sans-arme-de-coup' | 'hors-allonge' | 'ne-peut-se-defendre';

/** Le verdict de la fenêtre de Défense réactive : son refus, ou son ouverture avec, contre un tir, les modes
 *  de défense que la fenêtre offrira. */
function verdictDeDefenseReactive(s: JeuAvecCatalogue, attacker: Combatant, target: Combatant, weapon: Weapon | undefined):
  { refus: RefusDeDefenseReactive } | { refus: null; tir?: { distanceTiles: number; modes: ReturnType<typeof rangedDefenseModes> } } {
  if (etapeDeLaDefense(s)) return { refus: 'defense-en-cours' };
  const cat = catalogueDu(s);
  const jeteur = (weapon?.type === 'melee' ? quiDefend(s, attacker, target) : undefined) ?? target;
  if (!defenseSurfaced(s, jeteur)) return { refus: 'non-surfacee' };
  if (s.battle && motifDeSeparation(s.battle.combatants, attacker, target, cat, weapon?.uid)) return { refus: 'bord-ferme' };
  // TIR : LDB 62 l.294 ; LDB 14 l.40 ; LDB 14 l.44. LoS acquise : l'IA ne tire que si elle voit (doAttack).
  if (weapon?.type === 'distance') {
    const distanceTiles = distanceDeLAttaque(s, attacker, target, weapon, cat);
    const modes = modesDeDefenseDus(s, attacker, target, weapon, distanceTiles);
    return modes.length ? { refus: null, tir: { distanceTiles, modes } } : { refus: 'tir-non-opposable' };
  }
  if (weapon?.type !== 'melee') return { refus: 'sans-arme-de-coup' };
  if (!auContactDeLaSerie(s, attacker, target) && distanceDeLAttaque(s, attacker, target, weapon, cat) > reachTiles(weapon, echelleDe(s.scene))) return { refus: 'hors-allonge' };
  if (cannotDefend(jeteur, cat) || isInanimate(jeteur)) return { refus: 'ne-peut-se-defendre' }; // LDB 16 l.135
  return { refus: null };
}

/** La raison qui ferme la fenêtre de Défense réactive de `target` contre `weapon`, ou `null`. Lue par
 *  l'outillage de recette qui nomme son refus ; `maybeOpenDefense` lit le verdict entier. */
export function refusDeDefenseReactive(s: JeuAvecCatalogue, attacker: Combatant, target: Combatant, weapon: Weapon | undefined): RefusDeDefenseReactive | null {
  return verdictDeDefenseReactive(s, attacker, target, weapon).refus;
}

/** Le jet d'attaquant DÉJÀ tiré, figé pour la fenêtre de Défense : le Test et la Difficulté qui a fait sa
 *  cible. Lu par les deux interpositions qui reçoivent un coup résolu (`openSurfacedDefense`, `maybeOpenDefense`). */
function jetFige(detail: RollBreakdown, cat: Catalogue): { atk: TestResult; atkCompo: ReturnType<typeof frozenDifficulty> } {
  return { atk: hydrateAttackTR(detail, cat), atkCompo: frozenDifficulty(detail) };
}

/** Le coup `r` de `attacker` sur `target`, jeté sans Défense réactive, montré dans la fenêtre de Défense, son issue posée, quand un
 *  siège humain peut en faire relancer l'attaque (`payeurHumain`). Un résultat choisi (`cible-sans-defense`) n'en ouvre pas. Rend
 *  `true` quand la fenêtre s'ouvre. LDB 48 l.195 */
export function ouvrirLaRelanceDuCoup(get: Get, set: SetFn, attacker: Combatant, target: Combatant, r: NonNullable<ReturnType<typeof resolveAttack>>, suite: SuiteDeCoup, tirImmobile?: boolean): boolean {
  const { catalogue: cat } = get();
  const { res, weapon } = r;
  const { attackerDetail: ad, defenderDetail: dd } = res;
  if (!ad || !payeurHumain(get(), attacker.id) || (cannotDefend(target, cat) && !!entreeDe('regles', 'cible-sans-defense', cat)?.resultatChoisi)) return false;
  const due: DefenseDue = {
    attackerId: attacker.id, defenderId: target.id, weapon, location: null, ...jetFige(ad, cat), env: attackEnv(get, attacker, target, weapon, { tirImmobile }).env, defenseEnv: r.defenseEnv,
    ...(res.dmgProxy ? { dmgProxy: res.dmgProxy } : {}), ...(res.critLocation ? { critLocation: res.critLocation } : {}),
    ...(weapon.type === 'distance' ? { distanceTiles: distanceDeLAttaque(get(), attacker, target, weapon, cat) } : {}),
    mode: dd?.mode ?? 'parade', ...(res.parryWeapon?.uid ? { parryWeaponUid: res.parryWeapon.uid } : {}), ...(dd ? {} : { sansOpposition: true }),
    suite: { mode: 'machine', coup: suite },
  };
  return ouvrirLaDefense(get, set, due, dd && sansLesDR(dd, cat));
}

/** Qui se défend à la fenêtre d'un coup de mêlée sur `cible`, et comment : `defenseur` à la place de son véhicule
 *  (`quiDefend`), sinon la cible (`defenseDeMelee`). DPG 28 l.23 ; EW 19 l.116 */
export function defenseDeLaFenetre(
  s: JeuAvecCatalogue, attaquant: Combatant, defenseur: Combatant, cible: Combatant, feinte: RefDesignee | undefined,
): Pick<DefenseDue, 'defenderId' | 'cibleId'> & ReturnType<typeof defenseDeMelee> {
  if (defenseur.id === cible.id) return { defenderId: cible.id, ...defenseDeMelee(cible, feinte, catalogueDu(s), s.battle?.combatants ?? [], attaquant) };
  return { defenderId: defenseur.id, cibleId: cible.id, mode: 'substituee', competenceSubstituee: defenseDuPilote(s, defenseur, cible).competence };
}

/** Ouvre la fenêtre de défense réactive quand rien ne la ferme (`verdictDeDefenseReactive` — le pilote de
 *  l'attaquant n'entre PAS dans la condition). Fige le jet d'attaque et suspend le tour de l'attaquant. Retourne true si la fenêtre s'est
 *  ouverte. Chemin d'attaque INSTANTANÉE (IA, attaques gratuites) ; le chemin d'attaque PILOTÉE (modale
 *  d'attaque) interpose sa défense à l'application, cf. `openSurfacedDefense`. `weapon` : l'arme du coup, la MÊME que
 *  l'appelant passe à `resolveAttack` ; `resolu` : ce que ce jet a rendu, dont la fenêtre fige la ligne de l'attaquant
 *  (`jetFige`). */
export function maybeOpenDefense(
  get: Get,
  set: SetFn,
  attacker: Combatant,
  target: Combatant,
  weapon: Weapon,
  resolu: { res: AttackResult; defenseEnv: LignesDeDefense },
  suite: SuiteDeCoup,
  feinte?: RefDesignee, // CRB 021 l.262
  tirImmobile?: boolean, // LDB 14 l.70
): boolean {
  const verdict = verdictDeDefenseReactive(get(), attacker, target, weapon);
  if (verdict.refus === 'defense-en-cours') return refuserLeCoup(attacker, target);
  if (verdict.refus || !resolu.res.attackerDetail) return false;
  const { env } = attackEnv(get, attacker, target, weapon, { tirImmobile });
  const base = {
    attackerId: attacker.id, defenderId: target.id, weapon, location: null, ...jetFige(resolu.res.attackerDetail, get().catalogue), defenseEnv: resolu.defenseEnv,
    env, suite: { mode: 'machine' as const, coup: suite },
  };
  if (verdict.tir) {
    const resolveTrapping = objetDuNarratif(get().campaignNarratif, get().catalogue);
    const { modes, distanceTiles: dist } = verdict.tir;
    const mpt = sceneMetresPerTile(get().scene);
    const best = bestRangedDefense(resolveTrapping, attacker, target, weapon, dist, true, mpt, bouclierDuBinomeEnJeu(get(), target, get().catalogue), get().catalogue);
    return ouvrirLaDefense(get, set, { ...base, mode: best?.mode ?? modes[0], parryWeaponUid: best?.parryWeapon?.uid, modes, distanceTiles: dist });
  }
  const { dmgProxy } = resolu.res;
  const defenseur = quiDefend(get(), attacker, target) ?? target;
  return ouvrirLaDefense(get, set, { ...base, ...(dmgProxy ? { dmgProxy } : {}), ...defenseDeLaFenetre(get(), attacker, defenseur, target, feinte) });
}

/**
 * Une fenêtre de Défense va-t-elle s'interposer entre CE jet d'attaque figé et son application ?
 * Test PUR (aucun `set`, aucun jet) — SOURCE UNIQUE consommée par `openSurfacedDefense` (qui ouvre la
 * fenêtre) ET par la modale d'attaque (qui doit taire le verdict d'une résolution `defense:'aucune'`
 * contre PERSONNE, #1004). Deux dérivations séparées divergeraient au premier changement de garde.
 *
 * Gardes : jet d'attaquant posé, sans jet de défense au résultat, qui que tienne le défenseur (celle qu'aucun siège ne
 * tient se joue d'office) ; défenseur capable de défendre (`cannotDefend`) et animé ;
 * coup que nul n'oppose (CRB 086 l.246), tir dans le tas (LDB 14 l.104) et pilonnage de zone
 * (AA 78 l.33/35) n'ouvrent aucune fenêtre ;
 * gardes RAW de mode (portée de mêlée Allonge comprise —
 * RAW-3 ; `rangedDefenseModes` : un tir sans mode reste NON OPPOSÉ, LDB 13 l.125).
 *
 * L'ARME employée se résout par `attackWeaponOf` (#1026) chez TOUS les appelants : une arme lue
 * autrement ferait diverger ce prédicat de la fenêtre réellement ouverte.
 */
export function surfacedDefensePending(s: JeuAvecCatalogue, attacker: Combatant, target: Combatant, weapon: Weapon, pa: AttaqueDue): boolean {
  if (pa.defended || !pa.result?.attackerDetail || pa.result.defenderDetail) return false;
  if (pa.siege || pa.sansOpposition || pa.dansLeTas) return false;
  if (weapon.type === 'distance') return modesDeDefenseDus(s, attacker, target, weapon, pa.distanceTiles).length > 0;
  const cat = catalogueDu(s);
  const jeteur = (weapon.type === 'melee' ? quiDefend(s, attacker, target) : undefined) ?? target;
  if (cannotDefend(jeteur, cat) || isInanimate(jeteur)) return false;
  return weapon.type === 'melee' && (auContactDeLaSerie(s, attacker, target) || distanceDeLAttaque(s, attacker, target, weapon, cat) <= reachTiles(weapon, echelleDe(s.scene)));
}

/**
 * INTERPOSITION de la défense sur le chemin d'attaque PILOTÉE (`coupAuJet.resoudreLeCoup`) : le jet d'attaquant est
 * FIGÉ et FINAL (Chance/Pacte/Résilience déjà joués), le défenseur joue MAINTENANT sa défense dans
 * SA fenêtre. Gardes = `surfacedDefensePending` (source unique, partagée avec l'affichage). `pa` voyage sur la
 * défense due : l'étape le rend à la résolution du coup (`coupAuJet.resoudreLeCoup`) avec le
 * résultat OPPOSÉ, de sorte que le chemin d'application de l'attaque reste UNIQUE. Retourne true si la fenêtre s'est ouverte.
 */
export function openSurfacedDefense(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, pa: AttaqueJetee): boolean {
  if (!surfacedDefensePending(get(), attacker, target, weapon, pa)) return false;
  // Contexte d'OPPOSITION transporté À L'IDENTIQUE de l'appel inline (`resolveAttack`) : `env` (breakdown
  // d'attaque), « Retenir ses coups » (AA 45 l.37-39) et le proxy des Dégâts du jet figé — sans
  // eux, la même attaque donnerait des Dégâts différents selon qu'elle traverse ou non la fenêtre.
  const { env } = attackEnv(get, attacker, target, weapon);
  const { dmgProxy } = pa.result;
  const defenseur = weapon.type === 'melee' ? quiDefend(get(), attacker, target) ?? target : target;
  const base = {
    attackerId: attacker.id, defenderId: target.id, weapon, location: pa.localisationAuPalier ?? pa.location, ...jetFige(pa.result.attackerDetail!, get().catalogue),
    env, defenseEnv: pa.defenseEnv,
    ...(dmgProxy ? { dmgProxy } : {}),
    ...(pa.result.critLocation ? { critLocation: pa.result.critLocation } : {}),
    suite: { mode: 'pilotee' as const, pa },
  };
  if (weapon.type === 'distance') {
    const s = get();
    const mpt = sceneMetresPerTile(s.scene);
    const dist = pa.distanceTiles ?? distanceDeLAttaque(s, attacker, target, weapon, get().catalogue);
    const binome = bouclierDuBinomeEnJeu(s, target, get().catalogue);
    const resolveTrapping = objetDuNarratif(s.campaignNarratif, get().catalogue);
    const modes = modesDeDefenseDus(s, attacker, target, weapon, dist);
    const best = bestRangedDefense(resolveTrapping, attacker, target, weapon, dist, true, mpt, binome, get().catalogue);
    return ouvrirLaDefense(get, set, { ...base, mode: best?.mode ?? modes[0], parryWeaponUid: best?.parryWeapon?.uid, modes, distanceTiles: dist });
  }
  return ouvrirLaDefense(get, set, { ...base, ...defenseDeLaFenetre(get(), attacker, defenseur, target, pa.feinte ? feinteOfferte(get().battle, attacker, target, get().catalogue) : undefined) });
}

/** Le TIR IMMOBILE est-il armable ? Renvoie la RAISON du refus, `null` si armable.
 * PRÉDICAT UNIQUE de la posture (`LDB 14 l.70`) — TROIS lecteurs, aucun recodage : le gate du registre
 * d'actions (case de console), le store (`basculerLaPosture`) et la fenêtre de jet
 * (`noyau/fenetreDAttaque`). Il dit exactement ce que `attackEnv` mesure : seul un HÉROS a le choix (l'IA
 * encaisse le −10 dès qu'elle a bougé, elle n'arbitre rien), et une fois le Mouvement du Tour entamé —
 * ou sans Mouvement à céder — la posture n'annule plus rien. Sous `avantLeTir` (fiche `tir-en-mouvement`), bouger après
 * le tir ne coûte rien : elle est sans objet (CRB 036 l.161).
 * `weapon` = l'arme d'UN tir précis (fenêtre de jet) ; absente, la question est celle de l'ARSENAL
 * (la console arme la posture avant toute cible). */
export function heldGroundStanceBlock(battle: BattleState, c: Combatant, echelle: Echelle, weapon?: Weapon, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (!choisitSaPostureDeTir(c)) return { motif: 'stanceHeroOnlyHold' };
  const tir = weapon ? weapon.type === 'distance' : c.weapons.some((w) => w.type === 'distance');
  if (!tir) return { motif: weapon ? 'stanceNotAShot' : 'noRangedWeapon' };
  if (entreeDe('regles', 'tir-en-mouvement', cat)?.avantLeTir) return { motif: 'stanceSansObjet' };
  if (battle.movementUsed > 0) return { motif: 'movementStarted' };
  if (vehiculeDeBord(battle.combatants, c) || mountMovement(battle, c, echelle, cat) <= 0) return { motif: 'stanceNoMovementToYield' };
  return null;
}

/** « TIRER DANS LE TAS » est-il armable ? Même contrat de retour que `heldGroundStanceBlock`. Une posture du tireur,
 * armable face à une cible dont le groupe atteint un seuil de `crowdMod`, ou dont le tir serait dans la mêlée
 * (`engagesDuTirDansLaMelee` non vide). `target` absente = question de contexte (la console arme avant toute cible) :
 * une telle cible suffit. LDB 14 l.104 ; LDB 14 l.114 ; CRB 036 l.199 ; CRB 036 l.205 */
export function intoCrowdStanceBlock(scene: Scene | null, battle: BattleState, c: Combatant, weapon: Weapon | undefined = undefined, target: Combatant | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (!choisitSaPostureDeTir(c)) return { motif: 'stanceHeroOnlyCrowd' };
  const tir = weapon ? weapon.type === 'distance' : c.weapons.some((w) => w.type === 'distance');
  if (!tir) return { motif: weapon ? 'stanceNotAShot' : 'noRangedWeapon' };
  const serre = (t: Combatant) => !!crowdMod(crowdEligible(scene, battle, c, t, cat).length, cat) || engagesDuTirDansLaMelee(battle, c, t, cat).length > 0;
  const groupe = target
    ? serre(target)
    : battle.combatants.some((t) => t.id !== c.id && !isOutOfAction(t, cat) && !!t.pos && serre(t));
  if (!groupe) return { motif: 'stanceNoCrowd' };
  return null;
}

/** Les postures de tir, par champ armé : UNE table, un seul contrat de prédicat. Le store, le gate du
 *  registre et la fenêtre de jet la lisent — aucune posture ne peut naître sans son prédicat. */
export const STANCE_BLOCK: Record<ShootingStanceKey, typeof intoCrowdStanceBlock> = {
  tirImmobile: (scene, battle, c, weapon, _cible, cat) => heldGroundStanceBlock(battle, c, echelleDe(scene), weapon, cat),
  dansLeTas: intoCrowdStanceBlock,
};

/** Verse les POSTURES PRÉ-ARMÉES de l'attaquant (`battle.stances`, spec HUD §1a G5) dans le
 *  `AttaqueDue` en construction. Un champ DÉJÀ porté par l'appelant prime — le Tir rapide
 *  d'interruption arme son `tirImmobile` d'office (`gestes/attaque.ts`), la posture ne le contredit pas.
 *  Chaque posture est ÉVALUÉE SUR CE COUP (arme réelle `attackWeaponOf` + cible réelle) : une attaque
 *  de MÊLÉE ne porte jamais `tirImmobile`/`dansLeTas` — le champ y mentirait, et rien ne le lirait. */
export function withArmedStance(get: Get, pa: AttaqueDue): AttaqueDue {
  const { battle, campaignNarratif, scene, catalogue: cat } = get();
  const attacker = battle ? inBattleId(battle, pa.attackerId) : null;
  const target = battle ? inBattleId(battle, pa.targetId) : null;
  const armee = battle?.stances?.[pa.attackerId];
  if (!battle || !attacker || !target || !armee) return pa;
  const weapon = attackWeaponOf(objetDuNarratif(campaignNarratif, cat), scene, battle, attacker, target, pa, cat, voileDuLieu(get(), attacker));
  let out = pa;
  for (const key of Object.keys(STANCE_BLOCK) as ShootingStanceKey[]) {
    if (!armee[key] || pa[key] !== undefined) continue;
    if (STANCE_BLOCK[key](scene, battle, attacker, weapon, target, cat)) continue; // posture périmée / sans objet pour CE coup
    out = { ...out, [key]: true };
  }
  return out;
}
