/** Les gestes d'équipement et de soin, et les refus de ceux que la fiche offre. */
import type { Jeu } from '../../etat';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from '../../machinerieDuNoyau';
import type { Combatant } from '../../../engine/types';
import type { RangRapide } from '../../../engine/barreDeCombat';
import { type RaisonDuRefus } from '../../../engine/raisonsDuRefus';
import { entreeDeGeste } from '../../../engine/journal';
import { barreDuGeste, refusDuTourDe, refuseParSonEntree } from './porte';
import { nomDe, nomOuAbsence } from '../../../engine/nom';
import { refusSetDejaChange } from '../../refusDuTour';
import { setCompatibleAvecSangle } from '../../../engine/items/armesDuPorteur';
import { catalogueDu } from '../../../engine/catalogueDu';
import { ecrireLesPorteurs, objetsDuPorteur, porteurDeLObjet, resolveCarrier, utilisateurDeLObjet } from '../../monde/carrier';
import { garanti } from '../../../lib/garanti';
import { actorIn, ecrireActeur, inBattleId } from '../../monde/combatants';
import { aDesObturateurs, casqueAVisiere, refusDuMecanisme } from '../../../engine/items/mecanisme';
import type { ReglageDeLampe } from '../../../data/schemas/grammaire/valeurs/objets';
import { armeADistanceParDefaut } from '../../gestesOfferts';
import { ciblesAAsperger } from '../../actionRegistry';
import { refusDeLOffreHorsDuTour } from '../../verbesDeLaBarre';
import { qualiteACapacite } from '../../../engine/qualities/dispatch';
import { fermetureDuReveil, objetsEnMain, reveiller, runesDormantesDe } from '../../defautsDeRune';
import type { Get, Set } from '../../flowTypes';
import { refuserGesteDuSiege } from '../../refusVisible';
import { objetsPrisEnMain, tenirLaPanoplie } from '../pieces';
import { franchirLaPorte } from '../../infraction';
import { portDe } from '../../../engine/actesReconnus';
import { gacherLaVisee } from '../../visee';
import { EVT, bus } from '../../bus';
import { membreParId, placeDuHeros } from '../../compagnies';
import { aSaBarre, garnituresDe } from '../../emplacementsRapides';
import { poserDansBarre } from '../../dispositionConsole';
import { markActed } from '../tourPilote';
import { entiteDAction, evDAction, evDuGeste, journaliser, prolonger } from '../../combatLog';
import { activeCombatant } from '../arme';
import { dechargerApresUsage, posteDeLaBataille, rechargeDuTour } from '../../monde/shipPostes';
import { ouvrirLaRecharge } from '../etapes';
import { objetDuNarratif } from '../../monde/resolveursDuNarratif';
import { choisirLaMunition } from '../../../engine/items/munitions';
import { ramasserDuSol, ramasserHorsCombat } from '../../objetsAuSol';
import { entityPickables, remettreLeDon } from '../../effets/butin';
import { aPorteeDe } from '../../monde/exploreNav';
import { allongeDeLaPrise, tenirEnMainLibre } from '../../../engine/items/reception';
import { dataLabel } from '../../../data/schemas/dataLabel';
import { actionsAuthorees, cleFeuilleRamassee } from '../../monde/usable';
import { flowEffects } from '../../../engine/flowCore';
import { nePeutPasDifferer } from '../../effets/marche';
import { applyEffects } from '../../effets/effets';
import { removeEntity } from '../../combatPlacement';
import type { SoinPret } from '../../pendings/soin';
import { campAuContact } from '../../monde/combatGeometry';
import { estUneOuverture, ouvertureDuSoin, soinOuvert } from '../../soin';
import { ouvrirLeSoin } from '../../etapeDuSoin';
import { canTakeAction } from '../../../engine/porteeDUnTest';
import { itemCapability } from '../../../engine/capabilities';
import { retirerLesUnites } from '../../../engine/items/inventaire';
import { emitCombatEvent } from '../../combatEvents';
import { finishPlayerAction } from '../finDeCombat';
import { cloturer, comptePorteursDeSuite } from '../../effets/suites';
import { MAIN_RENDUE } from '../../effets/marche';
import { type UsageVise, consommableDe, minutesDeLUsage, usageDeLObjet, usagePayeDuMouvement } from '../../../engine/consumables';
import { refuseSi } from '../../verrousDeFiche';
import { refusDeConsommer, refusHorsDuJeu } from '../../verdictDeConsommation';
import { payerLUsage, runConsumable } from '../../consumableFlow';
import { mountMovement } from '../../mount';
import { noyesASecourir, secourirLeNoye } from '../../nage';
import { echelleDe } from '../../../geometry/grid';
import { touchActors } from '../../combatOrParty';
import { objetTenu } from '../../../engine/items/gabarit';
import { drainPendingLog } from '../../effets/journal';
import { decorInapercu } from '../../visionDuGroupe';
import type {
  IdDEntiteDeScene,
  IdDObjet,
  IdDObjetRamassable,
  IdDUsage,
  IdDeCombattant,
  IdDeGarniture,
  IdDeHeros,
  IdDePanoplie,
  IdDeRuneDormante,
} from '../../designations';
import type { GestesDe } from '../../classesDesActions';

