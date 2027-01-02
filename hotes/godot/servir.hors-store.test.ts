/**
 * LE SERVEUR DU POSTE (#3086, `servir.mjs`) : la page construite en statique ; une URI malformée reçoit 400, un chemin hors
 * de la page ou absent 404, le serveur continue.
 * Avec un dépôt (#3508) : `GET depot/` rend les ids de ses projets (#4936) ;
 * `GET depot/<id>` rend un projet, prose matérialisée ;
 * `PUT depot/<id>` écrit à sa place un texte en forme dépôt de ce projet, et refuse tout autre texte sans rien écrire ;
 * `GET source/manifest.json` et `GET source/<livre>/<NNN>.md` rendent l'index des chapitres et le texte d'un chapitre du
 * corpus servi, ici le corpus forgé (`corpusForge`) (#3606 M2g), 404 sans dépôt.
 * `PUT donnees/<fichier>` écrit un fichier de l'atelier du Compendium (#4020) : seulement l'un de
 * ses fichiers, en forme dépôt, sur le disque tel que l'export l'a lu (`If-Match`, l'empreinte `hash32` de son texte).
 * `GET villes/<id>` et `PUT villes/<id>` : la ville et l'empreinte de chaque secteur ; l'écriture des
 * seuls secteurs envoyés, fusionnés à leur place, sous la garde de leurs empreintes et des ids en double.
 */
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ecrireGlb } from './asset/glb.ts';
import { servir } from './servir.mjs';
import { dossierDesProjetsLivres } from '../../scripts/guards/lib/projetsLivres.mjs';
import { lireProjetLivre } from '../../scripts/source/projetLivre.mjs';
import { CH, CHAPITRE, LIVRE, adresseForgee, corpusForge } from '../../src/data/schemas/source/corpusForge.testkit';
import paquetDeTest from '../../src/scenes/fixtures/paquet-de-test.json';
import { hash32 } from '../../src/lib/hash';
import { tableTotale } from '../../src/lib/tableTotale';

const racine = mkdtempSync(join(tmpdir(), 'servir-3086-'));
const web = join(racine, 'web');

let serveurs: { url: string; fermer: () => void }[] = [];
const demarrer = async () => {
  const s = await servir({ web });
  serveurs.push(s);
  return s.url;
};

beforeAll(() => {
  mkdirSync(join(web, 'sous'), { recursive: true });
  writeFileSync(join(web, 'index.html'), '<html></html>');
});
afterAll(() => {
  serveurs.forEach((s) => s.fermer());
  serveurs = [];
  rmSync(racine, { recursive: true, force: true });
});

describe('servir', () => {
  it('une URI malformée reçoit 400, et le serveur sert la suivante', async () => {
    const url = await demarrer();
    expect((await fetch(`${url}%E0%A4%A`)).status).toBe(400);
    expect(await (await fetch(`${url}index.html`)).text()).toBe('<html></html>');
  });

  it.each([['une évasion', '..%2Fautre%2Findex.html'], ['un absent', 'absent.html'], ['un dossier', 'sous']])('%s reçoit 404', async (_, chemin) => {
    expect((await fetch(`${await demarrer()}${chemin}`)).status).toBe(404);
  });
});

