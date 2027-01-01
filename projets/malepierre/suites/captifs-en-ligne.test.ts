/** Les captifs d'une table de Malepierre (MyEdO/game#5325, MyEdO/game#7707) : ce qu'un joueur décide chez lui de qui il garde
 *  se règle au monde au départ du tour, comme la rançon qu'il paie. */
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleDuNoeud, compagnieParId, effectifDeLaCompagnie, joursParSemaine, type Combatant, type SaveGame } from '../../../src/noyau';
import { bourseOf, withBourseMoney } from '../../../src/engine/bourse';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import { fromBrass, toBrass } from '../../../src/engine/money';
import { captifsEnJeu, voiesDeCaptivite } from '../../../src/noyau/captifs';
import { chefDeBande } from '../../../src/noyau/lieutenants';
import { finirLaCaptivite, refusDeLaVoie } from '../../../src/noyau/prisonniers';
import { MINUTES_PER_DAY } from '../../../src/engine/clock';
import { bourseDeLaCompagnie } from '../../../src/noyau/bourseFlow';
import { captifsEnVue } from '../../../src/noyau/captifsEnVue';
import { estDetention } from '../../../src/noyau/compagnies';
import { quitterLaPartie } from '../../../src/noyau/bandesDeJoueurs';
import type { Jeu } from '../../../src/noyau/etat';
import type { LotDePrisonniers } from '../../../src/noyau/etatDesCompagnies';
import { changer, neGarderQue } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { bandesDesJoueurs } from '../../../src/noyau/sieges';
import { refusDeDecider, refusDeFinir, refusDeSEvader } from '../../../src/noyau/sortDesCaptifs';
import { lieuxAPortee, seParcourt } from '../../../src/noyau/camps';
import type { OrdreDeCampagne } from '../../../src/noyau/tourDeCampagne/etat';
import type { IdDeLieu } from '../../../src/lib/idDeLieu';
import { idDuMetier } from '../../../src/data/schemas/catalogue/libelles';
import { garanti } from '../../../src/lib/garanti';
import { jeuBranche } from '../../../src/noyau/branchement';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { auSiege } from '../../../src/hote/geste.testkit';
import { lesDesA } from '../../../src/noyau/battleRng.testkit';
import type { PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { garderEnScene } from '../../../src/hote/prisonniers';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { affaireEnAttente, ouvrirLaRencontre, rendreLaRencontreJouee } from '../../../src/hote/tour';
import { COMPOSITION } from '../livre';
import { JEU } from '../partie';
import { attabler, compagnieDe, IA_EN_LIGNE, recharger, sauver, TROIS_FACTIONS, troisBandesFondees } from './bandes.testkit';

const QUAND = '2026-01-01T00:00:00.000Z';
const [MARC, ANNA, CARL] = [0, 1, 2];
const RANCON = 24;
const SOLDE = fromBrass(20 * 240);
const VENTE = 'vente-aux-esclavagistes';
const parties: PartieDeLHote[] = [];
afterEach(() => { for (const o of parties.splice(0)) o.partie.fermer(); });
const tenue = (o: PartieDeLHote): PartieDeLHote => { parties.push(o); return o; };
/** Le monde `save` rouvert, ses joueurs à sa table, où nulle bande ne se lève. */
function aTable(save: SaveGame): PartieDeLHote {
  const o = tenue(recharger(save));
  changer(o.partie, ({ reglageDuTour }) => ({ reglageDuTour: { ...reglageDuTour!, levees: {} } }));
  attabler(o);
  return o;
}
const etat = (o: PartieDeLHote) => o.partie.etat();
const membres = (s: Jeu, id: string) => effectifDeLaCompagnie(s, id).map((h) => h.id);
/** L'or de la compagnie `id` : son pot et les bourses de ses hommes. */
const orDeLaBande = (s: Jeu, id: string) => effectifDeLaCompagnie(s, id).reduce((n, h) => n + toBrass(bourseOf(h)), 0);
/** Le monde des trois bandes et de toutes celles de l'ordinateur, et le même où il n'en garde qu'`IA_EN_LIGNE`. */
let auComplet: SaveGame, fondees: SaveGame;
/** Les hommes que garde chaque bande de l'ordinateur au monde de la suite, son chef le premier. */
const HOMMES = 4;
beforeAll(() => {
  const { data, ...save } = troisBandesFondees(QUAND, () => undefined);
  auComplet = { ...save, data: { ...data, compagnies: data.compagnies.map((c) => (c.pilotage ? { ...c, reserve: c.reserve.slice(0, HOMMES) } : c)) } };
  const o = recharger(auComplet);
  neGarderQue(o.partie, { factions: TROIS_FACTIONS, ...IA_EN_LIGNE });
  fondees = sauver(o, QUAND);
  o.partie.fermer();
}, 240_000);

const CATALOGUE = composerLeJeu(COMPOSITION);
const DUREE_DU_TOUR = joursParSemaine(CATALOGUE) * MINUTES_PER_DAY;
/** Le monde des trois bandes, où la compagnie `gardien` tient le dernier membre de `compagnie`, à rançon `amende`, ses gardiens passés par `marquer` ;
 *  le chef de `compagnie` tient de quoi payer les gages de tous. */
function mondeAuCaptif(prises: readonly { compagnie: string; gardien: string; amende?: number; semaines?: number }[], marquer: (h: Combatant) => Combatant = (h) => h, monde = fondees): { o: PartieDeLHote; captifs: string[] } {
  const save = structuredClone(monde);
  save.data.compagnies = save.data.compagnies.map((c) => (prises.some((p) => p.gardien === c.id) ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: marquer(m.heros) })) } : c));
  const captifs = prises.map(({ compagnie, gardien, amende, semaines = 0 }) => {
    const heros = effectifDeLaCompagnie(save.data as unknown as Jeu, compagnie).reverse()[0]!;
    save.data.party = save.data.party.filter((h) => h.id !== heros.id);
    save.data.compagnies = save.data.compagnies.map((c) => (c.id !== compagnie ? c : { ...c, reserve: c.reserve.filter((m) => m.heros.id !== heros.id)
      .map((m, i) => (i ? m : { ...m, heros: withBourseMoney(m.heros, SOLDE, idsDeTest, CATALOGUE) })) }));
    const { lieu } = save.data.compagnies.find((c) => c.id === gardien)!.position!;
    save.data.detenus = [...save.data.detenus, { heros, compagnie, lieu: { lieu }, geole: 'poste', gravite: 'mineur', depuis: save.data.gameTime - semaines * DUREE_DU_TOUR, captif: { gardien }, ...(amende === undefined ? {} : { amende }) }];
    return heros.id;
  });
  return { o: aTable(save), captifs };
}
/** Le monde des trois bandes, où un homme en fiche de l'ordinateur (`captif`) et un lot de quatre des siens (`LOT`) sont aux mains du lieu que tient `compagnie`, qui s'y tient ;
 *  ses membres de Sociabilité `sociabilite`, le lot changé par `lot`. */
