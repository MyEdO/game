import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { levelsForCareer } from '../data/schemas/catalogue/porteurs';
import { tableDeTalents } from '../data/schemas/catalogue/creation';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { availableChars, candidatsDuSlot, designationsFor, skillSlots, talentSlots } from './careerSlots';
import { isCareerLevelComplete, validateCareerChange } from './advancement';
import { especeDuModele, modeleDe } from './modeleDeProgression';
import { isHeld } from './weaponLoad';
import { loadoutSetActive } from './items/lots';
import { recomputeLoadout } from './items/armesDuPorteur';
import { findTableEntry } from './tables';
import { rollDice, type RNG } from './dice';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { CHAR_KEYS, type Combatant } from './types';
import { tableTotale } from '../lib/tableTotale';
import { toBrass } from './money';
import {
  fluxDeCreation,
  speciesSkillDefaults,
  resolveSpeciesTalentsDetail,
  createHero,
  heroDesChoix,
  competencesDeCarriere,
  libreDEspece,
  repartitionDeCarriere,
  valeursDeLaCreation,
} from './character';
import { adresseDeCreation } from './adresseDeCreation';
import { caracDeProfil } from './characteristics';
import { acquerirTalent } from './careerSlots';
import { traitConsumptionFactor } from './provisions';
import { traitEncumbranceFactor } from './combatFeatures/dispatch';

const livre = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(livre);
const talents = collectionDuCatalogue('talents', cat);
const talentsAleatoires = collectionDuCatalogue('talentsAleatoires', cat);
const careerLevels = collectionDuCatalogue('careerLevels', cat);
const species = collectionDuCatalogue('species', cat);
const findSpeciesById = (id: string) => entreeDe('species', id, cat);
const firstLevel = (id: string) => levelsForCareer(id, cat)[0];
const talentConcrete = (t: { talentId: string; spec?: string }) => refLabel('talents', { id: t.talentId, spec: t.spec }, undefined, cat);

const REIK = 'humains-reiklander';
const TABLE = { id: 'talents-aleatoires' } as const;
const sp = () => findSpeciesById(REIK)!;

/** L'espèce `id` sans ses tirages de Talents. */
const sansTirage = (id: string) => ({ ...findSpeciesById(id)!, talents: findSpeciesById(id)!.talents.filter((t) => !('table' in t)), facultatifs: [] });

type Source = Parameters<typeof resolveSpeciesTalentsDetail>[2];
/** Les jets des Talents d'espèce tombés au flux de la graine `seed`, comme `createHero` les tire, un rang de plus par
 *  relance de `relances` ; l'utilisation que personne ne choisit au même flux. */
const aLaGraine = (seed: number, relances: Record<string, number> = {}): Source => {
  const flux = new Map<string, RNG>();
  return {
    jetTombe: (adresse, rang, de) => {
      if (rang > (relances[adresse] ?? 0)) return undefined;
      flux.set(adresse, fluxDeCreation(seed, 'talents', adresse, rang));
      return rollDice(de, flux.get(adresse)!);
    },
    utilisationParDefaut: (adresse, libres) => libres[(flux.get(adresse) ?? fluxDeCreation(seed, 'specialisations', adresse)).int(0, libres.length - 1)],
  };
};
/** Aucun jet tombé : chaque tirage reste à faire. */
const SANS_JET: Source = { jetTombe: () => undefined };

// #6127
describe('heroDesChoix — le héros des seuls choix posés, sans dé', () => {
  const bati = (traits: ReturnType<typeof sp>['traits']) => heroDesChoix({
    idNeuf: idsDeTest, careerId: 'soldat', label: 'x', espece: { ...sp(), traits }, speciesTalents: [],
    characteristics: tableTotale(CHAR_KEYS, () => 30), dotations: { objets: [], sommes: [], mentions: [] },
  }, cat);

  it('un choix absent reste vide : aucun Talent, aucune Compétence d’espèce', () => {
    const h = bati([]);
    expect(h.talents).toEqual([]);
    expect(h.skills.map((s) => s.id)).not.toContain('evaluation');
  });

  it('une fourchette d’Indice à tirer lève, au lieu de tirer', () => {
    expect(() => bati([{ id: 'peur', plage: { min: 1, max: 2 } }])).toThrow(/fourchette/);
  });
});

describe('speciesSkillDefaults — 3×+5 / 3×+3 (LDB 06 l.168)', () => {
  it('par défaut : 3 premières compétences +5, 3 suivantes +3', () => {
    const m = speciesSkillDefaults(sp(), undefined, undefined, cat);
    // Reiklander : Calme, Charme, Commandement, Corps à corps (Base), Évaluation, Langue (Bretonnien)…
    expect(m.plus5).toEqual([{ id: 'calme' }, { id: 'charme' }, { id: 'commandement' }]);
    expect(m.plus3).toEqual([{ id: 'corps-a-corps', spec: 'base' }, { id: 'evaluation' }, { id: 'langue', spec: 'bretonnien' }]);
  });
});

