/** La fondation d'une bande de Malepierre hors de toute scène (`ouvrirLaPartieJoueur`) : sans chef, aucune recrue ; ses
 *  chefs prêts ; ses recrues jusqu'à l'effectif de sa faction ; son chef renvoyé, elle se refonde. MyEdO/game#5215 */
import { afterEach, describe, expect, it } from 'vitest';
import { francTireur } from '../../../src/engine/gages';
import { candidatsOfferts, compagnieParId, entreeDe, membresDeLaCompagnieDuGroupe, type Combatant } from '../../../src/noyau';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import type { Bouton, Entite, Jeu } from '../../../src/hote/elements';
import { zonesDeLaPartie } from '../../../src/hote/groupe';
import { jouerLeJeu } from '../../../src/hote/jouerLeJeu';
import { ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import { NOM_DE_VERBE } from '../../../src/hote/verbes.generated';
import { t } from '../../../src/i18n';
import { OUVERTURE } from '../contenu';
import { IDS_DES_BANDES, type Bande } from '../livre';
import { partie } from '../partie';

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
const vivants = (membres: readonly Combatant[]) => membres.filter((h) => !h.dead);

describe('la fondation d’une bande (MyEdO/game#5215)', () => {
  sousLaCadence('auto');

  it('les huit factions à leur rang, chacune à son nom court, son texte, son écu et sa bande en portraits', () => {
    const joueur = ouvrirLaPartieJoueur(partie, { graine: 1 });
    ouvertes.push(joueur);
    const etat = joueur.o.partie.etat();
    const rangs = new Map(etat.worldMap!.places.flatMap((p) => p.compagnies ?? []).flatMap((c) => (c.presentation ? [[`faction/${c.faction!.id}`, c.presentation]] : [])));
    const factions = zonesDeLaPartie(etat, null, [])['groupe.factions'];
    expect(factions.map((f) => rangs.get(f.id)!.rang)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    for (const f of factions) {
      const { nomCourt, texte } = rangs.get(f.id)!;
      expect(f.elements.flatMap((e) => (e.type === 'ligne' ? [e.texte] : [])), f.id).toEqual([nomCourt, texte]);
      expect([/^#[0-9a-f]{6}$/i.test(f.blason!.champ!), f.blason!.embleme === undefined, f.elements.filter((e) => e.type === 'portrait').length], f.id).toEqual([true, false, expect.any(Number)]);
      expect(f.elements.filter((e) => e.type === 'portrait').length, f.id).toBeGreaterThan(4);
    }
    expect(new Set(factions.map((f) => f.blason!.embleme)).size, 'chacune son emblème').toBe(8);
  });

  it('un candidat qui part avec son avance n’entre pas au groupe, et l’écran le dit (AA 09 l.465)', () => {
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
        return;
      }
    }
    expect.unreachable('aucun candidat ne part');
  });

  it('sa bourse est sa richesse de départ avant son chef, puis celle que son chef porte ; ses recrues, une carte par métier', () => {
    const { joueur, chef } = fonder('bande-de-mordheim');
    const comptes = () => joueur.fondation()['fondation.comptes'].map((p) => [p.id, p.valeur]);
    expect(comptes()).toEqual([['bourse', '100 CO']]);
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

  it('une recrue qui disparaît avec son avance ne rejoint pas la bande, et l’offre continue', () => {
    const { joueur, etat, jouer, chef } = fonder('soeurs-de-sigmar', 1024);
    chef();
    const engager = () => jouer((joueur.fondation()['fondation.recrues'][0]!.elements.find((e) => e.type === 'bouton') as Bouton).jeu);
    engager();
    expect(etat().party.length, 'partie avec l’argent').toBe(1);
    engager();
    expect(etat().party.length).toBe(2);
  });

  it('sans chef, l’offre des recrues se refuse et ne lève personne', () => {
    const { joueur, etat } = fonder('bande-de-mordheim');
    const { compagnies } = etat();
    const { etablissement, offre } = OUVERTURE.recrues;
    expect(() => jouerLeJeu(joueur.o, { type: NOM_DE_VERBE.prendreLOffre, args: [etablissement, offre] }, null)).toThrow(t('refus.groupeVide'));
    expect(candidatsOfferts(etat())).toEqual([]);
    expect(etat().compagnies).toEqual(compagnies);
  });

  it.each([...IDS_DES_BANDES])('« %s » : trois chefs prêts, puis des recrues à gages jusqu’à son effectif au plus', (faction) => {
    const { joueur, etat, jouer, chef } = fonder(faction);
    const max = entreeDe('factions', faction, etat().catalogue)!.effectifMax!;
    expect(prets(joueur)).toHaveLength(3);
    expect(prets(joueur).map((c) => francTireur(joueur.chef(c.id)!, etat().catalogue)), 'aucun franc-tireur ne mène').toEqual([undefined, undefined, undefined]);
    expect(compagnieParId(etat(), etat().compagnieDuGroupe)!.faction).toBe(faction);
    chef();
    expect(prets(joueur), 'un chef engagé, plus aucun ne s’offre').toEqual([]);
    for (let n = 0; n < max; n++) {
      const libre = candidatsOfferts(etat()).find((c) => c.refus === null);
      if (!libre) break;
      jouer(libre.engagement);
    }
    const membres = vivants(membresDeLaCompagnieDuGroupe(etat()));
    expect(membres).toHaveLength(max);
    expect(new Set(membres.slice(1).map((h) => h.patron)), 'chacun lié au chef').toEqual(new Set([membres[0]!.id]));
    const [titre] = zonesDeLaPartie(etat(), null, [])['groupe.titre'];
    expect(titre!.elements.find((e) => e.id === 'places')).toMatchObject({ courant: max, max });
    expect(joueur.refusDuDepart()).toBeNull();
  }, 60_000);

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
    jouer(candidatsOfferts(etat()).find((c) => c.refus === null)!.engagement);
    const [second, recrue] = etat().party;
    expect([second!.patron, recrue!.patron, !!recrue!.gages]).toEqual([undefined, second!.id, true]);
  });
});
