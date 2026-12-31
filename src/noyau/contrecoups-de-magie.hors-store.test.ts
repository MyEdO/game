/**
 * Les tirages d'Incantation Imparfaite d'un Test d'Incantation et d'un Test de Focalisation, et le cumul de la
 * Focalisation, joués par les verbes du jeu. LDB 46 l.28, l.92, l.110-116, l.133-143, l.153 ; LDB 49 l.5 ;
 * LDB 12 l.174 ; CRB 070 l.41-45, l.59-63, l.127-133 ; VDM 10 l.131, l.145-149, l.157-163 ; #6153, #6810
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { catalogueDesVents, CONTRECOUP_DE_SORCELLERIE, DOMAINE_A, DOMAINE_B, SORT_A, SORT_A_BIS, SORT_B } from '../engine/ventsDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { miscastTableRows } from '../engine/miscast';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { castNearCorruption } from './combat/contagionsDeFin';
import { checkFocusInterruption } from './combat/focalisation';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLInventaire } from '../engine/items/pose';

const VDM = 'magie-vdm-incantation';
const SORCELLERIE = 'magie-sorcellerie';

/** Le catalogue `fond` sous `regles` et le cœur `coeur` : les deux Vents de fixture, le Domaine B de Sorcellerie, le Sort B
 *  à NI 12. */
function catalogueDesContrecoups(fond: Catalogue, regles: Record<string, boolean>, coeur: '4e' | '5e' = '4e'): Catalogue {
  const livre = livreDe(catalogueDesVents(fond, regles));
  return catalogueDeTest({
    ...livre, coeur,
    'domains.json': livre['domains.json']!.map((d) => (d.id === DOMAINE_B.id ? { ...d, contrecoup: CONTRECOUP_DE_SORCELLERIE } : d)),
    'spells.json': livre['spells.json']!.map((s) => (s.id === SORT_B.id ? { ...s, cn: 12 } : s)),
  });
}

let banc: Banc;
let fond: Catalogue;
const g = () => banc.getState();
const regler = (regles: Record<string, boolean>) => banc.recomposer(catalogueDesContrecoups(fond, { [VDM]: false, [SORCELLERIE]: true, ...regles }));
beforeEach(() => {
  banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: true });
  fond = g().catalogue;
  regler({});
});

const composant = (sortLie?: string, uid = `composant-${sortLie}`) => objetDeTest('composant-d-incantation', { uid, ...(sortLie ? { sortLie } : {}) });
const PLASTRON = { uid: 'plastron', kind: 'armor', label: 'Plastron', equipped: true, pa: 2, locs: ['corps'], qualities: [], enc: 0 } as never;

/** Lanceur hors combat : Focalisation des deux Vents à 60, Langue (Magick) à 90. */
function lanceur(champs: Partial<Combatant> = {}): Combatant {
  const focalisation = (spec: string) => ({ id: 'focalisation', spec, characteristic: 'force-mentale', advances: 10 });
  return combattantDeTest({
    id: 'w', label: 'W', camp: 'groupe', characteristics: { 'force-mentale': 50, intelligence: 60 },
    skills: [focalisation(DOMAINE_A.id), focalisation(DOMAINE_B.id), { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 }] as never,
    spells: [SORT_A.id, SORT_B.id], ...champs,
  });
}
const w = () => g().party.find((c) => c.id === 'w')!;
const poser = (c: Combatant, corruption: boolean) =>
  banc.setState({ mode: 'exploration', battle: null, party: [c], pendingCascade: null, journal: [], flags: corruption ? { corruption: true } : {} });
/** Les sévérités des tables d'Imparfaite ouvertes, dans l'ordre. */
const severites = () => (g().pendingCascade?.participants ?? []).flatMap((p) => (p.incantationImparfaite ? [p.incantationImparfaite.severity] : []));

/** Un Round de Focalisation de `sort` au dé `de` par `c`, près d'une influence ou non : les tirages ouverts. */
function focaliser(de: number, { sort = SORT_A.id, corruption = false, c = lanceur() }: { sort?: string; corruption?: boolean; c?: Combatant } = {}) {
  poser(c, corruption);
  g().focaliserLeSort('w', sort);
  avanceEtapeCascade(g, () => de);
  return severites();
}

