/**
 * L'INTÉGRITÉ d'un lieu en jeu : la scène où l'on se bat, ou l'Étape que l'on traverse, qui désigne sa règle et porte son
 * score (`integriteDuLieuSchema`). Un geste risqué (crochets de combat, Course, op `perilDuLieu`) y lance le d100 du
 * monde ; la règle seule dit ce qui suit : l'Intégrité dégradée, l'éboulement autour de l'auteur, ou l'effondrement, que
 * chacun peut fuir au prix d'un Point de Destin avant la chute, puis le Test commun de dégagement, dont l'échec étouffe
 * les ensevelis. LSS 38 l.80-118 ; LSS 35 l.65
 */
import { COND, isOutOfAction, sortirDeLaRencontre } from '../engine/conditions';
import { catalogueDu } from '../engine/catalogueDu';
import { deMonde } from '../engine/dice';
import { constaterDeces } from '../engine/fortune';
import { entreeDeFait, type Applique } from '../engine/faits';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { degradation, issueDuJet, palierDuLieu, risqueDe, type GesteRisque } from '../engine/integrite';
import { hasQuality } from '../engine/qualities/dispatch';
import type { OpsCtx } from '../engine/ops';
import { effectiveSize } from '../engine/size';
import { varierLaReserve } from '../engine/talentEffects';
import { porteeEnCases } from '../engine/grid';
import { spellOps, type Flow } from '../engine/flowCore';
import { DIFFICULTE_PAR_DEFAUT, type Combatant } from '../engine/types';
import type { Integrite, IntegriteDuLieu } from '../data/schemas/grammaire/integrite';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef, type SpellData } from '../data';
import { dataLabel } from '../data/schemas/dataLabel';
import { sceneMetresPerTile } from '../geometry/grid';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { battleRng } from './battleRng';
import { pushStep } from './cascade';
import { attackerFumbled, checkBattleOver } from './combatFlow';
import type { CombatHook } from './combatHooks';
import { drainPendingLog, voieDuHeros } from './combatEffects';
import { ancreDuDeclencheur, bandeTriggeredTest, runCombatFlow } from './combat/triggeredTest';
import { ouvrirLaFenetreDuDestin } from './combat/hitModifiers';
import { journaliser } from './combatLog';
import type { VoyageursDuTrajet } from './compagnies';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { combatantsWithinRadius } from './monde/combatGeometry';
import { buildBand, choiceStep, displayStep, idDansLaSequence, ouiOuNon, surfaceOf } from './rollSeam';
import { conditionsTenues } from './soldeDuJet';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { ecrireLEtatDEtape, trajetDEtape, voyageursDuHeros } from './voyageursDuTrajet';

/** Le lieu fragile où se tient `auteur` : sa règle, et l'Étape qui le porte, ou la scène (`undefined`). */
interface LieuFragile { lieu: IntegriteDuLieu; integrite: Integrite; etape?: VoyageursDuTrajet }

/** Le lieu fragile où se tient le combattant `auteurId` ; `undefined` : rien n'y tombe. Une rencontre en route se joue dans sa scène
 *  quand celle-ci dit son Intégrité, sinon dans l'Étape traversée. */
export function lieuFragile(s: Jeu & Partial<CatalogueDeLaPartie>, auteurId: string): LieuFragile | undefined {
  const voyageurs = voyageursDuHeros(s, auteurId);
  const etape = trajetDEtape(s, voyageurs)?.stage;
  const enEtape = !!etape && !(s.battle && s.scene?.integrite);
  const lieu = enEtape ? etape.integrite : s.scene?.integrite;
  const integrite = entreeDe('regles', lieu?.regle.id, catalogueDu(s))?.integrite;
  return lieu && integrite && { lieu, integrite, ...(enEtape ? { etape: voyageurs } : {}) };
}

/** Les Intégrités qu'une scène peut porter, une par palier de chaque règle qui en a : celle à écrire, son palier, et si la
 *  scène tient déjà ce palier (`courante`). */
export const integritesDeLieu = (cat: Catalogue, courante?: IntegriteDuLieu) =>
  collectionDuCatalogue('regles', cat).flatMap(({ id, integrite }) => (integrite?.paliers ?? []).map((palier) => ({
    integrite: { regle: { id }, score: palier.seuil },
    palier,
    tenu: !!integrite && courante?.regle.id === id && palierDuLieu(integrite, courante.score) === palier,
  })));

