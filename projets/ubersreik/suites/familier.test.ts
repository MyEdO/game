// @vitest-environment jsdom
/** Un sorcier et son familier à la page joueur d'Ubersreik : la fiche de la bête s'ouvre depuis les possessions de son
 *  maître, ses PX s'y dépensent et s'y reçoivent ; elle joue son tour à la rencontre d'un quartier. #7465 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cliquer, PLAQUE_DE_LA_FENETRE } from '../../../hotes/pions/ecranDeCombat.testkit';
import { recruterUnPretire } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { joueurDeCampagne } from '../../../hotes/pions/joueurDeCampagne';
import type { PartieAuGroupe } from '../../../src/hote/partie';
import type { PartieDeCampagne } from '../../../src/hote/partieDeCampagne';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { newDraft, withCareer, withSpecies } from '../../../src/noyau/creation/brouillon';
import { brouillonAuxJets } from '../../../src/noyau/creation/remplir.testkit';
import { jeuBranche } from '../../../src/noyau/branchement';
import { flowFromEffects, porteurParId } from '../../../src/noyau/index';
import { ecrireActeur } from '../../../src/noyau/monde/combatants';
import { contenu } from '../contenu';
import { VIE_DE_LA_PAGE } from '../../../hotes/pions/page';
import { partie } from '../partie';

const SECTIONS = '[data-piece="sections-du-heros"]';
const MAITRE = 'mage';
const PX = 300;
const DON = 100;
const QUARTIER = 'marktplatz';

/** La page joueur ouverte à la Marktplatz, son groupe parti : un pré-tiré et un sorcier, à qui l'histoire donne des PX et un chien
 *  et fait naître un familier de combat. */
function partieDuSorcier() {
  let o: PartieAuGroupe;
  const campagne: PartieDeCampagne = { ...partie, ouvrir: (...entrees) => (o = partie.ouvrir(...entrees)) };
  const section = document.createElement('section');
  document.body.append(section);
  joueurDeCampagne(campagne, contenu, null, () => {}, () => 1, [], VIE_DE_LA_PAGE).depuisLaCarte(section, QUARTIER, 'La Marktplatz', () => {});
  const $ = (sel: string) => section.querySelector<HTMLElement>(sel);
  const clic = (sel: string) => {
    expect($(sel), sel).toBeTruthy();
    cliquer($(sel)!);
    expect($('.refus[role="alert"]')?.textContent ?? null, `refus après ${sel}`).toBeNull();
  };
  recruterUnPretire(section);
  const etat = () => o.partie.etat();
  const brouillon = brouillonAuxJets(withCareer(withSpecies(newDraft(1, etat().catalogue), 'humains-reiklander'), 'sorcier'), 'presentation', etat().catalogue);
  etat().recruterLeHeros({ brouillon, id: MAITRE });
  clic('[data-geste=commencer]:enabled');
  /** Joue les `effets` de l'histoire hors de l'écran du lieu, qui tient la main, jusqu'à leur dernière fenêtre. */
  const conter = (...effets: NonNullable<Parameters<typeof flowFromEffects>[0]>) => {
    o.partie.envoyer({ type: 'fenetreFermer', args: ['ecranDuLieu'] });
    expect(o.partie.jouerLeFlowDeScene({ flow: flowFromEffects(effets) }).refus).toBeUndefined();
    draineCascade(etat);
    o.partie.envoyer({ type: 'ouvrirLeLieu', args: [] });
  };
  conter(
    { type: 'givePossession', nature: 'bete', ref: { id: 'chien', type: 'creature' }, heroId: MAITRE },
    { type: 'ops', on: 'heros', heroId: MAITRE, ops: [{ op: 'px', amount: PX }, { op: 'naitreLeFamilier', creation: { creature: { id: 'familier-de-combat' }, domain: { id: 'feu' }, traits: [] } }] },
  );
  const uid = (ref: string) => etat().possessions.find((p) => p.nature === 'bete' && 'id' in p.ref && p.ref.id === ref)!.uid;
  return { conter, $, clic, etat, familier: uid('familier-de-combat'), chien: uid('chien') };
}

