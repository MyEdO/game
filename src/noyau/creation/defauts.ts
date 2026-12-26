/**
 * Défauts de la création (#518) — PUR : applique étape par étape des choix VALIDES jusqu'à `upto` incluse, en
 * réutilisant les gestes/dérivations de `brouillon.ts` (jamais un chemin parallèle), et s'arrête au tirage qu'une étape
 * attend de la porte des jets, qu'il nomme. Le défaut d'un tirage est le tirage accepté. Consommé par la levée du noyau
 * (`creationEnCours.creerLaLevee`) et par le testkit des bancs (`remplir.testkit.ts`). #6118
 */
import {
  type CreatorDraft,
  type StepId,
  stepIds,
  draftSpecies,
  draftLevel,
  carrieresOffertes,
  especesOffertes,
  careerCharKeys,
  withCareer,
  caracteristiquesTirees,
  ilManqueUnDe,
  withEvenCareerSkillAdvances,
  withSpecies,
  withSpeciesSkillDefaults,
  withDefaultCareerTalent,
  withEtatCivil,
  careerSkillEntries,
  careerAdvTotal,
  tiragesDeTalentAFaire,
  tiragesSansUtilisation,
  specialisationsLibres,
  utilisationsOctroyees,
  pettySpellQuota,
  speciesSkillRefs,
  speciesSkillPick,
  withSpeciesSkillSpec,
  withCareerSkillSpec,
  speciesTalentChoiceEntries,
  attendSaSpec,
  probeHero,
  repartition,
  dotationsDuBrouillon,
  draftPorteur,
  withTrappingChoice,
  quotasDEspece,
  validateStep,
  rangeesDuTirageDEspece,
  nomATirer,
} from './brouillon';
import { garanti } from '../../lib/garanti';
import { gesteDeSpecialisation, rubriquesDeLaPage, tirerLaBourse, type GesteDuBrouillon } from './vueDeLaCreation';
import type { RaisonDuRefus } from '../../engine/journal';
import { procedureDe } from './procedure';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { magieMineureOuverte } from '../../engine/grimoire';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { CharKey } from '../../engine/types';
import { designer, libreDEspece } from '../../engine/character';
import { deFamille, type AdresseDeCreation, type FamilleDAdresse } from '../../engine/adresseDeCreation';
import {
  emplacementsDeDotation,
  emplacementTranche,
  estEmplacementRacine,
  sousEmplacementActif,
  valeursDeLEmplacement,
  type EmplacementDeDotation,
} from '../../engine/trappingChoices';

/** Un pas du remplissage : le brouillon rempli, et le tirage qu'il attend de la porte (`null` : aucun) ; ou le refus qui
 *  l'arrête. */
export type PasDuRemplissage = { brouillon: CreatorDraft; tirage: GesteDuBrouillon | null } | { refus: RaisonDuRefus };
type Remplisseur = (d: CreatorDraft, cat: Catalogue) => CreatorDraft | PasDuRemplissage;

/** Le geste de tirage `nom` que la page `page` du brouillon `d` offre. */
function tirageOffert(d: CreatorDraft, page: 'species' | 'career' | 'chars' | 'star' | 'skills.talents' | 'details', nom: GesteDuBrouillon['geste'], cat: Catalogue): GesteDuBrouillon | undefined {
  for (const r of rubriquesDeLaPage(d, page, undefined, cat)) if (r.genre === 'geste' && r.geste.geste === nom && r.refus === null) return r.geste;
  return undefined;
}

/** L'espèce : le tirage accepté (LDB 04 l.91 ; CRB 006 l.5-17), refusé si aucune espèce n'offre la carrière choisie ; la
 *  première offerte quand l'origine choisie les restreint (`admis`). */
function fillSpecies(d: CreatorDraft, cat: Catalogue): CreatorDraft | PasDuRemplissage {
  if (draftSpecies(d, cat)) return d;
  if (d.admis?.especes) return withSpecies(d, especesOffertes(d, cat)[0].id, cat);
  if (!rangeesDuTirageDEspece(d, cat).length) return { refus: { motif: 'aucuneEspece', carriere: { id: d.careerId } } };
  return { brouillon: d, tirage: garanti(tirageOffert(d, 'species', 'tirerLEspece', cat), d.seed, 'tirage de l’espèce offert') };
}

/** La carrière : le tirage accepté (LDB 05 l.210), sinon la première offerte. */
function fillCareer(d: CreatorDraft, cat: Catalogue): CreatorDraft | PasDuRemplissage {
  const sp = draftSpecies(d, cat);
  if (!sp || draftLevel(d, 1, cat)) return d;
  if (!d.careerRolls.length && !d.admis?.carrieres) return { brouillon: d, tirage: garanti(tirageOffert(d, 'career', 'tirerLaCarriere', cat), d.seed, 'tirage de la carrière offert') };
  const [premiere] = carrieresOffertes(d, cat);
  return premiere ? withCareer(d, premiere.id) : d;
}

