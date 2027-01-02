/**
 * L'ADVERSAIRE DE TAVERNE À FICHE (#1279 S4-b) — un PNJ de la SCÈNE joue de SA fiche, jamais d'une
 * valeur nue recopiée.
 *
 * Le RAW authore ce cas deux fois, et c'est un PNJ NOMMÉ qui propose la partie, jamais une abstraction :
 *  · `NADJ 14 l.82` — « Elle jouera une partie de L'Impératrice écarlate avec quiconque lui propose,
 *    la mise de départ étant d'1 pistole par partie. »
 *  · `EDO 09 l.121` — « il leur propose une partie d'Impératrice Écarlate, un jeu de cartes populaire
 *    dans l'Empire, pour passer le temps. »
 *
 * CE QUE CES TESTS VERROUILLENT : la valeur de Test de l'adversaire est DÉRIVÉE de sa fiche par les
 * collecteurs canoniques (`tavernGameValue` → `testValue`, avances comprises) — donc deux PNJ aux
 * avances différentes ne jouent PAS la même valeur, et aucun ne joue celle du challenger.
 *
 * HORS PÉRIMÈTRE, DIT (#1279 S4-c) : ce que la partie ÉCRIRAIT sur cette fiche (États d'attrition,
 * bourse) ne s'y dépose pas — la dérivation est éphémère, faute de registre de Combatants persistants
 * hors combat. Aucun test ici ne le simule.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { findTavernGameById } from '../engine/tavernGame';
import { jouerALaTaverne, refusDAdversaire, refusDeJouer, tavernGameValue, tavernNpcOffers, taverneEnVue } from './tavernFlow';
import { type TavernPayload } from './taverne/partie';
import { verserEnBourse } from './bourse.testkit';
import { nomDe } from '../engine/nom';
import { sceneNpc } from './monde/sceneNpc';
import { activeSequence, sequenceDefOf } from './sequenceCore';
import { applierDe } from './cascade';
import type { CascadeStep } from './pendings/cascade';
import { applyEffects } from './effets/effets';
import { fixtureText } from '../i18n/fixtureText';
import type { Combatant } from '../engine/types';
import { presetDuNarratif } from './monde/resolveursDuNarratif';
import { emptyNarratif } from './monde/campaignNarratif';
import type { PresetPnj } from '../data/schemas/defs-scenes/narratif';
import type { SceneEntity } from './monde/scene';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
/** Le résolveur de preset du narratif chargé sur le banc. */
const presetPnjById = (id: string) => presetDuNarratif(get().campaignNarratif)(id);

/** Une entité de scène `personnage` à statbloc AUTHORÉ. `CustomStatblock.skills` porte la valeur de
 *  Test FINALE (`SkillRef`) ; les avances s'en dérivent au spawn (valeur − Caractéristique) — c'est donc
 *  bien une FICHE que l'on pose, pas un nombre de Test posé à la main sur la partie. */
function pnjDeScene(id: string, label: string, pariFinal: number, offre?: { id: string; stakeBrass?: number }) {
  return {
    id, kind: 'personnage' as const, pos: { x: 2, y: 2 }, label,
    statblock: {
      type: 'statblock' as const,
      label,
      char: {
        'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30,
        agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
      },
      skills: [{ id: 'pari', value: pariFinal }],
    },
    ...(offre ? { tavernGame: offre } : {}),
  };
}

function poseScene(entities: ReturnType<typeof pnjDeScene>[]): void {
  const party = tousLesHerosDeScenario(idsDeTest).slice(0, 2) as Combatant[];
  set({ party, scene: { ...emptyScene('scene-test'), entities }, battle: null, sequence: null, pendingCascade: null });
}

