/**
 * Le plan conseillé d'un niveau de carrière et la progression pure d'un héros jusqu'à un niveau : les achats que le
 * noyau offre (`buildAdvancementView`), le passage au niveau suivant compris, simulés hors partie
 * (`simulerAchatsDeProgression`). LDB 07 l.122-135 ; CRB 048 l.45 ; MyEdO/game#5303
 */
import { CAREER_SKILLS_ADVANCED, careerCompletionAdvances } from '../../engine/advancement';
import { casesDuNiveau } from '../../engine/casesDeCarriere';
import { refKey } from '../../engine/careerSlots';
import { modeleDe } from '../../engine/modeleDeProgression';
import type { CharKey, Combatant } from '../../engine/types';
import { memeSpecialisation, type RefDesignee } from '../../data/schemas/grammaire/ref';
import { simulerAchatsDeProgression, type GesteDAchatDeProgression } from '../partyFlow';
import { buildAdvancementView, type EtatDAvancement } from './advancement';

/** L'état d'un achat simulé hors de toute partie : hors combat, aucun drapeau, aucune Activité d'interlude à dépenser. */
export const HORS_COMBAT: EtatDAvancement = { battle: null, flags: {}, interlude: null, party: [], horsPartie: true };

type VueDAvancement = ReturnType<typeof buildAdvancementView>;

/** LDB 07 l.128-135 ; CRB 048 l.45 */
export type Exigence = { type: 'completion'; points: number; competences: number } | { type: 'cases'; cases: number; seuil: number };

/** L'exigence du niveau courant de `c`, lue du moteur (`modeleDe(c).passage`, `careerCompletionAdvances`,
 *  `casesDuNiveau`) ; `null` au-delà du dernier seuil d'un passage par cases. LDB 07 l.128-135 ; CRB 048 l.45 */
export function exigenceDuNiveau(c: Combatant): Exigence | null {
  const niveau = c.careerLevel ?? 1;
  const passage = modeleDe(c).passage;
  switch (passage.type) {
    case 'completion': return { type: 'completion', points: careerCompletionAdvances(niveau), competences: CAREER_SKILLS_ADVANCED };
    case 'cases': {
      const seuil = passage.seuils[niveau - 1];
      return seuil === undefined ? null : { type: 'cases', cases: casesDuNiveau(c, c.career ?? '', niveau), seuil };
    }
  }
}

/** Une offre de la vue d'avancement : son libellé et le geste de son achat. */
export interface OffreDAchat<Achat extends GesteDAchatDeProgression> {
  label: string;
  geste: Achat;
}

export interface OffreDeCarac extends OffreDAchat<VueDAvancement['chars'][number]['geste']> {
  id: CharKey;
  points: number;
  cout: number | null;
}

export interface OffreDeTalent extends OffreDAchat<NonNullable<VueDAvancement['talents'][number]['geste']>> {
  ref: RefDesignee;
  possede: number;
  cout: number;
  auMaxi: boolean;
  duNiveau: boolean;
  refus: string | null;
}

function distinctesParRef<T>(rangees: readonly T[], refDe: (rangee: T) => RefDesignee): T[] {
  const vues = new Set<string>();
  return rangees.filter((r) => {
    const ref = refDe(r);
    const cle = refKey(ref.id, ref.spec);
    if (vues.has(cle)) return false;
    vues.add(cle);
    return true;
  });
}

/** Les Compétences de carrière de la vue, celles des emplacements à désigner comprises, une fois chacune. */
export function offresDeCompetence(vue: VueDAvancement) {
  return distinctesParRef([
    ...vue.skills.filter((r) => r.inCareer).map((r) => ({
      ref: r.skill, label: r.label, points: r.advances, cout: r.nextCost, caracteristique: r.characteristic,
      geste: r.geste, dansUnEmplacement: r.dansUnEmplacement,
    })),
    ...vue.skillSlotsOpen.flatMap((r) => r.options.map((o) => ({
      ref: o.skill, label: o.display, points: o.ownedAdvances, cout: o.nextCost, caracteristique: o.characteristic,
      geste: o.geste, dansUnEmplacement: true,
    }))),
  ], (r) => r.ref);
}

