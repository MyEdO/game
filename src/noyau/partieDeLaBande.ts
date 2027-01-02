/**
 * LA PARTIE D'UNE BANDE : une sauvegarde ordinaire que le monde fabrique pour le joueur d'une bande, sa semaine
 * (`envoyerLaBande`) ou une affaire du tour (`partieDeLAffaire`), clé par clé selon sa part (`PART_DES_CLES`), et son retour
 * au monde (`rendreLaBande`). MyEdO/game#5325
 */
import { graineDerivee } from '../engine/dice';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { ELAN_NUL } from '../engine/elan';
import type { AttackResult, RollBreakdown } from '../engine/modeDeCombat';
import type { TestResult } from '../engine/tests';
import { blessuresPosees } from '../engine/characteristics';
import { CHAR_KEYS, LOCALISATIONS_DE_COUP, type ArmourPoints, type Characteristics, type Combatant } from '../engine/types';
import { t } from '../i18n';
import { dataLabel } from '../data/schemas/dataLabel';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import type { IdDeLieu } from '../lib/idDeLieu';
import { defenseDeLEtape } from './combat/oppositionDuCoup';
import type { SceneEntity } from './monde/scene';
import { sansBandeAuGroupe, vuDeLaBande } from './bandesDeJoueurs';
import {
  changerLaCompagnie,
  bandeSortie,
  compagnieDeLaPlace,
  compagnieParId,
  refusDuTourRetenu,
  compagniesDuParticipant,
  effectifDeLaCompagnie,
  herosPlaces,
  nommesPlaces,
  participantDeLaCompagnie,
  placeDuHeros,
  positionDuGroupe,
  refusDuLieuOccupe,
} from './compagnies';
import type { IdDeCompagnie } from './designations';
import { instancesALaSortie } from './entreeEnScene';
import { fenetreDuJeu } from './combatAuto';
import type { BatchParticipant, CascadeStep, PendingCascade } from './pendings/cascade';
import { type Compagnie, type EtatDeJeu, type Jeu } from './etat';
import { type BattleState, type ScenarioEnBataille } from './etatDeBataille';
import { type MembreDeLaReserve } from './etatDesCompagnies';
import type { Get, PatchDeFlux, Set } from './flowTypes';
import { PLAGE_D_IDS, plusGrandRangPorte, RANG_HORS_DU_MONDE } from './idsDuMonde';
import { objectifsExclusifs } from './lieuFlow';
import { introductionDuScenario } from './objectifDeBataille';
import { JET_FIGE, jetFigeRevele } from './netOwnership';
import type { CatalogueDeLaPartie, MachinerieDuNoyau } from './machinerieDuNoyau';
import { modaleActive, surfaceTientLaMain } from './modalArbiter';
import {
  avecLaBande,
  avecLeursOrigines,
  bandeRendue,
  clesFiltrees,
  compagnieDuPorteur,
  partDeLaCle,
  participantEchange,
  PART_DES_CLES,
  memoireDuGroupe,
} from './partDesCles';
import { releaseHeroSeats } from './compositionDuGroupe';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { type DonneesDeSave, type SaveGame } from './persistance/formeDeLaSave';
import { PARTICIPANT_LOCAL, type IdParticipantDeCampagne } from './participantsDeCampagne';
import { inBattleId } from './monde/combatants';
import { marquesDuMonde } from './monde/usable';
import { bandesDeLaRencontre, bandesDesJoueurs, siegeDe } from './sieges';
import { caseDeZoneEnVue, caseEnVue, combattantEnVue, nomDejaVu, pourLeLecteur, sansLesNoms } from './visionDuGroupe';
import { lumieresDe } from './visionState';
import { campDuGroupe } from './blocs';
import type { Camp } from '../engine/relations';
import { piegeConnuDe } from './monde/zones';
import { lieuxTenus } from './camps';
import { compagniesDe, partieDeLaRencontre, rencontreAuxDesDuMonde } from './tourDeCampagne/rencontre';
import { direLesRevelations } from './tourDeCampagne/journal';
import { refusSansTour } from './tourDeCampagne/ordres';
import { bandesVuesNotees, regardDe } from './vueDesBandes';
import { lieuDeLaScene, placeById, placeServiceMerchantId } from './worldMap';
import { etatInitialDuJeu } from './etatInitial';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Ce qu'un joueur connaît d'une compagnie qui n'est pas la sienne : son nom, sa place, sa faction et son coffre, sans membre. PUR. */
const compagnieAuLoin = ({ id, label, position, faction, coffre }: Compagnie): Compagnie => ({ id, label, position, reserve: [], ...(faction === undefined ? {} : { faction }), ...(coffre ? { coffre } : {}) });

type Monde = Jeu & CatalogueDeLaPartie & Pick<MachinerieDuNoyau, 'reserverDesIds'>;

/** Les clés `cles` de la partie, chacune à la valeur que rend `f`. PUR. */
const clesDeLaPartie = <K extends keyof EtatDeJeu>(cles: readonly K[], f: (cle: K) => EtatDeJeu[K]): Partial<Pick<EtatDeJeu, K>> => tableTotale(cles, f) as Partial<Pick<EtatDeJeu, K>>;

/** Les clés de part `partie`, à l'état initial d'une partie à la minute `minute`. PUR. */
export function clesNeuves(minute: number, cat: Catalogue = catalogueDuProcessus()): Partial<EtatDeJeu> {
  const neuf = etatInitialDuJeu(minute, cat);
  return clesDeLaPartie((Object.keys(PART_DES_CLES) as (keyof DonneesDeSave)[]).filter((cle) => partDeLaCle(cle) === 'partie'), (cle) => neuf[cle]);
}

/** La sauvegarde de la partie où la compagnie `compagnie` du monde `monde` est au groupe (`vuDeLaBande`), ses compagnies seules au
 *  participant local, celles que tenait ce dernier au sien, chaque clé selon sa part (`PART_DES_CLES`), ses dés, la graine de son tour et sa suite de brouillons au flux dérivé de `segments`.
 *  D'une compagnie que `portee` refuse, un autre joueur ne montre que son nom, sa faction et sa place, et des candidats que
 *  leur place ; sous `ReglageDuTour.vue`, une compagnie de l'IA que `portee` refuse non plus, d'aucune la place quand elle ne la
 *  voit pas (`regardDe`), et de l'IA, ni ce qu'elle vise, ni son expédition, ni ce dont elle se souvient ; d'aucune autre que les siennes, son camp (MyEdO/game#7875) ; d'un contrat `exclusif` qu'il tient, que sa prise (`Jeu.exclusifsTenus`), comme d'un personnage nommé (`Jeu.personnagesTenus`). PUR. */
