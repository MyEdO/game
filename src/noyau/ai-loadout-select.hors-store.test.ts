/**
 * `panoplieDeLIA` (combat/pieces), que l'IA prend par `prendreLaPanoplie` en tête de `runEnemyAI`, de façon synchrone : on lit le
 * set actif juste après l'appel. LDB 18 l.261
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { groupeVitrineDeScenario, HEROS_DE_SCENARIO } from '../scenes/test-scenarios/_heros';
import { scenario as embuscade } from '../scenes/test-scenarios/embuscade';
import { runEnemyAI } from './combat/tourDeLIA';
import { applyOps } from '../engine/ops';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { isUnarmed } from '../engine/items/arme';
import { loadoutSetActive, loadoutSetSlot } from '../engine/items/lots';
import { lacherLaTenue } from '../engine/items/lacher';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { draineEtapes } from './cascade.testkit';
import { crochetDuSol } from './objetsAuSol';
import { poserLInventaire } from '../engine/items/pose';

const CAT = catalogueDuBanc();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const embuscadeConstruit = embuscade.construire(idsDeTest, CAT);

describe('IA — sélection de loadout tir/mêlée (Chasseur fronde)', () => {
  function setup() {
    banc.setState({ party: groupeVitrineDeScenario(idsDeTest) });
    banc.getState().lancerLaScene(embuscadeConstruit.scene);
    banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
    draineEtapes(banc.getState);
    banc.getState().fenetreValider('debutDuRound');
    const b = banc.getState().battle!;
    const ael = b.combatants.find((c) => c.id === HEROS_DE_SCENARIO['chasseur'].id)!; // chasseur (fronde + arme simple)
    // Héros AUTO (cf. en-tête) : `runEnemyAI` ne joue QUE des combattants `aiDriven` — pour un héros,
    // c'est le drapeau `aiControlled` (ou l'Auto-combat). Sans lui, la fixture ferait jouer par l'IA un
    // héros piloté à la main, situation qu'aucun chemin réel ne produit (`maybeRunEnemyTurn`).
    ael.aiControlled = true;
    // donne le tour au Chasseur
    banc.setState({ battle: { ...b, order: [ael.id, ...b.order.filter((id) => id !== ael.id)], turn: 0, action: null } });
    return ael.id;
  }
  const weaponsOf = (id: string) => (banc.getState().battle!.combatants.find((c) => c.id === id)!.weapons ?? []).map((w) => w.type);

  it('aucun adversaire au contact → dégaine son arme À DISTANCE (la fronde), pas l’arme simple', () => {
    const id = setup();
    // état initial : loadout mêlée actif (arme simple)
    expect(weaponsOf(id)).toContain('melee');
    expect(weaponsOf(id)).not.toContain('distance');
    runEnemyAI(banc.getState, banc.setState, id); // switch SYNCHRONE en tête
    const ranged = banc.getState().battle!.combatants.find((c) => c.id === id)!.weapons!.find((w) => w.type === 'distance');
    expect(ranged?.label).toMatch(/fronde/i); // a dégainé la fronde
  });

  it('un adversaire au CONTACT → garde/dégaine son arme de MÊLÉE (ne dégaine pas la fronde au corps à corps)', () => {
    const id = setup();
    // colle un ennemi adjacent au Chasseur
    const b = banc.getState().battle!;
    const ael = b.combatants.find((c) => c.id === id)!;
    const foe = b.combatants.find((c) => c.camp === 'ennemis' && !c.dead)!;
    foe.pos = { x: ael.pos!.x + 1, y: ael.pos!.y };
    banc.setState({ battle: { ...b } });
    runEnemyAI(banc.getState, banc.setState, id);
    const w = banc.getState().battle!.combatants.find((c) => c.id === id)!.weapons!;
    expect(w.some((x) => x.type === 'melee')).toBe(true); // arme de mêlée disponible au contact
    expect(w.find((x) => x.type === 'distance')).toBeUndefined(); // pas la fronde au corps à corps
  });

  it('son arme de jet lancée, reprend son arme plutôt que ses mains nues contre qui ne craint ni l’une ni les autres', () => {
    const id = setup();
    const ael = banc.getState().battle!.combatants.find((c) => c.id === id)!;
    const foe = banc.getState().battle!.combatants.find((c) => c.camp === 'ennemis' && !c.dead)!;
    foe.pos = { x: ael.pos!.x + 1, y: ael.pos!.y };
    foe.armour = { tete: 40, brasG: 40, brasD: 40, corps: 40, jambeG: 40, jambeD: 40 };
    const setDeJet = ael.loadouts!.find((lo) => lo.id !== ael.activeLoadoutId)!;
    delete setDeJet.main;
    loadoutSetActive(ael, setDeJet.id);
    recomputeLoadout(ael, CAT);
    expect(ael.weapons.every(isUnarmed), 'prémisse : mains nues').toBe(true);
    runEnemyAI(banc.getState, banc.setState, id);
    expect(banc.getState().battle!.combatants.find((c) => c.id === id)!.weapons.some(isUnarmed)).toBe(false);
  });

  it('hors contact, son compagnon au corps à corps avec le seul adversaire → garde sa mêlée quand son tir risque surtout le compagnon, dégaine sinon (MyEdO/game#4906)', () => {
    for (const [tir, attendue] of [[30, 'melee'], [95, 'distance']] as const) {
      banc = ouvrirLeBanc();
      const id = setup();
      const b = banc.getState().battle!;
      const ael = b.combatants.find((c) => c.id === id)!;
      const [foe, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis' && !c.dead);
      const compagnon = b.combatants.find((c) => c.camp === 'groupe' && c.id !== id)!;
      autres.forEach((c) => { c.dead = true; });
      ael.characteristics = { ...ael.characteristics, 'capacite-de-tir': tir };
      foe.pos = { x: ael.pos!.x + 4, y: ael.pos!.y };
      compagnon.pos = { x: foe.pos.x + 1, y: foe.pos.y };
      compagnon.characteristics = { ...compagnon.characteristics, endurance: 5 };
      foe.engagedWith = [compagnon.id];
      compagnon.engagedWith = [foe.id];
      runEnemyAI(banc.getState, banc.setState, id);
      expect(weaponsOf(id), `à ${tir} de tir`).toContain(attendue);
    }
  });

  /** Le Chasseur, sa seule fronde en main et dans ses sets, face à un adversaire à `cases` cases. */
  function aLaSeuleFronde(cases: number) {
    const id = setup();
    const b = banc.getState().battle!;
    const ael = b.combatants.find((c) => c.id === id)!;
    ael.loadouts = ael.loadouts!.filter((lo) => ael.items!.find((i) => i.uid === lo.main)?.kind === 'distance');
    ael.activeLoadoutId = ael.loadouts[0].id;
    recomputeLoadout(ael, CAT);
    expect(weaponsOf(id), 'chemin : la fronde seule en main').toEqual(['distance']);
    const [foe, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis' && !c.dead);
    autres.forEach((c) => { c.dead = true; });
    foe.pos = { x: ael.pos!.x + cases, y: ael.pos!.y };
    return { id, ael, foe };
  }
  const enMainDe = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!.weapons;

  // NADJ 21 l.131 ; LDB 14 l.41, l.153
  it.each<[string, (de: ReturnType<typeof aLaSeuleFronde>) => void, number, boolean]>([
    ['sous des armes à distance bannies', () => banc.setState({ battle: { ...banc.getState().battle!, banRanged: true } }), 4, true],
    ['Engagé', ({ ael, foe }) => { ael.engagedWith = [foe.id]; foe.engagedWith = [ael.id]; }, 1, true],
    ['libre de tirer', () => {}, 4, false],
  ])('sans arme de mêlée, %s : à mains nues quand son arme ne peut plus tirer, sinon son arme (#547)', (_, poser, cases, nues) => {
    const de = aLaSeuleFronde(cases);
    poser(de);
    runEnemyAI(banc.getState, banc.setState, de.id);
    expect(enMainDe(de.id).some(isUnarmed)).toBe(nues);
    expect(weaponsOf(de.id).includes('distance')).toBe(!nues);
  });

  it('set de tir à deux mains, main qui interdit les deux mains, hors contact → ne lève pas et garde la mêlée', () => {
    const id = setup();
    const ael = banc.getState().battle!.combatants.find((c) => c.id === id)!;
    const arbalete = itemFromTrappingById('arbalete', idsDeTest, undefined, undefined, CAT)!;
    poserLInventaire(ael, [...(ael.items ?? []), arbalete]);
    const setDeTir = ael.loadouts!.find((lo) => lo.id !== ael.activeLoadoutId)!;
    loadoutSetSlot(ael, setDeTir.id, 'main', arbalete.uid, CAT);
    applyOps(ael, [{ op: 'maxWeaponHands', hands: 1 }], { auteurId: null, idNeuf: idsDeTest, label: 'Bras blessé' });
    expect(() => runEnemyAI(banc.getState, banc.setState, id)).not.toThrow();
    expect(weaponsOf(id)).toContain('melee');
    expect(weaponsOf(id)).not.toContain('distance');
  });

  it.each([['vide', false], ['arme', true]] as const)('un set sans aucune arme, le set %s en main → ne lève pas et tient la mêlée (MyEdO/game#5040)', (_, armeEnMain) => {
    const id = setup();
    const ael = banc.getState().battle!.combatants.find((c) => c.id === id)!;
    const arme = ael.loadouts!.find((lo) => lo.id === ael.activeLoadoutId)!;
    ael.loadouts = armeEnMain ? [arme, { id: 'lo-vide' }] : [{ id: 'lo-vide' }, arme];
    ael.activeLoadoutId = armeEnMain ? arme.id : 'lo-vide';
    recomputeLoadout(ael, CAT);
    expect(() => runEnemyAI(banc.getState, banc.setState, id)).not.toThrow();
    expect(banc.getState().battle!.combatants.find((c) => c.id === id)!.activeLoadoutId).toBe(arme.id);
  });

  it.each([['sigmar', true], ['shallya', false]] as const)('bénit de %s, hors contact : prend sa fronde, %s (LDB 40 l.25-31)', (spec, prise) => {
    const id = setup();
    const ael = banc.getState().battle!.combatants.find((c) => c.id === id)!;
    ael.talents = [...ael.talents, { talentId: 'beni', spec, times: 1 }];
    runEnemyAI(banc.getState, banc.setState, id);
    expect([weaponsOf(id).includes('distance'), banc.getState().battle!.combatants.find((c) => c.id === id)!.sinPoints ?? 0]).toEqual([prise, 0]);
  });

  it('arme de tir refusée faute de Spécialisation → garde la mêlée ; déchargée → la dégaine pour la recharger (LDB 62 l.178, l.333)', () => {
    const sansSpe = setup();
    const ael = banc.getState().battle!.combatants.find((c) => c.id === sansSpe)!;
    ael.skills = ael.skills.filter((s) => s.id !== 'projectiles');
    runEnemyAI(banc.getState, banc.setState, sansSpe);
    expect(weaponsOf(sansSpe)).toContain('melee');
    expect(weaponsOf(sansSpe)).not.toContain('distance');

    banc = ouvrirLeBanc();
    const decharge = setup();
    const porteur = banc.getState().battle!.combatants.find((c) => c.id === decharge)!;
    const arbalete = itemFromTrappingById('arbalete', idsDeTest, undefined, undefined, CAT)!;
    poserLInventaire(porteur, [...(porteur.items ?? []), arbalete, itemFromTrappingById('carreau', idsDeTest, undefined, undefined, CAT)!]);
    porteur.skills = [...porteur.skills, { id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir', advances: 10 }];
    loadoutSetSlot(porteur, porteur.loadouts!.find((lo) => lo.id !== porteur.activeLoadoutId)!.id, 'main', arbalete.uid, CAT);
    runEnemyAI(banc.getState, banc.setState, decharge);
    expect(weaponsOf(decharge)).toContain('distance');
  });

  /** Le Chasseur, la fronde de son set de tir changée pour les objets `sets`, un set chacun, le premier en main. */
  const auxSets = (...sets: string[]): { id: string; tenue: () => (string | undefined)[] } => {
    const id = setup();
    const ael = banc.getState().battle!.combatants.find((c) => c.id === id)!;
    poserLInventaire(ael, sets.map((ref) => ({ ...itemFromTrappingById(ref, idsDeTest, undefined, undefined, CAT)!, uid: ref })));
    ael.loadouts = sets.map((ref) => ({ id: ref, main: ref }));
    ael.activeLoadoutId = sets[0];
    recomputeLoadout(ael, CAT);
    return { id, tenue: () => banc.getState().battle!.combatants.find((c) => c.id === id)!.weapons.map((w) => w.uid) };
  };

  it('sa hache de lancer lâchée sur une Maladresse, il prend l’arme de mêlée de son autre set plutôt que ses poings (CRB 036 l.80)', () => {
    const { id, tenue } = auxSets('hache-de-lancer', 'arme-simple');
    const ael = banc.getState().battle!.combatants.find((c) => c.id === id)!;
    lacherLaTenue(ael, ael.weapons[0], idsDeTest, crochetDuSol(banc.getState, banc.setState).onLacher, [], CAT);
    expect(tenue(), 'prémisse : la main vide').not.toContain('hache-de-lancer');
    runEnemyAI(banc.getState, banc.setState, id);
    expect(tenue()).toContain('arme-simple');
  });

  it('de deux sets de mêlée, il prend le meilleur, et garde celui en main à valeur égale', () => {
    const faible = auxSets('dague', 'arme-simple');
    runEnemyAI(banc.getState, banc.setState, faible.id);
    expect(faible.tenue()).toContain('arme-simple');
    banc = ouvrirLeBanc();
    const egale = auxSets('arme-simple', 'dague');
    runEnemyAI(banc.getState, banc.setState, egale.id);
    expect(egale.tenue()).toContain('arme-simple');
  });

  it('un set déjà changé ce tour : il garde celui en main (`refusSetDejaChange`)', () => {
    const { id, tenue } = auxSets('dague', 'arme-simple');
    banc.setState({ battle: { ...banc.getState().battle!, loadoutSwapped: true } });
    runEnemyAI(banc.getState, banc.setState, id);
    expect(tenue()).toContain('dague');
  });

  it('la dernière flèche que sa fiche note tirée, un PNJ prend son arme de mêlée (#5052)', () => {
    const { id } = auxSets('arc', 'epee');
    const archer = banc.getState().battle!.combatants.find((c) => c.id === id)!;
    archer.porteurDeFiche = { ref: 'hors-la-loi-dslf' };
    runEnemyAI(banc.getState, banc.setState, id);
    expect(banc.getState().battle!.combatants.find((c) => c.id === id)!.activeLoadoutId).toBe('epee');
  });
});
