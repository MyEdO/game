/**
 * RITUEL hors combat (`noyau/rituelFlow.ts`) — joué par l'Activité `accomplir-un-rituel` et par les verbes de magie : ses
 * composants, son sacrifice, sa boucle, ses effets ou ses conséquences. VDM 10 l.129-141, VDM 12 l.3-35, VDM 13 l.13
 */
import { poserLInventaire } from '../engine/items/pose';
import { poserLEtat } from '../engine/poseDesEtats';
import { COND } from '../engine/etatsNommes';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { avanceEtapeCascade, draineCascade, draineEtapes } from './cascade.testkit';
import { resetCadence, setCadence } from '../engine/cadence';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { pratiquer } from './interlude.testkit';
import { refusDuChoix } from './choixDeFenetre';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { intentAllowedFor, withActingSeat } from './netOwnership';
import { applyOps } from '../engine/ops';
import { TIME_COST } from '../engine/timeCost';
import { effectiveSpellOf } from './combat/surincantation';
import { resoudreLeSortDeZone } from './combat/lancement';
import { fenetreDIncantation } from './fenetreDIncantation';
import { jetsEnVue } from './jetsEnVue';
import { domainesEnAttente } from './reglagesDIncantation';
import { refusDeLaValidation } from './validationDeFenetre';
import { PASSE } from './laissezPasser.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { initialNet } from './etat';
import { refusDuRituel } from './rituelFlow';
import {
  RITUEL,
  ACTIVITE,
  NI_PLEIN,
  NI_ACTIVITE,
  REUSSI,
  DR,
  ROUNDS_ACTIVITE,
  ROUNDS_PLEINS,
  MANQUE,
  ouvrir,
  heros,
  objets,
  etape,
  activites,
  rituelAuJournal,
  jouer,
  surLeTour,
  payer,
  focaliser,
  focaliserN,
  incanter,
  HORS_D_ETAT,
  focaliserEnPerdantLesMots,
  offre,
  sortDe,
  relire,
} from './rituel.testkit';

/** Le même Rituel sans composant : rien n'y absorbe une Incantation Imparfaite. VDM 12 l.27 */
const NU = 'baton-sans-composant';
poserLeDataset('spells', (livre) => { const s = livre.find((x) => x.id === RITUEL)!, { composants: _paye, ...ritual } = s.ritual!; return [...livre, { ...s, id: NU, ritual }]; });

describe.each([false, true])('Imprégner un bâton en Activité, sous `magie-vdm-incantation` à %s (VDM 12 l.248-254, VDM 13 l.13)', (vdm) => {
  it('dépense l’Activité, le bâton de combat et la Chance, focalise la moitié du NI, incante, et reçoit le bâton enchanté', () => {
    const { banc, id } = ouvrir({ vdm });
    const avant = activites(banc);
    pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
    expect([activites(banc), objets(banc, 'baton-de-combat').length]).toEqual([avant - 1, 0]);
    expect(heros(banc).fortune).toBe(2);
    payer(banc);
    expect([heros(banc).fortune, heros(banc).resolve]).toEqual([1, 1]);
    focaliserN(banc, ROUNDS_ACTIVITE);
    expect(heros(banc).focus).toMatchObject({ spell: RITUEL, dr: ROUNDS_ACTIVITE * DR });
    expect(heros(banc).focus!.dr).toBeLessThan(NI_PLEIN);
    incanter(banc);
    draineCascade(banc.getState);
    expect(objets(banc, 'baton-enchante').map((i) => i.spec)).toEqual(['feu']);
    expect(heros(banc).focus).toBeUndefined();
    expect(rituelAuJournal(banc)).toBe(0);
    expect(incantationEnCours(banc.getState())).toBeNull();
  });

  it('manque son Incantation : ses composants sont perdus, sa réserve vidée, rien n’est reçu (VDM 12 l.254)', () => {
    const { banc, id } = ouvrir({ vdm });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
    payer(banc);
    focaliser(banc);
    incanter(banc, MANQUE);
    draineCascade(banc.getState);
    expect([objets(banc, 'baton-de-combat').length, objets(banc, 'baton-enchante').length]).toEqual([0, 0]);
    expect(heros(banc).focus).toBeUndefined();
    expect(rituelAuJournal(banc)).toBe(1);
  });

  /** MUTATION : `entrepris` ôté de `[FOCALISATION_KIND]` (`combat/registre.ts`) : rouge. */
  it.each([[REUSSI, DR], [MANQUE, 0]] as const)('aux Vapeurs, un Calme au dé %i précède la Focalisation, qui en garde %s DR (VDM 75 l.211)', (calme, dr) => {
    const { banc, id } = ouvrir({ vdm });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
    payer(banc);
    applyOps(heros(banc), [{ op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp], { idNeuf: idsDeTest, auteurId: null });
    jouer(banc, 'focaliser');
    jouer(banc);
    expect(etape(banc)?.teste).toEqual({ skill: { id: 'calme' } });
    jouer(banc, undefined, calme);
    surLeTour(banc);
    expect(heros(banc).focus?.dr).toBe(dr);
  });

  /** MUTATION : la branche de l'incantation ôtée de `testsDeLEtape` (`gardesDuTest.ts`) : rouge. */
  it.each([[REUSSI, 1, 0], [MANQUE, 0, 1]] as const)('aux Vapeurs, un Calme au dé %i précède l’Incantation du Rituel : %i bâton reçu (VDM 75 l.211)', (calme, batons, echecs) => {
    const { banc, id } = ouvrir({ vdm });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
    payer(banc);
    focaliserN(banc, ROUNDS_ACTIVITE);
    applyOps(heros(banc), [{ op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp], { idNeuf: idsDeTest, auteurId: null });
    incanter(banc);
    expect(etape(banc)?.teste).toEqual({ skill: { id: 'calme' } });
    jouer(banc, undefined, calme);
    const etapes = draineEtapes(banc.getState).map((e) => e.kind);
    expect([objets(banc, 'baton-enchante').length, rituelAuJournal(banc), etapes.filter((k) => k.toLowerCase().includes('imparfaite'))]).toEqual([batons, echecs, []]);
  });

  it('réussit son Test d’Incantation sans le NI : le Rituel échoue comme un autre (VDM 12 l.33)', () => {
    const { banc, id } = ouvrir({ vdm });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
    payer(banc);
    incanter(banc);
    draineCascade(banc.getState);
    expect(objets(banc, 'baton-enchante')).toEqual([]);
    expect(rituelAuJournal(banc)).toBe(1);
  });
});

describe('la période module le Rituel accompli comme Activité (DSLF 060 l.35)', () => {
  /** Les cibles des deux Tests du Rituel, puis celles que l'Incantation annonce et jette, sous « Comptes en désordre » ou non. */
  const cibles = (interlude: boolean, periode: boolean) => {
    const { banc, id } = ouvrir({ interlude });
    if (periode) {
      const table = garanti(banc.getState().catalogue['tables.json'].find((x) => x.id === 'evenements-criminels'), 'evenements-criminels', 'table') as unknown as { entries: { id: string; ops: { op: string }[] }[] };
      const op = table.entries.find((r) => r.id === 'crime-comptes-en-desordre')!.ops.find((o) => o.op === 'modificateurDActivite');
      banc.setState((s) => ({ interlude: { ...s.interlude!, perHero: { ...s.interlude!.perHero, [id]: { ...s.interlude!.perHero[id]!, modificateurs: [{ ...op, source: 'crime-comptes-en-desordre' }] } } } } as never));
    }
    banc.setState((s) => ({ party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, intelligence: 40, 'force-mentale': 40 } })) }));
    if (interlude) pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
    else banc.getState().incanterLeSort(id, RITUEL);
    payer(banc);
    jouer(banc, 'focaliser');
    const focalisation = etape(banc)!.target;
    jouer(banc, undefined, REUSSI);
    jouer(banc, 'incanter');
    const annoncee = fenetreDIncantation(banc.getState())!.ligne?.target;
    jeterLIncantation(banc.getState());
    return { focalisation, annoncee, jetee: incantationEnCours(banc.getState())!.result!.target };
  };
  it('+10 à la Focalisation et à l’Incantation, dans la cible annoncée comme dans la cible jetée', () => {
    const sans = cibles(true, false);
    expect(sans.annoncee).toBe(sans.jetee);
    expect(cibles(true, true)).toEqual({ focalisation: sans.focalisation! + 10, annoncee: sans.annoncee! + 10, jetee: sans.jetee + 10 });
  });
});

