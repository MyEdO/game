/**
 * Magie ENVIRONNEMENTALE des *Vents de Magie* (`VDM 84-93`, option `magie-vdm-environnementale`) :
 * l'état magique du LIEU (palier de Saturation + phénomènes arcaniques) modifie les Tests
 * d'Incantation / de Focalisation / de Dissipation.
 *
 * Les attendus chiffrés ci-dessous sont relus au Source (`Source/Warhammer v4 - Les Vents de
 * Magie/14 - Les Vents a l'oeuvre.md`), folios 189-207.
 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import {
  chiffresDuLieu as chiffresAuTest,
  environmentNIMods,
  environmentWidensCrit,
  lieuChange,
  lignesDuLieu as lignesAuTest,
  modDR,
  palierDuLieu,
  phenomeneEnCours,
} from './magicEnvironment';
import {
  findArcanePhenomenonById, type ArcaneData, type ArcanePhenomenon,
  type PhenomenonTest, type PhenomenonTestMod, type SaturationLevel,
} from '../data/schemas/catalogue/arcanePhenomena';
import { castTestDRModsInconditionnels, resolveCasting, castLandProbability, castTestDRModsSurReussite, rederiveCastSL } from './testDeMagie';
import { castingNumberOf, focalisationAboutie, niSansFocalisation, reserveDeFocalisation } from './magic';
import { resolveFocus } from './focalisation.testkit';
import { sommeDesModificateursDR, type Combatant } from './types';
import { makeRNG, type RNG, d100 } from './dice';
import { lignesAuDe, ligneQuiDoitSesDes } from './tests';
import { testAuLieu } from './magic';
import type { MagicEnvironment } from './magicEnvironment';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { politiqueDIncantation } from './politiqueDIncantation';
import { effectiveCastingNumber } from './castingNumber';
import { CAT_DE_SORTS, sortDeTest } from './grimoireCatalogue.testkit';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { campaignStart, daysPerYear, MINUTES_PER_DAY } from './clock';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';
import { MOIS_DE_FIXTURE } from './profilsDeVoyageDeTest.testkit';

const RULE = 'magie-vdm-environnementale';
const gatedByRule = { id: RULE } as const;
const source = { book: 'vents-de-la-magie', page: 190 } as const;
const incantation = ['incantation'] as const;
const focalisation = ['focalisation'] as const;
const lesDeux = ['incantation', 'focalisation'] as const;

const mod = (tests: readonly PhenomenonTest[], dr: number, extra: Partial<PhenomenonTestMod> = {}): PhenomenonTestMod =>
  ({ tests: [...tests], dr, source, ...extra });

const niveau = (id: string, order: number, testMods: PhenomenonTestMod[], details: Partial<SaturationLevel> = {}): SaturationLevel =>
  ({ id, label: id, ordre: order, gatedByRule, effectsMin: 0, effectsMax: 0, testMods, source, desc: '', ...details });

const phenomene = (id: string, kind: ArcanePhenomenon['kind'], testMods: PhenomenonTestMod[], details: Partial<ArcanePhenomenon> = {}): ArcanePhenomenon =>
  ({ id, label: id, kind, gatedByRule, testMods, source, desc: '', ...details });

const colleges = ['feu', 'lumiere', 'mort', 'vie', 'cieux', 'metal', 'ombres', 'bete'] satisfies NonNullable<NonNullable<PhenomenonTestMod['scope']>['domains']>;
const drDie = { faces: 10, divide: 2, perRound: true };
const TEMOIN: ArcaneData = {
  id: 'arcane-phenomena', label: 'Lieu témoin', type: 'arcane-phenomena',
  windSaturationEffects: [], tables: [],
  saturationLevels: [
    niveau('basse', 1, [mod(lesDeux, -1)]),
    niveau('normale', 2, []),
    niveau('elevee', 3, [mod(lesDeux, 1, { scope: { dominantWinds: true } })]),
    niveau('extreme', 4, [
      mod(incantation, 2, { scope: { dominantWinds: true } }),
      mod(incantation, 1, { scope: { nonDominantWinds: true } }),
    ]),
    niveau('corrompue', 5, [], { corruption: { astre: { id: 'morrslieb' }, chance: 10, nature: { id: 'corruption-chaotique' }, maison: 'fixture', source } }),
  ],
  phenomena: [
    phenomene('ligne-de-force-naturelle', 'ligne-de-force', [mod(incantation, 1)]),
    phenomene('ligne-de-force-artificielle', 'ligne-de-force', [mod(incantation, 1)]),
    phenomene('pierre-gardienne-refraction', 'pierre-gardienne', [
      mod(focalisation, 1, { windRestricted: true, scope: { domains: colleges } }),
      mod(focalisation, -1, { scope: { domainsExcept: colleges } }),
    ]),
    phenomene('pierre-gardienne-attenuation', 'pierre-gardienne', [mod(incantation, -2), mod(['dissipation'], 2)]),
    phenomene('pierre-gardienne-amplification', 'pierre-gardienne', [mod(incantation, 2)]),
    phenomene('cercle-d-oghams', 'pierre-gardienne', [mod(lesDeux, 1, { scope: { domains: ['vie', 'magie-naturelle'] } })]),
    phenomene('nexus-toile-geomantique', 'nexus', [mod(focalisation, 2)]),
    phenomene('ligne-de-dhar', 'ligne-de-force', [mod(incantation, 1, { scope: { domains: ['sorcellerie', 'dhar'], chaosMagic: true } })]),
    phenomene('corruption-chaotique', 'corruption', [mod(lesDeux, 1, { scope: { chaosMagic: true } })]),
    phenomene('corruption-necromantique', 'corruption', [mod(lesDeux, 1, { scope: { domains: ['dhar'] } })]),
    phenomene('tempete-de-magie', 'tempete', [mod(incantation, 2)]),
    phenomene('jonction-tellurique', 'nexus', [mod(incantation, 1, { drMax: 3 })]),
    phenomene('jonction-saturee', 'appui-arcanique', [
      mod(incantation, 2, { drMax: 8, maison: 'Borne basse du banc.' }),
    ], { critOnTens: true }),
    phenomene('faille-du-warp', 'appui-arcanique', [mod(incantation, 1, { drMax: 5, drDie })]),
    phenomene('portail-magique', 'appui-arcanique', [mod(incantation, 1, { drMax: 5, drDie })]),
    phenomene('grand-vortex', 'vortex', [], { saturation: { levelsPerYear: -1, source } }),
    phenomene('forge-d-henoth', 'site', [
      mod(incantation, 2, { scope: { domains: ['metal'] } }),
      mod(focalisation, -2, { scope: { domains: ['metal'] } }),
    ]),
    phenomene('taverne-d-uli', 'site', [mod(lesDeux, 1, { drMax: 3, scope: { domains: ['feu'] }, maison: 'Borne basse du banc.' })]),
    phenomene('site-sans-regle', 'site', [
      mod(incantation, 1, { surReussite: true, scope: { domains: ['bete'] } }),
      mod(incantation, 1, { surReussite: true, scope: { chaosMagic: true } }),
      mod(['incantation', 'dissipation'], -3),
      mod(incantation, -3, { scope: { domains: ['necromancie'] } }),
    ], { gatedByRule: undefined, critOnTens: true, niMods: [{ delta: 1, source }] }),
    phenomene('site-gate', 'site', [mod(incantation, 5)], { critOnTens: true, niMods: [{ delta: 2, source }] }),
    phenomene('vent-empreint', 'site', [mod(incantation, 1, { surReussite: true, scope: { domains: ['bete'] } })], { gatedByRule: undefined }),
    phenomene('chateau', 'site', [
      mod(['incantation', 'focalisation', 'dissipation'], -3),
      mod(lesDeux, -3, { scope: { domains: ['necromancie'], chaosMagic: true } }),
    ], { gatedByRule: undefined }),
    phenomene('ni-allege', 'site', [], { gatedByRule: undefined, niMods: [{ delta: -2, source }] }),
    phenomene('ni-du-chaos', 'site', [], { gatedByRule: undefined, niMods: [{ delta: -2, scope: { chaosMagic: true }, source }] }),
    phenomene('critique-sur-dix', 'site', [], { gatedByRule: undefined, critOnTens: true }),
    phenomene('pierres-de-barbaneagra', 'site', [mod(lesDeux, 2, { scope: { domains: ['ombres'] } })]),
  ],
};
const OFF = catalogueDeTest({ ...LIVRE_D_INCANTATION, 'arcane-phenomena.json': TEMOIN });
const ON = catalogueDeTest({ ...LIVRE_D_INCANTATION, 'arcane-phenomena.json': TEMOIN, regles: { [RULE]: true } });

/** Le lieu témoin, ses phénomènes à effet sur la Saturation d'une région. */
const DE_REGION: ArcaneData = { ...TEMOIN, phenomena: [
  ...TEMOIN.phenomena.filter((p) => p.id !== 'tempete-de-magie'),
  phenomene('tempete-de-magie', 'tempete', [], { saturation: { niveaux: 1, source } }),
  phenomene('montante', 'site', [], { saturation: { levelsPerYear: 1, saufAvec: ['retenue'] as never, source } }),
  phenomene('drain', 'site', [], { saturation: { levelsPerYear: -3, source } }),
  phenomene('mensuel', 'site', [], { saturation: { levelsPerMonth: 1, source } }),
  phenomene('retenue', 'site', []),
] };
const catDeRegion = (regle: boolean): ReturnType<typeof catalogueDeTest> =>
  catalogueDeTest({ ...LIVRE_D_INCANTATION, 'calendarMonths.json': MOIS_DE_FIXTURE, 'arcane-phenomena.json': DE_REGION, regles: { [RULE]: regle } });
