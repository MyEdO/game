import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyOps } from '../engine/ops';
import { poserLeModulateurDesJets } from '../engine/tests';
/**
 * LES CHEFS DE POSTE, LA RELÈVE DES MORTS ET LA SOLDE (MyEdO/game#7672, MyEdO/game#5349) : le chef d'un poste mène ses hommes et peut
 * mourir ; un héros, ou un homme du rang une semaine plus tard, prend sa place ; un lieu remplace ses morts tant que sa milice y
 * suffit ; ses hommes gagnent en métier ; des hommes en nombre se paient, partent impayés, ou leur commandant les retient.
 */
import { describe, expect, it } from 'vitest';
import { rouvrirLaSauvegarde, type PartieAuGroupe } from '../hote/partie';
import { auSiege } from '../hote/geste.testkit';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../hote/rencontre';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { nombreDHommes } from '../engine/effectifs';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { puissancesDeDepart } from '../engine/massBattle';
import { buildActorView } from '../engine/actorView';
import { fromBrass, statusBudgetBrass, toBrass } from '../engine/money';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import { lireSave, snapshotSave } from './persistance/save';
import { compagnieParId } from './compagnies';
import { heros } from './herosDeRencontre.testkit';
import { aguerrirLesSurvivants, chefDuPoste, hommesEnNombre, refusDAffecter } from './garde';
import type { Jeu } from './etat';
import { refusDePrendreLePoste } from './chefsDePoste';
import { lignesDeLaSolde, refusDeFixerLaSolde, soldeDuJour } from './soldeDesTroupes';
import {
  RESUMEES,
  SOLDAT,
  auLieu,
  deJours,
  faits,
  fermer,
  gardes,
  garnison,
  groupeDe,
  noms,
  partie,
  sousLesFactionsDeTest,
  tour,
} from '../bancDeLaGarde.testkit';
import { A, D, E, jouerLesOps, ordonnerAuSiege, poserSous } from './tourDeCampagne.testkit';
import { resoudreAuSiege } from '../tourAuSiege.testkit';

sousLesFactionsDeTest();

const CAT = catalogueDuProcessus();
const OFFICIER = 'officier' as typeof SOLDAT;
const KURT = { garnison: { id: OFFICIER, nom: 'Kurt' } };
/** Un jour d'un soldat de niveau 2 (Argent 3). LDB 08 ; LDB 19 */
const ENTIER = statusBudgetBrass('argent', 3);
const COUT = { 'cout-de-la-guerre': true } as const;

const chefEn = (o: PartieAuGroupe, lieu: string) => chefDuPoste(o.partie.etat(), lieu as never, 'garnison');
const morts = (o: PartieAuGroupe, lieu: string) => nombreDHommes(o.partie.etat().postesDesLieux[lieu as never]?.manquants, 'garnison');
/** Fait servir la compagnie `id` à la faction `faction`, au lieu `lieu`. */
const servir = (o: PartieAuGroupe, id: string, faction: string, lieu: string) =>
  jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id }, faction: { id: faction } } as never, { op: 'deplacerCompagnie', compagnie: { id }, vers: { lieu: { id: lieu } } } as never);
/** Le groupe, tenant de A, mène `nombre` hommes de sa garnison. */
function mener(o: PartieAuGroupe, nombre: number): void {
  servir(o, groupeDe(o), GUILDE, A);
  jouerLesOps(o, { op: 'changerDeTenant', lieu: { lieu: { id: A } }, tenant: { compagnie: { id: groupeDe(o) } } } as never);
  auSiege(o, 'affecterDesHommes', [groupeDe(o), { profil: SOLDAT, nombre, de: { lieu: A, poste: 'garnison' }, vers: { poste: 'garnison' } }]);
  expect(nombreDHommes(compagnieParId(o.partie.etat(), groupeDe(o))!.effectif)).toBe(nombre);
  o.partie.etat().ouvrirLeLieu();
}
const riche = (h: Combatant, sous: number) => withBourseMoney(h, fromBrass(sous), idsDeTest);
const bourse = (o: PartieAuGroupe) => o.partie.etat().party.flatMap((h) => h.items ?? []).reduce((n, i) => n + (i.money ? toBrass(i.money) : 0), 0);
function rouverte(o: PartieAuGroupe) {
  const lue = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-23T00:00:00.000Z')), null);
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  return rouvrirLaSauvegarde(lue, RESUMEES, () => {});
}

