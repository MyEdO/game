/** La fouille, le butin, les gestes authorés et le don d'objet au banc du noyau. */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { resetFields } from './stateFields';
import type { BattleState } from './etatDeBataille';
import { effetDArgentDuGroupe, flowFromEffects } from './monde/flow';
import { flowEffects } from '../engine/flowCore';
import { createHero } from '../engine/character';
import { type ActionAuthoree } from './monde/scene';
import { actionsDe, cleActionJouee } from './monde/usable';
import type { Combatant, ItemInstance } from '../engine/types';
import { campaignStart } from '../engine/clock';
import { TIME_COST } from '../engine/timeCost';
import { toBrass } from '../engine/money';
import { partyMoneyTotal } from './bourseFlow';
import { ensureBourse, bourseInstanceOf, bourseOf } from '../engine/bourse';
import { entityPickables } from './effets/butin';
import { applyEffects, applyEffectsLoot } from './effets/effets';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { faitsDe } from '../engine/faits';
import { poserLeGroupe } from './marcheDuGroupe';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { etapeDuGenre } from './cargaison.testkit';
import { banc, jeterLEvaluation, poserLeBancDeJeu } from './boucleDeJeu.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

poserLeBancDeJeu();

describe('Fouille / butin par objet cherchable (store)', () => {
  const looter = (): Combatant => combattantDeTest({ id: 'a', label: 'A', camp: 'groupe', xp: 0, wounds: blessuresDeBase(12), conditions: [] });

  it('fouiller un prop interactif applique les Effets, laisse le corps en place, et ne se refait pas', () => {
    const scene = emptyScene('scene-test', 6, 6);
    scene.id = 'fouille-scene';
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    scene.entities.push({
      id: 'cadavre',
      kind: 'prop',
      pos: { x: 1, y: 0 },
      label: 'Cadavre du cocher',
      usable: {
        actions: [{
          id: 'fouiller',
          unique: true,
          flow: flowFromEffects([
            effetDArgentDuGroupe({ gold: 2 }),
            { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 10 }] },
          ]),
        }],
      },
    });
    banc.setState({ party: [looter()] });
    banc.getState().lancerLaScene(scene);
    banc.setState({ partyPos: { x: 0, y: 0 } });

    banc.getState().interagirAvecLEntite('cadavre');
    let st = banc.getState();
    expect(partyMoneyTotal(banc.getState).gold).toBe(2);
    expect(st.party[0].xp).toBe(10);
    expect(st.scene!.entities.find((e) => e.id === 'cadavre')).toBeTruthy(); // le corps RESTE

    // Re-fouille : aucun double octroi
    banc.getState().interagirAvecLEntite('cadavre');
    st = banc.getState();
    expect(partyMoneyTotal(banc.getState).gold).toBe(2);
    expect(st.party[0].xp).toBe(10);
  });

  it('l’argent d’une fouille passe par l’op `money` au groupe : par tête dans les bourses, un fait d’argent par héros au journal (#5223)', () => {
    const scene = emptyScene('scene-test', 6, 6);
    scene.id = 'fouille-argent';
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    scene.entities.push({ id: 'bourse', kind: 'prop', pos: { x: 1, y: 0 }, label: 'Bourse oubliée',
      usable: { actions: [{ id: 'fouiller', unique: true, flow: flowFromEffects([effetDArgentDuGroupe({ gold: 3 })]) }] } });
    banc.setState({ party: [looter(), combattantDeTest({ id: 'b', label: 'B', camp: 'groupe', xp: 0, wounds: blessuresDeBase(12), conditions: [] })] });
    banc.getState().lancerLaScene(scene);
    banc.setState({ partyPos: { x: 0, y: 0 }, journal: [] });

    banc.getState().interagirAvecLEntite('bourse');
    const st = banc.getState();
    expect(st.party.map((h) => toBrass(bourseOf(h)))).toEqual([360, 360]);
    expect(faitsDe(st.journal).flatMap((f) => (f.genre === 'argent' ? [{ cible: f.cible, valeur: f.valeur }] : [])))
      .toEqual([{ cible: 'a', valeur: 360 }, { cible: 'b', valeur: 360 }]);
  });

  it('PERTE scriptée : l’enveloppe `montant` transporte le NÉGATIF jusqu’à `drainGroup` — glouton PLAFONNÉ, aucun clamp de l’enveloppe', () => {
    const paye = ensureBourse(combattantDeTest({ id: 'a', label: 'A', xp: 0, wounds: blessuresDeBase(12), conditions: [] }), idsDeTest);
    bourseInstanceOf(paye)!.money = { gold: 1, silver: 0, brass: 0 };
    banc.setState({ party: [paye] });

    // Sacrifice d'auteur PLUS GRAND que la bourse (patron « Le Loup et la Saumure », gold: -20) :
    // la perte n'est ni ignorée (tout-ou-rien) ni bornée à zéro par l'enveloppe — elle vide la bourse.
    applyEffects(banc.getState, banc.setState, [effetDArgentDuGroupe({ gold: -3 })]);
    expect(partyMoneyTotal(banc.getState)).toEqual({ gold: 0, silver: 0, brass: 0 });

    // Et une perte COUVERTE ne prend que son dû : le signe traverse l'enveloppe à l'unité près.
    bourseInstanceOf(banc.getState().party[0])!.money = { gold: 2, silver: 0, brass: 0 };
    applyEffects(banc.getState, banc.setState, [effetDArgentDuGroupe({ silver: -5 })]);
    expect(partyMoneyTotal(banc.getState)).toEqual({ gold: 1, silver: 15, brass: 0 });
  });

  it('prop consommable (butin) : fenêtre de loot (attribution + restes au 1er héros) + disparition (consume)', () => {
    const scene = emptyScene('scene-test', 6, 6);
    scene.id = 'loot-scene';
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    scene.entities.push({ id: 'coffre', kind: 'prop', pos: { x: 1, y: 0 }, label: 'Coffre', usable: { actions: [{ id: 'fouiller', consume: true, flow: flowFromEffects([{ type: 'giveTrapping', custom: 'Fiole' }, { type: 'giveTrapping', custom: 'Lettre' }]) }] } });
    banc.setState({ party: [looter()] });
    banc.getState().lancerLaScene(scene);
    banc.setState({ partyPos: { x: 0, y: 0 } });

    banc.getState().interagirAvecLEntite('coffre');
    let st = banc.getState();
    // Le butin N'EST PAS donné en silence au 1er héros : il s'ouvre en fenêtre d'attribution.
    expect(st.party[0].items ?? []).toEqual([]);
    expect(st.pendingLoot?.title).toBe('Coffre');
    expect(st.pendingLoot?.gear.map((g) => g.label)).toEqual(['Fiole', 'Lettre']);
    expect(st.scene!.entities.find((e) => e.id === 'coffre')).toBeUndefined(); // ramassé → disparaît

    banc.getState().fenetreChoisir('butin', 'ligne', banc.getState().pendingLoot!.gear[0].uid, 'a'); // attribution explicite par portrait
    st = banc.getState();
    expect((st.party[0].items ?? []).map((i) => i.label)).toEqual(['Fiole']);
    expect(st.pendingLoot?.gear.map((g) => g.label)).toEqual(['Lettre']);

    banc.getState().fenetreFermer('butin'); // la sortie du butin : le non-attribué va au 1er héros, comme à la victoire
    st = banc.getState();
    expect((st.party[0].items ?? []).map((i) => i.label)).toEqual(expect.arrayContaining(['Fiole', 'Lettre']));
    expect(st.pendingLoot).toBeNull();
  });

  it('Effet giveTrapping : crée un VRAI objet à stats sur le héros (non équipé, depuis trappings.json)', () => {
    const heroWithBag = (): Combatant =>
      combattantDeTest({
        id: 'a',
        label: 'A',
        camp: 'groupe',
        characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
        wounds: blessuresDeBase(12),
        advantage: elanFixe(0),
        conditions: [],
        weapons: [],
        armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
        items: [],
        skills: [],
        talents: [],
        movement: 4,
      });
    const scene = emptyScene('scene-test', 6, 6);
    scene.id = 'gt-scene';
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    scene.entities.push({
      id: 'cadavre',
      kind: 'prop',
      pos: { x: 1, y: 0 },
      label: 'Cadavre du cocher',
      usable: { actions: [{ id: 'fouiller', unique: true, flow: flowFromEffects([{ type: 'giveTrapping', objet: { id: 'dague' } }]) }] },
    });
    banc.setState({ party: [heroWithBag()] });
    banc.getState().lancerLaScene(scene);
    banc.setState({ partyPos: { x: 0, y: 0 } });

    banc.getState().interagirAvecLEntite('cadavre');
    expect(banc.getState().pendingLoot?.gear.map((g) => g.label)).toEqual(['Dague']); // fenêtre d'abord
    banc.getState().fenetreFermer('butin'); // non attribué → 1er héros
    const hero = banc.getState().party[0];
    const dague = (hero.items ?? []).find((i) => i.label === 'Dague');
    expect(dague).toBeTruthy();
    expect(dague!.kind).toBe('melee'); // objet à stats, pas un simple nom
    expect(dague!.equipped).toBe(false); // ramassé, à équiper soi-même
  });

  it('#800 — une entité posée à même (x,y) mais sur un AUTRE étage (z) n’est pas interactible', () => {
    const scene = emptyScene('scene-test', 6, 6);
    scene.id = 'z-blind-scene';
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    scene.entities.push({
      id: 'cadavre',
      kind: 'prop',
      pos: { x: 0, y: 0 },
      z: 0,
      label: 'Cadavre au rez',
      usable: { actions: [{ id: 'fouiller', unique: true, flow: flowFromEffects([effetDArgentDuGroupe({ gold: 5 })]) }] },
    });
    banc.setState({ party: [looter()] });
    banc.getState().lancerLaScene(scene);
    banc.setState({ partyPos: { x: 0, y: 0, z: 1 } }); // groupe à l'étage 1, entité au rez (même x,y)

    banc.getState().interagirAvecLEntite('cadavre');
    expect(partyMoneyTotal(banc.getState).gold).toBe(0); // pas de fouille à travers le plancher

    banc.setState({ partyPos: { x: 0, y: 0, z: 0 } }); // même étage → interaction permise
    banc.getState().interagirAvecLEntite('cadavre');
    expect(partyMoneyTotal(banc.getState).gold).toBe(5);
  });
});

