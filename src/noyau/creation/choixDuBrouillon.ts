/** Les choix du brouillon : dotation, sorts, avances et refus. */
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { sortsRetenus } from '../../engine/sortsDuPnj';
import { fabriqueLocale, type FabriqueDId } from '../../engine/fabriqueDId';
import { tableTotale } from '../../lib/tableTotale';
import { CharKey, CHAR_KEYS, Combatant, type ReferenceDeCouleur } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import {
  randomSpeciesTable,
  validatePointBuy,
  type JetsDuPhysique,
  desDuTrait,
  seLanceUnAUn,
  TRAITS_CHIFFRES,
  traitsDuPhysique,
  valeurDuJet,
} from '../../engine/creation';
import { admetLeSexe } from '../../engine/factions';
import { heroDesChoix, optionsDesTalentsDEspece, poseDeLaVariante } from '../../engine/character';
import { ageAuJet, ageDesOptions, appliquerLesOptions, pointsSupplementaires } from '../../engine/optionsDeCreation';
import { adresseDeCreation, deFamille, type AdresseDeCreation } from '../../engine/adresseDeCreation';
import { resolveTrappingChoices } from '../../engine/trappingChoices';
import { refKey, incompatibiliteDe } from '../../engine/careerSlots';
import { varianteDe, tableDeCarrieres } from '../../data/schemas/catalogue/carrieresAleatoires';
import { modeleDe } from '../../engine/modeleDeProgression';
import { procedureDe } from './procedure';
import { dataLabel } from '../../data/schemas/dataLabel';
import { advancementLabel, refLabel } from '../../data/schemas/catalogue/libelles';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { documentDeRace, starDie, tableDeTalents } from '../../data/schemas/catalogue/creation';
import { banqueDeNoms } from '../../engine/names';
import { plageNaturelle, totalDuDe, type DiceSpec } from '../../engine/dice';
import { ecrireLesGrimoires } from '../../engine/grimoire';
import { resoudreLesDotations } from '../../engine/items/dotations';
import { deDeLaTableTiree } from '../../engine/tables';
import { sexeSchema, type Sexe } from '../../data/schemas/grammaire/valeurs/apparence';
import {
  accesOuvert,
  careerCharKeys,
  carrieresDeLEspece,
  carrieresOffertes,
  type CreatorDraft,
  culteDeLaSubstitution,
  dotationsDuBrouillon,
  draftLevel,
  draftSpecies,
  especesOffertes,
  gainDeCarriere,
  horsAdresses,
  languesDEspece,
  optionsDuBrouillon,
  prisesDuBrouillon,
  quotasDEspece,
  sansLAgeDOption,
  variantesOffertes,
} from './tiragesDuBrouillon';
import {
  attendSaSpec,
  augmentationsVecues,
  avecLaCarriereVecue,
  caracteristiquesTirees,
  careerSkillEntries,
  choixDeSortsDuBrouillon,
  competencesVecues,
  desDesDotations,
  destineeDuBrouillon,
  draftChars,
  gainDesCaracteristiques,
  ilManqueUnDe,
  mutationDOptionATirer,
  plafondDeLaCompetence,
  pointsARepartir,
  probeHero,
  rangeesVecuesDuBrouillon,
  rangeeVecue,
  type RangeeVecue,
  refusDeLEchange,
  refusDeLEntrepriseDuBrouillon,
  refusDuTalentDeCarriere,
  reservesDeDepart,
  speciesTalentChoiceEntries,
  speciesTalentsAcquis,
  talentsDEspece,
  tiragesDeTalentAFaire,
  tiragesSansUtilisation,
  unresolvedTrappingSlots,
  utilisationsOctroyees,
  ventilation,
  xpTotal,
} from './brouillon';

/** Prend la rangée `rangee` de l'option `id`, ou la rend (`null`) : l'âge et la répartition de Destin et de Résilience que
 *  l'ancienne tenait se vident, comme l'utilisation des Talents octroyés ; un âge sans dé part de sa borne basse. Une rangée que
 *  le brouillon n'offre pas le laisse INCHANGÉ. DPG 19 l.99 ; HEPG 20 l.9-26 */
export function withOption(d: CreatorDraft, id: string, rangee: string | null, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const offerte = optionsDuBrouillon(d, cat).find((o) => o.option.id === id);
  if (!offerte || !accesOuvert(offerte.seuil, d.options?.[id]) || (rangee !== null && !offerte.option.rangees.some((r) => r.id === rangee))) return d;
  if ((d.options?.[id]?.rangee ?? null) === rangee) return d;
  const { rangee: _rangee, ...etat } = d.options?.[id] ?? {};
  const pose: CreatorDraft = {
    ...sansLAgeDOption(d, cat),
    options: { ...d.options, [id]: { ...etat, ...(rangee !== null && { rangee }) } },
    specChoices: horsAdresses(d.specChoices, (a) => deFamille(a, 'option')),
  };
  const age = ageDesOptions(prisesDuBrouillon(pose, cat));
  const { total, quota } = repartition(pose, 'destin', cat);
  return {
    ...pose,
    ...(age && { age: age.de ? undefined : age.min, height: undefined, yeux: undefined, cheveux: undefined, jetsDuPhysique: undefined }),
    ...(total > quota && { fateSplit: { fate: 0, resilience: 0 } }),
  };
}

/** Option `v` de l'emplacement de dotation `adresse` (`ChoixDeDotation`) ; le total de chaque dotation à dés que ce choix
 *  retire ou fait naître (`desDesDotations`) se vide. */
export function withTrappingChoice(d: CreatorDraft, adresse: AdresseDeCreation, v: number | string, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const apres = { ...d, trappingChoices: { ...d.trappingChoices, [adresse]: v } };
  if (!d.jetsDesDotations) return apres;
  const avant = new Set<string>(desDesDotations(d, cat).map((x) => x.adresse));
  const restent = new Set<string>(desDesDotations(apres, cat).map((x) => x.adresse).filter((a) => avant.has(a)));
  return { ...apres, jetsDesDotations: horsAdresses(d.jetsDesDotations, (a) => !restent.has(a)) };
}

