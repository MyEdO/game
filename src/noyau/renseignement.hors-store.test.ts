/**
 * CE QU'ON SAIT D'UNE GARNISON (MyEdO/game#7710) : au vrai où l'on se tient, ailleurs ce qu'on en a vu, ce qu'on nous en a dit ou ce que le pays répète ;
 * et nul lecteur, ni la fiche ni l'IA, n'en dit plus.
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../hote/partie';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { dayIndex } from '../engine/clock';
import { deJours, fermer, garnison, groupeDe, partie, rouverte, sousLesFactionsDeTest, tour } from '../bancDeLaGarde.testkit';
import { compagnieParId } from './compagnies';
import type { Jeu } from './etat';
import { gardeEnVue } from './gardeEnVue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garnisonsAApprendre, gardesSues, nombresDits, observatrice, ordreDeGrandeur } from './renseignement';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { A, B, CONQUERANTS, D, jouerLesOps, poserSous } from './tourDeCampagne.testkit';

sousLesFactionsDeTest();

const JOUR = deJours(1), MOIS = deJours(33);
const etat = (o: PartieAuGroupe) => o.partie.etat();
const sait = (o: PartieAuGroupe, id: string, lieu: string) => gardesSues(etat(o), observatrice(etat(o), id as never))(lieu as never);
/** `o` rouverte, le lieu `lieu` gardé par `hommes` hommes sans que nul l'ait dit. */
const enSilence = (o: PartieAuGroupe, lieu: string, hommes: number, sous: ReturnType<typeof deJours>) =>
  rouverte(o, (s: Jeu) => ({ worldMap: { ...s.worldMap!, places: s.worldMap!.places.map((p) => (p.id === lieu ? { ...p, effectif: garnison(hommes) } : p)) } }), sous);

interface Pays { sous?: ReturnType<typeof deJours>; regles?: Record<string, boolean>; profil?: string }
/** A à la ligue, B et D à la guilde, 340 hommes en B, une compagnie de la ligue en A, un tour passé. */
function pays({ sous = JOUR, regles = {}, profil }: Pays = {}): { o: PartieAuGroupe; ligue: string } {
  const o = partie({ [A]: garnison(12), [B]: garnison(340), [D]: garnison(7) }, { sous, regles, tenants: { [A]: LIGUE, [B]: GUILDE, [D]: GUILDE } });
  const ligue = poserSous(o, 'Ligue', ['l'], A, LIGUE, profil);
  tour(o);
  return { o, ligue };
}

describe('ce qu’une compagnie sait d’une garde', () => {
  it('au vrai chez les siens, l’ordre de grandeur que le pays répète ailleurs ; tout au vrai sous la règle éteinte', () => {
    const { o, ligue } = pays(), { o: eteinte, ligue: autre } = pays({ regles: { renseignement: false } });
    fermer(o, () => fermer(eteinte, () => {
      expect([A, B].map((l) => sait(o, ligue, l))).toMatchObject([{ hommes: 12, dOu: 'vue' }, { hommes: 400, dOu: 'notoire' }]);
      expect(sait(eteinte, autre, B)).toMatchObject({ hommes: 340, dOu: 'vue' });
    }));
  });

  it('une place vidée trompe le pays jusqu’au mois nouveau ; qui s’y rend le voit, et s’en souvient', () => {
    const { o, ligue } = pays();
    const vide = enSilence(o, B, 3, JOUR);
    fermer(vide, () => {
      expect(sait(vide, ligue, B)?.hommes).toBe(400);
      const groupe = groupeDe(vide);
      jouerLesOps(vide, { op: 'deplacerCompagnie', compagnie: { id: groupe }, vers: { lieu: { id: B } } } as never);
      expect(sait(vide, groupe, B)).toMatchObject({ hommes: 3, dOu: 'vue' });
      tour(vide);
      jouerLesOps(vide, { op: 'deplacerCompagnie', compagnie: { id: groupe }, vers: { lieu: { id: A } } } as never);
      expect(sait(vide, groupe, B)).toMatchObject({ hommes: 3, dOu: 'dite', jour: dayIndex(etat(vide).gameTime) });
    });
    const unMois = enSilence(pays({ sous: MOIS }).o, B, 3, MOIS);
    fermer(unMois, () => {
      tour(unMois);
      expect(sait(unMois, etat(unMois).compagnies.find((c) => c.faction === LIGUE)!.id, B)).toMatchObject({ hommes: 3, dOu: 'notoire' });
    });
  });

  it('le bruit d’une garnison naît quand elle a changé d’un tiers ; faux, il est aussi rond que vrai', () => {
    const { o, ligue } = pays();
    const vide = enSilence(o, B, 90, JOUR), stable = enSilence(pays().o, B, 310, JOUR);
    fermer(vide, () => fermer(stable, () => {
      expect(garnisonsAApprendre(etat(vide), ligue as never).map(({ lieu, hommes }) => [lieu, hommes])).toEqual([[B, 90]]);
      expect(garnisonsAApprendre(etat(stable), etat(stable).compagnies.find((c) => c.faction === LIGUE)!.id)).toEqual([]);
      const { vrai, faux } = nombresDits({ hommes: 400, jour: 0, dOu: 'notoire' }, 90, catalogueDuProcessus());
      expect([vrai, faux.includes(vrai), faux.every((n) => n === ordreDeGrandeur(n))]).toEqual([90, false, true]);
    }));
  });
});

describe('nul lecteur n’en dit plus (MyEdO/game#7710)', () => {
  it('deux mondes qui ne diffèrent que par une garnison ignorée donnent la même fiche et le même ordre à l’IA', () => {
    const sous = { ...JOUR, profilsDeCompagnie: { ...JOUR.profilsDeCompagnie, conquerants: { ...CONQUERANTS, ordres: { ...CONQUERANTS.ordres!, rapportMin: 0.5 } } } };
    const lus = [340, 2].map((hommes) => {
      const { o, ligue } = pays({ sous, profil: 'conquerants' });
      const p = enSilence(o, B, hommes, sous);
      return fermer(p, () => {
        const { sue, postes } = gardeEnVue(etat(p), B as never);
        expect(compagnieParId(etat(p), ligue as never)?.position?.lieu, 'la ligue n’a pas bougé').toBe(A);
        return { sue, postes, ordre: ordreDeLIA(etat(p), ligue as never) };
      });
    });
    expect(lus[0]).toEqual(lus[1]);
    expect(lus[0].sue).toMatchObject({ hommes: 400, notoire: true });
  });
});