/**
 * L'EXÉCUTEUR UNIQUE des gestes d'exploration (#1687) : `actionsDe` DIT ce qui est offert,
 * `jouerAction` le JOUE — et `interagirAvecLEntite` n'est que « joue l'UNIQUE offre ». Les scènes sont
 * FABRIQUÉES ici : aucune scène de campagne n'est prise pour fixture.
 */
describe('jouerAction — l’exécuteur unique des gestes authorés', () => {
  const looter = (): Combatant => combattantDeTest({ id: 'a', label: 'A', xp: 0, wounds: blessuresDeBase(12), conditions: [] });

  /** Décor à N actions authorées, posé adjacent au groupe. */
  function poser(actions: ActionAuthoree[]) {
    const scene = emptyScene('scene-test', 6, 6);
    scene.id = 'gestes-scene';
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    scene.entities.push({ id: 'coffre', kind: 'prop', pos: { x: 1, y: 0 }, label: 'Coffre', usable: { actions } });
    banc.setState({ party: [looter()] });
    banc.getState().lancerLaScene(scene);
    banc.setState({ partyPos: { x: 0, y: 0 } });
  }

  const or = () => partyMoneyTotal(banc.getState).gold;
  const don = (gold: number) => flowFromEffects([effetDArgentDuGroupe({ gold })]);

  it('joue le Flow de l’action NOMMÉE — et elle seule, parmi celles que le décor offre', () => {
    poser([{ id: 'fouiller', flow: don(2) }, { id: 'ouvrir', flow: don(5) }]);
    banc.getState().jouerAction('coffre', 'ouvrir');
    expect(or()).toBe(5);
  });

  it('`unique` : le drapeau est posé et l’action QUITTE l’offre — rejouée, elle ne donne plus rien', () => {
    poser([{ id: 'fouiller', flow: don(2), unique: true }]);
    banc.getState().jouerAction('coffre', 'fouiller');
    expect(or()).toBe(2);
    expect(banc.getState().flags[cleActionJouee('coffre', 'fouiller')]).toBe(true);
    const scene = banc.getState().scene!;
    const coffre = scene.entities.find((e) => e.id === 'coffre')!;
    expect(actionsDe(scene, coffre, banc.getState())).toEqual([]);
    banc.getState().jouerAction('coffre', 'fouiller');
    expect(or(), 'une action épuisée ne se rejoue pas').toBe(2);
  });

  it('SANS `unique`, l’action reste offerte : le geste est REJOUABLE (capacité neuve du lot)', () => {
    poser([{ id: 'tirer-le-levier', flow: don(1) }]);
    banc.getState().jouerAction('coffre', 'tirer-le-levier');
    banc.getState().fenetreFermer('butin');
    banc.getState().jouerAction('coffre', 'tirer-le-levier');
    expect(or()).toBe(2);
  });

  it('`consume` : l’entité est RETIRÉE de la scène après le geste', () => {
    poser([{ id: 'ramasser', flow: don(3), consume: true }]);
    banc.getState().jouerAction('coffre', 'ramasser');
    expect(or()).toBe(3);
    expect(banc.getState().scene!.entities.find((e) => e.id === 'coffre')).toBeUndefined();
  });

  it('interagirAvecLEntite : UNE offre → jouée ; N offres → rien n’est joué (le panneau borné les sert)', () => {
    poser([{ id: 'fouiller', flow: don(2), unique: true }]);
    banc.getState().interagirAvecLEntite('coffre');
    expect(or(), 'une seule offre : le clic la joue').toBe(2);

    poser([{ id: 'fouiller', flow: don(2) }, { id: 'ouvrir', flow: don(5) }]);
    const avant = banc.getState().journal.length;
    banc.getState().interagirAvecLEntite('coffre');
    expect(or(), 'plusieurs gestes : le raccourci ne choisit pas à la place du joueur').toBe(0);
    // Et il ne le DIT pas non plus : la pastille de l'entité porte les N gestes, son panneau
    // « Que faire ? » les sert. Un journal ici serait un message que personne ne lit.
    expect(banc.getState().journal.length, 'aucune ligne de journal').toBe(avant);
  });

  it('le coût de temps est une DONNÉE d’auteur : `temps.minutes` avance l’horloge d’autant, absent = TIME_COST.search', () => {
    poser([{ id: 'ouvrir', flow: don(1), temps: { minutes: 5 } }, { id: 'fouiller', flow: don(1) }]);
    banc.setState({ gameTime: campaignStart() });
    banc.getState().jouerAction('coffre', 'ouvrir');
    expect(banc.getState().gameTime, '`temps: { minutes: 5 }` — pas les 10 de la fouille').toBe(campaignStart() + 5);

    banc.getState().fenetreFermer('butin');
    banc.setState({ gameTime: campaignStart() });
    banc.getState().jouerAction('coffre', 'fouiller');
    expect(banc.getState().gameTime, 'sans `temps` : le défaut').toBe(campaignStart() + TIME_COST.search);
  });

  it('le journal NOMME le geste joué (et non « Vous fouillez » pour toute action)', () => {
    poser([{ id: 'ouvrir', label: 'Ouvrir', flow: don(1) }]);
    banc.getState().jouerAction('coffre', 'ouvrir');
    expect(banc.getState().journal).toContainEqual({ sorte: 'geste', acteur: null, geste: { verbe: 'accepterLOffre', offre: 'Ouvrir', lieu: 'Coffre' } });
  });

  /**
   * PORTÉE de l'exécuteur (#1687) : `jouerAction` recalcule l'offre sur l'état courant, il doit aussi
   * recalculer la PORTÉE (`exploreNav.aPorteeDe`, étage compris) — sinon un ordre arrivé de loin (coop,
   * clic en retard, marche interrompue) joue le geste à travers le plancher, alors que la pastille et
   * le clic, eux, l'avaient déjà refusé. La forme 8-adjacente DANS LE PLAN est la seule qu'une portée
   * z-aveugle servirait.
   */
  it('PORTÉE : un ordre venu d’un AUTRE étage ne joue rien — de plain-pied, le même ordre joue', () => {
    poser([{ id: 'fouiller', flow: don(2), unique: true }]);
    const scene = banc.getState().scene!;
    // adjacent dans le plan, un plancher entre les deux
    banc.setState({ scene: { ...scene, entities: scene.entities.map((e) => (e.id === 'coffre' ? { ...e, z: 1 } : e)) }, journal: [] });
    banc.getState().jouerAction('coffre', 'fouiller');
    expect(or(), 'aucun butin : le geste n’a pas été joué').toBe(0);
    expect([banc.getState().journal, banc.getState().refus?.raison], 'le refus est dit, et lui seul').toEqual([[], { motif: 'actionHorsDePortee', action: 'Fouiller' }]);
    expect(banc.getState().flags[cleActionJouee('coffre', 'fouiller')], 'ni drapeau d’épuisement').toBeUndefined();

    // TÉMOIN — le MÊME ordre, le décor ramené de plain-pied : rien d'autre n'a changé.
    const plainPied = scene.entities.find((e) => e.id === 'coffre')!;
    const etage = banc.getState().scene!;
    banc.setState({ scene: { ...etage, entities: etage.entities.map((e) => (e.id === 'coffre' ? plainPied : e)) } });
    banc.getState().jouerAction('coffre', 'fouiller');
    expect(or(), 'de plain-pied, la portée est celle de toujours').toBe(2);
  });
});

