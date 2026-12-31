import type { FacadeAppearanceDef } from '..';

export const facade: FacadeAppearanceDef = {
  id: 'chapelle',
  label: 'Chapelle',
  wallAppearance: 'mur-en-bois',
  wallFeatures: {},
  features: {
    belfry: { prop: 'clocheton', base: 'toit', liftM: -0.15 },
  },
};
