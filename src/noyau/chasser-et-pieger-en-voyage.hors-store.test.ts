/**
 * Chasser, pêcher et piéger en voyage : l'Activité d'Étape que ferme l'équipement manquant, et le gibier qu'elle vise,
 * offerts, refusés ou joués au banc, sur un catalogue de fixture. LDB 09 l.562-564 ; EDOC 08 l.131-133, l.145 ;
 * CRB 030 l.25-27 ; DSLF 121 l.13-15 ; DSLF 124 l.7-22, l.30-39
 */
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items';
import { campaignStart } from '../engine/clock';
import { setDesFixes, resetDesFixes } from '../engine/fixedDie';
import { stacks } from '../engine/conditions';
import { faitsDe } from '../engine/faits';
import type { Combatant } from '../engine/types';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { LIVRE_DES_PROFILS, avecLesTablesDEtape, saisonsDuCalendrierDeFixture, type RangeeDEtape } from '../engine/profilsDeVoyageDeTest.testkit';
import { CONIFERES, FORET, LIVRE_DES_MILIEUX, PRAIRIE } from '../engine/milieuxDeTest.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, type PoseDe } from './cascade.testkit';
import { emptyScene, type Scene } from './monde/scene';
import { carteEcrite } from './worldMap';
import { lireSave, snapshotSave } from './persistance/save';
import { marcheursEnVue } from './travelPostes';
import { jetsEnVue } from './jetsEnVue';
import type { BatchParticipant } from './pendings';

const SOURCE = { book: 'livre-du-fourrage', page: 1 };
const ARC = 'arc-de-fixture';
const PIEGE = 'piege-de-fixture';
const REFUS = { chasse: 'Il faut un arc de fixture.', piegeage: 'Il faut un piège de fixture.' };
type ActiviteDeTest = NonNullable<LivreDeTest['activities.json']>[number];
type RegleDeTest = NonNullable<LivreDeTest['regles.json']>[number];

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); setDesFixes(true); });
afterEach(() => resetDesFixes());
const get = () => banc.getState();

const survie = { skill: { id: 'survie-en-exterieur' }, difficulty: 'intermediaire' } as const;
const activite = (id: string, extra: Partial<ActiviteDeTest>): ActiviteDeTest => ({
  id, type: 'activities', label: `Activité ${id}`, icon: 'navigation/activite', contexts: ['voyage'], failExtenue: true, source: SOURCE, tests: [survie], ...extra,
} as ActiviteDeTest);
/** Les Activités de voyage du banc : chasse et piégeage sous leur équipement, la recherche ouverte à tous. */
const ACTIVITES: ActiviteDeTest[] = [
  activite('chasse', {
    resolver: 'forage', fourrage: 'chasse', when: { kind: 'hasItem', objet: { id: ARC } }, refus: { texte: REFUS.chasse },
    variants: [{ when: { coeur: '5e', rule: 'fourrage-outils' }, tests: [{ ...survie, difficulty: 'accessible' }] }],
  }),
  activite('piegeage', { resolver: 'forage', fourrage: 'piegeage', tests: [{ skill: { id: 'piegeage' }, difficulty: 'intermediaire' }], when: { kind: 'hasItem', objet: { id: PIEGE } }, refus: { texte: REFUS.piegeage } }),
  activite('recherche', { resolver: 'forage', fourrage: 'recherche' }),
];
type ObjetDeTest = NonNullable<LivreDeTest['trappings.json']>[number];
const objet = (id: string, extra: Partial<ObjetDeTest> = {}): ObjetDeTest => ({ id, type: 'trappings', label: `Objet ${id}`, accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source: SOURCE, ...extra } as ObjetDeTest);
const CERF = 'cerf-de-fixture';
const LAPIN = 'lapin-de-fixture';
const OURS = 'ours-de-fixture';
/** Le cerf de la forêt, le lapin de la prairie, l'ours de l'une et de l'autre. */
const GIBIER: ObjetDeTest[] = [
  objet(CERF, { gibier: { jours: 10, difficulty: 'difficile' }, milieux: [FORET] }),
  objet(LAPIN, { gibier: { jours: 1, difficulty: 'intermediaire' }, milieux: [PRAIRIE] }),
  objet(OURS, { gibier: { jours: 3, difficulty: 'intermediaire' }, milieux: [FORET, PRAIRIE] }),
];
const FOURRAGE = {
  id: 'trouver-de-la-nourriture', type: 'regles', label: 'Fourrage de fixture', desc: 'Fourrage de fixture.', source: SOURCE,
  fourrage: { recherche: { aLaReussite: 1, perSL: { every: 1, amount: 1 } }, chasse: { aLaReussite: 2, perSL: { every: 1, amount: 2 } }, piegeage: { aLaReussite: 3, perSL: { every: 1, amount: 3 } } },
} satisfies RegleDeTest;
const OUTILS = { id: 'fourrage-outils', type: 'reglesOptionnelles', label: 'Outils de fixture', ref: 'CRB 030 l.27', maison: 'Témoin.', group: 'Voyage', kind: 'flag', default: true, coeur: '5e' } as const;

