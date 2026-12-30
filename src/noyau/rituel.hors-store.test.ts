/**
 * RITUEL hors combat (`noyau/rituelFlow.ts`) — joué par l'Activité `accomplir-un-rituel` et par les verbes de magie : ses
 * composants, son sacrifice, sa boucle, ses effets ou ses conséquences. VDM 02 l.129-141, l.361-393, l.777
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { avanceEtapeCascade, draineCascade, poseSansEffet, naitreDOffice } from './cascade.testkit';
import { createHero } from '../engine/character';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { COND, poserLEtat, stacks } from '../engine/conditions';
import { resetCadence, setCadence } from '../engine/cadence';
import { testScene } from '../scenes/test-fixture';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { pratiquer } from './interlude.testkit';
import { refusDuChoix } from './choixDeFenetre';
import { niModsDuRituel, refusDuRituel } from './rituelFlow';
import { niSansFocalisation } from '../engine/magic';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { initialNet } from './etat';
import { aiDriven, intentAllowedFor, withActingSeat } from './netOwnership';
import type { CascadeStep } from './pendings/cascade';
import { applyOps } from '../engine/ops';
import { TIME_COST } from '../engine/timeCost';
import { effectiveSpellOf } from './combat/surincantation';
import { jouerLeRound, poserLeDR, testEtendu } from './testEtendu.testkit';
import { jetNaturelDeFocalisation } from './combat/etapes';
import { resoudreLeSortDeZone } from './combat/lancement';
import { fenetreDIncantation } from './fenetreDIncantation';
import { jetsEnVue } from './jetsEnVue';
import { refusDeLaValidation } from './validationDeFenetre';
import { PASSE } from './laissezPasser.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import {
  invocationsEnScene,
  jouerLesAppelsEnAttente,
  tenirLaZone,
} from './summonFlow';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { purgeClockEffects } from './entretien/horloge';
import { gestesDeLObjet } from './gestesDeLObjet';
import { fermeturesDuFlux } from './verbesOuverts';
import { spellOps } from '../engine/flowCore';
import { effectiveTalents } from '../engine/talentEffects';
import { daysPerYear, MINUTES_PER_DAY } from '../engine/clock';
import { hebergerLePnjGarde } from './combatPlacement';
import { libererLesPnjsHeberges } from './cascade';
import { runCombatFlow } from './combat/triggeredTest';
import type { Possession } from '../engine/possession';
import { campOf } from '../engine/relations';
import { gestesDesEffets } from '../engine/gesteOffert';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Combatant } from '../engine/types';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { expositionsDues } from './corruptionFlow';
import { incantationEnCours } from './etapeDIncantation';

const RITUEL = 'impregner-un-baton';
const ACTIVITE = 'accomplir-un-rituel';
const REGLE = 'magie-vdm-incantation';
const NI_PLEIN = 35;
const NI_ACTIVITE = 18;
/** Un d100 réussi, sans double, et le DR qu'il donne à la Focalisation du lanceur. */
const REUSSI = 5;
const DR = 7;
/** Les Rounds de Focalisation qui atteignent chaque NI. */
const ROUNDS_ACTIVITE = Math.ceil(NI_ACTIVITE / DR);
const ROUNDS_PLEINS = Math.ceil(NI_PLEIN / DR);
const MANQUE = 97;

/** Un sorcier des Domaines `domaines`, le Rituel appris et son composant porté, au groupe d'un banc aux dés posés. */
function ouvrir(o: { vdm?: boolean; interlude?: boolean; domaines?: string[]; sorts?: string[]; objets?: string[] } = {}): { banc: Banc; id: string } {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Mage', seed: 1 });
  h.characteristics = { ...h.characteristics, intelligence: 60, 'force-mentale': 60 };
  h.skills = [
    ...h.skills.filter((s) => s.id !== 'focalisation' && s.id !== 'langue'),
    ...(o.domaines ?? ['feu']).map((spec) => ({ id: 'focalisation', spec, characteristic: 'force-mentale' as const, advances: 35 })),
    { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 },
  ];
  h.talents = [...h.talents, ...(o.domaines ?? ['feu']).map((spec) => ({ talentId: 'magie-des-arcanes', spec, times: 1 }))];
  h.spells = o.sorts ?? [RITUEL];
  h.items = [...h.items ?? [], ...(o.objets ?? ['baton-de-combat']).map((x) => ({ ...garanti(itemFromTrappingById(x, idsDeTest), x, 'objet'), ...(x === 'grimoire' ? { sortsEcrits: [RITUEL] } : {}) }))];
  const banc = ouvrirLeBanc({ graine: 13, desFixes: true, etat: { party: [h] } });
  reglerLaPartie(REGLE, o.vdm === true);
  banc.actions.lancerLaScene(testScene());
  naitreDOffice(banc.getState);
  if (o.interlude !== false) {
    banc.actions.ouvrirLInterlude(3);
    draineCascade(banc.getState, 200, poseSansEffet);
  }
  banc.setState((s) => ({ party: s.party.map((c) => ({ ...c, fortune: 2, resolve: 1 })) }));
  return { banc, id: h.id };
}

const heros = (b: Banc) => b.getState().party[0]!;
const objets = (b: Banc, id: string) => heros(b).items!.filter((i) => i.trappingId === id);
const etape = (b: Banc): CascadeStep | undefined => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
const activites = (b: Banc) => b.getState().interlude!.perHero[heros(b).id]!.left;
const rituelAuJournal = (b: Banc) => b.getState().journal.filter((e) => e.sorte === 'incantation' && e.issue.genre === 'rituelEchoue').length;

/** Joue l'étape courante : `choix` si elle est à choix, le d100 `de` si elle est un jet. */
const jouer = (b: Banc, choix?: string, de = REUSSI) => avanceEtapeCascade(b.getState, (e) => (e.target != null ? de : undefined), () => choix);
const surLeTour = (b: Banc) => expect(etape(b)?.kind).toBe('tourDuRituel');

/** Paie le sacrifice en Chance : la boucle s'ouvre. */
const payer = (b: Banc, choix = 'chance') => { expect(etape(b)?.kind).toBe('choixDeclenche'); jouer(b, choix); };
/** Focalise un Round au d100 `de`, jusqu'au tour suivant. */
const focaliser = (b: Banc, de = REUSSI) => { surLeTour(b); jouer(b, 'focaliser'); expect(etape(b)?.kind).toBe('focalisation'); jouer(b, undefined, de); };
const focaliserN = (b: Banc, rounds: number) => { for (let i = 0; i < rounds; i++) focaliser(b); };
/** Incante au d100 `de`, puis draine ce que l'Incantation ouvre. */
const incanter = (b: Banc, de = REUSSI, sort = RITUEL) => {
  surLeTour(b);
  jouer(b, 'incanter');
  expect(incantationEnCours(b.getState())?.spellId).toBe(sort);
  jeterLIncantation(b.getState());
  b.actions.jetImposerLeResultat('cascade', de, idDeLIncantation(b.getState()));
  b.actions.jetValider('cascade');
};

/** Ce qui met le lanceur hors d'état, et le motif dont l'interlude lui refuse alors l'Activité. */
const HORS_D_ETAT: [string, (b: Banc) => void, string][] = [
  ['Inconscient', (b) => { poserLEtat(heros(b), COND.inconscient, 1, b.getState().catalogue, { auteur: null }); }, 'unableToAct'],
  ['mort', (b) => { heros(b).dead = true; }, 'choixFerme'],
];

/** Focalise un Round en Critique, l'Incantation Imparfaite de ce Round tirée à « Propos ésotériques » : l'Incantation est
 *  bloquée 1d10 Rounds. LDB 46 l.54-55, l.136 */
const focaliserEnPerdantLesMots = (b: Banc, mineure: number, majeure: number) => {
  focaliser(b, 11);
  const tables: string[] = [];
  while (etape(b) && etape(b)!.kind !== 'tourDuRituel') {
    const { kind } = etape(b)!;
    const de = kind !== 'tableDIncantationImparfaite' ? undefined : tables.includes(kind) ? majeure : mineure;
    tables.push(kind);
    avanceEtapeCascade(b.getState, () => de);
  }
  surLeTour(b);
  return tables;
};
const offre = (b: Banc, cle: string) => etape(b)!.options!.find((x) => x.key === cle)!;

