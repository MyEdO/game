// @vitest-environment jsdom
/** La première heure de la campagne de Skeggi, jouée par ses héros prêts (`herosPrets`) sur l'écran où l'on marche et
 *  parle (`enScene`) : ses origines selon l'Espèce et la Carrière, l'envie dite à la tour, l'affaire qui la fait connaître,
 *  le projet qu'elle nomme ; chacun s'aborde et chaque échoppe s'ouvre. MyEdO/game#7827 */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ouvrirAuDepartRetenu } from '../../../src/hote/departsRetenus.testkit';
import { jouerLesGestesAttendus } from '../../../src/hote/rencontre';
import { enScene } from '../../../src/hote/enScene';
import { t } from '../../../src/i18n';
import type { Jeu } from '../../../src/hote/elements';
import { entreeDe, flowFromEffects, idDeLieuSchema, intentionDuClicDExploration, lieuDuGroupe, porteursEnVue } from '../../../src/noyau';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { visiblePlaces } from '../../../src/noyau/routesDuPlan';
import { echoppesAchetables, servicesDuLieu } from '../../../src/noyau/lieuFlow';
import { cheminVers } from '../../../src/noyau/tourDeCampagne/conduite';
import type { Effect } from '../../../src/data/schemas/defs-scenes/effets';
import { bourseOf } from '../../../src/engine/bourse';
import { toBrass } from '../../../src/engine/money';
import { poserLesDes, rendreLesDes } from '../../../src/engine/desDesTests.testkit';
import { validateScene } from '../../../src/noyau/validateScene';
import { collectionDuCatalogue } from '../../../src/data/schemas/catalogue/catalogue';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { partie } from '../skeggi';
import { avec, conteur, PAQUET, type JoueurDeSkeggi } from './conteur.testkit';
import { demarrer } from '../skeggi-page';

const PRETS = partie.prets;
/** Les pas que prend, au plus, l'histoire d'un héros jusqu'à son projet. */
const PAS = 80;

/** Mène le groupe au lieu `lieu`, dans sa scène. */
function aller(j: JoueurDeSkeggi, lieu: NonNullable<typeof PAQUET.worldMap>['places'][number]) {
  const scene = PAQUET.scenes.find((x) => x.id === lieu.scene.id)!;
  j.o.partie.entrer({ scene });
  j.o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: lieu.id } } }] }]) });
  return scene;
}

/** La page de Skeggi où l'origine `origine` est choisie, sinon la première, devant les personnages ; `touche` presse une touche, `presser` clique. */
function devantLesHeros(origine?: string) {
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
  expect(page.querySelector('[data-origine]'), 'les origines d’abord').toBeTruthy();
  if (origine) presser(`[data-origine="${origine}"]`);
  touche('Enter');
  return { page, touche, presser };
}

/** La page de Skeggi où commence la première origine ouverte au héros prêt `id`, avec lui. */
function pageDuHeros(id: string) {
  const { page, touche, presser } = devantLesHeros(avec(id, (j) => j.origines().find((x) => !j.devantLOrigine(x.id).refus)!.id));
  presser(`[data-heros-pret="${id}"]:not([aria-disabled])`);
  touche('Enter');
  return { page, touche };
}

/** La touche que presse un joueur pressé : la première réponse ouverte sans combat ni prix, sinon la première ouverte, sinon son
 *  objectif (`A`) ; `null` quand rien n'y mène. */
function prochaineTouche(page: HTMLElement): string | null {
  const reponses = [...page.querySelectorAll<HTMLElement>('[data-reponse]:not([aria-disabled])')];
  const reponse = reponses.find((r) => !r.querySelector('.gs-marque-combat, .gs-marque-prix')) ?? reponses[0];
  return reponse?.dataset.touche ?? page.querySelector<HTMLElement>('.gs-lieu > .gs-appel:not([aria-disabled]), [data-piste]')?.dataset.touche ?? null;
}

