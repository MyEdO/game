/**
 * LA RÉGIE DES LIEUX ET LEURS CHANTIERS (MyEdO/game#6075) : ce que rapporte un lieu paie sa garnison, entière, à demi ou plus du tout ; une faction, une compagnie et un
 * conseil y bâtissent, et ce qui se dresse produit, remplit les greniers et défend. ADE II 27 l.42 ; EDOC 027 l.3-9 ; Lustria 86 l.48
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../hote/partie';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { auSiege } from '../hote/geste.testkit';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { statusBudgetBrass, toBrass } from '../engine/money';
import { nombreDHommes } from '../engine/effectifs';
import { prixDeLaConstruction, sortesABatir } from '../engine/constructions';
import type { Gouvernement } from '../data/schemas/grammaire/gouvernement';

import { conditionCtxDe } from './bourseFlow';
import { bourseDuLieu, peutPayer, plafondDuTresor, tresorDe } from './bourseDuLieu';
import { chantierEnVue, constructionsEnVue, refusDeFaireBatir } from './chantierDuLieu';
import { effetsDesConstructions, enceinteDuLieu } from './constructionsDuLieu';
import { heros } from './herosDeRencontre.testkit';
import { chargeDuLieu, peutRecruter } from './regieDesLieux';
import { lireSave, snapshotSave } from './persistance/save';
import { deliberationDe, gouvernementEnPlace } from './villes';
import { marcheDuLieu, placeById, type MapPlace } from './worldMap';
import type { Jeu } from './etat';
import { A, B, D, jouerLesOps, poserSous } from './tourDeCampagne.testkit';
import {
  RESUMEES,
  auLieu,
  deJours,
  faits,
  fermer,
  garnison,
  groupeDe,
  guet,
  milice,
  noms,
  partie,
  puissancesDeLAssaut,
  rouverte,
  rouverteAuLieu,
  sousLesFactionsDeTest,
  tour,
  veille,
} from '../bancDeLaGarde.testkit';

const [GUILDE_DE_TEST, ...AUTRES] = LIVRE_DES_FACTIONS['factions.json'];
sousLesFactionsDeTest([{ ...GUILDE_DE_TEST, penchants: { commerce: 2 } }, ...AUTRES]);

const CAT = catalogueDuProcessus();
const REGIE = { 'regie-des-lieux': true, 'cout-de-la-guerre': true } as const;
const JOUR = deJours(1);
/** Un jour d'un soldat de niveau 2 (Argent 3). LDB 08 */
const PAR_HOMME = statusBudgetBrass('argent', 3);
const VILLAGE: Partial<MapPlace> = { habitants: 900, taille: 2, richesse: 2 };
const etat = (o: PartieAuGroupe) => o.partie.etat();
const lieu = (o: PartieAuGroupe, id: string) => placeById(etat(o).worldMap!, id as never)!;
const sorte = (id: string) => sortesABatir(CAT).find((x) => x.id === id)!;
const tours = (o: PartieAuGroupe, n: number) => { for (let i = 0; i < n; i++) tour(o, ...(etat(o).party.length ? [groupeDe(o)] : [])); };

/** La guilde tient A, village à la garnison de `hommes` soldats, son trésor à `tresor` sous. */
const village = (tresor: number, { hommes = 10, champs = VILLAGE, regles = REGIE }: { hommes?: number; champs?: Partial<MapPlace>; regles?: { 'regie-des-lieux'?: boolean; 'cout-de-la-guerre'?: boolean } } = {}) =>
  rouverte(partie({ [A]: garnison(hommes) }, { sous: JOUR, regles, lieux: { [A]: champs } }), () => ({ tresors: { [GUILDE]: tresor } as Jeu['tresors'] }), JOUR);

