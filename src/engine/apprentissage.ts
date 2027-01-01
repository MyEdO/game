/** Apprendre entre deux aventures : l’entraînement, son tuteur et les Talents à prendre. */
import { PA_PER_SC } from './money';
import type { CharKey, Combatant, SkillInstance } from './types';
import type { Formula } from './ops/formules';
import type { Prix } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { testeDeLaCle } from './skills';
import { refCouvre, memeSpecialisation } from '../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, entreeDeLEdition, type Catalogue, type EntreeDuDataset, estPropose } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { levelsForCareer, ligneDuHeros } from '../data/schemas/catalogue/porteurs';
import { talentSlotsUpTo, designationsFor, skillSlots, refKey, slotCovers, parseRefKey, refusDeLaPrise } from './careerSlots';
import { contexteDeCarriere, coutDuTalent, coutDeLAugmentation, inCareerChar, secretFerme, type CibleDAugmentation } from './advancement';
import { cleDeProgression, modeleDe } from './modeleDeProgression';
import { competenceEnCarriere, talentEnCarriere, talentsVendusParListe } from './talentEffects';
import { CHAR_KEYS } from './types';
import { parLibelle } from '../lib/ordre.mjs';
import { type ActivityDef, testsDeLActivite } from './equipageDEtape';

/** Ce qu'enseigne un tuteur : un Talent à `talent` PX, ou une Augmentation d'Entraînement. */
type DemandeAuTuteur = { talent: number } | { entrainement: Pick<EntrainementOption, 'advanced' | 'xpCost'> };

/** Le nom de la valeur liée que définit le prix d'un tuteur (`prixDuTuteur`). */
const VALEUR_DU_TUTEUR = 'tuteur';

/** Le prix du tuteur de `hero` pour `demande`, en sous de cuivre, payé par le héros : une valeur liée que son dé définit,
 *  tirée à la porte. LDB 23 l.70, l.134 ; CRB 048 l.216, l.226 */
export function prixDuTuteur(hero: Combatant, demande: DemandeAuTuteur): Prix {
  const { apprentissage, entrainement } = modeleDe(hero);
  const de: Formula = 'talent' in demande
    ? { times: { of: { dice: { n: apprentissage.tuteur.des * tranchesDuTuteur(apprentissage.tuteur.parTranche, demande.talent), sides: apprentissage.tuteur.faces } }, facteur: PA_PER_SC } }
    : {
      times: {
        of: { sum: [demande.entrainement.xpCost, ...(entrainement.tuteur.des > 0 ? [{ dice: { n: entrainement.tuteur.des, sides: entrainement.tuteur.faces } }] : [])] },
        facteur: demande.entrainement.advanced ? entrainement.avancee : 1,
      },
    };
  return { montant: { brass: { tire: VALEUR_DU_TUTEUR, de } }, payeur: 'heros' };
}

/** Tranches de `parTranche` PX d'un Talent à `xpCost` PX (`null` : une seule). LDB 23 l.70 ; CRB 048 l.226 */
const tranchesDuTuteur = (parTranche: number | null, xpCost: number): number => (parTranche === null ? 1 : Math.max(1, Math.ceil(xpCost / parTranche)));

/** Une Avance que l'Activité d'Entraînement propose : une Caractéristique ou une Compétence. */
export type EntrainementOption = EntrainementCommun & (
  | { kind: 'caracteristique'; id: CharKey; spec?: undefined }
  | { kind: 'competence'; id: string; spec?: string }
);
interface EntrainementCommun {
  label: string;
  /** Compétence Avancée, que le tuteur fait payer davantage (`prixDuTuteur`) — toujours false pour une
   *  Caractéristique. LDB 23 l.134 ; CRB 048 l.216 */
  advanced: boolean;
  /** Augmentations déjà acquises (0 si la Compétence n'est pas encore connue). */
  advances: number;
  /** Coût en PX de la PROCHAINE Augmentation, coût hors carrière (`coutDeLAugmentation`). */
  xpCost: number;
  /** Le prix du tuteur (`prixDuTuteur`). */
  tuteur: Prix;
}