describe.each([false, true])('Imprégner un bâton en Activité, sous `magie-vdm-incantation` à %s (VDM 02 l.608-614, l.777)', (vdm) => {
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

  it('manque son Incantation : ses composants sont perdus, sa réserve vidée, rien n’est reçu (VDM 02 l.614)', () => {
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

  it('réussit son Test d’Incantation sans le NI : le Rituel échoue comme un autre (VDM 02 l.391)', () => {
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

describe('Le tour du Rituel lit l’état d’après ce qui le précède (VDM 02 l.129-141, l.391)', () => {
  const commencer = (o: Parameters<typeof ouvrir>[0] = {}) => {
    const ouvert = ouvrir(o);
    pratiquer(ouvert.banc.getState, ouvert.id, ACTIVITE, { spellId: RITUEL });
    payer(ouvert.banc);
    return ouvert;
  };

  it.each([[false, 33], [true, 28]])('sous la règle à %s, il s’ouvre après toutes les tables de l’Imparfaite, « Incanter » fermé par celle-ci, puis rouvert quand ses Rounds sont passés', (vdm, majeure) => {
    const { banc } = commencer({ vdm });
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

  it('une Imparfaite à deux lancers ne le rouvre qu’après le second (LDB 46 l.54)', () => {
    const { banc } = commencer();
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
    heros(banc).items = heros(banc).items!.filter((i) => i.trappingId !== 'grimoire');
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
    const { banc } = commencer();
    focaliserN(banc, ROUNDS_ACTIVITE);
    incanter(banc, MANQUE);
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

describe('La boucle du Rituel (VDM 02 l.129-141, l.361-393)', () => {
  const commencer = (o: Parameters<typeof ouvrir>[0] = {}) => {
    const ouvert = ouvrir(o);
    pratiquer(ouvert.banc.getState, ouvert.id, ACTIVITE, { spellId: RITUEL });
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
    const { banc } = commencer();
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

  it.each([[ROUNDS_ACTIVITE - 1, false], [ROUNDS_ACTIVITE, true]])('manquer l’Incantation après %i Rounds de Focalisation est une Incantation imparfaite : %s, la réserve aboutie se jugeant à la moitié du NI (LDB 46 l.132)', (rounds, imparfaite) => {
    const { banc } = commencer();
    payer(banc);
    focaliserN(banc, rounds);
    incanter(banc, MANQUE);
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

  it('un lanceur à plusieurs Domaines choisit celui du bâton, son premier présélectionné (VDM 12 l.48)', () => {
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

describe('Le Rituel lu d’un grimoire (LDB 47 l.21 ; VDM 12 l.644-645)', () => {
  it('s’offre à l’Activité sans être appris, au NI quadruplé puis réduit de moitié', () => {
    const { banc, id } = ouvrir({ sorts: [], objets: ['baton-de-combat', 'grimoire'] });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
    payer(banc);
    jouer(banc, 'focaliser');
    expect(etape(banc)?.extendedDrTarget).toBe((NI_PLEIN * 4) / 2);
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

const PIERRE = 'creer-une-pierre-de-pouvoir';
const JONCTION = { phenomena: [{ id: 'jonction-tellurique' }] };
const sortDe = (b: Banc, id: string) => garanti(entreeDe('spells', id, b.getState().catalogue), id, 'Rituel');
/** Le groupe reçoit `n` membres doués de Seconde vue. */
const avecApprentis = (b: Banc, n: number) => b.setState((s) => ({ party: [...s.party, ...Array.from({ length: n }, (_, i) => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `Apprenti ${i}`, seed: 2 + i });
  return { ...h, talents: [...h.talents, { talentId: 'seconde-vue', times: 1 }] };
})] }));
const relire = (b: Banc): Banc => {
  const lue = lireSave(exporterLaSauvegarde(snapshotSave(b.getState(), '2026-12-22T00:00:00Z')), null, b.getState().catalogue);
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  return ouvrirLeBanc({ graine: 13, desFixes: true, etat: chargerLaSave(lue, b.getState().catalogue).etat });
};

describe('Créer une pierre de pouvoir (VDM 02 l.535-547, l.769-777)', () => {
  it.each([[['feu'], undefined, 'rubis-igne'], [['feu', 'mort'], 'mort', 'mortegemme']] as const)('en Activité, un sorcier de %j l’accomplit seul à une Jonction, au quart du NI, et reçoit la pierre de son Domaine', (domaines, choisi, pierre) => {
    const { banc, id } = ouvrir({ sorts: [PIERRE], domaines: [...domaines] });
    const avant = [activites(banc), banc.getState().gameTime];
    pratiquer(banc.getState, id, ACTIVITE, { spellId: PIERRE });
    if (choisi) { expect(etape(banc)).toMatchObject({ kind: 'domaineDuRituel', label: 'Créer une pierre de pouvoir (NI 16) : Domaine' }); jouer(banc, choisi); }
    expect([etape(banc)?.kind, etape(banc)?.label]).toEqual(['tourDuRituel', 'Créer une pierre de pouvoir, Jonction tellurique : 0 DR focalisés pour un NI de 16']);
    expect([activites(banc), banc.getState().gameTime]).toEqual([avant[0]! - 1, avant[1]]);
    focaliserN(banc, 3);
    incanter(banc, REUSSI, PIERRE);
    draineCascade(banc.getState);
    expect(heros(banc).items!.flatMap((i) => (['saphir-veritable', 'mortegemme', 'ambrespectre', 'luminante', 'rubis-igne', 'pierre-d-or', 'cristal-de-brume', 'vitaellum'].includes(i.trappingId!) ? [i.trappingId] : []))).toEqual([pierre]);
  });

  /** Le même, dans une scène d'état magique `magie`, entouré de `apprentis`. */
  const enScene = (apprentis: number, magie?: object) => {
    const ouvert = ouvrir({ sorts: [PIERRE], interlude: false });
    reglerLaPartie('magie-vdm-environnementale', false);
    if (magie) ouvert.banc.setState((s) => ({ scene: { ...s.scene!, magie } }) as never);
    avecApprentis(ouvert.banc, apprentis);
    return ouvert;
  };
  const motif = (b: Banc, id: string) => { b.setState({ refus: null }); b.actions.focaliserLeSort(id, PIERRE); return b.getState().refus?.raison.motif; };

  it.each([[0, 'conditionDeLancement'], [1, 'conditionDeLancement'], [2, undefined]])('hors Activité, avec %i apprentis : %s', (n, attendu) => {
    const { banc, id } = enScene(n);
    heros(banc).talents = [...heros(banc).talents, { talentId: 'seconde-vue', times: 1 }];
    expect(motif(banc, id)).toBe(attendu);
  });

  it('pendant un interlude, hors de l’Activité, les apprentis restent dus', () => {
    const { banc, id } = ouvrir({ sorts: [PIERRE] });
    expect(banc.getState().interlude).not.toBeNull();
    expect(motif(banc, id)).toBe('conditionDeLancement');
    pratiquer(banc.getState, id, ACTIVITE, { spellId: PIERRE });
    expect(etape(banc)?.kind).toBe('tourDuRituel');
  });

  it('un apprenti hors d’état ne compte pas', () => {
    const { banc, id } = enScene(2);
    poserLEtat(banc.getState().party[1]!, COND.inconscient, 1, banc.getState().catalogue, { auteur: null });
    expect(motif(banc, id)).toBe('conditionDeLancement');
  });

  it.each([[undefined, 64], [JONCTION, 32]])('hors Activité, 1d10 heures passent avant le premier tour, au NI du lieu, la règle environnementale éteinte', (magie, ni) => {
    const { banc, id } = enScene(2, magie);
    const avant = banc.getState().gameTime;
    expect(motif(banc, id)).toBeUndefined();
    expect(etape(banc)).toMatchObject({ kind: 'preparationDuRituel', actorId: id });
    avanceEtapeCascade(banc.getState, () => 7);
    expect(banc.getState().gameTime - avant).toBe(7 * 60);
    expect(etape(banc)?.label).toBe(`Créer une pierre de pouvoir : 0 DR focalisés pour un NI de ${ni}`);
  });

  it.each(['preparationDuRituel', 'tourDuRituel'])('quitter la scène à l’étape %s le fait échouer ; la save ne le fait pas', (genre) => {
    const ouvert = enScene(2);
    const autre = { ...testScene(), id: 'ailleurs' };
    const ici = { ...testScene(), id: 'ici' };
    ouvert.banc.getState().chargerLeProjet({ scenes: [ici, autre], entryId: 'ici', projet: null } as never);
    draineCascade(ouvert.banc.getState);
    expect(motif(ouvert.banc, ouvert.id)).toBeUndefined();
    if (genre === 'tourDuRituel') avanceEtapeCascade(ouvert.banc.getState, () => 1);
    const banc = relire(ouvert.banc);
    expect(etape(banc)?.kind).toBe(genre);
    banc.getState().quitterLaScene('ailleurs');
    expect(banc.getState().scene?.id).toBe('ailleurs');
    draineCascade(banc.getState, 200, () => 1, () => 'focaliser');
    expect([etape(banc), rituelAuJournal(banc), heros(banc).focus]).toEqual([undefined, 1, undefined]);
  });

  it('un lanceur qui n’a plus le Talent d’un Domaine du Rituel appris ne l’accomplit plus (VDM 02 l.381)', () => {
    const { banc, id } = enScene(2);
    heros(banc).talents = heros(banc).talents.map((x) => (x.talentId === 'magie-des-arcanes' ? { ...x, spec: 'dhar' } : x));
    expect(motif(banc, id)).toBe('rituelHorsDomaine');
    const { catalogue, forgerUnId } = banc.getState();
    applyOps(heros(banc), [{ op: 'sortOuvert', spell: { id: PIERRE }, duree: { scale: 'rounds', left: 3 } } as never], { catalogue, auteurId: null, idNeuf: forgerUnId, label: 'Sort ouvert' });
    expect(motif(banc, id), 'un effet qui ouvre le Rituel tient lieu de Talent').not.toBe('rituelHorsDomaine');
  });

  it('Lier un esprit à une pierre de pouvoir est aussi réduit de moitié à une Jonction (VDM 02 l.738)', () => {
    const ni = (magie?: object) => { const { banc } = enScene(0, magie); const s = banc.getState(); const sort = sortDe(banc, 'lier-un-esprit-a-une-pierre-de-pouvoir'); return niSansFocalisation(sort, heros(banc), {}, s.catalogue, niModsDuRituel(s, heros(banc), sort)); };
    expect([ni(), ni(JONCTION), ni({ phenomena: [{ id: 'portail-magique' }] }), ni({ phenomena: [{ id: 'cercle-d-oghams' }] })]).toEqual([32, 16, 16, 32]);
  });
});

describe('Le lieu qu’un Rituel exige (VDM 02 l.440, l.647, l.775)', () => {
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

/** Un lanceur de `sort`, ses Domaines et Compétences ouverts, dans une scène hors interlude. */
const lanceurDe = (sort: string, competences: [string, string][] = [], items: string[] = []) => {
  const ouvert = ouvrir({ sorts: [sort], interlude: false, objets: items });
  const domaine = sortDe(ouvert.banc, sort).ritual!.domains![0] ?? 'feu';
  heros(ouvert.banc).talents.push({ talentId: 'magie-des-arcanes', spec: domaine, times: 1 });
  heros(ouvert.banc).skills.push({ id: 'focalisation', spec: domaine, characteristic: 'force-mentale', advances: 35 }, ...competences.map(([id, spec]) => ({ id, spec, characteristic: 'intelligence' as const, advances: 30 })));
  return ouvert;
};
const refus = (b: Banc, sort: string) => refusDuRituel(b.getState(), heros(b), sortDe(b, sort))?.motif;

/** Une scène où se tiennent les créatures `presentes`, à la distance dite. */
const avecPresents = (b: Banc, ...presentes: [string, number][]) => {
  const scene = testScene();
  const depart = scene.entities.find((e) => e.kind === 'heroStart')!, { x, y } = depart.pos;
  b.actions.lancerLaScene({ ...scene, entities: [depart, ...presentes.map(([id, d], i) => ({ id: `${id}-${i}`, kind: 'personnage', creature: { id }, label: id, pos: { x: x + d, y } }))] } as never);
  draineCascade(b.getState);
};

/** Un tombeau à l'est du groupe, derrière un mur percé d'une porte ouverte devant lui et d'une autre au nord-est, où se tiennent `presentes`, chacune à
 *  sa case. */
const devantLeTombeau = (b: Banc, ...presentes: [string, number, number][]) => {
  const scene = testScene(), { w, h } = scene.dimensions;
  const depart = scene.entities.find((e) => e.kind === 'heroStart')!;
  const piece = (id: string, x: number, largeur: number) => ({ id, label: id, presentation: 'interior', area: { kind: 'rect', x, y: 0, w: largeur, h } });
  b.actions.lancerLaScene({
    ...scene, encounters: [], effectZones: [piece('salle', 0, 8), piece('tombeau', 8, w - 8)],
    walls: Array.from({ length: h }, (_, y) => ({ x: 7, y, side: 'E', ...(y === 10 || y === 8 ? { door: true, closed: false } : {}) })),
    entities: [depart, ...presentes.map(([id, x, y], i) => ({ id: `${id}-${i}`, kind: 'personnage', creature: { id }, label: id, pos: { x, y } }))],
  } as never);
  draineCascade(b.getState);
};

describe('L’objet que vise un Rituel (VDM 02 l.734-744)', () => {
  const LIER = 'lier-un-esprit-a-une-pierre-de-pouvoir';
  const rubis = (b: Banc) => heros(b).items!.filter((i) => i.trappingId === 'rubis-igne');
  /** Un esprit semblable à un élémentaire mineur, devant le lanceur. */
  const unEsprit = (b: Banc) => avecPresents(b, ['elementaire-petite', 1]);
  const receptacle = (b: Banc, uid: string) => applyOps(heros(b), [{ op: 'poserLEtatDeLObjet', etat: { id: 'receptacle' } }], { catalogue: b.getState().catalogue, auteurId: null, idNeuf: b.getState().forgerUnId, label: 'Réceptacle', objet: uid });

  it('se refuse sans réceptacle ; deux se choisissent avant le premier tour, et l’esprit habite le seul choisi', () => {
    const { banc, id } = lanceurDe(LIER, [], ['rubis-igne', 'rubis-igne', 'rubis-igne']);
    heros(banc).skills.find((k) => k.id === 'focalisation')!.advances = 200;
    unEsprit(banc);
    expect(refus(banc, LIER)).toBe('sansObjetVise');
    const [, premier, second] = rubis(banc).map((i) => i.uid);
    receptacle(banc, premier!);
    receptacle(banc, second!);
    banc.actions.focaliserLeSort(id, LIER);
    expect([etape(banc)?.kind, etape(banc)?.options?.map((o) => o.key)]).toEqual(['objetDuRituel', [premier, second, 'renoncer']]);
    jouer(banc, second);
    while (etape(banc)!.defaultChoice === 'focaliser') focaliser(banc);
    incanter(banc, REUSSI, LIER);
    draineCascade(banc.getState);
    expect(rubis(banc).map((i) => i.etat)).toEqual([undefined, { id: 'receptacle' }, { id: 'habite', esprit: 'elementaire-petite' }]);
    expect(banc.getState().scene!.entities.filter((e) => e.kind === 'personnage' && !banc.getState().fichesDesPnj.some((f) => f.fiche.id === e.id && f.fiche.dead)), 'l’esprit a quitté la scène').toEqual([]);
  });

  it('le réceptacle perdu en cours de Rituel le fait échouer', () => {
    const { banc, id } = lanceurDe(LIER, [], ['rubis-igne']);
    unEsprit(banc);
    receptacle(banc, rubis(banc)[0]!.uid);
    banc.actions.focaliserLeSort(id, LIER);
    surLeTour(banc);
    heros(banc).items = heros(banc).items!.filter((i) => i.trappingId !== 'rubis-igne');
    jouer(banc, 'focaliser');
    expect([etape(banc), rituelAuJournal(banc)]).toEqual([undefined, 1]);
  });
});

describe('Art de la malédiction, Lever une malédiction (VDM 02 l.390-410, l.696-714)', () => {
  const ART = 'art-de-la-malediction', LEVER = 'lever-une-malediction', DECRYPTER = 'decrypter-une-malediction';
  const objet = (b: Banc, id: string) => heros(b).items!.find((i) => i.trappingId === id)!;
  const ids = (b: Banc, id: string) => objet(b, id).qualities.map((q) => q.id);
  const focaliserTout = (b: Banc, de = REUSSI) => { while (etape(b)?.defaultChoice === 'focaliser') { jouer(b, 'focaliser'); while (etape(b) && etape(b)!.kind !== 'tourDuRituel') jouer(b, undefined, etape(b)!.kind === 'focalisation' ? REUSSI : de); } };
  const maitre = (sort: string, items: string[]) => {
    const ouvert = lanceurDe(sort, [], items);
    heros(ouvert.banc).skills.find((k) => k.id === 'focalisation')!.advances = 200;
    return ouvert;
  };

  it('le joueur désigne l’objet, donne une Blessure à jamais, puis choisit un Bienfait et un Méfait qui vont à l’objet', () => {
    const { banc, id } = maitre(ART, ['epee', 'corde']);
    const { max } = heros(banc).wounds;
    banc.actions.focaliserLeSort(id, ART);
    expect(etape(banc)?.kind).toBe('objetDuRituel');
    jouer(banc, objet(banc, 'epee').uid);
    expect(heros(banc).wounds.max).toBe(max - 1);
    while (etape(banc)!.kind !== 'tourDuRituel') jouer(banc);
    expect(expositionsDues(banc.getState())).toEqual([{ heroId: id, niveau: 'moderee' }]);
    focaliserTout(banc);
    incanter(banc, REUSSI, ART);
    const offerts: string[][] = [];
    const prendre = ['tranchant-maudit', 'chance-volee'];
    for (let i = 0; i < 50 && etape(banc); i++) {
      const cles = etape(banc)!.options?.map((o) => o.key) ?? [];
      const voulu = prendre.find((k) => cles.includes(k));
      if (voulu) offerts.push(cles);
      jouer(banc, voulu);
    }
    expect(offerts).toHaveLength(2);
    expect(offerts[0]).not.toContain('mailles-usurpees');
    expect(offerts[1]).not.toContain('bravoure-usurpee');
    expect(ids(banc, 'epee')).toEqual(['maudit', 'tranchant-maudit', 'chance-volee']);
    expect(ids(banc, 'corde')).toEqual([]);
  });

  it('échoué, il détruit l’objet (l.408), pas les autres', () => {
    const { banc, id } = maitre(ART, ['epee', 'corde']);
    banc.actions.focaliserLeSort(id, ART);
    jouer(banc, objet(banc, 'epee').uid);
    while (etape(banc)!.kind !== 'tourDuRituel') jouer(banc);
    jouer(banc, 'renoncer');
    draineCascade(banc.getState);
    expect([rituelAuJournal(banc), !objet(banc, 'epee') || !!objet(banc, 'epee').destroyed, !!objet(banc, 'corde').destroyed]).toEqual([1, true, false]);
  });

  /** Lance « Décrypter une malédiction » sur l'objet `cible` du lanceur. */
  const decrypter = (b: Banc, id: string, cible: string, de = REUSSI) => {
    b.actions.incanterLeSort(id, DECRYPTER, id);
    jeterLIncantation(b.getState());
    b.actions.jetImposerLeResultat('cascade', de, idDeLIncantation(b.getState()));
    b.actions.jetValider('cascade');
    expect(etape(b)?.kind).toBe('objetDuSort');
    jouer(b, objet(b, cible).uid);
    draineCascade(b.getState);
  };

  it('ne se lève que d’un objet que « Décrypter une malédiction » a révélé maudit (l.708), et l’arme reste Magique', () => {
    const { banc, id } = maitre(LEVER, ['epee-de-retenue', 'dague-voleuse-de-chance']);
    heros(banc).spells!.push(DECRYPTER);
    expect(refus(banc, LEVER), 'su maudit autrement ne suffit pas').toBe('sansObjetVise');
    decrypter(banc, id, 'epee-de-retenue');
    expect(objet(banc, 'epee-de-retenue').effetsDurables).toEqual(['malediction-decryptee']);
    expect(refus(banc, LEVER)).toBeUndefined();
    banc.actions.focaliserLeSort(id, LEVER);
    surLeTour(banc);
    focaliserTout(banc);
    incanter(banc, REUSSI, LEVER);
    draineCascade(banc.getState);
    expect([ids(banc, 'epee-de-retenue'), objet(banc, 'epee-de-retenue').effetsDurables]).toEqual([['magique'], undefined]);
    expect(ids(banc, 'dague-voleuse-de-chance')).toContain('maudit');
    expect(refus(banc, LEVER)).toBe('sansObjetVise');
  });

  it('un objet sain décrypté ne porte aucune trace', () => {
    const { banc, id } = maitre(LEVER, ['epee']);
    heros(banc).spells!.push(DECRYPTER);
    decrypter(banc, id, 'epee');
    expect(objet(banc, 'epee').effetsDurables).toBeUndefined();
  });

  it('chaque Round demande un Test de Calme ; manqué, il expose à la Corruption ; l’échec laisse l’objet maudit', () => {
    const { banc, id } = maitre(LEVER, ['epee-de-retenue']);
    objet(banc, 'epee-de-retenue').effetsDurables = ['malediction-decryptee'];
    banc.actions.focaliserLeSort(id, LEVER);
    jouer(banc, 'focaliser');
    while (etape(banc)!.kind !== 'tourDuRituel') jouer(banc, undefined, etape(banc)!.kind === 'focalisation' ? REUSSI : MANQUE);
    expect(expositionsDues(banc.getState())).toEqual([{ heroId: id, niveau: 'moderee' }]);
    jouer(banc, 'renoncer');
    draineCascade(banc.getState);
    expect([rituelAuJournal(banc), ids(banc, 'epee-de-retenue').includes('maudit'), !!objet(banc, 'epee-de-retenue').destroyed]).toEqual([1, true, false]);
  });
});

describe('La créature d’un Rituel et ce qui le précède (VDM 02 l.565-638, l.716-732)', () => {
  const BETE = 'lier-une-bete-monstrueuse';
  const cles = (b: Banc) => etape(b)?.options?.map((o) => [o.key, o.detail, o.refus?.motif]);

  it('une bête se prend à (Force Mentale) mètres, au NI de ses Blessures, contre une pièce de son espèce', () => {
    const { banc, id } = lanceurDe(BETE);
    heros(banc).characteristics['force-mentale'] = 8;
    avecPresents(banc, ['griffon', 2], ['manticore', 3], ['griffon', 7]);
    expect(refus(banc, BETE)).toBe('paiementEnObjetsRefuse');
    heros(banc).items!.push({ ...garanti(itemFromTrappingById('pieces-de-creature', idsDeTest), 'pieces-de-creature', 'objet'), spec: 'griffon' });
    banc.actions.focaliserLeSort(id, BETE);
    expect(cles(banc)).toEqual([['griffon-0', 'NI 76', undefined], ['manticore-1', expect.stringMatching(/^NI \d+$/), 'paiementEnObjetsRefuse'], ['renoncer', undefined, undefined]]);
    jouer(banc, 'griffon-0');
    expect([etape(banc)?.label, objets(banc, 'pieces-de-creature')]).toEqual(['Lier une bête monstrueuse : 0 DR focalisés pour un NI de 76', []]);
  });

});

describe('Les Tests préalables de « Graver une pierre d’ogham » (VDM 02 l.586-600)', () => {
  const OGHAM = 'graver-une-pierre-d-ogham';
  const graveur = () => {
    const ouvert = lanceurDe(OGHAM, [['art', 'gravure']], ['bloc-de-granite']);
    heros(ouvert.banc).talents.push({ talentId: 'lire-ecrire', times: 1 });
    ouvert.banc.actions.focaliserLeSort(ouvert.id, OGHAM);
    return ouvert.banc;
  };

  it('Langue (Magick) puis Art (Gravure) réussis, le premier tour s’ouvre', () => {
    const banc = graveur();
    expect(testEtendu(banc.getState())?.teste).toMatchObject({ skill: { id: 'langue', spec: 'magick' } });
    jouerLeRound(banc, 1);
    expect(testEtendu(banc.getState())?.teste).toMatchObject({ skill: { id: 'art', spec: 'gravure' } });
    jouerLeRound(banc, 0);
    surLeTour(banc);
  });

  it('un seul manqué, même de peu, et le Rituel n’a pas lieu, sans conséquence', () => {
    const banc = graveur();
    poserLeDR(banc, 0, { reussi: false });
    banc.actions.jetValider('cascade');
    draineCascade(banc.getState);
    expect([etape(banc), rituelAuJournal(banc), objets(banc, 'bloc-de-granite')]).toEqual([undefined, 0, []]);
    expect(banc.getState().journal).toContainEqual(expect.objectContaining({ sorte: 'refus', raison: expect.objectContaining({ motif: 'rituelPrealableManque' }) }));
  });

  it('sa fenêtre fermée sans dé, le Rituel finit, et le journal le dit', () => {
    const banc = graveur();
    banc.actions.jetAnnuler('cascade');
    draineCascade(banc.getState);
    expect([etape(banc), rituelAuJournal(banc)]).toEqual([undefined, 0]);
    expect(banc.getState().journal).toContainEqual(expect.objectContaining({ sorte: 'refus', raison: expect.objectContaining({ motif: 'rituelPrealableManque' }) }));
  });

  it('exige Lire/Écrire et le bloc de granite', () => {
    const { banc } = lanceurDe(OGHAM, [['art', 'gravure']], []);
    expect(refus(banc, OGHAM)).toBe('conditionDeLancement');
    heros(banc).talents.push({ talentId: 'lire-ecrire', times: 1 });
    expect(refus(banc, OGHAM)).toBe('paiementEnObjetsRefuse');
  });
});

const invoquees = (b: Banc) => [...(b.getState().battle?.combatants ?? []).filter((c) => c.summon), ...b.getState().fichesDesPnj.map((f) => f.fiche).filter((c) => c.summon && !b.getState().battle?.combatants.some((x) => x.id === c.id))];
/** Mène le Rituel ouvert jusqu'à l'Incantation, au d100 `resiste` de chaque épreuve du Round. */
const mener = (b: Banc, resiste = REUSSI) => {
  for (let n = 0; n < 60 && etape(b); n++) {
    const e = etape(b)!;
    if (e.kind !== 'tourDuRituel') { jouer(b, undefined, e.kind === 'focalisation' ? REUSSI : resiste); continue; }
    if (!e.options!.find((x) => x.key === 'incanter')?.refus && (heros(b).focus?.dr ?? 0) >= niDuTour(b)) return;
    jouer(b, 'focaliser');
  }
};
const quitterLeCombat = (b: Banc) => { b.actions.fenetreFermer('victoire'); draineCascade(b.getState); };
const niDuTour = (b: Banc) => Number(/NI (?:de )?(\d+)/.exec(String(etape(b)!.label))![1]);
/** Draine, le Test opposé de contrôle au d100 `invocateur` contre `creature`. */
const drainer = (b: Banc, invocateur: number, creature: number) => draineCascade(b.getState, 60, (e) => (e.target == null ? undefined : e.actorId === heros(b).id ? invocateur : creature));

describe('Les élémentaires incarnés (VDM 02 l.638-694)', () => {
  const MORT = 'invocation-de-l-elementaire-incarne-de-la-mort', JACK = 'invocation-de-jack-des-cendres', BETE = 'invocation-du-predateur-sanglant';
  const COMPOSANT: Record<string, string> = { [MORT]: 'sablier-de-poudre-d-os', [JACK]: 'bois-de-bucher', [BETE]: 'totem-sanglant' };
  const DOMAINE: Record<string, string> = { [MORT]: 'mort', [JACK]: 'feu', [BETE]: 'bete' };
  const SATURE = { saturationLevelId: 'extreme' };
  const EXPLOIT = { 'force-mentale': 95, intelligence: 95 };
  const preparer = (sort: string, o: { interlude?: boolean; magie?: object } = {}) => {
    const ouvert = ouvrir({ sorts: [sort], domaines: [DOMAINE[sort]!], objets: [COMPOSANT[sort]!], interlude: o.interlude ?? false });
    const { banc } = ouvert;
    reglerLaPartie('magie-vdm-environnementale', false);
    banc.setState((s) => ({ scene: { ...s.scene!, magie: o.magie ?? SATURE }, party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, ...EXPLOIT }, wounds: { ...c.wounds, max: 40, current: 40 } })) }) as never);
    return ouvert;
  };

  it.each([MORT, JACK, BETE])('%s : hors combat, elle arrive, se plie au Test opposé, suit le lanceur, vit ses jours, doublés en Saturation Extrême', (sort) => {
    const { banc, id } = preparer(sort);
    banc.actions.focaliserLeSort(id, sort);
    expect(objets(banc, COMPOSANT[sort]!)).toEqual([]);
    mener(banc);
    const debut = banc.getState().gameTime;
    incanter(banc, REUSSI, sort);
    drainer(banc, 1, 99);
    const [creature] = invoquees(banc);
    expect(creature?.summon).toMatchObject({ byId: id, spellId: sort });
    expect([banc.getState().battle?.over, creature!.activeEffects?.some((e) => e.allegeance)]).toEqual(['victoire', true]);
    const fin = creature!.summon!.expiresAtTime!;
    expect(fin - debut).toBe(9 * 1440);
    quitterLeCombat(banc);
    expect([invoquees(banc).map((c) => [c.id, campOf(c)]), banc.getState().scene!.entities.some((e) => e.id === creature!.id)]).toEqual([[[creature!.id, 'groupe']], true]);

    banc.actions.avancerLeTemps(600);
    drainer(banc, 1, 99);
    expect(invoquees(banc)[0]!.summon!.expiresAtTime).toBe(fin + 300);
    expect(invoquees(banc)[0]!.activeEffects!.find((e) => e.allegeance)!.duration).toMatchObject({ until: fin + 300 });
    banc.setState((s) => ({ scene: { ...s.scene!, magie: {} } }) as never);
    banc.actions.avancerLeTemps(600);
    drainer(banc, 1, 99);
    expect(invoquees(banc)[0]!.summon!.expiresAtTime).toBe(fin + 300);

    const [conge] = gestesDesEffets(heros(banc));
    expect(conge!.effet.label).toBe(dataLabel(sortDe(banc, sort).label));
    banc.actions.jouerLeGesteOffert(id, conge!.id);
    draineCascade(banc.getState);
    expect([invoquees(banc), gestesDesEffets(heros(banc)), banc.getState().scene!.entities.some((e) => e.id === creature!.id)]).toEqual([[], [], false]);
  });

  it('incontrôlée, elle reste hostile, sans congé, et doit attaquer la créature la plus proche', () => {
    const { banc, id } = preparer(MORT);
    banc.actions.focaliserLeSort(id, MORT);
    mener(banc);
    banc.setState((s) => ({ party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, 'force-mentale': 10 } })) }));
    imposerLesD100(...Array.from({ length: 12 }, () => 50));
    incanter(banc, REUSSI, MORT);
    const [creature] = invoquees(banc);
    expect([campOf(creature!), gestesDesEffets(heros(banc)), JSON.stringify(creature!.activeEffects)]).toEqual(['hostile', [], expect.stringContaining('"parmi":"tous"')]);
  });

  const ECHECS: [string, (c: Combatant) => unknown, unknown][] = [
    [MORT, (c) => [c.wounds.max - c.wounds.current, stacks(c, COND.aTerre)], [9, 1]],
    [JACK, (c) => stacks(c, COND.enFlammes), 4],
    [BETE, (c) => c.wounds.max - c.wounds.current, 12 - 3],
  ];
  it.each(ECHECS)('%s : l’échec atteint le lanceur, ses compagnons et les personnes à portée, elles seules', (sort, lu, attendu) => {
    const { banc, id } = preparer(sort);
    const compagnon = { ...structuredClone(heros(banc)), id: 'compagnon', focus: undefined, items: [], talents: [], spells: [], characteristics: { ...heros(banc).characteristics, endurance: 30 } } as Combatant;
    const { partyPos, scene } = banc.getState();
    const pnj = (nom: string, dx: number) => ({ id: nom, kind: 'personnage', creature: { id: 'loup' }, pos: { x: partyPos.x + dx, y: partyPos.y } });
    banc.setState((s) => ({ party: [{ ...s.party[0]!, characteristics: { ...s.party[0]!.characteristics, endurance: 30 } }, compagnon], scene: { ...scene!, entities: [...scene!.entities, pnj('pres', 1), pnj('loin', 40)] } }) as never);
    banc.actions.focaliserLeSort(id, sort);
    jouer(banc, 'renoncer');
    draineCascade(banc.getState, 40, () => 99);
    expect(banc.getState().party.map(lu)).toEqual([attendu, attendu]);
    const fiche = (nom: string) => banc.getState().fichesDesPnj.find((f) => f.fiche.id === nom)?.fiche;
    expect([!!fiche('pres') || !banc.getState().scene!.entities.some((e) => e.id === 'pres'), fiche('loin')]).toEqual([true, undefined]);
  });

  it('en Activité, l’échec n’atteint que le lanceur', () => {
    const { banc, id } = preparer(JACK, { interlude: true });
    const compagnon = { ...structuredClone(heros(banc)), id: 'compagnon', items: [], talents: [], spells: [] } as Combatant;
    banc.setState((s) => ({ party: [...s.party, compagnon] }));
    pratiquer(banc.getState, id, ACTIVITE, { spellId: JACK });
    expect(etape(banc)?.kind, 'la menace se dit avant de payer').toBe('menaceDuRituel');
    expect(objets(banc, COMPOSANT[JACK]!)).toHaveLength(1);
    jouer(banc, 'commencer');
    jouer(banc, 'renoncer');
    draineCascade(banc.getState, 40, () => 99);
    expect(banc.getState().party.map((c) => stacks(c, COND.enFlammes))).toEqual([4, 0]);
  });

  it.each([[1, true], [0, false]])('abouti en Activité, il attend la première scène, sa vie comptée de la fin de la semaine : à %i minute de son terme, il vient : %s (VDM 02 l.773)', (reste, vient) => {
    const { banc, id } = preparer(JACK, { interlude: true });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: JACK });
    jouer(banc, 'commencer');
    expect(banc.getState().interlude!.perHero[id]!.site?.id).toBe('saturation-extreme');
    mener(banc);
    const debut = banc.getState().gameTime;
    incanter(banc, REUSSI, JACK);
    drainer(banc, 1, 99);
    const [appel] = heros(banc).appelsEnAttente!;
    const jusqua = appel!.opts.jusqua!;
    expect([invoquees(banc), jusqua - debut]).toEqual([[], (8 + 9) * 1440]);
    banc.setState({ interlude: null, gameTime: jusqua - reste, enSceneDepuis: jusqua - reste, screen: 'campaign' });
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    drainer(banc, 1, 99);
    expect([invoquees(banc).map(campOf), heros(banc).appelsEnAttente ?? [], JSON.stringify(banc.getState().journal).includes('invocationDissipee')]).toEqual([vient ? ['groupe'] : [], [], !vient]);
  });
});

describe('Une pierre de pouvoir est une Qualité (VDM 12 l.739-746)', () => {
  const FICTIVE = 'pierre-fictive', LIER = 'lier-un-esprit-a-une-pierre-de-pouvoir';
  poserLeDataset('trappings', (livre) => [...livre, { ...livre.find((t) => t.id === 'rubis-igne')!, id: FICTIVE, label: 'Pierre fictive', qualities: [{ id: 'pierre-de-pouvoir', arg: 'vie' }] }] as never);
  const DOMAINES = { feu: ['l-egide-d-aqshy', 'corps-de-feu'], vie: ['almanach', 'chute-de-feuilles'] } as const;
  const PIERRES: [string, 'feu' | 'vie', string][] = [['rubis-igne', 'feu', 'empreint-d-aqshy'], [FICTIVE, 'vie', 'empreint-de-ghyran']];
  const pierre = (b: Banc, id: string) => objets(b, id)[0]!;
  /** Un sorcier du Feu et de la Vie qui tient la pierre `id`, habitée ou non. */
  const tenant = (id: string, habitee = false) => {
    const ouvert = ouvrir({ interlude: false, domaines: ['feu', 'vie'], sorts: [...DOMAINES.feu, ...DOMAINES.vie], objets: [id] });
    const { banc } = ouvert;
    banc.actions.equiperLObjet(pierre(banc, id).uid, true);
    expect(pierre(banc, id).equipped).toBe(true);
    if (habitee) applyOps(heros(banc), [{ op: 'poserLEtatDeLObjet', etat: { id: 'habite' }, esprit: { id: 'elementaire-mineur' } }], { catalogue: banc.getState().catalogue, auteurId: null, idNeuf: banc.getState().forgerUnId, objet: pierre(banc, id).uid });
    return ouvert;
  };
  const fenetre = (b: Banc) => idDeLIncantation(b.getState());
  /** Lance `sort`, la pierre dépensée ou non ; rend le DR du jet. */
  const lancer = (b: Banc, id: string, sort: string, depense: boolean) => {
    b.actions.incanterLeSort(id, sort, id);
    if (depense) b.actions.jetJouerLeModificateur('cascade', fenetre(b));
    b.actions.jetLancer('cascade', fenetre(b));
    b.actions.jetImposerLeResultat('cascade', REUSSI, fenetre(b));
    return incantationEnCours(b.getState())!.result!.sl;
  };

  it.each(PIERRES)('%s : tenue, le joueur la dépense pour +3 DR à un Sort de sa couleur, et elle se désintègre (l.743)', (p, d) => {
    const sans = tenant(p);
    const base = lancer(sans.banc, sans.id, DOMAINES[d][0], false);
    expect(objets(sans.banc, p), 'non jouée, elle reste').toHaveLength(1);
    const avec = tenant(p);
    expect(lancer(avec.banc, avec.id, DOMAINES[d][0], true)).toBe(base + 3);
    expect(objets(avec.banc, p)).toHaveLength(0);
  });

  it.each(PIERRES)('%s : rien à un Sort d’une autre couleur, ni rangée (l.743)', (p, d) => {
    const autre = tenant(p);
    autre.banc.actions.incanterLeSort(autre.id, DOMAINES[d === 'feu' ? 'vie' : 'feu'][0], autre.id);
    expect(fermeturesDuFlux(autre.banc.getState(), 'cascade', fenetre(autre.banc)).jouerLeModificateur).toBe('nonOffert');
    const rangee = tenant(p);
    rangee.banc.actions.equiperLObjet(pierre(rangee.banc, p).uid, false);
    rangee.banc.actions.incanterLeSort(rangee.id, DOMAINES[d][0], rangee.id);
    expect(fermeturesDuFlux(rangee.banc.getState(), 'cascade', fenetre(rangee.banc)).jouerLeModificateur).toBe('nonOffert');
  });

  it.each(PIERRES)('%s : sa lueur s’éteint au bout d’un an ou deux (l.741)', (p) => {
    const { banc } = tenant(p);
    banc.actions.avancerLeTemps(60);
    const terme = pierre(banc, p).qualities[0]!.jusquA!;
    expect([1, 2]).toContain(terme / (daysPerYear() * MINUTES_PER_DAY) | 0);
    banc.setState({ gameTime: terme - 30 });
    expect(pierre(banc, p).qualities).toHaveLength(1);
    banc.actions.avancerLeTemps(60);
    expect(pierre(banc, p).qualities).toEqual([]);
  });

  it.each(PIERRES)('%s : qui a la Seconde Vue l’identifie sans Test (l.741)', (p) => {
    const { banc } = tenant(p);
    pierre(banc, p).identified = false;
    heros(banc).talents = heros(banc).talents.filter((x) => x.talentId !== 'seconde-vue');
    banc.actions.evaluerLObjet(pierre(banc, p).uid, 'detection');
    expect(pierre(banc, p).identified).toBe(false);
    heros(banc).talents.push({ talentId: 'seconde-vue', times: 1 });
    banc.actions.evaluerLObjet(pierre(banc, p).uid, 'detection');
    expect([pierre(banc, p).identified, etape(banc)]).toEqual([undefined, undefined]);
  });

  it.each(PIERRES)('%s : habitée, elle rend Empreint qui la tient, et lui seul (l.744)', (p, _d, talent) => {
    const { banc } = tenant(p, true);
    const empreint = () => effectiveTalents(heros(banc), banc.getState().catalogue).some((x) => x.talentId === talent);
    expect(empreint()).toBe(true);
    banc.actions.equiperLObjet(pierre(banc, p).uid, false);
    expect(empreint()).toBe(false);
  });

  it.each(PIERRES)('%s : habitée, elle retient un Sort de sa couleur, le libère sans Test à +0 DR, reste entière et l’oublie (l.745)', (p, d) => {
    const { banc, id } = tenant(p, true);
    const { uid } = pierre(banc, p);
    const [sort] = DOMAINES[d];
    expect(gestesDeLObjet(banc.getState(), id, uid)!.ecrire!.choix.map((c) => c.cible.id).sort()).toEqual([...DOMAINES[d]].sort());
    banc.actions.incanterLeSort(id, sort, id, uid);
    jeterLIncantation(banc.getState());
    banc.actions.jetImposerLeResultat('cascade', REUSSI, fenetre(banc));
    banc.actions.jetValider('cascade');
    draineCascade(banc.getState);
    expect(pierre(banc, p).sortRetenu).toBe(sort);
    heros(banc).spells = [];
    expect(gestesDeLObjet(banc.getState(), id, uid)!.lire!.refus).toBeNull();
    banc.actions.incanterLeSort(id, sort, id, uid);
    expect(incantationEnCours(banc.getState())!.result).toMatchObject({ cast: true, sansTest: true, sl: 0 });
    banc.actions.jetValider('cascade');
    draineCascade(banc.getState);
    expect([objets(banc, p).length, pierre(banc, p).sortRetenu]).toEqual([1, undefined]);
  });

  it('créée par son Rituel, elle reçoit un esprit (l.744 ; VDM 02 l.734-744)', () => {
    const { banc, id } = ouvrir({ interlude: false, domaines: ['feu'], sorts: [LIER], objets: [] });
    const creer = spellOps(sortDe(banc, 'creer-une-pierre-de-pouvoir').effects, 'caster');
    const deFeu = creer.slice(creer.findIndex((o) => o.op === 'giveTrapping' && o.objet?.id === 'rubis-igne')).slice(0, 1);
    applyOps(heros(banc), deFeu, { catalogue: banc.getState().catalogue, auteurId: null, idNeuf: banc.getState().forgerUnId });
    avecPresents(banc, ['elementaire-mineur', 1]);
    expect(refus(banc, LIER)).toBeUndefined();
    heros(banc).skills.find((k) => k.id === 'focalisation')!.advances = 200;
    banc.actions.focaliserLeSort(id, LIER);
    while (etape(banc) && etape(banc)!.kind !== 'tourDuRituel') jouer(banc);
    while (etape(banc)!.defaultChoice === 'focaliser') focaliser(banc);
    incanter(banc, REUSSI, LIER);
    draineCascade(banc.getState);
    expect(pierre(banc, 'rubis-igne')).toMatchObject({ etat: { id: 'habite', esprit: 'elementaire-mineur' }, lieurDeLEsprit: id });
  });

  describe('brisée, elle libère son esprit (l.746)', () => {
    const briser = (p: string, lie: boolean) => {
      const { banc, id } = tenant(p, true);
      if (!lie) pierre(banc, p).lieurDeLEsprit = 'parti';
      const { uid } = pierre(banc, p);
      expect(gestesDeLObjet(banc.getState(), id, uid)!.liberer!.refus).toBeNull();
      banc.actions.libererLOccupant(uid);
      draineCascade(banc.getState);
      expect(!pierre(banc, p) || !!pierre(banc, p).destroyed).toBe(true);
      return { banc, esprits: [...invocationsEnScene(banc.getState()), ...(banc.getState().battle?.combatants.filter((c) => c.summon) ?? [])] };
    };
    it.each(PIERRES)('%s : près de qui l’a lié, il lui obéit, le temps de son Bonus de Force Mentale', (p) => {
      const { banc, esprits } = briser(p, true);
      expect(esprits.map((c) => [campOf(c), c.summon!.byId])).toEqual([['groupe', heros(banc).id]]);
      expect(esprits[0]!.summon!.expiresAtTime).toBe(banc.getState().gameTime + 6 * MINUTES_PER_DAY);
    });
    it('sinon il disparaît, attaque ou obéit, selon le dé', () => {
      const vus = new Set<string>();
      for (let graine = 0; graine < 40 && vus.size < 3; graine++) {
        const { banc, id } = tenant('rubis-igne', true);
        pierre(banc, 'rubis-igne').lieurDeLEsprit = 'parti';
        banc.getState().ensemencerLeTirage(graine);
        banc.actions.libererLOccupant(pierre(banc, 'rubis-igne').uid);
        draineCascade(banc.getState);
        const venus = [...invocationsEnScene(banc.getState()), ...(banc.getState().battle?.combatants.filter((c) => c.summon) ?? [])];
        const attendus = banc.getState().party.find((c) => c.id === id)!.appelsEnAttente?.length;
        vus.add(venus[0] ? campOf(venus[0]) : attendus ? 'hostile' : 'aucun');
      }
      expect([...vus].sort()).toEqual(['aucun', 'groupe', 'hostile']);
    });
  });
});

describe('Les Fabriqués, les élémentaires mineurs et le marais-vivant (VDM 02 l.428-493, l.738, l.746-764)', () => {
  const FABRIQUER = 'creer-un-fabrique', MARAIS = 'materialiser-le-marais-vivant', LIER = 'lier-un-esprit-a-une-pierre-de-pouvoir';
  const GOLEM = 'golem-d-essai';
  // Une troisième sorte, ajoutée en donnée. VDM 02 l.442
  poserLeDataset('spells', (livre) => livre.map((s) => (s.id !== FABRIQUER ? s : { ...s, ritual: { ...s.ritual, sortes: [...s.ritual!.sortes!, {
    id: GOLEM, label: 'Golem', ni: { divide: 2, round: 'superieur' }, composants: [{ objet: { id: 'matiere-organique' }, count: 1 }],
    effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'summon', creature: { id: 'bete-des-marais' }, count: 1, camp: 'lanceur' }] } },
  }] } })) as never);
  const EXPLOIT = { 'force-mentale': 95, intelligence: 95, force: 40, endurance: 40 };
  const COMPOSANTS: Record<string, string[]> = { [FABRIQUER]: ['corps-de-fabrique'], [MARAIS]: ['coeur-de-pierre', 'matiere-organique'], [LIER]: ['rubis-igne'] };
  const pret = (sort: string, o: { interlude?: boolean; magie?: object; objets?: string[]; sorts?: string[]; domaines?: string[] } = {}) => {
    const ouvert = ouvrir({ sorts: [sort, ...o.sorts ?? []], domaines: o.domaines ?? ['vie'], objets: o.objets ?? COMPOSANTS[sort]!, interlude: o.interlude ?? false });
    reglerLaPartie('magie-vdm-environnementale', false);
    ouvert.banc.setState((s) => ({ scene: { ...s.scene!, magie: o.magie ?? {} }, party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, ...EXPLOIT }, wounds: { ...c.wounds, max: 40, current: 40 } })) }) as never);
    return ouvert;
  };
  const cles = (b: Banc) => etape(b)?.options?.filter((o) => !o.refus).map((o) => o.key);
  const chars = (b: Banc) => { const c = heros(b).characteristics; return [c.force, c.endurance]; };
  /** Le choix `sorte`, puis chaque Trait de `traits`, puis le premier tour. */
  const choisir = (b: Banc, sorte: string, ...traits: string[]) => { jouer(b, sorte); traits.forEach((x) => jouer(b, x)); jouer(b, 'commencer'); surLeTour(b); };
  const aboutir = (b: Banc, sort: string, invocateur = 1, creature = 99) => { mener(b); incanter(b, REUSSI, sort); drainer(b, invocateur, creature); };
  const changerDeScene = (b: Banc) => { b.actions.entrerDansLaScene({ ...testScene(), id: 'ailleurs' }); draineCascade(b.getState); };

  it('le Fabriqué : ses Traits se choisissent avant de payer, le NI suit, une Taille à la fois ; il garde le groupe d’une scène à l’autre', () => {
    const { banc, id } = pret(FABRIQUER);
    banc.actions.focaliserLeSort(id, FABRIQUER);
    expect([etape(banc)?.kind, cles(banc), etape(banc)?.options?.map((o) => o.detail)]).toEqual(['sorteDuRituel', ['fabrique', 'elementaire-mineur', 'renoncer'], ['NI 60', 'NI 120', 'NI 30', undefined]]);
    jouer(banc, 'fabrique');
    expect([etape(banc)?.kind, cles(banc)!.length, niDuTour(banc)]).toEqual(['traitsDuRituel', 20, 60]);
    jouer(banc, 'brutal');
    jouer(banc, 'taille-enorme');
    expect(niDuTour(banc)).toBe(125);
    jouer(banc, 'taille-petite');
    expect([niDuTour(banc), objets(banc, 'corps-de-fabrique').length]).toEqual([55, 1]);
    jouer(banc, 'commencer');
    expect([niDuTour(banc), objets(banc, 'corps-de-fabrique').length]).toEqual([55, 0]);
    aboutir(banc, FABRIQUER);
    const [fabrique] = invoquees(banc);
    expect([fabrique!.creatureId, campOf(fabrique!), fabrique!.summon!.expiresAtTime, fabrique!.size, fabrique!.traits!.some((x) => x.id === 'brutal')]).toEqual(['fabrique-par-magie', 'groupe', undefined, 'petite', true]);
    expect([fabrique!.characteristics.force, fabrique!.wounds.max]).toEqual([25, 9]);
    changerDeScene(banc);
    expect([invoquees(banc).map((c) => c.id), banc.getState().scene!.entities.some((e) => e.id === fabrique!.id)]).toEqual([[fabrique!.id], true]);
  });

  it('un Fabriqué exige son corps ; l’épreuve manquée coûte à jamais le point que le joueur désigne', () => {
    const nu = pret(FABRIQUER, { objets: [] });
    nu.banc.actions.focaliserLeSort(nu.id, FABRIQUER);
    expect(cles(nu.banc)).toEqual(['elementaire-mineur', 'renoncer']);
    const { banc, id } = pret(FABRIQUER);
    banc.actions.focaliserLeSort(id, FABRIQUER);
    choisir(banc, 'fabrique');
    jouer(banc, 'focaliser');
    while (!etape(banc)?.options) jouer(banc, undefined, etape(banc)!.kind === 'focalisation' ? REUSSI : MANQUE);
    expect(cles(banc)).toEqual(['force', 'endurance']);
    jouer(banc, 'endurance');
    draineCascade(banc.getState, 1);
    expect(chars(banc)).toEqual([40, 39]);
  });

  it('une troisième sorte ajoutée en donnée se joue sans code', () => {
    const { banc, id } = pret(FABRIQUER, { objets: ['matiere-organique'] });
    banc.actions.focaliserLeSort(id, FABRIQUER);
    expect(cles(banc)).toEqual(['elementaire-mineur', GOLEM, 'renoncer']);
    jouer(banc, GOLEM);
    expect(objets(banc, 'matiere-organique')).toEqual([]);
    expect(niDuTour(banc)).toBe(30);
    aboutir(banc, FABRIQUER);
    expect(invoquees(banc).map((c) => c.creatureId)).toEqual(['bete-des-marais']);
  });

  it.each([[{}, 9], [{ saturationLevelId: 'elevee' }, 18], [{ saturationLevelId: 'extreme' }, 18]])('l’élémentaire mineur sous %j : NI doublé, sans corps, empreint du Vent du lanceur, maîtrisé il obéit %i jours', (magie, jours) => {
    const { banc, id } = pret(FABRIQUER, { objets: [], magie });
    banc.actions.focaliserLeSort(id, FABRIQUER);
    jouer(banc, 'elementaire-mineur');
    expect(cles(banc)!.filter((k) => k.startsWith('taille'))).toEqual([]);
    jouer(banc, 'brutal');
    expect(niDuTour(banc)).toBe(130);
    jouer(banc, 'commencer');
    mener(banc);
    const debut = banc.getState().gameTime;
    incanter(banc, REUSSI, FABRIQUER);
    drainer(banc, 1, 99);
    if (banc.getState().battle) quitterLeCombat(banc);
    const [mineur] = invoquees(banc);
    expect([campOf(mineur!), mineur!.size, mineur!.traits!.some((x) => x.id === 'magique'), mineur!.traits!.some((x) => x.id === 'brutal'), JSON.stringify(mineur).includes('empreint-de-ghyran'), mineur!.wounds.max]).toEqual(['groupe', 'petite', true, true, true, 9]);
    banc.actions.avancerLeTemps(8 * 1440);
    drainer(banc, 1, 99);
    const fin = invoquees(banc)[0]!.summon!.expiresAtTime!;
    if (jours === 9) expect(fin - debut).toBe(9 * 1440); else expect(fin - debut).toBeGreaterThan(9 * 1440);
  });

  it.each([[1, 'parti'], [2, 'attaque'], [3, 'obeit']])('incontrôlé, l’élémentaire mineur tire son issue : %i, il %s (VDM 02 l.456)', (de, issue) => {
    const { banc, id } = pret(FABRIQUER, { objets: [] });
    banc.actions.focaliserLeSort(id, FABRIQUER);
    choisir(banc, 'elementaire-mineur');
    mener(banc);
    banc.setState((s) => ({ party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, 'force-mentale': 10 } })) }));
    imposerLesD100(...Array.from({ length: 12 }, () => (de - 0.5) * 100 / 3 + 0.5));
    incanter(banc, REUSSI, FABRIQUER);
    draineCascade(banc.getState);
    const vivants = invoquees(banc).filter((c) => !c.dead);
    const lu = vivants.map((c) => [campOf(c), JSON.stringify(c.activeEffects ?? []).includes('"parmi":"tous"')]);
    expect(lu).toEqual({ parti: [], attaque: [['hostile', true]], obeit: [['groupe', false]] }[issue]);
  });

  it('le marais-vivant : son lieu, son cœur et sa matière exigés ; il sert, dure le double en Saturation Extrême, et se congédie', () => {
    const SATURE = { saturationLevelId: 'extreme' };
    expect([pret(MARAIS), pret(MARAIS, { magie: SATURE, objets: ['matiere-organique'] }), pret(MARAIS, { magie: SATURE, objets: ['coeur-de-pierre'] })].map((o) => refus(o.banc, MARAIS))).toEqual(['conditionDeLancement', 'paiementEnObjetsRefuse', 'paiementEnObjetsRefuse']);
    const { banc, id } = pret(MARAIS, { magie: SATURE });
    banc.actions.focaliserLeSort(id, MARAIS);
    mener(banc);
    const debut = banc.getState().gameTime;
    incanter(banc, REUSSI, MARAIS);
    drainer(banc, 1, 99);
    const [bete] = invoquees(banc);
    expect([bete!.creatureId, campOf(bete!), bete!.summon!.expiresAtTime! - debut, objets(banc, 'coeur-de-pierre')]).toEqual(['bete-des-marais', 'groupe', 9 * 1440, []]);
    banc.actions.avancerLeTemps(600);
    expect(invoquees(banc)[0]!.summon!.expiresAtTime! - debut).toBe(9 * 1440 + 300);
    changerDeScene(banc);
    expect(invoquees(banc).map((c) => c.id)).toEqual([bete!.id]);
    const [conge] = gestesDesEffets(heros(banc));
    banc.actions.jouerLeGesteOffert(id, conge!.id);
    draineCascade(banc.getState);
    expect(invoquees(banc)).toEqual([]);
  });

  it.each([[1, [39, 40]], [2, [40, 39]]])('le marais-vivant : l’épreuve manquée ôte un point tiré au d2 (%i), et l’échec rend le cœur seul', (de, attendu) => {
    const { banc, id } = pret(MARAIS, { magie: { saturationLevelId: 'elevee' } });
    banc.actions.focaliserLeSort(id, MARAIS);
    jouer(banc, 'focaliser');
    for (let n = 0; n < 9 && etape(banc)?.kind !== 'tourDuRituel'; n++) avanceEtapeCascade(banc.getState, (e) => (e.kind === 'focalisation' ? REUSSI : e.target != null ? MANQUE : de));
    expect(chars(banc)).toEqual(attendu);
    jouer(banc, 'renoncer');
    draineCascade(banc.getState);
    expect([objets(banc, 'coeur-de-pierre').length, objets(banc, 'matiere-organique').length, rituelAuJournal(banc)]).toEqual([1, 0, 1]);
  });

  it('en Activité, le Fabriqué attend la première scène, puis suit le groupe', () => {
    const { banc, id } = pret(FABRIQUER, { interlude: true });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: FABRIQUER });
    expect(etape(banc)?.options?.map((o) => o.detail).slice(0, 2)).toEqual(['NI 30', 'NI 60']);
    choisir(banc, 'fabrique');
    aboutir(banc, FABRIQUER);
    expect([invoquees(banc), heros(banc).appelsEnAttente?.length]).toEqual([[], 1]);
    banc.setState({ interlude: null, screen: 'campaign' });
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    drainer(banc, 1, 99);
    expect(invoquees(banc).map((c) => [c.creatureId, campOf(c)])).toEqual([['fabrique-par-magie', 'groupe']]);
  });

  it('en Activité, le marais-vivant se choisit une Saturation, puis attend la première scène', () => {
    const { banc, id } = pret(MARAIS, { interlude: true });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: MARAIS });
    expect([etape(banc)?.kind, cles(banc)]).toEqual(['siteDuRituel', expect.arrayContaining(['saturation-elevee', 'saturation-extreme'])]);
    jouer(banc, 'saturation-elevee');
    aboutir(banc, MARAIS);
    expect(heros(banc).appelsEnAttente).toHaveLength(1);
    banc.setState((s) => ({ interlude: null, screen: 'campaign', enSceneDepuis: s.gameTime }));
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    drainer(banc, 1, 99);
    expect(invoquees(banc).map((c) => [c.creatureId, campOf(c)])).toEqual([['bete-des-marais', 'groupe']]);
  });

  it.each([false, true])('« Lier un esprit » exige l’élémentaire mineur, l’enferme et le retire, l’interlude à %s', (interlude) => {
    const { banc, id } = pret(FABRIQUER, { objets: ['rubis-igne'], sorts: [LIER] });
    const pierre = () => heros(banc).items!.find((i) => i.trappingId === 'rubis-igne')!;
    applyOps(heros(banc), [{ op: 'poserLEtatDeLObjet', etat: { id: 'receptacle' } }], { catalogue: banc.getState().catalogue, auteurId: null, idNeuf: banc.getState().forgerUnId, label: 'Réceptacle', objet: pierre().uid });
    expect(refus(banc, LIER)).toBe('rituelSansCreature');
    banc.actions.focaliserLeSort(id, FABRIQUER);
    choisir(banc, 'elementaire-mineur');
    aboutir(banc, FABRIQUER);
    if (banc.getState().battle) quitterLeCombat(banc);
    expect(invoquees(banc)).toHaveLength(1);
    if (interlude) { banc.actions.ouvrirLInterlude(3); draineCascade(banc.getState, 200, poseSansEffet); pratiquer(banc.getState, id, ACTIVITE, { spellId: LIER }); } else banc.actions.focaliserLeSort(id, LIER);
    aboutir(banc, LIER);
    expect([pierre().etat, invoquees(banc).filter((c) => !c.dead)]).toEqual([{ id: 'habite', esprit: 'elementaire-mineur' }, []]);
  });
});

