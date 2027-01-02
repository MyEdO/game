// @vitest-environment jsdom
import { MALADIES_DE_TEST } from '../../../../src/engine/maladie.testkit';
import { rendre } from '../../../../hotes/ancien/renduDAventure';
import { describe, expect, it } from 'vitest';
import { toBrass } from '../noyau';
import * as J from '../jeu';
import { poserLaBourse } from '../jeu/bourse.testkit';
import { poserLeNiveau } from '../jeu/hameau.testkit';
import { panneauDeService } from './services';
import { humanizeRefus } from '../noyau';
import { poserLeDataset } from '../../../../src/data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

it('le relais annonce une seule chambre, avec repas inclus et sans action, même sans héros à servir', () => {
  const e = J.nouvellePartie(3);
  try {
    for (const h of e.roster) e.envoyer({ type: 'renvoyerLeHeros', args: [h.c.id] });
    expect(e.roster).toEqual([]);
    const page = document.createElement('main');
    for (const [palier, titre] of ['Chambre piètre', 'Chambre normale', 'Chambre de grande qualité'].entries()) {
      poserLeNiveau(e, 'relais', palier);
      page.innerHTML = rendre(panneauDeService({ e, client: null, emplacement: 'main', dest: null, choix: new Set(), congediement: null }, 'relais').cadre);
      const relais = J.ETABLISSEMENTS.find((b) => b.id === 'relais')!;
      expect(page.textContent?.includes('Achevé')).toBe(palier === J.paliersDe(e, relais).length - 1);
      const chambres = page.querySelectorAll('.carte-service.soin');
      expect(chambres).toHaveLength(1);
      expect(chambres[0].querySelector('.nom-propre')?.textContent).toBe(titre);
      expect(chambres[0].querySelector('.effet')?.textContent).toBe('Les personnes restées au hameau sont nourries et logées gratuitement.');
      expect(chambres[0].querySelector('button')).toBeNull();
      expect(page.querySelector('[data-a="chambre"]')).toBeNull();
    }
  } finally {
    e.session.partie.fermer();
  }
});

/** L'hospice au palier 1 pour un héros à la déchirure mineure, la bourse à `or` CO. */
function hospice(or: number) {
  const e = J.nouvellePartie(3);
  poserLaBourse(e, or);
  poserLeNiveau(e, 'hospice', 1);
  const h = e.roster[0];
  h.c.traumas = [{ uid: 't1', traumaId: 'dechirure-autre-mineure', label: 'Déchirure musculaire (Mineure)', location: 'brasG', kind: 'dechirure', severity: 'mineur', recoveryDays: 23, recoveryTotal: 25 }];
  const cadre = rendre(panneauDeService({ e, client: h.c.id, emplacement: 'main', dest: null, choix: new Set(), congediement: null }, 'hospice').cadre);
  return { e, h, cadre, dechirure: cadre.match(/<button[^>]*data-a="hospice"[^>]*data-k="traumatisme"[^>]*>.*?<\/button>/s)![0] };
}

describe('l’hospice dit avant le clic ce qu’il refuse', () => {
  it('trop peu d’or : « Soigner la déchirure » porte son prix, fermé sur le refus même du noyau', () => {
    const { e, h, dechirure } = hospice(6);
    expect(dechirure).toContain('Soigner · 20 CO');
    expect(dechirure).toMatch(/\sdisabled[\s>]/);
    const refus = humanizeRefus({ motif: 'bourseInsuffisante', cout: { gold: 20, silver: 0, brass: 0 } });
    expect(dechirure).toContain(`data-bulle="${refus}"`);
    expect(J.confierALHospice(e, h.c.id, 'traumatisme')).toBe(refus);
  });

  it('la bourse suffit : « Soigner la déchirure » s’ouvre et annonce le Test de Guérison des sœurs', () => {
    const { cadre, dechirure } = hospice(20);
    expect(cadre).not.toContain('À l’hospice');
    expect(dechirure).not.toMatch(/\sdisabled[\s>]/);
    expect(cadre).toContain(`Test de Guérison des sœurs (${J.SOEUR_DE_L_HOSPICE.guerison})`);
  });
});

describe('le départ vend les vivres de la route et les potions de l’hospice à chaque héros emmené', () => {
  /** L'hospice au palier `palier` ; l'interface sert le premier héros, le départ emmène le deuxième. */
  function depart(palier: number) {
    const e = J.nouvellePartie(3);
    poserLaBourse(e, 500);
    poserLeNiveau(e, 'hospice', palier);
    const [servi, emmene] = e.roster;
    const cadre = rendre(panneauDeService({ e, client: servi.c.id, emplacement: 'main', dest: J.DESTINATIONS[0].id, choix: new Set([emmene.c.id]), congediement: null }, 'depart').cadre);
    const achats = [...cadre.matchAll(/<div class="ligne-de-liste"[^>]*data-a="provision" data-id="([^"]+)" data-k="([^"]+)"/g)].map((m) => `${m[1]}:${m[2]}`);
    return { e, servi, emmene, achats };
  }

  it('la colonne du héros emmené porte exactement l’achat des vivres et de chaque potion à son id, et l’achat le met dans SON sac', () => {
    const { e, servi, emmene, achats } = depart(1);
    const vente = [...J.vivresEnVente(), ...J.provisionsEnVente(e)];
    expect(J.provisionsEnVente(e).length).toBeGreaterThan(0);
    expect(achats).toEqual(vente.map((a) => `${emmene.c.id}:${a.id}`));
    const [a] = vente;
    const bourse = toBrass(J.bourseDe(e.roster));
    expect(J.acheterUneProvision(e, emmene.c.id, a.id)).toBeNull();
    expect(J.provisionsPortees(e, e.heros(emmene.c.id)!).map((x) => x.id)).toEqual([a.id]);
    expect(J.provisionsPortees(e, e.heros(servi.c.id)!)).toEqual([]);
    expect(toBrass(J.bourseDe(e.roster))).toBe(bourse - toBrass(a.prix));
  });

  it('l’hospice en ruine ne vend rien au départ : restent les vivres de la route', () => {
    const { emmene, achats } = depart(0);
    expect(achats).toEqual(J.vivresEnVente().map((a) => `${emmene.c.id}:${a.id}`));
  });
});
