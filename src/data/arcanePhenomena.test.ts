import { findArcanePhenomenonById, findArcaneTableById, findSaturationLevelById } from './schemas/catalogue/arcanePhenomena';
import { afterEach, describe, expect, it } from 'vitest';
import { OPTIONAL_RULES } from '../engine/policy';
import { lignesDuLieu as lignesAuTest, rollArcaneTable } from '../engine/magicEnvironment';
import { testAuLieu } from '../engine/magic';
import { sommeDesModificateursDR, type Combatant } from '../engine/types';
import { deDeLaTableTiree, facesDuDe } from '../engine/tables';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { catalogueDeTest, livreDe } from './schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from './schemas/catalogue/catalogue';
import { setObjectDataset } from './overrides';

const { phenomena: arcanePhenomena, saturationLevels, windSaturationEffects, tables: arcaneTables } = catalogueDuProcessus()['arcane-phenomena.json'];
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

const RULE = 'magie-vdm-environnementale';

describe('registre — la donnée porte le chapitre 14 en entier', () => {
  it('les cinq paliers de Saturation, dans l’ordre imprimé', () => {
    expect(saturationLevels.map((l) => l.id)).toEqual(['basse', 'normale', 'elevee', 'extreme', 'corrompue']);
  });

  it('les huit Vents portent leur rangée d’Effets de Saturation, chacune rattachée à un Domaine', () => {
    expect(windSaturationEffects).toHaveLength(8);
    const feu = windSaturationEffects.find((w) => w.domain.id === 'feu');
    expect(feu?.ventDeMagie).toBe('Aqshy');
    expect(feu?.effects.find((e) => e.tier === 'extreme')?.label).toBe('feux de forêt soudains');
    expect(windSaturationEffects.map((w) => String(w.domain.id))).not.toContain('sorcellerie');
  });

  it('les entrées des Vents de Magie, et elles seules, se soumettent à leur règle optionnelle ; chacune cite son folio', () => {
    const soumises = [...saturationLevels, ...arcanePhenomena].filter((e) => e.gatedByRule);
    expect(soumises.map((e) => e.gatedByRule!.id)).toEqual(Array.from({ length: 32 }, () => RULE));
    expect([...saturationLevels, ...arcanePhenomena].filter((e) => !e.gatedByRule).map((e) => [e.id, e.source.book, e.source.page])).toEqual([
      ['empreint-de-ghur', 149], ['empreint-d-ulgu', 150], ['empreint-de-chamon', 152], ['empreint-d-azyr', 153], ['empreint-de-shyish', 154],
      ['empreint-d-aqshy', 155], ['empreint-d-hysh', 156], ['empreint-de-ghyran', 158], ['empreint-de-dhar', 159], ['chateau-reiksguard', 69],
    ].map(([id, page]) => [id, 'empire-en-ruine', page]).concat([['source-de-dhar', 'ennemi-dans-l-ombre-compagnon', 78], ['vent-dominant', 'temple-of-spite', 63], ['eclat-de-malepierre', 'temple-of-spite', 63], ['influence-de-tzeentch', 'ennemi-dans-l-ombre-compagnon', 79], ['influence-d-altdorf', 'ennemi-dans-l-ombre', 32],
      ['idole-de-gork', 'tribes-and-tribulations', 101], ['idole-de-mork', 'tribes-and-tribulations', 101], ['sanctuaire-elfique', 'guide-des-hauts-elfes', 98], ['astres-de-tlaxtlan', 'lustria', 101], ['impregne-de-mort', 'empire-en-ruine-compagnon', 64]]));
    for (const e of [...soumises, ...windSaturationEffects, ...arcaneTables]) {
      expect(e.source.book).toBe('vents-de-la-magie');
      expect(e.source.page).toBeGreaterThanOrEqual(189);
      expect(e.source.page).toBeLessThanOrEqual(207);
    }
  });

  it('les trois tables du chapitre couvrent leur dé sans trou ni chevauchement', () => {
    for (const t of arcaneTables) {
      const faces = facesDuDe(deDeLaTableTiree(t));
      let next = 1;
      for (const r of t.entries) {
        expect(r.min).toBe(next);
        next = r.max + 1;
      }
      expect(next - 1).toBe(faces);
    }
  });

  it('Flux magique : le d10 désigne les huit Vents, puis la Sorcellerie, puis la Magie noire et le Chaos', () => {
    expect(rollArcaneTable('vdm-flux-magique', 1, catalogueDuProcessus()).domains).toEqual(['bete']);
    expect(rollArcaneTable('vdm-flux-magique', 9, catalogueDuProcessus()).domains).toEqual(['sorcellerie']);
    const dix = rollArcaneTable('vdm-flux-magique', 10, catalogueDuProcessus());
    expect(dix.domains).toEqual(['dhar', 'necromancie', 'demonologie']);
    expect(dix.chaosMagic).toBe(true);
  });

  it('Flux magique : la rangée 9 est RECONSTRUITE — la cellule imprimée est vide, la note le dit', () => {
    const table = findArcaneTableById('vdm-flux-magique', catalogueDuProcessus());
    const neuf = table.entries.find((r) => r.min === 9)!;
    expect(neuf.maison).toMatch(/RECONSTRUITE/);
    expect(neuf.maison).toMatch(/VIDE/);
    // Aucune autre rangée n'est déduite : les neuf autres sont lues telles qu'imprimées.
    expect(table.entries.filter((r) => r.maison)).toHaveLength(1);
  });

  it('Corruption chaotique / nécromantique : d100 de 20 rangées chacune, tirées par findTableEntry', () => {
    expect(findArcaneTableById('vdm-corruption-chaotique', catalogueDuProcessus()).entries).toHaveLength(20);
    expect(rollArcaneTable('vdm-corruption-chaotique', 3, catalogueDuProcessus()).label).toBe('Colonnes de crânes');
    expect(rollArcaneTable('vdm-corruption-chaotique', 100, catalogueDuProcessus()).label).toBe('Pustules en germination');
    expect(rollArcaneTable('vdm-corruption-necromantique', 100, catalogueDuProcessus()).label).toBe('Brume effroyable');
  });

  it('une table inconnue échoue FRANCHEMENT (bug de données, jamais un silence)', () => {
    expect(() => findArcaneTableById('table-inexistante', catalogueDuProcessus())).toThrow(/introuvable/);
  });

  // Câblage donnée → lecture publique : aucun index précalculé ne doit rester périmé après une
  // édition Compendium (`setObjectDataset`, `data/overrides.ts`) — même patron que
  // `noyau/monde/footprint.test.ts::câblage donnée → géométrie`.
  describe('câblage donnée → lecture directe (sans rechargement de module)', () => {
    const seed = structuredClone(catalogueDuProcessus()['arcane-phenomena.json']);
    afterEach(() => setObjectDataset('arcanePhenomena', structuredClone(seed)));

    it('muter le label d’un palier de Saturation le rend visible via findSaturationLevelById', () => {
      const next = structuredClone(catalogueDuProcessus()['arcane-phenomena.json']);
      const basse = next.saturationLevels.find((l) => l.id === 'basse')!;
      basse.label = 'Saturation basse (mutée)';
      setObjectDataset('arcanePhenomena', next);
      expect(findSaturationLevelById('basse', catalogueDuProcessus())?.label).toBe('Saturation basse (mutée)');
    });

    it('muter le label d’un phénomène le rend visible via findArcanePhenomenonById', () => {
      const id = arcanePhenomena[0].id;
      const next = structuredClone(catalogueDuProcessus()['arcane-phenomena.json']);
      next.phenomena.find((p) => p.id === id)!.label = 'Phénomène muté';
      setObjectDataset('arcanePhenomena', next);
      expect(findArcanePhenomenonById(id, catalogueDuProcessus())?.label).toBe('Phénomène muté');
    });
  });
});