describe('le familier d’un sorcier à la page joueur d’Ubersreik (#7465)', () => {
  poserLEcranDeJsdom();
  afterEach(() => { vi.useRealTimers(); document.body.replaceChildren(); });

  it('le maître ouvre à ses possessions le dossier de son chien et la fiche de son familier, lui donne des PX, y achète une Compétence et revient', () => {
    const { $, clic, etat, familier, chien } = partieDuSorcier();
    const bete = () => porteurParId(etat(), familier)!;
    const maitre = () => etat().party.find((h) => h.id === MAITRE)!;
    const ouvrirLesPossessions = () => clic(`${SECTIONS} [data-a="onglet"][data-k="section/possessions"]`);
    clic(`[data-id="fiche/${MAITRE}"]`);
    ouvrirLesPossessions();
    expect([...document.querySelectorAll('[data-groupe="biens"] .n')].map((n) => (n as HTMLElement).dataset.texte)).toEqual(['Chien', 'Familier de combat']);
    clic(`[data-groupe="biens"] [data-id="dossier/${chien}"]`);
    expect($('[data-zone="fiche.objet"]')?.dataset.id, 'le dossier du chien').toBe(`dossier/${chien}`);
    clic('[data-piece="fermer"]');
    expect($('[data-groupe="biens"]'), 'les possessions du maître, au retour').toBeTruthy();

    clic(`[data-groupe="biens"] [data-id="fiche/${familier}"]`);
    const FAMILIER = 'Familier de combat';
    const ecrit = [...$('[data-place="identite-du-heros/nom"]')!.children].map((e) => e.textContent);
    expect(ecrit, 'le nom, dit une fois').toEqual([FAMILIER]);
    clic('[data-piece="identite-du-heros"] [data-id="carriere"]');
    expect($('.chose-ouverte')?.textContent, 'la carrière, ouverte par le nom').toContain('Nouvellement créé');

    const px = maitre().xp!;
    $('[data-id="donner-des-px"] input')!.setAttribute('value', String(DON));
    clic('[data-id="donner-des-px"] [data-a="formulaire"]');
    expect([maitre().xp, bete().xp]).toEqual([px - DON, DON]);

    clic(`${SECTIONS} [data-a="onglet"][data-k="section/competences"]`);
    const avances = () => bete().skills.reduce((n, s) => n + s.advances, 0);
    const avant = avances();
    clic(`${SECTIONS} .termes [data-id="acheter"]:enabled`);
    expect(avances(), 'une Augmentation').toBe(avant + 1);
    expect(bete().xp, 'payée de ses PX').toBeLessThan(DON);
    expect($('[data-id="experience"]')?.textContent).toContain(String(bete().xp));

    clic('[data-id="proprietaire"]');
    expect($('[data-texte="nom"]')?.textContent, 'la fiche du maître').toBe(maitre().label);

    ouvrirLesPossessions();
    clic(`[data-groupe="biens"] [data-id="dossier/${familier}"]`);
    const traits = [...document.querySelectorAll<HTMLElement>('.arme.trait')];
    expect(traits.filter((e) => !e.querySelector('.vignette svg')?.innerHTML.trim()).map((e) => e.textContent), 'aucune vignette vide').toEqual([]);
    const cree = traits.find((e) => e.querySelector('.nom-propre')?.textContent === 'Familier créé')!;
    expect(cree.querySelectorAll('.prose').length, 'ses paragraphes').toBeGreaterThan(1);
    expect([cree.querySelector('.prose i')?.textContent, cree.textContent!.includes('*')]).toEqual(['Empoisonné, Exténué, Hémorragique :', false]);
  }, 120000);

  it('à la rencontre de la Marktplatz, le familier est au plateau et joue son tour par les boutons de la page', () => {
    vi.useFakeTimers();
    const { $, clic, conter, familier } = partieDuSorcier();
    conter({ type: 'ops', on: 'groupe', ops: [
      { op: 'changerDeFaction', faction: { id: 'gangs-du-baron' } },
      { op: 'poserAttitude', faction: { id: 'gangs-du-baron' }, relation: { faction: { id: 'chasseurs-de-primes' }, attitude: 'guerre' } },
    ] });
    // Il vit jusqu'à son tour : les autres bandes ne savent plus viser.
    jeuBranche()!.set((s) => ecrireActeur(s, s.compagnies.filter((c) => c.id !== s.compagnieDuGroupe).flatMap((c) => c.reserve.map((m) => m.heros.id)),
      (c) => ({ ...c, characteristics: { ...c.characteristics, 'capacite-de-combat': 1, 'capacite-de-tir': 1 } })));
    clic('[data-tour]:enabled');
    vi.runAllTimers();
    for (let n = 0; n < 60 && $('.combat')!.hidden; n++) {
      clic(['jetValider', 'jetLancer', 'fenetreValider'].map((v) => `.vue [data-jeu*="${v}"]:enabled`).find($)!);
      vi.runAllTimers();
    }
    const pion = () => $(`.combat .pion[data-id="${familier}"]`);
    const aSonTour = () => !!pion()?.classList.contains('actif');
    /** Presse la fenêtre ouverte, sinon la fin du tour, jusqu'à ce que `fini` le dise. */
    const presserJusqua = (fini: () => boolean) => {
      for (let n = 0; n < 200 && !fini(); n++) {
        cliquer(($(PLAQUE_DE_LA_FENETRE) ?? $('.combat [data-zone="fenetre.gestes"] [data-jeu]') ?? $('.combat [data-id="fin-de-tour"]'))!);
        vi.runAllTimers();
      }
    };
    const jouable = () => $('.combat .case.jouable[data-jeu]');
    presserJusqua(() => aSonTour() && !!jouable());
    expect(aSonTour(), 'au plateau, à son tour').toBe(true);
    const place = () => [pion()!.dataset.px, pion()!.dataset.py];
    const avant = place();
    const { cle } = jouable()!.dataset;
    cliquer($(`.combat .case.jouable[data-cle="${cle}"]`)!);
    vi.runAllTimers();
    expect(place(), 'déplacé').not.toEqual(avant);
    presserJusqua(() => !aSonTour());
    expect(aSonTour(), 'son tour rendu').toBe(false);
  }, 120000);
});
