// @vitest-environment jsdom
/** Un objet que le groupe n'a pas identifié ne montre de lui, à aucun écran, que ce qu'on en sait ; ce qu'un Test apprend s'y
 *  montre. ADE II 21 l.41-52 ; LDB 10 l.334 ; LDB 59 l.41 ; MyEdO/game#7305 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { idsDeTest } from '../../src/engine/idsDeTest.testkit';
import { identifierLObjet, jaugerLObjet, soupconner, toutApprendre } from '../../src/engine/items/connaissance';
import { itemFromGive } from '../../src/engine/items/don';
import { recomputeLoadout } from '../../src/engine/items/armesDuPorteur';
import type { ItemInstance } from '../../src/engine/types';
import { comptoirEnScene, REGARD_NEUF } from '../../src/hote/comptoirEnScene';
import { zonesDeLEcran } from '../../src/hote/ecran/ensemble';
import { zonesDeLaFiche } from '../../src/hote/fiche';
import { ficheEnScene } from '../../src/hote/ficheEnScene';
import { fenetreADessiner } from '../../src/hote/gestes';
import { projeter } from '../../src/hote/projection';
import { texteAuJournal } from '../../src/hote/journal';
import { fixtureText } from '../../src/i18n/fixtureText';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../../src/noyau/banc.testkit';
import { ID_DE_LA_COMPAGNIE_DU_GROUPE } from '../../src/noyau/compagnies';
import { applyEffectsLoot } from '../../src/noyau/effets/effets';
import { gestesDeLObjet } from '../../src/noyau/gestesDeLObjet';
import { rendreLaFiche } from '../texte/vue';
import { comptoirDeScene } from './comptoirDeScene';
import { ficheDeScene } from './ficheDeScene';
import { ficheDuHeros } from './fiche';
import type { DessinsDeLHote } from './elements';

const DESSINS = { icone: () => ({ trace: '' }), portrait: (id: string) => `<i>${id}</i>`, figurine: () => '', table: () => null } as unknown as DessinsDeLHote;
/** Ce que les deux objets du banc taisent : la magie et la Particularité de la lame ; le nom, le genre et le coût de l'artefact. */
const SECRETS = /plaies atroces|vampirique|Loup|de-plaies-atroces|cape-du-loup|magique|Coût de fabrication|artefacts/i;

const don = (trappingId: string, qualities: string[], uid: string): ItemInstance => ({ ...itemFromGive({ trappingId, qualities, identified: false }, idsDeTest), uid });

/** Anna, qui tient une lame magique au Défaut Laid et porte un artefact du catalogue, ni l'un ni l'autre identifiés, `apprendre` joué dessus. */
function banc(apprendre: (o: { lame: ItemInstance; cape: ItemInstance }, h: ReturnType<typeof combattantDeTest>) => void = () => undefined): Banc {
  const b = ouvrirLeBanc({ catalogue: catalogueDuBanc() });
  const lame = don('epee', ['de-plaies-atroces', 'objet-vampirique', 'laid'], 'lame'), cape = don('cape-du-loup', [], 'cape');
  lame.magieEndormie = { category: 'qualities', id: 'objet-vampirique' };
  const h = combattantDeTest({ id: 'anna', label: 'Anna', camp: 'groupe', items: [{ ...lame, equipped: true }, { ...cape, equipped: true }], loadouts: [{ id: 'l', main: 'lame' }], activeLoadoutId: 'l' });
  apprendre({ lame: h.items![0], cape: h.items![1] }, h);
  recomputeLoadout(h, b.getState().catalogue);
  b.setState({ party: [h], screen: 'campaign' });
  return b;
}
/** La fiche en scène ouverte à `objet`, telle que la page la dessine. */
function pageDeLObjet(b: Banc, objet: string): HTMLElement {
  const s = b.getState(), ouverte = { porteur: 'anna', objet }, page = document.createElement('main');
  page.innerHTML = ficheDeScene({ zones: zonesDeLaFiche(s, ouverte), scene: ficheEnScene(s, ouverte)!, onglet: 'possessions', objet, pressee: true, deroule: '', refus: null }, DESSINS);
  return page;
}
const texteDuVolet = (b: Banc, objet: string): string => pageDeLObjet(b, objet).querySelector('.gs-a-droite')!.textContent!;

