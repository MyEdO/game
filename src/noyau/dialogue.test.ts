/**
 * CE QU'UNE RÉPONSE OFFRE ET ANNONCE VIENT DE SA DONNÉE (#1869) — contrats POSITIFS du vocabulaire
 * pur du dialogue (`noyau/dialogue.ts`), la SOURCE UNIQUE que la fenêtre et les touches consomment :
 *  · le RANG est celui de la liste VISIBLE (une réponse masquée par son `when` ne prend pas de
 *    numéro), et l'`id` reste celui de la DONNÉE — c'est lui que reçoit le choix `dialogue.reponse` ;
 *  · l'OFFRE tombe pour une bourse trop courte et pour un siège qui ne décide pas ;
 *  · le TEST annoncé est celui que le flux DÉCLARE, en ids stables (nœud `test`, `sequence`, `si`, effet
 *    `extendedTest` avec son DR cumulé) ; un flux sans jet n'annonce rien ;
 *  · une CONVERSATION naît avec sa `session`, monotone et au-dessus de ce qui est déjà archivé.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { afterEach, beforeEach, describe, it, expect } from 'vitest';
import { conversationEnVue, libelleDuTestAnnonce, reponsesDuNoeud, testAnnonce, ouvrirDialogue } from './dialogue';
import { conditionCtx, EMPTY_FLOW } from '../engine/flowCore';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { Dialogue, DialogueNode } from './monde/scene';
import { type Jeu } from './etat';
import { recordTurn, DIALOGUE_HISTORY_CAP, type DialogueTurn } from './monde/dialogueHistory';
import { BOURSE_TRAPPING_ID, withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { brancherLeCatalogue, catalogueBranche } from '../engine/policy';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, documentDeRaceDeTest, idDeFixtureSousCatalogue, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DU_PERSONNAGE, PERSONNAGE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { CharKey, Combatant } from '../engine/types';
import { toMoney } from '../engine/money';
import { etatInitialDuJeu } from './etatInitial';

const source = { book: 'livre-de-base', page: 1 } as const;
const catalogue = catalogueDeTest({
  'creatures.json': LIVRE_DU_PERSONNAGE['creatures.json'],
  'trappings.json': [{
    id: BOURSE_TRAPPING_ID, type: 'trappings', label: 'Bourse du dialogue', accord: 'feminin', categorie: 'trapping', subType: null,
    availability: null, price: null, qualities: [], source,
  }],
  'skills.json': [{ id: 'intuition', type: 'skills', label: 'Intuition', characteristic: 'initiative', acces: 'base', specs: [], source }],
});
const cc = conditionCtx({ flags: {}, gameTime: 0 });
const contexte = { cc, catalogue };

/** Héros porteur d'une bourse — la solvabilité d'une réponse payante se lit sur le GROUPE. */
const hero = (brass: number): Combatant =>
  withBourseMoney(combattantDeTest({ id: 'h1', camp: 'groupe' }), { gold: 0, silver: 0, brass }, idsDeTest, catalogue);

const noeud = (choices: DialogueNode['choix']): Dialogue => ({ id: 'd', start: { id: 'n1' }, nodes: [{ id: 'n1', desc: '…', choix: choices }] } as Dialogue);

const initial = etatInitialDuJeu(0);

/** État minimal : SOLO (un seul siège, il décide), la compagnie du groupe, une conversation ouverte sur son unique nœud. */
const etat = (dlg: Dialogue, over: Partial<Jeu> = {}, cat: Catalogue = catalogue): Jeu & CatalogueDeLaPartie =>
  ({
    dialogue: { dialogue: dlg, nodeId: 'n1', session: 1 },
    flags: {}, gameTime: 0, party: [hero(0)], catalogue: cat,
    compagnies: initial.compagnies, detenus: initial.detenus, compagnieDuGroupe: initial.compagnieDuGroupe,
    net: { mode: 'local', mySeat: 0, ownership: {} },
    battle: null, possessions: [],
    ...over,
  }) as never;

const testDIntuition: Flow = {
  kind: 'test',
  test: { skill: { id: 'intuition' }, difficulty: 'difficile', label: 'Quelque chose cloche' },
  reussite: { kind: 'sequence', etapes: [] },
  echec: { kind: 'sequence', etapes: [] },
} as Flow;