describe('Talent d’espèce tiré — Tableau des Talents aléatoires (LDB 06 l.168)', () => {
  // Le tirage vit à l'adresse `especeTirage(PREALABLES, 0)`, quels que soient les Talents possédés : les
  // emplacements préalables non tenus portent un Talent hors du Tableau.
  const DU_TABLEAU = new Set<string>(tableDeTalents(TABLE, cat).entries.map((r) => r.id));
  const PREALABLES = Math.max(1, ...talents.filter((t) => DU_TABLEAU.has(t.id)).map((t) => poolDeSpecs(t, cat).length));
  const horsTableau = talents.find((t) => !DU_TABLEAU.has(t.id) && !poolDeSpecs(t, cat).length)!;
  const tirage = (seed: number, possedes: RefDesignee[] = [], opts: { randomSpecPicks?: Record<string, string> } = {}, catDeTirage = cat) => {
    const prealables = [...possedes, ...Array.from({ length: PREALABLES - possedes.length }, () => ({ id: horsTableau.id }))];
    const out = resolveSpeciesTalentsDetail({ ...sp(), talents: [...prealables, { pick: 1, table: TABLE }] }, opts, aLaGraine(seed), catDeTirage).talents;
    const t = out[out.length - 1];
    return { ref: t.ref, doublon: t.tirage!.doublon };
  };
  const ADRESSE = adresseDeCreation.especeTirage(PREALABLES, 0);

  it('renvoie un talent de la table, non doublon sans Talent possédé', () => {
    const t = tirage(1);
    expect(DU_TABLEAU).toContain(t.ref.id);
    expect(t.doublon).toBe(false);
  });

  it('LDB 06 l.168 « vous pouvez relancer » : le Talent sans spécialisation déjà possédé est RENDU, marqué doublon, jamais relancé d\'office', () => {
    const graine = Array.from({ length: 500 }, (_, i) => i + 1).find((s) => tirage(s).ref.spec === undefined)!;
    const first = tirage(graine);
    expect(tirage(graine, [first.ref])).toEqual({ ref: first.ref, doublon: true });
  });

  it('déterministe à seed égal', () => {
    expect(tirage(42)).toEqual(tirage(42));
  });

  it('LDB 10 l.17 : une AUTRE utilisation possédée fait du tirage un doublon ; il prend une utilisation non possédée, tirée au dé', () => {
    const seed = Array.from({ length: 500 }, (_, i) => i + 1).find((s) => poolDeSpecs(talents.find((t) => t.id === tirage(s).ref.id)!, cat).length > 1)!;
    const { id, spec } = tirage(seed).ref;
    const pool = poolDeSpecs(talents.find((t) => t.id === id)!, cat);
    expect(pool).toContain(spec);
    const autre = tirage(seed, [{ id, spec }]);
    expect(autre.doublon).toBe(true);
    expect(pool.filter((s) => s !== spec)).toContain(autre.ref.spec);
    const toutes = tirage(seed, pool.map((s) => ({ id, spec: s })));
    expect(toutes.doublon).toBe(true);
    expect(pool).toContain(toutes.ref.spec);
    const choisie = pool.find((s) => s !== spec)!;
    expect(tirage(seed, [], { randomSpecPicks: { [ADRESSE]: choisie } })).toEqual({ ref: { id, spec: choisie }, doublon: false });
  });

  it('le tirage suit le `die` du document `talents-aleatoires`, jamais un d100 recopié (LDB 06 l.198 ; #3578)', () => {
    const imprimes = [...talentsAleatoires];
    const cat = catalogueDeTest({ ...livre, 'talents-aleatoires.json': imprimes.map((d) => ({ ...d, die: { n: 1, sides: 10 } })) });
    const atteignables = new Set(Array.from({ length: 10 }, (_, i) => findTableEntry(tableDeTalents(TABLE, cat).entries, i + 1).id));
    const tires = new Set(Array.from({ length: 200 }, (_, i) => tirage(i + 1, [], {}, cat).ref.id));
    expect(tires, 'un 1d10 n’atteint que les rangées de 1 à 10').toEqual(atteignables);
  });

  it('à graine égale, la suite des tirages est celle du d100 d’avant le document (témoin : b1acab5ac, `roll(1, 100)`)', () => {
    // 6 tirages Reiklander, graines 1 à 12, Talents sans leur utilisation ; « ! » = doublon.
    const TEMOIN = [
      'ame-pure lire-ecrire reflexes-foudroyants reflexes-foudroyants! costaud sens-aiguise',
      'dur-a-cuire fuite imperturbable tres-resistant bonnes-jambes noblesse',
      'doigts-de-fee bonnes-jambes bonnes-jambes! oreille-absolue sens-de-l-orientation sens-de-l-orientation!',
      'bonnes-jambes affable imperturbable resistance doigts-de-fee doigts-de-fee!',
      'ame-pure sixieme-sens tres-resistant affinite-avec-les-animaux ame-pure! ame-pure!',
      'affinite-avec-les-animaux affable artiste resistance tres-resistant vivacite',
      'vision-nocturne doue-en-calcul ame-pure ame-pure! sixieme-sens fuite',
      'resistance affable oreille-absolue resistance! sens-aiguise sens-de-l-orientation',
      'sens-aiguise ame-pure ambidextre chanceux ame-pure! tres-resistant',
      'lire-ecrire resistance doigts-de-fee sixieme-sens reflexes-foudroyants chanceux',
      'doue-en-calcul tres-resistant affable maitre-artisan guerrier-ne doue-en-calcul!',
      'ame-pure vision-nocturne doigts-de-fee sixieme-sens imperturbable attirant',
    ];
    const suite = (seed: number) => resolveSpeciesTalentsDetail({ ...sp(), talents: [{ pick: 6, table: TABLE }] }, {}, aLaGraine(seed), cat).talents
      .map((t) => `${t.ref.id}${t.tirage!.doublon ? '!' : ''}`).join(' ');
    expect(TEMOIN.map((_, i) => suite(i + 1))).toEqual(TEMOIN);
  });
});

