// @vitest-environment jsdom
/** La première heure de la campagne de Skeggi, jouée par ses héros prêts (`debutDeSkeggi`) sur l'écran où l'on marche et
 *  parle (`enScene`) : ses origines selon l'Espèce et la Carrière, l'envie dite à la tour, l'affaire qui la fait connaître,
 *  le projet qu'elle nomme ; chacun s'aborde et chaque échoppe s'ouvre. MyEdO/game#7827 */
import { describe, expect, it } from 'vitest';
import { ouvrirLaPartieJoueur } from '../../../src/hote/joueurDeCampagne';
import { enScene } from '../../../src/hote/enScene';
import { entreeDe, flowFromEffects, intentionDuClicDExploration, paquetDuJeu, porteursEnVue } from '../../../src/noyau';
import { collectionDuCatalogue } from '../../../src/data/schemas/catalogue/catalogue';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { contenu, partie } from '../skeggi';
import { demarrer } from '../skeggi-page';

const PAQUET = paquetDuJeu(contenu.campagnes[0]);
const DEPART = PAQUET.worldMap!.places[0].id;
const PRETS = partie.debut!.prets;
/** Les pas que prend, au plus, l'histoire d'un héros jusqu'à son projet. */
const PAS = 80;

type JoueurDeSkeggi = ReturnType<typeof ouvrirLaPartieJoueur>;

/** La partie neuve du héros prêt `id`, à la graine `graine`, fermée après `jouer`. */
function avec<R>(id: string, jouer: (j: JoueurDeSkeggi, s: JoueurDeSkeggi['o']['partie']['etat']) => R, graine = 1): R {
  const j = ouvrirLaPartieJoueur(partie, DEPART, graine);
  try {
    j.prendre(id, null);
    return jouer(j, j.o.partie.etat);
  } finally {
    j.o.partie.fermer();
  }
}

/** La page de Skeggi où le héros prêt `id` commence à sa première origine ouverte ; `touche` presse une touche. */
function pageDuHeros(id: string) {
  const page = document.createElement('main');
  page.dataset.theme = 'campagne';
  document.body.append(page);
  demarrer(page, stockageEnMemoire(), () => 1);
  const touche = (key: string) => dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  const presser = (sel: string) => {
    expect(page.querySelector(sel), sel).toBeTruthy();
    page.querySelector<HTMLElement>(sel)!.click();
  };
  presser('[data-id="jouer"]');
  presser(`[data-pret="${id}"]`);
  touche('Enter');
  expect(page.querySelector('[data-origine]'), 'Entrée mène aux origines').toBeTruthy();
  touche('Enter');
  return { page, touche };
}

/** La touche que presse un joueur pressé : la première réponse ouverte sans combat ni prix, sinon la première ouverte, sinon son
 *  objectif (`A`) ; `null` quand rien n'y mène. */
function prochaineTouche(page: HTMLElement): string | null {
  const reponses = [...page.querySelectorAll<HTMLElement>('.gs-reponse:not([aria-disabled])')];
  const reponse = reponses.find((r) => !r.querySelector('.gs-marque-combat, .gs-marque-prix')) ?? reponses[0];
  return reponse?.dataset.touche ?? page.querySelector<HTMLElement>('.gs-aller:not([aria-disabled])')?.dataset.touche ?? null;
}

