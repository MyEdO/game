/** Le dressage d'une bête au rayon d'une échoppe : ce que le groupe en sait, et le Test qui le juge. AA 68 l.5 */
import { porteursDeLaVisite, type MerchantState } from './etalDuMarchand';
import { MERCHANT_DRESSAGE_KIND } from './genresDuMarchand';
import { joursAvantDeRetenter } from './inspectionDeLEtal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { stepDetail } from './libellesDeJet';
import type { Jeu } from './etat';
import { entreeDeFait, faitDeConnaissance, type Applique, type ObjetTenu } from '../engine/faits';
import { peutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import { testDeRegle } from '../engine/reglesChiffrees';
import { dayIndex } from '../engine/clock';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { catalogEntryOf } from '../engine/articles';
import { dataLabel } from '../data/schemas/dataLabel';
import { idDansLaSequence, monoStep, ouvrirLEtape } from './rollSeam';
import { garanti } from '../lib/garanti';
import type { CascadeRoll, CascadeStep } from './pendings/cascade';
import { traitsDeDressage } from '../engine/possession';
import type { Get, Set } from './flowTypes';
import type { IdDArticle } from './designations';
import { membreParId } from './compagnies';

/** Les bêtes au rayon de l'échoppe `m`. AA 68 l.5 */
export const betesDuRayon = (m: MerchantState, cat: Catalogue): IdDArticle[] =>
  m.stock.filter((l) => l.qty > 0 && catalogEntryOf(l.id, cat)?.unit?.kind === 'bete').map((l) => l.id);

/** La créature de l'article `id`, une bête du rayon. */
export const beteDeLArticle = (id: IdDArticle, cat: Catalogue) => {
  const bete = garanti(catalogEntryOf(id, cat)?.unit, id, 'bête du rayon');
  return garanti(entreeDe('creatures', bete.id, cat), id, 'fiche de la bête');
};

/** Les Traits Dressé de la bête `id` du rayon : ceux de sa fiche, et ceux que la vente lui a appris (`purchase.dresse`). AA 68 l.5 */
export function dressagesDe(id: IdDArticle, cat: Catalogue): { id: string }[] {
  const { traits, purchase } = beteDeLArticle(id, cat);
  return traitsDeDressage([...new Set([...(traits ?? []).map((x) => x.id), ...(purchase?.dresse ?? [])])], cat).map((id) => ({ id }));
}

/** Les Traits Dressé que le groupe a reconnus à la bête `id` de l'échoppe `m` ; `null` : personne ne les a jugés. AA 68 l.5 */
export const dressagesReconnus = (s: Pick<Jeu, 'merchantStocks'>, m: MerchantState, id: IdDArticle, cat: Catalogue): { id: string }[] | null =>
  (s.merchantStocks[m.entityId]?.dressages?.[id] === 'reconnu' ? dressagesDe(id, cat) : null);

/** Le Test de `juger-le-dressage`, à la Spécialisation de la bête `id`. AA 68 l.5 ; LDB 09 l.200-204 */
function testDuDressage(id: IdDArticle, cat: Catalogue) {
  const spec = beteDeLArticle(id, cat).specialisationDeDressage;
  const test = testDeRegle('juger-le-dressage', 'juger', cat);
  return { ...test, skill: { ...garanti(test.skill, 'juger-le-dressage', 'Compétence du jugement'), ...(spec ? { spec } : {}) } };
}

/** Refus de juger le dressage de la bête `id` au rayon de `m` : reconnu, manqué trop récemment (règle maison
 *  `marche-evaluation-delai-jours`), ou personne ne peut le tenter ; `null` sinon. AA 68 l.5 ; LDB 09 l.30 */
export function refusDeJugerLeDressage(s: Jeu, m: MerchantState, id: IdDArticle, cat: Catalogue): RaisonDuRefus | null {
  const objet = dataLabel(garanti(catalogEntryOf(id, cat), id, 'bête du rayon').label);
  const deja = s.merchantStocks[m.entityId]?.dressages?.[id];
  if (deja === 'reconnu') return { motif: 'dressageJuge', objet };
  const jours = joursAvantDeRetenter({ appraiseTriedDay: deja }, dayIndex(s.gameTime), cat);
  if (jours > 0) return { motif: 'evaluationARetenter', objet, jours };
  const { skill } = testDuDressage(id, cat);
  return porteursDeLaVisite(s, m).some((h) => peutTenter(h, { skill }, cat)) ? null : refusPersonneNePeutTenter({ skill });
}

/** Ouvre le Test de Dressage que la compagnie de la visite tente sur la bête `id` du rayon. AA 68 l.5 ; LDB 12 l.187-200 */
export function jugerLeDressage(get: Get, set: Set, id: IdDArticle): void {
  const s = get(), cat = s.catalogue;
  const m = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const { label, difficulty, skill } = testDuDressage(id, cat);
  const titre = stepDetail(dataLabel(label), dataLabel(garanti(catalogEntryOf(id, cat), id, 'bête du rayon').label));
  const step = monoStep({
    id: idDansLaSequence(get, MERCHANT_DRESSAGE_KIND, 'test'), kind: MERCHANT_DRESSAGE_KIND, label: titre,
    groupe: { membres: porteursDeLaVisite(s, m) }, test: { skill }, difficulty,
    stake: derivedStake({ kind: 'regle', id: 'juger-le-dressage' }, cat), meta: { bete: id, entityId: m.entityId },
  }, cat);
  ouvrirLEtape(get, set, garanti(step, id, 'étape du dressage jugé (`refusDeJugerLeDressage`)'), titre);
}

/** L'application du dressage jugé `step` : reconnu, ou manqué ce jour. AA 68 l.5 ; LDB 12 l.94 */
export function acquitterLeJugement(get: Get, set: Set, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const id = garanti(step.meta?.bete, step.id, 'bête jugée'), echoppe = garanti(step.meta?.entityId, step.id, 'échoppe de la visite');
  const { success, sl } = step.result;
  if (!success && sl >= 0) return [];
  set((s) => ({ merchantStocks: { ...s.merchantStocks, [echoppe]: { ...s.merchantStocks[echoppe], dressages: { ...s.merchantStocks[echoppe]?.dressages, [id]: success ? 'reconnu' as const : dayIndex(s.gameTime) } } } }));
  if (!success) return [];
  const qui = garanti(step.actorId ? membreParId(get(), step.actorId) : undefined, step.actorId, 'jeteur du dressage jugé');
  const bete: ObjetTenu = { id, nom: dataLabel(garanti(catalogEntryOf(id, cat), id, 'bête jugée').label) };
  return [entreeDeFait(qui, faitDeConnaissance(qui, bete, { issue: 'dressageJuge', valeur: 1, dressages: dressagesDe(id, cat) }))];
}
