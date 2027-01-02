import type { ConstantesDOps } from './constanteDOp';

/** Les constantes des ops dont `opsDeLaDette.ts` déclare la charge. */
export const CONSTANTES_DE_LA_DETTE = {
  dette: { libelle: 'Dette de jeu', polarite: 'neutre', mesure: 'horsCombat', forge: true },
  rembourser: { libelle: 'Dette d’Entreprise remboursée (intermède)', famille: 'entreprise' },
  interetMajore: { libelle: 'Intérêt suivant majoré', famille: 'entreprise' },
  refuserLePret: { libelle: 'Refuser l’intérêt d’un prêt, ou le renier', famille: 'entreprise' },
  entrepriseSaisie: { libelle: 'Entreprise saisie par son créancier', famille: 'entreprise' },
  faveurAuCreancier: { libelle: 'Faveur due au créancier de l’Entreprise', famille: 'entreprise' },
  interetMultiplie: { libelle: 'Intérêt de l’Entreprise multiplié jusqu’au solde', famille: 'entreprise' },
  detteReduite: { libelle: 'Dette de l’Entreprise réduite', famille: 'entreprise' },
} as const satisfies ConstantesDOps;
