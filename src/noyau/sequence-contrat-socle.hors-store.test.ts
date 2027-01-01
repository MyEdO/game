import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { openSequence, monoStep, choiceStep } from './rollSeam';
import { displayStep } from './etapesSansTest';
import { startCascade, pushStep, suspendActiveCascade } from './cascade';
import { advanceCascade, resolveRemainingCascade, runCascadeImmediate, resumeSuspendedCascade, passerLEtapeCourante } from './piloteDeCascade';
import { setClotureDeCascade } from './tableDEtape';
import { pushReveal } from './effets/journal';
import { dispatchCascadeDone } from './combat/clotureDeLaCascade';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { seedBattleRng } from './battleRng';
import { setCadence } from '../engine/cadence';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { fixtureText } from '../i18n/fixtureText';
import type { BuiltCascadeStep } from './stepBrand';
import type { GenreDeCascade } from './tablesPosees';
import { actorIn } from './monde/combatants';
import { avanceEtapeCascade, TESTE_DE_TEST } from './cascade.testkit';
import { PROJECTILE_DE_ZONE, poserLesSorts } from './sortDeTest.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { jouerAuxDes, testEtendu } from './testEtendu.testkit';
import { frapperLaPorte, porteFrappee } from './porteAEnfoncer.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';
import {
  apples,
  banc,
  COMBAT,
  get,
  groupe,
  joues,
  KIND_INERTE,
  KIND_JET,
  KIND_OUVRE_COMBAT,
  KIND_OUVRE_FLOW,
  KIND_OUVRE_FLOW_PUIS_COMBAT,
  KIND_OUVRE_FLOW_PUIS_QUITTE,
  KIND_OUVRE_FLOW_PUIS_REVELE,
  KIND_PILOTE_IMBRIQUE,
  KIND_QUITTE,
  KIND_REVELE,
  KIND_REVELE_A_PART,
  KIND_REVELE_UN_AUTOMATE,
  note,
  ouvrirSur,
  posee,
  poserLeBanc,
  ratesVus,
  reveler,
  set,
  slotsSousRevelation,
} from '../sequenceSocle.testkit';

poserLeBanc();

/** Une entrée du journal telle que l'hôte la rédige. */

poserLesSorts(PROJECTILE_DE_ZONE);

/** Les étapes d'AFFICHAGE de la sonde — porteur conduit par l'IA, donc AUCUN siège ne les tient. */
function sequenceDe(premierKind: GenreDeCascade): BuiltCascadeStep[] {
  const [h] = get().party;
  return [
    displayStep({ id: 's1', kind: premierKind, actorId: h.id, label: fixtureText('Étape 1') })!,
    displayStep({ id: 's2', kind: KIND_INERTE, actorId: h.id, label: fixtureText('Étape 2') })!,
  ];
}

describe('#1479 — `openSequence` ne rend JAMAIS un préfixe pour une séquence résolue', () => {
  it('séquence INTERROMPUE en vol (combat ouvert par l’applier) : rien n’est rendu, la séquence ENTIÈRE est parquée, et reprend UNE fois depuis son curseur', () => {
    let continuations = 0;
    const resolues = openSequence(get, set, {
      title: fixtureText('Sonde'), purpose: 'test', steps: sequenceDe(KIND_OUVRE_COMBAT),
    });
    if (resolues) continuations++; // le patron d'appel réel : « j'ai mes lignes, je joue mon dénouement »
    expect(resolues, 'un PRÉFIXE n’est pas une séquence résolue').toBeUndefined();
    expect(continuations, 'l’appelant n’a pas enchaîné sa continuation').toBe(0);
    expect(apples, 'seule la 1ʳᵉ étape a été appliquée').toBe(1);
    expect(get().suspendedCascades, 'la séquence est parquée derrière le combat, une fois').toHaveLength(1);
    const [parque] = get().suspendedCascades;
    expect(parque.participants.map((s) => s.id), 'la séquence ENTIÈRE est parquée').toEqual(['s1', 's2']);
    expect(parque.cursor, 'le curseur est posé derrière l’étape jouée').toBe(1);
    expect(parque.participants[0].committed, 's1 est jouée avant le parcage').toBe(true);
    expect(parque.piloteImmediat, 'le contexte de lancement voyage avec la séquence').toEqual({ arret: 'tenues' });

    set({ battle: null } as never);
    expect(resumeSuspendedCascade(get, set)).toBe(true);
    expect(apples, 's1 n’est pas rejouée, s2 est jouée une fois').toBe(2);
    expect(get().pendingCascade, 'la reprise du pilote n’ouvre aucune fenêtre').toBeNull();
    expect(get().suspendedCascades, 'la pile est vide').toEqual([]);
  });

  it('CONTRÔLE POSITIF — la MÊME séquence, sans interruption, rend bien ses étapes RÉSOLUES', () => {
    const resolues = openSequence(get, set, {
      title: fixtureText('Sonde'), purpose: 'test', steps: sequenceDe(KIND_INERTE),
    });
    expect(resolues?.map((s) => s.id), 'aucune interruption : l’appelant reçoit ses lignes').toEqual(['s1', 's2']);
    expect(apples).toBe(2);
    expect(get().suspendedCascades).toHaveLength(0);
  });
});

