/**
 * LES RÈGLES PROPRES À UNE SORTE D'ENTREPRISE (MyEdO/game#5481, `docs/plans/2026-12-24-regles-des-entreprises.md`) : les
 * aménagements que ses niveaux ouvrent, les pièces et les gens qu'ils livrent, et leur retrait ; la Source servie par une
 * pièce ; les Événements qui volent, abîment, améliorent ou acquièrent un bien ; les biens perdus en aventure ; les avantages de ses
 * investisseurs, chacun éteint hors de sa condition ; les suites d'un gain ; la faveur du dieu ; la réussite d'office.
 * ADE3 06 l.42 ; ADE3 09 l.19, l.27, l.91, l.131 ; ADE3 10 à 19
 *
 * Sortes, bête, véhicule et objet DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import type { Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { regle } from '../data/schemas/catalogue/catalogue';
import { amenagementsActifs } from '../engine/croissances';
import { refKey } from '../engine/careerSlots';
import { evalCondition } from '../engine/conditionsDuFlux';
import { type Condition } from '../engine/flowCore';
import { testValueParts } from '../engine/skills';
import { passifsPosesSur } from '../engine/suspension';
import { issuesOffertes } from '../engine/issueDeSeance';
import { resetCadence, setCadence } from '../engine/cadence';
import { willAutoResolve } from './combatAuto';
import { amenager } from './amenagements';
import { compterLesBiens, compterLesPertes, remettreLesBiens } from './biensDEntreprise';
import { BETE_DE_FIXTURE, DRESSE_A_LA_CHASSE, LIVRE_DE_LA_BETE, TRAITS_DE_DRESSAGE } from './betesDeFixture.testkit';
import { conditionCtxDe } from './bourseFlow';
import { applyEffects } from './effets/effets';
import { draineEtapes, type ChoisitCle } from './cascade.testkit';
import { avecLaPosition, membreParId } from './compagnies';
import { dechoir, developper, refusDeBatir } from './developpement';
import { entrepriseDe, piecesQuiServent, seuilDeLaPlanque, sourcesDeLEntreprise } from './entreprises';
import { jouerLesSuitesDuGain } from './gainsDEntreprise';
import { ASSOCIE, PATRON, REF, VILLE, AILLEURS, gens, monter, service } from './personnel.testkit';
import { creancierNeuf } from './entreprises.testkit';
import { sourceDeRangee } from '../engine/types';

const source = { book: 'archives-de-l-empire-3', page: 6 };
const SORTE = 'manege-de-fixture';
const CHAR = 'char-de-fixture';
const OUTIL = 'outil-de-fixture';
const ART = 'art-de-fixture';
const DEFAUT = 'peu-fiable';
const RAGOT = { skill: { id: 'ragot' } };
const [S_LIBRE, S_MONTEE] = ['source-libre-de-fixture', 'source-montee-de-fixture'];
const bete = (plus: object = {}) => ({ modele: { type: 'creature', id: BETE_DE_FIXTURE }, ...plus });
const char = (plus: object = {}) => ({ modele: { type: 'vehicle', id: CHAR }, ...plus });
const outil = (plus: object = {}) => ({ modele: { type: 'trapping', id: OUTIL }, ...plus });
const revenu = (id: string, plus: object = {}) => ({ id, label: `Source ${id}`, tests: [RAGOT], statut: { tier: 'argent', standing: 2 }, ...plus });
const niveau = (plus: object = {}) => ({ price: { montant: { brass: 100 }, payeur: 'heros' }, credit: { minimum: 0, interet: 1 }, source, ...plus });
const marque = (id: string, plus: object) => ({ id, label: `Marque ${id}`, ...plus });
const choix = (id: string, parmi: string[], plus: object = {}) => ({ id, parmi, ...plus });

/** Le catalogue d'une sorte d'Entreprise aux niveaux `niveaux` et aux marques `marques`. */
const catalogueDe = (niveaux: object[], marques: object[] = []) => catalogueAvec({
  ...LIVRE_DE_LA_BETE, 'creatures.json': LIVRE_DE_LA_BETE['creatures.json']!.map((c) => ({ ...c, specialisationDeDressage: 'chien' })), 'traits.json': TRAITS_DE_DRESSAGE,
  'skills.json': [{ id: ART, type: 'skills', label: 'Art de fixture', characteristic: 'dexterite', acces: 'avancee', source, specs: [{ id: 'flute', label: 'Flûte' }, { id: 'viole', label: 'Viole' }] }],
  'vehicles.json': [{ id: CHAR, type: 'vehicles', label: 'Char de fixture', source, enc: 10, chargement: 25, purchase: { price: { gold: 1 } } }],
  'trappings.json': [{ id: OUTIL, type: 'trappings', label: 'Outil de fixture', accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], availability: 'commune', price: { gold: 0, silver: 1, brass: 0 }, source }],
  'lieux-services.json': [{ id: SORTE, type: 'lieux-services', label: 'Manège de fixture', icon: 'objet/dague', source, creanciers: [creancierNeuf('Prêteur de fixture')], niveaux, ...(marques.length ? { marques } : {}) }],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)

