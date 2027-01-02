/** L'acteur de scène désigné en donnée d'auteur : l'équipage d'une coque et les servants d'un poste. MDG 71-77 ; MyEdO/game#5403 */
import { sansLesEntites } from './sceneDeLaPartie';
import { finalizeBattle } from '../combat/victoire';
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { garanti } from '../../lib/garanti';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { sceneSchema } from '../../data/schemas/defs-scenes/scene';
import { groupeDeScenario } from '../../scenes/test-scenarios/_heros';
import { ouvrirLeBanc } from '../banc.testkit';
import { pasteEntity } from '../sceneEdit/copies';
import { buildScene } from '../mapSpec';
import { emplacementsDuGroupe, idsDesActeurs, personnagesDeScene } from './acteurDeScene';
import { inBattleId } from './combatants';
import { HORS_PROJET } from './idsDEntites';
import { type Scene } from './scene';
import { ficheDuPnjDeScene, registreAvecLesFiches } from './sceneNpc';

/** Une coque que mènent le héros de rang 2 et la vigie, son pierrier servi par le héros de rang 1 puis la vigie, devant un gobelin. */
const enRade = (): Scene => ({
  ...buildScene({ id: 'rade', label: 'Rade', size: [24, 20], terrain: 'eau', ambientLight: 'jour', heroStart: [2, 2] }),
  entities: [
    { id: 'coque', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 7, y: 9 }, equipage: [...emplacementsDuGroupe(2, 4), ...personnagesDeScene('vigie')],
      postes: [{ engin: { id: 'pierrier' }, servants: [...emplacementsDuGroupe(1), ...personnagesDeScene('vigie')] }] },
    { id: 'vigie', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 7, y: 10 } },
    { id: 'pirate', kind: 'personnage', creature: { id: 'gobelin' }, pos: { x: 18, y: 10 } },
  ],
  encounters: [{ id: 'enc', members: [{ entityId: { id: 'coque' }, camp: 'groupe' }, { entityId: { id: 'vigie' }, camp: 'groupe' }, { entityId: { id: 'pirate' }, camp: 'ennemis' }] }],
});

const lire = (scene: unknown) => parserSousCatalogue(sceneSchema, scene, catalogueDuProcessus());

describe('l’équipage et les servants d’une scène', () => {
  it.each([['tueur', 'soldat'], ['soldat', 'tueur']] as const)('les emplacements désignent les héros du groupe qui la joue (%s, %s)', (...groupe) => {
    const banc = ouvrirLeBanc({ graine: 3 });
    banc.setState({ party: groupeDeScenario(idsDeTest, groupe) });
    const [premier, second] = banc.getState().party.map((h) => h.id);
    banc.actions.entrerDansLaScene(enRade(), ['enc']);
    const coque = garanti(inBattleId(banc.getState().battle, 'coque'), 'coque', 'combattant');
    expect(coque.crewIds).toEqual([second, 'vigie']);
    expect(new Set(coque.postes?.[0].crewIds)).toEqual(new Set([premier, 'vigie']));
  });

  it('la coque gardée d’un combat à l’autre embarque les héros du groupe du moment', () => {
    const banc = ouvrirLeBanc({ graine: 3 });
    banc.setState({ party: groupeDeScenario(idsDeTest, ['tueur', 'soldat']) });
    banc.actions.entrerDansLaScene(enRade(), ['enc']);
    finalizeBattle(banc.getState, banc.setState);
    banc.setState({ battle: null, mode: 'exploration', party: groupeDeScenario(idsDeTest, ['chasseur', 'soldat']) });
    expect(banc.getState().fichesDesPnj.map((g) => g.fiche.id), 'témoin : la coque gardée').toContain('coque');
    const [premier, second] = banc.getState().party.map((h) => h.id);
    const coque = ficheDuPnjDeScene(banc.getState(), 'coque', null);
    expect([coque?.crewIds, coque?.postes?.[0].crewIds]).toEqual([[second, 'vigie'], [premier, 'vigie']]);
  });

  it('une fiche gardée sans équipage, telle que des dés de naissance la posent, l’embarque', () => {
    const banc = ouvrirLeBanc({ graine: 3 });
    banc.setState({ party: groupeDeScenario(idsDeTest, ['tueur', 'soldat']) });
    banc.actions.lancerLaScene(enRade());
    const nee = garanti(ficheDuPnjDeScene(banc.getState(), 'coque', null), 'coque', 'fiche');
    banc.setState((s) => ({ fichesDesPnj: registreAvecLesFiches(s.fichesDesPnj, 'rade', [{ ...nee, crewIds: undefined, postes: nee.postes?.map((p) => ({ ...p, crewIds: undefined })) }]) }));
    const coque = ficheDuPnjDeScene(banc.getState(), 'coque', null);
    expect([coque?.crewIds, coque?.postes?.[0].crewIds]).toEqual([nee.crewIds, nee.postes?.[0].crewIds]);
  });

  it('un emplacement que nul ne tient n’embarque personne', () => {
    expect(idsDesActeurs([{ id: 'a' }], [...emplacementsDuGroupe(2, 1), ...personnagesDeScene('vigie')])).toEqual(['a', 'vigie']);
  });

  it('le schéma refuse un personnage que la scène ne pose pas', () => {
    const scene = enRade();
    expect(lire(scene).error?.issues ?? []).toEqual([]);
    const [coque, ...autres] = scene.entities;
    const absent = personnagesDeScene('soldat-de-test');
    for (const fausse of [{ ...coque, equipage: absent }, { ...coque, postes: [{ engin: { id: 'pierrier' as const }, servants: absent }] }]) {
      expect(lire({ ...scene, entities: [fausse, ...autres] }).success).toBe(false);
    }
  });

  it('la coque collée dans une autre scène y laisse les personnages qu’elle ne pose pas, et garde ses héros', () => {
    const ailleurs = buildScene({ id: 'large', label: 'Large', size: [24, 20], terrain: 'eau', ambientLight: 'jour', heroStart: [2, 2] });
    const { scene, id } = pasteEntity(ailleurs, HORS_PROJET, enRade().entities[0], { x: 7, y: 9 });
    const coque = scene.entities.find((e) => e.id === id);
    expect([coque?.equipage, coque?.postes?.[0].servants]).toEqual([emplacementsDuGroupe(2, 4), emplacementsDuGroupe(1)]);
    expect(lire(scene).success).toBe(true);
  });

  it('un personnage retiré quitte l’équipage et la pièce, et la scène reste valide', () => {
    const scene = sansLesEntites(enRade(), new Set(['vigie']));
    const coque = scene.entities.find((e) => e.id === 'coque');
    expect(coque?.equipage).toEqual(emplacementsDuGroupe(2, 4));
    expect(coque?.postes?.[0].servants).toEqual(emplacementsDuGroupe(1));
    expect(lire(scene).success).toBe(true);
  });
});