describe('#1595 — un combat DÉJÀ ouvert n’interrompt pas le pilote immédiat', () => {
  it('séquence de plusieurs étapes jouée en combat : toutes appliquées, rien n’est parqué', () => {
    set({ battle: COMBAT });
    openSequence(get, set, { title: fixtureText('Sonde'), purpose: 'test', steps: sequenceDe(KIND_INERTE) });
    expect(apples, 'chaque étape est appliquée une fois').toBe(2);
    expect(get().suspendedCascades, 'aucune étape n’est parquée derrière le combat en cours').toEqual([]);
  });
});

describe('#1479 — PARITÉ DE TRACE : le dé posé d’office par le curseur a SA ligne de journal', () => {
  it('cadence DÉFÉRÉE, cascade OUVERTE : le mono-jet est roulé À LA POSE, tracé, et visible au bilan', () => {
    const [h] = get().party;
    const jet = monoStep({
      id: 'sonde-jet', kind: KIND_JET, actor: h, label: fixtureText('Jet de sonde'),
      difficulty: 'intermediaire', stake: stakeRef('voyage', 'equipage-progression', undefined, catalogueDuProcessus()),
      ligne: { valeur: 50 }, teste: TESTE_DE_TEST,
    })!;
    setCadence('rapide'); // cadence déférée à un automate → aucun siège ne tient l'étape
    startCascade(get, set, { title: fixtureText('Sonde'), purpose: 'test', steps: [jet] });
    const pose = get().pendingCascade!.participants[0];
    expect(pose.result, 'le socle a roulé l’étape À LA POSE du curseur').toBeTruthy();
    const de = pose.result!.roll;
    const finalisee = advanceCascade(get, set);
    expect(finalisee, 'la séquence se dénoue — le curseur ne reste pas bloqué').toBeTruthy();
    expect(finalisee!.participants[0].result?.roll, 'le BILAN montre le dé qui a été joué').toBe(de);
    // L'entrée posée par le socle porte le couple dé/cible.
    const trace = get().journal.filter((e) => e.sorte === 'jet' && e.camp.roll === de && e.camp.cible === pose.result!.target);
    expect(trace.length, `aucune entrée de journal pour le dé ${de} — un jet roulé par le socle serait muet`).toBe(1);
  });
});
/** Le Sorcier, Langue (Magick) à 10 avances au moins, tenu par le siège local ou conduit par l'IA. */
function sorcier(aiControlled: boolean): ReturnType<typeof herosDeScenario> {
  const w = herosDeScenario(idsDeTest, 'sorcier');
  const langue = w.skills.find((s) => s.id === 'langue');
  if (langue) langue.advances = Math.max(langue.advances, 10);
  else w.skills.push({ id: 'langue', spec: 'magick', advances: 10 } as never);
  w.aiControlled = aiControlled;
  return w;
}
/** Le Flow qui fait incanter `w` : l'applier qui le joue ouvre l'hôte d'incantation (lanceur tenu) ou le joue d'office (IA). */
const incanter = (w: { id: string }): Flow => ({ kind: 'effet', effet: { type: 'castSpell', caster: { kind: 'entite', entityId: { id: w.id } }, spell: { id: 'armure-aethyrique' }, mode: 'jet' } });