type Options = Omit<Parameters<typeof monter>[0] & object, 'catalogue' | 'sorte'>;
const ouvrir = (niveaux: object[], marques: object[] = [], options: Options = {}) => monter({ catalogue: catalogueDe(niveaux, marques), sorte: SORTE, ...options });
/** Joue `geste`, chaque choix sur ce que rend `choisir`, chaque dé sur `de`. */
function jouer(banc: Banc, geste: () => void, choisir?: ChoisitCle, de = 1): Banc {
  geste();
  draineEtapes(banc.getState, 200, () => de, choisir);
  return banc;
}
/** Un choix par étape, dans l'ordre. */
const tourATour = (...cles: string[]): ChoisitCle => (e) => (e.options ? cles.shift() : undefined);
const amenage = (banc: Banc, ...cles: string[]) => jouer(banc, () => { amenager(banc.getState, banc.setState, REF); }, tourATour(...cles));
const opSur = (banc: Banc, op: object, { de = 1, choisir }: { de?: number; choisir?: ChoisitCle } = {}) =>
  jouer(banc, () => applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: PATRON, ops: [op] } as never], undefined, 'Événement de fixture', { heroId: PATRON, source: sourceDeRangee('rangee-de-fixture') } as never), choisir, de);
const poses = (banc: Banc) => (service(banc)?.marques ?? []).filter((m) => m.origine).map((m) => m.id);
const heros = (banc: Banc, id = PATRON) => membreParId(banc.getState(), id)!;
/** Les biens de l'Entreprise en état, par propriétaire. */
const biens = (banc: Banc) => [
  ...banc.getState().possessions.filter((p) => p.bien && !p.destroyed).map((p) => [p.nature, p.ownerId]),
  ...banc.getState().party.flatMap((h) => (h.items ?? []).filter((it) => it.bien).map((it) => [it.trappingId, h.id])),
];
const mods = (banc: Banc, skill = 'ragot', id = PATRON) => testValueParts(heros(banc, id), { skill: { id: skill } } as never, undefined, banc.getState().catalogue).filter((l) => l.ref?.id === SORTE).map((l) => l.value);

