/** La campagne de Mordheim sans écran (MyEdO/game#5215) : son ouverture au 6 Pflugzeit 2512, chaque lieu de sa carte, une
 *  semaine où l'IA mène les huit bandes, la garde des menaces, les camps sans bataille, la paie de la Fosse,
 *  l'attitude des Sœurs de Sigmar et des répurgateurs, la fouille de chaque camp, chaque fin et leur priorité, et la
 *  sauvegarde relue en plein tour. L'état de chaque cas est monté sur la sauvegarde d'une même campagne neuve. */
import { beforeAll, describe, expect, it } from 'vitest';
import { noyauDe } from '../../../src/noyau/banc.testkit';
import type { FaitDuTour, SaveGame } from '../../../src/noyau';
import {
  candidatsOfferts,
  effectifDeLaCompagnie,
  exporterLaSauvegarde,
  fabriqueLocale,
  flowFromEffects,
  lireSave,
  MINUTES_PER_DAY,
  toDate,
  totalDesBourses,
} from '../../../src/noyau';
import { rollTableStep } from '../../../src/noyau/tableDEtape';
import { porterAuNiveau } from '../../../src/noyau/monde/planDuNiveau';
import { sourceDeLaGraine } from '../../../src/noyau/rollSeam';
import { termeDUneBande } from '../../../src/noyau/chapitreRecap';
import { PARTICIPANT_LOCAL } from '../../../src/noyau/participantsDeCampagne';
import { jeuBranche } from '../../../src/noyau/branchement';
import { chefDeBande } from '../../../src/noyau/lieutenants';
import { ecrireLaVie } from '../../../src/noyau/viesDesChefs';
import { garanti } from '../../../src/lib/garanti';
import { rapportDeLaRencontre } from '../../../src/noyau/tourDeCampagne/rencontre';
import { ordresDuSiege } from '../../../src/noyau/tourDeCampagne/sieges';
import { refusDOrdonner } from '../../../src/noyau/tourDeCampagne/ordres';
import { estUnBien } from '../../../src/engine/faits';
import { withBourseMoney } from '../../../src/engine/bourse';
import { makeRNG } from '../../../src/engine/dice';
import { attitudeEnvers, relationsDe } from '../../../src/engine/factions';
import { idsDeTest } from '../../../src/engine/idsDeTest.testkit';
import type { Combatant } from '../../../src/engine/types';
import { composerLeJeu } from '../../../src/hote/catalogue';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import { auSiege } from '../../../src/hote/geste.testkit';
import type { Bouton, Jeu } from '../../../src/hote/elements';
import { jouerLeJeu, type CoupJoue, type PartieDeLHote } from '../../../src/hote/jouerLeJeu';
import { ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import { choisirSansJoueur, jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { jouerLeTourDeCampagne, type RencontreJouee } from '../../../src/hote/tour';
import type { Id } from '../../../src/data/schemas/grammaire/ref';
import { malepierre, sceneDuPaquet, REGLAGES } from '../contenu';
import { IDS_DES_BANDES, LIVRE } from '../livre';
import { JEU } from '../partie';
import { tableTotale } from '../../../src/lib/tableTotale';
import { ACTIVITES_OUVERTES, campagneSansJoueur, ouvrirLaCampagne, PARTIE_RETENUE, recharger, sauver } from './bandes.testkit';
import { RESUMEE } from './resumee.testkit';
import { resoudreAuSiege } from '../../../src/tourAuSiege.testkit';

const DATE = '2026-01-01T00:00:00.000Z';
const BANDE = 'bande-de-mordheim';
const RIVALES: readonly string[] = IDS_DES_BANDES.filter((f) => f !== BANDE);
/** Les camps hors les murs, et la garde de chaque quartier tenu au départ. */
const CAMPS = ['bourg', 'havre', 'coupe-gorges', 'brigandsburg'];
const MENACES = {
  palais: 'courtisans-mutes', geoles: 'forcats-evades', cimetiere: 'morts-sans-repos', marche: 'la-bete', amphitheatre: 'gladiateurs-mutes', fosse: 'choses-du-bois-mort',
};
/** Le premier quartier de la bande de Mordheim. */
const PORTE_SUD = 'porte-sud';
const RICHES = ['horloge', 'quartier-pauvre', 'manoir-des-sorciers', 'fosse'];
const GARDES: Readonly<Record<string, string>> = {
  ...MENACES, executions: 'repurgateurs', 'temple-de-morr': 'morts-vivants', roc: 'soeurs-de-sigmar', quais: 'culte-des-possedes', 'quartier-pauvre': 'clan-eshin',
  'manoir-des-sorciers': 'mercenaires-de-marienburg', 'porte-ouest': 'peaux-vertes',
};

type Donnees = SaveGame['data'];
type Compagnie = Donnees['compagnies'][number];
/** Les membres que chaque bande mène au monde d'un cas qui ne dit rien de son effectif, son chef le premier. */
const EFFECTIF = 5;

let base: SaveGame;
let bande: Compagnie['id'];
const parties: PartieDeLHote[] = [];
/** La sauvegarde `save` rouverte, sa partie fermée à la fin de la suite, les batailles de l'ordinateur résumées si `resumee`. */
const rouvrir = (save: SaveGame, resumee = false): PartieDeLHote => {
  const lue = lireSave(exporterLaSauvegarde(save), null, composerLeJeu(JEU.composition));
  if (typeof lue === 'string') throw new Error(`sauvegarde refusée : ${lue}`);
  const o = resumee ? { ...RESUMEE.partie.recharger(lue), lignes: 0, jour: null } : recharger(lue);
  parties.push(o);
  return o;
};
/** Le tenant `faction` d'un lieu, `null` : personne. */
const tenu = (faction: string | null) => faction && { faction: { id: faction } };
/** La partie `save`, chaque bande et chaque menace à ses `effectif` premiers membres. */
const reduite = (save: SaveGame, effectif: number): SaveGame => ({ ...save, data: { ...save.data, compagnies: save.data.compagnies.map((c) =>
  (c.faction !== undefined && !c.candidats ? { ...c, reserve: c.reserve.slice(0, effectif) } : c)) } });

/** La campagne `depuis` (neuve sans argument) où restent les seules compagnies `gardees` de l'IA, chacune à son lieu et à ses `effectif` premiers membres, et les seuls tenants
 *  `tenants`, sans aucune fin hors `avecSesFins`, les membres de la faction `aguerrie` à +40 où ils frappent, son tour commencé à la minute `debut` et tiré à la graine `graine`, rouverte par `rouvrir`. */
function monde(gardees: Readonly<Record<string, string>>, tenants: Readonly<Record<string, string>> = {}, { depuis = base, debut = depuis.data.gameTime as number, graine = depuis.data.tourDeCampagne!.graine, avecSesFins = false, aguerrie, effectif = EFFECTIF, resumee }: { resumee?: boolean; effectif?: number; aguerrie?: string; depuis?: SaveGame; debut?: number; graine?: number; avecSesFins?: boolean } = {}): PartieDeLHote {
  const save = structuredClone(reduite(depuis, effectif));
  const d = save.data as unknown as Record<string, unknown> & Pick<Donnees, 'compagnies' | 'compagnieDuGroupe' | 'worldMap' | 'tourDeCampagne'> & { campaignDoc: { narratif: { clotures: unknown[] } } };
  d.compagnies = d.compagnies.filter((c) => c.id === d.compagnieDuGroupe || c.candidats || (c.faction !== undefined && c.faction in gardees))
    .map((c) => (c.id === d.compagnieDuGroupe || c.candidats ? c : { ...c, position: { lieu: gardees[c.faction!] } } as Compagnie));
  for (const { heros: { characteristics } } of d.compagnies.flatMap((c) => (c.faction === aguerrie ? c.reserve : []))) {
    for (const k of ['capacite-de-combat', 'capacite-de-tir', 'force', 'agilite', 'initiative'] as const) characteristics[k] += 40;
  }
  d.tenants = Object.fromEntries(d.worldMap!.places.map((p) => [p.id, tenu(tenants[p.id] ?? null)]));
  if (!avecSesFins) d.campaignDoc.narratif.clotures = [];
  const jour = Math.floor(debut / MINUTES_PER_DAY);
  Object.assign(d, { gameTime: debut, lastUpkeepDay: jour, derniereAubeDeLaReserve: jour, lastNightDay: jour, tourDeCampagne: { ...d.tourDeCampagne!, debut, graine } });
  return rouvrir(save, resumee);
}
/** L'instant où se lève le drapeau de Mittherbst, le dernier effet daté de l'ouverture. */
const jourDuDrapeau = (s: Pick<Donnees, 'scheduledEffects'>) => Math.max(...s.scheduledEffects.map((e) => e.executeAt));
const SEMAINE = 8 * MINUTES_PER_DAY;
const jouer = (o: PartieDeLHote) => jouerLeTourDeCampagne(o, JEU, { choisir: choisirSansJoueur });
const compagnie = (o: PartieDeLHote, faction: string) => o.partie.etat().compagnies.find((c) => c.faction === faction && c.id !== o.partie.etat().compagnieDuGroupe)!;
const faits = <G extends FaitDuTour['genre']>(o: PartieDeLHote, genre: G) =>
  o.partie.etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === genre ? [fait as Extract<FaitDuTour, { genre: G }>] : []));
