/**
 * CE QU'UN HÔTE FAIT D'UNE PARTIE (#2928) : un jeton programmé
 * se numérote dans l'ordre d'arrivée et se reprend une fois par son numéro ; un scénario se nomme par son id du catalogue.
 */
import { afterEach, describe, it, expect } from 'vitest';
import { ErreurDeGeste, nouvellesEntrees, ouvrirAuGroupe, rouvrirLaSauvegarde, tenueDesJetons, type JeuOuvert } from './partie';
import {
  ETAT_DU_LIVRE, GROUPE_A_MODIFIER, GROUPE_DU_LIVRE, GROUPE_PSY_DU_LIVRE, LIVRE_A_UN_GROUPE, LIVRE_D_UN_HEROS, PLAN_DU_LIVRE, poserLeGroupeAModifier,
  remettreLaBibliotheque, renommerLeGroupe,
} from './catalogue.testkit';
import { bibliothequeDe, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { remplacerLaBibliotheque } from './catalogue';
import { rouvrirParLeJeu } from './sauvegardes.testkit';
import { catalogueDuBanc, JEU_DE_TEST } from '../noyau/banc.testkit';
import { etatInitialDuJeu, exporterLaSauvegarde, lireSave, pagesDeCreation, snapshotSave } from '../noyau/index';
import { memoireDuGroupe } from '../noyau/partDesCles';
import type { EntreeDuJournal } from '../engine/journal';
import { nouvelEntete, ouvrirLaPartie, scenarioDeTest } from './partieDeTest';
import { nommerLesRetraits } from './retraits';
import { OPTIONAL_RULES } from '../engine/policy';
import { PREFERENCES } from '../noyau/preferences';
import { t } from '../i18n';
import type { Livre } from '../data/schemas/catalogue/composition';
import type { Combatant, Jeton, ResultatDeLAppel, SaveGame } from '../noyau/index';
import { jetonNeuf } from '../noyau/plateforme';
import { catalogueDeLaPartie } from './contenu';
import { contenu as contenuDuCommun } from '../scenes/fixtures/contenuDuCommun';
import { jouerLeJeu, panneauDesEvenements, type PartieDeLHote } from './jouerLeJeu';
import { zonesDeLaCreation } from './creation';
import { idDEntropie } from './entropie';
import { GENRE_DU_HEROS } from '../lib/idDeHerosDuRoster';
import type { Bouton, Choix, Jeu, PanneauDeLHote } from './elements';
import { fenetreADessiner } from './gestes';
import { DES_FIXES_DEFAULT, setDesFixes } from '../engine/fixedDie';
import { zonesDeLEcran } from './ecran/ensemble';
import { PROJECTION_SANS_BORNE } from './formesDeLaProjection';
import { projeter } from './projection';
import { brouillonComplet } from '../noyau/creation/engagement.testkit';
import { brouillonDeLaPartie, gestesOfferts } from '../noyau/creation/vueDeLaCreation';
import { battleRng } from '../noyau/battleRng';
import { appliquerLInstantane, instantaneDeLaCoop } from '../noyau/coop';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import type { CreatorDraft } from '../noyau/creation/tiragesDuBrouillon';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ciblePsy } from '../engine/psych/ciblage';
import { emptyScene } from '../noyau/monde/sceneNeuve';

const CATALOGUE = catalogueDeLaPartie([]);

/** Un résultat d'appel qui programme `jetons`, chacun à son délai, entre deux événements émis. */
const programme = (...jetons: [Jeton, number][]): ResultatDeLAppel => ({
  issue: 'appliquee',
  journal: [],
  evenements: jetons.flatMap(([jeton, delai]) => [{ type: 'emis', evt: 'dice_roll', payload: undefined }, { type: 'programme', jeton, delai }] as ResultatDeLAppel['evenements']),
});

/** L'erreur que `faire` lève, `null` sans erreur. */
function erreurDe(faire: () => unknown): ErreurDeGeste | null {
  try {
    faire();
    return null;
  } catch (e) {
    if (e instanceof ErreurDeGeste) return e;
    throw e;
  }
}