describe('les aménagements d’un niveau (ADE3 06 l.42)', () => {
  const MARQUES = [
    marque('ecurie', { biens: [bete({ count: 2 })] }), marque('un-char-chacun', { biens: [char({ parInvestisseur: true })] }),
    marque('outils', { biens: [outil()] }), marque('garnison', { apporte: { sousGarde: true }, gens: [{ id: 'gardes', count: 3 }] }),
    marque('gardes', { poste: {} }), marque('menagerie', { biens: [bete()] }),
  ];
  it('un choix sans alternative se fait d’office ; un autre attend l’investisseur au plus grand apport', () => {
    const banc = amenage(ouvrir([niveau({ amenagements: [choix('dotation', ['outils']), choix('train', ['ecurie', 'un-char-chacun'])] })], MARQUES, { investisseurs: [PATRON, ASSOCIE] }), 'un-char-chacun');
    expect([poses(banc), biens(banc)]).toEqual([['outils', 'un-char-chacun'], [['vehicule', PATRON], ['vehicule', ASSOCIE], [OUTIL, PATRON]]]);
  });
  /** MUTATION : `ouvrirLEtape` dans `amenager` (`noyau/amenagements.ts`) — rouge. */
  it('en cadence Rapide, le choix d’un aménagement attend le joueur (#7103)', () => {
    const banc = ouvrir([niveau({ amenagements: [choix('train', ['ecurie', 'garnison'])] })], MARQUES);
    try {
      setCadence('rapide');
      amenager(banc.getState, banc.setState, REF);
      banc.reprendreLesEnAttente();
      const { pendingCascade } = banc.getState();
      expect([pendingCascade?.participants.map((e) => [e.kind, e.chosen]), willAutoResolve(banc.getState()), poses(banc)]).toEqual([[['amenagement', undefined]], false, []]);
    } finally { resetCadence(); }
  });
  it('un aménagement emploie ses gens, et ses bêtes naissent à l’établissement', () => {
    const banc = amenage(ouvrir([niveau({ amenagements: [choix('a', ['ecurie', 'garnison'], { count: 2 })] })], MARQUES));
    expect([poses(banc), gens(banc).gardes, banc.getState().possessions.map((p) => p.location)]).toEqual([['ecurie', 'garnison'], 3, [{ kind: 'au-lieu', ref: REF }, { kind: 'au-lieu', ref: REF }]]);
  });
  it('plusieurs se choisissent un à un ; une option `seuls` les vaut tous, et ne s’ajoute à aucune', () => {
    const niveaux = [niveau({ amenagements: [choix('faste', ['ecurie', 'outils', 'garnison', 'menagerie'], { count: 2, seuls: ['menagerie'] })] })];
    const offertes: string[][] = [];
    const banc = ouvrir(niveaux, MARQUES);
    const suite = tourATour('outils', 'garnison');
    jouer(banc, () => { amenager(banc.getState, banc.setState, REF); }, (e) => { if (e.kind === 'amenagement') offertes.push((e.options ?? []).map((o) => o.key)); return suite(e); });
    expect([poses(banc), offertes, poses(amenage(ouvrir(niveaux, MARQUES), 'menagerie'))]).toEqual([
      ['outils', 'garnison'], [['ecurie', 'outils', 'garnison', 'menagerie'], ['ecurie', 'garnison']], ['menagerie'],
    ]);
  });
  it('le développement ouvre les choix du niveau ; sa perte les retire avec leurs pièces', () => {
    const banc = amenage(ouvrir([niveau({ amenagements: [choix('dotation', ['outils'])] }), niveau({ amenagements: [choix('train', ['ecurie'])] })], MARQUES));
    jouer(banc, () => developper(banc.getState, banc.setState, REF));
    const developpe = [poses(banc), biens(banc).length];
    jouer(banc, () => { dechoir(banc.getState, banc.setState, REF); amenager(banc.getState, banc.setState, REF); });
    expect([developpe, poses(banc), biens(banc)]).toEqual([[['outils', 'ecurie'], 3], ['outils'], [[OUTIL, PATRON]]]);
  });
  it('un choix redéclaré par un niveau remplace celui d’avant (ADE3 10 l.27)', () => {
    const banc = amenage(ouvrir([niveau({ amenagements: [choix('train', ['outils'])] }), niveau({ amenagements: [choix('train', ['garnison'])] })], MARQUES));
    jouer(banc, () => developper(banc.getState, banc.setState, REF));
    const sert = (niveau: number) => amenagementsActifs(service(banc)!, niveau, banc.getState().catalogue).map((x) => x.marque.id);
    expect([sert(1), sert(2), biens(banc)]).toEqual([['outils'], ['garnison'], [[OUTIL, PATRON]]]);
  });
  it('un niveau que la dette suspend rend ses pièces, livrées de nouveau quand elle est soldée (ADE3 09 l.11)', () => {
    const niveaux = [niveau({ amenagements: [choix('dotation', ['outils'])] }), niveau({ amenagements: [choix('train', ['ecurie'])] })];
    const banc = amenage(ouvrir(niveaux, MARQUES, { dette: { montant: 100, creancier: 'Prêteur de fixture', impayes: 0 } }));
    jouer(banc, () => developper(banc.getState, banc.setState, REF));
    opSur(banc, { op: 'niveauPerdu', suspenduSousDette: true });
    const suspendu = [poses(banc), biens(banc)];
    banc.setState((s) => ({ entreprises: { [cleDuNoeud(REF)]: (({ dette: _, ...e }) => e)(s.entreprises[cleDuNoeud(REF)]!) } }));
    expect([suspendu, biens(amenage(banc))]).toEqual([[['outils', 'ecurie'], [[OUTIL, PATRON]]], [['bete', PATRON], ['bete', PATRON], [OUTIL, PATRON]]]);
  });
  it('le renvoyé laisse ses biens à un investisseur qui reste (ADE3 06 l.42)', () => {
    const banc = amenage(ouvrir([niveau({ amenagements: [choix('dotation', ['outils'])] })], MARQUES, { investisseurs: [PATRON, ASSOCIE] }));
    remettreLesBiens(banc.getState, banc.setState, [PATRON]);
    expect(biens(banc)).toEqual([[OUTIL, ASSOCIE]]);
  });
});

