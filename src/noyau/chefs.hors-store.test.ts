/**
 * DES CHEFS QUI ONT UNE VIE (MyEdO/game#7711) : ce qu'un chef retient de ce qu'on lui fait, quand il s'en va et avec qui, ce qu'une compagnie
 * obtient de lui, et l'ambition d'un poste vacant.
 */
import { tableTotale } from '../lib/tableTotale';
import { describe, expect, it } from 'vitest';
import type { PartieAuGroupe } from '../hote/partie';
import { auSiege } from '../hote/geste.testkit';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { nombreDHommes, type PosteDuLieu } from '../engine/effectifs';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { avecLeFait, vieComptee, type VieDeChef } from '../engine/vieDeChef';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import {
  SEMAINE,
  SOLDAT,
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
  rouverteAuLieu,
  seigneurDeA,
  sousLesFactionsDeTest,
  tenantEn,
  tour,
  veille,
} from '../bancDeLaGarde.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { compagnieParId } from './compagnies';
import { hommesDeLAppel, prixDuChef, refusDeTraiter, type GesteEnversUnChef } from './chefs';
import { chefDuPoste, hommesAMobiliser, refusDAffecter } from './garde';
import { lieuTenuEnVue } from './lieuTenuEnVue';
import { leChef, lesChefs } from './viesDesChefs';
import type { Compagnie, Jeu } from './etat';
import { A, B, C, D, E, poserSous } from './tourDeCampagne.testkit';

const [LA_GUILDE, LA_LIGUE] = LIVRE_DES_FACTIONS['factions.json'];
sousLesFactionsDeTest([{ ...LA_GUILDE, captifs: 'rancon' }, { ...LA_LIGUE, captifs: 'enrolement' }]);

const JOUR = deJours(1);
const etat = (o: PartieAuGroupe) => o.partie.etat();
const CHEF = (nom: string) => ({ id: SOLDAT, nom });
/** Une vie de caractère `caractere`, sa loyauté à `loyaute`, son estime pour `compagnie` à `estime`. */
const vie = (loyaute?: number, { caractere = 'devoir', compagnie = '', estime }: { caractere?: VieDeChef['caractere']; compagnie?: string; estime?: number } = {}): VieDeChef => ({
  caractere, ...(loyaute === undefined ? {} : { jauges: { 'loyaute-d-un-chef': { score: loyaute } } }),
  ...(estime === undefined ? {} : { avis: { [compagnie]: { 'estime-d-un-chef': { score: estime } } } }),
} as VieDeChef);
/** Les postes des lieux de `s`, le chef `nom` au poste `poste` de `lieu`, de vie `v`. */
const commande = (s: Jeu, lieu: string, poste: PosteDuLieu, nom: string, v: VieDeChef): Jeu['postesDesLieux'] => {
  const du = s.postesDesLieux[lieu as never];
  return { ...s.postesDesLieux, [lieu]: { ...du, chefs: { ...du?.chefs, [poste]: { ...CHEF(nom), vie: v } } } };
};
const loyaute = (o: PartieAuGroupe, lieu: string, poste: PosteDuLieu) => chefDuPoste(etat(o), lieu as never, poste)?.vie?.jauges?.['loyaute-d-un-chef' as never]?.score;
const estime = (o: PartieAuGroupe, lieu: string, poste: PosteDuLieu) => chefDuPoste(etat(o), lieu as never, poste)?.vie?.avis?.[groupeDe(o)]?.['estime-d-un-chef' as never]?.score;
const departs = (o: PartieAuGroupe) => faits(o, 'defection').map((f) => ({ chef: f.chef, hommes: f.hommes, livre: f.livre, faction: f.faction?.id, refuge: f.refuge?.id, pour: f.pour?.id }));
const traiter = (o: PartieAuGroupe, chef: string, geste: GesteEnversUnChef) => auSiege(o, 'traiterAvecLeChef', [groupeDe(o), chef, geste]).issue;
/** Joue `f` sur la partie `o`, seule à tenir ses dés, à ces valeurs. */
const desA = (o: PartieAuGroupe, d10: number, d100: number, f: () => void) => { etat(o); lesDesA(d10, d100, f); };
const refus = (o: PartieAuGroupe, chef: string, geste: GesteEnversUnChef) => refusDeTraiter(etat(o), groupeDe(o), chef, geste)?.motif ?? null;

