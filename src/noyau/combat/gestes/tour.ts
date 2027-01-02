/** Les gestes du tour. */
import type { Get, Set } from '../../flowTypes';
import type { FabriqueDuNoyau } from '../../machinerieDuNoyau';
import { actorIn, inBattleId } from '../../monde/combatants';
import { caseDeLaMontureEmportee } from '../deplacement';
import { adversairesEngages } from '../surnombre';
import { activeCombatant } from '../arme';
import { actionDePlusOfferte, endTurnArmed, ouvrirLActionDePlus, refusDAcheterUneAction, turnEconomyStamp, wastesAction } from '../../endTurnGuard';
import { catalogueDu } from '../../../engine/catalogueDu';
import { advanceTurn, maybeRunEnemyTurn } from '../passageDuTour';
import { barreDuGeste } from './porte';
import { refuserGesteDuSiege } from '../../refusVisible';
import { refusDeLOffreHorsDuTour } from '../../verbesDeLaBarre';
import { controlsCombatant, decidingSeat, seatInfluences } from '../../netOwnership';
import { entiteDAction, evDuGeste, journaliser, prolonger } from '../../combatLog';
import { entreeDeGeste } from '../../../engine/journal';
import { tickCombatAuto } from '../../combatAuto';
import { actionDuVerbe, entreeDe } from '../../../data/schemas/catalogue/catalogue';
import { canTakeAction } from '../../../engine/porteeDUnTest';
import { markActed } from '../tourPilote';
import { nomDe } from '../../../engine/nom';
import { cleDeLaMeilleureDefense, competenceDeDefenseDe } from '../choixDeDefense';
import type { IdDeCompetenceDeDefense, IdDeCombattant, IdDAffliction, IdDeGesteOffert, IdDeCondition } from '../../designations';
import { entreeDeFait } from '../../../engine/faits';
import { campSpend, spendableAdvantage } from '../advantagePool';
import { EVT, bus } from '../../bus';
import { faireEntrerLaRencontre, ouvrirUnCombat } from '../ouverture';
import { type OptionDeDetermination, depenseDeDetermination } from '../determination';
import { refusDeDepenserLaDetermination, testEtenduSansCritiques } from '../../determinationDuJet';
import { gacherLaVisee, gestesAuGreDe } from '../../visee';
import { jetImmunise } from '../../rollFlowSpecs';
import { touchActors } from '../../combatOrParty';
import { corrompreParLaChance } from '../../corruptionFlow';
import { libererLesPnjsHeberges } from '../../cascade';
import { passerLeTestSansObjet } from '../../piloteDeCascade';
import { ouvrirLaRecuperation, refusDeJouerLeGesteOffert, refusDeSeRemettre, secourirLaCoque } from './offerts';
import { garanti } from '../../../lib/garanti';
import { minutesDePriere, rompreSesPrieres } from '../../effets/soins';
import { consignerLeGesteGratuit } from '../../../engine/gesteOffert';
import { payerLeProdige } from '../../../engine/petitsProdiges';
import { crochetDuTourPerdu, prendreToutLeMouvement } from '../../mount';
import { echelleDe } from '../../../geometry/grid';
import { pnjsEnVue } from '../../visionDuGroupe';
import { lancerLeGesteOffert } from '../../consumableFlow';
import { ouvrirLaReparation } from '../../reparationDesStructures';
import { isStructure } from '../../../engine/structures';
import { isVehicle } from '../../../engine/coque';
import { hebergerLePnjGarde } from '../../combatPlacement';
import { decorVise } from '../../monde/decorVise';
import { drainPendingLog } from '../../effets/journal';
import { checkBattleOver } from '../finDeCombat';
import type { Combatant } from '../../../engine/types';
import type { GestesDe } from '../../classesDesActions';
import { isOutOfAction } from '../../../engine/poseDesEtats';

/** La monture Brisée de l'actif part avec lui (`caseDeLaMontureEmportee`), Désengagée d'abord : libre, elle repart aussitôt ; sinon le
 *  joueur tranche. Faux quand rien n'a bougé. AA 67 l.48 ; LDB 15 l.43-49 */