/** Une Incantation de `sort` par `c` sur lui-même au dé `de` : les tirages ouverts. */
function incanter(de: number, { sort = SORT_A.id, corruption = false, c = lanceur() }: { sort?: string; corruption?: boolean; c?: Combatant } = {}) {
  poser(c, corruption);
  g().incanterLeSort('w', sort, 'w');
  jeterLIncantation(g());
  g().jetImposerLeResultat('cascade', de, idDeLIncantation(g()));
  expect(incantationEnCours(g())?.result?.roll).toBe(de);
  if (incantationEnCours(g())?.result?.isCritical) g().jetRegler('cascade', 'effetCritique', 'ineluctable', idDeLIncantation(g()));
  g().jetValider('cascade');
  return severites();
}

describe('Focalisation près d’une Influence corruptrice (LDB 46 l.92 ; VDM 10 l.157)', () => {
  it('au 8, réussi ou raté : une Mineure ; loin de toute influence, rien', () => {
    expect(focaliser(28, { corruption: true })).toEqual(['mineure']);
    expect(focaliser(68, { corruption: true })).toEqual(['mineure']);
    expect(focaliser(28)).toEqual([]);
    expect(focaliser(27, { corruption: true })).toEqual([]);
  });

  it('Critique sans 8 : une Mineure ; Maladresse au 88 : la Majeure due et la Mineure du 8', () => {
    expect(focaliser(33, { corruption: true })).toEqual(['mineure']);
    expect(focaliser(88, { corruption: true })).toEqual(['majeure', 'mineure']);
  });

  it('Critique au 88 : une seule Majeure', () => {
    const c = lanceur({ characteristics: { 'force-mentale': 80 } as never });
    expect(focaliser(88, { corruption: true, c })).toEqual(['majeure']);
  });

  it('option VDM : tout lancer raté, une Maladresse aggravée ; une réussite au 8, rien', () => {
    regler({ [VDM]: true });
    expect(focaliser(67, { corruption: true })).toEqual(['mineure']);
    expect(focaliser(77, { corruption: true })).toEqual(['majeure']);
    expect(focaliser(28, { corruption: true })).toEqual([]);
  });
});

/** Les Points de Corruption reçus, chaque table tirée sur une rangée sans effet. */
function corruptionGagnee(): number {
  draineCascade(g, 50, (e) => (e.incantationImparfaite && e.table
    ? miscastTableRows(e.table.tableId, g().catalogue).find((r) => !r.ops?.length && !r.test && !r.relance)!.min : undefined));
  return w().corruption ?? 0;
}

/** Le Test `interruption-de-focalisation` raté par le focaliseur : les tirages ouverts. LDB 46 l.147 */
function interrompre(): string[] {
  banc.setState({ pendingCascade: null });
  checkFocusInterruption(g, banc.setState, w());
  avanceEtapeCascade(g, () => 97);
  expect(w().focus).toBeUndefined();
  return severites();
}