describe('la semaine d’un chef', () => {
  const cat = catalogueDuProcessus();
  const semaine = 8 * MINUTES_PER_DAY;
  const passer = (v: VieDeChef, now: number, d10: number) => vieComptee(v, now, ({ n = 1 }) => n * d10, () => true, cat);
  const score = (v: VieDeChef) => v.jauges?.['loyaute-d-un-chef' as never]?.score;

  it('un constat compte une fois par semaine, et plus fort pour le caractère qu’il touche ; sans grief, il revient à sa base', () => {
    const impaye = (caractere: VieDeChef['caractere']) => passer(avecLeFait(avecLeFait({ caractere }, 'sansGages', 0, cat), 'sansGages', 60, cat), semaine, 5);
    expect([score(impaye('devoir')), score(impaye('interet'))]).toEqual([60, 55]);
    const [honneur, orgueil] = (['devoir', 'orgueil'] as const).map((caractere) => passer(avecLeFait({ caractere }, 'victoire', 0, cat), semaine, 5));
    expect([score(honneur), score(orgueil)]).toEqual([80, 80]);
    const remis = passer(impaye('interet'), 2 * semaine, 5);
    expect([score(remis), score(passer(impaye('devoir'), 2 * semaine, 5))]).toEqual([60, 70]);
    expect(impaye('interet').souvenirs?.map((x) => x.effet)).toEqual(expect.arrayContaining([-15, -5]));
  });
});

