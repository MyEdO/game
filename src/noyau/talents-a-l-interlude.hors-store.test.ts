/**
 * Les Talents que joue l'interlude, sur des Talents et des Carrières de fixture : les Revenus (CRB 021 l.169, l.236-238,
 * l.460, l.576, l.736), l'ouvrage mené à la hâte (l.149), la dose en plus (l.482), le changement de Carrière (l.171,
 * l.374) et le Savoir du lieu (l.566). #7376
 */
import { prendLesRevenus } from '../engine/effetsDActivite';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fabriqueDuCatalogue } from '../engine/ouvrages';
import { collectionDuCatalogue, offertASonEdition } from '../data/schemas/catalogue/catalogue';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { toBrass } from '../engine/money';
import { garanti } from '../lib/garanti';
import { cibleDe } from '../engine/tests';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { refusDuChoix } from './choixDeFenetre';
import { avecLaPosition } from './compagnies';
import { clore, outiller, ouvrageDe, participant, pratiquer, tirerSansEffet, type Composee, activiteOuverte, issueDActivite } from './interlude.testkit';
import { buildAdvancementView } from './monde/advancement';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { jouerLOpDIntermede } from './opsDIntermede';
import { NOUVEAU_CHANTIER } from './verdictsDInterlude/ouvrages';
import { activiteDuVerbe } from './verdictsDInterlude/accueil';
import { devisDeDepot } from './verdictsDInterlude/banque';
import { refusDuChangementDeCarriere } from './verdictsDInterlude/carriere';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
const source = sourceDuCoeur('5e');
const [AFFILIE, AFFRANCHI, VOIE, RENTE, HATE, DOSE, MENDIANT, IDENTITE, LOCAL] = ['affilie', 'affranchi', 'voie', 'rente', 'hate', 'dose', 'quemandeur', 'emprunteur', 'local'].map((n) => idDeFixture('talent', `talent-${n}-de-test`));
const [ORDINAIRE, AFFILIEE, MENDIANTE, COURTISANE] = ['ordinaire', 'affiliee', 'mendiante', 'courtisane'].map((n) => `carriere-${n}-de-test`);
const [REMEDE, OUTIL] = ['remede-de-test', 'outil-de-test'];
const APOTHICAIRE = { id: 'metier', spec: 'apothicaire' } as const;
const DOSES: NonNullable<NonNullable<Talent['combat']>['dosesEnPlus']> = { metiers: [APOTHICAIRE], groupes: ['herbes-et-potions'], doses: 1 };
const OUVRAGES: NonNullable<NonNullable<Talent['combat']>['concoction']> = { metiers: DOSES.metiers, groupes: DOSES.groupes, dureUnInterlude: true };
const talent = (id: string, champs: Partial<Talent>): Talent => ({ id, type: 'talents', label: id, source, max: 1, test: null, ...champs });
const objet = (id: string, subType: string | null) => ({
  id, type: 'trappings', label: id, desc: 'Objet de test.', categorie: 'trapping', subType: subType && { id: subType }, enc: 0, availability: 'commune', reach: null, localisation: null, pa: null, damage: null, qualities: [],
  price: { gold: 0, silver: 4, brass: 0 }, source,
});
const CAT = catalogueAvec({
  'talents.json': [
    talent(AFFILIE, { rachat: 100, combat: { revenus: { parcoursAvec: { id: AFFILIE }, reussite: { facteur: 2 } }, entreeEnCarriere: { parcoursAvec: { id: AFFILIE } } } }),
    talent(AFFRANCHI, { combat: { entreeEnCarriere: { leve: [AFFILIE] } } }),
    talent(VOIE, { combat: { revenus: { par: ['evaluation'], reussite: { facteur: 2 }, echec: { facteur: 0 } } } }),
    talent(RENTE, { combat: { revenus: { reussite: { couronnes: 1 }, echec: { couronnes: 1 } } } }),
    talent(HATE, { combat: { concoction: OUVRAGES } }),
    talent(DOSE, { combat: { dosesEnPlus: DOSES } }),
    talent(MENDIANT, { test: { matches: [{ skill: { id: 'charme' }, contexte: 'mendicite', donne: 'avantage' }] } }),
    talent(IDENTITE, { identite: 'interlude', specsSource: 'careers' }),
    talent(LOCAL, { passive: [{ op: 'grantCareerSkill', skill: { id: 'savoir', choix: true }, duLieu: true }] }),
  ],
  'careers.json': [ORDINAIRE, AFFILIEE, MENDIANTE, COURTISANE].map((id) => ({ id, type: 'careers', label: id, desc: 'Carrière de test.', class: { id: id === COURTISANE ? 'courtisans' : 'citadins' }, source, ...(id === MENDIANTE ? { mendicite: true } : {}) })),
  'careerLevels.json': [ORDINAIRE, AFFILIEE, MENDIANTE, COURTISANE].flatMap((career) => [1, 2].map((level) => ({
    id: `${career}-${level}`, type: 'careerLevels', label: `${career} ${level}`, carriere: { id: career }, niveau: level, statut: { tier: 'or', standing: level }, source, characteristics: [], trappings: [],
    skills: [{ id: 'charme' }], ...(level === 1 ? { gain: { id: 'charme' } } : {}), talents: career === AFFILIEE && level === 2 ? [{ id: AFFILIE }] : [],
  }))),
  'trappings.json': [objet(REMEDE, 'herbes-et-potions'), objet(OUTIL, null)],
} as never, { regles: {}, coeur: '5e' });