describe('resolveSpeciesTalentsDetail — fixes / choix / aléatoires', () => {
  const affable = { [adresseDeCreation.especeTalent(0)]: { id: 'affable' } };
  const perspicaceChoisi = { [adresseDeCreation.especeTalent(0)]: { id: 'perspicace' } };

  it('Reiklander : Destinée (fixe), un choix résolu, et 3 tirages à leur adresse', () => {
    const out = resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: affable }, aLaGraine(7), cat).talents;
    expect(out).toHaveLength(5);
    expect(out.map((t) => t.ref)).toEqual([{ id: 'affable' }, { id: 'destinee' }, ...out.slice(2).map((t) => t.ref)]);
    expect(out.flatMap((t) => (t.tirage ? [t.tirage.adresse] : []))).toEqual([0, 1, 2].map((j) => adresseDeCreation.especeTirage(2, j)));
  });

  it('LDB 06 l.168 : une entrée « A ou B » sans choix ne donne aucun Talent, à quelque jet que ce soit', () => {
    expect(resolveSpeciesTalentsDetail(sp(), {}, SANS_JET, cat).talents).toEqual([{ ref: { id: 'destinee' }, acquis: true }]);
  });

  it('LDB 06 l.168 : `createHero` sans choix tire l\'option « A ou B » au dé de la création, la même pour la même graine', () => {
    const option = (seed: number) => createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'soldat', label: 'x', seed }, cat).talents
      .filter((t) => t.talentId === 'affable' || t.talentId === 'perspicace').map((t) => t.talentId);
    const graines = Array.from({ length: 12 }, (_, i) => i);
    const options = graines.map(option);
    expect(new Set(options.flat())).toEqual(new Set(['affable', 'perspicace']));
    expect(graines.map(option)).toEqual(options);
  });

  it('le choix « A ou B » est surchargeable, par adresse d\'emplacement', () => {
    const out = resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: { [adresseDeCreation.especeTalent(0)]: { id: 'perspicace' } } }, aLaGraine(7), cat).talents.map((t) => t.ref);
    expect(out).toContainEqual({ id: 'perspicace' });
    expect(out).not.toContainEqual({ id: 'affable' });
  });

  it('LDB 06 l.168 : une option hors des choix « A ou B » est refusée, jamais remplacée par un tirage', () => {
    expect(() => resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: { [adresseDeCreation.especeTalent(0)]: { id: 'vision-nocturne' } } }, SANS_JET, cat)).toThrow(/hors des options/);
  });

  // Graine 169 : Doué en calcul au tirage 0 puis au tirage 1.
  const tirage1 = adresseDeCreation.especeTirage(2, 1);
  it('LDB 06 l.168 : un doublon est GARDÉ sans relance décidée', () => {
    const out = resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: affable }, aLaGraine(169), cat).talents;
    expect(out.slice(2).map((t) => [t.ref.id, t.tirage?.rang, t.tirage?.doublon])).toEqual([
      ['doue-en-calcul', 0, false], ['doue-en-calcul', 0, true], ['sixieme-sens', 0, false],
    ]);
  });

  it('LDB 06 l.168 : la relance décidée remplace CE SEUL tirage, les autres gardent leur d100', () => {
    const out = resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: affable }, aLaGraine(169, { [tirage1]: 1 }), cat).talents;
    expect(out.slice(2).map((t) => [t.ref.id, t.tirage?.rang, t.tirage?.doublon])).toEqual([
      ['doue-en-calcul', 0, false], ['doigts-de-fee', 1, false], ['sixieme-sens', 0, false],
    ]);
  });

  it('une relance au-delà du premier non-doublon est ignorée', () => {
    const une = resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: affable }, aLaGraine(169, { [tirage1]: 1 }), cat).talents;
    expect(resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: affable }, aLaGraine(169, { [tirage1]: 5 }), cat).talents).toEqual(une);
  });

  // Graine 5 : Perspicace au tirage 1 — doublon sous « Perspicace », pas sous « Affable ».
  it('le statut doublon d\'un tirage suit les Talents résolus avant lui (choix « A ou B »), à d100 inchangé', () => {
    const perspicace = resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: perspicaceChoisi }, aLaGraine(5), cat).talents;
    const avecAffable = resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: affable }, aLaGraine(5), cat).talents;
    expect(perspicace[3]).toEqual({ ref: { id: 'perspicace' }, acquis: true, tirage: { adresse: tirage1, table: TABLE, rang: 0, de: { n: 1, sides: 100 }, jet: 67, doublon: true, utilisations: [] } });
    expect(avecAffable[3]).toEqual({ ref: { id: 'perspicace' }, acquis: true, tirage: { adresse: tirage1, table: TABLE, rang: 0, de: { n: 1, sides: 100 }, jet: 67, doublon: false, utilisations: [] } });
    expect(avecAffable.slice(2).map((t) => t.ref)).toEqual(perspicace.slice(2).map((t) => t.ref));
  });

  it('une relance devenue sans objet (le tirage n\'est plus un doublon) ne s\'applique pas', () => {
    const relance = resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: affable }, aLaGraine(5, { [tirage1]: 1 }), cat).talents;
    expect(relance).toEqual(resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: affable }, aLaGraine(5), cat).talents);
    expect(resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: perspicaceChoisi }, aLaGraine(5, { [tirage1]: 1 }), cat).talents[3].tirage?.rang).toBe(1);
  });

  it('l\'option « A ou B » se garde par son identité (`cleDOption`), quel que soit l\'ordre de `of`', () => {
    const inverse = { ...sp(), talents: sp().talents.map((t) => ('of' in t ? { ...t, of: [...t.of].reverse() } : t)) };
    const fixes = (espece: typeof inverse) => resolveSpeciesTalentsDetail(espece, { speciesTalentChoices: affable }, SANS_JET, cat).talents.map((t) => t.ref);
    expect(fixes(sp())).toEqual([{ id: 'affable' }, { id: 'destinee' }]);
    expect(fixes(inverse)).toEqual(fixes(sp()));
  });

  it('un tirage sans jet tombé est à faire, à son adresse et à son rang, sans Talent ; les autres sont résolus', () => {
    const tombes: Record<string, number[]> = { [tirage1]: [67] };
    const { talents: resolus, aTirer } = resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: affable }, { jetTombe: (a, rang) => tombes[a]?.[rang] }, cat);
    expect(resolus.map((t) => t.ref.id)).toEqual(['affable', 'destinee', 'perspicace']);
    expect(aTirer).toEqual([0, 2].map((j) => ({ adresse: adresseDeCreation.especeTirage(2, j), rang: 0, table: TABLE })));
  });

  it('CRB 006 l.29 : sous la relance imposée, un doublon ne donne rien et appelle le rang suivant ; hors d’elle, il est gardé', () => {
    const deux = { jetTombe: (_: string, rang: number) => [67][rang] };
    const parcours = (relanceImposee: boolean) => resolveSpeciesTalentsDetail(sp(), { speciesTalentChoices: affable }, { ...deux, relanceImposee }, cat);
    expect(parcours(true).aTirer.map((x) => [x.adresse, x.rang])).toEqual([1, 2].map((j) => [adresseDeCreation.especeTirage(2, j), 1]));
    expect(parcours(true).talents.map((t) => t.ref.id)).toEqual(['affable', 'destinee', 'perspicace']);
    expect([parcours(false).aTirer, parcours(false).talents.filter((t) => t.tirage?.doublon)].map((l) => l.length)).toEqual([0, 2]);
  });

  it('CRB 006 l.29 : une table dont chaque Talent est possédé n’impose pas de relance', () => {
    const entree = tableDeTalents(TABLE, cat).entries;
    const tous = { ...sp(), talents: [...entree.map(({ id }) => ({ id })), { pick: 1, table: TABLE }] };
    expect(resolveSpeciesTalentsDetail(tous, {}, { jetTombe: (_, rang) => [1][rang], relanceImposee: true }, cat).aTirer).toEqual([]);
  });

  it('CRB 021 l.13, l.514 : une rangée à une autre spécialisation que celle possédée se garde ; un Talent sans spécialisation, ou à la même, se relance', () => {
    const halfling = especeDuModele('5e', 'halflings', cat)!;
    const [a, b] = [0, 1].map((j) => adresseDeCreation.especeTirage(3, j));
    const parcours = (...jets: number[][]) => {
      const { talents: resolus, aTirer } = resolveSpeciesTalentsDetail(halfling, {}, { jetTombe: (adresse, rang) => jets[[a, b].indexOf(adresse)]![rang], relanceImposee: true }, cat);
      return [resolus.flatMap((x) => (x.tirage ? [[x.ref, x.acquis, x.tirage.doublon]] : [])), aTirer.map((x) => [x.adresse, x.rang])];
    };
    const vue = [{ id: 'sens-aiguise', spec: 'vue' }, true, false];
    const poison = [{ id: 'resistance', spec: 'poison' }, true, false];
    expect(parcours([1], [61])).toEqual([[vue, poison], []]);
    expect(parcours([41], [1])).toEqual([[vue], [[a, 1]]]);
    expect(parcours([1], [2])).toEqual([[vue], [[b, 1]]]);
  });

  it('CRB 006 l.29 : une table dont une seule rangée manque, à sa spécialisation, impose encore la relance', () => {
    const table = { id: 'talents-aleatoires-crb' } as const;
    const possedes = tableDeTalents(table, cat).entries.map(({ id, spec }) => ({ id, spec: id === 'sens-aiguise' ? 'gout' : spec }));
    const aTirer = (talentsPossedes: typeof possedes) => resolveSpeciesTalentsDetail({ ...sp(), talents: [...talentsPossedes, { pick: 1, table }] }, {}, { jetTombe: (_, rang) => [41][rang], relanceImposee: true }, cat).aTirer.length;
    expect([aTirer(possedes), aTirer([...possedes, { id: 'sens-aiguise', spec: 'vue' }])]).toEqual([1, 0]);
  });

  it('LDB 10 l.17 : un Talent tiré dont personne ne choisit l’utilisation n’est pas acquis', () => {
    const tire = (randomSpecPicks: Record<string, string>) => resolveSpeciesTalentsDetail({ ...sp(), talents: [{ pick: 1, table: TABLE }] }, { randomSpecPicks },
      { jetTombe: (_, rang) => [tableDeTalents(TABLE, cat).entries.find((e) => e.id === 'sens-aiguise')!.min][rang] }, cat).talents.map(({ ref, acquis }) => ({ ref, acquis }));
    expect(tire({})).toEqual([{ ref: { id: 'sens-aiguise' }, acquis: false }]);
    expect(tire({ [adresseDeCreation.especeTirage(0, 0)]: 'odorat' })).toEqual([{ ref: { id: 'sens-aiguise', spec: 'odorat' }, acquis: true }]);
  });
});

