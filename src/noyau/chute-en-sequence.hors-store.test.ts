/** La chute dans une séquence : son dé s'insère, sa reprise garde cible et contexte. */
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { critiqueLu } from '../engine/shipCritical.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirChute } from './effets/ops';
import { confierLaSuite } from './effets/suites';
import { pushCombatStep, revealPurpose } from './effets/journal';
import { runPureFlowLines } from './combat/flowEval';
import { openSequence } from './rollSeam';
import { buildAuthorPerilSteps } from './authorPerils';
import { SEA_PERIL_INTERRUPT } from './voyageEnMer/etat';
import type { MapRoute } from './worldMap';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { runCombatFlow } from './combat/triggeredTest';
import { bandeTriggeredTest } from './combat/testsSubis';
import { seedBattleRng } from './battleRng';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { runCascadeImmediate, resolveRemainingCascade } from './piloteDeCascade';
import { pushStep, startCascade } from './cascade';
import { demandesDeDes } from '../engine/faitsDOp';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import type { InterruptionDePeril } from './tablesPosees';
import { tablesDuJeu } from './tablesDuJeu';
import { texteRedige } from '../hote/journal.testkit';
import { banc, BE, coque, marin, opsDeChute, poserLeBanc } from './chute.testkit';

poserLeBanc();

