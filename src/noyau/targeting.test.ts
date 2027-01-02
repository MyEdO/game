/**
 * hoverTargeting — source unique du tooltip/réticule de visée. Rejoue les MÊMES
 * prédicats que le clic : ok ⇔ le clic aboutirait ; invalid porte la raison (⛔ LdV / portée).
 */
import { spellAffinity } from '../engine/polariteDesOps';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { hoverTargeting } from './targeting';
import { PORTEE_CHARGE } from './localIntent';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, type LivreDeTest, REGLES_DE_MAGIE, TABLES_DE_SURINCANTATION } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { CORPS_A_CORPS, ETATS_DU_COMBAT, REGLES_DU_COMBAT } from '../engine/armesDeTest.testkit';
import { missileDamage } from '../engine/magic';
import { RANGEES_DE_REGLE } from '../engine/ruleRefs';
import { bonus } from '../engine/characteristics';
import { brancherLeCatalogue, catalogueBranche } from '../engine/policy';
import type { Combatant } from '../engine/types';
import type { Jeu } from './etat';
import type { Scene } from './monde/scene';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { LIVRE_D_AMBIANCE } from './monde/ambianceCatalogue.testkit';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';

type SortDeTest = NonNullable<LivreDeTest['spells.json']>[number];
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const SORT = { type: 'spells', famille: 'arcane', target: null, cn: 0, duration: null, desc: '', source: SOURCE } as const;
const SORTS: SortDeTest[] = [
  { ...SORT, id: 'projectile-du-reticule', label: 'Projectile du témoin', range: { kind: 'distance', value: { charOf: 'force-mentale' }, unite: 'm' }, missile: true, damage: 4 },
  { ...SORT, id: 'barriere-du-reticule', label: 'Barrière du témoin', range: { kind: 'self' }, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'ap', amount: 1 }] } } },
  { ...SORT, id: 'contact-du-reticule', label: 'Contact du témoin', range: { kind: 'touch' }, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' } }] } } },
  { ...SORT, id: 'contrainte-du-reticule', label: 'Contrainte du témoin', range: null, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'empetre' } }] } } },
  { ...SORT, id: 'eclairage-du-reticule', label: 'Éclairage du témoin', range: null, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'narrative', texte: 'Texte de fixture.' }] } } },
  { ...SORT, id: 'poussee-du-reticule', label: 'Poussée du témoin', range: null, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'push', metres: 2 }] } } },
  { ...SORT, id: 'armure-signee-du-reticule', label: 'Armure signée du témoin', range: { kind: 'distance', value: 12, unite: 'm' }, effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'ap', amount: { sum: [{ rule: 'combat-plafond-malus-difficulte' }, -5] } }] } } },
];
const CAT = catalogueDeTest({
  ...LIVRE_D_AMBIANCE,
  'actions.json': [{ id: 'charge', type: 'actions', label: 'Charge du témoin', icon: 'journal/charge', surface: 'action', gate: [], run: 'armerLIntention', intent: PORTEE_CHARGE, coutAction: 'mouvement', rendu: { id: 'charge' }, source: SOURCE }],
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'etats.json': ETATS_DU_COMBAT,
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT,
    { id: 'magie-vdm-incantation', type: 'reglesOptionnelles', label: 'Incantation du test', citation: 'VDM 10 l.5-7', group: 'Magie', kind: 'flag', default: false },
    { id: 'magie-vdm-environnementale', type: 'reglesOptionnelles', label: 'Environnement du test', citation: 'VDM 85 l.16', group: 'Magie', kind: 'flag', default: false },
    { id: 'combat-croisee-melee-difficulte', type: 'reglesOptionnelles', label: 'Couvert du témoin', citation: 'LDB 14 l.86',
      group: 'Combat', kind: 'mode', default: 'tresDifficile', options: ['intermediaire', 'tresDifficile'] },
  ],
  'skills.json': [CORPS_A_CORPS,
    { id: 'projectiles', type: 'skills', label: 'Projectiles', characteristic: 'capacite-de-tir', acces: 'base', source: SOURCE },
    { id: 'langue', type: 'skills', label: 'Langue', characteristic: 'intelligence', acces: 'avancee', source: SOURCE, specs: [{ id: 'magick', label: 'Magick' }] },
  ],
  'surincantation.json': TABLES_DE_SURINCANTATION,
  'regles.json': [
    ...REGLES_DE_MAGIE,
    { id: 'portee-d-une-arme', type: 'regles', label: 'Bandes du témoin', source: SOURCE, desc: '',
      rangees: RANGEES_DE_REGLE['portee-d-une-arme'].map((id, i) => ({
        id, label: id, value: 0, famille: 'circonstance', plafond: [0.1, 0.5, 1, 2, 3][i],
      })) },
    { id: 'taille-cible-au-tir', type: 'regles', label: 'Tailles du témoin', source: SOURCE, desc: '',
      rangees: RANGEES_DE_REGLE['taille-cible-au-tir'].map((id) => ({ id, label: id, value: 0, famille: 'circonstance' })) },
    { id: 'tir-en-mouvement', type: 'regles', label: 'Tir mobile du témoin', source: SOURCE, desc: '',
      rangees: [{ id: 'tir-en-mouvement', label: 'Tir mobile', value: -10, famille: 'circonstance' }] },
    { id: 'tir-dans-un-combat-au-corps-a-corps', type: 'regles', label: 'Tir dans la mêlée du témoin', source: SOURCE, desc: '',
      rangees: [{ id: 'tir-dans-la-melee', label: 'Tir dans la mêlée', value: -20, famille: 'circonstance', engageeAvec: 'allie' }] },
  ],
  'spells.json': SORTS,
});
const sortDeCiblage = (id: string) => entreeDe('spells', id, CAT)!;

