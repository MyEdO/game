/**
 * #7465 — la mort d'un familier éprouve son maître, celle du maître éprouve son familier : un Test de Calme, des Blessures
 * sans Endurance ni Armure sur un échec, un Trauma sauf d'une maladie, une fois par mort et où que soient l'un et l'autre.
 * Joué par le balayage des morts (`constaterLesMisesHorsDeCombat`), par le voyage, le naufrage, l'interlude et par les verbes du groupe. ADE3 70 l.49
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { rangeesNommees } from '../data/effectTables';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { COND, poserLEtat } from '../engine/conditions';
import { sourceDeLaGraine } from './rollSeam';
import { contractDisease } from '../engine/disease';
import { enJours } from '../engine/maladie.testkit';
import { cleDeDe } from '../engine/faitsDOp';
import { constaterDeces } from '../engine/fortune';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { choixParDefaut, naitreEnPersonnage } from '../engine/naissanceDuFamilier';
import { partageLaVie, type Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/test-fixture';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { lesDesA } from './battleRng.testkit';
import { draineEtapes, type ChoisitCle } from './cascade.testkit';
import { constaterLesMisesHorsDeCombat, finalizeBattle } from './combat/finDeCombat';
import { touchActors } from './combatOrParty';
import { avecLaPosition } from './compagnies';
import { jouerLOpDeLaBete } from './incidentsDeBetes';
import { inBattleId, porteurParId } from './monde/combatants';
import { emptyScene } from './monde/scene';
import type { CascadeStep } from './pendings/cascade';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { refusGestePossession, sinistrerLesCoques } from './possessionsFlow';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { sleepParty } from './restFlow';
import { beginShipwreck } from './shipwreck';
import { siegeDe } from './sieges';
import { idDuTest, testOuvert } from './testDeScene.testkit';

type Bete = Possession & { nature: 'bete' };

let banc: Banc;
beforeEach(() => {
  banc = ouvrirLeBanc();
  g().ensemencerLeTirage(7);
});

const g = () => banc.getState();
const cat = () => g().catalogue;
const heros = (label: string, seed: number, speciesId = 'humains-reiklander') => createHero({ idNeuf: idsDeTest, speciesId, careerId: 'soldat', label, seed }, cat());
const lien = () => collectionDuCatalogue('traits', cat()).find((t) => t.capabilities?.lienDeVie)!.id;
const AU_LIEU = { kind: 'au-lieu', ref: { lieu: lieuDeTest('ubersreik') } } as const;

/** Un animal doué né en Personnage, lié à `ownerId` ; `learnedTraits: []` : sans lien. */
const familier = (ownerId: string, plus: Partial<Bete> = {}): Bete => {
  const f = collectionDuCatalogue('creatures', cat()).find((c) => c.especeDeNaissance && c.specialisationDeDressage)!;
  const bete: Bete = { uid: 'pos-a', nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: f.id }, learnedTraits: [lien()], ...plus };
  return naitreEnPersonnage(bete, choixParDefaut(entreeDe('species', f.especeDeNaissance!.id, cat())!, cat()), sourceDeLaGraine, cat());
};
const poser = (maitre: Combatant, bete: Bete, { enCombat = false } = {}) => {
  banc.setState({ party: [maitre, heros('Autre', 2)] });
  if (enCombat) g().lancerLaScene(testScene());
  banc.setState({ possessions: [bete] });
  if (!enCombat) return;
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
};
const porteur = (id: string) => porteurParId(g(), id)!;
const possession = () => g().possessions.find((p) => p.uid === 'pos-a') as Bete | undefined;

