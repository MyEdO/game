/** Les étapes d’un duel : canalisation, contact, empoignade, parade et munitions. */
import { traitsPortes } from '../../engine/talentsPossedes';
import { nomDe } from '../../engine/nom';
import { chainStep } from '../enchainerEtape';
import { journaliser } from '../combatLog';
import { t as tr } from '../../i18n';
import { entreeDeFait, type Applique } from '../../engine/faits';
import { persistHullWounds } from '../voyageEnMer/coque';
import { amortirLeCoup, armeADesarmer } from '../../engine/combat';
import { armePlusLongue } from '../../engine/engagement';
import { cleDeLaPriseResolue, clearGrapple, type IssueDEmpoignade } from '../../engine/grapple';
import { groupAdvantage } from '../../engine/advantagePool';
import { gagnerALOppose } from './advantagePool';
import { jouerLAgression } from '../declenchement';
import { rejouer } from '../infraction';
import { seuilAtteint } from '../../engine/traits/dispatch';
import { resolveFormula } from '../../engine/formule';
import { purgeExpiredSummons } from '../summonFlow';
import { payerLUsage } from '../consumableFlow';
import { hydrateTR, estJete } from '../../engine/tests';
import { dataLabel } from '../../data/schemas/dataLabel';
import { actorIn, inBattleId, porteurParId, coqueParId } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { touchActors } from '../combatOrParty';
import { crochetDuSol } from '../objetsAuSol';
import { crochetsDeBlessure } from './perteHorsCoup';
import { retirerLEtat } from '../../engine/poseDesEtats';
import { attaqueDeCle } from '../../engine/creatureAttacks';
import { issueDeTest } from '../../engine/issueDeTest';
import { rangeeADistance, rangeeDeDispersion } from '../../engine/scatter';
import { TIME_COST } from '../../engine/timeCost';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { opPsy } from '../../engine/psych/opsPsy';
import { pouvoirDeLObjet } from '../../engine/consumables';
import { bus, EVT } from '../bus';
import { emitCombatEvent } from '../combatEvents';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import { drainPendingLog, revealPurpose } from '../effets/journal';
import { MAIN_RENDUE } from '../effets/marche';
import { appliquerLaRecuperation, issueDeLaRecuperation } from './recover';
import { issueDeLEtape } from './jetDuTestDeclenche';
import { pousserSauvegarde } from './hitModifiers';
import { gratuiteDeLaPrise, payerLaGratuiteDeLaPrise } from '../effetsDeManoeuvre';
import { ciblesGagnees } from '../combatManeuvers';
import { resolveDistraire, resolveBattement } from '../battement';
import { oppositionDeLEtape } from '../jetDeLEtape';
import { idDansLaSequence, choiceStep } from '../rollSeam';
import { pushDie } from '../etapesSansTest';
import { participantsDuJet } from '../jetDeGroupe';
import type { PartDeTable } from '../tablesPosees';
import { entreeDeConsequencePerdue, entreeDeGeste } from '../../engine/journal';
import type { EntreeDuJournal } from '../../engine/journal';
import { INCIDENT_EVITE_KIND } from './oups';
import { appliquerLeDeDeLaCasse, appliquerLIncidentEvite } from './etapesDeLaCasse';
import { appliquerLaCibleDuSortDetourne, CIBLE_DU_SORT_DETOURNE_KIND } from './sortDetourne';
import { entrepris } from '../gardesDuTest';
import { appliquerLaFocalisation } from './tourDeLIA';
import { appliquerLaPerte } from './tirsPreventifs';
import { jouerLeDesarmer, faireTomber } from './desarmement';
import { lancerLeSortGaranti } from './lancement';
import { denouerLeCoupRetenu } from './porterLeCoup';
import { conclureLaConscience, reprendreApresSauvegarde, renvoyerLeCoup } from './critiquesDuCoup';
import {
  VISEE_KIND,
  RECHARGE_KIND,
  DISSIPATION_KIND,
  FRENESIE_KIND,
  FOCALISATION_KIND,
  APPROCHE_KIND,
  COURSE_KIND,
  appliquerLaRecharge,
  viser,
  appliquerLaFrenesie,
  appliquerLApproche,
  appliquerLaCourse,
  payerLesActions,
  reprendreLeClic,
} from './etapes';
import { appliquerLaChanson } from './chansonDeMarin';
import { CHANSON_KIND } from '../conseilDeBord';
import { PERTE_DE_FOCALISATION_KIND } from './focalisation';
import { CORPS_A_FRAPPER_KIND, RENONCER_A_LA_FRAPPE, porterLaFrappe, etapeDEmpoignade, GRAPPLE_SOURCE, resolveGrappleWin } from './deplacement';
import {
  DECLARATION_DE_CONTRE_SORT_KIND,
  CONTRE_SORT_KIND,
  appliquerLaDissipation,
  appliquerLaDeclarationDeContreSort,
  appliquerLeContreSort,
} from './contreSort';
import { mancheDeLEquipage, presse, compterLArret, saggrave } from './equipage';
import { departagerLElan, ouvrirLaDispersion } from './crochets';
import { jouerLInfluence, opsDeLAction } from './coup';
import { immuniseALaPeurDe } from './psychologie';
import { perdreToutLElan, applyAuContact } from './tourPilote';
import { glisseDeLaMain, confierLaSuiteDeLEtape } from './attaque';
import { manquerLActeHostile } from './protection';
import { castSpell } from './incantation';
import { rendreLaTouche } from './apresLeLancer';
import { jouerLaManoeuvre } from './passive';
import { jouerLeSouffle, checkBattleOver, completeFlee } from './finDeCombat';
import { SUITES_DE_LA_LANGUE, jouerLaSuiteDeLaLangue } from './gratuites';
import type { SuiteDeLaLangue } from './gratuites';
import { coupEnCours } from './defense';
import { refusDuDetourne } from './arme';
import { avecLaTouche, corpsDuRenvoi, coupDeLAmorti, rattraperLeCoup } from './deroulementDesCritiques';
import { METRES_PAR_UNITE } from './zoneDuSort';
import { reglerLIncantation } from '../etapeDIncantation';
import { COND } from '../../engine/etatsNommes';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  'incantation', 'mouvementDeFuite', 'sauvegarde', 'absorption', 'amortiDuCoup', 'cibleDuRenvoi', 'casseDArme', 'jetDeMaladresse', 'toucheDeMaladresse',
  INCIDENT_EVITE_KIND, 'deDuSort', 'sortAuHasard', CIBLE_DU_SORT_DETOURNE_KIND, 'epreuveDOption', 'dispersionDe', 'souffleDeSort', VISEE_KIND, RECHARGE_KIND, DISSIPATION_KIND,
  FRENESIE_KIND, CHANSON_KIND, FOCALISATION_KIND, PERTE_DE_FOCALISATION_KIND, APPROCHE_KIND, COURSE_KIND, 'liberation', 'distraire', 'intimider',
  'desarmer', 'battement', 'protection', 'mainEnsanglantee', 'pointage', 'manoeuvre', 'auContact', 'issueDAuContact', 'suiteDeLaLangue',
  CORPS_A_FRAPPER_KIND, 'ouvertureDEmpoignade', 'empoignade', 'issueDEmpoignade', DECLARATION_DE_CONTRE_SORT_KIND, CONTRE_SORT_KIND,
] as const;

