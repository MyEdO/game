/**
 * Procédures de création : le brouillon porte sa clé (`CreatorDraft.procedure`), choisie par clé comme `bodyShape`
 * choisit sa table de localisation (`hitLocationByShape`) et le héros son modèle de progression
 * (`MODELES_DE_PROGRESSION`) ; chaque procédure porte en DONNÉE ce qui diverge, chaque lecteur du brouillon garde un
 * seul corps. LDB 04-05 ; CRB 005-016
 */
import type { CleDeProgression } from '../../engine/modeleDeProgression';
import type { Money } from '../../engine/money';
import type { Combatant } from '../../engine/types';
import { valeursDeLaCreation, type BaremeDeCarriere, type QuotasDEspece } from '../../engine/character';
import type { BornesDesPoints } from '../../engine/creation';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../../lib/memoParIdentite';

/** Méthode des Caractéristiques que le joueur choisit. LDB 06 l.21-25 ; CRB 014 l.5-17 */
export type CharMode = 'tire' | 'reassigne' | 'repartition';
/** Méthode des Caractéristiques au regard de ses gains : les jets gardés, réassignés, ou toute autre (relance, points). */
export type MethodeTenue = 'tire' | 'reassigne' | 'autre';

/** Ce que rapporte un tirage accepté : PX, Fortune, dotations du Niveau suivant, points à répartir sur les
 *  Caractéristiques de carrière. */
export interface Gain { px?: number; fortune?: number; dotations?: number; bonusDeCarriere?: number }

export interface ProcedureDeCreation {
  /** Modèle de progression du héros créé (`Combatant.progression`). */
  progression?: Combatant['progression'];
  /** Gain du premier tirage d'espèce gardé. */
  especeAcceptee: Gain;
  /** Les gains du premier jet et des suivants, et les `jets` qui en rapportent, le premier compris. */
  carriere: { premier: Gain; troisJets: Gain; jets: number };
  caracteristiques: {
    /** Gain de chaque méthode tenue. */
    methodes: Readonly<Record<MethodeTenue, Gain>>;
    /** Augmentations gratuites à répartir sur les Caractéristiques de carrière, quelle que soit la méthode. */
    augmentationsDeCarriere: number;
    /** Où va la répartition sur les Caractéristiques de carrière : les Augmentations, ou la valeur de base. */
    repartitionVers: 'augmentations' | 'base';
    /** La répartition doit-elle atteindre son quota, ou au plus ? */
    quotaExact: boolean;
    /** Les Points à répartir, et leurs bornes par Caractéristique. */
    totalDesPoints: number;
    points: BornesDesPoints;
  };
  /** Gain du signe astral tiré et gardé ; `null` : l'étape du signe n'existe pas (elle existe sous sa règle
   *  `creation-signes-astraux`). */
  signeAstral: Gain | null;
  /** Un Talent d'espèce tiré que le héros possède déjà : sa relance s'offre au joueur, ou s'impose. */
  talentEnDoublon: 'relanceOfferte' | 'relanceImposee';
  competencesDEspece: QuotasDEspece;
  /** Barème des Augmentations de carrière ; `plafondAvecLEspece` : le plafond se lit sur le total espèce + carrière. */
  competencesDeCarriere: BaremeDeCarriere & { plafondAvecLEspece: boolean };
  /** Le personnage tient-il les réserves de son espèce et leurs points à répartir ? */
  reservesDeLEspece: boolean;
  /** Destin gagné quand l'espèce, la carrière et les Caractéristiques gardent leur premier tirage, ces dernières par
   *  l'une des `methodes`. */
  ohFickleFate: { destin: number; methodes: readonly MethodeTenue[] };
  /** L'âge et l'apparence : tirés aux tables de la race, ou choisis par le joueur. */
  physique: 'tire' | 'choisi';
  /** Pièces fixes de la richesse de départ, dans la monnaie de chaque Échelon. */
  richesse: Readonly<Money>;
}

const bornes = ({ min, max }: BornesDesPoints): BornesDesPoints => ({ min, max });

