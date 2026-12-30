import { describe, expect, expectTypeOf, it } from 'vitest';
import { z } from 'zod';
import { nommerChamps, metaDesChamps, nommerNoeud, nomDeNoeud, type MetaDesChamps } from './meta';
import { cheminLisible, DEFS_DE_DOCUMENT, lieuDe, validateDocument } from '../validate';
import { sceneSchema, restPlacesSchema } from '../defs-scenes/scene';
import { proseNommee, declarationProseNommee } from './prose';
import { mesurerCheminsNommes } from '../../../../scripts/guards/lib/cheminsNommes.mts';
import { emptyNarratif } from '../../../noyau/monde/campaignNarratif';
import { parseProject, ProjetRefuse } from '../../../noyau/documentDeProjet';
import { validateScene } from '../../../noyau/validateScene';
import { refusDeLaPorteDuProjet } from '../../../noyau/persistance/refusDeLaPorte';
import { gameOpSchema } from './mecanique/declarationsRecursives';
import { listeCle } from './collection-cle';
import { document } from './document';
import { defDe, ouverts } from './descente';
import { enumNomme } from './valeurs/enums';
import { fragmentBlocsSchema } from './valeurs/source';
import { fragmentCelluleSchema, descRefSchema } from './valeurs/prose';
import { castingNumberModSchema } from './valeurs/incantation';
import { detailRecipeSchema } from './valeurs/variantes';
import { combatFeatureSchema } from './valeurs/combat';
import { effectSchema, libelleEffet } from '../defs-scenes/effets';
import { placeServiceSchema } from '../defs-scenes/worldmap';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { parserSousCatalogue } from '../catalogue/references';
import { emptyScene } from '../../../noyau/monde/sceneNeuve';

const cat = catalogueDuProcessus();

const sceneJouet = () => {
  const scene = emptyScene('scene-test', 4, 4);
  scene.id = 'scene-jouet';
  scene.entities.push({ id: 'départ', kind: 'heroStart', pos: { x: 1, y: 1 } });
  return scene;
};
const projetJouet = () => ({ type: 'projet', id: 'jouet', label: 'Jouet', versionContenu: 1, maison: 'fixture', narratif: emptyNarratif(), scenes: [sceneJouet()] });