describe('la tenue des jetons programmés', () => {
  it('numérote les jetons dans l’ordre d’arrivée, d’un résultat au suivant, avec leur délai', () => {
    const t = tenueDesJetons({ reprendre: () => programme() });
    expect(t.programmes(programme([jetonNeuf(), 300], [jetonNeuf(), 0]))).toEqual([{ id: 0, delai: 300 }, { id: 1, delai: 0 }]);
    expect(t.programmes(programme([jetonNeuf(), 50]))).toEqual([{ id: 2, delai: 50 }]);
  });

  it('reprend le jeton de son numéro, une fois ; un numéro inconnu ou repris se refuse en `validation`', () => {
    const repris: Jeton[] = [];
    const t = tenueDesJetons({ reprendre: (j) => (repris.push(j), programme()) });
    const [a, b] = [jetonNeuf(), jetonNeuf()];
    t.programmes(programme([a, 10], [b, 20]));
    t.reprendre(1);
    t.reprendre(0);
    expect(repris).toEqual([b, a]);
    expect(erreurDe(() => t.reprendre(0))?.categorie).toBe('validation');
    expect(erreurDe(() => t.reprendre(7))?.message).toBe('jeton inconnu : 7');
  });
});

describe('le scénario de test nommé par son id', () => {
  it('rend la fiche du catalogue, ou refuse un id inconnu en `validation`', () => {
    const [premier] = CATALOGUE;
    expect(scenarioDeTest(CATALOGUE, premier.id)).toBe(premier);
    const e = erreurDe(() => scenarioDeTest(CATALOGUE, 'zz-inconnu'));
    expect([e?.categorie, e?.message]).toEqual(['validation', 'scénario inconnu : zz-inconnu']);
  });
});

describe('l’en-tête d’une partie', () => {
  it('refuse en `validation` une règle hors du registre ou une valeur non conforme ; accepte une surcharge conforme (#1463 LD.1)', () => {
    const [premier] = CATALOGUE;
    const r = OPTIONAL_RULES[0];
    const e = erreurDe(() => nouvelEntete(CATALOGUE, premier.id, { regles: { 'regle-hors-registre': true } }));
    expect(e?.categorie).toBe('validation');
    expect(e?.message).toContain(t('refus.regleOptionnelleInconnue', { id: 'regle-hors-registre' }));
    expect(erreurDe(() => nouvelEntete(CATALOGUE, premier.id, { regles: { [r.id]: r.kind === 'flag' ? 'texte' : true } }))?.categorie).toBe('validation');
    expect(nouvelEntete(CATALOGUE, premier.id, { regles: { [r.id]: r.default } }).regles).toEqual({ [r.id]: r.default });
  });

  it('cadence et dés fixés : absents, le défaut de leur préférence ; non conformes à sa forme, refusés en `validation` (#3041)', () => {
    const [premier] = CATALOGUE;
    const defaut = (id: string) => PREFERENCES.find((p) => p.id === id)!.default;
    const e = nouvelEntete(CATALOGUE, premier.id, {});
    expect([e.cadence, e.desFixes]).toEqual([defaut('combat-cadence'), defaut('des-fixes')]);
    expect(erreurDe(() => nouvelEntete(CATALOGUE, premier.id, { cadence: 'inconnue' }))?.categorie).toBe('validation');
    expect(erreurDe(() => nouvelEntete(CATALOGUE, premier.id, { desFixes: 'oui' }))?.categorie).toBe('validation');
    expect(nouvelEntete(CATALOGUE, premier.id, { cadence: 'auto', desFixes: true })).toMatchObject({ cadence: 'auto', desFixes: true });
  });
});

