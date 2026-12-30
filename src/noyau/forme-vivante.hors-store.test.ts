/**
 * `validerFormeVivante` (#2001, `data/schemas/validate.ts`) — la porte d'une forme VIVANTE valide le
 * schéma sur la forme disque (`versDisque`) et la complétude de la prose (`proseNonMaterialisee`) sur
 * le reçu, à ses trois sites : `parseProject`, `parseSceneDeProjet` et `validateScene`.
 */
import { describe, it, expect } from 'vitest';
import { parseProject, parseSceneDeProjet, projetVersDepot, ProjetRefuse } from './documentDeProjet';
import { emptyWorldMap } from './worldMap';
import { validateScene } from './validateScene';
import { type Scene } from './monde/scene';
import { flowFromEffects } from './monde/flow';
import { emptyNarratif } from './monde/campaignNarratif';
import type { DescRef } from '../data/schemas/grammaire/valeurs/prose';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { emptyScene } from './monde/sceneNeuve';

const DESC_REF = {
  book: 'ennemi-dans-l-ombre',
  ch: '01',
  parts: [{ kind: 'blocs', sec: 'le-proprietaire', secOcc: 2, b0: 0, b1: 0, sum: '38e48aee36c04e9f' }],
} satisfies DescRef;
const ADAPTE = { book: 'ennemi-dans-l-ombre', page: 14 };
const TEXTE = 'Le propriétaire essuie un gobelet.';
/** Un livre du catalogue SANS extraction (ni `abbr` ni `dir`), posé par la fixture. */
const NON_EXTRAIT = 'livre-de-fixture-non-extrait';
const CATALOGUE_NON_EXTRAIT = catalogueAvec({ 'books.json': [{ id: NON_EXTRAIT, type: 'books', label: 'Livre de fixture non extrait' }] as never });

/** Une scène dont l'unique nœud de dialogue et l'unique journal portent `prose`. */
function scene(noeud: Record<string, unknown>, journal: Record<string, unknown> = noeud): Scene {
  const sc = emptyScene('scene-test', 4, 4);
  sc.id = 's1';
  sc.label = 'Salle';
  sc.dialogues = [{ id: 'dlg', start: { id: 'n1' }, nodes: [{ id: 'n1', choix: [], ...noeud }] }] as Scene['dialogues'];
  sc.triggers = [{ id: 't', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: flowFromEffects([{ type: 'journal', ...journal } as never]) }];
  return sc;
}
const projet = (sc: Scene) => ({
  type: 'projet', id: 'proj', label: 'Projet', versionContenu: 1,
  maison: 'fixture de test', narratif: emptyNarratif(), scenes: [sc],
});
const MATERIALISE = { desc: TEXTE, descRef: DESC_REF };

function refus(geste: () => unknown): ProjetRefuse {
  try {
    geste();
  } catch (e) {
    if (e instanceof ProjetRefuse) return e;
    throw e;
  }
  throw new Error('la porte a laissé passer le document');
}
const CHEMIN_NOEUD = ['scenes', 0, 'dialogues', 0, 'nodes', 0];