describe('Le tour du Rituel lit l’état d’après ce qui le précède (VDM 10 l.129-141, VDM 12 l.33)', () => {
  const commencer = (o: Parameters<typeof ouvrir>[0] = {}) => {
    const ouvert = ouvrir(o);
    pratiquer(ouvert.banc.getState, ouvert.id, ACTIVITE, { spellId: o.sorts?.[0] ?? RITUEL });
    payer(ouvert.banc);
    return ouvert;
  };

  it.each([[false, 33], [true, 28]])('sous la règle à %s, il s’ouvre après toutes les tables de l’Imparfaite, « Incanter » fermé par celle-ci, puis rouvert quand ses Rounds sont passés', (vdm, majeure) => {
    const { banc } = commencer({ vdm, sorts: [NU] });
    expect(focaliserEnPerdantLesMots(banc, 98, majeure)).toEqual(['tableDIncantationImparfaite', 'tableDIncantationImparfaite', 'incantationImparfaite', 'operationsDe']);
    expect(offre(banc, 'incanter').refus).toMatchObject({ motif: 'incantationBloquee' });
    expect(banc.getState().pendingCascade!.participants.filter((e) => e.kind === 'tourDuRituel')).toHaveLength(2);
    const { duration } = heros(banc).activeEffects!.find((e) => e.sansVoix)!;
    const restants = duration.scale === 'rounds' ? duration.left : 0;
    expect(restants).toBeGreaterThan(0);
    const minute = banc.getState().gameTime;
    for (let n = 1; n <= restants; n++) {
      expect(offre(banc, 'incanter').refus).toBeDefined();
      focaliser(banc);
      expect(banc.getState().gameTime).toBe(minute + n * TIME_COST.combatRound);
    }
    expect(offre(banc, 'incanter').refus).toBeUndefined();
  });

  it('une Imparfaite à deux lancers ne le rouvre qu’après le second (LDB 46 l.56)', () => {
    const { banc } = commencer({ sorts: [NU] });
    focaliser(banc, 11);
    const suite: string[] = [];
    while (etape(banc)!.kind !== 'tourDuRituel') {
      const premier = !suite.length;
      suite.push(etape(banc)!.kind);
      avanceEtapeCascade(banc.getState, (e) => (e.kind === 'tableDIncantationImparfaite' ? (premier ? 93 : 5) : undefined));
    }
    expect(suite.filter((k) => k === 'tableDIncantationImparfaite')).toHaveLength(3);
    expect(banc.getState().pendingCascade!.participants.filter((e) => e.kind === 'tourDuRituel')).toHaveLength(2);
  });

  it('« Incanter » refusé depuis l’ouverture du tour le rouvre avec sa raison, sans clore le Rituel', () => {
    const { banc, id } = ouvrir({ sorts: [], objets: ['baton-de-combat', 'grimoire'] });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
    payer(banc);
    focaliser(banc);
    poserLInventaire(heros(banc), heros(banc).items!.filter((i) => i.trappingId !== 'grimoire'));
    expect(offre(banc, 'incanter').refus).toBeUndefined();
    jouer(banc, 'incanter');
    surLeTour(banc);
    expect([incantationEnCours(banc.getState()), rituelAuJournal(banc), offre(banc, 'incanter').refus?.motif]).toEqual([null, 0, 'grimoireRefuse']);
    jouer(banc, 'focaliser');
    expect(etape(banc)?.extendedDrTarget, 'le NI lu au début du Rituel reste le sien').toBe((NI_PLEIN * 4) / 2);
    jouer(banc);
    jouer(banc, 'renoncer');
    expect([etape(banc), rituelAuJournal(banc), heros(banc).focus]).toEqual([undefined, 1, undefined]);
  });

  it('« Focaliser » refusé depuis l’ouverture du tour le rouvre avec sa raison, sans jet', () => {
    const { banc } = commencer();
    surLeTour(banc);
    const { catalogue, forgerUnId } = banc.getState();
    applyOps(heros(banc), [{ op: 'castPenalty', skill: { id: 'focalisation' }, blocked: true, rounds: 3 }], { catalogue, auteurId: null, idNeuf: forgerUnId, label: 'Vent tari' });
    jouer(banc, 'focaliser');
    surLeTour(banc);
    expect(offre(banc, 'focaliser').refus).toMatchObject({ motif: 'focusBlocked' });
    expect(rituelAuJournal(banc)).toBe(0);
  });

  it.each(HORS_D_ETAT.flatMap(([etat, mettre]) => (['focaliser', 'incanter'] as const).map((choix) => [choix, etat, mettre] as const)))('« %s » d’un lanceur %s fait échouer le Rituel', (choix, _, mettre) => {
    const { banc } = commencer();
    focaliser(banc);
    mettre(banc);
    jouer(banc, choix);
    expect([banc.getState().pendingCascade, incantationEnCours(banc.getState()), rituelAuJournal(banc), heros(banc).focus]).toEqual([null, null, 1, undefined]);
  });

  it('l’échec d’une Incantation manquée vient après son Imparfaite', () => {
    const { banc } = commencer({ sorts: [NU] });
    focaliserN(banc, ROUNDS_ACTIVITE);
    incanter(banc, MANQUE, NU);
    expect([etape(banc)?.kind, rituelAuJournal(banc)]).toEqual(['tableDIncantationImparfaite', 0]);
    draineCascade(banc.getState, 200, () => 5);
    expect(rituelAuJournal(banc)).toBe(1);
  });

  it('l’Incantation d’une zone non posée, manquée, échoue comme une autre', () => {
    const { banc } = commencer();
    jouer(banc, 'incanter');
    jeterLIncantation(banc.getState());
    banc.actions.jetImposerLeResultat('cascade', MANQUE, idDeLIncantation(banc.getState()));
    const pc = incantationEnCours(banc.getState())!;
    resoudreLeSortDeZone(banc.getState, banc.setState, PASSE, pc, heros(banc), effectiveSpellOf(pc, heros(banc), banc.getState().catalogue)!, pc.result!, []);
    draineCascade(banc.getState);
    expect(rituelAuJournal(banc)).toBe(1);
  });

  it.each([false, true])('sous la règle à %s, il dit le NI entier et les DR focalisés, la fenêtre d’Incantation son NI vrai', (vdm) => {
    const { banc } = commencer({ vdm });
    focaliser(banc);
    expect(etape(banc)!.label).toBe(`Imprégner un bâton : ${DR} DR focalisés pour un NI de ${NI_ACTIVITE}`);
    jouer(banc, 'incanter');
    const ni = vdm ? NI_ACTIVITE - DR : NI_ACTIVITE;
    expect(fenetreDIncantation(banc.getState())).toMatchObject({ ni, ligne: { label: `Incantation / NI ${ni}` } });
    expect(jetsEnVue(banc.getState()).find((j) => j.flux === 'cascade')?.lignes[0]).toMatchObject({ test: `Incantation / NI ${ni}` });
  });

  it('l’interlude ne se clôt pas tant qu’il attend', () => {
    const { banc } = commencer();
    const tenu = () => { banc.setState({ refus: null }); banc.actions.fenetreValider('interlude'); return [!!banc.getState().interlude, banc.getState().refus?.raison]; };
    expect(tenu()).toEqual([true, { motif: 'jetFerme', fermeture: 'actionEngagee' }]);
    jouer(banc, 'focaliser');
    expect(tenu()).toEqual([true, { motif: 'jetFerme', fermeture: 'actionEngagee' }]);
    jouer(banc);
    jouer(banc, 'renoncer');
    expect(refusDeLaValidation(banc.getState(), 'interlude')).not.toMatchObject({ fermeture: 'actionEngagee' });
  });
});

