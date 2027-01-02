/**
 * LE RANG DE TALENT PRÊTÉ (op `preterUnTalent`) : un Personnage de la compagnie par DR, que l'Exaltant multiplie, gagne un
 * rang du Talent pour la prochaine aventure, sans dépasser celui de qui l'enseigne. AA 85 l.32-42 ; LDB 10 l.417-438
 */
import { multiplicateurDAuditoire } from '../engine/combatFeatures/dispatch';
import { catalogueDu } from '../engine/catalogueDu';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { niveauDuTalent } from '../engine/talentsPossedes';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { Combatant } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';
import { activityById } from '../engine/activities';
import { nomDe } from '../engine/nom';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { jouerDesOps } from './effets/ops';
import { membreParId, membresDeLaCompagnieDuGroupe } from './compagnies';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { ContexteDuMonde } from './opsDuMonde';
import type { CascadeStep } from './pendings/cascade';
import { choiceStep } from './rollSeam';
import { pushStep } from './cascade';

/** Le genre de l'étape où l'enseignant choisit à qui va un rang prêté ; son applier est `appliquerLeChoixDuPret`. */
const CHOIX_DU_PRET = 'choixDuPret' as const;

/** Ce qu'il reste à prêter : le Talent, combien de rangs, et l'Activité qui les prête. */
interface Pret { talent: string; reste: number; activite: string }

/** Les Personnages vivants de la compagnie à qui `heroId` peut prêter un rang de `talent` : ceux dont le rang est sous le
 *  sien et qui n'en tiennent aucun d'un prêt. AA 85 l.40 */
export function beneficiairesDuPret(s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string, talent: string): Combatant[] {
  const cat = catalogueDu(s);
  const rang = niveauDuTalent(garanti(membreParId(s, heroId), heroId, 'enseignant'), talent, cat);
  const dejaPrete = (c: Combatant) => (c.activeEffects ?? []).some((e) => e.duration.scale === 'adventure' && e.grantedTalent?.talentId === talent && e.grantedTalent.enPlus)
    || (s.interlude?.perHero[c.id]?.closeOps ?? []).some((lot) => lot.ops.some((o) => o.op === 'grantTalent' && o.talent.id === talent && o.enPlus));
  return membresDeLaCompagnieDuGroupe(s).filter((c) => c.id !== heroId && !c.dead && !dejaPrete(c) && niveauDuTalent(c, talent, cat) < rang);
}

/** Prête un rang à chacun de `ids` au nom de l'Activité du prêt. */
function preterA(get: Get, set: Set, ids: readonly string[], { talent, activite }: Pret): EntreeDuJournal[] {
  const cat = catalogueDu(get());
  const def = garanti(activityById(activite, cat), activite, 'Activité du prêt');
  return ids.flatMap((id) => jouerDesOps(get, set, garanti(membreParId(get(), id), id, 'bénéficiaire du prêt'),
    [{ op: 'grantTalent', talent: { id: talent }, enPlus: 1, pourLaProchaineAventure: 'pendant' }],
    { idNeuf: get().forgerUnId, auteurId: null, label: def.label, source: { kind: 'activite', id: def.id }, catalogue: cat }));
}

/** Prête les rangs du prêt : à tous les bénéficiaires s'ils y suffisent, sinon à celui que l'enseignant choisit, un par étape. */
function distribuer(get: Get, set: Set, heroId: string, pret: Pret): EntreeDuJournal[] {
  const candidats = beneficiairesDuPret(get(), heroId, pret.talent);
  if (pret.reste >= candidats.length) return preterA(get, set, candidats.map((c) => c.id), pret);
  if (pret.reste <= 0) return [];
  const step = choiceStep({
    id: `${CHOIX_DU_PRET}-${heroId}-${pret.reste}`, kind: CHOIX_DU_PRET, actorId: heroId, icon: 'drapeau/attachement',
    label: t('pretDeTalent.choisir', { talent: refLabel('talents', { id: pret.talent }, undefined, catalogueDu(get())), n: pret.reste }),
    options: candidats.map((c) => ({ key: c.id, label: dataLabel(nomDe(c)) })), defaultChoice: candidats[0].id, meta: { ...pret },
  });
  if (step) pushStep(set, step, 'interlude');
  return [];
}

/** Joue l'op `o` pour le héros `heroId`, sous l'issue du Test et l'Activité de `ctx`. */
export const preterUnTalent = (get: Get, set: Set, o: Extract<GameOp, { op: 'preterUnTalent' }>, heroId: string, ctx: ContexteDuMonde): EntreeDuJournal[] =>
  distribuer(get, set, heroId, {
    talent: o.talent.id, activite: garanti(ctx.activite, o.op, 'Activité du prêt'),
    reste: Math.max(0, ctx.issue?.sl ?? 0) * multiplicateurDAuditoire(garanti(membreParId(get(), heroId), heroId, 'enseignant'), 'commandement', catalogueDu(get())),
  });

/** Le Personnage choisi à l'étape `step` gagne son rang, et le reste du prêt se distribue. */
export function appliquerLeChoixDuPret(get: Get, set: Set, step: Pick<CascadeStep, 'chosen' | 'meta'>, heroId: string): EntreeDuJournal[] {
  if (step.chosen === undefined) return [];
  const pret: Pret = { talent: garanti(step.meta?.talent, heroId, 'Talent prêté'), reste: garanti(step.meta?.reste, heroId, 'rangs du prêt'), activite: garanti(step.meta?.activite, heroId, 'Activité du prêt') };
  const lignes = preterA(get, set, [step.chosen], pret);
  return [...lignes, ...distribuer(get, set, heroId, { ...pret, reste: pret.reste - 1 })];
}
