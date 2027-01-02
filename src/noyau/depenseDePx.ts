/**
 * Verdicts de la DÉPENSE DE PX, en module FEUILLE : la couture `depenserPx` (`noyau/progressionDuHeros.ts`) et la
 * vue d'avancement (`noyau/monde/advancement.ts`) les lisent toutes deux, sans que l'une importe l'autre.
 */
import {
  coutDeLAugmentation,
  mentorBlocks,
  prolongementManquant,
  validateCareerChange,
  type CareerChangeContext,
  type CibleDAugmentation,
} from '../engine/advancement';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { carriereOuverteA, careersForSpecies } from '../data/schemas/catalogue/carrieresAleatoires';
import { ligneDuHeros, niveauVise, premierNiveau, type NiveauDeCarriere } from '../data/schemas/catalogue/porteurs';
import { catalogueDu } from '../engine/catalogueDu';
import {
  refusDeLaPrise,
  arcaneDomainGate,
  parseRefKey,
  refKey,
  talentMaxReached,
} from '../engine/careerSlots';
import { carriereDeLaFaction } from '../engine/factions';
import { domaineOuvertAuxGroupes, factionDe, groupesDe } from '../engine/groups';
import {
  eligibleTalent,
  spellCost,
  verdictApprentissage,
  type SortApprenable,
  plafondDesSorts,
  vautUnePrise,
  type ApprentissageDuSort,
  type MaitreDesSorts,
  type VerdictApprentissage,
} from '../engine/grimoire';
import { competencesDeBase } from '../engine/skills';
import { modeleDe } from '../engine/modeleDeProgression';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { Jeu } from './etat';
import { refusDepensePx, type EtatDeLaDepense } from './verrousDeFiche';
import type { Combatant } from '../engine/types';
import { perteDeLaMainPrincipale } from '../engine/bras';
import { penaliteDeMainSecondaire } from '../engine/modeDeCombat';
import { nomDe } from '../engine/nom';
import { buildActorView } from '../engine/actorView';
import { conditionsManquantes } from '../engine/flowCore';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { carriereDeSaClasse, parcoursManquant } from '../engine/combatFeatures/dispatch';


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

/** Refus d'augmenter par les PX la Compétence `competence` hors carrière quand le modèle de `hero` ferme les Compétences
 *  avancées hors carrière, ou `null` ; une Compétence rendue de Base (`competencesDeBase`) reste ouverte. Lu par
 *  `refusDAugmentation`. CRB 018 l.69 ; CRB 021 l.744 */
function refusDeCompetenceHorsCarriere(hero: Combatant, competence: RefDesignee, inCareer: boolean, cat: Catalogue): RaisonDuRefus | null {
  const fermee = !inCareer && !modeleDe(hero).horsCarriere.competencesAvancees && entreeDe('skills', competence.id, cat)?.acces === 'avancee' && !competencesDeBase(hero, competence, cat).length;
  return fermee ? { motif: 'advancedSkillOutOfCareer', qui: nomDe(hero), competence } : null;
}

/** Refus d'acquérir le Talent (id, spec) propre au Talent : prise fermée (`refusDeLaPrise`), puis Domaine
 *  arcanique réservé à d'autres Groupes (`domaineOuvertAuxGroupes`, TT 11 l.25-57) ou refusé (`arcaneDomainGate`, LDB 46 l.180), après l'accès réservé du Talent (`when`), dont chaque Condition manquante est nommée (HEPG 35 l.37). Verdict UNIQUE d'`acheterLeTalent` et de la vue
 *  d'avancement ; le combat et les PX se refusent à part (`refusDepensePx`). */
