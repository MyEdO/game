/** La fondation d'une bande de Malepierre hors de toute scène (`ouvrirLaPartieJoueur`) : sans chef, aucune recrue ; ses
 *  chefs prêts ; ses recrues jusqu'à l'effectif de sa faction ; son chef renvoyé, elle se refonde. MyEdO/game#5215 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { francTireur } from '../../../src/engine/gages';
import { fortuneMax } from '../../../src/engine/talentEffects';
import { gabaritDObjet } from '../../../src/engine/items/gabarit';
import { equipementManquant } from '../../../src/noyau/monde/planDuNiveau';
import { auSiege } from '../../../src/hote/geste.testkit';
import {
  bourseDeLaCompagnie,
  candidatsOfferts,
  chefDeBande,
  compagnieParId,
  entreeDe,
  ficheDuCombattant,
  formatMoney,
  lieutenantsDe,
  membresDeLaCompagnieDuGroupe,
  peutCommander,
  porteeDuCombattant,
  placeDuHeros,
  fromBrass,
  toBrass,
  type Combatant,
} from '../../../src/noyau';
import type { Composition } from '../../../src/data/schemas/catalogue/catalogue';
import { idDuMetier, metierDe } from '../../../src/data/schemas/catalogue/libelles';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import type { Bouton, Entite, Jeu } from '../../../src/hote/elements';
import { ficheEnBref } from '../../../src/hote/pagesDeLaFiche';
import { combattantDeLEcran } from '../../../src/hote/figurinesEnVue';
import { zonesDeLaPartie } from '../../../src/hote/groupe';
import { jouerLeJeu } from '../../../src/hote/jouerLeJeu';
import { passerLaSemaine } from '../../../src/hote/semaine';
import { bataillesEnFond, repondreEnFond } from '../../../src/hote/bataillesEnFond';
import { ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import { bataillesAuLoin, type BatailleAuLoin } from '../../../src/hote/tour';
import { jusquAuBout } from '../../../src/lib/jusquAuBout';
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import { t } from '../../../src/i18n';
import { IDS_DES_BANDES, type Bande } from '../livre';
import { JEU, partie } from '../partie';
import { fonder as fonderLaBande, ouvrirLaCampagne, PARTIE_RETENUE, recharger, sauver } from './bandes.testkit';

const ouvertes: ReturnType<typeof ouvrirLaPartieJoueur>[] = [];
afterEach(() => { for (const j of ouvertes.splice(0)) j.o.partie.fermer(); });

/** La partie neuve de la bande `faction` à la graine `graine`, ouverte par `campagne` aux règles `regles`, et ce que sa page joue : chaque geste, sans refus, puis sa suite. */
function fonder(faction: Bande, graine = 1, campagne = PARTIE_RETENUE, regles?: Composition['regles']) {
  const joueur = ouvrirLaPartieJoueur(campagne, { graine, factions: [faction], regles });
  ouvertes.push(joueur);
  const etat = () => joueur.o.partie.etat();
  const poser = (coup: ReturnType<typeof jouerLeJeu>) => expect(coup.resultats.flatMap((r) => r.refus ?? [])).toEqual([]);
  const jouer = (jeu: Jeu) => {
    expect(joueur.refusDuJeu(jeu)).toBeNull();
    poser(jouerLeJeu(joueur.o, jeu, null));
    return joueur.suivre(jeu, null, poser);
  };
  const chef = () => jouer((prets(joueur)[0]!.elements.find((e) => e.type === 'bouton') as Bouton).jeu);
  return { joueur, etat, jouer, chef };
}
/** Les chefs prêts que l'écran offre à la bande, hors celui que le joueur crée. */
const prets = (joueur: ReturnType<typeof ouvrirLaPartieJoueur>) => joueur.fondation()['fondation.chefs'].filter((e) => joueur.chef(e.id));
type Candidat = ReturnType<typeof candidatsOfferts>[number];
/** Ce que dit la ligne `id` de `e`, et la valeur de sa puce `id`. */
const dit = (e: Entite, id: string) => { const x = e.elements.find((y) => y.id === id); return x?.type === 'ligne' ? x.texte : undefined; };
const valeur = (e: Entite, id: string) => { const x = e.elements.find((y) => y.id === id); return x?.type === 'puce' ? x.valeur : undefined; };
/** Le geste qui engage la recrue `e`. */
const engager = (e: Entite) => e.elements.find((x): x is Bouton => x.type === 'bouton' && x.id.startsWith('engager/'))!;
const vivants = (membres: readonly Combatant[]) => membres.filter((h) => !h.dead);

