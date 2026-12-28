import { describe, expect, it } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { allMusicDefs } from '../data/schemas/sons/musique';
import { sonDEffet, sonsDEffet } from '../data/schemas/sons/registre';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { weatherCondition } from '../engine/travelStages';
import { visibilityDef } from '../engine/seaWeather';
import { TEINTE_DU_FLOTTANT, vitrineDesEffets, type Effet, type GenreDeFlottant } from './effetsDeLAppel';

const SOURCE = { book: 'livre-de-test', page: 1 };
const PRIX = { gold: 0, silver: 0, brass: 0 };
const BRUME_EN_IMMERSION = { farTiles: 12, fogStartT: 0.4, fogGamma: 1 };
const catalogueDeLaVitrine = (couleurDeLaLame: string, nomDeLaMarque: string, couleurDeLaMarque: string) => catalogueDeTest({
  'rendus.json': [
    {
      id: 'arme-blanche', type: 'rendus', label: 'Lame', couleur: couleurDeLaLame,
      paradeVisuel: 'etincelles', impactVisuel: 'poussiere',
    },
    { id: 'arc', type: 'rendus', label: 'Arc', couleur: '#485738' },
    {
      id: 'canon', type: 'rendus', label: 'Canon', couleur: '#ab3426', departVisuel: 'eclair-de-bouche',
      projectile: 'boulet', vitesseMs: 90, cloche: 0.04, impactVisuel: 'explosion',
    },
    {
      id: 'catapulte', type: 'rendus', label: 'Catapulte', couleur: '#453667',
      projectile: 'pierre', vitesseMs: 30, cloche: 0.2,
    },
    {
      id: 'canon-a-repetition', type: 'rendus', label: 'Canon à répétition', couleur: '#8e2334',
      projectile: 'balle', vitesseMs: 80, cloche: 0.03,
    },
    { id: 'belier', type: 'rendus', label: 'Bélier', couleur: '#782341', impactVisuel: 'poussiere' },
    {
      id: 'sort-de-feu', type: 'rendus', label: 'Sort de feu', couleur: '#a03018',
      impactVisuel: 'gerbe-de-flammes', zoneVisuel: 'nappe-de-flammes', zoneBoucle: { id: 'crepitement' },
    },
    { id: 'sort-arcane', type: 'rendus', label: 'Vents', couleur: '#9b7bff', impactVisuel: 'eclat-magique' },
    { id: 'priere', type: 'rendus', label: 'Prière', couleur: '#efefef', impactVisuel: 'halo' },
    { id: 'incantation-ratee', type: 'rendus', label: 'Échec', couleur: '#777777', departVisuel: 'dissipation' },
    { id: 'hurlement', type: 'rendus', label: 'Cri', couleur: '#366753', zoneVisuel: 'onde' },
    {
      id: 'souffle-de-feu', type: 'rendus', label: 'Souffle brûlant', couleur: '#9b3423',
      projectile: 'jet-de-flammes', vitesseMs: 20, cloche: 0, zoneVisuel: 'nappe-de-flammes',
    },
    {
      id: 'souffle-de-froid', type: 'rendus', label: 'Souffle froid', couleur: '#456789',
      projectile: 'jet-de-souffle', vitesseMs: 20, cloche: 0, zoneVisuel: 'nuage',
    },
    { id: 'course', type: 'rendus', label: 'Trace', couleur: '#6a5a4a', traineeVisuel: 'elan-de-charge' },
    { id: 'fureur', type: 'rendus', label: 'Rage', couleur: '#c0392b', impactVisuel: 'fureur' },
  ],
  'actions.json': [
    { id: 'charge', type: 'actions', label: 'Charger', icon: 'journal/charge', surface: 'action', gate: 'charge-possible', run: 'armerLIntention', coutAction: 'mouvement', rendu: { id: 'course' } },
    { id: 'mouvement', type: 'actions', label: 'Mouvement', icon: 'journal/mouvement', surface: 'action', gate: 'mouvement-restant-fantassin', run: 'armerLIntention', coutAction: 'mouvement', rendu: null },
  ],
  'psychology.json': [{ id: 'frenesie', type: 'psychology', marqueCouleur: '#c0301e', label: 'Frénésie', source: SOURCE, rendu: { id: 'fureur' } }],
  'domains.json': [{ id: 'feu', type: 'domains', label: 'Feu', couleur: '#ff5a2a', rendu: { id: 'sort-de-feu' } }],
  'maneuvers.json': [
    {
      id: 'hurlement-fantomatique', type: 'maneuvers', label: 'Cri', kind: 'hurlement', activation: 'action', coutEnAvantage: 0,
      ciblage: 'adversairesAutour', effects: [], rendu: { id: 'hurlement' }, source: SOURCE,
    },
    {
      id: 'manoeuvre-duel', type: 'maneuvers', label: 'Duel', kind: 'arme', activation: 'action', coutEnAvantage: 0,
      ciblage: 'melee', effects: [], source: SOURCE, rendu: null,
    },
  ],
  'breath-types.json': [
    { id: 'feu', type: 'breath-types', label: 'Feu', rendu: { id: 'souffle-de-feu' } },
    { id: 'froid', type: 'breath-types', label: 'Froid', rendu: { id: 'souffle-de-froid' } },
  ],
  'lightTones.json': [
    {
      id: 'flamme', type: 'lightTones', label: 'Flamme', couleur: '#ca9876', intensity: 0.8,
      flicker: { amplitude: 0.2, hz: 2 }, visuel: 'feu', son: { id: 'crepitement' },
    },
    { id: 'magique', type: 'lightTones', label: 'Magique', couleur: '#6789ab', intensity: 0.6, visuel: 'lueur' },
  ],
  'siege-engines.json': [
    {
      id: 'canon-ade2', type: 'siege-engines', label: 'Canon', categorie: 'distance', subType: { id: 'armes-de-siege' },
      qualities: [], availability: 'commune', price: PRIX, rendu: { id: 'canon' }, source: SOURCE,
    },
    {
      id: 'trebuchet-ade2', type: 'siege-engines', label: 'Trébuchet', categorie: 'distance', subType: { id: 'armes-de-siege' },
      qualities: [], availability: 'commune', price: PRIX, rendu: { id: 'catapulte' }, source: SOURCE,
    },
    {
      id: 'canon-a-repetition-feu-d-enfer-ade2', type: 'siege-engines', label: 'Canon à répétition',
      categorie: 'distance', subType: { id: 'armes-de-siege' }, qualities: [], availability: 'commune', price: PRIX,
      rendu: { id: 'canon-a-repetition' }, source: SOURCE,
    },
    {
      id: 'belier-ade2', type: 'siege-engines', label: 'Bélier', categorie: 'melee', subType: { id: 'armes-de-siege' },
      qualities: [], availability: 'commune', price: PRIX, rendu: { id: 'belier' }, source: SOURCE,
    },
  ],
  'etats.json': [
    { id: 'en-flammes', type: 'etats', label: nomDeLaMarque, marqueCouleur: couleurDeLaMarque, marqueVisuel: 'feu', source: SOURCE },
    { id: 'sonne', type: 'etats', label: 'Sonné', marqueCouleur: '#e0d060', marqueVisuel: 'etoiles', source: SOURCE },
  ],
  'ambiance.json': {
    id: 'ambiance',
    type: 'ambiance',
    label: 'Ambiance de la vitrine',
    fogTint: { visible: 1, explored: 0.4, unknown: 0.1 },
    iso: {
      stageBg: '#252525',
      weather: {
        pluie: {
          tint: '#8f93a2', alpha: 0.2, son: { id: 'crepitement' },
          precip: { density: 1, fallMs: 4, windMs: { x: 1, z: 0 }, largeurM: 0.05, longueurM: 0.2, ceilingM: 15, couleur: '#5c8a9b', opacity: 0.5 },
        },
      },
      visibilite: {
        brouillard: { tint: '#d0d0d0', alpha: 0.4, brume: { couleur: '#cbcfdd', layers: [{ hauteurM: 0.2, alpha: 0.3 }, { hauteurM: 0.8, alpha: 0.15 }] } },
      },
    },
    pov: { skyTop: '#d5e5f5', fogIndoor: '#302010', fogOutdoor: '#dbdbcd', depth: { outdoor: BRUME_EN_IMMERSION, indoor: BRUME_EN_IMMERSION } },
  },
  'weather.json': {
    id: 'weather', type: 'weather', label: 'Météo de la vitrine', maison: 'Témoin', saisons: [], physicalTestChars: [],
    conditions: [{ id: 'pluie', label: 'Pluie de la vitrine', icon: 'meteo/beau' }],
    temperatures: [],
  },
  'sea-weather.json': livreDe(catalogueDuProcessus())['sea-weather.json'],
});
const CATALOGUE = catalogueDeLaVitrine('#654321', 'Braises', '#ab4321');

