/**
 * L'INTÉGRITÉ d'un lieu : son palier, la ligne de la table qu'un acte y lit, les plages de ses issues et le score qui en
 * reste. PUR : `noyau/integrite.ts` ouvre le tirage, écrit le lieu et joue les suites. LSS 38 l.80-118
 */
import type { Integrite, IssueDuRisque, RisqueDIntegrite } from '../data/schemas/grammaire/integrite';
import type { Id } from '../data/schemas/grammaire/ref';
import type { ActeDeRisque } from '../data/schemas/grammaire/valeurs/plages';
import { garanti } from '../lib/garanti';
import { findTierEntry, tableOuverte } from './tables';
import type { SizeCategory } from './size';

/** Un geste qui met un lieu en jeu : les actes dont il relève, la Taille de son auteur et l'arme qui le porte, quand il en a. */
export interface GesteRisque {
  actes: readonly ActeDeRisque[];
  taille?: SizeCategory;
  porteLaQualite?: (id: Id<'quality'>) => boolean;
}

/** Le palier d'Intégrité au score `score`. LSS 38 l.86-94 */
export const palierDuLieu = ({ paliers }: Integrite, score: number): Integrite['paliers'][number] =>
  garanti(findTierEntry(paliers, score), String(score), 'palier d’Intégrité');

/** La ligne que lit le geste, la première qui le vise ; `undefined` : il ne risque rien. LSS 38 l.106-118 */
export const risqueDe = ({ risques }: Integrite, { actes, taille, porteLaQualite }: GesteRisque): RisqueDIntegrite | undefined =>
  risques.find((r) => r.actes.some((a) => actes.includes(a))
    && (!r.qualities || r.qualities.some((id) => porteLaQualite?.(id)))
    && (!r.tailles || taille === undefined || r.tailles.includes(taille)));

/** Les plages du total de `risque`, chacune à son issue, les colonnes voisines de même issue réunies. LSS 38 l.108-118 */
export function plagesDuRisque({ colonnes }: Integrite, { issues }: RisqueDIntegrite): { id: IssueDuRisque; min: number; max: number }[] {
  const debuts = issues.flatMap((id, i) => (i > 0 && issues[i - 1] === id ? [] : [{ id, min: i === 0 ? 1 : colonnes[i - 1] + 1 }]));
  return tableOuverte(debuts.map((plage, i) => ({ ...plage, max: debuts[i + 1] ? debuts[i + 1].min - 1 : null })));
}

/** Ce que l'Intégrité dégradée fait du score `score` : celui du palier suivant, ou l'éboulement au dernier. LSS 38 l.98 */
export function degradation({ paliers }: Integrite, score: number): { score: number } | 'eboulement' {
  const suivant = paliers.map((p) => p.seuil).filter((seuil) => seuil > score).sort((a, b) => a - b)[0];
  return suivant === undefined ? 'eboulement' : { score: suivant };
}
