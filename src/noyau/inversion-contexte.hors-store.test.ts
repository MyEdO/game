/**
 * Inversion de Test (LDB 12 l.42) : chaque source ne s'offre que sur les Tests que son passage vise
 * (contexte de Test), et l'aperçu comme la condition du Talent sont l'issue que la rangée écrit.
 * ADE II 34 l.11 (jeton de Convalescence), LDB 21 l.9/l.27, LDB 23 l.216, LDB 10 l.895/l.962,
 * EDOC 053 l.46, MDG 39 l.54
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { cascadeDeTest } from './cascade.testkit';
import { cleDeFixture } from './noyau.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { requeteDuTesteur } from './voyageursDuTrajet';
import { FLOWS } from './rollFlowSpecs';
import { initialNet } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { appliquerIssueActivite } from './activityIssue';
import { retenuParLaPeur } from './combat/deplacement';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { activityById } from '../engine/activities';
import { travelActivitySpec } from '../engine/equipageDEtape';
import { getTestPolicy } from '../engine/testPolicy';
import { cibleDuTest, jeterLeDe } from '../engine/tests';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import { monoStep } from './rollSeam';
import { fixtureText } from '../i18n/fixtureText';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { lesDesA } from './battleRng.testkit';
import { cascadeDuTest, idDuTest, testOuvert } from './testDeScene.testkit';

const CHARS = { force: 40, dexterite: 40, agilite: 40, endurance: 40, 'force-mentale': 55, 'capacite-de-combat': 45, 'capacite-de-tir': 45, initiative: 40, intelligence: 40, sociabilite: 40 };
const heros = (id: string, over: Partial<Combatant> = {}): Combatant => blessuresSurLeProfil({
  id, name: id, label: id, camp: 'groupe', characteristics: { ...CHARS }, wounds: blessuresDeBase(10), advantage: elanFixe(0),
  conditions: [], traumas: [], resilience: 0, fortune: 0, weapons: [unarmedWeapon()], items: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], movement: 4,
  bodyShape: 'humanoide', pos: { x: 0, y: 0 }, ...over,
}) as unknown as Combatant;

const jeton = (c: Combatant, op: Omit<Extract<GameOp, { op: 'grantReverseToken' }>, 'op'>, label = 'Source'): Combatant => {
  applyOps(c, [{ op: 'grantReverseToken', ...op }], { auteurId: null, idNeuf: idsDeTest, label });
  return c;
};
/** Un effet qui ajoute 1 DR aux Tests de Calme réussis. */
const UN_DR_DE_CALME: Partial<Combatant> = { activeEffects: [{ label: 'Sérénité', bonus: 0, duration: { scale: 'adventure' }, drBonus: [{ skill: { id: 'calme' }, bonus: 1, surReussite: true }] }] as never };
const JETON_CONVALESCENCE = { skill: { id: 'calme' }, contexte: 'psych' } as const;
const jetonsDe = (banc: Banc, id: string) => (banc.getState().battle?.combatants ?? banc.getState().party).find((c) => c.id === id)!.activeEffects ?? [];

/** Une rangée de Calme, cible 55, dé 64 posé (échec, DR −1). */
const RANGEE: BatchParticipant = { id: 'H', interactive: true, base: 55, target: 55, difficulty: 'intermediaire', teste: { skill: { id: 'calme' } }, result: { roll: 64, target: 55, sl: drFixe(-1), success: verdictFixe(false) } };

/** Bande ouverte sur `H` : les champs d'étape sont ceux que posent les producteurs (`combatPsychBands`,
 *  `psychologieDeRencontre`, bandes de voyage). */
type ChampsDeBande = { kind?: CascadeStep['kind']; contexte?: CascadeStep['contexte']; meta?: CascadeStep['meta'] };
function bande(banc: Banc, h: Combatant, etape: ChampsDeBande, rangee: Partial<BatchParticipant> = {}): void {
  banc.setState({
    battle: { combatants: [h], log: [] } as never,
    pendingCascade: cascadeDeTest([{ id: 'b1', kind: cleDeFixture('batch'), aggregate: 'none', ...etape, participants: [{ ...RANGEE, ...rangee }] }]),
  });
}
const rangee = (banc: Banc) => banc.getState().pendingCascade!.participants[0].participants![0];
const PSY: ChampsDeBande = { kind: cleDeFixture('psychologieDeCombat'), contexte: 'psych' };