const tuer = (id: string) => {
  constaterDeces(porteur(id), { genre: 'coup' }, null, [], cat());
  banc.setState(touchActors(g()));
  constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
};
const etapes = (): readonly CascadeStep[] => g().pendingCascade?.participants ?? [];
/** L'épreuve : l'étape d'un Test de Calme déclenché en rencontre, celle d'un Test subi hors d'elle. */
const estLEpreuve = (e: CascadeStep) => (e.kind === 'testDeclenche' && !!e.teste && 'skill' in e.teste && e.teste.skill?.id === 'calme') || e.kind === 'testDeScene';
const SUITES = ['traitDeTraumatisme', 'destinDeLaSurvivante'];
const nommees = (id: string, de: readonly CascadeStep[]) => de.filter((e) => e.actorId === id && (estLEpreuve(e) || SUITES.includes(e.kind))).map((e) => (estLEpreuve(e) ? 'epreuve' : e.kind));
const duLien = (id: string) => nommees(id, etapes());
const difficulteDeLEpreuve = (id: string) => {
  const e = etapes().find((x) => estLEpreuve(x) && x.actorId === id)!;
  return e.kind === 'testDeScene' ? testOuvert(g())!.difficulty : e.difficulty;
};
const PREMIER: ChoisitCle = (e) => e.defaultChoice ?? e.options?.[0].key;
/** Joue tout ce que la mort ouvre, le Test à l'issue `reussi`, la survivante selon `esprit`. */
const jouer = (reussi: boolean, choisir: ChoisitCle = PREMIER) => {
  const de = reussi ? 1 : 100;
  const jouees: CascadeStep[] = [];
  for (let i = 0; i < 40 && g().pendingCascade; i++) {
    const p = g().pendingCascade!;
    const cur = p.participants[p.cursor];
    if (cur?.kind === 'testDeScene') {
      jouees.push(cur);
      g().jetLancer('cascade', idDuTest(g()));
      g().jetImposerLeResultat('cascade', de, idDuTest(g()));
      g().jetValider('cascade');
    } else jouees.push(...draineEtapes(banc.getState, 1, (e) => (estLEpreuve(e) ? de : undefined), choisir));
  }
  return jouees;
};
const devenirEsprit: ChoisitCle = (e) => (e.kind === 'destinDeLaSurvivante' ? 'esprit' : PREMIER(e));