describe('la Source servie par une pièce (ADE3 06 l.40 ; ADE3 10 l.15-17)', () => {
  const niveaux = [niveau({ apporte: { sources: [revenu(S_LIBRE), revenu(S_MONTEE, { exige: [{ type: 'creature', id: BETE_DE_FIXTURE }] })] }, amenagements: [choix('train', ['ecurie'])] })];
  it('compte la bête de l’Entreprise ou d’un investisseur, ni perdue ni malade', () => {
    const banc = ouvrir(niveaux, [marque('ecurie', { biens: [bete()] })]);
    const servie = () => piecesQuiServent(banc.getState(), REF, sourcesDeLEntreprise(banc.getState(), REF).find((x) => x.id === S_MONTEE)!).length;
    const avant = servie();
    amenage(banc);
    const livree = servie();
    banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, convalescente: 'mal' })) as never }));
    expect([avant, livree, servie()]).toEqual([0, 1, 0]);
  });
});

describe('les Événements d’un bien (ADE3 09)', () => {
  const MARQUES = [marque('fonds', { biens: [bete(), char(), outil()] }), marque('coffre', { biens: [outil()], apporte: { sousGarde: true } }), marque('betes', { biens: [bete()] }), marque('chars', { biens: [char()] })];
  const dote = (id: string) => amenage(ouvrir([niveau({ amenagements: [choix('dotation', [id])] })], MARQUES));
  const qualites = (banc: Banc) => banc.getState().possessions.flatMap((p) => ('qualities' in p ? p.qualities ?? [] : [])).map((q) => q.id);
  const voler = { op: 'bienDeLEntreprise', geste: 'voler' };
  const degrader = { op: 'bienDeLEntreprise', geste: 'degrader', qualities: [DEFAUT] };
  const ameliorer = { op: 'bienDeLEntreprise', geste: 'ameliorer', qualities: ['pratique', 'solide'] };
  it('un vol prend le plus cher des biens qui s’emportent, rien sous garde (l.19)', () => {
    expect([biens(opSur(dote('fonds'), voler)), biens(opSur(dote('coffre'), voler))]).toEqual([[['bete', PATRON], ['vehicule', PATRON]], [[OUTIL, PATRON]]]);
  });
  it('un véhicule abîmé gagne le Défaut, puis se perd ; amélioré, il le perd, puis gagne l’Atout (l.27, l.91)', () => {
    const banc = opSur(dote('chars'), degrader);
    const abime = qualites(banc);
    const perdu = biens(opSur(opSur(dote('chars'), degrader), degrader));
    opSur(banc, ameliorer);
    const gueri = qualites(banc);
    opSur(banc, ameliorer);
    expect([abime, perdu, gueri, qualites(banc)]).toEqual([[DEFAUT], [], [], ['pratique']]);
  });
  it('une bête sans Dressage tombe malade, puis se perd ; améliorée, elle guérit, puis apprend (l.27, l.91)', () => {
    const banc = opSur(dote('betes'), degrader);
    const malade = () => banc.getState().possessions.map((p) => p.nature === 'bete' && !!p.convalescente);
    const atteinte = malade();
    const perdue = biens(opSur(opSur(dote('betes'), degrader), degrader));
    opSur(banc, ameliorer);
    const saine = malade();
    opSur(banc, ameliorer);
    const [p] = banc.getState().possessions;
    expect([atteinte, perdue, saine, p.nature === 'bete' && p.learnedTraits?.length]).toEqual([[true], [], [false], 1]);
  });
  it('une bête dressée abîmée perd un Dressage (l.27)', () => {
    const banc = dote('betes');
    banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, learnedTraits: [DRESSE_A_LA_CHASSE] })) as never }));
    const [p] = opSur(banc, degrader).getState().possessions;
    expect(p.nature === 'bete' && [p.learnedTraits ?? [], !!p.convalescente]).toEqual([[], false]);
  });
  it('un bien neuf se choisit parmi ceux de la sorte que paie son coût (l.131)', () => {
    const banc = opSur(dote('chars'), { op: 'bienDeLEntreprise', geste: 'acquerir' }, { choisir: () => CHAR });
    expect(biens(banc)).toEqual([['vehicule', PATRON], ['vehicule', PATRON]]);
  });
});

