/** La bataille gagnée ou quittée : vaincus, butin et report. */
import { rendreLesGensDuBord } from '../gensDuBordEnBataille';
import { usurerLesStructures } from '../monde/scene';
import { EFFET_BETE_EN_FUITE } from '../../engine/effetsActifs';
import { nomDe } from '../../engine/nom';
import { nomDejaVu, porteurEnVue } from '../visionDuGroupe';
import type { Jeu } from '../etat';
import type { BattleState } from '../etatDeBataille';
import type { Get, Set as SetFn } from '../flowTypes';
import type { PendingVictory, Perte, PertesDesCamps } from '../pendings/echeances';
import type { LootGear } from '../pendings/butin';
import type { Combatant } from '../../engine/types';
import { journaliser } from '../combatLog';
import { t as tr } from '../../i18n';
import type { Applique } from '../../engine/faits';
import { setVesselHull, persistHullWounds, coqueDuNavireDeCampagne, ecrireLesEffetsDuNavire } from '../voyageEnMer/coque';
import { postesDeLaCoque } from '../../engine/vehicle';
import { estLeNavireDeCampagne, garderLaCoque, rendreLesPieces } from '../monde/coqueDeCampagne';
import type { IssuesDesCamps } from '../../engine/toucheResolue';
import { flattenFlow } from '../../engine/flowCore';
import { poserEnScene, survitALaRencontre } from '../summonFlow';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { dataLabel } from '../../data/schemas/dataLabel';
import { synchroniserLesEtatsNavals } from '../../engine/shipCritical';
import { eteindreLeFeu, fixerLUsureDuMateriel } from '../incendieDeCoque';
import { inBattleId, possessionEnJeu } from '../monde/combatants';
import { ecrireLeCorpsDeLaBete, estVivante } from '../../engine/possession';
import { detruireLaPossession } from '../possessionsFlow';
import { introductionsDesCamps } from '../objectifDeBataille';
import { blocDuCamp, campDesigne, campsPresents } from '../blocs';
import { ficheDuPnjDeScene } from '../monde/sceneNpc';
import { garanti } from '../../lib/garanti';
import { tableTotale } from '../../lib/tableTotale';
import { adverseAuGroupe, CAMPS_ADVERSES, type CampDeLaRencontre } from '../../engine/relations';
import type { Camp } from '../../engine/relations';
import { payerLesVictoires } from '../paieDesAmbitions';
import { estTerrasse, isOutOfAction } from '../../engine/poseDesEtats';
import { hasCondition, effetActif, partiDebout } from '../../engine/conditions';
import { carryOverState, sortieDeRencontre } from '../../engine/persistence';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { toBrass, fromBrass } from '../../engine/money';
import { partyMoneyTotal, condCtx } from '../bourseFlow';
import { poserLAltitude } from '../monde/shipPostes';
import { estNavire } from '../../engine/coque';
import { ETATS_HORS_DE_COMBAT } from '../../engine/etatsHorsDeCombat';
import { bus, EVT } from '../bus';
import { emitCombatEvent } from '../combatEvents';
import { emmenerLesBetesDeCharge } from '../lienDeLaBete';
import { garderLesFichesDesPnj, removeEntities } from '../combatPlacement';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { applyEffects, EFFECT_HANDLERS, echoirLesReconstitutions } from '../effets/effets';
import { gearFromEffects, butinDesVaincus, vaincusADepouiller, verserLesBourses, avantLesPertes, pertesDuCombat } from '../effets/butin';
import { cloturer } from '../effets/suites';
import { bandeTenue } from '../sieges';
import type { Effect } from '../../data/schemas/defs-scenes/effets';
import { garderLesAbsents, rappelerLesFinsDeTour, rappelerSansLanceur } from '../retraitDuJeu';
import { entreeDeJalon } from '../../engine/journal';
import type { Designe, EntreeDuJournal } from '../../engine/journal';
import { compagnieDeLaPlace, effectifDeLaCompagnie, herosPlaces, membreParId, placeDuHeros, survivantsPlaces } from '../compagnies';
import { repartirLeButin } from '../affairesDesMorts';
import { receveursDuButin } from '../lieutenants';
import { ouvrirLaFinDeLaBataille, sansDebutDeRound } from './contagionsDeFin';
import { payerLOffrande } from '../objetsDuScenario';
import { jeterLesBombes } from './mecheDEngin';
import { centiemesDuButin, garderLesNaviresPris } from '../navirePris';

