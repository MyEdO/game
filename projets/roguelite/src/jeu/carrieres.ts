/**
 * Les carrières : avancements et voies des lanceurs, joués par le noyau.
 */
import {
  articleDuCatalogue,
  effetEnCombat,
  gabaritDObjet,
  memeSpecialisation,
  objetsManquants,
  offreDAchat,
  planDuNiveau,
  prixDuSort,
  prochainPas,
  talentDeCombat,
  progression,
  sourceDeLaGraine,
  suivreLePlan,
  type AchatAuNoyau,
  type CanalDAchat,
  type CibleDuPas,
  type Money,
  type OffreDeCompetence,
  type Progression,
  type SelectionDuJeu, humanizeRefus,
} from '../noyau';

import { estUtile, TALENTS_HORS_DU_COMBAT, voieDe } from './valeurs';
import { PartieDuRoguelite, Heros } from './etat';
import { auNoyau, heros } from './outils';
import { acheterUnObjet, devisDeLObjet, objetDuHameau, panoplie, prendreSesArmes, refusDeLObjet } from './boutiques';

/** Le plus haut niveau de carrière que la salle d'armes ouvre (0 : fermée). */
export const niveauMaximal = (e: PartieDuRoguelite): number => (e.niveaux.salle ? e.niveaux.salle + 1 : 0);


/** Les achats de progression que la salle d'armes fait jouer au héros : les Compétences utiles (`estUtile`), le Talent
 *  de sa voie à sa spécialisation, sinon les Talents de combat hors `TALENTS_HORS_DU_COMBAT`, toutes les
 *  Caractéristiques. */
function retenuALaSalle(e: PartieDuRoguelite, h: Heros): (achat: Exclude<Parameters<SelectionDuJeu>[0], { genre: 'objet' }>) => boolean {
  const voie = voieDe(h.c.career, h.c, e.etat.catalogue);
  return (achat) => {
    if (achat.genre === 'carac') return true;
    if (achat.genre === 'competence') return estUtile(achat.ref);
    if (achat.genre === 'sort') return sortsProposes(e, h).includes(achat.id);
    if (voie && achat.ref.id === voie.talent) return memeSpecialisation(achat.ref.spec, voie.spec);
    return talentDeCombat(achat.ref.id, e.etat.catalogue) && !TALENTS_HORS_DU_COMBAT.has(achat.ref.id);
  };
}

/** Ce que le roguelite fait jouer au héros `h` (`SelectionDuJeu`) : ce que la salle d'armes retient (`retenuALaSalle`),
 *  et l'objet que le hameau lui remet, traduit, à son palier (`refusDeLObjet`), relu au héros de la partie. */
export function selectionDuRoguelite(e: PartieDuRoguelite, h: Heros): SelectionDuJeu {
  const retenu = retenuALaSalle(e, h);
  return (achat) => (achat.genre === 'objet' ? !refusDeLObjet(e, e.heros(h.c.id)!, achat.ref.id) : retenu(achat));
}

/** Les objets du plan du héros `h` que le hameau lui remet (`selectionDuRoguelite`), dans l'ordre où `suivreLePlan` les
 *  demande (`objetsManquants`), le manque relu après chacun comme s'il était remis tel que l'échoppe le livre
 *  (`objetDuHameau`) : chacun avec son libellé, son prix et son refus d'achat (`devisDeLObjet`). MyEdO/game#5601 */
export function objetsDuPlanAuHameau(e: PartieDuRoguelite, h: Heros): { id: string; label: string; prix: Money; refus: string | null }[] {
  const retenu = selectionDuRoguelite(e, h);
  let c = h.c;
  const objets: { id: string; label: string; prix: Money; refus: string | null }[] = [];
  for (const ref of objetsManquants(() => c, e.etat.catalogue)) {
    if (!retenu({ genre: 'objet', ref })) continue;
    objets.push({ id: ref.id, label: articleDuCatalogue(ref.id).label, ...devisDeLObjet(e, h, ref.id) });
    c = { ...c, items: [...(c.items ?? []), { ...gabaritDObjet(objetDuHameau(ref.id)!.id)!, uid: `devis-${objets.length}` }] };
  }
  return objets;
}

/** Les offres de carrière avec leurs usages dans le roguelite : les Talents que sa sélection retient, celui de la voie
 *  sous le nom de la voie. */