describe('Focalisation d’un Sort de Sorcellerie (LDB 49 l.5)', () => {
  const sort = SORT_B.id;

  it('sans ingrédient : une Mineure systématique, qui donne 1 Point de Corruption', () => {
    expect(focaliser(27, { sort })).toEqual(['mineure']);
    expect(corruptionGagnee()).toBe(1);
  });

  it('avec ingrédient : aucun tirage, aucune Corruption, l’ingrédient est consumé', () => {
    expect(focaliser(27, { sort, c: lanceur({ items: [composant(sort)] }) })).toEqual([]);
    expect(corruptionGagnee()).toBe(0);
    expect(w().items).toEqual([]);
  });

  it('avec ingrédient, une Maladresse : la Majeure n’est pas dégradée, et donne 1 Point de Corruption', () => {
    expect(focaliser(77, { sort, c: lanceur({ items: [composant(sort)] }) })).toEqual(['majeure']);
    expect(corruptionGagnee()).toBe(1);
  });

  it('sans ingrédient, au 8 près d’une influence : la Mineure systématique s’aggrave', () => {
    expect(focaliser(28, { sort, corruption: true })).toEqual(['majeure']);
  });

  it('un jet forcé la doit aussi (LDB 17 l.68)', () => {
    poser(lanceur({ resilience: 1 }), false);
    g().focaliserLeSort('w', sort);
    const id = g().pendingCascade!.participants[0].id;
    g().jetLancer('cascade', id);
    g().jetImposerLeResultat('cascade', 67, id);
    g().jetForcerLaReussite('cascade', id);
    g().jetValider('cascade');
    expect(severites()).toEqual(['mineure']);
  });

  it('interrompue : la Mineure n’est pas dégradée par l’ingrédient, et donne 1 Point de Corruption (LDB 46 l.147)', () => {
    focaliser(27, { sort, c: lanceur({ items: [composant(sort)] }) });
    expect(interrompre()).toEqual(['mineure']);
    expect(corruptionGagnee()).toBe(1);
  });

  it('option inactive : aucun tirage', () => {
    regler({ [SORCELLERIE]: false });
    expect(focaliser(27, { sort })).toEqual([]);
  });
});

describe('composant utilisé en Focalisation (LDB 46 l.112-114)', () => {
  it('consumé sans Imparfaite ; il rend sans effet la Mineure du 8', () => {
    const c = () => lanceur({ items: [composant(SORT_A.id)] });
    expect(focaliser(27, { c: c() })).toEqual([]);
    expect(w().items).toEqual([]);
    expect(focaliser(28, { corruption: true, c: c() })).toEqual([]);
  });
});

describe('un composant vaut pour un Sort, sa Focalisation et son Incantation (LDB 46 l.112-116 ; CRB 070 l.41-45)', () => {
  const sort = SORT_B.id;
  const restants = () => (w().items ?? []).map((it) => it.uid);
  const deux = (id: string) => [composant(id, 'un'), composant(id, 'deux')];
  beforeEach(() => regler({ [SORCELLERIE]: false }));

  it('trois Rounds puis l’Incantation : un seul composant, qui couvre chaque tirage', () => {
    expect(focaliser(27, { sort, c: lanceur({ items: deux(sort) }) })).toEqual([]);
    expect(restants()).toEqual(['deux']);
    expect(focaliser(28, { sort, corruption: true, c: w() })).toEqual([]);
    expect(focaliser(27, { sort, c: w() })).toEqual([]);
    expect(w().focus).toMatchObject({ dr: 12, composant: true });
    expect(incanter(88, { sort, c: w() })).toEqual([]);
    expect(w().focus).toBeUndefined();
    expect(restants()).toEqual(['deux']);
    expect(incanter(88, { sort, c: w() }), 'l’Incantation suivante prend le sien').toEqual([]);
    expect(restants()).toEqual([]);
    expect(incanter(88, { sort, c: w() })).toEqual(['mineure']);
  });

  it('interrompue après deux Rounds : le même composant couvre l’Imparfaite, et part avec la réserve', () => {
    focaliser(27, { sort, c: lanceur({ items: deux(sort) }) });
    focaliser(27, { sort, c: w() });
    expect(interrompre()).toEqual([]);
    expect(restants()).toEqual(['deux']);
    focaliser(27, { sort, c: w() });
    expect(restants()).toEqual([]);
  });

  it('lié en cours de Focalisation : consumé au Round où il est disponible, puis plus', () => {
    focaliser(27, { sort, c: lanceur({ items: [composant(undefined, 'un'), composant(undefined, 'deux')] }) });
    expect(restants()).toEqual(['un', 'deux']);
    expect(w().focus?.composant).toBeUndefined();
    for (const uid of ['un', 'deux']) g().designerLObjet(uid, sort);
    focaliser(27, { sort, c: w() });
    expect(restants()).toEqual(['deux']);
    focaliser(27, { sort, c: w() });
    expect(restants()).toEqual(['deux']);
  });

  it('option VDM : la réserve du Vent ne couvre pas un autre Sort (VDM 10 l.131)', () => {
    regler({ [VDM]: true, [SORCELLERIE]: false });
    const bis = SORT_A_BIS.id;
    const c = (...items: ReturnType<typeof composant>[]) => lanceur({ spells: [SORT_A.id, bis], items: [composant(SORT_A.id), ...items] });
    focaliser(27, { c: c() });
    expect(restants()).toEqual([]);
    expect(incanter(88, { sort: bis, c: w() })).toEqual(['mineure']);
    expect(w().focus).toBeUndefined();
    focaliser(27, { c: c(composant(bis)) });
    expect(incanter(88, { sort: bis, c: w() })).toEqual([]);
    expect(restants()).toEqual([]);
  });

  it('option VDM : focaliser un autre Sort du Vent perd le composant du premier', () => {
    regler({ [VDM]: true, [SORCELLERIE]: false });
    focaliser(27, { c: lanceur({ spells: [SORT_A.id, SORT_A_BIS.id], items: [composant(SORT_A.id)] }) });
    focaliser(27, { sort: SORT_A_BIS.id, c: w() });
    expect(w().focus).toEqual({ spell: SORT_A_BIS.id, domaine: DOMAINE_A.id, dr: 8, tenue: true });
    expect(incanter(88, { c: w() })).toEqual(['mineure']);
  });
});