/** Fin de combat : réécrit l'état persistant de chaque héros (Blessures, critiques, mort, États
 *  persistants) vers sa copie de place, `party` ou la réserve de sa compagnie (`herosPlaces`, #5251, #5252). Idempotent ;
 *  les champs non persistants de la copie de place sont conservés. Après ce report (`battle.over`, `apresLeReport`), la
 *  copie de place fait seul foi : toute recherche d'un héros la rend et toute écriture la touche (`acteursEnJeu`),
 *  fenêtres de fin encore ouvertes comprises. #4860 Ce que les héros y ont pris et perdu passe au journal de la campagne. */
export function finalizeBattle(get: Get, set: SetFn): void {
  echoirLesReconstitutions(get, set);
  const { battle, party, compagnies, catalogue: cat } = get();
  if (!battle) return;
  // Effets « fin de combat » authorés de chaque combattant survivant (inerte tant qu'aucune donnée ne
  // porte un effet `onCombatEnd`) → collectés dans le journal de fin de combat.
  const endLines: EntreeDuJournal[] = [];
  jeterLesBombes(get, battle.combatants, endLines);
  rappelerSansLanceur(get, set);
  rappelerLesFinsDeTour(get, set);
  emitCombatEvent('onCombatEnd', {
    get, set, battle, sink: (entree) => endLines.push(entree),
    audience: battle.combatants.filter((c) => !isOutOfAction(c, cat)),

  });
  // Couture de RETOUR complète (`REPORT_DE_COMBATTANT`, #2312) : ce qui est propre à la rencontre
  // (`outOfRencontre`, LDB 17 l.31) n'en sort pas.
  const sortieDuReport: Applique = [];
  const reporte = (h: Combatant): Combatant => {
    const c = inBattleId(battle, h.id);
    return c ? sortieDeRencontre(h, c, sortieDuReport, cat) : h;
  };
  /** Le vaincu d'un duel au premier sang, vivant, garde sa place dans la scène. NADJ 21 l.125-127 */
  const vaincuEnVie = (c: Combatant): boolean => battle.victoryCondition?.type === 'firstBlood' && !c.dead && !c.mortEnSuspens;
  // Les PNJ de la scène qui tiennent encore sortent de même, sur leur fiche d'avant (`ficheDuPnjDeScene`) dont ils
  // gardent le camp et la monture, que la déclaration du membre posait pour cette rencontre. #2333
  const scene = get().scene;
  const entIds = new Set(scene?.entities.map((e) => e.id));
  // Le véhicule du trajet, entré dans la scène avec le combat, en repart avec lui. EW 17 ; #7491
  const vehiculesPossedes = battle.combatants.filter((c) => possessionEnJeu(get(), c.id)?.nature === 'vehicule').map((c) => c.id);
  const fichesDesPnj = battle.combatants.flatMap((c) => {
    const avant = entIds.has(c.id) && !vehiculesPossedes.includes(c.id) && (vaincuEnVie(c) ? !estTerrasse(c, cat) : !isOutOfAction(c, cat)) && !party.some((h) => h.id === c.id) ? ficheDuPnjDeScene(get(), c.id, null) : undefined;
    return avant ? [{ ...sortieDeRencontre(avant, c, sortieDuReport, cat), camp: avant.camp, mountable: avant.mountable }] : [];
  });
  set({ party: party.map(reporte), compagnies: compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: reporte(m.heros) })) })) });
  garderLesFichesDesPnj(get, set, fichesDesPnj);
  // Une invocation née de la rencontre reste en scène pour sa durée d'horloge. LDB 46 l.96
  for (const c of battle.combatants) if (scene && !entIds.has(c.id) && c.pos && survitALaRencontre(c) && !isOutOfAction(c, cat)) poserEnScene(get, set, sortieDeRencontre(c, c, sortieDuReport, cat));
  garderLesAbsents(get, set, battle);
  endLines.push(...rendreLesGensDuBord(get, set));
  // Possession en pièce (#618 SOCLE POSSESSIONS) — convention `Combatant.id === Possession.uid` (`pos-N`).
  // Morte → `destroyed:true` (items/cargo restent CO-LOCALISÉS sur la Possession, comme la bête abandonnée en
  // voyage, `travelFlow.ts`) ; une bête ou un serviteur, vif ou mort, garde son état de corps tel qu'il sort de la rencontre pour un
  // héros (`carryOverState`, `ecrireLeCorpsDeLaBete`), et sa Dissipation d'avant la rencontre ; un engin reprend sa pièce telle que son poste la rend (MyEdO/game#7464) ;
  // une autre possession qui porte `wounds` l'écrit, clampé à SON max. #6143
  const possessions = get().possessions;
  if (possessions.length) {
    let changed = false;
    const nextPossessions = possessions.map((p) => {
      const c = inBattleId(battle, p.uid);
      if (!c) return p;
      if (estVivante(p)) {
        const suivante = ecrireLeCorpsDeLaBete(p, { ...c, ...carryOverState(c, sortieDuReport, cat), dispel: p.corps?.dispel }, cat);
        if (suivante !== p) changed = true;
        return suivante;
      }
      if (p.nature === 'engin') {
        changed = true;
        const piece = c.postes?.find(({ item }) => item.uid === p.exemplaire.uid)?.item;
        return { ...p, ...(piece ? { exemplaire: piece } : {}), ...(c.dead || piece?.destroyed ? { destroyed: true } : {}) };
      }
      if (c.dead) { changed = true; return { ...p, destroyed: true }; }
      if (p.nature === 'vehicule') { changed = true; return garderLaCoque(p, c, cat); }
      if ('wounds' in p && p.wounds) {
        const current = Math.max(0, Math.min(c.wounds.current, p.wounds.max));
        if (current !== p.wounds.current) { changed = true; return { ...p, wounds: { ...p.wounds, current } }; }
      }
      return p;
    });
    if (changed) set({ possessions: nextPossessions });
  }
  // DSLF 104 l.17-19 ; #7467
  const tour = get().tourDeCampagne;
  const [jouee, ...suivantes] = tour?.rencontres ?? [];
  if (tour && jouee && 'camps' in jouee) set({ tourDeCampagne: { ...tour, rencontres: [{ ...jouee, enfuis: [...jouee.enfuis ?? [], ...battle.combatants.filter(partiDebout).map((c) => c.id)], ...(battle.scenario ? { introductions: introductionsDesCamps(battle.scenario) } : {}) }, ...suivantes] } });
  // VDM 69 l.31
  const enFuite = (c: Combatant) => (c.dead ? undefined : effetActif(c, EFFET_BETE_EN_FUITE));
  for (const { uid } of possessions.filter((p) => p.nature === 'bete' && !p.destroyed)) {
    const c = inBattleId(battle, uid), fuite = c && enFuite(c);
    if (fuite) endLines.push(...detruireLaPossession(get, set, uid, fuite.source ? { entite: fuite.source } : { libelle: dataLabel(fuite.label) }));
  }
  const { emmenees, applique: emmenes } = emmenerLesBetesDeCharge(get, set, battle.combatants.filter((x) => !isOutOfAction(x, cat)));
  const siens = new Set(herosPlaces(get()).map((h) => h.id));
  const pris = battle.log.flatMap(({ entree }) => (entree.sorte === 'fait' && entree.fait.genre === 'possession' && siens.has(entree.fait.cible) ? [entree] : []));
  endLines.push(...pris, ...sortieDuReport, ...emmenes);
  if (endLines.length) get().ecrireAuJournal(endLines);
  // #30/#296 — Blessures de COQUE persistantes : si une coque du combat EST le navire de campagne
  // son état de fin de combat est écrit sur `CampaignVessel.wounds` et `CampaignVessel.conditions` (SOURCE
  // UNIQUE) — le voyage maritime/fluvial en repart, et `reprendreLeVoyage` recharge la copie de travail
  // (`travelPlan.vehicle`) restée en mémoire depuis AVANT ce combat.
  const vessel = get().vessel;
  const hull = battle.combatants.find((c) => estLeNavireDeCampagne(c, vessel));
  if (vessel && hull) {
    setVesselHull(get, set, hull.wounds.current, hull.wounds.max);
    const postes = postesDeLaCoque(scene?.entities.find((e) => e.id === hull.id)?.postes, entreeDe('vehicles', vessel.vehicleId, cat));
    if (postes?.length) fixerLUsureDuMateriel(get, set, { pieces: rendreLesPieces(hull, vessel, postes, cat) });
    ecrireLesEffetsDuNavire(get, set, hull);
    const coqueDeTrajet = coqueDuNavireDeCampagne(get().travelPlan, vessel);
    eteindreLeFeu(get, hull);
    if (coqueDeTrajet) {
      poserLAltitude([], coqueDeTrajet, Math.min(0, hull.altitude ?? 0)); // DPG 30 l.107
      synchroniserLesEtatsNavals(coqueDeTrajet, hull, cat);
      coqueDeTrajet.materielUse = hull.materielUse;
    }
    persistHullWounds(get, set, hull);
    const { travelPlan } = get();
    if (travelPlan?.air) set({ travelPlan: { ...travelPlan, air: { ...travelPlan.air, altitude: Math.max(0, hull.altitude ?? 0) } } });
  }
  // Réconciliation de la scène : tout combattant ISSU d'une entité de scène (identité unifiée,
  // Combatant.id === SceneEntity.id) et hors d'action, en fuite ou emmené (`emmenerLesBetesDeCharge`), quitte la scène, un navire seulement s'il a sombré ou s'est
  // écrasé : pris ou rendu, il reste à flot avec ses ponts (MDG 70 l.23 ; EER 014 l.109 ; #6523). Les héros du groupe ne sont
  // jamais des entités de scène (jamais touchés).
  const quitteLaScene = (c: Combatant) =>
    estNavire(c, cat) ? c.dead === true || ETATS_HORS_DE_COMBAT.vehicule.some((id) => hasCondition(c, id, cat)) : (isOutOfAction(c, cat) && !vaincuEnVie(c)) || !!enFuite(c) || emmenees.includes(c.id) || (!!c.summon && !survitALaRencontre(c));
  const fallen = battle.combatants.filter((c) => entIds.has(c.id) && (vehiculesPossedes.includes(c.id) || quitteLaScene(c))).map((c) => c.id);
  if (fallen.length) removeEntities(get, set, fallen);
  const { scene: apres } = get();
  if (!apres) return;
  const usee = usurerLesStructures(apres, battle.combatants.flatMap(({ structureEdge: arete, wounds }) => (arete ? [{ arete, perdues: wounds.max - wounds.current }] : [])));
  if (usee !== apres) set({ scene: usee });
}