describe('#4006 — la sortie d’hôte d’un Test de scène reprend la séquence qu’il a parquée', () => {
  /** Une séquence TENUE AU SLOT dont la 1ʳᵉ étape ouvre `flow` : validée, son applier la parque derrière l'hôte. */
  function parquerSous(flow: Flow): void {
    ouvrirSur(flow);
    const meneur = get().party[0];
    startCascade(get, set, { title: fixtureText('Parquée'), purpose: 'affichage', steps: [
      displayStep({ id: 'p1', kind: KIND_OUVRE_FLOW, actorId: meneur.id, label: fixtureText('Ouvre') })!,
      displayStep({ id: 'p2', kind: KIND_INERTE, actorId: meneur.id, label: fixtureText('Reste') })!,
    ] });
    get().jetValider('cascade');
    expect(get().suspendedCascades.map((c) => c.title), 'la séquence est parquée derrière l’hôte').toEqual(['Parquée']);
  }
  /** La séquence parquée est revenue au slot, à son curseur, une fois. */
  function reprise(): void {
    expect(get().suspendedCascades, 'la pile est vide').toEqual([]);
    expect(get().pendingCascade?.title, 'la séquence parquée tient le slot').toBe('Parquée');
    expect(get().pendingCascade?.cursor, 'à son curseur, derrière l’étape jouée').toBe(1);
    expect(apples, 'l’étape jouée n’est pas rejouée').toBe(1);
  }
  beforeEach(groupe);

  it('Test de scène validé : sa branche se joue, puis la séquence parquée est reprise', () => {
    parquerSous({ kind: 'test', test: { characteristic: 'force' }, reussite: posee('branche'), echec: posee('branche') });
    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    expect(get().flags.branche, 'la suite du Test est jouée').toBe(true);
    reprise();
  });

  const etendu: Flow = { kind: 'effet', effet: { type: 'extendedTest', characteristic: 'force', difficulty: 'tresFacile', label: 'Étendu', drCible: 1, flag: 'cede' } };
  const porte: Flow = { kind: 'effet', effet: { type: 'forceDoor', label: 'Porte', doorBE: 0, doorB: 1, flag: 'porte-ouverte' } };

  it('Test étendu mené à son terme : la séquence parquée est reprise', () => {
    parquerSous(etendu);
    let garde = 0;
    while (testEtendu(get()) && garde++ < 60) jouerAuxDes(banc);
    expect(testEtendu(get())).toBeNull();
    reprise();
  });

  it('Test étendu renoncé : la séquence parquée est reprise', () => {
    parquerSous(etendu);
    get().jetAnnuler('cascade');
    expect(testEtendu(get())).toBeNull();
    reprise();
  });

  it('porte enfoncée : la séquence parquée est reprise', () => {
    parquerSous(porte);
    let garde = 0;
    while (porteFrappee(get()) && garde++ < 60) frapperLaPorte(banc);
    expect(get().flags['porte-ouverte']).toBe(true);
    reprise();
  });

  it('porte renoncée : la séquence parquée est reprise', () => {
    parquerSous(porte);
    get().jetAnnuler('cascade');
    expect(porteFrappee(get())).toBeNull();
    reprise();
  });

  /** Une graine où le Test d'Incantation du Sorcier réussit sans Critique ni Maladresse. */
  const SEMIS_INCANTATION_SANS_SUITE = 7;
  /** Le Sorcier, tenu par le siège local, incante sous la séquence parquée : l'hôte d'incantation tient le slot. */
  function parquerSousLIncantation(): void {
    const w = sorcier(false);
    set({ party: [get().party[0], w] });
    parquerSous(incanter(w));
    expect(incantationEnCours(get()), 'prémisse : la fenêtre d’incantation vit').not.toBeNull();
    const hote = get().pendingCascade!;
    expect(hote.participants[hote.cursor].kind, 'prémisse : l’hôte d’incantation tient le slot').toBe('incantation');
  }

  it('incantation validée : la séquence parquée est reprise', () => {
    parquerSousLIncantation();
    seedBattleRng(SEMIS_INCANTATION_SANS_SUITE);
    jeterLIncantation(get());
    const r = incantationEnCours(get())!.result!;
    expect(r.cast && !r.isCritical && !r.isFumble, 'prémisse : le sort est lancé, sans conséquence appendue').toBe(true);
    get().jetValider('cascade');
    expect(incantationEnCours(get())).toBeNull();
    reprise();
  });

  it('incantation renoncée : la séquence parquée est reprise', () => {
    parquerSousLIncantation();
    get().jetAnnuler('cascade');
    expect(incantationEnCours(get())).toBeNull();
    reprise();
  });

  it('S4 — la branche ouvre un Test joué d’office : la reprise vient après les clôtures du Test externe, une fois', () => {
    const interne: Flow = { kind: 'test', test: { characteristic: 'agilite' }, reussite: posee('interne'), echec: posee('interne') };
    parquerSous({ kind: 'test', test: { characteristic: 'force' }, reussite: interne, echec: interne });
    const meneur = get().party[0];
    seedBattleRng(3);
    get().jetLancer('cascade', idDuTest(get()));
    expect(testOuvert(get())?.actorId, 'le Test externe est celui du Meneur').toBe(meneur.id);
    expect(testOuvert(get())?.success, 'précondition : le Test externe est raté (sa clôture `issueDuTest` se joue)').toBe(false);
    get().jetValider('cascade');
    expect(get().flags.interne, 'le Test interne s’est joué d’office').toBe(true);
    expect(ratesVus.filter((r) => r.actorId === meneur.id), 'la clôture du Test externe voit encore la séquence parquée').toEqual([{ actorId: meneur.id, sousLaPile: 'Parquée' }]);
    reprise();
  });

  it('garde — une étape passée EN COMBAT ne reprend rien', () => {
    parquerSous({ kind: 'test', test: { characteristic: 'force' }, reussite: posee('branche'), echec: posee('branche') });
    set({ battle: COMBAT });
    let suite = 0;
    passerLEtapeCourante(get, set, () => { suite++; });
    expect(suite, 'la suite est jouée').toBe(1);
    expect(get().pendingCascade, 'le slot est libéré').toBeNull();
    expect(get().suspendedCascades.map((c) => c.title), 'la séquence parquée reste au teardown du combat').toEqual(['Parquée']);
  });
});