const coupDe = (e: Effet) => {
  if (e.quoi !== 'coup') throw new Error(`un coup attendu, reçu ${e.quoi}`);
  return e;
};
const zoneDe = (e: Effet) => {
  if (e.quoi !== 'zone') throw new Error(`une zone attendue, reçu ${e.quoi}`);
  return e;
};

describe('la vitrine des effets de l’atelier (#3777, #3783, #3825, #3822)', () => {
  const v = vitrineDesEffets(CATALOGUE);

  it('chaque engin de siège attaque par le rendu de son objet', () => {
    expect(Object.keys(v.attaques)).toEqual(['canon-ade2', 'trebuchet-ade2', 'canon-a-repetition-feu-d-enfer-ade2', 'belier-ade2']);
    const canon = coupDe(v.attaques['canon-ade2']);
    expect(canon).toMatchObject({ de: v.de, vers: v.vers, issue: 'touche', depart: { visuel: 'eclair-de-bouche' }, trajet: { projectile: 'boulet' }, arrivee: { visuel: 'explosion' } });
    expect(canon.trajet!.dureeS).toBeCloseTo(v.distanceM / 90);
    expect(coupDe(v.attaques['trebuchet-ade2']).trajet!.projectile).toBe('pierre');
    expect(coupDe(v.attaques['canon-a-repetition-feu-d-enfer-ade2']).trajet!.projectile).toBe('balle');
    expect(coupDe(v.attaques['belier-ade2'])).toMatchObject({ trajet: null, arrivee: { visuel: 'poussiere' } });
  });

  it('une arme montre l’impact, le manque, et sa parade seulement quand son rendu en porte une', () => {
    const lame = v.armes.find((a) => a.id === 'arme-blanche')!;
    expect(lame.variantes.map((x) => x.variante)).toEqual(['touche', 'manque', 'pare']);
    expect(coupDe(lame.variantes[2].effet).arrivee?.visuel).toBe('etincelles');
    expect(v.armes.find((a) => a.id === 'arc')!.variantes.map((x) => x.variante)).toEqual(['touche', 'manque']);
  });

  it('chaque Domaine se teint de sa couleur, la Prière a son halo, aucun rendu de sort parmi les armes', () => {
    expect(v.sorts.map((s) => s.id)).toEqual(['feu', 'sort-arcane', 'priere']);
    const feu = v.sorts.find((s) => s.id === 'feu')!;
    expect(feu.variantes.map((x) => x.variante)).toEqual(['touche', 'manque', 'incantation', 'incantation-ratee', 'zone']);
    expect(coupDe(feu.variantes[0].effet)).toMatchObject({ couleur: '#ff5a2a', arrivee: { visuel: 'gerbe-de-flammes' } });
    expect(feu.variantes[3].effet).toMatchObject({ quoi: 'incantation', de: v.de, vers: v.de, reussie: false, couleur: '#ff5a2a', depart: { visuel: 'dissipation' }, arrivee: null });
    expect(v.sorts.find((s) => s.id === 'priere')!.variantes[2].effet).toMatchObject({ arrivee: { visuel: 'halo' } });
    expect(v.armes.map((a) => a.id)).toEqual(['arme-blanche', 'arc', 'canon', 'catapulte', 'canon-a-repetition', 'belier']);
  });

  it('la zone d’un sort couvre la case de la cible ; celle du Feu y pose sa nappe de flammes, celle des Vents son impact', () => {
    const cible = { x: v.distanceM / v.metresParCase, y: 0 };
    const feu = zoneDe(v.sorts.find((s) => s.id === 'feu')!.variantes[4].effet);
    expect(feu).toMatchObject({ de: v.de, centre: cible, couleur: '#ff5a2a', nappe: { visuel: 'nappe-de-flammes' } });
    expect(feu.cases).toContainEqual(cible);
    expect(zoneDe(v.sorts.find((s) => s.id === 'sort-arcane')!.variantes[4].effet).nappe?.visuel).toBe('eclat-magique');
  });

  it('chaque manœuvre de zone et chaque Type de Souffle a son rendu ; le hurlement se centre sur son auteur', () => {
    expect(v.manoeuvres.map((m) => m.id)).toEqual(['hurlement-fantomatique']);
    expect(zoneDe(v.manoeuvres.find((m) => m.id === 'hurlement-fantomatique')!.effet)).toMatchObject({ centre: { x: 0, y: 0 }, trajet: null, nappe: { visuel: 'onde' } });
    expect(v.souffles.map((s) => s.id)).toEqual(['feu', 'froid']);
    expect(zoneDe(v.souffles.find((s) => s.id === 'feu')!.effet)).toMatchObject({ trajet: { projectile: 'jet-de-flammes' }, nappe: { visuel: 'nappe-de-flammes' } });
    expect(zoneDe(v.souffles.find((s) => s.id === 'froid')!.effet)).toMatchObject({ trajet: { projectile: 'jet-de-souffle' }, nappe: { visuel: 'nuage' } });
  });

  it('chaque ton de lumière se pose au lieu de la cible, avec sa flamme et son son en boucle', () => {
    expect(v.lumieres.map((l) => l.id)).toEqual(['flamme', 'magique']);
    expect(v.lumieres.find((l) => l.id === 'flamme')!.source).toMatchObject({ x: v.distanceM / v.metresParCase, y: 0, visuel: 'feu', son: { id: 'crepitement' }, scintillement: { hz: expect.any(Number) } });
    expect(v.lumieres.find((l) => l.id === 'magique')!.source).toMatchObject({ visuel: 'lueur', son: null, scintillement: null });
  });

  it('chaque son d’effet du registre se joue, musique exclue', () => {
    expect(v.sons.map((s) => s.id)).toEqual(sonsDEffet.map((d) => d.id));
    expect(v.sons.every((s) => s.effet.quoi === 'son' && s.effet.son.fichiers.length > 0)).toBe(true);
  });

  it('chaque genre de flottant se montre sur la cible, et les Blessures d’un Coup Critique ; un coup dit son issue', () => {
    const genres = v.flottants.flatMap((f) => (f.effet.quoi === 'flottant' && f.effet.sur === v.vers ? [f.effet.flottant.genre] : []));
    expect(new Set(genres)).toEqual(new Set(Object.keys(TEINTE_DU_FLOTTANT) as GenreDeFlottant[]));
    expect(v.flottants.some((f) => f.effet.quoi === 'flottant' && f.effet.flottant.critique)).toBe(true);
    expect(v.armes.every((a) => a.variantes.every((x) => x.effet.quoi === 'coup' && x.effet.flottants.length > 0))).toBe(true);
  });

  it('chaque musique de fond se joue, ses pistes du registre', () => {
    expect(v.musiques.map((m) => [m.id, m.musique.pistes.map((p) => p.id)])).toEqual(allMusicDefs().map((d) => [d.id, [d.id]]));
  });

  it('chaque rendu qu’une zone qui dure peut porter se pose autour de la cible ; chaque entité marquée montre sa marque', () => {
    expect(v.zonesQuiDurent.map((z) => z.id)).toEqual(['arme-blanche', 'canon', 'belier', 'sort-de-feu', 'sort-arcane', 'priere', 'hurlement', 'souffle-de-feu', 'souffle-de-froid', 'fureur']);
    expect(v.zonesQuiDurent.every((z) => z.zone.visuel !== null && z.zone.cases.some((c) => c.x === v.distanceM / v.metresParCase && c.y === 0))).toBe(true);
    expect(v.zonesQuiDurent.find((z) => z.id === 'sort-de-feu')!.zone).toMatchObject({ visuel: 'nappe-de-flammes', boucle: { id: 'crepitement' } });
    expect(v.marques.map((m) => [m.id, m.label, m.marque.id, m.marque.famille, m.marque.visuel])).toEqual([
      ['etat/en-flammes', 'Braises', { kind: 'etat', id: 'en-flammes' }, 'flammes', 'feu'],
      ['etat/sonne', 'Sonné', { kind: 'etat', id: 'sonne' }, 'marques', 'etoiles'],
      ['psychologie/frenesie', 'Frénésie', { kind: 'psychologie', id: 'frenesie' }, null, null],
    ]);
  });

  it('chaque temps puis chaque visibilité du catalogue, à son libellé, tombe et se pose sur la bande de l’auteur à la cible (#4081)', () => {
    expect(v.meteos.map((m) => [m.id, m.label])).toEqual([
      ['pluie', weatherCondition('pluie', CATALOGUE).label],
      ['brouillard', visibilityDef('brouillard', CATALOGUE).label],
    ]);
    const [pluie, brouillard] = v.meteos.map((m) => m.meteo);
    expect(brouillard.nappes.map((n) => n.alpha)).toEqual([0.3, 0.15]);
    expect(brouillard.son).toBeNull();
    expect(brouillard.pluie).toBeNull();
    expect(pluie.son).toEqual(sonDEffet('crepitement'));
    expect(pluie.nappes).toEqual([]);
    expect(pluie.pluie!.averses).toHaveLength(1);
    const [averse] = pluie.pluie!.averses;
    expect([averse.centre[0] - averse.demiEtendue[0], averse.centre[0] + averse.demiEtendue[0]]).toEqual(
      [-v.metresParCase / 2, v.distanceM + v.metresParCase / 2],
    );
    expect([averse.centre[1], averse.centre[2]]).toEqual([15, 0]);
  });

  it('un même rendu et un même État suivent le catalogue reçu par la vitrine', () => {
    const autreCatalogue = catalogueDeLaVitrine('#8c6130', 'Feu bleu', '#4260a8');
    const valeurs = (vitrine: typeof v) => ({
      lame: coupDe(vitrine.armes.find((a) => a.id === 'arme-blanche')!.variantes[0].effet).couleur,
      zone: vitrine.zonesQuiDurent.find((z) => z.id === 'arme-blanche')!.zone.couleur,
      marque: vitrine.marques.find((m) => m.id === 'etat/en-flammes')!,
      flottant: vitrine.flottants.find((f) => f.id === 'etat')!.label,
    });
    const premier = { lame: '#654321', zone: '#654321', marque: { label: 'Braises', marque: { couleur: '#ab4321' } }, flottant: 'Braises' };
    expect(valeurs(v)).toMatchObject(premier);
    expect(valeurs(vitrineDesEffets(autreCatalogue))).toMatchObject({
      lame: '#8c6130', zone: '#8c6130', marque: { label: 'Feu bleu', marque: { couleur: '#4260a8' } }, flottant: 'Feu bleu',
    });
    expect(valeurs(vitrineDesEffets(CATALOGUE))).toMatchObject(premier);
  });

  it('l’auteur parcourt un chemin qui tourne depuis sa case, chaque pas à sa longueur sur le sol plat (#3822)', () => {
    const d = v.metresParCase;
    expect(v.deplacement).toEqual({ quoi: 'deplacement', qui: v.de, cases: [
      { x: 0, y: 0, z: 0, metres: 0 }, { x: 1, y: 0, z: 0, metres: d }, { x: 2, y: 1, z: 0, metres: Math.SQRT2 * d }, { x: 2, y: 2, z: 0, metres: d },
    ], allure: null, trainee: null, emportePar: null });
  });

  it('chaque action à traînée parcourt le chemin de l’auteur à son allure, et son rendu ne se montre pas parmi les armes (#5871)', () => {
    expect(v.allures).toEqual([{ id: 'charge', label: 'Charger', effet: { ...v.deplacement, allure: 'charge', trainee: { visuel: 'elan-de-charge', son: null, couleur: '#6a5a4a' } } }]);
    expect(v.armes.map((a) => a.id)).not.toContain('course');
  });

  it('le geste sans rendu, puis chaque rendu de geste joué au nom de la première entité qui le porte, hors des armes (#5876)', () => {
    expect(v.gestes.map((g) => [g.id, g.effet])).toEqual([
      ['geste', { quoi: 'geste', de: v.de, entite: { kind: 'action', id: 'mouvement' }, couleur: '#e8dcc0', rendu: null }],
      ['course', { quoi: 'geste', de: v.de, entite: { kind: 'action', id: 'charge' }, couleur: '#6a5a4a', rendu: null }],
      ['hurlement', { quoi: 'geste', de: v.de, entite: { kind: 'manoeuvre', id: 'hurlement-fantomatique' }, couleur: '#366753', rendu: null }],
      ['fureur', { quoi: 'geste', de: v.de, entite: { kind: 'psychologie', id: 'frenesie' }, couleur: '#c0392b', rendu: { visuel: 'fureur', son: null } }],
    ]);
    expect(v.armes.map((a) => a.id)).not.toContain('fureur');
  });
});
