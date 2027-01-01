/**
 * LES ENTREPRISES (MyEdO/game#5481, lot A) : fonder une Entreprise à crédit, seul ou à plusieurs associés, sous l'apport
 * minimal du niveau et le créancier que suggère sa sorte ; la dette, que rembourse une Activité, partiellement ou en
 * entier ; l'intérêt du niveau atteint, payé à la clôture de l'interlude avant le gaspillage par les bourses des
 * investisseurs, manqué quand elles ne le couvrent pas ou qu'ils refusent de le payer ; l'Expansion, qu'interdit une dette
 * en cours ; et ce que chaque paiement investit. ADE3 06 l.22-24, l.36 ; ADE3 07 l.13-23 ; ADE3 08 l.5-9 ; ADE3 09 l.103 ;
 * ADE3 12 l.19
 *
 * Lot B : chaque intérêt manqué joue après le repos de clôture le palier de la table des impayés, lue par le compte des
 * impayés (bande « 3+ » ouverte), porté par l'investisseur vivant au plus grand `investi` : l'intérêt suivant triplé, le
 * Trapping le plus précieux saisi, l'Entreprise saisie, ou une Faveur due au créancier ; une dette reniée mène au
 * troisième palier. ADE3 07 l.7, l.23, l.27-29
 *
 * L'Entreprise de départ : choisie à l'Étape 5 de la création, son apport borné par la richesse tirée et débité d'elle ;
 * posée sur la carte, au lieu du groupe, aux trois points où un héros y arrive (entrée en scène, recrutement,
 * remplacement), une fois. ADE3 06 l.20, l.24 ; MyEdO/game#5484
 *
 * Lot C : les Sources de revenu que les niveaux ouvrent et relèvent, cumulées ; les Revenus d'un investisseur par une
 * Source, sur ses Tests, à son Statut quand il passe le sien ; la Source relevée au choix à l'Expansion ; le repos d'une
 * Source d'un interlude sur deux ; la règle qui ouvre la Compétence de carrière ; le travail d'un investisseur par la
 * Source qui passe son Statut ; la sauvegarde. ADE3 06 l.40, l.46 ; ADE3 09 l.47 ; ADE3 18 l.27 ; ADE3 19 l.25 ;
 * LDB 08 l.105-112
 *
 * Lot D1 : la table des Événements d'Entreprise, offerte à l'investisseur une fois par Entreprise, et l'étape du héros
 * suivant derrière ce que la rangée du précédent a poussé ; les rangées qui suspendent ou retirent un niveau, doublent
 * l'intérêt, ferment les Sources, offrent une Activité, relèvent un Statut, rachètent l'Entreprise au vote de ses
 * investisseurs ; la sauvegarde de ce qu'elles posent. ADE3 09
 *
 * Lot D2 : les Événements des sortes et leurs suites, gardées sur l'Entreprise et jouées à l'ouverture de l'interlude
 * suivant ou après chaque tirage de la table ; le prix d'un choix lu sur l'Entreprise du payeur ; les Sources du niveau
 * suivant et fixes ; `uneFois`, `toutes` et le devoir de l'Elfe ; l'État reporté à la prochaine aventure ; la Faveur
 * rabaissée ; les pénalités de Statut ignorées ; les exclusions de la Bande ; la sauvegarde des suites. ADE3 10-19
 *
 * Sortes, Activités, table des impayés, règle du choix du créancier et héros DÉCLARÉS par la suite.
 */
import { prendLesRevenus } from '../engine/effetsDActivite';
import { beforeEach, describe, expect, it } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { withBourseMoney, bourseOf } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nourri } from '../engine/privation.testkit';
import { coutDUnJour } from '../engine/trainDeVie';
import { avecLaCompagnie, avecLaPosition } from './compagnies';
import { clore, pratiquer, tirerSansEffet, activiteOuverte, idDeLActivite } from './interlude.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { validateDataset } from '../data/schemas/validate';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/opsRecursives';
import { customTrapping } from '../engine/items/don';
import { draineEtapes, type ChoisitCle, type PoseDe, jetSansEffet, tomberLesDes } from './cascade.testkit';
import type { CascadeStep } from './pendings/cascade';
import { refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import { activiteDuVerbe } from './verdictsDInterlude/accueil';
import { devisDeCloture } from './verdictsDInterlude/cloture';
import { offreDe } from './verdictsDInterlude/offre';
import { entrepriseDe, entrepriseDuHeros, interetDu, sourceDeGain, sourcesDeLEntreprise } from './entreprises';
import { TABLE_DES_IMPAYES } from './creances';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { payerLeTravail } from './travailDesCompagnies';
import { apportsActifs, ravitaillementDuLieu, sourcesAtteintes } from '../engine/croissances';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { semaineCourante } from '../engine/gages';
import { snapshotSave, exporterLaSauvegarde, lireSave, chargerLaSave } from './persistance/save';
import { brouillonComplet, engage } from './creation/engagement.testkit';
import { draftWealth, richesseDeDepart, validateStep, withEntrepriseDeDepart } from './creation/brouillon';
import type { RemplacantEngage } from './creation/engagement';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene } from './monde/scene';
import type { EntrepriseDeDepart } from '../engine/types';
import { servicesDuLieu } from './lieuFlow';
import { serviceDuLieu } from './lieuDeLaReserve';
import { garanti } from '../lib/garanti';
import { conditionCtxDe } from './bourseFlow';
import { evalCondition } from '../engine/flowCore';
import { niveauxDEtablissementSchema } from '../data/schemas/grammaire/etablissement';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import type { Combatant } from '../engine/types';
import type { PlaceService } from './worldMap';
import { hasCondition } from '../engine/conditions';
import { porteurParId } from './monde/combatants';
import { creditBourse } from './bourseFlow';
import { runFlow } from './effets/effets';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { refDeRegle } from '../engine/reglesChiffrees';
import { ligneDe } from '../engine/modLine.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';

const source = { book: 'archives-de-l-empire-3', page: 7 };
const ENTREPRISE = 'entreprise-de-fixture';
const BANDE = 'bande-de-fixture';
const TAVERNE = 'taverne-de-fixture';
const FONDER = 'fonder-de-fixture';
const DEVELOPPER = 'developper-de-fixture';
const REMBOURSER = 'rembourser-de-fixture';
const SALAIRE = 'salaire-de-fixture';
const PRETEUR = 'Prêteur de fixture';
const N1 = { cout: 1200, minimum: 120, interet: 60 };
const N2 = { cout: 12000, minimum: 1200, interet: 600 };
const SOURCEE = 'entreprise-a-sources-de-fixture';
const RENTIER = 'rentier-de-fixture';
const S_OR = 'source-or-de-fixture';
const S_BRONZE = 'source-bronze-de-fixture';
const S_ALTERNE = 'source-alternee-de-fixture';
const RAVITAILLEUSE = 'entreprise-ravitailleuse-de-fixture';
const EVENEMENTS = 'evenements-d-entreprise-de-fixture';
const SUITES = 'suites-d-entreprise-de-fixture';
const MECENE = 'mecene-de-fixture';
const S_TOURNOI = 'source-tournoi-de-fixture';
type Echelon = 'bronze' | 'argent' | 'or';
const statut = (tier: Echelon, standing: number) => ({ tier, standing });
const sourceNeuve = (id: string, skill: string, tier: Echelon, standing: number, alterne?: true) =>
  ({ id, label: `Source ${id}`, tests: [{ skill: { id: skill } }], statut: statut(tier, standing), ...(alterne ? { alterne } : {}) });
const niveau = (n: { cout: number; minimum: number; interet: number }) =>
  ({ price: { montant: { brass: n.cout }, payeur: 'heros' }, credit: { minimum: n.minimum, interet: n.interet }, source });
const auHeros = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops } });
const activite = (id: string, flow: object) => ({ type: 'activities', id, label: id, contexts: ['interlude'], source, temps: { activites: 1 }, flow });
/** Les rangées de la table d'Événements d'Entreprise de fixture, au dé de leur rang : chacune les ops d'une rangée
 *  d'ADE3 09 que le banc prouve. */
