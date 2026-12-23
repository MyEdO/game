/**
 * LES ARGUMENTS D'UNE FENÊTRE OUVERTE SE CHOISISSENT PARMI CE QUE LE VERBE ACCEPTE (#2937) : `fenetreADessiner` rend un
 * argument désigné (`DESIGNATIONS`) en `choix` des seuls éléments que la garde de son op accepte, chacun nommé. Fichier
 * à part de `gestes.hors-store.test.ts`, dont la table (`fenetres.testkit.ts`) tient le jeu branché. Un argument qui
 * désigne une ligne de l'état (ligne de butin, Blessure Critique) se choisit parmi les valeurs que le lecteur de sa
 * fenêtre nomme (`fenetreDuButin`, `OUVERTS_DU_CHOIX`). Qui tient la main se dit par son genre
 * (`proprietaireDeLaFenetre`), en mots à l'hôte texte. Un verbe de jet que son flux ferme se dessine fermé, avec ce qui
 * le ferme (`fermeturesDeLaFenetre`, #2936).
 */
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, vi } from 'vitest';
import {
  DESIGNATIONS,
  chargerLaSave,
  creerPartie,
  etatInitialDuJeu,
  snapshotSave,
  type Designation,
  type EntreesDeLaPartie,
  type Jeu,
  type JeuDuNoyau,
  type Partie,
} from '../noyau/index';
import { auContact, heroDuDuel } from '../noyau/combatDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { fenetreADessiner, type ArgumentDuGeste } from './gestes';
import { proprietaireDeLaFenetre } from './projection';
import { t } from '../i18n';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';
import { projeter, rendreLaVue } from '../../hotes/texte/vue';
import { choixDePaieOuverts } from '../noyau/shipCrew';
import { dayIndex, joursParSemaine } from '../engine/clock';
import { jaugeDuMoral, payChoices } from '../engine/crewMorale';
import { facteurDeLaJauge } from '../engine/jauges';
import { locationLabel, type Trauma } from '../engine/types';
import { flowStakeRef } from '../data';
import { catalogueDeLaPartie } from './contenu';
import { contenu as contenuDuCommun } from '../scenes/fixtures/contenuDuCommun';
import { composerLeJeu } from './catalogue';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { naitreDOffice } from '../noyau/cascade.testkit';

const CATALOGUE = catalogueDeLaPartie([]);

/** L'état de la partie `dome` (graine 7) à son lancement, la pause de début de Round ouverte. */
function auDebutDuRound<T>(faire: (etat: JeuDuNoyau) => T): T {
  const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
  try {
    return faire(partie.etat());
  } finally {
    partie.fermer();
  }
}

/** L'argument `nom` du geste `verbe` de la fenêtre que `etat` dessine, ou du geste de clé `verbe` (`cleDuGeste`). */
function argumentDe(etat: Jeu, verbe: string, nom: string): ArgumentDuGeste {
  const geste = fenetreADessiner(etat)?.gestes.find((g) => g.cle === verbe) ?? fenetreADessiner(etat)?.gestes.find((g) => g.verbe === verbe);
  const a = geste?.arguments.find((x) => x.nom === nom);
  if (!a) throw new Error(`${verbe}.${nom} absent de la fenêtre ${fenetreADessiner(etat)?.titre ?? 'fermée'}`);
  return a;
}