describe('(xi) SÉQUENCE de cascade : un dé ouvert par un applier s’INSÈRE, il ne va pas en fin', () => {
  // Les périls d'auteur d'une route (`MapRoute.perils`, DONNÉE éditable) sont une séquence d'étapes.
  // Un péril qui ouvre une chute défère ; appendu en FIN, son dé jouait APRÈS le péril suivant — la
  // scène se racontait à l'envers. L'étape poussée pendant une application est la suite IMMÉDIATE de
  // celle qui l'a produite : elle s'insère derrière elle, et la séquence reprend après.
  const marinBlesse = (id: string): Combatant =>
    marin(id, { camp: 'groupe', wounds: { current: 190, max: 200 } } as Partial<Combatant>);
  const route = (perils: unknown[]): MapRoute => ({ id: 'r1', perils } as unknown as MapRoute);

  const monte = (perils: unknown[], interruptId: InterruptionDePeril): void => {
    seedBattleRng(3);
    const r = route(perils);
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [marinBlesse('h1')], gameTime: 1000,
      worldMap: { routes: [r] } as never, travelPlan: { routeId: 'r1' } as never,
    });
    openSequence(banc.getState, banc.setState, {
      title: fixtureText('Périls'), purpose: 'sequence', steps: buildAuthorPerilSteps(banc.getState, r, interruptId),
    });
    banc.getState().ensemencerLeTirage(7);
  };

  it('le péril suivant joue APRÈS le dé de chute du précédent (ordre authoré)', () => {
    monte([
      { label: 'Éboulement', chance: 100, effects: [{ type: 'fall', target: 'groupe', metres: 4 }] },
      { label: 'Trouvaille', chance: 100, effects: [{ type: 'journal', desc: 'PERIL-2' }] },
    ], cleDeFixture('terre'));
    expect(draineCascade(banc.getState)).toEqual(['perilDeScene', 'chuteDe', 'perilDeScene']);
    const j = banc.getState().journal;
    const iChute = j.findIndex((e) => e.sorte === 'fait' && e.fait.genre === 'blessures' && e.fait.valeur < 0);
    const iP2 = j.findIndex((l) => texteRedige(l).includes('PERIL-2'));
    expect(iChute, 'la chute a bien encaissé').toBeGreaterThanOrEqual(0);
    expect(iP2, 'le péril 2 a joué').toBeGreaterThanOrEqual(0);
    expect(iP2, 'et il joue APRÈS la conséquence du péril 1').toBeGreaterThan(iChute);
    expect(banc.getState().party[0].wounds.current, 'la chute a coûté ses Blessures').toBeLessThan(190);
  });

  it('« TOUT RÉSOUDRE » voit l’insertion : la chute encaisse, et le péril 2 vient après', () => {
    // Ce pilote (`resolveRemainingCascade`) commite sur son tableau LOCAL puis réécrit le slot. Une
    // insertion faite dans l'ÉTAT du jeu lui passait sous le nez — il écrasait le dé, et la chute n'infligeait
    // rien. L'insertion passe donc par le tableau que `commitStep` REND, seul chemin que les trois
    // pilotes partagent.
    monte([
      { label: 'Éboulement', chance: 100, effects: [{ type: 'fall', target: 'groupe', metres: 4 }] },
      { label: 'Trouvaille', chance: 100, effects: [{ type: 'journal', desc: 'PERIL-2' }] },
    ], cleDeFixture('terre'));
    banc.getState().jetLancer('cascade');
    const p = banc.getState().pendingCascade!;
    expect(p.participants.map((s) => s.kind)).toEqual(['perilDeScene', 'chuteDe', 'perilDeScene']);
    const j = banc.getState().journal;
    expect(j.findIndex((l) => texteRedige(l).includes('PERIL-2')))
      .toBeGreaterThan(j.findIndex((l) => texteRedige(l).includes('Blessure')));
    expect(banc.getState().party[0].wounds.current, 'la chute a encaissé').toBeLessThan(190);
  });

  it('pilote IMMÉDIAT : même ordre, sur un tableau qui n’est PAS dans le slot', () => {
    // `runCascadeImmediate` résout un tableau LOCAL (traversée maritime/fluviale, repos) : le slot est
    // vide. Une insertion écrite dans l'état du jeu y ouvrait une cascade PARALLÈLE — le péril 2 jouait
    // devant le dé, et le dé restait pendant. La fenêtre reconnaît ce tableau par le `purpose` du pilote.
    seedBattleRng(3);
    const r = route([
      { label: 'Éboulement', chance: 100, effects: [{ type: 'fall', target: 'groupe', metres: 4 }] },
      { label: 'Trouvaille', chance: 100, effects: [{ type: 'journal', desc: 'PERIL-2' }] },
    ]);
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [marinBlesse('h1')], gameTime: 1000,
      worldMap: { routes: [r] } as never, travelPlan: { routeId: 'r1' } as never,
    });
    banc.getState().ensemencerLeTirage(7);
    const joues = runCascadeImmediate(banc.getState, banc.setState,
      buildAuthorPerilSteps(banc.getState, r, cleDeFixture('terre')) as never, { title: fixtureText('Périls'), purpose: 'sequence' })!;
    expect(joues.map((s) => s.kind)).toEqual(['perilDeScene', 'chuteDe', 'perilDeScene']);
    const j = banc.getState().journal;
    expect(j.findIndex((l) => texteRedige(l).includes('PERIL-2')))
      .toBeGreaterThan(j.findIndex((l) => texteRedige(l).includes('Blessure')));
    expect(banc.getState().party[0].wounds.current, 'la chute a encaissé').toBeLessThan(190);
    expect(banc.getState().pendingCascade, 'aucune cascade parallèle laissée pendante').toBeNull();
  });

  it('PROFONDEUR 2 : les TROIS pilotes rendent le MÊME état sur la MÊME donnée (deux `fall` authorés)', () => {
    // La 1ʳᵉ chute ouvre un dé INSÉRÉ derrière l'étape de péril ; la continuation de son lot ouvre la
    // 2ᵉ chute PENDANT le commit de cette étape INSÉRÉE — une poussée à profondeur 2. Le goulot devinait
    // alors l'ancre (`purpose` inconnu hors du slot) et la poussée repartait à l'état du jeu, que le `set`
    // final de « Tout résoudre » écrase : même donnée, deux verdicts (pv 190 contre 165).
    const deuxChutes = [{ label: 'Éboulement', chance: 100, effects: [
      { type: 'fall', target: 'groupe', metres: 4 },
      { type: 'fall', target: 'groupe', metres: 6 },
      { type: 'journal', desc: 'FIN-DU-LOT' },
    ] }];
    const etatFinal = (): { pv: number; fin: string | undefined } => ({
      pv: banc.getState().party[0].wounds.current,
      fin: banc.getState().journal.map((e) => texteRedige(e)).slice(-1)[0],
    });

    monte(deuxChutes, cleDeFixture('terre'));
    draineCascade(banc.getState);
    const interactif = etatFinal();

    monte(deuxChutes, cleDeFixture('terre'));
    banc.getState().jetLancer('cascade');
    const toutResoudre = etatFinal();

    seedBattleRng(3);
    const r = route(deuxChutes);
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [marinBlesse('h1')], gameTime: 1000,
      worldMap: { routes: [r] } as never, travelPlan: { routeId: 'r1' } as never,
    });
    banc.getState().ensemencerLeTirage(7);
    runCascadeImmediate(banc.getState, banc.setState,
      buildAuthorPerilSteps(banc.getState, r, cleDeFixture('terre')) as never, { title: fixtureText('Périls'), purpose: 'sequence' });
    const immediat = etatFinal();

    expect(interactif.pv, 'les deux chutes ont encaissé').toBeLessThan(190);
    expect(toutResoudre, '« Tout résoudre » rend ce que rend la fenêtre').toEqual(interactif);
    expect(immediat, 'le pilote immédiat aussi').toEqual(interactif);
    expect(interactif.fin, 'la fin du lot est dite, après les deux dés').toContain('FIN-DU-LOT');
  });

  it('IDENTITÉ après RECUL : les poussées suivantes ne redonnent pas un id déjà porté', () => {
    // Une troncature raccourcit le tableau ; si le compteur s'en déduisait, il reculerait et la poussée
    // suivante re-servirait l'id d'un survivant — deux étapes de même id dans la même cascade, et la
    // couture de continuation lève au visage du joueur.
    monte([
      { label: 'Abordage', chance: 100, effects: [
        { type: 'fall', target: 'groupe', metres: 4 },
        { type: 'transition', scene: { id: 'ailleurs' } },
      ] },
      { label: 'Jamais joué', chance: 100, effects: [{ type: 'journal', desc: 'PERIL-APRES-ARRET' }] },
    ], SEA_PERIL_INTERRUPT);
    banc.getState().jetLancer('cascade');
    const apresTroncature = banc.getState().pendingCascade!;
    const seqApres = apresTroncature.seq!;
    expect(apresTroncature.participants.length, 'le tableau a bien RACCOURCI').toBeLessThan(seqApres);
    // Quatre poussées HORS fenêtre (le cas borné : `ouvrirChute` d'un effondrement, d'une chute de selle).
    for (const h of ['h1', 'h1', 'h1', 'h1']) ouvrirChute(banc.getState, banc.setState, marinBlesse(h), 4);
    const p = banc.getState().pendingCascade!;
    const ids = p.participants.map((s) => s.id);
    expect(new Set(ids).size, `ids tous distincts : ${ids.join(', ')}`).toBe(ids.length);
    expect(p.seq!, 'le compteur a avancé de quatre, il n’est jamais redescendu').toBe(seqApres + 4);
  });

  it('IDENTITÉ : le compteur de la séquence ne recule pas, même quand le tableau raccourcit', () => {
    // L'id d'une étape poussée venait de `participants.length` : après une troncature, la longueur
    // RECULE et un id déjà porté était re-servi — deux étapes de même id, et la suite d'un dé accrochée
    // au mauvais porteur. Le compteur (`PendingCascade.seq`) ne descend jamais.
    monte([
      { label: 'Abordage', chance: 100, effects: [
        { type: 'fall', target: 'groupe', metres: 4 },
        { type: 'transition', scene: { id: 'ailleurs' } },
      ] },
      { label: 'Jamais joué', chance: 100, effects: [{ type: 'journal', desc: 'PERIL-APRES-ARRET' }] },
    ], SEA_PERIL_INTERRUPT);
    const seqOuverture = banc.getState().pendingCascade!.seq;
    expect(seqOuverture, 'la séquence naît avec son compteur, jamais implicite').toBe(2);
    const vus: string[] = [];
    for (let garde = 0; banc.getState().pendingCascade && garde < 10; garde++) {
      const p = banc.getState().pendingCascade!;
      for (const s of p.participants) if (!vus.includes(s.id)) vus.push(s.id);
      expect(p.seq, 'le compteur ne recule pas sous ce qu’il a déjà servi').toBeGreaterThanOrEqual(seqOuverture!);
      avanceEtapeCascade(banc.getState, (st) => (st.de && !st.de.result ? 5 : undefined));
    }
    expect(new Set(vus).size, `ids tous distincts : ${vus.join(', ')}`).toBe(vus.length);
  });

  it('protocole MARITIME : un péril INTERRUPTEUR tronque la suite SANS emporter le dé qu’il vient d’ouvrir', () => {
    // `applyPerilEffectsNow` applique les effets sur-le-champ puis `stopSequence` : la troncature ne
    // doit pas couper l'étape que l'application a glissée derrière elle — ce serait un dé en silence.
    monte([
      { label: 'Abordage', chance: 100, effects: [
        { type: 'fall', target: 'groupe', metres: 4 },
        { type: 'transition', scene: { id: 'ailleurs' } },
      ] },
      { label: 'Jamais joué', chance: 100, effects: [{ type: 'journal', desc: 'PERIL-APRES-ARRET' }] },
    ], SEA_PERIL_INTERRUPT);
    const joues = draineCascade(banc.getState);
    expect(joues, 'le dé survit à la troncature ; le péril suivant, non').toEqual(['perilDeScene', 'chuteDe']);
    expect(banc.getState().journal.some((l) => texteRedige(l).includes('PERIL-APRES-ARRET')), 'trajet arrêté').toBe(false);
    expect(banc.getState().party[0].wounds.current, 'la chute a encaissé').toBeLessThan(190);
  });
});

