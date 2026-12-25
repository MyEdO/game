/**
 * LES ACCORDS EN PARTIE (MyEdO/game#7712) : ce qu'une compagnie propose et ce qu'on lui répond, ce qu'un accord tient, coûte et ouvre, comment il
 * finit, et ce que les factions de l'ordinateur en font.
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../hote/partie';
import { auSiege } from '../hote/geste.testkit';
import { BELLIGERANTE, FACTIONS_DES_CRANS, GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { nombreDHommes } from '../engine/effectifs';
import { scoreDeLAttitude } from '../engine/entente';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { cranEntre, relationsDe } from '../engine/factions';
import { SEMAINES_AVANT_DE_ROMPRE, type AccordConclu, type PartieDAccord } from '../engine/accords';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { auLieu, faits, fermer, garnison, groupeDe, partie, rouverteAuLieu, sousLesFactionsDeTest, tenantEn, tour } from '../bancDeLaGarde.testkit';
import { heros } from './herosDeRencontre.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { refusDeProposerUnAccord, propositionDe, refusEnversLaFaction, type GesteEnversUneFaction } from './accords';
import type { Jeu } from './etat';
import { A, B, C, D } from './tourDeCampagne.testkit';

const [LA_GUILDE, LA_LIGUE] = LIVRE_DES_FACTIONS['factions.json'];
const [, LA_BELLIGERANTE] = FACTIONS_DES_CRANS;
sousLesFactionsDeTest([{ ...LA_GUILDE, traite: 'mariages' }, { ...LA_LIGUE, traite: 'mariages' }, LA_BELLIGERANTE]);

const SEMAINE_DE_JEU = 8 * MINUTES_PER_DAY;
const etat = (o: PartieAuGroupe) => o.partie.etat();
const moi = (o: PartieAuGroupe): PartieDAccord => ({ compagnie: { id: groupeDe(o) } });
const elle = (id: string): PartieDAccord => ({ faction: { id: id as never } });
const score = (a: Parameters<typeof scoreDeLAttitude>[0]) => scoreDeLAttitude(a, catalogueDuProcessus());
const bourse = (o: PartieAuGroupe) => toBrass(bourseOf(etat(o).party[0]));
const suites = (o: PartieAuGroupe) => faits(o, 'accord').map((f) => f.suite);

/** Le groupe en A, un meneur riche de 100 couronnes et `hommes` soldats, face à la guilde, qui tient B et C, et à la ligue, qui tient D ; `patch` pose le reste. */
function face({ hommes = 20, guilde = 5, ligue = 5, graine }: { hommes?: number; guilde?: number; ligue?: number; graine?: number } = {}, patch: (o: PartieAuGroupe, s: Jeu) => Partial<Jeu> = () => ({})): PartieAuGroupe {
  const avant = partie({ [B]: garnison(guilde), [C]: garnison(2), [D]: garnison(ligue) }, { ...(graine === undefined ? {} : { graine }), tenants: { [D]: LIGUE, [A]: LIGUE }, party: [withBourseMoney(heros('meneur', 40, []), fromBrass(100 * 240), idsDeTest)] });
  return rouverteAuLieu(avant, (s) => {
    const pose = { ...s, compagnies: s.compagnies.map((c) => (c.id === groupeDe(avant) ? { ...c, position: { lieu: A as never }, effectif: garnison(hommes) } : c)) };
    return { compagnies: pose.compagnies, ...patch(avant, pose) };
  });
}
const pense = (o: PartieAuGroupe, faction: string, n: number, depuis: number) => ({ reputations: { [groupeDe(o)]: { [faction]: { score: n, depuis } } } }) as Partial<Jeu>;
const lies = (nature: string, entre: [PartieDAccord, PartieDAccord], depuis: number, reste: Partial<AccordConclu> = {}) => ({ accords: [{ nature: { id: nature as never }, entre, depuis, ...reste }] }) as Partial<Jeu>;

