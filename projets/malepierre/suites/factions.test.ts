/** Les huit bandes de Mordheim (MyEdO/game#5215), chacune à un joueur, les sept autres à l'IA : ce que chacune pense des
 *  autres, ses recrues, son départ, l'offre qu'elle prend chez elle, les camps neutres, une semaine de campagne et chaque
 *  fin. Une campagne neuve par bande, dont chaque cas monte l'état sur la sauvegarde. */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import {
  apercuDeLEngagement,
  bourseDeLaCompagnie,
  candidatsOfferts,
  compagnieParId,
  effectifDeLaCompagnie,
  engagementDeLaRecrue,
  entreeDe,
  exporterLaSauvegarde,
  fabriqueLocale,
  fenetreDuJeu,
  flowFromEffects,
  humanizeRefus,
  lieuEnVue,
  lireSave,
  maxEncumbrance,
  MINUTES_PER_DAY,
  newDraft,
  placeDuHeros,
  porteeDuCombattant,
  priestCult,
  toBrass,
  totalEncumbrance,
  withSpecies,
  type Catalogue,
  type Combatant,
  type RecrueDuProfil,
  type SaveGame,
} from '../../../src/noyau';
import type { GameOp } from '../../../src/data/schemas/grammaire/mecanique/typesDesOps';
import type { Livre } from '../../../src/data/schemas/catalogue/composition';
import { collectionDuCatalogue } from '../../../src/data/schemas/catalogue/catalogue';
import { idDuMetier, metierDe, nomDuMetier } from '../../../src/data/schemas/catalogue/libelles';
import { refusDeProtection } from '../../../src/engine/items/armesDuPorteur';
import { itemFromTrappingById } from '../../../src/engine/items/gabarit';
import { cibleSansVue } from '../../../src/engine/sequellesDuTest';
import { opsDuPorteur } from '../../../src/engine/trauma';
import { validateCareerChange } from '../../../src/engine/advancement';
import { attitudeDuScore } from '../../../src/engine/entente';
import { refusDeLaBande } from '../../../src/engine/factions';
import { francTireur } from '../../../src/engine/gages';
import { isPsychImmune } from '../../../src/engine/psychology';
import { recruesDeRenfort } from '../../../src/noyau/besoinsDeCompagnie';
import { carrieresOffertes, especesAdmises, withCareer, withIgnoreRestrictions } from '../../../src/noyau/creation/tiragesDuBrouillon';
import { contexteDeChangement } from '../../../src/noyau/depenseDePx';
import { termeDUneBande } from '../../../src/noyau/chapitreRecap';
import { rangsDeLaBande } from '../../../src/noyau/lieutenants';
import { planDe, porterAuNiveau, possessionsDuPlan } from '../../../src/noyau/monde/planDuNiveau';
import { refusDeLaRecrue } from '../../../src/noyau/profilsDeCompagnie';
import { sourceDeLaGraine } from '../../../src/noyau/rollSeam';
import { PARTICIPANT_LOCAL } from '../../../src/noyau/participantsDeCampagne';
import { bandesDesJoueurs } from '../../../src/noyau/sieges';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { rouvrirLaSauvegarde } from '../../../src/hote/partie';
import { ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { jouerLaPremiereRencontre } from '../../../src/hote/tour';
import { PROFILS, REGLAGES, sceneDuPaquet } from '../contenu';
import { COMPOSITION, IDS_DES_BANDES, LIVRE, type Bande } from '../livre';
import { brouillonLeve, JEU, leverLaBande, leverLeMembre, ouvrir, RICHESSE_DU_BANC } from '../partie';
import { memoParValeur } from '../../../src/lib/memoParIdentite';
import { neGarderQue } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { auLieu, IA_EN_LIGNE, jouerLesOps, ouvrirLaCampagne, ouvrirLaSession, PARTIE_RETENUE, sauver } from './bandes.testkit';
import { draineLeTour, resoudreAuSiege } from '../../../src/tourAuSiege.testkit';
import { combattantDeTest } from '../../../src/engine/combattantDeTest.testkit';
import type { Id } from '../../../src/data/schemas/grammaire/ref';

const BANDES: readonly Bande[] = ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs', 'culte-des-possedes', 'clan-eshin', 'morts-vivants', 'peaux-vertes'];
/** Les deux campagnes que ces cas lisent sans les jouer : chaque bande est à l'IA dans l'une au moins. */
const LUES = ['repurgateurs', 'soeurs-de-sigmar'] as const;
const lue = memoParValeur((joueur: (typeof LUES)[number]) => ouvrirLaCampagne(1, [joueur]).partie);
/** L'état d'une campagne où la bande `id` est à l'IA. */
const chezLIA = (id: Bande) => lue(id === LUES[0] ? LUES[1] : LUES[0]).etat();
/** Le héros que bâtirait la campagne lue de la recrue `r` de la faction `id`, sous la graine `graine`. */
const leve = (r: RecrueDuProfil<Livre>, graine: number, id: Bande): Combatant => {
  const partie = lue(LUES[0]), s = partie.etat();
  return apercuDeLEngagement(engagementDeLaRecrue(partie, s, r, graine, id as Id<'faction'>)!, { ...s, prochainId: s.prochainId + graine }, fabriqueLocale(`recrue-${graine}`));
};

/** Ce que la bande de chaque rangée pense de celle de chaque colonne, dans l'ordre de `BANDES` : `H` hostile, `n` neutre. */
const MATRICE = [
  '-HnnHHHH',
  'H-nnHHHH',
  'nn-nHHHH',
  'nnn-HHHH',
  'HHHH-HHH',
  'HHHHH-HH',
  'HHHHHH-H',
  'HHHHHHH-',
];
const DEPARTS: Readonly<Record<Bande, string>> = {
  'bande-de-mordheim': 'bourg', 'mercenaires-de-marienburg': 'manoir-des-sorciers', 'soeurs-de-sigmar': 'roc', repurgateurs: 'executions',
  'culte-des-possedes': 'quais', 'clan-eshin': 'quartier-pauvre', 'morts-vivants': 'temple-de-morr', 'peaux-vertes': 'porte-ouest',
};
/** Les hommes que l'IA mène de plus qu'ailleurs. */
const EN_PLUS: Partial<Record<Bande, number>> = { repurgateurs: 1, 'clan-eshin': 3, 'peaux-vertes': 2 };
const CATALOGUE = composerLeJeu(COMPOSITION);
const faction = (id: string) => entreeDe('factions', id, CATALOGUE)!;

describe('les relations et les troupes des huit bandes', () => {
  it('chacune est hostile à toutes les autres, dans les deux sens, sauf cinq paires neutres', () => {
    expect([...IDS_DES_BANDES].sort()).toEqual([...BANDES].sort());
    expect(BANDES.map((de) => BANDES.map((envers) => (de === envers ? '-' : faction(de).relations?.find((r) => r.faction.id === envers)?.attitude === 'hostile' ? 'H' : 'n')).join(''))).toEqual(MATRICE);
  });

  it.each(BANDES)('« %s » : une liste qui tient dans son effectif, dont l’IA engage les sept premiers au départ, puis ses francs-tireurs, puis la suite jusqu’à onze, et ses hommes en plus', (id) => {
    const { recrues } = PROFILS[`recrues-${id}`]!;
    expect(recrues.length).toBeLessThanOrEqual(faction(id).effectifMax!);
    const { recrues: engagees, depart, effectif } = PROFILS[id]!;
    const estFranc = (r: (typeof engagees)[number]) => 'fiche' in r && francTireur({ creatureId: r.fiche.ref }, CATALOGUE) !== undefined;
    const francs = engagees.filter(estFranc);
    expect(francs.length).toBeGreaterThan(0);
    const plus = EN_PLUS[id] ?? 0;
    expect([depart, effectif]).toEqual([7 + plus, 11 + plus]);
    expect(engagees).toEqual([...recrues.slice(0, 7 + plus), ...francs, ...recrues.slice(7 + plus, 11 + plus)]);
  });

  it.each(LUES)('« %s » au joueur : chaque membre et chaque recrue des autres porte un nom propre, à lui seul dans sa bande', (id) => {
    const s = lue(id).etat();
    const bandes = s.compagnies.filter((c) => c.faction).map((c) => effectifDeLaCompagnie(s, c.id)).filter((b) => b.length > 0);
    expect(bandes.length).toBeGreaterThanOrEqual(BANDES.length);
    for (const noms of bandes.map((b) => b.map((h) => h.label))) expect(new Set(noms).size, noms.join(', ')).toBe(noms.length);
    const especes = new Set(collectionDuCatalogue('creatures', s.catalogue).filter((c) => c.embauche).map((c) => c.label));
    expect(bandes.flat().map((h) => h.label).filter((nom) => especes.has(nom))).toEqual([]);
  });

  it.each(['soeurs-de-sigmar', 'repurgateurs'] as const)('« %s » : chaque recrue vouée à un dieu l’est à Sigmar, à toute graine', (id) => {
    const { catalogue } = lue('soeurs-de-sigmar').etat();
    const cultes = PROFILS[`recrues-${id}`]!.recrues.flatMap((r) => Array.from({ length: 6 }, (_, graine) =>
      priestCult(leve(r, graine, id), catalogue)));
    expect(new Set(cultes.filter((c) => c !== undefined))).toEqual(new Set(['sigmar']));
  });

  /** Ce que `h` montre de lui : son sexe, l'emblème de sa bande, le crâne rasé et sa coiffe, sous le catalogue `cat`. */
  const allure = (h: Combatant, cat: Catalogue) => {
    const p = porteeDuCombattant(h, cat)!, porte = (id: string) => p.portees.some(({ cle }) => cle.id === id);
    return { sexe: p.sex, embleme: p.embleme?.id, rase: porte('crane-rase'), coiffe: ['bandeau', 'capuche', 'voile-et-guimpe'].filter(porte) };
  };
  const SOEUR = { sexe: 'F', embleme: 'marteau-de-sigmar', rase: false };

  it('les Sœurs de Sigmar sont des femmes coiffées, au marteau, à toute graine et chez l’IA ; le prêtre des répurgateurs garde le crâne rasé', () => {
    const s = chezLIA('soeurs-de-sigmar'), { catalogue } = s;
    const leves = (id: Bande) => PROFILS[`recrues-${id}`]!.recrues.flatMap((r) => ('fiche' in r ? [] : [0, 1].map((graine) =>
      leve(r, graine, id))));
    const soeurs = leves('soeurs-de-sigmar');
    for (const h of soeurs) expect(allure(h, catalogue)).toEqual({ ...SOEUR, coiffe: [expect.any(String)] });
    expect(new Set(soeurs.flatMap((h) => allure(h, catalogue).coiffe))).toEqual(new Set(['bandeau', 'capuche', 'voile-et-guimpe']));
    const menees = effectifDeLaCompagnie(s, s.compagnies.find(({ faction: f }) => f === ('soeurs-de-sigmar' as string))!.id);
    for (const h of menees) expect(allure(h, catalogue)).toEqual({ ...SOEUR, coiffe: [expect.any(String)] });
    const prenoms = new Set(collectionDuCatalogue('races', catalogue).find((r) => r.id === 'humain')!.femaleFirstNames);
    expect(menees.every((h) => [...prenoms].some((p) => h.label.startsWith(`${p} `)))).toBe(true);
    const pretres = leves('repurgateurs').filter((h) => priestCult(h, catalogue));
    expect(pretres.length).toBeGreaterThan(0);
    for (const h of pretres) expect(allure(h, catalogue)).toMatchObject({ rase: true, coiffe: [] });
  });
});

/** Les carrières que la campagne ajoute à la base. */
const CARRIERES: ReadonlySet<string> = new Set(LIVRE['careers.json'].map((c) => c.id));

/** Les carrières de la campagne que la création offre à chaque espèce de chaque bande ; les bêtes, les zombies et le troll
 *  n'en ont aucune. MyEdO/game#5215 */
const A_LA_CREATION: Readonly<Record<Bande, Readonly<Record<string, readonly string[]>>>> = {
  'bande-de-mordheim': { 'humains-reiklander': ['arquebusier-de-rue', 'capitaine-de-rue', 'champion-de-rue', 'coureur-de-ruines', 'homme-d-armes', 'recrue-de-rue', 'rodeur-des-toits'] },
  'mercenaires-de-marienburg': { 'humains-reiklander': ['capitaine-de-compagnie', 'champion-de-rue', 'commis-aux-prises', 'duelliste-des-canaux', 'homme-d-armes', 'tireur-a-gages'] },
  'soeurs-de-sigmar': { 'humains-reiklander': ['augure-de-sigmar', 'soeur-de-sigmar', 'soeur-superieure'] },
  repurgateurs: { 'humains-reiklander': ['fanatique-religieux', 'flagellant-des-ruines', 'maitre-chien', 'pretre-des-ruines', 'repurgateur-des-ruines'] },
  'culte-des-possedes': { 'humains-reiklander': ['ame-damnee', 'cultiste-du-chaos', 'mutant', 'possede', 'sorcier-du-chaos'], gors: ['gor'], ungors: ['gor'] },
  'clan-eshin': { skavens: ['assassin', 'coureur-d-egouts', 'coureur-nocturne', 'jeune-skaven', 'skaven', 'sorcier-eshin', 'vermine-de-choc'] },
  'morts-vivants': { 'humains-reiklander': ['necromancien', 'rebut'], goules: ['goule-de-crypte'], vampires: ['vampire'] },
  'peaux-vertes': { gobelins: ['gobelin'], orcs: ['archer-orc', 'chamane-orc-sauvage', 'chef-orc-sauvage', 'costaud-orc', 'guerrier-orc'] },
};

describe.each(BANDES)('la création d’un héros de « %s »', (id) => {
  sousLaCadence('auto');
  const entrant = (graine: number, espece: string, carriere: string) => withCareer(withSpecies({ ...newDraft(graine, CATALOGUE), faction: id as Id<'faction'> }, espece, CATALOGUE), carriere);

  it('chaque espèce admise s’y voit offrir les carrières de sa bande, et d’aucune autre, même sans le filtre des espèces', () => {
    const d = { ...newDraft(1, CATALOGUE), faction: id as Id<'faction'> };
    const offertes = especesAdmises(d, CATALOGUE).map((e) => [e.id, carrieresOffertes(withSpecies(d, e.id, CATALOGUE), CATALOGUE).map((c): string => c.id).filter((c) => CARRIERES.has(c)).sort()] as const);
    expect(Object.fromEntries(offertes.filter(([, c]) => c.length))).toEqual(A_LA_CREATION[id]);
    const reservees = especesAdmises(d, CATALOGUE).flatMap((e) => carrieresOffertes(withIgnoreRestrictions(withSpecies(d, e.id, CATALOGUE), true), CATALOGUE).filter((c) => c.factions));
    expect(reservees.filter((c) => !c.factions!.some((f) => f === (id as string))).map((c) => c.id)).toEqual([]);
  });

  it('chacune donne un héros complet, au premier rang, avec les objets de sa carrière', () => {
    for (const [espece, carrieres] of Object.entries(A_LA_CREATION[id])) for (const carriere of carrieres) {
      const o = ouvrir(7, undefined, RICHESSE_DU_BANC);
      parties.push(o);
      leverLeMembre(o, brouillonLeve(o, entrant(7, espece, carriere)));
      const [h] = o.partie.etat().party;
      expect([h?.species, h?.career, h?.careerLevel], carriere).toEqual([espece, carriere, 1]);
      const dotations = LIVRE['careerLevels.json'].find((n) => n.id === `${carriere}-1`)!.trappings.flatMap((x) => ('id' in x ? [x.id] : []));
      expect(dotations.length, carriere).toBeGreaterThan(0);
      expect(h!.items!.map((i): string | undefined => i.trappingId), carriere).toEqual(expect.arrayContaining(dotations));
    }
  });
});

it('un membre d’une autre bande ne prend pas en jeu une carrière réservée', () => {
  const soeur = { faction: 'soeurs-de-sigmar' as Id<'faction'>, species: 'humains-reiklander', career: 'soldat-5e', careerLevel: 1 } as Combatant;
  const ferme = (h: Combatant) => contexteDeChangement(h, 'possede', 1, true, CATALOGUE);
  expect([ferme(soeur).factionFermee, ferme({ ...soeur, faction: 'culte-des-possedes' as Id<'faction'> }).factionFermee]).toEqual([true, false]);
  expect(validateCareerChange(soeur, 'possede', 1, ferme(soeur))).toMatchObject({ ok: false, reason: { motif: 'factionFermee' } });
});

it.each([['rat-geant', 'clan-eshin', 'assassin'], ['zombie', 'morts-vivants', 'vampire'], ['squig-des-cavernes', 'peaux-vertes', 'chamane-orc-sauvage'], ['gor', 'culte-des-possedes', 'possede']] as const)(
  'une recrue « %s » ne prend pas en jeu la carrière d’une autre race de sa bande (« %s » : %s)', (race, faction, carriere) => {
    const recrue = combattantDeTest({ faction: faction as Id<'faction'>, species: race, career: 'gobelin', careerLevel: 1 });
    expect(contexteDeChangement(recrue, carriere, 1, true, CATALOGUE)).toMatchObject({ especeFermee: true, factionFermee: false });
  });

it('une bande sans faction se lève à toute graine, aucun de ses membres dans une carrière réservée', () => {
  for (const graine of [8, 14, 22]) {
    const o = ouvrir(graine, undefined, RICHESSE_DU_BANC);
    parties.push(o);
    leverLaBande(o, 15);
    expect(o.partie.etat().party.filter((h) => entreeDe('careers', h.career, CATALOGUE)?.factions), `graine ${graine}`).toEqual([]);
  }
});

/** Qui mène chaque bande et ses unités emblématiques, leurs métiers (`idDuMetier`). Histoire de Mordheim, MyEdO/game#5215 */
const EMBLEMES: Readonly<Record<Bande, { meneur: string; unites: readonly string[] }>> = {
  'bande-de-mordheim': { meneur: 'capitaine-mercenaire', unites: ['champion-mercenaire', 'recrue-mercenaire', 'homme-d-armes', 'arquebusier-de-rue', 'rodeur-des-toits', 'coureur-de-ruines'] },
  'mercenaires-de-marienburg': { meneur: 'capitaine-de-compagnie', unites: ['champion-mercenaire', 'commis-aux-prises', 'duelliste-des-canaux', 'homme-d-armes', 'tireur-a-gages'] },
  'soeurs-de-sigmar': { meneur: 'matriarche-des-soeurs-de-sigmar', unites: ['augure-des-soeurs-de-sigmar', 'superieure-des-soeurs-de-sigmar', 'nonne-de-sigmar'] },
  repurgateurs: { meneur: 'capitaine-repurgateur', unites: ['repurgateur-des-ruines', 'pretre-des-ruines', 'flagellant-des-ruines', 'fanatique-religieux', 'maitre-chien', 'chien-de-chasse'] },
  'culte-des-possedes': { meneur: 'sorcier-du-chaos', unites: ['possede', 'mutant', 'ame-damnee', 'cultiste-du-chaos', 'gor'] },
  'clan-eshin': { meneur: 'assassin', unites: ['sorcier-eshin', 'vermine-de-choc', 'coureur-nocturne', 'coureur-d-egouts', 'skaven', 'jeune-skaven', 'rat-geant', 'rat-ogre'] },
  'morts-vivants': { meneur: 'vampire', unites: ['necromancien', 'goule-de-crypte', 'rebut', 'zombie', 'loup-funeste'] },
  'peaux-vertes': { meneur: 'chef-orc-sauvage', unites: ['chamane-orc-sauvage', 'costaud-orc', 'guerrier-orc', 'archer-orc', 'gobelin', 'squig', 'troll'] },
};

/** Les bêtes et les morts qui n'apprennent rien. */
const SANS_PROGRES = new Set(['zombie', 'loup-funeste', 'chien-de-chasse', 'rat-geant', 'rat-ogre', 'squig', 'troll']);

describe.each(BANDES)('les unités emblématiques de « %s »', (id) => {
  it('son meneur est au premier rang, chez l’IA comme en tête des chefs prêts', () => {
    const s = chezLIA(id);
    const compagnie = s.compagnies.find(({ faction: f }) => f === (id as string))!.id;
    const [meneur] = effectifDeLaCompagnie(s, compagnie);
    expect([idDuMetier(meneur!, s.catalogue), rangsDeLaBande(s, compagnie)(meneur!.id)]).toEqual([EMBLEMES[id].meneur, 'chef']);
    const joueur = ouvrirLaPartieJoueur(PARTIE_RETENUE, { graine: 1, factions: [id] });
    parties.push(joueur.o);
    const prets = joueur.fondation()['fondation.chefs'].flatMap((e) => joueur.chef(e.id) ?? []);
    expect(idDuMetier(prets[0]!, s.catalogue)).toBe(EMBLEMES[id].meneur);
  });

  it('chacune se recrute, francs-tireurs compris, à une carrière dont elle gravit les quatre rangs, les sorts de son plan appris', () => {
    const { catalogue } = lue('soeurs-de-sigmar').etat();
    const recrues = [...PROFILS[`recrues-${id}`]!.recrues, ...PROFILS[id]!.recrues];
    expect(recrues.map((r) => refusDeLaRecrue(r, catalogue, id as Id<'faction'>)).filter((r) => r !== null)).toEqual([]);
    const levees = recrues.map((r) => leve(r, 0, id));
    const surcharges = (hs: readonly Combatant[]) => hs.filter((h) => totalEncumbrance(h, catalogue) > maxEncumbrance(h, catalogue)).map((h) => [idDuMetier(h, catalogue), h.careerLevel]);
    expect(surcharges(levees), 'aucune ne ploie sous son équipement').toEqual([]);
    const parMetier = new Map(levees.map((h) => [idDuMetier(h, catalogue)!, h]));
    expect([...parMetier.keys()]).toEqual(expect.arrayContaining([EMBLEMES[id].meneur, ...EMBLEMES[id].unites]));
    for (const [metier, h] of parMetier) {
      const plan = planDe(h, catalogue);
      if (SANS_PROGRES.has(metier)) {
        expect([h.career, plan], metier).toEqual([undefined, undefined]);
        continue;
      }
      expect([h.career, plan && [plan.talents, plan.skills, plan.characteristics].map((x) => Object.keys(x))], metier).toEqual([expect.any(String), Array.from({ length: 3 }, () => ['1', '2', '3', '4'])]);
      const porte = porterAuNiveau(h, 4, fabriqueLocale('rang'), sourceDeLaGraine, catalogue);
      expect([porte.careerLevel, porte.species], metier).toEqual([4, h.species]);
      const duPlan = possessionsDuPlan(porte, catalogue);
      expect.soft(surcharges([{ ...porte, items: porte.items?.filter((i) => duPlan.has(i)) }]), `${metier} ne ploie pas sous l’équipement de son plan`).toEqual([]);
      const appris = [1, 2, 3].flatMap((n) => plan!.spells?.[String(n) as '1'] ?? []).map((x) => x.id);
      expect(porte.spells ?? [], metier).toEqual(expect.arrayContaining(appris));
    }
  });
});

it('le Possédé fait peur, n’a peur de rien et porte une mutation ; chacun la sienne', () => {
  const { catalogue } = lue('soeurs-de-sigmar').etat();
  const recrue = PROFILS['recrues-culte-des-possedes']!.recrues.find((r) => 'plan' in r && r.plan === 'possede')!;
  const possedes = [0, 1, 2, 3, 4, 5].map((graine) => leve(recrue, graine, 'culte-des-possedes'));
  for (const h of possedes) expect([h.traits?.some((x) => x.id === 'peur'), isPsychImmune(h, undefined, catalogue), h.mutations?.length]).toEqual([true, true, 1]);
  expect(new Set(possedes.map((h) => h.mutations![0]!.id)).size).toBeGreaterThan(1);
});

describe('la Matriarche et l’Augure des Sœurs de Sigmar', () => {
  const [MATRIARCHE, AUGURE] = (['Matriarche', 'Augure'] as const).map((titre) => {
    const plan = collectionDuCatalogue('plansDeCarriere', CATALOGUE).find((p) => p.titre === titre)!;
    return PROFILS['recrues-soeurs-de-sigmar']!.recrues.filter((r) => 'plan' in r && r.plan === plan.id);
  });

  it('une seule de chaque ; la Matriarche mène, en plastron au départ, à toute graine', () => {
    const { catalogue } = lue('soeurs-de-sigmar').etat();
    expect([MATRIARCHE!.length, AUGURE!.length]).toEqual([1, 1]);
    for (const graine of [0, 1, 2, 3]) {
      const h = leve(MATRIARCHE![0]!, graine, 'soeurs-de-sigmar');
      expect([metierDe(h, catalogue), h.items!.filter((i) => i.trappingId === 'plastron' && i.equipped).length], `graine ${graine}`).toEqual(['Matriarche', 1]);
    }
  });

  it('en renfort, ni la Matriarche tombée ni l’Augure détenue ne se remplacent ; morte, l’Augure se remplace', () => {
    const s = lue('soeurs-de-sigmar').etat(), compagnie = s.compagnieDuGroupe;
    const heros = leve(AUGURE![0]!, 0, 'soeurs-de-sigmar');
    const renforts = (dead: boolean) => {
      const offertes = recruesDeRenfort({ detenus: [{ compagnie, heros: { ...heros, dead } } as never] }, compagnie, PROFILS['recrues-soeurs-de-sigmar']!, [], s.catalogue);
      return [offertes.includes(MATRIARCHE![0]!), offertes.includes(AUGURE![0]!)];
    };
    expect([renforts(false), renforts(true)]).toEqual([[false, false], [false, true]]);
    expect(nomDuMetier(idDuMetier(heros, s.catalogue)!, s.catalogue)).toBe('Augure');
  });

  it('l’Augure est aveugle sans plaie, relance ses attaques et ses défenses ratées, aide à la fouille et refuse l’armure', () => {
    const { catalogue } = lue('soeurs-de-sigmar').etat();
    const h = leve(AUGURE![0]!, 0, 'soeurs-de-sigmar');
    expect(metierDe(h, catalogue)).toBe('Augure');
    expect([cibleSansVue(h).length, h.traumas!.map((x) => x.traumaId)]).toEqual([1, ['oeil-perdu', 'cecite']]);
    expect(opsDuPorteur(h, 'relanceTenue', catalogue).flatMap((o) => o.jets)).toEqual(['attaque', 'defense']);
    expect(opsDuPorteur(h, 'decalageDuDe', catalogue).map((o) => [o.table, o.mod])).toEqual([['site', 1]]);
    for (const id of ['plastron', 'bouclier'])
      expect(refusDeProtection(h, itemFromTrappingById(id, fabriqueLocale('objet'), undefined, undefined, catalogue)!, catalogue)).toMatchObject({ motif: 'protectionInterdite', par: { category: 'plansDeCarriere', id: h.planDeCarriere } });
  });
});

/** Les camps hors les murs. */
const CAMPS = ['bourg', 'havre', 'coupe-gorges', 'brigandsburg'];
const parties: PartieDeLHote[] = [];
/** La bande dont la campagne se joue au monde entier ; les autres mènent la leur contre une rivale et la garde de la Fosse. */
const AU_MONDE_ENTIER = BANDES[0];
/** Le jeu dont les rencontres de l'IA contre l'IA se résument sans combat. */
const RESUME = { ...JEU, reglageDuTour: { ...REGLAGES.tour, rencontres: 'resumees' as const } };
const rouvrir = (save: SaveGame): PartieDeLHote => {
  const lue = lireSave(exporterLaSauvegarde(save), null, CATALOGUE);
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  const { partie, jetons } = rouvrirLaSauvegarde(lue, RESUME, () => {});
  const o: PartieDeLHote = { partie, jetons, lignes: 0, jour: null };
  parties.push(o);
  return o;
};
afterEach(() => {
  for (const o of parties.splice(0)) o.partie.fermer();
});
/** Les refus dits au joueur des offres de l'établissement `id` ; `null` : l'offre se prend. */
const refusDesOffres = (o: PartieDeLHote, id: string) =>
  lieuEnVue(o.partie.etat())!.services.find((s) => s.id === id)!.gestes.map((g) => g.refus && humanizeRefus(g.refus, o.partie.etat().catalogue));
const jusqua = (o: PartieDeLHote, cle: string) => jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, (s) => (fenetreDuJeu(s)?.cle === cle ? true : null));
/** Joue les séquences et les fenêtres du monde jusqu'au repos. */
const auRepos = (o: PartieDeLHote) => {
  draineLeTour(o);
  jouerLesGestesAttendus(o, [], { choisir: choisirSansJoueur }, () => null);
};
/** Résout le tour du siège qui mène la bande, ses séquences jouées, chaque rencontre à son combat. */
const jouerLeTour = (o: PartieDeLHote) => {
  const s = () => o.partie.etat();
  if (!s().lieuOuvert) auSiege(o, 'ouvrirLeLieu');
  resoudreAuSiege(o);
  auRepos(o);
  for (let n = s().tourDeCampagne!.rencontres.length; n > 0; n--) {
    const [r] = s().tourDeCampagne!.rencontres;
    if (r && 'camps' in r) jouerLaPremiereRencontre(o, RESUME, r.camps, { choisir: choisirSansJoueur }, []);
    auRepos(o);
  }
};
/** Aucune compagnie ne compte un membre que sa faction refuse. */
const membresRefuses = (o: PartieDeLHote) => {
  const s = o.partie.etat();
  return s.compagnies.flatMap((c) => (c.faction ? [refusDeLaBande(c.faction, effectifDeLaCompagnie(s, c.id), s.catalogue!)] : [])).filter((r) => r !== null);
};