describe('la mort du familier éprouve son maître (ADE3 70 l.49)', () => {
  it.each([
    ['hors combat', { enCombat: false }, {}],
    ['en combat', { enCombat: true }, {}],
    ['laissé à un lieu', { enCombat: false }, { location: AU_LIEU }],
    ['laissé à un lieu, maître en combat', { enCombat: true }, { location: AU_LIEU }],
  ] as const)('%s : un Test de Calme et un Trauma, une seule fois ; il reste au registre, mort', (_cas, ou, plus) => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id, plus), ou);
    tuer('pos-a');
    expect(duLien(maitre.id)).toEqual(['epreuve', 'traitDeTraumatisme']);
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    jouer(true);
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(duLien(maitre.id)).toEqual([]);
    expect(porteur(maitre.id).psychTraits).toHaveLength(1);
    if (ou.enCombat) finalizeBattle(banc.getState, banc.setState);
    expect(possession()).toMatchObject({ destroyed: true });
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(duLien(maitre.id)).toEqual([]);
  });

  it.each([['humains-reiklander', 'difficile'], ['hauts-elfes', 'intermediaire'], ['elfes-sylvains', 'intermediaire']] as const)('%s : %s', (espece, attendue) => {
    const maitre = heros('Maître', 1, espece);
    poser(maitre, familier(maitre.id));
    tuer('pos-a');
    expect(difficulteDeLEpreuve(maitre.id)).toBe(attendue);
  });

  it.each([[true, 0, 0], [false, 2, 20]] as const)('réussi %s : entre %i et %i Blessures, un Trauma', (reussi, min, max) => {
    const nu = heros('Maître', 1);
    nu.characteristics = { ...nu.characteristics, force: 90, endurance: 90, 'force-mentale': 90 };
    const maitre = { ...nu, wounds: blessuresDeBase(36, 36, nu) };
    maitre.armour = { tete: 5, brasG: 5, brasD: 5, corps: 5, jambeG: 5, jambeD: 5 };
    const vues = new Set<number>();
    for (let graine = 1; graine <= 8; graine++) {
      poser(structuredClone(maitre), familier(maitre.id));
      seedBattleRng(graine);
      g().ensemencerLeTirage(graine);
      tuer('pos-a');
      jouer(reussi);
      const perdues = 36 - porteur(maitre.id).wounds.current;
      expect(perdues).toBeGreaterThanOrEqual(min);
      expect(perdues).toBeLessThanOrEqual(max);
      vues.add(perdues);
      expect(porteur(maitre.id).psychTraits).toHaveLength(1);
    }
    if (!reussi) expect(Math.min(...vues), 'sous le Bonus d’Endurance et l’Armure : rien n’est retranché').toBeLessThan(14);
  });

  it.each([false, true])('un maître Inconscient est éprouvé et traumatisé (en combat : %s)', (enCombat) => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id), { enCombat });
    poserLEtat(porteur(maitre.id), COND.inconscient, 1, cat(), { auteur: null });
    tuer('pos-a');
    expect(duLien(maitre.id)).toEqual(['epreuve', 'traitDeTraumatisme']);
    jouer(false);
    expect(porteur(maitre.id).psychTraits).toHaveLength(1);
  });

  it('une bête ordinaire meurt sans éprouver son propriétaire ; un maître déjà mort n’est pas éprouvé', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id, { learnedTraits: [] }));
    tuer('pos-a');
    expect(possession()).toMatchObject({ destroyed: true });
    expect(etapes()).toEqual([]);
    poser({ ...maitre, dead: true, mortNotifiee: true }, familier(maitre.id));
    tuer('pos-a');
    expect(etapes()).toEqual([]);
  });

  it('en voyage : morte d’épuisement, elle éprouve son maître ; abandonnée la patte brisée, elle se tait (EDOC 07 l.146, l.163)', () => {
    const vues = { morte: 0, abandonnee: 0 };
    for (let graine = 1; graine <= 60 && !(vues.morte && vues.abandonnee); graine++) {
      banc = ouvrirLeBanc();
      reglerLaPartie('voyage-allures', true);
      seedBattleRng(graine);
      const maitre = { ...heros('Maître', 1), wounds: blessuresDeBase(90) }; // une chute de selle n'ouvre aucune Critique
      banc.setState({ party: [maitre] });
      const scene = (id: string) => ({ ...emptyScene('scene-test', 10, 10), id, label: id });
      const [pa, pb] = [lieuDeTest('pa'), lieuDeTest('pb')];
      g().chargerLeProjet({
        scenes: [scene('lieu-a'), scene('lieu-b')], entryId: 'lieu-a', projet: null,
        worldMap: {
          id: 'carte', label: 'Carte',
          places: [{ id: pa, label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a' } }, { id: pb, label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b' } }],
          routes: [{ id: 'r1', a: { id: pa }, b: { id: pb }, km: 80, modes: ['pied'], perilDie: 0 }],
        },
      });
      const bete: Bete = { uid: 'pos-a', nature: 'bete', ownerId: maitre.id, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'chien-de-trait' }, learnedTraits: ['dresse-monture', lien()] };
      banc.setState({ possessions: [bete] });
      g().partirEnVoyage('r1', 'monture', { allure: 'galop' });
      const avant = nommees(maitre.id, draineEtapes(banc.getState, 40, undefined, PREMIER));
      if (!possession()!.destroyed) continue;
      constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
      const eprouve = [...avant, ...nommees(maitre.id, draineEtapes(banc.getState, 40, undefined, PREMIER))];
      const morte = !!possession()!.corps?.dead;
      vues[morte ? 'morte' : 'abandonnee']++;
      expect(possession()!.corps?.deces).toEqual(morte ? { genre: 'effet', source: { kind: 'etat', id: COND.extenue }, a: expect.any(Number) } : undefined);
      expect(eprouve, `graine ${graine}`).toEqual(morte ? ['epreuve', 'traitDeTraumatisme'] : []);
    }
    expect(vues.morte).toBeGreaterThan(0);
    expect(vues.abandonnee).toBeGreaterThan(0);
  });
});