function mondeAuLieuTenu(compagnie: string, { sociabilite, lot, monde = fondees }: { sociabilite?: number; lot?: Partial<LotDePrisonniers>; monde?: SaveGame } = {}): { o: PartieDeLHote; lieu: IdDeLieu; captif: string } {
  const save = structuredClone(monde);
  const { data } = save;
  const { lieu } = data.compagnies.find((c) => c.id === compagnie)!.position!;
  const ia = data.compagnies.find((c) => c.pilotage && c.reserve.length > 2)!;
  const { heros } = ia.reserve[ia.reserve.length - 1];
  data.compagnies = data.compagnies.map((c) => (c === ia ? { ...c, reserve: c.reserve.slice(0, -1) }
    : c.id === compagnie && sociabilite !== undefined ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, characteristics: { ...m.heros.characteristics, sociabilite } } })) } : c));
  data.tenants = { ...data.tenants, [cleDuNoeud({ lieu })]: { compagnie: { id: compagnie } } };
  data.detenus = [...data.detenus, { heros, compagnie: ia.id, lieu: { lieu }, geole: 'poste', gravite: 'mineur', depuis: data.gameTime, captif: {} }];
  data.postesDesLieux = { ...data.postesDesLieux, [lieu]: { ...data.postesDesLieux[lieu], prisonniers: [{ id: LOT, faction: { id: ia.faction! }, depuis: data.gameTime, hommes: { garnison: [{ id: SOLDAT, count: 4 }] }, ...lot }] } };
  return { o: aTable(save), lieu, captif: heros.id };
}
/** Le monde des trois bandes, la compagnie `compagnie` à une faction qui enrôle ses prisonniers. */
const mondeQuiEnrole = (compagnie: string): SaveGame =>
  ({ ...fondees, data: { ...fondees.data, compagnies: fondees.data.compagnies.map((c) => (c.id === compagnie ? { ...c, faction: 'armee-reguliere-du-reikland' as const } : c)) } });
