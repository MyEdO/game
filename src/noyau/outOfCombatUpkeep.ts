/** LDB 13 l.45-47 */
import { ancreDuDeclencheur } from './combat/jetDuTestDeclenche';
import type { ActiveEffect, Combatant } from '../engine/types';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { TriggeredEffect } from '../engine/flowCore';
import { flowHasTest, flowPorteUneOp, spellOps, seJoueAuxRoundsDeCombat } from '../engine/flowCore';
import { flowLitLaCondition } from '../engine/marcheDuFlux';
import {
  endOfRound,
  tickDeath,
  inDeathCondition,
  echuAHorloge,
  pendingPlusExtensions,
  prolongationDue,
  spellDurationPlusSource,
  saigneAuRound,
  inconscientAuSeuil,
} from '../engine/conditions';
import { daterLesDurees, hemorragieImmediate, limiteDeCritiques, isOutOfAction, pionsQuiBlessent, raisonVerrouEtat } from '../engine/poseDesEtats';
import { isPersistentCondition } from '../engine/persistence';
import { reserveSansBorne } from '../engine/magic';
import { reserveGardeeParTest } from '../engine/politiqueDIncantation';
import { suffocationAuRound } from '../engine/suffocation';
import { escaladeEnCours } from '../engine/evolutionDesTraumas';
import { regimeDesBlessures } from '../engine/regimeDesBlessures';
import { testDePerteDeSang } from './combat/turnHooks';
import { etapeDAgonie, finDuRoundDAgonie } from './combat/agonie';
import { passerUnRoundSurLaReserve, sansInterruption } from './combat/focalisation';
import { etapeDeLiberation } from './combat/recover';
import { refusHorsDEtatDAgir } from './refusDuTour';
import { jouerLaSequence, openSequence, idDansLaSequence } from './rollSeam';
import { surfaceDuChoix, surfaceOf } from './surfaceDesJets';
import { offrirLeSoinDuRound, soignerDOffice } from './medicFlow';
import { attendSonDestin } from './combat/hitModifiers';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { journaliser } from './combatLog';
import { touchActors } from './combatOrParty';
import { comptePorteursDeSuite, confierLaSuite } from './effets/suites';
import { drainPendingLog } from './effets/journal';
import { MAIN_RENDUE, type SignalDeSuite } from './effets/marche';
import { applyTriggeredEffects } from './declenchement';
import { sourcesDEtats, sourcesDesEffetsActifs } from './triggeredEffects';
import {
  minuteVecue,
  porteurParId,
  coqueParId,
} from './monde/combatants';
import { aCouvertDuPoint } from './monde/lineOfSight';
import { prisesDuRound, zonesEnJeu, type PriseDeZone } from './monde/zones';
import { jouerLaPriseDeZone, jouerLesFinsDEffet } from './combat/testsSubis';
import { etapesDesProlongations, zoneAProlongerDIci } from './combat/prolongations';
import { jouerLEscaladeDesTraumas } from './combat/roundHooks';
import { daterLesPosesSansHeure, purgeDHorlogeDue, purgerLHorlogeAuRound, suivisDeLEntretien } from './entretien/horloge';
import { persistHullWounds } from './voyageEnMer/coque';
import { finirAPied } from './problemeDeVehicule';
import { isInanimate } from '../engine/structures';
import { ficheGardee, fichesGardees } from './monde/sceneNpc';
import { hebergerLePnjGarde } from './combatPlacement';
import { libererLesPnjsHeberges, pushStep } from './cascade';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { Get, Set } from './flowTypes';
import { TIME_COST } from '../engine/timeCost';
import { instantDuRound } from './sortieDeLEtat';
import type { EntreeDuJournal } from '../engine/journal';
import type { Applique } from '../engine/faits';
import { secourirAuRound, secoursDuRound } from './reparationEnRoute';
import { tempsSuspendu } from '../engine/suspension';

interface EffetDEtatEnFinDeRound {
  effet: TriggeredEffect;
  stacks: number;
  /** L'État source est une Condition du livre : sa perte entre au pool de fin de Round. CRB 042 l.13 */
  condition?: true;
  /** L'effet actif source (`TriggerSource.actif`). */
  actif?: ActiveEffect;
}

