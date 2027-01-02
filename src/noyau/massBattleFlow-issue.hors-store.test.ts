import { resolution } from '../engine/resolution.testkit';
/** La bataille rangée, sa clôture, ses pertes et ses aléas. */
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, refusAuSiegeDuMonde } from './banc.testkit';
import { armyMight, armyStartMight } from './chocDeBataille';
import type { MassBattleSpec } from '../engine/massBattle';
import { t } from '../i18n';
import { initialNet } from './etat';
import { intentAllowedFor } from './netOwnership';
import { refusDuChoixNomme } from './choixDeFenetre';
import { batailleEnVue } from './batailleEnVue';
import type { Combatant } from '../engine/types';
import { buildScene } from './mapSpec';
import { fixtureText } from '../i18n/fixtureText';
import { applyEffects } from './effets/effets';
import { lesDesA } from './battleRng.testkit';
import { entreeDeDonnee, entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { garanti } from '../lib/garanti';
import { redigerLEntree } from '../hote/journal';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter } from '../hote/projection';
import { PROJECTION_SANS_BORNE } from '../hote/formesDeLaProjection';
import { scene, sceneId, source, testDe, type Activite } from './batailleDeMasse.testkit';
import {
  auRound,
  banc,
  C,
  choquer,
  comptes,
  derniereLigne,
  engager,
  etape,
  finir,
  groupeDeBataille,
  jeter,
  jeterAuDR,
  mbState,
  rouvrirLeBanc,
  start,
} from './batailleRangee.testkit';
import { isPsychImmune } from '../engine/psychology';
import { avecLAcquisition } from '../engine/psychologieDeTest.testkit';
import { draineCascade } from './cascade.testkit';
import { offrirLAnimositeDuVaincu } from './cibleAcquise';

beforeEach(() => rouvrirLeBanc());

/** L'élément `id` du corps de la fenêtre que l'hôte dessine. */
const dessine = (id: string) => {
  const s = banc.getState();
  return zonesDeLEcran(s, projeter(s, 0, 0, PROJECTION_SANS_BORNE), fenetreADessiner(s), null, null, [])['fenetre.corps'].find((e) => e.id === id);
};
/** Les libellés des puces de la Scène `id` dessinée. */
const pucesDeLaScene = (id: string) => {
  const scene = dessine(`scene/${id}`);
  return scene?.type === 'entite' ? scene.elements.flatMap((e) => (e.type === 'puce' ? [e.libelle] : [])) : [];
};