describe('Les Faux croisées (VDM 02 l.565-583)', () => {
  const FAUX = 'les-faux-croisees', PORTE = '0:7,10:E', NORD = '0:7,8:E';
  const cles = (b: Banc) => etape(b)?.options?.map((o) => o.key);
  const pret = (...presentes: [string, number, number][]) => {
    const ouvert = lanceurDe(FAUX, [['art', 'gravure'], ['calme', '']], ['outils-professionnels-graveur']);
    heros(ouvert.banc).skills.find((k) => k.id === 'focalisation' && k.spec === 'mort')!.advances = 200;
    devantLeTombeau(ouvert.banc, ...presentes);
    return ouvert;
  };
  const graver = (b: Banc) => { jouerLeRound(b, 12); jouerLeRound(b, 9); };
  const accomplir = (b: Banc, id: string) => {
    b.actions.focaliserLeSort(id, FAUX);
    graver(b);
    mener(b);
    incanter(b, REUSSI, FAUX);
    draineCascade(b.getState);
  };
  /** Le héros, mort-vivant, veut passer le seuil depuis l'ouest, au d100 `de`. */
  const passer = (b: Banc, de: number, ...traits: string[]) => {
    b.setState((s) => ({ partyPos: { x: 6, y: 10 }, party: s.party.map((c) => ({ ...c, wounds: { ...c.wounds, current: c.wounds.max }, traits: ['mort-vivant', ...traits].map((id) => ({ id })) })) }) as never);
    b.setState((s) => ({ scene: { ...s.scene!, entities: s.scene!.entities.filter((e) => e.kind !== 'personnage') } }));
    b.actions.deplacerLeGroupe({ x: 7, y: 10 });
    draineCascade(b.getState, 20, (e) => (e.target == null ? undefined : de));
    return { x: b.getState().partyPos.x, extenue: stacks(heros(b), 'extenue'), perdues: heros(b).wounds.max - heros(b).wounds.current };
  };

  it('se refuse sans mort-vivant, sans porte entre lui et le lanceur, et sans outils', () => {
    const { banc } = pret(['loup', 10, 10]);
    expect(refus(banc, FAUX)).toBe('rituelSansCreature');
    avecPresents(banc, ['zombie', 1]);
    expect(refus(banc, FAUX)).toBe('rituelSansPortail');
    devantLeTombeau(banc, ['zombie', 10, 10]);
    expect(refus(banc, FAUX)).toBeUndefined();
    heros(banc).items = [];
    expect(refus(banc, FAUX)).toBe('conditionDeLancement');
  });

  it('la porte se choisit d’abord, puis l’une des créatures qui sont derrière elle, au NI de sa Force Mentale ou de sa Force ; la gravure se fait avant le premier tour', () => {
    const { banc, id } = pret(['zombie', 9, 10], ['vampire', 10, 10], ['zombie', 9, 6], ['zombie', 5, 10]);
    banc.actions.focaliserLeSort(id, FAUX);
    expect(etape(banc)?.kind).toBe('portailDuRituel');
    const [porte, nord] = [PORTE, NORD].map((k) => cles(banc)!.find((x) => x.startsWith(k))!);
    expect([porte, nord, cles(banc)!.length]).toEqual([expect.any(String), expect.any(String), 3]);
    expect(etape(banc)!.options!.map((o) => o.label)).toContain('Porte ouverte, Est');
    jouer(banc, porte);
    expect([etape(banc)?.kind, cles(banc), etape(banc)!.options![0]!.detail]).toEqual(['creatureDuRituel', ['zombie-0', 'vampire-1', 'renoncer'], 'NI 30']);
    jouer(banc, 'zombie-0');
    expect(testEtendu(banc.getState())).toMatchObject({ drCible: 20, teste: { skill: { id: 'art', spec: 'gravure' } } });
    graver(banc);
    expect(etape(banc)?.label).toBe('Les Faux croisées : 0 DR focalisés pour un NI de 30');
  });

  it('chaque Round, le Calme raté coûte 1 Blessure que rien ne réduit', () => {
    const { banc, id } = pret(['zombie', 10, 10]);
    const avant = heros(banc).wounds.current;
    banc.actions.focaliserLeSort(id, FAUX);
    graver(banc);
    jouer(banc, 'focaliser');
    expect(etape(banc)?.target).toBeDefined();
    jouer(banc, undefined, MANQUE);
    jouer(banc);
    expect(heros(banc).wounds.current).toBe(avant - 1);
    jouer(banc, 'focaliser');
    jouer(banc, undefined, 1);
    expect(heros(banc).wounds.current).toBe(avant - 1);
  });

  it('manqué, l’entité s’éveille et attaque le groupe', () => {
    const { banc, id } = pret(['zombie', 10, 10]);
    banc.actions.focaliserLeSort(id, FAUX);
    graver(banc);
    jouer(banc, 'renoncer');
    draineCascade(banc.getState);
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    expect(banc.getState().battle?.combatants.map((c) => [c.id, campOf(c)])).toContainEqual(['zombie-0', 'hostile']);
  });

  it('réussi, la gravure reste, passe la sauvegarde, et arrête hors du combat qui rate son Test : Exténué jusqu’à l’aube, ou des Blessures à un Fabriqué', () => {
    const { banc: premier, id } = pret(['zombie', 10, 10]);
    accomplir(premier, id);
    const banc = relire(premier);
    const zones = () => banc.getState().scene!.zonesPosees ?? [];
    expect(zones().map((z) => [z.tiles, z.duration.scale])).toEqual(Array(2).fill([[expect.objectContaining({ x: 7, y: 10 })], 'permanent']));
    const rate = passer(banc, 99);
    expect([rate.x, rate.extenue > 2, rate.perdues]).toEqual([6, true, 0]);
    expect(heros(banc).conditions.find((c) => c.id === 'extenue')).toBeDefined();
    const encore = passer(banc, 99);
    expect(encore.extenue, 'chaque essai s’ajoute').toBeGreaterThan(rate.extenue + 2);
    const fabrique = passer(banc, 99, 'fabrique');
    expect([fabrique.x, fabrique.extenue, fabrique.perdues > 2]).toEqual([6, encore.extenue, true]);
    expect(passer(banc, 1).x).toBe(7);
  });
});

