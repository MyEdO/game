/**
 * Les PETITS PRODIGES d'un sorcier (`petits-prodiges.json`) : ceux qu'il apprend avec ses Sorts, ceux que sa réserve de Focalisation lui
 * ouvre, et leur prix, pris à cette réserve. ADE3 79 l.7-15
 */
import { collectionDuCatalogue, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { effectiveChar } from './characteristics';
import { jusquAuDebutDuProchainTourDe } from './duration';
import type { GesteOffertPorte } from './gesteOffert';
import { domainesDuLancement, domainesPratiques } from './grimoire';
import { politiqueDIncantation } from './politiqueDIncantation';
import type { Combatant } from './types';
import type { RaisonDuRefus } from './raisonsDuRefus';

/** Un petit prodige du catalogue. ADE3 79 */
export type PetitProdige = EntreeDuDataset<'petitsProdiges'>;

/** La clé d'imputation (`freeAttacksThisRound`) du petit prodige du Round. ADE3 79 l.9 */
const PETIT_PRODIGE = 'petit-prodige';

/** Le nombre de Sorts d'un Domaine qui en ouvre le premier, le deuxième et le troisième petit prodige. ADE3 79 l.13 */
const SORTS_PAR_PRODIGE = [1, 3, 6] as const;

/** La réserve de Focalisation de `c` paie-t-elle des petits prodiges : celle d'un Vent, que son NI consomme ? ADE3 79 l.7 ; VDM 10 l.131 */
const reserveAuxProdiges = (cat: Catalogue): boolean => politiqueDIncantation('reserve', cat) === 'parVentAuNi';

/** Ce que `c` peut encore apprendre de petits prodiges, par Domaine qu'il pratique : ceux qu'il ignore, et combien il en choisit.
 *  ADE3 79 l.13-15 */
export function prodigesAApprendre(c: Combatant, cat: Catalogue): { domaine: string; places: number; offerts: PetitProdige[] }[] {
  if (!reserveAuxProdiges(cat)) return [];
  const tous = collectionDuCatalogue('petitsProdiges', cat);
  return domainesPratiques(c, cat).flatMap((domaine) => {
    const sorts = (c.spells ?? []).filter((id) => domainesDuLancement(c, { id }, cat).includes(domaine)).length;
    const duDomaine = tous.filter((p) => p.domain.id === domaine), offerts = duDomaine.filter((p) => !c.prodiges?.includes(p.id));
    const places = Math.min(offerts.length, SORTS_PAR_PRODIGE.filter((n) => sorts >= n).length - (duDomaine.length - offerts.length));
    return places > 0 ? [{ domaine, places, offerts }] : [];
  });
}

/** `c` apprend le petit prodige `id`, qu'une place lui ouvre ; rend si c'est fait. ADE3 79 l.13 */
export function apprendreLeProdige(c: Combatant, id: string, cat: Catalogue): boolean {
  if (!prodigesAApprendre(c, cat).some(({ offerts }) => offerts.some((p) => p.id === id))) return false;
  c.prodiges = [...(c.prodiges ?? []), id];
  return true;
}

/** Les petits prodiges que connaît `c`, du Domaine de sa réserve de Focalisation. ADE3 79 l.7 */
const prodigesDeLaReserve = (c: Combatant, cat: Catalogue): PetitProdige[] =>
  (c.prodiges?.length && c.focus && reserveAuxProdiges(cat) ? collectionDuCatalogue('petitsProdiges', cat).filter((p) => p.domain.id === c.focus?.domaine && c.prodiges?.includes(p.id)) : []);

/** Pourquoi `c` ne peut pas payer un petit prodige de `dr` DR : il en a joué un ce Round, ou sa réserve est trop courte. ADE3 79 l.7-9 */
export const refusDuProdige = (c: Combatant, dr: number): RaisonDuRefus | null =>
  (c.freeAttacksThisRound?.[PETIT_PRODIGE] ? { motif: 'prodigeDuRoundJoue' } : (c.focus?.dr ?? 0) < dr ? { motif: 'reserveDeFocalisationCourte', n: dr, stock: c.focus?.dr ?? 0 } : null);

/** Prend `dr` DR à la réserve de Focalisation de `c`, pour son petit prodige du Round. ADE3 79 l.7-9 */
export function payerLeProdige(c: Combatant, dr: number): void {
  if (c.focus) c.focus = { ...c.focus, dr: c.focus.dr - dr };
  c.freeAttacksThisRound = { ...c.freeAttacksThisRound, [PETIT_PRODIGE]: 1 };
}

/** `c` a-t-il payé un petit prodige ce Round : sa réserve ne perd rien à ce Tour. ADE3 79 l.7 */
export const aPayeUnProdige = (c: Combatant): boolean => !!c.freeAttacksThisRound?.[PETIT_PRODIGE];

/** Les gestes des petits prodiges de `c`, à leur prix, ce qu'ils posent tenant jusqu'à son prochain Tour. ADE3 79 l.9 ; ADE3 80 l.7 */
export const gestesDesProdiges = (c: Combatant, cat: Catalogue): GesteOffertPorte[] => prodigesDeLaReserve(c, cat).flatMap(({ id, label, geste }): GesteOffertPorte[] => {
  if (!geste) return [];
  const { dr, viseUnFeu, ...offert } = geste;
  const gesteOffert = { ...offert, ...(viseUnFeu ? { viseUneFlamme: { rangeM: effectiveChar(c, 'force-mentale', cat), max: Infinity, duDecor: true as const } } : {}) };
  return [{ id: `petitsProdiges/${id}`, ref: { category: 'petitsProdiges', id }, effet: { label, source: { kind: 'petitProdige', id }, bonus: 0, duration: jusquAuDebutDuProchainTourDe(c.id), gesteOffert: { ...gesteOffert, prix: dr } } }];
});

/** Le petit prodige dont `c` peut payer la réponse à la Blessure critique qu'il reçoit. ADE3 84 l.11 */
export const reponseAuCritique = (c: Combatant, cat: Catalogue): (PetitProdige & { reponse: NonNullable<PetitProdige['reponse']> }) | undefined =>
  prodigesDeLaReserve(c, cat).flatMap((p) => (p.reponse && !refusDuProdige(c, p.reponse) ? [{ ...p, reponse: p.reponse }] : []))[0];

/** Les petits prodiges de `c` que l'événement déclenche, tant qu'il peut en payer un. ADE3 79 l.9 ; ADE3 80 l.11 */
export const prodigesDeclenches = (c: Combatant, cat: Catalogue): PetitProdige[] =>
  (refusDuProdige(c, 1) ? [] : prodigesDeLaReserve(c, cat).filter((p) => p.effects));