describe('la cause de la mort (ADE3 70 l.49)', () => {
  const sansDestin = (bete: Bete, plus: Bete['corps'] = {}): Bete => ({ ...bete, corps: { ...bete.corps, fate: 0, ...plus } });

  it.each([['la bête', 'pos-a'], ['le maître', 'maitre']] as const)('%s meurt de maladie : le Test de Calme reste dû à l’autre, sans Trauma', (_cas, qui) => {
    const maitre = heros('Maître', 1);
    maitre.fate = 0;
    const maladie = contractDisease('infection-du-sang', { incubation: 'instant', duration: enJours(30) }, cat())!;
    const parLaBete = qui === 'pos-a';
    if (!parLaBete) maitre.diseases = [maladie];
    poser(maitre, sansDestin(familier(maitre.id), parLaBete ? { diseases: [maladie] } : {}));
    const mort = () => (parLaBete ? possession()!.corps : porteur(maitre.id));
    for (let nuit = 0; nuit < 12 && !mort()?.dead; nuit++) lesDesA(9, 96, () => { sleepParty(banc.getState, banc.setState, 1, { fedDaily: 'offert' }); draineEtapes(banc.getState, 40, undefined, PREMIER); });
    expect(mort()).toMatchObject({ dead: true, deces: { genre: 'maladie', maladieId: 'infection-du-sang' } });
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    const eprouve = parLaBete ? maitre.id : 'pos-a';
    expect(duLien(eprouve)).toEqual(['epreuve']);
    jouer(false);
    expect(porteur(eprouve).psychTraits ?? []).toEqual([]);
    expect(porteur(eprouve).wounds.current).toBeLessThan(porteur(eprouve).wounds.max);
  });

  it('l’animal domestique malade de l’interlude meurt de maladie (LDB 22 l.103)', () => {
    const rangee = 'animal-domestique-malade';
    const op = rangeesNommees().find((r) => r.rangee.id === rangee)!.rangee.ops!.find((o) => o.op === 'incidentDeBete')!;
    const maitre = heros('Maître', 1);
    poser(maitre, sansDestin(familier(maitre.id)));
    jouerLOpDeLaBete(banc.getState, banc.setState, op, [maitre.id], rangee, 'pos-a');
    draineEtapes(banc.getState, 1, () => 100, PREMIER);
    expect(possession()).toMatchObject({ destroyed: true, corps: { dead: true, deces: { genre: 'maladie' } } });
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(duLien(maitre.id)).toEqual(['epreuve']);
  });

  const naufrager = (maitre: Combatant, de: number) => {
    const jouees: CascadeStep[] = [];
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), cargo: [] } });
    beginShipwreck(banc.getState, banc.setState);
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(duLien(maitre.id), 'rien avant que le sort du maître soit joué').toEqual([]);
    for (let i = 0; i < 20 && !g().document; i++) {
      jouees.push(...draineEtapes(banc.getState, 1, (e) => (e.actorId === maitre.id ? de : 1), PREMIER));
      constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    }
    expect(jouees.map((e) => e.kind)).toEqual(['naufrageNatation', 'naufrageNatation']);
    expect(possession()).toMatchObject({ destroyed: true, corps: { dead: true, deces: { genre: 'noyade' } } });
  };

  it('au naufrage, la bête se noie : le maître rescapé est éprouvé et traumatisé, une fois, sa nage jouée (MDG 13 l.674)', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    naufrager(maitre, 1);
    expect(duLien(maitre.id)).toEqual(['epreuve', 'traitDeTraumatisme']);
    jouer(true);
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(etapes()).toEqual([]);
    expect(porteur(maitre.id).psychTraits).toHaveLength(1);
  });

  it('au naufrage qui noie aussi le maître, ni l’un ni l’autre n’est éprouvé', () => {
    const maitre = { ...heros('Maître', 1), fate: 0 };
    poser(maitre, familier(maitre.id));
    naufrager(maitre, 100);
    expect(porteur(maitre.id)).toMatchObject({ dead: true, deces: { genre: 'noyade' } });
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(etapes()).toEqual([]);
  });

  it('au sinistre d’une coque à quai, la bête embarquée se noie, la coque ignore la cause (Lustria 87 l.35)', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    const coque: Possession = {
      uid: 'pos-n', nature: 'navire', ownerId: maitre.id, location: AU_LIEU, items: [], vehicleId: 'cogue',
      jauges: moralDeTest(),
    };
    banc.setState({ ...avecLaPosition(g(), AU_LIEU.ref), possessions: [coque, { ...possession()!, location: { kind: 'embarquee', hostUid: 'pos-n' } }] });
    sinistrerLesCoques(banc.getState, banc.setState, 100, new Map([[cleDeDe(0, 'coque'), 1]]), undefined);
    expect(g().possessions).toMatchObject([{ destroyed: true }, { destroyed: true, corps: { dead: true, deces: { genre: 'noyade' } } }]);
    expect(g().possessions[0]).not.toHaveProperty('corps');
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(duLien(maitre.id)).toEqual(['epreuve', 'traitDeTraumatisme']);
  });

  it('morte au combat, elle garde sa mort et ses gardes de constat, sauvegarde comprise : aucune épreuve rejouée', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id), { enCombat: true });
    tuer('pos-a');
    jouer(true);
    finalizeBattle(banc.getState, banc.setState);
    banc.setState({ battle: null });
    const constatee = { destroyed: true, corps: { dead: true, deces: { genre: 'coup' }, slainNotified: true, mortNotifiee: true } };
    expect(possession()).toMatchObject(constatee);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(possession()).toMatchObject(constatee);
    expect(duLien(maitre.id)).toEqual([]);
  });
});

