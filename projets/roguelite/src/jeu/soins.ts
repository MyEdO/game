/**
 * L'hospice de Shallya : les actes que la sœur vend à la compagnie, joués par l'infirmerie du noyau, et les Larmes de
 * Shallya qu'elle prie. MyEdO/game#5122
 */
import {
  actesALaPlace, chirurgienDeLHospice, ID_DE_LA_SOEUR, ID_DU_CHIRURGIEN, prierParUnPnj, prixALaCompagnie, humanizeRefus, refusDuMontant, sequelles,
  soeurDeShallya, soignerParUnPnj, toBrass, type FlowDeScene, type Money, type Place,
} from '../noyau';

import {
  ACTES_DU_CHIRURGIEN, CHIRURGIEN_DE_L_HOSPICE, MIRACLE_DE_L_HOSPICE, PRIX_DES_LARMES, SOEUR_DE_L_HOSPICE, TARIFS_DE_L_HOSPICE,
  type ActeDeLHospice,
} from './valeurs';
import { PartieDuRoguelite, Heros } from './etat';
import { enCouronnes, heros, noter } from './outils';
import { installerALHospice, installerLesResidents } from './sejours';

export type { ActeDeLHospice };
type SoinVendu = Extract<Extract<FlowDeScene, { kind: 'effet' }>['effet'], { type: 'medicalAid' }>;

/** Le tarif de l'acte au palier de l'hospice, `null` s'il n'y est pas pratiqué. */
export const tarifDeLActe = (e: PartieDuRoguelite, acte: ActeDeLHospice): Money | null => {
  const co = TARIFS_DE_L_HOSPICE[acte][e.niveaux.hospice];
  return co == null ? null : enCouronnes(co);
};
/** Le prix des Larmes de Shallya au palier de l'hospice, `null` sous le palier qui les offre. */
export const prixDesLarmes = (e: PartieDuRoguelite): Money | null => { const co = PRIX_DES_LARMES[e.niveaux.hospice]; return co == null ? null : enCouronnes(co); };
export const blesse = (h: Heros): boolean => h.c.wounds.current < h.c.wounds.max || h.c.conditions.length > 0;
/** Le héros attend l'hospice : blessé, ou marqué d'une séquelle. */
export const aSoigner = (h: Heros): boolean => blesse(h) || sequelles(h.c).length > 0;

const ACTES = Object.keys(TARIFS_DE_L_HOSPICE) as ActeDeLHospice[];
/** Ce que chaque soigneur de l'hospice pratique : le chirurgien, ses actes (`ACTES_DU_CHIRURGIEN`) ; la sœur, tous
 *  sauf l'opération. */
const SOIGNEURS = { [ID_DU_CHIRURGIEN]: ACTES_DU_CHIRURGIEN, [ID_DE_LA_SOEUR]: ACTES.filter((a) => a !== 'chirurgie') } as const;
type Soigneur = keyof typeof SOIGNEURS;
/** Le soigneur qui pratique l'acte : le chirurgien opère, la sœur fait le reste. */
const soigneurDe = (acte: ActeDeLHospice): Soigneur => (acte === 'chirurgie' ? ID_DU_CHIRURGIEN : ID_DE_LA_SOEUR);

/** Les actes que le soigneur vend au palier de l'hospice, payés par la compagnie (effet `medicalAid`). LDB 75 */
function soinVendu(e: PartieDuRoguelite, soigneur: Soigneur): SoinVendu {
  return {
    type: 'medicalAid', entityId: { id: soigneur }, portee: 'compagnie',
    acts: SOIGNEURS[soigneur].flatMap((act) => {
      const tarif = tarifDeLActe(e, act);
      return tarif == null ? [] : [{ act, ...(toBrass(tarif) ? { montant: { brass: toBrass(tarif) } } : {}) }];
    }),
  };
}

/** L'hospice où la sœur soigne et, pour le héros de rang `pour`, prie les Larmes de Shallya, que la compagnie paie avant la
 *  prière (le `prix` de l'action), et où le chirurgien opère aux paliers qui pratiquent l'opération. */
