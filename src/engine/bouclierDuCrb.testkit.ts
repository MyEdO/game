/**
 * Les fixtures du bouclier du CRB : une Protectrice à variante 5e Shield, un Porte-Bouclier à réaction Shieldsman, et le
 * bouclier qui porte cette Protectrice. LDB 62 l.294 ; CRB 087 l.32-40 ; AA 86 l.79 ; CRB 021 l.592 ; #6163
 */
import type { Weapon } from './types';

const LDB = { book: 'livre-de-base', page: 298 } as const;
const CRB = { book: 'core-rulebook-5e', page: 306 } as const;

export const SHIELD_FX = 'protectrice-de-fixture';
export const SHIELDSMAN_FX = 'porte-bouclier-de-fixture';

/** Une qualité de fixture `id`, ses `capabilities`, et sa `variante` au cœur 5e. */
export const qualiteDeFixture = (id: string, capabilities: object, variante?: object) => ({
  id, type: 'qualities', label: id, polarite: 'atout', subType: 'arme', desc: '', source: LDB, capabilities,
  ...(variante ? { variants: [{ when: { coeur: '5e' }, source: CRB, ...variante }] } : {}),
}) as const;

/** Protectrice au 4e, Shield au 5e. */
export const QUALITE_SHIELD_FX = qualiteDeFixture(SHIELD_FX, { parryAP: true }, { subType: 'armure', capabilities: { paDeBouclier: true, drDuBouclier: 1 } });

/** CRB 087 l.38 */
export const HAST_FX = { id: 'hast-de-fixture', type: 'weaponGroups', label: 'Hast de fixture', kind: 'weapon', combat: 'melee', source: CRB } as const;
export const QUALITE_SANGLE_FX = qualiteDeFixture(SHIELD_FX, { parryAP: true }, {
  subType: 'armure', capabilities: { paDeBouclier: true, drDuBouclier: 1, sangle: { groupe: { id: HAST_FX.id }, targe: { id: 'targe' } } },
});

/** Porte-Bouclier au 4e, Shieldsman au 5e. */
export const TALENT_SHIELDSMAN_FX = {
  id: SHIELDSMAN_FX, type: 'talents', label: SHIELDSMAN_FX, max: { bonusOf: 'force' }, specs: [], source: { book: 'livre-de-base', page: 144 },
  combat: { shieldAdvantage: true },
  variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 125 }, combat: { advantageDefenseReaction: { avantage: 1, metres: 2 } } }],
} as const;

/** Le bouclier en main secondaire qui porte `pa` de la Protectrice de fixture. */
export const bouclierDeFixture = (pa: number, over: Partial<Weapon> = {}): Weapon =>
  ({ label: 'Bouclier', type: 'melee', shield: true, damage: { plusBF: true, flat: 1 }, qualities: [{ id: SHIELD_FX, value: pa }], hand: 'secondaire', uid: `bouclier-${pa}`, ...over });