describe('jeton de Convalescence sur une bande de Psychologie (ADE II 34 l.11 ; LDB 21 l.9)', () => {
  it('Peur, cible 55, dé 64 : offert, aperçu 46 réussite DR +1 ; le clic inverse la rangée et consomme le jeton', () => {
    const banc = ouvrirLeBanc();
    bande(banc, jeton(heros('H'), JETON_CONVALESCENCE), PSY);
    expect(FLOWS.cascadeEnBande.reverseAvailable(banc.getState, 'H')).toBe(true);
    expect(FLOWS.cascadeEnBande.reversePreview(banc.getState, 'H')).toEqual({ roll: 46, sl: 1, success: true });
    banc.getState().jetInverser('cascadeEnBande', 'H');
    expect(rangee(banc).result).toEqual({ roll: 46, target: 55, sl: 1, success: true });
    expect(jetonsDe(banc, 'H').filter((e) => e.reverseToken)).toEqual([]);
  });

  it('même jeton sur un Calme hors Psychologie : non offert, le clic ne change rien', () => {
    const banc = ouvrirLeBanc();
    bande(banc, jeton(heros('H'), JETON_CONVALESCENCE), {});
    expect(FLOWS.cascadeEnBande.reverseAvailable(banc.getState, 'H')).toBe(false);
    banc.getState().jetInverser('cascadeEnBande', 'H');
    expect(rangee(banc).result).toEqual(RANGEE.result);
    expect(jetonsDe(banc, 'H').filter((e) => e.reverseToken)).toHaveLength(1);
  });

  it('jeton générique (« Observer une cible ») sur un Test de Force Mentale, cible 55, dé 64 : offert, 46', () => {
    const banc = ouvrirLeBanc();
    bande(banc, jeton(heros('H'), {}), PSY, { teste: { characteristic: 'force-mentale' } });
    expect(FLOWS.cascadeEnBande.reversePreview(banc.getState, 'H')).toEqual({ roll: 46, sl: 1, success: true });
  });

  it('jeton générique ET jeton de Convalescence : le jeton taillé pour ce Test est consommé, le générique reste', () => {
    const banc = ouvrirLeBanc();
    bande(banc, jeton(jeton(heros('H'), {}, 'Observer une cible'), JETON_CONVALESCENCE, 'Convalescence'), PSY);
    banc.getState().jetInverser('cascadeEnBande', 'H');
    expect(jetonsDe(banc, 'H').filter((e) => e.reverseToken).map((e) => e.label)).toEqual(['Observer une cible']);
  });

  it('bande OPPOSÉE (adversaire DR +4) : l’aperçu dit l’échec que la ré-opposition écrit', () => {
    const banc = ouvrirLeBanc();
    bande(banc, jeton(heros('H'), JETON_CONVALESCENCE), { ...PSY, meta: { opposed: { aT: { roll: 20, target: 60, success: true, sl: 4, isDouble: false, base: 60 }, attackerName: 'B' } } as never });
    expect(FLOWS.cascadeEnBande.reversePreview(banc.getState, 'H')).toEqual({ roll: 46, sl: 1, success: false });
    banc.getState().jetInverser('cascadeEnBande', 'H');
    expect(rangee(banc).result!.success).toBe(false);
  });

  it('porteur à +1 DR sur réussite : l’aperçu porte le DR que la rangée écrit, 2', () => {
    const banc = ouvrirLeBanc();
    bande(banc, jeton(heros('H', UN_DR_DE_CALME), JETON_CONVALESCENCE), PSY, { result: null });
    lesDesA(1, 64, () => banc.getState().jetLancer('cascadeEnBande', 'H'));
    expect(FLOWS.cascadeEnBande.reversePreview(banc.getState, 'H')).toEqual({ roll: 46, sl: 2, success: true });
  });

  it('Détermination posée sur la rangée : rien à inverser', () => {
    const banc = ouvrirLeBanc();
    bande(banc, jeton(heros('H'), JETON_CONVALESCENCE), PSY, { immune: true, result: { roll: 55, target: 55, sl: drFixe(0), success: verdictFixe(true) } });
    expect(FLOWS.cascadeEnBande.reverseAvailable(banc.getState, 'H')).toBe(false);
  });
});

