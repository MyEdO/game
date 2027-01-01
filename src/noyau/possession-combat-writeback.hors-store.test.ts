/**
 * Cascade combat → Possession (#618, #4804, #6143) — une bête possédée entre en rencontre par `projeterLaBete`
 * (`Combatant.id === Possession.uid`) ; à la fin du combat, `finalizeBattle` écrit son état sur la possession :
 * blessée → `blessures`, morte → `destroyed:true` (items CO-LOCALISÉS), indemne → aucune Blessure portée ; ses États
 * qui sortent de la rencontre et ses Blessures critiques → `corps`, repris à la rencontre suivante et au repos.
 */
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { finalizeBattle } from './combat/victoire';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { testScene } from '../scenes/scene.testkit';
import { inBattleId, porteurParId } from './monde/combatants';
import { projeterLaBete } from './monde/spawn';
import { possessionLabel, type Possession } from '../engine/possession';
import { hasCondition, projeterLesEtats } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { betesHorsRencontre } from './monde/combatants';
import { poserLesBlessures } from '../engine/characteristics';

const source = { book: 'livre-de-base', page: 1 } as const;
const ESPECE = {
  id: 'espece-de-la-fixture', type: 'planDeBestiaire', label: 'Espèce de la fixture', omis: 'Fixture sans rendu.', localisations: 'quadrupede', maison: 'fixture',
} satisfies NonNullable<LivreDeTest['planDeBestiaire.json']>[number];
const BETE = {
  id: 'bete-de-la-fixture', type: 'creatures', label: 'Bête de la fixture', titre: null, folder: null, source,
  appearance: { species: idDeFixtureSousCatalogue('planDeBestiaire', ESPECE.id, undefined, catalogueDeTest({})) },
  char: { M: 4, 'capacite-de-combat': 25, force: 30, endurance: 30, initiative: 20, agilite: 30, 'force-mentale': 20, B: 12 },
  traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
} satisfies NonNullable<LivreDeTest['creatures.json']>[number];
const OBJET = {
  id: 'ballot-de-la-fixture', type: 'trappings', label: 'Ballot de la fixture', accord: 'masculin', categorie: 'trapping', subType: null,
  availability: null, qualities: [], price: null, source,
} satisfies NonNullable<LivreDeTest['trappings.json']>[number];

const livre = livreDe(catalogueDuBanc());
const cat = catalogueDeTest({
  ...livre,
  'planDeBestiaire.json': [...livre['planDeBestiaire.json']!, ESPECE],
  'creatures.json': [...livre['creatures.json']!, BETE],
  'trappings.json': [...livre['trappings.json']!, OBJET],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });

