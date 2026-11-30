import type { QualityInstance } from '../engine/types';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import {
  caracDuSigle,
  emplacementsDesPiecesDuCatalogue,
  qualityIdByLabel,
  skillIdByLabel,
  specDeRefByLabel,
  specIdByLabel,
  talentIdByLabel,
  traitIdByLabel,
} from './index';
import type { Catalogue } from './schemas/catalogue/catalogue';
import {
  parseQuality as lireQualite,
  parseQualityInstance as lireInstanceDeQualite,
  parseSkillRef as lireCompetence,
  parseTalentRef as lireTalent,
  parseTraitInstance as lireInstanceDeTrait,
  type LecturesDeTrait,
  type SkillRef,
  type TalentRef,
} from './schemas/catalogue/refFormatLivre';
import type { TraitPose } from './schemas/grammaire/reference';
import type { SpecsSource } from './schemas/grammaire/valeurs';

function specIdOf(label: string, ds: 'skills' | 'talents', refId: string, cat: Catalogue): string {
  return specDeRefByLabel(label, ds, refId, cat);
}

export function parseSkillRef(text: string, cat: Catalogue = catalogueDuProcessus()): SkillRef {
  return lireCompetence(text, (label, catalogue) => skillIdByLabel(label, catalogue), specIdOf, cat);
}

export function parseTalentRef(text: string, cat: Catalogue = catalogueDuProcessus()): TalentRef {
  return lireTalent(text, (label, catalogue) => talentIdByLabel(label, catalogue), specIdOf, cat);
}

function idDeTraitSaisi(label: string, cat: Catalogue): string {
  return traitIdByLabel(label, cat);
}

function argDeTraitSaisi(label: string, source: SpecsSource, cat: Catalogue): string | undefined {
  return specIdByLabel(label, source, cat);
}

const lecturesDeTrait: LecturesDeTrait = {
  id: idDeTraitSaisi,
  spec: argDeTraitSaisi,
  caracDuSigle,
  emplacementsDesPieces: emplacementsDesPiecesDuCatalogue,
};

export function parseTraitInstance(text: string, cat: Catalogue = catalogueDuProcessus()): TraitPose {
  return lireInstanceDeTrait(text, lecturesDeTrait, cat);
}

function idDeQualiteSaisie(label: string, cat: Catalogue): string | undefined {
  return qualityIdByLabel(label, cat);
}

export function parseQuality(raw: string, cat: Catalogue = catalogueDuProcessus()): { id: string; indice?: number } | null {
  return lireQualite(raw, idDeQualiteSaisie, cat);
}

export function parseQualityInstance(raw: string, cat: Catalogue = catalogueDuProcessus()): QualityInstance | null {
  return lireInstanceDeQualite(raw, idDeQualiteSaisie, cat);
}