describe('une fenêtre ouverte n’offre que ce que son verbe accepte', () => {
  it('Début du round (dome) : promouvoir et préempter n’offrent que des héros, chacun nommé', { timeout: 120_000 }, () => {
    auDebutDuRound((etat) => {
      const b = etat.battle!;
      expect(b.combatants.some((c) => c.kind !== 'heros'), 'témoin : le dome a des ennemis').toBe(true);
      const camp = (id: unknown) => b.combatants.find((c) => c.id === id)?.kind;
      const promouvoir = argumentDe(etat, 'fenetreChoisir@debutDuRound#promouvoir', 'valeur');
      expect(promouvoir.saisie).toBe('choix');
      expect(promouvoir.valeurs!.length, 'témoin : un héros peut agir en premier').toBeGreaterThan(0);
      expect(promouvoir.valeurs!.map((v) => camp(v.valeur)), 'promouvoir offre un non-héros').toEqual(promouvoir.valeurs!.map(() => 'heros'));
      expect(promouvoir.valeurs!.every((v) => v.libelle === b.combatants.find((c) => c.id === v.valeur)!.label)).toBe(true);
      expect(argumentDe(etat, 'fenetreChoisir@debutDuRound#viser', 'valeur').valeurs, 'sans tireur, aucune visée ne s’offre').toEqual([]);
      expect(fenetreADessiner(etat)!.gestes.find((g) => g.verbe === 'fenetreValider')!.rendu).toBe('bouton');
    });
  });

  it('Victoire : dépecer se choisit parmi les vaincues à profil de récolte, nommées', { timeout: 120_000 }, () => {
    auDebutDuRound((etat) => {
      const victoire: Jeu = {
        ...etat,
        pendingRoundStart: null,
        battle: { ...etat.battle!, over: 'victoire' },
        pendingVictory: { xp: {}, gold: { gold: 0, silver: 0, brass: 0 }, gear: [], defeated: [{ nom: fixtureText('Griffon'), count: 1, creatureId: 'griffon', enVue: true }, { nom: fixtureText('Humain'), count: 1, creatureId: 'humain', enVue: true }, { nom: fixtureText('Pillard'), count: 2, enVue: true }], harvested: [], pertes: [], destinataires: {} },
      };
      const depecer = argumentDe(victoire, 'fenetreChoisir@victoire#depecer', 'valeur');
      expect(depecer.saisie).toBe('choix');
      expect(depecer.valeurs!.map((v) => [v.valeur, v.libelle])).toEqual([['griffon', 'Griffon']]);
    });
  });
});

describe('une fenêtre de combat ne désigne que les combattants que son verbe accepte (#3328)', () => {
  const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };
  /** Le duel au contact : le héros `H` face à l'ennemi `E`, les autres ennemis hors de combat. */
  function leDuel() {
    const ouverture = creerPartie(etatInitialDuJeu(), ENTREES);
    ouverture.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
    naitreDOffice(() => ouverture.etat());
    ouverture.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
    const garde = ouverture.etat();
    ouverture.fermer();
    const { H, E, patch } = auContact(garde);
    return { H, E, etat: { ...garde, ...patch } as Jeu };
  }
  const valeurs = (a: ArgumentDuGeste) => [a.saisie, a.valeurs?.map((v) => [v.valeur, v.libelle])];

  it('le combat monté vise le cavalier ou sa monture, rien d’autre', { timeout: 120_000 }, () => {
    const { E, etat } = leDuel();
    const monture = etat.battle!.combatants.find((c) => c.kind === 'ennemi' && c.id !== E.id)!;
    const couple: Jeu = { ...etat, pendingMountTarget: { riderId: E.id, mountId: monture.id } };
    expect(valeurs(argumentDe(couple, 'fenetreChoisir', 'valeur'))).toEqual(['choix', [[E.id, E.label], [monture.id, monture.label]]]);
  });
});

