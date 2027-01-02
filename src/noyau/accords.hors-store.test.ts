/**
 * LES ACCORDS EN PARTIE (MyEdO/game#7712) : ce qu'une compagnie propose et ce qu'on lui répond, ce qu'un accord tient, coûte et ouvre, comment il
 * finit, et ce que les factions de l'ordinateur en font.
 */
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../hote/partie';
import { auSiege } from '../hote/geste.testkit';
import { BELLIGERANTE, FACTIONS_DES_CRANS, GUILDE, LIGUE, LIVRE_DES_FACTIONS, factionDeTest } from '../engine/factionsDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { nombreDHommes } from '../engine/effectifs';
import { scoreDeLAttitude } from '../engine/entente';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import { cranEntre, relationsDe } from '../engine/factions';
import { valeursDesAccords, type AccordConclu, type PartieDAccord } from '../engine/accords';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { auLieu, faits, fermer, garnison, groupeDe, partie, rouverteAuLieu, sousLesFactionsDeTest, tenantEn, tour } from '../bancDeLaGarde.testkit';
import { heros } from './herosDeRencontre.testkit';
import { lesDesA } from './battleRng.testkit';
import { seBattent } from './hostilites';
import { FOUILLES, OBJETS, poserLaTableDesSites } from './sites.testkit';
import { draineCascade } from './cascade.testkit';
import { aDejaNote } from './ententes';
import { refusDeProposerUnAccord, propositionDe, propositionRecue, refusEnversLaFaction, type GesteEnversUneFaction } from './accords';
import type { Jeu } from './etat';
import { A, B, C, D } from './tourDeCampagne.testkit';

const [LA_GUILDE, LA_LIGUE] = LIVRE_DES_FACTIONS['factions.json'];
const [, LA_BELLIGERANTE] = FACTIONS_DES_CRANS;
/** Une faction qui a sa langue et n'a que faire de l'argent, et un chef de garnison qui en parle une autre. MyEdO/game#8116 */
const RECLUSE = factionDeTest('recluse-de-fixture');
const LETTRE = 'lettre-de-fixture';
sousLesFactionsDeTest([
  { ...LA_GUILDE, traite: 'mariages' }, { ...LA_LIGUE, traite: 'mariages' }, LA_BELLIGERANTE,
  { type: 'factions', id: RECLUSE, label: 'La recluse', source: { book: 'livre-de-base', page: 1 }, traite: 'accords', langue: 'saurien', sansArgent: true },
], { 'creatures.json': [{
  id: LETTRE, type: 'creatures', label: 'Lettré', titre: null, folder: 'Test', source: { book: 'livre-de-base', page: 0 },
  char: { M: 4, 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30, B: 10 },
  traits: [], optionals: [], skills: [{ id: 'langue', spec: 'reikspiel', value: 35 }], talents: [], trappings: [], spells: [], desc: '',
}] });
poserLaTableDesSites(true);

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
/** La guilde refuse le contrat `accord` que le groupe lui propose. */
const noterLeRefusDe = (o: PartieAuGroupe, accord: string) => {
  proposer(o, GUILDE, accord, false, 100);
  expect([etat(o).accords, etat(o).pourparlers.map((p) => p.refuse)]).toEqual([[], ['refuse']]);
};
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