export function offresDeCarriere(e: PartieDuRoguelite, h: Heros): Omit<Progression, 'competences'> & { competences: (OffreDeCompetence & { utile: boolean })[] } {
  const p = progression(h.c, e.etat.catalogue);
  const retenu = retenuALaSalle(e, h);
  const voie = voieDe(h.c.career, h.c, e.etat.catalogue);
  return {
    ...p,
    competences: p.competences.map((k) => ({ ...k, utile: estUtile(k.ref) })),
    talents: p.talents.filter((t) => retenu({ genre: 'talent', ref: t.ref })).map((t) => (voie && t.ref.id === voie.talent ? { ...t, label: voie.nom } : t)),
  };
}

/** Les sorts de sa voie que la Salle d'armes propose au héros : ceux de son niveau de carrière ou en dessous
 *  (`voieDe`, `sortsDuPlan`) que le noyau le laisse apprendre (`prixDuSort`) ; ceux d'un prêtre, les Miracles de son
 *  dieu (`dieuDe`). MyEdO/game#6622 */
export function sortsProposes(e: PartieDuRoguelite, h: Heros): string[] {
  const niveau = h.c.careerLevel ?? 1;
  return (voieDe(h.c.career, h.c, e.etat.catalogue)?.sorts ?? []).filter((s) => s.niveau <= niveau && prixDuSort(h.c, s.id, e.etat.catalogue) !== null).map((s) => s.id);
}

/** Le héros peut-il acheter un avancement maintenant (au hameau, salle d'armes ouverte, assez de PX pour la moins
 *  chère de ses Caractéristiques, de ses Compétences de carrière, ou son niveau suivant) ? */
export function peutProgresser(e: PartieDuRoguelite, h: Heros): boolean {
  if (!niveauMaximal(e) || e.expedition && e.etat.party.some((c) => c.id === h.c.id)) return false;
  const p = progression(h.c, e.etat.catalogue);
  const couts = [...p.caracs.map((x) => x.cout), ...p.competences.map((x) => x.cout), ...(p.complet && p.suivant && p.suivant.niveau <= niveauMaximal(e) ? [p.suivant.cout] : [])].filter((x) => x !== null);
  return couts.length > 0 && (h.c.xp ?? 0) >= Math.min(...couts);
}

export type Achat = Exclude<AchatAuNoyau, { genre: 'niveau' | 'objet' }> | { genre: 'niveau' };

/** Le niveau suivant de la carrière du héros, à acheter, si la salle d'armes l'enseigne ; sinon pourquoi pas. */
function niveauEnseigne(e: PartieDuRoguelite, h: Heros): Extract<AchatAuNoyau, { genre: 'niveau' }> | string {
  const suivant = progression(h.c, e.etat.catalogue).suivant;
  if (!suivant) return 'Sommet de la carrière.';
  return suivant.niveau > niveauMaximal(e) ? 'La salle d’armes n’enseigne pas encore ce niveau.' : { genre: 'niveau', niveau: suivant.niveau };
}

export function acheter(e: PartieDuRoguelite, id: string, a: Achat): string | null {
  const h = heros(e, id);
  if (!h) return 'Héros introuvable.';
  if (!niveauMaximal(e)) return 'La salle d’armes est fermée.';
  if (e.expedition && e.etat.party.some((c) => c.id === id)) return 'Ce héros est en expédition.';
  const achat = a.genre === 'niveau' ? niveauEnseigne(e, h) : a;
  if (typeof achat === 'string') return achat;
  if (achat.genre === 'sort' && !sortsProposes(e, h).includes(achat.id)) return 'La salle d’armes n’enseigne pas ce sort à ce héros.';
  const lu: { offre?: ReturnType<typeof offreDAchat> } = {};
  auNoyau(e, h, [(s) => (lu.offre = offreDAchat(s, h.c.id, achat))]);
  if (!lu.offre) return 'Sa carrière ne l’offre pas.';
  if (lu.offre.refus) return humanizeRefus(lu.offre.refus, e.etat.catalogue);
  if (a.genre === 'talent') prendreSesArmes(e, heros(e, id)!);
  return null;
}

export type { CibleDuPas };
/** Ce qu'une suite d'achats a pris : combien de fois, les PX débités, et le refus du noyau qui l'a arrêtée. */
export interface Achete { fois: number; cout: number; refus: string | null }

