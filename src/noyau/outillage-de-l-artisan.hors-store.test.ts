/**
 * L'outillage de l'artisan (MyEdO/game#738) : un ouvrage demande au héros les outils de son Métier et un atelier, siens, de
 * l'Entreprise où il a investi, d'un établissement de la ville, ou de la Taille de celle-ci ; l'atelier d'une Entreprise
 * ajoute son modificateur aux Tests de la Compétence choisie et offre les matériaux d'un ouvrage ordinaire. LDB 23 l.74 ;
 * LDB 69 l.5-30 ; CRB 048 l.98-104 ; ADE II 21 l.98 ; ADE3 11 l.19. Une gravure à l'atelier d'autrui doit une Faveur Mineure.
 * DPG 33 l.7
 *
 * Outils, ateliers, sortes et Activité de fondation DÉCLARÉS par la suite.
 */
import { joue } from '../engine/effetsDActivite';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { etablissementDeTest, lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { creancierNeuf } from './entreprises.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, priceToMoney, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { setDesFixes } from '../engine/fixedDie';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Combatant, SkillInstance } from '../engine/types';
import { refKey } from '../engine/careerSlots';
import { faitsDe, type FaitApplique } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import { avecLaPosition } from './compagnies';
import { avecLEntreprise, entrepriseDe, entrepriseDuHeros, entrepriseSuspendue, refusDeLEntrepriseDeDepart } from './entreprises';
import { COUTS_DE_L_INTERLUDE, refusDuChoix, reglageDuChoixDeFenetre } from './choixDeFenetre';
import {
  outiller,
  pratiquer,
  tirerSansEffet,
  type Composee,
  ouvrageDe,
  ouvrageDObjet,
  approcherLesOuvrages,
  issueDActivite,
  idDeLActivite,
  preJetPropose,
} from './interlude.testkit';
import { activiteDuVerbe } from './verdictsDInterlude/accueil';
import { inventionsPlanifiees } from './verdictsDInterlude/inventions';
import { testDeGain } from './verdictsDInterlude/voiesDuTest';
import { rolesDeLArtefact } from './verdictsDInterlude/artefact';
import { jouerLOpDIntermede } from './opsDIntermede';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { poserLEntrepriseDeDepart } from './tenueFlow';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import type { MapPlace } from './worldMap';
import { t } from '../i18n';
import { codexLookupById } from './codex/registry';
import { testeurPrevu } from './jetDeGroupe';

const source = sourceDuCoeur('4e');
const ARTISANAT = 'craft';
const FONDER = 'fonder-l-atelier-de-fixture';
const FORGE = 'forge-de-fixture';
const ENTREPRISE = 'atelier-d-entreprise-de-fixture';
const OUTILS = 'outils-du-forgeron-de-fixture';
const ATELIER = 'atelier-du-forgeron-de-fixture';
const OUVRAGE = 'ouvrage-de-fixture-738';
const PRETEUR = 'Prêteur de fixture';
const SOURCE = 'source-de-l-atelier-de-fixture';
const [GROUPE_FORGE, GROUPE_LIBRE] = ['groupe-forge-de-fixture', 'groupe-libre-de-fixture'];
const [LAME, BIBELOT, DECOCTION] = ['lame-de-fixture', 'bibelot-de-fixture', 'decoction-de-fixture'];
const COUT = 1200;
const EPEE = 'arme-simple';
const PLAIES = 'de-plaies-atroces';
const TAILLE = 'atelier-a-la-taille';

const possession = (id: string, champs: object) => ({ id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, qualities: [], price: { gold: 0, silver: 0, brass: 80 }, availability: 'commune', source, ...champs });
const niveau = (apporte?: object) => ({ price: { montant: { brass: COUT }, payeur: 'heros' }, credit: { minimum: 120, interet: 60 }, source, ...(apporte ? { apporte } : {}) });
const CAT = catalogueAvec({
  'trappings.json': [
    possession(OUTILS, { outillage: { role: 'outils', metiers: ['forgeron'] } }),
    possession(ATELIER, { outillage: { role: 'atelier', metiers: ['forgeron'] } }),
    possession(OUVRAGE, {}),
    possession(LAME, { subType: { id: GROUPE_FORGE } }),
    possession(BIBELOT, { subType: { id: GROUPE_LIBRE } }),
    possession(DECOCTION, { subType: { id: GROUPE_FORGE }, preparation: 'potion' }),
  ],
  'weaponGroups.json': [
    { id: GROUPE_FORGE, type: 'weaponGroups', label: 'Forge', icon: 'objet/arme', kind: 'inventory', source, metiers: ['forgeron', 'armurier'] },
    { id: GROUPE_LIBRE, type: 'weaponGroups', label: 'Libre', icon: 'objet/arme', kind: 'inventory', source },
  ],
  'lieux-services.json': [
    { id: FORGE, type: 'lieux-services', label: 'Forge de fixture', ateliers: [ATELIER] },
    {
      id: ENTREPRISE, type: 'lieux-services', label: 'Atelier d’Entreprise de fixture', creanciers: [creancierNeuf(PRETEUR)], niveaux: [
        niveau({
          atelier: { skills: ['art', 'metier'], mod: 20, materiauxOfferts: ['metier'] },
          sources: [{ id: SOURCE, label: 'Source de fixture', tests: [{ skill: { id: 'metier' } }, { skill: { id: 'charme' } }], statut: { tier: 'argent', standing: 2 } }],
        }),
        niveau(),
      ],
    },
  ],
  'activities.json': [{ type: 'activities', id: FONDER, label: FONDER, contexts: ['interlude'], source, temps: { activites: 1 }, flow: { kind: 'effet', effet: { type: 'batir', sortes: [ENTREPRISE] } } }],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)
/** Le catalogue de la suite, l'atelier d'une ville ouvert dès la Taille `taille`. */
const catDeLaTaille = (taille: 'village' | 'cite'): Catalogue => { const livre = livreDe(CAT); return catalogueDeTest({ ...livre, regles: { ...livre.regles, [TAILLE]: taille } } as LivreDeTest); };
const SORTE = idDeFixtureSousCatalogue('serviceDeLieu', ENTREPRISE, undefined, CAT);
const DE_LA_FORGE = idDeFixtureSousCatalogue('serviceDeLieu', FORGE, undefined, CAT);

const [ICI, QUARTIER, LOIN] = ['ici', 'quartier', 'loin'].map(lieuDeTest);
const VILLE = regionDeTest('ville');
const [A, B] = ['A', 'B'];
const VILLAGE = 1;
const BOURG = 3;

const objet = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!;
/** La Compétence `id` à `advances` augmentations. */
const su = (id: string, spec: string | undefined, advances: number): SkillInstance =>
  ({ id, ...(spec === undefined ? {} : { spec }), characteristic: id === 'savoir' ? 'intelligence' : id === 'charme' ? 'sociabilite' : 'dexterite', advances });
const FORGERON = su('metier', 'forgeron', 20);
/** Le héros `id` aux Compétences `skills` et aux objets `items`, 200 CO en bourse. */
const heros = (id: string, skills: SkillInstance[], items: Combatant['items'] = [], fiche: Partial<Combatant> = {}): Combatant =>
  withBourseMoney(combattantDeTest({ id, label: id, camp: 'groupe', skills, items, ...fiche }), { gold: 200, silver: 0, brass: 0 }, idsDeTest, CAT);

/** Un interlude de trois semaines ouvert sur `party`, ses Événements sans effet, au lieu `ICI` d'une ville de deux lieux,
 *  de Tailles `taille` et `quartier`, ce dernier fait de `services` ; `LOIN`, un village, est hors de la ville. */
function monter(party: Combatant[], { taille = VILLAGE, quartier = VILLAGE, services = [], catalogue = CAT }: { taille?: number; quartier?: number; services?: MapPlace['services']; catalogue?: Catalogue } = {}): Banc {
  const banc = ouvrirLeBanc({ catalogue, graine: 738, desFixes: true, etat: { party } });
  const lieu = (id: MapPlace['id'], t: number, champs: object = {}) => ({ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, taille: t, richesse: 1, ...champs });
  banc.setState((s) => ({
    worldMap: {
      id: 'w', label: 'W', routes: [], regions: [{ id: VILLE, label: 'Ville', plan: { pos: { x: 0, y: 0 } } }],
      places: [lieu(ICI, taille, { region: { id: VILLE } }), lieu(QUARTIER, quartier, { region: { id: VILLE }, services }), lieu(LOIN, VILLAGE)],
    },
    ...avecLaPosition(s, { lieu: ICI }),
    screen: 'interlude',
  }));
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  return banc;
}
const aller = (banc: Banc, lieu: MapPlace['id']) => banc.setState((s) => avecLaPosition(s, { lieu }));
/** Les faits du genre `genre` au journal `journal`. */
const faitsDuGenre = <G extends FaitApplique['genre']>(journal: readonly EntreeDuJournal[], genre: G) =>
  faitsDe(journal).filter((f): f is Extract<FaitApplique, { genre: G }> => f.genre === genre);
const lui = (banc: Banc, id = A) => banc.getState().party.find((h) => h.id === id)!;
const brass = (banc: Banc, id = A) => toBrass(bourseOf(lui(banc, id)));
const refusDe = (banc: Banc, activite = ARTISANAT, id = A) => refusDuChoix(banc.getState(), 'interlude', 'activite', activite, id);
const sansAtelier = (spec = 'forgeron') => ({ motif: 'sansAtelier', qui: A, metier: { id: 'metier', spec } });
const sansOutils = (spec = 'forgeron') => ({ motif: 'sansOutils', qui: A, metier: { id: 'metier', spec } });
const engager = (banc: Banc, id = A, c: Composee = {}) => pratiquer(banc.getState, id, ARTISANAT, { ouvrage: OUVRAGE, ...c });
/** `A` fonde l'Entreprise de la suite, son atelier voué à `competence`, `B` associé s'il est du groupe. */
const fonder = (banc: Banc, competence: string | null = refKey('metier', 'forgeron'), apport = COUT) => pratiquer(banc.getState, A, FONDER, {
  batiment: SORTE, creancier: PRETEUR, apports: [[A, apport], ...(banc.getState().party.some((h) => h.id === B) ? [[B, 0] as const] : [])], ...(competence === null ? {} : { competence }),
});
const entreprise = (banc: Banc, id = A) => { const ref = entrepriseDuHeros(banc.getState(), id); return ref && entrepriseDe(banc.getState(), ref); };
/** Le Test et les modificateurs du pré-jet de la séance d'Artisanat du héros `id`. */
const seance = (banc: Banc, id = A) => { const p = preJetPropose(banc.getState(), id, entreeDe('activities', ARTISANAT, CAT)!); return p && [p.test.skill?.spec, p.mods.map((m) => m.value)]; };

beforeEach(() => setDesFixes(true));
afterEach(() => setDesFixes(false));

describe('les outils du Métier (LDB 23 l.74 ; LDB 69 l.5-30)', () => {
  it('sans outils, l’Artisanat est refusé et nomme le meilleur Métier ; avec ceux d’un autre Métier aussi', () => {
    const appris = [FORGERON, su('metier', 'cuisinier', 30)];
    expect(refusDe(monter([heros(A, appris)], { taille: BOURG }))).toEqual(sansOutils('cuisinier'));
    expect(refusDe(monter([heros(A, [su('metier', 'cuisinier', 30)], [objet(OUTILS)])], { taille: BOURG }))).toEqual(sansOutils('cuisinier'));
    expect(refusDe(monter([heros(A, [])], { taille: BOURG }))).toEqual({ motif: 'craftNoSkill', qui: A });
  });

  it('des outils génériques servent tout Métier, spécialisés le leur seul', () => {
    const ouvert = (spec?: string) => refusDe(monter([outiller(heros(A, [FORGERON]), 'outils', spec)], { taille: BOURG }));
    expect([ouvert(), ouvert('forgeron'), ouvert('cuisinier'), ouvert('au choix')]).toEqual([null, null, sansOutils(), null]);
  });

  it('le Métier outillé l’emporte sur un meilleur Métier sans outils, au fait de l’ouvrage comme au Test de sa séance', () => {
    const banc = monter([heros(A, [su('metier', 'cuisinier', 50), FORGERON], [objet(OUTILS)])], { taille: BOURG });
    const journal = capterLesEntrees(banc);
    engager(banc);
    expect(faitsDuGenre(journal, 'ouvrage').map((f) => f.etape === 'engage' && f.metier)).toEqual([{ id: 'metier', spec: 'forgeron' }]);
    expect(seance(banc)).toEqual(['forgeron', []]);
  });

  it('des deux Métiers outillés, le meilleur', () => {
    const banc = monter([outiller(heros(A, [FORGERON, su('metier', 'cuisinier', 50)]))], { taille: BOURG });
    engager(banc);
    expect(seance(banc)).toEqual(['cuisinier', []]);
  });

  it('les outils perdus ferment la séance de l’ouvrage en cours', () => {
    const banc = monter([heros(A, [FORGERON], [objet(OUTILS)])], { taille: BOURG });
    engager(banc);
    expect(refusDe(banc)).toBeNull();
    banc.setState((s) => ({ party: s.party.map((h) => ({ ...h, items: (h.items ?? []).filter((i) => i.trappingId !== OUTILS) })) }));
    expect(refusDe(banc)).toEqual(sansOutils());
  });
});

describe('la gravure à l’atelier d’autrui doit une Faveur Mineure (DPG 33 l.7)', () => {
  const [GRAVER, DECOUPE] = ['graver-une-rune', 'rune-de-decoupe'] as const;
  /** Un graveur outillé qui connaît Découpe, une épée au sac et les objets `items`. */
  const graveur = (...items: string[]) => heros(A, [FORGERON, su('forgeage-de-runes', undefined, 20)], [objet(OUTILS), objet('epee'), ...items.map(objet)], { species: 'nains', talents: [{ talentId: 'magie-des-runes', spec: DECOUPE, times: 1 }] });
  const dues = (banc: Banc) => (banc.getState().favors ?? []).map((f) => [f.heroId, f.sens, f.niveau]);
  const prix = (banc: Banc) => [...COUTS_DE_L_INTERLUDE.pratiquer!(banc.getState(), A)];
  const graver = (banc: Banc) => pratiquer(banc.getState, A, GRAVER, { itemUid: lui(banc).items!.find((i) => i.trappingId === 'epee')!.uid, qualites: [DECOUPE] });
  const seances = (banc: Banc, ...sls: number[]) => sls.forEach((sl) => {
    pratiquer(banc.getState, A, GRAVER);
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 12, success: verdictFixe(true), sl: drFixe(sl) }));
    banc.actions.jetValider('cascade');
    draineEtapes(banc.getState, 5, undefined, (e) => (e.kind === 'choixDeFlux' ? 'oui' : undefined));
  });

  it('une seule par gravure, dite avant l’engagement, deux séances comprises ; une seconde gravure en doit une autre', () => {
    const banc = monter([graveur()], { taille: BOURG });
    banc.actions.fenetreChoisir('interlude', 'activite', GRAVER, A);
    expect([prix(banc), dues(banc)]).toEqual([[['true', { faveur: 'mineure' }]], []]);
    graver(banc);
    expect([prix(banc), dues(banc)]).toEqual([[], [[A, 'due', 'mineure']]]);
    seances(banc, 6, 4);
    expect([lui(banc).ouvrages ?? [], lui(banc).items!.find((i) => i.trappingId === 'epee')!.qualities.map((q) => q.id), dues(banc)]).toEqual([[], expect.arrayContaining([DECOUPE]), [[A, 'due', 'mineure']]]);
    graver(banc);
    expect(dues(banc)).toHaveLength(2);
  });

  it('rien à son atelier, à celui de son Entreprise, à la forge d’un maître qui l’accueille, ni hors de tout lieu', () => {
    const cas: Record<string, Banc> = {
      sien: monter([graveur(ATELIER)], { taille: BOURG }),
      entreprise: monter([graveur()], { taille: BOURG }),
      maitre: monter([graveur()], { taille: BOURG }),
      route: monter([graveur()], { taille: BOURG }),
    };
    fonder(cas.entreprise);
    jouerLOpDIntermede(cas.maitre.getState, cas.maitre.setState, { op: 'modificateurDActivite', activites: [GRAVER], atelierOffert: true, groupe: true }, [A]);
    cas.route.setState({ worldMap: null });
    for (const [nom, banc] of Object.entries(cas)) {
      banc.actions.fenetreChoisir('interlude', 'activite', GRAVER, A);
      expect(prix(banc), nom).toEqual([]);
      graver(banc);
      expect([(lui(banc).ouvrages ?? []).length, dues(banc)], nom).toEqual([1, []]);
    }
  });

  it('l’Artisanat ordinaire à la même forge ne doit rien', () => {
    const banc = monter([graveur()], { taille: BOURG });
    banc.actions.fenetreChoisir('interlude', 'activite', ARTISANAT, A);
    expect(prix(banc)).toEqual([]);
    engager(banc);
    expect([(lui(banc).ouvrages ?? []).length, dues(banc)]).toEqual([1, []]);
  });
});