describe('les biens perdus en aventure (ADE3 06 l.42)', () => {
  it('au seuil de la règle, le Statut des Sources baisse d’un rang et le compte repart', () => {
    const banc = amenage(ouvrir([niveau({ apporte: { sources: [revenu(S_LIBRE)] }, amenagements: [choix('dotation', ['fonds'])] })], [marque('fonds', { biens: [char({ count: 9 })] })]));
    const seuil = regle('pertes-d-entreprise', banc.getState().catalogue);
    const perdre = (n: number) => {
      compterLesBiens(banc.getState, banc.setState);
      banc.setState((s) => ({ possessions: s.possessions.slice(n) }));
      compterLesPertes(banc.getState, banc.setState, REF);
      return [sourcesDeLEntreprise(banc.getState(), REF)[0].statut.standing, entrepriseDe(banc.getState(), REF)?.inventaire?.perdus];
    };
    expect([perdre(seuil - 1), perdre(1), perdre(0)]).toEqual([[2, seuil - 1], [1, 0], [1, 0]]);
  });
});

describe('les avantages des investisseurs (ADE3 10 à 19)', () => {
  const bonus = { ops: [{ op: 'testMod', amount: 20, skills: [{ id: 'ragot' }] }] };
  const avantage = (plus: object, options: Options = {}, etat: object = {}) => {
    const banc = ouvrir([niveau({ apporte: { sources: [revenu(S_LIBRE)], avantages: [{ id: 'a', ...bonus, ...plus }] } })], [], options);
    banc.setState((s) => ({ entreprises: { [cleDuNoeud(REF)]: { ...s.entreprises[cleDuNoeud(REF)], ...etat } } }));
    return banc;
  };
  it('vaut à ses seuls investisseurs, partout sans `ou`', () => {
    const banc = avantage({}, { ici: AILLEURS });
    expect([mods(banc), mods(banc, 'ragot', ASSOCIE), mods(banc, 'charme')]).toEqual([[20], [], []]);
  });
  it('`investi` demande le montant versé (ADE3 14 l.19)', () => {
    expect([mods(avantage({ investi: 100 })), mods(avantage({ investi: 101 }))]).toEqual([[20], []]);
  });
  it('`ou: enceinte` s’éteint hors de l’établissement ; `tous` y couvre le groupe (ADE3 13 l.19)', () => {
    const banc = avantage({ ou: 'enceinte', tous: true });
    const dedans = [mods(banc), mods(banc, 'ragot', ASSOCIE)];
    banc.setState((s) => avecLaPosition(s, { lieu: AILLEURS }));
    expect([dedans, mods(banc), mods(banc, 'ragot', ASSOCIE)]).toEqual([[[20], [20]], [], []]);
  });
  it('`gagnant` attend des Revenus pris par la Source, hors de l’interlude (ADE3 16 l.19)', () => {
    const prise = { dernieresPrises: [{ heroId: PATRON, source: S_LIBRE }] };
    const banc = avantage({ gagnant: [S_LIBRE] }, {}, prise);
    const hors = mods(banc);
    banc.setState({ screen: 'interlude' });
    banc.actions.ouvrirLInterlude(1);
    expect([hors, mods(banc), mods(avantage({ gagnant: [S_LIBRE] }))]).toEqual([[20], [], []]);
  });
  it('`dieu` ne vaut que si l’établissement lui est consacré ; une planque du niveau prend son seuil (ADE3 13 l.41 ; ADE3 12 l.27)', () => {
    const banc = avantage({ dieu: { id: 'morr' } });
    const profane = mods(banc);
    const consacrer = (id: string) => banc.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === VILLE ? { ...p, services: p.services!.map((x) => ({ ...x, dieu: { id } })) } : p)) } as never }));
    consacrer('sigmar');
    const autre = mods(banc);
    consacrer('morr');
    expect([profane, autre, mods(banc), seuilDeLaPlanque(ouvrir([niveau({ apporte: { planque: 1 } })]).getState(), PATRON)]).toEqual([[], [], [20], 1]);
  });
});