describe('#1279 S4-b — l’adversaire de taverne à FICHE', () => {
  
  it('sa valeur de jeu est DÉRIVÉE de sa fiche : deux PNJ aux avances de Pari différentes ne jouent pas la même', () => {
    poseScene([pnjDeScene('pnj-fort', 'Plantule', 70), pnjDeScene('pnj-faible', 'Un quidam', 30)]);
    const jeu = findTavernGameById('dominos')!;
    const fort = sceneNpc(get().scene, 'pnj-fort', presetPnjById, sourceDeLaGraine)!;
    const faible = sceneNpc(get().scene, 'pnj-faible', presetPnjById, sourceDeLaGraine)!;

    expect(tavernGameValue(fort, jeu)).toBe(tavernGameValue(faible, jeu) + 40);
    // …et surtout : ce ne sont PAS des valeurs de table, ce sont des lectures de fiche.
    expect(tavernGameValue(faible, jeu)).toBe(30);
    const vif = { ...faible, characteristics: { ...faible.characteristics, initiative: 90 } };
    expect(tavernGameValue(vif, { ...jeu, characteristic: 'initiative' }), 'la Compétence jetée, sur sa Caractéristique').toBe(30);
  });

  it('la partie ouverte contre lui porte SA valeur et SON nom — jamais un id brut ni une valeur saisie', () => {
    poseScene([pnjDeScene('pnj-plantule', 'Plantule', 55)]);
    const jeu = findTavernGameById('dominos')!;
    const challenger = get().party[0]!;

    jouerALaTaverne(get, set, challenger.id, { gameId: 'dominos', opponent: { nature: 'pnj', id: 'pnj-plantule' } });

    const seq = activeSequence<{ opponentValue: number; opponentName: string; opponentId?: string }>(get)!;
    expect(seq.chargeUtile.opponentId).toBe('pnj-plantule');
    expect(seq.chargeUtile.opponentName).toBe('Plantule');
    expect(seq.chargeUtile.opponentValue).toBe(tavernGameValue(sceneNpc(get().scene, 'pnj-plantule', presetPnjById, sourceDeLaGraine)!, jeu));
    expect(seq.chargeUtile.opponentValue).toBe(55);
  });

  it('la valeur du PNJ est la SIENNE, pas celle du challenger (le défaut de l’adversaire abstrait)', () => {
    poseScene([pnjDeScene('pnj-plantule', 'Plantule', 55)]);
    const challenger = get().party[0]!;
    const jeu = findTavernGameById('dominos')!;

    jouerALaTaverne(get, set, challenger.id, { gameId: 'dominos', opponent: { nature: 'pnj', id: 'pnj-plantule' } });
    const seq = activeSequence<{ opponentValue: number }>(get)!;

    expect(seq.chargeUtile.opponentValue).not.toBe(tavernGameValue(challenger, jeu));
  });

  it('la SCÈNE décide : `tavernGame` sur l’entité déclare le jeu et la mise de départ (patron `NADJ 14 l.82`)', () => {
    poseScene([
      pnjDeScene('pnj-plantule', 'Plantule', 55, { id: 'dominos', stakeBrass: 12 }),
      pnjDeScene('pnj-muet', 'Un buveur', 35),
    ]);

    const offres = tavernNpcOffers(get().scene, presetPnjById);
    expect(offres).toHaveLength(1);
    expect(offres[0]).toMatchObject({ id: 'pnj-plantule', label: 'Plantule', gameId: 'dominos', stakeBrass: 12 });
  });

  /** MUTATION : asseoir le PNJ en héros du groupe (`jouerALaTaverne`, `potSeats`). NADJ 55 l.7, NADJ 68 l.7 */
  it.each(['al-zahr', 'imperatrice-ecarlate'] as const)('%s : le PNJ s’assied en habitué de la salle, dont la mise suit toujours', (gameId) => {
    poseScene([pnjDeScene('pnj-plantule', 'Plantule', 55)]);
    const challenger = get().party[0]!;
    verserEnBourse(get, set, challenger.id, { gold: 0, silver: 0, brass: 100 });
    jouerALaTaverne(get, set, challenger.id, { gameId, opponent: { nature: 'pnj', id: 'pnj-plantule' }, stakeBrass: 10 });
    const p = activeSequence<TavernPayload>(get)!.chargeUtile;
    expect(p.seats!.map((s) => [s.label, s.hero])).toEqual([[nomDe(challenger), true], ['Plantule', false]]);
    expect(p.out ?? []).toEqual([]);
  });

  it('un id qui ne désigne aucun PNJ de scène n’ouvre AUCUNE partie (jamais un repli silencieux sur une valeur)', () => {
    poseScene([pnjDeScene('pnj-plantule', 'Plantule', 55)]);
    const challenger = get().party[0]!;

    jouerALaTaverne(get, set, challenger.id, { gameId: 'dominos', opponent: { nature: 'pnj', id: 'pnj-fantome' } });

    expect(activeSequence(get)).toBeNull();
    expect(get().refus?.raison).toEqual({ motif: 'adversaireAbsent', jeu: { id: 'dominos' } });
  });
});

