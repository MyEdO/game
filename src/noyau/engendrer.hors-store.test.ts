/**
 * LE GÉNÉRATEUR JOUÉ EN PARTIE (Effet `engendrer`, `noyau/engendrer.ts`) : ses étapes à la porte des jets, le personnage
 * réécrit ou l'affaire posée, la suite du Flow, la sauvegarde, et ses refus. MyEdO/game#7489
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { EFFECT_HANDLERS } from './effets/effets';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { entreeDeDonnee } from '../engine/journal';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { dataLabel } from '../data/schemas/dataLabel';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { effectSchema, type Effect } from '../data/schemas/defs-scenes/effets';
import {
  AFFAIRE,
  AUBERGE,
  BOUTIQUE,
  LIVRE_DU_GENERATEUR,
  PNJ,
  SANS_JUMELLE,
  AUTRE_ESPECE,
  AUTRE_PROFIL,
  TAVERNE,
} from '../data/schemas/defs/regles/generateurDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { resumeSuspendedCascade } from './piloteDeCascade';
import { applyEffects } from './effets/effets';
import { garderLesFichesDesPnj, hebergerLePnjGarde } from './combatPlacement';
import { refusDEngendrer } from './engendrer';
import { objectifsDeLOffre } from './lieuFlow';
import { lieuEnVue } from './lieuEnVue';
import type { PlaceService, WorldMap } from './worldMap';
import { flowFromEffects } from './monde/flow';
import { type Scene, type SceneEntity } from './monde/scene';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { scenario } from '../scenes/test-scenarios/pnj-tire-par-generateur';
import { emptyScene } from './monde/sceneNeuve';

const PROSE_DE_LA_CUISINE = 'Un cuisinier pressé.';
const TABLES = LIVRE_DU_GENERATEUR['tables.json']!.map((table) => (table.id === 'cuisine' ? { ...table, entries: table.entries.map((r) => ({ ...r, desc: PROSE_DE_LA_CUISINE })) } : table));
const CAT = catalogueAvec({ ...LIVRE_DU_GENERATEUR, 'tables.json': TABLES, 'generateurs.json': [AFFAIRE, PNJ, TAVERNE] });
const SUITE = 'La suite du dialogue.';
const VOYAGEUR: SceneEntity = { id: 'voyageur', kind: 'personnage', pos: { x: 4, y: 2 }, creature: { id: 'humain' }, dialogueId: { id: 'dlg' } };
const TIRER_LE_PNJ = { type: 'engendrer', generateur: { id: PNJ.id }, entityId: { id: 'voyageur' } } as const satisfies Effect;
const TIRER_LA_TAVERNE = { type: 'engendrer', generateur: { id: TAVERNE.id } } as const satisfies Effect;
const TIRER_L_AFFAIRE = { type: 'engendrer', generateur: { id: AFFAIRE.id } } as const satisfies Effect;
/** Les dés des étapes de `PNJ` : la seconde espèce, sa carrière, la forêt (Niveau 4, femme). */
const DES_DU_PNJ = { espece: 2, carriere: 3, lieu: 3 };
const TIRE = { creature: { id: AUTRE_PROFIL }, appearance: { species: AUTRE_ESPECE, sex: 'F' }, carrieres: { [SANS_JUMELLE]: 4 }, tirage: { generateur: { id: PNJ.id }, des: DES_DU_PNJ } };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
const s = () => banc.getState();
const voyageur = () => s().scene!.entities.find((e) => e.id === 'voyageur');
const narrations = (texte: string) => s().journal.filter((e) => e.sorte === 'narration' && e.texte === texte).length;
const suites = () => narrations(SUITE);
const poser = (des: Readonly<Record<string, number>>): PoseDe => (etape) => des[etape.meta?.opsDeCle as string];
const cles = (etapes: ReturnType<typeof draineEtapes>) => etapes.map((e) => e.meta?.opsDeCle);

