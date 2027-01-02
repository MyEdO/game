/**
 * LA TABLE DE SITES D'UN PROJET (MyEdO/game#5274) : le livre d'un jeu ajoute sa table à `sites.json`, ses rangées en prose
 * propre ; la partie de ce jeu la tire au lieu qui la désigne, la partie de base ne la connaît pas ; une table ou une
 * rangée inconnue, une rangée reprise d'une autre table et une prose recopiée d'un livre extrait se refusent ; ses fouilles
 * et ses poursuites se lisent au catalogue de la partie, quel que soit celui du processus.
 */
import { describe, expect, it } from 'vitest';
import { doffice, resolution } from '../engine/resolution.testkit';
import { jeuDeLExpedition, lancer, leFait, objets, poserLeBancDeLExpedition, resoudreLeTour } from '../bancDeLExpedition.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { regionDeTest } from '../engine/lieuDeTest.testkit';
import { effectiveChar } from '../engine/characteristics';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { brancherLeCatalogue } from '../engine/policy';
import { composerLaComposition, texteDuRefus, type Livre } from '../data/schemas/catalogue/composition';
import { entreeDuCodex } from '../data/schemas/catalogue/libelles';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { siteDuLieuSchema } from '../data/schemas/grammaire/sites';
import { bibliothequeDeLHote, composerLeJeu } from '../hote/catalogue';
import type { JeuOuvert, PartieAuGroupe } from '../hote/partie';
import { draineCascade } from './cascade.testkit';
import { compagnieParId } from './compagnies';
import type { IdDeCompagnie } from './designations';
import { dansSaPortee, griefsDuMonde } from './griefs';
import { engage } from './creation/engagement.testkit';
import { COMPTOIR, OBJETS, RANGEES, RUINES, TABLE_DES_RUINES, carteAuSite } from './sites.testkit';
import { poursuitesEnVue, siteEnVue } from './siteEnVue';
import { CONQUERANTS, REGLAGE, jouerLesOps, poserSous } from './tourDeCampagne.testkit';

poserLeBancDeLExpedition();

const LIVRE_DU_PROJET = 'livre-de-fixture-des-sites';
const TABLE_DU_PROJET = idDeFixture('tableDeSites', 'table-de-fixture-du-projet');
const RANGEE_DU_PROJET = 'site-de-fixture-du-projet';
const FOUILLE_DU_PROJET = 'fouille-de-fixture-du-projet';
const POURSUITE_DU_PROJET = 'poursuite-de-fixture-du-projet';
const COMPETENCE_DU_PROJET = 'competence-de-fixture-du-projet';
const JUNGLE = regionDeTest('jungle-de-fixture-du-projet');
const source = { book: LIVRE_DU_PROJET };

const rangee = (champs: object = {}) => ({ id: RANGEE_DU_PROJET, min: 1, max: 100, label: 'Logis éventré', desc: 'Des gravats, une cave.', fouilles: [FOUILLE_DU_PROJET], ...champs });
const table = (champs: object = {}) => ({ id: TABLE_DU_PROJET, type: 'sites', label: 'Ruines du projet', source, die: { n: 1, sides: 100 }, entries: [rangee()], ...champs });
/** Le livre du projet : son livre sans folio, une fouille sans Test ni jour, et la table `sites`. */
const livre = (sites: object = table()): Livre => ({
  'books.json': [{ id: LIVRE_DU_PROJET, type: 'books', label: 'Livre du projet', abbr: 'LFS', langue: null, folder: null, sansFolio: true }],
  'activities.json': [{
    id: FOUILLE_DU_PROJET, type: 'activities', label: 'Fouiller le logis', desc: 'Retourner les gravats.', icon: 'interface/rechercher', contexts: [], source,
    resolution: doffice([{ op: 'giveTrapping', objet: { id: OBJETS.or } }] as GameOp[]),
  }],
  'sites.json': [sites],
} as unknown as Livre);
/** Le livre du projet dont la rangée a une poursuite de l'or, testée à une compétence du livre, bornée au territoire si
 *  `territoire`. */
function livreDePoursuite(territoire: boolean): Livre {
  const base = livre(table({ entries: [rangee({ fouilles: [FOUILLE_DU_PROJET, POURSUITE_DU_PROJET] })] }));
  const jet = { resolution: resolution({ skill: { id: COMPETENCE_DU_PROJET as never }, difficulty: 'complexe' }), stake: [{ genre: 'reussite', titre: 'Réussite', effet: 'la cave livre son or.' }], stakeForm: 'descripteur' };
  return {
    ...base,
    'skills.json': [{ id: COMPETENCE_DU_PROJET, type: 'skills', label: 'Flair des gravats', characteristic: 'initiative', acces: 'base', specs: [], desc: 'Sentir la cave sous les gravats.', source }],
    'activities.json': [
      ...base['activities.json'] as readonly object[],
      { id: POURSUITE_DU_PROJET, type: 'activities', label: 'Semer les pillés', desc: 'Fuir.', icon: 'interface/rechercher', contexts: [], source, ...jet, poursuite: { prises: [OBJETS.or], ...(territoire ? { territoire: true } : {}) } },
    ],
  } as unknown as Livre;
}

