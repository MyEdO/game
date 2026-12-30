/**
 * Les bénéfices gagnés entre deux aventures et joués pendant la suivante : la cible observée (LDB 23 l.213-216 ;
 * CRB 048 l.208-212), la foule que la dissension acquiert (LDB 23 l.238-246 ; CRB 048 l.129-137), et les rangs que prête la
 * Méthode Alcatani (AA 85 l.32-42 ; LDB 10 l.277, l.417-438). MyEdO/game#7649, #7084, #7696
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { niveauDuTalent } from '../engine/talentsPossedes';
import { perdreLElan } from '../engine/elan';
import type { Combatant } from '../engine/types';
import type { Difficulty } from '../engine/types';
import { texteRedige } from '../hote/journal.testkit';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, poseSansEffet } from './cascade.testkit';
import { confirmerLeTestDuFlow, pratiquer, activiteOuverte, issueDActivite, idDeLActivite } from './interlude.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { FLOWS } from './rollFlowSpecs';
import { runFlow } from './effets/effets';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { type Scene } from './monde/scene';
import { requeteDuTesteur } from './voyageursDuTrajet';
import { lieuEnVue } from './lieuEnVue';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { zonesDeLaFiche } from '../hote/fiche';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { WorldMap } from './worldMap';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

const COEURS = ['4e', '5e'] as const;
type Coeur = (typeof COEURS)[number];
const suffixe = (coeur: Coeur) => (coeur === '5e' ? '-5e' : '');

/** Une scène où se tiennent les personnes `gens`, par id et nom. */
function scene(id: string, gens: Record<string, string>): Scene {
  const s = emptyScene(id, 8, 8);
  s.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  Object.entries(gens).forEach(([pid, label], i) => s.entities.push({ id: pid, kind: 'personnage', creature: { id: 'humain' }, label, pos: { x: 2 + i, y: 2 } }));
  return s;
}

/** Deux bourgs, chacun sa scène ; le premier a une taverne. */
const CARTE: WorldMap = {
  id: 'carte', label: 'Carte', routes: [],
  places: [
    { id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'halle' }, services: [{ id: etablissementDeTest('taverne'), kind: { id: 'taverne' }, label: 'Taverne' }] },
    { id: lieuDeTest('hameau'), label: 'Hameau', pos: { x: 1, y: 0 }, scene: { id: 'pre' } },
  ],
};
const OTTO = 'personne:halle/otto';

/** Un héros qui a de quoi manger jusqu'au bout de l'interlude. */
const heros = (id: string, coeur: Coeur, carriere: string, talents: Combatant['talents'] = []): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: `${carriere}${suffixe(coeur)}`, label: id, seed: 11 });
  const vivres = Array.from({ length: 60 }, () => itemFromTrappingById('ration', idsDeTest)!);
  return { ...h, id, ...(coeur === '5e' ? { progression: coeur } : {}), talents, items: [...(h.items ?? []), ...vivres] };
};

/** Un Test de Charme sans suite. */
const CHARMER: FlowDeScene = { kind: 'test', test: { skill: { id: 'charme' }, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } };

/** Le groupe `party` dans la halle du bourg, où il a déjà vu Otto et Hilda. */
function auBourg(party: Combatant[], coeur: Coeur): Banc {
  resetSceneRegistry();
  const banc = ouvrirLeBanc({ graine: 7649, desFixes: false, ...(coeur === '5e' ? { catalogue: catalogueDuJeu5e() } : {}) });
  banc.getState().fixerLeGroupe(party);
  banc.getState().chargerLeProjet({ scenes: [scene('halle', { otto: 'Otto', hilda: 'Hilda' }), scene('pre', { berger: 'Klaus' })], entryId: 'halle', worldMap: CARTE, projet: null });
  banc.setState({ personnesVues: { halle: { otto: 'Otto', hilda: 'Hilda' } } as never });
  return banc;
}
const ouvrir = (banc: Banc): void => {
  banc.actions.ouvrirLInterlude(3);
  draineEtapes(banc.getState, 40, poseSansEffet);
  banc.setState((x) => ({ interlude: { ...x.interlude!, phase: 'activities' } }));
  expect(banc.getState().pendingCascade, 'témoin : le tirage est dénoué').toBeNull();
};
/** Clôt l'interlude, et l'aventure commence. */
const repartir = (banc: Banc): void => {
  draineEtapes(banc.getState, 40, poseSansEffet);
  banc.getState().fenetreValider('interlude');
  draineEtapes(banc.getState, 80, poseSansEffet);
  expect(banc.getState().interlude, 'témoin : l’interlude est clos').toBeNull();
};
const lui = (banc: Banc, id: string): Combatant => banc.getState().party.find((h) => h.id === id)!;
const effets = (banc: Banc, id: string) => (lui(banc, id).activeEffects ?? []).filter((e) => e.duration.scale === 'adventure');
/** Ce que la fiche du héros `id` montre qu'il porte jusqu'à la fin de l'aventure. */
const surLaFiche = (banc: Banc, id: string) => zonesDeLaFiche(banc.getState(), { porteur: id })['fiche.porteur']
  .flatMap((e) => e.elements.flatMap((x) => (x.type === 'puce' && x.id.startsWith('aventure/') ? [[x.libelle, x.valeur]] : [])));