const REGION = catDeRegion(true);
const REGION_SANS_REGLE = catDeRegion(false);
const AN = daysPerYear(REGION) * MINUTES_PER_DAY, DEBUT = campaignStart(REGION);

const spell = (domainId: string | null) => (domainId === null ? {} : { domain: { id: domainId } });
const sorcier = (talents: { talentId: string; spec?: string }[] = []): Combatant =>
  (combattantDeTest({ id: 'c1', label: 'Sorcier', talents: talents.map((x) => ({ times: 1, ...x })) }));

type Joue = Parameters<typeof testAuLieu>[0];
const lignesDuLieu = (sort: Parameters<typeof lignesAuTest>[0], joue: Joue, part: 'toujours' | 'reussite', env: MagicEnvironment, qui?: Combatant, cat?: Catalogue) =>
  lignesAuTest(sort, testAuLieu(joue), part, env, qui, cat);

/** Le DR du lieu à un Test : la somme de ses lignes. */
const environmentTestDR = (...lu: Parameters<typeof lignesDuLieu>): number => sommeDesModificateursDR(lignesDuLieu(...lu));

describe('option du catalogue', () => {
  it('DÉSACTIVÉE : aucun modificateur, même dans une zone en Saturation Extrême', () => {
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', { saturationLevelId: 'extreme', dominantWinds: ['feu'] }, undefined, OFF)).toBe(0);
    expect(environmentWidensCrit({ phenomena: [{ id: 'jonction-saturee' }] }, OFF)).toBe(false);
  });

  it('chaque lecteur (DR, NI, Critique) ne ferme que le phénomène que sa donnée soumet à la règle', () => {
    const lit = (id: string, cat: typeof OFF) => {
      const env = { phenomena: [{ id }] };
      return [environmentTestDR(spell('feu'), 'incantation', 'toujours', env, undefined, cat), environmentNIMods(env, cat).map((m) => m.delta), environmentWidensCrit(env, cat)];
    };
    expect(lit('site-sans-regle', OFF)).toEqual([-3, [1], true]);
    expect(lit('site-gate', OFF)).toEqual([0, [], false]);
    expect(lit('site-gate', ON)).toEqual([5, [2], true]);
  });
});

