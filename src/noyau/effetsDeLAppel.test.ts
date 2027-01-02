import { describe, it, expect } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { effetsDeLAppel, renduDuSort, SONS_DE_LA_PARTIE, TEINTE_DU_CRITIQUE, TEINTE_DU_FLOTTANT, TEINTE_DU_GESTE, type Effet } from './effetsDeLAppel';
import { sonDEffet } from '../data/schemas/sons/registre';
import type { ChargeDAttaque } from './bus';
import type { Evenement } from './partie/appels';
import { coupApplique } from '../engine/toucheResolue';
import { type AttackResult } from '../engine/modeDeCombat';
import { issueDuCoupDeTest } from '../engine/journal.testkit';
import type { CastResult } from '../engine/magic';
import type { MissileResult } from '../engine/testDeMagie';
import type { Weapon } from '../engine/types';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { renderWeaponsFromTraits } from '../engine/creatureEquip';
import { attaqueNaturelle } from '../engine/creatureAttacks';
import { freeAttackWeapon } from '../engine/combat';

const arme = (w: Partial<Weapon>): Weapon => ({ label: 'arme', type: 'melee', damage: { flat: 0 }, qualities: [], ...w }) as Weapon;
const coup = (r: Partial<AttackResult>): AttackResult => {
  const res = { hit: true, critical: false, ...r };
  return { ...res, issue: issueDuCoupDeTest(res.hit) } as AttackResult;
};
/** Le résultat d'un coup que la défense emporte. */
const PAREE = { hit: false, advantageTo: 'defenseur' } as const;
const incantation = (r: Partial<MissileResult>): CastResult & Partial<MissileResult> => ({ cast: true, roll: 10, target: 50, sl: 4, isCritical: false, isFumble: false, ...r }) as CastResult & Partial<MissileResult>;
/** La charge telle que le noyau l'émet : un coup d'arme porte l'entrée de son résultat (`coupApplique`). */
type ChargeSansCoup = ChargeDAttaque extends infer C ? (C extends { coup: unknown } ? Omit<C, 'coup'> : C) : never;
const emis = (payload: ChargeSansCoup): Evenement =>
  ({ type: 'emis', evt: 'anim_attack', payload: 'weapon' in payload ? { ...payload, coup: coupApplique(payload.result) } : payload });
