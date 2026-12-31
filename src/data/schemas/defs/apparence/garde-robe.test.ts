/**
 * #3114, #3113, #3111 — ce que le SCHÉMA de `garde-robe.json` tient au parse : une pièce d'accessoire nomme son
 * emplacement de montage, un ensemble habille UNE chose qu'aucun autre n'habille, toute référence
 * interne (emplacement, pièces) résout dans sa sous-liste, l'id d'une tête est celui d'une race de rendu et
 * aucune autre ligne ne porte un id de race, une tête ou une coiffure ne porte aucune clé de charge, les
 * espèces jouables ont chacune leur tête, un emblème porte un document SVG complet à `viewBox` carré, un corps son dessin
 * au repère de la figurine, son point de tête et son sommet (#6433), seule une pièce
 * d'armure couvre des localisations, une tenue habille une carrière et un culte de manière unique (#3456, #5408).
 */
import { describe, expect, it } from 'vitest';
import { cleDHabille, schema, type HabilleDEnsemble, type TenueId } from './garde-robe';
import { schema as schemaDesRaces } from './raceAppearance';
import gardeRobeJson from '../../../garde-robe.json';
import raceAppearanceJson from '../../../raceAppearance.json';
import speciesJson from '../../../species.json';
import { findCoiffureById, findEnsembleParHabille, findPieceById, findTeteById, gardeRobe } from '../../../index';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDeTest, type LivreDeTest } from '../../catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { catalogueAvec } from '../../../catalogueAvec.testkit';

type Entree = { id: string; [k: string]: unknown };
const avec = (id: string, champs: Record<string, unknown>): Entree[] => {
  const doc: Entree[] = structuredClone(gardeRobeJson);
  Object.assign(doc.find((e) => e.id === id)!, champs);
  return doc;
};
const refus = (doc: unknown, cat = catalogueDuProcessus()): string => {
  const r = parserSousCatalogue(schema, doc, cat);
  expect(r.success, 'le document a parsé alors qu’il devait être REFUSÉ').toBe(false);
  return r.success ? '' : r.error.issues.map((i) => i.message).join(' ');
};