function scene(id: string, effet: Effect): Scene {
  const sc = emptyScene(id, 8, 6, CAT);
  sc.entities = [{ id: 'depart', kind: 'heroStart', pos: { x: 2, y: 2 } }, VOYAGEUR, { id: 'brigand', kind: 'personnage', pos: { x: 6, y: 4 }, creature: { id: 'humain' } }];
  sc.encounters = [{ id: 'embuscade', members: [{ entityId: { id: 'brigand' } }] }];
  sc.dialogues = [{ id: 'dlg', start: { id: 'n' }, nodes: [{ id: 'n', desc: '.', choix: [{ id: 'tirer', label: 'Tirer', flow: flowFromEffects([effet, { type: 'journal', desc: SUITE }]) }] }] }];
  return sc;
}

/** La partie de deux scènes, le dialogue du voyageur ouvert sur l'Effet `effet`. */
function partie(effet: Effect, worldMap: WorldMap | null = null): void {
  banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 })] });
  s().chargerLeProjet({ scenes: [scene('relais', effet)], entryId: 'relais', worldMap, projet: null });
}
function demander(): void {
  applyEffects(banc.getState, banc.setState, [{ type: 'startDialogue', dialogue: voyageur()!.dialogueId!, speakerId: { id: 'voyageur' } }]);
  s().fenetreChoisir('dialogue', 'reponse', 'tirer');
}
function relire(): void {
  chargerSurLeBanc(banc, sauverLeBanc(banc));
  banc.recomposer(CAT);
}

describe('la sortie « PNJ »', () => {
  it('chaque étape s’ouvre à la validation de la précédente, son dé posé se lit, et l’entité est réécrite', () => {
    partie(TIRER_LE_PNJ);
    demander();
    expect(s().pendingCascade!.participants.map((e) => e.meta?.opsDeCle), 'une seule étape ouverte').toEqual(['espece']);
    expect(cles(draineEtapes(banc.getState, 20, poser(DES_DU_PNJ)))).toEqual(['espece', 'carriere', 'lieu']);
    expect(voyageur()).toMatchObject({ ...TIRE, dialogueId: { id: 'dlg' }, pos: { x: 4, y: 2 } });
    expect(s().journal.flatMap((e) => (e.sorte === 'donnee' ? [e] : [])), 'chaque rangée dite une fois').toEqual([
      expect.objectContaining(entreeDeDonnee({ category: 'especes', id: AUTRE_ESPECE }, { nature: 'rangeeCommune', jet: 2, libelle: dataLabel(AUTRE_ESPECE) })),
      expect.anything(), expect.anything(),
    ]);
  });

  it('la suite du Flow attend la dernière étape et se joue une seule fois', () => {
    partie(TIRER_LE_PNJ);
    demander();
    for (const etape of ['espece', 'carriere', 'lieu']) {
      expect([s().pendingCascade!.participants.slice(-1)[0].meta?.opsDeCle, suites()]).toEqual([etape, 0]);
      avanceEtapeCascade(banc.getState, poser(DES_DU_PNJ));
    }
    draineEtapes(banc.getState);
    expect(suites()).toBe(1);
  });

  it('sauvegardé au milieu, le tirage reprend à son étape sur ses dés tombés', () => {
    partie(TIRER_LE_PNJ);
    demander();
    avanceEtapeCascade(banc.getState, poser(DES_DU_PNJ));
    relire();
    expect(cles(draineEtapes(banc.getState, 20, poser(DES_DU_PNJ)))).toEqual(['carriere', 'lieu']);
    expect([suites(), voyageur()]).toEqual([1, expect.objectContaining(TIRE)]);
  });

  it('la fiche gardée du personnage s’oublie, celle d’un autre reste', () => {
    partie(TIRER_LE_PNJ);
    const fiches = ['voyageur', 'brigand'].map((id) => structuredClone(ficheDuPnjDeScene(s(), id, null)!));
    garderLesFichesDesPnj(banc.getState, banc.setState, fiches);
    expect(s().fichesDesPnj.map((g) => g.fiche.id)).toEqual(['voyageur', 'brigand']);
    demander();
    draineEtapes(banc.getState, 20, poser(DES_DU_PNJ));
    expect(s().fichesDesPnj.map((g) => g.fiche.id)).toEqual(['brigand']);
  });
});

