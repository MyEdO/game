/**
 * #4860 — après le report de fin de rencontre (`battle.over`, `finalizeBattle`), `party` fait seul foi : les fenêtres
 * de fin encore ouvertes (seuil de Corruption, renoncement, mutation) et les Effets `onVictory` écrivent la copie du
 * groupe, que la sortie de l'écran de victoire garde. LDB 19 l.70 ; LDB 17 l.67
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, onTestFinished } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { checkBattleOver, constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { createHero } from '../engine/character';
import { seedBattleRng } from './battleRng';
import { initialNet } from './etat';
import { corruptionThreshold, limitesDeMutation } from '../engine/corruption';
import { neAuxFaces } from './naissances.testkit';
import { attacherLaMutation } from '../engine/items/usure';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { choixParDefaut, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import { ecrireLeCorpsDeLaBete, type Possession } from '../engine/possession';
import { grantPsychTrait } from '../engine/grantedTraits';
import { ciblePsy } from '../engine/psych/ciblage';
import { PSY } from '../engine/psychology';
import { collectionDuCatalogue, composer, entreeDe } from '../data/schemas/catalogue/catalogue';
import { livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { plateauEnVue } from '../hote/figurinesEnVue';
import { mutationById, mutationTableRows } from '../data/schemas/catalogue/mutations';
import { projeterLaBete } from './monde/spawn';
import { touchActors } from './combatOrParty';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { purgeClockEffects } from './entretien/horloge';
import { runDailyUpkeep } from './upkeep';
import { actorIn, betesALEntretien, inBattleId, porteurParId } from './monde/combatants';
import { bus, EVT } from './bus';
import { effetsDeLAppel } from './effetsDeLAppel';
import type { Evenement } from './partie/appels';
import { flowFromEffects } from './monde/flow';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { catalogueDeCibleInconsciente, frapper } from './coupHorsBataille.testkit';
import { heroDuDuel, heroFaceAUnEnnemi, INCANTATION_CRITIQUE, ouvrirLeDuel, SORT_A_DEGATS } from './combatDeTest.testkit';
import { isOutOfAction, poserLEtat } from '../engine/poseDesEtats';
import { applyEffects } from './effets/effets';
import { PASSE } from './laissezPasser.testkit';
import { corruptionDue, corruptionsDues, poserLeDeDeCorruption, reniementDu, trancherLeReniement } from './corruptionDue.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
const g = () => banc.getState();
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); seedBattleRng(4); });

interface Fixture {
  /** Héros au seuil de Corruption, en nombre. */
  auSeuil: number;
  resilience: number;
  /** L'ennemi porte le Trait Corruption (Mineure) : la bande d'Exposition de fin s'ouvre. */
  corrupteur: boolean;
  onVictory?: Effect[];
  /** Un PNJ allié à fiche de personnage (`camp: 'groupe'`), hors `party`, au seuil. */
  allieHorsGroupe?: boolean;
  /** Une Zone `noCorruption` couvre la case du premier héros. LDB 48 l.391 */
  zoneSansCorruption?: boolean;
  /** La bête que possède le premier héros. */
  bete?: (maitre: Combatant) => Bete;
}

type Bete = Possession & { nature: 'bete' };

/** Le Point de Corruption que la victoire donne à tout le groupe : le seuil des héros se franchit après le report. */
const UN_POINT_A_TOUS = [{ type: 'ops', on: 'groupe', ops: [{ op: 'corruption', amount: 1 }] }] as Effect[];