const proposer = (o: PartieAuGroupe, faction: string, accord: string, doit: boolean, d100: number) => {
  etat(o);
  let issue: string | undefined;
  lesDesA(5, d100, () => { ({ issue } = auSiege(o, 'proposerUnAccord', [groupeDe(o), faction, accord, doit])); draineCascade(() => etat(o)); });
  return issue;
};
const refusDe = (o: PartieAuGroupe, faction: string, accord: string, doit = true) => refusDeProposerUnAccord(etat(o), groupeDe(o), propositionDe(groupeDe(o), faction as never, accord as never, doit))?.motif ?? null;
const faire = (o: PartieAuGroupe, faction: string, geste: GesteEnversUneFaction) => auSiege(o, 'traiterAvecUneFaction', [groupeDe(o), faction, geste]).issue;
const refus = (o: PartieAuGroupe, faction: string, geste: GesteEnversUneFaction) => refusEnversLaFaction(etat(o), groupeDe(o), faction as never, geste)?.motif ?? null;
const cran = (o: PartieAuGroupe, faction: string) => cranEntre(relationsDe(etat(o)), { faction: faction as never }, etat(o).compagnies.find((c) => c.id === groupeDe(o))!);

describe('proposer un accord', () => {
  it('une ennemie accepte une trêve bien parlée, et la paix tient tant qu’elle court', () => {
    const o = face({}, (avant, s) => pense(avant, GUILDE, 5, s.gameTime));
    fermer(o, () => {
      expect(cran(o, GUILDE)).toBe('guerre');
      expect(proposer(o, GUILDE, 'treve', true, 1)).toBe('appliquee');
      expect([etat(o).accords.map((x) => x.nature.id), cran(o, GUILDE), suites(o)]).toEqual([['treve'], 'neutre', ['conclu']]);
      expect([refusDe(o, GUILDE, 'alliance'), refusDe(o, LIGUE, 'alliance')]).toEqual(['dejaLies', 'dejaPropose']);
    });
  });

  it('mal parlée, elle refuse, et ne veut plus rien entendre de quatre semaines', () => {
    const o = face({ hommes: 5, guilde: 20 }, (avant, s) => pense(avant, GUILDE, 5, s.gameTime));
    fermer(o, () => {
      proposer(o, GUILDE, 'treve', true, 100);
      expect([etat(o).accords, suites(o), refusDe(o, GUILDE, 'treve')]).toEqual([[], ['refuse'], 'refusRecent']);
    });
  });

  it('un tribut ne se demande qu’à bien plus faible que soi ; une paix qui vaut déjà mieux ne se propose pas ; un mariage veut un Statut Or', () => {
    const [fort, faible] = [face({ hommes: 40 }), face({ hommes: 5 })];
    fermer(fort, () => fermer(faible, () => {
      expect([refusDe(fort, GUILDE, 'tribut', false), refusDe(faible, GUILDE, 'tribut', false)]).toEqual([null, 'tropFaible']);
      expect([refusDe(fort, GUILDE, 'treve'), refusDe(fort, GUILDE, 'mariage'), refusDe(fort, BELLIGERANTE, 'treve')]).toEqual(['dejaEnPaix', 'nulAMarier', 'neTraitePas']);
    }));
  });
});

