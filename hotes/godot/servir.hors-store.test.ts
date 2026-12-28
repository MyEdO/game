/**
 * LE SERVEUR DE L'EXPORT WEB (#3086, `pont/CONTRAT.md`, section « Atelier 3D ») : `GET modeles/listage.json` rend
 * `{ manifestes, osDesRigides, erreurs, forme }`, les seuls manifestes validés contre leur GLB, de chacun les os qui
 * portent ses meshes rigides et la forme `glb`, en `no-store`, calculé au lancement puis à nouveau quand un fichier du
 * dossier change ; `GET modeles/<fichier>` sert le fichier en `no-store`,
 * 404 hors du dossier ou absent ; une URI malformée reçoit 400 et un dossier des modèles illisible passe dans
 * `erreurs`, le serveur continue. `deposerLesModeles` (#3778, #3946) écrit sous `modeles/` de l'export les mêmes
 * fichiers sans les GLB ni leur fiche d'import, le même listage en forme `scene`, et fait fabriquer la scène de chaque
 * modèle listé ; servi en `statique`, l'export rend ce dépôt.
 * Avec un dépôt (#3508, section « Éditeur ») : `GET depot/` rend les ids de ses projets manuscrits (#4936) ;
 * `GET depot/<id>` rend un projet manuscrit, prose matérialisée ;
 * `PUT depot/<id>` écrit à sa place un texte en forme dépôt de ce projet, et refuse tout autre texte sans rien écrire ;
 * `GET source/manifest.json` et `GET source/<livre>/<NNN>.md` rendent l'index des chapitres et le texte d'un chapitre du
 * corpus servi, ici le corpus forgé (`corpusForge`) (#3606 M2g), 404 sans dépôt, export statique ou non.
 * `PUT donnees/<fichier>` écrit un fichier de l'atelier du Compendium (#4020, section « Compendium ») : seulement l'un de
 * ses fichiers, en forme dépôt, sur le disque tel que l'export l'a lu (`If-Match`, l'empreinte `hash32` de son texte).
 * `GET villes/<id>` et `PUT villes/<id>` (section « Villes ») : la ville et l'empreinte de chaque secteur ; l'écriture des
 * seuls secteurs envoyés, fusionnés à leur place, sous la garde de leurs empreintes et des ids en double.
 * Sans export (le pont vivant, `vivant.mjs`), seuls `modeles/`, `depot/` et `source/` répondent.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { baseDeTest, deposerModeleDeTest, elementSchema3, GLB_D_ELEMENT, GLB_DE_BASE } from './asset/modeles.testkit.ts';
import { empreinte } from './asset/empreinte.ts';
import { ecrireGlb } from './asset/glb.ts';
import { servir } from './servir.mjs';
import { deposerLesModeles, LISTAGE } from './listage.mjs';
import { dossierDesProjetsLivres, estManuscrit } from '../../scripts/guards/lib/projetsLivres.mjs';
import { lireProjetLivre } from '../../scripts/source/projetLivre.mjs';
import { listerDossier } from '../../scripts/guards/lib/lister.mjs';
import { CH, CHAPITRE, LIVRE, adresseForgee, corpusForge } from '../../src/data/schemas/source/corpusForge.testkit';
import paquetDeTest from '../../src/scenes/fixtures/paquet-de-test.json';
import { hash32 } from '../../src/lib/hash';
import { tableTotale } from '../../src/lib/tableTotale';

const racine = mkdtempSync(join(tmpdir(), 'servir-3086-'));
const web = join(racine, 'web');
const modeles = join(racine, 'modeles');
const sansCategorie: Record<string, unknown> = { ...elementSchema3('humanoide'), cle: { apparence: 'hache' } };
delete sansCategorie.categorie;
/** Un rigide tenu : sa tête et son manche pendent à l'os `root` d'un skin. */
const GLB_TENU = ecrireGlb({
  asset: { version: '2.0' }, nodes: [{ name: 'root', children: [1, 2] }, { name: 'tete', mesh: 0 }, { name: 'manche', mesh: 0 }],
  skins: [{ joints: [0] }], meshes: [{ primitives: [{ material: 0 }] }], materials: [{ name: 'metal' }],
}, null);
const masse = { ...elementSchema3('humanoide'), cle: { apparence: 'masse' }, glb: empreinte(GLB_TENU) };

let serveurs: { url: string; fermer: () => void }[] = [];
const demarrer = async (dossier = modeles) => {
  const s = await servir({ web, modeles: dossier });
  serveurs.push(s);
  return s.url;
};