describe('un chef qui n’en peut plus', () => {
  /** La partie où B, à la guilde, est tenu par Kurt, de vie `v`, et sa garnison de `hommes`, à côté de C, à la ligue. */
  const chezKurt = (v: VieDeChef, { hommes = 10, ligue = true, sous = JOUR }: { hommes?: number; ligue?: boolean; sous?: typeof JOUR } = {}) =>
    rouverteAuLieu(partie({ [A]: garnison(4), [B]: garnison(hommes), ...(ligue ? { [C]: garnison(6) } : {}) }, { sous, tenants: { [C]: LIGUE }, chefs: { [B]: { garnison: CHEF('Kurt') } } }), (s) => ({ postesDesLieux: commande(s, B, 'garnison', 'Kurt', v) }), sous);

  it('suivi de plus de la moitié de la garnison, il livre la place à l’ennemi, et les fidèles rentrent chez les leurs', () => {
    const o = chezKurt(vie(5, { caractere: 'interet' }));
    fermer(o, () => desA(o, 5, 1, () => {
      const chezLesSiens = auLieu(o, A);
      tour(o);
      const [d] = departs(o);
      expect(d).toMatchObject({ chef: 'Kurt', livre: true, faction: LIGUE });
      expect(d.hommes).toBeGreaterThan(5);
      expect([tenantEn(o, B), auLieu(o, B), auLieu(o, A) - chezLesSiens]).toEqual([{ faction: { id: LIGUE } }, d.hommes, 10 - d.hommes]);
      expect(chefDuPoste(etat(o), B, 'garnison')).toMatchObject({ nom: 'Kurt', vie: { caractere: 'interet' } });
      expect(loyaute(o, B, 'garnison'), 'son nouveau maître repart de la base').toBeUndefined();
      expect(faits(o, 'poste-vacant')).toEqual([]);
    }));
  });

  it('peu suivi, il part sans la place, chez l’ennemi où il commande un poste vacant ; ses hommes sont à remplacer', () => {
    const o = chezKurt(vie(5));
    const libre = rouverteAuLieu(chezKurt(vie(5)), (s) => ({ postesDesLieux: { ...s.postesDesLieux, [C]: { chefs: { garnison: { id: SOLDAT, vacantDepuis: s.gameTime } } } } as never }), JOUR);
    fermer(o, () => fermer(libre, () => {
      for (const x of [o, libre]) desA(x, 5, 100, () => tour(x));
      const [d] = departs(o);
      expect([d, tenantEn(o, B)]).toEqual([{ chef: 'Kurt', hommes: 1, livre: false, faction: LIGUE, refuge: C, pour: undefined }, { faction: { id: GUILDE } }]);
      expect([auLieu(o, B), auLieu(o, C), nombreDHommes(etat(o).postesDesLieux[B]?.manquants)], 'Kurt dans le rang').toEqual([9, 8, 1]);
      expect(chefDuPoste(etat(o), B, 'garnison')?.vacantDepuis).toBeDefined();
      expect([auLieu(libre, C), chefDuPoste(etat(libre), C, 'garnison')?.nom]).toEqual([7, 'Kurt']);
    }));
  });

  it('sans ennemi ni neutre pour l’accueillir, il déserte ; loyal, ou la règle éteinte, il reste', () => {
    const [deserteur, loyal] = [chezKurt(vie(5), { ligue: false }), chezKurt(vie(11))];
    const eteinte = rouverteAuLieu(partie({ [B]: garnison(10), [C]: garnison(6) }, { sous: JOUR, tenants: { [C]: LIGUE }, regles: { 'loyaute-des-chefs': false }, chefs: { [B]: { garnison: CHEF('Kurt') } } }), (s) => ({ postesDesLieux: commande(s, B, 'garnison', 'Kurt', vie(5)) }), JOUR);
    fermer(deserteur, () => fermer(loyal, () => fermer(eteinte, () => {
      for (const o of [deserteur, loyal, eteinte]) desA(o, 5, 40, () => tour(o));
      const [d] = departs(deserteur);
      expect([d.faction, d.refuge, d.livre, auLieu(deserteur, B)]).toEqual([undefined, undefined, false, 10 - d.hommes]);
      expect([departs(loyal), departs(eteinte)]).toEqual([[], []]);
    })));
  });

  it('le chef d’une compagnie de l’ordinateur l’emmène à l’ennemi ; tant qu’un des siens est captif, il attend', () => {
    const mener = (captif: boolean) => {
      const o = partie({ [A]: garnison(4), [E]: garnison(40) }, { sous: JOUR, tenants: { [E]: LIGUE } });
      const id = poserSous(o, 'Écorcheurs', noms(2, 'e'), A, GUILDE, 'conquerants');
      return { id, o: rouverteAuLieu(o, (s) => {
        const c = compagnieParId(s, id)!;
        const [tete, ...suite] = c.reserve;
        const change: Compagnie = { ...c, effectif: garnison(8), chef: { membre: tete.heros.id, vie: vie(3) }, reserve: captif ? [tete, ...suite.slice(1)] : c.reserve };
        return { compagnies: s.compagnies.map((x) => (x.id === id ? change : x)), detenus: captif ? [...s.detenus, { heros: suite[0].heros, compagnie: id, lieu: { lieu: E }, geole: 'poste', gravite: 'mineur', depuis: s.gameTime, captif: {} } as never] : s.detenus };
      }, JOUR) };
    };
    const [part, attend] = [mener(false), mener(true)];
    fermer(part.o, () => fermer(attend.o, () => {
      for (const { o } of [part, attend]) desA(o, 5, 1, () => tour(o));
      const [d] = departs(part.o);
      const c = compagnieParId(etat(part.o), part.id)!;
      expect([d.faction, c.faction, nombreDHommes(c.effectif), c.chef?.vie.jauges, c.reserve.map((m) => m.heros.id)]).toEqual([LIGUE, LIGUE, d.hommes, undefined, ['e0', 'e1']]);
      expect(departs(attend.o)).toEqual([]);
    }));
  });
});

describe('ce que le monde lui fait', () => {
  it('un Guet que la ville ne paie plus s’en souvient ; à force, son capitaine s’en va en quelques semaines', () => {
    const gouvernement = { label: 'Bailli', habitants: 100, sieges: [{ id: 'bailli', label: 'Le bailli' }] };
    const o = partie({ [A]: garnison(4), [B]: guet(20) }, { sous: SEMAINE, guets: { [B]: veille(20) }, gouvernements: { [B]: gouvernement as never }, chefs: { [B]: { guet: CHEF('Olga') } } });
    fermer(o, () => {
      let semaines = 0;
      while (!departs(o).length && semaines < 12) {
        tour(o);
        semaines++;
      }
      expect(semaines).toBeGreaterThanOrEqual(2);
      expect(semaines).toBeLessThanOrEqual(8);
    });
  });

  it('une place perdue ou gardée, des soldats à la pelle : chaque chef de la garde s’en souvient', () => {
    const o = partie({ [A]: garnison(12), [B]: garnison(4) }, { sous: JOUR, chefs: { [A]: { garnison: CHEF('Kurt') } } });
    fermer(o, () => {
      tour(o, poserSous(o, 'Ligue', ['l'], A, LIGUE, undefined));
      const notes = chefDuPoste(etat(o), A, 'garnison')?.vie?.jauges?.['loyaute-d-un-chef' as never]?.notes;
      expect(notes).toEqual(['victoire']);
    });
  });
});