const dit = (banc: Banc, depuis: number) => banc.getState().journal.slice(depuis).map((e) => texteRedige(e)).join(' / ');

describe.each(COEURS)('Observer une cible au cœur %s (LDB 23 l.213-216 ; CRB 048 l.208-212)', (coeur) => {
  const ACTIVITE = `observer-une-cible${suffixe(coeur)}`;
  let banc: Banc;
  beforeEach(() => { banc = auBourg([heros('a', coeur, 'charlatan'), heros('b', coeur, 'soldat')], coeur); ouvrir(banc); });

  it('sans cible désignée : aucun Test, aucune Activité dépensée', () => {
    const { left } = banc.getState().interlude!.perHero.a;
    pratiquer(banc.getState, 'a', ACTIVITE);
    expect([testOuvert(banc.getState()), banc.getState().interlude!.perHero.a.left]).toEqual([null, left]);
  });

  it.each([
    [true, 0, 1], [true, coeur === '4e' ? 4 : 3, 2], [true, coeur === '4e' ? 6 : 5, 3], [false, -1, 0], [false, coeur === '4e' ? -4 : -3, 1],
  ] as const)('réussite %s à %s DR : le bénéfice et %s renseignement(s) sur la cible', (reussi, dr, faits) => {
    pratiquer(banc.getState, 'a', ACTIVITE, { cible: OTTO });
    const n = banc.getState().journal.length;
    confirmerLeTestDuFlow(banc, reussi, dr);
    expect(effets(banc, 'a').map((e) => e.reverseToken?.cible?.nom)).toEqual(reussi ? ['Otto'] : []);
    expect(banc.getState().journal.slice(n).filter((e) => JSON.stringify(e).includes('"renseignement"')), dit(banc, n)).toHaveLength(faits);
  });

  it('le bénéfice en attente se lit sur la fiche du héros, et de lui seul', () => {
    pratiquer(banc.getState, 'a', ACTIVITE, { cible: OTTO });
    confirmerLeTestDuFlow(banc, true, 0);
    expect([surLaFiche(banc, 'a'), surLaFiche(banc, 'b')]).toEqual([[['Observer une cible', 'Otto']], []]);
  });

  it('un Test hors cible ne l’offre pas ; un Test contre elle l’offre une fois, puis plus', () => {
    pratiquer(banc.getState, 'a', ACTIVITE, { cible: OTTO });
    confirmerLeTestDuFlow(banc, true, 0);
    repartir(banc);
    banc.setState((x) => ({ party: x.party.map((h) => (h.id === 'b' ? { ...h, dead: true } : h)) })); // sans allié, sans Aide
    /** Le héros charme `interlocuteur` et tire 91, qu'il inverse s'il le peut : le Test est-il réussi ?
     *  Au cœur 5e, l'inversion est l'Avantage et la porte des jets l'applique (CRB 024 l.50-54). */
    const charme = (interlocuteur: string): boolean => {
      banc.setState({ dialogue: { dialogue: { id: 'd', start: 'n', nodes: [] } as never, nodeId: 'n', session: 1, speakerId: interlocuteur }, pendingCascade: null });
      runFlow(banc.getState, banc.setState, CHARMER, 'Charmer', { heroId: 'a' });
      imposerLesD100(91);
      banc.actions.jetLancer('cascade', idDuTest(banc.getState()));
      if (FLOWS.cascade.reverseAvailable(banc.getState, idDuTest(banc.getState()))) banc.getState().jetInverser('cascade', idDuTest(banc.getState()));
      const reussi = testOuvert(banc.getState())!.success === true;
      banc.actions.jetValider('cascade');
      return reussi;
    };
    expect(['hilda', 'otto', 'otto'].map(charme)).toEqual([false, true, false]);
  });

  it('un lieu observé vaut pour les Tests qui s’y jettent, et nulle part ailleurs', () => {
    pratiquer(banc.getState, 'a', ACTIVITE, { cible: 'lieu:hameau' });
    confirmerLeTestDuFlow(banc, true, 0);
    repartir(banc);
    const vaut = () => effets(banc, 'a').map((e) => requeteDuTesteur(banc.getState(), 'a', undefined).concerne!(e.reverseToken!.cible!.designee));
    expect(vaut()).toEqual([false]);
    allerAuHameau(banc);
    expect(vaut()).toEqual([true]);
  });

  it('l’aventure finie sans l’avoir joué, il est perdu', () => {
    pratiquer(banc.getState, 'a', ACTIVITE, { cible: OTTO });
    confirmerLeTestDuFlow(banc, true, 0);
    repartir(banc);
    banc.actions.ouvrirLInterlude(1);
    expect(effets(banc, 'a')).toEqual([]);
  });
});