describe('Altdorf : le 9 du dé (EDO 21 l.25)', () => {
  const site = { phenomena: [{ id: 'influence-d-altdorf' }] };
  const PAR_RESISTANCE = testAuLieu('dissipation', { skill: undefined });
  const EN_KHAZALID = testAuLieu('incantation', { skill: { id: 'langue', spec: 'khazalid' } });
  const lignes = (test = testAuLieu('incantation'), desDuTest?: { roll: number; dr: number }) => lignesAuTest(spell('feu'), test, 'toujours', { ...site, ...(desDuTest ? { desDuTest } : {}) });
  const dr = (de?: number, ...lu: Parameters<typeof lignes>) => sommeDesModificateursDR(lignesAuDe(lignes(...lu), de));

  it('avant le dé et sans 9, un DR ; à 9 aux dizaines ou aux unités, la ligne doit 1d10, qui le remplace une fois tombé, pour ce dé seul', () => {
    expect([dr(), dr(18), dr(100)]).toEqual([1, 1, 1]);
    expect([18, 19, 92, 100].map((de) => ligneQuiDoitSesDes(lignes(), de))).toEqual([-1, 0, 0, -1]);
    const tombe = lignes(undefined, { roll: 19, dr: 7 });
    expect([ligneQuiDoitSesDes(tombe, 19), ligneQuiDoitSesDes(tombe, 92)]).toEqual([-1, 0]);
    expect([19, 18].map((de) => sommeDesModificateursDR(lignesAuDe(tombe, de)))).toEqual([7, 1]);
    expect(lignes()[0].auDe?.dr).toEqual({ n: 1, sides: 10 });
  });

  it('une estimation prend la moyenne du 1d10', () => {
    expect(sommeDesModificateursDR(lignesAuDe(lignes(testAuLieu('focalisation')), 9, true))).toBe(5);
  });

  it('tout Test de Langue (Magick) le reçoit, la Dissipation comprise ; ni celle par Résistance à la Magie, ni la lecture d’un parchemin d’une autre langue', () => {
    expect([testAuLieu('dissipation'), PAR_RESISTANCE, EN_KHAZALID].map((t) => dr(18, t))).toEqual([1, 0, 0]);
    const imparfaites = (test: Parameters<typeof chiffresAuTest>[1]) => chiffresAuTest(site, test).flatMap((p) => p.chiffres.map((c) => [c.resultat, c.imparfaite]));
    expect(imparfaites(testAuLieu('dissipation'))).toEqual([[{ contient: 9 }, 'majeure']]);
    expect([imparfaites(PAR_RESISTANCE), imparfaites(EN_KHAZALID)]).toEqual([[], []]);
  });

  it('le château Reiksguard pèse sur les mêmes Tests (EER 040 l.15), Tzeentch sur ceux qui lancent et focalisent (EDOC 101 l.13)', () => {
    const TESTS = [testAuLieu('incantation'), testAuLieu('focalisation'), testAuLieu('dissipation'), PAR_RESISTANCE, EN_KHAZALID];
    const reiksguard = { phenomena: [{ id: 'chateau-reiksguard' }] };
    expect(TESTS.map((t) => sommeDesModificateursDR(lignesAuTest(spell('feu'), t, 'toujours', reiksguard)))).toEqual([-3, -3, -3, 0, 0]);
    expect(TESTS.map((t) => chiffresAuTest({ phenomena: [{ id: 'influence-de-tzeentch' }] }, t).length)).toEqual([1, 1, 0, 0, 1]);
  });
});

describe('lignes du lieu', () => {
  const env = { phenomena: [{ id: 'site-sans-regle' }, { id: 'ligne-de-force-naturelle' }] };
  const lignes = (part: 'toujours' | 'reussite', s: Parameters<typeof lignesDuLieu>[0] = spell('bete')) =>
    lignesDuLieu(s, 'incantation', part, env, undefined, ON).map((l) => [l.label, l.dr, l.ref?.category, l.ref?.id]);

  it('une ligne par phénomène, à sa fiche ; la part « réussite » n’entre pas dans « toujours »', () => {
    expect(lignes('toujours', spell('necromancie'))).toEqual([
      ['site-sans-regle', -6, 'arcanePhenomena', 'site-sans-regle'],
      ['ligne-de-force-naturelle', 1, 'arcanePhenomena', 'ligne-de-force-naturelle'],
    ]);
    expect(lignes('reussite')).toEqual([['site-sans-regle', 1, 'arcanePhenomena', 'site-sans-regle']]);
    expect(lignes('reussite', spell('feu'))).toEqual([]);
  });

  it('Magie du Chaos : la famille du sort suffit, sans Talent du lanceur', () => {
    expect(lignes('reussite', { famille: 'chaos' })).toEqual([['site-sans-regle', 1, 'arcanePhenomena', 'site-sans-regle']]);
    expect(lignes('reussite', { famille: 'arcane' })).toEqual([]);
  });
});

describe('Saturation environnementale (folio 190)', () => {
  it('Basse : −1 DR aux Tests d’Incantation et de Focalisation de TOUS les Domaines', () => {
    const env = { saturationLevelId: 'basse' };
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', env, undefined, ON)).toBe(-1);
    expect(environmentTestDR(spell('feu'), 'focalisation', 'toujours', env, undefined, ON)).toBe(-1);
    expect(environmentTestDR(spell('sorcellerie'), 'incantation', 'toujours', env, undefined, ON)).toBe(-1);
  });

  it('Normale : aucun modificateur', () => {
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', { saturationLevelId: 'normale' }, undefined, ON)).toBe(0);
  });

  it('Élevée : +1 DR pour le ou les Domaines prépondérants SEULEMENT', () => {
    const env = { saturationLevelId: 'elevee', dominantWinds: ['feu', 'metal'] };
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('metal'), 'focalisation', 'toujours', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('vie'), 'incantation', 'toujours', env, undefined, ON)).toBe(0);
  });

  it('Extrême : +2 DR d’Incantation pour les prépondérants, +1 DR pour tous les autres', () => {
    const env = { saturationLevelId: 'extreme', dominantWinds: ['feu'] };
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', env, undefined, ON)).toBe(2);
    expect(environmentTestDR(spell('vie'), 'incantation', 'toujours', env, undefined, ON)).toBe(1);
  });

  it('sans Vent prépondérant déclaré, l’Élevée ne donne RIEN (jamais un bonus par défaut)', () => {
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', { saturationLevelId: 'elevee' }, undefined, ON)).toBe(0);
  });

  it('un Sort SANS Domaine (Magie mineure) échappe aux modificateurs par Vent', () => {
    const env = { saturationLevelId: 'extreme', dominantWinds: ['feu'] };
    expect(environmentTestDR(spell(null), 'incantation', 'toujours', env, undefined, ON)).toBe(0);
  });
});

