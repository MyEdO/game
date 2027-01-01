import { EMPTY_FLOW } from '../../../../src/noyau/index';
import { describe, expect, it } from 'vitest';
import {
  achatALEchoppe,
  agirAuComptoir,
  argentAuGroupe,
  fromBrass,
  prixDAchat,
  toBrass,
  totalDesBourses,
  HAMEAU,
  type Combatant,
  type FlowDeScene,
  type Prix,
} from './index';
import { JEU_DU_ROGUELITE, piloterLaPartie } from './partie';
import { auHameau, ouvrirLeBancDuHameau } from '../noyau.testkit';
import { groupeDeTrois } from '../jeu/groupe.testkit';
import { t } from '../../../../src/i18n';
import { composerLeJeu } from '../../../../src/hote/catalogue';
import { humanizeRefus } from './';

const groupe = () => groupeDeTrois(41);
/** Les sous de cuivre de la bourse du héros `c`. */
const sous = (c: Combatant) => toBrass(totalDesBourses([c]));
/** Le groupe et le journal tels que le comptoir du hameau les rend après `flow`, payé `prix`. */
function auComptoir(g: Combatant[], flow: FlowDeScene, prix?: Prix): ReturnType<typeof agirAuComptoir> {
  const o = ouvrirLeBancDuHameau(g);
  try {
    const pilote = piloterLaPartie(o, () => {});
    pilote.recevoir(o.lancement);
    pilote.pomper();
    return agirAuComptoir(o, flow, undefined, prix);
  } finally { o.partie.fermer(); }
}
const aCredit = (g: Combatant[], brass: number) => auComptoir(g, argentAuGroupe(brass)).groupe;
const service = (brass: number): Prix => ({ montant: { brass }, payeur: 'groupe' });

describe('le comptoir du hameau (op `money` au groupe, `prix` du service)', () => {
  it('un gain se répartit par tête, le reste au premier du groupe', () => {
    expect(aCredit(groupe(), 100).map(sous)).toEqual([34, 33, 33]);
  });

  it('un prix couvert se tire des bourses avant le service ; un prix que le groupe ne couvre pas refuse le service sans débiter personne', () => {
    const riches = aCredit(groupe(), 300);
    expect(auComptoir(riches, EMPTY_FLOW, service(150)).groupe.map(sous)).toEqual([50, 50, 50]);
    const refuse = auComptoir(riches, EMPTY_FLOW, service(301));
    expect(refuse.groupe.map(sous)).toEqual([100, 100, 100]);
    expect(refuse.journal).toContain(humanizeRefus({ motif: 'bourseInsuffisante', cout: fromBrass(301) }));
  });

  it('une perte se prend sur ce que les bourses tiennent', () => {
    expect(aCredit(aCredit(groupe(), 300), -301).map(sous)).toEqual([0, 0, 0]);
  });
});

describe('l’échoppe du hameau (le marchand du noyau à rayon)', () => {
  it('l’achat se paie par la cotisation, va au premier du groupe, et la partie se ferme sans rejouer la validation refusée', () => {
    const prix = toBrass(prixDAchat('arme-simple', 10, composerLeJeu(JEU_DU_ROGUELITE.composition))!);
    const [acheteur, ...autres] = groupe();
    const riches = aCredit(autres, prix);
    const echoppe = achatALEchoppe({ archetype: 'armurier', rayon: ['arme-simple'], majoration: 10 }, 'arme-simple');
    const armes = (c: Combatant) => (c.items ?? []).filter((i) => i.trappingId === 'arme-simple').length;
    const avant = [acheteur, ...riches];
    const r = auHameau(avant, echoppe.gestes, 2, { ...HAMEAU, entites: echoppe.entites });
    expect(r.groupe.map(sous)).toEqual([0, 0, 0]);
    expect(r.groupe.map(armes)).toEqual(avant.map((c, i) => armes(c) + (i === 0 ? 1 : 0)));
    expect(r.journal).not.toContain(t('refus.jetFerme.rienARepartir'));
  });
});
