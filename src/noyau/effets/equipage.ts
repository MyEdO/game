import type { Effect } from '../../data/schemas/defs-scenes/effets';
import type { PosteDuBord } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import { WORLD_STEP_OWNER } from '../pendings/cascade';
import type { PorteurDuFlow } from '../pendings/dialogue';
import type { Combatant } from '../../engine/types';
import { applyOps } from '../../engine/ops';
import type { OpsCtx } from '../../engine/ops/contexte';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { Applique } from '../../engine/faits';
import { constaterDeces } from '../../engine/fortune';
import { perdreUnMembreDuBord } from '../shipCrew';
import { porteursABord } from '../conseilDeBord';
import type { PorteurABord } from '../conseilDeBord';
import {
  noterLaBlessure,
  blessureDuMembre,
  gensDuBord,
  membreDuBord,
  type MembreEmbarque,
} from '../registresDuBord';
import { actorIn } from '../monde/combatants';
import { comptePorteursDeSuite } from './suites';
import { suffocationTick } from '../../engine/suffocation';
import { avecLesDus, bandeDeContraction, ouvrirLesEpreuves } from '../maladiesALaPorte';
import { contractDiseaseOnce } from '../../engine/disease';
import { exposerALaMaladie, type DiseaseExposure } from '../../engine/expositionDeMaladie';
import { contagionsDues } from '../combat/contagionsDeFin';
import { dayIndex } from '../../engine/clock';
import type { EffectOp, CibleDeRole } from '../../engine/flowCore';
import { openBand, sourceDeLaGraine } from '../rollSeam';
import { causeDeLaMortLente, inDeathCondition, sortirDeLaRencontre } from '../../engine/conditions';
import { garanti } from '../../lib/garanti';
import { t } from '../../i18n';
import { entreeDeNarration } from '../../engine/journal';
import type { EffectEnv } from './environnement';
import { estCibleDeScene } from './cibles';
import { apresLeReport } from '../monde/combatants';

/** L'équipage collectif à bord (`porteursABord`). */
export const equipageABord = (get: Get, set: SetFn): PorteurABord =>
  garanti(porteursABord(get, set).find((p) => p.id === WORLD_STEP_OWNER), WORLD_STEP_OWNER, 'équipage collectif à bord');

/** Une op de maladie, que l'équipage collectif porte pour tous les gens du bord. */
type OpDeMaladie = Extract<GameOp, { op: 'exposeDisease' | 'contractDisease' }>;

/** L'équipage collectif porte-t-il l'op `o` pour le membre qu'elle vise (`rapporterLesMaladies`) ? */
export const estOpDeMaladie = (o: GameOp): o is OpDeMaladie => o.op === 'exposeDisease' || o.op === 'contractDisease';

/** Les maladies `ops` qu'un membre du bord rapporte à l'équipage collectif `equipage`. Hors combat seulement. MDG 79 l.65,
 *  l.148 ; LDB 20 l.25/51 */
export function rapporterLesMaladies(env: EffectEnv, equipage: PorteurABord, ops: readonly OpDeMaladie[]): void {
  let expositions: DiseaseExposure[] = [];
  for (const o of ops) {
    if (env.get().battle && !apresLeReport(env.get())) throw new Error(t('eff.maladieDeLEquipageEnCombat'));
    if (o.op === 'exposeDisease') { expositions = exposerALaMaladie(expositions, o); continue; }
    const { id: maladie } = garanti(o.disease, equipage.id, 'maladie contractée à bord');
    avecLesDus(env.get, env.set, (ouvrir) => {
      contractDiseaseOnce(equipage.porteur, maladie, ouvrir, o, env.get().catalogue).forEach((l) => env.get().ecrireAuJournal(l, env.porteurId));
      equipage.ecrire();
    });
  }
  exposerLEquipage(env.get, env.set, equipage, expositions);
}

/** Joue `jouer` sur la fiche en jeu du `membre` du bord : le combattant qu'il est déjà, sinon sa fiche, que le jeu héberge
 *  (`pnjsHeberges`) tant qu'un dé qu'elle doit l'attend, puis que son registre reprend (`rendreALEquipage`). Rend ses entrées. */
export function jouerSurUnMembreDuBord(get: Get, set: SetFn, { id, poste }: MembreEmbarque, jouer: (membre: Combatant) => Applique): Applique {
  const enJeu = actorIn(get(), id);
  if (enJeu) return jouer(enJeu);
  const membre = membreDuBord(get(), poste, id, sourceDeLaGraine);
  set({ pnjsHeberges: [...get().pnjsHeberges, { poste, fiche: membre }] });
  const avant = comptePorteursDeSuite(get());
  const dit = jouer(membre);
  if (comptePorteursDeSuite(get()) > avant) return dit;
  set({ pnjsHeberges: get().pnjsHeberges.filter((h) => h.fiche !== membre) });
  return [...dit, ...rendreALEquipage(get, set, membre, poste)];
}

/** La clé du dé qui désigne le membre du bord d'une feuille `on: 'membreAuHasard'`. */
export const CLE_DU_MEMBRE_DU_BORD = 'membre';

/** Le porteur du Flow d'un lot d'Effets, relu de son environnement. */
export const porteurDeLEnv = ({ porteurId, source, activite, objet, ouvrage, cuvee, composition, coque, ctx }: EffectEnv): PorteurDuFlow | undefined =>
  (porteurId === undefined ? undefined : { heroId: porteurId, ...(source !== undefined ? { source } : {}), ...(activite !== undefined ? { activite } : {}), ...(objet !== undefined ? { objet } : {}), ...(ouvrage !== undefined ? { ouvrage } : {}), ...(cuvee !== undefined ? { cuvee } : {}), ...(composition !== undefined ? { composition } : {}), ...(coque !== undefined ? { coque } : {}), ...(ctx !== undefined ? { ctx } : {}) });