/** Mène le groupe au hameau. */
function allerAuHameau(banc: Banc): void {
  banc.setState((s) => ({ compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, position: { lieu: lieuDeTest('hameau') } } : c)) }));
}

describe.each(COEURS)('Semer la dissension au cœur %s (LDB 23 l.238-246 ; CRB 048 l.129-137)', (coeur) => {
  const ACTIVITE = `semer-dissension-emeute${suffixe(coeur)}`;
  let banc: Banc;
  /** La dissension semée contre Otto, réussie ou non, puis l'aventure. */
  function semer(reussi: boolean): void {
    banc.setState((s) => ({ interlude: { ...s.interlude!, perHero: { ...s.interlude!.perHero, a: { ...s.interlude!.perHero.a, dissensionReady: true } } } }));
    pratiquer(banc.getState, 'a', ACTIVITE, { cible: OTTO });
    expect(activiteOuverte(banc.getState())?.activityId, 'témoin').toBe(ACTIVITE);
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: reussi ? 1 : 95, success: verdictFixe(reussi), sl: drFixe(reussi ? 2 : -2) }));
    banc.getState().jetValider('cascade');
  }
  const foules = () => (lieuEnVue(banc.getState())?.services.flatMap((s) => s.gestes) ?? []).map((g) => String(g.geste.args[1])).filter((id) => /foule/.test(id));
  /** Prend l'offre de foule `id` et joue son Test ; rend sa Difficulté. */
  function mobiliser(id: string, reussi: boolean, dr: number): Difficulty | undefined {
    banc.getState().prendreLOffre('taverne', id);
    const difficulte = testOuvert(banc.getState())?.difficulty;
    expect(testOuvert(banc.getState())?.actorId, 'le meneur de la foule jette').toBe('a');
    confirmerLeTestDuFlow(banc, reussi, dr);
    return difficulte;
  }
  const drapeaux = () => Object.keys(banc.getState().flags).filter((f) => f.startsWith('foule')).sort();

  beforeEach(() => { banc = auBourg([heros('b', coeur, 'soldat'), heros('a', coeur, 'agitateur')], coeur); ouvrir(banc); });

  it('semée avec succès : aucune foule tant que dure l’interlude, puis l’offre contre la cible et l’offre contre une autre', () => {
    semer(true);
    expect(foules()).toEqual([]);
    repartir(banc);
    expect(surLaFiche(banc, 'a')).toEqual([['Foule acquise : Otto', null], ['Oreille d’une foule : Otto', null]]);
    banc.getState().ouvrirLeLieu();
    expect(foules()).toEqual([`rassembler-la-foule:a:${OTTO}`, 'detourner-la-foule:a:personne:halle/hilda']);
  });

  it('semée sans succès : aucune foule', () => {
    semer(false);
    repartir(banc);
    banc.getState().ouvrirLeLieu();
    expect([foules(), effets(banc, 'a')]).toEqual([[], []]);
  });

  it.each([
    [true, 1, [`foule-accostee:${OTTO}`]],
    [true, 5, [`foule-accostee:${OTTO}`, `foule-emeute:${OTTO}`]],
    [false, -1, []],
    [false, -5, [`foule-eventee:${OTTO}`]],
  ] as const)('rassemblée, réussite %s à %s DR : ses suites, et la foule est dépensée', (reussi, dr, suites) => {
    semer(true);
    repartir(banc);
    banc.getState().ouvrirLeLieu();
    mobiliser(`rassembler-la-foule:a:${OTTO}`, reussi, dr);
    expect(drapeaux()).toEqual([...suites]);
    banc.getState().ouvrirLeLieu();
    expect(foules()).toEqual(['detourner-la-foule:a:personne:halle/hilda']);
  });

  it('détournée contre une autre cible : deux Niveaux plus difficile, une seule fois (LDB 23 l.246)', () => {
    semer(true);
    repartir(banc);
    banc.getState().ouvrirLeLieu();
    const CRANS: Difficulty[] = ['tresFacile', 'facile', 'accessible', 'intermediaire', 'complexe', 'difficile', 'tresDifficile'];
    const autre = mobiliser('detourner-la-foule:a:personne:halle/hilda', true, 1)!;
    expect(drapeaux()).toEqual(['foule-accostee:personne:halle/hilda']);
    banc.getState().ouvrirLeLieu();
    expect(foules()).toEqual([`rassembler-la-foule:a:${OTTO}`]);
    const meme = mobiliser(`rassembler-la-foule:a:${OTTO}`, true, 1)!;
    expect(CRANS.indexOf(autre) - CRANS.indexOf(meme)).toBe(2);
  });

  it('l’aventure finie, la foule est perdue', () => {
    semer(true);
    repartir(banc);
    banc.actions.ouvrirLInterlude(1);
    expect(effets(banc, 'a')).toEqual([]);
  });
});

