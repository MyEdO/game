/** La prolongation des Sorts « + » à leur fin : une offre par Sort lancé, son lanceur pour la tenter. LDB 47 l.309 ; LRCC 23 l.107 */
import { jouerLesFinsDEffet } from './testsSubis';
import { surfaceDuChoix } from '../surfaceDesJets';
import { stepProlonger } from '../libellesDeJet';
import { purposeDeLaCascadeEnCours } from '../sequenceOuverte';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { pendingPlusExtensions, prolongationDue, resolvePlusExtension, type ProlongationEnAttente } from '../../engine/conditions';
import { lancerDe } from '../../engine/dispel';
import type { EntreeDuJournal } from '../../engine/journal';
import type { TestDesigne } from '../../engine/skills';
import type { Combatant, Difficulty } from '../../engine/types';
import { TIME_COST } from '../../engine/timeCost';
import { combatStakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { testSkillLabel } from '../../data/schemas/catalogue/libelles';
import { dataLabel } from '../../data/schemas/dataLabel';
import { deElide, t } from '../../i18n';
import { pushStep } from '../cascade';
import { touchActors } from '../combatOrParty';
import { hebergerLePnjGarde } from '../combatPlacement';
import { changerLesZones } from '../effets/echeances';
import { suivisDeLEntretien } from '../entretien/horloge';
import type { Get, Set as SetFn } from '../flowTypes';
import { coqueParId, inBattleId, porteurParId } from '../monde/combatants';
import { fichesGardees } from '../monde/sceneNpc';
import { aProlonger, entreeDeZone, zonesEnJeu, type BattleZone } from '../monde/zones';
import type { CascadeStep } from '../pendings/cascade';
import { choiceStep, jouerLaSequence, monoStep } from '../rollSeam';
import type { BuiltCascadeStep } from '../stepBrand';
import type { FragmentDeTables, PartDeTable } from '../tablesPosees';
import { accorderLesSols } from './coup';

/** Un Sort « + » qui prend fin : ce qu'il tient encore de gelé sur ses porteurs, et ses zones épuisées. */
interface SortAProlonger {
  sourceSpellId: string;
  /** Absent d'un effet qui ne garde pas la trace de son lanceur : son porteur en tient lieu. */
  casterId?: string;
  label: string;
  porteurs: { c: Combatant; offre: ProlongationEnAttente }[];
  zones: BattleZone[];
}

/** Ceux sur qui un Sort « + » peut prendre fin : les combattants, ou hors combat ceux dont l'entretien joue les Rounds, un PNJ gardé
 *  qui attend une prolongation étant hébergé (`hebergerLePnjGarde`). */
function porteursDesFins(get: Get, set: SetFn, minute: number): Combatant[] {
  const { battle } = get();
  if (battle) return battle.combatants;
  for (const { sceneId, fiche } of fichesGardees(get())) if (pendingPlusExtensions(fiche).some((o) => prolongationDue(o, minute))) hebergerLePnjGarde(get, set, sceneId, fiche);
  const s = get();
  const coque = s.travelPlan?.vehicle;
  const suivis = suivisDeLEntretien(s).flatMap(({ id }) => porteurParId(s, id) ?? []);
  return [...new Set([...suivis, ...(coque ? [coqueParId(s, coque.id) ?? coque] : []), ...s.pnjsHeberges.map((h) => h.fiche)])];
}

/** Les Sorts « + » qui prennent fin à la minute `minute`, un par (sort, lanceur). LDB 47 l.309 */
function sortsAProlonger(get: Get, set: SetFn, minute: number): SortAProlonger[] {
  const sorts: SortAProlonger[] = [];
  const duSort = (sourceSpellId: string, casterId: string | undefined, label: string, porteur?: Combatant): SortAProlonger => {
    const connu = sorts.find((x) => x.sourceSpellId === sourceSpellId && x.casterId === casterId && (casterId !== undefined || x.porteurs[0]?.c === porteur));
    if (connu) return connu;
    const neuf: SortAProlonger = { sourceSpellId, ...(casterId === undefined ? {} : { casterId }), label, porteurs: [], zones: [] };
    sorts.push(neuf);
    return neuf;
  };
  for (const c of porteursDesFins(get, set, minute)) for (const offre of pendingPlusExtensions(c)) {
    if (prolongationDue(offre, minute)) duSort(offre.sourceSpellId, offre.casterId, offre.label, c).porteurs.push({ c, offre });
  }
  for (const z of zonesEnJeu(get(), get().catalogue)) {
    const lancer = aProlonger(z, minute, get().catalogue) ? lancerDe(z) : undefined;
    if (lancer) duSort(lancer.spellId, lancer.casterId, z.label).zones.push(z);
  }
  return sorts;
}

/** Celui qui tente de prolonger `sort` : son lanceur en jeu et en état d'agir. LDB 47 l.309 ; LDB 16 l.113 */
function lanceurDe(get: Get, set: SetFn, { casterId, porteurs }: SortAProlonger): Combatant | undefined {
  const s = get();
  const garde = casterId === undefined || s.battle ? undefined : fichesGardees(s).find((g) => g.fiche.id === casterId);
  const lanceur = casterId === undefined ? porteurs[0]?.c
    : s.battle ? inBattleId(s.battle, casterId)
      : porteurParId(s, casterId) ?? (garde && hebergerLePnjGarde(get, set, garde.sceneId, garde.fiche));
  return lanceur && !isOutOfAction(lanceur, s.catalogue) ? lanceur : undefined;
}

/** Test de prolongation du Sort, celui que sa Durée nomme (`duration.plus`) ou celui de Force Mentale. LDB 47 l.309 ; ADE3 56 l.21 */
function testDeProlongation({ sourceSpellId }: SortAProlonger, cat: Catalogue): { test: TestDesigne; difficulty: Difficulty } {
  const duree = entreeDe('spells', sourceSpellId, cat)?.duration;
  const plus = duree?.kind === 'rounds' || duree?.kind === 'clock' ? duree.plus : undefined;
  return typeof plus === 'object' ? { test: { skill: plus.skill }, difficulty: plus.difficulty } : { test: { characteristic: 'force-mentale' }, difficulty: 'intermediaire' };
}

/** Clé d'id d'étape d'un Sort, au séparateur de `sortsActifs` (`engine/dispel`). */
const cleDuSort = ({ sourceSpellId, casterId }: SortAProlonger): string => (casterId === undefined ? sourceSpellId : `${sourceSpellId}@${casterId}`);

const metaDe = ({ sourceSpellId, casterId }: SortAProlonger, minute: number) => ({ sourceSpellId, casterId, minute, differeLaSuite: true });

/** Le Test de `lanceur` qui prolonge `sort`. LDB 47 l.309 */
function etapeDuTest(lanceur: Combatant, sort: SortAProlonger, minute: number, rang: number, catalogue: Catalogue): BuiltCascadeStep | undefined {
  const { test, difficulty } = testDeProlongation(sort, catalogue);
  return monoStep({
    id: `sortProlongeTest-${lanceur.id}-${cleDuSort(sort)}-${rang}`, kind: 'sortProlongeTest',
    actor: lanceur, ligne: { test }, difficulty,
    icon: 'navigation/des', label: stepProlonger(dataLabel(sort.label)),
    meta: metaDe(sort, minute), stake: combatStakeRef('combat-sort-prolonge', { entryId: sort.sourceSpellId }, catalogue),
  }, catalogue);
}

/** Le choix de `lanceur` : tenter de prolonger `sort`, ou le laisser finir. LDB 47 l.309 */
function etapeDuChoix(lanceur: Combatant, sort: SortAProlonger, minute: number, catalogue: Catalogue): BuiltCascadeStep | undefined {
  return choiceStep({
    id: `sortProlongeChoix-${lanceur.id}-${cleDuSort(sort)}`, kind: 'sortProlongeChoix', actorId: lanceur.id,
    icon: 'interface/reflexion', label: stepProlonger(dataLabel(sort.label), true),
    options: [{ key: 'oui', label: t('opt.tenterProlonger', { de: deElide(testSkillLabel(testDeProlongation(sort, catalogue).test, catalogue)!), quoi: sort.label }) }, { key: 'non', label: t('opt.renoncer') }],
    defaultChoice: 'non',
    meta: metaDe(sort, minute),
  });
}

/** `sort` dure un Round de plus (`tenu`) ou prend fin, sur tous ses porteurs et dans toutes ses zones ; rend le journal. LDB 47 l.309 */
function trancher(get: Get, set: SetFn, sort: SortAProlonger, minute: number, tenu: boolean): EntreeDuJournal[] {
  const { battle, catalogue } = get();
  const lignes: EntreeDuJournal[] = [];
  for (const { c, offre } of sort.porteurs) {
    const { journal, echus } = resolvePlusExtension(c, offre, tenu, catalogue);
    lignes.push(...journal, ...jouerLesFinsDEffet(get, set, c, echus));
  }
  if (sort.zones.length) {
    const duree: BattleZone['duration'] = battle ? { scale: 'rounds', left: 1 } : { scale: 'clock', until: minute + TIME_COST.combatRound };
    const apres = new Map(sort.zones.map((z) => [z, { ...z, duration: duree }]));
    lignes.push(...changerLesZones(get, set, zonesEnJeu(get(), catalogue).flatMap((z) => (!apres.has(z) ? [z] : tenu ? [apres.get(z)!] : []))));
    if (!tenu) accorderLesSols(get, set, [...apres.keys()]);
    lignes.push(...[...apres.values()].map((z) => (tenu ? entreeDeZone(z, 'posee', minute) : entreeDeZone(z, 'dissipee'))));
  }
  set(touchActors(get()));
  return lignes;
}

/** Les fins de Sort « + » de la minute `minute` : ce que personne ne tente finit, ce que l'IA tient se teste sur place, et le choix de
 *  chaque lanceur piloté est rendu en étape, avec le journal de ce qui a fini. LDB 47 l.309 ; LDB 16 l.113 */
export function etapesDesProlongations(get: Get, set: SetFn, minute: number): { etapes: BuiltCascadeStep[]; journal: EntreeDuJournal[] } {
  const { catalogue } = get();
  const etapes: BuiltCascadeStep[] = [], tests: BuiltCascadeStep[] = [], journal: EntreeDuJournal[] = [];
  for (const [rang, sort] of sortsAProlonger(get, set, minute).entries()) {
    const lanceur = lanceurDe(get, set, sort);
    const etape = lanceur && (surfaceDuChoix(get, lanceur.id) ? etapeDuChoix(lanceur, sort, minute, catalogue) : etapeDuTest(lanceur, sort, minute, rang, catalogue));
    if (!etape) journal.push(...trancher(get, set, sort, minute, false));
    else (etape.kind === 'sortProlongeChoix' ? etapes : tests).push(etape);
  }
  jouerLaSequence(get, set, { title: t('step.finDeRound'), icon: 'temps/heure', purpose: get().battle ? 'combat' : 'upkeep', steps: tests });
  return { etapes, journal };
}

/** Une zone d'un Sort « + » s'épuise-t-elle d'ici la minute `fin` dans la scène du groupe ? LDB 47 l.309 */
export const zoneAProlongerDIci = (get: Get, fin: number): boolean => zonesEnJeu(get(), get().catalogue).some((z) => aProlonger(z, fin, get().catalogue));

/** Le Sort visé par `step`, par les ids stables de son sort et de son lanceur, et la minute de sa fin. */
function sortDeLEtape(get: Get, set: SetFn, lanceur: Combatant, { meta }: CascadeStep): { sort: SortAProlonger; minute: number } | undefined {
  if (meta?.sourceSpellId === undefined || meta.minute === undefined) return undefined;
  const { sourceSpellId, casterId, minute } = meta;
  const sort = sortsAProlonger(get, set, minute).find((x) => x.sourceSpellId === sourceSpellId && x.casterId === casterId && (casterId !== undefined || x.porteurs[0]?.c.id === lanceur.id));
  return sort && { sort, minute };
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['sortProlongeChoix', 'sortProlongeTest'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    sortProlongeChoix: (get, set, step, lanceur) => {
      const fin = lanceur && sortDeLEtape(get, set, lanceur, step);
      if (!fin) return;
      if (step.chosen !== 'oui') return { applique: trancher(get, set, fin.sort, fin.minute, false) };
      pushStep(set, (index) => etapeDuTest(lanceur, fin.sort, fin.minute, index, get().catalogue), purposeDeLaCascadeEnCours);
    },
    sortProlongeTest: (get, set, step, lanceur) => {
      const fin = lanceur && step.result && sortDeLEtape(get, set, lanceur, step);
      if (fin) return { applique: trancher(get, set, fin.sort, fin.minute, !!step.result?.success) };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