describe('parseProject — forme vivante', () => {
  it('les neuf textes locaux et leurs provenances traversent export et parse', () => {
    const sc = scene({ desc: 'Réplique maison.' });
    sc.startMessage = { texte: 'Introduction dynamique : ' + sc.id, adapteDe: ADAPTE };
    sc.triggers[0].flow = { kind: 'sequence', etapes: [
      { kind: 'effet', effet: { type: 'setObjective', id: 'objectif', titre: 'Objectif', ...MATERIALISE } },
      { kind: 'effet', effet: { type: 'grantFavor', niveau: 'mineure', owedTo: 'Créancier', ...MATERIALISE } },
      { kind: 'test', test: { skill: { id: 'escalade' }, difficulty: 'intermediaire', stake: { authored: 'Enjeu.', adapteDe: ADAPTE } }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } },
      { kind: 'choix', invite: 'Entrer ?', adapteDe: ADAPTE, options: [{ id: 'oui', label: 'Oui', flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'narrative', texte: 'Narration.', adapteDe: ADAPTE }] } } }, { id: 'non', label: 'Non' }] },
    ] };
    const recu = { ...projet(sc), narratif: { ...emptyNarratif(), ouverture: { titre: 'Titre', pitch: 'Pitch.', sousTitre: { texte: 'Ouverture.', adapteDe: ADAPTE } }, clotures: [{ id: 'la-fin', titre: 'Fin', sousTitre: { texte: 'Clôture.', adapteDe: ADAPTE }, when: { kind: 'flag', expr: 'fin' } }] }, worldMap: { ...emptyWorldMap('carte-test'), places: [{ id: 'a', label: 'A', scene: { id: 's1' }, pos: { x: 10, y: 10 } }, { id: 'b', label: 'B', scene: { id: 's1' }, pos: { x: 20, y: 10 } }], routes: [{ id: 'route', a: { id: 'a' }, b: { id: 'b' }, km: 1, modes: ['pied'], when: { kind: 'flag', expr: 'pont' }, refus: { texte: 'Pont fermé.', adapteDe: ADAPTE } }] } };
    const lu = parseProject(recu);
    const disque = JSON.parse(JSON.stringify(projetVersDepot(lu)));
    expect(disque.scenes[0].startMessage).toEqual(sc.startMessage);
    expect(disque.narratif).toEqual(recu.narratif);
    expect(disque.worldMap.routes[0].refus).toEqual(recu.worldMap.routes[0].refus);
    expect(disque.scenes[0].triggers[0].flow.etapes.slice(0, 2).map((n: { effet: Record<string, unknown> }) => n.effet)).toEqual([
      { type: 'setObjective', id: 'objectif', titre: 'Objectif', descRef: DESC_REF },
      { type: 'grantFavor', niveau: 'mineure', owedTo: 'Créancier', descRef: DESC_REF },
    ]);
    const materialise = structuredClone(disque);
    for (const n of materialise.scenes[0].triggers[0].flow.etapes.slice(0, 2)) n.effet.desc = TEXTE;
    expect(parseProject(materialise).scenes[0].triggers[0].flow).toEqual(sc.triggers[0].flow);
  });
  it('T1 : nœud et journal MATÉRIALISÉS acceptés, `desc` intact', () => {
    const sc = parseProject(projet(scene(MATERIALISE))).scenes[0];
    expect(sc.dialogues[0].nodes[0]).toMatchObject(MATERIALISE);
    expect(JSON.stringify(sc.triggers[0].flow)).toContain(TEXTE);
  });

  it('T2 : la forme DISQUE est refusée, `prose-non-materialisee`, chaque nœud à son chemin', () => {
    const r = refus(() => parseProject(projet(scene({ descRef: DESC_REF }))));
    expect(r.cause).toBe('prose-non-materialisee');
    expect(r.fautes.map((f) => f.chemin)).toContainEqual(CHEMIN_NOEUD);
    expect(r.fautes).toHaveLength(2);
    expect(r.message).toMatch(/^Projet invalide : scène « s1 » › dialogue « dlg » › nœud « n1 », .+ — passage adressé sans son texte\.$/);
  });

  it('T3 : `desc: \'\'` sous une adresse est refusé', () => {
    const r = refus(() => parseProject(projet(scene({ desc: '', descRef: DESC_REF }))));
    expect(r.cause).toBe('prose-non-materialisee');
    expect(r.fautes.map((f) => f.chemin)).toContainEqual(CHEMIN_NOEUD);
  });

  it('T3 : un JOURNAL à `desc` vide sous une adresse (changement de type à l’atelier) est refusé à son chemin', () => {
    const r = refus(() => parseProject(projet(scene(MATERIALISE, { desc: '', descRef: DESC_REF }))));
    expect(r.cause).toBe('prose-non-materialisee');
    expect(r.fautes.map((f) => f.chemin.slice(0, 4))).toEqual([['scenes', 0, 'triggers', 0]]);
  });

  it('T4 : `descRef` + `adapteDe` est refusé au chemin `…adapteDe`', () => {
    const r = refus(() => parseProject(projet(scene({ ...MATERIALISE, adapteDe: ADAPTE }, MATERIALISE))));
    expect(r.cause).toBe('schema');
    expect(r.fautes.map((f) => f.chemin)).toEqual([[...CHEMIN_NOEUD, 'adapteDe']]);
  });

  it('T5 : une adresse dans un livre NON extrait est refusée', () => {
    const r = refus(() => parseProject(projet(scene({ desc: TEXTE, descRef: { ...DESC_REF, book: NON_EXTRAIT } }, MATERIALISE)), CATALOGUE_NON_EXTRAIT));
    expect(r.cause).toBe('schema');
    expect(r.fautes.map((f) => ({ chemin: f.chemin, message: f.message }))).toEqual([
      { chemin: [...CHEMIN_NOEUD, 'descRef', 'book'], message: `passage introuvable : le livre « ${NON_EXTRAIT} » n’est pas extrait.` },
    ]);
  });

  it('T8 : `projetVersDepot` rend la forme disque — l’adresse seule', () => {
    const lu = parseProject(projet(scene(MATERIALISE)));
    const depot = projetVersDepot(lu);
    expect(depot.scenes[0].dialogues[0].nodes[0]).toEqual({ id: 'n1', choix: [], descRef: DESC_REF });
  });
});

