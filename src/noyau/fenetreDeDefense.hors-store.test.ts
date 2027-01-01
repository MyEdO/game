/**
 * LA RÉACTION DE LA FENÊTRE DE DÉFENSE (#3059, J5) : chaque mode offert annonce la cible du jet que le flux jette une
 * fois ce mode réglé (`jetRegler('cascade', 'reaction', m)`), Rapide (LDB 62 l.296-300) et substitution sociale
 * (LDB 09 l.207, l.287) compris. Après le dé, la fenêtre ne porte plus la réaction : la ligne est `defenderDetail`.
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { initialNet } from './etat';
import { type BattleState } from './etatDeBataille';
import { openAttackCascade } from './combat/attaque';
import { seedBattleRng } from './battleRng';
import { fenetreDeDefense } from './fenetreDeDefense';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { ModeDeDefenseArmee } from '../engine/modeDeCombat';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense, lancerLaDefense, reglerLaReaction } from './defenseReactive.testkit';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';

const CATALOGUE = catalogueDeTest(livreDe(catalogueDuBanc()));
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CATALOGUE }); });
const g = () => banc.getState();

const chars = { 'capacite-de-combat': 45, 'capacite-de-tir': 50, force: 35, endurance: 35, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 40 };
const mk = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }, weapons: Weapon[], over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, camp, characteristics: { ...chars }, conditions: [], engagedWith: [], skills: [], talents: [],
     weapons, advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(18),
     armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, ...over }) as unknown as Combatant);
const epee: Weapon = { name: 'Épée', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, uid: 'ep', qualities: [] } as unknown as Weapon;
const rapiere: Weapon = { name: 'Rapière', label: 'Rapière', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, uid: 'ra', qualities: [{ id: 'rapide' }] } as unknown as Weapon;

/** La bataille de `ennemi`, dont c'est le tour, contre `heros`. */
function poserLaBataille(ennemi: Combatant, heros: Combatant): void {
  const battle = {
    combatants: [ennemi, heros], order: [ennemi.id, heros.id], baseOrder: [ennemi.id, heros.id],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: testScene(), pendingCascade: null, net: { ...initialNet(), mode: 'local', mySeat: 0, gmSeat: 0, ownership: {} } });
}

/** Fixture « la Rapière contre l'Intimidateur » : l'ennemi frappe d'une arme Rapide le héros qui pare à l'Épée, et
 *  l'ennemi a Peur du héros, qui possède Intimidation : la Parade, l'Esquive et la réaction sociale s'offrent. */
function ouvrirLaDefense(): void {
  seedBattleRng(7);
  const ennemi = mk('e', 'ennemis', { x: 1, y: 0 }, [rapiere], { psychState: [{ type: 'peur', sourceId: 'h', calmeDR: 0 }] } as Partial<Combatant>);
  const heros = mk('h', 'groupe', { x: 0, y: 0 }, [epee], { skills: [{ id: 'intimidation', advances: 15, characteristic: 'force' }] } as Partial<Combatant>);
  poserLaBataille(ennemi, heros);
  openAttackCascade(g, banc.setState, { attackerId: ennemi.id, targetId: heros.id, location: null, result: null, weaponUid: 'ra' }, fixtureText('Attaque'), 'action/attaquer');
  lancerLAttaque(g());
  g().jetValider('cascade');
}

describe('fenêtre de Défense — la cible de chaque réaction est celle du jet', () => {
  it('Parade (Rapide), Esquive et réaction sociale : la cible annoncée = `defenderDetail.target` après le dé', () => {
    ouvrirLaDefense();
    const { pendingCascade } = g();
    expect(defenseEnCours(g()), 'chemin : la Défense du héros s’ouvre').toBeTruthy();
    const offertes = fenetreDeDefense(g())!.reaction!.options.flatMap((o) => o.valeur ?? []);
    expect(offertes, 'fixture : les quatre réactions s’offrent').toEqual(['parade', 'esquive', 'substituee:charme', 'substituee:intimidation']);
    for (const mode of offertes) {
      banc.setState({ pendingCascade });
      const annoncee = fenetreDeDefense(g())!.reaction!.options.find((o) => o.valeur === mode)!.cible;
      reglerLaReaction(g, mode);
      const vue = fenetreDeDefense(g())!;
      if (mode === 'parade') expect(vue.jet!.mods.map((m) => m.label), 'fixture : la Parade contre une arme Rapide porte son malus').toContain('Rapide');
      expect(vue.jet!.target, `${mode} : la ligne de la fenêtre et l’option disent la même cible`).toBe(annoncee);
      lancerLaDefense(g);
      expect(defenseEnCours(g())!.result!.defenderDetail!.target, `${mode} : la cible annoncée est celle jetée`).toBe(annoncee);
      expect(fenetreDeDefense(g())!.reaction, `${mode} : après le dé, la réaction ne se règle plus`).toBeNull();
      expect(fenetreDeDefense(g())!.jet, `${mode} : après le dé, la ligne est \`defenderDetail\``).toBeNull();
    }
  });
});