describe('La boucle du Rituel (VDM 10 l.129-141, VDM 12 l.3-35)', () => {
  const commencer = (o: Parameters<typeof ouvrir>[0] = {}) => {
    const ouvert = ouvrir(o);
    pratiquer(ouvert.banc.getState, ouvert.id, ACTIVITE, { spellId: o.sorts?.[0] ?? RITUEL });
    return ouvert;
  };

  it('ne se quitte que par « Renoncer » : la fenêtre ne se ferme pas, le jet de Focalisation et l’Incantation ne s’annulent pas', () => {
    const { banc } = commencer();
    payer(banc);
    const tenir = (geste: () => void, tenue: () => unknown) => { const avant = tenue(); geste(); expect(tenue()).toEqual(avant); expect(tenue()).toBeTruthy(); };
    const courante = () => etape(banc)?.id;
    expect(etape(banc)?.options?.map((x) => x.key)).toEqual(['focaliser', 'incanter', 'renoncer']);
    tenir(() => banc.actions.fenetreFermer('cascade'), courante);
    tenir(() => banc.actions.jetAnnuler('cascade'), courante);
    jouer(banc, 'focaliser');
    tenir(() => banc.actions.jetAnnuler('cascade'), courante);
    tenir(() => banc.actions.fenetreFermer('cascade'), courante);
    jouer(banc);
    jouer(banc, 'incanter');
    tenir(() => banc.actions.jetAnnuler('cascade'), () => incantationEnCours(banc.getState())?.spellId);
  });

  it('un « Incanter » devenu refusé n’en sort pas non plus', () => {
    const { banc } = commencer({ sorts: [NU] });
    payer(banc);
    focaliserEnPerdantLesMots(banc, 98, 33);
    const tour = etape(banc)!.id;
    banc.actions.jetRegler('cascade', 'choix', 'incanter', tour);
    banc.actions.jetValider('cascade');
    expect([etape(banc)?.kind, incantationEnCours(banc.getState()), rituelAuJournal(banc)]).toEqual(['tourDuRituel', null, 0]);
    jouer(banc, 'renoncer');
    expect([banc.getState().pendingCascade, rituelAuJournal(banc)]).toEqual([null, 1]);
  });

  it('renoncer perd les composants et la réserve, et ne donne rien', () => {
    const { banc } = commencer();
    payer(banc);
    focaliser(banc);
    surLeTour(banc);
    jouer(banc, 'renoncer');
    expect(banc.getState().pendingCascade).toBeNull();
    expect([objets(banc, 'baton-de-combat').length, objets(banc, 'baton-enchante').length, heros(banc).fortune]).toEqual([0, 0, 1]);
    expect(heros(banc).focus).toBeUndefined();
    expect(rituelAuJournal(banc)).toBe(1);
  });

  it('un DR négatif de Focalisation ne l’interrompt pas ; un lanceur Inconscient, si', () => {
    const { banc } = commencer();
    payer(banc);
    focaliser(banc);
    focaliser(banc, 96);
    surLeTour(banc);
    expect(heros(banc).focus!.dr).toBeLessThan(DR);
    jouer(banc, 'focaliser');
    poserLEtat(heros(banc), COND.inconscient, 1, banc.getState().catalogue, { auteur: null });
    jouer(banc);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(rituelAuJournal(banc)).toBe(1);
  });

  it('aucune énergie n’y entre ni n’en sort : sa réserve se vide au début, et le lanceur occupé ne focalise, n’évacue ni n’incante ailleurs', () => {
    const { banc, id } = ouvrir({ sorts: [RITUEL, 'armure-aethyrique'], interlude: false });
    banc.actions.focaliserLeSort(id, 'armure-aethyrique');
    jouer(banc);
    expect(heros(banc).focus).toMatchObject({ spell: 'armure-aethyrique' });
    banc.actions.incanterLeSort(id, RITUEL, id);
    expect(heros(banc).focus).toBeUndefined();
    payer(banc);
    focaliser(banc);
    surLeTour(banc);
    const reserve = heros(banc).focus;
    const tour = etape(banc)!.id;
    banc.actions.quitterLaFocalisation(id);
    banc.actions.focaliserLeSort(id, 'armure-aethyrique');
    banc.actions.incanterLeSort(id, 'armure-aethyrique', id);
    banc.actions.incanterLeSort(id, RITUEL, id);
    expect(heros(banc).focus).toEqual(reserve);
    expect([etape(banc)!.id, incantationEnCours(banc.getState())]).toEqual([tour, null]);
    expect(heros(banc).fortune).toBe(1);
  });

  it('la réserve se vide avec la Focalisation à la fin d’un Rituel abouti au-delà de son NI', () => {
    const { banc } = commencer();
    payer(banc);
    focaliserN(banc, ROUNDS_ACTIVITE + 1);
    expect(heros(banc).focus!.dr).toBeGreaterThan(NI_ACTIVITE);
    incanter(banc);
    draineCascade(banc.getState);
    expect(objets(banc, 'baton-enchante')).toHaveLength(1);
    expect(heros(banc).focus).toBeUndefined();
  });

  it.each([[ROUNDS_ACTIVITE - 1, false], [ROUNDS_ACTIVITE, true]])('manquer l’Incantation après %i Rounds de Focalisation est une Incantation imparfaite : %s, la réserve aboutie se jugeant à la moitié du NI (LDB 46 l.135)', (rounds, imparfaite) => {
    const { banc } = commencer({ sorts: [NU] });
    payer(banc);
    focaliserN(banc, rounds);
    incanter(banc, MANQUE, NU);
    expect(draineCascade(banc.getState).includes('incantationImparfaite')).toBe(imparfaite);
    expect(rituelAuJournal(banc)).toBe(1);
  });

  it('se sauvegarde entre deux Rounds et reprend à son tour, sa réserve et son NI d’Activité gardés', () => {
    const { banc } = commencer();
    payer(banc);
    focaliser(banc);
    surLeTour(banc);
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), '2026-12-22T00:00:00Z')), null, banc.getState().catalogue);
    if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
    const { etat } = chargerLaSave(lue, banc.getState().catalogue);
    const repris = ouvrirLeBanc({ graine: 13, desFixes: true, etat });
    surLeTour(repris);
    expect(heros(repris).focus?.dr).toBe(DR);
    focaliserN(repris, ROUNDS_ACTIVITE - 1);
    incanter(repris);
    draineCascade(repris.getState);
    expect(objets(repris, 'baton-enchante')).toHaveLength(1);
  });

  it.each([['Focalisation', 11, REUSSI], ['Incantation', REUSSI, MANQUE]])('ses composants payés absorbent l’Imparfaite mineure de sa %s, sans en consumer un autre (VDM 12 l.27 ; LDB 46 l.114)', (_test, deFocalisation, dIncantation) => {
    const imparfaites = (sort: string) => {
      const { banc } = commencer({ sorts: [sort], objets: ['baton-de-combat', 'baton-de-combat'] });
      payer(banc);
      const vues: string[] = [];
      const passer = () => { while (etape(banc) && etape(banc)!.kind !== 'tourDuRituel') { vues.push(etape(banc)!.kind); avanceEtapeCascade(banc.getState, () => 5); } };
      for (let n = 0; n < ROUNDS_ACTIVITE; n++) { focaliser(banc, n ? REUSSI : deFocalisation); passer(); }
      incanter(banc, dIncantation, sort);
      passer();
      return [vues.filter((k) => k === 'tableDIncantationImparfaite').length > 0, objets(banc, 'baton-de-combat').length];
    };
    expect([imparfaites(RITUEL), imparfaites(NU)]).toEqual([[false, 1], [true, 2]]);
  });

  it.each([true, false])('sauvegardé et relu à chacune de ses étapes, il va à son terme, en Activité à %s', (activite) => {
    const ouvert = ouvrir({ interlude: activite });
    if (activite) pratiquer(ouvert.banc.getState, ouvert.id, ACTIVITE, { spellId: RITUEL });
    else ouvert.banc.actions.incanterLeSort(ouvert.id, RITUEL);
    let banc = relire(ouvert.banc);
    const ni = activite ? NI_ACTIVITE : NI_PLEIN, vues: string[] = [];
    payer(banc);
    for (let n = 0; n < 40 && etape(banc); n++) {
      const avant = etape(banc)!, dr = heros(banc).focus?.dr ?? 0;
      banc = relire(banc);
      expect(etape(banc)).toEqual(avant);
      vues.push(avant.kind);
      if (avant.kind === 'tourDuRituel' && dr < ni) jouer(banc, 'focaliser');
      else if (avant.kind === 'tourDuRituel') { incanter(banc); draineCascade(banc.getState); }
      else jouer(banc);
    }
    expect([new Set(vues), objets(banc, 'baton-enchante').length, objets(banc, 'baton-de-combat').length]).toEqual([new Set(['tourDuRituel', 'focalisation']), 1, 0]);
  });

  it('focalisé par un autre Vent qu’un effet ouvre, il garde son NI d’Activité et reprend à son tour (EDOC 104 l.25)', () => {
    const { banc } = commencer({ domaines: ['feu', 'cieux'] });
    jouer(banc, 'feu');
    payer(banc);
    const { catalogue, forgerUnId } = banc.getState();
    applyOps(heros(banc), ['feu', 'cieux'].map((id) => ({ op: 'sortOuvert', spell: { id: RITUEL }, canal: { id }, durationRounds: 9 })) as never, { catalogue, auteurId: null, idNeuf: forgerUnId, label: 'Vent ouvert' });
    jouer(banc, 'focaliser');
    const { id } = etape(banc)!;
    expect(domainesEnAttente(banc.getState()).map((d) => d.id)).toEqual(['feu', 'cieux']);
    banc.actions.jetRegler('cascade', 'domaine', 'cieux', id);
    expect(etape(banc)).toMatchObject({ id, extendedDrTarget: NI_ACTIVITE, meta: { canal: 'cieux' } });
    jouer(banc);
    surLeTour(banc);
  });

  it('relu sur son Incantation ouverte, dés jetés ou non, il se conclut', () => {
    for (const jete of [false, true]) {
      const { banc: premier } = commencer();
      payer(premier);
      focaliserN(premier, ROUNDS_ACTIVITE);
      jouer(premier, 'incanter');
      if (jete) jeterLIncantation(premier.getState());
      const banc = relire(premier);
      expect(incantationEnCours(banc.getState())?.spellId).toBe(RITUEL);
      if (!jete) jeterLIncantation(banc.getState());
      banc.actions.jetImposerLeResultat('cascade', REUSSI, idDeLIncantation(banc.getState()));
      banc.actions.jetValider('cascade');
      draineCascade(banc.getState);
      expect([objets(banc, 'baton-enchante').length, rituelAuJournal(banc), heros(banc).focus]).toEqual([1, 0, undefined]);
    }
  });

  it('à deux sièges, seul celui du lanceur tranche son sacrifice et son tour', () => {
    const { banc, id } = ouvrir();
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, slots: [0, 1, 0, 0], ownership: { [id]: 1 } } });
    withActingSeat(1, () => pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL }));
    const tient = () => [0, 1].map((siege) => intentAllowedFor(banc.getState(), siege, 'jetValider', ['cascade']));
    expect([etape(banc)?.kind, ...tient()]).toEqual(['choixDeclenche', false, true]);
    withActingSeat(1, () => payer(banc));
    expect([etape(banc)?.kind, ...tient()]).toEqual(['tourDuRituel', false, true]);
    withActingSeat(1, () => jouer(banc, 'focaliser'));
    expect([etape(banc)?.kind, ...tient()]).toEqual(['focalisation', false, true]);
  });

  it('un lanceur à plusieurs Domaines choisit celui du bâton, son premier présélectionné (VDM 73 l.11)', () => {
    const { banc } = commencer({ domaines: ['feu', 'cieux'] });
    expect([etape(banc)?.kind, etape(banc)?.options?.map((x) => x.key), etape(banc)?.defaultChoice]).toEqual(['domaineDuRituel', ['feu', 'cieux', 'renoncer'], 'feu']);
    expect(objets(banc, 'baton-de-combat')).toHaveLength(1);
    jouer(banc, 'cieux');
    payer(banc);
    focaliserN(banc, ROUNDS_ACTIVITE);
    incanter(banc);
    draineCascade(banc.getState);
    expect(objets(banc, 'baton-enchante').map((i) => i.spec)).toEqual(['cieux']);
  });

  it('y renoncer au choix du Domaine ne coûte ni Activité, ni composant, ni sacrifice, et n’est pas un échec', () => {
    const { banc } = ouvrir({ domaines: ['feu', 'cieux'] });
    const avant = activites(banc);
    pratiquer(banc.getState, heros(banc).id, ACTIVITE, { spellId: RITUEL });
    jouer(banc, 'renoncer');
    expect([etape(banc), activites(banc), objets(banc, 'baton-de-combat').length, heros(banc).fortune, rituelAuJournal(banc)]).toEqual([undefined, avant, 1, 2, 0]);
  });

  it('en Auto-combat, paie la première branche payable de son sacrifice, puis se joue jusqu’à son terme', () => {
    const { banc, id } = ouvrir();
    heros(banc).fortune = 0;
    setCadence('auto');
    try {
      pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
      banc.reprendreTout();
    } finally {
      resetCadence();
    }
    expect([heros(banc).fortune, heros(banc).resolve]).toEqual([0, 0]);
    expect([etape(banc)?.kind, etape(banc)?.label, incantationEnCours(banc.getState())]).toEqual([undefined, undefined, null]);
    expect(objets(banc, 'baton-enchante').length + rituelAuJournal(banc)).toBe(1);
  });
});

