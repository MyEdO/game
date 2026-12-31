import { t } from '../../i18n';

export const METEO_EN_MER = 'mer-meteo';
export const METEO_QUI_EMPIRE = 'mer-meteo-imposee';
export const DIRECTION_DU_VENT = 'mer-vent-direction';
export const PROCHAIN_EVENEMENT = 'mer-evenement-prochain';
export const CALCUL_DE_L_HUMEUR = 'mer-calcul-de-l-humeur';
export const RENONCER = 'renoncer';
export const FACTEUR_DU_BORD = 'mer-facteur-du-bord';
export const PALIER_RAPIDE = 'mer-voyage-rapide';
export const EVENEMENT_DE_PORT = 'mer-evenement-de-port';
export const DUREE_AVANT_L_EVENEMENT_DE_PORT = 'mer-evenement-de-port-duree';
export const CHANGEMENT_DE_CAP = 'mer-derive';
export const DIRECTION_DE_LA_DERIVE = 'mer-derive-direction';
export const CHANCE_D_EMPETREMENT = 'mer-peril-empetrer';
export const CHANCE_D_ECHOUAGE = 'mer-peril-echouage';
export const BLESSURES_DE_L_ENTRETIEN = 'equipage-entretien-blessures';
export const SEA_BOARD_EVENT_KIND = 'mer-evenement-de-bord';
export const ETAPE_D_EVENEMENT_DE_BORD = () => ({ id: SEA_BOARD_EVENT_KIND, kind: SEA_BOARD_EVENT_KIND, worldOwner: true, icon: 'voyage/vague', label: t('step.seaBoardEvent') } as const);
