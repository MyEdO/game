// Le dedans et la façade d'une maison présente, joués par le pilote de l'Atelier des villes : les lignes `*` d'un lot.
// Points en mètres du relevé, `x,z` ; valeurs du formulaire après `|`, `chemin=valeur`, un choix par sa valeur au
// schéma, `chemin=ajouter` pour poser un groupe facultatif :
//   * ouvrir <emprise>                          la maison choisie, son volet « Intérieur » ouvert ;
//   * reunir x,z                                la maison voisine cliquée là, réunie à celle-ci, ou sortie du bâtiment ;
//   * batiment | caveM=2.6 | …                 les valeurs du bâtiment (cave, cloison, locaux, limites) ;
//   * niveau <n>                                le niveau montré, -1 pour la cave ;
//   * piece x,z x,z x,z … | label=… | …        une pièce ; `* vide x,z …` ouvre le plancher de la pièce ouverte ;
//   * couloir <largeur> x,z x,z … | label=… | voute=true
//                                             une pièce le long d'un axe, raccordée aux murs qui portent ses bouts ;
//   * porte x,z | largeurM=… | battant=…       une porte au mur le plus proche ;
//   * mur x,z ouverte|gardeCorps|arcade        le mur entre deux pièces, ouvert, réduit à un garde-corps ou percé d'une arcade ;
//   * escalier x,z x,z … | largeurM=… | …      une volée, du pied à l'arrivée ;
//   * meuble <modèle> x,z | cap=90 | en=x,z | hauteur=… | ton=… | rayon=…
//                                               un meuble, adossé au mur proche, tourné, haussé, puis tiré en `en` ;
//   * enFacade <modèle> <côté> <décalage> <surélévation>
//                                               un modèle fixé en façade, depuis le rez-de-chaussée ;
//   * prendre <id> | …                          la pièce, le passage ou le meuble `id`, ouvert et réglé ;
//   * retirer                                   ce qui est ouvert, retiré ;
//   * remplacer <modèle> | semblables=oui       le meuble ouvert, changé pour ce modèle, avec ses semblables du secteur ;
//   * vider                                     les pièces, les passages et les meubles de la maison ouverte, retirés ;
//   * cloisonner <train de vie>                 les niveaux d'une seule pièce de la maison ouverte, coupés en pièces à ce train de vie ;
//   * meubler <train de vie>                    les niveaux vides de la maison ouverte, meublés à ce train de vie (`misere`, `modeste`, `aise`) ;
//   * ranger                                    les meubles de la maison ouverte que le dedans signale, à la place libre la plus proche ;
//   * ajout <type>|#rang | x=… | …             un ajout de façade neuf, ou celui de ce rang, réglé dans l'ordre écrit, une valeur refusée rejouée après les autres ;
//                                               un ajout neuf dont une valeur est refusée est retiré ; `* sansAjout #rang` ;
//   * decaler <niveau> <retrait> x,z            le mur cliqué là, rentré de `retrait` mètres à ce niveau, ou avancé s'il est négatif ;
//   * tourelle #rang | ouverte=true | fut=… | fleche=… | heritage-coiffe=false | teinte-coiffe=#…   la tourelle, la coupole ou la cheminée de ce rang, réglée par son outil ;
//   * sol <terrain> <usure en %> x,z x,z x,z …  un sol tracé au secteur du titre ; `* sansSol <id>` en retire un ;
//   * reglerSol <id> <terrain> <usure en %>     le sol tracé `<id>` prend ce terrain et cette usure ;
//   * ponton <largeur> x,z x,z … | hauteur=… | abri=… | estacade=legere|forte | marches=depart|arrivee|deux   un ponton tracé au secteur du titre, de la rive au large ; `* sansPonton <id>` en retire un ;
//   * vue <nom>                                 le plan du niveau montré, en `<sortie>/<nom>.png` ; un geste refusé laisse la page en `echec.png`.
import { join } from 'node:path';

/** Les pixels d'un mètre sous lesquels le pilote rapproche la vue avant un clic. */
const PIXELS_PAR_METRE = 80;
/** L'écart, en mètres, sous lequel la place qu'une façade donne à un meuble vaut la place demandée. */
const LA_FACADE_LE_TIENT_M = 0.5;

const GESTES = {
  ouvrir: 1, reunir: 1, mur: 2, batiment: 0, niveau: 1, piece: 3, couloir: 3, vide: 3, porte: 1, escalier: 2, meuble: 2, enFacade: 4, prendre: 1, retirer: 0, remplacer: 1, vider: 0, cloisonner: 1, meubler: 1, ranger: 0, ajout: 1, sansAjout: 1, decaler: 3, tourelle: 1, sol: 5, sansSol: 1, reglerSol: 3, ponton: 3, sansPonton: 1, vue: 1,
};

