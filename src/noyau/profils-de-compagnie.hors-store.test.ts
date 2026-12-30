/**
 * Le profil de campagne d'une compagnie de l'IA (MyEdO/game#5214, design v3 D4) : le jeu déclare ses profils par id, la
 * frontière de l'ouverture les juge (`refusDuProfil`), une compagnie créée sous un profil en porte le pilotage daté du
 * moment de jeu, et la sauvegarde rouverte perd le pilotage d'un profil que le jeu ne déclare plus.
 *
 * Catalogue et profils DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { compagnieParId } from './compagnies';
import { chargerLaSave, lireSave, snapshotSave, type SaveGame } from './persistance/save';
import { nommerLesRetraits } from './persistance/elagage';
import { refusDuProfil, type ProfilDeCompagnie, type RecrueDuProfil } from './profilsDeCompagnie';
import { ouvrirAuGroupe, rouvrirLaSauvegarde, type JeuOuvert } from '../hote/partie';
import { formulaSchema } from '../data/schemas/grammaire/valeurs/formules';
import { catalogueDeTest, livreDe, MAINS_NUES_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { t } from '../i18n';
import { jeuBranche } from './branchement';
import type { EtatDeJeu } from './etat';
import type { RuleValue } from '../engine/policy';
import type { WorldMap } from './worldMap';
import type { Livre } from '../data/schemas/catalogue/composition';
import { emptyScene } from './monde/scene';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { refusDeRecruter } from './partyFlow';
import { herosDeLEngagement, type FicheDeCreature } from './creation/engagement';
import { fabriqueLocale } from '../engine/fabriqueDId';
import { cleDeProgression } from '../engine/modeleDeProgression';
import { poserLeLancement } from './lancementDeScenario';
import { LIVRE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import type { RaisonDuRefus } from '../engine/journal';

const SOURCE = { book: 'livre-de-base' as const, page: 1 };
const CATALOGUE = catalogueDeTest({
  'reglesOptionnelles.json': [
    { id: 'creation-5e', type: 'reglesOptionnelles', label: 'Création 5e', citation: 'CRB 006 l.7', group: 'Création', kind: 'flag', default: false },
  ],
  'carrieres-aleatoires.json': [{
    id: 'humain', type: 'carrieres-aleatoires', kind: 'colonne', label: 'Carrières humaines', source: SOURCE,
    die: { n: 1, sides: 2 }, entries: [{ id: 'chasseur', min: 1, max: 2 }],
  }],
  'careers.json': (['chasseur', 'alchimiste'] as const).map((id) => ({ id, type: 'careers' as const, label: id, class: { id: 'citadins' as const }, source: SOURCE })),
  'species.json': [{
    id: 'humains-reiklander', type: 'species', label: 'Humains', source: SOURCE, refChar: { id: 'humain' }, refCareer: { id: 'humain' },
    movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, skills: [], talents: [], grantGroups: [],
    baseChar: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0,
      dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
  }],
  'plans-de-carriere.json': (['chasseur', 'alchimiste'] as const).map((id) => ({
    id, type: 'plans-de-carriere' as const, label: id, maison: 'plan de test', carriere: { id }, talents: {}, skills: {}, characteristics: {}, equipement: {},
  })),
});

/** La carrière de fixture que le livre `LIVRE_A_CARRIERE_FERMEE` ajoute : hors de toute table d'espèce et sans `races`,
 *  fermée à toute espèce (`carriereOuverteA`). LDB 05 l.208, l.310-312 ; CRB 013 l.7 */
