/** Ce que le groupe juge d'un article au rayon d'une échoppe avant de l'acheter : le dressage d'une bête, la fabrication d'un
 *  objet dont le vendeur tait le Défaut. AA 68 l.5 ; LDB 60 l.42 */
import type { Jeu } from './etat';
import { entreeDeFait, faitDeConnaissance, type Applique, type ConnaissanceDObjet, type ObjetTenu } from '../engine/faits';
import { peutTenter, refusPersonneNePeutTenter, type VoieDuTest } from '../engine/skills';
import { testDeRegle } from '../engine/reglesChiffrees';
import { dayIndex } from '../engine/clock';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { catalogEntryOf } from '../engine/articles';
import { dataLabel } from '../data/schemas/dataLabel';
import { idDansLaSequence, monoStep, ouvrirLEtape } from './rollSeam';
import { stepDetail } from './libellesDeJet';
import { garanti } from '../lib/garanti';
import type { CascadeRoll, CascadeStep } from './pendings/cascade';
import { metiersDeLOuvrage } from '../engine/activities';
import { estFaconne } from '../engine/qualities/craftEconomy';
import { traitsDeDressage } from '../engine/possession';
import type { Combatant } from '../engine/types';
import type { Get, Set } from './flowTypes';
import type { IdDArticle } from './designations';
import { membreParId } from './compagnies';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { defautAvoue, ficheDeLArticle, porteursDeLaVisite, type MerchantState } from './etalDuMarchand';
import { MERCHANT_JUGEMENT_KIND } from './genresDuMarchand';
import { joursAvantDeRetenter } from './inspectionDeLEtal';
import { weaponSkillId } from '../engine/modeDeCombat';

/** Ce qui se juge d'un article : le dressage d'une bête ou la facture d'un objet façonné. */
type SujetDuJugement = 'dressage' | 'facture';

/** La règle qui nomme les Tests de chaque jugement. */
const REGLE_DU_JUGEMENT = { dressage: 'juger-le-dressage', facture: 'reperer-un-defaut' } as const satisfies Record<SujetDuJugement, string>;

/** Ce que l'article `id` laisse juger ; `null` : rien. AA 68 l.5 ; LDB 60 l.42 */
export const sujetDuJugement = (id: IdDArticle, cat: Catalogue): SujetDuJugement | null => {
  const t = ficheDeLArticle(id, cat);
  return t ? (estFaconne(t, cat) && regle('marche-defectueux-part', cat) ? 'facture' : null) : catalogEntryOf(id, cat)?.unit?.kind === 'bete' ? 'dressage' : null;
};

/** Les articles au rayon de l'échoppe `m` dont il y a quelque chose à juger. */
export const articlesAJuger = (m: MerchantState, cat: Catalogue): IdDArticle[] =>
  m.stock.filter((l) => l.qty > 0 && sujetDuJugement(l.id, cat)).map((l) => l.id);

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

/** Ce que le groupe a reconnu à l'article `id` de l'échoppe `m`, ses Traits Dressé ou son Défaut ; `null` : il ne l'a pas jugé. */
export function reconnuALArticle(s: Pick<Jeu, 'merchantStocks'>, m: MerchantState, id: IdDArticle, cat: Catalogue): { id: string }[] | null {
  if (s.merchantStocks[m.entityId]?.jugements?.[id] !== 'reconnu') return null;
  if (sujetDuJugement(id, cat) === 'dressage') return dressagesDe(id, cat);
  const defaut = defautAvoue(m, id);
  return defaut === undefined ? [] : [{ id: defaut }];
}

/** Les voies du jugement que `h` porte sur l'article `id` : le Dressage de la bête ; l'Évaluation, le maniement de l'arme et les
 *  Métiers appris qui font l'objet. AA 68 l.5 ; LDB 09 l.200-204 ; LDB 60 l.42 */
function voiesDuJugement(h: Combatant, id: IdDArticle, cat: Catalogue): VoieDuTest[] {
  const t = ficheDeLArticle(id, cat);
  if (!t) {
    const spec = beteDeLArticle(id, cat).specialisationDeDressage;
    const { skill } = testDeRegle('juger-le-dressage', 'juger', cat);
    return [{ test: { skill: { ...garanti(skill, 'juger-le-dressage', 'Compétence du jugement'), ...(spec ? { spec } : {}) } } }];
  }
  const voie = (skill: { id: string; spec?: string } | undefined): VoieDuTest[] => (skill ? [{ test: { skill } as VoieDuTest['test'] }] : []);
  const arme = t.categorie === 'melee' || t.categorie === 'distance' ? { id: weaponSkillId(t.categorie), spec: groupeDeLArme(t, cat) } : undefined;
  const admis = metiersDeLOuvrage(t, cat);
  const { skill: metier } = testDeRegle('reperer-un-defaut', 'metier', cat);
  const metiers = h.skills.filter((x) => x.id === metier?.id && x.advances > 0 && (!admis || admis.some((v) => v.metier === x.spec)));
  return [...voie(testDeRegle('reperer-un-defaut', 'evaluer', cat).skill), ...voie(arme), ...metiers.flatMap((x) => voie({ id: x.id, spec: x.spec }))];
}