describe('un argument qui désigne une ligne se choisit parmi les lignes que sa fenêtre nomme', () => {
  const lignes = (a: ArgumentDuGeste) => [a.saisie, a.valeurs?.map((v) => [v.valeur, v.libelle])];
  const gear = [{ uid: 'L0', label: 'Épée', magic: false, effect: { type: 'giveTrapping', objet: { id: 'epee' } } }, { uid: 'L1', label: 'Bouclier', magic: false, effect: { type: 'giveTrapping', objet: { id: 'bouclier' } } }] as never;
  const nommees = ['choix', [['L0', 'Épée'], ['L1', 'Bouclier']]];

  it('Victoire : attribuer et évaluer désignent une ligne du butin, l’évaluation porte sur la victoire', { timeout: 120_000 }, () => {
    auDebutDuRound((etat) => {
      const victoire: Jeu = { ...etat, pendingRoundStart: null, battle: { ...etat.battle!, over: 'victoire' }, pendingVictory: { xp: {}, gold: { gold: 0, silver: 0, brass: 0 }, gear, defeated: [], harvested: [], pertes: [], destinataires: {} } };
      expect(lignes(argumentDe(victoire, 'fenetreChoisir@victoire#ligne', 'valeur'))).toEqual(nommees);
      expect(lignes(argumentDe(victoire, 'evaluerLObjet', 'aEvaluer'))).toEqual(nommees);
      const sansLigne: Jeu = { ...victoire, pendingVictory: { ...victoire.pendingVictory!, gear: [] } };
      expect(fenetreADessiner(sansLigne)!.gestes.filter((g) => !g.ouvert).map((g) => g.cle), 'sans ligne ni créature à dépecer, rien à attribuer, dépecer ni évaluer').toEqual(['fenetreChoisir@victoire#ligne', 'fenetreChoisir@victoire#depecer', 'evaluerLObjet']);
    });
  });

  it('Butin hors combat : attribuer désigne une ligne du butin, l’évaluation porte sur le butin', { timeout: 120_000 }, () => {
    auDebutDuRound((etat) => {
      const butin: Jeu = { ...etat, pendingRoundStart: null, battle: null, pendingLoot: { title: 'Coffre', gear } };
      expect(lignes(argumentDe(butin, 'fenetreChoisir@butin#ligne', 'valeur'))).toEqual(nommees);
      expect(lignes(argumentDe(butin, 'evaluerLObjet', 'aEvaluer'))).toEqual(nommees);
    });
  });

  it('Butin : evaluerLObjet offre chaque ligne, fermée par le refus de l’Évaluation quand aucun mode ne l’évalue', { timeout: 120_000 }, () => {
    auDebutDuRound((etat) => {
      const jour = dayIndex(etat.gameTime);
      const manquee = [{ uid: 'L0', label: 'Épée', magic: false, effect: { type: 'giveTrapping', objet: { id: 'epee' }, identified: false, appraiseTriedDay: jour } }, { uid: 'L1', label: 'Bouclier', magic: false, effect: { type: 'giveTrapping', objet: { id: 'bouclier' }, identified: false } }] as never;
      const butin: Jeu = { ...etat, pendingRoundStart: null, battle: null, pendingLoot: { title: 'Coffre', gear: manquee } };
      expect(butin.party.some((h) => (h.talents ?? []).some((x) => x.talentId === 'detection-d-artefact')), 'témoin : aucun détecteur').toBe(false);
      expect(argumentDe(butin, 'evaluerLObjet', 'aEvaluer').valeurs!.map((v) => [v.valeur, v.refus])).toEqual([['L0', t('refus.evaluationARetenter', { objet: 'Épée', jours: 1 })], ['L1', null]]);
    });
  });

  it('Bande de Peur : la Détermination offre l’immunité au porteur de chaque rangée, fermée par son refus (LDB 17 l.59)', { timeout: 120_000 }, () => {
    auDebutDuRound((etat) => {
      const [h1, h2] = etat.party;
      const sansPoint = { ...etat, battle: { ...etat.battle!, combatants: etat.battle!.combatants.map((c) => (c.id === h2.id ? { ...c, resolve: 0 } : c)) } };
      const rangee = (id: string, result: unknown = null) => ({ id, interactive: true, base: 50, target: 50, result });
      const bande = (rangees: unknown[]): Jeu => ({ ...sansPoint, pendingRoundStart: null, pendingCascade: { title: 'Peur', cursor: 0, seq: 1, purpose: 'test', participants: [{
        id: 'bande-peur', kind: 'psychologieDeCombat', label: 'Peur', aggregate: 'none', groupOwner: true, result: null, participants: rangees,
        psychologieDeCombat: { kind: 'peur', sourceId: 'e1', sourceName: fixtureText('Bête'), indice: 2, round: 1 },
      }] } } as never);
      const porteur = argumentDe(bande([rangee(h1.id), rangee(h2.id)]), 'depenserLaDetermination', 'combattantId');
      expect(porteur.valeurs!.map((v) => [v.valeur, v.libelle, v.refus])).toEqual([[h1.id, h1.label, null], [h2.id, h2.label, t('refus.sansDetermination')]]);
      expect(argumentDe(bande([rangee(h1.id)]), 'depenserLaDetermination', 'option').valeurs!.map((v) => v.valeur)).toEqual(['immuniserALaPsychologie']);
      const jetee = fenetreADessiner(bande([rangee(h1.id, { roll: 30, target: 50, sl: 2, success: true })]))!.gestes.find((g) => g.verbe === 'depenserLaDetermination')!;
      expect(jetee.arguments.find((x) => x.nom === 'combattantId')!.valeurs!.map((v) => v.refus), 'le jet tombé, la Peur a pesé').toEqual([t('refus.jetFerme.jetLance')]);
    });
  });

  it('Infirmerie : une opération restaurée présente la même Blessure Critique, nommée avec sa Localisation', { timeout: 120_000 }, () => {
    const historique = auDebutDuRound((etat) => {
      const traumas: Trauma[] = [
        { uid: 'trauma-1', label: 'Bras broyé', location: 'brasG', needsSurgery: true },
        { uid: 'trauma-2', label: 'Crâne fendu', location: 'tete', needsSurgery: true },
        { uid: 'trauma-3', label: 'Doigt perdu', location: 'brasD' },
      ];
      const patient = { ...etat.party[0], traumas };
      const surgery = {
        kind: 'chirurgie', difficulty: 'intermediaire', healerName: fixtureText('Berta'), skill: 40, intBonus: 3,
        traumaUid: 'trauma-2', drCible: 5, cumDR: 0, stake: flowStakeRef('chirurgie-test'),
      } as const;
      return snapshotSave({
        ...etat, pendingRoundStart: null, battle: null, party: [patient, ...etat.party.slice(1)],
        medic: { patientId: patient.id, surgery },
      }, '2026-11-22T00:00:00.000Z');
    });
    const { etat, regles } = chargerLaSave(historique);
    const partie = creerPartie(etat, { graine: 7, catalogue: composerLeJeu({ regles }), cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} });
    try {
      const infirmerie = partie.etat();
      const plaies = infirmerie.party[0].traumas!;
      const bras = plaies.find((p) => p.location === 'brasG')!;
      const crane = plaies.find((p) => p.location === 'tete')!;
      expect(infirmerie.prochainId).toBe(historique.data.prochainId + 2);
      expect(infirmerie.medic!.surgery!.traumaUid).toBe(crane.uid);
      const plaie = argumentDe(infirmerie, 'fenetreChoisir@infirmerie#plaie', 'valeur');
      expect(lignes(plaie)).toEqual(['choix', [
        [bras.uid, t('medic.plaie', { plaie: 'Bras broyé', localisation: locationLabel('brasG') })],
        [crane.uid, t('medic.plaie', { plaie: 'Crâne fendu', localisation: locationLabel('tete') })],
      ]]);
      expect(plaie.valeur, 'la plaie visée est la valeur courante').toBe(crane.uid);
      const choix = (cle: string) => fenetreADessiner(infirmerie)!.gestes.find((g) => g.cle === cle);
      expect(choix('fenetreChoisir@infirmerie#patient')?.reglage, 'le patient se reprend (`reprenable`) : une option de la fenêtre').toBe(true);
      expect(choix('fenetreChoisir@infirmerie#plaie')?.reglage, 'la plaie se reprend (`reprenable`)').toBe(true);
      expect(choix('fenetreChoisir@infirmerie#abandon')?.reglage, 'l’abandon clôt l’opération (`clot`) : un pas de la fenêtre').toBe(false);
    } finally {
      partie.fermer();
    }
  });

  it('Conseil de bord : la paie se choisit parmi les choix ouverts, chacun nommé par son facteur', { timeout: 120_000 }, () => {
    auDebutDuRound((etat) => {
      const conseil = (wageBrass: number): Jeu => ({ ...etat, battle: null, pendingRoundStart: null, vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() } as never, pendingCouncil: { phase: 'choix', wageBrass, today: joursParSemaine() } as never });
      for (const c of [conseil(0), conseil(1_000_000)]) {
        const paie = argumentDe(c, 'fenetreChoisir', 'valeur');
        expect(paie.saisie).toBe('choix');
        expect(paie.valeurs!.map((v) => [v.valeur, v.libelle])).toEqual(payChoices().map(({ factorId }) => [factorId, facteurDeLaJauge(jaugeDuMoral(etat.catalogue), factorId).label]));
        expect(paie.valeurs!.filter((v) => v.refus === null).map((v) => v.valeur), 'les choix ouverts, les autres disent leur refus').toEqual(choixDePaieOuverts(c));
      }
      expect(choixDePaieOuverts(conseil(0)).length, 'témoin : sans gages, chaque choix est ouvert').toBeGreaterThan(choixDePaieOuverts(conseil(1_000_000)).length);
    });
  });

  it('Semaine en mer : chaque choix vise le héros de sa rangée (`pid`), saisi parmi ceux auxquels il ouvre une valeur ; l’hôte valide', { timeout: 120_000 }, () => {
    auDebutDuRound((etat) => {
      const [a, ...autres] = etat.party;
      const semaine: Jeu = { ...etat, battle: null, pendingRoundStart: null, party: [a, ...autres.map((h) => ({ ...h, dead: true }))], vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), cargo: [] } as never, pendingSeaActivities: { picks: { [a.id]: { activityId: 'commerce-opportunite' } }, day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] } } };
      const fenetre = fenetreADessiner(semaine)!;
      expect(fenetre.gestes.map((g) => g.cle)).toEqual(['fenetreChoisir@activitesEnMer#activite', 'fenetreChoisir@activitesEnMer#investir', 'fenetreChoisir@activitesEnMer#cacher', 'fenetreValider@activitesEnMer']);
      expect(lignes(argumentDe(semaine, 'fenetreChoisir@activitesEnMer#activite', 'pid')), 'le seul héros vivant').toEqual(['choix', [[a.id, a.label]]]);
      expect(lignes(argumentDe(semaine, 'fenetreChoisir@activitesEnMer#investir', 'pid')), 'la mise ne s’ouvre qu’au Commerce d’opportunité').toEqual(['choix', [[a.id, a.label]]]);
      expect(argumentDe(semaine, 'fenetreChoisir@activitesEnMer#cacher', 'pid').valeurs, 'aucune Cartographie : aucune planque').toEqual([]);
      expect(fenetre.gestes.find((g) => g.cle === 'fenetreValider@activitesEnMer')!.rendu).toBe('bouton');
    });
  });

  it('Fin de séance : les cases du groupe, celles de chaque héros (`pid`), sa validation et sa sortie', { timeout: 120_000 }, () => {
    auDebutDuRound((etat) => {
      const seance: Jeu = { ...etat, battle: null, pendingRoundStart: null, finDeSeance: { heros: {}, groupe: {} } };
      const fenetre = fenetreADessiner(seance)!;
      expect(fenetre.gestes.map((g) => g.cle)).toEqual([
        'fenetreChoisir@finDeSeance#ambitionCourte', 'fenetreChoisir@finDeSeance#ambitionLongue', 'fenetreChoisir@finDeSeance#ambitionPersonnelleCourte',
        'fenetreChoisir@finDeSeance#ambitionPersonnelleProgres', 'fenetreChoisir@finDeSeance#ambitionPersonnelleLongue', 'fenetreChoisir@finDeSeance#motivation',
        'fenetreValider@finDeSeance', 'fenetreFermer@finDeSeance',
      ]);
      expect(lignes(argumentDe(seance, 'fenetreChoisir@finDeSeance#motivation', 'pid')), 'chaque héros du groupe').toEqual(['choix', seance.party.map((h) => [h.id, h.label])]);
    });
  });
});

