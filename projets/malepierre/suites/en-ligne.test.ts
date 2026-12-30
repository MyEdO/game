// @vitest-environment jsdom
/** La partie en ligne de Malepierre, jouée au clic sur la page de chaque joueur (`pagesEnLigne`) : la faction de chacun,
 *  les fondations en parallèle et leurs rechargements, les semaines, et la campagne rouverte un autre soir. MyEdO/game#5325 */
import { describe, expect, it } from 'vitest';
import { GRACE_MS } from '../../../src/hote/coop/salon';
import { relaisFactice } from '../../../src/hote/coop/relay.testkit';
import { zonesDeLaTable, type TableVue } from '../../../src/hote/table';
import { t } from '../../../src/i18n';
import { entreeDeLAccueil } from '../../../hotes/pions/accueil.testkit';
import { partie } from '../partie';
import { neGarderQue } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { ecoutes, lire, livrer, pagesEnLigne, recusAJouer } from '../../../hotes/pions/enLigne.testkit';
import { vecue } from '../../../hotes/pions/guide';
import { AUX_ORDRES } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { GUIDE } from '../guide';
import { demarrer } from '../page';
import { ESHIN, IA_EN_LIGNE, MORDHEIM, SIGMAR, nomDe } from './bandes.testkit';

const { aDeux, auxFondations, enCite, fermerLesPages, joueur, monde, recue, tenirLesPages } = pagesEnLigne({
  demarrer, partie, deMarc: MORDHEIM, dAnna: SIGMAR, reduire: (monde, factions) => neGarderQue(monde, { factions, ...IA_EN_LIGNE }),
});

describe('la table vue d’un siège (MyEdO/game#5325)', () => {
  const etat = partie.ouvrir(1, undefined, []).partie.etat();
  const vue: TableVue = {
    places: [{ siege: 0, nom: 'Marc', faction: MORDHEIM, etat: 'pret' }, { siege: 1, nom: 'Anna', faction: SIGMAR, etat: 'joue' }],
    coeur: '5e', niveau: 'aventure', moment: 1, siege: 0, code: 'ABC234', chezLui: true, semaineZero: false, niveaux: GUIDE.niveaux, aConfier: [], lien: null,
  };
  const gestes = (v: Partial<TableVue>) => zonesDeLaTable(etat, { ...vue, ...v })['table.gestes'].map((g) => [g.libelle, g.jeu]);

  it('un siège dont la partie ne passe pas se confie, lui seul, à l’ordinateur', () => {
    const confier = [t('ecran.table.confier', { nom: 'Anna' }), { table: 'confier', siege: 1 }];
    expect([gestes({ aConfier: [1] }).slice(-1), gestes({}).some(([, jeu]) => JSON.stringify(jeu) === JSON.stringify(confier[1]))]).toEqual([[confier], false]);
  });

  it('avant la partie, le niveau de l’hôte se dit à tous ; la semaine 0 s’offre à qui ne l’a pas jouée, et n’empêche pas de fonder', () => {
    const places: TableVue['places'] = [{ siege: 0, nom: 'Marc', faction: MORDHEIM, etat: 'pret' }, { siege: 1, nom: 'Anna', faction: SIGMAR, etat: 'apprend' }];
    const vues = (['factions', 'fondation'] as const).map((moment) => zonesDeLaTable(etat, { ...vue, places, moment, niveau: 'cite-maudite', semaineZero: true }));
    for (const v of vues) expect(v['table.titre'][0].elements[0]).toMatchObject({ texte: expect.stringContaining(t('ecran.table.niveau', { nom: 'Cité maudite' })) });
    expect(vues.map((v) => v['table.gestes'].map((g) => [g.id, g.refus === null]))).toEqual([
      [['factions', true], ['semaineZero', true], ['fonder', true]], [['retoucher', true], ['entrer', false]],
    ]);
  });

  it('le lien perdu de l’hôte se dit sous le titre, à la place de l’attente', () => {
    const sous = (v: Partial<TableVue>) => zonesDeLaTable(etat, { ...vue, siege: 1, ...v })['table.titre'][0].elements;
    expect(sous({})).toEqual([expect.objectContaining({ texte: t('ecran.table.attend', { noms: 'Anna' }), ton: 'neutre' })]);
    expect(sous({ lien: t('coop.invite.attente.hoteAbsent') })).toEqual([expect.objectContaining({ texte: t('coop.invite.attente.hoteAbsent'), ton: 'alerte' })]);
  });
});