function laMontureLEmporte(get: Get, set: Set, id: string): boolean {
  const { battle } = get();
  const cavalier = inBattleId(battle, id);
  const but = cavalier && caseDeLaMontureEmportee(get, cavalier);
  if (!battle || !but) return false;
  const engage = () => adversairesEngages({ active: cavalier, battle }, get().catalogue).length > 0;
  const etaitEngage = engage();
  set({ battle: { ...battle, action: null } });
  get().cliquerLaCaseDuCombat(but, { confirm: true });
  const { pendingCascade: pc } = get();
  if (pc?.participants[pc.cursor].kind === 'desengagement' || get().battle?.movementUsed !== battle.movementUsed) return true;
  return etaitEngage && !engage() && laMontureLEmporte(get, set, id);
}

/** Les verbes de la barre que `gestesDuTour` joue. */
export interface VerbesDeLaBarreDuTour {
  /** « Sur la défensive » sur la Compétence `competence` (`competencesDeDefense`), sans elle celle de la meilleure défense.
   *  LDB 13 l.108-110 ; CRB 034 l.43-45 */
  prendreLaDefensive: (competence?: IdDeCompetenceDeDefense) => void;
  /** L'Action de plus que l'actif tient d'un passif (`actionDePlusOfferte`), son Action prise. ADE II 21 l.236 */
  prendreLActionDePlus: () => void;
  /** Une Action de plus, achetée à la réserve d'Avantage du camp, une fois par Tour (`refusDAcheterUneAction`). AA 84 l.37 */
  acheterUneAction: () => void;
  /** FIN DU TOUR (spec §1c-bis COIN) : finir avec l'Action intacte ARME la fin (`armerLaFinDuTour`, empreinte de
   *  l'économie du tour, répliquée), le geste suivant passe la main. */
  terminerLeTour: () => void;
}

/** Les actions que `gestesDuTour` joue. */
export interface GestesDuTour {
  /** `porteurId` tente, en combat, de se remettre par un Test de `affliction`, un État qu'il porte (LDB 16 l.66, l.84), ou combat un État ou
   *  un Critique du véhicule `coqueId` dont il est l'équipage (MDG 67 l.27, MDG 68 l.24, MDG 70 l.25, l.41). `autrement` : par l'autre Test que l'État offre
   *  (`recover.autrement`, EDOC 043 l.47). */
  seRemettre: (porteurId: IdDeCombattant, affliction: IdDAffliction, coqueId?: IdDeCombattant | null, autrement?: boolean) => void;
  /** `porteurId` joue le geste `gesteId` qu'il joue à son gré (`gestesAuGreDe`), sur l'adversaire en vue `cibleId` quand
   *  le geste en vise un : en combat pour sa part du tour, comme hors combat (MSRC 10 l.113 ; VDM 63 l.149). */
  jouerLeGesteOffert: (porteurId: IdDeCombattant, gesteId: IdDeGesteOffert, cibleId?: IdDeCombattant) => void;
  /** Dépense un Point de Détermination de `combattantId` pour l'une de ses options, l'État `etat` pour le
   *  retrait (LDB 17 l.59-61). */
  depenserLaDetermination: (combattantId: IdDeCombattant, option: OptionDeDetermination, etat?: IdDeCondition) => void;
  /** Coop : pose (`levee`) ou retire la demande de pause du prochain début de Round (fenêtre Chance), du siège qui
   *  joue le geste. */
  leverLaMain: (levee: boolean) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  prendreLaDefensive: { classe: 'invité', qui: 'main' },
  prendreLActionDePlus: { classe: 'invité', qui: 'main' },
  acheterUneAction: { classe: 'invité', qui: 'main' },
  terminerLeTour: { classe: 'invité', qui: 'main' },
  seRemettre: { classe: 'invité', qui: 'arg0' },
  jouerLeGesteOffert: { classe: 'invité', qui: 'arg0' },
  depenserLaDetermination: {
    classe: 'invité', qui: (s, siege, [id]) => typeof id === 'string' && seatInfluences(s, siege, id),
    sujets: [0],
  },
  leverLaMain: { classe: 'invité', qui: 'toujours' },
} as const satisfies GestesDe<VerbesDeLaBarreDuTour & GestesDuTour>;