export function refusDAcquerirLeTalent(hero: Combatant, talentId: string, spec: string | undefined, cat: Catalogue = catalogueDuProcessus(), groupe: readonly Combatant[] = [hero]): RaisonDuRefus | null {
  const quoi = { talent: { id: talentId, spec } };
  const prise = refusDeLaPrise(hero, { id: talentId, spec }, cat);
  if (prise) return { motif: 'progressionRefusee', qui: nomDe(hero), quoi, raison: prise };
  const { when, refus, grantsArcaneDomain } = entreeDe('talents', talentId, cat) ?? {};
  const porteur = when && buildActorView(hero, cat);
  const manque = when ? conditionsManquantes(when, { flags: {}, gameTime: 0, party: [hero], caster: porteur }, cat) : [];
  if (manque.length) return { motif: 'progressionRefusee', qui: nomDe(hero), quoi, raison: { motif: 'conditionsManquantes', texte: dataLabel(garanti(refus, talentId, 'refus du Talent').texte), manque } };
  if (spec == null || !grantsArcaneDomain) return null;
  if (!domaineOuvertAuxGroupes(spec, groupesDe(hero, cat), cat)) return { motif: 'progressionRefusee', qui: nomDe(hero), quoi, raison: { motif: 'interditALEspece' } };
  const gate = arcaneDomainGate(hero, spec, cat, groupe);
  return gate.ok ? null : { motif: 'progressionRefusee', qui: nomDe(hero), quoi, raison: gate.reason };
}

/** Refus d'une dépense de `cost` PX que le héros n'a pas, ou `null`. Verdict UNIQUE des achats de progression (en tête
 *  du geste, avant le moteur) et de la vue d'avancement. */
export function refusDePx(hero: Combatant, cost: number): RaisonDuRefus | null {
  return (hero.xp ?? 0) < cost ? { motif: 'pxInsuffisantsDuHeros', qui: nomDe(hero), cout: cost } : null;
}

/** Les Talents dont `hero` peut se défaire (`rachat`), à leur prix, la Colère des dieux qu'ils attirent (`colereAuRachat`) et
 *  le refus de ses PX. CRB 021 l.35, l.81, l.171, l.350, l.470, l.746 */
export const talentsAQuitter = (hero: Combatant, cat: Catalogue): { talent: { id: string; spec?: string }; cout: number; colere?: true; refus: RaisonDuRefus | null }[] =>
  (hero.camp === 'groupe' ? hero.talents : []).flatMap(({ talentId, spec }) => {
    const { rachat: cout, colereAuRachat: colere } = entreeDe('talents', talentId, cat) ?? {};
    return cout === undefined ? [] : [{ talent: { id: talentId, ...(spec === undefined ? {} : { spec }) }, cout, ...(colere ? { colere } : {}), refus: refusDePx(hero, cout) }];
  });

/** Le prochain rang que le héros peut racheter. Le talent peut déjà avoir entièrement
 * levé la pénalité. LDB 10 l.50 ; LDB 18 l.261 ; CRB 021 l.25 ; CRB 038 l.260+280 */
export function entrainementDeLaMain(heros: Combatant, cat: Catalogue) {
  const perte = perteDeLaMainPrincipale(heros, cat);
  if (!perte || heros.camp !== 'groupe' || perte.reeducationMainSecondaire === 4 || !penaliteDeMainSecondaire(heros, cat)) return null;
  const cout = 100;
  const rang = ([1, 2, 3, 4] as const)[perte.reeducationMainSecondaire ?? 0];
  return { perte, rang, cout, refus: refusDePx(heros, cout) };
}

/** Refus de la prochaine Augmentation de `cible` : combat (`refusDepensePx`), mentor absent (`mentorRequis`), Compétence
 *  avancée fermée hors carrière, chiffrage `c` (`coutDeLAugmentation`, remise `remise` comprise), puis PX — ou `null`.
 *  Verdict UNIQUE d'`acheterLaCaracteristique`, d'`acheterLaCompetence` et de la vue d'avancement. LDB 07 l.89 ;
 *  CRB 018 l.69 */
export function refusDAugmentation(
  s: EtatDeLaDepense & Pick<Jeu, 'flags'>, hero: Combatant, cible: CibleDAugmentation, inCareer: boolean, remise = 0,
  c = coutDeLAugmentation(hero, cible, inCareer, remise, catalogueDu(s)),
): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  return refusDepensePx(s)
    ?? (mentorRequis(s, hero, inCareer, cat) ? { motif: 'charNeedsMentor', qui: nomDe(hero), quoi: cible } : null)
    ?? (cible.kind === 'competence' ? refusDeCompetenceHorsCarriere(hero, cible.competence, inCareer, cat) : null)
    ?? (c.ok ? refusDePx(hero, c.cout) : { motif: 'progressionRefusee', qui: nomDe(hero), quoi: cible, raison: c.raison });
}

/** La clé d'achat du sort `spellId` retenu sous `domaine` (`SortApprenable`), et son inverse : un sort sans Domaine s'achète
 *  sous le premier que le héros peut lui donner (`retenirLeSort`). HEPG 35 l.27 */
