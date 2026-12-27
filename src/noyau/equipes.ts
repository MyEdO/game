/**
 * LES ÉQUIPES D'UN REPAIRE (MyEdO/game#7728, `docs/plans/2026-12-24-hommes-d-un-gang.md`) : les hommes que le bien d'un héros
 * envoie en ville ou sur les routes commettre leurs méfaits, en compagnies de l'IA (`Compagnie.pilotage.equipe`) : qui en
 * doit une, qui en a de trop, l'aller et le retour de ses hommes, et la part de son chef. DSLF 059 ; DSLF 099 ; DSLF 100
 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Id } from '../data/schemas/grammaire/ref';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { bourseOf } from '../engine/bourse';
import { compteDeLaMarque, marquesActives } from '../engine/croissances';
import { etablissementDe } from '../engine/factions';
import { fromBrass, toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { creditBourse, faitsDuMouvement, payWithAllocation } from './bourseFlow';
import { avecLaCompagnie, effectifDeLaCompagnie, equipesDe, placeDuHeros } from './compagnies';
import type { IdDeCompagnie, IdDeProfil } from './designations';
import { biensTenus, niveauDe } from './developpement';
import { tientSaBourse } from './lieutenants';
import type { Compagnie, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import { demarquer, marquer } from './marques';
import { manquants } from './personnel';

/** L'équipe qu'envoie une sorte de repaire : le poste où elle prend ses hommes, et le profil, le nom et la faction de sa
 *  compagnie ; `enVille` : elle ne quitte pas la ville de son repaire. */
export interface EquipeDeRepaire { poste: string; profil: IdDeProfil; label: string; faction: Id<'faction'>; enVille?: true }

/** La part de sa bourse qu'une équipe remet à son chef à chaque tour, valeur maison. */
const PART_DU_CHEF = 1 / 2;

/** L'équipe que chaque repaire tenu par un héros envoie à ce tour : une de plus tant qu'il en a moins que de niveaux et qu'il
 *  garde au moins autant d'hommes qu'il en donne. PUR. Valeurs maison */
export function equipesAEnvoyer(s: Jeu): { ref: RefDeLieu; equipe: EquipeDeRepaire }[] {
  return biensTenus(s).flatMap(({ ref, service }) => {
    const equipe = s.reglageDuTour?.equipes?.[service.kind.id];
    if (!equipe || equipesDe(s, ref).length >= niveauDe(s, ref)) return [];
    const presents = compteDeLaMarque(marquesActives(service), equipe.poste);
    return presents >= 2 * garanti(s.profilsDeCompagnie[equipe.profil], equipe.profil, 'profil de l’équipe').effectif ? [{ ref, equipe }] : [];
  });
}

/** La compagnie `c` est-elle une équipe de trop : son repaire a disparu, ou il n'a plus le niveau d'en tenir autant. PUR. */
export function equipeDeTrop(s: Jeu, c: Compagnie): boolean {
  const repaire = c.pilotage?.equipe;
  return repaire !== undefined && equipesDe(s, repaire).findIndex((x) => x.id === c.id) >= niveauDe(s, repaire);
}

/** Le lieu du repaire dont la compagnie `c` ne quitte pas la ville (`EquipeDeRepaire.enVille`), ou `undefined`. PUR. DSLF 059 l.5 */
export function attacheDeLEquipe(s: Jeu, c: Compagnie): IdDeLieu | undefined {
  const repaire = c.pilotage?.equipe;
  const sorte = repaire && etablissementDe(s.worldMap, repaire)?.kind.id;
  return sorte && s.reglageDuTour?.equipes?.[sorte]?.enVille ? repaire.lieu : undefined;
}

/** Les membres de la compagnie `id` quittent le poste `poste` du repaire `ref`, dont elle devient une équipe. */
export function partirEnEquipe(get: Get, set: Set, id: IdDeCompagnie, ref: RefDeLieu, poste: string): void {
  demarquer(get, set, ref, { op: 'demarquer', marques: [poste], n: effectifDeLaCompagnie(get(), id).length }, id, Number, undefined);
  set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, pilotage: { ...garanti(c.pilotage, id, 'pilotage de l’équipe'), equipe: { ...ref, poste } } })) }));
}

/** Les hommes vivants de l'équipe `c`, déjà sortie de l'état, reprennent leur poste au repaire, dans la limite de ceux qui y
 *  manquent (`manquants`) ; rend leur nombre. */
export function rentrerAuRepaire(get: Get, set: Set, c: Compagnie): number {
  const equipe = c.pilotage?.equipe;
  if (!equipe) return 0;
  const { poste, ...ref } = equipe;
  const vivants = c.reserve.filter((m) => !m.heros.dead).length;
  const compte = Math.min(vivants, manquants(get(), ref, poste, true));
  if (compte > 0) marquer(get, set, ref, { marque: poste, compte }, Number, undefined);
  return compte;
}

/** Chaque équipe remet à son chef vivant sa part des bourses de ses membres (`PART_DU_CHEF`), hors de qui tient la sienne (`tientSaBourse`), dite au journal. */
export function remettreLesParts(get: Get, set: Set): void {
  for (const { ref, heroId } of biensTenus(get())) {
    const chef = placeDuHeros(get(), heroId)?.heros;
    if (!chef || chef.dead) continue;
    const debits = Object.fromEntries(equipesDe(get(), ref).flatMap(({ id }) => effectifDeLaCompagnie(get(), id)).flatMap((h) => {
      const part = Math.floor(toBrass(bourseOf(h)) * PART_DU_CHEF);
      return part > 0 && !h.dead && !tientSaBourse(get(), h) ? [[h.id, fromBrass(part)] as const] : [];
    }));
    const total = Object.values(debits).reduce((n, m) => n + toBrass(m), 0);
    if (total === 0 || !payWithAllocation(get, set, { debits, motif: 'gages' })) continue;
    creditBourse(get, set, heroId, fromBrass(total));
    const { kind } = garanti(etablissementDe(get().worldMap, ref), cleDuNoeud(ref), 'repaire');
    get().ecrireAuJournal(faitsDuMouvement(get(), { [heroId]: fromBrass(total) }, 1, { libelle: dataLabel(garanti(entreeDe('lieuxServices', kind.id, get().catalogue), kind.id, 'sorte du repaire').label) }));
  }
}