const TRAQUEUR = 'traqueur-de-fixture';
/** Le Talent de fixture dont la ligne « Tests » compte la chasse, hors du cerf. LDB 10 l.19, l.864 */
const TALENT = {
  id: TRAQUEUR, type: 'talents', label: 'Traqueur', source: SOURCE, max: 5, specs: [],
  test: { raw: 'La chasse, sauf au cerf', matches: [{ skill: { id: 'survie-en-exterieur' }, when: { kind: 'all', of: [
    { kind: 'testDActivite', activite: { id: 'chasse' }, milieux: [CONIFERES] },
    { kind: 'not', of: { kind: 'testDActivite', activite: { id: 'chasse' }, gibier: { id: CERF } } },
  ] } }] },
} as unknown as NonNullable<LivreDeTest['talents.json']>[number]; // ids de fixture hors de l'index des ids

/** La rencontre « Temps libre » de fixture : chaque héros choisit une Activité de voyage supplémentaire. EDOC 08 l.195 */
const TEMPS_LIBRE: RangeeDEtape['consequence'] = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'activiteDeVoyageSupplementaire' }] } };

/** L'enjeu de fixture des Activités, sous `enjeu`. */
const ENJEU: NonNullable<Exclude<ActiviteDeTest['stake'], string>> = [{ genre: 'reussite', titre: 'Réussite', effet: 'Des rations.' }, { genre: 'echec', titre: 'Échec', effet: 'Rien.' }];

/** Compose le catalogue du banc : Beau temps, une Rencontre sans suite ou le Temps libre, les seules Activités de fixture. */
function composer({ coeur = '4e', outils, tempsLibre, enjeu }: { coeur?: '4e' | '5e'; outils?: boolean; tempsLibre?: boolean; enjeu?: boolean } = {}): void {
  const fond = livreDe(get().catalogue);
  banc.recomposer(catalogueDeTest({
    ...fond, ...LIVRE_DES_PROFILS, coeur,
    regles: { ...fond.regles, 'voyage-etapes': true, ...(outils === undefined ? {} : { 'fourrage-outils': outils }) },
    'books.json': [...fond['books.json']!, { id: SOURCE.book, type: 'books', label: 'Le livre du fourrage', abbr: 'TEST', language: 'VF', folder: null }],
    'activities.json': enjeu ? ACTIVITES.map((a) => ({ ...a, stake: ENJEU, stakeForm: 'descripteur' })) : ACTIVITES,
    'milieux.json': [...(fond['milieux.json'] ?? []), ...LIVRE_DES_MILIEUX['milieux.json']],
    'trappings.json': [...fond['trappings.json']!, objet(ARC), objet(PIEGE), ...GIBIER],
    'talents.json': [...(fond['talents.json'] ?? []), TALENT],
    'regles.json': [...fond['regles.json']!.filter((r) => r.id !== FOURRAGE.id), FOURRAGE],
    'reglesOptionnelles.json': [...fond['reglesOptionnelles.json']!.filter((r) => r.id !== OUTILS.id), OUTILS],
    'weather.json': { ...fond['weather.json']!, seasons: saisonsDuCalendrierDeFixture([{ min: 1, max: null, weather: { id: 'beau' } }], { n: 1, sides: 100 }) },
    'tables.json': avecLesTablesDEtape(fond['tables.json']!, { n: 1, sides: 6 }, (c) => [{ min: 1, max: 6, id: `rencontre-${c}`, label: 'Une rencontre', ...(tempsLibre ? { consequence: TEMPS_LIBRE } : {}) }]),
  }));
}