/** La clé d'une option d'Entraînement : l'id de la Compétence et sa spécialisation, ou la Caractéristique, que nul id de
 *  Compétence ne recouvre (`refKey`). */
export const cleDEntrainement = (o: Pick<EntrainementOption, 'id' | 'spec'>): string => refKey(o.id, o.spec);

/** Le libellé d'une option d'Entraînement, lu de sa clé (`cleDEntrainement`), la voie de Test qu'elle désigne
 *  (`testeDeLaCle`). */
export const libelleDEntrainement = (o: Pick<EntrainementOption, 'id' | 'spec'>, cat: Catalogue = catalogueDuProcessus()): string =>
  testSkillLabel(testeDeLaCle(cleDEntrainement(o)), cat);

/** Options d'Entraînement : Compétences et Caractéristiques HORS carrière seulement — celles DE carrière s'achètent
 *  par l'Avancement normal (`buySkillAdvance`/`buyCharAdvance`), sans tuteur à payer ; une Compétence à
 *  Spécialisations liste UNE option par spec ; une Augmentation que `coutDeLAugmentation` ne chiffre pas n'est pas offerte.
 *  LDB 09 l.42 ; LDB 23 l.130-134 ; CRB 048 l.216 */
export function entrainementOptions(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): EntrainementOption[] {
  const { skillSlots: sSlots, careerChars, designations } = contexteDeCarriere(hero, hero.career ?? '', hero.careerLevel ?? 1, cat);
  /** Le chiffrage et le tuteur de l'option hors carrière `cible` déjà acquise `advances` points, ou rien sans
   *  chiffrage. */
  const chiffree = (cible: CibleDAugmentation, advanced: boolean, advances: number) => {
    const c = coutDeLAugmentation(hero, cible, false, undefined, cat);
    if (!c.ok) return [];
    return [{ advanced, advances, xpCost: c.cout, tuteur: prixDuTuteur(hero, { entrainement: { advanced, xpCost: c.cout } }) }];
  };

  const chars: EntrainementOption[] = CHAR_KEYS
    .filter((k) => !inCareerChar(careerChars, k))
    .flatMap((k) => chiffree({ kind: 'caracteristique', char: k }, false, hero.charAdvances?.[k] ?? 0).map((c) => ({
      kind: 'caracteristique' as const, id: k, label: libelleDEntrainement({ id: k }, cat), ...c,
    })));

  const skillOptions: EntrainementOption[] = [];
  for (const s of collectionDuCatalogue('skills', cat)) {
    const specs = poolDeSpecs(s, cat); // options OFFERTES au joueur (Entraînement)
    for (const spec of specs.length ? specs : [undefined]) {
      if (competenceEnCarriere(hero, sSlots, designations, s.id, spec, cat).statut != null) continue; // de carrière → Avancement normal
      const known = hero.skills.find((k) => k.id === s.id && memeSpecialisation(k.spec, spec));
      for (const c of chiffree({ kind: 'competence', competence: { id: s.id, spec } }, s.acces === 'avancee', known?.advances ?? 0)) {
        skillOptions.push({ kind: 'competence' as const, id: s.id, spec, label: libelleDEntrainement({ id: s.id, spec }, cat), ...c });
      }
    }
  }
  return [...chars, ...skillOptions.sort((a, b) => parLibelle(a.label, b.label))];
}

/** Les trois dépôts d'une Opération bancaire (LDB 23 l.166-168). */
export type GenreDeDepot = 'investir' | 'planque' | 'mecenat';
/** Les dépôts tenus en banque ou en planque, que le retrait peut perdre. */
type DepotRetirable = Exclude<GenreDeDepot, 'mecenat'>;