/** Refus de prendre le set d'armes `loadoutId` de `hero` : en combat, le tour (`refusDuTourDe`), puis le set déjà
 *  changé ce tour (`refusSetDejaChange`) ; puis le set introuvable. Verdict UNIQUE de `prendreLaPanoplie` et de son offre
 *  (`gesteDeLaPanoplie`). LDB 13 l.106 */
export function refusDePrendreLaPanoplie(s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, loadoutId: string): RaisonDuRefus | null {
  const enCombat = s.battle ? refusDuTourDe(s, hero.id, { motif: 'horsDuTour', qui: nomDe(hero) }) ?? refusSetDejaChange(s.battle) : null;
  if (enCombat) return enCombat;
  const lo = hero.loadouts?.find((l) => l.id === loadoutId);
  if (!lo) return { motif: 'loadoutNotFound' };
  return setCompatibleAvecSangle(hero, lo, catalogueDu(s)) ? null : { motif: 'sangleIncompatible' };
}

/** Refus d'ouvrir ou de fermer la visière du casque `uid` : personne ne le porte ; en combat, le tour (`refusDuTourDe`), un
 *  casque que l'actif ne porte pas, puis les gates de l'offre `visiere` ; hors combat, un objet sans visière ; un
 *  mécanisme bloqué (`refusDuMecanisme`). Verdict
 *  UNIQUE de `basculerLaVisiere` et de son offre (`gestesDeLObjet`). ADE3 25 l.34 */
export function refusDeBasculerLaVisiere(s: Jeu & Partial<CatalogueDeLaPartie>, uid: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const porteurId = porteurDeLObjet(s, uid);
  if (porteurId === undefined) return { motif: 'objetSansPorteur' };
  if (s.battle) {
    const refus = refusDuTourDe(s, porteurId, { motif: 'inventoryLocked' });
    if (refus) return refus;
    const actif = garanti(inBattleId(s.battle, porteurId), porteurId, 'actif du combat');
    const casque = casqueAVisiere(actif, cat);
    return casque?.uid === uid ? refusDuMecanisme(casque, cat) ?? refusDeLOffreHorsDuTour(s, 'visiere') : { motif: 'noVisor' };
  }
  const it = objetsDuPorteur(garanti(resolveCarrier(s, porteurId), porteurId, 'porteur')).find((i) => i.uid === uid);
  return it && qualiteACapacite(it, 'visiere', cat) ? refusDuMecanisme(it, cat) : { motif: 'noVisor' };
}

/** Refus de régler les obturateurs de la lampe `uid` : personne ne la porte ; une lampe sans obturateurs (op `light`, `faisceau`) ;
 *  en combat, le tour du porteur (`refusDuTourDe`). Verdict UNIQUE de `reglerLaLampe` et de son offre (`gestesDeLObjet`).
 *  LDB 74 l.56 ; CRB 100 l.60 */
