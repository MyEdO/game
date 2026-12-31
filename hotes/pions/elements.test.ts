// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { narratif } from '../../src/noyau/monde/clues.fixture';
import { revealClue } from '../../src/noyau/monde/clues';
import { zonesDeLEtat } from '../../src/hote/ecran.testkit';
import { entite, puce, type Entite } from '../../src/hote/elements';
import { jouerLeJeu, type PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { monterLaGestion } from './pageDeGestion';
import { type ZonesDeLEcran } from '../../src/hote/ecran/zones';
import { composerLeJeu } from '../../src/hote/catalogue';
import { tenueDesJetons } from '../../src/hote/partie';
import { partieAuBourg } from '../../src/noyau/auBourg.testkit';
import type { DessinsDeLHote } from '../kit/elements';

/** Les dessins de l'hôte de test, vides. */
const DESSINS: DessinsDeLHote = { icone: () => ({ svg: '' }), fond: () => '', paysage: () => '', portrait: () => '', motifs: { largeur: 1, hauteur: 1, dessins: {} }, decor: { largeur: 1, hauteur: 1 } };

/** La partie au bourg (`partieAuBourg`), telle que l'hôte la tient. */
function auBourg(...o: Parameters<typeof partieAuBourg> extends [unknown, ...infer R] ? R : never): PartieDeLHote {
  const partie = partieAuBourg(composerLeJeu({ regles: {} }), ...o);
  return { partie, jetons: tenueDesJetons(partie), lignes: 0, jour: null };
}

/** La vie de la page d'un test : ses écouteurs du document partent avec elle. */
let vie = new AbortController();
afterEach(() => {
  vie.abort();
  vie = new AbortController();
});

/** La page de gestion au lieu ouvert de `auBourg` : `lieu(zones)`, la vue de son écran, une ligne au journal, `zones` par-dessus. */
function pageDuLieu() {
  const zones = { ...zonesDeLEtat(auBourg().partie.etat()), 'journal.lignes': [{ type: 'ligne' as const, id: 'journal/0', ton: 'neutre' as const, texte: 'Il pleut.', detail: null, touche: null }] };
  const racine = document.createElement('div');
  return {
    racine, page: monterLaGestion(racine, DESSINS, vie.signal, () => {}),
    lieu: (autres: Partial<ZonesDeLEcran> & { 'journal.lignes'?: typeof zones['journal.lignes'] } = {}) => ({ type: 'panneau' as const, monde: null, disposition: 'ecranDuLieu', refus: null, zones: { ...zones, ...autres } }),
  };
}

describe('le lieu et le carnet joués aux clics dans la page de gestion (#5205)', () => {
  /** Le panneau du volet montré au lieu : sa clé, « <lieu>/<volet> », et son défilement. */
  const corpsDuVolet = (racine: HTMLElement) => racine.querySelector<HTMLElement>('.gs-au-lieu .gs-corps')!;
  const volet = (racine: HTMLElement) => corpsDuVolet(racine).dataset.cle?.split('/').pop();
  const presser = (racine: HTMLElement, selecteur: string) => racine.querySelector<HTMLElement>(selecteur)!.click();

  it('au lieu, le journal s’ouvre et se referme ; sans ligne, le lieu montre ce qu’on y fait (#7025)', () => {
    const { racine, page, lieu } = pageDuLieu();
    page.afficher(lieu());
    expect(volet(racine)).toBe('surPlace');
    presser(racine, '[data-volet="journal"]');
    expect([volet(racine), corpsDuVolet(racine).textContent]).toEqual(['journal', expect.stringContaining('Il pleut.')]);
    page.afficher(lieu({ 'journal.lignes': [] }));
    expect(volet(racine), 'un journal vide').toBe('surPlace');
    page.afficher(lieu());
    presser(racine, '[data-volet="journal"]');
    expect(volet(racine), 'refermé').toBe('surPlace');
  });

  it('au lieu, une entrée neuve du carnet se dit une fois ; celles d’une autre partie ne se disent pas, et son carnet ne reste pas ouvert (#7025)', () => {
    const { racine, page, lieu } = pageDuLieu();
    const dit = () => racine.querySelector('.gs-au-lieu')?.textContent?.includes('Inscrit au carnetLa chasse') ?? null;
    const tenu = { 'carnet.titre': [entite('carnet', 'Carnet', [])], 'carnet.affaires': [entite('objectif/chasse', 'La chasse', [])] };
    page.afficher(lieu());
    page.afficher(lieu(tenu));
    expect(dit()).toBe(true);
    presser(racine, '[data-a="carnet"][data-id="objectif/chasse"]');
    expect(racine.querySelector('.gs-au-lieu'), 'le carnet couvre le lieu').toBeNull();
    page.afficher({ type: 'repos', refus: null });
    page.afficher(lieu(tenu));
    expect(dit(), 'une autre partie ouverte').toBe(false);
  });

  it('au lieu, une étape franchie puis l’Ambition accomplie se disent une fois chacune, « Lire » ouvre leur page ; une vue sans lieu ni carnet, entre deux, ne les redit pas (MyEdO/game#7459)', () => {
    const { racine, page, lieu } = pageDuLieu();
    const nouvelles = () => ['Étape franchieTrouver la cité', 'Ambition accomplieDécouvreur'].filter((n) => racine.querySelector('.gs-au-lieu')!.textContent!.includes(n));
    const carnet = (...elements: Entite['elements']) => lieu({ 'carnet.titre': [entite('carnet', 'Carnet', [])], 'carnet.affaires': [entite('objectif/decouvreur', 'Découvreur', elements)] });
    const etapes = [entite('etape/a', 'Trouver la cité', [puce('franchie', 'Franchie', null)]), entite('etape/b', 'La cartographier', [])];
    page.afficher(carnet(entite('etape/a', 'Trouver la cité', []), etapes[1]));
    expect(nouvelles(), 'à l’ouverture').toEqual([]);
    page.afficher(carnet(...etapes));
    expect(nouvelles()).toEqual(['Étape franchieTrouver la cité']);
    page.afficher({ ...lieu(), disposition: 'fenetreModale' });
    page.afficher(carnet(...etapes));
    expect(nouvelles(), 'après un Test joué au lieu').toEqual([]);
    page.afficher(carnet(...etapes, puce('accomplie', 'Accomplie', null)));
    expect(nouvelles()).toEqual(['Ambition accomplieDécouvreur']);
    presser(racine, '[data-a="carnet"][data-id="objectif/decouvreur"]');
    expect(racine.querySelector('[data-id="objectif/decouvreur"]')?.getAttribute('aria-pressed')).toBe('true');
  });

  it('au lieu, le panneau garde son défilement d’un dessin à l’autre ; il repart du haut à un autre volet (MyEdO/game#7392)', () => {
    const { racine, page, lieu } = pageDuLieu();
    const haut = (dessiner: () => void) => {
      const avant = corpsDuVolet(racine);
      avant.scrollTop = 120;
      dessiner();
      expect(corpsDuVolet(racine), 'témoin : redessiné').not.toBe(avant);
      return corpsDuVolet(racine).scrollTop;
    };
    page.afficher(lieu());
    expect(haut(() => page.afficher(lieu())), 'même lieu, même volet').toBe(120);
    expect(haut(() => presser(racine, '[data-volet="journal"]')), 'un autre volet').toBe(0);
    expect(haut(() => page.afficher(lieu())), 'le journal, redessiné').toBe(120);
  });

  it('au lieu, la consigne de l’étape et les gestes de la page restent à l’écran (#7025)', () => {
    const { racine, page, lieu } = pageDuLieu();
    page.afficher({ ...lieu(), etape: { objectif: 'Tenir la côte', aide: 'Envoyez vos colons.', dessiner: () => {} }, auLieu: { sortie: { nom: 'Sortir', attrs: 'data-page' }, nouvelles: [] } });
    expect(racine.querySelector('.gs-au-lieu')!.textContent).toContain('Tenir la côteEnvoyez vos colons.');
    expect(racine.querySelector('.gs-au-lieu [data-page]')).not.toBeNull();
  });

  it('le carnet s’ouvre par son geste au lieu, montre les pistes et pièces révélées, transmet les clics de lecture et d’épingle et se ferme (#4411, #7160)', () => {
    const dossier = structuredClone(narratif);
    dossier.documents.push({ id: 'pli', titre: 'Pli du soir', prose: 'Le rendez-vous est à minuit.' });
    const [indice, cache] = dossier.indices;
    indice.stades[0].documentId = 'pli';
    const o = auBourg({ campaignNarratif: dossier, clues: revealClue({}, indice, 0) });
    const racine = document.createElement('div');
    const page = monterLaGestion(racine, DESSINS, vie.signal, () => {});
    const afficher = () => page.afficher({ type: 'panneau', monde: null, disposition: 'ecranDuLieu', refus: null, zones: zonesDeLEtat(o.partie.etat(), null) });
    page.brancher((jeu) => {
      jouerLeJeu(o, jeu, null);
      afficher();
    });
    afficher();
    expect(racine.querySelector('.gs-carnet'), 'fermé, le carnet n’est que son geste').toBeNull();
    presser(racine, '[data-a="carnet"]');
    const affaire = () => racine.querySelector<HTMLElement>('.gs-carnet .gs-panneau:last-of-type')!;
    expect(affaire().textContent).toContain(indice.titre);
    expect(affaire().textContent).not.toContain(cache.titre);
    expect(affaire().textContent).not.toContain(indice.stades[1].prose);
    expect(affaire().querySelector('.gs-indice')?.textContent).toContain('Le rendez-vous est à minuit.');
    expect(racine.querySelector('.gs-carnet [data-cle="rail"]')?.textContent).toContain('Pli du soir');
    const z = zonesDeLEtat(o.partie.etat(), null);
    const lu = z['carnet.affaires'].flatMap((a) => a.elements).find((x) => x.type === 'entite' && x.id === `indice/${indice.id}`);
    const titre = lu?.type === 'entite' ? lu.elements.find((x) => x.type === 'ligne' && x.id.startsWith('titre/')) : undefined;
    expect(titre?.type === 'ligne' && titre.page, 'le titre du stade lu porte le document qu’il nomme').toEqual(z['carnet.documents'].find((d) => d.id === 'document/pli'));
    affaire().querySelector<HTMLElement>('.gs-indice .gs-outil[data-jeu]')!.click();
    expect(o.partie.etat().clues[indice.id].épinglé).toBe(true);
    affaire().querySelector<HTMLElement>('footer .gs-outil[data-jeu]')!.click();
    expect(affaire().querySelector('footer'), 'lue, l’affaire n’offre plus sa lecture').toBeNull();
    presser(racine, '[data-a="fermer-panneau"]');
    expect(racine.querySelector('.gs-carnet')).toBeNull();
    expect(racine.querySelector('.gs-au-lieu [data-a="carnet"]')).not.toBeNull();
  });
});