describe('les Métiers de l’objet (LDB 23 l.74)', () => {
  const [FORGERON_SEUL, CUISINIER] = [[FORGERON], [su('metier', 'cuisinier', 50)]];
  const refusDEngager = (skills: SkillInstance[], ouvrage: string) => {
    const banc = monter([outiller(heros(A, skills))], { taille: BOURG });
    banc.actions.fenetreChoisir('interlude', 'activite', ARTISANAT, A);
    return refusDuChoix(banc.getState(), 'interlude', 'ouvrage', ouvrage, A);
  };
  const hors = (objetVise: string, ...metiers: string[]) => ({ motif: 'metierHorsDeLOuvrage', qui: A, objet: { id: objetVise }, metiers: metiers.map((spec) => ({ id: 'metier', spec })) });

  it('le Groupe de l’objet les nomme ; un Groupe qui n’en nomme pas les admet tous', () => {
    expect([refusDEngager(FORGERON_SEUL, LAME), refusDEngager(CUISINIER, LAME), refusDEngager(CUISINIER, BIBELOT)]).toEqual([null, hors(LAME, 'forgeron', 'armurier'), null]);
  });

  it('la fiche d’un Groupe montre ses Métiers', () => {
    const metiers = (id: string) => codexLookupById('weaponGroups', id, livreDe(CAT), CAT)!.sections!.find((x) => x.title === t('codex.fiche.metiers'))?.rows;
    expect(metiers(GROUPE_FORGE)).toMatchObject(['Forgeron', 'Armurier'].map((spec) => ({ t: 'ref', category: 'skills', id: 'metier', show: `Métier (${spec})` })));
    expect(metiers(GROUPE_LIBRE)).toBeUndefined();
  });

  it('la forme préparée prime sur le Groupe', () => {
    const voies = entreeDe('regles', 'preparation-alchimique', CAT)!.preparations!.potion!.voies!.filter((v) => !v.subType).map((v) => v.metier);
    expect(refusDEngager(FORGERON_SEUL, DECOCTION)).toEqual(hors(DECOCTION, ...new Set(voies)));
  });

  it('le meilleur Métier hors de l’objet ne prend pas la séance', () => {
    const banc = monter([outiller(heros(A, [...CUISINIER, FORGERON]))], { taille: BOURG });
    engager(banc, A, { ouvrage: LAME });
    expect(seance(banc)).toEqual(['forgeron', []]);
  });
});