describe('#1906 — une partie REFUSÉE le dit à l’écran, jamais un retour muet', () => {
  beforeEach(() => { poseScene([]); });

  it('jeu inconnu', () => {
    jouerALaTaverne(get, set, get().party[0]!.id, { gameId: 'jeu-fantome', opponent: { nature: 'profil', id: 'humain' } });
    expect(activeSequence(get)).toBeNull();
    expect(get().refus?.raison).toEqual({ motif: 'jeuInconnu', id: 'jeu-fantome' });
  });

  it('partie déjà en cours : la seconde se refuse, la première reste', () => {
    const [a] = get().party;
    jouerALaTaverne(get, set, a!.id, { gameId: 'dominos', opponent: { nature: 'profil', id: 'humain' } });
    const ouverte = activeSequence(get);
    jouerALaTaverne(get, set, a!.id, { gameId: 'dominos', opponent: { nature: 'profil', id: 'humain' } });
    expect(get().refus?.raison).toEqual({ motif: 'partieDejaEnCours' });
    expect(activeSequence(get)).toBe(ouverte);
  });

  it.each([
    ['jeu d’équipe contre un héros', 'middenball', { nature: 'heros', id: 'heros-parti' }, { motif: 'equipeContreLaSalle' }],
    ['jeu d’équipe sans coéquipier', 'middenball', { nature: 'profil', id: 'humain' }, { motif: 'equipeSansCoequipier', jeu: { id: 'middenball' } }],
  ] as const)('%s', (_cas, gameId, opponent, refus) => {
    expect(refusDeJouer(get(), get().party[0]!.id, { gameId, opponent })).toEqual(refus);
  });

  it('coéquipier dans un jeu à deux ; aucun compagnon en face ; personne dans la salle', () => {
    const [a] = get().party;
    expect(refusDeJouer(get(), a!.id, { gameId: 'dominos', opponent: { nature: 'profil', id: 'humain' }, allyProfil: 'humain' })).toEqual({ motif: 'coequipierHorsEquipe', jeu: { id: 'dominos' } });
    expect(refusDAdversaire(get(), 'dominos', a!.id, 'pnj')).toEqual({ motif: 'personneDansLaSalle' });
    set({ party: [a!] });
    expect(refusDAdversaire(get(), 'dominos', a!.id, 'heros')).toEqual({ motif: 'aucunCompagnon' });
  });

  it('challenger sorti du groupe', () => {
    jouerALaTaverne(get, set, 'heros-parti', { gameId: 'dominos', opponent: { nature: 'profil', id: 'humain' } });
    expect(activeSequence(get)).toBeNull();
    expect(get().refus?.raison).toEqual({ motif: 'challengerAbsent', jeu: { id: 'dominos' } });
  });

  it('adversaire héros sorti du groupe', () => {
    jouerALaTaverne(get, set, get().party[0]!.id, { gameId: 'dominos', opponent: { nature: 'heros', id: 'heros-parti' } });
    expect(activeSequence(get)).toBeNull();
    expect(get().refus?.raison).toEqual({ motif: 'adversaireAbsent', jeu: { id: 'dominos' } });
  });

  it('socle : un challenger disparu en cours de séquence LÈVE, jamais une manche muette', () => {
    jouerALaTaverne(get, set, get().party[0]!.id, { gameId: 'dominos', opponent: { nature: 'profil', id: 'humain' } });
    const seq = activeSequence(get);
    expect(seq).not.toBeNull();
    const orpheline = { ...seq!, chargeUtile: { ...(seq!.chargeUtile as object), challengerId: 'heros-parti' } };
    expect(() => sequenceDefOf(orpheline)!.manche(get, orpheline)).toThrow(/manche de taverne — challenger/);
  });

  it('étape `taverneBoisson` sans lanceur : erreur nommée, jamais un id affiché pour nom', () => {
    const step: CascadeStep = { id: 'pinte', kind: 'taverneBoisson', label: fixtureText('Pinte'), actorId: get().party[0]!.id, result: { roll: 90, target: 40, sl: drFixe(-5), success: verdictFixe(false) } };
    expect(() => applierDe('taverneBoisson')!(get, set, step, undefined, { steps: [step], index: 0 })).toThrow(/taverneBoisson.*torchonRate/);
  });

  it('profil de coéquipier inconnu', () => {
    const jeu = findTavernGameById('middenball')!;
    jouerALaTaverne(get, set, get().party[0]!.id, { gameId: jeu.id, opponent: { nature: 'profil', id: 'humain' }, allyProfil: 'profil-fantome' });
    expect(activeSequence(get)).toBeNull();
    expect(get().refus?.raison).toEqual({ motif: 'coequipierSansProfil', jeu: { id: 'middenball' }, profil: { id: 'profil-fantome' } });
  });
});

