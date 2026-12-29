import { readFileSync } from 'node:fs';
import { describe, it, expect } from 'vitest';
import { SOUND_DEFS } from './_registry.generated';

/** Les fichiers que le dossier des sons épingle (`hotes/godot/asset/epingles.ts`, #3771). */
const EPINGLES = new Set(Object.keys(JSON.parse(readFileSync(new URL('../../../../hotes/godot/projet/sons/provenance.json', import.meta.url), 'utf8')) as object));

describe('les sons du registre, épinglés (#3771, #3825)', () => {
  it('chaque fichier d’un son du registre, musique comprise, est épinglé', () => {
    const manquants = SOUND_DEFS.flatMap((d) => d.files.filter((f) => !EPINGLES.has(f)).map((f) => `${d.id} : ${f}`));
    expect(manquants).toEqual([]);
  });
});
