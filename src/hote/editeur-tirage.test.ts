/** Ce que l'éditeur tire d'un générateur du catalogue de sa session, le PNJ du personnage sélectionné ou l'établissement du
 *  lieu sélectionné : le tirer, en imposer des étapes, en relancer une, le figer ; aucune partie n'est ouverte.
 *  MyEdO/game#7489 */
import { describe, expect, it } from 'vitest';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { type SceneEntity } from '../noyau/monde/scene';
import { editer, entiteDeLaSelection, ouvrirLEdition, projetEdite, sceneEditee, type GesteDEdition, type SessionDEdition } from '../noyau/index';
import { refusDuTirage } from '../noyau/edition/tirages';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import {
  AFFAIRE,
  AUBERGE,
  AUTRE_ESPECE,
  BOUTIQUE,
  CARRIERE,
  ECHOPPE,
  ESPECE,
  LIVRE_DU_GENERATEUR,
  PNJ,
  PROFIL,
  SANS_JUMELLE,
  TAVERNE,
} from '../data/schemas/defs/regles/generateurDeTest.testkit';
import { idDEtablissementSchema, idDeLieuSchema } from '../data/schemas/grammaire/lieu';
import type { PlaceService } from '../noyau/worldMap';
import type { Formulaire } from './elements';
import { jouerDansLEdition } from './editeur/gestes';
import { zonesDeLEditeur } from './editeur/vues';
import { emptyScene } from '../noyau/monde/sceneNeuve';

/** Le livre du générateur et ses générateurs, ses espèces d'une race qui a un plan de bestiaire. */
const LIVRE = {
  ...LIVRE_DU_GENERATEUR, 'generateurs.json': [PNJ, AFFAIRE, TAVERNE, BOUTIQUE],
  'species.json': LIVRE_DU_GENERATEUR['species.json']!.map((sp) => ({ ...sp, refChar: { id: 'humain' as const } })),
};
const CAT = catalogueAvec(LIVRE);
const TIRER = { geste: 'tirer', generateur: PNJ.id } as const;
const relancer = (etape: string) => ({ geste: 'relancer', etape }) as const;
const FIGER = { geste: 'figer' } as const;
const DES = { espece: 1, carriere: 1, lieu: 1 };
const tirage = (des: Record<string, number> = DES) => ({ generateur: { id: PNJ.id }, des });

/** La session d'une scène à la seule entité `ent`, sélectionnée, sous le catalogue `catalogue`. */
function surLEntite(ent: Partial<SceneEntity>, catalogue: Catalogue = CAT): SessionDEdition {
  const scene = { ...emptyScene('atelier', 8, 8), entities: [{ id: 'aubergiste', kind: 'personnage', pos: { x: 2, y: 3 }, creature: { id: PROFIL }, ...ent } as SceneEntity] };
  return editer(ouvrirLEdition({ scenes: [scene], narratif: emptyNarratif() } as unknown as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }, catalogue), { geste: 'selectionner', porteur: { sorte: 'entite', id: 'aubergiste' } });
}
const jouer = (s: SessionDEdition, ...gestes: GesteDEdition[]): SessionDEdition => gestes.reduce((x, edition) => jouerDansLEdition(x, { edition }), s);
const choisie = (s: SessionDEdition): SceneEntity => entiteDeLaSelection(sceneEditee(s), s.sel)!;
/** Les éléments du tirage sous `prefixe` à l'inspecteur : l'id de chacun, et le texte de ses lignes. */
const elements = (s: SessionDEdition, prefixe = 'tirage') => zonesDeLEditeur(s)['editeur.inspecteur'].filter((e) => e.id.startsWith(`${prefixe}/`)).map((e) => (e.type === 'ligne' ? `${e.id} = ${e.texte}` : e.id));
const TIRABLES = ['pnj-de-l-empire', PNJ.id].flatMap((id) => [`tirage/tirer/${id}`, `tirage/imposer/${id}`]);
/** Le refus que lève le geste `edition`, joué par l'hôte. */
function refusDe(s: SessionDEdition, edition: GesteDEdition): unknown {
  return refusDuJeu(s, { edition });
}
/** Le refus que lève le jeu `jeu`, joué par l'hôte. */
function refusDuJeu(s: SessionDEdition, jeu: object): unknown {
  try { jouerDansLEdition(s, jeu); } catch (e) { return e; }
  throw new Error('le geste ne se refuse pas');
}

