/** Les dieux qu'une race peut servir (`races` de `gods.json`) : aucune création ne mène à un Talent de Prière sans dieu. MyEdO/game#6587 */
import { describe, expect, it } from 'vitest';
import { interditALEspece } from '../engine/acquisitionTalents';
import { careerTalentOptions } from '../noyau/creation/brouillon';
import { carrieresDeLEspece, newDraft, withCareer, withSpecies } from '../noyau/creation/tiragesDuBrouillon';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { poolDeSpecs } from './schemas/catalogue/ids';
import { collectionDuCatalogue, entreeDe } from './schemas/catalogue/catalogue';

const cat = catalogueDuProcessus();
const servis = (species: string, talent: 'beni' | 'invocation') =>
  poolDeSpecs(entreeDe('talents', talent, cat)!, cat).filter((spec) => !interditALEspece({ species }, 'talent', { id: talent, spec }, cat));

describe('les dieux que sert chaque race', () => {
  it('le gnome sert les siens, l’elfe Mathlann, le nain aucun ; l’humain ne sert ni les uns ni l’autre (LDB 36 l.9 ; LDB 37 l.17 ; NADJ 52 l.19)', () => {
    expect(servis('gnomes', 'beni').sort()).toEqual(['evawn', 'mabyn', 'ringil']);
    expect([servis('hauts-elfes', 'beni'), servis('hauts-elfes', 'invocation'), servis('nains', 'beni'), servis('nains', 'invocation')]).toEqual([[], ['mathlann'], [], []]);
    const humain = servis('humains-reiklander', 'beni');
    expect(humain).toEqual(expect.arrayContaining(['sigmar', 'ulric', 'vieille-foi']));
    expect(humain.filter((id) => ['evawn', 'mabyn', 'ringil', 'mathlann', 'deesse-araignee'].includes(id))).toEqual([]);
    expect(servis('halflings', 'beni').sort(), 'les dieux humains qu’ils respectent : LDB 38 l.5').toEqual(['rhya', 'sigmar', 'taal']);
  });

  it('chaque dieu qu’un Talent de Prière fait servir dit ses races', () => {
    const sans = (['beni', 'invocation'] as const).flatMap((id) => poolDeSpecs(entreeDe('talents', id, cat)!, cat)).filter((id) => !entreeDe('gods', id, cat)!.races);
    expect(sans).toEqual([]);
  });

  it('aucune race n’arrive, à la création, à un Talent de Prière sans dieu à servir', () => {
    const muets = collectionDuCatalogue('species', cat).filter((sp) => !sp.horsDeLaCreation).flatMap((sp) => {
      const d = withSpecies(newDraft(1, cat), sp.id, cat);
      return carrieresDeLEspece(d, cat).flatMap((c) => careerTalentOptions(withCareer(d, c.id), cat).filter((o) => ['beni', 'invocation'].includes(o.ref.id) && o.choices?.length === 0).map((o) => `${sp.id}/${c.id}/${o.ref.id}`));
    });
    expect(muets).toEqual([]);
  });
});
