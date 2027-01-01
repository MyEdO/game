/**
 * #4987 — un document que le temps d'un appelant ouvre tient la main : ce que cet appelant enchaîne attend sa fermeture, et se
 * joue une fois. L'horloge le dit (`avancerLeTemps` rend `MAIN_RENDUE`), et rien ne le recouvre.
 */
import { emptyScene } from './monde/sceneNeuve';
import { beforeEach, describe, expect, it } from 'vitest';
import { texteRedige } from '../hote/journal.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { TIME_COST } from '../engine/timeCost';
import type { FlowDeScene as Flow } from '../data/schemas/defs-scenes/effets';
import { documentDAuteur, ouvrirLeBanc, type Banc } from './banc.testkit';
import { DOCUMENT_PROGRAMME, programmerUnDocument } from './documentProgramme.testkit';
import { MAIN_RENDUE } from './effets/marche';
import { applyEffects } from './effets/effets';
import { flowFromEffects } from './monde/flow';
import { type Dialogue } from './monde/scene';
import { jouerLaRangee } from './rangeesDeTable';

let banc: Banc;
const get = () => banc.getState();
const heros = (id: string) => combattantDeTest({ id, label: id, camp: 'groupe' });
beforeEach(() => {
  banc = ouvrirLeBanc({ etat: { party: [heros('a'), heros('b')] } });
  banc.setState({ screen: 'campaign', battle: null, dialogue: null, document: null, pendingCascade: null, scheduledEffects: [], flags: {}, gameTime: 8 * 60 });
});

describe('l’horloge dit ce qu’elle ouvre', () => {
  it('rend la main au document qu’elle ouvre, rien quand elle n’ouvre rien', () => {
    expect([get().avancerLeTemps(5), get().avancerLHorloge(5)]).toEqual([undefined, undefined]);
    programmerUnDocument(banc, 10);
    expect(get().avancerLeTemps(10)).toBe(MAIN_RENDUE);
    expect(documentDAuteur(get())?.documentId).toBe(DOCUMENT_PROGRAMME);
  });
});

describe('la conversation qui se ferme prend son temps une fois close', () => {
  const conversation = (id: string): Dialogue => ({
    id, start: { id: 'n1' }, nodes: [{ id: 'n1', desc: '…', choix: [{ id: 'partir', label: 'Partir' }] }],
  });
  /** La conversation que l'horloge ouvre pendant la fermeture de la première. */
  const programmerLaSeconde = () => banc.setState({
    scene: { ...emptyScene('scene-test'), dialogues: [conversation('seconde')] },
    scheduledEffects: [{ executeAt: get().gameTime + TIME_COST.dialogue, flow: flowFromEffects([{ type: 'startDialogue', dialogue: { id: 'seconde' } }]) }],
  });
  beforeEach(() => banc.setState({ dialogue: { dialogue: conversation('premiere'), nodeId: 'n1', session: 1 } }));

  it.each<[string, () => void]>([
    ['par sa dernière réponse', () => get().fenetreChoisir('dialogue', 'reponse', 'partir')],
    ['par l’effet `endDialogue`', () => { applyEffects(get, banc.setState, [{ type: 'endDialogue' }]); }],
  ])('%s, elle laisse ouverte celle que ce temps ouvre', (_cas, fermer) => {
    programmerLaSeconde();
    fermer();
    expect(get().dialogue?.dialogue.id).toBe('seconde');
  });
});

describe('la rangée d’une table jouée pour plusieurs héros', () => {
  it('le document de la conséquence du premier retient celle du second, jouée à sa fermeture', () => {
    programmerUnDocument(banc, 10_000);
    const consequence: Flow = { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'document', documentId: DOCUMENT_PROGRAMME } },
      { kind: 'effet', effet: { type: 'journal', desc: 'JOUE' } },
    ] };
    jouerLaRangee(get, banc.setState, { id: 'rangee-de-test', ops: [], consequence } as never, get().party, 'chaqueHeros');
    const joues = () => get().journal.filter((e) => texteRedige(e) === 'JOUE').length;
    const vus = [joues()];
    get().fenetreFermer('document');
    vus.push(joues());
    expect(documentDAuteur(get())?.documentId).toBe(DOCUMENT_PROGRAMME);
    get().fenetreFermer('document');
    expect([...vus, joues(), get().document]).toEqual([0, 1, 2, null]);
  });
});
