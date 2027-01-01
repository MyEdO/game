/**
 * GARDE ABSOLUE (#1869) — tout dialogue d'une scène a un OUVREUR dans cette scène.
 *
 * Un dialogue s'ouvre par la capacité « parler » d'une entité (`dialogueId`, `noyau/interactionsDExploration.ts`) ou par un
 * effet dont le handler déclare `ouvreDialogues` (`effets/`) ; le runtime le cherche dans la
 * scène COURANTE. Un dialogue qu'aucun ouvreur ne cite est injouable : `validateScene` en avertit
 * l'éditeur, et aucun contenu n'en porte (chaque projet le prouve sur ses paquets dans sa suite).
 *
 * ABSOLUE : aucun stock, aucune exemption — le compte attendu est ZÉRO, et la garde NOMME ses sites.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { parseProject } from '../noyau/documentDeProjet';
import { validateScene } from '../noyau/validateScene';
import { avisDialogueJamaisOuvert } from '../noyau/validateScene/recit';
import type { Warning } from '../noyau/validateScene/avis';
import { type Scene } from '../noyau/monde/scene';
import { flowFromEffects } from '../noyau/monde/flow';
import { testScenarios } from './test-scenarios';
import paquetDeTest from './fixtures/paquet-de-test.json';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const CAT = catalogueDuBanc();

const jamaisOuverts = (ws: Warning[]) =>
  ws.filter((w) => w.refId && w.message === avisDialogueJamaisOuvert(w.refId)).map((w) => `${w.sceneId} › ${w.refId}`);

describe('#1869 — un dialogue sans ouvreur est injouable', () => {
  it('aucun scénario de test ni le contenu du commun ne porte de dialogue jamais ouvert', () => {
    const commun = parseProject(paquetDeTest);
    const trouves = [
      ...testScenarios.map((s) => s.construire(idsDeTest, CAT)).flatMap((c) => jamaisOuverts(validateScene([c.scene, ...(c.extraScenes ?? [])], c.worldMap))),
      ...jamaisOuverts(validateScene(commun.scenes, commun.worldMap)),
    ];
    expect(trouves, 'donner le dialogue à une entité, l’ouvrir par un effet, ou le supprimer').toEqual([]);
  });

  // COUVERTURE du détecteur, sur un projet jouet : sans elle, le vert ci-dessus ne dirait rien.
  const dialogue = (id: string) => ({ id, start: { id: 'n' }, nodes: [{ id: 'n', desc: '…', choix: [] }] });
  const projet = (over: Partial<Scene>): Scene[] => [{ ...emptyScene('jouet'), dialogues: [dialogue('d')], ...over }];

  it('un dialogue que rien n’ouvre sort en AVERTISSEMENT, nommé', () => {
    const w = validateScene(projet({})).filter((x) => x.message === avisDialogueJamaisOuvert('d'));
    expect(w).toEqual([expect.objectContaining({ level: 'warn', scope: 'dialogue', sceneId: 'jouet', refId: 'd' })]);
  });

  it('la capacité « parler » d’une entité l’ouvre', () => {
    const entities: Scene['entities'] = [{ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 }, dialogueId: { id: 'd' } }];
    expect(jamaisOuverts(validateScene(projet({ entities })))).toEqual([]);
  });

  it('un effet « Ouvrir un dialogue », même au fond d’un AUTRE dialogue, l’ouvre', () => {
    const accueil = { id: 'a', start: { id: 'n' }, nodes: [{ id: 'n', desc: '…', choix: [{ id: 'suite', label: 'Suite', flow: flowFromEffects([{ type: 'startDialogue', dialogue: { id: 'd' } }]) }] }] };
    const entities: Scene['entities'] = [{ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 }, dialogueId: { id: 'a' } }];
    expect(jamaisOuverts(validateScene(projet({ entities, dialogues: [accueil, dialogue('d')] })))).toEqual([]);
  });

  it('une poursuite ouvre les deux dialogues de son issue', () => {
    const accueil = { id: 'a', start: { id: 'n' }, nodes: [{ id: 'n', desc: '…', choix: [{ id: 'courir', label: 'Courir', flow: flowFromEffects([{ type: 'startPursuit', partyRole: 'pursuing', distance: 2, skill: { id: 'athletisme' }, foes: [{ id: 'humain' }], recit: { rejoints: { id: 'd' }, semes: { id: 'e' } } }]) }] }] };
    const entities: Scene['entities'] = [{ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 }, dialogueId: { id: 'a' } }];
    expect(jamaisOuverts(validateScene(projet({ entities, dialogues: [accueil, dialogue('d'), dialogue('e'), dialogue('f')] })))).toEqual(['jouet › f']);
  });
});
