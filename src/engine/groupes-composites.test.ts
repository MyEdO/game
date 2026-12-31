/**
 * Groupes composites et Groupes de Sans Peur (Ennemi) (#1463, #3045) : un composite (`inclut` de `groupsDef`) vise tout
 * membre de l'un des Groupes qu'il inclut (Q13 A) ; Cavalerie se dérive de la monture (AA 21 l.154), la Taille
 * supérieure à Grande de la Taille courante (VDM 82 l.76, VDM 83 l.71) ; Sans Peur
 * prend son Ennemi dans `groups.json` hors des Groupes relatifs (LDB 10 l.1047).
 */
import { describe, it, expect } from 'vitest';
import { groupMatch, groupesDe } from './groups';
import { sansPeurVs, sourceCombattant } from './psychology';
import { brancherLeCatalogue } from './policy';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { SizeCategory } from './size';
import type { Combatant } from './types';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from './combattantDeTest.testkit';

type GroupData = NonNullable<LivreDeTest['groups.json']>[number];

const source = { book: 'livre-de-base', page: 1 } as const;
const VIDE = catalogueDeTest({});
const groupes = (...ids: string[]) => ids.map((id) => idDeFixtureSousCatalogue('groupe', id, undefined, VIDE));
const groupe = (id: string, o: Partial<GroupData> = {}): GroupData => ({ id, type: 'groups', label: id, ...o });

/** Deux composites, leurs Groupes inclus, un Groupe ordinaire hors de tout composite, un Groupe relatif. */
const GROUPES: GroupData[] = [
  ...['inclus-a', 'inclus-b', 'inclus-c', 'ordinaire', 'cavalerie', 'taille-superieure-a-grande'].map((id) => groupe(id)),
  groupe('composite-ab', { inclut: groupes('inclus-a', 'inclus-b') }),
  groupe('composite-c', { inclut: groupes('inclus-c') }),
  groupe('grande-ou-plus-petite', { matchesAll: true, exceptGroups: groupes('taille-superieure-a-grande') }),
  groupe('relatif-du-test', { relatif: 'engagesAvecPorteur' }),
];
const composites = GROUPES.filter((g) => g.inclut?.length);
const SANS_PEUR = 'sans-peur-du-test';

const sous = (...ajouts: GroupData[]): Catalogue => catalogueDeTest({
  'groups.json': [...GROUPES, ...ajouts],
  'talents.json': [{ id: SANS_PEUR, type: 'talents', label: 'Sans Peur de test', max: 1, test: null, source, specsSource: 'groupesDAppartenance', combat: { fearImmune: true } }],
});
const cat = sous();

const mk = (o: SurchargeDeCombattant = {}): Combatant => combattantDeTest({
  id: 'c', label: 'c', camp: 'ennemis', characteristics: { 'force-mentale': 35 },
  psychState: [], psychTraits: [], groups: [], wounds: blessuresDeBase(10), ...o,
});

/** `f` joué sous `cat` branché : la psychologie lit le catalogue de la partie. */
function sousLeCatalogue(f: () => void): void {
  brancherLeCatalogue(() => cat);
  try { f(); } finally { brancherLeCatalogue(null); }
}

describe('Groupe composite (`inclut`)', () => {
  it('vise le membre de chacun des Groupes qu’il inclut, et lui seul', () => {
    for (const c of composites) {
      for (const g of c.inclut!) expect(groupMatch(c.id, [g], cat), `${c.id} ← ${g}`).toBe(true);
      expect(groupMatch(c.id, ['ordinaire'], cat), c.id).toBe(false);
      expect(groupMatch(c.id, [c.id], cat), `${c.id} ne se déclare pas`).toBe(false);
    }
  });

  it('un composite d’un composite se résout ; un cycle d’`inclut` ne correspond pas et termine', () => {
    const c = sous(groupe('sur-composite', { inclut: groupes('composite-ab') }), groupe('cycle-a', { inclut: groupes('cycle-b') }), groupe('cycle-b', { inclut: groupes('cycle-a') }));
    expect(groupMatch('sur-composite', ['inclus-a'], c)).toBe(true);
    expect(groupMatch('cycle-a', ['ordinaire'], c)).toBe(false);
  });

  it('un joker qui retranche un composite retranche les membres des Groupes qu’il inclut', () => {
    const c = sous(groupe('tout-sauf', { matchesAll: true, exceptGroups: groupes('composite-ab') }));
    expect(groupMatch('tout-sauf', ['inclus-a'], c)).toBe(false);
    expect(groupMatch('tout-sauf', ['ordinaire'], c)).toBe(true);
  });
});