const LUI = 'lui';
const [VILLAGE, AILLEURS] = [lieuDeTest('village'), lieuDeTest('ailleurs')];
const [REGION, LOINTAINE] = ['region-de-test', 'region-lointaine'];
const COURONNE = toBrass({ gold: 1, silver: 0, brass: 0 });

/** LUI, de la Carrière `career` au Statut Or 1, porteur de `talents`, à un interlude de `semaines` semaines au village. */
function ouvert(talents: readonly (string | { id: string; spec: string })[], { career = ORDINAIRE, semaines = 1, plus = {} }: { career?: string; semaines?: number; plus?: Partial<Combatant> } = {}): Banc {
  const competence = (id: string, characteristic: 'sociabilite' | 'intelligence' | 'dexterite', spec?: string) => ({ id, characteristic, advances: 20, ...(spec ? { spec } : {}) });
  const lui = outiller(withBourseMoney(combattantDeTest({
    id: LUI, label: 'Lui', camp: 'groupe', progression: '5e', career, careerLevel: 1, xp: 1000, characteristics: { sociabilite: 40, intelligence: 40, dexterite: 40, force: 40, endurance: 40 },
    skills: [competence('charme', 'sociabilite'), competence('evaluation', 'intelligence'), competence('metier', 'dexterite', 'apothicaire')],
    talents: talents.map((x) => (typeof x === 'string' ? { talentId: x, times: 1 } : { talentId: x.id, spec: x.spec, times: 1 })), ...plus,
  } as never), { gold: 10, silver: 0, brass: 0 }, idsDeTest, CAT));
  const banc = ouvrirLeBanc({ catalogue: CAT, graine: 7376, desFixes: true, etat: { party: [lui], screen: 'interlude', bank: [] } });
  const lieu = (id: typeof VILLAGE, region: string) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, region: { id: region } });
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], regions: [[REGION, 'reikland'], [LOINTAINE, 'averland']].map(([id, savoir]) => ({ id, label: id, savoir, plan: { pos: { x: 0, y: 0 } } })), places: [lieu(VILLAGE, REGION), lieu(AILLEURS, LOINTAINE)] } as never,
    ...avecLaPosition(s, { lieu: VILLAGE }),
  }));
  banc.actions.ouvrirLInterlude(semaines);
  tirerSansEffet(banc.getState);
  return banc;
}
const lui = (banc: Banc): Combatant => banc.getState().party.find((h) => h.id === LUI)!;
const REVENUS = garanti(activiteDuVerbe({ progression: '5e' }, prendLesRevenus, CAT), 'revenus', 'Activité').id;
const ARTISANAT = garanti(collectionDuCatalogue('activities', CAT).find((d) => fabriqueDuCatalogue(d) && offertASonEdition(d, '5e', CAT)), 'artisanat', 'Activité').id;
/** Le Test en cours, posé réussi ou raté de `sl` DR, puis validé. */
function poser(banc: Banc, reussi: boolean, sl = 0): void {
  banc.setState((s) => issueDActivite(s, { roll: reussi ? 10 : 95, success: verdictFixe(reussi), sl: drFixe(sl) }));
  banc.actions.jetValider('cascade');
  draineCascade(banc.getState);
}
beforeEach(() => resetSceneRegistry());