// ── 6) Détails ──
/** Les champs d'état civil du brouillon, saisis par le joueur. */
export type EtatCivil = Pick<CreatorDraft, 'label' | 'motivation' | 'age' | 'height' | 'yeux' | 'cheveux'>;
/** Pose `patch` sur l'état civil ; une clé à `undefined` efface le trait facultatif. */
export function withEtatCivil(d: CreatorDraft, patch: Partial<EtatCivil>): CreatorDraft {
  return { ...d, ...patch };
}

/** LDB 06 l.387, l.400, l.426-438 */
export function choixDesYeux(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): {
  couleurs: ReferenceDeCouleur[];
  premierePourUnePaire: ReferenceDeCouleur | undefined;
} {
  const colonne = draftSpecies(d, cat)?.refChar.id;
  if (!colonne) return { couleurs: [], premierePourUnePaire: undefined };
  const yeux = documentDeRace(colonne, cat).yeux;
  const couleurs = yeux.entries.filter((rangee) => !rangee.choixLibre).map(({ id }) => ({ id, colonne }));
  const actuelle = d.yeux?.[0];
  const premierePourUnePaire = yeux.tirages === 2 && actuelle && 'id' in actuelle && actuelle.colonne === colonne
    ? couleurs.find((c) => c.id === actuelle.id)
    : undefined;
  return { couleurs, premierePourUnePaire };
}

/** LDB 06 l.387 */
export function withCouleurDesYeux(d: CreatorDraft, rang: 0 | 1, id: string | null, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const { couleurs, premierePourUnePaire } = choixDesYeux(d, cat);
  const couleur = couleurs.find((c) => c.id === id);
  if (rang === 0) {
    if (!couleur) return d;
    const seconde = d.yeux?.[1];
    return withEtatCivil(d, { yeux: seconde && seconde.colonne === couleur.colonne ? [couleur, seconde] : [couleur] });
  }
  if (!premierePourUnePaire || (id !== null && !couleur)) return d;
  return withEtatCivil(d, { yeux: couleur ? [premierePourUnePaire, couleur] : [premierePourUnePaire] });
}

/** Les sexes offerts au brouillon `d` : ceux que la faction qu'il rejoint admet (`admetLeSexe`). MyEdO/game#5215 */
export const sexesAdmis = (d: Pick<CreatorDraft, 'faction'>, cat: Catalogue = catalogueDuProcessus()): Sexe[] =>
  sexeSchema.options.filter((s) => admetLeSexe(d.faction, s, cat));

/** Sexe `sex` de l'apparence ; hors des sexes offerts (`sexesAdmis`), le brouillon est INCHANGÉ ; en changer vide les rangs
 *  du nom (`jetsDuNom`), dont la banque dépend, le nom écrit reste. LDB 06 l.305-317 */
export function withSexe(d: CreatorDraft, sex: Sexe, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  if (!sexesAdmis(d, cat).includes(sex)) return d;
  return { ...d, apparence: { ...d.apparence, sex }, jetsDuNom: sex === d.apparence.sex ? d.jetsDuNom : undefined };
}

/** `d` à destination de la faction `faction` (absente : aucune), au premier sexe qu'elle admet si le sien ne l'est pas
 *  (`sexesAdmis`). MyEdO/game#5215 */
export function withFaction({ faction: _faction, ...sans }: CreatorDraft, faction: string | undefined, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  if (faction === undefined) return sans;
  const d = { ...sans, faction }, admis = sexesAdmis(d, cat);
  return admis.includes(d.apparence.sex) ? d : withSexe(d, admis[0], cat);
}
/** Sexe suivant des sexes offerts (`sexesAdmis`), en boucle. */
export function withSexeSuivant(d: CreatorDraft): CreatorDraft {
  const options = sexesAdmis(d);
  return withSexe(d, options[(options.indexOf(d.apparence.sex) + 1) % options.length]);
}
/** Le brouillon `d` aux rangs `rangs` tombés dans la banque de noms de la race `race`, un réservoir d'un seul élément lu
 *  sans dé ; le nom s'écrit au dernier rang (`banqueDeNoms`). LDB 06 l.305-317 ; NADJ 51 l.55-72 ; ADE II 08 l.224-281 */
export function avecLesRangsDuNom(d: CreatorDraft, race: string, rangs: readonly number[], cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const { reservoirs, nomAuxRangs } = garanti(banqueDeNoms(race, d.apparence.sex, cat), race, 'banque de noms');
  const lus = [...rangs];
  while (reservoirs[lus.length]?.length === 1) lus.push(1);
  const pose = { ...d, jetsDuNom: { race, rangs: lus } };
  return lus.length === reservoirs.length ? withEtatCivil(pose, { label: nomAuxRangs(lus) }) : pose;
}
/** Le brouillon `d` au nom à tirer dans la banque de la race de l'espèce, ou dans celle de son nom d'emprunt (`emprunt`,
 *  `nomDEmprunt` du document de race) ; sans espèce ni banque, le brouillon est INCHANGÉ. ADE II 08 l.226 */
export function nomATirer(d: CreatorDraft, emprunt = false, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const sp = draftSpecies(d, cat);
  const race = sp && (emprunt ? documentDeRace(sp.refChar.id, cat).nomDEmprunt?.id : sp.refChar.id);
  return race && banqueDeNoms(race, d.apparence.sex, cat) ? avecLesRangsDuNom(d, race, [], cat) : d;
}

/** Les jets du physique de l'espèce du brouillon `d`, dans leur ordre, chacun son trait et ses dés (`desDuTrait`, au jet
 *  déjà tombé) : l'âge, la taille, les yeux, les cheveux ; aucun sans espèce. L'âge d'une option prise se tire à ses dés, ou se
 *  saisit sans jet. LDB 06 l.385-452 ; HEPG 20 l.21-26 ; DPG 19 l.99 */