/** Combat réel sur la scène de test, siège humain (hôte, siège 0) tenant tous les héros ; ennemis tués. */
function rencontre(f: Fixture): { H: Combatant[]; allie?: Combatant } {
  const party = Array.from({ length: Math.max(1, f.auSeuil) }, (_, i) =>
    createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `H${i}`, seed: i + 1 }));
  banc.setState({ party });
  g().lancerLaScene(testScene());
  if (f.bete) banc.setState({ possessions: [f.bete(party[0])] });
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const H = b.combatants.filter((c) => c.camp === 'groupe' && party.some((h) => h.id === c.id));
  const E = b.combatants.filter((c) => c.camp === 'ennemis');
  E.forEach((e) => {
    e.traits = f.corrupteur ? [{ id: 'corruption', arg: 'mineure' }] as Combatant['traits'] : (e.traits ?? []).filter((t) => t.id !== 'corruption');
    e.dead = true;
  });
  H.forEach((h, i) => {
    h.pos = { x: 10, y: 10 + i };
    h.resilience = f.resilience;
    h.corruption = i < f.auSeuil ? corruptionThreshold(h) : 0;
  });
  let allie: Combatant | undefined;
  if (f.allieHorsGroupe) {
    allie = { ...structuredClone(H[0]), id: 'allie-1', label: 'Allie', pos: { x: 11, y: 10 }, followsCharacterRules: true } as Combatant;
    b.combatants.push(allie);
  }
  banc.setState({
    battle: { ...b, ...(f.onVictory ? { onVictory: flowFromEffects(f.onVictory) } : {}),
      ...(f.zoneSansCorruption ? { zones: [{ label: 'Protection de Phâ', tiles: [{ x: 10, y: 10 }], duration: { scale: 'rounds', left: 3 }, noCorruption: true }] } : {}) },
    pendingCascade: null, suspendedCascades: [], pendingLogQueue: [],
    net: { ...initialNet(), mode: 'hote', mySeat: 0, slots: [0, 0, 0, 0], ownership: {} },
  } as never);
  return { H, allie };
}

/** Joue la rangée courante de la bande d'Exposition de fin, réussie ou ratée. */
function jouerLaBande(success: boolean): void {
  const p = g().pendingCascade!;
  const cur = p.participants[p.cursor];
  banc.setState({ pendingCascade: { ...p, participants: p.participants.map((s, i) => (i !== p.cursor ? s : { ...s,
    participants: (cur.participants ?? []).map((r) => ({ ...r, result: { roll: success ? 1 : 99, target: r.target ?? 0, sl: success ? 3 : -3, success } })) })) } } as never);
  g().jetValider('cascade');
  if (g().pendingCascade) g().fenetreFermer('cascade');
}

function seuilRate(): void {
  poserLeDeDeCorruption(banc, { roll: 99, target: 40, sl: -3, success: false });
  g().jetValider('cascade');
}

const duGroupe = (id: string) => g().party.find((h) => h.id === id)!;
const deTerrain = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;

