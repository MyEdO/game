/** LA RÉSERVE DE MALEPIERRE d'une bande (MyEdO/game#5215) : ce qui y entre et en sort, ce que sa faction en fait, ce que l'IA en vend, qui la
 *  pille, et la campagne qu'elle gagne ou perd. */
import { noyauDe } from '../../../src/noyau/banc.testkit';
import { afterEach, describe, expect, it } from 'vitest';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { comptoirEnScene, REGARD_NEUF } from '../../../src/hote/comptoirEnScene';
import { reserveEnScene } from '../../../src/hote/reserveEnScene';
import {
  auCoffre,
  compagnieParId,
  effectifDeLaCompagnie,
  entreeDe,
  flowFromEffects,
  PARTICIPANT_LOCAL,
  PA_PER_CO,
  toBrass,
  totalDesBourses,
  type Jeu,
} from '../../../src/noyau';
import { menerLesCoffres } from '../../../src/noyau/affairesDuCoffre';
import { changer } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { choisirSansJoueur } from '../../../src/hote/rencontre';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { jouerLeTourDeCampagne } from '../../../src/hote/tour';
import { COMPOSITION, IDS_DES_BANDES, type Bande } from '../livre';
import { brouillonLeve, leverLeMembre } from '../partie';
import { campagneSansJoueur, ouvrirLaCampagne, recharger, sauver } from './bandes.testkit';
import { RESUMEE } from './resumee.testkit';

const ECLAT = 'malepierre-brute';
const RIVALE = 'morts-vivants' as Bande;
const ouvertes: PartieDeLHote[] = [];
afterEach(() => { for (const o of ouvertes.splice(0)) o.partie.fermer(); });
const etat = (o: PartieDeLHote): Jeu => o.partie.etat();

/** La campagne de la bande `faction`, son chef levé, `n` éclats à sa réserve. */
function bandeAvec(faction: Bande, n: number): PartieDeLHote {
  const o = ouvrirLaCampagne(1, [faction]);
  ouvertes.push(o);
  leverLeMembre(o, brouillonLeve(o, o.partie.tirerUnBrouillon()));
  verser(o, n);
  return o;
}
const verser = (o: PartieDeLHote, count: number) =>
  o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'changerLeCoffre', objet: { id: ECLAT }, count }]) }).issue;
const reserve = (o: PartieDeLHote, id = etat(o).compagnieDuGroupe) => auCoffre(compagnieParId(etat(o), id), ECLAT);
const membres = (o: PartieDeLHote) => effectifDeLaCompagnie(etat(o), etat(o).compagnieDuGroupe);
const or = (o: PartieDeLHote) => toBrass(totalDesBourses(membres(o))) / PA_PER_CO;
const objets = (o: PartieDeLHote, id: string) => membres(o).flatMap((h) => h.items ?? []).filter((i) => i.trappingId === id).reduce((n, i) => n + (i.qty ?? 1), 0);
/** Le refus que le verbe `verbe` rencontre, `null` : il s'est fait. */
function geste(o: PartieDeLHote, verbe: string, ...args: unknown[]) {
  const avant = etat(o).refus;
  auSiege(o, verbe, [etat(o).compagnieDuGroupe, ...args]);
  return etat(o).refus === avant ? null : etat(o).refus!.raison;
}

