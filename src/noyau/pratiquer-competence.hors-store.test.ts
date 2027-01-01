/**
 * Pratiquer une Compétence (EDOC 053 l.46 ; `activities.json › pratiquer-competence`) : le poste porte la
 * Compétence CHOISIE, de l'épinglage (`affecterAuRoleDeMarche`) au départ (`partirEnVoyage`, qui pose les postes
 * depuis les rôles) jusqu'à la rangée de l'Étape. Compétences offertes, dans la liste `freeSkill` de
 * l'Activité : LDB 09 l.30, l.36, l.44, l.46.
 * Sans Compétence choisie, le poste n'est pas tenu (EDOC 053 l.7).
 */
import { resolution } from '../engine/resolution.testkit';
import { testLibre } from '../engine/resolutionDActivite';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { avecActiviteRecomposee, ouvrirLeBanc, type Banc } from './banc.testkit';
import { type Scene } from './monde/scene';
import type { WorldMap } from './worldMap';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import {
  activitiesFor,
  activityById,
} from '../engine/activities';
import { competencesAPratiquer, refusCandidatActivite } from '../engine/equipageDEtape';
import { postingTenu, stageAssignmentFromRoles } from '../engine/postesDEtape';
import { refusNePeutTenter } from '../engine/skills';
import { entreeDeRefus } from '../engine/journal';
import { dataLabel } from '../data/schemas/dataLabel';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { marcheursEnVue } from './rolesDeMarche';
import { avanceEtapeCascade } from './cascade.testkit';
import type { Combatant } from '../engine/types';
import type { BatchParticipant } from './pendings/cascade';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const catalogue = () => banc.getState().catalogue;

const heros = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', label: 'Hilda', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 40, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [], movement: 4,
    skills: [{ id: 'escalade', advances: 10 }, { id: 'evaluation', advances: 0 }] as Combatant['skills'],
    ...over,
  }) as Combatant);

const scene = (id: string, label: string): Scene => Object.assign(emptyScene('scene-test', 10, 10), { id, label });
const CARTE: WorldMap = {
  id: 'carte-test', label: 'Carte de test',
  places: [
    { id: lieuDeTest('pa'), label: 'Village A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a-scene' } },
    { id: lieuDeTest('pb'), label: 'Bourg B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b-scene' } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 24, modes: ['pied'], perilDie: 0 }],
};

/** Rangée du héros dans la bande des postes de l'Étape, montée par le producteur réel : rôle épinglé
 *  (`affecterAuRoleDeMarche`), départ (`partirEnVoyage`), qui ouvre la cascade du jour, puis la Météo d'Étape jouée. */
function rangeeAuDepart(posting: Parameters<ReturnType<typeof banc.getState>['affecterAuRoleDeMarche']>[1]): BatchParticipant | undefined {
  banc.setState({ party: [heros()], journal: [], pendingCascade: null, travelPlan: null });
  banc.getState().chargerLeProjet({ scenes: [scene('lieu-a-scene', 'Village A'), scene('lieu-b-scene', 'Bourg B')], entryId: 'lieu-a-scene', worldMap: CARTE, projet: null });
  banc.getState().affecterAuRoleDeMarche('h', posting);
  banc.getState().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  const bande = () => banc.getState().pendingCascade?.participants.find((s) => s.kind === 'etapePosteEnBande');
  // La Météo d'Étape ouvre la cascade du jour ; la bande des postes la suit.
  for (let garde = 0; !bande() && garde < 10; garde++) {
    const p = banc.getState().pendingCascade;
    if (!p?.participants[p.cursor]) break;
    avanceEtapeCascade(banc.getState);
  }
  return bande()?.participants?.find((p) => p.id === 'h');
}

/** L'Activité du catalogue, relue à chaque appel : `setDataset` la remplace. */
const pratiquer = () => activityById('pratiquer-competence')!;

/** La résolution d'un Test à compétence libre parmi `libre`. */
const libreParmi = (libre: RefDesignee[]) => resolution({ libre, difficulty: 'intermediaire' });
/** Exécute `fn` avec la liste de Pratiquer éditée, posée au seam et recomposée. */
const avecListe = <T,>(liste: RefDesignee[], fn: () => T): T => avecActiviteRecomposee(banc, { ...pratiquer(), resolution: libreParmi(liste) }, fn);

