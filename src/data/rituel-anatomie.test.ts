/**
 * CÂBLAGE de l'ANATOMIE D'UN RITUEL (`VDM 02 l.377-393`) — de la donnée committée jusqu'à la fiche.
 *
 * Un Rituel EST un Sort (`VDM 02 l.363`) : il vit dans `spells.json` et se résout comme un Sort
 * (`l.379`). Ce qu'il imprime EN PLUS, ce sont les rubriques de `SpellData.ritual`. Un champ n'est
 * admis au schéma qu'avec un CONSOMMATEUR : la fiche Codex des Sorts (`noyau/codex/categories/magie.ts`,
 * prouvée par `src/noyau/codex/codex-rituel-rubriques.test.ts`) pour les rubriques de prose,
 * `eligibleTalent` (`engine/grimoire.ts`) pour la LISTE de Domaines de la rubrique **Type** (`l.381`).
 * Ce test part de la donnée réelle et assène le résultat sur ce consommateur : débrancher
 * `arcaneDomainsOf` le rend rouge.
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { spells, domains } from './index';
import { schema as spellsSchema } from './schemas/defs/magie/spells';
import { versDisque } from './schemas/grammaire/prose';
import { arcaneDomainsOf, eligibleTalent, learnableSpells, rituelJouable, spellCost } from '../engine/grimoire';
import rawManifest from './raw.manifest.json';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

const RITUELS = spells.filter((s) => s.isRitual);

/** Lanceur témoin : un Talent Magie des Arcanes sur `domainId`, plus les Talents supplémentaires
 *  fournis (Magie du Chaos pour la clause `chaosMagic` d'une valeur réduite). */
const sorcierDe = (domainId: string, plus: { talentId: string; spec?: string; times?: number }[] = []): Combatant =>
  (blessuresSurLeProfil({
    id: 'w', label: 'Sorcier', kind: 'heros', size: 'moyenne', advantage: elanFixe(0),
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 40, sociabilite: 30 },
    conditions: [], traits: [], groups: [], weapons: [], movement: 4, wounds: blessuresDeBase(12),
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [{ id: 'langue', spec: 'magick', advances: 30 }],
    talents: [{ talentId: 'magie-des-arcanes', spec: domainId, times: 1 }, ...plus],
    spells: [],
  })) as unknown as Combatant;
const rituel = (id: string) => spells.find((s) => s.id === id)!;

describe('donnée — les Rituels de VDM portent leur anatomie', () => {
  it('les Rituels curés valident le schéma et portent les rubriques imprimées', () => {
    expect(RITUELS.length).toBeGreaterThan(0);
    expect(parserSousCatalogue(spellsSchema, versDisque(spells), catalogueDuProcessus()).success).toBe(true);
    for (const r of RITUELS) {
      expect(r.ritual, r.id).toBeTruthy();
      expect(r.ritual!.type.length, r.id).toBeGreaterThan(0);
      expect(r.ritual!.xp, r.id).toBeGreaterThanOrEqual(0); // 0 : LSS 55 l.33
      for (const k of r.descRef ? [] : (['components', 'conditions', 'sacrifices', 'consequences'] as const)) {
        expect(r.ritual![k]?.length, `${r.id}.${k}`).toBeGreaterThan(0);
      }
      // Rubrique NI (`l.379`) : un nombre, ou son texte imprimé quand elle porte une formule sur la cible.
      expect(r.cn != null || !!r.ritual!.cnFrom, r.id).toBe(true);
    }
  });

  it('`ritual` est STRICT : une rubrique inventée est refusée', () => {
    const base = versDisque(rituel('art-de-la-malediction'));
    expect(parserSousCatalogue(spellsSchema, [base], catalogueDuProcessus()).success).toBe(true);
    const inconnue = { ...base, ritual: { ...base.ritual, sacrificeOps: [] } };
    expect(parserSousCatalogue(spellsSchema, [inconnue], catalogueDuProcessus()).success).toBe(false);
  });
});

describe('Rituel jouable : ses effets et ses conséquences déclarés', () => {
  it('les Rituels de pierres gardiennes et de pierre de pouvoir, « Créer un familier », « Créer un Fabriqué », « Matérialiser le marais-vivant », « Imprégner un bâton », les trois élémentaires incarnés, « Lier un esprit », « Lien spirituel », « Les Faux croisées » et « Éveiller l’idole » ; les autres sont nommés au manifeste', () => {
    expect(RITUELS.filter(rituelJouable).map((r) => r.id).sort()).toEqual(['corrompre-une-pierre-gardienne', 'creer-un-fabrique', 'creer-un-familier', 'creer-une-pierre-de-pouvoir', 'creer-une-propriete-de-pierre-gardienne', 'eveiller-l-idole', 'graver-une-pierre-d-ogham', 'impregner-un-baton', 'invocation-de-jack-des-cendres', 'invocation-de-l-elementaire-incarne-de-la-mort', 'invocation-du-predateur-sanglant', 'les-faux-croisees', 'lien-spirituel', 'lier-un-esprit-a-une-pierre-de-pouvoir', 'materialiser-le-marais-vivant']);
    const dette = rawManifest.find((e) => e.id === '4e/magie#rituels-liste-vdm')?.bloque ?? '';
    const plat = (texte: string) => texte.replace(/’/g, "'");
    expect(RITUELS.filter((r) => !rituelJouable(r) && !plat(dette).includes(plat(r.label))).map((r) => r.id)).toEqual([]);
  });
});