interface EntretienDuPorteur {
  avecAgonie: boolean;
  /** Le délai a été décompté et le Test de Résistance confié à la cascade. CRB 038 l.92 ; CRB 042 l.53 */
  perteDeSangTraitee?: true;
  escaladeTraitee?: true;
  /** Le dé d'agonie du Round a été confié à la cascade (`etapeDAgonie`), sa suite comprise. LDB 16 l.105 */
  agonieTraitee?: true;
  effetsRestants?: EffetDEtatEnFinDeRound[];
  /** Les zones posées dont ce Round a déjà joué l'effet sur lui. LDB 48 l.745 */
  zonesJouees?: number;
  /** Le Round a passé sur sa réserve de Focalisation (`passerUnRoundSurLaReserve`). CRB 070 l.59 */
  reserveTraitee?: true;
}

/** Un porteur des Rounds écoulés : un héros du groupe ou de la réserve soumise à l'entretien, la coque du trajet, ou la fiche
 *  gardée d'un PNJ sous sa scène (`sceneId`) ; les Rounds d'avant la minute `vecu` se sont joués chez son joueur (`minuteVecue`). */
interface PorteurDesRounds {
  id: string;
  vecu?: number;
  sceneId?: string;
}

/** `fin` : la minute du dernier des `rounds` Rounds qui restent ; chacun se joue à son instant (`instantDuRound`). */
export interface RepriseEntretienDesRounds {
  rounds: number;
  fin: number;
  porteurs: PorteurDesRounds[];
  index: number;
  roundActif: boolean;
  /** Ceux qui ont déjà agi dans le Round en cours : un soin, ou leur propre État retiré (`etatQueSonActionRetire`). MyEdO/game#7415 */
  soigneurs?: string[];
  /** Ceux dont l'Action du Round ira à leur propre État (`occupes`), à la main rendue. MyEdO/game#7854 */
  retenus?: string[];
  /** Le porteur `index` a eu son soin du Round, d'office ou offert, dont l'étape, ou celle de sa purge, a rendu la main. */
  soigne?: true;
  entretien?: EntretienDuPorteur;
}

/** Les effets de fin de Round des États de `c` et de ses effets actifs, hors ceux que seul un Round de combat joue. */
function effetsDEtatEnFinDeRound(c: Combatant, cat: Catalogue): EffetDEtatEnFinDeRound[] {
  return [...sourcesDEtats(c, cat), ...sourcesDesEffetsActifs(c, cat)].flatMap(({ effects, stacks, condition, actif }) =>
    effects.filter((effet) => effet.trigger === 'onRoundEnd' && !seJoueAuxRoundsDeCombat(effet.flow)).map((effet) => ({ effet, stacks: stacks ?? 1, ...(condition ? { condition } : {}), ...(actif ? { actif } : {}) })));
}

/** Un des `effets` inflige-t-il des Dégâts à `c` ? Un objet inanimé à 0 Blessure n'en perd plus. MDG 70 l.5 */
function subitDesDegats(c: Readonly<Combatant>, effets: readonly EffetDEtatEnFinDeRound[]): boolean {
  return (c.wounds.current > 0 || !isInanimate(c)) && effets.some(({ effet }) => spellOps(effet.flow, 'target').some((op) => op.op === 'wounds'));
}

/** À 0 Blessure, un porteur agonise, pas un objet inanimé. LDB 18 l.15 ; MDG 70 l.5 */
const agonise = (c: Readonly<Combatant>): boolean => c.wounds.current <= 0 && !isInanimate(c);

/** Sans péril (agonie ou dégâts), un effet ne joue hors combat que s'il porte un Test, lève un effet
 *  durable (`leverLEffetDurable`), agit sur le décor (`feuDuDecor`), dit sa conduite hors des Rounds
 *  de combat (Condition `roundDeCombat`), ou pose un État qui survit au combat. #1877 ; #6156 ; MDG 70 l.21-23 */
function joueSansPeril({ effet }: EffetDEtatEnFinDeRound, cat: Catalogue): boolean {
  return flowHasTest(effet.flow) || flowPorteUneOp(effet.flow, (op) => op.op === 'leverLEffetDurable' || op.op === 'feuDuDecor') || flowLitLaCondition(effet.flow, 'roundDeCombat')
    || spellOps(effet.flow, 'target').some((op) => op.op === 'condition' && isPersistentCondition(op.id.id, cat));
}