describe('Éveiller une idole (LSS 55 l.29-59)', () => {
  const IDOLE = 'eveiller-l-idole', SITE = { phenomena: [{ id: 'idole-de-mork', case: { x: 6, y: 10 } }] };
  const cles = (b: Banc) => etape(b)?.options?.map((o) => [o.key, o.detail]);
  const pret = (magie: object = SITE) => {
    const ouvert = lanceurDe(IDOLE, [['resistance', ''], ['commandement', '']]), { banc } = ouvert;
    reglerLaPartie('magie-vdm-environnementale', false);
    heros(banc).skills.find((k) => k.id === 'focalisation' && k.spec === 'waaagh-mineure')!.advances = 400;
    banc.setState((s) => ({ scene: { ...s.scene!, magie } }) as never);
    return ouvert;
  };
  const eveiller = (b: Banc, id: string, ...tailles: string[]) => {
    b.actions.focaliserLeSort(id, IDOLE);
    for (const x of tailles) jouer(b, x);
    jouer(b, 'commencer');
    for (let n = 0; n < 1 + tailles.length; n++) mener(b);
    incanter(b, REUSSI, IDOLE);
    draineCascade(b.getState);
    return invoquees(b)[0]!;
  };
  const lieu = (b: Banc) => (b.getState().scene!.magie?.phenomena ?? []).filter((o) => (o.des ?? 0) <= b.getState().gameTime).map((o) => o.id);
  const vue = (b: Banc) => b.getState().fichesDesPnj.map((f) => f.fiche).find((c) => c.creatureId === 'idole-sauvage' && !c.dead);
  /** Une partie où le chaman est mort, au premier tirage de sa table qui rend `issue`. */
  const chamanMort = (issue: (b: Banc) => boolean) => {
    for (let graine = 1; graine < 40; graine++) {
      const { banc, id } = pret();
      eveiller(banc, id);
      banc.actions.ensemencerLeTirage(graine);
      heros(banc).dead = true;
      constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
      draineCascade(banc.getState);
      if (issue(banc)) return { banc, id };
    }
    throw new Error('issue jamais tirée');
  };
  /** Les jours de rage qu'il reste à l'Idole. */
  const jours = (b: Banc) => vue(b)?.activeEffects?.flatMap((e) => (e.flowAtExpiry && e.duration.scale === 'clock' ? [(e.duration.until - b.getState().gameTime) / 1440] : []))[0];

  it('exige une effigie ; la Taille se choisit contre 100, 200 ou 400 de NI', () => {
    expect(refus(pret({}).banc, IDOLE)).toBe('conditionDeLancement');
    const { banc, id } = pret();
    expect(refus(banc, IDOLE)).toBeUndefined();
    banc.actions.focaliserLeSort(id, IDOLE);
    expect([etape(banc)?.kind, cles(banc)]).toEqual(['traitsDuRituel', [
      ['commencer', expect.stringContaining('NI 100')], ['taille-enorme', expect.stringContaining('NI 200')], ['taille-monstrueuse', expect.stringContaining('NI 400')], ['renoncer', undefined]]]);
  });

  it('chaque Round, la Résistance ratée ôte 1 point de Force ou d’Endurance, au choix du chaman', () => {
    const { banc, id } = pret(), avant = { ...heros(banc).characteristics };
    banc.actions.focaliserLeSort(id, IDOLE);
    jouer(banc, 'commencer');
    jouer(banc, 'focaliser');
    jouer(banc, undefined, MANQUE);
    expect(etape(banc)?.options?.map((o) => o.key)).toEqual(['force', 'endurance']);
    jouer(banc, 'endurance');
    expect([heros(banc).characteristics.force, heros(banc).characteristics.endurance]).toEqual([avant.force, avant.endurance - 1]);
  });

  it('réussi, l’Idole de la Taille voulue se dresse dans son camp, agit d’elle-même, et l’effigie n’est plus là ; manqué, rien', () => {
    const rate = pret();
    rate.banc.actions.focaliserLeSort(rate.id, IDOLE);
    jouer(rate.banc, 'commencer');
    jouer(rate.banc, 'renoncer');
    expect([invoquees(rate.banc), lieu(rate.banc), rituelAuJournal(rate.banc)]).toEqual([[], ['idole-de-mork'], 1]);
    const { banc, id } = pret();
    const idole = eveiller(banc, id, 'taille-enorme');
    expect([idole.creatureId, idole.size, campOf(idole), idole.aiControlled, lieu(banc)]).toEqual(['idole-sauvage', 'enorme', 'groupe', true, []]);
  });

  it('chaque Round de combat, le Commandement réussi du chaman la met sous sa main pour ce Round ; raté, elle suit son humeur', () => {
    for (const [de, libre] of [[1, false], [MANQUE, true]] as const) {
      const { banc, id } = pret();
      const idole = eveiller(banc, id);
      banc.actions.lancerLeCombat('enc-mutants');
      draineCascade(banc.getState, 40, (e) => (e.target != null && e.actorId === id ? de : undefined));
      const enJeu = banc.getState().battle!.combatants.find((c) => c.id === idole.id)!;
      expect([aiDriven(banc.getState(), enJeu), de]).toEqual([libre, de]);
    }
  });

  it('à la mort du chaman, hors combat : elle s’effondre, ou se rassied en effigie, dont le prochain éveil coûte moitié moins', () => {
    const detruite = chamanMort((b) => !vue(b) && !lieu(b).length);
    expect([invoquees(detruite.banc).filter((c) => !c.dead), lieu(detruite.banc)]).toEqual([[], []]);
    const { banc, id } = chamanMort((b) => !vue(b) && lieu(b).length > 0);
    expect([invoquees(banc).filter((c) => !c.dead), lieu(banc)]).toEqual([[], ['idole-de-gork']]);
    heros(banc).dead = false;
    banc.actions.focaliserLeSort(id, IDOLE);
    expect(cles(banc)!.slice(0, 3).map(([, d]) => /NI (\d+)/.exec(String(d))![1])).toEqual(['50', '100', '200']);
  });

  it.each([['jours', 1], ['mois', 33]])('elle rage 1d10 %s, s’en prend au plus proche, puis se rassied', (_unite, pas) => {
    const { banc } = chamanMort((b) => { const n = jours(b); return n !== undefined && (n <= 10) === (pas === 1); });
    const rage = jours(banc)!;
    expect([rage % pas, rage <= 10 * pas, vue(banc)!.activeEffects?.some((e) => e.passive?.some((o) => o.op === 'tourImpose' && o.geste === 'attaquer' && o.parmi === 'tous')), lieu(banc)])
      .toEqual([0, true, true, []]);
    banc.setState((s) => ({ gameTime: s.gameTime + rage * 1440 }));
    purgeClockEffects(banc.getState, banc.setState);
    draineCascade(banc.getState);
    expect([vue(banc), lieu(banc)]).toEqual([undefined, ['idole-de-gork']]);
  });

  it('possédée, elle prend l’Intelligence et la Force Mentale du chaman, dont le joueur la mène', () => {
    const { banc } = chamanMort((b) => vue(b)?.characteristics.intelligence === heros(b).characteristics.intelligence);
    const { intelligence, 'force-mentale': fm } = heros(banc).characteristics;
    const { characteristics, aiControlled } = vue(banc)!;
    expect([characteristics.intelligence, characteristics['force-mentale'], aiControlled]).toEqual([intelligence, fm, undefined]);
  });
});

