import { expect, it } from 'vitest';
import { t } from '../i18n';
import { fixtureText } from '../i18n/fixtureText';
import { emptyNarratif, type Jeu } from '../noyau/index';
import { entite, ligne } from './elements';
import { contenu } from '../scenes/fixtures/contenuDuCommun';
import { catalogueDeLaPartie } from './contenu';
import { zonesDeLEcran } from './ecran/ensemble';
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
    return { lignes: zones['fenetre.corps'].filter((e) => e.type === 'ligne'), gestes: zones['fenetre.gestes'], campagne: zones['chapitre.campagne'] };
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
  const { lignes, gestes } = fenetre({ pendingChapterRecap: {
    titre: 'À quai', px: 12, lieux: [], tombes: [{ id: 'mort', label: fixtureText('Reiner') }],
    objectifs: [{ texte: fixtureText('Passe franchie (fixture)') }, { texte: fixtureText('Une dette payée (fixture)'), porteur: fixtureText('Molli') }],
  } });
  expect(lignes).toEqual([
    ligne('chapitre/titre', 'À quai'),
    { ...ligne('chapitre/px', t('ecran.px', { px: 12 })), gain: '+12' },
    ligne('chapitre/chronique', t('chap.chronique')),
    ligne('chapitre/objectif/0', 'Passe franchie (fixture)', 'reussite'),
    ligne('chapitre/objectif/1', t('chap.objectifDe', { porteur: 'Molli', texte: 'Une dette payée (fixture)' }), 'reussite'),
    ligne('chapitre/tombes', t('chap.tombes')),
    ligne('chapitre/tombe/0', 'Reiner', 'echec'),
    ligne('chapitre/lieux', t('chap.lieux')),
    ligne('chapitre/sansLieu', t('chap.lieuxVide')),
  ]);
  expect(gestes.length).toBeGreaterThan(0);
});

it('explicite les sections vides du bilan', () => {
  const { lignes } = fenetre({ pendingChapterRecap: { titre: 'Fin', px: 0, lieux: [], tombes: [], objectifs: [] } });
  expect(lignes.map((l) => l.texte)).toEqual(['Fin', t('ecran.px', { px: 0 }), t('chap.chronique'), t('chap.chroniqueVide'), t('chap.tombes'), t('chap.tombesVide'), t('chap.lieux'), t('chap.lieuxVide')]);
});

it('le chapitre qui se clôt nomme sa campagne quand elle s’est ouverte sur un titre', () => {
  const pendingChapterRecap = { titre: 'Fin', px: 0, lieux: [], tombes: [], objectifs: [] };
  expect(fenetre({ pendingChapterRecap }).campagne).toBeUndefined();
  const v = fenetre({ pendingChapterRecap, campaignNarratif: { ...emptyNarratif(), ouverture: pendingOuverture } });
  expect(v.campagne).toEqual([entite('campagne', 'La traversée', [ligne('tome', 'En aval')])]);
  expect(fenetre({ pendingOuverture, campaignNarratif: { ...emptyNarratif(), ouverture: pendingOuverture } }).campagne).toBeUndefined();
});
