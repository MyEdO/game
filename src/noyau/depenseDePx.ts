/**
 * Verdicts de la DÉPENSE DE PX, en module FEUILLE : la couture `depenserPx` (`noyau/partyFlow.ts`) et la
 * vue d'avancement (`noyau/monde/advancement.ts`) les lisent toutes deux, sans que l'une importe l'autre.
 */
import { coutDeLAugmentation, mentorBlocks, validateCareerChange, type CareerChangeContext, type CibleDAugmentation } from '../engine/advancement';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { carriereOuverteA } from '../data/schemas/catalogue/carrieresAleatoires';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { catalogueDu } from '../engine/catalogueDu';
import { talentMaxReached, arcaneDomainGate } from '../engine/careerSlots';
import { eligibleTalent, spellCost, verdictApprentissage } from '../engine/grimoire';
import { modeleDe } from '../engine/modeleDeProgression';
import { t } from '../i18n';
import { humanizeRefus, refusDit } from './codex/humanize';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { refusDepensePx } from './verrousDeFiche';
import { estLigneDeDR, type Combatant } from '../engine/types';
import { perteDeLaMainPrincipale } from '../engine/bras';
import { penaliteDeMainSecondaire } from '../engine/combat';
import { regimeDesBlessures } from '../engine/regimeDesBlessures';
import { nomDe } from '../engine/nom';


/** La règle optionnelle de progression `id` vaut-elle pour `hero` : active, et applicable à son modèle
 *  (`ModeleDeProgression.reglesOptionnelles`) ? LDB 07 l.89, l.140 */
export function regleDeProgression(hero: Combatant, id: 'progression-mentor' | 'progression-saut-de-niveau', cat: Catalogue = catalogueDuProcessus()): boolean {
  return regle(id, cat) === true && modeleDe(hero).reglesOptionnelles;
}

/** Une Augmentation hors carrière de `hero` exige-t-elle un mentor absent (règle `progression-mentor`, flag de partie
 *  `mentor`) ? Lu par `refusDAugmentation`. LDB 07 l.89 */
function mentorRequis(s: Pick<Jeu, 'flags'>, hero: Combatant, inCareer: boolean, cat: Catalogue): boolean {
  return mentorBlocks(inCareer, regleDeProgression(hero, 'progression-mentor', cat), !!s.flags['mentor']);
}

/** Refus d'augmenter par les PX la Compétence `skillId` hors carrière quand le modèle de `hero` ferme les Compétences
 *  avancées hors carrière, ou `null`. Lu par `refusDAugmentation`. CRB 018 l.69 */
function refusDeCompetenceHorsCarriere(hero: Combatant, skillId: string, what: string, inCareer: boolean, cat: Catalogue): string | null {
  const fermee = !inCareer && !modeleDe(hero).horsCarriere.competencesAvancees && entreeDe('skills', skillId, cat)?.acces === 'avancee';
  return fermee ? t('pf.advancedSkillOutOfCareer', { name: nomDe(hero), what }) : null;
}

/** Refus d'acquérir le Talent (id, spec) propre au Talent : Maxi atteint (LDB 10), puis Domaine
 *  arcanique refusé (`arcaneDomainGate`, LDB 46 l.177). Verdict UNIQUE d'`acheterLeTalent` et de la vue
 *  d'avancement ; le combat et les PX se refusent à part (`refusDepensePx`). */
export function refusDAcquerirLeTalent(hero: Combatant, talentId: string, spec: string | undefined, cat: Catalogue = catalogueDuProcessus()): string | null {
  const label = refLabel('talents', { id: talentId, spec }, undefined, cat);
  if (talentMaxReached(hero, talentId, spec, cat)) return t('pf.talentMaxed', { name: nomDe(hero), label });
  if (spec == null || !entreeDe('talents', talentId, cat)?.grantsArcaneDomain) return null;
  const gate = arcaneDomainGate(hero, spec, cat);
  return gate.ok ? null : t('pf.refused', { name: nomDe(hero), what: label, reason: humanizeRefus(gate.reason, cat) });
}

/** Refus d'une dépense de `cost` PX que le héros n'a pas : la raison affichée, ou `null`. Verdict UNIQUE
 *  des achats de progression (en tête du geste, avant le moteur) et de la vue d'avancement. */
export function refusDePx(hero: Combatant, cost: number): string | null {
  return (hero.xp ?? 0) < cost ? t('pf.notEnoughXp', { name: nomDe(hero), cost }) : null;
}

/** Le prochain DR que le héros peut racheter en mêlée. Le talent peut déjà
 * avoir entièrement levé la pénalité. CRB 021 l.25 ; CRB 038 l.260+280 */
export function entrainementDeLaMain(heros: Combatant, cat: Catalogue) {
  const perte = perteDeLaMainPrincipale(heros);
  if (!perte || heros.kind !== 'heros' || perte.reeducationMainSecondaire === 2 || regimeDesBlessures(cat).regime !== 'crb') return null;
  const malus = penaliteDeMainSecondaire(heros, cat);
  if (!malus || !estLigneDeDR(malus) || malus.dr >= 0) return null;
  const cout = 100;
  const rang: 1 | 2 = perte.reeducationMainSecondaire ? 2 : 1;
  return { perte, rang, cout, refus: refusDePx(heros, cout) };
}