/** Écrit le score `score` du lieu fragile. */
function ecrireLeScore(set: Set, { lieu, etape }: LieuFragile, score: number): void {
  const integrite = { ...lieu, score };
  if (etape) ecrireLEtatDEtape(set, etape, (e) => (e.stage ? { ...e, stage: { ...e.stage, integrite } } : e));
  else set((s) => ({ scene: s.scene && { ...s.scene, integrite } }));
}

/** Joue le geste risqué de `auteur` au lieu fragile où il se tient : le score relevé de `plus`, puis le d100 de la ligne
 *  dont il relève, ses suites au journal différé ; rend les entrées du jet. LSS 38 l.98-118 ; LSS 35 l.65 */
export function risquerLeLieu(get: Get, set: Set, auteur: Combatant, geste: GesteRisque, plus = 0): EntreeDuJournal[] {
  const fragile = lieuFragile(get(), auteur.id);
  if (!fragile) return [];
  const { integrite, lieu: { regle } } = fragile;
  const score = fragile.lieu.score + plus;
  if (plus) ecrireLeScore(set, fragile, score);
  const risque = risqueDe(integrite, geste);
  if (!risque) return [];
  const de = deMonde(battleRng());
  const issue = issueDuJet(integrite, risque, de + score);
  const suite = issue === 'degradation' ? degradation(integrite, score) : issue;
  const apres = typeof suite === 'object' ? suite.score : score;
  if (apres !== score) ecrireLeScore(set, fragile, apres);
  if (suite === 'eboulement') ebouler(get, set, auteur, regle.id, integrite);
  if (suite === 'effondrement') offrirLaFuite(get, set, regle.id, presents(get(), auteur).map((c) => c.id), []);
  return [entreeDeDonnee({ category: 'regles', id: regle.id }, {
    nature: 'integrite', risque: dataLabel(risque.label), jet: de, score, issue: typeof suite === 'object' ? 'degradation' : suite, palier: dataLabel(palierDuLieu(integrite, apres).label),
  })];
}

/** Ceux que le lieu tient avec `auteur` : les combattants de la rencontre, ou le groupe hors d'elle, morts et sortis exceptés. */
const presents = (s: Jeu, auteur?: Combatant): Combatant[] =>
  (s.battle?.combatants ?? (auteur && !s.party.includes(auteur) ? [auteur] : s.party)).filter((c) => !c.dead && !c.outOfRencontre && !c.inert);

/** Joue `flow` sur chacun de `cibles`, un Test en une seule fenêtre. */
function jouerSurChacun(get: Get, set: Set, cibles: readonly Combatant[], flow: Flow, regle: string): void {
  const opsCtx: OpsCtx = { rng: battleRng(), idNeuf: get().forgerUnId, auteurId: null, source: { kind: 'regle', id: regle }, catalogue: get().catalogue };
  if (flow.kind === 'test') {
    const bande = bandeTriggeredTest(get, set, [...cibles], structuredClone(flow), idDansLaSequence(get, 'perilEboulement'), opsCtx);
    if (bande) pushStep(set, (index) => ({ ...bande, id: `${bande.id}-${index}` }), ancreDuDeclencheur);
  } else for (const c of cibles) runCombatFlow({ get, set, target: c, caster: c, label: dataLabel(entreeDe('regles', regle, get().catalogue)?.label), opsCtx }, flow);
  journaliser(get, set, [], undefined, { extra: drainPendingLog(get, set) });
}

/** L'éboulement autour de `auteur`, seul sous les pierres en route. LSS 38 l.100 ; LSS 35 l.65 */
function ebouler(get: Get, set: Set, auteur: Combatant, regle: string, { eboulement: { rayonM, flow } }: Integrite): void {
  const { battle, scene } = get();
  const voisins = battle && auteur.pos ? combatantsWithinRadius(auteur.pos, porteeEnCases(rayonM, sceneMetresPerTile(scene)), presents(get())) : [auteur];
  jouerSurChacun(get, set, voisins, flow, regle);
}