/** Le porteur ne vit plus les Rounds : mort, ou objet inanimé hors de combat. MDG 70 l.23 */
const neVitPlus = (c: Readonly<Combatant>, cat: Catalogue): boolean => !!c.dead || (isInanimate(c) && isOutOfAction(c, cat));

/** Le Round ouvre-t-il à `c` le Test de sortie d'un État qu'un soin retire, dont la fenêtre offre ce soin
 *  (`fenetreDesSoinsDuRound`) ? MyEdO/game#7415 */
function sonTestOffreLeSoin(get: Get, c: Combatant): boolean {
  const { catalogue } = get();
  return surfaceOf(get, c.id) && effetsDEtatEnFinDeRound(c, catalogue).some(({ effet: { flow, source } }) =>
    source?.kind === 'etat' && entreeDe('etats', source.id, catalogue)?.retireParSoins && flowHasTest(flow)
    && spellOps(flow, 'target').some((op) => op.op === 'removeCondition' && op.id?.id === source.id));
}

/** Le premier État qui blesse `c` en fin de Round (`pionsQuiBlessent`) et que son Action retire par un Test : aucun pour un
 *  objet inanimé ni pour qui ne peut agir (`refusHorsDEtatDAgir`), ni sous un verrou (`raisonVerrouEtat`). LDB 16 l.84 ; CRB 042 l.43 */
function etatQueSonActionRetire(c: Readonly<Combatant>, cat: Catalogue): string | undefined {
  const inst = c.conditions.find((x) => {
    const def = entreeDe('etats', x.id, cat);
    return def?.recover && subitDesDegats(c, (def.effects ?? []).map((effet) => ({ effet, stacks: 1 })))
      && pionsQuiBlessent(c, x.id, cat) > 0 && !raisonVerrouEtat(x, c, cat);
  });
  return inst && !isInanimate(c) && !refusHorsDEtatDAgir(c, cat) ? inst.id : undefined;
}

/** `c` porte-t-il une durée en Rounds que `tickDurations` décompte, ou un compte de Rounds depuis la pose qu'il avance ? */
function porteUneDureeEnRounds(c: Combatant): boolean {
  return (c.activeEffects ?? []).some((e) => e.duration.scale === 'rounds')
    || c.conditions.some((x) => x.roundsLeft != null || x.roundsDepuisLaPose != null || x.pionsLies?.some((p) => p.roundsLeft != null))
    || (c.castPenalties ?? []).some((p) => p.roundsLeft != null)
    || c.focus?.roundsLeft != null;
}

/** `c` vit-il les Rounds jusqu'à la minute `fin` : une réserve de Focalisation (`laReservePasse`), un effet gelé, à ops récurrentes, ou à Durée d'horloge « + » échue d'ici
 *  `fin`, ou une durée en Rounds. LDB 47 l.309 */
function faitPasserUnRound(c: Combatant, fin: number, cat: Catalogue): boolean {
  return laReservePasse(c, cat) || (c.activeEffects ?? []).some((e) => e.awaitingExtension || e.opsPerRound != null || (echuAHorloge(fin)(e) && spellDurationPlusSource(e, cat)))
    || porteUneDureeEnRounds(c) || escaladeHorsCombat(c);
}

/** Le Round hors combat passe-t-il sur la réserve de Focalisation de `c` (`passerUnRoundSurLaReserve`) ? HEPG 46 l.71 ; VDM 10 l.139-141 ; CRB 070 l.59 */
const laReservePasse = (c: Combatant, cat: Catalogue): boolean => 
  !tempsSuspendu(c) && reserveSansBorne(c, cat) && (reserveGardeeParTest(cat) || !sansInterruption(c, cat));

/** CRB 038 l.144. Le changement de scène ne vaut pas Aide médicale. */
function escaladeHorsCombat(c: Combatant): boolean {
  return !tempsSuspendu(c) && !!c.traumas?.some((t) => escaladeEnCours(t, 'horsCombat'));
}

function direLEntretien(get: Get, set: Set, c: Combatant, lignes: readonly EntreeDuJournal[]): void {
  journaliser(get, set, [...lignes, ...drainPendingLog(get, set).map((event) => event.entree)], 'etat', { actorId: c.id });
}

