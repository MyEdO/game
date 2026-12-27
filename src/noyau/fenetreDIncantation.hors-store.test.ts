import { describe, it, expect } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { LIVRE_D_INCANTATION } from '../engine/catalogueIncantation.testkit';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { EntreeVivante } from '../data/schemas/datasets';
import { testScene } from '../scenes/test-fixture';
import { ouvrirLeBanc } from './banc.testkit';
import { cascadeDeTest } from './cascade.testkit';
import { fenetreDIncantation } from './fenetreDIncantation';
import { jetsEnVue } from './jetsEnVue';
import { cleDeFixture } from './noyau.testkit';

type SpellData = EntreeDuDataset<'spells'>;

const epreuve = (id: string, champs: Partial<SpellData>): EntreeVivante<SpellData> => ({
  id, label: id, type: 'spells', ecole: 'Magie des Arcanes', family: 'arcane', subType: null, cn: 0,
  range: { kind: 'distance', value: { charOf: 'force-mentale' }, unite: 'm' },
  target: { kind: 'count', n: 1 },
  duration: { kind: 'instant' },
  desc: '',
  source: { book: 'livre-de-base', page: 238 },
  ...champs,
});

describe('le NI opposé, dans la fenêtre comme dans les jets en vue', () => {
  const NECROMANT = [{ talentId: 'magie-des-arcanes', spec: 'necromancie', times: 1 }];
  const RITUEL = epreuve('rituel-reduit-de-test', {
    cn: 50, isRitual: true,
    ritual: { type: 'Domaine de test', domains: [], xp: 200, components: '', conditions: '', sacrifices: '', consequences: '', reduced: { cn: 25, xp: 100, domains: ['necromancie'] } },
  });
  const SORT = epreuve('sort-focalise-de-test', { cn: 7 });

  it.each([
    ['un Rituel réduit lu au grimoire (VDM 02 l.398 ; VDM 12 l.647)', RITUEL, { support: { uid: 'g1', grimoire: true } }, { talents: NECROMANT }, 100],
    ['un Sort à réserve aboutie (LDB 46 l.132)', SORT, {}, { focus: { spell: SORT.id, dr: 7 } }, 0],
  ] as const)('%s', (_, sort, lecture, champs, ni) => {
    const catalogue = catalogueDeTest({
      ...LIVRE_D_INCANTATION, 'spells.json': [RITUEL, SORT],
      'talents.json': [{ id: 'magie-des-arcanes', type: 'talents', label: 'Arcane de test', source: { book: 'livre-de-base', page: 1 }, max: null, test: null, combat: { castingKind: 'arcane' } }],
    });
    const banc = ouvrirLeBanc();
    const mage = combattantDeTest({ id: 'mage-du-banc', skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }], ...champs } as never);
    banc.setState({
      catalogue,
      party: [mage],
      pendingCascade: cascadeDeTest([{ id: 'incantation-du-banc', kind: cleDeFixture('castJet'), jet: 'incantation', actorId: mage.id }]),
      pendingCast: { casterId: mage.id, targetId: mage.id, spellId: sort.id, ...lecture, missile: false, result: null },
    });
    const affiche = () => [fenetreDIncantation(banc.getState())!.ligne!.label, jetsEnVue(banc.getState()).find((jet) => jet.flux === 'incantation')?.lignes[0]];
    expect(fenetreDIncantation(banc.getState())!.ni).toBe(ni);
    expect(affiche()).toMatchObject([`Incantation / NI ${ni}`, { test: `Incantation / NI ${ni}` }]);
    banc.getState().jetLancer('incantation');
    mage.focus = undefined;
    expect(banc.getState().pendingCast?.result?.niRequired).toBe(ni);
    expect(affiche(), 'jeté : le NI figé au résultat').toMatchObject([`Incantation / NI ${ni}`, { test: `Incantation / NI ${ni}` }]);
  });
});