describe('Une créature guidée ajoutée en donnée (LSS 55 l.47)', () => {
  const IDOLE = 'eveiller-l-idole';
  poserLeDataset('spells', (livre) => livre.map((s) => (s.id === IDOLE
    ? { ...s, conditionDeLancement: undefined, ritual: { ...s.ritual, traits: undefined, chaqueRound: undefined }, effects: JSON.parse(JSON.stringify(s.effects).replace('idole-sauvage', 'loup').replace('"commandement"', '"calme"')) } : s)) as never);

  it.each([[1, false], [MANQUE, true]])('un autre Test, au d100 %i, sur une autre créature : livrée à elle-même, %s', (de, libre) => {
    const { banc, id } = lanceurDe(IDOLE, [['calme', '']]);
    banc.actions.focaliserLeSort(id, IDOLE);
    mener(banc);
    incanter(banc, REUSSI, IDOLE);
    draineCascade(banc.getState);
    const [loup] = invoquees(banc);
    banc.actions.lancerLeCombat('enc-mutants');
    draineCascade(banc.getState, 40, (e) => (e.target != null && e.actorId === id ? de : undefined));
    expect([loup?.creatureId, aiDriven(banc.getState(), banc.getState().battle!.combatants.find((c) => c.id === loup!.id)!)]).toEqual(['loup', libre]);
  });
});

