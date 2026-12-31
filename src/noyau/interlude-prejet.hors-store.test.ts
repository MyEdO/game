/**
 * LE PRÉ-JET D'UNE ACTIVITÉ, sans store (#3059 S6) : pour chaque Activité d'interlude des oracles du Vétéran, le
 * Test que le volet affiche (`preJetDActivite`) est celui que le geste pose (`etapeDActivite`) — voie, valeur,
 * Difficulté, modificateurs —, et chacun vaut l'oracle figé de la fiche ; une Activité dont le héros ne peut tenter
 * aucune voie est refusée à l'ouverture, et le dit. Préparation de bataille : l'étape posée porte le Soutien et le
 * Test combiné.
 * LDB 09 l.30, LDB 12 l.187-206, LDB 23 l.64-70, LDB 23 l.195, ADE II 28 l.9-50
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero, skillCharacteristicById, speciesSkillDefaults } from '../engine/character';
import { withBourseMoney } from '../engine/bourse';
import { activityById, craftCatalog } from '../engine/activities';
import { cleDuTalentAApprendre, learnableTalents } from '../engine/apprentissage';
import { learnableSpells } from '../engine/grimoire';
import { cleDuSortAApprendre } from './depenseDePx';
import { soutienMod, testValue } from '../engine/skills';
import { careers, spells, testSkillLabel } from '../data';
import { preJetDActivite } from './verdictsDInterlude/voiesDuTest';
import { type CiblesChoisies } from './verdictsDInterlude/cibles';
import { battlePrepEntries, refusDePrepaDeBataille } from './massBattleFlow';
import { etapeCourante } from './cargaison.testkit';
import { retenirLesParticipants } from './cascade.testkit';
import type { Combatant, Difficulty, ItemInstance } from '../engine/types';
import type { ActivityDef } from '../engine/equipageDEtape';
import { faireConnaitreUnLieu, outiller, pratiquer, preJetPropose, tirerSansEffet, activiteOuverte, issueDActivite, idDeLActivite } from './interlude.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { testOuvert } from './testDeScene.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const SCENE = { ...emptyScene('altdorf-centre', 2, 2), label: 'Altdorf', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] };

const COUTEAU_DE_HARALD = { uid: 'arme-1', trappingId: 'couteau-de-harald', label: 'Couteau de Harald', kind: 'melee', qualities: [], enc: 0, equipped: false, requiresMastery: true } as unknown as ItemInstance;
const AMULETTE = { uid: 'art-1', label: 'Amulette étrange', kind: 'trapping', qualities: [], enc: 0, equipped: false, identified: false } as unknown as ItemInstance;
/** Les Compétences avancées que le Vétéran instruit a apprises. */
const INSTRUCTION: [string, string?][] = [['priere'], ['recherche'], ['projectiles', 'arc'], ['augure']];
const SORTS_DE_FEU = spells.filter((sp) => sp.famille === 'arcane' && sp.subType === 'Feu').map((sp) => sp.id).slice(0, 4);

/** Le Vétéran (soldat), sorcier du Feu instruit en Savoir (Magie), forgeron, riche de 1000 PX, qui porte une arme inhabituelle, un artefact,
 *  une Peur et un Péché : chaque Activité du catalogue trouve sa cible. */
function vétéran(seed = 1601, instruit = false): Combatant {
  const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', careerTalent: { id: 'guerrier-ne' }, speciesSkillAdvances: speciesSkillDefaults(entreeDe('species', 'humains-reiklander', catalogueDuProcessus())!), label: 'Vétéran', seed }), { gold: 20, silver: 0, brass: 0 }, idsDeTest);
  poserLInventaire(h, [...(h.items ?? []), COUTEAU_DE_HARALD, AMULETTE]);
  h.psychTraits = [{ type: 'peur' }];
  h.sinPoints = 1;
  h.talents.push({ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 } as never);
  h.spells = SORTS_DE_FEU;
  h.skills.push({ id: 'savoir', spec: 'magie', characteristic: 'intelligence', advances: 5 } as never);
  h.skills.push({ id: 'metier', spec: 'forgeron', characteristic: 'dexterite', advances: 8 } as never);
  h.xp = 1000;
  if (instruit) for (const [id, spec] of INSTRUCTION) h.skills.push({ id, ...(spec ? { spec } : {}), characteristic: skillCharacteristicById(id), advances: 5 } as never);
  return outiller(h);
}