/** La première rencontre en attente de `o` rendue au monde sans se jouer, la bande `gagnante` vainqueur, son rapport passé par `retoucher`, et le tour joué
 *  jusqu'au repos : ce que le journal en écrit, relevé à chaque écriture, car il ne garde que ses dernières lignes. */
function rendreLaBataille(o: PartieDeLHote, gagnante: string, retoucher = (r: RencontreJouee['rapport']) => r): Donnees['journal'] {
  const [rencontre] = o.partie.etat().tourDeCampagne!.rencontres;
  if (!rencontre || !('camps' in rencontre)) throw new Error('prémisse : une rencontre de bandes');
  const dites = new Set<Donnees['journal'][number]>();
  const desabonner = o.partie.abonner(() => o.partie.etat().journal.forEach((e) => dites.add(e)));
  const rendue = o.partie.rendreLaRencontre(retoucher(rapportDeLaRencontre(o.partie.etat(), rencontre.camps[0].includes(compagnie(o, gagnante).id) ? 'victoire' : 'defaite')));
  expect(rendue.issue).toBe('appliquee');
  jouerLesGestesAttendus(o, [rendue], { choisir: choisirSansJoueur }, () => null);
  desabonner();
  return [...dites];
}

beforeAll(() => {
  const { o, bande: id } = campagneSansJoueur(1, BANDE);
  bande = id;
  base = sauver(o, DATE);
  o.partie.fermer();
  return () => parties.forEach((p) => p.partie.fermer());
}, 60_000);