describe('servir, le dépôt', () => {
  const depot = join(racine, 'depot');
  const corpus = dossierDesProjetsLivres(depot);
  /** Deux projets bâtis du paquet de test du commun : l'un porte à un preset une prose adressée (une adresse du corpus
   *  forgé que le serveur reçoit). */
  const [adresse, voisin] = ['un-jeu/adresse/adresse-projet.json', 'un-jeu/voisin/voisin-projet.json'];
  const forge = corpusForge();
  const [pnj, ...autres] = paquetDeTest.narratif.presetsPnj;
  const avecAdresse = (id: string, descRef: unknown) =>
    ({ ...paquetDeTest, id, narratif: { ...paquetDeTest.narratif, presetsPnj: [{ ...pnj, profil: { ...pnj.profil, descRef } }, ...autres] } });
  const projets = {
    [adresse]: avecAdresse('adresse-de-test', adresseForgee('Terreur')),
    [voisin]: { ...paquetDeTest, id: 'voisin-de-test' },
  };
  const idDe = (rel: string) => (JSON.parse(readFileSync(join(corpus, rel), 'utf8')) as { id: string }).id;
  const disque = () => readFileSync(join(corpus, adresse), 'utf8');
  let url = '';
  let id = '';

  beforeAll(async () => {
    for (const [rel, doc] of Object.entries(projets)) {
      mkdirSync(dirname(join(corpus, rel)), { recursive: true });
      writeFileSync(join(corpus, rel), `${JSON.stringify(doc, null, 2)}\n`);
    }
    const s = await servir({ web, depot, corpus: forge });
    serveurs.push(s);
    url = s.url;
    id = idDe(adresse);
  });

  it('GET rend chaque projet du dépôt, prose matérialisée, en no-store ; un id inconnu reçoit 404', async () => {
    const r = await fetch(`${url}depot/${id}`);
    expect([r.status, r.headers.get('cache-control')]).toEqual([200, 'no-store']);
    expect(await r.json()).toEqual(lireProjetLivre(adresse, depot, forge));
    expect((await fetch(`${url}depot/${idDe(voisin)}`)).status).toBe(200);
    expect((await fetch(`${url}depot/nulle-part`)).status).toBe(404);
  });

  it('GET d’un projet dont la matérialisation lève rend 500 et sa raison, sans attendre', async () => {
    const ailleurs = join(racine, 'depot-divergent');
    const rel = 'un-jeu/divergent/divergent-projet.json';
    const adresse = adresseForgee('Terreur');
    const projet = avecAdresse('divergent-de-test', { ...adresse, parts: [{ ...adresse.parts[0], sum: '0000000000000000' }] });
    mkdirSync(dirname(join(dossierDesProjetsLivres(ailleurs), rel)), { recursive: true });
    writeFileSync(join(dossierDesProjetsLivres(ailleurs), rel), JSON.stringify(projet));
    const s = await servir({ web, depot: ailleurs, corpus: forge });
    serveurs.push(s);
    const r = await fetch(`${s.url}depot/divergent-de-test`, { signal: AbortSignal.timeout(5000) });
    expect([r.status, await r.text()]).toEqual([500, expect.stringContaining('empreinte-divergente')]);
  });

  it('GET depot/ rend l’id, le libellé et le jeu des projets du dépôt, en no-store ; une autre méthode reçoit 405', async () => {
    const r = await fetch(`${url}depot/`);
    expect([r.status, r.headers.get('cache-control'), await r.json()]).toEqual([200, 'no-store', [adresse, voisin].map((rel) => ({ id: idDe(rel), label: (lireProjetLivre(rel, depot, forge) as { label: string }).label, jeu: rel.split('/')[0] }))]);
    expect((await fetch(`${url}depot/`, { method: 'PUT', body: '[]' })).status).toBe(405);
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

  it('sans dépôt, source/ n’est pas servi', async () => {
    const url = await demarrer();
    expect(await Promise.all(['source/manifest.json', 'source/livre-de-base/01.md'].map(async (c) => (await fetch(`${url}${c}`)).status))).toEqual([404, 404]);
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
    ['la prose matérialisée', () => JSON.stringify(lireProjetLivre(adresse, depot, forge)), /descRef/],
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
    const s = await servir({ web, depot, corpus: perdu });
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
    const s = await servir({ web, depot, corpus: corpusForge() });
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

  it('GET donnees/ rend chaque projet livré du dépôt, à son chemin, avec la composition de son projet', async () => {
    const fichier = 'un-jeu/essai-projet.json';
    mkdirSync(dirname(join(dossierDesProjetsLivres(depot), fichier)), { recursive: true });
    writeFileSync(join(dossierDesProjetsLivres(depot), fichier), JSON.stringify({ id: 'essai' }));
    expect(await (await fetch(`${url}donnees/`)).json()).toEqual([{ fichier, projet: { id: 'essai' }, composition: {} }]);
    const composition = { livre: { 'factions.json': [{ id: 'bande' }] }, modifications: { factions: { autre: { label: 'Autre' } } } };
    writeFileSync(join(dossierDesProjetsLivres(depot), dirname(fichier), 'composition.json'), JSON.stringify(composition));
    expect(await (await fetch(`${url}donnees/`)).json()).toEqual([{ fichier, projet: { id: 'essai' }, composition }]);
    expect((await fetch(`${url}donnees/`, { method: 'PUT', body: '{}' })).status).toBe(405);
  });

  it('la composition d’un projet livré se lit prose matérialisée, s’écrit sous l’empreinte du disque, et une autre reçoit 404 (#5218)', async () => {
    const dossier = join(dossierDesProjetsLivres(depot), 'un-livre');
    const cible = join(dossier, 'composition.json');
    mkdirSync(dossier, { recursive: true });
    writeFileSync(join(dossier, 'essai-projet.json'), JSON.stringify({ id: 'essai' }));
    writeFileSync(cible, JSON.stringify({ livre: { 'talents.json': [{ id: 'terreur', descRef: adresseForgee('Terreur') }] } }));
    const adresse = `${url}donnees/projets/un-livre/composition.json`;
    const lue = await (await fetch(adresse)).json() as { livre: Record<string, { desc?: string }[]> };
    expect(lue.livre['talents.json'][0].desc).toBeTruthy();
    const ecrireLeLivre = (texte: string, avant: number) => fetch(adresse, { method: 'PUT', body: texte, headers: { 'If-Match': String(avant) } });
    expect((await ecrireLeLivre('{"livre":{}}', 0)).status).toBe(409);
    expect((await ecrireLeLivre('{"livre":{}}', hash32(readFileSync(cible, 'utf8')))).status).toBe(200);
    expect(readFileSync(cible, 'utf8')).toBe('{"livre":{}}');
    expect((await fetch(`${url}donnees/projets/absent/composition.json`)).status).toBe(404);
  });

  it('un dépôt sans la liste des fichiers de l’atelier rend 500 et sa raison, sans attendre', async () => {
    const s = await servir({ web, depot: join(racine, 'sans-atelier') });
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
    const s = await servir({ web, depot });
    serveurs.push(s);
    url = s.url;
  });
  const poser = (ville: unknown = VILLE) => writeFileSync(fichier, `${JSON.stringify(ville, null, 1)}\n`);
  const ecrire = (corps: unknown) => fetch(`${url}villes/bourg`, { method: 'PUT', body: typeof corps === 'string' ? corps : JSON.stringify(corps) });
  const attendues = (...ids: string[]) => tableTotale(ids, (id) => empreinte(VILLE.secteurs.find((s) => s.id === id)));

  it('lit le relevé déclaré et ne remplace que la fiche et ses places déplacées sous leur empreinte', async () => {
    const projet = join(depot, 'projets/ailleurs');
    const releve = join(projet, 'releve/habitants.json');
    const route = 'villes/bourg/habitants';
    const adresse = url + route;
    const place = { id: 'guet', x: 1, z: 2, lacet: 30, solM: 4 }, autre = { ...place, id: 'quai' };
    const desPlaces = join(projet, 'releve/places.json'), textePlaces = JSON.stringify([place, autre]);
    const fiche = { id: 'a', nom: 'A', metier: 'Guet', modele: 'homme', pieces: ['robe', 'bottes'], coiffure: { id: 'barbe-courte' }, vie: 'veilleur', quartier: 'rive', emploi: { armes: { lieu: 'rive', poste: 'guet' }, tournee: [{ adresse: 'auberge' }, { place: 'guet' }] },
      habitudes: { taverne: [{ local: 'maison/0' }] }, evenements: [{ id: 'ronde' }], repliques: ['Bonjour'] };
    const voisin = { ...fiche, id: 'b' };
    const peuplement = { vies: [{ id: 'veilleur', label: 'Veilleur', famille: 'Armes' }, { id: 'rentier', label: 'Rentier' }], quartiers: [{ id: 'rive', label: 'La Rive' }, { id: 'butte', label: 'butte' }] };
    const initial = [fiche, voisin];
    const texte = JSON.stringify(initial);
    const empreinte = hash32(texte + textePlaces);
    const envoyer = (habitant: unknown, version = empreinte, places: unknown = []) => fetch(adresse, { method: 'PUT', body: JSON.stringify({ habitant, empreinte: version, places }) });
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
    mkdirSync(join(depot, 'src/scenes/peuplements'), { recursive: true });
    writeFileSync(join(depot, 'src/data/journees-types.json'), JSON.stringify([{ id: 'jour', moments: [{ role: 'taverne' }] }]));
    writeFileSync(join(projet, 'adresses.json'), JSON.stringify([{ id: 'auberge' }]));
    writeFileSync(join(projet, 'ailleurs-projet.json'), JSON.stringify({ worldMap: { places: [{ id: 'rive', label: 'La Rive' }] } }));
    writeFileSync(join(projet, 'arrivees-quartiers.json'), JSON.stringify({ document: 'bourg', ville: 'villes/ville-test' }));
    poser();
    expect((await fetch(adresse)).status).toBe(404);
    writeFileSync(releve, texte);
    expect(await (await fetch(adresse)).json()).toEqual({ habitants: initial, places: [], empreinte: hash32(`${texte}[]\n`) });
    writeFileSync(join(depot, 'src/scenes/peuplements/bourg.json'), JSON.stringify({ quartiers: [{ id: 'rive' }, { id: 'butte' }], metiers: [{ id: 'veilleur', label: 'Veilleur', famille: 'Armes' }], situations: [{ id: 'rentier', label: 'Rentier' }] }));
    writeFileSync(desPlaces, textePlaces);
    expect((await fetch((await demarrer()) + route)).status).toBe(404);
    expect((await fetch(url + 'villes/ailleurs/habitants')).status).toBe(404);
    expect((await fetch(url + 'villes/ailleurs%2Freleve/habitants', { method: 'PUT' })).status).toBe(404);
    expect((await fetch(adresse, { method: 'DELETE' })).status).toBe(405);
    const lu = await fetch(adresse);
    expect(lu.headers.get('cache-control')).toBe('no-store');
    expect(await lu.json()).toEqual({ habitants: initial, places: [place, autre], empreinte, peuplement });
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
      { formesDeTete: { visage_inverse: 0.5 } }, { formesDeTete: { nez_fort: 2 } }, { repliques: [] }, { repliques: [1] }, { metier: ' ' }, { evenements: [] }, { logis: 'auberge' }, { logis: { local: 'maison/1' } },
      { emploi: 'autre' }, { emploi: {} }, { emploi: { ou: [] } }, { emploi: { ou: ['auberge'] } }, { emploi: { hors: false } }, { emploi: { ou: [{ place: 'guet' }], hors: true } }, { journees: [] }, { habitudes: { taverne: [] } },
    ]) {
      const refus = await envoyer({ ...fiche, ...faute });
      expect(refus.status).toBe(422);
      expect((await refus.json()).raison).toContain('id' in faute ? faute.id : fiche.id);
    }
    for (const [faute, raison] of [
      [{ vie: 'dragon' }, 'vie inconnue : dragon'], [{ vie: undefined }, 'vie inconnue : undefined'], [{ quartier: 'lune' }, 'quartier inconnu : lune'], [{ journees: ['jour', 'jamais'] }, 'journée inconnue : jamais'],
      [{ emploi: { ou: [{ place: 'nulle-part' }] } }, 'lieu inconnu : nulle-part'], [{ emploi: { tournee: [{ adresse: 'guet' }] } }, 'lieu inconnu : guet'],
      [{ habitudes: { taverne: [{ adresse: 'rasee' }] } }, 'lieu inconnu : rasee'], [{ habitudes: { taverne: [{ local: 'maison/1' }] } }, 'lieu inconnu : maison/1'],
      [{ habitudes: { bal: [{ adresse: 'auberge' }] } }, 'sortie inconnue : bal'], [{ emploi: { armes: { lieu: 'rive', poste: 'garnison' }, ou: [{ place: 'guet' }] } }, 'poste en armes immuable'],
    ] as const) {
      const refus = await envoyer({ ...fiche, ...faute });
      expect([refus.status, (await refus.json()).raison]).toEqual([422, `a : ${raison}`]);
    }
    for (const faute of [{ solM: 5 }, { lacet: null }, { id: 'quai' }, { id: 'inconnue' }]) {
      const refus = await envoyer(fiche, empreinte, [{ ...place, ...faute }]);
      expect([refus.status, (await refus.json()).raison]).toEqual([422, expect.stringContaining('id' in faute ? `place étrangère : ${faute.id}` : 'guet')]);
    }
    expect([releve, desPlaces].map((f) => readFileSync(f, 'utf8'))).toEqual([texte, textePlaces]);
    const modifie = { ...fiche, nom: 'Anna', pieces: [...fiche.pieces, 'beret'], variantesPieces: { beret: { id: 'beret-de-parade' } }, coiffure: undefined, formesDeTete: { nez_fort: 0.4 },
      repliques: ['Halte !'], metier: 'Sergente', logis: { adresse: 'auberge' }, posture: 'attentive', vie: 'rentier', quartier: 'butte', journees: ['jour'],
      emploi: { armes: fiche.emploi.armes, ou: [{ place: 'guet' }] }, habitudes: { taverne: [{ adresse: 'auberge' }, { place: 'quai' }, { local: 'maison/0' }] } };
    const deplacee = { ...place, x: -3, z: 4, lacet: 90 }, succes = await envoyer(modifie, empreinte, [deplacee]);
    expect(succes.status).toBe(200);
    const ecrit = readFileSync(releve, 'utf8'), placesEcrites = readFileSync(desPlaces, 'utf8'), version = hash32(ecrit + placesEcrites);
    expect(ecrit.split('\n')).toHaveLength(5);
    expect(await succes.json()).toEqual({ empreinte: version });
    expect((await envoyer(fiche)).status).toBe(409);
    expect(readFileSync(releve, 'utf8')).toBe(ecrit);
    expect(await (await fetch(adresse)).json()).toEqual({ habitants: [modifie, voisin], places: [deplacee, autre], empreinte: version, peuplement });
    const retour = await envoyer(fiche, version, [place]);
    expect(retour.status).toBe(200);
    expect((await (await fetch(adresse)).json()).habitants).toEqual(initial);

    const local = (id: string, maison: string) => ({ id, maison, quartier: 'rive', niveau: 0, personnes: 2, postes: 0 }), gens = [{ id: 'rive/veilleur/0', logis: { local: 'a' } }];
    writeFileSync(join(dirname(glb), '../gens.bin'), gzipSync(JSON.stringify({ locaux: [local('a', 'a'), local('b|logement-1', 'b'), local('rasee', 'rasee')].map((l) => ({ ...l, places: {} })), gens: gens.map((g) => ({ ...g, menage: 'x' })) })));
    const publiee = await (await fetch(adresse)).json();
    let derniere = publiee.empreinte;
    expect(publiee.publies).toEqual({ locaux: [local('a', 'a'), local('b|logement-1', 'b')].map((l) => ({ ...l, label: l.maison })), gens });
    for (const [id, statut] of [['a', 200], ['b|logement-1', 200], ['b|logement-9', 422], ['b', 422], ['rasee', 422], ['nulle-part', 422], ['c|logement-2', 200]] as const) {
      const reponse = await envoyer({ ...fiche, logis: { local: id } }, derniere), { raison, empreinte: suivante } = await reponse.json();
      expect([id, reponse.status, raison]).toEqual([id, statut, statut === 200 ? undefined : `a : lieu inconnu : ${id}`]);
      derniere = suivante ?? derniere;
    }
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
