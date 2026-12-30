import { API, SymbolFlags, TypeFlags, type Type, type TypeReference } from 'typescript/sync';
import { espionner } from '../scripts/guards/lib/apiTypeScript.testkit.mjs';
import { ast } from '../scripts/guards/lib/dialecte.mjs';
import { describe, it, expect, vi } from 'vitest';
import path from 'node:path';
import fs from 'node:fs';
import { tmpdir } from 'node:os';
import { isDeepStrictEqual } from 'node:util';
import * as ts from 'typescript/ast';
import {
  ALLER_RETOUR,
  type EcritureJouee,
  auditerLEditabilite,
  champsEcritsDans,
  cheminsCreditesJoues,
  documentDeclarations,
  orphanFields,
  perimetreDeLaRacine,
  RACINES,
} from '../scripts/guards/lib/editabiliteDesChamps.mjs';
import { readCorpus } from '../scripts/guards/lib/sourceCorpus.mjs';
import { repoProgram, virtualProgram, VIRTUAL_ROOT } from '../scripts/guards/lib/tsProgram.mjs';
import { ecrituresDeLaCarte, ecrituresDuNarratif, ecrituresJouees, garderLesRacines } from './ecrituresJouees.testkit';
import { auChemin, estObjet } from './lib/objet.mjs';

/**
 * GARDE #841 — « toute donnée de la scène s'édite au clic, sans dépendre d'une IA » (directive
 * utilisateur du 2026-07-26, verbatim : « Assure toi toujours qu'on doit pouvoir éditer toutes les
 * données de la scene, on ne doit pas dépendre d'une IA »). Tout champ d'une racine de `RACINES` a un chemin
 * d'écriture d'auteur : le verbe `editer` de la session d'édition (#4234), seule interface créditée.
 *
 * Le défaut que cette garde ferme n'est pas une liste de 22 champs — c'est la CLASSE : un champ peut
 * naître au modèle, être lu par le moteur, et n'avoir pour seul écrivain le compilateur d'authoring
 * (`mapSpec.ts`) ou un script. Rien ne casse ; l'auteur découvre le trou en
 * cherchant le contrôle qui n'existe pas.
 *
 * Deux propriétés font que cette garde MESURE quelque chose, et elles sont éprouvées ici :
 *  - le périmètre se DÉRIVE du type `Scene` par le TypeChecker (types imbriqués, unions, littéraux
 *    anonymes, `Record<K,V>` compris) — aucune liste de types tenue à la main ;
 *  - le crédit d'écriture est RATTACHÉ AU TYPE porteur : un `{ once: … }` de symptôme de maladie ou
 *    un `{ flags }` passé en lecture à un contexte d'évaluation ne crédite aucun champ de `Scene`.
 *
 * ANGLE MORT DÉCLARÉ — les répliques virtuelles (`forme({ … })`) éprouvent le NOMMAGE du porteur
 * anonyme, l'inclusion par IDENTITÉ et la descente des fabriques, pas la POSITION réelle du
 * symbole rendu par `z.infer` (`zod/v4/core/util.d.cts`) : ce chemin-là n'est couvert que par la
 * mesure sur le programme RÉEL (cliquet de compte + la mesure du SEAM, qui bâtit le programme du
 * DOCUMENT avec un module modifié EN MÉMOIRE).
 */
const ROOT = path.resolve(__dirname, '..');

const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

/** La session d'édition virtuelle dont le verbe `editer` (`ENTREE_DE_L_AUTEUR`) appelle chaque fonction nommée de chaque module
 *  (chemin depuis la racine, sans extension) : la racine unique du crédit d'auteur. */
const sessionQuiEdite = (appels: Record<string, string[]>) => ({
  'src/noyau/edition/session.ts': `${Object.entries(appels).map(([module, fonctions]) => `import { ${fonctions.join(', ')} } from './${path.posix.relative('src/noyau/edition', module)}';`).join('\n')}
declare const a: never[];
export function editer() { ${Object.values(appels).flat().map((f) => `${f}(...a);`).join(' ')} }\n`,
});