describe('le contrat d’épée', () => {
  /** La guilde en guerre avec la ligue, chez qui se tient le groupe. */
  const enGuerre = (reste: (o: PartieAuGroupe, s: Jeu) => Partial<Jeu> = () => ({})) => face({}, (o, s) => ({ ...pense(o, GUILDE, 60, s.gameTime), ententes: { [GUILDE]: { [LIGUE]: { score: 0, depuis: s.gameTime } } } as never, ...reste(o, s) }));
  const loue = (o: PartieAuGroupe, s: Jeu) => lies('contrat', [elle(GUILDE), moi(o)], s.gameTime, { du: { echeance: s.gameTime + 1, manques: 0 } });

  it('seule une faction en guerre loue des épées, et nul ne la loue, elle', () => {
    const [guerre, paix] = [enGuerre(), face()];
    fermer(guerre, () => fermer(paix, () => {
      expect([refusDe(paix, LIGUE, 'contrat', false), refusDe(guerre, GUILDE, 'contrat', true)]).toEqual(['sansEnnemi', 'neSeDemandePas']);
      proposer(guerre, GUILDE, 'contrat', false, 1);
      expect([etat(guerre).accords.map((x) => x.entre), cran(guerre, GUILDE), refus(guerre, GUILDE, 'denoncer')]).toEqual([[[elle(GUILDE), moi(guerre)]], 'allie', 'accordATerme']);
    }));
  });

  it('un groupe dont le tour rend la main ne loue pas ses épées (MyEdO/game#7939)', () => {
    const o = enGuerre();
    fermer(o, () => {
      const s = etat(o);
      const refuse = (rendLaMain: Partial<NonNullable<Jeu['reglageDuTour']>>) => refusDeProposerUnAccord({ ...s, reglageDuTour: { ...s.reglageDuTour!, ...rendLaMain } }, groupeDe(o), propositionDe(groupeDe(o), GUILDE as never, 'contrat' as never, false))?.motif;
      expect([refuse({}), refuse({ rendLaMain: true })]).toEqual([undefined, 'neSeDemandePas']);
    });
  });

  it('elle paie la solde de qui s’est tenu chez son ennemi, rien à qui s’en est gardé', () => {
    const [sert, dort] = [enGuerre(loue), face({}, loue)];
    fermer(sert, () => fermer(dort, () => {
      for (const o of [sert, dort]) {
        const avant = bourse(o);
        tour(o, groupeDe(o));
        expect([bourse(o) > avant, suites(o).filter((x) => x !== 'propose'), etat(o).accords[0].du?.servi]).toEqual(o === sert ? [true, ['verse'], undefined] : [false, ['sansService'], undefined]);
      }
    }));
  });

  it('ne se loue qu’à un camp à la fois : ni deux contrats, ni chez l’ennemie d’une alliée', () => {
    const [deux, alliee] = [
      enGuerre((o, s) => ({ ...pense(o, GUILDE, 60, s.gameTime), ...lies('contrat', [elle(BELLIGERANTE), moi(o)], s.gameTime) })),
      enGuerre((o, s) => lies('alliance', [moi(o), elle(LIGUE)], s.gameTime)),
    ];
    fermer(deux, () => fermer(alliee, () => {
      expect([refusDe(deux, GUILDE, 'contrat', false), refusDe(alliee, GUILDE, 'contrat', false)]).toEqual(['sertUnAutre', 'sertUnAutre']);
    }));
  });

  it('une Faveur promise décide qui avait refusé ; la rompre trahit l’accord qu’elle a emporté', () => {
    const o = enGuerre();
    fermer(o, () => {
      expect(refus(o, GUILDE, 'promettreUneFaveur')).toBe('sansRefus');
      noterLeRefusDe(o, 'contrat');
      expect(faire(o, GUILDE, 'promettreUneFaveur')).toBe('appliquee');
      const [due] = etat(o).favors ?? [];
      expect([due, etat(o).accords.map((x) => x.nature.id)]).toMatchObject([{ sens: 'due', niveau: 'mineure', faction: GUILDE }, ['contrat']]);
      expect(auSiege(o, 'rompreLaFaveur', [due.heroId, due.id]).issue).toBe('appliquee');
      expect([etat(o).accords, cran(o, GUILDE), refus(o, GUILDE, 'promettreUneFaveur')]).toEqual([[], 'guerre', 'sansRefus']);
    });
  });
});

