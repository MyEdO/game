/** Une mine du Reikland, du filon à l'Événement, par les gestes du jeu. Salzenmund 65 l.35-151 ; MyEdO/game#7472 */
import { describe, expect, it } from 'vitest';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { domainesDeLaPartie } from '../../../src/hote/domaines';
import { zonesDeLEcran } from '../../../src/hote/ecran';
import { fenetreADessiner } from '../../../src/hote/gestes';
import { texteAuJournal } from '../../../src/hote/journal';
import { projeter } from '../../../src/hote/projection';
import { CO, mineDuMonde, type DesDeLaMine } from '../../../src/noyau/mine.testkit';
import { entreeDe } from '../../../src/data/schemas/catalogue/catalogue';
import { conscienceDe } from '../../../src/engine/gages';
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

  it.each([[-6, 'Ungor'], [-7, 'Gobelin'], [-8, 'Nain']] as const)('à %i DR, le groupe fuit : %s aux trousses, 1d10 Blessures à qui est rejoint', (dr, bande) => {
    const [rejoint, seme] = [terrain(), terrain()];
    for (const mine of [rejoint, seme]) mine.sansMJ();
    const fuite = rejoint.prospecter(dr, 1, 1, 99);
    expect(fuite.blessures).toBeGreaterThan(0);
    expect(seme.prospecter(dr, 1, 1, 1).blessures).toBe(0);
    expect(fuite.poursuivants.join()).toContain(bande);
    expect(rejoint.service()).toBeUndefined();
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

describe('la Conscience professionnelle des mineurs (AA 09 l.450-471)', () => {
  /** Une mine de cinq mineurs tirés à `conscience`, après les offres `offres`, au DR `dr`. */
  const equipe = (conscience: number, dr = 1, ...offres: string[]) => {
    const mine = ouverte();
    for (const offre of offres) mine.prendreAux({ de: 1, dr }, offre);
    mine.prendreAux({ de: conscience, dr }, 'embaucher-cinq-mineurs');
    return mine;
  };
  /** Ce que rapporte la semaine de `mine`, chaque mineur à l'œuvre au minerai moyen. */
  const semaine = (mine: ReturnType<typeof equipe>) => {
    const avant = mine.bourse();
    mine.semaines(1);
    mine.interlude({ de: 25 });
    return mine.bourse() - avant;
  };

  it.each([
    [1, { mineurs: 5 }], [40, { mineurs: 5 }], [41, { 'mineurs-aux-jours-chomes': 5 }], [56, {}], [72, { 'mineurs-exigeants': 5 }],
    [73, { 'mineurs-tire-au-flanc': 5 }], [86, { mineurs: 5 }], [90, { 'mineurs-a-surveiller': 5 }], [100, { 'mineurs-a-surveiller': 5 }],
  ] as const)('au d100 %i, l’équipe est %j', (conscience, marques) => {
    expect(equipe(conscience).marques()).toEqual(marques);
  });

  it('les gages des marques suivent la paie des rangées qu’elles reçoivent', () => {
    const { marques } = entreeDe('lieuxServices', 'mine', catalogue)!;
    const salaire = (id: string) => marques!.find((m) => m.id === id)?.exploitation?.find((l) => l.id === 'salaire')?.montant;
    const paies = marques!.flatMap((m) => (m.consciences ?? []).flatMap(({ rangees, marque }) => rangees.map((id) => [salaire(marque), -360 * (conscienceDe(id, catalogue)?.paiePct ?? 100) / 100])));
    expect(paies).toHaveLength(5);
    for (const [ecrit, attendu] of paies) expect(ecrit).toBe(attendu);
  });

  it('les gages suivent les exigences', () => {
    expect([1, 41, 61].map((d100) => semaine(equipe(d100)))).toEqual([360, 450, 396].map((gages) => 20 * CO - 5 * gages));
  });

  it('le tire-au-flanc n’extrait rien, sauf commandé, le mineur à surveiller sauf sous l’œil du propriétaire', () => {
    const PAYES_A_RIEN = -5 * 360, A_L_OEUVRE = 20 * CO - 5 * 360;
    const commande = (dr: number) => { const mine = equipe(73); mine.prendreAux({ dr }, 'mettre-au-travail'); return semaine(mine); };
    expect([semaine(equipe(73)), commande(-1), commande(1)]).toEqual([PAYES_A_RIEN, PAYES_A_RIEN, A_L_OEUVRE]);
    expect([semaine(equipe(96)), semaine(equipe(96, 1, 'diriger'))]).toEqual([PAYES_A_RIEN, A_L_OEUVRE]);
  });

  it('le contremaître rend toute l’équipe productive, l’escroc compris (Salzenmund 65 l.77)', () => {
    expect([57, 73, 96].map((d100) => semaine(equipe(d100, 1, 'embaucher-contremaitre')))).toEqual(Array(3).fill(20 * CO - 5 * 360 - 12 * CO));
  });

  it('chaque spécialiste tire la sienne : l’escroc s’en va, l’exigeant se paie 10 % de plus', () => {
    const seul = (offre: string, de: number) => { const mine = ouverte(); mine.prendreAux({ de }, offre); return [Object.keys(mine.marques()), semaine(mine)]; };
    for (const [marque, gages] of [['contremaitre', 12 * CO], ['ingenieur', 6 * CO], ['alchimiste', 6 * CO], ['avocat', 864]] as const)
      expect([1, 61, 56].map((de) => seul(`embaucher-${marque}`, de)), marque).toEqual([[[marque], -gages], [[marque], -Math.round(gages * 1.1)], [[], 0]]);
  });

  it('le caractère est au MJ : au joueur, la fiche et le journal ne comptent que des mineurs, ses offres ne trahissent personne', () => {
    const mine = equipe(73);
    const fiche = () => domainesDeLaPartie(mine.etat()).find((d) => d.id === 'ubersreik')!.etablissements.find((e) => e.id === 'mine')!.faits;
    const faits = () => fiche().map((f) => `${f.libelle} ${f.valeur}`);
    const lignes = () => mine.etat().journal.flatMap((e) => texteAuJournal(e, mine.etat()) ?? []);
    expect([faits(), lignes().some((l) => l.includes('Tire-au-flanc'))]).toEqual([expect.arrayContaining(['Mineurs tire-au-flanc 5']), true]);
    mine.sansMJ();
    expect(faits()).toContain('Mineurs 5');
    expect([...faits(), ...lignes()].filter((l) => /tire-au-flanc|surveiller|payés|Conscience/i.test(l))).toEqual([]);
    for (const conscience of [1, 73]) expect(['mettre-au-travail', 'congedier-les-improductifs'].map((o) => equipe(conscience).refus(o))).toEqual([null, null]);
  });

  it('l’écran du lieu montre l’état de la mine, ses offres en gestes seulement', () => {
    const mine = equipe(1);
    mine.etat().ouvrirLeLieu();
    const s = mine.etat();
    const corps = zonesDeLEcran(s, projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(s), null, null, [])['fenetre.corps'];
    const domaine = JSON.stringify(corps.find((e) => e.id === 'domaine/ubersreik'));
    expect(domaine).toContain('"Mineurs"');
    expect(domaine).not.toContain('Embaucher');
    expect(JSON.stringify(corps)).toContain('Embaucher un mineur');
  });

  it('sans MJ, aucun dé ne s’ouvre', () => {
    const mine = ouverte();
    mine.sansMJ();
    mine.etat().prendreLOffre('mine' as never, 'embaucher-cinq-mineurs' as never);
    expect(mine.etat().pendingCascade).toBeNull();
  });

  it('les improductifs se congédient sans les autres', () => {
    const mine = equipe(73);
    mine.prendre('embaucher-cinq-mineurs', 'congedier-les-improductifs');
    expect(mine.marques()).toEqual({ mineurs: 5 });
    mine.prendre('congedier-les-mineurs');
    expect(mine.refus('congedier-les-improductifs')).toMatchObject({ motif: 'accesReserve' });
  });

  it('règle éteinte, aucun mineur ne la tire', () => {
    const mine = mineDuMonde(worldMap, composerLeJeu({ regles: { 'conscience-professionnelle': false } }), 'ubersreik');
    mine.prospecter();
    mine.prendreAux({ de: 73 }, 'embaucher-un-mineur');
    expect(mine.marques()).toEqual({ mineurs: 1 });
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

  it('tout mineur compte, quelle que soit sa Conscience professionnelle', () => {
    const apres = evenements();
    expect(apres(79, { 'mineurs-exigeants': 2 }, { dr: -1 }).marques).toEqual({ 'mineurs-exigeants': 2, augmentation: 1 });
    expect(apres(56, { mineurs: 1, 'mineurs-a-surveiller': 2 }, { de: 60 }).marques).toEqual({ chomage: 1 });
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