/** Les refus de la composition du livre `l`. */
const refusDe = (l: Livre): string[] => {
  const r = composerLaComposition(bibliothequeDeLHote(), { regles: {}, livre: l });
  return r.ok ? [] : r.refus.map(texteDuRefus);
};

const jeuDuProjet = (l = livre()): JeuOuvert<Livre> => ({ ...jeuDeLExpedition(), composition: { regles: {}, livre: l } });
/** `jouer` sous le catalogue de la partie de base au processus : ce qui ne lit pas le catalogue de sa partie s'y trompe. */
function sousLaBase<T>(jouer: () => T): T {
  const avant = catalogueDuProcessus();
  const base = composerLeJeu(jeuDeLExpedition().composition);
  brancherLeCatalogue(() => base);
  try {
    return jouer();
  } finally {
    brancherLeCatalogue(() => avant);
  }
}
/** Les défricheurs de l'IA rentrés avec l'or de la rangée du projet, pris aux ruines d'une jungle où la ligue est présente. */
function apresLePillage(territoire: boolean, verifier: (o: PartieAuGroupe, c: IdDeCompagnie) => void): void {
  const base = jeuDeLExpedition({ ...REGLAGE, duree: MINUTES_PER_DAY, reponses: { [POURSUITE_DU_PROJET]: { profil: 'vengeurs', label: 'Vengeurs' } } } as never);
  const jeu = { ...base, profilsDeCompagnie: { ...base.profilsDeCompagnie, vengeurs: CONQUERANTS }, composition: { regles: {}, livre: livreDePoursuite(territoire) } };
  const carte = carteAuSite({ rangee: RANGEE_DU_PROJET });
  const o = lancer({
    ...carte, regions: [{ id: JUNGLE, label: 'Jungle', presences: [LIGUE] }],
    places: carte.places.map((p) => (p.id === RUINES ? { ...p, region: { id: JUNGLE } } : p)),
  }, jeu as unknown as JeuOuvert, { 'reponse-au-pillage-delai': 2 });
  try {
    const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
    resoudreLeTour(o);
    resoudreLeTour(o);
    const s = o.partie.etat();
    expect([compagnieParId(s, c)?.position?.lieu, griefsDuMonde(s).map(({ grief }) => [grief.poursuite, grief.lese, grief.levees])], 'prémisse : au comptoir, l’or du site et son grief').toEqual([COMPTOIR, [[POURSUITE_DU_PROJET, LIGUE, undefined]]]);
    verifier(o, c);
  } finally {
    o.partie.fermer();
  }
}
/** Le héros `h1` du groupe aux ruines, dont le site se tire de `site`. */
function auxRuines(jeu: JeuOuvert<Livre>, table: typeof TABLE_DU_PROJET): PartieAuGroupe {
  const o = lancer(carteAuSite({ table: { id: table } }), jeu as JeuOuvert);
  o.partie.etat().recruterLeHeros(engage('h1'));
  jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: o.partie.etat().compagnieDuGroupe }, vers: { lieu: { id: RUINES } } } as GameOp, { op: 'changerDeFaction', compagnie: { id: o.partie.etat().compagnieDuGroupe }, faction: { id: GUILDE } } as GameOp);
  return o;
}