describe('Déplacement-puis-fouille (move-to-interact, P5)', () => {
  const looter = (): Combatant => combattantDeTest({ id: 'a', label: 'A', xp: 0, wounds: blessuresDeBase(12), conditions: [] });

  function armedScene() {
    const scene = emptyScene('scene-test', 8, 8);
    scene.id = 'mti-scene';
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    scene.entities.push({ id: 'cadavre', kind: 'prop', pos: { x: 5, y: 0 }, label: 'Cadavre', usable: { actions: [{ id: 'fouiller', unique: true, flow: flowFromEffects([effetDArgentDuGroupe({ gold: 3 })]) }] } });
    banc.setState({ party: [looter()] });
    banc.getState().lancerLaScene(scene);
    banc.setState({ partyPos: { x: 0, y: 0 } });
  }

  it('deplacerLeGroupe arrivant SUR la case d’arrivée armée déclenche la fouille et purge pendingInteract', () => {
    armedScene();
    banc.getState().poserLInteraction({ id: 'cadavre', at: { x: 4, y: 0 } });
    poserLeGroupe(banc.getState, banc.setState, { x: 1, y: 0 }); // encore loin → pas de fouille
    expect(banc.getState().pendingInteract).toMatchObject({ id: 'cadavre' });
    expect(partyMoneyTotal(banc.getState).gold).toBe(0);

    poserLeGroupe(banc.getState, banc.setState, { x: 4, y: 0 }); // case d'arrivée du plan → fouille auto
    expect(banc.getState().pendingInteract).toBeNull();
    expect(partyMoneyTotal(banc.getState).gold).toBe(3);
  });

  it('une adjacence CROISÉE en chemin n’ouvre pas l’interaction : seule la case d’arrivée armée le fait', () => {
    armedScene();
    // Plan : rejoindre (4,1) — (4,0), croisée en route, est adjacente au cadavre SANS être l'arrivée.
    banc.getState().poserLInteraction({ id: 'cadavre', at: { x: 4, y: 1 } });
    poserLeGroupe(banc.getState, banc.setState, { x: 4, y: 0 });
    expect(banc.getState().pendingInteract, 'le pending survit au passage').toMatchObject({ id: 'cadavre' });
    expect(partyMoneyTotal(banc.getState).gold, 'rien n’a été fouillé en passant').toBe(0);

    poserLeGroupe(banc.getState, banc.setState, { x: 4, y: 1 });
    expect(banc.getState().pendingInteract).toBeNull();
    expect(partyMoneyTotal(banc.getState).gold).toBe(3);
  });

  /** RÉSERVE de la revue (#1443, round 3) : un déplacement-puis-interaction armé n'a plus de sens
   *  quand un combat s'ouvre — le pending appartient au cadre `combatStart` (`noyau/stateFields`),
   *  comme ses voisins de recharge, de désengagement ou d'empoignade. */
  it('un pending armé ne survit pas à l’ouverture d’un combat', () => {
    armedScene();
    banc.getState().poserLInteraction({ id: 'cadavre', at: { x: 4, y: 0 } });
    expect(resetFields('combatStart'), 'le cadre PURGE ce champ').toHaveProperty('pendingInteract', null);
    banc.setState({ ...resetFields('combatStart') }); // ce que `lancerLeCombat` applique
    expect(banc.getState().pendingInteract).toBeNull();
    poserLeGroupe(banc.getState, banc.setState, { x: 4, y: 0 }); // la case armée : plus rien ne s'y déclenche
    expect(partyMoneyTotal(banc.getState).gold).toBe(0);
  });

  it('annulation : poserLInteraction(null) empêche la fouille à l’arrivée (clic ailleurs)', () => {
    armedScene();
    banc.getState().poserLInteraction({ id: 'cadavre', at: { x: 4, y: 0 } });
    banc.getState().poserLInteraction(null);
    poserLeGroupe(banc.getState, banc.setState, { x: 4, y: 0 });
    expect(partyMoneyTotal(banc.getState).gold).toBe(0);
  });
});