/** Les Sorts « + » qui prennent fin à la minute `instant` : ce que personne ne prolonge finit et se dit, le reste s'offre au siège
 *  de son lanceur. LDB 47 l.309 ; LRCC 23 l.107 */
function direLaFinDesSorts(get: Get, set: Set, instant: number): void {
  const { etapes, journal } = etapesDesProlongations(get, set, instant);
  journaliser(get, set, journal, 'etat');
  for (const etape of etapes) pushStep(set, (i) => ({ ...etape, id: `${etape.id}-${i}` }), ancreDuDeclencheur);
}

/** L'équipage du navire du trajet a-t-il à faire ce Round sur `c`, sa coque ? MDG 70 l.19-41 */
function equipageAuTravail(get: Get, c: Readonly<Combatant>): boolean {
  const coque = get().travelPlan?.vehicle;
  return coque !== undefined && c === coque && secoursDuRound(get, coque) !== undefined;
}

/** Des `rounds` Rounds qui restent jusqu'à la minute `fin`, combien passent avant celui où une purge d'horloge est due chez `c` (`purgeDHorlogeDue`). */
function roundsAvantLaPurge(c: Readonly<Combatant>, rounds: number, fin: number): number {
  let [muets, due] = [0, rounds + 1];
  while (due - muets > 1) {
    const n = Math.floor((muets + due) / 2);
    if (purgeDHorlogeDue(c, instantDuRound({ rounds: rounds - n + 1, fin }))) due = n;
    else muets = n;
  }
  return muets;
}

/** Des `rounds` Rounds qui restent, les Rounds muets devant `c` d'ici la minute `fin`, que son entretien (`reprendreEntretienDesRounds`) passerait sans dé,
 *  sans ligne, sans État posé ou retiré ni échéance : 0 dès que le Round parlerait ou au doute, le Round du seuil se
 *  jouant seul ; `Infinity` sans borne, ou pour un porteur que le Round passe. Patron : `pasDeLAttente`. #6400 ;
 *  LDB 18 l.15 ; LDB 16 l.115 ; CRB 038 l.9 */
function roundsMuetsDevant(c: Readonly<Combatant>, rounds: number, fin: number, catalogue: Catalogue, enZone: boolean): number {
  if (enZone) return 0;
  if (tempsSuspendu(c)) return faitPasserUnRound(c, fin, catalogue) ? 0 : Infinity; // ADE3 47 l.57
  const effets = effetsDEtatEnFinDeRound(c, catalogue);
  if (subitDesDegats(c, effets) || effets.some((e) => joueSansPeril(e, catalogue)) || faitPasserUnRound(c, fin, catalogue) || c.roundsAvantMortParCritiques != null) return 0;
  if (!agonise(c)) return Infinity;
  if (effets.length || pendingPlusExtensions(c).some((o) => prolongationDue(o, fin))
    || hemorragieImmediate(c, catalogue) || saigneAuRound(c) || inDeathCondition(c, catalogue) || suffocationAuRound(c, catalogue)) return 0;
  const avantLaPurge = purgeDHorlogeDue(c, fin) ? roundsAvantLaPurge(c, rounds, fin) : Infinity;
  if (regimeDesBlessures(catalogue).regime === 'crb') return avantLaPurge;
  const limite = limiteDeCritiques(c, catalogue);
  const compte = c.roundsAtZero ?? 0;
  if (compte <= limite) return Math.min(limite - compte, avantLaPurge);
  return inconscientAuSeuil(c, compte, compte + 1, limite) ? 0 : avantLaPurge;
}

/** Les Rounds que `minutes` font passer hors combat jusqu'à la minute `fin`, joués par l'entretien du groupe, de la
 *  réserve soumise à l'entretien (`reserveSoumiseALEntretien`), des détenus, des bêtes et serviteurs suivis (`betesEntretenues`),
 *  de la coque du trajet (`travelPlan.vehicle`),
 *  puis des fiches gardées des PNJ de scène (`fichesGardees`), où que soit leur scène. #5350 ; MyEdO/game#5585 ; #6143 */