export function refusDeReglerLaLampe(s: Jeu & Partial<CatalogueDeLaPartie>, uid: string): RaisonDuRefus | null {
  const porteurId = porteurDeLObjet(s, uid);
  if (porteurId === undefined) return { motif: 'objetSansPorteur' };
  const it = objetsDuPorteur(garanti(resolveCarrier(s, porteurId), porteurId, 'porteur')).find((i) => i.uid === uid);
  if (!it || !aDesObturateurs(it)) return { motif: 'sansObturateurs' };
  return s.battle ? refusDuTourDe(s, porteurId, { motif: 'inventoryLocked' }) : null;
}

/** Refus de réveiller la rune `rune` de l'objet `uid` que `porteurId` porte ou sert : hors d'un combat ou éveillée, aucune ne dort de
 *  son caprice ; la pause du premier Round passée, le tour (`refusDuTourDe`) ; la Chance (`fermetureDuReveil`). Verdict UNIQUE de
 *  `reveillerLaRune` et de son offre (`gestesDeLObjet`). DPG 33 l.60 */
export function refusDeReveillerLaRune(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string, uid: string, rune: string): RaisonDuRefus | null {
  const porteur = inBattleId(s.battle, porteurId);
  if (!s.battle || !porteur || !runesDormantesDe(porteur).some((d) => d.item.uid === uid && d.rune === rune)) return { motif: 'runeEveillee' };
  const ouverture = !!s.pendingRoundStart && !s.preemptAiming && s.battle.round === 1;
  const tour = ouverture ? null : refusDuTourDe(s, porteurId, { motif: 'horsDuTour', qui: nomDe(porteur) });
  if (tour) return tour;
  const fermeture = fermetureDuReveil(porteur, catalogueDu(s));
  return fermeture && { motif: 'jetFerme', fermeture };
}

/** Les verbes de la barre que `gestesDEquipement` joue. */
export interface VerbesDeLaBarreDEquipement {
  /** Recharger l'arme `weaponUid` du Tour, portée par l'actif ou pièce que sert son équipage (`rechargeDuTour`), par
   *  `ouvrirLaRecharge`. LDB 62 l.333 ; CRB 086 l.296 ; MDG 58 l.27 */
  rechargerLArme: (weaponUid?: IdDObjet) => void;
  /** Sélectionne la munition à tirer (uid d'un item `kind 'ammo'`). */
  approvisionnerLArme: (uid: IdDObjet, weaponUid?: IdDObjet) => void;
  /** « Asperger d'eau » (MDG 82 l.19, #497) — Action DIRECTE (aucune modale) : cible explicite ou
   *  1ᵉʳ candidat éligible adjacent (patron `servirLePoste`). */
  aspergerDEau: (cibleId?: IdDeCombattant) => void;
  /** Secourir un allié au contact qui se noie (`secourirLeNoye`). CRB 032 l.49 */
  secourirUnNoye: (cibleId: IdDeCombattant) => void;
}