describe('acquerirTalent — Maxi (LDB 06 l.159, LDB 10 l.18)', () => {
  it('une acquisition de plus sous le Maxi ; aucune au Maxi', () => {
    const heros = { characteristics: createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'soldat', label: 'x', seed: 3 }, cat).characteristics, talents: [] as Combatant['talents'] };
    acquerirTalent(heros, { id: 'perspicace' }, cat);
    acquerirTalent(heros, { id: 'perspicace' }, cat);
    expect(heros.talents).toEqual([{ talentId: 'perspicace', spec: undefined, times: 1 }]);
  });

  it('createHero : un doublon gardé au Maxi n\'ajoute pas d\'acquisition', () => {
    // Graine 5 : Perspicace (Maxi 1) choisi, puis tiré en doublon au tirage 1.
    const choix = { seed: 5, speciesTalentChoices: { [adresseDeCreation.especeTalent(0)]: { id: 'perspicace' } } };
    expect(resolveSpeciesTalentsDetail(sp(), choix, aLaGraine(5), cat).talents[3]).toMatchObject({ ref: { id: 'perspicace' }, tirage: { doublon: true } });
    const hero = createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'soldat', label: 'x', ...choix }, cat);
    expect(hero.talents.find((t) => t.talentId === 'perspicace')?.times).toBe(1);
  });
});