describe('la table de sites du livre d’un jeu (MyEdO/game#5274)', () => {
  it('sa partie tire la table du lieu, sa rangée et sa fouille du livre ; une autre table reste à son lieu', () => {
    const o = auxRuines(jeuDuProjet(), TABLE_DU_PROJET);
    const s = () => o.partie.etat();
    try {
      s().entrerAuSite();
      draineCascade(s);
      expect(siteEnVue(s())).toMatchObject({ rangee: { id: RANGEE_DU_PROJET, nom: 'Logis éventré' }, fouilles: [{ nom: 'Fouiller le logis' }] });
      s().fouillerLeSite(s().party[0].id, FOUILLE_DU_PROJET);
      expect(objets(s().party[0])).toContain(OBJETS.or);
      expect(entreeDuCodex('rangeesDeSite', RANGEE_DU_PROJET, s().catalogue)).toEqual(expect.objectContaining({ label: 'Logis éventré' }));
    } finally {
      o.partie.fermer();
    }
    const base = auxRuines(jeuDuProjet(), TABLE_DES_RUINES);
    try {
      base.partie.etat().entrerAuSite();
      draineCascade(base.partie.etat);
      expect(Object.values(RANGEES)).toContain(siteEnVue(base.partie.etat())?.rangee.id);
    } finally {
      base.partie.fermer();
    }
  }, 120_000);

  it('le jet d’une poursuite du livre se nomme et se mesure par la compétence du livre', () => {
    const o = auxRuines(jeuDuProjet(livreDePoursuite(false)), TABLE_DU_PROJET);
    const s = () => o.partie.etat();
    try {
      s().entrerAuSite();
      draineCascade(s);
      s().fouillerLeSite(s().party[0].id, FOUILLE_DU_PROJET);
      const { party: [heros], fouillerLeSite } = s();
      sousLaBase(() => fouillerLeSite(heros.id, POURSUITE_DU_PROJET));
      const etape = s().pendingCascade?.participants[0];
      expect([etape?.rollLabel, etape?.base]).toEqual(['Flair des gravats', effectiveChar(heros, 'initiative', s().catalogue)]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('les poursuivants d’une poursuite du livre se franchissent (MyEdO/game#7442)', () => {
    const o = auxRuines(jeuDuProjet(livreDePoursuite(false)), TABLE_DU_PROJET);
    const s = () => o.partie.etat();
    try {
      s().entrerAuSite();
      draineCascade(s);
      s().fouillerLeSite(s().party[0].id, FOUILLE_DU_PROJET);
      expect(poursuitesEnVue(s()).map((p) => p.activite), 'prémisse').toEqual([POURSUITE_DU_PROJET]);
      const { franchirLaGarde } = s();
      sousLaBase(() => franchirLaGarde(POURSUITE_DU_PROJET));
      expect(poursuitesEnVue(s())).toEqual([]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('le grief d’une poursuite du livre, bornée au territoire, dort hors de la région du site', () => {
    apresLePillage(true, (o, c) => {
      const s = o.partie.etat();
      expect(sousLaBase(() => dansSaPortee(s, griefsDuMonde(s)[0].grief, c))).toBe(false);
    });
  }, 120_000);

  it('la réponse à une poursuite du livre se lève à la puissance lésée, et la nomme', () => {
    apresLePillage(false, (o) => {
      expect(leFait(o, 'levee'), 'prémisse : grief trop jeune').toEqual([]);
      sousLaBase(() => resoudreLeTour(o));
      expect(leFait(o, 'levee').map(({ fait }) => fait)).toEqual([expect.objectContaining({ grief: expect.objectContaining({ poursuite: { id: POURSUITE_DU_PROJET, nom: 'Semer les pillés' } }) })]);
    });
  }, 120_000);

  it('la partie de base ne la voit pas : l’entrée par sa table ou sa rangée est refusée, son site refusé sur la carte', () => {
    const o = lancer(carteAuSite({}), jeuDeLExpedition());
    const s = () => o.partie.etat();
    try {
      s().recruterLeHeros(engage('h1'));
      s().entrerAuSite(undefined, 0, false, TABLE_DU_PROJET);
      expect(s().refus?.raison).toEqual({ motif: 'tableDeSitesInconnue' });
      s().entrerAuSite(RANGEE_DU_PROJET);
      expect(s().refus?.raison).toEqual({ motif: 'rangeeInconnue', id: RANGEE_DU_PROJET });
      const admis = (site: object, cat = s().catalogue) => parserSousCatalogue(siteDuLieuSchema, site, cat).success;
      const duProjet = composerLeJeu(jeuDuProjet().composition);
      expect([{ table: { id: TABLE_DU_PROJET } }, { rangee: RANGEE_DU_PROJET }].map((site) => [admis(site), admis(site, duProjet)])).toEqual([[false, true], [false, true]]);
      expect([{}, { surPiste: true }, { table: { id: TABLE_DES_RUINES }, rangee: RANGEES.piste }, { table: { id: TABLE_DES_RUINES } }, { rangee: RANGEES.piste }].map((site) => admis(site)), 'la rangée ou la table, l’une des deux').toEqual([false, false, false, true, true]);
    } finally {
      o.partie.fermer();
    }
  }, 120_000);

  it('la composition refuse une rangée reprise d’une autre table, une prose recopiée d’un livre extrait, une plage qui ne couvre pas le dé', () => {
    expect(refusDe(livre()), 'témoin').toEqual([]);
    expect(refusDe(livre(table({ entries: [rangee({ id: RANGEES.piste })] }))).join()).toContain('figure déjà dans une table des sites');
    expect(refusDe(livre(table({ source: { book: 'lustria', page: 207 } }))).join()).toContain('texte recopié d’un livre extrait');
    expect(refusDe(livre(table({ entries: [rangee({ max: 50 })] })))).not.toEqual([]);
  });
});