describe('Phénomènes arcaniques (folios 193-198)', () => {
  it('Ligne de force : +1 DR à l’Incantation, quel que soit le Domaine', () => {
    for (const id of ['ligne-de-force-naturelle', 'ligne-de-force-artificielle']) {
      expect(environmentTestDR(spell('vie'), 'incantation', 'toujours', { phenomena: [{ id }] }, undefined, ON)).toBe(1);
    }
  });

  it('Réfraction : +1 DR de Focalisation aux Domaines des Collèges, −1 DR aux autres', () => {
    const env = { phenomena: [{ id: 'pierre-gardienne-refraction' }] };
    expect(environmentTestDR(spell('cieux'), 'focalisation', 'toujours', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('necromancie'), 'focalisation', 'toujours', env, undefined, ON)).toBe(-1);
    expect(environmentTestDR(spell('cieux'), 'incantation', 'toujours', env, undefined, ON)).toBe(0);
  });

  it('Vents distincts : la pierre qui réfracte Azyr ne donne son bonus qu’à Azyr (VDM 86 l.46)', () => {
    const env = { phenomena: [{ id: 'pierre-gardienne-refraction', ventsDeMagie: ['cieux'] }] };
    expect(environmentTestDR(spell('cieux'), 'focalisation', 'toujours', env, undefined, ON)).toBe(1);
    // Un Domaine de Collège NON réfracté perd le bonus (la restriction mord)…
    expect(environmentTestDR(spell('feu'), 'focalisation', 'toujours', env, undefined, ON)).toBe(0);
    // …et le malus général des autres Domaines reste dû : le RAW ne restreint que le BONUS.
    expect(environmentTestDR(spell('necromancie'), 'focalisation', 'toujours', env, undefined, ON)).toBe(-1);
  });

  it('les Vents déclarés par le site n’OUVRENT jamais une portée fermée', () => {
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', { phenomena: [{ id: 'cercle-d-oghams', ventsDeMagie: ['feu'] }] }, undefined, ON)).toBe(0);
    expect(environmentTestDR(spell('vie'), 'incantation', 'toujours', { phenomena: [{ id: 'ligne-de-dhar', ventsDeMagie: ['vie'] }] }, undefined, ON)).toBe(0);
    expect(environmentTestDR(spell('vie'), 'incantation', 'toujours', { phenomena: [{ id: 'cercle-d-oghams', ventsDeMagie: ['feu'] }] }, undefined, ON)).toBe(1);
  });

  it('Atténuation : −2 DR à l’Incantation, +2 DR à la Dissipation', () => {
    const env = { phenomena: [{ id: 'pierre-gardienne-attenuation' }] };
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', env, undefined, ON)).toBe(-2);
    expect(environmentTestDR(spell('feu'), 'dissipation', 'toujours', env, undefined, ON)).toBe(2);
  });

  it('Amplification : +2 DR à l’Incantation', () => {
    expect(environmentTestDR(spell('cieux'), 'incantation', 'toujours', { phenomena: [{ id: 'pierre-gardienne-amplification' }] }, undefined, ON)).toBe(2);
  });

  it('Cercle d’oghams : +1 DR (Incantation ET Focalisation) à la Vie et à la Magie naturelle seules', () => {
    const env = { phenomena: [{ id: 'cercle-d-oghams' }] };
    expect(environmentTestDR(spell('vie'), 'incantation', 'toujours', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('magie-naturelle'), 'focalisation', 'toujours', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', env, undefined, ON)).toBe(0);
  });

  it('Nexus de la Toile Géomantique : +2 DR de FOCALISATION (pas d’Incantation)', () => {
    const env = { phenomena: [{ id: 'nexus-toile-geomantique' }] };
    expect(environmentTestDR(spell('feu'), 'focalisation', 'toujours', env, undefined, ON)).toBe(2);
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', env, undefined, ON)).toBe(0);
  });

  it('Ligne de Dhar : +1 DR à la Sorcellerie et à la Magie noire, rien au Domaine de la Vie', () => {
    const env = { phenomena: [{ id: 'ligne-de-dhar' }] };
    expect(environmentTestDR(spell('sorcellerie'), 'incantation', 'toujours', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('dhar'), 'incantation', 'toujours', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('vie'), 'incantation', 'toujours', env, undefined, ON)).toBe(0);
  });

  it('Magie du Chaos : la portée se résout sur le LANCEUR (spec du Talent Magie du Chaos)', () => {
    const env = { phenomena: [{ id: 'corruption-chaotique' }] };
    const profane = sorcier();
    const id = 'talent-chaos-propre-au-catalogue-temoin';
    const cultiste = sorcier([{ talentId: id, spec: 'nurgle' }]);
    const avecTalent = catalogueDeTest({
      ...LIVRE_D_INCANTATION,
      'arcane-phenomena.json': TEMOIN,
      'talents.json': [{ id, label: 'Magie du Chaos du banc', type: 'talents', max: 1, desc: '', source, combat: { castingKind: 'chaos' } }],
      regles: { [RULE]: true },
    });
    expect(environmentTestDR(spell('vie'), 'incantation', 'toujours', env, profane, ON)).toBe(0);
    expect(environmentTestDR(spell('vie'), 'incantation', 'toujours', env, cultiste, ON)).toBe(0);
    expect(environmentTestDR(spell('vie'), 'incantation', 'toujours', env, cultiste, avecTalent)).toBe(1);
    expect(environmentTestDR(spell('vie'), 'focalisation', 'toujours', env, cultiste, avecTalent)).toBe(1);
  });

  it('Corruption nécromantique : +1 DR à la Magie noire', () => {
    const env = { phenomena: [{ id: 'corruption-necromantique' }] };
    expect(environmentTestDR(spell('dhar'), 'incantation', 'toujours', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('lumiere'), 'incantation', 'toujours', env, undefined, ON)).toBe(0);
  });

  it('Tempête de Magie : +2 DR à l’Incantation, cumulés avec les autres bonus', () => {
    const env = { phenomena: [{ id: 'tempete-de-magie' }, { id: 'ligne-de-force-naturelle' }] };
    expect(environmentTestDR(spell('mort'), 'incantation', 'toujours', env, undefined, ON)).toBe(3);
  });

  it('Jonction tellurique : le cas GÉNÉRAL du RAW est +1 DR, la fourchette monte à +3', () => {
    const mod = findArcanePhenomenonById('jonction-tellurique', ON)?.testMods?.[0];
    expect(mod?.dr).toBe(1);
    expect(mod?.drMax).toBe(3);
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', { phenomena: [{ id: 'jonction-tellurique' }] }, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', { phenomena: [{ id: 'jonction-tellurique', dr: 3 }] }, undefined, ON)).toBe(3);
  });

  it('un DR choisi HORS de la fourchette imprimée est ramené dans les bornes', () => {
    const mod = findArcanePhenomenonById('jonction-tellurique', ON)!.testMods![0];
    expect(modDR(mod, 9)).toBe(3);
    expect(modDR(mod, 0)).toBe(1);
  });

  it('Jonction saturée : la borne BASSE fait défaut (jamais la plus favorable au lanceur), avec sa justification maison', () => {
    const mod = findArcanePhenomenonById('jonction-saturee', ON)?.testMods?.[0];
    expect(mod?.dr).toBe(2);
    expect(mod?.drMax).toBe(8);
    expect(mod?.maison).toBeTruthy();
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', { phenomena: [{ id: 'jonction-saturee' }] }, undefined, ON)).toBe(2);
  });

  it('Jonction saturée : l’Incantation Critique s’élargit aux réussites finissant par 0', () => {
    expect(environmentWidensCrit({ phenomena: [{ id: 'jonction-saturee' }] }, ON)).toBe(true);
    expect(environmentWidensCrit({ phenomena: [{ id: 'ligne-de-force-naturelle' }] }, ON)).toBe(false);
  });

  it('Faille du Warp / Portail magique : fourchette +1 à +5 DR, loi 1d10/2 tirée par le SITE à chaque Round', () => {
    for (const id of ['faille-du-warp', 'portail-magique']) {
      const mod = findArcanePhenomenonById(id, ON)!.testMods![0];
      expect(mod.drDie).toEqual({ faces: 10, divide: 2, perRound: true });
      expect([mod.dr, mod.drMax]).toEqual([1, 5]);
      // Sans valeur tirée, la borne BASSE fait défaut ; le DR du Round entre par `ArcaneOccurrence.dr`.
      expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', { phenomena: [{ id }] }, undefined, ON)).toBe(1);
      expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', { phenomena: [{ id, dr: 4 }] }, undefined, ON)).toBe(4);
      expect(modDR(mod, 9)).toBe(5);
    }
  });

  it('une région gagne un niveau par an, ses phénomènes s’y ajoutent, bornée au palier sans effet et à Extrême (l.19, l.111, l.137)', () => {
    const palier = (depart: string, ans: number, phenomenes: string[] = [], cat = REGION) => palierDuLieu({ saturationLevelId: depart, phenomena: phenomenes.map((id) => ({ id, des: DEBUT })) }, DEBUT + ans * AN, cat, 1);
    expect([0, 0.9, 1, 2, 9].map((ans) => palier('normale', ans))).toEqual(['normale', 'normale', 'elevee', 'extreme', 'extreme']);
    expect([palier('normale', 1, ['montante']), palier('normale', 0, ['tempete-de-magie'])]).toEqual(['extreme', 'elevee']);
    expect([palier('elevee', 5, ['grand-vortex']), palier('elevee', 5, ['grand-vortex', 'drain'])]).toEqual(['elevee', 'normale']);
    expect(palier('basse', 0.25, ['mensuel'])).toBe('extreme');
    expect(palier('normale', 1, ['montante', 'retenue'])).toBe('elevee');
    expect([palier('corrompue', 5, ['drain']), palier('normale', 0, ['tempete-de-magie'], REGION_SANS_REGLE)]).toEqual(['corrompue', 'normale']);
  });

  it('Grand Vortex : aucun modificateur de Test — il agit sur la Saturation (−1 niveau/an)', () => {
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', { phenomena: [{ id: 'grand-vortex' }] }, undefined, ON)).toBe(0);
    expect(findArcanePhenomenonById('grand-vortex', ON)?.saturation?.levelsPerYear).toBe(-1);
  });

  it('un phénomène inconnu du registre n’apporte RIEN (jamais une exception en plein Test)', () => {
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', { phenomena: [{ id: 'phenomene-inexistant' }] }, undefined, ON)).toBe(0);
  });
});