describe('Fenêtre de loot (pendingLoot) — capture, attribution, révélation', () => {
  const looter = (over: Partial<Combatant> = {}): Combatant =>
    combattantDeTest({ id: 'a', label: 'A', camp: 'groupe', xp: 0, wounds: blessuresDeBase(12), conditions: [],
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 40, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 },
      weapons: [], items: [], skills: [{ id: 'evaluation', characteristic: 'intelligence', advances: 5 }], talents: [], movement: 4, ...over });

  function lootScene() {
    const scene = emptyScene('scene-test', 8, 8);
    scene.id = 'pl-scene';
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    scene.entities.push({
      id: 'coffre', kind: 'prop', pos: { x: 1, y: 0 }, label: 'Coffre de la garnison',
      usable: { actions: [{ id: 'fouiller', unique: true, flow: flowFromEffects([
        { type: 'journal', desc: 'Sous une fausse planche, la solde du mois.' },
        effetDArgentDuGroupe({ silver: 18 }),
        { type: 'giveTrapping', custom: 'Épée', qualities: ['de-plaies-atroces'], identified: false },
      ]) }] },
    });
    banc.setState({ party: [looter()] });
    banc.getState().lancerLaScene(scene);
    banc.setState({ partyPos: { x: 0, y: 0 } });
  }

  it('fouille avec butin : fenêtre titrée (texte + or + équipement), bourse créditée immédiatement', () => {
    lootScene();
    banc.getState().interagirAvecLEntite('coffre');
    const st = banc.getState();
    expect(st.pendingLoot?.title).toBe('Coffre de la garnison');
    expect(st.pendingLoot?.messages).toEqual(['Sous une fausse planche, la solde du mois.']);
    expect(st.pendingLoot?.gold).toEqual({ gold: 0, silver: 18, brass: 0 }); // affiché…
    expect(partyMoneyTotal(banc.getState).silver).toBe(18); // …ET déjà en bourse (l'argent est commun)
    expect(st.pendingLoot?.gear.map((g) => g.label)).toEqual(['Épée']);
    expect(st.pendingLoot?.gear[0].effect).toMatchObject({ qualities: ['de-plaies-atroces'], identified: false });
    // Aucun ÉQUIPEMENT donné en silence au héros 1 (l'Épée attend la fenêtre) ; seule la Bourse
    // d'argent est matérialisée sur lui, car la monnaie est portée par le héros (SOCLE POSSESSIONS §8).
    expect((st.party[0].items ?? []).filter((i) => i.trappingId !== 'bourse')).toEqual([]);
  });

  it('giveTrapping AVEC heroId (don d’auteur ciblé) : direct sur le héros, pas de fenêtre', () => {
    lootScene();
    applyEffectsLoot(banc.getState, banc.setState, [{ type: 'giveTrapping', objet: { id: 'dague' }, heroId: 'a' }], fixtureText('Test'));
    const st = banc.getState();
    expect(st.pendingLoot).toBeNull();
    expect((st.party[0].items ?? []).map((i) => i.label)).toEqual(['Dague']);
  });

  it('en combat : applyEffectsLoot passe en direct (pas de fenêtre — Ramasser/victoire ont leurs flux)', () => {
    lootScene();
    banc.setState({ battle: { combatants: banc.getState().party } as unknown as BattleState });
    applyEffectsLoot(banc.getState, banc.setState, [{ type: 'giveTrapping', objet: { id: 'dague' } }], fixtureText('Test'));
    expect(banc.getState().pendingLoot).toBeNull();
    expect((banc.getState().party[0].items ?? []).map((i) => i.label)).toEqual(['Dague']);
  });

  it('evaluerLObjet sur une ligne de butin (Évaluation) : sa magie reste tue, l’objet attribué arrive non identifié. LDB 59 l.41', () => {
    lootScene();
    banc.getState().interagirAvecLEntite('coffre');
    banc.getState().evaluerLObjet(banc.getState().pendingLoot!.gear[0].uid);
    expect(etapeDuGenre(banc.getState, 'marchand-evaluation')?.meta).toEqual({ aEvaluer: banc.getState().pendingLoot!.gear[0].uid, mode: 'evaluation' });
    jeterLEvaluation(10);
    const line = banc.getState().pendingLoot!.gear[0];
    expect(line.effect).toMatchObject({ identified: false, qualitesSues: [] });
    banc.getState().fenetreChoisir('butin', 'ligne', banc.getState().pendingLoot!.gear[0].uid, 'a');
    const it2 = banc.getState().party[0].items!.find((i) => i.label === 'Épée')!;
    expect([it2.identified, it2.qualities]).toEqual([false, [{ id: 'de-plaies-atroces', tue: true }]]);
  });

  it('Détection d’artefact (LDB 10 l.334) : un échec consomme la tentative de CE détecteur, le refus se dit', () => {
    lootScene();
    banc.setState({ party: [looter({ talents: [{ talentId: 'detection-d-artefact', times: 1 }] } as Partial<Combatant>)] });
    banc.getState().interagirAvecLEntite('coffre');
    const uid = banc.getState().pendingLoot!.gear[0].uid;
    banc.getState().evaluerLObjet(uid, 'detection');
    expect(etapeDuGenre(banc.getState, 'marchand-evaluation')?.meta).toEqual({ aEvaluer: uid, mode: 'detection' });
    jeterLEvaluation(95);
    const line = banc.getState().pendingLoot!.gear[0];
    expect([line.effect!.detectTriedBy, line.effect!.identified]).toEqual([['a'], false]);
    banc.getState().evaluerLObjet(uid, 'detection');
    expect(etapeDuGenre(banc.getState, 'marchand-evaluation')).toBeUndefined();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'detectionDejaTentee', objet: line.label });
  });

  it('Détection d’artefact (LDB 10 l.334) : un second détecteur tente le même artefact ; DR≥1 → identifié', () => {
    lootScene();
    const talent = { talents: [{ talentId: 'detection-d-artefact', times: 1 }] } as Partial<Combatant>;
    banc.setState({ party: [looter(talent), looter({ ...talent, id: 'b', label: 'B' } as Partial<Combatant>)] });
    banc.getState().interagirAvecLEntite('coffre');
    const uid = banc.getState().pendingLoot!.gear[0].uid;
    banc.getState().evaluerLObjet(uid, 'detection');
    const premier = etapeDuGenre(banc.getState, 'marchand-evaluation')!.actorId;
    jeterLEvaluation(95);
    banc.getState().evaluerLObjet(uid, 'detection');
    expect(etapeDuGenre(banc.getState, 'marchand-evaluation')!.actorId, 'le détecteur qui n’a pas tenté').not.toBe(premier);
    jeterLEvaluation(5);
    const line = banc.getState().pendingLoot!.gear[0];
    expect(line.effect!.magicKnown).toBe(true);
    expect(line.effect!.identified).toBeUndefined(); // tout révélé
    expect([...line.effect!.detectTriedBy!].sort()).toEqual(['a', 'b']);
  });

  it('Détection sur un objet NON magique : « aucune aura », tentative du détecteur consommée', () => {
    lootScene();
    banc.setState({ party: [looter({ talents: [{ talentId: 'detection-d-artefact', times: 1 }] } as Partial<Combatant>)] });
    applyEffectsLoot(banc.getState, banc.setState, [{ type: 'giveTrapping', objet: { id: 'dague' } }], fixtureText('Sac'));
    banc.getState().evaluerLObjet(banc.getState().pendingLoot!.gear[0].uid, 'detection');
    jeterLEvaluation(5);
    const line = banc.getState().pendingLoot!.gear[0];
    expect(line.effect!.detectTriedBy).toEqual(['a']);
    expect(line.effect!.magicKnown).toBeUndefined();
  });

  it('Évaluation du contenu du coffre : un échec à DR négatif ouvre un nouvel essai le lendemain avec le délai par défaut', () => {
    lootScene();
    banc.getState().interagirAvecLEntite('coffre');
    banc.getState().evaluerLObjet(banc.getState().pendingLoot!.gear[0].uid);
    jeterLEvaluation(99);
    expect(banc.getState().pendingLoot!.gear[0].effect!.appraiseTriedDay).toBeDefined();
    // Même jour : la re-tentative est refusée (pas de modale).
    banc.getState().evaluerLObjet(banc.getState().pendingLoot!.gear[0].uid);
    expect(etapeDuGenre(banc.getState, 'marchand-evaluation')).toBeUndefined();
    // Le lendemain : on peut retenter.
    banc.getState().avancerLeTemps(24 * 60);
    banc.getState().evaluerLObjet(banc.getState().pendingLoot!.gear[0].uid);
    expect(etapeDuGenre(banc.getState, 'marchand-evaluation')).toBeDefined();
  });

  it('fenêtres successives : le butin s’AJOUTE à la fenêtre ouverte (pas d’écrasement)', () => {
    lootScene();
    banc.getState().interagirAvecLEntite('coffre');
    applyEffectsLoot(banc.getState, banc.setState, [{ type: 'giveTrapping', objet: { id: 'dague' } }], fixtureText('Sac oublié'));
    const pl = banc.getState().pendingLoot!;
    expect(pl.title).toBe('Coffre de la garnison'); // la 1re fenêtre garde son titre
    expect(pl.gear.map((g) => g.label)).toEqual(['Épée', 'Dague']);
    expect(new Set(pl.gear.map((g) => g.uid)).size, 'chaque ligne a son uid, posé à sa création').toBe(2);
    banc.getState().fenetreChoisir('butin', 'ligne', pl.gear[1].uid, 'a');
    expect(banc.getState().pendingLoot!.gear.map((g) => g.label), 'la Dague seule part').toEqual(['Épée']);
    expect((banc.getState().party[0].items ?? []).filter((i) => i.trappingId !== 'bourse').map((i) => i.label)).toEqual(['Dague']);
  });
});

