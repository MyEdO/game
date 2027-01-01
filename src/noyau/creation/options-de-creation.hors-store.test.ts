/**
 * Les options de création dans la partie (#7492) : leurs dés passent par la porte des jets au siège qui crée, l'option se
 * prend aussi en jeu à la place d'un Point de Destin accordé en récompense, et leurs porteurs jouent leurs effets : le Test
 * de chaque semaine, le plafond d'Activités. DPG 19 l.95-105 ; HEPG 19 l.13-27 ; HEPG 20 l.9-30
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { draineEtapes, poseSansEffet } from '../cascade.testkit';
import { applyEffects, relireLesConditionsDEtat } from '../effets/effets';
import { appliquerLIntentionDUnSiege } from '../intentionsDeSiege';
import { emptyNarratif } from '../monde/campaignNarratif';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { campaignStart, dayIndex, MINUTES_PER_DAY } from '../../engine/clock';
import type { Combatant } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Ambition } from '../../data/schemas/defs-scenes/narratif';
import { idDeFixtureSousCatalogue } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { CARRIERE_DE_LA_RECRUE } from '../../hote/catalogue.testkit';
import { AGES, AMBITION_AU_DESTIN, catalogueAOptions, DON, FOLIE, JAUGE, PEUPLE, RECENT, SCEAU, VIEUX, AUTRE_DON } from '../../hote/optionDeCreation.testkit';
import { buildHero } from './choixDuBrouillon';
import { newDraft, withCareer, withSpecies, type CreatorDraft } from './tiragesDuBrouillon';
import { brouillonAuxJets } from './remplir.testkit';
import { apresLeGeste, type GesteDuBrouillon } from './pagesDeLaCreation';
import { gestesOfferts } from './vueDeLaCreation';
import { emptyScene } from '../monde/sceneNeuve';

const cat = catalogueAOptions();
const fermees = catalogueAOptions(false);
const complet = brouillonAuxJets(withCareer(withSpecies(newDraft(4242, cat), PEUPLE, cat), CARRIERE_DE_LA_RECRUE), 'presentation', cat);
const heros = (champs: Partial<Combatant> = {}, age = 120): Combatant => {
  const h = buildHero(complet, fabriqueLocale('h'), 'h', cat);
  return { ...h, details: { ...h.details!, age }, ...champs };
};

describe('les dés d’une option passent par la porte des jets', () => {
  /** Le geste offert qui répond à `quel`, joué par sa fenêtre. */
  const jouer = (banc: Banc, quel: (g: GesteDuBrouillon) => boolean): void => {
    const offert = gestesOfferts(banc.getState().creation!.brouillon, banc.getState().catalogue).find((o) => o.refus === null && quel(o.geste));
    expect(offert, 'témoin : le geste est offert').toBeDefined();
    expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'fenetreChoisir', ['creation', 'jouer', offert!.cle])).toBe('appliquee');
  };
  const ouverte = (): Banc => {
    const banc = ouvrirLeBanc({ catalogue: cat, desFixes: true });
    appliquerLIntentionDUnSiege(banc.getState, 0, 'ouvrirLaCreation', [{ compagnie: banc.getState().compagnieDuGroupe, options: {} }]);
    const offreLePeuple = (d: CreatorDraft) => gestesOfferts(d, cat).some((o) => o.geste.geste === 'espece' && o.geste.args[0] === PEUPLE);
    jouer(banc, (g) => g.geste === 'espece' && offreLePeuple(apresLeGeste(banc.getState().creation!.brouillon, g, cat)));
    jouer(banc, (g) => g.geste === 'espece' && g.args[0] === PEUPLE);
    const offreLaCarriere = (d: CreatorDraft) => gestesOfferts(d, cat).some((o) => o.geste.geste === 'carriere' && o.geste.args[0] === CARRIERE_DE_LA_RECRUE);
    if (!offreLaCarriere(banc.getState().creation!.brouillon)) jouer(banc, (g) => g.geste === 'classe' && offreLaCarriere(apresLeGeste(banc.getState().creation!.brouillon, g, cat)));
    jouer(banc, (g) => g.geste === 'carriere' && g.args[0] === CARRIERE_DE_LA_RECRUE);
    return banc;
  };
  const poser = (banc: Banc, valeur: number) => draineEtapes(banc.getState, 5, () => valeur).map((e) => [e.kind, e.actorId === banc.getState().creation!.porteur]);
  const etat = (banc: Banc) => banc.getState().creation!.brouillon.options;

  it('l’accès se tire au d100 du porteur ; ouverte, l’option prise tire sa mutation', () => {
    const banc = ouverte();
    jouer(banc, (g) => g.geste === 'tirerLOption');
    expect([poser(banc, 1), etat(banc)]).toEqual([[['accesDOption', true]], { [DON]: { jet: 1 } }]);
    jouer(banc, (g) => g.geste === 'option' && g.args[1] === DON);
    expect([poser(banc, 40), etat(banc)?.[DON]?.mutation]).toEqual([[['mutationDeCreation', true]], FOLIE]);
  });

  it('la Carrière d’une rangée vécue se tire à sa colonne, sans toucher celle du héros', () => {
    const banc = ouverte();
    jouer(banc, (g) => g.geste === 'option' && g.args[0] === AGES && g.args[1] === RECENT);
    jouer(banc, (g) => g.geste === 'tirerLaCarriereVecue');
    expect([poser(banc, 1), etat(banc)?.[AGES]?.vecues?.[RECENT]?.careerId, banc.getState().creation!.brouillon.careerRolls]).toEqual([[['carriereVecue', true]], CARRIERE_DE_LA_RECRUE, []]);
  });
});

