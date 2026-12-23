/** Une mine du Reikland, du filon à l'Événement, par les gestes du jeu. Salzenmund 65 l.35-151 ; MyEdO/game#7472 */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { domainesDeLaPartie } from '../../../src/hote/domaines';
import { CO, mineDuMonde, type DesDeLaMine } from '../../../src/noyau/mine.testkit';
import { parseProject } from '../../../src/noyau/worldMap';
import projet from '../chroniques-projet.json';

const catalogue = composerLeJeu({ regles: {} });
const { worldMap } = parseProject(structuredClone(projet), catalogue);
const terrain = (lieu = 'ubersreik') => mineDuMonde(worldMap, catalogue, lieu);

const ouverte = (lieu?: string) => {
  const mine = terrain(lieu);
  mine.prospecter();
  return mine;
};

describe('le filon', () => {
  it('la taille suit le DR, l’échec n’ouvre rien', () => {
    const taille = (dr: number) => { const mine = terrain(); mine.prospecter(dr); return mine.service()?.niveau; };
    expect([6, 5, 3, 1, -1].map(taille)).toEqual([4, 3, 2, 1, undefined]);
  });

  it('un DR de −4 fait tomber le prospecteur', () => {
    const coute = (dr: number) => terrain().prospecter(dr, 8).blessures;
    expect(coute(-1)).toBe(0);
    expect(coute(-4)).toBeGreaterThan(0);
  });

  it('les deux semaines de plus coûtent une Activité, proposées s’il en reste', () => {
    expect([1, 3].map((semaines) => terrain().prospecter(6, 1, semaines).activites)).toEqual([1, 2]);
  });
});

describe('le personnel et l’équipement', () => {
  it('se paient à l’embauche, une pièce d’équipement ne s’achète qu’une fois', () => {
    const mine = ouverte();
    const avant = mine.bourse();
    mine.prendre('embaucher-cinq-mineurs', 'embaucher-alchimiste', 'installer-monte-charge');
    expect(avant - mine.bourse()).toBe(5 * 1.5 * CO + 20 * CO);
    expect(mine.marques()).toEqual({ mineurs: 5, alchimiste: 1, 'monte-charge': 1 });
    expect(mine.refus('installer-monte-charge')).toMatchObject({ motif: 'accesReserve' });
    mine.prendre('diriger');
    const affichee = domainesDeLaPartie(mine.etat()).find((d) => d.id === 'ubersreik')!.etablissements.find((e) => e.id === 'mine')!;
    expect(Object.fromEntries(affichee.faits.map((f) => [f.libelle, f.valeur]))).toMatchObject({ Niveau: '4', 'Places libres': '15', Mineurs: '5', 'Monte-charge': 'Oui', 'Dirigée par son propriétaire': 'encore 1 interlude' });
  });

  it('la semaine paie le minerai, les 10 pistoles de surplus par mineur, moins les salaires', () => {
    const mine = ouverte();
    mine.prendre('embaucher-cinq-mineurs', 'embaucher-alchimiste', 'installer-monte-charge');
    const avant = mine.bourse();
    mine.semaines(1);
    mine.interlude({ de: 25 });
    expect(mine.bourse() - avant).toBe((25 - 5) * CO + 2 * 5 * 120 - 5 * 1.5 * CO - 6 * CO);
  });
});

