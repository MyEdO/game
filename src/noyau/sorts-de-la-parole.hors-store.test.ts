/**
 * CE QUI SE DIT, S'OUBLIE ET S'ENTEND PAR UN SORT, joué : parler aux bêtes, aux morts et aux absents, faire oublier. LDB 48 ; VDM 44 ; EDOC 13 ;
 * CRB 071 ; CRB 072 ; #6255
 */
import { attaqueImposee } from '../engine/tourImpose';
import { issueDeMarge } from '../engine/issueDeTest';
import { describe, expect, it } from 'vitest';
import { PASSE } from './laissezPasser.testkit';
import type { Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import {
  cat,
  erudit,
  jet,
  jouer,
  lancer,
  loin,
  lu,
  mage,
  ouvrir,
  pion,
  tourDe,
  type Des,
  type Lancer,
  finDuRound,
  mener,
} from './sortsJoues.testkit';
import { detourneDe, oublie } from '../engine/engagement';
import { effetAgit } from '../engine/suspension';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import { conditionDuTestSchema } from '../data/schemas/grammaire/mecanique/tests';
import { condCtx } from './bourseFlow';
import { evalCondition } from '../engine/conditionsDuFlux';
import { buildAiInput } from './combat/vueIA';
import { chooseEnemyAction } from './monde/ai';
import { applyCast } from './combat/resolutionDuSort';
import { applySurprise } from './combat/protection';
import { castTargetBlock } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { hebergerLePnjGarde } from './combatPlacement';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import { type Scene, type SceneEntity } from './monde/scene';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { registerScene } from './monde/registreDesScenes';

import { avecLaPosition } from './compagnies';
import { faitsDuLieu } from './faitsDuLieu';
import { optionsAdmises } from './combat/flowEval';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteEcrite } from './worldMap';
import { jouerLIssueDuTest } from './declenchement';
import { deDeCombat, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { draineCascade } from './cascade.testkit';
import { castBlockedBy } from '../engine/canauxDeMagie';
import { testValue } from '../engine/skills';
import { passiveMods } from '../engine/trauma';
import { drDesEffets, testStatePenalty } from '../engine/porteeDUnTest';
import { hasCondition } from '../engine/conditions';
import { ouvrirDialogue } from './dialogue';
import { pnjsAReveler } from './revelation';
import { yeuxDe } from './visionState';
import { alliesAPorteeDeVoix } from './monde/commandTeam';
import { purgeClockEffects } from './entretien/horloge';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { incomingTestLines } from '../engine/ops/passifs';
import { emptyScene } from './monde/sceneNeuve';

const INDICES = ['un', 'deux'].map((id) => ({ id, titre: `Indice ${id}`, stades: [{ id: 's', prose: 'Texte.' }] }));
const dialogue = (id: string, ...choices: object[]) => ({ id, start: { id: 'n' }, nodes: [{ id: 'n', texte: 'Texte.', speaker: { nom: id }, choix: choices }] });
const pnj = (id: string, x: number, plus: object = {}) => ({ id, kind: 'personnage', label: id, creature: { id: 'humain' }, pos: { x, y: 5 }, dialogueId: { id: `d-${id}` }, ...plus }) as unknown as SceneEntity;
const DIRE = { id: 'dire', label: 'Dire', flow: { kind: 'effet', effet: { type: 'setFlag', flag: 'dit', value: true } } };
const DONNER = { id: 'donner', label: 'Donner', flow: { kind: 'effet', effet: { type: 'giveMoney', amount: 5 } } };

/** Le groupe hors combat, dans une scène où vivent `gens`. */
const enScene = (gens: SceneEntity[], heros: Combatant[] = [mage()], plus: Partial<Scene> = {}, coeur: '4e' | '5e' = '4e') => {
  const b = ouvrir(coeur, heros, false, { entities: gens, dialogues: gens.map((g) => dialogue(`d-${g.id}`, DIRE, DONNER)), ...plus } as unknown as Partial<Scene>);
  b.setState({ campaignNarratif: { ...b.getState().campaignNarratif, indices: INDICES } as never, clues: {} });
  return b;
};
const fiche = (b: Banc, id: string) => ficheDuPnjDeScene(b.getState(), id, null)!;
/** Le mage lance `id` sur le PNJ `sur` de la scène, hébergé comme le fait le lancer hors combat. */
const lancerSurLePnj = (b: Banc, id: string, sur: string, { dr = 0, option = 0, ...des }: Lancer = {}) => {
  const qui = lu(b, 'mage'), spell = effectiveSpellOf({ spellId: id }, qui, cat(b))!, visee = pnjsAReveler(b.getState(), spell).find((c) => c.id === sur)!;
  applyCast(b.getState, b.setState, PASSE, qui, [hebergerLePnjGarde(b.getState, b.setState, b.getState().scene!.id, visee)], spell, jet(dr), false, undefined, { drDOption: option });
  jouer(b, des);
};
/** Pose le groupe au lieu d'une région de `milieu`. */
const auSite = (b: Banc, milieu: string): void => {
  const id = 'site';
  const worldMap = carteEcrite({ id: 'carte', label: 'Carte', regions: [{ id, label: id, milieux: [milieu], provenanceDesMilieux: { maison: 'fixture' } }], places: [{ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, region: { id } }], routes: [] } as never);
  b.setState({ worldMap, ...avecLaPosition(b.getState(), { lieu: lieuDeTest(id) }) });
};
/** Mène `id` en ligne droite jusqu'à la colonne `x`. */
const paroles = (b: Banc) => [...b.getState().journal, ...(b.getState().battle?.log ?? []).map((e) => e.entree)].flatMap((e) => (e.sorte === 'revelation' && e.revele.quoi === 'parole' ? [e.revele] : []));
const choixOffert = (b: Banc) => b.getState().dialogue?.dialogue.nodes[0].choix.map((c) => c.id);
const vieillir = (b: Banc, minutes: number, des?: Des) => { b.setState((s) => ({ gameTime: s.gameTime + minutes })); purgeClockEffects(b.getState, b.setState); jouer(b, des); };

describe('parler à une bête', () => {
  const BESTIAL = { traits: [{ id: 'bestial' }] } as unknown as Partial<Combatant>;

  it.each(['4e', '5e'] as const)('Langue bestiale (%s) : les bêtes en vue seules s’interrogent, chacune une fois par heure (LDB 48 l.53)', (coeur) => {
    const b = ouvrir(coeur, [mage(), pion('bete', 'ennemis', 8, BESTIAL), pion('homme', 'ennemis', 9), loin()]);
    b.setState({ campaignNarratif: { ...b.getState().campaignNarratif, indices: INDICES } as never, clues: {}, scene: { ...b.getState().scene!, triggers: [{ id: 't', flow: { kind: 'effet', effet: { type: 'revealClue', indiceId: 'un' } } }] as never } });
    lancer(b, 'langue-bestiale');
    const offerts = () => offresDesGestesOfferts(b.getState(), 'mage').filter((o) => o.refus === null).map((o) => o.geste.args);
    tourDe(b, 'mage');
    expect(offerts().map((a) => a[2])).toEqual(['bete']);
    b.getState().jouerLeGesteOffert(...(offerts()[0] as Parameters<ReturnType<typeof b.getState>['jouerLeGesteOffert']>));
    expect([paroles(b), Object.keys(b.getState().clues), offerts()]).toEqual([[{ quoi: 'parole', nom: 'bete' }], ['un'], []]);
  });

  it.each([['parler-aux-animaux', 'bete'], ['illumination-de-hoeth', 'bete']])('%s : la bête touchée répond (HEPG 37 l.101 ; HEPG 47 l.109)', (sort, cible) => {
    const b = ouvrir('4e', [mage(), pion(cible, 'ennemis', 6, BESTIAL), loin()]);
    b.setState({ campaignNarratif: { ...b.getState().campaignNarratif, indices: INDICES } as never, clues: {}, scene: { ...b.getState().scene!, triggers: [{ id: 't', flow: { kind: 'effet', effet: { type: 'revealClue', indiceId: 'un' } } }] as never } });
    lancer(b, sort, { sur: [cible] });
    expect([paroles(b), Object.keys(b.getState().clues)]).toEqual([[{ quoi: 'parole', nom: cible }], ['un']]);
  });

  it.each([[1, ['un']], [99, []]] as const)('Mots primordiaux, le Test d’Intelligence au dé %i : la bête comprise livre %j ; un Démon n’est pas de ceux qui s’entendent (HEPG 47 l.242-244)', (de, indices) => {
    const b = ouvrir('4e', [mage(), pion('bete', 'ennemis', 8, BESTIAL), pion('demon', 'ennemis', 9, { traits: [{ id: 'demoniaque' }] } as never)]);
    b.setState({ campaignNarratif: { ...b.getState().campaignNarratif, indices: INDICES } as never, clues: {}, scene: { ...b.getState().scene!, triggers: [{ id: 't', flow: { kind: 'effet', effet: { type: 'revealClue', indiceId: 'un' } } }] as never } });
    lancer(b, 'mots-primordiaux');
    tourDe(b, 'mage');
    const offerts = offresDesGestesOfferts(b.getState(), 'mage').filter((o) => o.refus === null).map((o) => o.geste.args);
    expect(offerts.map((a) => a[2])).toEqual(['bete']);
    lesDesA(de, de, () => { b.getState().jouerLeGesteOffert(...(offerts[0] as Parameters<ReturnType<typeof b.getState>['jouerLeGesteOffert']>)); jouer(b, { de }); });
    expect(Object.keys(b.getState().clues)).toEqual(indices);
  });

  it('la Condition du dialogue lit qui parle aux bêtes (LDB 48 l.53)', () => {
    const b = enScene([]);
    const lue = () => evalCondition(conditionDuTestSchema.parse({ kind: 'effetDurable', id: 'parle-aux-betes' }) as never, condCtx(b.getState), cat(b));
    expect(effetAgit(lu(b, 'mage'), 'parle-aux-betes')).toBe(false);
    lancer(b, 'langue-bestiale');
    expect([effetAgit(lu(b, 'mage'), 'parle-aux-betes'), lue()]).toEqual([true, true]);
  });
});

describe('parler à un mort, à un absent', () => {
  const tuer = (b: Banc, id: string, a: number) => b.setState((s) => ({ fichesDesPnj: [...s.fichesDesPnj, { sceneId: s.scene!.id, fiche: { ...fiche(b, id), dead: true, deces: { genre: 'coup', assaillantId: 'mage', a } } as Combatant }] }));

  it.each([[60, true], [25 * 60, false]])('Dernières paroles : mort depuis %i minutes, il parle : %s (LDB 48 l.520)', (minutes, parle) => {
    const b = enScene([pnj('mort', 6)]);
    b.setState({ gameTime: 3000 });
    tuer(b, 'mort', 3000 - minutes);
    const sort = effectiveSpellOf({ spellId: 'dernieres-paroles' }, lu(b, 'mage'), cat(b))!;
    expect(castTargetBlock(b.getState, lu(b, 'mage'), sort, fiche(b, 'mort'))?.refus.motif).toBe(parle ? undefined : 'conditionDeLancement');
    if (parle) lancerSurLePnj(b, 'dernieres-paroles', 'mort');
    expect(choixOffert(b)).toEqual(parle ? ['dire', 'donner'] : undefined);
  });

  it.each([[0, 1], [2, 1], [3, 2]])('Shyish à découvert, %i DR d’option : %i des morts d’un mois et de trois se disent (VDM 57 l.236)', (option, n) => {
    const MOIS = 40 * 24 * 60, b = enScene([pnj('frais', 6), pnj('ancien', 6)], [mage({ characteristics: { 'force-mentale': 90 } as never })]);
    b.setState({ gameTime: 10 * MOIS + 60 });
    tuer(b, 'frais', 9 * MOIS + 60);
    tuer(b, 'ancien', 6 * MOIS + 60);
    lancer(b, 'shyish-a-decouvert', { option });
    expect(b.getState().journal.flatMap((e) => (e.sorte === 'revelation' && e.revele.quoi === 'morts' ? [e.revele.morts.length] : []))).toEqual([n]);
  });

  it.each([[[], 0], [['question'], 1], [['question', 'question'], 2]])('Shyish à découvert, options %j : %i question posée à un mort que l’on sait nommer (VDM 57 l.236)', (prises, n) => {
    const b = enScene([pnj('mort', 6)]);
    registerScene(b.getState().scene as never, cat(b));
    b.setState({ gameTime: 3000 });
    tuer(b, 'mort', 2000);
    lancer(b, 'shyish-a-decouvert', { dr: 4, prises, choix: 'joindre/mort' });
    expect(paroles(b).map((p) => p.nom)).toEqual(Array.from({ length: n }, () => 'mort'));
  });

  it.each([[1, true], [99, false]])('Télépathie, un message envoyé : la cible au Test d’Intuition jeté %i le comprend et répond : %s (VDM 57 l.250)', (de, comprend) => {
    const b = enScene([pnj('ami', 6)]);
    lesDesA(de, de, () => lancerSurLePnj(b, 'telepathie', 'ami', { choix: 'envoyer', de }));
    expect(paroles(b)).toEqual(comprend ? [{ quoi: 'parole', nom: 'ami' }] : []);
  });

  it('Envoi psychique : l’esprit d’une personne connue, dans une autre scène, s’entretient de loin (HEPG 47 l.193-199)', () => {
    const b = enScene([pnj('ami', 6)]);
    registerScene(b.getState().scene as never, cat(b));
    b.setState({ scene: { ...emptyScene('ailleurs', 10, 10), metresPerTile: 1 } });
    lancer(b, 'envoi-psychique', { choix: 'joindre/ami' });
    expect([b.getState().dialogue?.absent, paroles(b)]).toEqual(['scene-test', [{ quoi: 'parole', nom: 'ami' }]]);
  });

  it('Odieux messager : la personne déjà vue ailleurs s’entretient de loin, sans rien donner (EDOC 103 l.119)', () => {
    const b = enScene([pnj('ami', 6)]);
    const la = b.getState().scene!;
    registerScene(la as never, cat(b));
    b.setState({ scene: { ...emptyScene('ailleurs', 10, 10), metresPerTile: 1 } });
    lancer(b, 'odieux-messager', { choix: 'joindre/ami' });
    expect([b.getState().dialogue?.absent, choixOffert(b), paroles(b)]).toEqual(['scene-test', ['dire'], [{ quoi: 'parole', nom: 'ami' }]]);
  });
});

describe('un objet, un sort et le lieu qui parlent', () => {
  type Geste = Parameters<ReturnType<Banc['getState']>['jouerLeGesteOffert']>;
  const gestes = (b: Banc) => offresDesGestesOfferts(b.getState(), 'mage').filter((o) => o.refus === null).map((o) => o.geste.args as Geste);
  const RUNIQUE = { creature: { id: 'nain' }, combat: { talents: [{ id: 'magie-des-runes' }] } };

  it('Rune de Distance : qui porte le médaillon appelle au loin un maître des runes déjà rencontré, et lui seul (ADE I 23 l.48)', () => {
    const medaillon = { ...itemFromTrappingById('amulette', idsDeTest)!, uid: 'medaillon', equipped: true, qualities: [{ id: 'rune-de-distance' }] } as unknown as ItemInstance;
    const b = enScene([pnj('maitre', 6, RUNIQUE), pnj('ami', 7)], [mage({ items: [medaillon] })]);
    registerScene(b.getState().scene as never, cat(b));
    b.setState({ scene: { ...emptyScene('ailleurs', 10, 10), metresPerTile: 1 } });
    b.getState().jouerLeGesteOffert(...gestes(b)[0]);
    const offerts = b.getState().pendingCascade!.participants.flatMap((p) => p.options ?? []).map((o) => o.key);
    expect(offerts).toEqual(['joindre/maitre', 'personne']);
    jouer(b, { choix: 'joindre/maitre' });
    expect([b.getState().dialogue?.absent, choixOffert(b)]).toEqual(['scene-test', ['dire']]);
    expect(gestes(enScene([], [mage({ items: [{ ...medaillon, qualities: [] }] })]))).toEqual([]);
  });

  it.each([['riviere', true], ['ville', false]])('Murmure de la nature, au milieu « %s » : se lance %s, et un esprit livre un indice (VDM 39 l.206)', (milieu, admis) => {
    const b = enScene([], [mage()], { triggers: [{ id: 't', flow: { kind: 'effet', effet: { type: 'revealClue', indiceId: 'un' } } }] } as never);
    auSite(b, milieu);
    const sort = effectiveSpellOf({ spellId: 'murmure-de-la-nature' }, lu(b, 'mage'), cat(b))!;
    expect(castTargetBlock(b.getState, lu(b, 'mage'), sort, lu(b, 'mage'))?.refus.motif).toBe(admis ? undefined : 'conditionDeLancement');
    lancer(b, 'murmure-de-la-nature');
    expect([effetAgit(lu(b, 'mage'), 'parle-a-la-nature'), Object.keys(b.getState().clues)]).toEqual([true, ['un']]);
  });

  it('Âme emprisonnée : l’âme tenue répond à qui la tient, et la Télépathie passe par elle (VDM 57 l.31)', () => {
    const MORT = { combat: { talents: [{ id: 'magie-des-arcanes', spec: 'mort' }] } };
    const b = enScene([pnj('victime', 6), pnj('collegue', 7, MORT)]);
    const { effects } = entreeDe('spells', 'telepathie', cat(b))!;
    const options = () => (effects?.kind === 'choix' ? optionsAdmises(effects.options, lu(b, 'mage'), lu(b, 'mage'), cat(b), faitsDuLieu(b.getState)).map((o) => o.id) : []);
    expect(options()).toEqual(['envoyer', 'lire']);
    lancer(b, 'ame-emprisonnee');
    expect(options()).toEqual(['envoyer', 'relayer/collegue', 'lire']);
    lancer(b, 'telepathie', { choix: 'relayer/collegue' });
    expect(choixOffert(b)).toEqual(['dire', 'donner']);
  });
  it('Âme emprisonnée : elle ne mène qu’à qui sa victime a rencontré (VDM 57 l.33)', () => {
    const MORT = { combat: { talents: [{ id: 'magie-des-arcanes', spec: 'mort' }] } };
    const b = enScene([pnj('victime', 6), pnj('collegue', 7, MORT)]);
    const { effects } = entreeDe('spells', 'telepathie', cat(b))!;
    const relais = () => (effects?.kind === 'choix' ? optionsAdmises(effects.options, lu(b, 'mage'), lu(b, 'mage'), cat(b), faitsDuLieu(b.getState)).map((o) => o.id).filter((id) => id.startsWith('relayer')) : []);
    lancerSurLePnj(b, 'ame-emprisonnee', 'victime', { dr: 0 });
    const croise = relais();
    b.setState((s) => ({ scene: { ...s.scene!, entities: s.scene!.entities.filter((e) => e.id !== 'victime') } }));
    expect([croise, relais()]).toEqual([['relayer/collegue'], []]);
  });
});

describe('faire oublier', () => {
  it.each([['4e', 99, true], ['4e', 1, false], ['5e', 99, true], ['5e', 1, false]] as const)('Perte de mémoire (%s) : le sort fini, l’Intelligence de l’oublieux au dé %i : l’oubli reste %s (LDB 48 l.667 ; CRB 071 l.541)', (coeur, de, reste) => {
    const b = enScene([pnj('temoin', 6)], [mage()], {}, coeur);
    lancerSurLePnj(b, 'perte-de-memoire', 'temoin', { dr: 0 });
    expect(oublie(fiche(b, 'temoin'), 'mage')).toBe(true);
    lesDesA(de, de, () => vieillir(b, 600, { de, choix: 'oui' }));
    vieillir(b, 6000);
    expect(oublie(fiche(b, 'temoin'), 'mage')).toBe(reste);
  });

  it.each([['lanceur', 'mage'], ['oublier/ami', 'ami']])('Maîtrise mnémonique à +3 DR, le souvenir « %s » effacé pour toujours (HEPG 47 l.181)', (choix, oubli) => {
    const b = ouvrir('4e', [erudit('maitrise-mnemonique'), pion('a', 'ennemis', 7), loin()], true, { entities: [pnj('ami', 6)] });
    b.setState((s) => ({ personnesVues: { [s.scene!.id]: { ami: 'L’ami' } } as never }));
    lancer(b, 'maitrise-mnemonique', { sur: ['a'], prises: ['dr-3'], choix });
    vieillir(b, 60000);
    expect(['mage', 'ami'].filter((id) => oublie(lu(b, 'a'), id))).toEqual([oubli]);
  });

  it('la Condition du dialogue lit si l’interlocuteur a oublié (LDB 48 l.667)', () => {
    const b = enScene([pnj('temoin', 6), pnj('autre', 7)]);
    lancerSurLePnj(b, 'perte-de-memoire', 'temoin', { dr: 0 });
    const lue = (entityId: string) => {
      const s = b.getState();
      b.setState({ dialogue: ouvrirDialogue(s, s.scene!.dialogues!.find((d) => d.id === `d-${entityId}`)!, entityId) });
      return evalCondition(conditionDuTestSchema.parse({ kind: 'effetDurable', id: 'souvenir-efface', who: 'interlocuteur' }) as never, condCtx(b.getState), cat(b));
    };
    expect([lue('temoin'), lue('autre')]).toEqual([true, false]);
  });

  it.each(['4e', '5e'] as const)('Nepenthès (%s) : qui boit choisit une personne connue et l’oublie pour toujours (LDB 48 l.834 ; CRB 072 l.47)', (coeur) => {
    const b = enScene([pnj('ennui', 6)], [mage()], {}, coeur);
    lancer(b, 'nepenthes');
    const [offre] = offresDesGestesOfferts(b.getState(), 'mage').filter((o) => o.refus === null);
    b.getState().jouerLeGesteOffert(...(offre.geste.args as Parameters<ReturnType<typeof b.getState>['jouerLeGesteOffert']>));
    jouer(b, { choix: 'oublier/ennui' });
    vieillir(b, 60000);
    expect([oublie(lu(b, 'mage'), 'ennui'), oublie(lu(b, 'mage'), 'autre'), offresDesGestesOfferts(b.getState(), 'mage')]).toEqual([true, false, []]);
  });
});

describe('faire du bruit', () => {
  const mur = Array.from({ length: 11 }, (_, y) => ({ x: 14, y, side: 'E' })) as never;

  it.each([['bruits', '4e'], ['murmures', '4e'], ['bruits', '5e'], ['murmures', '5e']] as const)('%s (%s) : l’adversaire qui ne voit aucun ennemi va au point, celui qui en voit un reste (LDB 47 l.73, l.202)', (sort, coeur) => {
    const b = ouvrir(coeur, [mage(), pion('garde', 'ennemis', 19), pion('voit', 'ennemis', 9), loin()], true, { walls: mur });
    lancer(b, sort, { sur: ['garde', 'voit'], centre: { x: 25, y: 5 }, rayon: 20 });
    deDeCombat(50);
    for (const id of ['garde', 'voit']) { ouvrirLeTourSuivant(b, 'loin', id); jouer(b); }
    expect([lu(b, 'garde').pos!.x > 19, lu(b, 'voit').pos!.x]).toEqual([true, 9]);
  });

  it.each([['plus-fort', 40, true], ['plus-bas', 10, false]] as const)('Bruits 5e, %s : l’adversaire à 30 mètres du bruit (entendu à %i) va y voir : %s (CRB 070 l.365)', (choix, rayon, va) => {
    const b = ouvrir('5e', [mage(), pion('garde', 'ennemis', 18), loin()], true, { walls: Array.from({ length: 11 }, (_, y) => ({ x: 12, y, side: 'E' })) as never, metresPerTile: 6 });
    lancer(b, 'bruits', { sur: [], centre: { x: 23, y: 5 }, rayon: 3 });
    tourDe(b, 'mage');
    lesDesA(1, 1, () => { b.getState().jouerLeGesteOffert('mage', offresDesGestesOfferts(b.getState(), 'mage')[0].id); jouer(b, { choix, de: 1 }); });
    expect(b.getState().battle!.zones![0].entendueAM).toBe(rayon);
    finDuRound(b);
    deDeCombat(50);
    ouvrirLeTourSuivant(b, 'loin', 'garde');
    jouer(b);
    expect(lu(b, 'garde').pos!.x > 18).toBe(va);
  });

  it.each([['linceul-d-invisibilite', 99, false], ['linceul-d-invisibilite', 1, true], ['vous-ne-m-avez-pas-vu-n-est-ce-pas', 99, false]] as const)('%s : le cautérisé qui jette %i passe inaperçu encore : %s (LDB 48 l.217, l.635 ; LDB 42 l.213)', (sort, de, cache) => {
    const b = ouvrir('4e', [mage(), pion('a', 'groupe', 6), loin()]);
    lancer(b, sort, { sur: ['a'] });
    expect(lu(b, 'a').activeEffects!.some((e) => e.sourceSpellId === sort)).toBe(true);
    lancer(b, 'cauteriser', { sur: ['a'], de });
    expect(lu(b, 'a').activeEffects!.some((e) => e.sourceSpellId === sort)).toBe(cache);
  });

  it.each([['commandement', false], ['calme', true]] as const)('Vous ne m’avez pas vu : un Test de %s tenté, le Miracle tient : %s (LDB 42 l.213)', (skill, tient) => {
    const b = ouvrir('4e', [mage(), pion('a', 'groupe', 6), loin()]);
    lancer(b, 'vous-ne-m-avez-pas-vu-n-est-ce-pas', { sur: ['a'] });
    jouerLIssueDuTest(b.getState, 'a', { issue: issueDeMarge(-1), de: null, jet: { porteur: 'a', teste: { skill: { id: skill } } } as never, set: b.setState });
    draineCascade(b.getState, 20);
    expect(lu(b, 'a').activeEffects!.some((e) => e.sourceSpellId === 'vous-ne-m-avez-pas-vu-n-est-ce-pas')).toBe(tient);
  });
});

describe('être averti', () => {
  const journalDe = (b: Banc) => [...b.getState().journal, ...b.getState().battle!.log.map((e) => e.entree)].filter((e) => JSON.stringify(e).includes('surpriseDejouee') || JSON.stringify(e).includes('intrusSignale')).map((e) => JSON.stringify(e));
  const surpris = (b: Banc) => { b.setState((s) => ({ battle: { ...s.battle! } })); lesDesA(50, 50, () => { applySurprise(b.getState, b.setState, 'groupe'); jouer(b, { de: 50 }); }); return hasCondition(lu(b, 'mage'), 'surpris', cat(b)); };

  it.each([['instincts-animaux', '4e', 40], ['instincts-animaux', '5e', 40], ['instincts-animaux', '4e', 5]] as const)('%s (%s), Initiative %i : l’embuscade à 14 m surprend seulement hors de portée (LDB 43 l.186 ; CRB 067 l.366)', (sort, coeur, initiative) => {
    const pris = (lance: boolean) => { const b = ouvrir(coeur, [mage({ characteristics: { initiative } as never }), pion('rodeur', 'ennemis', 19, { characteristics: { agilite: 95 } as never })]); if (lance) lancer(b, sort); return surpris(b); };
    expect([pris(false), pris(true)]).toEqual([true, initiative === 5]);
  });

  it('Alarme magique : l’aire franchie se signale, fût-ce par un Minuscule, et l’embuscade s’y compte (HEPG 37 l.57)', () => {
    const b = ouvrir('4e', [mage(), pion('rat', 'ennemis', 14, { size: 'minuscule' }), pion('un', 'ennemis', 19), pion('deux', 'ennemis', 20), loin()]);
    lancer(b, 'alarme-magique', { sur: [], centre: { x: 20, y: 5 }, rayon: 2 });
    mener(b, 'rat', 18);
    expect(journalDe(b)).toHaveLength(1);
    expect([surpris(b), journalDe(b)[1]]).toEqual([false, expect.stringContaining('"nombre":3')]);
  });
});

describe('regarder', () => {
  const actif = (b: Banc, id: string, sort: string) => lu(b, id).activeEffects!.some((e) => e.sourceSpellId === sort);

  it.each([['ouest', 'O', true], ['est', 'E', false]] as const)('Vous ne m’avez pas vu : le garde tourné vers l’%s regarde le lanceur et l’en empêche : %s (LDB 42 l.213)', (_, cap, refuse) => {
    const b = ouvrir('4e', [mage(), pion('garde', 'ennemis', 9)]);
    b.setState({ facing: { garde: cap } as never });
    const sort = effectiveSpellOf({ spellId: 'vous-ne-m-avez-pas-vu-n-est-ce-pas' }, lu(b, 'mage'), cat(b))!;
    expect(castTargetBlock(b.getState, lu(b, 'mage'), sort, lu(b, 'mage'))?.refus.motif).toBe(refuse ? 'conditionDeLancement' : undefined);
  });

  it.each([[false, true], [true, false]])('Flambeau de vertu, un mur les séparant : %s, l’allié au dos tourné reste Sans peur : %s (LDB 43 l.129)', (cache, tient) => {
    const b = ouvrir('4e', [mage(), pion('a', 'groupe', 9), loin()]);
    lancer(b, 'flambeau-de-vertu', { sur: ['a'] });
    b.setState((s) => ({ facing: { a: 'E' } as never, scene: { ...s.scene!, walls: cache ? Array.from({ length: 11 }, (_, y) => ({ x: 7, y, side: 'E' })) as never : [] } }));
    ouvrirLeTourSuivant(b, 'loin', 'a'); jouer(b);
    expect(actif(b, 'a', 'flambeau-de-vertu')).toBe(tient);
  });

  it('Troupeau de Rhya : le lanceur voit par les bêtes soumises, et leur humeur se dit (ADE3 64 l.35)', () => {
    const b = ouvrir('4e', [mage(), pion('boeuf', 'ennemis', 9, { groupes: ['animaux-domestiques'] } as never), loin()]);
    expect(yeuxDe(b.getState(), lu(b, 'mage'), cat(b)).map((c) => c.id)).toEqual(['mage']);
    lancer(b, 'troupeau-de-rhya', { sur: ['boeuf'] });
    expect(yeuxDe(b.getState(), lu(b, 'mage'), cat(b)).map((c) => c.id)).toEqual(['mage', 'boeuf']);
    expect(JSON.stringify([...b.getState().journal, ...b.getState().battle!.log])).toContain('"quoi":"intention"');
  });
});

describe('tenir un être en son pouvoir', () => {
  const refus = (b: Banc) => b.getState().refus?.raison.motif;
  const ARME = { weapons: [{ label: 'Arme', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }] } as unknown as Partial<Combatant>;
  const BLESSE = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 3 }] } };

  it.each([[true, 'ordreTropDangereux'], [false, undefined]])('Traître de Tarn, une zone qui blesse sur son chemin : %s, l’ordre refusé : %s (VDM 51 l.310)', (feu, motif) => {
    const b = ouvrir('4e', [mage(), pion('traitre', 'ennemis', 9), pion('geant', 'ennemis', 11, { size: 'enorme' }), loin()]);
    lancer(b, 'traitre-de-tarn', { sur: ['traitre'] });
    tourDe(b, 'traitre');
    b.setState((s) => ({ battle: { ...s.battle!, zones: feu ? [{ label: 'feu', tiles: [{ x: 9, y: 6 }], duration: { scale: 'permanent' }, perRound: BLESSE } as never] : [] } }));
    b.getState().cliquerLaCaseDuCombat({ x: 9, y: 7 }, { confirm: true });
    expect([refus(b), lu(b, 'traitre').pos]).toEqual([motif, feu ? { x: 9, y: 5 } : { x: 9, y: 7 }]);
  });

  it.each([['geant', 'ordreTropDangereux'], ['e', undefined]])('Traître de Tarn, sommé d’attaquer « %s » : %s (VDM 51 l.310)', (cible, motif) => {
    const b = ouvrir('4e', [mage(), pion('traitre', 'ennemis', 9, ARME), pion('geant', 'ennemis', 11, { size: 'enorme' }), pion('e', 'ennemis', 8), loin()]);
    lancer(b, 'traitre-de-tarn', { sur: ['traitre'] });
    tourDe(b, 'traitre');
    b.getState().cliquerLeCombattant(cible, { confirm: true });
    expect(refus(b)).toBe(motif);
  });

  it.each([[true, 'ordreTropDangereux'], [false, undefined]])('Embobiner, une zone qui blesse sur son chemin : %s, l’ordre refusé : %s (DSLF 022 l.13)', (feu, motif) => {
    const b = ouvrir('4e', [mage(), pion('dupe', 'ennemis', 9), loin()]);
    lancer(b, 'embobiner', { sur: ['dupe'] });
    tourDe(b, 'dupe');
    b.setState((s) => ({ battle: { ...s.battle!, zones: feu ? [{ label: 'feu', tiles: [{ x: 9, y: 6 }], duration: { scale: 'permanent' }, perRound: BLESSE } as never] : [] } }));
    b.getState().cliquerLaCaseDuCombat({ x: 9, y: 7 }, { confirm: true });
    expect([refus(b), lu(b, 'dupe').pos]).toEqual([motif, feu ? { x: 9, y: 5 } : { x: 9, y: 7 }]);
  });

  it('Embobiner, sommée d’attaquer plus grand qu’elle : elle obéit, l’ordre ne la blesse pas directement (DSLF 022 l.13)', () => {
    const b = ouvrir('4e', [mage(), pion('dupe', 'ennemis', 9, ARME), pion('geant', 'ennemis', 10, { size: 'enorme' }), loin()]);
    lancer(b, 'embobiner', { sur: ['dupe'] });
    tourDe(b, 'dupe');
    b.getState().cliquerLeCombattant('geant', { confirm: true });
    expect(refus(b)).toBeUndefined();
  });

  describe('Traître de Tarn, que l’IA mène', () => {
    const MURAILLE = { label: 'feu', tiles: Array.from({ length: 11 }, (_, y) => ({ x: 7, y })), duration: { scale: 'permanent' }, perRound: BLESSE };
    /** Ce que l'IA décide pour le traître du mage adverse, devant `proie`, des zones posées. */
    const decision = (proie: Combatant, zones: object[] = []) => {
      const b = ouvrir('4e', [pion('mage', 'ennemis', 20), pion('traitre', 'groupe', 9, { ...ARME, characteristics: { 'capacite-de-combat': 60, force: 40, endurance: 30, 'force-mentale': 30 } as never }), proie]);
      lancer(b, 'traitre-de-tarn', { sur: ['traitre'] });
      tourDe(b, 'traitre');
      b.setState((s) => ({ battle: { ...s.battle!, zones: zones as never } }));
      return chooseEnemyAction(buildAiInput(lu(b, 'traitre'), b.getState));
    };

    it.each([['moyenne', true], ['enorme', false]] as const)('il frappe un ancien allié de Taille %s : %s (VDM 51 l.310)', (size, frappe) => {
      const d = decision(pion('proie', 'groupe', 8, { size }));
      expect(d.kind === 'melee' && d.targetId === 'proie').toBe(frappe);
    });

    it.each([[false, true], [true, false]])('une zone qui blesse entre eux : %s, il la passe : %s (VDM 51 l.310)', (feu, passe) => {
      const d = decision(pion('proie', 'groupe', 5), feu ? [MURAILLE] : []);
      expect(d.kind === 'deplacement' && d.to.x < 8).toBe(passe);
    });
  });

  it('Lien du pacte : la première attaque contre l’autre lié est refusée et avertit, la seconde passe (RM 48 l.373)', () => {
    const b = ouvrir('4e', [mage(ARME), pion('h', 'groupe', 6), loin()]);
    lancer(b, 'lien-du-pacte', { sur: ['h'], choix: 'oui' });
    b.setState((s) => ({ battle: { ...s.battle!, combatants: s.battle!.combatants.map((c) => (c.id === 'h' ? { ...c, camp: 'ennemis' } : c)) } }));
    tourDe(b, 'mage');
    const verdict = () => { b.setState({ refus: null }); b.getState().cliquerLeCombattant('h', { confirm: true }); return b.getState().refus?.raison; };
    expect(detourneDe(lu(b, 'h'), lu(b, 'mage'), b.getState().battle!.combatants)).toBe(true);
    expect(verdict()).toMatchObject({ motif: 'detourneDeLaCible', averti: true });
    expect([verdict(), !!attaqueEnCours(b.getState()) || !!b.getState().pendingCascade]).toEqual([undefined, true]);
    expect(detourneDe(lu(b, 'h'), lu(b, 'mage'), b.getState().battle!.combatants)).toBe(true);
  });
});