describe('(xii) ROUTE RÉELLE : la chute d’un Test RATÉ passe par la porte, de bout en bout', () => {
  // La recette navigateur a réfuté la livraison : sur les deux routes JOUABLES, la chute s'appliquait en
  // UNE ligne, sans étape de dé, et deux runs au même dé fixé rendaient 17 m puis 9 m — la hauteur se
  // tirait en interne. Les contrats d'alors appelaient `applyLeafOps`/`ouvrirChute` À LA MAIN : ils ne
  // mesuraient pas la route du `crewHit`. Ceux-ci partent du nœud `test` AUTHORÉ.
  const BE = 3; // Endurance 31 → Bonus d'Endurance 3

  const marinPoste = (id: string, station: string, camp: Combatant['camp'] = 'groupe'): Combatant =>
    marin(id, { camp, station } as Partial<Combatant>);
  /** La coque, en COMBATTANT complet : une cogue (25 m → Taille MOYENNE) qui porte le nid-de-pie.
   *  Forme entière et non littéral mince — elle traverse le bus de triggers comme n'importe quel corps. */
  const coqueMoyenne = (): Combatant => (combattantDeTest({
    ...marin('hull'), id: 'hull', label: 'La cogue', camp: 'neutre',
    bodyShape: 'vehicule', creatureId: 'cogue', upgrades: [{ id: 'nid-de-pie' }],
  }));

  /** Le nœud `test` du coup à l'ÉQUIPAGE, tel que `critiques-de-coque.json` l'AUTHORE (« Mât brisé »). */
  const noeudCrewHit = () => {
    const crit = critiqueLu('navire', 'greement', 10);
    return { test: crit.crewHit!.test as unknown as Extract<Flow, { kind: 'test' }>, label: crit.label };
  };

  /** Monte la bande d'Athlétisme du `crewHit` — le geste EXACT des deux routes du jeu :
   *  combat et voyage
   *  (`critiqueDeNavire.ts`). */
  const ouvrirLaBande = (victimes: Combatant[], purpose: 'combat' | 'travelDay'): void => {
    const { test, label } = noeudCrewHit();
    const bande = (index: number) => bandeTriggeredTest(
      banc.getState, banc.setState, victimes, test, `crew-hit-${index}`, { auteurId: null, idNeuf: idsDeTest, label, hull: coqueMoyenne() },
    );
    if (purpose === 'combat') pushCombatStep(banc.setState, bande);
    else pushStep(banc.setState, bande, revealPurpose('travelDay', false));
  };

  /**
   * Joue le Test de la bande — le geste de la RANGÉE (`jetLancer('cascadeEnBande')`, celui du kit de fenêtre) —
   * puis valide l'étape. L'Athlétisme est COMPLEXE (−20) sur une Agilité 36 : la cible est 16, et le
   * rng SEEDÉ le rate. L'échec est ASSERTÉ, jamais supposé : c'est la prémisse du contrat.
   */
  const raterLeTest = (): void => {
    const p = banc.getState().pendingCascade!;
    const bande = p.participants[p.cursor];
    for (const r of bande.participants ?? []) banc.getState().jetLancer('cascadeEnBande', r.id);
    const jouee = banc.getState().pendingCascade!.participants[banc.getState().pendingCascade!.cursor];
    for (const r of jouee.participants ?? []) {
      expect(r.result, `la rangée ${r.id} a bien lancé`).not.toBeNull();
      expect(r.result!.success, `prémisse du contrat : ${r.id} RATE son Athlétisme`).toBe(false);
    }
    banc.getState().jetValider('cascade');
  };

  const etape = () => {
    const p = banc.getState().pendingCascade!;
    return p.participants[p.cursor];
  };
  const poser = (v: number): void => {
    banc.getState().jetImposerLeResultat('cascadeTirage', v, etape().id);
    banc.getState().jetValider('cascade');
  };

  /** Monte la file de combat. `sieges` = qui le joueur TIENT (le party) : un PNJ enregistré au combat
   *  mais absent du party n'a AUCUN siège — c'est la voie inline, et sa chute doit l'atteindre quand même. */
  const monteLeCombat = (victimes: Combatant[], sieges: Combatant[] = victimes): void => {
    seedBattleRng(3);
    banc.setState({
      battle: { combatants: [...victimes, coqueMoyenne()], order: victimes.map((v) => v.id), log: [], round: 1, turn: 0, over: false } as never,
      pendingCascade: null, suspendedCascades: [], journal: [], party: sieges,
    } as never);
  };

  it('(a) COMBAT — le Test raté OUVRE les dés ; aucune Blessure avant qu’ils ne tombent', () => {
    const ott = marinPoste('ott', 'greement');
    monteLeCombat([ott]);
    ouvrirLaBande([ott], 'combat');
    expect(etape().kind, 'la bande d’Athlétisme s’ouvre d’abord').toBe('testDeclencheEnBande');
    raterLeTest();
    // LE POINT : la conséquence du Test raté n'est pas une ligne, c'est un DÉ.
    expect(etape().kind).toBe('operationsDe');
    expect(etape().de!.spec, 'gréement d’une coque MOYENNE : 2d10 m (MDG 70 l.33)').toEqual({ n: 2, sides: 10 });
    const parId = () => banc.getState().party.find((c) => c.id === 'ott')!;
    expect(parId().wounds.current, 'RIEN encaissé tant que les dés n’ont pas parlé').toBe(200);
    poser(11); // hauteur
    expect(etape().de!.spec, 'puis les Dégâts').toEqual({ n: 1, sides: 10 });
    expect(parId().wounds.current, 'toujours rien : le second dé n’est pas tombé').toBe(200);
    poser(4);
    expect(200 - parId().wounds.current, '3×11 + 4 − BE').toBe(3 * 11 + 4 - BE);
  });

  it('(a bis) NID-DE-PIE : hauteur ENTIÈRE (25 m) — une seule étape de dé', () => {
    const nissa = marinPoste('nissa', 'nid-de-pie');
    monteLeCombat([nissa]);
    ouvrirLaBande([nissa], 'combat');
    raterLeTest();
    expect(etape().kind).toBe('operationsDe');
    expect(etape().de!.spec, 'la hauteur est un entier : seuls les Dégâts se tirent').toEqual({ n: 1, sides: 10 });
    poser(6);
    const apres = banc.getState().party.find((c) => c.id === 'nissa')!;
    expect(200 - apres.wounds.current, '3×25 + 6 − BE').toBe(3 * 25 + 6 - BE);
  });

  it('(b) VOYAGE jour-par-jour — même route, même porte (`travelDay`)', () => {
    const ott = marinPoste('ott', 'greement');
    seedBattleRng(3);
    banc.setState({
      battle: null, pendingCascade: null, suspendedCascades: [], journal: [],
      party: [ott], travelPlan: { vehicle: coqueMoyenne() } as never,
    } as never);
    ouvrirLaBande([ott], 'travelDay');
    expect(etape().kind).toBe('testDeclencheEnBande');
    raterLeTest();
    expect(etape().kind, 'la mer ouvre le MÊME dé que le combat').toBe('operationsDe');
    expect(banc.getState().party[0].wounds.current, 'rien encaissé avant les dés').toBe(200);
    poser(9);
    poser(7);
    expect(200 - banc.getState().party[0].wounds.current, '3×9 + 7 − BE').toBe(3 * 9 + 7 - BE);
  });

  it('(c) MARIN SANS SIÈGE : le socle tire d’office — et la chute l’ATTEINT', () => {
    const pnj = marinPoste('matelot', 'greement', 'neutre');
    monteLeCombat([pnj], []); // enregistré au combat, tenu par PERSONNE
    banc.getState().ensemencerLeTirage(21);
    ouvrirLaBande([pnj], 'combat');
    // Aucun siège ne tient ce marin : la bande ne s'ouvre pas pour lui, la voie INLINE joue son Test —
    // et la chute qui suit tire ses dés d'office, sans laisser d'étape en attente.
    draineCascade(banc.getState);
    expect(banc.getState().pendingCascade, 'la séquence se referme').toBeNull();
    const apres = banc.getState().battle!.combatants.find((c) => c.id === 'matelot')!;
    expect(200 - apres.wounds.current, 'la chute d’office est ENCAISSÉE').toBeGreaterThan(0);
    expect(apres.conditions?.some((c) => c.id === 'a-terre'), 'À Terre (LDB 15 l.80)').toBe(true);
  });

  it('(G2) le fait de la chute n’HÉRITE pas du « dé fixé » du Test amont', () => {
    // Le d100 du Test amont est POSÉ (99) ; les dés de la chute, eux, sont LANCÉS. Le fait de la chute
    // ne doit donc pas porter la mention — elle la portait, héritée du slot amont : mensonge d'affordance.
    const ott = marinPoste('ott', 'greement');
    monteLeCombat([ott]);
    banc.getState().ensemencerLeTirage(12);
    ouvrirLaBande([ott], 'combat');
    raterLeTest();
    draineCascade(banc.getState); // les deux dés de chute sont LANCÉS, jamais posés
    // La chute est jouée EN COMBAT : son fait se lit au journal de COMBAT (`combatLog.journaliser`),
    // seule surface ouverte au joueur pendant un combat — pas au journal d'exploration.
    const ligne = banc.getState().battle!.log.map((e) => e.entree).find((l) => l.sorte === 'fait' && l.fait.genre === 'chute');
    expect(ligne, 'la chute a bien été dite').toBeDefined();
    expect(ligne!.deFixe, 'aucun dé de LA CHUTE n’a été saisi : la provenance serait un mensonge').toBeUndefined();
  });
});