describe('l’ouverture d’une partie', () => {
  it('le héros que le noyau persiste passe par le service `persisterLeHeros` que l’hôte fournit, sous le catalogue de la partie (#3041, MyEdO/game#5218)', () => {
    const persistes: [Combatant, Catalogue][] = [];
    // Hors combat : en combat, le background ne s'édite pas (`refusDuBackground`, `noyau/verrousDeFiche.ts`).
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'entrainement', { graine: 7 }), (heros, cat) => void persistes.push([heros, cat]));
    try {
      expect(partie.etat().battle, 'témoin : la partie s’ouvre hors combat').toBeFalsy();
      const id = partie.etat().party[0].id;
      partie.envoyer({ type: 'ecrireLHistorique', args: [id, { motivation: 'sigmar' }] });
      expect(persistes.map(([h]) => [h.id, h.motivation])).toEqual([[id, 'sigmar']]);
      expect(persistes[0][1], 'le catalogue de la partie').toBe(partie.etat().catalogue);
    } finally {
      partie.fermer();
    }
  });
});

describe('l’ouverture d’une partie sous la composition de son jeu (#5232, #5218)', () => {
  afterEach(remettreLaBibliotheque);

  it('un emplacement conserve l’assise du meuble privé du jeu à la lecture et à la réouverture', () => {
    const stock = catalogueDuBanc();
    const table = { ...entreeDe('props', 'table-ronde-4-tabourets', stock)!, id: 'table-privee-de-la-sauvegarde' };
    const livre = livreDe(stock);
    const catalogue = catalogueDeTest({ ...livre, 'props.json': [...(livre['props.json'] ?? []), table] });
    remplacerLaBibliotheque(bibliothequeDe(catalogue));
    const jeu = { ...JEU_DE_TEST, id: 'jeu-a-table-privee' };
    const scene = emptyScene('scene-table-privee', 6, 6);
    scene.entities.push(
      { id: 'table', kind: 'prop', pos: { x: 2, y: 3 }, decor: { id: table.id }, facing: 'N' },
      { id: 'attable', kind: 'personnage', pos: { x: 2, y: 2 }, creature: { id: 'humain' } },
    );
    scene.seatAssignments = { table: { 'place-1': { kind: 'entite', entityId: { id: 'attable' } } } };
    const save = snapshotSave({ ...etatInitialDuJeu(), scene, catalogue }, '2026-12-03T00:00:00.000Z');
    save.rules['regle-retiree-depuis-la-sauvegarde'] = true;
    const { partie, retraits } = rouvrirParLeJeu(jeu, save);
    try {
      expect(retraits?.regles).toEqual(['regle-retiree-depuis-la-sauvegarde']);
      expect(partie.etat().scene?.seatAssignments).toEqual(scene.seatAssignments);
    } finally {
      partie.fermer();
    }
  });

  it('la partie ouverte lit l’entrée que son jeu modifie, et la garde sauvée puis rouverte', () => {
    poserLeGroupeAModifier();
    const jeu: JeuOuvert = { ...JEU_DE_TEST, composition: { regles: {}, modifications: renommerLeGroupe('Groupe renommé') } };
    const { partie } = ouvrirAuGroupe(nouvellesEntrees({ graine: 1 }), jeu, () => {});
    expect(entreeDe('weaponGroups', GROUPE_A_MODIFIER, partie.etat().catalogue)?.label).toBe('Groupe renommé');
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(partie.etat(), '2026-01-01T00:00:00.000Z')), null);
    partie.fermer();
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const rouverte = rouvrirLaSauvegarde(lue, jeu, () => {}).partie;
    expect(entreeDe('weaponGroups', GROUPE_A_MODIFIER, rouverte.etat().catalogue)?.label).toBe('Groupe renommé');
    rouverte.fermer();
  });

  it('la partie ouverte lit l’entrée que le livre de son jeu ajoute', () => {
    const jeu: JeuOuvert<Livre> = { ...JEU_DE_TEST, composition: { regles: {}, livre: LIVRE_A_UN_GROUPE } };
    const { partie } = ouvrirAuGroupe(nouvellesEntrees({ graine: 1 }), jeu, () => {});
    expect(entreeDe('weaponGroups', GROUPE_DU_LIVRE, partie.etat().catalogue)?.label).toBe('Groupe du livre');
    partie.fermer();
  });
});

