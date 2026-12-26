/** LDB 13 l.45-47 */
import type { ActiveEffect, Combatant } from '../engine/types';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { TriggeredEffect } from '../engine/flowCore';
import { flowHasTest, flowLitLaCondition, flowPorteUneOp, spellOps } from '../engine/flowCore';
import {
  endOfRound,
  tickDeath,
  hemorragieImmediate,
  inDeathCondition,
  echuAHorloge,
  pendingPlusExtensions,
  prolongationDue,
  spellDurationPlusSource,
  saigneAuRound,
  inconscientAuSeuil,
  limiteDeCritiques,
  pionsQuiBlessent,
  raisonVerrouEtat,
} from '../engine/conditions';
import { suffocationAuRound } from '../engine/suffocation';
import { escaladeEnCours } from '../engine/trauma';
import { regimeDesBlessures } from '../engine/regimeDesBlessures';
import { testDePerteDeSang } from './combat/turnHooks';
import { etapeDAgonie, finDuRoundDAgonie } from './combat/agonie';
import { etapeDeLiberation } from './combat/recover';
import { refusHorsDEtatDAgir } from './refusDuTour';
import {
  jouerLaSequence,
  openSequence,
  surfaceDuChoix,
  surfaceOf,
  idDansLaSequence,
} from './rollSeam';
import { offrirLeSoinDuRound, soignerDOffice } from './medicFlow';
import { attendSonDestin } from './combat/hitModifiers';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { journaliser } from './combatLog';
import { touchActors } from './combatOrParty';
import { comptePorteursDeSuite, confierLaSuite, drainPendingLog, MAIN_RENDUE, type SignalDeSuite } from './combatEffects';
import { applyTriggeredEffects, sourcesDEtats, sourcesDesEffetsActifs } from './triggeredEffects';
import {
  minuteVecue,
  porteurParId,
  betesEntretenues,
} from './monde/combatants';
import { aCouvertDuPoint } from './monde/lineOfSight';
import { prisesDuRound, zonesEnJeu, type PriseDeZone } from './monde/zones';
import { jouerLaPriseDeZone, jouerLesFinsDEffet } from './combat/triggeredTest';
import { jouerLEscaladeDesTraumas, offrirLesProlongations } from './combat/roundHooks';
import { purgeDHorlogeDue, purgerLHorlogeAuRound } from './upkeep';
import { reserveSoumiseALEntretien } from './compagnies';
import { ficheGardee, fichesGardees } from './monde/sceneNpc';
import { hebergerLePnjGarde } from './combatPlacement';
import { libererLesPnjsHeberges } from './cascade';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { Get, Set } from './flowTypes';
import { TIME_COST } from '../engine/timeCost';
import { instantDuRound } from './sortieDeLEtat';
import type { EntreeDuJournal } from '../engine/journal';
import type { Applique } from '../engine/faits';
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
  /** Les zones posées dont ce Round a déjà joué l'effet sur lui. LDB 48 l.749 */
  zonesJouees?: number;
}

/** Un porteur des Rounds écoulés : un héros du groupe ou de la réserve soumise à l'entretien, ou la fiche gardée d'un PNJ
 *  sous sa scène (`sceneId`) ; les Rounds d'avant la minute `vecu` se sont joués chez son joueur (`minuteVecue`). */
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

/** Les effets de fin de Round des États de `c` et de ses effets actifs. */
function effetsDEtatEnFinDeRound(c: Combatant, cat: Catalogue): EffetDEtatEnFinDeRound[] {
  return [...sourcesDEtats(c, cat), ...sourcesDesEffetsActifs(c, cat)].flatMap(({ effects, stacks, condition, actif }) =>
    effects.filter((effet) => effet.trigger === 'onRoundEnd').map((effet) => ({ effet, stacks: stacks ?? 1, ...(condition ? { condition } : {}), ...(actif ? { actif } : {}) })));
}

function infligeDesDegats({ effet }: EffetDEtatEnFinDeRound): boolean {
  return spellOps(effet.flow, 'target').some((op) => op.op === 'wounds');
}

/** Sans péril (agonie ou dégâts), un effet ne joue hors combat que s'il porte un Test, lève un effet durable
 *  (`leverLEffetDurable`), agit sur le décor (`feuDuDecor`) ou dit sa conduite hors des Rounds de combat (Condition `roundDeCombat`). #1877 ; #6156 */
function joueSansPeril({ effet }: EffetDEtatEnFinDeRound): boolean {
  return flowHasTest(effet.flow) || flowPorteUneOp(effet.flow, (op) => op.op === 'leverLEffetDurable' || op.op === 'feuDuDecor') || flowLitLaCondition(effet.flow, 'roundDeCombat');
}