/** Les étapes d’un duel : canalisation, contact, empoignade, parade et munitions. */
export const APPLIERS_DU_DUEL = {
  // Le jet jugé par ses gardes revient à l'incantation qui les attend. VDM 75 l.211
  incantation: entrepris((_get, set, step) => {
    if (step.committed) return undefined;
    set(({ pendingCascade: pc }) => ({ pendingCascade: pc && { ...pc, participants: pc.participants.map((st) => (st.id === step.id ? step : st)) } }));
    return { suite: [] };
  }),
  [RECHARGE_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaRecharge(get, set, { ...step, result: step.result }) } : {}),
  // CRB 036 l.175
  [VISEE_KIND]: (get, set, step, tireur) => {
    const cible = tireur && step.chosen !== undefined ? inBattleId(get().battle, String(step.chosen)) : undefined;
    if (tireur && cible) viser(get, set, tireur, cible);
  },
  [DISSIPATION_KIND]: entrepris((get, set, step) => (estJete(step.result) ? { applique: appliquerLaDissipation(get, set, { ...step, result: step.result }) } : {})),
  [FRENESIE_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaFrenesie(get, set, { ...step, result: step.result }) } : {}),
  [CHANSON_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaChanson(get, set, { ...step, result: step.result }) } : {}),
  [FOCALISATION_KIND]: entrepris((get, set, step) => (estJete(step.result) ? { applique: appliquerLaFocalisation(get, set, { ...step, result: step.result }) } : {})),
  [PERTE_DE_FOCALISATION_KIND]: (get, set, step) => (step.de?.result ? { applique: appliquerLaPerte(get, set, step, step.de.result.total) } : {}),
  [APPROCHE_KIND]: (get, set, step) => {
    if (estJete(step.result)) appliquerLApproche(get, set, { ...step, result: step.result });
    return {};
  },
  [COURSE_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaCourse(get, set, { ...step, result: step.result }), dejaDites: true } : {}),
  // L'État `meta.etat` retiré (`issueDeLaRecuperation`), puis l'Action du testeur (`payerLesActions`). LDB 16 l.66, l.84 ;
  // ZI 13 l.51. L'État d'un véhicule (`meta.hullId`) est levé par son équipage ; en voyage, une manche suit l'autre.
  liberation: (get, set, step, hero) => {
    const coqueId = step.meta?.hullId;
    const porteur = garanti(coqueId === undefined ? hero : coqueParId(get(), String(coqueId)), step.id, 'porteur de la récupération');
    if (step.couture) return mancheDeLEquipage(get, set, porteur, step.meta ?? {});
    const etat = String(step.meta?.etat);
    if (!get().battle && !step.meta?.auRound && presse(etat, get().catalogue)) compterLArret(get, set, porteur, TIME_COST.combatRound);
    const bande = step.participants?.flatMap((p) => (p.result ? appliquerLaRecuperation(get, set, porteur, etat, { success: p.result.success, netSL: Math.max(0, p.result.sl) * (p.meta?.hommes ?? 1) }, step.meta?.source) : []));
    if (!bande && !estJete(step.result)) return {};
    const applique = bande ?? issueDeLaRecuperation(get, set, porteur, { ...step, result: garanti(estJete(step.result) ? step.result : undefined, step.id, 'jet de la récupération') });
    if (get().battle || coqueId === undefined) return { applique: [...applique, ...payerLesActions(get, set, [garanti(step.actorId, step.id, 'testeur'), ...participantsDuJet(step)], step.meta?.source)] };
    persistHullWounds(get, set);
    const { catalogue, travelPlan } = get();
    if (step.meta?.auRound || !presse(etat, catalogue)) return { applique };
    const { arretDuJour = { minutes: 0, perdues: 0, essais: 0 } } = travelPlan ?? {};
    if (travelPlan && !saggrave(etat, catalogue)) set({ travelPlan: { ...travelPlan, arretDuJour: { ...arretDuJour, essais: arretDuJour.essais + 1 } } });
    const { apresSuite, ...meta } = step.meta ?? {};
    return { applique, suite: [{ verbe: 'secourirLaCoque', meta: { ...meta, etat: undefined, rounds: 1 } }, ...(apresSuite ?? [])] };
  },
  // `resolveDistraire` sur le verdict de l'opposition figée (`meta.opposed`), puis le coût de l'action (`payerLesActions`).
  // LDB 10 l.362 ; CRB 021 l.199
  distraire: (get, set, step) => {
    if (!estJete(step.result)) return {};
    const battle = garanti(get().battle, step.id, 'combat du Distraire');
    const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'meneur du Distraire');
    const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'adversaire du Distraire');
    const sortie = resolveDistraire(get, set, mover, foe, step.result.success);
    set(touchActors(get()));
    return { applique: [...sortie, ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source)] };
  },
  // L'élan au verdict de l'opposition figée (`departagerLElan`), la conséquence d'une victoire (`jouerLeDesarmer`), puis
  // le coût de l'action (`payerLesActions`). LDB 10 l.304 ; LDB 12 l.160 ; LDB 14 l.206, l.217
  desarmer: (get, set, step) => {
    if (!estJete(step.result)) return {};
    const battle = garanti(get().battle, step.id, 'combat du Désarmer');
    const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'meneur du Désarmer');
    const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'adversaire du Désarmer');
    const elan = departagerLElan(get, mover, foe, step.result).map((e) => e.entree);
    const arme = step.result.success ? armeADesarmer(foe, objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue) : undefined;
    const marge = garanti(oppositionDeLEtape(step, step.result), step.id, 'opposition du Désarmer').netSL;
    const issue = arme ? jouerLeDesarmer(get, set, mover, foe, arme, marge) : { applique: [] };
    return { applique: [...elan, ...issue.applique, ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source)], ...(issue.insert ? { insert: issue.insert } : {}) };
  },
  epreuveDOption: entrepris((_get, set, step) => {
    const cle = step.meta?.optionDuSort;
    const { result } = step;
    if (!cle || !estJete(result)) return;
    reglerLIncantation(set, (pc) => ({ epreuvesDesOptions: { ...pc.epreuvesDesOptions, [cle]: result.success } }));
    return { applique: [] };
  }),
  // Un dé d'un Sort (`pousserLeDeDuSort`) : l'incantation figée le retient, le lancer garanti reprend. VDM 33 l.72 ; HEPG 42 l.163
  deDuSort: (get, set, step) => {
    const de = step.de?.result?.total;
    const cle = step.meta?.cleDuDe;
    if (de === undefined || cle === undefined) return;
    const lancer = step.meta?.sortGaranti;
    if (!lancer) {
      reglerLIncantation(set, (pc) => ({ desDuSort: { ...pc.desDuSort, [cle]: de }, ...(cle === 'localisation' && pc.result ? { result: { ...pc.result, roll: de } } : {}) }));
      return { applique: [] };
    }
    const caster = garanti(porteurParId(get(), lancer.casterId), step.id, 'lanceur du Sort garanti');
    const target = garanti(porteurParId(get(), lancer.targetId), step.id, 'cible du Sort garanti');
    return { applique: lancerLeSortGaranti(get, set, caster, target, lancer.spellId, { ...lancer.des, [cle]: de }) };
  },
  [CIBLE_DU_SORT_DETOURNE_KIND]: (get, set, step) => { appliquerLaCibleDuSortDetourne(get, set, step); },
  // TT 11 l.70
  sortAuHasard: (get, set, step, caster) => {
    const de = step.de?.result?.total;
    if (de === undefined || !caster) return;
    const cible = actorIn(get(), garanti(step.meta?.candidats?.[de - 1], step.id, 'cible tirée'));
    if (!cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    return { applique: lancerLeSortGaranti(get, set, caster, cible, String(step.meta?.sort)) };
  },
  // L'issue de la règle de l'action (`rule`) au DR net de l'opposition figée, sur les cibles qu'il gagne (`ciblesGagnees`) :
  // la Peur (`peurInfligee`), de sa cause, de qui ne l'ignore pas (`immuniseALaPeurDe`), ou l'influence
  // (`ciblesDetournees`, `jouerLInfluence`) ; l'Avantage du gagnant et les pertes du perdant ; puis l'Action
  // (`payerLesActions`). LDB 09 l.105-108, l.204, l.217-219, l.273, l.287 ; LDB 12 l.160 ; LDB 14 l.206, l.217 ; LDB 85 l.179 ; CRB 037 l.33-35 ; CRB 041 l.17
  intimider: (get, set, step) => {
    if (!estJete(step.result)) return {};
    const battle = garanti(get().battle, step.id, 'combat d’Intimider');
    const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'meneur d’Intimider');
    const opposant = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'opposant d’Intimider');
    const cat = get().catalogue;
    const net = garanti(oppositionDeLEtape(step, step.result), step.id, 'opposition d’Intimider').netSL;
    const action = garanti(entreeDe('actions', garanti(step.meta?.source, step.id, 'action d’Intimider').id, cat), step.id, 'action d’Intimider');
    const regle = garanti(entreeDe('regles', garanti(action.rule, action.id, 'règle de l’action').id, cat), step.id, 'règle d’Intimider');
    const visees = (garanti(step.meta?.cibles, step.id, 'cibles d’Intimider') as string[]).flatMap((id) => inBattleId(battle, id) ?? []);
    const { statuQuo, success } = step.result;
    const cibles = success ? ciblesGagnees(action.id, visees, mover, net, cat) : [];
    const poses = regle.ciblesDetournees ? jouerLInfluence(get, battle, mover, action.id, cibles, statuQuo ? 'statuQuo' : success ? 'gagne' : 'perdu')
      : opsDeLAction(get, battle, cibles.filter((c) => !immuniseALaPeurDe(battle, c, mover, cat)),
        opPsy.peurInfligee(garanti(regle.peurInfligee, step.id, 'Peur d’Intimider'), mover.id, net, action.id), mover, action.id);
    const [gagnant, perdant] = success ? [mover, opposant] : [opposant, mover];
    const gain = statuQuo ? null : gagnerALOppose(get, gagnant, mover, 'testOpposeGagne');
    const pertes = statuQuo || groupAdvantage(cat) ? [] : perdreToutLElan(perdant, 'opposeDeMeleePerdu', cat);
    set(touchActors(get()));
    return { applique: [...poses, ...(gain ? [entreeDeFait(gagnant, gain, { entite: { kind: 'action', id: action.id } })] : []), ...pertes.map((e) => e.entree), ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source)] };
  },
  // `resolveBattement` au Test jeté, puis l'Action (`payerLesActions`). LDB 10 l.103 ; AA 86 l.17
  battement: (get, set, step) => {
    if (!estJete(step.result)) return {};
    const battle = garanti(get().battle, step.id, 'combat du Battement');
    const attaquant = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'attaquant du Battement');
    const foe = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'adversaire du Battement');
    const issue = resolveBattement(get, foe, step.result);
    set(touchActors(get()));
    return { applique: [...issue, ...payerLesActions(get, set, [attaquant.id, ...participantsDuJet(step)], step.meta?.source)] };
  },
  // AA 46 l.49
  mainEnsanglantee: (get, set, step) => {
    const { mainGatee, coupRetenu } = step.meta ?? {};
    if (!mainGatee || !coupRetenu || !estJete(step.result)) return {};
    const porteur = garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'porteur de la main ensanglantée');
    const glisse = step.result.success ? undefined : glisseDeLaMain(get, set, porteur, mainGatee);
    if (glisse) {
      journaliser(get, set, glisse.lignes, 'detail', { actorId: porteur.id });
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
    }
    const suite = denouerLeCoupRetenu(get, set, step, porteur, !glisse || glisse.tient);
    return glisse ? { applique: glisse.lignes, dejaDites: true, ...suite } : suite;
  },
  // DPG 27 l.133
  pointage: (get, set, step) => {
    const { armePointee, malusParDR, coupRetenu } = step.meta ?? {};
    if (!armePointee || malusParDR === undefined || !coupRetenu || !estJete(step.result)) return {};
    const tireur = garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'tireur qui pointe');
    const { success, sl } = step.result;
    tireur.pointage = success || sl >= 0 ? undefined : { arme: armePointee, mod: malusParDR * -sl };
    return denouerLeCoupRetenu(get, set, step, tireur, true);
  },
  // Réussi, le coup retenu part (`rendreLeCoup`), ou l'attaque déclarée sur la cible bénie reprend par son clic, au
  // siège de l'attaquant, la garde franchie (`wardCleared`), une fois l'étape close (`chainStep`) ; raté, rien n'est
  // consommé. LDB 41 l.142
  protection: (get, set, step) => {
    if (!estJete(step.result)) return {};
    const { success } = step.result;
    if (step.meta?.consentements) {
      const { geste, coupRetenu } = step.meta;
      const auteur = garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'auteur du geste gardé');
      conclureLaConscience(get, set, auteur, step.meta, success);
      const suite = coupRetenu ? denouerLeCoupRetenu(get, set, step, auteur, success) : {};
      if (geste && success) chainStep(get, () => rejouer(get, set, auteur.id, geste));
      return { applique: drainPendingLog(get, set).map((e) => e.entree), ...suite };
    }
    const applique = success ? [] : manquerLActeHostile(get, set, step);
    if (step.meta?.coupRetenu) {
      const assaillant = garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'assaillant de la Protection');
      return { applique, ...denouerLeCoupRetenu(get, set, step, assaillant, success) };
    }
    const battle = garanti(get().battle, step.id, 'combat de la Protection');
    const attaquant = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'attaquant de la Protection');
    const cible = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'cible de la Protection');
    const intentionId = step.meta?.intentionId;
    const sort = step.meta?.sortRetenu;
    if (sort?.enZone) {
      reglerLIncantation(set, (pc) => ({ gardes: { ...pc.gardes, [cible.id]: success } }));
      return { applique };
    }
    const opts = { confirm: true, skipMountChoice: true, wardCleared: true, ...(typeof intentionId === 'string' ? { intentionId } : {}) };
    if (success) reprendreLeClic(get, attaquant.id, () => (sort ? castSpell(get, set, attaquant, cible, sort.spellId, null, sort.supportUid, undefined, sort.libre, true) : get().cliquerLeCombattant(cible.id, opts)));
    return { applique };
  },
  // La manœuvre au Test jeté de l'attaquant, l'Avantage `meta.avantage` dépensé. LDB 85 l.290, l.318 ; CRB 115 l.374
  manoeuvre: (get, set, step) => {
    if (!estJete(step.result)) return {};
    const cat = get().catalogue;
    const battle = garanti(get().battle, step.id, 'combat de la manœuvre');
    const attaquant = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'attaquant de la manœuvre');
    const a = garanti(attaqueDeCle(traitsPortes(attaquant, cat), String(step.meta?.attaque), cat, attaquant), step.id, 'manœuvre de l’attaquant');
    jouerLaManoeuvre(get, set, garanti(step.meta?.passe, step.id, 'laissez-passer de la manœuvre'), attaquant, a, hydrateTR(step.result, cat), Number(step.meta?.avantage), typeof step.meta?.cible === 'string' ? inBattleId(battle, step.meta.cible) : undefined);
    return {};
  },
  // LDB 47 l.505 ; LDB 51 l.17 ; LDB 85 l.318
  souffleDeSort: (get, set, step) => {
    const souffle = step.meta?.souffleDeSort;
    if (!souffle || !estJete(step.result)) return {};
    const cat = get().catalogue;
    const battle = garanti(get().battle, step.id, 'combat du Sort Souffle');
    const lanceur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'lanceur du Sort Souffle');
    jouerLeSouffle(get, set, lanceur, souffle, hydrateTR(step.result, cat));
    return {};
  },
  // L'Avantage du vainqueur et les pertes du vaincu, l'Action (`payerLesActions`), puis l'issue : la réussite insère le
  // choix du vainqueur, l'échec le laisse à l'adversaire (`armePlusLongue`), l'égalité ne change rien. LDB 62 l.174 ;
  // LDB 12 l.160 ; LDB 14 l.206, l.217 ; CRB 037 l.11, l.17 ; AA 84 l.41-43
  auContact: (get, set, step) => {
    if (!estJete(step.result)) return {};
    const battle = garanti(get().battle, step.id, 'combat d’Au contact');
    const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'meneur d’Au contact');
    const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'adversaire d’Au contact');
    const ok = step.result.success;
    const [armeDuMeneur, armeAdverse] = [mover, foe].map((c) => c.weapons.find((w) => w.type === 'melee'));
    const applique = [...departagerLElan(get, mover, foe, step.result).map((e) => e.entree), ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source), ...jouerLAgression(get, set, garanti(step.meta?.passe, step.id, 'laissez-passer d’Au contact'), mover, foe)];
    if (step.result.statuQuo) return { applique: [...applique, applyAuContact(get, set, mover, foe, null)] };
    if (!ok) return { applique: [...applique, applyAuContact(get, set, foe, mover, armePlusLongue(armeDuMeneur, armeAdverse) ? 'contact' : 'normal')] };
    const choix = choiceStep({
      id: idDansLaSequence(get, 'issueDAuContact'), kind: 'issueDAuContact', label: tr('fenetre.auContact'), actorId: mover.id,
      options: (['normal', 'contact'] as const).map((key) => ({ key, label: tr(`valeur.${key}`) })),
      defaultChoice: armePlusLongue(armeAdverse, armeDuMeneur) ? 'contact' : 'normal',
      stakeRule: { category: 'regles', id: 'au-contact' }, meta: { source: step.meta?.source, adversaire: foe.id },
    });
    return { applique, ...(choix ? { insert: [choix] } : {}) };
  },
  // Le choix du vainqueur d'Au contact. LDB 62 l.174
  issueDAuContact: (get, set, step) => {
    const battle = garanti(get().battle, step.id, 'combat d’Au contact');
    const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'vainqueur d’Au contact');
    const foe = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'adversaire d’Au contact');
    return { applique: [applyAuContact(get, set, mover, foe, step.chosen === 'contact' ? 'contact' : 'normal')] };
  },
  // La suite que la créature choisit après la touche de sa Langue. LDB 85 l.213 ; CRB 115 l.328
  suiteDeLaLangue: (get, set, step) => {
    const battle = garanti(get().battle, step.id, 'combat de la Langue préhensile');
    const porteur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'créature à la Langue préhensile');
    const cible = garanti(inBattleId(battle, String(step.meta?.cible)), step.id, 'cible de la Langue préhensile');
    const suite = SUITES_DE_LA_LANGUE.find((s) => s === step.chosen) ?? garanti(step.defaultChoice as SuiteDeLaLangue | undefined, step.id, 'suite de la Langue préhensile');
    return { applique: jouerLaSuiteDeLaLangue(get, set, porteur, String(step.meta?.membre), cible, suite) };
  },
  // Le corps que frappe son auteur, ou rien. SWC 05 l.141
  [CORPS_A_FRAPPER_KIND]: (get, set, step) => {
    const frappeur = garanti(inBattleId(garanti(get().battle, step.id, 'combat de la frappe accordée'), step.actorId ?? ''), step.id, 'frappeur');
    const choisi = garanti(step.chosen ?? step.defaultChoice, step.id, 'corps à frapper');
    if (choisi !== RENONCER_A_LA_FRAPPE) porterLaFrappe(get, set, frappeur, garanti(step.meta?.frappe, step.id, 'frappe accordée'), choisi);
    return { applique: drainPendingLog(get, set).map((e) => e.entree), ...confierLaSuiteDeLEtape(set, step, coupEnCours(get()) ? MAIN_RENDUE : undefined) };
  },
  // Le choix d'ouverture : le Test inséré, ou briser, sans l'Action. LDB 14 l.159
  ouvertureDEmpoignade: (get, set, step) => {
    const battle = garanti(get().battle, step.id, 'combat d’Empoignade');
    const actor = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'Empoigné qui agit');
    const foe = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'partenaire d’Empoignade');
    if (step.chosen === 'tester') {
      const test = etapeDEmpoignade(get, garanti(step.meta?.passe, step.id, 'laissez-passer d’Empoignade'), actor, foe, step.meta?.membre as string | undefined);
      return test ? { insert: [test] } : {};
    }
    clearGrapple(actor, foe);
    const sortie = retirerLEtat(actor, COND.empetre, 'tous', get().catalogue);
    sortie.push(...purgeExpiredSummons(get, set, battle, battle.round));
    set(touchActors(get()));
    bus.emit(EVT.SCENE_DIRTY);
    return { applique: [entreeDeGeste({ id: actor.id, nom: nomDe(actor) }, { verbe: 'briserLEmpoignade', cible: { id: foe.id, nom: nomDe(foe) } }), ...sortie] };
  },
  // Le prix du Test (la gratuite `membre`, sinon `payerLesActions`), la prise résolue ce tour (`cleDeLaPriseResolue`),
  // l'Avantage du vainqueur et les pertes du vaincu, puis l'issue : la réussite insère le choix du vainqueur, l'égalité ne change rien. LDB 14 l.159, l.165, l.206,
  // l.217 ; LDB 12 l.160 ; LDB 85 l.405 ; AA 84 l.41-43 ; CRB 037 l.11
  empoignade: (get, set, step) => {
    if (!estJete(step.result)) return {};
    const cat = get().catalogue;
    const battle = garanti(get().battle, step.id, 'combat d’Empoignade');
    const actor = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'Empoigné qui agit');
    const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'partenaire d’Empoignade');
    const membre = step.meta?.membre as string | undefined;
    const gratuite = membre ? gratuiteDeLaPrise(get().scene, battle, actor, foe, cat) : undefined;
    if (gratuite) payerLaGratuiteDeLaPrise(get, set, actor, gratuite);
    const applique: Applique = membre ? [] : payerLesActions(get, set, [actor.id, ...participantsDuJet(step)], step.meta?.source);
    if (membre) set({ battle: { ...get().battle!, action: null } });
    actor.freeAttacksThisTurn = { ...actor.freeAttacksThisTurn, [cleDeLaPriseResolue(foe)]: 1 };
    const { statuQuo, success } = step.result;
    const [gagnant, perdant] = success ? [actor, foe] : [foe, actor];
    const gain = statuQuo ? null : gagnerALOppose(get, gagnant, actor, 'testOpposeGagne');
    const pertes = statuQuo || groupAdvantage(cat) ? [] : perdreToutLElan(perdant, 'opposeDeMeleePerdu', cat);
    const paye = [...applique, ...jouerLAgression(get, set, garanti(step.meta?.passe, step.id, 'laissez-passer d’Empoignade'), actor, foe), ...(gain ? [entreeDeFait(gagnant, gain, { entite: GRAPPLE_SOURCE })] : []), ...pertes.map((e) => e.entree)];
    if (statuQuo || !success) return { applique: paye };
    const detourne = refusDuDetourne(get, actor, foe); // LDB 09 l.219
    const duTrait = detourne ? [] : (actor.traits ?? []).flatMap((t) => entreeDe('traits', t.id, cat)?.capabilities?.issuesDEmpoignade ?? []);
    const issues: readonly IssueDEmpoignade[] = duTrait.length ? duTrait : ['degats', 'empetrer', 'liberer'];
    const choix = choiceStep({
      id: idDansLaSequence(get, 'issueDEmpoignade'), kind: 'issueDEmpoignade', label: tr('fenetre.empoignade'), actorId: actor.id,
      options: issues.map((key) => ({ key, label: tr(`valeur.${key}`), ...(detourne && key !== 'liberer' ? { refus: detourne } : {}) })),
      defaultChoice: detourne ? 'liberer' : issues[0],
      stakeRule: { category: 'regles', id: GRAPPLE_SOURCE.id },
      meta: { source: GRAPPLE_SOURCE, adversaire: foe.id, issue: issueDeLEtape(step, step.result, cat), jetDeForce: step.result.roll },
    });
    return { applique: paye, ...(choix ? { insert: [choix] } : {}) };
  },
  // L'issue choisie par le vainqueur (`resolveGrappleWin`). LDB 14 l.159
  issueDEmpoignade: (get, set, step) => {
    const battle = garanti(get().battle, step.id, 'combat d’Empoignade');
    const actor = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'vainqueur d’Empoignade');
    const foe = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'partenaire d’Empoignade');
    const mode = garanti(step.chosen, step.id, 'issue d’Empoignade') as IssueDEmpoignade; // `key ∈ options` : `setCascadeChoice`
    const applique = resolveGrappleWin(actor, foe, mode, garanti(step.meta?.issue, step.id, 'issue du Test d’Empoignade'), Number(step.meta?.jetDeForce), get().forgerUnId, get().catalogue, { ...crochetsDeBlessure(get, set), ...crochetDuSol(get, set) });
    applique.push(...purgeExpiredSummons(get, set, battle, battle.round));
    set(touchActors(get()));
    bus.emit(EVT.SCENE_DIRTY);
    checkBattleOver(get, set);
    return { applique };
  },
  [DECLARATION_DE_CONTRE_SORT_KIND]: (get, set, step) => {
    appliquerLaDeclarationDeContreSort(get, set, step);
    return {};
  },
  [CONTRE_SORT_KIND]: (get, set, step) => {
    appliquerLeContreSort(get, set, step);
    return {};
  },
  /** Étape de reprise « fuite » : la Déviation Critique du coup dans le dos a SUSPENDU l'application ; une
   *  fois le Critique tranché (Dévier/Subir), la fuite se complète ICI — jamais avant (LDB 15 l.68). */
  mouvementDeFuite: (get, set, step) => {
    const f = step.fuite;
    const brise = f ? completeFlee(get, set, f.moverId, f.foeId, f.broken) : [];
    return brise.length ? { applique: brise, dejaDites: true } : undefined;
  },
  /**
   * APPLIER de l'étape de SAUVEGARDE (#1508) : le dé est tombé (lancé ou POSÉ), lu par `seuilAtteint`.
   *  - RATÉ et un seuil reste → le dé suivant de la grappe s'ouvre (patron `ouvrirDesDOps`) ;
   *  - sinon → la suite du coup RÉ-ENTRE à son site d'origine avec la sauvegarde décidée, jamais une
   *    application parallèle (patron de l'applier `deviation`, qui rejoue `applyAttackResult`).
   */
  sauvegarde: (get, set, step, porteur) => {
    const ws = step.wardSave;
    if (!ws || !step.de?.result) return;
    // Porteur introuvable = conséquence PERDUE : elle se DIT (patron `operationsDe`/`chuteDe`).
    if (!porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    const sauve = seuilAtteint(ws.seuils[0], step.de.result.total);
    if (ws.rattrape && ws.suite.mode === 'melee') {
      const suite = sauve ? rattraperLeCoup(get(), ws.suite, step.de.result.total - ws.seuils[0].indice + 1) : { ...ws.suite, res: { ...ws.suite.res, rattrape: true as const } };
      return rendreLaTouche(step, () => ({ applique: reprendreApresSauvegarde(get, set, suite, {}) }));
    }
    const reste = ws.seuils.slice(1);
    if (!sauve && reste.length) {
      pousserSauvegarde(set, porteur.id, reste, ws.suite);
      return;
    }
    const suites: EntreeDuJournal[] = [];
    if (sauve) emitCombatEvent('onSauvegarde', { get, set, battle: get().battle, self: porteur, audience: [porteur], sink: (e) => suites.push(e) }); // LDB 48 l.432
    return rendreLaTouche(step, () => ({ applique: [...suites, ...reprendreApresSauvegarde(get, set, ws.suite, { sauvegarde: { sauve } })] }));
  },
  /** L'objet qui absorbe se décharge, et la suite du coup RÉ-ENTRE à son site d'origine avec les Blessures retranchées.
   *  ADE II 21 l.479 */
  absorption: (get, set, step, porteur) => {
    const a = step.absorption;
    const total = step.de?.result?.total;
    if (!a || total == null) return;
    const objet = porteur?.items?.find((it) => it.uid === a.objet);
    if (!porteur || !objet) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    const pouvoir = pouvoirDeLObjet(objet, objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue);
    const suites = pouvoir ? payerLUsage(get, set, porteur, objet).suites : [];
    return rendreLaTouche(step, () => ({ applique: [...suites, ...reprendreApresSauvegarde(get, set, a.suite, { absorption: total })] }));
  },
  /** Le Test tombé amortit le coup, qui RÉ-ENTRE à son site d'origine ; réduit à 0 Dégât par lui, il est renvoyé
   *  (`renvoyerLeCoup`), sur un corps que tire un dé quand plusieurs s'offrent. VDM 69 l.50 */
  amortiDuCoup: (get, set, step, porteur) => {
    const a = step.meta?.amortiDuCoup;
    if (!a || !estJete(step.result)) return;
    const { op, suite } = a;
    const { attackerId, res, weapon } = coupDeLAmorti(suite);
    const assaillant = attackerId === null ? undefined : porteurParId(get(), attackerId);
    if (!porteur || !assaillant) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    const cat = get().catalogue;
    const issue = issueDeTest(step.result, { requis: 0 }, cat);
    const retires = issue.reussi ? resolveFormula(op.amount, porteur, undefined, undefined, undefined, undefined, undefined, { issue }, cat) : 0;
    const amorti = amortirLeCoup(res, retires, weapon, assaillant, porteur, cat);
    if (!op.renvoi || amorti.damage) return { applique: reprendreApresSauvegarde(get, set, avecLaTouche(suite, amorti), {}) };
    const corps = corpsDuRenvoi(get(), porteur, assaillant, weapon);
    if (corps.length < 2) return { applique: renvoyerLeCoup(get, set, { suite, amorti }, assaillant, corps[0]) };
    pushDie(set, {
      id: `cibleDuRenvoi-${porteur.id}`, kind: 'cibleDuRenvoi', icon: 'journal/critique', label: tr('step.cibleDuRenvoi'), spec: { n: 1, sides: corps.length }, actorId: porteur.id,
      meta: { renvoiDuCoup: { suite, amorti, corps: corps.map((c) => c.id) } },
    }, revealPurpose('sequence', false));
    return { applique: [] };
  },
  cibleDuRenvoi: (get, set, step) => {
    const r = step.meta?.renvoiDuCoup;
    if (!r || !step.de?.result) return;
    const { attackerId } = coupDeLAmorti(r.suite);
    const assaillant = attackerId === null ? undefined : porteurParId(get(), attackerId);
    if (!assaillant) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    return { applique: renvoyerLeCoup(get, set, r, assaillant, porteurParId(get(), r.corps[step.de.result.total - 1])) };
  },
  casseDArme: appliquerLeDeDeLaCasse,
  toucheDeMaladresse: appliquerLeDeDeLaCasse,
  jetDeMaladresse: appliquerLeDeDeLaCasse,
  [INCIDENT_EVITE_KIND]: appliquerLIncidentEvite,
  /** Le dé de direction de la Dispersion est tombé : la rangée qui décale ouvre le dé de distance, sinon ce qui tombe se
   *  pose ; le dé de distance tombé, borné au plafond, pose ce qui tombe. LDB 14 l.140-149 ; CRB 021 l.195 */
  dispersionDe: (get, set, step) => {
    const d = step.meta?.dispersion;
    if (!d || !step.de?.result) return;
    const total = step.de.result.total;
    if (d.direction !== undefined) faireTomber(get, set, d, d.direction, Math.min(total * METRES_PAR_UNITE[d.unite], d.plafondM ?? Infinity));
    else if (!rangeeADistance(rangeeDeDispersion(total, get().catalogue))) {
      // Un impact dévie toujours, un occupant est toujours rejeté, un errant marche : la rangée sans direction se rejette. CRB 071 l.239, l.319 ; VDM 51 l.107
      if (d.chute.genre === 'impact' || d.chute.genre === 'eruption' || d.chute.genre === 'errance') ouvrirLaDispersion(set, d, get().catalogue);
      else faireTomber(get, set, d, total, 0);
    }
    else if (d.distancePosee !== undefined) faireTomber(get, set, d, total, d.distancePosee * METRES_PAR_UNITE[d.unite]);
    else ouvrirLaDispersion(set, { ...d, direction: total }, get().catalogue);
    return { applique: [] };
  },
} satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>;