/**
 * LE CAS RÉELLEMENT LIVRÉ (#1279 S4-b) — un PNJ nommé de campagne porte son profil par `presetId`,
 * et n'a NI `ref` NI `statblock`. Les cas synthétiques ci-dessus (tous à `statblock`) étaient
 * AVEUGLES à cette forme : sans routage du preset, `spawnEnemy` tombait en branche « ref absente » et
 * rendait une fiche vide au nom générique — l'adversaire à fiche redevenait l'adversaire nu.
 */
describe('#1279 S4-b — le PNJ authoré par PRESET (forme réelle de la campagne)', () => {
  /** Un profil de preset : Pari `pari`, toutes Caractéristiques à 30. */
  const preset = (id: string, label: string, pari: number): PresetPnj => ({
    id, base: { id: 'humain' }, source: { book: 'LDB', page: 0 },
    profil: {
      label, optionals: [],
      char: { M: 4, 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30, B: 12 },
      traits: [], skills: [{ id: 'pari', value: pari }], talents: [],
    },
  });
  const NARRATIF = { ...emptyNarratif(), presetsPnj: [preset('preset-joueur', 'Joueur de dominos', 50), preset('preset-badaud', 'Badaud', 35)] };
  /** Deux PNJ à `presetId`, sans `ref` ni `statblock` : le joueur de taverne déclaré, et un badaud qui ne joue pas. */
  const ENTITES: SceneEntity[] = [
    { id: 'npc-joueur', kind: 'personnage', pos: { x: 5, y: 4 }, presetId: 'preset-joueur', label: 'Joueur de dominos', tavernGame: { id: 'dominos', stakeBrass: 24 } },
    { id: 'npc-badaud', kind: 'personnage', pos: { x: 3, y: 2 }, presetId: 'preset-badaud', label: 'Badaud' },
  ];

  it('un PNJ à `presetId` joue de SON profil de campagne — nom et Compétence, jamais un repli générique', () => {
    set({
      party: tousLesHerosDeScenario(idsDeTest).slice(0, 2) as Combatant[],
      campaignNarratif: NARRATIF,
      scene: { ...emptyScene('scene-test'), entities: ENTITES },
      battle: null, sequence: null, pendingCascade: null,
    });

    const joueur = sceneNpc(get().scene, 'npc-joueur', presetPnjById, sourceDeLaGraine);
    expect(joueur, 'le preset doit se résoudre en fiche').toBeTruthy();
    expect(joueur!.label).toBe('Joueur de dominos');
    expect(tavernGameValue(joueur!, findTavernGameById('dominos')!)).toBe(50);
  });

  it('la scène le déclare joueur de taverne, et la modale lit son jeu ET sa mise authorés', () => {
    set({
      party: tousLesHerosDeScenario(idsDeTest).slice(0, 2) as Combatant[],
      campaignNarratif: NARRATIF,
      scene: { ...emptyScene('scene-test'), entities: ENTITES },
      battle: null, sequence: null, pendingCascade: null,
    });

    const offres = tavernNpcOffers(get().scene, presetPnjById);
    expect(offres).toEqual([{ id: 'npc-joueur', label: 'Joueur de dominos', gameId: 'dominos', stakeBrass: 24 }]);
  });
});

