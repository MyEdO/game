import { describe, it, expect } from 'vitest';
import { CODEX, CODEX_GROUPS, categoriesIn, categoryByKey, clustersIn, codexGroupLabel, codexLookupById } from './registry';
import { creatureStatblock } from './categories/monde';
import { raceTalentSection } from './categories/personnage';
import type { CodexItem } from './fiche';
import { brancherLeCatalogue } from '../../engine/policy';
import { tokenizeLinks } from './relations';
import { woundsForSize } from '../../engine/size';
import { replier } from '../../lib/ordre.mjs';
import { enregistrerEntree } from '../../data/atelierDuCodex';
import { isEditableCategory } from '../../data/schemas/catalogue/atelier';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { bibliothequeDe, collectionDuCatalogue, composer, entreeDuCoeurDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { tableDIncidentDeTir } from '../../data/schemas/catalogue/oups';
import { garanti } from '../../lib/garanti';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { charAbr, refLabel } from '../../data/schemas/catalogue/libelles';
import { file as fichierBataille } from '../../data/schemas/defs/combat/mass-battle';
import { file as fichierDemeures } from '../../data/schemas/defs/personnages/astrology';
import { file as fichierExposition } from '../../data/schemas/defs/voyage/water-exposure';
import { file as fichierPhenomenes } from '../../data/schemas/defs/magie/arcane-phenomena';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { t } from '../../i18n';
import { datasetArray, setDataset } from '../../data/overrides';
import { CHAR_KEYS, libelleDeDifficulte } from '../../engine/types';
import { deDeLaTableTiree, facesDuDe } from '../../engine/tables';
import type { DiceSpec } from '../../engine/dice';
/** Les ids ciblés par les cross-réf d'une fiche (lignes 'ref' et options référence d'un choix),
 *  sections + onglets confondus. */
const refIdsOf = (item: CodexItem): string[] =>
  [...(item.sections ?? []), ...(item.tabs ?? []).flatMap((t) => t.sections)]
    .flatMap((s) => s.rows)
    .flatMap((r) => (r.t === 'ref' ? [r.id] : r.t === 'choice' ? r.advancement.of.flatMap((o) => ('id' in o ? [o.id] : [])) : []));

describe('Codex registry', () => {
  it('relit la publication du Livre et les termes à lier à chaque branchement', () => {
    const idLivre = 'atlas-registre-de-test';
    const idCompetence = 'competence-registre-de-test';
    const miniature = (titre: string, abbr: string, terme: string) => ({
      'books.json': [{ id: idLivre, type: 'books', label: titre, abbr, langue: 'VF', folder: 'Atlas' }],
      'skills.json': [{
        id: idCompetence, type: 'skills', label: terme, desc: '', acces: 'base', characteristic: 'force',
        source: { book: idLivre, page: 1 },
      }],
    } satisfies LivreDeTest);
    const atlasA = miniature('Atlas A', 'ATA', 'Calibrage');
    const a = catalogueDeTest(atlasA);
    const b = catalogueDeTest(miniature('Atlas B', 'ATB', 'Arrimage'));
    const texte = 'Calibrage puis Arrimage.';
    try {
      brancherLeCatalogue(() => a);
      const livres = categoryByKey('books')!;
      expect(categoryByKey('books', atlasA, a)).not.toBe(livres);
      for (const [catalogue, titre, terme] of [
        [a, 'Atlas A', 'Calibrage'],
        [b, 'Atlas B', 'Arrimage'],
        [a, 'Atlas A', 'Calibrage'],
      ] as const) {
        brancherLeCatalogue(() => catalogue);
        expect(livres.items[0]).toMatchObject({
          id: idLivre, label: titre,
          sections: [{ layout: 'chips', rows: [{ t: 'ref', category: 'skills', id: idCompetence, label: terme, show: terme }] }],
        });
        expect(tokenizeLinks(texte).filter((token) => typeof token !== 'string')).toEqual([
          { category: 'skills', id: idCompetence, label: terme, text: terme },
        ]);
      }
    } finally {
      brancherLeCatalogue(null);
    }
  });

  it('a des catégories, à clés uniques', () => {
    expect(CODEX.length).toBeGreaterThan(0);
    const keys = CODEX.map((c) => c.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('chaque catégorie appartient à un groupe connu', () => {
    for (const c of CODEX) expect(CODEX_GROUPS).toContain(c.group);
  });

  it('chaque groupe a un id STABLE ASCII et son propre libellé au catalogue', () => {
    const libelles = CODEX_GROUPS.map(codexGroupLabel);
    for (const [i, g] of CODEX_GROUPS.entries()) {
      expect(g, 'id stable ASCII').toMatch(/^[a-z]+$/);
      // `t()` rend la clé nue quand le catalogue ne la porte pas : un libellé résolu n'en est pas une.
      expect(libelles[i], `libellé de « ${g} »`).not.toMatch(/^codex\./);
      expect(libelles[i], `libellé de « ${g} »`).not.toBe(g);
    }
    expect(new Set(libelles).size, `libellés : ${libelles.join(', ')}`).toBe(CODEX_GROUPS.length);
  });

  it('categoriesIn / categoryByKey cohérents', () => {
    for (const g of CODEX_GROUPS) {
      for (const c of categoriesIn(g)) {
        expect(c.group).toBe(g);
        expect(categoryByKey(c.key)).toBe(c);
      }
    }
    expect(categoryByKey('inexistant')).toBeUndefined();
  });

  it('les entrées portent un libellé et, le plus souvent, une source', () => {
    for (const c of CODEX) for (const it of c.items) expect(it.label).toBeTruthy();
    const especes = categoryByKey('especes')!;
    expect(especes.items.every((i) => i.source?.book)).toBe(true);
  });

  it('codexLookupById résout par id stable, undefined sans catégorie, sans id ou sur une catégorie inconnue', () => {
    const first = categoryByKey('etats')!.items[0];
    expect(codexLookupById('etats', first.id)).toBe(first);
    expect(codexLookupById('etats', 'id-inexistant')).toBeUndefined();
    expect(codexLookupById('etats', undefined)).toBeUndefined();
    expect(codexLookupById(undefined, first.id)).toBeUndefined();
    expect(codexLookupById('categorie-inexistante', first.id)).toBeUndefined();
  });

  it('FRAÎCHEUR après persist : setDataset (mutation en place) → items re-projetés + lookup à jour, sans autre geste', () => {
    const cat = categoryByKey('etats')!;
    const before = [...datasetArray('etats')];
    const original = {
      id: 'etat-de-fixture', type: 'etats', label: 'État initial', desc: 'Un état de test.', marqueCouleur: '#abcdef',
      source: { book: 'livre-de-base', page: 1 },
    } as const;
    const renamed = 'État renommé';
    try {
      setDataset('etats', [...before, original]);
      expect(codexLookupById('etats', original.id)?.label).toBe(original.label);
      setDataset('etats', [...before, { ...original, label: renamed }]);
      expect(cat.items.find((i) => i.id === original.id)?.label).toBe(renamed);
      expect(codexLookupById('etats', original.id)?.label).toBe(renamed);
    } finally {
      setDataset('etats', before);
    }
  });
});

describe('Codex registry — modificateurs passifs d’un Talent (#7466)', () => {
  it.each([
    ['brouet', 'Modificateurs passifs'],
    ['oeil-du-chasseur', 'Modificateurs passifs, à chaque niveau'],
  ])('%s : « %s »', (id, titre) => {
    const cat = catalogueDuProcessus();
    const item = categoryByKey('talents', livreDe(cat), cat)!.items.find((i) => i.id === id)!;
    expect((item.sections ?? []).map((s) => s.title).filter((x) => x?.startsWith('Modificateurs passifs'))).toEqual([titre]);
  });
});

describe('Codex registry — références INVERSES (relations.ts → fiches)', () => {
  it('la fiche d’un trait liste « Créatures ayant ce trait » (inversion bout-en-bout)', () => {
    // Donnée → attendu : une créature réelle + son 1er trait → la fiche du trait DOIT la lister.
    const cat = catalogueDuProcessus();
    const c = collectionDuCatalogue('creatures', cat).find((x) => x.traits.length > 0 && entreeDuCoeurDe('traits', x.traits[0].id, cat))!;
    const trait = entreeDuCoeurDe('traits', c.traits[0].id, cat)!;
    const item = codexLookupById('traits', trait.id);
    expect(item, trait.label).toBeTruthy();
    const sec = item!.sections?.find((s) => s.title === 'Créatures ayant ce trait');
    expect(sec, `${trait.label} → section inverse`).toBeTruthy();
    expect(sec!.rows.some((r) => r.t === 'ref' && r.label === c.label)).toBe(true);
  });

  it('la fiche d’une compétence porte des sections inverses (cross-réf cliquables)', () => {
    // Une compétence très référencée (carac la cite toujours) → au moins une cross-réf inverse.
    const skills = categoryByKey('skills')!.items;
    expect(skills.some((s) => refIdsOf(s).length > 0)).toBe(true);
  });

  it('un emplacement « A ou B » de race devient une rangée de choix qui porte SA structure, jamais un texte re-parsé (#1988)', () => {
    const cat = catalogueDuProcessus();
    const picks = collectionDuCatalogue('species', cat).flatMap((s) => s.talents.filter((a) => 'of' in a).map((a) => ({ s, a })));
    expect(picks.length, 'la donnée ne porte plus aucun `{pick}` de race : choisir un autre gisement').toBeGreaterThan(0);
    for (const { s, a } of picks) {
      const choix = raceTalentSection(s, cat)!.rows.filter((r) => r.t === 'choice');
      expect(choix.map((r) => r.t === 'choice' && r.advancement), s.id).toContainEqual(a);
    }
  });

  it('la fiche d’une Table de Corruption rend le tirage d100 → Mutation (cross-réf + badge de plage)', () => {
    const tables = categoryByKey('mutationTables')!.items;
    const t = tables[0];
    const sec = t.sections?.find((s) => /Tirage/.test(s.title));
    expect(sec, 'section de tirage').toBeTruthy();
    const refRow = sec!.rows.find((r) => r.t === 'ref');
    expect(refRow && refRow.t === 'ref' && refRow.category).toBe('mutations');
    expect(refRow && refRow.t === 'ref' && /\d+–\d+/.test(refRow.badge ?? '')).toBe(true);
  });

  it('la fiche d’un Lieu-parent liste ses Sous-lieux (inversion location.parent)', () => {
    const locs = categoryByKey('locations')!.items;
    const parent = locs.find((l) => locs.some((c) => c.sub === l.label)); // un lieu dont le label est le parent d'un autre
    expect(parent, 'un lieu-parent').toBeTruthy();
    expect(parent!.sections?.some((s) => s.title === 'Sous-lieux' && s.rows.some((r) => r.t === 'ref'))).toBe(true);
  });

  it('la fiche d’un Livre liste son contenu PAR TYPE (bookContents câblé, cross-réf cliquables)', () => {
    const books = categoryByKey('books')!.items;
    const withContent = books.find((b) => (b.sections?.length ?? 0) > 0);
    expect(withContent, 'au moins un livre a du contenu').toBeTruthy();
    expect(withContent!.sections!.some((s) => s.rows.some((r) => r.t === 'ref'))).toBe(true);
  });

  it('catégorie « Psychologie » = filtre data-driven des traits à capacité psy, groupée par type', () => {
    const psy = categoryByKey('psychologie');
    expect(psy?.group).toBe('effets');
    expect(psy!.items.length).toBeGreaterThan(0);
    // Peur DOIT en faire partie, groupée « Peur ».
    const peur = psy!.items.find((i) => i.label.toLowerCase() === 'peur');
    expect(peur, 'Peur dans Psychologie').toBeTruthy();
    expect(peur!.group).toBe('Peur');
    // C'est un VIEW de traits (pas un dataset) → l'édition DEV passe par « Traits », pas ici.
    expect(isEditableCategory('psychologie')).toBe(false);
  });
});

describe('Codex registry — dégâts CONDITIONNELS d’une arme à capacité de qualité (#135)', () => {
  it('le Canon à Atout Siège affiche le fait « Dégâts » + la note ×2 structure — pas juste le total imprimé', () => {
    const item = codexLookupById('siegeEngines', 'canon-ade2')!;
    const damageFact = item.meta?.find((f) => f.label === 'Dégâts');
    expect(damageFact).toBeTruthy();
    expect(damageFact!.value).toContain('×2 contre une structure');
  });

  it('une arme normale (sans ram/siège) garde son fait « Dégâts » INCHANGÉ — juste le total imprimé', () => {
    const sword = collectionDuCatalogue('trappings', catalogueDuProcessus()).find((t) => t.id === 'arme-simple')!;
    const item = categoryByKey('trappings')!.items.find((i) => i.id === sword.id)!;
    const damageFact = item.meta?.find((f) => f.label === 'Dégâts');
    expect(damageFact!.value).toBe('+BF+4');
    expect(damageFact!.value).not.toMatch(/structure|porte|Effets/);
  });
});

describe('Codex registry — statbloc bestiaire compact', () => {
  it('chaque créature porte un statbloc (M + 10 caracs + Blessures, traits en chips cross-réf)', () => {
    const cat = catalogueDuProcessus();
    const items = categoryByKey('creatures')!.items;
    for (const it of items) {
      expect(it.statblock, it.label).toBeTruthy();
      expect(it.statblock!.profile.map((f) => f.label)).toEqual(['M', ...CHAR_KEYS.map((k) => charAbr(k, cat)), 'B']);
      for (const f of it.statblock!.profile) expect(f.value, `${it.label} ${f.label}`).toBeTruthy();
    }
    const withTraits = items.find((i) => i.statblock!.traits.length > 0)!;
    expect(withTraits.statblock!.traits.every((r) => r.t === 'ref' && r.category === 'traits')).toBe(true);
  });

  // LDB 10 l.939 ; LDB 85 l.393-398
  const talent = 'talent-petite-taille-de-fixture';
  const source = { book: 'livre-de-base', page: 1 } as const;
  const catalogueDeTaille = catalogueDeTest({
    'talents.json': [{ id: talent, type: 'talents', label: 'Petit', source, max: 1, size: 'petite' }],
  });
  const blessures = (talents: EntreeDuDataset<'creatures'>['talents']): string => {
    const creature: EntreeDuDataset<'creatures'> = {
      id: idDeFixture('creature', 'creature-de-fixture'), type: 'creatures', label: 'Créature de test', source,
      titre: null, folder: null, appearance: { species: 'humain' },
      char: { force: 30, endurance: 30, 'force-mentale': 30 }, traits: [], optionals: [], skills: [], talents, trappings: [], spells: [],
    };
    return creatureStatblock(creature, catalogueDeTaille).profile.find((f) => f.label === 'B')!.value;
  };
  it('Talent Petit sans Trait Taille : Blessures de formule en Petite', () => {
    expect(blessures([{ id: talent }])).toBe(String(woundsForSize(() => 3, 'petite', catalogueDeTaille)));
  });
  it('ni Trait ni Talent de Taille : Blessures de formule en Moyenne', () => {
    expect(blessures([])).toBe(String(woundsForSize(() => 3, 'moyenne', catalogueDeTaille)));
    expect(woundsForSize(() => 3, 'moyenne', catalogueDeTaille)).not.toBe(woundsForSize(() => 3, 'petite', catalogueDeTaille));
  });
});

describe('Codex registry — Bataille de masse (ADE II 26-29, #148)', () => {
  it('les cinq tables de bataille et les fiches d’engin sont éditables au Codex', () => {
    const keys = ['massBattlePowerEstimate', 'massBattleMightModifiers', 'massBattleStructures', 'massBattleHazards', 'massBattleTravaux', 'siegeEngines'];
    for (const key of keys) {
      const cat = categoryByKey(key);
      expect(cat, key).toBeTruthy();
      expect(cat!.items.length, key).toBeGreaterThan(0);
      expect(isEditableCategory(key), key).toBe(true);
    }
  });

  it('la bataille de masse ouvre les fiches ADE II dans l’ordre du tableau', () => {
    expect(isEditableCategory('massBattleWarMachines')).toBe(false);
    const [vue] = categoryByKey('massBattleWarMachines')!.items;
    const refs = vue.sections!.flatMap((s) => s.rows).filter((r) => r.t === 'ref');
    expect(refs.map((r) => r.id)).toEqual(catalogueDuProcessus()[fichierBataille].warMachines);
    expect(refs).toHaveLength(10);
    expect(refs[0]).toMatchObject({ category: 'siegeEngines', id: 'baliste-ade2' });
    expect(refs[1]).toMatchObject({ category: 'siegeEngines', id: 'belier-ade2' });
    for (const ref of refs) expect(codexLookupById(ref.category, ref.id)?.source?.book).toBe('ADE II');

    const belier = codexLookupById('siegeEngines', 'belier-ade2')!;
    expect(belier.meta).toContainEqual({ cle: 'codex.fiche.allonge', label: 'Allonge', value: 'Moyenne' });
    expect(belier.sections?.flatMap((s) => s.rows)).toEqual(expect.arrayContaining([
      expect.objectContaining({ t: 'ref', category: 'qualities', id: 'equipe', show: 'Équipe 6' }),
      expect.objectContaining({ t: 'ref', category: 'qualities', id: 'siege' }),
    ]));
  });

  it('les deux balistes ouvrent les profils distincts de leurs livres', () => {
    const aa = codexLookupById('siegeEngines', 'baliste')!;
    const ade = codexLookupById('siegeEngines', 'baliste-ade2')!;
    expect(aa).toMatchObject({ label: 'Baliste (AA)', source: { book: 'AA', page: 122 } });
    expect(ade).toMatchObject({ label: 'Baliste (ADE II)', source: { book: 'ADE II', page: 88 } });
    expect(aa.meta).toEqual(expect.arrayContaining([
      { cle: 'codex.fiche.prix', label: 'Prix', value: '30 CO' }, { cle: 'codex.fiche.degats', label: 'Dégâts', value: '+12' },
    ]));
    expect(ade.meta).toEqual(expect.arrayContaining([
      { cle: 'codex.fiche.prix', label: 'Prix', value: '75 CO' }, { cle: 'codex.fiche.degats', label: 'Dégâts', value: '+14' },
    ]));
    expect(codexLookupById('trappings', 'baliste')).toBeUndefined();
    expect(codexLookupById('trappings', 'baliste-ade2')).toBeUndefined();
  });

  it('les structures (cibles de siège) et les aléas de bataille sont peuplés avec leurs faits', () => {
    const structures = categoryByKey('massBattleStructures')!.items;
    const porte = structures.find((i) => i.id === 'porte-de-ville')!;
    expect(porte.meta?.find((f) => f.label === 'BE')?.value).toBe('10');
    expect(porte.meta?.find((f) => f.label === 'Blessures')?.value).toBe('30');
    const hazards = categoryByKey('massBattleHazards')!.items;
    expect(hazards.map((i) => i.id)).toContain('tempete');
    expect(hazards.find((i) => i.id === 'tempete')!.desc).toMatch(/tempête se lève/);
  });
});

describe('Codex registry — demeures célestes (ADE II 20)', () => {
  it('chaque demeure porte sa bande imprimée, sans dé : aucune ne se tire (ADE II 20 l.98-106, ADE II 20 l.108)', () => {
    expect(categoryByKey('celestialHouses')!.items.map((i) => i.sub)).toEqual(['1–2', '3–4', '5–6', '7–8', '9–10']);
  });
});

describe('Codex registry — #157 (audit d’exposition : datasets de contenu manquants au Codex)', () => {
  it('les nouveaux catalogues de contenu sont exposés, peuplés et ÉDITABLES au Codex', () => {
    const keys = [
      'structures', 'vehicles', 'celestialHouses', 'groups', 'psychologies', 'seaShanties', 'crewRoles', 'crewTestTypes', 'navalTraits',
      'traumas', 'criticalsTete', 'criticalsBras', 'criticalsCorps', 'criticalsJambe',
      'aaCriticalsTete', 'aaCriticalsBras', 'aaCriticalsCorps', 'aaCriticalsJambe',
      'crbCriticalsTete', 'crbCriticalsBras', 'crbCriticalsCorps', 'crbCriticalsJambe',
      'montures', 'tavernGames', 'obsessions', 'structureCriticals',
      'cargoes', 'riverPerils', 'crewMorale', 'jauges',
    ];
    for (const key of keys) {
      const cat = categoryByKey(key);
      expect(cat, key).toBeTruthy();
      expect(cat!.items.length, key).toBeGreaterThan(0);
      expect(isEditableCategory(key), key).toBe(true);
    }
  });

  it('un Critique LDB (Tête) porte son effet immédiat (ops) en section + ses Traumatismes engendrés en cross-réf', () => {
    const items = categoryByKey('criticalsTete')!.items;
    const withOps = items.find((i) => i.sections?.some((s) => s.title === 'Effet immédiat'));
    expect(withOps, 'au moins un Critique Tête porte un effet immédiat').toBeTruthy();
    const withTrauma = items.find((i) => i.sections?.some((s) => s.title === 'Traumatismes engendrés'));
    expect(withTrauma, 'au moins un Critique Tête engendre un Traumatisme référencé').toBeTruthy();
    const traumaSec = withTrauma!.sections!.find((s) => s.title === 'Traumatismes engendrés')!;
    expect(traumaSec.rows.every((r) => r.t === 'ref' && r.category === 'traumas')).toBe(true);
  });

  it('une jauge à paliers les montre tous sur sa fiche, chacun sous son libellé et sa prose (MDG 74 l.56-71)', () => {
    const jauges = collectionDuCatalogue('jauges', catalogueDuProcessus()).filter((j) => j.paliers);
    expect(jauges.length).toBeGreaterThan(0);
    for (const j of jauges) {
      const fiche = JSON.stringify(categoryByKey('jauges')!.items.find((i) => i.id === j.id));
      for (const p of j.paliers!) for (const texte of [p.label, p.desc]) expect(fiche, `${j.id} › ${p.id}`).toContain(JSON.stringify(texte).slice(1, -1));
    }
  });
});

describe('Codex registry — #157 (suite) : 5 derniers catalogues de CONTENU (Critiques de coque, Longs voyages en mer, Exposition hydrique)', () => {
  it('les catégories sont exposées, peuplées et ÉDITABLES au Codex', () => {
    const keys = [
      'localisationsDeCoque', 'tablesDeCoque', 'critiquesDeCoque', 'jauges', 'effectTables',
    ];
    for (const key of keys) {
      const cat = categoryByKey(key);
      expect(cat, key).toBeTruthy();
      expect(cat!.items.length, key).toBeGreaterThan(0);
      expect(isEditableCategory(key), key).toBe(true);
    }
  });

  it('un Critique de navire (Coque) porte son effet immédiat (ops) ET son Test d’équipage (échec) en sections', () => {
    const items = categoryByKey('rangeesDeCritiqueDeCoque')!.items;
    const barreAbimee = items.find((i) => i.id === 'barre-abimee');
    expect(barreAbimee, 'Barre abîmée (coque, MDG 70)').toBeTruthy();
    expect(barreAbimee!.sub).toBe('1d10 2');
    const coqueDegradee = items.find((i) => i.id === 'coque-degradee')!;
    expect(coqueDegradee.meta?.find((f) => f.label === 'Éclats (Indice)')?.value).toBe('4');
  });

  it('un Critique fluvial (Gréement) porte son effet immédiat + son coup à l’équipage, jet NOMMÉ jusqu’à la Caractéristique (MSRC 29 l.35)', () => {
    const items = categoryByKey('rangeesDeCritiqueDeCoque')!.items;
    const g = items.find((i) => i.id === 'greement-fluvial')!;
    expect(g, 'Gréement (fluvial, MSRC 26)').toBeTruthy();
    expect(g.sections?.some((s) => s.title === 'Effet immédiat')).toBe(true);
    const coupSec = g.sections?.find((s) => s.title === 'Coup à l’équipage');
    expect(coupSec, 'section Coup à l’équipage').toBeTruthy();
    // Le jet est une CARACTÉRISTIQUE (Initiative) : le Codex la nomme — un sujet non-compétence ne
    // s'affiche plus « Automatique (aucun Test) », ce que la lecture par `crewTest.skill` faisait.
    expect(coupSec!.rows.some((r) => r.t === 'kv' && r.k === 'Jet' && r.v === 'Initiative Intermédiaire (+0)')).toBe(true);
    // La CIBLE est une réf de catalogue : le Codex rend le `label` de la station, jamais un ternaire
    // codé en dur (MSRC 29 l.35 « Toute personne présente sur le pont » → station `pont`).
    expect(coupSec!.rows.some((r) => r.t === 'kv' && r.k === 'Cible' && r.v === 'Pont')).toBe(true);
    expect(g.sections?.some((s) => s.title === 'Conséquence (échec du Test)')).toBe(true);
  });

  it('un coup à l’équipage SANS jet (Rames fluviales, MSRC 29 l.39) s’annonce automatique et porte une conséquence CERTAINE', () => {
    const items = categoryByKey('rangeesDeCritiqueDeCoque')!.items;
    const rames = items.find((i) => i.id === 'rames-fluvial')!;
    const coupSec = rames.sections?.find((s) => s.title === 'Coup à l’équipage');
    expect(coupSec, 'section Coup à l’équipage').toBeTruthy();
    expect(coupSec!.rows.some((r) => r.t === 'kv' && r.k === 'Jet' && r.v === 'Automatique (aucun Test)')).toBe(true);
    expect(rames.sections?.some((s) => s.title === 'Conséquence (certaine)')).toBe(true);
    expect(rames.sections?.some((s) => s.title === 'Conséquence (échec du Test)')).toBe(false);
  });

  it('un Critique SANS coup à l’équipage (Coque fluviale) omet la section', () => {
    const items = categoryByKey('rangeesDeCritiqueDeCoque')!.items;
    const coque = items.find((i) => i.id === 'coque-fluvial')!;
    expect(coque.sections?.some((s) => s.title === 'Coup à l’équipage')).toBe(false);
    expect(coque.sections?.some((s) => s.title === 'Effet immédiat')).toBe(true);
  });

  it('un Facteur d’Humeur de Manann (MDG 79) affiche son effet signé (Nd10 + constante)', () => {
    const jauge = categoryByKey('jauges')!.items.find((i) => i.id === 'humeur-de-manann')!;
    const facteurs = jauge.sections?.find((s) => s.title === 'Facteurs')?.rows;
    expect(facteurs).toContainEqual({ t: 'kv', k: 'Vaincre ou contrer des suivants de Stromfels', v: '+3d10' });
    expect(facteurs).toContainEqual({ t: 'kv', k: expect.stringMatching(/^Petit sacrifice/), v: '+5 (non cumulatif avec son groupe)' });
  });

  it('un Événement de bord (MDG 79) porte sa plage de jet + son texte verbatim', () => {
    const items = categoryByKey('effectTableRows')!.items;
    const triton = items.find((i) => i.id === 'triton')!;
    expect(triton, 'événement Triton').toBeTruthy();
    expect(triton.sub).toBe('≤−65');
    expect(triton.desc).toMatch(/Manann ne supporte plus/);
  });

  it('une bande d’Événement de bord s’écrit sur les faces du d100, comme au tableau (MDG 79 l.71) et dans la cascade', () => {
    const collision = categoryByKey('effectTableRows')!.items.find((i) => i.id === 'collision-soudaine')!;
    expect(collision, 'événement collision-soudaine').toBeTruthy();
    expect(collision.sub).toBe('00–05');
  });

  it('la fiche « Exposition à l’eau » (dataset-OBJET, MSRC 53-56) est éditable et projette Test + Modificateurs + Maladies (cross-réf)', () => {
    const cat = categoryByKey('waterExposure')!;
    expect(isEditableCategory('waterExposure')).toBe(true);
    expect(cat.items).toHaveLength(1); // dataset-objet UNIQUE (mode 'single', comme `details`)
    const item = cat.items[0];
    expect(item.label).toBe(catalogueDuProcessus()[fichierExposition].label);
    expect(item.source?.book).toBeTruthy();
    expect(item.meta?.find((f) => f.label === 'Test')?.value).toMatch(/Résistance/);
    const modSec = item.sections?.find((s) => s.title === 'Modificateurs');
    expect(modSec, 'section Modificateurs').toBeTruthy();
    expect(modSec!.rows.some((r) => r.t === 'sub')).toBe(true); // groupé par table (Source d’eau / Blessures et États)
    const diseaseSec = item.sections?.find((s) => /Maladies/.test(s.title));
    expect(diseaseSec, 'section Maladies').toBeTruthy();
    expect(diseaseSec!.rows.every((r) => r.t === 'ref' && r.category === 'maladies')).toBe(true);
    expect(diseaseSec!.rows.some((r) => r.t === 'ref' && r.label !== undefined && r.label.length > 0)).toBe(true);
  });
});

describe('Codex registry — règles de négoce (#3433, MDG 78-81 et MSRC 13)', () => {
  it('les fiches « Commerce maritime » et « Commerce terrestre et fluvial » sont exposées et ÉDITABLES au Codex', () => {
    for (const key of ['seaCargo', 'landCargo', 'contrebande']) {
      expect(categoryByKey(key)!.items, key).toHaveLength(1);
      expect(isEditableCategory(key), key).toBe(true);
    }
  });

  it('la fiche maritime projette chaque barème de `sea-cargo.json`, issues du Commerce d’opportunité nommées', () => {
    const c = catalogueDuProcessus()['sea-cargo.json'];
    const item = categoryByKey('seaCargo')!.items[0];
    expect(item.label).toBe(c.label);
    expect(item.source?.book).toBe('MDG');
    const titres = item.sections!.map((s) => s.title);
    expect(titres).toEqual(['Achat', 'Prix d’offre (Richesse + Taille + Demande)', 'Vente', 'Surcharge de la cale', 'Commerce d’opportunité']);
    const offre = item.sections!.find((s) => s.title.startsWith('Prix d’offre'))!;
    expect(offre.rows.map((r) => r.t === 'kv' && r.k)).toEqual(['1', '2', '3', '4+']);
    const opportunite = item.sections!.find((s) => s.title === 'Commerce d’opportunité')!;
    const cles = opportunite.rows.flatMap((r) => (r.t === 'kv' ? [r.k] : []));
    expect(cles).toContain('Échec · manque ≥ 6 DR');
    expect(cles).toContain('Succès · +6 DR ou plus');
    expect(cles.some((k) => /success|failure/.test(k))).toBe(false);
  });

  it('la fiche terrestre projette la qualité du vin, la mise à prix par Richesse et les rumeurs liées aux cargaisons', () => {
    const c = catalogueDuProcessus()['land-cargo.json'];
    const item = categoryByKey('landCargo')!.items[0];
    expect(item.label).toBe(c.label);
    expect(item.source?.book).toBe('MSRC');
    const vin = item.sections!.find((s) => s.title === 'Qualité du vin (1d10)')!;
    expect(vin.rows).toHaveLength(c.qualiteDuVin.entries.length);
    const rumeurs = item.sections!.find((s) => s.title === 'Rumeurs commerciales (1d100)')!;
    expect(rumeurs.rows.filter((r) => r.t === 'text')).toHaveLength(c.rumeurs.entries.length);
    expect(rumeurs.rows.some((r) => r.t === 'ref' && r.category === 'cargoes')).toBe(true);
  });

  it('la fiche de la contrebande projette ses natures, ses statuts et ses rumeurs liés aux cargaisons', () => {
    const c = catalogueDuProcessus()['contrebande.json'];
    const item = categoryByKey('contrebande')!.items[0];
    expect(item.source?.book).toBe('Salzenmund');
    const [natures, , statuts, , rumeurs] = item.sections!;
    expect(natures.rows).toHaveLength(c.natures.length);
    for (const [section, table] of [[statuts, c.generateur], [rumeurs, c.rumeurs]] as const) {
      expect(section.rows.filter((r) => r.t === 'sub')).toHaveLength(table.entries.length);
      expect(section.rows.some((r) => r.t === 'ref' && r.category === 'cargoes' && r.badge !== undefined)).toBe(true);
    }
  });
});

describe('Codex registry — LOT 1 #422 (famille NAVALE : Ports, Progression, Navigation, Périls, Météo, Construction navale)', () => {
  it('les catégories navales sont exposées, peuplées et ÉDITABLES au Codex', () => {
    const keys = [
      'navalPorts', 'navalProgression', 'shipHullSizes', 'shipSpeedTraits', 'shipConstructionTraits',
      'seaNavigation', 'seaPerils', 'precipitations', 'visibilites', 'vents',
    ];
    for (const key of keys) {
      const cat = categoryByKey(key);
      expect(cat, key).toBeTruthy();
      expect(cat!.items.length, key).toBeGreaterThan(0);
      expect(isEditableCategory(key), key).toBe(true);
    }
  });

  it('un Port (Index de la Mer des Griffes, MDG 81) porte ses faits + sa Production en cross-réf vers la Cargaison maritime', () => {
    const items = categoryByKey('navalPorts')!.items;
    const marienburg = items.find((i) => i.id === 'marienburg')!;
    expect(marienburg, 'Marienburg').toBeTruthy();
    expect(marienburg.meta?.find((f) => f.label === 'Richesse')?.value).toBe('5');
    expect(marienburg.group).toBe('Wasteland');
    const prodSec = marienburg.sections?.find((s) => s.title === 'Production');
    expect(prodSec, 'section Production').toBeTruthy();
    expect(prodSec!.rows.some((r) => r.t === 'ref' && r.category === 'cargoes')).toBe(true);
  });

  it('la table de Progression de navire (MDG 59-70) porte ses 5 modes avec leur fourchette de DR', () => {
    const items = categoryByKey('navalProgression')!.items;
    expect(items).toHaveLength(5);
    for (const it of items) expect(it.sub).toMatch(/^DR /);
  });

  it('les gabarits de coque (Construction navale, MDG 54) portent Coût/Équipage/Longueur', () => {
    const items = categoryByKey('shipHullSizes')!.items;
    const moyenne = items.find((i) => i.id === 'moyenne')!;
    expect(moyenne, 'Moyenne').toBeTruthy();
    expect(moyenne.meta?.find((f) => f.label === 'Équipage')?.value).toBe('20');
    expect(moyenne.meta?.find((f) => f.label === 'Longueur')?.value).toBe('21–35 m');
  });

  it('la fiche « Navigation maritime » (dataset-OBJET, MDG 59-70/78-81) projette Salissures + Orientation + Course-poursuite', () => {
    const cat = categoryByKey('seaNavigation')!;
    expect(cat.items).toHaveLength(1);
    const item = cat.items[0];
    expect(item.sections?.some((s) => /Salissures/.test(s.title))).toBe(true);
    expect(item.sections?.some((s) => /Orientation/.test(s.title))).toBe(true);
    expect(item.sections?.some((s) => /Course-poursuite/.test(s.title))).toBe(true);
  });

  it('« Changement de cap » (MDG 64 l.20-27) : le titre porte le dé ET le bonus de dérive majeure qui mène ses bandes au-delà de 10', () => {
    const n = catalogueDuProcessus()['sea-navigation.json'] as { orientation: { bonusDeDeriveMajeure: number; changementDeCap: { die: DiceSpec; entries: { max: number }[] } } };
    const sec = categoryByKey('seaNavigation')!.items[0].sections!.find((s) => s.title.startsWith('Changement de cap'))!;
    expect(sec.title.startsWith(`Changement de cap (1d10, +${n.orientation.bonusDeDeriveMajeure} à DR `), sec.title).toBe(true);
    expect(Math.max(...n.orientation.changementDeCap.entries.map((r) => r.max))).toBe(facesDuDe(deDeLaTableTiree(n.orientation.changementDeCap)) + n.orientation.bonusDeDeriveMajeure);
  });

  it('la fiche « Périls en mer » (dataset-OBJET, MDG 67) projette Dangers flottants + Détroits + Tourbillons', () => {
    const cat = categoryByKey('seaPerils')!;
    expect(cat.items).toHaveLength(1);
    const item = cat.items[0];
    const hazardSec = item.sections?.find((s) => s.title === 'Dangers flottants');
    expect(hazardSec, 'section Dangers flottants').toBeTruthy();
    expect(hazardSec!.rows.some((r) => r.t === 'kv' && r.k === 'Iceberg')).toBe(true);
    expect(item.sections?.some((s) => s.title === 'Tourbillons')).toBe(true);
  });

  it('la fiche d’une table de coque tirée selon le côté montre ses trois colonnes (EER 014 l.53-58)', () => {
    const item = categoryByKey('tablesDeCoque')!.items.find((i) => i.id === 'dirigeable')!;
    const tirage = item.sections?.find((s) => s.title === t('codex.fiche.tirageDeLaLocalisation'));
    expect(tirage?.rows.map((r) => (r.t === 'kv' ? [r.k, r.v] : r))).toEqual([
      ['01–50', 'Avant : coque · Côté : ballon · Arrière : moteur'],
      ['51–60', 'Avant : pont · Côté : pont · Arrière : pont'],
      ['61–70', 'Avant : moteur · Côté : moteur · Arrière : coque'],
      ['71–00', 'Avant : ballon · Côté : coque · Arrière : ballon'],
    ]);
  });

  it('la fiche d’une table de coque dit son feu : ce qui ne brûle pas, où il se répand, ce qu’il gâte (EER 014 l.68-105)', () => {
    const feu = categoryByKey('tablesDeCoque')!.items.find((i) => i.id === 'dirigeable')!.sections?.find((s) => s.title === t('codex.feu.titre'));
    expect(feu?.rows.map((r) => (r.t === 'kv' ? [r.k, r.v] : r))).toEqual([
      ['Ne brûlent pas', 'moteur'],
      ['coque', 'prend feu si : La cale porte ce qui y brûle · gagne : pont · gâte 1 Enc de marchandise qui ne résiste pas au feu par État et par Round'],
      ['pont', '−1 au dé · gagne : coque (+1 État)'],
      ['ballon', 'prend feu si : La partie a déjà un Critique · à atteindre : Athlétisme · Intermédiaire (+0) · −1 au dé · gagne : pont'],
    ]);
  });

  it('la fiche d’une table de coque dit qui une Explosion prend, et l’Esquive selon son Indice (EER 014 l.85-93)', () => {
    const souffle = (id: string) => categoryByKey('tablesDeCoque')!.items.find((i) => i.id === id)!.sections?.find((s) => s.title === t('codex.souffle.titre'));
    expect(souffle('dirigeable')?.rows.map((r) => (r.t === 'kv' ? [r.k, r.v] : r))).toEqual([
      ['Touche, au coup porté sur : pont', 'Pont'],
      ['Esquive, Explosion 1–2', 'Accessible (+20)'],
      ['Esquive, Explosion 3–4', 'Intermédiaire (+0)'],
      ['Esquive, Explosion 5+', 'Complexe (−10)'],
    ]);
    expect(souffle('navire')).toBeUndefined();
  });

  it('la table de météo de la mer (MDG 63 l.3-23) projette son tirage, axe par axe, et ses décalages, dans la catégorie des saisons', () => {
    const fiche = garanti(categoryByKey('weather')!.items.find((i) => i.id === 'mer-des-griffes'), 'mer-des-griffes', 'table de météo');
    const rangees = (titre: string) => garanti(fiche.sections?.find((s) => s.title === titre), titre, 'section').rows.map((r) => (r.t === 'kv' ? [r.k, r.v] : r));
    expect(rangees(t('codex.fiche.tirageDuJour'))[0]).toEqual(['1', 'Aucune · Caniculaire · Dégagé · Calme plat']);
    expect(rangees(t('codex.fiche.modificateurSaisonnier'))).toEqual([['Printemps', '+2'], ['Été', '+0'], ['Automne', '+2'], ['Hiver', '+4']]);
    expect(rangees(t('codex.fiche.modificateurMerChaude'))).toEqual([['la température', '−2'], ['la visibilité', '−2']]);
  });
});

describe('Codex registry — LOT 1 #422 (famille RÈGLES LDB : Coût des Augmentations, Disponibilité & Troc, Accidents de Conduite, Ivresse, Surchargé)', () => {
  it('les 5 nouvelles catégories sont exposées, peuplées et ÉDITABLES au Codex', () => {
    const keys = ['advancementCosts', 'disponibilite', 'drivingMishap', 'drunkenness', 'encumbranceTiers'];
    for (const key of keys) {
      const cat = categoryByKey(key);
      expect(cat, key).toBeTruthy();
      expect(cat!.items.length, key).toBeGreaterThan(0);
      expect(isEditableCategory(key), key).toBe(true);
    }
  });

  it('le Coût des Augmentations porte les 15 bandes du LDB 07 et les 15 du CRB 045 l.33-52, avec leur coût Caractéristique/Compétence', () => {
    const items = categoryByKey('advancementCosts')!.items;
    expect(items.filter((i) => i.id.startsWith('adv-'))).toHaveLength(15);
    expect(items.filter((i) => i.id.startsWith('adv5e-'))).toHaveLength(15);
    const first = items.find((i) => i.id === 'adv-0-5')!;
    expect(first.meta?.find((f) => f.label === 'Coût — Caractéristique')?.value).toBe('25');
    expect(first.meta?.find((f) => f.label === 'Coût — Compétence')?.value).toBe('10');
  });

  it('la fiche « Disponibilité & Troc » (dataset-OBJET, LDB 59) projette le % de Disponibilité + les Ratios de Troc', () => {
    const cat = categoryByKey('disponibilite')!;
    expect(cat.items).toHaveLength(1);
    const item = cat.items[0];
    const pctSec = item.sections?.find((s) => /% de Disponibilité/.test(s.title));
    expect(pctSec, 'section % de Disponibilité').toBeTruthy();
    expect(pctSec!.rows.some((r) => r.t === 'sub' && r.label === 'Limitée')).toBe(true);
    const trocSec = item.sections?.find((s) => s.title === 'Ratios de Troc (donné : acquis)');
    expect(trocSec, 'section Ratios de Troc').toBeTruthy();
    expect(trocSec!.rows.some((r) => r.t === 'kv' && r.k === 'Acquis : Exotique')).toBe(true);
  });

  it('les Accidents de Conduite d’attelage (LDB 09) portent leurs 4 issues avec leur fourchette 1d10', () => {
    const items = categoryByKey('drivingMishap')!.items;
    expect(items).toHaveLength(4);
    const crash = items.find((i) => i.id === 'essieu-casse')!;
    expect(crash.sub).toBe('1d10 9–10');
    expect(crash.meta?.find((f) => f.label === 'Type')?.value).toBe('Essieu cassé (Accidenté)');
  });

  it('le Tableau d’Ivresse (LDB 09) porte au moins un résultat avec son effet mécanique (GameOp)', () => {
    const items = categoryByKey('drunkenness')!.items;
    expect(items).toHaveLength(5);
    const withOps = items.find((i) => i.sections?.some((s) => s.title === 'Effet'));
    expect(withOps, 'au moins un résultat d’Ivresse porte un effet').toBeTruthy();
  });

  it('les Paliers d’Encombrement (LDB 61) portent 4 paliers, du sans-pénalité à l’immobilisé', () => {
    const items = categoryByKey('encumbranceTiers')!.items;
    expect(items).toHaveLength(4);
    const tier0 = items.find((i) => i.id === 'tier-0')!;
    expect(tier0.meta?.find((f) => f.label === 'Pénalité de Mouvement')?.value).toBe('Aucune');
    const tier3 = items.find((i) => i.id === 'tier-3')!;
    expect(tier3.meta?.find((f) => f.label === 'Pénalité de Mouvement')?.value).toBe('Immobilisé');
  });
});

describe('Codex — facettes', () => {
  it('chaque catégorie déclare ses facettes sur la donnée RÉELLE (livre / groupe ssi porté par des items)', () => {
    for (const c of CODEX) {
      const hasBook = c.items.some((i) => i.source?.book);
      const hasGroup = c.items.some((i) => i.group);
      expect(!!c.facets?.some((f) => f.key === 'book'), `${c.key} facette livre`).toBe(hasBook);
      expect(!!c.facets?.some((f) => f.key === 'group'), `${c.key} facette groupe`).toBe(hasGroup);
    }
  });
});

describe('Codex registry — sous-groupes repliables (clusters, #378 volet B)', () => {
  it('clustersIn éclate flat + clusters sans perte ni doublon, cluster cohérent', () => {
    for (const g of CODEX_GROUPS) {
      const { flat, clusters } = clustersIn(g);
      const all = categoriesIn(g);
      const recomposed = [...flat, ...clusters.flatMap((c) => c.cats)];
      expect(new Set(recomposed.map((c) => c.key)).size).toBe(all.length);
      expect(recomposed.map((c) => c.key).sort()).toEqual(all.map((c) => c.key).sort());
      for (const c of flat) expect(c.cluster).toBeUndefined();
      for (const cl of clusters) for (const c of cl.cats) expect(c.cluster).toBe(cl.label);
    }
  });

  it('tout cluster déclaré regroupe AU MOINS 2 catégories (sinon = pastille à plat)', () => {
    for (const g of CODEX_GROUPS)
      for (const cl of clustersIn(g).clusters)
        expect(cl.cats.length, `${g} › ${cl.label}`).toBeGreaterThanOrEqual(2);
  });

  it('les familles touffues Effets/Tables sont dégonflées (anti-avalanche)', () => {
    for (const g of ['effets', 'tables'] as const) {
      const { flat, clusters } = clustersIn(g);
      // Éléments visibles dans la barre (pastilles à plat + en-têtes de dépliables) ≪ nombre brut de catégories.
      expect(flat.length + clusters.length, g).toBeLessThan(categoriesIn(g).length);
      expect(clusters.length, g).toBeGreaterThan(0);
    }
  });
});

describe('Codex registry — fiche de Carrière étoffée (#378 volet C)', () => {
  it('porte sa Classe en nature, son Statut en fait, un onglet Progression et sa desc verbatim', () => {
    const agitateur = categoryByKey('careers')!.items.find((i) => i.id === 'agitateur')!;
    expect(agitateur, 'Agitateur').toBeTruthy();
    expect(agitateur.sub).toBeTruthy();
    expect(agitateur.meta?.find((f) => f.label === 'Statut')?.value).toContain('→');
    expect(agitateur.tabs?.some((t) => t.title === 'Progression')).toBe(true);
    expect(agitateur.desc).toBeTruthy();
  });

  it('chaque carrière porte Classe + Statut + un onglet Progression peuplé', () => {
    for (const it of categoryByKey('careers')!.items) {
      expect(it.sub, it.label).toBeTruthy();
      expect(it.meta?.find((f) => f.label === 'Statut')?.value, it.label).toBeTruthy();
      const prog = it.tabs?.find((t) => t.title === 'Progression');
      expect(prog, it.label).toBeTruthy();
      expect(prog!.sections.length, it.label).toBeGreaterThan(0);
    }
  });
});

describe('Codex registry — Effets de Saturation par Vent (libellé de Domaine résolu au registre)', () => {
  it('porte le nom accentué du Domaine (`domains.json`), jamais l’id découpé', () => {
    const cat = catalogueDuProcessus();
    const { windSaturationEffects } = cat[fichierPhenomenes];
    const rows = categoryByKey('arcanePhenomena')!.items.filter((i) => i.group === 'Effets de Saturation par Vent');
    expect(rows.length).toBe(windSaturationEffects.length);
    for (const w of windSaturationEffects) {
      const domain = entreeDuCoeurDe('domains', w.domain.id, cat)!;
      const item = rows.find((i) => i.id === w.id)!;
      expect(item.label).toBe(`${w.ventDeMagie} — ${domain.label}`);
    }
  });
});

describe('Codex registry — magie du lieu (VDM 87 ; EER 084 l.269)', () => {
  it('« Empreint d’Aqshy » dit que son bonus ne compte que si le Test réussit ; une ligne de force ne le dit pas', () => {
    const lignes = (id: string) => codexLookupById('arcanePhenomena', id)!.sections!.flatMap((s) => s.rows).flatMap((r) => (r.t === 'kv' ? [r.v] : []));
    expect(lignes('empreint-d-aqshy')).toEqual([expect.stringMatching(/\+1 DR.*si le Test réussit$/)]);
    expect(lignes('ligne-de-force-naturelle').join()).not.toContain('si le Test réussit');
  });

  it('un palier et un phénomène sous règle optionnelle renvoient à elle ; un phénomène libre n’en dit rien', () => {
    const regle = (id: string) => codexLookupById('arcanePhenomena', id)!.meta?.find((f) => f.label === 'Règle requise')?.kref;
    for (const id of ['basse', 'ligne-de-force-naturelle']) expect(regle(id), id).toMatchObject({ category: 'reglesOptionnelles', id: 'magie-vdm-environnementale' });
    expect(regle('empreint-d-aqshy')).toBeUndefined();
  });
});

describe('Codex — rangées de référence par id (#1897)', () => {
  /** Ids des rangées 'ref' d'une section titrée de la fiche. */
  const refIdsOf = (item: CodexItem | undefined, title: string): string[] =>
    (item?.sections ?? []).filter((s) => s.title === title).flatMap((s) => s.rows).flatMap((r) => (r.t === 'ref' ? [r.id] : []));
  const premier = idDeFixture('spell', 'premier-sort-de-fixture');
  const second = idDeFixture('spell', 'second-sort-de-fixture');
  const sort = {
    type: 'spells', label: 'Miracle homonyme', desc: 'Un miracle de test.', source: { book: 'livre-de-base', page: 1 },
    famille: 'invocation', ecole: 'Invocation', subType: null, cn: null, range: null, target: null, duration: null,
  } as const;
  const culte = 'culte-de-fixture';
  const bibliotheque = {
    'spells.json': [{ ...sort, id: premier }, { ...sort, id: second }],
    'skills.json': [{ id: 'priere', type: 'skills', label: 'Prière', characteristic: 'sociabilite', acces: 'avancee', source: sort.source }],
    'gods.json': [{ id: culte, type: 'gods', label: 'Culte de test', source: sort.source, blessings: [], miracles: [second], associatedSkills: ['priere'] }],
  } satisfies LivreDeTest;
  const catalogueDesHomonymes = catalogueDeTest(bibliotheque);

  it('les deux sorts homonymes partagent leur libellé plié sous deux ids', () => {
    const a = entreeDuCoeurDe('spells', premier, catalogueDesHomonymes)!;
    const b = entreeDuCoeurDe('spells', second, catalogueDesHomonymes)!;
    expect(a.id).not.toBe(b.id);
    expect(replier(a.label)).toBe(replier(b.label));
  });

  it('la fiche du culte référence le second des deux sorts homonymes', () => {
    const fiche = codexLookupById('gods', culte, bibliotheque, catalogueDesHomonymes);
    expect(refIdsOf(fiche, 'Miracles')).toContain(second);
    expect(refIdsOf(fiche, 'Miracles')).not.toContain(premier);
  });

  it('chaque divinité lie EXACTEMENT les ids de sa donnée', () => {
    const cat = categoryByKey('gods')!;
    for (const g of collectionDuCatalogue('gods', catalogueDuProcessus())) {
      const item = cat.items.find((i) => i.id === g.id);
      expect(refIdsOf(item, 'Bénédictions'), `${g.id} bénédictions`).toEqual(g.blessings);
      expect(refIdsOf(item, 'Miracles'), `${g.id} miracles`).toEqual(g.miracles);
      expect(refIdsOf(item, 'Sorts du Chaos'), `${g.id} chaos`).toEqual(g.chaosSpells ?? []);
    }
  });

  it('chaque créature lie EXACTEMENT les ids de ses sorts, compétences et talents', () => {
    const cat = categoryByKey('creatures')!;
    for (const c of collectionDuCatalogue('creatures', catalogueDuProcessus())) {
      const item = cat.items.find((i) => i.id === c.id);
      expect(refIdsOf(item, 'Sorts'), `${c.id} sorts`).toEqual(c.spells);
      expect(refIdsOf(item, 'Compétences'), `${c.id} compétences`).toEqual(c.skills.map((r) => r.id));
      expect(refIdsOf(item, 'Talents'), `${c.id} talents`).toEqual(c.talents.map((r) => r.id));
    }
  });
});

describe('Codex — Tableaux de couleur des yeux et des cheveux (#5892)', () => {
  const vivant = catalogueDuProcessus();
  const livre = livreDe(vivant);
  const source = { book: 'livre-de-base', page: 40 };
  const rangees = (race: string) => [
    { id: 'premiere', label: `Première ${race}`, min: 2, max: race === 'gnome' ? 4 : 3 },
    { id: 'seconde', label: `Seconde ${race}`, min: race === 'gnome' ? 5 : 4, max: 6 },
  ];
  const fixture = {
    ...livre,
    'races.json': livre['races.json']!.map((race) => ({ ...race, yeux: { source, tirages: 1, entries: rangees(race.id) }, cheveux: { source, entries: rangees(race.id) } })),
    'eyes.json': { ...livre['eyes.json']!, tirage: { die: { n: 2, sides: 3 } } },
    'hairs.json': { ...livre['hairs.json']!, tirage: { die: { n: 2, sides: 3 } } },
  } satisfies LivreDeTest;
  const cat = catalogueDeTest(fixture);
  it.each(['eyes', 'hairs'] as const)('%s : une entrée au dé du tableau, une section par document de race, chaque couleur à sa bande (LDB 06 l.428, l.442 ; NADJ 51 l.86-104)', (cle) => {
    const items = categoryByKey(cle, fixture, cat)!.items;
    expect(items.map((i) => [i.id, i.sub])).toEqual([[fixture[`${cle}.json`].id, '2d3']]);
    expect(items[0].sections).toEqual(collectionDuCatalogue('races', cat).map((race) => ({
      title: race.label, layout: 'list',
      rows: race.id === 'gnome'
        ? [{ t: 'kv', k: '2d3 2–4', v: 'Première gnome' }, { t: 'kv', k: '2d3 5–6', v: 'Seconde gnome' }]
        : [{ t: 'kv', k: '2d3 2–3', v: `Première ${race.id}` }, { t: 'kv', k: '2d3 4–6', v: `Seconde ${race.id}` }],
    })));
  });
  it('les Détails de création nomment chaque race par son libellé, ses jets d’Âge et de Taille à son document (LDB 06 l.393-412)', () => {
    const [jets] = categoryByKey('details', fixture, cat)!.items[0].sections!;
    expect(jets.rows.map((r) => r.t === 'kv' && r.k)).toEqual(collectionDuCatalogue('races', cat).map((race) => race.label));
  });
  it('la transaction d’atelier refuse un dé que les rangées d’une race ne couvrent plus', () => {
    const ecrit = enregistrerEntree('eyes', { ...fixture['eyes.json'], tirage: { die: { n: 2, sides: 4 } } }, 0, [], cat);
    expect(ecrit.ok).toBe(false);
    expect(JSON.stringify(ecrit)).toMatch(/races\.json › [a-z-]+ › yeux/);
  });
});

describe('Codex — Demeures célestes', () => {
  it('la bande authorée reste attachée à sa demeure lors d’une permutation', () => {
    const source = { book: 'archives-de-l-empire-2', page: 51 } as const;
    const premiere = { id: 'premiere', type: 'astrology', label: 'Première', desc: 'Une demeure.', source, min: 1, max: 3 } as const;
    const suivante = { ...premiere, id: 'suivante', label: 'Suivante', min: 4, max: 10 };
    const bibliotheque = { [fichierDemeures]: [suivante, premiere] };
    const cat = catalogueDeTest(bibliotheque);
    expect(codexLookupById('celestialHouses', 'premiere', bibliotheque, cat)?.sub).toBe('1–3');
    expect(codexLookupById('celestialHouses', 'suivante', bibliotheque, cat)?.sub).toBe('4–10');
  });
});

describe('la fiche d’un véhicule dit ce qu’il brûle et le savoir de son pilote (EER 014 l.7, l.43 ; DPG 29 l.52, l.66)', () => {
  it.each([
    ['dirigeable-petit', ['7 Enc de Charbon par 6 h'], '−3 DR sans Savoir (Ingénierie)'],
    ['gyrocoptere', ['Réservoir de 8 h, 4 h quand la pièce Canon à vapeur (DPG) tire à répétition'], undefined],
    ['gyrocoptere-au-canon-a-soufre', ['Réservoir de 8 h'], undefined],
    ['diligence', undefined, undefined],
  ])('%s', (id, carburant, savoir) => {
    const fiche = codexLookupById('vehicles', id)!;
    const rows = fiche.sections?.find((s) => s.title === 'Carburant')?.rows;
    expect([rows?.map((r) => (r.t === 'kv' ? r.v : r.t)), fiche.meta?.find((m) => m.label === 'Savoir du pilote')?.value]).toEqual([carburant, savoir]);
  });
});

describe('Codex — disciplines de chasse (DSLF 126 l.45 ; DSLF 127 l.33)', () => {
  it('la fiche dit les bêtes qui l’apprennent, sa Difficulté et le Trait qu’elle confère', () => {
    const source = { book: 'livre-de-base', page: 1 } as const;
    const FLAIR = idDeFixture('trait', 'flair-de-test');
    const CHASSE = 'chasse-de-test';
    const bibliotheque: LivreDeTest = {
      'traits.json': [
        { id: FLAIR, type: 'traits', label: 'Flair de test', desc: 'Un flair.', source },
        { id: CHASSE, type: 'traits', label: 'Chasse de test', desc: 'Une chasse.', source, confereTrait: { id: FLAIR }, disciplineDeChasse: { specialisations: ['molosse', 'rapace'], difficulty: 'difficile' } },
      ],
      'skills.json': [{ id: 'dressage', type: 'skills', label: 'Dressage', desc: 'Une Compétence.', characteristic: 'intelligence', acces: 'avancee', source, specs: [{ id: 'molosse', label: 'Molosse' }, { id: 'rapace', label: 'Rapace' }] }],
    };
    const fiche = codexLookupById('traits', CHASSE, bibliotheque, catalogueDeTest(bibliotheque));
    expect(fiche?.meta).toContainEqual(expect.objectContaining({ label: 'Difficulté', value: libelleDeDifficulte('difficile', '4e') }));
    expect(fiche?.meta).toContainEqual(expect.objectContaining({ label: t('codex.fiche.aideALaChasse'), value: t('codex.fiche.aideALaChasse.texte') }));
    expect(codexLookupById('traits', FLAIR, bibliotheque, catalogueDeTest(bibliotheque))?.meta?.some((f) => f.label === t('codex.fiche.aideALaChasse')) ?? false).toBe(false);
    const rangees = (titre: string) => fiche?.sections?.find((x) => x.title === titre)?.rows;
    expect(rangees('Compétence')).toEqual([
      expect.objectContaining({ category: 'skills', id: 'dressage', label: 'Dressage (Molosse)' }),
      expect.objectContaining({ category: 'skills', id: 'dressage', label: 'Dressage (Rapace)' }),
    ]);
    expect(rangees('Trait conféré')).toEqual([expect.objectContaining({ category: 'traits', id: FLAIR, label: 'Flair de test' })]);
  });
});

describe('les issues de l’Incident de Tir (CRB 036 l.108-113)', () => {
  it('ont leur catégorie, chaque rangée de la table du cœur puis de celle de chaque munition (DPG 30 l.161-167), hors des Oups que le catalogue édite', () => {
    const quatrieme = catalogueDuProcessus();
    const cinquieme = composer(bibliothequeDe(quatrieme), { ...quatrieme.composition, coeur: '5e' });
    const ids = (cle: string, cat: Catalogue) => categoryByKey(cle, bibliothequeDe(cat), cat)!.items.map((x) => x.id);
    const ratees = quatrieme['trappings.json']!.flatMap((x) => x.incidentDeTir?.table.entries ?? []);
    const table = [...garanti(tableDIncidentDeTir(cinquieme), 'oups', 'table de l’Incident de Tir').entries, ...ratees];
    expect(ids('issuesDIncidentDeTir', cinquieme)).toEqual(table.map((x) => x.id));
    expect(ids('oups', cinquieme).filter((id) => table.some((x) => x.id === id))).toEqual([]);
    for (const { id, label } of table) expect(refLabel('issuesDIncidentDeTir', { id }, undefined, cinquieme)).toBe(label);
    expect(isEditableCategory('issuesDIncidentDeTir')).toBe(false);
    expect(ratees.map((x) => x.id)).toContain('torpille-coincee');
    expect(ids('issuesDIncidentDeTir', quatrieme)).toEqual(ratees.map((x) => x.id));
  });
});

describe('la fiche d’un véhicule de la route', () => {
  it('ne montre une pointe de vitesse qu’à qui en a une, et dit son Choc en clair (#7491)', () => {
    const fiches = categoryByKey('vehicles')!.items;
    const faits = (id: string) => garanti(fiches.find((f) => f.id === id), id, 'véhicule').meta ?? [];
    expect(faits('char-leger').map((f) => f.label)).not.toContain(t('codex.vehicule.pointe'));
    expect(faits('char-leger')).toContainEqual({ cle: 'codex.fiche.choc', label: t('codex.fiche.choc'), value: '1 par tranche de 2 dans le Mouvement' });
    expect(faits('gyrocoptere')).toContainEqual({ cle: 'codex.vehicule.pointe', label: t('codex.vehicule.pointe'), value: t('codex.vehicule.pointeDe', { facteur: 5 }) });
  });
});

describe('le Test d’Exposition d’une température (Lustria 83 l.40)', () => {
  it('dit sa cadence, ou l’ouverture de l’Étape de qui n’en a pas', () => {
    const test = (id: string) => garanti(categoryByKey('weatherTemperatures')!.items.find((f) => f.id === id), id, 'température').meta?.map((f) => f.value).join(' ');
    expect(test('moiteur')).toMatch(/^Test dès l’ouverture de l’Étape/);
    expect(test('glaciale')).toMatch(/^Test toutes les 2 h/);
  });
});
