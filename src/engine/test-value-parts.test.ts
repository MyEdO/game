import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { testValue, skillBaseValue, testValueParts } from './skills';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { volatileCharLines } from './characteristics';
import { activeCharTestDRParts, drDesEffets } from './porteeDUnTest';
import { passivePartLine } from './conditions';
import { poserLEtat } from './poseDesEtats';
import { talentPassiveMods } from './talentEffects';
import { etats, qualities, refLabel, skills, spells, talents, trappings, traits } from '../data';
import type { Combatant, CharKey, SkillInstance } from './types';
import { refDeRegle } from './reglesChiffrees';
import { t } from '../i18n';
import { COND } from './etatsNommes';
import { combattantDeTest } from './combattantDeTest.testkit';

/**
 * GARDE DE CLÔTURE du décomposeur de `testValue` (#1153). L'écran n'a le droit d'annoncer une base NUE
 * (`LDB 09 l.17`, la grandeur qui départage à DR égal — `LDB 12 l.160`) que si TOUT l'écart avec la
 * valeur de Test se lit en composantes NOMMÉES : sinon on troque une divergence numérique contre une
 * chip anonyme « autres », contraire à #1117.
 *
 * INVARIANT vérifié sur une GRILLE : nu, chaque poste SEUL, puis combinaisons —
 *     testValue(c, sujet) === skillBaseValue(c, sujet.skill?.id, sujet.skill?.spec, sujet.characteristic) + Σ testValueParts(…)
 * Un poste AJOUTÉ à `testValue` sans son producteur de parts fait ROUGIR ce test : c'est lui la garde
 * (le décomposeur ne peut pas « oublier » un canal en silence).
 */
const CK: CharKey = 'sociabilite';

function hero(over: Partial<Combatant> = {}): Combatant {
  return combattantDeTest({
    id: 'h', label: 'Cobaye', camp: 'groupe', 
    characteristics: { sociabilite: 40, agilite: 40, dexterite: 40, intelligence: 40 } as Combatant['characteristics'],
    skills: [{ id: 'marchandage', advances: 15 }] as SkillInstance[],
    talents: [], items: [], conditions: [], advantage: elanFixe(0),
    ...over,
  });
}

/** Id STABLE d'un cas — clé des listes d'exception : un renommage du libellé FR ne doit pas dénouer
 *  un arbitrage (le `nom` est de l'affichage de test, l'`id` est le contrat). */
type CasId =
  | 'nu' | 'pure-carac' | 'etat' | 'mutation' | 'qualite-laid' | 'effet-char' | 'port-armure'
  | 'encombrement' | 'outil' | 'trait' | 'sort-skillmods' | 'armure-custom' | 'mutation-perimee'
  | 'sequelle' | 'instance-id-only' | 'etat+mutation' | 'etat+effet' | 'mutation+laid';

/** Un cas de la grille : son id stable, son nom lisible, le cobaye, et le Test visé. */
interface Cas { id: CasId; nom: string; c: Combatant; sujet: SujetDuJet }

/** Le −20 de la mutation « Visage inversé » (`mutations.json`) — lue en DONNÉE, jamais recopiée. */
const visageInverse = () => {
  const m = entreeDe('mutations', 'visage-inverse', catalogueDuProcessus());
  expect(m, 'mutation `visage-inverse` absente du catalogue').toBeTruthy();
  return { id: m!.id, label: m!.label, desc: m!.desc, kind: m!.kind, roll: 1, passive: m!.passive };
};

function withEtat(): Combatant {
  const c = hero();
  poserLEtat(c, COND.empoisonne, 1, catalogueDuProcessus(), { auteur: null });
  return c;
}

function withMutation(): Combatant {
  return hero({ mutations: [visageInverse()] as Combatant['mutations'] });
}

/** Effet actif char-qualifié (Mystracine « −10 Ag/I/Int », LDB 71 l.33) DÉCLARANT sa source : c'est elle
 *  qui donne à la chip son renvoi Codex (`effectRef` → `CATEGORY_BY_SOURCE_KIND`). */
const MYSTRACINE = 'Mystracine';
function withEffetCharQualifie(): Combatant {
  return hero({ activeEffects: [{ label: MYSTRACINE, testMod: -10, testModChar: CK, source: { kind: 'objet', id: 'mystracine' } }] as unknown as Combatant['activeEffects'] });
}