describe('la première heure à Skeggi', () => {
  poserLEcranDeJsdom();

  it('chaque origine s’ouvre à un héros prêt et se ferme à un autre, sa raison dite, ou accueille chacun', () => {
    const vues = PRETS.map((p) => avec(p.id, (j) => j.origines()));
    for (const [k, { id }] of vues[0].entries()) {
      const refus = vues.map((v) => v[k].refus);
      expect(refus.some((r) => r === null), `${id} : ouverte à un héros prêt`).toBe(true);
      expect(refus.every((r) => r === null || r.length > 0), `${id} : fermée, elle dit pourquoi`).toBe(true);
    }
    for (const [k, v] of vues.entries()) expect(v.filter((x) => !x.refus).length, `${PRETS[k].nom} a le choix`).toBeGreaterThan(1);
  });

  it.each(PRETS.map((p) => [p.nom, p.id] as const))('%s : chaque origine ouverte commence en scène, un objectif en tête qui mène à quelqu’un', (_, id) => {
    const ouvertes = avec(id, (j) => j.origines().filter((x) => !x.refus).map((x) => x.id));
    for (const origine of ouvertes) {
      avec(id, (j, s) => {
        j.commencer(() => {}, origine);
        const vue = enScene(s())!;
        expect(vue.but, `${origine} : un objectif`).not.toBeNull();
        expect(vue.but!.aborder ?? vue.but!.depart, `${origine} : quelqu’un à aborder, ou un lieu où aller`).toBeTruthy();
      });
    }
  });

  it.each(PRETS.map((p) => [p.nom, p.id] as const))('%s : de son origine à son projet, l’histoire avance d’objectif en objectif, au clavier', (_, id) => {
    const { page, touche } = pageDuHeros(id);
    try {
      const traces: string[] = [];
      const ambitions = new Set<string>();
      for (let pas = 0; pas < PAS && ambitions.size < 2; pas++) {
        const jet = [...page.querySelectorAll<HTMLElement>('.joueur-de-campagne button:not([aria-disabled])')].find((b) => /jet(Lancer|Valider)/.test(b.dataset.jeu ?? ''));
        const suite = jet ? null : prochaineTouche(page);
        traces.push(page.querySelector('.gs-replique')?.textContent?.slice(0, 50) ?? page.querySelector('.gs-but')?.textContent ?? 'sans scène');
        if (jet) jet.click();
        else if (suite) touche(suite);
        else break;
        const ambition = page.querySelector('.gs-ambition')?.textContent;
        if (ambition) ambitions.add(ambition);
        expect(page.querySelector('.gs-refus')?.textContent ?? null, traces.join(' > ')).toBeNull();
      }
      expect([...ambitions], `l’envie, puis le projet qu’elle nomme : ${traces.slice(-6).join(' > ')}`).toHaveLength(2);
    } finally {
      page.remove();
    }
  });

  it('dans chaque lieu, chacun s’aborde, et chaque échoppe s’ouvre', () => {
    avec(PRETS[0].id, (j, s) => {
      let echoppes = 0;
      for (const lieu of PAQUET.worldMap!.places) {
        const scene = PAQUET.scenes.find((x) => x.id === lieu.scene.id)!;
        j.o.partie.entrer({ scene });
        j.o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: lieu.id } } }] }]) });
        for (const p of porteursEnVue(s())) {
          expect(intentionDuClicDExploration(s(), p.pos, p.id)?.kind, `${lieu.id} / ${p.id} : on s’en approche`).not.toBe('refus');
        }
        for (const e of scene.entities.filter((x) => 'merchant' in x && x.merchant)) {
          j.o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'openMerchant', entityId: { id: e.id } }]) });
          expect(s().merchant, `${lieu.id} / ${e.id} : son échoppe s’ouvre`).toBeTruthy();
          j.o.partie.envoyer({ type: 'fenetreFermer', args: ['marchand'] } as never);
          echoppes++;
        }
      }
      expect(echoppes, 'des échoppes').toBeGreaterThan(1);
    });
  });

  it('chaque Classe de Carrière trouve à Skeggi quelqu’un qui reconnaît son métier', () => {
    const reconnues = [...JSON.stringify(PAQUET.scenes).matchAll(/"ouvrirLePassage","classes":(\[[^\]]*\])/g)].flatMap(([, classes]) => JSON.parse(classes) as string[]);
    const classes = avec(PRETS[0].id, (_, s) => new Set(collectionDuCatalogue('careers', s().catalogue).map((c) => c.class.id as string)));
    expect(classes.size).toBeGreaterThan(1);
    expect([...classes].filter((c) => !reconnues.includes(c))).toEqual([]);
  });

  it.each(PRETS.map((p) => [p.nom, p.id] as const))('%s : après sa première affaire, quelqu’un reconnaît son métier, et le niveau suivant de sa Carrière s’ouvre', (_, id) => {
    avec(id, (j, s) => {
      j.commencer(() => {}, j.origines().find((x) => !x.refus)!.id);
      j.o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'setFlag', flag: 'connu_a_skeggi' }]) });
      const { career, careerLevel } = s().party[0];
      const classe = entreeDe('careers', career, s().catalogue)!.class.id;
      const [scene, dialogue, noeud, choix] = PAQUET.scenes.flatMap((sc) => sc.dialogues.flatMap((d) => d.nodes.flatMap((n) => n.choices.map((c) => [sc, d, n, c] as const))))
        .find(([, , , c]) => new RegExp(`"ouvrirLePassage","classes":\\[[^\\]]*"${classe}"`).test(JSON.stringify(c.flow ?? null)))!;
      j.o.partie.entrer({ scene });
      j.o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'startDialogue', dialogue: { id: dialogue.id } }]) });
      expect(enScene(s())!.conversation, `${noeud.id} : on se parle`).toBeTruthy();
      j.o.partie.envoyer({ type: 'fenetreChoisir', args: ['dialogue', 'reponse', choix.id] } as never);
      expect(s().party[0].passagesOuverts).toEqual({ [career!]: careerLevel! + 1 });
    });
  });
});