/** Un banc à Altdorf, dés d'Événement posés, sur `party`. */
function banc(party: Combatant[]): Banc {
  const b = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party, scene: SCENE, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('altdorf') }) } });
  b.actions.ouvrirLInterlude(3);
  tirerSansEffet(b.getState);
  expect(b.getState().interlude?.phase, 'témoin : le tirage est dénoué').toBe('activities');
  return b;
}

const héros = (b: Banc, id: string): Combatant => b.getState().party.find((h) => h.id === id)!;

/** Les cibles que chaque Activité lit, et ce qu'elle exige d'engager avant (ouvrage, dépôt). */
const CIBLES: Record<string, (b: Banc, heroId: string) => CiblesChoisies> = {
  craft: (b, id) => { pratiquer(b.getState, id, 'craft', { ouvrage: craftCatalog()[0].id }); return {}; },
  learn: (b, id) => ({ talentId: cleDuTalentAApprendre(learnableTalents(héros(b, id))[0]) }),
  identify: () => ({ itemUid: 'art-1' }),
  'tester-objets-magiques': () => ({ itemUid: 'art-1' }),
  'entrainement-arme-inhabituelle': () => ({ itemUid: 'arme-1' }),
  mecenat: (b, id) => { b.actions.deposerALaBanque(id, 'mecenat', 1200); return { depotId: b.getState().bank[0]?.uid }; },
  'recherche-universitaire': (b, id) => ({ spellId: cleDuSortAApprendre(learnableSpells(héros(b, id)).find((x) => x.cost > 0)!) }),
};

/** ORACLES FIGÉS du Vétéran : le Test, sa valeur et sa Difficulté, lus sur sa fiche (gate de Classe LDB 23 l.195 ;
 *  Revenus et Réputation sur la Compétence de gain du soldat, LDB 08 l.110). */
const ORACLES: Record<string, { test: string; valeur: number; difficulte: Difficulty }> = {
  revenus: { test: 'Corps à corps (Base)', valeur: 41, difficulte: 'accessible' },
  craft: { test: 'Métier (Forgeron)', valeur: 41, difficulte: 'accessible' },
  learn: { test: 'Agilité', valeur: 37, difficulte: 'difficile' },
  identify: { test: 'Savoir (Magie)', valeur: 41, difficulte: 'intermediaire' },
  'entrainement-arme-inhabituelle': { test: 'Corps à corps', valeur: 41, difficulte: 'complexe' },
  mecenat: { test: 'Évaluation', valeur: 39, difficulte: 'intermediaire' },
  'entrainement-au-combat': { test: 'Corps à corps', valeur: 41, difficulte: 'intermediaire' },
  'recherche-de-savoir': { test: 'Savoir (Magie)', valeur: 41, difficulte: 'intermediaire' },
  reputation: { test: 'Corps à corps (Base)', valeur: 41, difficulte: 'complexe' },
  'semer-dissension-reperage': { test: 'Ragot', valeur: 36, difficulte: 'intermediaire' },
  punchausen: { test: 'Divertissement (Narration)', valeur: 36, difficulte: 'intermediaire' },
};

/** ORACLES FIGÉS du Vétéran INSTRUIT, sur les Activités dont le Vétéran ne peut tenter aucune voie. */
const ORACLES_INSTRUIT: Record<string, { test: string; valeur: number; difficulte: Difficulty }> = {
  penitence: { test: 'Prière', valeur: 41, difficulte: 'accessible' },
  'tester-objets-magiques': { test: 'Recherche', valeur: 41, difficulte: 'complexe' },
  'recherche-universitaire': { test: 'Recherche', valeur: 41, difficulte: 'intermediaire' },
};