/** La clé du dé qui désigne le combattant d'une feuille `on: 'combattantAuHasard'`. */
export const CLE_DU_COMBATTANT = 'combattant';

/** La cible de scène de la feuille `e` ; lève sur une cible que le marcheur de scène ne joue pas. */
export function cibleJouable(e: EffectOp): 'groupe' | 'porteurs' | 'morts' | 'captifs' | 'heros' | 'navire' | 'membreAuHasard' | 'combattants' | 'combattantAuHasard' | CibleDeRole {
  const on = e.on ?? 'groupe';
  if (!estCibleDeScene(on)) throw new Error(messageCibleHorsScene(e, on));
  if (typeof on === 'object' && 'volontaires' in on) throw new Error(t('eff.volontairesHorsFlow', { question: on.volontaires }));
  if (on === 'participants') throw new Error(t('eff.participantsHorsDuTest'));
  return on;
}

/** Un effet de scène qui attend un dé du monde (`CascadeStepMeta.effetATirer`). */
export type EffetATirer = EffectOp | Extract<Effect, { type: 'petitePriere' }>;

/** Les `expositions` de l'équipage collectif `equipage` ouvrent chacune sa bande de Contraction. LDB 20 l.25/51 ; MDG 79 l.65 */
function exposerLEquipage(get: Get, set: SetFn, equipage: PorteurABord, expositions: readonly DiseaseExposure[]): void {
  const cat = get().catalogue;
  const { tests, aTirer } = contagionsDues(equipage.porteur, expositions, dayIndex(get().gameTime), cat);
  for (const d of tests) {
    const bande = bandeDeContraction(`${MALADIE_DE_L_EQUIPAGE}-${d.disease}`, MALADIE_DE_L_EQUIPAGE, d.label, { ...d, entry: undefined }, [equipage.contraction(d.disease, d.sujet)], cat);
    openBand(get, set, { ...bande, title: d.label, purpose: 'test' });
  }
  ouvrirLesEpreuves(get, set, equipage.id, aTirer);
}

/** Le `membre` de l'équipage à son `poste` sort de la série d'attaques subies : mort, ou en condition de mort
 *  (`inDeathCondition`) et sa mort alors constatée, il quitte l'effectif et son registre (`perdreUnMembreDuBord`) ; sinon
 *  il revient à l'équipage, qui reçoit ses expositions, et son registre note ce qu'il lui reste de Blessures (`noterLaBlessure`) ; ses
 *  Critiques et ses États ne persistent pas. Rend ses entrées. LDB 18 l.34, l.292 ; LDB 20 l.25/51 ; MDG 79 l.65 */
export function rendreALEquipage(get: Get, set: SetFn, membre: Combatant, poste: PosteDuBord): Applique {
  const cat = get().catalogue;
  if (membre.dead || inDeathCondition(membre, cat)) {
    const a: Applique = [];
    if (!membre.dead) constaterDeces(membre, causeDeLaMortLente(membre), null, a, cat);
    return [...a, ...perdreUnMembreDuBord(get, set, poste)];
  }
  const sortie: Applique = [];
  sortirDeLaRencontre(membre, 'retourABord', null, sortie, cat);
  noterLaBlessure(get, set, poste, membre.wounds.current < membre.wounds.max ? membre.wounds.current : undefined);
  exposerLEquipage(get, set, equipageABord(get, set), membre.diseaseExposure ?? []);
  return sortie;
}

/** Un Round où les membres du bord sans fiche subissent `ops`, au nom de `source`, l'air qui leur manque compris (`suffocationTick`) ; qui était déjà à
 *  0 Blessure en meurt, le registre ne tenant pas son décompte (maison). LDB 18 l.342-344 ; DPG 30 l.117 */
export function eprouverLesSansFiche(get: Get, set: SetFn, ops: readonly GameOp[], source: OpsCtx['source']): Applique {
  const { catalogue: cat, forgerUnId, gameTime } = get();
  const gens = gensDuBord(get());
  if (!gens.length) return [];
  const rendus = gens.flatMap(({ id, poste }) => {
    const membre = membreDuBord(get(), poste, id, sourceDeLaGraine);
    applyOps(membre, [...ops], { idNeuf: forgerUnId, auteurId: null, source, catalogue: cat, now: gameTime });
    if (blessureDuMembre(poste) === 0) membre.suffocationCountdown = 1;
    suffocationTick(membre, cat);
    return rendreALEquipage(get, set, membre, poste);
  });
  return [entreeDeNarration(t('air.bordSuffoque', { n: gens.length })), ...rendus];
}

/** Le genre de la bande de Contraction de l'équipage collectif (`contracterABord`). */
export const MALADIE_DE_L_EQUIPAGE = 'maladieDeLEquipage';

/** Le refus, dit UNE fois — même phrase à la validation d'une scène et à la levée du marcheur. */
export function messageCibleHorsScene(e: { label?: string; on?: EffectOp['on'] }, on: string): string {
  return `Effet ${e.label ? `« ${e.label} » ` : ''}à « on: ${on} » : ce vocabulaire est celui d'un effet DÉCLENCHÉ `
    + '(cible et lanceur résolus par sa porte, `routeTriggeredTest`), que le marcheur de scène ne connaît pas. '
    + 'Une scène vise `groupe`, `heros` (+ `heroId`), `navire`, `membreAuHasard`, `combattants`, `combattantAuHasard`, les `participants` (branche d’un Test), un rôle d’équipage (`{ role }`) ou des volontaires (`{ volontaires }`).';
}