describe('Clôture (ADE II 29 l.15)', () => {
  it('le Rassemblement se tient après le dernier Round, avant l’issue', () => {
    start({ plannedRounds: 1 });
    auRound();
    choquer();
    expect(mbState()).toMatchObject({ phase: 'round', awaitingNext: true });
    expect(batailleEnVue(banc.getState())!.gestes.map((g) => [g.libelle, g.refus])).toEqual([['Rassemblement', null], ['Finir la bataille', null]]);
    finir();
    expect(mbState()).toMatchObject({ phase: 'over', awaitingNext: false });
  });

  it('la vue porte l’issue en donnée, et l’hôte la rédige', () => {
    start({ plannedRounds: 1, puissanceEnnemie: 5 });
    auRound();
    choquer();
    finir();
    expect(batailleEnVue(banc.getState())).toEqual({
      round: null, armees: [
        { camp: 'allie', nom: 'Armée des Personnages', puissance: 45, depart: 50, max: 100, bonus: 0, choc: { puissance: 50, bonus: 0, jet: 50, dr: 0, reussi: true, ote: 10 } },
        { camp: 'ennemi', nom: 'Armée ennemie', puissance: 0, depart: 5, max: 100, bonus: 0, choc: { puissance: 5, bonus: 0, jet: 50, dr: -5, reussi: false, ote: 5 } },
      ],
      terrain: null, menace: 0, scenes: [], alea: null, tirerAlea: null, choisirAlea: [], gestes: [], issue: { gagnant: 'allie', rounds: 1 },
    });
    expect(dessine('bataille/issue')).toMatchObject({ texte: 'Armée des Personnages l’emporte', ton: 'reussite', detail: 'Rounds de bataille joués : 1' });
  });

  it('chaque Scène porte ses effets et sa position en donnée, et l’hôte les rédige', () => {
    start({ situations: [['duel', 'intrus', 'tenez-votre-position', 'motivation']] });
    auRound();
    const scenes = () => batailleEnVue(banc.getState())!.scenes;
    expect(scenes().map(({ effets, position }) => [effets, position])).toEqual([
      [[
        { nature: 'issue', effet: { target: 'might', side: 'ennemi', amount: -20 }, echelle: 'fixed', si: 'noIntervention' },
        { nature: 'issue', effet: { target: 'might', side: 'ennemi', amount: -10 }, echelle: 'fixed', si: 'intervention' },
        { nature: 'issue', effet: { target: 'might', side: 'allie', amount: -20 }, echelle: 'fixed', si: 'combatLost' },
      ], null],
      [[{ nature: 'menace', penalite: -20 }], null],
      [[{ nature: 'issue', effet: { target: 'might', side: 'ennemi', amount: -2 }, echelle: 'fixed' }], { pointDeRupture: 0, seuil: 10, rompue: false }],
      [[{ nature: 'issue', effet: { target: 'might', side: 'allie', amount: 1 }, echelle: 'perDR' }], null],
    ]);
    expect(dessine('bataille/round')).toMatchObject({ texte: 'Round de bataille 1 / 3' });
    expect(['duel', 'intrus', 'tenez-votre-position', 'motivation'].map(pucesDeLaScene)).toEqual([
      ['−20 Puiss. ennemie (si duel solo) ; −10 Puiss. ennemie (si intervention) ; −20 Puiss. alliée (si défaite)'],
      ['Menace : -20 aux autres Scènes'],
      ['−2 Puiss. ennemie', 'Point de rupture 0/10'],
      ['+1/DR Puiss. alliée'],
    ]);
    banc.setState({ massBattle: { ...mbState(), sceneState: { 'tenez-votre-position': { breakpoint: 12, held: 2, broken: true } } } });
    expect(scenes()[2].position).toEqual({ pointDeRupture: 12, seuil: 10, rompue: true });
    expect(pucesDeLaScene('tenez-votre-position')[1]).toBe('Position perdue');
  });

  it('sans vainqueur, la vue n’en nomme aucun', () => {
    start({ plannedRounds: 1 });
    auRound();
    banc.setState({ massBattle: { ...mbState(), phase: 'over', outcome: 'egalite' } });
    expect(batailleEnVue(banc.getState())?.issue).toEqual({ gagnant: null, rounds: mbState().round });
    expect(dessine('bataille/issue')).toMatchObject({ texte: 'Aucun vainqueur clair', ton: 'neutre' });
  });

  /** Joue le dernier Round d'une bataille que l'armée alliée perd sans y être détruite. */
  const perdre = (spec: Partial<MassBattleSpec> = {}) => {
    start({ plannedRounds: 1, puissanceAlliee: 40, puissanceEnnemie: 60, ...spec });
    auRound();
    const entrees = capterLesEntrees(banc);
    choquer();
    finir();
    return { entrees, reste: armyMight(mbState().allie) };
  };
  const clotures = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'jalon' && e.jalon.flux === 'batailleDeMasse' ? [e.jalon.detruite] : []));

  describe('les horreurs de la guerre : le vaincu garde, ou non, une Animosité envers l’armée qui l’a battu (ADE II 29 l.77)', () => {
    const VAINQUEURS = { adversaires: [{ id: 'mutants' as const }] };
    const offres = () => (banc.getState().pendingCascade?.participants ?? []).filter((e) => e.kind === 'animositeDuVaincu');
    const fuir = () => { banc.getState().jetRegler('cascade', 'choix', 'fuir', etape()!.id); banc.getState().jetValider('cascade'); };
    const psys = (c: Combatant) => (c.psychTraits ?? []).map((p) => p.type);

    it('à chaque héros, d’office aucune ; prise, l’Animosité ; déjà prise, la Haine ; déjà haï, rien', () => {
      banc.recomposer(avecLAcquisition(banc.getState().catalogue, true));
      perdre(VAINQUEURS);
      fuir();
      const heros = banc.getState().party.map((h) => h.id);
      expect(offres().map((e) => [e.actorId, e.defaultChoice, e.options?.length])).toEqual(heros.map((id) => [id, 'aucune', 2]));
      const prise = offres()[0].options![0].key;
      draineCascade(banc.getState, undefined, undefined, (e) => (e.actorId === heros[0] ? prise : undefined));
      expect(banc.getState().party.map(psys)).toEqual(heros.map((_, i) => (i ? [] : ['animosite'])));
      offrirLAnimositeDuVaincu(banc.getState, banc.setState, ['mutants']);
      draineCascade(banc.getState, undefined, undefined, (e) => (e.actorId === heros[0] ? prise : undefined));
      expect(psys(banc.getState().party[0])).toEqual(['haine']);
      offrirLAnimositeDuVaincu(banc.getState, banc.setState, ['mutants']);
      expect(offres().map((e) => e.actorId)).toEqual(heros.slice(1));
    });

    it.each([
      ['détruite, l’armée laisse l’offre à ses héros vivants', 'ennemi', { puissanceAlliee: 5, puissanceEnnemie: 60 }, 1],
      ['victorieuse, aucune', 'allie', { puissanceAlliee: 60, puissanceEnnemie: 40 }, 0],
    ] as const)('%s', (_cas, outcome, puissances, attendues) => {
      banc.recomposer(avecLAcquisition(banc.getState().catalogue, true));
      start({ plannedRounds: 1, ...VAINQUEURS, ...puissances });
      auRound();
      choquer();
      banc.setState({ party: banc.getState().party.map((h, i) => (i ? h : { ...h, dead: true })) });
      finir();
      expect(mbState().outcome).toBe(outcome);
      expect(offres().map((e) => e.actorId)).toEqual(banc.getState().party.slice(1, 1 + attendues).map((h) => h.id));
    });

    it.each([
      ['la règle optionnelle éteinte', false, VAINQUEURS],
      ['une armée sans Groupe déclaré', true, {}],
    ] as const)('rien, %s', (_cas, active, spec) => {
      banc.recomposer(avecLAcquisition(banc.getState().catalogue, active));
      perdre(spec as Partial<MassBattleSpec>);
      fuir();
      expect(offres()).toEqual([]);
    });
  });

  it('l’armée alliée vaincue choisit de fuir ou de tenir, et fuit d’office', () => {
    const { entrees, reste } = perdre();
    expect(reste).toBeGreaterThan(0);
    expect(mbState()).toMatchObject({ phase: 'over', outcome: 'ennemi' });
    expect(etape()).toMatchObject({ kind: 'bataille-cloture', actorId: banc.getState().party[0].id, defaultChoice: 'fuir', options: [{ key: 'fuir' }, { key: 'tenir' }] });
    expect(clotures(entrees), 'la clôture attend le choix').toEqual([]);
  });

  it.each([
    { choix: 'fuir', detruite: false },
    { choix: 'tenir', detruite: true },
  ])('$choix : l’armée garde sa Puissance ou la perd toute', ({ choix, detruite }) => {
    const { entrees, reste } = perdre();
    banc.getState().jetRegler('cascade', 'choix', choix, etape()!.id);
    banc.getState().jetValider('cascade');
    expect(etape()).toBeNull();
    expect(armyMight(mbState().allie)).toBe(detruite ? 0 : reste);
    expect(clotures(entrees)).toEqual([detruite]);
  });

  it.each([
    { cas: 'l’ennemi vaincu fuit', spec: { puissanceAlliee: 60, puissanceEnnemie: 40 }, outcome: 'allie' },
    { cas: 'à Puissance égale, personne ne fuit', spec: { puissanceAlliee: 40, puissanceEnnemie: 40 }, outcome: 'egalite' },
    { cas: 'l’armée alliée à 0 est déjà détruite', spec: { puissanceAlliee: 5, puissanceEnnemie: 60 }, outcome: 'ennemi' },
  ])('$cas : aucun choix ne s’ouvre', ({ spec, outcome }) => {
    start({ plannedRounds: 1, ...spec });
    auRound();
    const entrees = capterLesEntrees(banc);
    choquer();
    finir();
    expect(mbState()).toMatchObject({ phase: 'over', outcome });
    expect(etape()).toBeNull();
    expect(clotures(entrees)).toHaveLength(1);
  });
});

