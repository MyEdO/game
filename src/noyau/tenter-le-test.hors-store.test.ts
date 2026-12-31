/**
 * Les Tests de Compétence hors combat d'un hôte (#4834) : le verbe `tenterLeTest` les lance, jeteur choisi en toute
 * cadence (LDB 12 l.7, l.137) ; la branche d'un Test vise « les participants », ceux qui l'ont jeté (`avecLesParticipants`) ; un
 * lancement d'une forme que la porte du projet refuse est refusé avant toute écriture (`exigerUnProjetJouable`).
 */
import { describe, it, expect } from 'vitest';
import { creerPartie, etatInitialDuJeu, type Cadence, type Partie, type ResultatDeLAppel } from './index';
import { testScene } from '../scenes/scene.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { ouvrirLeBanc } from './banc.testkit';
import { runFlow } from './effets/effets';
import { testFlow } from './monde/flow';
import { ProjetRefuse } from './documentDeProjet';
import { EVT, type TestJete } from './bus';
import type { Combatant } from '../engine/types';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { texteRedige } from '../hote/journal.testkit';
import { composerLeJeu } from '../hote/catalogue';
import { nomDe } from '../engine/nom';
import { idDuTest, testOuvert } from './testDeScene.testkit';

/** Trois héros sans Compétence acquise ; C voit le mieux (Initiative 90), A ouvre le groupe. */
const groupe = (): Combatant[] => ['A', 'B', 'C'].map((label, i) => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed: i + 1 });
  h.characteristics.initiative = i === 2 ? 90 : 10;
  h.skills = [];
  return h;
});

const PERCEPTION = { id: 'perception' } as const;

/** Joue `geste` sur une partie du groupe `party` lancée dans `scene`, à la cadence `cadence`, puis la ferme. */
function avecUnePartie(party: Combatant[], cadence: Cadence, geste: (partie: Partie) => void, lancement: Partial<Parameters<Partie['lancer']>[0]> = {}): void {
  const partie = creerPartie(etatInitialDuJeu(), { graine: 11, catalogue: composerLeJeu({ regles: {} }), cadence, desFixes: false, persisterLeHeros: () => {} });
  try {
    testsJetes(partie, partie.lancer({ party, scene: testScene(), projet: null, ...lancement }));
    geste(partie);
  } finally {
    partie.fermer();
  }
}

/** Les jets montrés par `resultats` et par chaque jeton qu'ils programment, rejoués jusqu'au dernier. */
function testsJetes(partie: Partie, ...resultats: ResultatDeLAppel[]): TestJete[] {
  const jetes: TestJete[] = [];
  const file = [...resultats];
  while (file.length) {
    for (const e of file.shift()!.evenements) {
      if (e.type === 'emis' && e.evt === EVT.TEST_JETE) jetes.push(e.payload);
      if (e.type === 'programme') file.push(partie.reprendre(e.jeton));
    }
  }
  return jetes;
}

/** Les lignes écrites au journal par `resultat`. */
const lignesDuJournal = (resultat: ResultatDeLAppel): string[] => resultat.journal.flatMap((l) => (l.de === 'journal' ? [texteRedige(l.entree)] : []));

describe('tenterLeTest : un Test de Compétence par un verbe public', () => {
  it.each(['auto', 'manuel'] as const)('cadence %s : le héros désigné jette, son issue est l’événement du Test', (cadence) => {
    const party = groupe();
    avecUnePartie(party, cadence, (partie) => {
      const ouvert = partie.envoyer({ type: 'tenterLeTest', args: [PERCEPTION, 'intermediaire', party[1].id] });
      const jetes = cadence === 'auto'
        ? testsJetes(partie, ouvert)
        : testsJetes(partie, partie.envoyer({ type: 'jetLancer', args: ['cascade', idDuTest(partie.etat())] }), partie.envoyer({ type: 'jetValider', args: ['cascade'] }));
      expect(jetes.map((j) => j.porteur)).toEqual([party[1].id]);
    });
  });

  it('sans héros désigné, le meilleur du groupe jette', () => {
    const party = groupe();
    avecUnePartie(party, 'auto', (partie) => {
      expect(testsJetes(partie, partie.envoyer({ type: 'tenterLeTest', args: [PERCEPTION, 'intermediaire'] })).map((j) => j.porteur)).toEqual([party[2].id]);
    });
  });

  it('refus dits à l’écran, hors du journal : un héros hors du groupe, une Compétence avancée que le héros n’a pas (LDB 09 l.30)', () => {
    const party = groupe();
    avecUnePartie(party, 'auto', (partie) => {
      expect([lignesDuJournal(partie.envoyer({ type: 'tenterLeTest', args: [PERCEPTION, 'intermediaire', 'inconnu'] })), partie.etat().refus])
        .toEqual([[], { raison: { motif: 'herosAbsentDuGroupe' }, nonce: 1 }]);
      expect([lignesDuJournal(partie.envoyer({ type: 'tenterLeTest', args: [{ id: 'crochetage' }, 'difficile', party[0].id] })), partie.etat().refus])
        .toEqual([[], { raison: { motif: 'nonTentable', qui: nomDe(party[0]), quoi: { skill: { id: 'crochetage' } } }, nonce: 2 }]);
      expect(testOuvert(partie.etat())).toBeNull();
    });
  });

  it('refus dit quand une fenêtre tient la main : le Test ouvert garde son jeteur', () => {
    const party = groupe();
    avecUnePartie(party, 'manuel', (partie) => {
      partie.envoyer({ type: 'tenterLeTest', args: [PERCEPTION, 'facile', party[0].id] });
      const second = partie.envoyer({ type: 'tenterLeTest', args: [PERCEPTION, 'difficile', party[1].id] });
      expect([lignesDuJournal(second), partie.etat().refus?.raison]).toEqual([[], { motif: 'mainTenue' }]);
      expect(testOuvert(partie.etat())?.actorId).toBe(party[0].id);
    });
  });

  it('refus dit en combat : le combat a ses Actions', () => {
    avecUnePartie(groupe(), 'manuel', (partie) => {
      partie.envoyer({ type: 'tenterLeTest', args: [PERCEPTION, 'intermediaire'] });
      expect(partie.etat().refus?.raison).toEqual({ motif: 'testHorsExploration' });
      expect(testOuvert(partie.etat())).toBeNull();
    }, { combatDirect: 'enc-mutants' });
  });
});

