/**
 * Magie ENVIRONNEMENTALE des *Vents de Magie* (`VDM 14`, option `magie-vdm-environnementale`) :
 * l'état magique du LIEU (palier de Saturation + phénomènes arcaniques) modifie les Tests
 * d'Incantation / de Focalisation / de Dissipation.
 *
 * Les attendus chiffrés ci-dessous sont relus au Source (`Source/Warhammer v4 - Les Vents de
 * Magie/14 - Les Vents a l'oeuvre.md`), folios 189-207.
 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { environmentNIMods, environmentTestDR, environmentWidensCrit, lignesDuLieu, modDR } from './magicEnvironment';
import {
  findArcanePhenomenonById, findSaturationLevelById, type ArcaneData, type ArcanePhenomenon,
  type PhenomenonTest, type PhenomenonTestMod, type SaturationLevel,
} from '../data/schemas/catalogue/arcanePhenomena';
import { resolveCasting, resolveFocus, castLandProbability } from './magic';
import type { Combatant } from './types';
import { makeRNG } from './dice';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';

const RULE = 'magie-vdm-environnementale';
const gatedByRule = { id: RULE } as const;
const source = { book: 'vents-de-la-magie', page: 190 } as const;
const incantation = ['incantation'] as const;
const focalisation = ['focalisation'] as const;
const lesDeux = ['incantation', 'focalisation'] as const;

const mod = (tests: readonly PhenomenonTest[], dr: number, extra: Partial<PhenomenonTestMod> = {}): PhenomenonTestMod =>
  ({ tests: [...tests], dr, source, desc: '', ...extra });

const niveau = (id: string, order: number, testMods: PhenomenonTestMod[], details: Partial<SaturationLevel> = {}): SaturationLevel =>
  ({ id, label: id, order, gatedByRule, effectsMin: 0, effectsMax: 0, testMods, source, desc: '', ...details });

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
    niveau('corrompue', 5, [], { corrupts: true }),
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
    phenomene('grand-vortex', 'vortex', [], { saturation: { levelsPerYear: -1, source, desc: '' } }),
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
    ], { gatedByRule: undefined, critOnTens: true, niMods: [{ delta: 1, source, desc: '' }] }),
    phenomene('site-gate', 'site', [mod(incantation, 5)], { critOnTens: true, niMods: [{ delta: 2, source, desc: '' }] }),
    phenomene('pierres-de-barbaneagra', 'site', [mod(lesDeux, 2, { scope: { domains: ['ombres'] } })]),
  ],
};
const OFF = catalogueDeTest({ ...LIVRE_D_INCANTATION, 'arcane-phenomena.json': TEMOIN });
const ON = catalogueDeTest({ ...LIVRE_D_INCANTATION, 'arcane-phenomena.json': TEMOIN, regles: { [RULE]: true } });

const spell = (domainId: string | null) => (domainId === null ? {} : { domainId: { id: domainId } });
const sorcier = (talents: { talentId: string; spec?: string }[] = []): Combatant =>
  ({ id: 'c1', label: 'Sorcier', talents } as unknown as Combatant);

describe('option du catalogue', () => {
  it('DÉSACTIVÉE : aucun modificateur, même dans une zone en Saturation Extrême', () => {
    expect(environmentTestDR(spell('feu'), 'incantation', { saturationLevelId: 'extreme', dominantWinds: ['feu'] }, undefined, OFF)).toBe(0);
    expect(environmentWidensCrit({ phenomena: [{ id: 'jonction-saturee' }] }, OFF)).toBe(false);
  });

  it('chaque lecteur (DR, NI, Critique) ne ferme que le phénomène que sa donnée soumet à la règle', () => {
    const lit = (id: string, cat: typeof OFF) => {
      const env = { phenomena: [{ id }] };
      return [environmentTestDR(spell('feu'), 'incantation', env, undefined, cat), environmentNIMods(env, cat).map((m) => m.delta), environmentWidensCrit(env, cat)];
    };
    expect(lit('site-sans-regle', OFF)).toEqual([-3, [1], true]);
    expect(lit('site-gate', OFF)).toEqual([0, [], false]);
    expect(lit('site-gate', ON)).toEqual([5, [2], true]);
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
    expect(lignes('reussite', { family: 'chaos' })).toEqual([['site-sans-regle', 1, 'arcanePhenomena', 'site-sans-regle']]);
    expect(lignes('reussite', { family: 'arcane' })).toEqual([]);
  });
});

describe('Saturation environnementale (folio 190)', () => {
  it('Basse : −1 DR aux Tests d’Incantation et de Focalisation de TOUS les Domaines', () => {
    const env = { saturationLevelId: 'basse' };
    expect(environmentTestDR(spell('feu'), 'incantation', env, undefined, ON)).toBe(-1);
    expect(environmentTestDR(spell('feu'), 'focalisation', env, undefined, ON)).toBe(-1);
    expect(environmentTestDR(spell('sorcellerie'), 'incantation', env, undefined, ON)).toBe(-1);
  });

  it('Normale : aucun modificateur', () => {
    expect(environmentTestDR(spell('feu'), 'incantation', { saturationLevelId: 'normale' }, undefined, ON)).toBe(0);
  });

  it('Élevée : +1 DR pour le ou les Domaines prépondérants SEULEMENT', () => {
    const env = { saturationLevelId: 'elevee', dominantWinds: ['feu', 'metal'] };
    expect(environmentTestDR(spell('feu'), 'incantation', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('metal'), 'focalisation', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('vie'), 'incantation', env, undefined, ON)).toBe(0);
  });

  it('Extrême : +2 DR d’Incantation pour les prépondérants, +1 DR pour tous les autres', () => {
    const env = { saturationLevelId: 'extreme', dominantWinds: ['feu'] };
    expect(environmentTestDR(spell('feu'), 'incantation', env, undefined, ON)).toBe(2);
    expect(environmentTestDR(spell('vie'), 'incantation', env, undefined, ON)).toBe(1);
  });

  it('sans Vent prépondérant déclaré, l’Élevée ne donne RIEN (jamais un bonus par défaut)', () => {
    expect(environmentTestDR(spell('feu'), 'incantation', { saturationLevelId: 'elevee' }, undefined, ON)).toBe(0);
  });

  it('un Sort SANS Domaine (Magie mineure) échappe aux modificateurs par Vent', () => {
    const env = { saturationLevelId: 'extreme', dominantWinds: ['feu'] };
    expect(environmentTestDR(spell(null), 'incantation', env, undefined, ON)).toBe(0);
  });
});

describe('Phénomènes arcaniques (folios 193-198)', () => {
  it('Ligne de force : +1 DR à l’Incantation, quel que soit le Domaine', () => {
    for (const id of ['ligne-de-force-naturelle', 'ligne-de-force-artificielle']) {
      expect(environmentTestDR(spell('vie'), 'incantation', { phenomena: [{ id }] }, undefined, ON)).toBe(1);
    }
  });

  it('Réfraction : +1 DR de Focalisation aux Domaines des Collèges, −1 DR aux autres', () => {
    const env = { phenomena: [{ id: 'pierre-gardienne-refraction' }] };
    expect(environmentTestDR(spell('cieux'), 'focalisation', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('necromancie'), 'focalisation', env, undefined, ON)).toBe(-1);
    expect(environmentTestDR(spell('cieux'), 'incantation', env, undefined, ON)).toBe(0);
  });

  it('Vents distincts : la pierre qui réfracte Azyr ne donne son bonus qu’à Azyr (VDM 14 l.161)', () => {
    const env = { phenomena: [{ id: 'pierre-gardienne-refraction', winds: ['cieux'] }] };
    expect(environmentTestDR(spell('cieux'), 'focalisation', env, undefined, ON)).toBe(1);
    // Un Domaine de Collège NON réfracté perd le bonus (la restriction mord)…
    expect(environmentTestDR(spell('feu'), 'focalisation', env, undefined, ON)).toBe(0);
    // …et le malus général des autres Domaines reste dû : le RAW ne restreint que le BONUS.
    expect(environmentTestDR(spell('necromancie'), 'focalisation', env, undefined, ON)).toBe(-1);
  });

  it('les Vents déclarés par le site n’OUVRENT jamais une portée fermée', () => {
    expect(environmentTestDR(spell('feu'), 'incantation', { phenomena: [{ id: 'cercle-d-oghams', winds: ['feu'] }] }, undefined, ON)).toBe(0);
    expect(environmentTestDR(spell('vie'), 'incantation', { phenomena: [{ id: 'ligne-de-dhar', winds: ['vie'] }] }, undefined, ON)).toBe(0);
    expect(environmentTestDR(spell('vie'), 'incantation', { phenomena: [{ id: 'cercle-d-oghams', winds: ['feu'] }] }, undefined, ON)).toBe(1);
  });

  it('Atténuation : −2 DR à l’Incantation, +2 DR à la Dissipation', () => {
    const env = { phenomena: [{ id: 'pierre-gardienne-attenuation' }] };
    expect(environmentTestDR(spell('feu'), 'incantation', env, undefined, ON)).toBe(-2);
    expect(environmentTestDR(spell('feu'), 'dissipation', env, undefined, ON)).toBe(2);
  });

  it('Amplification : +2 DR à l’Incantation', () => {
    expect(environmentTestDR(spell('cieux'), 'incantation', { phenomena: [{ id: 'pierre-gardienne-amplification' }] }, undefined, ON)).toBe(2);
  });

  it('Cercle d’oghams : +1 DR (Incantation ET Focalisation) à la Vie et à la Magie naturelle seules', () => {
    const env = { phenomena: [{ id: 'cercle-d-oghams' }] };
    expect(environmentTestDR(spell('vie'), 'incantation', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('magie-naturelle'), 'focalisation', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('feu'), 'incantation', env, undefined, ON)).toBe(0);
  });

  it('Nexus de la Toile Géomantique : +2 DR de FOCALISATION (pas d’Incantation)', () => {
    const env = { phenomena: [{ id: 'nexus-toile-geomantique' }] };
    expect(environmentTestDR(spell('feu'), 'focalisation', env, undefined, ON)).toBe(2);
    expect(environmentTestDR(spell('feu'), 'incantation', env, undefined, ON)).toBe(0);
  });

  it('Ligne de Dhar : +1 DR à la Sorcellerie et à la Magie noire, rien au Domaine de la Vie', () => {
    const env = { phenomena: [{ id: 'ligne-de-dhar' }] };
    expect(environmentTestDR(spell('sorcellerie'), 'incantation', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('dhar'), 'incantation', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('vie'), 'incantation', env, undefined, ON)).toBe(0);
  });

  it('Magie du Chaos : la portée se résout sur le LANCEUR (spec du Talent Magie du Chaos)', () => {
    const env = { phenomena: [{ id: 'corruption-chaotique' }] };
    const profane = sorcier();
    const id = 'talent-chaos-propre-au-catalogue-temoin';
    const cultiste = sorcier([{ talentId: id, spec: 'nurgle' }]);
    const avecTalent = catalogueDeTest({
      ...LIVRE_D_INCANTATION,
      'arcane-phenomena.json': TEMOIN,
      'talents.json': [{ id, label: 'Magie du Chaos du banc', type: 'talents', max: 1, test: null, desc: '', source, combat: { castingKind: 'chaos' } }],
      regles: { [RULE]: true },
    });
    expect(environmentTestDR(spell('vie'), 'incantation', env, profane, ON)).toBe(0);
    expect(environmentTestDR(spell('vie'), 'incantation', env, cultiste, ON)).toBe(0);
    expect(environmentTestDR(spell('vie'), 'incantation', env, cultiste, avecTalent)).toBe(1);
    expect(environmentTestDR(spell('vie'), 'focalisation', env, cultiste, avecTalent)).toBe(1);
  });

  it('Corruption nécromantique : +1 DR à la Magie noire', () => {
    const env = { phenomena: [{ id: 'corruption-necromantique' }] };
    expect(environmentTestDR(spell('dhar'), 'incantation', env, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('lumiere'), 'incantation', env, undefined, ON)).toBe(0);
  });

  it('Tempête de Magie : +2 DR à l’Incantation, cumulés avec les autres bonus', () => {
    const env = { phenomena: [{ id: 'tempete-de-magie' }, { id: 'ligne-de-force-naturelle' }] };
    expect(environmentTestDR(spell('mort'), 'incantation', env, undefined, ON)).toBe(3);
  });

  it('Jonction tellurique : le cas GÉNÉRAL du RAW est +1 DR, la fourchette monte à +3', () => {
    const mod = findArcanePhenomenonById('jonction-tellurique', ON)?.testMods?.[0];
    expect(mod?.dr).toBe(1);
    expect(mod?.drMax).toBe(3);
    expect(environmentTestDR(spell('feu'), 'incantation', { phenomena: [{ id: 'jonction-tellurique' }] }, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('feu'), 'incantation', { phenomena: [{ id: 'jonction-tellurique', dr: 3 }] }, undefined, ON)).toBe(3);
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
    expect(environmentTestDR(spell('feu'), 'incantation', { phenomena: [{ id: 'jonction-saturee' }] }, undefined, ON)).toBe(2);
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
      expect(environmentTestDR(spell('feu'), 'incantation', { phenomena: [{ id }] }, undefined, ON)).toBe(1);
      expect(environmentTestDR(spell('feu'), 'incantation', { phenomena: [{ id, dr: 4 }] }, undefined, ON)).toBe(4);
      expect(modDR(mod, 9)).toBe(5);
    }
  });

  it('Grand Vortex : aucun modificateur de Test — il agit sur la Saturation (−1 niveau/an)', () => {
    expect(environmentTestDR(spell('feu'), 'incantation', { phenomena: [{ id: 'grand-vortex' }] }, undefined, ON)).toBe(0);
    expect(findArcanePhenomenonById('grand-vortex', ON)?.saturation?.levelsPerYear).toBe(-1);
    expect(findSaturationLevelById('corrompue', ON)?.corrupts).toBe(true);
  });

  it('un phénomène inconnu du registre n’apporte RIEN (jamais une exception en plein Test)', () => {
    expect(environmentTestDR(spell('feu'), 'incantation', { phenomena: [{ id: 'phenomene-inexistant' }] }, undefined, ON)).toBe(0);
  });
});

/** Lieux NOMMÉS du chapitre dont le RAW chiffre l'effet magique (`VDM 14` l.324 / l.353 / l.408). */
describe('sites arcaniques nommés (folios 200-204)', () => {
  it('Forge d’Henoth : +2 DR d’Incantation et −2 DR de Focalisation au Domaine du Métal SEUL', () => {
    const env = { phenomena: [{ id: 'forge-d-henoth' }] };
    expect(environmentTestDR(spell('metal'), 'incantation', env, undefined, ON)).toBe(2);
    expect(environmentTestDR(spell('metal'), 'focalisation', env, undefined, ON)).toBe(-2);
    expect(environmentTestDR(spell('feu'), 'incantation', env, undefined, ON)).toBe(0);
    expect(environmentTestDR(spell('feu'), 'focalisation', env, undefined, ON)).toBe(0);
  });

  it('Taverne d’Uli : bonus au Feu, borne BASSE +1 par défaut, plafond +3 selon la teneur des débats', () => {
    const mod = findArcanePhenomenonById('taverne-d-uli', ON)?.testMods?.[0];
    expect([mod?.dr, mod?.drMax]).toEqual([1, 3]);
    expect(mod?.maison).toBeTruthy();
    expect(environmentTestDR(spell('feu'), 'incantation', { phenomena: [{ id: 'taverne-d-uli' }] }, undefined, ON)).toBe(1);
    expect(environmentTestDR(spell('feu'), 'focalisation', { phenomena: [{ id: 'taverne-d-uli', dr: 3 }] }, undefined, ON)).toBe(3);
    expect(environmentTestDR(spell('metal'), 'incantation', { phenomena: [{ id: 'taverne-d-uli', dr: 3 }] }, undefined, ON)).toBe(0);
  });

  it('Pierres de Barbaneagra : +2 DR d’Incantation ET de Focalisation au Domaine des Ombres seul', () => {
    const env = { phenomena: [{ id: 'pierres-de-barbaneagra' }] };
    expect(environmentTestDR(spell('ombres'), 'incantation', env, undefined, ON)).toBe(2);
    expect(environmentTestDR(spell('ombres'), 'focalisation', env, undefined, ON)).toBe(2);
    expect(environmentTestDR(spell('mort'), 'incantation', env, undefined, ON)).toBe(0);
  });
});

