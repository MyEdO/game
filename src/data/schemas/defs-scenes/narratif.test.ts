/**
 * Cadre de campagne (#717) — porte de DONNÉE du bloc `narratif` : l'ouverture cérémonielle et la
 * clôture du chapitre sont OPTIONNELLES (les paquets sans cadre restent valides), leurs champs
 * porteurs sont exigés, et la Condition de clôture est bornée aux kinds évaluables hors combat
 * (sinon elle serait FAUSSE en silence : le chapitre ne se fermerait jamais).
 */
import { describe, it, expect } from 'vitest';
import { narratifSchema } from './narratif';
import { emptyNarratif } from '../../../noyau/monde/campaignNarratif';
import { mesureDuParse } from '../grammaire/ref';
import { versDisque } from '../grammaire/prose';
import { idsDeLaSousListe } from '../catalogue/ids';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { RACINE_D_APPARENCE } from '../grammaire/sousListes';
import { objetDeCampagne } from '../../../scenes/fixtures/objetDeCampagne.testkit';
import { findTrappingById } from '../../index';
import { parserSousCatalogue, jugerSousCatalogue } from '../catalogue/references';
import { catalogueDuBanc } from '../../../noyau/banc.testkit';

const CAT = catalogueDuBanc();

const vide = emptyNarratif();
const ouverture = { titre: 'L’Ennemi Intérieur', pitch: 'Nos héros forment un groupe hétéroclite.' };