describe('les chefs de poste (MyEdO/game#7672)', () => {
  it('le chef mène la garde en fiche, sous son nom ; la sauvegarde de sa rencontre en attente le garde', () => {
    const o = partie({ [A]: garnison(4) }, { party: [heros('meneur', 40, [])], chefs: { [A]: KURT } });
    try {
      servir(o, groupeDe(o), LIGUE, A);
      o.partie.etat().ouvrirLeLieu();
      tour(o, groupeDe(o));
      const [garde] = gardes(o);
      expect(garde.reserve.map((m) => [m.chef, m.heros.creatureId])).toEqual([['garnison', OFFICIER], ...Array(4).fill([undefined, SOLDAT])]);
      expect(garde.reserve[0].heros.label).toBe('Kurt');
      const r = rouverte(o);
      expect(r.partie.etat().compagnies).toEqual(o.partie.etat().compagnies);
      r.partie.fermer();
    } finally {
      o.partie.fermer();
    }
  });

  it('un lieu perdu perd son chef, mort ou parti, le capitaine chassé redevient un homme du refuge ; un homme du rang prend le poste au bout d’une semaine, et la partie le dit', () => {
    const sorts = new Set<boolean>();
    for (let graine = 1; graine <= 12 && sorts.size < 2; graine++) {
      const o = partie({ [A]: garnison(10), [D]: garnison(11) }, { graine, sous: deJours(1), chefs: { [A]: KURT, [D]: { garnison: { id: OFFICIER, nom: 'Otto' } } } });
      try {
        const l = poserSous(o, 'Ligue', noms(30, 'l'), D, LIGUE, undefined);
        tour(o, l);
        const mort = faits(o, 'mort').some((f) => f.heros.nom === 'Otto');
        sorts.add(mort);
        expect(chefEn(o, D)).toEqual({ id: OFFICIER, vacantDepuis: expect.any(Number), ...(mort ? { mort } : { vie: expect.any(Object) }) });
        expect(faits(o, 'poste-vacant')).toMatchObject([{ lieu: { id: D }, poste: 'garnison', chef: 'Otto' }]);
        expect(chefEn(o, A), 'celui du refuge garde sa place').toMatchObject(KURT.garnison);
        const morts = faits(o, 'pertes').filter((f) => f.compagnie.id !== l).reduce((n, f) => n + f.hommes, 0);
        expect(auLieu(o, A)).toBeGreaterThanOrEqual(21 - morts);
        const r = rouverte(o);
        expect(r.partie.etat().postesDesLieux, 'chefs et morts à remplacer se rouvrent').toEqual(o.partie.etat().postesDesLieux);
        r.partie.fermer();
      } finally {
        o.partie.fermer();
      }
    }
    expect(sorts, 'le capitaine meurt dans une partie, s’échappe dans une autre').toEqual(new Set([true, false]));
  });

  it('un héros prend la place d’un chef perdu, commande ses hommes sans tenir le lieu, puis la quitte ; un homme du rang la prend une semaine après', () => {
    const o = partie({ [A]: garnison(11) }, { sous: deJours(4), chefs: { [A]: KURT } });
    try {
      const s = () => o.partie.etat();
      const refus = () => refusDePrendreLePoste(s(), p, 'meneur', 'garnison')?.motif ?? null;
      const affecte = () => refusDAffecter(s(), p, { profil: s().worldMap!.places.find((x) => x.id === A)!.effectif!.garnison![0].id, nombre: 1, de: { lieu: A as never, poste: 'garnison' }, vers: { poste: 'garnison' } })?.motif ?? null;
      const p = poserSous(o, 'Compagnie du meneur', ['meneur'], E, LIGUE, undefined);
      const l = poserSous(o, 'Ligue', noms(30, 'l'), A, LIGUE, undefined);
      servir(o, p, GUILDE, A);
      expect(refus(), 'le chef vit').toBe('posteTenu');
      servir(o, p, LIGUE, E);
      tour(o, l, p);
      expect(faits(o, 'prise').map((f) => f.lieu.id)).toContain(A);
      expect(chefEn(o, A)?.vacantDepuis).toBeDefined();
      ordonnerAuSiege(o, l, { verbe: 'rejoindre' });
      tour(o, p);
      const hommes = auLieu(o, A, 'garnison');
      expect(hommes, 'la compagnie y est garnison').toBeGreaterThan(1);

      servir(o, p, LIGUE, A);
      expect([refus(), affecte()]).toEqual([null, 'lieuNonCommande']);
      auSiege(o, 'prendreLePoste', [p, 'meneur', 'garnison']);
      expect(chefEn(o, A)).toEqual({ id: OFFICIER, heros: { id: 'meneur' } });
      expect([refus(), affecte()], 'il commande').toEqual(['posteTenu', null]);
      tour(o, p);
      expect(chefEn(o, A), 'il le garde').toEqual({ id: OFFICIER, heros: { id: 'meneur' } });
      auSiege(o, 'quitterLeCommandement', [p, 'meneur']);
      expect(faits(o, 'poste-vacant').map((f) => f.chef)).toEqual(['Kurt', 'Héros meneur']);
      tour(o, p);
      expect(chefEn(o, A)?.vacantDepuis, 'quatre jours').toBeDefined();
      tour(o, p);
      expect(chefEn(o, A)).toMatchObject({ id: OFFICIER, vie: expect.any(Object) });
      expect(auLieu(o, A, 'garnison') + morts(o, A)).toBeGreaterThanOrEqual(hommes);
      expect(faits(o, 'poste-pris').map((f) => f.heros?.nom)).toEqual(['Héros meneur', undefined]);
    } finally {
      o.partie.fermer();
    }
  });
});