/** Les actions que `gestesDEquipement` joue. */
export interface GestesDEquipement {
  /** Le porteur du consommable `uid` (`porteurDeLObjet`) l'utilise, sous sa préparation `preparation` ou celle par défaut,
   *  Action gratuite (LDB 13 l.106). MSRC 09 l.7-23 */
  utiliserLObjet: (uid: IdDObjet, usage?: IdDUsage) => void;
  /** Ramasse UN objet d'un décor à portée, sans l'équiper (`entityPickables`). En combat : le combattant actif, au prix de
   *  son Action (`ramassage` de `actions.json`), un objet posé au sol ou une feuille donneuse d'une action authorée (`key` =
   *  `<actionId>:eff:<index>`). Hors combat : un objet posé au sol seulement (un décor authoré se fouille,
   *  `jouerAction`), que le héros `heroId` reçoit, le meneur sans lui. */
  ramasserLObjet: (entityId: IdDEntiteDeScene, key: IdDObjetRamassable, heroId?: IdDeHeros) => void;
  /** Prend le set d'armes `loadoutId` de `combattantId`, Action gratuite (LDB 13 l.106), 1×/tour en combat. */
  prendreLaPanoplie: (combattantId: IdDeCombattant, loadoutId: IdDePanoplie) => void;
  /** Range `garniture` dans l'emplacement rapide `rang` de l'actif `combattantId`, ou le vide (`null`) ; une garniture déjà
   *  rangée échange sa case avec celle qu'elle prend. MyEdO/game#7778 */
  garnirLEmplacement: (combattantId: IdDeCombattant, rang: RangRapide, garniture: IdDeGarniture | null) => void;
  /** Ouvre ou ferme la visière du casque `uid` de son porteur : en combat, au prix de l'Action de l'actif qui le porte
   *  (`visiere` de `actions.json`). ADE3 25 l.34 */
  basculerLaVisiere: (uid: IdDObjet) => void;
  /** Règle les obturateurs de la lampe `uid` de son porteur : ouverts, dirigés vers son cap, ou fermés. LDB 74 l.56 ; CRB 100 l.60 */
  reglerLaLampe: (uid: IdDObjet, reglage: ReglageDeLampe) => void;
  /** Réveille contre 1 point de Chance la rune capricieuse `rune` de l'objet `uid`, que `porteurId` porte ou sert, jusqu'à la fin du
   *  combat : à la pause de son premier Round, puis au Tour du porteur. DPG 33 l.60 */
  reveillerLaRune: (porteurId: IdDeCombattant, uid: IdDObjet, rune: IdDeRuneDormante) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  rechargerLArme: { classe: 'invité', qui: 'main' },
  approvisionnerLArme: { classe: 'invité', qui: 'main' },
  aspergerDEau: { classe: 'invité', qui: 'main' },
  secourirUnNoye: { classe: 'invité', qui: 'main' },
  utiliserLObjet: { classe: 'invité', qui: 'utilisateurDeLObjet' },
  ramasserLObjet: { classe: 'invité', qui: 'main' },
  prendreLaPanoplie: { classe: 'invité', qui: 'arg0' },
  garnirLEmplacement: { classe: 'invité', qui: 'arg0' },
  basculerLaVisiere: { classe: 'invité', qui: 'porteurDeLObjet' },
  reglerLaLampe: { classe: 'invité', qui: 'porteurDeLObjet' },
  reveillerLaRune: { classe: 'invité', qui: 'arg0' },
} as const satisfies GestesDe<VerbesDeLaBarreDEquipement & GestesDEquipement>;

