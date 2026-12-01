/**
 * Les carrières : avancements et voies des lanceurs, joués par le noyau.
 */
import {
  effetEnCombat,
  memeSpecialisation,
  offreDAchat,
  planDuNiveau,
  pointsDe,
  prixDuSort,
  prochainPas,
  talentDeCombat,
  progression,
  type AchatAuNoyau,
  type CibleDuPas,
  type EtapeDuPlan,
  type OffreDeCompetence,
  type Progression,
  type OffreDeTalent,
} from '../noyau';

import { estUtile, TALENTS_HORS_DU_COMBAT, voieDe } from './valeurs';
import { PartieDuRoguelite, Heros } from './etat';
import { auNoyau, heros } from './outils';
import { panoplie, prendreSesArmes } from './boutiques';

/** Le plus haut niveau de carrière que la salle d'armes ouvre (0 : fermée). */
export const niveauMaximal = (e: PartieDuRoguelite): number => (e.batiments.salle ? e.batiments.salle + 1 : 0);


function talentsDeCombatOfferts(h: Heros, offres: readonly OffreDeTalent[]): OffreDeTalent[] {
  const voie = voieDe(h.c.career, h.c);
  return offres.flatMap((t) => {
    if (voie && t.ref.id === voie.talent) return memeSpecialisation(t.ref.spec, voie.spec) ? [{ ...t, label: voie.nom }] : [];
    return !talentDeCombat(t.ref.id) || TALENTS_HORS_DU_COMBAT.has(t.ref.id) ? [] : [t];
  });
}

/** Les offres de carrière avec leurs usages dans le roguelite. */
export function offresDeCarriere(h: Heros): Omit<Progression, 'competences'> & { competences: (OffreDeCompetence & { utile: boolean })[] } {
  const p = progression(h.c);
  return { ...p, competences: p.competences.map((k) => ({ ...k, utile: estUtile(k.ref) })), talents: talentsDeCombatOfferts(h, p.talents) };
}

/** Les sorts de sa voie que la Salle d'armes propose au héros : ceux de son niveau de carrière ou en dessous
 *  (`SORTS_DES_VOIES`) que le noyau le laisse apprendre (`prixDuSort`). */
export function sortsProposes(h: Heros): string[] {
  const niveau = h.c.careerLevel ?? 1;
  return (voieDe(h.c.career, h.c)?.sorts ?? []).filter((s) => s.niveau <= niveau && prixDuSort(h.c, s.id) !== null).map((s) => s.id);
}

/** Le héros peut-il acheter un avancement maintenant (au hameau, salle d'armes ouverte, assez de PX pour la moins
 *  chère de ses Caractéristiques, de ses Compétences de carrière, ou son niveau suivant) ? */
export function peutProgresser(e: PartieDuRoguelite, h: Heros): boolean {
  if (!niveauMaximal(e) || e.expedition && e.etat.party.some((c) => c.id === h.c.id)) return false;
  const p = progression(h.c);
  const couts = [...p.caracs.map((x) => x.cout), ...p.competences.map((x) => x.cout), ...(p.complet && p.suivant && p.suivant.niveau <= niveauMaximal(e) ? [p.suivant.cout] : [])].filter((x) => x !== null);
  return couts.length > 0 && (h.c.xp ?? 0) >= Math.min(...couts);
}

export type Achat = Exclude<AchatAuNoyau, { genre: 'niveau' }> | { genre: 'niveau' };