/**
 * CÂBLAGE réel : le delta ne vaut que s'il atteint `resolveCasting` / `resolveFocus`. Le jet est
 * figé (RNG déterministe), seul le contexte de lieu change — la preuve est le DELTA de DR.
 */
describe('câblage — resolveCasting / castLandProbability / resolveFocus lisent le lieu', () => {

  const mk = (p: Partial<Combatant> = {}): Combatant =>
    (blessuresSurLeProfil({
      id: 'c', label: 'Sujet', kind: 'heros',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 90, sociabilite: 30 },
      wounds: blessuresDeBase(14), advantage: elanFixe(0), conditions: [], movement: 4,
      weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
      skills: [{ id: 'langue', spec: 'magick', advances: 5 }, { id: 'focalisation', advances: 5 }],
      talents: [], spells: [], xp: 0,
      ...p,
    }) as unknown as Combatant);

  const feu = { id: 's', label: 'Flamme d’essai', ecole: 'Magie des Arcanes', domainId: { id: 'feu' }, cn: 0, range: null, target: 1, duration: null, damage: 0, desc: '' };
  const lieu = { saturationLevelId: 'elevee', dominantWinds: ['feu'] };

  it('resolveCasting : +1 DR sur le MÊME jet dans une zone Élevée dominée par Aqshy', () => {
    const sansLieu = resolveCasting(mk(), feu, makeRNG(7), 'intermediaire', undefined, undefined, undefined, undefined, undefined, ON);
    const avecLieu = resolveCasting(mk(), feu, makeRNG(7), 'intermediaire', 0, {}, {}, lieu, undefined, ON);
    expect(avecLieu.roll).toBe(sansLieu.roll);
    expect(avecLieu.sl - sansLieu.sl).toBe(1);
  });

  it('resolveCasting : l’option DÉSACTIVÉE rend le contexte de lieu inopérant (non-régression)', () => {
    const sansLieu = resolveCasting(mk(), feu, makeRNG(7), 'intermediaire', undefined, undefined, undefined, undefined, undefined, OFF);
    const avecLieu = resolveCasting(mk(), feu, makeRNG(7), 'intermediaire', 0, {}, {}, lieu, undefined, OFF);
    expect(avecLieu.sl).toBe(sansLieu.sl);
  });

  it('castLandProbability reste le MIROIR de resolveCasting : elle lit le même lieu', () => {
    const spellNI = { ...feu, cn: 2 };
    expect(castLandProbability(mk(), spellNI, {}, lieu, undefined, ON)).toBeGreaterThan(castLandProbability(mk(), spellNI, {}, undefined, undefined, ON));
  });

  it('resolveFocus : le lieu entre dans le DR de Focalisation', () => {
    const sansLieu = resolveFocus(mk(), feu, makeRNG(7), undefined, undefined, undefined, undefined, undefined, ON);
    const avecLieu = resolveFocus(mk(), feu, makeRNG(7), 'intermediaire', false, 0, {}, lieu, ON);
    expect(avecLieu.roll).toBe(sansLieu.roll);
    expect(avecLieu.dr - sansLieu.dr).toBe(1);
  });
});