describe('tirer', () => {
  it('chaque générateur du catalogue de la session à sortie « PNJ » s’offre à un personnage, et le sien écrit le PNJ et son tirage d’un cran', () => {
    const avant = surLEntite({ label: 'Greta' });
    expect(elements(avant)).toEqual(TIRABLES);
    const s = jouer(avant, TIRER);
    const { tirage: garde, carrieres, appearance } = choisie(s);
    expect(garde).toEqual({ generateur: { id: PNJ.id }, des: { espece: expect.any(Number), carriere: expect.any(Number), lieu: expect.any(Number) } });
    expect({ label: choisie(s).label, espece: appearance?.species, carriere: Object.keys(carrieres ?? {}) })
      .toEqual({ label: 'Greta', ...(garde!.des.espece === 1 ? { espece: ESPECE, carriere: [CARRIERE] } : { espece: AUTRE_ESPECE, carriere: [SANS_JUMELLE] }) });
    expect(s.historique.passe).toHaveLength(avant.historique.passe.length + 1);
  });

  it('deux fois de suite donne un autre PNJ, et la même suite de gestes le même', () => {
    const suite = (): SceneEntity[] => {
      const pnj: SceneEntity[] = [];
      let s = surLEntite({});
      for (let i = 0; i < 12; i++) { s = jouer(s, TIRER); const { tirage: _, ...e } = choisie(s); pnj.push(e as SceneEntity); }
      return pnj;
    };
    const tires = suite();
    for (const [i, pnj] of tires.entries()) if (i) expect(pnj, `tirage ${i}`).not.toEqual(tires[i - 1]);
    expect(suite()).toEqual(tires);
  });

  it('un tirage que l’édition refuse se passe ; une entité que la scène refuse toujours se dit, et rien ne s’écrit', () => {
    const careers = LIVRE['careers.json']!.map((c) => (c.id === SANS_JUMELLE ? { ...c, gatedByRule: { id: 'carrieres-crb' as const } } : c));
    let s = surLEntite({}, catalogueAvec({ ...LIVRE, 'careers.json': careers }));
    for (let i = 0; i < 8; i++) { s = jouer(s, TIRER); expect(choisie(s).carrieres).toHaveProperty(CARRIERE); }
    const fautive = surLEntite({ objetsLibres: [{ text: 'clous', count: { roll: { n: 1, sides: 6 } } }] as never });
    expect(refusDe(fautive, TIRER)).toMatchObject({ categorie: 'regle', message: expect.stringContaining('tirage') });
    expect(editer(fautive, TIRER)).toBe(fautive);
  });
});

describe('relancer, figer', () => {
  it('chaque étape se lit à sa rangée tirée ; la relancer change sa rangée et garde les autres dés', () => {
    const s = surLEntite({ tirage: tirage() });
    expect(elements(s)).toEqual([
      ...TIRABLES,
      `tirage/etape/espece = Espèce : ${ESPECE}`, 'tirage/etape/espece/relancer',
      `tirage/etape/carriere = Carrière : ${CARRIERE}`, 'tirage/etape/carriere/relancer',
      'tirage/etape/lieu = Lieu : Rangée 0', 'tirage/etape/lieu/relancer',
      'tirage/figer',
    ]);
    const relance = jouer(s, relancer('espece'));
    expect(choisie(relance)).toMatchObject({ tirage: tirage({ ...DES, espece: 2 }), appearance: { species: AUTRE_ESPECE }, carrieres: { [SANS_JUMELLE]: 1 } });
    const lieux = [1, 2].reduce<SessionDEdition[]>((suite) => [...suite, jouer(suite[suite.length - 1], relancer('lieu'))], [s]).map((x) => choisie(x).appearance?.sex);
    expect(lieux).toEqual([undefined, 'F', 'M']);
  });

  it('relancer une étape passe par chacune de ses rangées', () => {
    let s = surLEntite({ creature: { id: 'humain' } });
    s = jouer(s, { geste: 'tirer', generateur: 'pnj-de-l-empire' as never });
    const niveaux = new Set<number>();
    for (let i = 0; i < 6; i++) { s = jouer(s, relancer('niveau')); niveaux.add(Object.values(choisie(s).carrieres!)[0]); }
    expect([...niveaux].sort()).toEqual([1, 2, 3, 4]);
  });

  it('figer retire le tirage et garde le PNJ ; chaque geste s’annule d’un cran et se rétablit', () => {
    const depart = surLEntite({});
    const tire = jouer(depart, TIRER);
    const relance = jouer(tire, relancer('lieu'));
    const fige = jouer(relance, FIGER);
    const { tirage: _, ...pnj } = choisie(relance);
    expect(choisie(fige)).toStrictEqual(pnj);
    expect(elements(fige)).toEqual(TIRABLES);
    const etats = [fige, relance, tire, depart].map((s) => sceneEditee(s).entities);
    const annules = [1, 2, 3].reduce<SessionDEdition[]>((suite) => [...suite, jouer(suite[suite.length - 1], { geste: 'annuler' })], [fige]);
    expect(annules.map((s) => sceneEditee(s).entities)).toEqual(etats);
    const retablis = [1, 2, 3].reduce<SessionDEdition[]>((suite) => [...suite, jouer(suite[suite.length - 1], { geste: 'retablir' })], [annules[3]]);
    expect(retablis.map((s) => sceneEditee(s).entities)).toEqual([...etats].reverse());
  });
});

