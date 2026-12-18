// Une partie de bout en bout : bâtir, équiper, progresser, approvisionner, loger et renvoyer au relais, partir,
// franchir les salles en utilisant les sacs, rentrer. Chaque geste doit être visible, cliquable, et son effet constaté.
// Usage : node projets/roguelite/recette/partie.mjs <dossier-des-captures> <partie-fixe.json>
import {
  passer, CAPTURES,
  enSous,
  erreurs,
  fenetreDuCombat,
  geste,
  GESTE_DU_RECIT,
  jouerLeCombat,
  lancer,
  page,
  polices,
  poserLaBourse,
  recharger,
  sauvegarde,
  surLaPartieFixe,
  contenu,
  membres,
  poserLesNiveaux,
  poserLesTrophees,
} from './commun.mjs';

/** Le refus du noyau d'un acte de soin de 20 CO que les bourses de la compagnie ne couvrent pas (`bourse.montantRefuse`). */
const TROP_CHER = 'Pas assez d’argent : il faut 20 CO.';
/** Les établissements d'une partie neuve (`nouvellePartie`) : la partie bâtit depuis le premier palier. */
const SANS_ETABLISSEMENT = (e) => poserLesNiveaux(e, { relais: 0, hospice: 0, salle: 0, forge: 0, cartographe: 0 });