/** Le geste de la ligne `l` (`* geste arguments | valeurs`) ; `refuser` lève le refus du lot. */
export function lireLeGesteDuDedans(l, refuser) {
  const [tete, ...paires] = l.slice(1).split('|').map((t) => t.trim()), [geste, ...arguments_] = tete.split(/ +/);
  if (!(geste in GESTES) || arguments_.length < GESTES[geste]) refuser(`geste illisible : « ${l} »`);
  const valeurs = paires.map((p) => {
    const i = p.indexOf('=');
    if (i < 1) refuser(`valeur illisible : ${p} (ligne « ${l} »)`);
    return [p.slice(0, i).trim(), p.slice(i + 1).trim()];
  });
  return { sorte: 'dedans', geste, arguments: arguments_, valeurs, ligne: l };
}

/** Le point `texte` (`x,z`), en mètres du relevé. */
function auReleve(texte) {
  const [x, z] = texte.split(',').map(Number);
  if (![x, z].every(Number.isFinite)) throw new Error(`point illisible : ${texte}`);
  return { x, z };
}

/** Ce qui joue les gestes `*` dans la page `p`, sous le repère `{ x, z, m }` du relevé (son origine, les mètres d'une
 *  case) et les gestes communs `communs` du pilote ; ses vues vont au dossier `sortie`. */