function partieDerivee(source: Monde, compagnie: IdDeCompagnie, portee: (c: Compagnie) => boolean, segments: readonly (string | number)[]): SaveGame {
  const monde: Monde = { ...source, ...bandesVuesNotees(source) };
  const sienne = garanti(compagnieParId(monde, compagnie), compagnie, 'bande de la partie');
  const voile = monde.reglageDuTour?.vue !== undefined;
  const regard = regardDe(monde, sienne);
  const participant = participantDeLaCompagnie(monde, compagnie);
  const vue = { ...vuDeLaBande(monde, compagnie, monde.catalogue), catalogue: monde.catalogue };
  const place = (c: Compagnie) => (regard(c).vue ? {} : { position: null });
  const entieres = new Set(vue.compagnies.filter(portee).map((c) => c.id));
  const compagnies = vue.compagnies.map((c): Compagnie => {
    const { participant: sien, ...locale } = c;
    if (c.candidats && !entieres.has(c.id)) return { ...c, reserve: [] };
    if (compagniesDuParticipant(monde, participant).some((x) => x.id === c.id)) return locale;
    if (c.pilotage && voile) {
      const { aVu: _souvenirs, eclaireur: _eclaireur, camp: _camp, ...montree } = c;
      const { motif: _motif, grief: _grief, expedition: _expedition, ...pilotage } = c.pilotage;
      return { ...(entieres.has(c.id) ? montree : { ...compagnieAuLoin(c), ...place(c) }), pilotage };
    }
    if (c.pilotage || c.candidats) return c;
    const { flags: _flags, memoire: _memoire, captifsARegler: _decides, aVu: _aVu, eclaireur: _auLoin, camp: _camp, ...sansSecret } = locale;
    const autre = { participant: sien || participant };
    return entieres.has(c.id) ? { ...sansSecret, ...autre }
      : { ...compagnieAuLoin(c), ...autre, ...place(c) };
  });
  const etat = { ...vue, ...clesFiltrees(monde, vue, participant, (id) => entieres.has(id)), compagnies, lieuOuvert: positionDuGroupe(vue) !== null };
  const { graine, numero } = garanti(monde.tourDeCampagne, 'tourDeCampagne', 'tour de la partie du monde');
  const exclusifs = monde.worldMap ? objectifsExclusifs(monde.worldMap)(monde.catalogue) : new Set<string>();
  const exclusifsTenus = monde.objectives.filter((o) => exclusifs.has(o.id) && !etat.objectives.some((sien) => sien.id === o.id)).map((o) => o.id);
  const personnagesTenus = [...new Set([...monde.personnagesTenus, ...nommesPlaces(herosPlaces(monde), monde.catalogue)])].filter((id) => !nommesPlaces(herosPlaces(etat), monde.catalogue).includes(id));
  return {
    ...snapshotSave({ ...etat, ...clesNeuves(monde.gameTime, etat.catalogue), exclusifsTenus, personnagesTenus, tourDeCampagne: etat.tourDeCampagne && { ...etat.tourDeCampagne, graine: graineDerivee(graine, numero, ...segments, 'tour') }, suiteDesBrouillons: { graine: graineDerivee(graine, numero, ...segments, 'brouillons'), rang: 0 } }, new Date(0).toISOString()),
    tirage: graineDerivee(graine, numero, ...segments),
  };
}

/** Le combattant `c` tel que le connaît un joueur qui ne le voit pas : son id, son camp, son nom s'il l'a déjà vu, et s'il est
 *  mort ou sorti de la rencontre ; ni sa case ni sa fiche. PUR. MyEdO/game#6358 */
function horsDeVue(vue: Jeu, c: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const nu: Omit<Combatant, 'wounds'> = {
    id: c.id, camp: c.camp, label: nomDejaVu(vue, c.id) ?? t('vision.horsDeVue'), ...(c.dead ? { dead: true } : {}), ...(c.outOfRencontre ? { outOfRencontre: true } : {}),
    characteristics: tableTotale(CHAR_KEYS, () => 0) as Characteristics, armour: tableTotale(LOCALISATIONS_DE_COUP, () => 0) as ArmourPoints,
    weapons: [], skills: [], talents: [], movement: 0, advantage: ELAN_NUL, conditions: [],
  };
  return { ...nu, wounds: blessuresPosees(nu, 1, undefined, cat) };
}

/** Le scénario `scenario` pour qui tient les compagnies `siennes` : de ce qu'il cache, les lieux qui restent à fouiller ; de sa
 *  personne, tout sauf où elle va ; de la réserve, la sienne. PUR. MyEdO/game#6358 */
function scenarioEnVue({ label, annonce, objets, exposition, exposes, lachesEnFuite, cache, fond, personne, encercle, reserve, pieges }: ScenarioEnBataille, siennes: ReadonlySet<IdDeCompagnie>, camp: Camp): ScenarioEnBataille {
  const sienne = reserve?.compagnies.filter((c) => siennes.has(c.compagnie)) ?? [];
  return {
    label, annonce, objets, exposes, ...(exposition ? { exposition } : {}), ...(cache ? { cache: { lots: [], aFouiller: cache.aFouiller } } : {}),
    ...(lachesEnFuite ? { lachesEnFuite } : {}), ...(fond ? { fond } : {}), ...(personne ? { personne: { ...personne, itineraire: [] } } : {}), ...(encercle ? { encercle } : {}),
    ...(pieges ? { pieges: { ...pieges, poses: pieges.poses.filter((p) => p.camp === camp) } } : {}),
    ...(reserve && sienne.length ? { reserve: { ...reserve, compagnies: sienne } } : {}),
  };
}

/** La bataille `battle` réduite à ce que `vue` en voit, sans `caches`, les combattants hors de sa vue : ses évènements à venir tus, chacun à `horsDeVue`, sa
 *  lumière sans porteur (`lumieresDe`), les cases des zones qu'elle ne voit pas et les pièges qu'elle ignore retirés (`caseDeZoneEnVue`, `piegeConnuDe`), son scénario à ce
 *  qu'en savent les compagnies `siennes` (`scenarioEnVue`), et des bandes, nul membre d'une réserve tue ; d'un actif caché, ni
 *  geste armé ni tour en cours ; d'un geste préparé contre un caché, rien. PUR. */