function hospice(e: PartieDuRoguelite, pour?: number): Place {
  const prix = prixDesLarmes(e);
  const larmes: FlowDeScene | null = pour ? { kind: 'effet', effet: { type: 'castSpell', caster: { kind: 'entite', entityId: { id: ID_DE_LA_SOEUR } }, spell: { id: MIRACLE_DE_L_HOSPICE }, target: { kind: 'groupe', rang: pour }, mode: 'jet' } } : null;
  return {
    label: 'Hospice',
    entites: [soeurDeShallya(SOEUR_DE_L_HOSPICE, [
      { id: 'soigner', label: 'Soigner', flow: { kind: 'effet', effet: soinVendu(e, ID_DE_LA_SOEUR) } },
      ...(larmes && prix ? [{ id: 'larmes', label: 'Larmes de Shallya', price: prixALaCompagnie(toBrass(prix)), flow: larmes }] : []),
    ]), ...(tarifDeLActe(e, 'chirurgie') == null ? [] : [chirurgienDeLHospice(CHIRURGIEN_DE_L_HOSPICE, [
      { id: 'soigner', label: 'Opérer', flow: { kind: 'effet', effet: soinVendu(e, ID_DU_CHIRURGIEN) } },
    ])])],
  };
}

/** Pourquoi l'hospice refuse l'acte au héros (palier, rien à traiter, bourses de la compagnie : le refus du noyau,
 *  `actesALaPlace`), `null` s'il l'accepte ; le héros qui y séjourne y est soigné comme un autre. */
export function refusDeLHospice(e: PartieDuRoguelite, h: Heros, acte: ActeDeLHospice): string | null {
  if (tarifDeLActe(e, acte) == null) return 'L’hospice ne pratique pas encore cet acte.';
  const actes = actesALaPlace(e.etat, hospice(e), soinVendu(e, soigneurDe(acte)), h.c.id);
  return humanizeRefus('refus' in actes ? actes.refus : actes.find((a) => a.act === acte)?.refus ?? null, e.etat.catalogue);
}

/** Confie le héros au soigneur de l'acte : la compagnie le paie au lancer ; opéré, il reste une semaine à l'hospice. */
export function confierALHospice(e: PartieDuRoguelite, id: string, acte: ActeDeLHospice): string | null {
  const h = heros(e, id);
  if (!h) return 'Héros introuvable.';
  const refus = refusDeLHospice(e, h, acte);
  if (refus) return refus;
  const r = soignerParUnPnj(e.session, hospice(e), soigneurDe(acte), 'soigner', id, acte);
  if (r.journal.length) noter(e, r.journal.join(' '));
  if (r.refus) return r.refus;
  return acte === 'chirurgie' && !e.heros(id)?.c.dead ? installerALHospice(e, id) : null;
}

/** Pourquoi les sœurs ne prient pas les Larmes de Shallya pour le héros (palier, aucune séquelle, bourses de la
 *  compagnie), `null` si elles le font. */
export function refusDesLarmes(e: PartieDuRoguelite, h: Heros): string | null {
  const prix = prixDesLarmes(e);
  if (prix == null) return 'Les Larmes de Shallya ne sont pas encore offertes ici.';
  return sequelles(h.c).length ? humanizeRefus(refusDuMontant(e.etat, prix, 'compagnie')) : 'Aucune séquelle.';
}

/** La compagnie paie les Larmes de Shallya, puis la sœur les prie sur le héros. LDB 43 l.93-97 */
export function prierLesLarmes(e: PartieDuRoguelite, id: string): string | null {
  const h = heros(e, id);
  if (!h) return 'Héros introuvable.';
  const refus = refusDesLarmes(e, h);
  if (refus) return refus;
  const r = prierParUnPnj(e.session, hospice(e, e.etat.party.length + 1), ID_DE_LA_SOEUR, 'larmes', id);
  if (r.journal.length) noter(e, r.journal.join(' '));
  return r.refus ?? installerLesResidents(e);
}