export function jouerLEntretienDesRoundsEcoules(get: Get, set: Set, minutes: number, fin: number): SignalDeSuite {
  const rounds = Math.floor(minutes / TIME_COST.combatRound);
  if (get().battle || rounds <= 0) return undefined;
  daterLesPosesSansHeure(get, set);
  const coque = get().travelPlan?.vehicle;
  const porteurs = [
    ...suivisDeLEntretien(get()).map(({ id }) => ({ id, vecu: minuteVecue(get(), id) })),
    ...(coque ? [{ id: coque.id }] : []),
    ...fichesGardees(get()).map((g) => ({ id: g.fiche.id, sceneId: g.sceneId })),
  ];
  return reprendreEntretienDesRounds(get, set, { rounds, fin, porteurs, index: 0, roundActif: false });
}

/** Le porteur `p` : le héros (`porteurParId`), la coque du trajet (`coqueParId`), ou la fiche gardée du PNJ (`ficheGardee`), lue sans copie. */
function porteurDesRounds(get: Get, p: PorteurDesRounds): Readonly<Combatant> | undefined {
  return p.sceneId === undefined ? porteurParId(get(), p.id) ?? coqueParId(get(), p.id) : ficheGardee(get(), p.sceneId, p.id);
}

/** Les porteurs `mutes`, mutés en place, se publient, et la coque du trajet s'écrit sur le navire de campagne ou au véhicule possédé. */
function publierLesPorteurs(get: Get, set: Set, mutes: Iterable<string>): void {
  set(touchActors(get(), [...mutes]));
  if (!get().travelPlan?.vehicle) return;
  persistHullWounds(get, set);
  finirAPied(get, set);
}

/** Ce que les zones posées font au Round à `p`, héros du groupe qu'elles couvrent. LDB 48 l.745 */
function prisesDesZones(get: Get, p: PorteurDesRounds): PriseDeZone[] {
  const { party, partyPos, scene, catalogue } = get();
  if (p.sceneId !== undefined || !scene?.zonesPosees) return [];
  const c = party.find((h) => h.id === p.id);
  if (!c) return [];
  const groupe = party.map((h) => ({ ...h, pos: partyPos }));
  return zonesEnJeu(get()).flatMap((z) => prisesDuRound(z, groupe, scene, catalogue, undefined, (h, p) => aCouvertDuPoint(scene, h, p, catalogue))).filter((x) => x.cible.id === p.id).map((x) => ({ ...x, cible: c }));
}

/** Combien des `rounds` Rounds qui restent jusqu'à la minute `fin` le porteur `p` a encore à vivre (`PorteurDesRounds.vecu`). */
const roundsAVivre = (p: PorteurDesRounds, rounds: number, fin: number): number =>
  (p.vecu === undefined ? rounds : Math.max(0, Math.min(rounds, Math.ceil((fin - p.vecu) / TIME_COST.combatRound))));

/** Les porteurs dont l'Action du Round va à leur propre État (`etatQueSonActionRetire`). */
const occupes = (get: Get, porteurs: readonly PorteurDesRounds[]): string[] => porteurs.flatMap((p) => {
  const c = porteurDesRounds(get, p);
  return c && !c.dead && etatQueSonActionRetire(c, get().catalogue) ? [p.id] : [];
});

/** Rend la main au porteur qui la tient : les porteurs `mutes` se publient et l'entretien reprend à `reprise`. */
function rendreLaMain(get: Get, set: Set, mutes: Iterable<string>, reprise: RepriseEntretienDesRounds): SignalDeSuite {
  publierLesPorteurs(get, set, mutes);
  confierLaSuite(set, [{ verbe: 'reprendreEntretienDesRounds', reprise }]);
  return MAIN_RENDUE;
}

/** Les étapes reprennent après la dernière conséquence jouée, avec le lot d'effets du porteur déjà entamé. Les porteurs,
 *  mutés en place, se publient (`touchActors`) une fois, à la suite confiée ou à la fin des Rounds. Chaque porteur vit
 *  son Round dans l'ordre du combat : l'Action qui retire l'État qui le blesse (`etatQueSonActionRetire`), purge d'horloge à
 *  l'instant du Round, `endOfRound`, États, agonie ; les Sorts « + » qui finissent s'offrent ensuite à leur lanceur ; ce que le Round a posé sans l'heure se
 *  date à son instant (`daterLesDurees`) ; qui attend le choix de son Destin
 *  (`attendSonDestin`) n'en vit plus aucun. LDB 47 l.309 ; LRCC 23 l.107 */