describe('garde-robe.json — têtes, coiffures, emplacements, pièces, ensembles, emblèmes, corps (#3114, #3113, #3111, #6433)', () => {
  it('le document réel parse', () => {
    const r = parserSousCatalogue(schema, gardeRobeJson, catalogueDuProcessus());
    expect(r.success, r.success ? '' : r.error.issues.map((i) => `${i.path.join('.')} : ${i.message}`).join('\n')).toBe(true);
  });

  it('une pièce d’accessoire sans emplacement est refusée', () => {
    expect(refus(avec('insigne', { emplacement: undefined }))).toMatch(/pièce d’accessoire « insigne » EXIGE son emplacement/);
  });

  it('un vêtement peut habiller un emplacement, alors qu’une armure couvre des localisations', () => {
    const cat = catalogueDuProcessus();
    expect(parserSousCatalogue(schema, avec('chemise', { emplacement: { id: 'tete' } }), cat).success).toBe(true);
    expect(refus(avec('casque', { emplacement: { id: 'tete' } }))).toMatch(/« casque » ne porte aucun emplacement/);
  });

  it('un emplacement inconnu est refusé', () => {
    expect(refus(avec('insigne', { emplacement: { id: 'nombril' } }))).toMatch(/« nombril » est hors de la sous-liste « emplacement »/);
  });

  it('un emplacement qui vise une pièce est refusé', () => {
    expect(refus(avec('insigne', { emplacement: { id: 'casque' } }))).toMatch(/« casque » est hors de la sous-liste « emplacement »/);
  });

  it('un `habille` d’un type hors objet/tenue, ou à clé en trop, est refusé', () => {
    for (const type of ['prop', 'apparence']) expect(refus(avec('trapping-bottes', { habille: { id: 'bottes', type } }))).toMatch(/type de référence absent ou inconnu/);
    refus(avec('trapping-bottes', { habille: { id: 'bottes', type: 'trapping', appearance: 'bottes' } }));
  });

  it('un `habille` de tenue résout dans la sous-liste `tenue` de la garde-robe, et elle seule', () => {
    expect(refus(avec('tenue-uniforme-de-soldat', { habille: { id: 'robe-de-moine', type: 'tenue' } }))).toMatch(/« robe-de-moine » est hors de la sous-liste « tenue »/);
    expect(refus(avec('tenue-uniforme-de-soldat', { habille: { id: 'casque', type: 'tenue' } }))).toMatch(/« casque » est hors de la sous-liste « tenue »/);
  });

  it('un `habille` qui ne résout pas dans l’espace de son type est refusé', () => {
    expect(refus(avec('trapping-bottes', { habille: { id: 'cuirasse-de-mithril', type: 'trapping' } }))).toMatch(/« cuirasse-de-mithril » est absent du catalogue des objets/);
  });

  it('deux ensembles qui habillent la même chose sont refusés, quels que soient leurs ids', () => {
    expect(refus(avec('trapping-bottes', { habille: { id: 'gants', type: 'trapping' } }))).toMatch(/les ensembles « trapping-bottes » et « trapping-gants » habillent tous deux \{ id: « gants », type: « trapping » \}/);
    const r = parserSousCatalogue(schema, avec('trapping-bottes', { id: 'cuirasse' }), catalogueDuProcessus());
    expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
  });

  it('le doublon de `habille` se localise sur le `habille` du second ensemble', () => {
    const doc = avec('trapping-bottes', { habille: { id: 'gants', type: 'trapping' } });
    const second = Math.max(...['trapping-bottes', 'trapping-gants'].map((id) => doc.findIndex((e) => e.id === id)));
    const r = parserSousCatalogue(schema, doc, catalogueDuProcessus());
    const issue = r.success ? undefined : r.error.issues.find((i) => i.message.includes('habillent tous deux'));
    expect(issue?.path).toEqual([second, 'habille']);
  });

  it('`cleDHabille` distingue deux couples `{ type, id }` distincts, et eux seuls', () => {
    const couples: HabilleDEnsemble[] = [
      { id: 'plastron', type: 'trapping' },
      { id: 'uniforme-de-soldat', type: 'trapping' },
      { id: 'gants', type: 'trapping' },
      { id: 'uniforme-de-soldat', type: 'tenue' },
    ];
    expect(new Set(couples.map(cleDHabille)).size).toBe(couples.length);
    expect(cleDHabille({ id: 'plastron', type: 'trapping' })).toBe(cleDHabille(couples[0]));
  });

  it('`findEnsembleParHabille` résout tout ensemble par son `habille`, et rien d’un autre type au même id', () => {
    for (const e of gardeRobe) {
      if (e.kind === 'ensemble') expect(findEnsembleParHabille(e.habille), e.id).toBe(e);
    }
    expect(findEnsembleParHabille({ id: 'uniforme-de-soldat', type: 'trapping' })).toBeUndefined();
  });

  it('seule une pièce d’armure couvre des localisations, sans en répéter aucune (#3456)', () => {
    expect(refus(avec('chemise', { localisations: ['corps'] }))).toMatch(/« chemise » n’est pas une armure/);
    expect(refus(avec('casque', { localisations: ['tete', 'tete'] }))).toMatch(/« casque » répète tete/);
    expect(refus(avec('casque', { localisations: ['nuque'] }))).toBeTruthy();
  });

  it('une carrière et son culte désignent au plus une tenue', () => {
    const id = 'uniforme-de-soldat';
    expect(refus(avec(id, { carrieres: ['astronaute'] }))).toBeTruthy();
    const tenue = 'uniforme-bis' as TenueId;
    const ajouts = [
      { id: tenue, type: 'garde-robe', label: 'Uniforme bis', kind: 'tenue', carrieres: ['soldat'], dieux: ['sigmar'] },
      { id: 'ensemble-de-test', type: 'garde-robe', label: 'Ensemble de test', kind: 'ensemble',
        habille: { type: 'tenue', id: tenue }, pieces: ['chemise'] },
    ] satisfies NonNullable<LivreDeTest['garde-robe.json']>;
    const cat = catalogueAvec({ 'garde-robe.json': ajouts });
    const avecCulte = [...gardeRobeJson, ...ajouts];
    const r = parserSousCatalogue(schema, avecCulte, cat);
    expect(r.success, r.success ? '' : r.error.message).toBe(true);
    const duplique = [...avec(id, { dieux: ['sigmar'] }), ...ajouts];
    expect(refus(duplique, cat)).toMatch(/la carrière « soldat » au culte « sigmar » a deux tenues, « uniforme-de-soldat » et « uniforme-bis »/);
  });

  it('une tenue varie toute pièce, de son ensemble ou d’une armure, chacune par une de ses variantes (#6434)', () => {
    const tenue = 'tenue-variee' as TenueId;
    const lignes = (variantesPieces: Record<string, { id: string }>) => [
      { id: tenue, type: 'garde-robe', label: 'Tenue variée', kind: 'tenue', variantesPieces },
      { id: 'ensemble-de-la-tenue-variee', type: 'garde-robe', label: 'Tenue variée', kind: 'ensemble', habille: { type: 'tenue', id: tenue }, pieces: ['bottes'] },
    ] satisfies NonNullable<LivreDeTest['garde-robe.json']>;
    const cat = catalogueAvec({ 'garde-robe.json': lignes({}) });
    const r = parserSousCatalogue(schema, [...gardeRobeJson, ...lignes({ bottes: { id: 'bottines' }, ceinture: { id: 'cordeliere' } })], cat);
    expect(r.success, r.success ? '' : r.error.message).toBe(true);
    expect(refus([...gardeRobeJson, ...lignes({ bottines: { id: 'bottes-a-revers' } })], cat)).toMatch(/« bottines » est hors de la sous-liste « piece »/);
    expect(refus([...gardeRobeJson, ...lignes({ bottes: { id: 'cordeliere' } })], cat)).toMatch(/« cordeliere » est une variante de « ceinture », pas de « bottes »/);
  });

  it('une tenue de culte exige sa carrière, un dieu du catalogue et un ensemble', () => {
    expect(refus(avec('uniforme-de-soldat', { carrieres: undefined, dieux: ['sigmar'] }))).toMatch(/porte un culte sans carrière/);
    expect(refus(avec('uniforme-de-soldat', { dieux: ['culte-inconnu'] }))).toMatch(/« culte-inconnu » est absent du catalogue des dieux/);
    expect(refus(gardeRobeJson.filter((e) => e.id !== 'tenue-uniforme-de-soldat'))).toMatch(/aucun ensemble n’habille la tenue « uniforme-de-soldat »/);
  });

  it('une pièce inconnue dans un ensemble est refusée', () => {
    expect(refus(avec('trapping-gants', { pieces: ['moufles'] }))).toMatch(/« moufles » est hors de la sous-liste « piece »/);
  });

  it('un ensemble qui répète une pièce est refusé', () => {
    expect(refus(avec('trapping-gants', { pieces: ['gants', 'gants'] }))).toMatch(/répète gants/);
  });

  it('une pièce sans catégorie est refusée', () => {
    expect(refus(avec('casque', { categorie: undefined }))).toMatch(/« casque » \(kind « piece »\) exige « categorie »/);
  });

  it('une tête à l’id d’une race de rendu, dessinée, et une coiffure sans dessin parsent', () => {
    const doc = [
      { id: 'race-de-test', type: 'garde-robe', label: 'Tête de test', kind: 'tete', svg: '<svg viewBox="-20 -30 40 40"></svg>', sommet: -10 },
      { id: 'coiffure-test', type: 'garde-robe', label: 'Coiffure de test', kind: 'coiffure' },
    ];
    const cat = catalogueDeTest({ 'raceAppearance.json': [
      { id: 'race-de-test', label: 'Race de test', type: 'raceAppearance', gabarit: { id: 'elance' } },
    ] });
    const r = parserSousCatalogue(schema, doc, cat);
    expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
  });

  it('chaque race de rendu livrée a sa tête dans la garde-robe', () => {
    const tetes = new Set(gardeRobeJson.filter((e) => e.kind === 'tete').map((e) => e.id));
    expect(raceAppearanceJson.filter((race) => !tetes.has(race.id)).map((race) => race.id)).toEqual([]);
  });

  it('une tête dont l’id n’est aucune race de `raceAppearance.json` est refusée', () => {
    expect(refus(avec('nain', { id: 'race-inconnue' }))).toMatch(/la tête « race-inconnue » porte l’id de sa race de rendu — « race-inconnue » est absent du catalogue des races de rendu \(raceAppearance\.json\)/);
  });

  it('une ligne autre qu’une tête à l’id d’une race de `raceAppearance.json` est refusée', () => {
    expect(refus(gardeRobeJson.filter((e) => e.id !== 'vampire').map((e) =>
      e.id === 'crane-rase' ? { ...e, id: 'vampire' } : e))).toMatch(/« vampire » \(kind « coiffure »\) porte l’id d’une race de rendu \(raceAppearance\.json\), que seule une tête porte/);
  });

  it('chaque espèce jouable a sa tête, une par colonne d’apparence (`species.json › refChar`)', () => {
    const tetes = new Set<string>(gardeRobe.filter((e) => e.kind === 'tete').map((e) => e.id));
    expect([...new Set(speciesJson.filter((s) => !s.horsDeLaCreation).map((s) => s.refChar.id))].filter((race) => !tetes.has(race))).toEqual([]);
  });

  it('une clé de charge sur une tête ou une coiffure est refusée', () => {
    expect(refus(avec('humain', { categorie: 'vetement' }))).toMatch(/« categorie » n’appartient qu’au\(x\) cas kind « piece » — refusée sur « humain » \(kind « tete »\)/);
    expect(refus(avec('crane-rase', { emplacement: { id: 'tete' } }))).toMatch(/« emplacement » n’appartient qu’au\(x\) cas kind « piece » — refusée sur « crane-rase » \(kind « coiffure »\)/);
  });

  it.each([
    ['tete', findTeteById],
    ['coiffure', findCoiffureById],
  ] as const)('`find` de la nature « %s » résout toute ligne de sa nature sur elle-même et aucune autre ligne', (kind, find) => {
    for (const e of gardeRobe) {
      if (e.kind === kind) expect(find(e.id), e.id).toBe(e);
      else expect(find(e.id), e.id).toBeUndefined();
    }
  });

  it('un emblème sans dessin est refusé, comme un dessin sur une autre ligne', () => {
    expect(refus(avec('taureau-rouge', { svg: undefined }))).toMatch(/« taureau-rouge » \(kind « embleme »\) exige « svg »/);
    refus(avec('casque', { svg: '<svg viewBox="0 0 8 8"></svg>' }));
  });

  it('un dessin d’emblème qui n’est pas un document SVG est refusé', () => {
    expect(refus(avec('taureau-rouge', { svg: '<g fill="#b01c1c"></g>' }))).toMatch(/l’emblème « taureau-rouge » n’est pas un document « <svg …>…<\/svg> »/);
  });

  it('un dessin d’emblème à viewBox non carré, ou sans viewBox, est refusé', () => {
    expect(refus(avec('taureau-rouge', { svg: '<svg viewBox="0 0 256 128"></svg>' }))).toMatch(/l’emblème « taureau-rouge » porte le viewBox « 0 0 256 128 », carré attendu/);
    expect(refus(avec('taureau-rouge', { svg: '<svg width="256" height="256"></svg>' }))).toMatch(/l’emblème « taureau-rouge » n’a pas de viewBox, carré attendu/);
  });

  it('un dessin d’emblème à prologue XML, commentaire ou doctype en tête, ou à viewBox entre apostrophes, est accepté', () => {
    for (const svg of [
      '<?xml version="1.0" encoding="UTF-8" standalone="no"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 8 8"></svg>\n',
      '<!-- Créé avec Inkscape -->\n<svg viewBox="0 0 8 8"></svg>',
      '<?xml version="1.0"?>\n<!DOCTYPE svg PUBLIC "-//W3C//DTD SVG 1.1//EN" "http://www.w3.org/Graphics/SVG/1.1/DTD/svg11.dtd">\n<svg viewBox="0 0 8 8"></svg>',
      "<svg viewBox='0 0 8 8'></svg>",
      '<svg viewBox = "0,0,8,8"></svg>',
    ]) {
      const r = parserSousCatalogue(schema, avec('taureau-rouge', { svg }), catalogueDuProcessus());
      expect(r.success, `${svg} : ${r.success ? '' : r.error.issues.map((i) => i.message).join(' ')}`).toBe(true);
    }
  });

  it('un dessin d’emblème dont width et height, côté du viewBox à défaut, ne font pas un carré est refusé', () => {
    for (const [attributs, taille] of [
      ['width="300" height="100"', '300 × 100'],
      ['width="300"', '300 × 256'],
      ["height='10cm'", '256 × 10cm'],
      ['width="100" height="100mm"', '100 × 100mm'],
      ['width="auto" height="auto"', 'auto × auto'],
    ]) {
      expect(refus(avec('taureau-rouge', { svg: `<svg viewBox="0 0 256 256" ${attributs}></svg>` }))).toContain(
        `l’emblème « taureau-rouge » a pour taille intrinsèque « ${taille} » (width et height, côté du viewBox à défaut), carrée attendue`,
      );
    }
  });

  it('un dessin d’emblème à width et height carrés, unités comprises, est accepté', () => {
    for (const attributs of ['width="64" height="64"', 'width="512px" height="512"', "width='10cm' height=' 10cm '", 'width="256"', 'height="256px"']) {
      const svg = `<svg viewBox="0 0 256 256" ${attributs}></svg>`;
      const r = parserSousCatalogue(schema, avec('taureau-rouge', { svg }), catalogueDuProcessus());
      expect(r.success, `${svg} : ${r.success ? '' : r.error.issues.map((i) => i.message).join(' ')}`).toBe(true);
    }
  });

  it('un dessin d’emblème au viewBox qui n’a pas quatre nombres est refusé pour cette raison', () => {
    expect(refus(avec('taureau-rouge', { svg: "<svg viewBox='0 0 8'></svg>" }))).toMatch(/l’emblème « taureau-rouge » porte le viewBox « 0 0 8 », quatre nombres attendus/);
  });

  describe('les corps et emblèmes dessinés, sur des lignes témoins (#6433)', () => {
    const CORPS = { id: 'corps-temoin', type: 'garde-robe', label: 'Corps témoin', kind: 'corps', svg: '<svg viewBox="-50 -130 100 150"></svg>', pointDeTete: { x: 10, y: -40 }, sommet: -60 };
    const EMBLEME = { id: 'embleme-temoin', type: 'garde-robe', label: 'Emblème témoin', kind: 'embleme', svg: '<svg viewBox="0 0 8 8"></svg>' };
    const avecTemoin = (ligne: Entree, champs: Record<string, unknown>): Entree[] => [...structuredClone(gardeRobeJson), { ...ligne, ...champs }];
    const parse = (ligne: Entree, champs: Record<string, unknown>) => {
      const r = parserSousCatalogue(schema, avecTemoin(ligne, champs), catalogueDuProcessus());
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    };

    it('un corps exige son dessin, son point de tête et son sommet', () => {
      for (const cle of ['svg', 'pointDeTete', 'sommet']) expect(refus(avecTemoin(CORPS, { [cle]: undefined }))).toContain(`« corps-temoin » (kind « corps ») exige « ${cle} »`);
    });

    it('un corps place sa tête en abscisse et ordonnée nommées', () => {
      expect(refus(avecTemoin(CORPS, { pointDeTete: [10, -40] }))).toBeTruthy();
      parse(CORPS, { pointDeTete: { x: -3.5, y: -12 }, sommet: -12 });
    });

    it('le sommet d’un corps tient entre le haut de son repère et son point de tête, bornes comprises', () => {
      expect(refus(avecTemoin(CORPS, { sommet: -131 }))).toContain('le corps « corps-temoin » porte le sommet -131, entre -130 et son point de tête (-40) attendu');
      expect(refus(avecTemoin(CORPS, { sommet: -39 }))).toContain('le corps « corps-temoin » porte le sommet -39, entre -130 et son point de tête (-40) attendu');
      for (const sommet of [-130, -40]) parse(CORPS, { sommet });
    });

    it('un dessin de corps hors de son repère est refusé, à son repère il est accepté', () => {
      expect(refus(avecTemoin(CORPS, { svg: '<svg viewBox="0 0 100 150"></svg>' }))).toContain('le corps « corps-temoin » porte le viewBox « 0 0 100 150 », « -50 -130 100 150 » attendu');
      expect(refus(avecTemoin(CORPS, { svg: '<svg width="100" height="150"></svg>' }))).toContain('le corps « corps-temoin » n’a pas de viewBox, « -50 -130 100 150 » attendu');
      parse(CORPS, { svg: '<svg viewBox="-50,-130,100,150"></svg>' });
    });

    it('un corps qu’on monte porte ses trois couches de face et tournées, chacune à son repère', () => {
      const couche = CORPS.svg, point = { x: 0, y: -40 }, vue = { fond: couche, tronc: couche, devant: couche, mors: [point, point], garrot: point }, montee = { selle: 50, ecart: 18, face: vue, tournee: vue };
      parse(CORPS, { montee });
      expect(refus(avecTemoin(CORPS, { montee: { ...montee, tournee: { ...vue, devant: '<svg viewBox="0 0 8 8"></svg>' } } }))).toContain('la monture « corps-temoin » porte le viewBox « 0 0 8 8 », « -50 -130 100 150 » attendu');
      expect(refus(avecTemoin(CORPS, { montee: { ...montee, face: { ...vue, mors: [point] } } }))).toBeTruthy();
    });

    it.each([
      ['l’emblème', EMBLEME, '0 0 8 8'],
      ['le corps', CORPS, '-50 -130 100 150'],
    ])('%s refuse un dessin qui n’est pas nu : métadonnées, attributs id et class, espace de noms préfixé', (nature, ligne, viewBox) => {
      const dessin = (dedans: string, racine = '') => `<svg viewBox="${viewBox}"${racine}>${dedans}</svg>`;
      expect(refus(avecTemoin(ligne, { svg: dessin('<metadata><x/></metadata>') }))).toContain(`${nature} « ${ligne.id} » porte un bloc <metadata>, document nu attendu`);
      expect(refus(avecTemoin(ligne, { svg: dessin('<path id="p" d="M0 0"/>') }))).toContain(`${nature} « ${ligne.id} » porte un attribut id, document nu attendu`);
      expect(refus(avecTemoin(ligne, { svg: dessin('<path class="anime" d="M0 0"/>') }))).toContain(`${nature} « ${ligne.id} » porte un attribut class, document nu attendu`);
      expect(refus(avecTemoin(ligne, { svg: dessin('', ' xmlns:c2pa="http://c2pa.org/manifest"') }))).toContain(`${nature} « ${ligne.id} » déclare l’espace de noms « c2pa », document nu attendu`);
      expect(refus(avecTemoin(ligne, { svg: dessin('<g><path d="M0 0"/>') }))).toContain('ferme un <svg> qui n’est pas le dernier ouvert');
      parse(ligne, { svg: dessin('<path d="M0 0"/>') });
    });
  });

  describe('les corps de race (#6464)', () => {
    const FIGURINE = '<svg viewBox="-50 -130 100 150"></svg>', COIFFURE = '<svg viewBox="-20 -30 40 60"></svg>';
    const CORPS = { id: 'corps-de-race-temoin', type: 'garde-robe', label: 'Corps de race témoin', kind: 'corps-de-race', dessins: { torse: FIGURINE }, flancs: { torse: { min: -12, max: 12 }, jambes: { min: -10, max: 10 } }, manches: 'peau', mains: 'peau', griffes: true };
    const avecCorps = (champs: Record<string, unknown>): Entree[] => [...structuredClone(gardeRobeJson), { ...CORPS, ...champs }];

    it('un corps de race porte ses flancs, l’arrière en négatif avant l’avant (#6485)', () => {
      expect(refus(avecCorps({ flancs: undefined }))).not.toBe('');
      expect(refus(avecCorps({ flancs: { torse: { min: 12, max: -12 }, jambes: { min: -10, max: 10 } } }))).not.toBe('');
      expect(refus(avecCorps({ flancs: { torse: { min: -12, max: -14 }, jambes: { min: -10, max: 10 } } }))).toContain('l’arrière est négatif et précède l’avant');
    });

    it('chaque dessin d’un corps de race tient au repère de la figurine, et aucun ne dessine la tête', () => {
      expect(refus(avecCorps({ dessins: { jambes: COIFFURE } }))).toContain('le dessin « jambes » de « corps-de-race-temoin » porte le viewBox « -20 -30 40 60 », « -50 -130 100 150 » attendu');
      expect(refus(avecCorps({ dessins: { torse: FIGURINE, tete: COIFFURE } }))).toContain('le corps de race « corps-de-race-temoin » ne dessine pas la tête');
      expect(refus(avecCorps({ dessins: { torse: FIGURINE, monture: FIGURINE } }))).toContain('le corps de race « corps-de-race-temoin » ne dessine pas de monture');
      const r = parserSousCatalogue(schema, avecCorps({ dessins: { dos: FIGURINE, torse: FIGURINE, jambes: FIGURINE } }), catalogueDuProcessus());
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });

    it('la race nomme en `corps` un corps de race, et rien d’autre', () => {
      const ajouts = [
        { id: 'corps-de-race-temoin', type: 'garde-robe', label: 'Corps de race témoin', kind: 'corps-de-race', dessins: { torse: FIGURINE }, flancs: { torse: { min: -12, max: 12 }, jambes: { min: -10, max: 10 } } },
        { id: 'tenue-temoin-du-corps' as TenueId, type: 'garde-robe', label: 'Tenue témoin', kind: 'tenue' },
      ] satisfies NonNullable<LivreDeTest['garde-robe.json']>;
      const cat = catalogueAvec({ 'garde-robe.json': ajouts });
      const races = (corps: string) => [...structuredClone(raceAppearanceJson), { id: 'race-temoin-du-corps', type: 'raceAppearance', label: 'Race témoin', gabarit: { id: 'moyen' }, corps: { id: corps } }];
      const refusee = parserSousCatalogue(schemaDesRaces, races('tenue-temoin-du-corps'), cat);
      expect(refusee.success ? '' : refusee.error.issues.map((i) => i.message).join(' ')).toContain('« tenue-temoin-du-corps » est hors de la sous-liste « corps-de-race »');
      const r = parserSousCatalogue(schemaDesRaces, races('corps-de-race-temoin'), cat);
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });
  });

  describe('les pièces dessinées sur le pion (#6455)', () => {
    const TENUE = { id: 'tenue-temoin', type: 'garde-robe', label: 'Tenue témoin', kind: 'tenue', parDefaut: true };
    const ENSEMBLE = { id: 'ensemble-temoin', type: 'garde-robe', label: 'Ensemble témoin', kind: 'ensemble', habille: { id: 'tenue-temoin', type: 'tenue' }, pieces: ['chemise'] };

    it('chaque dessin d’une pièce tient au repère de sa partie : la figurine pour le torse, la coiffure pour la tête', () => {
      expect(refus(avec('chemise', { dessins: { torse: '<svg viewBox="-20 -30 40 60"></svg>' } }))).toContain('le dessin « torse » de « chemise » porte le viewBox « -20 -30 40 60 », « -50 -130 100 150 » attendu');
      expect(refus(avec('bonnet', { dessins: { tete: '<svg viewBox="-50 -130 100 150"></svg>' }, sommet: -10 }))).toContain('le dessin « tete » de « bonnet » porte le viewBox « -50 -130 100 150 », « -20 -30 40 60 » attendu');
      const r = parserSousCatalogue(schema, avec('bonnet', { dessins: { tete: '<svg viewBox="-20 -30 40 60"></svg>', torse: '<svg viewBox="-50 -130 100 150"></svg>' }, sommet: -10 }), catalogueDuProcessus());
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });

    it('une pièce porte le sommet de son dessin de tête avec lui, et l’un sans l’autre jamais', () => {
      expect(refus(avec('bonnet', { dessins: { tete: '<svg viewBox="-20 -30 40 60"></svg>' }, sommet: undefined }))).toContain('« bonnet » porte son sommet avec son dessin de tête');
      expect(refus(avec('bonnet', { dessins: undefined, sommet: -10 }))).toContain('« bonnet » porte son sommet avec son dessin de tête');
    });

    it('une coupe d’allure tient chaque dessin au repère de sa partie, et porte la taille de l’emblème avec son point emblème (#6485)', () => {
      const FIG = '<svg viewBox="-50 -130 100 150"></svg>';
      expect(refus(avec('chemise', { allures: { voute: { dessins: { torse: '<svg viewBox="-20 -30 40 60"></svg>' } } } }))).toContain('le dessin « voute torse » de « chemise » porte le viewBox « -20 -30 40 60 », « -50 -130 100 150 » attendu');
      expect(refus(avec('chemise', { allures: { brute: { dessins: { torse: FIG }, points: { embleme: { x: 0, y: -46 } } } } }))).toContain('« chemise » porte la taille de l’emblème avec son point emblème');
      expect(refus(avec('chemise', { allures: { brute: { dessins: { tete: FIG } } } }))).not.toBe('');
      const r = parserSousCatalogue(schema, avec('chemise', { allures: { os: { dessins: { torse: FIG }, points: { embleme: { x: 0, y: -46 } }, tailleDeLEmbleme: 6 } } }), catalogueDuProcessus());
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });

    it('une variante ne porte de coupe d’allure qu’avec ses dessins (#6485)', () => {
      const COUPE = { voute: { dessins: { torse: '<svg viewBox="-50 -130 100 150"></svg>' } } };
      const variante = gardeRobeJson.find((e) => e.kind === 'variante' && !('dessins' in e))!.id;
      expect(refus(avec(variante, { allures: COUPE }))).toContain(`la variante « ${variante} » sans dessins montre ceux de sa pièce, et ne porte aucune coupe d’allure`);
      const dessinee = gardeRobeJson.find((e) => e.kind === 'variante' && 'dessins' in e && !('sommet' in e))!.id;
      const r = parserSousCatalogue(schema, avec(dessinee, { allures: COUPE }), catalogueDuProcessus());
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });

    it('une pièce porte la taille de l’emblème avec son point emblème, et l’un sans l’autre jamais', () => {
      expect(refus(avec('chemise', { points: { embleme: { x: 0, y: -46 } } }))).toContain('« chemise » porte la taille de l’emblème avec son point emblème');
      expect(refus(avec('chemise', { tailleDeLEmbleme: 6 }))).toContain('« chemise » porte la taille de l’emblème avec son point emblème');
      const r = parserSousCatalogue(schema, avec('chemise', { points: { embleme: { x: 0, y: -46 } }, tailleDeLEmbleme: 6 }), catalogueDuProcessus());
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });

    it('une variante porte les points qu’elle offre, au schéma de ceux d’une pièce', () => {
      const variante = (points: unknown) => [...structuredClone(gardeRobeJson), { id: 'variante-temoin', type: 'garde-robe', label: 'Variante témoin', kind: 'variante', piece: { id: 'bonnet' }, points }];
      const r = parserSousCatalogue(schema, variante({ cimier: { x: 0, y: -13 } }), catalogueDuProcessus());
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
      expect(parserSousCatalogue(schema, variante({ cimier: { x: 0 } }), catalogueDuProcessus()).success).toBe(false);
    });

    it('une pièce exige son rang', () => {
      expect(refus(avec('chemise', { rang: undefined }))).toContain('« chemise » (kind « piece ») exige « rang »');
    });

    it('une seule tenue est par défaut', () => {
      const doc = [...structuredClone(gardeRobeJson), TENUE, ENSEMBLE];
      expect(refus(doc)).toMatch(/une seule tenue est par défaut, pas « [^»]+ », « tenue-temoin »/);
    });
  });

  describe('les têtes et coiffures dessinées (#6432)', () => {
    it('une tête exige son dessin et son sommet', () => {
      for (const cle of ['svg', 'sommet']) expect(refus(avec('humain', { [cle]: undefined }))).toContain(`« humain » (kind « tete ») exige « ${cle} »`);
    });

    it('une coiffure porte son sommet avec son dessin, et l’un sans l’autre jamais', () => {
      for (const champs of [{ sommet: undefined }, { svg: undefined }]) expect(refus(avec('crete', champs))).toContain('la coiffure « crete » porte son sommet avec son dessin, et l’un sans l’autre jamais');
    });

    it('le sommet d’une tête ou d’une coiffure tient entre le haut de son repère et le centre du visage, bornes comprises', () => {
      expect(refus(avec('humain', { sommet: -31 }))).toContain('la tête « humain » porte le sommet -31, entre -30 et le centre du visage (0) attendu');
      expect(refus(avec('crete', { sommet: 1 }))).toContain('la coiffure « crete » porte le sommet 1, entre -30 et le centre du visage (0) attendu');
      for (const [id, sommet] of [['humain', -30], ['crete', 0]] as const) {
        const r = parserSousCatalogue(schema, avec(id, { sommet }), catalogueDuProcessus());
        expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
      }
    });

    it('un dessin de tête ou de coiffure hors de son repère est refusé, une coiffure peut ne rien dessiner', () => {
      expect(refus(avec('nain', { svg: '<svg viewBox="-20 -30 40 60"></svg>' }))).toContain('la tête « nain » porte le viewBox « -20 -30 40 60 », « -20 -30 40 40 » attendu');
      expect(refus(avec('crete', { svg: '<svg viewBox="-20 -30 40 40"></svg>' }))).toContain('la coiffure « crete » porte le viewBox « -20 -30 40 40 », « -20 -30 40 60 » attendu');
      expect(refus(avec('moustache', { svg: '<svg viewBox="-20 -30 40 60"><metadata/></svg>' }))).toContain('la coiffure « moustache » porte un bloc <metadata>, document nu attendu');
      const r = parserSousCatalogue(schema, avec('moustache', { svg: undefined, sommet: undefined, rase: true }), catalogueDuProcessus());
      expect(r.success, r.success ? '' : r.error.issues.map((i) => i.message).join(' ')).toBe(true);
    });

    it('seule une coiffure rase la tête', () => {
      expect(refus(avec('humain', { rase: true }))).toMatch(/« rase » n’appartient qu’au\(x\) cas kind « coiffure » — refusée sur « humain » \(kind « tete »\)/);
    });
  });

  describe('les armes et boucliers dessinés, sur des lignes témoins (#6442)', () => {
    const svg = (repere: string) => `<svg viewBox="${repere}"></svg>`;
    const [D_ARME, DE_BOUCLIER] = ['-40 -90 80 135', '-20 -24 40 48'].map(svg) as [string, string];
    const ARME = { id: 'arme-temoin', type: 'garde-robe', label: 'Arme témoin', kind: 'arme', svg: D_ARME, port: 'lame', longueur: 40 };
    const BOUCLIER = { id: 'bouclier-temoin', type: 'garde-robe', label: 'Bouclier témoin', kind: 'bouclier', svg: DE_BOUCLIER, umbo: DE_BOUCLIER, points: { embleme: { x: 0, y: 0 } }, tailleDeLEmbleme: 12 };
    const avecTemoin = (ligne: Entree, champs: Record<string, unknown> = {}): Entree[] => [...structuredClone(gardeRobeJson), { ...ligne, ...champs }];

    it('chacun parse, et exige ce que la figurine en lit', () => {
      for (const ligne of [ARME, BOUCLIER]) expect(parserSousCatalogue(schema, avecTemoin(ligne), catalogueDuProcessus()).success).toBe(true);
      for (const cle of ['svg', 'port', 'longueur']) expect(refus(avecTemoin(ARME, { [cle]: undefined }))).toContain(`« arme-temoin » (kind « arme ») exige « ${cle} »`);
      for (const cle of ['svg', 'umbo', 'points', 'tailleDeLEmbleme']) expect(refus(avecTemoin(BOUCLIER, { [cle]: undefined }))).toContain(`« bouclier-temoin » (kind « bouclier ») exige « ${cle} »`);
    });

    it.each([
      ['l’arme', ARME, 'svgAuFourreau', '-40 -90 80 135'],
      ['le bouclier', BOUCLIER, 'umbo', '-20 -24 40 48'],
    ])('%s refuse tout dessin hors de son repère', (nature, ligne, champ, repere) => {
      for (const cle of ['svg', champ]) expect(refus(avecTemoin(ligne, { [cle]: svg('0 0 9 9') }))).toContain(`${nature} « ${ligne.id} » porte le viewBox « 0 0 9 9 », « ${repere} » attendu`);
    });

    it('le dessin d’une facture se tient au repère de l’arme', () => {
      expect(refus(avecTemoin(ARME, { factures: { brutale: { svg: svg('0 0 9 9') } } }))).toContain('l’arme « arme-temoin » porte le viewBox « 0 0 9 9 »');
      expect(parserSousCatalogue(schema, avecTemoin(ARME, { factures: { brutale: { svg: D_ARME } } }), catalogueDuProcessus()).success).toBe(true);
    });
  });

  it('`findPieceById` résout toute pièce sur elle-même et aucune autre ligne', () => {
    for (const e of gardeRobe) {
      if (e.kind === 'piece') expect(findPieceById(e.id), e.id).toBe(e);
      else expect(findPieceById(e.id), e.id).toBeUndefined();
    }
  });
});