describe.each(BANDES)('la campagne sous « %s »', (F) => {
  sousLaCadence('auto');
  let neuve: SaveGame;
  let menee: SaveGame;
  beforeAll(() => {
    const o = ouvrirLaCampagne(1, [F]);
    neuve = sauver(o, '2026-01-01T00:00:00.000Z');
    leverLaBande(o, 1);
    jouerLesGestesAttendus(o, [], {}, () => null);
    menee = sauver(o, '2026-01-01T00:00:00.000Z');
    o.partie.fermer();
  }, 60_000);

  it('s’ouvre à son départ, dans sa scène, chaque bande à une seule compagnie, les sept autres à l’IA', () => {
    const o = rouvrir(neuve);
    const s = o.partie.etat();
    const bandes = s.compagnies.filter((c) => BANDES.some((b) => b === c.faction));
    expect(Object.fromEntries(bandes.map((c) => [c.faction, c.position?.lieu]))).toEqual(DEPARTS);
    expect(bandes).toHaveLength(BANDES.length);
    expect(bandes.filter((c) => !c.pilotage).map((c) => [c.faction, c.id])).toEqual([[F, s.compagnieDuGroupe]]);
    for (const c of bandes.filter((x) => x.pilotage)) {
      const { recrues, depart } = PROFILS[c.faction!]!, membres = effectifDeLaCompagnie(s, c.id).map((h) => idDuMetier(h, s.catalogue));
      expect(membres, `${c.faction} : les premiers de sa liste`).toEqual(recrues.slice(0, membres.length).map((r) => idDuMetier(leve(r, 0, c.faction as Bande), s.catalogue)));
      expect(depart! - membres.length, `${c.faction} : à un près, que sa bourse ne paie pas`).toBeOneOf([0, 1]);
      expect(toBrass(bourseDeLaCompagnie(s, c.id)), `${c.faction} a payé les siens`).toBeLessThan(toBrass(JEU.richesseDeDepartDeCompagnie!));
    }
    expect(s.scene?.id).toBe(s.worldMap!.places.find((p) => p.id === DEPARTS[F])!.scene.id);
    expect(membresRefuses(o)).toEqual([]);
  });

  it('se fonde chez elle : riche, elle engage un homme de chaque métier, puis joue son tour, sans jamais un membre que sa faction refuse', () => {
    const o = rouvrir(menee);
    const s = () => o.partie.etat();
    if (F !== AU_MONDE_ENTIER) neGarderQue(o.partie, { factions: [F], garde: IA_EN_LIGNE.garde, rivale: BANDES.find((b) => b !== F)! });
    jouerLesOps(o, { op: 'money', montant: { brass: 720_000 } });
    auRepos(o);
    auSiege(o, 'ouvrirLeLieu');
    auSiege(o, 'prendreLOffre', ['campement', 'recruter']);
    const metierDe = (id: string) => idDuMetier(placeDuHeros(s(), id)!.heros, s().catalogue);
    const [, ...attendues] = PROFILS[`recrues-${F}`]!.recrues.map((r) => idDuMetier(leve(r, 0, F), s().catalogue));
    const venus: ReturnType<typeof candidatsOfferts> = [], pris = new Set<string | undefined>();
    for (let c; (c = candidatsOfferts(s()).find((x) => !pris.has(metierDe(x.id)))) !== undefined;) {
      const metier = metierDe(c.id);
      expect([c.refus, !!c.nom, !!c.espece], metier).toEqual([null, true, true]);
      venus.push(c);
      pris.add(metier);
      auSiege(o, c.engagement.type, [...c.engagement.args]);
    }
    expect(pris, 'chaque métier de la bande est à prendre').toEqual(new Set(attendues));
    for (const { id } of venus) if (!s().party.some((h) => h.id === id)) auSiege(o, 'engagerLeHeros', [id]);
    expect(membresRefuses(o)).toEqual([]);
    expect(s().party).toHaveLength(1 + venus.length);
    auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
    jouerLesOps(o, { op: 'giveTrapping', objet: { id: 'ration' }, count: 30 });
    jouerLeTour(o);
    expect(s().tourDeCampagne, 'le tour clos').toMatchObject({ numero: 2, rencontres: [] });
    expect(membresRefuses(o)).toEqual([]);
  }, 300_000);

  it('chez chacune des autres, même tenu, le campement se refuse', () => {
    const o = rouvrir(menee);
    for (const autre of BANDES.filter((b) => b !== F)) {
      const lieu = DEPARTS[autre];
      auLieu(o, lieu, ...(lieu === 'bourg' ? [] : [{ op: 'changerDeTenant', lieu: { lieu: { id: lieu } }, tenant: { faction: { id: F } } }]));
      expect(refusDesOffres(o, 'campement'), autre).toEqual([lieu === 'bourg' ? 'Ce campement ne lève que les mercenaires de Mordheim.' : 'On ne vient ici qu’aux siens, maîtres du quartier.']);
      auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
    }
  });

  it('le magasin du quartier qu’elle tient lui vend, et se ferme à elle quand une autre le tient', () => {
    const tenu = (par: string) => {
      const o = rouvrir(menee);
      auLieu(o, 'marchands', { op: 'changerDeTenant', lieu: { lieu: { id: 'marchands' } }, tenant: { faction: { id: par } } });
      return o;
    };
    expect([...new Set(refusDesOffres(tenu(BANDES.find((b) => b !== F)!), 'magasin'))]).toEqual(['Ce quartier ne vous appartient pas.']);
    const o = tenu(F);
    auSiege(o, 'prendreLOffre', ['magasin', 'entrer']);
    jusqua(o, 'marchand');
    expect(o.partie.etat().merchant!.stock.length).toBeGreaterThan(0);
  }, 60_000);

  it('les camps neutres lui vendent et la logent, l’hospice du Havre la soigne, et un recruteur dont elle n’admet aucune recrue la renvoie, la raison dite', () => {
    const SERVICES = { bourg: ['forge', 'comptoir'], 'coupe-gorges': ['taverne', 'receleur'], brigandsburg: ['etals'], havre: ['etals', 'herboristerie'] };
    const REFUSES: Partial<Record<Bande, readonly string[]>> = { 'clan-eshin': ['bourg', 'coupe-gorges'], 'peaux-vertes': ['bourg', 'coupe-gorges'] };
    const o = rouvrir(menee);
    jouerLesOps(o, { op: 'wounds', amount: 5, ignoreTB: true, ignoreAP: true });
    for (const [lieu, services] of Object.entries(SERVICES)) {
      auLieu(o, lieu);
      const refus = services.map((id) => refusDesOffres(o, id));
      expect(refus.map((r) => r.filter((x) => x !== null)), `${lieu} : aucune offre refusée`).toEqual(services.map(() => []));
      expect(refus.map((r) => r.length > 0), `${lieu} : au moins une offre`).toEqual(services.map(() => true));
      if (lieu === 'bourg' || lieu === 'coupe-gorges') {
        const [lesGens, ...questions] = refusDesOffres(o, 'recruteur');
        expect(lesGens, lieu).toBe(REFUSES[F]?.includes(lieu) ? humanizeRefus({ motif: 'recruesNonAdmises' }) : null);
        expect(questions.map((x) => x === null), `${lieu} : seul le clan Eshin y cherche Veskit et le tireur de Skryre, ni les fidèles de Sigmar ni les morts n’y cherchent la comtesse`)
          .toEqual(lieu === 'coupe-gorges' ? [F === 'clan-eshin', F === 'clan-eshin', !['soeurs-de-sigmar', 'repurgateurs', 'morts-vivants'].includes(F)] : []);
      }
      if (lieu !== 'havre') auSiege(o, 'fenetreFermer', ['ecranDuLieu']);
    }
    const { verbe, args } = lieuEnVue(o.partie.etat())!.pointsDInteret[0]!.geste.geste;
    auSiege(o, verbe, [...args]);
    auSiege(o, 'jouerAction', ['soigneur-havre', 'se-faire-soigner']);
    const { medic, party } = o.partie.etat();
    expect(medic?.npc?.id, 'un vampire ne guérit que de sa morsure (CRB 115 l.366)').toBe(party[0]!.species === 'vampires' ? undefined : 'soigneur-havre');
  });

  it('atteint chaque fin : la cité prise, la cité perdue, la dernière bande, Mittherbst gagné ou perdu', () => {
    const s = rouvrir(menee).partie.etat();
    type Etat = typeof s;
    const autre = BANDES.find((b) => b !== F)!;
    const quartiers = s.worldMap!.places.map((p) => p.id).filter((id) => !CAMPS.includes(id) && id !== 'fosse');
    const domaine = (f: string, n: number) => ({ tenants: Object.fromEntries([...quartiers.map((id, i) => [id, i < n - 1 ? { faction: { id: f } } : null]), ['fosse', { faction: { id: f } }]]) as Etat['tenants'] });
    const depuis = (fin: string) => ({ finsTenues: { [PARTICIPANT_LOCAL]: { [fin]: s.gameTime - 8 * MINUTES_PER_DAY } } });
    const cinq = { compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, reserve: Array.from({ length: 5 }, (_, i) => ({ heros: { ...s.party[0]!, id: `r${i}` }, lieu: null })) as typeof c.reserve } : c)) };
    const morts = { compagnies: cinq.compagnies.map((c) => (c.id === s.compagnieDuGroupe || !BANDES.some((b) => b === c.faction) ? c : { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, dead: true } })) })) };
    const due = (...patchs: Partial<Etat>[]) => {
      const terme = termeDUneBande(Object.assign({}, s, cinq, ...patchs));
      return terme?.fin && [terme.fin.id, terme.fin.perdue ?? false];
    };
    const mittherbst = { flags: { ...s.flags, mittherbst: true } };
    expect(due()).toBeUndefined();
    expect(due(domaine(F, 12), depuis('cite-prise'))).toEqual(['cite-prise', false]);
    expect(due(domaine(autre, 12), depuis('cite-perdue'))).toEqual(['cite-perdue', true]);
    expect(due(morts)).toEqual(['derniere-bande', false]);
    expect(due(mittherbst, domaine(F, 3))).toEqual(['mittherbst-gagne', false]);
    expect(due(mittherbst, domaine(autre, 3))).toEqual(['mittherbst-perdu', true]);
  });
});