describe('dé fixé sur une rangée dont le porteur a un DR de réussite (LDB 10 l.19)', () => {
  it('dé 20, cible 40, +1 DR : DR 3, comme le jet tiré', () => {
    const banc = ouvrirLeBanc({ desFixes: true });
    bande(banc, heros('H', UN_DR_DE_CALME), {}, { base: 40, target: 40, result: { roll: 88, target: 40, sl: drFixe(-4), success: verdictFixe(false) } });
    banc.getState().jetImposerLeResultat('cascadeEnBande', 20, 'H');
    expect(rangee(banc).result).toEqual({ roll: 20, target: 40, sl: 3, success: true, drDeReussite: 1 });
  });
});

describe('Calme d’approche (LDB 21 l.27)', () => {
  it('jeton de Convalescence sur l’étape d’approche : offert, aperçu 46 ; le clic inverse le jet', () => {
    const banc = ouvrirLeBanc();
    const h = jeton(heros('H', { skills: [{ skillId: 'calme', advances: 0 }] as never, psychState: [{ type: 'peur', sourceId: 'E', indice: 1, calmeDR: 0 }] }), JETON_CONVALESCENCE);
    const e = heros('E', { camp: 'ennemis', pos: { x: 3, y: 0 } });
    banc.setState({ battle: { combatants: [h, e], order: ['H', 'E'], turn: 0, round: 1, log: [] } as never, pendingCascade: null });
    retenuParLaPeur(banc.getState, banc.setState, h, { x: 1, y: 0 }, { kind: 'tile', pt: { x: 1, y: 0 } });
    const id = banc.getState().pendingCascade!.participants[0].id;
    banc.getState().jetLancer('cascade', id);
    banc.getState().jetImposerLeResultat('cascade', 64, id);
    expect(FLOWS.cascade.reverseAvailable(banc.getState, id)).toBe(true);
    expect(FLOWS.cascade.reversePreview(banc.getState, id)).toEqual({ roll: 46, sl: 1, success: true });
    banc.getState().jetInverser('cascade', id);
    expect(banc.getState().pendingCascade!.participants[0].result).toMatchObject({ roll: 46, success: true });
  });
});

describe('Pilote (LDB 10 l.962) : seulement sur un Test pour traverser des eaux dangereuses', () => {
  const PILOTE = () => heros('H', { talents: [{ talentId: 'pilote', times: 1 }] as never });
  const etapeDeVoile = (contexte?: 'perilDesEaux'): CascadeStep => ({
    id: 'st0', kind: cleDeFixture('fleuvePerilNavigation'), actorId: 'H', target: 40, base: 40, rollLabel: 'Voile', difficulty: 'intermediaire', teste: { skill: { id: 'voile' } },
    ...(contexte ? { contexte } : {}), result: { roll: 82, target: 40, sl: drFixe(-4), success: verdictFixe(false) },
  });
  it('le mint d’étape mono porte la Compétence de sa ligne et le contexte déclaré', () => {
    const st = monoStep({
      id: 'st0', kind: cleDeFixture('fleuvePerilNavigation'), actor: PILOTE(), label: fixtureText('Évitement'), difficulty: 'intermediaire',
      ligne: { test: { skill: { id: 'voile' } } }, contexte: 'perilDesEaux', stake: { category: 'x', id: 'y' } as never,
    })!;
    expect([st.teste?.skill, st.contexte]).toEqual([{ id: 'voile' }, 'perilDesEaux']);
  });
  it('évitement d’un péril : offert, 28 réussite plafonnée à DR +1', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ battle: { combatants: [PILOTE()], log: [] } as never, pendingCascade: cascadeDeTest([etapeDeVoile('perilDesEaux')]) });
    expect(FLOWS.cascade.reversePreview(banc.getState, 'st0')).toEqual({ roll: 28, sl: 1, success: true });
  });
  it('Test de Voile hors péril : non offert', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ battle: { combatants: [PILOTE()], log: [] } as never, pendingCascade: cascadeDeTest([etapeDeVoile()]) });
    expect(FLOWS.cascade.reverseAvailable(banc.getState, 'st0')).toBe(false);
  });
});

describe('Pansement de fortune (LDB 10 l.895) : seulement avec des Bandages', () => {
  it('Test de Guérison raté sans Bandages déclarés : non offert', () => {
    const banc = ouvrirLeBanc();
    const h = heros('H', { talents: [{ talentId: 'pansement-de-fortune', times: 1 }] as never });
    banc.setState({ party: [h], pendingCascade: cascadeDuTest({ actorId: 'H', label: 'Guérison', sujet: { skill: { id: 'guerison' } }, skillValue: 40, difficulty: 'intermediaire', requireSL: 0, target: 40, roll: 82, success: false, sl: -4 } as never) });
    expect(FLOWS.cascade.reverseAvailable(banc.getState, idDuTest(banc.getState()))).toBe(false);
  });
});