describe('le lanceur et sa propre Influence malveillante (VDM 10 l.159-163 ; CRB 070 l.129-133)', () => {
  const CORROMPU = [{ id: 'corruption', arg: 'moderee' }] as unknown as Combatant['traits'];
  /** Le héros H face à l'ennemi E, seul porteur du Trait `corruption`. */
  function faceAuCorrompu() {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    for (const c of g().battle!.combatants) c.traits = c.id === E.id ? CORROMPU : [];
    return { H, E };
  }

  it('Livre de base : le Trait du lanceur compte pour ses Tests (LDB 46 l.92)', () => {
    expect(castNearCorruption(g, faceAuCorrompu().E)).toBe(true);
  });

  it.each(['VDM', '5e'] as const)('%s : le Trait du lanceur ne compte pas ; toujours celui d’un autre, sa malepierre et le lieu corrompu', (regime) => {
    if (regime === 'VDM') regler({ [VDM]: true });
    else banc = ouvrirLeBanc({ catalogue: catalogueDesContrecoups(fond, { [VDM]: false }, '5e'), cadence: 'manuel', desFixes: true });
    const { H, E } = faceAuCorrompu();
    expect(castNearCorruption(g, E)).toBe(false);
    expect(castNearCorruption(g, H)).toBe(true);
    poserLInventaire(E, [objetDeTest('malepierre-brute')]);
    expect(castNearCorruption(g, E)).toBe(true);
    poserLInventaire(E, []);
    banc.setState({ flags: { corruption: true } });
    expect(castNearCorruption(g, E)).toBe(true);
  });
});

describe('Incantation près d’une Influence corruptrice (LDB 46 l.92)', () => {
  it('Critique au 88 : une seule Majeure ; loin de toute influence, une Mineure', () => {
    expect(incanter(88, { corruption: true })).toEqual(['majeure']);
    expect(incanter(88)).toEqual(['mineure']);
  });

  it('échec au 98 d’un Sort focalisé : une seule Majeure ; loin de toute influence, une Mineure (LDB 46 l.135)', () => {
    const c = () => lanceur({ focus: { spell: SORT_A.id, dr: 2 } });
    expect(incanter(98, { corruption: true, c: c() })).toEqual(['majeure']);
    expect(incanter(98, { c: c() })).toEqual(['mineure']);
  });

  it('Sorcellerie : une Mineure sans ingrédient, aucune avec, une Majeure au 8 près d’une influence (LDB 49 l.5)', () => {
    const sort = SORT_B.id;
    expect(incanter(27, { sort })).toEqual(['mineure']);
    expect(incanter(27, { sort, c: lanceur({ items: [composant(sort)] }) })).toEqual([]);
    expect(incanter(28, { sort, corruption: true })).toEqual(['majeure']);
  });
});

