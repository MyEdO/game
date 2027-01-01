/**
 * CE QUE LE GROUPE SAIT D'UN OBJET (MyEdO/game#7305) : seul écrivain d'`identified`, de `particularitesTues`, de `nomTu`, de
 * `suspectedQualities` et de `QualityInstance.tue`. ADE II 21 l.41-52 ; ACE 93 l.27-42 ; LDB 10 l.334 ; LDB 59 l.41
 */
import type { Combatant, ItemInstance, QualityInstance } from '../types';
import type { CibleEnVue } from '../ruleRefs';
import type { ConnaissanceDObjet } from '../faits';
import type { TrappingData } from '../../data/schemas/trappings.types';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { avecLaQualite, qualitesImprimees } from '../../data/schemas/catalogue/objets';
import { garanti } from '../../lib/garanti';
import { niveauDuTalent } from '../talentsPossedes';

/** L'objet dont ce module écrit le savoir. */
type Connu = Pick<ItemInstance, 'identified' | 'particularitesTues' | 'nomTu' | 'label' | 'suspectedQualities' | 'qualities' | 'artefact'>;

/** Reste-t-il à apprendre de l'objet `o`, autant que le groupe le sache ? */
export const resteAApprendre = (o: Pick<ItemInstance, 'identified' | 'particularitesTues'>): boolean => o.identified === false || !!o.particularitesTues;

/** Les Qualités de `o` que le groupe connaît. */
export const qualitesSues = (o: { qualities: readonly QualityInstance[] }): QualityInstance[] => o.qualities.filter((q) => !q.tue);

/** L'objet `it` tel que le groupe le connaît : sans les Qualités qu'il ignore. */
export const telQueSu = <T extends { qualities: QualityInstance[] }>(it: T): T => (it.qualities.some((q) => q.tue) ? { ...it, qualities: qualitesSues(it) } : it);

type FicheDeQualite = ReturnType<typeof ficheDe>;
const ficheDe = (q: Pick<QualityInstance, 'id'>, cat: Catalogue) => entreeDe('qualities', q.id, cat);

const estParticularite = (fiche: FicheDeQualite): boolean => fiche?.subType === 'particularite';

/** La Qualité est-elle de la magie, une rune ou une Particularité d'artefact ; jamais celle d'un objet ordinaire (`propreA`). VDM 76 l.66 */
const estDArtefact = (fiche: FicheDeQualite): boolean => (estParticularite(fiche) && !fiche?.propreA) || !!fiche?.rune || !!fiche?.capabilities?.objetMagique;

/** La Qualité `q` posée sur un objet non identifié : tue, sauf d'un aspect que la magie ne donne pas. ADE II 21 l.41, l.165 */
export function poseeSurLInconnu(q: QualityInstance, cat: Catalogue): QualityInstance {
  const fiche = ficheDe(q, cat);
  return fiche?.aspect && !estDArtefact(fiche) ? q : { ...q, tue: true };
}

/** `it` né avec les Particularités `ids` de son genre (`propreA`) : celles qui se voient sont sues, les autres tues. VDM 76 l.83-95 */
export function avecSesParticularites<T extends Partial<Pick<ItemInstance, 'qualities' | 'identified'>>>(it: T, ids: readonly string[], cat: Catalogue): T {
  if (!ids.length) return it;
  const qualities = ids.reduce<QualityInstance[]>((lues, id) => avecLaQualite(lues, poseeSurLInconnu({ id }, cat), cat), it.qualities ?? []);
  return { ...it, qualities, ...(it.identified !== false && qualities.some((q) => q.tue) ? { particularitesTues: true } : {}) };
}

/** Le nom que porte un objet de fiche `fiche` tant qu'il n'est pas identifié, quand il tait le sien : celui de son genre d'artefact. ADE II 21 l.25-36, l.41 */
export const nomDeLInconnu = (fiche: Pick<TrappingData, 'artefact'> | undefined, cat: Catalogue): string | undefined =>
  fiche?.artefact && garanti(entreeDe('artefacts', fiche.artefact.id, cat)?.nomInconnu, fiche.artefact.id, 'nom avant identification d’un genre d’artefact');