/** Le MÊME effet SANS source déclarée — seul cas structurellement non liable au Codex (cf. test dédié). */
const MALEDICTION = 'Malédiction de malchance';
function withEffetSansSource(): Combatant {
  return hero({ activeEffects: [{ label: MALEDICTION, testMod: -10, testModChar: CK }] as unknown as Combatant['activeEffects'] });
}

function withLaid(): Combatant {
  // Objet ÉQUIPÉ portant la qualité `laid` (`qualities.json` : testMod −10 Sociabilité, LDB 60 l.54).
  return hero({ items: [{ uid: 'i1', trappingId: 'chemise', kind: 'armor', equipped: true, qualities: [{ id: 'laid' }] }] as unknown as Combatant['items'] });
}

function withArmureLourde(): Combatant {
  // Port d'armure (LDB 63 l.12 ; #6986) : pénalité de port −10 en Discrétion portée par la pièce.
  return hero({
    skills: [{ id: 'discretion', advances: 15 }] as SkillInstance[],
    items: [{ uid: 'i2', label: 'Cotte de mailles', trappingId: 'cotte-de-mailles', kind: 'armor', enc: 3, equipped: true, qualities: [], penalitesDePort: [{ skill: { id: 'discretion' }, value: -10 }] }] as Combatant['items'],
  });
}

function withEncombrement(): Combatant {
  // Charge entre la limite et son double : LDB 61 l.38
  return hero({
    skills: [{ id: 'athletisme', advances: 15 }] as SkillInstance[],
    characteristics: { sociabilite: 40, agilite: 40, force: 20, endurance: 20 } as Combatant['characteristics'],
    items: Array.from({ length: 12 }, (_, i) => ({ uid: `enc${i}`, label: 'Lest', trappingId: 'sac-a-dos', kind: 'trapping', enc: 1, qualities: [], equipped: false })) as unknown as Combatant['items'],
  });
}

/** Trait à passif `skillMod` (`traits.json` `dresse-divertir` : +10 Divertissement). */
function withTrait(): Combatant {
  return hero({ skills: [{ id: 'divertissement', advances: 15 }] as SkillInstance[], liveTraits: [{ id: 'dresse-divertir' }] as Combatant['liveTraits'] });
}

/**
 * Instance ID-ONLY d'une SAUVEGARDE PÉRIMÉE : un `TalentInstance` ne stocke QU'un id (≠ mutation, qui
 * porte l'objet complet) et cet id a disparu du catalogue. ARBITRAGE : l'instance ne PEUT pas stamper
 * un `label` — elle n'en a jamais eu, le nom vivait dans le catalogue qui l'a perdu. Le producteur ne
 * peut donc rien nommer… mais il n'émet rien non plus : `findTalentById` ne rend aucun `passive`, donc
 * AUCUNE composante n'atteint le jet. Le trou est refermé par l'ABSENCE, pas par un nom inventé.
 */
function withTalentPerime(): Combatant {
  return hero({ talents: [{ talentId: 'talent-disparu-du-catalogue', times: 1 }] as Combatant['talents'] });
}

/** SÉQUELLE de traumatisme à `skillMod` (LDB 18) : le Combattant porte l'objet `Trauma`, donc son
 *  `label` — les séquelles ne sont pas une catégorie du Codex, d'où l'absence de lien. */
const SEQUELLE = 'Fracture à la mâchoire';
function withSequelle(): Combatant {
  return hero({ traumas: [{ label: SEQUELLE, ops: [{ op: 'skillMod', skill: { id: 'marchandage' }, mod: -10 }] }] as unknown as Combatant['traumas'] });
}

/** Premier TALENT du catalogue portant un passif — pris à la donnée, jamais forgé. AUCUN talent ne porte
 *  aujourd'hui de `skillMod`/`testMod` (leurs passifs sont `charMod`/`grantCareerSkill`/`attrMod`/…), donc
 *  ce canal ne peut pas être exercé de bout en bout par `testValueParts` : il est gardé À SON PRODUCTEUR
 *  (`talentPassiveMods` stampe `src`), ce qui mord aussi le jour où un talent recevra un `skillMod`. */