describe('les fondateurs et le niveau prêté', () => {
  it('le prérequis d’une Entreprise se juge sur ses fondateurs, pas sur leurs compagnons (ADE3 17 l.49)', () => {
    const banc = ouvrir([niveau({ prerequis: { kind: 'talent', id: 'noblesse' } })]);
    banc.setState((s) => ({ party: s.party.map((h) => (h.id === ASSOCIE ? { ...h, talents: [{ talentId: 'noblesse', times: 1 }] } : h)) }));
    expect([[PATRON], [PATRON, ASSOCIE]].map((fondateurs) => refusDeBatir(banc.getState(), SORTE, fondateurs)?.motif)).toEqual(['prerequisNonRempli', undefined]);
  });
  it('`niveau` lit le niveau dont l’Entreprise a les avantages, `developpee` celui qu’elle a bâti (ADE3 09 l.11, l.115)', () => {
    const lues = (options: Options) => {
      const banc = ouvrir([niveau(), niveau()], [], options);
      return [{ niveau: 2 }, { developpee: true }].map((c) => evalCondition({ kind: 'gereUneEntreprise', ...c } as Condition, conditionCtxDe(banc.getState()), banc.getState().catalogue));
    };
    expect([lues({}), lues({ periode: [{ op: { op: 'niveauProvisoire', pourLaProchaineAventure: 'jusquALaFin' }, rangee: 'fixture' }] }), lues({ niveau: 2 }), lues({ niveau: 2, dette: { montant: 1, creancier: 'Prêteur de fixture', impayes: 0, niveauSuspendu: true } })])
      .toEqual([[false, false], [true, false], [true, true], [false, false]]);
  });
});