/** Les Talents de la vue, les options d'un emplacement à choix comprises, une fois chacun. */
export function offresDeTalent(vue: VueDAvancement): OffreDeTalent[] {
  return distinctesParRef(vue.talents.flatMap((r): OffreDeTalent[] => r.options
    ? r.options.map((o) => ({
      ref: o.geste.args[1], label: o.display, possede: o.times, cout: o.nextCost, auMaxi: o.maxReached, geste: o.geste, duNiveau: r.duNiveau, refus: o.refus,
    }))
    : [{
      ref: r.geste.args[1], label: r.label, possede: r.times, cout: r.nextCost, auMaxi: r.maxReached, geste: r.geste, duNiveau: r.duNiveau, refus: r.refus,
    }]), (r) => r.ref);
}

/** Les Caractéristiques de carrière de la vue. */
export const offresDeCarac = (vue: VueDAvancement): OffreDeCarac[] => vue.chars.filter((r) => r.inCareer).map((r) => ({
  id: r.key, label: r.label, points: r.advances, cout: r.nextCost, geste: r.geste,
}));

/** Le niveau suivant de la carrière dans la vue, s'il existe. */
export const niveauSuivant = (vue: VueDAvancement) => vue.targets.find((r) => r.level === vue.careerLevel + 1);

/** Une Caractéristique ou une Compétence de carrière, cible d'Augmentations. */
export type CibleDuPas = { genre: 'carac'; id: CharKey } | { genre: 'competence'; ref: { id: string; spec?: string } };

/** Les points que les Augmentations de `cible` ont ajoutés à sa valeur chez `c` (0 pour une Compétence inconnue). */
export function pointsDe(c: Combatant, cible: CibleDuPas): number {
  if (cible.genre === 'carac') return c.charAdvances?.[cible.id] ?? 0;
  return c.skills.find((s) => s.id === cible.ref.id && memeSpecialisation(s.spec, cible.ref.spec))?.advances ?? 0;
}

/** Un pas de progression : jusqu'au prochain multiple de cinq points. */
export const PAS = 5;
/** Le but en points d'un pas depuis `points` : le prochain multiple de `PAS`. */
export const butDuPas = (points: number): number => points + PAS - (points % PAS);

/** `c` doté de PX sans borne, pour chiffrer un achat sans que ses PX le refusent. */
export const budgetDeDevis = (c: Combatant): Combatant => ({ ...c, xp: Number.MAX_SAFE_INTEGER });

/** Les achats de `geste` qui portent ses points de `points` à `but`, simulés : le héros, combien de fois, et leur coût. */
export function simulerUnPas(c: Combatant, geste: GesteDAchatDeProgression, points: number, but: number) {
  const fois = Math.ceil((but - points) / modeleDe(c).pas);
  const r = simulerAchatsDeProgression(HORS_COMBAT, c, Array.from({ length: fois }, () => geste));
  return { ...r, fois: r.couts.length, cout: r.couts.reduce((s, x) => s + x, 0) };
}

/** Une étape d'un plan de niveau : l'achat et son geste, combien de fois, son libellé et ce qu'il coûte en tout ;
 *  `points` : ce qu'une étape d'Augmentations ajoute à la valeur. */
export type EtapeDuPlan = (
  | { genre: 'carac'; id: CharKey; points: number; geste: GesteDAchatDeProgression }
  | { genre: 'competence'; ref: { id: string; spec?: string }; points: number; geste: GesteDAchatDeProgression }
  | { genre: 'talent'; ref: { id: string; spec?: string }; geste: GesteDAchatDeProgression }
  | { genre: 'niveau'; geste: GesteDAchatDeProgression }
) & { label: string; fois: number; cout: number };

/** Le plan conseillé du niveau courant de `c`, dans l'ordre où ses achats sont simulés : un Talent du niveau, pris
 *  dans l'ordre de `talents` (ceux de la vue par défaut), les Augmentations qui complètent le niveau, les Compétences
 *  `preferee` d'abord, puis le niveau suivant. LDB 07 l.122-135 ; CRB 048 l.45 */