/** Les gestes d'équipement et de soin. */
export function gestesDEquipement(get: Get, set: Set) {
  return {
    /** Prend le set d'armes `loadoutId` de `combattantId`, Action gratuite (LDB 13 l.106) : en combat, l'actif, au plafond
     *  MAISON de 1×/tour, AUTORISÉ même Engagé (`panoplie`, `actions.json`) ; hors combat, depuis la fiche. */
    prendreLaPanoplie: (combattantId: string, loadoutId: string) => {
      const s = get();
      const porteur = actorIn(s, combattantId);
      if (!porteur) return;
      const refus = refusDePrendreLaPanoplie(s, porteur, loadoutId);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      if (porteur.activeLoadoutId === loadoutId) return;
      const pris = objetsPrisEnMain(porteur, loadoutId, new Set(porteur.weapons.map((w) => w.uid)));
      const passe = franchirLaPorte(get, set, porteur, [portDe(pris)], { verbe: 'prendreLaPanoplie', args: [combattantId, loadoutId] });
      if (!passe) return;
      gacherLaVisee(s.battle, porteur, 'autre', s.catalogue);
      tenirLaPanoplie(get, set, passe, porteur, loadoutId);
      bus.emit(EVT.SCENE_DIRTY);
    },
    /** Range `garniture` dans l'emplacement rapide `rang` de `heroId`, l'actif du combat ou, hors combat, un héros placé
     *  (`placeDuHeros`), ou le vide : ce qui s'y offre (`garnituresDe`) et rien d'autre. MyEdO/game#7778 */
    garnirLEmplacement: (heroId: string, rang: RangRapide, garniture: string | null) => {
      const s = get();
      const hero = s.battle ? actorIn(s, heroId) : placeDuHeros(s, heroId)?.heros;
      if (!hero) return;
      const refus = s.battle && refusDuTourDe(s, heroId, { motif: 'horsDuTour', qui: nomDe(hero) });
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const entree = garniture === null ? null : garnituresDe(s, hero).find((g) => g.id === garniture)?.entree;
      if (entree === undefined) return void refuserGesteDuSiege(get, set, { motif: 'offreAbsente', action: null });
      set(ecrireActeur(s, heroId, (c) => poserDansBarre(aSaBarre(s, c), rang, entree)));
    },
    /** Ouvre ou ferme la visière du casque `uid` : en combat, au prix de l'Action de l'actif. ADE3 25 l.34 */
    basculerLaVisiere: (uid: string) => {
      const s = get();
      const refus = refusDeBasculerLaVisiere(s, uid);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const porteurId = porteurDeLObjet(s, uid)!;
      set(ecrireLesPorteurs(s, {
        [porteurId]: (items) => items.map((i) => (i.uid === uid ? { ...i, visiereOuverte: i.visiereOuverte ? undefined : true } : i)),
      }, s.catalogue));
      const active = inBattleId(get().battle, porteurId);
      if (!active) return;
      active.aiming = false; // une autre action que le tir gâche la visée
      set({ battle: { ...markActed(get, set), action: null, log: prolonger(get(), get().battle!.log, [evDuGeste('detail', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'visiere' } })]) } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    /** Règle les obturateurs de la lampe `uid`, sans Action en combat : le livre n'en demande pas. LDB 74 l.56 ; CRB 100 l.60 */
    reglerLaLampe: (uid: string, reglage: ReglageDeLampe) => {
      const s = get();
      const refus = refusDeReglerLaLampe(s, uid);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      set(ecrireLesPorteurs(s, {
        [porteurDeLObjet(s, uid)!]: (items) => items.map((i) => (i.uid === uid ? { ...i, reglageDeLampe: reglage === 'ouverte' ? undefined : reglage } : i)),
      }, s.catalogue));
      bus.emit(EVT.SCENE_DIRTY);
    },
    /** Réveille contre 1 point de Chance la rune capricieuse `rune` de l'objet `uid`, jusqu'à la fin du combat. DPG 33 l.60 */
    reveillerLaRune: (porteurId: string, uid: string, rune: string) => {
      const s = get();
      const refus = refusDeReveillerLaRune(s, porteurId, uid, rune);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const porteur = garanti(inBattleId(s.battle, porteurId), porteurId, 'porteur de la rune');
      reveiller(get, set, porteur, garanti(objetsEnMain(porteur).find((i) => i.uid === uid), uid, 'objet runique'), rune);
      bus.emit(EVT.SCENE_DIRTY);
    },
    // LDB 62 l.333, LDB 12 l.170-174, #2998
    rechargerLArme: (weaponUid?: string) => {
      const { battle, campaignNarratif, catalogue } = get();
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const recharge = rechargeDuTour(objetDuNarratif(campaignNarratif, catalogue), active, battle, get().scene, weaponUid, catalogue);
      if (recharge) ouvrirLaRecharge(get, set, recharge.porteur, recharge.arme);
    },
    // La munition de `weaponUid` (absent → la 1re arme à distance), deux armes à distance portant chacune la sienne :
    // `choisirLaMunition` en dit la règle.
    approvisionnerLArme: (uid: string, weaponUid?: string) => {
      const { battle } = get();
      if (!battle) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const rw = weaponUid
        ? active.weapons.find((w) => w.uid === weaponUid && w.type === 'distance')
        : armeADistanceParDefaut(active);
      if (!rw) return; // aucune arme à distance : rien à choisir
      // Chef qui SERT cette pièce : le cycle de charge vit sur la PIÈCE — la bascule doit la décharger ELLE.
      const cat = get().catalogue;
      const resolveTrapping = objetDuNarratif(get().campaignNarratif, cat);
      const poste = active.mannedPoste?.item.uid === rw.uid ? active.mannedPoste : undefined;
      if (choisirLaMunition(resolveTrapping, active, rw, uid, poste, cat)) dechargerApresUsage(resolveTrapping, active, rw, poste, battle.combatants, cat);
      journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'munition' } })] });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // ── Ramasser un objet d'un décor : en combat, un à la fois, au prix de l'Action (`ramassage` de `actions.json`) ──
    /** Ramasse l'objet `key` du décor `entityId`. Hors combat, un objet posé au sol (`ramasserHorsCombat`). En combat,
     *  l'actif (`heroId`, s'il est nommé) au verdict de l'offre `ramassage` (`refuseParSonEntree`), à portée (`aPorteeDe`). */
    ramasserLObjet: (entityId: string, key: string, heroId?: string) => {
      const s = get();
      if (!s.battle) return ramasserHorsCombat(get, set, entityId, key, heroId);
      const barre = barreDuGeste(s);
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      if (heroId !== undefined && heroId !== active.id) return void refuserGesteDuSiege(get, set, { motif: 'ramasserHorsDuTour', qui: nomOuAbsence(actorIn(s, heroId), 'combattant', heroId) });
      if (refuseParSonEntree(get, set, 'ramassage', active, battle, { entityId, pickKey: key })) return;
      const scene = s.scene!;
      const ent = scene.entities.find((e) => e.id === entityId && e.kind === 'prop' && !decorInapercu(s, e));
      const objetDe = objetDuNarratif(s.campaignNarratif, s.catalogue);
      const pickable = ent && entityPickables(s.scene, ent, s.flags, objetDe, s.objetsAuSol, s.catalogue).find((p) => p.key === key);
      if (!ent || !pickable) return void refuserGesteDuSiege(get, set, { motif: 'ramasserInconnu' });
      if (!active.pos || !aPorteeDe(get().scene, { ...active.pos, altitude: active.altitude }, ent, get().catalogue, allongeDeLaPrise(active, s.objetsAuSol[entityId]?.[0].enc ?? 0, get().catalogue))) return void refuserGesteDuSiege(get, set, { motif: 'ramasserHorsDePortee', objet: dataLabel(pickable.label) });
      if (s.objetsAuSol[entityId]) {
        const faits = ramasserDuSol(get, set, entityId, active.id);
        set((s) => ecrireActeur(s, active.id, (c) => { const clone = structuredClone(c); tenirEnMainLibre(clone, key, get().catalogue); return clone; }));
        set({ battle: { ...markActed(get, set), action: null, log: prolonger(get(), get().battle!.log, faits.map((e) => evDAction('objet', 'ramassage', e, active.id))) } });
        bus.emit(EVT.SCENE_DIRTY);
        return;
      }
      // Clé = `<actionId>:eff:<index dans flowEffects(action.flow)>` (cf. `entityPickables`) : c'est l'ACTION authorée
      // qu'on grappille, une feuille donneuse (`giveTrapping`, feuille d'argent) encore jouable. L'effet de JEU donne (#2312) ;
      // une feuille LITTÉRALE ne porte aucun canal de dés : le retrait de la feuille ramassée qui suit ne peut pas passer
      // devant un dé (#1508).
      const [actionId, , idxStr] = key.split(':');
      const action = actionsAuthorees(ent, s.flags).find((a) => a.id === actionId)!;
      const idx = Number(idxStr);
      const eff = flowEffects(action.flow)[idx];
      if (eff.type === 'giveTrapping') remettreLeDon(get, set, eff, active.id);
      else nePeutPasDifferer(applyEffects(get, set, [eff]), 'ramasserLObjet');
      // La feuille prise se FERME par un drapeau (`cleFeuilleRamassee`), jamais en réécrivant le Flow de
      // l'action : le document de scène est de la DONNÉE d'auteur, l'état de la partie vit dans les
      // drapeaux — et c'est le même drapeau que la fouille en exploration lit pour ne pas redonner ce
      // qui est déjà pris (`flowRestant`).
      set((s) => ({ flags: { ...s.flags, [cleFeuilleRamassee(entityId, action.id, idx)]: true } }));
      // Pool de ramassables vidé : `consume` → le décor disparaît ; sinon il reste (ses Effets non-objet
      // — journal/document — restent fouillables en exploration ; pas de sens à les grappiller en combat).
      const apres = get();
      if (action.consume && entityPickables(apres.scene, ent, apres.flags, objetDuNarratif(apres.campaignNarratif, apres.catalogue), apres.objetsAuSol, apres.catalogue).length === 0) {
        removeEntity(get, set, entityId);
        set({ battle: { ...markActed(get, set), action: null, log: prolonger(get(), get().battle!.log, [evDuGeste('objet', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'ramassage' } })]) } });
      } else {
        set({ scene: { ...scene }, battle: { ...markActed(get, set), action: null, log: prolonger(get(), get().battle!.log, [evDuGeste('objet', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'ramassage' } })]) } });
      }
      bus.emit(EVT.SCENE_DIRTY);
    },
    // ── Guérison (LDB 09 l.254-269) — soin de Blessures / arrêt d'Hémorragie ──
    ouvrirLaGuerison: (targetId: string, voulu?: SoinPret) => {
      // La barre du geste (`barreDuGeste`) ; le Soin armé.
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active: healer, battle } = barre;
      if (refuseParSonEntree(get, set, 'soins', healer, battle)) return;
      if (battle.action !== 'soins') return void refuserGesteDuSiege(get, set, { motif: 'soinNonArme' }); // le commit du mode armé (`HEAL_MODE`)
      const target = inBattleId(battle, targetId);
      if (!target) return void refuserGesteDuSiege(get, set, { motif: 'patientIntrouvable' });
      if (!campAuContact(get().scene, battle, healer).some((c) => c.id === target.id)) return void refuserGesteDuSiege(get, set, { motif: 'patientHorsDeContact', qui: nomDe(target) });
      // Le soin `voulu` de l'IA (`gestesDeLIA.soigner`), sinon l'acte d'ouverture : le premier que le soigneur ouvre sur la cible ; il se change par `jetRegler('cascade', 'acte')`.
      const ouverture = ouvertureDuSoin(get(), healer, target);
      if (!estUneOuverture(ouverture)) return void refuserGesteDuSiege(get, set, ouverture);
      set({ battle: { ...battle, action: null } });
      ouvrirLeSoin(get, set, voulu ?? soinOuvert(get(), healer, target, ouverture));
    },
    // ── Contre-mesure « Asperger d'eau » (MDG 82 l.19, #497 ; VDM 63 l.65) ──

    /** « Asperger d'eau » : Action DIRECTE (aucun jet, aucune modale) — pose `wateredThisRound` sur
     *  la cible, lui joue ses effets `onAsperge`, dépense le contenant et l'Action. `cibleId` explicite (choix
     *  parmi plusieurs candidats) sinon le 1ᵉʳ candidat éligible (MÊME patron que `servirLePoste`).
     *  Candidats : `ciblesAAsperger`. */
    aspergerDEau: (cibleId?: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active || battle.acted || !canTakeAction(active, get().catalogue)) return;
      const cat = get().catalogue;
      const candidates = ciblesAAsperger({ active, battle, scene: get().scene, campaignNarratif: get().campaignNarratif }, cat);
      const target = cibleId ? candidates.find((c) => c.id === cibleId) : candidates[0];
      if (!target) return;
      const lignes = [entreeDeGeste({ id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'aspersion' }, cible: { id: target.id, nom: nomDe(target) } })];
      const contenant = garanti(active.items?.find((it) => itemCapability(it, 'waterContainer')), 'aspersion', 'contenant d’eau');
      retirerLesUnites(active, { [contenant.uid]: 1 }, lignes, { entite: { kind: 'action', id: 'aspersion' } }, cat);
      target.wateredThisRound = true;
      emitCombatEvent('onAsperge', { get, set, battle, self: target, audience: [target], sink: (e) => lignes.push(e), triggerCtx: { victim: active } });
      finishPlayerAction(get, set, { auteur: active.id, action: 'aspersion' }, lignes, 'detail');
    },
    // CRB 032 l.49
    secourirUnNoye: (cibleId: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      if (refuseParSonEntree(get, set, 'sauvetage-d-un-noye', active, battle)) return;
      const noye = noyesASecourir(get().scene, battle, active, get().catalogue).find((c) => c.id === cibleId);
      if (!noye) return void refuserGesteDuSiege(get, set, { motif: 'sansCandidat' });
      secourirLeNoye(get, set, active, noye);
    },
    /** Qui se sert de l'objet `uid` (`utilisateurDeLObjet`) l'utilise (potion, drogue, bandage, outil, pièce servie), dans son usage
     *  `vise`, celui par défaut sans lui (`usageDeLObjet`), Action gratuite
     *  (LDB 13 l.106) : consommé AVANT l'effet (dose unique) sauf s'il est réutilisable (`usageConsommeLObjet`), son Flow joué par la voie du contexte (`runConsumable` : un
     *  Test « au boire » devient en combat une étape de cascade influençable, hors combat il ouvre sa modale), et le Mouvement du Tour pris quand il s'en paie (`usagePayeDuMouvement`). En combat,
     *  l'actif à sa barre ; hors combat, un héros du groupe depuis sa fiche. */
    utiliserLObjet: (uid: string, vise?: UsageVise) => {
      const porteurId = utilisateurDeLObjet(get(), uid);
      if (!porteurId) return void refuserGesteDuSiege(get, set, { motif: 'objetSansPorteur' });
      const s = get();
      const battle = s.battle;
      const porteur = membreParId(s, porteurId);
      const it = porteur?.items?.find((i) => i.uid === uid) ?? posteDeLaBataille(uid, battle?.combatants ?? [])?.poste.item;
      if (!porteur || !it) return void refuserGesteDuSiege(get, set, { motif: 'objetHorsDesHeros' });
      if (refuseSi(get, set, (s) => refusHorsDuJeu(s, porteur))) return;
      if (battle) {
        const refus = refusDuTourDe(s, porteurId, { motif: 'consommableHorsDuTour', qui: nomDe(porteur) });
        if (refus) return void refuserGesteDuSiege(get, set, refus);
      }
      const resolveTrapping = objetDuNarratif(s.campaignNarratif, get().catalogue);
      const vu = usageDeLObjet(it, resolveTrapping, get().catalogue, vise);
      const flow = vu && consommableDe(it, resolveTrapping, get().catalogue, vu.vise);
      if (!flow) return void refuserGesteDuSiege(get, set, { motif: 'objetNonConsommable', objet: dataLabel(it.label) });
      if (refuseSi(get, set, (s) => refusDeConsommer(s, porteur, it, flow, vu.vise))) return;
      const entite = entiteDAction('usage-objet')!;
      const { perdu, suites } = payerLUsage(get, set, porteur, it, vu.vise);
      gacherLaVisee(battle, porteur, 'action', s.catalogue); // LDB 14 l.61
      if (battle && usagePayeDuMouvement(it, resolveTrapping)) set({ battle: { ...battle, movementUsed: mountMovement(battle, porteur, echelleDe(s.scene)), reachable: new Map() } });
      set(touchActors(get()));
      journaliser(get, set, [...(perdu.length ? perdu : [entreeDeGeste({ id: porteur.id, nom: nomDe(porteur) }, { verbe: 'utiliser', objet: objetTenu(it) })]), ...suites], 'objet', { actorId: porteur.id, entite });
      const avant = comptePorteursDeSuite(get());
      runConsumable(get, set, garanti(membreParId(get(), porteurId), porteurId, 'porteur de l’objet utilisé'), it, { vise: vu.vise });
      const minutes = minutesDeLUsage(it, resolveTrapping);
      if (minutes !== undefined) cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'avancerHorloge', minutes }]); // CRB 031 l.50
      const b = get().battle;
      // Les lignes du Flow (inline) rejoignent le journal du combat.
      if (b) set({ battle: { ...b, action: null, log: prolonger(get(), b.log, drainPendingLog(get, set)) } });
      bus.emit(EVT.SCENE_DIRTY);
    },
  } satisfies FabriqueDuNoyau;
}
