/** La sortie d'hôte d'un Test de scène ou d'une Incantation. MyEdO/game#3981, #4248, #4255 */
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { type Banc } from './banc.testkit';
import { type BattleState } from './etatDeBataille';
import { monoStep, pushDisplay } from './rollSeam';
import { startCascade, suspendActiveCascade } from './cascade';
import { setClotureDeCascade } from './tableDEtape';
import { passerLEtapeCourante } from './piloteDeCascade';
import { runFlow } from './effets/effets';
import { dispatchCascadeDone } from './combat/clotureDeLaCascade';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { imposerLesD100 } from './battleRng.testkit';
import { fixtureText } from '../i18n/fixtureText';
import type { BuiltCascadeStep } from './stepBrand';
import type { CascadeStep } from './pendings/cascade';
import { TEST_DE_SCENE } from './effets/testDuFlux';
import { applyCounterspellOutcome } from './combat/contreSort';
import { ouvrirLIncantation } from './combat/incantation';
import { activeCombatant } from './combat/arme';
import { commitPlacedZone } from './combat/lancement';
import { advanceTurn } from './combat/passageDuTour';
import { startDisengage } from './rompreLeContact';
import { esquiver, prendreLaVoie } from './rompreLeContact.testkit';
import { openAttackCascade } from './combat/attaque';
import { bus, EVT } from './bus';
import { avanceEtapeCascade, draineCascade, TESTE_DE_TEST, draineEtapes } from './cascade.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { CritChoice, CastResult } from '../engine/magic';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { entreeDeNarration } from '../engine/journal';
import { texteRedige } from '../hote/journal.testkit';
import type { Jeu } from './etat';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { PROJECTILE_DE_ZONE, poserLesSorts } from './sortDeTest.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { idDeLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { incantationEnCours, incantationOrpheline } from './etapeDIncantation';
import { attaqueOrpheline } from './etapeDAttaque';
import { apples, banc, flagsVus, get, groupe, KIND_INERTE, KIND_VOIT_LES_FLAGS, NET0, note, posee, poserLeBanc, set } from '../sequenceSocle.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';
import { tirerEnPremier } from './tirRapide.testkit';

poserLesSorts(PROJECTILE_DE_ZONE);
poserLeBanc();

/** Les ids des étapes au curseur que voit, à chaque état publié pendant `geste`, un abonné qui relève l'hôte orphelin
 *  (`attaqueOrpheline`, `incantationOrpheline`, #1852 cond. 3). */
function orphelinsPublies(abonner: Banc['subscribe'], geste: () => void): string[] {
  const fautes: string[] = [];
  const desabonner = abonner((s: Jeu) => {
    const pc = s.pendingCascade;
    const st = pc?.participants[pc.cursor];
    if (attaqueOrpheline(s, st) || incantationOrpheline(s, st)) fautes.push(st!.id);
  });
  geste();
  desabonner();
  return fautes;
}