describe('les Revenus', () => {
  const revenus = (talents: Parameters<typeof ouvert>[0], reussi: boolean, c: Composee = {}, career = ORDINAIRE) => {
    const banc = ouvert(talents, { career });
    pratiquer(banc.getState, LUI, REVENUS, c);
    const { teste, difficulty } = activiteOuverte(banc.getState())!;
    poser(banc, reussi);
    return { gain: participant(banc, LUI).revenueBrass / COURONNE, teste: 'skill' in teste ? teste.skill?.id : undefined, difficulty };
  };
  it('doublés dans une Carrière au parcours du Talent, pas dans une autre ; à l’échec, la moitié', () => {
    expect([revenus([AFFILIE], true, {}, AFFILIEE), revenus([AFFILIE], true), revenus([], true, {}, AFFILIEE), revenus([AFFILIE], false, {}, AFFILIEE)].map((r) => r.gain)).toEqual([2, 1, 1, 0.5]);
  });
  it('par la voie d’un Talent : sa Compétence, le double ou rien ; sans y recourir, la Compétence de gain', () => {
    const parVoie = { parTalent: VOIE as never };
    expect(revenus([VOIE], true, parVoie)).toEqual({ gain: 2, teste: 'evaluation', difficulty: 'accessible' });
    expect([revenus([VOIE], false, parVoie).gain, revenus([VOIE], true), revenus([VOIE, AFFILIE], true, parVoie, AFFILIEE).gain]).toEqual([0, { gain: 1, teste: 'charme', difficulty: 'accessible' }, 4]);
  });
  it('par la voie d’un Talent sous une identité d’emprunt : à sa Difficulté, à sa Carrière', () => {
    const sous = { identite: `${AFFILIEE}-1` as never, parTalent: VOIE as never };
    expect(revenus([VOIE, AFFILIE, { id: IDENTITE, spec: AFFILIEE }], true, sous)).toEqual({ gain: 4, teste: 'evaluation', difficulty: 'intermediaire' });
  });
  it('sous une identité d’emprunt, la période se lit à la Classe de sa Carrière, aux Revenus comme à la banque', () => {
    const sous = { identite: `${COURTISANE}-1` as never };
    const essai = (op: Parameters<typeof jouerLOpDIntermede>[2], c: Composee = {}) => {
      const banc = ouvert([{ id: IDENTITE, spec: COURTISANE }]);
      jouerLOpDIntermede(banc.getState, banc.setState, op, [LUI]);
      const depot = devisDeDepot(banc.getState(), LUI, 'investir', 100).refus;
      pratiquer(banc.getState, LUI, REVENUS, c);
      if (!activiteOuverte(banc.getState())) return { depot, gain: null };
      poser(banc, true);
      return { depot, gain: participant(banc, LUI).revenueBrass / COURONNE };
    };
    const [aSaClasse, aLAutre] = [['citadins'], ['courtisans']] as const;
    expect([essai({ op: 'revenusInterdits', classes: [...aSaClasse] }), essai({ op: 'revenusInterdits', classes: [...aSaClasse] }, sous)].map((r) => r.gain)).toEqual([null, 1]);
    expect([essai({ op: 'revenusInterdits', classes: [...aLAutre] }), essai({ op: 'revenusInterdits', classes: [...aLAutre] }, sous)].map((r) => r.gain)).toEqual([1, null]);
    expect([essai({ op: 'revenusDIntermede', pct: 100, classes: [...aLAutre] }), essai({ op: 'revenusDIntermede', pct: 100, classes: [...aLAutre] }, sous)].map((r) => r.gain)).toEqual([1, 2]);
    expect([essai({ op: 'depotsRestreints', genres: ['planque'], classes: [...aSaClasse] }), essai({ op: 'depotsRestreints', genres: ['planque'], classes: [...aSaClasse, ...aLAutre] })].map((r) => r.depot?.motif)).toEqual([undefined, 'depotRestreint']);
  });
  it('une rente s’ajoute à l’issue, jamais à un gain nul', () => {
    expect([revenus([RENTE], true).gain, revenus([RENTE], false).gain, revenus([RENTE, VOIE], false, { parTalent: VOIE as never }).gain]).toEqual([2, 1.5, 0]);
  });
  it('le recours est refusé à qui n’a pas le Talent', () => {
    const banc = ouvert([RENTE]);
    pratiquer(banc.getState, LUI, REVENUS);
    expect([RENTE, VOIE].map((id) => refusDuChoix(banc.getState(), 'interlude', 'parTalent', id as never, LUI) !== null)).toEqual([true, true]);
  });
  it('le Test d’une Carrière de mendicité porte l’Avantage de qui l’a en mendiant', () => {
    const sources = (talents: string[], career: string) => {
      const banc = ouvert(talents, { career });
      pratiquer(banc.getState, LUI, REVENUS);
      return cibleDe(activiteOuverte(banc.getState())!).sources.filter((s) => s.cause === `talents/${MENDIANT}`).length;
    };
    expect([sources([MENDIANT], MENDIANTE), sources([MENDIANT], ORDINAIRE), sources([], MENDIANTE)]).toEqual([1, 0, 0]);
  });
});