describe('finalizeBattle — writeback de la bête possédée (#618, #4804)', () => {
  function rencontre(blessures?: number) {
    const W = combattantDeTest({ id: 'heros-de-la-fixture', camp: 'groupe', label: 'W' });
    banc.setState({ party: [W] });
    banc.getState().lancerLaScene(testScene());
    const possedee: Possession = {
      uid: 'pos-1', nature: 'bete', ownerId: W.id, label: 'Marguerite',
      location: { kind: 'avec-son-proprietaire' }, items: [itemFromTrappingById(OBJET.id, idsDeTest, undefined, undefined, cat)!],
      ref: { id: BETE.id }, sansCavalier: true, ...(blessures !== undefined ? { blessures } : {}),
    };
    banc.setState({ possessions: [possedee] });
    banc.getState().lancerLeCombat('enc-mutants');
    const bete = inBattleId(banc.getState().battle!, 'pos-1')!;
    expect(bete.camp, 'prémisse : la bête entre en rencontre').toBe('groupe');
    return bete;
  }
  const possession = () => banc.getState().possessions.find((x) => x.uid === 'pos-1');

  it('blessée sans Blessures portées → ses Blessures courantes sont écrites sur la possession', () => {
    const bete = rencontre();
    poserLesBlessures(bete, { ...bete.wounds, current: bete.wounds.max - 3 });
    finalizeBattle(banc.getState, banc.setState);
    expect(possession()).toMatchObject({ blessures: bete.wounds.max - 3 });
  });

  it('entre avec ses Blessures portées, puis les garde à la sortie', () => {
    const bete = rencontre(2);
    expect(bete.wounds.current).toBe(2);
    finalizeBattle(banc.getState, banc.setState);
    expect(possession()).toMatchObject({ blessures: 2 });
  });

  it('rétablie au maximum du profil → la possession ne porte plus de Blessures', () => {
    const bete = rencontre(2);
    poserLesBlessures(bete, { ...bete.wounds, current: bete.wounds.max });
    finalizeBattle(banc.getState, banc.setState);
    expect(possession()).not.toHaveProperty('blessures');
  });

  it('tuée → destroyed:true, items CO-LOCALISÉS', () => {
    const bete = rencontre();
    poserLesBlessures(bete, { ...bete.wounds, current: 0 });
    bete.dead = true;
    finalizeBattle(banc.getState, banc.setState);
    expect(possession()).toMatchObject({ destroyed: true, items: [expect.anything()] });
  });

  it('ses États qui sortent de la rencontre et ses Blessures critiques reviennent à la rencontre suivante et au repos (#6143)', () => {
    const bete = rencontre();
    poserLEtat(bete, 'extenue', 2, cat);
    poserLEtat(bete, 'a-terre', 1, cat);
    bete.criticalWounds = 1;
    bete.critEntriesSuffered = ['crit-test'];
    finalizeBattle(banc.getState, banc.setState);
    banc.setState({ battle: null });
    const repos = betesHorsRencontre(banc.getState()).find((c) => c.id === 'pos-1')!;
    expect(repos.conditions.find((x) => x.id === 'extenue')?.value, 'au repos : Exténuée (LDB 16)').toBe(2);
    expect(hasCondition(repos, 'a-terre'), 'un État de rencontre ne sort pas (LDB 16)').toBe(false);
    expect(repos).toMatchObject({ criticalWounds: 1, critEntriesSuffered: ['crit-test'] });
    banc.getState().lancerLeCombat('enc-mutants');
    const suivante = inBattleId(banc.getState().battle!, 'pos-1')!;
    expect(suivante.conditions.find((x) => x.id === 'extenue')?.value).toBe(2);
    expect(suivante).toMatchObject({ criticalWounds: 1, critEntriesSuffered: ['crit-test'] });
  });

  it('entre en rencontre comme un héros : un État de rencontre gagné hors combat n’y entre pas (#6143, LDB 16)', () => {
    rencontre();
    finalizeBattle(banc.getState, banc.setState);
    banc.setState({ battle: null, possessions: banc.getState().possessions.map((p) => (p.nature === 'bete' ? { ...p, corps: { conditions: [{ id: 'a-terre', value: 1 }, { id: 'extenue', value: 1 }] } } : p)) });
    banc.getState().lancerLeCombat('enc-mutants');
    const bete = inBattleId(banc.getState().battle!, 'pos-1')!;
    expect(hasCondition(bete, 'a-terre')).toBe(false);
    expect(hasCondition(bete, 'extenue')).toBe(true);
  });

  it('remise de ses États et Critiques → la possession ne porte plus de corps (#6143)', () => {
    const bete = rencontre();
    poserLEtat(bete, 'extenue', 1, cat);
    finalizeBattle(banc.getState, banc.setState);
    expect(possession()).toHaveProperty('corps');
    banc.getState().lancerLeCombat('enc-mutants');
    const suivante = inBattleId(banc.getState().battle!, 'pos-1')!;
    projeterLesEtats(suivante, []);
    finalizeBattle(banc.getState, banc.setState);
    expect(possession()).not.toHaveProperty('corps');
  });

  it('renommée, elle porte ce nom hors combat et en rencontre ; sans nom donné, celui de son catalogue (#7465)', () => {
    rencontre();
    finalizeBattle(banc.getState, banc.setState);
    banc.setState({ battle: null });
    banc.getState().renommerLaPossession('pos-1', 'Goupil');
    expect(porteurParId(banc.getState(), 'pos-1')?.label).toBe('Goupil');
    banc.getState().lancerLeCombat('enc-mutants');
    expect(inBattleId(banc.getState().battle!, 'pos-1')!.label).toBe('Goupil');
    banc.getState().renommerLaPossession('pos-1', 'Rousse');
    expect(inBattleId(banc.getState().battle!, 'pos-1')!.label, 'renommée en pleine rencontre').toBe('Rousse');
    const sansNom = { ...possession()!, label: undefined } as Possession & { nature: 'bete' };
    expect(projeterLaBete(sansNom, undefined, cat).label).toBe(possessionLabel(sansNom, cat));
  });
});
