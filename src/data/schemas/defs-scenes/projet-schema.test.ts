/**
 * Contrat du schéma de PROJET DE SCÈNE (#1466 T3-a) — la porte UNIQUE du seam `parseProject`, qui a
 * remplacé les quatre validateurs manuscrits. On y verrouille, sur un projet-JOUET minimal :
 *  - la FORME reçue par le seam, AVANT `normalizeScene`/`resolvePortRef` (collections absentes,
 *    port SPARSE `{ref}`) — VERTE, sinon le schéma refuserait un document que l'app charge ;
 *  - les sémantiques, chacune ROUGE avec le CHEMIN et l'id fautif : FK `activeAxes`, invariants du
 *    narratif, FK intra-document `presetId` ;
 *  - l'ENVELOPPE que la fabrique `document()` pose depuis #1552 : le `type` du document et celui de
 *    chaque scène embarquée, l'IDENTITÉ requise (`id`/`label`/`versionContenu`) et la PROVENANCE
 *    (`source` ∨ `maison`) ;
 *  - le `schema` littéral courant (un document non migré n'entre pas par cette porte).
 */
import { describe, it, expect } from 'vitest';
import type { GameOp } from '../grammaire/mecanique/typesDesOps';
import { projetSchema } from './projet';
import { schema as catalogueDesObjets } from '../defs/objets/trappings';
import { schema as bestiaire } from '../defs/creatures/creatures';
import { findCreatureById } from '../../index';
import { noeudsAuChemin } from '../grammaire/descente';
import { parseProject } from '../../../noyau/documentDeProjet';
import { choixDuNoeud } from '../../../noyau/codex/editFields';
import { renommeAuProjet, retireDuProjet } from '../../../noyau/narratifEdit';
import { validateDocument } from '../validate';
import { versDisque } from '../grammaire/prose';
import paquetDeTest from '../../../scenes/fixtures/paquet-de-test.json';
import { emptyNarratif } from '../../../noyau/monde/campaignNarratif';
import { objetDeCampagne } from '../../../scenes/fixtures/objetDeCampagne.testkit';
import { declarationDeFeuilleDId, mesureDuParse } from '../grammaire/ref';
import { sitesDeLaPortee } from '../grammaire/collection-cle';
import { OBJETS_DU_PROJET } from '../grammaire/valeurs/objets';
import { SCENES_DU_PROJET } from './communs';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { parserSousCatalogue, jugerSousCatalogue } from '../catalogue/references';
import { CAT, fautes, type Jouet, projet, sceneMinimale } from '../../../projetSchema.testkit';

describe('état magique d’une scène', () => {
  const [present, autre] = CAT['arcane-phenomena.json'].phenomena.map((p) => p.id);
  const avec = (...ids: string[]) => projet({ scenes: [sceneMinimale({ magie: { phenomena: ids.map((id) => ({ id })) } })] });

  it('des phénomènes du catalogue, chacun une fois, passent ; un inconnu ou un doublon est refusé à son lieu', () => {
    expect(validateDocument(projetSchema, avec(present, autre), CAT)).toBeNull();
    expect(fautes(avec(present, 'phenomene-inconnu'))).toEqual([expect.stringMatching(/phénomènes arcaniques « phenomene-inconnu » › identifiant :: /)]);
    expect(fautes(avec(present, autre, present))).toEqual([expect.stringMatching(new RegExp(`phénomènes arcaniques « ${present} ».* :: `))]);
  });
});

describe('apparence des objets de campagne', () => {
  type Surface = 'action' | 'op' | 'apparencesObjets';
  const objet = objetDeCampagne({ id: 'hache-du-projet', label: 'Hache du projet', shape: { id: 'hache' }, formChoices: ['hache'] }, CAT);
  /** Le coffre qui référence `apparence` par la `surface` donnée : action directe, op, ou apparence d'entité. */
  const coffre = (surface: Surface, apparence: string): Jouet => {
    const lieu = { id: 'coffre', kind: 'prop', decor: { id: 'coffre' }, pos: { x: 1, y: 1 } };
    if (surface === 'apparencesObjets') return { ...lieu, appearance: { apparencesObjets: { [objet.id]: { id: apparence } } } };
    const don = { objet: { id: objet.id }, appearance: { id: apparence } };
    const effect = surface === 'action' ? { type: 'giveTrapping', ...don } : { type: 'ops', ops: [{ op: 'giveTrapping', ...don }] };
    return { ...lieu, usable: { actions: [{ id: 'fouiller', flow: { kind: 'effet', effet: effect } }] } };
  };
  const document = (apparence: string, { surface = 'action', registre = {} }: { surface?: Surface; registre?: Jouet } = {}) => projet({
    narratif: { ...emptyNarratif(), objets: [{ ...objet, ...registre }] },
    scenes: [sceneMinimale({ entities: [coffre(surface, apparence)] })],
  });
  it('le document juge la référence donnée avec ses propres objets', () => {
    const result = parserSousCatalogue(projetSchema, document('hache_naine'), catalogueDuProcessus());
    expect(result.success, result.success ? '' : JSON.stringify(result.error.issues)).toBe(true);
  });
  it.each<Surface>(['op', 'apparencesObjets'])('%s emploie aussi les objets du document', (surface) => {
    const result = parserSousCatalogue(projetSchema, document('hache_naine', { surface }), catalogueDuProcessus());
    expect(result.success, result.success ? '' : JSON.stringify(result.error.issues)).toBe(true);
    expect(parserSousCatalogue(projetSchema, document('cape', { surface }), catalogueDuProcessus()).success).toBe(false);
  });
  it('la forme du registre narratif compose la référence fermée du catalogue', () => {
    for (const shape of ['hache', { id: 'forme-inconnue' }]) {
      expect(parserSousCatalogue(projetSchema, document('hache_naine', { registre: { shape } }), catalogueDuProcessus()).success, JSON.stringify(shape)).toBe(false);
    }
    expect(parserSousCatalogue(projetSchema, document('hache_naine', { registre: { formChoices: ['forme-inconnue'] } }), catalogueDuProcessus()).success).toBe(false);
  });
  it('une apparence étrangère reste refusée et nomme les deux ids', () => {
    expect(fautes(document('cape')).join('\n')).toContain('hache-du-projet');
    expect(fautes(document('cape')).join('\n')).toContain('cape');
  });
});