describe('la fondation d’une bande (MyEdO/game#5215)', () => {
  sousLaCadence('auto');

  it('les huit factions à leur rang, chacune à son nom court, son propos, son écu et sa bande en portraits', () => {
    const joueur = ouvrirLaPartieJoueur(PARTIE_RETENUE, { graine: 1 });
    ouvertes.push(joueur);
    const etat = joueur.o.partie.etat();
    const rangs = new Map(etat.worldMap!.places.flatMap((p) => p.compagnies ?? []).flatMap((c) => (c.presentation ? [[`faction/${c.faction!.id}`, c.presentation]] : [])));
    const factions = zonesDeLaPartie(etat, null, [])['groupe.factions'];
    expect(factions.map((f) => rangs.get(f.id)!.rang)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const f of factions) {
      const { nomCourt, propos } = rangs.get(f.id)!;
      expect(f.elements.flatMap((e) => (e.type === 'ligne' ? [e.texte] : [])), f.id).toEqual([nomCourt, expect.any(String), propos]);
      expect([/^#[0-9a-f]{6}$/i.test(f.blason!.champ!), f.blason!.embleme === undefined, f.elements.filter((e) => e.type === 'portrait').length], f.id).toEqual([true, false, expect.any(Number)]);
      expect(f.elements.filter((e) => e.type === 'portrait').length, f.id).toBeGreaterThan(4);
    }
    expect(new Set(factions.map((f) => f.blason!.embleme)).size, 'chacune son emblème').toBe(8);
  });

  it('chaque faction dit ce qu’elle change au jeu, son coût et son effet, et ses métiers en portraits', () => {
    const joueur = ouvrirLaPartieJoueur(PARTIE_RETENUE, { graine: 1 });
    ouvertes.push(joueur);
    const etat = joueur.o.partie.etat(), factions = zonesDeLaPartie(etat, null, [])['groupe.factions'];
    const de = (id: string) => factions.find((f) => f.id === `faction/${id}`)!;
    const atouts = (f: Entite) => f.elements.flatMap((e) => (e.type === 'puce' ? [e] : []));
    const troupes = (f: Entite) => f.elements.flatMap((e) => (e.type === 'entite' ? [e] : []));
    for (const f of factions) {
      expect(atouts(f).length, f.id).toBeGreaterThan(1);
      expect(atouts(f).every((p) => p.icone && p.detail), f.id).toBe(true);
      expect(troupes(f).length, f.id).toBeGreaterThan(4);
      expect(troupes(f).every((e) => e.elements.length === 1 && e.elements[0]!.type === 'portrait'), f.id).toBe(true);
      const debout = f.elements.flatMap((e) => (e.type === 'portrait' ? [e.combattant] : [])), montres = troupes(f).flatMap((e) => (e.elements[0]!.type === 'portrait' ? [e.elements[0]!.combattant] : []));
      expect(debout, `${f.id} : chaque métier debout dans la bande`).toEqual(expect.arrayContaining(montres));
      expect(montres.filter((id) => !combattantDeLEcran(etat, id)), `${f.id} : chacun a un corps`).toEqual([]);
      expect(montres.filter((id) => francTireur({ creatureId: combattantDeLEcran(etat, id)!.creatureId }, etat.catalogue)), `${f.id} : aucun franc-tireur`).toEqual([]);
    }
    expect(atouts(de('peaux-vertes')).map((p) => [p.libelle, p.valeur])).toEqual([['Chair à canon', null], ['La voix du chef', null], ['Payer un gobelin', '− 2 éclats']]);
    expect(atouts(de('mercenaires-de-marienburg')).map((p) => p.id), 'sa richesse et ses raretés').toEqual(['atout/richesse', 'atout/raretes', 'atout/voix-du-chef', 'atout/livrer-les-princes-marchands']);
    expect(atouts(de('culte-des-possedes')).slice(-1)[0], 'le sort de ses prisonniers, hors de la vente que toutes font').toMatchObject({ id: 'atout/sacrifice-a-l-ombre', valeur: '1 captif' });
    expect(troupes(de('clan-eshin')).map((e) => e.nom)).toEqual(expect.arrayContaining(['Assassin', 'Rat ogre']));
    expect(troupes(de('culte-des-possedes')).map((e) => e.nom)).toEqual(['Sorcier du Chaos', 'Possédé', 'Mutant', 'Âme damnée', 'Cultiste du Chaos', 'Gor']);
    const mutant = troupes(de('culte-des-possedes')).find((e) => e.id === 'troupe/mutant')!.elements[0]!;
    expect(mutant.type === 'portrait' && porteeDuCombattant(combattantDeLEcran(etat, mutant.combattant)!, etat.catalogue)!.portees[0]!.cle, 'le mutant a la tête de sa race de rendu').toEqual({ champ: 'tete', id: 'mutant' });
  });

  it('sa bourse est sa richesse de départ avant son chef, puis celle que son chef porte ; ses recrues, chaque métier sous ses armes, les moins chers d’abord', () => {
    const { joueur, chef } = fonder('bande-de-mordheim');
    expect(joueur.comptes()).toEqual({ argent: JEU.richesseDeDepartDeCompagnie!, gages: null, effectif: null, lieutenants: null });
    chef();
    expect(joueur.comptes()).toMatchObject({ gages: null, effectif: { membres: 1, max: 15 } });
    const z = joueur.fondation();
    expect(z['fondation.chefs']).toEqual([]);
    const recrues = z['fondation.recrues'], metiers = [...new Set(recrues.map((r) => dit(r, 'metier-offert')))];
    expect(recrues.length).toBe(candidatsOfferts(joueur.o.partie.etat()).length);
    const deChaque = metiers.map((m) => recrues.filter((r) => dit(r, 'metier-offert') === m));
    for (const [r, ...autres] of deChaque) for (const x of autres) expect(x.nom).toBe(r!.nom);
    expect(new Set(recrues.map((r) => valeur(r, 'places')))).toEqual(new Set(['0/2', '0/5', '0/7']));
    const offres = new Map(candidatsOfferts(joueur.o.partie.etat()).map((c) => [`engager/${c.id}`, toBrass(c.prime!)]));
    const prix = deChaque.map(([r]) => offres.get(engager(r!).id)!);
    expect(prix, 'les moins chers d’abord').toEqual([...prix].sort((a, b) => a - b));
    expect(candidatsOfferts(joueur.o.partie.etat()).map((c) => placeDuHeros(joueur.o.partie.etat(), c.id)!.heros.species).every((e) => entreeDe('species', e, joueur.o.partie.etat().catalogue)!.refChar.id === 'humain'), 'que des humains').toBe(true);
  });

  it('la même personne s’offre sous chaque arme de son métier ; ses places prises, le métier ne s’offre plus, et s’offre de nouveau quand l’un d’eux part', () => {
    const { joueur, etat, jouer, chef } = fonder('bande-de-mordheim');
    chef();
    const champions = () => joueur.fondation()['fondation.recrues'].filter((r) => r.nom === 'Champion');
    const heros = (r: Entite) => placeDuHeros(etat(), engager(r).id.slice('engager/'.length))!.heros;
    const [un, ...autres] = champions();
    expect(new Set(champions().map((r) => r.elements.find((e) => e.id === 'arme-de-depart')).map((a) => a?.type === 'puce' && a.libelle)).size).toBe(3);
    for (const a of autres) expect([heros(a).label, heros(a).species, heros(a).appearance?.sex]).toEqual([heros(un!).label, heros(un!).species, heros(un!).appearance?.sex]);
    const pris = engager(un!);
    jouer(pris.jeu);
    expect([champions().length, valeur(champions()[0]!, 'places')]).toEqual([3, '1/2']);
    expect(champions().map((r) => engager(r).id), 'un autre homme se présente').not.toContain(pris.id);
    jouer(engager(champions()[0]!).jeu);
    expect(champions()).toEqual([]);
    jouer({ type: NOM_DE_VERBE.renvoyerLeHeros, args: [pris.id.slice('engager/'.length)] });
    expect([champions().length, valeur(champions()[0]!, 'places')]).toEqual([3, '1/2']);
  });

  it('l’offre se garde à la sauvegarde : rouverte, elle se complète encore', () => {
    const avant = ouvrirLaCampagne(1, ['bande-de-mordheim']);
    fonderLaBande(avant, 2);
    const o = recharger(sauver(avant, '2026-12-31T00:00:00.000Z')), s = () => o.partie.etat();
    avant.partie.fermer();
    const plans = () => candidatsOfferts(s()).map((c) => placeDuHeros(s(), c.id)!.heros.planDeCarriere).sort();
    const offerts = plans(), [recrue] = candidatsOfferts(s());
    auSiege(o, recrue!.engagement.type, [...recrue!.engagement.args]);
    expect([plans(), candidatsOfferts(s()).map((c) => c.id)]).toEqual([offerts, expect.not.arrayContaining([recrue!.id])]);
    o.partie.fermer();
  }, 60_000);

  it('un Possédé vient avec une mutation ; chacune de plus se paie le double, se reprend, et il en garde une', () => {
    const { joueur, etat, jouer, chef } = fonder('culte-des-possedes');
    chef();
    const possede = () => joueur.fondation()['fondation.recrues'].find((r) => r.nom === 'Possédé')!;
    const boutons = () => { const m = possede().elements.find((e) => e.id === 'mutations'); return m?.type === 'entite' ? m.elements.filter((e): e is Bouton => e.type === 'bouton') : []; };
    const prime = () => toBrass(candidatsOfferts(etat()).find((c) => engager(possede()).id === `engager/${c.id}`)!.prime!);
    const [portee] = boutons().filter((b) => b.presse), [autre] = boutons().filter((b) => !b.presse && b.refus === null);
    expect([boutons().filter((b) => b.presse).length, portee!.refus]).toEqual([1, t('refus.mutationNecessaire')]);
    const avant = prime(), double = toBrass(entreeDe('plansDeCarriere', 'possede', etat().catalogue)!.mutations!.find((m) => autre!.id === `mutation/${m.mutation.id}`)!.price) * 2;
    expect(autre!.prix).toBe(formatMoney(fromBrass(double)));
    jouer(autre!.jeu);
    expect([boutons().filter((b) => b.presse).map((b) => b.id).sort(), prime()]).toEqual([[portee!.id, autre!.id].sort(), avant + double]);
    jouer(autre!.jeu);
    expect([boutons().filter((b) => b.presse).map((b) => b.id), prime()]).toEqual([[portee!.id], avant]);
  });

  it('les Sœurs de Sigmar : la Matriarche, première de leurs chefs prêts, ne se recrute pas ; l’Augure se recrute une fois', () => {
    const { joueur, etat, chef } = fonder('soeurs-de-sigmar');
    chef();
    expect(etat().party.map((h) => metierDe(h, etat().catalogue))).toEqual(['Matriarche']);
    const recrues = joueur.fondation()['fondation.recrues'];
    const augure = recrues.filter((r) => /Augure/.test(r.nom!));
    expect([recrues.filter((r) => /Matriarche/.test(r.nom!)).length, augure.length]).toEqual([0, 1]);
    expect(valeur(augure[0]!, 'places')).toBe('0/1');
  });

  it('sans chef, l’offre des recrues se refuse et ne lève personne', () => {
    const { joueur, etat } = fonder('bande-de-mordheim');
    const { compagnies } = etat();
    const { etablissement, offre } = partie.recrues!;
    expect(() => jouerLeJeu(joueur.o, { type: NOM_DE_VERBE.prendreLOffre, args: [etablissement, offre] }, null)).toThrow(t('refus.groupeVide'));
    expect(candidatsOfferts(etat())).toEqual([]);
    expect(etat().compagnies).toEqual(compagnies);
  });

  /** Engage chaque recrue que la bourse permet, la première du tri `tri` d'abord. */
  const engagerTout = ({ etat, jouer }: ReturnType<typeof fonder>, tri: (a: Candidat, b: Candidat) => number = () => 0, apres: (metier: string) => void = () => {}): void => {
    for (;;) {
      const [libre] = candidatsOfferts(etat()).filter((c) => c.refus === null).sort(tri);
      if (!libre) return;
      const metier = metierDe(placeDuHeros(etat(), libre.id)!.heros, etat().catalogue)!;
      const membres = etat().party.length;
      expect([jouer(libre.engagement), etat().party.length]).toEqual([null, membres + 1]);
      apres(metier);
    }
  };

  it('sa bande fondée, le fond annonce une seule fois les batailles que jouera sa première semaine, passée au camp, même si elle engage un homme entre-temps (MyEdO/game#7989, MyEdO/game#8184)', async () => {
    const annoncees: BatailleAuLoin[] = [];
    const devancees: boolean[] = [];
    const fond = bataillesEnFond(() => ({
      demander: async (demande) => {
        if ('devancer' in demande) {
          devancees.push(demande.auCamp);
          return demande.auCamp ? repondreEnFond(partie, structuredClone(demande)) : { batailles: [] };
        }
        annoncees.push(demande.bataille);
        return { rapport: annoncees.length } as never;
      },
      couper: () => {},
    }), 1);
    const f = fonder('bande-de-mordheim', 2);
    const devancer = () => fond.devancer(partie.sauver(f.joueur.o, '2026-12-30T00:00:00.000Z'), true);
    f.chef();
    f.jouer(candidatsOfferts(f.etat())[0]!.engagement);
    f.joueur.commencer(() => {});
    devancer();
    f.joueur.ouvrirLeLieu(null);
    devancer();
    f.jouer(candidatsOfferts(f.etat()).find((c) => c.refus === null)!.engagement);
    passerLaSemaine(f.joueur.o);
    f.joueur.ouvrirLeLieu(null);
    f.joueur.tenirLesAutres(null);
    jusquAuBout(f.joueur.tourSuivant(null));
    f.joueur.sansJoueur(null);
    const vraies = bataillesAuLoin(f.etat());
    expect(vraies.length, 'prémisse : des batailles la première semaine').toBeGreaterThan(0);
    await vi.waitFor(() => expect(annoncees).toHaveLength(vraies.length));
    const rapports = await Promise.all(vraies.map((b) => fond.rapportDe(b)));
    expect([[...rapports].sort(), devancees], 'chacune déjà jouée').toEqual([vraies.map((_, i) => i + 1), [false, true]]);
  });

  it('chaque recrue dit ce qu’elle demande, une seule fois, à sa carte et sur son bouton ; engagée, la bourse de la bande perd ce qu’elle demandait (MyEdO/game#7875)', () => {
    const { joueur, etat, jouer, chef } = fonder('bande-de-mordheim');
    chef();
    const [recrue] = joueur.fondation()['fondation.recrues'];
    const offre = candidatsOfferts(etat()).find((c) => engager(recrue!).id === `engager/${c.id}`)!;
    expect([toBrass(offre.gages), dit(recrue!, 'prix'), engager(recrue!).prix]).toEqual([0, formatMoney(offre.prime!), formatMoney(offre.prime!)]);
    const bourse = () => toBrass(bourseDeLaCompagnie(etat(), etat().compagnieDuGroupe));
    const avant = bourse();
    jouer(offre.engagement);
    expect(avant - bourse()).toBe(toBrass(offre.prime!));
  });

  it.each(['bande-de-mordheim', 'mercenaires-de-marienburg'] as const)('« %s » : les plus chères d’abord, la bourse vide laisse assez de membres pour partir (MyEdO/game#7875)', (faction) => {
    const fondee = fonder(faction);
    fondee.chef();
    engagerTout(fondee, (a, b) => toBrass(b.prime!) - toBrass(a.prime!));
    expect(candidatsOfferts(fondee.etat())[0]!.refus).toMatchObject({ motif: 'bourseInsuffisante' });
    expect(fondee.joueur.refusDuDepart()).toBeNull();
  });

  it('le nombre de chefs prêts est un réglage', () => {
    expect(prets(fonder(IDS_DES_BANDES[0], 1, PARTIE_RETENUE, { 'chefs-prets': 1 }).joueur)).toHaveLength(1);
  });

  it.each([...IDS_DES_BANDES])('« %s » : trois chefs prêts, puis deux recrues à gages au moins et jamais son effectif, tant que sa bourse les paie, chaque métier à places comptées fermé à la dernière', (faction) => {
    const fondee = fonder(faction);
    const { joueur, etat, chef } = fondee;
    const max = entreeDe('factions', faction, etat().catalogue)!.effectifMax!;
    expect(prets(joueur)).toHaveLength(3);
    expect(prets(joueur).map((c) => francTireur(joueur.chef(c.id)!, etat().catalogue)), 'aucun franc-tireur ne mène').toEqual([undefined, undefined, undefined]);
    expect(compagnieParId(etat(), etat().compagnieDuGroupe)!.faction).toBe(faction);
    chef();
    expect(prets(joueur), 'un chef engagé, plus aucun ne s’offre').toEqual([]);
    const cat = etat().catalogue!, sansArme = candidatsOfferts(etat()).flatMap((c) => equipementManquant(placeDuHeros(etat(), c.id)!.heros, cat))
      .filter(({ ref }) => ['melee', 'distance'].includes(gabaritDObjet(ref.id, undefined, undefined, cat)!.kind));
    expect(sansArme, 'chaque recrue vient avec les armes de son plan').toEqual([]);
    const recrues = () => joueur.fondation()['fondation.recrues'];
    const plafond = (r: Entite) => Number(valeur(r, 'places')!.split('/')[1]);
    const places = new Map(recrues().filter((r) => plafond(r) <= 2 && recrues().every((x) => x.nom !== r.nom || plafond(x) === plafond(r))).map((r) => [r.nom!, plafond(r)]));
    const pris = new Map<string, number>();
    engagerTout(fondee, undefined, (metier) => {
      const n = places.get(metier), siennes = recrues().filter((r) => r.nom === metier);
      if (n === undefined || siennes.some((r) => plafond(r) !== n)) return;
      pris.set(metier, (pris.get(metier) ?? 0) + 1);
      expect(siennes.map((r) => valeur(r, 'places')), metier).toEqual(pris.get(metier) === n ? [] : siennes.map(() => `${pris.get(metier)}/${n}`));
    });
    expect(pris.size, 'prémisse : un métier à places comptées se prend').toBeGreaterThan(0);
    const membres = vivants(membresDeLaCompagnieDuGroupe(etat()));
    expect(membres.length).toBeGreaterThanOrEqual(3);
    expect(membres.length).toBeLessThan(max);
    const refusees = joueur.fondation()['fondation.recrues'].map((e) => engager(e).refus);
    expect(refusees.every((r) => r?.startsWith('Pas assez d’argent')), 'chaque recrue restante dit ce qui lui manque').toBe(true);
    const { lieutenants } = compagnieParId(etat(), etat().compagnieDuGroupe)!;
    const regle = etat().reglageDuTour!.lieutenants!;
    const nommables = membres.slice(1).filter((h) => peutCommander(h, regle, etat().catalogue!));
    expect(lieutenants ?? [], 'chaque recrue qui peut commander, lieutenant tant qu’il reste une place').toEqual(nommables.slice(0, regle.max).map((h) => h.id));
    for (const h of membres.slice(1)) expect(h.patron, `${h.label}, lié au chef s’il n’est pas lieutenant`).toBe(lieutenants?.includes(h.id) ? undefined : membres[0]!.id);
    expect(membres.map((h) => [h.fate ?? 0, h.fortune ?? 0]), 'le Destin au chef seul, la Chance à lui, à ses lieutenants et aux chanceux')
      .toEqual(membres.map((h, i) => (i === 0 ? [1, fortuneMax(h, cat)] : [0, (lieutenants?.includes(h.id) ? regle.chance ?? 0 : 0) + (h.talents?.some((x) => x.talentId === 'chanceux') ? 1 : 0)])));
    const [titre] = zonesDeLaPartie(etat(), null, [])['groupe.titre'];
    expect(titre!.elements.find((e) => e.id === 'places')).toMatchObject({ courant: membres.length, max });
    expect(joueur.refusDuDepart()).toBeNull();
  }, 60_000);

  it('un chef prêt dit son profil entier, ses Blessures, ses armes et ses Talents avant d’être pris', () => {
    const { joueur, etat } = fonder('clan-eshin');
    const [offert] = prets(joueur);
    const f = ficheDuCombattant(joueur.chef(offert!.id)!, () => undefined, etat().catalogue!);
    const dits = offert!.elements.flatMap((e) => (e.type === 'puce' ? [e.libelle] : e.type === 'entite' ? [e.nom] : []));
    expect(f.caracteristiques).toHaveLength(10);
    expect(dits).toEqual(expect.arrayContaining([...f.caracteristiques.map((x) => x.abrege), ...f.talents.map((x) => x.libelle), ...f.armes.map((x) => x.libelle)]));
    expect(offert!.elements).toEqual(expect.arrayContaining(ficheEnBref(f, etat().catalogue!)));
  });

  it('au clan Eshin, qui vaut moins se paie moins, du Rat géant au Rat ogre (MyEdO/game#7875)', () => {
    const { etat, chef } = fonder('clan-eshin');
    chef();
    const qui = (h: Combatant): string => h.creatureId ?? idDuMetier(h, etat().catalogue)!;
    // Le moins cher de chaque métier : l'arme tirée fait le reste du prix.
    const prix = new Map(candidatsOfferts(etat()).map((c) => [qui(placeDuHeros(etat(), c.id)!.heros), toBrass(c.prime!)] as const).sort(([, a], [, b]) => b - a));
    const rangs = ['rat-geant', 'jeune-skaven', 'skaven', 'coureur-nocturne', 'coureur-d-egouts', 'sorcier-eshin', 'vermine-de-choc', 'rat-ogre'];
    expect(new Set(prix.keys())).toEqual(new Set(rangs));
    const croissant = rangs.map((id) => prix.get(id)!);
    expect(croissant).toEqual([...new Set(croissant)].sort((a, b) => a - b));
  });

  it('la graine de la partie fait ses chefs prêts : les mêmes pour deux parties d’une même graine, d’autres sous une autre', () => {
    const deGraine = (graine: number) => { const { joueur } = fonder('bande-de-mordheim', graine, partie); return prets(joueur).map((c) => joueur.chef(c.id)!); };
    const sousCinq = deGraine(5);
    expect(deGraine(5)).toEqual(sousCinq);
    expect(deGraine(6)).not.toEqual(sousCinq);
  });

  it('un membre se crée : engager, recruter ou renvoyer attend que sa création se close', () => {
    const { joueur, etat, chef } = fonder('bande-de-mordheim');
    chef();
    const [membre] = etat().party;
    const renvoi: Jeu = { type: NOM_DE_VERBE.renvoyerLeHeros, args: [membre!.id] };
    expect(joueur.refusDuJeu(renvoi)).toBeNull();
    joueur.ouvrirLaCreation(null);
    expect([etat().creation !== null, joueur.refusDuJeu(renvoi)]).toEqual([true, t('ecran.groupe.refus.creationEnCours')]);
  });

  it('le chef renvoyé, trois autres s’offrent ; engagé, le suivant mène la bande et reçoit sa richesse ; sa première recrue est son lieutenant, à gages (#5202)', () => {
    const { joueur, etat, jouer, chef } = fonder('bande-de-mordheim');
    chef();
    const [premier] = etat().party;
    jouer({ type: NOM_DE_VERBE.renvoyerLeHeros, args: [premier!.id] });
    expect([etat().party, prets(joueur).length]).toEqual([[], 3]);
    chef();
    jouer(candidatsOfferts(etat()).find((c) => c.refus === null)!.engagement);
    const [second, recrue] = etat().party;
    expect([chefDeBande(etat(), etat().compagnieDuGroupe)?.id, lieutenantsDe(etat(), etat().compagnieDuGroupe).map((h) => h.id), !!recrue!.gages]).toEqual([second!.id, [recrue!.id], true]);
  });
});
