// @vitest-environment jsdom
/** La fin de la campagne de chaque joueur d'une partie en ligne de Malepierre (`pagesEnLigne`) : il la lit sur son écran,
 *  les autres l'apprennent à la table, et sa bande partie il n'a plus de semaine à jouer. MyEdO/game#5325 */
import { describe, expect, it } from 'vitest';
import { relaisFactice } from '../../../src/hote/coop/relay.testkit';
import { t } from '../../../src/i18n';
import { aneantir, aneantirLeGroupe, changer, neGarderQue } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { lire, livrer, pagesEnLigne, RESTER } from '../../../hotes/pions/enLigne.testkit';
import { AUX_ORDRES } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { demarrer } from '../page';
import { partie } from '../partie';
import { ESHIN, IA_EN_LIGNE, MORDHEIM, SIGMAR, nomDe } from './bandes.testkit';

const { enCite, fermerLesPages, joueur, monde, recue, tenirLesPages } = pagesEnLigne({
  demarrer, partie, deMarc: MORDHEIM, dAnna: SIGMAR, reduire: (monde, factions) => neGarderQue(monde, { factions, ...IA_EN_LIGNE }),
});

type Joueur = ReturnType<typeof joueur>;
const PERDUE = 'Votre chef est mort, et nul ne reprend la bande.';
const MITTHERBST = { perdu: 'L’automne vient, et la cité est à d’autres.', gagne: 'L’automne vient, et nul ne tient plus de rues que vous.' };