describe('#4860 — les fenêtres de fin ouvertes après le report écrivent `party`', () => {
  it('(1) seuil raté, Résilience, « Je te renie ! » : la Résilience dépensée est celle du groupe, aucune mutation', () => {
    const { H } = rencontre({ auSeuil: 1, resilience: 2, corrupteur: false, onVictory: UN_POINT_A_TOUS });
    checkBattleOver(g, banc.setState);
    expect(g().battle!.over?.groupe).toBe('victoire');
    seuilRate();
    const groupeAvant = g().party;
    trancherLeReniement(g, true);
    expect(g().party, 'l’écriture en place ré-émet le groupe (`touchActors`)').not.toBe(groupeAvant);
    expect(duGroupe(H[0].id).resilience).toBe(1);
    expect(duGroupe(H[0].id).mutations ?? []).toHaveLength(0);
  });

  it('(2) seuil raté, mutation acceptée : la mutation et la Corruption débitée vont au groupe', () => {
    const { H } = rencontre({ auSeuil: 1, resilience: 2, corrupteur: false, onVictory: UN_POINT_A_TOUS });
    checkBattleOver(g, banc.setState);
    const avant = duGroupe(H[0].id).corruption ?? 0;
    seuilRate();
    trancherLeReniement(g, false);
    draineCascade(g);
    expect(g().pendingCascade).toBeNull();
    expect(duGroupe(H[0].id).mutations ?? []).toHaveLength(1);
    expect(duGroupe(H[0].id).corruption ?? 0).toBeLessThan(avant);
  });

  it('(3) seuil raté sans Résilience : la mutation d’office va au groupe', () => {
    const { H } = rencontre({ auSeuil: 1, resilience: 0, corrupteur: false, onVictory: UN_POINT_A_TOUS });
    checkBattleOver(g, banc.setState);
    seuilRate();
    draineCascade(g);
    expect(duGroupe(H[0].id).mutations ?? []).toHaveLength(1);
  });

  it('(4) deux héros au seuil, d’une fenêtre : les deux renoncements sont écrits au groupe', () => {
    const { H } = rencontre({ auSeuil: 2, resilience: 2, corrupteur: false, onVictory: UN_POINT_A_TOUS });
    checkBattleOver(g, banc.setState);
    expect(corruptionsDues(g()).map((q) => q.heroId)).toEqual(H.map((h) => h.id));
    seuilRate(); trancherLeReniement(g, true); trancherLeReniement(g, true);
    expect(H.map((h) => duGroupe(h.id).resilience)).toEqual([1, 1]);
  });

  it('(5) l’Exposition de fin n’est jetée qu’une fois, fenêtres d’après le report comprises', () => {
    rencontre({ auSeuil: 1, resilience: 2, corrupteur: true });
    const bandes = new Set<string>();
    const compter = () => { for (const s of g().pendingCascade?.participants ?? []) if (s.kind === 'expositionALaCorruption') bandes.add(s.id); };
    checkBattleOver(g, banc.setState);
    compter();
    jouerLaBande(false);
    seuilRate();
    trancherLeReniement(g, false);
    for (let n = 0; g().pendingCascade && n < 10; n++) {
      compter();
      avanceEtapeCascade(g);
    }
    expect(bandes.size).toBe(1);
    expect(g().battle!.over?.groupe, 'chemin : le report fait').toBe('victoire');
  });

  it('(8) après la dernière fenêtre et la sortie de l’écran de victoire, le groupe garde les écritures ; `actorIn` rend sa copie', () => {
    const { H } = rencontre({ auSeuil: 1, resilience: 2, corrupteur: false, onVictory: UN_POINT_A_TOUS });
    checkBattleOver(g, banc.setState);
    seuilRate();
    trancherLeReniement(g, true);
    expect(actorIn(g(), H[0].id)).toBe(duGroupe(H[0].id));
    g().fenetreFermer('victoire');
    expect(g().battle).toBeNull();
    expect(duGroupe(H[0].id).resilience).toBe(1);
  });
});

describe('#4860 — `onVictory` écrit `party`', () => {
  it('(6) ops Corruption +2 sur un héros : le groupe la porte ; `px` compté une fois', () => {
    const { H } = rencontre({ auSeuil: 0, resilience: 0, corrupteur: false, onVictory: [
      { type: 'ops', on: 'heros', heroId: '', ops: [{ op: 'corruption', amount: 2 }] },
      { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 10 }] },
    ] as Effect[] });
    const xp = duGroupe(H[0].id).xp ?? 0;
    checkBattleOver(g, banc.setState);
    expect(g().battle!.over?.groupe).toBe('victoire');
    expect(duGroupe(H[0].id).corruption).toBe(2);
    expect(duGroupe(H[0].id).xp).toBe(xp + 10);
    expect(g().pendingVictory?.xp[H[0].id]).toBe(10);
  });

  it('(6b) l’écran de victoire dit les PX de chaque héros, mesurés sur chacun', () => {
    const { H } = rencontre({ auSeuil: 2, resilience: 0, corrupteur: false, onVictory: [
      { type: 'ops', on: 'groupe', ops: [{ op: 'px', amount: 10 }] },
      { type: 'ops', on: 'heros', heroId: '', ops: [{ op: 'px', amount: 25 }] },
    ] as Effect[] });
    checkBattleOver(g, banc.setState);
    expect(g().battle!.over?.groupe).toBe('victoire');
    expect(g().pendingVictory?.xp).toEqual({ [H[0].id]: 35, [H[1].id]: 10 });
  });

  it('(7) Exposition `corruptionExposure` sans héros désigné : sa fenêtre se résout dans le groupe', () => {
    const { H } = rencontre({ auSeuil: 0, resilience: 0, corrupteur: false, onVictory: [
      { type: 'corruptionExposure', niveau: 'majeure', nature: 'physique', heroId: '' },
    ] as Effect[] });
    checkBattleOver(g, banc.setState);
    expect(corruptionDue(g())?.heroId).toBe(H[0].id);
    poserLeDeDeCorruption(banc, { roll: 99, target: 40, sl: -3, success: false });
    g().jetValider('cascade');
    expect(duGroupe(H[0].id).corruption ?? 0).toBeGreaterThan(0);
    expect(deTerrain(H[0].id).corruption ?? 0).toBe(0);
  });

  it('(Z) Exposition ratée sous une Zone `noCorruption` : la protection se lit à la case de terrain, le groupe ne gagne rien', () => {
    const { H } = rencontre({ auSeuil: 0, resilience: 0, corrupteur: false, zoneSansCorruption: true, onVictory: [
      { type: 'corruptionExposure', niveau: 'majeure', nature: 'physique', heroId: '' },
    ] as Effect[] });
    checkBattleOver(g, banc.setState);
    expect(corruptionDue(g())?.heroId).toBe(H[0].id);
    poserLeDeDeCorruption(banc, { roll: 99, target: 40, sl: -3, success: false });
    g().jetValider('cascade');
    expect(duGroupe(H[0].id).corruption ?? 0).toBe(0);
  });
});

