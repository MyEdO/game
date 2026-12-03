/**
 * Défauts de la création (#518) — PUR : applique étape par étape des choix VALIDES
 * jusqu'à `upto` incluse, en réutilisant les gestes/dérivations de `brouillon.ts` (jamais un chemin
 * parallèle). Consommé par le pilote des compagnies de l'IA, qui complète ainsi le brouillon de ses recrues
 * (`piloteDesCompagnies.ts`), et par les bancs de test.
 */
import {
  type CreatorDraft,
  type StepId,
  stepIds,
  draftSpecies,
  draftLevel,
  carrieresOffertes,
  careerCharKeys,
  withSpecies,
  withCareer,
  rollDraftChars,
  rollDraftStar,
  rollDraftTalents,
  rollDraftWealth,
  withEvenCareerSkillAdvances,
  withSpeciesSkillDefaults,
  withCareerTalent,
  withEtatCivil,
  careerSkillEntries,
  careerAdvTotal,
  speciesTalentRandomCount,
  speciesTalentRandomDrawn,
  withRandomTalentSpec,
  careerTalentOptions,
  pettySpellQuota,
  speciesSkillRefs,
  speciesSkillPick,
  withSpeciesSkillSpec,
  withCareerSkillSpec,
  speciesTalentChoiceEntries,
  attendSaSpec,
  probeHero,
  especesOffertes,
  repartition,
  dotationsDuBrouillon,
  draftPorteur,
  withTrappingChoice,
} from './brouillon';
import { procedureDe } from './procedure';
import { levelsForCareer } from '../../data';
import { idsDeLaSousListe } from '../../data/schemas/catalogue/ids';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { CharKey } from '../../engine/types';
import { talentMaxReached } from '../../engine/careerSlots';
import { designer, libreDEspece } from '../../engine/character';
import {
  emplacementsDeDotation,
  emplacementTranche,
  estEmplacementRacine,
  sousEmplacementActif,
  valeursDeLEmplacement,
  type EmplacementDeDotation,
} from '../../engine/trappingChoices';

function fillSpecies(d: CreatorDraft): CreatorDraft {
  if (draftSpecies(d)) return d;
  const first = especesOffertes(d)[0];
  return first ? withSpecies(d, first.id) : d;
}

function fillCareer(d: CreatorDraft): CreatorDraft {
  const sp = draftSpecies(d);
  if (!sp || draftLevel(d)) return d;
  const pool = carrieresOffertes(d);
  const withLevel = pool.find((c) => levelsForCareer(c.id).some((l) => l.level === 1)) ?? pool[0];
  return withLevel ? withCareer(d, withLevel.id) : d;
}

function fillChars(d: CreatorDraft): CreatorDraft {
  const sp = draftSpecies(d);
  if (!sp) return d;
  let cur = d.charsRolled ? d : rollDraftChars(d);
  const keys = careerCharKeys(cur);
  const { total, quota } = repartition(cur, 'augmentation');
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
  const split = cur.fateSplit.fate + cur.fateSplit.resilience;
  if (split !== sp.fate.extra) cur = { ...cur, fateSplit: { fate: sp.fate.extra, resilience: 0 } };
  return cur;
}

function fillStar(d: CreatorDraft): CreatorDraft {
  return d.star ? d : rollDraftStar(d);
}