const SOURCE = { book: 'livre-de-test', page: 1 };
const CATALOGUE = catalogueDeTest({
  'rendus.json': [
    {
      id: 'canon', type: 'rendus', label: 'Canon', couleur: '#a03923', departVisuel: 'eclair-de-bouche',
      departSon: { id: 'canon' }, projectile: 'boulet', vitesseMs: 90, cloche: 0.04, impactVisuel: 'explosion',
      impactSon: { id: 'explosion' },
    },
    {
      id: 'arc', type: 'rendus', label: 'Arc', couleur: '#345678', departSon: { id: 'arc' },
      projectile: 'fleche', vitesseMs: 45, cloche: 0.03,
    },
    {
      id: 'arme-blanche', type: 'rendus', label: 'Lame', couleur: '#654321', impactSon: { id: 'tranche' },
      paradeVisuel: 'etincelles', paradeSon: { id: 'parade' },
    },
    { id: 'attaque-naturelle', type: 'rendus', label: 'Morsure', couleur: '#b04030' },
    { id: 'jet', type: 'rendus', label: 'Jet', couleur: '#ab8967' },
    { id: 'sort-de-dhar', type: 'rendus', label: 'Dhar', couleur: '#5a1a6a', impactVisuel: 'vortex-noir' },
    { id: 'sort-arcane', type: 'rendus', label: 'Vents', couleur: '#9b7bff' },
    {
      id: 'sort-de-feu', type: 'rendus', label: 'Sort de feu', couleur: '#ab1234',
      impactVisuel: 'gerbe-de-flammes', impactSon: { id: 'sort-feu' },
    },
    { id: 'priere', type: 'rendus', label: 'Prière', couleur: '#efefef', departVisuel: 'canalisation', impactVisuel: 'halo' },
    { id: 'incantation-ratee', type: 'rendus', label: 'Incantation ratée', couleur: '#777777', departVisuel: 'dissipation', departSon: { id: 'souffle' } },
    { id: 'course', type: 'rendus', label: 'Trace', couleur: '#5e4d3c', traineeVisuel: 'glissade', traineeSon: { id: 'heurt' } },
    { id: 'fureur', type: 'rendus', label: 'Fureur', couleur: '#c0392b', impactVisuel: 'fureur', impactSon: { id: 'impact' } },
    { id: 'deroute', type: 'rendus', label: 'Déroute', couleur: '#c060c0', impactVisuel: 'deroute' },
  ],
  'actions.json': [
    { id: 'incantation-gratuite', type: 'actions', label: 'Lancer ce sort en Action gratuite', icon: 'action/incanter', surface: 'gestes', gate: ['incantation-libre-ouverte', 'mains-pour-le-grimoire'], run: 'incanterEnActionGratuite', armed: true, mode: 'incantation', candidates: 'sorts-en-action-gratuite', coutAction: 'gratuit', rendu: null },
    { id: 'course', type: 'actions', label: 'Course', icon: 'voyage/a-pied', surface: 'action', gate: 'course-possible', run: 'armerLIntention', coutAction: 'action', rendu: { id: 'course' } },
    { id: 'mouvement', type: 'actions', label: 'Mouvement', icon: 'journal/mouvement', surface: 'action', gate: 'mouvement-restant-fantassin', run: 'armerLIntention', coutAction: 'mouvement', rendu: null },
  ],
  'psychology.json': [{ id: 'frenesie', type: 'psychology', marqueCouleur: '#c0301e', label: 'Frénésie', source: SOURCE, rendu: { id: 'fureur' } }, { id: 'peur', type: 'psychology', marqueCouleur: '#7a4fa0', label: 'Peur', source: SOURCE, rendu: null }],
  'traits.json': [{ id: 'stupide', type: 'traits', label: 'Stupide', desc: 'Stupide.', source: SOURCE, effects: [], rendu: null }],
  'weaponGroups.json': [
    { id: 'armes-de-siege', type: 'weaponGroups', label: 'Siège', kind: 'weapon', siege: true, rendu: { id: 'jet' } },
    { id: 'arc', type: 'weaponGroups', label: 'Arcs', kind: 'weapon', combat: 'distance', rendu: { id: 'arc' } },
  ],
  'siege-engines.json': [
    {
      id: 'canon-petit', type: 'siege-engines', carcasse: { id: 'charrette' }, label: 'Pièce de siège', categorie: 'distance', subType: { id: 'armes-de-siege' },
      rendu: { id: 'canon' }, qualities: [], availability: 'commune', price: { gold: 0, silver: 0, brass: 0 }, source: SOURCE,
    },
  ],
  'domains.json': [
    { id: 'dhar', type: 'domains', label: 'Dhar', famille: 'chaos', rendu: { id: 'sort-de-dhar' } },
    { id: 'feu', type: 'domains', label: 'Feu', couleur: '#ff5a2a', rendu: { id: 'sort-de-feu' } },
  ],
  'spells.json': [
    {
      id: 'decharge-de-corruption', type: 'spells', label: 'Décharge de corruption', famille: 'chaos',
      cn: null, range: null, target: null, duration: null, desc: '', source: SOURCE,
    },
    {
      id: 'cauteriser', type: 'spells', label: 'Trait de feu', famille: 'arcane', domain: { id: 'feu' },
      cn: null, range: null, target: null, duration: null, desc: '', source: SOURCE,
    },
    {
      id: 'drain', type: 'spells', label: 'Drain', famille: 'mineure', missile: true,
      cn: 0, range: { kind: 'touch' }, target: { kind: 'count', n: 1 },
      duration: { kind: 'instant' }, desc: '', source: SOURCE,
    },
    {
      id: 'benediction-de-bataille', type: 'spells', label: 'Bénédiction', famille: 'beni',
      cn: null, range: null, target: null, duration: null, desc: '', source: SOURCE,
    },
  ],
  'etats.json': [
    { id: 'en-flammes', type: 'etats', label: 'En flammes', marqueCouleur: '#123456', source: SOURCE },
    { id: 'brise', type: 'etats', label: 'Brisé', marqueCouleur: '#654321', source: SOURCE, rendu: { id: 'deroute' } },
  ],
});

/** Un combat du groupe, chacun en vue (`campOf`, `src/noyau/visionDuGroupe.ts`) : `a` à 5 cases de `b` (10 m sur une
 *  scène de 2 m par case), `loin` à 500 cases, `hors` hors du plateau ; sa scène de 3 × 1 cases, au sol à 0 m sur la
 *  couche 0, et sur la couche 1 un pont à 3 m au-dessus de sa dernière case. Ce que le groupe ne voit pas :
 *  `visionDuGroupe.hors-store.test.ts`. */
const SCENE = { metresPerTile: 2, dimensions: { w: 3, h: 1 }, layers: [{ z: 0, height: [0, 0, 0] }, { z: 1, height: [0, 0, 3] }] };
const ETAT = { catalogue: CATALOGUE, party: [], scene: SCENE, battle: { combatants: [{ id: 'a', camp: 'groupe', pos: { x: 0, y: 0 } }, { id: 'b', camp: 'groupe', pos: { x: 3, y: 4 } }, { id: 'loin', camp: 'groupe', pos: { x: 300, y: 400 } }, { id: 'hors', camp: 'groupe', pos: undefined }] } } as unknown as Jeu & CatalogueDeLaPartie;
const unSeul = (e: Evenement): Effet => {
  const effets = effetsDeLAppel(ETAT, [e]);
  expect(effets).toHaveLength(1);
  return effets[0];
};