describe('ce que l’Entreprise accorde à un héros', () => {
  it('la première suite d’un gain dont la condition est vraie, une fois (ADE3 19 l.19)', () => {
    const EFFET = 'lettre-de-l-edition';
    const banc = ouvrir([niveau({ apporte: { sources: [revenu(S_LIBRE)], auGain: [
      { when: { kind: 'talent', id: 'perspicace' }, ops: [{ op: 'grantTalent', talent: { id: 'chanceux' } }] },
      { when: { kind: 'not', of: { kind: 'effetDurable', id: EFFET } }, ops: [{ op: 'grantTalent', talent: { id: 'perspicace' } }, { op: 'effetDurable', effet: EFFET }] },
    ] } })]);
    const talents = () => heros(banc).talents.map((x) => x.talentId);
    jouerLesSuitesDuGain(banc.getState, banc.setState, heros(banc), S_LIBRE);
    const premiere = talents();
    jouerLesSuitesDuGain(banc.getState, banc.setState, heros(banc), S_LIBRE);
    expect([premiere, talents()]).toEqual([['perspicace'], ['perspicace', 'chanceux']]);
  });
  it('la Spécialisation choisie s’ajoute à celles de la Carrière (ADE3 18 l.19)', () => {
    const banc = opSur(ouvrir([niveau()]), { op: 'competenceAuChoix', skills: [ART], effet: 'art-de-la-troupe' }, { choisir: tourATour(refKey(ART, 'flute')) });
    expect(passifsPosesSur(heros(banc))).toEqual([{ op: 'grantCareerSkill', skill: { id: ART, spec: 'flute' } }]);
  });
  it('la grâce du dieu prête sa Compétence et son Talent ; à qui l’a déjà, le Miracle choisi (ADE3 13 l.31)', () => {
    const grace = { op: 'graceDuCulte', skill: { id: 'priere' }, talent: { id: 'saint' } };
    const consacree = () => {
      const banc = ouvrir([niveau()]);
      banc.setState((s) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === VILLE ? { ...p, services: p.services!.map((x) => ({ ...x, dieu: { id: 'sigmar' } })) } : p)) } as never }));
      return banc;
    };
    const profane = opSur(consacree(), grace);
    const pretre = consacree();
    pretre.setState((s) => ({ party: s.party.map((h) => (h.id === PATRON ? { ...h, talents: [{ talentId: 'saint', times: 1, spec: 'sigmar' }] } : h)) }));
    const miracles: string[] = [];
    const effets = (h: { activeEffects?: unknown[] }) => h.activeEffects ?? [];
    opSur(pretre, grace, { choisir: (e) => { const cle = e.options?.[0]?.key; if (cle) miracles.push(cle); return cle; } });
    expect([effets(heros(profane)), opSur(ouvrir([niveau()]), grace).getState().party.flatMap(effets), miracles.length]).toMatchObject([
      [{ passive: [{ op: 'competenceDeBase', skill: { id: 'priere' } }], duration: { scale: 'adventure' } }, { grantedTalent: { talentId: 'saint', spec: 'sigmar' }, duration: { scale: 'adventure' } }], [], 1,
    ]);
    expect(effets(heros(pretre))).toMatchObject([{ sortOuvert: { spell: miracles[0], dieu: 'sigmar' }, duration: { scale: 'adventure' } }]);
  });
  it('la réussite d’office aux Tests de la Compétence, sans compte ni menace (ADE3 16 l.19)', () => {
    const banc = opSur(ouvrir([niveau()]), { op: 'effetDurable', effet: 'marchandage-d-office', passive: [{ op: 'reussiteDOffice', skills: ['ragot'] }] });
    const cat = banc.getState().catalogue;
    expect([issuesOffertes(heros(banc), { skill: { id: 'ragot' } }, cat), issuesOffertes(heros(banc), { skill: { id: 'charme' } }, cat), issuesOffertes(heros(banc, ASSOCIE), { skill: { id: 'ragot' } }, cat)])
      .toEqual([[{ issue: 'reussite', de: null, avantLeJet: false }], [], []]);
  });
});