describe('la réserve d’une bande', () => {
  it('paie à la forge du terrier la lame suintante, sans une pièce, et la refuse quand il manque un éclat', () => {
    const o = bandeAvec('clan-eshin', 3), LAME = 'lame-suintante';
    const forge = () => comptoirEnScene(etat(o), { ...REGARD_NEUF, choisi: LAME })!;
    o.partie.envoyer({ type: 'ouvrirLaBoutique', args: ['forge'] });
    const prendre = () => o.partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'ajouterAuPanier', LAME] });
    prendre();
    expect([forge().suite!.refus, etat(o).merchant!.cart]).toEqual(['Il en faut 4 à la réserve, vous en avez 3 : Malepierre (brute).', []]);
    changer(o.partie, (s) => ({ compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, coffre: { ...c.coffre, [ECLAT]: 5 } } : c)) }));
    const avant = or(o), lames = objets(o, LAME);
    prendre();
    expect(forge().reserve).toEqual([expect.objectContaining({ n: 5 })]);
    expect([forge().suite!.refus, forge().suite!.reserve]).toEqual([null, [expect.objectContaining({ n: 4 })]]);
    o.partie.envoyer({ type: 'fenetreChoisir', args: ['marchand', 'payer', true] });
    o.partie.envoyer({ type: 'fenetreValider', args: ['marchand'] });
    expect([reserve(o), or(o), objets(o, LAME)]).toEqual([1, avant, lames + 1]);
  });

  it('se vend au cours, qui baisse d’un éclat au suivant, et refuse ce qu’elle n’a pas', () => {
    const o = bandeAvec('bande-de-mordheim', 4), avant = or(o);
    const [un, tout] = [1, 4].map((n) => reserveEnScene(etat(o), null)!.gestes.valeurs.find((b) => b.id === `vendre/${n}`)!);
    expect([un.refus, tout.refus, un.prix]).toEqual([null, null, '3 couronnes']);
    expect(geste(o, 'vendreDuCoffre', ECLAT, 2)).toBeNull();
    const gain = or(o) - avant;
    expect(gain).toBeGreaterThan(3);
    expect(gain).toBeLessThan(6);
    expect(reserve(o)).toBe(2);
    expect(geste(o, 'vendreDuCoffre', ECLAT, 3)).toEqual({ motif: 'coffreInsuffisant', objet: { id: ECLAT }, n: 3, stock: 2 });
    expect(reserve(o)).toBe(2);
  });

  it('sert à chaque faction selon son usage, qui se refuse quand elle n’a pas de quoi', () => {
    const skavens = bandeAvec('clan-eshin', 3);
    expect(geste(skavens, 'utiliserLeCoffre', 'tailler-des-etoiles')).toBeNull();
    expect([reserve(skavens), objets(skavens, 'etoile-de-malepierre')]).toEqual([1, 3]);
    expect(geste(skavens, 'utiliserLeCoffre', 'tailler-des-etoiles')).toMatchObject({ motif: 'coffreInsuffisant', n: 2, stock: 1 });
    expect(objets(skavens, 'etoile-de-malepierre')).toBe(3);
    expect(geste(skavens, 'utiliserLeCoffre', 'detruire-la-pierre'), 'l’usage d’une autre faction').toMatchObject({ motif: 'entiteAbsente' });
  });

  it('paie un zombie au nécromancien et un gobelin au chef orque', () => {
    for (const [faction, usage, prix] of [['morts-vivants', 'lever-un-mort', 3], ['peaux-vertes', 'payer-un-gobelin', 2]] as const) {
      const o = bandeAvec(faction, prix), avant = membres(o).length;
      expect([geste(o, 'utiliserLeCoffre', usage), reserve(o), membres(o).length - avant], faction).toEqual([null, 0, 1]);
    }
  });

  it('chez une rivale, un éclat se vend par semaine, et un de plus par homme qui manque à son départ', () => {
    const { o, bande } = campagneSansJoueur(1, 'clan-eshin');
    ouvertes.push(o);
    const { depart } = etat(o).profilsDeCompagnie[compagnieParId(etat(o), bande)!.pilotage!.profil], reste = (hommes: number) => {
      changer(o.partie, ({ compagnies }) => ({ compagnies: compagnies.map((c) => (c.id === bande ? { ...c, coffre: { [ECLAT]: 10 }, ventes: undefined, reserve: c.reserve.slice(0, hommes) } : c)) }));
      menerLesCoffres(() => noyauDe(o.partie), (p) => changer(o.partie, (s) => (typeof p === 'function' ? p(s) : p)));
      return reserve(o, bande);
    };
    expect([reste(depart!), reste(depart! - 3)]).toEqual([9, 6]);
  }, 60_000);

  it('se garde à la sauvegarde et se lit à l’écran, sa bande en tête et ce qu’il lui faut pour l’emporter', () => {
    const o = bandeAvec('soeurs-de-sigmar', 7);
    const r = recharger(sauver(o, '2026-12-30T00:00:00.000Z'));
    ouvertes.push(r);
    expect(reserve(r)).toBe(7);
    const vue = reserveEnScene(etat(r), 'vendre/1')!;
    expect([vue.n, vue.bandes.length, vue.bandes[0].nous, vue.gestes.tenu.id]).toEqual([7, 8, true, 'vendre/1']);
    expect(vue.but).toBeGreaterThan(0);
    expect(vue.gestes.valeurs.map((b) => b.id)).toEqual(['usage/detruire-la-pierre', 'vendre/1', 'vendre/7']);
  });

  it('chaque bande a son usage, qui coûte des éclats et dit ce qu’il donne', () => {
    const cat = composerLeJeu(COMPOSITION);
    for (const faction of IDS_DES_BANDES) {
      const usages = (entreeDe('factions', faction, cat)!.usages ?? []).map((id) => entreeDe('activities', id, cat)!);
      expect(usages.length, faction).toBeGreaterThan(0);
      for (const { flow, stake, id } of usages) {
        const premiere = flow?.kind === 'sequence' ? flow.etapes[0] : flow;
        expect(premiere?.kind === 'effet' && premiere.effet.type === 'changerLeCoffre' && premiere.effet.count, id).toBeLessThan(0);
        expect(stake, id).toBeTruthy();
      }
    }
  });
});

describe('la campagne qu’une réserve décide', () => {
  sousLaCadence('auto');
  const fin = (o: PartieDeLHote) => {
    for (let i = 0; i < 2 && !etat(o).pendingChapterRecap; i++) jouerLeTourDeCampagne(o, RESUMEE.jeu, { choisir: choisirSansJoueur });
    return etat(o).finsAtteintes[PARTICIPANT_LOCAL];
  };
  const seuil = (o: PartieDeLHote) => reserveEnScene(etat(o), null)!.but!;

  it('pleine et gardée une semaine, elle est gagnée ; pleine chez une rivale, perdue', () => {
    const { o, bande } = campagneSansJoueur(1, 'clan-eshin');
    ouvertes.push(o);
    const n = 10 * seuil(o), { compagnieDuGroupe } = etat(o), save = sauver(o, '2026-12-30T00:00:00.000Z');
    // Ne restent au monde que le groupe, sa bande et la rivale.
    const compagnies = (save.data.compagnies as Jeu['compagnies']).filter((c) => c.id === compagnieDuGroupe || c.id === bande || c.faction === RIVALE);
    const rivale = compagnies.find((c) => c.faction === RIVALE)!.id;
    for (const [riche, attendue] of [[compagnieDuGroupe, 'reserve-pleine'], [rivale, 'reserve-adverse']] as const) {
      const { partie, jetons } = RESUMEE.partie.recharger({ ...save, data: { ...save.data, compagnies: compagnies.map((c) => (c.id === riche ? { ...c, coffre: { [ECLAT]: n } } : c)) as never } });
      ouvertes.push({ partie, jetons, lignes: 0, jour: null });
      expect(fin(ouvertes[ouvertes.length - 1])).toBe(attendue);
    }
  }, 120_000);
});