describe('Modèle Combattant-armée (Blessures = Puissance)', () => {
  it('l\'armée est un Combattant INANIMÉ : PB courantes = Puissance, PB max = départ, inerte', () => {
    start({ puissanceAlliee: 50, puissanceEnnemie: 55 });
    const ally = mbState().allie.combatant;
    expect(ally.wounds.current).toBe(50);
    expect(ally.wounds.max).toBe(50);
    expect(ally.inert).toBe(true);
    expect(isPsychImmune(ally)).toBe(true);
  });

  it('un gain de Scène est plafonné NATURELLEMENT à la Puissance de départ (ADE II 29 l.26)', () => {
    start({ puissanceAlliee: 50, situations: [['motivation']] });
    auRound();
    engager('motivation');
    jeterAuDR(2); // gain tenté, déjà à 50/50
    expect(armyMight(mbState().allie)).toBe(50);
  });

  it('après une perte, un gain de Scène ne remonte pas au-delà du départ', () => {
    start({ puissanceAlliee: 50, plannedRounds: 3, situations: [['motivation'], ['motivation']] });
    auRound();
    choquer();
    const afterClash = armyMight(mbState().allie);
    expect(afterClash).toBeLessThan(50);
    banc.getState().fenetreValider('batailleDeMasse');
    engager('motivation');
    jeterAuDR(2);
    expect(armyMight(mbState().allie)).toBeLessThanOrEqual(50);
    expect(armyMight(mbState().allie)).toBeGreaterThan(afterClash);
  });
});