describe('le vassal et son seigneur', () => {
  /** Vassal de la guilde, son dû versé `versements` fois. */
  const vassal = (versements: number, entente = 70) => face({}, (o, s) => ({
    ...pense(o, GUILDE, entente, s.gameTime), ...lies('serment', [moi(o), elle(GUILDE)], s.gameTime - 9 * SEMAINE_DE_JEU, { du: { echeance: s.gameTime + 4 * SEMAINE_DE_JEU, versements, manques: 0 } }),
    compagnies: s.compagnies.map((c) => (c.id === groupeDe(o) ? { ...c, faction: GUILDE } : c)),
  }));

  it('son serment le fait entrer dans la faction du seigneur, en allié', () => {
    const o = face({}, (avant, s) => pense(avant, GUILDE, 60, s.gameTime));
    fermer(o, () => {
      proposer(o, GUILDE, 'serment', true, 1);
      expect([etat(o).compagnies.find((c) => c.id === groupeDe(o))?.faction, cran(o, GUILDE), etat(o).accords[0].du?.versements]).toEqual([GUILDE, 'allie', 0]);
    });
  });

  it('il verse son dû d’un geste, en argent ou en hommes, une fois par échéance', () => {
    const [argent, hommes] = [vassal(0), vassal(0)];
    fermer(argent, () => fermer(hommes, () => {
      const avant = bourse(argent);
      const chezElle = auLieu(hommes, B) + auLieu(hommes, C);
      expect([faire(argent, GUILDE, 'verserEnArgent'), faire(hommes, GUILDE, 'verserEnHommes')]).toEqual(['appliquee', 'appliquee']);
      expect([bourse(argent) < avant, refus(argent, GUILDE, 'verserEnArgent')]).toEqual([true, 'dejaVerse']);
      expect([nombreDHommes(etat(hommes).compagnies.find((c) => c.id === groupeDe(hommes))?.effectif), auLieu(hommes, B) + auLieu(hommes, C) - chezElle]).toEqual([18, 2]);
    }));
  });

  it('deux dus versés lui valent le lieu le moins gardé, que les soldats du seigneur quittent ; dénoncer le rend', () => {
    const [neuf, o] = [vassal(1), vassal(2)];
    fermer(neuf, () => fermer(o, () => {
      expect([refus(neuf, GUILDE, 'demanderUnFief'), faire(o, GUILDE, 'demanderUnFief')]).toEqual(['vassalTropNeuf', 'appliquee']);
      expect([tenantEn(o, C), auLieu(o, C, 'garnison'), auLieu(o, B), refus(o, GUILDE, 'demanderUnFief')]).toEqual([{ compagnie: { id: groupeDe(o) } }, 0, 7, 'tientDejaUnLieu']);
      expect([faire(o, GUILDE, 'verserEnHommes'), auLieu(o, C), auLieu(o, B)], 'les hommes donnés vont chez le seigneur, pas au fief').toEqual(['appliquee', 0, 9]);
      expect(faire(o, GUILDE, 'denoncer')).toBe('appliquee');
      expect([tenantEn(o, C), etat(o).accords, etat(o).compagnies.find((c) => c.id === groupeDe(o))?.faction]).toEqual([{ faction: { id: GUILDE } }, [], undefined]);
      expect(cran(o, GUILDE), 'sans rancune').toBe('neutre');
    }));
  });

  it('il trahit : la guerre avec son seigneur, son fief gardé, et les autres le savent parjure', () => {
    const o = vassal(2);
    fermer(o, () => {
      faire(o, GUILDE, 'demanderUnFief');
      expect(faire(o, GUILDE, 'trahir')).toBe('appliquee');
      expect([cran(o, GUILDE), tenantEn(o, C), (etat(o).reputations[groupeDe(o)] as Record<string, { notes?: string[] }>)[LIGUE]?.notes]).toEqual(['guerre', { compagnie: { id: groupeDe(o) } }, ['parjure']]);
      expect(refusDe(o, GUILDE, 'treve')).toBe('refusRecent');
    });
  });
});

describe('la semaine des accords', () => {
  const tribut = (manques: number, regle?: true) => face({}, (o, s) => lies('tribut', [moi(o), elle(GUILDE)], s.gameTime, { du: { echeance: s.gameTime + 1, versements: 0, manques, ...(regle ? { regle } : {}) } }));

  it('un dû versé compte, un dû manqué se note, un deuxième de suite est une trahison', () => {
    const [verse, manque, rompu] = [tribut(1, true), tribut(0), tribut(1)];
    fermer(verse, () => fermer(manque, () => fermer(rompu, () => {
      for (const o of [verse, manque, rompu]) tour(o, groupeDe(o));
      expect(etat(verse).accords[0].du).toMatchObject({ versements: 1, manques: 0 });
      expect(etat(verse).accords[0].du?.regle).toBeUndefined();
      expect([etat(manque).accords[0].du?.manques, suites(manque)]).toEqual([1, ['manque']]);
      expect([etat(rompu).accords, suites(rompu), cran(rompu, GUILDE)]).toEqual([[], ['trahi'], 'hostile']);
    })));
  });

  it('une faction s’acquitte toujours, et la compagnie qui la protège touche son tribut', () => {
    const o = face({}, (avant, s) => lies('tribut', [elle(GUILDE), moi(avant)], s.gameTime, { du: { echeance: s.gameTime + 1, versements: 0, manques: 0 } }));
    fermer(o, () => {
      const avant = bourse(o);
      tour(o, groupeDe(o));
      expect([bourse(o) - avant >= 240, etat(o).accords[0].du?.versements]).toEqual([true, 1]);
    });
  });

  it('une trêve finit à son terme, un mariage avec l’époux, sans rancune', () => {
    const treve = face({}, (o, s) => lies('treve', [moi(o), elle(GUILDE)], s.gameTime - 8 * SEMAINE_DE_JEU));
    const veuve = face({}, (o, s) => lies('mariage', [moi(o), elle(GUILDE)], s.gameTime, { epoux: 'disparu' }));
    fermer(treve, () => fermer(veuve, () => {
      for (const o of [treve, veuve]) {
        tour(o, groupeDe(o));
        expect([etat(o).accords, suites(o), cran(o, GUILDE)]).toEqual([[], ['echu'], 'neutre']);
      }
    }));
  });
});

