/**
 * Le lieu de la réserve (MyEdO/game#5302) : un membre de la réserve de la compagnie du groupe installé à une scène du
 * registre y vit le temps qui passe comme le groupe engagé à la sienne : il mange la pitance du lieu, il y est veillé
 * par qui s'y tient depuis le début du jour, et il dort sous son toit ; le verbe refuse un lieu qu'il ne saurait servir,
 * et la sauvegarde garde le lieu.
 */
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { texteDe } from '../engine/journal.testkit';
import { itemFromTrappingById } from '../engine/items';
import { isRation } from '../engine/provisions';
import { contractDisease } from '../engine/disease';
import { aubeApresNuits, dawnMinute, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { deFixe } from '../engine/dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ENTREES_DU_BANC, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { arena } from './mapSpec';
import { registerScene, resetSceneRegistry } from './monde/registreDesScenes';
import type { Scene, SceneEntity } from './monde/scene';
import { placeDuHeros, reserveDuGroupe, reserveDuHeros } from './compagnies';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { serviceDuLieu } from './lieuDeLaReserve';
import { creerPartie } from './partie';
import { attachMutation } from '../engine/corruption';
import { makeRNG } from '../engine/dice';
import { findMutationById } from '../data';
import { datasetArray, setDataset } from '../data/overrides';
import { t } from '../i18n';

const SOURCE = { book: 'livre-de-base', page: 302 };
const GUERISON = [{ id: 'guerison', advances: 10, characteristic: 'intelligence' as const }];

/** Un héros à 40 d'Endurance (Bonus 4) et trois rations au sac. */
const hero = (id: string, p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, label: id, kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: 0, conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: ['r1', 'r2', 'r3'].map((uid) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid, enc: 0 })),
    ...p,
  }) as Combatant);

const malade = (id: string, p: Partial<Combatant> = {}) => hero(id, { diseases: [contractDisease('infection-mineure', deFixe(1), { incubation: 0, duration: 6 })!], ...p });
const blesse = (id: string) => hero(id, { wounds: blessuresDeBase(12, 3) });
const rations = (h: Combatant) => (h.items ?? []).filter(isRation).length;

/** Une sœur de la scène à Guérison, qui veille les malades. */
const SOEUR: SceneEntity = {
  kind: 'personnage', id: 'soeur', pos: { x: 8, y: 5 }, veilleLesMalades: true,
  statblock: { type: 'statblock', label: 'Sœur', char: { intelligence: 40 }, skills: [{ id: 'guerison', value: 55 }] },
};

/** Une scène construite par le projet, enregistrée au registre : le repos `rest` et les entités `entites`. */
function lieu(id: string, rest: Scene['rest'], entites: SceneEntity[] = []): Scene {
  const base = arena({ id, label: id });
  return registerScene({ ...base, ...(rest ? { rest } : {}), entities: [...base.entities, ...entites] });
}

/** Le relais : chambre et repas à prix nul, une sœur qui veille les malades. */
const relais = () => lieu('relais', {
  auberge: true, quality: 'normale',
  offres: [{ id: 'chambre', prix: { brass: 0 }, source: SOURCE }, { id: 'repas', prix: { brass: 0 }, source: SOURCE }],
}, [SOEUR]);

/** Un banc d'un jeu qui tient une réserve, dont le groupe engagé est `party`, la compagnie du groupe tenant en réserve
 *  `reserve`, à la minute 0. */
function bancALaReserve(party: Combatant[], reserve: Combatant[]): Banc {
  const banc = ouvrirLeBanc({ etat: { tientUneReserve: true } });
  const [c] = banc.getState().compagnies;
  banc.setState({
    party, gameTime: 0, lastUpkeepDay: 0, derniereAubeDeLaReserve: -1, pendingCascade: null,
    compagnies: [{ ...c, reserve: reserve.map((heros) => ({ heros, lieu: null })) }],
  });
  return banc;
}