describe('#3981 — la clôture d’un Test de scène hors combat rend le slot à son état d’avant', () => {
  beforeEach(groupe);
  const testDeForce: Flow = { kind: 'test', test: { characteristic: 'force' }, reussite: posee('force'), echec: posee('force') };
  const nom = (s: CascadeStep) => (s.kind === TEST_DE_SCENE ? 'test' : s.id);

  it('une séquence [hôte test, note] arrive à `note` après `jetValider(\'test\')`', () => {
    runFlow(get, set, testDeForce);
    startCascade(get, set, { title: fixtureText('Suite'), purpose: 'test', steps: [note()] });
    expect(get().pendingCascade?.participants.map((s) => nom(s)), 'prémisse : la séquence porte le Test puis la note').toEqual(['test', 'note']);
    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    expect(get().flags.force, 'la branche du Test est jouée').toBe(true);
    const slot = get().pendingCascade;
    expect(slot?.participants[slot.cursor]?.id, 'le curseur est posé sur la note').toBe('note');
    expect(testOuvert(get())).toBeNull();
  });

  it('une cascade « Autre » suspendue par `openSkillTest` revient au slot après la clôture du Test', () => {
    startCascade(get, set, { title: fixtureText('Autre'), purpose: 'affichage', steps: [note()] });
    runFlow(get, set, testDeForce);
    expect(get().suspendedCascades.map((c) => c.title), 'prémisse : « Autre » est suspendue sous le Test').toEqual(['Autre']);
    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    expect(get().pendingCascade?.title, '« Autre » tient le slot').toBe('Autre');
    expect(get().suspendedCascades).toEqual([]);
  });

  it('un Test seul se ferme : slot vide, pile vide', () => {
    runFlow(get, set, testDeForce);
    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    expect(get().pendingCascade).toBeNull();
    expect(get().suspendedCascades).toEqual([]);
  });
  it('la branche du Test se joue AVANT l’étape suivante, même jouée d’office', () => {
    runFlow(get, set, { ...testDeForce, reussite: posee('x'), echec: posee('x') });
    const jet = monoStep({ id: 'jet-auto', kind: KIND_VOIT_LES_FLAGS, actor: get().party[1], label: fixtureText('Jet auto'), difficulty: 'intermediaire', stake: stakeRef('voyage', 'equipage-progression', undefined, catalogueDuProcessus()), ligne: { valeur: 50 }, teste: TESTE_DE_TEST })!;
    startCascade(get, set, { title: fixtureText('Suite'), purpose: 'test', steps: [jet] });
    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    expect(flagsVus, 'le jet d’office s’applique une fois, sur l’état que la branche a produit').toEqual([{ x: true }]);
    expect(get().pendingCascade, 'la séquence allée au bout est dénouée').toBeNull();
  });

  it('un Test ouvert par la branche est la suite IMMÉDIATE de l’hôte, et se valide à son tour', () => {
    const testB: Flow = { ...testDeForce, reussite: posee('B'), echec: posee('B') };
    runFlow(get, set, { ...testDeForce, reussite: testB, echec: testB });
    startCascade(get, set, { title: fixtureText('Suite'), purpose: 'test', steps: [note()] });
    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    const slot = get().pendingCascade!;
    expect(slot.participants.map((s) => nom(s)), 'B s’insère juste derrière A').toEqual(['test', 'test', 'note']);
    expect(slot.cursor, 'le curseur est posé sur B').toBe(1);
    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    expect(get().flags.B, 'la branche de B est jouée').toBe(true);
    const apres = get().pendingCascade!;
    expect(apres.participants[apres.cursor]?.id, 'le curseur est posé sur la note').toBe('note');
    expect(testOuvert(get())).toBeNull();
  });

  it('#4429 — un Test DERNIER dont la branche ouvre un Test : B suit le Test dans la MÊME séquence', () => {
    const testB: Flow = { ...testDeForce, reussite: posee('B'), echec: posee('B') };
    runFlow(get, set, { ...testDeForce, reussite: testB, echec: testB });
    const hote = get().pendingCascade!;
    expect(hote.participants.map((s) => nom(s)), 'prémisse : le Test est la dernière étape de sa séquence').toEqual(['test']);
    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    const slot = get().pendingCascade!;
    expect(slot.title, 'la séquence de le Test tient le slot').toBe(hote.title);
    expect(slot.participants.map((s) => `${nom(s)}${s.committed ? '[C]' : ''}`), 'le Test validé, B derrière lui').toEqual(['test[C]', 'test']);
    expect(slot.participants[0].id, 'le Test est la même étape').toBe(hote.participants[0].id);
    expect(slot.cursor, 'le curseur est posé sur B').toBe(1);
    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    expect(get().flags.B, 'la branche de B est jouée').toBe(true);
    expect(get().pendingCascade, 'la séquence allée au bout quitte le slot').toBeNull();
  });

  it('#4429 — aucun état publié ne pose le curseur sur un Test orphelin : sortie d’hôte suivie d’étapes (#1852 cond. 3)', () => {
    runFlow(get, set, testDeForce);
    startCascade(get, set, { title: fixtureText('Suite'), purpose: 'test', steps: [note()] });
    get().jetLancer('cascade', idDuTest(get()));
    expect(orphelinsPublies(banc.subscribe, () => get().jetValider('cascade')), 'le slot se vide et le Test se valide dans le MÊME état').toEqual([]);
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.id, 'prémisse : la sortie a mené à la note').toBe('note');
  });

  /** Le Test appendu hors du curseur n'a pas la main (#6586) : ses verbes sont refusés et l'étape au curseur n'est pas
   *  appliquée à sa place ; elle jouée, l'hôte prend le curseur et sa branche se joue. */
  const hoteHorsDuCurseur = (auCurseur: BuiltCascadeStep) => {
    startCascade(get, set, { title: fixtureText('Avant'), purpose: 'test', steps: [auCurseur] });
    runFlow(get, set, { ...testDeForce, reussite: posee('x'), echec: posee('x') });
    expect(get().pendingCascade?.participants.map((s) => nom(s)), 'prémisse : le Test est appendu derrière le curseur').toEqual([auCurseur.id, 'test']);
    const sequence = get().pendingCascade!.participants.map((s) => s.id);
    get().jetLancer('cascade', sequence[1]);
    expect(get().pendingCascade?.participants[1].result ?? null, 'le Test hors du curseur ne se lance pas').toBeNull();
    expect(get().flags.x, 'sa branche attend').toBeUndefined();
    expect(apples, 'l’étape au curseur n’est pas appliquée à la place de l’hôte').toBe(0);
    const slot = get().pendingCascade;
    expect(slot?.title, 'le slot « Avant » est conservé').toBe('Avant');
    expect([slot?.participants.map((s) => s.id), slot?.cursor], 'la séquence est intacte, le curseur sur son étape').toEqual([sequence, 0]);
    avanceEtapeCascade(get);
    expect(testOuvert(get())?.id, 'le Test prend le curseur').toBe(sequence[1]);
    avanceEtapeCascade(get);
    expect(get().flags.x, 'la branche du Test est jouée').toBe(true);
    expect(testOuvert(get())).toBeNull();
  };
  it('un Test derrière une note au curseur attend la note', () => hoteHorsDuCurseur(note()));
  it('un Test derrière un jet du meneur non lancé attend ce jet, et sa branche n’est pas perdue', () => hoteHorsDuCurseur(
    monoStep({ id: 'jet-meneur', kind: KIND_INERTE, actor: get().party[0], label: fixtureText('Jet meneur'), difficulty: 'intermediaire', stake: stakeRef('voyage', 'equipage-progression', undefined, catalogueDuProcessus()), ligne: { valeur: 50 }, teste: TESTE_DE_TEST })!,
  ));

  it('une sortie imbriquée qui dénoue sa séquence ne reprend pas la pile : la sortie externe la reprend après sa suite', () => {
    startCascade(get, set, { title: fixtureText('Autre'), purpose: 'affichage', steps: [note()] });
    suspendActiveCascade(get, set);
    const pendantLaSuite: string[][] = [];
    startCascade(get, set, { title: fixtureText('Hôte'), purpose: 'affichage', steps: [note()] });
    passerLEtapeCourante(get, set, () => {
      runFlow(get, set, testDeForce);
      const jet = monoStep({ id: 'jet-auto', kind: KIND_VOIT_LES_FLAGS, actor: get().party[1], label: fixtureText('Jet auto'), difficulty: 'intermediaire', stake: stakeRef('voyage', 'equipage-progression', undefined, catalogueDuProcessus()), ligne: { valeur: 50 }, teste: TESTE_DE_TEST })!;
      startCascade(get, set, { title: fixtureText('Interne'), purpose: 'test', steps: [jet] });
      get().jetLancer('cascade', idDuTest(get()));
      get().jetValider('cascade');
      expect(flagsVus, 'prémisse : la séquence interne est allée au bout').toHaveLength(1);
      pendantLaSuite.push(get().suspendedCascades.map((c) => c.title));
    });
    expect(pendantLaSuite, 'pendant la suite externe, « Autre » reste parquée').toEqual([['Autre']]);
    expect(get().pendingCascade?.title, 'la sortie externe la reprend').toBe('Autre');
    expect(get().suspendedCascades).toEqual([]);
  });
});