/** Lieux NOMMÉS du chapitre dont le RAW chiffre l'effet magique (`VDM 88 l.19 / VDM 89 l.29 / VDM 91 l.27). */
describe('sites arcaniques nommés (folios 200-204)', () => {
  it('Forge d’Henoth : +2 DR d’Incantation et −2 DR de Focalisation au Domaine du Métal SEUL', () => {
    const env = { phenomena: [{ id: 'forge-d-henoth' }] };
    expect(environmentTestDR(spell('metal'), 'incantation', 'toujours', env, undefined, ON)).toBe(2);
    expect(environmentTestDR(spell('metal'), 'focalisation', 'toujours', env, undefined, ON)).toBe(-2);
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', env, undefined, ON)).toBe(0);
    expect(environmentTestDR(spell('feu'), 'focalisation', 'toujours', env, undefined, ON)).toBe(0);
  });

  it('Taverne d’Uli : bonus au Feu, borne BASSE +1 par défaut, plafond +3 selon la teneur des débats', () => {
    const mod = findArcanePhenomenonById('taverne-d-uli', ON)?.testMods?.[0];
    expect([mod?.dr, mod?.drMax]).toEqual([1, 3]);
    expect(mod?.maison).toBeTruthy();
    expect(environmentTestDR(spell('feu'), 'incantation', 'toujours', { phenomena: [{ id: 'taverne-d-uli' }] }, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('feu'), 'focalisation', 'toujours', { phenomena: [{ id: 'taverne-d-uli', dr: 3 }] }, undefined, ON)).toBe(3);
    expect(environmentTestDR(spell('metal'), 'incantation', 'toujours', { phenomena: [{ id: 'taverne-d-uli', dr: 3 }] }, undefined, ON)).toBe(0);
  });

  it('Pierres de Barbaneagra : +2 DR d’Incantation ET de Focalisation au Domaine des Ombres seul', () => {
    const env = { phenomena: [{ id: 'pierres-de-barbaneagra' }] };
    expect(environmentTestDR(spell('ombres'), 'incantation', 'toujours', env, undefined, ON)).toBe(2);
    expect(environmentTestDR(spell('ombres'), 'focalisation', 'toujours', env, undefined, ON)).toBe(2);
    expect(environmentTestDR(spell('mort'), 'incantation', 'toujours', env, undefined, ON)).toBe(0);
  });
});

/**
 * CÂBLAGE réel : le delta ne vaut que s'il atteint les Tests. Le jet est
 * figé (RNG déterministe), seul le contexte de lieu change — la preuve est le DELTA de DR.
 */