describe('Pratiquer une Compétence : les Compétences offertes', () => {
  it('celles de sa fiche d’abord, une Avancée sans Augmentation fermée avec son refus', () => {
    const h = heros();
    expect(competencesAPratiquer(h, pratiquer()).slice(0, 2)).toEqual([
      { ref: { id: 'escalade' } },
      { ref: { id: 'evaluation' }, refus: refusNePeutTenter(h, { skill: { id: 'evaluation' } }) },
    ]);
  });

  it('les Compétences de base hors fiche sont offertes ouvertes, aucune Avancée hors fiche (LDB 09 l.30)', () => {
    const offertes = competencesAPratiquer(heros(), pratiquer());
    expect(offertes).toContainEqual({ ref: { id: 'orientation' } });
    const horsFiche = offertes.slice(2);
    expect(horsFiche.every((o) => catalogue()['skills.json'].find((sd) => sd.id === o.ref.id)?.acces === 'base' && !o.refus)).toBe(true);
    expect(offertes.some((o) => o.ref.id === 'metier')).toBe(false);
  });

  it('une Compétence de base GROUPÉE s’offre par chacune de ses Spécialisations, jamais nue (LDB 09 l.36, l.44)', () => {
    const offertes = competencesAPratiquer(heros({ skills: [] }), pratiquer());
    const groupees = catalogue()['skills.json'].filter((sd) => sd.acces === 'base' && poolDeSpecs(sd, catalogue()).length > 0);
    expect(groupees.map((sd) => sd.id).sort()).toEqual(['art', 'chevaucher', 'corps-a-corps', 'discretion', 'divertissement']);
    for (const sd of groupees) {
      expect(offertes.filter((o) => o.ref.id === sd.id && !o.ref.spec), sd.id).toEqual([]);
      expect(offertes.filter((o) => o.ref.id === sd.id).map((o) => o.ref.spec), sd.id).toEqual(poolDeSpecs(sd, catalogue()));
    }
  });

  it('Sigrid : Divertissement (Chant) acquise, Divertissement (Comédie) reste offerte, ouverte, et Chant une seule fois (LDB 09 l.46)', () => {
    const offertes = competencesAPratiquer(heros({ skills: [{ id: 'divertissement', spec: 'chant', advances: 8 }] as Combatant['skills'] }), pratiquer());
    expect(offertes).toContainEqual({ ref: { id: 'divertissement', spec: 'comedie' } });
    expect(offertes.filter((o) => o.ref.id === 'divertissement' && o.ref.spec === 'chant')).toEqual([{ ref: { id: 'divertissement', spec: 'chant' } }]);
  });

  it('candidat : ouvert s’il peut tenter une Compétence ; Inconscient, fermé dès le premier niveau avec sa raison', () => {
    const def = activityById('pratiquer-competence')!;
    expect(refusCandidatActivite(heros(), def)).toBeUndefined();
    const ko = heros({ conditions: [{ id: 'inconscient', value: 1 }] } as Partial<Combatant>);
    expect(competencesAPratiquer(ko, def).every((o) => o.refus)).toBe(true);
    expect(refusCandidatActivite(ko, def)).toEqual(refusNePeutTenter(ko, { action: dataLabel(def.label) }));
  });
});

describe('Pratiquer une Compétence : la liste éditée au Compendium (EDOC 053 l.46)', () => {
  it('une Compétence retirée de la liste n’est plus offerte, sur la fiche comme hors fiche', () => {
    const sansElles = testLibre(pratiquer())!.libre.filter((r) => r.id !== 'orientation' && r.id !== 'escalade');
    const offertes = avecListe(sansElles, () => competencesAPratiquer(heros(), pratiquer()));
    expect(offertes.some((o) => o.ref.id === 'orientation')).toBe(false);
    expect(offertes.some((o) => o.ref.id === 'escalade')).toBe(false);
    expect(offertes).toContainEqual({ ref: { id: 'athletisme' } });
  });

  it('une Spécialisation listée ne couvre qu’elle ; la Compétence listée sans Spécialisation les couvre toutes', () => {
    const offertes = avecListe([{ id: 'divertissement', spec: 'chant' }, { id: 'art' }], () => competencesAPratiquer(heros({ skills: [] }), pratiquer()));
    const art = catalogue()['skills.json'].find((sd) => sd.id === 'art')!;
    expect(offertes.map((o) => o.ref)).toEqual([...poolDeSpecs(art, catalogue()).map((spec) => ({ id: 'art', spec })), { id: 'divertissement', spec: 'chant' }]);
  });

  it('un rôle épinglé sur une Compétence retirée de la liste n’est plus tenu, et la liste vidée de ce qu’il peut tenter le ferme', () => {
    const h = heros();
    expect(postingTenu({ activityId: 'pratiquer-competence', freeSkill: { id: 'escalade' } })).toBe(true);
    avecListe([{ id: 'evaluation' }], () => {
      expect(postingTenu({ activityId: 'pratiquer-competence', freeSkill: { id: 'escalade' } })).toBe(false);
      expect(refusCandidatActivite(h, pratiquer())).toEqual(refusNePeutTenter(h, { action: dataLabel(pratiquer().label) }));
    });
  });
});