describe('qui tient la main se dit par son genre, nommé sans id', () => {
  it('aucun sans propriétaire, tous pour `*`, le porteur nommé, `null` pour un id que l’état ne nomme pas', { timeout: 120_000 }, () => {
    auDebutDuRound((etat) => {
      const heros = etat.party[0];
      expect([undefined, null, '*', heros.id, 'sans-porteur'].map((id) => proprietaireDeLaFenetre(etat, id))).toEqual([
        { genre: 'aucun' }, { genre: 'aucun' }, { genre: 'tous' }, { genre: 'porteur', nom: heros.label }, { genre: 'porteur', nom: null },
      ]);
      expect(fenetreADessiner(etat)!.proprietaire, 'la pause de début de Round est à tous').toEqual({ genre: 'tous' });
    });
  });

  it('l’hôte texte le dit en mots du catalogue : « (à tous) », « (à l’hôte) », le nom du porteur', { timeout: 120_000 }, () => {
    auDebutDuRound((etat) => {
      const p = projeter(etat, 0, 0);
      const ligne = (proprietaire: NonNullable<typeof p.fenetre>['proprietaire']) => rendreLaVue({ ...p, fenetre: { ...p.fenetre!, proprietaire } }).find((l) => l.startsWith('fenêtre '));
      expect(ligne(p.fenetre!.proprietaire)).toContain(`(à ${t('ecran.proprietaire.tous')})`);
      expect(ligne({ genre: 'aucun' })).toContain(`(à ${t('ecran.proprietaire.aucun')})`);
      expect(ligne({ genre: 'porteur', nom: 'Berta' })).toContain('(à Berta)');
      expect(ligne({ genre: 'porteur', nom: null })).toContain(`(à ${t('ecran.proprietaire.sansNom')})`);
    });
  });
});