/** Refus de la prochaine Augmentation de `cible` (`what` : son libellé) : combat (`refusDepensePx`), mentor absent
 *  (`mentorRequis`), Compétence avancée fermée hors carrière, chiffrage (`coutDeLAugmentation`, remise `remise`
 *  comprise), puis PX — ou `null`. Verdict UNIQUE d'`acheterLaCaracteristique`, d'`acheterLaCompetence` et de la vue
 *  d'avancement. LDB 07 l.89 ; CRB 018 l.69 */
export function refusDAugmentation(
  s: Pick<Jeu, 'battle' | 'flags'> & Partial<CatalogueDeLaPartie>, hero: Combatant, cible: CibleDAugmentation, inCareer: boolean, what: string, remise = 0,
): string | null {
  const cat = catalogueDu(s);
  const c = coutDeLAugmentation(hero, cible, inCareer, remise, cat);
  return refusDit(refusDepensePx(s), cat)
    ?? (mentorRequis(s, hero, inCareer, cat) ? t('pf.charNeedsMentor', { name: nomDe(hero), what }) : null)
    ?? (cible.kind === 'competence' ? refusDeCompetenceHorsCarriere(hero, cible.competence.id, what, inCareer, cat) : null)
    ?? (c.ok ? refusDePx(hero, c.cout) : t('pf.refused', { name: nomDe(hero), what, reason: humanizeRefus(c.raison, cat) }));
}

/** Le prix d'apprendre `sp` (`spellCost`, `full`) et le prix de CET achat (`cout`) sous la remise `discountXp`
 *  (ACE 12 l.55) ; `null` : le sort est déjà connu ou inapprenable. */
export function prixDuSort(hero: Combatant, sp: EntreeDuDataset<'spells'>, opts: { discountXp?: number }, cat: Catalogue = catalogueDuProcessus()): { full: number; cout: number } | null {
  const full = spellCost(hero, sp, cat);
  if (full == null) return null;
  return { full, cout: opts.discountXp && full > 0 ? Math.min(full, Math.max(100, full - opts.discountXp)) : full };
}

/** Refus d'apprendre le sort `spellId` : sort introuvable, déjà connu ou inapprenable, PX (remise `opts` comprise,
 *  `prixDuSort`), puis Maxi du Talent de Magie du Chaos qui le paie (LDB 10 l.704-708) — ou `null`. Verdict UNIQUE
 *  d'`acheterLeSort` et de son offre (`gesteDAchatDuSort`) ; le combat se refuse à part (`refusDepensePx`). */
export function refusDAchatDuSort(hero: Combatant, spellId: string, opts: { discountXp?: number } = {}, cat: Catalogue = catalogueDuProcessus()): string | null {
  const sp = entreeDe('spells', spellId, cat);
  if (!sp) return t('pf.spellNotFound', { id: spellId });
  const prix = prixDuSort(hero, sp, opts, cat);
  if (!prix) return humanizeRefus({ motif: verdictApprentissage(hero, sp, cat) === 'dejaConnu' ? 'sortDejaConnu' : 'sortInapprenable', qui: nomDe(hero), sort: { id: sp.id } }, cat);
  const manque = refusDePx(hero, prix.cout);
  if (manque) return manque;
  const talent = eligibleTalent(hero, sp, cat)!;
  return talent.kind === 'chaos' && prix.full > 0 && talentMaxReached(hero, talent.talentId, talent.spec, cat) ? t('adv.talentMax') : null;
}

/** La Carrière `careerId` est-elle fermée à l'Espèce de `hero` (`carriereOuverteA`) ? LDB 05 l.275, l.310 ; CRB 048 l.72 */
function especeFermee(hero: Combatant, careerId: string, cat: Catalogue): boolean {
  const carriere = entreeDe('careers', careerId, cat);
  const espece = entreeDe('species', hero.species, cat);
  return carriere !== undefined && espece !== undefined && !carriereOuverteA(carriere, espece, cat);
}

/** Contexte d'un changement de Carrière de `hero` vers (`newCareer`, `newLevel`) : niveau courant validé (fourni par
 *  l'appelant), même Classe, niveau cible existant, Saut de Niveau (`regleDeProgression`). LDB 07 l.137-148 */
export function contexteDeChangement(hero: Combatant, newCareer: string, newLevel: number, completed: boolean, cat: Catalogue = catalogueDuProcessus()): CareerChangeContext {
  return {
    completed,
    sameClass: entreeDe('careers', hero.career, cat)?.class.id === entreeDe('careers', newCareer, cat)?.class.id,
    targetLevelExists: levelsForCareer(newCareer, cat).some((l) => l.level === newLevel),
    gmJump: regleDeProgression(hero, 'progression-saut-de-niveau', cat),
    especeFermee: especeFermee(hero, newCareer, cat),
  };
}

/** Refus de changer de Carrière : combat, cible fermée (`validateCareerChange`), puis PX — la raison que
 *  rend `changerDeCarriere`, ou `null`. Verdict UNIQUE du geste et de la vue d'avancement. */
export function refusDeChangerDeCarriere(
  s: Pick<Jeu, 'battle'> & Partial<CatalogueDeLaPartie>, hero: Combatant, newCareer: string, newLevel: number, completed: boolean,
): string | null {
  const v = validateCareerChange(hero, newCareer, newLevel, contexteDeChangement(hero, newCareer, newLevel, completed, catalogueDu(s)));
  return refusDit(refusDepensePx(s), catalogueDu(s)) ?? (v.ok ? refusDePx(hero, v.cost) : t('pf.careerRefused', { name: nomDe(hero), reason: humanizeRefus(v.reason, catalogueDu(s)) }));
}