const combatant = (over: Partial<Combatant>): Combatant =>
  combattantDeTest({
    id: 'A', label: 'A', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 50, 'capacite-de-tir': 50, force: 35, endurance: 35, initiative: 30, agilite: 35, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 },
    wounds: blessuresDeBase(14), advantage: elanFixe(0), conditions: [],
    weapons: [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, reach: 'Moyenne', qualities: [] }],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, bodyShape: 'humanoide', pos: { x: 0, y: 0 },
    ...over,
  });

const scene = (mur?: number): Scene => {
  const tiles = new Array(64).fill('herbe');
  if (mur != null) tiles[mur] = 'mur'; // sur la ligne y=0
  return { id: 's', name: 's', dimensions: { w: 8, h: 8 }, ambiance: 'jour', layers: [{ z: 0, tiles }], entities: [], dialogues: [], triggers: [], encounters: [] } as unknown as Scene;
};

const mkGet = (combatants: Combatant[], battleOver: Partial<Record<string, unknown>> = {}, sc = scene(), racine: Partial<Record<string, unknown>> = {}, catalogue: Catalogue = CAT): (() => Jeu) =>
  (() => ({
    scene: sc, catalogue,
    battle: { combatants, order: combatants.map((c) => c.id), turn: 0, movementUsed: 0, action: null, selectedSpellId: null, acted: false, over: null, ...battleOver },
    party: [], compagnies: [], detenus: [], facing: {}, gameTime: 0, lightLevel: 1, ecrireAuJournal: () => {},
    // L'INTENTION ARMÉE fait partie du contexte que l'affordance lit (spec HUD § ARBITRAGE 2026-08-19) :
    // le survol dit ce que le CLIC fera, or le clic dépend de la case Charge.
    localIntent: null, ...racine,
  })) as unknown as () => Jeu;

const bow = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 4, qualities: [] }; // ×3 = 12 m = 6 cases