/**
 * LE NOM VIENT DE L'ENTITÉ (L2 #1548) — un PNJ de taverne renommé par l'auteur joue et s'affiche sous
 * SON nom, jamais sous le libellé d'espèce de la fiche qu'il référence. Même invariant que l'infirmerie
 * (`projets/jeu-de-role/suites/arene-flow.hors-store.test.ts` « Prêtre ») : la fiche donne les VALEURS, l'entité donne le NOM — et il
 * est résolu par la projection UNIQUE `sceneNpc`, pas recomposé au site.
 */
describe('L2 #1548 — le PNJ de taverne RENOMMÉ garde son nom', () => {
  
  /** Entité renommée : le statbloc porte le libellé d'ESPÈCE, l'entité le nom de l'AUTEUR. */
  function pnjRenomme(id: string, nom: string, espece: string, offre?: { id: string; stakeBrass?: number }) {
    const e = pnjDeScene(id, espece, 45, offre);
    return { ...e, label: nom };
  }

  it('l’offre de la salle porte le nom de l’ENTITÉ, pas le libellé de sa fiche', () => {
    poseScene([pnjRenomme('pnj-gerta', 'Gerta la Rusée', 'Batelière', { id: 'dominos', stakeBrass: 12 })]);

    expect(sceneNpc(get().scene, 'pnj-gerta', presetPnjById, sourceDeLaGraine)!.label).toBe('Gerta la Rusée');
    expect(tavernNpcOffers(get().scene, presetPnjById)[0]).toMatchObject({ id: 'pnj-gerta', label: 'Gerta la Rusée' });
  });

  it('la manche ouverte contre lui le NOMME de son nom d’auteur, et joue les valeurs de sa fiche', () => {
    poseScene([pnjRenomme('pnj-gerta', 'Gerta la Rusée', 'Batelière')]);
    const challenger = get().party[0]!;

    jouerALaTaverne(get, set, challenger.id, { gameId: 'dominos', opponent: { nature: 'pnj', id: 'pnj-gerta' } });

    const seq = activeSequence<{ opponentName: string; opponentValue: number }>(get)!;
    expect(seq.chargeUtile.opponentName).toBe('Gerta la Rusée');
    expect(seq.chargeUtile.opponentValue).toBe(45); // Pari de la FICHE
  });
});

/**
 * LES TROIS LECTURES ÉLARGIES (`tavernActor`) — sans elles, un adversaire de SCÈNE n'est pas trouvé
 * dans `party`, et la manche le joue en figurant, sans sa fiche ni son siège.
 */
describe('#1279 S4-b — l’adversaire de scène GARDE sa rangée dans la manche', () => {
  
  it('la manche ouvre une BANDE à deux rangées (challenger + PNJ)', () => {
    poseScene([pnjDeScene('pnj-plantule', 'Plantule', 55)]);
    const challenger = get().party[0]!;

    jouerALaTaverne(get, set, challenger.id, { gameId: 'dominos', opponent: { nature: 'pnj', id: 'pnj-plantule' } });

    const rows = get().pendingCascade?.participants.flatMap((s) => s.participants ?? []) ?? [];
    expect(rows.map((r) => r.id).sort()).toEqual([challenger.id, 'pnj-plantule'].sort());
  });
});

/**
 * LE PROPOSEUR OUVRE SA TABLE (#1279, dernier delta) — quand c'est le DIALOGUE d'un PNJ qui ouvre les
 * jeux (« Volontiers, une partie ? »), la modale s'ouvre sur SON offre : le joueur qui vient
 * d'accepter n'a pas à re-désigner celui qui la lui proposait. Le déclencheur est GÉNÉRIQUE — le
 * speaker du dialogue en cours (`state.dialogue.speakerId`) s'il porte une offre (`tavernGame`) —
 * jamais un id de PNJ nommé au code.
 */