it('annonce la réaction sociale choisie sous le même catalogue que ses options', () => {
  ouvrirLaDefense();
  g().jetRegler('cascade', 'reaction', 'substituee:intimidation', idDeLaDefense(g()));
  const etat = g();
  const autre = catalogueDeTest({
    ...livreDe(CATALOGUE),
    'skills.json': collectionDuCatalogue('skills', CATALOGUE).map((skill) =>
      skill.id === 'intimidation' ? { ...skill, label: 'Menace du témoin' } : skill),
  });
  const lire = (catalogue: typeof autre) => fenetreDeDefense({ ...etat, catalogue });
  const privee = lire(autre);
  expect(privee?.test).toBe('Menace du témoin');
  expect(privee?.reaction?.options).toContainEqual(expect.objectContaining({ valeur: 'substituee:intimidation', libelle: 'Menace du témoin' }));
  expect(lire(CATALOGUE)?.test).toBe('Intimidation');
  expect(lire(autre)?.test).toBe(privee?.test);
});

it.each<[string, Catalogue, ModeDeDefenseArmee, { genre: string; unite?: string; n?: number }]>([
  ['au cœur 4e, l’Esquive gagnée donne l’Avantage', CATALOGUE, 'esquive', { genre: 'rateEtAvantage', unite: 'avantage', n: 1 }],
  ['au cœur 5e, la Parade gagnée donne le Momentum', catalogueDuJeu5e(), 'parade', { genre: 'rateEtAvantage', unite: 'momentum', n: 1 }],
  ['au cœur 5e, l’Esquive gagnée ne donne rien', catalogueDuJeu5e(), 'esquive', { genre: 'manque' }],
])('l’issue du coup manqué dit le gain du défenseur d’après ses faits, %s (LDB 13 l.123 ; CRB 037 l.11)', (_nom, catalogue, mode, attendue) => {
  banc.recomposer(catalogue);
  seedBattleRng(7);
  const ennemi = mk('e', 'ennemis', { x: 1, y: 0 }, [epee]);
  const heros = mk('h', 'groupe', { x: 0, y: 0 }, [epee]);
  poserLaBataille(ennemi, heros);
  openAttackCascade(g, banc.setState, { attackerId: ennemi.id, targetId: heros.id, location: null, result: null, weaponUid: 'ep' }, fixtureText('Attaque'), 'action/attaquer');
  lancerLAttaque(g());
  g().jetImposerLeResultat('cascade', 80, idDeLAttaque(g()));
  g().jetValider('cascade');
  g().jetRegler('cascade', 'reaction', mode, idDeLaDefense(g()));
  g().jetLancer('cascade', idDeLaDefense(g()));
  g().jetImposerLeResultat('cascade', 10, idDeLaDefense(g()));
  expect(fenetreDeDefense(g())!.issue!.coup.issue).toEqual({ ...attendue, attaquant: 'e', cible: 'h' });
});

it.each<[string, ModeDeDefenseArmee, boolean, number, number, string, string]>([
  ['Localisation absente, Parade perdue', 'parade', true, 40, 93, 'localisationAbsente', 'attaque'],
  ['Localisation absente, Esquive perdue', 'esquive', true, 40, 93, 'localisationAbsente', 'attaque'],
  ['statu quo', 'parade', false, 40, 40, 'echangeNeutre', 'attaque'],
  ['Parade gagnée', 'parade', false, 80, 10, 'rateEtAvantage', 'parade'],
  ['Esquive gagnée', 'esquive', false, 80, 10, 'rateEtAvantage', 'esquive'],
])('le genre de l’issue ne dit la défense que si elle l’emporte : %s (LDB 12 l.160 ; EERC 030 l.39)', (_nom, mode, coupe, attaque, defense, issue, genre) => {
  seedBattleRng(7);
  const ennemi = mk('e', 'ennemis', { x: 1, y: 0 }, [epee]);
  const heros = mk('h', 'groupe', { x: 0, y: 0 }, [epee], coupe ? { traits: [{ id: 'coupee-en-deux' }] } as Partial<Combatant> : {});
  poserLaBataille(ennemi, heros);
  openAttackCascade(g, banc.setState, { attackerId: ennemi.id, targetId: heros.id, location: null, result: null, weaponUid: 'ep' }, fixtureText('Attaque'), 'action/attaquer');
  lancerLAttaque(g());
  g().jetImposerLeResultat('cascade', attaque, idDeLAttaque(g()));
  g().jetValider('cascade');
  g().jetRegler('cascade', 'reaction', mode, idDeLaDefense(g()));
  g().jetLancer('cascade', idDeLaDefense(g()));
  g().jetImposerLeResultat('cascade', defense, idDeLaDefense(g()));
  const vue = fenetreDeDefense(g())!.issue!;
  expect([vue.coup.issue.genre, vue.genre]).toEqual([issue, genre]);
});