describe('ce qu’une compagnie obtient d’un chef', () => {
  it('un ami donne le quart de ses hommes, et ne lui doit plus rien ; pas s’il n’est pas un ami, ni si son poste se vide', () => {
    const chez = (v: number, hommes = 12) => {
      const o = seigneurDeA(GUILDE, { hommes });
      return rouverteAuLieu(o, (s) => ({ postesDesLieux: commande(s, A, 'garnison', 'Kurt', vie(undefined, { compagnie: groupeDe(o), estime: v })) }));
    };
    const [ami, tiede, vide] = [chez(65), chez(64), chez(80, 3)];
    fermer(ami, () => fermer(tiede, () => fermer(vide, () => {
      expect([refus(tiede, 'garnison', 'appel'), refus(vide, 'garnison', 'appel'), refus(ami, 'guet', 'appel')]).toEqual(['estimeTropBasse', 'sansHommesADonner', 'sansInterlocuteur']);
      expect(hommesDeLAppel(etat(ami), { lieu: A, poste: 'garnison' })).toBe(3);
      expect(traiter(ami, 'garnison', 'appel')).toBe('appliquee');
      expect([auLieu(ami, A), nombreDHommes(compagnieParId(etat(ami), groupeDe(ami))!.effectif), nombreDHommes(etat(ami).postesDesLieux[A]?.manquants), estime(ami, A, 'garnison')]).toEqual([9, 3, 3, 50]);
    })));
  });

  it('elle lui parle et lui fait un présent, une fois par semaine chacun', () => {
    const o = rouverteAuLieu(seigneurDeA(GUILDE, { or: 10 }), (s) => ({ postesDesLieux: commande(s, A, 'garnison', 'Kurt', vie()) }));
    fermer(o, () => {
      const avant = toBrass(bourseOf(etat(o).party[0]));
      desA(o, 1, 1, () => { traiter(o, 'garnison', 'parler'); draineCascade(() => etat(o)); });
      expect(traiter(o, 'garnison', 'present')).toBe('appliquee');
      expect(toBrass(bourseOf(etat(o).party[0]))).toBeLessThan(avant);
      expect([refus(o, 'garnison', 'parler'), refus(o, 'garnison', 'present')]).toEqual(['dejaParle', 'dejaOffert']);
      const { jauges, avis } = chefDuPoste(etat(o), A, 'garnison')!.vie!;
      expect(jauges?.['loyaute-d-un-chef' as never]?.notes, 'son seigneur').toEqual(['ecoute', 'present']);
      expect(avis?.[groupeDe(o)]?.['estime-d-un-chef' as never]?.notes).toEqual(['bien-parle', 'present-de-vous']);
    });
  });

  it('elle débauche un chef ébranlé d’un autre camp, qui la rejoint avec les siens, ou lui livre sa place', () => {
    const chezLaLigue = (loyal: number, or = 50) => {
      const o = seigneurDeA(GUILDE, { or });
      return rouverteAuLieu(o, (s) => ({
        compagnies: s.compagnies.map((c) => (c.id === groupeDe(o) ? { ...c, position: { lieu: D } } : c)) as never,
        postesDesLieux: commande(s, D, 'garnison', 'Jost', vie(loyal)),
      }));
    };
    const [loyal, pauvre, peu, tous] = [chezLaLigue(26), chezLaLigue(20, 0), chezLaLigue(20), chezLaLigue(20)];
    fermer(loyal, () => fermer(pauvre, () => fermer(peu, () => fermer(tous, () => {
      expect([refus(loyal, 'garnison', 'debaucher'), refus(pauvre, 'garnison', 'debaucher') === null]).toEqual(['chefLoyal', false]);
      const prix = toBrass(prixDuChef(etat(peu), { lieu: D, poste: 'garnison' })), avant = toBrass(bourseOf(etat(peu).party[0]));
      desA(peu, 5, 100, () => expect(traiter(peu, 'garnison', 'debaucher')).toBe('appliquee'));
      const c = compagnieParId(etat(peu), groupeDe(peu))!;
      expect([avant - toBrass(bourseOf(etat(peu).party[0])), nombreDHommes(c.effectif), etat(peu).party.map((h) => h.label).slice(1), departs(peu)[0].pour]).toEqual([prix, 1, ['Jost'], groupeDe(peu)]);
      desA(tous, 5, 1, () => expect(traiter(tous, 'garnison', 'debaucher')).toBe('appliquee'));
      expect([tenantEn(tous, D), chefDuPoste(etat(tous), D, 'garnison')?.nom]).toEqual([{ faction: { id: GUILDE } }, 'Jost']);
    }))));
  });

  it('le seigneur promeut un chef au poste vacant au-dessus du sien, ou le relève : loyal, il rentre dans le rang ; entamé, il part', () => {
    const chez = (loyal: number) => rouverteAuLieu(seigneurDeA(GUILDE, { veilleurs: 6 }), (s) => ({
      postesDesLieux: { ...commande(s, A, 'guet', 'Olga', vie(loyal, { caractere: 'ambition' })), [A]: { chefs: { guet: { ...CHEF('Olga'), vie: vie(loyal, { caractere: 'ambition' }) }, garnison: { id: SOLDAT, vacantDepuis: s.gameTime } } } } as never,
    }));
    const [promue, solide, entamee] = [chez(75), chez(75), chez(40)];
    fermer(promue, () => fermer(solide, () => fermer(entamee, () => {
      expect(traiter(promue, 'guet', 'promouvoir')).toBe('appliquee');
      expect([chefDuPoste(etat(promue), A, 'garnison')?.nom, chefDuPoste(etat(promue), A, 'guet')?.vacantDepuis]).toEqual(['Olga', etat(promue).gameTime]);
      expect([refus(promue, 'garnison', 'promouvoir'), chefDuPoste(etat(promue), A, 'garnison')?.vie?.jauges?.['loyaute-d-un-chef' as never]?.notes]).toEqual(['posteSuperieurTenu', ['promu', 'promu-ambition']]);
      for (const o of [solide, entamee]) desA(o, 5, 1, () => expect(traiter(o, 'guet', 'relever')).toBe('appliquee'));
      expect([auLieu(solide, A, 'guet'), departs(solide)]).toEqual([7, []]);
      expect([departs(entamee)[0], tenantEn(entamee, A)]).toMatchObject([{ chef: 'Olga', livre: false }, { compagnie: { id: groupeDe(entamee) } }]);
    })));
  });
});

