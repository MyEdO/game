/** Les licences, les modèles épinglés, leur récupération et leur publication. */
import { existsSync, mkdirSync, readFileSync, rmSync, statSync, symlinkSync, utimesSync, writeFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { sha256 } from './empreinte.ts';
import { chargerLicences, MANIFESTE_DE_PRODUCTION, TableDesLicencesInvalide } from './dossierDeProduction.ts';
import { ecrireProduction, ProductionRefusee, type SourcesDeBase } from '../../../scripts/personnage-3d/base/production.ts';
import { tableTotale } from '../../../src/lib/tableTotale';
import { depotDe } from '../../../scripts/guards/lib/gitPorte.mjs';
import { INDEX } from '../../../scripts/guards/lib/git/reperes.mjs';
import { listerImage } from '../../../scripts/guards/lib/git/images.mjs';
import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import { baseDeTest, elementSchema3, GLB_DE_BASE, GLB_D_ELEMENT, deposerModeleDeTest } from './modeles.testkit.ts';
import {
  DOSSIER_DES_MODELES,
  modelesAPublier,
  modelesEpingles,
  AssetIntrouvable,
  nomDAsset,
  publierAssets,
  recupererModeles,
  ReleaseInjoignable,
  MARQUEUR_DES_VERIFIES,
  suivisHorsRelease,
  releaseDe,
  urlDAsset,
  DEPOT,
  urlApiDeLaRelease,
  type AssetAPublier,
  type Gh,
  empreinteDesSources,
  verdictsDuDossier,
} from './release.ts';
import { fichiersDuModele } from './modeles';
import { avecModelesCommites } from './modelesCommites.testkit.ts';
import { epinglesAPublier, recupererEpingles } from './epingles.ts';
import { dossiers, EMPREINTE, glb, importerPersonnage, muet, nomCC0, photo, serveur, temporaire } from './asset.testkit.ts';

afterEach(() => dossiers.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })));

/** Un dossier de modèles : le manifeste de la base de test et la provenance `provenance`, sous l'id `Essai`, sans GLB. */
function dossierDeModeles(provenance: Record<string, unknown> = { model: 'Essai.glb', model_sha256: EMPREINTE }) {
  const d = temporaire();
  writeFileSync(join(d, 'Essai.manifeste.json'), JSON.stringify(baseDeTest()));
  writeFileSync(join(d, 'Essai.provenance.json'), JSON.stringify(provenance));
  return d;
}

describe('chargerLicences', () => {
  it('associe chaque texte de la table à un identifiant de forme SPDX', () => {
    const horsForme = [...chargerLicences()].filter(([, spdx]) => !/^[A-Za-z0-9.+-]+$/.test(spdx));
    expect(horsForme).toEqual([]);
  });

  it('connaît chaque alias CC0 de la Figurine', () => {
    const table = chargerLicences();
    expect(['CC0', 'CC-0', 'CC0 (official asset-pack page)'].map((t) => table.get(t))).toEqual(['CC0-1.0', 'CC0-1.0', 'CC0-1.0']);
  });

  it.each([
    ['un tableau', '["CC0"]', /un objet attendu$/],
    ['un identifiant non textuel', '{ "CC0": "CC0-1.0", "MIT": 1 }', /identifiant non textuel pour « MIT »$/],
    ['un JSON illisible', '{ "CC0": ', /JSON/],
  ])('refuse une table qui porte %s, en nommant le fichier', (_, contenu, raison) => {
    const chemin = join(temporaire(), 'licences.json');
    writeFileSync(chemin, contenu);
    expect(() => chargerLicences(chemin)).toThrow(TableDesLicencesInvalide);
    expect(() => chargerLicences(chemin)).toThrow(`(${chemin})`);
    expect(() => chargerLicences(chemin)).toThrow(raison);
  });
});