describe('reponsesDuNoeud — le RANG est celui de la liste VISIBLE', () => {
  it('une réponse masquée par son `when` ne prend PAS de numéro, et les ids de donnée sont conservés', () => {
    const dlg = noeud([
      { id: 'une', label: 'Une' },
      { id: 'cachee', label: 'Cachée', when: { kind: 'flag', expr: 'jamais' } },
      { id: 'trois', label: 'Trois' },
    ] as DialogueNode['choix']);
    const r = reponsesDuNoeud(etat(dlg));
    expect(r.map((x) => x.label)).toEqual(['Une', 'Trois']);
    expect(r.map((x) => x.rang)).toEqual([1, 2]);
    expect(r.map((x) => x.id)).toEqual(['une', 'trois']); // la 2ᵉ réponse VISIBLE est la 3ᵉ de la DONNÉE
  });

  it('hors dialogue : aucune réponse — la touche n’a rien à adresser', () => {
    expect(reponsesDuNoeud(etat(noeud([{ id: 'une', label: 'Une' }] as DialogueNode['choix']), { dialogue: null }))).toEqual([]);
  });
});

describe('reponsesDuNoeud — l’OFFRE, verdict partagé par le clic et par la touche', () => {
  it('bourse trop courte : la réponse payante est VISIBLE mais FERMÉE, avec sa raison', () => {
    const dlg = noeud([{ id: 'payer', label: 'Payer', price: { montant: { brass: 60 }, payeur: 'groupe' } }] as DialogueNode['choix']);
    const pauvre = reponsesDuNoeud(etat(dlg))[0];
    expect(pauvre.refus).toEqual({ motif: 'bourseInsuffisante', cout: pauvre.prix! });
    const riche = reponsesDuNoeud(etat(dlg, { party: [hero(240)] }))[0];
    expect(riche.refus).toBeUndefined();
  });
});

describe('testAnnonce — le jet vient du FLUX, en ids stables', () => {
  it('nœud `test` : la Compétence et la difficulté DÉCLARÉES', () => {
    expect(testAnnonce(testDIntuition, contexte)).toEqual({ skill: { id: 'intuition' }, difficulty: 'difficile' });
  });

  it('`seq` : le PREMIER jet rencontré — le seul que le clic déclenche', () => {
    const flow = { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: 'x' } }, testDIntuition] } as Flow;
    expect(testAnnonce(flow, contexte)?.skill).toEqual({ id: 'intuition' });
  });

  it('`if` : le jet de la branche que la Condition PREND', () => {
    const flow = (expr: string) => ({ kind: 'si', condition: { kind: 'flag', expr }, alors: testDIntuition } as Flow);
    expect(testAnnonce(flow('jamais'), contexte)).toBeUndefined();
    expect(testAnnonce(flow('!jamais'), contexte)?.skill).toEqual({ id: 'intuition' });
  });

  it('effet `extendedTest` : Compétence spécialisée, difficulté par DÉFAUT de `resoudreFlowTest`, DR cumulé', () => {
    const flow = { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'extendedTest', skill: { id: 'metier', spec: 'charpentier' }, label: 'Réparation', drCible: 5 } }] } as Flow;
    expect(testAnnonce(flow, contexte)).toEqual({ skill: { id: 'metier', spec: 'charpentier' }, difficulty: 'intermediaire', drCible: 5 });
  });

  it('Test que jette l’interlocuteur : l’annonce le dit', () => {
    const flow = { ...testDIntuition, test: { ...(testDIntuition as { test: object }).test, interlocuteur: true } } as Flow;
    const annonce = testAnnonce(flow, contexte);
    expect(annonce).toEqual({ skill: { id: 'intuition' }, difficulty: 'difficile', interlocuteur: true });
    expect(libelleDuTestAnnonce(annonce!)).not.toBe(libelleDuTestAnnonce({ ...annonce!, interlocuteur: undefined }));
  });

  it('flux SANS jet (ou absent) : aucun tag à annoncer', () => {
    expect(testAnnonce(undefined, contexte)).toBeUndefined();
    expect(testAnnonce({ kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'endDialogue' } }] } as Flow, contexte)).toBeUndefined();
  });

  it('Test d’une Compétence avancée que nul du groupe n’a, sans autre voie : la réponse se voit, fermée, sa raison dite ; une autre voie, un Test secret ou de l’interlocuteur l’ouvre. LDB 09 l.30', () => {
    const cat = catalogueDeTest({
      'trappings.json': catalogue['trappings.json'],
      'skills.json': [{ id: 'nage-de-test', type: 'skills', label: 'Nage de test', characteristic: 'force', acces: 'avancee', specs: [], source } as never],
    });
    const plongeon = (de: object = {}): Flow => ({ ...testDIntuition, test: { skill: { id: 'nage-de-test' }, difficulty: 'difficile', label: 'Plonger', ...de } }) as Flow;
    const refus = (de?: object) => reponsesDuNoeud(etat(noeud([{ id: 'plonger', label: 'Plonger', flow: plongeon(de) }] as DialogueNode['choix']), {}, cat))[0].refus;
    expect(refus()).toEqual({ motif: 'nonTentable', qui: null, quoi: { skill: { id: 'nage-de-test' } } });
    expect(refus({ ou: [{ characteristic: 'force' }] }), 'une autre voie').toBeUndefined();
    expect(refus({ interlocuteur: true }), 'l’interlocuteur le jette').toBeUndefined();
  });

  it('nœud `test` dont le `when` est FERMÉ : l’annonce suit la Condition du flux — aucun tag', () => {
    const ferme = { ...testDIntuition, test: { ...(testDIntuition as { test: object }).test, when: { kind: 'flag', expr: 'jamais' } } } as Flow;
    expect(testAnnonce(ferme, contexte)).toBeUndefined();
  });

  it('le tag SORT dans la réponse : la fenêtre n’a rien à recalculer', () => {
    const dlg = noeud([{ id: 'observer', label: 'L’observer discrètement', flow: testDIntuition }] as DialogueNode['choix']);
    expect(reponsesDuNoeud(etat(dlg))[0].test).toEqual({ skill: { id: 'intuition' }, difficulty: 'difficile' });
  });
});