describe('(xiii) IDENTITÉ sous RÉENTRANCE : deux compteurs vivants, aucun id en double', () => {
  // Un applier de la cascade du SLOT lance lui-même un `runCascadeImmediate` de MÊME `purpose` : deux
  // tableaux, deux compteurs, et des étapes FABRIQUÉES dont l'id dérive du compteur. Si les deux
  // niveaux servaient le même nombre, deux étapes homonymes coexisteraient — et la couture de
  // continuation lèverait au visage du joueur.
  const marque: string[] = [];
  beforeEach(() => { marque.length = 0; });

  const fab = (set: Parameters<typeof pushStep>[0], tag: string): void =>
    pushStep(set, (index: number) => ({ id: `DE-${index}`, kind: 'x-note', label: tag } as never), 'combat');

  beforeEach(() => { avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'x-pere': (get, set) => {
    fab(set, 'avant');
    runCascadeImmediate(get, set, [{ id: 'INT', kind: 'x-imm', label: 'i' }] as never, { title: fixtureText('in'), purpose: 'combat' });
    fab(set, 'apres');
    return {};
  }, 'x-imm': (_g, set) => { fab(set, 'imm'); return {}; }, 'x-note': (_g, _s, step) => { marque.push(`${step.id}/${step.label}`); return {}; } } }); });

  const monte = (): void => {
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [] } as never);
    startCascade(banc.getState, banc.setState, { title: fixtureText('T'), purpose: 'combat', steps: [{ id: 'PERE', kind: 'x-pere', label: 'p' } as never] });
  };

  it('« Tout résoudre » : ids tous distincts, et la réentrance a bien joué son étape', () => {
    monte();
    resolveRemainingCascade(banc.getState, banc.setState);
    const ids = banc.getState().pendingCascade!.participants.map((s) => s.id);
    expect(new Set(ids).size, `ids : ${ids.join(', ')}`).toBe(ids.length);
    // `DE-1` est servi DEUX fois — une par tableau : le compteur du tableau LOCAL de la réentrance est
    // le sien, et son étape ne rejoint jamais la séquence du slot. Aucun doublon DANS une séquence.
    expect(marque, 'le niveau IMBRIQUÉ joue, puis les deux étapes du niveau externe')
      .toEqual(['DE-1/imm', 'DE-1/avant', 'DE-2/apres']);
  });

  it('pilote INTERACTIF : même identité, même ordre', () => {
    monte();
    draineCascade(banc.getState);
    expect(marque.map((m) => m.split('/')[1])).toEqual(['imm', 'avant', 'apres']);
    expect(new Set(marque.map((m) => m.split('/')[0])).size, 'chaque étape a son propre id').toBeGreaterThan(1);
  });
});

