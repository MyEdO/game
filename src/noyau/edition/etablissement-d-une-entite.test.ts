/** L'établissement qu'une entité de scène tient, et le bâtiment dont un décor fait partie, au formulaire de l'éditeur. */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { sortesABatir } from '../../engine/constructions';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { type SceneEntity } from '../monde/scene';
import { emptyNarratif } from '../monde/campaignNarratif';
import { type CadreDuPorteur } from '../sceneEditLecture';
import { avecLaValeurDuPorteur } from '../sceneEdit/porteurs';
import { emptyScene } from '../monde/sceneNeuve';
import { choixDuChamp, formulaireDe } from '../porteursDuProjet';

const CAT = catalogueDuProcessus();
const CADRE: CadreDuPorteur = { scene: emptyScene('s', 4, 4), projet: { scenes: [], narratif: emptyNarratif() }, source: { manifeste: null, chapitres: {} }, catalogue: CAT };

describe('l’établissement qu’une entité tient (`SceneEntity.etablissement`, MyEdO/game#7827)', () => {
  const lieu = { id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, services: [{ id: 'ours', kind: { id: 'auberge' }, label: 'L’Ours' }] };
  const auLieu = (scene: string): CadreDuPorteur => ({ ...CADRE, scene: { ...CADRE.scene, id: scene }, projet: { ...CADRE.projet, worldMap: { id: 'carte', label: 'Carte', places: [lieu], routes: [] } as never } });
  const homme = { id: 'homme', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 } } as SceneEntity;
  const offert = (ent: SceneEntity, scene: string) => formulaireDe('entite', ent, auLieu(scene)).some((f) => f.key === 'etablissement');

  it('s’offre dans la scène d’un lieu qui en déclare, parmi les siens, par leur nom ; hors d’elle, et au départ des héros, non', () => {
    expect([offert(homme, 'place'), offert(homme, 'grotte'), offert({ ...homme, kind: 'heroStart' }, 'place')]).toEqual([true, false, false]);
    expect(choixDuChamp('entite', homme, ['etablissement'], auLieu('place'))?.map((c) => [c.valeur, c.libelle])).toEqual([[{ id: 'ours' }, 'L’Ours']]);
    const tenancier = { ...homme, etablissement: { id: 'ours' } } as SceneEntity;
    expect(choixDuChamp('entite', tenancier, ['etablissement', 'id'], auLieu('place'))?.map((c) => c.valeur)).toEqual(['ours']);
    expect(avecLaValeurDuPorteur('entite', homme, ['etablissement'], { id: 'ours' }, auLieu('place'))).toEqual({ ok: true, valeur: tenancier });
  });

  it('un décor dit le bâtiment dont il fait partie là où le lieu se bâtit : ceux que la scène montre déjà, et le suivant de chaque sorte (MyEdO/game#7026)', () => {
    const [sorte] = sortesABatir(CAT);
    const cadre = (croissance: object, entities: SceneEntity[] = []): CadreDuPorteur => {
      const place = auLieu('place');
      return { ...place, scene: { ...place.scene, entities }, projet: { ...place.projet, worldMap: { id: 'carte', label: 'Carte', places: [{ ...lieu, ...croissance }], routes: [] } as never } };
    };
    const decor = { id: 'charrue', kind: 'prop', decor: { id: 'brasero' }, pos: { x: 1, y: 1 } } as SceneEntity;
    const seBatit = { croissance: { id: 'colonie' } }, bati = { ...decor, batiAvec: { id: sorte.id } } as SceneEntity;
    const champ = (c: CadreDuPorteur) => formulaireDe('entite', decor, c).some((f) => f.key === 'batiAvec');
    expect([champ(cadre({})), champ(cadre(seBatit))]).toEqual([false, true]);
    const choix = (c: CadreDuPorteur) => choixDuChamp('entite', decor, ['batiAvec'], c)?.map((x) => x.valeur).slice(0, 2);
    expect(choix(cadre(seBatit))).toEqual([{ id: sorte.id }, { id: sortesABatir(CAT)[1].id }]);
    expect(choix(cadre(seBatit, [bati]))).toEqual([{ id: sorte.id }, { id: `${sorte.id}-2` }]);
  });
});