const TALENT_PASSIF = talents.find((t) => (t.passive ?? []).length > 0)!;

/** `ActiveEffect.passive` d'un SORT — le canal qui s'annonçait « Séquelle » (mutilation permanente).
 *  Le sort est pris au CATALOGUE (jamais un id forgé) : son lien Codex doit résoudre. */
const SORT = spells[0];

function withSortSkillMod(): Combatant {
  return hero({
    skills: [{ id: 'marchandage', advances: 15 }] as SkillInstance[],
    activeEffects: [{ label: SORT.label, passive: [{ op: 'skillMod', skill: { id: 'marchandage' }, mod: -20 }], source: { kind: 'sort', id: SORT.id } }] as unknown as Combatant['activeEffects'],
  });
}

/** Pièce d'armure CUSTOM (forgée à la main, SANS `trappingId`) : hors catalogue, donc sans fiche. */
const HARNOIS = 'Harnois du forgeron';
function withArmureCustom(): Combatant {
  return hero({
    skills: [{ id: 'discretion', advances: 15 }] as SkillInstance[],
    items: [{ uid: 'i3', label: HARNOIS, kind: 'armor', equipped: true, qualities: [], penalitesDePort: [{ skill: { id: 'discretion' }, value: -10 }] }] as unknown as Combatant['items'],
  });
}

/** Mutation d'une SAUVEGARDE PÉRIMÉE (l'entrée a disparu du catalogue depuis) : le Combattant en porte
 *  l'objet COMPLET, donc son nom tient ; seul le lien Codex manque. */
const MUTATION_PERIMEE = { id: 'trogne-de-goret', label: 'Trogne de goret' };
function withMutationPerimee(): Combatant {
  return hero({ mutations: [{ ...MUTATION_PERIMEE, desc: '', kind: 'physique', roll: 1, passive: [{ op: 'testMod', amount: -15, characteristic: CK }] }] as unknown as Combatant['mutations'] });
}

/**
 * EXCEPTIONS DÉCLARÉES au RENVOI Codex — la liste vit ICI, pas dans un commentaire. Le NOM, lui, n'a
 * AUCUNE exception : l'entité attachée le porte toujours (`Combatant.mutations` stocke l'objet complet,
 * `ItemInstance` son `label`, `Trauma` le sien), donc `passivePartLine` le lit sous la main. Seul le
 * LIEN peut manquer, pour DEUX raisons mesurées :
 *  - l'émetteur n'a rien à pointer : effet actif sans `source` ni `sourceSpellId`, séquelle (les
 *    traumatismes ne sont pas une catégorie du Codex) ;
 *  - l'id ne RÉSOUT plus : absent du catalogue — on n'offre alors pas une chip morte.
 * Retirer une entrée d'ici la remet sous l'exigence générale ; en ajouter une est un ARBITRAGE à énoncer.
 */
const SANS_REF_DECLARE = new Set<CasId>(['armure-custom', 'mutation-perimee', 'sequelle']);

/** Replis de FAMILLE : jamais un nom d'octroyeur (`passivePartLine` n'en produit aucun ; cette liste
 *  interdit qu'on en réintroduise un). */
const FAMILLES = ['Passif', 'Séquelle', t('cond.natureEtat'), 'Symptôme', t('cond.natureAura'), 'Maladie', 'intrinseque', 'magique'];

/** Ids RÉELS d'une catégorie du Codex — contrat POSITIF : un libellé qui est l'un de ces ids est un id
 *  BRUT échappé du résolveur. Remplace l'heuristique de forme (« contient un tiret »), aveugle sur les
 *  ids d'un seul mot (mesure : 85/130 traits, 80/187 talents, 15/20 États, 106/576 sorts). */
const IDS_PAR_CATEGORIE: Record<string, string[]> = {
  traits: traits.map((x) => x.id),
  talents: talents.map((x) => x.id),
  spells: spells.map((x) => x.id),
  etats: etats.map((x) => x.id),
  qualities: qualities.map((x) => x.id),
  trappings: trappings.map((x) => x.id),
  skills: skills.map((x) => x.id),
};

