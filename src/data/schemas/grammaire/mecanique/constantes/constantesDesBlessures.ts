import type { ConstantesDOps } from './constanteDOp';

/** Les constantes des ops dont `declarationsDuCorps.ts` déclare la charge. */
export const CONSTANTES_DES_BLESSURES = {
  gainMultiplie: { libelle: 'Gain d’un État, de Blessures ou d’Exposition multiplié', polarite: 'calculee', mesure: 'calculee' },
  noBreath: { libelle: 'Plus besoin de respirer', polarite: 'benefique', mesure: 'calculee' },
  noHunger: { libelle: 'Plus besoin de manger', polarite: 'benefique', mesure: 'horsCombat' },
  subsisterAvecPeu: { libelle: 'Subsister avec la moitié des vivres', famille: 'lue', polarite: 'benefique', mesure: 'horsCombat' },
  nourriParLeFourrage: { libelle: 'Nourri par tout Test de fourrage du groupe', famille: 'lue', polarite: 'benefique', mesure: 'horsCombat' },
  weatherWard: { libelle: 'Immunité aux intempéries', polarite: 'benefique', mesure: 'horsCombat' },
  conditionWard: { libelle: 'Immunité à des États', polarite: 'benefique', mesure: 'calculee' },
  sequelleRefusee: { libelle: 'Séquelles jamais gardées', polarite: 'benefique', mesure: 'horsCombat' },
  caracteristiqueNulle: { libelle: 'Caractéristique réduite à 0', polarite: 'hostile', mesure: 'horsCombat' },
  coupsDetournes: { libelle: 'Coups détournés vers une autre Localisation', polarite: 'neutre', mesure: 'horsCombat' },
  echecDExposition: { libelle: 'Échec d’un Test d’Exposition', polarite: 'calculee', mesure: 'horsCombat' },
  localisationAbsente: { libelle: 'Localisations absentes', polarite: 'benefique', mesure: 'calculee' },
} as const satisfies ConstantesDOps;