describe('hoverTargeting — mode neutre (attaque implicite)', () => {
  it('tir valide → ok pointillé : nom d’arme, compétence, base, dégâts d’ARME', () => {
    const a = combatant({ id: 'A', weapons: [bow] as never });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 2, y: 0 } });
    const ht = hoverTargeting(mkGet([a, b]), a, b);
    expect(ht).toMatchObject({ kind: 'ok', line: 'dashed', title: 'Arc', skill: 'Projectiles', base: 50, dmg: 8 });
  });

  it('mêlée adjacente → ok ligne PLEINE', () => {
    const a = combatant({ id: 'A' });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } });
    const ht = hoverTargeting(mkGet([a, b]), a, b);
    expect(ht).toMatchObject({ kind: 'ok', line: 'solid', title: 'Épée', skill: 'Corps à corps', dmg: 7 }); // BF 3 + 4
  });

  it('cible hors d’Allonge, Charge NON armée → le réticule annonce le REFUS, pas une Charge', () => {
    // Spec HUD § ARBITRAGE 2026-08-19 : le clic ne s'approche plus tout seul. Le survol doit dire CE
    // QUE LE CLIC FERA — promettre « Charge (+1 Avantage) » et un chemin serait un mensonge d'affordance.
    const a = combatant({ id: 'A' });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 4, y: 0 } });
    expect(hoverTargeting(mkGet([a, b]), a, b)).toMatchObject({ kind: 'invalid', reason: 'approche-non-armee' });
  });

  it('cible chargeable, Charge ARMÉE → ok PLEINE (aperçu depuis l’arrivée)', () => {
    const a = combatant({ id: 'A' });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 4, y: 0 } });
    const get = mkGet([a, b], {}, scene(), { localIntent: { actionId: 'charge' } });
    expect(hoverTargeting(get, a, b)).toMatchObject({ kind: 'ok', line: 'solid', title: 'Épée' });
  });

  it('tir hors LdV → invalid los ; au-delà de ×3 → invalid range', () => {
    const a = combatant({ id: 'A', weapons: [bow] as never });
    const hidden = combatant({ id: 'B', camp: 'ennemis', pos: { x: 6, y: 0 } });
    expect(hoverTargeting(mkGet([a, hidden], {}, scene(3)), a, hidden)).toMatchObject({ kind: 'invalid', reason: 'los' });
    const far = combatant({ id: 'C', camp: 'ennemis', pos: { x: 7, y: 0 } }); // 14 m > 12 m
    expect(hoverTargeting(mkGet([a, far]), a, far)).toMatchObject({ kind: 'invalid', reason: 'range' });
  });

  it('survol d’un allié → none', () => {
    const a = combatant({ id: 'A' });
    const friend = combatant({ id: 'H2', pos: { x: 1, y: 0 } });
    expect(hoverTargeting(mkGet([a, friend]), a, friend).kind).toBe('none');
  });
});

