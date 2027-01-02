import { niveauQuiSuit } from '../worldMap';
import { refusDeDevelopper } from '../developpement';
import { parseRefKey } from '../../engine/careerSlots';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { walkFlow } from '../../engine/flowCore';
import type { Flow as FlowDeScene } from '../../data/schemas/defs-scenes/effets';
import type { IdDeSorteDEtablissement, IdDeHeros } from '../designations';
import { entrepriseDe, entrepriseDuHeros, niveauACredit, refusDeLaCompetence, refusDesApports } from '../entreprises';
import type { DetteDEntreprise, NiveauACredit } from '../entreprises';
import { cleDuNoeud } from '../../data/schemas/grammaire/lieu';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import { etablissementDe } from '../../engine/factions';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { fromBrass } from '../../engine/money';
import type { ActivityDef } from '../../engine/equipageDEtape';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { bienDuHeros, refusDeBourse } from '../bourseFlow';
import { nomDe } from '../../engine/nom';
import type { EtatDInterlude } from './etat';
import type { CompositionDActivite } from './composition';
import { sortesABatir } from './contacts';
import { herosDe, nomDuHeros } from './etat';
import { modificateursDuGenre } from './tirage';
import { offrePrise } from './offre';
import { refusDuReleve } from './benedictions';

/** L'Effet `developper` sans `target` du Flow de `def` : il développe un établissement de son preneur. */
export function developpementDuPreneur(def: Pick<ActivityDef, 'flow'>): Extract<FlowDeScene, { kind: 'effet' }>['effet'] & { type: 'developper' } | undefined {
  let effet: ReturnType<typeof developpementDuPreneur>;
  if (def.flow) walkFlow(def.flow, (n) => (n.kind === 'effet' && n.effet.type === 'developper' && !n.effet.target ? ((effet = n.effet), 'stop') : undefined));
  return effet;
}

/** L'Activité `def` développe-t-elle l'Entreprise de son preneur (un Effet `developper` sans `target` ni `sorte`) ? ADE3 08 l.5 */
export function developpeLEntreprise(def: Pick<ActivityDef, 'flow'>): boolean {
  const effet = developpementDuPreneur(def);
  return effet !== undefined && !effet.sorte;
}

/** L'établissement que développe l'Activité `def` prise par `heroId` : celui de la `sorte` de son Effet `developper` qu'il
 *  tient dans la ville du groupe (`bienDuHeros`), sinon son Entreprise ; `undefined` : aucun, ou elle n'en développe pas.
 *  PUR. ADE3 08 l.5 ; DSLF 059 l.13 */
export function etablissementADevelopper(s: EtatDInterlude, heroId: string, def: Pick<ActivityDef, 'flow'>): RefDeLieu | undefined {
  const effet = developpementDuPreneur(def);
  return effet && (effet.sorte ? bienDuHeros(s, heroId, effet.sorte.id) : entrepriseDuHeros(s, heroId));
}

/** L'Activité `def` rembourse-t-elle la dette de l'Entreprise de son preneur (op `rembourser`) ? ADE3 07 l.15 */
export function rembourseLaDette(def: Pick<ActivityDef, 'flow'>): boolean {
  let rembourse = false;
  if (def.flow) walkFlow(def.flow, (n) => (n.kind === 'effet' && n.effet.type === 'ops' && n.effet.ops.some((o) => o.op === 'rembourser') ? ((rembourse = true), 'stop') : undefined));
  return rembourse;
}

/** La dette de l'Entreprise du héros `heroId` (`entrepriseDuHeros`) ; `undefined` : il n'en gère aucune, ou elle ne doit
 *  rien. PUR. */
export const detteDuPreneur = (s: EtatDInterlude, heroId: string): DetteDEntreprise | undefined => {
  const ref = entrepriseDuHeros(s, heroId);
  return ref && entrepriseDe(s, ref)?.dette;
};

/** Le niveau à crédit que finance une composition : sa sorte, son coût et son crédit, en sous de cuivre, les créanciers
 *  que suggère la sorte, et l'établissement de l'Entreprise qui se développe. ADE3 06 l.24 ; ADE3 08 l.7 */
export interface NiveauAFinancer extends NiveauACredit { sorte: IdDeSorteDEtablissement; entreprise?: RefDeLieu }

/** Le niveau à crédit (`credit`) que finance la composition `c` de `def` prise par `heroId` : le niveau 1 de la sorte
 *  qu'elle bâtit, ou le niveau suivant de l'Entreprise du preneur qu'elle développe (`entrepriseDuHeros`) ; `undefined`
 *  sans niveau à crédit. PUR. ADE3 06 l.24 ; ADE3 08 l.5-7 */