/** Le Round ouvre-t-il à `c` le Test de sortie d'un État qu'un soin retire, dont la fenêtre offre ce soin
 *  (`fenetreDesSoinsDuRound`) ? MyEdO/game#7415 */
function sonTestOffreLeSoin(get: Get, c: Combatant): boolean {
  const { catalogue } = get();
  return surfaceOf(get, c.id) && effetsDEtatEnFinDeRound(c, catalogue).some(({ effet: { flow, source } }) =>
    source?.kind === 'etat' && entreeDe('etats', source.id, catalogue)?.retireParSoins && flowHasTest(flow)
    && spellOps(flow, 'target').some((op) => op.op === 'removeCondition' && op.id?.id === source.id));
}

/** Le premier État qui blesse `c` en fin de Round (`pionsQuiBlessent`) et que son Action retire par un Test : aucun pour qui
 *  ne peut agir (`refusHorsDEtatDAgir`), ni sous un verrou (`raisonVerrouEtat`). LDB 16 l.84 ; CRB 042 l.43 */
function etatQueSonActionRetire(c: Readonly<Combatant>, cat: Catalogue): string | undefined {
  const inst = c.conditions.find((x) => {
    const def = entreeDe('etats', x.id, cat);
    return def?.recover && def.effects?.some((effet) => infligeDesDegats({ effet, stacks: 1 }))
      && pionsQuiBlessent(c, x.id, cat) > 0 && !raisonVerrouEtat(x, c, cat);
  });
  return inst && !refusHorsDEtatDAgir(c, cat) ? inst.id : undefined;
}

/** `c` porte-t-il une durée en Rounds que `tickDurations` décompte, ou un compte de Rounds depuis la pose qu'il avance ? */
function porteUneDureeEnRounds(c: Combatant): boolean {
  return (c.activeEffects ?? []).some((e) => e.duration.scale === 'rounds')
    || c.conditions.some((x) => x.roundsLeft != null || x.roundsDepuisLaPose != null || x.pionsLies?.some((p) => p.roundsLeft != null))
    || (c.castPenalties ?? []).some((p) => p.roundsLeft != null)
    || c.focus?.roundsLeft != null;
}

/** `c` vit-il les Rounds jusqu'à la minute `fin` : un effet gelé, à ops récurrentes, ou à Durée d'horloge « + » échue d'ici
 *  `fin`, ou une durée en Rounds. LDB 47 l.311 */
function faitPasserUnRound(c: Combatant, fin: number, cat: Catalogue): boolean {
  return (c.activeEffects ?? []).some((e) => e.awaitingExtension || e.opsPerRound != null || (echuAHorloge(fin)(e) && spellDurationPlusSource(e, cat)))
    || porteUneDureeEnRounds(c) || escaladeHorsCombat(c);
}

/** CRB 038 l.144. Le changement de scène ne vaut pas Aide médicale. */
function escaladeHorsCombat(c: Combatant): boolean {
  return !tempsSuspendu(c) && !!c.traumas?.some((t) => escaladeEnCours(t, 'horsCombat'));
}

function direLEntretien(get: Get, set: Set, c: Combatant, lignes: readonly EntreeDuJournal[]): void {
  journaliser(get, set, [...lignes, ...drainPendingLog(get, set).map((event) => event.entree)], 'etat', { actorId: c.id });
}

/** Les Rounds muets devant `c` d'ici la minute `fin`, que son entretien (`reprendreEntretienDesRounds`) passerait sans dé,
 *  sans ligne, sans État posé ou retiré ni échéance : 0 dès que le Round parlerait ou au doute, le Round du seuil se
 *  jouant seul ; `Infinity` sans borne, ou pour un porteur que le Round passe. Patron : `pasDeLAttente`. #6400 ;
 *  LDB 18 l.15 ; LDB 16 l.115 ; CRB 038 l.9 */
function roundsMuetsDevant(c: Readonly<Combatant>, fin: number, catalogue: Catalogue, enZone: boolean): number {
  if (enZone) return 0;
  if (tempsSuspendu(c)) return faitPasserUnRound(c, fin, catalogue) ? 0 : Infinity; // ADE3 47 l.57
  const effets = effetsDEtatEnFinDeRound(c, catalogue);
  if (effets.some((e) => infligeDesDegats(e) || joueSansPeril(e)) || faitPasserUnRound(c, fin, catalogue) || c.roundsAvantMortParCritiques != null) return 0;
  if (c.wounds.current > 0) return Infinity;
  if (effets.length || pendingPlusExtensions(c).some((o) => prolongationDue(o, fin)) || purgeDHorlogeDue(c, fin)
    || hemorragieImmediate(c, catalogue) || saigneAuRound(c) || inDeathCondition(c, catalogue) || suffocationAuRound(c, catalogue)) return 0;
  if (regimeDesBlessures(catalogue).regime === 'crb') return Infinity;
  const limite = limiteDeCritiques(c, catalogue);
  const compte = c.roundsAtZero ?? 0;
  if (compte <= limite) return limite - compte;
  return inconscientAuSeuil(c, compte, compte + 1, limite) ? 0 : Infinity;
}