/** Les adversaires du groupe au combat de `s`, comptés par nom : le dernier que le groupe leur a vu (`nomDejaVu`),
 *  sinon `nomDe`. */
function adversairesDuCombat(s: Jeu): { nom: string; nombre: number }[] {
  const comptes = new Map<string, number>();
  for (const c of s.battle!.combatants) if (adverseAuGroupe(blocDuCamp(s.battle!, c.camp))) {
    const nom = nomDejaVu(s, c.id) ?? nomDe(c);
    comptes.set(nom, (comptes.get(nom) ?? 0) + 1);
  }
  return [...comptes].map(([nom, nombre]) => ({ nom, nombre }));
}

/** Pose les issues `issues` du combat, son jalon au journal du combat (`journaliser`), son bilan (adversaires, `pertes`) à
 *  celui de la partie, sauf d'une rencontre de compagnies, qui garde l'issue de chaque camp (`RencontreDuTour.issues`) et dont le tour écrit l'issue (`suivreLIssue`), et l'annonce au
 *  bus. MyEdO/game#7558 */
function poserLIssueDuCombat(get: Get, set: SetFn, issues: IssuesDesCamps, parCamp: PertesDesCamps): void {
  const { groupe: issue } = issues, { groupe: pertes } = parCamp;
  const battle = { ...get().battle!, over: issues, pertes: parCamp };
  set({ battle, ...sansDebutDeRound() });
  const presents = campsPresents(battle);
  const camps = presents.length > 2 ? { camps: presents.map((camp) => ({ ...campDesigne(battle, camp), issue: garanti(issues[camp], camp, 'issue du camp') })) } : {};
  journaliser(get, set, [entreeDeJalon({ flux: 'combat', moment: 'cloture', issue, ...camps })], 'information');
  const touches = (genre: Perte['genre']): Designe[] => pertes.filter((p) => p.pertes.some((x) => x.genre === genre))
    .map((p) => garanti(herosPlaces(get()).find((h) => h.id === p.heroId), p.heroId, 'héros touché')).map((h) => ({ id: h.id, nom: nomDe(h) }));
  const tour = get().tourDeCampagne;
  const [affaire, ...suivantes] = tour?.rencontres ?? [];
  if (tour && affaire && 'camps' in affaire) {
    set({ tourDeCampagne: { ...tour, rencontres: [{ ...affaire, issues: affaire.camps.map((_, rang) => issues[CAMPS_ADVERSES[rang]] ?? 'defaite') }, ...suivantes] } });
  } else {
    get().ecrireAuJournal([entreeDeJalon({
      flux: 'combat', moment: 'bilan', issue, ...camps, morts: touches('mort'), horsDeCombat: touches('horsDeCombat'),
      adversaires: adversairesDuCombat(get()),
    })]);
  }
  bus.emit(EVT.BATTLE_OVER, { issues });
}

