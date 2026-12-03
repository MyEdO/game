/**
 * LE COMBAT D'UNE RENCONTRE (#5200) : l'arène des camps décrits par un projet, jouée jusqu'à son issue en cadence
 * `auto`, et le relevé de chaque pas sur le plateau projeté (`plateauEnVue`).
 */
import { describe, expect, it } from 'vitest';
import { areneDuCombat, jouerLeCombat, RENCONTRE_DE_L_ARENE, type Adversaire, type IssueDuCombat } from './combat';
import { ouvrirLeLancement } from './partie';
import { JEU_DE_TEST } from '../noyau/banc.testkit';
import { heros } from '../noyau/herosDeRencontre.testkit';
import type { CustomStatblock } from '../engine/statblock';
import { ennemiAuthoreDe, type Combatant, type FlowDeScene, type Scene, type SceneEntity } from '../noyau/index';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { raceKeySchema } from '../data/schemas/grammaire/valeurs';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';

/** Un brigand en statbloc d'auteur. */
const BRIGAND: CustomStatblock = {
  type: 'statblock', label: 'Brigand',
  char: { M: 4, 'capacite-de-combat': 35, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 25, 'force-mentale': 25, sociabilite: 25, B: 10 },
  traits: [{ id: 'arme', value: 7 }],
};

/** La partie lancée à la graine `graine` dans le combat du `groupe` sur l'arène `scene`. */
const lancer = (graine: number, groupe: Combatant[], scene: Scene) =>
  ouvrirLeLancement({ graine, regles: {}, cadence: 'auto', desFixes: false }, JEU_DE_TEST, () => ({ party: groupe, scene, projet: null, combatDirect: RENCONTRE_DE_L_ARENE }), () => {});

/** Joue le combat du `groupe` contre les `adversaires` sur leur arène sous la `lumiere`, ce que la `victoire` octroie, à
 *  la graine `graine`, partie fermée ensuite. */
function combattre(graine: number, groupe: Combatant[], adversaires: readonly Adversaire[], lumiere = 'jour', victoire?: FlowDeScene): IssueDuCombat {
  const o = lancer(graine, groupe, areneDuCombat({ effectif: groupe.length, adversaires, lumiere, victoire }));
  try {
    return jouerLeCombat(o, [o.lancement]);
  } finally {
    o.partie.fermer();
  }
}

describe('le combat d’une rencontre, capacité commune (#5200)', () => {
  it('une créature, un statbloc et un PNJ de carrière contre le groupe : joué jusqu’à son issue, chaque pas relevé sur le plateau projeté', () => {
    const issue = combattre(1, [heros('h1', 60, ['epee-batarde']), heros('h2', 60, ['epee-batarde'])], [
      { creature: { id: 'jeune-gobelin' } },
      { statblock: BRIGAND },
      { creature: { id: 'humain' }, carrieres: { soldat: 1 } },
    ]);
    expect(issue.issue, 'le combat ne va pas à son issue').not.toBe('impasse');
    const [premier] = issue.pas;
    expect(premier.plateau.map((c) => c.camp).sort(), 'les deux camps ne sont pas sur le plateau').toEqual(['ennemi', 'ennemi', 'ennemi', 'heros', 'heros']);
    expect(premier.plateau.filter((c) => c.camp === 'ennemi').every((c) => c.pos![1] === 1), 'les adversaires ne sont pas en ligne au nord').toBe(true);
    expect(issue.pas.some((p) => p.coups.length > 0), 'aucun coup relevé').toBe(true);
    expect(issue.pas.flatMap((p) => p.journal).length, 'aucune entrée de journal relevée').toBeGreaterThan(0);
    expect(issue.groupe.map((c) => c.id)).toEqual(['h1', 'h2']);
  });

  it('l’arène porte le parcours du PNJ de carrière (`carrieres`) sur son entité', () => {
    const scene = areneDuCombat({ effectif: 1, adversaires: [{ creature: { id: 'humain' }, carrieres: { soldat: 1 } }] });
    expect(scene.entities.find((e) => e.kind === 'personnage')?.carrieres).toEqual({ soldat: 1 });
  });

  it('chaque pas ne nomme que ce que le groupe voit : de nuit, l’ordre du round est celui du plateau en vue, l’actif est en vue ou nul', () => {
    const issue = combattre(1, [heros('h1', 60, ['epee-batarde']), heros('h2', 60, ['epee-batarde'])], [{ creature: { id: 'jeune-gobelin' } }, { creature: { id: 'jeune-gobelin' } }], 'nuit');
    expect(issue.pas.some((p) => !p.plateau.some((c) => c.camp === 'ennemi')), 'la nuit ne cache aucun adversaire').toBe(true);
    for (const p of issue.pas) {
      const enVue = new Set(p.plateau.map((c) => c.id));
      expect(p.ordre.filter((id) => !enVue.has(id)), `round ${p.round} : l’ordre nomme un combattant hors de vue`).toEqual([]);
      if (p.actif !== null) expect(enVue.has(p.actif), `round ${p.round} : l’actif est hors de vue`).toBe(true);
    }
  });

  it('la victoire octroie au groupe ce que la rencontre porte (`onVictory`) : chaque héros gagne les PX donnés', () => {
    const groupe = [heros('h1', 70, ['epee-batarde'], { xp: 10 }), heros('h2', 70, ['epee-batarde'], { xp: 0 })];
    const issue = combattre(1, groupe, [{ creature: { id: 'jeune-gobelin' } }], 'jour', { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 25 }] } });
    expect(issue.issue).toBe('victoire');
    expect(issue.groupe.map((c) => [c.id, c.xp])).toEqual([['h1', 35], ['h2', 25]]);
  });
});