describe('l’ouvrage mené à la hâte', () => {
  const engager = (banc: Banc, ouvrage = REMEDE, parTalent: string | null = HATE) =>
    pratiquer(banc.getState, LUI, ARTISANAT, { ouvrage, ...(parTalent ? { parTalent: parTalent as never } : {}) });
  it('sans atelier au village : par le Talent, une Activité lui est offerte ; sans y recourir, refusé', () => {
    const banc = ouvert([HATE]);
    const avant = participant(banc, LUI).left;
    engager(banc, REMEDE, null);
    expect([ouvrageDe(lui(banc)), refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, LUI)?.motif]).toEqual([undefined, 'sansAtelier']);
    engager(banc);
    expect(ouvrageDe(lui(banc))?.objet).toMatchObject({ id: REMEDE, concoction: HATE });
    pratiquer(banc.getState, LUI, ARTISANAT);
    poser(banc, true, 30);
    expect([ouvrageDe(lui(banc)), participant(banc, LUI).left]).toEqual([undefined, avant]);
    expect(lui(banc).items!.find((i) => i.trappingId === REMEDE)).toMatchObject({ concoction: HATE });
  });
  it('l’Activité offerte dépensée, l’ouvrage inachevé exige l’atelier', () => {
    const banc = ouvert([HATE], { semaines: 3 });
    engager(banc);
    ouvrageDe(lui(banc))!.cible = 50;
    pratiquer(banc.getState, LUI, ARTISANAT);
    poser(banc, true, 1);
    pratiquer(banc.getState, LUI, ARTISANAT);
    expect([ouvrageDe(lui(banc))?.objet?.concoction, activiteOuverte(banc.getState())]).toEqual([HATE, null]);
  });
  it('une fois par séance, et du seul groupe qu’il vise', () => {
    const banc = ouvert([HATE]);
    outiller(lui(banc), 'atelier');
    engager(banc, OUTIL);
    expect([ouvrageDe(lui(banc)), refusDuChoix(banc.getState(), 'interlude', 'parTalent', HATE as never, LUI)?.motif]).toEqual([undefined, 'ouvrageHorsDuTalent']);
    engager(banc);
    pratiquer(banc.getState, LUI, ARTISANAT);
    poser(banc, true, 30);
    engager(banc);
    expect([ouvrageDe(lui(banc)), refusDuChoix(banc.getState(), 'interlude', 'parTalent', HATE as never, LUI)]).toEqual([undefined, { motif: 'jetFerme', fermeture: 'usageDeSeancePris' }]);
  });
  it('l’Activité offerte ne vaut que pour lui : un autre ouvrage dépense la sienne, et reste quand il se perd', () => {
    const banc = ouvert([HATE], { semaines: 1 });
    outiller(lui(banc), 'atelier');
    engager(banc, OUTIL, null);
    pratiquer(banc.getState, LUI, ARTISANAT, { ouvrage: REMEDE, chantier: NOUVEAU_CHANTIER, parTalent: HATE as never });
    const [outil, remede] = lui(banc).ouvrages!;
    expect([outil, remede].map((o) => [o.objet?.id, o.objet?.concoction])).toEqual([[OUTIL, undefined], [REMEDE, HATE]]);
    outil.cible = remede.cible = 50;
    const seance = (chantier: string) => {
      pratiquer(banc.getState, LUI, ARTISANAT, { chantier });
      const ouverte = activiteOuverte(banc.getState()) !== null;
      if (ouverte) poser(banc, true, 1);
      return [ouverte, participant(banc, LUI).left];
    };
    expect([seance(outil.uid), seance(outil.uid), seance(remede.uid), seance(remede.uid)]).toEqual([[true, 0], [false, 0], [true, 0], [false, 0]]);
    clore(banc);
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(1);
    expect(lui(banc).ouvrages?.map((o) => o.objet?.id)).toEqual([OUTIL]);
  });
  it.each([['achevé', 30], ['inachevé', 1]] as const)('%s, il se perd à l’ouverture de l’interlude suivant', (_cas, sl) => {
    const banc = ouvert([HATE]);
    engager(banc);
    if (sl === 1) ouvrageDe(lui(banc))!.cible = 50;
    pratiquer(banc.getState, LUI, ARTISANAT);
    poser(banc, true, sl);
    clore(banc);
    const tenus = () => [ouvrageDe(lui(banc))?.objet?.id, lui(banc).items!.filter((i) => i.trappingId === REMEDE).length];
    expect(tenus()).toEqual(sl === 1 ? [REMEDE, 0] : [undefined, 1]);
    const ecrites = capterLesEntrees(banc);
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(1);
    expect(tenus()).toEqual([undefined, 0]);
    expect(faitsDe(ecrites)).toContainEqual(expect.objectContaining(sl === 1 ? { genre: 'ouvrage', etape: 'perdu' } : { genre: 'possession', valeur: -1 }));
  });
  it('dosesEnPlus : une dose de plus à l’ouvrage du Métier visé', () => {
    const doses = (talents: string[]) => {
      const banc = ouvert(talents);
      engager(banc);
      pratiquer(banc.getState, LUI, ARTISANAT);
      poser(banc, true, 30);
      return lui(banc).items!.filter((i) => i.trappingId === REMEDE).reduce((n, i) => n + (i.qty ?? 1), 0);
    };
    expect([doses([HATE]), doses([HATE, DOSE])]).toEqual([1, 2]);
  });
});