const GRILLE: Cas[] = [
  { id: 'nu', nom: 'nu (aucun modificateur)', c: hero(), sujet: { skill: { id: 'marchandage' } } },
  { id: 'pure-carac', nom: 'Test de PURE Caractéristique', c: hero(), sujet: { characteristic: CK } },
  { id: 'etat', nom: 'État (Empoisonné −10)', c: withEtat(), sujet: { skill: { id: 'marchandage' } } },
  { id: 'mutation', nom: 'mutation char-qualifiée (Visage inversé −20)', c: withMutation(), sujet: { skill: { id: 'marchandage' } } },
  { id: 'qualite-laid', nom: 'qualité d’objet (Laid −10)', c: withLaid(), sujet: { skill: { id: 'marchandage' } } },
  { id: 'effet-char', nom: 'effet actif char-qualifié (−10 Soc)', c: withEffetCharQualifie(), sujet: { skill: { id: 'marchandage' } } },
  { id: 'port-armure', nom: 'port d’armure skill-qualifié (−10 Discrétion)', c: withArmureLourde(), sujet: { skill: { id: 'discretion' } } },
  { id: 'encombrement', nom: 'Encombrement (Agilité)', c: withEncombrement(), sujet: { skill: { id: 'athletisme' } } },
  { id: 'outil', nom: 'outil manquant (Crochetage sans crochets)', c: hero({ skills: [{ id: 'crochetage', advances: 15 }] as SkillInstance[] }), sujet: { skill: { id: 'crochetage' } } },
  // Les canaux que la garde de la passe 3 ne voyait pas (sondes du juge).
  { id: 'trait', nom: 'TRAIT à passif skillMod (Dressé pour divertir)', c: withTrait(), sujet: { skill: { id: 'divertissement' } } },
  { id: 'sort-skillmods', nom: 'SORT à `skillMod` passif (effet actif temporaire)', c: withSortSkillMod(), sujet: { skill: { id: 'marchandage' } } },
  { id: 'armure-custom', nom: 'pièce d’armure CUSTOM (hors catalogue)', c: withArmureCustom(), sujet: { skill: { id: 'discretion' } } },
  { id: 'mutation-perimee', nom: 'mutation d’une sauvegarde périmée', c: withMutationPerimee(), sujet: { skill: { id: 'marchandage' } } },
  { id: 'sequelle', nom: 'SÉQUELLE (traumatisme à skillMod)', c: withSequelle(), sujet: { skill: { id: 'marchandage' } } },
  { id: 'instance-id-only', nom: 'instance ID-ONLY d’une sauvegarde périmée', c: withTalentPerime(), sujet: { skill: { id: 'marchandage' } } },
  // COMBINAISONS — les postes doivent s'additionner sans trou ni double-compte.
  { id: 'etat+mutation', nom: 'État + mutation', c: (() => { const c = withMutation(); poserLEtat(c, COND.empoisonne, 1, catalogueDuProcessus(), { auteur: null }); return c; })(), sujet: { skill: { id: 'marchandage' } } },
  { id: 'etat+effet', nom: 'État + effet char-qualifié', c: (() => { const c = withEffetCharQualifie(); poserLEtat(c, COND.empoisonne, 1, catalogueDuProcessus(), { auteur: null }); return c; })(), sujet: { skill: { id: 'marchandage' } } },
  { id: 'mutation+laid', nom: 'mutation + qualité Laid', c: hero({ mutations: [visageInverse()] as Combatant['mutations'], items: withLaid().items }), sujet: { skill: { id: 'marchandage' } } },
];