export function desDuPhysique(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): { trait: keyof JetsDuPhysique; de: DiceSpec }[] {
  const race = draftSpecies(d, cat)?.refChar.id;
  if (!race) return [];
  const age = ageDesOptions(prisesDuBrouillon(d, cat));
  return (['age', 'height', 'yeux', 'cheveux'] as const).flatMap((trait) =>
    (trait === 'age' && age ? (age.de ? [age.de] : []) : desDuTrait(trait, race, d.jetsDuPhysique?.[trait], cat)).map((de) => ({ trait, de })));
}
/** Le brouillon `d` au jet `jet` du trait `trait` de son physique, que le trait lit (`traitsDuPhysique`) ; un jet des yeux
 *  s'ajoute aux précédents, la face d'un trait chiffré lancé un à un aussi : il se lit à son dernier dé (`valeurDuJet`).
 *  LDB 06 l.385-452 */
export function avecLeJetDuPhysique(d: CreatorDraft, trait: keyof JetsDuPhysique, jet: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const race = garanti(draftSpecies(d, cat), d.speciesId, 'espèce du physique').refChar.id;
  if (trait === 'yeux') {
    const eyes = [...(d.jetsDuPhysique?.yeux ?? []), jet];
    const [premiere, seconde] = eyes.map((j) => traitsDuPhysique.yeux.lire(race, j, cat));
    return withEtatCivil({ ...d, jetsDuPhysique: { ...d.jetsDuPhysique, yeux: eyes } }, { yeux: seconde ? [premiere, seconde] : [premiere] });
  }
  if (trait === 'cheveux') return withEtatCivil({ ...d, jetsDuPhysique: { ...d.jetsDuPhysique, cheveux: jet } }, { cheveux: traitsDuPhysique.cheveux.lire(race, jet, cat) });
  const avant = d.jetsDuPhysique?.[trait];
  const tombe = typeof avant === 'object' ? [...avant, jet] : jet;
  const age = trait === 'age' ? ageDesOptions(prisesDuBrouillon(d, cat)) : undefined;
  return withEtatCivil({ ...d, jetsDuPhysique: { ...d.jetsDuPhysique, [trait]: tombe } }, { [trait]: age ? ageAuJet(age, jet) : valeurDuJet(trait, race, tombe, cat) });
}
/** L'âge `age` saisi dans la plage de l'option prise qui en exige un ; hors d'elle, ou sans option, le brouillon est INCHANGÉ. Son
 *  jet s'efface. HEPG 20 l.21-26 ; DPG 19 l.99 */
export function withAge(d: CreatorDraft, age: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const plage = ageDesOptions(prisesDuBrouillon(d, cat));
  if (!plage || age === d.age || age < plage.min || age > plage.max) return d;
  const { age: _jet, ...jets } = d.jetsDuPhysique ?? {};
  return withEtatCivil({ ...d, ...(d.jetsDuPhysique && { jetsDuPhysique: jets }) }, { age });
}
/** Le brouillon `d` au physique à tirer : ses jets s'effacent, un trait sans dé se lit aussitôt, un trait chiffré que sa
 *  règle lance un à un sous la procédure du brouillon (`seLanceUnAUn`) attend ses faces dans une liste, qu'un changement
 *  de règle ne défait pas, sauf l'âge d'une option prise ; sans espèce, le brouillon est INCHANGÉ. LDB 06 l.385-452 */
export function physiqueATirer(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const race = draftSpecies(d, cat)?.refChar.id;
  if (!race) return d;
  const ageDOption = ageDesOptions(prisesDuBrouillon(d, cat));
  const unAUn = TRAITS_CHIFFRES.filter((trait) => (trait !== 'age' || !ageDOption) && seLanceUnAUn(trait, race, d.procedure, cat));
  const vide = { ...d, jetsDuPhysique: unAUn.length ? tableTotale(unAUn, () => []) : undefined };
  return desDuPhysique(vide, cat).filter(({ de }) => de.n === 0).reduce<CreatorDraft>((b, { trait }) => avecLeJetDuPhysique(b, trait, 0, cat), vide);
}

export type StepId = 'species' | 'variante' | 'career' | 'options' | 'chars' | 'star' | 'skills' | 'trappings' | 'details' | 'presentation';

/** Étapes du créateur dans l'ordre — `star` insérée après `chars` quand la règle optionnelle ADE II
 *  `creation-signes-astraux` est active. SOURCE UNIQUE de l'ordre ET de la présence des étapes (le
 *  rendu et la validation en dérivent — plus d'index positionnel fragile). Étape 8 renommée
 *  « Présentation » (#393, arbitrage README maquettes : « le personnage se PRÉSENTE »). */
export function stepIds(d: Pick<CreatorDraft, 'procedure' | 'speciesId' | 'careerId'>, cat: Catalogue = catalogueDuProcessus()): StepId[] {
  const ids: StepId[] = ['species', 'career', 'chars', 'skills', 'trappings', 'details', 'presentation'];
  if (procedureDe(d).signeAstral && regle('creation-signes-astraux', cat)) ids.splice(3, 0, 'star');
  if (optionsDuBrouillon(d, cat).length) ids.splice(2, 0, 'options');
  // #6003
  if (variantesOffertes(d, cat).length) ids.splice(1, 0, 'variante');
  return ids;
}

/** L'étape de rang `i` de l'assistant du brouillon `d` ; au-delà de la dernière (la règle des signes astraux a retiré une
 *  étape), la dernière. */
export function etapeDeRang(d: Pick<CreatorDraft, 'procedure' | 'speciesId' | 'careerId'>, i: number, cat: Catalogue = catalogueDuProcessus()): StepId {
  const ids = stepIds(d, cat);
  return ids[i] ?? garanti(ids[ids.length - 1], i, 'dernière étape de l’assistant');
}

