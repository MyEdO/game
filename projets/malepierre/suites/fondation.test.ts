/** La fondation d'une bande de Malepierre hors de toute scène (`ouvrirLaPartieJoueur`) : sans chef, aucune recrue ; ses
 *  chefs prêts ; ses recrues jusqu'à l'effectif de sa faction ; son chef renvoyé, elle se refonde. MyEdO/game#5215 */
import { afterEach, describe, expect, it } from 'vitest';
import { francTireur } from '../../../src/engine/gages';
import { candidatsOfferts, compagnieParId, entreeDe, membresDeLaCompagnieDuGroupe, type Combatant } from '../../../src/noyau';
import { sousLaCadence } from '../../../src/hote/cadence.testkit';
import type { Bouton, Jeu } from '../../../src/hote/elements';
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
  const joueur = ouvrirLaPartieJoueur(partie, { graine, faction });
  ouvertes.push(joueur);
  const etat = () => joueur.o.partie.etat();
  const poser = (coup: ReturnType<typeof jouerLeJeu>) => expect(coup.resultats.flatMap((r) => r.refus ?? [])).toEqual([]);
  const jouer = (jeu: Jeu) => {
    expect(joueur.refusDuJeu(jeu)).toBeNull();
    poser(jouerLeJeu(joueur.o, jeu, null));
    joueur.suivre(jeu, null, poser);
  };
  const chef = () => jouer((joueur.chefs()[0]!.elements.find((e) => e.type === 'bouton') as Bouton).jeu);
  return { joueur, etat, jouer, chef };
}
const vivants = (membres: readonly Combatant[]) => membres.filter((h) => !h.dead);

describe('la fondation d’une bande (MyEdO/game#5215)', () => {
  sousLaCadence('auto');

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
    expect(joueur.chefs()).toHaveLength(3);
    expect(joueur.chefs().map((c) => francTireur(joueur.chef(c.id)!, etat().catalogue)), 'aucun franc-tireur ne mène').toEqual([undefined, undefined, undefined]);
    expect(compagnieParId(etat(), etat().compagnieDuGroupe)!.faction).toBe(faction);
    chef();
    expect(joueur.chefs(), 'un chef engagé, plus aucun ne s’offre').toEqual([]);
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
    const prets = (graine: number) => { const { joueur } = fonder('bande-de-mordheim', graine); return joueur.chefs().map((c) => joueur.chef(c.id)!); };
    const sousCinq = prets(5);
    expect(prets(5)).toEqual(sousCinq);
    expect(prets(6)).not.toEqual(sousCinq);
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
    expect([etat().party, joueur.chefs().length]).toEqual([[], 3]);
    chef();
    jouer(candidatsOfferts(etat()).find((c) => c.refus === null)!.engagement);
    const [second, recrue] = etat().party;
    expect([second!.patron, recrue!.patron, !!recrue!.gages]).toEqual([undefined, second!.id, true]);
  });
});
