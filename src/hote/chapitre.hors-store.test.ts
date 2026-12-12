import { expect, it } from 'vitest';
import { t } from '../i18n';
import { fixtureText } from '../i18n/fixtureText';
import { ligneDeTexte, type Jeu } from '../noyau/index';
import { contenu } from '../scenes/fixtures/contenuDuCommun';
import { catalogueDeLaPartie } from './contenu';
import { zonesDeLEcran } from './ecran';
import { fenetreADessiner } from './gestes';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';
import { projeter } from './projection';

function fenetre(changements: Partial<Jeu>) {
  const catalogue = catalogueDeLaPartie([]);
  const { partie } = ouvrirLaPartie(catalogue, contenu, nouvelEntete(catalogue, 'dome', { graine: 7 }), () => {});
  try {
    const etat: Jeu = { ...partie.etat(), battle: null, pendingRoundStart: null, ...changements };
    const projection = projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 });
    const zones = zonesDeLEcran(etat, projection, fenetreADessiner(etat), null, null, []);
    return { lignes: zones['fenetre.corps'].filter((e) => e.type === 'ligne'), gestes: zones['fenetre.gestes'] };
  } finally {
    partie.fermer();
  }
}

const pendingOuverture = { surtitre: 'Les marches', chapitre: 'III', titre: 'La traversée', sousTitre: { texte: 'En aval' }, pitch: 'Une barque.\n\nUne rive.' };

it('rend l’ouverture avec les paragraphes du paquet et le geste pour poursuivre', () => {
  const { lignes, gestes } = fenetre({ pendingOuverture });
  expect(lignes.map((l) => l.texte)).toEqual(['Les marches', 'III', 'La traversée', 'En aval', pendingOuverture.pitch]);
  expect(gestes.length).toBeGreaterThan(0);
});

it('ne révèle que l’invite de désignation, même quand une ouverture attend derrière elle', () => {
  const { lignes, gestes } = fenetre({ pendingOuverture, pendingDesignationHeros: { etat: 'clePrivee', invite: 'Qui tient la barre ?' } });
  expect(lignes.map((l) => l.texte)).toEqual(['Qui tient la barre ?']);
  expect(gestes.length).toBeGreaterThan(0);
  expect(fenetre({ pendingDesignationHeros: { etat: 'clePrivee' } }).lignes).toEqual([]);
});

it('rend les PX, les objectifs, chaque tombé une seule fois et les lieux du récapitulatif', () => {
  const label = fixtureText('Reiner');
  const { lignes, gestes } = fenetre({ pendingChapterRecap: {
    titre: 'À quai', sousTitre: 'Au matin', px: 12, lieux: ['Le port'], tombes: [{ id: 'mort', label }],
    chronique: [{ entree: ligneDeTexte(fixtureText('Passe franchie'), { ton: 'reussite' }), paquet: true }, { entree: ligneDeTexte(label, { ton: 'echec' }) }],
  } });
  expect(lignes.map((l) => l.texte)).toEqual(['À quai', 'Au matin', t('ecran.px', { px: 12 }), t('chap.chronique'), 'Passe franchie', t('chap.tombes'), 'Reiner', t('chap.lieux'), 'Le port']);
  expect(lignes.filter((l) => l.ton !== 'neutre').map((l) => l.ton)).toEqual(['reussite', 'echec']);
  expect(gestes.length).toBeGreaterThan(0);
});

it('explicite les sections vides du bilan', () => {
  const { lignes } = fenetre({ pendingChapterRecap: { titre: 'Fin', px: 0, lieux: [], tombes: [], chronique: [] } });
  expect(lignes.map((l) => l.texte)).toEqual(['Fin', t('ecran.px', { px: 0 }), t('chap.chronique'), t('chap.chroniqueVide'), t('chap.tombes'), t('chap.tombesVide'), t('chap.lieux'), t('chap.lieuxVide')]);
});