/**
 * Finalisation de la VICTOIRE du groupe : writeback (`finalizeBattle`) PUIS pose des issues `issues` + capture des
 * récompenses dans `pendingVictory` (l'écran de victoire les lit). Appelée par `finishCombatEnd`.
 * Idempotente vis-à-vis d'un `battle.over` déjà posé (garde en tête).
 */
export function finishVictory(get: Get, set: SetFn, issues: IssuesDesCamps): void {
  const battle = get().battle;
  if (!battle || battle.over) return;
  poserLIssueDuCombat(get, set, issues, reporterLaBataille(get, set));
  const part = partDuVainqueur(get, set, 'groupe', issues);
  // Capture des récompenses pour l'écran de victoire : on mesure ce que onVictory octroie (PX de chaque héros/or/butin)
  // par diff avant/après sur les héros placés (`herosPlaces`), + la liste des vaincus (groupée par nom), que l'écran de victoire lit dans `pendingVictory`.
  const xpBefore = Object.fromEntries(herosPlaces(get()).map((h) => [h.id, h.xp ?? 0]));
  const brassBefore = toBrass(partyMoneyTotal(get)) - part.bourses;
  // #9 : on sépare les effets onVictory. Récompenses/flags/journal s'appliquent MAINTENANT (pour peupler
  // l'écran) ; ceux qui CHANGENT le contexte (téléport/dialogue/combat) sont DIFFÉRÉS à la sortie de la
  // victoire — sinon le téléport masque l'écran de victoire (cas de l'arène).
  // onVictory est un Flow (UN format avec triggers/dialogues) — on l'APLATIT ici (les `si` résolus contre
  // l'état courant) pour garder la partition différé/immédiat + la mesure de récompense sur la séquence plate.
  const all = battle.onVictory ? flattenFlow(battle.onVictory, condCtx(get)) : [];
  // Une série d'attaques subies s'ouvre hors bataille (`rencontreEngagee`) : sa feuille part avec la sortie. #5663
  const differe = (e: Effect): boolean => EFFECT_HANDLERS[e.type].moment === 'horsDuCombat' || e.type === 'startCombat' || (e.type === 'ops' && e.ops.some((o) => o.op === 'attaquesSubies'));
  const deferred = all.filter(differe);
  // L'ÉQUIPEMENT (giveTrapping sans heroId) devient du butin ATTRIBUABLE sur l'écran (qualités
  // conservées) — même brique que la fenêtre de loot (gearFromEffects). Un giveTrapping ciblé (heroId
  // d'auteur) s'applique directement.
  const { gear: dons, rest: immediate } = gearFromEffects(all.filter((e) => !differe(e)), objetDuNarratif(get().campaignNarratif, get().catalogue), get().forgerUnId, get().catalogue);
  const gear = [...dons, ...part.depouilles];
  payerLesVictoires(get, set);
  payerLOffrande(get, set, issues);
  const issue = immediate.length ? applyEffects(get, set, immediate, undefined, tr('fenetre.victoire')) : undefined;
  // L'écran de victoire est la CLÔTURE de ce verbe (#1508) : un Effet `onVictory` qui ouvre un dé à la
  // porte le ferait s'afficher DEVANT sa conséquence, et ses deltas de PX/bourse se liraient sur l'état
  // d'AVANT le dé. D'où les deux bornes de départ, relues à la pose de l'écran.
  cloturer(get, set, issue, [{
    verbe: 'ouvrirEcranDeVictoire',
    xpAvant: xpBefore,
    laitonAvant: brassBefore,
    ecran: {
      gear: gear.length ? gear : undefined,
      defeated: vaincusDuCombat(get(), battle, issues),
      destinataires: repartirLeButin(get(), gear, part.receveurs),
      onContinue: deferred.length ? deferred : undefined,
    },
  }]);
}