/** Seuil de perte d'un dépôt au retrait : l'Indice borné à 1-10 pour un investissement (LDB 23 l.166),
 *  10 pour une planque (LDB 23 l.168), sauf `rate` positionné (MDG 80 l.29 : 50 pour la Planque liée à
 *  une Carte marine). */
export function seuilDePerteBancaire(kind: DepotRetirable, rate: number): number {
  if (kind === 'investir') return Math.max(1, Math.min(10, rate));
  return rate > 0 ? rate : 10;
}

/** Retrait bancaire (LDB 23 l.166-168) : `roll` = le 1d100 du retrait, perdu à `seuilDePerteBancaire` ou moins. */
export function bankWithdrawOutcome(kind: DepotRetirable, rate: number, roll: number): 'perdu' | 'recu' {
  return roll <= seuilDePerteBancaire(kind, rate) ? 'perdu' : 'recu';
}

/** Pourcentage d'intérêts d'un dépôt `kind` à l'Indice `rate`. LDB 23 l.166, l.168 */
export function tauxDInteretBancaire(kind: DepotRetirable, rate: number): number {
  return kind === 'planque' ? 0 : Math.max(1, Math.min(10, rate));
}

/** Somme d'un dépôt récupéré avec ses intérêts (`tauxDInteretBancaire`). LDB 23 l.166, l.168 */
export function bankPayout(kind: DepotRetirable, amountBrass: number, rate: number): number {
  return amountBrass + Math.floor((amountBrass * tauxDInteretBancaire(kind, rate)) / 100);
}

// ── Catalogues des Activités (pour des sélecteurs UI alimentés par la DONNÉE — fini la saisie
//    du libellé exact). Tout reste cité ; les arbitrages « jeu sans MJ » sont documentés. ──────

/** Les Compétences (≥ 1 avance) du héros `c` que couvre une voie du Test de l'Activité `def`, dans l'ordre de sa fiche.
 *  LDB 23 l.74 ; CRB 048 l.100 */
export const metiersAppris = (c: Combatant, def: Pick<ActivityDef, 'resolution'>): SkillInstance[] => competencesApprises(c, testsDeLActivite(def));

/** Les Compétences (≥ 1 avance) du héros `c` que couvre l'une des `voies`, dans l'ordre de sa fiche. LDB 23 l.74 ; VDM 75 l.238-247 */
export function competencesApprises(c: Combatant, voies: readonly { skill?: Parameters<typeof refCouvre>[0] }[]): SkillInstance[] {
  return c.skills.filter((s) => (s.advances ?? 0) > 0 && voies.some((t) => !!t.skill && refCouvre(t.skill, s)));
}

/** Un Talent que l'Activité d'Apprentissage propose, avec son coût en PX et le prix de son tuteur. */
export interface LearnOption {
  /** `id` STABLE du Talent, et sa spécialisation, que porte `cleDuTalentAApprendre`. */
  id: string;
  spec?: string;
  label: string;
  /** Coût PX de la PROCHAINE acquisition (`coutDuTalent`). */
  xpCost: number;
  /** Le prix du tuteur (`prixDuTuteur`). */
  tuteur: Prix;
}

/** Talents apprenables par Apprentissage hors carrière : ni offerts par la Carrière jusqu'au Niveau atteint (eux
 *  s'achètent par l'Avancement), ni vendus par une liste (`talentsVendusParListe`), ni fermés au héros (`refusDeLaPrise`), ni d'un livre écarté (`estPropose`), ni d'un secret du métier (`secretFerme`), ni déjà pris quand le modèle n'enseigne que le premier
 *  niveau, ni source de magie à spécialisation (`combat.castingKind`) ; un Talent à spécialisation en compte une option par spécialisation du pool.
 *  LDB 23 l.66 ; CRB 048 l.224 */
export function learnableTalents(hero: Combatant, cat: Catalogue = catalogueDuProcessus()): LearnOption[] {
  const apprendre = learnOptionWith(hero, cat);
  return collectionDuCatalogue('talents', cat).flatMap((t) => specsAApprendre(t, cat).flatMap((spec) => apprendre(t, spec) ?? [])).sort((a, b) => parLibelle(a.label, b.label));
}