/** Achète `a` jusqu'à `fois` fois, une par une par `acheter`, et s'arrête au premier refus. */
function repeter(e: PartieDuRoguelite, h: Heros, a: Achat, fois: number): Achete {
  const id = h.c.id;
  const xp = h.c.xp ?? 0;
  let n = 0;
  let refus: string | null = null;
  while (n < fois && !(refus = acheter(e, id, a))) n++;
  return { fois: n, cout: xp - (heros(e, id)!.c.xp ?? 0), refus };
}

/** Le pas de `cible` et le prix de ses Augmentations. */
export function pasDe(e: PartieDuRoguelite, h: Heros, cible: CibleDuPas): { fois: number; points: number; but: number; prix: number } | null {
  const pas = prochainPas(h.c, cible, e.etat.catalogue);
  return pas && { fois: pas.fois, points: pas.points, but: pas.but, prix: pas.cout };
}

/** Ce que coûte un pas de `cible` au héros (`pasDe`), `null` sans pas (`pasDe`). */
export const prixDuPas = (e: PartieDuRoguelite, h: Heros, cible: CibleDuPas): number | null => pasDe(e, h, cible)?.prix ?? null;

/** Un pas : les Augmentations de `cible` jusqu'au prochain multiple de cinq points (`pasDe`), achetées une par une ;
 *  s'arrête net quand le noyau refuse. */
export function acheterUnPas(e: PartieDuRoguelite, heroId: string, cible: CibleDuPas): Achete {
  const h = heros(e, heroId);
  const pas = h && pasDe(e, h, cible);
  if (!h) return { fois: 0, cout: 0, refus: 'Héros introuvable.' };
  return pas ? repeter(e, h, cible, pas.fois) : { fois: 0, cout: 0, refus: 'Sa carrière ne l’offre pas.' };
}

/** Un avancement à acheter : un pas d'une Caractéristique ou d'une Compétence de carrière, ou un Talent. */
export type Avancement = CibleDuPas | { genre: 'talent'; ref: { id: string; spec?: string } };

/** Ce qu'un avancement change au héros en combat, lu par le noyau (`effetEnCombat`) : le Test d'attaque de son arme
 *  principale et de son arme à distance (`panoplie`), ses Compétences de combat, son Bonus et ses Blessures ; un pas
 *  va jusqu’au prochain palier. `null` si sa carrière ne l’offre pas ou si le noyau le refuse. */
export function effetDeLAvancement(e: PartieDuRoguelite, h: Heros, a: Avancement) {
  const { main, tir } = panoplie(h);
  const armes = [main?.id, tir?.id].filter((id) => id !== undefined);
  return effetEnCombat(h.c, a, armes, e.etat);
}

/** Les Compétences que la Salle d'armes montre : les utiles de la carrière, puis les autres que le plan conseillé
 *  prend pour compléter le niveau (`pourLeNiveau`). */
export function competencesMontrees(e: PartieDuRoguelite, h: Heros): (ReturnType<typeof offresDeCarriere>['competences'][number] & { pourLeNiveau: boolean })[] {
  const plan = planDuNiveau(h.c, sourceDeLaGraine, selectionDuRoguelite(e, h), e.etat.catalogue);
  const prise = (ref: { id: string; spec?: string }) => plan.some((x) => x.genre === 'competence' && x.ref.id === ref.id && memeSpecialisation(x.ref.spec, ref.spec));
  return offresDeCarriere(e, h).competences.filter((k) => k.utile || prise(k.ref)).map((k) => ({ ...k, pourLeNiveau: !k.utile }));
}

/** Le canal d'achat du héros `heroId` que suit l'exécuteur du plan du noyau (`suivreLePlan`) : l'état de la partie, et
 *  l'achat du roguelite, qui garde ses refus propres : l'objet aux échoppes du hameau (`acheterUnObjet`), le reste à la
 *  salle d'armes (`acheter`). */
export const canalDAchat = (e: PartieDuRoguelite, heroId: string): CanalDAchat<string> => ({
  etat: () => e.etat,
  acheter: (a) => (a.genre === 'objet' ? acheterUnObjet(e, heroId, a.ref.id) : acheter(e, heroId, a)),
});

/** Le héros `heroId` suit son plan (`suivreLePlan`) par le canal du roguelite, sous sa sélection, ses dés tombés sur place
 *  par la porte de la partie (`Partie.leverLeDeDuPlan`). #7589 */
export const suivreLePlanDuHeros = (e: PartieDuRoguelite, heroId: string) =>
  suivreLePlan(canalDAchat(e, heroId), heroId, (jet) => e.session.partie.leverLeDeDuPlan(heroId, jet), selectionDuRoguelite(e, heros(e, heroId)!));