describe('la première heure à Skeggi', () => {
  poserLEcranDeJsdom();
  const auDepart = ouvrirAuDepartRetenu(partie);
  beforeEach(() => { vi.spyOn(partie, 'ouvrir').mockImplementation(auDepart); });

  it('chaque origine s’ouvre à un héros prêt et se ferme à un autre, sa raison dite, ou accueille chacun', () => {
    const vues = PRETS.map((p) => avec(p.id, (j) => j.origines().map(({ id }) => ({ id, refus: j.devantLOrigine(id).refus, pret: j.devantLOrigine(id, p).refus }))));
    for (const [k, { id }] of vues[0].entries()) {
      const refus = vues.map((v) => v[k].refus);
      expect(refus.some((r) => r === null), `${id} : ouverte à un héros prêt`).toBe(true);
      expect(refus.every((r) => r === null || r.length > 0), `${id} : fermée, elle dit pourquoi`).toBe(true);
      expect(vues.map((v) => v[k].pret), `${id} : dite avant qu’il entre comme après`).toEqual(refus);
    }
    for (const [k, v] of vues.entries()) {
      const ouvertes = v.filter((x) => !x.refus).map((x) => x.id);
      const aLuiSeul = ouvertes.some((id) => vues.every((w, n) => n === k || w.find((x) => x.id === id)!.refus !== null));
      expect(ouvertes.length > 1 || aLuiSeul, `${PRETS[k].nom} a le choix, ou l’origine de son peuple`).toBe(true);
    }
  }, 120_000);

  it.each(PRETS.map((p) => [p.nom, p.id] as const))('%s : chaque origine ouverte commence en scène, un objectif en tête qui mène à quelqu’un', (_, id) => {
    const ouvertes = avec(id, (j) => j.origines().map((x) => x.id).filter((x) => !j.devantLOrigine(x).refus));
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
  }, 120_000);

  it('un personnage se compose sur un seul écran : son peuple, son métier, son sexe et son nom, puis l’histoire commence avec lui', () => {
    const { page, presser, touche } = devantLesHeros();
    const champ = () => page.querySelector<HTMLInputElement>('[data-champ="nom-du-heros"]')!;
    const qui = () => page.querySelector('.gs-qui small')!.textContent!;
    try {
      presser('[data-geste="creer"]');
      const tire = champ().value;
      expect(tire, 'un nom tiré').not.toBe('');
      presser('[data-choix="classe"][aria-pressed="false"]');
      expect(champ().value, 'une classe ouverte ne change pas le héros').toBe(tire);
      presser('[data-geste="autre-nom"]');
      expect([champ().value !== tire, champ().value.length > 0], 'un autre nom').toEqual([true, true]);
      const [metier] = [...page.querySelectorAll<HTMLElement>('[data-choix="carriere"]')];
      const nomDuMetier = metier.textContent!;
      metier.click();
      expect(qui()).toContain(nomDuMetier);
      presser('[data-volet-du-heros="peuple"]');
      const peuple = page.querySelector<HTMLElement>('[data-choix="espece"][aria-pressed="false"]')!.dataset.choisi!;
      presser(`[data-choisi="${peuple}"]`);
      expect(page.querySelector('.gs-refus')?.textContent ?? null).toBeNull();
      champ().value = 'Brunhilde';
      champ().dispatchEvent(new Event('change', { bubbles: true }));
      const autre = page.querySelector<HTMLElement>('[data-choix="sexe"][aria-pressed="false"]')!.dataset.choisi!;
      presser(`[data-choix="sexe"][data-choisi="${autre}"]`);
      expect(champ().value, 'le nom écrit reste').toBe('Brunhilde');
      presser('[data-origine-dite]:not([data-origine-dite=""])');
      presser('[data-geste="composer"]');
      expect(champ().value, 'le personnage composé attend parmi les autres').toBe('Brunhilde');
      touche('Enter');
      expect(page.querySelector('.gs-lieu h1'), 'l’histoire commence').toBeTruthy();
    } finally {
      page.remove();
    }
  });

  it('chaque métier et chaque peuple que l’écran offre donnent un héros, présenté en français', () => {
    avec(PRETS[0].id, (j, s) => {
      const depart = j.aComposer(j.origines()[0].id, PRETS[0]);
      const vus = new Set<string>();
      const essayer = (d: typeof depart, choix: 'espece' | 'carriere', id: string) => {
        const suivant = j.apresLeChoix(d, choix, id);
        j.menerPar(suivant, null);
        const { peuple, metier, forts, porte } = j.presentation(s().party[0]);
        expect([peuple.nom, metier.nom, forts.length > 0, porte.length > 0], `${choix} ${id}`).toEqual([expect.any(String), expect.any(String), true, true]);
        for (const { texte } of [peuple, metier]) expect(texte, `${choix} ${id}`).not.toMatch(/\b(the|you|your|with)\b/i);
        vus.add(`${choix} ${id}`);
      };
      const { peuples, classes } = j.choixDuPersonnage(depart);
      for (const p of peuples) {
        essayer(depart, 'espece', p.id);
        for (const l of j.choixDuPersonnage(j.apresLeChoix(depart, 'espece', p.id)).lignees) essayer(depart, 'espece', l.id);
      }
      for (const c of classes) for (const m of j.choixDuPersonnage(j.apresLeChoix(depart, 'classe', c.id)).metiers) essayer(depart, 'carriere', m.id);
      expect(vus.size).toBeGreaterThan(peuples.length + classes.length);
    });
  }, 120_000);

  it('une sortie pressée mène à pied au lieu voisin, d’où une autre ramène ; le groupe y entre de ce côté', () => {
    const { page, touche } = pageDuHeros(PRETS[0].id);
    try {
      for (let pas = 0; pas < PAS && page.querySelector('[data-reponse]'); pas++) touche([...page.querySelectorAll<HTMLElement>('[data-reponse]:not([aria-disabled])')].pop()!.dataset.touche!);
      const lieu = () => page.querySelector('.gs-lieu h1')!.textContent;
      const sorties = () => [...page.querySelectorAll<HTMLElement>('.gs-sortie:not([aria-disabled])')];
      const depart = lieu();
      const courte = sorties().find((b) => !b.querySelector('small'))!;
      courte.click();
      expect(lieu()).toBe(courte.querySelector('b')!.textContent);
      sorties().find((b) => b.querySelector('b')!.textContent === depart)!.click();
      expect(lieu()).toBe(depart);
    } finally {
      page.remove();
    }
  });

  it('la campagne passe la validation de l’atelier : ni erreur, ni avertissement', () => {
    avec(PRETS[0].id, (_, s) => {
      expect(validateScene([...PAQUET.scenes], PAQUET.worldMap, PAQUET.narratif, s().catalogue).map((w) => `${w.level} ${w.refId} : ${w.message}`)).toEqual([]);
    });
  });

  it('dans chaque lieu et derrière chaque porte, chacun s’aborde et chaque échoppe s’ouvre ; une sortie mène à pied à chaque voisin', () => {
    avec(PRETS[0].id, (j, s) => {
      let echoppes = 0;
      const jouer = (jeu: Jeu) => ('suite' in jeu ? jeu.suite : [jeu]).forEach((x) => j.o.partie.envoyer(x as never));
      const visiter = (lieu: string) => {
        for (const p of porteursEnVue(s())) {
          expect(intentionDuClicDExploration(s(), p.pos, p.id)?.kind, `${lieu} / ${p.id} : on s’en approche`).not.toBe('refus');
        }
      };
      for (const lieu of PAQUET.worldMap!.places) {
        const scene = aller(j, lieu);
        visiter(lieu.id);
        for (const { when } of lieu.services ?? []) if (when?.kind === 'etat' && when.value) j.o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'poserEtat', etat: when.etat, value: when.value }]) });
        for (const { echoppe: { id }, offre } of echoppesAchetables(s())) {
          j.o.partie.envoyer({ type: 'prendreLOffre', args: [id, offre.id] } as never);
          expect(s().merchant, `${lieu.id} / ${id} : son échoppe s’ouvre`).toBeTruthy();
          j.o.partie.envoyer({ type: 'fenetreFermer', args: ['marchand'] } as never);
          echoppes++;
        }
        const { routes } = PAQUET.worldMap!;
        const connus = new Set(visiblePlaces(s().worldMap!, conditionCtxDe(s())).map((p) => p.id));
        const voisins = routes.flatMap((r) => (r.a.id === lieu.id ? r.b.id : r.b.id === lieu.id ? r.a.id : [])).filter((id) => connus.has(id));
        const { sorties } = enScene(s())!;
        expect(sorties.map((x) => x.depart.lieu).sort(), `${lieu.id} : une sortie par voisin connu`).toEqual([...voisins].sort());
        for (const { pos, nom } of sorties) expect(intentionDuClicDExploration(s(), pos, null)?.kind, `${lieu.id} : on marche jusqu’à la sortie de ${nom}`).not.toBe('refus');
        for (const service of (lieu.services ?? []).filter((x) => x.scene)) {
          const porte = scene.entities.find((e) => 'etablissement' in e && e.etablissement?.id === service.id && !('dialogueId' in e && e.dialogueId))!;
          expect(porte, `${lieu.id} / ${service.id} : une porte sur la rue`).toBeTruthy();
          jouer(enScene(s())!.porteurs.find((p) => p.id === porte.id)!.jeu!);
          expect(s().scene!.id, `${lieu.id} / ${service.id} : on y entre`).toBe(service.scene!.id);
          visiter(service.scene!.id);
          const [sortir, ...autres] = enScene(s())!.sorties;
          expect(autres, `${service.id} : une seule sortie`).toEqual([]);
          jouer(sortir.depart.jeu!);
          expect(s().scene!.id, `${service.id} : on ressort dans la rue`).toBe(scene.id);
        }
      }
      expect(echoppes, 'des échoppes').toBeGreaterThan(1);
    });
  });

  it('chaque offre d’un établissement se prend auprès de quelqu’un, ou de ce qui la montre', () => {
    avec(PRETS[0].id, (j, s) => {
      const dites = new Set(PAQUET.scenes.flatMap((sc) => sc.dialogues.flatMap((d) => d.nodes.flatMap((n) => n.choix.flatMap((c) => (c.offre ? [`${c.offre.etablissement.id}/${c.offre.offre}`] : []))))));
      const offertes = PAQUET.worldMap!.places.flatMap((lieu) => {
        aller(j, lieu);
        return servicesDuLieu(s()).flatMap((x) => {
          const chez = PAQUET.scenes.find((sc) => sc.id === (x.scene?.id ?? lieu.scene.id))!;
          return chez.entities.some((e) => 'etablissement' in e && e.etablissement?.id === x.id) ? [] : x.offres.map((o) => `${x.id}/${o.id}`);
        });
      });
      expect(offertes.length).toBeGreaterThan(1);
      expect(offertes.filter((o) => !dites.has(o))).toEqual([]);
    });
  });

  it('chaque affaire qui s’ouvre au carnet a sa fin, et la personne où elle mène vit au lieu dit', () => {
    const buts: Extract<Effect, { type: 'setObjective' }>[] = [];
    const finis = new Set<string>();
    JSON.parse(JSON.stringify(PAQUET.scenes), (_, x) => {
      if (x?.type === 'setObjective') buts.push(x);
      if (x?.type === 'clearObjective' || x?.when) finis.add(x.id);
      return x;
    });
    expect(buts.length).toBeGreaterThan(1);
    expect(new Set(buts.map((b) => b.id).filter((id) => !finis.has(id))).size, 'un seul but reste ouvert : celui où l’histoire écrite s’arrête').toBeLessThanOrEqual(1);
    const gens = (id: string) => {
      const lieu = PAQUET.worldMap!.places.find((p) => p.id === id)!;
      const scenes = new Set<string>([lieu.scene.id, ...Object.values(lieu.scenesSelonSesHabitants ?? {}).map((x) => x.id), ...(lieu.services ?? []).flatMap((x) => (x.scene ? [x.scene.id] : []))]);
      return PAQUET.scenes.filter((x) => scenes.has(x.id)).flatMap((x) => x.entities.map((e) => e.id as string));
    };
    expect(buts.filter(({ vers }) => vers?.lieu && vers.who && !gens(vers.lieu.id).includes(vers.who)).map(({ id, vers }) => `${id} : ${vers!.who} à ${vers!.lieu!.id}`)).toEqual([]);
  });

  it('chaque Classe de Carrière trouve à Skeggi quelqu’un qui reconnaît son métier', () => {
    const reconnues = [...JSON.stringify(PAQUET.scenes).matchAll(/"ouvrirLePassage","classes":(\[[^\]]*\])/g)].flatMap(([, classes]) => JSON.parse(classes) as string[]);
    const classes = avec(PRETS[0].id, (_, s) => new Set(collectionDuCatalogue('careers', s().catalogue).map((c) => c.class.id as string)));
    expect(classes.size).toBeGreaterThan(1);
    expect([...classes].filter((c) => !reconnues.includes(c))).toEqual([]);
  });

  it('à la Playa, Grete dit le travail, le lieu, qui vient et la paie ; Matteo ramené des ruines, elle paie (MyEdO/game#7939)', () => avec(PRETS[0].id, (j, s) => {
    const { parler, clore } = conteur(j, s, 'envie_riche');
    const bourse = () => s().party.reduce((n, h) => n + toBrass(bourseOf(h)), 0);
    const but = () => s().objectives.find((o) => o.id === 'les-disparus')?.vers;
    const ruines = () => cheminVers(s(), s().compagnieDuGroupe, idDeLieuSchema.parse('playa'), idDeLieuSchema.parse('ruines-de-la-rive'), undefined).length > 0;
    expect(ruines(), 'nul n’en a encore parlé').toBe(false);
    parler('skeggi-playa', 'grete', 'r2', 'r1', 'r1');
    clore();
    expect([s().party.map((h) => [h.label, h.gages]).slice(1), but()?.lieu.id, ruines()]).toEqual([[['Jost', undefined]], 'ruines-de-la-rive', true]);
    parler('skeggi-ruines-de-la-rive', 'matteo', 'r3');
    clore();
    expect([but()?.lieu.id, enScene(s())!.porteurs.some((p) => p.id === 'matteo')]).toEqual(['playa', false]);
    const avant = bourse();
    parler('skeggi-playa', 'grete', 'r1');
    clore();
    expect([bourse() - avant, but()]).toEqual([5 * 240, undefined]);
  }), 120000);

  it('au Naufragé, Berta et Otto Klug partent avec le groupe pour Pahuax, sans gages, avec de quoi faire la route (MyEdO/game#7939)', () => avec(PRETS[0].id, (j, s) => {
    const { parler, clore } = conteur(j, s, 'envie_riche');
    parler('skeggi-cast-away', 'berta', 'r1', 'r1');
    clore();
    expect(s().party.map((h) => [h.label, h.gages]).slice(1)).toEqual([['Otto Klug', undefined], ['Berta Klug', undefined]]);
    expect(enScene(s())!.porteurs.map((p) => p.id).filter((id) => ['berta', 'otto'].includes(id)), 'ils ne sont plus sur la place').toEqual([]);
    expect(s().objectives.find((o) => o.id === 'la-cite')?.vers?.lieu.id).toBe('pahuax');
    const [rations, tentes] = ['ration', 'tente'].map((id) => s().party.flatMap((h) => h.items ?? []).filter((x) => x.trappingId === id).reduce((n, x) => n + (x.qty ?? 1), 0));
    expect([rations >= 54, tentes >= 1]).toEqual([true, true]);
  }), 120000);

  it('le groupe arrivé à Pahuax n’a plus à s’y rendre : l’objectif est la cité (MyEdO/game#7976)', () => avec(PRETS[0].id, (j, s) => {
    const departs = new Map<string, unknown>();
    JSON.stringify(PAQUET, (_, v) => { if (v?.type === 'setObjective' && v.id === 'le-lac') departs.set(JSON.stringify(v), v); return v; });
    expect([...departs.values()], 'd’où qu’on l’apprenne').toEqual([...departs.keys()].map(() => expect.objectContaining({ when: { kind: 'position', lieu: { lieu: { id: 'pahuax' } } }, auSolde: expect.objectContaining({ effet: expect.objectContaining({ id: 'la-cite' }) }) })));
    const { flow } = conteur(j, s, 'envie_riche');
    flow([...departs.values()][0] as never);
    const encours = () => s().objectives.filter((o) => ['le-lac', 'la-cite'].includes(o.id)).map((o) => o.id);
    expect(encours()).toEqual(['le-lac']);
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: 'pahuax' } } }] } as never);
    expect(encours()).toEqual(['la-cite']);
  }), 120000);

  it('le Test qu’un compagnon passe au site se lit à sa fenêtre, même sans point à dépenser (MyEdO/game#7967)', () => avec(PRETS[0].id, (j, s) => {
    const { parler, clore, flow } = conteur(j, s, 'envie_riche');
    parler('skeggi-cast-away', 'berta', 'r1', 'r1');
    clore();
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: 'pahuax' } } }] } as never);
    const berta = s().party.find((h) => h.label === 'Berta Klug')!;
    expect(berta.fortune ?? 0).toBe(0);
    j.o.partie.envoyer({ type: 'entrerAuSite', args: [] } as never);
    j.o.partie.envoyer({ type: 'fouillerLeSite', args: [berta.id, 'eviter-les-guetteurs'] } as never);
    j.sansDecision(null);
    expect(s().pendingCascade?.participants[0]?.actorId).toBe(berta.id);
  }), 120000);

  it('à Pahuax, un combat que le groupe n’a guère de chances de gagner le dit avant qu’il ne l’engage (MyEdO/game#7967)', () => avec(PRETS[0].id, (j, s) => {
    const { flow } = conteur(j, s, 'envie_riche');
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: 'pahuax' } } }] } as never);
    j.o.partie.envoyer({ type: 'entrerAuSite', args: [] } as never);
    const note = () => enScene(s())!.conversation?.reponses.find((r) => r.id === 'eviter-les-guetteurs/combat')?.note;
    expect(note()).toBe(t('prevision.perdu'));
  }), 120000);

  it.each([['r1', 'deux rations'], ['r2', 'une journée à tirer la corde']])('à Pahuax, Gisella montre au groupe comment passer derrière les guetteurs, contre %s : %s (MyEdO/game#7967)', (reponse) => avec(PRETS[0].id, (j, s) => {
    const { parler, clore, flow } = conteur(j, s, 'envie_riche');
    flow({ type: 'ops', on: 'groupe', ops: [{ op: 'giveTrapping', objet: { id: 'ration' }, count: 2 }, { op: 'deplacerCompagnie', vers: { lieu: { id: 'pahuax' } } }] } as never);
    parler('skeggi-pahuax', 'gisella', 'r2', 'r-passage', reponse);
    clore();
    j.o.partie.envoyer({ type: 'entrerAuSite', args: [] } as never);
    const { conversation } = enScene(s())!;
    expect([conversation?.reponses.some((r) => r.id === 'eviter-les-guetteurs/combat'), conversation?.reponses.some((r) => r.id.startsWith('fouiller-la-cite') && !r.refus)]).toEqual([false, true]);
  }), 120000);

  it.each(PRETS.flatMap((p) => (['a', 'b'] as const).map((choix) => [p.nom, choix, p.id] as const)))('%s, réponse %s : l’affaire de son métier se confie, se règle et se dit, puis le niveau suivant de sa Carrière s’ouvre', (_, choix, id) => {
    avec(id, (j, s) => {
      const { parler, repondre, clore } = conteur(j, s, 'envie_riche');
      const { career, careerLevel } = s().party[0];
      const classe = entreeDe('careers', career, s().catalogue)!.class.id;
      const aux = (cle: string) => PAQUET.scenes.flatMap((sc) => sc.dialogues.flatMap((d) => (d.nodes.some((n) => n.choix.some((c) => c.id === cle && JSON.stringify(c).includes(classe))) ? [[sc.id, d.id] as const] : [])))[0];
      const but = () => s().objectives.find((o) => o.id === `le-metier-${classe}`)?.titre;
      const [chef, ici] = [aux('r-metier'), aux('r-metier-ici')];
      parler(...chef, 'r-metier', 'r1');
      const confie = but();
      expect(confie, 'le travail est au carnet').toBeTruthy();
      expect(s().party[0].passagesOuverts ?? {}).toEqual({});
      parler(...ici, 'r-metier-ici');
      if (!enScene(s())!.conversation!.reponses.some((r) => r.id === choix)) repondre('r1');
      repondre(choix);
      clore();
      expect(but(), 'reste à le dire').not.toBe(confie);
      parler(...chef, `r-metier-${choix}`);
      expect(but()).toBeUndefined();
      expect(s().party[0].passagesOuverts).toEqual({ [career!]: careerLevel! + 1 });
    });
  });

  it('chaque étape d’une Ambition que l’histoire franchit a quelqu’un, quelque part, qui la franchit', () => {
    const poses = new Set<string>();
    JSON.parse(JSON.stringify(PAQUET.scenes), (_, x) => {
      if (x?.type === 'setFlag') poses.add(x.flag);
      return x;
    });
    const attendus = PAQUET.narratif!.ambitions.flatMap((a) => a.etapes.flatMap((e) => (e.when?.kind === 'flag' ? e.when.expr.split(',').map((f) => [e.id, f]) : [])));
    expect(attendus.length).toBeGreaterThan(1);
    expect(attendus.filter(([, f]) => !poses.has(f))).toEqual([]);
  });

  /** Chaque fin du fourreau : ce qu'on répond à Aldegonde, si l'on aide Veit, puis à qui l'on donne le fourreau. */
  it.each([
    ['rendu à la négociante qui l’attend', 'r1', false, ['comptoir-du-negociant', 'aldegonde', 'r1'], 0],
    ['vendu à la négociante', 'r2', false, ['comptoir-du-negociant', 'aldegonde', 'r1'], 0],
    ['gardé', 'r2', false, ['comptoir-du-negociant', 'aldegonde', 'r2'], 3],
    ['donné au coursier pour sa sœur', 'r2', true, ['la-dent-d-or', 'veit', 'r1'], 0],
    ['rendu à l’homme-lézard', 'r1', false, ['skeggi-camp-des-skinks', 'oxitla', 'r-or'], 0],
  ] as const)('le Cimeterre, son fourreau %s : l’Ambition avance étape par étape jusqu’au prochain chapitre', (_, accord, aide, fin, restent) => {
    avec(PRETS[0].id, (j, s) => {
      const { parler, franchies } = conteur(j, s, 'envie_riche');
      const morceaux = () => s().party.flatMap((h) => h.items ?? []).filter((i) => i.trappingId === 'morceau-de-fourreau').reduce((n, i) => n + (i.qty ?? 1), 0);
      parler('comptoir-du-negociant', 'aldegonde', 'r1', 'r1', accord, 'r1');
      if (aide) parler('la-dent-d-or', 'veit', 'r1', 'r1', 'r1');
      parler('la-dent-d-or', 'solveig', 'r-gage', 'g1');
      expect(franchies('le-cimeterre')).toBe(1);
      parler('skeggi-pahuax', 'gisella', 'r-cale', 'c1');
      expect([franchies('le-cimeterre'), morceaux()]).toEqual([2, 3]);
      parler('chez-anselm', 'anselm', 'r1', 'a', 'r1');
      expect(franchies('le-cimeterre')).toBe(3);
      parler(fin[0], fin[1], fin[2]);
      expect([franchies('le-cimeterre'), morceaux()]).toEqual([4, restent]);
      expect(s().objectives.map((o) => o.id)).toContain('le-cimeterre-lame');
      expect(s().objectives.map((o) => o.id)).not.toContain('le-fourreau');
    });
  });

  const NES = 'skeggi-kedja-nes';
  const TOUR = 'skeggi-tour-d-eriksson';
  const [VENDU, LIBRE] = [['le-rachat'], ['la-tour']];
  /** « La chaîne » : ce qu'on fait au Keðja Nes, l'objectif qui en sort, puis comment le sterk rend sa liberté à qui il a acheté. */
  it.each([
    ['le garde le montre au sterk', {}, [[NES, 'dodvakt-du-nes', 'r1', 'r1', 'r1']], VENDU],
    ['la barque de Runa, sans un bruit', { discretion: 1 }, [[NES, 'osric', 'r1', 'r1', 'r9'], [NES, 'runa', 'r2', 'r1', 'r1', 'r1']], LIBRE],
    ['la barque de Runa, rattrapé', { discretion: 100 }, [[NES, 'runa', 'r2', 'r1', 'r1', 'r1']], VENDU],
    ['la serrure cassée d’un coup', { force: 1 }, [[NES, 'osric', 'r3', 'r1', 'r1']], LIBRE],
    ['la serrure qui tient, le collier changé, puis la barque', { force: 100, discretion: 1 }, [[NES, 'osric', 'r3', 'r1'], [NES, 'runa', 'r2', 'r1', 'r1', 'r1']], LIBRE],
    ['la bagarre gagnée', {}, [['nes_battu'], [NES, 'dodvakt-du-nes', 'r1']], LIBRE],
    ['la bagarre perdue', {}, [['duel_du_nes'], [NES, 'dodvakt-du-nes', 'r1']], VENDU],
  ] as const)('« La chaîne », %s : la route de la ville s’ouvre, et le collier finit par tomber', (_, des, pas, sorti) => {
    avec(PRETS[0].id, (j, s) => {
      const { flow, parler } = conteur(j, s, 'envie_riche', 'la-chaine');
      const refus = () => enScene(s())!.sorties.map((x) => x.depart.refus);
      const nes = lieuDuGroupe(s())!;
      const buts = () => s().objectives.map((o) => o.id);
      expect(refus().length).toBeGreaterThan(0);
      expect(refus(), 'chaque sortie dit pourquoi elle est fermée').not.toContain(null);
      poserLesDes(des);
      try {
        for (const [ici, ...reste] of pas) {
          if (reste.length) parler(ici, reste[0], ...reste.slice(1));
          else flow({ type: 'setFlag', flag: ici });
        }
      } finally {
        rendreLesDes();
      }
      expect(buts()).toEqual(expect.arrayContaining([...sorti]));
      expect(buts()).not.toContain('le-collier');
      if (sorti === VENDU) {
        parler(TOUR, 'hallvard', 'r1', 'r1');
        expect(buts()).toContain('l-oiseau');
        flow({ type: 'setFlag', flag: 'oiseau_pris' });
        parler(TOUR, 'hallvard', 'r1');
        expect(buts()).not.toContain('l-oiseau');
      }
      flow({ type: 'ops', on: 'groupe', ops: [{ op: 'deplacerCompagnie', vers: { lieu: { id: nes.id } } }] });
      j.o.partie.entrer({ scene: PAQUET.scenes.find((x) => x.id === NES)! });
      expect(refus(), 'la route de la ville').toContain(null);
    });
  });

  it('« La chaîne », le sterk rend sa liberté contre l’argent qu’il a payé ; qui n’a rien fait la veille est vendu au matin', () => {
    avec(PRETS[0].id, (j, s) => {
      const { parler } = conteur(j, s, 'envie_riche', 'la-chaine');
      const buts = () => s().objectives.map((o) => o.id);
      expect(buts()).toContain('le-collier');
      j.nuit(null);
      const [heros] = s().party;
      for (const [quoi, choix] of [['couchage', 'dehors'], ['pitance', 'rien']]) j.o.partie.envoyer({ type: 'fenetreChoisir', args: ['repos', quoi, choix, heros.id] } as never);
      j.o.partie.envoyer({ type: 'fenetreValider', args: ['repos'] } as never);
      jouerLesGestesAttendus(j.o, [], {}, () => null);
      expect(buts()).toEqual(expect.arrayContaining(VENDU));
      parler(TOUR, 'hallvard', 'r2', 'r1', 'r1');
      expect(buts()).toEqual(expect.arrayContaining(LIBRE));
      expect(buts()).not.toContain('le-rachat');
    });
  });

  type Pas = readonly [scene: string, dialogue: string, ...reponses: string[]] | readonly [indicateur: string];

  /** « La mission » : ce que Klara obtient, comment Gudda rend la chapelle, puis ce qui en reste : l'argent de Klara en couronnes, les cochons. */
  const [QUARTIER, GUTTER, CHAPELLE] = ['skeggi-quartier-des-etrangers', 'skeggi-blood-gutter', 'la-chapelle'];
  it.each([
    ['dite morte, un hangar payé', {}, [[GUTTER, 'klara', 'r1', 'r1', 'r1'], [CHAPELLE, 'gudda', 'r1', 'r1']], 8 - 2, false],
    ['de retour un jour par semaine, une prière pour Bolli', { charme: 1 }, [[GUTTER, 'klara', 'r1', 'r3', 'r1'], [CHAPELLE, 'gudda', 'r2', 'r1', 'r1']], 8, false],
    ['qui refuse puis dénoncée, les cochons gardés', { charme: 100 }, [[GUTTER, 'klara', 'r1', 'r3', 'r1'], [GUTTER, 'klara', 'r2', 'r1'], [CHAPELLE, 'gudda', 'r2', 'r1'], [CHAPELLE, 'gudda', 'r4', 'r1']], 0, true],
    ['dite morte, la bagarre gagnée', {}, [[GUTTER, 'klara', 'r1', 'r1', 'r1'], ['duel_de_la_chapelle'], ['gudda_battue'], [CHAPELLE, 'gudda', 'r1']], 8, false],
    ['dite morte, la bagarre perdue', {}, [[GUTTER, 'klara', 'r1', 'r1', 'r1'], ['duel_de_la_chapelle'], [CHAPELLE, 'gudda', 'r1']], 8, true],
  ] as const)('« La mission », Klara %s : la chapelle rouvre, et Silemon répond à qui vient de la part de Gudda', (_, des, pas, couronnes, cochons) => {
    avec(PRETS.find((p) => p.carriere.startsWith('pretre'))!.id, (j, s) => {
      const { flow, parler, repondre } = conteur(j, s, 'envie_riche', 'la-mission');
      const buts = () => s().objectives.map((o) => o.id);
      const bourse = () => toBrass(bourseOf(s().party[0]));
      const avant = bourse();
      expect(buts()).toContain('klara');
      parler(QUARTIER, 'porteuse', 'r1', 'r1');
      poserLesDes(des);
      try {
        for (const [ici, ...reste] of pas) {
          if (reste.length) parler(ici, reste[0], ...reste.slice(1));
          else flow({ type: 'setFlag', flag: ici });
        }
      } finally {
        rendreLesDes();
      }
      repondre('r1');
      expect(buts()).toContain('la-tour');
      expect(buts()).not.toContain('la-chapelle');
      expect(bourse() - avant).toBe(couronnes * 240);
      expect(s().scene!.entities.some((e) => e.id === 'cochon-1'), 'les cochons').toBe(cochons);
      parler('skeggi-kings-hill', 'silemon', 'r2', 'r1', 'r1');
    });
  });

  const CULTE: readonly Pas[] = [
    ['skeggi-tour-d-eriksson', 'sigrun', 'r1', 'r1', 'r1'],
    ['skeggi-kings-hill', 'silemon', 'r2', 'r1', 'r1'],
    ['skeggi-kings-hill', 'gerd', 'r-boite', 'b2'],
    ['skeggi-kings-hill', 'dagny', 'r1', 'r1'],
    ['la-cahute-d-asa', 'asa', 'r1', 'r1', 'r9'],
  ];
  const REVE: readonly Pas[] = [
    ['chez-remedios', 'remedios', 'r1', 'r1', 'r1'],
    ['lits-de-gudrun', 'pensionnaire', 'e2'],
    ['skeggi-taudis', 'kari', 'r-reve', 'k2'],
    ['cast-away-salle', 'deserteur', 'r-reve', 'd2'],
  ];
  const ESCALIER: Pas = ['skeggi-pahuax', 'gisella', 'r-escalier'];
  const LE_RACONTER: Pas = ['chez-remedios', 'remedios', 'r1'];
  const REGRET: readonly Pas[] = [
    ['skeggi-corpse-reef', 'ragnhild', 'r1', 'r1'],
    ['skeggi-corpse-reef', 'eirik', 'e3', 'r1'],
    ['skeggi-kedja-nes', 'osric', 'r-regret', 'r1', 'r9'],
  ];
  const ENCHAINE: Pas = ['skeggi-kedja-nes', 'osric', 'r-place', 'r1'];
  const LA_NUIT: Pas = ['skeggi-corpse-reef', 'ragnhild', 'r1', 'r1'];

  /** Chaque fin des trois autres grandes Ambitions, sans un seul jet : ce qu'on y répond, puis l'objectif du prochain chapitre. */
  it.each([
    ['le culte du palais, dit à Sigrun', 'envie_nom', 'le-culte', [...CULTE, ['skeggi-tour-d-eriksson', 'sigrun', 'r1', 'r1']]],
    ['le culte du palais, le nom de Harl su avant qu’on le cherche', 'envie_nom', 'le-culte', [['ami_du_sterk'], CULTE[1], ['skeggi-kings-hill', 'gerd', 'r5', 'r1'], CULTE[0], ...CULTE.slice(3), ['skeggi-tour-d-eriksson', 'sigrun', 'r1', 'r1']]],
    ['le culte du palais, le nom de Harl dit par Gerd sans qu’on le lui demande', 'envie_nom', 'le-culte', [CULTE[0], CULTE[1], ['skeggi-kings-hill', 'gerd', 'r5', 'r1'], ...CULTE.slice(3), ['skeggi-tour-d-eriksson', 'sigrun', 'r1', 'r1']]],
    ['le culte du palais, dénoncé à la garde', 'envie_nom', 'le-culte', [...CULTE, ['skeggi-kings-hill', 'gerd', 'r-medaille', 'r1']]],
    ['le culte du palais, tu contre l’or du conseiller', 'envie_nom', 'le-culte', [...CULTE, ['skeggi-kings-hill', 'harl', 's1', 'r1']]],
    ['le culte du palais, vendu à l’agent de Harald', 'envie_nom', 'le-culte', [...CULTE.slice(0, 2), ['eureka', 'sverri', 'r1', 'r1', 'r9'], ...CULTE.slice(2), ['eureka', 'sverri', 'v1', 'r9']]],
    ['la voix du rêve, à qui l’on dit son nom', 'envie_secret', 'la-source', [...REVE, [...ESCALIER, 'r1', 'p5', 'r1', 'v1', 'r1'], LE_RACONTER]],
    ['la voix du rêve, brisée par la fiole du prêtre', 'envie_secret', 'la-source', [...REVE, ['lits-de-gudrun', 'matias', 'm2', 'r1', 'r9'], [...ESCALIER, 'r1', 'p5', 'r1', 'v3', 'r1'], LE_RACONTER]],
    ['la voix du rêve, brisée à la main', 'envie_secret', 'la-source', [...REVE, [...ESCALIER, 'r1', 'p5', 'r1', 'v4', 'r1'], LE_RACONTER]],
    ['le navire noir, ses chaînes ouvertes', 'envie_rentrer', 'la-coque-noire', [...REGRET, ENCHAINE, [...LA_NUIT, 'c1', 'r1']]],
    ['le navire noir, brûlé', 'envie_rentrer', 'la-coque-noire', [...REGRET, ['skeggi-quartier-des-marchands', 'thrund', 'r-regret', 't2'], [...LA_NUIT, 'c2', 'r1']]],
    ['le navire noir, son livre volé', 'envie_rentrer', 'la-coque-noire', [...REGRET, ENCHAINE, [...LA_NUIT, 'c3', 'r1']]],
  ] as const satisfies readonly (readonly [string, string, string, readonly Pas[]])[])('%s : l’Ambition avance étape par étape jusqu’au prochain chapitre', (_, envie, ambition, pas) => {
    avec(PRETS[0].id, (j, s) => {
      const { flow, parler, franchies } = conteur(j, s, envie);
      expect(enScene(s())!.chapitre, 'tant que quelqu’un attend, rien n’est fini').toBeNull();
      for (const [ou, dialogue, ...reponses] of pas) {
        if (dialogue === undefined) flow({ type: 'setFlag', flag: ou });
        else parler(ou, dialogue, ...reponses);
      }
      expect(s().dialogue, 'chacun a dit ce qu’il avait à dire').toBeFalsy();
      const etapes = PAQUET.narratif!.ambitions.find((a) => a.id === ambition)!.etapes;
      expect(franchies(ambition), 'toutes les étapes, sauf celle du prochain chapitre').toBe(etapes.length - 1);
      const { chapitre } = enScene(s())!;
      expect([chapitre?.id, chapitre?.faites.length], 'la page de fin s’ouvre, une ligne par étape franchie').toEqual([ambition, etapes.length - 1]);
      expect(s().objectives.length, 'un objectif mène plus loin').toBeGreaterThan(0);
    });
  });
});