/** Le Test nommé par la règle de ce que l'article `id` laisse juger. */
const testDuJugement = (id: IdDArticle, cat: Catalogue) =>
  (ficheDeLArticle(id, cat) ? testDeRegle('reperer-un-defaut', 'evaluer', cat) : testDeRegle('juger-le-dressage', 'juger', cat));

/** Refus de juger l'article `id` au rayon de `m` : jugé, manqué trop récemment (règle maison
 *  `marche-evaluation-delai-jours`), ou personne ne peut le tenter ; `null` sinon. AA 68 l.5 ; LDB 09 l.30 */
export function refusDeJuger(s: Jeu, m: MerchantState, id: IdDArticle, cat: Catalogue): RaisonDuRefus | null {
  const objet = dataLabel(garanti(catalogEntryOf(id, cat), id, 'article du rayon').label);
  const deja = s.merchantStocks[m.entityId]?.jugements?.[id];
  if (deja === 'reconnu') return { motif: ficheDeLArticle(id, cat) ? 'factureJugee' : 'dressageJuge', objet };
  const jours = joursAvantDeRetenter({ appraiseTriedDay: deja }, dayIndex(s.gameTime), cat);
  if (jours > 0) return { motif: 'evaluationARetenter', objet, jours };
  const porteurs = porteursDeLaVisite(s, m);
  if (porteurs.some((h) => voiesDuJugement(h, id, cat).some(({ test }) => peutTenter(h, test, cat)))) return null;
  const [voie] = porteurs.flatMap((h) => voiesDuJugement(h, id, cat));
  return refusPersonneNePeutTenter({ skill: voie?.test.skill ?? testDuJugement(id, cat).skill });
}

/** Ouvre le Test que la compagnie de la visite tente sur l'article `id` du rayon. AA 68 l.5 ; LDB 60 l.42 ; LDB 12 l.187-200 */
export function jugerLArticle(get: Get, set: Set, id: IdDArticle): void {
  const s = get(), cat = s.catalogue;
  const m = garanti(s.merchant, 'marchand', 'échoppe ouverte');
  const { label, difficulty } = testDuJugement(id, cat);
  const titre = stepDetail(dataLabel(label), dataLabel(garanti(catalogEntryOf(id, cat), id, 'article du rayon').label));
  const step = monoStep({
    id: idDansLaSequence(get, MERCHANT_JUGEMENT_KIND, 'test'), kind: MERCHANT_JUGEMENT_KIND, label: titre,
    groupe: { membres: porteursDeLaVisite(s, m) }, test: (h) => voiesDuJugement(h, id, cat), difficulty,
    stake: derivedStake({ kind: 'regle', id: REGLE_DU_JUGEMENT[garanti(sujetDuJugement(id, cat), id, 'article à juger')] }, cat), meta: { articleId: id, entityId: m.entityId },
  }, cat);
  ouvrirLEtape(get, set, garanti(step, id, 'étape de l’article jugé (`refusDeJuger`)'), titre);
}

/** Le Défaut que le vendeur de l'échoppe `entityId` taisait de l'article `id` est reconnu : son prix le compte. LDB 60 l.42 */
function avouerLeDefaut(set: Set, entityId: string, id: IdDArticle): void {
  type Ligne = MerchantState['stock'][number];
  const avouee = ({ defautTu, ...l }: Ligne): Ligne => (l.id === id && defautTu !== undefined ? { ...l, defaut: defautTu } : { ...l, ...(defautTu === undefined ? {} : { defautTu }) });
  set(({ merchant, merchantStocks }) => ({
    merchantStocks: { ...merchantStocks, [entityId]: { ...merchantStocks[entityId], stock: merchantStocks[entityId].stock.map(avouee) } },
    ...(merchant?.entityId === entityId ? { merchant: { ...merchant, stock: merchant.stock.map(avouee) } } : {}),
  }));
}

/** L'application du jugement `step` : ce qui est reconnu, ou le jour du Test manqué. AA 68 l.5 ; LDB 60 l.42 ; LDB 12 l.94 */
export function acquitterLeJugement(get: Get, set: Set, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const id = garanti(step.meta?.articleId, step.id, 'article jugé'), echoppe = garanti(step.meta?.entityId, step.id, 'échoppe de la visite');
  const { success, sl } = step.result;
  if (!success && sl >= 0) return [];
  set((s) => ({ merchantStocks: { ...s.merchantStocks, [echoppe]: { ...s.merchantStocks[echoppe], jugements: { ...s.merchantStocks[echoppe]?.jugements, [id]: success ? 'reconnu' as const : dayIndex(s.gameTime) } } } }));
  if (!success) return [];
  avouerLeDefaut(set, echoppe, id);
  const qui = garanti(step.actorId ? membreParId(get(), step.actorId) : undefined, step.actorId, 'jeteur de l’article jugé');
  const objet: ObjetTenu = { id, nom: dataLabel(garanti(catalogEntryOf(id, cat), id, 'article jugé').label) };
  const reconnu = reconnuALArticle(get(), garanti(get().merchant, echoppe, 'échoppe ouverte'), id, cat) ?? [];
  const appris: ConnaissanceDObjet = ficheDeLArticle(id, cat) ? { issue: 'factureJugee', valeur: 1, defauts: reconnu } : { issue: 'dressageJuge', valeur: 1, dressages: reconnu };
  return [entreeDeFait(qui, faitDeConnaissance(qui, objet, appris))];
}
