// Le contrat d'asset d'un modèle 3D modulaire (#2948) : lecture du GLB, chemins absolus, import, Release.
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { empreinte, sha256 } from './empreinte.ts';
import { ecrireGlb, GlbIllisible, lireGlb } from './glb.ts';
import { MANIFESTE_DE_PRODUCTION } from './dossierDeProduction.ts';
import { importerPersonnage as importerDuDepot } from './importer.ts';
import { cheminsAbsolus } from './manifeste.ts';
import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import {
  baseDeTest,
  elementSchema3,
  GLB_DE_BASE,
  GLB_D_ELEMENT,
  GLB_SANS_BASE,
  glbANoeuds,
  LICENCE_DE_PRODUCTION,
  productionDeTest,
  deposerModeleDeTest,
  TEXTE_DE_LICENCE_DE_PRODUCTION,
  vehiculeDeTest,
} from './modeles.testkit.ts';
import { modelesEpingles, nomDAsset, recupererModeles, suivisHorsRelease, type AssetAPublier } from './release.ts';
import { fichiersDuModele, validerModele } from './modeles';
import { dossiers, EMPREINTE, glb, importerPersonnage, muet, nomCC0, photo, serveur, temporaire } from './asset.testkit.ts';

const GLB = glb(['corps', 'tete_a', 'casque', 'bouclier', 'epee'], ['Idle', 'Death_A']);

/** L'empreinte du pack source que `production()` déclare. */
const EMPREINTE_DE_PACK = sha256(Buffer.from('UAL1_Standard.glb'));

/** Le `manifest.json` d'une production de base valide contre `GLB_DE_BASE` : un composant licencié et un pack source au
 *  chemin absolu, que la provenance réduit. */
const production = () => ({
  model: 'base.glb',
  model_sha256: EMPREINTE,
  manifeste: baseDeTest(),
  components: {
    corps: { asset: { file: 'C:\\Users\\x\\corps.mhclo', license_basis: 'explicit asset header', explicit_header: ['# author A', '# license CC0'], packs: [{ pack: 'p', announced_license: 'CC0 (official asset-pack page)' }] } },
  },
  packs_sources: { ual1: { path: '/home/x/anims/UAL1_Standard.glb', sha256: EMPREINTE_DE_PACK, licence: LICENCE_DE_PRODUCTION } },
});

describe('lireGlb', () => {
  it('rend les animations, les os, les meshes et leurs matériaux du chunk JSON', () => {
    const c = lireGlb(GLB);
    expect([...c.animations]).toEqual(['Idle', 'Death_A']);
    expect([...c.os]).toEqual(['corps', 'tete_a', 'casque', 'bouclier', 'epee']);
    expect(c.meshes.map((m) => [m.nom, m.os])).toEqual([['corps', null], ['tete_a', 'corps'], ['casque', 'corps'], ['bouclier', 'corps'], ['epee', 'corps']]);
    expect([...c.materiaux]).toEqual(['texture_de_lame']);
  });
  it('refuse un conteneur qui n’est pas un glTF binaire 2', () => {
    const faux = GLB.slice();
    faux[0] = 0;
    expect(() => lireGlb(faux)).toThrow(GlbIllisible);
    const v1 = GLB.slice();
    new DataView(v1.buffer).setUint32(4, 1, true);
    expect(() => lireGlb(v1)).toThrow(/version 1/);
    expect(() => lireGlb(GLB.subarray(0, 30))).toThrow(/longueur déclarée/);
    expect(() => lireGlb(new Uint8Array(4))).toThrow(/en-tête incomplet/);
  });
  /** Un GLB de nœuds `nodes` et d'un mesh à une primitive au matériau 0. */
  const arbre = (nodes: readonly unknown[], extra: Record<string, unknown> = {}) =>
    ecrireGlb({ asset: { version: '2.0' }, nodes, meshes: [{ primitives: [{ material: 0 }] }], materials: [{ name: 'm' }], ...extra }, null);
  it.each<[string, Uint8Array, string]>([
    ['deux nœuds à mesh du même nom', glb(['corps', 'corps'], []), 'nœuds 0 et 1 nommés corps'],
    ['deux articulations du même nom, un rigide pendu à la seconde', arbre([{ name: 'root' }, { name: 'root', children: [2] }, { name: 'lame', mesh: 0 }], { skins: [{ joints: [0] }, { joints: [1] }] }), 'nœuds 0 et 1 nommés root'],
    ['un nœud à deux parents', arbre([{ name: 'a', children: [2] }, { name: 'b', children: [2] }, { name: 'c' }]), 'nœud 2 enfant des nœuds 0 et 1'],
    ['un enfant listé deux fois par le même parent', arbre([{ name: 'a', children: [1, 1] }, { name: 'b' }]), 'nœud 1 listé deux fois parmi les enfants du nœud 0'],
    ['une parenté en cycle', arbre([{ name: 'a', children: [1] }, { name: 'b', children: [0], mesh: 0 }]), 'la chaîne des parents du nœud 0 boucle'],
    ['une parenté en cycle sous une racine saine', arbre([{ name: 'r' }, { name: 'a', children: [2] }, { name: 'b', children: [1], mesh: 0 }]), 'la chaîne des parents du nœud 1 boucle'],
    ['un nœud enfant de lui-même', arbre([{ name: 'a', children: [0], mesh: 0 }]), 'la chaîne des parents du nœud 0 boucle'],
    ['une racine de scène qui a un parent', arbre([{ name: 'r', children: [1] }, { name: 'e', mesh: 0 }], { scenes: [{ nodes: [0, 1] }], scene: 0 }), 'racine 1 de la scène 0 enfant du nœud 0'],
    ['une racine de scène hors des nœuds', arbre([{ name: 'r' }], { scenes: [{ nodes: [4] }] }), 'scène 0 : racine 4 hors des 1 nœuds'],
    ['un enfant hors des nœuds', arbre([{ name: 'a', children: [9], mesh: 0 }]), 'nœud 0 : enfant 9 hors des 1 nœuds'],
    ['un mesh hors des meshes', arbre([{ name: 'a', mesh: 3 }]), 'nœud 0 : mesh 3 hors des 1 meshes'],
    ['un skin hors des skins', arbre([{ name: 'a', mesh: 0, skin: 0 }]), 'nœud 0 : skin 0 hors des 0 skins'],
    ['une articulation hors des nœuds', arbre([{ name: 'a' }], { skins: [{ joints: [2] }] }), 'skin 0 : articulation 2 hors des 1 nœuds'],
    ['un matériau hors des matériaux', arbre([{ name: 'a', mesh: 0 }], { materials: [] }), 'mesh 0, primitive 0 : matériau 0 hors des 0 matériaux'],
    ['un nœud à mesh sans nom, porteur de zone et d’un second jeu d’influences', arbre([{ mesh: 0, extras: { zone: 'torse' } }], { meshes: [{ primitives: [{ material: 0, attributes: { JOINTS_1: 0, WEIGHTS_1: 0 } }] }] }), 'nœud 0 à mesh sans nom'],
    ['un enfant qui n’est pas un indice', arbre([{ name: 'a', children: ['1'] }, { name: 'b' }]), 'nœud 0 : enfant "1" hors des 2 nœuds'],
    ['un mesh sans primitives', arbre([{ name: 'a' }], { meshes: [{}] }), 'mesh 0 : primitives : tableau attendu'],
    ['un skin sans articulations', arbre([{ name: 'a' }], { skins: [{}] }), 'skin 0 : joints : tableau attendu'],
    ['des enfants hors d’un tableau', arbre([{ name: 'a', children: 1 }]), 'nœud 0 : children : tableau attendu'],
    ['des racines de scène hors d’un tableau', arbre([{ name: 'a' }], { scenes: [{ nodes: 0 }] }), 'scène 0 : nodes : tableau attendu'],
    ['des nœuds hors d’un tableau', ecrireGlb({ asset: { version: '2.0' }, nodes: {} }, null), 'nodes : tableau attendu'],
    ['un nœud qui n’est pas un objet', arbre([null]), 'nœud 0 : objet attendu'],
    ['un nœud à mesh au nom vide', arbre([{ name: '', mesh: 0 }]), 'nœud 0 à mesh sans nom'],
    ['la scène par défaut hors des scènes', arbre([{ name: 'r' }], { scenes: [{ nodes: [0] }], scene: 4 }), 'scène par défaut 4 hors des 1 scènes'],
  ])('refuse %s, le défaut dit', (_, octets, raison) => {
    expect(() => lireGlb(octets)).toThrow(new GlbIllisible(raison));
  });
  it('lit une articulation au nom vide comme une articulation sans nom', () => {
    expect(lireGlb(arbre([{ name: '', children: [1] }, { name: 'lame', mesh: 0 }], { skins: [{ joints: [0] }] })).meshes).toEqual([{ nom: 'lame', skinne: false, articulation: 0, os: null }]);
  });
  it('lit un matériau au nom qui n’est pas une chaîne comme un matériau sans nom', () => {
    expect([...lireGlb(arbre([{ name: 'a', mesh: 0 }], { materials: [{ name: 42 }] })).materiaux]).toEqual(['']);
  });
  it.each<[string, (vue: DataView) => void, RegExp]>([
    ['un premier chunk autre que JSON', (vue) => vue.setUint32(16, 0x004e4942, true), /premier chunk autre que JSON/],
    ['un chunk JSON plus long que le fichier', (vue) => vue.setUint32(12, GLB.byteLength, true), /chunk JSON tronqué/],
    ['un chunk JSON qui ne se parse pas', (vue) => vue.setUint8(20, 0x7d), /chunk JSON invalide/],
  ])('refuse %s', (_, muter, motif) => {
    const faux = GLB.slice();
    muter(new DataView(faux.buffer));
    expect(() => lireGlb(faux)).toThrow(motif);
  });
});