describe('Bannissement de Böl (RM 48 l.257-261)', () => {
  const bannir = (provenance: string | undefined, choix: string) => {
    const b = ouvrir('4e', [mage({ items: [{ ...itemFromTrappingById('dague', idsDeTest), provenance }] as never }), pion('spectre', 'ennemis', 6, { traits: [{ id: 'mort-vivant' }], characteristics: { 'force-mentale': 5 } as never }), pion('proie', 'neutre', 9), pion('pres', 'groupe', 7)], true, { entities: [pnj('proie', 9)] });
    b.setState((s) => ({ personnesVues: { [s.scene!.id]: { proie: 'La proie' } } as never }));
    lancer(b, 'bannissement-de-bol', { sur: ['spectre'], choix });
    const spectre = lu(b, 'spectre'), { combatants } = b.getState().battle!;
    return { detourne: detourneDe(spectre, lu(b, 'mage'), combatants), imposee: attaqueImposee(spectre, cat(b), combatants)?.designee };
  };
  it('la créature fuit le lanceur ; un souvenir de la personne la lance sur elle, sans lui elle va au plus proche', () => {
    expect(bannir('proie', 'presenter/proie')).toEqual({ detourne: true, imposee: 'proie' });
    expect(bannir('un-autre', 'presenter/proie')).toEqual({ detourne: true, imposee: undefined });
    expect(bannir('proie', 'proche')).toEqual({ detourne: true, imposee: undefined });
  });
});

