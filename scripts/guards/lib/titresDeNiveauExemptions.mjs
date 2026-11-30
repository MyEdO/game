// #5362 — titres de niveau de carrière que le livre imprime SANS icône de niveau (relevé PDF de
// `scripts/raw/releve-schemas-de-progression.py`) : la famille `titre-de-niveau` de
// `scripts/raw/check-source-format.mjs` les écarte de son cycle. Une exemption qui ne couvre pas
// exactement un titre rougit.
export const EXEMPTIONS_TITRES_DE_NIVEAU = [
  { fichier: 'Source/Warhammer Fantasy Roleplay 5e Core Rulebook/018 - Class and Careers.md', ancre: /^#### \*\*Recruit — Brass 5\*\*$/, raison: 'exemple de carrière du chapitre, imprimé sans icône de niveau', date: '2026-11-30' },
]