/** L'objet `it`, de fiche `fiche`, n'est pas identifié : ses Qualités sont tues, hors celles qui se voient et celles qu'imprime la fiche
 *  d'un objet ordinaire ; le nom d'un artefact du catalogue se tait (`nomDeLInconnu`). ADE II 21 l.41 */
export function rendreInconnu(it: Connu, fiche: TrappingData | undefined, cat: Catalogue): void {
  it.identified = false;
  const imprimees = fiche && !fiche.artefact ? qualitesImprimees(fiche) : new Set<string>();
  it.qualities = it.qualities.map((q) => (imprimees.has(q.id) && !estDArtefact(ficheDe(q, cat)) ? q : poseeSurLInconnu(q, cat)));
  const nom = nomDeLInconnu(fiche, cat);
  if (nom === undefined) return;
  it.nomTu = it.label;
  it.label = nom;
}

/** L'instance `q`, connue. */
const sansSecret = (q: QualityInstance): QualityInstance => {
  const sue = { ...q };
  delete sue.tue;
  return sue;
};

/** Le groupe apprend chaque Qualité de `it` que `retenue` garde ; rend celles qu'il ignorait. */
export function apprendreLesQualites(it: Pick<ItemInstance, 'qualities'>, retenue: (q: QualityInstance) => boolean): QualityInstance[] {
  const apprises = it.qualities.filter((q) => q.tue && retenue(q));
  if (apprises.length) it.qualities = it.qualities.map((q) => (apprises.includes(q) ? sansSecret(q) : q));
  return apprises.map(sansSecret);
}

/** Le groupe apprend le nom de `it`. */
function nommer(it: Connu): void {
  if (it.nomTu !== undefined) it.label = it.nomTu;
  delete it.nomTu;
}

/** L'objet `it` révélé : le groupe en sait tout, ses soupçons tombent. #4880 */
export function revelerLObjet(it: Connu): void {
  delete it.identified;
  delete it.particularitesTues;
  delete it.suspectedQualities;
  nommer(it);
  apprendreLesQualites(it, () => true);
}

/** Le groupe apprend tout de `it`, sa magie comprise s'il en porte : ce qu'il en dit. ADE II 21 l.45-46 ; ACE 93 l.35-36 */
export function toutApprendre(it: ItemInstance, cat: Catalogue): Extract<ConnaissanceDObjet, { issue: 'identifiee' }> {
  revelerLObjet(it);
  if (!porteUneAura(it, cat)) return { issue: 'identifiee', valeur: 1 };
  it.magicKnown = true;
  return { issue: 'identifiee', valeur: 1, magie: true };
}

/** La Particularité `id` est-elle évidente pour `c` : elle se voit de tous (`aspect`), ou de qui a le Talent qui la voit
 *  (`vuParLeTalent`). ADE II 21 l.47-52, l.159-160, l.171 */
export function estEvidente(id: string, c: Combatant, cat: Catalogue): boolean {
  const q = entreeDe('qualities', id, cat);
  return !!q?.aspect || (!!q?.capabilities?.vuParLeTalent && niveauDuTalent(c, q.capabilities.vuParLeTalent.id, cat) > 0);
}

/** `c` reconnaît-il `it` à la vue, par le Talent qui identifie une de ses Qualités (`identifieeParLeTalent`) ? VDM 77 l.24 */
export const reconnueParLeTalent = (it: Pick<ItemInstance, 'qualities'>, c: Combatant, cat: Catalogue): boolean =>
  it.qualities.some((q) => { const talent = ficheDe(q, cat)?.capabilities?.identifieeParLeTalent; return !!talent && niveauDuTalent(c, talent.id, cat) > 0; });

/** La Qualité `q` de `it` est-elle une de ses Particularités, la Fabrication d'un objet magique comprise ? ADE II 21 l.170, l.254 */
const estUneDesSiennes = (it: Connu, q: QualityInstance, cat: Catalogue): boolean => {
  const fiche = ficheDe(q, cat);
  return estParticularite(fiche) || (fiche?.subType === 'objet' && !estDArtefact(fiche) && porteUneAura(it, cat));
};

/** Le groupe soupçonne à tort `it` des Particularités `ids`. ADE II 21 l.51-52 */
export function soupconner(it: Connu, ids: readonly string[]): void {
  if (ids.length) it.suspectedQualities = [...new Set([...(it.suspectedQualities ?? []), ...ids])];
}