describe('(xiv) OP `fall` SANS TABLE : le refus est NOMMÉ, jamais un silence', () => {
  // L'atelier crée l'op avec une table « à choisir » (`id: ''`). Sauvegardée telle quelle, elle ne doit
  // pas s'appliquer à moitié : les DEUX bouts du canal — l'annonce des dés et leur consommation —
  // refusent en nommant la donnée manquante.
  const sansTable = (): GameOp[] => [{ op: 'fall', hauteur: { table: { id: '' } } } as unknown as GameOp];
  const victime = (): Combatant => marin('ott', { station: 'greement' } as Partial<Combatant>);

  it('`demandesDeDes` LÈVE en nommant la table et son fichier', () => {
    expect(() => demandesDeDes(sansTable(), victime(), { auteurId: null, idNeuf: idsDeTest })).toThrow(/table de hauteur inconnue/);
    expect(() => demandesDeDes(sansTable(), victime(), { auteurId: null, idNeuf: idsDeTest })).toThrow(/tables-de-coque\.json/);
  });

  it('`applyOps` LÈVE de la même façon — aucune Blessure posée à moitié', () => {
    const c = victime();
    expect(() => applyOps(c, sansTable(), { auteurId: null, idNeuf: idsDeTest })).toThrow(/table de hauteur inconnue/);
    expect(c.wounds.current, 'rien n’a été appliqué avant le refus').toBe(200);
  });
});