describe('option `magie-vdm-environnementale` — entrée du registre', () => {
  it('groupe Magie, drapeau, DÉSACTIVÉE par défaut, réf VDM', () => {
    const def = entreeDe('reglesOptionnelles', RULE, catalogueDuProcessus());
    expect(def).toBeDefined();
    expect(def?.group).toBe('Magie');
    expect(def?.kind).toBe('flag');
    expect(def?.default).toBe(false);
    expect(def?.citation).toMatch(/^VDM 85 l\.16/);
    expect(OPTIONAL_RULES.filter((r) => r.id === RULE)).toHaveLength(1);
  });
});

describe('champs du chapitre VDM 84-93 livrés avec les lecteurs', () => {
  it('les bornes, le dé de Round et les justifications de lieu sont déclarés', () => {
    const mod = (id: string) => findArcanePhenomenonById(id, catalogueDuProcessus())?.testMods?.[0];
    expect(mod('jonction-tellurique')).toMatchObject({ dr: 1, drMax: 3 });
    expect(mod('jonction-saturee')).toMatchObject({ dr: 2, drMax: 8 });
    expect(mod('jonction-saturee')?.maison).toBeTruthy();
    expect(mod('taverne-d-uli')).toMatchObject({ dr: 1, drMax: 3 });
    expect(mod('taverne-d-uli')?.maison).toBeTruthy();
    for (const id of ['faille-du-warp', 'portail-magique']) {
      expect(mod(id)).toMatchObject({ dr: 1, drMax: 5, drDie: { faces: 10, divide: 2 } });
    }
    expect(findArcanePhenomenonById('grand-vortex', catalogueDuProcessus())?.saturation?.levelsPerYear).toBe(-1);
    expect(findSaturationLevelById('corrompue', catalogueDuProcessus())?.corruption).toMatchObject({ astre: { id: 'morrslieb' }, chance: 10 });
  });
});