/** `c` reconnaît les Particularités évidentes de `it`, et les rend. ADE II 21 l.49-52 */
export const reconnaitreLesEvidentes = (it: Connu, c: Combatant, cat: Catalogue): QualityInstance[] =>
  apprendreLesQualites(it, (q) => estParticularite(ficheDe(q, cat)) && estEvidente(q.id, c, cat));

/** `c` identifie `it` : son nom et ses Qualités, hors les Particularités cachées que `percee` ne garde pas ; rend les Particularités
 *  apprises. ADE II 21 l.47-48 ; ACE 93 l.37-38 */
export function identifierLObjet(it: Connu, c: Combatant, cat: Catalogue, percee: (q: QualityInstance, rang: number) => boolean = () => false): QualityInstance[] {
  const cachees = it.qualities.filter((q) => q.tue && estUneDesSiennes(it, q, cat) && !estEvidente(q.id, c, cat));
  delete it.identified;
  it.particularitesTues = true;
  nommer(it);
  return apprendreLesQualites(it, (q) => !cachees.includes(q) || percee(q, cachees.indexOf(q))).filter((q) => estUneDesSiennes(it, q, cat));
}

/** Les Particularités qu'éveille un geste ou une circonstance (`magieSi`, `entretien`) : comment activer l'objet. ACE 93 l.37-38 ;
 *  ADE II 21 l.159-172 */
export function estDActivation(q: Pick<QualityInstance, 'id'>, cat: Catalogue): boolean {
  const fiche = ficheDe(q, cat);
  return !!(fiche?.magieSi || fiche?.entretien);
}

/** Une magie réside-t-elle dans l'objet `it` : un artefact, une capacité, une rune ou une Particularité. LDB 10 l.334 */
export const porteUneAura = (it: Pick<ItemInstance, 'artefact' | 'qualities'>, cat: Catalogue): boolean =>
  it.artefact !== undefined || it.qualities.some((q) => estDArtefact(ficheDe(q, cat)));

/** L'Évaluation réussie apprend la Fabrication de `it`, ni sa magie ni ses Particularités ; l'objet ordinaire n'a plus rien à taire.
 *  LDB 59 l.41 ; LDB 60 l.5 ; ADE II 21 l.43 */
export function jaugerLObjet(it: Connu, cat: Catalogue): void {
  apprendreLesQualites(it, (q) => !estDArtefact(ficheDe(q, cat)));
  if (it.identified === false && it.nomTu === undefined && !it.qualities.some((q) => q.tue)) revelerLObjet(it);
}

/** Une Détection d'artefact réussie ne trouve aucune magie en `it` : identifié, il n'a plus rien à taire. LDB 10 l.334 */
export function exclureLaMagie(it: Connu): void {
  if (it.identified !== false) revelerLObjet(it);
}

/** Une Détection d'artefact réussie de `dr` DR dit la magie de `it`, puis une règle spéciale par DR, celle de la fiche d'un artefact
 *  en dernier ; toutes dites, l'objet est révélé. LDB 10 l.334 */
export function detecterLObjet(it: Connu, dr: number, cat: Catalogue): void {
  apprendreLesQualites(it, (q) => { const fiche = ficheDe(q, cat); return !!fiche?.artefacts && Object.keys(fiche.capabilities ?? {}).join() === 'objetMagique'; });
  const tues = it.qualities.filter((q) => q.tue);
  if (dr >= Math.max(1, tues.length + (it.nomTu === undefined ? 0 : 1))) revelerLObjet(it);
  else apprendreLesQualites(it, (q) => tues.indexOf(q) < dr);
}

/** L'objet du catalogue que le groupe reconnaît en `it`, par son id ; `undefined` hors du catalogue, ou tant que son nom est tu. */
export const modeleSu = (it: Pick<ItemInstance, 'trappingId' | 'nomTu'>): string | undefined => (it.nomTu === undefined ? it.trappingId : undefined);

/** La fiche du Compendium qu'ouvre l'objet `it` (`modeleSu`). */
export function renvoiDeLObjet(it: Parameters<typeof modeleSu>[0]): CibleEnVue | undefined {
  const id = modeleSu(it);
  return id === undefined ? undefined : { category: 'trappings', id };
}