export function cleDuSortAApprendre({ spell, domaine }: Pick<SortApprenable, 'spell' | 'domaine'>): string {
  return refKey(spell.id, domaine);
}
export function sortDeLaCle(cle: string, cat: Catalogue): { sp: EntreeDuDataset<'spells'> | undefined; id: string; domaine?: string } {
  const { id, spec } = parseRefKey(cle);
  return { sp: entreeDe('spells', id, cat), id, ...(spec ? { domaine: spec } : {}) };
}

/** Le prix d'apprendre `sp` (`spellCost`, `full`) et le prix de CET achat (`cout`) sous la remise `discountXp`
 *  (ACE 93 l.55) ; `null` : le sort est déjà connu, inapprenable ou ignoré du `maitre`. */
export function prixDuSort(hero: Combatant, sp: EntreeDuDataset<'spells'>, opts: { discountXp?: number } & ApprentissageDuSort, cat: Catalogue = catalogueDuProcessus()): { full: number; cout: number } | null {
  const full = spellCost(hero, sp, cat, opts);
  if (full == null) return null;
  return { full, cout: opts.discountXp && full > 0 ? Math.min(full, Math.max(100, full - opts.discountXp)) : full };
}

const MOTIF_DU_VERDICT = { dejaConnu: 'sortDejaConnu', nonEligible: 'sortInapprenable', horsDuMaitre: 'sortInconnuDuMaitre' } as const satisfies Record<Exclude<VerdictApprentissage, 'eligible'>, string>;

/** Refus d'apprendre le sort de clé `cle` (`cleDuSortAApprendre`) : sort introuvable, déjà connu, inapprenable ou ignoré du
 *  `maitre`, nombre de sorts tenus de lui atteint (`plafondDesSorts`, un sort retenu sous plusieurs Domaines compté une
 *  fois), PX (remise `opts` comprise,
 *  `prixDuSort`), puis Maxi du Talent qui se reprend à chaque sort (`vautUnePrise`) — ou `null`. Verdict UNIQUE
 *  d'`acheterLeSort` et de son offre (`gesteDAchatDuSort`) ; le combat se refuse à part (`refusDepensePx`). */
export function refusDAchatDuSort(hero: Combatant, cle: string, opts: { discountXp?: number; maitre?: MaitreDesSorts } = {}, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  const { sp, id, domaine } = sortDeLaCle(cle, cat);
  if (!sp) return { motif: 'sortAbsent', id };
  const verdict = verdictApprentissage(hero, sp, cat, { domaine, maitre: opts.maitre });
  if (verdict !== 'eligible') return { motif: MOTIF_DU_VERDICT[verdict], qui: nomDe(hero), sort: { id: sp.id } };
  const plafond = plafondDesSorts(hero, opts.maitre, cat);
  const connus = hero.spells ?? [];
  if (plafond !== null && !connus.includes(sp.id) && connus.length >= plafond) return { motif: 'sortsDuMaitreAtteints', qui: nomDe(hero), n: plafond };
  const prix = prixDuSort(hero, sp, { ...opts, domaine }, cat)!;
  const manque = refusDePx(hero, prix.cout);
  if (manque) return manque;
  const talent = eligibleTalent(hero, sp, cat, domaine)!;
  return vautUnePrise(talent, sp) && prix.full > 0 && talentMaxReached(hero, talent.talentId, talent.spec, cat) ? { motif: 'talentMax' } : null;
}

/** L'Espèce de `hero` garde-t-elle sa vie entière la Carrière de sa naissance (`interdits.carriere`), et `careerId` en est-elle une
 *  autre ? Lustria 67 l.57 */
export const carrierePourLaVie = (hero: Combatant, careerId: string, cat: Catalogue): boolean =>
  careerId !== hero.career && entreeDe('species', hero.species, cat)?.interdits?.carriere === 'unique';

/** La Carrière `careerId` est-elle fermée à l'Espèce de `hero` (`carriereOuverteA`, `carrierePourLaVie`), ou, sans Espèce (une recrue de fiche),
 *  absente des carrières offertes à tous (`careersForSpecies`) ou réservée à d'autres races que la sienne (`CareerData.races`) ? LDB 05 l.275, l.310 ; CRB 048 l.72 */