describe('Ramasser un objet au sol en combat (un à la fois, `ramassage` de `actions.json`)', () => {
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    poserLInventaire(hero, hero.items ?? []);
    hero.pos = { x: 0, y: 0 };
    const scene = emptyScene('scene-test', 8, 8);
    scene.id = 'pickup-scene';
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    scene.entities.push({
      id: 'corps', kind: 'prop', pos: { x: 1, y: 0 }, label: 'Cocher',
      usable: {
        actions: [{
          id: 'fouiller',
          unique: true,
          flow: flowFromEffects([
            { type: 'journal', desc: 'Son tromblon repose à côté.' }, // index 0 (non ramassable)
            { type: 'giveTrapping', objet: { id: 'dague' } }, // index 1
            { type: 'giveTrapping', objet: { id: 'tromblon' } }, // index 2
          ]),
        }],
      },
    });
    const bh: Combatant = JSON.parse(JSON.stringify(hero));
    const battle: BattleState = {
      combatants: [bh], order: [bh.id], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    };
    banc.setState({ party: [hero], scene, mode: 'battle', battle, flags: {} });
    return bh;
  }

  it('ramasse UN objet : il arrive dans l’inventaire (battle + party), consomme l’Action, retire du pool', () => {
    const bh = setup();
    banc.getState().ramasserLObjet('corps', 'fouiller:eff:2'); // index 2 = Tromblon
    const st = banc.getState();
    const bH = st.battle!.combatants.find((c) => c.id === bh.id)!;
    expect((bH.items ?? []).some((i) => i.label === 'Tromblon')).toBe(true); // utilisable ce combat
    expect((st.party[0].items ?? []).some((i) => i.label === 'Tromblon')).toBe(true); // persiste
    expect((bH.items ?? []).filter((i) => i.label === 'Tromblon').length).toBe(1); // un SEUL objet ramassé
    expect(st.battle!.acted).toBe(true); // coûte l'Action
    // Le DOCUMENT de scène est intact — c'est de la donnée d'auteur ; ce qui a changé, c'est l'ÉTAT de
    // la partie : le drapeau de la feuille prise, que le pool comme la fouille en exploration lisent.
    const corps = st.scene!.entities.find((e) => e.id === 'corps')!;
    const feuilles = flowEffects(corps.usable!.actions![0].flow);
    expect(feuilles.some((e) => e.type === 'giveTrapping' && e.objet?.id === 'tromblon')).toBe(true);
    expect(feuilles.some((e) => e.type === 'giveTrapping' && e.objet?.id === 'dague')).toBe(true);
    expect(entityPickables(st.scene, corps, st.flags, objetDuNarratif(st.campaignNarratif), st.objetsAuSol).map((p) => p.key)).toEqual(['fouiller:eff:1']);
  });

  it('la feuille d’argent (op `money` au groupe) se ramasse sous « Argent » : la bourse du groupe la reçoit (#5223)', () => {
    setup();
    const fouille = flowFromEffects([{ type: 'journal', desc: 'Quelques pièces.' }, effetDArgentDuGroupe({ silver: 7 })]);
    banc.setState((st) => ({ scene: { ...st.scene!, entities: st.scene!.entities.map((e) => (e.id === 'corps'
      ? { ...e, usable: { actions: [{ id: 'fouiller', unique: true, flow: fouille }] } } : e)) } }));
    const st0 = banc.getState();
    const corps = st0.scene!.entities.find((e) => e.id === 'corps')!;
    expect(entityPickables(st0.scene, corps, st0.flags, objetDuNarratif(st0.campaignNarratif), st0.objetsAuSol)).toEqual([{ key: 'fouiller:eff:1', label: 'Argent', lot: [] }]);
    const avant = toBrass(partyMoneyTotal(banc.getState));
    banc.getState().ramasserLObjet('corps', 'fouiller:eff:1');
    expect(toBrass(partyMoneyTotal(banc.getState)) - avant).toBe(7 * 12);
  });

  it('un objet posé au sol (`objetsAuSol`) se ramasse d’une Action : il revient intact, son décor disparaît', () => {
    const bh = setup();
    const [objet, ...reste] = bh.items!;
    const sol = { id: 'sol-1', kind: 'prop' as const, decor: { id: 'bourse' }, pos: { x: 1, y: 0 } };
    const sansObjet = (c: Combatant): Combatant => ({ ...c, items: reste });
    banc.setState((st) => ({
      party: st.party.map(sansObjet), battle: { ...st.battle!, combatants: st.battle!.combatants.map(sansObjet) },
      scene: { ...st.scene!, entities: [...st.scene!.entities, sol] }, objetsAuSol: { 'sol-1': [{ ...objet, equipped: false }] },
    }));
    banc.getState().ramasserLObjet('sol-1', objet.uid);
    const st = banc.getState();
    expect(st.battle!.combatants[0].items!.find((i) => i.uid === objet.uid), 'sur le combattant').toEqual({ ...objet, equipped: false, inside: undefined });
    expect(st.party[0].items!.some((i) => i.uid === objet.uid), 'et sur le héros').toBe(true);
    expect(st.battle!.acted, 'il coûte l’Action').toBe(true);
    expect([st.scene!.entities.some((e) => e.id === 'sol-1'), st.objetsAuSol], 'son décor et son entrée sortent ensemble').toEqual([false, {}]);
  });

  it('refusé si l’Action est déjà consommée', () => {
    const bh = setup();
    banc.setState({ battle: { ...banc.getState().battle!, acted: true } });
    banc.getState().ramasserLObjet('corps', 'fouiller:eff:2');
    const bH = banc.getState().battle!.combatants.find((c) => c.id === bh.id)!;
    expect((bH.items ?? []).some((i) => i.label === 'Tromblon')).toBe(false);
  });

  it('#800 — un corps posé à même (x,y) mais sur un AUTRE étage (z) n’est pas ramassable', () => {
    const bh = setup();
    const scene = banc.getState().scene!;
    // corps à l'étage 1
    banc.setState({ scene: { ...scene, entities: scene.entities.map((e) => (e.id === 'corps' ? { ...e, z: 1 } : e)) }, battle: { ...banc.getState().battle!, combatants: [{ ...bh, pos: { x: 0, y: 0, z: 0 } }] } }); // actif au rez
    banc.getState().ramasserLObjet('corps', 'fouiller:eff:2');
    expect((banc.getState().battle!.combatants[0].items ?? []).some((i) => i.label === 'Tromblon')).toBe(false); // pas de ramassage à travers l'étage
  });
});