describe('portée des objets du projet (`OBJETS_DU_PROJET`) : catalogue ∪ `narratif.objets`', () => {
  const objet = objetDeCampagne({}, CAT);
  const DU_CATALOGUE = 'arme-simple';
  const CHEMIN_D_OP = 'scenes.0.entities.0.usable.actions.1.flow.effet.ops.0';
  /** Le projet qui référence `id` aux quatre positions : Effet et GameOp `giveTrapping`, clé `apparencesObjets` d'une
   *  entité et d'un PNJ précomposé. */
  const document = (id: string, op: GameOp = { op: 'giveTrapping', objet: { id } }) => projet({
    narratif: { ...emptyNarratif(), objets: [objet], presetsPnj: [{ id: 'pnj-de-sonde', base: { id: 'gobelin' }, appearance: { apparencesObjets: { [id]: { id: 'epee' } } } }] },
    scenes: [sceneMinimale({ entities: [
      { id: 'coffre', kind: 'prop', decor: { id: 'coffre' }, pos: { x: 1, y: 1 }, usable: { actions: [
        { id: 'fouiller', flow: { kind: 'effet', effet: { type: 'giveTrapping', objet: { id: id } } } },
        { id: 'ouvrir', label: 'Ouvrir', flow: { kind: 'effet', effet: { type: 'ops', ops: [op] } } },
      ] } },
      { id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 2 }, appearance: { apparencesObjets: { [id]: { id: 'epee' } } } },
    ] })],
  });
  const POSITIONS = [
    ['scenes.0.entities.0.usable.actions.0.flow.effet.objet.id', false],
    [`${CHEMIN_D_OP}.objet.id`, false],
    [`scenes.0.entities.1.appearance.apparencesObjets.${'@'}`, true],
    [`narratif.presetsPnj.0.appearance.apparencesObjets.${'@'}`, true],
  ] as const;
  /** Les repères du parse de mesure vers `id`, aux quatre positions. */
  const reperesVers = (id: string) =>
    jugerSousCatalogue(catalogueDuProcessus(), () => mesureDuParse(projetSchema, document(id))).reperes
      .filter((r) => POSITIONS.some(([chemin]) => r.path.join('.') === chemin.replace('@', id)))
      .map((r) => [r.path.join('.'), r.type, r.parCle])
      .sort();

  it('un objet de la campagne : le projet parse, et chaque position rend un repère LOCAL (`parCle` pour les clés)', () => {
    const r = parserSousCatalogue(projetSchema, document(objet.id), catalogueDuProcessus());
    expect(r.success, r.success ? '' : JSON.stringify(r.error.issues)).toBe(true);
    expect(reperesVers(objet.id)).toEqual(POSITIONS.map(([chemin, parCle]) => [chemin.replace('@', objet.id), 'local:narratif.objets', parCle]).sort());
  });

  it('un id du catalogue : repère du type `trapping`, comme hors portée', () => {
    expect(reperesVers(DU_CATALOGUE)).toEqual(POSITIONS.map(([chemin, parCle]) => [chemin.replace('@', DU_CATALOGUE), 'trapping', parCle]).sort());
  });

  it('un id ni au catalogue ni dans la campagne est refusé au parse, à son chemin', () => {
    const doc = document(objet.id) as { scenes: { entities: { usable?: { actions: { flow: { effet: { objet: { id: string } } } }[] } }[] }[] };
    doc.scenes[0].entities[0].usable!.actions[0].flow.effet.objet.id = 'objet-fantome';
    expect(fautes(doc)).toEqual([
      'scène « scene-1 » › entité « coffre » › utilisable › actions « fouiller » › effet Donner un objet › objet › identifiant :: « objet-fantome » est absent du catalogue des objets de la campagne (collection « narratif.objets » du document).',
    ]);
  });

  it('une clé d’apparence par objet ni au catalogue ni dans la campagne est refusée au parse, à sa clé', () => {
    const doc = document(objet.id) as { scenes: { entities: { appearance?: { apparencesObjets: Record<string, unknown> } }[] }[] };
    doc.scenes[0].entities[1].appearance!.apparencesObjets = { 'objet-fantome': { id: 'epee' } };
    const r = parserSousCatalogue(projetSchema, doc, catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} :: ${i.message}`)).toEqual([
      'scenes.0.entities.1.appearance.apparencesObjets.objet-fantome :: « objet-fantome » est absent du catalogue des objets de la campagne (collection « narratif.objets » du document).',
    ]);
  });

  it('un objet de la campagne donné avec une apparence qu’il n’admet pas : refusé avec le message d’apparence', () => {
    const doc = document(objet.id) as { scenes: { entities: { usable?: { actions: { flow: { effet: Record<string, unknown> } }[] } }[] }[] };
    doc.scenes[0].entities[0].usable!.actions[0].flow.effet.appearance = { id: 'cape' };
    const r = parserSousCatalogue(projetSchema, doc, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} :: ${i.message}`)).toEqual([
      `scenes.0.entities.0.usable.actions.0.flow.effet.appearance.id :: L’objet « ${objet.id} » n’admet pas l’apparence « cape ».`,
    ]);
  });

  it.each([
    ['apparencesObjets null', { appearance: { apparencesObjets: null } }, 'scenes.0.entities.1.appearance.apparencesObjets :: Entrée invalide : record attendu, null reçu'],
    ['apparencesObjets valeur chaîne', { appearance: { apparencesObjets: { [objet.id]: 'epee' } } }, `scenes.0.entities.1.appearance.apparencesObjets.${objet.id} :: Entrée invalide : objet attendu, chaîne de caractères reçu`],
    ['apparencesObjets valeur null', { appearance: { apparencesObjets: { [objet.id]: null } } }, `scenes.0.entities.1.appearance.apparencesObjets.${objet.id} :: Entrée invalide : objet attendu, null reçu`],
    ['Effet giveTrapping appearance chaîne', { effet: { type: 'giveTrapping', objet: { id: objet.id }, appearance: 'cape' } }, 'scenes.0.entities.0.usable.actions.0.flow.effet.appearance :: Entrée invalide : objet attendu, chaîne de caractères reçu'],
  ] as const)('%s : le contrôle sous portée se tait, seule la faute de forme du nœud sort', (_cas, malforme, attendue) => {
    const doc = document(objet.id) as { scenes: { entities: Record<string, unknown>[] }[] };
    const [coffre, pnj] = doc.scenes[0].entities as [{ usable: { actions: { flow: Record<string, unknown> }[] } }, Record<string, unknown>];
    if ('effet' in malforme) coffre.usable.actions[0].flow.effet = malforme.effet;
    else pnj.appearance = malforme.appearance;
    const r = parserSousCatalogue(projetSchema, doc, catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} :: ${i.message}`)).toEqual([attendue]);
  });

  /** Le refus d'absence de `objet` aux quatre positions : une entrée sans id lisible n'en porte aucun. */
  const absentPartout = POSITIONS.map(([chemin]) => `${chemin.replace('@', objet.id)} :: « ${objet.id} » est absent du catalogue des objets de la campagne (collection « narratif.objets » du document).`);
  it.each([
    ['formChoices 5', { ...objet, formChoices: 5 }, ['narratif.objets.0.formChoices :: Entrée invalide : tableau attendu, nombre reçu']],
    ['shape null', { ...objet, shape: null }, ['narratif.objets.0.shape :: Entrée invalide : objet attendu, null reçu']],
    ['entrée null', null, ['narratif.objets.0 :: Entrée invalide : objet attendu, null reçu', ...absentPartout]],
    ['entrée chaîne', objet.id, ['narratif.objets.0 :: Entrée invalide : objet attendu, chaîne de caractères reçu', ...absentPartout]],
  ] as const)('objet de la campagne malformé (%s) : le contrôle sous portée se tait, seule la faute de forme de l’objet sort', (_cas, malforme, attendues) => {
    const doc = document(objet.id) as { narratif: { objets: unknown[] }; scenes: { entities: { usable?: { actions: { flow: { effet: Record<string, unknown> } }[] } }[] }[] };
    doc.narratif.objets = [malforme];
    doc.scenes[0].entities[0].usable!.actions[0].flow.effet.appearance = { id: 'cape' };
    const r = parserSousCatalogue(projetSchema, doc, catalogueDuProcessus());
    expect((r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} :: ${i.message}`)).sort()).toEqual([...attendues].sort());
  });

  /** Les sites de `OBJETS_DU_PROJET` d'un projet, lus par `sitesDeLaPortee`, au format des repères. */
  const sitesDe = (doc: unknown) => jugerSousCatalogue(catalogueDuProcessus(), () => sitesDeLaPortee(projetSchema, doc, OBJETS_DU_PROJET)).map((s) => [s.chemin.join('.'), s.parCle] as const).sort();
  const SITES_DE_L_OBJET = POSITIONS.map(([chemin, parCle]) => [chemin.replace('@', objet.id), parCle] as const).sort();
  type Doc = {
    narratif: { objets: Record<string, unknown>[]; etats: unknown[] };
    scenes: { entities: [{ usable: { actions: { flow: { effet: Record<string, unknown> } }[] } }, { appearance: Record<string, unknown> }] }[];
  };

  it('`sitesDeLaPortee` rend, sur un projet valide, les repères locaux du parse de mesure : mêmes chemins, mêmes `parCle`', () => {
    const doc = document(objet.id);
    const reperes = jugerSousCatalogue(catalogueDuProcessus(), () => mesureDuParse(projetSchema, doc)).reperes.filter((r) => r.type === 'local:narratif.objets').map((r) => [r.path.join('.'), r.parCle] as const).sort();
    expect(sitesDe(doc)).toEqual(reperes);
    expect(sitesDe(doc)).toEqual(SITES_DE_L_OBJET);
  });

  it('un consommable référence un objet de campagne sous toute option d’un `choix`, que son buveur tranche', () => {
    const don = (id: string) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'giveTrapping', objet: { id } }] } });
    const refusDe = (flows: unknown[]) => {
      const consumable = { kind: 'choix', invite: 'Boire ?', options: flows.map((flow, i) => ({ id: `o${i}`, label: `Option ${i}`, flow })) };
      const r = parserSousCatalogue(projetSchema, projet({ narratif: { ...emptyNarratif(), objets: [objetDeCampagne({}, CAT), { ...objetDeCampagne({}, CAT), id: 'potion-de-sonde', consumable }] } }), catalogueDuProcessus());
      return (r.error?.issues ?? []).map((i) => i.path.join('.'));
    };
    expect(refusDe([don(DU_CATALOGUE), don(objet.id), don(DU_CATALOGUE)])).toEqual([]);
  });

  const mesureDeLOp = (doc: unknown) => {
    const { reperes, ops } = jugerSousCatalogue(catalogueDuProcessus(), () => mesureDuParse(projetSchema, doc));
    return {
      reperes: reperes.map((r) => [r.path.join('.'), r.type, r.parCle] as const).filter(([chemin]) => chemin.startsWith(`${CHEMIN_D_OP}.`)).sort(),
      ops: ops.map((chemin) => chemin.join('.')),
    };
  };

  it('le don garde le repère de l’objet local avec celui de son apparence de catalogue', () => {
    const doc = document(objet.id, { op: 'giveTrapping', objet: { id: objet.id }, appearance: { id: 'epee' } });
    expect(mesureDeLOp(doc)).toEqual({
      reperes: [
        [`${CHEMIN_D_OP}.appearance.id`, 'apparence', false],
        [`${CHEMIN_D_OP}.objet.id`, 'local:narratif.objets', false],
      ],
      ops: [CHEMIN_D_OP],
    });
    expect(sitesDe(doc)).toEqual(SITES_DE_L_OBJET);
  });

  it('un don différé conserve le repère local et les chemins des deux opérations', () => {
    const doc = document(objet.id, { op: 'delayed', afterDays: 1, ops: [{ op: 'giveTrapping', objet: { id: objet.id } }] });
    const don = `${CHEMIN_D_OP}.ops.0`;
    const cheminLocal = `${don}.objet.id`;
    expect(mesureDeLOp(doc)).toEqual({
      reperes: [[cheminLocal, 'local:narratif.objets', false]],
      ops: [CHEMIN_D_OP, don],
    });
    expect(sitesDe(doc)).toEqual(SITES_DE_L_OBJET.map(([chemin, parCle]) =>
      [chemin === `${CHEMIN_D_OP}.objet.id` ? cheminLocal : chemin, parCle]).sort());
  });

  it.each([
    ['un état sans `source`', (doc: Doc): void => void doc.narratif.etats.push({ id: 'etat-neuf', label: 'État neuf', forme: { kind: 'membre' } })],
    ['une clé en trop dans l’Effet porteur', (doc: Doc): void => void (doc.scenes[0].entities[0].usable.actions[0].flow.effet.bidon = 1)],
    ['l’objet visé sans `source`', (doc: Doc): void => void delete doc.narratif.objets[0].source],
  ] as const)('projet fautif (%s) : `sitesDeLaPortee` rend les mêmes sites, sans parse', (_cas, fauter) => {
    const doc = structuredClone(document(objet.id)) as unknown as Doc;
    fauter(doc);
    expect(parserSousCatalogue(projetSchema, doc, catalogueDuProcessus()).success).toBe(false);
    expect(sitesDe(doc)).toEqual(SITES_DE_L_OBJET);
  });

  it.each([
    ['apparencesObjets null', (doc: Doc): void => void (doc.scenes[0].entities[1].appearance.apparencesObjets = null), 2],
    ['op null', (doc: Doc): void => void (doc.scenes[0].entities[0].usable.actions[1].flow.effet.ops = [null]), 1],
  ] as const)('valeur malformée (%s) : `sitesDeLaPortee` ne lève pas et la saute', (_cas, malformer, rang) => {
    const doc = structuredClone(document(objet.id)) as unknown as Doc;
    malformer(doc);
    const [chemin, parCle] = POSITIONS[rang];
    expect(sitesDe(doc)).toEqual(SITES_DE_L_OBJET.filter(([c, p]) => c !== chemin.replace('@', objet.id) || p !== parCle));
  });

  it.each([
    ['un autre objet de la campagne', 'autre-objet'],
    ['un id inconnu', 'objet-fantome'],
  ])('sous un objet de la campagne, l’ouvreur intérieur juge seul (%s) : aucun site, une faute, celle du catalogue', (_cas, vise) => {
    const doc = structuredClone(document(objet.id)) as unknown as Doc;
    doc.narratif.objets = [{ ...objet, passive: [{ op: 'giveTrapping', objet: { id: vise } }] }, objetDeCampagne({ id: 'autre-objet' }, CAT)];
    expect(sitesDe(doc)).toEqual(SITES_DE_L_OBJET);
    const r = parserSousCatalogue(projetSchema, doc, catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} :: ${i.message}`)).toEqual([
      `narratif.objets.0.passive.0.objet.id :: « ${vise} » est absent du catalogue des objets (trappings.json).`,
    ]);
  });

  it('`sitesDeLaPortee` lit toute portée : les scènes du paquet de test sont ses repères locaux `scenes`', () => {
    const doc = versDisque(paquetDeTest);
    const reperes = jugerSousCatalogue(catalogueDuProcessus(), () => mesureDuParse(projetSchema, doc)).reperes.filter((r) => r.type === 'local:scenes').map((r) => r.path.join('.')).sort();
    expect(reperes.length).toBeGreaterThan(0);
    expect(sitesDeLaPortee(projetSchema, doc, SCENES_DU_PROJET).map((s) => s.chemin.join('.')).sort()).toEqual(reperes);
  });
});

describe('références de campagne dans la scène, les dotations et les objets embarqués', () => {
  const objet = objetDeCampagne({}, CAT);
  const arme = objetDeCampagne({ id: 'arme-enchantee' }, CAT);
  const don = (id: string) => ({ op: 'giveTrapping', objet: { id: id } });
  const feuille = (effet: Jouet) => ({ kind: 'effet', effet });
  const ops = (...operations: Jouet[]) => ({ type: 'ops', ops: operations });
  const touche = (op: Jouet) => ({ trigger: 'onHit', on: 'victime', flow: feuille(ops(op)) });
  const invocation = (id: string, chooseForm = false) => ({ op: 'grantWeapon', label: 'Arme invoquée', damage: 3, objet: { id }, chooseForm });
  const pnj = (champs: Jouet) => ({ id: 'pnj', kind: 'personnage', pos: { x: 1, y: 1 }, ...champs });
  const action = (effet: Jouet) => ({
    id: 'coffre', kind: 'prop', decor: { id: 'coffre' }, pos: { x: 2, y: 2 },
    usable: { actions: [{ id: 'ouvrir', label: 'Ouvrir', flow: feuille(effet) }] },
  });
  const document = (id: string) => projet({
    narratif: {
      ...emptyNarratif(),
      objets: [objet, { ...arme, onHitEffects: [touche(don(id))] }],
      presetsPnj: [{ id: 'preset', base: { id: 'humain' }, profil: { trappings: [{ id, count: { fixed: 2 } }] } }],
    },
    scenes: [sceneMinimale({ entities: [pnj({ presetId: 'preset', inventaire: { [id]: true } }), action(ops(invocation(id)))] })],
  });
  const sites = (id: string) => [
    { chemin: ['narratif', 'objets', 1, 'onHitEffects', 0, 'flow', 'effet', 'ops', 0, 'objet', 'id'], id, parCle: false },
    { chemin: ['narratif', 'presetsPnj', 0, 'profil', 'trappings', 0, 'id'], id, parCle: false },
    { chemin: ['scenes', 0, 'entities', 0, 'inventaire', id], id, parCle: true },
    { chemin: ['scenes', 0, 'entities', 1, 'usable', 'actions', 0, 'flow', 'effet', 'ops', 0, 'objet', 'id'], id, parCle: false },
  ];

  const lire = (doc: unknown) =>
    jugerSousCatalogue(catalogueDuProcessus(), () => sitesDeLaPortee(projetSchema, doc, OBJETS_DU_PROJET)).slice().sort((a, b) => a.chemin.join('.').localeCompare(b.chemin.join('.')));

  it('les quatre références sont suivies au renommage et refusent un retrait, y compris la clé d’inventaire', () => {
    const edite = parseProject(document(objet.id));
    expect(lire(edite)).toEqual(sites(objet.id));
    expect(retireDuProjet(edite, { registre: 'objets', id: objet.id }, catalogueDuProcessus())).toBe(edite);
    const nouveau = 'possession-renommee';
    const renomme = renommeAuProjet(edite, { registre: 'objets', id: objet.id }, nouveau, catalogueDuProcessus());
    expect(renomme.narratif.objets[0].id).toBe(nouveau);
    expect(renomme.scenes[0].entities[0].inventaire).toEqual({ [nouveau]: true });
    expect(lire(renomme)).toEqual(sites(nouveau));
    expect(retireDuProjet(renomme, { registre: 'objets', id: nouveau }, catalogueDuProcessus())).toBe(renomme);
    expect(() => parseProject(renomme)).not.toThrow();
  });

  it('un objet absent ou un service embarqué laisse quatre références refusées à leurs chemins', () => {
    const fantome = 'objet-absent';
    const service = document(objet.id);
    (service.narratif as { objets: Jouet[] }).objets[0] = { ...objet, service: true };
    for (const [id, doc] of [[fantome, document(fantome)], [objet.id, service]] as const) {
      const r = parserSousCatalogue(projetSchema, doc, catalogueDuProcessus());
      expect(r.success).toBe(false);
      expect(r.success ? [] : r.error.issues.map((i) => i.path.join('.')).sort()).toEqual(sites(id).map((s) => s.chemin.join('.')));
    }
  });

  it('le Bestiaire et le preset mesurent la possession typée et la dotation directe dans leurs portées propres', () => {
    const monture = { type: 'creature', id: 'cheval-de-guerre-leger' };
    const fiche = { ...findCreatureById('humain')!, trappings: [monture, { id: 'arme-simple' }] };
    const reperes = jugerSousCatalogue(catalogueDuProcessus(), () => mesureDuParse(bestiaire, [fiche])).reperes.filter((r) => r.path.includes('trappings'));
    expect(reperes.map((r) => r.type)).toEqual(['creature', 'trapping']);

    const prefixe = ['narratif', 'presetsPnj', 0, 'profil', 'trappings'] as const;
    const paquet = (dotation: Jouet) => projet({
      narratif: { ...emptyNarratif(), objets: [objet], presetsPnj: [{ id: 'preset', base: { id: 'humain' }, profil: { trappings: [monture, dotation] } }] },
    });
    const doc = paquet({ id: objet.id });
    expect(jugerSousCatalogue(catalogueDuProcessus(), () => mesureDuParse(projetSchema, doc)).reperes.filter((r) => r.path.includes('trappings')).map((r) => r.type))
      .toEqual(['creature', 'local:narratif.objets']);
    const noeudsDeMonture = noeudsAuChemin(projetSchema, doc, [...prefixe, 0, 'id']);
    expect(noeudsDeMonture.map(declarationDeFeuilleDId).filter((d) => d !== undefined)).toEqual([{ type: 'creature' }]);
    const choixDeMonture = noeudsDeMonture.flatMap((n) => (choixDuNoeud(n) ?? []).map((c) => c.valeur));
    expect(choixDeMonture).toContain(monture.id);
    expect(choixDeMonture).not.toContain('arme-simple');
    const r = parserSousCatalogue(projetSchema, paquet({ id: 'possession-pendante' }), catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((i) => i.path)).toEqual([[...prefixe, 1, 'id']]);
    const armure = paquet({ id: objet.id, decritLeTraitArmure: true });
    expect(parserSousCatalogue(projetSchema, armure, catalogueDuProcessus()).success).toBe(false);
    expect(sitesDeLaPortee(projetSchema, armure, OBJETS_DU_PROJET)).toEqual([]);
  });

  it('la même entrée dans le catalogue autonome refuse un don local dans son effet à la touche', () => {
    const local = { ...arme, onHitEffects: [touche(don(objet.id))] };
    const global = { ...arme, onHitEffects: [touche(don('arme-simple'))] };
    expect(parserSousCatalogue(catalogueDesObjets, [global], catalogueDuProcessus()).success).toBe(true);
    const r = parserSousCatalogue(catalogueDesObjets, [local, objet], catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.success ? [] : r.error.issues.map((i) => i.path)).toEqual([[0, 'onHitEffects', 0, 'flow', 'effet', 'ops', 0, 'objet', 'id']]);
  });

  it.each([
    ['passive', [don(objet.id)]],
    ['passifDArme', [don(objet.id)]],
    ['onHitEffects', [touche({ op: 'augmentWeapon', passive: [don(objet.id)] })]],
  ] as const)('la référence dans %s garde le catalogue seul pour un canal passif', (champ, contenu) => {
    const r = parserSousCatalogue(projetSchema, projet({ narratif: { ...emptyNarratif(), objets: [objet, { ...arme, [champ]: contenu }] } }), catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.success ? [] : r.error.issues.map((i) => [i.path.slice(0, 4), i.message])).toEqual([
      [['narratif', 'objets', 1, champ], expect.stringContaining('est absent du catalogue des objets (trappings.json)')],
    ]);
  });

  it('les flux d’un objet porté suivent le renommage et refusent le retrait dans le projet seul', () => {
    const porteuse = { ...arme, effects: [touche(don(objet.id))], consumable: feuille(ops(don(objet.id))) };
    const edite = parseProject(projet({ narratif: { ...emptyNarratif(), objets: [objet, porteuse] } }));
    const positions = (doc: unknown) => jugerSousCatalogue(catalogueDuProcessus(), () => sitesDeLaPortee(projetSchema, doc, OBJETS_DU_PROJET))
      .map(({ chemin, id }) => ({ chemin: chemin.join('.'), id })).sort((a, b) => a.chemin.localeCompare(b.chemin));
    const sites = (id: string) => [
      { chemin: 'narratif.objets.1.consumable.effet.ops.0.objet.id', id },
      { chemin: 'narratif.objets.1.effects.0.flow.effet.ops.0.objet.id', id },
    ];
    expect(positions(edite)).toEqual(sites(objet.id));
    expect(retireDuProjet(edite, { registre: 'objets', id: objet.id }, catalogueDuProcessus())).toBe(edite);
    const nouveau = 'possession-renommee';
    const renomme = renommeAuProjet(edite, { registre: 'objets', id: objet.id }, nouveau, catalogueDuProcessus());
    expect(positions(renomme)).toEqual(sites(nouveau));
    expect(() => parseProject(renomme)).not.toThrow();

    const catalogue = parserSousCatalogue(catalogueDesObjets, [porteuse, objet], catalogueDuProcessus());
    expect(catalogue.success ? [] : catalogue.error.issues.map((issue) => issue.path.join('.')).sort()).toEqual([
      '0.consumable.effet.ops.0.objet.id', '0.effects.0.flow.effet.ops.0.objet.id',
    ]);
  });

  it.each(['consumable', 'effects'] as const)('%s d’un objet de campagne nomme l’enjeu du Test, même pour donner un objet du catalogue', (champ) => {
    const racine = {
      kind: 'test', test: { characteristic: 'endurance' },
      reussite: feuille(ops(don('arme-simple'))), echec: { kind: 'sequence', etapes: [] },
    };
    const porteur = (flow: typeof racine) => ({
      ...arme, [champ]: champ === 'effects' ? [{ trigger: 'onTurnStart', on: 'soi', flow }] : flow,
    });
    const documentPorteur = (flow: typeof racine) => projet({
      narratif: { ...emptyNarratif(), objets: [porteur(flow)] },
    });
    expect(parserSousCatalogue(catalogueDesObjets, [porteur(racine)], catalogueDuProcessus()).success).toBe(true);
    const r = parserSousCatalogue(projetSchema, documentPorteur(racine), catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual([
      [champ === 'effects' ? 'narratif.objets.0.effects.0.flow.test.stake' : 'narratif.objets.0.consumable.test.stake',
        expect.stringContaining('déclarer son enjeu')],
    ]);
    const testNomme = { ...racine.test, stake: { authored: 'Obtenir l’arme promise.' } };
    expect(parserSousCatalogue(projetSchema, documentPorteur({ ...racine, test: testNomme }), catalogueDuProcessus()).success).toBe(true);
  });

  it('le Test d’un Flow porté par un effet du consumable nomme aussi son enjeu', () => {
    const vide = { kind: 'sequence', etapes: [] };
    const porteur = (test: Jouet) => projet({
      narratif: {
        ...emptyNarratif(),
        objets: [{ ...arme, consumable: feuille(ops({ op: 'augmentWeapon', onHitEffects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'test', test, reussite: vide, echec: vide } }] })) }],
      },
    });
    const r = parserSousCatalogue(projetSchema, porteur({ characteristic: 'endurance' }), catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual([
      ['narratif.objets.0.consumable.effet.ops.0.onHitEffects.0.flow.test.stake', 'Le Test d’un objet de campagne doit déclarer son enjeu.'],
    ]);
    expect(parserSousCatalogue(projetSchema, porteur({ characteristic: 'endurance', stake: { authored: 'Frapper juste.' } }), catalogueDuProcessus()).success).toBe(true);
  });

  it('un Test imbriqué se refuse à un effet d’objet en fin de Round (#5172)', () => {
    const test = {
      kind: 'test', test: { characteristic: 'endurance', stake: { authored: 'Obtenir l’arme promise.' } },
      reussite: feuille(ops(don(objet.id))), echec: { kind: 'sequence', etapes: [] },
    };
    const withRoundEnd = (flow: unknown) => projet({
      narratif: { ...emptyNarratif(), objets: [objet, { ...arme, effects: [{ trigger: 'onRoundEnd', on: 'soi', flow }] }] },
    });
    expect(parserSousCatalogue(projetSchema, withRoundEnd(test), catalogueDuProcessus()).success).toBe(true);
    const r = parserSousCatalogue(projetSchema, withRoundEnd({ kind: 'sequence', etapes: [test] }), catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual([
      ['narratif.objets.1.effects.0.flow', expect.stringContaining('à la racine du flux')],
    ]);
  });

  describe('déclenchement d’un objet porté qui référence un objet local', () => {
    const documentPorteur = (effet: Jouet) => projet({
      narratif: { ...emptyNarratif(), objets: [objet, { ...arme, effects: [effet] }] },
    });
    const avecDon = (trigger: string, id: string, optional: boolean, gratuite: boolean) => ({
      trigger, on: 'soi', optional,
      flow: feuille(ops(don(id), ...(gratuite ? [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] : []))),
    });

    it.each(['onTurnStart', 'onHit'] as const)('%s refuse la référence facultative sans chemin de jeu', (trigger) => {
      const r = parserSousCatalogue(projetSchema, documentPorteur(avecDon(trigger, objet.id, true, false)), catalogueDuProcessus());
      expect(r.success ? [] : r.error.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual([
        ['narratif.objets.1.effects.0.flow.effet.ops.0.objet.id', expect.stringContaining('n’ouvre pas de choix')],
      ]);
      const global = avecDon(trigger, 'arme-simple', true, false);
      expect(parserSousCatalogue(projetSchema, documentPorteur(global), catalogueDuProcessus()).success).toBe(true);
      expect(parserSousCatalogue(catalogueDesObjets, [{ ...arme, effects: [global] }], catalogueDuProcessus()).success).toBe(true);
    });

    it.each(['onTurnStart', 'onCrit'] as const)('%s refuse la réaction gratuite à son déclencheur, référence locale ou globale', (trigger) => {
      for (const id of [objet.id, 'arme-simple']) {
        const r = parserSousCatalogue(projetSchema, documentPorteur(avecDon(trigger, id, false, true)), catalogueDuProcessus());
        expect(r.success ? [] : r.error.issues.map((issue) => [issue.path.join('.'), issue.message])).toEqual([
          ['narratif.objets.1.effects.0.trigger', expect.stringContaining('« grantFreeAttack » ne se joue qu’à')],
        ]);
      }
    });

    it.each(['onHit', 'onCharged'] as const)('%s admet le don local et la réaction gratuite', (trigger) => {
      expect(parserSousCatalogue(projetSchema, documentPorteur(avecDon(trigger, objet.id, false, true)), catalogueDuProcessus()).success).toBe(true);
    });

    it('le début du Tour peut donner directement ou laisser le porteur choisir avant un Test', () => {
      expect(parserSousCatalogue(projetSchema, documentPorteur(avecDon('onTurnStart', objet.id, false, false)), catalogueDuProcessus()).success).toBe(true);
      const avecTest = {
        trigger: 'onTurnStart', on: 'soi', optional: true,
        flow: {
          kind: 'test', test: { characteristic: 'endurance', stake: { authored: 'Obtenir l’arme promise.' } },
          reussite: feuille(ops(don(objet.id))), echec: { kind: 'sequence', etapes: [] },
        },
      };
      expect(parserSousCatalogue(projetSchema, documentPorteur(avecTest), catalogueDuProcessus()).success).toBe(true);
    });
  });

  it.each([
    [{ categorie: 'trapping' }, 'onHit', 'arme de campagne maniable'],
    [{ service: true }, 'onHit', 'arme de campagne maniable'],
    [{ qualities: [{ id: 'equipe' }] }, 'onHit', 'arme de campagne maniable'],
    [{}, 'onRoundEnd', 'ne reçoit pas l’arme du coup'],
    [{}, 'onHorloge', 'ne reçoit pas l’arme du coup'],
  ] as const)('une référence locale à la touche exige un porteur et un déclencheur jouables (%j, %s)', (champs, trigger, refus) => {
    const projetAvecDon = (id: string) => projet({
      narratif: { ...emptyNarratif(), objets: [objet, { ...arme, ...champs, onHitEffects: [{ ...touche(don(id)), trigger, ...(trigger === 'onHorloge' ? { tousLes: { jours: 1 } } : {}) }] }] },
    });
    expect(parserSousCatalogue(projetSchema, projetAvecDon('arme-simple'), catalogueDuProcessus()).success).toBe(true);
    const r = parserSousCatalogue(projetSchema, projetAvecDon(objet.id), catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((i) => [i.path, i.message])).toEqual([
      [sites(objet.id)[0].chemin, expect.stringContaining(refus)],
    ]);
  });

  it.each([
    ['un filtre de tir sur une arme de mêlée', (id: string) => ({ ...touche(don(id)), attackType: 'distance' }), 'type d’attaque'],
    ['un effet d’augmentation sans arme', (id: string) => touche({
      op: 'augmentWeapon', onHitEffects: [{ ...touche(don(id)), trigger: 'onHorloge', tousLes: { jours: 1 } }],
    }), 'ne reçoit pas l’arme du coup'],
    ['un effet d’invocation sans arme', (id: string) => touche({
      op: 'grantWeapon', label: 'Invocation', damage: 2, onHitEffects: [{ ...touche(don(id)), trigger: 'onHorloge', tousLes: { jours: 1 } }],
    }), 'ne reçoit pas l’arme du coup'],
    ['un filtre de tir sur une arme invoquée', (id: string) => touche({
      op: 'grantWeapon', label: 'Invocation', damage: 2, onHitEffects: [{ ...touche(don(id)), attackType: 'distance' }],
    }), 'type d’attaque'],
  ] as const)('%s ne donne pas d’objet de campagne', (_cas, effet, cause) => {
    const projetAvecDon = (id: string) => projet({
      narratif: { ...emptyNarratif(), objets: [objet, { ...arme, onHitEffects: [effet(id)] }] },
    });
    expect(parserSousCatalogue(projetSchema, projetAvecDon('arme-simple'), catalogueDuProcessus()).success).toBe(true);
    const r = parserSousCatalogue(projetSchema, projetAvecDon(objet.id), catalogueDuProcessus());
    expect(r.success ? [] : r.error.issues.map((i) => [i.path.slice(-1)[0], i.message])).toEqual([
      ['id', expect.stringContaining(cause)],
    ]);
  });

  it.each([
    { pick: 1, of: [{ id: objet.id }, { id: 'arme-simple' }] },
    { pick: 1, of: [{ lot: [{ id: objet.id }, { id: 'arme-simple' }] }, { id: 'arme-simple' }] },
    { id: objet.id, decritLeTraitArmure: true },
  ])('une dotation de choix, de lot ou liée au Trait Armure conserve sa référence fermée (%j)', (dotation) => {
    const r = parserSousCatalogue(projetSchema, projet({
      narratif: { ...emptyNarratif(), objets: [objet], presetsPnj: [{ id: 'preset', base: { id: 'humain' }, profil: { trappings: [dotation] } }] },
    }), catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.success ? [] : r.error.issues.map((i) => i.path.slice(0, 5))).toContainEqual(['narratif', 'presetsPnj', 0, 'profil', 'trappings']);
  });

  it.each([
    [objet, true, 'Une forme fixe de campagne est incompatible avec le choix de la forme.'],
    [{ ...objet, shape: undefined }, false, 'L’objet de campagne choisi doit déclarer une forme.'],
  ] as const)('une forme locale fixe déclare une apparence réellement appliquée (%j)', (modele, chooseForm, refus) => {
    const r = parserSousCatalogue(projetSchema, projet({
      narratif: { ...emptyNarratif(), objets: [modele] },
      scenes: [sceneMinimale({ entities: [action(ops(invocation(modele.id, chooseForm)))] })],
    }), catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.success ? [] : r.error.issues.map((i) => i.message)).toEqual([refus]);
  });

  it.each([
    [pnj({ creature: { id: 'humain' }, postes: [{ engin: { id: objet.id } }] }), 'postes.0.engin.id', 'siege-engines.json'],
    [pnj({ creature: { id: 'humain' }, postes: [{ engin: { id: 'baliste' }, munitions: { [objet.id]: 1 } }] }), 'postes.0.munitions.' + objet.id, 'ammunition'],
    [pnj({ creature: { id: 'humain' }, postes: [{ engin: { id: 'baliste' }, munitions: { 'carreau-de-baliste': 1 }, selectedAmmo: { id: objet.id } }] }), 'postes.0.selectedAmmo.id', 'ammunition'],
    [pnj({ engin: { id: objet.id } }), 'engin.id', 'siege-engines.json'],
    [action({ type: 'setVessel', navire: { id: 'cogue' }, provisions: 1, vivre: { id: objet.id } }), 'usable.actions.0.flow.effet.vivre.id', 'trappings.json'],
    [action({ type: 'adjustVessel', provisions: 1, vivre: { id: objet.id } }), 'usable.actions.0.flow.effet.vivre.id', 'trappings.json'],
    [action(ops({ op: 'provisions', rations: 1, vivre: { id: objet.id } })), 'usable.actions.0.flow.effet.ops.0.vivre.id', 'trappings.json'],
    [action(ops({ op: 'provisions', jours: 1, vivre: { id: objet.id } })), 'usable.actions.0.flow.effet.ops.0.vivre.id', 'trappings.json'],
  ] as const)('les postes, corps de siège et vivres gardent leurs catalogues (%j)', (entite, suffixe, catalogue) => {
    const r = parserSousCatalogue(projetSchema, projet({
      narratif: { ...emptyNarratif(), objets: [objet] },
      scenes: [sceneMinimale({ entities: [entite] })],
    }), catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.success ? [] : r.error.issues.map((i) => [i.path.join('.'), i.message]))
      .toContainEqual([`scenes.0.entities.0.${suffixe}`, expect.stringContaining(catalogue)]);
  });
});

describe('références des bâtiments et des ancres de bataille', () => {
  const salle = { id: 'salle', label: 'Salle', area: { kind: 'rect', x: 0, y: 0, w: 2, h: 2 } };
  const avecUnePiece = (roomZoneIds: string[]) => projet({
    scenes: [sceneMinimale({
      effectZones: [{ ...salle, presentation: 'interior' }, { ...salle, id: 'cour', presentation: 'exterior' }],
      architecture: [{
        id: 'maison', masses: [],
        storeys: [{ id: 'rdc', z: 0, parts: [], roomZoneIds }],
        facades: [{ id: 'face', z: 0, edges: [], appearance: 'crepi', roomZoneIds }],
      }],
    })],
  });

  it('l’étage et la façade désignent les pièces intérieures de leur scène', () => {
    const doc = avecUnePiece(['salle']);
    expect(parserSousCatalogue(projetSchema, doc, catalogueDuProcessus()).success).toBe(true);
    const paths = jugerSousCatalogue(catalogueDuProcessus(), () => mesureDuParse(projetSchema, doc)).reperes
      .filter((repere) => repere.type === 'local:effectZones').map((repere) => repere.path.join('.')).sort();
    expect(paths).toEqual([
      'scenes.0.architecture.0.facades.0.roomZoneIds.0',
      'scenes.0.architecture.0.storeys.0.roomZoneIds.0',
    ]);
  });

  it.each(['inconnue-1615', 'cour'])('refuse la référence de pièce %s sur ses deux porteurs', (id) => {
    const r = parserSousCatalogue(projetSchema, avecUnePiece([id]), catalogueDuProcessus());
    expect(r.error?.issues).toEqual([
      expect.objectContaining({ path: ['scenes', 0, 'architecture', 0, 'storeys', 0, 'roomZoneIds', 0], message: expect.stringContaining(id) }),
      expect.objectContaining({ path: ['scenes', 0, 'architecture', 0, 'facades', 0, 'roomZoneIds', 0], message: expect.stringContaining(id) }),
    ]);
  });

  it('une bataille résout chaque scène du pool, de la situation et des clés de rencontre', () => {
    const avecBataille = (bataille: Jouet) => projet({ scenes: [sceneMinimale({
      encounters: [{ id: 'milice' }],
      triggers: [{
        id: 'bataille', rect: { x: 0, y: 0, w: 1, h: 1 },
        flow: { kind: 'effet', effet: { type: 'startMassBattle', battle: { puissanceAlliee: 30, puissanceEnnemie: 40, ...bataille } } },
      }],
    })] });
    const doc = avecBataille({ scenes: ['charge'], situations: [['motivation']], sceneEncounters: { charge: { id: 'milice' } } });
    expect(parserSousCatalogue(projetSchema, doc, catalogueDuProcessus()).success).toBe(true);
    const r = parserSousCatalogue(projetSchema, avecBataille({
      scenes: ['planification'], situations: [['inconnue-1615']], sceneEncounters: { planification: { id: 'milice' } },
    }), catalogueDuProcessus());
    expect(r.error?.issues.map((issue) => issue.path.slice(-3).join('.'))).toEqual(
      expect.arrayContaining(['battle.scenes.0', 'situations.0.0', 'battle.sceneEncounters.planification']),
    );
  });

  it('une ancre résout une Scène de Round, pas une autre activité', () => {
    const avecAncre = (sceneId: string) => projet({ scenes: [sceneMinimale({ stations: [{ sceneId, pos: { x: 0, y: 0 } }] })] });
    expect(parserSousCatalogue(projetSchema, avecAncre('charge'), catalogueDuProcessus()).success).toBe(true);
    const r = parserSousCatalogue(projetSchema, avecAncre('planification'), catalogueDuProcessus());
    expect(r.error?.issues).toEqual([
      expect.objectContaining({ path: ['scenes', 0, 'stations', 0, 'sceneId'], message: expect.stringContaining('activities.json?sceneKind') }),
    ]);
  });
});