describe('la sauvegarde rouverte sous la composition de son jeu et les règles de la sauvegarde (MyEdO/game#5081)', () => {
  /** Le catalogue de la partie que le jeu `jeu` ouvre sous les règles `regles`. */
  const catalogueDeLaPartieDuJeu = (jeu: JeuOuvert<Livre>, regles: Record<string, unknown> = {}) => {
    const { partie } = ouvrirAuGroupe(nouvellesEntrees({ graine: 1, regles }), jeu, () => {});
    const { catalogue } = partie.etat();
    partie.fermer();
    return catalogue;
  };
  const JEU_SANS_LIVRE = { ...JEU_DE_TEST, id: 'jeu-a-livre-d-un-heros' };
  const JEU_A_LIVRE = { ...JEU_SANS_LIVRE, composition: { regles: {}, livre: LIVRE_D_UN_HEROS } };
  /** La sauvegarde d'un héros qui porte le plan de carrière, l'État et le Groupe (Cible d'une Haine) du livre. */
  const saveDuHerosDuLivre = (): SaveGame => {
    const heros = combattantDeTest({
      id: 'heros-du-livre', planDeCarriere: PLAN_DU_LIVRE, conditions: [{ id: ETAT_DU_LIVRE, value: 1 }],
      psychTraits: [{ type: 'haine', cible: ciblePsy.groupe(GROUPE_PSY_DU_LIVRE) }],
    });
    return snapshotSave({ ...etatInitialDuJeu(), party: [heros], catalogue: catalogueDeLaPartieDuJeu(JEU_A_LIVRE) }, '2026-12-04T00:00:00.000Z');
  };

  it('le catalogue de la partie rouverte porte les règles de la sauvegarde, non celles du jeu', () => {
    const r = OPTIONAL_RULES.find((x) => x.kind === 'flag')!;
    const duJeu = { ...JEU_SANS_LIVRE, composition: { regles: { [r.id]: r.default } } };
    const save = snapshotSave({ ...etatInitialDuJeu(), catalogue: catalogueDeLaPartieDuJeu(duJeu, { [r.id]: !r.default }) }, '2026-12-04T00:00:00.000Z');
    const { partie } = rouvrirParLeJeu(duJeu, save);
    try {
      expect(regle(r.id, partie.etat().catalogue)).toBe(!r.default);
    } finally {
      partie.fermer();
    }
  });

  it('le journal du groupe et celui d’une compagnie perdent l’entrée qui cite une donnée disparue, avec son repère, et la nomment (#3065)', () => {
    const fiasco = (id: string): EntreeDuJournal => ({ sorte: 'fiasco', tirage: { gravite: 'mineure', jet: 7, rangee: { category: 'imparfaiteRows', id } } });
    const connue = fiasco('mineure-lait-caille');
    const initial = etatInitialDuJeu();
    const memoire = { ...memoireDuGroupe(initial), journal: [connue, fiasco('rangee-de-la-bande')], reperesDuJournal: [{ rang: 0, heure: 5 }, { rang: 1, heure: 6 }] };
    const save = snapshotSave({
      ...initial, journal: [fiasco('rangee-du-groupe'), connue], reperesDuJournal: [{ rang: 0, heure: 1 }, { rang: 1, heure: 2 }],
      compagnies: [...initial.compagnies, { ...initial.compagnies[0], id: 'autre', memoire }], catalogue: catalogueDeLaPartieDuJeu(JEU_SANS_LIVRE),
    }, '2026-12-30T00:00:00.000Z');
    const { partie, retraits } = rouvrirParLeJeu(JEU_SANS_LIVRE, save);
    try {
      const { journal, reperesDuJournal, compagnies } = partie.etat();
      expect([journal, reperesDuJournal]).toEqual([[connue], [{ rang: 1, heure: 2 }]]);
      const bande = compagnies.find((c) => c.id === 'autre')?.memoire;
      expect([bande?.journal, bande?.reperesDuJournal]).toEqual([[connue], [{ rang: 0, heure: 5 }]]);
      expect(retraits?.journal).toEqual(['rangee-du-groupe', 'rangee-de-la-bande']);
      expect(nommerLesRetraits(retraits!)).toBe('lignes du journal citant rangee-du-groupe, rangee-de-la-bande');
    } finally {
      partie.fermer();
    }
  });

  it('le héros garde le plan de carrière, l’État et le Groupe que le livre du jeu ajoute, sans retrait', () => {
    const { partie, retraits } = rouvrirParLeJeu(JEU_A_LIVRE, saveDuHerosDuLivre());
    try {
      expect(retraits).toBeNull();
      const [heros] = partie.etat().party;
      expect([heros.planDeCarriere, heros.conditions.map((c) => c.id), heros.psychTraits]).toEqual([
        PLAN_DU_LIVRE, [ETAT_DU_LIVRE], [{ type: 'haine', cible: ciblePsy.groupe(GROUPE_PSY_DU_LIVRE) }],
      ]);
    } finally {
      partie.fermer();
    }
  });

  it('témoin : rouvert sous le jeu sans livre, le héros perd ces entrées, et les retraits les nomment', () => {
    const { partie, retraits } = rouvrirParLeJeu(JEU_SANS_LIVRE, saveDuHerosDuLivre());
    try {
      expect(retraits).toEqual({ regles: [], etats: [ETAT_DU_LIVRE], groupes: [GROUPE_PSY_DU_LIVRE], entrees: { plansDeCarriere: [PLAN_DU_LIVRE] }, profils: [] });
      const [heros] = partie.etat().party;
      expect([heros.planDeCarriere, heros.conditions, heros.psychTraits]).toEqual([undefined, [], []]);
    } finally {
      partie.fermer();
    }
  });
});