describe('cœur 5e près d’une Influence corruptrice : la seule Mineure due devient Majeure (CRB 070 l.127)', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc({ catalogue: catalogueDesContrecoups(fond, { [VDM]: false, [SORCELLERIE]: false }, '5e'), cadence: 'manuel', desFixes: true });
  });

  it('Incantation : le 8 seul n’entraîne rien ; Critique et Maladresse, une Majeure, une Mineure loin de l’influence', () => {
    expect(incanter(28, { corruption: true })).toEqual([]);
    for (const de of [33, 99]) {
      expect(incanter(de, { corruption: true }), `dé ${de}`).toEqual(['majeure']);
      expect(incanter(de), `dé ${de}, loin`).toEqual(['mineure']);
    }
  });

  it('Focalisation : ni un échec au 8 ni un Critique n’entraînent rien ; un double raté, une Majeure', () => {
    expect(focaliser(68, { corruption: true })).toEqual([]);
    expect(focaliser(33, { corruption: true })).toEqual([]);
    expect(focaliser(77, { corruption: true })).toEqual(['majeure']);
    expect(focaliser(77)).toEqual(['mineure']);
  });
});

describe('double choisi par « Je ne faillirai pas ! » (LDB 17 l.68 ; LDB 46 l.26-32, l.139)', () => {
  it('Critique en Incantation comme en Focalisation : une Mineure', () => {
    poser(lanceur({ resilience: 1 }), false);
    g().focaliserLeSort('w', SORT_A.id);
    const id = g().pendingCascade!.participants[0].id;
    g().jetLancer('cascade', id);
    g().jetImposerLeResultat('cascade', 97, id);
    g().jetForcerLaReussite('cascade', id);
    g().jetImposerLeResultat('cascade', 11, id);
    expect(g().pendingCascade!.participants[0].forcee).toBe(true);
    g().jetValider('cascade');
    expect(severites()).toEqual(['mineure']);

    poser(lanceur({ resilience: 1 }), false);
    g().incanterLeSort('w', SORT_A.id, 'w');
    jeterLIncantation(g());
    g().jetImposerLeResultat('cascade', 97, idDeLIncantation(g()));
    g().jetForcerLaReussite('cascade', idDeLIncantation(g()));
    g().jetImposerLeResultat('cascade', 11, idDeLIncantation(g()));
    expect(incantationEnCours(g())?.forcee).toBe(true);
    expect(incantationEnCours(g())?.result).toMatchObject({ roll: 11, isCritical: true });
    g().jetRegler('cascade', 'effetCritique', 'ineluctable', idDeLIncantation(g()));
    g().jetValider('cascade');
    expect(severites()).toEqual(['mineure']);
  });
});

describe('cumul de la Focalisation (LDB 12 l.174 ; LDB 46 l.153 ; CRB 070 l.59, l.63)', () => {
  const enArmure = (dr: number) => lanceur({ items: [PLASTRON], focus: { spell: SORT_B.id, dr } });

  it('4e : une réussite à DR négatif retire son DR à la réserve, sans descendre sous 0', () => {
    focaliser(57, { sort: SORT_B.id, c: enArmure(5) });
    const jet = g().journal.find((e) => e.sorte === 'focalisation');
    expect(jet).toMatchObject({ issue: { genre: 'reussie', dr: -1 } });
    expect(w().focus).toEqual({ spell: SORT_B.id, domaine: DOMAINE_B.id, dr: 4 });
    focaliser(57, { sort: SORT_B.id, c: enArmure(0) });
    expect(w().focus).toEqual({ spell: SORT_B.id, domaine: DOMAINE_B.id, dr: 0 });
  });

  it('5e : un échec simple laisse la réserve, si basse soit-elle', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDesContrecoups(fond, { [VDM]: false, [SORCELLERIE]: false }, '5e'), cadence: 'manuel', desFixes: true });
    for (const dr of [5, 1]) {
      focaliser(87, { sort: SORT_B.id, c: lanceur({ focus: { spell: SORT_B.id, dr } }) });
      expect(w().focus).toEqual({ spell: SORT_B.id, domaine: DOMAINE_B.id, dr, tenue: true });
    }
    expect(g().journal.filter((e) => e.sorte === 'focalisation' && e.issue.genre === 'perdue')).toEqual([]);
  });
});