describe('MyEdO/game#5786 — deux camps d’entités personnage sans héros, chacun sur sa ligne', () => {
  const source = { book: 'livre-de-base' as const, page: 1 };
  const ESPECE = idDeFixtureSousCatalogue('species', 'espece-de-la-fixture-arene', undefined, catalogueDeTest({}));
  const CLE_DE_RACE = raceKeySchema.options[0];
  const CARRIERE = idDeFixtureSousCatalogue('career', 'carriere-de-la-fixture-arene', undefined, catalogueDeTest({}));
  const ARME = 'trait-d-arme-de-la-fixture-arene';
  const CHAR = { 'capacite-de-combat': 45, 'capacite-de-tir': 30, force: 40, endurance: 35, initiative: 35, agilite: 30, dexterite: 30, intelligence: 25, 'force-mentale': 25, sociabilite: 25 };
  poserLeDataset('traits', (livre) => [...livre,
    { id: ARME, type: 'traits', label: 'Arme de la fixture', desc: '', source, indice: { label: 'Indice' }, specsSource: 'weaponsMelee', attaque: true, bfInclus: true }]);
  poserLeDataset('creatures', (livre) => [...livre, {
    id: 'creature-de-la-fixture-arene', type: 'creatures', label: 'Créature de la fixture', source, title: null, folder: null,
    char: { M: 4, ...CHAR, B: 12 }, traits: [{ id: ARME, value: 7 }], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: ESPECE },
  }]);
  poserLeDataset('species', (livre) => [...livre, {
    id: ESPECE, type: 'species', label: 'Espèce de la fixture', family: 'Fixture', refChar: CLE_DE_RACE, refCareer: CLE_DE_RACE, movement: 4,
    fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: CHAR, skills: [], talents: [], source, grantGroups: [],
  }]);
  poserLeDataset('careers', (livre) => [...livre, { id: CARRIERE, type: 'careers', label: 'Carrière de la fixture', class: { id: 'citadins' }, source }]);
  poserLeDataset('careerLevels', (livre) => [...livre, {
    id: `${CARRIERE}-1`, type: 'careerLevels', label: 'Niveau 1', source, career: { id: CARRIERE }, level: 1,
    skills: [], talents: [], characteristics: [], status: { tier: 'bronze', standing: 1 }, trappings: [],
  }]);

  /** Une entité personnage de chaque porteur : créature, statbloc, PNJ de carrière, PNJ façon PJ. */
  const personnage = (id: string, fiche: Partial<SceneEntity>): SceneEntity => ({ id, kind: 'personnage', pos: { x: 0, y: 0 }, ...fiche });
  const ENTITES = {
    creature: personnage('creature', { creature: { id: 'creature-de-la-fixture-arene' } }),
    statbloc: personnage('statbloc', { statblock: { type: 'statblock', label: 'Statbloc de la fixture', char: { M: 4, ...CHAR, B: 12 }, traits: [{ id: ARME, value: 7 }] } }),
    carriere: personnage('carriere', { creature: { id: 'creature-de-la-fixture-arene' }, carrieres: { [CARRIERE]: 1 } }),
    pj: personnage('pj', { heros: { species: { id: ESPECE }, carrieres: { [CARRIERE]: 1 }, initiales: CHAR, charAdvances: {}, skills: [], talents: [], trappings: [], spells: [], fate: 0, resilience: 0 } }),
  };

  it('les ennemis en ligne au nord tournés vers le sud, les alliés en ligne devant la tête du groupe tournés vers le nord ; joué jusqu’à son issue', () => {
    const allie = (e: SceneEntity) => ({ ...ennemiAuthoreDe(e), side: 'allie' as const, ai: true });
    const adversaires = [ennemiAuthoreDe(ENTITES.creature), allie(ENTITES.carriere), ennemiAuthoreDe(ENTITES.statbloc), allie(ENTITES.pj)];
    const scene = areneDuCombat({ effectif: 0, adversaires, lumiere: 'jour' });
    const depart = scene.entities.find((e) => e.kind === 'heroStart')!.pos;
    const poses = scene.entities.filter((e) => e.kind === 'personnage');
    expect(poses.map((e) => [e.statblock ? 'statbloc' : e.heros ? 'pj' : e.carrieres ? 'carriere' : 'creature', e.pos.y, e.facing]), 'chaque camp n’est pas sur sa ligne, tourné vers l’autre')
      .toEqual([['creature', 1, 'S'], ['carriere', depart.y - 1, 'N'], ['statbloc', 1, 'S'], ['pj', depart.y - 1, 'N']]);

    const o = lancer(1, [], scene);
    let issue: IssueDuCombat;
    try {
      const combattants = o.partie.etat().battle!.combatants;
      const ligneDe = (camp: Combatant['kind']) => combattants.filter((c) => c.kind === camp).map((c) => c.pos!.y);
      expect([ligneDe('ennemi'), ligneDe('heros')], 'au lancement, un camp a quitté sa ligne').toEqual([[1, 1], [depart.y - 1, depart.y - 1]]);
      expect(new Set(combattants.map((c) => `${c.pos!.x},${c.pos!.y}`)).size, 'deux combattants sur une case').toBe(4);
      issue = jouerLeCombat(o, [o.lancement]);
    } finally {
      o.partie.fermer();
    }
    expect(issue.issue, 'le combat ne va pas à son issue').not.toBe('impasse');
    expect(issue.pas.some((p) => p.coups.length > 0), 'les deux camps n’ont échangé aucun coup').toBe(true);
    expect(issue.groupe).toEqual([]);
  });
});