describe('#841 — chaque champ du document de scène a un chemin d’écriture ATTEIGNABLE PAR L’AUTEUR', () => {
  it('une session possédée conserve l’erreur d’analyse et celle de fermeture', () => {
    const root = fs.mkdtempSync(path.join(tmpdir(), 'ts7-scene-fermeture-'));
    fs.writeFileSync(path.join(root, 'tsconfig.json'), '{}');
    const fermeture = new Error('fermeture cache');
    const cache = vi.spyOn(API.prototype, 'clearSourceFileCache').mockImplementation(() => { throw fermeture; });
    const close = espionner(API.prototype, 'close');
    try {
      let erreur: unknown;
      try { auditerLEditabilite(root, undefined, { racine: RACINES.scene }); } catch (e) { erreur = e; }
      expect(erreur).toBeInstanceOf(Error);
      if (!(erreur instanceof Error)) throw erreur;
      expect(erreur.name).toBe('AggregateError');
      const erreurs = Reflect.get(erreur, 'errors');
      expect(erreurs).toHaveLength(2);
      expect(erreurs[0].message).toBe('src/noyau/monde/scene.ts absent du programme');
      expect(erreurs[1]).toBe(fermeture);
      expect(Reflect.get(erreur, 'cause')).toBe(erreurs[0]);
      expect(close.mock.callCount()).toBe(1);
    } finally { cache.mockRestore(); close.mock.restore(); fs.rmSync(root, { recursive: true, force: true }); }
  });

  it('une session empruntée reste ouverte après une erreur d’analyse', () => {
    const session = virtualProgram({});
    const close = espionner(API.prototype, 'close');
    try {
      expect(() => auditerLEditabilite(VIRTUAL_ROOT, session, { racine: RACINES.scene })).toThrow('src/noyau/monde/scene.ts absent du programme');
      expect(close.mock.callCount()).toBe(0);
    } finally { close.mock.restore(); session.dispose(); }
  });
  // CLIQUET DE COMPTE — le mode de panne à fermer est l'EFFONDREMENT SILENCIEUX du périmètre :
  // 243 champs → 102 sans un seul rouge (mesure #1466 T3-b q24, la frontière par TYPE lâchant sur
  // tout corps passé en `z.infer`). Aucune refonte de frontière ne ferme ce mode seule.
  // 239 = mesure du 2026-08-25 (243 de l'étalon, moins les 4 `victoryCondition.edge.*` remappés sur
  // `ArchitectureEdgeRef.*` par la réutilisation du type — la liste positive du périmètre dérivé les couvre).
  // 416 = mesure du 2026-11-12 (#3606 M2f1 : `FRONTIERE` retirée, corps des fabriques et annotations de type descendus).
  // 415 = mesure du 2026-11-12 (#3606 S0 : les compétences de scène DÉSIGNENT, `RefASpecialisation.choix` sort).
  // 415 = mesure du 2026-11-15 (#4234 : un champ requis à un seul littéral qui ne discrimine aucune union sort par son
  // type, `CustomStatblock.type` ; `OptionalSwap.note`, discriminant de PRÉSENCE, reste).
  // 1 538 = mesure #1468 avec Condition, Flow et GameOp, leurs déclarations récursives partagées.
  // L'audit du dépôt, les écritures que l'aller-retour de l'éditeur joue comprises (`ecrituresJouees`).
  // 2 184 = mesure du 2026-12-17 (#7142) : 2 173 sans `Scene.emprises` (champ du type et du schéma retirés), 11 lignes
  // pour `Scene.emprises` et les champs d'`Emprise`.
  // 2 189 = mesure du 2026-12-17 (#7142) : 5 lignes pour `Emprise.label`, `Emprise.lieu` et `Emprise.pansOuverts`.
  // #2349 : 243 s en file à main le 2026-12-07, 254 s avec l'Effet de récolte de #5491.
  // Carte : MyEdO/game#5490, 1 442 champs, les régions de la carte, leur contour et le lieu de départ joués à l’éditeur.
  // Narratif : 1 209 = mesure #1468 avec Condition, Flow et GameOp, leurs déclarations récursives partagées.
  const { perimetre, ecritures, audit: auditReel } = garderLesRacines(
    { scene: ecrituresJouees, carte: ecrituresDeLaCarte, narratif: ecrituresDuNarratif },
    { scene: 2_189, carte: 1_442, narratif: 1_209 },
    400_000,
  );

  it('crédite une écriture qui traverse `Array.map` — sonde réelle : `SceneEffectZone.tiles` ← `mapSpec.ts`', { timeout: 120_000 }, () => {
    // Un littéral rendu par un callback de `map` perd sa freshness : `getContextualType` ne le
    // rattache à rien, et `tsc` lui-même ne signale pas la suppression du champ écrit. Un champ
    // vivant y était donc rapporté « écrivains : AUCUN » — un faux négatif qui invite à supprimer du
    // code vivant. `buildScene` (`src/noyau/mapSpec.ts`, `const namedZones: SceneEffectZone[] = […].map(…)`)
    // est la sonde : l'annotation de la collection porte le type, la garde doit la lire.
    const ecrits = champsEcritsDans(ROOT, perimetre(), RACINES.scene, 'src/noyau/mapSpec.ts');
    for (const field of ['tiles', 'area', 'id', 'label', 'z']) expect(ecrits, `SceneEffectZone.${field} sans écrivain de pipeline`).toContain(`SceneEffectZone.${field}`);
    // Le littéral IMBRIQUÉ dans ce même retour de callback est crédité aussi — mais seulement sur le
    // membre d'union réellement écrit (`kind: 'rect'`, dont les cases sont `rectDeCasesSchema`), jamais sur `disc`.
    expect(ecrits).toContain('RectDeCases.w');
    expect(ecrits).not.toContain('SceneEffectZone.area.radius');
  });

  it('crédite ce que l’éditeur écrit en jouant `editer` — sonde réelle : le Test de traversée d’une zone d’effet', { timeout: 120_000 }, () => {
    expect(auditReel('scene').find((r) => r.id === 'SceneEffectZone.crossTest')?.authors).toContain(ALLER_RETOUR);
  });

  it('retirer un poste réel ne crédite pas les munitions du poste décalé', { timeout: 120_000 }, () => {
    const retrait = ecritures('scene').find((e) => {
      if (e.mouvement?.geste !== 'retirer' || e.chemin[e.chemin.length - 1] !== 'postes') return false;
      const rang = e.mouvement.chemin[e.chemin.length];
      const avant = auChemin(e.avant, e.chemin);
      const apres = auChemin(e.apres, e.chemin);
      return typeof rang === 'number' && Array.isArray(avant) && Array.isArray(apres) &&
        apres.some((poste, i) => i >= rang && poste === avant[i + 1] && estObjet(poste) && poste.munitions !== undefined &&
          !isDeepStrictEqual(poste.munitions, avant[i]?.munitions));
    })!;
    expect(retrait, 'le retrait décale un poste dont les munitions diffèrent à ce rang').toBeDefined();
    expect(cheminsCreditesJoues([retrait]).map((e) => e.chemin)).toEqual([retrait.chemin]);
  });

  it('carte : prouve la saisie des entrées de vitesse, de couverture et de Scène de Round, et le seul ordre d’une montée', { timeout: 120_000 }, () => {
    const credites = [...auditReel('scene'), ...auditReel('carte')].filter((ligne) => ligne.authors.includes(ALLER_RETOUR)).map((ligne) => ligne.id);
    expect(credites).toEqual(expect.arrayContaining(['Omit.speed{}', 'MapPlace.couvre[]', 'MassBattleSpec.scenes[]']));
    const montee = ecritures('carte').find((e) => e.mouvement?.geste === 'monter' && e.chemin[e.chemin.length - 1] === 'modes')!;
    expect(montee, 'un mode est monté à son contrôle').toBeDefined();
    expect(cheminsCreditesJoues([montee]).map((e) => e.chemin)).toEqual([montee.chemin]);
  });

  it('carte : joue le Test dans l’union du flux d’un effet programmé', { timeout: 120_000 }, () => {
    const dansLeFlux = ecritures('carte').filter((e) => e.variante === 'kind' && e.valeur === 'test' &&
      e.chemin[e.chemin.length - 2] === 'flow' && e.chemin.includes('effects'));
    expect(cheminsCreditesJoues(dansLeFlux)).not.toEqual([]);
  });

  it('narratif : prouve le changement du repère sur la même valeur par un renommage offert', { timeout: 190_000 }, () => {
    const renommes = ecritures('narratif').filter((e) => e.renommage && e.chemin[e.chemin.length - 3] === 'reperes');
    const preuves = renommes.flatMap((e) => cheminsCreditesJoues([e]).filter(({ apres, chemin, temoin }) =>
      chemin[chemin.length - 1] === 'repere' && temoin &&
      auChemin(temoin.avant, temoin.chemin) === e.renommage?.avant &&
      auChemin(apres, chemin) === e.renommage?.apres));
    expect(preuves.length).toBeGreaterThan(0);
  });

  it('une racine est un argument : le programme partagé porte la carte du monde et le narratif, une racine introuvable lève en se nommant (#4234)', { timeout: 120_000 }, () => {
    for (const racine of [RACINES.carte, RACINES.narratif]) {
      const scope = perimetreDeLaRacine(perimetre(), ROOT, racine);
      expect(scope.length, `périmètre de \`${racine.type}\``).toBeGreaterThan(0);
      expect(scope.every((e) => e.id.length > 0)).toBe(true);
    }
    expect(() => perimetreDeLaRacine(perimetre(), ROOT, { ...RACINES.carte, type: 'CarteAbsente' })).toThrow('type `CarteAbsente` introuvable dans src/noyau/worldMap.ts');
    expect(() => perimetreDeLaRacine(perimetre(), ROOT, { ...RACINES.narratif, fichierType: 'src/noyau/absent.ts' })).toThrow('src/noyau/absent.ts absent du programme');
    expect(() => documentDeclarations(perimetre(), ROOT, { ...RACINES.narratif, schema: 'absentSchema' })).toThrow('`absentSchema` introuvable dans src/data/schemas/defs-scenes/narratif.ts');
  });

  it('une écriture jouée crédite le DERNIER pas de son chemin et, d’un objet écrit entier, ses seuls objets et listes, marchés sur le type `Scene`, si le document a changé, la valeur relue est la jouée et la saisie n’est pas du JSON : un scalaire du corps écrit attend le contrôle qui l’écrit', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface Rect { kind: 'rect'; w: number }
export interface Disc { kind: 'disc'; radius: number }
export interface Seuil { n: number }
export interface Test { difficulty: string; seuil?: Seuil }
export interface SceneEffectZone { id: string; area: Rect | Disc; crossTest?: Test; perRound?: unknown[]; tags?: Record<string, { n: number }> }
export interface Scene { id: string; effectZones: SceneEffectZone[] }\n`,
    });
    const doc = (zone: Record<string, unknown> = {}) => ({ id: 's', effectZones: [{ id: 'z', area: { kind: 'disc', radius: 2 }, tags: { a: { n: 1 } }, ...zone }] });
    const jouee = (apres: Record<string, unknown>, chemin: (string | number)[], valeur: unknown, saisie: string, avant: Record<string, unknown> = {}) =>
      ({ avant: doc(avant), apres: doc(apres), chemin: ['effectZones', 0, ...chemin], valeur, saisie });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        jouee({ crossTest: { difficulty: 'x', seuil: { n: 1 } } }, ['crossTest'], { difficulty: 'x', seuil: { n: 1 } }, 'bouton'),
        jouee({ area: { kind: 'disc', radius: 3 } }, ['area', 'radius'], 3, 'saisieNombre'),
        jouee({ perRound: [] }, ['perRound'], [], 'saisieJson'),
        jouee({}, ['tags', 'a', 'n'], 1, 'saisieNombre'),
        jouee({ area: { kind: 'disc', radius: 2, w: 4 } }, ['area', 'w'], 4, 'saisieNombre'),
      ] });
      expect(rows.filter((r) => r.authors.length).map((r) => [r.id, r.authors])).toEqual([
        ['Disc.radius', [ALLER_RETOUR]],
        ['SceneEffectZone.crossTest', [ALLER_RETOUR]],
        ['Test.seuil', [ALLER_RETOUR]],
      ]);
    } finally { program.dispose(); }
  });

  it('un objet ou une liste que le geste n’a pas CHANGÉ ne crédite rien : ajouter une route ne crédite pas la liste d’une route déjà là', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface Route { id: string; couvre?: string[] }
export interface Scene { id: string; routes: Route[] }\n`,
    });
    const avant = { id: 's', routes: [{ id: 'a', couvre: ['x'] }] };
    const apres = { id: 's', routes: [{ id: 'a', couvre: ['x'] }, { id: 'b' }] };
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        { avant, apres, chemin: ['routes'], valeur: apres.routes, saisie: 'bouton' },
        // La même liste, GRANDIE par le geste, est créditée.
        { avant: apres, apres: { id: 's', routes: [{ id: 'a', couvre: ['x', 'y'] }, { id: 'b' }] }, chemin: ['routes', 0], valeur: { id: 'a', couvre: ['x', 'y'] }, saisie: 'bouton' },
      ] });
      expect(rows.filter((r) => r.authors.length).map((r) => r.id).sort()).toEqual(['Route.couvre', 'Scene.routes']);
      const seul = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        { avant, apres, chemin: ['routes'], valeur: apres.routes, saisie: 'bouton' },
      ] });
      expect(seul.filter((r) => r.authors.length).map((r) => r.id)).toEqual(['Scene.routes']);
      const insereeEnTete = { id: 's', routes: [{ id: 'b' }, { id: 'a', couvre: ['x'] }] };
      const insertion = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        { avant, apres: insereeEnTete, chemin: ['routes'], valeur: insereeEnTete.routes, saisie: 'bouton' },
      ] });
      expect(insertion.filter((r) => r.authors.length).map((r) => r.id)).toEqual(['Scene.routes']);
      expect(ids(orphanFields(insertion))).toContain('Route.couvre');
    } finally { program.dispose(); }
  });

  it('le choix d’une VARIANTE ne crédite que son discriminant et les objets qu’il pose : un scalaire du corps neuf attend le contrôle qui l’écrit', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface Rect { kind: 'rect'; w: number }
export interface Disc { kind: 'disc'; radius: number }
export interface Libre { kind: string; n: number }
export interface Scene { id: string; area: Rect | Disc | Libre; autre?: Rect | Disc }\n`,
    });
    const doc = (plus: Record<string, unknown> = {}) => ({ id: 's', area: { kind: 'disc', radius: 2 }, ...plus });
    const libre = doc({ area: { kind: 'libre', n: 0 } });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        // Une variante quittée : son discriminant et chaque champ que la variante pose.
        { avant: doc(), apres: libre, chemin: ['area', 'kind'], valeur: 'libre', saisie: 'saisieChoix', variante: 'kind' },
        { avant: doc(), apres: libre, chemin: ['area', 'n'], valeur: 0, saisie: 'saisieChoix', variante: 'kind' },
        // Un champ absent : la variante entière.
        { avant: doc(), apres: doc({ autre: { kind: 'disc', radius: 3 } }), chemin: ['autre'], valeur: { kind: 'disc', radius: 3 }, saisie: 'saisieChoix', variante: 'kind' },
        // Le contrôle qui écrit un scalaire.
        { avant: doc({ area: { kind: 'rect', w: 1 } }), apres: doc({ area: { kind: 'rect', w: 2 } }), chemin: ['area', 'w'], valeur: 2, saisie: 'saisieNombre' },
      ] });
      expect(rows.filter((r) => r.authors.length).map((r) => r.id).sort()).toEqual(['Disc.kind', 'Libre.kind', 'Rect.w', 'Scene.autre']);
    } finally { program.dispose(); }
  });

  it('une écriture jouée crédite aussi tout scalaire qui EXISTAIT au même chemin avant et a changé, hors de son chemin et hors du choix d’une variante : un scalaire neuf, déplacé ou homonyme d’une variante quittée attend son contrôle', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface Cellule { kind: 'cellule'; row: string; sum: string }
export interface Repere { id: string }
export interface Valeur { repere: string; valeur: string; note?: string }
export interface A { kind: 'a'; n: number }
export interface B { kind: 'b'; n: number }
export interface Effet { id: string; type: string }
export interface Scene { id: string; parts: Cellule[]; reperes: Repere[]; valeurs: Valeur[]; v: A | B; effects?: Effet[] }\n`,
    });
    const doc = (plus: Record<string, unknown> = {}) => ({
      id: 's', parts: [{ kind: 'cellule', row: '1', sum: 'aaaa' }], reperes: [{ id: 'r' }],
      valeurs: [{ repere: 'r', valeur: 'x' }, { repere: 'autre', valeur: 'y' }], v: { kind: 'a', n: 5 }, ...plus,
    });
    const modele: NonNullable<EcritureJouee['modele']> = {
      cleDeListe: (_, chemin, element) => {
        const cle = chemin[0] === 'reperes' ? 'id' : chemin[0] === 'valeurs' ? 'repere' : undefined;
        return cle && (element as Record<string, unknown>)[cle];
      },
      forme: () => undefined,
    };
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        // L'adresse d'une prose change : le produit rescelle son empreinte.
        { avant: doc(), apres: doc({ parts: [{ kind: 'cellule', row: '2', sum: 'bbbb' }] }), chemin: ['parts', 0, 'row'], valeur: '2', saisie: 'saisieChoix' },
        // Un repère renommé : le produit réécrit chaque valeur qui le désignait.
        { avant: doc(), apres: doc({ reperes: [{ id: 'q' }], valeurs: [{ repere: 'q', valeur: 'x' }, { repere: 'autre', valeur: 'y' }] }), chemin: ['reperes', 0, 'id'], valeur: 'q', saisie: 'saisieTexte', modele, renommage: { avant: 'r', apres: 'q' } },
        // Un repère ajouté : le produit pose, hors du chemin écrit, un scalaire absent avant.
        { avant: doc(), apres: doc({ reperes: [{ id: 'r' }, { id: 'neuf' }], valeurs: [{ repere: 'r', valeur: 'x', note: '' }, { repere: 'autre', valeur: 'y' }] }), chemin: ['reperes', 1], valeur: { id: 'neuf' }, saisie: 'saisieChoix' },
        // Un Effet ajouté : son corps neuf pose des scalaires absents avant.
        { avant: doc(), apres: doc({ effects: [{ id: '', type: 'setObjective' }] }), chemin: ['effects'], valeur: [{ id: '', type: 'setObjective' }], saisie: 'saisieChoix' },
        // Deux valeurs échangées : leurs scalaires changent de rang, sous le chemin écrit.
        { avant: doc(), apres: doc({ valeurs: [{ repere: 'autre', valeur: 'y' }, { repere: 'r', valeur: 'x' }] }), chemin: ['valeurs'], valeur: [{ repere: 'autre', valeur: 'y' }, { repere: 'r', valeur: 'x' }], saisie: 'bouton' },
        // Une variante remplacée : `n`, homonyme, est posé par le corps neuf.
        { avant: doc(), apres: doc({ v: { kind: 'b', n: 0 } }), chemin: ['v', 'kind'], valeur: 'b', saisie: 'saisieChoix', variante: 'kind' },
      ] });
      expect(rows.filter((r) => r.authors.length).map((r) => r.id).sort()).toEqual(['B.kind', 'Cellule.row', 'Cellule.sum', 'Repere.id', 'Scene.effects', 'Scene.valeurs', 'Valeur.repere']);
    } finally { program.dispose(); }
  });

  it('un champ de position scalaire exige son entrée de liste, de tuple ou de record', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': 'export interface Scene { label: string; noms: string[]; poids: Record<string, number>; couple: [string, number] }',
    });
    const avant = { label: 'avant', noms: ['un', 'deux'], poids: { nord: 3 }, couple: ['ouest', 2] };
    const audit = (ecrituresJouees: EcritureJouee[]) => {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees });
      return rows.filter((r) => r.authors.includes(ALLER_RETOUR)).map((r) => r.id).sort();
    };
    try {
      const apres = { ...avant, label: 'après', noms: ['deux', 'un'], poids: { nord: 4 } };
      expect(audit([
        { avant, apres, chemin: ['label'], valeur: apres.label, saisie: 'saisieTexte' },
        { avant, apres, chemin: ['noms'], valeur: apres.noms, saisie: 'bouton', mouvement: { geste: 'monter', chemin: ['noms', 1] } },
      ])).toEqual(['Scene.label', 'Scene.noms']);
      expect(audit([
        { avant, apres: { ...avant, noms: ['neuf', ...avant.noms] }, chemin: ['noms', 0], valeur: 'neuf',
          saisie: 'saisieChoix', mouvement: { geste: 'inserer', chemin: ['noms', 0] } },
        { avant, apres: { ...avant, poids: { nord: 4 } }, chemin: ['poids', 'nord'], valeur: 4, saisie: 'saisieNombre' },
        { avant, apres: { ...avant, couple: ['est', 2] }, chemin: ['couple', 0], valeur: 'est', saisie: 'saisieTexte' },
      ])).toEqual(['Scene.couple[0]', 'Scene.noms[]', 'Scene.poids{}']);
      expect(audit([
        { avant, apres: { ...avant, poids: { ...avant.poids, sud: 1 } }, chemin: ['poids', 'sud'], valeur: 1, saisie: 'saisieNombre' },
      ])).toEqual(['Scene.poids{}']);
    } finally { program.dispose(); }
  });

  it('distingue les champs homonymes anonymes à travers une union imbriquée à présence et à littéraux numériques', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': 'export interface Scene { cadre: { note: "autre"; valeur: { n: number } } | { valeur: { phase: 1; n: number } | { phase: 2; n: number } | { phase: 3; n: number } } }',
    });
    const avant = { cadre: { valeur: { phase: 3, n: 0 } } };
    const apres = { cadre: { valeur: { phase: 3, n: 1 } } };
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        { avant, apres, chemin: ['cadre', 'valeur', 'n'], valeur: 1, saisie: 'saisieNombre' },
      ] });
      expect(rows.filter((r) => r.field === 'n')).toHaveLength(4);
      const credites = rows.filter((r) => r.authors.includes(ALLER_RETOUR)).map((r) => r.id);
      expect(credites).toEqual(['Scene.cadre.valeur<note=absent><phase=3>.n']);
    } finally { program.dispose(); }
  });

  it('un scalaire direct dans la variante qui vient d’être remplacée attend son propre contrôle', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': 'export interface A { sorte: "a"; n: number } export interface B { sorte: "b"; n: number } export interface Scene { v: A | B }',
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        { avant: { v: { sorte: 'a', n: 0 } }, apres: { v: { sorte: 'b', n: 1 } }, chemin: ['v', 'n'], valeur: 1, saisie: 'saisieNombre' },
      ] });
      expect(rows.filter((r) => r.authors.length)).toEqual([]);
    } finally { program.dispose(); }
  });

  it('une écriture statiquement atteinte ne crédite que la branche booléenne qu’elle produit', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': 'export interface Oui { actif: true; n: number } export interface Non { actif: false; n: number } export interface Scene { variante: Oui | Non }',
      'src/noyau/edition/session.ts': "import type { Scene } from '../monde/scene'; export function editer(n: number): Scene { return { variante: { actif: true, n } }; }",
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      expect(rows.filter((r) => r.authors.length).map((r) => r.id).sort()).toEqual(['Oui.actif', 'Oui.n', 'Scene.variante']);
    } finally { program.dispose(); }
  });

  it('une union ambiguë prouve seulement les déclarations communes et les valeurs départagent les types compatibles', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': [
        'export interface Commun { partage: number }',
        'export interface A extends Commun { sorte?: "a"; n: number }',
        'export interface B extends Commun { sorte?: "b"; n: number }',
        'export interface C { sorte: "a" | "aa"; n: number }',
        'export interface D { sorte: "b" | "bb"; n: number }',
        'export interface E { n: number } export interface F { n: string }',
        'export interface G { sorte: "a"; n: number } export interface H { sorte: "b"; n: number }',
        'export interface Scene { option: A | B; finie: C | D; scalaire: E | F; mixte: G | H | string }',
      ].join('\n'),
    });
    const avant = { option: { partage: 0, n: 0 }, finie: { sorte: 'bb', n: 0 }, scalaire: { n: 'avant' }, mixte: { sorte: 'b', n: 0 } };
    const apres = { option: { partage: 1, n: 1 }, finie: { sorte: 'bb', n: 1 }, scalaire: { n: 'après' }, mixte: { sorte: 'b', n: 1 } };
    const jouer = (cle: keyof typeof avant, champ: string, valeur: unknown): EcritureJouee => ({
      avant, apres: { ...avant, [cle]: apres[cle] }, chemin: [cle, champ], valeur, saisie: 'saisieChoix',
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        jouer('option', 'n', 1), jouer('option', 'partage', 1), jouer('finie', 'n', 1), jouer('scalaire', 'n', 'après'), jouer('mixte', 'n', 1),
      ] });
      expect(rows.filter((r) => r.authors.includes(ALLER_RETOUR)).map((r) => r.id).sort()).toEqual(['A.partage', 'D.n', 'F.n', 'H.n']);
      expect(rows.find((r) => r.field === 'partage')?.at).toBe('src/noyau/monde/scene.ts:1');
    } finally { program.dispose(); }
  });

  it('une valeur statique apporte à chaque branche les seules propriétés qu’elle porte', () => {
    const programme = (valeur: string) => virtualProgram({
      'src/noyau/monde/scene.ts': [
        'export interface A { kind: "a"; p: number } export interface B { kind: "b"; p?: number; q: number }',
        'export interface Oui { sorte: "oui"; n: number } export interface Non { sorte: "non"; n: number }',
        'export interface Scene { v: A | B; mixte: Oui | Non | string }',
      ].join('\n'),
      'src/noyau/edition/session.ts': [
        "import type { Scene } from '../monde/scene';",
        'type Source = { kind: "a"; p: number } | { kind: "b"; q: number };',
        'export function editer(raw: Source, n: number): Scene { return { v: ' + valeur + ', mixte: { sorte: "non", n } }; }',
      ].join('\n'),
    });
    for (const valeur of ['raw', '{ ...raw }']) {
      const program = programme(valeur);
      try {
        const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
        expect(rows.filter((r) => r.authors.length && ['p', 'q', 'n'].includes(r.field)).map((r) => r.id).sort()).toEqual([
          'A.p', 'B.q', 'Non.n',
        ]);
      } finally { program.dispose(); }
    }
  });

  it('une propriété PRODUITE PAR UNE FABRIQUE est le champ de son TYPE produit : deux produits d’un même type sont un champ, deux de types distincts en sont deux', () => {
    // `objetDeRef` (`grammaire/ref.ts`) : UNE déclaration `id` pour chaque référence qu'il construit ; `ref(0)` et `ref(1)`
    // produisent le même type, `ref('')` un autre.
    const program = virtualProgram({
      'src/data/schemas/grammaire/ref.ts': `declare function forme<T>(shape: T): { readonly sortie: T };
export function ref<F>(feuille: F) { return forme({ id: feuille }); }\n`,
      'src/data/schemas/defs-scenes/scene.ts': `import { ref } from '../grammaire/ref';
declare function forme<T>(shape: T): { readonly sortie: T };
export const sceneSchema = forme({ id: '', arme: ref(0).sortie, bouclier: ref(1).sortie, embleme: ref('').sortie });\n`,
      'src/noyau/monde/scene.ts': `import type { sceneSchema } from '../../data/schemas/defs-scenes/scene';
export type Scene = (typeof sceneSchema)['sortie'];\n`,
    });
    const doc = (arme: number) => ({ id: 's', arme: { id: arme }, bouclier: { id: 0 }, embleme: { id: 'e' } });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        { avant: doc(0), apres: doc(1), chemin: ['arme', 'id'], valeur: 1, saisie: 'saisieNombre' },
      ] });
      expect(rows.filter((r) => r.id.endsWith('.id') && r.id !== 'Scene.id').map((r) => [r.id, r.authors])).toEqual([
        ['Scene.arme.id', [ALLER_RETOUR]],
        ['Scene.embleme.id', []],
      ]);
    } finally { program.dispose(); }
  });

  it('une propriété HÉRITÉE est le champ de sa déclaration : l’écriture par le type dérivé crédite le champ du type de base', () => {
    // `RefASpecialisation extends RefDesignee` (`grammaire/ref.ts`) : `id` est déclaré une fois, par `RefDesignee`.
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface Base { id: string }
export interface Derivee extends Base { n?: number }
export interface Scene { id: string; a: Base; b: Derivee }\n`,
    });
    const doc = (id: string) => ({ id: 's', a: { id: 'a' }, b: { id } });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene, ecrituresJouees: [
        { avant: doc('b'), apres: doc('c'), chemin: ['b', 'id'], valeur: 'c', saisie: 'saisieTexte' },
      ] });
      expect(rows.filter((r) => r.id.endsWith('.id') && r.id !== 'Scene.id').map((r) => [r.id, r.authors])).toEqual([['Base.id', [ALLER_RETOUR]]]);
    } finally { program.dispose(); }
  });

  it('NON VACANTE (c) : à travers `Array.map`, seule l’annotation de la COLLECTION crédite — pas un homonyme', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface SceneEffectZone { id: string; tiles: number[] }
export interface Scene { id: string; effectZones: SceneEffectZone[]; layers: SceneEffectZone[] }\n`,
      // (a) annotation de collection, (b) type de retour annoté, (c) `push` dans un tableau annoté,
      // (d) `map` imbriqué — les quatre formes réelles du dépôt.
      'src/noyau/edition/Zonage.ts': `import type { Scene, SceneEffectZone } from '../monde/scene';
declare const blocs: { key: string; cells: number[]; sous: { key: string; cells: number[] }[] }[];
declare function setScene(s: Scene): void;

export const zoner = (s: Scene): Scene => {
  const zones: SceneEffectZone[] = blocs.map((b) => ({ id: b.key, tiles: b.cells }));
  setScene({ ...s, effectZones: zones });
  return s;
};

function calques(): SceneEffectZone[][] {
  return blocs.map((b) => b.sous.map((c) => ({ id: c.key, tiles: c.cells })));
}

export const empiler = (s: Scene): Scene => {
  const layers: SceneEffectZone[] = [];
  for (const groupe of calques()) layers.push(...groupe);
  layers.push({ id: 'socle', tiles: [] });
  return { ...s, layers, id: s.id };
};\n`,
      // Même forme de littéral, même dossier, même `Array.map` — mais l'annotation désigne un type
      // ÉTRANGER qui partage `id` et `tiles`. Aucun crédit ne doit lui être attribué.
      'src/noyau/edition/Calque.ts': `interface RegionDeCalque { id: string; tiles: number[] }
declare const blocs: { key: string; cells: number[] }[];
declare function tracer(regions: RegionDeCalque[]): void;
export const tracerCalque = () => {
  const regions: RegionDeCalque[] = blocs.map((b) => ({ id: b.key, tiles: b.cells }));
  tracer(regions);
};\n`,
      ...sessionQuiEdite({ 'src/noyau/edition/Zonage': ['zoner', 'empiler'], 'src/noyau/edition/Calque': ['tracerCalque'] }),
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      expect(ids(orphanFields(rows)), 'assembler les cases ne prouve pas une écriture au rang').toEqual(['SceneEffectZone.tiles[]']);
      for (const id of ['SceneEffectZone.id', 'SceneEffectZone.tiles']) {
        expect(rows.find((r) => r.id === id)?.authors, id).toEqual(['src/noyau/edition/Zonage.ts']);
      }

    } finally { program.dispose(); }
  });

  it('le périmètre se dérive du type `Scene` — types imbriqués, unions et littéraux anonymes compris', () => {
    const scope = perimetreDeLaRacine(perimetre(), ROOT, RACINES.scene);
    const all = new Set(ids(scope));
    // Champs qu'un scanner limité aux interfaces atteignables « à la main » manque : ils vivent dans
    // des types que seule la traversée du type `Scene` ramène.
    for (const id of [
      'Scene.dimensions.w', // littéral anonyme d'une propriété
      'Scene.entryPoints.x', // valeur d'un Record<K,V>
      'Scene.reliefDefaults.ramp', // clé LITTÉRALE d'un type mappé, sans déclaration de propriété
      'Dialogue.nodes',
      'DialogueNode.choix',
      // Feuille PARTAGÉE d'un AUTRE module (`grammaire/valeurs/monnaie.ts`, `moneySchema`) que le document
      // COMPOSE : elle n'entre que par l'inclusion par IDENTITÉ — une frontière posée sur le MODULE
      // perdait les 3 champs de coût d'un choix de dialogue (239 → 236, cf. le test d'identité).
      'Money.gold',
      // L'étage d'un rectangle est déclaré DANS le document (`rectSchema`, `defs-scenes/scene.ts`) : il ne doit rien
      // à l'inclusion par identité — `Trigger.rect.*` → `RectDeCases.*` relève du NOMMAGE du porteur rendu par `z.infer`.
      'RectDeCases.z',
      'EncounterDef.victoryCondition',
      'EncounterMember.ridesEntityId',
      'WallClimb.requiresGrimpeur',
      'FacadeFeature.edge',
      'RoofDefaults.pitchDeg',
      'SceneEffectZone.area.radius', // membre `disc` de l'union ZoneArea
      'EncounterDef.victoryCondition.atOrBelowPercent', // membre de l'union VictoryCondition
      'ArchitectureEdgeRef.side', // type RÉUTILISÉ par `victoryCondition.edge` — cf. cliquet ci-dessous
      'ArchitectureEdgeRef.z',
    ]) {
      expect(all, `${id} hors du périmètre dérivé`).toContain(id);
    }
  });

  it('un champ REQUIS à un seul littéral, lu dans son porteur, sort du périmètre, sauf s’il discrimine une union ; deux littéraux ou un littéral optionnel y restent', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface Fixe<T extends string> { type: T; n: number }
export interface A { kind: 'a'; x: number }
export interface B { kind: 'b'; y: number }
export interface Scene { id: string; fixe: Fixe<'statblock'>; vrai: true; deux: 'a' | 'b'; option?: true; forme: A | B }\n`,
    });
    try {
      expect(ids(perimetreDeLaRacine(program, VIRTUAL_ROOT, RACINES.scene)).sort()).toEqual([
        'A.kind', 'A.x', 'B.kind', 'B.y', 'Fixe.n', 'Scene.deux', 'Scene.fixe', 'Scene.forme', 'Scene.id', 'Scene.option',
      ]);
    } finally { program.dispose(); }
  });

  it('un discriminant reste au périmètre quel que soit l’ordre des chemins qui atteignent son porteur, et un discriminant de PRÉSENCE aussi', () => {
    const A = `export interface A { kind: 'a'; x: number }
export interface B { kind: 'b'; y: number }
export interface Swap { note: 'swap'; n: number }
export interface Trait { id: string }\n`;
    for (const scene of [
      'export interface Scene { id: string; seul: A; forme: A | B; option: Trait | Swap }',
      'export interface Scene { id: string; forme: A | B; seul: A; option: Trait | Swap }',
    ]) {
      const program = virtualProgram({ 'src/noyau/monde/scene.ts': `${A}${scene}\n` });
      try {
        expect(ids(perimetreDeLaRacine(program, VIRTUAL_ROOT, RACINES.scene)).sort(), scene).toEqual([
          'A.kind', 'A.x', 'B.kind', 'B.y', 'Scene.forme', 'Scene.id', 'Scene.option', 'Scene.seul', 'Swap.n', 'Swap.note', 'Trait.id',
        ]);
      } finally { program.dispose(); }
    }
  });

  it('un discriminant de PRÉSENCE est l’UNIQUE candidat de son union, comme à l’éditeur (`discriminantDePresence`) : deux candidats, aucun', () => {
    for (const [swap, attendu] of [
      ["export interface Swap { note: 'swap'; sorte: 'x' }", ['Scene.id', 'Scene.option', 'Trait.id']],
      ["export interface Swap { note: 'swap'; label: string }", ['Scene.id', 'Scene.option', 'Swap.label', 'Swap.note', 'Trait.id']],
    ] as const) {
      const program = virtualProgram({
        'src/noyau/monde/scene.ts': `${swap}\nexport interface Trait { id: string }\nexport interface Scene { id: string; option: Swap | Trait }\n`,
      });
      try {
        expect(ids(perimetreDeLaRacine(program, VIRTUAL_ROOT, RACINES.scene)).sort(), swap).toEqual(attendu);
      } finally { program.dispose(); }
    }
  });

  it('le périmètre inclut par IDENTITÉ — une feuille d’un AUTRE module composée par le document y entre, et la marche descend dans le corps d’une fabrique', () => {
    // Réplique STRUCTURELLE du seam réel (`sceneSchema` compose `moneyPartialSchema`, feuille de
    // `grammaire/valeurs/monnaie.ts`, et `conditionSchema`, produit de la fabrique `conditionDe` de `grammaire/`) : le schéma
    // composant vit dans un AUTRE module. La marche part de `sceneSchema` et suit les IDENTITÉS, jusque dans le corps
    // de la fabrique.
    const program = virtualProgram({
      'src/data/schemas/grammaire/mecanique/conditions.ts': `declare function forme<T>(shape: T): { readonly sortie: T };
function conditionDe() { return forme({ flag: '' }); }
export const conditionSchema = conditionDe();\n`,
      'src/data/schemas/defs-scenes/communs.ts': `declare function forme<T>(shape: T): { readonly sortie: T };
export const moneySchema = forme({ gold: 0 });\n`,
      'src/data/schemas/defs-scenes/scene.ts': `import { moneySchema } from './communs';
import { conditionSchema } from '../grammaire/mecanique/conditions';
declare function forme<T>(shape: T): { readonly sortie: T };
export const sceneSchema = forme({ id: '', cost: moneySchema.sortie, when: conditionSchema.sortie });\n`,
      'src/noyau/monde/scene.ts': `import type { sceneSchema } from '../../data/schemas/defs-scenes/scene';
export type Scene = (typeof sceneSchema)['sortie'];\n`,
    });
    try {
      const all = ids(perimetreDeLaRacine(program, VIRTUAL_ROOT, RACINES.scene));
      expect(all, 'les champs déclarés par le shape du document').toEqual(
        expect.arrayContaining(['Scene.id', 'Scene.cost', 'Scene.when'])
      );
      expect(all, 'la feuille d’un AUTRE module, composée par le document, entre par IDENTITÉ').toContain(
        'Money.gold'
      );
      expect(all, 'le shape que la fabrique construit entre au périmètre').toContain('Scene.when.flag');

    } finally { program.dispose(); }
  });

  it('une propriété RACCOURCIE (`forme({ moneySchema })`) mène à sa VALEUR : le schéma composé entre dans l’ensemble d’identités (#6666)', () => {
    const program = virtualProgram({
      'src/data/schemas/defs-scenes/communs.ts': `declare function forme<T>(shape: T): { readonly sortie: T };
export const moneySchema = forme({ gold: 0 });\n`,
      'src/data/schemas/defs-scenes/scene.ts': `import { moneySchema } from './communs';
declare function forme<T>(shape: T): { readonly sortie: T };
export const sceneSchema = forme({ id: '', moneySchema });\n`,
    });
    try {
      const communs = program.program.getSourceFile(path.resolve(VIRTUAL_ROOT, 'src/data/schemas/defs-scenes/communs.ts'));
      const gold: ts.Node[] = [];
      const relever = (n: ts.Node): void => {
        if (ts.isPropertyAssignment(n) && n.name.getText() === 'gold') gold.push(n);
        n.forEachChild(relever);
      };
      if (communs) relever(communs);
      expect(gold).toHaveLength(1);
      expect(documentDeclarations(program, VIRTUAL_ROOT, RACINES.scene).has(gold[0]), 'le shape de la valeur raccourcie').toBe(true);
    } finally { program.dispose(); }
  });

  it('la frontière porte sur la DÉCLARATION DE PROPRIÉTÉ — un corps inféré d’un schéma est dans le périmètre et se NOMME de son schéma, le vocabulaire partagé n’y est pas', () => {
    // Reproduit STRUCTURELLEMENT ce que `z.infer` fait au TypeChecker : le type porteur est anonyme
    // (son symbole ne vient pas du module du document), mais chaque propriété est déclarée par le
    // `PropertyAssignment` du shape. Le porteur se nomme du `export const xSchema` englobant.
    const program = virtualProgram({
      'src/engine/vocabulaire.ts': `export interface Vocabulaire { mot: string }\n`,
      'src/noyau/monde/scene.ts': `import type { Vocabulaire } from '../../engine/vocabulaire';
declare function forme<T>(shape: T): { readonly sortie: T };
export const murSchema = forme({
  x: 0,
});
export interface Scene { id: string; walls: (typeof murSchema)['sortie'][]; voc: Vocabulaire }\n`,
    });
    try {
      const all = ids(perimetreDeLaRacine(program, VIRTUAL_ROOT, RACINES.scene));
      expect(all, 'le corps inféré du schéma est dans le périmètre et porte le nom du schéma').toContain(
        'Mur.x'
      );
      expect(all, 'le vocabulaire partagé reste hors périmètre').not.toContain('Vocabulaire.mot');

    } finally { program.dispose(); }
  });

  it('aucune annotation de type ne masque un shape : toute propriété de la donnée atteinte depuis `Scene` est au périmètre', () => {
    // Détecteur INDÉPENDANT de la marche : le type `Scene` parcouru au TypeChecker, propriété par propriété ; une
    // propriété déclarée sous `src/data/` (cast `as ChampsNommes`, `z.ZodType<{ id: string }>`, `RefDesignee`,
    // `TraitPose`, `Calage`) hors de l'ensemble d'identités est un champ que la marche n'a pas vu. Les types du moteur
    // (`src/engine/`) et du noyau restent hors de cette classe.
    const program = perimetre();
    const checker = program.checker;
    const docNodes = documentDeclarations(program, ROOT, RACINES.scene);
    const sf = program.program.getSourceFileNames().map((f) => program.program.getSourceFile(f)).find((x) => x?.fileName.endsWith('src/noyau/monde/scene.ts'));
    const sym = sf && checker.getExportsOfModule(checker.getSymbolAtLocation(sf)!).find((x) => x.name === 'Scene');
    if (!sym) throw new Error('type `Scene` introuvable');
    const vus = new Set<unknown>();
    const manques = new Set<string>();
    const visiter = (t: Type | undefined, chemin: string): void => {
      if (!t || vus.has(t)) return;
      vus.add(t);
      if (t.isUnionType() || t.isIntersectionType()) return t.getTypes().forEach((m) => visiter(m, chemin));
      if (checker.isArrayType(t) || checker.isTupleType(t)) return checker.getTypeArguments(t as TypeReference).forEach((a) => visiter(a, chemin));
      if (!(t.flags & TypeFlags.Object)) return;
      const index = checker.getIndexInfosOfType(t).find((i) => i.keyType.flags & TypeFlags.String);
      if (index) visiter(index.valueType, `${chemin}[k]`);
      for (const prop of checker.getPropertiesOfType(t)) {
        const decl = prop.declarations?.[0]?.resolve();
        const ici = `${chemin}.${prop.name}`;
        if (!decl) { visiter(checker.getTypeOfSymbol(prop), ici); continue; }
        const fichier = path.relative(ROOT, decl.getSourceFile().fileName).split(path.sep).join('/');
        if (docNodes.has(decl) || fichier === 'src/noyau/monde/scene.ts') visiter(checker.getTypeOfSymbolAtLocation(prop, decl), ici);
        else if (fichier.startsWith('src/data/')) manques.add(`${ici} @ ${fichier}`);
      }
    };
    visiter(checker.getDeclaredTypeOfSymbol(sym), 'Scene');
    expect([...manques].sort(), 'propriétés de la donnée que la marche ne voit pas').toEqual([]);
  });

  it('la frontière par identité conserve les déclarations composées dans les trois documents', { timeout: 120_000 }, () => {
    const programme = perimetre();
    const mecanique = readCorpus(['src/data/schemas/grammaire/mecanique']).map(({ rel }) => {
      const module = programme.program.getSourceFile(path.resolve(ROOT, rel));
      if (!module) throw new Error(`${rel} absent du programme`);
      return module;
    });
    const temoins = new Map([
      ['GameOp', 'suppressEnchants: z.boolean().optional()'],
      ['Condition', "kind: z.literal('has')"],
      ['Flow', 'etapes: z.array(renvoi)'],
    ]);
    const declarations = new Map<string, ts.PropertyAssignment[]>();
    function relever(n: ts.Node) {
      if (ts.isPropertyAssignment(n)) {
        for (const [algebre, texte] of temoins) {
          if (n.getText() !== texte) continue;
          const sites = declarations.get(algebre) ?? [];
          sites.push(n);
          declarations.set(algebre, sites);
        }
      }
      n.forEachChild(relever);
    }
    mecanique.forEach(relever);
    for (const [nom, racine] of Object.entries(RACINES)) {
      const modulesDuDocument = [racine.fichierType, racine.fichierSchema];
      const module = (r: { decl: ts.Declaration }) =>
        path.relative(ROOT, r.decl.getSourceFile().fileName).split(path.sep).join('/');
      const scope = perimetreDeLaRacine(programme, ROOT, racine);
      const duDocument = documentDeclarations(programme, ROOT, racine);
      const parModule = scope.filter((r) => modulesDuDocument.includes(module(r)));
      for (const algebre of temoins.keys()) {
        const sites = declarations.get(algebre);
        expect(sites, algebre).toHaveLength(1);
        const [decl] = sites!;
        expect(duDocument.has(decl), `${nom} · ${algebre}`).toBe(true);
        expect(scope.some((r) => r.decl === decl), `${nom} · ${algebre}`).toBe(true);
        expect(parModule.some((r) => r.decl === decl), `${nom} · ${algebre}`).toBe(false);
      }
      const champs = new Map(scope.filter((r) => r.position === undefined).map((r) => [r.id, r.decl]));
      for (const { decl, id, position } of scope) {
        if (position !== undefined) expect(decl, id).toBe(champs.get(id.slice(0, -position.length)));
      }
      if (nom === 'scene') {
        const horsModules = scope.filter((r) => r.position === undefined && !modulesDuDocument.includes(module(r)));
        expect(horsModules).toHaveLength(new Set(horsModules.map((r) => r.id)).size);
        expect(horsModules.length).toBeGreaterThanOrEqual(1_205);
        expect(horsModules.map((r) => r.id)).toEqual(expect.arrayContaining([
          'AjustementsDArme.ajusteeAuPorteur', 'Calage.x', 'CharStats.B', 'Couleurs.cheveux', 'Scene.startMessage.adapteDe',
        ]));
        expect(parModule.some((r) => r.id === 'RectDeCases.z')).toBe(true);
      }
    }
  });

  /**
   * RECENSEMENT des types exportés par `noyau/monde/scene.ts`, confronté à ce que `docs/architecture.md`
   * AFFIRME. Le mode de panne fermé ici est celui qu'a trouvé l'audit de fermeture L1a (#1466) : le doc
   * a continué d'annoncer « les 32 autres types restent MANUSCRITS » après la bascule de 22 d'entre eux
   * en `z.infer` (ba123074e) — une référence vivante qui ment, qu'aucun rouge ne signalait. Le doc est
   * donc LU, ses trois affirmations (total, `z.infer`, liste NOMINATIVE des manuscrits) sont comparées à
   * la mesure AST : un type qui bascule sans que le doc suive est rouge, et l'inverse aussi.
   */
  const censusScene = () => {
    const sf = ast({ rel: 'scene.ts', text: fs.readFileSync(path.resolve(ROOT, 'src/noyau/monde/scene.ts'), 'utf8') })!;
    const exporte = (st: ts.Statement) =>
      ('modifierFlags' in st) && typeof st.modifierFlags === 'number' && !!(st.modifierFlags & ts.ModifierFlags.Export);
    const estInfer = (t: ts.TypeNode) =>
      ts.isTypeReferenceNode(t) && t.typeName.getText(sf) === 'z.infer';
    const out = { infer: [] as string[], compose: [] as string[], manuscrits: [] as string[], reexports: [] as string[] };
    for (const st of sf.statements) {
      if (ts.isTypeAliasDeclaration(st) && exporte(st)) {
        const nom = st.name.text;
        if (estInfer(st.type)) out.infer.push(nom);
        else if (ts.isUnionTypeNode(st.type) && st.type.types.some(estInfer)) out.compose.push(nom);
        else out.manuscrits.push(nom);
      } else if (ts.isInterfaceDeclaration(st) && exporte(st)) out.manuscrits.push(st.name.text);
      else if (ts.isExportDeclaration(st) && st.exportClause && ts.isNamedExports(st.exportClause))
        for (const e of st.exportClause.elements) out.reexports.push(e.name.text);
    }
    return out;
  };

  it('`docs/architecture.md` DIT la vérité sur les types de `noyau/monde/scene.ts` (total, `z.infer`, manuscrits NOMMÉS)', () => {
    const doc = fs.readFileSync(path.resolve(ROOT, 'docs/architecture.md'), 'utf8');
    const bloc = /\n {2}monde\/scene\.ts {2}([\s\S]*?)\n {2}\S/.exec(doc)?.[1];
    expect(bloc, 'bloc `scene.ts` introuvable dans docs/architecture.md').toBeTruthy();
    const plat = bloc!.replace(/\s+/g, ' ');
    const nombre = (re: RegExp, quoi: string) => {
      const m = re.exec(plat);
      expect(m, `le doc n’affirme plus ${quoi}`).toBeTruthy();
      return Number(m![1]);
    };
    const c = censusScene();
    const total = c.infer.length + c.compose.length + c.manuscrits.length + c.reexports.length;
    expect(nombre(/(\d+) types exportés/, 'un total de types'), 'total annoncé ≠ mesure AST').toBe(total);
    expect(nombre(/dont (\d+) `z\.infer`/, 'un compte de `z.infer`'), '`z.infer` annoncés ≠ mesure AST').toBe(c.infer.length);
    expect(nombre(/Restent (\d+) MANUSCRITS/, 'un compte de manuscrits'), 'manuscrits annoncés ≠ mesure AST').toBe(
      c.manuscrits.length
    );
    // La liste NOMINATIVE : les noms de type backtiqués de la phrase des manuscrits (les autres
    // backticks de la phrase — `z.lazy` — ne commencent pas par une majuscule).
    const phrase = /Restent \d+ MANUSCRITS : (.*?)\. Comptes/.exec(plat)?.[1] ?? '';
    const nommes = [...phrase.matchAll(/`([A-Z][A-Za-z]*)`/g)].map((m) => m[1]);
    expect(nommes.sort(), 'le doc doit NOMMER exactement les manuscrits mesurés').toEqual([...c.manuscrits].sort());
  });

  it('le SEAM manuscrit/schéma ne diverge QU’EN optionalité, sur les 6 champs que la note de `scene.ts` nomme', () => {
    const SCENE = 'src/noyau/monde/scene.ts';
    const brut = fs.readFileSync(path.resolve(ROOT, SCENE), 'utf8');
    const program = programAvec({
      [SCENE]:
        `${brut}\nexport type __SondeManuscrit = Scene;\n` +
        `export type __SondeSchema = import('zod').z.infer<typeof import('../../data/schemas/defs-scenes/scene').sceneSchema>;\n`,
    });
    try {
      const checker = program.checker;
      const sf = program.program.getSourceFileNames().map((file) => program.program.getSourceFile(file)!)
        .find((s) => path.resolve(s.fileName) === path.resolve(ROOT, SCENE))!;
      const exportes = checker.getExportsOfModule(checker.getSymbolAtLocation(sf)!);
      const optionalite = (nom: string) => {
        const sym = exportes.find((s) => s.name === nom);
        expect(sym, `alias ${nom} absent du programme`).toBeTruthy();
        const type = checker.getDeclaredTypeOfSymbol(sym!);
        return new Map(
          checker.getPropertiesOfType(type).map((p) => [p.name, !!(p.flags & SymbolFlags.Optional)])
        );
      };
      const manuscrit = optionalite('__SondeManuscrit');
      const schema = optionalite('__SondeSchema');
      expect(manuscrit.size, 'les deux faces portent les mêmes champs').toBe(schema.size);
      const divergents = [...manuscrit.keys()].filter((k) => manuscrit.get(k) !== schema.get(k));
      expect(divergents.sort(), 'la divergence du seam est CLOSE et nommée').toEqual([
        'dialogues',
        'encounters',
        'entities',
        'flags',
        'layers',
        'triggers',
      ]);
      for (const k of divergents) {
        expect(manuscrit.get(k), `${k} REQUIS côté manuscrit (après normalizeScene)`).toBe(false);
        expect(schema.get(k), `${k} OPTIONNEL côté schéma (document avant normalisation)`).toBe(true);
      }

    } finally { program.dispose(); }
  });

  // Le programme du DOCUMENT — ses deux fichiers en racines, la fermeture d'imports étant tirée par
  // TypeScript —, un module servi MODIFIÉ EN MÉMOIRE : aucune écriture disque, et la mesure porte sur
  // les vraies déclarations, pas sur une réplique.
  const DOCUMENT = ['src/noyau/monde/scene.ts', 'src/data/schemas/defs-scenes/scene.ts'];
  const programAvec = (patch: Record<string, string>) =>
    repoProgram(ROOT, (fileNames) => fileNames.filter((f) => DOCUMENT.includes(path.relative(ROOT, f).split(path.sep).join('/'))), patch);

  it('NON VACANTE (a) : un champ frais, écrit par personne, est rapporté orphelin', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface Scene {
  id: string;
  champFraisSansControle?: string;
}\n`,
      'src/noyau/edition/Editeur.ts': `import type { Scene } from '../monde/scene';
export const renommer = (s: Scene, v: string): Scene => ({ ...s, id: v });\n`,
      ...sessionQuiEdite({ 'src/noyau/edition/Editeur': ['renommer'] }),
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      expect(ids(rows).sort()).toEqual(['Scene.champFraisSansControle', 'Scene.id']);
      expect(ids(orphanFields(rows))).toEqual(['Scene.champFraisSansControle']);

    } finally { program.dispose(); }
  });

  it('NON VACANTE (b) : un champ dont le seul « écrivain » est un HOMONYME d’un autre type reste orphelin', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface Scene {
  id: string;
  flags: Record<string, boolean>;
}\n`,
      // Deux littéraux de forme IDENTIQUE, dans le même dossier d'éditeur : seul celui dont le type
      // porteur est `Scene` écrit la scène. L'autre remplit le contexte d'évaluation d'un `when`.
      'src/noyau/edition/Editeur.ts': `import type { Scene } from '../monde/scene';
interface ContexteDeCondition { flags: Record<string, boolean>; gameTime: number }
declare function evalCondition(ctx: ContexteDeCondition): boolean;

export const renommer = (s: Scene, v: string): Scene => ({ ...s, id: v });
export const visible = (flags: Record<string, boolean>, gameTime: number) =>
  evalCondition({ flags, gameTime });\n`,
      ...sessionQuiEdite({ 'src/noyau/edition/Editeur': ['renommer', 'visible'] }),
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      expect(ids(orphanFields(rows))).toEqual(['Scene.flags', 'Scene.flags{}']);
      // …et le témoin positif du même fichier : `id` est bien crédité, la garde n'est pas aveugle.
      expect(rows.find((r) => r.id === 'Scene.id')?.authors).toEqual(['src/noyau/edition/Editeur.ts']);

    } finally { program.dispose(); }
  });

  it('les clés LITTÉRALES d’un type mappé (`Record<\'a\' | \'b\', V>`) sont au périmètre, rattachées au champ porteur, et créditées une à une', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export type Cote = 'gauche' | 'droite';
export interface Scene { id: string; armure: Record<Cote, number> }\n`,
      // Clé CALCULÉE pilotée par un littéral (l'idiome des rangées de l'inspecteur) : seul `gauche` s'écrit.
      'src/noyau/edition/Armure.ts': `import type { Scene } from '../monde/scene';
const COTE = 'gauche' as const;
export const poser = (s: Scene, n: number): Scene => ({ ...s, id: s.id, armure: { ...s.armure, [COTE]: n } });\n`,
      ...sessionQuiEdite({ 'src/noyau/edition/Armure': ['poser'] }),
    });
    try {
      const scope = perimetreDeLaRacine(program, VIRTUAL_ROOT, RACINES.scene);
      expect(ids(scope).sort()).toEqual(['Scene.armure', 'Scene.armure.droite', 'Scene.armure.gauche', 'Scene.id']);
      const porteur = scope.find((e) => e.id === 'Scene.armure')!.decl;
      expect(scope.find((e) => e.id === 'Scene.armure.gauche')!.decl, 'rattachée à la déclaration du champ porteur').toBe(porteur);
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      expect(rows.find((r) => r.id === 'Scene.armure.gauche')?.authors).toEqual(['src/noyau/edition/Armure.ts']);
      expect(ids(orphanFields(rows)), 'la clé jamais écrite reste orpheline').toEqual(['Scene.armure.droite']);
    } finally { program.dispose(); }
  });

  it('le crédit suit les MAPPINGS du chemin d’édition réel (`Partial<T>`, patch passé en argument)', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface WallSeg { x: number; window?: boolean }
export interface Scene { walls: WallSeg[] }\n`,
      'src/noyau/edition/Inspecteur.ts': `import type { Scene, WallSeg } from '../monde/scene';
declare function patchWall(s: Scene, i: number, patch: Partial<WallSeg>): Scene;
declare function setScene(s: Scene): void;
export const cocherFenetre = (s: Scene, i: number, v: boolean) => setScene(patchWall(s, i, { window: v }));
export const poserMur = (s: Scene, x: number): Scene => ({ ...s, walls: [...s.walls, { x }] });\n`,
      ...sessionQuiEdite({ 'src/noyau/edition/Inspecteur': ['cocherFenetre', 'poserMur'] }),
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      expect(ids(orphanFields(rows))).toEqual([]);

    } finally { program.dispose(); }
  });

  // Reconstitution du défaut RÉEL de `Scene.flags` : une primitive de `sceneEdit/` peut être complète, testée et
  // ré-exportée par l'éditeur sans qu'aucun geste d'édition ne l'appelle — le travail s'arrête à la porte de l'éditeur,
  // et seul un APPELANT depuis `editer` distingue ce cas d'un vrai chemin d'édition.
  const PRIMITIVES = {
    'src/noyau/monde/scene.ts': `export interface Scene { id: string; flags: Record<string, boolean>; notes: string }\n`,
    'src/noyau/sceneEdit/racine.ts': `import type { Scene } from '../monde/scene';
export function setSceneFlags(s: Scene, patch: Record<string, boolean>): Scene {
  return { ...s, flags: { ...s.flags, ...patch } };
}
export function setNotes(s: Scene, v: string): Scene {
  return { ...s, notes: v };
}\n`,
    'src/hote/editorState.ts': `export { setSceneFlags, setNotes } from '../noyau/sceneEdit/racine';\n`,
  };

  it('NON VACANTE (d) : une primitive d’édition RÉ-EXPORTÉE mais jamais APPELÉE ne crédite rien', () => {
    const program = virtualProgram({
      ...PRIMITIVES,
      // L'inspecteur appelle `setNotes` et n'appelle jamais `setSceneFlags` — exactement l'état du
      // dépôt au 2026-07-26. Le ré-export n'est PAS un appelant.
      'src/noyau/edition/inspecteur.ts': `import type { Scene } from '../monde/scene';
import { setNotes } from '../../hote/editorState';
declare function setScene(s: Scene): void;
export const saisirNotes = (s: Scene, v: string) => setScene(setNotes(s, v));
export const renommer = (s: Scene, v: string): Scene => ({ ...s, id: v });\n`,
      ...sessionQuiEdite({ 'src/noyau/edition/inspecteur': ['saisirNotes', 'renommer'] }),
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      expect(ids(orphanFields(rows))).toEqual(['Scene.flags', 'Scene.flags{}']);
      // Témoins positifs : la primitive APPELÉE crédite, et l'écriture directe de la primitive atteinte aussi.
      expect(rows.find((r) => r.id === 'Scene.notes')?.authors).toEqual(['src/noyau/sceneEdit/racine.ts']);
      expect(rows.find((r) => r.id === 'Scene.id')?.authors).toEqual(['src/noyau/edition/inspecteur.ts']);

    } finally { program.dispose(); }
  });

  it('NON VACANTE (e) : un HOMONYME appelé depuis `editer` ne réveille pas la primitive muette', () => {
    const program = virtualProgram({
      ...PRIMITIVES,
      // Même NOM, autre module (hors chemin de l'auteur) : la fermeture d'appels résout un SYMBOLE,
      // pas un nom — l'appel ci-dessous ne rend pas `sceneEdit.setSceneFlags` atteignable.
      'src/lib/runtimeFlags.ts': `import type { Scene } from '../noyau/monde/scene';
export function setSceneFlags(s: Scene, patch: Record<string, boolean>): Scene {
  return { ...s, flags: patch };
}\n`,
      'src/noyau/edition/inspecteur.ts': `import type { Scene } from '../monde/scene';
import { setNotes } from '../../hote/editorState';
import { setSceneFlags } from '../../lib/runtimeFlags';
declare function setScene(s: Scene): void;
export const saisirNotes = (s: Scene, v: string) => setScene(setNotes(s, v));
export const basculer = (s: Scene, k: string) => setScene(setSceneFlags(s, { [k]: true }));
export const renommer = (s: Scene, v: string): Scene => ({ ...s, id: v });\n`,
      ...sessionQuiEdite({ 'src/noyau/edition/inspecteur': ['saisirNotes', 'basculer', 'renommer'] }),
    });
    try {
      expect(ids(orphanFields(auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene })))).toEqual(['Scene.flags', 'Scene.flags{}']);

    } finally { program.dispose(); }
  });

  it('un APPELANT depuis `editer`, même indirect via une autre primitive appelée, crédite', () => {
    const program = virtualProgram({
      ...PRIMITIVES,
      // Chaîne `editer → saisirNotes → setNotes → setSceneFlags` : l'atteignabilité est TRANSITIVE.
      'src/noyau/sceneEdit/racine.ts': `import type { Scene } from '../monde/scene';
export function setSceneFlags(s: Scene, patch: Record<string, boolean>): Scene {
  return { ...s, flags: { ...s.flags, ...patch } };
}
export function setNotes(s: Scene, v: string): Scene {
  return setSceneFlags({ ...s, notes: v }, { touche: true });
}\n`,
      'src/noyau/edition/inspecteur.ts': `import type { Scene } from '../monde/scene';
import { setNotes } from '../../hote/editorState';
declare function setScene(s: Scene): void;
export const saisirNotes = (s: Scene, v: string) => setScene(setNotes(s, v));
export const renommer = (s: Scene, v: string): Scene => ({ ...s, id: v });\n`,
      ...sessionQuiEdite({ 'src/noyau/edition/inspecteur': ['saisirNotes', 'renommer'] }),
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      expect(rows.find((r) => r.id === 'Scene.flags')?.authors).toEqual(['src/noyau/sceneEdit/racine.ts']);
      expect(ids(orphanFields(rows)), 'le scan statique prouve le record, le rang d’écriture attend le geste').toEqual(['Scene.flags{}']);

    } finally { program.dispose(); }
  });

  it('une primitive atteinte depuis le verbe `editer` crédite, et elle seule', () => {
    // `setNotes` n'est appelée que par `editer`, `setSceneFlags` que par une autre fonction du module.
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': PRIMITIVES['src/noyau/monde/scene.ts'],
      'src/noyau/sceneEdit/racine.ts': PRIMITIVES['src/noyau/sceneEdit/racine.ts'],
      'src/noyau/edition/session.ts': `import type { Scene } from '../monde/scene';
import { setNotes, setSceneFlags } from '../sceneEdit/racine';
export function editer(s: Scene, v: string) { return setNotes(s, v); }
export function jouer(s: Scene) { return setSceneFlags(s, { vu: true }); }\n`,
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      expect(rows.find((r) => r.id === 'Scene.notes')?.authors).toEqual(['src/noyau/sceneEdit/racine.ts']);
      expect(ids(orphanFields(rows)).sort()).toEqual(['Scene.flags', 'Scene.flags{}', 'Scene.id']);
    } finally { program.dispose(); }
  });

  it('le helper à CLÉ `champ<T, K extends keyof T>(o, k, v)` qui écrit `o[k]` crédite la clé littérale passée, un lecteur de même signature rien', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': PRIMITIVES['src/noyau/monde/scene.ts'],
      'src/noyau/sceneEdit/racine.ts': `import type { Scene } from '../monde/scene';
function champ<T extends object, K extends keyof T>(o: T, k: K, v: T[K] | undefined): T {
  const out = { ...o };
  if (v === undefined) delete out[k];
  else out[k] = v;
  return out;
}
function lire<T extends object, K extends keyof T>(o: T, k: K): T[K] {
  return o[k];
}
export const setNotes = (s: Scene, v: string): Scene => champ(s, 'notes', v);
export const drapeaux = (s: Scene) => lire(s, 'flags');\n`,
      'src/noyau/edition/inspecteur.ts': `import type { Scene } from '../monde/scene';
import { drapeaux, setNotes } from '../sceneEdit/racine';
declare function setScene(s: Scene): void;
export const saisirNotes = (s: Scene, v: string) => setScene(setNotes(s, v));
export const voir = (s: Scene) => drapeaux(s);
export const renommer = (s: Scene, v: string): Scene => ({ ...s, id: v });\n`,
      ...sessionQuiEdite({ 'src/noyau/edition/inspecteur': ['saisirNotes', 'voir', 'renommer'] }),
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      expect(rows.find((r) => r.id === 'Scene.notes')?.authors).toEqual(['src/noyau/sceneEdit/racine.ts']);
      expect(ids(orphanFields(rows))).toEqual(['Scene.flags', 'Scene.flags{}']);
    } finally { program.dispose(); }
  });

  it('la valeur d’un AUTRE type affectée à un champ lui apporte ses champs ; celle du même type ne fait que recopier', () => {
    const program = virtualProgram({
      'src/noyau/monde/scene.ts': `export interface Emprise { x: number; w: number }
export interface Partie { id: string; foot: Emprise }
export interface Scene { parts: Partie[] }\n`,
      // `Rect` n'est pas `Emprise` : le rectangle tiré au pointeur écrit `foot.x` et `foot.w`. Recopier l'emprise d'une
      // autre partie (`foot: modele.foot`) n'écrit rien.
      'src/noyau/edition/Poignee.ts': `import type { Partie, Scene } from '../monde/scene';
interface Rect { x: number; w: number }
declare function rectTire(): Rect;
export const redimensionner = (s: Scene): Scene => ({ ...s, parts: s.parts.map((p): Partie => ({ ...p, foot: rectTire() })) });\n`,
      'src/noyau/edition/Copie.ts': `import type { Partie } from '../monde/scene';
export const copier = (p: Partie, modele: Partie): Partie => ({ ...p, foot: modele.foot });\n`,
      ...sessionQuiEdite({ 'src/noyau/edition/Poignee': ['redimensionner'], 'src/noyau/edition/Copie': ['copier'] }),
    });
    try {
      const rows = auditerLEditabilite(VIRTUAL_ROOT, program, { racine: RACINES.scene });
      for (const id of ['Emprise.x', 'Emprise.w']) expect(rows.find((r) => r.id === id)?.authors, id).toEqual(['src/noyau/edition/Poignee.ts']);
    } finally { program.dispose(); }
  });
});