describe('chasser une proie', () => {
  it.each([['4e', 10, 0], ['5e', 0, 1]] as const)('Seigneur de la chasse (%s) : ses attaques contre la proie seule gagnent %i ou %i DR (LDB 43 l.206 ; CRB 067 l.384)', (coeur, points, dr) => {
    const b = ouvrir(coeur, [mage(), loin(), pion('proie', 'ennemis', 6), pion('autre', 'ennemis', 7)], true, { entities: [pnj('proie', 6)] });
    b.setState((s) => ({ personnesVues: { [s.scene!.id]: { proie: 'La proie' } } as never }));
    lancer(b, 'seigneur-de-la-chasse', { choix: 'chasser/proie' });
    const vers = (contre: string) => {
      const sujet = { skill: { id: 'corps-a-corps' }, attaque: 'melee', autrePartie: contre } as const;
      return [testStatePenalty(lu(b, 'mage'), { id: 'corps-a-corps' }, sujet, cat(b)), drDesEffets(lu(b, 'mage'), sujet, cat(b)).reduce((n, l) => n + l.dr, 0)];
    };
    expect([vers('proie'), vers('autre')]).toEqual([[points, dr], [0, 0]]);
  });
});

describe('fuir le guet', () => {
  it.each([[['criminel'], undefined], [[], 'conditionDeLancement']])('Piste froide, aux groupes %j : refus %s (HCVM p.504)', (groups, motif) => {
    const b = ouvrir('4e', [mage({ groups } as never), loin()]);
    const sort = effectiveSpellOf({ spellId: 'piste-froide' }, lu(b, 'mage'), cat(b))!;
    expect(castTargetBlock(b.getState, lu(b, 'mage'), sort, lu(b, 'mage'))?.refus.motif).toBe(motif);
  });
});