describe('les Événements du mois', () => {
  type Marques = Partial<Record<string, number>>;
  /** Les marques qui restent, et ce que la bourse a perdu, après l'Événement `d100` d'une mine à `marques`. */
  const evenements = (lieu?: string) => {
    const mine = ouverte(lieu);
    return (d100: number, marques: Marques, des: Omit<DesDeLaMine, 'evenement'> = {}) => {
      mine.poser(marques);
      const avant = mine.bourse();
      mine.interlude({ ...des, evenement: d100 });
      const rendu = { niveau: mine.service()?.niveau, marques: mine.marques(), perdu: avant - mine.bourse() };
      mine.clore();
      return rendu;
    };
  };

  it('chaque rangée se joue, mine nue ou protégée, Tests réussis ou ratés', () => {
    const apres = evenements();
    const protegee = { mineurs: 6, contremaitre: 1, ingenieur: 1, alchimiste: 1, avocat: 1, soufflets: 1, canaris: 1, 'monte-charge': 1, fortification: 1, pompes: 1, guilde: 1, gestion: 1 };
    for (const d100 of [1, 51, 54, 56, 66, 69, 75, 79, 84, 88, 91, 95, 98, 100]) for (const marques of [{}, { mineurs: 6, gestion: 1 }, protegee]) for (const des of [{ dr: 6, de: 1 }, { dr: -2, de: 7 }]) {
      expect(() => apres(d100, marques, des), `${d100} ${JSON.stringify(des)}`).not.toThrow();
    }
  }, 60_000);

  it('le filon s’épuise d’un rang, une nouvelle veine fait place à cinq mineurs', () => {
    const apres = evenements();
    expect(apres(51, {}).niveau).toBe(3);
    expect(apres(100, {}).marques).toEqual({ veine: 5 });
  });

  it('l’inondation emporte des mineurs et ferme la mine, sauf pompée', () => {
    const apres = evenements();
    expect(apres(56, { mineurs: 6 }, { de: 60 }).marques).toEqual({ chomage: 1 });
    expect(apres(56, { mineurs: 6, pompes: 1 }, { de: 60 }).marques).toEqual({ mineurs: 6, pompes: 1 });
  });

  it('une mine attaquée sans personne ni guilde se perd', () => {
    const apres = evenements();
    expect(apres(69, { mineurs: 2 }, { de: 2 }).niveau).toBeUndefined();
    expect(apres(69, { mineurs: 2, guilde: 1 }, { de: 2 }).niveau).toBe(4);
  });

  it('sans licence où il en faut une, l’imbroglio confisque la mine et l’amende tombe', () => {
    const apres = evenements('auerswald');
    expect(apres(75, { mineurs: 2 })).toMatchObject({ niveau: undefined, perdu: 20 * CO });
    expect(apres(75, { mineurs: 2, licence: 1 })).toMatchObject({ niveau: 4, perdu: 0, marques: { proces: 1, 'titre-conteste': 1 } });
  });

  it('la grève refusée arrête la mine, le Test de Commandement réussi l’évite, la guilde l’ignore', () => {
    const apres = evenements();
    expect(apres(79, { mineurs: 2 }, { dr: 1 }).marques).toEqual({ mineurs: 2 });
    expect(apres(79, { mineurs: 2 }, { dr: -1 }).marques).toEqual({ mineurs: 2, augmentation: 1 });
    expect(apres(79, { mineurs: 2, augmentation: 1 }, { dr: -1 }).marques).toEqual({ mineurs: 2, augmentation: 2 });
    expect(apres(79, { mineurs: 2, guilde: 1 }, { dr: -1 }).marques).toEqual({ mineurs: 2, guilde: 1 });
  });

  it('la grève et le voleur partent avec le dernier employé', () => {
    const apres = evenements();
    expect(apres(91, { mineurs: 1, greve: 1, voleur: 1, 'vol-recent': 1 }).marques).toEqual({});
    expect(apres(91, { mineurs: 1, greve: 1, voleur: 1, avocat: 1 }).marques).toEqual({ voleur: 1, avocat: 1 });
  });

  it('l’éboulement ferme la mine une semaine et ensevelit des mineurs quand l’étayage échoue', () => {
    const apres = evenements();
    expect(apres(95, { mineurs: 6 }, { dr: 1 }).marques).toEqual({ mineurs: 6, deblaiement: 1 });
    expect(apres(95, { mineurs: 6 }, { dr: -1, de: 20 }).marques).toEqual({ mineurs: 6, deblaiement: 1 });
    expect(apres(95, { mineurs: 6 }, { dr: -1, de: 31 }).marques).toEqual({ deblaiement: 1 });
  });
});