describe('modelesEpingles', () => {
  it('épingle chaque modèle par sa provenance', () => {
    expect(modelesEpingles(dossierDeModeles())).toEqual({ modeles: [{ id: 'Essai', model: 'Essai.glb', empreinte: EMPREINTE, licences: [] }], erreurs: [] });
  });
  it('lit les textes de licence et la raison hors Release de la provenance', () => {
    const d = dossierDeModeles({ model: 'Essai.glb', model_sha256: EMPREINTE, licences_de_pack: [{ fichier: 'LICENSE-CC0-1.0-a.txt', licence: 'CC0' }], hors_release: 'essai' });
    expect(modelesEpingles(d).modeles).toEqual([{ id: 'Essai', model: 'Essai.glb', empreinte: EMPREINTE, licences: ['LICENSE-CC0-1.0-a.txt'], hors_release: 'essai' }]);
  });
  it.each<[string, (d: string) => void, RegExp]>([
    ['un manifeste sans provenance', (d) => rmSync(join(d, 'Essai.provenance.json')), /provenance Essai\.provenance\.json absente/],
    ['une provenance sans manifeste', (d) => rmSync(join(d, 'Essai.manifeste.json')), /manifeste Essai\.manifeste\.json absent/],
    ['une empreinte qui n’est pas un SHA-256', (d) => writeFileSync(join(d, 'Essai.provenance.json'), JSON.stringify({ model: 'Essai.glb', model_sha256: 'abc' })), /n'est pas un SHA-256/],
    ['une provenance illisible', (d) => writeFileSync(join(d, 'Essai.provenance.json'), '{'), /Essai\.provenance\.json : JSON illisible/],
    ['un model qui n’est pas <id>.glb', (d) => writeFileSync(join(d, 'Essai.provenance.json'), JSON.stringify({ model: 'Autre.glb', model_sha256: EMPREINTE })), /Essai\.glb attendu/],
  ])('refuse %s', (_, muter, motif) => {
    const d = dossierDeModeles();
    muter(d);
    expect(modelesEpingles(d).erreurs.join('\n')).toMatch(motif);
  });
});

describe('modelesAPublier', () => {
  it('rend le GLB de chaque modèle épinglé sous le nom de son empreinte', () => {
    const d = dossierDeModeles();
    expect(modelesAPublier(d)).toEqual([{ chemin: join(d, 'Essai.glb'), nom: `${EMPREINTE}.glb` }]);
  });
  it('laisse un modèle tenu hors Release', () => {
    expect(modelesAPublier(dossierDeModeles({ model: 'Essai.glb', model_sha256: EMPREINTE, hors_release: 'essai' }))).toEqual([]);
  });
  it('lève sur des modèles mal épinglés', () => {
    const d = dossierDeModeles();
    rmSync(join(d, 'Essai.provenance.json'));
    expect(() => modelesAPublier(d)).toThrow(/modèles mal épinglés :\n {2}.*provenance Essai\.provenance\.json absente/);
  });
});

describe('recupererEpingles', () => {
  const COULEUR = new Uint8Array(Buffer.from('couleur de l’herbe'));
  const SON = new Uint8Array(Buffer.from('le son de l’arbalète'));
  const urlDe = (octets: Uint8Array, extension: 'jpg' | 'ogg') => urlDAsset(nomDAsset(sha256(octets), extension));
  /** Un dossier épinglé dont la provenance porte `provenance`. */
  const dossierEpingle = (provenance: unknown) => {
    const d = temporaire();
    writeFileSync(join(d, 'provenance.json'), JSON.stringify(provenance));
    return d;
  };
  /** Le dossier des textures, qui épingle l'herbe, et celui des sons, qui épingle l'arbalète. */
  const dossiers = () => [
    dossierEpingle({ 'terrain--herbe.jpg': { sha256: sha256(COULEUR), licence: 'CC0-1.0' } }),
    dossierEpingle({ 'arbalete.ogg': { sha256: sha256(SON), licence: 'CC0-1.0' } }),
  ];
  const release = () => serveur({ [urlDe(COULEUR, 'jpg')]: COULEUR, [urlDe(SON, 'ogg')]: SON });
  it('tire de la Release chaque fichier absent de chaque dossier, le dépose sous son nom ; le cache sert l’appel suivant', async () => {
    const [textures, sons] = dossiers();
    const cache = temporaire();
    const { demandes, telecharger } = release();
    await recupererEpingles({ dossiers: [textures, sons], cache, telecharger, journal: muet });
    expect(readFileSync(join(textures, 'terrain--herbe.jpg'))).toEqual(Buffer.from(COULEUR));
    expect(readFileSync(join(sons, 'arbalete.ogg'))).toEqual(Buffer.from(SON));
    rmSync(join(sons, 'arbalete.ogg'));
    await recupererEpingles({ dossiers: [textures, sons], cache, telecharger, journal: muet });
    expect(demandes).toEqual([urlDe(COULEUR, 'jpg'), urlDe(SON, 'ogg')]);
  });
  it('garde hors ligne un fichier du projet à la somme épinglée', async () => {
    const [textures] = dossiers();
    writeFileSync(join(textures, 'terrain--herbe.jpg'), COULEUR);
    const { demandes, telecharger } = serveur({});
    await recupererEpingles({ dossiers: [textures], cache: temporaire(), telecharger, journal: muet });
    expect(demandes).toEqual([]);
  });
  it('remplace un fichier périmé du projet, et lève sur un fichier absent de la Release', async () => {
    const [textures, sons] = dossiers();
    writeFileSync(join(textures, 'terrain--herbe.jpg'), 'ancienne herbe');
    await recupererEpingles({ dossiers: [textures], cache: temporaire(), telecharger: release().telecharger, journal: muet });
    expect(readFileSync(join(textures, 'terrain--herbe.jpg'))).toEqual(Buffer.from(COULEUR));
    await expect(recupererEpingles({ dossiers: [sons], cache: temporaire(), telecharger: serveur({}).telecharger, journal: muet })).rejects.toThrow(AssetIntrouvable);
  });
  describe('le marqueur des fichiers vérifiés (`verifiesDu`)', () => {
    /** Le dossier des textures vérifié une fois, l'herbe tirée de la Release, et le cache de cette vérification. */
    const verifieUneFois = async () => {
      const [textures] = dossiers();
      const cache = temporaire();
      await recupererEpingles({ dossiers: [textures], cache, telecharger: release().telecharger, journal: muet });
      return { textures, cache, herbe: join(textures, 'terrain--herbe.jpg') };
    };
    /** `octets` écrits à la place de `chemin`, sa date remise à `date` (secondes) si elle est donnée. */
    const alterer = (chemin: string, octets: Uint8Array, date?: number) => {
      writeFileSync(chemin, octets);
      if (date !== undefined) utimesSync(chemin, date, date);
    };
    const lignes = async (textures: string, cache: string) => {
      const journal: string[] = [];
      await recupererEpingles({ dossiers: [textures], cache, telecharger: release().telecharger, journal: (l) => journal.push(l) });
      return journal;
    };
    it('saute la somme d’un fichier inchangé en taille et en date depuis sa vérification', async () => {
      const { textures, cache } = await verifieUneFois();
      expect(await lignes(textures, cache)).toEqual([expect.stringContaining(': 1 fichier(s), 0 vérifié(s) par leur SHA-256')]);
    });
    it.each<[string, (herbe: string) => void]>([
      ['sa taille', (herbe) => alterer(herbe, new Uint8Array(Buffer.from('herbe fanée')))],
      ['sa date seule, à la même taille', (herbe) => alterer(herbe, new Uint8Array(COULEUR.length).fill(0x21), statSync(herbe).mtimeMs / 1000 + 60)],
    ])('revérifie et remplace un fichier dont %s a changé depuis sa vérification', async (_, changer) => {
      const { textures, cache, herbe } = await verifieUneFois();
      changer(herbe);
      expect(await lignes(textures, cache)).toEqual([expect.stringContaining(': 1 fichier(s), 1 vérifié(s) par leur SHA-256')]);
      expect(readFileSync(herbe)).toEqual(Buffer.from(COULEUR));
    });
    it('garde pour vérifié un fichier altéré à la même taille et à la même date : le marqueur retiré, il est revérifié', async () => {
      const { textures, cache, herbe } = await verifieUneFois();
      const date = 1_700_000_000; // en secondes entières : Node 22 arrondit une date fractionnaire réécrite
      utimesSync(herbe, date, date);
      await lignes(textures, cache);
      alterer(herbe, new Uint8Array(COULEUR.length).fill(0x21), date);
      await lignes(textures, cache);
      expect(readFileSync(herbe)).not.toEqual(Buffer.from(COULEUR));
      rmSync(join(cache, MARQUEUR_DES_VERIFIES));
      await lignes(textures, cache);
      expect(readFileSync(herbe)).toEqual(Buffer.from(COULEUR));
    });
  });
  it.each<[string, unknown, string]>([
    ['un fichier sans SHA-256', { 'arbalete.ogg': { licence: 'CC0-1.0' } }, 'arbalete.ogg.sha256 « undefined » n\'est pas un SHA-256'],
    ['une extension que la Release ne porte pas', { 'arbalete.wav': { sha256: sha256(SON) } }, 'arbalete.wav n\'a pas une extension de la Release'],
  ])('refuse %s', (_, provenance, motif) => {
    expect(() => epinglesAPublier([dossierEpingle(provenance)])).toThrow(motif);
  });
  it('nomme chaque fichier à verser par son empreinte', () => {
    const [textures, sons] = dossiers();
    expect(epinglesAPublier([textures, sons])).toEqual([
      { chemin: join(textures, 'terrain--herbe.jpg'), nom: nomDAsset(sha256(COULEUR), 'jpg') },
      { chemin: join(sons, 'arbalete.ogg'), nom: nomDAsset(sha256(SON), 'ogg') },
    ]);
  });
});

describe('recupererModeles', () => {
  const url = urlDAsset(nomDAsset(EMPREINTE, 'glb'));
  it('tire de la Release le GLB_DE_BASE absent du cache, le vérifie et le dépose ; le cache sert l’appel suivant', async () => {
    const dossier = dossierDeModeles();
    const cache = temporaire();
    const { demandes, telecharger } = serveur({ [url]: GLB_DE_BASE });
    await recupererModeles({ dossier, cache, telecharger, journal: muet });
    expect(readFileSync(join(dossier, 'Essai.glb'))).toEqual(Buffer.from(GLB_DE_BASE));
    rmSync(join(dossier, 'Essai.glb'));
    await recupererModeles({ dossier, cache, telecharger, journal: muet });
    expect(demandes).toEqual([url]);
    expect(existsSync(join(dossier, 'Essai.glb'))).toBe(true);
  });
  it('refuse au chargement Release un os absent du GLB_DE_BASE', async () => {
    const dossier = dossierDeModeles();
    writeFileSync(join(dossier, 'Essai.manifeste.json'), JSON.stringify({ ...baseDeTest(), os: ['os-absent'] }));
    await expect(recupererModeles({ dossier, cache: temporaire(), telecharger: serveur({ [url]: GLB_DE_BASE }).telecharger, journal: muet })).rejects.toThrow(/\[os-inconnu\]/);
  });
  it('ne réclame jamais à la Release un modèle hors Release : le GLB_DE_BASE du poste sert, son absence lève', async () => {
    const dossier = dossierDeModeles({ model: 'Essai.glb', model_sha256: EMPREINTE, hors_release: 'essai sur le poste' });
    const { demandes, telecharger } = serveur({ [url]: GLB_DE_BASE });
    await expect(recupererModeles({ dossier, cache: temporaire(), telecharger, journal: muet })).rejects.toThrow(`[hors-release] Essai.glb (${EMPREINTE}) : essai sur le poste`);
    writeFileSync(join(dossier, 'Essai.glb'), GLB_DE_BASE);
    await recupererModeles({ dossier, cache: temporaire(), telecharger, journal: muet });
    expect(demandes).toEqual([]);
  });
  it('lève AssetIntrouvable quand la Release répond 404 sur l’empreinte', async () => {
    await expect(recupererModeles({ dossier: dossierDeModeles(), cache: temporaire(), telecharger: serveur({}).telecharger, journal: muet })).rejects.toThrow(AssetIntrouvable);
  });
  const sansCorps = async () => new ArrayBuffer(0);
  it.each<[string, Parameters<typeof recupererModeles>[0]['telecharger']]>([
    ['hors ligne', async () => { throw new TypeError('fetch failed'); }],
    ['sur un HTTP 503', async () => ({ ok: false, status: 503, arrayBuffer: sansCorps })],
    ['sur un HTTP 403', async () => ({ ok: false, status: 403, arrayBuffer: sansCorps })],
    ['sur un corps coupé après un 200', async () => ({ ok: true, status: 200, arrayBuffer: async () => { throw new TypeError('terminated'); } })],
  ])('lève ReleaseInjoignable %s, le cache vide', async (_, telecharger) => {
    await expect(recupererModeles({ dossier: dossierDeModeles(), cache: temporaire(), telecharger, journal: muet })).rejects.toThrow(ReleaseInjoignable);
  });
  /** Une Release dont le lien direct répond `statut`, et dont l'API liste `listes` (nom → octets) ; consigne chaque
   *  demande avec son en-tête `accept`. */
  const releaseEnPanne = (statut: number, listes: Record<string, Uint8Array>) => {
    const demandes: string[] = [];
    const telecharger = async (url: string, init?: { readonly headers: Readonly<Record<string, string>> }) => {
      demandes.push(`${url} ${init?.headers.accept ?? '-'}`);
      const api = `https://api.github.com/repos/${DEPOT}/releases/assets/`;
      const octets = url === urlApiDeLaRelease(releaseDe(nomDAsset(EMPREINTE, 'glb')))
        ? new TextEncoder().encode(JSON.stringify({ assets: Object.keys(listes).map((name, i) => ({ name, url: `${api}${i}` })) }))
        : url.startsWith(api) ? Object.values(listes)[Number(url.slice(api.length))] : undefined;
      return { ok: !!octets, status: octets ? 200 : statut, arrayBuffer: async () => (octets ?? new Uint8Array()).slice().buffer };
    };
    return { demandes, telecharger };
  };
  it('se replie sur le point d’API quand le lien direct répond 504 (#3680)', async () => {
    const dossier = dossierDeModeles();
    const { demandes, telecharger } = releaseEnPanne(504, { [nomDAsset(EMPREINTE, 'glb')]: GLB_DE_BASE });
    await recupererModeles({ dossier, cache: temporaire(), telecharger, journal: muet });
    expect(readFileSync(join(dossier, 'Essai.glb'))).toEqual(Buffer.from(GLB_DE_BASE));
    expect(demandes).toEqual([`${urlDAsset(nomDAsset(EMPREINTE, 'glb'))} -`, `${urlApiDeLaRelease(releaseDe(nomDAsset(EMPREINTE, 'glb')))} application/vnd.github+json`,
      `https://api.github.com/repos/${DEPOT}/releases/assets/0 application/octet-stream`]);
  });
  it('lève AssetIntrouvable quand le repli ne trouve pas le fichier dans la liste de la Release', async () => {
    await expect(recupererModeles({ dossier: dossierDeModeles(), cache: temporaire(), telecharger: releaseEnPanne(504, {}).telecharger, journal: muet })).rejects.toThrow(AssetIntrouvable);
  });
  it('accepte hors ligne le GLB_DE_BASE du projet à la somme épinglée et en amorce le cache', async () => {
    const dossier = dossierDeModeles();
    const cache = temporaire();
    writeFileSync(join(dossier, 'Essai.glb'), GLB_DE_BASE);
    const { demandes, telecharger } = serveur({});
    await recupererModeles({ dossier, cache, telecharger, journal: muet });
    expect(demandes).toEqual([]);
    expect(readFileSync(join(cache, nomDAsset(EMPREINTE, 'glb')))).toEqual(Buffer.from(GLB_DE_BASE));
  });
  it('tire de nouveau un fichier corrompu du cache', async () => {
    const dossier = dossierDeModeles();
    const cache = temporaire();
    writeFileSync(join(cache, nomDAsset(EMPREINTE, 'glb')), 'corrompu');
    const { demandes, telecharger } = serveur({ [url]: GLB_DE_BASE });
    await recupererModeles({ dossier, cache, telecharger, journal: muet });
    expect(demandes).toEqual([url]);
    expect(readFileSync(join(cache, nomDAsset(EMPREINTE, 'glb')))).toEqual(Buffer.from(GLB_DE_BASE));
  });
  it('remplace le GLB_DE_BASE périmé du projet par celui du cache', async () => {
    const dossier = dossierDeModeles();
    const cache = temporaire();
    writeFileSync(join(cache, nomDAsset(EMPREINTE, 'glb')), GLB_DE_BASE);
    writeFileSync(join(dossier, 'Essai.glb'), glb(['corps'], []));
    const { demandes, telecharger } = serveur({});
    await recupererModeles({ dossier, cache, telecharger, journal: muet });
    expect(demandes).toEqual([]);
    expect(readFileSync(join(dossier, 'Essai.glb'))).toEqual(Buffer.from(GLB_DE_BASE));
  });
  it('lève quand le fichier reçu n’a pas la somme épinglée', async () => {
    const autre = glb(['corps'], []);
    const telecharger = serveur({ [url]: autre }).telecharger;
    await expect(recupererModeles({ dossier: dossierDeModeles(), cache: temporaire(), telecharger, journal: muet })).rejects.toThrow(`Essai.glb : SHA-256 ${sha256(autre)}, ${EMPREINTE} attendue`);
  });
  it('lève quand le manifeste ne se valide pas contre le GLB_DE_BASE tiré', async () => {
    const dossier = dossierDeModeles();
    const manifeste = JSON.parse(readFileSync(join(dossier, 'Essai.manifeste.json'), 'utf8'));
    manifeste.clips.marche = 'Walking_A';
    writeFileSync(join(dossier, 'Essai.manifeste.json'), JSON.stringify(manifeste));
    await expect(recupererModeles({ dossier, cache: temporaire(), telecharger: serveur({ [url]: GLB_DE_BASE }).telecharger, journal: muet })).rejects.toThrow(/clip-absent/);
  });
});

describe('les verdicts gardés (`verdictsDuDossier`)', () => {
  /** Un dossier de modèles, la base `Essai` et l'élément `epee` sur elle, et un cache vide. */
  const dossierEtCache = (base: unknown = baseDeTest()) => {
    const dossier = temporaire();
    deposerModeleDeTest(dossier, 'Essai', base, GLB_DE_BASE);
    deposerModeleDeTest(dossier, 'epee', elementSchema3(), GLB_D_ELEMENT);
    return { dossier, cache: temporaire() };
  };
  /** Par id, accepté (`true`) ou les refus, et le nombre de manifestes jugés pour de bon. */
  const juger = (dossier: string, cache: string) => {
    const { verdicts, erreurs, valides } = verdictsDuDossier(dossier, cache);
    expect(erreurs).toEqual([]);
    return { valides, verdicts: Object.fromEntries(verdicts.map(({ id, verdict }) => [id, verdict.ok || verdict.refus])) };
  };
  it('ne rejuge pas un modèle inchangé depuis son acceptation', () => {
    const { dossier, cache } = dossierEtCache();
    expect(juger(dossier, cache)).toEqual({ valides: 2, verdicts: { Essai: true, epee: true } });
    expect(juger(dossier, cache)).toEqual({ valides: 2 - 2, verdicts: { Essai: true, epee: true } });
  });
  it('rejuge et refuse un manifeste altéré après son acceptation, et l’élément posé sur lui', () => {
    const { dossier, cache } = dossierEtCache();
    juger(dossier, cache);
    writeFileSync(join(dossier, 'Essai.manifeste.json'), JSON.stringify({ ...baseDeTest(), os: ['os-absent'] }));
    const { valides, verdicts } = juger(dossier, cache);
    expect(valides).toBe(2);
    expect(verdicts.Essai).toEqual(expect.arrayContaining([expect.stringContaining('[os-inconnu]')]));
    expect(verdicts.epee).not.toBe(true);
  });
  it('note chaque acceptation sous l’empreinte des sources du validateur réel (`modeles.ts`)', () => {
    const { dossier, cache } = dossierEtCache();
    juger(dossier, cache);
    const lu = JSON.parse(readFileSync(join(cache, MARQUEUR_DES_VERIFIES), 'utf8')) as { acceptes: Record<string, { cle: string }> };
    const validateur = empreinteDesSources(join(__dirname, 'modeles.ts'));
    expect(Object.values(lu.acceptes).map(({ cle }) => cle.split('|')[0])).toEqual([validateur, validateur]);
  });
  it('oublie toute acceptation notée sous une autre empreinte du validateur', () => {
    const { dossier, cache } = dossierEtCache();
    juger(dossier, cache);
    const marqueur = join(cache, MARQUEUR_DES_VERIFIES);
    const lu = JSON.parse(readFileSync(marqueur, 'utf8')) as { acceptes: Record<string, { cle: string }> };
    for (const acceptation of Object.values(lu.acceptes)) acceptation.cle = acceptation.cle.replace(/^[0-9a-f]{64}\|/, `${sha256(Buffer.from('un octet de plus'))}|`);
    writeFileSync(marqueur, JSON.stringify(lu));
    expect(juger(dossier, cache)).toEqual({ valides: 2, verdicts: { Essai: true, epee: true } });
  });
  it('rejuge à chaque appel un modèle refusé', () => {
    const { dossier, cache } = dossierEtCache({ ...baseDeTest(), os: ['os-absent'] });
    expect(juger(dossier, cache).valides).toBe(2);
    expect(juger(dossier, cache).valides).toBe(2);
  });
  it('change l’empreinte du validateur quand un octet change dans une source qu’il importe de proche en proche', () => {
    const d = temporaire();
    writeFileSync(join(d, 'entree.ts'), "import { b } from './b';\nexport const a = b;\n");
    mkdirSync(join(d, 'b'));
    writeFileSync(join(d, 'b', 'index.ts'), "export { c as b } from '../c.mjs';\n");
    writeFileSync(join(d, 'c.mjs'), "import donnees from './donnees.json' with { type: 'json' };\nexport const c = donnees;\n");
    writeFileSync(join(d, 'donnees.json'), '{"valeur":1}');
    writeFileSync(join(d, 'voisin.ts'), 'export const v = 1;\n');
    const avant = empreinteDesSources(join(d, 'entree.ts'));
    writeFileSync(join(d, 'voisin.ts'), 'export const v = 2;\n');
    expect(empreinteDesSources(join(d, 'entree.ts'))).toBe(avant);
    writeFileSync(join(d, 'donnees.json'), '{"valeur":2}');
    expect(empreinteDesSources(join(d, 'entree.ts'))).not.toBe(avant);
  });
});

describe('releaseDe', () => {
  it('range un fichier dans la Release du premier caractère hexadécimal de son nom, une par caractère', () => {
    const hexa = [...'0123456789abcdef'];
    expect(hexa.map((c) => releaseDe(nomDAsset(c.repeat(64), 'glb')))).toEqual(hexa.map((c) => `modeles-3d-${c}`));
    expect(urlDAsset(nomDAsset('a'.repeat(64), 'ogg'))).toBe(`https://github.com/${DEPOT}/releases/download/modeles-3d-a/${'a'.repeat(64)}.ogg`);
  });
});

describe('publierAssets', () => {
  /** Un `gh` simulé : la vue de la Release rend les noms `vue`, ou l'échec `vue` ; `create` et `upload` rendent
   *  `reponses` (succès par défaut) ; toute autre commande lève. Il consigne ses appels. */
  const ghSimule = (vue: string[] | { status: number; stderr: string }, reponses: Partial<Record<'create' | 'upload', ReturnType<Gh>>> = {}) => {
    const appels: string[][] = [];
    const ok = { status: 0, stdout: '', stderr: '' };
    const gh: Gh = (args) => {
      appels.push([...args]);
      const sous = args[1];
      if (sous === 'view') return Array.isArray(vue) ? { ...ok, stdout: JSON.stringify({ assets: vue.map((name) => ({ name })) }) } : { stdout: '', ...vue };
      if (sous === 'create' || sous === 'upload') return reponses[sous] ?? ok;
      throw new Error(`gh ${args.join(' ')} : commande inattendue`);
    };
    return { appels, gh };
  };
  const absente = { status: 1, stderr: 'release not found' };
  /** Le fichier d'octets `octets` déposé sous un dossier temporaire, nommé par son empreinte. */
  const assetDe = (octets: Uint8Array): AssetAPublier => {
    const d = temporaire();
    writeFileSync(join(d, 'animated.glb'), octets);
    return { chemin: join(d, 'animated.glb'), nom: nomDAsset(sha256(octets), 'glb') };
  };
  const asset = () => assetDe(GLB_DE_BASE);
  const RELEASE = releaseDe(`${EMPREINTE}.glb`);
  /** Des octets dont l'empreinte ne commence pas par le caractère de celle de `GLB_DE_BASE`. */
  const AUTRE = (() => {
    for (let i = 0; ; i++) {
      const octets = new Uint8Array(Buffer.from(`autre fichier ${i}`));
      if (sha256(octets)[0] !== EMPREINTE[0]) return octets;
    }
  })();
  it('crée la Release absente du préfixe du nom, titrée de ce préfixe, puis y verse le fichier sous son nom d’asset', () => {
    const { appels, gh } = ghSimule(absente);
    expect(publierAssets([asset()], gh)).toEqual([`${EMPREINTE}.glb`]);
    expect(appels.map((a) => a.slice(0, 3))).toEqual([['release', 'view', RELEASE], ['release', 'create', RELEASE], ['release', 'upload', RELEASE]]);
    expect(appels[1]?.[appels[1].indexOf('--title') + 1]).toBe(`Modèles 3D ${EMPREINTE[0]}`);
    expect(appels[2]?.[appels[2].length - 1]?.endsWith(`${EMPREINTE}.glb`)).toBe(true);
  });
  it('verse deux fichiers de préfixes différents dans deux Releases distinctes, un view et un upload chacune', () => {
    const { appels, gh } = ghSimule([]);
    const autre = assetDe(AUTRE);
    expect(publierAssets([asset(), autre], gh)).toEqual([`${EMPREINTE}.glb`, autre.nom]);
    const autreRelease = releaseDe(autre.nom);
    expect(autreRelease).not.toBe(RELEASE);
    expect(appels.map((a) => a.slice(1, 3))).toEqual([['view', RELEASE], ['view', autreRelease], ['upload', RELEASE], ['upload', autreRelease]]);
    expect(appels.filter((a) => a[1] === 'upload').map((a) => a.filter((x) => x.endsWith('.glb')).map((x) => basename(x)))).toEqual([[`${EMPREINTE}.glb`], [autre.nom]]);
  });
  it('ne vérifie et ne verse que ce que chaque Release ne porte pas', () => {
    const autre = assetDe(AUTRE);
    const { appels, gh } = ghSimule([`${EMPREINTE}.glb`]);
    expect(publierAssets([asset(), autre], gh)).toEqual([autre.nom]);
    expect(appels.filter((a) => a[1] === 'upload').map((a) => a[2])).toEqual([releaseDe(autre.nom)]);
  });
  it('verse une fois un fichier que plusieurs modèles partagent', () => {
    const { appels, gh } = ghSimule([]);
    expect(publierAssets([asset(), asset()], gh)).toEqual([`${EMPREINTE}.glb`]);
    expect(appels.filter((a) => a[1] === 'upload').map((a) => a.filter((x) => x.endsWith('.glb')))).toEqual([[expect.stringMatching(new RegExp(`${EMPREINTE}\\.glb$`))]]);
  });
  it('ne reverse pas un fichier que la Release porte déjà', () => {
    const { appels, gh } = ghSimule([`${EMPREINTE}.glb`]);
    expect(publierAssets([asset()], gh)).toEqual([]);
    expect(appels).toHaveLength(1);
  });
  it('lève, avec la sortie de gh, quand la vue échoue autrement que par une Release absente', () => {
    const { appels, gh } = ghSimule({ status: 4, stderr: 'HTTP 401: Bad credentials' });
    expect(() => publierAssets([asset()], gh)).toThrow(`gh release view ${RELEASE} : code 4\nHTTP 401: Bad credentials`);
    expect(appels).toHaveLength(1);
  });
  it('lève sans rien verser sur un fichier dont l’empreinte n’est pas celle de son nom', () => {
    const { appels, gh } = ghSimule([]);
    const faux = `${'0'.repeat(64)}.glb`;
    expect(() => publierAssets([{ ...asset(), nom: faux }], gh)).toThrow(`empreinte ${EMPREINTE}, ${faux} attendu`);
    expect(appels).toHaveLength(1);
  });
  it('lève, avec la sortie de gh, quand le versement échoue', () => {
    const { gh } = ghSimule([], { upload: { status: 1, stdout: '', stderr: 'HTTP 422: asset exists' } });
    expect(() => publierAssets([asset()], gh)).toThrow(new RegExp(`^gh release upload ${RELEASE} .* : code 1\nHTTP 422: asset exists$`, 's'));
  });
});

describe('les modèles commités', () => {
  const photoDesGlb = (dossier: string) => listerDossier(dossier)
    .filter((nom) => nom.endsWith(fichiersDuModele('').glb))
    .map((nom) => [nom, sha256(readFileSync(join(dossier, nom)))]);

  // La CI restaure le cache partagé. Le délai couvre le tirage des GLB absents du cache.
  it('valident chaque manifeste contre son GLB épinglé sans écrire dans le projet', async () => {
    const avant = photoDesGlb(DOSSIER_DES_MODELES);
    const { modeles: epingles } = modelesEpingles(DOSSIER_DES_MODELES);
    expect(epingles.length).toBeGreaterThan(0);
    const temporaire = await avecModelesCommites((dossier, modeles) => {
      expect(modeles).toEqual(epingles);
      expect(photoDesGlb(dossier)).toEqual(epingles.map(({ model, empreinte }) => [model, empreinte]));
      return dossier;
    });
    expect(existsSync(temporaire)).toBe(false);
    expect(photoDesGlb(DOSSIER_DES_MODELES)).toEqual(avant);
  }, 180_000);
  it.each([
    ['publié', {}],
    ['hors Release', { hors_release: 'essai sur le poste' }],
  ] as const)('valident le GLB %s déjà présent et le gardent dans le cache', async (_, provenance) => {
    const source = dossierDeModeles({ model: 'Essai.glb', model_sha256: EMPREINTE, ...provenance });
    const cache = temporaire();
    writeFileSync(join(source, 'Essai.glb'), GLB_DE_BASE);
    writeFileSync(join(source, 'orphelin.glb'), GLB_DE_BASE);
    const avant = photo(source);
    await avecModelesCommites((dossier) => {
      expect(photoDesGlb(dossier)).toEqual([['Essai.glb', EMPREINTE]]);
    }, { source, cache });
    expect(readFileSync(join(cache, nomDAsset(EMPREINTE, 'glb')))).toEqual(Buffer.from(GLB_DE_BASE));
    expect(photo(source)).toEqual(avant);
  });
  it('sont épinglés chacun par sa provenance', () => {
    const { modeles, erreurs } = modelesEpingles(DOSSIER_DES_MODELES);
    expect(erreurs).toEqual([]);
    expect(modeles.length).toBeGreaterThan(0);
  });
  it('ne suivent aucun fichier hors Release', () => {
    const suivis = listerImage(depotDe(DOSSIER_DES_MODELES), INDEX, '.');
    expect(suivisHorsRelease(modelesEpingles(DOSSIER_DES_MODELES).modeles, suivis)).toEqual([]);
  });
  it('gardent chaque texte de licence à l’octet de l’empreinte que son nom porte (.gitattributes)', () => {
    const licences = listerImage(depotDe(DOSSIER_DES_MODELES), INDEX, '.').filter((f) => /^LICENSE-.*\.txt$/.test(f));
    expect(licences.length).toBeGreaterThan(0);
    const divergentes = licences.filter((f) => !f.endsWith(`-${sha256(readFileSync(join(DOSSIER_DES_MODELES, f))).slice(0, 16)}.txt`));
    expect(divergentes).toEqual([]);
  });
});

describe('suivisHorsRelease', () => {
  const publie = { id: 'humanoide', model: 'humanoide.glb', empreinte: EMPREINTE, licences: ['LICENSE-CC0-1.0-commune.txt'] };
  const local = { id: 'epee-essai', model: 'epee-essai.glb', empreinte: EMPREINTE, licences: ['LICENSE-CC0-1.0-commune.txt', 'LICENSE-CC0-1.0-essai.txt'], hors_release: 'essai sur le poste' };
  it('rend les fichiers suivis d’un modèle hors Release et les licences qu’aucun modèle publié ne nomme', () => {
    const suivis = ['humanoide.glb.import', 'humanoide.manifeste.json', 'humanoide.provenance.json', 'LICENSE-CC0-1.0-commune.txt', 'LICENSE-CC0-1.0-essai.txt', 'epee-essai.glb.import', 'epee-essai.manifeste.json', 'epee-essai.provenance.json', 'epee-essai_bis.manifeste.json'];
    expect(suivisHorsRelease([publie, local], suivis)).toEqual(['LICENSE-CC0-1.0-essai.txt', 'epee-essai.glb.import', 'epee-essai.manifeste.json', 'epee-essai.provenance.json']);
  });
  it('laisse les fichiers des seuls modèles publiés', () => {
    expect(suivisHorsRelease([publie, local], ['humanoide.manifeste.json', 'humanoide.provenance.json', 'LICENSE-CC0-1.0-commune.txt'])).toEqual([]);
  });
});

describe('dossier de production d’une base (#3106)', () => {
  /** Le texte de licence des packs Quaternius UAL1, UAL2 et UBC, à l'octet près (CRLF, espace final). */
  const LICENCE_QUATERNIUS = '-----------------------------\r\nLicense:\r\nCC0 1.0 Universal (CC0 1.0) \r\nPublic Domain Dedication\r\n';
  /** Un texte de licence du pack de corps, distinct de `LICENCE_QUATERNIUS` : chaque pack se relie à SON dépôt. */
  const LICENCE_DU_CORPS = 'Ultimate Base Characters\r\nLicense:\r\nCC0 1.0 Universal (CC0 1.0) \r\n';
  /** Le texte de licence des données MPFB : sans ligne `License:`, sa licence est son titre (LICENSE.ASSETS.md de
   *  makehumancommunity/mpfb2, début). */
  const LICENCE_MPFB = '# Creative Commons CC0 1.0 Universal\n\nCREATIVE COMMONS CORPORATION IS NOT A LAW FIRM AND DOES NOT PROVIDE LEGAL SERVICES.\n';
  const PACKS = ['ual1', 'ual2', 'corps', 'corps-feminin', 'mpfb'] as const;
  /** Un pack : son texte de licence `licence`, de contenu `texte`, à la racine, le fichier source `fichier` deux dossiers plus bas. */
  const pack = (fichier: string, licence = 'License.txt', texte = LICENCE_QUATERNIUS) => {
    const racine = temporaire();
    writeFileSync(join(racine, licence), texte);
    mkdirSync(join(racine, 'Godot', 'sous'), { recursive: true });
    writeFileSync(join(racine, 'Godot', 'sous', fichier), `octets de ${fichier}`);
    return { source: join(racine, 'Godot', 'sous', fichier), licence: join(racine, licence) };
  };
  /** Les fichiers du dossier `data` du pack MPFB, par chemin relatif POSIX : `version.txt`, à la racine, se lit avant
   *  les sous-dossiers mais se trie après eux. */
  const DONNEES_MPFB = { '3dobjs/base.obj': 'octets de base.obj', 'targets/macrodetails/universal.target.gz': 'octets de la cible', 'version.txt': 'octets de version' };
  /** Le pack MPFB : son texte de licence à la racine, sa source le dossier `mpfb/data` qui porte `DONNEES_MPFB`. */
  const packDeDonnees = () => {
    const racine = temporaire();
    writeFileSync(join(racine, 'LICENSE.ASSETS.md'), LICENCE_MPFB);
    for (const [fichier, octets] of Object.entries(DONNEES_MPFB)) {
      mkdirSync(join(racine, 'mpfb', 'data', fichier, '..'), { recursive: true });
      writeFileSync(join(racine, 'mpfb', 'data', fichier), octets);
    }
    return { source: join(racine, 'mpfb', 'data'), licence: join(racine, 'LICENSE.ASSETS.md') };
  };
  /** L'empreinte d'un dossier qui porte `DONNEES_MPFB` : celle de la liste triée « chemin relatif POSIX, SHA-256 ». */
  const EMPREINTE_MPFB = sha256(Buffer.from(Object.entries(DONNEES_MPFB).map(([f, o]) => `${f} ${sha256(Buffer.from(o))}\n`).sort().join('')));
  /** Les sources d'une base et le texte de licence nommé pour chacune, le pack de `remplace` substitué. */
  const packs = (remplace: Partial<Record<(typeof PACKS)[number], ReturnType<typeof pack>>> = {}): { sources: SourcesDeBase; licences: SourcesDeBase } => {
    const p = { ual1: pack('UAL1_Standard.glb'), ual2: pack('UAL2_Standard.glb'), corps: pack('Superhero_Male_FullBody.gltf', 'License_Standard.txt', LICENCE_DU_CORPS),
      'corps-feminin': pack('Superhero_Female_FullBody.gltf', 'License_Standard.txt', LICENCE_DU_CORPS), mpfb: packDeDonnees(), ...remplace };
    return { sources: tableTotale(PACKS, (s) => p[s].source), licences: tableTotale(PACKS, (s) => p[s].licence) };
  };
  /** Le GLB de base exporté dans un dossier de sortie neuf, puis son dossier de production écrit. */
  const construite = (p = packs()): string => {
    const glb = join(temporaire(), 'humanoide.glb');
    writeFileSync(glb, GLB_DE_BASE);
    ecrireProduction({ glb, manifeste: baseDeTest(), ...p });
    return glb;
  };

  it('s’importe avec publication sans geste à la main, licences des packs copiées à l’octet', () => {
    const p = packs();
    const { sources } = p;
    const glb = construite(p);
    const dossier = join(glb, '..');
    ecrireProduction({ glb, manifeste: baseDeTest(), ...p });
    const manifest = JSON.parse(readFileSync(join(dossier, MANIFESTE_DE_PRODUCTION), 'utf8'));
    expect(PACKS.map((s) => readFileSync(join(dossier, `LICENSE-${s}.txt`), 'utf8'))).toEqual([LICENCE_QUATERNIUS, LICENCE_QUATERNIUS, LICENCE_DU_CORPS, LICENCE_DU_CORPS, LICENCE_MPFB]);
    const destination = temporaire();
    const verses: AssetAPublier[] = [];
    const r = importerPersonnage({ dossier, id: 'humanoide', destination, date: '2026-10-29', publier: a => { verses.push(...a); return a.map(x => x.nom); } });
    expect(r.ok ? r.publies : r.refus).toEqual([nomDAsset(sha256(GLB_DE_BASE), 'glb')]);
    expect(verses).toEqual([{ chemin: glb, nom: nomDAsset(sha256(GLB_DE_BASE), 'glb') }]);
    expect(manifest).toEqual({
      model: 'humanoide.glb', model_sha256: sha256(GLB_DE_BASE), manifeste: baseDeTest(),
      packs_sources: tableTotale(PACKS, (s) => ({ path: sources[s], sha256: s === 'mpfb' ? EMPREINTE_MPFB : sha256(readFileSync(sources[s])), licence: `LICENSE-${s}.txt` })),
    });
    expect(r.ok ? r.provenance.licences_de_pack.map((l) => l.fichier).sort() : r.refus)
      .toEqual([nomCC0(LICENCE_QUATERNIUS), nomCC0(LICENCE_DU_CORPS), nomCC0(LICENCE_MPFB)].sort());
    expect(r.ok ? r.provenance.packs_sources : r.refus).toEqual([
      { pack: 'ual1', fichier: 'UAL1_Standard.glb', sha256: sha256(readFileSync(sources.ual1)), licence: nomCC0(LICENCE_QUATERNIUS) },
      { pack: 'ual2', fichier: 'UAL2_Standard.glb', sha256: sha256(readFileSync(sources.ual2)), licence: nomCC0(LICENCE_QUATERNIUS) },
      { pack: 'corps', fichier: 'Superhero_Male_FullBody.gltf', sha256: sha256(readFileSync(sources.corps)), licence: nomCC0(LICENCE_DU_CORPS) },
      { pack: 'corps-feminin', fichier: 'Superhero_Female_FullBody.gltf', sha256: sha256(readFileSync(sources['corps-feminin'])), licence: nomCC0(LICENCE_DU_CORPS) },
      { pack: 'mpfb', fichier: 'data', sha256: EMPREINTE_MPFB, licence: nomCC0(LICENCE_MPFB) },
    ]);
    expect(JSON.parse(readFileSync(join(destination, 'humanoide.manifeste.json'), 'utf8'))).toEqual(baseDeTest());
  });

  it.each<[string, (m: Record<string, unknown>) => void, string]>([
    ['se déclare hors Release', (m) => { m.hors_release = 'essai sur le poste'; }, '[base-hors-release] manifest.json : une base ne peut pas être hors Release'],
    ['porte une raison hors Release vide', (m) => { m.hors_release = ' '; }, '[base-hors-release] manifest.json : une base ne peut pas être hors Release'],
    ['porte un marqueur hors Release nul', (m) => { m.hors_release = null; }, '[base-hors-release] manifest.json : une base ne peut pas être hors Release'],
    ['nomme pour un pack un texte de licence absent du dossier', (m) => { (m.packs_sources as Record<string, Record<string, unknown>>).corps.licence = 'LICENSE-ubc.txt'; }, '[licence-de-pack-absente] corps : LICENSE-ubc.txt'],
  ])('refuse avec et sans publication une production qui %s, sans rien publier ni écrire', (_, muter, refus) => {
    const dossier = join(construite(), '..');
    const manifest = JSON.parse(readFileSync(join(dossier, MANIFESTE_DE_PRODUCTION), 'utf8'));
    muter(manifest);
    writeFileSync(join(dossier, MANIFESTE_DE_PRODUCTION), JSON.stringify(manifest));
    for (const publication of [true, false]) {
      const destination = join(temporaire(), 'modeles');
      const verses: AssetAPublier[] = [];
      const r = importerPersonnage({ dossier, id: 'humanoide', destination, date: '2026-10-29', publier: publication ? (a) => { verses.push(...a); return []; } : null });
      expect(r).toEqual({ ok: false, refus: [refus] });
      expect([verses, existsSync(destination)]).toEqual([[], false]);
    }
  });

  /** Une sortie neuve hors dépôt dont le dossier porte déjà le fichier `etranger`. */
  const sortieAvec = (etranger: string): string => {
    const dossier = temporaire();
    writeFileSync(join(dossier, etranger), 'reste');
    return join(dossier, 'humanoide.glb');
  };
  const sortie = () => join(temporaire(), 'humanoide.glb');
  it.each<[string, () => Promise<{ glb: string; sources: SourcesDeBase; licences: SourcesDeBase }>, RegExp]>([
    ['une sortie qui n’est pas un .glb', async () => ({ glb: join(temporaire(), 'humanoide.gltf'), ...packs() }), /^\[sortie\] .*humanoide\.gltf : un \.glb attendu$/],
    ['une sortie dans l’arbre du dépôt', async () => ({ glb: join(process.cwd(), 'production-3106-sonde', 'humanoide.glb'), ...packs() }), /^\[sortie-dans-le-depot\] /],
    ['une sortie dans l’arbre du dépôt par une jonction', async () => {
      const lien = join(temporaire(), 'lien');
      symlinkSync(process.cwd(), lien, 'junction');
      return { glb: join(lien, 'production-3106-sonde', 'humanoide.glb'), ...packs() };
    }, /^\[sortie-dans-le-depot\] /],
    ['une sortie qui porte un texte de licence périmé', async () => ({ glb: sortieAvec('LICENSE-x.txt'), ...packs() }), /^\[sortie-etrangere\] .* : LICENSE-x\.txt ; /],
    ['une sortie qui porte une source .blend', async () => ({ glb: sortieAvec('humanoide.blend'), ...packs() }), /^\[sortie-etrangere\] .* : humanoide\.blend ; /],
    ['une source absente', async () => ({ glb: sortie(), ...packs({ corps: { ...pack('Superhero_Male_FullBody.gltf', 'License_Standard.txt'), source: join(temporaire(), 'Superhero_Male_FullBody.gltf') } }) }), /^\[source-absente\] --corps .*Superhero_Male_FullBody\.gltf : fichier attendu$/],
    ['une source de pack-fichier donnée en dossier', async () => {
      const ual1 = pack('UAL1_Standard.glb');
      return { glb: sortie(), ...packs({ ual1: { ...ual1, source: join(ual1.source, '..') } }) };
    }, /^\[source-absente\] --ual1 .*sous : fichier attendu$/],
    ['une source --mpfb donnée en fichier', async () => ({ glb: sortie(), ...packs({ mpfb: pack('base.obj') }) }), /^\[source-absente\] --mpfb .*base\.obj : dossier non vide attendu$/],
    ['une source --mpfb vide', async () => {
      const mpfb = packDeDonnees();
      const vide = join(mpfb.source, '..', 'vide');
      mkdirSync(join(vide, 'sous'), { recursive: true });
      return { glb: sortie(), ...packs({ mpfb: { ...mpfb, source: vide } }) };
    }, /^\[source-absente\] --mpfb .*vide : dossier non vide attendu$/],
    ['un texte de licence absent', async () => ({ glb: sortie(), ...packs({ ual2: { ...pack('UAL2_Standard.glb'), licence: join(temporaire(), 'License.txt') } }) }), /^\[licence-absente\] .*License\.txt : texte de licence introuvable$/],
    ['un texte de licence hors des dossiers ancêtres de sa source', async () => ({ glb: sortie(), ...packs({ ual1: { ...pack('UAL1_Standard.glb'), licence: pack('Autre.glb').licence } }) }), /^\[licence-hors-des-ancetres\].*License\.txt : hors des dossiers ancêtres de .*UAL1_Standard\.glb$/],
    ['une construction --mpfb sans texte de licence nommé', async () => {
      const { sources, licences: { mpfb: _, ...licences } } = packs();
      return { glb: sortie(), sources, licences: licences as SourcesDeBase };
    }, /^\[licence-non-nommee\] --licence-mpfb$/],
    ['un texte de licence vide', async () => ({ glb: sortie(), ...packs({ corps: pack('Superhero_Male_FullBody.gltf', 'License_Standard.txt', '\r\n \r\n') }) }), /^\[licence-sans-ligne\] .*License_Standard\.txt : texte vide, ni ligne « License: » ni titre$/],
    ['un texte de licence ni à ligne License: ni à titre connu', async () => ({ glb: sortie(), ...packs({ corps: pack('Superhero_Male_FullBody.gltf', 'License_Standard.txt', 'Public Domain Dedication\r\n') }) }), /^\[licence-inconnue\] .*License_Standard\.txt : « Public Domain Dedication » absente de la table des licences$/],
    ['un texte de licence hors de la table des licences', async () => ({ glb: sortie(), ...packs({ ual2: pack('UAL2_Standard.glb', 'License.txt', 'License: MIT\n') }) }), /^\[licence-inconnue\] .*License\.txt : « MIT » absente de la table des licences$/],
  ])('refuse %s sans rien écrire', async (_, cas, motif) => {
    const { glb, ...p } = await cas();
    const avant = existsSync(join(glb, '..')) ? listerDossier(join(glb, '..')) : null;
    expect(() => ecrireProduction({ glb, manifeste: baseDeTest(), ...p })).toThrow(ProductionRefusee);
    expect(() => ecrireProduction({ glb, manifeste: baseDeTest(), ...p })).toThrow(motif);
    expect(existsSync(join(glb, '..')) ? listerDossier(join(glb, '..')) : null).toEqual(avant);
  });
});