describe('la suite des brouillons de la partie, état durable du noyau (#5717)', () => {
  const G = 7;
  const N = 3;
  const tenue = (o: ReturnType<typeof ouvrirAuGroupe>): PartieDeLHote => ({ ...o, lignes: 0, jour: null });
  /** Le brouillon de la création que l'hôte ouvre sur `o` (`ouvrirLaCreation`), puis abandonne : une création à la fois. */
  const creer = (o: PartieDeLHote): CreatorDraft => {
    const { panneau } = jouerLeJeu(o, { creation: { geste: 'ouvrir', args: [] } }, null);
    const brouillon = o.partie.etat().creation?.brouillon;
    if (!panneau || !('creation' in panneau) || !brouillon) throw new Error('création non ouverte');
    jouerLeJeu(o, { creation: null }, panneau);
    return brouillon;
  };

  it('rechargée après N créations et des dés tirés, la partie crée le brouillon de rang N de sa graine, aucun des N premiers', () => {
    const o = tenue(ouvrirAuGroupe(nouvellesEntrees({ graine: G }), JEU_DE_TEST, () => {}));
    const premiers = Array.from({ length: N }, () => creer(o));
    expect(premiers, 'les N premiers, ceux de la graine de la partie').toEqual(Array.from({ length: N }, (_, i) => brouillonDeLaPartie(G, i)));
    o.partie.etat();
    battleRng().int(1, 100);
    const save = snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z');
    expect(save.tirage, 'témoin : les dés ont bougé depuis la graine').not.toBe(G);
    o.partie.fermer();
    const lue = lireSave(exporterLaSauvegarde(save), null);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const rouverte = tenue(rouvrirLaSauvegarde(lue, JEU_DE_TEST, () => {}));
    try {
      const suivant = creer(rouverte);
      expect(suivant, 'celui de la partie jamais sauvée').toEqual(brouillonDeLaPartie(G, N));
      expect(premiers.map((d) => d.seed), 'aucun des N premiers').not.toContain(suivant.seed);
    } finally {
      rouverte.partie.fermer();
    }
  });

  it('un scénario lancé après N tirages tire le rang N', () => {
    const { partie } = ouvrirAuGroupe(nouvellesEntrees({ graine: G }), contenuDuCommun, () => {});
    try {
      for (let i = 0; i < N; i++) partie.tirerUnBrouillon();
      const scenario = scenarioDeTest(CATALOGUE, 'entrainement');
      partie.lancer(lancementDuScenario(scenario, partie.etat().forgerUnId, partie.etat().catalogue));
      expect(partie.etat().scene, 'témoin : la scène lancée').not.toBeNull();
      expect(partie.tirerUnBrouillon()).toEqual(brouillonDeLaPartie(G, N));
    } finally {
      partie.fermer();
    }
  });

  it('l’instantané de l’hôte pose chez l’invité la suite de l’hôte, où s’ouvre toute création (#6048)', () => {
    const hote = ouvrirAuGroupe(nouvellesEntrees({ graine: G }), JEU_DE_TEST, () => {}).partie;
    const invite = ouvrirAuGroupe(nouvellesEntrees({ graine: G + 1 }), JEU_DE_TEST, () => {}).partie;
    try {
      hote.tirerUnBrouillon();
      const instantane = instantaneDeLaCoop(hote.etat());
      expect(appliquerLInstantane(instantane, invite.etat()).etat.suiteDesBrouillons).toEqual({ graine: G, rang: 1 });
    } finally {
      hote.fermer();
      invite.fermer();
    }
  });
});