describe('MyEdO/game#5794 — l’issue rend l’état de chaque combattant de la bataille, hors de la vue du groupe', () => {
  const source = { book: 'livre-de-base' as const, page: 1 };
  const ESPECE = idDeFixtureSousCatalogue('species', 'espece-de-la-fixture-compte-rendu', undefined, catalogueDeTest({}));
  const CLE_DE_RACE = raceKeySchema.options[0];
  const ARME = 'trait-d-arme-de-la-fixture-compte-rendu';
  const CREATURE = 'creature-de-la-fixture-compte-rendu';
  const CHAR = { 'capacite-de-combat': 55, 'capacite-de-tir': 30, force: 45, endurance: 40, initiative: 40, agilite: 35, dexterite: 30, intelligence: 25, 'force-mentale': 25, sociabilite: 25 };
  poserLeDataset('traits', (livre) => [...livre,
    { id: ARME, type: 'traits', label: 'Arme de la fixture', desc: '', source, indice: { label: 'Indice' }, specsSource: 'weaponsMelee', attaque: true, bfInclus: true }]);
  poserLeDataset('species', (livre) => [...livre, {
    id: ESPECE, type: 'species', label: 'Espèce de la fixture', family: 'Fixture', refChar: CLE_DE_RACE, refCareer: CLE_DE_RACE, movement: 4,
    fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: CHAR, skills: [], talents: [], source, grantGroups: [],
  }]);
  poserLeDataset('creatures', (livre) => [...livre, {
    id: CREATURE, type: 'creatures', label: 'Créature de la fixture', source, title: null, folder: null,
    char: { M: 4, ...CHAR, B: 20 }, traits: [{ id: ARME, value: 9 }], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: ESPECE },
  }]);
  /** Un allié faible, en statbloc d'auteur, du camp du groupe : il voit pour lui. */
  const ALLIE: Adversaire = {
    statblock: { type: 'statblock', label: 'Allié de la fixture', char: { M: 4, ...CHAR, 'capacite-de-combat': 20, endurance: 20, B: 6 }, traits: [{ id: ARME, value: 4 }] },
    side: 'allie',
  };

  it('le camp allié vaincu : chaque combattant des deux camps rendu, les ennemis debout avec leurs Blessures, qu’aucun pas final ne montre', () => {
    const issue = combattre(2, [], [{ creature: { id: CREATURE } }, { creature: { id: CREATURE } }, ALLIE]);
    expect(issue.issue).toBe('defaite');
    const etat = (kind: Combatant['kind']) => issue.combattants.filter((c) => c.kind === kind).map((c) => [c.wounds.current, c.wounds.max, !!c.dead || !!c.outOfRencontre]);
    expect([etat('ennemi'), etat('heros')], 'l’état des deux camps à la fin de la bataille').toEqual([[[19, 20, false], [20, 20, false]], [[0, 6, false]]]);
    expect(issue.pas[issue.pas.length - 1].plateau.filter((c) => c.camp === 'ennemi'), 'le dernier pas montre un ennemi : le compte rendu ne prouve rien').toEqual([]);
  });
});