describe('« Invocation de démon » (VDM 02 l.616-638)', () => {
  const JUMEAU = 'appel-d-essai', OCTOGRAMME = 'octogramme', DEMON = 'invocation-de-demon';
  // Le même Rituel sous un autre Groupe et une autre durée : aucun code ne le nomme.
  poserLeDataset('spells', (livre) => [...livre, { ...livre.find((s) => s.id === DEMON)!, id: JUMEAU, label: 'Appel d’essai', duration: { kind: 'clock', value: 2, unite: 'days' }, ritual: { ...livre.find((s) => s.id === DEMON)!.ritual!, creature: { de: 'creatures', groupe: { id: 'demons-de-khorne' } } } }] as never);
  const bete = (ownerId: string, i: number): Possession => ({ uid: `vie-${i}`, nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'destrier-cheval-de-guerre-lourd' } }) as Possession;
  const tracer = (b: Banc) => tenirLaZone(b.getState, b.setState as never, heros(b), OCTOGRAMME, b.getState().partyPos, b.getState().gameTime + 60);
  const pret = (o: { sort?: string; interlude?: boolean; vies?: number; trace?: boolean; connait?: boolean } = {}) => {
    const ouvert = ouvrir({ sorts: [o.sort ?? DEMON, ...(o.connait === false ? [] : [OCTOGRAMME])], domaines: ['demonologie'], objets: [], interlude: o.interlude ?? false });
    const { banc, id } = ouvert;
    heros(banc).skills.push({ id: 'savoir', spec: 'demonologie', characteristic: 'intelligence', advances: 30 }, { id: 'focalisation', spec: 'dhar', characteristic: 'force-mentale', advances: 35 });
    banc.setState((s) => ({ party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, 'force-mentale': 95, intelligence: 95, force: 40, endurance: 40 }, wounds: { ...c.wounds, max: 40, current: 40 } })), possessions: Array.from({ length: o.vies ?? 3 }, (_, i) => bete(id, i)) }) as never);
    if (o.trace !== false && !o.interlude) tracer(banc);
    return ouvert;
  };
  const promettre = (b: Banc) => { while (etape(b)?.kind === 'carnageDuRituel') jouer(b, etape(b)!.options![0]!.key); };
  const commencer = (b: Banc, creature: string) => { jouer(b, creature); promettre(b); if (etape(b)?.kind === 'rechercheDuRituel') jouer(b, 'commencer'); surLeTour(b); };
  const zones = (b: Banc) => (b.getState().scene!.zonesPosees ?? []).filter((z) => z.source?.id === OCTOGRAMME);

  it('sans Octogramme dans la scène, ou sans assez de bêtes, il se refuse ; entre deux aventures, connaître le Sort suffit', () => {
    expect([pret({ trace: false }), pret({ vies: 0 }), pret()].map((o) => refus(o.banc, DEMON))).toEqual(['rituelSansZone', 'rituelSansVies', undefined]);
    const enActivite = (connait: boolean) => { const { banc } = pret({ interlude: true, connait }); return refusDuRituel(banc.getState(), heros(banc), sortDe(banc, DEMON), undefined, ACTIVITE)?.motif; };
    expect([enActivite(true), enActivite(false)]).toEqual([undefined, 'rituelSansZone']);
  });

  it('les bêtes promises, choisies une à une jusqu’au NI, meurent au paiement ; les autres vivent', () => {
    const { banc, id } = pret({ vies: 9 });
    banc.actions.focaliserLeSort(id, DEMON);
    jouer(banc, 'sanguinaire-de-khorne');
    expect(banc.getState().possessions.some((p) => p.destroyed)).toBe(false);
    promettre(banc);
    expect(banc.getState().possessions.some((p) => p.destroyed)).toBe(false);
    jouer(banc, 'commencer');
    surLeTour(banc);
    const mortes = banc.getState().possessions.filter((p) => p.destroyed);
    const { victimes } = etape(banc)!.meta!.rituel!;
    expect([mortes.map((p) => p.uid), mortes.every((p) => 'corps' in p && p.corps?.dead), mortes.length < 9]).toEqual([victimes, true, true]);
  });

  it('les recherches aident la Focalisation et les épreuves du Round, trois DR au plus, l’Octogramme tenu le temps qu’elles durent', () => {
    const { banc, id } = pret({ vies: 9 });
    banc.actions.focaliserLeSort(id, DEMON);
    jouer(banc, 'sanguinaire-de-khorne');
    promettre(banc);
    const avant = banc.getState().gameTime;
    for (const dr of [2, 5]) { jouer(banc, 'rechercher'); jouerLeRound(banc, dr); }
    surLeTour(banc);
    expect([banc.getState().gameTime - avant, zones(banc).length]).toEqual([120, 1]);
    const { rituel } = etape(banc)!.meta!;
    expect(rituel).toMatchObject({ creature: 'sanguinaire-de-khorne', cn: 70, recherches: 3 });
    const lignes = jetNaturelDeFocalisation(banc.getState(), heros(banc), sortDe(banc, DEMON), banc.getState().catalogue, true, rituel).env.foule;
    expect(lignes).toEqual([expect.objectContaining({ label: 'Recherches du Rituel', dr: 3 })]);
    jouer(banc, 'focaliser');
    expect([etape(banc)?.kind, JSON.stringify(etape(banc))]).toEqual(['testDeclenche', expect.stringContaining('Recherches du Rituel')]);
  });

  it.each([[1, [39, 40]], [2, [40, 39]]])('l’épreuve du Round manquée ôte à jamais un point tiré au d2 (%i)', (de, attendu) => {
    const { banc, id } = pret({ vies: 9 });
    banc.actions.focaliserLeSort(id, DEMON);
    commencer(banc, 'sanguinaire-de-khorne');
    jouer(banc, 'focaliser');
    for (let n = 0; n < 9 && etape(banc)?.kind !== 'tourDuRituel'; n++) avanceEtapeCascade(banc.getState, (e) => (e.kind === 'focalisation' ? REUSSI : e.target != null ? MANQUE : de));
    expect([heros(banc).characteristics.force, heros(banc).characteristics.endurance]).toEqual(attendu);
  });

  it.each([[DEMON, 10], [JUMEAU, 2]])('%s : le démon paraît dans l’Octogramme, neutre, y reste %i jours avec lui, puis s’en va', (sort, jours) => {
    const { banc, id } = pret({ sort, vies: 9 });
    banc.actions.focaliserLeSort(id, sort);
    commencer(banc, 'sanguinaire-de-khorne');
    mener(banc);
    const debut = banc.getState().gameTime;
    incanter(banc, REUSSI, sort);
    draineCascade(banc.getState);
    const [demon] = invoquees(banc);
    expect([demon!.creatureId, campOf(demon!), demon!.summon!.expiresAtTime! - debut]).toEqual(['sanguinaire-de-khorne', 'neutre', jours * 1440]);
    const [zone] = zones(banc);
    expect(zone!.duration).toEqual({ scale: 'clock', until: demon!.summon!.expiresAtTime });
    const { pos } = banc.getState().scene!.entities.find((e) => e.id === demon!.id)!;
    expect(zone!.tiles.some((c) => c.x === pos.x && c.y === pos.y)).toBe(true);
    banc.actions.avancerLeTemps(jours * 1440);
    draineCascade(banc.getState);
    expect([invoquees(banc), zones(banc)]).toEqual([[], []]);
  });

  it('le pacte : un sacrifice choisi, il sert, et l’Octogramme s’efface ; le geste ne s’offre plus', () => {
    const { banc, id } = pret({ vies: 9 });
    banc.actions.focaliserLeSort(id, DEMON);
    commencer(banc, 'sanguinaire-de-khorne');
    mener(banc);
    incanter(banc, REUSSI, DEMON);
    draineCascade(banc.getState);
    const [demon] = invoquees(banc);
    const [pacte] = gestesDesEffets(heros(banc));
    banc.actions.jouerLeGesteOffert(id, pacte!.id, demon!.id);
    expect(etape(banc)?.options?.map((o) => o.key)).toEqual(['blessures', 'force', 'endurance', 'rien']);
    jouer(banc, 'force');
    draineCascade(banc.getState);
    expect([invoquees(banc).map(campOf), zones(banc), heros(banc).characteristics.force]).toEqual([['groupe'], [], 39]);
  });

  it.each([['sanguinaire-de-khorne', 'sanguinaire-de-khorne'], ['porte-peste-de-nurgle', 'porte-peste-de-nurgle'], ['furie-du-chaos', 'demons-mineurs-profil-generique']])('l’affront de %s : le Test opposé perdu, %s attaque ; gagné, personne ne vient', (appele, venu) => {
    const essai = (invocateur: number, creature: number) => {
      const { banc, id } = pret({ vies: 9 });
      banc.actions.focaliserLeSort(id, DEMON);
      commencer(banc, appele);
      imposerLesD100(invocateur, creature, invocateur, creature);
      jouer(banc, 'renoncer');
      drainer(banc, invocateur, creature);
      return [invoquees(banc).map((c) => [c.creatureId, campOf(c)]), [...banc.getState().pnjsHeberges, ...banc.getState().fichesDesPnj].filter((h) => h.fiche.id.startsWith('offensee')).length];
    };
    expect(essai(95, 1)).toEqual([[[venu, 'hostile']], 0]);
    expect(essai(1, 95)).toEqual([[], 0]);
  });

  it('accompli en Activité, le démon paraît à la scène suivante, dans un Octogramme tracé pour lui', () => {
    const { banc, id } = pret({ vies: 9, interlude: true });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: DEMON });
    jouer(banc, 'sanguinaire-de-khorne');
    promettre(banc);
    surLeTour(banc);
    expect(etape(banc)?.meta?.rituel?.recherches).toBe(3);
    mener(banc);
    incanter(banc, REUSSI, DEMON);
    draineCascade(banc.getState);
    banc.setState({ interlude: null, screen: 'campaign' });
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    draineCascade(banc.getState);
    expect([invoquees(banc).map(campOf), zones(banc).length]).toEqual([['neutre'], 1]);
  });
});

