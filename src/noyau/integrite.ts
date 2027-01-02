/**
 * L'INTÉGRITÉ d'un lieu en jeu : la scène où l'on se bat, ou l'Étape que l'on traverse, qui désigne sa règle et porte son
 * score (`integriteDuLieuSchema`). Un geste risqué (crochets de combat, Course, op `perilDuLieu`) y ouvre le tirage
 * de sa ligne ; la règle seule dit ce qui suit : l'Intégrité dégradée, l'éboulement autour de l'auteur, ou l'effondrement, que
 * chacun peut fuir au prix d'un Point de Destin avant la chute, puis le Test commun de dégagement, dont l'échec étouffe
 * les ensevelis. LSS 38 l.80-118 ; LSS 35 l.65
 */
import { isOutOfAction, regleDeLaPose } from '../engine/poseDesEtats';
import { sortirDeLaRencontre } from '../engine/conditions';
import { catalogueDu } from '../engine/catalogueDu';
import { constaterDeces } from '../engine/fortune';
import { entreeDeFait, type Applique } from '../engine/faits';
import { entreeDeDonnee } from '../engine/journal';
import { degradation, palierDuLieu, plagesDuRisque, risqueDe, type GesteRisque } from '../engine/integrite';
import { hasQuality } from '../engine/qualities/dispatch';
import type { OpsCtx } from '../engine/ops/contexte';
import { tailleCourante } from '../engine/size';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import { varierLIndice } from '../engine/talentEffects';
import { porteeEnCases } from '../engine/grid';
import { spellOps, type Flow } from '../engine/flowCore';
import {
  type Combatant,
  type EffectSource,
} from '../engine/types';
import type { RaisonDuRetrait } from '../engine/raisonsDePresence';
import { issueDuRisqueSchema, type Integrite, type IntegriteDuLieu, type IssueDuRisque } from '../data/schemas/grammaire/integrite';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { SpellData } from '../data';
import { libelleDeLEntite } from './codex/mots/noms';
import { dataLabel } from '../data/schemas/dataLabel';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { echelleDe } from '../geometry/grid';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { pushStep } from './cascade';
import { type TableStepDef } from './tableDEtape';
import { attackerFumbled } from './combat/focalisation';
import { checkBattleOver } from './combat/finDeCombat';
import type { CombatHook } from './combatHooks';
import { drainPendingLog } from './effets/journal';
import { ancreDuDeclencheur } from './combat/jetDuTestDeclenche';
import { bandeTriggeredTest } from './combat/testsSubis';
import { runCombatFlow } from './combat/triggeredTest';
import { ouvrirLaFenetreDuDestin } from './combat/hitModifiers';
import { journaliser } from './combatLog';
import type { VoyageursDuTrajet } from './compagnies';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Jeu } from './etat';
import type { CascadeStep } from './pendings/cascade';
import type { BuiltCascadeStep } from './stepBrand';
import type { Get, Set } from './flowTypes';
import { combatantsWithinRadius } from './monde/combatGeometry';
import { buildBand } from './bandes';
import { choiceStep, idDansLaSequence } from './rollSeam';
import { displayStep } from './etapesSansTest';
import { surfaceDuChoix } from './surfaceDesJets';
import { tableStep } from './etapesATable';
import { offreDesOptions, ouiOuNon } from './noeudDeChoix';
import { conditionsTenues } from './soldeDuJet';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { ecrireLEtatDEtape, trajetDEtape, voyageursDuHeros } from './voyageursDuTrajet';
import { COND } from '../engine/etatsNommes';
import { entrepris } from './gardesDuTest';
import { voiesDuTestAuChoix } from '../engine/voiesDuTest';
import { actorIn, surLeTerrain } from './monde/combatants';

/** Le lieu fragile où se tient `auteur` : sa règle, et l'Étape qui le porte, ou la scène (`undefined`). */
interface LieuFragile { lieu: IntegriteDuLieu; integrite: Integrite; etape?: VoyageursDuTrajet }

/** Le lieu fragile où se tient le combattant `auteurId` ; `undefined` : rien n'y tombe. Une rencontre en route se joue dans sa scène
 *  quand celle-ci dit son Intégrité, sinon dans l'Étape traversée. */
export function lieuFragile(s: Jeu & Partial<CatalogueDeLaPartie>, auteurId: string): LieuFragile | undefined {
  const voyageurs = voyageursDuHeros(s, auteurId);
  const etape = trajetDEtape(s, voyageurs)?.stage;
  const enEtape = !!etape && !(s.battle && s.scene?.integrite);
  const lieu = enEtape ? etape.integrite : s.scene?.integrite;
  const integrite = entreeDe('regles', lieu?.rule.id, catalogueDu(s))?.integrite;
  return lieu && integrite && { lieu, integrite, ...(enEtape ? { etape: voyageurs } : {}) };
}