describe('Cavalerie, dérivée de la monture (AA 21 l.154 ; Q13 A)', () => {
  it('un combattant monté la porte, un combattant à pied non', () => {
    expect(groupesDe(mk({ mountId: 'cheval' }), cat)).toContain('cavalerie');
    expect(groupesDe(mk(), cat)).not.toContain('cavalerie');
  });

  it('Sans Peur (Cavalerie) vaut contre un cavalier, pas contre un fantassin', () => {
    const brave = mk({ id: 'b', talents: [{ talentId: SANS_PEUR, spec: 'cavalerie', times: 1 }] });
    sousLeCatalogue(() => {
      expect(sansPeurVs(brave, sourceCombattant(mk({ id: 'f', mountId: 'cheval' })))).toBe(true);
      expect(sansPeurVs(brave, sourceCombattant(mk({ id: 'f' })))).toBe(false);
    });
  });
});

describe('Taille supérieure à Grande, dérivée de la Taille courante (VDM 82 l.76, VDM 83 l.71)', () => {
  it('Sans Peur (Taille Grande ou plus petite) vaut jusqu’à Grande, et cesse au-delà', () => {
    const brave = mk({ id: 'b', talents: [{ talentId: SANS_PEUR, spec: 'grande-ou-plus-petite', times: 1 }] });
    sousLeCatalogue(() => {
      const vaut = (size: SizeCategory | undefined) => sansPeurVs(brave, sourceCombattant(mk({ id: 'f', size })));
      expect([undefined, 'minuscule', 'moyenne', 'grande', 'enorme', 'monstrueuse'].map((s) => vaut(s as SizeCategory | undefined)))
        .toEqual([true, true, true, true, false, false]);
    });
  });

  it('un effet qui agrandit son porteur l’y fait entrer', () => {
    const agrandi = mk({ size: 'grande', activeEffects: [{ label: 'x', bonus: 0, duration: { scale: 'permanent' }, grantedTrait: { id: 'taille', arg: 'Énorme' } }] });
    expect(groupesDe(agrandi, cat)).toContain('taille-superieure-a-grande');
  });
});

describe('Sans Peur (Ennemi) : l’Ennemi est un Groupe de `groups.json` hors des Groupes relatifs (LDB 10 l.1047)', () => {
  it('le pool de sa source porte chaque composite et aucun Groupe relatif', () => {
    const pool = poolDeSpecs({ specsSource: 'groupesDAppartenance' }, cat);
    for (const c of composites) expect(pool, c.id).toContain(c.id);
    expect(pool).not.toContain('relatif-du-test');
  });

  it('Sans Peur d’un composite vaut contre le membre d’un Groupe inclus', () => {
    sousLeCatalogue(() => {
      for (const c of composites) {
        const brave = mk({ id: 'b', talents: [{ talentId: SANS_PEUR, spec: c.id, times: 1 }] });
        expect(sansPeurVs(brave, sourceCombattant(mk({ id: 'f', groups: [c.inclut![0]] }))), c.id).toBe(true);
        expect(sansPeurVs(brave, sourceCombattant(mk({ id: 'f', groups: ['ordinaire'] }))), c.id).toBe(false);
      }
    });
  });
});