describe('la campagne de Mordheim (MyEdO/game#5215)', () => {
  sousLaCadence('auto');

  it('s’ouvre sans refus sur la carte, au 6 Pflugzeit 2512, la bande à Essen ralliée à sa faction, chaque garde à son quartier, et Mittherbst à venir', () => {
    const o = ouvrirLaCampagne(1, [BANDE]);
    parties.push(o);
    const s = o.partie.etat();
    expect(toDate(s.gameTime)).toMatchObject({ annee: 2512, jour: 6, mois: { id: 'pflugzeit' } });
    expect([s.screen, s.worldMap!.depart?.id, s.tourDeCampagne?.numero]).toEqual(['campaign', 'bourg', 1]);
    expect(s.compagnies.find((c) => c.id === s.compagnieDuGroupe)).toMatchObject({ faction: BANDE, position: { lieu: 'bourg' } });
    expect(Object.fromEntries(s.compagnies.filter((c) => c.id !== s.compagnieDuGroupe).map((c) => [c.position!.lieu, c.faction]))).toEqual(GARDES);
    expect(toDate(jourDuDrapeau(s)), 'le jour où tombe le drapeau').toMatchObject({ annee: 2512, intercalaire: { id: 'mittherbst' } });
  }, 60_000);

  it('le tour où tombe Mittherbst lève son drapeau', () => {
    const o = monde({}, {}, { debut: jourDuDrapeau(base.data) - MINUTES_PER_DAY });
    expect(o.partie.etat().flags.mittherbst).toBeUndefined();
    jouer(o);
    expect(o.partie.etat().flags.mittherbst).toBe(true);
  }, 60_000);

  it('chaque quartier a sa garde, sa paie, son plateau et la table des ruines ; chaque camp est tenu par sa faction, sans paie ni site', () => {
    const { worldMap } = rouvrir(base).partie.etat();
    const quartiers = worldMap!.places.filter((p) => !CAMPS.includes(p.id));
    expect(quartiers).toHaveLength(30);
    for (const p of quartiers) {
      expect(p.tenant?.faction.id, `la garde de ${p.id}`).toBe(p.id === PORTE_SUD ? BANDE : GARDES[p.id]);
      expect(p.rapporte, `la paie de ${p.id}`).toBeDefined();
      expect(p.site, `le site de ${p.id}`).toEqual({ table: { id: 'ruines-de-mordheim' }, ...(RICHES.includes(p.id) && { richesse: expect.any(Number) }) });
      expect(p.scene.id, `le plateau de ${p.id}`).toBe(p.id.startsWith('quartier-') ? p.id : `quartier-${p.id}`);
    }
    for (const id of CAMPS) {
      const p = worldMap!.places.find((x) => x.id === id)!;
      expect([p.rapporte, p.site, p.tenant && !(p.tenant.faction.id in { ...GARDES })], id).toEqual([undefined, undefined, true]);
    }
    for (const p of worldMap!.places) expect(sceneDuPaquet(p.scene.id).encounters.map((e) => [e.id, e.adversaire?.id]), p.id).toEqual([['rencontre', 'adverse']]);
    expect(malepierre.id).toBe('malepierre');
  }, 60_000);

  it('une semaine se joue, l’IA à la place du joueur : le tour se clôt, la bande agit, et aucune menace ne quitte son quartier', () => {
    const o = rouvrir(reduite(base, EFFECTIF), true);
    jouer(o);
    const s = o.partie.etat();
    expect(s.tourDeCampagne).toMatchObject({ numero: 2, rencontres: [] });
    expect(faits(o, 'ordre').filter((f) => f.compagnie.id === bande && f.but !== undefined), 'l’ordre de la bande').toHaveLength(1);
    const batailles = faits(o, 'rencontre').flatMap((f) => ('lieu' in f ? [f.lieu.id] : []));
    expect(batailles.length, 'prémisse : des bandes se rencontrent').toBeGreaterThan(0);
    expect(batailles.filter((lieu) => CAMPS.includes(lieu))).toEqual([]);
    for (const [lieu, faction] of Object.entries(MENACES)) {
      const garde = s.compagnies.find((c) => c.faction === faction);
      if (garde) expect(garde.position, `${faction} garde ${lieu}`).toEqual({ lieu });
    }
  }, 240_000);

  it('une menace battue n’a plus un vivant : elle quitte la partie, son quartier au vainqueur, le trésor de son chef au chef qui l’a battue', () => {
    const o = monde({ 'culte-des-possedes': 'marche', 'gladiateurs-mutes': 'marche' }, { marche: 'gladiateurs-mutes' }, { graine: 2, aguerrie: 'culte-des-possedes', effectif: Infinity });
    const porteurs = (id: string) => compagnie(o, id).reserve.flatMap(({ heros }) => heros.items!.filter((i) => i.trappingId === 'massue-brise-tibias').map((i) => [heros.label, heros.loadouts?.some((x) => x.main === i.uid)]));
    expect(porteurs('gladiateurs-mutes')).toEqual([['Cornes-Noires', true]]);
    const [chef] = compagnie(o, 'culte-des-possedes').reserve;
    const { rencontres } = jouer(o);
    expect(rencontres.map((r) => 'lieu' in r && r.lieu.lieu), 'prémisse : la garde est attaquée').toEqual(['marche']);
    expect(o.partie.etat().tenants, 'prémisse : elle est battue').toMatchObject({ marche: tenu('culte-des-possedes') });
    expect(faits(o, 'mort').filter((f) => f.compagnie.nom === 'Les gladiateurs mutés')).toHaveLength(7);
    expect(compagnie(o, 'gladiateurs-mutes')).toBeUndefined();
    expect(porteurs('culte-des-possedes')).toEqual([[chef.heros.label, true]]);
  }, 180_000);

  it('deux ennemies au même lieu se battent dans un quartier, jamais dans un camp', () => {
    const affaires = (lieu: string) => {
      const o = monde({ 'forcats-evades': lieu, 'la-bete': lieu });
      resoudreAuSiege(o);
      return o.partie.etat().tourDeCampagne!.rencontres.length;
    };
    expect([affaires('pont'), ...CAMPS.map(affaires)]).toEqual([1, 0, 0, 0, 0]);
  }, 120_000);

  it('trois bandes hostiles au même quartier : une bataille à trois camps sur son plateau, chacun la sienne, jouée jusqu’à ce qu’un seul prenne la place (MyEdO/game#5210)', () => {
    const BANDES = [BANDE, 'clan-eshin', 'peaux-vertes'];
    const o = monde(tableTotale(BANDES, () => 'pont'), {}, { effectif: 2 });
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    for (const f of BANDES) ecrireLaVie(get, set, { compagnie: compagnie(o, f).id }, (vie) => ({ ...vie, caractere: 'ambition' }));
    const ids = BANDES.map((f) => compagnie(o, f).id);
    const { rencontres } = jouer(o);
    const [premiere] = rencontres;
    expect([premiere.camps.map((camp) => camp.length), premiere.camps.flat().sort()]).toEqual([[1, 1, 1], [...ids].sort()]);
    expect(new Set(premiere.combat.pas.flatMap((p) => p.plateau.map((c) => c.banniere?.camp)))).toEqual(new Set(['groupe', 'ennemis', 'camp-3']));
    const issues = rencontres.map((r) => r.rapport.issues);
    expect(issues[0]).toHaveLength(3);
    const derniere = rencontres[rencontres.length - 1];
    const rang = derniere.rapport.issues.indexOf('victoire');
    expect(derniere.rapport.issues.filter((i) => i === 'victoire'), JSON.stringify(issues)).toHaveLength(1);
    const s = o.partie.etat();
    const lieu = 'lieu' in derniere && derniere.lieu.lieu;
    expect([s.tenants[lieu || ''], s.tourDeCampagne!.numero, s.tourDeCampagne!.rencontres]).toEqual([tenu(s.compagnies.find((c) => c.id === derniere.camps[rang][0])!.faction!), 2, []]);
  }, 180_000);

  it('la Fosse rapporte trois éclats de malepierre et une Exposition modérée au même membre de la bande qui la tient ; à sa réserve, ils n’exposent plus personne (LDB 19 l.61 ; CRB 043 l.43)', () => {
    const o = monde({ [BANDE]: 'fosse' }, { fosse: BANDE });
    const { journal } = jouer(o);
    const recus = journal.flatMap((e, i) => (e.sorte === 'fait' && e.fait.genre === 'possession' && e.source?.libelle === 'La Fosse' && 'trapping' in e.fait.objet && e.fait.objet.trapping === 'malepierre-brute' ? [{ cible: e.fait.cible, n: e.fait.valeur, i }] : []));
    expect(recus).toMatchObject([{ n: 3 }]);
    const [{ cible, i }] = recus, { coffre, reserve } = compagnie(o, BANDE);
    const { label } = reserve.find((m) => m.heros.id === cible)!.heros;
    expect(journal[i + 1], 'le Test de l’Exposition, au membre qui a ramassé les éclats').toMatchObject({ sorte: 'jet', camp: { nom: label, sujet: { teste: { skill: { id: 'resistance' } } } } });
    expect(reserve.flatMap((m) => m.heros.items ?? []).filter((x) => x.trappingId === 'malepierre-brute')).toEqual([]);
    expect(coffre!['malepierre-brute']).toBeGreaterThanOrEqual(3);
    const lu = new Set(o.partie.etat().journal);
    o.partie.etat().avancerLHorloge(SEMAINE);
    expect(o.partie.etat().journal.filter((e) => !lu.has(e) && e.sorte === 'jet' && e.camp.sujet && 'teste' in e.camp.sujet && JSON.stringify(e.camp.sujet.teste).includes('"resistance"'))).toEqual([]);
  }, 120_000);

  it('qui bat une bande emporte le dixième de sa réserve, puis la moitié du reste avec son repaire', () => {
    const riche = structuredClone(base), [volee, voleur]: string[] = ['morts-vivants', 'culte-des-possedes'];
    riche.data.compagnies = riche.data.compagnies.map((c) => (c.faction === volee ? { ...c, camp: 'temple-de-morr', coffre: { 'malepierre-brute': 1000 } } : c)) as Compagnie[];
    const o = monde({ [volee]: 'pont', [voleur]: 'quais' }, { 'temple-de-morr': voleur }, { depuis: riche, aguerrie: voleur, effectif: Infinity });
    resoudreAuSiege(o);
    expect(faits(o, 'rencontre').map((f) => 'lieu' in f && f.lieu.id), 'prémisse : l’une reprend son repaire à l’autre, qui le défend').toEqual(['temple-de-morr']);
    rendreLaBataille(o, voleur);
    expect(faits(o, 'coffre').filter((f) => f.pilleur).map((f) => [f.compagnie.id, f.pilleur!.id, Math.round(f.n / 50)])).toEqual([-2, -9].map((n) => [compagnie(o, volee).id, compagnie(o, voleur).id, n]));
  }, 180_000);

  it('aucune bande ne travaille pour ses Revenus à Mordheim, que le même jeu sans son choix lui ouvre à Essen (LDB 21 l.108-110)', () => {
    const o = monde({ [BANDE]: 'bourg' });
    const refus = () => refusDOrdonner(o.partie.etat(), compagnie(o, BANDE).id, { verbe: 'travailler' })?.motif;
    expect(refus()).toBe('ordreNonOffert');
    o.partie.recomposer(composerLeJeu(ACTIVITES_OUVERTES));
    expect(refus()).toBeUndefined();
  }, 60_000);

  it('les Sœurs et les répurgateurs laissent la bande en paix, se retournent contre elle dès qu’elle prend le Quartier Pauvre, et la chassent au tour suivant', () => {
    const avis = (o: PartieDeLHote) => ['soeurs-de-sigmar', 'repurgateurs'].map((f) => attitudeEnvers(relationsDe(o.partie.etat()), f as Id<'faction'>, (BANDE as string) as Id<'faction'>));
    const buts = (o: PartieDeLHote) => faits(o, 'ordre').filter((f) => f.compagnie.id === compagnie(o, 'repurgateurs').id).map((f) => f.but);
    const prise = monde({ [BANDE]: 'quartier-pauvre', repurgateurs: 'horloge' });
    jouer(prise);
    expect(prise.partie.etat().tenants, 'le quartier libre, pris').toMatchObject({ 'quartier-pauvre': tenu(BANDE) });
    expect(avis(prise)).toEqual(['hostile', 'hostile']);
    resoudreAuSiege(prise);
    expect(buts(prise)).toContain('chasser');
    const paisible = monde({ repurgateurs: 'pont', 'clan-eshin': 'quartier-pauvre' }, { 'quartier-pauvre': 'clan-eshin' });
    jouer(paisible);
    expect(avis(paisible)).toEqual(['neutre', 'neutre']);
  }, 180_000);

  it.each([['clan-eshin', 2], ['la-bete', 1]] as const)('une bataille contre « %s » ouvre %i fouille(s) à la table des ruines : à chaque bande, jamais à une menace ; le +10 du vainqueur n’en sort pas', (adverse, fouilles) => {
    const o = monde({ [BANDE]: 'marche', [adverse]: 'marche' }, { marche: adverse }, { graine: 2, aguerrie: BANDE });
    resoudreAuSiege(o);
    const rangees = rendreLaBataille(o, BANDE).flatMap((e) => (e.sorte === 'tour' && e.fait.genre === 'fouille' ? [e.fait.rangee.id] : []));
    expect(rangees).toHaveLength(fouilles);
    expect(LIVRE['sites.json'][0].entries.map((r) => r.id)).toEqual(expect.arrayContaining(rangees));
    const mod = REGLAGES.tour.fouille!.vainqueur;
    expect(rollTableStep({ tableId: 'sites/ruines-de-mordheim', forcedRoll: 100, mod }, makeRNG(1), { get: () => noyauDe(o.partie) })).toMatchObject({ die: 100 + mod, id: LIVRE['sites.json'][0].entries.slice(-1)[0].id });
  }, 120_000);

  it('les membres à gages d’une bande achètent de leur solde ce qui manque à leur plan, un fait du tour les groupe (MyEdO/game#7875)', () => {
    const save = structuredClone(base);
    const d = save.data as { compagnies: Donnees['compagnies'] };
    d.compagnies = d.compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m, i) => (i === 0 ? m
      : { ...m, heros: { ...withBourseMoney(m.heros, { gold: 10, silver: 0, brass: 0 }, idsDeTest), gages: { payeeJusqua: save.data.gameTime } } })) }));
    const o = monde({ 'soeurs-de-sigmar': 'bourg', 'mercenaires-de-marienburg': 'bourg' }, {}, { depuis: save });
    jouer(o);
    const equipes = faits(o, 'hommes-equipes');
    expect(equipes.length).toBeGreaterThan(0);
    expect(equipes.every((f) => f.hommes > 0 && f.depense > 0)).toBe(true);
  }, 120_000);

  it('une semaine sans bataille vaut les mêmes PX à chacun d’une bande rivale, la moitié à ses hommes de main, rien aux bêtes et aux morts sans carrière ', () => {
    const DEUX = ['clan-eshin', 'morts-vivants'];
    const o = monde({ 'clan-eshin': 'bourg', 'morts-vivants': 'havre' }, {}, { effectif: Infinity });
    const membres = (f: string) => effectifDeLaCompagnie(o.partie.etat(), compagnie(o, f).id);
    const avant = new Map(DEUX.flatMap(membres).map((h) => [h.id, h.xpGagnes ?? 0] as const));
    jouer(o);
    for (const f of DEUX) {
      const gagnes = (qui: (h: Combatant) => boolean) => new Set(membres(f).filter((h) => avant.has(h.id) && qui(h)).map((h) => (h.xpGagnes ?? 0) - avant.get(h.id)!));
      const [plein, ...autres] = gagnes((h) => !!h.career && h.patron === undefined);
      expect([plein! > 0, autres], f).toEqual([true, []]);
      expect(gagnes((h) => !!h.career && h.patron !== undefined), f).toEqual(new Set([Math.floor(plein! / 2)]));
      expect(gagnes((h) => !h.career), f).toEqual(new Set([0]));
    }
  }, 120_000);

  it('une bande de l’IA dont un tiers des hommes sont prêts à changer de rang reste au camp et les y fait monter ; un seul prêt ne la retient pas', () => {
    const LU = composerLeJeu(JEU.composition);
    const partir = (prets: number) => {
      const save = structuredClone(base);
      const d = save.data as { compagnies: Donnees['compagnies'] };
      let pose = 0;
      const ids: string[] = [];
      d.compagnies = d.compagnies.map((c) => (String(c.faction) !== 'mercenaires-de-marienburg' ? c : { ...c, camp: 'pont', reserve: c.reserve.map((m) => {
        if (!m.heros.career || pose === prets) return m;
        pose += 1;
        ids.push(m.heros.id);
        const { careerLevel = 1 } = m.heros;
        return { ...m, heros: { ...porterAuNiveau(m.heros, careerLevel + 1, fabriqueLocale(m.heros.id), sourceDeLaGraine, LU), careerLevel, xp: 3000 } };
      }) } as unknown as Compagnie));
      const o = monde({ 'mercenaires-de-marienburg': 'pont' }, { pont: 'mercenaires-de-marienburg' }, { depuis: save });
      const rangs = () => effectifDeLaCompagnie(o.partie.etat(), compagnie(o, 'mercenaires-de-marienburg').id).filter((h) => ids.includes(h.id)).map((h) => h.careerLevel!);
      const avant = rangs();
      jouer(o);
      return [faits(o, 'ordre').some((f) => f.vers), rangs().filter((r, i) => r > avant[i]!).length];
    };
    expect(partir(3)).toEqual([false, 3]);
    expect(partir(1)[0]).toBe(true);
  }, 180_000);

  it.each([
    ['à la plus forte, qui a abattu le chef adverse', 'clan-eshin', [75, 25, 15]],
    ['à la plus faible, l’autre au moins moitié plus forte (`ReglageDuTour.victoire`)', BANDE, [100, 25]],
  ] as const)('une bataille rendue au monde paie les vivants des deux bandes : la fouille fructueuse à chacune, l’objectif et le quartier %s (MyEdO/game#5204)', (_, gagnante, prixDuVainqueur) => {
    const o = monde({ [BANDE]: 'pont', 'clan-eshin': 'pont' }, { pont: gagnante === BANDE ? 'clan-eshin' : BANDE }, { aguerrie: 'clan-eshin' });
    const { get, set } = garanti(jeuBranche(), 'jeu', 'partie branchée');
    for (const f of [BANDE, 'clan-eshin']) ecrireLaVie(get, set, { compagnie: compagnie(o, f).id }, (vie) => ({ ...vie, caractere: 'orgueil' }));
    resoudreAuSiege(o);
    const bandes = ['clan-eshin', BANDE].map((f) => compagnie(o, f).id);
    const [rencontre] = o.partie.etat().tourDeCampagne!.rencontres;
    expect('camps' in rencontre && rencontre.camps.flat().sort(), 'prémisse : les deux bandes se rencontrent').toEqual([...bandes].sort());
    const reserves = () => bandes.map((id) => o.partie.etat().compagnies.find((c) => c.id === id)!.reserve.map((m) => m.heros));
    const avant = reserves(), chefDeLaBande = chefDeBande(o.partie.etat(), bandes[1])!.id;
    // Le deuxième de chaque bande y meurt ; le premier du clan Eshin y abat le chef de l'autre s'il gagne.
    const dites = rendreLaBataille(o, gagnante, (rapport) => ({ ...rapport, compagnies: rapport.compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m, i) => ({
      ...m, heros: { ...m.heros, ...(i === 1 ? { dead: true as const } : {}), ...(gagnante === 'clan-eshin' && m.heros.id === avant[0][0].id ? { misHorsDeCombat: [chefDeLaBande] } : {}) },
    })) })) }));
    const apres = reserves();
    /** Les biens que les Activités de la fouille ont mis dans les sacs, à leur porteur. */
    const trouves = dites.flatMap((e) => (e.sorte === 'fait' && estUnBien(e.fait) && e.fait.valeur > 0 && e.source && (('entite' in e.source && e.source.entite?.kind === 'activite') || LIVRE['activities.json'].some((x) => x.label === e.source?.libelle)) ? [e.fait.cible] : []));
    // Un mort quitte la réserve à la clôture du tour (MyEdO/game#7825).
    const gains = avant.map((membres, i) => membres.map((h) => {
      const reste = apres[i].find((x) => x.id === h.id);
      return [reste?.dead ?? !reste, reste ? (reste.xp ?? 0) - (h.xp ?? 0) : 0, h.patron !== undefined, h.career === undefined] as const;
    }));
    const dus = bandes.map((id, i) => {
      const prix = [...(avant[i].some((h) => trouves.includes(h.id)) ? [10] : []), ...(id === compagnie(o, gagnante).id ? prixDuVainqueur : [])];
      return gains[i].map(([mort, , hommeDeMain, bete]) => [mort, mort || bete ? 0 : prix.reduce((n, px) => n + (hommeDeMain ? px : 2 * px), 0), hommeDeMain, bete]);
    });
    expect(gains[1].some(([mort, , hommeDeMain]) => !mort && hommeDeMain), 'prémisse : un Homme de main vivant, à demi-PX (LDB 75 l.11 ; CRB 101 l.17)').toBe(true);
    expect(gains, 'les morts impayés').toEqual(dus);
  }, 60_000);

  it('sans bataille, aucun site ne se fouille', () => {
    const { journal } = jouer(monde({ [BANDE]: 'pont' }));
    expect(journal.filter((e) => e.sorte === 'donnee')).toEqual([]);
  }, 120_000);

  it('la sauvegarde prise une rencontre en attente rouvre le même tour', () => {
    const o = monde({ [BANDE]: 'marche', 'la-bete': 'marche' }, { marche: 'la-bete' }, { aguerrie: BANDE });
    resoudreAuSiege(o);
    const { tourDeCampagne, compagnies, tenants, gameTime } = o.partie.etat();
    expect(tourDeCampagne!.rencontres, 'prémisse : une rencontre attend').toHaveLength(1);
    const r = rouvrir(sauver(o, DATE));
    const s = r.partie.etat();
    expect({ tourDeCampagne: s.tourDeCampagne, compagnies: s.compagnies, tenants: s.tenants, gameTime: s.gameTime }).toEqual({ tourDeCampagne, compagnies, tenants, gameTime });
    jouer(r);
    expect(r.partie.etat().tourDeCampagne!.numero).toBe(2);
  }, 120_000);
});