// ── Validation par étape ──
/** Contexte dérivé du brouillon, calculé UNE fois par validation et passé à l'étape. */
interface StepCtx { d: CreatorDraft; sp: ReturnType<typeof draftSpecies>; level: ReturnType<typeof draftLevel>; cat: Catalogue }

/**
 * Validateurs PAR étape — table TOTALE `Record<StepId, …>` : ajouter une étape à `StepId` force
 * son entrée ICI à la compilation. `star` et `presentation` n'imposent aucune saisie (`null`).
 */
const STEP_VALIDATORS: Record<StepId, (c: StepCtx) => RaisonDuRefus | null> = {
  species: ({ sp }) => (sp ? null : { motif: 'creationInachevee', reste: 'race' }),
  variante: ({ d, sp, cat }) => {
    if (d.variante === undefined) return { motif: 'creationInachevee', reste: 'variante' };
    return d.variante && sp && !poseDeLaVariante(sp, d.variante, cat) ? { motif: 'creationInachevee', reste: 'mutation' } : null;
  },
  career: ({ d, sp, level, cat }) => {
    if (!d.careerId) return { motif: 'creationInachevee', reste: 'carriere' };
    // La carrière reste offerte au brouillon (`carrieresOffertes`) : changer d'espèce ou rétablir le filtre ne laisse pas
    // passer une carrière hors liste.
    if (sp && !carrieresOffertes(d, cat).some((c) => c.id === d.careerId)) return { motif: 'carriereHorsEspece' };
    if (!level) return { motif: 'carriereSansNiveau1' };
    const quota = gainDeCarriere(d, cat).dotations ?? 0;
    if (d.dotationsDuNiveauSuivant.length > quota) return { motif: 'dotationsDuNiveauSuivant', n: quota, actuel: d.dotationsDuNiveauSuivant.length };
    return null;
  },
  options: ({ d, cat }) => {
    if (prisesDuBrouillon(d, cat).some((p) => mutationDOptionATirer(d, p.option.id, cat))) return { motif: 'creationInachevee', reste: 'mutation' };
    const sansUtilisation = utilisationsOctroyees(d, cat).find((u) => deFamille(u.adresse, 'option') && !d.specChoices[u.adresse]);
    if (sansUtilisation) return { motif: 'utilisationDuTalent', talent: { id: sansUtilisation.ref.id } };
    return refusDesCarrieresVecues(d, cat);
  },
  chars: ({ d, sp, cat }) => {
    if (!sp) return { motif: 'creationInachevee', reste: 'race' };
    if (d.charMode !== 'repartition' && !caracteristiquesTirees(d)) return { motif: 'creationInachevee', reste: 'caracteristiques' };
    if (d.charMode === 'repartition') {
      const v = validatePointBuy(d.pointBuy as Record<CharKey, number>, procedureDe(d).caracteristiques.points, pointsARepartir(d, cat));
      if (!v.ok) return { motif: 'repartitionDesPoints', raison: v.reason };
    }
    if (d.charMode === 'reassigne') {
      const idx = CHAR_KEYS.map((k) => d.assignment[k]);
      if (new Set(idx).size !== 10) return { motif: 'reassignationUnique' };
    }
    const augmentations = repartition(d, 'augmentation', cat);
    if (procedureDe(d).caracteristiques.quotaExact ? augmentations.total !== augmentations.quota : augmentations.total > augmentations.quota)
      return { motif: procedureDe(d).caracteristiques.quotaExact ? 'augmentationsDeCaracteristiques' : 'bonusDeCaracteristiques', n: augmentations.quota, actuel: augmentations.total };
    const destin = repartition(d, 'destin', cat);
    if (destin.total !== destin.quota) return { motif: 'destinEtResilience', n: destin.quota, actuel: destin.total };
    return null;
  },
  star: ({ d, cat }) => {
    const sansUtilisation = utilisationsOctroyees(d, cat).find((u) => deFamille(u.adresse, 'signe') && !d.specChoices[u.adresse]); // ADE II 18 l.26 ; LDB 09 l.40 ; LDB 10 l.17
    return sansUtilisation ? { motif: 'utilisationDuTalent', talent: { id: sansUtilisation.ref.id } } : null;
  },
  skills: ({ d, sp, cat }) => {
    if (!sp) return { motif: 'creationInachevee', reste: 'race' };
    return refusDesCompetencesDeRace(d, cat) ?? refusDesTalentsDeRace(d, cat) ?? refusDesCompetencesDeCarriere(d, cat) ?? refusDuTalentDeCarriere(d, cat) ?? refusDesSortsAuChoix(d, cat);
  },
  trappings: ({ d, cat }) => {
    if (ilManqueUnDe(d, 1, cat)) return { motif: 'creationInachevee', reste: 'bourse' };
    const unresolved = unresolvedTrappingSlots(d, cat);
    if (unresolved.length) return { motif: 'optionAChoisir', option: dataLabel(unresolved[0]!) };
    return d.entrepriseDeDepart ? refusDeLEntrepriseDuBrouillon(d, d.entrepriseDeDepart, cat) : null;
  },
  details: ({ d, cat }) => {
    if (!d.label.trim()) return { motif: 'creationInachevee', reste: 'nom' };
    // HEPG 20 l.21-26 ; DPG 19 l.99
    if (d.age === undefined && ageDesOptions(prisesDuBrouillon(d, cat))) return { motif: 'creationInachevee', reste: 'age' };
    return null;
  },
  presentation: () => null,
};

export function validateStep(d: CreatorDraft, id: StepId, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  return STEP_VALIDATORS[id]({ d, sp: draftSpecies(d, cat), level: draftLevel(d, 1, cat), cat });
}

const D_100: DiceSpec = { n: 1, sides: 100 };