/** Le niveau suivant de la carrière du héros, à acheter, si la salle d'armes l'enseigne ; sinon pourquoi pas. */
function niveauEnseigne(e: PartieDuRoguelite, h: Heros): AchatAuNoyau | string {
  const suivant = progression(h.c).suivant;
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
  if (achat.genre === 'sort' && !sortsProposes(h).includes(achat.id)) return 'La salle d’armes n’enseigne pas ce sort à ce héros.';
  const lu: { offre?: ReturnType<typeof offreDAchat> } = {};
  auNoyau(e, h, [(s) => (lu.offre = offreDAchat(s, h.c.id, achat))]);
  if (!lu.offre) return 'Sa carrière ne l’offre pas.';
  if (lu.offre.refus) return lu.offre.refus;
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
export function pasDe(h: Heros, cible: CibleDuPas): { fois: number; points: number; but: number; prix: number } | null {
  const pas = prochainPas(h.c, cible);
  return pas && { fois: pas.fois, points: pas.points, but: pas.but, prix: pas.cout };
}

/** Ce que coûte un pas de `cible` au héros (`pasDe`), `null` sans pas (`pasDe`). */
export const prixDuPas = (h: Heros, cible: CibleDuPas): number | null => pasDe(h, cible)?.prix ?? null;

/** Un pas : les Augmentations de `cible` jusqu'au prochain multiple de cinq points (`pasDe`), achetées une par une ;
 *  s'arrête net quand le noyau refuse. */
export function acheterUnPas(e: PartieDuRoguelite, heroId: string, cible: CibleDuPas): Achete {
  const h = heros(e, heroId);
  const pas = h && pasDe(h, cible);
  if (!h) return { fois: 0, cout: 0, refus: 'Héros introuvable.' };
  return pas ? repeter(e, h, cible, pas.fois) : { fois: 0, cout: 0, refus: 'Sa carrière ne l’offre pas.' };
}

/** Un avancement à acheter : un pas d'une Caractéristique ou d'une Compétence de carrière, ou un Talent. */
export type Avancement = CibleDuPas | { genre: 'talent'; ref: { id: string; spec?: string } };

/** Ce qu'un avancement change au héros en combat, lu par le noyau (`effetEnCombat`) : le Test d'attaque de son arme
 *  principale et de son arme à distance (`panoplie`), ses Compétences de combat, son Bonus et ses Blessures ; un pas
 *  va jusqu’au prochain palier. `null` si sa carrière ne l’offre pas ou si le noyau le refuse. */
export function effetDeLAvancement(h: Heros, a: Avancement) {
  const { main, tir } = panoplie(h);
  const armes = [main?.id, tir?.id].filter((id) => id !== undefined);
  return effetEnCombat(h.c, a, armes);
}

/** Les Compétences que la Salle d'armes montre : les utiles de la carrière, puis les autres que le plan conseillé
 *  prend pour compléter le niveau (`pourLeNiveau`). */
export function competencesMontrees(h: Heros): (ReturnType<typeof offresDeCarriere>['competences'][number] & { pourLeNiveau: boolean })[] {
  const plan = planVersLeNiveau(h).etapes;
  const prise = (ref: { id: string; spec?: string }) => plan.some((x) => x.genre === 'competence' && x.ref.id === ref.id && memeSpecialisation(x.ref.spec, ref.spec));
  return offresDeCarriere(h).competences.filter((k) => k.utile || prise(k.ref)).map((k) => ({ ...k, pourLeNiveau: !k.utile }));
}

/** Le plan conseillé, avec priorité aux Compétences utiles et aux Talents de combat. */
export function planVersLeNiveau(h: Heros): { etapes: EtapeDuPlan[]; total: number } {
  const p = progression(h.c);
  const etapes = planDuNiveau(h.c, [...talentsDeCombatOfferts(h, p.talents), ...p.talents], estUtile);
  return { etapes, total: etapes.reduce((s, x) => s + x.cout, 0) };
}

/** Suit le plan conseillé dans l'ordre tant que le noyau accepte : les étapes prises (la dernière peut l'être en
 *  partie), les PX débités, et le refus qui l'a arrêté. */
export function suivreLePlan(e: PartieDuRoguelite, heroId: string): { achats: EtapeDuPlan[]; cout: number; refus: string | null } {
  const h = heros(e, heroId);
  if (!h) return { achats: [], cout: 0, refus: 'Héros introuvable.' };
  const achats: EtapeDuPlan[] = [];
  for (const etape of planVersLeNiveau(h).etapes) {
    const membre = heros(e, heroId)!;
    const avant = etape.genre === 'carac' || etape.genre === 'competence' ? pointsDe(membre.c, etape) : 0;
    const r = repeter(e, membre, etape, etape.fois);
    if (r.fois) achats.push({ ...etape, fois: r.fois, cout: r.cout, ...(etape.genre === 'carac' || etape.genre === 'competence' ? { points: pointsDe(heros(e, heroId)!.c, etape) - avant } : {}) });
    if (r.refus) return { achats, cout: achats.reduce((s, x) => s + x.cout, 0), refus: r.refus };
  }
  const estPasse = achats.some((a) => a.genre === 'niveau');
  const refus = estPasse ? null : progression(heros(e, heroId)!.c).suivant?.refus ?? null;
  return { achats, cout: achats.reduce((s, x) => s + x.cout, 0), refus };
}
