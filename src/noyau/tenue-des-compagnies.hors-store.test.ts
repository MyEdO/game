/**
 * LA TENUE DES COMPAGNIES DE L'IA (MyEdO/game#5214, design v4 de la tenue) : un sujet tenu par l'IA (un membre d'une
 * compagnie pilotée, ce qu'il porte, ce qu'il détient, la compagnie pilotée comme destination) ne se joue par aucun siège
 * humain, solo compris, et l'offre le dit par le même verdict (`refusDuSiege`) ; le pilote, lui, joue encore son plan. En
 * combat, un membre tenu est conduit par l'IA (`aiDriven`), son jet n'est surfacé à personne (`jetSurfaced`) et sa Détermination ne
 * se dépense par aucun siège.
 *
 * Plan de carrière, profil et arène DÉCLARÉS par la suite ; le montage du pilote recopie le minimum de
 * `pilote-des-compagnies.hors-store.test.ts` (un plan, une recrue).
 */
import { describe, expect, it } from 'vitest';
import { ENTREES_DU_BANC, ouvrirLeBanc } from './banc.testkit';
import { creerPartie, type Intention, type Partie } from './index';
import { initialNet, type Jeu, type NetState } from './etat';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { refusDeLIntention, refusDuSiege } from './intentionsDeSiege';
import { aiDriven, intentAllowedFor } from './netOwnership';
import { refusDuChoix } from './choixDeFenetre';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene } from './monde/scene';
import type { Possession } from '../engine/possession';
import { jetSurfaced } from './sieges';
import { entrerDansLaSceneConstruite } from './lancementDeScenario';
import { buildScene } from './mapSpec';
import { engage } from './creation/engagement.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { texteDe } from '../engine/journal.testkit';
import { t } from '../i18n';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { Combatant } from '../engine/types';
import type { Scene } from './monde/scene';
import type { Id } from '../data/schemas/grammaire/ref';

const PERIODE = 60;
const PLAN = 'plan-tenue';
const CATALOGUE = catalogueAvec({
  'plans-de-carriere.json': [{
    id: PLAN, type: 'plans-de-carriere' as const, label: PLAN, maison: 'plan de test', carriere: { id: 'soldat' },
    talents: {}, competences: {}, caracteristiques: { 1: ['endurance'], 2: ['endurance'] }, equipement: {},
  }],
} as never); // id de fixture hors de l'index des ids (`catalogueAvec`)
const PROFIL: ProfilDeCompagnie = {
  effectif: 1, periode: PERIODE, recompense: { bareme: 'seance/bonne' },
  recrues: [{ carriere: 'soldat' as Id<'career'>, espece: 'humains-reiklander', plan: PLAN as Id<'planDeCarriere'>, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }],
};

/** La charrette de « g1 », et le navire que détient `membre`. */
const CHARRETTE = 'pos-charrette';
const NAVIRE = 'pos-navire';
const possessions = (membre: string): Possession[] => [
  { uid: CHARRETTE, ownerId: 'g1', nature: 'vehicule', vehicleId: 'charrette-de-test', location: { kind: 'avec-son-proprietaire' }, items: [] },
  { uid: NAVIRE, ownerId: membre, nature: 'navire', vehicleId: 'navire-de-test', naval: { morale: { score: 0, factors: [], lastMoraleWeek: 0 } }, location: { kind: 'avec-son-proprietaire' }, items: [] },
];

/** Le banc où « g1 » est au groupe avec sa charrette et où la compagnie « Bande », pilotée par le profil `pillards`, a
 *  recruté au premier tour son membre, qui détient un navire. Sous `carte`, le groupe est à l'écran du seul lieu de la
 *  carte, où la compagnie s'est formée. */
function bandeRecrutee(carte = false) {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { tientUneReserve: true, profilsDeCompagnie: { pillards: PROFIL } } });
  const g = banc.getState;
  if (carte) {
    resetSceneRegistry();
    const scene = { ...emptyScene('scene-test', 6, 6), id: 'scene-bourg', label: 'Bourg' };
    scene.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    const worldMap = { id: 'carte', label: 'Carte', routes: [], places: [{ id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: scene.id } }] };
    g().chargerLeProjet({ scenes: [scene], entryId: scene.id, worldMap, projet: null });
  }
  g().recruterLeHeros(engage('g1'));
  g().creerLaCompagnie('Bande', 'pillards');
  const bande = g().compagnies[g().compagnies.length - 1].id;
  g().avancerLeTemps(PERIODE);
  const [membre] = effectifDeLaCompagnie(g(), bande);
  banc.setState({ possessions: possessions(membre.id) });
  if (carte) g().ouvrirLeLieu();
  return { banc, g, bande, membre };
}