describe('Pratiquer une Compétence (EDOC 053 l.46)', () => {
  it('réussite : jeton de la Compétence pratiquée, consommé sur un Test de cette Compétence', () => {
    const banc = ouvrirLeBanc();
    const h = heros('H', { skills: [{ skillId: 'athletisme', advances: 0 }] as never });
    banc.setState({ party: [h] });
    const def = activityById('pratiquer-competence')!;
    const spec = travelActivitySpec(h, def, { freeSkill: { id: 'athletisme' } })!;
    appliquerIssueActivite(banc.getState, banc.setState, h, def, spec, { roll: 10, target: 40, sl: drFixe(3), success: verdictFixe(true) });
    expect(h.activeEffects!.map((e) => [e.reverseToken, e.duration])).toEqual([[{ skill: { id: 'athletisme' } }, { scale: 'adventure' }]]);
    banc.setState({ party: [h], pendingCascade: cascadeDuTest({ actorId: 'H', label: 'Athlétisme', sujet: { skill: { id: 'athletisme' } }, skillValue: 40, difficulty: 'intermediaire', requireSL: 0, target: 40, roll: 82, success: false, sl: -4 } as never) });
    banc.getState().jetInverser('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())!.roll).toBe(28);
    expect(jetonsDe(banc, 'H').filter((e) => e.reverseToken)).toEqual([]);
  });

  it('échec : aucun jeton', () => {
    const banc = ouvrirLeBanc();
    const h = heros('H', { skills: [{ skillId: 'athletisme', advances: 0 }] as never });
    const def = activityById('pratiquer-competence')!;
    appliquerIssueActivite(banc.getState, banc.setState, h, def, travelActivitySpec(h, def, { freeSkill: { id: 'athletisme' } })!, { roll: 90, target: 40, sl: drFixe(-5), success: verdictFixe(false) });
    expect((h.activeEffects ?? []).filter((e) => e.reverseToken)).toEqual([]);
  });
});

describe('coop : l’inversion se joue au siège du porteur', () => {
  function coop(banc: Banc, h2: Combatant, pending: Record<string, unknown>) {
    banc.setState({
      battle: { combatants: [h2, heros('h3')], order: ['h2', 'h3'], turn: 0, round: 1, log: [], over: null } as never,
      mode: 'battle', party: [h2],
      net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { h2: 1, h3: 2 }, slots: [1, 2, 0, 0], seatNames: { 0: 'Hôte', 1: 'A', 2: 'B' } },
      ...pending,
    });
  }
  const intention = (banc: Banc, siege: number, action: string, args: unknown[]) => appliquerLIntentionDUnSiege(banc.getState, siege, action, args);

  it('étape mono de GROUPE : le siège de l’acteur de l’étape inverse, un tiers et l’hôte sont refusés', () => {
    const banc = ouvrirLeBanc();
    coop(banc, jeton(heros('h2'), {}), {
      pendingCascade: cascadeDeTest([{ id: 'st0', kind: cleDeFixture('testDeclenche'), actorId: 'h2', groupOwner: true, target: 55, base: 55, rollLabel: 'Calme', difficulty: 'intermediaire', teste: { skill: { id: 'calme' } }, result: { roll: 64, target: 55, sl: drFixe(-1), success: verdictFixe(false) } }]),
    });
    expect(intention(banc, 2, 'jetInverser', ['cascade', 'st0'])).toBe('refusee');
    expect(intention(banc, 0, 'jetInverser', ['cascade', 'st0'])).toBe('refusee');
    expect(banc.getState().pendingCascade!.participants[0].result!.roll).toBe(64);
    expect(intention(banc, 1, 'jetInverser', ['cascade', 'st0'])).toBe('appliquee');
    expect(banc.getState().pendingCascade!.participants[0].result).toEqual({ roll: 46, target: 55, sl: 1, success: true });
  });

  it('rangée de bande : seul le siège du porteur de la rangée inverse', () => {
    const banc = ouvrirLeBanc();
    coop(banc, jeton(heros('h2'), JETON_CONVALESCENCE), {
      pendingCascade: cascadeDeTest([{ id: 'b1', kind: cleDeFixture('psychologieDeCombat'), contexte: 'psych', aggregate: 'none', groupOwner: true, participants: [{ ...RANGEE, id: 'h2' }] }]),
    });
    expect(intention(banc, 2, 'jetInverser', ['cascadeEnBande', 'h2'])).toBe('refusee');
    expect(intention(banc, 1, 'jetInverser', ['cascadeEnBande', 'h2'])).toBe('appliquee');
    expect(banc.getState().pendingCascade!.participants[0].participants![0].result!.roll).toBe(46);
  });
});