describe('cheminsAbsolus', () => {
  it.each(['C:\\Users\\x', 'D:/donnees', '\\\\serveur\\partage', '/home/x', '/tmp', 'voir /home/x/y', '~/x'])('reconnaît « %s »', (s) => {
    expect(cheminsAbsolus(s)).toHaveLength(1);
  });
  it.each(['Épée / bouclier', 'Épée /bouclier', 'cuir/mailles', 'clothes/a/b.mhclo', 'http://www.makehuman.org/doc/node/x.html', '1/2'])('laisse « %s »', (s) => {
    expect(cheminsAbsolus(s)).toEqual([]);
  });
  it('lit les clés comme les valeurs', () => {
    expect(cheminsAbsolus({ a: { '/home/x': 1 } })).toEqual([{ code: 'chemin-absolu', ou: 'a./home/x', detail: '/home/x' }]);
  });
});
afterEach(() => dossiers.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

describe('import et chargement des modèles modulaires', () => {
  const importer = (destination: string, manifeste: unknown, octets = GLB_D_ELEMENT, id = 'element', publier: ((assets: readonly AssetAPublier[]) => readonly string[]) | null = null) =>
    importerPersonnage({ dossier: productionDeTest(temporaire(), manifeste, octets), id, destination, date: '2026-10-28', publier });
  const avecBase = () => {
    const dossier = temporaire();
    deposerModeleDeTest(dossier, 'corps-reference', baseDeTest(), GLB_DE_BASE);
    return dossier;
  };
  it('publie l’élément avec le GLB de sa base importée sans publier, sous leurs empreintes', () => {
    const destination = temporaire();
    expect(importer(destination, baseDeTest(), GLB_DE_BASE, 'corps-reference').ok).toBe(true);
    const verses: AssetAPublier[] = [];
    const r = importer(destination, elementSchema3(), GLB_D_ELEMENT, 'epee', assets => { verses.push(...assets); return assets.map(a => a.nom); });
    expect(r.ok).toBe(true);
    expect(verses.map(a => [a.nom, sha256(readFileSync(a.chemin))])).toEqual([
      [nomDAsset(sha256(GLB_D_ELEMENT), 'glb'), sha256(GLB_D_ELEMENT)],
      [nomDAsset(sha256(GLB_DE_BASE), 'glb'), sha256(GLB_DE_BASE)],
    ]);
    expect(JSON.parse(readFileSync(join(destination, 'epee.manifeste.json'), 'utf8'))).toEqual(elementSchema3());
  });
  it.each([false, true])('refuse une base épinglée hors Release à la lecture, publication %s', publier => {
    const destination = temporaire();
    expect(importer(destination, baseDeTest(), GLB_DE_BASE, 'humanoide').ok).toBe(true);
    const chemin = join(destination, 'humanoide.provenance.json');
    writeFileSync(chemin, JSON.stringify({ ...JSON.parse(readFileSync(chemin, 'utf8')), hors_release: 'base d’essai sur le poste' }));
    const avant = photo(destination);
    const verses: AssetAPublier[] = [];
    const r = importer(destination, elementSchema3(), GLB_D_ELEMENT, 'epee', publier ? assets => { verses.push(...assets); return assets.map(a => a.nom); } : null);
    expect(r).toEqual({ ok: false, refus: ['[base-hors-release] humanoide : une base ne peut pas être hors Release'] });
    expect(verses).toEqual([]);
    expect(photo(destination)).toEqual(avant);
  });
  it('un import réussi rend le rapport de l’index, sans blocage : un accessoire dont aucune pièce de la base n’offre l’emplacement', () => {
    const destination = temporaire();
    expect(importer(destination, baseDeTest(), GLB_DE_BASE, 'corps-reference')).toMatchObject({ ok: true, rapport: [] });
    const plumet = { ...elementSchema3(), categorie: 'accessoire', cle: { piece: 'plumet' }, couche: 'tenue' };
    expect(importer(destination, plumet, GLB_D_ELEMENT, 'plumet')).toMatchObject({
      ok: true, rapport: ['[emplacement-non-offert] plumet : plumet se pose sur cimier, que ni la base `humanoide` ni aucune de ses pièces n’offre'],
    });
  });
  it.each([
    ['base-absente', () => temporaire(), () => elementSchema3()],
    ['forme', avecBase, () => ({ ...elementSchema3(), surfaces: undefined })],
    ['glb-different', avecBase, () => ({ ...elementSchema3(), glb: { sha256: 'a'.repeat(64), octets: GLB_D_ELEMENT.byteLength } })],
    ['cle-en-doublon', () => { const d = avecBase(); deposerModeleDeTest(d, 'autre', elementSchema3(), GLB_D_ELEMENT); return d; }, () => elementSchema3()],
    ['base-en-doublon', avecBase, () => baseDeTest()],
    ['categorie-inconnue', avecBase, () => { const { categorie: _c, cle: _k, ...incomplet } = elementSchema3(); return incomplet; }],
    ['os-inconnu', () => { const d = avecBase(); writeFileSync(join(d, 'corps-reference.manifeste.json'), JSON.stringify({ ...baseDeTest(), os: ['absent'] })); return d; }, () => elementSchema3()],
    ['glb-de-base-absent', () => { const d = avecBase(); rmSync(join(d, 'corps-reference.glb')); return d; }, () => elementSchema3()],
    ['provenance-de-base-differente', () => { const d = avecBase(); writeFileSync(join(d, 'corps-reference.provenance.json'), JSON.stringify({ model: 'corps-reference.glb', model_sha256: 'a'.repeat(64) })); return d; }, () => elementSchema3()],
  ] as const)('refuse %s avant publication et sans écriture', (code, destinationDe, manifesteDe) => {
    const destination = destinationDe();
    const avant = listerDossier(destination).map(f => [f, readFileSync(join(destination, f)).toString('base64')]);
    const verses: AssetAPublier[] = [];
    const m = manifesteDe();
    const r = importer(destination, m, 'categorie' in m ? GLB_D_ELEMENT : GLB_DE_BASE, 'nouveau', assets => { verses.push(...assets); return []; });
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.refus.join('\n')).toContain(`[${code}]`);
    expect(verses).toEqual([]);
    expect(listerDossier(destination).map(f => [f, readFileSync(join(destination, f)).toString('base64')])).toEqual(avant);
  });
  it('refuse un élément sur base sans construction dans le dépôt, sauf hors Release, sans rien écrire', () => {
    const destination = temporaire();
    expect(importerDuDepot({ dossier: productionDeTest(temporaire(), baseDeTest(), GLB_DE_BASE), id: 'humanoide', destination, date: '2026-11-08', publier: null }).ok).toBe(true);
    const vides = mkdtempSync(join(tmpdir(), 'constructions-'));
    const production = productionDeTest(temporaire(), elementSchema3(), GLB_D_ELEMENT);
    const avant = listerDossier(destination);
    expect(importerDuDepot({ dossier: production, id: 'epee', destination, date: '2026-11-08', publier: null, constructions: vides })).toEqual({
      ok: false, refus: [`[construction-absente] epee : ${join(vides, 'humanoide', 'rigide--epee', 'modele.py')}, la construction de l’élément dans le dépôt attendue`],
    });
    expect(listerDossier(destination)).toEqual(avant);
    const chemin = join(production, MANIFESTE_DE_PRODUCTION);
    writeFileSync(chemin, JSON.stringify({ ...JSON.parse(readFileSync(chemin, 'utf8')), hors_release: 'essai sur le poste' }));
    expect(importerDuDepot({ dossier: production, id: 'epee', destination, date: '2026-11-08', publier: null, constructions: vides }).ok).toBe(true);
  });
  it('seule la déclaration propre de l’élément le tient hors Release, sa base reste publiée', async () => {
    const destination = temporaire();
    const base = productionDeTest(temporaire(), baseDeTest(), GLB_DE_BASE);
    const verses: AssetAPublier[] = [];
    expect(importerPersonnage({ dossier: base, id: 'humanoide', destination, date: '2026-10-29', publier: a => { verses.push(...a); return a.map(x => x.nom); } }).ok).toBe(true);
    expect(verses.map(a => a.nom)).toEqual([nomDAsset(sha256(GLB_DE_BASE), 'glb')]);
    const production = productionDeTest(temporaire(), elementSchema3(), GLB_D_ELEMENT);
    const chemin = join(production, MANIFESTE_DE_PRODUCTION);
    writeFileSync(chemin, JSON.stringify({ ...JSON.parse(readFileSync(chemin, 'utf8')), hors_release: 'essai sur le poste' }));
    const avant = listerDossier(destination);
    const importerEssai = (publier: ((assets: readonly AssetAPublier[]) => readonly string[]) | null) => importerPersonnage({ dossier: production, id: 'epee', destination, date: '2026-10-31', publier });
    expect(importerEssai(a => { verses.push(...a); return []; }))
      .toEqual({ ok: false, refus: ['[hors-release] essai sur le poste : import sans publication seulement (--sans-publier)'] });
    expect([verses.length, listerDossier(destination)]).toEqual([1, avant]);
    expect(importerEssai(null).ok).toBe(true);
    expect(JSON.parse(readFileSync(join(destination, fichiersDuModele('epee').provenance), 'utf8')).hors_release).toBe('essai sur le poste');
    const suivis = ['epee.manifeste.json', 'epee.provenance.json', 'humanoide.manifeste.json'];
    expect(suivisHorsRelease(modelesEpingles(destination).modeles, suivis)).toEqual(['epee.manifeste.json', 'epee.provenance.json']);
    rmSync(join(destination, 'epee.glb'));
    await expect(recupererModeles({ dossier: destination, cache: temporaire(), telecharger: serveur({}).telecharger, journal: muet })).rejects.toThrow('[hors-release] epee.glb');
  });
  it('refuse un second import du même couple même sous le même id', () => {
    const d = avecBase();
    expect(importer(d, elementSchema3()).ok).toBe(true);
    const r = importer(d, elementSchema3());
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.refus.join('\n')).toContain('[cle-en-doublon]');
  });
  it('la catégorie ne distingue pas deux éléments de même clé de pièce', () => {
    const d = temporaire();
    deposerModeleDeTest(d, 'corps-reference', { ...baseDeTest(), emplacements: { epaule_d: { os: 'root', position: [0, 0, 0], rotation: [0, 0, 0] } } }, GLB_DE_BASE);
    const piece = { ...elementSchema3(), categorie: 'accessoire', cle: { piece: 'baudrier' }, couche: 'tenue' };
    expect(importer(d, piece).ok).toBe(true);
    const r = importer(d, { ...piece, categorie: 'armure', liaison: { mode: 'squelette' }, couche: 'armure', couvre: [] }, GLB_D_ELEMENT, 'armure');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.refus.join('\n')).toContain('[cle-en-doublon]');
  });
  it('un accessoire dont aucune pièce de la base n’offre l’emplacement s’importe, et ne bloque ni l’import suivant ni la Release', () => {
    const d = avecBase();
    const plumet = { ...elementSchema3(), categorie: 'accessoire', cle: { piece: 'plumet' }, couche: 'tenue' };
    expect(importer(d, plumet, GLB_D_ELEMENT, 'plumet').ok).toBe(true);
    expect(importer(d, elementSchema3(), GLB_D_ELEMENT, 'epee').ok).toBe(true);
    expect(modelesEpingles(d).erreurs).toEqual([]);
  });
  it('une base au repos dans le même dossier ne rend pas son GLB requis pour un élément d’une autre base', () => {
    const d = avecBase();
    deposerModeleDeTest(d, 'autre-base', baseDeTest('autre'), GLB_DE_BASE);
    rmSync(join(d, 'autre-base.glb'));
    expect(importer(d, elementSchema3()).ok).toBe(true);
  });
  it('charge une base et son élément, même quand la base suit l’élément dans le dossier', async () => {
    const d = temporaire();
    deposerModeleDeTest(d, 'z-base', baseDeTest(), GLB_DE_BASE);
    deposerModeleDeTest(d, 'a-element', elementSchema3(), GLB_D_ELEMENT);
    const r = await recupererModeles({ dossier: d, cache: temporaire(), telecharger: serveur({}).telecharger, journal: muet });
    expect(r.map(m => m.id).sort()).toEqual(['a-element', 'z-base']);
  });
  it('un véhicule, élément sans base, s’importe et se charge sans aucune base (#2987)', async () => {
    const d = temporaire();
    expect(importer(d, vehiculeDeTest(), GLB_SANS_BASE, 'caraque')).toMatchObject({ ok: true, rapport: [] });
    const r = importer(d, vehiculeDeTest(), GLB_SANS_BASE, 'caraque-bis');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.refus.join('\n')).toContain('[cle-en-doublon]');
    expect((await recupererModeles({ dossier: d, cache: temporaire(), telecharger: serveur({}).telecharger, journal: muet })).map(m => m.id)).toEqual(['caraque']);
  });
  it.each(['cle-en-doublon', 'base-en-doublon', 'base-absente', 'forme', 'os-inconnu'] as const)('refuse %s au chargement', async code => {
    const d = temporaire();
    if (code !== 'base-absente') deposerModeleDeTest(d, 'base', code === 'os-inconnu' ? { ...baseDeTest(), os: ['absent'] } : baseDeTest(), GLB_DE_BASE);
    deposerModeleDeTest(d, 'a', code === 'forme' ? { ...elementSchema3(), surfaces: undefined } : elementSchema3(), GLB_D_ELEMENT);
    if (code === 'cle-en-doublon') deposerModeleDeTest(d, 'b', elementSchema3(), GLB_D_ELEMENT);
    if (code === 'base-en-doublon') deposerModeleDeTest(d, 'b', baseDeTest(), GLB_DE_BASE);
    await expect(recupererModeles({ dossier: d, cache: temporaire(), telecharger: serveur({}).telecharger, journal: muet })).rejects.toThrow(`[${code}]`);
  });

  /** Une base réexportée : le GLB `octets`, et son manifeste, celui de `baseDeTest(nom)` aux os de `os` renommés `root`. */
  const reexport = (os = 'root', nom = 'humanoide') => {
    const octets = ecrireGlb({ asset: { version: '2.0', generator: 'réexport' }, nodes: [{ name: os }], skins: [{ joints: [0] }], animations: [{ name: 'walk' }] }, null);
    const manifeste = { ...JSON.parse(JSON.stringify(baseDeTest(nom)).split('"root"').join(JSON.stringify(os))), glb: empreinte(octets) };
    return { octets, dossier: productionDeTest(temporaire(), manifeste, octets) };
  };
  /** Une destination où la base `humanoide` est importée, puis l'élément `epee` qui la référence. */
  const baseEtElement = () => {
    const destination = temporaire();
    expect([importer(destination, baseDeTest(), GLB_DE_BASE, 'humanoide').ok, importer(destination, elementSchema3(), GLB_D_ELEMENT, 'epee').ok]).toEqual([true, true]);
    return destination;
  };
  const reimporter = (dossier: string, destination: string, remplacer?: boolean) =>
    importerPersonnage({ dossier, id: 'humanoide', destination, date: '2026-10-29', publier: null, remplacer });

  it('remplace par --remplacer une base qui a un élément : l’élément reste, la provenance de base est la neuve ; sans, [id-deja-present]', async () => {
    const destination = baseEtElement();
    const { octets, dossier } = reexport();
    const epee = photo(destination).filter(([f]) => f.startsWith('epee.'));
    const sans = reimporter(dossier, destination);
    expect(sans.ok ? sans : sans.refus).toContain('[id-deja-present] humanoide : --remplacer remplace le modèle importé');
    const r = reimporter(dossier, destination, true);
    expect(r.ok ? [r.provenance.model_sha256, r.retires] : r.refus).toEqual([sha256(octets), []]);
    expect(JSON.parse(readFileSync(join(destination, 'humanoide.provenance.json'), 'utf8')).model_sha256).toBe(sha256(octets));
    expect(photo(destination).filter(([f]) => f.startsWith('epee.'))).toEqual(epee);
    const charges = await recupererModeles({ dossier: destination, cache: temporaire(), telecharger: serveur({}).telecharger, journal: muet });
    expect(charges.map((m) => [m.id, m.empreinte])).toEqual([['epee', sha256(GLB_D_ELEMENT)], ['humanoide', sha256(octets)]]);
  });
  it('garde au remplacement la date d’import de la provenance aux mêmes octets, et date du jour un GLB changé', () => {
    const destination = baseEtElement();
    const dateDImport = () => JSON.parse(readFileSync(join(destination, 'humanoide.provenance.json'), 'utf8')).importe_le;
    const avant = dateDImport();
    expect(avant).not.toBe('2026-10-29');
    const memes = reimporter(productionDeTest(temporaire(), baseDeTest(), GLB_DE_BASE), destination, true);
    expect(memes.ok ? memes.provenance.importe_le : memes.refus).toBe(avant);
    expect(dateDImport()).toBe(avant);
    expect(reimporter(reexport().dossier, destination, true).ok).toBe(true);
    expect(dateDImport()).toBe('2026-10-29');
  });
  it.each([
    ['dont l’os que l’élément porte disparaît', () => reexport('hanche'), /^\[remplacement-casse\] epee : \[/],
    ['qui change le nom de la base', () => reexport('root', 'autre'), /^\[base-absente\] epee : humanoide$/],
    ['qui passe hors Release sous un élément publié', () => {
      const r = reexport();
      const chemin = join(r.dossier, MANIFESTE_DE_PRODUCTION);
      writeFileSync(chemin, JSON.stringify({ ...JSON.parse(readFileSync(chemin, 'utf8')), hors_release: 'essai sur le poste' }));
      return r;
    }, /^\[base-hors-release\] manifest.json : une base ne peut pas être hors Release$/],
  ])('refuse en bloc, destination inchangée à l’octet, une base réexportée %s', (_, nouvelle, motif) => {
    const destination = baseEtElement();
    const avant = photo(destination);
    const r = reimporter(nouvelle().dossier, destination, true);
    expect(r.ok ? r : r.refus.join('\n')).toMatch(motif);
    expect(photo(destination)).toEqual(avant);
  });
  it('retire au remplacement le texte de licence que la provenance remplacée était seule à nommer', () => {
    const destination = temporaire();
    expect(importer(destination, baseDeTest(), GLB_DE_BASE, 'humanoide').ok).toBe(true);
    const { dossier } = reexport();
    const texte = 'Pack réexporté\nLicense: CC0\n';
    writeFileSync(join(dossier, LICENCE_DE_PRODUCTION), texte);
    const r = reimporter(dossier, destination, true);
    expect(r.ok ? r.retires : r.refus).toEqual([join(destination, nomCC0(TEXTE_DE_LICENCE_DE_PRODUCTION))]);
    expect(listerDossier(destination).filter((f) => f.startsWith('LICENSE'))).toEqual([nomCC0(texte)]);
  });
  it.each<[string, (m: Record<string, unknown>) => void, string]>([
    ['à la forme d’avant #3118, animation_sources sans packs_sources', (m) => {
      m.animation_sources = { ual1: { path: 'UAL1_Standard.glb', sha256: EMPREINTE_DE_PACK } };
      delete m.packs_sources;
    }, '[packs-sources-absents] manifest.json : packs_sources, au moins un pack attendu pour une base'],
    ['dont un pack n’a pas d’empreinte', (m) => { m.packs_sources = { corps: { path: 'corps.gltf', licence: LICENCE_DE_PRODUCTION } }; }, '[pack-source-mal-forme] corps : sha256 « undefined » n\'est pas un SHA-256'],
    ['dont l’empreinte d’un pack n’est pas un SHA-256', (m) => { m.packs_sources = { corps: { path: 'corps.gltf', sha256: 'abc', licence: LICENCE_DE_PRODUCTION } }; }, '[pack-source-mal-forme] corps : sha256 « abc » n\'est pas un SHA-256'],
    ['dont un pack ne nomme aucun texte de licence', (m) => { m.packs_sources = { corps: { path: 'corps.gltf', sha256: EMPREINTE_DE_PACK } }; }, '[pack-source-mal-forme] corps : licence, nom d\'un texte LICENSE*.txt du dossier attendu'],
    ['dont un pack n’est pas un objet', (m) => { m.packs_sources = { corps: 'x' }; }, '[pack-source-mal-forme] corps : objet attendu'],
    ['dont un pack n’a pas de path', (m) => { m.packs_sources = { corps: { sha256: EMPREINTE_DE_PACK, licence: LICENCE_DE_PRODUCTION } }; }, '[pack-source-mal-forme] corps : path, chaîne attendue'],
    ['dont packs_sources n’est pas un objet', (m) => { m.packs_sources = []; }, '[pack-source-mal-forme] packs_sources : objet attendu'],
  ])('refuse une base %s', (_, muter, refus) => {
    const dossier = productionDeTest(temporaire(), baseDeTest(), GLB_DE_BASE);
    const manifest = JSON.parse(readFileSync(join(dossier, MANIFESTE_DE_PRODUCTION), 'utf8'));
    muter(manifest);
    writeFileSync(join(dossier, MANIFESTE_DE_PRODUCTION), JSON.stringify(manifest));
    const destination = join(temporaire(), 'modeles');
    expect(importerPersonnage({ dossier, id: 'humanoide', destination, date: '2026-10-29', publier: null })).toEqual({ ok: false, refus: [refus] });
    expect(existsSync(destination)).toBe(false);
  });
});