describe('une campagne entière (MyEdO/game#5215)', () => {
  sousLaCadence('auto');

  it('la bande fondée par son joueur tient son campement puis sort dans la ville, sept semaines contre deux rivales qui progressent, sauvée et rouverte en route, jusqu’à Mittherbst', () => {
    const joueur = ouvrirLaPartieJoueur(PARTIE_RETENUE, { graine: 1, factions: [BANDE] });
    parties.push(joueur.o);
    const sansRefus = (coup: CoupJoue) => expect(coup.resultats.flatMap((r) => r.refus ?? [])).toEqual([]);
    const poser = (jeu: Jeu) => { sansRefus(jouerLeJeu(joueur.o, jeu, null)); joueur.suivre(jeu, null, sansRefus); };
    poser((joueur.fondation()['fondation.chefs'].find((e) => joueur.chef(e.id))!.elements.find((e) => e.type === 'bouton') as Bouton).jeu);
    for (let libre; joueur.o.partie.etat().party.length < 8 && (libre = candidatsOfferts(joueur.o.partie.etat()).find((c) => c.refus === null));) poser(libre.engagement);
    const fondateurs = joueur.o.partie.etat().party.length;
    joueur.commencer(sansRefus);
    const fondee = sauver(joueur.o, DATE);
    const RIVALES_EN_LICE = { 'clan-eshin': 'quartier-pauvre', 'peaux-vertes': 'porte-ouest' };
    let o = monde(RIVALES_EN_LICE, { 'quartier-pauvre': 'clan-eshin', 'porte-ouest': 'peaux-vertes' }, { depuis: fondee, debut: jourDuDrapeau(fondee.data) - 7 * SEMAINE, avecSesFins: true, resumee: true });
    // Les gages des semaines sautées jusqu'à `debut` sont dus au premier tour.
    expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'money', montant: { brass: 24_000 } }] }]) }).issue).toBe('appliquee');
    const bilan = (f: string) => {
      const s = o.partie.etat();
      const membres = effectifDeLaCompagnie(s, compagnie(o, f).id);
      return { px: membres.reduce((n, h) => n + (h.xp ?? 0), 0), or: totalDesBourses(membres) };
    };
    const depart = tableTotale(Object.keys(RIVALES_EN_LICE), bilan);
    let tours = 0;
    while (!o.partie.etat().pendingChapterRecap) {
      expect(tours, 'la campagne finit').toBeLessThan(9);
      if (!o.partie.etat().lieuOuvert) auSiege(o, 'ouvrirLeLieu');
      const s = o.partie.etat();
      const { offre } = ordresDuSiege(s, 0).find((x) => x.compagnie === s.compagnieDuGroupe)!;
      // Un quartier libre, loin de ceux où sortent les rivales : une bataille perdue finirait la campagne avant Mittherbst.
      const sortie = [...offre].reverse().find((x) => tours === 5 && x.verbe === 'sortir' && !s.tenants[x.lieu]);
      auSiege(o, 'ordonner', [s.compagnieDuGroupe, sortie ?? { verbe: 'tenir' }]);
      jouer(o);
      if (++tours !== 3) continue;
      o = rouvrir(sauver(o, DATE), true);
      expect(o.partie.etat().party.map((h) => h.dead ?? false), 'au campement, personne ne meurt de faim').toEqual(Array(fondateurs).fill(false));
    }
    expect(o.partie.etat().finsAtteintes[PARTICIPANT_LOCAL]).toMatch(/^mittherbst-/);
    expect(tours).toBeGreaterThanOrEqual(6);
    for (const f of Object.keys(RIVALES_EN_LICE)) expect(bilan(f), f).not.toEqual(depart[f]);
  }, 300_000);
});