describe('les dés de la fiche du personnage tiré (#7589)', () => {
  it.each([[true, 'naissance'], [false, undefined]] as const)('dés fixés à %s : ils tombent à sa réécriture', (fixes, attendue) => {
    banc = ouvrirLeBanc({ catalogue: CAT, desFixes: fixes });
    partie({ ...TIRER_LE_PNJ, des: DES_DU_PNJ });
    while (s().pendingCascade) avanceEtapeCascade(banc.getState);
    applyEffects(banc.getState, banc.setState, [{ ...TIRER_LE_PNJ, des: DES_DU_PNJ }]);
    expect(voyageur()).toMatchObject(TIRE);
    expect(s().pendingCascade?.participants[0].kind).toBe(attendue);
  });
});

describe('le personnage qui ne se réécrit pas', () => {
  const CAS = [
    ['en bataille', { motif: 'batailleEnCours' }, () => {
      s().lancerLeCombat('embuscade', undefined, { noSurprise: true });
      resumeSuspendedCascade(banc.getState, banc.setState);
    }],
    ['hébergé', { motif: 'jetFerme', fermeture: 'etapesDues' }, () => void hebergerLePnjGarde(banc.getState, banc.setState, 'relais', ficheDuPnjDeScene(s(), 'voyageur', null)!)],
    ['absent', { motif: 'entiteAbsente', id: 'voyageur' }, () => applyEffects(banc.getState, banc.setState, [{ type: 'moveEntity', id: { id: 'voyageur' }, remove: true }])],
  ] as const;

  it.each(CAS)('%s : refusé à l’ouverture, sans étape', (_cas, motif, empecher) => {
    partie(TIRER_LE_PNJ);
    empecher();
    expect(refusDEngendrer(s(), TIRER_LE_PNJ)).toEqual(motif);
    const debut = s().journal.length + (s().battle?.log.length ?? 0);
    applyEffects(banc.getState, banc.setState, [TIRER_LE_PNJ]);
    expect(s().pendingCascade?.participants.some((e) => e.kind === 'etapeDuTirage') ?? false).toBe(false);
    expect(s().journal.length + (s().battle?.log.length ?? 0), 'le refus se dit').toBe(debut + 1);
  });

  it.each(CAS)('%s à la dernière étape : rien n’est réécrit et la perte se dit', (_cas, _motif, empecher) => {
    partie(TIRER_LE_PNJ);
    demander();
    for (let i = 0; i < 2; i++) avanceEtapeCascade(banc.getState, poser(DES_DU_PNJ));
    empecher();
    const avant = voyageur();
    avanceEtapeCascade(banc.getState, poser(DES_DU_PNJ));
    expect(voyageur()).toEqual(avant);
    expect(avant?.tirage).toBeUndefined();
    const dites = [...s().journal, ...(s().battle?.log ?? []).map((l) => l.entree)];
    expect(dites.filter((e) => e.sorte === 'consequencePerdue')).toHaveLength(1);
  });

  it('une sortie « affaire » ne nomme personne : rien ne la refuse', () => {
    partie(TIRER_L_AFFAIRE);
    expect(refusDEngendrer(s(), TIRER_L_AFFAIRE)).toBeNull();
  });
});

describe('la sortie « affaire »', () => {
  const DES = { lieu: 3, endroit: 1, ecart: 1, temoin: 4 };

  it('ses quatre étapes se tirent selon la première, puis l’affaire se pose en objectif, survit à la save, et se solde', () => {
    partie(TIRER_L_AFFAIRE);
    demander();
    const etapes = draineEtapes(banc.getState, 20, poser(DES));
    expect(cles(etapes)).toEqual(['lieu', 'endroit', 'ecart', 'temoin']);
    expect(etapes.map((e) => [e.table!.tableId, e.table!.mod ?? 0])).toEqual([
      ['lieu-de-fixture', 0], ['foret-de-fixture', 0], ['ecart-de-fixture', 4], ['ville-de-fixture', 0],
    ]);
    const affaire = {
      id: AFFAIRE.id, titre: AFFAIRE.label, tirage: { generateur: { id: AFFAIRE.id }, des: DES },
      texte: 'Lieu : Rangée 1. Endroit : Rangée 0. Écart : Rangée 2. Témoin : Rangée 1.',
    };
    expect(s().objectives).toEqual([affaire]);
    expect(suites()).toBe(1);
    relire();
    expect(s().objectives).toEqual([affaire]);
    applyEffects(banc.getState, banc.setState, [{ type: 'clearObjective', id: AFFAIRE.id }]);
    expect([s().objectives, s().objectifsSoldes.map((o) => o.id)]).toEqual([[], [AFFAIRE.id]]);
  });

  it('l’offre dont le Flow la pose est un contrat, comme par `setObjective` ; un PNJ ou un établissement tiré n’en est pas un', () => {
    const poses = (e: Effect) => [...objectifsDeLOffre({ flow: flowFromEffects([e]) }, CAT)];
    expect([TIRER_L_AFFAIRE, TIRER_LE_PNJ, TIRER_LA_TAVERNE].map(poses)).toEqual([[AFFAIRE.id], [], []]);
  });

  it('une save dont l’affaire porte un dé sans face est refusée', () => {
    partie(TIRER_L_AFFAIRE);
    demander();
    draineEtapes(banc.getState, 20, poser(DES));
    const save = JSON.parse(sauverLeBanc(banc)) as { data: { objectives: { tirage: { des: Record<string, number> } }[] } };
    save.data.objectives[0].tirage.des.lieu = 0;
    expect(() => chargerSurLeBanc(banc, JSON.stringify(save))).toThrow('save refusée');
  });
});