export function dedansDeLaPage(p, { x: ox, z: oz, m }, communs, sortie) {
  const { outil, refus, finDuGeste, regler } = communs;
  const vue = () => p.locator('.ae-sol').evaluate((svg) => {
    const [x, y, l] = svg.getAttribute('viewBox').split(' ').map(Number), r = svg.getBoundingClientRect();
    return { x, y, k: r.width / l, gauche: r.left, haut: r.top, largeur: r.width, hauteur: r.height };
  });
  /** Le pixel du point `q` du relevé, la vue rapprochée jusqu'à `echelle` (pixels par mètre) ou élargie pour l'y voir. */
  async function viser(q, echelle = PIXELS_PAR_METRE) {
    for (let essai = 0; essai < 60; essai++) {
      const v = await vue(), a = ((q.x - ox) / m - v.x) * v.k, b = ((q.z - oz) / m - v.y) * v.k, k = v.k / m;
      if (a < 60 || b < 60 || a > v.largeur - 60 || b > v.hauteur - 60) {
        await p.mouse.move(v.gauche + v.largeur / 2, v.haut + v.hauteur / 2);
        await p.mouse.wheel(0, 300);
      } else if (k < echelle * 0.95) {
        await p.mouse.move(v.gauche + a, v.haut + b);
        await p.mouse.wheel(0, Math.max(-600, Math.log(k / echelle) / 0.0014));
      } else return [v.gauche + a, v.haut + b];
      await p.waitForTimeout(30);
    }
    throw new Error(`point hors de la vue : ${q.x},${q.z}`);
  }
  async function cliquer(texte) {
    await p.mouse.click(...await viser(auReleve(texte)));
    await refus(texte);
  }
  async function tirer(de, vers) {
    let a, b, c, echelle = PIXELS_PAR_METRE;
    for (;; echelle /= 2) {
      b = await viser(vers, echelle); a = await viser(de, echelle); c = await viser(vers, echelle);
      if (Math.hypot(b[0] - c[0], b[1] - c[1]) <= 0.5) break;
      if (echelle < 2) throw new Error('trop loin pour être tiré d’un geste');
    }
    await p.mouse.move(...a);
    await p.mouse.down();
    await p.mouse.move(...c, { steps: 5 });
    await p.mouse.up();
  }
  const dansLeVolet = (cle) => p.locator(`[data-interieur] [data-${cle}]`);
  /** Règle les valeurs `valeurs` de l'objet ouvert, au préfixe que porte son formulaire. */
  async function reglerLOuvert(quoi, valeurs) {
    for (const [chemin, valeur] of valeurs) {
      const id = await p.locator('[data-formulaire-du-dedans] [data-id^="valeur/"]').first().getAttribute('data-id', { timeout: 3000 });
      await regler(quoi, `${id.split('/').slice(1, 3).join('.')}.${chemin}`, valeur);
    }
  }
  async function ecrireAuChamp(champ, valeur) {
    await champ.fill(valeur);
    await champ.dispatchEvent('change');
  }
  async function reglerLeMeuble(quoi, valeurs) {
    if (valeurs.some(([cle]) => cle === 'cap') && !await dansLeVolet('lacet').isVisible()) {
      const en = valeurs.find(([cle]) => cle === 'en'), la = await milieuDuMeuble(), voulu = en && auReleve(en[1]);
      if (!voulu || Math.hypot(la.x - voulu.x, la.z - voulu.z) > LA_FACADE_LE_TIENT_M) throw new Error(`${quoi} : posé contre la façade, il en garde le cap et la place`);
      valeurs = valeurs.filter(([cle]) => cle !== 'cap' && cle !== 'en');
    }
    for (const [cle, valeur] of valeurs) {
      if (cle === 'cap') await ecrireAuChamp(dansLeVolet('lacet'), valeur);
      else if (cle === 'ton') await dansLeVolet('ton-du-meuble').selectOption(valeur);
      else if (cle === 'rayon') await ecrireAuChamp(dansLeVolet('rayon-du-meuble'), valeur);
      else if (cle === 'hauteur') await ecrireAuChamp(dansLeVolet('surelevation-meuble'), valeur);
      else if (cle === 'en') {
        const de = await milieuDuMeuble(), vers = auReleve(valeur);
        await tirer(de, vers);
        const la = await milieuDuMeuble();
        if (Math.hypot(la.x - de.x, la.z - de.z) < 0.01 && Math.hypot(vers.x - de.x, vers.z - de.z) > 0.1) throw new Error('le meuble n’a pas bougé : retirez-le et reposez-le');
      }
      else throw new Error(`${quoi} : un meuble ne se règle pas par « ${cle} »`);
      await refus(`${quoi} ${cle}=${valeur}`);
    }
  }
  /** Le milieu du meuble ouvert, au relevé : le pied de son bras, ou, tenu par la façade et sans bras, le milieu de son contour. */
  async function milieuDuMeuble() {
    const v = await vue(), [a, b] = await dansLeVolet('lacet').isVisible()
      ? await p.locator('.ae-dessin line.ae-montee').last().evaluate((l) => [l.x1.baseVal.value, l.y1.baseVal.value])
      : await p.locator('.ae-dessin .ae-meuble.ae-ouverte').evaluate((l) => { const { x, y, width, height } = l.getBBox(); return [x + width / 2, y + height / 2]; });
    return { x: (a / v.k + v.x) * m + ox, z: (b / v.k + v.y) * m + oz };
  }
  async function ouvrirLAjout(rang) {
    const ligne = p.locator(`[data-ajouts] [data-ajout="${rang}"]`);
    if (await ligne.getAttribute('aria-pressed', { timeout: 3000 }) !== 'true') await ligne.evaluate((el) => el.click());
  }
  async function retirerLAjout(quoi, rang) {
    await p.locator(`[data-id="valeur/ajouts/${rang}/retirer"]`).click();
    await refus(quoi);
  }
  /** Rend la main après un outil du dedans, qui reste armé pour le tracé suivant. */
  async function quitterLOutil(quoi) {
    await refus(quoi);
    if (await p.locator('.ae-plan').getAttribute('data-mode') !== 'choisir') await p.keyboard.press('Escape');
    await finDuGeste(quoi);
  }
  const rangDe = (texte) => Number(/^#(\d+)$/.exec(texte)?.[1] ?? NaN);
  const tracerAuDedans = (nom) => async (g) => {
    await outil(nom);
    for (const q of g.arguments) await cliquer(q);
    await p.keyboard.press('Enter');
    await quitterLOutil(g.ligne);
    await reglerLOuvert(g.ligne, g.valeurs);
  };
  const joues = {
    async ouvrir({ arguments: [id] }) {
      await p.locator(`[data-choix] option[value="${id}"]`).waitFor({ state: 'attached', timeout: 3000 });
      await p.locator('[data-choix]').selectOption(id);
      await p.locator('.atelier-emprises').evaluate((cadre) => { for (const d of cadre.querySelectorAll('details')) if (d.querySelector('[data-interieur], [data-ajouts], [data-formulaire-du-batiment]') || d.matches('[data-interieur]')) d.open = true; });
      await dansLeVolet('niveau-interieur').waitFor({ timeout: 120_000 });
      await joues.niveau({ arguments: ['0'] });
      await p.locator('[data-centrer]').click();
    },
    async reunir(g) {
      await outil('reunir');
      await cliquer(g.arguments[0]);
      await quitterLOutil(g.ligne);
    },
    async mur(g) {
      const [point, forme] = g.arguments, clics = ['ouverte', 'gardeCorps', 'arcade'].indexOf(forme) + 1;
      if (!clics) throw new Error(`un mur ne devient pas « ${forme} »`);
      await outil('mur');
      for (let i = 0; i < clics; i++) await cliquer(point);
      await quitterLOutil(g.ligne);
    },
    async batiment(g) { for (const [chemin, valeur] of g.valeurs) await regler(g.ligne, chemin, valeur); },
    async niveau({ arguments: [n] }) { await dansLeVolet('niveau-interieur').selectOption(n); },
    piece: tracerAuDedans('piece'),
    vide: tracerAuDedans('vide'),
    async couloir(g) {
      const [largeur, ...axe] = g.arguments;
      await dansLeVolet('largeur-du-couloir').fill(largeur);
      await tracerAuDedans('couloir')({ ...g, arguments: axe });
    },
    escalier: tracerAuDedans('volee'),
    async porte(g) {
      await outil('ouverture');
      await cliquer(g.arguments[0]);
      await quitterLOutil(g.ligne);
      await reglerLOuvert(g.ligne, g.valeurs);
    },
    async meuble(g) {
      await dansLeVolet('meuble-a-poser').selectOption(g.arguments[0]);
      await outil('meuble');
      await cliquer(g.arguments[1]);
      await quitterLOutil(g.ligne);
      await reglerLeMeuble(g.ligne, g.valeurs);
    },
    async enFacade(g) {
      const [modele, cote, decalage, surelevation] = g.arguments;
      await dansLeVolet('meuble-a-poser').selectOption(modele);
      await dansLeVolet('cote-facade').fill(cote);
      await dansLeVolet('decalage-facade').fill(decalage);
      await dansLeVolet('surelevation-facade').fill(surelevation);
      await dansLeVolet('fixer-facade').click();
      await refus(g.ligne);
      await reglerLeMeuble(g.ligne, g.valeurs);
    },
    async prendre(g) {
      const ligne = p.locator(`[data-dedans] [data-dedans-id="${g.arguments[0]}"]`), liste = await ligne.getAttribute('data-dedans-liste', { timeout: 30_000 })
        .catch(() => { throw new Error(`« ${g.arguments[0]} » n'est pas au niveau ouvert du bâtiment`); });
      if (await ligne.getAttribute('aria-pressed') !== 'true') await ligne.click();
      await (liste === 'meubles' ? reglerLeMeuble : reglerLOuvert)(g.ligne, g.valeurs);
    },
    async remplacer(g) {
      await dansLeVolet('meuble-a-poser').selectOption(g.arguments[0]);
      await dansLeVolet('semblables').setChecked(Object.fromEntries(g.valeurs).semblables === 'oui');
      await dansLeVolet('remplacer').click();
      await refus(g.ligne);
    },
    async vider(g) { await dansLeVolet('vider').click({ timeout: 120_000 }); await refus(g.ligne); },
    async cloisonner(g) {
      await dansLeVolet('train-de-vie').selectOption(g.arguments[0]);
      await dansLeVolet('cloisonner').click({ timeout: 120_000 });
      await refus(g.ligne);
    },
    async meubler(g) {
      await dansLeVolet('train-de-vie').selectOption(g.arguments[0]);
      await dansLeVolet('meubler').click({ timeout: 120_000 });
      await refus(g.ligne);
    },
    async ranger(g) { await dansLeVolet('ranger').click({ timeout: 300_000 }); await refus(g.ligne); },
    async retirer(g) { await dansLeVolet('retirer-du-dedans').click(); await refus(g.ligne); },
    async ajout(g) {
      const [quoi] = g.arguments;
      let rang = rangDe(quoi);
      const neuf = Number.isNaN(rang);
      if (neuf) {
        rang = await p.locator('[data-ajouts] [data-ajout]').count();
        const refuse = await p.locator(`[data-id^="valeur/ajouts/ajouter/"][data-id*='"type":"${quoi}"']`).first()
          .evaluate((el) => { el.click(); return el.getAttribute('aria-disabled') === 'true' && (el.dataset.bulle || el.title || 'refusé'); }, undefined, { timeout: 3000 });
        if (refuse) throw new Error(`${g.ligne} : ${refuse}`);
        await refus(g.ligne);
      }
      await ouvrirLAjout(rang);
      try {
        // une valeur que les autres rendent possible (un étage libre du côté visé) se rejoue après elles
        for (let reste = g.valeurs; reste.length;) {
          const refusees = [];
          let faute;
          for (const [chemin, valeur] of reste) try { await regler(g.ligne, `ajouts.${rang}.${chemin}`, valeur); } catch (e) { refusees.push([chemin, valeur]); faute ??= e; }
          if (refusees.length === reste.length) throw faute;
          reste = refusees;
        }
      } catch (refuse) {
        if (neuf) await retirerLAjout(g.ligne, rang);
        throw refuse;
      }
    },
    async decaler(g) {
      const [etage, retrait, point] = g.arguments;
      await p.locator('[data-outil="decaler"]').evaluate((b) => { for (let d = b.closest('details'); d; d = d.parentElement.closest('details')) d.open = true; });
      await outil('decaler');
      await p.locator('[data-niveau]').selectOption(etage, { timeout: 2000 });
      await p.locator('[data-decalage]').fill(retrait);
      await cliquer(point);
      await quitterLOutil(g.ligne);
    },
    async tourelle(g) {
      await outil('tourelle');
      await p.locator('[data-tours]').selectOption(String(rangDe(g.arguments[0])), { timeout: 2000 });
      for (const [champ, valeur] of g.valeurs) {
        const saisie = p.locator(`.ae-tourelle [data-${champ}]`);
        if (await saisie.getAttribute('type', { timeout: 2000 }) === 'checkbox') await saisie.setChecked(valeur === 'true');
        else await saisie.fill(valeur);
      }
      await p.locator('[data-hauteur-tour]').click();
      await quitterLOutil(g.ligne);
    },
    async sol(g) {
      const [terrain, usure, ...contour] = g.arguments;
      await outil('sol');
      await p.locator('[data-terrain]').selectOption(terrain, { timeout: 2000 });
      await p.locator('[data-usure]').fill(usure);
      for (const q of contour) await cliquer(q);
      await p.keyboard.press('Enter');
      await quitterLOutil(g.ligne);
    },
    async reglerSol(g) {
      const [id, terrain, usure] = g.arguments;
      await outil('sol');
      await p.locator('[data-sols]').selectOption(id, { timeout: 2000 });
      await p.locator('[data-terrain]').selectOption(terrain, { timeout: 2000 });
      await p.locator('[data-usure]').fill(usure);
      await p.locator('[data-regler-sol]').click();
      await quitterLOutil(g.ligne);
    },
    async sansSol(g) {
      await outil('sol');
      await p.locator('[data-sols]').selectOption(g.arguments[0], { timeout: 2000 });
      await p.locator('[data-retirer-sol]').click();
      await quitterLOutil(g.ligne);
    },
    async ponton(g) {
      const [largeur, ...axe] = g.arguments, { hauteur = '0', abri = '0', estacade = '', marches = '' } = Object.fromEntries(g.valeurs);
      await outil('ponton');
      await p.locator('[data-pontons]').selectOption('', { timeout: 2000 });
      for (const [cle, valeur] of [['largeur', largeur], ['hauteur', hauteur], ['abri', abri]]) await p.locator(`[data-${cle}-du-ponton]`).fill(valeur);
      for (const [cle, valeur] of [['estacade', estacade], ['marches', marches]]) await p.locator(`[data-${cle}-du-ponton]`).selectOption(valeur);
      for (const q of axe) await cliquer(q);
      await p.keyboard.press('Enter');
      await quitterLOutil(g.ligne);
    },
    async sansPonton(g) {
      await outil('ponton');
      await p.locator('[data-pontons]').selectOption(g.arguments[0], { timeout: 2000 });
      await p.locator('[data-retirer-ponton]').click();
      await quitterLOutil(g.ligne);
    },
    async vue({ arguments: [nom] }) {
      if (!sortie) return;
      await p.locator('[data-centrer]').click();
      await p.locator('.ae-plan').screenshot({ path: join(sortie, `${nom}.png`) });
    },
    async sansAjout(g) {
      const rang = rangDe(g.arguments[0]);
      await ouvrirLAjout(rang);
      await retirerLAjout(g.ligne, rang);
    },
  };
  let malOuverte;
  return {
    jouer: async (g) => {
      if (g.geste !== 'ouvrir' && malOuverte) throw new Error(`« ${g.ligne} » : non joué, « ${malOuverte} » a échoué`);
      try {
        if (g.geste === 'ouvrir') malOuverte = g.ligne;
        await joues[g.geste](g);
        if (g.geste === 'ouvrir') malOuverte = undefined;
      } catch (cause) {
        // La page occupée n'a pas d'image à rendre : le refus se dit quand même.
        if (sortie) await p.screenshot({ path: join(sortie, 'echec.png') }).catch(() => {});
        throw new Error(`« ${g.ligne} » : ${cause.message}`, { cause });
      }
    },
    signalements: async () => {
      await p.locator('[data-signalements]:not([aria-busy="true"])').waitFor({ state: 'attached', timeout: 120000 });
      return p.locator('[data-signalements] li').allInnerTexts();
    },
  };
}