describe('Le facteur environnemental pèse sur la bataille (ADE II 29 l.200-213)', () => {
  type Facteur = NonNullable<LivreDeTest['mass-battle.json']>['hazards']['entries'][number];
  const EVENT = { category: 'massBattleHazards', id: 'facteur-du-banc' } as const;
  /** Une bataille au Round 1 où pèse un facteur `effets`, que lève la Scène « lever-le-facteur » quand il a une `fin`. */
  const poser = (effets: Partial<Omit<Facteur, 'fin'>> & { fin?: Omit<NonNullable<Facteur['fin']>, 'scene'> }, { champs = {}, spec = {}, party = groupeDeBataille() }: { champs?: Partial<Activite>; spec?: Partial<MassBattleSpec>; party?: Combatant[] } = {}) => {
    const livre = livreDe(banc.getState().catalogue);
    const table = livre['mass-battle.json']!;
    const { fin, ...autres } = effets;
    const facteur: Facteur = { id: EVENT.id, min: 1, max: 10, label: 'Facteur du banc', desc: 'Il pèse.', source, ...autres, ...(fin ? { fin: { scene: { id: sceneId('lever-le-facteur') }, ...fin } } : {}) };
    banc.recomposer(catalogueDeTest({
      ...livre,
      'activities.json': [...livre['activities.json']!, scene('lever-le-facteur', 'Lever le facteur', 'test', { resolution: resolution(testDe('corps-a-corps')), ...champs })],
      'mass-battle.json': { ...table, hazards: { die: { n: 1, sides: 10 }, entries: [facteur] } },
      'stakes.json': [...livre['stakes.json']!, ...['bataille-fin-de-round', 'bataille-troupe'].map((id) => ({
        id, type: 'stakes' as const, label: id, cascade: 'combat' as const, template: 'Subir le facteur du banc.', form: 'descripteur' as const, source, entryCategory: 'massBattleHazards' as const,
      }))],
    }));
    start({ situations: [['motivation', 'ligne-de-mire']], ...spec }, party, { interludeLeft: 0 });
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', EVENT.id);
  };
  const roundSuivant = (): void => { banc.getState().fenetreValider('batailleDeMasse'); };
  const lever = (dr: number, ...heros: string[]): void => { engager('lever-le-facteur', ...heros); jeterAuDR(dr); };
  const facteurs = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'aleaDeBataille' ? [e.detail] : []));
  const perte = (on: 'target' | 'groupe', amount: number) => ({ kind: 'effet' as const, effet: { type: 'ops' as const, on, ops: [{ op: 'wounds' as const, amount, ignoreTB: true, ignoreAP: true }] } });
  const blessures = () => banc.getState().party.map((h) => h.wounds.max - h.wounds.current);

  it('il pèse de Round en Round, un seul à la fois', () => {
    poser({});
    choquer();
    roundSuivant();
    expect(mbState()).toMatchObject({ round: 2, hazard: { id: EVENT.id } });
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', null);
    expect(derniereLigne()).toEqual({ motif: 'aleaDejaPose', alea: 'Facteur du banc' });
  });

  it('la Scène qui y met fin rejoint la situation dès qu’il tombe, puis à chaque Round, et ne se tire pas sans lui', () => {
    poser({ fin: {} });
    expect(mbState().situation).toEqual(['motivation', 'ligne-de-mire', 'lever-le-facteur']);
    expect(mbState().pool).not.toContain('lever-le-facteur');
    expect(batailleEnVue(banc.getState())?.scenes.slice(-1)[0]?.effets[0]).toEqual({ nature: 'facteur', facteur: 'Facteur du banc', resteALEnnemi: false });
    lever(-1);
    expect(mbState().hazard, 'une Scène ratée ne lève rien').toEqual({ id: EVENT.id });
    choquer();
    roundSuivant();
    expect(mbState().situation).toEqual(['motivation', 'ligne-de-mire', 'lever-le-facteur']);
  });

  it('la Scène réussie le lève aussitôt', () => {
    poser({ fin: {} });
    const entrees = capterLesEntrees(banc);
    lever(1);
    expect(mbState().hazard).toBeUndefined();
    expect(facteurs(entrees)).toEqual([{ nature: 'aleaDeBataille', suite: 'fini', puissance: 0 }]);
    choquer();
    roundSuivant();
    expect(mbState().situation).toEqual(['motivation', 'ligne-de-mire']);
  });

  it('une autre Scène réussie ne le lève pas', () => {
    poser({ fin: {} });
    engager('ligne-de-mire');
    jeterAuDR(1);
    expect(mbState().hazard).toEqual({ id: EVENT.id });
  });

  it('il finit au bout d’un Round de plus quand sa fin le dit (ADE II 29 l.211)', () => {
    poser({ fin: { rounds: 1 } }, { spec: { plannedRounds: 4 } });
    const entrees = capterLesEntrees(banc);
    lever(1);
    choquer();
    roundSuivant();
    expect(mbState()).toMatchObject({ round: 2, hazard: { id: EVENT.id, finApres: 2 }, situation: ['motivation', 'ligne-de-mire'] });
    choquer();
    roundSuivant();
    expect(mbState().hazard).toBeUndefined();
    expect(facteurs(entrees)).toEqual([{ nature: 'aleaDeBataille', suite: 'finira', rounds: 1 }, { nature: 'aleaDeBataille', suite: 'fini', puissance: 0 }]);
  });

  it('il ne pèse plus que sur l’ennemi quand sa fin le dit (ADE II 29 l.210)', () => {
    poser({ fin: { resteALEnnemi: true } });
    const entrees = capterLesEntrees(banc);
    lever(1);
    expect(mbState().hazard).toEqual({ id: EVENT.id, ennemiSeul: true });
    expect(facteurs(entrees)).toEqual([{ nature: 'aleaDeBataille', suite: 'surLEnnemi' }]);
    choquer();
    roundSuivant();
    expect(mbState().situation).toEqual(['motivation', 'ligne-de-mire']);
  });

  it('sa pénalité va aux Tests de Puissance de la seule armée alliée, dans la Vue comme au jet (ADE II 29 l.213)', () => {
    poser({ puissance: -10 });
    expect(batailleEnVue(banc.getState())?.armees.map((a) => a.bonus)).toEqual([-10, 0]);
    banc.getState().fenetreChoisir('batailleDeMasse', 'engager', true);
    expect(etape()).toMatchObject({ target: 40, mods: [{ label: 'Facteur du banc', value: -10 }] });
    jeter(50);
    expect(etape()?.target).toBe(55);
  });

  it('chaque point de Puissance que perd l’armée alliée va à l’ennemie, au-delà de son départ, et retombe quand il est levé (ADE II 29 l.212)', () => {
    poser({ releve: true, fin: {} }, { spec: { plannedRounds: 4 } });
    const entrees = capterLesEntrees(banc);
    choquer(99, 1);
    const perduParLesAllies = 50 - armyMight(mbState().allie);
    const { pertes } = comptes(entrees).flatMap((e) => (e.sorte === 'compte' && e.compte.flux === 'batailleDeMasse' && e.compte.quoi === 'choc' ? [e.compte] : []))[0]!;
    expect(perduParLesAllies).toBe(pertes.allie);
    expect(armyMight(mbState().ennemi)).toBe(55 - pertes.ennemi + perduParLesAllies);
    expect(armyMight(mbState().ennemi), 'les morts passent le départ de l’ennemi').toBeGreaterThan(55);
    expect(facteurs(entrees)).toEqual([{ nature: 'aleaDeBataille', suite: 'releve', puissance: perduParLesAllies }]);
    roundSuivant();
    lever(1);
    expect([armyMight(mbState().ennemi), armyStartMight(mbState().ennemi)]).toEqual([55 - pertes.ennemi, 55]);
    expect(facteurs(entrees).slice(-1)[0]).toEqual({ nature: 'aleaDeBataille', suite: 'fini', puissance: perduParLesAllies });
  });

  it('les morts relevés tiennent l’armée ennemie debout quand le même choc l’abattrait (ADE II 29 l.11, ADE II 29 l.212)', () => {
    poser({ releve: true }, { spec: { puissanceEnnemie: 6 } });
    choquer(50, 50);
    expect(armyMight(mbState().ennemi)).toBeGreaterThan(0);
  });

  it('chaque héros vivant joue sa fin de Round, puis la troupe alliée passe son Test, dont l’échec joue le sien (ADE II 29 l.206-207)', () => {
    poser({
      finDeRound: perte('groupe', 2),
      troupe: { test: { ...testDe('resistance'), difficulty: 'facile' }, value: 35, echec: perte('groupe', 1) },
    });
    choquer();
    expect(blessures()).toEqual([0, 0]);
    expect(etape()?.kind).toBe('bataille-fin-de-round');
    jeter(1);
    expect(blessures()).toEqual([2, 2]);
    expect(etape()).toMatchObject({ kind: 'bataille-troupe', worldOwner: true, base: 35, target: 75 });
    jeter(90);
    expect(blessures()).toEqual([3, 3]);
    expect(etape()).toBeNull();
    expect(mbState().awaitingNext).toBe(true);
  });

  it('la troupe qui réussit son Test ne fait rien subir (ADE II 29 l.207)', () => {
    poser({ troupe: { test: { ...testDe('resistance'), difficulty: 'facile' }, value: 35, echec: perte('groupe', 1) } });
    choquer();
    jeter(10);
    expect(blessures()).toEqual([0, 0]);
  });

  it('tenter une Scène, c’est se déplacer : chacun de ses participants, et lui seul, le subit (ADE II 29 l.205, ADE II 29 l.211)', () => {
    poser({
      occupants: [{ when: { kind: 'personnageJoueur', who: 'target' }, passive: [{ op: 'effetsDeclenches', effects: [{ trigger: 'onDeplacement', on: 'soi', flow: perte('target', 2) }] }] }],
    });
    engager('motivation', 'chasseur-du-banc');
    jeterAuDR(-1);
    expect(blessures()).toEqual([0, 2]);
  });

  it('la Scène qui le lève épargne le déplacement de qui la réussit', () => {
    poser({
      fin: {},
      occupants: [{ passive: [{ op: 'effetsDeclenches', effects: [{ trigger: 'onDeplacement', on: 'soi', flow: perte('target', 2) }] }] }],
    });
    lever(1);
    expect(blessures()).toEqual([0, 0]);
  });

  it.each([
    [{ suite: 'releve', puissance: 6 }, t('mbf.hazard.releve', { label: 'Facteur du banc', puissance: 6 })],
    [{ suite: 'finira', rounds: 1 }, t('mbf.hazard.finira', { label: 'Facteur du banc', rounds: 1 })],
    [{ suite: 'surLEnnemi' }, t('mbf.hazard.surLEnnemi', { label: 'Facteur du banc' })],
    [{ suite: 'fini', puissance: 0 }, t('mbf.hazard.fini', { label: 'Facteur du banc' })],
    [{ suite: 'fini', puissance: 6 }, t('mbf.hazard.fini.puissance', { label: 'Facteur du banc', puissance: 6 })],
  ] as const)('le journal dit ce qu’il devient : %o', (suite, phrase) => {
    poser({});
    expect(redigerLEntree(entreeDeDonnee(EVENT, { nature: 'aleaDeBataille', ...suite }))).toBe(phrase);
  });

  it('la Scène qui exige une lame refuse qui n’en porte pas (ADE II 29 l.209)', () => {
    poser({ fin: {} }, { champs: { lame: true } });
    engager('lever-le-facteur', 'soldat-du-banc');
    expect(derniereLigne()).toMatchObject({ motif: 'postedCannot' });
    banc.setState((s) => ({ party: s.party.map((h, i) => (i ? h : { ...h, items: [{ uid: 'lame', id: 'lame-du-banc', label: fixtureText('Épée'), categorie: 'melee', qualities: [], qty: 1, enc: 1, bladed: true } as unknown as NonNullable<Combatant['items']>[number]] })) }));
    engager('lever-le-facteur', 'soldat-du-banc');
    expect(etape()).toMatchObject({ kind: 'bataille-scene', actorId: 'soldat-du-banc' });
  });

  it('la sortie de la bataille ôte aux héros les pièges qu’ils y ont repérés (ADE II 29 l.205)', () => {
    poser({});
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'groupe', label: 'Source', ops: [{ op: 'effetDurable', effet: 'pieges-reperes' }] }]);
    const reperes = () => banc.getState().party.filter((h) => h.activeEffects?.some((e) => e.effectId === 'pieges-reperes')).length;
    expect(reperes()).toBe(2);
    banc.getState().fenetreFermer('batailleDeMasse');
    expect(reperes()).toBe(0);
  });
});