describe('la garde d’un lieu', () => {
  const confier = () => face({}, (o, s) => ({ ...pense(o, GUILDE, 70, s.gameTime), pourparlers: [{ nature: { id: 'serment' as never }, entre: [moi(o), elle(GUILDE)], de: 1, le: s.gameTime }] }));
  /** Le groupe garde C pour la guilde depuis neuf semaines. */
  const gardien = () => face({}, (o, s) => ({
    ...pense(o, GUILDE, 70, s.gameTime), ...lies('serment', [moi(o), elle(GUILDE)], s.gameTime - 9 * SEMAINE_DE_JEU, { du: { echeance: s.gameTime + 4 * SEMAINE_DE_JEU, manques: 0 }, fief: { id: C as never } }),
    compagnies: s.compagnies.map((c) => (c.id === groupeDe(o) ? { ...c, faction: GUILDE } : c)), tenants: { ...s.tenants, [C]: { compagnie: { id: groupeDe(o) } } },
  }));

  it('ne se demande pas ; la maison qui la propose remet à qui l’accepte son lieu le moins gardé, que ses soldats quittent', () => {
    const o = confier();
    fermer(o, () => {
      expect([refusDe(o, GUILDE, 'serment'), refusDe(o, GUILDE, 'serment', false), faire(o, GUILDE, 'accepter')]).toEqual(['neSeDemandePas', 'neSeDemandePas', 'appliquee']);
      expect([etat(o).compagnies.find((c) => c.id === groupeDe(o))?.faction, cran(o, GUILDE), suites(o)]).toEqual([GUILDE, 'allie', ['conclu', 'fief']]);
      expect([tenantEn(o, C), auLieu(o, C, 'garnison'), auLieu(o, B)]).toEqual([{ compagnie: { id: groupeDe(o) } }, 0, 7]);
    });
  });

  it('qui la tient verse son dû d’un geste, en argent ou en hommes, une fois par échéance ; les hommes donnés vont chez la maison', () => {
    const [argent, hommes] = [gardien(), gardien()];
    fermer(argent, () => fermer(hommes, () => {
      const avant = bourse(argent);
      const [enB, enC] = [auLieu(hommes, B), auLieu(hommes, C)];
      expect([faire(argent, GUILDE, 'verserEnArgent'), faire(hommes, GUILDE, 'verserEnHommes')]).toEqual(['appliquee', 'appliquee']);
      expect([bourse(argent) < avant, refus(argent, GUILDE, 'verserEnArgent')]).toEqual([true, 'dejaVerse']);
      expect([nombreDHommes(etat(hommes).compagnies.find((c) => c.id === groupeDe(hommes))?.effectif), auLieu(hommes, B) - enB, auLieu(hommes, C) - enC]).toEqual([18, 2, 0]);
    }));
  });

  it('un dû manqué s’ajoute au suivant ; le lieu pris par un autre, l’accord finit sans reproche', () => {
    const [retard, perdu] = [
      rouverteAuLieu(gardien(), (s) => ({ accords: s.accords.map((x) => ({ ...x, du: { ...x.du!, manques: 1 } })) })),
      rouverteAuLieu(gardien(), (s) => ({ tenants: { ...s.tenants, [C]: { faction: { id: LIGUE as never } } } })),
    ];
    fermer(retard, () => fermer(perdu, () => {
      faire(retard, GUILDE, 'verserEnHommes');
      expect(nombreDHommes(etat(retard).compagnies.find((c) => c.id === groupeDe(retard))?.effectif)).toBe(16);
      tour(perdu, groupeDe(perdu));
      expect([etat(perdu).accords, suites(perdu).slice(0, 1)]).toEqual([[], ['echu']]);
    }));
  });

  it('reprendre sa parole rend le lieu, sans rancune ; la trahir le garde, contre la guerre et le nom de parjure', () => {
    const [rend, trahit] = [gardien(), gardien()];
    fermer(rend, () => fermer(trahit, () => {
      expect([faire(rend, GUILDE, 'denoncer'), faire(trahit, GUILDE, 'trahir')]).toEqual(['appliquee', 'appliquee']);
      expect([tenantEn(rend, C), etat(rend).accords, etat(rend).compagnies.find((c) => c.id === groupeDe(rend))?.faction, cran(rend, GUILDE)]).toEqual([{ faction: { id: GUILDE } }, [], undefined, 'neutre']);
      expect([cran(trahit, GUILDE), tenantEn(trahit, C), (etat(trahit).reputations[groupeDe(trahit)] as Record<string, { notes?: string[] }>)[LIGUE]?.notes]).toEqual(['guerre', { compagnie: { id: groupeDe(trahit) } }, ['parjure']]);
      expect([refusDe(trahit, GUILDE, 'treve'), refus(trahit, GUILDE, 'promettreUneFaveur')]).toEqual(['refusRecent', 'sansRefus']);
    }));
  });
});