describe('ce qui ne s’offre pas', () => {
  it.each<[string, Partial<SceneEntity>, GesteDEdition]>([
    ['tirer un décor', { kind: 'prop', creature: undefined, prop: { id: 'brasero' } } as never, TIRER],
    ['tirer d’un générateur d’une autre sortie', {}, { geste: 'tirer', generateur: AFFAIRE.id }],
    ['tirer d’un générateur absent', {}, { geste: 'tirer', generateur: 'absent' }],
    ['relancer sans tirage', {}, relancer('lieu')],
    ['relancer une étape inconnue', { tirage: tirage() }, relancer('absente')],
  ])('%s se refuse, et la session reste telle quelle', (_cas, ent, geste) => {
    const s = surLEntite(ent);
    expect(refusDe(s, geste)).toMatchObject({ categorie: 'validation' });
    expect(refusDuTirage(s, geste as typeof TIRER)).toBe('nonOffert');
    expect(editer(s, geste)).toBe(s);
  });

  it.each<[string, Record<string, unknown>]>([
    ['d’un générateur disparu du catalogue', { generateur: { id: 'disparu' }, des: DES }],
    ['à qui manque le dé d’une étape', tirage({ espece: 1, lieu: 1 })],
  ])('un tirage %s n’offre que tirer et figer', (_cas, orphelin) => {
    const s = surLEntite({ tirage: orphelin as never });
    expect(elements(s)).toEqual([...TIRABLES, 'tirage/figer']);
    expect(choisie(jouer(s, FIGER))).not.toHaveProperty('tirage');
    expect(choisie(jouer(s, TIRER)).tirage?.generateur).toEqual({ id: PNJ.id });
  });
});

describe('imposer des étapes', () => {
  it('le formulaire offre la rangée de chaque étape à table fixe, au hasard à défaut ; ce qu’il impose est écrit, le reste se tire', () => {
    const s = surLEntite({});
    const formulaire = zonesDeLEditeur(s)['editeur.inspecteur'].find((e): e is Formulaire => e.id === `tirage/imposer/${PNJ.id}`)!;
    expect(formulaire.champs).toEqual([
      expect.objectContaining({ type: 'fixe', valeur: PNJ.id }),
      expect.objectContaining({ type: 'saisieObjet', nom: 'des', champs: [
        expect.objectContaining({ nom: 'espece', valeurs: [['Au hasard', null], [ESPECE, 1], [AUTRE_ESPECE, 2]].map(([libelle, valeur], i) => ({ libelle, valeur, presse: i === 0, refus: null })) }),
        expect.objectContaining({ nom: 'lieu', valeurs: [['Au hasard', null], ['Rangée 0', 1], ['Rangée 1', 3]].map(([libelle, valeur], i) => ({ libelle, valeur, presse: i === 0, refus: null })) }),
      ] }),
    ]);
    const lieux = new Set<number>();
    let suite = s;
    for (let i = 0; i < 12; i++) {
      suite = jouerDansLEdition(suite, { type: 'tirer', args: [PNJ.id, { espece: 2, lieu: null }] });
      expect(choisie(suite)).toMatchObject({ appearance: { species: AUTRE_ESPECE }, tirage: { des: { espece: 2 } } });
      lieux.add(choisie(suite).tirage!.des.lieu);
    }
    expect(lieux.size).toBeGreaterThan(1);
  });

  it.each<[string, unknown[]]>([
    ['une étape inconnue', [PNJ.id, { absente: 1 }]],
    ['une étape à table choisie', [PNJ.id, { carriere: 1 }]],
    ['un dé hors de la table', [PNJ.id, { lieu: 9 }]],
    ['un générateur d’une autre sortie', [TAVERNE.id, { situation: 1 }]],
  ])('%s se refuse au formulaire', (_cas, args) => {
    expect(refusDuJeu(surLEntite({}), { type: 'tirer', args })).toMatchObject({ categorie: 'validation' });
  });

  it.each<[string, Record<string, number>, string]>([
    ['une étape inconnue', { absente: 1 }, 'n’a pas d’étape « absente »'],
    ['un dé au-dessus de la table', { lieu: 5 }, 'dé 5 hors de sa table (1 à 4)'],
    ['un dé au-dessous de la table', { lieu: 0 }, 'dé 0 hors de sa table (1 à 4)'],
  ])('%s se refuse au geste, dit à l’auteur', (_cas, des, regle) => {
    const s = surLEntite({});
    const geste = { ...TIRER, des };
    expect(refusDuTirage(s, geste)).toEqual({ regle: expect.stringContaining(regle) });
    expect(editer(s, geste)).toBe(s);
  });
});