const CARRIERE_FERMEE = 'carriere-fermee-du-livre-des-profils';
const LIVRE_A_CARRIERE_FERMEE = {
  'careers.json': [{ id: CARRIERE_FERMEE, type: 'careers', label: 'Carrière fermée', desc: 'Carrière de fixture.', class: { id: 'citadins' }, source: SOURCE }],
  'careerLevels.json': ([
    [1, ['capacite-de-combat', 'endurance', 'force-mentale']], [2, ['capacite-de-tir']], [3, ['initiative']], [4, ['sociabilite']],
  ] as const).map(([level, characteristics]) => ({
    id: `${CARRIERE_FERMEE}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, source: SOURCE, carriere: { id: CARRIERE_FERMEE }, niveau: level,
    skills: [], talents: [], characteristics, statut: { tier: 'argent', standing: level }, trappings: [],
  })),
} as const;

const RECRUE: RecrueDuProfil = { carriere: 'chasseur', espece: 'humains-reiklander', plan: 'chasseur', budget: { px: 300, argent: { gold: 1, silver: 0, brass: 0 } } };
const PROFIL: ProfilDeCompagnie = { effectif: 1, recrues: [RECRUE], periode: 7 * 24 * 60, recompense: { bareme: 'bonus', value: 30 } };
/** La dernière compagnie créée. */
const derniere = (s: Pick<EtatDeJeu, 'compagnies'>) => s.compagnies[s.compagnies.length - 1];
const avec = (recrue: Partial<RecrueDuProfil>): ProfilDeCompagnie => ({ ...PROFIL, recrues: [{ ...RECRUE, ...recrue }] });
/** Le refus du budget `px`, `or`, `argent`, `cuivre` de la recrue chasseur. */
const budgetRefuse = (px: number, or: number, argent: number, cuivre: number): RaisonDuRefus =>
  ({ motif: 'budgetDeLaRecrue', carriere: { id: 'chasseur' }, raison: { motif: 'budgetInvalide', px, argent: { gold: or, silver: argent, brass: cuivre } } });

describe('la frontière du profil de compagnie', () => {
  it('admet un profil dont recrues, période et récompense tiennent', () => {
    expect(refusDuProfil(PROFIL, CATALOGUE, null)).toBeNull();
    const aNiveaux = catalogueDeTest({ ...livreDe(CATALOGUE), 'careerLevels.json': [{
      id: 'chasseur-2', type: 'careerLevels', label: 'Chasseur', source: SOURCE, carriere: { id: 'chasseur' }, niveau: 2,
      skills: [], talents: [], characteristics: [], statut: { tier: 'argent', standing: 1 }, trappings: [],
    }] });
    expect(refusDuProfil({ ...PROFIL, recrues: [{ carriere: 'chasseur', niveau: 2 }] }, aNiveaux, null), 'au niveau où elle entre').toBeNull();
  });

  it.each([
    ['carrière inconnue', avec({ carriere: 'agitateur', plan: undefined }), { motif: 'carriereInconnue', id: 'agitateur' }],
    ['espèce inconnue', avec({ espece: 'humains-tileens' }), { motif: 'especeInconnue', id: 'humains-tileens' }],
    ['carrière hors de la colonne privée', avec({ carriere: 'alchimiste', plan: undefined }), { motif: 'especeSansCarriere', espece: { id: 'humains-reiklander' }, carriere: { id: 'alchimiste' } }],
    ['plan inconnu', avec({ plan: 'chamane' }), { motif: 'planInconnu' }],
    ['plan d’une autre carrière', avec({ plan: 'alchimiste' }), { motif: 'planHorsCarriere', plan: { id: 'alchimiste' }, carriere: { id: 'chasseur' } }],
    ['niveau absent de sa carrière', { ...PROFIL, recrues: [{ carriere: 'chasseur', niveau: 9 }] }, { motif: 'niveauHorsCarriere', carriere: { id: 'chasseur' }, niveau: 9 }],
    ['PX négatifs', avec({ budget: { px: -1, argent: { gold: 0, silver: 0, brass: 0 } } }), budgetRefuse(-1, 0, 0, 0)],
    ['argent négatif', avec({ budget: { px: 0, argent: { gold: 0, silver: 0, brass: -1 } } }), budgetRefuse(0, 0, 0, -1)],
    ['PX fractionnaires', avec({ budget: { px: 300.5, argent: { gold: 0, silver: 0, brass: 0 } } }), budgetRefuse(300.5, 0, 0, 0)],
    ['or fractionnaire', avec({ budget: { px: 0, argent: { gold: 0.5, silver: 0, brass: 0 } } }), budgetRefuse(0, 0.5, 0, 0)],
    ['PX non numériques', avec({ budget: { px: NaN, argent: { gold: 0, silver: 0, brass: 0 } } }), budgetRefuse(NaN, 0, 0, 0)],
    ['effectif non entier', { ...PROFIL, effectif: 0.5 }, { motif: 'profilEffectif', recrues: 1, effectif: 0.5 }],
    ['effectif nul', { ...PROFIL, effectif: 0 }, { motif: 'profilEffectif', recrues: 1, effectif: 0 }],
    ['effectif négatif', { ...PROFIL, effectif: -3 }, { motif: 'profilEffectif', recrues: 1, effectif: -3 }],
    ['effectif infini', { ...PROFIL, effectif: Infinity }, { motif: 'profilEffectif', recrues: 1, effectif: Infinity }],
    ['effectif au-delà des recrues', { ...PROFIL, effectif: 2 }, { motif: 'profilEffectif', recrues: 1, effectif: 2 }],
    ['engin de siège inconnu', { ...PROFIL, engins: ['tour-de-siege' as never] }, { motif: 'enginInconnu', id: 'tour-de-siege' }],
    ['véhicule inconnu', { ...PROFIL, vehicules: ['tapis-volant' as never] }, { motif: 'vehiculeInconnu', id: 'tapis-volant' }],
    ['métier accueilli inconnu', { ...PROFIL, accueille: ['general-d-auberge' as never] }, { motif: 'carriereInconnue', id: 'general-d-auberge' }],
    ['période nulle', { ...PROFIL, periode: 0 }, { motif: 'profilPeriode', periode: 0 }],
    ['période non entière', { ...PROFIL, periode: 0.5 }, { motif: 'profilPeriode', periode: 0.5 }],
    ['période infinie', { ...PROFIL, periode: Infinity }, { motif: 'profilPeriode', periode: Infinity }],
    ['valeur hors de la fourchette', { ...PROFIL, recompense: { bareme: 'bonus', value: 60 } }, { motif: 'baremeHorsFourchette', poste: 'bonus', min: 25, max: 50 }],
    ['valeur non entière', { ...PROFIL, recompense: { bareme: 'bonus', value: 30.5 } }, { motif: 'baremeHorsFourchette', poste: 'bonus', min: 25, max: 50 }],
    ['valeur sur un poste fixe', { ...PROFIL, recompense: { bareme: 'survie', value: 50 } }, { motif: 'baremePosteFixe', poste: 'survie', px: 50 }],
  ] as const)('refuse %s', (_cas, profil, refus) => {
    expect(refusDuProfil(profil, CATALOGUE, null)).toEqual(refus);
  });

  /** Le profil de base, à l'allure `heuresParJour`. */
  const allure = (heuresParJour: number): ProfilDeCompagnie => ({ ...PROFIL, ordres: { buts: { conquerir: 1 }, portee: 10, heuresParJour } });
  /** Une carte vide de plafond de marche forcée `forcedMaxHours`. */
  const carte = (forcedMaxHours: number): WorldMap => ({ id: 'carte', label: 'Carte', places: [], routes: [], params: { forcedMaxHours } });

  it.each([
    ['nulle', 0],
    ['non entière', 7.5],
    ['au-delà de la marche forcée de la carte', 11],
  ] as const)('refuse sur une carte de plafond 10 une allure %s', (_cas, heures) => {
    expect(refusDuProfil(allure(heures), CATALOGUE, carte(10))).toEqual({ motif: 'ordresAllure', heures });
  });

  it('juge l’allure aux bornes de la carte (`forcedMaxHours`) : 11 h admises sous 12, 8 h refusées sous 7 (MyEdO/game#5803)', () => {
    expect(refusDuProfil(allure(11), CATALOGUE, carte(12))).toBeNull();
    expect(refusDuProfil(allure(8), CATALOGUE, carte(7))).toEqual({ motif: 'ordresAllure', heures: 8 });
  });

  /** Le profil de base aux ordres `ordres`. MyEdO/game#5956 */
  const ordonne = (ordres: NonNullable<ProfilDeCompagnie['ordres']>): ProfilDeCompagnie => ({ ...PROFIL, ordres });

  it.each([
    ['une portée nulle', { buts: { conquerir: 1 }, portee: 0 }, { motif: 'ordresPortee', portee: 0 }],
    ['une portée négative', { buts: { conquerir: 1 }, portee: -5 }, { motif: 'ordresPortee', portee: -5 }],
    ['une portée infinie', { buts: { conquerir: 1 }, portee: Infinity }, { motif: 'ordresPortee', portee: Infinity }],
    ['un poids négatif', { buts: { conquerir: 1, chasser: -0.5 }, portee: 10 }, { motif: 'ordresPoids', but: 'chasser', poids: -0.5 }],
    ['un rapport de forces minimal au-dessus de 1', { buts: { conquerir: 1 }, portee: 10, rapportMin: 1.5 }, { motif: 'ordresRapportMin', rapport: 1.5 }],
    ['un rapport de forces minimal négatif', { buts: { conquerir: 1 }, portee: 10, rapportMin: -0.1 }, { motif: 'ordresRapportMin', rapport: -0.1 }],
    ['un poids non fini', { buts: { defendre: NaN }, portee: 10 }, { motif: 'ordresPoids', but: 'defendre', poids: NaN }],
  ] as const)('refuse des ordres à %s (MyEdO/game#5956)', (_cas, ordres, refus) => {
    expect(refusDuProfil(ordonne(ordres), CATALOGUE, null)).toEqual(refus);
  });

  it('admet des ordres à poids nuls ou positifs et à portée positive (MyEdO/game#5956)', () => {
    expect(refusDuProfil(ordonne({ buts: { conquerir: 0, defendre: 1, chasser: 0.3 }, portee: 0.5, rapportMin: 1 }), CATALOGUE, null)).toBeNull();
  });

  it('le schéma du terme de barème refuse une valeur non entière par le refus du barème', () => {
    const lu = formulaSchema.safeParse({ bareme: 'bonus', value: 30.5 });
    expect([lu.success, JSON.stringify(lu.error?.issues).includes('le poste « bonus » exige une valeur entière entre 25 et 50 PX.')]).toEqual([false, true]);
  });

  /** Le jeu du livre `LIVRE_A_CARRIERE_FERMEE` qui déclare le seul profil `errants`. */
  const jeuDeclarant = (errants: ProfilDeCompagnie<Livre>): JeuOuvert<Livre> => ({
    tailleDuGroupe: 4, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, richesseDeDepartDeCompagnie: null,
    profilsDeCompagnie: { errants }, reglageDuTour: null, composition: { regles: {}, livre: LIVRE_A_CARRIERE_FERMEE },
  });
  const ouvrirLeJeu = (errants: ProfilDeCompagnie<Livre>, regles: Record<string, RuleValue> = {}) => () =>
    ouvrirAuGroupe({ graine: 1, regles, cadence: 'manuel', desFixes: false }, jeuDeclarant(errants), () => {});

  it('une partie neuve s’ouvre sans carte et juge l’allure sur la carte du projet qu’elle charge : 11 h admises sous 12, refusées sous 10 (MyEdO/game#5803)', () => {
    const charger = (forcedMaxHours: number) => {
      resetSceneRegistry();
      const { partie } = ouvrirLeJeu(allure(11))();
      try {
        const place = emptyScene('place', 6, 6);
        partie.etat().chargerLeProjet({ scenes: [place], entryId: 'place', worldMap: carte(forcedMaxHours), projet: null });
      } finally { partie.fermer(); }
    };
    expect(() => charger(12)).not.toThrow();
    expect(() => charger(10)).toThrow(`chargerLeProjet : profil de compagnie « errants » refusé : ${JSON.stringify({ motif: 'ordresAllure', heures: 11 })}`);
  });

  it('la sauvegarde rouverte juge l’allure sur la carte de la save : 11 h refusées sous 10, et ferme la partie (MyEdO/game#5803)', () => {
    resetSceneRegistry();
    const { partie } = ouvrirLeJeu(allure(7))();
    let save: SaveGame;
    try {
      partie.etat().chargerLeProjet({ scenes: [emptyScene('place', 6, 6)], entryId: 'place', worldMap: carte(10), projet: null });
      save = lireSave(JSON.stringify(snapshotSave(partie.etat(), '2026-12-03T00:00:00Z')), null) as SaveGame;
    } finally { partie.fermer(); }
    expect(save.data.worldMap?.params?.forcedMaxHours, 'la save garde la carte').toBe(10);
    expect(() => rouvrirLaSauvegarde(save, jeuDeclarant(allure(11)), () => {}))
      .toThrow(`profil de compagnie « errants » refusé : allure hors des heures de route par jour de la carte ou non entière : 11`);
    expect(jeuBranche()).toBeNull();
  });

  it('l’ouverture de la partie refuse le jeu qui déclare un profil refusé, et ferme la partie', () => {
    expect(ouvrirLeJeu({ ...PROFIL, periode: -60 })).toThrow('profil de compagnie « errants » refusé : période non entière ou non positive : -60');
    expect(jeuBranche()).toBeNull();
  });

  it('l’ouverture juge l’offre sous les règles de la partie', () => {
    const blaireau = avec({ carriere: 'chevaucheur-de-blaireau', espece: undefined, plan: undefined });
    ouvrirLeJeu(blaireau, { 'creation-chevaucheur-de-blaireau': true })().partie.fermer();
    expect(ouvrirLeJeu(blaireau)).toThrow('profil de compagnie « errants » refusé : aucune espèce n’offre la carrière « Chevaucheur de blaireau »');
  });

  it.each([
    ['dont aucune espèce n’offre la carrière', { ...PROFIL, recrues: [{ ...RECRUE, carriere: CARRIERE_FERMEE, espece: undefined, plan: undefined }] }, 'aucune espèce n’offre la carrière « Carrière fermée »'],
    ['dont l’espèce fixée n’offre pas la carrière', avec({ carriere: 'tueur', plan: undefined }), 'l’espèce « Humains (Reiklander) » n’offre pas la carrière « Tueur »'],
  ] as const)('l’ouverture de la partie refuse une recrue %s, sous la procédure de création de la partie', (_cas, profil, refus) => {
    expect(ouvrirLeJeu(profil)).toThrow(`profil de compagnie « errants » refusé : ${refus}`);
  });
});

describe('le pilotage d’une compagnie', () => {
  const bancPilote = () => ouvrirLeBanc({ etat: { tailleDuGroupe: 4, profilsDeCompagnie: { pillards: PROFIL } } });

  it('une compagnie créée sous un profil le désigne, son dernier tour au moment de jeu de sa création', () => {
    const banc = bancPilote();
    banc.setState({ gameTime: banc.getState().gameTime + 90 });
    banc.getState().creerLaCompagnie('Bande', 'pillards');
    const creee = derniere(banc.getState());
    expect(creee.pilotage).toEqual({ profil: 'pillards', dernierTour: banc.getState().gameTime });
  });

  it('un profil que le jeu ne déclare pas est refusé, aucune compagnie créée', () => {
    const banc = bancPilote();
    const avant = banc.getState().compagnies;
    banc.getState().creerLaCompagnie('Bande', 'inconnu');
    const s = banc.getState();
    expect([s.compagnies, s.refus?.raison]).toEqual([avant, { motif: 'profilInconnu' }]);
  });

  it('la sauvegarde rouverte perd le pilotage d’un profil que le jeu ne déclare plus, le reste de la compagnie intact, et le nomme dans ses retraits', () => {
    const banc = bancPilote();
    banc.getState().creerLaCompagnie('Bande', 'pillards');
    const pilotee = derniere(banc.getState());
    const { pilotage: _pilotage, ...bande } = pilotee;
    const lue = lireSave(JSON.stringify(snapshotSave(banc.getState(), '2026-12-03T00:00:00Z')), null) as SaveGame;
    expect(compagnieParId(chargerLaSave(lue).etat, bande.id)?.pilotage?.profil, 'la sauvegarde garde le pilotage').toBe('pillards');
    const jeu = (profilsDeCompagnie: JeuOuvert['profilsDeCompagnie']): JeuOuvert => ({ tailleDuGroupe: 4, formatDuContenu: null, successionDuPatron: null, offreLesPretires: true, richesseDeDepartDeCompagnie: null, profilsDeCompagnie, reglageDuTour: null, composition: { regles: {} } });
    const lire = (profils: JeuOuvert['profilsDeCompagnie']) => {
      const { partie, retraits } = rouvrirLaSauvegarde(lue, jeu(profils), () => {});
      try {
        return [compagnieParId(partie.etat(), bande.id), retraits && nommerLesRetraits(retraits)];
      } finally {
        partie.fermer();
      }
    };
    expect(lire({ pillards: PROFIL }), 'profil déclaré : pilotage gardé, rien de retiré').toEqual([pilotee, null]);
    expect(lire({})).toEqual([bande, t('elagage.profils', { ids: 'pillards' })]);
  });
});

describe('la fiche d’un PNJ, engagée sous le cœur de la partie (CRB 116 l.7, l.11, #7129)', () => {
  /** Le catalogue des scènes du banc, de la bête de fixture, de ses mains nues et d'une carrière à un Niveau, sous le cœur
   *  5e où `creation-5e` n'est pas offerte. */
  const CATALOGUE_5E = catalogueDeTest({
    ...LIVRE_DE_SCENE, ...LIVRE_DE_LA_BETE, coeur: '5e', 'trappings.json': [MAINS_NUES_DE_TEST],
    'careers.json': [{ id: 'chasseur', type: 'careers', label: 'chasseur', class: { id: 'citadins' }, source: SOURCE }],
    'careerLevels.json': [{
      id: 'chasseur-1', type: 'careerLevels', label: 'Niveau 1', source: SOURCE, carriere: { id: 'chasseur' }, niveau: 1,
      skills: [], talents: [], characteristics: ['endurance'], statut: { tier: 'argent', standing: 1 }, trappings: [],
    }],
    'reglesOptionnelles.json': [
      ...LIVRE_DE_SCENE['reglesOptionnelles.json'],
      { id: 'creation-5e', type: 'reglesOptionnelles', label: 'Création 5e', citation: 'CRB 006 l.7', group: 'Création', kind: 'flag', default: false, coeur: '4e' },
    ],
  });
  /** Le profil d'une seule recrue engagée par la fiche `fiche`. */
  const deLaFiche = (fiche: FicheDeCreature): ProfilDeCompagnie<Livre> => ({ ...PROFIL, recrues: [{ fiche }] } as ProfilDeCompagnie<Livre>);
  /** Le refus de recruter la fiche `fiche` dans une partie du banc sous le cœur 5e. */
  const refusDeLaRecrueAuBanc = (fiche: FicheDeCreature): RaisonDuRefus | null => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE_5E });
    return refusDeRecruter(banc.getState(), { fiche });
  };

  it.each([
    ['une fiche de créature sans parcours s’engage sous le cœur 5e', { ref: BETE_DE_FIXTURE }, null],
    ['une fiche inconnue est refusée comme telle', { ref: 'bete-absente' }, { motif: 'ficheInconnue', id: 'bete-absente' }],
    ['une fiche à parcours de carrière s’engage sous le cœur 5e', { ref: BETE_DE_FIXTURE, parcours: { carrieres: { chasseur: 1 } } }, null],
  ] as const)('%s : même verdict au recrutement et à l’ouverture', (_cas, fiche, refus) => {
    expect([refusDeLaRecrueAuBanc(fiche), refusDuProfil(deLaFiche(fiche), CATALOGUE_5E, null)]).toEqual([refus, refus]);
  });

  it('la fiche engagée sous le cœur 5e donne un héros de l’édition 5e, que le lancement admet', () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE_5E });
    const party = [herosDeLEngagement({ fiche: { ref: BETE_DE_FIXTURE }, id: 'recrue', faces: {} }, fabriqueLocale('fiche'), CATALOGUE_5E)];
    expect(party.map(cleDeProgression)).toEqual(['5e']);
    poserLeLancement(banc.getState, { party, scene: emptyScene('place', 6, 6, CATALOGUE_5E), projet: null });
    expect(banc.getState().party.map((h) => h.id), 'témoin : le membre est lancé').toEqual(party.map((h) => h.id));
  });
});