describe('Le Rituel lu d’un grimoire (LDB 47 l.21 ; VDM 76 l.22-23)', () => {
  it('s’offre à l’Activité sans être appris, au NI quadruplé puis réduit de moitié', () => {
    const { banc, id } = ouvrir({ sorts: [], objets: ['baton-de-combat', 'grimoire'] });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
    payer(banc);
    jouer(banc, 'focaliser');
    expect(etape(banc)?.extendedDrTarget).toBe((NI_PLEIN * 4) / 2);
  });

  it('un bras paralysé le refuse à qui le lit, pas à qui le sait (VDM 12 l.11)', () => {
    const refus = (sorts: string[]) => {
      const { banc } = ouvrir({ sorts, objets: ['baton-de-combat', 'grimoire'] });
      heros(banc).activeEffects = [{ label: 'Bras paralysé', bonus: 0, duration: { scale: 'clock', until: 1e9 }, membreInutilisable: { partie: 'bras', main: 'secondaire' } }];
      return refusDuRituel(banc.getState(), heros(banc), sortDe(banc, RITUEL))?.motif ?? null;
    };
    expect([refus([]), refus([RITUEL])]).toEqual(['grimoireMainsPrises', null]);
  });

  it('focalisé par un autre Vent qu’un effet ouvre, il garde le NI de sa lecture (VDM 12 l.11 ; EDOC 104 l.25)', () => {
    const { banc, id } = ouvrir({ sorts: [], objets: ['baton-de-combat', 'grimoire'], domaines: ['feu', 'cieux'] });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
    jouer(banc, 'feu');
    payer(banc);
    const { catalogue, forgerUnId } = banc.getState();
    applyOps(heros(banc), ['feu', 'cieux'].map((vent) => ({ op: 'sortOuvert', spell: { id: RITUEL }, canal: { id: vent }, durationRounds: 9 })) as never, { catalogue, auteurId: null, idNeuf: forgerUnId, label: 'Vent ouvert' });
    jouer(banc, 'focaliser');
    const avant = etape(banc)!;
    expect(avant.extendedDrTarget).toBe((NI_PLEIN * 4) / 2);
    banc.actions.jetRegler('cascade', 'domaine', 'cieux', avant.id);
    expect(etape(banc)).toMatchObject({ id: avant.id, extendedDrTarget: (NI_PLEIN * 4) / 2, meta: { canal: 'cieux' } });
  });
});