describe('ouvrirDialogue — une conversation naît avec sa SESSION', () => {
  const dlg = noeud([{ id: 'une', label: 'Une' }] as DialogueNode['choix']);
  const archive = (session: number): DialogueTurn => ({ nodeText: 'n', choiceText: 'c', at: 0, dialogueId: 'd', session });

  it('l’id est DÉRIVÉ de l’archive, sans état caché : deux appels sur le MÊME historique concordent', () => {
    // PURETÉ : aucune variable de module ne survit d'un appel à l'autre — la 2ᵉ ouverture d'un même
    // état rend le même id, et un test n'hérite pas du compteur du test précédent.
    const a = ouvrirDialogue({ ...initial, dialogueHistory: [archive(7)] }, dlg, 'pnj');
    const b = ouvrirDialogue({ ...initial, dialogueHistory: [archive(7)] }, dlg, 'pnj');
    expect(a.session).toBe(8);
    expect(b.session).toBe(8);
  });

  it('une conversation qui a ARCHIVÉ un tour cède le numéro SUIVANT', () => {
    const premiere = ouvrirDialogue({ ...initial, dialogueHistory: [] }, dlg, 'pnj');
    expect(premiere.session).toBe(1);
    // …le joueur répond : le tour part à l'archive avec CETTE session (le choix `dialogue.reponse`).
    const seconde = ouvrirDialogue({ ...initial, dialogueHistory: [archive(premiere.session)] }, dlg, 'pnj');
    expect(seconde.session).toBe(2);
  });

  it('DEUX ouvertures sans tour archivé rendent le même id — sans conséquence atteignable', () => {
    // Une conversation qu'on quitte sans répondre n'archive RIEN : aucun tour ne porte cet id, donc
    // la relecture ne peut pas confondre deux groupes — elle ne voit QUE l'archive
    // (`groupConversations`, épinglé par `ui/DialogueHistoryScreen.test.tsx`).
    const a = ouvrirDialogue({ ...initial, dialogueHistory: [] }, dlg);
    const b = ouvrirDialogue({ ...initial, dialogueHistory: [] }, dlg);
    expect(b.session).toBe(a.session);
  });

  it('l’id part de ce qui est DÉJÀ archivé : une partie rechargée ne réattribue pas un numéro passé', () => {
    const suivant = ouvrirDialogue({ ...initial, dialogueHistory: [archive(41), archive(42)] }, dlg);
    expect(suivant.session).toBe(43);
    expect(suivant.nodeId).toBe('n1'); // la conversation s'ouvre au nœud de DÉPART du dialogue
  });

  it('la fenêtre glissante de l’archive évince les PLUS VIEUX tours, jamais le max', () => {
    // `DIALOGUE_HISTORY_CAP` borne l'archive par la fin (`recordTurn` → `slice(-cap)`) : le plus
    // GRAND id survit toujours, donc la dérivation ne peut pas régresser.
    const plein = Array.from({ length: DIALOGUE_HISTORY_CAP + 5 }, (_, i) => archive(i + 1));
    const borne = recordTurn(plein.slice(0, -1), plein[plein.length - 1]);
    expect(ouvrirDialogue({ ...initial, dialogueHistory: borne }, dlg).session).toBe(plein.length + 1);
  });
});