describe('ce que les Sœurs et les répurgateurs pensent d’une bande qu’ils laissent en paix (MyEdO/game#5215, point 13)', () => {
  const SIGMARITES = ['soeurs-de-sigmar', 'repurgateurs'] as const;
  /** L'attitude posée en partie de `de` envers `envers` : le palier de son entente. */
  const posee = (o: PartieDeLHote, de: Bande, envers: Bande) => {
    const { ententes, catalogue } = o.partie.etat();
    const entente = ententes[faction(de).id]?.[faction(envers).id];
    return entente && attitudeDuScore(entente.score, catalogue);
  };
  const attitudes = (o: PartieDeLHote, bande: Bande) => SIGMARITES.filter((f) => f !== bande).map((f) => posee(o, f, bande));
  const semaine = (o: PartieDeLHote) =>
    expect(o.partie.jouerLeFlowDeScene({ flow: sceneDuPaquet('quartier-fosse').triggers!.find((d) => d.id === 'attitude-des-sigmarites')!.flow }).issue).toBe('appliquee');
  const tenir = (o: PartieDeLHote, lieu: string, tenant: Bande | null) =>
    jouerLesOps(o, { op: 'changerDeTenant', lieu: { lieu: { id: lieu } }, tenant: tenant && { faction: { id: tenant } } });

  it.each(['fosse', 'quartier-pauvre'])('une bande qui tient « %s » : hostiles la semaine même, neutres dès qu’elle le perd', (lieu) => {
    const o = ouvrirLaCampagne(1, ['peaux-vertes']);
    parties.push(o);
    for (const libre of ['fosse', 'quartier-pauvre']) tenir(o, libre, null);
    semaine(o);
    for (const bande of ['bande-de-mordheim', 'mercenaires-de-marienburg', 'soeurs-de-sigmar', 'repurgateurs'] as const) {
      const paix = attitudes(o, bande);
      expect(paix, bande).toEqual(paix.map(() => 'neutre'));
      tenir(o, lieu, bande);
      semaine(o);
      expect(attitudes(o, bande), bande).toEqual(paix.map(() => 'hostile'));
      tenir(o, lieu, null);
      semaine(o);
      expect(attitudes(o, bande), bande).toEqual(paix);
    }
  }, 60_000);

  it('n’écrit que leur avis sur les quatre bandes qu’ils peuvent laisser en paix, quel que soit celui d’avant', () => {
    const o = ouvrirLaCampagne(1, ['peaux-vertes']);
    parties.push(o);
    for (const libre of ['fosse', 'quartier-pauvre']) tenir(o, libre, null);
    const paires = BANDES.flatMap((de) => BANDES.filter((envers) => envers !== de).map((envers) => [de, envers] as const));
    const ENPAIX = paires.filter(([de, envers]) => MATRICE[BANDES.indexOf(de)]![BANDES.indexOf(envers)] === 'n' && SIGMARITES.some((f) => f === de));
    expect(ENPAIX).toHaveLength(6);
    const avis = () => paires.map(([de, envers]) => [de, envers, posee(o, de, envers)]);
    for (const attitude of ['allie', 'neutre', 'rival', 'hostile', 'guerre'] as const) {
      jouerLesOps(o, ...paires.map(([de, envers]): GameOp => ({ op: 'poserAttitude', faction: { id: faction(de).id }, relation: { faction: { id: faction(envers).id }, attitude } })));
      semaine(o);
      expect(avis(), attitude).toEqual(paires.map(([de, envers]) => [de, envers, ENPAIX.some(([d, e]) => d === de && e === envers) ? 'neutre' : attitude]));
    }
  }, 60_000);

  it('marcher dans la Fosse ne le joue pas une fois la campagne ouverte : la semaine seule le relit', () => {
    const marcher = (ouverte: boolean) => {
      const o = ouvrirLaCampagne(1, ['peaux-vertes']);
      parties.push(o);
      leverLaBande(o, 1);
      o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'setFlag', flag: 'campagne-ouverte', value: ouverte }]) });
      expect(o.partie.entrer({ scene: sceneDuPaquet('quartier-fosse') }).issue).toBe('appliquee');
      o.partie.etat().deplacerLeGroupe({ x: 5, y: 4 });
      return attitudes(o, 'bande-de-mordheim');
    };
    expect([marcher(true), marcher(false)]).toEqual([[undefined, undefined], ['neutre', 'neutre']]);
  }, 60_000);
});