const LOT = 'lot-de-prisonniers', SOLDAT = 'soldat';
/** Ce que le journal du tour dit des prisonniers. */
const sortsDits = (s: Jeu) => s.faitsDuTour.flatMap(({ fait }) => (fait.genre === 'prisonniers' ? [fait.sort] : []));
/** L'ordre de sortir du camp, au premier lieu à portée de la compagnie `compagnie`. */
const sortir = (s: Jeu, compagnie: string): OrdreDeCampagne => ({ verbe: 'sortir', lieu: lieuxAPortee(s, compagnieParId(s, compagnie)!).find(seParcourt)!.id });
const bandes = (s: Jeu) => [MARC, ANNA, CARL].map((siege) => compagnieDe(s, siege));
/** La semaine de la bande `compagnie` chez son joueur : ses gestes `jouer`, son ordre `ordre`, de tenir par défaut, et son retour au monde. */
function semaine(o: PartieDeLHote, compagnie: string, jouer: (chez: PartieDeLHote) => void = () => {}, ordre: OrdreDeCampagne = { verbe: 'tenir' }): void {
  const chez = tenue(recharger(o.partie.envoyerLaBande(compagnie).partie!));
  jouer(chez);
  jouerLesGestesAttendus(chez, [], { choisir: choisirSansJoueur }, () => null);
  auSiege(chez, 'ordonner', [compagnie, ordre]);
  expect(etat(chez).refus?.raison).toBeUndefined();
  expect(o.partie.rendreLaBande(sauver(chez, QUAND)).refus).toBeUndefined();
}
/** Le tour résolu, la bande de Marc tenue à son lieu : chaque rencontre s'y rend sans vainqueur, sans se jouer. */
function clore(o: PartieDeLHote): void {
  if (!etat(o).lieuOuvert) auSiege(o, 'ouvrirLeLieu');
  auSiege(o, 'ordonner', [etat(o).compagnieDuGroupe, { verbe: 'tenir' }]);
  jouerLesGestesAttendus(o, [auSiege(o, 'resoudreLeTour')], {}, () => null);
  while (affaireEnAttente(etat(o))) rendreLaRencontreJouee(o, ouvrirLaRencontre(o, JEU), 'impasse');
}