const RANGEES_D_ENTREPRISE: readonly (readonly [string, object[], object?])[] = [
  ['sans-effet-de-fixture', []],
  ['faillite-de-fixture', [], { kind: 'si', condition: { kind: 'gereUneEntreprise', developpee: true }, alors: auHeros({ op: 'niveauPerdu', suspenduSousDette: true }), sinon: auHeros({ op: 'niveauPerdu' }) }],
  ['recession-de-fixture', [{ op: 'revenusInterdits', parLEntreprise: true, investisseurs: true, pourLaProchaineAventure: 'jusquALaFin' }]],
  ['inflation-de-fixture', [{ op: 'interetMultiplie', facteur: 2 }]],
  ['scission-de-fixture', [], { kind: 'si', condition: { kind: 'gereUneEntreprise', developpee: true }, alors: { kind: 'choix', invite: 'Céder ?', options: [{ id: 'oui', label: 'Oui', flow: auHeros({ op: 'niveauPerdu' }, { op: 'detteReduite', pct: 100 }) }, { id: 'non', label: 'Non' }] } }],
  ['fusion-de-fixture', [{ op: 'activiteOfferte', activites: [DEVELOPPER], malgreLaDette: true }]],
  ['client-de-fixture', [{ op: 'statutDeSource', standing: 1, sourceVisee: 'auChoix', jusqua: 'cloture' }]],
  ['autonome-de-fixture', [{ op: 'activiteOfferte', activites: ['revenus', 'revenus-5e'], parLEntreprise: true }]],
  ['innovation-de-fixture', [{ op: 'sourceInventee' }]],
  ['profits-de-fixture', [{ op: 'statutDeSource', standing: 1, sourceVisee: 'auChoix', jusqua: 'durable' }]],
  ['renovation-de-fixture', [{ op: 'revenusInterdits', parLEntreprise: true, investisseurs: true }, { op: 'modDeGain', mod: 10 }]],
  ['rachat-de-fixture', [], { kind: 'choix', invite: 'Vendre ?', unanime: 'investisseurs', options: [{ id: 'oui', label: 'Oui', flow: auHeros({ op: 'entrepriseRachetee', fois: 2 }) }, { id: 'non', label: 'Non' }] }],
  ['expansion-de-fixture', [{ op: 'niveauProvisoire', pourLaProchaineAventure: 'jusquALaFin' }]],
  ['penurie-de-fixture', [{ op: 'revenusInterdits', parLEntreprise: true, investisseurs: true }, { op: 'suiteDEvenement', rangee: 'approvisionnement-de-fixture', moment: 'interludeSuivant' }]],
  ['gros-coup-de-fixture', [{ op: 'revenusDIntermede', pct: 50, parLEntreprise: true }, { op: 'revenusInterdits', parLEntreprise: true, once: true }, { op: 'suiteDEvenement', rangee: 'oubli-de-fixture', moment: 'interludeSuivant', duTireur: true }]],
  ['admirateur-de-fixture', [{ op: 'suiteDEvenement', rangee: 'mecene-suite-de-fixture', apres: { id: EVENEMENTS } }]],
  ['auditeurs-de-fixture', [], { kind: 'choix', invite: 'Payer ?', options: [{ id: 'oui', label: 'Oui', price: { montant: { deLEntreprise: { base: 'cout', pct: 10 } }, payeur: 'heros' } }, { id: 'non', label: 'Non', flow: auHeros({ op: 'activitesDIntermede', delta: -1 }) }] }],
  ['charite-de-fixture', [], { kind: 'choix', invite: 'Secourir ?', options: [{ id: 'oui', label: 'Oui', price: { montant: { deLEntreprise: { base: 'interet', pct: 100 } }, payeur: 'heros' }, flow: auHeros({ op: 'penalitesDeStatutIgnorees', pourLaProchaineAventure: 'jusquALaFin' }) }, { id: 'non', label: 'Non' }] }],
  ['maitre-absent-de-fixture', [{ op: 'sourceInventee', deNiveauSuivant: true, jusqua: 'cloture' }]],
  ['tournoi-de-fixture', [{ op: 'sourceInventee', source: { id: S_TOURNOI, label: 'Tournoi de fixture', tests: [{ skill: { id: 'corps-a-corps', spec: 'cavalerie' } }], statut: statut('or', 2) }, jusqua: 'aventure' }]],
  ['client-exigeant-de-fixture', [], { kind: 'si', condition: { kind: 'not', of: { kind: 'devoirDIntermede' } }, alors: { kind: 'choix', invite: 'Accepter ?', options: [{ id: 'oui', label: 'Oui', flow: auHeros({ op: 'revenusObliges', toutes: true }, { op: 'activiteOfferte', activites: ['revenus', 'revenus-5e'] }) }, { id: 'non', label: 'Non' }] } }],
  ['riposte-de-fixture', [], { kind: 'choix', invite: 'Riposter ?', options: [{ id: 'oui', label: 'Oui', flow: auHeros({ op: 'condition', id: { id: 'extenue' }, pourLaProchaineAventure: 'pendant' }) }, { id: 'non', label: 'Non', flow: auHeros({ op: 'revenusInterdits', parLEntreprise: true, investisseurs: true }) }] }],
  ['dette-acquittee-de-fixture', [{ op: 'faveurRabaissee' }]],
  ['garde-de-fixture', [], { kind: 'si', condition: { kind: 'gereUneEntreprise', sorte: { id: BANDE } }, alors: auHeros({ op: 'evenementDeLaSorte', rang: 1 }), sinon: auHeros({ op: 'activitesDIntermede', delta: -1 }) }],
];
/** Les rangées que gardent les Entreprises (`suiteDEvenement`), sans dé propre. */
const SUITES_D_ENTREPRISE = [
  { id: 'approvisionnement-de-fixture', ops: [], consequence: { kind: 'choix', invite: 'Trouvé ?', options: [{ id: 'oui', label: 'Oui', flow: auHeros({ op: 'revenusDIntermede', pct: 100, parLEntreprise: true, investisseurs: true }) }, { id: 'non', label: 'Non' }] } },
  { id: 'oubli-de-fixture', ops: [{ op: 'revenusInterdits', parLEntreprise: true }] },
  { id: 'mecene-suite-de-fixture', ops: [{ op: 'tirageCommun', table: { id: MECENE }, target: 'heros' }] },
];
/** Le dé de la rangée `id` de la table de fixture. */
const rangee = (id: string) => RANGEES_D_ENTREPRISE.findIndex(([x]) => x === id) + 1;
const LIVRE = {
  'lieux-services.json': [
    { id: ENTREPRISE, type: 'lieux-services', label: 'Entreprise de fixture', niveaux: [niveau(N1), niveau(N2)], creanciers: [PRETEUR, 'Banquier de fixture'] },
    {
      id: BANDE, type: 'lieux-services', label: 'Bande de fixture', niveaux: [niveau({ cout: 1200, minimum: 0, interet: 120 })], creanciers: [PRETEUR],
      evenements: [{ id: 'bande-ae1-de-fixture', min: 55, max: 57, label: 'AE1', ops: [{ op: 'modDeGain', mod: 5 }] }, { id: 'bande-ae2-de-fixture', min: 58, max: 60, label: 'AE2', ops: [] }],
    },
    { id: TAVERNE, type: 'lieux-services', label: 'Taverne de fixture' },
    {
      id: RAVITAILLEUSE, type: 'lieux-services', label: 'Entreprise ravitailleuse de fixture', creanciers: [PRETEUR], hebergement: true,
      niveaux: [{ ...niveau(N1), apporte: { ravitaillement: 1, rest: { qualiteDuRepos: 'normale' } } }, { ...niveau(N2), apporte: { ravitaillement: 2, rest: { qualiteDuRepos: 'grande' } } }],
    },
    {
      id: SOURCEE, type: 'lieux-services', label: 'Entreprise à Sources de fixture', creanciers: [PRETEUR], niveaux: [
        { ...niveau(N1), apporte: { sources: [sourceNeuve(S_OR, 'intimidation', 'or', 2), sourceNeuve(S_BRONZE, 'charme', 'bronze', 1), sourceNeuve(S_ALTERNE, 'charme', 'or', 3, true)] } },
        { ...niveau(N1), apporte: { releves: [{ id: S_BRONZE, statut: statut('argent', 1) }, { id: S_OR, statut: statut('argent', 5) }], releveAuChoix: statut('or', 4) } },
      ],
    },
  ],
  'careers.json': [{ id: RENTIER, type: 'careers', label: 'Rentier de fixture', desc: 'Carrière de fixture.', class: { id: 'citadins' }, source }],
  'careerLevels.json': ([[1, 'bronze', 1], [2, 'or', 3]] as const).map(([level, tier, standing]) => ({
    id: `${RENTIER}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, source, carriere: { id: RENTIER }, niveau: level,
    skills: [{ id: 'ragot' }], talents: [], characteristics: ['sociabilite'], statut: { tier, standing }, trappings: [], ...(level === 1 ? { gain: { id: 'ragot' } } : {}),
  })),
  'activities.json': [
    activite(FONDER, { kind: 'effet', effet: { type: 'batir', sortes: [ENTREPRISE, BANDE, SOURCEE, RAVITAILLEUSE] } }),
    activite(DEVELOPPER, { kind: 'effet', effet: { type: 'developper' } }),
    activite(REMBOURSER, auHeros({ op: 'rembourser' })),
    activite(SALAIRE, auHeros({ op: 'argentParEchelon', aLaCloture: true, parEchelon: ['bronze', 'argent', 'or'].map((echelon) => ({ echelon, montant: { gold: 10 } })) })),
  ],
  'tables.json': [{
    id: EVENEMENTS, type: 'tables', kind: 'tiree', label: 'Événements d’Entreprise de fixture', source, die: { n: 1, sides: RANGEES_D_ENTREPRISE.length },
    stake: { key: { dataset: 'combat', kind: 'interlude-evenement' } },
    auChoix: { tables: ['tableau-des-evenements', 'evenements-de-personnage'], when: { kind: 'gereUneEntreprise' } },
    entries: RANGEES_D_ENTREPRISE.map(([id, ops, consequence], i) => ({ id, min: i + 1, max: i + 1, label: id, ops, ...(consequence ? { consequence } : {}) })),
  }, {
    id: SUITES, type: 'tables', kind: 'parValeur', label: 'Suites de fixture', source,
    entries: SUITES_D_ENTREPRISE.map((r, i) => ({ ...r, min: i + 1, max: i + 1, label: r.id })),
  }, {
    id: MECENE, type: 'tables', kind: 'tiree', label: 'Mécène de fixture', source, die: { n: 1, sides: 10 },
    entries: [
      { id: 'mecene-perdu-de-fixture', min: 1, max: 2, label: 'Perdu', ops: [{ op: 'suiteLevee', rangee: 'mecene-suite-de-fixture' }] },
      { id: 'mecene-attentif-de-fixture', min: 3, max: 7, label: 'Attentif', ops: [] },
      { id: 'mecene-genereux-de-fixture', min: 8, max: 10, label: 'Généreux', ops: [{ op: 'revenusDIntermede', pct: 100, parLEntreprise: true, investisseurs: true, pourLaProchaineAventure: 'jusquALaFin' }, { op: 'faveurAcquise', niveau: 'mineure', sens: 'due' }] },
    ],
  }],
} as never; // ids de fixture hors de l'index des ids (`catalogueAvec`)
const AVEC_LES_SORTES = catalogueAvec(LIVRE);
const sorte = (id: string) => idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, AVEC_LES_SORTES);

const CHOIX_DU_CREANCIER = 'choix-du-creancier-de-fixture';
const TIREE = 'table-tiree-de-fixture';
const PAR_VALEUR = 'table-par-valeur-de-fixture';
type ModeDuCreancier = 'joueur' | 'faveur';
/** Les branches d'un palier : `faveur` de la règle, la Faveur seule ; sinon le choix de la sanction ou de la Faveur. */
const auPorteur = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops } });
const palier = (id: string, min: number, max: number | null, sanction: object, level: string) => ({
  id, min, max, label: id, ops: [],
  consequence: {
    kind: 'si', condition: { kind: 'regle', rule: { id: CHOIX_DU_CREANCIER }, value: 'faveur' },
    alors: auPorteur({ op: 'faveurAuCreancier', niveau: level }),
    sinon: { kind: 'choix', invite: id, options: [{ id: 'oui', label: 'Oui', flow: auPorteur(sanction) }, { id: 'non', label: 'Non', flow: auPorteur({ op: 'faveurAuCreancier', niveau: level }) }] },
  },
});
const PALIERS = [
  palier('palier-1-de-fixture', 1, 1, { op: 'interetMajore', facteur: 3 }, 'mineure'),
  palier('palier-2-de-fixture', 2, 2, { op: 'objetPerdu', tirage: 'plusPrecieux' }, 'majeure'),
  palier('palier-3-de-fixture', 3, null, { op: 'entrepriseSaisie' }, 'importante'),
];
/** La table des impayés de la suite, sous l'id que lit la clôture. */
const TABLE_DES_IMPAYES_DE_FIXTURE = { id: TABLE_DES_IMPAYES, type: 'tables', kind: 'parValeur', label: 'Impayés de fixture', source, borneHauteOuverte: true, entries: PALIERS };
/** Le catalogue du banc, la règle du choix du créancier réglée sur `mode`, la règle de la Compétence de carrière sur
 *  `carriere`. */
const catalogueDuMode = (mode: ModeDuCreancier, carriere = false, gaspiller = false) => {
  const base = livreDe(AVEC_LES_SORTES);
  return catalogueDeTest({
    ...base,
    regles: { ...base.regles, [CHOIX_DU_CREANCIER]: mode, 'source-competence-de-carriere': carriere, 'argent-a-gaspiller': gaspiller },
    'reglesOptionnelles.json': [...(base['reglesOptionnelles.json'] ?? []), { type: 'reglesOptionnelles', id: CHOIX_DU_CREANCIER, label: 'Choix du créancier de fixture', citation: 'ADE3 07 l.7', group: 'Activités', kind: 'mode', default: 'joueur', options: ['joueur', 'faveur'] }],
    'tables.json': [
      ...(base['tables.json'] ?? []).filter((t) => t.id !== TABLE_DES_IMPAYES), TABLE_DES_IMPAYES_DE_FIXTURE,
      { id: TIREE, type: 'tables', kind: 'tiree', label: 'Tirée de fixture', source, die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [] }] },
      { id: PAR_VALEUR, type: 'tables', kind: 'parValeur', label: 'Par valeur de fixture', source, borneHauteOuverte: true, entries: [{ min: 1, max: null, ops: [] }] },
    ],
  } as LivreDeTest);
};
const CAT = catalogueDuMode('joueur');
const ICI = lieuDeTest('ville-des-entreprises');
const MENEUR = 'meneur';
const ASSOCIE = 'associe';

/** Le héros `id`, nourri, `brass` sous de cuivre en bourse, porteur de `items`, sa fiche complétée de `fiche`. */
const heros = (id: string, brass: number, items: Combatant['items'] = [], fiche: Partial<Combatant> = {}): Combatant =>
  nourri(withBourseMoney(combattantDeTest({ id, label: id === MENEUR ? 'Meneur' : 'Associé', camp: 'groupe', items, ...fiche }), { gold: 0, silver: 0, brass }, idsDeTest, CAT));

/** Les entrées que chaque banc écrit à son journal, dès son ouverture (`capterLesEntrees`). */
const JOURNAUX = new WeakMap<Banc, EntreeDuJournal[]>();

/** Le banc : le meneur et l'associé aux bourses `bourses` (sous de cuivre), le meneur porteur de `items` et de la fiche
 *  `meneur`, au lieu fait de `services`, sous la règle du choix du créancier `mode`, celle de la Compétence de carrière
 *  `carriere` et la règle `argent-a-gaspiller` à `gaspiller`, un interlude de trois semaines ouvert, ses dés d'Événement
 *  posés sans effet. */
function monter(
  bourses: { meneur: number; associe?: number }, services: PlaceService[] = [],
  { items = [], mode = 'joueur', meneur = {}, carriere = false, gaspiller = false }: { items?: Combatant['items']; mode?: ModeDuCreancier; meneur?: Partial<Combatant>; carriere?: boolean; gaspiller?: boolean } = {},
): Banc {
  const catalogue = mode === 'joueur' && !carriere && !gaspiller ? CAT : catalogueDuMode(mode, carriere, gaspiller);
  const banc = ouvrirLeBanc({ catalogue, graine: 3, desFixes: true, etat: { party: [heros(MENEUR, bourses.meneur, items, meneur), heros(ASSOCIE, bourses.associe ?? 0)] } });
  JOURNAUX.set(banc, capterLesEntrees(banc));
  banc.setState((s) => ({
    worldMap: { id: 'w', label: 'W', routes: [], places: [{ id: ICI, label: 'Ville', pos: { x: 0, y: 0 }, scene: { id: ICI }, services }] },
    ...avecLaPosition(s, { lieu: ICI }),
    screen: 'interlude',
  }));
  rouvrir(banc);
  return banc;
}
/** Un interlude de trois semaines ouvert, ses dés d'Événement posés sans effet. */
function rouvrir(banc: Banc): void {
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
}
/** Le choix d'un palier tranché `cle` (`oui` : la sanction ; `non` : la Faveur). */
const auPalier = (cle: 'oui' | 'non'): ChoisitCle => (e) => (e.kind === 'choixDeFlux' ? cle : undefined);
/** Les Faveurs de la partie : qui la doit, son niveau, à qui. */
const faveurs = (banc: Banc) => banc.getState().favors.map((f) => [f.heroId, f.niveau, f.owedTo]);
const bourse = (banc: Banc, id: string) => toBrass(bourseOf(banc.getState().party.find((h) => h.id === id)!));
/** Ce que la compagnie du groupe paie, en sous, pour `jours` jours de repos de clôture sans la règle `argent-a-gaspiller`.
 *  LDB 57 l.36 ; MyEdO/game#7129 */
const reposPaye = (banc: Banc, jours: number) => jours * banc.getState().party.reduce((n, h) => n + coutDUnJour(h, banc.getState().catalogue), 0);
const restantes = (banc: Banc, id = MENEUR) => banc.getState().interlude!.perHero[id].left;
/** L'Entreprise que gère le héros `id`. */
const entreprise = (banc: Banc, id = MENEUR) => {
  const ref = entrepriseDuHeros(banc.getState(), id);
  return ref && entrepriseDe(banc.getState(), ref);
};
/** Les établissements du lieu : leur sorte et leur niveau. */
const batis = (banc: Banc) => (banc.getState().worldMap!.places[0].services ?? []).map((sv) => [sv.kind.id, sv.niveau]);
/** Le meneur fonde une Entreprise de la sorte `id`, les apports `apports` réglés, le créancier de fixture choisi. */
const fonder = (banc: Banc, apports: [string, number][], id = ENTREPRISE) =>
  pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(id), apports, creancier: PRETEUR });
/** Ce que disent les entrées du journal d'intérêt. */
const interetsAuJournal = (banc: Banc) => garanti(JOURNAUX.get(banc), 'journal', 'journal du banc').flatMap((e) => (e.sorte === 'donnee' && e.detail && e.detail.nature.startsWith('interet') ? [e.detail] : []));

/** Le meneur, Rentier de fixture au niveau `niveau`, Ragot de carrière poussé à `ragot`. */
const rentier = (niveau = 1, ragot = 0): Partial<Combatant> => ({ career: RENTIER, careerLevel: niveau, skills: [{ id: 'ragot', advances: ragot, characteristic: 'sociabilite' }] });
/** Le meneur fonde l'Entreprise à Sources à tout son coût, sans dette. */
const fonderSourcee = (banc: Banc, id = MENEUR) => pratiquer(banc.getState, id, FONDER, { batiment: sorte(SOURCEE), apports: [[id, N1.cout]] });
const revenus = (banc: Banc, id = MENEUR) => activiteDuVerbe(banc.getState().party.find((h) => h.id === id)!, prendLesRevenus, banc.getState().catalogue)!.id;
/** Le héros `id` prend ses Revenus par la Source `sourceId` (sa carrière sans elle), son jet tombé à 05 ; rend la
 *  Compétence du Test et son état d'interlude. */
function gagner(banc: Banc, sourceId?: string, id = MENEUR) {
  pratiquer(banc.getState, id, revenus(banc, id), sourceId === undefined ? {} : { sourceId });
  const test = activiteOuverte(banc.getState())?.rollLabel;
  banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.getState().jetImposerLeResultat('cascade', 5, idDeLActivite(banc.getState()));
  banc.getState().jetValider('cascade');
  tomberLesDes(banc.getState);
  return { test, st: banc.getState().interlude!.perHero[id] };
}
const competence = (banc: Banc, id: string) => refLabel('skills', { id }, undefined, banc.getState().catalogue);
const sources = (banc: Banc) => sourcesDeLEntreprise(banc.getState(), entrepriseDuHeros(banc.getState(), MENEUR)!).map((x) => [x.id, x.statut.tier, x.statut.standing]);
const valeursDeLaSource = (banc: Banc, id = MENEUR) => (reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'source', id).valeurs ?? []).map((v) => [v.valeur, v.refus]);

/** Le meneur, en réserve, travaille une semaine dans une compagnie à l'IA ; rend le jet de son Test de gain. */
function travailler(banc: Banc) {
  const g = banc.getState;
  const career = garanti(porteurParId(g(), MENEUR)?.career, MENEUR, 'carrière du meneur');
  banc.setState({ profilsDeCompagnie: { travailleurs: { effectif: 1, recrues: [], accueille: [career], periode: 60, recompense: { bareme: 'seance/bonne' } } } });
  g().creerLaCompagnie('Travailleurs', 'travailleurs');
  const ia = g().compagnies[g().compagnies.length - 1].id;
  g().mettreEnReserve(MENEUR);
  g().changerDeCompagnie(MENEUR, ia);
  banc.setState((s) => ({ compagnies: avecLaCompagnie(s.compagnies, ia, (c) => ({ ...c, travail: { semaine: semaineCourante(s) - 1, depuis: { [MENEUR]: semaineCourante(s) - 1 } } })) }));
  payerLeTravail(g, banc.setState);
  return g().journal.flatMap((e) => (e.sorte === 'jet' ? [e.camp] : [])).slice(-1)[0];
}

describe('fonder une Entreprise (ADE3 06 l.22-24 ; ADE3 07 l.13)', () => {
  it('à l’apport minimal : le meneur paie son apport, le reste est la dette auprès du créancier choisi, l’établissement est bâti', () => {
    const banc = monter({ meneur: 2400 });
    const avant = restantes(banc);
    fonder(banc, [[MENEUR, N1.minimum]]);
    expect([bourse(banc, MENEUR), restantes(banc), batis(banc), entreprise(banc)]).toEqual([
      2400 - N1.minimum, avant - 1, [[ENTREPRISE, 1]], { investi: { [MENEUR]: N1.minimum }, dette: { montant: N1.cout - N1.minimum, creancier: PRETEUR, impayes: 0 } },
    ]);
  });

  it('sous l’apport minimal, la prise est refusée : ni débit, ni Activité consommée, ni établissement, ni Entreprise', () => {
    const banc = monter({ meneur: 2400 });
    const avant = restantes(banc);
    fonder(banc, [[MENEUR, N1.minimum - 1]]);
    expect([bourse(banc, MENEUR), restantes(banc), batis(banc), banc.getState().entreprises]).toEqual([2400, avant, [], {}]);
    expect(refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, MENEUR)).toEqual({ motif: 'apportMinimal', minimum: fromBrass(N1.minimum) });
  });

  it('deux associés qui paient tout le coût : chacun investit son apport, sans dette ni créancier à choisir', () => {
    const banc = monter({ meneur: 2400, associe: 2400 });
    pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(ENTREPRISE), apports: [[MENEUR, 700], [ASSOCIE, 500]] });
    expect([bourse(banc, MENEUR), bourse(banc, ASSOCIE), entreprise(banc), entreprise(banc, ASSOCIE)]).toEqual([
      1700, 1900, { investi: { [MENEUR]: 700, [ASSOCIE]: 500 } }, { investi: { [MENEUR]: 700, [ASSOCIE]: 500 } },
    ]);
  });

  it('un héros qui gère déjà une Entreprise n’en fonde pas une autre', () => {
    const banc = monter({ meneur: 2400 });
    fonder(banc, [[MENEUR, N1.minimum]]);
    pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(BANDE), creancier: PRETEUR });
    const offerte = (reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'batiment', MENEUR).valeurs ?? []).find((v) => v.valeur === BANDE);
    expect([offerte?.refus, batis(banc)]).toEqual([{ motif: 'dejaInvestisseur', qui: 'Meneur' }, [[ENTREPRISE, 1]]]);
  });

  it('une Bande à l’apport minimal nul : le meneur en est investisseur à 0, tout le coût est la dette', () => {
    const banc = monter({ meneur: 0 });
    fonder(banc, [], BANDE);
    expect(entreprise(banc)).toEqual({ investi: { [MENEUR]: 0 }, dette: { montant: 1200, creancier: PRETEUR, impayes: 0 } });
  });
});

describe('l’intérêt à la clôture de l’interlude (ADE3 07 l.19, l.23 ; ADE3 12 l.19)', () => {
  it('sous la règle `argent-a-gaspiller`, se paie avant le gaspillage, par la bourse de l’investisseur, et s’investit', () => {
    const banc = monter({ meneur: 2400 }, [], { gaspiller: true });
    fonder(banc, [[MENEUR, N1.minimum]]);
    const ref = entrepriseDuHeros(banc.getState(), MENEUR)!;
    const devis = devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! });
    expect([devis.interets, devis.gaspillages.find((g) => g.heroId === MENEUR)?.brass]).toEqual([
      [{ entreprise: ref, montant: N1.interet, creancier: PRETEUR, debits: { [MENEUR]: N1.interet } }], 2400 - N1.minimum - N1.interet,
    ]);
    clore(banc);
    expect([entreprise(banc), interetsAuJournal(banc)]).toEqual([
      { investi: { [MENEUR]: N1.minimum + N1.interet }, dette: { montant: N1.cout - N1.minimum, creancier: PRETEUR, impayes: 0 } },
      [{ nature: 'interetPaye', montant: N1.interet, creancier: PRETEUR }],
    ]);
  });

  it('le revenu de la période ne le paie pas : bourse vide, il est manqué, le revenu reste au héros, et la Conversation suit le repos', () => {
    const banc = monter({ meneur: N1.minimum });
    fonder(banc, [[MENEUR, N1.minimum]]);
    pratiquer(banc.getState, MENEUR, SALAIRE);
    const { jours } = devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! });
    clore(banc, auPalier('non'));
    expect([bourse(banc, MENEUR), entreprise(banc)?.dette, entreprise(banc)?.investi, interetsAuJournal(banc), faveurs(banc)]).toEqual([
      2400 - reposPaye(banc, jours), { montant: N1.cout - N1.minimum, creancier: PRETEUR, impayes: 1 }, { [MENEUR]: N1.minimum },
      [{ nature: 'interetManque', montant: N1.interet, creancier: PRETEUR, impayes: 1 }], [[MENEUR, 'mineure', PRETEUR]],
    ]);
  });

  it('refusé par le geste d’un investisseur : manqué malgré la bourse, rien débité ni investi, le refus levé après la clôture', () => {
    const banc = monter({ meneur: 2400 });
    fonder(banc, [[MENEUR, N1.minimum]]);
    banc.actions.fenetreChoisir('interlude', 'refus', 'interet', MENEUR);
    expect([entreprise(banc)?.dette?.refus, devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! }).interets[0].debits]).toEqual(['interet', null]);
    clore(banc, auPalier('oui'));
    expect(entreprise(banc)).toEqual({ investi: { [MENEUR]: N1.minimum }, dette: { montant: N1.cout - N1.minimum, creancier: PRETEUR, impayes: 1, majoration: 3 } });
  });
});

describe('rembourser la dette, puis développer l’Entreprise (ADE3 07 l.15 ; ADE3 08 l.5-9 ; ADE3 09 l.103)', () => {
  it('un remboursement partiel puis total : la dette diminue puis s’efface, chaque remboursement investi', () => {
    const banc = monter({ meneur: 2400 });
    fonder(banc, [[MENEUR, N1.minimum]]);
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: 500 });
    expect([bourse(banc, MENEUR), entreprise(banc)]).toEqual([
      2400 - N1.minimum - 500, { investi: { [MENEUR]: N1.minimum + 500 }, dette: { montant: N1.cout - N1.minimum - 500, creancier: PRETEUR, impayes: 0 } },
    ]);
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: N1.cout - N1.minimum - 500 });
    expect([bourse(banc, MENEUR), entreprise(banc), interetDu(banc.getState(), entrepriseDuHeros(banc.getState(), MENEUR)!)]).toEqual([
      2400 - N1.cout, { investi: { [MENEUR]: N1.cout } }, 0,
    ]);
  });

  it('le développement est refusé tant que la dette court, puis se finance à crédit et doit l’intérêt du niveau 2', () => {
    const banc = monter({ meneur: 4800 });
    fonder(banc, [[MENEUR, N1.minimum]]);
    const avant = restantes(banc);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.minimum]], creancier: PRETEUR });
    expect([refusDuChoix(banc.getState(), 'interlude', 'activite', DEVELOPPER, MENEUR), restantes(banc), batis(banc), bourse(banc, MENEUR)])
      .toEqual([{ motif: 'detteEnCours' }, avant, [[ENTREPRISE, 1]], 4800 - N1.minimum]);
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: N1.cout - N1.minimum });
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.minimum]], creancier: PRETEUR });
    expect([batis(banc), bourse(banc, MENEUR), entreprise(banc), interetDu(banc.getState(), entrepriseDuHeros(banc.getState(), MENEUR)!)]).toEqual([
      [[ENTREPRISE, 2]], 4800 - N1.cout - N2.minimum,
      { investi: { [MENEUR]: N1.cout + N2.minimum }, dette: { montant: N2.cout - N2.minimum, creancier: PRETEUR, impayes: 0 } }, N2.interet,
    ]);
  });
});

describe('les établissements d’auteur et les niveaux à crédit (ADE3 08 l.5)', () => {
  it('ni la taverne d’auteur ni l’Entreprise n’offrent de développement ; la taverne compte bâtie', () => {
    const services: PlaceService[] = [
      { id: etablissementDeTest('taverne-0'), kind: { id: sorte(TAVERNE) } },
      { id: etablissementDeTest('entreprise-0'), kind: { id: sorte(ENTREPRISE) }, niveau: 1 },
    ];
    const banc = monter({ meneur: 0 }, services);
    const offres = servicesDuLieu(banc.getState()).filter((sv) => sv.kind === TAVERNE || sv.kind === ENTREPRISE).map((sv) => [sv.kind, (sv.offres ?? []).map((o) => o.id)]);
    const batie = evalCondition({ kind: 'etablissements', sortes: [sorte(TAVERNE)], min: 1 }, conditionCtxDe(banc.getState()), banc.getState().catalogue);
    expect([offres, batie]).toEqual([[[TAVERNE, []], [ENTREPRISE, []]], true]);
  });

  it('un crédit exige un coût littéral que son apport minimal ne dépasse pas', () => {
    const parse = (minimum: number) => jugerSousCatalogue(CAT, () => niveauxDEtablissementSchema.safeParse([niveau({ cout: 100, minimum, interet: 5 })]).success);
    expect([parse(100), parse(101)]).toEqual([true, false]);
  });
});

describe('les intérêts manqués et leur créancier (ADE3 07 l.23, l.27-29)', () => {
  const precieux = () => ({ ...customTrapping('Bijou de fixture', idsDeTest), valeurDeMarche: { gold: 10, silver: 0, brass: 0 } });
  const moindre = () => ({ ...customTrapping('Breloque de fixture', idsDeTest), valeurDeMarche: { gold: 0, silver: 0, brass: 1 } });
  const objets = (banc: Banc) => (banc.getState().party.find((h) => h.id === MENEUR)!.items ?? []).map((i) => i.label);

  it('trois impayés successifs jouent les trois paliers au « oui » : intérêt suivant triplé, Trapping le plus précieux saisi, Entreprise saisie', () => {
    const banc = monter({ meneur: N1.minimum }, [], { items: [precieux(), moindre()] });
    fonder(banc, [[MENEUR, N1.minimum]]);
    clore(banc, auPalier('oui'));
    expect(entreprise(banc)?.dette).toEqual({ montant: N1.cout - N1.minimum, creancier: PRETEUR, impayes: 1, majoration: 3 });
    rouvrir(banc);
    const avant = objets(banc);
    clore(banc, auPalier('oui'));
    expect([entreprise(banc)?.dette?.impayes, entreprise(banc)?.dette?.majoration, avant.filter((o) => !objets(banc).includes(o))]).toEqual([2, 3, ['Bijou de fixture']]);
    rouvrir(banc);
    clore(banc, auPalier('oui'));
    expect([batis(banc), banc.getState().entreprises, entreprise(banc), faveurs(banc)]).toEqual([[], {}, undefined, []]);
  });

  it('chaque palier au « non » : une Faveur due au créancier, Mineure, Majeure, Importante, puis Importante encore au quatrième', () => {
    const banc = monter({ meneur: N1.minimum });
    fonder(banc, [[MENEUR, N1.minimum]]);
    for (let i = 0; i < 4; i++) {
      if (i) rouvrir(banc);
      clore(banc, auPalier('non'));
    }
    expect([faveurs(banc), entreprise(banc)?.dette?.impayes, batis(banc)]).toEqual([
      [[MENEUR, 'mineure', PRETEUR], [MENEUR, 'majeure', PRETEUR], [MENEUR, 'importante', PRETEUR], [MENEUR, 'importante', PRETEUR]], 4, [[ENTREPRISE, 1]],
    ]);
  });

  it('sous la règle « faveur », aucun choix : la Faveur seule', () => {
    const banc = monter({ meneur: N1.minimum }, [], { mode: 'faveur' });
    fonder(banc, [[MENEUR, N1.minimum]]);
    const etapes = clore(banc, auPalier('oui'));
    expect([etapes.includes('choixDeFlux'), faveurs(banc), entreprise(banc)?.dette?.majoration]).toEqual([false, [[MENEUR, 'mineure', PRETEUR]], undefined]);
  });

  it('l’intérêt triplé se débite à la clôture suivante, puis la majoration s’efface ; sans la règle `argent-a-gaspiller`, la bourse ne perd que lui et le repos payé', () => {
    const banc = monter({ meneur: N1.minimum });
    fonder(banc, [[MENEUR, N1.minimum]]);
    pratiquer(banc.getState, MENEUR, SALAIRE);
    clore(banc, auPalier('oui'));
    rouvrir(banc);
    const devis = devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! });
    expect(devis.interets[0]).toMatchObject({ montant: 3 * N1.interet, debits: { [MENEUR]: 3 * N1.interet } });
    const avant = bourse(banc, MENEUR);
    clore(banc);
    const ref = entrepriseDuHeros(banc.getState(), MENEUR)!;
    expect([entreprise(banc), interetDu(banc.getState(), ref), bourse(banc, MENEUR)]).toEqual([
      { investi: { [MENEUR]: N1.minimum + 3 * N1.interet }, dette: { montant: N1.cout - N1.minimum, creancier: PRETEUR, impayes: 1 } }, N1.interet, avant - 3 * N1.interet - reposPaye(banc, devis.jours),
    ]);
  });

  it('une dette soldée puis une nouvelle dette : l’intérêt n’est pas triplé', () => {
    const banc = monter({ meneur: N1.minimum });
    fonder(banc, [[MENEUR, N1.minimum]]);
    pratiquer(banc.getState, MENEUR, SALAIRE);
    clore(banc, auPalier('oui'));
    rouvrir(banc);
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: N1.cout - N1.minimum });
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.minimum]], creancier: PRETEUR });
    expect([entreprise(banc)?.dette, interetDu(banc.getState(), entrepriseDuHeros(banc.getState(), MENEUR)!)]).toEqual([
      { montant: N2.cout - N2.minimum, creancier: PRETEUR, impayes: 0 }, N2.interet,
    ]);
  });

  it('renier la dette mène au troisième palier : l’Entreprise saisie dès le premier refus', () => {
    const banc = monter({ meneur: 2400 });
    fonder(banc, [[MENEUR, N1.minimum]]);
    banc.actions.fenetreChoisir('interlude', 'refus', 'dette', MENEUR);
    expect(devisDeCloture({ ...banc.getState(), interlude: banc.getState().interlude! }).interets[0].debits).toBeNull();
    clore(banc, auPalier('oui'));
    expect([batis(banc), banc.getState().entreprises, faveurs(banc)]).toEqual([[], {}, []]);
  });

  it('deux associés : le palier vise l’investisseur vivant qui a le plus investi', () => {
    const banc = monter({ meneur: 120, associe: 300 });
    pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(ENTREPRISE), apports: [[MENEUR, 120], [ASSOCIE, 300]], creancier: PRETEUR });
    clore(banc, auPalier('non'));
    expect(faveurs(banc)).toEqual([[ASSOCIE, 'mineure', PRETEUR]]);
  });
});

describe('la table lue par une valeur (ADE3 07 l.27-29)', () => {
  it('une table par valeur dont une bande manque est refusée au chargement', () => {
    const trouee = { ...TABLE_DES_IMPAYES_DE_FIXTURE, id: 'trouee-de-fixture', entries: [PALIERS[0], PALIERS[2]] };
    expect([validateDataset('tables.json', [TABLE_DES_IMPAYES_DE_FIXTURE], CAT), validateDataset('tables.json', [trouee], CAT)]).toEqual([
      null, expect.stringMatching(/trouee-de-fixture : les rangées ne couvrent pas les valeurs depuis 1 d'un seul tenant/),
    ]);
  });

  it('un `rollTable` ne tire qu’une table tirée : vers une table par valeur, il est refusé au chargement', () => {
    const tirer = (id: string) => parserSousCatalogue(gameOpSchema, { op: 'rollTable', table: { id } }, CAT).success;
    expect([tirer(TIREE), tirer(PAR_VALEUR)]).toEqual([true, false]);
  });
});

describe('l’Entreprise de départ, à l’Étape 5 de la création (ADE3 06 l.20, l.24)', () => {
  const RICHESSE = toBrass(draftWealth(brouillonComplet(), 1, CAT)!.montant);
  const APPORT = 3;
  const depart = (id: string, apport: number, creancier?: string): EntrepriseDeDepart => ({ sorte: sorte(id), apport, ...(creancier === undefined ? {} : { creancier }) });
  const refus = (e: EntrepriseDeDepart) => validateStep(withEntrepriseDeDepart(brouillonComplet(), e), 'trappings', CAT);

  it('l’apport est borné par la richesse tirée, l’apport minimal et le coût ; le créancier est l’un de ceux de la sorte', () => {
    expect(RICHESSE).toBeGreaterThan(APPORT);
    expect([
      refus(depart(BANDE, APPORT, PRETEUR)), refus(depart(BANDE, RICHESSE + 1, PRETEUR)), refus(depart(ENTREPRISE, RICHESSE, PRETEUR)),
      refus(depart(BANDE, APPORT)), refus(depart(BANDE, APPORT, 'Inconnu de fixture')), refus(depart(BANDE, -1, PRETEUR)), refus(depart(TAVERNE, 0)),
    ]).toEqual([
      null, { motif: 'apportHorsRichesse', cout: fromBrass(RICHESSE + 1) }, { motif: 'apportMinimal', minimum: fromBrass(N1.minimum) },
      { motif: 'choixAFaire', choix: 'creancier' }, { motif: 'choixAFaire', choix: 'creancier' }, { motif: 'apportInvalide' }, { motif: 'etablissementSansCredit', sorte: { id: sorte(TAVERNE) } },
    ]);
  });

  it('l’apport est débité de la richesse de départ ; sans Entreprise, rien', () => {
    const d = withEntrepriseDeDepart(brouillonComplet(), depart(BANDE, APPORT, PRETEUR));
    expect([toBrass(richesseDeDepart(d, 1, CAT)), toBrass(richesseDeDepart(withEntrepriseDeDepart(d, null), 1, CAT))]).toEqual([RICHESSE - APPORT, RICHESSE]);
  });
});

describe('l’Entreprise de départ posée sur la carte (ADE3 06 l.20, l.24 ; MyEdO/game#5484)', () => {
  const SCENE = 'scene-des-entreprises';
  const scene = () => {
    const s = emptyScene(SCENE, 6, 6);
    s.label = 'Ville';
    s.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
    return s;
  };
  const APPORT = 3;
  /** Le brouillon complet engagé sous l'id `id`, fondateur d'une Bande à l'apport `APPORT`, le reste prêté par le créancier
   *  de fixture. */
  const fondateur = (id: string): RemplacantEngage => ({ brouillon: withEntrepriseDeDepart(brouillonComplet(), { sorte: sorte(BANDE), apport: APPORT, creancier: PRETEUR }), id });
  let banc: Banc;
  const g = () => banc.getState();
  /** Le projet ouvert sur la ville, le groupe à son lieu. */
  const ouvrir = () => g().chargerLeProjet({ scenes: [scene()], entryId: SCENE, worldMap: { id: 'w', label: 'W', routes: [], places: [{ id: ICI, label: 'Ville', pos: { x: 0, y: 0 }, scene: { id: SCENE }, services: [] }] }, projet: null });
  const fiche = (id: string) => g().party.find((h) => h.id === id)!.entrepriseDeDepart;
  const BANDE_FONDEE = { investi: { r1: APPORT }, dette: { montant: 1200 - APPORT, creancier: PRETEUR, impayes: 0 } };
  beforeEach(() => {
    resetSceneRegistry();
    banc = ouvrirLeBanc({ catalogue: CAT });
  });

  it('recrutée en partie : bâtie au lieu du groupe, investie de l’apport, endettée du reste, l’apport débité de sa bourse', () => {
    ouvrir();
    g().recruterLeHeros(engage('r1'));
    const temoin = bourse(banc, 'r1');
    banc = ouvrirLeBanc({ catalogue: CAT });
    resetSceneRegistry();
    ouvrir();
    g().recruterLeHeros(fondateur('r1'));
    expect([batis(banc), entreprise(banc, 'r1'), fiche('r1'), bourse(banc, 'r1')]).toEqual([[[BANDE, 1]], BANDE_FONDEE, undefined, temoin - APPORT]);
  });

  it('recrutée sans lieu : elle reste sur sa fiche, puis l’entrée en scène la bâtit une fois', () => {
    g().recruterLeHeros(fondateur('r1'));
    expect([fiche('r1'), g().entreprises]).toEqual([{ sorte: sorte(BANDE), apport: APPORT, creancier: PRETEUR }, {}]);
    ouvrir();
    expect([batis(banc), entreprise(banc, 'r1'), fiche('r1')]).toEqual([[[BANDE, 1]], BANDE_FONDEE, undefined]);
  });

  it('recrutée puis éditée avant la partie : une seule Entreprise, bâtie une fois à l’entrée en scène', () => {
    g().recruterLeHeros(fondateur('r1'));
    g().remplacerLeHeros('r1', fondateur('r1'));
    ouvrir();
    expect([batis(banc), entreprise(banc, 'r1'), fiche('r1')]).toEqual([[[BANDE, 1]], BANDE_FONDEE, undefined]);
  });

  it('éditée avant la partie : l’Entreprise de départ et la bourse, son apport débité, sont celles du brouillon', () => {
    g().recruterLeHeros(engage('r1'));
    const avant = bourse(banc, 'r1');
    g().remplacerLeHeros('r1', fondateur('r1'));
    expect([fiche('r1'), bourse(banc, 'r1')]).toEqual([{ sorte: sorte(BANDE), apport: APPORT, creancier: PRETEUR }, avant - APPORT]);
    g().remplacerLeHeros('r1', engage('r1'));
    expect([fiche('r1'), bourse(banc, 'r1')], 'rééditée sans Entreprise').toEqual([undefined, avant]);
  });
});

describe('les Sources de revenu d’une Entreprise (ADE3 06 l.40, l.46 ; ADE3 09 l.47)', () => {
  it('les Revenus par une Source : son Test, et son Statut, Or 2, qui passe celui du héros', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    const { test, st } = gagner(banc, S_OR);
    expect([test, st.revenueBrass, st.didRevenus, st.sourcesDeRevenus]).toEqual([competence(banc, 'intimidation'), 480, true, [S_OR]]);
  });

  it('le Statut du héros, Or 3, qui passe celui de la Source, reste le sien', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier(2) });
    fonderSourcee(banc);
    expect(gagner(banc, S_OR).st.revenueBrass).toBe(720);
  });

  it('l’axe offre la carrière et les Sources à l’investisseur, rien à qui n’investit pas', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    for (const id of [MENEUR, ASSOCIE]) banc.actions.fenetreChoisir('interlude', 'activite', revenus(banc, id), id);
    expect([valeursDeLaSource(banc), valeursDeLaSource(banc, ASSOCIE)]).toEqual([
      [[null, null], [S_OR, null], [S_BRONZE, null], [S_ALTERNE, null]], [],
    ]);
  });

  it('l’Expansion relève la Source nommée, jamais à la baisse, et celle que choisit le meneur, à choisir avant de la prendre', () => {
    const banc = monter({ meneur: 2 * N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N1.cout]] });
    expect([refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, MENEUR), batis(banc)]).toEqual([{ motif: 'choixAFaire', choix: 'sourceARelever' }, [[SOURCEE, 1]]]);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N1.cout]], sourceId: S_ALTERNE });
    expect([batis(banc), entreprise(banc)?.relevesChoisis, sources(banc)]).toEqual([
      [[SOURCEE, 2]], { 2: S_ALTERNE }, [[S_OR, 'or', 2], [S_BRONZE, 'argent', 1], [S_ALTERNE, 'or', 4]],
    ]);
  });

  it('la Source relevée au choix se relève au Statut du niveau qui la relève, une fois ce niveau atteint', () => {
    const niveaux = entreeDe('lieuxServices', SOURCEE, CAT)?.niveaux;
    const alternee = (niveauAtteint: number) => sourcesAtteintes(apportsActifs(niveaux, niveauAtteint, { kind: { id: SOURCEE } }, CAT), { 2: S_ALTERNE }).find((x) => x.id === S_ALTERNE)?.statut;
    expect([alternee(1), alternee(2)]).toEqual([statut('or', 3), statut('or', 4)]);
  });

  it('une Source d’un interlude sur deux, prise, se repose à l’interlude suivant et rouvre au troisième', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    gagner(banc, S_ALTERNE);
    clore(banc);
    rouvrir(banc);
    banc.actions.fenetreChoisir('interlude', 'activite', revenus(banc), MENEUR);
    const reposee = valeursDeLaSource(banc).find(([v]) => v === S_ALTERNE);
    clore(banc);
    rouvrir(banc);
    banc.actions.fenetreChoisir('interlude', 'activite', revenus(banc), MENEUR);
    expect([reposee, valeursDeLaSource(banc).find(([v]) => v === S_ALTERNE), entreprise(banc)?.dernieresPrises]).toEqual([
      [S_ALTERNE, { motif: 'sourceEnRepos', source: `Source ${S_ALTERNE}` }], [S_ALTERNE, null], undefined,
    ]);
  });

  it('la règle de la Compétence de carrière ouvre la Compétence de gain de la carrière au Test de la Source', () => {
    const test = (carriere: boolean) => {
      const banc = monter({ meneur: N1.cout }, [], { meneur: rentier(1, 40), carriere });
      fonderSourcee(banc);
      return [gagner(banc, S_OR).test, competence(banc, carriere ? 'ragot' : 'intimidation')];
    };
    const [sans, avec] = [test(false), test(true)];
    expect([sans[0], avec[0]]).toEqual([sans[1], avec[1]]);
  });

  it('une Source neuve porte ses Tests ; un relevé relève une Source d’un niveau inférieur', () => {
    const parse = (...niveaux: object[]) => jugerSousCatalogue(CAT, () => niveauxDEtablissementSchema.safeParse(niveaux).success);
    const neuve = sourceNeuve('neuve-de-fixture', 'charme', 'bronze', 1);
    const { tests: _, ...sansTests } = neuve;
    expect([
      parse({ ...niveau(N1), apporte: { sources: [neuve] } }, { ...niveau(N1), apporte: { releves: [{ id: neuve.id, statut: statut('argent', 1) }] } }),
      parse({ ...niveau(N1), apporte: { sources: [sansTests] } }),
      parse({ ...niveau(N1), apporte: { sources: [neuve] } }, { ...niveau(N1), apporte: { releves: [{ id: 'absente-de-fixture', statut: statut('argent', 1) }] } }),
    ]).toEqual([true, false, false]);
  });

  it('au travail, l’investisseur gagne par la Source qui passe son Statut, pas par celle qui se repose', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    gagner(banc, S_ALTERNE);
    clore(banc);
    const g = banc.getState;
    travailler(banc);
    expect(g().journal.slice(-2).map((e) => (e.sorte === 'jet' && 'teste' in e.camp.sujet ? e.camp.sujet.teste : e.sorte === 'fait' ? e.fait : e))).toEqual([
      { skill: { id: 'intimidation' } }, { genre: 'argent', cible: MENEUR, camp: 'neutre', valeur: 480 },
    ]);
  });

  it('la sauvegarde rouvre la Source relevée d’une Entreprise et le repos d’une autre', () => {
    const banc = monter({ meneur: 2 * N1.cout, associe: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N1.cout]], sourceId: S_ALTERNE });
    fonderSourcee(banc, ASSOCIE);
    gagner(banc, S_ALTERNE, ASSOCIE);
    clore(banc);
    const cat = banc.getState().catalogue;
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), 'x')), null, cat);
    if (typeof lue === 'string') throw new Error(`save refusée : ${JSON.stringify(lue)}`);
    const rechargees = chargerLaSave(lue, cat).etat.entreprises;
    expect([Object.values(rechargees).map((e) => [e.relevesChoisis, e.dernieresPrises]), rechargees]).toEqual([
      [[{ 2: S_ALTERNE }, undefined], [undefined, [{ heroId: ASSOCIE, source: S_ALTERNE }]]], banc.getState().entreprises,
    ]);
  });
});

/** Un interlude de `semaines` semaines (trois par défaut) ouvert où chaque héros de `rangees` choisit la table
 *  `[table, dé]` quand elle lui est offerte et y tombe au dé ; tout autre dé de table posé sans effet, un dé du monde posé à
 *  `deDuMonde` (lancé sans lui), tout autre choix tranché par `choisir`. Rend les étapes jouées. */
function tirer(banc: Banc, rangees: Record<string, readonly [string, number]>, choisir?: ChoisitCle, { deDuMonde, semaines = 3 }: { deDuMonde?: number; semaines?: number } = {}): CascadeStep[] {
  banc.actions.ouvrirLInterlude(semaines);
  const pose: PoseDe = (e) => {
    if (e.kind === 'operationsDuMondeDe' && e.de && !e.de.result) return deDuMonde;
    if (!e.table || e.table.result) return undefined;
    const r = e.actorId === undefined ? undefined : rangees[e.actorId];
    return r?.[0] === e.table.tableId ? r[1] : jetSansEffet(e.table.tableId);
  };
  const choix: ChoisitCle = (e) => (e.kind === 'tableDEvenement' ? rangees[e.actorId ?? '']?.[0] : choisir?.(e));
  return draineEtapes(banc.getState, 200, pose, choix);
}
/** Le meneur tire la rangée `id` de la table des Événements d'Entreprise de fixture. */
const evenement = (banc: Banc, id: string, choisir?: ChoisitCle, options?: Parameters<typeof tirer>[3]) => tirer(banc, { [MENEUR]: [EVENEMENTS, rangee(id)] }, choisir, options);
const ref = (banc: Banc) => entrepriseDuHeros(banc.getState(), MENEUR)!;
const meneur = (banc: Banc) => banc.getState().party.find((h) => h.id === MENEUR)!;
/** Le choix de flux ou la voix d'un vote tranchés `cle`. */
const repond = (cle: 'oui' | 'non'): ChoisitCle => (e) => (e.kind === 'choixDeFlux' || e.kind === 'volontaireDeFlux' ? cle : undefined);

describe('les Événements d’Entreprise (ADE3 09)', () => {
  /** Ce que le meneur doit encore après avoir développé son Entreprise à crédit (`expansee`). */
  const RESTE = 100;
  /** Le meneur fonde l'Entreprise de fixture à tout son coût, la développe au niveau 2 à crédit, `RESTE` emprunté, et
   *  travaille pour un salaire versé à la clôture. */
  const expansee = (banc: Banc) => {
    fonder(banc, [[MENEUR, N1.cout]]);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.cout - RESTE]], creancier: PRETEUR });
    pratiquer(banc.getState, MENEUR, SALAIRE);
  };

  it('la table s’offre à l’investisseur, une fois par Entreprise : quand le premier la prend, le second ne voit pas l’option (l.5)', () => {
    const banc = monter({ meneur: 2400, associe: 2400 });
    pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(ENTREPRISE), apports: [[MENEUR, 700], [ASSOCIE, 500]] });
    clore(banc);
    const offres = (etapes: CascadeStep[]) => etapes.filter((e) => e.kind === 'tableDEvenement').map((e) => [e.actorId, (e.options ?? []).some((o) => o.key === EVENEMENTS)]);
    const sansPrise = offres(tirer(banc, {}));
    clore(banc);
    const avecPrise = offres(tirer(banc, { [MENEUR]: [EVENEMENTS, rangee('sans-effet-de-fixture')] }));
    const tables = Object.entries(banc.getState().interlude!.perHero).map(([id, st]) => [id, st.evenement?.tableId === EVENEMENTS]);
    expect([sansPrise, avecPrise, tables]).toEqual([[[MENEUR, true], [ASSOCIE, true]], [[MENEUR, true]], [[MENEUR, true], [ASSOCIE, false]]]);
  });

  it('l’étape du héros suivant suit celle que la rangée du précédent a poussée (l.5)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    const etapes = evenement(banc, 'client-de-fixture');
    expect(etapes.filter((e) => e.actorId !== undefined).map((e) => [e.kind, e.actorId])).toEqual([
      ['tableDEvenement', MENEUR], ['evenementDInterlude', MENEUR], ['choixDeLEntreprise', MENEUR], ['evenementDInterlude', ASSOCIE],
    ]);
  });

  it('03-05 : ni Revenus par une Source ni travail par elle jusqu’à la fin de l’aventure, les Revenus de carrière ouverts ; rouverts à l’interlude suivant (l.15)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    evenement(banc, 'recession-de-fixture');
    const auTravail = () => sourceDeGain(banc.getState(), meneur(banc), [])?.id;
    banc.actions.fenetreChoisir('interlude', 'activite', revenus(banc), MENEUR);
    const pendant = [valeursDeLaSource(banc).map(([v, refus]) => [v, refus !== null]), auTravail()];
    const carriere = gagner(banc).st.didRevenus;
    clore(banc);
    const entreDeux = auTravail();
    rouvrir(banc);
    expect([pendant, carriere, entreDeux, auTravail(), entreprise(banc)?.periode]).toEqual([
      [[[null, false], [S_OR, true], [S_BRONZE, true], [S_ALTERNE, true]], undefined], true, undefined, S_ALTERNE, undefined,
    ]);
  });

  it('09-10 : l’intérêt doublé tant que la dette court, gardé après un intérêt payé et après un remboursement (l.23)', () => {
    const banc = monter({ meneur: 2400 });
    fonder(banc, [[MENEUR, N1.minimum]]);
    pratiquer(banc.getState, MENEUR, SALAIRE);
    clore(banc);
    evenement(banc, 'inflation-de-fixture');
    const double = interetDu(banc.getState(), ref(banc));
    pratiquer(banc.getState, MENEUR, SALAIRE);
    clore(banc);
    rouvrir(banc);
    const apresLInteret = interetDu(banc.getState(), ref(banc));
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: 500 });
    expect([double, apresLInteret, interetsAuJournal(banc).slice(-1)[0], interetDu(banc.getState(), ref(banc)), entreprise(banc)?.dette]).toEqual([
      2 * N1.interet, 2 * N1.interet, { nature: 'interetPaye', montant: 2 * N1.interet, creancier: PRETEUR }, 2 * N1.interet, { montant: N1.cout - N1.minimum - 500, creancier: PRETEUR, impayes: 0, facteur: 2 },
    ]);
  });

  it('01-02 Expansée et endettée : l’Expansion suspendue, l’intérêt du niveau réel, rétablie au solde (l.11)', () => {
    const banc = monter({ meneur: N1.cout + N2.cout + N2.interet });
    expansee(banc);
    clore(banc);
    evenement(banc, 'faillite-de-fixture');
    const suspendue = [batis(banc), entreprise(banc)?.dette?.niveauSuspendu, interetDu(banc.getState(), ref(banc))];
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: RESTE });
    expect([suspendue, batis(banc), entreprise(banc)?.dette]).toEqual([[[[ENTREPRISE, 2]], true, N2.interet], [[ENTREPRISE, 2]], undefined]);
  });

  it('01-02 Expansée et endettée : les Sources sont celles du niveau inférieur jusqu’au solde (l.11)', () => {
    const banc = monter({ meneur: 2 * N1.cout + N1.interet }, [], { meneur: rentier() });
    fonderSourcee(banc);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N1.cout - RESTE]], creancier: PRETEUR, sourceId: S_ALTERNE });
    pratiquer(banc.getState, MENEUR, SALAIRE);
    const deuxieme = sources(banc);
    clore(banc);
    evenement(banc, 'faillite-de-fixture');
    const suspendue = sources(banc);
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: RESTE });
    expect([suspendue, sources(banc)]).toEqual([[[S_OR, 'or', 2], [S_BRONZE, 'bronze', 1], [S_ALTERNE, 'or', 3]], deuxieme]);
  });

  it('01-02 Expansée sans dette : le niveau est perdu, sans retour (M27) ; sans Expansion : niveau 0, l’Entreprise et sa dette restent (l.11)', () => {
    const sansDette = monter({ meneur: N1.cout + N2.cout });
    fonder(sansDette, [[MENEUR, N1.cout]]);
    pratiquer(sansDette.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.cout]] });
    clore(sansDette);
    evenement(sansDette, 'faillite-de-fixture');
    const sansExpansion = monter({ meneur: 2400 });
    fonder(sansExpansion, [[MENEUR, N1.minimum]]);
    clore(sansExpansion);
    evenement(sansExpansion, 'faillite-de-fixture');
    expect([batis(sansDette), entreprise(sansDette), batis(sansExpansion), entreprise(sansExpansion)?.dette, interetDu(sansExpansion.getState(), ref(sansExpansion))]).toEqual([
      [[ENTREPRISE, 1]], { investi: { [MENEUR]: N1.cout + N2.cout } }, [[ENTREPRISE, undefined]], { montant: N1.cout - N1.minimum, creancier: PRETEUR, impayes: 0 }, N1.interet,
    ]);
  });

  it('52-54 : la dernière Expansion cédée contre le solde de la dette ; sans Expansion, rien n’est offert (l.71)', () => {
    const banc = monter({ meneur: N1.cout + N2.cout + N2.interet });
    expansee(banc);
    clore(banc);
    const bourseAvant = bourse(banc, MENEUR);
    evenement(banc, 'scission-de-fixture', repond('oui'));
    const seule = monter({ meneur: 2400 });
    fonder(seule, [[MENEUR, N1.minimum]]);
    clore(seule);
    const etapes = evenement(seule, 'scission-de-fixture', repond('oui'));
    expect([batis(banc), entreprise(banc)?.dette, bourse(banc, MENEUR), etapes.some((e) => e.kind === 'choixDeFlux'), entreprise(seule)?.dette?.montant]).toEqual([
      [[ENTREPRISE, 1]], undefined, bourseAvant, false, N1.cout - N1.minimum,
    ]);
  });

  it('70-72 : le tireur développe malgré la dette, sans Activité, l’offre consommée ; son co-investisseur reste refusé (l.95)', () => {
    const banc = monter({ meneur: 4800, associe: 4800 });
    pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(ENTREPRISE), apports: [[MENEUR, N1.minimum], [ASSOCIE, N1.minimum]], creancier: PRETEUR });
    for (const id of [MENEUR, ASSOCIE]) pratiquer(banc.getState, id, SALAIRE);
    clore(banc);
    evenement(banc, 'fusion-de-fixture');
    pratiquer(banc.getState, ASSOCIE, DEVELOPPER, { apports: [[ASSOCIE, N2.minimum]], creancier: PRETEUR });
    const associe = [refusDuChoix(banc.getState(), 'interlude', 'activite', DEVELOPPER, ASSOCIE), batis(banc)];
    const avant = restantes(banc);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.minimum]], creancier: PRETEUR });
    expect([associe, batis(banc), restantes(banc), entreprise(banc)?.dette?.montant, offreDe(banc.getState(), MENEUR, DEVELOPPER)]).toEqual([
      [{ motif: 'detteEnCours' }, [[ENTREPRISE, 1]]], [[ENTREPRISE, 2]], avant, N1.cout - 2 * N1.minimum + N2.cout - N2.minimum, -1,
    ]);
  });

  it('82-85 : des Revenus par une Source tout de suite, hors budget, à 0 Activité ; ceux de la carrière restent refusés (l.119)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    evenement(banc, 'autonome-de-fixture');
    while (restantes(banc) > 0) pratiquer(banc.getState, MENEUR, SALAIRE);
    banc.actions.fenetreChoisir('interlude', 'activite', revenus(banc), MENEUR);
    const carriere = refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, MENEUR) !== null;
    const salaires = banc.getState().interlude!.perHero[MENEUR].revenueBrass ?? 0;
    const { st } = gagner(banc, S_OR);
    expect([carriere, st.didRevenus, (st.revenueBrass ?? 0) - salaires, st.left, offreDe(banc.getState(), MENEUR, revenus(banc), { sourceId: S_OR })]).toEqual([true, true, 480, 0, -1]);
  });

  it('73-75 : une Source au choix +1 jusqu’à la clôture ; 89-91 : +1 durable, gardé aux interludes suivants (l.107, l.127)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    const source = (id: string): ChoisitCle => (e) => (e.kind === 'choixDeLEntreprise' ? id : undefined);
    evenement(banc, 'client-de-fixture', source(S_OR));
    const client = sources(banc);
    clore(banc);
    const apresLaCloture = [sources(banc), entreprise(banc)?.relevesDeStatut];
    evenement(banc, 'profits-de-fixture', source(S_BRONZE));
    clore(banc);
    rouvrir(banc);
    expect([client, apresLaCloture, sources(banc), entreprise(banc)?.relevesDeStatut]).toEqual([
      [[S_OR, 'or', 3], [S_BRONZE, 'bronze', 1], [S_ALTERNE, 'or', 3]],
      [[[S_OR, 'or', 2], [S_BRONZE, 'bronze', 1], [S_ALTERNE, 'or', 3]], undefined],
      [[S_OR, 'or', 2], [S_BRONZE, 'bronze', 2], [S_ALTERNE, 'or', 3]], [{ source: S_BRONZE, standing: 1, jusqua: 'durable' }],
    ]);
  });

  it('98-100 : le rachat demande l’accord de chaque investisseur, un refus suffit ; accepté, le double du coût partagé au prorata (M26, l.139)', () => {
    const banc = monter({ meneur: 2400, associe: 2400 });
    pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(ENTREPRISE), apports: [[MENEUR, 700], [ASSOCIE, 500]] });
    clore(banc);
    const vote = (associe: 'oui' | 'non'): ChoisitCle => (e) => (e.kind === 'volontaireDeFlux' ? (e.actorId === ASSOCIE ? associe : 'oui') : undefined);
    const votants = evenement(banc, 'rachat-de-fixture', vote('non')).filter((e) => e.kind === 'volontaireDeFlux').map((e) => e.actorId);
    const refuse = [batis(banc), entreprise(banc)];
    clore(banc);
    const avant = [bourse(banc, MENEUR), bourse(banc, ASSOCIE)];
    evenement(banc, 'rachat-de-fixture', vote('oui'));
    expect([votants, refuse, batis(banc), banc.getState().entreprises, [bourse(banc, MENEUR) - avant[0], bourse(banc, ASSOCIE) - avant[1]]]).toEqual([
      [MENEUR, ASSOCIE], [[[ENTREPRISE, 1]], { investi: { [MENEUR]: 700, [ASSOCIE]: 500 } }], [], {}, [1400, 1000],
    ]);
  });

  it('la sauvegarde rouvre les champs neufs : facteur et suspension de la dette, période, relevés, prises, Source inventée, modificateur de gain', () => {
    const banc = monter({ meneur: 2 * N1.cout + N1.interet }, [], { meneur: rentier() });
    fonderSourcee(banc);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N1.cout - RESTE]], creancier: PRETEUR, sourceId: S_ALTERNE });
    for (const [id, choix] of [['faillite-de-fixture'], ['inflation-de-fixture'], ['profits-de-fixture', S_OR], ['renovation-de-fixture'], ['innovation-de-fixture']] as const) {
      pratiquer(banc.getState, MENEUR, SALAIRE);
      clore(banc);
      evenement(banc, id, (e) => (e.kind === 'choixDeLEntreprise' ? choix : undefined));
    }
    gagner(banc, S_OR);
    pratiquer(banc.getState, MENEUR, SALAIRE);
    clore(banc);
    evenement(banc, 'recession-de-fixture');
    const cat = banc.getState().catalogue;
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), 'x')), null, cat);
    if (typeof lue === 'string') throw new Error(`save refusée : ${JSON.stringify(lue)}`);
    const rechargee = Object.values(chargerLaSave(lue, cat).etat.entreprises)[0];
    expect([Object.keys(rechargee).sort(), Object.keys(rechargee.dette ?? {}).sort(), rechargee]).toEqual([
      ['dernieresPrises', 'dette', 'investi', 'modDeGain', 'periode', 'relevesChoisis', 'relevesDeStatut', 'sourcesInventees'],
      ['creancier', 'facteur', 'impayes', 'montant', 'niveauSuspendu'], entreprise(banc),
    ]);
  });

  it('M28 au travail : le Test de gain d’un membre par une Source rénovée est à +10 (l.67)', () => {
    const cible = (renovee: boolean) => {
      const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
      fonderSourcee(banc);
      clore(banc);
      evenement(banc, renovee ? 'renovation-de-fixture' : 'sans-effet-de-fixture');
      clore(banc);
      return travailler(banc)?.cible ?? 0;
    };
    expect(cible(true) - cible(false)).toBe(10);
  });

  it('le ravitaillement et le repos d’une Entreprise suivent son niveau effectif : suspendu à la dette (01-02), prêté (79-81) (l.11, l.115)', () => {
    const lieu = (banc: Banc) => banc.getState().worldMap!.places[0];
    const repos = (banc: Banc) => {
      const etablissement = garanti(lieu(banc).services?.[0], RAVITAILLEUSE, 'Entreprise ravitailleuse, seul établissement du lieu').id;
      return serviceDuLieu(meneur(banc), { lieu: lieu(banc).id, etablissement }, banc.getState()).nuit.quality;
    };
    const ravitaillement = (banc: Banc) => [ravitaillementDuLieu(lieu(banc), conditionCtxDe(banc.getState()).monde!), repos(banc)];
    const banc = monter({ meneur: N1.cout + N2.cout + N2.interet });
    fonder(banc, [[MENEUR, N1.cout]], RAVITAILLEUSE);
    const premier = ravitaillement(banc);
    pratiquer(banc.getState, MENEUR, DEVELOPPER, { apports: [[MENEUR, N2.cout - RESTE]], creancier: PRETEUR });
    pratiquer(banc.getState, MENEUR, SALAIRE);
    const deuxieme = ravitaillement(banc);
    clore(banc);
    evenement(banc, 'faillite-de-fixture');
    const suspendu = ravitaillement(banc);
    pratiquer(banc.getState, MENEUR, REMBOURSER, { montant: RESTE });
    const solde = ravitaillement(banc);
    const seul = monter({ meneur: N1.cout });
    fonder(seul, [[MENEUR, N1.cout]], RAVITAILLEUSE);
    clore(seul);
    evenement(seul, 'expansion-de-fixture');
    expect([premier, deuxieme, suspendu, solde, ravitaillement(seul)]).toEqual([[1, 'normale'], [2, 'grande'], [1, 'normale'], [2, 'grande'], [2, 'grande']]);
  });
});

describe('les Événements des sortes et leurs suites (ADE3 10-19)', () => {
  /** Les étapes jouées de `kind`. */
  const de = (etapes: CascadeStep[], kind: string) => etapes.filter((e) => e.kind === kind);
  /** Les dés du monde jetés pour le mécène de fixture. */
  const desDuMecene = (etapes: CascadeStep[]) => de(etapes, 'operationsDuMondeDe').length;
  /** Le choix de l'Entreprise tranché `cle`. */
  const choisit = (cle: string): ChoisitCle => (e) => (e.kind === 'choixDeLEntreprise' ? cle : undefined);
  /** Les Sources de l'Entreprise du meneur que voit `heroId` (aucun : la lecture sans héros). */
  const sourcesPour = (banc: Banc, heroId?: string) => sourcesDeLEntreprise(banc.getState(), ref(banc), heroId).map((x) => [x.id, x.statut.tier, x.statut.standing]);
  /** Le meneur et l'associé fondent l'Entreprise à Sources à parts égales, sans dette. */
  const fonderAPlusieurs = (banc: Banc) => pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(SOURCEE), apports: [[MENEUR, N1.cout / 2], [ASSOCIE, N1.cout / 2]] });
  const mort = (banc: Banc, id: string) => banc.setState((s) => ({ party: s.party.map((h) => (h.id === id ? { ...h, dead: true } : h)) }));
  /** L'associé fonde seul une Bande, à tout son coût. */
  const fonderLaBande = (banc: Banc) => pratiquer(banc.getState, ASSOCIE, FONDER, { batiment: sorte(BANDE), apports: [[ASSOCIE, 1200]] });

  it('une suite de l’interlude suivant se joue une fois, à son ouverture, après le régional et avant l’Événement du premier héros (ADE3 11 l.27)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    evenement(banc, 'penurie-de-fixture');
    const gardee = entreprise(banc)?.suites;
    clore(banc);
    const etapes = tirer(banc, {}, repond('oui'));
    const rang = (k: (e: CascadeStep) => boolean) => etapes.findIndex(k);
    const ordre = [
      rang((e) => e.kind === 'evenementRegional'), rang((e) => e.kind === 'suiteDEvenement'), rang((e) => e.kind === 'choixDeFlux'),
      rang((e) => e.actorId === MENEUR && e.kind === 'tableDEvenement'),
    ];
    const posee = entreprise(banc)?.periode?.map((x) => [x.op.op, x.op.source, x.jusqua]);
    clore(banc);
    const ensuite = de(tirer(banc, {}), 'suiteDEvenement').length;
    expect([gardee, ordre.slice(1).every((n, i) => n > ordre[i]), de(etapes, 'suiteDEvenement').map((e) => e.actorId), posee, ensuite]).toEqual([
      [{ rangee: 'approvisionnement-de-fixture', heroId: MENEUR, moment: 'interludeSuivant' }], true, [MENEUR],
      [['revenusDIntermede', 'approvisionnement-de-fixture', 'cloture']], 0,
    ]);
  });

  it('le porteur d’une suite : son tireur mort, l’investisseur du palier la joue ; à `duTireur`, elle tombe avec lui (R11.4)', () => {
    const suiteSansTireur = (id: string) => {
      const banc = monter({ meneur: N1.cout, associe: N1.cout }, [], { meneur: rentier() });
      fonderAPlusieurs(banc);
      clore(banc);
      evenement(banc, id);
      clore(banc);
      mort(banc, MENEUR);
      const etapes = tirer(banc, {}, repond('oui'));
      return [de(etapes, 'suiteDEvenement').map((e) => e.actorId), entreprise(banc, ASSOCIE)?.suites, (entreprise(banc, ASSOCIE)?.periode ?? []).map((x) => x.op.source)];
    };
    expect([suiteSansTireur('penurie-de-fixture'), suiteSansTireur('gros-coup-de-fixture')]).toEqual([
      [[ASSOCIE], undefined, ['approvisionnement-de-fixture']], [[], undefined, []],
    ]);
  });

  it('le mécène (ADE3 18 l.31) : aucun d10 sur son propre tirage, un seul ensuite, AE2 deux fois donne une suite ; 3-7 la garde, 1-2 la lève', () => {
    const banc = monter({ meneur: N1.cout, associe: 2400 }, [], { meneur: rentier() });
    fonderSourcee(banc);
    fonderLaBande(banc);
    clore(banc);
    const premier = desDuMecene(evenement(banc, 'admirateur-de-fixture', undefined, { deDuMonde: 5 }));
    clore(banc);
    const second = evenement(banc, 'admirateur-de-fixture', undefined, { deDuMonde: 5 });
    const suites = entreprise(banc)?.suites;
    clore(banc);
    const deux = tirer(banc, { [MENEUR]: [EVENEMENTS, rangee('sans-effet-de-fixture')], [ASSOCIE]: [EVENEMENTS, rangee('sans-effet-de-fixture')] }, undefined, { deDuMonde: 1 });
    const levee = entreprise(banc)?.suites;
    clore(banc);
    const apres = desDuMecene(evenement(banc, 'sans-effet-de-fixture', undefined, { deDuMonde: 9 }));
    expect([premier, desDuMecene(second), suites, desDuMecene(deux), levee, apres]).toEqual([
      0, 1, [{ rangee: 'mecene-suite-de-fixture', apres: EVENEMENTS }], 1, undefined, 0,
    ]);
  });

  it('le mécène généreux (8-10) double le travail par une Source jusqu’à la fin de l’aventure, contre une Faveur Mineure (M32, ADE3 18 l.31)', () => {
    const gainAuTravail = (jet: number) => {
      const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
      fonderSourcee(banc);
      clore(banc);
      evenement(banc, 'admirateur-de-fixture');
      clore(banc);
      evenement(banc, 'sans-effet-de-fixture', undefined, { deDuMonde: jet });
      clore(banc);
      const avant = bourse(banc, MENEUR);
      travailler(banc);
      return [toBrass(bourseOf(garanti(porteurParId(banc.getState(), MENEUR), MENEUR, 'meneur au travail'))) - avant, faveurs(banc).map(([, level]) => level)] as const;
    };
    const [[simple, sansFaveur], [double, avecFaveur]] = [gainAuTravail(5), gainAuTravail(9)];
    expect([simple > 0, double, sansFaveur, avecFaveur]).toEqual([true, 2 * simple, [], ['mineure']]);
  });

  it('le prix d’un choix lu sur l’Entreprise du payeur : bourse vide, 21-23 dépense l’Activité et la charité ne pose rien ; pleine, la somme exacte (R10.B3)', () => {
    const jouer = (id: string, enBourse: number) => {
      const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
      fonder(banc, [[MENEUR, N1.cout]]);
      clore(banc);
      creditBourse(banc.getState, banc.setState, MENEUR, fromBrass(enBourse));
      const avant = bourse(banc, MENEUR);
      const offerts = de(evenement(banc, id, repond('oui')), 'choixDeFlux').length;
      return [offerts, avant - bourse(banc, MENEUR), 3 - restantes(banc), meneur(banc).activeEffects?.some((e) => e.penalitesDeStatutIgnorees) ?? false];
    };
    expect([jouer('auditeurs-de-fixture', 0), jouer('auditeurs-de-fixture', 1000), jouer('charite-de-fixture', 0), jouer('charite-de-fixture', 1000)]).toEqual([
      [0, 0, 1, false], [1, N1.cout / 10, 0, false], [0, 0, 0, false], [1, N1.interet, 0, true],
    ]);
  });

  it('la charité ignore la ligne de Statut négative d’un Test social jusqu’à l’interlude suivant (ADE3 17 l.33)', () => {
    const ligne = (charite: boolean) => {
      const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
      fonder(banc, [[MENEUR, N1.cout]]);
      clore(banc);
      creditBourse(banc.getState, banc.setState, MENEUR, fromBrass(1000));
      evenement(banc, charite ? 'charite-de-fixture' : 'sans-effet-de-fixture', repond('oui'));
      clore(banc);
      mort(banc, ASSOCIE);
      const statutDuTest = () => {
        runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'ragot' }, difficulty: 'intermediaire', noSupport: true, vsStatus: statut('or', 1) }, EMPTY_FLOW, EMPTY_FLOW));
        const valeur = ligneDe(testOuvert(banc.getState())!.mods, refDeRegle('statut'))?.value;
        banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
        banc.getState().jetValider('cascade');
        return valeur;
      };
      const pendant = statutDuTest();
      rouvrir(banc);
      return [pendant, statutDuTest()];
    };
    expect([ligne(false), ligne(true)]).toEqual([[-10, -10], [0, -10]]);
  });

  it('une Source du niveau suivant pour le seul tireur, purgée à la clôture ; une Source fixe pour tous, à son libellé, purgée à l’aventure (ADE3 17 l.37 ; ADE3 14 l.37)', () => {
    const banc = monter({ meneur: N1.cout, associe: N1.cout }, [], { meneur: rentier() });
    fonderAPlusieurs(banc);
    clore(banc);
    evenement(banc, 'maitre-absent-de-fixture', choisit(S_BRONZE));
    const suivant = [sourcesPour(banc, MENEUR), sourcesPour(banc, ASSOCIE), sourcesPour(banc)];
    clore(banc);
    const clos = sourcesPour(banc, MENEUR);
    evenement(banc, 'tournoi-de-fixture');
    const tournoi = sourcesDeLEntreprise(banc.getState(), ref(banc)).find((x) => x.id === S_TOURNOI);
    clore(banc);
    const apresLaCloture = sourcesPour(banc, ASSOCIE).some(([id]) => id === S_TOURNOI);
    rouvrir(banc);
    const base = [[S_OR, 'or', 2], [S_BRONZE, 'bronze', 1], [S_ALTERNE, 'or', 3]];
    expect([suivant, clos, [tournoi?.label, tournoi?.statut], apresLaCloture, sourcesPour(banc, ASSOCIE)]).toEqual([
      [[[S_OR, 'or', 2], [S_BRONZE, 'argent', 1], [S_ALTERNE, 'or', 3]], base, base], base, ['Tournoi de fixture', statut('or', 2)], true, base,
    ]);
  });

  it('`uneFois` : une seule prise par une Source de l’Entreprise ; `toutes` : les autres Activités refusées (ADE3 12 l.39 ; ADE3 11 l.29)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    evenement(banc, 'gros-coup-de-fixture');
    banc.actions.fenetreChoisir('interlude', 'activite', revenus(banc), MENEUR);
    const avant = valeursDeLaSource(banc).find(([v]) => v === S_OR)?.[1];
    gagner(banc, S_OR);
    banc.actions.fenetreChoisir('interlude', 'activite', revenus(banc), MENEUR);
    const apres = valeursDeLaSource(banc).filter(([v]) => v !== null).map(([, refus]) => refus !== null);
    clore(banc);
    rouvrir(banc);
    const exigeant = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(exigeant);
    clore(exigeant);
    evenement(exigeant, 'client-exigeant-de-fixture', repond('oui'));
    expect([avant, apres, refusDuChoix(exigeant.getState(), 'interlude', 'activite', SALAIRE, MENEUR), offreDe(exigeant.getState(), MENEUR, revenus(exigeant)) >= 0]).toEqual([
      null, [true, true, true], { motif: 'revenusObliges', qui: 'Meneur' }, true,
    ]);
  });

  it('le devoir de l’Elfe (R11.1) : trois semaines, rien ne lui est demandé ; une semaine sans devoir, l’obligation et l’offre', () => {
    const exigence = (semaines: number) => {
      const banc = monter({ meneur: N1.cout }, [], { meneur: { ...rentier(), species: 'hauts-elfes' } });
      fonderSourcee(banc);
      clore(banc);
      const etapes = evenement(banc, 'client-exigeant-de-fixture', repond('oui'), { semaines });
      const mods = (banc.getState().interlude!.perHero[MENEUR].modificateurs ?? []).map((m) => m.op);
      return [banc.getState().interlude!.perHero[MENEUR].elfDuty ?? false, de(etapes, 'choixDeFlux').length, mods];
    };
    expect([exigence(3), exigence(1)]).toEqual([[true, 0, []], [false, 1, ['revenusObliges', 'activiteOfferte']]]);
  });

  it('Exténué au début de la prochaine aventure : rien pendant l’interlude, posé à sa clôture (ADE3 12 l.35)', () => {
    const banc = monter({ meneur: N1.cout }, [], { meneur: rentier() });
    fonderSourcee(banc);
    clore(banc);
    evenement(banc, 'riposte-de-fixture', repond('oui'));
    const pendant = hasCondition(meneur(banc), 'extenue');
    clore(banc);
    expect([pendant, hasCondition(meneur(banc), 'extenue')]).toEqual([false, true]);
  });

  it('la Faveur rabaissée (ADE3 16 l.31) : importante → majeure, mineure acquittée, au choix entre deux, et celle d’un co-investisseur au créancier', () => {
    const rabaisser = (dues: [string, 'mineure' | 'majeure' | 'importante', string][], choix?: number) => {
      const banc = monter({ meneur: N1.cout, associe: N1.cout });
      pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(ENTREPRISE), apports: [[MENEUR, N1.minimum], [ASSOCIE, N1.minimum]], creancier: PRETEUR });
      clore(banc);
      for (const [id, level, owedTo] of dues) banc.getState().accorderLaFaveur(id, level, owedTo, owedTo, 'due');
      const cible = choix === undefined ? undefined : banc.getState().favors[choix].id;
      const etapes = evenement(banc, 'dette-acquittee-de-fixture', cible === undefined ? undefined : choisit(cible));
      return [de(etapes, 'choixDeLEntreprise').map((e) => (e.options ?? []).length), faveurs(banc)];
    };
    expect([
      rabaisser([[MENEUR, 'importante', 'Comte']]), rabaisser([[MENEUR, 'mineure', 'Comte']]),
      rabaisser([[MENEUR, 'majeure', 'Comte'], [MENEUR, 'mineure', 'Baron']], 0),
      rabaisser([[ASSOCIE, 'majeure', PRETEUR], [ASSOCIE, 'mineure', 'Baron']]),
    ]).toEqual([
      [[], [[MENEUR, 'majeure', 'Comte']]], [[], []],
      [[2], [[MENEUR, 'mineure', 'Comte'], [MENEUR, 'mineure', 'Baron']]],
      [[], [[ASSOCIE, 'mineure', PRETEUR], [ASSOCIE, 'mineure', 'Baron']]],
    ]);
  });

  it('les exclusions de la Bande (ADE3 12 l.53-57) : sa rangée gardée joue l’Événement alternatif 1 de sa sorte ; une autre sorte, l’effet de la rangée', () => {
    const garde = (id: string) => {
      const banc = monter({ meneur: 2400 });
      fonder(banc, [[MENEUR, N1.cout]], id);
      clore(banc);
      evenement(banc, 'garde-de-fixture');
      return [entreprise(banc)?.modDeGain, 3 - restantes(banc)];
    };
    expect([garde(BANDE), garde(ENTREPRISE)]).toEqual([[{ mod: 5, rangee: 'bande-ae1-de-fixture' }, 0], [undefined, 1]]);
  });

  it('la sauvegarde rouvre une suite de chaque forme et une Source inventée bornée (R10.C4)', () => {
    const banc = monter({ meneur: N1.cout, associe: 2400 }, [], { meneur: rentier() });
    fonderSourcee(banc);
    fonderLaBande(banc);
    clore(banc);
    evenement(banc, 'admirateur-de-fixture');
    clore(banc);
    tirer(banc, { [MENEUR]: [EVENEMENTS, rangee('penurie-de-fixture')], [ASSOCIE]: [EVENEMENTS, rangee('tournoi-de-fixture')] }, undefined, { deDuMonde: 5 });
    clore(banc);
    const cat = banc.getState().catalogue;
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(banc.getState(), 'x')), null, cat);
    if (typeof lue === 'string') throw new Error(`save refusée : ${JSON.stringify(lue)}`);
    const rechargees = chargerLaSave(lue, cat).etat.entreprises;
    expect([entreprise(banc)?.suites?.length, entreprise(banc, ASSOCIE)?.sourcesInventees?.[0]?.jusqua, rechargees]).toEqual([2, 'aventure', banc.getState().entreprises]);
  });
});