describe('l’établissement d’un lieu', () => {
  const ICI = idDEtablissementSchema.parse('ici');
  const LA = idDEtablissementSchema.parse('la');
  const SOUS = `lieu/etablissement/${ICI}/tirage`;
  const LIEU = idDeLieuSchema.parse('bourg');
  /** Les dés d'une taverne de ville, de rang bronze, sans second plat. */
  const SANS_SECOND = { situation: 1, rang: 1, nom: 1, cuisine: 1, plat: 1, lit: 1 };
  const AVEC_SECOND = { ...SANS_SECOND, plat: 3, second: 1 };
  const auTirage = (des: Record<string, number>) => ({ tirage: { generateur: { id: TAVERNE.id }, des } });
  const surElle = <G extends object>(geste: G) => ({ ...geste, etablissement: ICI });
  const TIRER_ICI = surElle({ geste: 'tirer', generateur: TAVERNE.id } as const);

  /** La session d'un lieu à deux établissements, l'auberge `ICI` portant `porte` et l'échoppe `LA`, le lieu sélectionné. */
  function surLeLieu(porte: Omit<Partial<PlaceService>, 'when' | 'refus'> = {}): SessionDEdition {
    const services = [{ id: ICI, kind: { id: AUBERGE }, ...porte }, { id: LA, kind: { id: ECHOPPE } }];
    const worldMap = { id: 'carte', label: 'Carte', routes: [], places: [{ id: LIEU, label: 'Bourg', pos: { x: 50, y: 50 }, scene: { id: 'atelier' }, services }] };
    return editer(
      editer(ouvrirLEdition({ scenes: [emptyScene('atelier', 8, 8)], narratif: emptyNarratif(), worldMap } as unknown as Parameters<typeof ouvrirLEdition>[0], { duDepot: false }, CAT), { geste: 'document', document: 'carte' }),
      { geste: 'selectionner', porteur: { sorte: 'lieu', id: LIEU } },
    );
  }
  const services = (s: SessionDEdition): PlaceService[] => projetEdite(s).worldMap!.places[0].services!;
  const ici = (s: SessionDEdition): PlaceService => services(s)[0];

  it('ne s’offrent que les générateurs de sa sorte ; tirer réécrit son nom, son repos et ses offres d’un cran, et garde le reste', () => {
    const gardes = { scene: { id: 'atelier' }, bienDeHeros: true } as const;
    const s = surLeLieu({ ...gardes, label: 'Ancien nom', rest: { qualiteDuRepos: 'grande' } });
    expect(elements(s, SOUS)).toEqual([`${SOUS}/tirer/${TAVERNE.id}`, `${SOUS}/imposer/${TAVERNE.id}`]);
    expect(elements(s, `lieu/etablissement/${LA}/tirage`)).toEqual([`lieu/etablissement/${LA}/tirage/tirer/${BOUTIQUE.id}`, `lieu/etablissement/${LA}/tirage/imposer/${BOUTIQUE.id}`]);
    const tire = jouer(s, TIRER_ICI);
    expect(ici(tire)).toMatchObject({ id: ICI, kind: { id: AUBERGE }, ...gardes, label: expect.stringMatching(/^Rangée [01]$/), rest: { qualiteDuRepos: expect.stringMatching(/^(pietre|normale)$/) }, tirage: { generateur: { id: TAVERNE.id } } });
    expect(services(tire)[1]).toEqual(services(s)[1]);
    expect(tire.historique.passe).toHaveLength(s.historique.passe.length + 1);
  });

  it('chaque rangée tirée se lit, une étape écartée exceptée ; relancer une étape garde les autres dés', () => {
    const lus = (s: SessionDEdition) => elements(s, `${SOUS}/etape`).filter((e) => !e.endsWith('/relancer')).map((e) => e.slice(`${SOUS}/etape/`.length));
    const s = surLeLieu(auTirage(SANS_SECOND));
    expect(lus(s)).toEqual(['situation = Situation', 'rang = Rang', 'nom = Nom', 'cuisine = Cuisine', 'plat = Plat', 'lit = Lit'].map((e) => `${e} : Rangée 0`));
    expect(lus(surLeLieu(auTirage(AVEC_SECOND)))).toContain('second = Second plat : Rangée 0');
    expect(elements(surLeLieu(auTirage({ ...SANS_SECOND, plat: 3 })), SOUS), 'une étape tirée sans dé').toEqual([`${SOUS}/tirer/${TAVERNE.id}`, `${SOUS}/imposer/${TAVERNE.id}`, `${SOUS}/figer`]);
    const relance = jouer(s, surElle(relancer('nom')));
    expect(ici(relance)).toMatchObject({ label: 'Rangée 1', ...auTirage({ ...SANS_SECOND, nom: expect.any(Number) as never }) });
    expect(refusDe(s, surElle(relancer('second')))).toMatchObject({ categorie: 'validation' });
    expect(refusDuTirage(s, surElle(relancer('second')))).toBe('nonOffert');
  });

  it('les étapes parties d’un établissement tiré s’écrivent et se retirent à l’inspecteur', () => {
    const PARTIES = 'valeur/services/0/tirage/parties';
    const presser = (s: SessionDEdition, id: string) => {
      const bouton = zonesDeLEditeur(s)['editeur.inspecteur'].find((e) => e.id === id);
      return bouton?.type === 'bouton' ? jouerDansLEdition(s, bouton.jeu) : undefined;
    };
    const s = surLeLieu(auTirage(SANS_SECOND));
    expect(presser(surLeLieu(), `${PARTIES}/ajouter`), 'sans tirage').toBeUndefined();
    const ecrite = jouerDansLEdition(presser(s, `${PARTIES}/ajouter`)!, { type: 'valeur', args: [{ sorte: 'lieu', id: LIEU }, ['services', 0, 'tirage', 'parties', 0], 'plat'] });
    expect(ici(ecrite).tirage).toEqual({ ...auTirage(SANS_SECOND).tirage, parties: ['plat'] });
    expect(ici(presser(ecrite, `${PARTIES}/0/retirer`)!).tirage).toEqual(auTirage(SANS_SECOND).tirage);
  });

  it('la situation imposée est écrite, le reste se tire ; une étape facultative imposée se joue', () => {
    let s = surLeLieu();
    const noms = new Set<string>();
    for (let i = 0; i < 12; i++) {
      s = jouerDansLEdition(s, { type: 'tirer', args: [ICI, TAVERNE.id, { situation: 3, second: 1 }] });
      expect(ici(s).tirage?.des).toMatchObject({ situation: 3, second: 1 });
      expect(ici(s).offres?.map((o) => o.id)).toEqual(expect.arrayContaining(['ragot', 'tourte']));
      noms.add(ici(s).label!);
    }
    expect(noms.size).toBe(2);
    expect(refusDuTirage(s, { ...TIRER_ICI, des: { plat: 1, second: 1 } })).toEqual({ regle: expect.stringContaining('Second plat') });
  });

  it('figer ôte le tirage et garde l’établissement ; chaque geste s’annule d’un cran et se rétablit', () => {
    const depart = surLeLieu();
    const tire = jouer(depart, TIRER_ICI);
    const relance = jouer(tire, surElle(relancer('nom')));
    const fige = jouer(relance, surElle(FIGER));
    const { tirage: _, ...reste } = ici(relance);
    expect(ici(fige)).toStrictEqual(reste);
    const suite = (s: SessionDEdition, geste: 'annuler' | 'retablir') => [1, 2, 3].reduce<SessionDEdition[]>((x) => [...x, jouer(x[x.length - 1], { geste })], [s]);
    const annules = suite(fige, 'annuler');
    expect(annules.map(services)).toEqual([fige, relance, tire, depart].map(services));
    expect(suite(annules[3], 'retablir').map(services)).toEqual([depart, tire, relance, fige].map(services));
  });

  it.each<[string, GesteDEdition]>([
    ['un générateur d’une autre sorte', { ...TIRER_ICI, generateur: BOUTIQUE.id }],
    ['un générateur de PNJ', { ...TIRER_ICI, generateur: PNJ.id }],
    ['un établissement absent', { ...TIRER_ICI, etablissement: 'absent' }],
    ['le personnage, aucun n’étant sélectionné', TIRER],
  ])('%s se refuse, et la session reste telle quelle', (_cas, geste) => {
    const s = surLeLieu();
    expect(refusDe(s, geste)).toMatchObject({ categorie: 'validation' });
    expect(refusDuTirage(s, geste as typeof TIRER)).toBe('nonOffert');
    expect(editer(s, geste)).toBe(s);
  });
});