function batailleEnVue(vue: Jeu, battle: BattleState, caches: ReadonlySet<string>, siennes: ReadonlySet<IdDeCompagnie>, cat: Catalogue = catalogueDuProcessus()): BattleState {
  const { zones, scenario, bandes } = battle;
  const tus = new Set(scenario?.reserve?.compagnies.flatMap((c) => (siennes.has(c.compagnie) ? [] : c.membres)));
  const lumieres = lumieresDe(vue, battle.combatants.filter((c) => caches.has(c.id)));
  const { auRound: _aVenir, ...connue } = battle;
  return {
    ...connue,
    combatants: battle.combatants.map((c) => (caches.has(c.id) ? horsDeVue(vue, c, cat) : c)),
    ...(caches.has(battle.order[battle.turn])
      ? { reachable: new Map(), preview: null, moveSnapshot: null, action: null, selectedSpellId: null, selectedAttack: undefined, tourEnCours: undefined }
      : battle.preview && 'targetId' in battle.preview && caches.has(battle.preview.targetId) ? { preview: null } : {}),
    ...(scenario ? { scenario: scenarioEnVue(scenario, siennes, campDuGroupe(vue)) } : {}),
    ...(bandes && tus.size ? { bandes: Object.fromEntries(Object.entries(bandes).map(([camp, b]) => [camp, { ...b!, effectif: b!.effectif.filter((id) => !tus.has(id)) }])) } : {}),
    ...(zones ? { zones: zones.filter((z) => !z.piege || piegeConnuDe(z, campDuGroupe(vue))).map((z) => ({ ...z, tiles: z.tiles.filter(caseDeZoneEnVue(vue)) })) } : {}),
    ...(lumieres.length ? { lumieres } : {}),
    ...(battle.tirsRapides ? { tirsRapides: battle.tirsRapides.flatMap(({ id, auRang }) => (caches.has(id) ? [] : [{ id, ...(auRang ? { auRang } : {}) }])) } : {}),
  };
}

/** La séquence `pc` pour qui ne voit pas `caches` : de l'étape d'un caché, ou du coup porté à un caché, qui joue et sa sorte seuls, hors d'une étape
 *  partagée (`groupOwner`) ; de sa rangée, ce qu'elle teste, tant qu'elle est due ; des autres étapes, `montree`. PUR.
 *  MyEdO/game#6358 */
function sequenceEnVue(pc: PendingCascade, caches: ReadonlySet<string>, montree: (e: CascadeStep) => CascadeStep): PendingCascade {
  const rangee = ({ id, interactive, label, teste, difficulty }: BatchParticipant) => ({ id, interactive, label, teste, difficulty, result: null }) as BatchParticipant;
  const etape = (e: CascadeStep): CascadeStep => {
    const cachee = [e.actorId, e.meta?.coup?.targetId].some((id) => id !== undefined && caches.has(id));
    if (cachee && !e.groupOwner) return { id: e.id, kind: e.kind, label: e.label, actorId: e.actorId };
    return e.participants ? { ...e, participants: e.participants.flatMap((p) => (!caches.has(p.id) ? [p] : p.interactive && !p.result ? [rangee(p)] : [])) } : montree(e);
  };
  return { ...pc, participants: pc.participants.map(etape) };
}

/** La fin de la bataille `battle` de `partie`, lue par le siège `siege` du camp de `vue` : les pertes de son seul camp, le butin du
 *  camp vainqueur qui le reçoit, et chez l'autre la sortie de son propre écran (`BattleState.sortie`). PUR. MyEdO/game#6358 */
function finEnVue(partie: Jeu, vue: Jeu, battle: BattleState, siege: number): Pick<Jeu, 'battle' | 'pendingVictory'> {
  const { pendingVictory } = partie;
  if (!battle.over) return { battle, pendingVictory };
  const camp = campDuGroupe(vue);
  const recoit = !!pendingVictory && camp !== 'neutre' && battle.over[camp] === 'victoire';
  const siennes = camp === 'neutre' ? undefined : battle.pertes?.[camp];
  const sortie = pendingVictory && !recoit ? { porteur: garanti(vue.party[0], siege, 'membre de la bande').id, faite: !!pendingVictory.readyBySeat?.[siege] } : undefined;
  return {
    battle: { ...battle, pertes: { groupe: [], ...(siennes ? { [camp]: siennes } : {}) }, ...(sortie ? { sortie } : {}) },
    pendingVictory: recoit ? pendingVictory : null,
  };
}

/** Le résultat de Test `r` sans son dé : son DR et son issue se lisent, son dé est masqué (`RollMask`). */
const sansLeDe = <R extends TestResult | RollBreakdown>({ roll: _roll, ...tu }: R): R => tu as unknown as R;
/** L'attaque `pa` dont le dé de l'attaquant est masqué. PUR. */
const attaqueSansLeDe = <A extends { result: AttackResult | null }>(pa: A): A => {
  if (!pa.result) return pa;
  const { attackerRoll: _roll, attackerDetail, ...tu } = pa.result;
  return { ...pa, result: { ...tu, ...(attackerDetail ? { attackerDetail: sansLeDe(attackerDetail) } : {}) } };
};

/** Les étapes de `partie` pour le siège `siege` de `vue` : tant que la réponse d'une défense due l'est aussi (`jetFigeRevele`), l'étape
 *  de la défense et celle de l'attaque qu'elle oppose y perdent le dé de l'attaquant. PUR. MyEdO/game#6358 */