/** Les Intégrités qu'une scène peut porter, une par palier de chaque règle qui en a : celle à écrire, son palier, et si la
 *  scène tient déjà ce palier (`courante`). */
export const integritesDeLieu = (cat: Catalogue, courante?: IntegriteDuLieu) =>
  collectionDuCatalogue('regles', cat).flatMap(({ id, integrite }) => (integrite?.paliers ?? []).map((palier) => ({
    integrite: { rule: { id }, score: palier.seuil },
    palier,
    tenu: !!integrite && courante?.rule.id === id && palierDuLieu(integrite, courante.score) === palier,
  })));

/** Écrit ce que `change` fait du lieu fragile : son score, ou son effondrement. */
function ecrireLeLieu(set: Set, { lieu, etape }: LieuFragile, change: Partial<Pick<IntegriteDuLieu, 'score' | 'effondre'>>): void {
  const integrite = { ...lieu, ...change };
  if (etape) ecrireLEtatDEtape(set, etape, (e) => (e.stage ? { ...e, stage: { ...e.stage, integrite } } : e));
  else set((s) => ({ scene: s.scene && { ...s.scene, integrite } }));
}

/** L'id de la table du risque `risque` de la règle `regle`. */
const tableDuRisque = (regle: string, risque: string) => `integrite-${regle}-${risque}`;

/** Une table par ligne des actes risqués de chaque règle, son total relevé du score du lieu où se tient l'auteur.
 *  LSS 38 l.86, l.108-118 */
const tablesDesRisques = memoParIdentite((cat: Catalogue) => new Map(collectionDuCatalogue('regles', cat).flatMap(({ id, integrite }) => (integrite?.risques ?? []).map((risque): [string, TableStepDef] => {
  const rows = plagesDuRisque(garanti(integrite, id, 'Intégrité de la règle'), risque).map((plage) => ({ ...plage, label: libelleDeValeur(issueDuRisqueSchema, plage.id) }));
  return [tableDuRisque(id, risque.id), {
    label: dataLabel(risque.label), die: deDeLaTableTiree({ die: { n: 1, sides: 100 } }), rows,
    modVivant: (s, auteur) => lieuFragile(s, auteur.id)?.lieu.score ?? 0,
    lines: (total) => [findTableEntry(rows, total).label],
  }];
}))));

/** Joue le geste risqué de `auteur` au lieu fragile où il se tient : le score relevé de `plus`, puis le tirage de la ligne
 *  dont il relève. LSS 38 l.98-118 ; LSS 35 l.65 */
export function risquerLeLieu(get: Get, set: Set, auteur: Combatant, geste: GesteRisque, plus = 0): void {
  const fragile = lieuFragile(get(), auteur.id);
  if (!fragile || fragile.lieu.effondre) return;
  const { integrite, lieu: { rule: regle } } = fragile;
  if (plus) ecrireLeLieu(set, fragile, { score: fragile.lieu.score + plus });
  const risque = risqueDe(integrite, geste);
  if (!risque) return;
  pushStep(set, (index) => tableStep({
    id: `${RISQUE}-${index}`, kind: RISQUE, icon: 'journal/chute', actorId: auteur.id, label: dataLabel(risque.label), table: { tableId: tableDuRisque(regle.id, risque.id) },
    stake: combatStakeRef('combat-integrite', { entryId: regle.id, entryCategory: 'regles' }, get().catalogue), meta: { regleDuLieu: regle.id },
  }), ancreDuDeclencheur);
}

/** Ce que l'issue `issue`, tirée par `auteur` au dé `jet` sous le score `score`, fait du lieu. LSS 38 l.96-106 */
function subirLIssue(get: Get, set: Set, auteur: Combatant, regle: string, { label, issue, jet, score }: { label: PlayerText; issue: IssueDuRisque; jet: number; score: number }): Applique {
  const integrite = integriteDe(regle, get().catalogue);
  const fragile = lieuFragile(get(), auteur.id);
  const suite = fragile?.lieu.effondre ? 'aucune' : issue === 'degradation' ? degradation(integrite, score) : issue;
  const apres = typeof suite === 'object' ? suite.score : score;
  if (fragile && apres !== score) ecrireLeLieu(set, fragile, { score: apres });
  if (suite === 'eboulement') ebouler(get, set, auteur, regle, integrite);
  if (suite === 'effondrement') offrirLaFuite(get, set, regle, presents(get(), auteur).map((c) => c.id), []);
  return [entreeDeDonnee({ category: 'regles', id: regle }, {
    nature: 'integrite', risque: label, jet, score, issue: typeof suite === 'object' ? 'degradation' : suite, palier: dataLabel(palierDuLieu(integrite, apres).label),
  })];
}

