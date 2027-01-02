/**
 * LE COMBAT D'UNE RENCONTRE (#5200) : l'arène des camps décrits par un projet, jouée jusqu'à son issue en cadence
 * `auto`, et le relevé de chaque pas sur le plateau projeté (`plateauEnVue`).
 */
import { actFirstIds } from '../noyau/turnEconomy';
import { describe, expect, it, onTestFinished } from 'vitest';
import {
  areneDuCombat,
  bilanDesCombats,
  jouerLeCombat,
  releveDesPas,
  releveDuCombat,
  RENCONTRE_DE_L_ARENE,
  type Adversaire,
  type IssueDuCombat,
  type Pas,
} from './combat';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ouvrirLeLancement, type JeuOuvert } from './partie';
import { plateauEnVue } from './figurinesEnVue';
import { terrainEnVue } from './projection';
import { catalogueDeLaPartie } from './contenu';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';
import { jouerLeJeu, jouerLeResultat, type PartieDeLHote } from './jouerLeJeu';
import { elementsDesZones, zonesDeLEtat } from './ecran.testkit';
import { jouerUnReglage } from './reglages';
import { sousLaCadence } from './cadence.testkit';
import type { Bouton } from './elements';
import { JEU_DE_TEST } from '../noyau/banc.testkit';
import { heros } from '../noyau/herosDeRencontre.testkit';
import type { CustomStatblock } from '../engine/statblock';
import { type Combatant, type FlowDeScene, type Lisiere, type ResultatDeLAppel, type Scene } from '../noyau/index';
import type { PropData } from '../data/schemas/props.types';
import { baseSightTiles } from '../noyau/monde/vision';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, documentDeRaceDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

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
    expect(premier.plateau.map((c) => c.camp).sort(), 'les deux camps ne sont pas sur le plateau').toEqual(['ennemis', 'ennemis', 'ennemis', 'groupe', 'groupe']);
    expect(premier.plateau.filter((c) => c.camp === 'ennemis').every((c) => c.pos![1] === 1), 'les adversaires ne sont pas en ligne au nord').toBe(true);
    expect(issue.pas.some((p) => p.coups.length > 0), 'aucun coup relevé').toBe(true);
    expect(issue.pas.flatMap((p) => p['journal.lignes']).length, 'aucune ligne de journal relevée').toBeGreaterThan(0);
    expect(issue.groupe.map((c) => c.id)).toEqual(['h1', 'h2']);
    expect(issue.journal.map((l) => l.de === 'journal' && l.entree), 'le bilan du combat, écrit au journal de la partie (MyEdO/game#7558)')
      .toContainEqual(expect.objectContaining({ sorte: 'jalon', jalon: expect.objectContaining({ flux: 'combat', moment: 'bilan', issue: issue.issue }) }));
  });

  it('l’arène prend la lumière en option : au jour, minuit voit comme midi ; sans elle, l’arène suit l’horloge (MyEdO/game#4951)', () => {
    const vue = (lumiere: string | undefined, heure: number) => baseSightTiles(areneDuCombat({ effectif: 1, adversaires: [], lumiere }), heure * 60);
    expect(vue('jour', 0)).toBe(vue('jour', 12));
    expect(vue(undefined, 0)).toBeLessThan(vue('jour', 0));
  });

  it('deux adversaires au même nom tiré se distinguent par un numéro (MyEdO/game#7945)', () => {
    const garde: Adversaire = { creature: { id: 'humain' }, carrieres: { garde: 1 } };
    const arene = areneDuCombat({ effectif: 1, adversaires: [garde, garde] });
    const scene = { ...arene, entities: arene.entities.map((e) => (e.kind === 'personnage' ? { ...e, individu: 'le-meme' } : e)) };
    const o = lancer(1, [heros('h1', 95, ['epee-batarde'])], scene);
    onTestFinished(() => o.partie.fermer());
    const [un, deux] = o.partie.etat().battle!.combatants.filter((c) => c.camp === 'ennemis').map((c) => c.label);
    const nom = un.replace(/ 1$/, '');
    expect([un, deux]).toEqual([`${nom} 1`, `${nom} 2`]);
  });

  it('l’arène porte le parcours du PNJ de carrière (`carrieres`) sur son entité', () => {
    const scene = areneDuCombat({ effectif: 1, adversaires: [{ creature: { id: 'humain' }, carrieres: { soldat: 1 } }] });
    expect(scene.entities.find((e) => e.kind === 'personnage')?.carrieres).toEqual({ soldat: 1 });
  });

  it('chaque pas ne nomme que ce que le groupe voit : de nuit, l’ordre du round est celui du plateau en vue, l’actif est en vue ou nul', () => {
    const issue = combattre(1, [heros('h1', 60, ['epee-batarde']), heros('h2', 60, ['epee-batarde'])], [{ creature: { id: 'jeune-gobelin' } }, { creature: { id: 'jeune-gobelin' } }], 'nuit');
    expect(issue.pas.some((p) => !p.plateau.some((c) => c.camp === 'ennemis')), 'la nuit ne cache aucun adversaire').toBe(true);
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

describe('MyEdO/game#6441 — l’arène entourée de sa lisière', () => {
  const BLOC = { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 1, hM: 1 }, material: 'bois-chene' }] } as const satisfies PropData['volume'];
  /** Une souche d'un mètre et son dessin, le décor que la lisière sème. */
  const SOUCHE: PropData = {
    id: idDeFixtureSousCatalogue('prop', 'souche-de-la-lisiere', undefined, catalogueDeTest({})),
    type: 'props',
    label: 'Souche d’épreuve',
    solid: true,
    svg: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-90 -200 180 220"><path d="M-10,0L-10,-20L10,-20L10,0Z"/></svg>',
    volume: BLOC,
  };
  /** Un feu de trois mètres de rayon, le repère de la lisière. */
  const FEU: PropData = {
    id: idDeFixtureSousCatalogue('prop', 'feu-de-la-lisiere', undefined, catalogueDeTest({})),
    type: 'props',
    label: 'Feu d’épreuve',
    light: { radiusM: 3 },
    maison: 'rayon d’épreuve',
    volume: BLOC,
  };
  poserLeDataset('props', (livre) => [...livre, SOUCHE, FEU]);
  const SOUCHES = idDeFixtureSousCatalogue('lisiere', 'souches-de-l-arene', undefined, catalogueDeTest({}));
  poserLeDataset('lisieres', (livre) => [...livre, {
    id: SOUCHES, type: 'lisieres', label: 'Souches d’épreuve',
    bords: ['nord', 'ouest', 'sud', 'est'], bandes: [{ min: 1, max: 3, densite: 0.4, decors: [{ decor: { id: SOUCHE.id }, poids: 1 }] }],
  }]);
  const LISIERE: Lisiere = { lisiere: SOUCHES, largeur: 3, reperes: [{ decor: FEU.id, x: -1, y: 1 }] };

  it('le groupe voit la lisière en décor autour de la zone jouable, et le combat, joué jusqu’à son issue, ne la quitte pas', () => {
    const groupe = [heros('h1', 60, ['epee-batarde']), heros('h2', 60, ['epee-batarde'])];
    const scene = areneDuCombat({ effectif: groupe.length, adversaires: [{ statblock: BRIGAND }, { statblock: BRIGAND }], lumiere: 'jour', lisiere: LISIERE });
    const zone = scene.zoneJouable!;
    const dedans = ([x, y]: readonly number[]) => x >= zone.x && x < zone.x + zone.w && y >= zone.y && y < zone.y + zone.h;
    const o = lancer(1, groupe, scene);
    try {
      const terrain = terrainEnVue(o.partie.etat());
      expect(terrain.zoneJouable).toEqual(zone);
      const semes = terrain.decors.filter((d) => !dedans(d.pos) && !d.id.startsWith('lisiere-repere'));
      expect(semes.length, 'aucun décor de la lisière en vue').toBeGreaterThan(0);
      expect(new Set(semes.map((d) => d.dessin?.svg)), 'un décor de la lisière ne porte pas le dessin de son type').toEqual(new Set([SOUCHE.svg]));
      const feu = [zone.x - 1, zone.y + 1];
      expect(terrain.lueurs.map(({ x, y }) => [Math.round(x), Math.round(y)]), 'le feu de la lisière ne luit pas à sa case').toEqual([feu]);
      const issue = jouerLeCombat(o, [o.lancement]);
      expect(issue.issue, 'le combat ne va pas à son issue').not.toBe('impasse');
      const sortis = issue.pas.flatMap((p) => p.plateau.filter((c) => c.pos && !dedans(c.pos)).map((c) => `${c.id} (${c.pos}) au round ${p.round}`));
      expect(sortis, 'un combattant a quitté la zone jouable').toEqual([]);
    } finally {
      o.partie.fermer();
    }
  });
});