/** Les procédures de chaque édition, aux valeurs de la fiche `creer-un-personnage` (`valeursDeLaCreation`). */
export const proceduresDeCreation = memoParIdentite((cat: Catalogue): Readonly<Record<CleDeProgression, ProcedureDeCreation>> => {
  const { '4e': quatre, '5e': cinq } = valeursDeLaCreation(cat);
  return {
    '4e': {
      especeAcceptee: quatre.especeTiree, // LDB 04 l.91
      carriere: { premier: quatre.premiereCarriere, troisJets: quatre.troisCarrieres, jets: quatre.jetsDeCarriere }, // LDB 05 l.210-211
      caracteristiques: {
        methodes: { tire: quatre.jetsGardes, reassigne: quatre.jetsReassignes, autre: {} }, // LDB 06 l.21-25
        augmentationsDeCarriere: quatre.augmentationsDeCarriere, // LDB 06 l.143
        repartitionVers: 'augmentations', // LDB 06 l.147
        quotaExact: true,
        totalDesPoints: quatre.points.total,
        points: bornes(quatre.points), // LDB 06 l.25
      },
      signeAstral: quatre.signeAstral ?? null, // ADE II 18 l.3, l.9
      talentEnDoublon: 'relanceOfferte', // LDB 06 l.168
      competencesDEspece: quatre.competencesDEspece, // LDB 06 l.168
      competencesDeCarriere: { ...quatre.competencesDeCarriere, plafondAvecLEspece: false }, // LDB 06 l.219
      reservesDeLEspece: true, // LDB 06 l.110
      ohFickleFate: { destin: quatre.destinDesPremiersTirages, methodes: ['tire'] },
      physique: 'tire', // LDB 06 l.385-452
      richesse: quatre.bourse, // LDB 06 l.262
    },
    '5e': {
      progression: '5e',
      especeAcceptee: cinq.especeTiree, // CRB 006 l.7
      carriere: { premier: cinq.premiereCarriere, troisJets: cinq.troisCarrieres, jets: cinq.jetsDeCarriere }, // CRB 013 l.11-13
      caracteristiques: {
        methodes: { tire: cinq.jetsGardes, reassigne: cinq.jetsReassignes, autre: {} }, // CRB 014 l.11, l.15, l.17
        augmentationsDeCarriere: cinq.augmentationsDeCarriere,
        repartitionVers: 'base', // CRB 014 l.11, l.21
        quotaExact: false, // CRB 014 l.11
        totalDesPoints: cinq.points.total,
        points: bornes(cinq.points), // CRB 014 l.17
      },
      signeAstral: cinq.signeAstral ?? null, // CRB 005 l.11-18
      talentEnDoublon: 'relanceImposee', // CRB 006 l.29
      competencesDEspece: cinq.competencesDEspece, // CRB 008 l.59
      competencesDeCarriere: { ...cinq.competencesDeCarriere, plafondAvecLEspece: true }, // CRB 015 l.7, l.12, l.29
      reservesDeLEspece: true, // CRB 006 l.27
      ohFickleFate: { destin: cinq.destinDesPremiersTirages, methodes: ['tire'] }, // CRB 016 l.69 ; CRB 014 l.5
      physique: 'choisi', // CRB 006 l.21
      richesse: cinq.bourse, // CRB 016 l.15-21
    },
  };
});

/** La procédure `p` d'un PNJ : chaque gain sans ses PX ; sans importance, sans Fortune ni Destin gagnés, ni réserves de
 *  l'espèce. LDB 17 l.9 ; CRB 025 l.19 */
function procedureDuPnj(p: ProcedureDeCreation, important: boolean): ProcedureDeCreation {
  const gain = ({ px: _px, fortune, ...reste }: Gain): Gain => ({ ...reste, ...(important && fortune ? { fortune } : {}) });
  const { tire, reassigne, autre } = p.caracteristiques.methodes;
  return {
    ...p,
    especeAcceptee: gain(p.especeAcceptee),
    carriere: { premier: gain(p.carriere.premier), troisJets: gain(p.carriere.troisJets), jets: p.carriere.jets },
    caracteristiques: { ...p.caracteristiques, methodes: { tire: gain(tire), reassigne: gain(reassigne), autre: gain(autre) } },
    signeAstral: p.signeAstral && gain(p.signeAstral),
    ...(important ? {} : { reservesDeLEspece: false, ohFickleFate: { ...p.ohFickleFate, destin: 0 } }),
  };
}

/** La procédure du brouillon `d` : celle de son édition, pour un PNJ (`CreatorDraft.pnj`) celle que `procedureDuPnj` en
 *  tire. */
export const procedureDe = (d: { procedure: CleDeProgression; pnj?: { important?: boolean } }, cat: Catalogue): ProcedureDeCreation => {
  const p = proceduresDeCreation(cat)[d.procedure];
  return d.pnj ? procedureDuPnj(p, !!d.pnj.important) : p;
};
