/**
 * LA POURSUITE PAR OBSTACLES, celle de la règle dont le catalogue porte la table (`regles.poursuite.obstaclesDePoursuite`) :
 * le plus rapide des poursuivants et le plus lent des poursuivis jettent un Test opposé, que six DR concluent ; sinon
 * chaque personnage du camp tenu par un siège franchit l'Obstacle qu'il tire, et les Facteurs du camp disent combien
 * doivent réussir. CRB 032 l.79-141 ; MyEdO/game#7389
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs/poursuite';
import { catalogueDu } from '../engine/catalogueDu';
import { itemLabel } from '../engine/items/don';
import { entreeDeCompte, entreeDeGeste, entreeDeJalon } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { issueParLaVitesse, obstaclesAFranchir, valeursDeLaPoursuite, type FacteurDePoursuite } from '../engine/pursuit';
import type { VoieDuTest } from '../engine/skills';
import { getTestPolicy } from '../engine/testPolicy';
import { estJete, hydrateTR, type TestResult } from '../engine/tests';
import { resolveOpposed } from '../engine/testOppose';
import type { Combatant, LigneDeSource } from '../engine/types';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { CascadeApplier } from './cascade';
import {
  CONTEXTE_DE_LA_COURSE, denouerLaPoursuite, DIFFICULTE_DE_LA_COURSE, drDePoursuite, enCourse, FIN_DE_POURSUITE, milieuxDeLaCourse, mouvementPar, porteurs, rangeeDeCourse,
  roleDansLaPoursuite, tenuParUnSiege, type CampsDePoursuite, type CoureurDePoursuite, type CoureurEnCourse, type JeuLu,
} from './coureurs';
import type { Get, Set } from './flowTypes';
import { entrepris, sansLesGardes } from './gardesDuTest';
import type { CascadeStep } from './pendings/cascade';
import { bandStep } from './bandes';
import { choiceStep, idDansLaSequence, monoStep } from './rollSeam';
import { groupeDUnSeul } from './jetDeGroupe';
import { tableStep } from './etapesATable';
import { startSequence } from './sequenceCore';
import { siegeDe } from './sieges';
import type { SequenceCloseCtx, SequenceRound, SequenceState, SequenceVerdict } from './sequenceContract';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** La charge utile d'une poursuite par obstacles. */
export interface CourseDObstacles extends CampsDePoursuite {
  /** Ce que la prochaine manche met en jeu : le Test opposé, les Obstacles, ou le départ de qui a franchi le sien. */
  phase: 'oppose' | 'obstacles' | 'depart';
  /** Les Facteurs favorables au camp des personnages, comptés au Test opposé. CRB 032 l.89-95 */
  facteurs: FacteurDePoursuite[];
  /** Les personnages qui ont franchi leur Obstacle quand leur camp a échoué. CRB 032 l.124-126 */
  franchis: string[];
  /** Ceux-là répondent chacun pour soi, et non plus d'une voix. MyEdO/game#7875 */
  chacun?: true;
}

/** Id de la définition de séquence d'une poursuite par obstacles (donnée : il est écrit dans les sauvegardes). */
export const POURSUITE_PAR_OBSTACLES = 'poursuiteParObstacles';