describe('la partie en ligne de Malepierre (MyEdO/game#5325)', () => {
  tenirLesPages();

  it('l’hôte voit son code et qui le rejoint ; une faction prise se ferme de son nom, les règles se lisent chez l’hôte ; un joueur parti avant la fondation libère sa place, et la table n’attend plus que les siens', async () => {
    const { relais, marc, anna } = await aDeux();
    expect(marc.$('.comptes.code [role="img"]')!.getAttribute('aria-label')).toBe('ABC234');
    expect(marc.sieges().map((s) => s[0])).toEqual(['Marc', 'Anna', t('ecran.table.libre.code'), t('ecran.table.libre.code')]);
    expect(marc.geste(t('ecran.table.fonder')), 'sans faction, rien ne se fonde').toBeUndefined();
    await marc.presser(t('ecran.table.choisirMaFaction'));
    await marc.clic('[data-jeu*="4e"]');
    await marc.clic('[data-jeu*="decouverte"]');
    await marc.choisir(MORDHEIM);
    const fermes = anna.tous('.rang-des-ecus button:disabled');
    expect([fermes.map((b) => b.textContent), anna.tous('.rang-des-ecus button:enabled').length]).toEqual([[expect.stringContaining('Marc')], 7]);
    expect([...anna.page().querySelectorAll<HTMLButtonElement>('[data-primitive="choixDesRegles"] .plaque')].map((b) => [b.textContent, b.classList.contains('armee'), b.disabled])).toEqual([
      ['4e', true, true], ['5e', false, true], ['Découverte', true, true], ['Aventure', false, true], ['Cité maudite', false, true],
    ]);
    expect(marc.geste(t('ecran.table.fonder'))!.disabled, 'Anna choisit encore').toBe(true);
    await anna.choisir(SIGMAR);
    expect(marc.sieges().slice(0, 2)).toEqual([['Marc', nomDe(MORDHEIM), t('ecran.table.choisie')], ['Anna', nomDe(SIGMAR), t('ecran.table.choisie')]]);
    expect(marc.geste(t('ecran.table.fonder'))!.disabled).toBe(false);
    relais.couper(1);
    await livrer();
    expect(marc.geste(t('ecran.table.fonder'))!.disabled, 'Anna peut revenir').toBe(true);
    await livrer(GRACE_MS);
    expect(marc.sieges().map((s) => s[0]), 'la place d’Anna est libre').toEqual(['Marc', ...Array(3).fill(t('ecran.table.libre.code'))]);
    const carl = joueur(relais, 'Carl', 1);
    await carl.rejoindre();
    await carl.choisir(SIGMAR);
    expect([marc.sieges().slice(0, 2).map((s) => s[0]), marc.geste(t('ecran.table.fonder'))!.disabled]).toEqual([['Marc', 'Carl'], false]);
    await carl.clic('[data-geste="quitter"]');
    entreeDeLAccueil(carl.page(), 'jouer')!.click();
    expect([carl.tous('.rang-des-ecus button:enabled').length, carl.$('.table-en-ligne')], 'Carl joue seul comme avant').toEqual([8, null]);
  }, 120_000);

  it('la semaine 0 se joue seul, avant de fonder : la table le dit, l’hôte fonde sans attendre, et la bande reçue attend au retour, au niveau de l’hôte', async () => {
    const { marc, anna } = await aDeux();
    vecue.choisir('due');
    await marc.presser(t('ecran.table.choisirMaFaction'));
    await marc.clic('[data-jeu*="decouverte"]');
    await marc.choisir(MORDHEIM);
    await anna.choisir(SIGMAR);
    await anna.presser(t('ecran.niveau.semaineZero'));
    expect(anna.$('.gs-cite'), 'sa semaine 0 à l’écran').not.toBeNull();
    expect(marc.sieges()[1]).toEqual(['Anna', nomDe(SIGMAR), t('ecran.table.apprend')]);
    await marc.presser(t('ecran.table.fonder'));
    expect([anna.$('.table-en-ligne'), anna.$('[data-geste="commencer"]')], 'la bande reçue ne l’interrompt pas').toEqual([null, null]);
    await livrer(300);
    document.querySelector<HTMLElement>('.gs-guide:not([hidden]) [data-guide="passer"]')!.click();
    await livrer();
    expect(anna.geste(t('ecran.niveau.semaineZero')), 'passée, elle ne s’offre plus').toBeUndefined();
    await anna.presser(t('ecran.table.fonderLaMienne'));
    expect(anna.membres()).toEqual([]);
    await anna.fonder();
    await anna.clic('[data-geste="commencer"]:enabled');
    await marc.fonder();
    await marc.clic('[data-geste="commencer"]:enabled');
    await marc.presser(t('ecran.fondation.entrer'));
    expect([monde(), recue()].map((p) => p.etat().reglageDuTour!.lieutenants?.destin), 'Découverte chez l’hôte et chez elle').toEqual([1, 1]);
  }, 180_000);

  it('deux fondations en parallèle : Anna recharge au milieu de la sienne, puis la retouche ; la cité s’ouvre quand toutes sont prêtes, et aucun ne lit la bande de l’autre', async () => {
    const { relais, marc, anna } = await auxFondations();
    const fondee = await anna.fonder();
    relais.couper(1);
    await livrer();
    const membresDeMarc = await marc.fonder();
    expect([fondee.length, membresDeMarc.length]).toEqual([3, 3]);
    await marc.clic('[data-geste="commencer"]:enabled');
    expect(marc.sieges()[1][2]).toBe(t('ecran.table.absent'));
    anna.ouvrir();
    expect([anna.champ('rejoindre/code').value, anna.champ('rejoindre/nom').value]).toEqual(['ABC234', 'Anna']);
    await anna.rejoindre('resume');
    expect(anna.membres(), 'sa bande comme elle l’a laissée').toEqual(fondee);
    expect(marc.sieges()).toEqual([['Marc', nomDe(MORDHEIM), t('ecran.table.prete')], ['Anna', nomDe(SIGMAR), t('ecran.table.fonde')]]);
    expect(marc.geste(t('ecran.fondation.entrer'))!.disabled, 'Anna fonde encore').toBe(true);
    await anna.clic('[data-geste="titre"]');
    await anna.presser(t('ecran.table.fonderLaMienne'));
    await anna.clic('[data-geste="commencer"]:enabled');
    expect([marc.sieges(), anna.sieges()].map((s) => s.map((x) => x[2]))).toEqual([[t('ecran.table.prete'), t('ecran.table.prete')], [t('ecran.table.prete'), t('ecran.table.prete')]]);
    await anna.presser(t('ecran.table.retoucher'));
    expect(marc.geste(t('ecran.fondation.entrer'))!.disabled, 'Anna retouche').toBe(true);
    expect(anna.membres()).toEqual(fondee);
    await anna.clic('[data-id^="engager/"]:enabled');
    const membresDAnna = anna.membres();
    await anna.clic('[data-geste="commencer"]:enabled');
    await marc.presser(t('ecran.table.retoucher'));
    await marc.clic('[data-geste="commencer"]:enabled');
    await marc.presser(t('ecran.fondation.entrer'));
    expect([membresDAnna.length, anna.$(AUX_ORDRES) !== null]).toEqual([4, true]);
    for (const nom of membresDAnna) expect(marc.dit(), `Marc lit ${nom}`).not.toContain(nom);
    for (const nom of membresDeMarc) expect([anna.dit().includes(nom), recusAJouer(relais, 1).some((texte) => texte.includes(nom))], `Anna lit ${nom}`).toEqual([false, false]);
    await anna.clic('[data-observer]:enabled');
    await anna.clic('[data-geste="quitter"]');
    expect(entreeDeLAccueil(anna.page(), 'jouer'), 'l’écran titre').not.toBeNull();
  }, 180_000);

  it('chacun joue sa semaine ; elle se joue quand tous ont ordonné, et la suivante s’ouvre pour tous ; un autre soir, Anna rouvre la campagne en hôte, Marc absent, puis revenu, puis remplacé', async () => {
    const { relais, marc, anna, membresDAnna, membresDeMarc } = await enCite();
    await anna.ordonner();
    expect(anna.titre()).toBe(t('ecran.table.semaine', { n: 1 }));
    expect(anna.sieges()).toEqual([['Marc', nomDe(MORDHEIM), t('ecran.table.joue')], ['Anna', nomDe(SIGMAR), t('ecran.table.ordres')]]);
    await anna.presser(t('ecran.table.voirLaCarte'));
    expect([anna.$('.gs-cite') !== null, anna.tous('.gs-cite .gs-ligne').length], 'la cité, à regarder seulement').toEqual([true, 0]);
    await anna.clic('[data-observer]:enabled');
    await anna.presser(t('ecran.table.voirMaBande'));
    await anna.clic('[data-observer]:enabled');
    await marc.ordonner();
    await marc.mener();
    await anna.mener();
    expect([marc, anna].map((j) => j.$(AUX_ORDRES) !== null), 'la semaine 2 chez chacun').toEqual([true, true]);
    await marc.ordonner();
    expect(marc.titre()).toBe(t('ecran.table.semaine', { n: 2 }));
    for (const nom of membresDAnna) expect(marc.dit(), `Marc lit ${nom}`).not.toContain(nom);
    for (const nom of membresDeMarc) expect(recusAJouer(relais, 1).some((texte) => texte.includes(nom)), `Anna reçoit ${nom}`).toBe(false);
    for (const nom of membresDeMarc) expect(anna.dit(), `Anna lit ${nom}`).not.toContain(nom);
    fermerLesPages();

    const autreSoir = relaisFactice(lire);
    const elle = joueur(autreSoir, 'Anna', 0, anna.solo), lui = joueur(autreSoir, 'Marc', 1, marc.solo);
    for (const [j, noms] of [[elle, ['Anna', 'Marc']], [lui, ['Marc', 'Anna']]] as const) {
      expect(j.dit()).toContain(t('ecran.table.reprise', { noms: noms.join(' et '), n: 2 }));
    }
    await elle.repondre('reprendre');
    await elle.heberger();
    expect(elle.sieges().slice(0, 2)).toEqual([['Anna', nomDe(SIGMAR), t('ecran.table.joue')], ['Marc', nomDe(MORDHEIM), t('ecran.table.absent')]]);
    for (const nom of [...membresDAnna, ...membresDeMarc]) expect(elle.table(), `la table dit ${nom}`).not.toContain(nom);
    for (const nom of membresDeMarc) expect(elle.dit(), `Anna lit ${nom}`).not.toContain(nom);
    await elle.presser(t('ecran.table.jouerMaSemaine'));
    await elle.ordonner();
    expect(elle.titre(), 'la semaine attend Marc').toBe(t('ecran.table.semaine', { n: 2 }));
    await elle.presser(t('ecran.table.confier', { nom: 'Marc' }));
    await elle.mener();
    expect(elle.$(AUX_ORDRES), 'la semaine se joue sans Marc').not.toBeNull();

    await lui.repondre('salon');
    await lui.rejoindre();
    await lui.choisir(MORDHEIM);
    await lui.mener();
    expect(lui.$(AUX_ORDRES), 'Marc retrouve sa bande').not.toBeNull();
    expect(membresDeMarc.some((nom) => lui.dit().includes(nom.split(' ')[0]!)), 'ses portraits').toBe(true);
    await elle.ordonner();
    expect(elle.titre()).toBe(t('ecran.table.semaine', { n: 3 }));
    await lui.ordonner();
    await elle.mener();
    await lui.mener();
    expect([elle, lui].map((j) => j.$(AUX_ORDRES) !== null), 'la semaine 4 chez chacun').toEqual([true, true]);
    for (const nom of membresDeMarc) expect(elle.dit(), `Anna lit ${nom}`).not.toContain(nom);

    autreSoir.couper(1);
    await livrer();
    await elle.clic('[data-observer]:enabled');
    await elle.presser(t('ecran.table.confier', { nom: 'Marc' }));
    expect(elle.dit()).toContain(t('coop.table.siegeQuitte', { nom: 'Marc' }));
    const carl = joueur(autreSoir, 'Carl', 2);
    await carl.rejoindre();
    expect(carl.$('.rang-des-ecus'), 'Carl choisit').not.toBeNull();
    await carl.clic(`.rang-des-ecus [data-id="faction/${ESHIN}"]`);
    await carl.clic(`.fonder [data-id="choisir/${ESHIN}"]:enabled`);
    expect(carl.dit()).toContain(t('ecran.table.factionSansJoueur', { factions: nomDe(MORDHEIM) }));
    await carl.choisir(MORDHEIM);
    await carl.mener();
    expect(carl.$(AUX_ORDRES), 'Carl joue la bande de Marc').not.toBeNull();
  }, 300_000);

  it('chaque partie que le joueur ferme, en ligne ou seul, rend les écoutes qu’elle a prises à la fenêtre et au document', async () => {
    const j = joueur(relaisFactice(lire), 'Marc', 0);
    const auTitre = async () => {
      const quitter = '[data-jeu=\'{"salon":false}\'], [data-geste="titre"], [data-observer]:enabled, .pause [data-jeu=\'{"quitter":true}\']';
      if (!j.$(quitter)) await j.clic('.grande-scene [data-geste="menu"]');
      await j.clic(quitter);
      return ecoutes();
    };
    const avant = await auTitre();
    entreeDeLAccueil(j.page(), 'jouer')!.click();
    await j.clic(`.rang-des-ecus [data-id="faction/${MORDHEIM}"]`);
    await j.clic(`.fonder [data-id="choisir/${MORDHEIM}"]:enabled`);
    await j.clic('[data-geste="jouer-au-niveau"]');
    await j.fonder();
    await j.clic('[data-geste="commencer"]:enabled');
    expect([ecoutes().length > avant.length, await auTitre()], 'une partie ouverte en prend').toEqual([true, avant]);
    for (const entree of ['continuer', 'salon', 'continuer', 'salon', 'continuer'] as const) {
      entreeDeLAccueil(j.page(), entree)!.click();
      expect([entree, await auTitre()]).toEqual([entree, avant]);
    }
  }, 120_000);
});