export function planDuNiveau(
  c: Combatant,
  talents: readonly OffreDeTalent[] = offresDeTalent(buildAdvancementView(HORS_COMBAT, c)),
  preferee: (ref: RefDesignee) => boolean = () => true,
): EtapeDuPlan[] {
  const exigence = exigenceDuNiveau(c);
  if (!exigence) return [];
  let heros = budgetDeDevis(c);
  let vue = buildAdvancementView(HORS_COMBAT, heros);
  const etapes: EtapeDuPlan[] = [];
  const completion = exigence.type === 'completion' ? exigence : null;
  const talentAcquis = completion ? vue.talentDuNiveauAcquis : talents.some((t) => t.possede > 0);
  if (!vue.completed && !talentAcquis) {
    for (const talent of talents) {
      if (talent.auMaxi || (completion && !talent.duNiveau)) continue;
      const r = simulerAchatsDeProgression(HORS_COMBAT, heros, [talent.geste]);
      if (r.refus !== null) continue;
      heros = r.heros;
      vue = buildAdvancementView(HORS_COMBAT, heros);
      etapes.push({ genre: 'talent', ref: talent.ref, label: talent.label, fois: 1, cout: r.couts[0], geste: talent.geste });
      break;
    }
  }

  type Cible = {
    cible: CibleDuPas;
    label: string;
    points: number;
    palier: number;
    geste: GesteDAchatDeProgression;
  };
  const cleDe = ({ cible }: Cible) => cible.genre === 'carac' ? `carac:${cible.id}` : `competence:${refKey(cible.ref.id, cible.ref.spec)}`;
  const avant = (x: Cible, m: Cible) => completion
    ? Number(x.cible.genre === 'carac') - Number(m.cible.genre === 'carac') || x.palier - m.palier || x.points - m.points
    : x.palier - m.palier || m.points - x.points;
  const plafond = completion?.points ?? Infinity;
  const refusees = new Set<string>();
  while (!vue.completed) {
    const competences: Cible[] = completion && vue.competencesDeCompletionValidees >= completion.competences
      ? []
      : offresDeCompetence(vue).filter((k) => !completion || k.dansUnEmplacement).map((k) => ({
        cible: { genre: 'competence', ref: k.ref }, label: k.label, points: k.points, geste: k.geste, palier: Number(preferee(k.ref)),
      }));
    const caracs: Cible[] = offresDeCarac(vue).map((k) => ({
      cible: { genre: 'carac', id: k.id }, label: k.label, points: k.points, geste: k.geste, palier: 1,
    }));
    const choisie = [...competences, ...caracs].reduce<Cible | undefined>((m, x) => (
      x.points < plafond && !refusees.has(cleDe(x)) && (!m || avant(x, m) > 0) ? x : m
    ), undefined);
    if (!choisie) break;
    const r = simulerUnPas(heros, choisie.geste, choisie.points, Math.min(butDuPas(choisie.points), plafond));
    if (r.refus !== null) refusees.add(cleDe(choisie));
    if (!r.fois) continue;

    const points = pointsDe(r.heros, choisie.cible) - choisie.points;
    etapes.push({ ...choisie.cible, label: choisie.label, fois: r.fois, points, cout: r.cout, geste: choisie.geste });
    heros = r.heros;
    vue = buildAdvancementView(HORS_COMBAT, heros);
  }

  const prochain = niveauSuivant(vue);
  if (prochain?.refus === null) etapes.push({ genre: 'niveau', label: prochain.label, fois: 1, cout: prochain.cost, geste: prochain.geste });
  return etapes;
}

/** `c` porté au niveau `niveau` de sa carrière, hors partie : à chaque niveau, les PX exactement nécessaires à son plan
 *  conseillé (`planDuNiveau`) crédités puis dépensés par ses gestes, le passage au niveau suivant compris
 *  (`simulerAchatsDeProgression`). Lève si un niveau n'est pas atteint ou si des PX restent ou manquent.
 *  LDB 07 l.122-135 ; CRB 048 l.45 ; MyEdO/game#5303 */
export function porterAuNiveau(c: Combatant, niveau: number): Combatant {
  let porte = c;
  const xp = c.xp ?? 0;
  while ((porte.careerLevel ?? 1) < niveau) {
    const cible = (porte.careerLevel ?? 1) + 1;
    const plan = planDuNiveau(porte);
    const cout = plan.reduce((s, x) => s + x.cout, 0);
    const credite: Combatant = { ...porte, xp: xp + cout };
    const r = simulerAchatsDeProgression(HORS_COMBAT, credite, plan.flatMap((x) => Array.from({ length: x.fois }, () => x.geste)));
    if ((r.heros.careerLevel ?? 1) !== cible || (r.heros.xp ?? 0) !== xp) {
      throw new Error(`porterAuNiveau : ${porte.career} ${cible} rendu au niveau ${r.heros.careerLevel}, ${(r.heros.xp ?? 0) - xp} PX d'écart${r.refus ? ` (${r.refus})` : ''}`);
    }
    porte = r.heros;
  }
  return porte;
}