describe('l’inversion cessible d’un compagnon face à une Rencontre d’expédition (Lustria 88 l.60)', () => {
  const patrouilleur = () => jeton(heros('P'), { contexte: 'rencontreDExpedition', cessible: true });

  it('offerte au jet de l’allié ; le clic inverse sa rangée et consomme le jeton de qui le porte', () => {
    const banc = ouvrirLeBanc();
    banc.setState({
      battle: null, party: [heros('H'), patrouilleur()],
      pendingCascade: cascadeDeTest([{ id: 'b1', kind: cleDeFixture('batch'), aggregate: 'none', contexte: 'rencontreDExpedition', participants: [RANGEE] }]),
    });
    expect(FLOWS.cascadeEnBande.reverseAvailable(banc.getState, 'H')).toBe(true);
    banc.getState().jetInverser('cascadeEnBande', 'H');
    expect(rangee(banc).result).toMatchObject({ roll: 46, success: true });
    expect(jetonsDe(banc, 'P')).toEqual([]);
  });

  it('au 5e, la porte des jets l’engage d’office quand elle sauve le Test, et le retire à qui le porte (CRB 024 l.50-54)', () => {
    const catalogue = catalogueDuJeu5e();
    const banc = ouvrirLeBanc({ catalogue });
    banc.setState({ battle: null, party: [heros('H'), patrouilleur()] });
    const jeter = (contexte?: 'rencontreDExpedition') =>
      jeterLeDe({ porteur: 'H', teste: { characteristic: 'force-mentale' }, contexte }, 64, cibleDuTest(55, undefined, 0, getTestPolicy(catalogue)), undefined, getTestPolicy(catalogue)).roll;
    expect([jeter(), jetonsDe(banc, 'P').length], 'hors de son contexte').toEqual([64, 1]);
    expect([jeter('rencontreDExpedition'), jetonsDe(banc, 'P').length]).toEqual([46, 0]);
  });

  it('en expédition, elle suit l’Empoisonnement et la Contraction qui naissent d’une rencontre, et d’elle seule', () => {
    const banc = ouvrirLeBanc();
    const { regles, ...livre } = livreDe(banc.getState().catalogue);
    const [profil] = livre['profils-de-voyage.json']!.filter((p) => p.parDefaut);
    const [table] = livre['tables.json']!.filter((x) => 'nature' in x && x.nature === 'rencontre');
    const sous = (journeesResumees: boolean) => composer({
      ...livre, 'profils-de-voyage.json': livre['profils-de-voyage.json']!.map((p) => (p === profil ? { ...p, journeesResumees: journeesResumees || undefined } : p)),
    } as LivreDeTest, { regles: regles ?? {} });
    const [A, B] = ['va', 'vb'].map((id) => lieuDeTest(id));
    const tirage = { id: 't', kind: cleDeFixture('table'), icon: 'voyage/etape' as const, label: fixtureText('Rencontre'), table: { tableId: table.id, result: { roll: 1 } } };
    const maladie = { id: 'm', kind: 'maladieDeFinDeCombat' as const, icon: 'voyage/etape' as const, label: fixtureText('Contraction') };
    const suit = (contexte: 'poison' | 'contraction', expedition: boolean, etapes: object[] = [tirage, maladie]) => {
      banc.setState({
        battle: null, party: [heros('H')],
        worldMap: { id: 'c', label: 'c', regions: [], places: [A, B].map((id) => ({ id, label: id, pos: { x: 0, y: 0 } })), routes: [{ id: 'r', a: { id: A }, b: { id: B }, km: 10, modes: ['pied'], perilDie: 0 }] } as never,
        travelPlan: { routeId: 'r', km: 10, mode: 'pied' } as never,
        pendingCascade: { ...cascadeDeTest(etapes as never), cursor: etapes.length - 1 },
      });
      return !!requeteDuTesteur({ ...banc.getState(), catalogue: sous(expedition) }, 'H', contexte).suiteDeRencontre;
    };
    expect([suit('poison', true), suit('contraction', true)]).toEqual([true, true]);
    expect([suit('poison', false), suit('contraction', false), suit('contraction', true, [maladie])], 'hors expédition, ou sans rencontre').toEqual([false, false, false]);
  });
});