/** Les attaques naturelles d'un bestiaire de test : chaque manœuvre nomme son rendu, la Bagarre le sien. */
type Manoeuvre = NonNullable<LivreDeTest['maneuvers.json']>[number];
const manoeuvre = (m: Pick<Manoeuvre, 'id' | 'label' | 'kind' | 'rendu'> & Partial<Manoeuvre>): Manoeuvre => ({
  type: 'maneuvers', activation: 'free', coutEnAvantage: 1, stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', effects: [], source: SOURCE, stake: 'Enjeu de la fixture.', stakeForm: 'descripteur', ...m,
});
const NATURELLES = catalogueDeTest({
  'rendus.json': [
    { id: 'attaque-naturelle', type: 'rendus', label: 'Attaque naturelle', couleur: '#b04030', impactVisuel: 'choc' },
    { id: 'coup-de-poing', type: 'rendus', label: 'Coup de poing', couleur: '#c8a080', impactVisuel: 'choc' },
    { id: 'griffes', type: 'rendus', label: 'Griffes', couleur: '#b04031', impactVisuel: 'griffures' },
    { id: 'morsure', type: 'rendus', label: 'Morsure', couleur: '#a8281e', impactVisuel: 'machoires' },
    { id: 'caudale', type: 'rendus', label: 'Attaque caudale', couleur: '#7f9a4a', impactVisuel: 'balayage' },
    { id: 'pietinement', type: 'rendus', label: 'Piétinement', couleur: '#9c8462', impactVisuel: 'secousse' },
  ],
  'weaponGroups.json': [{ id: 'bagarre', type: 'weaponGroups', label: 'Bagarre', kind: 'weapon', rendu: { id: 'coup-de-poing' } }],
  'maneuvers.json': [
    manoeuvre({ id: 'arme', label: 'Arme / griffes', kind: 'arme', activation: 'action', coutEnAvantage: 0, rendu: { id: 'griffes' } }),
    manoeuvre({ id: 'morsure', label: 'Morsure', kind: 'morsure', rendu: { id: 'morsure' } }),
    manoeuvre({ id: 'caudale', label: 'Attaque caudale', kind: 'caudale', rendu: { id: 'caudale' } }),
    manoeuvre({ id: 'pietinement', label: 'Piétinement', kind: 'pietinement', subType: { id: 'bagarre' }, rendu: { id: 'pietinement' } }),
  ],
  'traits.json': [
    { id: 'arme', type: 'traits', label: 'Arme', specsSource: 'weaponsMelee', grantsManeuvers: [{ id: 'arme' }], bfInclus: true, source: SOURCE },
    { id: 'morsure', type: 'traits', label: 'Morsure', grantsManeuvers: [{ id: 'morsure' }], capabilities: { naturalWeapon: {} }, bfInclus: true, source: SOURCE },
    { id: 'attaque-caudale', type: 'traits', label: 'Attaque caudale', grantsManeuvers: [{ id: 'caudale' }], bfInclus: true, source: SOURCE },
    { id: 'pietineur', type: 'traits', label: 'Piétineur', grantsManeuvers: [{ id: 'pietinement' }], source: SOURCE },
  ],
});

describe('effetsDeLAppel — chaque attaque naturelle se peint de son propre coup (#5928)', () => {
  const touche = (weapon: Weapon) => effetsDeLAppel({ ...ETAT, catalogue: NATURELLES }, [emis({ kind: 'melee', from: 'a', to: 'b', defense: 'aucune', result: coup({}), weapon })]);
  const gratuite = (trait: string, kind: string) => freeAttackWeapon(attaqueNaturelle([{ id: trait, value: 5 }], kind, NATURELLES)!);

  it('la Morsure du Trait et l’Attaque caudale gratuite : le rendu de la manœuvre de leur sorte', () => {
    const [morsure] = renderWeaponsFromTraits([{ id: 'morsure', value: 6 }], undefined, NATURELLES);
    expect(touche(morsure)).toMatchObject([{ quoi: 'coup', couleur: '#a8281e', arrivee: { visuel: 'machoires' } }]);
    expect(touche(gratuite('attaque-caudale', 'caudale'))).toMatchObject([{ quoi: 'coup', couleur: '#7f9a4a', arrivee: { visuel: 'balayage' } }]);
  });

  it('l’arme naturelle du Trait Arme (des griffes) : le rendu de la manœuvre Arme', () => {
    const [griffes] = renderWeaponsFromTraits([{ id: 'arme', arg: 'Griffes', natural: true, value: 7 }], undefined, NATURELLES);
    expect(touche(griffes)).toMatchObject([{ quoi: 'coup', couleur: '#b04031', arrivee: { visuel: 'griffures' } }]);
  });

  it('la manœuvre passe avant le Groupe de l’arme : un Piétinement de la Bagarre garde le sien', () => {
    expect(touche(gratuite('pietineur', 'pietinement'))).toMatchObject([{ quoi: 'coup', couleur: '#9c8462', arrivee: { visuel: 'secousse' } }]);
  });

  it('le geste d’une manœuvre : sa vignette à la teinte de son rendu, dont l’impact reste à son coup sur la cible (#5876)', () => {
    const geste: Evenement = { type: 'geste', de: 'a', entite: { kind: 'manoeuvre', id: 'morsure' } };
    expect(effetsDeLAppel({ ...ETAT, catalogue: NATURELLES }, [geste])).toEqual([{ quoi: 'geste', de: 'a', entite: { kind: 'manoeuvre', id: 'morsure' }, couleur: '#a8281e', rendu: null, cause: null, vers: null }]);
  });
});