describe('le chargement', () => {
  const fautes = (e: unknown) => parserSousCatalogue(effectSchema, e, CAT).error?.issues.map((i) => i.path.join('.')) ?? [];

  it('« entityId » est exigé d’une sortie « PNJ » et refusé d’une autre', () => {
    expect([TIRER_LE_PNJ, TIRER_L_AFFAIRE].map(fautes)).toEqual([[], []]);
    expect(fautes({ type: 'engendrer', generateur: { id: PNJ.id } })).toEqual(['entityId']);
    expect(fautes({ ...TIRER_L_AFFAIRE, entityId: { id: 'voyageur' } })).toEqual(['entityId']);
    expect(fautes({ ...TIRER_LA_TAVERNE, entityId: { id: 'voyageur' } })).toEqual(['entityId']);
  });

  it('« lieu » n’est admis que d’une sortie « établissement »', () => {
    const lieu = { lieu: { id: 'bourg' } };
    expect([TIRER_LA_TAVERNE, TIRER_LE_PNJ, TIRER_L_AFFAIRE].map((e) => fautes({ ...e, lieu }))).toEqual([[], ['lieu'], ['lieu']]);
  });

  it('un dé imposé est celui d’une étape du générateur, dans l’étendue de sa table, « selon » et carrières compris', () => {
    const imposer = (e: Effect, des: Readonly<Record<string, number>>) => fautes({ ...e, des });
    expect(imposer(TIRER_LA_TAVERNE, { situation: 4, rang: 4, second: 1 })).toEqual([]);
    expect(imposer(TIRER_LA_TAVERNE, { situation: 5, rang: 5, inconnue: 1 })).toEqual(['des.situation', 'des.rang', 'des.inconnue']);
    expect([imposer(TIRER_LE_PNJ, { espece: 2, carriere: 4 }), imposer(TIRER_LE_PNJ, { espece: 3, carriere: 5 })]).toEqual([[], ['des.espece', 'des.carriere']]);
  });

  it('un Effet neuf, au premier générateur du catalogue, ouvre le champ « entityId » d’une sortie « PNJ »', () => {
    const [premier] = CAT['generateurs.json'];
    expect(premier.sortie.genre).toBe('pnj');
    expect(EFFECT_HANDLERS['engendrer'].make(CAT)).toEqual({ type: 'engendrer', generateur: { id: premier.id }, entityId: { id: '' } });
  });

  it('un Effet neuf reste valide quand le premier générateur rend une affaire ou un établissement', () => {
    for (const gen of [AFFAIRE, TAVERNE]) {
      const neuf = EFFECT_HANDLERS['engendrer'].make(catalogueDeTest({ ...LIVRE_DU_GENERATEUR, 'generateurs.json': [gen] }));
      expect([neuf, fautes(neuf)]).toEqual([{ type: 'engendrer', generateur: { id: gen.id } }, []]);
    }
  });
});