/** Le refus dit au Vétéran, sur chaque Activité dont il ne peut tenter aucune voie (LDB 09 l.30). */
const REFUS: Record<string, object> = {
  penitence: { motif: 'nonTentable', qui: 'Vétéran', quoi: { skill: { id: 'priere' } } },
  'tester-objets-magiques': { motif: 'nonTentable', qui: 'Vétéran', quoi: { skill: { id: 'recherche' } } },
  'recherche-universitaire': { motif: 'nonTentable', qui: 'Vétéran', quoi: { skill: { id: 'recherche' } } },
};

/** Les carrières de la donnée où un héros peut commencer. */
const CARRIERES = careers.filter((c) => !c.prolonge).map((c) => c.id);

let soutenues = 0;
let combinees = 0;

/** Le refus de Revenus du conseiller sans Augmentation : sa Compétence de gain est Avancée (LDB 08 l.110, LDB 09 l.30). */
const REVENUS_CONSEILLER = { motif: 'nonTentable', qui: 'Conseiller', quoi: { skill: { id: 'savoir', spec: 'politique' } } };

/** L'étape de la Planification soutenue : base et cible. */
const PLANIF = { base: 46, cible: 56 };

/** Le geste qui ouvre `def` : le retrait du dépôt de Mécénat (`retirerDeLaBanque`), sinon pratiquer sa composition, le
 *  dé du prix d'un tuteur posé à 2. */
function geste(b: Banc, heroId: string, def: ActivityDef, cibles: CiblesChoisies): void {
  if (def.resolver === 'mecenat') b.actions.retirerDeLaBanque(cibles.depotId!);
  else pratiquer(b.getState, heroId, def.id, { ...cibles, tuteur: 2 });
}

/** Ouvre `id` par son geste : le pending posé et le pré-jet que le volet lit, sur le même état. */
function ouvrir(id: string, prepare?: (b: Banc) => void, seed?: number, instruit = false) {
  const h = vétéran(seed, instruit);
  const b = banc([h]);
  prepare?.(b);
  const cibles = CIBLES[id]?.(b, h.id) ?? {};
  const def = activityById(id)!;
  const preJet = preJetPropose(b.getState(), h.id, def, cibles);
  const pre = preJetDActivite(b.getState(), h.id, def, cibles);
  const refus = pre && 'refus' in pre ? pre.refus : undefined;
  const dit = ditParLeGeste(b, () => geste(b, h.id, def, cibles));
  return { b, h: héros(b, h.id), preJet, refus, pa: activiteOuverte(b.getState()), dit };
}

/** Le jet posé et le pré-jet confrontés à l'oracle : Test, valeur, Difficulté et modificateurs. */
function confronte(o: ReturnType<typeof ouvrir>, id: string, oracle: { test: string; valeur: number; difficulte: Difficulty }): void {
  const { pa, preJet } = o;
  expect(pa?.activityId, 'témoin : le geste ouvre le jet').toBe(id);
  expect(preJet, 'le volet a un pré-jet').toBeDefined();
  expect({ test: pa!.rollLabel, cible: pa!.target, difficulte: pa!.difficulty }, 'jet posé').toEqual({ test: oracle.test, cible: preJet!.target, difficulte: oracle.difficulte });
  expect({ test: testSkillLabel(preJet!.test), valeur: preJet!.value, difficulte: preJet!.difficulty }, 'pré-jet').toEqual(oracle);
}

describe('Pré-jet d’Activité — le volet affiche le Test que le geste pose', () => {
  it.each(Object.keys(ORACLES))('%s : voie, valeur, Difficulté et modificateurs du pré-jet == ceux du jet posé == l’oracle', (id) => {
    confronte(ouvrir(id), id, ORACLES[id]);
  });
  it.each(Object.keys(ORACLES_INSTRUIT))('%s, Vétéran instruit : le pré-jet == le jet posé == l’oracle', (id) => {
    confronte(ouvrir(id, undefined, undefined, true), id, ORACLES_INSTRUIT[id]);
  });
});