describe('les factions de l’ordinateur', () => {
  it('bien plus faible qu’une ennemie, l’une lui offre un tribut ; à la compagnie d’un joueur, elle attend la réponse', () => {
    const entreElles = face({ hommes: 1, guilde: 5, ligue: 60 });
    const auJoueur = face({ hommes: 60 }, (o, s) => pense(o, GUILDE, 5, s.gameTime));
    fermer(entreElles, () => fermer(auJoueur, () => {
      for (const o of [entreElles, auJoueur]) tour(o, groupeDe(o));
      expect(etat(entreElles).accords).toMatchObject([{ nature: { id: 'tribut' }, entre: [elle(GUILDE), elle(LIGUE)] }]);
      expect([etat(auJoueur).accords, suites(auJoueur), refus(auJoueur, GUILDE, 'accepter')]).toEqual([[], ['propose'], null]);
      expect(faire(auJoueur, GUILDE, 'accepter')).toBe('appliquee');
      expect([etat(auJoueur).accords.length, cran(auJoueur, GUILDE), refus(auJoueur, GUILDE, 'accepter')]).toEqual([1, 'neutre', 'sansProposition']);
    }));
  });

  it('bien plus forte et sans amitié, l’une trahit un vieil accord, jamais un neuf', () => {
    const avec = (semaines: number) => face({ hommes: 1, guilde: 60, ligue: 5 }, (_o, s) => ({
      ...lies('alliance', [elle(GUILDE), elle(LIGUE)], s.gameTime - semaines * SEMAINE_DE_JEU), ententes: { [GUILDE]: { [LIGUE]: { score: score('hostile'), depuis: s.gameTime } } } as never,
    }));
    const [vieille, neuve] = [avec(8), avec(1)];
    fermer(vieille, () => fermer(neuve, () => {
      for (const o of [vieille, neuve]) tour(o, groupeDe(o));
      expect([suites(vieille), suites(neuve)]).toEqual([['trahi'], []]);
    }));
  });

  it('en vingt semaines, nul accord ne tourne en boucle, et moins d’un sur quatre est trahi', () => {
    const vingtSemaines = (graine: number | undefined, guilde: number, ligue: number, deLaGuilde: number, deLaLigue: number) => {
      let o = face({ hommes: 1, guilde, ligue, graine }, (_o, s) => ({ ententes: { [GUILDE]: { [LIGUE]: { score: deLaGuilde, depuis: s.gameTime } }, [LIGUE]: { [GUILDE]: { score: deLaLigue, depuis: s.gameTime } } } }) as never);
      const { party } = etat(o);
      const vus = Array.from({ length: 20 }, (_, semaine) => {
        tour(o, groupeDe(o));
        const deLaSemaine = faits(o, 'accord').flatMap((f) => (f.numero === semaine + 1 ? [{ semaine, suite: f.suite }] : []));
        o = rouverteAuLieu(o, () => ({ party }));
        return deLaSemaine;
      }).flat();
      o.partie.fermer();
      return vus;
    };
    const mondes = [undefined, 3, 6].flatMap((graine) => [vingtSemaines(graine, 20, 60, 20, 30), vingtSemaines(graine, 60, 5, 70, 30), vingtSemaines(graine, 20, 20, 75, 75)]);
    const combien = (suite: string) => mondes.flat().filter((f) => f.suite === suite).length;
    expect([combien('conclu') > mondes.length, combien('trahi') > 0, combien('trahi') * 4 < combien('conclu')]).toEqual([true, true, true]);
    for (const conclus of mondes.map((m) => m.filter((f) => f.suite === 'conclu').map((f) => f.semaine))) {
      expect(conclus.slice(1).every((n, i) => n - conclus[i] >= SEMAINES_AVANT_DE_ROMPRE), conclus.join(' ')).toBe(true);
    }
  });
});