describe('la garde d’un lieu se paie', () => {
  it('le trésor de la faction reçoit ce que ses lieux rapportent et paie leurs garnisons ; un lieu sans habitants ne rapporte rien', () => {
    fermerApres(village(100_000, { champs: {} }), (o) => {
      tour(o);
      expect(chargeDuLieu(etat(o), lieu(o, A))).toBe(10 * PAR_HOMME);
      expect(tresorDe(etat(o), GUILDE)).toBe(100_000 - 10 * PAR_HOMME);
    });
    fermerApres(village(50_000), (o) => {
      const plein = Math.min(50_000, plafondDuTresor(etat(o), GUILDE));
      const parJour = plafondDuTresor(etat(o), GUILDE) / 64;
      tour(o);
      const [bati] = faits(o, 'construction');
      expect(tresorDe(etat(o), GUILDE)).toBe(plein + parJour - 10 * PAR_HOMME - prixDeLaConstruction(sorte(bati.construction.id), CAT));
      expect(etat(o).postesDesLieux[A]?.solde).toBeUndefined();
    });
  });

  it('un trésor plein ne grossit plus ; le lieu assiégé ne rapporte rien, et le trésor de sa faction reste entier', () => {
    const plein = fermer1(village(0), (o) => plafondDuTresor(etat(o), GUILDE));
    const apres = (tresor: number, enfermee: boolean) => fermer1(rouverte(village(tresor, { regles: { 'regie-des-lieux': true } }), () => (enfermee ? { postesDesLieux: { [A]: { vivres: { rations: 900, enfermee: true } } } as Jeu['postesDesLieux'] } : {}), JOUR), (o) => {
      tour(o);
      return tresorDe(etat(o), GUILDE) + faits(o, 'construction').reduce((n, f) => n + prixDeLaConstruction(sorte(f.construction.id), CAT), 0);
    });
    expect([apres(2 * plein, false), apres(plein, false), apres(plein, true)]).toEqual([2 * plein, plein + plein / 64, plein]);
  });

  it('un trésor qui ne la couvre qu’à demi la paie à demi', () => {
    const { parJour } = (() => { const o = village(0); return fermer(o, () => ({ parJour: plafondDuTresor(etat(o), GUILDE) / 64 })); })();
    fermerApres(village(0, { hommes: Math.ceil((1.5 * parJour) / PAR_HOMME) }), (o) => {
      tours(o, 2);
      expect(etat(o).postesDesLieux[A]?.solde).toEqual({ demie: true });
      expect(faits(o, 'solde-du-lieu').map((f) => f.etat), 'dit une fois').toEqual(['demie']);
    });
  });

  it('impayée, la garnison attend, se retient ou part, et ne se remplace qu’avec deux semaines de solde d’avance', () => {
    fermerApres(village(0, { champs: {} }), (o) => {
      tour(o);
      expect(etat(o).postesDesLieux[A]?.solde).toEqual({ impayee: { jours: 1 } });
      tours(o, 12);
      expect(auLieu(o, A, 'garnison'), 'nul ne retient sans fin des hommes impayés').toBe(0);
      expect(nombreDHommes(etat(o).postesDesLieux[A]?.manquants, 'garnison')).toBe(10);
      expect(faits(o, 'solde-du-lieu').map((f) => f.etat)).toEqual(expect.arrayContaining(['impayee', 'partie']));
      expect(peutRecruter(etat(o), A, 'garnison')).toBe(false);
      expect(peutRecruter({ ...etat(o), tresors: { [GUILDE]: 10 * PAR_HOMME * 16 } as Jeu['tresors'] }, A, 'garnison')).toBe(true);
    });
  });

  it('sans l’une des deux règles, nulle garnison ne coûte rien', () => {
    for (const regles of [{ 'regie-des-lieux': true }, { 'cout-de-la-guerre': true }] as const) {
      fermerApres(village(0, { regles }), (o) => {
        tours(o, 3);
        expect([auLieu(o, A, 'garnison'), etat(o).postesDesLieux[A]?.solde, faits(o, 'solde-du-lieu').length]).toEqual([10, undefined, 0]);
      });
    }
  });
});