describe('la solde des troupes (ADE II 08 l.55-56)', () => {
  it('le groupe paie ses hommes chaque jour au Statut de leur carrière, entiers ou à demi ; sans la règle, rien', () => {
    for (const [regles, demie, du] of [[COUT, false, ENTIER * 10], [COUT, true, ENTIER * 5], [{}, false, 0]] as const) {
      const o = partie({ [A]: garnison(20) }, { sous: deJours(1), regles, party: [riche(heros('meneur', 40, []), 100_000)] });
      try {
        mener(o, 10);
        expect(toBrass(soldeDuJour(compagnieParId(o.partie.etat(), groupeDe(o))!, o.partie.etat().catalogue))).toBe(ENTIER * 10);
        if (demie) auSiege(o, 'fixerLaSolde', [groupeDe(o), true]);
        expect(lignesDeLaSolde(o.partie.etat(), [groupeDe(o)]).map((l) => l.value)).toEqual(demie ? [-10] : []);
        const avant = bourse(o);
        tour(o, groupeDe(o));
        expect(avant - bourse(o), JSON.stringify([regles, demie])).toBe(du);
        expect(refusDeFixerLaSolde(o.partie.etat(), groupeDe(o))?.motif ?? null).toBe(du ? null : 'regleEteinte');
      } finally {
        o.partie.fermer();
      }
    }
  });

  it('impayés deux jours, les hommes partent et rentrent au lieu, ou leur commandant les retient, à –20 ; nul homme ne se perd', () => {
    const vus = new Set<string>();
    for (let graine = 1; graine <= 12 && vus.size < 2; graine++) {
      const o = partie({ [A]: garnison(20) }, { sous: deJours(1), regles: COUT, graine, party: [riche(heros('meneur', 40, []), 0)] });
      try {
        mener(o, 10);
        const effectif = () => nombreDHommes(compagnieParId(o.partie.etat(), groupeDe(o))!.effectif);
        tour(o, groupeDe(o));
        expect(faits(o, 'solde')).toMatchObject([{ etat: 'impayee', jours: 1 }]);
        expect(effectif(), 'un jour, ils restent').toBe(10);
        tour(o, groupeDe(o));
        const retenus = effectif() > 0;
        vus.add(retenus ? 'retenus' : 'partis');
        expect(auLieu(o, A) + effectif()).toBe(20);
        if (retenus) {
          expect(faits(o, 'solde').filter((f) => f.etat === 'retenue')).toHaveLength(1);
          expect(lignesDeLaSolde(o.partie.etat(), [groupeDe(o)]).map((l) => l.value)).toEqual([-20]);
        } else expect(faits(o, 'troupe-partie')).toMatchObject([{ hommes: 10, refuge: { id: A } }]);
      } finally {
        o.partie.fermer();
      }
    }
    expect([...vus].sort()).toEqual(['partis', 'retenus']);
  });
});