/** Les camps que les issues `issues` disent battus. MyEdO/game#5210 */
const campsBattus = (issues: IssuesDesCamps): CampDeLaRencontre[] => CAMPS_ADVERSES.filter((camp) => issues[camp] !== undefined && issues[camp] !== 'victoire');

/** Les vaincus de la bataille `battle` aux issues `issues`, comptés par fiche et par vue du groupe (`porteurEnVue`) ; de plusieurs noms,
 *  ils portent celui de leur fiche. */
function vaincusDuCombat(s: Jeu & CatalogueDeLaPartie, battle: BattleState, issues: IssuesDesCamps): PendingVictory['defeated'] {
  const battus: readonly Camp[] = campsBattus(issues);
  const groupes = new Map<string, Combatant[]>();
  for (const c of battle.combatants) if (battus.includes(c.camp) && isOutOfAction(c, s.catalogue)) {
    const cle = `${c.creatureId ?? c.id}/${porteurEnVue(s, c.id)}`;
    groupes.set(cle, [...(groupes.get(cle) ?? []), c]);
  }
  return [...groupes.values()].map((g) => {
    const [{ id, creatureId }] = g;
    const nom = new Set(g.map(nomDe)).size > 1 ? refLabel('creatures', { id: creatureId! }, undefined, s.catalogue) : nomDe(g[0]);
    return { nom, count: g.length, creatureId, enVue: porteurEnVue(s, id) };
  });
}