describe('les fins de la campagne (MyEdO/game#5215)', () => {
  type Etat = Parameters<typeof termeDUneBande>[0];
  let neuf: Etat;
  beforeAll(() => {
    neuf = rouvrir(base).partie.etat();
  }, 60_000);

  const TOUS = () => neuf.worldMap!.places.map((p) => p.id).filter((id) => !CAMPS.includes(id) && id !== 'fosse');
  /** Les quartiers de la carte sans tenant, sauf la Fosse et `n - 1` autres, à la faction `f`. */
  const domaine = (f: string, n: number): Pick<Etat, 'tenants'> => ({ tenants: Object.fromEntries([...TOUS().map((id, i) => [id, tenu(i < n - 1 ? f : null)]), ['fosse', tenu(f)]]) as Etat['tenants'] });
  const depuis = (fin: string, jours: number): Pick<Etat, 'finsTenues'> => ({ finsTenues: { [PARTICIPANT_LOCAL]: { [fin]: neuf.gameTime - jours * MINUTES_PER_DAY } } });
  /** La bande de l'IA réduite à `n` membres. */
  const reduite = (n: number): Pick<Etat, 'compagnies'> => ({ compagnies: neuf.compagnies.map((c) => (c.id === bande ? { ...c, reserve: c.reserve.slice(0, n) } : c)) });
  const sansRivale = (): Pick<Etat, 'compagnies'> => ({ compagnies: neuf.compagnies.map((c) => (RIVALES.includes(c.faction ?? '') ? { ...c, reserve: c.reserve.map((m) => ({ ...m, heros: { ...m.heros, dead: true } })) } : c)) });
  const due = (...patchs: Partial<Etat>[]) => termeDUneBande(Object.assign({}, neuf, ...patchs))?.fin?.id;
  const MITTHERBST = { flags: { mittherbst: true } } satisfies Partial<Etat>;

  it('une campagne neuve n’a aucune fin due', () => {
    expect(due()).toBeUndefined();
  });

  it('le chef mort sans successeur', () => {
    const [{ heros }] = neuf.compagnies.find((c) => c.id === bande)!.reserve;
    const { compagnies } = reduite(0);
    expect(due({ compagnies }, { party: [{ ...heros, dead: true }] })).toBe('plus-de-chef');
    expect(due({ compagnies }, { party: [heros] }), 'un chef debout').toBeUndefined();
  });

  it('une bande réduite à un seul homme peut recruter et repartir : aucune fin ne la prend', () => {
    expect(due(reduite(1))).toBeUndefined();
  });

  it.each([...RIVALES.map((f) => [f, 'cite-perdue'] as const), [BANDE, 'cite-prise'] as const])('douze quartiers dont la Fosse à « %s », une semaine entière', (f, fin) => {
    expect(due(domaine(f, 12), depuis(fin, 8))).toBe(fin);
    expect(due(domaine(f, 12), depuis(fin, 7))).toBeUndefined();
    expect(due(domaine(f, 11), depuis(fin, 8))).toBeUndefined();
  });

  it('plus aucune rivale', () => {
    expect(due(sansRivale())).toBe('derniere-bande');
  });

  it('Mittherbst : la bande en tête gagne, une autre en tête la fait perdre', () => {
    expect(due(MITTHERBST, domaine(BANDE, 3))).toBe('mittherbst-gagne');
    expect(due(MITTHERBST, domaine('clan-eshin', 3))).toBe('mittherbst-perdu');
  });

  it('de deux fins vraies, la défaite passe avant la victoire, puis l’ordre du paquet', () => {
    const tenues = (...fins: string[]) => ({ finsTenues: { [PARTICIPANT_LOCAL]: tableTotale(fins, () => neuf.gameTime - 16 * MINUTES_PER_DAY) } });
    expect(due(sansRivale(), domaine('clan-eshin', 12), tenues('cite-perdue'))).toBe('cite-perdue');
    expect(due(MITTHERBST, domaine(BANDE, 12), tenues('cite-prise'))).toBe('cite-prise');
    expect(due(MITTHERBST, sansRivale(), domaine(BANDE, 3))).toBe('derniere-bande');
  });
});