describe('l’atelier (LDB 23 l.74 ; CRB 048 l.100)', () => {
  const forgeron = (...items: string[]) => heros(A, [FORGERON], [OUTILS, ...items].map(objet));

  it('au village, aucun ; la Taille d’un autre lieu de la ville l’ouvre, celle d’un lieu hors d’elle non', () => {
    expect([refusDe(monter([forgeron()])), refusDe(monter([forgeron()], { quartier: BOURG }))]).toEqual([sansAtelier(), null]);
    const banc = monter([forgeron()], { taille: BOURG });
    aller(banc, LOIN);
    expect(refusDe(banc)).toEqual(sansAtelier());
  });

  it('la règle optionnelle déplace le seuil de la Taille', () => {
    const a = (seuil: 'village' | 'cite', taille: number) => refusDe(monter([forgeron()], { taille, catalogue: catDeLaTaille(seuil) }));
    expect([a('village', VILLAGE), a('cite', BOURG), a('cite', 4)]).toEqual([null, sansAtelier(), null]);
  });

  it('un établissement de la ville l’ouvre à son Métier seul', () => {
    const services = [{ id: etablissementDeTest('forge'), kind: { id: DE_LA_FORGE } }];
    expect(refusDe(monter([forgeron()], { services }))).toBeNull();
    expect(refusDe(monter([outiller(heros(A, [su('metier', 'cuisinier', 20)]))], { services }))).toEqual(sansAtelier('cuisinier'));
  });

  it('celui que le héros possède, où qu’il soit', () => {
    const banc = monter([forgeron(ATELIER)]);
    aller(banc, LOIN);
    expect(refusDe(banc)).toBeNull();
  });

  it('hors de toute carte, il ne se juge pas ; les outils, si', () => {
    const ouvrir = (h: Combatant) => {
      const banc = ouvrirLeBanc({ catalogue: CAT, graine: 738, desFixes: true, etat: { party: [h], screen: 'interlude' } });
      banc.actions.ouvrirLInterlude(1);
      tirerSansEffet(banc.getState);
      return refusDe(banc);
    };
    expect([ouvrir(forgeron()), ouvrir(heros(A, [FORGERON]))]).toEqual([null, sansOutils()]);
  });

  it('la Construction d’une invention le demande', () => {
    const planifie = (taille: number) => monter([{
      ...outiller(heros(A, [su('metier', 'ingenieur', 20)])),
      ouvrages: [ouvrageDObjet('pistolet-a-repetition', { difficulty: 'tresDifficile', aConstruire: true })],
    }], { taille });
    expect([refusDe(planifie(VILLAGE)), refusDe(planifie(BOURG))]).toEqual([sansAtelier('ingenieur'), null]);
  });
});