/** L'acteur de `c`, lu à sa case (`surLeTerrain`), ou lui-même quand le jeu ne le tient pas (`actorIn`). */
const lActeurDe = (s: Jeu, c: Combatant): Combatant => actorIn(s, c.id) ?? c;

/** Ceux que le lieu tient avec `auteur`, à leur case : les combattants de la rencontre, ou le groupe hors d'elle, morts et sortis exceptés. */
export const presents = (s: Jeu, auteur?: Combatant): Combatant[] =>
  (auteur && !s.battle && !s.party.includes(auteur) ? [auteur] : surLeTerrain(s)).filter((c) => !lActeurDe(s, c).dead && !c.outOfRencontre && !c.inert);

/** Joue `flow`, que l'entrée `source` cause, sur l'acteur de chacun de `soumis` (`lActeurDe`), un Test en une seule fenêtre. */
export function jouerSurChacun(get: Get, set: Set, soumis: readonly Combatant[], flow: Flow, source: EffectSource): void {
  const cibles = soumis.map((c) => lActeurDe(get(), c));
  const opsCtx: OpsCtx = { idNeuf: get().forgerUnId, auteurId: null, source, catalogue: get().catalogue };
  if (flow.kind === 'test') {
    const bande = bandeTriggeredTest(get, set, cibles, structuredClone(flow), idDansLaSequence(get, 'perilEboulement'), opsCtx);
    if (bande) pushStep(set, (index) => ({ ...bande, id: `${bande.id}-${index}` }), ancreDuDeclencheur);
  } else for (const c of cibles) runCombatFlow({ get, set, target: c, caster: c, label: libelleDeLEntite(source, get().catalogue), opsCtx }, flow);
  journaliser(get, set, [], undefined, { extra: drainPendingLog(get, set) });
}

/** L'éboulement autour de `auteur`, seul sous les pierres en route. LSS 38 l.100 ; LSS 35 l.65 */
function ebouler(get: Get, set: Set, auteur: Combatant, regle: string, { eboulement: { radiusM: rayonM, flow } }: Integrite): void {
  const { battle, scene } = get();
  const voisins = battle && auteur.pos ? combatantsWithinRadius(scene, auteur.pos, auteur.altitude, porteeEnCases(rayonM, echelleDe(scene)), presents(get()), undefined, undefined, get().catalogue) : [auteur];
  jouerSurChacun(get, set, voisins, flow, { kind: 'regle', id: regle });
}

/** `id` peut-il payer un Point de Destin : il en a, et un siège le tient. LSS 38 l.106 ; EER 014 l.109 */
export const peutPayerDuDestin = (get: Get, id: string): boolean => (presentsNommes(get(), [id])[0]?.fate ?? 0) > 0 && surfaceDuChoix(get, id);

/** L'étape qui offre à `actorId` un Point de Destin contre ce que dit `label`, qu'il refuse par défaut. LSS 38 l.106 ;
 *  EER 014 l.109 ; LRCC 65 l.84 */
export const etapeDuDestin = (spec: Pick<Parameters<typeof choiceStep>[0], 'id' | 'kind' | 'actorId' | 'icon' | 'label' | 'stake' | 'stakeRule' | 'meta'>, cat: Catalogue): BuiltCascadeStep | undefined =>
  choiceStep({ ...spec, options: offreDesOptions(ouiOuNon(undefined).map((option) => ({ option })), cat).options, defaultChoice: 'non' });

/** Offre à `actorId`, à la chute d'un lieu ou d'un arbre, l'étape du Destin (`etapeDuDestin`). LSS 38 l.106 ; EER 014 l.109 */
export function offrirLeDestin(get: Get, set: Set, spec: Omit<Parameters<typeof etapeDuDestin>[0], 'id' | 'icon'>): void {
  pushStep(set, (index) => etapeDuDestin({ ...spec, id: `${spec.kind}-${index}`, icon: 'journal/chute' }, get().catalogue), ancreDuDeclencheur);
}

/** Le Point de Destin que `hero` paie à l'étape `step` acceptée : son fait dans `a`, et sa sortie de la bataille pour `raison`,
 *  s'il y en a une. LSS 38 l.106 ; EER 014 l.109 ; LRCC 65 l.84 */