const porte = (id: string) => ({ ...garanti(itemFromTrappingById(id, idsDeTest), id, 'objet de fixture'), uid: `uid-${id}` });
const heros = (items: string[], travelRole?: Combatant['travelRole']): Combatant => (blessuresSurLeProfil({
  id: 'h', label: 'Hilda', kind: 'heros',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], talents: [], weapons: [],
  skills: [{ id: 'survie-en-exterieur', advances: 20 }, { id: 'piegeage', advances: 10 }] as Combatant['skills'],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  items: items.map(porte), movement: 4, ...(travelRole ? { travelRole } : {}),
}) as Combatant);
const scene = (id: string): Scene => Object.assign(emptyScene('scene-test', 10, 10), { id, label: id });

/** Les régions du banc : le bois de conifères, la lande, et le même bois au Nouveau Monde. */
const provenanceDesMilieux = { maison: 'fixture' };
const REGIONS: Parameters<typeof carteEcrite>[0]['regions'] = [
  { id: 'bois', label: 'Bois', milieux: [CONIFERES], provenanceDesMilieux },
  { id: 'lande', label: 'Lande', milieux: [PRAIRIE], provenanceDesMilieux },
  { id: 'colonie', label: 'Colonie', milieux: [CONIFERES], provenanceDesMilieux, nouveauMonde: true },
];