describe('transmettreLObjet — donner un objet à un autre héros', () => {
  const h = (id: string, items: unknown[] = []): Combatant =>
    combattantDeTest({ id, label: id.toUpperCase(), items: items as ItemInstance[], characteristics: {}, wounds: blessuresDeBase(10), conditions: [], weapons: [] });

  it('déplace l’objet (retiré de la source, ajouté NON équipé chez la cible)', () => {
    const a = h('a', [{ uid: 'x', label: 'Épée bâtarde', kind: 'melee', qualities: [], enc: 2, equipped: true }]);
    banc.setState({ party: [a, h('b')] });
    banc.getState().transmettreLObjet('x', 'b');
    const st = banc.getState();
    expect(st.party.find((c) => c.id === 'a')!.items!.find((i) => i.uid === 'x')).toBeUndefined();
    const moved = st.party.find((c) => c.id === 'b')!.items!.find((i) => i.uid === 'x');
    expect(moved).toBeTruthy();
    expect(moved!.equipped).toBe(false); // arrive non équipé chez le destinataire
  });
  it('refusé si même héros ou objet que personne ne porte', () => {
    const a = h('a', [{ uid: 'x', label: 'Dague', kind: 'melee', qualities: [], enc: 0, equipped: false }]);
    banc.setState({ party: [a, h('b')] });
    banc.getState().transmettreLObjet('x', 'a'); // même héros
    banc.getState().transmettreLObjet('zzz', 'b'); // objet inexistant
    expect(banc.getState().party.find((c) => c.id === 'a')!.items!.length).toBe(1);
    expect(banc.getState().party.find((c) => c.id === 'b')!.items!.length).toBe(0);
  });
});