describe('lieux magiques sous les règles de base (EER 040 l.15 ; EER 084 l.7-423) — #7422', () => {
  const CAT = catalogueDuProcessus();
  const VDM = catalogueDeTest({ ...livreDe(CAT), regles: { ...CAT.composition.regles, [RULE]: true } });
  const lanceur = (talentId?: string, spec?: string): Combatant =>
    combattantDeTest({ id: 'c1', label: 'Lanceur', talents: talentId ? [{ talentId, spec, times: 1 }] : [] });
  const sort = (id: string) => entreeDe('spells', id, CAT)!;
  const auDomaine = (id: string) => ({ domain: { id } });
  type Joue = Parameters<typeof testAuLieu>[0];
  const lignesDuLieu = (s: Parameters<typeof lignesAuTest>[0], joue: Joue, ...lu: [Parameters<typeof lignesAuTest>[2], Parameters<typeof lignesAuTest>[3], Combatant?, (typeof CAT)?]) => lignesAuTest(s, testAuLieu(joue), ...lu);
  const dr = (id: string, s: Parameters<typeof lignesDuLieu>[0], test: Joue, part: 'toujours' | 'reussite' = 'toujours', c = lanceur(), cat = CAT) =>
    sommeDesModificateursDR(lignesDuLieu(s, test, part, { phenomena: [{ id }] }, c, cat));
  const TESTS = ['incantation', 'focalisation', 'dissipation'] as const;

  it('option des Vents de Magie inactive : aucune de ses 32 entrées ne joue', () => {
    const domaines = CAT['domains.json']!.map((d) => d.id);
    const envs = [
      ...saturationLevels.map((l) => ({ saturationLevelId: l.id, dominantWinds: ['feu'] })),
      ...arcanePhenomena.filter((p) => p.gatedByRule).map((p) => ({ phenomena: [{ id: p.id }] })),
    ];
    const joue = (cat: typeof CAT) => envs.filter((env) => domaines.some((d) => TESTS.some((test) =>
      sommeDesModificateursDR(lignesDuLieu({ ...auDomaine(d), famille: 'chaos' }, test, 'toujours', env, undefined, cat)) !== 0))).length;
    expect([envs.length, joue(CAT)]).toEqual([32, 0]);
    expect(joue(VDM)).toBeGreaterThan(15);
  });

  it.each([
    ['empreint-de-ghur', 'bete'], ['empreint-d-ulgu', 'ombres'], ['empreint-de-chamon', 'metal'], ['empreint-d-azyr', 'cieux'],
    ['empreint-de-shyish', 'mort'], ['empreint-d-aqshy', 'feu'], ['empreint-d-hysh', 'lumiere'], ['empreint-de-ghyran', 'vie'],
  ])('%s : +1 DR à l’Incantation réussie d’un sort du Domaine %s, à lui seul', (id, domaine) => {
    const domaines = CAT['domains.json']!.map((d) => d.id as string);
    expect(domaines.filter((d) => dr(id, auDomaine(d), 'incantation', 'reussite') !== 0)).toEqual([domaine]);
    expect(TESTS.map((test) => dr(id, auDomaine(domaine), test, 'reussite'))).toEqual([1, 0, 0]);
    expect(TESTS.map((test) => dr(id, auDomaine(domaine), test))).toEqual([0, 0, 0]);
  });

  it('un Sort d’Arcane commun y compte au Domaine de son lanceur (LDB 47 l.307)', () => {
    const lance = (spec: string) => dr('empreint-de-ghur', sort('arme-aethyrique'), 'incantation', 'reussite', lanceur('magie-des-arcanes', spec));
    expect([lance('bete'), lance('feu')]).toEqual([1, 0]);
  });

  it('caverne de Dhar : Magie noire et Magie du Chaos, pas la Sorcellerie', () => {
    const lance = (s: Parameters<typeof lignesDuLieu>[0], c = lanceur()) => dr('empreint-de-dhar', s, 'incantation', 'reussite', c);
    expect(['crane-hurlant', 'detection-de-demon', 'decharge-de-corruption', 'degradation', 'cauteriser'].map((id) => lance(sort(id)))).toEqual([1, 1, 1, 0, 0]);
    expect(lance(sort('cauteriser'), lanceur('magie-du-chaos', 'tzeentch'))).toBe(1);
  });

  it('château Reiksguard : −3 DR partout, −6 DR pour lancer Sorcellerie, Magie noire ou Magie du Chaos', () => {
    const tests = (id: string) => TESTS.map((test) => dr('chateau-reiksguard', sort(id), test));
    expect(tests('cauteriser')).toEqual([-3, -3, -3]);
    for (const id of ['crane-hurlant', 'detection-de-demon', 'degradation', 'decharge-de-corruption']) expect(tests(id), id).toEqual([-6, -6, -3]);
  });

  it('une Prière n’est pas un Test de Langue (Magick) : aucun lieu ne la change (LDB 40 l.13)', () => {
    const lieux = arcanePhenomena.map((p) => p.id);
    for (const part of ['toujours', 'reussite'] as const)
      expect(lieux.filter((id) => dr(id, sort('benediction-de-bataille'), 'incantation', part, lanceur('magie-du-chaos', 'tzeentch'), VDM))).toEqual([]);
  });

  it.each([['ligne-de-dhar', 1, 0], ['reserve-de-dhar', 2, 0], ['corruption-necromantique', 1, 1]])(
    '%s : la Magie noire est la Nécromancie et la Démonologie (LDB 50 l.3-5)', (id, incantation, focalisation) => {
      for (const s of [sort('crane-hurlant'), sort('detection-de-demon'), auDomaine('dhar')])
        expect(TESTS.map((test) => dr(id, s, test, 'toujours', lanceur(), VDM))).toEqual([incantation, focalisation, 0]);
      expect(dr(id, sort('cauteriser'), 'incantation', 'toujours', lanceur(), VDM)).toBe(0);
    });
});