describe('la table rôle → clip d’une base (#3253)', () => {
  it('accepte chaque rôle du vocabulaire dont le clip est au GLB', () => {
    expect(validerModele({ ...baseDeTest(), clips: { marche: 'walk', repos: 'walk' } }, GLB_DE_BASE)).toMatchObject({ ok: true, manifeste: { clips: { marche: 'walk', repos: 'walk' } } });
  });
  it.each([
    ['un rôle hors du vocabulaire', { marche: 'walk', danse: 'walk' }, '[role-inconnu] clips.danse : danse'],
    ['un clip absent du GLB', { marche: 'walk', repos: 'Idle_Loop' }, '[clip-absent] clips.repos : Idle_Loop'],
  ])('refuse %s, en le nommant', (_, clips, refus) => {
    expect(validerModele({ ...baseDeTest(), clips }, GLB_DE_BASE)).toEqual({ ok: false, refus: [refus] });
  });
  it('accepte une table des rôles tenus à deux mains par maniement, et juge chacune comme `clips` (#3319)', () => {
    expect(validerModele({ ...baseDeTest(), clipsDeuxMains: { hampe: { repos: 'walk' } } }, GLB_DE_BASE)).toMatchObject({ ok: true, manifeste: { clipsDeuxMains: { hampe: { repos: 'walk' } } } });
    expect(validerModele({ ...baseDeTest(), clipsDeuxMains: { lourde2m: { danse: 'walk' }, hampe: { repos: 'Repos_Hampe' } } }, GLB_DE_BASE))
      .toEqual({ ok: false, refus: ['[role-inconnu] clipsDeuxMains.lourde2m.danse : danse', '[clip-absent] clipsDeuxMains.hampe.repos : Repos_Hampe'] });
  });
  it('refuse une table de rôles tenus à deux mains sous un maniement inconnu, en le nommant', () => {
    expect(validerModele({ ...baseDeTest(), clipsDeuxMains: { valse: { repos: 'walk' } } }, GLB_DE_BASE))
      .toEqual({ ok: false, refus: ['[maniement-inconnu] clipsDeuxMains.valse : valse'] });
  });
  it('accepte les prises occupées par clip, et refuse un clip absent du GLB, une prise inconnue ou une liste vide (#3806)', () => {
    expect(validerModele({ ...baseDeTest(), prisesOccupees: { walk: ['secondaire', 'main'] } }, GLB_DE_BASE)).toMatchObject({ ok: true, manifeste: { prisesOccupees: { walk: ['secondaire', 'main'] } } });
    expect(validerModele({ ...baseDeTest(), prisesOccupees: { Coffre: ['secondaire'] } }, GLB_DE_BASE)).toEqual({ ok: false, refus: ['[clip-absent] prisesOccupees.Coffre : Coffre'] });
    for (const occupees of [['pied'], [], ['secondaire', 'secondaire']]) {
      expect(validerModele({ ...baseDeTest(), prisesOccupees: { walk: occupees } }, GLB_DE_BASE)).toMatchObject({ ok: false, refus: [expect.stringMatching(/^\[forme\] prisesOccupees\.walk : /)] });
    }
    const { prises: _, ...sansPrises } = baseDeTest();
    expect(validerModele({ ...sansPrises, prisesOccupees: { walk: ['secondaire'] } }, GLB_DE_BASE)).toMatchObject({ ok: false, refus: [expect.stringMatching(/^\[forme\] prisesOccupees : /)] });
  });
  it('refuse l’élément d’une base dont la table est refusée', () => {
    const base = { brut: { ...baseDeTest(), clips: { marche: 'Walk_Loop' } }, octets: GLB_DE_BASE };
    expect(validerModele(elementSchema3(), GLB_D_ELEMENT, new Map([['humanoide', base]]))).toEqual({ ok: false, refus: ['[clip-absent] base clips.marche : Walk_Loop'] });
  });
});