describe('la Carrière et le lieu', () => {
  it('une Carrière neuve sans le Talent est fermée au porteur, sauf qui lève l’exigence', () => {
    const vu = (talents: string[], career: string) => {
      const banc = ouvert(talents, { career: MENDIANTE });
      return refusDuChangementDeCarriere(banc.getState(), lui(banc), career, 1, true);
    };
    expect(vu([AFFILIE], ORDINAIRE)).toMatchObject({ motif: 'careerRefused', raison: { motif: 'parcoursSansTalent', talent: { id: AFFILIE } } });
    expect([vu([AFFILIE], AFFILIEE), vu([AFFILIE, AFFRANCHI], ORDINAIRE), vu([], ORDINAIRE)]).toEqual([null, null, null]);
  });
  it('un Talent qui se quitte s’ôte à son prix ; sans les PX ou sans prix, refusé', () => {
    const quitter = (id: string, xp: number) => {
      const banc = ouvert([AFFILIE, RENTE], { plus: { xp } });
      const offres = buildAdvancementView(banc.getState(), lui(banc)).aQuitter.map((o) => [o.cle, o.cout, o.refus?.motif]);
      const ecrites = capterLesEntrees(banc);
      banc.actions.quitterLeTalent(lui(banc).id as never, { id: id as never });
      return { offres, xp: lui(banc).xp, tenus: lui(banc).talents.map((t) => t.talentId), faits: faitsDe(ecrites) };
    };
    expect(quitter(AFFILIE, 150)).toMatchObject({ offres: [[AFFILIE, 100, undefined]], xp: 50, tenus: [RENTE], faits: expect.arrayContaining([expect.objectContaining({ genre: 'acquis', acquis: { quoi: 'talentQuitte', talent: { id: AFFILIE } } })]) });
    expect(quitter(AFFILIE, 50)).toMatchObject({ offres: [[AFFILIE, 100, 'pxInsuffisantsDuHeros']], xp: 50, tenus: [AFFILIE, RENTE] });
    expect(quitter(RENTE, 150)).toMatchObject({ xp: 150, tenus: [AFFILIE, RENTE] });
  });
  it('le Savoir de la région où il se tient entre à sa Carrière, et la quitte avec elle', () => {
    const savoirs = (talents: string[], ici: typeof VILLAGE) => {
      const banc = ouvert(talents);
      banc.setState((s) => avecLaPosition(s, { lieu: ici }));
      return buildAdvancementView(banc.getState(), lui(banc)).skills.filter((r) => r.skill.id === 'savoir' && r.inCareer).map((r) => r.skill.spec);
    };
    expect([savoirs([LOCAL], VILLAGE), savoirs([LOCAL], AILLEURS), savoirs([], VILLAGE)]).toEqual([['reikland'], ['averland'], []]);
  });
});