/** Reporte la bataille au monde (`finalizeBattle`) et en rend les pertes (`pertesDuCombat`), celles du groupe et de chaque camp
 *  où un joueur a une bande (`bandeTenue`). #5742 ; MyEdO/game#6358 */
function reporterLaBataille(get: Get, set: SetFn): PertesDesCamps {
  const avant = avantLesPertes(herosPlaces(get()));
  finalizeBattle(get, set);
  const { combatants } = get().battle!;
  const pertesDe = (camp: CampDeLaRencontre) => pertesDuCombat(avant, herosPlaces(get()), combatants, camp, get().catalogue);
  const tenus = CAMPS_ADVERSES.filter((camp) => camp !== 'groupe' && combatants.some((c) => c.camp === camp && bandeTenue(get(), c)));
  return { ...tableTotale(tenus, pertesDe), groupe: pertesDe('groupe') };
}

/** Ce que le camp vainqueur `camp` prend aux camps battus de la bataille (`BattleState.butinDesVaincus`) : leurs Bourses, versées à sa
 *  compagnie (`verserLesBourses`), leurs navires (`garderLesNaviresPris`), leurs dépouilles (`butinDesVaincus`), sans butin déclaré ce qu'ils tenaient des siens, et qui peut les recevoir (`receveursDuButin`) : le groupe,
 *  sinon la bande que tient un joueur (`bandeTenue`), à la table ou non ; sans elle, personne ne les prend.
 *  MyEdO/game#6358 ; MyEdO/game#7875 ; MyEdO/game#5042 */
