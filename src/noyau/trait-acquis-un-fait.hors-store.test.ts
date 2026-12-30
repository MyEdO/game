/**
 * Le Trait psychologique acquis, un fait (#4574, #6840) : sur le flux réel, chaque producteur dit EXACTEMENT le fait
 * `effet` de l'op `grantPsychTrait` qu'il pose, l'individu visé nommé par `envers`, à la place de sa ligne ; une Cible
 * hors des options reste sans objet ; le trauma des cauchemars est le fait `psychologie`. ADE II 31 l.5, l.7, ADE II 32 l.5 ;
 * VDM 63 l.78 ; LDB 21 l.95
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, MAINS_NUES_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { depense, reserve } from '../data/catalogueAvec.testkit';
import { LIVRE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { LIVRE_DE_LA_PSYCHOLOGIE } from '../engine/psychologieDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ciblePsy, refDeCible, type CiblePsy } from '../engine/psych/ciblage';
import { campOf } from '../engine/relations';
import { entreeDeFait } from '../engine/faits';
import { entreeDeSansObjet, type Designe, type EntreeDuJournal, type SourceDuFait } from '../engine/journal';
import type { Combatant } from '../engine/types';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { BattleState } from './etatDeBataille';
import { type SceneEntity } from './monde/scene';
import { instantaneAvantLeCoup } from './combat/critique';
import { applierDe } from './cascade';
import { draineEtapes, avanceEtapeCascade } from './cascade.testkit';
import { bandStep } from './bandes';
import { applyEffects } from './effets/effets';
import { runCombatFlow } from './combat/triggeredTest';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import { fixtureText } from '../i18n/fixtureText';
import { emptyScene } from './monde/sceneNeuve';

const CATALOGUE = catalogueDeTest({
  ...LIVRE_DE_SCENE, ...LIVRE_DE_LA_PSYCHOLOGIE, 'trappings.json': [MAINS_NUES_DE_TEST],
  'etats.json': [...LIVRE_DE_LA_PSYCHOLOGIE['etats.json'], { id: 'inconscient', type: 'etats', label: 'Inconscient', marqueCouleur: '#808080', nonCumulable: true, source: { book: 'livre-de-base', page: 169 } }],
  'stakes.json': [{ id: 'acquisition-animosite-test', type: 'stakes', label: 'Frôler la mort', cascade: 'flux', template: 'Échec : une Animosité.', form: 'descripteur', source: { book: 'archives-de-l-empire-2', page: 92 } }],
  'characteristics.json': [reserve('destin', [depense('survivre', '4e', { moments: ['hit'] }), depense('eviter', '4e', { moments: ['hit'] })])],
  regles: { 'psycho-acquisition-optionnelle': true },
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CATALOGUE }); });

/** Un héros à Force Mentale 30. */
const hardi = (over: Partial<Combatant> = {}) => combattantDeTest({ id: 'h1', label: 'Hardi', camp: 'groupe', fate: 2, characteristics: { 'force-mentale': 30 }, ...over });
const enJeu = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;

/** Hardi frôle la mort : sa dépense de Destin `issue`, puis son Test de Calme, raté. */
function depenserPuisRaterLeCalme(issue: 'eviter' | 'survivre'): void {
  banc.getState().fenetreChoisir('destin', 'issue', issue);
  avanceEtapeCascade(banc.getState, () => 96);
}

/** La bataille de `combatants`, la fenêtre du Destin `fateSave` en attente. */
function enBataille(combatants: Combatant[], fateSave: ReturnType<Banc['getState']>['pendingFateSave'] = null): void {
  const battle = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-du-banc'), gameTime: 12 * 60, pendingCascade: null, pendingFateSave: fateSave });
}

/** Les entrées que la bataille écrit à son journal pendant `geste`, hors les dés que le banc pose. */
function journalDuGeste(geste: () => void): EntreeDuJournal[] {
  const avant = banc.getState().battle!.log.length;
  geste();
  return banc.getState().battle!.log.slice(avant).map((l) => l.entree).filter((e) => e.sorte !== 'dePose');
}

/** L'entrée du Trait `type` accordé à `c` envers `cible`, l'individu nommé `envers`, sous `source`. */
const traitAccorde = (c: Combatant, type: string, cible: CiblePsy, envers?: Designe, source?: SourceDuFait) => entreeDeFait(c, {
  genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'grantPsychTrait', psychType: { id: type }, target: refDeCible(cible) }, valeur: 1, ...(envers ? { envers } : {}),
}, source);