describe('createHero — applique compétences et talents raciaux', () => {
  it('le héros reçoit ses compétences d’espèce (advances ≥ valeur raciale) et ses talents', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'soldat', label: 'Test', seed: 3 }, cat);
    const calme = hero.skills.find((s) => s.id === 'calme');
    expect(calme).toBeTruthy();
    expect(calme!.advances).toBeGreaterThanOrEqual(5); // +5 d'espèce (additif si aussi en carrière)
    expect(hero.talents.map((t) => talentConcrete(t))).toContain('Destinée');
    // 5 talents raciaux + l'éventuel talent de carrière
    expect(hero.talents.length).toBeGreaterThanOrEqual(5);
  });

  it('aucun libellé « (Au choix) » résiduel sur le héros (specs résolues)', () => {
    for (const seed of [1, 5, 9]) {
      const hero = createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId: 'artisan', label: 'T', seed }, cat);
      for (const s of hero.skills) expect(s.spec ?? '').not.toMatch(/au choix|\sou\s/i);
      for (const t of hero.talents) expect(talentConcrete(t)).not.toMatch(/\(.*au choix.*\)/i);
    }
  });

  it('5 Augmentations gratuites sur les 3 Caractéristiques de carrière (LDB 06 l.143)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'soldat', label: 'T', seed: 3 }, cat);
    const total = Object.values(hero.charAdvances ?? {}).reduce((a, b) => a + (b ?? 0), 0);
    expect(total).toBe(5);
    // La répartition explicite s'ajoute aux valeurs initiales.
    const manual = createHero({ idNeuf: idsDeTest,
      speciesId: REIK,
      careerId: 'soldat', // Caractéristiques de carrière : CC, F, E (Recrue)
      label: 'T',
      seed: 3,
      manualChars: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
      charAdvancesAlloc: { 'capacite-de-combat': 5 },
      careerTalent: { id: 'infatigable' }, // PAS Guerrier né (+5 CC), pour isoler les Augmentations
      speciesTalentChoices: { [adresseDeCreation.especeTalent(0)]: { id: 'affable' } },
      espece: sansTirage(REIK),
    }, cat);
    expect(manual.talents.map((t) => t.talentId)).toEqual(['affable', 'destinee', 'infatigable']);
    expect(manual.charAdvances!['capacite-de-combat']).toBe(5);
    expect(manual.characteristics['capacite-de-combat']).toBe(35);
  });

  it('« +5 Caractéristique de départ » passif (Affable → Soc +5 via charMod), sans Augmentation comptée', () => {
    const hero = createHero({ idNeuf: idsDeTest,
      speciesId: REIK,
      careerId: 'soldat',
      label: 'T',
      manualChars: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
      charAdvancesAlloc: { 'capacite-de-combat': 5 },
      speciesTalentChoices: { [adresseDeCreation.especeTalent(0)]: { id: 'affable' } },
      espece: sansTirage(REIK),
      seed: 3,
    }, cat);
    // La valeur brute reste 30 (passif non cuit) ; caracDeProfil lit le charMod du talent.
    expect(hero.characteristics.sociabilite).toBe(30); // base INCHANGÉE
    expect(caracDeProfil(hero, 'sociabilite', cat)).toBe(35); // base + passif Affable = 35
    expect(hero.charAdvances?.sociabilite ?? 0).toBe(0);
  });

  it('talent de carrière = talent d\'espèce → times 2 (LDB 06 l.219, LDB 10 l.9) ; Blessures avec Dur à cuire', () => {
    const hero = createHero({ idNeuf: idsDeTest,
      speciesId: 'elfes-sylvains', // « Dur à cuire ou Seconde vue », aucun Talent aléatoire
      speciesTalentChoices: { [adresseDeCreation.especeTalent(findSpeciesById('elfes-sylvains')!.talents.findIndex((t) => 'of' in t && t.of.some((o) => 'id' in o && o.id === 'dur-a-cuire')))]: { id: 'dur-a-cuire' } },
      careerId: 'milicien', // Niveau 1 propose « Dur à cuire »
      label: 'T',
      manualChars: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
      charAdvancesAlloc: { 'capacite-de-combat': 5 },
      careerTalent: { id: 'dur-a-cuire' },
      seed: 3,
    }, cat);
    expect(hero.talents.find((t) => talentConcrete(t) === 'Dur à cuire')!.times).toBe(2);
    // Blessures = BF+2BE+BFM (3+6+3=12) + 2 × BE (Dur à cuire ×2) = 18.
    expect(hero.wounds.max).toBe(18);
  });

  it('PX bonus de la création conservés ; détails portés', () => {
    const hero = createHero({ idNeuf: idsDeTest,
      speciesId: REIK,
      careerId: 'soldat',
      label: 'T',
      seed: 3,
      xpBonus: 95,
      details: {
        age: 22, height: 178, yeux: [{ id: 'bleu', colonne: 'humain' }], cheveux: { id: 'brun-clair', colonne: 'humain' },
      },
    }, cat);
    expect(hero.xp).toBe(95);
    expect(hero.details?.age).toBe(22);
  });

  it('Halfling Herboriste : Sens aiguisé (Goût) d\'espèce reprenable en talent de carrière (times 2)', () => {
    const hero = createHero({ idNeuf: idsDeTest,
      speciesId: 'halflings',
      careerId: 'herboriste',
      label: 'T',
      careerTalent: { id: 'sens-aiguise', spec: 'gout' },
      espece: sansTirage('halflings'),
      seed: 3,
    }, cat);
    expect(hero.talents.map((t) => t.talentId)).toEqual(['petit', 'resistance', 'sens-aiguise', 'vision-nocturne']);
    expect(hero.talents.find((t) => talentConcrete(t) === 'Sens aiguisé (Goût)')!.times).toBe(2);
  });

  it('Talent de carrière : pris au Niveau 1 (LDB 06 l.219), un emplacement « (Au choix) » exige sa spécialisation (LDB 10 l.17)', () => {
    const cree = (careerTalent: { id: string; spec?: string }) =>
      () => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'pretre', label: 'T', careerTalent, seed: 5 }, cat);
    expect(cree({ id: 'beni' })).toThrow(/Talent de carrière « beni ».*pretre.*exige une spécialisation \(LDB 10 l\.17\)/);
    expect(cree({ id: 'acrobate' })).toThrow(/Talent de carrière « acrobate ».*absent du Niveau 1 de « pretre » \(LDB 06 l\.219\)/);
    const hero = cree({ id: 'beni', spec: 'sigmar' })();
    expect(Object.values(hero.careerSlotChoices?.pretre ?? {})).toContain('beni|sigmar');
  });

  it('entrée d\'espèce mixte « Destinée ou Talent aléatoire » : la branche aléatoire tire un talent', () => {
    const middenland = findSpeciesById('humains-middenland');
    if (!middenland) return; // espèce ADE absente → rien à tester
    const out = resolveSpeciesTalentsDetail(middenland, {
      speciesTalentChoices: { [adresseDeCreation.especeTalent(1)]: { pick: 1, table: TABLE } }, // « Destinée ou Talent aléatoire » → la branche aléatoire
    }, aLaGraine(11), cat).talents.map((t) => t.ref);
    expect(out).not.toContainEqual({ id: 'destinee' });
    expect(out.length).toBeGreaterThanOrEqual(2);
  });
});