describe('la semaine des accords', () => {
  const tribut = (manques: number, regle?: true) => face({}, (o, s) => lies('tribut', [moi(o), elle(GUILDE)], s.gameTime, { du: { echeance: s.gameTime + 1, manques, ...(regle ? { regle } : {}) } }));

  it('un dû versé compte, un dû manqué se note, un deuxième de suite est une trahison', () => {
    const [verse, manque, rompu] = [tribut(1, true), tribut(0), tribut(1)];
    fermer(verse, () => fermer(manque, () => fermer(rompu, () => {
      for (const o of [verse, manque, rompu]) tour(o, groupeDe(o));
      expect(etat(verse).accords[0].du).toMatchObject({ manques: 0 });
      expect(etat(verse).accords[0].du?.regle).toBeUndefined();
      expect([etat(manque).accords[0].du?.manques, suites(manque)]).toEqual([1, ['manque']]);
      expect([etat(rompu).accords, suites(rompu), cran(rompu, GUILDE)]).toEqual([[], ['trahi'], 'hostile']);
    })));
  });

  it('une faction s’acquitte toujours, et la compagnie qui la protège touche son tribut, entier au premier debout', () => {
    const o = face({}, (avant, s) => ({
      ...lies('tribut', [elle(GUILDE), moi(avant)], s.gameTime, { du: { echeance: s.gameTime + 1, manques: 0 } }),
      party: [...s.party, ...['second', 'dernier'].map((id) => withBourseMoney(heros(id, 40, []), fromBrass(0), idsDeTest))],
    }));
    fermer(o, () => {
      const avant = bourse(o);
      tour(o, groupeDe(o));
      expect([bourse(o) - avant >= 240, ...etat(o).party.slice(1).map((h) => toBrass(bourseOf(h)))]).toEqual([true, 0, 0]);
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

describe('une faction qui a sa langue et n’a que faire de l’argent (MyEdO/game#8116)', () => {
  /** Le groupe chez la recluse, en D, qui le tient à l'estime `estime` ; `langue` : son meneur parle la sienne ; `lettre` : le chef de la garnison parle reikspiel ; `prise` : le meneur porte un objet qu'elle réclame. */
  const chezElle = ({ estime = 5, langue = false, lettre = false, prise = false } = {}) => face({}, (o, s) => {
    const objet = { uid: 'prise-1', trappingId: OBJETS.or, label: 'L’idole', qty: 1, qualities: [], grief: { lese: RECLUSE, poursuite: FOUILLES.poursuite, depuis: s.gameTime } };
    return {
      ...pense(o, RECLUSE, estime, s.gameTime),
      tenants: { ...s.tenants, [D]: { faction: { id: RECLUSE as never } } },
      compagnies: s.compagnies.map((c) => (c.id === groupeDe(o) ? { ...c, position: { lieu: D as never } } : c)),
      party: s.party.map((h) => ({ ...h, items: [...(h.items ?? []), ...(prise ? [objet as never] : [])], skills: [...h.skills, ...(langue ? [{ id: 'langue', spec: 'saurien', advances: 1 } as never] : [])] })),
      ...(lettre ? { postesDesLieux: { ...s.postesDesLieux, [D]: { chefs: { garnison: { id: LETTRE } } } } as never } : {}),
    };
  });
  const battus = (o: PartieAuGroupe) => seBattent(etat(o))(etat(o).compagnies.find((c) => c.id === groupeDe(o))!, { faction: RECLUSE as never }, { lieu: B as never });

  it('sans personne qui la comprenne, elle n’entend rien ; un interprète, ou un chef qui parle la langue du groupe, et l’on traite', () => {
    const [muet, interprete, lettre] = [chezElle(), chezElle({ langue: true }), chezElle({ lettre: true })];
    fermer(muet, () => fermer(interprete, () => fermer(lettre, () => {
      expect([muet, interprete, lettre].map((o) => refusDe(o, RECLUSE, 'treve'))).toEqual(['neSeComprennentPas', null, null]);
      expect([battus(muet), battus(interprete)]).toEqual([true, true]);
      expect(proposer(interprete, RECLUSE, 'treve', true, 1)).toBe('appliquee');
      expect([etat(interprete).accords.map((x) => x.nature.id), battus(interprete), battus(muet)]).toEqual([['treve'], false, true]);
    })));
  });

  it('elle ne prend ni ne verse d’argent : ni tribut, ni contrat, ni présent', () => {
    const o = chezElle({ langue: true, estime: 50 });
    fermer(o, () => {
      expect([refusDe(o, RECLUSE, 'tribut', true), refusDe(o, RECLUSE, 'contrat', false), refus(o, RECLUSE, 'present')]).toEqual(['neVeutPasDArgent', 'neVeutPasDArgent', 'neVeutPasDArgent']);
    });
  });

  it('nul accord tant qu’elle réclame son bien ; le rendre éteint le grief et la fait mieux penser du groupe, sans parler sa langue', () => {
    const [voleur, honnete] = [chezElle({ prise: true, estime: 50 }), chezElle({ estime: 50 })];
    fermer(voleur, () => fermer(honnete, () => {
      expect([refusDe(voleur, RECLUSE, 'treve'), battus(voleur), refus(voleur, RECLUSE, 'rendre'), refus(honnete, RECLUSE, 'rendre')]).toEqual(['butinReclame', true, null, 'rienARendre']);
      const note = () => aDejaNote(etat(voleur), RECLUSE as never, { id: groupeDe(voleur) } as never, 'butinRendu');
      expect(note()).toBe(false);
      expect(faire(voleur, RECLUSE, 'rendre')).toBe('appliquee');
      expect([etat(voleur).party[0].items?.some((i) => i.uid === 'prise-1'), faits(voleur, 'grief-eteint').map((f) => f.objet.nom), note(), battus(voleur), refus(voleur, RECLUSE, 'rendre')])
        .toEqual([false, ['L’idole'], true, false, 'rienARendre']);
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

  it('à une compagnie qu’elle estime, une maison confie un lieu ; à une troupe, en guerre et sans lieu à donner, elle offre un contrat', () => {
    const [maison, employeur] = [face({}, (o, s) => pense(o, GUILDE, 85, s.gameTime)), face({}, (o, s) => ({ ...pense(o, LIGUE, 85, s.gameTime), tenants: { ...s.tenants, [A]: { faction: { id: GUILDE as never } } }, ententes: { [LIGUE]: { [GUILDE]: { score: 0, depuis: s.gameTime } } } as never }))];
    fermer(maison, () => fermer(employeur, () => {
      for (const o of [maison, employeur]) tour(o, groupeDe(o));
      expect([propositionRecue(etat(maison), groupeDe(maison), GUILDE as never)?.nature.id, propositionRecue(etat(employeur), groupeDe(employeur), LIGUE as never)?.nature.id]).toEqual(['serment', 'contrat']);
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
      expect(conclus.slice(1).every((n, i) => n - conclus[i] >= valeursDesAccords(catalogueDuProcessus()).ruptureSemaines), conclus.join(' ')).toBe(true);
    }
  });
});