describe('la mort du maître éprouve son familier (ADE3 70 l.49)', () => {
  it.each([
    ['hors combat', { enCombat: false }, {}],
    ['en combat', { enCombat: true }, {}],
    ['laissé à un lieu, maître en combat', { enCombat: true }, { location: AU_LIEU }],
    ['laissé à un lieu', { enCombat: false }, { location: AU_LIEU }],
  ] as const)('%s : le Test Difficile de la bête, son Trauma, gardés par la possession', (_cas, ou, plus) => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id, plus), ou);
    tuer(maitre.id);
    expect(duLien('pos-a').slice(0, 2)).toEqual(['epreuve', 'traitDeTraumatisme']);
    expect(difficulteDeLEpreuve('pos-a')).toBe('difficile');
    jouer(true);
    expect(porteur('pos-a').psychTraits).toHaveLength(1);
    if (ou.enCombat) finalizeBattle(banc.getState, banc.setState);
    expect(possession()!.corps?.psychTraits).toHaveLength(1);
    expect(possession()!.destroyed).toBeFalsy();
  });

  it('l’échec la blesse', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id, { location: AU_LIEU }));
    const avant = porteur('pos-a').wounds.current;
    tuer(maitre.id);
    jouer(false);
    expect(porteur('pos-a').wounds.current).toBeLessThan(avant);
  });

  it('chaque familier du mort est éprouvé, jamais la bête ordinaire ni celle d’un autre', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    const autre = g().party[1].id;
    banc.setState({ possessions: [familier(maitre.id), familier(maitre.id, { uid: 'pos-b' }), familier(maitre.id, { uid: 'pos-c', learnedTraits: [] }), familier(autre, { uid: 'pos-d' })] });
    tuer(maitre.id);
    expect(etapes().filter(estLEpreuve).map((e) => e.actorId)).toEqual(['pos-a', 'pos-b']);
    expect(etapes().filter((e) => e.kind === 'traitDeTraumatisme').map((e) => e.actorId)).toEqual(['pos-a', 'pos-b']);
  });

  it('le Trauma de la bête a un choix par défaut, tranché par le siège qui tient le maître', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    banc.setState({ net: { ...g().net, mode: 'hote', mySeat: 0, ownership: { [maitre.id]: 1 }, slots: [0, 1, 0, 0] } });
    tuer(maitre.id);
    const trauma = etapes().find((e) => e.kind === 'traitDeTraumatisme')!;
    expect(trauma.options!.map((o) => o.key)).toContain(trauma.defaultChoice);
    expect(siegeDe(g(), trauma.actorId!)).toBe(1);
  });
});