/** Les Caractéristiques : les dix 2d10 tirés (LDB 05 l.337), les Augmentations de carrière réparties, le Destin. */
function fillChars(d: CreatorDraft, cat: Catalogue): CreatorDraft | PasDuRemplissage {
  if (!draftSpecies(d, cat)) return d;
  if (d.charMode !== 'repartition' && !caracteristiquesTirees(d)) {
    return { brouillon: d, tirage: garanti(tirageOffert(d, 'chars', 'tirerLesCaracteristiques', cat), d.seed, 'tirage des Caractéristiques offert') };
  }
  let cur = d;
  const keys = careerCharKeys(cur, cat);
  const { total, quota } = repartition(cur, 'augmentation', cat);
  if (keys.length && total !== quota) {
    const alloc: Partial<Record<CharKey, number>> = {};
    let remaining = quota;
    keys.forEach((k, i) => {
      const share = i === keys.length - 1 ? remaining : Math.floor(quota / keys.length);
      alloc[k] = share;
      remaining -= share;
    });
    cur = { ...cur, charAdvancesAlloc: alloc };
  }
  const destin = repartition(cur, 'destin', cat);
  if (destin.total !== destin.quota) cur = { ...cur, fateSplit: { fate: destin.quota, resilience: 0 } };
  return cur;
}

/** Le pas qui attend la spécialisation du Talent `cible` de `d` (`gesteDeSpecialisation`). LDB 09 l.40 ; LDB 10 l.17 */
const aSpecialiser = (d: CreatorDraft, cible: 'talentDeCarriere' | AdresseDeCreation): PasDuRemplissage => ({ brouillon: d, tirage: gesteDeSpecialisation(cible) });

/** L'adresse du premier Talent octroyé de la famille `famille` dont personne n'a choisi l'utilisation
 *  (`utilisationsOctroyees`). LDB 09 l.40 */
const octroiSansUtilisation = (d: CreatorDraft, famille: FamilleDAdresse, cat: Catalogue) =>
  utilisationsOctroyees(d, cat).find((u) => deFamille(u.adresse, famille) && !d.specChoices[u.adresse])?.adresse;

/** Le signe : le tirage accepté (ADE II 03 l.36), puis l'utilisation de chaque Talent qu'il octroie. ADE II 03 l.53 */
function fillStar(d: CreatorDraft, cat: Catalogue): CreatorDraft | PasDuRemplissage {
  if (!d.star) return { brouillon: d, tirage: garanti(tirageOffert(d, 'star', 'tirerLeSigne', cat), d.seed, 'tirage du signe offert') };
  const octroi = octroiSansUtilisation(d, 'signe', cat);
  return octroi ? aSpecialiser(d, octroi) : d;
}

function fillSkills(d: CreatorDraft, cat: Catalogue): CreatorDraft | PasDuRemplissage {
  const sp = draftSpecies(d, cat);
  if (!sp) return d;
  let cur = d;

  // 5a — Compétences de race : quotas + Spécialisations (1re libre du pool de l'emplacement).
  const quotas = quotasDEspece(cur, cat);
  if (cur.speciesPlus5.length !== quotas.plus5 || cur.speciesPlus3.length !== quotas.plus3) {
    cur = withSpeciesSkillDefaults(cur, cat);
  }
  for (const ref of speciesSkillRefs(cur, cat)) {
    const retenue = speciesSkillPick(cur, ref, cat);
    if (retenue && attendSaSpec(retenue, cat)) {
      const autres = [...cur.speciesPlus5, ...cur.speciesPlus3].filter((r) => r !== retenue);
      const libre = libreDEspece(sp, ref, autres, cat);
      cur = withSpeciesSkillSpec(cur, ref, designer('skill', ref, undefined, libre, undefined, cat).spec ?? '', cat);
    }
  }

  // Entrées d'espèce « A ou B » — première option.
  const speciesTalentChoices = { ...cur.speciesTalentChoices };
  for (const e of speciesTalentChoiceEntries(cur, cat)) speciesTalentChoices[e.adresse] ??= e.options[0];
  cur = { ...cur, speciesTalentChoices };
  const octroi = octroiSansUtilisation(cur, 'espece', cat);
  if (octroi) return aSpecialiser(cur, octroi);

  // Les Talents tirés, puis l'utilisation de chacun. LDB 05 l.484 ; LDB 10 l.17
  if (tiragesDeTalentAFaire(cur, cat).length) return { brouillon: cur, tirage: garanti(tirageOffert(cur, 'skills.talents', 'tirerLesTalents', cat), d.seed, 'tirage des Talents offert') };
  const [sansUtilisation] = tiragesSansUtilisation(cur, cat);
  if (sansUtilisation) return aSpecialiser(cur, sansUtilisation.adresse);

  // 5b — Compétences de carrière : répartition égale des Augmentations, 1re spécialisation libre des jokers dotés.
  if (careerAdvTotal(cur, cat) !== procedureDe(cur).competencesDeCarriere.quota) cur = withEvenCareerSkillAdvances(cur, cat);
  for (const { adresse } of careerSkillEntries(cur, cat)) {
    const c = careerSkillEntries(cur, cat).find((e) => e.adresse === adresse)!;
    if (!c.designee && (cur.skillAdvances[c.cle] ?? 0) > 0) cur = withCareerSkillSpec(cur, c, designer('skill', c.ref, undefined, c.libre, undefined, cat).spec ?? '', cat);
  }

  // 5c — Talent de carrière : `withDefaultCareerTalent`, puis sa spécialisation.
  cur = withDefaultCareerTalent(cur, cat);
  if (specialisationsLibres(cur, 'talentDeCarriere', cat).length) return aSpecialiser(cur, 'talentDeCarriere');

  // Sorts de Magie mineure inclus au Talent : les sorts retenus encore ouverts, complétés des premiers ouverts. LDB 10 l.714
  const quota = pettySpellQuota(cur, cat);
  if (quota && cur.pettySpells.length !== quota) {
    const minors = magieMineureOuverte(probeHero(cur, true, false, cat), cat);
    const retenus = cur.pettySpells.filter((id) => minors.includes(id));
    cur = { ...cur, pettySpells: [...retenus, ...minors.filter((id) => !retenus.includes(id))].slice(0, quota) };
  }
  return cur;
}