describe('le catalogue du banc sert la fenêtre d’incantation', () => {
  it('un sort propre au catalogue est affiché avec le NI de lecture au grimoire', () => {
    const sort = epreuve('sort-propre-au-catalogue-fenetre', { label: 'Orbe du banc', cn: 7 });
    const catalogue = catalogueDeTest({ ...LIVRE_D_INCANTATION, 'spells.json': [sort] });
    const banc = ouvrirLeBanc();
    const mage = combattantDeTest({ id: 'mage-du-banc' });
    banc.setState({
      catalogue,
      party: [mage],
      pendingCascade: cascadeDeTest([{ id: 'incantation-du-banc', kind: cleDeFixture('castJet'), jet: 'incantation', actorId: mage.id }]),
      pendingCast: { casterId: mage.id, targetId: mage.id, spellId: sort.id, support: { uid: 'grimoire-du-banc', grimoire: true }, missile: false, result: null },
    });
    expect(fenetreDIncantation(banc.getState())).toMatchObject({
      sort: sort.label, ni: 14, ligne: { label: 'Incantation / NI 14' },
    });
    expect(jetsEnVue(banc.getState()).find((jet) => jet.flux === 'incantation')?.lignes[0]).toMatchObject({
      test: 'Incantation / NI 14', reference: { genre: 'competence', id: 'langue', spec: 'magick' },
    });
  });

  it('une Prière propre au catalogue n’offre le ton que sous sa règle de composition', () => {
    const priere = epreuve('priere-propre-au-catalogue-fenetre', { family: 'beni' });
    const catalogueDeLaPriere = (regles: LivreDeTest['regles'] = {}) => catalogueDeTest({
      ...LIVRE_D_INCANTATION,
      regles,
      'spells.json': [priere],
      'reglesOptionnelles.json': [...LIVRE_D_INCANTATION['reglesOptionnelles.json'], {
        id: 'priere-conviction', type: 'reglesOptionnelles', label: 'Voix du banc', group: 'Prières',
        ref: 'LDB 40 l.42', kind: 'flag', default: false,
      }],
    });
    const banc = ouvrirLeBanc();
    const pretre = combattantDeTest({ id: 'pretre-du-banc', kind: 'heros' });
    banc.setState({
      catalogue: catalogueDeLaPriere(),
      party: [pretre],
      pendingCast: { casterId: pretre.id, targetId: pretre.id, spellId: priere.id, missile: false, result: null },
    });
    expect(fenetreDIncantation(banc.getState())).toMatchObject({ priere: true, ton: null });
    banc.setState({ catalogue: catalogueDeLaPriere({ 'priere-conviction': true }) });
    expect(fenetreDIncantation(banc.getState())?.ton?.options.map((option) => option.valeur)).toEqual([false, true]);
  });

  it('la ligne d’incantation reçoit le bonus d’environnement du domaine composé', () => {
    const sort = epreuve('sort-de-vie-du-banc', { domainId: { id: 'vie' } });
    const banc = ouvrirLeBanc();
    const mage = combattantDeTest({ id: 'mage-de-la-vie-du-banc' });
    banc.setState({
      enSceneDepuis: 0,
      catalogue: catalogueDeTest({ ...LIVRE_D_INCANTATION, 'spells.json': [sort] }),
      party: [mage],
      scene: { ...testScene(), environment: 'rural' },
      pendingCast: { casterId: mage.id, targetId: mage.id, spellId: sort.id, missile: false, result: null },
    });
    expect(fenetreDIncantation(banc.getState())?.ligne).toMatchObject({ base: 30, target: 30 });
    const catalogue = catalogueDeTest({
      ...LIVRE_D_INCANTATION,
      'spells.json': [sort],
      'domains.json': [{
        id: 'vie', label: 'Vie du banc', type: 'domains', desc: '', source: sort.source,
        environmentBonus: { environments: ['rural'], mod: 12 },
      }],
    });
    banc.setState({ catalogue });
    expect(fenetreDIncantation(banc.getState())?.ligne).toMatchObject({
      base: 30, target: 42, mods: [{ label: 'Environnement', value: 12 }],
    });
  });
});
