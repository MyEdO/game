/** Les Entreprises des essais, livre et catalogue. */
import { TABLE_DES_IMPAYES } from './creances';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { EntreeDuJournal } from '../engine/journal';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { withBourseMoney, bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nourri } from '../engine/privation.testkit';
import { avecLaCompagnie, avecLaPosition } from './compagnies';
import { pratiquer, tirerSansEffet, activiteOuverte, idDeLActivite } from './interlude.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { draineEtapes, type ChoisitCle, type PoseDe, jetSansEffet, tomberLesDes } from './cascade.testkit';
import type { CascadeStep } from './pendings/cascade';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { activiteDuVerbe } from './verdictsDInterlude/accueil';
import { entrepriseDe, entrepriseDuHeros, sourcesDeLEntreprise } from './entreprises';
import { payerLeTravail } from './travailDesCompagnies';
import { semaineCourante } from '../engine/gages';
import { garanti } from '../lib/garanti';
import type { Creancier } from '../data/schemas/grammaire/etablissement';
import type { Combatant } from '../engine/types';
import type { PlaceService } from './worldMap';
import { porteurParId } from './monde/combatants';
import { prendLesRevenus } from '../engine/effetsDActivite';

export const source = { book: 'archives-de-l-empire-3', page: 7 };
export const ENTREPRISE = 'entreprise-de-fixture';
export const BANDE = 'bande-de-fixture';
export const TAVERNE = 'taverne-de-fixture';
export const FONDER = 'fonder-de-fixture';
export const DEVELOPPER = 'developper-de-fixture';
export const REMBOURSER = 'rembourser-de-fixture';
export const SALAIRE = 'salaire-de-fixture';
export const PRETEUR = 'Prêteur de fixture';
/** Le créancier `nom`, sous les traits d'une créature du livre. */
export const creancierNeuf = (nom: string): Creancier => ({ nom, qualite: 'de fixture', figure: { id: 'humain' } });
export const N1 = { cout: 1200, minimum: 120, interet: 60 };
export const N2 = { cout: 12000, minimum: 1200, interet: 600 };
export const SOURCEE = 'entreprise-a-sources-de-fixture';
const RENTIER = 'rentier-de-fixture';
export const S_OR = 'source-or-de-fixture';
export const S_BRONZE = 'source-bronze-de-fixture';
export const S_ALTERNE = 'source-alternee-de-fixture';
export const RAVITAILLEUSE = 'entreprise-ravitailleuse-de-fixture';
export const EVENEMENTS = 'evenements-d-entreprise-de-fixture';
const SUITES = 'suites-d-entreprise-de-fixture';
const MECENE = 'mecene-de-fixture';
export const S_TOURNOI = 'source-tournoi-de-fixture';
type Echelon = 'bronze' | 'argent' | 'or';
export const statut = (tier: Echelon, standing: number) => ({ tier, standing });
export const sourceNeuve = (id: string, skill: string, tier: Echelon, standing: number, alterne?: true) =>
  ({ id, label: `Source ${id}`, tests: [{ skill: { id: skill } }], statut: statut(tier, standing), ...(alterne ? { alterne } : {}) });
export const niveau = (n: { cout: number; minimum: number; interet: number }) =>
  ({ price: { montant: { brass: n.cout }, payeur: 'heros' }, credit: { minimum: n.minimum, interet: n.interet }, source });
const auHeros = (...ops: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops } });
const activite = (id: string, flow: object) => ({ type: 'activities', id, label: id, contexts: ['interlude'], source, temps: { activites: 1 }, flow });
/** Les rangées de la table d'Événements d'Entreprise de fixture, au dé de leur rang : chacune les ops d'une rangée
 *  d'ADE3 09 que le banc prouve. */