describe('la fin d’une bande en ligne (MyEdO/game#5325)', () => {
  tenirLesPages();

  /** Mène l'écran de `lui`, et ceux des `autres` quand il les attend, jusqu'à la fin de texte `texte`,
   *  qu'aucun des `autres` ne lit au sien, puis la ferme. */
  const lireSaFin = async (texte: string, lui: Joueur, ...autres: Joueur[]) => {
    for (let n = 0; n < 60 && !lui.dit().includes(texte); n++) {
      const semaine = [RESTER, AUX_ORDRES].find((s) => lui.$(s));
      if (lui.seBat()) await lui.combattre();
      else if (lui.suite()) await lui.pas();
      else if (semaine) await lui.clic(semaine);
      else {
        for (const j of autres) await (j.seBat() ? j.combattre() : j.mener());
        await livrer(1_000);
      }
    }
    expect(lui.dit(), `${lui.nom} lit sa fin`).toContain(texte);
    for (const j of autres) expect(j.dit(), `${j.nom} lit la fin de ${lui.nom}`).not.toContain(texte);
    await lui.mener();
  };
  const etats = (j: Joueur) => j.sieges().filter((s) => s.length === 3).map((s) => s[2]);

  it('l’hôte anéanti en semaine 1 lit sa fin et tient le monde ; ses deux invités jouent encore deux semaines, puis chacun lit la sienne, l’un vainqueur', async () => {
    const relais = relaisFactice(lire);
    const marc = joueur(relais, 'Marc', 0), anna = joueur(relais, 'Anna', 1), carl = joueur(relais, 'Carl', 2);
    await marc.heberger();
    await anna.rejoindre();
    await carl.rejoindre();
    await marc.presser(t('ecran.table.choisirMaFaction'));
    await marc.choisir(MORDHEIM);
    await anna.choisir(SIGMAR);
    await carl.choisir(ESHIN);
    await marc.presser(t('ecran.table.fonder'));
    for (const j of [marc, anna, carl]) {
      await j.fonder();
      await j.clic('[data-geste="commencer"]:enabled');
    }
    await marc.presser(t('ecran.fondation.entrer'));
    const invites = [anna, carl];
    for (const j of invites) await j.ordonner();
    aneantir(monde(), MORDHEIM);
    await lireSaFin(PERDUE, marc, anna, carl);
    for (const j of invites) await j.mener();
    expect([marc.titre(), etats(marc)]).toEqual([t('ecran.table.semaine', { n: 2 }), [t('ecran.table.fini'), t('ecran.table.joue'), t('ecran.table.joue')]]);
    expect(marc.tous('.gestes-de-la-table button').map((b) => b.textContent), 'aucune semaine à jouer').toEqual([]);

    await anna.ordonner();
    expect(anna.dit()).toContain(t('ecran.table.finiePour', { noms: 'Marc' }));
    await carl.ordonner();
    for (const j of invites) await j.mener();
    expect([marc.titre(), ...invites.map((j) => j.$(AUX_ORDRES) !== null)], 'la semaine 3 chez chaque invité, l’hôte à la table').toEqual([t('ecran.table.semaine', { n: 3 }), true, true]);

    await anna.ordonner();
    // La Fosse reste à sa garde : tenue huit jours avec les rues, elle finirait la campagne avant Mittherbst ; Carl garde son camp, où il se battrait.
    neGarderQue(monde(), { factions: [MORDHEIM, SIGMAR, ESHIN], ...IA_EN_LIGNE });
    changer(monde(), (s) => {
      const tenant = { faction: { id: s.compagnies.map((c) => c.faction).find((f) => f === SIGMAR)! } };
      return { tenants: Object.fromEntries(s.worldMap!.places.flatMap((p) => (p.id === IA_EN_LIGNE.garde || s.compagnies.some((c) => c.faction !== SIGMAR && c.position?.lieu === p.id) ? [] : [[p.id, tenant]]))), scheduledEffects: s.scheduledEffects.map((e) => ({ ...e, executeAt: s.gameTime + 60 })) };
    });
    await lireSaFin(MITTHERBST.perdu, carl, marc, anna);
    await lireSaFin(MITTHERBST.gagne, anna, marc, carl);
    for (const j of [marc, anna, carl]) {
      expect(j.dit()).toContain(t('ecran.table.campagneFinie'));
      expect(etats(j)).toEqual(Array(3).fill(t('ecran.table.fini')));
    }
  }, 300_000);

  it('un invité anéanti dans sa semaine lit sa fin dès qu’il la rend, puis l’hôte reprend la sienne ; un autre soir il rouvre la campagne sans bande, tient le monde, et l’autre y joue sa semaine', async () => {
    const { marc, anna, membresDeMarc } = await enCite();
    aneantirLeGroupe(recue());
    await lireSaFin(PERDUE, anna, marc);
    expect(anna.tous('.gestes-de-la-table button').map((b) => b.textContent)).toEqual([]);
    expect(marc.$(AUX_ORDRES), 'la semaine 1 de Marc').not.toBeNull();
    await marc.ordonner();
    await marc.mener();
    expect(marc.$(AUX_ORDRES), 'la semaine 2 de Marc').not.toBeNull();
    expect(anna.titre()).toBe(t('ecran.table.semaine', { n: 2 }));
    expect(etats(anna)).toEqual([t('ecran.table.joue'), t('ecran.table.fini')]);
    fermerLesPages();

    const autreSoir = relaisFactice(lire);
    const elle = joueur(autreSoir, 'Anna', 0, anna.solo), lui = joueur(autreSoir, 'Marc', 1, marc.solo);
    await elle.repondre('reprendre');
    await elle.heberger();
    expect(elle.sieges()[0]).toEqual(['Anna', '', t('ecran.table.fini')]);
    expect(elle.titre()).toBe(t('ecran.table.semaine', { n: 2 }));
    await lui.repondre('salon');
    await lui.rejoindre();
    await lui.choisir(MORDHEIM);
    await lui.ordonner();
    await lui.mener();
    expect([lui.$(AUX_ORDRES) !== null, elle.titre()], 'la semaine 3 de Marc').toEqual([true, t('ecran.table.semaine', { n: 3 })]);
    for (const nom of membresDeMarc) expect(elle.dit(), `Anna lit ${nom}`).not.toContain(nom);
    expect(nomDe(MORDHEIM)).toBe(elle.sieges()[1][1]);
  }, 300_000);
});