export function payerLeDestin(get: Get, step: CascadeStep, hero: Combatant | undefined, raison: RaisonDuRetrait | null, a: Applique): boolean {
  const sacrifice = hero && step.chosen === 'oui' ? varierLIndice(hero, 'fate', -1, get().catalogue) : [];
  if (!hero || !sacrifice.length) return false;
  a.push(...sacrifice.map((fait) => entreeDeFait(hero, fait, { libelle: garanti(step.label, step.id, 'offre du Destin') })));
  if (raison && get().battle) sortirDeLaRencontre(hero, raison, null, a, get().catalogue);
  return true;
}

/** Offre à chacun de `restants` qui a du Destin et un siège de fuir l'effondrement, l'un après l'autre, puis fait tomber le
 *  plafond sur ceux qui n'ont pas fui (hors `epargnes`). LSS 38 l.106 */
function offrirLaFuite(get: Get, set: Set, regle: string, restants: readonly string[], epargnes: readonly string[]): void {
  const rang = restants.findIndex((id) => peutPayerDuDestin(get, id));
  if (rang < 0) { effondrer(get, set, regle, epargnes); return; }
  offrirLeDestin(get, set, {
    kind: FUITE, actorId: restants[rang], label: t('integrite.fuite'),
    stakeRule: { category: 'regles', id: regle }, meta: { regleDuLieu: regle, restants: restants.slice(rang + 1), epargnes: [...epargnes] },
  });
}

const integriteDe = (regle: string, cat: Catalogue): Integrite => garanti(entreeDe('regles', regle, cat)?.integrite, regle, 'Intégrité de la règle');

/** Le plafond tombe sur ceux que `epargnes` ne nomme pas, ensevelis ensemble : rien ne le fait plus tomber ensuite. LSS 38 l.102-104 */
function effondrer(get: Get, set: Set, regle: string, epargnes: readonly string[]): void {
  const victimes = presents(get()).filter((c) => !epargnes.includes(c.id));
  if (!victimes.length) { if (get().battle) checkBattleOver(get, set); return; }
  const fragile = lieuFragile(get(), victimes[0].id);
  if (fragile) ecrireLeLieu(set, fragile, { effondre: true });
  jouerSurChacun(get, set, victimes, integriteDe(regle, get().catalogue).effondrement.flow, { kind: 'regle', id: regle });
  pushStep(set, (index) => displayStep({
    id: `${CHUTE}-${index}`, kind: CHUTE, worldOwner: true, icon: 'journal/chute', label: t('integrite.chute'), meta: { regleDuLieu: regle, ensevelis: victimes.map((c) => c.id) },
  }), ancreDuDeclencheur);
}

/** Les acteurs, parmi ceux que le lieu tient, que `ids` désigne. */
const presentsNommes = (s: Jeu, ids: readonly string[] = []): Combatant[] => presents(s).filter((c) => ids.includes(c.id)).map((c) => lActeurDe(s, c));

/** Le Test unique de chacun des `ensevelis` en état d'agir, sur la voie que son joueur retient, leurs DR en commun ; `false` : aucun ne
 *  peut le faire. LSS 38 l.104 */
function degager(get: Get, set: Set, regle: string, ensevelis: readonly string[]): boolean {
  const { catalogue: cat } = get();
  const { test, drCible } = integriteDe(regle, cat).effondrement.degagement;
  const porteurs = presentsNommes(get(), ensevelis).filter((c) => !isOutOfAction(c, cat))
    .map((actor) => ({ actor, voies: voiesDuTestAuChoix(test), ligne: { whenHolds: conditionsTenues(get()) } }));
  if (!porteurs.length) return false;
  pushStep(set, (index) => {
    const bande = buildBand(get, {
      id: `${DEGAGEMENT}-${index}`, kind: DEGAGEMENT, icon: 'journal/chute', label: t('integrite.degager'), aggregate: 'summed-dr', difficulty: test.difficulty, porteurs,
      stake: combatStakeRef('combat-degagement', { entryId: regle, entryCategory: 'regles', values: { drCible } }, cat), meta: { regleDuLieu: regle, ensevelis: [...ensevelis] },
    });
    return bande && { ...bande, extendedDrTarget: drCible };
  }, ancreDuDeclencheur);
  return true;
}

/** Les `ensevelis` que rien n'a dégagés étouffent : chacun meurt, à moins que le Destin ne le sauve. LSS 38 l.104-106 */
function etouffer(get: Get, set: Set, ensevelis: readonly string[]): Applique {
  const morts: Applique = [];
  for (const c of presentsNommes(get(), ensevelis)) {
    if ((c.fate ?? 0) > 0) ouvrirLaFenetreDuDestin(get, set, { heroId: c.id, source: 'immediate', cause: { genre: 'suffocation' } });
    else constaterDeces(c, { genre: 'suffocation' }, null, morts, get().catalogue);
  }
  if (get().battle) checkBattleOver(get, set);
  return morts;
}