describe('NI — la nature Rituel mord sur les modificateurs de la donnée committée', () => {
  it('aucun Rituel curé n’est routé en Test de Prière (la `famille` seule en décide)', async () => {
    const { castInfo } = await import('../engine/magic');
    for (const r of RITUELS) expect(castInfo(r).skill.id, r.id).toBe('langue');
  });

  it('le grimoire quadruple le NI d’un Rituel là où il double celui d’un Sort', async () => {
    const { castingNumberOf } = await import('../engine/magic');
    const { politiqueDIncantation } = await import('../engine/politiqueDIncantation');
    const auGrimoire = politiqueDIncantation('niDuGrimoire', catalogueDuProcessus());
    const r = spells.find((s) => s.id === 'creer-une-pierre-de-pouvoir')!;
    expect(castingNumberOf(r, {}, auGrimoire)).toBe(r.cn! * 4);
    expect(castingNumberOf({ ...r, isRitual: false }, {}, auGrimoire)).toBe(r.cn! * 2);
  });
});

/**
 * Rubrique **Type** (`VDM 02 l.381`) : « Un lanceur de sorts qui ne pratique pas l'un des Domaines
 * listés ne peut pas y prendre part. » La restriction est une LISTE — un Rituel ouvert à cinq
 * Domaines reste interdit au sixième.
 */
describe('Type — la LISTE de Domaines admis gouverne qui peut y prendre part', () => {
  it('les Huit Vents sont DÉRIVÉS de `domains.json`, jamais recopiés à la main', () => {
    const vents = domains.filter((d) => d.ventDeMagie && !d.plafondDeFocalisation && d.id !== 'dhar').map((d) => d.id).sort();
    expect(vents.length).toBe(8);
    for (const id of ['creer-une-pierre-de-pouvoir', 'impregner-un-baton', 'lier-un-esprit-a-une-pierre-de-pouvoir']) {
      expect([...rituel(id).ritual!.domains!].sort(), id).toEqual(vents);
    }
  });

  it('« plusieurs Domaines » n’est JAMAIS représenté par « aucun »', () => {
    // Aucun Rituel ne se dispense de dire ses Domaines : la rubrique est TOUJOURS exécutable.
    expect(RITUELS.filter((r) => r.ritual!.domains == null).map((r) => r.id)).toEqual([]);
    expect(arcaneDomainsOf(rituel('materialiser-le-marais-vivant'))).toEqual(['mort', 'vie', 'ombres', 'magie-naturelle', 'sorcellerie']);
    expect(arcaneDomainsOf(rituel('lever-une-malediction'))).toBeNull(); // « N'importe quel Domaine »
  });

  it('le Talent d’un Domaine HORS liste ne rend pas le Rituel apprenable', () => {
    const marais = rituel('materialiser-le-marais-vivant');
    expect(eligibleTalent(sorcierDe('mort'), marais)).toBeTruthy();
    expect(eligibleTalent(sorcierDe('sorcellerie'), marais)).toBeTruthy();
    expect(eligibleTalent(sorcierDe('feu'), marais)).toBeFalsy();
    const pierre = rituel('creer-une-pierre-de-pouvoir'); // Huit Vents
    expect(eligibleTalent(sorcierDe('feu'), pierre)).toBeTruthy();
    expect(eligibleTalent(sorcierDe('necromancie'), pierre)).toBeFalsy();
    const ouvert = rituel('lever-une-malediction');
    expect(eligibleTalent(sorcierDe('necromancie'), ouvert)).toBeTruthy();
  });

  /**
   * « N'importe quel Domaine sombre » (`VDM 02 l.414`) : la catégorie est celle du chapitre de
   * Magie noire du Livre de base (`LDB 50`, cf. `LDB 47 l.309`) — Démonologie et Nécromancie.
   */
  it('« N’importe quel Domaine sombre » se résout aux deux Domaines du chapitre de Magie noire', () => {
    const pierre = rituel('corrompre-une-pierre-gardienne');
    expect(arcaneDomainsOf(pierre)).toEqual(['demonologie', 'necromancie']);
    expect(eligibleTalent(sorcierDe('necromancie'), pierre)).toBeTruthy();
    expect(eligibleTalent(sorcierDe('demonologie'), pierre)).toBeTruthy();
    expect(eligibleTalent(sorcierDe('vie'), pierre)).toBeFalsy(); // un sorcier de Ghyran
    expect(eligibleTalent(sorcierDe('sorcellerie'), pierre)).toBeFalsy();
    expect(learnableSpells(sorcierDe('vie')).map((x) => x.spell.id)).not.toContain(pierre.id);
    expect(learnableSpells(sorcierDe('necromancie')).map((x) => x.spell.id)).toContain(pierre.id);
  });

  it('un Sort ordinaire garde son unique Domaine (non-régression)', () => {
    const caresse = spells.find((s) => s.id === 'caresse-de-laniph')!; // Domaine de la Mort
    expect(arcaneDomainsOf(caresse)).toEqual(['mort']);
    expect(eligibleTalent(sorcierDe('mort'), caresse)).toBeTruthy();
    expect(eligibleTalent(sorcierDe('feu'), caresse)).toBeFalsy();
  });
});