describe('câblage — l’Incantation, son estimation et la Focalisation lisent le lieu', () => {

  const mk = (p: Partial<Combatant> = {}): Combatant =>
    (combattantDeTest({
      id: 'c', label: 'Sujet', camp: 'groupe',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 90, sociabilite: 30 },
      wounds: blessuresDeBase(14), advantage: elanFixe(0), conditions: [], movement: 4,
      weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
      skills: [{ id: 'langue', characteristic: 'intelligence', spec: 'magick', advances: 5 }, { id: 'focalisation', characteristic: 'force-mentale', advances: 5 }],
      talents: [], spells: [], xp: 0,
      ...p,
    }));

  const feu = { id: 's', label: 'Flamme d’essai', domain: { id: 'feu' }, cn: 0, range: null, target: 1, duration: null, damage: 0, desc: '' };
  const lieu = { saturationLevelId: 'elevee', dominantWinds: ['feu'] };

  it('resolveCasting : +1 DR sur le MÊME jet dans une zone Élevée dominée par Aqshy', () => {
    const sansLieu = resolveCasting(mk(), feu, d100(makeRNG(7)), 'intermediaire', undefined, undefined, undefined, {}, undefined, ON);
    const avecLieu = resolveCasting(mk(), feu, d100(makeRNG(7)), 'intermediaire', 0, {}, {}, lieu, undefined, ON);
    expect(avecLieu.roll).toBe(sansLieu.roll);
    expect(avecLieu.sl - sansLieu.sl).toBe(1);
  });

  it('resolveCasting : l’option DÉSACTIVÉE rend le contexte de lieu inopérant (non-régression)', () => {
    const sansLieu = resolveCasting(mk(), feu, d100(makeRNG(7)), 'intermediaire', undefined, undefined, undefined, {}, undefined, OFF);
    const avecLieu = resolveCasting(mk(), feu, d100(makeRNG(7)), 'intermediaire', 0, {}, {}, lieu, undefined, OFF);
    expect(avecLieu.sl).toBe(sansLieu.sl);
  });

  it('castLandProbability reste le MIROIR de resolveCasting : elle lit le même lieu', () => {
    const spellNI = { ...feu, cn: 2 };
    expect(castLandProbability(mk(), spellNI, { env: lieu }, ON)).toBeGreaterThan(castLandProbability(mk(), spellNI, { env: {} }, ON));
  });

  it('le lieu entre dans le DR du Test de Focalisation', () => {
    const dr = (env = {}, cat = ON) => castTestDRModsInconditionnels(mk(), 'focalisation', { spell: feu, env }, cat);
    expect([dr(), dr(lieu), dr(lieu, OFF)]).toEqual([0, 1, 0]);
  });

  it('resolveFocus : le lieu entre dans le DR de Focalisation', () => {
    const sansLieu = resolveFocus(mk(), feu, makeRNG(7), undefined, undefined, undefined, undefined, {}, ON);
    const avecLieu = resolveFocus(mk(), feu, makeRNG(7), 'intermediaire', false, 0, {}, lieu, ON);
    expect(avecLieu.roll).toBe(sansLieu.roll);
    expect(avecLieu.dr - sansLieu.dr).toBe(1);
  });

  const de = (n: number): RNG => ({ ...makeRNG(1), int: () => n });
  const au = (...ids: string[]) => ({ phenomena: ids.map((id) => ({ id })) });
  const duDomaine = (id: string, cn = 0) => ({ ...feu, id: `sort-${id}`, domain: { id }, cn });
  const priere = { ...feu, id: 'priere-d-essai', domain: undefined, famille: 'beni' as const };
  const pretre = () => mk({ skills: [{ id: 'priere', advances: 5 }] as never });
  const lance = (s: Parameters<typeof resolveCasting>[1], r: number, env = {}, c = mk(), cat = OFF) =>
    resolveCasting(c, s, d100(de(r)), 'intermediaire', 0, {}, {}, env, undefined, cat);

  it('lieu « sur réussite » : +1 DR au Test réussi du Domaine visé, 0 au Test raté ; il fait partir un sort au NI manqué de 1 (EER 084 l.7)', () => {
    const ecart = (domaine: string, r: number) => lance(duDomaine(domaine), r, au('vent-empreint')).sl - lance(duDomaine(domaine), r).sl;
    expect([ecart('bete', 23), ecart('bete', 73), ecart('feu', 23)]).toEqual([1, 0, 0]);
    const ni = lance(duDomaine('bete'), 23).sl + 1;
    expect([lance(duDomaine('bete', ni), 23).cast, lance(duDomaine('bete', ni), 23, au('vent-empreint')).cast]).toEqual([false, true]);
  });

  it('château : −3 et −6 DR en Incantation et en Focalisation, −3 en Dissipation (EER 040 l.15)', () => {
    const env = au('chateau');
    const focalise = (s: typeof feu, e = {}) => resolveFocus(mk(), s, de(23), 'intermediaire', false, 0, {}, e, OFF).sl!;
    for (const [domaine, attendu] of [['feu', -3], ['necromancie', -6]] as const) {
      const s = duDomaine(domaine);
      expect([lance(s, 23, env).sl - lance(s, 23).sl, focalise(s, env) - focalise(s)], domaine).toEqual([attendu, attendu]);
    }
    expect(castTestDRModsInconditionnels(mk(), 'dissipation', { env }, OFF) - castTestDRModsInconditionnels(mk(), 'dissipation', { env: {} }, OFF)).toBe(-3);
    expect(castTestDRModsSurReussite(mk(), 'dissipation', { env }, OFF)).toBe(castTestDRModsSurReussite(mk(), 'dissipation', { env: {} }, OFF));
  });

  it('une Prière ne lit pas le lieu : ni DR, ni NI, ni Critique (LDB 40 l.13)', () => {
    const env = au('chateau', 'ni-allege', 'critique-sur-dix');
    for (const r of [20, 23, 73]) expect(lance(priere, r, env, pretre()), String(r)).toEqual(lance(priere, r, {}, pretre()));
    expect(lance(feu, 20, au('critique-sur-dix')).isCritical, 'prémisse : un Sort y est Critique').toBe(true);
    expect(castingNumberOf({ ...priere, cn: 5 }, env, [], pretre(), OFF)).toBe(5);
  });

  it.each(['vent-empreint', 'chateau', 'ni-allege'])('%s : l’estimation compte les cent dés du jet', (id) => {
    for (const s of [duDomaine('bete', 2), duDomaine('necromancie', 2), duDomaine('feu', 3)]) {
      const partis = Array.from({ length: 100 }, (_, i) => lance(s, i + 1, au(id)).cast).filter(Boolean).length;
      expect(castLandProbability(mk(), s, { env: au(id) }, OFF), s.id).toBe(partis / 100);
    }
    const [visite, nue] = [au(id), {}].map((env) => castLandProbability(mk(), duDomaine('bete', 2), { env }, OFF));
    expect(visite, 'prémisse : le lieu change la probabilité').not.toBe(nue);
  });

  it('le NI du lieu vaut pour l’Incantation, la cible de Focalisation, l’aboutissement et la réserve', () => {
    const env = au('ni-allege');
    const s = duDomaine('feu', 6);
    const focalisant = (dr: number) => mk({ focus: { spell: s.id, dr } });
    expect(lance(s, 23, env).niRequired).toBe(4);
    expect(niSansFocalisation(s, mk(), env, OFF)).toBe(4);
    expect([3, 4].map((dr) => focalisationAboutie(focalisant(dr), s, env, OFF))).toEqual([false, true]);
    expect([3, 4].map((dr) => reserveDeFocalisation(focalisant(dr), s, env, OFF))).toEqual([0, Infinity]);
    expect([3, 4].map((dr) => castingNumberOf(s, env, [], focalisant(dr), OFF))).toEqual([4, 0]);
  });

  const sortAuNi4 = { ...sortDeTest('couronne-de-flammes'), cn: 4 };
  const catDeSorts = (regles = {}) => catalogueDeTest({
    ...livreDe(CAT_DE_SORTS), ...LIVRE_D_INCANTATION, 'spells.json': [sortAuNi4], 'arcane-phenomena.json': TEMOIN, regles,
  });

  it('option d’incantation des Vents de Magie : le NI réduit lit le lieu et la réserve (VDM 10 l.131-133)', () => {
    const cat = catDeSorts({ 'magie-vdm-incantation': true });
    const c = mk({ focus: { spell: sortAuNi4.id, dr: 1 } });
    expect([castingNumberOf(sortAuNi4, au('ni-allege'), [], c, cat), castingNumberOf(sortAuNi4, {}, [], c, cat)]).toEqual([1, 3]);
  });

  it('sort lu au grimoire : la cible de Focalisation est le NI de l’Incantation, doublé puis allégé par le lieu (LDB 47 l.21)', () => {
    const cat = catDeSorts();
    const lecteur = mk({
      talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] as never,
      items: [{ uid: 'g1', label: 'Grimoire de test', kind: 'misc', capabilities: { isGrimoire: true }, sortsEcrits: [sortAuNi4.id], qualities: [], enc: 0, equipped: false }] as never,
    });
    const double = { ...sortAuNi4, cn: effectiveCastingNumber(sortAuNi4.cn, { id: sortAuNi4.id, kind: 'sort' }, politiqueDIncantation('niDuGrimoire', cat)) };
    expect([niSansFocalisation(sortAuNi4, lecteur, au('ni-allege'), cat), castingNumberOf(double, au('ni-allege'), [], lecteur, cat)]).toEqual([6, 6]);
  });

  it('un NI allégé pour la Magie du Chaos l’est pour un sort de sa famille, sans le Talent (EDOC 103 l.3-5)', () => {
    const s = duDomaine('feu', 6);
    expect([castingNumberOf({ ...s, famille: 'chaos' }, au('ni-du-chaos'), [], mk(), OFF), castingNumberOf(s, au('ni-du-chaos'), [], mk(), OFF)]).toEqual([4, 6]);
  });

  it('re-dérivation : un DR gagné garde la ligne « sur réussite » et relit le NI du lieu', () => {
    const env = au('vent-empreint', 'ni-allege');
    const s = duDomaine('bete', 6);
    const jet = lance(s, 23, env);
    expect([jet.sl, jet.niRequired, jet.cast]).toEqual([3, 4, false]);
    expect(rederiveCastSL(mk(), mk(), s, jet, false, 1, {}, env, OFF)).toMatchObject({ sl: 4, niRequired: 4, cast: true });
  });

  it('re-dérivation au cœur 5e : le Test devenu échec perd la ligne, le Test devenu réussite la gagne (CRB 024 l.58-63)', () => {
    const cat = catalogueDeTest({ ...livreDe(OFF), coeur: '5e' });
    const env = au('vent-empreint');
    const s = duDomaine('bete');
    const rederive = (r: number, bonus: number, e: object) => rederiveCastSL(mk(), mk(), s, lance(s, r, e, mk(), cat), false, bonus, {}, e, cat);
    expect([lance(s, 23, env, mk(), cat).sl, lance(s, 53, env, mk(), cat).sl]).toEqual([3, -1]);
    expect(rederive(23, 1, env)).toMatchObject({ sl: 4, cast: true });
    expect(rederive(23, -4, env)).toMatchObject({ sl: -2, cast: false });
    expect(rederive(53, 2, env)).toMatchObject({ sl: 2, cast: true });
    expect(rederive(53, 2, {})).toMatchObject({ sl: 1, cast: true });
  });
});