describe('#4248 — l’hôte d’incantation se clôt par la sortie d’hôte', () => {
  /** Sorcier contre un ennemi lanceur de `sort`, combat ouvert ; `ia` donne la main à l'ennemi. */
  function duel(ia: boolean, sort = 'flechette'): { lanceur: Combatant; cible: Combatant } {
    const w = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', careerTalent: { id: 'magie-mineure' }, seed: 707 });
    w.spells = [sort];
    banc.getState().ensemencerLeTirage(21);
    banc.setState({ party: [w] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    draineEtapes(banc.getState);
    banc.getState().ensemencerLeTirage(21);
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const [E, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
    autres.forEach((e) => (e.dead = true));
    E.spells = [sort];
    H.pos = { x: 10, y: 10 }; E.pos = { x: 14, y: 10 };
    poserLesBlessures(H, blessuresDeBase(99, 99, H)); poserLesBlessures(E, blessuresDeBase(99, 99, E));
    if (ia) b.turn = b.order.indexOf(E.id);
    // Le Sort de l'IA sans Contre-sort : le sorcier a déjà tenté sa Dissipation ce Round. LDB 46 l.159
    if (ia) H.dispelledThisRound = true;
    banc.setState({ battle: { ...b }, pendingCascade: null });
    return ia ? { lanceur: E, cible: H } : { lanceur: H, cible: E };
  }

  /** Incante la Fléchette au jet figé, l'hôte ouvert comme `castSpell`, puis « Appliquer ». */
  function incante(lanceur: Combatant, cible: Combatant, maladresse: boolean): void {
    ouvrirLIncantation(banc.getState, banc.setState, lanceur, {
        casterId: lanceur.id, targetId: cible.id, spellId: 'flechette', missile: true,
        result: maladresse
          ? { cast: false, roll: 99, target: 40, sl: drFixe(-3), isCritical: false, isFumble: true }
          : { cast: true, roll: 21, target: 60, sl: drFixe(2), isCritical: false, isFumble: false },
      });
    banc.getState().jetValider('cascade');
  }

  /** Incante le Projectile de zone (ZdE) au jet critique, l'hôte ouvert comme `castSpell`, puis « Appliquer ». */
  function incanteZone(lanceur: Combatant, cible: Combatant, ia: boolean, critChoice: CritChoice): void {
    ouvrirLIncantation(banc.getState, banc.setState, lanceur, {
        casterId: lanceur.id, targetId: cible.id, spellId: PROJECTILE_DE_ZONE.id, missile: true, counterspellRouted: true, critChoice,
        result: { cast: true, roll: 22, target: 60, sl: drFixe(2), isCritical: true, isFumble: false },
        zone: { center: null, ...(ia ? { autoCenter: { x: 10, y: 10 } } : {}) },
      });
    banc.getState().jetValider('cascade');
  }

  const journal = () => banc.getState().battle!.log.map((l) => texteRedige(l.entree));
  const etapes = () => banc.getState().pendingCascade!.participants.map((p) => `${p.kind}${p.committed ? '[C]' : ''}${p.table?.result ? '[R]' : ''}`);

  it('lanceur héros : l’étape d’incantation est validée et son Imparfaite reste montrée au joueur', () => {
    const { lanceur, cible } = duel(false);
    incante(lanceur, cible, true);
    const c = banc.getState().pendingCascade!;
    expect(c.participants[0], 'l’hôte d’incantation est une étape validée de sa séquence').toMatchObject({ kind: 'incantation', committed: true });
    expect(c.participants[c.cursor], 'le dé du Tableau attend la main du joueur').toMatchObject({ kind: 'tableDIncantationImparfaite' });
    expect(c.participants[c.cursor].table?.result, 'rien n’est tiré dans le dos du joueur').toBeUndefined();
    avanceEtapeCascade(banc.getState);
    const revele = banc.getState().pendingCascade!;
    expect(revele.participants[revele.cursor], 'l’Imparfaite tirée s’affiche dans la même séquence').toMatchObject({ kind: 'incantationImparfaite' });
  });

  it('lanceur IA : son Imparfaite se joue d’office, PUIS son tour reprend', () => {
    const { lanceur, cible } = duel(true);
    incante(lanceur, cible, true);
    expect(banc.getState().pendingCascade, 'aucun siège ne tient la conséquence : la séquence va au bout').toBeNull();
    banc.avancer(5000);
    const j = journal();
    const imparfaite = j.findIndex((l) => /Incantation Imparfaite/.test(l));
    expect(imparfaite, 'l’Imparfaite du lanceur IA est appliquée').toBeGreaterThanOrEqual(0);
    expect(activeCombatant(banc.getState().battle!)?.id, 'le tour de l’IA a repris et fini').not.toBe(lanceur.id);
    expect(j.findIndex((l) => /Round 2/.test(l)), 'la reprise de l’IA vient après la conséquence').toBeGreaterThan(imparfaite);
  });

  it('lanceur IA sans conséquence : la situation se ferme et son tour reprend', () => {
    const { lanceur, cible } = duel(true);
    incante(lanceur, cible, false);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(incantationEnCours(banc.getState())).toBeNull();
    banc.avancer(5000);
    expect(activeCombatant(banc.getState().battle!)?.id).not.toBe(lanceur.id);
  });

  it('#4429 — lanceur héros : aucun état publié ne pose le curseur sur un hôte orphelin (#1852 cond. 3)', () => {
    const { lanceur, cible } = duel(false);
    expect(orphelinsPublies(banc.subscribe, () => incante(lanceur, cible, true)), 'le slot se vide et l’hôte se valide dans le MÊME état').toEqual([]);
    expect(banc.getState().pendingCascade!.participants[0], 'prémisse : l’hôte est validé').toMatchObject({ kind: 'incantation', committed: true });
  });

  it('#4429 — lanceur IA : le Tableau d’Imparfaite que pousse `applyCast` suit l’hôte dans SA séquence, dénouée une fois', () => {
    const denouees: string[][] = [];
    setClotureDeCascade((done) => {
      if (done) denouees.push(done.participants.map((p) => `${p.kind}${p.committed ? '[C]' : ''}`));
      dispatchCascadeDone(banc.getState, banc.setState, done);
    });
    const { lanceur, cible } = duel(true);
    incante(lanceur, cible, true);
    expect(banc.getState().pendingCascade, 'aucun siège ne tient la conséquence : la séquence va au bout').toBeNull();
    expect(denouees.map((etapes) => etapes.slice(0, 2)), 'une séquence : l’hôte validé, puis le Tableau').toEqual([['incantation[C]', 'tableDIncantationImparfaite[C]']]);
  });

  it('ZdE, lanceur héros : la pose au clic clôt l’hôte et laisse le Tableau à la main du joueur', () => {
    const { lanceur, cible } = duel(false, PROJECTILE_DE_ZONE.id);
    incanteZone(lanceur, cible, false, 'critique');
    commitPlacedZone(banc.getState, banc.setState, { x: 14, y: 10 });
    expect(banc.getState().pendingCascade!.cursor).toBe(1);
    expect(etapes(), 'l’hôte validé, le dé du Tableau pas tiré').toEqual(['incantation[C]', 'tableDIncantationImparfaite']);
    expect(banc.getState().battle!.acted).toBe(true);
  });

  it('ZdE, lanceur IA, Puissance totale : la séquence va au bout et son tour reprend une seule fois', () => {
    const { lanceur, cible } = duel(true, PROJECTILE_DE_ZONE.id);
    incanteZone(lanceur, cible, true, 'puissance');
    expect(banc.getState().pendingCascade).toBeNull();
    const j = journal();
    expect(j.some((l) => l.includes(`lance ${PROJECTILE_DE_ZONE.label}`)), 'la zone est posée d’office').toBe(true);
    expect(j.some((l) => /Incantation Imparfaite Mineure/.test(l)), 'l’Imparfaite est appliquée').toBe(true);
    banc.avancer(5000);
    expect(journal().filter((l) => /— Round 2 —/.test(l)), 'une seule reprise du tour').toHaveLength(1);
  });

  it('ZdE, lanceur IA, effet critique : la sortie d’hôte enchaîne la Localisation du Critique, la Déviation du joueur, puis le Tableau tiré', () => {
    const { lanceur, cible } = duel(true, PROJECTILE_DE_ZONE.id);
    incanteZone(lanceur, cible, true, 'critique');
    const imparfaites = () => journal().filter((l) => /Incantation Imparfaite Mineure/.test(l)).length;
    expect(banc.getState().pendingCascade!.cursor).toBe(1);
    expect(etapes(), 'la Localisation attend le joueur touché').toEqual(['incantation[C]', 'localisationDuCoup', 'tableDIncantationImparfaite']);
    expect(imparfaites(), 'le Tableau n’est pas tiré').toBe(0);
    expect(draineCascade(banc.getState).filter((k) => k !== 'operationsDe'), 'le joueur tire sa Localisation, valide sa Déviation et son Coup Critique (hors les dés de sa rangée), l’IA tire son Tableau').toEqual(['localisationDuCoup', 'deviation', 'critique']);
    expect(imparfaites(), 'le Tableau est tiré').toBeGreaterThan(0);
    expect(banc.getState().pendingCascade, 'la séquence se clôt').toBeNull();
  });

  it.each([
    { spellId: 'flechette', zone: false, focalise: false, diction: false },
    { spellId: PROJECTILE_DE_ZONE.id, zone: true, focalise: false, diction: false },
    { spellId: PROJECTILE_DE_ZONE.id, zone: true, focalise: true, diction: false },
    { spellId: 'flechette', zone: false, focalise: true, diction: true },
  ])('#4431 — $spellId critique dissipé (focalisé : $focalise, Diction : $diction)', ({ spellId, zone, focalise, diction }) => {
    const { lanceur, cible } = duel(false, spellId);
    if (diction) lanceur.talents.push({ id: 'diction-instinctive', times: 1 });
    if (focalise) lanceur.focus = { spell: spellId, dr: 4 };
    const blessures = cible.wounds.current;
    ouvrirLIncantation(banc.getState, banc.setState, lanceur, {
        casterId: lanceur.id, targetId: zone ? lanceur.id : cible.id, spellId, missile: true,
        counterspellRouted: true, critChoice: 'puissance',
        result: { cast: true, roll: 22, target: 60, sl: drFixe(4), isCritical: true, isFumble: false },
        ...(zone ? { zone: { center: null } } : {}),
      });
    applyCounterspellOutcome(banc.getState, banc.setState, cible,
      { dispelled: true, counter: { roll: 5, target: 60, sl: drFixe(6), success: verdictFixe(true), isDouble: false }, drDuSort: -2, log: entreeDeNarration(fixtureText('Dissipé')) });
    expect(incantationEnCours(banc.getState())?.result).toMatchObject({ dispelled: true, cast: false, isCritical: true });
    banc.getState().jetValider('cascade');

    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(banc.getState().battle!.combatants.find((c) => c.id === cible.id)?.wounds.current).toBe(blessures);
    expect(journal().join('\n')).not.toMatch(/Puissance totale/);
    const cascade = banc.getState().pendingCascade;
    const jets = cascade?.participants.filter((p) => p.kind === 'tableDIncantationImparfaite') ?? [];
    expect(jets).toEqual(diction ? [] : [expect.objectContaining({
      incantationImparfaite: expect.objectContaining({ severity: 'mineure' }),
    })]);
  });
});

describe('#4255 — une clôture d’hôte hors sortie d’hôte n’efface pas la suite de sa séquence', () => {
  /** Sorcier contre un ennemi, combat ouvert, la main au héros. */
  function duel(): { heros: Combatant; ennemi: Combatant } {
    const w = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', careerTalent: { id: 'magie-mineure' }, seed: 707 });
    w.spells = [PROJECTILE_DE_ZONE.id];
    banc.getState().ensemencerLeTirage(21);
    banc.setState({ party: [w] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    draineEtapes(banc.getState);
    banc.getState().ensemencerLeTirage(21);
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const [E, ...autres] = b.combatants.filter((c) => c.camp === 'ennemis');
    autres.forEach((e) => (e.dead = true));
    H.pos = { x: 10, y: 10 }; E.pos = { x: 11, y: 10 };
    poserLesBlessures(H, blessuresDeBase(40, 40, H)); poserLesBlessures(E, blessuresDeBase(40, 40, E));
    b.turn = b.order.indexOf(H.id);
    banc.setState({ battle: { ...b }, pendingCascade: null });
    return { heros: H, ennemi: E };
  }

  /** Une étape déjà appendue DERRIÈRE l'hôte de la séquence, avant sa clôture. */
  function suiteDejaAppendue(heros: Combatant): void {
    pushDisplay(banc.setState, { id: 'suite-appendue', kind: 'issueDuPiegeALame', actorId: heros.id, icon: 'objet/arme', label: fixtureText('suite'), outcome: [{ entree: entreeDeNarration(fixtureText('suite')) }] });
  }

  /** Le Projectile de zone (ZdE) au jet figé, l'hôte ouvert comme `castZoneSpell`. */
  function incanteZone(heros: Combatant, result: CastResult): void {
    ouvrirLIncantation(banc.getState, banc.setState, heros, {
        casterId: heros.id, targetId: heros.id, spellId: PROJECTILE_DE_ZONE.id, missile: true, counterspellRouted: true,
        result, zone: { center: null },
      });
  }

  const etapes = () => banc.getState().pendingCascade?.participants.map((p) => `${p.id}${p.committed ? '[C]' : ''}`);

  it('ZdE qui n’aboutit pas : l’hôte d’incantation est validé, l’étape qui le suit reste au curseur', () => {
    const { heros } = duel();
    incanteZone(heros, { cast: false, roll: 77, target: 40, sl: drFixe(-3), isCritical: false, isFumble: false });
    suiteDejaAppendue(heros);
    banc.getState().jetValider('cascade');
    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(etapes()![0]).toMatch(/\[C\]$/);
    expect(etapes()![1]).toBe('suite-appendue');
    expect(banc.getState().pendingCascade!.cursor).toBe(1);
  });

  it('ZdE posée dans le vide : l’hôte d’incantation est validé, l’étape qui le suit reste au curseur', () => {
    const { heros } = duel();
    incanteZone(heros, { cast: true, roll: 21, target: 60, sl: drFixe(2), isCritical: false, isFumble: false });
    banc.getState().jetValider('cascade');
    suiteDejaAppendue(heros);
    commitPlacedZone(banc.getState, banc.setState, { x: 10, y: 14 });
    expect(incantationEnCours(banc.getState())).toBeNull();
    expect(banc.getState().battle!.acted, 'le Sort lancé à vide consomme l’Action').toBe(true);
    expect(etapes()![0]).toMatch(/\[C\]$/);
    expect(etapes()![1]).toBe('suite-appendue');
    expect(banc.getState().pendingCascade!.cursor).toBe(1);
  });

  const genres = () => banc.getState().pendingCascade?.participants.map((p) => `${p.kind}${p.committed ? '[C]' : ''}`);

  it('Fuite (coup dans le dos critique) : le coup, ses conséquences puis le Test du fuyard passent devant l’étape qui suit le choix', () => {
    const { heros, ennemi } = duel();
    heros.engagedWith = [ennemi.id]; ennemi.engagedWith = [heros.id];
    heros.armour = { tete: 2, corps: 2, brasG: 2, brasD: 2, jambeG: 2, jambeD: 2 };
    poserLesBlessures(heros, blessuresDeBase(60, 60, heros));
    ennemi.characteristics['capacite-de-combat'] = 60;
    startDisengage(banc.getState, banc.setState, heros);
    suiteDejaAppendue(heros);
    imposerLesD100(33);
    prendreLaVoie(banc.getState, 'fuir');
    vi.restoreAllMocks();
    expect(genres()).toEqual(['coupDansLeDos[C]', 'localisationDuCoup', 'toucheEnFuyant']);
    const [{ participants, cursor }] = banc.getState().suspendedCascades;
    expect(participants[cursor].kind, 'la suite attend son tour').toBe('issueDuPiegeALame');
  });

  describe('#4255 lot 2 — toute tentative de ZdE se résout par `applyCast`', () => {
    const rate: CastResult = { cast: false, roll: 77, target: 40, sl: drFixe(-3), isCritical: false, isFumble: false };

    it('ZdE non posée ratée, focalisée : l’Action et le focus sont consommés, l’Imparfaite Mineure suit l’hôte (LDB 46 l.135)', () => {
      const { heros } = duel();
      heros.focus = { spell: PROJECTILE_DE_ZONE.id, dr: 4 };
      incanteZone(heros, rate);
      banc.getState().jetValider('cascade');
      expect(incantationEnCours(banc.getState())).toBeNull();
      expect(banc.getState().battle!.acted, 'la tentative consomme l’Action').toBe(true);
      expect(heros.focus, 'l’énergie focalisée est perdue').toBeUndefined();
      expect(genres()).toEqual(['incantation[C]', 'tableDIncantationImparfaite']);
    });

    it('ZdE non posée en Maladresse : l’hôte validé, le Tableau d’Imparfaite suit dans la cascade (LDB 46 l.88)', () => {
      const { heros } = duel();
      incanteZone(heros, { ...rate, roll: 99, isFumble: true });
      banc.getState().jetValider('cascade');
      expect(genres()).toEqual(['incantation[C]', 'tableDIncantationImparfaite']);
      expect(banc.getState().pendingCascade!.cursor).toBe(1);
      expect(banc.getState().battle!.acted).toBe(true);
    });

    it('ZdE DISSIPÉE : aucun effet, l’Action est consommée', () => {
      const { heros, ennemi } = duel();
      const avant = { h: heros.wounds.current, e: ennemi.wounds.current };
      incanteZone(heros, { cast: false, dispelled: true, roll: 21, target: 60, sl: drFixe(2), isCritical: false, isFumble: false });
      banc.getState().jetValider('cascade');
      expect(incantationEnCours(banc.getState())).toBeNull();
      expect(banc.getState().battle!.acted).toBe(true);
      expect({ h: heros.wounds.current, e: ennemi.wounds.current }, 'personne n’est touché').toEqual(avant);
    });

    it('ZdE posée dans une zone vide : le composant est consumé (LDB 46 l.114), l’Action consommée, personne n’est touché', () => {
      const { heros, ennemi } = duel();
      poserLInventaire(heros, [...(heros.items ?? []), objetDeTest('composant-d-incantation', { uid: 'comp-projectile', sortLie: PROJECTILE_DE_ZONE.id })]);
      const avant = { h: heros.wounds.current, e: ennemi.wounds.current };
      incanteZone(heros, { cast: true, roll: 21, target: 60, sl: drFixe(2), isCritical: false, isFumble: false });
      banc.getState().jetValider('cascade');
      commitPlacedZone(banc.getState, banc.setState, { x: 10, y: 14 });
      expect(banc.getState().battle!.acted).toBe(true);
      expect((heros.items ?? []).some((it) => it.uid === 'comp-projectile'), 'le composant est consumé').toBe(false);
      expect({ h: heros.wounds.current, e: ennemi.wounds.current }).toEqual(avant);
    });

    for (const [nom, res] of [
      ['ratée', rate],
      ['en Maladresse', { ...rate, roll: 99, isFumble: true }],
      ['dissipée', { ...rate, dispelled: true }],
    ] as const) {
      it(`ZdE non posée ${nom} d’un lanceur IA : la fenêtre se ferme, aucun coup n’est porté`, () => {
        const { ennemi } = duel();
        ennemi.spells = [PROJECTILE_DE_ZONE.id];
        ennemi.pos = { x: 14, y: 10 };
        const b = banc.getState().battle!;
        banc.setState({ battle: { ...b, turn: b.order.indexOf(ennemi.id) } });
        const coups: string[] = [];
        const gestesManques: string[][] = [];
        const off = bus.on(EVT.ANIM_ATTACK, (p) => (p.kind === 'spell' && !p.result.cast ? gestesManques.push([p.from, p.to]) : coups.push(p.to)));
        incanteZone(ennemi, res);
        banc.getState().jetValider('cascade');
        banc.avancer(8000);
        off?.();
        expect(incantationEnCours(banc.getState())).toBeNull();
        expect(coups).toEqual([]);
        expect(gestesManques, 'le geste manqué reste au lanceur').toEqual([[ennemi.id, ennemi.id]]);
      });
    }
  });

  describe('#4255 lot 3 — la clôture d’un hôte de combat garde les étapes qui le suivent', () => {
    /** Le héros Engagé avec l'ennemi, le menu de Désengagement ouvert, une étape déjà appendue derrière lui. */
    function desengagementSuivi(avantage: number): { heros: Combatant; ennemi: Combatant } {
      const { heros, ennemi } = duel();
      heros.engagedWith = [ennemi.id]; ennemi.engagedWith = [heros.id];
      poserLElan(heros, avantage); poserLElan(ennemi, 0);
      startDisengage(banc.getState, banc.setState, heros);
      suiteDejaAppendue(heros);
      return { heros, ennemi };
    }
    const suiteAuCurseur = (...jouees: string[]) => {
      expect(genres()).toEqual([...jouees.map((genre) => `${genre}[C]`), 'issueDuPiegeALame']);
      expect(banc.getState().pendingCascade!.cursor).toBe(jouees.length);
    };

    it('Sacrifier l’Avantage : l’étape qui suit le choix reste au curseur (LDB 15 l.47)', () => {
      const { heros } = desengagementSuivi(3);
      prendreLaVoie(banc.getState, 'sacrifier');
      expect(heros).toMatchObject({ advantage: 0, engagedWith: [] });
      expect(banc.getState().battle!.acted, 'l’Action est préservée').toBe(false);
      suiteAuCurseur('desengagement');
    });

    it('Esquive appliquée : l’étape qui suit le Désengagement reste au curseur (LDB 15 l.49)', () => {
      const { heros, ennemi } = desengagementSuivi(0);
      esquiver(banc.getState, banc.setState, 'gagne');
      expect(heros.engagedWith).not.toContain(ennemi.id);
      expect(banc.getState().battle!.acted, 'l’Esquive est l’Action').toBe(true);
      suiteAuCurseur('desengagement', 'esquiveDuDesengagement');
    });

    it('Désengagement renoncé : l’étape qui le suit reste au curseur, rien ne s’est joué', () => {
      const { heros, ennemi } = desengagementSuivi(0);
      banc.getState().jetAnnuler('cascade');
      expect([heros.engagedWith, banc.getState().battle!.acted]).toEqual([[ennemi.id], false]);
      suiteAuCurseur('desengagement');
    });

    it('attaque annulée avant le jet : l’hôte est validé, l’étape qui le suit reste au curseur', () => {
      const { heros, ennemi } = duel();
      openAttackCascade(banc.getState, banc.setState, { attackerId: heros.id, targetId: ennemi.id, location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
      suiteDejaAppendue(heros);
      banc.getState().jetAnnuler('cascade');
      expect(attaqueEnCours(banc.getState())).toBeNull();
      suiteAuCurseur('jetDAttaque');
    });

    it('charge défaite avant le jet : positions rendues, l’hôte est validé, l’étape qui le suit reste au curseur (LDB 15 l.35)', () => {
      const { heros, ennemi } = duel();
      const chargeUndo = { pos: { [heros.id]: { x: 6, y: 10 } }, facing: {}, movedPreAction: false, movementUsed: 0, advGained: 1, gainedAdvBefore: false, chargedBefore: false, avecAvantageBefore: false, visee: undefined };
      poserLElan(heros, 1);
      openAttackCascade(banc.getState, banc.setState, { attackerId: heros.id, targetId: ennemi.id, location: null, result: null, fromCharge: true, chargeUndo }, fixtureText('Charge'), 'action/attaquer');
      suiteDejaAppendue(heros);
      banc.getState().jetAnnuler('cascade');
      expect(attaqueEnCours(banc.getState())).toBeNull();
      expect(heros.pos).toEqual({ x: 6, y: 10 });
      expect(heros.advantage, 'l’Avantage de la charge est rendu').toBe(0);
      suiteAuCurseur('jetDAttaque');
    });

    /** Tir rapide en interruption (LDB 11 l.97-103) à la pause de début de Round : le héros tire sur un ennemi
     *  qui se défend (siège MJ, Bout Portant LDB 14 l.40) ou non, et dont la sauvegarde (LDB 85 l.98) suspend
     *  ou non le coup. */
    function tirRapide(defendu: boolean, suspendu: boolean): void {
      const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 3 });
      H.fortune = 0; H.pos = { x: 0, y: 0 };
      const E: Combatant = JSON.parse(JSON.stringify(H));
      E.id = 'ennemi-tir'; E.label = 'Gobelin'; E.camp = 'ennemis';
      E.pos = defendu ? { x: 1, y: 0 } : { x: 3, y: 0 };
      poserLesBlessures(E, blessuresDeBase(99, 99, E));
      if (suspendu) E.traits = [{ id: 'demoniaque', value: 8 }] as never;
      H.talents = [{ id: 'tir-rapide', times: 1 }];
      H.weapons = [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 30, qualities: [], loaded: true }] as never;
      H.characteristics['capacite-de-tir'] = 80;
      const battle: BattleState = {
        combatants: [H, E], order: [E.id, H.id], turn: 1, round: 1, action: null, selectedSpellId: null,
        reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      };
      banc.setState({ party: [H], mode: 'battle', battle, scene: emptyScene('scene-test', 8, 8), pendingCascade: null });
      if (defendu) banc.setState({ net: { ...NET0, mode: 'local', mySeat: 0, gmSeat: 0, ownership: {} } } as never);
      advanceTurn(banc.getState, banc.setState);
      tirerEnPremier(banc.getState, H.id, E.id);
      lancerLAttaque(banc.getState());
      banc.getState().jetImposerLeResultat('cascade', 21, idDeLAttaque(banc.getState()));
      banc.getState().jetValider('cascade');
      if (defendu) {
        banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
        banc.getState().jetImposerLeResultat('cascade', 96, idDeLaDefense(banc.getState()));
        banc.getState().jetValider('cascade');
      }
      const c = banc.getState().pendingCascade;
      const st = c?.participants[c.cursor];
      if (suspendu && defendu) {
        expect(st?.kind, 'prémisse : la sauvegarde tient la main').toBe('sauvegarde');
        banc.getState().jetImposerLeResultat('cascadeTirage', 3, st!.id);
        banc.getState().jetValider('cascade');
      }
    }

    for (const defendu of [false, true]) for (const suspendu of [false, true]) {
      it(`Tir rapide ${defendu ? 'défendu' : 'non défendu'}, coup ${suspendu ? 'suspendu' : 'direct'} : la séquence se ferme, puis le Round s’ouvre`, () => {
        tirRapide(defendu, suspendu);
        const s = banc.getState();
        expect(attaqueEnCours(s)).toBeNull();
        expect(s.pendingCascade).toBeNull();
        expect([s.pendingRoundStart, s.battle!.tirsRapides, s.battle!.turn], 'la boucle finie, le Round s’ouvre au premier de l’ordre').toEqual([null, undefined, 0]);
        expect(s.battle!.combatants.find((c) => c.id === 'ennemi-tir')!.wounds.current, 'le tir a porté').toBeLessThan(99);
      });
    }
  });
});