export function reprendreEntretienDesRounds(get: Get, set: Set, reprise: RepriseEntretienDesRounds): SignalDeSuite {
  const { porteurs, fin: finDesRounds } = reprise;
  let { rounds, index, roundActif, soigneurs = [], soigne, entretien } = reprise;
  const mutes = new Set<string>();
  /** Passe `n` Rounds muets (`roundsMuetsDevant`) du porteur `lu` à terre : seule son agonie sans dé y avance. #6400 */
  const passerSesRoundsMuets = (p: PorteurDesRounds, lu: Readonly<Combatant>, n: number): void => {
    const c = p.sceneId === undefined ? lu as Combatant : hebergerLePnjGarde(get, set, p.sceneId, lu);
    mutes.add(c.id);
    const sortie: Applique = [];
    tickDeath(c, sortie, get().catalogue, n);
    if (sortie.length) direLEntretien(get, set, c, sortie);
  };
  while (rounds > 0) {
    // Les Rounds muets pour tous les porteurs passent d'un pas. #6400
    if (rounds >= 2 && index === 0 && !soigne && !entretien) {
      const { catalogue } = get();
      let muets = zoneAProlongerDIci(get, finDesRounds) ? 0 : rounds;
      for (const p of porteurs) {
        if (muets < 2) break;
        const dejaVecus = rounds - roundsAVivre(p, rounds, finDesRounds);
        const lu = porteurDesRounds(get, p);
        if (dejaVecus) muets = Math.min(muets, dejaVecus);
        else if (lu && !neVitPlus(lu, catalogue) && !attendSonDestin(get(), lu)) muets = Math.min(muets, equipageAuTravail(get, lu) ? 0 : roundsMuetsDevant(lu, rounds, finDesRounds, catalogue, prisesDesZones(get, p).length > 0));
      }
      if (muets >= 2) {
        for (const p of porteurs) {
          const lu = porteurDesRounds(get, p);
          if (roundsAVivre(p, rounds, finDesRounds) === rounds && lu && !neVitPlus(lu, catalogue) && agonise(lu) && !attendSonDestin(get(), lu)) passerSesRoundsMuets(p, lu, muets);
        }
        rounds -= muets;
        continue;
      }
    }
    const instant = instantDuRound({ rounds, fin: finDesRounds });
    const enCours = (suite: Pick<RepriseEntretienDesRounds, 'index' | 'soigne' | 'entretien'>): RepriseEntretienDesRounds => {
      const retenus = occupes(get, porteurs).filter((id) => !soigneurs.includes(id));
      return { rounds, fin: finDesRounds, porteurs, roundActif, ...(soigneurs.length ? { soigneurs } : {}), ...(retenus.length ? { retenus } : {}), ...suite };
    };
    for (; index < porteurs.length; index++, soigne = undefined, entretien = undefined) {
      const p = porteurs[index];
      const debout = porteurDesRounds(get, p);
      if (roundsAVivre(p, rounds, finDesRounds) < rounds || !debout || debout.dead || attendSonDestin(get(), debout)) continue;
      if (!entretien && !soigne && debout.wounds.current <= 0 && roundsMuetsDevant(debout, rounds, finDesRounds, get().catalogue, prisesDesZones(get, p).length > 0) > 0) {
        passerSesRoundsMuets(p, debout, 1);
        roundActif = true;
        continue;
      }
      const aRetirer = entretien || soigneurs.includes(p.id) ? undefined : etatQueSonActionRetire(debout, get().catalogue);
      if (aRetirer) {
        const c = p.sceneId === undefined ? debout as Combatant : hebergerLePnjGarde(get, set, p.sceneId, debout);
        mutes.add(c.id);
        roundActif = true;
        soigneurs = [...soigneurs, c.id];
        const avant = comptePorteursDeSuite(get());
        const etape = garanti(etapeDeLiberation(get, c, aRetirer, { id: idDansLaSequence(get, `liberation-${c.id}`, 'upkeep'), meta: { differeLaSuite: true } }), aRetirer, 'étape de la libération');
        openSequence(get, set, { title: t('fenetre.recuperation'), icon: etape.icon, purpose: 'upkeep', steps: [etape] });
        if (comptePorteursDeSuite(get()) > avant) return rendreLaMain(get, set, mutes, enCours({ index, ...(soigne ? { soigne } : {}) }));
      }
      const lu = porteurDesRounds(get, p);
      if (!lu || neVitPlus(lu, get().catalogue)) continue;
      const neuf = !entretien;
      if (!entretien) {
        const effets = effetsDEtatEnFinDeRound(lu, get().catalogue);
        const avecAgonie = !tempsSuspendu(lu) && (agonise(lu) || lu.roundsAvantMortParCritiques != null || subitDesDegats(lu, effets));
        if (!avecAgonie && !effets.some((e) => joueSansPeril(e, get().catalogue)) && !faitPasserUnRound(lu, finDesRounds, get().catalogue) && !equipageAuTravail(get, lu) && !prisesDesZones(get, p).length) continue;
        entretien = { avecAgonie };
      }
      // Le PNJ qui vit ce Round entre parmi les acteurs en jeu, comme un héros. #5350
      /** Sa fiche au jeu : une étape jouée au cours du Round la remplace. */
      const fiche = (): Combatant => {
        const enJeu = porteurDesRounds(get, p) ?? lu;
        return p.sceneId === undefined ? enJeu as Combatant : hebergerLePnjGarde(get, set, p.sceneId, enJeu);
      };
      let c = fiche();
      mutes.add(c.id);
      if (neuf) {
        roundActif = true;
        delete c.perteDeFinDeRound; // CRB 042 l.13
        const avant = comptePorteursDeSuite(get());
        const prisAuRound = (): string[] => [...soigneurs, ...occupes(get, porteurs)];
        const auxPompes = !soigne && c === get().travelPlan?.vehicle;
        if (auxPompes) secourirAuRound(get, set, c, prisAuRound());
        const soigneur = soigne || auxPompes || surfaceDuChoix(get, c.id) ? undefined : soignerDOffice(get, set, c, prisAuRound);
        if (soigneur) soigneurs = [...soigneurs, soigneur];
        else if (!soigne && !sonTestOffreLeSoin(get, c)) offrirLeSoinDuRound(get, set, c, prisAuRound);
        if (comptePorteursDeSuite(get()) > avant) return rendreLaMain(get, set, mutes, enCours({ index, soigne: true }));
        direLEntretien(get, set, c, purgerLHorlogeAuRound(get, set, c, instant));
        if (comptePorteursDeSuite(get()) > avant) return rendreLaMain(get, set, mutes, enCours({ index, soigne: true }));
        c = fiche();
        const { forgerUnId, campaignNarratif, catalogue } = get();
        const resolveTrapping = objetDuNarratif(campaignNarratif, catalogue);
        const fin = endOfRound(c, forgerUnId, resolveTrapping, catalogue, instant, crochetsDeBlessure(get, set));
        // CRB 042 l.73. Le Round compté depuis la pose peut faire échoir une perte périodique.
        if (!entretien.avecAgonie && subitDesDegats(c, effetsDEtatEnFinDeRound(c, catalogue))) entretien = { ...entretien, avecAgonie: true };
        direLEntretien(get, set, c, [...fin.journal, ...jouerLesFinsDEffet(get, set, c, fin.echus)]);
        if (comptePorteursDeSuite(get()) > avant) return rendreLaMain(get, set, mutes, enCours({ index, entretien }));
      }

      c = fiche();
      const { avecAgonie } = entretien;
      const effets = entretien.effetsRestants ?? effetsDEtatEnFinDeRound(c, get().catalogue)
        .filter((e) => avecAgonie || joueSansPeril(e, get().catalogue));
      for (const [position, { effet, stacks, condition, actif }] of effets.entries()) {
        c = fiche();
        if (attendSonDestin(get(), c)) break;
        const avant = comptePorteursDeSuite(get());
        const lignes = applyTriggeredEffects(get, c, [effet], 'onRoundEnd', { set, stacks, actif, ...(condition ? { pertesDeFinDeRound: true } : {}) });
        direLEntretien(get, set, c, lignes);
        if (comptePorteursDeSuite(get()) > avant) return rendreLaMain(get, set, mutes, enCours({ index, entretien: { avecAgonie, effetsRestants: effets.slice(position + 1) } }));
      }
      c = fiche();
      if (attendSonDestin(get(), c)) continue;
      // AA 42 l.5 ; CRB 038 l.92 ; CRB 042 l.53-55. L'Inconscient reçu au Test ne consomme pas le premier Round de son délai.
      const { regime } = regimeDesBlessures(get().catalogue);
      if (avecAgonie && !entretien.perteDeSangTraitee && regime !== 'ldb') {
        const perte = testDePerteDeSang(get, c, regime);
        if (perte) {
          const avant = comptePorteursDeSuite(get());
          jouerLaSequence(get, set, { title: t('step.perteDeSang'), icon: perte.icon, purpose: 'upkeep', steps: [perte] });
          if (comptePorteursDeSuite(get()) > avant) {
            return rendreLaMain(get, set, mutes, enCours({ index, entretien: { avecAgonie, effetsRestants: [], perteDeSangTraitee: true } }));
          }
        }
      }
      c = fiche();
      if (!entretien.escaladeTraitee && !c.dead && escaladeHorsCombat(c)) {
        const avant = comptePorteursDeSuite(get());
        direLEntretien(get, set, c, jouerLEscaladeDesTraumas(get, set, c, 'horsCombat'));
        if (comptePorteursDeSuite(get()) > avant) {
          return rendreLaMain(get, set, mutes, enCours({ index, entretien: { avecAgonie, effetsRestants: [], perteDeSangTraitee: true, escaladeTraitee: true } }));
        }
      }
      c = fiche();
      if (attendSonDestin(get(), c)) continue;
      if (!entretien.agonieTraitee && (avecAgonie || (c.roundsAvantMortParCritiques === 0 && !tempsSuspendu(c)))) {
        const de = etapeDAgonie(get, c);
        if (de) {
          const avant = comptePorteursDeSuite(get());
          jouerLaSequence(get, set, { title: t('fenetre.agonie'), icon: de.icon, purpose: 'upkeep', steps: [de] });
          if (comptePorteursDeSuite(get()) > avant) {
            return rendreLaMain(get, set, mutes, enCours({ index, entretien: { avecAgonie, effetsRestants: [], perteDeSangTraitee: true, escaladeTraitee: true, agonieTraitee: true } }));
          }
        } else direLEntretien(get, set, c, finDuRoundDAgonie(c, hemorragieImmediate(c, get().catalogue), get().catalogue));
      }
      const prises = prisesDesZones(get, p);
      for (let jouees = entretien.zonesJouees ?? 0; jouees < prises.length && !c.dead && !attendSonDestin(get(), c); jouees++) {
        const avant = comptePorteursDeSuite(get());
        direLEntretien(get, set, c, jouerLaPriseDeZone(get, set, prises[jouees]).map((e) => e.entree));
        if (comptePorteursDeSuite(get()) > avant)
          return rendreLaMain(get, set, mutes, enCours({ index, entretien: { avecAgonie, effetsRestants: [], perteDeSangTraitee: true, escaladeTraitee: true, agonieTraitee: true, zonesJouees: jouees + 1 } }));
      }
      if (!entretien.reserveTraitee && !c.dead && !attendSonDestin(get(), c) && laReservePasse(c, get().catalogue)) {
        const avant = comptePorteursDeSuite(get());
        passerUnRoundSurLaReserve(get, set, c);
        direLEntretien(get, set, c, []);
        if (comptePorteursDeSuite(get()) > avant)
          return rendreLaMain(get, set, mutes, enCours({ index, entretien: { avecAgonie, effetsRestants: [], perteDeSangTraitee: true, escaladeTraitee: true, agonieTraitee: true, zonesJouees: prises.length, reserveTraitee: true } }));
      }
    }
    if (zoneAProlongerDIci(get, finDesRounds)) roundActif = true;
    const avantLesOffres = comptePorteursDeSuite(get());
    direLaFinDesSorts(get, set, instant);
    if (comptePorteursDeSuite(get()) > avantLesOffres) return rendreLaMain(get, set, mutes, enCours({ index }));
    for (const p of porteurs) {
      const c = porteurDesRounds(get, p);
      if (c && daterLesDurees(c as Combatant, instant)) mutes.add(c.id);
    }
    if (!roundActif) break;
    rounds--;
    index = 0;
    roundActif = false;
    soigneurs = [];
  }
  if (mutes.size) publierLesPorteurs(get, set, mutes);
  libererLesPnjsHeberges(get, set);
  return undefined;
}