describe('conversationEnVue — la conversation en données (#4574)', () => {
  const dlg = noeud([{ id: 'sonder', label: 'Le sonder', flow: testDIntuition }, { id: 'payer', label: 'Payer', price: { montant: { brass: 60 }, payeur: 'groupe' } }] as DialogueNode['choix']);
  const avec = (entities: object[]) => etat(dlg, { scene: { entities } as never, dialogue: { dialogue: dlg, nodeId: 'n1', speakerId: 'gustav', session: 1 } });

  it('l’orateur par son id et son nom ; chaque réponse porte son Test en ids, son coût en Money, sans annonce composée', () => {
    expect(conversationEnVue(avec([{ id: 'gustav', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, label: 'Gustav', pos: { x: 0, y: 0 } }]))).toEqual({
      orateur: { id: 'gustav', nom: 'Gustav' },
      replique: '…',
      nouvelles: null,
      reponses: [
        { id: 'sonder', rang: 1, label: 'Le sonder', test: { skill: { id: 'intuition' }, difficulty: 'difficile' }, geste: { verbe: 'fenetreChoisir', args: ['dialogue', 'reponse', 'sonder'] } },
        { id: 'payer', rang: 2, label: 'Payer', prix: { gold: 0, silver: 5, brass: 0 }, refus: { motif: 'bourseInsuffisante', cout: toMoney({ silver: 5 }) }, geste: { verbe: 'fenetreChoisir', args: ['dialogue', 'reponse', 'payer'] } },
      ],
    });
  });

  it('sans interlocuteur sur la scène : aucun orateur', () => {
    expect(conversationEnVue(avec([]))?.orateur).toBeNull();
  });
});