describe('#4860 — l’univers d’un acteur après le report', () => {
  it('(I) `actorIn` et `porteurParId` rendent la copie du groupe', () => {
    const { H } = rencontre({ auSeuil: 0, resilience: 0, corrupteur: false });
    checkBattleOver(g, banc.setState);
    expect(g().battle!.over?.groupe).toBe('victoire');
    H.forEach((h, i) => {
      expect(actorIn(g(), h.id)).toBe(g().party[i]);
      expect(porteurParId(g(), h.id)).toBe(g().party[i]);
    });
  });

  it('(N) un allié hors du groupe, tenu par un humain : ses fenêtres de seuil et de renoncement s’ouvrent avec celles du groupe et s’écrivent sur sa copie de terrain', () => {
    const { H, allie } = rencontre({ auSeuil: 1, resilience: 2, corrupteur: true, allieHorsGroupe: true });
    checkBattleOver(g, banc.setState);
    jouerLaBande(false);
    expect(corruptionsDues(g()).map((q) => q.heroId)).toEqual([H[0].id, allie!.id]);
    seuilRate(); trancherLeReniement(g, true);
    expect(reniementDu(g())?.heroId).toBe(allie!.id);
    trancherLeReniement(g, true);
    draineCascade(g);
    expect(duGroupe(H[0].id).resilience).toBe(1);
    expect(deTerrain(allie!.id).resilience).toBe(1);
  });
});


