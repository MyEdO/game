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
import { MINUTES_PER_DAY } from '../engine/clock';
import { deFixe } from '../engine/dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { arena } from './mapSpec';
import { registerScene, resetSceneRegistry } from './monde/registreDesScenes';
import type { Scene, SceneEntity } from './monde/scene';
import { placeDuHeros, reserveDuGroupe } from './compagnies';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { serviceDuLieu } from './lieuDeLaReserve';
import { attachMutation } from '../engine/corruption';
import { makeRNG } from '../engine/dice';
import { findMutationById } from '../data';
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

/** Un banc dont le groupe engagé est `party`, la compagnie du groupe tenant en réserve `reserve`, à la minute 0. */
function bancALaReserve(party: Combatant[], reserve: Combatant[]): Banc {
  const banc = ouvrirLeBanc();
  banc.getState().creerLaCompagnie('Bande');
  const [c] = banc.getState().compagnies;
  banc.setState({
    party, gameTime: 0, lastUpkeepDay: 0, pendingCascade: null,
    compagnies: [{ ...c, reserve: reserve.map((heros) => ({ heros, lieu: null })) }],
  });
  return banc;
}

const membre = (banc: Banc, id: string) => reserveDuGroupe(banc.getState()).find((m) => m.heros.id === id)!;
const dureeDe = (h: Combatant) => h.diseases![0].minutesLeft;
const extenue = (h: Combatant) => (h.conditions ?? []).find((c) => c.id === 'extenue')?.value ?? 0;
const dernier = (banc: Banc) => texteDe(banc.getState().journal[banc.getState().journal.length - 1]);

describe('le lieu de la réserve', () => {
  it('trois membres au relais : le premier mange le repas offert, le malade est veillé, le blessé récupère la nuit ; le témoin engagé mange son sac', () => {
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
    const temoin = banc.getState().party[0];
    expect(rations(temoin)).toBe(2);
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

  it('un membre à Guérison installé à la scène du groupe depuis le début du jour veille le malade engagé (LDB 09 l.265)', () => {
    const scene = lieu('logis', { maison: true });
    const banc = bancALaReserve([malade('malade')], [hero('soignant', { skills: GUERISON })]);
    banc.setState({ scene, enSceneDepuis: 0 });
    banc.getState().installerLeMembre('soignant', 'logis');
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState);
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

  it('réinstallé au lieu où il se tient, le membre y reste depuis son arrivée (LDB 09 l.265)', () => {
    relais();
    const banc = bancALaReserve([hero('temoin')], [hero('membre')]);
    banc.getState().installerLeMembre('membre', 'relais');
    banc.setState({ gameTime: 600 });
    banc.getState().installerLeMembre('membre', 'relais');
    expect(membre(banc, 'membre').lieu?.depuis).toBe(0);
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