describe('Pratiquer une Compétence : du rôle épinglé à la rangée de l’Étape', () => {
  beforeEach(() => { reglerLaPartie('voyage-etapes', true); });

  it('Compétence choisie : la rangée de la bande la teste, elle', () => {
    const rangee = rangeeAuDepart({ activityId: 'pratiquer-competence', freeSkill: { id: 'escalade' } })!;
    expect(rangee.teste).toMatchObject({ skill: { id: 'escalade' } });
    expect(rangee.result).toBeNull();
  });

  it('Compétence choisie que le héros ne peut pas tenter : la rangée naît sans jet, n’arrête pas la journée, et son refus nommé va au journal (#3534)', () => {
    expect(rangeeAuDepart({ activityId: 'pratiquer-competence', freeSkill: { id: 'evaluation' } }), 'aucune rangée à jouer ne retient la journée').toBeUndefined();
    const refus = refusNePeutTenter(banc.getState().party[0], { skill: { id: 'evaluation' } });
    expect(banc.getState().journal, 'le refus nommé, au journal').toContainEqual(entreeDeRefus(refus));
  });
});

describe('Poste tenu : une seule source (`postingTenu`)', () => {
  beforeEach(() => banc.setState({ party: [heros()], journal: [] }));

  it('`affecterAuRoleDeMarche` refuse, et dit, Pratiquer une Compétence sans Compétence : le rôle épinglé ne bouge pas', () => {
    banc.getState().affecterAuRoleDeMarche('h', { activityId: 'recuperer' });
    banc.getState().affecterAuRoleDeMarche('h', { activityId: 'pratiquer-competence' });
    expect(banc.getState().party[0].travelRole).toEqual({ activityId: 'recuperer' });
    expect(banc.getState().refus?.raison).toEqual({ motif: 'posteNonTenu', poste: { id: 'pratiquer-competence' } });
  });

  it('un rôle épinglé que l’édition du catalogue rend non tenu n’est plus épinglé : l’Étape retombe sur le rôle inféré', () => {
    banc.getState().affecterAuRoleDeMarche('h', { activityId: 'recuperer' });
    avecActiviteRecomposee(banc, { ...activityById('recuperer')!, resolution: libreParmi([{ id: 'escalade' }]) }, () => {
      const h = banc.getState().party[0];
      const { catalogue } = banc.getState();
      const roles = (m: Combatant) => stageAssignmentFromRoles([m], activitiesFor('voyage', catalogue), catalogue);
      expect(postingTenu(h.travelRole!)).toBe(false);
      expect(roles(h).h?.activityId).not.toBe('recuperer');
      expect(roles(h)).toEqual(roles({ ...h, travelRole: undefined }));
    });
  });
});

describe('Les rôles de marche offerts à chaque membre (`marcheursEnVue`, MyEdO/game#7024)', () => {
  beforeEach(() => banc.setState({ party: [heros(), heros({ id: 'mort', dead: true })], journal: [] }));
  const roles = () => marcheursEnVue(banc.getState()).map((m) => ({ id: m.id, tenu: m.roles.filter((r) => r.tenu).map((r) => r.id) }));

  it('sans la règle des Étapes, aucun', () => {
    reglerLaPartie('voyage-etapes', false);
    expect(marcheursEnVue(banc.getState())).toEqual([]);
  });

  it('chaque vivant tient le rôle inféré tant qu’il n’en épingle aucun ; le geste d’un rôle l’épingle, celui du premier le retire', () => {
    reglerLaPartie('voyage-etapes', true);
    expect(roles()).toEqual([{ id: 'h', tenu: ['au-mieux'] }]);
    const presser = (id: string) => {
      const { geste, refus } = marcheursEnVue(banc.getState())[0].roles.find((r) => r.id === id)!;
      expect(refus).toBeNull();
      if (geste.verbe !== 'affecterAuRoleDeMarche') throw new Error(geste.verbe);
      banc.getState().affecterAuRoleDeMarche(...(geste.args as Parameters<ReturnType<typeof banc.getState>['affecterAuRoleDeMarche']>));
    };
    presser('recuperer');
    expect([roles()[0].tenu, banc.getState().party[0].travelRole]).toEqual([['recuperer'], { activityId: 'recuperer' }]);
    presser('au-mieux');
    expect([roles()[0].tenu, banc.getState().party[0].travelRole]).toEqual([['au-mieux'], undefined]);
  });

  it('Pratiquer une Compétence s’offre par chacune qu’il peut tenter, dite ; celle qu’il ne peut pas tenter ne s’offre pas', () => {
    reglerLaPartie('voyage-etapes', true);
    const pratiques = marcheursEnVue(banc.getState())[0].roles.filter((r) => r.competence !== null).map((r) => r.competence);
    const nomDe = (id: string) => refLabel('skills', { id } as RefDesignee<'skills'>, undefined, catalogue());
    const familles = marcheursEnVue(banc.getState())[0].roles;
    expect(familles.filter((r) => r.competence !== null).every((r) => r.famille === 'exercice'), 'une Compétence pratiquée est un exercice').toBe(true);
    expect(familles.find((r) => r.id === 'au-mieux')!.famille, 'le rôle au mieux n’est d’aucune famille').toBeNull();
    expect(familles.filter((r) => r.competence !== null).every((r) => !!r.effet), 'le rôle dit ce qu’il rapporte').toBe(true);
    expect(pratiques).toContain(nomDe('escalade'));
    expect(pratiques).not.toContain(nomDe('evaluation'));
  });
});
