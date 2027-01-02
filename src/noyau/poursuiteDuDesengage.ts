/**
 * LA POURSUITE DE QUI S'EST DÉSENGAGÉ : à la fin du Tour de l'actif, chaque adversaire qu'il a quitté en se Désengageant
 * (`BattleState.quittes`) et que son Talent y autorise (`poursuitQuiSeDesengage`) peut tenter la fiche `desengagement` ›
 * `poursuivre` ; réussie, elle lui donne un Mouvement vers lui, hors du Mouvement de son propre Tour, dégagé de tous les
 * autres. Un siège choisit pour le sien ; l'IA poursuit dès que son porteur se bat en mêlée. CRB 021 l.510 ; #7376
 */
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { dataLabel } from '../data/schemas/dataLabel';
import { isActionLocked } from '../engine/conditions';
import { isOutOfAction } from '../engine/poseDesEtats';
import { poursuitQuiSeDesengage } from '../engine/combatFeatures/dispatch';
import { entreeDeGeste } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { testDeRegle } from '../engine/reglesChiffrees';
import type { Combatant } from '../engine/types';
import { echelleDe } from '../geometry/grid';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { bus, EVT } from './bus';
import { bestAdjacentReachable, cheminDuDeplacement, eloigneDeSaCibleImposee, fearedSourcesTowards } from './combat/deplacement';
import { checkBattleOver } from './combat/finDeCombat';
import { menerLeCouple } from './combat/crochets';
import { sealApproachMoves } from './combat/tourPilote';
import { adversairesEngages } from './combat/surnombre';
import type { Get, Set } from './flowTypes';
import { corpsDuCouple, inBattleId } from './monde/combatants';
import { moveEnv } from './monde/combatGeometry';
import { auContact } from './monde/footprint';
import { distanceDeCombat } from './monde/lineOfSight';
import { reachable, porteeFiltree, tileFromKey, type Pt } from './monde/path';
import { poseEn } from './monde/poseDuCorps';
import { combatGeomOf, desengagerLeCouple, mountMovement, testDuCavalier } from './mount';
import { refusSansMouvement } from './refusDuTour';
import { CONTEXTE_DE_LA_COURSE } from './coureurs';
import { choiceStep, idDansLaSequence, monoStep, openSequence } from './rollSeam';
import { surfaceDuChoix } from './surfaceDesJets';
import type { BuiltCascadeStep } from './stepBrand';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['poursuivreLeDesengage', 'testDePoursuiteDuDesengage'] as const;

/** Le chemin par lequel `c` poursuit `parti`, d'un Mouvement entier : la case la moins chère à son contact, sinon la plus
 *  proche de lui ; `null` quand l'un des deux est hors de combat, que `c` n'a pas de Mouvement ou ne mène pas son
 *  déplacement, ou que nulle case ne l'en rapproche. Une case qui le rapproche d'une source de sa Peur ou l'éloigne de la
 *  cible de sa Frénésie n'en est pas une. CRB 021 l.510 ; LDB 21 l.27, l.33 */
function cheminDePoursuite(get: Get, c: Combatant, parti: Combatant): Pt[] | null {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene || !c.pos || !parti.pos || isOutOfAction(c, cat) || isOutOfAction(parti, cat) || isActionLocked(c, cat)
    || refusSansMouvement(scene, battle, c, cat)) return null;
  const corps = combatGeomOf(battle, c, cat);
  const cible = combatGeomOf(battle, parti, cat);
  if (auContact(scene, corps, cible, cat)) return null;
  const reach = porteeFiltree(reachable(scene, c.pos, mountMovement(battle, c, echelleDe(scene), cat), moveEnv(scene, battle, corps, cat), cat),
    (k) => !fearedSourcesTowards(get, battle, c, tileFromKey(k)).length && !eloigneDeSaCibleImposee(get, c, tileFromKey(k)));
  const distance = (p: Pt) => distanceDeCombat(scene, poseEn(scene, corps, p, cat), cible, cat);
  const auPlusPres = () => {
    const [case_] = [...reach].map(([k, cases]) => ({ p: tileFromKey(k), cases })).map((x) => ({ ...x, reste: distance(x.p) })).sort((a, b) => a.reste - b.reste || a.cases - b.cases);
    return case_ && case_.reste < distance(corps.pos!) ? case_.p : null;
  };
  const vers = bestAdjacentReachable(reach, scene, corps, cible, cat) ?? auPlusPres();
  return vers && cheminDuDeplacement(scene, battle, c, c.pos, vers, cat, { enCourse: false });
}

