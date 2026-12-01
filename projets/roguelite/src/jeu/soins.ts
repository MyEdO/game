/**
 * L'hospice de Shallya : soins, plaies pansées, opération, Larmes de Shallya.
 */
import {
  blessuresARendre,
  plaiesASoigner,
  panserLesPlaies,
  opererLesBlessures,
  sequelles,
  opsSurUnMembre,
  type Money,
} from '../noyau';

import { GUERISON_DE_L_HOSPICE, PRIX_DE_L_HOSPICE, PRIX_DES_LARMES, PRIX_DU_SOIN_PAR_BLESSURE, SEMAINE_DE_REPOS } from './valeurs';
import { PartieDuRoguelite, Heros } from './etat';
import { auComptoir, bourseDe, cotiser, enCouronnes, heros, noter, prendreUneGraine, refusDeLaBourse } from './outils';
import { sejourDit } from './expedition';
import { installerLesResidents } from './sejours';

/** Le prix du soin par Blessure rendue au palier de l'hospice, `null` s'il est fermé. */
export const tarifDuSoin = (e: PartieDuRoguelite): number | null => PRIX_DU_SOIN_PAR_BLESSURE[e.batiments.temple] ?? null;
/** Le prix du soin du héros : le tarif du palier par Blessure que le soin lui rend. */
export const prixDuSoin = (e: PartieDuRoguelite, h: Heros): Money | null => { const tarif = tarifDuSoin(e); return tarif == null ? null : enCouronnes(tarif * blessuresARendre(h.c)); };
/** Le prix des Larmes de Shallya au palier de l'hospice, `null` sous le palier qui les offre. */
export const prixDeSequelle = (e: PartieDuRoguelite): Money | null => { const co = PRIX_DES_LARMES[e.batiments.temple]; return co == null ? null : enCouronnes(co); };
export const blesse = (h: Heros): boolean => h.c.wounds.current < h.c.wounds.max || h.c.conditions.length > 0;
/** Le héros attend l'hospice : blessé, ou marqué d'une séquelle. */
export const aSoigner = (h: Heros): boolean => blesse(h) || sequelles(h.c).length > 0;
/** Les séquelles qu'une prière de Shallya peut guérir : celles qui ont une convalescence. */
export const sequellesGuerissables = (h: Heros): number => sequelles(h.c).filter((s) => s.jours != null).length;

export function soignerAuTemple(e: PartieDuRoguelite, id: string): string | null {
  const h = heros(e, id);
  const prix = h ? prixDuSoin(e, h) : null;
  if (prix == null || !h) return 'L’hospice est fermé.';
  const refus = cotiser(e, prix);
  if (refus) return refus;
  auComptoir(e, opsSurUnMembre(id, [
    { op: 'heal', amount: h.c.wounds.max },
    ...h.c.conditions.map((c) => ({ op: 'removeCondition' as const, id: { id: c.id }, all: true })),
    ...(e.batiments.temple >= 3 && (h.c.fate ?? 0) === 0 ? [{ op: 'gainResource' as const, resource: 'fate' as const, amount: 1 }] : []),
  ]));
  return null;
}

export type ActeDHospice = keyof typeof PRIX_DE_L_HOSPICE;
/** Le prix de l'acte à l'hospice, `null` sous le palier qui le pratique (panser : 1, opérer : 2). */
export const prixDeLHospice = (e: PartieDuRoguelite, acte: ActeDHospice): Money | null =>
  e.batiments.temple < (acte === 'panser' ? 1 : 2) ? null : enCouronnes(PRIX_DE_L_HOSPICE[acte] / (e.batiments.temple >= 3 ? 2 : 1));
/** Ce que l'hospice peut faire pour le héros. */
export const actesPossibles = (h: Heros): ActeDHospice[] => { const p = plaiesASoigner(h.c); return [...(p.panser ? ['panser' as const] : []), ...(p.operer ? ['operer' as const] : [])]; };

/** Pourquoi l'hospice refuse l'acte au héros (palier, séjour ailleurs, rien à soigner, bourses de la compagnie),
 *  `null` s'il l'accepte. */
export function refusDeLHospice(e: PartieDuRoguelite, h: Heros, acte: ActeDHospice): string | null {
  const prix = prixDeLHospice(e, acte);
  if (prix == null) return 'L’hospice ne pratique pas encore cet acte.';
  const ailleurs = sejourDit(h);
  if (ailleurs) return ailleurs;
  if (!actesPossibles(h).includes(acte)) return acte === 'panser' ? 'Aucune plaie que les sœurs puissent panser.' : 'Rien à opérer.';
  return refusDeLaBourse(bourseDe(e.roster), prix);
}

/** Confie le héros à l'hospice : les sœurs pansent ses plaies dans la journée ; opéré, il y reste une semaine. */
export function confierALHospice(e: PartieDuRoguelite, id: string, acte: ActeDHospice): string | null {
  const h = heros(e, id);
  if (!h) return 'Héros introuvable.';
  const refus = refusDeLHospice(e, h, acte) ?? cotiser(e, prixDeLHospice(e, acte)!);
  if (refus) return refus;
  const patient = e.heros(id)!.c;
  const lignes = acte === 'panser' ? panserLesPlaies(patient, GUERISON_DE_L_HOSPICE, prendreUneGraine(e)) : opererLesBlessures(patient);
  if (acte === 'operer') {
    e.modifierLeSuivi(id, (suivi) => { suivi.sejour = { ou: 'temple', reste: SEMAINE_DE_REPOS, total: SEMAINE_DE_REPOS }; });
    const refusDInstallation = installerLesResidents(e);
    if (refusDInstallation) return refusDInstallation;
  }
  noter(e, `${lignes.join(' ')}${acte === 'operer' ? ` ${h.c.label} reste une semaine à l’hospice.` : ''}`);
  return null;
}

export function guerirUneSequelle(e: PartieDuRoguelite, id: string): string | null {
  const prix = prixDeSequelle(e);
  const h = heros(e, id);
  if (prix == null || !h) return 'Les Larmes de Shallya ne sont pas encore offertes ici.';
  if (!sequellesGuerissables(h)) return 'Aucune séquelle que la prière puisse guérir.';
  const refus = cotiser(e, prix);
  if (refus) return refus;
  noter(e, auComptoir(e, opsSurUnMembre(id, [{ op: 'cureCriticalWound', count: 1 }])).journal.join(' '));
  return null;
}