describe('Les refus du Rituel, avant toute dépense', () => {
  const tenter = (b: Banc, id: string, sort: string) => {
    const avant = [activites(b), heros(b).items!.length, heros(b).fortune, heros(b).resolve];
    pratiquer(b.getState, id, ACTIVITE, { spellId: sort });
    expect([activites(b), heros(b).items!.length, heros(b).fortune, heros(b).resolve]).toEqual(avant);
    expect(b.getState().pendingCascade).toBeNull();
    return refusDuChoix(b.getState(), 'interlude', 'pratiquer', true, id);
  };

  it('un sacrifice impayable', () => {
    const { banc, id } = ouvrir();
    Object.assign(heros(banc), { fortune: 0, resolve: 0 });
    expect(tenter(banc, id, RITUEL)).toMatchObject({ motif: 'reserveInsuffisante' });
  });

  it('un composant qui manque, le bâton de combat', () => {
    const { banc, id } = ouvrir({ objets: [] });
    expect(tenter(banc, id, RITUEL)).toMatchObject({ motif: 'paiementEnObjetsRefuse' });
  });

  it.each(HORS_D_ETAT)('un lanceur %s', (_, mettre, motif) => {
    const { banc, id } = ouvrir();
    mettre(banc);
    tenter(banc, id, RITUEL);
    expect(refusDuChoix(banc.getState(), 'interlude', 'activite', ACTIVITE, id)).toEqual({ motif });
    const { banc: scene, id: mage } = ouvrir({ interlude: false });
    mettre(scene);
    for (const geste of [() => scene.actions.focaliserLeSort(mage, RITUEL), () => scene.actions.incanterLeSort(mage, RITUEL, mage)]) {
      scene.setState({ refus: null });
      geste();
      expect([scene.getState().refus?.raison, scene.getState().pendingCascade, objets(scene, 'baton-de-combat').length]).toEqual([{ motif: 'unableToAct' }, null, 1]);
    }
  });

  const SANS_EFFET = 'rituel-sans-effet-d-essai';
  poserLeDataset('spells', (livre) => [...livre, { ...livre.find((r) => r.id === RITUEL)!, id: SANS_EFFET, label: 'Rituel sans effet', effects: undefined }] as never);
  it('un Rituel appris dont la fiche ne déclare aucun effet se montre, refusé avec sa raison', () => {
    const nonJoue = SANS_EFFET;
    const { banc, id } = ouvrir({ sorts: [nonJoue] });
    expect(garanti(entreeDe('spells', nonJoue, catalogueDuProcessus()), nonJoue, 'Rituel').isRitual).toBe(true);
    expect(tenter(banc, id, nonJoue)).toEqual({ motif: 'rituelNonJouable', sort: { id: nonJoue } });
  });

  it('un Rituel ni appris ni lu', () => {
    const { banc, id } = ouvrir({ sorts: [] });
    tenter(banc, id, RITUEL);
    expect(refusDuChoix(banc.getState(), 'interlude', 'activite', ACTIVITE, id)).toMatchObject({ motif: 'rituelNoSelection' });
  });
});