describe('l’artisan d’un artefact à deux (ADE II 21 l.98)', () => {
  const MAGE: Partial<Combatant> = { talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] };
  const mage = (id: string, metier: number, items: string[]) => heros(id, [su('savoir', 'magie', 40), su('metier', 'forgeron', metier)], items.map(objet), MAGE);

  it('des deux qui tiennent les deux rôles, l’artisan est celui qui est outillé', () => {
    const banc = monter([mage(A, 60, []), mage(B, 5, [OUTILS])], { taille: BOURG });
    const roles = rolesDeLArtefact(banc.getState(), lui(banc), lui(banc, B), entreeDe('activities', ARTISANAT, CAT)!, EPEE);
    expect('refus' in roles ? roles : [roles.savant.id, roles.artisan.id]).toEqual([A, B]);
  });

  it('l’atelier de l’Entreprise ajoute 20 au Métier de la séance et du produit fini, jamais au Savoir, et l’artefact paie ses matériaux', () => {
    const banc = monter([mage(A, 40, [])]);
    fonder(banc);
    const avant = brass(banc);
    engager(banc, A, { ouvrage: EPEE, qualites: [PLAIES] });
    expect(avant - brass(banc)).toBe((toBrass(priceToMoney(entreeDe('trappings', EPEE, CAT)!.price)) * 50) / 4);
    approcherLesOuvrages(banc);
    pratiquer(banc.getState, A, ARTISANAT);
    const vus = new Map<string, unknown[]>();
    draineCascade(banc.getState, 50, () => {
      for (const e of banc.getState().pendingCascade!.participants) vus.set(e.id, [e.kind, e.teste?.skill?.id, (e.mods ?? []).filter((m) => m.value === 20).length]);
      return 1;
    });
    expect([...vus.values()]).toEqual([['seanceDArtefact', 'savoir', 0], ['seanceDArtefact', 'metier', 1], ['produitFini', 'savoir', 0], ['produitFini', 'metier', 1]]);
  });
});