const RISQUE = 'perilDuLieu';
const FUITE = 'perilFuite';
const CHUTE = 'perilChute';
const DEGAGEMENT = 'perilDegagement';

/** L'attaque résolue, à son arme et à sa Maladresse. LSS 38 l.110-114 */
const attaqueRisquee: CombatHook = {
  id: 'integrite-attaque',
  phase: 'onAttackResolved',
  run: ({ get, set, self, weapon, res }) => {
    if (!self || !res) return;
    const cat = get().catalogue;
    const actes = [...(weapon ? ['attaque' as const] : []), ...(attackerFumbled(res, weapon, self, cat) ? ['maladresse' as const] : [])];
    risquerLeLieu(get, set, self, { taille: tailleCourante(self), actes, porteLaQualite: (id) => hasQuality(weapon, id, cat) });
  },
};

/** Ce sort de zone inflige-t-il des Dégâts ? LSS 38 l.112 */
const degatsDeZone = (sort: SpellData): boolean => sort.target?.kind === 'area' && (sort.damage !== undefined || spellOps(sort.effects, 'target').some((o) => o.op === 'wounds'));

/** Le sort ou le Miracle de zone lancé. LSS 38 l.112 */
const sortRisque: CombatHook = {
  id: 'integrite-sort',
  phase: 'onCastResolved',
  run: ({ get, set, self, sort }) => {
    if (self && sort && degatsDeZone(sort)) risquerLeLieu(get, set, self, { taille: tailleCourante(self), actes: ['sortDeZone'] });
  },
};

/** La mise À Terre subie, hors celle prise au passage étroit. LSS 38 l.15, l.110, l.113 */
const renversementRisque: CombatHook = {
  id: 'integrite-renversement',
  phase: 'onGainCondition',
  run: ({ get, set, self, etat }) => {
    if (!self || etat !== COND.aTerre) return;
    if (regleDeLaPose(self.conditions.find((x) => x.id === etat), get().catalogue)?.passage) return;
    risquerLeLieu(get, set, self, { taille: tailleCourante(self), actes: ['renversement'] });
  },
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [RISQUE, FUITE, CHUTE, DEGAGEMENT] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** LSS 38 l.96-118 */
    [RISQUE]: (get, set, step, auteur) => {
      const tirage = step.table;
      if (!tirage?.result || !auteur) return;
      return { applique: subirLIssue(get, set, auteur, garanti(step.meta?.regleDuLieu, step.id, 'règle du lieu'), {
        label: garanti(step.label, step.id, 'acte risqué'), issue: issueDuRisqueSchema.parse(tirage.result.id), jet: tirage.result.roll, score: tirage.mod ?? 0,
      }) };
    },
    /** LSS 38 l.106 */
    [FUITE]: (get, set, step, hero) => {
      const { regleDuLieu, restants, epargnes } = garanti(step.meta, step.id, 'effondrement en cours');
      const applique: Applique = [];
      const sauf = payerLeDestin(get, step, hero, 'destin', applique);
      offrirLaFuite(get, set, garanti(regleDuLieu, step.id, 'règle du lieu'), restants ?? [], [...(epargnes ?? []), ...(sauf && hero ? [hero.id] : [])]);
      return { applique };
    },
    /** LSS 38 l.104 */
    [CHUTE]: (get, set, step) => {
      const ensevelis = step.meta?.ensevelis ?? [];
      return degager(get, set, garanti(step.meta?.regleDuLieu, step.id, 'règle du lieu'), ensevelis) ? {} : { applique: etouffer(get, set, ensevelis) };
    },
    /** LSS 38 l.104-106 */
    [DEGAGEMENT]: entrepris((get, set, step) => {
      const cible = garanti(step.extendedDrTarget, step.id, 'DR du dégagement');
      const dr = garanti(step.result, step.id, 'jet du dégagement').sl;
      const bilan = entreeDeDonnee({ category: 'regles', id: garanti(step.meta?.regleDuLieu, step.id, 'règle du lieu') }, { nature: 'degagement', dr, cible, reussi: dr >= cible });
      const applique = [bilan, ...(dr >= cible ? [] : etouffer(get, set, step.meta?.ensevelis ?? []))];
      return { applique };
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  famillesTirables: [tablesDesRisques],
  crochetsDeCombat: [attaqueRisquee, sortRisque, renversementRisque],
} satisfies FragmentDeTables;