describe('Le Rituel par les verbes de magie', () => {
  it.each(['focaliserLeSort', 'incanterLeSort'] as const)('hors combat, `%s` ouvre le Rituel au NI plein', (verbe) => {
    const { banc, id } = ouvrir({ interlude: false });
    if (verbe === 'focaliserLeSort') banc.actions.focaliserLeSort(id, RITUEL);
    else banc.actions.incanterLeSort(id, RITUEL, id);
    expect(incantationEnCours(banc.getState())).toBeNull();
    payer(banc);
    expect(objets(banc, 'baton-de-combat')).toEqual([]);
    focaliserN(banc, ROUNDS_ACTIVITE);
    expect(heros(banc).focus!.dr).toBeGreaterThanOrEqual(NI_ACTIVITE);
    incanter(banc);
    draineCascade(banc.getState);
    expect(objets(banc, 'baton-enchante')).toEqual([]);
    expect(rituelAuJournal(banc)).toBe(1);
  });

  it('hors combat, il aboutit une fois le NI plein focalisé', () => {
    const { banc, id } = ouvrir({ interlude: false });
    banc.actions.focaliserLeSort(id, RITUEL);
    payer(banc);
    focaliserN(banc, ROUNDS_PLEINS);
    expect(heros(banc).focus!.dr).toBeGreaterThanOrEqual(NI_PLEIN);
    incanter(banc);
    draineCascade(banc.getState);
    expect(objets(banc, 'baton-enchante')).toHaveLength(1);
  });

  it('en combat, il se refuse sans rien dépenser', () => {
    const { banc, id } = ouvrir({ interlude: false });
    banc.actions.lancerLeCombat('enc-mutants');
    banc.actions.fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf(id), acted: false } });
    const lanceur = () => banc.getState().battle!.combatants.find((c) => c.id === id)!;
    const avant = [lanceur().items!.length, lanceur().fortune];
    for (const geste of [() => banc.actions.focaliserLeSort(id, RITUEL), () => banc.actions.incanterLeSort(id, RITUEL, id)]) {
      banc.setState({ refus: null });
      geste();
      expect(banc.getState().refus?.raison).toEqual({ motif: 'rituelEnCombat', sort: { id: RITUEL } });
      expect([banc.getState().pendingCascade, incantationEnCours(banc.getState()), lanceur().items!.length, lanceur().fortune]).toEqual([null, null, ...avant]);
    }
  });
});