const REFUS = t('compagnie.tenueParLIA', { compagnie: 'Bande' });
const intention = (type: string, args: unknown[]): Intention => ({ type, args }) as unknown as Intention;
/** L'état sans journal ni bannière de refus : ce qu'un geste refusé ne doit pas changer. */
const horsJournal = (partie: Partie): string => JSON.stringify({ ...partie.etat(), journal: undefined, lignesAuJournal: undefined, refus: undefined });
/** Les gestes humains du cas canonique sur le membre `m` et la compagnie pilotée `bande`. */
const gestes = (s: Jeu, m: string, bande: string): [string, unknown[]][] => [
  ['acheterLaCompetence', [m, 'athletisme']],
  ['renvoyerLeHeros', [m]],
  ['changerDeCompagnie', [m, s.compagnieDuGroupe]],
  ['recruterLeHeros', [engage('h-neuf'), bande]],
  ['ouvrirLaBoutique', ['echoppe-de-test', bande]],
  ['ouvrirLeMedecin', [m]],
  ['embarquer', [CHARRETTE, NAVIRE]],
  ['affecterAuRoleABord', [m, 'capitaine']],
  ['affecterALaStation', [m, 'pont']],
  ['designerLeMeneur', [m]],
  ['tenterLeTest', ['athletisme', 'intermediaire', m]],
  ['deplacerLaCargaison', ['lot-de-test', NAVIRE, 1]],
];
const endurance = (h: Combatant | undefined): number => h?.charAdvances?.endurance ?? 0;

describe('#5214 — la tenue des compagnies de l’IA', () => {
  it.each([
    ['solo', {}],
    ['hôte', { mode: 'hote', mySeat: 0 }],
  ] as const)('%s : chaque geste humain sur la compagnie pilotée est refusé, l’état inchangé ; le pilote achète encore', (_regime, net) => {
    const { g, bande, membre } = bandeRecrutee();
    const partie = creerPartie({ ...g(), net: { ...initialNet(), ...(net as Partial<NetState>) } }, { ...ENTREES_DU_BANC, catalogue: CATALOGUE });
    try {
      for (const [type, args] of gestes(partie.etat(), membre.id, bande)) {
        expect(refusDuSiege(partie.etat(), { type, args }), `${type} : l’offre`).toBe(REFUS);
        const avant = horsJournal(partie);
        partie.envoyer(intention(type, args));
        expect(texteDe(partie.etat().journal.slice(-1)[0]), type).toBe(REFUS);
        expect(horsJournal(partie), `${type} s’est joué`).toBe(avant);
      }
      const avant = horsJournal(partie);
      expect(partie.renvoyerLesHeros([membre.id], 'groupe').refus).toBe(REFUS);
      expect(partie.transfererLeReservisteSurPlace(membre.id, partie.etat().compagnieDuGroupe).refus).toBe(REFUS);
      expect(partie.installerLeReserviste(membre.id, { lieu: lieuDeTest('l1') }).refus).toBe(REFUS);
      expect(horsJournal(partie), 'une méthode de la partie s’est jouée').toBe(avant);
      expect(refusDeLIntention(partie.etat(), { type: 'acheterLaCompetence', args: ['g1', 'athletisme'] }), 'un héros du groupe').toBeNull();

      const enduranceAvant = endurance(effectifDeLaCompagnie(partie.etat(), bande)[0]);
      partie.etat().avancerLeTemps(PERIODE);
      expect(endurance(effectifDeLaCompagnie(partie.etat(), bande)[0]), 'le pilote n’a pas acheté par le plan').toBeGreaterThan(enduranceAvant);
    } finally {
      partie.fermer();
    }
  });

  it('solo, à l’écran du lieu : jouer la compagnie pilotée est refusé à l’offre comme au geste, le groupe gardé', () => {
    const { g, bande } = bandeRecrutee(true);
    const groupe = g().compagnieDuGroupe;
    expect(refusDuChoix(g(), 'ecranDuLieu', 'jouer', bande), 'l’offre').toBe(REFUS);
    g().fenetreChoisir('ecranDuLieu', 'jouer', bande);
    expect([texteDe(g().journal.slice(-1)[0]), g().compagnieDuGroupe, g().party.map((h) => h.id)]).toEqual([REFUS, groupe, ['g1']]);
  });

  it('invité : aucun siège ne se voit accorder un geste sur la compagnie pilotée', () => {
    const { g, bande, membre } = bandeRecrutee();
    const s = { ...g(), net: { ...initialNet(), mode: 'hote' as const, mySeat: 0, gmSeat: 1, ownership: { [membre.id]: 2 } } };
    for (const [type, args] of gestes(s, membre.id, bande))
      expect([0, 1, 2].filter((siege) => intentAllowedFor(s, siege, type, args)), type).toEqual([]);
  });

  it('combat contre la compagnie pilotée, sous un MJ : le membre tenu est conduit par l’IA, son jet surfacé à personne', () => {
    const { banc, g, bande, membre } = bandeRecrutee();
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, gmSeat: 1 } });
    entrerDansLaSceneConstruite(g, { scene: arene(), combat: { rencontre: 'duel', camps: { adverses: [{ compagnie: bande, membres: [membre.id] }] } } });
    const enCombat = g().battle?.combatants.find((c) => c.id === membre.id);
    expect([enCombat?.kind, compagnieParId(g(), bande)?.pilotage !== undefined]).toEqual(['ennemi', true]);
    expect([aiDriven(g(), enCombat!), jetSurfaced(g(), enCombat!)]).toEqual([true, false]);
    expect([0, 1].filter((siege) => intentAllowedFor(g(), siege, 'depenserLaDetermination', [membre.id, 'ignorerLesCritiques'])), 'sa Détermination').toEqual([]);
  });
});

/** L'arène dont la rencontre `duel` ancre son adversaire au point d'entrée `adverse`. */
function arene(): Scene {
  const s = buildScene({ id: 'arene', label: 'Arène', size: [12, 8], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour', entryPoints: { adverse: [9, 2] }, encounters: [{ id: 'duel' }] });
  return { ...s, encounters: s.encounters.map((e) => ({ ...e, adversaire: { id: 'adverse' } })) };
}