describe('une espèce que la bande n’admet pas', () => {
  it('un brouillon skaven se refuse à la bande de Mordheim, et entre au clan Eshin', () => {
    const recruter = (bande: Bande) => {
      const o = ouvrirLaCampagne(1, [bande]);
      parties.push(o);
      const brouillon = brouillonLeve(o, withSpecies(newDraft(3, o.partie.etat().catalogue), 'skavens'));
      o.partie.envoyer({ type: 'recruterLeHeros', args: [{ brouillon }] });
      const { refus, party, catalogue } = o.partie.etat();
      return [refus && humanizeRefus(refus.raison, catalogue), party.length];
    };
    expect(recruter('bande-de-mordheim')).toEqual(['La faction « Les mercenaires de Mordheim » n’admet pas l’espèce « Skavens ».', 0]);
    expect(recruter('clan-eshin')).toEqual([null, 1]);
  }, 60_000);
});

describe('deux bandes à des joueurs', () => {
  it('en session, la seconde bande va au second joueur, avec les drapeaux et les minuteries de l’ouverture', () => {
    const o = ouvrirLaCampagne(1, ['clan-eshin', 'bande-de-mordheim']);
    parties.push(o);
    const s = () => o.partie.etat();
    expect([s().scheduledEffects.length > 0, s().scheduledEffects.every((e) => e.participant === undefined)], 'les minuteries de l’ouverture sont à toute la partie').toEqual([true, true]);
    const bande = s().compagnies.find((c) => String(c.faction) === 'bande-de-mordheim')!.id;
    ouvrirLaSession(o, bande);
    expect(bandesDesJoueurs(s()).map((b) => [b.siege, compagnieParId(s(), b.compagnie)!.faction])).toEqual([[0, 'clan-eshin'], [1, 'bande-de-mordheim']]);
    expect(compagnieParId(s(), bande)!.flags).toEqual(s().flags);
  }, 60_000);

  it('chaque bande a une seule compagnie, la première au groupe ; la même deux fois se refuse', () => {
    const o = ouvrirLaCampagne(1, ['clan-eshin', 'soeurs-de-sigmar']);
    parties.push(o);
    const s = o.partie.etat();
    const bandes = s.compagnies.filter((c) => BANDES.some((b) => b === c.faction));
    expect(Object.fromEntries(bandes.map((c) => [c.faction, c.position?.lieu]))).toEqual(DEPARTS);
    expect(bandes).toHaveLength(BANDES.length);
    expect(bandes.filter((c) => !c.pilotage).map((c) => c.faction).sort()).toEqual(['clan-eshin', 'soeurs-de-sigmar']);
    expect(compagnieParId(s, s.compagnieDuGroupe)!.faction).toBe('clan-eshin');
    expect(() => ouvrirLaCampagne(1, ['clan-eshin', 'clan-eshin'])).toThrow('a déjà sa bande');
  }, 60_000);
});