describe('la solde sous les gardes (VDM 12 l.318)', () => {
  /** MUTATION : `entrepris` ôté de `solde` (`tourDeCampagne/actions.ts`) : rouge. */
  it.each([[5, 10], [98, 0]])('le commandant aux Vapeurs, son Commandement réussi, un Calme au dé %i : %i hommes restent', (calme, restent) => {
    const o = partie({ [A]: garnison(20) }, { sous: deJours(1), regles: COUT, party: [riche(heros('meneur', 40, []), 0)] });
    const vus: (string | undefined)[] = [];
    const precedent = poserLeModulateurDesJets((jet, roll, cible, origine) => {
      const id = jet.teste.skill?.id;
      if (id !== 'commandement' && id !== 'calme') return precedent?.(jet, roll, cible, origine);
      vus.push(id);
      return { roll: id === 'calme' ? calme : 1, dr: 0, solde: 0 };
    });
    try {
      mener(o, 10);
      for (const h of o.partie.etat().party) applyOps(h, [{ op: 'testDAgir', tests: [{ skill: { id: 'calme' }, difficulty: 'accessible' }], avantUnTest: { sauf: ['calme'] } } as unknown as GameOp], { idNeuf: idsDeTest, auteurId: null });
      tour(o, groupeDe(o));
      tour(o, groupeDe(o));
      expect([vus.slice(-2), nombreDHommes(compagnieParId(o.partie.etat(), groupeDe(o))!.effectif)]).toEqual([['commandement', 'calme'], restent]);
    } finally {
      poserLeModulateurDesJets(precedent);
      o.partie.fermer();
    }
  });
});

describe('la relève des morts (MyEdO/game#7672)', () => {
  const apresLaPrise = (pct: number, reste: EffectifDuLieu, tours: number) => {
    const o = partie({ [D]: { ...garnison(100), ...reste } }, { sous: deJours(7), regles: { 'remplacement-des-morts-pct': pct } });
    try {
      const l = poserSous(o, 'Ligue', noms(6, 'l'), D, LIGUE, undefined);
      tour(o, l);
      const entame = auLieu(o, D, 'garnison');
      jouerLesOps(o, { op: 'changerDeFaction', compagnie: { id: l }, faction: { id: GUILDE } } as never);
      for (let i = 0; i < tours; i++) tour(o);
      return { entame, garnison: auLieu(o, D, 'garnison'), milice: auLieu(o, D, 'milice'), manquants: morts(o, D) };
    } finally {
      o.partie.fermer();
    }
  };

  it('chaque semaine rend une part des hommes au complet, prise sur la milice jusqu’à l’épuiser ; à zéro, les morts ne reviennent pas', () => {
    const jamais = apresLaPrise(0, {}, 2);
    expect(jamais.garnison, 'la bataille a tué').toBeLessThan(100);
    expect([jamais.garnison, jamais.manquants]).toEqual([jamais.entame, 100 - jamais.entame]);
    const releves = apresLaPrise(100, {}, 1);
    expect([releves.garnison, releves.manquants]).toEqual([100, 0]);
    const epuisee = apresLaPrise(100, { milice: [{ id: SOLDAT, count: 1 }] }, 2);
    expect(epuisee.garnison - epuisee.entame, 'une milice d’un homme n’en donne qu’un').toBeLessThanOrEqual(1);
    expect([epuisee.milice, epuisee.manquants > 0]).toEqual([0, true]);
  });
});