describe('« Lier une bête monstrueuse » (VDM 02 l.716-732)', () => {
  const LIER = 'lier-une-bete-monstrueuse', GRIFFON = 'griffon-0';
  const pret = () => {
    const ouvert = lanceurDe(LIER);
    const { banc } = ouvert;
    avecPresents(banc, ['griffon', 2]);
    banc.setState((s) => ({ party: s.party.map((c) => ({ ...c, characteristics: { ...c.characteristics, 'force-mentale': 95, intelligence: 95 }, wounds: { ...c.wounds, max: 60, current: 60 } })) }) as never);
    heros(banc).items!.push({ ...garanti(itemFromTrappingById('pieces-de-creature', idsDeTest), 'pieces-de-creature', 'objet'), spec: 'griffon' });
    return ouvert;
  };
  const fiche = (b: Banc) => b.getState().battle?.combatants.find((c) => c.id === GRIFFON) ?? b.getState().fichesDesPnj.find((g) => g.fiche.id === GRIFFON)?.fiche;
  const enScene = (b: Banc) => b.getState().scene!.entities.some((e) => e.id === GRIFFON);
  const lier = (invocateur = 1, creature = 95) => {
    const ouvert = pret();
    const { banc, id } = ouvert;
    banc.actions.focaliserLeSort(id, LIER);
    mener(banc);
    imposerLesD100(creature, invocateur, creature, invocateur);
    incanter(banc, REUSSI, LIER);
    drainer(banc, invocateur, creature);
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    return ouvert;
  };

  it('gagnée, elle sert (Bonus de Force Mentale) jours, suit le groupe et combat avec lui ; au terme, elle s’en va', () => {
    const { banc, id } = lier();
    expect([campOf(fiche(banc)!), fiche(banc)!.summon?.byId, banc.getState().battle]).toEqual(['groupe', id, null]);
    banc.actions.entrerDansLaScene({ ...testScene(), id: 'ailleurs' });
    draineCascade(banc.getState);
    expect([enScene(banc), invoquees(banc).map((c) => [c.id, campOf(c)])]).toEqual([true, [[GRIFFON, 'groupe']]]);
    banc.actions.avancerLeTemps(8 * 1440);
    draineCascade(banc.getState);
    expect(enScene(banc)).toBe(true);
    banc.actions.avancerLeTemps(1440);
    draineCascade(banc.getState);
    expect([enScene(banc), invoquees(banc), banc.getState().battle]).toEqual([false, [], null]);
  });

  it('blessée à son service, elle attaque son maître au terme', () => {
    const { banc } = lier();
    const bete = hebergerLePnjGarde(banc.getState, banc.setState as never, banc.getState().scene!.id, fiche(banc)!);
    runCombatFlow({ get: banc.getState, set: banc.setState as never, target: bete, caster: heros(banc), label: 'Coup' as never }, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true }] } });
    libererLesPnjsHeberges(banc.getState, banc.setState as never);
    expect(fiche(banc)!.activeEffects!.some((e) => e.effectId === 'blessee-au-service')).toBe(true);
    banc.actions.avancerLeTemps(9 * 1440);
    draineCascade(banc.getState);
    jouerLesAppelsEnAttente(banc.getState, banc.setState);
    expect([banc.getState().battle?.combatants.find((c) => c.id === GRIFFON)?.kind, campOf(fiche(banc)!)]).toEqual(['ennemi', 'hostile']);
  });

  it.each([['le Test opposé perdu', () => lier(95, 1).banc], ['le Rituel manqué', () => { const { banc, id } = pret(); banc.actions.focaliserLeSort(id, LIER); jouer(banc, 'renoncer'); draineCascade(banc.getState); jouerLesAppelsEnAttente(banc.getState, banc.setState); return banc; }]])('%s, elle attaque le lanceur', (_quoi, jouerLe) => {
    const banc = jouerLe();
    expect([banc.getState().battle?.combatants.some((c) => c.id === GRIFFON), campOf(fiche(banc)!)]).toEqual([true, 'hostile']);
  });

  it('l’épreuve du Round manquée exténue le lanceur', () => {
    const { banc, id } = pret();
    banc.actions.focaliserLeSort(id, LIER);
    jouer(banc, 'focaliser');
    jouer(banc, undefined, MANQUE);
    expect(stacks(heros(banc), COND.extenue)).toBe(1);
  });
});