const poser = (...party: Combatant[]): void => poserAu('colonie', 'colonie', ...party);
/** Pose `party` entre deux lieux de la région `lieux` que relie une route de la région `route`. */
function poserAu(lieux: string, route: string, ...party: Combatant[]): void {
  const region = { id: lieux };
  const worldMap = carteEcrite({
    id: 'c', label: 'c', regions: REGIONS,
    places: [{ id: 'pa', label: 'A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a' }, region }, { id: 'pb', label: 'B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b' }, region }],
    routes: [{ id: 'r1', a: { id: 'pa' }, b: { id: 'pb' }, km: 12, modes: ['pied'], perilDie: 0, region: { id: route } }],
  });
  banc.setState({ party, travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
  get().chargerLeProjet({ scenes: [scene('lieu-a'), scene('lieu-b')], entryId: 'lieu-a', worldMap, projet: null });
  banc.setState({ gameTime: campaignStart() });
}
const partir = () => get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
const etapeEnCours = () => { const p = get().pendingCascade; return p?.participants[p.cursor]; };
/** Joue les étapes, chaque rangée au dé `de`, jusqu'à ce que `fin` arrête ou que le jour se close. */
function jouer(de: number, fin: () => boolean = () => false): void {
  const pose: PoseDe = (etape, rangee) => (rangee || etape.target != null ? de : etape.table || etape.de ? 1 : undefined);
  for (let i = 0; i < 100 && get().pendingCascade && !fin(); i++) avanceEtapeCascade(get, pose);
}
const rangeeDuPoste = (): BatchParticipant | undefined => {
  jouer(50, () => etapeEnCours()?.kind === 'etapePosteEnBande');
  return etapeEnCours()?.participants?.[0];
};
const rationsRecues = () => faitsDe(get().journal).flatMap((f) => (f.genre === 'possession' && 'trapping' in f.objet && f.objet.trapping === 'ration' ? [f.valeur] : []));
const roles = () => Object.fromEntries(marcheursEnVue(get())[0].roles.map((r) => [r.id, r.refus]));
const extenues = () => stacks(get().party[0], 'extenue');

describe('l’équipement ouvre la chasse et le piégeage au rôle de marche', () => {
  it('sans l’objet, le rôle s’offre fermé avec sa raison, le verbe le refuse et le rôle inféré l’ignore', () => {
    composer();
    poser(heros([]));
    expect(roles()).toEqual({ 'au-mieux': null, chasse: { motif: 'accesReserve', texte: REFUS.chasse }, piegeage: { motif: 'accesReserve', texte: REFUS.piegeage }, recherche: null });
    get().affecterAuRoleDeMarche('h', { activityId: 'chasse' });
    expect([get().party[0].travelRole, get().refus?.raison]).toEqual([undefined, { motif: 'accesReserve', texte: REFUS.chasse }]);
    partir();
    expect(get().travelPlan?.postes).toEqual({ h: { activityId: 'recherche' } });
  });

  it('avec l’objet, le rôle s’épingle', () => {
    composer();
    poser(heros([ARC]));
    expect(roles()).toMatchObject({ chasse: null, piegeage: { motif: 'accesReserve' } });
    get().affecterAuRoleDeMarche('h', { activityId: 'chasse' });
    expect(get().party[0].travelRole).toEqual({ activityId: 'chasse' });
  });
});

describe('l’Étape joue la méthode de l’Activité tenue', () => {
  // Survie 50 au dé de 30 : 2 DR ; Piégeage 40 au dé de 20 : 2 DR.
  for (const { poste, objets, de, competence, rations } of [
    { poste: 'chasse', objets: [ARC], de: 30, competence: 'survie-en-exterieur', rations: 2 + 2 * 2 },
    { poste: 'piegeage', objets: [PIEGE], de: 20, competence: 'piegeage', rations: 3 + 3 * 2 },
    { poste: 'recherche', objets: [], de: 30, competence: 'survie-en-exterieur', rations: 1 + 2 },
  ]) it(`${poste} : le Test de ${competence}, puis ${rations} rations à 2 DR`, () => {
    composer();
    poser(heros(objets, { activityId: poste }));
    partir();
    const rangee = garanti(rangeeDuPoste(), poste, 'rangée du poste');
    expect([rangee.meta?.activityId, rangee.teste?.skill?.id]).toEqual([poste, competence]);
    jouer(de);
    expect([rationsRecues(), extenues()]).toEqual([[rations], 0]);
  });

  it('l’objet perdu entre le départ et l’Étape : le héros tient son rôle inféré, sans Exténué', () => {
    composer();
    poser(heros([ARC], { activityId: 'chasse' }));
    partir();
    expect(get().travelPlan?.postes, 'prémisse : il part chasser').toEqual({ h: { activityId: 'chasse' } });
    banc.setState({ party: get().party.map((h) => ({ ...h, items: [] })) });
    expect(rangeeDuPoste()?.meta?.activityId).toBe('recherche');
    jouer(30);
    expect([rationsRecues(), extenues()]).toEqual([[3], 0]);
  });
});

describe('le Talent dont la ligne « Tests » nomme la chasse ajoute son niveau en DR au Test réussi (LDB 10 l.19, l.864)', () => {
  // Survie 50 au dé de 30 : 2 DR, 4 au Traqueur de niveau 2.
  for (const { poste, attendu } of [
    { poste: { activityId: 'chasse' }, attendu: 2 + 2 * 4 },
    { poste: { activityId: 'recherche' }, attendu: 1 + 2 },
  ]) it(`${poste.activityId} : ${attendu} rations`, () => {
    composer();
    poser({ ...heros([ARC], poste), talents: [{ talentId: TRAQUEUR, times: 2 }] });
    partir();
    jouer(30);
    expect(rationsRecues()).toEqual([attendu]);
  });

  it.each([[CERF, undefined], [OURS, 2]])('la chasse qui vise %s : +DR %s', (gibier, bonus) => {
    composer();
    poserAu('bois', 'bois', { ...heros([ARC], { activityId: 'chasse', gibier }), talents: [{ talentId: TRAQUEUR, times: 2 }] });
    partir();
    expect(rangeeDuPoste()?.bonusSlOnSuccess).toBe(bonus);
  });

  it('hors de son terrain, aucun bonus', () => {
    composer();
    poserAu('lande', 'lande', { ...heros([ARC], { activityId: 'chasse' }), talents: [{ talentId: TRAQUEUR, times: 2 }] });
    partir();
    expect(rangeeDuPoste()?.bonusSlOnSuccess).toBeUndefined();
  });

  it('un effet qui donne des DR à la Compétence compte aussi (`drDeReussiteDuTest`)', () => {
    composer();
    poserAu('lande', 'lande', { ...heros([ARC], { activityId: 'chasse' }), activeEffects: [{ label: 'Pisteur', bonus: 0, duration: { scale: 'adventure' }, drBonus: [{ skill: { id: 'survie-en-exterieur' }, bonus: 1 }] }] as never });
    partir();
    expect(rangeeDuPoste()?.bonusSlOnSuccess).toBe(1);
  });
});

describe('l’Activité supplémentaire suit le même accès (EDOC 08 l.195)', () => {
  // Survie 50 au dé de 5 : 5 DR, dont le Succès tire la Rencontre.
  const auChoix = () => etapeEnCours()?.kind === 'choixDActiviteSupplementaire';

  it('le choix ferme la chasse sans l’objet, avec sa raison', () => {
    composer({ tempsLibre: true });
    poser(heros([]));
    partir();
    jouer(5, auChoix);
    expect(etapeEnCours()?.options?.map((o) => [o.key, o.refus ?? null])).toEqual([
      ['chasse', { motif: 'accesReserve', texte: REFUS.chasse }], ['piegeage', { motif: 'accesReserve', texte: REFUS.piegeage }], ['recherche', null], ['renoncer', null],
    ]);
  });

  it('l’objet encore là joue la chasse', () => {
    composer({ tempsLibre: true });
    poser(heros([ARC], { activityId: 'recherche' }));
    partir();
    jouer(5, auChoix);
    get().jetRegler('cascade', 'choix', 'chasse', garanti(etapeEnCours(), 'choix', 'choix ouvert').id);
    get().jetValider('cascade');
    jouer(5);
    expect([rationsRecues(), extenues()]).toEqual([[6, 12], 0]);
  });

  it('l’objet passé à un compagnon pendant le choix de celui-ci : le premier tient son rôle inféré, sans Exténué', () => {
    composer({ tempsLibre: true });
    const bert: Combatant = { ...heros([]), id: 'b', label: 'Bert' };
    poser(heros([ARC]), bert);
    partir();
    jouer(5, auChoix);
    const choisir = (heroId: string, cle: string) => {
      const choix = garanti(etapeEnCours(), heroId, 'choix ouvert');
      expect([choix.kind, choix.actorId]).toEqual(['choixDActiviteSupplementaire', heroId]);
      get().jetRegler('cascade', 'choix', cle, choix.id);
      return () => get().jetValider('cascade');
    };
    choisir('h', 'chasse')();
    const conclure = choisir('b', 'renoncer');
    get().transmettreLObjet(`uid-${ARC}`, 'b');
    expect(get().party.map((h) => h.items!.some((i) => i.trappingId === ARC)), 'prémisse : l’arc a changé de mains').toEqual([false, true]);
    conclure();
    expect([etapeEnCours()?.kind, etapeEnCours()?.participants?.map((p) => [p.id, p.meta?.activityId])]).toEqual(['etapePosteEnBande', [['h', 'recherche']]]);
    const avant = rationsRecues().length;
    jouer(5);
    expect([rationsRecues().slice(avant).reduce((a, b) => a + b, 0), extenues()]).toEqual([6, 0]);
  });
});

describe('au cœur 5e, la Difficulté de la chasse suit la règle « fourrage-outils » (CRB 030 l.27)', () => {
  for (const [outils, difficulte] of [[true, 'accessible'], [false, 'intermediaire']] as const) it(`règle ${outils ? 'allumée' : 'éteinte'} : ${difficulte}`, () => {
    composer({ coeur: '5e', outils });
    poser(heros([ARC], { activityId: 'chasse' }));
    partir();
    expect(rangeeDuPoste()?.difficulty).toBe(difficulte);
  });
});

describe('le gibier que vise la chasse (DSLF 121 l.15)', () => {
  const avecArc = (travelRole?: Combatant['travelRole']) => heros([ARC], travelRole);
  const vise = (gibier: string) => ({ activityId: 'chasse', gibier });
  const rolesDeChasse = () => Object.keys(roles()).filter((id) => id.startsWith('chasse'));
  const prises = () => faitsDe(get().journal).flatMap((f) => (f.genre === 'possession' && 'trapping' in f.objet ? [[f.objet.trapping, f.valeur]] : []));
  const auSac = () => get().party[0].items!.flatMap((i) => (i.trappingId === ARC ? [] : [i.trappingId]));

  it('le rôle de marche offre le petit gibier, puis chaque gibier dont un milieu est à une journée de marche ; aucun au Nouveau Monde', () => {
    composer();
    const offre = (...ou: [string, string]) => { poserAu(...ou, avecArc()); return rolesDeChasse(); };
    expect(offre('bois', 'bois')).toEqual(['chasse', `chasse:${CERF}`, `chasse:${OURS}`]);
    expect(offre('lande', 'lande')).toEqual(['chasse', `chasse:${LAPIN}`, `chasse:${OURS}`]);
    expect(offre('lande', 'bois'), 'la route à portée compte').toContain(`chasse:${CERF}`);
    expect(offre('colonie', 'colonie')).toEqual(['chasse']);
  });

  it('sans l’arc, seul le petit gibier s’offre, fermé avec sa raison, et le verbe refuse le cerf ; il refuse aussi un gibier hors de la chasse', () => {
    composer();
    poserAu('bois', 'bois', heros([]));
    expect([rolesDeChasse(), roles().chasse]).toEqual([['chasse'], { motif: 'accesReserve', texte: REFUS.chasse }]);
    get().affecterAuRoleDeMarche('h', vise(CERF));
    expect([get().party[0].travelRole, get().refus?.raison]).toEqual([undefined, { motif: 'accesReserve', texte: REFUS.chasse }]);
    get().affecterAuRoleDeMarche('h', { activityId: 'recherche', gibier: CERF });
    expect([get().party[0].travelRole, get().refus?.raison.motif]).toEqual([undefined, 'posteNonTenu']);
  });

  it('le cerf s’épingle, part avec le trajet, et la save le rend', () => {
    composer();
    poserAu('bois', 'bois', avecArc());
    get().affecterAuRoleDeMarche('h', vise(CERF));
    expect(marcheursEnVue(get())[0].roles.filter((r) => r.tenu).map((r) => r.id)).toEqual([`chasse:${CERF}`]);
    partir();
    expect(get().travelPlan?.postes).toEqual({ h: vise(CERF) });
    const relue = lireSave(JSON.stringify(snapshotSave(get(), '2026-12-22T00:00:00.000Z')), null);
    if (typeof relue !== 'object' || !relue) throw new Error(`save refusée : ${relue}`);
    expect([relue.data.party[0].travelRole, relue.data.travelPlan?.postes]).toEqual([vise(CERF), { h: vise(CERF) }]);
  });

  for (const { coeur, outils, difficulte } of [
    { coeur: '4e', outils: undefined, difficulte: 'difficile' },
    { coeur: '5e', outils: true, difficulte: 'complexe' },
    { coeur: '5e', outils: false, difficulte: 'difficile' },
  ] as const) it(`la Difficulté du cerf, cœur ${coeur}, outils ${outils ?? 'sans objet'} : ${difficulte} (DSLF 124 l.30-39)`, () => {
    composer({ coeur, outils });
    poserAu('bois', 'bois', avecArc(vise(CERF)));
    partir();
    expect([rangeeDuPoste()?.difficulty, rangeeDuPoste()?.meta]).toEqual([difficulte, vise(CERF)]);
  });

  // Survie 50, 30 pour le cerf : au dé de 20, 1 DR au cerf et 3 DR à l'ours ; au dé de 40, 1 DR au lapin. Rendement 2 + 2 par DR.
  for (const { gibier, ou, de, nombre } of [
    { gibier: CERF, ou: 'bois', de: 20, nombre: 1 },
    { gibier: LAPIN, ou: 'lande', de: 40, nombre: 4 },
    { gibier: OURS, ou: 'bois', de: 20, nombre: 2 },
  ]) it(`${gibier} au dé de ${de} : ${nombre} au sac du chasseur, aucune ration`, () => {
    composer();
    poserAu(ou, ou, avecArc(vise(gibier)));
    partir();
    jouer(de);
    expect([prises(), auSac(), extenues()]).toEqual([[[gibier, nombre]], Array(nombre).fill(gibier), 0]);
  });

  it('le Test raté ne prend rien et exténue', () => {
    composer();
    poserAu('bois', 'bois', avecArc(vise(CERF)));
    partir();
    jouer(40);
    expect([prises(), auSac(), extenues()]).toEqual([[], [], 1]);
  });

  it('la rangée nomme la bête visée et promet la prise', () => {
    composer({ enjeu: true });
    poserAu('bois', 'bois', avecArc(vise(CERF)));
    partir();
    rangeeDuPoste();
    expect(jetsEnVue(get()).flatMap((v) => v.lignes)).toMatchObject([{ poste: {
      nom: `Activité chasse : Objet ${CERF}`,
      enjeux: [{ genre: 'reussite', titre: 'Réussite', effet: t('tp.enjeuDePrise', { gibier: `Objet ${CERF}`, jours: 10 }) }, ENJEU[1]],
    } }]);
  });

  it('le rôle de marche offre et montre tenu le gibier d’une route de fleuve qui part du lieu', () => {
    composer();
    poserAu('lande', 'bois', avecArc(vise(CERF)));
    const carte = garanti(get().worldMap, 'c', 'carte');
    banc.setState({ worldMap: { ...carte, routes: carte.routes.map((r) => ({ ...r, modes: ['barge-fluviale'] })) } });
    expect(marcheursEnVue(get())[0].roles.filter((r) => r.tenu).map((r) => r.id)).toEqual([`chasse:${CERF}`]);
  });

  it('absent de la route, le gibier cède au petit gibier : la même Activité, à sa Difficulté, et des rations', () => {
    composer();
    poserAu('bois', 'lande', avecArc(vise(CERF)));
    partir();
    expect(get().travelPlan?.postes, 'prémisse : il part au cerf').toEqual({ h: vise(CERF) });
    const rangee = rangeeDuPoste();
    expect([rangee?.meta, rangee?.difficulty]).toEqual([{ activityId: 'chasse' }, 'intermediaire']);
    jouer(40);
    expect(prises()).toEqual([['ration', 4]]);
  });

  it('l’Activité supplémentaire offre le gibier de la route, et joue celui qu’elle choisit (EDOC 08 l.195)', () => {
    composer({ tempsLibre: true });
    poserAu('lande', 'bois', avecArc({ activityId: 'recherche' }));
    partir();
    jouer(5, () => etapeEnCours()?.kind === 'choixDActiviteSupplementaire');
    const choix = garanti(etapeEnCours(), 'choix', 'choix ouvert');
    expect(choix.options?.map((o) => o.key)).toEqual(['chasse', `chasse:${CERF}`, `chasse:${OURS}`, 'piegeage', 'recherche', 'renoncer']);
    get().jetRegler('cascade', 'choix', `chasse:${CERF}`, choix.id);
    get().jetValider('cascade');
    expect(etapeEnCours()?.participants?.map((p) => [p.meta, p.difficulty])).toEqual([[vise(CERF), 'difficile']]);
    jouer(20);
    expect(prises().slice(1)).toEqual([[CERF, 1]]);
  });
});