describe('cible « participants » : la conséquence frappe celui qui a jeté, sans aidant', () => {
  const blesseLesParticipants: FlowDeScene = { kind: 'effet', effet: { type: 'ops', on: 'participants', ops: [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }] } };

  it.each([['auto', 2], ['manuel', 1]] as const)('cadence %s : le jeteur seul perd une Blessure, qu’il réussisse ou rate', (cadence, rang) => {
    const banc = ouvrirLeBanc({ cadence });
    const party = groupe();
    banc.setState({ party, pendingCascade: null, battle: null });
    const avant = party.map((h) => h.wounds.current);
    runFlow(banc.getState, banc.setState, testFlow({ skill: PERCEPTION, difficulty: 'intermediaire' }, blesseLesParticipants, blesseLesParticipants));
    if (cadence === 'manuel') {
      banc.getState().jetRegler('cascade', 'participants', [party[rang].id], idDuTest(banc.getState()));
      banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
      banc.getState().jetValider('cascade');
    }
    banc.reprendreTout();
    expect(banc.getState().party.map((h, i) => avant[i] - h.wounds.current)).toEqual(party.map((_, i) => (i === rang ? 1 : 0)));
  });

  it('cadence manuel : un Test imbriqué dans la branche frappe son propre jeteur, la suite de la branche celui du Test parent', () => {
    const banc = ouvrirLeBanc({ cadence: 'manuel' });
    const party = groupe();
    banc.setState({ party, pendingCascade: null, battle: null });
    const avant = party.map((h) => h.wounds.current);
    const interne = testFlow({ skill: PERCEPTION, difficulty: 'facile' }, blesseLesParticipants, blesseLesParticipants);
    const branche: FlowDeScene = { kind: 'sequence', etapes: [interne, blesseLesParticipants] };
    runFlow(banc.getState, banc.setState, testFlow({ skill: PERCEPTION, difficulty: 'facile' }, branche, branche));
    for (const jeteur of [party[0], party[1]]) {
      banc.getState().jetRegler('cascade', 'participants', [jeteur.id], idDuTest(banc.getState()));
      banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
      banc.getState().jetValider('cascade');
      banc.reprendreTout();
    }
    expect(banc.getState().party.map((h, i) => avant[i] - h.wounds.current)).toEqual([1, 1, 0]);
  });
});

describe('porte du lancement : un projet d’une forme que la porte du projet refuse ne se lance pas', () => {
  const blessure = { op: 'wounds', amount: 1 };
  const action = (flow: unknown) => ({ id: 'chute', label: 'Dalle suspecte', flow });
  const FAUTIVES = {
    'etat-inconnu': action({ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: 'empoisonne', value: 1 }] } }),
    'difficulte-inconnue': action({ kind: 'test', test: { skill: PERCEPTION, difficulty: 'tres-difficile' }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW }),
    'participants-hors-test': action({ kind: 'effet', effet: { type: 'ops', on: 'participants', ops: [blessure] } }),
    'sans-libelle': { id: 'chute', flow: EMPTY_FLOW },
  };

  it.each(Object.entries(FAUTIVES))('%s : refusé à `lancer` en ProjetRefuse de cause « schema », à son entité, avant toute écriture', (id, fautive) => {
    const scene = testScene();
    scene.entities = [...scene.entities, { id, kind: 'prop', decor: { id: 'autel' }, pos: { x: 8, y: 7 }, usable: { actions: [fautive] } } as never];
    const partie = creerPartie(etatInitialDuJeu(), { graine: 11, catalogue: composerLeJeu({ regles: {} }), cadence: 'auto', desFixes: false, persisterLeHeros: () => {} });
    try {
      expect(() => partie.lancer({ party: groupe(), scene, projet: null })).toThrow(ProjetRefuse);
      let refus: ProjetRefuse | undefined;
      try { partie.lancer({ party: groupe(), scene, projet: null }); } catch (e) { refus = e as ProjetRefuse; }
      expect(refus?.cause).toBe('schema');
      expect(refus?.fautes.every((f) => f.lieu.some((l) => l.genre === 'element' && l.cle === id))).toBe(true);
      expect(partie.etat().party).toEqual([]);
    } finally {
      partie.fermer();
    }
  });
});