describe('createHero — sorts de Magie mineure par id (LDB 10 l.711)', () => {
  const sorcier = (sortsChoisis: string[]) => createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'sorcier', label: 'S', seed: 3, careerTalent: { id: 'magie-mineure' }, sortsChoisis }, cat);
  it('un sort mineur choisi est appris par son id', () => {
    expect(sorcier(['alerte']).spells).toContain('alerte');
  });
  it('un id hors des sorts mineurs lève, nommé, au lieu de s’écrire sur le héros', () => {
    expect(() => sorcier(['zorglub'])).toThrow(/« zorglub »/);
    expect(() => sorcier(['benediction-de-bataille'])).toThrow(/« benediction-de-bataille »/);
  });
});

describe('createHero — Trait racial + Taille par talent (#572)', () => {
  it('un héros Ogre porte le trait racial `ogre` (encombrance/consommation ×2) et sa Taille est Grande', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'ogres', careerId: 'ratier', label: 'Grosminet', seed: 3 }, cat);
    expect(hero.traits).toEqual([{ id: 'ogre' }]);
    expect(hero.talents.some((t) => t.talentId === 'massif')).toBe(true);
    expect(hero.size).toBe('grande');
    expect(traitConsumptionFactor(hero, cat)).toBe(2);
    expect(traitEncumbranceFactor(hero, cat)).toBe(2);
  });

  it('un héros Halfling (talent Petit) a une Taille Petite, sans trait racial ni facteur ×2', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'halflings', careerId: 'marchand', label: 'Bilbon', seed: 3 }, cat);
    expect(hero.talents.some((t) => t.talentId === 'petit')).toBe(true);
    expect(hero.size).toBe('petite');
    expect(hero.traits ?? []).toEqual([]);
    expect(traitConsumptionFactor(hero, cat)).toBe(1);
    expect(traitEncumbranceFactor(hero, cat)).toBe(1);
  });

  it('un héros humain (ni Massif ni Petit) a une Taille Moyenne', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'soldat', label: 'T', seed: 3 }, cat);
    expect(hero.size).toBe('moyenne');
  });
});

describe('createHero — Signe astral à Talent non désigné (ADE II 19 l.164)', () => {
  it('Les Deux Bœufs : le Métier choisi à l’adresse de l’op du signe désigne le Talent octroyé', () => {
    const hero = createHero({ idNeuf: idsDeTest,
      speciesId: REIK, careerId: 'soldat', label: 'T', seed: 3, espece: sansTirage(REIK),
      starId: 'les-deux-boeufs', specChoices: { [adresseDeCreation.signe(1)]: 'armurier' },
    }, cat);
    expect(hero.talents.filter((t) => t.talentId === 'maitre-artisan')).toEqual([{ talentId: 'maitre-artisan', spec: 'armurier', times: 1 }]);
  });
});

describe('joker de création — une référence déjà tenue par un autre emplacement (LDB 06 l.219, l.168)', () => {
  const sansEspece = { plus5: [], plus3: [] };
  const gladiateur = (spec: string) =>
    createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'gladiateur', label: 'g', seed: 1, speciesSkillAdvances: sansEspece, specChoices: { [adresseDeCreation.carriereCompetence(2)]: spec } }, cat);

  it('gladiateur : le joker Corps à corps qui désigne Bagarre, déjà au Niveau 1, est refusé par son nom', () => {
    expect(() => gladiateur('bagarre')).toThrow(/Compétence de carrière « corps-a-corps\|bagarre » : takenByOther/);
  });

  it('gladiateur : le joker sur Base tient 8 Compétences et 40 Augmentations', () => {
    const h = gladiateur('base');
    expect(h.skills).toHaveLength(8);
    expect(h.skills.reduce((a, s) => a + s.advances, 0)).toBe(40);
  });

  const piedpaille = (plus5: RefDesignee[]) =>
    createHero({ idNeuf: idsDeTest, speciesId: 'halflings-piedpaille', careerId: 'gladiateur', label: 'h', seed: 1, speciesSkillAdvances: { plus5, plus3: [] } }, cat);

  it('Halfling Piedpaille : le joker Métier qui désigne Cuisinier, déjà dans la liste, est refusé par son nom', () => {
    expect(() => piedpaille([{ id: 'metier', spec: 'cuisinier' }, { id: 'metier', spec: 'cuisinier' }, { id: 'charme' }])).toThrow(
      /Compétence d'espèce « metier\|cuisinier » : déjà retenue par un autre emplacement/,
    );
  });

  it('Halfling Piedpaille : un joker Métier sans spécialisation prend la 1re LIBRE, jamais Cuisinier', () => {
    const libre = libreDEspece(findSpeciesById('halflings-piedpaille')!, { id: 'metier', choix: true });
    expect(libre('cuisinier')).toBe(false);
    const h = piedpaille([{ id: 'metier', spec: 'cuisinier' }, { id: 'metier' }, { id: 'charme' }]);
    const metiers = h.skills.filter((s) => s.id === 'metier');
    expect(metiers).toHaveLength(2);
    expect(metiers.map((s) => s.spec)).toContain('cuisinier');
    expect(metiers.every((s) => s.advances === 5)).toBe(true);
  });

  it('le libre d\'un joker de carrière exclut la référence d\'un autre emplacement et garde sa propre désignation', () => {
    const [c] = competencesDeCarriere(firstLevel('gladiateur'), { characteristics: {}, talents: [] } as unknown as Combatant, { [adresseDeCreation.carriereCompetence(2)]: 'escrime' }, cat).filter((e) => e.adresse === adresseDeCreation.carriereCompetence(2));
    expect(c.libre('bagarre')).toBe(false);
    expect(c.libre('escrime')).toBe(true);
  });

  it('Chevalier du Soleil flamboyant : Savoir (Guerre) est une entrée fixe du Niveau 1 (AA 15 l.23)', () => {
    const entrees = competencesDeCarriere(firstLevel('chevalier-du-soleil-flamboyant'), { characteristics: {}, talents: [] } as unknown as Combatant, undefined, cat);
    expect(entrees.find((e) => e.designee?.id === 'savoir' && e.designee.spec === 'guerre')?.ref).toEqual({ id: 'savoir', spec: 'guerre' });
    expect(entrees.some((e) => e.ref.choix != null && e.ref.id === 'savoir')).toBe(false);
  });
});