describe('la création en cours à l’écran de l’hôte (#6048)', () => {
  const tenue = (o: ReturnType<typeof ouvrirAuGroupe>): PartieDeLHote => ({ ...o, lignes: 0, jour: null });
  const OUVRIR: Jeu = { creation: { geste: 'ouvrir', args: [] } };
  const DEMANDE: ResultatDeLAppel['evenements'] = [{ type: 'emis', evt: 'heros_a_creer', payload: undefined }];
  const HOTE = { apresLAppel: () => {}, roster: null };
  /** La création ouverte au siège 1 de `o`, hôte d'une table à deux sièges (`poserLeReseau`), l'intention jouée en son
   *  nom (`Intention.siege`). */
  const ouverteAuSiege1 = (o: PartieDeLHote) => {
    const { net } = o.partie.etat();
    o.partie.etat().poserLeReseau({ ...net, mode: 'hote', mySeat: 0, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } });
    expect(o.partie.envoyer({ type: 'ouvrirLaCreation', args: [{ idDeLEntree: idDEntropie(GENRE_DU_HEROS) }], siege: 1 }).issue, 'témoin : ouverte au siège 1').toBe('appliquee');
  };

  it('sauvée un geste joué, puis rechargée, « Nouveau héros » la reprend telle quelle à sa première page, sans tirer de brouillon', () => {
    const o = tenue(ouvrirAuGroupe(nouvellesEntrees({ graine: 7 }), JEU_DE_TEST, () => {}));
    const { panneau } = jouerLeJeu(o, OUVRIR, null);
    const { brouillon } = o.partie.etat().creation!;
    const geste = gestesOfferts(brouillon, o.partie.etat().catalogue).find((g) => g.refus === null && g.geste.geste === 'espece')!;
    jouerLeJeu(o, { creation: geste.geste }, panneau);
    const avant = o.partie.etat().creation!;
    expect(avant.brouillon, 'témoin : le geste a changé le brouillon').not.toEqual(brouillon);
    const save = snapshotSave(o.partie.etat(), '2026-12-05T00:00:00.000Z');
    o.partie.fermer();
    const lue = lireSave(exporterLaSauvegarde(save), null);
    if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
    const r = tenue(rouvrirLaSauvegarde(lue, JEU_DE_TEST, () => {}));
    try {
      const suite = r.partie.etat().suiteDesBrouillons;
      const { panneau: repris } = jouerLeJeu(r, OUVRIR, null);
      expect([r.partie.etat().creation, r.partie.etat().suiteDesBrouillons], 'la création reprise, aucun brouillon tiré').toEqual([avant, suite]);
      const z = zonesDeLaCreation(r.partie.etat(), repris && 'creation' in repris ? repris.creation : null);
      expect(z['creation.titre'].map((l) => l.texte), 'à sa première page').toEqual([expect.stringMatching(/^Race · 1\//)]);
    } finally {
      r.partie.fermer();
    }
  });

  it('un tirage de la création se joue d’un geste, dé lancé et lu ; un dé que le joueur fixe attend, chaque rangée à sa plage jouable dans la liste de la page et au dé. MyEdO/game#7883', () => {
    const o = tenue(ouvrirAuGroupe(nouvellesEntrees({ graine: 7 }), JEU_DE_TEST, () => {}));
    const zones = (panneau: PanneauDeLHote) => zonesDeLEcran(o.partie.etat(), projeter(o.partie.etat(), 0, 0, PROJECTION_SANS_BORNE), fenetreADessiner(o.partie.etat()), panneau, null, []);
    const corps = (panneau: PanneauDeLHote, id: string) => zones(panneau)['creation.corps'].find((e) => e.id === id);
    const tirer = (panneau: PanneauDeLHote) => jouerLeJeu(o, (corps(panneau, 'tirage') as Bouton).jeu, panneau);
    try {
      let { panneau } = jouerLeJeu(o, OUVRIR, null);
      ({ panneau } = tirer(panneau));
      expect([o.partie.etat().pendingCascade, corps(panneau, 'tirage')!.type], 'le dé tombé à sa place').toEqual([null, 'jet']);

      jouerLeJeu(o, { creation: null }, panneau);
      setDesFixes(true);
      ({ panneau } = jouerLeJeu(o, OUVRIR, null));
      ({ panneau } = tirer(panneau));
      const rangees = zones(panneau)['fenetre.gestes'].find((g): g is Choix => g.id === 'rangees')!.valeurs;
      const famille = (corps(panneau, 'famille') as Choix).valeurs;
      expect(famille.map((v) => v.jeu), 'témoin : plusieurs rangées, chacune à sa place dans la liste').toEqual(expect.arrayContaining(rangees.map((v) => v.jeu)));
      const voulue = famille[1];
      jouerLeJeu(o, voulue.jeu, panneau);
      expect(o.partie.etat().pendingCascade, 'la rangée posée, le jet lu').toBeNull();
      expect((corps(panneau, 'famille') as Choix).valeurs.filter((v) => v.presse).map((v) => v.libelle)).toEqual([voulue.libelle]);
    } finally {
      setDesFixes(DES_FIXES_DEFAULT);
      o.partie.fermer();
    }
  });

  it('hors du groupe (#7426) : l’écran le dit, garde la zone du groupe, nomme le PNJ, « Garder » au dernier pas ; un brouillon refusé garde sa page, un admis la ferme sans toucher le groupe', () => {
    const o = tenue(ouvrirAuGroupe(nouvellesEntrees({ graine: 7 }), JEU_DE_TEST, () => {}));
    const zones = (panneau: PanneauDeLHote) => zonesDeLEcran(o.partie.etat(), projeter(o.partie.etat(), 0, 0, PROJECTION_SANS_BORNE), null, panneau, null, []);
    const surLe = (brouillon: CreatorDraft) => {
      jouerLeJeu(o, { type: 'ouvrirLaCreation', args: [{ horsGroupe: true }, brouillon] }, null);
      expect(o.partie.etat().creation?.brouillon, 'rouverte sur le brouillon').toEqual(brouillon);
      return { creation: { page: 'presentation' as const } };
    };
    const engager: Jeu = { creation: { geste: 'engager', args: [] } };
    try {
      expect(zones(null)['groupe.heros'], 'témoin : le groupe vide a sa zone').toEqual([]);
      const { party, compagnies, possessions } = o.partie.etat();
      const refuse = surLe({ ...brouillonComplet(''), pnj: {} });
      const z = zones(refuse);
      expect([z['creation.horsGroupe'], z['groupe.heros'], z['groupe.gestes'][0].libelle, z['groupe.gestes'][0].page?.nom, z['creation.gestes'].map((b) => b.libelle)])
        .toEqual([[], [], 'Nouveau PNJ', 'Nouveau PNJ', ['Précédent', 'Garder']]);
      expect('creation.horsGroupe' in zones(null), 'la création non montrée, l’écran du groupe').toBe(false);
      expect(() => jouerLeJeu(o, engager, refuse), 'refusé, la raison dite').toThrow(ErreurDeGeste);
      expect(zones(refuse)['creation.titre'], 'la page reste ouverte').toEqual(z['creation.titre']);
      jouerLeJeu(o, { creation: null }, refuse);
      const admis = surLe(brouillonComplet());
      expect(zones(admis)['groupe.gestes'][0].libelle, 'un héros hors du groupe garde son nom').toBe('Nouveau héros');
      expect(jouerLeJeu(o, engager, admis).panneau).toBeNull();
      const apres = o.partie.etat();
      expect([apres.creation, apres.party, apres.compagnies, apres.possessions]).toEqual([null, party, compagnies, possessions]);
    } finally {
      o.partie.fermer();
    }
  });

  it('pendant qu’un autre siège crée, « Nouveau héros » est refusé avec sa raison, et un héros demandé n’ouvre rien', () => {
    const o = tenue(ouvrirAuGroupe(nouvellesEntrees({ graine: 7 }), JEU_DE_TEST, () => {}));
    try {
      ouverteAuSiege1(o);
      const etat = o.partie.etat();
      const [creer] = zonesDeLaCreation(etat, null)['groupe.gestes'];
      expect([creer.jeu, creer.refus], 'refusé, nommant le siège qui crée').toEqual([OUVRIR, t('refus.creationDejaOuverte', { siege: 'Invité' })]);
      expect(panneauDesEvenements(o, null, DEMANDE, HOTE), 'aucune création montrée').toBeNull();
      expect(o.partie.etat().creation, 'celle du siège 1 intacte').toEqual(etat.creation);
    } finally {
      o.partie.fermer();
    }
  });

  it('un héros demandé (`heros_a_creer`), le groupe avec une place, ouvre la création du siège et la montre ; demandé de nouveau, la création montrée reste à sa page', () => {
    const o = tenue(ouvrirAuGroupe(nouvellesEntrees({ graine: 7 }), JEU_DE_TEST, () => {}));
    try {
      expect(panneauDesEvenements(o, null, DEMANDE, HOTE)).toEqual({ creation: { page: null } });
      const creation = o.partie.etat().creation;
      expect(creation?.brouillon, 'la création ouverte au siège').toBeDefined();
      const montre = { creation: { page: pagesDeCreation(creation!.brouillon, o.partie.etat().catalogue)[1]! } };
      expect(panneauDesEvenements(o, montre, DEMANDE, HOTE), 'le panneau montré, inchangé').toBe(montre);
      expect(o.partie.etat().creation, 'la création intacte').toEqual(creation);
    } finally {
      o.partie.fermer();
    }
  });

  it('le groupe plein, « Nouveau héros » est refusé par le refus d’ouvrir la création, son entrée refusée', () => {
    const o = tenue(ouvrirAuGroupe(nouvellesEntrees({ graine: 7 }), JEU_DE_TEST, () => {}));
    try {
      const etat = { ...o.partie.etat(), tailleDuGroupe: 0 };
      const [creer] = zonesDeLaCreation(etat, null)['groupe.gestes'];
      expect(creer.refus).toBe(t('refus.partyFull', { max: 0 }));
    } finally {
      o.partie.fermer();
    }
  });
});
