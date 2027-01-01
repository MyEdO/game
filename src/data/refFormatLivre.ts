import {
  caracDuSigle,
  emplacementsDesPiecesDuCatalogue,
  skillIdByLabel,
  specDeRefByLabel,
  specIdByLabel,
  talentIdByLabel,
  traitIdByLabel,
} from './index';
import type { Catalogue } from './schemas/catalogue/catalogue';
import {
  parseSkillRef as lireCompetence,
  parseTalentRef as lireTalent,
  parseTraitInstance as lireInstanceDeTrait,
  type LecturesDeTrait,
  type SkillRef,
  type TalentRef,
} from './schemas/catalogue/refFormatLivre';
import type { TraitPose } from './schemas/grammaire/reference';
import type { SpecsSource } from './schemas/grammaire/valeurs/sources';

function specIdOf(label: string, ds: 'skills' | 'talents', refId: string, cat: Catalogue): string {
  return specDeRefByLabel(label, ds, refId, cat);
}

export function parseSkillRef(text: string, cat: Catalogue): SkillRef {
  return lireCompetence(text, (label, catalogue) => skillIdByLabel(label, catalogue), specIdOf, cat);
}

export function parseTalentRef(text: string, cat: Catalogue): TalentRef {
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

export function parseTraitInstance(text: string, cat: Catalogue): TraitPose {
  return lireInstanceDeTrait(text, lecturesDeTrait, cat);
}