describe('la table rôle → clip d’un véhicule (#2987)', () => {
  const GLB = glbANoeuds(['affut'], ['marche', 'tir']);
  const vehicule = (clips: Record<string, string>) => ({ ...vehiculeDeTest('canon-moyen'), clips, glb: empreinte(GLB) });
  it('accepte chaque rôle du vocabulaire dont le clip est au GLB', () => {
    expect(validerModele(vehicule({ marche: 'marche', tir: 'tir' }), GLB)).toMatchObject({ ok: true, manifeste: { clips: { marche: 'marche', tir: 'tir' } } });
  });
  it.each([
    ['un rôle hors du vocabulaire', { marche: 'marche', salve: 'tir' }, '[role-inconnu] clips.salve : salve'],
    ['un clip absent du GLB', { marche: 'marche', repos: 'repos' }, '[clip-absent] clips.repos : repos'],
  ])('refuse %s, en le nommant', (_, clips, refus) => {
    expect(validerModele(vehicule(clips), GLB)).toEqual({ ok: false, refus: [refus] });
  });
});

describe('les modules que node charge sans Vite', () => {
  it('résolvent chacun leurs imports : manifeste.mjs rend son usage', () => {
    const r = spawnSync(process.execPath, ['scripts/personnage-3d/base/manifeste.mjs'], { encoding: 'utf8' });
    expect([r.status, `${r.stdout}${r.stderr}`.split('\n')[0]]).toEqual([2, expect.stringMatching(/^usage : node scripts\/personnage-3d\/base\/manifeste\.mjs /)]);
  });
});