/** Offre à chacun de `restants` qui a du Destin et un siège de fuir l'effondrement, l'un après l'autre, puis fait tomber le
 *  plafond sur ceux qui n'ont pas fui (hors `epargnes`). LSS 38 l.106 */
function offrirLaFuite(get: Get, set: Set, regle: string, restants: readonly string[], epargnes: readonly string[]): void {
  const rang = restants.findIndex((id) => (presents(get()).find((c) => c.id === id)?.fate ?? 0) > 0 && surfaceOf(get, id));
  if (rang < 0) { effondrer(get, set, regle, epargnes); return; }
  const [oui, non] = ouiOuNon();
  pushStep(set, (index) => choiceStep({
    id: `${FUITE}-${index}`, kind: FUITE, icon: 'journal/chute', actorId: restants[rang], label: t('integrite.fuite'), options: [oui, non], defaultChoice: 'non',
    stakeRule: { category: 'regles', id: regle }, meta: { regleDuLieu: regle, restants: restants.slice(rang + 1), epargnes: [...epargnes] },
  }), ancreDuDeclencheur);
}

const integriteDe = (regle: string, cat: Catalogue): Integrite => garanti(entreeDe('regles', regle, cat)?.integrite, regle, 'Intégrité de la règle');

/** Le plafond tombe sur ceux que `epargnes` ne nomme pas, ensevelis ensemble. LSS 38 l.102-104 */
function effondrer(get: Get, set: Set, regle: string, epargnes: readonly string[]): void {
  const victimes = presents(get()).filter((c) => !epargnes.includes(c.id));
  if (!victimes.length) { if (get().battle) checkBattleOver(get, set); return; }
  jouerSurChacun(get, set, victimes, integriteDe(regle, get().catalogue).effondrement.flow, regle);
  pushStep(set, (index) => displayStep({
    id: `${CHUTE}-${index}`, kind: CHUTE, worldOwner: true, icon: 'journal/chute', label: t('integrite.chute'), meta: { regleDuLieu: regle, ensevelis: victimes.map((c) => c.id) },
  }), ancreDuDeclencheur);
}

const ensevelisDe = (s: Jeu, ids: readonly string[] = []): Combatant[] => presents(s).filter((c) => ids.includes(c.id));

/** Le Test unique de chacun des `ensevelis` en état d'agir, sur sa meilleure voie, leurs DR en commun ; `false` : aucun ne
 *  peut le faire. LSS 38 l.104 */
function degager(get: Get, set: Set, regle: string, ensevelis: readonly string[]): boolean {
  const { catalogue: cat } = get();
  const { voies, drCible } = integriteDe(regle, cat).effondrement.degagement;
  const [premiere] = voies;
  const difficulte = premiere.difficulty ?? DIFFICULTE_PAR_DEFAUT;
  const porteurs = ensevelisDe(get(), ensevelis).filter((c) => !isOutOfAction(c, cat)).map((actor) => {
    const { difficulty = difficulte, ...test } = voieDuHeros(get(), actor, voies, difficulte, premiere, cat) ?? premiere;
    return { actor, difficulty, ligne: { test, whenHolds: conditionsTenues(get()) } };
  });
  if (!porteurs.length) return false;
  pushStep(set, (index) => {
    const bande = buildBand(get, {
      id: `${DEGAGEMENT}-${index}`, kind: DEGAGEMENT, icon: 'journal/chute', label: t('integrite.degager'), aggregate: 'summed-dr', difficulty: difficulte, porteurs,
      stake: combatStakeRef('combat-degagement', { values: { drCible } }), meta: { regleDuLieu: regle, ensevelis: [...ensevelis] },
    });
    return bande && { ...bande, extendedDrTarget: drCible };
  }, ancreDuDeclencheur);
  return true;
}

/** Les `ensevelis` que rien n'a dégagés étouffent : chacun meurt, à moins que le Destin ne le sauve. LSS 38 l.104-106 */
function etouffer(get: Get, set: Set, ensevelis: readonly string[]): Applique {
  const morts: Applique = [];
  for (const c of ensevelisDe(get(), ensevelis)) {
    if ((c.fate ?? 0) > 0) ouvrirLaFenetreDuDestin(get, set, { heroId: c.id, source: 'immediate', cause: { genre: 'suffocation' } });
    else constaterDeces(c, { genre: 'suffocation' }, null, morts, get().catalogue);
  }
  if (get().battle) checkBattleOver(get, set);
  return morts;
}