export const RANGEES_D_ENTREPRISE: readonly (readonly [string, object[], object?])[] = [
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
const LIVRE = {
  'lieux-services.json': [
    { id: ENTREPRISE, type: 'lieux-services', label: 'Entreprise de fixture', niveaux: [niveau(N1), niveau(N2)], creanciers: [creancierNeuf(PRETEUR), creancierNeuf('Banquier de fixture')] },
    {
      id: BANDE, type: 'lieux-services', label: 'Bande de fixture', niveaux: [niveau({ cout: 1200, minimum: 0, interet: 120 })], creanciers: [creancierNeuf(PRETEUR)],
      evenements: [{ id: 'bande-ae1-de-fixture', min: 55, max: 57, label: 'AE1', ops: [{ op: 'modDeGain', mod: 5 }] }, { id: 'bande-ae2-de-fixture', min: 58, max: 60, label: 'AE2', ops: [] }],
    },
    { id: TAVERNE, type: 'lieux-services', label: 'Taverne de fixture' },
    {
      id: RAVITAILLEUSE, type: 'lieux-services', label: 'Entreprise ravitailleuse de fixture', creanciers: [creancierNeuf(PRETEUR)], hebergement: true,
      niveaux: [{ ...niveau(N1), apporte: { ravitaillement: 1, rest: { qualiteDuRepos: 'normale' } } }, { ...niveau(N2), apporte: { ravitaillement: 2, rest: { qualiteDuRepos: 'grande' } } }],
    },
    {
      id: SOURCEE, type: 'lieux-services', label: 'Entreprise à Sources de fixture', creanciers: [creancierNeuf(PRETEUR)], niveaux: [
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
export const sorte = (id: string) => idDeFixtureSousCatalogue('serviceDeLieu', id, undefined, AVEC_LES_SORTES);

const CHOIX_DU_CREANCIER = 'choix-du-creancier-de-fixture';
export const TIREE = 'table-tiree-de-fixture';
export const PAR_VALEUR = 'table-par-valeur-de-fixture';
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
export const PALIERS = [
  palier('palier-1-de-fixture', 1, 1, { op: 'interetMajore', facteur: 3 }, 'mineure'),
  palier('palier-2-de-fixture', 2, 2, { op: 'objetPerdu', tirage: 'plusPrecieux' }, 'majeure'),
  palier('palier-3-de-fixture', 3, null, { op: 'entrepriseSaisie' }, 'importante'),
];
/** La table des impayés de la suite, sous l'id que lit la clôture. */
export const TABLE_DES_IMPAYES_DE_FIXTURE = { id: TABLE_DES_IMPAYES, type: 'tables', kind: 'parValeur', label: 'Impayés de fixture', source, borneHauteOuverte: true, entries: PALIERS };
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
export const CAT = catalogueDuMode('joueur');
/** Le même livre, aucune de ses Activités ouverte (`contexts`). */
export const catalogueSansActivite = () => {
  const base = livreDe(AVEC_LES_SORTES);
  return catalogueDeTest({ ...base, 'activities.json': (base['activities.json'] ?? []).map((a) => ({ ...a, contexts: [] })) } as LivreDeTest);
};
export const ICI = lieuDeTest('ville-des-entreprises');
export const MENEUR = 'meneur';
export const ASSOCIE = 'associe';

/** Le héros `id`, nourri, `brass` sous de cuivre en bourse, porteur de `items`, sa fiche complétée de `fiche`. */
const heros = (id: string, brass: number, items: Combatant['items'] = [], fiche: Partial<Combatant> = {}): Combatant =>
  nourri(withBourseMoney(combattantDeTest({ id, label: id === MENEUR ? 'Meneur' : 'Associé', camp: 'groupe', items, ...fiche }), { gold: 0, silver: 0, brass }, idsDeTest, CAT));

/** Les entrées que chaque banc écrit à son journal, dès son ouverture (`capterLesEntrees`). */
const JOURNAUX = new WeakMap<Banc, EntreeDuJournal[]>();

/** Le banc : le meneur et l'associé aux bourses `bourses` (sous de cuivre), le meneur porteur de `items` et de la fiche
 *  `meneur`, au lieu fait de `services`, sous la règle du choix du créancier `mode`, celle de la Compétence de carrière
 *  `carriere` et la règle `argent-a-gaspiller` à `gaspiller`, un interlude de trois semaines ouvert, ses dés d'Événement
 *  posés sans effet. */
export function monter(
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
export function rouvrir(banc: Banc): void {
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
}
/** Les Faveurs de la partie : qui la doit, son niveau, à qui. */
export const faveurs = (banc: Banc) => banc.getState().favors.map((f) => [f.heroId, f.niveau, f.owedTo]);
export const bourse = (banc: Banc, id: string) => toBrass(bourseOf(banc.getState().party.find((h) => h.id === id)!));
export const restantes = (banc: Banc, id = MENEUR) => banc.getState().interlude!.perHero[id].left;
/** L'Entreprise que gère le héros `id`. */
export const entreprise = (banc: Banc, id = MENEUR) => {
  const ref = entrepriseDuHeros(banc.getState(), id);
  return ref && entrepriseDe(banc.getState(), ref);
};
/** Les établissements du lieu : leur sorte et leur niveau. */
export const batis = (banc: Banc) => (banc.getState().worldMap!.places[0].services ?? []).map((sv) => [sv.kind.id, sv.niveau]);
/** Le meneur fonde une Entreprise de la sorte `id`, les apports `apports` réglés, le créancier de fixture choisi. */
export const fonder = (banc: Banc, apports: [string, number][], id = ENTREPRISE) =>
  pratiquer(banc.getState, MENEUR, FONDER, { batiment: sorte(id), apports, creancier: PRETEUR });
/** Ce que disent les entrées du journal d'intérêt. */
export const interetsAuJournal = (banc: Banc) => garanti(JOURNAUX.get(banc), 'journal', 'journal du banc').flatMap((e) => (e.sorte === 'donnee' && e.detail && e.detail.nature.startsWith('interet') ? [e.detail] : []));

/** Le meneur, Rentier de fixture au niveau `niveau`, Ragot de carrière poussé à `ragot`. */
export const rentier = (niveau = 1, ragot = 0): Partial<Combatant> => ({ career: RENTIER, careerLevel: niveau, skills: [{ id: 'ragot', advances: ragot, characteristic: 'sociabilite' }] });
/** Le meneur fonde l'Entreprise à Sources à tout son coût, sans dette. */
export const fonderSourcee = (banc: Banc, id = MENEUR) => pratiquer(banc.getState, id, FONDER, { batiment: sorte(SOURCEE), apports: [[id, N1.cout]] });
export const revenus = (banc: Banc, id = MENEUR) => activiteDuVerbe(banc.getState().party.find((h) => h.id === id)!, prendLesRevenus, banc.getState().catalogue)!.id;
/** Le héros `id` prend ses Revenus par la Source `sourceId` (sa carrière sans elle), son jet tombé à 05 ; rend la
 *  Compétence du Test et son état d'interlude. */
export function gagner(banc: Banc, sourceId?: string, id = MENEUR) {
  pratiquer(banc.getState, id, revenus(banc, id), sourceId === undefined ? {} : { sourceId });
  const test = activiteOuverte(banc.getState())?.rollLabel;
  banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.getState().jetImposerLeResultat('cascade', 5, idDeLActivite(banc.getState()));
  banc.getState().jetValider('cascade');
  tomberLesDes(banc.getState);
  return { test, st: banc.getState().interlude!.perHero[id] };
}
export const sources = (banc: Banc) => sourcesDeLEntreprise(banc.getState(), entrepriseDuHeros(banc.getState(), MENEUR)!).map((x) => [x.id, x.statut.tier, x.statut.standing]);
export const valeursDeLaSource = (banc: Banc, id = MENEUR) => (reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'source', id).valeurs ?? []).map((v) => [v.valeur, v.refus]);

/** Le meneur, en réserve, travaille une semaine dans une compagnie à l'IA ; rend le jet de son Test de gain. */
export function travailler(banc: Banc) {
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

/** Un interlude de `semaines` semaines (trois par défaut) ouvert où chaque héros de `rangees` choisit la table
 *  `[table, dé]` quand elle lui est offerte et y tombe au dé ; tout autre dé de table posé sans effet, un dé du monde posé à
 *  `deDuMonde` (lancé sans lui), tout autre choix tranché par `choisir`. Rend les étapes jouées. */
export function tirer(banc: Banc, rangees: Record<string, readonly [string, number]>, choisir?: ChoisitCle, { deDuMonde, semaines = 3 }: { deDuMonde?: number; semaines?: number } = {}): CascadeStep[] {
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
export const ref = (banc: Banc) => entrepriseDuHeros(banc.getState(), MENEUR)!;
export const meneur = (banc: Banc) => banc.getState().party.find((h) => h.id === MENEUR)!;
