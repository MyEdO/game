// @vitest-environment jsdom
/** Les affaires du tour d'une partie en ligne de Malepierre qui sont à la bande d'un invité (`pagesEnLigne`) : sa bataille
 *  et sa visite d'un site, confiées ou jouées chez lui, et le Test que le tour doit à un de ses membres. MyEdO/game#5325 */
import { describe, expect, it } from 'vitest';
import type { Flow } from '../../../src/data/schemas/defs-scenes/effets';
import { reglerUnePreference } from '../../../src/hote/preferences';
import { parseMessage } from '../../../src/hote/coop/protocol';
import { t } from '../../../src/i18n';
import { changer, neGarderQue, programmer } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { livrer, pagesEnLigne, recusAJouer } from '../../../hotes/pions/enLigne.testkit';
import { AUX_ORDRES } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { ESHIN, IA_EN_LIGNE, MORDHEIM, SIGMAR } from './bandes.testkit';
import { RESUMEE } from './resumee.testkit';

const { enCite, monde, tenirLesPages } = pagesEnLigne({
  ...RESUMEE, deMarc: MORDHEIM, dAnna: SIGMAR, reduire: (monde, factions) => neGarderQue(monde, { factions, ...IA_EN_LIGNE }),
});

/** Le quartier gardé voisin du départ du clan Eshin. */
const QUARTIER = 'fosse';

describe('les affaires d’un invité (MyEdO/game#5325)', () => {
  tenirLesPages();

  /** Anna envoie sa bande au quartier que l'IA garde d'un seul homme, les ordres donnés chez chacun : le tour ouvre sa bataille. */
  const auCombatDAnna = async () => {
    const table = await enCite(ESHIN), { marc, anna } = table;
    changer(monde(), ({ compagnies }) => ({ compagnies: compagnies.map((c) => (c.position?.lieu === IA_EN_LIGNE.garde ? { ...c, reserve: c.reserve.slice(-1) } : c)) }));
    for (const sel of [AUX_ORDRES, `.gs-quartier[data-quartier="${QUARTIER}"]`, '.gs-cite [data-id="sortir"]']) await anna.clic(sel);
    await marc.ordonner();
    await marc.mener();
    // L'étoile de jet à malepierre de ses skavens les expose en chemin : son Test se lance chez elle.
    await anna.mener();
    return table;
  };

  it('l’affaire d’Anna contre une bande de l’IA se joue chez elle, l’hôte à la table, qui l’attend ; elle y fouille ensuite le site gagné, et la semaine suit', async () => {
    const { relais, marc, anna, membresDeMarc } = await auCombatDAnna();
    expect([anna.seBat(), marc.seBat(), marc.sieges().map((x) => x[2])]).toEqual([true, false, [t('ecran.table.ordres'), t('ecran.table.affaire')]]);
    expect(marc.dit()).not.toContain(t('refus.siegeDistant', { sieges: 'Anna' }));
    const affaires = () => recusAJouer(relais, 1).map((texte) => parseMessage(texte)!).flatMap((m) => (m.kind === 'partie' && m.sorte === 'affaire' ? m.save.data.tourDeCampagne!.rencontres.map((r) => 'visite' in r) : []));
    expect(affaires(), 'sa bataille').toEqual([false]);
    for (const nom of membresDeMarc) expect(recusAJouer(relais, 1).some((texte) => texte.includes(nom)), `Anna reçoit ${nom}`).toBe(false);
    await anna.combattre();
    for (let n = 0; n < 40 && !marc.$('[data-bilan-lu]') && !marc.$(AUX_ORDRES); n++) await (marc.suite() ? marc : anna).pas();
    expect(marc.$('[data-bilan-lu]'), 'l’affaire d’Anna finie, le bilan de l’hôte').not.toBeNull();
    await marc.mener();
    expect([affaires(), anna.$('[data-fouille-lue]') !== null], 'le site fouillé d’office, sans autre affaire, et elle lit ce qu’elle y trouve').toEqual([[false], true]);
    await anna.mener();
    expect([marc, anna].map((j) => j.$(AUX_ORDRES) !== null), 'la semaine 2 chez chacun').toEqual([true, true]);
  }, 240_000);

  it('le Test qu’un membre d’Anna doit au tour s’ouvre chez elle ; ses gestes le jouent au monde, et le tour reprend chez l’hôte (MyEdO/game#6356)', async () => {
    const { relais, marc, anna, membresDAnna } = await enCite();
    reglerUnePreference(null, 'combat-cadence', 'manuel');
    await anna.ordonner();
    const lever = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } });
    programmer(monde(), SIGMAR, { kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire' }, reussite: lever('tenu'), echec: lever('cede') });
    await marc.ordonner();
    await marc.mener();
    expect(marc.titre(), 'l’hôte à la table').toBe(t('ecran.table.semaine', { n: 1 }));
    const sortes = () => recusAJouer(relais, 1).map((texte) => parseMessage(texte)!).flatMap((m) => (m.kind === 'partie' ? [m.sorte] : []));
    expect(sortes().slice(-1)).toEqual(['jet']);
    expect(anna.$('.gs-table'), 'sa fenêtre à l’écran').toBeNull();
    expect(membresDAnna.some((nom) => anna.dit().includes(nom)), anna.dit()).toBe(true);
    for (let n = 0; n < 2; n++) {
      anna.$('.vue [data-jeu*="jetLancer"]:enabled')!.click();
      await Promise.resolve();
    }
    await livrer();
    expect(relais.recu[0].filter((texte) => parseMessage(texte)!.kind === 'intent'), 'un double clic ne part qu’une fois').toHaveLength(1);
    await anna.mener();
    for (let n = 0; n < 20 && !marc.$(AUX_ORDRES); n++) {
      await marc.mener();
      await anna.mener();
    }
    expect([marc, anna].map((j) => j.$(AUX_ORDRES) !== null), 'la semaine 2 chez chacun').toEqual([true, true]);
  }, 240_000);

  it('Anna partie en pleine bataille, l’hôte confie sa bande : l’affaire se joue aux dés du monde, et la semaine suit', async () => {
    const { relais, marc, anna } = await auCombatDAnna();
    expect(anna.seBat(), 'prémisse').toBe(true);
    anna.fermer();
    relais.couper(1);
    await livrer();
    await marc.presser(t('ecran.table.confier', { nom: 'Anna' }));
    await marc.mener();
    expect([marc.seBat(), marc.$(AUX_ORDRES) !== null]).toEqual([false, true]);
  }, 300_000);
});