describe('le lieu changé à demeure (VDM 86 l.41-89, VDM 87 l.3-26)', () => {
  const cat = catalogueDuProcessus();
  const [ATTRACTION, REFRACTION, RESERVE] = ['pierre-gardienne-attraction', 'pierre-gardienne-refraction', 'reserve-de-dhar'];
  const change = (presents: Parameters<typeof lieuChange>[0], c: Parameters<typeof lieuChange>[1], des = 100) => lieuChange(presents, c, 100, des, cat);

  it('ce qui cesse à l’échéance y reste jusque-là ; ce qui naît alors n’y est pas encore', () => {
    const apres = change([{ id: ATTRACTION }], { remove: [ATTRACTION], pose: { id: RESERVE } }, 200);
    const ids = (minute: number) => apres.filter((o) => phenomeneEnCours(o, minute)).map((o) => o.id);
    expect([ids(199), ids(200)]).toEqual([[ATTRACTION], [RESERVE]]);
  });

  it('reposé, un phénomène garde la naissance la plus proche et réunit ses Vents, tous dès qu’il n’en restreint aucun', () => {
    expect(change([{ id: RESERVE, pose: true, des: 150 }], { pose: { id: RESERVE } }, 200)).toEqual([{ id: RESERVE, pose: true, des: 150 }]);
    expect(change([{ id: RESERVE }], { pose: { id: RESERVE } }, 200)).toEqual([{ id: RESERVE, pose: true }]);
    expect(change([{ id: REFRACTION, ventsDeMagie: ['feu'] }], { pose: { id: REFRACTION, ventsDeMagie: ['mort'] } })[0].ventsDeMagie).toEqual(['feu', 'mort']);
    expect(change([{ id: REFRACTION }], { pose: { id: REFRACTION, ventsDeMagie: ['mort'] } })[0].ventsDeMagie).toBeUndefined();
  });

  it('revenu, un phénomène reprend le temps qu’il a déjà passé au lieu (VDM 86 l.64)', () => {
    const AMPLIFICATION = 'pierre-gardienne-amplification';
    const otee = change([{ id: AMPLIFICATION, des: 40 }], { remove: [AMPLIFICATION] });
    expect(otee).toEqual([{ id: AMPLIFICATION, des: 40, jusquA: 100 }]);
    expect(lieuChange(otee, { pose: { id: AMPLIFICATION } }, 500, 500, cat)).toEqual([{ id: AMPLIFICATION, pose: true, des: 440 }]);
  });

  it('une pierre gardienne ôtée reste écrite, finie, pour le temps où elle a tenu une faille ; elle ne borne plus les propriétés (VDM 87 l.63)', () => {
    const otee = change([{ id: 'cercle-d-oghams' }, { id: ATTRACTION }], { remove: ['cercle-d-oghams'] });
    expect(otee).toEqual([{ id: 'cercle-d-oghams', jusquA: 100 }, { id: ATTRACTION }]);
    expect(change(otee, { pose: { id: REFRACTION } }).filter((o) => phenomeneEnCours(o, 100)).map((o) => o.id)).toEqual([ATTRACTION, REFRACTION]);
  });

  it('un phénomène posé joue sans la règle optionnelle de son entrée, un phénomène d’auteur non ; ses couleurs bornent l’Amplification', () => {
    const sort = (domaine: string) => ({ id: 's', domain: { id: domaine } });
    const dr = (domaine: string, occ: object) => lignesDuLieu(sort(domaine), 'incantation', 'toujours', { phenomena: [{ id: 'pierre-gardienne-amplification', ...occ }] }, undefined, cat).map((l) => l.dr);
    expect([dr('feu', {}), dr('feu', { pose: true }), dr('feu', { pose: true, ventsDeMagie: ['mort'] }), dr('mort', { pose: true, ventsDeMagie: ['mort'] })]).toEqual([[], [2], [], [2]]);
  });
});