describe('deux jokers de même id non désignés : chacun prend le premier LIBRE (LDB 06 l.219, l.168)', () => {
  it('Niveau 1 : deux jokers Corps à corps prennent deux spécialisations distinctes, hors Bagarre', () => {
    const origine = [...careerLevels];
    const glad = origine.find((l) => l.id === 'gladiateur-1')!;
    const fixture = { ...glad, skills: glad.skills.map((r, i) => (i === 1 ? { id: 'corps-a-corps', choix: true as const } : r)) };
    const cat = catalogueDeTest({ ...livre, 'careerLevels.json': origine.map((l) => (l === glad ? fixture : l)) });
    const h = createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'gladiateur', label: 'g', seed: 1, speciesSkillAdvances: { plus5: [], plus3: [] } }, cat);
    const cac = h.skills.filter((s) => s.id === 'corps-a-corps').map((s) => s.spec);
    expect(cac).toHaveLength(3);
    expect(new Set(cac).size).toBe(3);
    expect(cac).toContain('bagarre');
  });

  it('liste d\'espèce : deux jokers Métier retenus prennent deux spécialisations distinctes, hors Cuisinier', () => {
    const origine = [...species];
    const pp = origine.find((s) => s.id === 'halflings-piedpaille')!;
    const fixture = { ...pp, skills: [{ id: 'metier', choix: true as const }, { id: 'metier', choix: true as const }, ...pp.skills] };
    const cat = catalogueDeTest({ ...livre, 'species.json': origine.map((s) => (s === pp ? fixture : s)) });
    const defauts = speciesSkillDefaults(fixture, undefined, undefined, cat);
    expect(defauts.plus5[0].spec).not.toBe(defauts.plus5[1].spec);
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'halflings-piedpaille', careerId: 'gladiateur', label: 'h', seed: 1, speciesSkillAdvances: { plus5: [{ id: 'metier' }, { id: 'metier' }, { id: 'metier', spec: 'cuisinier' }], plus3: [] } }, cat);
    const metiers = h.skills.filter((s) => s.id === 'metier').map((s) => s.spec);
    expect(new Set(metiers).size).toBe(3);
  });
});

describe('répartition par défaut des 40 Augmentations de carrière (LDB 06 l.219 ; AA 10 l.30)', () => {
  it('archer (dix Compétences) : createHero et le créateur lisent la même répartition, 8 Compétences, 40 Augmentations', () => {
    const entrees = competencesDeCarriere(firstLevel('archer'), { characteristics: {}, talents: [] } as unknown as Combatant, undefined, cat);
    expect(entrees).toHaveLength(10);
    const r = repartitionDeCarriere(entrees, valeursDeLaCreation(cat)['4e'].competencesDeCarriere, cat);
    expect(Object.values(r)).toEqual([5, 5, 5, 5, 5, 5, 5, 5]);
    const h = createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'archer', label: 'a', seed: 1, speciesSkillAdvances: { plus5: [], plus3: [] } }, cat);
    expect(h.skills.reduce((a, s) => a + s.advances, 0)).toBe(40);
    expect(h.skills.filter((s) => s.advances > 0)).toHaveLength(8);
  });
});

describe('createHero — les Possessions du premier Échelon, argent, valeur et mentions comprises (LDB 06 l.256)', () => {
  const heros = (careerId: string, speciesId = REIK, seed = 4) => createHero({ idNeuf: idsDeTest, speciesId, careerId, label: 'T', seed }, cat);
  const bourse = (h: Combatant) => h.items!.filter((i) => i.trappingId === 'bourse');

  it('le Marchand porte dans sa Bourse les 3d10 pistoles d’argent de son Échelon (LDB 08 l.421)', () => {
    for (const seed of [1, 2, 3]) {
      const sacs = bourse(heros('marchand', REIK, seed));
      const pistoles = toBrass(sacs[0].money!) / 12;
      expect([sacs.length, Number.isInteger(pistoles) && pistoles >= 3 && pistoles <= 30], String(pistoles)).toEqual([1, true]);
    }
  });

  it('le Noble porte des bijoux valant 3d10 couronnes d’or, au prix tiré (LDB 08 l.985)', () => {
    const bijoux = heros('noble').items!.filter((i) => i.trappingId === 'bijoux');
    expect(bijoux).toHaveLength(1);
    const p = bijoux[0].valeurDeMarche!;
    expect([p.silver, p.brass, p.gold >= 3 && p.gold <= 30], String(p.gold)).toEqual([0, 0, true]);
  });

  it('le Tueur porte la mention « Honte », sous sa nature (LDB 08 l.1510)', () => {
    expect(heros('tueur', 'nains').mentions).toEqual([{ nature: 'intangible', label: 'Honte', nombre: 1 }]);
  });

  it('un héros sans mention n’a pas de champ `mentions`', () => {
    expect('mentions' in heros('soldat')).toBe(false);
  });
});

