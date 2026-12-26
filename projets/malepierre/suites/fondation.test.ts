/** La fondation d'une bande de Malepierre hors de toute scène (`ouvrirLaPartieJoueur`) : sans chef, aucune recrue ; ses
 *  chefs prêts ; ses recrues jusqu'à l'effectif de sa faction ; son chef renvoyé, elle se refonde. MyEdO/game#5215 */
import { afterEach, describe, expect, it } from 'vitest';
import { francTireur } from '../../../src/engine/gages';
import {
  bourseDeLaCompagnie,
  candidatsOfferts,
  compagnieParId,
  entreeDe,
  ficheDuCombattant,
  formatMoney,
  membresDeLaCompagnieDuGroupe,
  placeDuHeros,
  toBrass,
  totalDesBourses,
  type Combatant,
} from '../../../src/noyau';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import type { Bouton, Entite, Jeu } from '../../../src/hote/elements';
import { zonesDeLaPartie } from '../../../src/hote/groupe';
import { jouerLeJeu } from '../../../src/hote/jouerLeJeu';
import { ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import { t } from '../../../src/i18n';
import { OUVERTURE } from '../contenu';
import { IDS_DES_BANDES, type Bande } from '../livre';
import { JEU, partie } from '../partie';

const ouvertes: ReturnType<typeof ouvrirLaPartieJoueur>[] = [];
afterEach(() => { for (const j of ouvertes.splice(0)) j.o.partie.fermer(); });

/** La partie neuve de la bande `faction` à la graine `graine`, et ce que sa page joue : chaque geste, sans refus, puis sa suite. */
function fonder(faction: Bande, graine = 1) {
  const joueur = ouvrirLaPartieJoueur(partie, { graine, factions: [faction] });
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
    const joueur = ouvrirLaPartieJoueur(partie, { graine: 1 });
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

  it('un candidat qui part avec son avance n’entre pas au groupe, l’écran le dit et l’offre continue (AA 09 l.465)', () => {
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
        expect(candidatsOfferts(etat()).some((c) => c.refus === null)).toBe(true);
        return;
      }
    }
    expect.unreachable('aucun candidat ne part');
  });

  it('sa bourse est sa richesse de départ avant son chef, puis celle que son chef porte ; ses recrues, une carte par métier', () => {
    const { joueur, chef } = fonder('bande-de-mordheim');
    const comptes = () => joueur.fondation()['fondation.comptes'].map((p) => [p.id, p.valeur]);
    expect(comptes()).toEqual([['bourse', formatMoney(JEU.richesseDeDepartDeCompagnie!)]]);
    chef();
    expect(comptes().map(([id]) => id)).toEqual(['bourse', 'gages', 'membres']);
    expect(comptes()[2]![1]).toMatch(/^1\D+15$/);
    const z = joueur.fondation();
    expect(z['fondation.chefs']).toEqual([]);
    const noms = z['fondation.recrues'].map((r) => r.nom);
    expect(new Set(noms).size).toBe(noms.length);
    const reste = (r: Entite) => Number(/\d+/.exec((r.elements.find((e) => e.id === 'reste') as { texte: string }).texte)![0]);
    expect(z['fondation.recrues'].reduce((n, r) => n + reste(r), 0)).toBe(candidatsOfferts(joueur.o.partie.etat()).length);
    expect(noms.some((n) => / (nain|halfling|elfe)$/.test(n)), 'la race dite quand ce n’est pas celle de la faction').toBe(true);
  });

  it('sans chef, l’offre des recrues se refuse et ne lève personne', () => {
    const { joueur, etat } = fonder('bande-de-mordheim');
    const { compagnies } = etat();
    const { etablissement, offre } = OUVERTURE.recrues;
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

  it('chaque recrue dit ce qu’elle demande d’abord, puis sa semaine, à sa carte et au survol ; engagée, la bourse de la bande perd sa prime (MyEdO/game#7875)', () => {
    const { joueur, etat, jouer, chef } = fonder('bande-de-mordheim');
    chef();
    const [recrue] = joueur.fondation()['fondation.recrues'];
    const offre = candidatsOfferts(etat())[0]!;
    const cout = `${formatMoney({ gold: 16, silver: 6, brass: 0 })}, puis ${formatMoney(offre.gages)} la semaine`;
    expect(recrue!.elements.flatMap((e) => (e.type === 'ligne' && (e.id === 'prix' || e.id === 'gages') ? [e.texte] : []))).toEqual(cout.split(', '));
    expect((recrue!.elements.find((e) => e.type === 'bouton') as Bouton).apercu!.lignes).toEqual([{ nom: t('ecran.groupe.engager'), valeur: cout }]);
    const bourse = () => toBrass(bourseDeLaCompagnie(etat(), etat().compagnieDuGroupe));
    const avant = bourse() + toBrass(totalDesBourses([placeDuHeros(etat(), offre.id)!.heros]));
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
    const f = ficheDuCombattant(joueur.chef(offert!.id)!, () => undefined, etat().catalogue!)!;
    const texte = (id: string) => offert!.elements.flatMap((e) => (e.type === 'ligne' && e.id === id ? [e.texte] : []))[0];
    expect(offert!.elements.flatMap((e) => (e.type === 'puce' ? [[e.libelle, e.valeur]] : []))).toEqual(f.caracteristiques.map((x) => [x.abrege, `${x.valeur}`]));
    expect(f.caracteristiques).toHaveLength(10);
    expect(texte('faits')).toBe([`${t('ecran.jauge.blessures')} ${f.blessures[1]}`, ...f.armes.map((a) => `${a.libelle} ${a.valeur}`)].join(t('ecran.separateur')));
    expect(texte('talents')).toBe(f.talents.map((x) => x.libelle).join(t('ecran.separateur')));
  });

  it('au clan Eshin, qui vaut moins se paie moins, du Rat géant au Rat ogre (MyEdO/game#7875)', () => {
    const { etat, chef } = fonder('clan-eshin');
    chef();
    const prix = new Map(candidatsOfferts(etat()).map((c) => [placeDuHeros(etat(), c.id)!.heros.creatureId as string, toBrass(c.prime!)]));
    const rangs = ['rat-geant', 'jeune-skaven', 'skaven', 'coureur-nocturne', 'coureur-d-egouts', 'rat-ogre'];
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

  it('le chef renvoyé, trois autres s’offrent ; engagé, le suivant mène la bande et reçoit sa richesse (#5202)', () => {
    const { joueur, etat, jouer, chef } = fonder('bande-de-mordheim');
    chef();
    const [premier] = etat().party;
    jouer({ type: NOM_DE_VERBE.renvoyerLeHeros, args: [premier!.id] });
    expect([etat().party, prets(joueur).length]).toEqual([[], 3]);
    chef();
    for (let i = 0; i < 3; i++) jouer(candidatsOfferts(etat()).find((c) => c.refus === null)!.engagement);
    const [second, , , recrue] = etat().party;
    expect([second!.patron, recrue!.patron, !!recrue!.gages]).toEqual([undefined, second!.id, true]);
  });
});