describe('#1153 — `testValueParts` décompose EXHAUSTIVEMENT `testValue` (socle d’affichage)', () => {
  it.each(GRILLE)('invariant : base NUE + Σ parts = valeur de Test — $nom', ({ c, sujet }) => {
    const nue = skillBaseValue(c, sujet);
    const parts = testValueParts(c, sujet);
    const somme = parts.reduce((s, p) => s + p.value, 0);
    expect(nue + somme, `résidu NON nommé de ${testValue(c, sujet) - nue - somme} — un poste de \`testValue\` échappe au décomposeur`)
      .toBe(testValue(c, sujet));
  });

  it.each(GRILLE)('chaque part est NOMMÉE : ni vide, ni id brut, ni repli de FAMILLE — $nom', ({ c, sujet }) => {
    for (const p of testValueParts(c, sujet)) {
      expect(p.label.length, `part sans libellé : ${JSON.stringify(p)}`).toBeGreaterThan(0);
      // Id BRUT : le libellé APPARTIENT au jeu d'ids d'une catégorie (contrat positif, pas une forme).
      for (const [cat, ids] of Object.entries(IDS_PAR_CATEGORIE)) {
        expect(ids, `libellé = id brut de \`${cat}\` : « ${p.label} » — le résolveur n'a pas trouvé le nom`).not.toContain(p.label);
      }
      expect(FAMILLES, `libellé de FAMILLE au lieu du nom de l'octroyeur : « ${p.label} » — poser le \`src\`/\`label\` à l'ÉMISSION`).not.toContain(p.label);
      expect(p.value, 'part de valeur nulle : elle ne devrait pas être rendue').not.toBe(0);
    }
  });

  /**
   * Les 3 cas que la recette avait mesurés KO (résidu « autres » à l'écran) — ils sont ici NOMMÉS.
   * Les magnitudes viennent de la DONNÉE (`mutations.json` −20, `etats.json` −10) : le test lit le
   * catalogue plutôt que de recopier un nombre qui pourrait dériver.
   */
  it('les composantes portent le NOM de leur émetteur, pas celui de leur famille', () => {
    const mutLabel = entreeDe('mutations', 'visage-inverse', catalogueDuProcessus())!.label;
    expect(testValueParts(withMutation(), { skill: { id: 'marchandage' } }).map((p) => p.label)).toEqual([mutLabel]);
    const empoisonne = refLabel('etats', { id: 'empoisonne' });
    expect(testValueParts(withEtat(), { skill: { id: 'marchandage' } }).map((p) => p.label)).toEqual([empoisonne]);
    expect(testValueParts(withEffetCharQualifie(), { skill: { id: 'marchandage' } }).map((p) => p.label)).toEqual([MYSTRACINE]);
    expect(testValueParts(withLaid(), { skill: { id: 'marchandage' } }).map((p) => p.label)).toEqual([refLabel('qualities', { id: 'laid' })]);
    // Cumul : les deux composantes coexistent, chacune à son nom (aucune fusion anonyme).
    const cumul = (() => { const c = withMutation(); poserLEtat(c, COND.empoisonne, 1, catalogueDuProcessus(), { auteur: null }); return c; })();
    expect(testValueParts(cumul, { skill: { id: 'marchandage' } }).map((p) => p.label)).toEqual(expect.arrayContaining([empoisonne, mutLabel]));
    expect(testValueParts(cumul, { skill: { id: 'marchandage' } })).toHaveLength(2);
  });

  /** SONDES DU JUGE (passe 3) promues en tests : les 3 canaux qui rendaient une chip anonyme/fausse. */
  it('(A) TRAIT : la composante porte le nom du trait, pas « Passif »', () => {
    const parts = testValueParts(withTrait(), { skill: { id: 'divertissement' } });
    expect(parts).toEqual([{ label: refLabel('traits', { id: 'dresse-divertir' }), value: 10, famille: 'jet', ref: { category: 'traits', id: 'dresse-divertir' } }]);
  });

  /** Canal TALENT : gardé À SA SOURCE (aucun talent ne porte encore de `skillMod`, cf. `TALENT_PASSIF`).
   *  Le `src` stampé à l'émission est ce qui NOMMERA la chip le jour où l'un en portera un. */
  it('(A bis) TALENT : `talentPassiveMods` stampe le talent émetteur (garde au PRODUCTEUR)', () => {
    const c = hero({ talents: [{ talentId: TALENT_PASSIF.id, times: 1 }] as Combatant['talents'] });
    const mods = talentPassiveMods(c);
    expect(mods.length).toBeGreaterThan(0);
    for (const m of mods) expect(m.src).toEqual({ category: 'talents', id: TALENT_PASSIF.id });
    // …et ce `src` produit bien le NOM du talent, pas un repli de famille.
    expect(passivePartLine(mods[0], -1).label).toBe(refLabel('talents', { id: TALENT_PASSIF.id }));
  });

  it('(B) SORT : la composante porte le nom du SORT — jamais « Séquelle » (un sort n’est pas une mutilation)', () => {
    const [part, ...reste] = testValueParts(withSortSkillMod(), { skill: { id: 'marchandage' } });
    expect(reste).toEqual([]);
    expect(part.label).toBe(SORT.label);
    expect(part.ref).toEqual({ category: 'spells', id: SORT.id }); // lien Codex VERS LE SORT
    expect(part.value).toBe(-20);
  });

  it('(C) armure CUSTOM : NOMMÉE par le label que l’objet PORTE, lien absent (exception déclarée)', () => {
    const [part, ...reste] = testValueParts(withArmureCustom(), { skill: { id: 'discretion' } });
    expect(reste).toEqual([]);
    expect(part.label).toBe(HARNOIS); // ni « Passif », ni un id brut
    expect(part.ref).toBeUndefined(); // aucune fiche à ouvrir : la pièce n'est pas au catalogue
  });

  it('(C bis) mutation d’une sauvegarde périmée : le NOM tient (objet complet), seul le LIEN manque', () => {
    const [part, ...reste] = testValueParts(withMutationPerimee(), { skill: { id: 'marchandage' } });
    expect(reste).toEqual([]);
    expect(part.label).toBe(MUTATION_PERIMEE.label); // le Combattant porte l'objet COMPLET, pas une référence
    expect(part.ref).toBeUndefined(); // l'entrée a disparu du catalogue : pas de chip morte
  });

  it('(C ter) SÉQUELLE : NOMMÉE par le traumatisme porté (hors catégorie Codex, donc sans lien)', () => {
    const [part, ...reste] = testValueParts(withSequelle(), { skill: { id: 'marchandage' } });
    expect(reste).toEqual([]);
    expect(part.label).toBe(SEQUELLE);
    expect(part.ref).toBeUndefined();
  });

  /**
   * SONDE D1 — un MÊME octroyeur porte le MÊME nom sur TOUS les canaux. La séquelle est prise au
   * CATALOGUE de critiques ; elle pèse à la fois par `charMod` (→ modale d'ATTAQUE, `volatileCharLines`)
   * et par `skillMod` (→ `testValueParts`). Les deux doivent dire « Fracture », pas « Séquelle ».
   */
  it('D1 — un même octroyeur porte le MÊME nom sur les canaux charMod ET skillMod', () => {
    const fracture = { label: 'Fracture', ops: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: -30 }, { op: 'skillMod', skill: { id: 'marchandage' }, mod: -30 }] };
    const c = hero({ traumas: [fracture] as unknown as Combatant['traumas'] });
    const canalCharMod = volatileCharLines(c, 'capacite-de-combat').map((l) => l.label);
    const canalSkillMod = testValueParts(c, { skill: { id: 'marchandage' } }).map((p) => p.label);
    expect(canalCharMod).toEqual([fracture.label]);
    expect(canalSkillMod).toEqual([fracture.label]);
    expect(canalCharMod).toEqual(canalSkillMod); // MÊME octroyeur ⇒ MÊME nom, quel que soit le canal
  });

  it('D1 bis — la Faim renvoie à sa règle (LDB 18 l.340)', () => {
    const affame = hero({ characteristics: { force: 40 } as Combatant['characteristics'], hunger: { days: 3, tests: 0, failures: 2 } } as Partial<Combatant>);
    expect(volatileCharLines(affame, 'force').map((l) => [l.label, l.ref])).toEqual([[refLabel('regles', refDeRegle('faim-et-soif')), refDeRegle('faim-et-soif')]]);
  });

  /** Le NOM n'a AUCUNE exception : c'est l'entité attachée qui le porte, elle l'a toujours. */
  it('aucun nom ne peut manquer : toute part de la grille porte un libellé non vide', () => {
    for (const cas of GRILLE) {
      for (const p of testValueParts(cas.c, cas.sujet)) {
        expect(p.label.trim(), `nom VIDE (${cas.nom}) — l'émetteur n'a fourni ni \`label\` ni \`src\``).not.toBe('');
      }
    }
  });

  it('chaque part porte son renvoi Codex — sauf les exceptions DÉCLARÉES ci-dessous', () => {
    for (const cas of GRILLE) {
      for (const p of testValueParts(cas.c, cas.sujet)) {
        if (SANS_REF_DECLARE.has(cas.id)) { expect(p.ref, `exception périmée (${cas.nom}) : la part « ${p.label} » a désormais un renvoi — la retirer de SANS_REF_DECLARE`).toBeUndefined(); continue; }
        expect(p.ref, `part sans renvoi Codex (${cas.nom}) : ${p.label} — poser le \`src\` à l'ÉMISSION, ou déclarer l'exception`).toBeTruthy();
      }
    }
  });

  /**
   * SEULE exception STRUCTURELLE au renvoi Codex, énoncée plutôt que subie : un `ActiveEffect` qui ne
   * DÉCLARE pas sa source (`ActiveEffect.source`/`sourceSpellId` absents — le déclencheur ne l'a pas
   * propagée) n'a aucune identité d'entité à pointer. La composante reste NOMMÉE par le `label` que
   * l'effet porte : elle ne retombe JAMAIS dans « autres ». Poser la source à l'émission suffit à lui
   * rendre son lien (cas `withEffetCharQualifie` ci-dessus).
   */
  it('exception DÉCLARÉE : un effet actif sans source reste NOMMÉ, mais sans renvoi Codex', () => {
    const [part, ...reste] = testValueParts(withEffetSansSource(), { skill: { id: 'marchandage' } });
    expect(reste).toEqual([]);
    expect(part.label).toBe(MALEDICTION); // nommé par l'effet lui-même
    expect(part.ref).toBeUndefined(); // …mais aucune entité à ouvrir : la source n'a pas été propagée
    expect(part.value).toBe(-10);
  });

  /** Le cas de recette : Compétence 55, Empoisonné + mutation → cible 25, écart ENTIÈREMENT nommé. */
  it('cas de recette : aucun résidu « autres » ne subsiste, même postes cumulés', () => {
    const c = withMutation();
    poserLEtat(c, COND.empoisonne, 1, catalogueDuProcessus(), { auteur: null });
    expect(skillBaseValue(c, { skill: { id: 'marchandage' } })).toBe(55);
    expect(testValue(c, { skill: { id: 'marchandage' } })).toBe(25); // 55 − 10 (État) − 20 (mutation)
    const parts = testValueParts(c, { skill: { id: 'marchandage' } });
    expect(parts.reduce((s, p) => s + p.value, 0)).toBe(-30); // l'écart ENTIER est nommé
    expect(55 + (-30)).toBe(testValue(c, { skill: { id: 'marchandage' } }));
  });
});

