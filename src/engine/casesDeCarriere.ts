/**
 * Cases de carrière (`Combatant.casesDeCarriere`) d'un modèle à passage par cases (`PassageDeNiveau`), cochées au
 * niveau courant de la carrière courante, jamais remises à zéro, jamais au-delà du seuil du niveau (`seuils`).
 * CRB 018 l.19-27 ; CRB 018 l.21-25 ; CRB 045 l.54, l.62 ; CRB 048 l.25, l.45
 */
import type { CasesDuNiveau, Combatant } from './types';
import { modeleDe } from './modeleDeProgression';
import { priceToMoney, toBrass } from './money';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { armesChoisissables, bandesDe, repondAuJoker, type BrancheDeDotation, type ObjetPossede } from '../data/schemas/catalogue/objets';
import { dotationsEchangeables } from '../data/schemas/catalogue/echanges';
import { ligneDuHeros } from '../data/schemas/catalogue/porteurs';
import type { DotationDePossession, ObjetDeCatalogue, TrappingRef } from '../data/schemas/grammaire/reference';

/** Les cases du niveau `niveau` de la carrière `careerId` de `hero` : achats et dotations acquises. */
export function casesDuNiveau(hero: Pick<Combatant, 'casesDeCarriere'>, careerId: string, niveau: number): number {
  const c = hero.casesDeCarriere?.[careerId]?.[niveau];
  return c ? c.achats + c.dotations.length : 0;
}

/** Les cases du niveau courant de `hero`, neuves et à écrire, posées vides si absentes ; `undefined` hors d'un modèle à cases, au-delà du
 *  dernier seuil, ou le seuil du niveau atteint. N'écrit que le champ `casesDeCarriere` de `hero`. CRB 018 l.21-25 ; CRB 048 l.45 */
function casesCourantes(hero: Combatant): CasesDuNiveau | undefined {
  const passage = modeleDe(hero).passage;
  if (passage.type !== 'cases') return undefined;
  const career = hero.career ?? '';
  const niveau = hero.careerLevel ?? 1;
  const seuil = passage.seuils[niveau - 1];
  if (seuil === undefined || casesDuNiveau(hero, career, niveau) >= seuil) return undefined;
  const parNiveau = hero.casesDeCarriere?.[career];
  const { achats, dotations } = parNiveau?.[niveau] ?? { achats: 0, dotations: [] };
  const cases = { achats, dotations: [...dotations] };
  hero.casesDeCarriere = { ...hero.casesDeCarriere, [career]: { ...parNiveau, [niveau]: cases } };
  return cases;
}

/** Coche la case d'une Augmentation ou d'un Talent de carrière acheté, sous le seuil du niveau (`casesCourantes`).
 *  Mute `hero`. CRB 018 l.21-25 ; CRB 048 l.45 */
export function cocherUnAchat(hero: Combatant): void {
  const cases = casesCourantes(hero);
  if (cases) cases.achats += 1;
}

/** La dotation `ref` couvre-t-elle l'objet ou la possession `objet` : son id, l'armure d'une pièce qui
 *  peut l'absorber (`bandesDe`, #4208), une branche d'un « 1 parmi » ou d'un lot, ou un objet du joker
 *  (`repondAuJoker`) ? */
export function couvre(ref: TrappingRef | BrancheDeDotation | ObjetDeCatalogue | DotationDePossession, objet: ObjetPossede, cat: Catalogue = catalogueDuProcessus()): boolean {
  if ('pick' in ref) return ref.of.some((b) => couvre(b, objet, cat));
  if ('lot' in ref) return ref.lot.some((b) => couvre(b, objet, cat));
  if ('wildcard' in ref) return repondAuJoker(ref, objet, cat);
  return 'id' in ref && (ref.id === objet.id || bandesDe(ref.id, cat).some((b) => b.id === objet.id));
}

/** Le premier choix de possessions requises par le niveau courant de `hero` dont il ne porte aucune en état (`couvre`) ;
 *  `undefined` s'il les a toutes, ou sans la règle `possessions-requises`. DPG 20 l.25 */
export const possessionRequiseManquante = (hero: Combatant, cat: Catalogue): readonly string[] | undefined =>
  regleActive('possessions-requises', cat)
    ? ligneDuHeros(hero, hero.career ?? '', cat).find((l) => l.niveau === (hero.careerLevel ?? 1))?.possessionsRequises
      ?.find((choix) => !choix.some((id) => hero.items?.some((i) => !i.destroyed && i.trappingId !== undefined && couvre({ id }, { id: i.trappingId }, cat))))
    : undefined;

/** Les dotations du niveau SUIVANT de la carrière courante de `hero`. */
const dotationsDuNiveauSuivant = (hero: Combatant, cat: Catalogue): readonly TrappingRef[] =>
  ligneDuHeros(hero, hero.career ?? '', cat).find((l) => l.niveau === (hero.careerLevel ?? 1) + 1)?.trappings ?? [];