describe('les captifs d’une table', () => {
  it.each([['libère', 'liberation', 'anna-carl'], ['met à rançon', 'rancon', 'carl-anna']] as const)('Anna %s chez elle le combattant de Carl qu’elle garde : fait au départ du tour', (_nom, sort, ordre) => {
    const [, anna, carl] = bandes(fondees.data as unknown as Jeu);
    const { o, captifs: [id] } = mondeAuCaptif([{ compagnie: carl, gardien: anna }]);
    const jouer = {
      anna: () => semaine(o, anna, (chez) => {
        const vue = () => captifsEnVue(etat(chez))!;
        expect([vue().gardes!.tous.map((c) => c.id), vue().gardes!.vu.auMonde, vue().siens]).toEqual([[id], true, null]);
        expect(JSON.stringify(garderEnScene(etat(chez), {})), 'son écran le montre').toContain(id);
        const { geste, refus } = vue().gardes!.sorts[sort];
        expect(refus).toBeNull();
        auSiege(chez, geste.verbe, [...geste.args]);
        expect(Object.values(vue().gardes!.sorts).flat().flatMap((x) => (x?.refus ? [x.refus.motif] : [])), 'son sort est dit').toEqual(expect.arrayContaining(['captifARegler']));
      }),
      carl: () => semaine(o, carl, (chez) => { expect(captifsEnVue(etat(chez))!.siens!.tous.map((c) => c.id)).toEqual([id]); }),
    };
    for (const qui of ordre.split('-')) jouer[qui as 'anna' | 'carl']();
    expect(etat(o).detenus.filter(estDetention).map((d) => [d.heros.id, d.amende]), 'avant le tour, il est toujours captif').toEqual([[id, undefined]]);
    clore(o);
    expect([membres(etat(o), carl).includes(id), etat(o).detenus.filter(estDetention).some((d) => d.heros.id === id && d.amende !== undefined)]).toEqual(sort === 'liberation' ? [true, false] : [false, true]);
    expect(etat(o).compagnies.filter((c) => c.captifsARegler)).toEqual([]);
  }, 240_000);

  it('Carl paie chez lui la rançon qu’Anna demande : son combattant lui revient aussitôt, et l’argent est à Anna au départ du tour', () => {
    const [, anna, carl] = bandes(fondees.data as unknown as Jeu);
    const { o, captifs: [id] } = mondeAuCaptif([{ compagnie: carl, gardien: anna, amende: RANCON }]);
    semaine(o, carl, (chez) => {
      auSiege(chez, 'racheterLeSien', [carl, id]);
      expect(membres(etat(chez), carl)).toContain(id);
    });
    semaine(o, anna);
    expect([membres(etat(o), carl).includes(id), etat(o).detenus]).toEqual([true, []]);
    expect(compagnieParId(etat(o), carl)!.captifsARegler).toEqual([{ verse: RANCON, lieu: expect.any(String), gardien: anna }]);
    const paye = sauver(o, QUAND);
    const impaye = { ...paye, data: { ...paye.data, compagnies: paye.data.compagnies.map(({ captifsARegler: _du, ...c }) => c) } };
    const [recue, sans] = [paye, impaye].map((save) => { const m = aTable(save); clore(m); return orDeLaBande(etat(m), anna); });
    expect(recue - sans).toBe(RANCON);
  }, 240_000);

  it('Anna enrôle chez elle un combattant de l’ordinateur : il est à sa bande au départ du tour, une seule fois', () => {
    const s = fondees.data as unknown as Jeu;
    const [, anna] = bandes(s);
    const ia = s.compagnies.find((c) => c.pilotage && c.reserve.length > 2)!.id;
    const { o, captifs: [id] } = mondeAuCaptif([{ compagnie: ia, gardien: anna }], (h) => ({ ...h, characteristics: { ...h.characteristics, sociabilite: 200 } }), mondeQuiEnrole(anna));
    semaine(o, anna, (chez) => {
      lesDesA(9, 5, () => {
        auSiege(chez, 'deciderDuCaptif', [anna, id, 'enrolement']);
        jouerLesGestesAttendus(chez, [], { choisir: choisirSansJoueur }, () => null);
      });
      expect(compagnieParId(etat(chez), anna)!.captifsARegler, 'prémisse : il la suivra').toEqual([{ captif: id, sort: 'enrolement', hommes: 1, essai: etat(chez).gameTime }]);
    });
    semaine(o, bandes(s)[CARL]);
    clore(o);
    expect([membres(etat(o), anna).filter((x) => x === id), membres(etat(o), ia).includes(id), etat(o).detenus]).toEqual([[id], false, []]);
  }, 240_000);

  it('Anna vend chez elle un combattant de l’ordinateur : au départ du tour il est perdu pour les siens, et l’argent est à elle (MyEdO/game#5215)', () => {
    const s = fondees.data as unknown as Jeu;
    const [, anna, carl] = bandes(s);
    const ia = s.compagnies.find((c) => c.pilotage && c.position && c.reserve.length > 2)!.id;
    const { o, captifs: [id] } = mondeAuCaptif([{ compagnie: ia, gardien: anna }]);
    semaine(o, anna, (chez) => {
      const { sorts } = captifsEnVue(etat(chez))!.gardes!;
      expect([sorts.enrolement, sorts.justice, sorts.voies.map(({ voie, refus }) => [voie.id, refus])]).toEqual([null, null, [[VENTE, null]]]);
      expect(refusDeDecider(etat(chez), anna, id, 'enrolement')?.motif).toBe('captifFidele');
      expect(refusDeFinir(etat(chez), anna, id, 'sacrifice-a-l-ombre')?.motif, 'le sort d’une autre bande').toBe('entiteAbsente');
      auSiege(chez, sorts.voies[0].geste.verbe, [...sorts.voies[0].geste.args]);
      expect([etat(chez).refus?.raison, compagnieParId(etat(chez), anna)!.captifsARegler]).toEqual([undefined, [{ captif: id, sort: 'voie', activite: VENTE }]]);
    });
    semaine(o, carl);
    const vendue = sauver(o, QUAND);
    const gardee = { ...vendue, data: { ...vendue.data, compagnies: vendue.data.compagnies.map(({ captifsARegler: _du, ...c }) => c) } };
    const [apres, sans] = [vendue, gardee].map((save) => {
      const m = aTable(save);
      clore(m);
      return { or: orDeLaBande(etat(m), anna), captif: etat(m).detenus.some((d) => d.heros.id === id), sorts: sortsDits(etat(m)), desSiens: compagnieParId(etat(m), ia)!.reserve.some((x) => x.heros.id === id) };
    });
    expect(apres).toMatchObject({ captif: false, sorts: expect.arrayContaining(['voie']), desSiens: false });
    expect(sans).toMatchObject({ captif: true });
    expect(apres.or).toBeGreaterThan(sans.or);
  }, 240_000);

  describe('au bout de quatre semaines sans rançon, chaque bande de l’ordinateur a sa façon (MyEdO/game#5215)', () => {
    const GARDIENNES = ['repurgateurs', 'mercenaires-de-marienburg', 'culte-des-possedes', 'morts-vivants', 'clan-eshin'] as const;
    /** Le monde où chaque bande de l'ordinateur tient depuis `semaines` semaines un combattant de Carl, ou de la bande qui la suit. */
    const mondeDesGardiennes = (semaines: number) => {
      const s = auComplet.data as unknown as Jeu;
      const ids = GARDIENNES.map((f) => s.compagnies.find((c) => c.faction === f)!.id);
      return { ids, ...mondeAuCaptif(ids.map((gardien, k) => ({ compagnie: ids[(k + 1) % ids.length], gardien, semaines })), undefined, auComplet) };
    };

    it('elle le renvoie, le met à mort, le sacrifie, le relève en zombie ou le vend', () => {
      const { o, captifs } = mondeDesGardiennes(5);
      const noms = captifs.map((id) => etat(o).detenus.find((d) => d.heros.id === id)!.heros.label);
      semaine(o, bandes(fondees.data as unknown as Jeu)[ANNA]);
      semaine(o, bandes(fondees.data as unknown as Jeu)[CARL]);
      clore(o);
      const dits = etat(o).faitsDuTour.flatMap(({ fait }) => (fait.genre === 'prisonniers' && noms.includes(fait.nom as never) ? [[fait.nom, fait.voie ?? fait.sort]] : []));
      expect(Object.fromEntries(dits)).toEqual(Object.fromEntries(['mise-a-mort', 'relaches', 'sacrifice-a-l-ombre', 'reveil-en-zombie', VENTE].map((sort, k) => [noms[k], sort])));
    }, 240_000);

    it('ce qu’elle y gagne : 100 PX à son chef, un zombie sans gages, le prix de l’esclave', () => {
      const { ids: [, , culte, mortsVivants, eshin], captifs: [, , sacrifie, releve, vendu] } = mondeDesGardiennes(0);
      const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
      const finir = (gardien: string, id: string) => {
        const c = captifsEnJeu(get()).find((x) => x.id === id)!;
        const voie = voiesDeCaptivite(get(), compagnieParId(get(), gardien)!.faction)!.voies[0];
        expect(refusDeLaVoie(get(), gardien, voie)).toBeNull();
        lesDesA(4, 50, () => finirLaCaptivite(get, set, c, gardien, voie));
      };
      const pxDuChef = () => chefDeBande(get(), culte)!.xp ?? 0;
      const avantLeSacrifice = pxDuChef();
      finir(culte, sacrifie);
      expect(pxDuChef() - avantLeSacrifice).toBe(100);
      const avant = membres(get(), mortsVivants);
      finir(mortsVivants, releve);
      const neufs = effectifDeLaCompagnie(get(), mortsVivants).filter((h) => !avant.includes(h.id));
      expect(neufs.map((h) => [idDuMetier(h, CATALOGUE), h.career, h.gages])).toEqual([['zombie', undefined, undefined]]);
      const [orDAvant, bourse] = [orDeLaBande(get(), eshin), toBrass(bourseOf(get().detenus.find((d) => d.heros.id === vendu)!.heros))];
      finir(eshin, vendu);
      expect(orDeLaBande(get(), eshin) - orDAvant - bourse).toBe(3 * 120);
      expect(get().compagnies.flatMap((c) => c.reserve).filter((m) => [sacrifie, releve, vendu].includes(m.heros.id)).map((m) => m.heros.dead)).toEqual([true, true, true]);
    }, 120_000);
  });

  it('Anna échange chez elle un combattant de l’ordinateur contre le sien : chacun rentre chez les siens au départ du tour', () => {
    const s = fondees.data as unknown as Jeu;
    const [, anna, carl] = bandes(s);
    const ia = s.compagnies.find((c) => c.pilotage && c.position && c.reserve.length > 2)!.id;
    const { o, captifs: [rendu, recu] } = mondeAuCaptif([{ compagnie: ia, gardien: anna }, { compagnie: anna, gardien: ia }], (h) => ({ ...h, career: 'mendiant', careerLevel: 1 }) as Combatant);
    semaine(o, anna, (chez) => {
      auSiege(chez, 'echangerDesCaptifs', [anna, rendu, recu]);
      expect(etat(chez).refus?.raison).toBeUndefined();
    });
    semaine(o, carl);
    clore(o);
    expect([membres(etat(o), anna).includes(recu), membres(etat(o), ia).includes(rendu), etat(o).detenus]).toEqual([true, true, []]);
  }, 240_000);

  it.each([['libère', 'liberation', 'relaches'], ['met à rançon', 'rancon', 'rancon']] as const)('Anna %s les prisonniers et le captif du lieu qu’elle tient, puis en part : le monde le fait avant son départ', (_nom, sort, dit) => {
    const [, anna, carl] = bandes(fondees.data as unknown as Jeu);
    const { o, lieu, captif } = mondeAuLieuTenu(anna);
    semaine(o, carl);
    semaine(o, anna, (chez) => {
      expect(captifsEnVue(etat(chez))!.gardes!.tous.map((c) => c.id).sort()).toEqual([LOT, captif].sort());
      for (const id of [LOT, captif]) auSiege(chez, 'deciderDuCaptif', [anna, id, sort]);
      expect(etat(chez).refus?.raison).toBeUndefined();
    }, sortir(etat(o), anna));
    clore(o);
    expect(sortsDits(etat(o)).slice(0, 2)).toEqual([dit, dit]);
    expect(etat(o).faitsDuTour.some(({ fait }) => fait.genre === 'arrivee' && fait.compagnie.id === anna && fait.lieu.id !== lieu), 'prémisse : elle est sortie').toBe(true);
  }, 240_000);

  it('Anna échoue chez elle à enrôler des prisonniers : au monde, l’essai est tenté', () => {
    const [, anna, carl] = bandes(fondees.data as unknown as Jeu);
    const { o, lieu } = mondeAuLieuTenu(anna, { sociabilite: 1, monde: mondeQuiEnrole(anna) });
    semaine(o, anna, (chez) => {
      lesDesA(9, 95, () => {
        auSiege(chez, 'deciderDuCaptif', [anna, LOT, 'enrolement']);
        jouerLesGestesAttendus(chez, [], { choisir: choisirSansJoueur }, () => null);
      });
      expect(sortsDits(etat(chez)), 'prémisse : ils restent fidèles').toContain('fideles');
      expect(refusDeDecider(etat(chez), anna, LOT, 'enrolement')?.motif).toBe('essaiRecent');
      expect(refusDeDecider(etat(chez), anna, LOT, 'liberation'), 'leur sort reste à décider').toBeNull();
    });
    const { gameTime } = etat(o);
    semaine(o, carl);
    clore(o);
    expect(etat(o).postesDesLieux[lieu]!.prisonniers!.map((l) => [l.id, l.essai])).toEqual([[LOT, gameTime]]);
  }, 240_000);

  it('Marc paie la rançon de son combattant quoi qu’Anna, rentrée avant lui, en ait décidé', () => {
    const [marc, anna, carl] = bandes(fondees.data as unknown as Jeu);
    const { o, captifs: [id] } = mondeAuCaptif([{ compagnie: marc, gardien: anna, amende: RANCON }]);
    semaine(o, anna, (chez) => auSiege(chez, 'deciderDuCaptif', [anna, id, 'liberation']));
    expect(compagnieParId(etat(o), anna)!.captifsARegler).toHaveLength(1);
    expect(refusDeSEvader(etat(o), marc, id)?.motif).not.toBe('captifARegler');
    auSiege(o, 'racheterLeSien', [marc, id]);
    expect(etat(o).detenus).toEqual([]);
    semaine(o, carl);
    clore(o);
    expect(membres(etat(o), marc).filter((x) => x === id)).toEqual([id]);
  }, 240_000);

  it.each([['les garde', false], ['les a libérés', true]] as const)('Anna rachète des hommes de sa faction à Marc, qui %s : ils sont libres, et l’argent n’est jamais perdu', (_nom, liberes) => {
    const [marc, anna, carl] = bandes(fondees.data as unknown as Jeu);
    const { o, lieu } = mondeAuLieuTenu(marc, { lot: { faction: { id: compagnieParId(fondees.data as unknown as Jeu, anna)!.faction! }, rancon: RANCON } });
    let paye = 0;
    semaine(o, anna, (chez) => {
      const avant = toBrass(bourseDeLaCompagnie(etat(chez), anna));
      auSiege(chez, 'racheterLeSien', [anna, LOT]);
      expect(etat(chez).refus?.raison).toBeUndefined();
      paye = avant - toBrass(bourseDeLaCompagnie(etat(chez), anna));
    });
    semaine(o, carl);
    if (liberes) auSiege(o, 'deciderDuCaptif', [marc, LOT, 'liberation']);
    const due = sauver(o, QUAND);
    const sansLeLot = { ...due, data: { ...due.data, compagnies: due.data.compagnies.map(({ captifsARegler: _du, ...c }) => c), postesDesLieux: { ...due.data.postesDesLieux, [lieu]: { ...due.data.postesDesLieux[lieu], prisonniers: [] } } } };
    const [apres, sans] = [due, sansLeLot].map((save) => {
      const m = aTable(save);
      clore(m);
      return { bourses: [marc, anna].map((id) => (liberes ? toBrass(bourseDeLaCompagnie(etat(m), id)) : orDeLaBande(etat(m), id))), lots: etat(m).postesDesLieux[lieu]?.prisonniers?.map((l) => l.id) ?? [] };
    });
    expect([paye, apres.bourses.map((x, i) => x - sans.bourses[i]), apres.lots]).toEqual([RANCON, liberes ? [0, RANCON] : [RANCON, 0], []]);
  }, 240_000);

  it('Carl paie la rançon qu’Anna demande, puis quitte la partie : l’argent est à Anna', () => {
    const [, anna, carl] = bandes(fondees.data as unknown as Jeu);
    const { o, captifs: [id] } = mondeAuCaptif([{ compagnie: carl, gardien: anna, amende: RANCON }]);
    semaine(o, carl, (chez) => auSiege(chez, 'racheterLeSien', [carl, id]));
    semaine(o, anna);
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    const avant = orDeLaBande(etat(o), anna);
    quitterLaPartie(get, set, bandesDesJoueurs(etat(o)).find((b) => b.compagnie === carl)!);
    expect([orDeLaBande(etat(o), anna) - avant, compagnieParId(etat(o), etat(o).compagnieDuGroupe)!.captifsARegler]).toEqual([RANCON, undefined]);
  }, 240_000);

  it('au lieu qu’ils partagent, Anna ne joue pas la bande d’un autre joueur', () => {
    const { o } = mondeAuCaptif([]);
    const [marc, anna] = bandes(etat(o));
    const chez = tenue(recharger(o.partie.envoyerLaBande(anna).partie!));
    if (!etat(chez).lieuOuvert) auSiege(chez, 'ouvrirLeLieu');
    chez.partie.envoyer({ type: 'fenetreChoisir', args: ['ecranDuLieu', 'jouer', marc] } as never);
    expect([etat(chez).compagnieDuGroupe, etat(chez).refus?.raison]).toEqual([anna, { motif: 'compagnieDUnJoueur' }]);
  }, 120_000);
});