describe('#4860 — l’issue du combat attend le Destin en suspens', () => {
  for (const tour of ['ennemis', 'groupe'] as const) it(`(D) dernier héros frappé à mort au tour ${tour === 'ennemis' ? 'de l’ennemi' : 'du héros'}, siège humain, « Meurs un autre jour » : le report suit, le groupe porte le Destin débité sans champ de rencontre`, () => {
    banc.recomposer(catalogueDeCibleInconsciente('mort-auto', SANS_DEROUTE));
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    const b = g().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf(tour === 'ennemis' ? E.id : H.id), acted: false },
      net: { ...initialNet(), mode: 'hote', mySeat: 0, slots: [0, 0, 0, 0], ownership: {} } } as never);
    const posDuGroupe = structuredClone(g().party[0].pos);
    const fate = H.fate ?? 0;
    expect(fate, 'chemin : un Point de Destin à dépenser').toBeGreaterThan(0);
    poserLesBlessures(H, { ...H.wounds, current: 0 });
    poserLEtat(H, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    frapper(banc, E, H, [30]);
    expect(g().pendingFateSave, 'chemin : la mort suspendue au Destin').toMatchObject({ heroId: H.id, source: 'hit' });
    expect(g().battle!.over, 'la défaite attend le Destin').toBeFalsy();
    g().fenetreChoisir('destin', 'issue', 'survivre');
    banc.jusquA((s) => !!s.battle?.over, 20);
    expect(g().battle!.over?.groupe).toBe('defaite');
    expect(g().party[0].fate).toBe(fate - 1);
    expect(g().party[0].outOfRencontre).toBeFalsy();
    expect(g().party[0].pos).toEqual(posDuGroupe);
  });

  it('(V) le Sort du héros abat le dernier ennemi et met un allié à Destin hors de combat : la victoire attend « Meurs un autre jour », le groupe porte le Destin débité sans champ de rencontre', () => {
    banc.recomposer(catalogueDuBanc({ ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' })); // AA 45 l.43
    const T2 = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'T', seed: 2 });
    const { H, E, T } = ouvrirLeDuel(banc, { scene: testScene(), party: [heroDuDuel(), T2] }, 'enc-mutants', 'groupe');
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, slots: [0, 0, 0, 0], ownership: {} } } as never);
    H.talents = [...H.talents, { talentId: 'diction-instinctive', times: 1 }];
    poserLesBlessures(T!, { ...T!.wounds, current: 1 });
    poserLesBlessures(E, { ...E.wounds, current: 1 });
    const fate = T!.fate ?? 0;
    expect(fate, 'chemin : un Point de Destin à dépenser').toBeGreaterThan(0);
    const posDuGroupe = structuredClone(g().party.find((h) => h.id === T!.id)!.pos);
    imposerLesD100(1, 50, 1, 100); // le Critique de la perte, son Test, puis la Localisation et le Critique de l'incantation
    applyCast(g, banc.setState, PASSE, H, [T!, E], SORT_A_DEGATS, INCANTATION_CRITIQUE, false, 'critique');
    draineCascade(g);
    expect(g().pendingFateSave, 'chemin : la mort de l’allié suspendue au Destin').toMatchObject({ heroId: T!.id, source: 'hit' });
    expect(isOutOfAction(actorIn(g(), E.id)!), 'chemin : le dernier ennemi hors de combat').toBe(true);
    expect(g().battle!.over, 'la victoire attend le Destin').toBeFalsy();
    g().fenetreChoisir('destin', 'issue', 'survivre');
    draineCascade(g);
    banc.jusquA((s) => !!s.battle?.over, 20);
    expect(g().battle!.over?.groupe).toBe('victoire');
    const duGroupeT = g().party.find((h) => h.id === T!.id)!;
    expect(duGroupeT.fate).toBe(fate - 1);
    expect(duGroupeT.outOfRencontre).toBeFalsy();
    expect(duGroupeT.pos).toEqual(posDuGroupe);
  });
});

describe('#4860 — les champs de rencontre se lisent sur la file après le report', () => {
  it('(C) le coup fatal du héros qui clôt la rencontre rend son effet, distance lue aux cases de terrain', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, slots: [0, 0, 0, 0], ownership: {} } } as never);
    poserLesBlessures(E, { ...E.wounds, current: 1 });
    const evenements: Evenement[] = [];
    const desabonner = bus.on(EVT.ANIM_ATTACK, (payload) => evenements.push({ type: 'emis', evt: EVT.ANIM_ATTACK, payload } as Evenement));
    onTestFinished(desabonner);
    frapper(banc, H, E, [5, 99]);
    jouerLaBande(true);
    expect(g().battle!.over?.groupe).toBe('victoire');
    expect(inBattleId(g().battle, H.id)?.pos, 'chemin : la case de terrain').toBeDefined();
    expect(porteurParId(g(), H.id)?.pos, 'chemin : la copie du groupe n’a pas la case de terrain').not.toEqual(inBattleId(g().battle, H.id)?.pos);
    expect(effetsDeLAppel(g(), evenements)).toContainEqual(expect.objectContaining({ quoi: 'coup', de: H.id, vers: E.id }));
  });

  it('(F) Chute `onVictory` à atterrissage : la copie du groupe ne reçoit pas de case de rencontre', () => {
    const to = { x: 10, y: 12 };
    const { H } = rencontre({ auSeuil: 0, resilience: 0, corrupteur: false, onVictory: [
      { type: 'fall', target: 'groupe', metres: 0, to },
    ] as Effect[] });
    const posDuGroupe = structuredClone(g().party[0].pos);
    checkBattleOver(g, banc.setState);
    expect(g().battle!.over?.groupe).toBe('victoire');
    expect(posDuGroupe, 'chemin : l’atterrissage change la case').not.toEqual(to);
    expect(duGroupe(H[0].id).pos).toEqual(posDuGroupe);
  });

  it('(E) une damnation d’après le report sort le damné de l’Exposition sans héros désigné ; l’écran de victoire fermé, il quitte le groupe (LDB 19 l.89)', () => {
    const { H } = rencontre({ auSeuil: 2, resilience: 0, corrupteur: false, onVictory: UN_POINT_A_TOUS });
    H[0].characteristics.endurance = 1;
    H[0].characteristics['force-mentale'] = 1;
    H[0].corruption = corruptionThreshold(H[0]);
    H[1].corruption = 0;
    checkBattleOver(g, banc.setState);
    expect(g().battle!.over?.groupe).toBe('victoire');
    seuilRate();
    draineCascade(g);
    expect(duGroupe(H[0].id).damned, 'chemin : la mutation d’office damne H0 au groupe').toBe(true);
    expect(deTerrain(H[0].id).damned, 'chemin : la copie de terrain ne le sait pas').toBeFalsy();
    applyEffects(g, banc.setState, [{ type: 'corruptionExposure', niveau: 'majeure', nature: 'physique', heroId: '' }] as Effect[]);
    expect(corruptionDue(g())?.heroId).toBe(H[1].id);
    banc.setState({ pendingCascade: null, suspendedCascades: [] });
    g().fenetreFermer('victoire');
    expect(g().party.map((h) => h.id)).toEqual(H.slice(1).map((h) => h.id));
  });
});