describe('le commandement, en vue', () => {
  /** Les gestes que la vue offre envers le chef `chef`, chacun avec ce qui le ferme. */
  const gestes = (s: Jeu, chef: string) => Object.fromEntries(Object.entries(lieuTenuEnVue(s, { chef })!.commandement!.vu.vie!)
    .flatMap(([nom, g]) => (g && typeof g === 'object' && 'refus' in g ? [[nom, g.refus?.motif ?? null]] : [])));

  it('au seigneur, promouvoir et relever ; à un autre, débaucher qui est prêt à partir ; une compagnie de l’ordinateur au lieu y a son chef', () => {
    const avant = seigneurDeA(GUILDE, { or: 50 });
    const id = poserSous(avant, 'Écorcheurs', noms(1, 'e'), D, LIGUE, 'conquerants');
    const o = rouverteAuLieu(avant, (s) => ({ postesDesLieux: commande(s, A, 'garnison', 'Kurt', vie(40, { caractere: 'interet', compagnie: groupeDe(avant), estime: 70 })) }));
    fermer(o, () => {
      const s = etat(o);
      expect(gestes(s, 'garnison')).toEqual({ parler: null, present: null, appel: null, promouvoir: 'posteSuperieurTenu', relever: null });
      const { vu, chefs } = lieuTenuEnVue(s, {})!.commandement!;
      expect(vu.vie).toMatchObject({ caractere: 'interet', loyaute: { score: 40, palier: { id: 'entamee' } }, estime: { score: 70 }, parler: { chance: expect.any(Number), test: expect.any(String) } });
      expect(vu.vie!.relever!.partiraient).toBe(Math.round(chefs[0].hommes / 2));
      const enD: Jeu = { ...s, compagnies: s.compagnies.map((c) => (c.id === groupeDe(o) ? { ...c, position: { lieu: D } } : c)), postesDesLieux: commande(s, D, 'garnison', 'Jost', vie(20)) };
      expect(lieuTenuEnVue(enD)!.commandement!.chefs.map((c) => [c.id, c.compagnie])).toContainEqual([id, 'Écorcheurs']);
      expect(gestes(enD, 'garnison')).toEqual({ parler: null, present: null, appel: 'estimeTropBasse', debaucher: null });
      expect(gestes(enD, id)).toEqual({ parler: null, present: null });
    });
  });

  it('la règle éteinte, un poste n’a que son titulaire et nul ne traite avec lui', () => {
    const o = partie({ [A]: garnison(10) }, { sous: JOUR, regles: { 'loyaute-des-chefs': false }, chefs: { [A]: { garnison: CHEF('Kurt') } } });
    fermer(o, () => {
      const s = etat(o);
      const enA: Jeu = { ...s, compagnies: s.compagnies.map((c) => (c.id === groupeDe(o) ? { ...c, position: { lieu: A } } : c)) };
      expect(lieuTenuEnVue(enA)!.commandement!.vu).toMatchObject({ chef: { nom: 'Kurt' }, vie: null });
      expect(refus(o, 'garnison', 'present')).toBe('regleEteinte');
    });
  });
});

