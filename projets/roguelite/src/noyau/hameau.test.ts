import { beforeAll, describe, expect, it } from 'vitest';
import {
  achatALEchoppe,
  auHameau,
  mouvementDeBourse,
  nouvelleRecrue,
  poserLesReglesDuRoguelite,
  prixDAchat,
  toBrass,
  totalDesBourses,
  HAMEAU,
  type Combatant,
} from './index';
import { estUtile, PROFILS } from '../jeu';
import { t } from '../../../../src/i18n';

beforeAll(() => poserLesReglesDuRoguelite());

const recrueDu = (graine: number, carriere: string) => nouvelleRecrue(graine, carriere, 'humains-reiklander', PROFILS.find((p) => p.id === carriere)!.identite, estUtile);
const groupe = () => [recrueDu(41, 'soldat'), recrueDu(42, 'chasseur'), recrueDu(43, 'ratier')];
/** Les sous de cuivre de la bourse du héros `c`. */
const sous = (c: Combatant) => toBrass(totalDesBourses([c]));
/** Le `groupe` tel que le comptoir du hameau le rend après un mouvement de `brass` sous de sa bourse. */
const auComptoir = (g: Combatant[], brass: number) => { const c = mouvementDeBourse(brass); return auHameau(g, c.gestes, 1, { ...HAMEAU, entites: c.entites }).groupe; };

describe('le comptoir du hameau (op `money` au groupe)', () => {
  it('un gain se répartit par tête, le reste au premier du groupe', () => {
    expect(auComptoir(groupe(), 100).map(sous)).toEqual([34, 33, 33]);
  });

  it('un paiement couvert se tire des bourses dans l’ordre du groupe ; un paiement que le groupe ne couvre pas ne débite personne', () => {
    const riches = auComptoir(groupe(), 300);
    expect(auComptoir(riches, -150).map(sous)).toEqual([0, 50, 100]);
    expect(auComptoir(riches, -301).map(sous)).toEqual([100, 100, 100]);
  });
});

describe('l’échoppe du hameau (le marchand du noyau à rayon)', () => {
  it('l’achat se paie par la cotisation, va au premier du groupe, et la partie se ferme sans rejouer la validation refusée', () => {
    const prix = toBrass(prixDAchat('arme-simple', 10)!);
    const [acheteur, ...autres] = groupe();
    const riches = auComptoir(autres, prix);
    const echoppe = achatALEchoppe({ archetype: 'armurier', rayon: ['arme-simple'], majoration: 10 }, 'arme-simple');
    const armes = (c: Combatant) => (c.items ?? []).filter((i) => i.trappingId === 'arme-simple').length;
    const avant = [acheteur, ...riches];
    const r = auHameau(avant, echoppe.gestes, 2, { ...HAMEAU, entites: echoppe.entites });
    expect(r.groupe.map(sous)).toEqual([0, 0, 0]);
    expect(r.groupe.map(armes)).toEqual(avant.map((c, i) => armes(c) + (i === 0 ? 1 : 0)));
    expect(r.journal).not.toContain(t('jet.ferme.rienARepartir'));
  });
});