describe('des troupes qui s’aguerrissent (MyEdO/game#7709)', () => {
  const RECRUE = 'jeune-recrue-soldats-mercenaires' as typeof SOLDAT, SERGENT = 'sergent' as typeof SOLDAT;
  const recrues = (nombre: number): EffectifDuLieu => ({ garnison: [{ id: RECRUE, count: nombre }, { id: SOLDAT, count: 10 }] });
  const rang = (o: PartieAuGroupe, lieu: string) => Object.fromEntries((o.partie.etat().worldMap!.places.find((p) => p.id === lieu)?.effectif?.garnison ?? []).map((t) => [t.id, t.count]));

  const puissance = (garnison: EffectifDuLieu['garnison']) => {
    const vues = (effectif: EffectifDuLieu) => hommesEnNombre({ compagnies: [{ id: 'x', effectif } as never] }, ['x' as never], CAT).flatMap(({ homme, nombre }) => Array(nombre).fill(buildActorView(homme, CAT)!));
    return puissancesDeDepart(vues({ garnison }), vues({ garnison: [{ id: RECRUE, count: 100 }] }), CAT).allie;
  };

  it('après la bataille, une part des survivants monte d’un niveau, et leurs morts sont remplacés par des recrues', () => {
    const o = partie({ [D]: garnison(100) }, { sous: deJours(7), regles: { 'aguerrissement-pct': 5, 'remplacement-des-morts-pct': 100, 'entrainement-pct': 0 } });
    fermer(o, () => {
      const l = poserSous(o, 'Ligue', noms(6, 'l'), D, LIGUE, undefined);
      tour(o, l);
      const { [RECRUE]: releve = 0, [SOLDAT]: soldats, [SERGENT]: sergents } = rang(o, D);
      expect([sergents, faits(o, 'aguerris').map((f) => f.hommes)]).toEqual([Math.ceil((soldats + sergents) / 20), [sergents]]);
      expect(releve, 'la bataille a tué').toBeGreaterThan(0);
      expect(releve + soldats + sergents).toBe(100);
    });
  });

  it('au plus un homme par adversaire monte ; sans part, nul n’y gagne', () => {
    for (const [pct, attendu] of [[100, 6], [0, undefined]] as const) {
      const o = partie({ [D]: garnison(200) }, { sous: deJours(1), regles: { 'aguerrissement-pct': pct } });
      fermer(o, () => {
        tour(o, poserSous(o, 'Ligue', noms(6, 'l'), D, LIGUE, undefined));
        expect([faits(o, 'issue').length, rang(o, D)[SERGENT]]).toEqual([1, attendu]);
      });
    }
  });

  it('au plateau, les hommes engagés en fiches montent aussi et rentrent à leur nouveau profil', () => {
    const c = { id: 'x', effectif: garnison(1), reserve: [1, 2].map((i) => ({ heros: heros(`h${i}`, 40, []), homme: { poste: 'garnison', id: SOLDAT } })) };
    let s = { compagnies: [c], catalogue: CAT } as unknown as Jeu;
    const montes = aguerrirLesSurvivants(() => s as never, ((f: (x: Jeu) => Partial<Jeu>) => { s = { ...s, ...f(s) }; }) as never, ['x' as never], 9);
    expect([montes.map((m) => m.hommes), nombreDHommes(s.compagnies[0].effectif)]).toEqual([[1], 1]);
    expect(s.compagnies[0].effectif!.garnison).toEqual([{ id: SERGENT, count: 1 }]);
    s = { ...s, compagnies: [{ ...s.compagnies[0], effectif: {} }] };
    aguerrirLesSurvivants(() => s as never, ((f: (x: Jeu) => Partial<Jeu>) => { s = { ...s, ...f(s) }; }) as never, ['x' as never], 9);
    expect(s.compagnies[0].reserve.map((m) => m.homme!.id)).toEqual([SERGENT, SOLDAT]);
  });

  it('une garnison d’élite décimée puis relevée en recrues ne vaut plus qu’une troupe ordinaire (ADE II 08 l.41-42)', () => {
    const [vieille, relevee] = [[{ id: SOLDAT, count: 90 }, { id: SERGENT, count: 10 }], [{ id: SOLDAT, count: 54 }, { id: SERGENT, count: 6 }, { id: RECRUE, count: 40 }]].map(puissance);
    expect([vieille - relevee, relevee]).toEqual([30, puissance([{ id: RECRUE, count: 100 }])]);
  });

  it('un poste forme ses recrues de semaine en semaine sous son chef, et s’arrête quand il n’en a plus ; sans chef, il n’en forme pas ; la milice non plus (LDB 08 l.1332)', () => {
    const o = partie({ [A]: { ...recrues(10), milice: [{ id: RECRUE, count: 10 }] } }, { sous: deJours(8), regles: { 'entrainement-pct': 30 }, chefs: { [A]: KURT } });
    fermer(o, () => {
      const vus = [1, 2].map(() => { tour(o); return rang(o, A); });
      expect(vus).toEqual([{ [RECRUE]: 4, [SOLDAT]: 16 }, { [SOLDAT]: 20 }]);
      expect(o.partie.etat().worldMap!.places.find((p) => p.id === A)!.effectif!.milice).toEqual([{ id: RECRUE, count: 10 }]);
      expect(faits(o, 'recrues-formees')).toMatchObject([{ lieu: { id: A }, poste: 'garnison' }]);
    });
    const sans = partie({ [A]: recrues(10) }, { sous: deJours(8), regles: { 'entrainement-pct': 30 }, chefs: { [A]: KURT } });
    const vacant = rouvrirLaSauvegarde((() => {
      const save = snapshotSave({ ...sans.partie.etat(), postesDesLieux: { [A]: { chefs: { garnison: { id: SOLDAT, vacantDepuis: sans.partie.etat().gameTime } } } } } as never, '2026-12-24T00:00:00.000Z');
      sans.partie.fermer();
      return save;
    })(), deJours(8), () => {}, 0, { cadence: 'auto', desFixes: false });
    fermer(vacant, () => {
      const avant = rang(vacant, A);
      tour(vacant);
      expect(rang(vacant, A)[RECRUE]).toBe(avant[RECRUE]);
    });
  });
});