describe('(xv) WALKER PUR : une op à DÉ y LÈVE — aucune magnitude tirée en silence', () => {
  // Un `fall` peut être AUTHORÉ hors du canal des Critiques de navire : passif de trait, effet
  // déclenché (`triggeredEffects.ts`). Ces chemins finissent au walker PUR, qui applique par
  // `applyOps` : la hauteur ET les Dégâts y tomberaient sans fenêtre. Même doctrine que le nœud
  // `test` (`effets/`, walker pur) : le walker REFUSE en nommant, il ne devine pas.
  const victime = (): Combatant => marin('ott', { station: 'greement' } as Partial<Combatant>);
  const flowFall = (): Flow => ({
    kind: 'effet', effet: { type: 'ops', ops: [{ op: 'fall', hauteur: { table: { id: 'tomberDuGreement' } } } as unknown as GameOp], on: 'target' },
  } as unknown as Flow);

  it('`runPureFlowLines` LÈVE en nommant la porte', () => {
    const c = victime();
    expect(() => runPureFlowLines(c, c, flowFall(), { auteurId: null, idNeuf: idsDeTest, hull: coque() })).toThrow(/op à DÉ|porte/);
    expect(c.wounds.current, 'rien n’a été appliqué avant le refus').toBe(200);
  });

  it('un `fall` ENFOUI dans une `seq` lève aussi — le walker inspecte tout l’arbre', () => {
    const c = victime();
    const seq = { kind: 'sequence', etapes: [{ kind: 'sequence', etapes: [flowFall()] }] } as unknown as Flow;
    expect(() => runPureFlowLines(c, c, seq, { auteurId: null, idNeuf: idsDeTest, hull: coque() })).toThrow(/op à DÉ|porte/);
  });
});