function partDuVainqueur(get: Get, set: SetFn, camp: CampDeLaRencontre, issues: IssuesDesCamps): { receveurs: Combatant[]; depouilles: LootGear[]; bourses: number } {
  const s = get();
  const { combatants, butinDesVaincus: ouvert } = s.battle!;
  const siens = herosPlaces(s).filter((h) => combatants.some((c) => c.id === h.id && c.camp === camp && bandeTenue(s, c)));
  const membres = camp === 'groupe' && s.party.length ? s.party : siens;
  if (!membres.length) return { receveurs: [], depouilles: [], bourses: 0 };
  const bande = compagnieDeLaPlace(s, garanti(placeDuHeros(s, membres[0].id), membres[0].id, 'place du vainqueur'));
  const vaincus = vaincusADepouiller(combatants, campsBattus(issues), survivantsPlaces(s), s.catalogue);
  const depouilles = butinDesVaincus(vaincus, s.forgerUnId, s.catalogue, ouvert ? undefined : new Set(membres.map((h) => h.id)));
  const bourses = ouvert ? verserLesBourses(get, set, vaincus, bande, camp === 'groupe' ? centiemesDuButin(s, campsBattus(issues), s.catalogue) : 0) : 0;
  if (ouvert && camp === 'groupe') garderLesNaviresPris(get, set, campsBattus(issues));
  return { receveurs: receveursDuButin(get(), membres.map((h) => garanti(membreParId(get(), h.id), h.id, 'vainqueur')), effectifDeLaCompagnie(get(), bande)), depouilles, bourses };
}

/** Clôt la bataille sur les issues `issues`, sans cascade de fin ou à sa FERMETURE, qui la porte (`combatEndBoundary`). Les
 *  fenêtres de fin encore ouvertes (seuil de Corruption, renoncement, mutation) se résolvent après ce report, sur `party`
 *  (#4860). Un groupe battu par la bande d'un joueur (`partDuVainqueur`), au premier camp vainqueur qui en a une, lui ouvre l'écran de
 *  la victoire et son butin, MyEdO/game#6358. MyEdO/game#5215 */
export function finishCombatEnd(get: Get, set: SetFn, issues: IssuesDesCamps): void {
  const battle = get().battle;
  if (!battle || battle.over) return;
  if (issues.groupe === 'victoire') return finishVictory(get, set, issues);
  poserLIssueDuCombat(get, set, issues, reporterLaBataille(get, set));
  payerLOffrande(get, set, issues);
  const vainqueur = CAMPS_ADVERSES.find((camp) => issues[camp] === 'victoire' && get().battle!.combatants.some((c) => c.camp === camp && bandeTenue(get(), c)));
  const part = vainqueur && partDuVainqueur(get, set, vainqueur, issues);
  if (!part?.receveurs.length) return;
  const { depouilles: gear } = part;
  set({ pendingVictory: { xp: {}, gold: fromBrass(part.bourses), ...(gear.length ? { gear } : {}), defeated: vaincusDuCombat(get(), get().battle!, issues), destinataires: repartirLeButin(get(), gear, part.receveurs) } });
}

/** Clôt SANS ISSUE la bataille que le groupe quitte (`quitterLaScene`) : sa fin de rencontre, sans borne ni écran
 *  d'issue (`ouvrirLaFinDeLaBataille`), puis le report (`finalizeBattle`), comme la série subie
 *  (`fermerLaSerieSubie`). Une bataille déjà reportée (`over`) ne se reporte pas deux fois : son écran d'issue garde
 *  sa sortie. Rend `true` quand elle a clos la bataille. LDB 18 l.171 ; LDB 20 l.25, l.86 */
export function cloreLeCombatQuitte(get: Get, set: SetFn): boolean {
  const battle = get().battle;
  if (!battle || battle.over) return false;
  ouvrirLaFinDeLaBataille(get, set, battle);
  finalizeBattle(get, set);
  return true;
}