describe('Voix de fer (HEPG 37 l.115)', () => {
  it('la voix porte trois fois plus loin, à travers une aura de silence', () => {
    const b = ouvrir('5e', [mage(), pion('pres', 'groupe', 9), pion('ami', 'groupe', 28), loin()], true, { metresPerTile: 6 });
    lu(b, 'pres').passifsProjetes = [{ op: { op: 'sonEtouffe', sens: 'entree' } } as never];
    const entendent = () => alliesAPorteeDeVoix(b.getState().scene, lu(b, 'mage'), b.getState().battle!.combatants).map((c) => c.id);
    expect(entendent()).toEqual([]);
    lancer(b, 'voix-de-fer');
    expect(entendent()).toEqual(['pres', 'ami']);
  });

  it.each([[1, [-10]], [99, []]])('l’adversaire qui tente sa Perception (dé %i) rend %j des dix points d’Intimidation, un autre rien', (de, points) => {
    const b = ouvrir('5e', [mage(), pion('e', 'ennemis', 7), loin()]);
    lancer(b, 'voix-de-fer');
    deDeCombat(de);
    ouvrirLeTourSuivant(b, 'mage', 'e');
    lesDesA(de, de, () => draineCascade(b.getState, 20));
    b.setState((s) => ({ battle: { ...s.battle! } }));
    expect(effetAgit(lu(b, 'e'), points.length ? 'cadence-remarquee' : 'cadence-ecoutee')).toBe(true);
    const intimide = { skill: { id: 'intimidation' } };
    expect(testValue(lu(b, 'mage'), intimide, undefined, cat(b)) - testValue(lu(b, 'loin'), intimide, undefined, cat(b))).toBe(10);
    expect(['e', 'loin'].map((id) => incomingTestLines(lu(b, id), intimide, undefined, cat(b)).surLaCible.map((l) => l.value))).toEqual([points, []]);
  });
});

