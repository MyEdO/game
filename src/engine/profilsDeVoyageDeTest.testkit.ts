/**
 * Les profils de voyage d'une fixture (MyEdO/game#6498), posés par le seam du catalogue (`catalogueDeTest`), leurs ids
 * frappés par `idDeFixtureSousCatalogue` :
 * - l'Empire, par défaut : groupe lent (Mouvement ≤ 3) + la règle `voyage-etapes-groupe-lent`, puis tous en selle à
 *   Mouvement ≥ 6 : moitié (EDOC 08 l.25) ;
 * - la jungle : groupe lent + 1, puis Mouvement ≥ 6 : − 1 (la forme de Lustria 83 l.15) ;
 * - l'ajout d'abord et la moitié d'abord : en selle, + 1 et moitié, dans un ordre puis dans l'autre.
 */
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { ProfilDeVoyage } from './travelStages';

const VIDE = catalogueDeTest({});

/** L'id de profil de voyage `id` d'une fixture. */
const profilDeTest = (id: string) => idDeFixtureSousCatalogue('profilDeVoyage', id, undefined, VIDE);

export const EMPIRE = profilDeTest('empire-de-fixture');
export const JUNGLE = profilDeTest('jungle-de-fixture');
export const AJOUT_D_ABORD = profilDeTest('ajout-d-abord-de-fixture');
export const MOITIE_D_ABORD = profilDeTest('moitie-d-abord-de-fixture');

const source = { book: 'ennemi-dans-l-ombre-compagnon', page: 31 };
type Modificateur = ProfilDeVoyage['modificateurs'][number];
const lent: Modificateur['quand'] = { kind: 'mouvementDuGroupe', op: '<=', value: 3 };
const ajoutDuGroupeLent: Modificateur = { quand: lent, effet: { ajoute: { rule: 'voyage-etapes-groupe-lent' } } };
const moitie: Modificateur = { quand: { kind: 'all', of: [{ kind: 'groupeEnSelle' }, { kind: 'mouvementDuGroupe', op: '>=', value: 6 }] }, effet: { divise: 2 } };
const unEnSelle: Modificateur = { quand: { kind: 'groupeEnSelle' }, effet: { ajoute: 1 } };
const moitieEnSelle: Modificateur = { quand: { kind: 'groupeEnSelle' }, effet: { divise: 2 } };

/** Le document des profils de la fixture ; l'Empire est le profil par défaut. */
export const LIVRE_DES_PROFILS = {
  'profils-de-voyage.json': [
    { type: 'profils-de-voyage', id: EMPIRE, label: 'Empire', source, parDefaut: true, modificateurs: [ajoutDuGroupeLent, moitie] },
    { type: 'profils-de-voyage', id: JUNGLE, label: 'Jungle', source, modificateurs: [
      { quand: lent, effet: { ajoute: 1 } },
      { quand: { kind: 'mouvementDuGroupe', op: '>=', value: 6 }, effet: { ajoute: -1 } },
    ] },
    { type: 'profils-de-voyage', id: AJOUT_D_ABORD, label: 'Ajout d’abord', source, modificateurs: [unEnSelle, moitieEnSelle] },
    { type: 'profils-de-voyage', id: MOITIE_D_ABORD, label: 'Moitié d’abord', source, modificateurs: [moitieEnSelle, unEnSelle] },
  ],
} satisfies LivreDeTest;

/** Le catalogue `cat`, ses profils de voyage remplacés par ceux de la fixture. */
export const avecLesProfils = (cat: Catalogue): Catalogue => {
  const { regles, ...documents } = livreDe(cat);
  return composer({ ...documents, ...LIVRE_DES_PROFILS }, { regles: regles ?? {} });
};

/** Le profil `id` de la fixture, lu sous `cat` (`avecLesProfils`). */
export const profilDe = (id: string, cat: Catalogue): ProfilDeVoyage => garanti(entreeDe('profilsDeVoyage', id, cat), id, 'profil de voyage de fixture');