describe('chemins nommés par leur schéma', () => {
  it('couvre tous les objets atteints, charges dynamiques comprises', () => {
    const mesure = mesurerCheminsNommes(DEFS_DE_DOCUMENT.map(def => def.schema), cat);
    console.log(JSON.stringify({ objets: mesure.objets, champs: mesure.champs, fautes: mesure.fautes }));
    expect(mesure.fautes).toEqual([]);
    expect(DEFS_DE_DOCUMENT.length).toBeGreaterThanOrEqual(128);
    expect(mesure.objets).toBeGreaterThanOrEqual(1123);
    expect(mesure.champs).toBeGreaterThanOrEqual(5937);
    expect(mesure.chemins.some(c => c.includes('^'))).toBe(true);
    expect(mesure.chemins.some(c => c.includes('profil'))).toBe(true);
  });
  it('nomme un champ absent par son parent', () => {
    const schema = nommerChamps(z.strictObject({ texte: z.string() }), { texte: { label: 'texte attendu' } });
    expect(cheminLisible(lieuDe(schema, {}, ['texte'], cat))).toBe('texte attendu');
  });
  it('refuse les métas absentes et orphelines', () => {
    expect(() => nommerChamps(z.strictObject({ texte: z.string() }), {} as never)).toThrow('texte');
    expect(() => nommerChamps(z.strictObject({}), { texte: { label: 'texte' } } as never)).toThrow('texte');
  });
  it('rend un total seulement lorsque la lecture exige les métas', () => {
    const schema = nommerChamps(z.strictObject({ texte: z.string() }), { texte: { label: 'texte attendu' } });
    expectTypeOf(metaDesChamps(schema)).toEqualTypeOf<MetaDesChamps<typeof schema.shape> | undefined>();
    expectTypeOf(metaDesChamps(schema, { exigees: true })).toEqualTypeOf<MetaDesChamps<typeof schema.shape>>();
    expect(metaDesChamps(schema, { exigees: true })).toEqual({ texte: { label: 'texte attendu' } });
  });
  it('refuse les métas exigées perdues par clone ou remplacées', () => {
    const schema = nommerChamps(z.strictObject({ texte: z.string() }), { texte: { label: 'texte attendu' } });
    for (const sansMetas of [z.strictObject({ texte: z.string() }), schema.clone(defDe(schema) as Parameters<typeof schema.clone>[0]), schema.meta({ champs: undefined })]) {
      expect(metaDesChamps(sansMetas)).toBeUndefined();
      expect(() => metaDesChamps(sansMetas, { exigees: true })).toThrow('métas de champs absentes');
    }
  });
  it('contrôle les champs manquants, vides et orphelins en lecture exigée', () => {
    const schema = nommerChamps(z.strictObject({ texte: z.string() }), { texte: { label: 'texte attendu' } });
    for (const champs of [{}, { texte: { label: ' ' } }, { texte: { label: 'texte attendu' }, autre: { label: 'autre' } }]) {
      const remplace = schema.meta({ champs });
      expect(metaDesChamps(remplace)).toEqual(champs);
      expect(() => metaDesChamps(remplace, { exigees: true })).toThrow();
    }
  });
  it('porte le journal récursif, sans traduction locale', () => {
    const scene = { type: 'scene', id: 's', label: 'Scène', dimensions: { w: 1, h: 1 }, tiles: [], entities: [], triggers: [{ id: 'trig-0', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'journal', desc: '' } }] } }] };
    const faute = validateDocument(sceneSchema, scene, cat)?.find(f => f.chemin[f.chemin.length - 1] === 'desc');
    expect(faute).toBeDefined();
    expect(cheminLisible(faute!.lieu)).toBe('déclencheur « trig-0 » › étape 1 › effet Journal › texte');
  });
  const journalVide = () => ({ kind: 'effet', effet: { type: 'journal', desc: '' } });
  const lieuxDeJournaux = (flow: unknown) => {
    const scene = { type: 'scene', id: 's', label: 'Scène', dimensions: { w: 1, h: 1 }, tiles: [], entities: [], triggers: [{ id: 'trig-0', rect: { x: 0, y: 0, w: 1, h: 1 }, flow }] };
    const fautes = validateDocument(sceneSchema, scene, cat)!.filter(f => f.chemin[f.chemin.length - 1] === 'desc');
    expect(fautes).toHaveLength(2);
    return fautes.map(f => cheminLisible(f.lieu));
  };
  it('distingue les deux branches conditionnelles des vrais Journal vides', () => {
    const lieux = lieuxDeJournaux({ kind: 'si', condition: { kind: 'always' }, alors: journalVide(), sinon: journalVide() });
    expect(lieux).toEqual(['déclencheur « trig-0 » › alors › effet Journal › texte', 'déclencheur « trig-0 » › sinon › effet Journal › texte']);
  });
  it('distingue les options d’un choix des vrais Journal vides', () => {
    const lieux = lieuxDeJournaux({ kind: 'choix', invite: 'Choisir', options: [{ id: 'oui', label: 'Oui', flow: journalVide() }, { id: 'non', label: 'Non', flow: journalVide() }] });
    expect(lieux).toEqual(['déclencheur « trig-0 » › option 1 › effet Journal › texte', 'déclencheur « trig-0 » › option 2 › effet Journal › texte']);
  });
  it('conserve la déclaration de prose composée', () => {
    const schema = proseNommee(nommerChamps(z.strictObject({ id: z.string() }), { id: { label: 'identifiant' } }), 'narratif.documents[].prose');
    expect(declarationProseNommee(schema)).toBeDefined();
    expect(metaDesChamps(schema)).toMatchObject({ id: { label: 'identifiant' }, prose: { label: 'texte' }, source: { label: 'source' } });
  });

  it('nomme les listes sans clé et celles dont la clé manque', () => {
    const enfant = nommerNoeud(nommerChamps(z.strictObject({ id: z.string(), texte: z.string() }), { id: { label: 'identifiant' }, texte: { label: 'texte' } }), { element: 'réponse' });
    const simple = nommerChamps(z.strictObject({ choix: z.array(enfant) }), { choix: { label: 'réponses' } });
    const cle = nommerChamps(z.strictObject({ choix: listeCle(enfant, 'id') }), { choix: { label: 'réponses' } });
    for (const schema of [simple, cle]) expect(cheminLisible(lieuDe(schema, { choix: [{}] }, ['choix', 0, 'texte'], cat))).toBe('réponse 1 › texte');
    expect(cheminLisible(lieuDe(cle, { choix: [{ id: 'r-1' }] }, ['choix', 0, 'texte'], cat))).toBe('réponse « r-1 » › texte');
  });
  it('nomme la clé d’un record à clés nommées par le nom de sa valeur', () => {
    const schema = nommerChamps(z.strictObject({ poids: z.record(enumNomme({ vite: 'Vitesse' }, { vite: 'Sa vitesse.' }), z.number()) }), { poids: { label: 'poids' } });
    expect(cheminLisible(lieuDe(schema, { poids: {} }, ['poids', 'vite'], cat))).toBe('poids › Vitesse');
  });
  it('garde une enveloppe fautive, masque seulement une enveloppe intermédiaire', () => {
    const schema = nommerChamps(z.strictObject({ flow: nommerChamps(z.strictObject({ texte: z.string() }), { texte: { label: 'texte' } }) }), { flow: { label: 'enchaînement', transparent: true } });
    expect(cheminLisible(lieuDe(schema, {}, ['flow'], cat))).toBe('enchaînement');
    expect(cheminLisible(lieuDe(schema, {}, ['flow', 'texte'], cat))).toBe('texte');
    expect(cheminLisible(lieuDe(schema, {}, ['clé-étrangère'], cat))).toBe('champ inconnu « clé-étrangère »');
    const variantes = z.union([schema, nommerChamps(z.strictObject({ flow: schema.shape.flow }), { flow: { label: 'enchaînement' } })]);
    expect(cheminLisible(lieuDe(variantes, {}, ['flow', 'texte'], cat))).toBe('enchaînement › texte');
  });
  it('reprend le sens des noms au propriétaire des champs', () => {
    for (const [schema, chemin, nom] of [
      [descRefSchema, ['ch'], 'chapitre'],
      [fragmentBlocsSchema, ['sum'], 'empreinte'],
      [fragmentCelluleSchema, ['sum'], 'empreinte'],
      [castingNumberModSchema, ['round'], 'arrondi'],
      [detailRecipeSchema, ['courses'], 'rangs'],
      [restPlacesSchema, ['maison'], 'chez soi'],
      [sceneSchema, ['rest', 'maison'], 'repos › chez soi'],
      [placeServiceSchema, ['rest', 'qualiteDuRepos'], 'repos › qualité'],
    ] as const) expect(cheminLisible(lieuDe(schema, {}, chemin, cat))).toBe(nom);
    for (const cle of ['focusNoMiscastOnDouble', 'castNoMiscastOnDouble']) {
      expect(cheminLisible(lieuDe(combatFeatureSchema, {}, [cle], cat))).toMatch(/^aucune Imparfaite sur un double réussi /);
    }
  });
  it('dérive chaque nom d’effet de son titre court propriétaire', () => {
    const noeuds = ouverts([effectSchema], {}).filter(noeud => defDe(noeud)?.type === 'object');
    expect(noeuds.length).toBeGreaterThanOrEqual(57);
    for (const noeud of noeuds) {
      const meta = nomDeNoeud(noeud)!;
      expect(meta.label).toBeTruthy();
      expect(meta.nom).toBe(`effet ${meta.label}`);
      expect(meta.label).not.toMatch(/\b(?:LDB|ADE|MDG|MSRC|NADJ|handout|flag|buff|custom)\b|#\d|[()]/i);
    }
    expect(libelleEffet('journal')).toBe('Journal');
  });
  it('ne choisit pas une variante arbitraire sans discriminant', () => {
    const variante = (type: 'a' | 'b', nom: string) => nommerChamps(z.strictObject({ type: z.literal(type), value: z.string() }), { type: { label: 'type' }, value: { label: nom } });
    const schema = nommerNoeud(z.discriminatedUnion('type', [variante('a', 'premier texte'), variante('b', 'second texte')]), { nom: 'texte commun' });
    for (const valeur of [{}, { type: 'invalide' }]) {
      expect(cheminLisible(lieuDe(schema, valeur, ['type'], cat))).toBe('type');
      expect(cheminLisible(lieuDe(schema, valeur, ['value'], cat))).toBe('texte commun');
    }
    expect(cheminLisible(lieuDe(schema, { type: 'b' }, ['value'], cat))).toBe('second texte');
  });
  it('retrouve les vraies charges imbriquées des opérations', () => {
    const donnee = { op: 'transform', tag: 'transformation', ops: [{ op: 'heal' }] };
    const fautes = validateDocument(gameOpSchema, donnee, cat)!;
    expect(fautes).toHaveLength(1);
    expect(fautes[0].chemin).toEqual(['ops', 0, 'amount']);
    expect(cheminLisible(fautes[0].lieu)).toBe('opérations 1 › quantité');
  });
  it('repose les noms après composition et les traverse sous les enveloppes', () => {
    const noms = { texte: { label: 'texte' } };
    const original = nommerChamps(z.strictObject({ texte: z.string() }), noms);
    const etendu = nommerChamps(original.extend({ suite: z.string() }), { ...metaDesChamps(original, { exigees: true }), suite: { label: 'suite' } });
    const partiel = nommerChamps(original.partial(), noms);
    const affine = nommerChamps(original.superRefine(() => {}), noms);
    for (const schema of [etendu, partiel, affine, original.optional(), z.lazy(() => original), original.pipe(z.transform(v => v))]) {
      expect(cheminLisible(lieuDe(schema, undefined, ['texte'], cat))).toBe('texte');
    }
    const doc = document('jouet', 'config', { contenu: original }, { contenu: { label: 'contenu' } }, { codex: { exempt: { kind: 'vocabulaire-app-interne', raison: 'fixture de test sans exposition' } }, edit: { none: 'fixture' } });
    for (const schema of [doc.entree, doc.entreePartielle]) expect(cheminLisible(lieuDe(schema, {}, ['contenu', 'texte'], cat))).toBe('contenu › texte');
  });
  it('reprend les noms des seuls champs republiables dans la variante finale', () => {
    const doc = document('jouet', 'config', { contenu: z.string(), autre: z.number() }, { contenu: { label: 'texte republié' }, autre: { label: 'autre quantité' } }, { codex: { exempt: { kind: 'vocabulaire-app-interne', raison: 'fixture de test sans exposition' } }, edit: { none: 'fixture' } }, { variantes: ['contenu'] });
    for (const schema of [doc.entree, doc.entreePartielle]) {
      expect(cheminLisible(lieuDe(schema, {}, ['variants', 0, 'contenu'], cat))).toBe('Variantes 1 › texte republié');
      expect(cheminLisible(lieuDe(schema, {}, ['variants', 0, 'when'], cat))).toBe('Variantes 1 › condition');
      expect(mesurerCheminsNommes([schema], cat).fautes).toEqual([]);
    }
    const base = { type: 'jouet', id: 'jouet', label: 'Jouet', maison: 'fixture', source: { book: 'livre-de-base', page: 1 }, contenu: 'texte', autre: 1 };
    expect(parserSousCatalogue(doc.entree, { ...base, variants: [{ when: { rule: 'combat-aa-avantage-groupe' } }] }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(doc.entree, { ...base, variants: [{ when: { rule: 'combat-aa-avantage-groupe' }, autre: 2 }] }, catalogueDuProcessus()).success).toBe(false);
    expect(parserSousCatalogue(doc.entree, { ...base, variants: [{ contenu: 'texte' }] }, catalogueDuProcessus()).success).toBe(false);
  });
  it.each(['journal', 'réplique', 'stade'] as const)('refus canonique %s', cas => {
    const projet = projetJouet();
    const scene = projet.scenes[0];
    if (cas === 'journal') scene.triggers.push({ id: 'trig-0', rect: { x: 0, y: 0, w: 1, h: 1 }, flow: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'journal', desc: '' } }] } });
    if (cas === 'réplique') scene.dialogues.push({ id: 'dialogue-0', start: { id: 'node-0' }, nodes: [{ id: 'node-0', desc: '', choix: [] }] });
    if (cas === 'stade') {
      projet.narratif.affaires.push({ id: 'affaire-0', titre: 'Affaire' });
      projet.narratif.indices.push({ id: 'indice-0', affaireId: 'affaire-0', kind: 'indice', titre: 'Indice', stades: [{ id: 'stade-0' }] });
    }
    let refus: ProjetRefuse | undefined;
    try { parseProject(projet); } catch (erreur) { if (!(erreur instanceof ProjetRefuse)) throw erreur; refus = erreur; }
    expect(refus).toBeDefined();
    const message = refusDeLaPorteDuProjet(refus!, 'enregistrement').message;
    expect(message).toContain(cas === 'stade' ? 'stade « stade-0 »' : 'texte');
    expect(message).not.toMatch(/flow|steps|\.desc|\.prose/);
    const sceneWarnings = validateScene(projet.scenes);
    if (cas === 'journal') expect(sceneWarnings).toContainEqual(expect.objectContaining({ scope: 'trigger', refId: 'trig-0', message: expect.stringContaining('étape 1 › effet Journal › texte') }));
    if (cas === 'réplique') expect(sceneWarnings).toContainEqual(expect.objectContaining({ scope: 'dialogue', refId: 'dialogue-0', message: expect.stringContaining('nœud « node-0 » › réplique') }));
    if (cas === 'stade') expect(refus!.fautes.some(f => cheminLisible(f.lieu).includes('stade « stade-0 »'))).toBe(true);
  });
});