describe('l’ambition', () => {
  it('un poste vacant depuis une semaine va au chef ambitieux d’un poste moindre ; un héros qui le prend s’en fait un rival', () => {
    const chez = () => rouverteAuLieu(seigneurDeA(GUILDE, { veilleurs: 6, sous: JOUR }), (s) => ({
      postesDesLieux: { ...s.postesDesLieux, [A]: { chefs: { guet: { ...CHEF('Olga'), vie: vie(undefined, { caractere: 'ambition' }) }, garnison: { id: SOLDAT, vacantDepuis: s.gameTime - 8 * MINUTES_PER_DAY } } } } as never,
    }), JOUR);
    const [ambitieuse, evincee] = [chez(), chez()];
    fermer(ambitieuse, () => fermer(evincee, () => {
      tour(ambitieuse, groupeDe(ambitieuse));
      expect([chefDuPoste(etat(ambitieuse), A, 'garnison')?.nom, faits(ambitieuse, 'poste-pris')[0].chef]).toEqual(['Olga', 'Olga']);
      auSiege(evincee, 'prendreLePoste', [groupeDe(evincee), 'meneur', 'garnison']);
      expect(estime(evincee, A, 'guet')).toBe(0);
      const c = compagnieParId(etat(evincee), groupeDe(evincee))!;
      expect(refusDAffecter(etat(evincee) as never, c.id, { profil: SOLDAT, nombre: 1, de: { lieu: A, poste: 'guet' }, vers: { poste: 'guet' } })).toEqual({ motif: 'chefRival' });
      expect([hommesAMobiliser(etat(evincee), c), refus(evincee, 'guet', 'debaucher')]).toEqual([10, 'sonPropreCamp']);
    }));
  });
});

describe('l’équilibre, à graine', () => {
  it('un chef que rien ne maltraite ne trahit jamais, et moins d’un chef sur vingt s’en va en vingt semaines de guerre menée par l’ordinateur', () => {
    let chefs = 0, partis = 0;
    for (const graine of [1, 2]) {
      const o = partie({ [A]: milice(6, garnison(12)), [B]: garnison(10), [C]: garnison(8), [D]: garnison(12) }, {
        sous: SEMAINE, graine, tenants: { [C]: LIGUE, [D]: LIGUE },
        chefs: tableTotale([A, B, C, D], (l) => ({ garnison: CHEF(`Chef de ${l}`) })),
      });
      poserSous(o, 'Ligue', noms(4, 'l'), D, LIGUE, 'conquerants');
      poserSous(o, 'Guilde', noms(4, 'g'), A, GUILDE, 'conquerants');
      fermer(o, () => {
        chefs += lesChefs(etat(o)).length;
        for (let i = 0; i < 20; i++) tour(o);
        partis += departs(o).length;
        for (const ref of lesChefs(etat(o))) expect(leChef(etat(o), ref)!.vie).toBeDefined();
      });
    }
    expect([chefs >= 8, partis / chefs <= 0.05], `${partis} partis sur ${chefs}`).toEqual([true, true]);
  });
});