describe('(xvi) #2689 — la suite d’une pile de COMBAT repart avec SA cible et SON contexte', () => {
  // Nid-de-pie : hauteur entière (25 m), un seul dé, celui des Dégâts (MDG 70 l.33-37, LDB 15 l.80).
  const vigie = (id: string, pv: number): Combatant =>
    ({ ...marin(id, { camp: 'groupe', wounds: { current: pv, max: 200 } } as Partial<Combatant>), station: 'nid-de-pie' }) as Combatant;
  const chuteSur = (on: 'caster' | 'target'): Flow => ({ kind: 'effet', effet: { type: 'ops', on, ops: opsDeChute() } } as unknown as Flow);
  const opsSurCible = (ops: unknown[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops } } as unknown as Flow);
  const poseLeDe = (v: number): void => { avanceEtapeCascade(banc.getState, () => v); };
  const pv = (id: string): number => banc.getState().party.find((c) => c.id === id)!.wounds.current;
  const PERTE = 3 * 25 + 4 - BE;

  beforeEach(() => { seedBattleRng(3); });

  it('feuille `on:caster` différée : la suite `on:target` soigne la CIBLE du walker, pas le lanceur', () => {
    const c = vigie('C', 190);
    const cible = vigie('T', 100);
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [], party: [c, cible, coque()] });
    runCombatFlow({ get: banc.getState, set: banc.setState, target: cible, caster: c, label: 'sonde', opsCtx: { hull: coque() } },
      { kind: 'sequence', etapes: [chuteSur('caster'), opsSurCible([{ op: 'heal', amount: 50 }])] } as Flow);
    poseLeDe(4);
    expect({ C: pv('C'), T: pv('T') }).toEqual({ C: 190 - PERTE, T: 150 });
  });

  it('le CONTEXTE de la pile survit au dé : `{woundsDealt}` (EDO 82 l.53) vaut après la reprise ce qu’il valait avant', () => {
    const h = vigie('H', 190);
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [], party: [h, coque()] });
    runCombatFlow({ get: banc.getState, set: banc.setState, target: h, caster: h, label: 'sonde', opsCtx: { hull: coque(), woundsDealt: 7 } },
      { kind: 'sequence', etapes: [chuteSur('target'), opsSurCible([{ op: 'wounds', amount: { woundsDealt: true }, ignoreTB: true, ignoreAP: true }])] } as Flow);
    poseLeDe(4);
    expect(pv('H')).toBe(190 - PERTE - 7);
  });

  it('cible RETIRÉE avant le dé : son maillon se DIT perdu, et les maillons suivants jouent', () => {
    const c = vigie('C', 190);
    const cible = vigie('T', 100);
    banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [], party: [c, cible, coque()] });
    runCombatFlow({ get: banc.getState, set: banc.setState, target: cible, caster: c, label: 'sonde', opsCtx: { hull: coque() } },
      { kind: 'sequence', etapes: [chuteSur('caster'), opsSurCible([{ op: 'heal', amount: 50 }])] } as Flow);
    confierLaSuite(banc.setState, [{ verbe: 'reprendreFlow', flow: { kind: 'effet', effet: { type: 'journal', desc: 'MAILLON-SUIVANT' } } as unknown as Flow }]);
    banc.setState({ party: banc.getState().party.filter((x) => x.id !== 'T') });
    poseLeDe(4);
    const j = banc.getState().journal;
    expect(j.filter((l) => l.sorte === 'consequencePerdue'), 'la perte se dit').toMatchObject([{ sorte: 'consequencePerdue', source: { libelle: 'sonde' }, absent: 'cible' }]);
    expect(j.some((l) => texteRedige(l).includes('MAILLON-SUIVANT')), 'le maillon suivant a joué').toBe(true);
  });
});