/**
 * Rubrique **PX d'apprentissage** (`VDM 02 l.383`) : « Un lanceur de sorts peut acquérir un Rituel
 * en dépensant le nombre de PX indiqués. » Le nombre EST celui de la rubrique — pas les bandes de
 * Bonus d'Intelligence des Sorts de Domaine (LDB 10 l.681-687).
 */
describe('PX d’apprentissage — le nombre imprimé gouverne le coût réel', () => {
  it('chaque Rituel apprenable coûte SES PX, jamais la bande d’Arcane', () => {
    const feu = sorcierDe('feu');
    const paye = new Map(learnableSpells(feu).map((x) => [x.spell.id, x.cost]));
    const rituelsOfferts = RITUELS.filter((r) => paye.has(r.id));
    expect(rituelsOfferts.length).toBeGreaterThan(0);
    for (const r of rituelsOfferts) expect(paye.get(r.id), r.id).toBe(r.ritual!.xp);
    // La sonde de réfutation : ces quatre-là valaient 100 PX quand `ritual.xp` n’était qu’un affichage.
    expect(spellCost(feu, rituel('art-de-la-malediction'))).toBe(200);
    expect(spellCost(sorcierDe('necromancie'), rituel('corrompre-une-pierre-gardienne'))).toBe(450);
    expect(spellCost(feu, rituel('invocation-de-jack-des-cendres'))).toBe(500);
    expect(spellCost(feu, rituel('lier-un-esprit-a-une-pierre-de-pouvoir'))).toBe(600);
  });

  it('les Sorts ordinaires gardent leurs bandes (non-régression)', () => {
    const feu = sorcierDe('feu'); // Bonus d’Intelligence 4, aucun Sort connu
    const caresse = spells.find((s) => s.id === 'caresse-de-laniph')!;
    expect(spellCost(sorcierDe('mort'), caresse)).toBe(100);
    const ordinaires = learnableSpells(feu).filter((x) => !x.spell.isRitual);
    expect(ordinaires.length).toBeGreaterThan(0);
    for (const x of ordinaires) expect(x.cost, x.spell.id).toBe(100);
  });

  /**
   * `VDM 02 l.398`/`l.400` : « **NI :** 50 (25) », « **PX d'apprentissage :** 200 (100) », la
   * rubrique **Type** désignant « les lanceurs de sorts qui pratiquent l'un des Domaines suivants :
   * Sorcellerie, Démonologie, Nécromancie ou Chaos ». La clause vise le LANCEUR.
   */
  it('la valeur réduite ne s’ouvre qu’aux Domaines que la rubrique Type désigne', async () => {
    const { castingNumberOf } = await import('../engine/magic');
    const malediction = rituel('art-de-la-malediction');
    for (const d of ['sorcellerie', 'demonologie', 'necromancie']) {
      expect(spellCost(sorcierDe(d), malediction), d).toBe(100);
      expect(castingNumberOf(malediction, {}, [], sorcierDe(d)), d).toBe(25);
    }
    const chaotique = sorcierDe('feu', [{ talentId: 'magie-du-chaos', spec: 'tzeentch', times: 1 }]);
    expect(spellCost(chaotique, malediction)).toBe(100);
    expect(castingNumberOf(malediction, {}, [], chaotique)).toBe(25);
    // Hors clause : la valeur pleine, et un lanceur non fourni laisse le NI imprimé intact.
    expect(spellCost(sorcierDe('vie'), malediction)).toBe(200);
    expect(castingNumberOf(malediction, {}, [], sorcierDe('vie'))).toBe(50);
    expect(castingNumberOf(malediction, {})).toBe(50);
    // Un Rituel sans parenthèse ne bouge pas, quel que soit le lanceur.
    const marais = rituel('materialiser-le-marais-vivant');
    expect(castingNumberOf(marais, {}, [], sorcierDe('sorcellerie'))).toBe(marais.cn);
    expect(spellCost(sorcierDe('sorcellerie'), marais)).toBe(400);
  });
});
