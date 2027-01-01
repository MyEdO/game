/** La fondation d'une bande de Malepierre hors de toute scène (`ouvrirLaPartieJoueur`) : sans chef, aucune recrue ; ses
 *  chefs prêts ; ses recrues jusqu'à l'effectif de sa faction ; son chef renvoyé, elle se refonde. MyEdO/game#5215 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { francTireur } from '../../../src/engine/gages';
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
  placeDuHeros,
  fromBrass,
  toBrass,
  type Combatant,
} from '../../../src/noyau';
import type { Composition } from '../../../src/data/schemas/catalogue/catalogue';
import { metierDe } from '../../../src/data/schemas/catalogue/libelles';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import type { Bouton, Entite, Jeu } from '../../../src/hote/elements';
import { ficheEnBref } from '../../../src/hote/pagesDeLaFiche';
import { zonesDeLaPartie } from '../../../src/hote/groupe';
import { jouerLeJeu } from '../../../src/hote/jouerLeJeu';
import { bataillesEnFond, repondreEnFond } from '../../../src/hote/bataillesEnFond';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import { bataillesAuLoin, type BatailleAuLoin } from '../../../src/hote/tour';
import { jusquAuBout } from '../../../src/lib/jusquAuBout';
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import { t } from '../../../src/i18n';
import { IDS_DES_BANDES, type Bande } from '../livre';
import { JEU, partie } from '../partie';

const CAMPAGNE = { ...partie, ouvrir: ouvrirAuDepartRetenu(partie) };
const ouvertes: ReturnType<typeof ouvrirLaPartieJoueur>[] = [];
afterEach(() => { for (const j of ouvertes.splice(0)) j.o.partie.fermer(); });

/** La partie neuve de la bande `faction` à la graine `graine`, aux règles `regles`, et ce que sa page joue : chaque geste, sans refus, puis sa suite. */
function fonder(faction: Bande, graine = 1, regles?: Composition['regles']) {
  const joueur = ouvrirLaPartieJoueur(CAMPAGNE, { graine, factions: [faction], regles });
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
const vivants = (membres: readonly Combatant[]) => membres.filter((h) => !h.dead);

describe('la fondation d’une bande (MyEdO/game#5215)', () => {
  sousLaCadence('auto');

  it('les huit factions à leur rang, chacune à son nom court, son propos, son écu et sa bande en portraits', () => {
    const joueur = ouvrirLaPartieJoueur(CAMPAGNE, { graine: 1 });
    ouvertes.push(joueur);
    const etat = joueur.o.partie.etat();
    const rangs = new Map(etat.worldMap!.places.flatMap((p) => p.compagnies ?? []).flatMap((c) => (c.presentation ? [[`faction/${c.faction!.id}`, c.presentation]] : [])));
    const factions = zonesDeLaPartie(etat, null, [])['groupe.factions'];
    expect(factions.map((f) => rangs.get(f.id)!.rang)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const f of factions) {
      const { nomCourt, propos } = rangs.get(f.id)!;
      expect(f.elements.flatMap((e) => (e.type === 'ligne' ? [e.texte] : [])), f.id).toEqual([nomCourt, propos]);
      expect([/^#[0-9a-f]{6}$/i.test(f.blason!.champ!), f.blason!.embleme === undefined, f.elements.filter((e) => e.type === 'portrait').length], f.id).toEqual([true, false, expect.any(Number)]);
      expect(f.elements.filter((e) => e.type === 'portrait').length, f.id).toBeGreaterThan(4);
    }
    expect(new Set(factions.map((f) => f.blason!.embleme)).size, 'chacune son emblème').toBe(8);
  });

  it('un candidat qui part avec son avance n’entre pas au groupe, l’écran le dit et l’offre continue (AA 74 l.201)', () => {
    for (let graine = 1; graine <= 40; graine++) {
      const { joueur, etat, jouer, chef } = fonder('clan-eshin', graine);
      chef();
      for (;;) {
        const offre = joueur.fondation()['fondation.recrues'].flatMap((e) => e.elements).find((e): e is Bouton => e.type === 'bouton' && e.id.startsWith('engager/') && !e.refus);
        if (!offre) break;
        const membres = etat().party.length;
        const parti = jouer(offre.jeu);
        expect(etat().party.length, 'chacun entre au groupe, ou part').toBe(membres + (parti === null ? 1 : 0));
        if (parti === null) continue;
        expect(parti).toMatch(/ a disparu avec l’argent reçu\.$/);
        expect(candidatsOfferts(etat()).length).toBeGreaterThan(0);
        return;
      }
    }
    expect.unreachable('aucun candidat ne part');
  });

  it('sa bourse est sa richesse de départ avant son chef, puis celle que son chef porte ; ses recrues, une carte par métier', () => {
    const { joueur, chef } = fonder('bande-de-mordheim');
    expect(joueur.comptes()).toEqual({ argent: JEU.richesseDeDepartDeCompagnie!, gages: null, effectif: null });
    chef();
    expect(joueur.comptes()).toMatchObject({ gages: null, effectif: { membres: 1, max: 15 } });
    const z = joueur.fondation();
    expect(z['fondation.chefs']).toEqual([]);
    const noms = z['fondation.recrues'].map((r) => r.nom);
    expect(new Set(noms).size).toBe(noms.length);
    const reste = (r: Entite) => Number(/\d+/.exec((r.elements.find((e) => e.id === 'reste') as { texte: string }).texte)![0]);
    expect(z['fondation.recrues'].reduce((n, r) => n + reste(r), 0)).toBe(candidatsOfferts(joueur.o.partie.etat()).length);
    const offres = new Map(candidatsOfferts(joueur.o.partie.etat()).map((c) => [`engager/${c.id}`, toBrass(c.prime!) + toBrass(c.gages)]));
    const prix = z['fondation.recrues'].map((r) => offres.get(r.elements.find((e) => e.type === 'bouton')!.id)!);
    expect(prix, 'les moins chères d’abord').toEqual([...prix].sort((a, b) => a - b));
    expect(noms.some((n) => / (nain|halfling|elfe)$/.test(n)), 'la race dite quand ce n’est pas celle de la faction').toBe(true);
  });

  it('les Sœurs de Sigmar : la Matriarche, première de leurs chefs prêts, ne se recrute pas ; l’Augure se recrute une fois', () => {
    const { joueur, etat, chef } = fonder('soeurs-de-sigmar');
    chef();
    expect(etat().party.map((h) => metierDe(h, etat().catalogue))).toEqual(['Matriarche']);
    const recrues = joueur.fondation()['fondation.recrues'];
    const augure = recrues.filter((r) => /Augure/.test(r.nom!));
    expect([recrues.filter((r) => /Matriarche/.test(r.nom!)).length, augure.length]).toEqual([0, 1]);
    expect((augure[0]!.elements.find((e) => e.id === 'reste') as { texte: string }).texte).toMatch(/1/);
  });

  it('sans chef, l’offre des recrues se refuse et ne lève personne', () => {
    const { joueur, etat } = fonder('bande-de-mordheim');
    const { compagnies } = etat();
    const { etablissement, offre } = partie.recrues!;
    expect(() => jouerLeJeu(joueur.o, { type: NOM_DE_VERBE.prendreLOffre, args: [etablissement, offre] }, null)).toThrow(t('refus.groupeVide'));
    expect(candidatsOfferts(etat())).toEqual([]);
    expect(etat().compagnies).toEqual(compagnies);
  });

  /** Engage chaque recrue que la bourse permet, la première du tri `tri` d'abord ; rend combien sont parties avec leur avance. */
  const engagerTout = ({ etat, jouer }: ReturnType<typeof fonder>, tri: (a: Candidat, b: Candidat) => number = () => 0): number => {
    let partis = 0;
    for (;;) {
      const [libre] = candidatsOfferts(etat()).filter((c) => c.refus === null).sort(tri);
      if (!libre) return partis;
      if (jouer(libre.engagement) !== null) partis++;
    }
  };

  it.each([1, 2])('dès sa faction choisie, le fond annonce les batailles que jouera sa première semaine, quoi qu’elle engage (MyEdO/game#7989 ; graine %i)', async (graine) => {
    const annoncees: BatailleAuLoin[] = [];
    const fond = bataillesEnFond(() => ({
      demander: async (demande) => {
        if ('devancer' in demande) return repondreEnFond(partie, structuredClone(demande));
        annoncees.push(demande.bataille);
        return { rapport: annoncees.length } as never;
      },
      couper: () => {},
    }), 1);
    const f = fonder('bande-de-mordheim', graine);
    fond.devancer(partie.sauver(f.joueur.o, '2026-12-30T00:00:00.000Z'));
    f.chef();
    engagerTout(f);
    f.joueur.commencer(() => {});
    f.joueur.ouvrirLeLieu(null);
    f.joueur.tenirLesAutres(null);
    jusquAuBout(f.joueur.tourSuivant(null));
    f.joueur.sansJoueur(null);
    const vraies = bataillesAuLoin(f.etat());
    expect(vraies.length, 'prémisse : des batailles la première semaine').toBeGreaterThan(0);
    await vi.waitFor(() => expect(annoncees).toHaveLength(vraies.length));
    const rapports = await Promise.all(vraies.map((b) => fond.rapportDe(b)));
    expect([...rapports].sort(), 'chacune déjà jouée').toEqual(vraies.map((_, i) => i + 1));
  });

  it('chaque recrue dit ce qu’elle demande d’abord, puis sa semaine, à sa carte ; engagée, la bourse de la bande perd ce qu’elle demandait (MyEdO/game#7875)', () => {
    const { joueur, etat, jouer, chef } = fonder('bande-de-mordheim');
    chef();
    const [recrue] = joueur.fondation()['fondation.recrues'];
    const engager = recrue!.elements.find((e) => e.type === 'bouton') as Bouton;
    const offre = candidatsOfferts(etat()).find((c) => engager.id === `engager/${c.id}`)!, demande = fromBrass(toBrass(offre.prime!) + toBrass(offre.gages));
    const cout = `${formatMoney(demande)}, puis ${formatMoney(offre.gages)} la semaine`;
    expect(recrue!.elements.flatMap((e) => (e.type === 'ligne' && (e.id === 'prix' || e.id === 'gages') ? [e.texte] : []))).toEqual(cout.split(', '));
    const bourse = () => toBrass(bourseDeLaCompagnie(etat(), etat().compagnieDuGroupe));
    const avant = bourse();
    jouer(offre.engagement);
    expect(avant - bourse()).toBe(toBrass(demande));
  });

  it.each(['bande-de-mordheim', 'mercenaires-de-marienburg'] as const)('« %s » : les plus chères d’abord, la bourse vide laisse assez de membres pour partir (MyEdO/game#7875)', (faction) => {
    const fondee = fonder(faction);
    fondee.chef();
    engagerTout(fondee, (a, b) => toBrass(b.prime!) - toBrass(a.prime!));
    expect(candidatsOfferts(fondee.etat())[0]!.refus).toMatchObject({ motif: 'bourseInsuffisante' });
    expect(fondee.joueur.refusDuDepart()).toBeNull();
  });

  it('le nombre de chefs prêts est un réglage', () => {
    expect(prets(fonder(IDS_DES_BANDES[0], 1, { 'chefs-prets': 1 }).joueur)).toHaveLength(1);
  });

  it.each([...IDS_DES_BANDES])('« %s » : trois chefs prêts, puis deux recrues à gages au moins et jamais son effectif, tant que sa bourse les paie', (faction) => {
    const fondee = fonder(faction);
    const { joueur, etat, chef } = fondee;
    const max = entreeDe('factions', faction, etat().catalogue)!.effectifMax!;
    expect(prets(joueur)).toHaveLength(3);
    expect(prets(joueur).map((c) => francTireur(joueur.chef(c.id)!, etat().catalogue)), 'aucun franc-tireur ne mène').toEqual([undefined, undefined, undefined]);
    expect(compagnieParId(etat(), etat().compagnieDuGroupe)!.faction).toBe(faction);
    chef();
    expect(prets(joueur), 'un chef engagé, plus aucun ne s’offre').toEqual([]);
    const partis = engagerTout(fondee);
    const membres = vivants(membresDeLaCompagnieDuGroupe(etat()));
    expect(membres.length + partis).toBeGreaterThanOrEqual(3);
    expect(membres.length + partis).toBeLessThan(max);
    const refusees = joueur.fondation()['fondation.recrues'].map((e) => (e.elements.find((x) => x.type === 'bouton') as Bouton).refus);
    expect(refusees.every((r) => r?.startsWith('Pas assez d’argent')), 'chaque recrue restante dit ce qui lui manque').toBe(true);
    const { lieutenants } = compagnieParId(etat(), etat().compagnieDuGroupe)!;
    expect(lieutenants, 'ses deux premières recrues, lieutenants à la fondation').toEqual(membres.slice(1, 3).map((h) => h.id));
    expect(new Set(membres.slice(1).map((h) => h.patron ?? (lieutenants!.includes(h.id) ? 'lieutenant' : undefined))), 'chaque autre lié au chef').toEqual(new Set(membres.length > 3 ? ['lieutenant', membres[0]!.id] : ['lieutenant']));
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
    const prix = new Map(candidatsOfferts(etat()).map((c) => [placeDuHeros(etat(), c.id)!.heros.creatureId as string, toBrass(c.prime!)]));
    const rangs = ['rat-geant', 'jeune-skaven', 'skaven', 'coureur-nocturne', 'vermine-de-choc', 'sorcier-eshin', 'coureur-d-egouts', 'rat-ogre'];
    expect(new Set(prix.keys())).toEqual(new Set(rangs));
    const croissant = rangs.map((id) => prix.get(id)!);
    expect(croissant).toEqual([...new Set(croissant)].sort((a, b) => a - b));
  });

  it('la graine de la partie fait ses chefs prêts : les mêmes pour deux parties d’une même graine, d’autres sous une autre', () => {
    const deGraine = (graine: number) => { const { joueur } = fonder('bande-de-mordheim', graine); return prets(joueur).map((c) => joueur.chef(c.id)!); };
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
    // Un candidat peut partir avec son avance (AA 74 l.201).
    while (etat().party.length < 2) jouer(candidatsOfferts(etat()).find((c) => c.refus === null)!.engagement);
    const [second, recrue] = etat().party;
    expect([chefDeBande(etat(), etat().compagnieDuGroupe)?.id, lieutenantsDe(etat(), etat().compagnieDuGroupe).map((h) => h.id), !!recrue!.gages]).toEqual([second!.id, [recrue!.id], true]);
  });
});