describe('Activité d’offre — le Test que son Flow pose, porté par le héros qui la pratique (LDB 23 l.195 ; ADE II 34 l.11)', () => {
  it('convalescence : Calme Très Difficile, jeté par le Vétéran, sans pré-jet d’Activité', () => {
    const h = vétéran();
    const b = banc([h]);
    pratiquer(b.getState, h.id, 'convalescence', { traitPsy: 'peur' });
    const pt = testOuvert(b.getState());
    expect(activiteOuverte(b.getState()), 'aucun jet d’Activité : le Flow pose son Test').toBeNull();
    expect({ heros: pt?.actorId, porteur: pt?.porteur, sujet: pt?.sujet, valeur: pt?.skillValue, difficulte: pt?.difficulty })
      .toEqual({ heros: h.id, porteur: { heroId: h.id, activite: 'convalescence' }, sujet: { skill: { id: 'calme' } }, valeur: 42, difficulte: 'tresDifficile' });
  });

  /** Le Test que le Flow de l'Activité de Classe pose au Vétéran (soldat, Guerriers), plus dur d'un Niveau hors de sa
   *  Classe (LDB 23 l.195), couvert par les Activités de Guerrier (AA 85 l.5). */
  const DE_CLASSE: [string, boolean, { skill: { id: string; spec?: string } }, number, Difficulty][] = [
    ['dernieres-nouvelles', false, { skill: { id: 'ragot' } }, 36, 'complexe'],
    ['observer-une-cible', false, { skill: { id: 'perception' } }, 29, 'complexe'],
    ['leitdorf', false, { skill: { id: 'corps-a-corps' } }, 41, 'complexe'],
    ['alcatani', false, { skill: { id: 'commandement' } }, 41, 'complexe'],
    ['fanmaris', true, { skill: { id: 'projectiles', spec: 'arc' } }, 36, 'complexe'],
  ];
  /** Le Test que le Flow d'une Activité hors Classe pose au Vétéran. LDB 09 l.97 ; VDM 19 l.24 */
  const HORS_CLASSE: typeof DE_CLASSE = [
    ['mendier', false, { skill: { id: 'charme' } }, 41, 'intermediaire'],
    ['augure', true, { skill: { id: 'augure' } }, 41, 'intermediaire'],
  ];
  it.each([...DE_CLASSE, ...HORS_CLASSE])('%s (instruit : %s) : le Test du Flow, jeté par le Vétéran à sa Difficulté', (id, instruit, sujet, valeur, difficulte) => {
    const h = vétéran(undefined, instruit);
    h.talents.push({ talentId: 'coude-a-coude', times: 2 });
    const b = banc([h]);
    pratiquer(b.getState, h.id, id, activityById(id)?.designe ? { cible: faireConnaitreUnLieu(b) } : {});
    const pt = testOuvert(b.getState());
    expect({ heros: pt?.actorId, porteur: pt?.porteur, sujet: pt?.sujet, valeur: pt?.skillValue, difficulte: pt?.difficulty })
      .toEqual({ heros: h.id, porteur: { heroId: h.id, activite: id }, sujet, valeur, difficulte });
  });

  it.each([
    ['fanmaris', { motif: 'nonTentable', qui: 'Vétéran', quoi: { skill: { id: 'projectiles', spec: 'arc' } } }],
    ['augure', { motif: 'nonTentable', qui: 'Vétéran', quoi: { skill: { id: 'augure' } } }],
  ])('%s : le Vétéran sans sa Compétence est refusé et le dit, rien ne s’ouvre, rien n’est consommé (LDB 09 l.30)', (id, refus) => {
    const h = vétéran();
    const b = banc([h]);
    const dit = ditParLeGeste(b, () => pratiquer(b.getState, h.id, id));
    expect([testOuvert(b.getState()), dit, b.getState().interlude!.perHero[h.id].left])
      .toEqual([null, { journal: [], refus }, 3]);
  });
});