describe('createHero — recrue de Niveau N : chaque Niveau en dessous achevé par achats (LDB 07 l.124, l.137)', () => {
  const recrue = (careerLevel: number) => createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'chasseur', label: 'Recrue', seed: 11, careerLevel }, cat);
  const levels = levelsForCareer('chasseur', cat);
  const acheve = (h: Combatant, n: number) => isCareerLevelComplete(h, n, { skillSlots: skillSlots(levels, n, cat), talentSlots: talentSlots(levels, n, cat), careerChars: availableChars(levels, n), designations: designationsFor(h, 'chasseur', cat) }, cat);
  const ctx = (completed: boolean) => ({ completed, sameClass: true, targetLevelExists: true });

  it('Chasseur 2 : Niveau 1 achevé, ses Caractéristiques de carrière à 5 Augmentations, le Niveau 2 à achever', () => {
    const h = recrue(2);
    expect(h.careerLevel).toBe(2);
    expect(acheve(h, 1)).toBe(true);
    expect(acheve(h, 2)).toBe(false);
    expect(availableChars(levels, 1).map((k) => h.charAdvances?.[k])).toEqual(availableChars(levels, 1).map(() => 5));
    expect(validateCareerChange(h, 'chasseur', 3, ctx(acheve(h, 2)))).toEqual({ ok: false, cost: modeleDe(h).passage.cout, reason: { motif: 'levelNotCompleted' } });
  });

  it('Chasseur 3 : Niveaux 1 et 2 achevés, le passage au Niveau 4 attend l\'achèvement du 3', () => {
    const h = recrue(3);
    expect([acheve(h, 2), acheve(h, 3)]).toEqual([true, false]);
    expect(availableChars(levels, 2).every((k) => (h.charAdvances?.[k] ?? 0) >= 10)).toBe(true);
    expect(validateCareerChange(h, 'chasseur', 4, ctx(acheve(h, 3)))).toEqual({ ok: false, cost: modeleDe(h).passage.cout, reason: { motif: 'levelNotCompleted' } });
  });

  it('les Valeurs suivent les Augmentations : chaque Augmentation achetée ajoute +1 (LDB 07 l.47)', () => {
    const n1 = recrue(1);
    const n2 = recrue(2);
    for (const k of availableChars(levels, 1)) expect(n2.characteristics[k] - n1.characteristics[k]).toBe((n2.charAdvances?.[k] ?? 0) - (n1.charAdvances?.[k] ?? 0));
  });

  it.each([['sigmar', 'dague'], ['shallya', undefined]] as const)('bénite de %s, la nonne tient %s ; la dague de sa Classe est à elle (LDB 31 l.39 ; LDB 40 l.25-31)', (spec, tenue) => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'nonne', label: 'Nonne', seed: 11, careerTalent: { id: 'beni', spec } }, cat);
    const enMain = h.loadouts!.flatMap((lo) => [lo.main, lo.secondaire]).map((uid) => h.items!.find((i) => i.uid === uid)?.trappingId).filter(Boolean);
    expect([h.items!.some((i) => i.trappingId === 'dague'), enMain[0], h.weapons.some((w) => w.trappingId === 'dague')]).toEqual([true, tenue, !!tenue]);
  });

  it('les Possessions de Classe et des Niveaux 1 à N, chacune dans la panoplie sans uid orphelin (LDB 06 l.256)', () => {
    const h = recrue(2);
    expect(['fronde', 'arc', 'cape'].every((id) => h.items?.some((i) => i.trappingId === id))).toBe(true);
    const uids = new Set(h.items?.map((i) => i.uid));
    expect((h.loadouts ?? []).flatMap((lo) => [lo.main, lo.secondaire]).filter((u) => u != null && !uids.has(u))).toEqual([]);
  });

  it('un Niveau absent de la carrière est refusé', () => {
    expect(() => recrue(5)).toThrow(/Niveau 5/);
    expect(() => recrue(0)).toThrow(/Niveau 0/);
    expect(() => recrue(-1)).toThrow(/Niveau -1/);
    expect(() => recrue(NaN)).toThrow(/Niveau NaN/);
  });

  it('LDB 06 l.219 ; LDB 07 l.124 : sans choix, le Talent de chaque Niveau est tiré au dé de la création', () => {
    const graines = Array.from({ length: 40 }, (_, i) => i);
    const duNiveau = (seed: number, n: number) => {
      const h = createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'chasseur', label: 'Recrue', seed, careerLevel: 3, espece: sansTirage(REIK) }, cat);
      const offerts = new Set(talentSlots(levels, n, cat).flatMap((s) => s.options.map((o) => o.optionId)));
      return h.talents.filter((t) => offerts.has(t.talentId)).map((t) => t.talentId).sort().join('+');
    };
    for (const n of [1, 2]) expect(new Set(graines.map((g) => duNiveau(g, n))).size, `Niveau ${n}`).toBeGreaterThan(1);
  });
});

describe('createHero — chaque choix du joueur absent est tiré au dé de la création (LDB 06 l.168, l.219)', () => {
  const graines = Array.from({ length: 20 }, (_, i) => i);

  it('les 3 Compétences d\'espèce à +5 et les 3 à +3, six distinctes de la liste, la même pour la même graine', () => {
    const retenues = (seed: number) => {
      const rng = fluxDeCreation(seed, 'competences-espece');
      return speciesSkillDefaults(sp(), (n) => rng.int(0, n - 1), undefined, cat);
    };
    const cle = (seed: number) => [...retenues(seed).plus5, ...retenues(seed).plus3].map((r) => `${r.id}:${r.spec ?? ''}`).join('+');
    for (const g of graines) expect(new Set(cle(g).split('+')).size).toBe(6);
    expect(new Set(graines.map(cle)).size).toBeGreaterThan(1);
    expect(graines.map(cle)).toEqual(graines.map(cle));
  });

  it('la spécialisation d\'une Compétence de carrière « au choix » du Niveau 1', () => {
    const duelliste = levelsForCareer('duelliste', cat);
    const [joker] = skillSlots(duelliste, 1, cat).filter((s) => s.needsChoice && candidatsDuSlot(s, cat).length > 1);
    const designee = (seed: number) => designationsFor(createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'duelliste', label: 'Recrue', seed }, cat), 'duelliste', cat)[joker.key];
    expect(new Set(graines.map(designee)).size).toBeGreaterThan(1);
  });
});

describe('une arme de dotation se tient par la panoplie, elle ne naît pas portée (#4831)', () => {
  const chasseur = () => createHero({ idNeuf: idsDeTest, speciesId: REIK, careerId: 'chasseur', label: 'Chasseur', seed: 7 }, cat);

  it('aucune arme de dotation ne naît « équipée » ; la Fronde n\'est tenue que quand son set est actif', () => {
    const h = chasseur();
    const fronde = h.items!.find((i) => i.trappingId === 'fronde')!;
    expect(h.items!.filter((i) => (i.kind === 'melee' || i.kind === 'distance') && i.equipped)).toEqual([]);
    const set = h.loadouts!.find((lo) => lo.main === fronde.uid)!;
    expect(h.activeLoadoutId).not.toBe(set.id);
    expect(isHeld(h, fronde)).toBe(false);
    loadoutSetActive(h, set.id);
    recomputeLoadout(h, cat);
    expect(isHeld(h, fronde)).toBe(true);
    expect(h.weapons.map((w) => w.uid)).toContain(fronde.uid);
  });
});
