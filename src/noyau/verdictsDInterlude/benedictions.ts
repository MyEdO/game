import { lieuDuGroupe } from '../worldMap';
import type { PlaceService } from '../worldMap';
import { etablissementsBatis, laisseLaBenediction, litLaBenediction, structuresVacantes } from '../../engine/croissances';
import { etablissementsARejoindre } from '../adhesions';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../../engine/catalogueDu';
import { walkFlow } from '../../engine/flowCore';
import type { IdDeSorteDEtablissement, IdDeDieu } from '../designations';
import { sourcesARelever } from '../entreprises';
import type { IdDeSource } from '../entreprises';
import { cleDuNoeud } from '../../data/schemas/grammaire/lieu';
import type { RefDeLieu } from '../../data/schemas/grammaire/lieu';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import type { ActivityDef } from '../../engine/equipageDEtape';
import type { Id } from '../../data/schemas/grammaire/ref';
import { conditionCtxDe } from '../bourseFlow';
import type { EtatDInterlude } from './etat';
import type { CompositionDActivite } from './composition';
import type { ChoixDuFlow } from './cibles';

/** Refus de la Source `sourceId` que relève au choix le niveau suivant de l'Entreprise de l'établissement `ref` : à choisir
 *  (`conclue`) parmi ses Sources à ce niveau (`sourcesARelever`) quand il en relève une. ADE3 06 l.46 */
export function refusDuReleve(s: EtatDInterlude, ref: RefDeLieu, sourceId: IdDeSource | undefined, conclue: boolean): RaisonDuRefus | null {
  const aRelever = sourcesARelever(s, ref);
  if (!aRelever || (sourceId === undefined && !conclue)) return null;
  return aRelever.sources.some((x) => x.id === sourceId) ? null : { motif: 'choixAFaire', choix: 'sourceARelever' };
}

/** Refus de la divinité et de la Bénédiction que choisit la composition `c` pour la structure qu'elle bâtit, quand sa
 *  sorte la lit (`litLaBenediction`) : à choisir (`conclue`), la divinité parmi celles qui en donnent
 *  (`divinitesABatir`), puis la Bénédiction parmi les siennes (`benedictionsABatir`). Lustria 86 l.82 ; #6733 */
export function refusDeLaBenediction(s: EtatDInterlude, c: CompositionDActivite, conclue: boolean): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  if (c.batiment === undefined || !litLaBenediction(c.batiment, cat)) return null;
  if (c.dieu === undefined) return conclue ? { motif: 'choixAFaire', choix: 'dieu' } : null;
  if (!divinitesABatir(cat).some((id) => id === c.dieu)) return { motif: 'choixAFaire', choix: 'dieu' };
  if (c.benediction === undefined) return conclue ? { motif: 'choixAFaire', choix: 'benediction' } : null;
  return benedictionsABatir(cat, c.dieu).some((id) => id === c.benediction) ? null : { motif: 'choixAFaire', choix: 'benediction' };
}

/** Les divinités que choisit la composition d'une structure qui lit la Bénédiction : celles qui en donnent
 *  (`gods.json › blessings`) sans les laisser au choix du fidèle (`prieresAuChoix`). #6733 ; LDB 36 l.9, LDB 37 l.17, LDB 38 l.9 ; LDB 41 l.5 ; ADE3 53 l.11-13 */
export const divinitesABatir = (cat: Catalogue): Id<'god'>[] => collectionDuCatalogue('gods', cat).filter((g) => g.blessings.length > 0 && !g.prieresAuChoix).map((g) => g.id);

/** Les Bénédictions de la divinité `dieu` que choisit la composition d'une structure qui la lit (`gods.json › blessings`).
 *  Lustria 86 l.82 ; #6733 ; LDB 41 l.5 */
export const benedictionsABatir = (cat: Catalogue, dieu: IdDeDieu | undefined): Id<'spell'>[] =>
  (dieu === undefined ? [] : entreeDe('gods', dieu, cat)?.blessings ?? []);

/** L'Activité `def` laisse-t-elle un sort à l'établissement que choisit sa composition (`laisseLaBenediction`) ?
 *  Lustria 88 l.27 */
export function laisseLaBenedictionALEtablissement(def: Pick<ActivityDef, 'flow'>): boolean {
  let laisse = false;
  if (def.flow) walkFlow(def.flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'ops' && n.effet.ops.some(laisseLaBenediction)) laisse = true; });
  return laisse;
}