describe('Pré-jet d’Activité — aucune voie tentable : l’ouverture est refusée et le dit (LDB 09 l.30)', () => {
  it.each(Object.keys(REFUS))('%s : le Vétéran ne peut tenter aucune voie, rien ne s’ouvre, rien n’est consommé', (id) => {
    const { b, h, pa, refus, dit } = ouvrir(id);
    expect(pa, 'aucun jet posé').toBeNull();
    expect(dit).toEqual({ journal: [], refus: REFUS[id] });
    expect(refus, 'le pré-jet porte le même refus').toEqual(REFUS[id]);
    expect(b.getState().interlude!.perHero[h.id].left, 'aucune Activité consommée').toBe(3);
  });

});

describe('Pré-jet d’Activité — la voie retenue est TENTABLE (LDB 09 l.30)', () => {
  it('Entraînement au Combat sans Projectiles : Corps à corps, même quand la Capacité de Tir nue dépasse', () => {
    // Graine 1607 : Capacité de Tir 42, Capacité de Combat 31.
    const { pa, preJet, h } = ouvrir('entrainement-au-combat', (b) => {
      const v = b.getState().party[0];
      v.skills = v.skills.filter((k) => k.id !== 'projectiles').map((k) => (k.id === 'corps-a-corps' ? { ...k, advances: 0 } : k));
      b.setState((s) => ({ party: [...s.party] }));
    }, 1607);
    expect(testValue(h, { skill: { id: 'projectiles' } }), 'témoin : la valeur nue de Projectiles dépasse Corps à corps').toBeGreaterThan(testValue(h, { skill: { id: 'corps-a-corps' } }));
    expect(pa!.teste).toEqual({ skill: { id: 'corps-a-corps' } });
    expect(preJet!.test).toEqual({ skill: { id: 'corps-a-corps' } });
  });
});

describe('Pré-jet d’Apprentissage — l’acharnement est un modificateur du Test (LDB 23 l.70)', () => {
  it('après une tentative ratée : Agilité 37, Difficile, +10 nommé', () => {
    const { b, h } = ouvrir('learn');
    b.actions.jetLancer('cascade', idDeLActivite(b.getState()));
    b.setState((s) => issueDActivite(s, { roll: 99, success: verdictFixe(false), sl: drFixe(-2) }));
    b.actions.jetValider('cascade');
    const talentId = cleDuTalentAApprendre(learnableTalents(h)[0]);
    expect(b.getState().party[0].echecsDApprentissage?.[talentId], 'témoin : une tentative ratée').toBe(1);
    const preJet = preJetPropose(b.getState(), h.id, activityById('learn')!, { talentId })!;
    pratiquer(b.getState, h.id, 'learn', { talentId, tuteur: 2 });
    const pa = activiteOuverte(b.getState())!;
    expect([pa.target, pa.difficulty, pa.mods?.filter((m) => m.label === 'Acharnement').map((m) => m.value)]).toEqual([preJet.target, 'difficile', [10]]);
    expect({ valeur: preJet.value, difficulte: preJet.difficulty, mods: preJet.mods.map((m) => [m.label, m.value]) })
      .toEqual({ valeur: 37, difficulte: 'difficile', mods: [['Acharnement', 10]] });
  });
});