describe('Le Rituel rompu déclenche l’attribut du Domaine de son lanceur (TOS 27 l.19)', () => {
  poserLeDataset('domains', (livre) => livre.map((d) => (d.id !== 'feu' ? d : { ...d, effects: [{
    trigger: 'onRituelRompu', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'corruption', amount: 1 }] } },
  }] } as never)));

  it('manqué, une fois ; abouti, jamais', () => {
    const jouerJusquAu = (de: number, rounds: number) => {
      const { banc, id } = ouvrir();
      pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
      payer(banc);
      focaliserN(banc, rounds);
      const avant = heros(banc).corruption ?? 0;
      incanter(banc, de);
      draineCascade(banc.getState);
      return [(heros(banc).corruption ?? 0) - avant, objets(banc, 'baton-enchante').length];
    };
    expect([jouerJusquAu(MANQUE, 1), jouerJusquAu(REUSSI, ROUNDS_ACTIVITE)]).toEqual([[1, 0], [0, 1]]);
  });
});

describe('Le lieu qu’un Rituel exige (VDM 12 l.80, l.288, VDM 13 l.11)', () => {
  const CORROMPRE = 'corrompre-une-pierre-gardienne';
  const SATURE = 'art-de-la-malediction';
  const rien = { kind: 'sequence' as const, etapes: [] };
  const effects = { kind: 'effet' as const, effet: { type: 'ops' as const, on: 'caster' as const, ops: [{ op: 'giveTrapping' as const, objet: { id: 'baton-de-combat' } }] } };
  poserLeDataset('spells', (livre) => livre.map((s) => (s.id === CORROMPRE ? { ...s, effects, echec: rien }
    : s.id === SATURE ? { ...s, effects, echec: rien, cibleObjet: undefined, ritual: { ...s.ritual!, sacrifice: undefined }, conditionDeLancement: { kind: 'phenomene', saturation: ['elevee', 'extreme'] } } : s)) as never);
  const sorcier = (sort: string, interlude: boolean) => {
    const ouvert = ouvrir({ sorts: [sort], interlude });
    const domaine = sortDe(ouvert.banc, sort).ritual!.domains![0]!;
    heros(ouvert.banc).talents = [...heros(ouvert.banc).talents, { talentId: 'magie-des-arcanes', spec: domaine, times: 1 }];
    heros(ouvert.banc).skills = [...heros(ouvert.banc).skills, { id: 'focalisation', spec: domaine, characteristic: 'force-mentale', advances: 35 }];
    return ouvert;
  };
  const motifIci = (sort: string, magie: object) => {
    const { banc, id } = sorcier(sort, false);
    reglerLaPartie('magie-vdm-environnementale', false);
    banc.setState((s) => ({ scene: { ...s.scene!, magie } }) as never);
    banc.actions.focaliserLeSort(id, sort);
    return banc.getState().refus?.raison.motif ?? etape(banc)?.kind;
  };

  it('Corrompre une pierre gardienne ne s’accomplit qu’à une pierre gardienne', () => {
    expect([{}, { phenomena: [{ id: 'cercle-d-oghams' }] }, { phenomena: [{ id: 'pierre-gardienne-isolation' }] }].map((m) => motifIci(CORROMPRE, m)))
      .toEqual(['conditionDeLancement', 'conditionDeLancement', 'tourDuRituel']);
  });

  it('en Activité, le seul site qui la remplit se prend sans se poser', () => {
    const { banc, id } = sorcier(CORROMPRE, true);
    pratiquer(banc.getState, id, ACTIVITE, { spellId: CORROMPRE });
    expect(etape(banc)?.label).toBe('Corrompre une pierre gardienne, Pierre gardienne : 0 DR focalisés pour un NI de 30');
    const site = () => banc.getState().interlude!.perHero[id]!.site;
    expect(site()).toEqual({ activite: ACTIVITE, id: 'pierre-gardienne' });
    jouer(banc, 'renoncer');
    draineCascade(banc.getState);
    expect([rituelAuJournal(banc), site()], 'échoué, il quitte son site').toEqual([1, undefined]);
  });

  it('abouti, le Rituel quitte son site', () => {
    const { banc, id } = sorcier(CORROMPRE, true);
    pratiquer(banc.getState, id, ACTIVITE, { spellId: CORROMPRE });
    while (etape(banc)!.defaultChoice === 'focaliser') { jouer(banc, 'focaliser'); while (etape(banc)!.kind !== 'tourDuRituel') jouer(banc); }
    expect(banc.getState().interlude!.perHero[id]!.site).toBeDefined();
    incanter(banc, REUSSI, CORROMPRE);
    draineCascade(banc.getState);
    expect([objets(banc, 'baton-de-combat').length, banc.getState().interlude!.perHero[id]!.site]).toEqual([2, undefined]);
  });

  it('une Saturation se juge sur ce que le lieu déclare, la règle environnementale éteinte', () => {
    expect([{}, { saturationLevelId: 'normale' }, { saturationLevelId: 'elevee' }].map((m) => motifIci(SATURE, m)))
      .toEqual(['conditionDeLancement', 'conditionDeLancement', 'tourDuRituel']);
  });

  it('en Activité, deux sites qui la remplissent se choisissent, sans rien coûter à qui renonce', () => {
    const { banc, id } = sorcier(SATURE, true);
    const avant = activites(banc);
    const ouvrirLeChoix = () => { pratiquer(banc.getState, id, ACTIVITE, { spellId: SATURE }); expect([etape(banc)?.kind, etape(banc)?.options?.map((x) => x.key)]).toEqual(['siteDuRituel', ['saturation-elevee', 'saturation-extreme', 'renoncer']]); };
    ouvrirLeChoix();
    jouer(banc, 'renoncer');
    expect([etape(banc), activites(banc)]).toEqual([undefined, avant]);
    ouvrirLeChoix();
    jouer(banc, 'saturation-extreme');
    expect([etape(banc)?.kind, activites(banc), banc.getState().interlude!.perHero[id]!.site?.id]).toEqual(['tourDuRituel', avant - 1, 'saturation-extreme']);
  });
});
