/**
 * L'INCANTATION SUIT SON LANCEUR (#1005) : l'étape du Sort d'un ennemi est à tous les sièges (`groupOwner`, owner de fenêtre `'*'`),
 * pour que sa cible et les contre-lanceurs la voient ; ses verbes et ses réglages restent au siège qui tient le lanceur.
 */
import { beforeEach, describe, it, expect } from 'vitest';
import { FLOW_VERBS, NOM_DU_VERBE_DE_JET, type RollVerb } from './flowVerbs';
import { intentAllowedFor, seatInfluences } from './netOwnership';
import { modalOwnerOf } from './modalArbiter';
import { verbesDInvite } from './intentionsDeSiege';
import { type Jeu } from './etat';
import { etapeDIncantation } from './incantation.testkit';
import { cascadeDeTest } from './cascade.testkit';
import { REGLAGES_DE_L_INCANTATION, REGLAGES_DU_JET, type DeclarationDuReglage } from './reglagesDuJet';
import { cascadeDuTest } from './testDeScene.testkit';
import { etatInitialDuJeu } from './etatInitial';
import { poserLesTables } from './tablesPosees';
import { tablesDuJeu } from './tablesDuJeu';

beforeEach(() => poserLesTables(tablesDuJeu()));

const { compagnies, compagnieDuGroupe, detenus } = etatInitialDuJeu();

const H_HOST = 'h1'; // héros du siège 0 (hôte)
const H_GUEST = 'h2'; // héros du siège 1
const ENEMY = 'e1';
const PID = 'incantation-etape';

/** L'incantation de `lanceur` au curseur d'une cascade partagée. */
const state = (lanceur: string, over: Partial<Jeu> = {}): Jeu =>
  ({
    net: { mode: 'hote', mySeat: 0, gmSeat: 2, seatNames: { 0: 'Hôte', 1: 'Antoine', 2: 'MJ' }, ownership: { h2: 1 }, slots: [0, 1, 0, 0] },
    party: [{ id: H_HOST }, { id: H_GUEST }],
    compagnies,
    compagnieDuGroupe, detenus,
    possessions: [],
    battle: { order: [H_HOST, H_GUEST, ENEMY], turn: 0, combatants: [
      { id: H_HOST, camp: 'groupe' }, { id: H_GUEST, camp: 'groupe' }, { id: ENEMY, camp: 'ennemis' },
    ] },
    pendingCascade: cascadeDeTest([{ ...etapeDIncantation({ casterId: lanceur, targetId: H_HOST, spellId: 'drain', missile: false, result: null }, PID), groupOwner: true }]),
    ...over,
  }) as unknown as Jeu;
const SANS_MJ = { net: { mode: 'hote', mySeat: 0, gmSeat: null, seatNames: {}, ownership: { h2: 1 }, slots: [0, 1, 0, 0] } } as unknown as Partial<Jeu>;

/** Le verbe de jet `v` de l'étape et ses arguments (`VerbesDeJet`). */
const geste = (v: RollVerb): [string, unknown[]] =>
  [NOM_DU_VERBE_DE_JET[v], ['cascade', ...(v === 'imposerLeResultat' ? [42] : v === 'deciderLIssue' ? ['reussite'] : []), ...(v === 'valider' || v === 'annuler' ? [] : [PID])]];
const sieges = (s: Jeu, intent: string, args: unknown[]) => [0, 1, 2].map((siege) => intentAllowedFor(s, siege, intent, args));

/** Les verbes de l'étape que paie son porteur ; `imposerLaRelance` est au siège du lanceur qui la paie : ici, personne. LDB 48 l.195 */
const VERBES = FLOW_VERBS.cascade.verbs.filter((v) => v !== 'imposerLaRelance');

describe('#1005 — l’incantation : la dépense suit le lanceur', () => {
  it('chaque verbe est atteignable par un invité (`verbesDInvite`), et aucun siège n’impose la Relance de l’étape', () => {
    expect(VERBES.filter((v) => !verbesDInvite().has(NOM_DU_VERBE_DE_JET[v]))).toEqual([]);
    expect(sieges(state(H_GUEST), ...geste('imposerLaRelance'))).toEqual([false, false, false]);
  });

  it.each(VERBES)('%s : lanceur héros, son siège seul ; lanceur ennemi, le siège MJ seul ; sans MJ, personne, et toute la table pour valider', (v) => {
    expect(sieges(state(H_GUEST), ...geste(v)), 'héros du siège 1').toEqual([false, true, false]);
    expect(sieges(state(ENEMY), ...geste(v)), 'ennemi, sous siège MJ').toEqual([false, false, true]);
    expect(sieges(state(ENEMY, SANS_MJ), ...geste(v)), 'ennemi conduit par l’IA').toEqual([0, 1, 2].map(() => v === 'valider'));
  });

  it('sans siège MJ, l’affichage refuse l’ennemi comme l’hôte le refuse', () => {
    expect(seatInfluences(state(ENEMY, SANS_MJ), 0, ENEMY)).toBe(false);
  });

  it('`annuler` d’un Test : seul le siège du testeur le ferme', () => {
    const s = state(H_HOST, { pendingCascade: { ...cascadeDuTest({ actorId: H_GUEST, target: 40, annulable: {} }), purpose: 'combat' } } as Partial<Jeu>);
    expect(sieges(s, ...geste('annuler'))).toEqual([false, true, false]);
  });

  it('SOLO (siège unique, aucune attribution) : le joueur garde ses propres dépenses', () => {
    const s = state(H_HOST, { net: { mode: 'local', mySeat: 0, seatNames: {}, ownership: {}, slots: [0, 0, 0, 0] } } as unknown as Partial<Jeu>);
    for (const v of ['forcerLaReussite', 'ajouterUnDR'] as const) expect(intentAllowedFor(s, 0, ...geste(v)), v).toBe(true);
  });
});

/** Les réglages de l'incantation, hors ceux dont la valeur désigne le siège qui les joue (`porteurDeLaValeur`). */
const REGLAGES = REGLAGES_DE_L_INCANTATION.filter((r) => !(REGLAGES_DU_JET.cascade as Record<string, DeclarationDuReglage>)[r].porteurDeLaValeur);

describe('#3368 — un réglage de l’incantation (`jetRegler`) suit le lanceur', () => {
  it('témoin : les réglages de l’incantation, et le verbe atteignable par un invité', () => {
    expect(REGLAGES.length).toBeGreaterThan(15);
    expect(verbesDInvite().has('jetRegler')).toBe(true);
  });

  it.each(REGLAGES)('%s : le siège du lanceur héros seul ; celui d’un ennemi, au siège MJ seul, à fenêtre partagée', (reglage) => {
    const ennemi = state(ENEMY);
    expect(modalOwnerOf(ennemi), 'précondition : la fenêtre du Sort ennemi est à tous les sièges').toBe('*');
    expect(sieges(state(H_GUEST), 'jetRegler', ['cascade', reglage, null, PID])).toEqual([false, true, false]);
    expect(sieges(ennemi, 'jetRegler', ['cascade', reglage, null, PID])).toEqual([false, false, true]);
    expect(sieges(state(ENEMY, SANS_MJ), 'jetRegler', ['cascade', reglage, null, PID]), 'sans siège MJ').toEqual([false, false, false]);
  });

  it('un réglage que son flux ne déclare pas ne se route à aucun siège', () => {
    expect(sieges(state(H_GUEST), 'jetRegler', ['cascade', 'reglage-inconnu', null, PID])).toEqual([false, false, false]);
  });
});