describe('Préparation de bataille — l’étape posée porte le Soutien et le Test combiné (ADE II 28 l.19-46 ; LDB 12 l.187-206)', () => {
  it('Planification soutenue par le Second : Savoir (Guerre) soutenu, la ligne nomme le Soutien', () => {
    const instruit = (h: Combatant, advances: number) => { h.skills.push({ id: 'savoir', spec: 'guerre', characteristic: 'intelligence', advances } as never); return h; };
    const meneur = instruit(vétéran(), 10);
    const second = instruit(withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Second', seed: 1602 }), { gold: 1, silver: 0, brass: 0 }, idsDeTest), 5);
    const b = banc([meneur, second]);
    b.actions.amorcerLaBataille({ puissanceAlliee: 50, puissanceEnnemie: 55, plannedRounds: 3 });
    b.actions.fenetreChoisir('batailleDeMasse', 'ajouterAuPoste', 'planification', second.id);
    b.actions.menerLActionDeBataille(meneur.id, 'planification');
    retenirLesParticipants(b.getState, [meneur.id, second.id]);
    const e = etapeCourante(b.getState);
    expect(e.support, 'témoin : le Second soutient').toMatchObject({ count: 1, ids: [second.id] });
    expect({ base: e.base, cible: e.target }).toEqual({ base: PLANIF.base, cible: PLANIF.cible });
    expect(e.mods, 'la ligne nomme le Soutien').toContainEqual(expect.objectContaining(soutienMod(e.support)));
  });

  it.each(CARRIERES)('%s : chaque préparation que rien ne refuse ouvre son étape, Soutien et Test combiné compris', (careerId) => {
    const i = CARRIERES.indexOf(careerId);
    const instruit = (id: string, seed: number): Combatant => {
      const x = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: id, label: id, seed }), { gold: 1, silver: 0, brass: 0 }, idsDeTest);
      x.skills.push({ id: 'savoir', spec: 'guerre', characteristic: 'intelligence', advances: 3 + (seed % 7) } as never);
      return x;
    };
    const a = instruit(careerId, 9000 + i);
    const second = instruit(CARRIERES[(i + 17) % CARRIERES.length], 9500 + i);
    const b = ouvrirLeBanc({ graine: 7, desFixes: false, etat: { party: [a, second], scene: SCENE } });
    b.actions.ouvrirLInterlude(4);
    tirerSansEffet(b.getState);
    b.actions.amorcerLaBataille({ puissanceAlliee: 40 + (i % 30), puissanceEnnemie: 55, plannedRounds: 3 });
    // Réservoir de modificateur posé, comme un Repérage réussi le pose (ADE II 28 l.44).
    if (i % 2) b.setState((s) => ({ massBattle: { ...s.massBattle!, planningBonus: 20 } }));
    const ecarts: string[] = [];
    for (const { def } of battlePrepEntries(b.getState().massBattle!)) {
      if (def.assisted) b.actions.fenetreChoisir('batailleDeMasse', 'ajouterAuPoste', def.id, second.id);
      const refus = refusDePrepaDeBataille(b.getState().massBattle!, héros(b, a.id), def);
      b.setState(() => ({ pendingCascade: null }));
      b.actions.menerLActionDeBataille(a.id, def.id);
      if (!b.getState().pendingCascade) { if (refus == null) ecarts.push(`${def.id} : aucun refus, aucune étape`); continue; }
      if (def.assisted) retenirLesParticipants(b.getState, [a.id, second.id]);
      const e = etapeCourante(b.getState);
      const soutien = soutienMod(e.support);
      if (soutien && !e.mods?.some((m) => m.ref?.id === soutien.ref?.id && m.value === soutien.value)) ecarts.push(`${def.id} : Soutien absent de la ligne`);
      if (e.support?.count) soutenues++;
      if (e.second) combinees++;
    }
    expect(ecarts).toEqual([]);
  });

  it('couverture : des préparations soutenues et combinées ont été posées', () => {
    expect(soutenues, 'Soutien').toBeGreaterThan(0);
    expect(combinees, 'Test combiné').toBeGreaterThan(0);
  });
});

describe('Revenus — la Compétence de gain se tente (LDB 08 l.110, LDB 09 l.30)', () => {
  it('conseiller sans aucune Augmentation : sa Compétence de gain, Avancée, ne se tente pas, et Revenus est refusé', () => {
    const h = withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'conseiller', label: 'Conseiller', seed: 4001 }), { gold: 5, silver: 0, brass: 0 }, idsDeTest);
    h.skills = h.skills.map((k) => ({ ...k, advances: 0 }));
    const b = banc([h]);
    expect(ditParLeGeste(b, () => pratiquer(b.getState, h.id, 'revenus'))).toEqual({ journal: [], refus: REVENUS_CONSEILLER });
    expect(activiteOuverte(b.getState()), 'aucun jet posé').toBeNull();
  });
});
