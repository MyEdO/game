/**
 * LE GÉNÉRATEUR JOUÉ EN PARTIE (Effet `engendrer`, `noyau/engendrer.ts`) : ses étapes à la porte des jets, le personnage
 * réécrit ou l'affaire posée, la suite du Flow, la sauvegarde, et ses refus. MyEdO/game#7489
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { entreeDeDonnee } from '../engine/journal';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { dataLabel } from '../data/schemas/dataLabel';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { effectSchema, type Effect } from '../data/schemas/defs-scenes/effets';
import { AFFAIRE, LIVRE_DU_GENERATEUR, PNJ, SANS_JUMELLE, AUTRE_ESPECE, AUTRE_PROFIL, TAVERNE } from '../data/schemas/defs/generateurDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, type PoseDe } from './cascade.testkit';
import { resumeSuspendedCascade } from './cascade';
import { applyEffects } from './combatEffects';
import { garderLesFichesDesPnj, hebergerLePnjGarde } from './combatPlacement';
import { refusDEngendrer } from './engendrer';
import { objectifsDeLOffre } from './lieuFlow';
import { flowFromEffects } from './monde/flow';
import { emptyScene, type Scene, type SceneEntity } from './monde/scene';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { newEffect } from './valeursNeuves';
import { scenario } from '../scenes/test-scenarios/pnj-tire-par-generateur';

const CAT = catalogueAvec({ ...LIVRE_DU_GENERATEUR, 'generateurs.json': [AFFAIRE, PNJ, TAVERNE] });
const SUITE = 'La suite du dialogue.';
const VOYAGEUR: SceneEntity = { id: 'voyageur', kind: 'personnage', pos: { x: 4, y: 2 }, creature: { id: 'humain' }, dialogueId: { id: 'dlg' } };
const TIRER_LE_PNJ = { type: 'engendrer', generateur: { id: PNJ.id }, entityId: { id: 'voyageur' } } as const satisfies Effect;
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
  sc.dialogues = [{ id: 'dlg', start: { id: 'n' }, nodes: [{ id: 'n', desc: '.', choices: [{ id: 'tirer', label: 'Tirer', flow: flowFromEffects([effet, { type: 'journal', desc: SUITE }]) }] }] }];
  return sc;
}

/** La partie de deux scènes, le dialogue du voyageur ouvert sur l'Effet `effet`. */
function partie(effet: Effect): void {
  banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 })] });
  s().chargerLeProjet({ scenes: [scene('relais', effet)], entryId: 'relais', projet: null });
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
    const fiches = ['voyageur', 'brigand'].map((id) => structuredClone(ficheDuPnjDeScene(s(), id)!));
    garderLesFichesDesPnj(banc.getState, banc.setState, fiches);
    expect(s().fichesDesPnj.map((g) => g.fiche.id)).toEqual(['voyageur', 'brigand']);
    demander();
    draineEtapes(banc.getState, 20, poser(DES_DU_PNJ));
    expect(s().fichesDesPnj.map((g) => g.fiche.id)).toEqual(['brigand']);
  });
});

describe('le personnage qui ne se réécrit pas', () => {
  const CAS = [
    ['en bataille', { motif: 'batailleEnCours' }, () => {
      s().lancerLeCombat('embuscade', undefined, { noSurprise: true });
      resumeSuspendedCascade(banc.getState, banc.setState);
    }],
    ['hébergé', { motif: 'jetFerme', fermeture: 'etapesDues' }, () => void hebergerLePnjGarde(banc.getState, banc.setState, 'relais', ficheDuPnjDeScene(s(), 'voyageur')!)],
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
      text: 'Lieu : Rangée 1. Endroit : Rangée 0. Écart : Rangée 2. Témoin : Rangée 1.',
    };
    expect(s().objectives).toEqual([affaire]);
    expect(suites()).toBe(1);
    relire();
    expect(s().objectives).toEqual([affaire]);
    applyEffects(banc.getState, banc.setState, [{ type: 'clearObjective', id: AFFAIRE.id }]);
    expect([s().objectives, s().objectifsSoldes.map((o) => o.id)]).toEqual([[], [AFFAIRE.id]]);
  });

  it('l’offre dont le Flow la pose est un contrat, comme par `setObjective` ; un PNJ tiré n’en est pas un', () => {
    const poses = (e: Effect) => [...objectifsDeLOffre({ flow: flowFromEffects([e]) })];
    expect([poses(TIRER_L_AFFAIRE), poses(TIRER_LE_PNJ)]).toEqual([[AFFAIRE.id], []]);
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
    expect(fautes({ type: 'engendrer', generateur: { id: TAVERNE.id } })).toEqual(['generateur']);
  });

  it('un Effet neuf, au premier générateur du catalogue, ouvre le champ « entityId » d’une sortie « PNJ »', () => {
    const [premier] = CAT['generateurs.json'];
    expect(premier.sortie.genre).toBe('pnj');
    expect(newEffect('engendrer', CAT)).toEqual({ type: 'engendrer', generateur: { id: premier.id }, entityId: { id: '' } });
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
  expect(ficheDuPnjDeScene(s(), 'voyageur')!.creatureId, 'sa fiche se relit du profil tiré').toBe(tire.creature!.id);
  expect(narrations('Le voyageur ôte sa capuche.')).toBe(1);
  s().quitterLaScene('ailleurs');
  chargerSurLeBanc(banc, sauverLeBanc(banc));
  s().quitterLaScene(relais.id);
  expect(voyageur()).toEqual(tire);
});