describe('#4006 — le pilote immédiat à contexte parque au rang ce que son applier ouvre', () => {
  /** Les dénouements de séquence (`clotureDeCascade`), dans l'ordre : la clôture que le jeu branche, observée. */
  let denouements: string[] = [];
  beforeEach(() => {
    groupe();
    denouements = [];
    // Le `Get` du banc lui-même, comme `brancherLeJeu`.
    setClotureDeCascade((done) => { if (done) denouements.push(done.title); dispatchCascadeDone(banc.getState, set, done); });
  });
  const testDeForce: Flow = { kind: 'test', test: { characteristic: 'force' }, reussite: posee('force'), echec: posee('force') };
  /** La séquence du pilote, portée par l'Automate (aucun siège ne la tient : `openSequence` la pilote d'office). */
  function piloter(premierKind: GenreDeCascade): ReturnType<typeof openSequence> {
    const automate = get().party[1];
    return openSequence(get, set, { title: fixtureText('Journée'), purpose: 'travelDay', steps: [
      displayStep({ id: 'j1', kind: premierKind, actorId: automate.id, label: fixtureText('Étape 1') })!,
      displayStep({ id: 'j2', kind: KIND_INERTE, actorId: automate.id, label: fixtureText('Étape 2') })!,
    ] });
  }
  const pile = () => get().suspendedCascades.map((c) => c.title);
  /** Le Test de Force du Meneur, ouvert par l'applier, joué puis validé par son siège. */
  function jouerLeTestDeForce(): void {
    expect(testOuvert(get())?.actorId, 'le Test ouvert est celui du Meneur').toBe(get().party[0].id);
    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    expect(get().flags.force, 'la branche du Test est jouée').toBe(true);
  }
  /** La journée reprise une fois depuis son curseur, et dénouée une fois ; le Test s'est clos au geste qui l'a validé. */
  function journeeDenouee(): void {
    expect(apples, 'l’étape jouée n’est pas rejouée, la suivante est jouée une fois').toBe(2);
    expect(denouements, 'la journée, dénouée une fois').toEqual(['Journée']);
    expect(get().suspendedCascades, 'la pile est vide').toEqual([]);
  }

  it('slot nul, l’applier ouvre une séquence : la journée est parquée entière, reprise une fois à sa clôture, dénouée une fois', () => {
    ouvrirSur(testDeForce);
    expect(piloter(KIND_OUVRE_FLOW), 'rien n’est rendu').toBeUndefined();
    expect(apples, 'la suite n’est pas jouée par-dessus le Test').toBe(1);
    expect(pile(), 'la journée est parquée sous le Test').toEqual(['Journée']);
    const [parquee] = get().suspendedCascades;
    expect(parquee.participants.map((s) => s.id), 'la séquence ENTIÈRE est parquée').toEqual(['j1', 'j2']);
    expect(parquee.cursor, 'le curseur est posé derrière l’étape jouée').toBe(1);
    expect(parquee.piloteImmediat, 'le pilote la reprendra').toBeTruthy();
    expect(denouements, 'aucun dénouement avant la clôture du Test').toEqual([]);
    jouerLeTestDeForce();
    journeeDenouee();
  });

  it('slot vivant, l’applier ouvre une séquence d’un autre purpose : pile [slot d’entrée, journée], l’ouverte au slot', () => {
    ouvrirSur(testDeForce);
    const meneur = get().party[0];
    startCascade(get, set, { title: fixtureText('Vivante'), purpose: 'affichage', steps: [displayStep({ id: 'v1', kind: KIND_INERTE, actorId: meneur.id, label: fixtureText('Vivante') })!] });
    expect(piloter(KIND_OUVRE_FLOW), 'rien n’est rendu').toBeUndefined();
    expect(pile(), 'la journée est parquée au-dessus du slot d’entrée').toEqual(['Vivante', 'Journée']);
    expect(get().pendingCascade?.purpose, 'le Test ouvert tient le slot').toBe('test');
    expect(apples).toBe(1);
  });

  it('garde — séquence ouverte et close dans l’applier (Test joué d’office) : rien n’est parqué, la journée va au bout', () => {
    ouvrirSur({ kind: 'test', test: { characteristic: 'agilite' }, reussite: posee('agilite'), echec: posee('agilite') });
    const resolues = piloter(KIND_OUVRE_FLOW);
    expect(get().flags.agilite, 'le Test d’office est joué dans l’applier').toBe(true);
    expect(resolues?.map((s) => s.id), 'la journée est rendue résolue').toEqual(['j1', 'j2']);
    expect(get().suspendedCascades).toEqual([]);
    expect(get().pendingCascade).toBeNull();
  });

  it('l’applier ouvre une révélation qu’aucun siège ne tient : elle se joue d’office, puis la journée, une fois, rien n’attend (#6612)', () => {
    piloter(KIND_REVELE_UN_AUTOMATE);
    expect([apples, denouements, get().pendingCascade, pile()]).toEqual([2, ['Révélation', 'Journée'], null, []]);
  });

  it('hors de tout pilote, une révélation qu’aucun siège ne tient se joue d’office ; tenue, elle garde le slot (#6612)', () => {
    const reveleDe = (rang: number): void => pushReveal(get, set, { kind: 'effet', title: fixtureText('Révélation'), subjectId: get().party[rang].id, lines: [] });
    reveleDe(1);
    expect([denouements, get().pendingCascade, pile()]).toEqual([['Révélation'], null, []]);
    reveleDe(0);
    expect([denouements, get().pendingCascade?.title]).toEqual([['Révélation'], 'Révélation']);
  });

  it('slot vivant et append : la séquence étendue garde le slot, puis la journée reprend une fois', () => {
    const meneur = get().party[0];
    startCascade(get, set, { title: fixtureText('Vivante'), purpose: 'affichage', steps: [displayStep({ id: 'v1', kind: KIND_INERTE, actorId: meneur.id, label: fixtureText('Vivante') })!] });
    expect(piloter(KIND_REVELE), 'le pilote attend').toBeUndefined();
    expect(apples, 'la suite n’est pas jouée par-dessus la révélation').toBe(1);
    expect(pile()).toEqual(['Journée']);
    expect(get().pendingCascade?.participants.map((s) => s.label), 'la révélation rejoint le slot vivant').toEqual(['Vivante', 'Révélation']);

    avanceEtapeCascade(get);
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.label).toBe('Révélation');
    expect(denouements).toEqual([]);
    avanceEtapeCascade(get);
    expect(joues).toEqual(['v1', 'j2']);
    expect(denouements, 'le dénouement de la journée est joué une fois').toEqual(['Journée']);
    expect(get().pendingCascade).toBeNull();
    expect(pile()).toEqual([]);
  });

  it('deux ouvertures dans un applier : la seconde, puis la première, puis la journée, une fois', () => {
    ouvrirSur(testDeForce);
    expect(piloter(KIND_OUVRE_FLOW_PUIS_REVELE)).toBeUndefined();
    expect(pile(), 'la journée sous le Test, sous la révélation qui tient le slot').toEqual(['Journée', expect.any(String)]);
    expect(get().pendingCascade?.purpose).toBe('affichage');
    get().jetValider('cascade');
    expect(get().pendingCascade?.purpose, 'la révélation close, le Test revient au slot').toBe('test');
    expect(pile()).toEqual(['Journée']);
    expect(apples).toBe(1);
    jouerLeTestDeForce();
    journeeDenouee();
  });

  it('une ouverture puis un combat : la journée sous le Test derrière le combat ; le Test d’abord, puis la journée, une fois', () => {
    ouvrirSur(testDeForce);
    expect(piloter(KIND_OUVRE_FLOW_PUIS_COMBAT)).toBeUndefined();
    expect(get().suspendedCascades.map((c) => c.purpose), 'pile [journée, Test] derrière le combat').toEqual(['travelDay', 'test']);
    set({ battle: null } as never);
    expect(resumeSuspendedCascade(get, set), 'le teardown du combat reprend la tête de pile').toBe(true);
    expect(get().pendingCascade?.purpose, 'le Test revient au slot avant la journée').toBe('test');
    expect(apples).toBe(1);
    jouerLeTestDeForce();
    journeeDenouee();
  });

  it('garde — lancée en combat, une séquence ouverte par l’applier n’arrête pas la journée', () => {
    set({ battle: COMBAT });
    expect(piloter(KIND_REVELE_A_PART)).toBeUndefined();
    expect(apples, 'la journée est jouée en entier').toBe(2);
    expect(get().suspendedCascades, 'rien n’est parqué').toEqual([]);
    expect(get().pendingCascade?.purpose, 'la révélation tient le slot').toBe('affichage');
  });

  /** Une carte d'entrée en scène (`lancerLaScene`, `entreeEnScene.ts`), suivie d'une révélation si `mixte`, parquée avant la journée. */
  function entreeParquee(mixte: boolean): string {
    pushReveal(get, set, { kind: 'entreeEnScene', title: fixtureText('Entrée'), lines: [], sceneId: 'sonde-4006' }, { own: true });
    if (mixte) reveler(get, set, false);
    const titre = get().pendingCascade!.title;
    suspendActiveCascade(get, set);
    return titre;
  }
  const cartesDEntree = () => get().suspendedCascades.flatMap((c) => c.participants).filter((s) => s.reveal?.kind === 'entreeEnScene');

  it('cas B — l’entrée antérieure sort de la pile pendant l’applier (ouverture puis `quitterLaScene`) : l’ouverte passe avant la journée, reprise une fois', () => {
    ouvrirSur(testDeForce);
    const entree = entreeParquee(false);
    expect(pile(), 'prémisse : une entrée antérieure est en pile').toEqual([entree]);
    expect(piloter(KIND_OUVRE_FLOW_PUIS_QUITTE), 'rien n’est rendu').toBeUndefined();
    expect(cartesDEntree(), 'prémisse : l’entrée antérieure a quitté la pile pendant l’applier').toEqual([]);
    expect(pile(), 'la journée seule en pile').toEqual(['Journée']);
    expect(get().pendingCascade?.purpose, 'le Test ouvert tient le slot, avant la journée').toBe('test');
    expect(apples, 'la suite n’est pas jouée par-dessus le Test').toBe(1);
    expect(denouements).toEqual([]);
    jouerLeTestDeForce();
    journeeDenouee();
  });

  it('garde (cas C11) — une séquence mixte antérieure réécrite par une transition sans ouverture : le fait n’est pas levé, la journée va au bout', () => {
    const entree = entreeParquee(true);
    expect(cartesDEntree(), 'prémisse : la séquence antérieure porte une carte d’entrée').toHaveLength(1);
    const resolues = piloter(KIND_QUITTE);
    expect(cartesDEntree(), 'prémisse : la transition a réécrit la séquence antérieure').toEqual([]);
    const anterieure = [...get().suspendedCascades, get().pendingCascade].find((c) => c?.title === entree);
    expect(anterieure?.participants.map((s) => s.label), 'prémisse : la séquence antérieure survit, réduite à sa révélation').toEqual(['Révélation']);
    expect(resolues?.map((s) => s.id), 'la journée est rendue résolue').toEqual(['j1', 'j2']);
    expect(apples, 'la journée est jouée en entier').toBe(2);
    expect(pile(), 'rien n’est parqué par-dessus l’antérieure').toEqual([entree]);
    expect(get().pendingCascade, 'le slot reste libre').toBeNull();
    expect(denouements, 'le dénouement revient à l’appelant').toEqual([]);
  });

  it('pilote imbriqué — `openSequence` en surface I dans un applier, dont l’applier ouvre le Test : pile [externe, imbriquée], ordre Test, imbriquée, externe, une fois chacun', () => {
    ouvrirSur(testDeForce);
    setClotureDeCascade((done) => { if (done) denouements.push(`${done.title}@${apples}`); dispatchCascadeDone(banc.getState, set, done); });
    expect(piloter(KIND_PILOTE_IMBRIQUE), 'rien n’est rendu').toBeUndefined();
    expect(testOuvert(get())?.actorId, 'prémisse : l’applier imbriqué a ouvert le Test du Meneur').toBe(get().party[0].id);
    expect(apples, 'ni l’imbriquée ni l’externe ne jouent leur suite par-dessus le Test').toBe(2);
    expect(pile(), 'pile [externe, imbriquée]').toEqual(['Journée', 'Imbriquée']);
    expect(get().pendingCascade?.purpose, 'le Test ouvert tient le slot').toBe('test');
    expect(denouements, 'aucun dénouement avant la clôture du Test').toEqual([]);
    jouerLeTestDeForce();
    expect(denouements, 'l’imbriquée (3 étapes jouées), puis l’externe (4), une fois chacune').toEqual(['Imbriquée@3', 'Journée@4']);
    expect(get().suspendedCascades, 'la pile est vide').toEqual([]);
  });

  it('pilote imbriqué sous l’étape en validation d’une séquence qu’aucun siège ne tient, dont l’applier étend cette séquence : chaque étape se joue une fois, l’imbriquée reprend après elle', () => {
    const automate = get().party[1];
    ouvrirSur({ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: automate.id, ops: [{ op: 'condition', id: { id: 'extenue' }, durationRounds: { dice: { n: 1, sides: 10 } } }] } });
    pushStep(set, displayStep({ id: 'p1', kind: KIND_PILOTE_IMBRIQUE, actorId: automate.id, label: fixtureText('Au slot') })!, 'sequence');
    expect(get().pendingCascade?.participants.map((s) => s.id), 'prémisse : l’étape de l’Automate tient le slot').toEqual(['p1']);
    get().jetValider('cascade');
    while (get().pendingCascade) avanceEtapeCascade(get);
    expect(apples, 'l’étape qui lance l’imbriquée, puis ses deux étapes, une fois chacune').toBe(3);
    expect(joues, 'l’imbriquée dans son ordre').toEqual(['i1', 'i2']);
    expect(actorIn(get(), automate.id)?.conditions.map((c) => c.id), 'l’État du dé, posé une fois').toEqual(['extenue']);
    expect(get().suspendedCascades, 'la pile est vide').toEqual([]);
  });

  it('pilote non-jour qui lit son retour (`seaScorbut`) : son dénouement est routé une fois, après la clôture de ce que l’applier a ouvert', () => {
    const automate = get().party[1];
    let continuations = 0;
    const resolues = openSequence(get, set, { title: fixtureText('Scorbut'), purpose: 'seaScorbut', steps: [
      displayStep({ id: 'm1', kind: KIND_REVELE_A_PART, actorId: automate.id, label: fixtureText('Maladie 1') })!,
      displayStep({ id: 'm2', kind: KIND_INERTE, actorId: automate.id, label: fixtureText('Maladie 2') })!,
    ] });
    if (resolues) continuations++; // le patron d'appel réel (`continueSeaDayAfterCascade`, `voyageEnMer/journee.ts`)
    expect(get().pendingCascade?.purpose, 'prémisse : la révélation ouverte par l’applier tient le slot').toBe('affichage');
    expect(resolues, 'rien n’est rendu').toBeUndefined();
    expect(pile(), 'la séquence est parquée sous la révélation').toEqual(['Scorbut']);
    expect(apples, 'la suite n’est pas jouée par-dessus la révélation').toBe(1);
    expect(denouements, 'aucun dénouement avant la clôture de la révélation').toEqual([]);
    get().jetValider('cascade');
    expect(get().pendingCascade, 'prémisse : la révélation est close').toBeNull();
    expect(denouements, 'le dénouement est routé une fois').toEqual(['Scorbut']);
    expect(continuations, 'l’appelant n’a pas enchaîné sa continuation').toBe(0);
    expect(apples, 'la 2ᵉ étape est jouée une fois').toBe(2);
    expect(get().suspendedCascades, 'la pile est vide').toEqual([]);
  });

  describe('lancé dans la suite d’une étape passée : ce que l’applier ouvre passe avant la journée, puis la séquence parquée d’avant reprend à son curseur', () => {
    /** Le slot et la pile : `[titre, curseur]`, ou `null` pour un slot libre. */
    const slotEtPile = () => {
      const s = get();
      return { slot: s.pendingCascade ? [s.pendingCascade.title, s.pendingCascade.cursor] : null, pile: s.suspendedCascades.map((c) => [c.title, c.cursor]) };
    };
    /** `Parquée` jouée jusqu'à son curseur 1, parquée ; puis l'étape d'« Hôte » passée au curseur de sa séquence, dont la suite
     *  lance la journée. Rend le retour du pilote et le slot et la pile vus en fin de suite. */
    function sortieDontLaSuitePilote(premierKind: GenreDeCascade) {
      const meneur = get().party[0];
      startCascade(get, set, { title: fixtureText('Parquée'), purpose: 'affichage', steps: [
        displayStep({ id: 'p1', kind: KIND_INERTE, actorId: meneur.id, label: fixtureText('Jouée') })!,
        displayStep({ id: 'p2', kind: KIND_INERTE, actorId: meneur.id, label: fixtureText('Reste') })!,
      ] });
      get().jetValider('cascade');
      suspendActiveCascade(get, set);
      expect(slotEtPile(), 'prémisse : slot libre, la séquence parquée attend à son curseur').toEqual({ slot: null, pile: [['Parquée', 1]] });
      let retour: ReturnType<typeof openSequence>;
      let finDeSuite: ReturnType<typeof slotEtPile> | undefined;
      startCascade(get, set, { title: fixtureText('Hôte'), purpose: 'seaExposure', steps: [note()] });
      passerLEtapeCourante(get, set, () => {
        retour = piloter(premierKind);
        finDeSuite = slotEtPile();
        joues.push('suite-fin');
      });
      return { retour: retour!, finDeSuite: finDeSuite! };
    }
    /** Les gestes qui closent ce que l'applier a ouvert, puis la fin : la séquence parquée d'avant au slot, à son curseur ;
     *  validée, slot et pile vides. */
    function laParqueeReprend(dejaJoues: string[]): void {
      expect(slotEtPile(), 'la séquence parquée d’avant revient au slot, à son curseur').toEqual({ slot: ['Parquée', 1], pile: [] });
      expect(joues, 'ordre des étapes jouées').toEqual(dejaJoues);
      get().jetValider('cascade');
      expect(joues, 'la séquence parquée d’avant joue sa suite, une fois').toEqual([...dejaJoues, 'p2']);
      expect(slotEtPile(), 'slot et pile vides').toEqual({ slot: null, pile: [] });
    }
    const SEMIS_INCANTATION_SANS_SUITE = 7;
    /** Le Sorcier rejoint le groupe, derrière le Meneur et l'Automate. */
    const rejoint = (w: ReturnType<typeof sorcier>) => { set({ party: [...get().party, w] }); return w; };
    const CAS: { cas: string; kind: GenreDeCascade; flow: () => Flow; ouverte: string; denouee?: string; slotOuvert: () => unknown; clore: () => void }[] = [
      { cas: 'l’applier ouvre un Test', kind: KIND_OUVRE_FLOW, flow: () => testDeForce, ouverte: 'test', slotOuvert: () => get().pendingCascade?.purpose, clore: jouerLeTestDeForce },
      { cas: 'l’applier ouvre un Test puis le parque, slot libre', kind: KIND_OUVRE_FLOW_PUIS_QUITTE, flow: () => testDeForce, ouverte: 'test', slotOuvert: () => get().pendingCascade?.purpose, clore: jouerLeTestDeForce },
      { cas: 'l’applier ouvre l’incantation d’un lanceur tenu, validée', kind: KIND_OUVRE_FLOW, flow: () => incanter(rejoint(sorcier(false))), ouverte: 'incantation', denouee: 'Incantation', slotOuvert: () => get().pendingCascade?.participants[get().pendingCascade!.cursor].kind, clore: () => {
        seedBattleRng(SEMIS_INCANTATION_SANS_SUITE);
        jeterLIncantation(get());
        const r = incantationEnCours(get())!.result!;
        expect(r.cast && !r.isCritical && !r.isFumble, 'prémisse : le sort est lancé, sans conséquence appendue').toBe(true);
        get().jetValider('cascade');
        expect(incantationEnCours(get())).toBeNull();
      } },
      { cas: 'l’applier ouvre l’incantation d’un lanceur tenu, renoncée', kind: KIND_OUVRE_FLOW, flow: () => incanter(rejoint(sorcier(false))), ouverte: 'incantation', denouee: 'Incantation', slotOuvert: () => get().pendingCascade?.participants[get().pendingCascade!.cursor].kind, clore: () => {
        get().jetAnnuler('cascade');
        expect(incantationEnCours(get())).toBeNull();
      } },
    ];
    for (const { cas, kind, flow, ouverte, denouee, slotOuvert, clore } of CAS) it(`${cas} : l’ouverte, puis la journée, dénouées une fois chacune, puis la séquence parquée d’avant`, () => {
      ouvrirSur(flow());
      const { retour, finDeSuite } = sortieDontLaSuitePilote(kind);
      expect(retour, 'rien n’est rendu').toBeUndefined();
      expect(finDeSuite.pile, 'en fin de suite, la journée parquée au-dessus de la séquence d’avant').toEqual([['Parquée', 1], ['Hôte', 0], ['Journée', 1]]);
      expect(slotOuvert(), 'ce que l’applier a ouvert tient le slot').toBe(ouverte);
      expect(slotEtPile(), 'l’étape passée, sa séquence allée au bout quitte la pile, rien ne reprend par-dessus l’ouverte').toEqual({ slot: finDeSuite.slot, pile: [['Parquée', 1], ['Journée', 1]] });
      expect(denouements, 'la séquence de l’étape passée, seule dénouée avant la clôture de l’ouverte').toEqual(['Hôte']);
      clore();
      expect(denouements, 'l’ouverte, puis la journée, dénouées une fois chacune').toEqual(['Hôte', ...(denouee ? [denouee] : []), 'Journée']);
      laParqueeReprend(['p1', 'note', 'j1', 'suite-fin', 'j2']);
    });

    it('l’applier joue d’office l’incantation d’un lanceur IA : la journée est rendue finie à l’appelant, la sortie externe reprend la séquence parquée d’avant', () => {
      ouvrirSur(incanter(rejoint(sorcier(true))));
      const { retour, finDeSuite } = sortieDontLaSuitePilote(KIND_OUVRE_FLOW);
      expect(retour?.map((s) => s.id), 'la journée est rendue résolue à l’appelant').toEqual(['j1', 'j2']);
      expect(finDeSuite, 'en fin de suite, la sortie imbriquée de l’incantation n’a rien repris').toEqual({ slot: ['Hôte', 0], pile: [['Parquée', 1]] });
      expect(denouements, 'la séquence de l’incantation se dénoue, puis celle de l’étape passée ; celui de la journée revient à l’appelant').toEqual(['Incantation', 'Hôte']);
      laParqueeReprend(['p1', 'note', 'j1', 'j2', 'suite-fin']);
    });
  });
});