function sansLesDesTus(partie: Jeu, vue: Jeu, siege: number): (e: CascadeStep) => CascadeStep {
  const lecteur = { ...vue, battle: partie.battle, net: { ...vue.net, mySeat: siege } };
  const tue = (e: CascadeStep): boolean => !!e.meta?.defense && !e.committed && !jetFigeRevele(lecteur, JET_FIGE.defense(defenseDeLEtape(partie, e)));
  const attaquants = new Set([partie.pendingCascade, ...partie.suspendedCascades].flatMap((pc) => pc?.participants.filter(tue).map((e) => e.meta!.defense!.attackerId) ?? []));
  return (e) => {
    const { defense, coup } = e.meta ?? {};
    if (defense && tue(e)) {
      const { suite } = defense;
      return { ...e, meta: { ...e.meta, defense: { ...defense, atk: sansLeDe(defense.atk), suite: suite.mode === 'pilotee' ? { ...suite, pa: attaqueSansLeDe(suite.pa) } : suite } } };
    }
    return coup && attaquants.has(coup.attackerId) ? { ...e, meta: { ...e.meta, coup: attaqueSansLeDe(coup) } } : e;
  };
}

/** La bataille partagée `partie` (`partieDeLAffaire`) telle que la reçoit le siège `siege`, dont une bande s'y bat : sa bande
 *  au groupe (`vuDeLaBande`), ses seules clés (`clesFiltrees`), sans graine ; d'une autre compagnie, ce qu'il en connaît au loin
 *  (`compagnieAuLoin`), son pilotage ou son joueur, et ses combattants en vue ; la bataille par les yeux de son camp
 *  (`batailleEnVue`, `sequenceEnVue`, `finEnVue`), l'introduction du scénario à son rôle (`introductionDuScenario`), aucune
 *  fenêtre d'un combattant caché ni table à son id (`pourLeLecteur`), aucun dé que l'écran lui masque (`sansLesDesTus`). Chaque combattant garde son siège
 *  (`net.ownership`), et chaque participant l'id que `net` attribue au sien. PUR. MyEdO/game#6358 */
export function partieVueDuSiege<P extends Jeu & CatalogueDeLaPartie>(partie: P, siege: number): P {
  const sienne = garanti(bandesDeLaRencontre(partie).find((b) => b.siege === siege), siege, 'bande du siège').compagnie;
  const participant = participantDeLaCompagnie(partie, sienne);
  const siennes = new Set(compagniesDuParticipant(partie, participant).map((c) => c.id));
  const lue = vuDeLaBande(partie, sienne, partie.catalogue);
  const { battle, pendingCascade, actorMove } = partie;
  const combattants = battle?.combatants ?? [];
  const vue: Jeu = {
    ...lue, party: lue.party.map((h) => inBattleId(battle, h.id) ?? h), journal: partie.journal, reperesDuJournal: partie.reperesDuJournal,
    net: { ...lue.net, slots: lue.net.slots.map(() => siege), ownership: Object.fromEntries([...combattants.map((c) => [c.id, siegeDe(partie, c.id)]), ...effectifDeLaCompagnie(lue, sienne).map((h) => [h.id, siege])]) },
  };
  const caches = new Set(combattants.filter((c) => !combattantEnVue(vue, c)).map((c) => c.id));
  const enVue = new Set(combattants.filter((c) => !caches.has(c.id)).map((c) => c.id));
  const cache = (id: string | null | undefined): boolean => !!id && caches.has(id);
  const lisible = <V,>(valeur: V | null, porteur: string | null | undefined): V | null => (cache(porteur) ? null : valeur);
  const regard = regardDe(partie, garanti(compagnieParId(partie, sienne), sienne, 'bande du siège'));
  const compagnies = vue.compagnies.map((c): Compagnie => (siennes.has(c.id) ? c : {
    ...compagnieAuLoin(c), ...(regard(c).vue ? {} : { position: null }), reserve: c.reserve.filter((m) => enVue.has(m.heros.id)).map(({ heros }) => ({ heros, lieu: null })),
    ...(c.pilotage ? { pilotage: { profil: c.pilotage.profil, dernierTour: c.pilotage.dernierTour } } : c.candidats ? { candidats: true, ...(c.offre !== undefined && { offre: c.offre }) } : { participant: c.participant ?? PARTICIPANT_LOCAL }),
  }));
  const neuf = etatInitialDuJeu(partie.gameTime, partie.catalogue);
  const deLaPartie = (Object.keys(PART_DES_CLES) as (keyof DonneesDeSave)[]).filter((cle) => partDeLaCle(cle) === 'partie' && cle !== 'scene' && cle !== 'net');
  const fenetresCachees = cache(fenetreDuJeu(partie)?.proprietaire) ? clesDeLaPartie(deLaPartie.filter((cle) => cle.startsWith('pending')), (cle) => neuf[cle]) : {};
  const adverse = actorMove && !vue.party.some((h) => h.id === actorMove.id);
  const montree = sansLesDesTus(partie, vue, siege);
  const jouee = {
    ...vue, ...(battle ? finEnVue(partie, vue, batailleEnVue(vue, battle, caches, siennes, partie.catalogue), siege) : {}), ...fenetresCachees,
    facing: partie.facing,
    pendingCascade: pendingCascade && sequenceEnVue(pendingCascade, caches, montree),
    suspendedCascades: partie.suspendedCascades.map((pc) => sequenceEnVue(pc, caches, montree)),
    actorMove: lisible(adverse ? { ...actorMove, path: actorMove.path.filter((c) => caseEnVue(vue, c)) } : actorMove, actorMove?.id),
    actorAim: cache(partie.actorAim?.fromId) || cache(partie.actorAim?.toId) ? null : partie.actorAim, actorAoe: lisible(partie.actorAoe, partie.actorAoe?.casterId), preemptAiming: lisible(partie.preemptAiming, partie.preemptAiming),
  };
  const camp = campDuGroupe(vue), scenario = camp === 'groupe' || camp === 'neutre' ? undefined : battle?.scenario;
  const textes = sansLesNoms(combattants.filter((c) => caches.has(c.id)), jouee.battle?.combatants ?? [], scenario && camp !== 'neutre' ? [[introductionDuScenario(scenario, 'groupe'), introductionDuScenario(scenario, camp)]] : []);
  const cles = clesFiltrees(partie, vue, participant, (id) => siennes.has(id));
  return {
    ...partie, ...jouee, ...cles, compagnies, tourDeCampagne: { ...cles.tourDeCampagne!, graine: neuf.suiteDesBrouillons.graine }, suiteDesBrouillons: neuf.suiteDesBrouillons,
    ...clesDeLaPartie([...deLaPartie, 'journal' as const], (cle) => pourLeLecteur(jouee[cle], textes, caches)),
  };
}