describe('un verbe de jet que son flux ferme ne se dessine pas, et dit pourquoi (#2936)', () => {
  const ENTREES: EntreesDeLaPartie = { graine: 7, get catalogue() { return composerLeJeu({ regles: {} }); }, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };
  /** Le geste d'identité `cle` (`cleDuGeste`) de la fenêtre que `partie` dessine. */
  const geste = (partie: Partie, cle: string) => {
    const g = fenetreADessiner(partie.etat())?.gestes.find((x) => x.cle === cle);
    if (!g) throw new Error(`${cle} absent de la fenêtre`);
    return { ouvert: g.ouvert, raison: g.raison };
  };

  it('attaque du duel : avant le jet, ni clôture ni dé fixé ; après, ni jet ni Localisation', { timeout: 120_000 }, () => {
    const ouverture = creerPartie(etatInitialDuJeu(), ENTREES);
    ouverture.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
    naitreDOffice(() => ouverture.etat());
    ouverture.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
    const garde = ouverture.etat();
    ouverture.fermer();
    const { E, patch } = auContact(garde);
    const partie = creerPartie({ ...garde, ...patch }, ENTREES);
    try {
      partie.envoyer({ type: 'cliquerLaCase', args: [{ ...E.pos! }, E.id, { confirm: true }] });
      expect(geste(partie, 'jetLancer@attaque')).toEqual({ ouvert: true, raison: null });
      expect(geste(partie, 'jetRegler@attaque#localisation')).toEqual({ ouvert: true, raison: null });
      expect(geste(partie, 'jetImposerLeResultat@attaque')).toEqual({ ouvert: false, raison: t('refus.jetFerme.jetNonLance') });
      expect(geste(partie, 'jetValider@attaque')).toEqual({ ouvert: false, raison: t('refus.jetFerme.jetNonLance') });
      partie.envoyer({ type: 'jetLancer', args: ['attaque'] });
      expect(geste(partie, 'jetLancer@attaque')).toEqual({ ouvert: false, raison: t('refus.jetFerme.jetLance') });
      expect(geste(partie, 'jetAnnuler@attaque')).toEqual({ ouvert: false, raison: t('refus.jetFerme.jetLance') });
      expect(geste(partie, 'jetRegler@attaque#localisation').ouvert, 'la Localisation se vise avant le jet').toBe(false);
      expect(geste(partie, 'jetImposerLeResultat@attaque')).toEqual({ ouvert: true, raison: null });
      expect(geste(partie, 'jetValider@attaque')).toEqual({ ouvert: true, raison: null });
    } finally {
      partie.fermer();
    }
  });
});

describe('une fenêtre nomme les ids d’une désignation sur une seule lecture de l’état (#3975)', () => {
  it('chaque désignation lue rend son nommage une fois, qui nomme tous ses ids', () => {
    const lectures = new Map<string, { lues: number; nommes: number }>();
    for (const [cle, designation] of Object.entries(DESIGNATIONS) as [string, Designation][]) {
      const nom = designation.nom;
      vi.spyOn(designation, 'nom').mockImplementation((s) => {
        const compte = lectures.get(cle) ?? lectures.set(cle, { lues: 0, nommes: 0 }).get(cle)!;
        compte.lues += 1;
        const nommer = nom(s);
        return (id) => {
          compte.nommes += 1;
          return nommer(id);
        };
      });
    }
    auDebutDuRound((etat) => fenetreADessiner(etat));
    const surUneLecture = [...lectures].filter(([, c]) => c.nommes > c.lues);
    expect(surUneLecture.length, `lectures : ${JSON.stringify([...lectures])}`).toBeGreaterThan(0);
  });
});