/** Les Rounds que `minutes` font passer hors combat jusqu'à la minute `fin`, joués par l'entretien du groupe, de la
 *  réserve soumise à l'entretien (`reserveSoumiseALEntretien`), des détenus, des bêtes et serviteurs suivis (`betesEntretenues`),
 *  puis des fiches gardées des PNJ de scène (`fichesGardees`), où que soit leur scène. #5350 ; MyEdO/game#5585 ; #6143 */
export function jouerLEntretienDesRoundsEcoules(get: Get, set: Set, minutes: number, fin: number): SignalDeSuite {
  const rounds = Math.floor(minutes / TIME_COST.combatRound);
  if (get().battle || rounds <= 0) return undefined;
  const suivis = [...get().party, ...reserveSoumiseALEntretien(get()).map(({ heros }) => heros), ...get().detenus.map(({ heros }) => heros), ...betesEntretenues(get()).map(({ heros }) => heros)];
  const porteurs = [
    ...suivis.map(({ id }) => ({ id, vecu: minuteVecue(get(), id) })),
    ...fichesGardees(get()).map((g) => ({ id: g.fiche.id, sceneId: g.sceneId })),
  ];
  return reprendreEntretienDesRounds(get, set, { rounds, fin, porteurs, index: 0, roundActif: false });
}

/** Le porteur `p` : le héros (`porteurParId`), ou la fiche gardée du PNJ (`ficheGardee`), lue sans copie. */
function porteurDesRounds(get: Get, p: PorteurDesRounds): Readonly<Combatant> | undefined {
  return p.sceneId === undefined ? porteurParId(get(), p.id) : ficheGardee(get(), p.sceneId, p.id);
}

/** Ce que les zones posées font au Round à `p`, héros du groupe qu'elles couvrent. LDB 48 l.749 */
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

/** Rend la main au porteur qui la tient : les porteurs se publient et l'entretien reprend à `reprise`. */
function rendreLaMain(get: Get, set: Set, reprise: RepriseEntretienDesRounds): SignalDeSuite {
  set(touchActors(get()));
  confierLaSuite(set, [{ verbe: 'reprendreEntretienDesRounds', reprise }]);
  return MAIN_RENDUE;
}

/** Les étapes reprennent après la dernière conséquence jouée, avec le lot d'effets du porteur déjà entamé. Les porteurs,
 *  mutés en place, se publient (`touchActors`) une fois, à la suite confiée ou à la fin des Rounds. Chaque porteur vit
 *  son Round dans l'ordre du combat : l'Action qui retire l'État qui le blesse (`etatQueSonActionRetire`), purge d'horloge à
 *  l'instant du Round, `endOfRound`, États, agonie, puis offres de prolongation dues ; qui attend le choix de son Destin
 *  (`attendSonDestin`) n'en vit plus aucun. LDB 47 l.311 ; LRCC 23 l.107 */