describe('importerPersonnage', () => {
  /** Une publication qui consigne ce qu'on lui verse. */
  const publication = () => {
    const verses: AssetAPublier[][] = [];
    return { verses, publier: (assets: readonly AssetAPublier[]) => { verses.push([...assets]); return assets.map((a) => a.nom); } };
  };

  const dossierDeProduction = (muter: (m: ReturnType<typeof production>) => void = () => {}, declaree?: string) => {
    const d = temporaire();
    const m = { ...production(), model_sha256: declaree ?? EMPREINTE };
    muter(m);
    writeFileSync(join(d, m.model), GLB_DE_BASE);
    writeFileSync(join(d, LICENCE_DE_PRODUCTION), TEXTE_DE_LICENCE_DE_PRODUCTION);
    writeFileSync(join(d, MANIFESTE_DE_PRODUCTION), JSON.stringify(m));
    return d;
  };

  it('publie le GLB sous son empreinte, puis dépose le GLB, le manifeste validé et la provenance sans chemin', () => {
    const destination = temporaire();
    const dossier = dossierDeProduction();
    const { verses, publier } = publication();
    const r = importerPersonnage({ dossier, id: 'Essai', destination, date: '2026-10-23', publier });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const f = fichiersDuModele('Essai');
    expect(verses).toEqual([[{ chemin: join(dossier, 'base.glb'), nom: `${EMPREINTE}.glb` }]]);
    expect(r.publies).toEqual([`${EMPREINTE}.glb`]);
    expect(readFileSync(join(destination, f.glb))).toEqual(Buffer.from(GLB_DE_BASE));
    expect(JSON.parse(readFileSync(join(destination, f.manifeste), 'utf8'))).toEqual(baseDeTest());
    expect(r.provenance).toEqual({
      model: 'Essai.glb',
      model_sha256: EMPREINTE,
      importe_le: '2026-10-23',
      licences: { corps: { base: 'explicit asset header', en_tete: ['CC0'], annoncees: ['CC0 (official asset-pack page)'] } },
      licences_de_pack: [{ fichier: nomCC0(TEXTE_DE_LICENCE_DE_PRODUCTION), licence: 'CC0' }],
      packs_sources: [{ pack: 'ual1', fichier: 'UAL1_Standard.glb', sha256: EMPREINTE_DE_PACK, licence: nomCC0(TEXTE_DE_LICENCE_DE_PRODUCTION) }],
    });
  });

  it('publie la source .blend sous son empreinte et dépose les licences de pack', () => {
    const destination = temporaire();
    const dossier = dossierDeProduction();
    const blend = Buffer.from('BLENDER-source');
    writeFileSync(join(dossier, 'source.blend'), blend);
    const texte = 'Pack\n\tLicense: (Creative Commons Zero, CC0)\n';
    writeFileSync(join(dossier, 'LICENSE-Pack.txt'), texte);
    const { verses, publier } = publication();
    const r = importerPersonnage({ dossier, id: 'Essai', destination, date: '2026-10-23', publier });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const empreinteBlend = sha256(blend);
    expect(verses[0]?.map((a) => a.nom)).toEqual([`${EMPREINTE}.glb`, `${empreinteBlend}.blend`]);
    expect(r.provenance.source_sha256).toBe(empreinteBlend);
    expect(r.provenance.licences_de_pack).toEqual([{ fichier: nomCC0(texte), licence: '(Creative Commons Zero, CC0)' }]);
    expect(readFileSync(join(destination, nomCC0(texte)), 'utf8')).toBe(texte);
  });

  it.each([
    ['trousers, boots_viking', 'CC0', 'CC0 (official asset-pack page)'],
    ['boots_leather, helmet_chaos', 'CC-0', 'CC0 (official asset-pack page)'],
    ['Universal Animation Library', 'CC0', 'CC0 1.0 Universal (CC0 1.0)'],
  ])('accepte la licence de %s : l’en-tête « %s » et le pack « %s » sont CC0-1.0', (_, enTete, annonce) => {
    const dossier = dossierDeProduction((m) => {
      m.components.corps.asset.explicit_header = [`# license ${enTete}`];
      m.components.corps.asset.packs = [{ pack: 'p', announced_license: annonce }];
    });
    const r = importerPersonnage({ dossier, id: 'Essai', destination: temporaire(), date: '2026-10-23', publier: null });
    expect(r.ok ? [] : r.refus).toEqual([]);
  });

  it('ne publie rien sans publication (--sans-publier)', () => {
    const r = importerPersonnage({ dossier: dossierDeProduction(), id: 'Essai', destination: temporaire(), date: '2026-10-23', publier: null });
    expect(r.ok && r.publies).toEqual([]);
  });

  it.each<[string, () => string, RegExp | string]>([
    ['un manifeste d’un autre GLB', () => dossierDeProduction(() => {}, '0'.repeat(64)), /^empreinte SHA-256 du GLB [0-9a-f]{64}, manifest\.json déclare 0{64}$/],
    ['un GLB illisible', () => {
      const illisible = Buffer.from('pas un glb');
      const d = dossierDeProduction(() => {}, sha256(illisible));
      writeFileSync(join(d, 'base.glb'), illisible);
      return d;
    }, /^\[glb-illisible\] GLB illisible : 10 octets, en-tête incomplet$/],
    ['un manifeste sans empreinte', () => dossierDeProduction((m) => { delete (m as { model_sha256?: string }).model_sha256; }), /, manifest\.json déclare undefined$/],
    ['un chemin absolu laissé', () => dossierDeProduction((m) => { m.manifeste = { ...m.manifeste, porteur: { ...m.manifeste.porteur, espece: '/home/x/humain' } }; }), /^\[chemin-absolu\] manifeste\.porteur\.espece : \/home\/x\/humain$/],
    ['un manifest.json sans manifeste', () => dossierDeProduction((m) => { delete (m as { manifeste?: unknown }).manifeste; }), /^\[manifeste-absent\] manifest\.json : manifeste, le manifeste d’une base ou d’un élément attendu$/],
    ['une licence d’en-tête que le pack n’annonce pas', () => dossierDeProduction((m) => {
      m.components.corps.asset.explicit_header = ['# license AGPL3'];
      m.components.corps.asset.packs = [{ pack: 'p', announced_license: 'CC0 (official asset-pack page)' }];
    }), /^licence du composant corps : l'en-tête déclare « AGPL-3\.0-only », le pack annonce « CC0-1\.0 »$/],
    ['une licence de composant hors de la table', () => dossierDeProduction((m) => {
      m.components.corps.asset.explicit_header = ['# license AGPL3 (see also http://www.makehuman.org/doc/node/external_tools_license.html)'];
    }), /^\[licence-inconnue\] licence du composant corps : « AGPL3 \(see also http:\/\/www\.makehuman\.org\/doc\/node\/external_tools_license\.html\) »$/],
    ['une licence de pack hors de la table', () => {
      const d = dossierDeProduction();
      writeFileSync(join(d, 'LICENSE-Pack.txt'), 'Pack\nLicense: MIT\n');
      return d;
    }, /^\[licence-inconnue\] LICENSE-Pack\.txt : « MIT »$/],
    ['une base dont le texte de licence du pack manque', () => {
      const d = productionDeTest(temporaire(), baseDeTest(), GLB_DE_BASE);
      rmSync(join(d, LICENCE_DE_PRODUCTION));
      return d;
    }, /^\[licence-de-pack-absente\] corps : LICENSE-Pack\.txt$/],
    ['un manifeste absent', () => {
      const d = dossierDeProduction();
      rmSync(join(d, MANIFESTE_DE_PRODUCTION));
      return d;
    }, /^fichier de production absent : manifest\.json$/],
    ...([
      ['un GLB que le manifeste nomme, absent du dossier', 'character.glb'],
      ['un model qui sort du dossier', '../animated.glb'],
      ['un model « .. »', '..'],
      ['un model « . »', '.'],
      ['un model qui nomme un sous-dossier', 'sous'],
    ] as const).map(([cas, model]): [string, () => string, string] => [cas, () => {
      const d = dossierDeProduction();
      mkdirSync(join(d, 'sous'));
      writeFileSync(join(d, MANIFESTE_DE_PRODUCTION), JSON.stringify({ ...production(), model, model_sha256: EMPREINTE }));
      return d;
    }, `${MANIFESTE_DE_PRODUCTION} : model « ${model} », fichier du dossier de production attendu`]),
    ['deux sources .blend', () => {
      const d = dossierDeProduction();
      writeFileSync(join(d, 'a.blend'), 'a');
      writeFileSync(join(d, 'b.blend'), 'b');
      return d;
    }, /plusieurs sources \.blend/],
    ['une licence de pack ni à ligne License: ni à titre connu', () => {
      const d = dossierDeProduction();
      writeFileSync(join(d, 'LICENSE-Pack.txt'), '# Pack sans licence déclarée\n\nTexte.\n');
      return d;
    }, /^\[licence-inconnue\] LICENSE-Pack\.txt : « Pack sans licence déclarée »$/],
    ['une licence de pack vide', () => {
      const d = dossierDeProduction();
      writeFileSync(join(d, 'LICENSE-Pack.txt'), '\n  \n');
      return d;
    }, /^LICENSE-Pack\.txt : texte vide, ni ligne « License: » ni titre$/],
  ])('refuse %s sans rien publier ni écrire', (_, dossier, motif) => {
    const destination = join(temporaire(), 'modeles');
    const { verses, publier } = publication();
    const r = importerPersonnage({ dossier: dossier(), id: 'Essai', destination, date: '2026-10-23', publier });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.refus.join('\n')).toMatch(motif);
    expect(verses).toEqual([]);
    expect(existsSync(destination)).toBe(false);
  });

  it('dépose deux textes distincts d’une même licence, de deux packs homonymes, sous deux noms', () => {
    const destination = temporaire();
    const textes = ['Pack A\nLicense: CC0\n', 'Pack B\nLicense: (Creative Commons Zero, CC0)\n'];
    for (const [i, texte] of textes.entries()) {
      const dossier = dossierDeProduction((m) => { m.manifeste = baseDeTest(`base${i}`); });
      writeFileSync(join(dossier, 'LICENSE.txt'), texte);
      expect(importerPersonnage({ dossier, id: `Essai${i}`, destination, date: '2026-10-23', publier: null }).ok).toBe(true);
    }
    expect(textes.map((t) => readFileSync(join(destination, nomCC0(t)), 'utf8'))).toEqual(textes);
  });

  it('redépose sous le même nom le même texte de licence', () => {
    const destination = temporaire();
    const texte = 'Pack\nLicense: CC0\n';
    for (const id of ['Essai', 'Autre']) {
      const dossier = dossierDeProduction((m) => { m.manifeste = baseDeTest(id); });
      writeFileSync(join(dossier, 'LICENSE-Pack.txt'), texte);
      const r = importerPersonnage({ dossier, id, destination, date: '2026-10-23', publier: null });
      expect(r.ok && r.provenance.licences_de_pack).toEqual([{ fichier: nomCC0(texte), licence: 'CC0' }]);
    }
  });

  it('dépose une seule fois deux textes identiques de deux packs', () => {
    const destination = temporaire();
    const dossier = dossierDeProduction();
    const texte = 'Pack\nLicense: CC0\n';
    for (const nom of ['LICENSE-UAL1.txt', 'LICENSE-UAL2.txt']) writeFileSync(join(dossier, nom), texte);
    const r = importerPersonnage({ dossier, id: 'Essai', destination, date: '2026-10-29', publier: null });
    expect(r.ok && [r.provenance.licences_de_pack, r.ecrits.filter((e) => e.endsWith(nomCC0(texte)))]).toEqual([[{ fichier: nomCC0(texte), licence: 'CC0' }], [join(destination, nomCC0(texte))]]);
  });

  it('refuse un élément sans composant licencié ni texte de licence, sans rien écrire', () => {
    const destination = temporaire();
    deposerModeleDeTest(destination, 'humanoide', baseDeTest(), GLB_DE_BASE);
    const dossier = productionDeTest(temporaire(), elementSchema3(), GLB_D_ELEMENT);
    rmSync(join(dossier, LICENCE_DE_PRODUCTION));
    const avant = photo(destination);
    const r = importerPersonnage({ dossier, id: 'epee', destination, date: '2026-10-29', publier: null });
    expect(r.ok ? r : r.refus.join('\n')).toMatch(/^\[licence-absente\] /);
    expect(photo(destination)).toEqual(avant);
  });

  it('n’écrit rien quand la publication lève', () => {
    const destination = join(temporaire(), 'modeles');
    const publier = () => { throw new Error('gh release upload : code 1'); };
    expect(() => importerPersonnage({ dossier: dossierDeProduction(), id: 'Essai', destination, date: '2026-10-23', publier })).toThrow(/code 1/);
    expect(existsSync(destination)).toBe(false);
  });
});
