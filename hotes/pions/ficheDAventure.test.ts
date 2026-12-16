// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { achatEnPX, ficheDAventure, progressionDAventure } from './ficheDAventure';
import { offreDAchat } from './piecesDAventure';

it('le pas garde sa spécialisation et son aperçu au bout des crans, sans créer de balise', () => {
  const page = document.createElement('div');
  const spec = 'Arc "long" & <court>';
  const id = 'a" b';
  const apercu = { nom: spec };
  const achat = achatEnPX((o) => offreDAchat({ ...o, prix: String(o.prix) }), id, {
    geste: { action: 'pas', genre: 'competence', cle: 'projectiles', spec }, verbe: '+5', prix: 10, avoir: 20, apercu,
  });
  const augmentations = { points: 7, objectif: 15, pas: 5, achat };
  page.innerHTML = progressionDAventure({
    porteur: '', pxDisponibles: 20, carriere: spec, suivant: 'Sommet', talents: [],
    caracs: [{ abr: 'CT', valeur: 34, augmentations: { ...augmentations, achat: undefined } }],
    competences: [{ nom: spec, apercu, augmentations, faite: false, pourLeNiveau: true, valeur: 41 }],
  });
  expect(page.querySelector('.bourse-px .chiffres')?.textContent).toBe('20');
  expect(page.querySelector('court')).toBeNull();
  const pas = page.querySelectorAll<HTMLButtonElement>('[data-a="pas"]');
  expect(pas).toHaveLength(1);
  expect(pas[0].dataset).toMatchObject({ id, g: 'competence', k: 'projectiles', s: spec, apercu: JSON.stringify(apercu) });
  expect(page.querySelectorAll('.crans')).toHaveLength(2);
  for (const crans of page.querySelectorAll('.crans')) {
    expect(crans.getAttribute('aria-label')).toBe('+7 sur +15');
    expect(crans.children).toHaveLength(3);
    expect(crans.children[0].className).toBe('plein');
    expect(crans.children[1].getAttribute('style')).toBe('--part:40%');
    expect(crans.children[2].hasAttributes()).toBe(false);
  }
});

it('la fiche transmet le motif de refus au renvoi et garde la destination de l’atelier', () => {
  const page = document.createElement('div');
  const id = 'a" b';
  const refus = 'Au <repos>';
  page.innerHTML = ficheDAventure({
    id, noms: [['sac', 'Sac']], actif: 'sac',
    vue: {
      identite: { portrait: '', nom: id, lignes: [], marques: [], blessures: { pv: 3, max: 5 }, renvoi: { confirmer: false, refus } },
      bande: [], gauche: { ruban: 'Compétences', contenu: 'En route' },
      droite: { equipement: [], essentiels: [], encombrement: '', sac: '', vide: 'Vide', atelier: { titre: 'Réparer', destination: 'forge' } },
    },
  });
  const renvoi = page.querySelector<HTMLButtonElement>('[data-a="congedier"]')!;
  expect(renvoi.disabled).toBe(true);
  expect(renvoi.dataset).toMatchObject({ id, bulle: refus });
  expect(page.querySelector<HTMLElement>('[data-a="batiment"]')?.dataset).toMatchObject({ id: 'forge', client: id });
});