describe('#4075 — borne : au slot, une séquence hors du prédicat `sequenceDuPiloteAContexteHorsCombat` dont la dernière étape suspend se dénoue au même geste', () => {
  beforeEach(groupe);
  /** La dernière étape : un choix sans défaut (le pilote s'y arrête, `cascade.ts › piloteImmediat`) dont l'applier quitte la scène. */
  const choixQuiQuitte = () => choiceStep({ id: 'q', kind: KIND_QUITTE, actorId: get().party[1].id, label: fixtureText('Quitte'), options: [{ key: 'a', label: fixtureText('A') }] })!;
  const MONTAGES: { cas: string; poser: () => void; reprise: unknown }[] = [
    { cas: 'séquence sans pilote', reprise: undefined, poser: () => startCascade(get, set, { title: fixtureText('Tenue'), purpose: 'travelDay', steps: [choixQuiQuitte()] }) },
    { cas: 'pilote sans contexte', reprise: { sansContexte: true }, poser: () => { runCascadeImmediate(get, set, [choixQuiQuitte()]); } },
    { cas: 'pilote à contexte, en combat', reprise: { arret: 'tenues' }, poser: () => { set({ battle: COMBAT }); openSequence(get, set, { title: fixtureText('Tenue'), purpose: 'travelDay', steps: [choixQuiQuitte()] }); } },
  ];
  for (const [geste, jouer] of [['Suivant', advanceCascade], ['Tout résoudre', resolveRemainingCascade]] as const) for (const { cas, poser, reprise } of MONTAGES) {
    it(`${cas}, par « ${geste} » : la séquence finie est rendue à l’appelant, la pile est vide`, () => {
      poser();
      const tenue = get().pendingCascade!;
      expect([tenue.cursor, tenue.participants.length, tenue.piloteImmediat], `prémisse (${cas}) : le choix tient le slot`).toEqual([0, 1, reprise]);
      get().jetRegler('cascade', 'choix', 'a', 'q');
      const done = jouer(get, set);
      expect(apples, `prémisse (${cas}) : l’étape est jouée une fois`).toBe(1);
      expect(done?.participants.map((s) => s.id), `la séquence finie est rendue pour son dénouement (${cas})`).toEqual(['q']);
      expect(get().suspendedCascades, `la pile est vide (${cas})`).toEqual([]);
    });
  }
});