describe('la sortie « établissement »', () => {
  const BOURG = lieuDeTest('bourg');
  const ENSEIGNE = etablissementDeTest('enseigne');
  /** La ville, le bronze, le cerf, la cuisine complète, le ragoût, le lit commun ; aucun second plat. */
  const DES = { situation: 1, rang: 1, nom: 3, cuisine: 1, plat: 1, lit: 3 };
  const AVEC_SECOND = { ...DES, plat: 3, second: 1 };
  const DE_L_AUTEUR: PlaceService = { id: ENSEIGNE, kind: { id: AUBERGE }, label: 'Ancien nom', scene: { id: 'relais' }, rest: { qualiteDuRepos: 'grande' } };
  const REECRIRE = { ...TIRER_LA_TAVERNE, lieu: { lieu: { id: BOURG }, etablissement: { id: ENSEIGNE } } } as const satisfies Effect;
  const ETABLISSEMENT = (des: Readonly<Record<string, number>>) => ({
    kind: { id: AUBERGE }, label: 'Rangée 1', rest: { qualiteDuRepos: 'pietre', couchages: [expect.objectContaining({ id: 'commune', price: { brass: 10 } })] },
    offres: [expect.objectContaining({ id: 'ragout' })], tirage: { generateur: { id: TAVERNE.id }, des },
  });

  const carte = (services: PlaceService[] = [DE_L_AUTEUR]): WorldMap => ({
    id: 'carte', label: 'Carte', routes: [], places: [{ id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'relais' }, services }],
  });
  const services = () => s().worldMap!.places[0].services!;
  const neuf = () => services().find((sv) => sv.id !== ENSEIGNE)!;
  function tirer(des: Readonly<Record<string, number>>, effet: Effect = TIRER_LA_TAVERNE): (string | undefined)[] {
    partie(effet, carte());
    demander();
    return cles(draineEtapes(banc.getState, 20, poser(des))) as string[];
  }

  it('sans établissement désigné, un neuf s’ajoute au lieu du groupe ; l’étape que sa condition écarte n’a ni étape ni dé', () => {
    expect(tirer(DES)).toEqual(['situation', 'rang', 'nom', 'cuisine', 'plat', 'lit']);
    expect(services()).toEqual([DE_L_AUTEUR, { id: AUBERGE, ...ETABLISSEMENT(DES) }]);
    expect(suites()).toBe(1);
  });

  it('l’étape facultative que sa condition retient s’ouvre à son rang', () => {
    expect(tirer(AVEC_SECOND)).toEqual(['situation', 'rang', 'nom', 'cuisine', 'plat', 'second', 'lit']);
    expect(neuf()).toMatchObject({ offres: [{ id: 'ragout' }, { id: 'tourte' }], tirage: { des: AVEC_SECOND } });
  });

  it('celui de l’auteur est réécrit, ses autres champs gardés', () => {
    tirer(DES, REECRIRE);
    expect(services()).toEqual([{ id: ENSEIGNE, scene: { id: 'relais' }, ...ETABLISSEMENT(DES) }]);
  });

  it('un dé imposé s’écrit sans ouvrir son étape, celui d’une étape écartée ne s’écrit pas', () => {
    expect(tirer(DES, { ...REECRIRE, des: { situation: 1, nom: 3, second: 3 } })).toEqual(['rang', 'cuisine', 'plat', 'lit']);
    expect(services()[0].tirage?.des).toEqual(DES);
    expect(tirer({}, { ...REECRIRE, des: DES }), 'tous imposés : aucune étape').toEqual([]);
    expect([services()[0].tirage?.des, suites()]).toEqual([DES, 1]);
  });

  it('sauvegardé au milieu, le tirage reprend à son étape sur ses dés tombés et imposés', () => {
    partie({ ...TIRER_LA_TAVERNE, des: { situation: 1 } }, carte());
    demander();
    avanceEtapeCascade(banc.getState, poser(DES));
    relire();
    expect(cles(draineEtapes(banc.getState, 20, poser(DES)))).toEqual(['nom', 'cuisine', 'plat', 'lit']);
    expect([suites(), neuf()]).toEqual([1, { id: AUBERGE, ...ETABLISSEMENT(DES) }]);
    relire();
    expect(neuf()).toEqual({ id: AUBERGE, ...ETABLISSEMENT(DES) });
  });

  it.each([
    ['le générateur a disparu', (t: { generateur: { id: string }; des: Record<string, number> }) => { t.generateur.id = 'generateur-disparu'; }],
    ['un dé est sans face', (t: { generateur: { id: string }; des: Record<string, number> }) => { t.des.nom = 0; }],
  ])('une save dont %s est refusée', (_cas, abimer) => {
    tirer(DES);
    const save = JSON.parse(sauverLeBanc(banc)) as { data: { worldMap: { places: { services: { tirage: Parameters<typeof abimer>[0] }[] }[] } } };
    abimer(save.data.worldMap.places[0].services[1].tirage);
    expect(() => chargerSurLeBanc(banc, JSON.stringify(save))).toThrow('save refusée');
  });

  it('refusé et dit : hors de tout lieu, au nœud absent, à l’établissement d’une autre sorte', () => {
    const refuse = (effet: Effect & { type: 'engendrer' }, worldMap: WorldMap | null) => {
      partie(TIRER_L_AFFAIRE, worldMap);
      const avant = [s().worldMap, s().journal.length] as const;
      const refus = refusDEngendrer(s(), effet);
      applyEffects(banc.getState, banc.setState, [effet]);
      expect([s().worldMap, s().journal.length, s().pendingCascade], 'le refus se dit, rien ne s’ouvre').toEqual([avant[0], avant[1] + 1, null]);
      return refus;
    };
    expect(refuse(TIRER_LA_TAVERNE, null)).toEqual({ motif: 'horsDesLieux' });
    expect(refuse(REECRIRE, carte([]))).toEqual({ motif: 'lieuInconnu', id: ENSEIGNE });
    expect(refuse(REECRIRE, carte([{ ...DE_L_AUTEUR, kind: BOUTIQUE.sortie.sorte }]))).toEqual({ motif: 'autreSorte', sorte: { id: AUBERGE } });
  });

  it('l’offre du neuf se prend à l’écran du lieu', () => {
    tirer({ ...DES, situation: 3, rang: 3 });
    s().ouvrirLeLieu();
    s().prendreLOffre(neuf().id, 'ragot');
    expect(s().pendingCascade?.participants.map((e) => e.kind)).toEqual(['rumeurDAuberge']);
  });

  it('l’écran du lieu montre les seules étapes vues, leur rangée et sa prose ; l’étape écartée et les autres se taisent', () => {
    const vues = (des: Readonly<Record<string, number>>) => {
      tirer(des);
      s().ouvrirLeLieu();
      return lieuEnVue(s())!.services.find((sv) => sv.id === neuf().id)!.vues;
    };
    const cuisine = { etape: 'cuisine', libelle: 'Cuisine', rangee: 'Rangée 0', texte: PROSE_DE_LA_CUISINE };
    expect(vues(DES)).toEqual([cuisine]);
    expect(vues(AVEC_SECOND)).toEqual([cuisine, { etape: 'second', libelle: 'Second plat', rangee: 'Rangée 0', texte: null }]);
  });
});

it('le scénario de test réécrit son voyageur, que la scène quittée et la save relue rendent, et la suite de son dialogue se dit', () => {
  banc = ouvrirLeBanc();
  const { party, scene: relais } = scenario.construire(idsDeTest, s().catalogue);
  const ailleurs = emptyScene('ailleurs', 6, 6);
  ailleurs.entities = [{ id: 'depart', kind: 'heroStart', pos: { x: 2, y: 2 } }];
  banc.setState({ party });
  s().chargerLeProjet({ scenes: [relais, ailleurs], entryId: relais.id, projet: null });
  draineEtapes(banc.getState);
  demander();
  draineEtapes(banc.getState);
  const tire = voyageur()!;
  expect(tire.tirage?.generateur.id).toBe('pnj-de-l-empire');
  expect(ficheDuPnjDeScene(s(), 'voyageur', null)!.creatureId, 'sa fiche se relit du profil tiré').toBe(tire.creature!.id);
  expect(narrations('Le voyageur ôte sa capuche.')).toBe(1);
  s().quitterLaScene('ailleurs');
  chargerSurLeBanc(banc, sauverLeBanc(banc));
  s().quitterLaScene(relais.id);
  expect(voyageur()).toEqual(tire);
});