describe('Animosité sur Destin dépensé (ADE II 32 l.5) : le fait de l’octroi suit la dépense', () => {
  const assaillant = (groups: string[]) => combattantDeTest({ id: 'e1', label: 'Brigand du banc', camp: 'ennemis', fate: 0, groups });
  const cause = { genre: 'coup', assaillantId: 'e1' } as const;
  const fenetre = (h: Combatant) => ({ heroId: h.id, source: 'hit', cause, avantLeCoup: instantaneAvantLeCoup(h) }) as const;

  /** MUTATION : `cible` omise de l'op dans `poserLeTraitAcquis` (`noyau/cibleAcquise.ts`) — rouge. */
  it('C8a — éviter, assaillant d’un Groupe : le Trait envers le Groupe, sans `envers`', () => {
    const h = hardi();
    enBataille([h, assaillant(['skaven'])], fenetre(h));
    const journal = journalDuGeste(() => depenserPuisRaterLeCalme('eviter'));
    expect(journal).toEqual([
      entreeDeFait(h, { genre: 'reserve', cible: 'h1', camp: 'groupe', champ: 'fate', valeur: -1, total: 1 }, { libelle: t('journal.destin.eviter') }),
      { ...traitAccorde(h, 'animosite', ciblePsy.groupe('skaven')), deFixe: true },
    ]);
  });

  /** MUTATION : `envers` omis dans `poserLeTraitAcquis` — rouge. */
  it('C8b — survivre, assaillant individuel seul candidat : le Trait envers lui, nommé', () => {
    const h = hardi();
    enBataille([h, hardi({ id: 'h2', label: 'Compagnon' }), assaillant([])], fenetre(h));
    const journal = journalDuGeste(() => depenserPuisRaterLeCalme('survivre'));
    const sur = { cible: 'h1', camp: 'groupe' } as const;
    expect(journal).toEqual([
      entreeDeFait(h, { genre: 'reserve', ...sur, champ: 'fate', valeur: -1, total: 1 }),
      entreeDeFait(h, { genre: 'etat', ...sur, id: 'inconscient', valeur: 1 }),
      entreeDeFait(h, { genre: 'presence', ...sur, raison: 'destin', valeur: -1 }),
      { ...traitAccorde(h, 'animosite', ciblePsy.individu('e1'), { id: 'e1', nom: 'Brigand du banc' }), deFixe: true },
    ]);
  });
});

describe('Étape `cibleAcquise` (ADE II 31 l.5, ADE II 32 l.5 ; #3045) : la Cible choisie, ou aucune', () => {
  /** Hardi frôle la mort face à un tueur à deux Cibles, rate son Calme : l'étape `cibleAcquise` attend. */
  const frolerLaMort = () => {
    const h = hardi();
    const tueur = combattantDeTest({ id: 'e1', label: 'Brigand du banc', camp: 'ennemis', fate: 0, groups: ['nain', 'soldat'] });
    enBataille([h, tueur], { heroId: 'h1', source: 'hit', cause: { genre: 'coup', assaillantId: 'e1' }, avantLeCoup: instantaneAvantLeCoup(h) });
    depenserPuisRaterLeCalme('survivre');
    return h;
  };

  it('C8c — la Cible choisie : le fait de l’octroi envers elle', () => {
    const h = frolerLaMort();
    const journal = journalDuGeste(() => draineEtapes(banc.getState, 5, undefined, (e) => (e.kind === 'cibleAcquise' ? ciblePsy.groupe('soldat') : undefined)));
    expect(journal).toEqual([traitAccorde(h, 'animosite', ciblePsy.groupe('soldat'))]);
  });

  /** MUTATION : motif `sansPersonneADesigner` à la place de `cibleAcquiseAbsente` (`combat/triggeredTest.ts`) — rouge. */
  it('C8c — une Cible hors des options : sans objet, aucun Trait', () => {
    frolerLaMort();
    const step = banc.getState().pendingCascade!.participants.find((e) => e.kind === 'cibleAcquise')!;
    const out = applierDe('cibleAcquise')!(banc.getState, banc.setState, { ...step, chosen: ciblePsy.groupe('skaven') }, enJeu('h1'), { steps: [step], index: 0 });
    expect(out).toEqual({ applique: [entreeDeSansObjet(nomDe(enJeu('h1')), { motif: 'cibleAcquiseAbsente' })] });
    expect(enJeu('h1').psychTraits ?? []).toEqual([]);
  });
});