describe('l’atelier d’une Entreprise (ADE3 11 l.19)', () => {
  it('sa Compétence se choisit à la fondation, parmi toutes les Spécialisations d’Art et de Métier, et se garde en sauvegarde', () => {
    const banc = monter([heros(A, [FORGERON])]);
    fonder(banc, null);
    expect([refusDuChoix(banc.getState(), 'interlude', 'pratiquer', true, A), entreprise(banc)]).toEqual([{ motif: 'choixAFaire', choix: 'competence' }, undefined]);
    const offertes = (reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'competence', A).valeurs ?? []).map((v) => v.valeur);
    const specs = (id: string) => entreeDe('skills', id, CAT)!.specs!.filter((x) => x.pool !== false).map((x) => refKey(id, x.id));
    expect(offertes).toEqual([...specs('art'), ...specs('metier')]);
    fonder(banc);
    expect(entreprise(banc)).toEqual({ investi: { [A]: COUT }, competence: { id: 'metier', spec: 'forgeron' } });
    const relire = (etat = banc.getState()) => { const lue = lireSave(exporterLaSauvegarde(snapshotSave(etat, 'x')), null, CAT); return typeof lue === 'string' ? lue : Object.values(chargerLaSave(lue, CAT).etat.entreprises)[0]; };
    expect(relire()).toEqual(entreprise(banc));
    const horsOffre = Object.fromEntries(Object.entries(banc.getState().entreprises).map(([cle, e]) => [cle, { ...e, competence: { id: 'charme' } }]));
    expect(relire({ ...banc.getState(), entreprises: horsOffre })).toBe('sceneInvalide');
  });

  it('l’Entreprise de départ la choisit et la porte sur la carte', () => {
    const depart = (competence?: { id: string; spec?: string }) => ({ sorte: SORTE, apport: COUT, ...(competence ? { competence } : {}) });
    const forge = { id: 'metier', spec: 'forgeron' };
    expect([refusDeLEntrepriseDeDepart(depart(), CAT), refusDeLEntrepriseDeDepart(depart({ id: 'charme' }), CAT), refusDeLEntrepriseDeDepart(depart(forge), CAT)])
      .toEqual([{ motif: 'choixAFaire', choix: 'competence' }, { motif: 'choixAFaire', choix: 'competence' }, null]);
    const banc = monter([heros(A, [FORGERON], [], { entrepriseDeDepart: depart(forge) })]);
    poserLEntrepriseDeDepart(banc.getState, banc.setState, lui(banc));
    expect(entreprise(banc)?.competence).toEqual(forge);
  });

  it('il tient lieu d’outils et d’atelier dans sa ville, ajoute 20 à la séance et offre les matériaux, à chacun de ses investisseurs', () => {
    const banc = monter([heros(A, [FORGERON]), heros(B, [FORGERON])]);
    expect(refusDe(banc)).toEqual(sansOutils());
    fonder(banc);
    aller(banc, QUARTIER);
    for (const id of [A, B]) {
      const journal = capterLesEntrees(banc);
      const avant = brass(banc, id);
      banc.actions.fenetreChoisir('interlude', 'activite', ARTISANAT, id);
      expect(COUTS_DE_L_INTERLUDE.ouvrage!(banc.getState(), lui(banc, id).id as never).get(OUVRAGE)).toEqual({ prix: fromBrass(0) });
      engager(banc, id);
      expect([avant - brass(banc, id), faitsDuGenre(journal, 'argent').length, ouvrageDe(lui(banc, id))?.objet?.id, seance(banc, id)]).toEqual([0, 0, OUVRAGE, ['forgeron', [20]]]);
    }
    aller(banc, LOIN);
    expect(refusDe(banc)).toEqual(sansOutils());
  });

  it('son niveau suspendu par la dette, il ne sert plus', () => {
    const banc = monter([heros(A, [FORGERON], [objet(OUTILS)])], { taille: BOURG });
    fonder(banc, refKey('metier', 'forgeron'), 120);
    engager(banc);
    expect(seance(banc)).toEqual(['forgeron', [20]]);
    const ref = entrepriseDuHeros(banc.getState(), A)!;
    banc.setState((s) => ({ entreprises: avecLEntreprise(s.entreprises, ref, entrepriseSuspendue) }));
    expect([banc.getState().entreprises[cleDuNoeud(ref)].dette?.niveauSuspendu, seance(banc)]).toEqual([true, ['forgeron', []]]);
  });

  it('hors de sa ville, les outils du héros servent sans son modificateur et les matériaux se paient', () => {
    const banc = monter([heros(A, [FORGERON], [objet(OUTILS), objet(ATELIER)])]);
    fonder(banc);
    aller(banc, LOIN);
    const avant = brass(banc);
    engager(banc);
    expect([avant - brass(banc), seance(banc)]).toEqual([20, ['forgeron', []]]);
  });

  it('son modificateur compte dans le choix du Métier de l’ouvrage et de la voie du Test de gain de la Source', () => {
    const banc = monter([outiller(heros(A, [su('metier', 'cuisinier', 30), FORGERON, su('charme', undefined, 30)]))], { taille: BOURG });
    const gain = () => {
      const { voie } = testeurPrevu({ membres: [lui(banc)] }, testDeGain(banc.getState(), lui(banc), entreeDe('lieuxServices', SORTE, CAT)!.niveaux![0].apporte!.sources![0] as never)!.voies, banc.getState().catalogue)!;
      return [voie.test.skill, (voie.surLaCible ?? []).map((m) => m.value)];
    };
    expect(gain()).toEqual([{ id: 'metier', spec: 'cuisinier' }, []]);
    fonder(banc);
    engager(banc);
    expect([seance(banc), gain()]).toEqual([['forgeron', [20]], [{ id: 'metier', spec: 'forgeron' }, [20]]]);
  });

  it('voué au Métier de l’inventeur, il ajoute 20 au Plan, et la Construction paie ses matériaux', () => {
    const banc = monter([heros(A, [su('metier', 'ingenieur', 20)])]);
    const plan = () => preJetPropose(banc.getState(), A, activiteDuVerbe(lui(banc), joue('planifierLInvention'), CAT)!)!.mods.map((m) => m.value);
    expect(plan()).toEqual([]);
    fonder(banc, refKey('metier', 'ingenieur'));
    expect(plan()).toEqual([20]);
    pratiquer(banc.getState, A, activiteDuVerbe(lui(banc), joue('planifierLInvention'), CAT)!.id, { ouvrage: 'pistolet-a-repetition' });
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.actions.jetImposerLeResultat('cascade', 5, idDeLActivite(banc.getState()));
    banc.actions.jetValider('cascade');
    const [{ materiaux }] = inventionsPlanifiees(lui(banc), CAT);
    const avant = brass(banc);
    pratiquer(banc.getState, A, ARTISANAT);
    expect(materiaux).toBeGreaterThan(0);
    expect([avant - brass(banc), seance(banc)]).toEqual([materiaux, ['ingenieur', [20]]]);
  });
});
