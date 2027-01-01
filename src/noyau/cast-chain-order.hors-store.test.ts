import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, onTestFinished } from 'vitest';
import { findSpellById, spells, type SpellData } from '../data';
import type { EntreeVivante } from '../data/schemas/datasets';
import { setDataset } from '../data/overrides';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { castZoneSpell } from './combat/incantation';
import { naitreDOffice } from './cascade.testkit';
import { oppositionEnCours } from './oppositionAuSort.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ desFixes: true }); });

/** La pose d'une Zone d'Effet passe avant le Test que ses cibles opposent au Sort. LDB 46 l.159 */
describe('Sort de zone opposé : la pose d’abord', () => {
  it('ZdE non posée : `jetValider(\'incantation\')` passe en pose sans ouvrir l’opposition', () => {
    const sortDeZone: EntreeVivante<SpellData> = {
      ...findSpellById('fauche-demon')!,
      id: 'epreuve-zone-avec-opposition',
      label: 'Zone avec opposition',
      cn: 0,
      range: { kind: 'distance', value: 12, unite: 'm' },
      target: { kind: 'area', span: 'diameter', metres: 8 },
    };
    const originaux = [...spells];
    onTestFinished(() => setDataset('spells', originaux));
    setDataset('spells', [...originaux, sortDeZone]);
    banc.recomposerSurLaBase();
    const zdeNonPosee = () => {
      const jeu = banc.getState;
      banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', careerTalent: { id: 'magie-mineure' }, seed: 707 })] });
      jeu().lancerLaScene(testScene());
      naitreDOffice(jeu);
      jeu().lancerLeCombat('enc-mutants');
      jeu().fenetreValider('debutDuRound');
      const H = jeu().battle!.combatants.find((c) => c.camp === 'groupe')!;
      H.spells = [sortDeZone.id];
      H.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 }];
      expect(castZoneSpell(jeu, banc.setState, H, sortDeZone.id, null)).toBe(true);
      jeterLIncantation(jeu());
      jeu().jetImposerLeResultat('cascade', 3, idDeLIncantation(jeu()));
      expect(incantationEnCours(jeu())).toMatchObject({ spellId: sortDeZone.id, zone: { center: null }, result: { cast: true, roll: 3 } });
    };
    zdeNonPosee();
    banc.getState().jetValider('cascade');
    expect(oppositionEnCours(banc.getState()), 'une ZdE non posée n’ouvre pas l’opposition').toBeUndefined();
    expect(incantationEnCours(banc.getState())?.zone?.placing, 'la confirmation EST le passage en pose').toBe(true);
  });
});