describe('narratifSchema — cadre de campagne (#717)', () => {
  it('un narratif SANS ouverture ni clôture parse (les 4 registres suffisent)', () => {
    expect(parserSousCatalogue(narratifSchema, vide, catalogueDuProcessus()).success).toBe(true);
  });

  it('une ouverture COMPLÈTE parse (surtitre/sousTitre/chapitre/source/ambiance optionnels)', () => {
    const r = parserSousCatalogue(narratifSchema, {
      ...vide,
      ouverture: {
        ...ouverture,
        surtitre: 'Une campagne pour Warhammer Fantasy Roleplay',
        sousTitre: { texte: 'Tome 1' },
        chapitre: 'Chapitre 1',
        source: { book: 'ennemi-dans-l-ombre', page: 12, note: 'EDO 01 l.5' },
        ambiance: 'veillee',
      },
    }, catalogueDuProcessus());
    expect(r.success).toBe(true);
  });

  it('une ouverture SANS titre est refusée, et le message NOMME le champ', () => {
    const r = parserSousCatalogue(narratifSchema, { ...vide, ouverture: { pitch: 'x' } }, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('titre');
  });

  it('une ouverture SANS pitch (ou à pitch vide) est refusée, et le message NOMME le champ', () => {
    const sans = parserSousCatalogue(narratifSchema, { ...vide, ouverture: { titre: 'x' } }, catalogueDuProcessus());
    expect(sans.success).toBe(false);
    expect(JSON.stringify(sans.error?.issues)).toContain('pitch');
    const vide2 = parserSousCatalogue(narratifSchema, { ...vide, ouverture: { titre: 'x', pitch: '' } }, catalogueDuProcessus());
    expect(vide2.success).toBe(false);
    expect(JSON.stringify(vide2.error?.issues)).toContain('pitch');
  });

  it('une ambiance hors des deux strates connues est refusée', () => {
    expect(parserSousCatalogue(narratifSchema, { ...vide, ouverture: { ...ouverture, ambiance: 'aurore' } }, catalogueDuProcessus()).success).toBe(false);
  });

  it('une clôture `flag` parse ; un kind INCONNU et un kind non évaluable hors combat sont refusés', () => {
    expect(parserSousCatalogue(narratifSchema, {
      ...vide,
      clotures: [{ id: 'fin', when: { kind: 'flag', expr: 'chapitre-accompli' }, titre: 'Chapitre 1 — accompli' }],
    }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(narratifSchema, {
      ...vide,
      clotures: [{ id: 'fin', when: { kind: 'jamais-vu' }, titre: 'x' }],
    }, catalogueDuProcessus()).success).toBe(false);
    const horsContexte = parserSousCatalogue(narratifSchema, {
      ...vide,
      clotures: [{ id: 'fin', when: { kind: 'slThreshold', op: '>=', value: 2 }, titre: 'x' }],
    }, catalogueDuProcessus());
    expect(horsContexte.success).toBe(false);
    expect(JSON.stringify(horsContexte.error?.issues)).toContain('slThreshold');
  });

  it('plusieurs fins parsent, chacune à sa tenue ; un id en double et une tenue nulle sont refusés', () => {
    const fin = (id: string, over: Record<string, unknown> = {}) => ({ id, when: { kind: 'flag', expr: id }, titre: 'Fin', ...over });
    const lit = (...clotures: unknown[]) => parserSousCatalogue(narratifSchema, { ...vide, clotures }, catalogueDuProcessus()).success;
    expect([lit(fin('a'), fin('b', { pendantJours: 30 })), lit(fin('a'), fin('a')), lit(fin('a', { pendantJours: 0 }))]).toEqual([true, false, false]);
  });

  it('une clôture SANS titre est refusée', () => {
    const r = parserSousCatalogue(narratifSchema, { ...vide, clotures: [{ id: 'fin', when: { kind: 'always' } }] }, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('titre');
  });

  /**
   * La fin NEUVE de l'éditeur (`CORPS_NEUFS`, « Ajouter une fin ») naît en
   * `{kind:'flag', expr:''}` : NON satisfiable, et REFUSÉE à la sauvegarde tant que l'auteur n'a pas
   * nommé son drapeau. Le défaut d'avant (`{kind:'always'}`) était satisfiable D'EMBLÉE : le premier
   * lot d'effets de la partie fermait le chapitre.
   */
  it('la clôture NEUVE de l’éditeur ne se sauvegarde pas telle quelle : le drapeau vide est NOMMÉ', () => {
    const r = parserSousCatalogue(narratifSchema, { ...vide, clotures: [{ id: 'fin', when: { kind: 'flag', expr: '' }, titre: 'Chapitre 1' }] }, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(JSON.stringify(r.error?.issues)).toContain('expr');
  });
});

/**
 * Lien vers les fiches de dossier de chapitre (#2290) : `couvre` sur un preset PNJ et sur un indice
 * (`couvreSchema`, `./communs.ts`), et le registre `ecartes` — une entrée de fiche écartée par
 * l'adaptation, au format `ID_D_ENTREE` (`src/data/schemas/source/dossier.ts`), avec un motif non vide, une
 * seule fois.
 */
describe('narratifSchema — `couvre` et `ecartes` (#2290)', () => {
  const affaire = { id: 'affaire-a', titre: 'x' };
  const indice = (over: Record<string, unknown> = {}) => ({ id: 'indice-1', affaireId: 'affaire-a', kind: 'indice', titre: 'x', stades: [{ id: 'stade-1', prose: '' }], ...over });
  const issues = (r: { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } }) =>
    (r.error?.issues ?? []).map((i) => `${i.path.join('.')} :: ${i.message}`);

  it('`couvre` passe sur un preset PNJ et sur un indice ; hors format ou en double, refusé au chemin', () => {
    expect(parserSousCatalogue(narratifSchema, { ...vide, presetsPnj: [{ id: 'le-borgne', base: { id: 'gobelin' }, couvre: ['EDO-01#pnj2'] }] }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(narratifSchema, { ...vide, affaires: [affaire], indices: [indice({ couvre: ['EDO-01#ind1', 'EDO-01#sec1'] })] }, catalogueDuProcessus()).success).toBe(true);
    expect(issues(parserSousCatalogue(narratifSchema, { ...vide, presetsPnj: [{ id: 'le-borgne', base: { id: 'gobelin' }, couvre: ['pnj2'] }] }, catalogueDuProcessus())))
      .toEqual(['presetsPnj.0.couvre.0 :: entrée de fiche : « <ABBR>-<NN>#<id> » attendu.']);
    expect(issues(parserSousCatalogue(narratifSchema, { ...vide, affaires: [affaire], indices: [indice({ couvre: ['EDO-01#ind1', 'EDO-01#ind1'] })] }, catalogueDuProcessus())))
      .toEqual(['indices.0.couvre.1 :: « EDO-01#ind1 » dupliqué : « entrée de fiche » identifie l’élément dans sa liste, il y est unique.']);
  });

  it('`ecartes` : une entrée et son motif passent ; le registre est optionnel', () => {
    expect(parserSousCatalogue(narratifSchema, { ...vide, ecartes: [{ entree: 'EDO-01#b7', motif: 'Scène coupée : la diligence ne s’arrête pas au relais.' }] }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(narratifSchema, { ...vide, ecartes: [] }, catalogueDuProcessus()).success).toBe(true);
  });

  it('`ecartes` : entrée hors format, entrée en double, motif vide ou blanc, refusés au chemin', () => {
    expect(issues(parserSousCatalogue(narratifSchema, { ...vide, ecartes: [{ entree: 'EDO-01', motif: 'x' }] }, catalogueDuProcessus())))
      .toEqual(['ecartes.0.entree :: entrée de fiche : « <ABBR>-<NN>#<id> » attendu.']);
    expect(issues(parserSousCatalogue(narratifSchema, { ...vide, ecartes: [{ entree: 'EDO-01#b7', motif: 'x' }, { entree: 'EDO-01#b7', motif: 'y' }] }, catalogueDuProcessus())))
      .toEqual(['ecartes.1 :: « EDO-01#b7 » dupliqué : « entree » identifie l’élément dans sa liste, il y est unique.']);
    expect(issues(parserSousCatalogue(narratifSchema, { ...vide, ecartes: [{ entree: 'EDO-01#b7', motif: '' }] }, catalogueDuProcessus()))).toEqual(['ecartes.0.motif :: motif vide.']);
    expect(issues(parserSousCatalogue(narratifSchema, { ...vide, ecartes: [{ entree: 'EDO-01#b7', motif: '   ' }] }, catalogueDuProcessus()))).toEqual(['ecartes.0.motif :: motif vide.']);
  });
});

describe('narratifSchema — apparence d’un objet embarqué (#2972)', () => {
  const [forme, autre] = idsDeLaSousListe('apparence', RACINE_D_APPARENCE, catalogueDuProcessus());
  const objet = objetDeCampagne({ id: 'objet-de-sonde', label: 'Objet de sonde', shape: { id: forme }, formChoices: [forme, autre] }, CAT);

  it('le parse de mesure d’un objet à forme ne lève pas et rend ses références `apparence`, au chemin de la donnée', () => {
    const { reperes } = jugerSousCatalogue(catalogueDuProcessus(), () => mesureDuParse(narratifSchema, { ...vide, objets: [objet] }));
    expect(reperes.filter((r) => r.type === 'apparence').map((r) => r.path.join('.')).sort()).toEqual(
      ['objets.0.formChoices.0', 'objets.0.formChoices.1', 'objets.0.formesALame.0', 'objets.0.formesALame.1', 'objets.0.shape.id'],
    );
  });

  it('une forme hors du catalogue des apparences est refusée au chemin de son id', () => {
    const r = parserSousCatalogue(narratifSchema, { ...vide, objets: [{ ...objet, shape: { id: 'forme-inconnue-de-sonde' } }] }, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.path.join('.'))).toContain('objets.0.shape.id');
  });
});

/** #4171 — l'objet de campagne reprend l'entrée du catalogue des possessions avec un profil fixe. */
describe('narratifSchema — objet de campagne au schéma du catalogue (#4171)', () => {
  const chemins = (objet: Record<string, unknown>) => {
    const r = parserSousCatalogue(narratifSchema, { ...vide, objets: [objet] }, catalogueDuProcessus());
    return r.success ? [] : r.error.issues.map((i) => i.path.join('.'));
  };
  const sans = (cles: readonly string[], objet: Record<string, unknown> = objetDeCampagne({}, CAT)) =>
    Object.fromEntries(Object.entries(objet).filter(([k]) => !cles.includes(k)));

  it('l’objet de la fixture parse', () => {
    expect(chemins(objetDeCampagne({}, CAT))).toEqual([]);
  });

  it('réserve les variantes réglées et les Atouts au choix aux possessions du catalogue global', () => {
    const armeLocale = {
      ...findTrappingById('hallebarde')!,
      id: 'arme-de-campagne',
      label: 'Arme de campagne',
    };
    const { variants, ...profilFixe } = armeLocale;
    const variante = variants?.[0];
    expect(variante).toBeDefined();
    expect(chemins(profilFixe)).toEqual([]);
    expect(chemins({ ...profilFixe, variants: [variante] })).toEqual(['objets.0.variants']);
    expect(chemins({ ...profilFixe, qualitesAuChoix: ['taille', 'empaleuse'] })).toEqual(['objets.0.qualitesAuChoix']);
  });

  it('sans `source`, sans `categorie`, sans `qualities` : refusé, chaque champ au chemin de sa faute', () => {
    expect(chemins(sans(['source', 'categorie', 'qualities']))).toEqual(expect.arrayContaining(['objets.0.source', 'objets.0.categorie', 'objets.0.qualities']));
  });

  it('une clé inconnue est refusée', () => {
    const r = parserSousCatalogue(narratifSchema, { ...vide, objets: [{ ...objetDeCampagne({}, CAT), cleInconnue: 1 }] }, catalogueDuProcessus());
    expect(r.error?.issues.map((i) => [i.path.join('.'), i.code, (i as { keys?: string[] }).keys])).toEqual([['objets.0', 'unrecognized_keys', ['cleInconnue']]]);
  });

  it('une armure sans `shape` est refusée : l’affinage du catalogue suit l’embarquement', () => {
    const armure = sans(['shape', 'variants'], { ...versDisque(findTrappingById('calotte-de-cuir')!), id: 'calotte-de-campagne', label: 'Calotte de campagne' });
    expect(chemins(armure)).toEqual(['objets.0.shape']);
  });

  it('sans `id` : refusé au chemin de l’id', () => {
    expect(chemins(sans(['id']))).toEqual(['objets.0.id']);
  });
});

/** #4234 — l'id d'un preset devient le `creatureId` du combattant : il ne collisionne avec AUCUN catalogue que
 *  `creatureId` désigne (`collisionneAvecLeGlobal`). */
describe('narratifSchema — id de preset contre les catalogues lus par `creatureId` (#4234)', () => {
  it.each([
    ['gobelin', 'créature'],
    ['arme-simple', 'possession'],
    ['diligence', 'véhicule et structure'],
    ['barge-fluviale', 'véhicule seul'],
    ['porte', 'structure seule'],
  ])('« %s » (%s) : refusé au chemin de son id', (id) => {
    const r = parserSousCatalogue(narratifSchema, { ...vide, presetsPnj: [{ id, base: { id: 'gobelin' } }] }, catalogueDuProcessus());
    expect((r.error?.issues ?? []).map((i) => `${i.path.join('.')} :: ${i.message}`)).toEqual([
      `presetsPnj.0.id :: l'id de preset PNJ « ${id} » collisionne avec un id de la règle globale (créature, possession, véhicule ou structure).`,
    ]);
  });
});