/** La partie de la semaine de la bande `compagnie` du monde `monde`, qui y forge ses ids au rang `ids` : ses compagnies, celles de
 *  l'IA, sous `ReglageDuTour.vue` celles de son lieu, et les candidats de son lieu y vont entiers. PUR. */
export function partieDeLaBande(monde: Monde, compagnie: IdDeCompagnie, ids: number): SaveGame {
  const participant = participantDeLaCompagnie(monde, compagnie);
  const lieu = compagnieParId(monde, compagnie)?.position?.lieu;
  const portee = (c: Compagnie): boolean => (c.pilotage ? !monde.reglageDuTour?.vue || (!c.cachee && c.position?.lieu === lieu)
    : c.candidats ? c.position?.lieu === lieu : participantDeLaCompagnie(monde, c.id) === participant);
  const save = partieDerivee(monde, compagnie, portee, ['bande', compagnie, ids]);
  return { ...save, data: { ...save.data, prochainId: ids } };
}

/** La partie `partie` d'une rencontre aux dés du monde où le groupe n'est pas, sans rien de ce que le monde fait ailleurs pendant ce tour : la même,
 *  que ses autres affaires se jouent avant ou après elle. De la compagnie du groupe, vide, son nom et sa faction
 *  (`compagnieAuLoin`), sans coffre, mémoire ni drapeau hors des marques du monde (`marquesDuMonde`) ; les tenants de son lieu ; les ententes entre les factions de ses camps ; ses seuls faits (sa révélation, les
 *  départs, les expéditions et les arrivées de ses camps, et leurs origines), renumérotés ; aucun étal ; ses ids neufs au-delà de ceux du monde
 *  (`RANG_HORS_DU_MONDE`). PUR. MyEdO/game#7989 ; MyEdO/game#8184 */
function auxSeulsCamps(partie: SaveGame): SaveGame {
  const { data } = partie;
  const tour = garanti(data.tourDeCampagne, 'tourDeCampagne', 'tour de la partie dérivée');
  const [rencontre] = tour.rencontres;
  const ids = new Set(compagniesDe(rencontre));
  const lieu = 'lieu' in rencontre ? cleDuNoeud(rencontre.lieu) : undefined;
  const factions = new Set<string>(data.compagnies.flatMap((c) => (ids.has(c.id) && c.faction !== undefined ? [c.faction] : [])));
  const entreElles = <T>(par: Readonly<Record<string, T>>) => Object.fromEntries(Object.entries(par).filter(([faction]) => factions.has(faction)));
  const requis = avecLeursOrigines(data.faitsDuTour, [
    rencontre.fait, ...Object.values(tour.trajets).flatMap((x) => x?.faitDuDepart ?? []), ...data.compagnies.flatMap((c) => c.pilotage?.expedition?.fait ?? []),
    ...data.faitsDuTour.flatMap(({ rang, fait }) => (fait.genre === 'arrivee' && ids.has(fait.compagnie.id) ? [rang] : [])),
  ]);
  const siens = data.faitsDuTour.filter(({ rang }) => requis.has(rang));
  const rangs = new Map(siens.map(({ rang }, i) => [rang, i]));
  const au = (rang: number): number => garanti(rangs.get(rang), rang, 'fait de la rencontre');
  return {
    ...partie,
    data: {
      ...data,
      prochainId: RANG_HORS_DU_MONDE,
      ...memoireDuGroupe(etatInitialDuJeu(partie.gameTime)), lieuOuvert: false, flags: marquesDuMonde(data.flags),
      merchantStocks: {}, etalsDuJour: [], recherchesDuMilieu: {},
      compagnies: data.compagnies.map((c) => {
        const { pilotage, coffre: _coffre, ...vide } = c;
        if (c.id === data.compagnieDuGroupe) return compagnieAuLoin(vide);
        return pilotage?.expedition ? { ...c, pilotage: { ...pilotage, expedition: { ...pilotage.expedition, fait: au(pilotage.expedition.fait) } } } : c;
      }),
      tenants: Object.fromEntries(Object.entries(data.tenants).filter(([cle]) => cle.split('/')[0] === lieu)),
      ententes: Object.fromEntries(Object.entries(entreElles(data.ententes)).map(([de, envers]) => [de, entreElles(envers ?? {})]).filter(([, envers]) => Object.keys(envers).length)),
      lignesAuJournal: siens.length,
      faitsDuTour: siens.map(({ fait }, rang) => ({ rang, fait: 'origine' in fait ? { ...fait, origine: au(fait.origine) } : fait })),
      tourDeCampagne: {
        ...tour, rencontres: [{ ...rencontre, fait: au(rencontre.fait) }],
        trajets: Object.fromEntries(Object.entries(tour.trajets).map(([id, x]) => [id, x && { ...x, faitDuDepart: au(x.faitDuDepart) }])),
      },
    },
  };
}

/** La partie de la première affaire en attente du monde `monde`, réduite à elle (`partieDeLaRencontre`) : la compagnie
 *  `compagnie` au groupe, par défaut celle en visite, sinon celle du groupe du monde ; d'une rencontre aux dés du monde
 *  où cette compagnie n'est pas, ses seuls camps (`auxSeulsCamps`). PUR. MyEdO/game#6357 ; MyEdO/game#7989 */
export function partieDeLAffaire(monde: Monde, compagnie?: IdDeCompagnie): SaveGame {
  const rencontre = garanti(monde.tourDeCampagne?.rencontres[0], 'rencontres', 'rencontre en attente du tour');
  const auGroupe = 'visite' in rencontre ? rencontre.visite : compagnie ?? monde.compagnieDuGroupe;
  const siennes = new Set([auGroupe, ...compagniesDe(rencontre)]);
  const partie = partieDeLaRencontre(partieDerivee(monde, auGroupe, (c) => siennes.has(c.id), ['affaire', auGroupe]));
  return compagniesDe(rencontre).includes(auGroupe) || !rencontreAuxDesDuMonde(monde) ? partie : auxSeulsCamps(partie);
}

/** Les étapes de la cascade `cascade` que portent les héros `siens`, chacune réduite à leurs rangées, sans la suite que sa
 *  clôture joue au monde. PUR. */