const FUITE = 'perilFuite';
const CHUTE = 'perilChute';
const DEGAGEMENT = 'perilDegagement';

/** L'attaque résolue, à son arme et à sa Maladresse. LSS 38 l.110-114 */
const attaqueRisquee: CombatHook = {
  id: 'integrite-attaque',
  phase: 'onAttackResolved',
  run: ({ get, set, self, weapon, res, sink }) => {
    if (!self || !res) return;
    const cat = get().catalogue;
    const actes = [...(weapon ? ['attaque' as const] : []), ...(attackerFumbled(res, weapon, self, cat) ? ['maladresse' as const] : [])];
    for (const e of risquerLeLieu(get, set, self, { taille: effectiveSize(self.size), actes, porteLaQualite: (id) => hasQuality(weapon, id, cat) })) sink(e, self);
  },
};

/** Ce sort de zone inflige-t-il des Dégâts ? LSS 38 l.112 */
const degatsDeZone = (sort: SpellData): boolean => sort.target?.kind === 'area' && (sort.damage !== undefined || spellOps(sort.effects, 'target').some((o) => o.op === 'wounds'));

/** Le sort ou le Miracle de zone lancé. LSS 38 l.112 */
const sortRisque: CombatHook = {
  id: 'integrite-sort',
  phase: 'onCastResolved',
  run: ({ get, set, self, sort, sink }) => {
    if (self && sort && degatsDeZone(sort)) for (const e of risquerLeLieu(get, set, self, { taille: effectiveSize(self.size), actes: ['sortDeZone'] })) sink(e, self);
  },
};

/** La mise À Terre subie, celle qu'une règle a posée exceptée. LSS 38 l.110, l.113 */
const renversementRisque: CombatHook = {
  id: 'integrite-renversement',
  phase: 'onGainCondition',
  run: ({ get, set, self, etat, sink }) => {
    if (!self || etat !== COND.aTerre || self.conditions?.find((x) => x.id === etat)?.pionsLies?.[0]?.source?.kind === 'regle') return;
    for (const e of risquerLeLieu(get, set, self, { taille: effectiveSize(self.size), actes: ['renversement'] })) sink(e, self);
  },
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [FUITE, CHUTE, DEGAGEMENT] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** LSS 38 l.106 */
    [FUITE]: (get, set, step, hero) => {
      const { regleDuLieu, restants, epargnes } = garanti(step.meta, step.id, 'effondrement en cours');
      const applique: Applique = [];
      const sacrifice = hero && step.chosen === 'oui' ? varierLaReserve(hero, 'fate', -1) : null;
      if (hero && sacrifice) {
        applique.push(entreeDeFait(hero, sacrifice, { libelle: t('integrite.fuite') }));
        if (get().battle) sortirDeLaRencontre(hero, 'destin', null, applique, get().catalogue);
      }
      offrirLaFuite(get, set, garanti(regleDuLieu, step.id, 'règle du lieu'), restants ?? [], [...(epargnes ?? []), ...(sacrifice && hero ? [hero.id] : [])]);
      return { applique };
    },
    /** LSS 38 l.104 */
    [CHUTE]: (get, set, step) => {
      const ensevelis = step.meta?.ensevelis ?? [];
      return degager(get, set, garanti(step.meta?.regleDuLieu, step.id, 'règle du lieu'), ensevelis) ? {} : { applique: etouffer(get, set, ensevelis) };
    },
    /** LSS 38 l.104-106 */
    [DEGAGEMENT]: (get, set, step) => {
      const cible = garanti(step.extendedDrTarget, step.id, 'DR du dégagement');
      const dr = garanti(step.result, step.id, 'jet du dégagement').sl;
      const bilan = entreeDeDonnee({ category: 'regles', id: garanti(step.meta?.regleDuLieu, step.id, 'règle du lieu') }, { nature: 'degagement', dr, cible, reussi: dr >= cible });
      const applique = [bilan, ...(dr >= cible ? [] : etouffer(get, set, step.meta?.ensevelis ?? []))];
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  crochetsDeCombat: [attaqueRisquee, sortRisque, renversementRisque],
} satisfies FragmentDeTables;