describe('Phobie du noir (ADE II 31 l.5-7) : le fait de l’octroi clôt la rangée de la Terreur', () => {
  const spectre = () => combattantDeTest({ id: 'e1', label: 'Spectre du banc', camp: 'ennemis', fate: 0, groups: ['skaven'] });
  const echec = { success: false, sl: -1 };
  /** Ce que la branche ratée d'une Terreur d'Indice 1 applique (`appliquerLaBrancheDePsychologie`) : 2 Brisé, puis la Peur. */
  const appliqueDeLaTerreur = (h: Combatant) => {
    const source = { entite: { kind: 'psychologie', id: 'terreur' }, libelle: fixtureText('Spectre du banc') } as const;
    return [
      entreeDeFait(h, { genre: 'etat', cible: 'h1', camp: 'groupe', id: 'brise', valeur: 2 }, source),
      entreeDeFait(h, { genre: 'psychologie', cible: 'h1', camp: 'groupe', id: 'peur', valeur: 1 }, source),
    ];
  };

  /** MUTATION : le fait de la Phobie placé avant `applique` (`combat/psychologie.ts`, `resolveCombatPsychRow`) — rouge. */
  it('C8d — en combat, au seuil : `[...applique, octroi]`', () => {
    const h = hardi({ terreursSubies: [{ brise: 2, groupes: ['skaven'] }] });
    const foe = spectre();
    enBataille([h, foe]);
    const decl = { kind: 'terreur' as const, sourceId: foe.id, sourceName: nomDe(foe), indice: 1, round: 1 };
    const step = bandStep({ stake: { authored: 'Le Test.' }, id: 'psychologieDeCombat-e1', kind: 'psychologieDeCombat', psychologieDeCombat: decl }, [{ id: 'h1', interactive: true, result: echec } as never])!;
    applierDe(step.kind)!(banc.getState, banc.setState, step, undefined, { steps: [step], index: 0 });
    expect(step.participants![0].outcome?.map((l) => l.entree)).toEqual([...appliqueDeLaTerreur(h), traitAccorde(h, 'phobie', ciblePsy.groupe('skaven'))]);
  });

  /** MUTATION : le fait de la Phobie placé avant `applique` (`encounterPsychFlow.ts`, `resolvePsychRow`) — rouge. */
  it('C8e — en rencontre, au seuil : `[...applique, octroi]`', () => {
    const entite = { id: 'spectre', kind: 'personnage', pos: { x: 3, y: 3 }, statblock: { type: 'statblock', label: 'Spectre du banc', char: { 'force-mentale': 30 }, groupes: ['skaven'], traits: [{ id: 'terreur', value: 1 }] } } as SceneEntity;
    const h = hardi({ terreursSubies: [{ brise: 2, groupes: ['skaven'] }] });
    banc.setState({ battle: null, mode: 'exploration', pendingCascade: null, party: [h], scene: { ...emptyScene('scene-du-banc', 8, 8), entities: [entite] } });
    const decl = { kind: 'terreur' as const, sourceId: entite.id, sourceName: fixtureText('Spectre du banc'), indice: 1 };
    const step = bandStep({ stake: { authored: 'Le Test.' }, id: 'psychologieDeRencontre', kind: 'psychologieDeRencontre', psychologieDeRencontre: decl }, [{ id: 'h1', interactive: true, result: echec } as never])!;
    applierDe(step.kind)!(banc.getState, banc.setState, step, undefined, { steps: [step], index: 0 });
    expect(step.participants![0].outcome?.map((l) => l.entree)).toEqual([...appliqueDeLaTerreur(h), traitAccorde(h, 'phobie', ciblePsy.groupe('skaven'))]);
  });
});