function etapesDeLaBande({ title, icon, cursor, seq, purpose, participants }: PendingCascade, siens: ReadonlySet<string>): PendingCascade {
  const etapes = participants.map(({ foldMemo: _explore, ...etape }) => (etape.participants ? { ...etape, participants: etape.participants.filter((r) => siens.has(r.id)) } : etape) as typeof participants[number]);
  const siennes = etapes.map((etape) => (etape.participants ? etape.participants.length > 0 : etape.actorId !== undefined && siens.has(etape.actorId)));
  return { title, ...(icon ? { icon } : {}), cursor: siennes.slice(0, cursor).filter(Boolean).length, seq, purpose, participants: etapes.filter((_etape, rang) => siennes[rang]) };
}

/** La partie où la bande `compagnie` lit la fenêtre qu'elle tient au monde `monde` (`modaleActive`), sinon sa fin
 *  (`Jeu.pendingChapterRecap`, `Jeu.partyWiped`) : ses compagnies seules y
 *  vont, et de la fenêtre ce qui est à elles (`etapesDeLaBande`). Ses gestes se jouent au monde. PUR. MyEdO/game#6356 */
export function fenetreDeLaBande(monde: Monde, compagnie: IdDeCompagnie): SaveGame {
  const siennes = compagniesDuParticipant(monde, participantDeLaCompagnie(monde, compagnie)).map((c) => c.id);
  const siens = new Set(siennes.flatMap((id) => effectifDeLaCompagnie(monde, id)).map((h) => h.id));
  const save = partieDerivee(monde, compagnie, (c) => siennes.includes(c.id), ['fenetre', compagnie]);
  const covers = modaleActive(monde)?.covers ?? [monde.pendingChapterRecap ? 'pendingChapterRecap' as const : 'partyWiped' as const];
  const cascade = covers.some((cle) => cle === 'pendingCascade') ? monde.pendingCascade : null;
  const fenetre = clesDeLaPartie(covers, (cle) => monde[cle]);
  return { ...save, data: { ...save.data, ...structuredClone(fenetre), ...(cascade ? { pendingCascade: structuredClone(etapesDeLaBande(cascade, siens)) } : {}) } };
}

/** Le monde `monde` tel que le participant `participant` le rouvre seul : il y est le participant local, celui qui l'était
 *  prend son id (`participantEchange`), sa première compagnie est au groupe (`vuDeLaBande`), ou aucune s'il n'a plus de bande
 *  (`sansBandeAuGroupe`), hors de toute scène ; daté de `date`. Rouvert par le même participant, le monde d'origine. PUR. MyEdO/game#5325 */
export function mondeOuvertPar(monde: Monde, participant: IdParticipantDeCampagne, date: string): SaveGame {
  const echange = participantEchange(monde, participant);
  const [sienne] = compagniesDuParticipant(echange, PARTICIPANT_LOCAL);
  const vue = sienne ? vuDeLaBande(echange, sienne.id, monde.catalogue) : sansBandeAuGroupe(echange, monde.catalogue);
  return snapshotSave({ ...vue, ...clesNeuves(vue.gameTime, monde.catalogue), catalogue: monde.catalogue, lieuOuvert: positionDuGroupe(vue) !== null }, date);
}

/** Le groupe joue-t-il encore au lieu de `compagnie` : un membre vivant, et l'ordre du tour à donner, l'écran du lieu fermé
 *  ou son site ouvert ? */
function lieuTenuParLeGroupe(s: Jeu, compagnie: IdDeCompagnie): boolean {
  const lieu = compagnieParId(s, compagnie)?.position?.lieu;
  return lieu !== undefined && positionDuGroupe(s)?.lieu === lieu && effectifDeLaCompagnie(s, s.compagnieDuGroupe).some((h) => !h.dead)
    && (!s.tourDeCampagne!.ordres[s.compagnieDuGroupe] || !s.lieuOuvert || !!s.site?.lieu);
}

/** Refus de `envoyerLaBande` : aucun tour, un combat, un tour révélé, une compagnie qui n'est la bande d'aucun autre joueur
 *  que celui du groupe, son lieu à une autre bande (`refusDuLieuOccupe`, `lieuTenuParLeGroupe`), ou une fenêtre qui tient la
 *  main au monde. PUR. */
function refusDEnvoyer(s: Jeu, compagnie: IdDeCompagnie): RaisonDuRefus | null {
  const refus = refusSansTour(s) ?? refusDuTourRetenu(s);
  if (refus) return refus;
  if (compagnie === s.compagnieDuGroupe || !bandesDesJoueurs(s).some((b) => b.compagnie === compagnie)) return { motif: 'compagnieHorsDeLaPartie' };
  if (lieuTenuParLeGroupe(s, compagnie)) return { motif: 'lieuOccupe' };
  return refusDuLieuOccupe(s, compagnie) ?? (surfaceTientLaMain(s, 'ecranDuLieu', 'carteDuMonde') ? { motif: 'mainTenue' } : null);
}

/** Envoie la bande `compagnie` chez son joueur : sa partie (`partieDeLaBande`), une plage d'ids réservée (`reserverDesIds`) et
 *  son départ marqué (`Compagnie.sortie`), ou le refus. */
export function envoyerLaBande(get: Get<Monde>, set: Set, compagnie: IdDeCompagnie): SaveGame | { refus: RaisonDuRefus } {
  const refus = refusDEnvoyer(get(), compagnie);
  if (refus) return { refus };
  const ids = get().reserverDesIds();
  changerLaCompagnie(set, compagnie, (c) => ({ ...c, sortie: ids }));
  return partieDeLaBande(get(), compagnie, ids);
}

/** Une bande qui rentre : le participant qui la tient, ses compagnies au monde, celles qu'elle rend (les siennes, les
 *  candidats de son lieu, celles qu'elle y a fait naître), et son lieu. */
interface Retour { ids: number; participant: IdParticipantDeCampagne; siennes: ReadonlySet<IdDeCompagnie>; rendues: ReadonlySet<IdDeCompagnie>; lieu: IdDeLieu | undefined }