describe('#4075 — borne : une révélation émise sous une séquence au slot hors du prédicat `sequenceDuPiloteAContexteHorsCombat` la rejoint', () => {
  beforeEach(groupe);
  /** La dernière étape : un choix sans défaut (le pilote s'y arrête, `cascade.ts › piloteImmediat`) dont l'applier émet une révélation. */
  const choixQuiRevele = () => choiceStep({ id: 'q', kind: KIND_REVELE, actorId: get().party[1].id, label: fixtureText('Révèle'), options: [{ key: 'a', label: fixtureText('A') }] })!;
  const MONTAGES: { cas: string; poser: () => void; reprise: unknown }[] = [
    { cas: 'séquence sans pilote', reprise: undefined, poser: () => startCascade(get, set, { title: fixtureText('Tenue'), purpose: 'travelDay', steps: [choixQuiRevele()] }) },
    { cas: 'pilote sans contexte', reprise: { sansContexte: true }, poser: () => { runCascadeImmediate(get, set, [choixQuiRevele()]); } },
    { cas: 'pilote à contexte, en combat', reprise: { arret: 'tenues' }, poser: () => { set({ battle: COMBAT }); openSequence(get, set, { title: fixtureText('Tenue'), purpose: 'travelDay', steps: [choixQuiRevele()] }); } },
  ];
  for (const { cas, poser, reprise } of MONTAGES) {
    it(`${cas}, par « Suivant » : la révélation rejoint la séquence, elle n’ouvre pas la sienne`, () => {
      poser();
      const tenue = get().pendingCascade!;
      expect([tenue.cursor, tenue.participants.length, tenue.piloteImmediat], `prémisse (${cas}) : le choix tient le slot`).toEqual([0, 1, reprise]);
      get().jetRegler('cascade', 'choix', 'a', 'q');
      advanceCascade(get, set);
      expect(apples, `prémisse (${cas}) : l’étape est jouée une fois`).toBe(1);
      expect(slotsSousRevelation, `la séquence tient toujours le slot après l’émission (${cas})`).toEqual([tenue.purpose]);
      expect(get().pendingCascade?.purpose, `aucune séquence d’affichage au slot (${cas})`).not.toBe('affichage');
      expect(get().suspendedCascades, `aucune séquence parquée (${cas})`).toEqual([]);
    });
  }
  it('pilote à contexte, hors combat, par « Suivant » : la révélation ouvre la sienne, la séquence attend en pile, finie', () => {
    openSequence(get, set, { title: fixtureText('Tenue'), purpose: 'travelDay', steps: [choixQuiRevele()] });
    expect(get().pendingCascade?.piloteImmediat, 'prémisse : le choix tient le slot, sous son pilote à contexte').toEqual({ arret: 'tenues' });
    get().jetRegler('cascade', 'choix', 'a', 'q');
    advanceCascade(get, set);
    expect(slotsSousRevelation, 'la révélation tient le slot dès son émission').toEqual(['affichage']);
    const slot = get().pendingCascade;
    expect([slot?.purpose, slot?.participants.map((x) => x.label)], 'la révélation tient le slot, seule').toEqual(['affichage', ['Révélation']]);
    expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor]), 'la séquence attend en pile, finie').toEqual([['travelDay', 1]]);
  });
});