describe('un objet non identifié tait ce que le groupe ignore', () => {
  it('à la fiche : elle le dit non identifié, montre l’aspect qui se voit, ni la magie, ni son sommeil, ni le nom de l’artefact', () => {
    const b = banc();
    const lame = texteDuVolet(b, 'lame');
    expect(lame).toContain('Non identifié : il peut cacher des Qualités.');
    expect(lame).toContain('Laid');
    expect(lame).not.toContain('Sa magie dort');
    expect(pageDeLObjet(b, 'cape').querySelector('.gs-a-droite')!.textContent).toContain('Objet insolite');
    for (const objet of ['lame', 'cape', 'arme/0']) expect(pageDeLObjet(b, objet).innerHTML, objet).not.toMatch(SECRETS);
  });

  it('à tous les écrans et dans leurs données : fiche, comptoir, butin, journal, hôte texte', () => {
    const b = banc();
    b.setState({ merchant: {
      entityId: 'forgeron', compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, archetype: 'armurier', settlement: 'ville', stock: [], buyMarkup: 1, resaleRate: 0.5, cart: [],
      bargainBuy: null, bargainSell: null, bargainLocked: false, pendingDistribution: null,
    } });
    const comptoir = (['vendre', 'reparer'] as const).flatMap((mode) => [null, 'lame', 'cape'].flatMap((choisi) => ['surSoi', null].map((onglet) => comptoirEnScene(b.getState() as never, { ...REGARD_NEUF, mode, onglet, choisi })!)));
    b.setState({ merchant: null });
    applyEffectsLoot(b.getState, b.setState, [
      { type: 'giveTrapping', objet: { id: 'cape-du-loup' }, identified: false }, { type: 'giveTrapping', objet: { id: 'epee' }, qualities: ['de-plaies-atroces'], identified: false },
    ], fixtureText('Coffre'));
    const s = b.getState();
    const ecran = (objet: string) => zonesDeLEcran(s, projeter(s, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(s), { fiche: { porteur: 'anna', objet } }, null, []);
    const montres = {
      fiche: ['lame', 'cape'].map((objet) => ficheEnScene(s, { porteur: 'anna', objet })), ecran: ['lame', 'cape'].map(ecran), comptoir,
      dessine: comptoir.map((c) => comptoirDeScene({ comptoir: c, sortie: 'Sortir', refus: null }, DESSINS)),
      butin: s.pendingLoot!.gear.map((g) => g.label), journal: s.journal.map((e) => texteAuJournal(e, s)), texte: rendreLaFiche(s, 'anna'),
    };
    expect(montres.butin).toEqual(['Objet insolite', 'Épée']);
    for (const [ou, x] of Object.entries(montres)) expect(JSON.stringify(x).match(new RegExp(`.{0,60}(${SECRETS.source}).{0,30}`, 'i'))?.[0], ou).toBeUndefined();
  });

  it('aucun geste ne trahit la Particularité ignorée, l’Évaluation et la Détection s’offrent', () => {
    const g = gestesDeLObjet(banc().getState(), 'anna', 'lame')!;
    expect([g.nourrir, g.evaluer !== null, g.detecter !== null]).toEqual([null, true, true]);
  });
});

describe('ce que le groupe apprend se montre', () => {
  it('l’Évaluation ne dit rien de la magie : la lame reste non identifiée', () => {
    expect(texteDuVolet(banc(({ lame }) => jaugerLObjet(lame, catalogueDuBanc())), 'lame')).toContain('Non identifié');
  });

  it('identifiée sur un Succès : la magie se nomme, la Particularité cachée peut avoir échappé, le soupçon se dit', () => {
    const b = banc(({ lame, cape }, h) => {
      soupconner(lame, ['faim-anormale']);
      for (const it of [lame, cape]) identifierLObjet(it, h, catalogueDuBanc());
    });
    const lame = texteDuVolet(b, 'lame');
    for (const dit of ['Des Particularités ont pu échapper à l’examen.', 'De plaies atroces', 'Faim anormale (soupçonnée)', 'Sa magie dort']) expect(lame).toContain(dit);
    expect(lame).not.toMatch(/vampirique/i);
    expect(texteDuVolet(b, 'cape')).toContain('Cape du Loup');
    expect([gestesDeLObjet(b.getState(), 'anna', 'lame')!.evaluer, gestesDeLObjet(b.getState(), 'anna', 'lame')!.detecter === null]).toEqual([null, false]);
  });

  it('tout appris : plus rien à dire de caché, la Particularité et son geste s’offrent', () => {
    const b = banc(({ lame }) => { toutApprendre(lame, catalogueDuBanc()); });
    const lame = texteDuVolet(b, 'lame');
    expect(lame).toContain('Objet vampirique');
    expect(lame).not.toMatch(/Non identifié|échapper|soupçonnée/);
    expect(gestesDeLObjet(b.getState(), 'anna', 'lame')!.nourrir).not.toBeNull();
  });

  it('la fiche à cadres montre le même savoir : la note, puis chaque Qualité connue', () => {
    const page = document.createElement('main');
    page.innerHTML = ficheDuHeros(zonesDeLaFiche(banc().getState(), { porteur: 'anna', objet: 'lame' }), DESSINS);
    const volet = page.querySelector('.chose-ouverte')!;
    expect(volet.textContent).toContain('Non identifié : il peut cacher des Qualités.');
    expect(volet.querySelector('.mentions')!.textContent).toBe('Laid');
    expect(volet.innerHTML).not.toMatch(SECRETS);
  });
});