/** Le retour de la bande que porte la partie `chez`, attendue au monde `s` ; `null` : aucune ne l'est. PUR. */
function retourAttendu(s: Jeu, chez: EtatDeJeu): Retour | null {
  const partie = chez.compagnies.find(bandeSortie);
  const attendue = partie && compagnieParId(s, partie.id);
  if (attendue?.sortie === undefined || attendue.sortie !== partie?.sortie) return null;
  const { sortie: ids } = attendue;
  const lieu = attendue.position?.lieu;
  const participant = participantDeLaCompagnie(s, attendue.id);
  const siennes = new Set(compagniesDuParticipant(s, participant).map((c) => c.id));
  const candidats = s.compagnies.filter((c) => c.candidats && c.position?.lieu === lieu && plusGrandRangPorte(c.id) < ids);
  const nees = chez.compagnies.filter((c) => !compagnieParId(s, c.id) && c.position?.lieu === lieu);
  return { ids, participant, siennes, lieu, rendues: new Set([...siennes, ...[...candidats, ...nees].map((c) => c.id)]) };
}

/** Refus du retour `retour` de la partie `chez` au monde `s` : un geste en cours chez elle ; une de ses compagnies à un autre lieu ; un membre d'une autre compagnie, ou passé dans une autre ; une compagnie, un
 *  membre ou une possession hors de sa plage d'ids ; un contrat `exclusif` qu'une autre bande tient ; la possession d'un
 *  autre. PUR. */
function refusDuRetour(s: Monde, chez: EtatDeJeu, { ids, siennes, rendues }: Retour): RaisonDuRefus | null {
  if (chez.battle) return { motif: 'tourApresLeCombat' };
  if (chez.site) return { motif: 'siteDejaOuvert' };
  if (chez.creation || chez.pendingCascade || chez.suspendedCascades.length || surfaceTientLaMain({ ...s, ...chez }, 'ecranDuLieu', 'carteDuMonde')) return { motif: 'mainTenue' };
  if ([...siennes].some((id) => compagnieParId(chez, id) && compagnieParId(chez, id)!.position?.lieu !== compagnieParId(s, id)!.position?.lieu)) return { motif: 'lieuChange' };
  const ou = (etat: EtatDeJeu, id: string) => {
    const place = placeDuHeros(etat, id);
    return place && rendues.has(compagnieDeLaPlace(etat, place));
  };
  if ([...herosPlaces(chez), ...herosPlaces(s)].some(({ id }) => ou(chez, id) !== undefined && ou(s, id) !== undefined && ou(chez, id) !== ou(s, id))) return { motif: 'autresMembres' };
  const deSaPlage = (id: string) => {
    const rang = plusGrandRangPorte(id);
    return rang === 0 || (rang >= ids && rang < ids + PLAGE_D_IDS);
  };
  const possessions = new Map(s.possessions.map((p) => [p.uid, p.ownerId]));
  const siens = chez.possessions.filter((p) => ou(chez, p.ownerId));
  const nes = [
    ...[...rendues].filter((id) => !compagnieParId(s, id)),
    ...herosPlaces(chez).map((h) => h.id).filter((id) => ou(chez, id) && !placeDuHeros(s, id)),
    ...siens.map((p) => p.uid).filter((id) => !possessions.has(id)),
  ];
  const nommes = (etat: EtatDeJeu, chezEux: boolean) => nommesPlaces(herosPlaces(etat).filter((h) => !!ou(etat, h.id) === chezEux), s.catalogue);
  if (nommes(chez, true).some((id) => s.personnagesTenus.includes(id) || nommes(s, false).includes(id))) return { motif: 'autresMembres' };
  if (!nes.every(deSaPlage)) return { motif: 'horsDeSaPlage' };
  const estSienne = (id: IdDeCompagnie | undefined): boolean => id !== undefined && siennes.has(id);
  const exclusifs = objectifsExclusifs(garanti(s.worldMap, 'worldMap', 'carte du tour'))(s.catalogue);
  const pris = chez.objectives.find((o) => exclusifs.has(o.id) && s.objectives.some((x) => x.id === o.id && !estSienne(compagnieDuPorteur(s, x.porteur))));
  if (pris) return { motif: 'offreAbsente', action: dataLabel(pris.titre) };
  return siens.every((p) => !possessions.has(p.uid) || ou(s, possessions.get(p.uid)!) !== false) ? null : { motif: 'autrePossession' };
}

/** Le membre `m` rendu à la minute `maintenant` du monde, que sa partie a pu dépasser : ses séjours n'y sont pas à venir. */
function membreRendu({ heros, lieu, sejoursPasses }: MembreDeLaReserve, maintenant: number): MembreDeLaReserve {
  const passes = sejoursPasses?.filter((x) => x.jusqua <= maintenant);
  return { heros, lieu: lieu && { ...lieu, depuis: Math.min(lieu.depuis, maintenant) }, ...(passes?.length ? { sejoursPasses: passes } : {}) };
}

/** Ce que les compagnies de la bande que porte `chez` ont vécu de plus que le monde `s` : la minute de sa partie, le dernier
 *  jour et la dernière aube comptés par son entretien. PUR. */
const vecuChezElle = (s: Jeu, chez: EtatDeJeu): Pick<Compagnie, 'vecu'> => {
  const vecu = { minute: chez.gameTime, jour: chez.lastUpkeepDay, aube: Math.max(chez.derniereAubeDeLaReserve, chez.lastNightDay) };
  return vecu.minute > s.gameTime || vecu.jour > s.lastUpkeepDay || vecu.aube > Math.max(s.derniereAubeDeLaReserve, s.lastNightDay) ? { vecu } : {};
};

/** Les compagnies du monde `s` où celles du retour `retour` sont celles de `chez`, le groupe de la bande rentré à la réserve
 *  de la sienne ; les compagnies nées chez elle suivent les siennes, au participant
 *  de la bande hors candidats. PUR. */
function compagniesAuRetour(s: Jeu, chez: EtatDeJeu, { participant, siennes, rendues }: Retour): Compagnie[] {
  const rendue = (c: Compagnie): Compagnie => {
    const { sortie: _sortie, aVu: _aVu, ...reste } = c;
    const engages = c.id === chez.compagnieDuGroupe ? chez.party.map(({ passifsProjetes: _p, ...heros }) => ({ heros, lieu: null })) : [];
    const { participant: sien, flags, memoire, aVu } = compagnieParId(s, c.id) ?? (c.candidats || participant === PARTICIPANT_LOCAL ? {} : { participant });
    return {
      ...reste, reserve: [...engages, ...c.reserve].map((m) => membreRendu(m, s.gameTime)),
      ...vecuChezElle(s, chez), ...(sien === undefined ? {} : { participant: sien }), ...(flags || c.flags ? { flags: { ...flags, ...c.flags } } : {}), ...(memoire && !c.memoire ? { memoire } : {}), ...(aVu ? { aVu } : {}),
    };
  };
  const nees = chez.compagnies.filter((c) => rendues.has(c.id) && !compagnieParId(s, c.id)).map(rendue);
  const derniere = s.compagnies.filter((c) => siennes.has(c.id)).pop()!.id;
  return s.compagnies.flatMap((c) => {
    const sienne = rendues.has(c.id) ? chez.compagnies.filter((x) => x.id === c.id).map(rendue) : [c];
    return c.id === derniere ? [...sienne, ...nees] : sienne;
  });
}

