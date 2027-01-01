/**
 * Vue d'AFFICHAGE d'une qualité d'objet (fiche, marchand, infobulles) : `QualityInstance` → clé,
 * polarité, Indice, libellé, description. Tout est lu PAR ID dans la donnée app-owned
 * (`qualities.json`, chaque entrée taguée à sa `source`) — aucun texte ni aucune table ici.
 */
import type { QualityInstance } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { qualityRefLabel } from '../../data/schemas/catalogue/libelles';

/** Une Qualité d'objet telle qu'une fiche l'affiche. */
export interface QualityInfo {
  /** Clé canonique du registre (ex. 'Solide'). */
  key: string;
  /** POLARITÉ : Atout (bénéfique) / Défaut (handicap) — id du registre ; undefined si non classée. */
  polarite?: 'atout' | 'defaut';
  /** Indice numérique éventuel (« Solide 3 » → 3, « Recharge 1 » → 1). */
  indice?: number;
  /** Libellé d'affichage (`qualityRefLabel`, ex. « Solide 3 »). */
  label: string;
  /** Description courte canonique (LDB), si connue. */
  desc?: string;
}

/** Décrit une `QualityInstance` runtime (`{id, value?, arg?}`) pour l'affichage : clé, type, Indice, desc.
 *  null si la qualité est inconnue du registre. Lecture PAR ID (plus de parse de chaîne). */
export function describeQuality(q: QualityInstance, cat: Catalogue = catalogueDuProcessus()): QualityInfo | null {
  const data = entreeDe('qualities', q.id, cat);
  if (!data) return null;
  const key = data.label; // clé canonique = libellé FR du registre
  return {
    key,
    polarite: data.polarite === 'atout' || data.polarite === 'defaut' ? data.polarite : undefined,
    indice: q.value,
    label: qualityRefLabel(q, cat),
    desc: data.desc,
  };
}