describe('Aléa & fermeture', () => {
  /** La bataille sans interlude : le Round 1 s'ouvre sur son écran, où la fenêtre tient la main. */
  const enRound = () => start({}, undefined, { interludeLeft: 0 });

  it('l’aléa `null` ouvre le tirage de la table des facteurs environnementaux, que le journal dit (ADE II 29 l.200-213)', () => {
    enRound();
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', null);
    expect(etape()).toMatchObject({ kind: 'bataille-alea', worldOwner: true, table: { tableId: 'bataille-alea' } });
    const peur = garanti(collectionDuCatalogue('massBattleHazards', banc.getState().catalogue).find((h) => h.id === 'peur'), 'peur', 'facteur du banc');
    jeter(peur.min);
    expect(mbState().hazard).toEqual({ id: 'peur' });
    expect(entrees).toContainEqual(entreeDeDonnee({ category: 'massBattleHazards', id: 'peur' }, { nature: 'aleaDeBataille' }));
  });

  it('le facteur se choisit par l’id de sa ligne, que l’état, le journal et la Vue désignent (`fenetreChoisir`, ADE II 29 l.200)', () => {
    enRound();
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', 'peur');
    expect(entrees).toEqual([entreeDeDonnee({ category: 'massBattleHazards', id: 'peur' }, { nature: 'aleaDeBataille' })]);
    expect(mbState().hazard).toEqual({ id: 'peur' });
    expect(batailleEnVue(banc.getState())?.alea).toEqual({ libelle: 'Peur', desc: 'La troupe vacille.' });
    expect(redigerLEntree(entrees[0]!)).toBe(t('mbf.hazard', { label: 'Peur' }));
  });

  it.each([null, 'pluie-de-fixture'])('l’aléa offert et posé provient de la table de la partie (%s)', (valeur) => {
    const livre = livreDe(banc.getState().catalogue);
    const table = livre['mass-battle.json']!;
    const pluie = { ...table.hazards.entries[0], id: 'pluie-de-fixture', min: 1, max: 4, label: 'Pluie', desc: 'La pluie tombe.' };
    banc.recomposer(catalogueDeTest({
      ...livre,
      'mass-battle.json': { ...table, hazards: { die: { n: 1, sides: 4 }, entries: [pluie] } },
    }));
    enRound();
    const vue = batailleEnVue(banc.getState());
    expect(vue?.tirerAlea).toMatchObject({ libelle: t('mbf.tirerAlea', { die: '1d4' }), refus: null });
    expect(vue?.choisirAlea).toMatchObject([{ libelle: pluie.label, refus: null }]);
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', valeur);
    if (valeur === null) jeter(4);
    expect(mbState().hazard).toEqual({ id: pluie.id });
  });

  it('le Test spectaculaire utilise les règles de d100 de la partie', () => {
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({
      ...livre,
      regles: { ...livre.regles, 'test-plus-de-100': true, 'test-bandes-auto': 'off' },
    }));
    start({ modificateurAllie: 60 }, undefined, { interludeLeft: 0 });
    const entrees = capterLesEntrees(banc);
    choquer(96, 96);
    expect(comptes(entrees)).toEqual([C({ flux: 'batailleDeMasse', quoi: 'choc', round: 1, pertes: { allie: 6, ennemi: 12 } })]);
  });

  it.each(['lancé', 'fixé', 'inversé'])('le dé %s d’une Scène utilise les bandes de la partie', (geste) => {
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({
      ...livre,
      regles: { ...livre.regles, 'test-bandes-auto': 'inverted' },
    }));
    start({ situations: [['motivation']] }, undefined, { interludeLeft: 0 });
    engager('motivation');
    const e = etape()!;
    if (geste === 'inversé') {
      applyEffects(banc.getState, banc.setState, [{
        type: 'ops', on: 'heros', heroId: e.actorId!, label: 'Source', ops: [{ op: 'grantReverseToken' }],
      }]);
    }
    lesDesA(1, geste === 'lancé' ? 96 : 69, () => banc.getState().jetLancer('cascade', e.id));
    if (geste === 'fixé') banc.getState().jetImposerLeResultat('cascade', 96, e.id);
    if (geste === 'inversé') banc.getState().jetInverser('cascade', e.id);
    expect(etape()!.result).toMatchObject({ roll: 96, success: true });
  });

  it.each([
    ['un id hors de la table', () => banc.getState().fenetreChoisir('batailleDeMasse', 'alea', 'grele'), () => ({ motif: 'choixFerme' })],
    ['un choix sur l’aléa déjà posé', () => banc.getState().fenetreChoisir('batailleDeMasse', 'alea', 'tempete'), () => ({ motif: 'aleaDejaPose', alea: 'Peur' })],
    ['un tirage sur l’aléa déjà posé', () => banc.getState().fenetreChoisir('batailleDeMasse', 'alea', null), () => ({ motif: 'aleaDejaPose', alea: 'Peur' })],
  ] as const)('refuse et le dit : %s', (_cas, geste, raison) => {
    enRound();
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', 'peur');
    geste();
    expect([mbState().hazard, banc.getState().refus?.raison]).toEqual([{ id: 'peur' }, raison()]);
  });

  it('coop : le choix de l’aléa est au siège du monde, refusé à l’invité, dans son état comme à la route', () => {
    enRound();
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, gmSeat: undefined, ownership: {}, slots: [0, 1, 0, 0] } });
    const args = ['batailleDeMasse', 'alea', 'peur'];
    expect([intentAllowedFor(banc.getState(), 0, 'fenetreChoisir', args), intentAllowedFor(banc.getState(), 1, 'fenetreChoisir', args)]).toEqual([true, false]);
    banc.setState({ net: { ...banc.getState().net, mode: 'invite', mySeat: 1 } });
    expect(refusDuChoixNomme(banc.getState(), 'batailleDeMasse', 'alea', 'peur')).toEqual(refusAuSiegeDuMonde(banc.getState()));
  });

  it('refuse et le dit : un tirage hors Round', () => {
    start();
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', null);
    expect([mbState().hazard, banc.getState().refus?.raison]).toEqual([undefined, { motif: 'aleaHorsRound' }]);
  });

  it('la sortie de la bataille de masse la ferme', () => {
    start({}, groupeDeBataille(), { interludeLeft: 0 });
    banc.getState().fenetreFermer('batailleDeMasse');
    expect(banc.getState().massBattle).toBeNull();
  });

  it('la sortie de la bataille de masse REFUSE de clore sous une étape de bataille en cours (#1906)', () => {
    start({ situations: [['motivation']] }, groupeDeBataille(), { interludeLeft: 0 });
    engager('motivation');
    const e = etape()!;
    expect(e.kind).toBe('bataille-scene');
    banc.getState().fenetreFermer('batailleDeMasse');
    expect(banc.getState().massBattle, 'l’étape lit la bataille jusqu’à son issue').not.toBeNull();
    expect(etape()).toEqual(e);
    expect(derniereLigne()).toEqual({ motif: 'jetFerme', fermeture: 'etapesDues' });
  });
});