export function niveauAFinancer(s: EtatDInterlude, heroId: string, def: ActivityDef, c: Pick<CompositionDActivite, 'batiment'>): NiveauAFinancer | undefined {
  const ref = etablissementADevelopper(s, heroId, def);
  const service = ref && etablissementDe(s.worldMap, ref);
  const sorte = service ? service.kind.id : sortesABatir(def).length ? c.batiment : undefined;
  const entree = sorte === undefined ? undefined : entreeDe('lieuxServices', sorte, catalogueDu(s));
  const niveau = entree && niveauACredit(entree, niveauQuiSuit(service ?? {}, entree.niveaux));
  return niveau && { ...niveau, sorte: entree.id, ...(ref ? { entreprise: ref } : {}) };
}

/** Les apports de la composition `c`, en sous de cuivre, par héros : ceux de ses associés et celui du preneur `heroId`,
 *  nul s'il n'en règle pas ; chacun est investisseur de l'Entreprise. ADE3 06 l.22, l.24 ; ADE3 12 l.19 */
export const apportsDeLaComposition = (heroId: string, c: Pick<CompositionDActivite, 'apports'>): Record<IdDeHeros, number> =>
  ({ ...c.apports, [heroId]: c.apports?.[heroId] ?? 0 });

/** La Compétence que la composition `c` choisit pour l'atelier de l'Entreprise qu'elle fonde. ADE3 11 l.19 */
export function competenceDeLaComposition(c: Pick<CompositionDActivite, 'competence'>): RefDesignee | undefined {
  if (c.competence === undefined) return undefined;
  const { id, spec } = parseRefKey(c.competence);
  return spec ? { id, spec } : { id };
}

/** Refus de financer le niveau à crédit que finance la composition `c` de `def` prise par `heroId` (`niveauAFinancer`) :
 *  un associé qui gère une autre Entreprise ; un apport que la bourse de son héros ne couvre pas ; des apports au-delà du
 *  coût ; puis, la composition conclue, des apports sous l'apport minimal et un créancier à choisir parmi ceux de la sorte
 *  quand ils ne couvrent pas le coût, et la Compétence de l'atelier qu'il ouvre (`refusDeLaCompetence`). Sans niveau à
 *  crédit, aucun. ADE3 06 l.22, l.24 ; ADE3 08 l.7 ; ADE3 11 l.19 */
export function refusDuFinancement(s: EtatDInterlude, heroId: string, def: ActivityDef, c: CompositionDActivite, conclue: boolean): RaisonDuRefus | null {
  const niveau = niveauAFinancer(s, heroId, def, c);
  if (!niveau) return null;
  const apports = apportsDeLaComposition(heroId, c);
  const sienne = niveau.entreprise && cleDuNoeud(niveau.entreprise);
  for (const [id, n] of Object.entries(apports)) {
    const h = herosDe(s, id);
    if (!h) return { motif: 'herosAbsentDuGroupe' };
    const geree = entrepriseDuHeros(s, id);
    if (geree && cleDuNoeud(geree) !== sienne) return { motif: 'dejaInvestisseur', qui: nomDe(h) };
    const bourse = refusDeBourse(h, fromBrass(n), (qui, cout) => ({ motif: 'apportHorsBourse', qui, cout }));
    if (bourse) return bourse;
  }
  // ADE3 09 l.51
  const somme = Object.values(apports).reduce((x, n) => x + n, 0);
  if (niveau.entreprise && somme < niveau.cout && modificateursDuGenre(s, heroId, 'financementInterdit').length) return { motif: 'financementInterdit' };
  return refusDesApports(niveau, somme, c.creancier, conclue)
    ?? refusDeLaCompetence(niveau, competenceDeLaComposition(c), catalogueDu(s), conclue);
}

/** Refus de développer l'Entreprise du preneur `heroId` : il n'en gère aucune, sa dette court sans que l'offre de la
 *  période qu'il prend l'en dispense (`malgreLaDette`), puis le refus de développer son établissement
 *  (`refusDeDevelopper`), son financement (`refusDuFinancement`) et la Source que le niveau relève au choix
 *  (`refusDuReleve`). ADE3 06 l.46 ; ADE3 08 l.5-9 ; ADE3 09 l.103 */
export function refusDeDevelopperLEntreprise(s: EtatDInterlude, heroId: string, def: ActivityDef, c: CompositionDActivite, conclue: boolean): RaisonDuRefus | null {
  const ref = entrepriseDuHeros(s, heroId);
  if (!ref) return { motif: 'sansEntreprise', qui: nomDuHeros(s, heroId) };
  if (entrepriseDe(s, ref)?.dette && !offrePrise(s, heroId, def.id)?.malgreLaDette) return { motif: 'detteEnCours' };
  return refusDeDevelopper(s, ref) ?? refusDuFinancement(s, heroId, def, c, conclue) ?? refusDuReleve(s, ref, c.cibles.sourceId, conclue);
}