describe('Trait envers la personne choisie (VDM 63 l.78) : l’individu nommé à la naissance du fait', () => {
  const SOURCE = { kind: 'sort', id: 'sort-du-banc' } as const;
  const LIBELLE = 'Sort du banc';
  const effet: Effect = { type: 'ops', ops: [{ op: 'grantPsychTrait', psychType: { id: 'prejuge' }, envers: 'personneChoisie' }] };
  /** Un lanceur `lanceur`, sa cible, PNJ, et la seule personne amie de la cible, P, PNJ nommé « Pnom ». */
  const scene = (lanceur: Combatant, ...autres: Combatant[]) => {
    const cible = combattantDeTest({ id: 'cible', label: 'Cible du banc', camp: 'neutre', pos: { x: 2, y: 2 } });
    const p = combattantDeTest({ id: 'p', label: 'Pnom', camp: 'neutre', pos: { x: 3, y: 2 } });
    enBataille([lanceur, cible, p, ...autres]);
    return { cible: enJeu('cible'), p };
  };
  /** La désignation de P, puis le Trait envers P, nommé. */
  const attendu = (cible: Combatant) => {
    const src = { entite: SOURCE, libelle: fixtureText(LIBELLE) };
    return [
      entreeDeFait(cible, { genre: 'designation', cible: cible.id, camp: campOf(cible), valeur: 0, designe: { quoi: 'personne', personne: { id: 'p', nom: 'Pnom' } } }, src),
      traitAccorde(cible, 'prejuge', ciblePsy.individu('p'), { id: 'p', nom: 'Pnom' }, src),
    ];
  };

  /** MUTATION : `nomDIndividu` retiré de l'`oc` de `runCombatFlow` (`combat/triggeredTest.ts`) — `envers` manque, rouge. */
  it('C8f (i) — décideur non surfacé : la personne désignée d’office, nommée', () => {
    const lanceur = combattantDeTest({ id: 'lanceur', label: 'Lanceur du banc', camp: 'ennemis', aiControlled: true, pos: { x: 6, y: 6 } });
    const { cible } = scene(lanceur);
    runCombatFlow({ get: banc.getState, set: banc.setState, caster: enJeu('lanceur'), target: cible, label: LIBELLE, opsCtx: { source: SOURCE, label: LIBELLE } }, { kind: 'effet', effet });
    const entrees = banc.getState().pendingLogQueue.map((q) => q.entree);
    expect(entrees).toEqual(attendu(cible));
  });

  /** MUTATION : `nomDIndividu` non rebâti dans `ctxRepris` (`effets/ops.ts`) — `envers` manque, rouge. */
  it('C8f (ii) — cible surfacée amie de P : son Test de résistance raté repris à sa fenêtre, le Trait envers P nommé', () => {
    const resiste: Effect = { type: 'ops', ops: [{ op: 'grantPsychTrait', psychType: { id: 'prejuge' }, envers: 'personneChoisie', resistanceSiAmis: { skill: { id: 'calme' }, difficulty: 'accessible' } }] };
    /** Une entité du catalogue porte l'enjeu du Test de résistance (`derivedStake`). */
    const source = { kind: 'psychologie', id: 'prejuge' } as const;
    const lanceur = combattantDeTest({ id: 'lanceur', label: 'Lanceur du banc', camp: 'ennemis', aiControlled: true, pos: { x: 6, y: 6 } });
    enBataille([lanceur, hardi({ pos: { x: 2, y: 2 } }), hardi({ id: 'p', label: 'Pnom', pos: { x: 3, y: 2 } })]);
    const cible = enJeu('h1');
    const journal = journalDuGeste(() => {
      runCombatFlow({ get: banc.getState, set: banc.setState, caster: enJeu('lanceur'), target: cible, label: LIBELLE, opsCtx: { source, label: LIBELLE } }, { kind: 'effet', effet: resiste });
      draineEtapes(banc.getState, 5, () => 100);
    });
    const src = { entite: source, libelle: fixtureText(LIBELLE) };
    /** La désignation d'office part dans la file différée (`enfilerAuJournal`), vidée après la reprise de la fenêtre. */
    expect(journal.filter((e) => e.sorte === 'fait')).toEqual([
      { ...traitAccorde(cible, 'prejuge', ciblePsy.individu('p'), { id: 'p', nom: 'Pnom' }, src), deFixe: true },
      { ...entreeDeFait(cible, { genre: 'designation', cible: 'h1', camp: 'groupe', valeur: 0, designe: { quoi: 'personne', personne: { id: 'p', nom: 'Pnom' } } }, src), deFixe: true },
    ]);
  });
});

describe('Cauchemars (LDB 21 l.95) : l’Effet d’auteur `inflictNightmares` dit le fait `psychologie`', () => {
  /** MUTATION : une ligne de texte à la place du fait (`effets/`, `inflictNightmares`) — rouge. */
  it('C9 — le trauma, sous la source de l’Effet', () => {
    const h = hardi();
    banc.setState({ battle: null, mode: 'exploration', pendingCascade: null, party: [h] });
    const entrees = capterLesEntrees(banc);
    applyEffects(banc.getState, banc.setState, [{ type: 'inflictNightmares', heroId: 'h1' }]);
    expect(entrees).toEqual([entreeDeFait(h, { genre: 'psychologie', cible: 'h1', camp: 'groupe', trauma: 'cauchemars', valeur: 1 }, { libelle: fixtureText('Infliger des cauchemars') })]);
  });
});