/** L'étape du Test de `c` qui poursuit `parti`, sur Chevaucher en selle (`testDuCavalier`). CRB 021 l.510 */
function etapeDuTest(get: Get, c: Combatant, parti: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const test = testDuCavalier(garanti(get().battle, c.id, 'combat de la poursuite'), c, testDeRegle('desengagement', 'poursuivre', cat), cat);
  return monoStep({
    id: idDansLaSequence(get, `test-de-poursuite-${c.id}`, 'combat'), kind: 'testDePoursuiteDuDesengage', icon: 'voyage/a-pied', label: dataLabel(test.label), actor: c,
    ligne: { test }, contexte: CONTEXTE_DE_LA_COURSE.pursuing, difficulty: test.difficulty, stake: stakeRef('flux', 'desengagement-poursuivre', undefined, cat),
    meta: { source: { kind: 'regle', id: 'desengagement' }, choiceTargetId: parti.id },
  }, cat);
}

const etapeDuChoix = (get: Get, c: Combatant, parti: Combatant): BuiltCascadeStep | undefined => choiceStep({
  id: idDansLaSequence(get, `poursuivre-le-desengage-${c.id}`, 'combat'), kind: 'poursuivreLeDesengage', icon: 'voyage/a-pied',
  label: t('step.poursuiteDuDesengage', { nom: nomDe(parti) }), actorId: c.id,
  options: [{ key: 'poursuivre', label: t('step.poursuiteDuDesengage.poursuivre') }, { key: 'rester', label: t('step.poursuiteDuDesengage.rester') }],
  defaultChoice: 'rester', stakeRule: { category: 'regles', id: 'desengagement' }, meta: { choiceTargetId: parti.id },
});

/** À la fin du Tour de `parti`, sa poursuite par ceux qu'il a quittés : l'IA jette ses Tests sur place, chaque siège choisit
 *  dans une seule séquence que la borne du Tour ferme. `true` quand la séquence attend ou que le combat est fini.
 *  CRB 021 l.510 */
export function proposerLaPoursuite(get: Get, set: Set, parti: Combatant): boolean {
  const { battle, catalogue: cat } = get();
  if (!battle?.quittes?.length) return false;
  const quittes = battle.quittes.flatMap((id) => { const c = inBattleId(battle, id); return c ? corpsDuCouple(battle, c).find((x) => poursuitQuiSeDesengage(x, cat)) ?? [] : []; });
  set({ battle: { ...battle, quittes: undefined } });
  const porteurs = quittes.filter((c, i) => quittes.findIndex((x) => x.id === c.id || x.id === c.mountId || x.id === c.riderId) === i);
  const auxSieges = porteurs.filter((c) => surfaceDuChoix(get, c.id));
  const title = t('step.poursuiteDuDesengage', { nom: nomDe(parti) });
  for (const c of porteurs) {
    if (auxSieges.includes(c) || !c.weapons.some((w) => w.type === 'melee') || !cheminDePoursuite(get, c, parti)) continue;
    const etape = etapeDuTest(get, c, parti);
    if (etape) openSequence(get, set, { title, icon: 'voyage/a-pied', purpose: 'combat', steps: [etape] });
    if (checkBattleOver(get, set)) return true;
  }
  const steps = auxSieges.filter((c) => cheminDePoursuite(get, c, parti)).flatMap((c) => etapeDuChoix(get, c, parti) ?? []);
  if (!steps.length) return false;
  openSequence(get, set, { title, icon: 'voyage/a-pied', purpose: 'combat', steps, borne: 'turnBoundary' });
  return true;
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    poursuivreLeDesengage: (get, _set, step, c) => {
      const parti = inBattleId(get().battle, garanti(step.meta?.choiceTargetId, step.id, 'adversaire désengagé'));
      if (step.chosen !== 'poursuivre' || !c || !parti || !cheminDePoursuite(get, c, parti)) return;
      const test = etapeDuTest(get, c, parti);
      return test ? { insert: [test] } : undefined;
    },
    testDePoursuiteDuDesengage: (get, set, step, c) => {
      const battle = get().battle;
      const parti = inBattleId(battle, garanti(step.meta?.choiceTargetId, step.id, 'adversaire désengagé'));
      const chemin = step.result?.success && c && parti ? cheminDePoursuite(get, c, parti) : null;
      if (!battle || !c || !parti || !chemin) return;
      for (const f of adversairesEngages({ active: c, battle }, get().catalogue)) desengagerLeCouple(battle, c, f);
      menerLeCouple(get, set, c, chemin, chemin);
      sealApproachMoves(get, set, c);
      set({ battle: { ...garanti(get().battle, step.id, 'combat de la poursuite') } });
      bus.emit(EVT.SCENE_DIRTY);
      return { applique: [entreeDeGeste({ id: c.id, nom: nomDe(c) }, { verbe: 'poursuivre', cible: { id: parti.id, nom: nomDe(parti) } })] };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