declare module './sequenceContract' {
  interface SequenceFamilies {
    [POURSUITE_PAR_OBSTACLES]: CourseDObstacles;
  }
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['poursuiteOppose', 'poursuiteObstacle', 'poursuiteFranchir', 'poursuiteDepart'] as const;

/** La poursuite par obstacles en cours, ou `undefined`. */
export function courseDObstaclesOf(s: JeuLu): CourseDObstacles | undefined {
  const seq = s.sequence as SequenceState<CourseDObstacles> | null;
  return seq?.definition === POURSUITE_PAR_OBSTACLES ? seq.chargeUtile : undefined;
}

/** La table des Obstacles de la règle lue. CRB 032 l.128-141 */
export const tableDesObstacles = (cat: Catalogue): string | undefined => entreeDe('regles', 'poursuite', cat)?.obstaclesDePoursuite?.id;

/** Les coureurs de chaque camp, à leur Mouvement. */
const lesCamps = (s: JeuLu, p: CampsDePoursuite): Record<RoleDansLaPoursuite, CoureurEnCourse[]> =>
  ({ fleeing: enCourse(s, p, 'fleeing'), pursuing: enCourse(s, p, 'pursuing') });

/** Les Mouvements des coureurs `camp`. */
const mouvements = (camp: readonly CoureurEnCourse[]): number[] => camp.map((c) => c.movement);

/** Les deux coureurs du Test opposé : le plus rapide des poursuivants, le plus lent des poursuivis. CRB 032 l.81 */
function duellistes(s: JeuLu, p: CampsDePoursuite): Record<RoleDansLaPoursuite, CoureurEnCourse> {
  const { fleeing, pursuing } = lesCamps(s, p);
  const au = (camp: readonly CoureurEnCourse[], mouvement: number) => garanti(camp.find((c) => c.movement === mouvement), 'poursuite', 'coureur du Test opposé');
  return { fleeing: au(fleeing, Math.min(...mouvements(fleeing))), pursuing: au(pursuing, Math.max(...mouvements(pursuing))) };
}

/** Ouvre une poursuite par obstacles entre les camps `camps` : la vitesse la conclut d'office (`issueParLaVitesse`), sinon son
 *  Test opposé s'ouvre. CRB 032 l.81-83 */
export function ouvrirLaCourseDObstacles(get: Get, set: Set, camps: CampsDePoursuite): void {
  const s = get();
  s.ecrireAuJournal(entreeDeJalon({ flux: 'poursuite', moment: 'ouverture', role: roleDansLaPoursuite(s, camps), parObstacles: true }));
  const { fleeing, pursuing } = lesCamps(s, camps);
  const issue = issueParLaVitesse(mouvements(fleeing), mouvements(pursuing));
  if (issue) return denouerLaPoursuite(get, set, camps, issue);
  startSequence(get, set, { definition: POURSUITE_PAR_OBSTACLES, parametres: {}, chargeUtile: { ...camps, phase: 'oppose', facteurs: [], franchis: [] } });
}

/** Le Test opposé de la poursuite : une rangée par duelliste. CRB 032 l.81 */
function etapeOpposee(get: Get, p: CourseDObstacles): BuiltCascadeStep | undefined {
  const s = get();
  const duel = duellistes(s, p);
  const rangees = (['pursuing', 'fleeing'] as const).map((role) => rangeeDeCourse(s, duel[role].porteur, role, p.skill, duel[role].teste ? { voies: [duel[role].teste!] } : {}));
  return bandStep({
    id: idDansLaSequence(get, 'oppose'), kind: 'poursuiteOppose', icon: 'voyage/a-pied', label: testSkillLabel({ skill: { id: p.skill } }, catalogueDu(s)),
    stake: combatStakeRef('poursuite-oppose', undefined, catalogueDu(s)),
  }, rangees);
}

/** Le tirage de l'Obstacle de chaque personnage du camp `role`. CRB 032 l.99, l.110 */
function etapesDesObstacles(get: Get, p: CourseDObstacles): BuiltCascadeStep[] {
  const s = get();
  const tableId = garanti(tableDesObstacles(catalogueDu(s)), 'poursuite', 'table des Obstacles');
  return campDesPersonnages(s, p).flatMap((h) => tableStep({
    id: idDansLaSequence(get, `obstacle-${h.id}`), kind: 'poursuiteObstacle', icon: 'voyage/a-pied', label: t('step.poursuite.obstacle', { nom: nomDe(h) }), actorId: h.id,
    table: { tableId }, stake: combatStakeRef('poursuite-obstacle', undefined, catalogueDu(s)),
  }) ?? []);
}

/** Ceux qui ont franchi leur Obstacle répondent-ils d'une voix : plusieurs, tous au même siège, sans l'avoir refusé. MyEdO/game#7875 */
const dUneVoix = (s: JeuLu, p: CourseDObstacles, franchis: readonly Combatant[]): boolean =>
  !p.chacun && franchis.length > 1 && new Set(franchis.map((h) => siegeDe(s, h.id))).size === 1;

/** Le choix de chaque personnage qui a franchi son Obstacle quand les siens échouent : poursuivi, partir ou rester avec
 *  eux ; poursuivant, continuer sans eux ou renoncer. CRB 032 l.124-126 */
function etapesDuDepart(get: Get, p: CourseDObstacles): BuiltCascadeStep[] {
  const s = get();
  const poursuivi = roleDansLaPoursuite(s, p) === 'fleeing', franchis = campDesPersonnages(s, p).filter((h) => p.franchis.includes(h.id));
  if (dUneVoix(s, p, franchis)) return [choiceStep({
    id: idDansLaSequence(get, 'depart'), kind: 'poursuiteDepart', icon: 'voyage/a-pied', actorId: franchis[0].id,
    label: t(poursuivi ? 'step.poursuite.departs' : 'step.poursuite.elans', { nombre: franchis.length }),
    options: [
      poursuivi ? { key: 'partir', label: t('opt.poursuite.partir'), detail: t('opt.poursuite.partirDetail') } : { key: 'partir', label: t('opt.poursuite.continuer'), detail: t('opt.poursuite.continuerDetail') },
      poursuivi ? { key: 'rester', label: t('opt.poursuite.rester'), detail: t('opt.poursuite.resterDetail') } : { key: 'rester', label: t('opt.poursuite.renoncer') },
      { key: 'chacun', label: t('opt.poursuite.chacun') },
    ],
    defaultChoice: poursuivi ? 'partir' : 'rester',
  })].flatMap((e) => e ?? []);
  return franchis.flatMap((h) => choiceStep({
    id: idDansLaSequence(get, `depart-${h.id}`), kind: 'poursuiteDepart', icon: 'voyage/a-pied', actorId: h.id,
    label: t(poursuivi ? 'step.poursuite.depart' : 'step.poursuite.elan', { nom: nomDe(h) }),
    options: poursuivi ? [
      { key: 'partir', label: t('opt.poursuite.partir'), detail: t('opt.poursuite.partirDetail') },
      { key: 'rester', label: t('opt.poursuite.rester'), detail: t('opt.poursuite.resterDetail') },
    ] : [
      { key: 'partir', label: t('opt.poursuite.continuer'), detail: t('opt.poursuite.continuerDetail') },
      { key: 'rester', label: t('opt.poursuite.renoncer') },
    ],
    defaultChoice: poursuivi ? 'partir' : 'rester',
  }) ?? []);
}

/** Les personnages du camp que tient un siège. CRB 032 l.85, l.99 */
const campDesPersonnages = (s: JeuLu, p: CampsDePoursuite): Combatant[] => porteurs(s, p, roleDansLaPoursuite(s, p) === 'fleeing' ? p.fuyards : p.poursuivants);

/** Combien de personnages doivent franchir leur Obstacle, sur combien. CRB 032 l.99-106 */
function objectif(s: JeuLu, p: CourseDObstacles): { requis: number; coureurs: number } {
  const coureurs = campDesPersonnages(s, p).length;
  return { requis: obstaclesAFranchir(p.facteurs.length, coureurs), coureurs };
}

/** La manche que met en jeu la phase de la poursuite. */
function manche(get: Get, { chargeUtile: p }: SequenceState<CourseDObstacles>): SequenceRound<CourseDObstacles> | undefined {
  if (p.phase === 'oppose') {
    const etape = etapeOpposee(get, p);
    return etape && { title: t('pursuit.titreOppose'), icon: 'voyage/a-pied', steps: [etape] };
  }
  const steps = p.phase === 'obstacles' ? etapesDesObstacles(get, p) : etapesDuDepart(get, p);
  return steps.length ? { title: t(p.phase === 'obstacles' ? 'pursuit.titreObstacles' : roleDansLaPoursuite(get(), p) === 'fleeing' ? 'pursuit.titreRattrapes' : 'pursuit.titreSemes'), icon: 'voyage/a-pied', steps } : undefined;
}

/** Les Facteurs favorables au camp `role`, dont `gagnant` dit s'il a remporté le Test opposé. CRB 032 l.89-95 */
function facteursDe(s: JeuLu, p: CampsDePoursuite, role: RoleDansLaPoursuite, gagnant: boolean): FacteurDePoursuite[] {
  const camps = lesCamps(s, p);
  const couverts = milieuxDeLaCourse(s, campDesPersonnages(s, p)[0]).map((m) => couvertDe(m, catalogueDu(s)));
  const terrain = role === 'fleeing' ? couverts.includes('dense') : couverts.includes('ouvert') && !couverts.includes('dense');
  const allure = Math.min(...mouvements(camps[role])) > Math.max(...mouvements(camps[role === 'fleeing' ? 'pursuing' : 'fleeing']));
  return [...(gagnant ? ['oppose' as const] : []), ...(terrain ? ['terrain' as const] : []), ...(allure ? ['allure' as const] : [])];
}

/** Le couvert du milieu `id`, le sien ou celui de son parent le plus proche qui en a un. */
function couvertDe(id: string, cat: Catalogue): 'dense' | 'ouvert' | undefined {
  const milieu = entreeDe('milieux', id, cat);
  return milieu?.couvert ?? (milieu?.parent ? couvertDe(milieu.parent.id, cat) : undefined);
}

/** Clôt une manche : le Test opposé conclut la poursuite à six DR d'écart, ou quand un siège tient chaque camp, sinon il
 *  compte ses Facteurs ; les Obstacles la concluent, sauf le départ de qui a franchi le sien. CRB 032 l.81-126 */
function clore({ get, seq, mancheClose: { participants } }: SequenceCloseCtx<CourseDObstacles>): SequenceVerdict<CourseDObstacles> {
  const s = get();
  const p = seq.chargeUtile;
  const role = roleDansLaPoursuite(s, p);
  if (p.phase === 'oppose') return cloreLeTestOppose(s, p, role, participants);
  if (p.phase === 'depart') return cloreLeDepart(s, p, role, participants);
  const franchis = participants.flatMap((e) => (e.kind === 'poursuiteFranchir' && e.result?.success && e.actorId ? [e.actorId] : []));
  const { requis, coureurs } = objectif(s, p);
  const log = [entreeDeCompte({ flux: 'poursuite', quoi: 'obstacles', franchis: franchis.length, requis, coureurs })];
  const gagne = franchis.length >= requis;
  if (!gagne && franchis.length && p.suite) return { suite: 'poursuivre', chargeUtile: { ...p, phase: 'depart', franchis }, log };
  return { suite: 'fin', issue: gagne === (role === 'fleeing') ? 'escaped' : 'caught', log };
}

/** Clôt le départ : les poursuivis partis s'échappent, les autres sont rejoints ; les poursuivants partis rejoignent seuls
 *  le plus lent des poursuivis, les autres sont semés. CRB 032 l.124-126 */
function cloreLeDepart(s: JeuLu, p: CourseDObstacles, role: RoleDansLaPoursuite, participants: readonly CascadeStep[]): SequenceVerdict<CourseDObstacles> {
  const franchis = campDesPersonnages(s, p).filter((h) => p.franchis.includes(h.id)), choix = participants.filter((e) => e.kind === 'poursuiteDepart');
  const uni = dUneVoix(s, p, franchis);
  if (uni && choix[0]?.chosen === 'chacun') return { suite: 'poursuivre', chargeUtile: { ...p, chacun: true } };
  const partis = franchis.filter((h) => choix.some((e) => (uni || e.actorId === h.id) && e.chosen === 'partir'));
  const ids = partis.map((h) => h.id);
  const sans = (camp: readonly CoureurDePoursuite[], exclus: readonly string[]) => camp.filter((c) => !exclus.includes(c.id));
  if (role === 'fleeing') {
    return {
      suite: 'fin', issue: 'caught', log: partis.map((h) => entreeDeGeste({ id: h.id, nom: nomDe(h) }, { verbe: 'laisserLesSiens' })),
      chargeUtile: { ...p, fuyards: sans(p.fuyards, ids), abandonnes: [...p.abandonnes, ...ids.map((id) => ({ id }))] },
    };
  }
  if (!ids.length) return { suite: 'fin', issue: 'escaped' };
  const { id: lent } = duellistes(s, p).fleeing;
  return {
    suite: 'fin', issue: 'escaped', log: partis.map((h) => entreeDeGeste({ id: h.id, nom: nomDe(h) }, { verbe: 'continuerSansLesSiens' })),
    chargeUtile: { ...p, fuyards: sans(p.fuyards, [lent]), poursuivants: sans(p.poursuivants, ids), abandonnes: [...p.abandonnes, ...ids.map((face) => ({ id: lent, face }))] },
  };
}

/** Clôt le Test opposé, que le poursuivant initie ; qui ne peut tenter le sien le perd (`EchecSansJet`). CRB 032 l.81-87 ; LDB 09 l.30 */
function cloreLeTestOppose(s: JeuLu, p: CourseDObstacles, role: RoleDansLaPoursuite, participants: readonly CascadeStep[]): SequenceVerdict<CourseDObstacles> {
  const cat = catalogueDu(s);
  const duel = duellistes(s, p);
  const rangees = participants.flatMap((e) => (e.kind === 'poursuiteOppose' ? e.participants ?? [] : []));
  const jetDe = ({ id }: CoureurEnCourse): TestResult | null => {
    const { result, base } = garanti(rangees.find((r) => r.id === id), id, 'rangée du Test opposé');
    return estJete(result) ? hydrateTR({ ...result, base }, cat) : null;
  };
  const poursuivant = jetDe(duel.pursuing), fuyard = jetDe(duel.fleeing);
  if (!poursuivant || !fuyard) return { suite: 'fin', issue: poursuivant ? 'caught' : 'escaped' };
  const { attackerWins, netSL } = resolveOpposed(poursuivant, fuyard, getTestPolicy(cat), 'attaquant');
  if (netSL >= valeursDeLaPoursuite(cat).drDecisifs || (tenuParUnSiege(s, p, p.fuyards) && tenuParUnSiege(s, p, p.poursuivants))) return { suite: 'fin', issue: attackerWins ? 'caught' : 'escaped' };
  const suivante: CourseDObstacles = { ...p, phase: 'obstacles', facteurs: facteursDe(s, p, role, attackerWins === (role === 'pursuing')) };
  return { suite: 'poursuivre', chargeUtile: suivante, log: [entreeDeCompte({ flux: 'poursuite', quoi: 'facteurs', facteurs: suivante.facteurs, ...objectif(s, suivante) })] };
}

/** Les Tests au choix de `h` à l'Obstacle tiré : ceux de son rôle et de sa Compétence de Mouvement, sinon son Test de
 *  Mouvement, avec Avantage sous un objet qu'il porte. CRB 032 l.108-114, l.128-141 */
function voiesDe(s: JeuLu, h: Combatant, p: CourseDObstacles, rangee: string): VoieDuTest[] {
  const cat = catalogueDu(s);
  const tableId = garanti(tableDesObstacles(cat), 'poursuite', 'table des Obstacles');
  const obstacle = garanti(entreeDe('effectTables', tableId, cat)?.entries.find((e) => e.id === rangee)?.obstacle, rangee, 'Obstacle de la rangée');
  const role = roleDansLaPoursuite(s, p);
  const court = mouvementPar(s, h, p.skill);
  const voies = obstacle.voies.filter((v) => (!v.role || v.role === role) && (!v.mouvementPar || v.mouvementPar.id === court)).map(({ skill, objet }): VoieDuTest => {
    const porte = objet && h.items?.find((i) => i.trappingId === objet.id);
    return { test: { skill }, ...(porte ? { sources: [{ label: itemLabel(porte, cat), famille: 'jet', ref: { category: 'trappings', id: objet.id }, sens: 'avantage', cause: `trappings/${objet.id}` }] } : {}) };
  });
  return voies.length ? voies : [{ test: { skill: { id: court } } }];
}

/** L'Avantage que donne au personnage suivant la réussite Stupéfiante du dernier Obstacle franchi avant l'étape `ctx`.
 *  CRB 032 l.112 */
function tempsDeReste({ steps, index }: Parameters<CascadeApplier>[4], cat: Catalogue): LigneDeSource[] {
  const r = steps.slice(0, index).filter((e) => e.kind === 'poursuiteFranchir').slice(-1)[0]?.result;
  return r?.success && r.sl >= valeursDeLaPoursuite(cat).drDecisifs
    ? [{ label: t('ecran.jet.tempsDeReste'), famille: 'jet', ref: { category: 'regles', id: 'poursuite' }, sens: 'avantage', cause: 'regles/poursuite' }] : [];
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    // Les rangées et le choix sont lus par le réducteur de clôture (`clore`).
    poursuiteOppose: entrepris(() => ({})),
    poursuiteFranchir: entrepris(() => ({})),
    poursuiteDepart: () => ({}),
    /** L'Obstacle tiré ouvre le Test qui le franchit. CRB 032 l.108-114 */
    poursuiteObstacle: (get, _set, step, h, encours) => {
      const s = get();
      const p = courseDObstaclesOf(s);
      const tiree = step.table?.result;
      if (!p || !tiree || !h) return;
      const cat = catalogueDu(s);
      const ctx = sansLesGardes(encours, cat);
      const role = roleDansLaPoursuite(s, p);
      const surLeDR = drDePoursuite(s, h, role, p.skill);
      const franchis = ctx.steps.filter((e) => e.kind === 'poursuiteFranchir' && e.result?.success).length;
      const franchir = monoStep({
        id: `${step.id}-franchir`, kind: 'poursuiteFranchir', icon: 'voyage/a-pied', label: dataLabel(refLabel('effectTableRows', { id: tiree.id }, undefined, cat)),
        groupe: groupeDUnSeul(h), test: voiesDe(s, h, p, tiree.id), difficulty: DIFFICULTE_DE_LA_COURSE, contexte: CONTEXTE_DE_LA_COURSE[role], ...(role === 'fleeing' ? { meta: { subi: true } } : {}),
        ligne: { surLeDR: () => surLeDR, sources: () => tempsDeReste(ctx, cat) },
        stake: combatStakeRef('poursuite-franchir', { values: { franchis, ...objectif(s, p), sinon: t(`pursuit.sinon.${role}`) } }, cat),
      }, cat);
      return franchir && { insert: [franchir] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  sequences: {
    [POURSUITE_PAR_OBSTACLES]: { manche, clore, ...FIN_DE_POURSUITE },
  },
} satisfies FragmentDeTables;