describe('la survivante (ADE3 70 l.49)', () => {
  const avecDestin = (maitre: Combatant, fate: number, plus: Partial<Bete> = {}) => {
    const nee = familier(maitre.id, plus);
    return { ...nee, corps: { ...nee.corps, fate } } as Bete;
  };

  it.each<[boolean, Partial<Bete>]>([[false, {}], [true, {}], [true, { location: AU_LIEU }]])('qui dépense un Destin quitte le groupe sans mourir (en combat : %s)', (enCombat, plus) => {
    const maitre = heros('Maître', 1);
    poser(maitre, avecDestin(maitre, 1, plus), { enCombat });
    tuer(maitre.id);
    const jouees = jouer(true, devenirEsprit);
    expect(jouees.map((e) => e.kind)).toContain('destinDeLaSurvivante');
    expect(possession()).toMatchObject({ destroyed: true });
    expect(possession()!.corps?.dead).toBeFalsy();
    if (enCombat && !plus.location) expect(inBattleId(g().battle, 'pos-a')?.outOfRencontre).toBeTruthy();
    expect(g().journal.concat((g().battle?.log ?? []).map((l) => l.entree)).filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession')).toHaveLength(1);
    if (enCombat) finalizeBattle(banc.getState, banc.setState);
    expect(possession()!.corps?.fate ?? 0).toBe(0);
    expect(possession()!.corps?.dead).toBeFalsy();
  });

  it.each([['sans Destin', 0], ['qui garde son Destin', 1]] as const)('%s reste, et passe à l’héritier en bête ordinaire', (_cas, fate) => {
    const maitre = heros('Maître', 1);
    poser(maitre, avecDestin(maitre, fate));
    tuer(maitre.id);
    expect(duLien('pos-a').includes('destinDeLaSurvivante')).toBe(fate > 0);
    jouer(true);
    expect(possession()!.destroyed).toBeFalsy();
    expect(partageLaVie(possession()!, cat())).toBe(true);
    const heritier = g().party[1].id;
    g().renvoyerLeHeros(maitre.id);
    expect(possession()).toMatchObject({ ownerId: heritier });
    expect(partageLaVie(possession()!, cat())).toBe(false);
    expect(possession()!.corps?.psychTraits).toHaveLength(1);
  });
});

describe('la bête liée ne se sépare pas de son maître', () => {
  it('elle ne se cède pas, le refus le dit ; une bête ordinaire s’abandonne sans épreuve', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    expect(refusGestePossession(g(), 'pos-a', { kind: 'abandonner' })).toEqual({ motif: 'lieeASonMaitre' });
    g().cederLaPossession('pos-a');
    expect(possession()!.destroyed).toBeFalsy();
    poser(maitre, familier(maitre.id, { learnedTraits: [] }));
    g().cederLaPossession('pos-a');
    expect(possession()!.destroyed).toBe(true);
    expect(etapes()).toEqual([]);
  });

  it('elle part avec un maître renvoyé, sans épreuve ; la bête ordinaire reste à l’héritier', () => {
    const maitre = heros('Maître', 1);
    poser(maitre, familier(maitre.id));
    banc.setState({ possessions: [...g().possessions, familier(maitre.id, { uid: 'pos-b', learnedTraits: [] })] });
    const heritier = g().party[1].id;
    g().renvoyerLeHeros(maitre.id);
    expect(g().possessions.map((p) => [p.uid, p.ownerId])).toEqual([['pos-b', heritier]]);
    expect(etapes()).toEqual([]);
  });
});