/** Un Groupe qui mêle lames et armes contondantes : la forme de l'arme (`apparences.json`) porte son rendu (#5821). */
const FORMES = catalogueDeTest({
  'rendus.json': [
    { id: 'arme-blanche', type: 'rendus', label: 'Lame', couleur: '#d8d8e0', impactVisuel: 'entaille', paradeVisuel: 'etincelles', paradeSon: { id: 'parade' } },
    { id: 'arme-contondante', type: 'rendus', label: 'Masse', couleur: '#b0a08a', impactVisuel: 'choc', paradeVisuel: 'choc', paradeSon: { id: 'parade' } },
    { id: 'coup-de-poing', type: 'rendus', label: 'Poing', couleur: '#c8a080', impactVisuel: 'choc', paradeVisuel: 'choc', paradeSon: { id: 'impact' } },
    { id: 'morsure', type: 'rendus', label: 'Morsure', couleur: '#a8281e', impactVisuel: 'machoires', paradeVisuel: 'choc', paradeSon: { id: 'impact' } },
  ],
  'apparences.json': [
    { id: 'massue', type: 'apparences', label: 'Massue', rendu: { id: 'arme-contondante' } },
    { id: 'epee', type: 'apparences', label: 'Épée' },
  ],
  'weaponGroups.json': [
    { id: 'base', type: 'weaponGroups', label: 'Base', kind: 'weapon', combat: 'melee', rendu: { id: 'arme-blanche' } },
    { id: 'bagarre', type: 'weaponGroups', label: 'Bagarre', kind: 'weapon', combat: 'melee', rendu: { id: 'coup-de-poing' } },
  ],
  'maneuvers.json': [manoeuvre({ id: 'morsure', label: 'Morsure', kind: 'morsure', rendu: { id: 'morsure' } })],
});

describe('effetsDeLAppel — une arme contondante touche par le choc, une lame par l’entaille (#5821)', () => {
  const effet = (weapon: Weapon, issue: Partial<AttackResult>, parryWeapon?: Weapon) =>
    effetsDeLAppel({ ...ETAT, catalogue: FORMES }, [emis({ kind: 'melee', from: 'a', to: 'b', defense: parryWeapon ? 'parade' : 'aucune', result: coup(issue), weapon, ...(parryWeapon ? { parryWeapon } : {}) })]);

  it('la forme de l’arme passe avant son Groupe : une massue de la Base frappe par le choc, une épée de la Base par l’entaille', () => {
    expect(effet(arme({ subType: 'base', shape: { id: 'massue' } }), {})).toMatchObject([{ quoi: 'coup', couleur: '#b0a08a', arrivee: { visuel: 'choc' } }]);
    expect(effet(arme({ subType: 'base', shape: { id: 'epee' } }), {})).toMatchObject([{ quoi: 'coup', couleur: '#d8d8e0', arrivee: { visuel: 'entaille' } }]);
  });

  it('une arme sans forme garde le rendu de son Groupe', () => {
    expect(effet(arme({ subType: 'base' }), {})).toMatchObject([{ quoi: 'coup', arrivee: { visuel: 'entaille' } }]);
  });

  it('chaque arme de corps à corps a sa parade : la masse, le poing, l’attaque naturelle', () => {
    const epee = arme({ subType: 'base', shape: { id: 'epee' } });
    expect(effet(epee, PAREE, arme({ subType: 'base', shape: { id: 'massue' } }))).toMatchObject([{ issue: 'pare', arrivee: { visuel: 'choc', son: { id: 'parade' } } }]);
    expect(effet(epee, PAREE, arme({ subType: 'bagarre' }))).toMatchObject([{ issue: 'pare', arrivee: { visuel: 'choc', son: { id: 'impact' } } }]);
    expect(effet(epee, PAREE, arme({ natural: true, attackKind: 'morsure' }))).toMatchObject([{ issue: 'pare', arrivee: { visuel: 'choc', son: { id: 'impact' } } }]);
  });
});