describe('Méthode Alcatani (AA 85 l.32-42)', () => {
  const COUDE = 'coude-a-coude';
  const rang = (n: number): Combatant['talents'] => [{ talentId: COUDE, times: n }];
  const niveaux = (banc: Banc) => banc.getState().party.map((h) => niveauDuTalent(h, COUDE, banc.getState().catalogue));
  function enseigner(party: Combatant[], reussi: boolean, dr: number): Banc {
    const banc = auBourg(party, '4e');
    ouvrir(banc);
    pratiquer(banc.getState, party[0].id, 'alcatani');
    if (testOuvert(banc.getState())) confirmerLeTestDuFlow(banc, reussi, dr);
    if (!banc.getState().pendingCascade) repartir(banc);
    return banc;
  }
  const quatre = (premier: Combatant['talents']) => [heros('a', '4e', 'soldat', premier), heros('b', '4e', 'soldat'), heros('c', '4e', 'soldat', rang(1)), heros('d', '4e', 'soldat', rang(2))];

  it('réservée à deux rangs de Coude-à-coude', () => {
    expect(niveaux(enseigner(quatre(rang(1)), true, 3))).toEqual([1, 0, 1, 2]);
  });

  it('un rang par DR, à chaque Personnage sous le rang de l’enseignant', () => {
    const banc = enseigner(quatre(rang(2)), true, 3);
    expect(niveaux(banc), 'd a déjà le rang de l’enseignant').toEqual([2, 1, 2, 2]);
    expect(['a', 'b', 'c', 'd'].map((id) => surLaFiche(banc, id))).toEqual([[], [['Méthode Alcatani', null]], [['Méthode Alcatani', null]], []]);
    expect(niveaux(enseigner(quatre(rang(2)), false, -3))).toEqual([2, 0, 1, 2]);
  });

  it('moins de DR que de Personnages : l’enseignant choisit', () => {
    const banc = enseigner(quatre(rang(2)), true, 1);
    const p = banc.getState().pendingCascade!;
    expect(p.participants[p.cursor]).toMatchObject({ kind: 'choixDuPret', actorId: 'a', options: [{ key: 'b' }, { key: 'c' }] });
    avanceEtapeCascade(banc.getState, undefined, () => 'c');
    repartir(banc);
    expect(niveaux(banc)).toEqual([2, 0, 2, 2]);
  });

  it('Exaltant multiplie les Personnages par cinq au premier rang (LDB 10 l.419)', () => {
    expect(niveaux(enseigner(quatre([...rang(2)!, { talentId: 'exaltant', times: 1 }]), true, 1))).toEqual([2, 1, 2, 2]);
  });

  it('le rang prêté se perd à la fin de l’aventure', () => {
    const banc = enseigner(quatre(rang(2)), true, 3);
    banc.actions.ouvrirLInterlude(1);
    expect(niveaux(banc)).toEqual([2, 0, 1, 2]);
  });
});