/** Le premier emplacement de dotation sans valeur du brouillon `d` : une racine non tranchée (`emplacementTranche`),
 *  ou l'emplacement qui la suit (`sousEmplacementActif`) dont la valeur manque. */
function emplacementOuvert(d: CreatorDraft, cat: Catalogue): EmplacementDeDotation | undefined {
  const choix = d.trappingChoices ?? {};
  let e = emplacementsDeDotation(dotationsDuBrouillon(d, cat)).find((r) => estEmplacementRacine(r) && !emplacementTranche(r, choix));
  while (e && choix[e.adresse] !== undefined) e = sousEmplacementActif(e, choix);
  return e;
}

/** Chaque emplacement de dotation ouvert (`emplacementOuvert`) à la première de ses valeurs pour le porteur du brouillon
 *  (`valeursDeLEmplacement`), puis le tirage des dés qui manquent à la bourse et aux dotations (`ilManqueUnDe`). */
function fillTrappings(d: CreatorDraft, cat: Catalogue): CreatorDraft | PasDuRemplissage {
  const e = emplacementOuvert(d, cat);
  const v = e && valeursDeLEmplacement(e, draftPorteur(d, cat), cat)[0];
  if (e && v !== undefined) return fillTrappings(withTrappingChoice(d, e.adresse, v, cat), cat);
  return ilManqueUnDe(d, 1, cat) ? { brouillon: d, tirage: tirerLaBourse() } : d;
}

/** Le nom : tiré à la banque de la race (LDB 05 l.590-633 ; ADE II 02 l.327) ; « Aventurier » sans banque. Puis la prédiction de
 *  sa mort, quand son Talent l'ouvre. LDB 10 l.315 ; CRB 021 l.203 */
function fillDetails(d: CreatorDraft, cat: Catalogue): CreatorDraft | PasDuRemplissage {
  if (d.label.trim()) {
    const tirage = tirageOffert(d, 'details', 'tirerLaDestinee', cat);
    return tirage ? { brouillon: d, tirage } : d;
  }
  if (nomATirer(d, false, cat) === d) return fillDetails(withEtatCivil(d, { label: 'Aventurier' }), cat);
  return { brouillon: d, tirage: garanti(tirageOffert(d, 'details', 'tirerUnNom', cat), d.seed, 'tirage du nom offert') };
}

const STEP_FILLERS: Record<StepId, Remplisseur> = {
  species: fillSpecies,
  variante: (d, cat) => (validateStep(d, 'variante', cat) === null ? d : { ...d, variante: null }), // LDB 76 l.45 ; #6048
  career: fillCareer,
  options: (d) => d,
  chars: fillChars,
  star: fillStar,
  skills: fillSkills,
  trappings: fillTrappings,
  details: fillDetails,
  presentation: (d) => d,
};

/** Applique les défauts de recette étape par étape jusqu'à `upto` INCLUSE — PUR, réutilise `brouillon.ts` (jamais un
 *  chemin parallèle) ; les étapes se relisent à chaque pas, celle qu'un choix fait naître comprise (#6003). S'arrête au
 *  premier tirage attendu de la porte, qu'il nomme, ou au refus d'une étape. INVARIANT : quand `tirage` est `null`,
 *  `validateStep(brouillon, s')` est `null` pour chaque étape `s' <= upto` de `stepIds(brouillon, cat)`. #6118 */
export function remplirJusquAuTirage(d: CreatorDraft, upto: StepId, cat: Catalogue = catalogueDuProcessus()): PasDuRemplissage {
  let cur = d;
  for (let i = 0; ; i++) {
    const order = stepIds(cur, cat);
    const idx = order.indexOf(upto);
    if (i > (idx === -1 ? order.length - 1 : idx)) return { brouillon: cur, tirage: null };
    const pas = STEP_FILLERS[order[i]](cur, cat);
    if (!('seed' in pas)) return pas;
    cur = pas;
  }
}