describe('hoverTargeting — tir à Recharge / munition (affordance ≠ log silencieux)', () => {
  const xbow = { label: 'Arbalète', type: 'distance', subType: 'arbalete', damage: { plusBF: false, flat: 8 }, range: 4, reload: 3, qualities: [] };
  const bolts = { uid: 'am1', label: 'Carreaux', kind: 'ammo', subType: 'arbalete', qty: 10, qualities: [] }; // munition sans modificateur de Dégâts (comme les vraies Flèches/Carreaux : damage absent)
  const enemy = () => combatant({ id: 'B', camp: 'ennemis', pos: { x: 2, y: 0 } });

  it('arme à Recharge NON chargée → invalid refusARecharger (le réticule réclame le rechargement)', () => {
    const a = combatant({ id: 'A', skills: [{ id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir', advances: 0 }], weapons: [xbow] as never, items: [bolts] as never }); // loaded indéfini ⇒ déchargé
    expect(hoverTargeting(mkGet([a, enemy()]), a, enemy())).toMatchObject({ kind: 'invalid', reason: 'armeARecharger' });
  });

  it('même arme CHARGÉE + munition → ok pointillé (le tir part)', () => {
    const a = combatant({ id: 'A', skills: [{ id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir', advances: 0 }], weapons: [{ ...xbow, loaded: true }] as never, items: [bolts] as never });
    expect(hoverTargeting(mkGet([a, enemy()]), a, enemy())).toMatchObject({ kind: 'ok', line: 'dashed', title: 'Arbalète' });
  });

  it('arme à munition suivie, carquois VIDE → invalid sansMunition', () => {
    const a = combatant({ id: 'A', skills: [{ id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir', advances: 0 }], weapons: [{ ...xbow, loaded: true }] as never, items: [] as never });
    expect(hoverTargeting(mkGet([a, enemy()]), a, enemy())).toMatchObject({ kind: 'invalid', reason: 'sansMunition' });
  });
});

describe('hoverTargeting — mode incantation', () => {
  const castBattle = (spellId: string) => ({ action: 'incantation', selectedSpellId: spellId });

  it('Projectile sur un ennemi visible → ok pointillé, Langue (Magick), dégâts sort + BFM', () => {
    const a = combatant({ id: 'A' });
    const b = combatant({ id: 'B', camp: 'ennemis', pos: { x: 2, y: 0 } });
    const ht = hoverTargeting(mkGet([a, b], castBattle('projectile-du-reticule')), a, b);
    const dmg = missileDamage(sortDeCiblage('projectile-du-reticule'), a)!.damage + bonus(40); // FM 40
    expect(ht).toMatchObject({ kind: 'ok', line: 'dashed', title: 'Projectile du témoin', skill: 'Langue (Magick)', dmg });
  });

  it('Projectile sur un ALLIÉ → none ; ennemi derrière un mur → invalid los', () => {
    const a = combatant({ id: 'A' });
    const friend = combatant({ id: 'H2', pos: { x: 2, y: 0 } });
    expect(hoverTargeting(mkGet([a, friend], castBattle('projectile-du-reticule')), a, friend).kind).toBe('none');
    const hidden = combatant({ id: 'B', camp: 'ennemis', pos: { x: 6, y: 0 } });
    expect(hoverTargeting(mkGet([a, hidden], castBattle('projectile-du-reticule'), scene(3)), a, hidden)).toMatchObject({ kind: 'invalid', reason: 'los' });
  });

  it('sort « Vous » : sur soi → ok SANS ligne de dégâts ; sur un allié → invalid range', () => {
    const a = combatant({ id: 'A' });
    const friend = combatant({ id: 'H2', pos: { x: 2, y: 0 } });
    const self = hoverTargeting(mkGet([a, friend], castBattle('barriere-du-reticule')), a, a);
    expect(self).toMatchObject({ kind: 'ok', dmg: null });
    expect(hoverTargeting(mkGet([a, friend], castBattle('barriere-du-reticule')), a, friend)).toMatchObject({ kind: 'invalid', reason: 'range' });
  });

  it('offensif non-Projectile, Contact sur un ennemi : adjacent → ok, hors portée → invalid range', () => {
    const a = combatant({ id: 'A' });
    const adj = combatant({ id: 'B', camp: 'ennemis', pos: { x: 1, y: 0 } }); // Contact = 1 case
    expect(hoverTargeting(mkGet([a, adj], castBattle('contact-du-reticule')), a, adj).kind).toBe('ok');
    const far = combatant({ id: 'C', camp: 'ennemis', pos: { x: 5, y: 0 } });
    expect(hoverTargeting(mkGet([a, far], castBattle('contact-du-reticule')), a, far)).toMatchObject({ kind: 'invalid', reason: 'range' });
  });
});

describe('spellAffinity — côté visé DÉRIVÉ des effets modélisés (parité magie/tir)', () => {
  it('Contact à État → ennemi', () => expect(spellAffinity(sortDeCiblage('contact-du-reticule'), CAT)).toBe('ennemi'));
  it('Projectile magique → ennemi', () => expect(spellAffinity(sortDeCiblage('projectile-du-reticule'), CAT)).toBe('ennemi'));
  it('État Empêtré → ennemi', () => expect(spellAffinity(sortDeCiblage('contrainte-du-reticule'), CAT)).toBe('ennemi'));
  it('Armure positive → allié', () => expect(spellAffinity(sortDeCiblage('barriere-du-reticule'), CAT)).toBe('allie'));
  it('Effet narratif seul → tout', () => expect(spellAffinity(sortDeCiblage('eclairage-du-reticule'), CAT)).toBe('tout'));
  it('Poussée sur la cible → ennemi', () => expect(spellAffinity(sortDeCiblage('poussee-du-reticule'), CAT)).toBe('ennemi'));
});

it('le signe variable de l’armure dirige le réticule vers le camp de sa partie', () => {
  const sous = (valeur: number) => catalogueDeTest({ ...livreDe(CAT), regles: { 'combat-plafond-malus-difficulte': valeur } });
  const a = sous(2), b = sous(8), c = sous(5);
  const caster = combatant({ id: 'lanceur' });
  const ally = combatant({ id: 'allie', pos: { x: 1, y: 0 } });
  const enemy = combatant({ id: 'ennemi', camp: 'ennemis', pos: { x: 0, y: 1 } });
  const sort = sortDeCiblage('armure-signee-du-reticule');
  const bataille = { action: 'incantation', selectedSpellId: sort.id };
  const avant = catalogueBranche();
  brancherLeCatalogue(() => c);
  try {
    const rendu = [a, b, a].map((catalogue) => {
      const get = mkGet([caster, ally, enemy], bataille, scene(), {}, catalogue);
      return [spellAffinity(sort, catalogue), hoverTargeting(get, caster, ally).kind, hoverTargeting(get, caster, enemy).kind];
    });
    expect(rendu).toEqual([['ennemi', 'none', 'ok'], ['allie', 'ok', 'none'], ['ennemi', 'none', 'ok']]);
    expect(catalogueBranche()).toBe(c);
  } finally {
    brancherLeCatalogue(avant ? () => avant : null);
  }
});