export function reprendreEntretienDesRounds(get: Get, set: Set, reprise: RepriseEntretienDesRounds): SignalDeSuite {
  const { porteurs, fin: finDesRounds } = reprise;
  let { rounds, index, roundActif, soigneurs = [], soigne, entretien } = reprise;
  let mute = false;
  /** Passe `n` Rounds muets (`roundsMuetsDevant`) du porteur `lu` à terre : seule son agonie sans dé y avance. #6400 */
  const passerSesRoundsMuets = (p: PorteurDesRounds, lu: Readonly<Combatant>, n: number): void => {
    const c = p.sceneId === undefined ? lu as Combatant : hebergerLePnjGarde(get, set, p.sceneId, lu);
    mute = true;
    const sortie: Applique = [];
    tickDeath(c, sortie, get().catalogue, n);
    if (sortie.length) direLEntretien(get, set, c, sortie);
  };
  while (rounds > 0) {
    // Les Rounds muets pour tous les porteurs passent d'un pas. #6400
    if (rounds >= 2 && index === 0 && !soigne && !entretien) {
      const { catalogue } = get();
      let muets = rounds;
      for (const p of porteurs) {
        if (muets < 2) break;
        const dejaVecus = rounds - roundsAVivre(p, rounds, finDesRounds);
        const lu = porteurDesRounds(get, p);
        if (dejaVecus) muets = Math.min(muets, dejaVecus);
        else if (lu && !lu.dead && !attendSonDestin(get(), lu)) muets = Math.min(muets, roundsMuetsDevant(lu, finDesRounds, catalogue, prisesDesZones(get, p).length > 0));
      }
      if (muets >= 2) {
        for (const p of porteurs) {
          const lu = porteurDesRounds(get, p);
          if (roundsAVivre(p, rounds, finDesRounds) === rounds && lu && !lu.dead && lu.wounds.current <= 0 && !attendSonDestin(get(), lu)) passerSesRoundsMuets(p, lu, muets);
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
      if (!entretien && !soigne && debout.wounds.current <= 0 && roundsMuetsDevant(debout, finDesRounds, get().catalogue, prisesDesZones(get, p).length > 0) > 0) {
        passerSesRoundsMuets(p, debout, 1);
        roundActif = true;
        continue;
      }
      const aRetirer = entretien || soigneurs.includes(p.id) ? undefined : etatQueSonActionRetire(debout, get().catalogue);
      if (aRetirer) {
        const c = p.sceneId === undefined ? debout as Combatant : hebergerLePnjGarde(get, set, p.sceneId, debout);
        mute = true;
        roundActif = true;
        soigneurs = [...soigneurs, c.id];
        const avant = comptePorteursDeSuite(get());
        const etape = garanti(etapeDeLiberation(get, c, aRetirer, { id: idDansLaSequence(get, `liberation-${c.id}`, 'upkeep'), meta: { differeLaSuite: true } }), aRetirer, 'étape de la libération');
        openSequence(get, set, { title: t('fenetre.recuperation'), icon: etape.icon, purpose: 'upkeep', steps: [etape] });
        if (comptePorteursDeSuite(get()) > avant) return rendreLaMain(get, set, enCours({ index, ...(soigne ? { soigne } : {}) }));
      }
      const lu = porteurDesRounds(get, p);
      if (!lu || lu.dead) continue;
      const neuf = !entretien;
      if (!entretien) {
        const effets = effetsDEtatEnFinDeRound(lu, get().catalogue);
        const avecAgonie = !tempsSuspendu(lu) && (lu.wounds.current <= 0 || lu.roundsAvantMortParCritiques != null || effets.some(infligeDesDegats));
        if (!avecAgonie && !effets.some(joueSansPeril) && !faitPasserUnRound(lu, finDesRounds, get().catalogue) && !prisesDesZones(get, p).length) continue;
        entretien = { avecAgonie };
      }
      // Le PNJ qui vit ce Round entre parmi les acteurs en jeu, comme un héros. #5350
      const c = p.sceneId === undefined ? lu as Combatant : hebergerLePnjGarde(get, set, p.sceneId, lu);
      mute = true;
      if (neuf) {
        roundActif = true;
        delete c.perteDeFinDeRound; // CRB 042 l.13
        const avant = comptePorteursDeSuite(get());
        const prisAuRound = (): string[] => [...soigneurs, ...occupes(get, porteurs)];
        const soigneur = soigne || surfaceDuChoix(get, c.id) ? undefined : soignerDOffice(get, set, c, prisAuRound);
        if (soigneur) soigneurs = [...soigneurs, soigneur];
        else if (!soigne && !sonTestOffreLeSoin(get, c)) offrirLeSoinDuRound(get, set, c, prisAuRound);
        if (comptePorteursDeSuite(get()) > avant) return rendreLaMain(get, set, enCours({ index, soigne: true }));
        direLEntretien(get, set, c, purgerLHorlogeAuRound(get, set, c, instant));
        if (comptePorteursDeSuite(get()) > avant) return rendreLaMain(get, set, enCours({ index, soigne: true }));
        const { forgerUnId, campaignNarratif, catalogue } = get();
        const resolveTrapping = objetDuNarratif(campaignNarratif, catalogue);
        const fin = endOfRound(c, forgerUnId, resolveTrapping, catalogue, instant, crochetsDeBlessure(get, set));
        // CRB 042 l.73. Le Round compté depuis la pose peut faire échoir une perte périodique.
        if (!entretien.avecAgonie && effetsDEtatEnFinDeRound(c, catalogue).some(infligeDesDegats)) entretien = { ...entretien, avecAgonie: true };
        direLEntretien(get, set, c, [...fin.journal, ...jouerLesFinsDEffet(get, set, c, fin.echus)]);
        if (comptePorteursDeSuite(get()) > avant) return rendreLaMain(get, set, enCours({ index, entretien }));
      }

      const { avecAgonie } = entretien;
      const effets = entretien.effetsRestants ?? effetsDEtatEnFinDeRound(c, get().catalogue)
        .filter((e) => avecAgonie || joueSansPeril(e));
      for (const [position, { effet, stacks, condition, actif }] of effets.entries()) {
        if (attendSonDestin(get(), c)) break;
        const avant = comptePorteursDeSuite(get());
        const lignes = applyTriggeredEffects(get, c, [effet], 'onRoundEnd', { set, stacks, actif, ...(condition ? { pertesDeFinDeRound: true } : {}) });
        direLEntretien(get, set, c, lignes);
        if (comptePorteursDeSuite(get()) > avant) return rendreLaMain(get, set, enCours({ index, entretien: { avecAgonie, effetsRestants: effets.slice(position + 1) } }));
      }
      if (attendSonDestin(get(), c)) continue;
      // CRB 038 l.92 ; CRB 042 l.53-55. L'Inconscient reçu au Test ne consomme pas le premier Round de son délai.
      if (avecAgonie && !entretien.perteDeSangTraitee && regimeDesBlessures(get().catalogue).regime === 'crb') {
        const perte = testDePerteDeSang(get, c, 'crb');
        if (Array.isArray(perte)) direLEntretien(get, set, c, perte);
        else if (perte) {
          const avant = comptePorteursDeSuite(get());
          openSequence(get, set, { title: t('step.perteDeSang'), icon: perte.icon, purpose: 'upkeep', steps: [perte] });
          if (comptePorteursDeSuite(get()) > avant) {
            return rendreLaMain(get, set, enCours({ index, entretien: { avecAgonie, effetsRestants: [], perteDeSangTraitee: true } }));
          }
        }
      }
      if (!entretien.escaladeTraitee && !c.dead && escaladeHorsCombat(c)) {
        const avant = comptePorteursDeSuite(get());
        direLEntretien(get, set, c, jouerLEscaladeDesTraumas(get, set, c, 'horsCombat'));
        if (comptePorteursDeSuite(get()) > avant) {
          return rendreLaMain(get, set, enCours({ index, entretien: { avecAgonie, effetsRestants: [], perteDeSangTraitee: true, escaladeTraitee: true } }));
        }
      }
      if (attendSonDestin(get(), c)) continue;
      if (!entretien.agonieTraitee && (avecAgonie || (c.roundsAvantMortParCritiques === 0 && !tempsSuspendu(c)))) {
        const de = etapeDAgonie(get, c);
        if (de) {
          const avant = comptePorteursDeSuite(get());
          jouerLaSequence(get, set, { title: t('fenetre.agonie'), icon: de.icon, purpose: 'upkeep', steps: [de] });
          if (comptePorteursDeSuite(get()) > avant) {
            return rendreLaMain(get, set, enCours({ index, entretien: { avecAgonie, effetsRestants: [], perteDeSangTraitee: true, escaladeTraitee: true, agonieTraitee: true } }));
          }
        } else direLEntretien(get, set, c, finDuRoundDAgonie(c, hemorragieImmediate(c, get().catalogue), get().catalogue));
      }
      const prises = prisesDesZones(get, p);
      for (let jouees = entretien.zonesJouees ?? 0; jouees < prises.length && !c.dead && !attendSonDestin(get(), c); jouees++) {
        const avant = comptePorteursDeSuite(get());
        direLEntretien(get, set, c, jouerLaPriseDeZone(get, set, prises[jouees]).map((e) => e.entree));
        if (comptePorteursDeSuite(get()) > avant)
          return rendreLaMain(get, set, enCours({ index, entretien: { avecAgonie, effetsRestants: [], perteDeSangTraitee: true, escaladeTraitee: true, agonieTraitee: true, zonesJouees: jouees + 1 } }));
      }
      const avantLesOffres = comptePorteursDeSuite(get());
      direLEntretien(get, set, c, offrirLesProlongations(get, set, c, pendingPlusExtensions(c).filter((o) => prolongationDue(o, instant))));
      if (comptePorteursDeSuite(get()) > avantLesOffres) return rendreLaMain(get, set, enCours({ index: index + 1, entretien: undefined }));
    }
    if (!roundActif) break;
    rounds--;
    index = 0;
    roundActif = false;
    soigneurs = [];
  }
  if (mute) set(touchActors(get()));
  libererLesPnjsHeberges(get, set);
  return undefined;
}
