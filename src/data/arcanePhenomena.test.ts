import { afterEach, describe, expect, it } from 'vitest';
import { OPTIONAL_RULES, ruleDef } from '../engine/policy';
import { rollArcaneTable } from '../engine/magicEnvironment';
import { deDeLaTableTiree, facesDuDe } from '../engine/tables';
import {
  arcanePhenomena, saturationLevels, windSaturationEffects, arcaneTables,
  findArcanePhenomenonById, findSaturationLevelById, findArcaneTableById, findWindSaturationEffects,
} from './arcanePhenomena';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { datasetObject, setObjectDataset } from './overrides';

const RULE = 'magie-vdm-environnementale';

describe('registre — la donnée porte le chapitre 14 en entier', () => {
  it('les cinq paliers de Saturation, dans l’ordre imprimé', () => {
    expect(saturationLevels.map((l) => l.id)).toEqual(['basse', 'normale', 'elevee', 'extreme', 'corrompue']);
  });

  it('les huit Vents portent leur rangée d’Effets de Saturation, chacune rattachée à un Domaine', () => {
    expect(windSaturationEffects).toHaveLength(8);
    expect(findWindSaturationEffects('feu')?.wind).toBe('Aqshy');
    expect(findWindSaturationEffects('feu')?.effects.find((e) => e.tier === 'extreme')?.label).toBe('feux de forêt soudains');
    expect(findWindSaturationEffects('sorcellerie')).toBeUndefined();
  });

  it('chaque entrée cite son folio du livre des Vents de Magie', () => {
    const entries = [...saturationLevels, ...windSaturationEffects, ...arcanePhenomena, ...arcaneTables];
    for (const e of entries) {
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
    expect(rollArcaneTable('vdm-flux-magique', 1, catalogueDuProcessus()).domainIds).toEqual(['bete']);
    expect(rollArcaneTable('vdm-flux-magique', 9, catalogueDuProcessus()).domainIds).toEqual(['sorcellerie']);
    const dix = rollArcaneTable('vdm-flux-magique', 10, catalogueDuProcessus());
    expect(dix.domainIds).toEqual(['dhar']);
    expect(dix.chaosMagic).toBe(true);
  });

  it('Flux magique : la rangée 9 est RECONSTRUITE — la cellule imprimée est vide, la note le dit', () => {
    const table = findArcaneTableById('vdm-flux-magique');
    const neuf = table.entries.find((r) => r.min === 9)!;
    expect(neuf.maison).toMatch(/RECONSTRUITE/);
    expect(neuf.maison).toMatch(/VIDE/);
    // Aucune autre rangée n'est déduite : les neuf autres sont lues telles qu'imprimées.
    expect(table.entries.filter((r) => r.maison)).toHaveLength(1);
  });

  it('Corruption chaotique / nécromantique : d100 de 20 rangées chacune, tirées par findTableEntry', () => {
    expect(findArcaneTableById('vdm-corruption-chaotique').entries).toHaveLength(20);
    expect(rollArcaneTable('vdm-corruption-chaotique', 3, catalogueDuProcessus()).label).toBe('Colonnes de crânes');
    expect(rollArcaneTable('vdm-corruption-chaotique', 100, catalogueDuProcessus()).label).toBe('Pustules en germination');
    expect(rollArcaneTable('vdm-corruption-necromantique', 100, catalogueDuProcessus()).label).toBe('Brume effroyable');
  });

  it('une table inconnue échoue FRANCHEMENT (bug de données, jamais un silence)', () => {
    expect(() => findArcaneTableById('table-inexistante')).toThrow(/introuvable/);
  });

  // Câblage donnée → lecture publique : aucun index précalculé ne doit rester périmé après une
  // édition Compendium (`setObjectDataset`, `data/overrides.ts`) — même patron que
  // `noyau/monde/footprint.test.ts::câblage donnée → géométrie`.
  describe('câblage donnée → lecture directe (sans rechargement de module)', () => {
    const seed = structuredClone(datasetObject('arcanePhenomena'));
    afterEach(() => setObjectDataset('arcanePhenomena', structuredClone(seed)));

    it('muter le label d’un palier de Saturation le rend visible via findSaturationLevelById', () => {
      const next = structuredClone(datasetObject('arcanePhenomena'));
      const basse = next.saturationLevels.find((l) => l.id === 'basse')!;
      basse.label = 'Saturation basse (mutée)';
      setObjectDataset('arcanePhenomena', next);
      expect(findSaturationLevelById('basse')?.label).toBe('Saturation basse (mutée)');
      expect(saturationLevels.find((l) => l.id === 'basse')?.label).toBe('Saturation basse (mutée)');
    });

    it('muter le label d’un phénomène le rend visible via findArcanePhenomenonById', () => {
      const id = arcanePhenomena[0].id;
      const next = structuredClone(datasetObject('arcanePhenomena'));
      next.phenomena.find((p) => p.id === id)!.label = 'Phénomène muté';
      setObjectDataset('arcanePhenomena', next);
      expect(findArcanePhenomenonById(id)?.label).toBe('Phénomène muté');
    });
  });
});

describe('option `magie-vdm-environnementale` — entrée du registre', () => {
  it('groupe Magie, drapeau, DÉSACTIVÉE par défaut, réf VDM', () => {
    const def = ruleDef(RULE);
    expect(def).toBeDefined();
    expect(def?.group).toBe('Magie');
    expect(def?.kind).toBe('flag');
    expect(def?.default).toBe(false);
    expect(def?.ref).toMatch(/^VDM 14/);
    expect(OPTIONAL_RULES.filter((r) => r.id === RULE)).toHaveLength(1);
  });
});

describe('champs du chapitre VDM 14 livrés avec les lecteurs', () => {
  it('les bornes, le dé de Round et les justifications de lieu sont déclarés', () => {
    const mod = (id: string) => findArcanePhenomenonById(id)?.testMods?.[0];
    expect(mod('jonction-tellurique')).toMatchObject({ dr: 1, drMax: 3 });
    expect(mod('jonction-saturee')).toMatchObject({ dr: 2, drMax: 8 });
    expect(mod('jonction-saturee')?.maison).toBeTruthy();
    expect(mod('taverne-d-uli')).toMatchObject({ dr: 1, drMax: 3 });
    expect(mod('taverne-d-uli')?.maison).toBeTruthy();
    for (const id of ['faille-du-warp', 'portail-magique']) {
      expect(mod(id)).toMatchObject({ dr: 1, drMax: 5, drDie: { faces: 10, divide: 2, perRound: true } });
    }
    expect(findArcanePhenomenonById('grand-vortex')?.saturation?.levelsPerYear).toBe(-1);
    expect(findSaturationLevelById('corrompue')?.corrupts).toBe(true);
  });
});
