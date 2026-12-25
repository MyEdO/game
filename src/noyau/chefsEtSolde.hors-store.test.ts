/**
 * LES CHEFS DE POSTE, LA RELÈVE DES MORTS ET LA SOLDE (MyEdO/game#7672, MyEdO/game#5349) : le chef d'un poste mène ses hommes et peut
 * mourir ; un héros, ou un homme du rang une semaine plus tard, prend sa place ; un lieu remplace ses morts tant que sa milice y
 * suffit ; des hommes en nombre se paient, partent impayés, ou leur commandant les retient.
 */
import { describe, expect, it } from 'vitest';
import { rouvrirLaSauvegarde, type PartieAuGroupe } from '../hote/partie';
import { auSiege } from '../hote/geste.testkit';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../hote/rencontre';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { nombreDHommes } from '../engine/effectifs';
import { fromBrass, statusBudgetBrass, toBrass } from '../engine/money';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import { lireSave, snapshotSave } from './persistance/save';
import { compagnieParId } from './compagnies';
import { heros } from './herosDeRencontre.testkit';
import { chefDuPoste, refusDAffecter } from './garde';
import { refusDePrendreLePoste } from './chefsDePoste';
import { lignesDeLaSolde, refusDeFixerLaSolde, soldeDuJour } from './soldeDesTroupes';
import { RESUMEES, SOLDAT, auLieu, deJours, faits, gardes, garnison, groupeDe, noms, partie, sousLesFactionsDeTest, tour } from '../bancDeLaGarde.testkit';
import { A, D, E, jouerLesOps, ordonnerAuSiege, poserSous } from './tourDeCampagne.testkit';

sousLesFactionsDeTest();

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
        expect(chefEn(o, D)).toEqual({ id: OFFICIER, vacantDepuis: expect.any(Number), ...(mort ? { mort } : {}) });
        expect(faits(o, 'poste-vacant')).toMatchObject([{ lieu: { id: D }, poste: 'garnison', chef: 'Otto' }]);
        expect(chefEn(o, A), 'celui du refuge garde sa place').toEqual(KURT.garnison);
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
      const affecte = () => refusDAffecter(s(), p, { profil: SOLDAT, nombre: 1, de: { lieu: A as never, poste: 'garnison' }, vers: { poste: 'garnison' } })?.motif ?? null;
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
      expect(chefEn(o, A)).toEqual({ id: OFFICIER });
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
    const epuisee = apresLaPrise(100, { milice: [{ id: SOLDAT, nombre: 1 }] }, 2);
    expect(epuisee.garnison - epuisee.entame, 'une milice d’un homme n’en donne qu’un').toBeLessThanOrEqual(1);
    expect([epuisee.milice, epuisee.manquants > 0]).toEqual([0, true]);
  });
});

describe('le duel contre le chef adverse (ADE II 08 l.225)', () => {
  it.each([[OFFICIER, [], 95], ['kazgar-rognisson' as typeof SOLDAT, ['rune-de-decoupe', 'rune-de-tranchant'], 99]] as const)('le groupe y affronte le chef %s ; vaincu, il tombe avec la bataille, son poste est vacant, et il garde son arme, runes comprises', (chef, runes, valeur) => {
    let vu = false;
    for (let graine = 1; graine <= 40 && !vu; graine++) {
      const posee = partie({ [A]: garnison(20) }, { graine, chefs: { [A]: { garnison: { id: chef, nom: 'Kurt' } } }, party: [heros('meneur', valeur, ['epee-batarde']), heros('second', valeur, ['epee-batarde'])] });
      const groupe = groupeDe(posee);
      const l = poserSous(posee, 'Ligue', noms(14, 'l'), A, LIGUE, undefined);
      jouerLesOps(posee, { op: 'changerDeFaction', compagnie: { id: groupe }, faction: { id: LIGUE } } as never);
      const save = snapshotSave(posee.partie.etat(), '2026-12-23T00:00:00.000Z');
      posee.partie.fermer();
      const o = rouvrirLaSauvegarde(save, RESUMEES, () => {}, 0, { cadence: 'auto', desFixes: false });
      try {
        const s = () => o.partie.etat();
        const recus = [auSiege(o, 'ouvrirLeLieu'), ...[groupe, l].map((id) => auSiege(o, 'ordonner', [id, { verbe: 'tenir' }])), auSiege(o, 'resoudreLeTour')];
        jouerLesGestesAttendus(o, recus, {}, () => null);
        expect(Object.keys(s().massBattle!.sceneEncounters!)).toContain('duel');
        expect(s().scene!.encounters.map((e) => e.members?.length), 'la troupe, puis le chef').toEqual([2, 1]);
        if (!s().massBattle!.situation.includes('duel')) continue;
        let general = false;
        const sac = () => s().party.flatMap((h) => h.items ?? []).map((i) => i.trappingId);
        const avant = sac();
        jouerLesGestesAttendus(o, [], {
          choisir: (f, e) => {
            const mb = e.massBattle;
            if (f.cle !== 'batailleDeMasse' || mb!.phase === 'over' || mb!.resolvedScenes.length) return choisirSansJoueur(f, e);
            return { type: 'fenetreChoisir', args: ['batailleDeMasse', 'scene', 'duel'] } as never;
          },
        }, (e) => {
          const adverses = e.battle?.combatants.filter((c) => c.kind === 'ennemi') ?? [];
          if (e.battle) expect(adverses.map((c) => [c.creatureId, c.weapons[0]?.qualities?.map((q) => q.id).filter((q) => q.startsWith('rune-'))])).toEqual([[chef, runes]]);
          general ||= !!e.massBattle?.generalAbattu;
          return null;
        });
        if (!general) continue;
        vu = true;
        expect(chefEn(o, A)).toEqual({ id: chef, vacantDepuis: expect.any(Number), mort: true });
        expect(faits(o, 'poste-vacant')).toMatchObject([{ lieu: { id: A }, chef: 'Kurt' }]);
        expect([sac(), s().objetsAuSol], 'rien ne se prend sur lui').toEqual([avant, {}]);
      } finally {
        o.partie.fermer();
      }
    }
    expect(vu, 'le chef est tombé').toBe(true);
  });
});