/** Les gestes du tour : l'ouvrir, le jouer, le rendre. */
export function gestesDuTour(get: Get, set: Set) {
  /** Rend son Action à `active` par le geste `id` (`ouvrirLActionDePlus`), qui rompt sa prière. LDB 43 l.97 */
  const rendreLAction = (active: Combatant, id: string, plus: { actionAchetee?: true } = {}): void => {
    rompreSesPrieres(get, set, active.id);
    const battle = garanti(get().battle, active.id, 'combat de l’Action rendue');
    set({ battle: { ...ouvrirLActionDePlus(active, battle, get().catalogue), ...plus, action: null, moveSnapshot: null, log: prolonger(get(), battle.log, [evDuGeste('detail', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id } })]) } });
  };
  return {
    // Le garde-fou « tour gâché » (spec §1c-bis COIN) : finir avec l'Action intacte ARME la fin, le geste suivant
    // passe la main. L'IA et les flux internes passent, eux, par `advanceTurn`.
    terminerLeTour: () => {
      const s = get();
      const b = s.battle;
      const active = b ? activeCombatant(b) : undefined;
      if (active && laMontureLEmporte(get, set, active.id)) return;
      if (b && active && wastesAction(active, b, s.pendingCleave, catalogueDu(s)) && !endTurnArmed(b) && !minutesDePriere(s, active.id)) { s.armerLaFinDuTour(); return; }
      advanceTurn(get, set);
    },
    /** ARMEMENT du garde-fou « tour gâché » : le 1er geste de fin de tour EMPREINT l'économie du tour
     *  (`turnEconomyStamp`), le 2ᵉ passe la main. L'état vit dans `battle` — donc répliqué (l'invité
     *  voit son propre armement revenir de l'hôte) et lisible par la plaque de sortie. */
    armerLaFinDuTour: () => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      set({ battle: { ...barre.battle, endTurnArmed: turnEconomyStamp(barre.battle) } });
    },
    /** DEMANDE DE PAUSE au prochain Round, POSÉE (`levee`) ou RETIRÉE PAR SON SIÈGE : le siège vient de `decidingSeat`
     *  (le siège agissant quand l'hôte applique l'intent d'un invité, sinon le siège local), jamais d'un argument — la
     *  demande d'un joueur ne peut pas être signée d'un autre. Le retrait est gratuit : tant que le Round n'a pas tourné,
     *  un joueur qui s'est ravisé rend la table à son enchaînement ; il ne retire QUE son siège, la pause tient tant
     *  qu'un autre siège la demande. Refusée, et dite, au verdict de l'offre qui la déclare (`pause`). */
    leverLaMain: (levee: boolean) => {
      const b = get().battle;
      if (!b) return;
      const refus = refusDeLOffreHorsDuTour(get(), 'pause');
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const seat = decidingSeat(get());
      const deja = b.handRaisedBy ?? [];
      if (deja.includes(seat) === levee) return;
      const handRaisedBy = levee ? [...deja, seat] : deja.filter((s) => s !== seat);
      set({ battle: { ...b, handRaisedBy } });
      journaliser(get, set, [entreeDeGeste(null, { verbe: 'demanderLaPause', levee })], 'information');
    },
    /** Reprise après un CHANGEMENT DE CADENCE en plein combat. Le passage en Auto/Rapide ne traverse NI la boucle de tours NI la
     *  souscription de `combatAuto` (aucun `set`) : le combat se figeait sur le tour courant. On RÉ-ENTRE donc
     *  explicitement : `tickCombatAuto` auto-résout une éventuelle modale ouverte, `maybeRunEnemyTurn` joue le
     *  tour de l'acteur si l'IA le pilote. La reprise requiert un combat en cours. */
    reprendreLaCadence: () => {
      const b = get().battle;
      if (!b || b.over) return;
      tickCombatAuto(get, set);
      maybeRunEnemyTurn(get, set);
    },
    // LDB 13 l.108-110 ; CRB 034 l.43-45
    prendreLaDefensive: (competence?: IdDeCompetenceDeDefense) => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active) return;
      if (!canTakeAction(active, get().catalogue)) return; // Sonné : pas d'Action (LDB 16 l.125)
      const cle = competence ?? cleDeLaMeilleureDefense(active, get().catalogue);
      const choisie = competenceDeDefenseDe(battle, active, cle, get().catalogue);
      if (!choisie) return;
      active.defensiveStance = choisie;
      set({ battle: { ...markActed(get, set), action: null, log: prolonger(get(), get().battle!.log, [evDuGeste('defensive', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'defensive' } })]) } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    /** L'Action de plus de l'actif (`actionDePlusOfferte`) : son Action lui est rendue, ses gestes d'avant restent faits
     *  (`ouvrirLActionDePlus`). ADE II 21 l.236 */
    prendreLActionDePlus: () => {
      const battle = get().battle;
      const active = battle && activeCombatant(battle);
      if (!battle || battle.over || !active || !actionDePlusOfferte(active, battle, get().catalogue)) return;
      rendreLAction(active, 'action-de-plus');
      bus.emit(EVT.SCENE_DIRTY);
    },
    // AA 84 l.37
    acheterUneAction: () => {
      const battle = get().battle;
      const active = battle && activeCombatant(battle);
      const cat = get().catalogue;
      const cout = entreeDe('actions', 'action-supplementaire', cat)?.coutEnAvantage;
      if (!battle || battle.over || !active || cout === undefined || refusDAcheterUneAction(battle, active, cat) || spendableAdvantage(battle, active) < cout) return;
      const prix = campSpend(get, active, cout);
      active.sansGainDElan = 'tour';
      rendreLAction(active, 'action-supplementaire', { actionAchetee: true });
      if (prix) journaliser(get, set, [entreeDeFait(active, prix, { entite: { kind: 'action', id: 'action-supplementaire' } })], 'detail', { actorId: active.id });
      bus.emit(EVT.SCENE_DIRTY);
    },
    lancerLeCombat: (encounterId, onVictory, opts) => ouvrirUnCombat(get, set, encounterId, onVictory, opts),
    faireEntrerLaRencontre: (encounterId) => faireEntrerLaRencontre(get, set, encounterId),
    /** Dépense un Point de Détermination du combattant `combattantId` pour l'une de ses options (LDB 17 l.59-61 ; LDB 09 l.485),
     *  l'actif à sa barre, un défenseur à sa modale, le porteur d'un jet de Psychologie dans sa fenêtre
     *  (`fenetreDeDetermination`), un acteur de l'IA Brisé qui se ressaisit : verdict `refusDeDetermination`, celui de
     *  l'immunité `refusDImmunite`, dit au siège qui pilote le porteur (`controlsCombatant`), muet pour un acteur de
     *  l'IA ; les Critiques et l'ivresse ignorés durent des Rounds, et se refusent hors combat, sauf les Critiques au Test étendu
     *  de qui le peut (`testEtenduSansCritiques`, HEPG 45 l.73). L'immunité frappe le jet de
     *  Psychologie ouvert du porteur (`jetImmunise`). Qui s'éveille à son tour y prend ce que `loseTurn` lui doit (`crochetDuTourPerdu`). */
    depenserLaDetermination: (combattantId: string, option: OptionDeDetermination, etat?: string) => {
      const s = get();
      const porteur = actorIn(s, combattantId);
      if (!porteur) return;
      const refus = refusDeDepenserLaDetermination(s, porteur, option, etat);
      if (refus) {
        if (controlsCombatant(s, porteur)) refuserGesteDuSiege(get, set, refus);
        return;
      }
      const horsDeCombat = isOutOfAction(porteur, s.catalogue);
      const etendu = option === 'ignorerLesCritiques' ? testEtenduSansCritiques(s, porteur) : null;
      const lignes = depenseDeDetermination(porteur, option, etat, s.gameTime, s.catalogue, !!etendu);
      if (!lignes) return; // rien à lever : le point n'est pas débité
      gacherLaVisee(s.battle, porteur, 'autre', s.catalogue);
      const jet = option === 'immuniserALaPsychologie' ? jetImmunise(get(), porteur) : null;
      set({ ...jet?.patch, ...etendu, ...touchActors(get()) });
      journaliser(get, set, lignes, 'information', { actorId: porteur.id, entite: entiteDAction(actionDuVerbe(s.catalogue, option)) });
      for (const l of lignes) if (l.sorte === 'fait' && l.fait.genre === 'reserve') corrompreParLaChance(get, set, porteur, l.fait);
      const eveille = horsDeCombat ? inBattleId(get().battle, porteur.id) : undefined;
      if (eveille && !isOutOfAction(eveille, s.catalogue)) crochetDuTourPerdu(get, set).onTourPerdu(eveille); // VDM 10 l.139
      passerLeTestSansObjet(get, set);
      bus.emit(EVT.SCENE_DIRTY);
    },
    seRemettre: (porteurId: string, affliction: string, coque?: string | null, autrement = false) => {
      const s = get(), coqueId = coque ?? undefined;
      const porteur = actorIn(s, porteurId);
      if (!porteur) return;
      const refus = refusDeSeRemettre(s, porteur, affliction, coqueId, autrement);
      if (!refus && coqueId !== undefined) return secourirLaCoque(get, set, porteur, affliction, garanti(inBattleId(s.battle, coqueId), coqueId, 'véhicule secouru'));
      if (!refus) return ouvrirLaRecuperation(get, set, porteur, affliction, autrement);
      if (controlsCombatant(s, porteur)) refuserGesteDuSiege(get, set, refus);
    },
    jouerLeGesteOffert: (porteurId: string, gesteId: string, cibleId?: string) => {
      const s = get();
      const porteur = actorIn(s, porteurId);
      if (!porteur) return;
      const refus = refusDeJouerLeGesteOffert(s, porteur, gesteId, cibleId);
      if (refus) {
        if (controlsCombatant(s, porteur)) refuserGesteDuSiege(get, set, refus);
        return;
      }
      const offert = garanti(gestesAuGreDe(s, porteur, s.catalogue).find((g) => g.id === gesteId), gesteId, 'geste offert admis');
      const { cout, prix } = offert.effet.gesteOffert;
      const { coque } = offert;
      if (!s.battle && coque && isStructure(coque)) return ouvrirLaReparation(get, set, porteur, coque);
      if (prix !== undefined) payerLeProdige(porteur, prix);
      if (s.battle && coque && isVehicle(coque)) consignerLeGesteGratuit(coque, offert.ref, s.battle.round);
      if (s.battle && cout === 'mouvement') set({ battle: { ...s.battle, ...prendreToutLeMouvement(s.battle, porteur, echelleDe(s.scene), s.catalogue), action: null } });
      else if (s.battle && cout === 'gratuit') consignerLeGesteGratuit(porteur, offert.ref, s.battle.round);
      else if (s.battle) set({ battle: { ...markActed(get, set), action: null } });
      const auPNJ = actorIn(s, cibleId ?? porteurId) ? undefined : pnjsEnVue(s).find((c) => c.id === cibleId);
      lancerLeGesteOffert(get, set, porteur, offert, cibleId === undefined ? undefined : garanti(auPNJ ? hebergerLePnjGarde(get, set, s.scene?.id, auPNJ) : actorIn(s, cibleId) ?? decorVise(s.scene, cibleId, s.catalogue), cibleId, 'cible du geste offert'));
      journaliser(get, set, [], undefined, { extra: drainPendingLog(get, set) });
      if (get().battle) checkBattleOver(get, set);
      else libererLesPnjsHeberges(get, set);
      bus.emit(EVT.SCENE_DIRTY);
    },
  } satisfies FabriqueDuNoyau;
}