describe('une option prise en jeu à la place d’un Point de Destin (DPG 19 l.105)', () => {
  const AMBITION: Ambition = { id: 'ambition', titre: 'Ambition de test.', desc: 'Le récit.', sorte: { id: idDeFixtureSousCatalogue('sorteDAmbition', AMBITION_AU_DESTIN, undefined, cat) }, etapes: [{ id: 'etape', desc: 'Une étape.', when: { kind: 'flag', expr: 'fini' } }] };
  /** L'Ambition du groupe accomplie sur `h`, la question à chaque étape répondue `reponse`. */
  function recompense(h: Combatant, reponse: 'oui' | 'non', c: Catalogue = cat) {
    const banc = ouvrirLeBanc({ catalogue: c });
    const scene = emptyScene('scene', 6, 6);
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    banc.getState().chargerLeProjet({ scenes: [scene], entryId: 'scene', worldMap: null, narratif: { ...emptyNarratif(), ambitions: [AMBITION] }, projet: null });
    banc.setState({ party: [{ ...h, progression: '5e' }] });
    applyEffects(banc.getState, banc.setState, [{ type: 'poserAmbition', ambitionId: 'ambition' }, { type: 'setFlag', flag: 'fini' }]);
    relireLesConditionsDEtat(banc.getState, banc.setState);
    const questions = draineEtapes(banc.getState, 10, undefined, (e) => (e.kind === 'choixDeFlux' ? reponse : undefined)).filter((e) => e.kind === 'choixDeFlux').map((e) => e.actorId);
    const apres = banc.getState().party[0];
    return { questions, destin: (apres.fate ?? 0) - (h.fate ?? 0), chance: (apres.fortune ?? 0) - (h.fortune ?? 0), sceau: !!apres.traits?.some((t) => t.id === SCEAU) };
  }

  it('garder : le Point de Destin reste, sans l’option', () => {
    expect(recompense(heros(), 'oui')).toMatchObject({ questions: ['h'], destin: 1, sceau: false });
  });

  it('devenir : le Point s’échange contre l’option, sans ce qu’elle coûte à la création', () => {
    expect(recompense(heros(), 'non')).toEqual({ questions: ['h'], destin: 0, chance: 0, sceau: true });
  });

  it.each([
    ['trop jeune', heros({}, 119), cat],
    ['qui la porte déjà', heros({ traits: [{ id: SCEAU }] }), cat],
    ['d’un autre peuple', heros({ species: 'humains-reiklander', groups: [] }), cat],
    ['sous la règle éteinte', heros(), fermees],
  ])('aucune question à un héros %s', (_quoi, h, c) => {
    expect(recompense(h, 'non', c)).toMatchObject({ questions: [], destin: 1 });
  });
});

describe('le Test de chaque semaine (HEPG 19 l.25 ; HEPG 20 l.28-30)', () => {
  const talent = (talentId: string, spec: string) => ({ talentId, spec, times: 1 });
  /** Les Tests qu'ouvrent à un héros des Talents `talents`, à la jauge `score`, les huit jours de la semaine de rang `semaine`. */
  function tests(semaine: number, score: number, talents: Combatant['talents']): string[] {
    const h = heros({ talents, jauges: { [JAUGE]: { score } } });
    const t0 = campaignStart() + semaine * 8 * MINUTES_PER_DAY;
    const banc = ouvrirLeBanc({ catalogue: cat, etat: { party: [h], gameTime: t0, lastUpkeepDay: dayIndex(t0), lastNightDay: dayIndex(t0) } });
    return Array.from({ length: 8 }, () => {
      banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
      return lus(banc);
    }).flat();
  }
  const lus = (banc: Banc): string[] => draineEtapes(banc.getState, 60, poseSansEffet).flatMap((e) => (/^Test d/.test(String(e.label)) ? [String(e.label)] : []));

  it('chaque semaine franchie en ouvre un, jamais à une jauge déjà à son bord', () => {
    expect([0, 1, 2].map((semaine) => tests(semaine, 1, [talent(DON, AUTRE_DON)]))).toEqual(Array(3).fill([expect.stringMatching(/^Test du don/)]));
    expect(tests(0, -1, [talent(DON, AUTRE_DON)])).toEqual([]);
    expect(tests(0, 1, [talent(AGES, RECENT)])).toEqual([]);
  });

  it('les deux se jouent, celui du don avant celui des âges', () => {
    const vus = tests(0, 0, [talent(DON, AUTRE_DON), talent(AGES, RECENT)]);
    expect(vus.map((l) => l.replace(/ — .*/, ''))).toEqual(['Test du don', 'Test des âges']);
  });
});

describe('le plafond d’Activités (HEPG 20 l.24)', () => {
  const accordees = (spec: string): number => {
    const banc = ouvrirLeBanc({ catalogue: cat, desFixes: true, etat: { party: [heros({ talents: [{ talentId: AGES, spec, times: 1 }] })], screen: 'interlude', bank: [] } });
    banc.actions.ouvrirLInterlude(3);
    draineEtapes(banc.getState, 80, poseSansEffet);
    return banc.getState().interlude!.perHero.h.granted;
  };

  it('de trois semaines moins l’Activité du devoir, la rangée plafonnée garde une Activité, une autre ses deux', () => {
    expect([accordees(RECENT), accordees(VIEUX)]).toEqual([2, 1]);
  });
});