describe('le duel contre le chef adverse (ADE II 08 l.225)', () => {
  it.each([[OFFICIER, []], ['kazgar-rognisson' as typeof SOLDAT, ['rune-de-decoupe', 'rune-de-tranchant']]] as const)('le groupe y affronte le chef %s ; vaincu, il tombe avec la bataille, son poste est vacant, et il garde son arme, runes comprises', (chef, runes) => {
    let vu = false;
    for (let graine = 1; graine <= 80 && !vu; graine++) {
      const posee = partie({ [A]: garnison(20) }, { graine, chefs: { [A]: { garnison: { id: chef, nom: 'Kurt' } } }, party: [heros('meneur', 99, ['epee-batarde']), heros('second', 99, ['epee-batarde'])] });
      const groupe = groupeDe(posee);
      const l = poserSous(posee, 'Ligue', noms(14, 'l'), A, LIGUE, undefined);
      jouerLesOps(posee, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } } as never);
      const save = snapshotSave(posee.partie.etat(), '2026-12-23T00:00:00.000Z');
      posee.partie.fermer();
      const o = rouvrirLaSauvegarde(save, RESUMEES, () => {}, 0, { cadence: 'auto', desFixes: false });
      try {
        const s = () => o.partie.etat();
        const recus = [auSiege(o, 'ouvrirLeLieu'), ...[groupe, l].map((id) => auSiege(o, 'ordonner', [id, { verbe: 'tenir' }])), resoudreAuSiege(o)];
        jouerLesGestesAttendus(o, recus, {}, () => null);
        expect(Object.keys(s().massBattle!.sceneEncounters!)).toContain('duel');
        expect(s().scene!.encounters.map((e) => e.members?.length), 'la troupe, puis le chef').toEqual([2, 1]);
        if (!s().massBattle!.situation.includes('duel')) continue;
        let general = false;
        const butin = () => [...s().party.flatMap((h) => h.items ?? []), ...Object.values(s().objetsAuSol).flat()].map((i) => i.trappingId).sort();
        const avant = butin();
        jouerLesGestesAttendus(o, [], {
          choisir: (f, e) => {
            const mb = e.massBattle;
            if (f.cle !== 'batailleDeMasse' || mb!.phase === 'over' || mb!.resolvedScenes.length) return choisirSansJoueur(f, e);
            return { type: 'fenetreChoisir', args: ['batailleDeMasse', 'scene', 'duel'] } as never;
          },
        }, (e) => {
          const adverses = e.battle?.combatants.filter((c) => c.camp === 'ennemis') ?? [];
          if (e.battle) expect(adverses.map((c) => [c.creatureId, c.weapons[0]?.qualities?.map((q) => q.id).filter((q) => q.startsWith('rune-'))])).toEqual([[chef, runes]]);
          general ||= !!e.massBattle?.generalAbattu;
          return null;
        });
        if (!general) continue;
        vu = true;
        expect(chefEn(o, A)).toEqual({ id: chef, vacantDepuis: expect.any(Number), mort: true });
        expect(faits(o, 'poste-vacant')).toMatchObject([{ lieu: { id: A }, chef: 'Kurt' }]);
        expect(butin(), 'rien ne se prend sur lui, ni ne tombe de lui').toEqual(avant);
      } finally {
        o.partie.fermer();
      }
    }
    expect(vu, 'le chef est tombé').toBe(true);
  });
});