beforeAll(() => {
  mkdirSync(web, { recursive: true });
  writeFileSync(join(web, 'index.html'), '<html></html>');
  deposerModeleDeTest(modeles, 'humanoide', baseDeTest('humanoide'), GLB_DE_BASE);
  deposerModeleDeTest(modeles, 'epee', elementSchema3('humanoide'), GLB_D_ELEMENT);
  deposerModeleDeTest(modeles, 'masse', masse, GLB_TENU);
  deposerModeleDeTest(modeles, 'sansCategorie', sansCategorie, GLB_D_ELEMENT);
  deposerModeleDeTest(modeles, 'cleNonObjet', { ...elementSchema3('humanoide'), cle: 'epee' }, GLB_D_ELEMENT);
  deposerModeleDeTest(modeles, 'absent', { ...elementSchema3('humanoide'), cle: { apparence: 'dague' } }, GLB_D_ELEMENT);
  rmSync(join(modeles, 'absent.glb'));
  mkdirSync(join(modeles, 'sous'));
});
afterAll(() => {
  serveurs.forEach((s) => s.fermer());
  serveurs = [];
  rmSync(racine, { recursive: true, force: true });
});

describe('servir', () => {
  it('importer le listage laisse Vite et le mode de Node en attente', () => {
    const entree = new URL('./listage.mjs', import.meta.url).href;
    const code = `
      import { registerHooks } from 'node:module';
      delete process.env.NODE_ENV;
      registerHooks({ resolve(nom, contexte, suivant) {
        if (nom === 'vite') throw new Error('Vite chargé à l’import');
        return suivant(nom, contexte);
      } });
      await import(${JSON.stringify(entree)});
      if ('NODE_ENV' in process.env) throw new Error('NODE_ENV modifié à l’import');
    `;
    expect(execFileSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' })).toBe('');
  });

  it('le listage rend exactement les manifestes validés contre leur GLB, et les erreurs des autres, en no-store', async () => {
    const r = await fetch(`${await demarrer()}modeles/${LISTAGE}`);
    expect(r.status).toBe(200);
    expect(r.headers.get('cache-control')).toBe('no-store');
    const { manifestes, erreurs } = await r.json();
    expect(Object.keys(manifestes).sort()).toEqual(['epee', 'humanoide', 'masse']);
    expect(manifestes.epee).toEqual(elementSchema3('humanoide'));
    expect(erreurs).toEqual([
      expect.stringMatching(/^absent\.glb : ENOENT$/),
      expect.stringMatching(/^cleNonObjet\.manifeste\.json : \[cle-mal-formee\] cle : /),
      expect.stringMatching(/^sansCategorie\.manifeste\.json : \[categorie-inconnue\] categorie : /),
    ]);
  });

  it('le listage rend, de chaque manifeste validé, les os qui portent ses meshes rigides', async () => {
    const { osDesRigides } = await (await fetch(`${await demarrer()}modeles/${LISTAGE}`)).json();
    expect(osDesRigides).toEqual({ humanoide: [], epee: ['root'], masse: ['root'] });
  });

  it('la sonde sert le listage déjà validé de ses vues et les vrais fichiers du modèle', async () => {
    const listageFige = JSON.stringify({ manifestes: {}, osDesRigides: {}, erreurs: ['modèle de la sonde'], forme: 'glb' });
    const s = await servir({ modeles, listageFige });
    serveurs.push(s);
    const reponse = await fetch(`${s.url}modeles/${LISTAGE}`);
    expect(await reponse.text()).toBe(listageFige);
    const glb = await fetch(`${s.url}modeles/masse.glb`);
    expect(Buffer.from(await glb.arrayBuffer())).toEqual(Buffer.from(GLB_TENU));
  });

  it('un modèle déposé après le lancement entre au listage suivant', async () => {
    const vivant = join(racine, 'vivant');
    cpSync(modeles, vivant, { recursive: true });
    const url = await demarrer(vivant);
    const lister = async () => Object.keys((await (await fetch(`${url}modeles/${LISTAGE}`)).json()).manifestes).sort();
    expect(await lister()).toEqual(['epee', 'humanoide', 'masse']);
    deposerModeleDeTest(vivant, 'hache', { ...elementSchema3('humanoide'), cle: { apparence: 'hache' } }, GLB_D_ELEMENT);
    expect(await lister()).toEqual(['epee', 'hache', 'humanoide', 'masse']);
  });

  it('un fichier du dossier est servi en no-store', async () => {
    const r = await fetch(`${await demarrer()}modeles/epee.glb`);
    expect([r.status, r.headers.get('cache-control'), r.headers.get('content-type')]).toEqual([200, 'no-store', 'model/gltf-binary']);
    expect(new Uint8Array(await r.arrayBuffer())).toEqual(GLB_D_ELEMENT);
  });

  it('le dossier des textures donné est servi sous `textures/` en no-store ; sans lui, `textures/` est un fichier de l’export', async () => {
    const textures = join(racine, 'textures');
    mkdirSync(textures, { recursive: true });
    writeFileSync(join(textures, 'terrain--herbe.jpg'), 'jpeg');
    const avec = await servir({ web, modeles, textures });
    serveurs.push(avec);
    const r = await fetch(`${avec.url}textures/terrain--herbe.jpg`);
    expect([r.status, r.headers.get('cache-control'), r.headers.get('content-type'), await r.text()]).toEqual([200, 'no-store', 'image/jpeg', 'jpeg']);
    expect((await fetch(`${await demarrer()}textures/terrain--herbe.jpg`)).status).toBe(404);
  });

  it.each([['une évasion', 'modeles/..%2Fweb%2Findex.html'], ['un absent', 'modeles/absent.glb'], ['un dossier', 'modeles/sous']])('%s reçoit 404', async (_, chemin) => {
    expect((await fetch(`${await demarrer()}${chemin}`)).status).toBe(404);
  });

  it('une URI malformée reçoit 400, et le serveur sert la suivante', async () => {
    const url = await demarrer();
    expect((await fetch(`${url}%E0%A4%A`)).status).toBe(400);
    expect(await (await fetch(`${url}index.html`)).text()).toBe('<html></html>');
  });

  it('l’export statique porte sous `modeles/` le dossier sans ses GLB ni leur fiche d’import et le listage du serveur en forme `scene`, et fait fabriquer la scène de chaque modèle listé', async () => {
    const url = await demarrer();
    const sortie = join(racine, 'export');
    const cible = join(sortie, 'modeles');
    writeFileSync(join(modeles, 'epee.glb.import'), '[remap]');
    const commandes = await deposerLesModeles(modeles, sortie, (aFabriquer) => aFabriquer);
    const servi = await (await fetch(`${url}modeles/${LISTAGE}`)).json();
    expect(servi.forme).toBe('glb');
    expect(JSON.parse(readFileSync(join(cible, LISTAGE), 'utf8'))).toEqual({ ...servi, forme: 'scene' });
    expect(listerDossier(cible)).toEqual([...listerDossier(modeles).filter((f) => !/\.glb(\.import)?$/.test(f)), LISTAGE].sort());
    expect(commandes).toEqual(Object.keys(servi.manifestes).map((id) => ({ id, glb: join(modeles, `${id}.glb`), scene: join(cible, `${id}.scn`) })));
    const statique = await servir({ web: sortie, statique: true });
    serveurs.push(statique);
    expect((await (await fetch(`${statique.url}modeles/${LISTAGE}`)).json()).forme).toBe('scene');
    expect((await fetch(`${statique.url}modeles/epee.glb`)).status).toBe(404);
  });

  it('un dossier des modèles qui n’est pas un dossier passe dans `erreurs`, et le serveur sert la suivante', async () => {
    const url = await demarrer(join(web, 'index.html'));
    const { manifestes, osDesRigides, erreurs } = await (await fetch(`${url}modeles/${LISTAGE}`)).json();
    expect([manifestes, osDesRigides]).toEqual([{}, {}]);
    expect(erreurs).toEqual([expect.stringMatching(/ : ENOTDIR$/)]);
    expect((await fetch(`${url}index.html`)).status).toBe(200);
  });
});

describe('servir, le dépôt', () => {
  const depot = join(racine, 'depot');
  const corpus = dossierDesProjetsLivres(depot);
  /** Deux projets bâtis du paquet de test du commun : un manuscrit, dont un preset porte une prose adressée (une adresse
   *  du corpus forgé que le serveur reçoit), et un généré, que son `generate.mjs` voisin désigne (`estManuscrit`). */
  const [manuscrit, genere] = ['un-jeu/manuscrit/manuscrit-projet.json', 'un-jeu/genere/genere-projet.json'];
  const forge = corpusForge();
  const [pnj, ...autres] = paquetDeTest.narratif.presetsPnj;
  const avecAdresse = (id: string, descRef: unknown) =>
    ({ ...paquetDeTest, id, narratif: { ...paquetDeTest.narratif, presetsPnj: [{ ...pnj, profil: { ...pnj.profil, descRef } }, ...autres] } });
  const projets = {
    [manuscrit]: avecAdresse('manuscrit-de-test', adresseForgee('Terreur')),
    [genere]: { ...paquetDeTest, id: 'genere-de-test' },
  };
  const idDe = (rel: string) => (JSON.parse(readFileSync(join(corpus, rel), 'utf8')) as { id: string }).id;
  const disque = () => readFileSync(join(corpus, manuscrit), 'utf8');
  let url = '';
  let id = '';

  beforeAll(async () => {
    for (const [rel, doc] of Object.entries(projets)) {
      mkdirSync(dirname(join(corpus, rel)), { recursive: true });
      writeFileSync(join(corpus, rel), `${JSON.stringify(doc, null, 2)}\n`);
    }
    writeFileSync(join(corpus, dirname(genere), 'generate.mjs'), '');
    expect([manuscrit, genere].map((rel) => estManuscrit(rel, depot))).toEqual([true, false]);
    const s = await servir({ web, modeles, depot, corpus: forge });
    serveurs.push(s);
    url = s.url;
    id = idDe(manuscrit);
  });

  it('GET rend le projet manuscrit, prose matérialisée, en no-store ; un projet généré, un id inconnu reçoivent 404', async () => {
    const r = await fetch(`${url}depot/${id}`);
    expect([r.status, r.headers.get('cache-control')]).toEqual([200, 'no-store']);
    expect(await r.json()).toEqual(lireProjetLivre(manuscrit, depot, forge));
    expect((await fetch(`${url}depot/${idDe(genere)}`)).status).toBe(404);
    expect((await fetch(`${url}depot/nulle-part`)).status).toBe(404);
  });

  it('GET d’un projet dont la matérialisation lève rend 500 et sa raison, sans attendre', async () => {
    const ailleurs = join(racine, 'depot-divergent');
    const rel = 'un-jeu/divergent/divergent-projet.json';
    const adresse = adresseForgee('Terreur');
    const projet = avecAdresse('divergent-de-test', { ...adresse, parts: [{ ...adresse.parts[0], sum: '0000000000000000' }] });
    mkdirSync(dirname(join(dossierDesProjetsLivres(ailleurs), rel)), { recursive: true });
    writeFileSync(join(dossierDesProjetsLivres(ailleurs), rel), JSON.stringify(projet));
    const s = await servir({ modeles, depot: ailleurs, corpus: forge });
    serveurs.push(s);
    const r = await fetch(`${s.url}depot/divergent-de-test`, { signal: AbortSignal.timeout(5000) });
    expect([r.status, await r.text()]).toEqual([500, expect.stringContaining('empreinte-divergente')]);
  });

  it('GET depot/ rend l’id et le libellé des seuls projets manuscrits, en no-store ; une autre méthode reçoit 405', async () => {
    const r = await fetch(`${url}depot/`);
    expect([r.status, r.headers.get('cache-control'), await r.json()]).toEqual([200, 'no-store', [{ id, label: (lireProjetLivre(manuscrit, depot, forge) as { label: string }).label }]]);
    expect((await fetch(`${url}depot/`, { method: 'PUT', body: '[]' })).status).toBe(405);
  });

  it('sans export, seuls modeles/ et depot/ répondent, le reste reçoit 404', async () => {
    const s = await servir({ modeles, depot, corpus: forge });
    serveurs.push(s);
    const statuts = await Promise.all([`modeles/${LISTAGE}`, 'modeles/epee.glb', `depot/${id}`, 'index.html', ''].map(async (c) => (await fetch(`${s.url}${c}`)).status));
    expect(statuts).toEqual([200, 200, 200, 404, 404]);
  });

  it('sans dépôt, depot/ n’est pas servi', async () => {
    const sans = await demarrer();
    expect([(await fetch(`${sans}depot/${id}`)).status, (await fetch(`${sans}depot/`)).status]).toEqual([404, 404]);
  });

  it('source/ sert l’index des chapitres et le texte d’un chapitre du corpus servi ; un chapitre absent reçoit 404', async () => {
    const manifeste = await fetch(`${url}source/manifest.json`);
    expect(manifeste.status).toBe(200);
    const [premier] = (await manifeste.json() as Record<string, { chapitres: { ch: string }[] }>)[LIVRE].chapitres;
    expect(premier.ch).toBe(CH);
    const chapitre = await fetch(`${url}source/${LIVRE}/${CH}.md`);
    expect([chapitre.status, await chapitre.text()]).toEqual([200, CHAPITRE]);
    expect((await fetch(`${url}source/${LIVRE}/999.md`)).status).toBe(404);
  });

  it('sans dépôt, source/ n’est pas servi, que l’export soit statique ou non', async () => {
    const statique = await servir({ web, statique: true });
    serveurs.push(statique);
    const statuts = await Promise.all([await demarrer(), statique.url].flatMap((u) => ['source/manifest.json', 'source/livre-de-base/01.md'].map(async (c) => (await fetch(`${u}${c}`)).status)));
    expect(statuts).toEqual([404, 404, 404, 404]);
  });

  it('PUT écrit un texte en forme dépôt du projet à sa place', async () => {
    const texte = disque().replace(/\n$/, ' \n');
    const r = await fetch(`${url}depot/${id}`, { method: 'PUT', body: texte });
    expect(r.status).toBe(200);
    expect(disque()).toBe(texte);
  });

  it.each([
    ['du texte illisible', () => '{', /^JSON illisible$/],
    ['un autre projet', () => disque().replace(`"id": "${id}"`, '"id": "autre"'), /^le projet autre au lieu de /],
    ['la prose matérialisée', () => JSON.stringify(lireProjetLivre(manuscrit, depot, forge)), /descRef/],
  ])('PUT refuse %s en 422, sans rien écrire', async (_, texte, raison) => {
    const avant = disque();
    const r = await fetch(`${url}depot/${id}`, { method: 'PUT', body: texte() });
    expect([r.status, await r.text()]).toEqual([422, expect.stringMatching(raison)]);
    expect(disque()).toBe(avant);
  });

  it('une autre méthode reçoit 405', async () => {
    expect((await fetch(`${url}depot/${id}`, { method: 'DELETE' })).status).toBe(405);
  });

  it('source/ dont le corpus lève à la lecture rend 500 et sa raison, sans attendre, et le serveur sert la suivante', async () => {
    const perdu = corpusForge();
    rmSync(perdu.chemin(LIVRE, CH)!);
    const s = await servir({ modeles, depot, corpus: perdu });
    serveurs.push(s);
    for (const route of ['source/manifest.json', `source/${LIVRE}/${CH}.md`]) {
      const r = await fetch(`${s.url}${route}`, { signal: AbortSignal.timeout(5000) });
      expect([r.status, await r.text()], route).toEqual([500, expect.stringContaining('ENOENT')]);
    }
    expect((await fetch(`${s.url}depot/`, { signal: AbortSignal.timeout(5000) })).status).toBe(200);
  });
});

describe('servir, les données du Compendium (#4020)', () => {
  const depot = join(racine, 'donnees');
  const FICHIER = 'talents.json';
  const LISTE = 'src/data/schemas/_fichiers-de-l-atelier.generated.json';
  const disque = () => readFileSync(join(depot, 'src/data', FICHIER), 'utf8');
  let url = '';

  beforeAll(async () => {
    mkdirSync(join(depot, 'src/data/schemas'), { recursive: true });
    cpSync(LISTE, join(depot, LISTE));
    // Un fichier de l'atelier dont une entrée adresse sa prose dans le corpus forgé que le serveur reçoit.
    writeFileSync(join(depot, 'src/data', FICHIER), `${JSON.stringify([{ id: 'terreur', descRef: adresseForgee('Terreur') }], null, 2)}\n`);
    const s = await servir({ web, modeles, depot, corpus: corpusForge() });
    serveurs.push(s);
    url = s.url;
  });

  const ecrire = (texte: string, avant = String(hash32(disque()))) => fetch(`${url}donnees/${FICHIER}`, { method: 'PUT', body: texte, headers: { 'If-Match': avant } });

  it('PUT écrit un texte en forme dépôt à la place du fichier tel que l’export l’a lu', async () => {
    const texte = disque().replace(/\n$/, ' \n');
    expect((await ecrire(texte)).status).toBe(200);
    expect(disque()).toBe(texte);
  });

  it('PUT refuse en 409 un fichier qui a changé sur le disque depuis l’export, sans rien écrire, et nomme le remède', async () => {
    const avant = disque();
    const r = await ecrire('{}', String(hash32(`${avant}x`)));
    expect([r.status, await r.text()]).toEqual([409, expect.stringContaining('npm run compendium:ouvrir')]);
    expect(disque()).toBe(avant);
  });

  it('PUT refuse en 422 un texte illisible, sans rien écrire', async () => {
    const avant = disque();
    const r = await ecrire('{');
    expect([r.status, await r.text()]).toEqual([422, 'JSON illisible']);
    expect(disque()).toBe(avant);
  });

  it('PUT refuse en 422 une adresse de prose qui ne se résout pas dans le corpus servi, sans rien écrire', async () => {
    const avant = disque();
    const adresse = adresseForgee('Terreur');
    const r = await ecrire(JSON.stringify([{ id: 'terreur', descRef: { ...adresse, parts: [{ ...adresse.parts[0], sec: 'section-absente' }] } }]));
    expect([r.status, await r.text()]).toEqual([422, 'section-inconnue : [0]']);
    expect(disque()).toBe(avant);
  });

  it('GET donnees/ rend chaque projet livré du dépôt, à son chemin', async () => {
    const fichier = 'un-jeu/essai-projet.json';
    mkdirSync(dirname(join(dossierDesProjetsLivres(depot), fichier)), { recursive: true });
    writeFileSync(join(dossierDesProjetsLivres(depot), fichier), JSON.stringify({ id: 'essai' }));
    expect(await (await fetch(`${url}donnees/`)).json()).toEqual([{ fichier, projet: { id: 'essai' } }]);
    expect((await fetch(`${url}donnees/`, { method: 'PUT', body: '{}' })).status).toBe(405);
  });

  it('un dépôt sans la liste des fichiers de l’atelier rend 500 et sa raison, sans attendre', async () => {
    const s = await servir({ modeles, depot: join(racine, 'sans-atelier') });
    serveurs.push(s);
    const r = await fetch(`${s.url}donnees/${FICHIER}`, { method: 'PUT', body: '{}', signal: AbortSignal.timeout(5000) });
    expect([r.status, await r.text()]).toEqual([500, expect.stringContaining('ENOENT')]);
  });

  it('un fichier hors de l’atelier reçoit 404, une autre méthode 405, et sans dépôt donnees/ n’est pas servi', async () => {
    expect((await fetch(`${url}donnees/package.json`, { method: 'PUT', body: '{}' })).status).toBe(404);
    expect((await fetch(`${url}donnees/${FICHIER}`)).status).toBe(405);
    expect((await fetch(`${await demarrer()}donnees/${FICHIER}`, { method: 'PUT', body: '{}' })).status).toBe(404);
  });
});

describe('servir, les villes de l’Atelier', () => {
  const depot = join(racine, 'villes');
  const fichier = join(depot, 'src/scenes/villes/bourg.json');
  const secteur = (id: string, emprises: string[], decors: string[] = []) => ({ id, emprises: emprises.map((e) => ({ id: e })), decors: decors.map((d) => ({ id: d })) });
  const VILLE = { id: 'bourg', label: 'Le Bourg', scene: { id: 'bourg' }, secteurs: [secteur('s1', ['a', 'b']), secteur('s2', ['c']), secteur('s3', ['d'], ['puits'])] };
  const disque = () => readFileSync(fichier, 'utf8');
  const empreinte = (s: unknown) => hash32(JSON.stringify(s));
  let url = '';

  beforeAll(async () => {
    mkdirSync(dirname(fichier), { recursive: true });
    writeFileSync(join(depot, 'src/scenes/villes/ville.ts'), '');
    const s = await servir({ web, modeles, depot });
    serveurs.push(s);
    url = s.url;
  });
  const poser = (ville: unknown = VILLE) => writeFileSync(fichier, `${JSON.stringify(ville, null, 1)}\n`);
  const ecrire = (corps: unknown) => fetch(`${url}villes/bourg`, { method: 'PUT', body: typeof corps === 'string' ? corps : JSON.stringify(corps) });
  const attendues = (...ids: string[]) => tableTotale(ids, (id) => empreinte(VILLE.secteurs.find((s) => s.id === id)));

  it('lit le relevé déclaré et ne remplace que la fiche et les postes édités sous leur empreinte', async () => {
    const projet = join(depot, 'projets/ailleurs');
    const releve = join(projet, 'releve/habitants.json');
    const route = 'villes/bourg/habitants';
    const adresse = url + route;
    const poste = { x: 1, z: 2, lacet: 30, poste: true, solM: 4 };
    const horaires = (position = poste) => [{ debut: 0, fin: 480, tournee: ['auberge', position] }];
    const fiche = { id: 'a', nom: 'A', modele: 'homme', pieces: ['robe', 'bottes'], coiffure: { id: 'barbe-courte' }, horaires: horaires(), repliques: ['Bonjour'] };
    const voisin = { ...fiche, id: 'b' };
    const initial = [{ ...fiche, emploi: 'guet' }, voisin];
    const texte = JSON.stringify(initial);
    const empreinte = hash32(texte);
    const envoyer = (habitant: unknown, version = empreinte) => fetch(adresse, { method: 'PUT', body: JSON.stringify({ habitant, empreinte: version }) });
    mkdirSync(join(projet, 'releve/habitants'), { recursive: true });
    mkdirSync(join(depot, 'src/data'), { recursive: true });
    writeFileSync(join(depot, 'src/data/garde-robe.json'), JSON.stringify([
      ...['robe', 'chemise', 'bottes', 'beret', 'cape'].map((id) => ({ id, kind: 'piece' })),
      { id: 'cheveux-nattes', kind: 'coiffure' },
      { id: 'beret-de-parade', kind: 'variante', piece: { id: 'beret' } }, { id: 'barbe-courte', kind: 'coiffure' },
    ]));
    writeFileSync(join(projet, 'releve/habitants/index.json'), JSON.stringify({ modeles: [{
      id: 'homme', fichier: 'homme.glb', formesDeTete: ['nez_fort'], groupesDePieces: [{ pieces: ['robe', 'chemise'], obligatoire: true }, { pieces: ['bottes'], obligatoire: true }],
    }] }));
    writeFileSync(join(projet, 'arrivees-quartiers.json'), JSON.stringify({ document: 'bourg', ville: 'villes/ville-test' }));
    expect((await fetch(adresse)).status).toBe(404);
    writeFileSync(releve, texte);
    expect((await fetch((await demarrer()) + route)).status).toBe(404);
    expect((await fetch(url + 'villes/ailleurs/habitants')).status).toBe(404);
    expect((await fetch(url + 'villes/ailleurs%2Freleve/habitants', { method: 'PUT' })).status).toBe(404);
    expect((await fetch(adresse, { method: 'DELETE' })).status).toBe(405);
    const lu = await fetch(adresse);
    expect(lu.headers.get('cache-control')).toBe('no-store');
    expect(await lu.json()).toEqual({ habitants: initial, empreinte });
    const indisponible = await envoyer({ ...fiche, pieces: [...fiche.pieces, 'beret'] });
    expect(indisponible.status).toBe(422);
    expect((await indisponible.json()).raison).toContain('modèle indisponible');
    const glb = join(web, 'villes/ville-test/releve/habitants/homme.glb');
    mkdirSync(dirname(glb), { recursive: true });
    const materials = ['robe', 'bottes', 'beret', 'barbe-courte'].map((id) => ({
      extras: { portee: { champ: id === 'barbe-courte' ? 'coiffure' : 'piece', id } },
    }));
    writeFileSync(glb, ecrireGlb({ asset: { version: '2.0' }, materials }, null));
    for (const faute of [{ coiffure: { id: 'cheveux-nattes' } }, { pieces: [...fiche.pieces, 'cape'] }]) {
      const absent = await envoyer({ ...fiche, ...faute });
      expect(absent.status).toBe(422);
      expect((await absent.json()).raison).toContain('absent du modèle homme');
    }
    for (const faute of [
      { id: 'absent' }, { modele: 'autre' }, { nom: ' ' }, { pieces: ['robe', 'robe'] }, { coiffure: {} },
      { posture: null }, { posture: ['attentive'] }, { posture: 'inconnue' }, { posture: 'constructor' },
      { variantesPieces: { beret: { id: 'beret-de-parade' } } }, { variantesPieces: { robe: {} } },
      { pieces: ['bottes'] }, { pieces: [...fiche.pieces, 'chemise'] }, { pieces: [...fiche.pieces, 'inconnue'] },
      { pieces: [...fiche.pieces, 'beret-de-parade'] }, { coiffure: { id: 'robe' } }, { coiffure: { id: 'inconnue' } },
      { variantesPieces: { robe: { id: 'beret-de-parade' } } }, { variantesPieces: { robe: { id: 'inconnue' } } },
      { formesDeTete: { visage_inverse: 0.5 } }, { formesDeTete: { nez_fort: 2 } }, { repliques: [] }, { repliques: [1] }, { emploi: 'autre' }, { horaires: [] },
      { horaires: horaires({ ...poste, solM: 5 }) }, { horaires: horaires({ ...poste, lacet: NaN }) },
      { horaires: [{ debut: 0, fin: 480, tournee: ['quai', poste] }] },
    ]) {
      const refus = await envoyer({ ...fiche, ...faute });
      expect(refus.status).toBe(422);
      expect((await refus.json()).raison).toContain('id' in faute ? faute.id : fiche.id);
    }
    expect(readFileSync(releve, 'utf8')).toBe(texte);
    const modifie = { ...fiche, nom: 'Anna', pieces: [...fiche.pieces, 'beret'], variantesPieces: { beret: { id: 'beret-de-parade' } }, coiffure: undefined, formesDeTete: { nez_fort: 0.4 },
      horaires: horaires({ ...poste, x: -3, z: 4, lacet: 90 }), repliques: ['Halte !'], posture: 'attentive' };
    const succes = await envoyer(modifie);
    expect(succes.status).toBe(200);
    const ecrit = readFileSync(releve, 'utf8');
    expect(ecrit.split('\n')).toHaveLength(5);
    expect(await succes.json()).toEqual({ empreinte: hash32(ecrit) });
    expect((await envoyer(fiche)).status).toBe(409);
    expect(readFileSync(releve, 'utf8')).toBe(ecrit);
    expect(await (await fetch(adresse)).json()).toEqual({ habitants: [{ ...modifie, emploi: 'guet' }, voisin], empreinte: hash32(ecrit) });
    const retour = await envoyer(fiche, hash32(ecrit));
    expect(retour.status).toBe(200);
    expect((await (await fetch(adresse)).json()).habitants).toEqual(initial);
  });

  it('GET villes/ rend les ids des fichiers de ville, en no-store ; une autre méthode reçoit 405', async () => {
    poser();
    const r = await fetch(`${url}villes/`);
    expect([r.status, r.headers.get('cache-control'), await r.json()]).toEqual([200, 'no-store', ['bourg']]);
    expect((await fetch(`${url}villes/`, { method: 'PUT', body: '{}' })).status).toBe(405);
  });

  it('GET villes/<id> rend la ville et l’empreinte de chaque secteur, en no-store ; une ville inconnue reçoit 404', async () => {
    poser();
    const r = await fetch(`${url}villes/bourg`);
    expect([r.status, r.headers.get('cache-control')]).toEqual([200, 'no-store']);
    expect(await r.json()).toEqual({ ville: VILLE, empreintes: Object.fromEntries(VILLE.secteurs.map((s) => [s.id, empreinte(s)])) });
    expect((await fetch(`${url}villes/ville`)).status).toBe(404);
    expect((await fetch(`${url}villes/inconnue`)).status).toBe(404);
  });

  it('PUT remplace un secteur à sa place, insère un secteur neuf après son `apres`, retire un secteur, et rend les empreintes écrites', async () => {
    poser();
    const s1 = secteur('s1', ['a', 'b', 'e']), s4 = secteur('s4', ['f']);
    const r = await ecrire({ id: 'bourg', secteurs: [{ apres: null, secteur: s1 }, { apres: 's1', secteur: s4 }], retires: ['s2'], attendues: { ...attendues('s1', 's2'), s4: null } });
    expect([r.status, await r.json()]).toEqual([200, { empreintes: { s1: empreinte(s1), s4: empreinte(s4) } }]);
    expect(disque()).toBe(`${JSON.stringify({ ...VILLE, secteurs: [s1, s4, VILLE.secteurs[2]] }, null, 1)}\n`);
  });

  it('PUT refuse en 409, sans rien écrire, un secteur dont l’empreinte du disque n’est pas l’attendue, et nomme les secteurs', async () => {
    poser();
    const r = await ecrire({ id: 'bourg', secteurs: [{ apres: null, secteur: secteur('s1', ['a']) }, { apres: 's3', secteur: secteur('s3', ['d']) }], retires: [], attendues: { s1: 1, s3: empreinte(VILLE.secteurs[2]) } });
    expect([r.status, await r.json()]).toEqual([409, { raison: 'Ville modifiée ailleurs, secteurs s1 : rechargez', secteurs: ['s1'] }]);
    const neuf = await ecrire({ id: 'bourg', secteurs: [{ apres: null, secteur: secteur('s2', ['c']) }], retires: [], attendues: { s2: null } });
    expect([neuf.status, (await neuf.json()).secteurs]).toEqual([409, ['s2']]);
    expect(disque()).toBe(`${JSON.stringify(VILLE, null, 1)}\n`);
  });

  it('PUT refuse en 422, sans rien écrire et sans nommer de secteur, un corps illisible ou mal formé et un `apres` inconnu', async () => {
    poser();
    const s1 = { apres: null, secteur: secteur('s1', ['a']) };
    for (const [corps, raison] of [
      ['{', 'JSON illisible'],
      [{ id: 'autre', secteurs: [], retires: [], attendues: {} }, 'la ville autre au lieu de bourg'],
      [{ id: 'bourg', secteurs: [{ apres: null, secteur: {} }], retires: [], attendues: {} }, 'secteur sans id'],
      [{ id: 'bourg', secteurs: [s1], retires: [], attendues: {} }, 'secteur s1 sans empreinte attendue'],
      [{ id: 'bourg', secteurs: [], retires: ['s2'], attendues: {} }, 'secteur s2 sans empreinte attendue'],
      [{ id: 'bourg', secteurs: [{ apres: 'nulle-part', secteur: secteur('s5', ['g']) }], retires: [], attendues: { s5: null } }, 'apres nulle-part du secteur s5 ne désigne aucun secteur placé avant'],
    ] as const) {
      const r = await ecrire(corps);
      expect([r.status, await r.json()]).toEqual([422, { raison }]);
    }
    expect(disque()).toBe(`${JSON.stringify(VILLE, null, 1)}\n`);
  });

  it('PUT refuse en 422 un id en double après la fusion, nomme le secteur du corps qui le porte, et n’écrit rien', async () => {
    poser();
    const r = await ecrire({ id: 'bourg', secteurs: [{ apres: null, secteur: secteur('s1', ['a', 'h']) }, { apres: 's1', secteur: secteur('s2', ['c', 'd']) }], retires: [], attendues: attendues('s1', 's2') });
    expect([r.status, await r.json()]).toEqual([422, { raison: 'id d déjà dans le secteur s3', secteur: 's2' }]);
    const decor = await ecrire({ id: 'bourg', secteurs: [{ apres: null, secteur: secteur('s1', ['a', 'b'], ['puits']) }], retires: [], attendues: attendues('s1') });
    expect([decor.status, await decor.json()]).toEqual([422, { raison: 'id puits déjà dans le secteur s3', secteur: 's1' }]);
    expect(disque()).toBe(`${JSON.stringify(VILLE, null, 1)}\n`);
  });

  it('une autre méthode reçoit 405, et sans dépôt villes/ n’est pas servi', async () => {
    poser();
    expect((await fetch(`${url}villes/bourg`, { method: 'DELETE' })).status).toBe(405);
    expect((await fetch(`${await demarrer()}villes/bourg`)).status).toBe(404);
  });
});