describe('C18 — les jalons d’une bataille de masse (#7051)', () => {
  const jalons = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'jalon');
  const scene = (id: string) => ({ category: 'activities', id }) as const;

  it('la Scène de combat s’ouvre sur son jalon, avant la rencontre', () => {
    const party = groupeDeBataille();
    banc.getState().fixerLeGroupe(party);
    banc.getState().lancerLaScene(buildScene({
      id: 'champ-de-bataille', label: 'Champ de bataille', size: [12, 8], heroStart: [1, 2],
      encounters: [{ id: 'enc-champion', enemies: [{ creature: { id: 'troll' }, pos: { x: 8, y: 4 } }] }],
    }, banc.getState().catalogue));
    start({ situations: [['duel']], sceneEncounters: { duel: { id: 'enc-champion' } } }, party);
    auRound();
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', 'duel');
    expect(jalons(entrees)).toEqual([entreeDeJalon({ flux: 'sceneDeBataille', moment: 'ouverture', scene: scene('duel') })]);
  });

  it('la Scène de combat remportée se clôt sur ses touches et ses ennemis neutralisés', () => {
    start({ situations: [['percee']], sceneEncounters: { percee: { id: 'enc-x' } } });
    auRound();
    banc.setState({
      massBattle: { ...mbState(), combatScene: { sceneId: 'percee', hits: 4, hitters: ['h1'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Garde'), count: 3, enVue: true }] } as any,
      battle: null,
    });
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreFermer('victoire');
    expect(jalons(entrees)).toEqual([entreeDeJalon({ flux: 'sceneDeBataille', moment: 'cloture', scene: scene('percee'), issue: 'victoire', touches: 4, neutralises: 3 })]);
  });

  it('la Scène de combat perdue se clôt sur ses touches', () => {
    start({ situations: [['percee'], ['motivation']], sceneEncounters: { percee: { id: 'enc-x' } } });
    auRound();
    banc.setState({
      massBattle: { ...mbState(), combatScene: { sceneId: 'percee', hits: 1, hitters: ['h1'] } },
      mode: 'battle', battle: { over: { groupe: 'defaite' }, combatants: [] } as any,
    });
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreFermer('repli');
    expect(jalons(entrees)).toEqual([entreeDeJalon({ flux: 'sceneDeBataille', moment: 'cloture', scene: scene('percee'), issue: 'defaite', touches: 1 })]);
  });

  it.each([
    { cas: 'une armée détruite', spec: { plannedRounds: 5, puissanceEnnemie: 5 }, issue: 'allie', detruite: true },
    { cas: 'le dernier Round prévu', spec: { plannedRounds: 1, puissanceAlliee: 80 }, issue: 'allie', detruite: false },
  ] as const)('$cas clôt la bataille sur son issue et ses deux armées', ({ spec, issue, detruite }) => {
    start(spec);
    auRound();
    const entrees = capterLesEntrees(banc);
    choquer();
    finir();
    const { allie, ennemi } = mbState();
    expect(jalons(entrees)).toEqual([entreeDeJalon({
      flux: 'batailleDeMasse', moment: 'cloture', issue,
      allie: { id: allie.combatant.id, nom: allie.label }, ennemi: { id: ennemi.combatant.id, nom: ennemi.label }, detruite,
    })]);
  });
});