describe('#1279 — la table s’ouvre sur l’offre du PROPOSEUR', () => {
  beforeEach(() => { banc.recomposer(catalogueDuBanc({ 'jeux-de-taverne': true })); });

  it('l’Effet de dialogue du proposeur PASSE son id : la modale s’ouvre pré-sélectionnée sur lui', () => {
    poseScene([pnjDeScene('pnj-plantule', 'Plantule', 55, { id: 'dominos', stakeBrass: 12 })]);
    set({ dialogue: { dialogue: { id: 'd', start: { id: 'n1' }, nodes: [] }, nodeId: 'n1', speakerId: 'pnj-plantule' } as never });

    applyEffects(get, set, [{ type: 'openTavernGames' }]);

    expect(get().tavernGames, 'la table est ouverte').toBeTruthy();
    expect(get().tavernGames!.npcId, 'sur l’offre de CELUI QUI PARLE').toBe('pnj-plantule');
  });

  it('un `endDialogue` qui la précède dans le lot ne fait pas perdre le proposeur', () => {
    poseScene([pnjDeScene('pnj-plantule', 'Plantule', 55, { id: 'dominos', stakeBrass: 12 })]);
    set({ dialogue: { dialogue: { id: 'd', start: { id: 'n1' }, nodes: [] }, nodeId: 'n1', speakerId: 'pnj-plantule' } as never });

    applyEffects(get, set, [{ type: 'endDialogue' }, { type: 'openTavernGames' }]);

    expect(get().dialogue).toBeNull();
    expect(get().tavernGames!.npcId).toBe('pnj-plantule');
  });

  it('sa table se joue contre lui seul ; les autres tables gardent leurs profils', () => {
    poseScene([pnjDeScene('pnj-plantule', 'Plantule', 55, { id: 'dominos', stakeBrass: 12 })]);
    set({ dialogue: { dialogue: { id: 'd', start: { id: 'n1' }, nodes: [] }, nodeId: 'n1', speakerId: 'pnj-plantule' } as never });

    applyEffects(get, set, [{ type: 'openTavernGames' }]);

    const adversaires = (jeu: string) => taverneEnVue(get(), get().catalogue)!.tables.find((x) => x.id === jeu)!.joueurs[0].options.map((o) => o.valeur);
    expect(adversaires('dominos')).toEqual([{ nature: 'pnj', id: 'pnj-plantule' }]);
    expect(adversaires('al-zahr').some((v) => v.nature === 'profil')).toBe(true);
  });

  it('hors dialogue (affordance du lieu), l’ouverture reste GÉNÉRIQUE : aucun PNJ imposé', () => {
    poseScene([pnjDeScene('pnj-plantule', 'Plantule', 55, { id: 'dominos' })]);
    set({ dialogue: null });

    applyEffects(get, set, [{ type: 'openTavernGames' }]);

    expect(get().tavernGames).toBeTruthy();
    expect(get().tavernGames!.npcId, 'le joueur choisit tout').toBeUndefined();
  });

  it('un speaker SANS offre n’impose rien (le prédicat lit la donnée de la scène, pas l’identité)', () => {
    poseScene([pnjDeScene('pnj-muet', 'Un quidam', 30)]); // aucune `tavernGame`
    set({ dialogue: { dialogue: { id: 'd', start: { id: 'n1' }, nodes: [] }, nodeId: 'n1', speakerId: 'pnj-muet' } as never });

    applyEffects(get, set, [{ type: 'openTavernGames' }]);

    expect(get().tavernGames!.npcId).toBeUndefined();
  });
});

/** #1882 — un personnage SANS fiche n'a aucune valeur à opposer : la salle ne le propose pas (jamais sous
 *  son id brut), sa faute est dite à l'auteur par `validateScene`. */
describe('#1882 — la salle ne propose que des adversaires À FICHE', () => {
  
  it('un proposeur sans porteur de fiche est exclu de l’offre ; le proposeur à fiche reste', () => {
    const { statblock: _sansFiche, ...sansFiche } = pnjDeScene('pnj-vide', 'Sans fiche', 40, { id: 'dominos' });
    poseScene([pnjDeScene('pnj-gerta', 'Gerta', 45, { id: 'dominos' }), sansFiche as ReturnType<typeof pnjDeScene>]);
    expect(tavernNpcOffers(get().scene, presetPnjById).map((o) => o.id)).toEqual(['pnj-gerta']);
  });
});