describe('effetsDeLAppel — le rendu de chaque coup, incantation et son de l’appel', () => {
  it('un canon : le rendu de son objet, pas de son Groupe de catalogue ; détonation, boulet, explosion', () => {
    const e = unSeul(emis({ kind: 'distance', from: 'a', to: 'b', defense: 'aucune', result: coup({}), weapon: arme({ type: 'distance', subType: 'armes-de-siege', weaponGroup: 'poudre-noire', trappingId: 'canon-petit' }) }));
    expect(e).toMatchObject({ quoi: 'coup', de: 'a', vers: 'b', issue: 'touche', depart: { visuel: 'eclair-de-bouche', son: { id: 'canon' } }, trajet: { projectile: 'boulet', dureeS: 10 / 90, hauteurM: expect.closeTo(0.4) }, arrivee: { visuel: 'explosion', son: { id: 'explosion' } } });
    expect(e.quoi === 'coup' && e.depart!.son!.fichiers.length).toBeGreaterThan(1);
  });

  it('un arc manqué : la flèche vole, le manque à l’arrivée', () => {
    expect(unSeul(emis({ kind: 'distance', from: 'a', to: 'b', defense: 'esquive', result: coup({ hit: false }), weapon: arme({ type: 'distance', subType: 'arc' }) }))).toMatchObject({ issue: 'manque', depart: { son: { id: 'arc' } }, trajet: { projectile: 'fleche' } });
  });

  it('une épée parée : la parade de l’arme qui pare, sans trajet ; un critique se dit', () => {
    const epee = arme({ subType: 'base' });
    expect(unSeul(emis({ kind: 'melee', from: 'a', to: 'b', defense: 'parade', result: coup(PAREE), weapon: epee, parryWeapon: epee }))).toMatchObject({ issue: 'pare', trajet: null, arrivee: { visuel: 'etincelles', son: { id: 'parade' } } });
    expect(unSeul(emis({ kind: 'melee', from: 'a', to: 'b', defense: 'aucune', result: coup({ critical: true }), weapon: epee }))).toMatchObject({ issue: 'critique', arrivee: { son: { id: 'tranche' } } });
  });

  it('une arme naturelle sans Groupe : le rendu de l’attaque naturelle', () => {
    expect(unSeul(emis({ kind: 'melee', from: 'a', to: 'b', defense: 'aucune', result: coup({}), weapon: arme({ natural: true }), creatureAttack: 'morsure' }))).toMatchObject({ issue: 'touche', couleur: '#b04030' });
  });

  it('un Projectile magique du Feu : le rendu du Domaine, teint à sa couleur', () => {
    expect(unSeul(emis({ kind: 'spell', projectile: true, from: 'a', to: 'b', defense: 'aucune', result: incantation({ hit: true }), spell: 'cauteriser' }))).toMatchObject({ quoi: 'coup', issue: 'touche', couleur: '#ff5a2a', arrivee: { visuel: 'gerbe-de-flammes', son: { id: 'sort-feu' } } });
  });

  it('le domaine de la famille donne son impact à un sort sans domaine, sauf si le lancement en dit un autre', () => {
    const id = 'decharge-de-corruption', auteur = ETAT.battle!.combatants[0];
    for (const lanceur of [undefined, auteur]) {
      expect(renduDuSort(id, lanceur, CATALOGUE).rendu.impactVisuel).toBe('vortex-noir');
      expect(renduDuSort(id, lanceur, CATALOGUE, 'feu').rendu.impactVisuel).toBe('gerbe-de-flammes');
      expect(renduDuSort('drain', lanceur, CATALOGUE).rendu.id).toBe('sort-arcane');
    }
  });

  it('un sort de soutien : une incantation, sans trajet ; une Prière a son rendu ; échouée, rien n’arrive sur sa cible', () => {
    expect(unSeul(emis({ kind: 'spell', projectile: false, from: 'a', to: 'a', defense: 'aucune', result: incantation({}), spell: 'benediction-de-bataille' }))).toMatchObject({ quoi: 'incantation', de: 'a', vers: 'a', reussie: true, depart: { visuel: 'canalisation' }, arrivee: { visuel: 'halo' } });
    expect(unSeul(emis({ kind: 'spell', projectile: false, from: 'a', to: 'b', defense: 'aucune', result: incantation({ cast: false }), spell: 'drain' }))).toMatchObject({ quoi: 'incantation', de: 'a', vers: 'a', reussie: false, couleur: '#9b7bff', depart: { visuel: 'dissipation', son: { id: 'souffle' } }, arrivee: null });
  });

  it('un Projectile magique raté ne vole pas : un seul effet, sur son lanceur, la dissipation teinte de son Domaine (#5929)', () => {
    const effets = effetsDeLAppel(ETAT, [emis({ kind: 'spell', projectile: true, from: 'a', to: 'b', defense: 'aucune', result: incantation({ cast: false, hit: false }), spell: 'cauteriser' })]);
    expect(effets).toEqual([{
      quoi: 'incantation', sort: 'cauteriser', de: 'a', vers: 'a', reussie: false, couleur: '#ff5a2a',
      depart: { visuel: 'dissipation', son: expect.objectContaining({ id: 'souffle' }) }, arrivee: null,
      flottants: [expect.objectContaining({ genre: 'rate', texte: 'Incantation ratée' })],
    }]);
  });

  it('seul le lanceur dont le sort se voit perd la vignette de l’action gratuite', () => {
    const gratuit = (de: string): Evenement => ({ type: 'geste', de, entite: { kind: 'action', id: 'incantation-gratuite' } });
    const echec = emis({ kind: 'spell', projectile: true, from: 'a', to: 'a', defense: 'aucune', result: incantation({ cast: false }), spell: 'cauteriser' });
    expect(effetsDeLAppel(ETAT, [gratuit('a'), echec, gratuit('b')])).toMatchObject([
      { quoi: 'incantation', de: 'a', reussie: false, arrivee: null },
      { quoi: 'geste', de: 'b' },
    ]);
  });

  it('un sort raté sur une cible hors du plateau se voit sur son lanceur : l’échec ne dépend que de lui (#5929)', () => {
    expect(unSeul(emis({ kind: 'spell', projectile: true, from: 'a', to: 'hors', defense: 'aucune', result: incantation({ cast: false, hit: false }), spell: 'cauteriser' }))).toMatchObject({ quoi: 'incantation', de: 'a', vers: 'a', reussie: false });
  });

  it('à bout portant, le vol garde sa durée la plus courte ; un combattant hors du plateau ne rend aucun coup', () => {
    const arc = arme({ type: 'distance', subType: 'arc' });
    expect(unSeul(emis({ kind: 'distance', from: 'a', to: 'a', defense: 'aucune', result: coup({}), weapon: arc }))).toMatchObject({ trajet: { dureeS: 0.08, hauteurM: 0 } });
    expect(unSeul(emis({ kind: 'distance', from: 'a', to: 'loin', defense: 'aucune', result: coup({}), weapon: arc }))).toMatchObject({ trajet: { dureeS: 1000 / 45 } });
    expect(effetsDeLAppel(ETAT, [emis({ kind: 'distance', from: 'a', to: 'hors', defense: 'aucune', result: coup({}), weapon: arc })])).toEqual([]);
  });

  it('un son de scène : le son du registre', () => {
    expect(effetsDeLAppel(ETAT, [{ type: 'emis', evt: 'sfx', payload: { id: 'porte-ouvre' } }])).toEqual([{ quoi: 'son', son: { id: 'porte-ouvre', fichiers: expect.any(Array), volume: expect.any(Number), canal: 'effets' }, fois: 1, ecartS: 0 }]);
  });

  it('un geste : la vignette de son entité sur son auteur, teinte et impact du rendu que la donnée nomme, la vignette seule sans rendu ; une par entité et par auteur ; aucune pour une entité sans rendu de geste ou absente (#5876)', () => {
    const geste = (de: string, kind: 'psychologie' | 'trait' | 'action' | 'etat', id: string): Evenement => ({ type: 'geste', de, entite: { kind, id } });
    expect(effetsDeLAppel(ETAT, [geste('a', 'psychologie', 'frenesie')])).toEqual([{ quoi: 'geste', de: 'a', entite: { kind: 'psychologie', id: 'frenesie' }, couleur: '#c0392b', rendu: { visuel: 'fureur', son: expect.objectContaining({ id: 'impact' }) }, cause: null, vers: null }]);
    expect(effetsDeLAppel(ETAT, [geste('a', 'trait', 'stupide'), geste('a', 'trait', 'stupide'), geste('b', 'trait', 'stupide'), geste('a', 'action', 'mouvement')])).toEqual([
      { quoi: 'geste', de: 'a', entite: { kind: 'trait', id: 'stupide' }, couleur: TEINTE_DU_GESTE, rendu: null, cause: null, vers: null },
      { quoi: 'geste', de: 'b', entite: { kind: 'trait', id: 'stupide' }, couleur: TEINTE_DU_GESTE, rendu: null, cause: null, vers: null },
      { quoi: 'geste', de: 'a', entite: { kind: 'action', id: 'mouvement' }, couleur: TEINTE_DU_GESTE, rendu: null, cause: null, vers: null },
    ]);
    expect(effetsDeLAppel(ETAT, [geste('a', 'etat', 'en-flammes'), geste('a', 'trait', 'inconnu')])).toEqual([]);
  });

  it('un geste nomme qui il vise, dès que l’une de ses lignes le dit', () => {
    const agit = (vers?: string): Evenement => ({ type: 'geste', de: 'a', entite: { kind: 'action', id: 'mouvement' }, ...(vers ? { vers } : {}) });
    expect(effetsDeLAppel(ETAT, [agit(), agit('b')])).toMatchObject([{ quoi: 'geste', de: 'a', vers: 'b' }]);
    expect(effetsDeLAppel(ETAT, [agit()])).toMatchObject([{ quoi: 'geste', de: 'a', vers: null }]);
  });

  it('une psychologie se voit quand elle prend, et se tait quand un jet la confirme', () => {
    const [enrage, ...autres] = ETAT.battle!.combatants, deja = { ...ETAT, battle: { ...ETAT.battle!, combatants: [{ ...enrage, psychState: [{ type: 'frenesie' }] } as typeof enrage, ...autres] } } as typeof ETAT;
    const prend: Evenement = { type: 'geste', de: enrage.id, entite: { kind: 'psychologie', id: 'frenesie' } };
    expect(effetsDeLAppel(deja, [prend])).toEqual([]);
    expect(effetsDeLAppel(deja, [prend, { type: 'marqueGagnee', porteur: enrage.id, marque: { kind: 'psychologie', id: 'frenesie' }, perte: null }])).toMatchObject([{ quoi: 'geste', de: enrage.id }]);
  });

  it('une peur nomme celui qui la cause', () => {
    const [effraye, autre] = ETAT.battle!.combatants, avec = (sourceId?: string) => ({ ...ETAT, battle: { ...ETAT.battle!, combatants: ETAT.battle!.combatants.map((c) => (c === effraye ? { ...c, psychState: [{ type: 'peur', ...(sourceId ? { sourceId } : {}) }] } : c)) } }) as typeof ETAT;
    const evenements: Evenement[] = [{ type: 'geste', de: effraye.id, entite: { kind: 'psychologie', id: 'peur' } }, { type: 'marqueGagnee', porteur: effraye.id, marque: { kind: 'psychologie', id: 'peur' }, perte: null }];
    expect(effetsDeLAppel(avec(autre.id), evenements)).toMatchObject([{ quoi: 'geste', de: effraye.id, cause: autre.id }]);
    expect(effetsDeLAppel(avec(), evenements)).toMatchObject([{ quoi: 'geste', de: effraye.id, cause: null, vers: null }]);
  });

  it('le coup nié par le Destin joue un manque même si le jet touchait (CRB 025 l.25)', () => {
    const result = { ...coup({ hit: true, woundsLost: 0, sansPrise: 'destin', advantageTo: null }), issue: issueDuCoupDeTest(false) };
    const e = unSeul(emis({ kind: 'melee', from: 'a', to: 'b', defense: 'parade', result, weapon: arme({ subType: 'base' }) }));
    expect(e).toMatchObject({ quoi: 'coup', issue: 'manque', flottants: [{ genre: 'rate' }] });
  });

  it('les flottants d’un coup à son arrivée : ses Blessures, critiques à leur teinte, encaissé, hors de combat ; paré ou esquivé, raté', () => {
    const epee = arme({ subType: 'base' });
    const flottants = (defense: 'parade' | 'esquive' | 'aucune', r: Partial<AttackResult>) => {
      const e = unSeul(emis({ kind: 'melee', from: 'a', to: 'b', defense, result: coup(r), weapon: epee }));
      return e.quoi === 'coup' ? e.flottants.map((f) => [f.genre, f.texte, f.couleur]) : [];
    };
    expect(flottants('aucune', { woundsLost: 4 })).toEqual([['blessures', '-4', TEINTE_DU_FLOTTANT.blessures]]);
    expect(flottants('aucune', { woundsLost: 4, critical: true, defenderDefeated: true })).toEqual([['blessures', '-4', TEINTE_DU_CRITIQUE], ['horsDeCombat', '✦ hors de combat', TEINTE_DU_FLOTTANT.horsDeCombat]]);
    expect(flottants('aucune', { woundsLost: 0 })).toEqual([['encaisse', 'Encaissé', TEINTE_DU_FLOTTANT.encaisse]]);
    expect(flottants('parade', PAREE)).toEqual([['defense', 'Paré', TEINTE_DU_FLOTTANT.defense]]);
    expect(flottants('esquive', PAREE)).toEqual([['defense', 'Esquivé', TEINTE_DU_FLOTTANT.defense]]);
    expect(flottants('aucune', { hit: false })).toEqual([['rate', 'Raté', TEINTE_DU_FLOTTANT.rate]]);
  });

  it('une incantation ratée le dit au-dessus de son lanceur ; un Projectile magique dit ses Blessures', () => {
    expect(unSeul(emis({ kind: 'spell', projectile: false, from: 'a', to: 'b', defense: 'aucune', result: incantation({ cast: false }), spell: 'drain' }))).toMatchObject({ vers: 'a', flottants: [{ genre: 'rate', texte: 'Incantation ratée' }] });
    expect(unSeul(emis({ kind: 'spell', projectile: false, from: 'a', to: 'a', defense: 'aucune', result: incantation({}), spell: 'benediction-de-bataille' }))).toMatchObject({ flottants: [] });
    expect(unSeul(emis({ kind: 'spell', projectile: true, from: 'a', to: 'b', defense: 'aucune', result: incantation({ hit: true, woundsLost: 6 }), spell: 'cauteriser' }))).toMatchObject({ flottants: [{ genre: 'blessures', texte: '-6' }] });
  });

  it('un flottant du bus au-dessus de son combattant', () => {
    expect(unSeul({ type: 'emis', evt: 'anim_float', payload: { to: 'b', text: '+2', kind: 'soin' } })).toEqual({ quoi: 'flottant', sur: 'b', case: null, flottant: { genre: 'soin', texte: '+2', couleur: TEINTE_DU_FLOTTANT.soin, critique: false } });
  });

  it('les pas d’un déplacement, un par deux cases, quatre au plus ; le gong de la victoire, les dés', () => {
    const pas = (n: number) => effetsDeLAppel(ETAT, [{ type: 'emis', evt: 'anim_move', payload: { id: 'a', path: Array.from({ length: n }, (_, x) => ({ x, y: 0 })) } }]).slice(-1)[0];
    expect(pas(1)).toMatchObject({ quoi: 'son', son: { id: SONS_DE_LA_PARTIE.pas }, fois: 1, ecartS: 0.22 });
    expect(pas(6)).toMatchObject({ fois: 3 });
    expect(pas(20)).toMatchObject({ fois: 4 });
    expect(unSeul({ type: 'emis', evt: 'battle_over', payload: { issues: { groupe: 'victoire' } } })).toMatchObject({ son: { id: SONS_DE_LA_PARTIE.victoire } });
    expect(effetsDeLAppel(ETAT, [{ type: 'emis', evt: 'battle_over', payload: { issues: { groupe: 'defaite' } } }])).toEqual([]);
    expect(unSeul({ type: 'emis', evt: 'dice_roll', payload: undefined })).toMatchObject({ son: { id: SONS_DE_LA_PARTIE.des } });
  });

  it('un État gagné flotte sur son porteur, à son nom ; une psychologie gagnée montre son geste ; toute autre marque gagnée ne rend rien : elle se voit (#5876)', () => {
    expect(unSeul({ type: 'marqueGagnee', porteur: 'b', marque: { kind: 'etat', id: 'en-flammes' }, perte: null })).toEqual({ quoi: 'flottant', sur: 'b', etat: 'en-flammes', case: null, flottant: { genre: 'etat', texte: 'En flammes', couleur: TEINTE_DU_FLOTTANT.etat, critique: false } });
    expect(effetsDeLAppel(ETAT, [{ type: 'marqueGagnee', porteur: 'b', marque: { kind: 'psychologie', id: 'frenesie' }, perte: null }])).toMatchObject([{ quoi: 'geste', de: 'b', entite: { id: 'frenesie' } }]);
    expect(effetsDeLAppel(ETAT, [{ type: 'marqueGagnee', porteur: 'b', marque: { kind: 'maladie', id: 'galopante' }, perte: null }])).toEqual([]);
    expect(effetsDeLAppel(ETAT, [{ type: 'marqueGagnee', porteur: 'b', marque: { kind: 'etat', id: 'en-flammes' }, perte: 'tour' }])).toEqual([]);
  });

  it('un État gagné dont la donnée nomme un rendu le montre sous sa vignette, au lieu de son nom', () => {
    const brise = (perte: 'tour' | null): Evenement => ({ type: 'marqueGagnee', porteur: 'b', marque: { kind: 'etat', id: 'brise' }, perte });
    expect(effetsDeLAppel(ETAT, [brise(null)])).toEqual([{ quoi: 'geste', de: 'b', entite: { kind: 'etat', id: 'brise' }, couleur: '#c060c0', rendu: { visuel: 'deroute', son: null }, cause: null, vers: null }]);
    expect(effetsDeLAppel(ETAT, [brise('tour')])).toEqual([]);
  });

  it('le même tir et le même État gagné suivent le catalogue de la partie à chaque appel', () => {
    const autreCatalogue = catalogueDeTest({
      'rendus.json': [{ id: 'arc', type: 'rendus', label: 'Arc', couleur: '#8246ac' }],
      'weaponGroups.json': [{ id: 'arc', type: 'weaponGroups', label: 'Arcs', kind: 'weapon', combat: 'distance', rendu: { id: 'arc' } }],
      'etats.json': [{ id: 'en-flammes', type: 'etats', label: 'Braises', marqueCouleur: '#8246ac', source: SOURCE }],
    });
    const evenements: Evenement[] = [
      emis({ kind: 'distance', from: 'a', to: 'b', defense: 'aucune', result: coup({}), weapon: arme({ type: 'distance', subType: 'arc' }) }),
      { type: 'marqueGagnee', porteur: 'b', marque: { kind: 'etat', id: 'en-flammes' }, perte: null },
    ];
    const rendu = (catalogue: typeof CATALOGUE) => effetsDeLAppel({ ...ETAT, catalogue }, evenements);
    const premier = [{ quoi: 'coup', couleur: '#345678' }, { quoi: 'flottant', flottant: { texte: 'En flammes' } }];
    expect(rendu(CATALOGUE)).toMatchObject(premier);
    expect(rendu(autreCatalogue)).toMatchObject([
      { quoi: 'coup', couleur: '#8246ac' }, { quoi: 'flottant', flottant: { texte: 'Braises' } },
    ]);
    expect(rendu(CATALOGUE)).toMatchObject(premier);
  });

  it('un déplacement rend son chemin, avant ses pas : chaque case à sa couche, les mètres qui la séparent de la précédente, pont et saut compris (#3822)', () => {
    const chemin = [{ x: 0, y: 0 }, { x: 1, y: 0 }, { x: 2, y: 0, z: 1 }, { x: 0, y: 0 }];
    const [parcours, pas] = effetsDeLAppel(ETAT, [{ type: 'emis', evt: 'anim_move', payload: { id: 'b', path: chemin } }]);
    expect(parcours).toEqual({ quoi: 'deplacement', qui: 'b', cases: [
      { x: 0, y: 0, z: 0, metres: 0 }, { x: 1, y: 0, z: 0, metres: 2 }, { x: 2, y: 0, z: 1, metres: Math.hypot(2, 3) }, { x: 0, y: 0, z: 0, metres: Math.hypot(4, 3) },
    ], allure: null, trainee: null, emportePar: null });
    expect(pas).toMatchObject({ quoi: 'son', son: { id: SONS_DE_LA_PARTIE.pas }, fois: 2 });
  });

  it('un déplacement sans chemin (sa seule case d’arrivée) ne rend que ses pas', () => {
    expect(effetsDeLAppel(ETAT, [{ type: 'emis', evt: 'anim_move', payload: { id: 'a', path: [{ x: 2, y: 0 }] } }]).map((e) => e.quoi)).toEqual(['son']);
  });

  it('un déplacement à l’allure d’une action porte la traînée du rendu de l’action ; sans rendu ou sans allure, aucune (#5871)', () => {
    const chemin = [{ x: 0, y: 0 }, { x: 1, y: 0 }];
    const parcours = (allure?: 'course' | 'mouvement') => effetsDeLAppel(ETAT, [{ type: 'emis', evt: 'anim_move', payload: { id: 'a', path: chemin, allure } }])[0];
    expect(parcours('course')).toMatchObject({ quoi: 'deplacement', allure: 'course', trainee: { visuel: 'glissade', son: { id: 'heurt' }, couleur: '#5e4d3c' } });
    expect(parcours('mouvement')).toMatchObject({ quoi: 'deplacement', allure: 'mouvement', trainee: null });
    expect(parcours()).toMatchObject({ quoi: 'deplacement', allure: null, trainee: null });
  });

  it('chaque son de la partie est au registre', () => {
    for (const id of Object.values(SONS_DE_LA_PARTIE)) expect(sonDEffet(id), id).not.toBeNull();
  });
});