describe.each([
  ['fanmaris', 'tir-parfait-de-fanmaris', { id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir' }],
  ['leitdorf', 'defense-de-leitdorf', { id: 'corps-a-corps', spec: 'base', characteristic: 'capacite-de-combat' }],
] as const)('%s : la manœuvre gagnée (AA 85 l.9, l.28)', (activite, trait, competence) => {
  const guerrier = (coeur: Coeur): Combatant => { const h = heros('a', coeur, 'soldat'); return { ...h, skills: [...h.skills.filter((s) => s.id !== competence.id), { ...competence, advances: 5 } as (typeof h.skills)[number]] }; };
  const pratiquee = (coeur: Coeur, reussi: boolean): Banc => {
    const banc = auBourg([guerrier(coeur)], coeur);
    ouvrir(banc);
    pratiquer(banc.getState, 'a', activite);
    confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1);
    return banc;
  };
  const porte = (banc: Banc) => (lui(banc, 'a').traits ?? []).some((x) => x.id === trait);

  it.each(COEURS)('au cœur %s : portée toute l’aventure suivante, lue sur la fiche, perdue à sa fin', (coeur) => {
    const banc = pratiquee(coeur, true);
    repartir(banc);
    expect([porte(banc), surLaFiche(banc, 'a')]).toEqual([true, [[entreeDe('activities', activite, banc.getState().catalogue)!.label, null]]]);
    banc.actions.ouvrirLInterlude(1);
    expect([porte(banc), surLaFiche(banc, 'a')]).toEqual([false, []]);
  });

  it('gagnée deux fois, la fiche en compte deux', () => {
    const banc = pratiquee('4e', true);
    pratiquer(banc.getState, 'a', activite);
    confirmerLeTestDuFlow(banc, true, 1);
    repartir(banc);
    expect(surLaFiche(banc, 'a').map(([, valeur]) => valeur)).toEqual(['×2']);
  });

  it('un Test raté ne donne rien', () => {
    const banc = pratiquee('4e', false);
    repartir(banc);
    expect([porte(banc), effets(banc, 'a')]).toEqual([false, []]);
  });
});

describe('Coude-à-coude au cœur 4e : les Avantages gardés au contact du rang (LDB 10 l.277)', () => {
  it.each([
    ['au contact d’un allié qui l’a', 'e', { x: 1, y: 0 }, 2],
    ['loin de lui', 'e', { x: 6, y: 6 }, 0],
    ['perte qu’aucun ennemi ne cause', null, { x: 1, y: 0 }, 0],
    ['perte que cause un allié', 'b', { x: 1, y: 0 }, 0],
  ] as const)('%s', (_cas, auteur, pos, garde) => {
    const rang2: Combatant['talents'] = [{ talentId: 'coude-a-coude', times: 2 }];
    const banc = auBourg([heros('a', '4e', 'soldat', rang2), heros('b', '4e', 'soldat', rang2)], '4e');
    const [a, b] = banc.getState().party;
    const combattants = [{ ...a, pos: { x: 0, y: 0 }, advantage: elanFixe(5) }, { ...b, pos: { ...pos } }, { ...b, id: 'e', camp: 'ennemis', pos: { x: 0, y: 1 }, talents: [] }] as Combatant[];
    banc.setState({ battle: { combatants: combattants, log: [] } as never });
    perdreLElan(combattants[0], 'tout', 'degats', banc.getState().catalogue, auteur);
    expect(combattants[0].advantage).toBe(garde);
  });
});
