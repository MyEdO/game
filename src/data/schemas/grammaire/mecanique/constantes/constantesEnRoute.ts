import type { ConstantesDOps } from './constanteDOp';

/** Les constantes des ops dont `opsEnRoute.ts` déclare la charge. */
export const CONSTANTES_EN_ROUTE = {
  aLaVictoireEnRoute: { libelle: 'À la victoire (voyage)', famille: 'trajetDuGroupe' },
  testEtenduEnRoute: { libelle: 'Test étendu en chemin (voyage)', famille: 'trajetDuGroupe' },
  enfoncerEnRoute: { libelle: 'Porte à enfoncer (voyage)', famille: 'trajetDuGroupe' },
  cederUneBete: { libelle: 'Bête à céder (voyage)', famille: 'trajetDuGroupe' },
} as const satisfies ConstantesDOps;