describe('faire dire, faire voir', () => {
  it.each([['gacher', true, 0], ['compromettre', false, -20]] as const)('Malédiction de la langue traîtresse, « %s » : l’incantation empêchée %s, la Sociabilité à %i, une fois (RM 48 l.299)', (choix, empechee, points) => {
    const b = ouvrir('4e', [mage(), pion('sorcier', 'ennemis', 7), loin()]);
    lancer(b, 'malediction-de-la-langue-traitresse', { sur: ['sorcier'], de: 99, choix });
    const c = lu(b, 'sorcier');
    expect([castBlockedBy(c, 'langue', cat(b)) !== null, testStatePenalty(c, { id: 'charme' }, {}, cat(b))]).toEqual([empechee, points]);
  });

  it.each([[[], false], [[{ id: 'demoniaque', value: 8 }], true]])('Détection de démon : le corps aux Traits %j se dit : %s (LDB 50 l.23)', (traits, dit) => {
    const b = ouvrir('4e', [mage(), pion('possede', 'neutre', 8, { traits } as never), loin()]);
    lancer(b, 'detection-de-demon');
    expect(JSON.stringify(b.getState().battle!.log).includes('possede')).toBe(dit);
  });

  it('Lentille céleste : la vue porte à trois milles et perce la brume (VDM 45 l.106)', () => {
    const b = ouvrir('4e', [mage(), loin()]);
    const ops = () => passiveMods(lu(b, 'mage'), cat(b)).map(({ op }) => op).filter((o) => o.op === 'visionLointaine' || o.op === 'percer');
    expect(ops()).toEqual([]);
    lancer(b, 'lentille-celeste');
    expect(ops()).toEqual([{ op: 'visionLointaine', rangeM: 4800 }, { op: 'percer', quoi: ['fumee'] }]);
  });
});