(async () => {
  const b = await lancer();
  const echecs = [];
  const constater = (ok, quoi) => { if (!ok) echecs.push(quoi); console.log(`${ok ? '✓' : '✗'} ${quoi}`); };
  // En expédition, sur une partie neuve : la Chronique s'ouvre sur la salle, sans le rail du hameau, et se ferme
  // (croix, Échap) en rendant la salle.
  const q = await page(b, [1366, 768], surLaPartieFixe(SANS_ETABLISSEMENT));
  await geste(q, 'ouvrir-depart'); await q.click('[data-a="preparer"]'); await q.click('[data-a="partir"]');
  for (const fermer of [() => q.click('[data-a="fermer-panneau"]'), () => q.keyboard.press('Escape')]) {
    await q.click('[data-a="chronique"]');
    const ouverte = await q.isVisible('.chronique');
    constater(ouverte && !(await q.$('.rail-etablissements')), 'la Chronique s’ouvre en expédition, sans le rail du hameau');
    if (!ouverte) break;
    await q.screenshot({ path: `${CAPTURES}/partie-chronique-expedition.png` });
    await fermer();
    constater(await q.isVisible('[data-a="avancer"]') && !(await q.$('.chronique')), 'la Chronique fermée rend la salle');
  }
  // À la cache piégée, un héros qui sait tenter Piégeage et Crochetage choisit sa Compétence après son nom : une carte
  // par voie à sa visée, la plus forte présélectionnée ; la voie choisie est celle que le Test joue. EDOC 08 l.27 ; LDB 12 l.195
  const v = await recharger(q, (e) => {
    const x = contenu(e).expedition;
    x.salles[x.index] = { type: 'tresor', ennemis: [], faite: false, ouverte: true };
    const h = e.data.party[0];
    const lesDeuxVoies = [{ id: 'piegeage', characteristic: 'dexterite', advances: 20 }, { id: 'crochetage', characteristic: 'dexterite', advances: 5 }];
    h.skills = [...h.skills.filter((c) => !lesDeuxVoies.some((v) => v.id === c.id)), ...lesDeuxVoies];
  }, '.carton [data-a="action"][data-k="desarmer"]');
  const lePolyvalent = (await sauvegarde(v)).data.party[0].id;
  await v.click('.carton [data-a="action"][data-k="desarmer"]');
  await v.click(`.socle-compagnie .carte[data-a="tenter"][data-id="${lePolyvalent}"]`);
  const voies = await v.$$eval('.socle-compagnie .carte[data-a="voie"]', (e) => e.map((x) => [x.dataset.k, x.getAttribute('aria-pressed'), x.querySelector('.ligne-etat.visee')?.textContent ?? '']));
  constater(voies.length === 2 && voies[0][1] === 'true' && voies[1][1] === 'false' && /^Piégeage \d+ · \d+\s%$/.test(voies[0][2]) && /^Crochetage \d+ · \d+\s%$/.test(voies[1][2]),
    `la cache : qui sait tenter les deux voies choisit sa Compétence, la plus forte présélectionnée (${voies.map((x) => x.join(' ')).join(' ; ')})`);
  await polices(v); await v.mouse.move(0, 0);
  await v.screenshot({ path: `${CAPTURES}/partie-voie.png` });
  await v.click('.socle-compagnie .carte[data-a="voie"][data-k="1"]');
  constater((await v.textContent('.carton .recit')).includes('Test de Crochetage'), 'la cache : le Test se joue sur la voie choisie, Crochetage');
  await v.context().close();
  let p = await page(b, [1366, 768], surLaPartieFixe((e) => {
    SANS_ETABLISSEMENT(e);
    poserLesTrophees(e, 4);
    // Le pas, puis le plan suivi en partie, laissent au héros servi de quoi prendre une Compétence à la fiche.
    for (const h of membres(e)) h.xp = 630;
    membres(e)[3].wounds.current = 2;
  }));
  const or = async () => enSous(await p.textContent('.ressources .etiquette'));
  // Au socle qui demande qui tente : chaque carte ouverte dit sa Compétence, sa cible et ses chances, une seule marque au moins les meilleures.
  const chancesAuSocle = async () => ({
    ouvertes: await p.$$eval('.socle-compagnie .carte:not([disabled])', (e) => e.map((x) => x.querySelector('.ligne-etat.visee')?.textContent ?? '')),
    meilleures: await p.$$eval('.socle-compagnie .carte:not([disabled]) .ligne-etat.visee.meilleure', (e) => e.length),
  });
  const lesChancesSeDisent = (s) => s.ouvertes.length > 0 && s.ouvertes.every((t) => /\d+ · \d+\s%$/.test(t)) && s.meilleures > 0;

  // L'hospice au palier 1, un héros aux déchirures à soigner : le refus se dit avant le clic ; au clic, le refus comme le
  // soin joué se lisent en toast par-dessus le panneau.
  const plaies = (e, or) => {
    poserLaBourse(e, or); poserLesNiveaux(e, { hospice: 1 });
    membres(e)[0].traumas = [
      { uid: 't1', label: 'Déchirure musculaire (Mineure)', traumaId: 'dechirure-autre-mineure', location: 'brasG', kind: 'dechirure', severity: 'mineur', recoveryDays: 23, recoveryTotal: 25 },
      { uid: 't2', label: 'Fracture (Mineure)', traumaId: 'fracture-jambe-mineure', location: 'jambeD', kind: 'fracture', severity: 'mineur', recoveryDays: 37, recoveryTotal: 40 },
    ];
  };
  for (const bourse of [6, 20]) {
    const h = await page(b, [1829, 1029], surLaPartieFixe((e) => plaies(e, bourse)));
    await geste(h, 'batiment', 'hospice'); await geste(h, 'client', membres(await sauvegarde(h))[0].id);
    const panser = '[data-a="hospice"][data-k="traumatisme"]';
    if (bourse === 6) {
      const ferme = await h.$eval(panser, (x) => [x.disabled, x.dataset.bulle, x.textContent.trim()]);
      constater(ferme[0] && ferme[1] === TROP_CHER && ferme[2].includes('20 CO'), `trop peu d’or : « Soigner » porte son prix, fermé sur le refus du noyau (${ferme.join(' | ')})`);
      await h.screenshot({ path: `${CAPTURES}/hospice-sans-or.png` });
      await h.$eval(panser, (x) => { x.disabled = false; });
    }
    await h.click(panser);
    const dit = await h.evaluate(() => {
      const t = document.getElementById('toast'); const r = t.getBoundingClientRect();
      const dessus = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !t.hidden && !!dessus && t.contains(dessus) && !!document.querySelector('.page-service') ? t.textContent : null;
    });
    const attendu = bourse === 6 ? TROP_CHER : contenu(await sauvegarde(h)).journal[0];
    constater(dit === attendu, `${bourse === 6 ? 'le refus' : 'le soin joué'} se lit en toast par-dessus le panneau (${dit})`);
    await h.context().close();
  }

  await geste(p, 'batiment', 'forge');
  const avant = await or();
  await p.click('.tete-service [data-a="ameliorer"]');
  constater((await or()) < avant, 'la forge s’agrandit et coûte de l’or');
  constater((await p.textContent('.article [data-a="arme"]')).includes('CO'), 'chaque offre de la forge porte son prix dans son geste');
  await p.click('.emplacement[data-k="armure"]'); await p.click('[data-a="armure"][data-k="armure-moyenne"]');
  await p.click('.emplacement[data-k="main"]'); await p.click('[data-a="arme"][data-k="pique-d-armes"]');
  await p.click('.emplacement[data-k="tir"]'); await p.click('[data-a="arme"][data-k="arbalete"]');
  const porte = await p.$$eval('.emplacement .nom-objet', (e) => e.map((x) => x.textContent));
  constater(porte.includes('Pique d\'armes') && porte.includes('Armure légère, Armure moyenne'), `la forge équipe le héros servi, l’armure moyenne Flexible sous sa légère (${porte.join(' · ')})`); // CRB 087 l.26, l.93-94
  const pa = await p.textContent('.emplacement[data-k="armure"] .resume');
  constater(/Tête 4 · Bras 4 · Corps 4 · Jambes 4/.test(pa), `la légère et la moyenne portent 1 + 3 PA sur chaque Localisation (${pa})`); // CRB 087 l.93-94
  constater(porte.includes('Pique d\'armes') && porte.includes('Arbalète'), 'l’arme à distance a son emplacement : l’arme de mêlée reste en main');

  await geste(p, 'fermer-panneau'); await geste(p, 'batiment', 'salle'); await p.click('.tete-service [data-a="ameliorer"]');
  const pxDe = async () => Number(await p.textContent('.bourse-px .chiffres'));
  const px = await pxDe();
  await p.click('.page-service .carac.marquee [data-a="pas"]');
  constater((await pxDe()) < px, 'la salle d’armes augmente une Caractéristique d’un pas de +5 contre des PX');
  await geste(p, 'fermer-panneau'); await p.click('.socle-compagnie .carte');
  const pxDeLaFiche = await pxDe();
  await p.click('.progression .ligne-de-liste [data-a="pas"]:not(:disabled)');
  constater((await pxDe()) < pxDeLaFiche, 'la fiche augmente une Compétence contre des PX, en deux clics depuis le hameau');
  await p.click('.scene-fixe > .croix button'); await geste(p, 'batiment', 'salle');
  // « Suivre le plan » : un clic dépense des PX et coche des cases de carrière (CRB 048 l.45).
  const cases = () => p.$$eval('.page-service .exige', (e) => parseInt(e.find((x) => x.textContent.includes('Cases de carrière'))?.querySelector('.cpt')?.textContent ?? 'NaN', 10));
  const [pxAvantPlan, casesAvantPlan] = [await pxDe(), await cases()];
  await p.click('.page-service [data-a="plan"]');
  constater((await pxDe()) < pxAvantPlan && (await cases()) > casesAvantPlan, `« Suivre le plan » dépense des PX et coche des cases de carrière (${await p.textContent('#toast')})`);
  await geste(p, 'fermer-panneau');

  const blesse = membres(await sauvegarde(p))[3].id;
  const orAvantRelais = await or();
  await geste(p, 'batiment', 'relais'); await geste(p, 'client', blesse);
  const chambre = await p.textContent('.page-service .carte-service.soin');
  constater((await or()) === orAvantRelais && chambre.includes('Chambre piètre')
    && chambre.includes('Les personnes restées au hameau sont nourries et logées gratuitement.')
    && !(await p.$('[data-a="chambre"]')), 'le relais nourrit et loge automatiquement, sans débiter la bourse');
  const orAvantRenvoi = await or();
  await p.click(`[data-a="congedier"][data-id="${blesse}"]`); await p.click(`[data-a="congedier-ok"][data-id="${blesse}"]`);
  constater((await or()) === orAvantRenvoi && !(await p.$(`.socle-compagnie [data-id="${blesse}"]`)), 'le relais renvoie le héros, confirmé, sans rien rapporter');
  await geste(p, 'fermer-panneau'); await geste(p, 'batiment', 'hospice'); await p.click('.tete-service [data-a="ameliorer"]');
  const orAvantRemede = await or();
  await p.click('.remedes [data-a="provision"]');
  constater((await or()) < orAvantRemede, 'l’hospice vend une potion au héros servi');
  await geste(p, 'fermer-panneau');
  await geste(p, 'ouvrir-depart'); await p.click('[data-a="preparer"]');
  constater((await p.$$eval('.emporte .case-objet', (e) => e.length)) > 0, 'le héros part avec la potion achetée à l’hospice');
  // Au départ, un héros emmené au sac vide achète une provision dans sa colonne (vivres ou remède) : son sac la montre,
  // la bourse baisse du prix, le départ reste ouvert.
  const auSacVide = await p.$$eval('.emporte:not(.libre)', (cs) => cs.find((c) => !c.querySelector('.case-objet'))?.querySelector('[data-a="provision"]:not([disabled])')?.dataset.id ?? null);
  constater(!!auSacVide, 'la colonne d’un héros emmené au sac vide offre ses provisions');
  if (auSacVide) {
    const provision = `.emporte [data-a="provision"][data-id="${auSacVide}"]`;
    const prix = enSous(await p.textContent(`${provision} > em.chiffres`));
    const orAvantProvision = await or();
    await p.click(provision);
    const sac = await p.$eval(provision, (x) => x.closest('.emporte').querySelectorAll('.cases-sac .case-objet').length);
    constater(sac === 1 && (await or()) === orAvantProvision - prix && await p.isVisible('[data-a="partir"]'), `le héros emmené achète une provision au départ : son sac la montre, la bourse baisse de ${prix} sc (${orAvantProvision} → ${await or()} sc)`);
    await polices(p);
    const deborde = await p.$eval('.corps-service', (c) => c.scrollHeight > c.clientHeight + 1 || c.scrollWidth > c.clientWidth + 1);
    constater(!deborde, 'les colonnes du départ tiennent sans ascenseur');
  }
  // Au départ, chaque colonne place son héros et lui donne sa consigne : l'un et l'autre s'arment et se sauvegardent.
  const place = await p.$eval('.emporte [data-a="rang"][data-k="derriere"]:not(.armee)', (x) => x.dataset.id);
  await p.click(`[data-a="rang"][data-id="${place}"][data-k="derriere"]`);
  await p.click(`[data-a="consigne"][data-id="${place}"][data-k="soldats"]`);
  const lu = membres(await sauvegarde(p)).find((h) => h.id === place);
  constater(contenu(await sauvegarde(p)).heros[place].rang === 'derriere' && lu.aiDoctrine === 'soldats' && await p.$(`[data-a="consigne"][data-id="${place}"][data-k="soldats"].armee`),
    'le départ place un héros derrière et lui donne « Tenir la ligne » : la plaque s’arme, la sauvegarde garde son rang et sa doctrine');
  await polices(p);
  const partirVisible = await p.$eval('[data-a="partir"]', (el) => { const r = el.getBoundingClientRect(); const f = el.closest('.fond').getBoundingClientRect(); return r.bottom <= f.bottom && r.top >= f.top; });
  constater(partirVisible, '« Partir » est visible au pied de son cadre');
  await p.click('[data-a="partir"]');
  constater(await p.isVisible('[data-a="avancer"]'), 'l’expédition commence');
  // Un camp, une rencontre et un autel profané après la première salle, et un blessé à soigner après le premier combat.
  p = await recharger(p, (e) => {
    contenu(e).expedition.salles.splice(1, 0, { type: 'camp', ennemis: [], faite: false }, { type: 'rencontre', ennemis: [], faite: false }, { type: 'autel', ennemis: [], faite: false });
    const blesse = membres(e).find((h) => h.career === 'soldat-5e');
    blesse.wounds.current = 2;
  }, '[data-a="avancer"]');

  let salles = 0;
  let aVuUnCarton = false;
  let soigne = false;
  let revu = false;
  for (let n = 0; n < 8; n++) {
    if (!(await p.$('[data-a="avancer"]:not([disabled])'))) break;
    // Entre deux salles, après le premier combat : la Guérison d'un soigneur se choisit au sac, son blessé au socle.
    if (salles && !soigne && await p.$('.sacs [data-a="soigneur"]:not([disabled])')) {
      await p.click('.sacs [data-a="soigneur"]:not([disabled])');
      const consigne = await p.textContent('.socle-compagnie').catch(() => '');
      constater(consigne.includes('Qui est soigné'), 'la Guérison entre deux salles demande qui est soigné');
      await p.click('.socle-compagnie .carte:not([disabled])');
      constater((await p.textContent('.carton').catch(() => '')).includes('Les soins de la route'), 'le soin de la route se raconte au carton');
      console.log('  soin :', (await p.$$eval('.carton .recit p', (e) => e.map((x) => x.textContent))).join(' / ').slice(0, 160));
      await p.click('.carton [data-a="fermer"]');
      soigne = true;
    }
    const engages = (await sauvegarde(p)).data.party.filter((h) => !h.dead);
    await p.click('[data-a="avancer"]');
    if (await p.isVisible('#combat')) {
      // Chaque fiche figure dans l'ordre du round. Les adversaires hors de vue n'y figurent pas.
      const ordre = p.locator('#combat .chrome-du-combat #ordre');
      const heros = ordre.locator('[data-entite][data-id^="ordre/"]:has(.portrait.heros)');
      for (let f; !(await heros.count()) && (f = await fenetreDuCombat(p)); await p.waitForTimeout(100)) await f.click();
      await heros.first().waitFor();
      const fiches = await heros.evaluateAll((rangs) => rangs.map((r) => ({
        id: r.dataset.id.slice('ordre/'.length), nom: r.querySelector('.qui > :first-child')?.innerText.trim(),
        visible: ['.portrait', '.qui > :first-child', '.jauge'].every((s) => r.querySelector(s)?.checkVisibility()),
      })));
      const montres = await ordre.isVisible() && fiches.length === engages.length && engages.every((h) =>
        fiches.some((f) => f.id === h.id && f.nom === h.label && f.visible));
      constater(montres, `l’ordre du round montre le portrait, le nom et la jauge de Blessures de chaque héros engagé${montres ? '' : ` → ${JSON.stringify({ fiches, engages: engages.map((h) => [h.id, h.label]) })}`}`);
      constater(await jouerLeCombat(p), 'le combat joué jusqu’à son issue rend la main à la page');
      constater(await p.isVisible('.carton [data-a="fermer"]'), 'la salle soldée se raconte au carton');
      if (!revu) {
        revu = true;
        await p.click('.carton [data-a="revoir"]');
        constater(await p.isVisible('#combat') && !(await p.$('#combat .main')), '« Revoir le combat » rouvre l’écran du combat en source figée');
        await p.waitForTimeout(400); await passer(p); await p.click(GESTE_DU_RECIT);
        constater(await p.isVisible('.carton [data-a="fermer"]'), 'revoir le combat rend le carton');
      }
    }
    salles++;
    if (await p.$('.carton [data-a="action"]')) {
      const salle = await p.textContent('.carton .ruban');
      await polices(p);
      const debords = await p.$eval('.carton [data-place="texte"]', (t) => {
        const r = t.getBoundingClientRect();
        return [t, ...t.querySelectorAll('*')].filter((el) => el.scrollWidth > el.clientWidth + 2 || el.scrollHeight > el.clientHeight + 2).filter((el) => getComputedStyle(el).overflow !== 'visible')
          .concat([...t.querySelectorAll('[data-a="action"]')].filter((a) => { const b = a.getBoundingClientRect(); return b.left < r.left - 1 || b.right > r.right + 1 || b.bottom > r.bottom + 1; }))
          .map((el) => el.dataset.k ?? el.className);
      });
      constater(!debords.length, `${salle} : les choix tiennent dans le carton${debords.length ? ` (débordent : ${debords.join(', ')})` : ''}`);
      // La cache se fouille, la rencontre s'intimide, l'autel se pille, le camp se lève par le repos.
      const k = await p.$('.carton [data-a="action"][data-k="fouiller"]') ? 'fouiller' : await p.$('.carton [data-a="action"][data-k="intimider"]') ? 'intimider'
        : await p.$('.carton [data-a="action"][data-k="piller"]') ? 'piller' : 'reposer';
      if (k === 'piller') {
        constater((await p.textContent('.carton [data-a="action"][data-k="piller"]')).includes('Raté : Corruption'), 'l’autel dit le risque de son échec : la Corruption');
        await p.screenshot({ path: `${CAPTURES}/partie-autel.png` });
      }
      if (k === 'intimider') {
        // Rejouée sur une autre graine tant qu'elle réussit : raté, le Test se raconte avant le combat qu'il déclenche.
        const avantLeTest = await sauvegarde(p);
        for (let essai = 1; essai <= 12; essai++) {
          await p.click('.carton [data-a="action"][data-k="intimider"]');
          await p.click('.socle-compagnie .carte:not([disabled])');
          if (await p.$('.carton [data-a="avancer"]')) break;
          p = await recharger(p, () => ({ ...avantLeTest, tirage: (avantLeTest.tirage + essai) >>> 0 }), '.carton [data-a="action"][data-k="intimider"]');
        }
        constater(!(await p.isVisible('#combat')) && (await p.textContent('.carton .issue')).includes('Raté') && !(await p.$('.carton [data-a="fermer"]')),
          'l’intimidation ratée se raconte d’abord, sans combat ni « Continuer » : le carton n’offre que « Combattre »');
        await p.click('.carton [data-a="avancer"]');
        constater(await p.isVisible('#combat'), '« Combattre » livre le combat de la rencontre');
        await p.waitForTimeout(400);
        constater(await jouerLeCombat(p), 'le combat de la rencontre joué jusqu’à son issue rend la main à la page');
      }
      if (k !== 'intimider') {
        await p.click(`.carton [data-a="action"][data-k="${k}"]`);
        if (k !== 'reposer') {
          constater(await p.isVisible('.socle-compagnie.a-choisir'), `${salle} : le socle demande qui tente l’action`);
          const tentent = await chancesAuSocle();
          constater(lesChancesSeDisent(tentent), `${salle} : chaque héros qui peut tenter dit sa cible et ses chances (${tentent.ouvertes.join(' ; ')})`);
          await p.click('.socle-compagnie .carte:not([disabled])');
        }
      }
    }
    if (await p.$('.carton')) {
      if ((await p.textContent('.carton .ruban')) === 'Autel') await p.screenshot({ path: `${CAPTURES}/partie-autel-recit.png` });
      console.log('  salle :', await p.textContent('.carton .ruban'), '·', (await p.$$eval('.carton .recit p', (e) => e.map((x) => x.textContent))).join(' / ').slice(0, 120));
      if (!aVuUnCarton) {
        aVuUnCarton = true;
        await p.click('.socle-compagnie .carte');
        constater(await p.isVisible('.carton') && !(await p.$('.ident')), 'le carton ouvert ignore un clic au socle');
        await polices(p);
        const auPied = await p.$eval('.carton [data-a="fermer"]', (el) => { const r = el.getBoundingClientRect(); const f = el.closest('.fond').getBoundingClientRect(); return r.bottom <= f.bottom && r.top >= f.top; });
        constater(auPied, '« Continuer » est au pied du carton');
      }
      await p.click('.carton [data-a="fermer"]');
    }
    const c = await p.$('.colonne-sacs button.boite-objet:not(:disabled)');
    if (c) { await c.click(); console.log('  sac :', await p.textContent('#toast')); }
  }
  constater(salles > 0, `${salles} salle(s) franchie(s)`);
  constater(revu, 'un combat joué s’est revu depuis le carton de sa salle');
  constater(soigne, 'un soigneur a soigné un blessé entre deux salles');
  if (await p.$('[data-a="rentrer"]')) {
    await p.click('[data-a="rentrer"]');
    constater(await p.isVisible('.enseigne') === false && await p.isVisible('.carton [data-a="fermer"]'), 'le retour se raconte en carton au hameau');
    await p.click('.carton [data-a="fermer"]');
  }
  constater(await p.isVisible('.enseigne'), 'retour au hameau');
  const largeurDuSocle = () => p.$eval('.socle-compagnie', (e) => e.getBoundingClientRect().width);
  const socleAvant = await largeurDuSocle();
  await p.click('[data-a="reglages"]'); await p.click('.carton [data-a="taille"][data-k="grande"]');
  const grande = await largeurDuSocle();
  await p.click('.carton [data-a="taille"][data-k="moyenne"]');
  constater(grande > socleAvant && await largeurDuSocle() === socleAvant, `la taille de l’interface se règle (${Math.round(socleAvant)} → ${Math.round(grande)} px)`);
  await p.click('.carton [data-a="reset"]'); await p.click('.carton [data-a="fermer"]');
  constater(await p.isVisible('.enseigne') && !(await p.$('.carton')), 'Recommencer se refuse sans rien effacer');
  await p.screenshot({ path: `${CAPTURES}/partie-fin.png` });

  console.log(echecs.length ? `${echecs.length} échec(s)` : 'partie complète', '· erreurs de page :', erreurs.length ? erreurs : 'aucune');
  await b.close();
  process.exit(echecs.length || erreurs.length ? 1 : 0);
})();