describe('P5 — un preset ADAPTÉ dont le profil ADRESSE sa description est refusé', () => {
  it('`source` → `adapteDe` sous un profil adressé, refusé au chemin `…adapteDe`', () => {
    const preset = { id: 'pnj-adresse', base: { id: 'humain' }, source: ADAPTE, profil: { label: 'PNJ adressé', ...MATERIALISE } };
    const avec = (p: object) => ({ ...projet(scene(MATERIALISE)), narratif: { ...emptyNarratif(), presetsPnj: [p] } });
    expect(parseProject(avec(preset)).narratif.presetsPnj).toHaveLength(1);
    const { source, ...sansSource } = preset;
    const r = refus(() => parseProject(avec({ ...sansSource, adapteDe: source })));
    expect(r.cause).toBe('schema');
    expect(r.fautes.map((f) => ({ chemin: f.chemin, message: f.message }))).toEqual([
      { chemin: ['narratif', 'presetsPnj', 0, 'adapteDe'], message: 'texte adapté, alors que la description de « profil » est la copie adressée du livre.' },
    ]);
  });
});

describe('T6 — parseSceneDeProjet, la même porte', () => {
  it('matérialisée acceptée ; disque refusée ; `descRef` + `adapteDe` refusé', () => {
    expect(parseSceneDeProjet(scene(MATERIALISE)).dialogues[0].nodes[0]).toMatchObject(MATERIALISE);
    const disque = refus(() => parseSceneDeProjet(scene({ descRef: DESC_REF })));
    expect(disque.cause).toBe('prose-non-materialisee');
    expect(disque.fautes.map((f) => f.chemin)).toContainEqual(['dialogues', 0, 'nodes', 0]);
    const double = refus(() => parseSceneDeProjet(scene({ ...MATERIALISE, adapteDe: ADAPTE }, MATERIALISE)));
    expect(double.fautes.map((f) => f.chemin)).toEqual([['dialogues', 0, 'nodes', 0, 'adapteDe']]);
  });
});

describe('T6 — validateScene, la même porte', () => {
  const erreurs = (sc: Scene) => validateScene([sc]).filter((w) => w.level === 'error' && w.scope === 'dialogue').map((w) => w.message);

  it('matérialisée : aucune erreur de dialogue ; disque et `descRef` + `adapteDe` : une erreur chacune', () => {
    expect(erreurs(scene(MATERIALISE))).toEqual([]);
    expect(erreurs(scene({ descRef: DESC_REF }))).toEqual([expect.stringContaining('passage adressé sans son texte')]);
    expect(erreurs(scene({ ...MATERIALISE, adapteDe: ADAPTE }, MATERIALISE))).toEqual([expect.stringContaining('texte à la fois copié et adapté')]);
  });
});