function fillSkills(d: CreatorDraft): CreatorDraft {
  const sp = draftSpecies(d);
  if (!sp) return d;
  let cur = d;

  // 5a — Compétences de race : quotas + Spécialisations (1re libre du pool de l'emplacement).
  const quotas = procedureDe(cur).competencesDEspece;
  if (cur.speciesPlus5.length !== quotas.plus5 || cur.speciesPlus3.length !== quotas.plus3) {
    cur = withSpeciesSkillDefaults(cur);
  }
  for (const ref of speciesSkillRefs(cur)) {
    const retenue = speciesSkillPick(cur, ref);
    if (retenue && attendSaSpec(retenue)) cur = withSpeciesSkillSpec(cur, ref, designer('skill', ref, undefined, libreDEspece(sp, ref, [...cur.speciesPlus5, ...cur.speciesPlus3].filter((r) => r !== retenue))).spec ?? '');
  }

  // Entrées d'espèce « A ou B » — première option.
  const speciesTalentChoices = { ...cur.speciesTalentChoices };
  for (const e of speciesTalentChoiceEntries(cur)) speciesTalentChoices[e.adresse] ??= e.options[0];
  cur = { ...cur, speciesTalentChoices };

  if (speciesTalentRandomCount(cur) > 0 && !cur.talentsRolled) cur = rollDraftTalents(cur);
  // Utilisation d'un Talent tiré : celle que `rollRandomTalent` désigne sans choix.
  for (const t of speciesTalentRandomDrawn(cur)) if (t.utilisations.length && t.utilisationChoisie == null) cur = withRandomTalentSpec(cur, t.adresse, t.ref.spec ?? t.utilisations[0]);

  // 5b — Compétences de carrière : répartition égale des Augmentations, 1re spécialisation libre des jokers dotés.
  if (careerAdvTotal(cur) !== procedureDe(cur).competencesDeCarriere.quota) cur = withEvenCareerSkillAdvances(cur);
  for (const { adresse } of careerSkillEntries(cur)) {
    const c = careerSkillEntries(cur).find((e) => e.adresse === adresse)!;
    if (!c.designee && (cur.skillAdvances[c.cle] ?? 0) > 0) cur = withCareerSkillSpec(cur, c, designer('skill', c.ref, undefined, c.libre).spec ?? '');
  }

  // 5c — Talent de carrière : première option dont le Maxi n'est pas atteint (1re spécialisation d'un joker).
  if (!cur.careerTalent) {
    const probe = probeHero(cur, false);
    const pick = careerTalentOptions(cur)
      .map((o) => o.selected ?? o.choices?.[0])
      .find((t) => t && !talentMaxReached(probe, t.id, t.spec));
    if (pick) cur = withCareerTalent(cur, pick);
  }

  // Sorts de Magie mineure inclus au Talent : les N premiers.
  const quota = pettySpellQuota(cur);
  if (quota && cur.pettySpells.length !== quota) {
    const minors = idsDeLaSousListe('spell', 'mineure', catalogueDuProcessus());
    cur = { ...cur, pettySpells: minors.slice(0, quota) };
  }
  return cur;
}

/** Le premier emplacement de dotation sans valeur du brouillon `d` : une racine non tranchée (`emplacementTranche`),
 *  ou l'emplacement qui la suit (`sousEmplacementActif`) dont la valeur manque. */
function emplacementOuvert(d: CreatorDraft): EmplacementDeDotation | undefined {
  const choix = d.trappingChoices ?? {};
  let e = emplacementsDeDotation(dotationsDuBrouillon(d)).find((r) => estEmplacementRacine(r) && !emplacementTranche(r, choix));
  while (e && choix[e.adresse] !== undefined) e = sousEmplacementActif(e, choix);
  return e;
}

/** La bourse tirée, puis chaque emplacement de dotation ouvert (`emplacementOuvert`) à la première de ses valeurs pour
 *  le porteur du brouillon (`valeursDeLEmplacement`). */
function fillTrappings(d: CreatorDraft): CreatorDraft {
  const cur = rollDraftWealth(d);
  const e = emplacementOuvert(cur);
  const v = e && valeursDeLEmplacement(e, draftPorteur(cur))[0];
  return e && v !== undefined ? fillTrappings(withTrappingChoice(cur, e.adresse, v)) : cur;
}

function fillDetails(d: CreatorDraft): CreatorDraft {
  return d.label.trim() ? d : withEtatCivil(d, { label: 'Aventurier' });
}

const STEP_FILLERS: Record<StepId, (d: CreatorDraft) => CreatorDraft> = {
  species: fillSpecies,
  career: fillCareer,
  chars: fillChars,
  star: fillStar,
  skills: fillSkills,
  trappings: fillTrappings,
  details: fillDetails,
  presentation: (d) => d,
};

/** Applique les défauts de recette étape par étape jusqu'à `upto` INCLUSE — PUR, réutilise
 *  `brouillon.ts` (jamais un chemin parallèle). INVARIANT : `validateStep(fillDraftDefaults(d, s), s')`
 *  est `null` pour chaque étape `s' <= s` de `stepIds(d)`. */
export function fillDraftDefaults(d: CreatorDraft, upto: StepId): CreatorDraft {
  const order = stepIds(d);
  const idx = order.indexOf(upto);
  const cutoff = idx === -1 ? order.length - 1 : idx;
  let cur = d;
  for (let i = 0; i <= cutoff; i++) cur = STEP_FILLERS[order[i]](cur);
  return cur;
}