describe('Dialogue sous le catalogue de la partie', () => {
  const classeDeLecture = idDeFixtureSousCatalogue('classe', 'classe-de-lecture', undefined, catalogue);
  const classeDeVeille = idDeFixtureSousCatalogue('classe', 'classe-de-veille', undefined, catalogue);
  const carriere = 'carriere-du-dialogue';
  const competence = 'lecture-du-dialogue';
  const espece = LIVRE_DU_PERSONNAGE['creatures.json'][0].appearance.species;
  const sousLeLivre = (classe: typeof classeDeLecture, label: string, prenom: string) => catalogueDeTest({
    ...livreDe(catalogue),
    'reglesOptionnelles.json': REGLES_DES_FLUX,
    'classes.json': [classeDeLecture, classeDeVeille].map((id) =>
      ({ id, type: 'classes', label: id, desc: 'Classe du dialogue.', source, trappings: [] })),
    'careers.json': [{ id: carriere, type: 'careers', label: 'Carrière du dialogue', desc: 'Carrière du dialogue.', class: { id: classe }, source }],
    'races.json': [{ ...documentDeRaceDeTest(espece, source), maleFirstNames: [prenom], femaleFirstNames: [prenom], lastNames: ['Témoin'] }],
    'skills.json': [{ id: competence, type: 'skills', label, characteristic: 'intelligence', acces: 'base', source }],
  });
  const a = sousLeLivre(classeDeLecture, 'Déchiffrage', 'Aline');
  const b = composer(bibliothequeDe(sousLeLivre(classeDeVeille, 'Vérification', 'Basile')), { regles: {}, coeur: '5e' });
  const c = sousLeLivre(classeDeVeille, 'Copie', 'Camille');
  const catalogues = [a, b, a];
  const condition = { kind: 'classeDeCarriere', classes: [classeDeLecture] } satisfies NonNullable<DialogueNode['choix'][number]['when']>;
  const porteur = combattantDeTest({ camp: 'groupe', career: carriere });
  type FluxDeReponse = NonNullable<DialogueNode['choix'][number]['flow']>;
  const jet = (
    characteristic: CharKey,
    decision: Pick<Extract<FluxDeReponse, { kind: 'test' }>['test'], 'when' | 'difficultyBy'> = {},
  ): FluxDeReponse => ({ kind: 'test', test: { characteristic, ...decision }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW });

  let ambiant: Catalogue | null;
  beforeEach(() => {
    ambiant = catalogueBranche();
    brancherLeCatalogue(() => c);
  });
  afterEach(() => {
    const precedent = ambiant;
    brancherLeCatalogue(precedent === null ? null : () => precedent);
  });

  it('filtre une réponse par la classe privée sans décaler les rangs visibles', () => {
    const dlg = noeud([
      { id: 'une', label: 'Une' },
      { id: 'soumise', label: 'Soumise à la classe', when: condition },
      { id: 'trois', label: 'Trois' },
    ]);
    const rangs = (cat: Catalogue) =>
      reponsesDuNoeud(etat(dlg, { party: [porteur] }, cat)).map(({ id, rang }) => [id, rang]);
    const admis = [['une', 1], ['soumise', 2], ['trois', 3]];
    expect(catalogues.map(rangs)).toEqual([admis, [['une', 1], ['trois', 2]], admis]);
  });

  it('annonce le sujet du test de la branche choisie par la classe privée', () => {
    const flow: FluxDeReponse = { kind: 'si', condition, alors: jet('force'), sinon: jet('agilite') };
    const dlg = noeud([{ id: 'sonder', label: 'Sonder', flow }]);
    const sujet = (cat: Catalogue) => reponsesDuNoeud(etat(dlg, { party: [porteur] }, cat))[0].test?.characteristic;
    expect(catalogues.map(sujet)).toEqual(['force', 'agilite', 'force']);
  });

  it('transmet au test son catalogue pour sa garde et sa difficulté', () => {
    const dlg = noeud([
      { id: 'garde', label: 'Sonder avec une garde', flow: jet('force', { when: condition }) },
      { id: 'difficulte', label: 'Sonder avec une difficulté', flow: jet('agilite', { difficultyBy: [{ when: condition, difficulty: 'difficile' }] }) },
    ]);
    const difficultes = (cat: Catalogue) =>
      reponsesDuNoeud(etat(dlg, { party: [porteur] }, cat)).map(({ test }) => test?.difficulty);
    expect(catalogues.map(difficultes)).toEqual([
      ['intermediaire', 'difficile'], [undefined, 'intermediaire'], ['intermediaire', 'difficile'],
    ]);
  });

  it('tire le nom de l’interlocuteur anonyme dans la banque privée de sa race', () => {
    const dlg = noeud([]);
    const locuteur = { id: 'locuteur', kind: 'personnage', creature: { id: PERSONNAGE_DE_SCENE }, pos: { x: 0, y: 0 } };
    const nom = (cat: Catalogue) => conversationEnVue(etat(dlg, {
      scene: { entities: [locuteur] } as never,
      dialogue: ouvrirDialogue({ ...initial, dialogueHistory: [] }, dlg, locuteur.id),
    }, cat))?.orateur;
    const aline = { id: 'locuteur', nom: 'Aline Témoin' };
    expect(catalogues.map(nom)).toEqual([aline, { id: 'locuteur', nom: 'Basile Témoin' }, aline]);
  });

  it('formate le test et son cumul avec la compétence et le cœur du même catalogue', () => {
    const test = { skill: { id: competence }, difficulty: 'difficile' as const };
    expect(catalogues.map((cat) => libelleDuTestAnnonce(test, cat))).toEqual([
      '[Déchiffrage — Difficile (−20)]', '[Vérification — Difficile (−2 DR)]', '[Déchiffrage — Difficile (−20)]',
    ]);
    expect(catalogues.map((cat) => libelleDuTestAnnonce({ ...test, drCible: 3 }, cat))).toEqual([
      '[Déchiffrage — Difficile (−20), 3 DR]', '[Vérification — Difficile (−2 DR), 3 DR]', '[Déchiffrage — Difficile (−20), 3 DR]',
    ]);
  });
});

describe('un accueil déjà entendu (`relu`, MyEdO/game#7967)', () => {
  const dlg: Dialogue = { ...noeud([{ id: 'partir', label: 'Partir.' }]), nodes: [{ id: 'n1', desc: 'Je suis Berthe.', relu: 'Encore vous.', choix: [{ id: 'partir', label: 'Partir.' }] }] } as Dialogue;
  const entendu = (nodeText: string, dialogueId = dlg.id) => etat(dlg, { dialogueHistory: [{ dialogueId, session: 0, nodeText }] as unknown as DialogueTurn[] });
  it('se présente la première fois, puis reconnaît qui revient ; un autre dialogue n’y compte pas', () => {
    expect([etat(dlg, { dialogueHistory: [] }), entendu('Je suis Berthe.'), entendu('Je suis Berthe.', 'autre')].map((s) => conversationEnVue(s)!.replique))
      .toEqual(['Je suis Berthe.', 'Encore vous.', 'Je suis Berthe.']);
  });
});