/** La clé d'une option d'Apprentissage : la référence du Talent et de sa spécialisation (`refKey`), que lisent `echecsDApprentissage`
 *  et le choix `interlude.talent`. */
export const cleDuTalentAApprendre = (o: Pick<LearnOption, 'id' | 'spec'>): string => refKey(o.id, o.spec);

/** L'option de `learnableTalents` de clé `cle` (`cleDuTalentAApprendre`), ou `undefined` (Talent inconnu ou non apprenable). */
export function learnOptionOf(hero: Combatant, cle: string, cat: Catalogue = catalogueDuProcessus()): LearnOption | undefined {
  const { id, spec } = parseRefKey(cle);
  const t = entreeDe('talents', id, cat);
  return t && specsAApprendre(t, cat).includes(spec) ? learnOptionWith(hero, cat)(t, spec) : undefined;
}

/** Les spécialisations du Talent `t` que l'Apprentissage enseigne, `undefined` d'un Talent qui n'en a pas ; aucune d'une
 *  source de magie à spécialisation (`combat.castingKind`). LDB 23 l.66 ; LDB 46 l.180 */
export function specsAApprendre(t: EntreeDuDataset<'talents'>, cat: Catalogue): (string | undefined)[] {
  const specs = poolDeSpecs(t, cat);
  return !specs.length ? [undefined] : t.combat?.castingKind ? [] : specs;
}

/** Ce qu'un tuteur de la geôle enseigne : le Talent, ou la Compétence, que tient à l'un de ses niveaux une carrière qui s'y
 *  pratique (`enGeole`) ; jamais une Caractéristique. DSLF 094 l.9, l.11 */
export function enseignementDeLaGeole(cat: Catalogue = catalogueDuProcessus()): (cible: LearnOption | EntrainementOption) => boolean {
  const niveaux = collectionDuCatalogue('careers', cat).filter((c) => c.enGeole).map((c) => levelsForCareer(c.id, cat));
  const talents = niveaux.flatMap((l) => talentSlotsUpTo(l, Infinity, cat));
  const competences = niveaux.flatMap((l) => skillSlots(l, Infinity, cat));
  return (cible) => ('kind' in cible
    ? cible.kind === 'competence' && competences.some((slot) => slotCovers(slot, cible.id, cible.spec, cat))
    : talents.some((slot) => slotCovers(slot, cible.id, cible.spec, cat)));
}

function learnOptionWith(hero: Combatant, cat: Catalogue): (t: EntreeDuDataset<'talents'>, spec: string | undefined) => LearnOption | undefined {
  const slots = talentSlotsUpTo(ligneDuHeros(hero, hero.career ?? '', cat), hero.careerLevel ?? 1, cat);
  const desig = designationsFor(hero, hero.career ?? '', cat);
  const edition = cleDeProgression(hero);
  const vendus = talentsVendusParListe(cat);
  return (t, spec) => {
    if (vendus.has(t.id) || !estPropose(t, cat)) return undefined;
    if (!entreeDeLEdition(t, collectionDuCatalogue('talents', cat), edition, cat)) return undefined;
    if (talentEnCarriere(hero, slots, desig, t.id, spec, undefined, cat) != null) return undefined; // de carrière → Avancement
    if (refusDeLaPrise(hero, { id: t.id, spec }, cat) || secretFerme(hero, 'talent', t.id, cat)) return undefined;
    if (modeleDe(hero).apprentissage.premierNiveauSeul && hero.talents.some((x) => x.talentId === t.id)) return undefined;
    const xpCost = coutDuTalent(hero, t.id, spec, cat);
    return { id: t.id, ...(spec === undefined ? {} : { spec }), label: refLabel('talents', { id: t.id, spec }, undefined, cat), xpCost, tuteur: prixDuTuteur(hero, { talent: xpCost }) };
  };
}