describe('le palier de Saturation avance avec le temps (VDM 85 l.9, VDM 86 l.22, l.64, l.82, VDM 87 l.9, l.55-69)', () => {
  const livre = livreDe(catalogueDuProcessus());
  const cat = catalogueDeTest({ ...livre, regles: { ...catalogueDuProcessus().composition.regles, [RULE]: true } });
  const AN = daysPerYear(cat) * MINUTES_PER_DAY, MOIS = AN / 12, DEBUT = campaignStart(cat);
  type Occ = NonNullable<Parameters<typeof palierDuLieu>[0]['phenomena']>[number];
  const palier = (saturationLevelId: string | undefined, phenomena: Occ[], apres: number, c = cat) => palierDuLieu({ saturationLevelId, phenomena }, DEBUT + apres, c);
  const [NATURELLE, ARTIFICIELLE, AMPLI, JONCTION, TEMPETE, FAILLE, PORTAIL, ATTRACTION, ATTENUATION] = ['ligne-de-force-naturelle', 'ligne-de-force-artificielle', 'pierre-gardienne-amplification', 'jonction-saturee', 'tempete-de-magie', 'faille-du-warp', 'portail-magique', 'pierre-gardienne-attraction', 'pierre-gardienne-attenuation'].map((id) => ({ id }));

  it.each<[string, string | undefined, Occ[], number, string | undefined]>([
    ['une ligne naturelle, presque un an', 'normale', [NATURELLE], AN - 1, 'normale'],
    ['une ligne naturelle, un an', 'normale', [NATURELLE], AN, 'elevee'],
    ['un lieu sans palier déclaré part du palier sans effet', undefined, [NATURELLE], AN, 'elevee'],
    ['une ligne naturelle, vingt ans : le plus haut palier qui ne corrompt pas', 'normale', [NATURELLE], 20 * AN, 'extreme'],
    ['une ligne artificielle va au Vortex', 'extreme', [ARTIFICIELLE], AN, 'elevee'],
    ['le Vortex n’évacue qu’une fois', 'extreme', [ARTIFICIELLE, { id: 'grand-vortex' }], AN, 'elevee'],
    ['les deux lignes s’annulent', 'normale', [NATURELLE, ARTIFICIELLE], 5 * AN, 'normale'],
    ['l’Amplification hors ligne', 'normale', [AMPLI], AN, 'elevee'],
    ['l’Amplification sur une ligne', 'normale', [AMPLI, NATURELLE], AN, 'elevee'],
    ['la ligne coupée au bout d’un an, l’Amplification part de là', 'normale', [AMPLI, { ...ARTIFICIELLE, jusquA: DEBUT + AN }], 2 * AN - 1, 'normale'],
    ['la ligne coupée au bout d’un an, l’Amplification compte un an plus tard', 'normale', [AMPLI, { ...ARTIFICIELLE, jusquA: DEBUT + AN }], 2 * AN, 'elevee'],
    ['la jonction saturée, un mois, la ligne artificielle bouchée', 'normale', [JONCTION, ARTIFICIELLE], MOIS, 'elevee'],
    ['le plancher tient : dix ans de Vortex, puis deux mois de jonction', 'normale', [{ ...ARTIFICIELLE, jusquA: DEBUT + 10 * AN }, { ...JONCTION, des: DEBUT + 10 * AN }], 10 * AN + 2 * MOIS, 'extreme'],
    ['le Vortex ne mène pas un lieu Normal à Basse', 'normale', [ARTIFICIELLE], 20 * AN, 'normale'],
    ['le Vortex ramène un lieu Extrême à Normale, sans plus', 'extreme', [ARTIFICIELLE], 20 * AN, 'normale'],
    ['un lieu déclaré Basse y reste', 'basse', [ARTIFICIELLE], 20 * AN, 'basse'],
    ['un lieu Basse monté, puis évacué, s’arrête à Normale', 'basse', [{ ...NATURELLE, jusquA: DEBUT + 2 * AN }, { ...ARTIFICIELLE, des: DEBUT + 2 * AN }], 20 * AN, 'normale'],
    ['ce palier borne à chaque instant : vingt ans de ligne, puis un an de Vortex', 'normale', [{ ...NATURELLE, jusquA: DEBUT + 20 * AN }, { ...ARTIFICIELLE, des: DEBUT + 20 * AN }], 21 * AN, 'elevee'],
    ['une faille du Warp seule', 'normale', [FAILLE], MOIS, 'elevee'],
    ['un portail magique seul', 'normale', [PORTAIL], MOIS, 'elevee'],
    ['une faille du Warp près d’une pierre gardienne', 'normale', [FAILLE, ATTRACTION], AN, 'normale'],
    ['un portail magique près d’une pierre gardienne', 'normale', [PORTAIL, ATTRACTION], AN, 'normale'],
    ['une faille du Warp sur une ligne artificielle, que le Vortex évacue', 'extreme', [FAILLE, ARTIFICIELLE], AN, 'elevee'],
    ['une faille du Warp sur une ligne naturelle, que rien ne contrôle', 'normale', [FAILLE, NATURELLE], MOIS, 'elevee'],
    ['la pierre gardienne ôtée au bout d’un an, la faille déborde de là', 'normale', [FAILLE, { ...ATTRACTION, jusquA: DEBUT + AN }], AN + MOIS, 'elevee'],
    ['une ligne naturelle à la pierre d’Atténuation (VDM 86 l.82)', 'normale', [NATURELLE, ATTENUATION], 5 * AN, 'normale'],
    ['une ligne naturelle à la pierre d’Attraction', 'normale', [NATURELLE, ATTRACTION], AN, 'elevee'],
    ['ce qui a cessé laisse la Saturation acquise', 'normale', [{ ...JONCTION, des: DEBUT, jusquA: DEBUT + MOIS }], AN, 'elevee'],
    ['une Tempête survenue, aussitôt', 'normale', [{ ...TEMPETE, des: DEBUT + 5 }], 5, 'elevee'],
    ['une Tempête que la scène déclare, dont elle a dit le palier', 'normale', [TEMPETE], AN, 'normale'],
    ['un phénomène à venir', 'normale', [{ ...NATURELLE, des: DEBUT + 2 * AN }], AN, 'normale'],
  ])('%s', (_cas, depart, phenomenes, apres, attendu) => {
    expect(palier(depart, phenomenes, apres)).toBe(attendu);
  });

  it('sans la règle optionnelle, le palier déclaré ne bouge pas, phénomène posé compris', () => {
    const sans = catalogueDeTest({ ...livre, regles: { ...catalogueDuProcessus().composition.regles, [RULE]: false } });
    expect(palier('normale', [{ ...NATURELLE, pose: true }], 5 * AN, sans)).toBe('normale');
  });
});