/** Les armes qu'un joker propose à qui doit en acquérir une. MyEdO/game#7875 */
const ARMES_PROPOSEES = 3;

/** Les objets dont l'acquisition cocherait encore une case à `hero`, une liste par dotation du niveau SUIVANT non cochée : ceux qu'elle nomme, ou, d'une
 *  arme au choix, les moins chères qu'il n'a pas ; aucune hors d'un modèle à cases, ou le seuil du niveau atteint. PUR. CRB 018 l.21-25 ; CRB 048 l.45 */
export function objetsACocher(hero: Combatant, cat: Catalogue): string[][] {
  const { passage } = modeleDe(hero), career = hero.career ?? '', niveau = hero.careerLevel ?? 1;
  if (passage.type !== 'cases' || casesDuNiveau(hero, career, niveau) >= (passage.seuils[niveau - 1] ?? 0)) return [];
  const cochees = hero.casesDeCarriere?.[career]?.[niveau]?.dotations ?? [];
  const objets = (ref: TrappingRef | BrancheDeDotation | ObjetDeCatalogue | DotationDePossession): string[] => {
    if ('pick' in ref) return ref.of.flatMap(objets);
    if ('lot' in ref) return ref.lot.flatMap(objets);
    if ('wildcard' in ref) {
      return ref.wildcard !== 'arme' ? [] : armesChoisissables(cat).filter((a) => couvre(ref, a, cat) && !hero.items?.some((i) => i.trappingId === a.id))
        .map((a) => ({ id: a.id, prix: entreeDe('trappings', a.id, cat)?.price })).flatMap(({ id, prix }) => (prix ? [{ id, sous: toBrass(priceToMoney(prix)) }] : []))
        .sort((a, b) => a.sous - b.sous).slice(0, ARMES_PROPOSEES).map(({ id }) => id);
    }
    return 'id' in ref ? [ref.id] : [];
  };
  return dotationsDuNiveauSuivant(hero, cat).flatMap((ref, i) => {
    const ids = cochees.includes('id' in ref ? ref.id : `#${i}`) ? [] : objets(ref);
    return ids.length ? [ids] : [];
  });
}

/** Coche, une seule fois par dotation, la case de la dotation du niveau SUIVANT de la carrière courante qui couvre
 *  l'objet ou la possession `objet` (`couvre`) ; celles de toutes les dotations qu'elle couvre pour une armure d'une
 *  pièce (`remplace`). Rend vrai si une case est cochée. Mute `hero`. CRB 018 l.25 ; CRB 048 l.45 ; #4208 */
export function cocherLaDotation(hero: Combatant, objet: ObjetPossede | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!objet) return false;
  const dotations = dotationsEchangeables(dotationsDuNiveauSuivant(hero, cat), hero, cat);
  if (!entreeDe('trappings', objet.id, cat)?.remplace) return cocherLaDotationDeRang(hero, dotations.findIndex((r) => couvre(r, objet, cat)), cat);
  return dotations.reduce((cochee, r, i) => (couvre(r, objet, cat) && cocherLaDotationDeRang(hero, i, cat)) || cochee, false);
}

/** Coche la case de la dotation du niveau SUIVANT qui nomme des Contacts de la sorte `sorte`, quand `hero` en a au moins le
 *  nombre qu'elle fixe. Rend vrai si une case est cochée. Mute `hero`. CRB 018 l.25 ; MyEdO/game#7628 */
export function cocherLesContacts(hero: Combatant, sorte: string, cat: Catalogue): boolean {
  const siens = (hero.contacts ?? []).filter((c) => c.sorte === sorte).length;
  return cocherLaDotationDeRang(hero, dotationsDuNiveauSuivant(hero, cat).findIndex((r) =>
    'contact' in r && r.contact?.id === sorte && siens >= (r.count && 'fixed' in r.count ? r.count.fixed : 1)), cat);
}

/** Coche, une seule fois, la case de la dotation de rang `i` du niveau SUIVANT de la carrière courante ; la clé d'une
 *  dotation est son id, ou son rang `#i` pour un choix ou un joker. Rend vrai si une case est cochée. Mute `hero`.
 *  CRB 013 l.15 ; CRB 018 l.25 */
export function cocherLaDotationDeRang(hero: Combatant, i: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  const ref = dotationsDuNiveauSuivant(hero, cat)[i];
  if (!ref) return false;
  const cle = 'id' in ref ? ref.id : `#${i}`;
  const cases = casesCourantes(hero);
  if (!cases || cases.dotations.includes(cle)) return false;
  cases.dotations.push(cle);
  return true;
}