function especeFermee(hero: Combatant, careerId: string, cat: Catalogue): boolean {
  const carriere = entreeDe('careers', careerId, cat);
  const espece = entreeDe('species', hero.species, cat);
  if (carrierePourLaVie(hero, careerId, cat)) return true;
  return carriere !== undefined && !(espece ? carriereOuverteA(carriere, espece, cat) : careersForSpecies(undefined, true, cat).some((c) => c.id === careerId) && (hero.species === undefined || (carriere.races?.some((race) => race === hero.species) ?? true)));
}

/** La Carrière `careerId` est-elle réservée à d'autres factions que celle de `hero` (`factionDe`, `carriereDeLaFaction`) ? MyEdO/game#5215 */
function factionFermee(hero: Combatant, careerId: string, cat: Catalogue): boolean {
  const carriere = entreeDe('careers', careerId, cat);
  return carriere !== undefined && !carriereDeLaFaction(carriere, factionDe(hero));
}

/** Le Niveau `niveau` est-il réservé (`races`) à d'autres peuples que celui de `hero` ? #7492 */
export function niveauFerme(hero: Combatant, niveau: NiveauDeCarriere, cat: Catalogue = catalogueDuProcessus()): boolean {
  const espece = entreeDe('species', hero.species, cat);
  return niveau.races !== undefined && !(espece && niveau.races.some((race) => race === espece.refChar.id));
}

/** La Carrière `careerId` est-elle de la Classe de celle de `hero`, ou en compte-t-elle pour lui (`carriereDeSaClasse`) ?
 *  LDB 07 l.144 ; CRB 021 l.440 */
export const memeClasse = (hero: Combatant, careerId: string, cat: Catalogue): boolean =>
  entreeDe('careers', hero.career, cat)?.class.id === entreeDe('careers', careerId, cat)?.class.id || carriereDeSaClasse(hero, careerId, cat);

/** Contexte d'un changement de Carrière de `hero` vers (`newCareer`, `newLevel`) : niveau courant validé (fourni par
 *  l'appelant), même Classe, entrée visée (`alternatif` : son id, absent pour le niveau d'origine) existante et ouverte, carrière
 *  prolongée à son rang, Talent que son parcours devrait donner, Saut de Niveau (`regleDeProgression`). LDB 07 l.137-148 ;
 *  CRB 021 l.171 ; #7492 */
export function contexteDeChangement(hero: Combatant, newCareer: string, newLevel: number, completed: boolean, cat: Catalogue = catalogueDuProcessus(), alternatif?: string, parActivite = false): CareerChangeContext {
  const cible = niveauVise(newCareer, newLevel, alternatif, cat);
  return {
    completed,
    sameClass: memeClasse(hero, newCareer, cat),
    parcours: parcoursManquant(hero, newCareer, cat),
    targetLevelExists: cible !== undefined,
    premierNiveau: premierNiveau(newCareer, cat)?.niveau,
    prolongement: prolongementManquant(hero, newCareer, cat),
    autreEntree: cible !== undefined && ligneDuHeros(hero, newCareer, cat).find((l) => l.niveau === newLevel)?.id !== cible.id,
    niveauFerme: cible !== undefined && niveauFerme(hero, cible, cat),
    gmJump: regleDeProgression(hero, 'progression-saut-de-niveau', cat),
    especeFermee: especeFermee(hero, newCareer, cat),
    factionFermee: factionFermee(hero, newCareer, cat),
    parActivite,
  };
}

/** Refus de changer de Carrière vers l'entrée visée (`contexteDeChangement`) : combat, cible fermée (`validateCareerChange`),
 *  puis PX — la raison que rend `changerDeCarriere`, ou `null`. Verdict UNIQUE du geste et de la vue d'avancement. */
export function refusDeChangerDeCarriere(
  s: EtatDeLaDepense, hero: Combatant, newCareer: string, newLevel: number, completed: boolean, alternatif?: string, parActivite = false,
): RaisonDuRefus | null {
  const v = validateCareerChange(hero, newCareer, newLevel, contexteDeChangement(hero, newCareer, newLevel, completed, catalogueDu(s), alternatif, parActivite));
  return refusDepensePx(s) ?? (v.ok ? refusDePx(hero, v.cost) : { motif: 'careerRefused', qui: nomDe(hero), raison: v.reason });
}
