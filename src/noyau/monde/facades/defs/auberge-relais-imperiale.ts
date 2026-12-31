import type { FacadeAppearanceDef } from '..';

export const facade: FacadeAppearanceDef = {
  id: 'auberge-relais-imperiale',
  label: 'Auberge-relais impériale',
  wallAppearance: 'mur-a-ossature-en-bois',
  wallFeatures: {
    'window-band': 'mur-a-ossature-en-bois',
    'stone-entry': 'mur-en-pierre',
    gable: 'mur-a-ossature-en-bois',
  },
  features: {
    sign: { prop: 'enseigne', liftM: 2.2 },
  },
};