/** Les établissements bâtis en fonction du lieu du groupe dont la sorte lit la Bénédiction qu'ils portent (`litLaBenediction`), que
 *  choisit la composition d'une Activité qui la lit (`laisseLaBenedictionALEtablissement`). Lustria 88 l.27 */
export function etablissementsBenis(s: EtatDInterlude): PlaceService[] {
  const ici = lieuDuGroupe(s);
  const monde = conditionCtxDe(s).monde;
  if (!ici || !monde) return [];
  const vacants = structuresVacantes(ici, monde);
  return etablissementsBatis(ici, (ici.services ?? []).map((sv) => sv.kind.id), monde.cat).filter((sv) => sv.benediction && litLaBenediction(sv.kind.id, monde.cat) && !vacants.has(sv.id));
}

/** La sorte d'établissement que l'Activité `def` fait rejoindre à son preneur (op `adherer`). DSLF 061 l.11 */
export function sorteARejoindre(def: Pick<ActivityDef, 'flow'>): IdDeSorteDEtablissement | undefined {
  let sorte: IdDeSorteDEtablissement | undefined;
  if (def.flow) walkFlow(def.flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'ops') for (const o of n.effet.ops) if (o.op === 'adherer') sorte = o.sorte.id; });
  return sorte;
}

/** L'Activité `def` vise-t-elle un établissement au choix de sa composition ? Lustria 88 l.27 ; DSLF 061 l.11 */
export function viseUnEtablissement(def: Pick<ActivityDef, 'flow'>): boolean {
  return laisseLaBenedictionALEtablissement(def) || sorteARejoindre(def) !== undefined;
}

/** Un établissement que vise une Activité, son nœud, et la clé qui le choisit (`cleDuNoeud`). */
export interface EtablissementVise { ref: RefDeLieu; service: PlaceService }

/** Les établissements que l'Activité `def` prise par `heroId` peut viser : ceux de la ville qu'elle lui fait rejoindre
 *  (`etablissementsARejoindre`), ou ceux du lieu dont elle laisse la Bénédiction (`etablissementsBenis`). Lustria 88 l.27 ;
 *  DSLF 061 l.11 */
export function etablissementsAViser(s: EtatDInterlude, heroId: string, def: Pick<ActivityDef, 'flow'>): EtablissementVise[] {
  const sorte = sorteARejoindre(def);
  if (sorte !== undefined) return etablissementsARejoindre(s, heroId, sorte);
  const ici = lieuDuGroupe(s);
  return ici && laisseLaBenedictionALEtablissement(def) ? etablissementsBenis(s).map((service) => ({ ref: { lieu: ici.id, etablissement: service.id }, service })) : [];
}

/** L'établissement que vise la composition `c` de `def` : celui qu'elle choisit, sinon le seul que l'Activité peut viser
 *  (`etablissementsAViser`). Lustria 88 l.27 ; DSLF 061 l.11 */
export function etablissementDeLaComposition(s: EtatDInterlude, heroId: string, def: Pick<ActivityDef, 'flow'>, c: Pick<CompositionDActivite, 'etablissement'>): EtablissementVise | undefined {
  const vises = etablissementsAViser(s, heroId, def);
  return c.etablissement === undefined ? (vises.length === 1 ? vises[0] : undefined) : vises.find(({ ref }) => cleDuNoeud(ref) === c.etablissement);
}

/** La Bénédiction de la composition `c` de `def` et sa divinité : celles qu'elle choisit pour la structure qu'elle bâtit,
 *  sinon celles de l'établissement qu'elle vise quand l'Activité lui laisse un sort. Lustria 86 l.82 ; Lustria 88 l.27 ;
 *  #6733 */
export function benedictionDeLaComposition(s: EtatDInterlude, heroId: string, def: Pick<ActivityDef, 'flow'>, c: CompositionDActivite): Pick<ChoixDuFlow, 'benediction' | 'dieu'> {
  if (c.benediction !== undefined) {
    const dieu = divinitesABatir(catalogueDu(s)).find((id) => id === c.dieu);
    const benediction = benedictionsABatir(catalogueDu(s), dieu).find((id) => id === c.benediction);
    return dieu && benediction ? { benediction, dieu } : {};
  }
  const sv = laisseLaBenedictionALEtablissement(def) ? etablissementDeLaComposition(s, heroId, def, c)?.service : undefined;
  return sv?.benediction ? { benediction: sv.benediction.id, ...(sv.dieu ? { dieu: sv.dieu.id } : {}) } : {};
}
