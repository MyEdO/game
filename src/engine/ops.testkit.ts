/** Le catalogue et le héros des essais d'opérations. */
import { elanFixe } from './elan.testkit';
import type { Combatant } from './types';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { idDe } from '../data/schemas/grammaire/ref';
import { RACINE_D_APPARENCE } from '../data/schemas/grammaire/sousListes';
import { LIVRE_DE_LA_PSYCHOLOGIE } from './psychologieDeTest.testkit';

export const source = { book: 'livre-de-base', page: 1 };
const vide = catalogueDeTest({});
const objet = (id: string) => idDeFixtureSousCatalogue('trapping', id, undefined, vide);
export const lame = objet('lame-des-ops');
export const armeDeuxMains = objet('arme-a-deux-mains-des-ops');
export const armeFixee = objet('arme-fixee-des-ops');
export const armeDerivee = objet('prothese-des-ops');
export const gantelet = objet('gantelet-des-ops');
export const provision = objet('provision-des-ops');
const racineDeLame = { id: 'forme-de-la-lame-des-ops', type: 'apparences', label: 'Forme de la lame' } as const;
export const formeDeLame = jugerSousCatalogue(catalogueDeTest({ 'apparences.json': [racineDeLame] }),
  () => idDe('apparence', RACINE_D_APPARENCE).parse(racineDeLame.id));
export const traitAccorde = idDeFixtureSousCatalogue('trait', 'trait-des-ops', undefined, vide);
export const traitDeGroupe = idDeFixtureSousCatalogue('trait', 'trait-du-groupe-des-ops', undefined, vide);
export const benediction = 'benediction-des-ops';
export const invocation = 'invocation-des-ops';

type ObjetDeTest = NonNullable<LivreDeTest['trappings.json']>[number];
export const arme = (id: string, label: string, options: Partial<ObjetDeTest> = {}): ObjetDeTest => ({
  id, label, type: 'trappings', accord: 'masculin', categorie: 'melee', subType: null, availability: null, price: null, qualities: [],
  damage: { flat: 2, plusBF: true }, source, ...options,
});
const priereDeTest = (id: string, famille: 'beni' | 'invocation', mod: number): NonNullable<LivreDeTest['spells.json']>[number] => ({
  id, type: 'spells', label: id, ecole: 'Prières de test', subType: null, famille, cn: null, range: null, target: null, duration: null, source,
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod }] } },
});
export const cat = catalogueDeTest({
  ...LIVRE_DE_LA_PSYCHOLOGIE,
  'groups.json': [...LIVRE_DE_LA_PSYCHOLOGIE['groups.json'],
    { id: 'mort-vivant', type: 'groups', label: 'Mort-vivant du test' },
    { id: 'demon', type: 'groups', label: 'Démon du test' },
  ],
  'etats.json': [
    ...LIVRE_DE_LA_PSYCHOLOGIE['etats.json'],
    ...['hemorragique', 'extenue', 'a-terre', 'inconscient', 'en-flammes', 'munition-logee'].map((id) => ({
      id, type: 'etats' as const, label: id, marqueCouleur: '#808080', source,
      ...(id === 'a-terre' || id === 'inconscient' ? { nonCumulable: true } : {}),
      ...(id === 'munition-logee' && { blessureRetenueParPion: true as const }),
    })),
  ],
  'traits.json': [
    ...LIVRE_DE_LA_PSYCHOLOGIE['traits.json'],
    { id: traitAccorde, type: 'traits', label: 'Trait à accorder', source },
    { id: traitDeGroupe, type: 'traits', label: 'Trait qui accorde le groupe', source, capabilities: { grantGroups: ['demon'] } },
    { id: 'nerveux', type: 'traits', label: 'Trait de la rangée', source },
  ],
  'apparences.json': [racineDeLame],
  'trappings.json': [
    arme(lame, 'Lame de test', { shape: { id: formeDeLame } }),
    arme(armeDeuxMains, 'Arme à deux mains de test', { hands: 2 }),
    arme(armeFixee, 'Arme fixée de test', { capabilities: { disarmImmune: true } }),
    arme(armeDerivee, 'Prothèse de test', {
      categorie: 'trapping', damage: null,
      derivedWeapon: { label: 'Arme issue de la prothèse', type: 'melee', damage: { plusBF: false, flat: 1 }, reach: 'Très courte', qualities: [], hands: 1 },
    }),
    arme(gantelet, 'Gantelet de test', { capabilities: { preventForcedDrop: true } }),
    arme(provision, 'Provision de test', { categorie: 'trapping', damage: null }),
    arme('fleche', 'Flèche de test', { categorie: 'ammunition', packSize: 12, damage: null }),
    arme('mains-nues', 'Mains nues de test', { unarmed: true, damage: { flat: 0, plusBF: true } }),
    arme('fleche', 'Flèche de test', { categorie: 'ammunition', packSize: 12, damage: null }),
  ],
  'qualities.json': [{
    id: 'perforante', type: 'qualities', label: 'Atout de perforation', polarite: 'atout', subType: 'arme', source,
    passive: [{ op: 'armourPierce', amount: 2, bypass: 'nonMetal' }],
  }],
  'regles.json': [{
    id: 'retenue-du-gantelet-verrouille', type: 'regles', label: 'Retenue de test', desc: '', source,
    rangees: [{ id: 'retenue', label: 'Retenue de test', famille: 'circonstance', value: -15 }], roundsDeRetenue: 2,
  }],
  'spells.json': [priereDeTest(benediction, 'beni', 7), priereDeTest(invocation, 'invocation', 13)],
});

export function hero(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'Cobaye', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 45, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 38, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [],
    ...p,
  }) as Combatant;
}
