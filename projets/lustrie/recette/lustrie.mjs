// Une expédition par les commandes du jeu publié. MyEdO/game#6497, #5236
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { CAPTURES, choisirSurLaCarte, entrer, joueAuPilote, page, polices, recette } from './commun.mjs';

/** Les gestes au plus d'un `avancer` : un trajet de jungle à quatre blessés, où chaque dé se lance, en ouvre près de deux
 *  cents. */
const GESTES_AU_PLUS = 400;

const graines = await joueAuPilote('graines');
await recette('lustrie', async (navigateur) => {
  const p = await page(navigateur, [1280, 800], {}, '[data-graine]');
  p.setDefaultTimeout(30000);
  const clic = (s) => p.locator(s + ':visible').first().click();
  const vue = () => p.locator('body').innerText();
  const capture = async (nom) => {
    await polices(p);
    await p.screenshot({ path: join(CAPTURES, 'lustrie-' + nom + '.jpg'), quality: 92, fullPage: true });
    assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), nom);
  };
  const commande = (id) => clic(`[data-commande^="${id}"]:enabled`);
  const vues = new Set();
  const avancer = async (jusqua = '[data-commande]:visible') => {
    for (let i = 0; i < GESTES_AU_PLUS; i++) {
      const ici = async (s) => await p.locator(s).count() > 0;
      const nom = await ici('.gs-arrivee') ? 'arrivee' : await ici('.gs-route [data-id="fenetreFermer@recitDeVoyage"]') ? 'recit' : await ici('.gs-nuit') ? 'nuit'
        : !await ici('.gs-route .gs-frise') ? '' : await ici('.gs-navire') ? 'mer' : await ici('.gs-fenetre.au-jet') ? 'terre' : 'terre-seule';
      if (nom && !vues.has(nom)) {
        if (nom === 'terre' || nom === 'nuit' || nom === 'arrivee') {
          assert.equal(await p.locator('svg.figurine').count(), 0, nom);
        }
        await capture(nom);
        if (nom === 'terre') {
          await p.setViewportSize({ width: 390, height: 844 });
          await capture('terre-mobile');
          assert.ok(await p.locator('.gs-fenetre .gs-appel').isVisible());
          await p.setViewportSize({ width: 1280, height: 800 });
        }
        vues.add(nom);
      }
      const alertes = await p.locator('[role=alert]:visible').allTextContents();
      assert.deepEqual(alertes, []);
      if (await p.locator(jusqua).count()) return;
      // L'appel de l'écran d'abord, ou la ligne qu'il tient prête ; sinon une réponse à sa fenêtre. L'étape du comptoir tient ses gestes à ses zones.
      const libre = ':visible:enabled:not([aria-pressed=true], [data-id^="fiche/"], .cadence *)';
      const gestes = p.locator('.vue :is([data-zone="fenetre.gestes"], [data-place$="/geste"], [data-zone="groupe.heros"]) [data-jeu]' + libre);
      const arme = p.locator('.vue :is(.gs-appel, .gs-fenetre:not(:has(.gs-appel)) .gs-ligne.tenu)[data-jeu]:visible:not([data-jeu*="partirEnVoyage"], [data-jeu*="ouvrirLeMedecin"])').or(gestes.and(p.locator('.armee')));
      const reponses = p.locator('.vue :is(:is(.gs-fenetre, .gs-a-deux) :is(.gs-ligne, .gs-outil, .gs-puces > button), [data-zone="fenetre.reglages"] *, #jet *)[data-jeu]' + libre);
      const sortie = p.locator('.vue .gs-du-trajet .gs-outil[data-id^="fenetreFermer"]:visible');
      // La page se redessine après le geste : le suivant s'attend.
      await arme.or(reponses).or(gestes).or(sortie).first().waitFor().catch(async () => assert.fail((await vue()).slice(0, 380)));
      const suivant = await arme.count() ? arme : await gestes.count() ? gestes : await reponses.count() ? reponses : sortie;
      await suivant.first().click();
    }
    assert.fail(await vue());
  };
  const partir = async (lieu) => {
    await choisirSurLaCarte(p, lieu);
    await commande('depart/');
  };
  const entrerAuxPyramides = async () => {
    await partir('pyramides-des-lianes');
    await avancer();
    await commande('entrerAuSite');
    await avancer();
  };
  const pillerEtPartir = async () => {
    await commande('fouille/');
    await avancer();
    await commande('quitterLeSite');
    await avancer();
    await partir('swamp-town');
  };
  const activites = '[data-service="activites"]:visible';
  const fonder = async (graine) => {
    await p.locator('[data-graine]').fill(String(graine));
    await clic('[data-colonie=fonder]');
  };
  const recommencer = async (graine) => {
    await clic('[data-geste="menu"]');
    await clic('.gs-pause [data-jeu*="quitter"]');
    await clic('.gs-au-menu [data-id="jouer"]');
    await fonder(graine);
    await avancer(activites);
  };
  const travailler = async (rang, nom, batiment) => {
    await p.locator('.habitant[data-membre-du-lieu]').nth(rang).click();
    await clic('[data-service=activites]');
    await p.locator('[data-id^="activite/"]:visible').filter({ hasText: nom }).click();
    if (batiment) await p.locator('[data-id^="batiment/"]:visible').filter({ hasText: batiment }).click();
    await clic('[data-id=pratiquer]:enabled');
    await avancer(activites);
  };
  const objectif = () => p.locator('.navigation-colonie .de-titre .sous-titre, .interlude .services .glose strong').first().textContent();
  await fonder(graines.expedition);
  await avancer('.interlude');
  await capture('semaine');
  await avancer();
  await capture('comptoir');
  await clic('[data-geste="menu"]');
  await capture('pause');
  await p.keyboard.press('Escape');
  await clic('[data-colonie=carte]');
  assert.ok(await p.locator('.carte-de-la-partie + .gestes [data-jeu]:visible').count(), 'la carte s’ouvre sur le plan où se tient la compagnie, avec sa sortie');
  await capture('carte');
  await clic('.carte-de-la-partie + .gestes [data-jeu]');
  assert.ok(await p.locator('.carte-de-la-partie .lieux [data-jeu]').count(), 'la carte du monde montre le symbole d’un plan');
  await capture('carte-du-monde');
  await entrerAuxPyramides();
  const actions = '[data-commande^="fouille/"]:visible';
  const fouilles = await p.locator(actions).allTextContents();
  assert.ok(fouilles.length);
  await p.reload();
  await entrer(p);
  await p.locator(actions).first().waitFor({ timeout: 30000 });
  assert.deepEqual(await p.locator(actions).allTextContents(), fouilles);
  await p.setViewportSize({ width: 390, height: 844 });
  await capture('site-mobile');
  await p.setViewportSize({ width: 1280, height: 800 });
  await pillerEtPartir();
  await avancer();
  await commande('ouvrirLeMarche');
  await avancer('text=Quitter la halle');
  await capture('marche');
  await avancer();
  await partir('colonie-de-lustrie');
  await avancer('.interlude');
  await capture('retour');
  // L’interlude occupe tout l’écran. Revenir au comptoir avant d’ouvrir son menu.
  await avancer();
  for (const nom of ['terre', 'nuit', 'arrivee']) assert.ok(vues.has(nom), nom);

  await recommencer(graines.arret);
  await avancer();
  await entrerAuxPyramides();
  await pillerEtPartir();
  await avancer();
  assert.ok(vues.has('recit'), 'une compagnie arrêtée en route lit le récit de son voyage');

  // #6509. Depuis la fondation, sans modifier la sauvegarde, les ressources ou le résultat des dés.
  await p.setViewportSize({ width: 1280, height: 800 });
  await recommencer(graines.victoire);
  await travailler(0, 'Déforestation');
  await travailler(1, 'Courtiser un mécène');
  await avancer();
  await partir('swamp-town');
  await avancer();
  await partir('colonie-de-lustrie');
  await avancer(activites);
  await travailler(2, 'Déforestation');
  await travailler(0, /^Construction$/, 'Fortification');
  assert.doesNotMatch(await objectif(), /Victoire/);
  await travailler(1, /^Construction$/, 'Lieu de divertissement');
  const victoire = 'Victoire · Colonie établie';
  assert.equal(await objectif(), victoire);
  await avancer();
  await capture('victoire');
  await p.reload();
  await entrer(p);
  await p.locator('.tableau-colonie [data-colonie=carte]').first().waitFor();
  assert.equal(await objectif(), victoire);
  assert.match(await vue(), /Taille\s+2\s+Richesse\s+2/i);
  await partir('swamp-town');
  await avancer();
  assert.equal(await objectif(), 'Faire commerce');

  // Lustria 87 l.15. La ruine menace dès le tirage, mais la compagnie peut partir avant la destruction.
  await recommencer(graines.ruine);
  const menace = p.locator('.interlude .services .glose').filter({ hasText: 'La colonie sera détruite au prochain interlude' });
  assert.ok(await menace.isVisible());
  assert.ok(await menace.evaluate((e) => {
    const { x, y, width, height } = e.getBoundingClientRect();
    return e.contains(document.elementFromPoint(x + width / 2, y + height / 2));
  }));
  await avancer();
  await partir('swamp-town');
  await avancer();
  await partir('colonie-de-lustrie');
  const nouvelle = '.tableau-colonie [data-colonie="nouvelle"]';
  await avancer(nouvelle + ':visible');
  const defaite = 'Défaite · La colonie est détruite';
  assert.equal(await objectif(), defaite);
  await capture('ruine');
  await p.reload();
  await entrer(p);
  await p.locator(nouvelle).waitFor();
  assert.equal(await objectif(), defaite);
  assert.equal(await p.locator('[data-commande]').count(), 0);
  await clic(nouvelle);
  await p.locator('[data-graine]').waitFor();
});