function partieAvecUnCandidat(reserve: Combatant[], candidat: Combatant) {
  const banc = bancALaReserve([hero('temoin')], reserve);
  banc.getState().creerLaCompagnie('Candidats');
  const [groupe, candidats] = banc.getState().compagnies;
  banc.setState({ compagnies: [groupe, { ...candidats, reserve: [{ heros: candidat, lieu: null }] }] });
  return creerPartie(banc.getState(), { ...ENTREES_DU_BANC, cadence: 'manuel' });
}

const membre = (banc: Banc, id: string) => reserveDuGroupe(banc.getState()).find((m) => m.heros.id === id)!;
const dureeDe = (h: Combatant) => h.diseases![0].minutesLeft;
const extenue = (h: Combatant) => (h.conditions ?? []).find((c) => c.id === 'extenue')?.value ?? 0;
const dernier = (banc: Banc) => texteDe(banc.getState().journal[banc.getState().journal.length - 1]);

describe('le lieu de la réserve', () => {
  it('trois membres au relais : le premier mange le repas offert, le malade est veillé, le blessé récupère la nuit ; le témoin engagé suit le même entretien qu’en l’absence de réserve', () => {
    relais();
    const banc = bancALaReserve([hero('temoin')], [hero('mangeur'), malade('malade'), blesse('blesse')]);
    for (const id of ['mangeur', 'malade', 'blesse']) banc.getState().installerLeMembre(id, 'relais');

    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const recuperation = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'recuperation');
    expect(recuperation?.actorId, 'le Test du membre est une étape de la cascade, pas un jet d’office').toBe('blesse');
    draineCascade(banc.getState);

    const mangeur = membre(banc, 'mangeur').heros;
    expect(rations(mangeur)).toBe(3);
    expect(mangeur.hunger?.days ?? 0).toBe(0);
    expect(dureeDe(membre(banc, 'malade').heros)).toBe(4 * MINUTES_PER_DAY);
    expect(membre(banc, 'blesse').heros.wounds.current).toBeGreaterThanOrEqual(3 + 4);
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(rations(membre(banc, 'mangeur').heros)).toBe(3);
    expect(dureeDe(membre(banc, 'malade').heros)).toBe(2 * MINUTES_PER_DAY);

    const temoin = structuredClone(banc.getState().party[0]);
    const controle = bancALaReserve([hero('temoin')], []);
    for (let jour = 0; jour < 2; jour++) {
      controle.getState().avancerLeTemps(MINUTES_PER_DAY);
      draineCascade(controle.getState);
    }
    expect(rations(temoin)).toBe(1);
    expect(temoin).toEqual(controle.getState().party[0]);
  });

  it('une installation avant minuit ouvre le Test à l’aube, même après sauvegarde et reprise', () => {
    relais();
    const banc = bancALaReserve([hero('temoin')], [blesse('blesse')]);
    const arrivee = MINUTES_PER_DAY - 1;
    banc.getState().avancerLeTemps(arrivee);
    banc.getState().installerLeMembre('blesse', 'relais');

    banc.getState().avancerLeTemps(1);
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'recuperation') ?? false).toBe(false);
    expect(membre(banc, 'blesse').heros.wounds.current).toBe(3);
    draineCascade(banc.getState);
    chargerSurLeBanc(banc, sauverLeBanc(banc));

    const aube = aubeApresNuits(arrivee, 1);
    banc.getState().avancerLeTemps(aube - MINUTES_PER_DAY);
    expect(banc.getState().pendingCascade?.participants.find((s) => s.kind === 'recuperation')?.actorId).toBe('blesse');
    draineCascade(banc.getState);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.getState().avancerLeTemps(1);
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'recuperation') ?? false).toBe(false);
  });

  it('rattrape les aubes d’une avance différée puis reprend sans rejouer la nuit', () => {
    relais();
    const banc = bancALaReserve([hero('temoin')], [blesse('blesse')]);
    const arrivee = MINUTES_PER_DAY - 1;
    banc.getState().avancerLeTemps(arrivee);
    banc.getState().installerLeMembre('blesse', 'relais');
    banc.getState().avancerLeTemps(1);
    draineCascade(banc.getState);

    const secondeAube = aubeApresNuits(arrivee, 2);
    banc.getState().avancerLHorloge(secondeAube - MINUTES_PER_DAY);
    banc.getState().avancerLeTemps(1);
    const nuits = banc.getState().pendingCascade?.participants.filter((s) => s.kind === 'recuperation') ?? [];
    expect(nuits.map((nuit) => nuit.meta?.day)).toEqual([dayIndex(secondeAube) - 1, dayIndex(secondeAube)]);
    draineCascade(banc.getState);

    banc.getState().avancerLeTemps(1);
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'recuperation') ?? false).toBe(false);
  });

  it('le lieu dû survit à une réaffectation publique à l’aube et à la sauvegarde', () => {
    lieu('chambre', { auberge: true, offres: [{ id: 'chambre', prix: { brass: 0 }, source: SOURCE }] });
    const banc = bancALaReserve([hero('temoin')], [blesse('blesse')]);
    banc.getState().avancerLeTemps(dawnMinute());
    banc.getState().installerLeMembre('blesse', 'chambre');
    banc.getState().avancerLHorloge(MINUTES_PER_DAY);

    const partie = creerPartie(banc.getState(), ENTREES_DU_BANC);
    const minute = partie.etat().gameTime;
    let sauvegarde: string;
    try {
      lieu('village', { offres: [{ id: 'repas', prix: { brass: 0 }, source: SOURCE }] });
      expect(partie.envoyer({ type: 'installerLeMembre', args: ['blesse', 'village'] }).issue).toBe('appliquee');
      const [membreArrive] = reserveDuGroupe(partie.etat());
      expect(membreArrive.lieu?.scene.id).toBe('village');
      expect(membreArrive.sejoursPasses?.map((s) => [s.scene.id, s.jusqua])).toEqual([['chambre', minute]]);
      expect(partie.etat().gameTime).toBe(minute);
      expect(partie.etat().lastUpkeepDay).toBe(dayIndex(minute) - 1);
      expect(rations(partie.etat().party[0])).toBe(3);
      sauvegarde = JSON.stringify(snapshotSave(partie.etat(), '2026-11-30T00:00:00Z'));
    } finally {
      partie.fermer();
    }

    const lue = lireSave(sauvegarde, null);
    if (typeof lue === 'string') throw new Error(lue);
    const { etat, graine } = chargerLaSave(lue);
    const reprise = creerPartie(etat, { ...ENTREES_DU_BANC, graine });
    try {
      reprise.envoyer({ type: 'laisserPasserLeTemps', args: [1] });
      const soigner = reprise.etat().pendingCascade?.participants.find((step) => step.kind === 'recuperation');
      expect(soigner?.actorId).toBe('blesse');
      draineCascade(reprise.etat, 200, () => 1);

      const [membreArrive] = reserveDuGroupe(reprise.etat());
      expect(membreArrive.lieu?.scene.id).toBe('village');
      expect(membreArrive.sejoursPasses).toBeUndefined();
      expect(rations(membreArrive.heros)).toBe(2);
      expect(membreArrive.heros.wounds.current).toBeGreaterThan(3);
      expect(rations(reprise.etat().party[0])).toBe(2);

      reprise.envoyer({ type: 'laisserPasserLeTemps', args: [1] });
      expect(reprise.etat().gameTime).toBe(minute + 2);
      expect(reprise.etat().pendingCascade?.participants.some((step) => step.kind === 'recuperation') ?? false).toBe(false);
      expect(rations(reserveDuGroupe(reprise.etat())[0].heros)).toBe(2);
      expect(rations(reprise.etat().party[0])).toBe(2);
    } finally {
      reprise.fermer();
    }
  });

  it('un catalogue sans aube laisse créer, faire vivre et sauvegarder une partie sans couchage de réserve', () => {
    const phases = [...datasetArray('calendarPhases')];
    setDataset('calendarPhases', phases.filter(({ id }) => id !== 'aube'));
    try {
      const banc = bancALaReserve([hero('temoin')], []);
      banc.getState().avancerLeTemps(MINUTES_PER_DAY);
      expect(rations(banc.getState().party[0])).toBe(2);
      expect(typeof lireSave(sauverLeBanc(banc), null)).toBe('object');
    } finally {
      setDataset('calendarPhases', phases);
    }
  });

  it('au village, le repas offert sans lieu de repos : le membre mange, mais ne dort pas et ne récupère pas', () => {
    lieu('village', { offres: [{ id: 'repas', prix: { brass: 0 }, source: SOURCE }] });
    const banc = bancALaReserve([hero('temoin')], [blesse('blesse')]);
    banc.getState().installerLeMembre('blesse', 'village');
    expect(membre(banc, 'blesse').lieu?.scene.id).toBe('village');

    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);

    const h = membre(banc, 'blesse').heros;
    expect(rations(h)).toBe(3);
    expect(h.wounds.current).toBe(3);
  });

  it('sans lieu, le membre vit le jour de son sac : il mange une ration, n’est veillé par personne et ne dort pas', () => {
    relais();
    const banc = bancALaReserve([hero('temoin')], [malade('malade', { wounds: blessuresDeBase(12, 3) })]);
    banc.getState().installerLeMembre('malade', 'relais');
    banc.getState().installerLeMembre('malade');
    expect(membre(banc, 'malade').lieu).toBeNull();

    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);

    const h = membre(banc, 'malade').heros;
    expect(rations(h)).toBe(2);
    expect(dureeDe(h)).toBe(5 * MINUTES_PER_DAY);
    expect(h.wounds.current).toBe(3);
  });

  it('un membre à Guérison installé au même lieu depuis le début du jour veille le malade ; installé en cours de jour, il ne compte pas (LDB 09 l.265)', () => {
    lieu('logis', { maison: true });
    const banc = bancALaReserve([hero('temoin')], [malade('malade'), hero('soignant', { skills: GUERISON })]);
    banc.getState().installerLeMembre('malade', 'logis');
    banc.getState().installerLeMembre('soignant', 'logis');
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(dureeDe(membre(banc, 'malade').heros)).toBe(4 * MINUTES_PER_DAY);

    const tard = bancALaReserve([hero('temoin')], [malade('malade'), hero('soignant', { skills: GUERISON })]);
    tard.getState().installerLeMembre('malade', 'logis');
    tard.setState({ gameTime: 60 });
    tard.getState().installerLeMembre('soignant', 'logis');
    tard.getState().avancerLeTemps(MINUTES_PER_DAY - 60);
    draineCascade(tard.getState);
    expect(dureeDe(membre(tard, 'malade').heros)).toBe(5 * MINUTES_PER_DAY);
  });

  it('le candidat à Guérison ne veille pas le malade d’une autre compagnie au même lieu (LDB 09 l.265)', () => {
    const partie = partieAvecUnCandidat([malade('patient')], hero('candidat', { skills: GUERISON }));
    try {
      lieu('logis', { maison: true });
      expect(partie.installerLeReserviste('patient', 'logis').refus).toBeUndefined();
      expect(partie.installerLeReserviste('candidat', 'logis').refus).toBeUndefined();
      partie.envoyer({ type: 'laisserPasserLeTemps', args: [MINUTES_PER_DAY] });
      draineCascade(partie.etat);
      expect(dureeDe(reserveDuHeros(partie.etat(), 'patient')!.membre.heros)).toBe(5 * MINUTES_PER_DAY);
    } finally { partie.fermer(); }
  });

  it('la récupération à l’aube roule le candidat d’office dans la bande que le membre joue (LDB 18 l.296)', () => {
    const partie = partieAvecUnCandidat([blesse('membre')], blesse('candidat'));
    try {
      lieu('logis', { maison: true });
      expect(partie.installerLeReserviste('membre', 'logis').refus).toBeUndefined();
      expect(partie.installerLeReserviste('candidat', 'logis').refus).toBeUndefined();
      const rng = makeRNG(snapshotSave(partie.etat(), 'test').tirage);
      rng.int(1, 100);
      partie.envoyer({ type: 'laisserPasserLeTemps', args: [aubeApresNuits(0, 1)] });

      const active = () => {
        const cascade = partie.etat().pendingCascade;
        return cascade?.participants[cascade.cursor];
      };
      expect(active()?.kind).toBe('recuperation');
      expect(active()?.participants).toMatchObject([
        { id: 'membre', interactive: true, result: null },
        { id: 'candidat', interactive: false, result: expect.any(Object) },
      ]);
      expect(snapshotSave(partie.etat(), 'test').tirage).toBe(rng.graine());
      const resultatDuCandidat = active()?.participants?.[1].result;

      partie.envoyer({ type: 'jetLancer', args: ['cascadeEnBande', 'membre'] });
      expect(active()?.participants?.[0].result).toBeTruthy();
      expect(active()?.participants?.[1].result).toEqual(resultatDuCandidat);
      partie.envoyer({ type: 'jetValider', args: ['cascade'] });

      expect(active()?.kind).not.toBe('recuperation');
      for (const id of ['membre', 'candidat']) {
        expect(reserveDuHeros(partie.etat(), id)!.membre.heros.wounds.current).toBeGreaterThan(3);
      }
    } finally { partie.fermer(); }
  });

  it('un membre à Guérison installé à la scène du groupe depuis le début du jour veille le malade engagé (LDB 09 l.265)', () => {
    const scene = lieu('logis', { maison: true });
    const banc = bancALaReserve([malade('malade')], [hero('soignant', { skills: GUERISON })]);
    banc.setState({ scene, enSceneDepuis: 0 });
    banc.getState().installerLeMembre('soignant', 'logis');
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(dureeDe(banc.getState().party[0])).toBe(4 * MINUTES_PER_DAY);
  });

  it('une réaffectation à minuit conserve la veille due par le séjour de la journée close', () => {
    const scene = lieu('logis', { maison: true });
    const banc = bancALaReserve([malade('temoin')], [malade('patient'), hero('soignant', { skills: GUERISON })]);
    banc.setState({ scene, enSceneDepuis: 0 });
    banc.getState().installerLeMembre('patient', 'logis');
    banc.getState().installerLeMembre('soignant', 'logis');
    banc.getState().avancerLHorloge(MINUTES_PER_DAY);
    banc.getState().installerLeMembre('patient');
    banc.getState().installerLeMembre('soignant');

    banc.getState().avancerLeTemps(1);
    draineCascade(banc.getState);
    expect(dureeDe(membre(banc, 'patient').heros)).toBe(4 * MINUTES_PER_DAY);
    expect(dureeDe(banc.getState().party[0])).toBe(4 * MINUTES_PER_DAY);
  });

  it('le verbe refuse un héros hors de la réserve, une scène inconnue, un lieu qui fait payer et un lieu à la belle étoile seule', () => {
    lieu('auberge-payante', { auberge: true, offres: [{ id: 'repas', prix: { brass: 2 }, source: SOURCE }] });
    lieu('clairiere', { camp: true });
    const banc = bancALaReserve([hero('temoin')], [hero('membre')]);
    const refus: [string, string, string][] = [
      ['temoin', 'auberge-payante', t('pf.horsDeLaReserve')],
      ['membre', 'nulle-part', t('reserve.lieuInconnu', { scene: 'nulle-part' })],
      ['membre', 'auberge-payante', t('reserve.lieuPayant', { lieu: 'auberge-payante' })],
      ['membre', 'clairiere', t('reserve.lieuACiel', { lieu: 'clairiere' })],
    ];
    for (const [id, scene, message] of refus) {
      const avant = banc.getState().compagnies;
      banc.getState().installerLeMembre(id, scene);
      expect(dernier(banc)).toBe(message);
      expect(banc.getState().compagnies).toBe(avant);
    }
  });

  it('la sauvegarde garde le lieu du membre, que le registre vidé ne lui retire pas : il y mange et y dort encore', () => {
    relais();
    const banc = bancALaReserve([hero('temoin')], [hero('mangeur')]);
    banc.getState().installerLeMembre('mangeur', 'relais');
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-11-29T00:00:00Z')), null);
    if (typeof lue === 'string') throw new Error(lue);
    const { etat } = chargerLaSave(lue);
    resetSceneRegistry();
    expect(placeDuHeros(etat, 'mangeur')?.ou).toBe('reserve');
    const m = reserveDuGroupe(etat).find((r) => r.heros.id === 'mangeur')!;
    expect(m.lieu).toEqual(membre(banc, 'mangeur').lieu);
    const service = serviceDuLieu(m.heros, m.lieu!.scene);
    expect(service.pitance).toBe('repas');
    expect(service.couchage).not.toBeNull();
  });

  it('la save refuse le lieu d’un membre sans scène, ou installé depuis une minute qui n’est pas un nombre', () => {
    relais();
    const banc = bancALaReserve([hero('temoin')], [hero('mangeur')]);
    banc.getState().installerLeMembre('mangeur', 'relais');
    const snap = snapshotSave(banc.getState(), '2026-11-29T00:00:00Z');
    const avecLieu = (lieu: unknown) => {
      const s = structuredClone(snap);
      (s.data.compagnies![0].reserve[0] as { lieu: unknown }).lieu = lieu;
      return lireSave(JSON.stringify(s), null);
    };
    const { scene, depuis } = membre(banc, 'mangeur').lieu!;
    expect(avecLieu({ depuis })).toBe('sceneInvalide');
    expect(avecLieu({ scene, depuis: 'hier' })).toBe('sceneInvalide');
    expect(typeof avecLieu({ scene, depuis })).toBe('object');
  });

  it('la sauvegarde refuse un séjour passé inversé, superposé ou hors de l’horloge', () => {
    relais();
    const banc = bancALaReserve([hero('temoin')], [hero('mangeur')]);
    banc.getState().installerLeMembre('mangeur', 'relais');
    banc.getState().avancerLHorloge(MINUTES_PER_DAY);
    banc.getState().installerLeMembre('mangeur');
    const snap = snapshotSave(banc.getState(), '2026-11-30T00:00:00Z');
    const [sejour] = snap.data.compagnies[0].reserve[0].sejoursPasses!;
    const avecSejours = (sejours: unknown) => {
      const s = structuredClone(snap);
      (s.data.compagnies[0].reserve[0] as { sejoursPasses?: unknown }).sejoursPasses = sejours;
      return lireSave(JSON.stringify(s), null);
    };
    expect(typeof avecSejours([sejour])).toBe('object');
    expect(avecSejours([{ ...sejour, jusqua: sejour.depuis }])).toBe('sceneInvalide');
    expect(avecSejours([sejour, sejour])).toBe('sceneInvalide');
    expect(avecSejours([{ ...sejour, jusqua: snap.gameTime + 1 }])).toBe('sceneInvalide');
    expect(avecSejours([{ ...sejour, scene: { id: sejour.scene.id } }])).toBe('sceneInvalide');
  });

  it('réinstallé au même lieu, le membre reprend ses offres et garde son arrivée sans archiver de séjour', () => {
    relais();
    const banc = bancALaReserve([hero('temoin')], [hero('membre')]);
    banc.getState().installerLeMembre('membre', 'relais');
    const avant = membre(banc, 'membre');
    expect(serviceDuLieu(avant.heros, avant.lieu!.scene).pitance).toBe('repas');

    banc.getState().avancerLHorloge(aubeApresNuits(0, 1) - 1);
    lieu('relais', { auberge: true, offres: [{ id: 'commune', prix: { brass: 0 }, source: SOURCE }] });
    banc.getState().installerLeMembre('membre', 'relais');
    const apres = membre(banc, 'membre');
    expect(apres.lieu?.depuis).toBe(0);
    expect(serviceDuLieu(apres.heros, apres.lieu!.scene)).toMatchObject({ couchage: 'commune', pitance: null });
    expect(apres.sejoursPasses).toBeUndefined();
    banc.getState().installerLeMembre('membre');
    expect(membre(banc, 'membre').sejoursPasses).toBeUndefined();
  });

  it('passé à une autre compagnie, le membre quitte son lieu et n’en retrouve aucun à son retour', () => {
    relais();
    const banc = bancALaReserve([hero('temoin')], [hero('membre')]);
    banc.getState().installerLeMembre('membre', 'relais');
    banc.getState().creerLaCompagnie('Candidats');
    const [bande, candidats] = banc.getState().compagnies.map((c) => c.id);
    banc.getState().changerDeCompagnie('membre', candidats);
    expect(banc.getState().compagnies.find((c) => c.id === candidats)?.reserve).toEqual([{ heros: expect.objectContaining({ id: 'membre' }), lieu: null }]);
    banc.getState().changerDeCompagnie('membre', bande);
    expect(membre(banc, 'membre').lieu).toBeNull();
  });

  it('la salle commune expose aux risques de son offre le membre qui y dort, même sans repas, et la bande de Contagion le résout (ACE 04 l.247)', () => {
    lieu('asile', { auberge: true, offres: [{ id: 'commune', prix: { brass: 0 }, risque: { maladie: { id: 'courante-galopante' }, pourcent: 100 }, source: SOURCE }] });
    const banc = bancALaReserve([hero('temoin')], [hero('dormeur')]);
    banc.getState().installerLeMembre('dormeur', 'asile');
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const contagion = banc.getState().pendingCascade?.participants.find((e) => e.kind === 'contagion');
    expect((contagion?.participants ?? []).map((p) => p.id)).toEqual(['dormeur']);
    draineCascade(banc.getState);
  });

  it('le risque du repas est tiré à minuit et celui du couchage à l’aube, chacun une fois', () => {
    const risque = { maladie: { id: 'courante-galopante' }, pourcent: 100 } as const;
    lieu('asile', {
      auberge: true,
      offres: [
        { id: 'commune', prix: { brass: 0 }, risque, source: SOURCE },
        { id: 'repas', prix: { brass: 0 }, risque, source: SOURCE },
      ],
    });
    const banc = bancALaReserve([hero('temoin')], [hero('dormeur')]);
    const contagions = () => banc.getState().pendingCascade?.participants.find((s) => s.kind === 'contagion')?.participants ?? [];
    const arrivee = MINUTES_PER_DAY - 1;
    banc.getState().avancerLeTemps(arrivee);
    banc.getState().installerLeMembre('dormeur', 'asile');

    banc.getState().avancerLeTemps(1);
    expect(contagions().map((r) => [r.id, r.meta?.contagionRestante])).toEqual([['dormeur', 0]]);
    draineCascade(banc.getState, 200, () => 1);

    const aube = aubeApresNuits(arrivee, 1);
    banc.getState().avancerLeTemps(aube - MINUTES_PER_DAY);
    expect(contagions().map((r) => [r.id, r.meta?.contagionRestante])).toEqual([['dormeur', 0]]);
    draineCascade(banc.getState, 200, () => 1);

    banc.getState().avancerLeTemps(1);
    expect(contagions()).toEqual([]);
  });

  it('le temps émet pour le membre le début du jour, et le réveil à celui qui a dormi sous un toit seulement', () => {
    relais();
    lieu('village', { offres: [{ id: 'repas', prix: { brass: 0 }, source: SOURCE }] });
    const desespere = (id: string) => hero(id, { traits: [{ id: 'desespoir' }] });
    const sporadique = hero('sporadique');
    attachMutation(sporadique, { ...findMutationById('haine-sporadique')!, roll: 1 }, makeRNG(7));
    const banc = bancALaReserve([hero('temoin')], [desespere('aLAbri'), hero('temoinAbri'), desespere('auVillage'), hero('temoinVillage'), sporadique]);
    for (const id of ['aLAbri', 'temoinAbri']) banc.getState().installerLeMembre(id, 'relais');
    for (const id of ['auVillage', 'temoinVillage']) banc.getState().installerLeMembre(id, 'village');
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
    expect(extenue(membre(banc, 'aLAbri').heros) - extenue(membre(banc, 'temoinAbri').heros)).toBe(1);
    expect(extenue(membre(banc, 'auVillage').heros) - extenue(membre(banc, 'temoinVillage').heros)).toBe(0);
    expect(banc.getState().journal.some((e) => texteDe(e).includes('gagne le Trait'))).toBe(true);
  });
});