/** Le refus d'un brouillon dont un jet gardé n'est pas un total naturel du dé qui l'a tiré ; `null` sinon. Un jet dont
 *  `cat` ne porte plus le dé pour `d` (espèce, variante, banque ou adresse absente) ne se juge pas. Le jet d'espèce d'une
 *  recrue (`especeParLaCarriere`), 1d(total) au total du moment du tirage, se juge au dé du Tableau, que ce total ne
 *  dépasse jamais (`rangeesAdmissibles`). LDB 04 l.91 ; LDB 05 l.208-212, LDB 06 l.21, l.168, l.236, l.258-264, l.305-317,
 *  LDB 06 l.385-452 ; AA 10 l.5-9 ; ADE II 18 l.9 ; #6048 */
export function refusDesJets(d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null {
  const tombe = (jet: number | undefined, de: DiceSpec = { n: 1, sides: 0 }) => {
    const { min, max } = plageNaturelle(de);
    return Number.isInteger(jet) && jet! >= min && jet! <= max;
  };
  const sp = draftSpecies(d, cat);
  const talents = (sp ? optionsDesTalentsDEspece(sp, d.speciesTalentChoices) : []).flatMap((option, i) => (option && 'table' in option
    ? Array.from({ length: option.pick }, (_, j) => ({ jets: d.jetsDesTalents[adresseDeCreation.especeTirage(i, j)] ?? [], de: tableDeTalents(option.table, cat).die }))
    : []));
  const banque = d.jetsDuNom && banqueDeNoms(d.jetsDuNom.race, d.apparence.sex, cat);
  // Le jet d'âge d'une option que `cat` ne tient plus ne se juge pas.
  const tenues = new Set<string>(prisesDuBrouillon(d, cat).map((p) => p.option.id));
  const ageOrphelin = Object.entries(d.options ?? {}).some(([id, o]) => o.rangee && !tenues.has(id));
  const physique = d.jetsDuPhysique ? desDuPhysique(d, cat).filter((x) => x.trait !== 'age' || !ageOrphelin) : [];
  const dansLeursDes = [...d.charFaces, ...d.facesDeLaBourse].every((face) => tombe(face, { n: 1, sides: 10 }))
    && (!d.speciesRoll || tombe(d.speciesRoll.roll, randomSpeciesTable(especesOffertes(d, cat), cat).die))
    && (!sp || d.careerRolls.every(({ id, roll, second }) => {
      const variante = second && varianteDe(id, sp, cat);
      return tombe(roll, tableDeCarrieres(sp.refCareer?.id, d.coastalSwap, cat).die) && (!variante || tombe(second.roll, deDeLaTableTiree(variante)));
    }))
    && (d.starRollValue === undefined || !collectionDuCatalogue('stars', cat).length || tombe(d.starRollValue, starDie(cat)))
    && talents.every(({ jets, de }) => jets.every((jet) => tombe(jet, de)))
    && desDesDotations(d, cat).every(({ adresse, de }) => d.jetsDesDotations?.[adresse] === undefined || tombe(d.jetsDesDotations[adresse], de))
    && (!banque || d.jetsDuNom!.rangs.every((rang, i) => tombe(rang, { n: 1, sides: banque.reservoirs[i]?.length ?? 0 })))
    && Object.values(d.options ?? {}).every(({ jet, vecues }) => (jet === undefined || tombe(jet, D_100))
      && (!sp || Object.values(vecues ?? {}).every((v) => !v.jet || tombe(v.jet.roll, tableDeCarrieres(sp.refCareer?.id, d.coastalSwap, cat).die))))
    && (d.jetDeLaDestinee === undefined || tombe(d.jetDeLaDestinee, D_100))
    && (!physique.length || Object.entries(d.jetsDuPhysique ?? {}).every(([trait, jets]) => {
      const des = physique.filter((x) => x.trait === trait);
      if (!des.length) return true;
      return [jets].flat().every((jet, i) => tombe(jet, des[i]?.de));
    }));
  return dansLeursDes ? null : { motif: 'personnageIllisible' };
}

/** Le refus des jets du brouillon `d` sous le catalogue `cat` (`refusDesJets`), sinon sa première étape invalide
 *  (`validateStep`) ; `null` s'il est complet. */
export const refusDuBrouillon = (d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null =>
  refusDesJets(d, cat) ?? stepIds(d, cat).map((id) => validateStep(d, id, cat)).find((e) => e !== null) ?? null;

// ── Construction finale ──
/** Le héros que bâtit le brouillon `d`, sous l'id `id` (absent : un id neuf de `idNeuf`) ; `idNeuf` forge aussi les uids de
 *  ses objets (`heroDesChoix`). Une dotation à dés sans total (`jetsDesDotations`) n'est pas matérialisée. LDB 06 l.236 */
export function buildHero(d: CreatorDraft, idNeuf: FabriqueDId, id: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Combatant {
  const sp = draftSpecies(d, cat);
  if (!sp) throw new Error('Aucune race choisie');
  const proc = procedureDe(d);
  const { pas } = proc.competencesDeCarriere;
  const horsPas = Object.entries(d.skillAdvances).find(([, v]) => v % pas !== 0);
  if (horsPas) throw new Error(`Compétence de carrière « ${horsPas[0]} » : ${horsPas[1]} points, hors du pas de ${pas} (CRB 014 l.21 ; CRB 015 l.7).`);
  const { base, augmentations } = ventilation(d);
  const chars = draftChars(d, cat);
  for (const [k, n] of Object.entries(base) as [CharKey, number][]) chars[k] += n;
  const jets = d.jetsDesDotations ?? {};
  const aTirer = new Set<string>(desDesDotations(d, cat).flatMap(({ adresse }) => (jets[adresse] === undefined ? [adresse] : [])));
  const dotations = resolveTrappingChoices(dotationsDuBrouillon(d, cat), d.trappingChoices ?? {}, cat)
    .filter(({ adresse }) => !aTirer.has(adresse))
    .map(({ adresse, ref }) => resoudreLesDotations([ref], (de) => totalDuDe(de, jets[adresse])));
  const prises = prisesDuBrouillon(d, cat);
  const hero = heroDesChoix({
    careerId: d.careerId,
    espece: sp,
    progression: proc.progression,
    reserves: reservesDeDepart(d, cat),
    langues: languesDEspece(d, cat),
    options: prises,
    augmentationsDonnees: [...augmentationsVecues(d, cat), ...talentsDEspece(d, cat).echanges.map(({ id, points }) => ({ ref: { id }, n: points }))],
    dotationsDuNiveauSuivant: d.dotationsDuNiveauSuivant,
    label: d.label.trim() || 'Aventurier',
    characteristics: chars,
    charAdvancesAlloc: augmentations,
    careerTalent: d.careerTalent,
    skillAdvances: d.skillAdvances,
    speciesSkillAdvances: { plus5: d.speciesPlus5, plus3: d.speciesPlus3 },
    speciesTalents: speciesTalentsAcquis(d, cat),
    specChoices: d.specChoices,
    starId: d.star,
    xpBonus: xpTotal(d, cat),
    dotations: { objets: dotations.flatMap((r) => r.objets), sommes: dotations.flatMap((r) => r.sommes), mentions: dotations.flatMap((r) => r.mentions) },
    choixDeDotation: d.trappingChoices,
    sortsChoisis: sortsRetenus(probeHero(d, true, true, cat), d.sortsChoisis, cat),

    variante: d.variante ? garanti(poseDeLaVariante(sp, d.variante, cat), d.variante.facultatif, 'variante offerte') : undefined,
    details: {
      age: d.age,
      height: d.height,
      yeux: d.yeux,
      cheveux: d.cheveux,
      ascendant: d.ascendant,
      dwellings: d.dwellings?.length ? d.dwellings : undefined,
    },
    motivation: modeleDe({ progression: proc.progression }).motivation ? entreeDe('motivations', d.motivation, cat)?.id : undefined,
    apparence: d.apparence,
    id,
    idNeuf,
  }, cat);
  appliquerLesOptions(hero, prises, pointsDeLEspece(d, cat) === 0, idNeuf, cat);
  if (d.star) hero.star = d.star;
  const faction = entreeDe('factions', d.faction, cat);
  if (faction) hero.faction = faction.id;
  if (d.entrepriseDeDepart) hero.entrepriseDeDepart = d.entrepriseDeDepart;
  ecrireLesGrimoires(hero, cat);
  const destinee = destineeDuBrouillon(d, cat)?.rangee;
  if (destinee) hero.destinee = { nature: 'table', rangee: destinee.id };
  const culteBorne = culteDeLaSubstitution(d, cat);
  if (culteBorne) hero.culteBorne = culteBorne;
  return hero;
}

/** Id du héros d'un aperçu de création (`apercuDuHeros`). */
export const ID_D_APERCU = 'preview';

/** Le héros que le brouillon `d` bâtirait, pour un APERÇU (fiche vivante, page de présentation) : une lecture, qui
 *  n'entre jamais dans l'état. Il ne prend donc ni id de héros neuf ni uid d'objet à la source de l'état : ses objets
 *  tirent leurs uids d'une fabrique locale jetable. #2907 */
export function apercuDuHeros(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): Combatant {
  return buildHero(d, fabriqueLocale(ID_D_APERCU), ID_D_APERCU, cat);
}

/** Le total déjà alloué des 40 Augmentations de carrière. */
export function careerAdvTotal(d: CreatorDraft, cat: Catalogue = catalogueDuProcessus()): number {
  return careerSkillEntries(d, cat).reduce((a, c) => a + (d.skillAdvances[c.cle] ?? 0), 0);
}

// ── Compteurs d'allocation (étapes 3 et 5) : valeur, bornes et écriture BORNÉE, lues par l'écran ET le geste ──
/** Un compteur d'allocation : la Caractéristique `k` des 100 Points (LDB 06 l.25), ses Augmentations de carrière
 *  (LDB 06 l.143), Destin ou Résilience (LDB 06 l.110), les Augmentations de la Compétence de carrière `cle`
 *  (LDB 06 l.219), ou celles de la Compétence `cle` d'une rangée vécue (HEPG 20 l.9). */
export type Compteur =
  | { genre: 'points'; k: CharKey }
  | { genre: 'augmentation'; k: CharKey }
  | { genre: 'destin'; k: 'fate' | 'resilience' }
  | { genre: 'competence'; cle: string }
  | { genre: 'vecue'; option: string; rangee: string; cle: string };
export type Repartition = Exclude<Compteur['genre'], 'vecue'>;

/** Les Points supplémentaires de l'espèce du brouillon, avant ses options. LDB 06 l.110 */
const pointsDeLEspece = (d: CreatorDraft, cat: Catalogue): number => (procedureDe(d).reservesDeLEspece ? draftSpecies(d, cat)?.fate.extra ?? 0 : 0);

/** Le total posé et le quota de la répartition `r` ; l'étape la valide quand ils sont égaux. */
export function repartition(d: CreatorDraft, r: Repartition, cat: Catalogue = catalogueDuProcessus()): { total: number; quota: number } {
  switch (r) {
    case 'points': {
      const { cles, total } = pointsARepartir(d, cat);
      return { total: cles.reduce((a, k) => a + d.pointBuy[k], 0), quota: total };
    }
    case 'augmentation': {
      const quota = procedureDe(d).caracteristiques.augmentationsDeCarriere + (gainDesCaracteristiques(d, cat).bonusDeCarriere ?? 0);
      return { total: Object.values(d.charAdvancesAlloc).reduce((a, b) => a + (b ?? 0), 0), quota: careerCharKeys(d, cat).length ? quota : 0 };
    }
    case 'destin':
      return { total: d.fateSplit.fate + d.fateSplit.resilience, quota: pointsSupplementaires(pointsDeLEspece(d, cat), prisesDuBrouillon(d, cat)) };
    case 'competence':
      return { total: careerAdvTotal(d, cat), quota: procedureDe(d).competencesDeCarriere.quota };
  }
}

export function valeurDuCompteur(d: CreatorDraft, c: Compteur): number {
  switch (c.genre) {
    case 'points': return d.pointBuy[c.k];
    case 'augmentation': return d.charAdvancesAlloc[c.k] ?? 0;
    case 'destin': return d.fateSplit[c.k];
    case 'competence': return d.skillAdvances[c.cle] ?? 0;
    case 'vecue': return d.options?.[c.option]?.vecues?.[c.rangee]?.skillAdvances[c.cle] ?? 0;
  }
}
/** Le pas du compteur `c` : celui du barème de carrière pour une Compétence, 1 sinon. CRB 015 l.7 */
export const pasDuCompteur = (d: CreatorDraft, c: Compteur): number => (c.genre === 'competence' || c.genre === 'vecue' ? procedureDe(d).competencesDeCarriere.pas : 1);

/** Les bornes du compteur `c` : les 100 Points dans les bornes de la procédure ; une Augmentation, Destin ou Résilience
 *  jusqu'à ce que reste de sa répartition, une Compétence de carrière au plus `plafondDeLaCompetence`. Une
 *  Caractéristique hors des Points (`pointsARepartir`) ou hors carrière (`careerCharKeys`) est bornée à 0. */
export function bornesDuCompteur(d: CreatorDraft, c: Compteur, cat: Catalogue = catalogueDuProcessus()): { min: number; max: number } {
  if (c.genre === 'points') return pointsARepartir(d, cat).cles.includes(c.k) ? procedureDe(d).caracteristiques.points : { min: 0, max: 0 };
  if (c.genre === 'augmentation' && !careerCharKeys(d, cat).includes(c.k)) return { min: 0, max: 0 };
  const { total, quota } = repartitionDuCompteur(d, c, cat);
  const plafond = plafondDuCompteur(d, c, cat);
  return { min: 0, max: Math.min(plafond, valeurDuCompteur(d, c) + quota - total) };
}

/** Le total posé et le quota de la répartition que règle le compteur `c`. HEPG 20 l.9 */
export function repartitionDuCompteur(d: CreatorDraft, c: Compteur, cat: Catalogue = catalogueDuProcessus()): { total: number; quota: number } {
  if (c.genre !== 'vecue') return repartition(d, c.genre, cat);
  const v = rangeeVecue(d, c.option, c.rangee, cat);
  return v ? { total: totalVecu(v), quota: v.quota } : { total: 0, quota: 0 };
}
const totalVecu = ({ carriere }: RangeeVecue): number => Object.values(carriere.skillAdvances).reduce((a, n) => a + n, 0);

/** Le plus que le compteur `c` porte, quoi qu'il reste de sa répartition. LDB 06 l.25, l.219 ; HEPG 20 l.9 */
export function plafondDuCompteur(d: CreatorDraft, c: Compteur, cat: Catalogue = catalogueDuProcessus()): number {
  switch (c.genre) {
    case 'points': return bornesDuCompteur(d, c, cat).max;
    case 'competence': return plafondDeLaCompetence(d, c.cle);
    case 'vecue': return rangeeVecue(d, c.option, c.rangee, cat)?.parCompetence ?? 0;
    case 'augmentation': case 'destin': return repartition(d, c.genre, cat).quota;
  }
}

/** Pose `v` au compteur `c` dans ses bornes (`bornesDuCompteur`) et à son pas (`pasDuCompteur`) ; une valeur hors bornes
 *  ou hors pas rend le brouillon INCHANGÉ, sauf une baisse vers le plancher. */
export function withCompteur(d: CreatorDraft, c: Compteur, v: number, cat: Catalogue = catalogueDuProcessus()): CreatorDraft {
  const { min, max } = bornesDuCompteur(d, c, cat);
  if (v < min || v % pasDuCompteur(d, c) !== 0 || (v > max && v > valeurDuCompteur(d, c))) return d;
  switch (c.genre) {
    case 'points': return { ...d, pointBuy: { ...d.pointBuy, [c.k]: v } };
    case 'augmentation': return { ...d, charAdvancesAlloc: { ...d.charAdvancesAlloc, [c.k]: v } };
    case 'destin': return { ...d, fateSplit: { ...d.fateSplit, [c.k]: v } };
    case 'competence': return { ...d, skillAdvances: { ...d.skillAdvances, [c.cle]: v } };
    case 'vecue': {
      const { carriere } = garanti(rangeeVecue(d, c.option, c.rangee, cat), c.rangee, 'rangée vécue');
      return avecLaCarriereVecue(d, c.option, c.rangee, { ...carriere, skillAdvances: { ...carriere.skillAdvances, [c.cle]: v } });
    }
  }
}

/** Le refus des rangées vécues : une Carrière offerte à chacune, ses points tous posés, chaque Compétence augmentée désignée.
 *  HEPG 20 l.9 */
function refusDesCarrieresVecues(d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null {
  const { pas } = procedureDe(d).competencesDeCarriere;
  const vecues = rangeesVecuesDuBrouillon(d, cat);
  const offertes = new Set<string>(vecues.length ? carrieresDeLEspece(d, cat).map((c) => c.id) : []);
  for (const v of vecues) {
    if (!v.carriere.careerId) return { motif: 'optionAChoisir', option: dataLabel(v.rangee.label) };
    if (!offertes.has(v.carriere.careerId)) return { motif: 'carriereHorsEspece' };
    const total = totalVecu(v);
    if (total !== v.quota) return { motif: 'augmentationsDeCarriere', n: v.quota / pas, actuel: total / pas };
    const sansSpec = competencesVecues(v, cat).find((c) => !c.designee && v.carriere.skillAdvances[c.cle]);
    if (sansSpec) return { motif: 'specialisationAChoisir', competence: dataLabel(advancementLabel('skills', sansSpec.ref, cat)) };
    const depassee = competencesVecues(v, cat).find((c) => (v.carriere.skillAdvances[c.cle] ?? 0) > v.parCompetence);
    if (depassee) return { motif: 'maxAugmentationsParCompetence', max: v.parCompetence / pas, competence: refLabel('skills', depassee.designee ?? { id: depassee.ref.id }, undefined, cat) };
  }
  return null;
}

// ── Étape 5 « Compétences & Talents » — refus PAR SOUS-ÉCRAN (5a/5b/5c, charte Atelier), SOURCE UNIQUE. ──
/** 5a — Compétences de race : quotas de la procédure posés, sans doublon, Spécialisations choisies (LDB 06 l.168). */
function refusDesCompetencesDeRace(d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null {
  const { plus5, plus3 } = quotasDEspece(d, cat);
  if (d.speciesPlus5.length !== plus5 || d.speciesPlus3.length !== plus3)
    return { motif: 'competencesDEspece', plus5, plus3 };
  const cles = [...d.speciesPlus5, ...d.speciesPlus3].map((r) => refKey(r.id, r.spec));
  if (new Set(cles).size !== cles.length) return { motif: 'competenceDEspeceDouble' };
  const sansSpec = [...d.speciesPlus5, ...d.speciesPlus3].find((r) => attendSaSpec(r, cat));
  if (sansSpec) return { motif: 'specialisationAChoisir', competence: refLabel('skills', sansSpec, undefined, cat) };
  return null;
}
/** Entrées d'espèce « A ou B » : un choix requis quand il y en a ; puis l'utilisation de chaque Talent d'espèce octroyé
 *  qui la laisse au choix (`utilisationsOctroyees`) ; enfin, un échange tenu contre un Talent tiré, refusé
 *  (`refusDeLEchange`). LDB 06 l.168 ; LDB 09 l.40 ; LDB 10 l.17-18 ; VDM 19 l.59 */
function refusDesTalentsDeRace(d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null {
  const ouvert = speciesTalentChoiceEntries(d, cat).find((e) => d.speciesTalentChoices[e.adresse] == null);
  if (ouvert) return { motif: 'optionAChoisir', option: dataLabel(advancementLabel('talents', ouvert.ref, cat)) };
  const sansUtilisationOctroyee = utilisationsOctroyees(d, cat).find((u) => deFamille(u.adresse, 'espece') && !d.specChoices[u.adresse]);
  if (sansUtilisationOctroyee) return { motif: 'utilisationDuTalent', talent: { id: sansUtilisationOctroyee.ref.id } };
  if (tiragesDeTalentAFaire(d, cat).length) return { motif: 'creationInachevee', reste: 'talents' };
  const [sansUtilisation] = tiragesSansUtilisation(d, cat);
  if (sansUtilisation) return { motif: 'utilisationDuTalentTire', talent: { id: sansUtilisation.ref.id } };
  for (const { id, adresse } of talentsDEspece(d, cat).echanges) {
    const raison = refusDeLEchange(d, id, adresse, cat);
    if (raison) return { motif: 'competencePrise', competence: { id }, raison };
  }
  return null;
}
/** 5b — les Augmentations de carrière réparties, à leur pas, au plus `plafondDeLaCompetence`, Spécialisations choisies.
 *  LDB 06 l.219 ; CRB 015 l.12, l.29 */
function refusDesCompetencesDeCarriere(d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null {
  const prise = careerSkillEntries(d, cat).find((c) => c.ref.choix != null && c.designee?.spec != null && !c.libre(c.designee.spec));
  if (prise?.designee) return { motif: 'competencePrise', competence: prise.designee, raison: { motif: 'takenByOther' } };
  const { total, quota } = repartition(d, 'competence', cat);
  const { plafond, pas } = procedureDe(d).competencesDeCarriere;
  if (total !== quota) return { motif: 'augmentationsDeCarriere', n: quota / pas, actuel: total / pas };
  const porteur = probeHero(d, true, undefined, cat);
  for (const c of careerSkillEntries(d, cat)) {
    const adv = d.skillAdvances[c.cle] ?? 0;
    const competence = c.designee ? refLabel('skills', c.designee, undefined, cat) : dataLabel(advancementLabel('skills', c.ref, cat));
    if (adv < 0 || adv > plafondDeLaCompetence(d, c.cle)) return { motif: 'maxAugmentationsParCompetence', max: plafond / pas, competence };
    if (adv % pas !== 0) return { motif: 'augmentationsParPas', pas, competence };
    if (adv > 0 && !c.designee) return { motif: 'specialisationAChoisir', competence };
    const avec = adv > 0 && c.designee ? incompatibiliteDe(porteur, { type: 'skill', id: c.designee.id }, cat) : null;
    if (avec && c.designee) return { motif: 'competencePrise', competence: c.designee, raison: { motif: 'incompatible', avec } };
  }
  return null;
}
/** Les sorts et les Prières au choix : exactement le quota de chaque liste (`choixDeSortsDuBrouillon`). */
function refusDesSortsAuChoix(d: CreatorDraft, cat: Catalogue): RaisonDuRefus | null {
  const liste = choixDeSortsDuBrouillon(d, cat).find((l) => l.retenus.length !== l.quota);
  return liste ? { motif: 'sortsAChoisir', liste: liste.libelle, n: liste.quota, actuel: liste.retenus.length } : null;
}

/** Trois sous-écrans de l'étape 5 (charte Atelier, dock d'onglets « a/b/c »). */
export type SkillsSub = 'race' | 'career' | 'talents';

/** Le refus du sous-écran `sub` de l'étape 5 : le sien, et non le premier blocage de `validateStep('skills')` ; `null`
 *  quand il est soldé. */
export function refusDuSousEcran(d: CreatorDraft, sub: SkillsSub, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (!draftSpecies(d, cat)) return { motif: 'creationInachevee', reste: 'race' };
  switch (sub) {
    case 'race': return refusDesCompetencesDeRace(d, cat);
    case 'career': return refusDesCompetencesDeCarriere(d, cat);
    case 'talents': return refusDesTalentsDeRace(d, cat) ?? refusDuTalentDeCarriere(d, cat) ?? refusDesSortsAuChoix(d, cat);
  }
}