describe('MyEdO/game#5786 — deux camps d’entités personnage sans héros, chacun sur sa ligne', () => {
  const source = { book: 'livre-de-base' as const, page: 1 };
  const ESPECE = idDeFixtureSousCatalogue('species', 'espece-de-la-fixture-arene', undefined, catalogueDeTest({}));
  const CLE_DE_RACE = idDeFixtureSousCatalogue('race', 'race-de-la-fixture-arene', undefined, catalogueDeTest({}));
  const COLONNE = idDeFixtureSousCatalogue('carrieresAleatoires', 'colonne-de-la-fixture-arene', 'colonne', catalogueDeTest({}));
  const CARRIERE = idDeFixtureSousCatalogue('career', 'carriere-de-la-fixture-arene', undefined, catalogueDeTest({}));
  const ARME = 'trait-d-arme-de-la-fixture-arene';
  const CHAR = { 'capacite-de-combat': 45, 'capacite-de-tir': 30, force: 40, endurance: 35, initiative: 35, agilite: 30, dexterite: 30, intelligence: 25, 'force-mentale': 25, sociabilite: 25 };
  poserLeDataset('traits', (livre) => [...livre,
    { id: ARME, type: 'traits', label: 'Arme de la fixture', desc: '', source, indice: { label: 'Indice' }, specsSource: 'weaponsMelee', attaque: true, bfInclus: true }]);
  poserLeDataset('creatures', (livre) => [...livre, {
    id: 'creature-de-la-fixture-arene', type: 'creatures', label: 'Créature de la fixture', source, titre: null, folder: null,
    char: { M: 4, ...CHAR, B: 12 }, traits: [{ id: ARME, value: 7 }], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: ESPECE },
  }]);
  poserLeDataset('races', (livre) => [...livre, documentDeRaceDeTest(CLE_DE_RACE, source)]);
  poserLeDataset('carrieresAleatoires', (livre) => [...livre, {
    id: COLONNE, type: 'carrieres-aleatoires', kind: 'colonne', label: 'Colonne de la fixture', source, die: { n: 1, sides: 1 }, entries: [],
  }]);
  poserLeDataset('planDeBestiaire', (livre) => [...livre,
    { id: CLE_DE_RACE, type: 'planDeBestiaire', label: 'Espèce de la fixture', omis: 'fixture', localisations: 'humanoide', source }]);
  poserLeDataset('species', (livre) => [...livre, {
    id: ESPECE, type: 'species', label: 'Espèce de la fixture', refChar: { id: CLE_DE_RACE }, refCareer: { id: COLONNE }, movement: 4,
    fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: CHAR, skills: [], talents: [], source, grantGroups: [],
  }]);
  poserLeDataset('careers', (livre) => [...livre, { id: CARRIERE, type: 'careers', label: 'Carrière de la fixture', class: { id: 'citadins' }, source }]);
  poserLeDataset('careerLevels', (livre) => [...livre, {
    id: `${CARRIERE}-1`, type: 'careerLevels', label: 'Niveau 1', source, carriere: { id: CARRIERE }, niveau: 1,
    skills: [], talents: [], characteristics: [], statut: { tier: 'bronze', standing: 1 }, trappings: [],
  }]);

  /** Un adversaire de chaque porteur : créature, statbloc, PNJ de carrière, PNJ façon PJ. */
  const ADVERSAIRES = {
    creature: { creature: { id: 'creature-de-la-fixture-arene' } },
    statbloc: { statblock: { type: 'statblock', label: 'Statbloc de la fixture', char: { M: 4, ...CHAR, B: 12 }, traits: [{ id: ARME, value: 7 }] } },
    carriere: { creature: { id: 'creature-de-la-fixture-arene' }, carrieres: { [CARRIERE]: 1 } },
    pj: { heros: { species: { id: ESPECE }, carrieres: { [CARRIERE]: 1 }, initiales: CHAR, charAdvances: {}, skills: [], talents: [], trappings: [], spells: [], fate: 0, resilience: 0 } },
  } satisfies Record<string, Adversaire>;

  it('les ennemis en ligne au nord tournés vers le sud, les alliés en ligne devant la tête du groupe tournés vers le nord ; joué jusqu’à son issue', () => {
    const allie = (a: Adversaire): Adversaire => ({ ...a, camp: 'groupe', ai: true });
    const adversaires: Adversaire[] = [ADVERSAIRES.creature, allie(ADVERSAIRES.carriere), ADVERSAIRES.statbloc, allie(ADVERSAIRES.pj)];
    const scene = areneDuCombat({ effectif: 0, adversaires, lumiere: 'jour' });
    const depart = scene.entities.find((e) => e.kind === 'heroStart')!.pos;
    const poses = scene.entities.filter((e) => e.kind === 'personnage');
    expect(poses.map((e) => [e.statblock ? 'statbloc' : e.heros ? 'pj' : e.carrieres ? 'carriere' : 'creature', e.pos.y, e.facing]), 'chaque camp n’est pas sur sa ligne, tourné vers l’autre')
      .toEqual([['creature', 1, 'S'], ['carriere', depart.y - 1, 'N'], ['statbloc', 1, 'S'], ['pj', depart.y - 1, 'N']]);

    const o = lancer(1, [], scene);
    let issue: IssueDuCombat;
    try {
      const combattants = o.partie.etat().battle!.combatants;
      const ligneDe = (camp: Combatant['camp']) => combattants.filter((c) => c.camp === camp).map((c) => c.pos!.y);
      expect([ligneDe('ennemis'), ligneDe('groupe')], 'au lancement, un camp a quitté sa ligne').toEqual([[1, 1], [depart.y - 1, depart.y - 1]]);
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


/** Le jeu de deux héros sous lequel s'ouvre un scénario du catalogue commun. */
const JEU_A_DEUX: JeuOuvert = { tailleDuGroupe: 2, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, richesseDeDepartDeCompagnie: null, profilsDeCompagnie: {}, reglageDuTour: null, composition: { regles: {} } };
const CATALOGUE = catalogueDeLaPartie([]);

/** La partie de « La salle et le réduit » à la `graine`, en `cadence`, telle que la tient un hôte sans stockage. */
function salleEtReduit(graine: number, cadence: 'auto' | 'manuel'): PartieDeLHote & { lancement: ResultatDeLAppel } {
  const ouverte = ouvrirLaPartie(CATALOGUE, JEU_A_DEUX, nouvelEntete(CATALOGUE, 'salle-et-reduit', { graine, cadence }), () => {});
  return { ...ouverte, lignes: 0, jour: null };
}

/** Le jeu que le joueur presse à l'écran de `o` : le geste mis en avant de la fenêtre ouverte, sinon la fin du tour
 *  de l'actif ; `null` sans l'un ni l'autre. */
function jeuPresse(o: PartieDeLHote): Bouton['jeu'] | null {
  const zones = zonesDeLEtat(o.partie.etat());
  const elements = elementsDesZones(zones);
  const valider = zones['fenetre.gestes'].find((b): b is Bouton => b.type === 'bouton' && b.focus && b.refus === null);
  const fin = elements.find((b): b is Bouton => b.type === 'bouton' && b.id === 'fin-de-tour' && b.refus === null);
  return (valider ?? fin)?.jeu ?? null;
}

describe('le combat joué en cadence manuel, par les gestes communs (#5209)', () => {
  sousLaCadence();

  it('le relevé des pas (`releveDesPas`), écoute de `jouerLeJeu`, relève les pas de chaque geste', () => {
    const o = salleEtReduit(1, 'manuel');
    try {
      const { relever, pas } = releveDesPas(o);
      jouerLeResultat(o, o.lancement, null, relever);
      /** Le tour et l'ordre du pas que chaque geste ajoute, et ceux de l'écran après lui. */
      const tours: [Pas['combat.tour'], Pas['combat.ordre']][][] = [];
      for (let n = 0; n < 40 && !o.partie.etat().battle?.over; n++) {
        const jeu = jeuPresse(o);
        if (!jeu) break;
        const avant = pas.length;
        jouerLeJeu(o, jeu, null, relever);
        const ecran = zonesDeLEtat(o.partie.etat());
        const ajoute = pas[pas.length - 1];
        if (pas.length > avant) tours.push([[ajoute['combat.tour'], ajoute['combat.ordre']], [ecran['combat.tour'], ecran['combat.ordre']]]);
      }
      expect(tours.length, 'témoin : des pas ajoutés en cours de combat').toBeGreaterThan(1);
      expect(tours.map(([p]) => p), 'le tour et l’ordre de chaque pas ajouté sont ceux de l’écran').toEqual(tours.map(([, e]) => e));
      expect(pas.length, 'aucun pas relevé').toBeGreaterThan(1);
      expect(pas.some((p) => p.coups.length > 0), 'aucun coup relevé').toBe(true);
      expect(new Set(pas.map((p) => p.round)).size, 'les pas ne passent aucun round').toBeGreaterThan(1);
      const ids = pas.flatMap((p) => p['journal.lignes'].map((l) => l.id));
      expect(ids.filter((id) => id.startsWith('journal/round/')).length, 'aucune ligne de round relevée').toBeGreaterThan(1);
      expect(new Set(ids).size, 'deux lignes relevées sous un même id').toBe(ids.length);
    } finally {
      o.partie.fermer();
    }
  });

  it('l’ordre changé à la pause du round est celui du pas sans ligne qui reçoit le choix (LDB 17 l.25)', () => {
    const o = salleEtReduit(1, 'manuel');
    try {
      jouerLeResultat(o, o.lancement, null);
      const { relever, pas } = releveDesPas(o);
      relever({ ...o.lancement, journal: [], evenements: [] });
      expect(pas.map((p) => p['journal.lignes'].length), 'témoin : un pas sans ligne').toEqual([0]);
      const promu = actFirstIds(o.partie.etat()).slice(-1)[0];
      expect(pas[0].ordre[0], 'témoin : le promu n’ouvrait pas le round').not.toBe(promu);
      jouerLeJeu(o, { type: 'fenetreChoisir', args: ['debutDuRound', 'promouvoir', promu] }, null, relever);
      expect(pas).toHaveLength(1);
      expect(pas[0].ordre[0]).toBe(promu);
      expect(pas[0]['combat.ordre']).toEqual(zonesDeLEtat(o.partie.etat())['combat.ordre']);
    } finally {
      o.partie.fermer();
    }
  });

  it('le relevé des pas reprend le plateau d’un état du jeu inchangé et reprojette celui d’une bataille remplacée (#5982)', () => {
    const o = salleEtReduit(1, 'manuel');
    try {
      const { relever, pas } = releveDesPas(o);
      jouerLeResultat(o, o.lancement, null, relever);
      const resultats: ResultatDeLAppel[] = [];
      const battle = o.partie.etat().battle;
      jouerLeJeu(o, jeuPresse(o)!, null, (r) => { resultats.push(r); relever(r); });
      expect(o.partie.etat().battle, 'le geste ne remplace pas la bataille').not.toBe(battle);
      const remplace = pas[pas.length - 1];
      expect(remplace.plateau, 'le plateau d’une bataille remplacée n’est pas celui de l’état du jeu').toEqual(plateauEnVue(o.partie.etat()));
      expect(remplace.plateau, 'le plateau d’une bataille remplacée n’est pas reprojeté').not.toBe(pas[pas.length - 2].plateau);
      const etat = o.partie.etat();
      relever(resultats[resultats.length - 1]);
      expect(o.partie.etat(), 'le résultat relevé écrit l’état du jeu').toBe(etat);
      expect(pas.length, 'le résultat relevé sans écriture n’ajoute aucun pas').toBeGreaterThan(pas.indexOf(remplace) + 1);
      expect(pas[pas.length - 1].plateau, 'le plateau d’un état du jeu inchangé n’est pas repris').toBe(remplace.plateau);
    } finally {
      o.partie.fermer();
    }
  });

  it('le relevé du combat (`releveDuCombat`) rend après chaque geste l’état de chaque combattant de la bataille (#5794, #5982)', () => {
    const o = salleEtReduit(1, 'manuel');
    try {
      const releve = releveDuCombat(o);
      jouerLeResultat(o, o.lancement, null, releve.relever);
      for (let n = 0; n < 40 && !o.partie.etat().battle?.over; n++) {
        const jeu = jeuPresse(o);
        if (!jeu) break;
        jouerLeJeu(o, jeu, null, releve.relever);
        expect(releve.issue({ issue: 'impasse', fenetre: null }).combattants, `le compte rendu s’écarte de la bataille au geste ${n + 1}`).toEqual(o.partie.etat().battle!.combatants);
      }
    } finally {
      o.partie.fermer();
    }
  });

  it('basculer de manuel à auto au tour d’un héros (`jouerUnReglage`) : la reprise rendue, remise à l’hôte, mène la rencontre à son issue', () => {
    const o = salleEtReduit(1, 'manuel');
    try {
      jouerLeResultat(o, o.lancement, null);
      const debut = jeuPresse(o);
      expect(debut && 'type' in debut ? debut.type : null, 'la partie ne s’ouvre pas sur le début du round').toBe('fenetreValider');
      jouerLeJeu(o, debut!, null);
      const tour = o.partie.etat().battle!;
      expect(o.partie.etat().party.some((h) => h.id === tour.order[tour.turn]), 'le tour n’est pas celui d’un héros').toBe(true);
      const reprise = jouerUnReglage(null, null, { type: 'preference', args: ['combat-cadence', 'auto'] }, o.partie);
      expect(reprise, 'la bascule de cadence ne rend pas sa reprise').not.toBeNull();
      jouerLeResultat(o, reprise!, null);
      expect(o.partie.etat().battle?.over?.groupe, 'la rencontre ne va pas à son issue').toBe('victoire');
    } finally {
      o.partie.fermer();
    }
  });
});

describe('le combat de « La salle et le réduit » joué par `jouerLeCombat`, à graine fixe (#5209)', () => {
  /** L'issue, le nombre de pas et la suite des vidages de l'horloge (`surVidage`) du combat à la `graine` en `cadence`. */
  const jouer = (graine: number, cadence: 'auto' | 'manuel') => {
    const o = salleEtReduit(graine, cadence);
    const vidages: number[] = [];
    try {
      const { issue, pas } = jouerLeCombat(o, [o.lancement], { surVidage: (n) => vidages.push(n) });
      return { issue, pas: pas.length, vidages };
    } finally {
      o.partie.fermer();
    }
  };

  it('en cadence auto, chaque graine mène à sa victoire en son nombre de pas', () => {
    expect([1, 3, 7, 11, 19].map((g) => jouer(g, 'auto'))).toEqual([
      { issue: 'victoire', pas: 17, vidages: [1, 54, 1] },
      { issue: 'victoire', pas: 21, vidages: [1, 63, 1] },
      { issue: 'victoire', pas: 13, vidages: [1, 39, 1] },
      { issue: 'victoire', pas: 13, vidages: [1, 39, 1] },
      { issue: 'victoire', pas: 25, vidages: [1, 86, 1] },
    ]);
  });

  it('en cadence manuel, sans geste du joueur, le combat s’arrête en impasse au premier tour tenu', () => {
    expect(jouer(1, 'manuel')).toEqual({ issue: 'impasse', pas: 2, vidages: [0, 0] });
  });
});

describe('MyEdO/game#5794 — l’issue rend l’état de chaque combattant de la bataille, levée à sa fin', () => {
  const source = { book: 'livre-de-base' as const, page: 1 };
  const ESPECE = idDeFixtureSousCatalogue('species', 'espece-de-la-fixture-compte-rendu', undefined, catalogueDeTest({}));
  const CLE_DE_RACE = idDeFixtureSousCatalogue('race', 'race-de-la-fixture-compte-rendu', undefined, catalogueDeTest({}));
  const COLONNE = idDeFixtureSousCatalogue('carrieresAleatoires', 'colonne-de-la-fixture-compte-rendu', 'colonne', catalogueDeTest({}));
  const ARME = 'trait-d-arme-de-la-fixture-compte-rendu';
  const CREATURE = 'creature-de-la-fixture-compte-rendu';
  const CHAR = { 'capacite-de-combat': 55, 'capacite-de-tir': 30, force: 45, endurance: 40, initiative: 40, agilite: 35, dexterite: 30, intelligence: 25, 'force-mentale': 25, sociabilite: 25 };
  poserLeDataset('traits', (livre) => [...livre,
    { id: ARME, type: 'traits', label: 'Arme de la fixture', desc: '', source, indice: { label: 'Indice' }, specsSource: 'weaponsMelee', attaque: true, bfInclus: true }]);
  poserLeDataset('races', (livre) => [...livre, documentDeRaceDeTest(CLE_DE_RACE, source)]);
  poserLeDataset('carrieresAleatoires', (livre) => [...livre, {
    id: COLONNE, type: 'carrieres-aleatoires', kind: 'colonne', label: 'Colonne de la fixture', source, die: { n: 1, sides: 1 }, entries: [],
  }]);
  poserLeDataset('planDeBestiaire', (livre) => [...livre,
    { id: CLE_DE_RACE, type: 'planDeBestiaire', label: 'Espèce de la fixture', omis: 'fixture', localisations: 'humanoide', source }]);
  poserLeDataset('species', (livre) => [...livre, {
    id: ESPECE, type: 'species', label: 'Espèce de la fixture', refChar: { id: CLE_DE_RACE }, refCareer: { id: COLONNE }, movement: 4,
    fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: CHAR, skills: [], talents: [], source, grantGroups: [],
  }]);
  poserLeDataset('creatures', (livre) => [...livre, {
    id: CREATURE, type: 'creatures', label: 'Créature de la fixture', source, titre: null, folder: null,
    char: { M: 4, ...CHAR, B: 20 }, traits: [{ id: ARME, value: 9 }], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: ESPECE },
  }]);
  /** Un allié faible, en statbloc d'auteur, du camp du groupe : il voit pour lui. */
  const ALLIE: Adversaire = {
    statblock: { type: 'statblock', label: 'Allié de la fixture', char: { M: 4, ...CHAR, 'capacite-de-combat': 20, endurance: 20, B: 6 }, traits: [{ id: ARME, value: 4 }] },
    camp: 'groupe',
  };

  it('le camp allié vaincu, sans groupe : chaque combattant des deux camps rendu, les ennemis debout avec leurs Blessures, tels que le jeu les montre au dernier pas', () => {
    const issue = combattre(5, [], [{ creature: { id: CREATURE } }, { creature: { id: CREATURE } }, ALLIE]);
    expect(issue.issue).toBe('defaite');
    const etat = (camp: Combatant['camp']) => issue.combattants.filter((c) => c.camp === camp).map((c) => [c.wounds.current, c.wounds.max, !!c.dead || !!c.outOfRencontre]);
    expect([etat('ennemis'), etat('groupe')], 'l’état des deux camps à la fin de la bataille').toEqual([[[14, 20, false], [20, 20, false]], [[0, 6, false]]]);
    const parId = <T extends { id: string }>(l: readonly T[]) => [...l].sort((a, b) => a.id.localeCompare(b.id));
    expect(parId(issue.combattants).map((c) => [c.id, c.wounds.current, c.wounds.max, !!c.outOfRencontre]), 'le compte rendu s’écarte de l’état du jeu au dernier pas')
      .toEqual(parId(issue.pas[issue.pas.length - 1].plateau).map((c) => [c.id, ...c.pb, c.sorti]));
  });
});

describe('bilanDesCombats', () => {
  it('compte les issues, et par camp les engagés, ceux hors de combat vivants, les morts et les fuites, sans les créatures invoquées, sommés sur les combats (#6546)', () => {
    const issueDe = (issue: IssueDuCombat['issue'], combattants: Combatant[]): IssueDuCombat =>
      ({ issue, issues: null, bilan: [], pas: [], groupe: [], auSol: [], morts: [], destinDepense: {}, sorties: {}, combattants, journal: [], faits: [] });
    const debout = (camp: Combatant['camp']) => combattantDeTest({ camp });
    const mort = (camp: Combatant['camp']) => combattantDeTest({ camp, dead: true });
    const sorti = (camp: Combatant['camp']) => combattantDeTest({ camp, outOfRencontre: true });
    const bilan = bilanDesCombats([
      issueDe('victoire', [debout('groupe'), sorti('groupe'), mort('ennemis'), sorti('ennemis')]),
      issueDe('defaite', [mort('groupe'), debout('ennemis'), combattantDeTest({ camp: 'ennemis', outOfRencontre: true, exitReason: 'fuite' }), combattantDeTest({ camp: 'ennemis', summon: { byId: 'x' } })]),
      issueDe('impasse', [debout('groupe'), debout('ennemis'), debout('neutre')]),
    ]);
    expect(bilan).toEqual({
      combats: 3, victoires: 1, defaites: 1, impasses: 1,
      parCamp: { groupe: { engages: 4, horsDeCombat: 1, morts: 1, fuites: 0 }, ennemis: { engages: 5, horsDeCombat: 1, morts: 1, fuites: 1 }, neutre: { engages: 1, horsDeCombat: 0, morts: 0, fuites: 0 } },
    });
  });
});