describe('#7465 — après le report, la bête possédée se lit et s’écrit par sa possession', () => {
  const lienDeCorruption = () => collectionDuCatalogue('traits', g().catalogue).find((x) => x.capabilities?.corruptionPartagee)!.id;
  const SITUATIONS = { engagée: { kind: 'avec-son-proprietaire' }, 'laissée à un lieu': { kind: 'au-lieu', ref: { lieu: lieuDeTest('ubersreik') } } } as const satisfies Record<string, Possession['location']>;

  /** Une bête liée au seuil de Corruption ; `auxLimites` : à une mutation de la damnation (LDB 19 l.87). */
  const naitre = (maitre: Combatant, location: Possession['location'], resilience: number, auxLimites: boolean): Bete => {
    const cat = g().catalogue;
    const fiche = collectionDuCatalogue('creatures', cat).find((c) => c.especeDeNaissance && c.specialisationDeDressage)!;
    const nee = neAuxFaces((sides) => sides, (des) => naitreEnPersonnage(
      { uid: 'pos-a', nature: 'bete', ownerId: maitre.id, items: [], ref: { id: fiche.id }, learnedTraits: ['dresse-dompte', 'dresse-magie', lienDeCorruption()], location },
      choixParDefaut(entreeDe('species', fiche.especeDeNaissance!.id, cat)!, cat), des, cat));
    const c = projeterLaBete(nee, undefined, cat);
    if (auxLimites) for (const [table, porte, limite] of [['physique', 'phys', 'limitePhys'], ['mentale', 'ment', 'limiteMent']] as const) {
      const sansPassif = mutationTableRows(table, cat).map((r) => mutationById(r.id, cat)!).filter((m) => !m.passive?.length);
      while (limitesDeMutation(c, cat)[porte] < limitesDeMutation(c, cat)[limite]) attacherLaMutation(c, sansPassif[0], [], [], cat);
    }
    return ecrireLeCorpsDeLaBete(nee, { ...c, resilience, corruption: corruptionThreshold(c, cat) }, cat) as Bete;
  };
  const possession = () => g().possessions.find((p) => p.uid === 'pos-a') as Bete;
  const vue = () => { const c = porteurParId(g(), 'pos-a')!; return { mutations: c.mutations ?? [], resilience: c.resilience, corruption: c.corruption }; };
  const ecrit = () => { const c = possession().corps!; return { mutations: c.mutations ?? [], resilience: c.resilience, corruption: c.corruption }; };

  /** La fin de rencontre jusqu'au Test de seuil raté de la bête, le report fait. */
  const jusquAuSeuilRate = (location: Possession['location'], resilience: number, auxLimites = false) => {
    rencontre({ auSeuil: 0, resilience: 0, corrupteur: false, onVictory: [{ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: '' }] as Effect[], bete: (maitre) => naitre(maitre, location, resilience, auxLimites) });
    expect(!!inBattleId(g().battle, 'pos-a'), 'chemin : la bête engagée est dans la file').toBe(location.kind === 'avec-son-proprietaire');
    checkBattleOver(g, banc.setState);
    jouerLaBande(false);
    expect(g().battle!.over?.groupe).toBe('victoire');
    expect(corruptionDue(g())).toMatchObject({ heroId: 'pos-a', kind: 'seuil' });
    seuilRate();
  };
  /** Ferme l'écran de victoire, puis sauvegarde et recharge ; `verifier` à chaque pas. */
  const jusquALaReprise = (verifier: () => void) => {
    verifier();
    g().fenetreFermer('victoire');
    expect(g().battle).toBeNull();
    verifier();
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    verifier();
  };

  describe.each(Object.entries(SITUATIONS))('%s', (_cas, location) => {
    it('la mutation acceptée et la Corruption débitée restent', () => {
      jusquAuSeuilRate(location, 2);
      const avant = vue().corruption!;
      trancherLeReniement(g, false);
      draineCascade(g);
      const { mutations, corruption } = vue();
      expect(mutations).toHaveLength(1);
      expect(corruption).toBeLessThan(avant);
      jusquALaReprise(() => { expect(vue()).toEqual({ mutations, corruption, resilience: 2 }); expect(ecrit()).toEqual(vue()); });
    });

    it('« Je te renie ! » : la Résilience dépensée le reste, aucune mutation', () => {
      jusquAuSeuilRate(location, 2);
      trancherLeReniement(g, true);
      draineCascade(g);
      jusquALaReprise(() => { expect(vue()).toMatchObject({ mutations: [], resilience: 1 }); expect(ecrit()).toEqual(vue()); });
    });

    it('la damnation la perd, vivante : sortie de la rencontre finie, puis hors du jeu, sans éprouver son maître (LDB 19 l.87-89)', () => {
      jusquAuSeuilRate(location, 0, true);
      draineCascade(g);
      constaterLesMisesHorsDeCombat(g, banc.setState);
      jusquALaReprise(() => {
        expect(possession().destroyed).toBe(true);
        expect(possession().corps?.dead).toBeUndefined();
        if (!g().battle) expect(porteurParId(g(), 'pos-a')).toBeUndefined();
        expect(g().pendingCascade).toBeNull();
      });
    });
  });

  it('une bête sans lien, engagée : un effet joué après le report va à sa possession', () => {
    rencontre({ auSeuil: 0, resilience: 0, corrupteur: false, bete: (maitre) => ({ ...naitre(maitre, SITUATIONS.engagée, 0, false), learnedTraits: ['dresse-dompte', 'dresse-magie'] }) });
    checkBattleOver(g, banc.setState);
    expect(g().battle!.over?.groupe).toBe('victoire');
    poserLEtat(actorIn(g(), 'pos-a')!, COND.extenue, 1, g().catalogue);
    banc.setState(touchActors(g()));
    expect(possession().corps!.conditions).toMatchObject([{ id: COND.extenue }]);
  });

  it('un effet d’horloge échu entre le report et la sortie de l’écran quitte la bête et le héros', () => {
    const { H } = rencontre({ auSeuil: 0, resilience: 0, corrupteur: false, bete: (maitre) => naitre(maitre, SITUATIONS.engagée, 0, false) });
    const effet = () => ({ label: 'Effet', bonus: 0, duration: { scale: 'clock' as const, until: g().gameTime + 5 } });
    for (const id of [H[0].id, 'pos-a']) inBattleId(g().battle, id)!.activeEffects = [effet()];
    checkBattleOver(g, banc.setState);
    expect(possession().corps!.activeEffects, 'chemin : l’effet est reporté').toHaveLength(1);
    banc.setState({ gameTime: g().gameTime + 10 });
    purgeClockEffects(g, banc.setState);
    expect(possession().corps!.activeEffects ?? []).toEqual([]);
    expect(duGroupe(H[0].id).activeEffects ?? []).toEqual([]);
  });

  it('une Phobie et des Terreurs subies en rencontre lui restent, une seule fois', () => {
    rencontre({ auSeuil: 0, resilience: 0, corrupteur: false, bete: (maitre) => naitre(maitre, SITUATIONS.engagée, 0, false) });
    const c = inBattleId(g().battle, 'pos-a')!;
    grantPsychTrait(c, PSY.phobie, ciblePsy.groupe('elfe'));
    c.terreursSubies = [{ brise: 1, groupes: [] }];
    checkBattleOver(g, banc.setState);
    jusquALaReprise(() => expect(porteurParId(g(), 'pos-a')).toMatchObject({ psychTraits: [{ type: PSY.phobie, cible: ciblePsy.groupe('elfe') }], terreursSubies: [{ brise: 1, groupes: [] }] }));
  });

  it.each(['4e', '5e'] as const)('cœur %s : le plateau et l’entretien d’après le report lisent la bête et le héros à jour, jamais leur copie', (coeur) => {
    banc = ouvrirLeBanc({ catalogue: composer(livreDe(catalogueDuBanc(SANS_DEROUTE)), { coeur, regles: SANS_DEROUTE }) });
    const { H } = rencontre({ auSeuil: 0, resilience: 0, corrupteur: false, bete: (maitre) => naitre(maitre, SITUATIONS.engagée, 0, false) });
    const ids = [H[0].id, 'pos-a'];
    for (const id of ids) poserLesBlessures(inBattleId(g().battle, id)!, { ...inBattleId(g().battle, id)!.wounds, current: 1 });
    checkBattleOver(g, banc.setState);
    expect(g().battle!.over?.groupe).toBe('victoire');
    for (const id of ids) poserLEtat(actorIn(g(), id)!, COND.sonne, 1, g().catalogue);
    banc.setState(touchActors(g()));
    const vus = () => plateauEnVue(g()).filter((c) => ids.includes(c.id));
    expect(vus().map((c) => c.etats.map((e) => e.id))).toEqual([[COND.sonne], [COND.sonne]]);
    expect(ids.map((id) => deTerrain(id).conditions.length), 'chemin : la copie n’est plus tenue').toEqual([0, 0]);
    const dus: string[] = [];
    banc.setState({ gameTime: g().gameTime + 24 * 60 });
    expect(betesALEntretien(g()).map((b) => b.id)).toEqual(['pos-a']);
    runDailyUpkeep(g, banc.setState, { fedDaily: 'offert', onDeferTest: ({ heroId }) => { dus.push(heroId); }, onContagion: () => {}, onCamp: () => {} });
    if (coeur === '5e') expect(dus).toEqual(expect.arrayContaining(ids));
    expect(possession().corps!.recuperationsEnAttente ?? []).toHaveLength(coeur === '5e' ? 1 : 0);
    expect(ids.map((id) => deTerrain(id).recuperationsEnAttente ?? [])).toEqual([[], []]);
  });

  it('au chaud avec le groupe, la bête comme le héros quitte le péril de l’Exposition (CRB 037 l.57-59)', () => {
    const { H } = rencontre({ auSeuil: 0, resilience: 0, corrupteur: false, bete: (maitre) => naitre(maitre, SITUATIONS.engagée, 0, false) });
    const peril = () => ({ label: 'Froid', bonus: 0, duration: { scale: 'clock' as const, until: g().gameTime + 60 }, perilDExposition: 'froid' as const });
    for (const id of [H[0].id, 'pos-a']) inBattleId(g().battle, id)!.activeEffects = [peril()];
    checkBattleOver(g, banc.setState);
    g().fenetreFermer('victoire');
    const { scene } = g();
    const perils = () => [H[0].id, 'pos-a'].map((id) => (porteurParId(g(), id)!.activeEffects ?? []).length);
    expect([g().battle, perils()]).toEqual([null, [1, 1]]);
    banc.setState({ scene: { ...scene!, ambiance: 'interieur' } });
    purgeClockEffects(g, banc.setState);
    expect(perils()).toEqual([0, 0]);
  });
});