/** Ce que la partie `chez` rend du lieu `lieu` du monde `s` : ses établissements, leurs stocks, ses étals et sa contrebande du jour, son site connu, et ce qui a
 *  changé dans ses scènes, celle où la bande se tient comprise. PUR. */
function lieuRendu(s: Monde, chez: EtatDeJeu, lieu: IdDeLieu): PatchDeFlux {
  const carte = garanti(s.worldMap, 'worldMap', 'carte du tour');
  const place = garanti(placeById(garanti(chez.worldMap, 'worldMap', 'carte de la partie rendue'), lieu), lieu, 'lieu de la bande');
  const auteurs = garanti(s.campaignDoc, 'campaignDoc', 'campagne du tour').scenes.filter((x) => lieuDeLaScene(carte, x.id)?.id === lieu);
  const scenes = new Set(auteurs.map((x) => x.id));
  const instances = instancesALaSortie(chez.sceneInstances, releaseHeroSeats(chez.scene), s.worldMap, s.catalogue);
  const entites = new Set([...auteurs.flatMap((x): readonly SceneEntity[] => x.entities), ...[s.sceneInstances, instances].flatMap((i) => [...scenes].flatMap((id) => i[id]?.entitesChangees ?? []))].map((e) => e.id));
  const echoppes = new Set((place.services ?? []).map((sv) => placeServiceMerchantId({ lieu, etablissement: sv.id })));
  const rendre = <V,>(auMonde: Record<string, V>, rendues: Record<string, V>, sienne: (cle: string) => boolean): Record<string, V> =>
    Object.fromEntries([...Object.entries(auMonde).filter(([cle]) => !sienne(cle)), ...Object.entries(rendues).filter(([cle]) => sienne(cle))]);
  const rangs = new Map(garanti(s.campaignDoc, 'campaignDoc', 'campagne du tour').scenes.map((x, rang) => [x.id, rang]));
  return {
    worldMap: { ...carte, places: carte.places.map((p) => (p.id === lieu ? { ...p, services: place.services } : p)) },
    merchantStocks: rendre(s.merchantStocks, chez.merchantStocks, (id) => echoppes.has(id) || entites.has(id)),
    etalsDuJour: [...s.etalsDuJour.filter((e) => e.etal.placeId !== lieu), ...chez.etalsDuJour.filter((e) => e.etal.placeId === lieu)],
    recherchesDuMilieu: rendre(s.recherchesDuMilieu, chez.recherchesDuMilieu, (id) => id === lieu),
    marchandagesDesLieux: rendre(s.marchandagesDesLieux, chez.marchandagesDesLieux, (id) => id === lieu),
    sitesVisites: rendre(s.sitesVisites, chez.sitesVisites, (id) => id === lieu),
    sceneInstances: rendre(s.sceneInstances, instances, (id) => scenes.has(id)),
    scenesNees: [...s.scenesNees.filter((id) => !scenes.has(id)), ...chez.scenesNees.filter((id) => scenes.has(id))],
    objetsAuSol: rendre(s.objetsAuSol, chez.objetsAuSol, (id) => entites.has(id)),
    fichesDesPnj: [...s.fichesDesPnj.filter((f) => !scenes.has(f.sceneId)), ...chez.fichesDesPnj.filter((f) => scenes.has(f.sceneId))]
      .sort((a, b) => (rangs.get(a.sceneId) ?? rangs.size) - (rangs.get(b.sceneId) ?? rangs.size)),
  };
}

/** Rend au monde de `get` la partie `save` d'une bande partie ce tour (`envoyerLaBande`), relue comme toute sauvegarde
 *  (`lireSave`) : ses compagnies et leur ordre, ce qu'elles portent (`avecLaBande`) et l'état de leur lieu et de ceux qu'elles tiennent (`lieuRendu`). Rend
 *  le refus, sans rien écrire ; `null` : la bande est au monde. */
export function rendreLaBande(get: Get, set: Set, save: SaveGame): RaisonDuRefus | null {
  const s = get();
  const sansTour = refusSansTour(s);
  if (sansTour) return sansTour;
  const lue = lireSave(JSON.stringify(save), s.formatDuContenu, s.catalogue);
  if (typeof lue === 'string') return { motif: 'partieIllisible' };
  const chez = chargerLaSave(lue, s.catalogue).etat;
  const retour = retourAttendu(s, chez);
  if (!retour) return { motif: 'partieNonAttendue' };
  const refus = refusDuRetour(s, chez, retour);
  if (refus) return refus;
  const { rendues, lieu } = retour;
  const siennes = (id: IdDeCompagnie) => rendues.has(id);
  const joues = new Set(herosPlaces(chez).map((h) => h.id));
  const sansSiens = <T,>(par: Partial<Record<IdDeCompagnie, T>>, garder: boolean) => Object.fromEntries(Object.entries(par).filter(([id]) => siennes(id) === garder));
  set({
    ...avecLaBande(s, { party: s.party, compagnies: compagniesAuRetour(s, chez, retour) }, bandeRendue(chez, siennes), siennes, (id) => joues.has(id)),
    ...(lieu === undefined ? {} : [lieu, ...lieuxTenus(s, compagnieParId(s, chez.compagnieDuGroupe)!).map((p) => p.id).filter((l) => l !== lieu)].reduce<PatchDeFlux>((rendu, l) => ({ ...rendu, ...lieuRendu({ ...s, ...rendu }, chez, l) }), {})),
    tourDeCampagne: { ...s.tourDeCampagne!, ordres: { ...sansSiens(s.tourDeCampagne!.ordres, false), ...sansSiens(chez.tourDeCampagne!.ordres, true) } },
  });
  direLesRevelations(get, chez.faitsDuTour.map(({ fait }) => fait));
  return null;
}