describe('un lieu se bâtit', () => {
  it('la faction qui tient un lieu y bâtit selon ses penchants, d’avance et un chantier à la fois ; la construction se dresse au terme de ses jours, et rapporte', () => {
    fermerApres(village(80_000, { hommes: 1 }), (o) => {
      const avant = plafondDuTresor(etat(o), GUILDE);
      tour(o);
      const [ouverte] = faits(o, 'construction');
      expect(ouverte).toMatchObject({ suite: 'ouverte', lieu: { id: A } });
      const { themes, jours } = sorte(ouverte.construction.id).construction;
      expect(themes.commerce).toBeGreaterThan(0);
      expect(tresorDe(etat(o), GUILDE)).toBeLessThan(avant);
      tours(o, jours + 1);
      expect(faits(o, 'construction').filter((f) => f.suite === 'finie').map((f) => f.construction.id)).toEqual([ouverte.construction.id]);
      expect(lieu(o, A).services?.map((x) => x.kind.id)).toContain(ouverte.construction.id);
      expect(plafondDuTresor(etat(o), GUILDE), 'le lieu rapporte plus').toBeGreaterThan(avant);
    });
  });

  /** Le groupe, riche de `or` couronnes, tient A, village ouvert au bord d'aucun fleuve. */
  const seigneur = (or: number, champs: Partial<MapPlace> = VILLAGE, regles: { 'regie-des-lieux'?: boolean; 'cout-de-la-guerre'?: boolean } = REGIE) => {
    const meneur = withBourseMoney(heros('meneur', 40, []), { gold: or, silver: 0, brass: 0 }, idsDeTest);
    const o = partie({ [A]: garnison(2), [B]: garnison(5) }, { sous: JOUR, regles, lieux: { [A]: champs, [B]: VILLAGE }, party: [meneur] });
    jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: groupeDe(o) }, vers: { lieu: { id: A } } } as never, { op: 'changerDeTenant', lieu: { lieu: { id: A } }, tenant: { compagnie: { id: groupeDe(o) } } } as never);
    etat(o).ouvrirLeLieu();
    return o;
  };
  const batir = (o: PartieAuGroupe, id: string) => auSiege(o, 'faireBatir', [groupeDe(o), id]);
  const avoir = (o: PartieAuGroupe) => toBrass(bourseOf(etat(o).party[0]));

  it('le groupe qui tient un lieu y ordonne une palissade, la paie, et l’attend ; close, elle sauve la partie d’un aller-retour de sauvegarde', () => {
    const o = seigneur(300);
    fermerApres(o, () => {
      const prix = prixDeLaConstruction(sorte('fortification'), CAT);
      expect(enceinteDuLieu(etat(o), lieu(o, A))).toBeUndefined();
      const riche = avoir(o);
      batir(o, 'fortification');
      expect(riche - avoir(o)).toBe(prix);
      expect(chantierEnVue(etat(o), A)).toEqual({ nom: 'Fortification', faits: 0, jours: 20 });
      expect(refusDeFaireBatir(etat(o), groupeDe(o), 'taverne')).toEqual({ motif: 'chantierOuvert' });
    });
    const r = seigneur(300);
    batir(r, 'fortification');
    fermerApres(rouverteAuLieu(r, () => ({}), JOUR), (p) => {
      tours(p, 21);
      expect(etat(p).postesDesLieux[A]?.chantier).toBeUndefined();
      expect(enceinteDuLieu(etat(p), lieu(p, A))).toBeTruthy();
      expect(refusDeFaireBatir(etat(p), groupeDe(p), 'fortification')).toEqual({ motif: 'dejaBati' });
      expect(refusDeFaireBatir(etat(p), groupeDe(p), 'tour-de-guet'), 'derrière l’enceinte bâtie').toBeNull();
    });
  });

  it('derrière une palissade bâtie, un mur ajoute sa Puissance ; des ailes ou un bélier ôtent leur poids aux murs. AA 77 l.7 ; ADE II 29 l.195', () => {
    const debout = (...ids: string[]): Partial<MapPlace> => ({ services: ids.map((id) => ({ id, kind: { id }, ...(id === 'fortification' ? { niveau: 1 } : {}) })) as never });
    const puissances = (batis: string[], assaillants: 'pied' | 'ailes' | 'belier' = 'pied') => {
      const o = partie({ [D]: garnison(20) }, { sous: RESUMEES, regles: { 'regie-des-lieux': true }, lieux: { [D]: debout(...batis) } });
      const ligue = poserSous(o, 'Ligue', noms(15, 'l'), D, LIGUE, undefined);
      if (assaillants === 'belier') etat(o).ajouterLaPossession({ nature: 'engin', trappingId: 'belier-ade2', ownerId: 'l0', location: { kind: 'avec-son-proprietaire' }, items: [] });
      const aile = (c: Jeu['compagnies'][number]) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, traits: [...m.heros.traits ?? [], { id: 'vol' as never }] } })) });
      return puissancesDeLAssaut(assaillants === 'ailes' ? rouverte(o, (s) => ({ compagnies: s.compagnies.map((c) => (c.id === ligue ? aile(c) : c)) }), RESUMEES) : o, ligue);
    };
    const [palissade, mur, ailes, belier] = [puissances(['fortification']), puissances(['fortification', 'mur-d-enceinte']), puissances(['fortification'], 'ailes'), puissances(['fortification'], 'belier')];
    expect(mur).toEqual([palissade[0], palissade[1] + 10]);
    for (const [assaut, garde] of [ailes, belier]) {
      expect(assaut).toBeGreaterThan(palissade[0]);
      expect(garde).toBeLessThan(palissade[1]);
    }
  });

  it('chaque refus se dit : la règle éteinte, le lieu d’un autre, la bourse ; l’écran tait ce que le lieu ne peut porter', () => {
    fermerApres(seigneur(300, VILLAGE, {}), (o) => {
      expect(refusDeFaireBatir(etat(o), groupeDe(o), 'taverne')).toEqual({ motif: 'regleEteinte', regle: { id: 'regie-des-lieux' } });
      expect(constructionsEnVue(etat(o), lieu(o, A))).toBeNull();
    });
    fermerApres(seigneur(60), (o) => {
      expect(refusDeFaireBatir(etat(o), groupeDe(o), 'taverne')).toBeNull();
      expect(refusDeFaireBatir(etat(o), groupeDe(o), 'auberge')?.motif).toBe('bourseInsuffisante');
      const { offres, debout } = constructionsEnVue(etat(o), lieu(o, A))!;
      expect(debout).toEqual([]);
      expect(offres!.map((x) => x.id)).toEqual(expect.arrayContaining(['taverne', 'auberge', 'tour-de-guet', 'fortification']));
      expect(offres!.filter((x) => ['quai', 'universite', 'poste-du-guet'].includes(x.id)), 'ni fleuve, ni grande ville, ni Guet').toEqual([]);
      expect(constructionsEnVue(etat(o), lieu(o, B))!.offres, 'le lieu d’un autre').toBeNull();
      const ailleurs = { ...etat(o), compagnies: etat(o).compagnies.map((c) => (c.id === groupeDe(o) ? { ...c, position: { lieu: B } } : c)) };
      expect(refusDeFaireBatir(ailleurs, groupeDe(o), 'taverne')?.motif).toBe('lieuNonCommande');
    });
  });

  /** `o` rouverte, le chantier de `id` à A à son dernier jour, puis un tour. */
  const achever = (o: PartieAuGroupe, id: string): PartieAuGroupe => {
    const r = rouverteAuLieu(o, () => ({ postesDesLieux: { [A]: { chantier: { sorte: id, jours: 1 } } } as Jeu['postesDesLieux'] }), JOUR);
    tours(r, 1);
    return r;
  };

  it('une mine bâtie ouvre au lieu un marché de son métal ; un grenier allonge ses vivres ; une caserne lève des hommes', () => {
    const champs = { ...VILLAGE, services: [{ id: 'filon', kind: { id: 'gisement' } }] } as Partial<MapPlace>;
    const vend = (o: PartieAuGroupe) => marcheDuLieu(lieu(o, A), conditionCtxDe(etat(o)))?.produits;
    const debut = seigneur(300, champs);
    expect(vend(debut)).toBeUndefined();
    const mine = achever(debut, 'mine-seigneuriale');
    expect(vend(mine)).toEqual(['metal']);
    const grenier = achever(mine, 'grenier');
    expect(effetsDesConstructions(etat(grenier), lieu(grenier, A), 'vivres')).toBe(28);
    fermerApres(achever(grenier, 'caserne'), (o) => {
      expect(auLieu(o, A, 'garnison') + nombreDHommes(etat(o).postesDesLieux[A]?.manquants, 'garnison')).toBe(2 + 25);
    });
  });

  it('le conseil d’une ville vote un chantier que paie sa caisse, et sa caisse en touche le rapport', () => {
    const conseil: Gouvernement = { label: 'Conseil', sieges: [{ id: 'marchands', label: 'Les marchands', penchants: { commerce: 2 } }] };
    const o = partie({ [A]: milice(40, guet(4)) }, { sous: JOUR, regles: REGIE, tenants: { [A]: GUILDE }, guets: { [A]: veille(4) }, gouvernements: { [A]: conseil }, lieux: { [A]: { taille: 3, richesse: 3 } } });
    fermerApres(rouverte(o, (s) => ({ villes: { [A]: { caisse: 200_000, affaires: { 'regler-les-chantiers': { echeance: s.gameTime + 1440 } } } } as never }), JOUR), (r) => {
      expect(bourseDuLieu(etat(r), A)).toEqual({ ville: A });
      const g = gouvernementEnPlace(etat(r), lieu(r, A))!;
      expect(deliberationDe(etat(r), A, g, 'regler-les-chantiers')!.issues.map((i) => i.id)).toContain('batir-pour-le-commerce');
      tours(r, 2);
      const [f] = faits(r, 'construction');
      expect(f).toMatchObject({ suite: 'ouverte', lieu: { id: A } });
      expect(peutPayer(etat(r), { ville: A }, 200_000), 'la caisse a payé').toBe(false);
    });
  });
});

describe('la partie sauvée', () => {
  it('un trésor d’une faction inconnue, ou négatif, est refusé, et le chantier d’une sorte qui ne se bâtit pas', () => {
    fermerApres(village(5), (o) => {
      const lue = (champs: object) => typeof lireSave(JSON.stringify(snapshotSave({ ...etat(o), ...champs } as ReturnType<typeof etat>, '2026-12-29T00:00:00.000Z')), null);
      const chantier = (sorte: string) => ({ postesDesLieux: { [A]: { chantier: { sorte, jours: 3 } } } });
      expect([lue({ tresors: { [LIGUE]: 12 } }), lue({ tresors: { inconnue: 12 } }), lue({ tresors: { [LIGUE]: -1 } }), lue(chantier('fortification')), lue(chantier('tableau-d-annonces'))])
        .toEqual(['object', 'string', 'string', 'object', 'string']);
    });
  });
});

const fermer1 = <V>(o: PartieAuGroupe, f: (o: PartieAuGroupe) => V): V => fermer(o, () => f(o));

function fermerApres(o: PartieAuGroupe, f: (o: PartieAuGroupe) => void): void {
  fermer(o, () => f(o));
}