describe('l’armée vaincue (ADE II 08 l.124)', () => {
  it('qui tient au lieu de fuir y laisse tous ses hommes, dont le Destin seul sauve les membres', () => {
    const indemnes: Partial<Record<'fuir' | 'tenir', number>> = {};
    for (const choix of ['fuir', 'tenir'] as const) {
      for (let graine = 1; graine <= 20 && indemnes[choix] === undefined; graine++) {
        const posee = partie({ [A]: garnison(24) }, { graine, party: [heros('meneur', 5, [])] });
        const groupe = groupeDe(posee);
        const l = poserSous(posee, 'Ligue', noms(20, 'l'), A, LIGUE, undefined);
        jouerLesOps(posee, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } } as never);
        const save = snapshotSave(posee.partie.etat(), '2026-12-23T00:00:00.000Z');
        posee.partie.fermer();
        const o = rouvrirLaSauvegarde(save, RESUMEES, () => {}, 0, { cadence: 'manuel', desFixes: false });
        const avant = compagnieParId(o.partie.etat(), l)!.reserve.map((m) => m.heros.fate);
        try {
          const recus = [auSiege(o, 'ouvrirLeLieu'), ...[groupe, l].map((id) => auSiege(o, 'ordonner', [id, { verbe: 'tenir' }])), resoudreAuSiege(o)];
          let choisi = false;
          jouerLesGestesAttendus(o, recus, {
            choisir: (f, e) => {
              if (f.etape?.kind !== 'bataille-cloture' || f.etape.chosen != null) return choisirSansJoueur(f, e);
              choisi = true;
              return { type: 'jetRegler', args: ['cascade', 'choix', choix, f.etape.id] } as never;
            },
          }, () => null);
          if (choisi) indemnes[choix] = compagnieParId(o.partie.etat(), l)!.reserve.filter((m, i) => m.heros.fate === avant[i]).length;
        } finally {
          o.partie.fermer();
        }
      }
    }
    expect(indemnes.tenir).toBe(0);
    expect(indemnes.fuir).toBeGreaterThan(0);
  });
});