describe('un DR que borne une Caractéristique (TOS 28 l.198 ; CRB 024 l.58-75)', () => {
  const cat = catalogueDuProcessus();
  const gene = (borne: Partial<NonNullable<Combatant['activeEffects']>[number]>): Combatant =>
    hero({ activeEffects: [{ label: 'Gêne', bonus: 0, duration: { scale: 'rounds', left: 3 }, testModDR: -4, ...borne }] });
  it('pèse sur chaque Test de cette Caractéristique, et sur lui seul, une fois', () => {
    const c = gene({ testModChar: 'force-mentale' });
    expect(drDesEffets(c, { skill: { id: 'calme' } }, cat).map((l) => l.dr)).toEqual([-4]);
    expect(drDesEffets(c, { characteristic: 'force-mentale' }, cat).map((l) => l.dr)).toEqual([-4]);
    expect(drDesEffets(c, { skill: { id: 'charme' } }, cat)).toEqual([]);
    expect(activeCharTestDRParts(c, 'force-mentale', {}, cat)).toEqual([]);
  });
  it('borné au déplacement ou à une main, ne pèse que là', () => {
    const enMarche = gene({ testModChar: 'agilite', testModMovementOnly: true });
    expect([drDesEffets(enMarche, { skill: { id: 'esquive' }, movement: true }, cat).length, drDesEffets(enMarche, { characteristic: 'agilite' }, cat).length]).toEqual([1, 0]);
    const duBras = gene({ testModChar: 'capacite-de-combat', testModHand: 'main' });
    expect(drDesEffets(duBras, { characteristic: 'capacite-de-combat' }, cat)).toEqual([]);
    expect(activeCharTestDRParts(duBras, 'capacite-de-combat', { weaponHand: 'main' }, cat).map((l) => l.dr)).toEqual([-4]);
  });
});
