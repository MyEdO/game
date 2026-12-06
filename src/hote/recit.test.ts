/**
 * LES ZONES DU RÉCIT (#5742) : l'issue d'un combat joué jusqu'à elle (`jouerLeCombat`) en titre, le bilan de chaque héros
 * (portrait tant qu'il est un combattant de l'état, mort ou raison de sortie, Blessures, séquelles nommées par id), les
 * lignes du solde à la fin ; et le site où se tient le groupe (`siteEnVue`) en éléments. Lustria 84 l.9-51.
 */
import { describe, expect, it } from 'vitest';
import { areneDuCombat, jouerLeCombat, RENCONTRE_DE_L_ARENE, type Adversaire, type IssueDuCombat } from './combat';
import { ouvrirLeLancement, type PartieOuverte } from './partie';
import { elementsDuSite, recitDuCombat } from './recit';
import { ligne, type Element, type Entite } from './elements';
import { JEU_DE_TEST } from '../noyau/banc.testkit';
import { heros } from '../noyau/herosDeRencontre.testkit';
import { FOUILLES, RANGEES, REGLE_DU_SITE, poserLaTableDesSites } from '../noyau/sites.testkit';
import { buildScene } from '../noyau/mapSpec';
import { findCritEntrySuffered, libelleDeSequelle, siteEnVue, traumaFicheById, type Combatant, type Intention } from '../noyau/index';
import { datasetArray, setDataset } from '../data/overrides';
import type { CustomStatblock } from '../engine/statblock';
import { t } from '../i18n';

/** Un ogre en statbloc d'auteur, de `b` Blessures. */
const ogre = (b: number): CustomStatblock => ({
  type: 'statblock', label: 'Ogre',
  char: { M: 6, 'capacite-de-combat': 55, force: 55, endurance: 50, initiative: 30, agilite: 30, dexterite: 20, intelligence: 15, 'force-mentale': 25, sociabilite: 15, B: b },
  traits: [{ id: 'arme', value: 9 }],
});

/** Un héros qui entre mourant (LDB 18 l.34), au Destin `fate`, sans Résilience. */
const mourant = (fate: number) => heros('h1', 30, [], { fate, resilience: 0, wounds: { current: 0, max: 10 } as Combatant['wounds'], conditions: [{ id: 'inconscient', value: 1 }], criticalWounds: 9 });

/** La partie lancée à la graine `graine` dans le combat du `groupe` contre les `adversaires`, jouée jusqu'à son issue ;
 *  la partie reste ouverte, `fermer` la ferme. */
function combattre(graine: number, groupe: Combatant[], adversaires: Adversaire[]): { o: PartieOuverte; issue: IssueDuCombat } {
  const o = ouvrirLeLancement({ graine, regles: {}, cadence: 'auto', desFixes: false }, JEU_DE_TEST, () => ({
    party: groupe, scene: areneDuCombat({ effectif: groupe.length, adversaires }), projet: null, combatDirect: RENCONTRE_DE_L_ARENE,
  }), () => {});
  return { o, issue: jouerLeCombat(o, [o.lancement]) };
}

const bilanDe = (bilan: Element[], id: string): Entite => bilan.find((e): e is Entite => e.type === 'entite' && e.id === `heros/${id}`)!;
const ids = (e: Entite): string[] => e.elements.map((x) => x.id);
const texte = (e: Entite, id: string): string | undefined => {
  const x = e.elements.find((y) => y.id === id);
  return x?.type === 'ligne' ? x.texte : undefined;
};

describe('recitDuCombat', () => {
  it('victoire : l’issue en titre au ton de la réussite ; le mort renvoyé n’a plus de portrait ; les lignes du solde à la fin, dans l’ordre', () => {
    const { o, issue } = combattre(3, [mourant(0), heros('h2', 70, ['epee-batarde'])], [{ statblock: ogre(25) }]);
    try {
      expect([issue.issue, issue.morts]).toEqual(['victoire', ['h1']]);
      const solde = [ligne('solde/0', 'premier'), ligne('solde/1', 'second')];
      const avant = recitDuCombat(o.partie.etat(), issue, solde);
      expect(avant['recit.titre'].map((e) => [e.nom, e.ton])).toEqual([[t('ecran.issue.victoire'), 'reussite']]);
      expect(avant['recit.bilan'].map((e) => e.id)).toEqual(['heros/h1', 'heros/h2', 'solde/0', 'solde/1']);
      expect(ids(bilanDe(avant['recit.bilan'], 'h1'))).toEqual(['portrait', 'mort', 'blessures']);
      expect(bilanDe(avant['recit.bilan'], 'h1').ton).toBe('echec');
      expect(texte(bilanDe(avant['recit.bilan'], 'h1'), 'mort')).toBe(t('ecran.issue.mort'));
      expect(ids(bilanDe(avant['recit.bilan'], 'h2'))).toEqual(['portrait', 'blessures']);

      expect(o.partie.renvoyerLesHeros(['h1'], 'compagnie').issue).toBe('appliquee');
      const apres = bilanDe(recitDuCombat(o.partie.etat(), issue, solde)['recit.bilan'], 'h1');
      expect([apres.nom, ids(apres)]).toEqual(['h1', ['mort', 'blessures']]);
    } finally {
      o.partie.fermer();
    }
  });

  it('sortie : une ligne par raison de sortie (« Meurs un autre jour », LDB 17 l.31)', () => {
    const { o, issue } = combattre(1, [mourant(2), heros('h2', 70, ['epee-batarde'])], [{ statblock: ogre(25) }]);
    try {
      expect(issue.sorties).toEqual({ h1: 'destin' });
      const h1 = bilanDe(recitDuCombat(o.partie.etat(), issue, [])['recit.bilan'], 'h1');
      expect(ids(h1)).toEqual(['portrait', 'sortie', 'blessures']);
      expect(texte(h1, 'sortie')).toBe(t('ecran.issue.sortie.destin'));
    } finally {
      o.partie.fermer();
    }
  });

  it('défaite : « Déroute » au ton de l’échec ; chaque Blessure critique subie nommée par son id, une séquelle sans fiche par son libellé', () => {
    const { o, issue } = combattre(2, [mourant(0), heros('h2', 70, ['epee-batarde'])], [{ statblock: ogre(25) }]);
    try {
      expect(issue.issue).toBe('defaite');
      const recit = recitDuCombat(o.partie.etat(), issue, []);
      expect(recit['recit.titre'].map((e) => [e.nom, e.ton])).toEqual([[t('ecran.issue.defaite'), 'echec']]);
      const h2 = issue.groupe.find((h) => h.id === 'h2')!;
      const [critique] = h2.critEntriesSuffered!;
      const [sequelle] = h2.traumas!;
      expect(sequelle.traumaId, 'témoin : une séquelle sans fiche').toBeUndefined();
      const bilan = bilanDe(recit['recit.bilan'], 'h2');
      expect(ids(bilan)).toEqual(['portrait', 'blessures', 'critique/0', `sequelle/${sequelle.uid}`]);
      expect([texte(bilan, 'critique/0'), texte(bilan, `sequelle/${sequelle.uid}`)]).toEqual([findCritEntrySuffered(critique)!.entry.label, sequelle.label]);
    } finally {
      o.partie.fermer();
    }
  });

  it('une séquelle à fiche se nomme par l’id de sa fiche, au libellé que le catalogue lui donne à la lecture', () => {
    const { o, issue } = combattre(5, [heros('h1', 40, ['epee-batarde'], { fate: 0 }), heros('h2', 40, ['epee-batarde'])], [{ statblock: ogre(40) }]);
    const etat = o.partie.etat();
    o.partie.fermer();
    const livre = datasetArray('traumas').slice();
    try {
      const [sequelle] = issue.groupe.find((h) => h.id === 'h1')!.traumas!;
      expect(sequelle.traumaId, 'témoin : une séquelle à fiche').toBeDefined();
      setDataset('traumas', livre.map((f) => ({ ...f, label: `${f.label} relue` })));
      const attendu = libelleDeSequelle(traumaFicheById(sequelle.traumaId!));
      expect(attendu, 'témoin : le catalogue relu renomme la fiche').not.toBe(sequelle.label);
      expect(texte(bilanDe(recitDuCombat(etat, issue, [])['recit.bilan'], 'h1'), `sequelle/${sequelle.uid}`)).toBe(attendu);
    } finally {
      setDataset('traumas', livre);
    }
  });
});

describe('elementsDuSite (Lustria 84 l.44-51)', () => {
  poserLaTableDesSites();

  /** La partie du groupe `groupe` hors combat, entrée au site `rangee`. */
  function auSite(groupe: Combatant[], rangee: string): PartieOuverte {
    const o = ouvrirLeLancement({ graine: 1, regles: {}, cadence: 'auto', desFixes: false }, JEU_DE_TEST, () => ({
      party: groupe, projet: null, scene: buildScene({ id: 'site', label: 'Site', size: [6, 6], heroStart: [2, 2] }),
    }), () => {});
    expect(o.partie.envoyer({ type: 'entrerAuSite', args: [rangee] } as Intention).issue).toBe('appliquee');
    return o;
  }
  const groupe = () => [heros('h1', 40, []), heros('h2', 40, [], { dead: true })];

  it('offerte et refusée : la rangée, la règle, la fouille et ses jours, un bouton par héros qui joue sa fouille, refusé avec sa raison', () => {
    const o = auSite(groupe(), RANGEES.ensevelie);
    try {
      const v = siteEnVue(o.partie.etat())!;
      const el = elementsDuSite(o.partie.etat(), v);
      const cle = `site/fouille/${FOUILLES.aTest}`;
      expect(el.map((e) => e.id)).toEqual(['site/rangee', `site/regle/${REGLE_DU_SITE}`, cle, `${cle}/h1`, `${cle}/h2`]);
      expect(el.slice(0, 3).map((e) => (e.type === 'ligne' ? [e.texte, e.ton] : null))).toEqual([
        ['Ensevelie', 'neutre'], [REGLE_DU_SITE, 'neutre'], [t('ecran.site.fouille', { nom: FOUILLES.aTest, jours: 1 }), 'neutre'],
      ]);
      expect(el.slice(3).map((e) => (e.type === 'bouton' ? [e.libelle, e.jeu, e.refus] : null))).toEqual([
        ['h1', { type: 'fouillerLeSite', args: ['h1', FOUILLES.aTest] }, null],
        ['h2', { type: 'fouillerLeSite', args: ['h2', FOUILLES.aTest] }, t('site.refus.horsDEtat', { name: 'h2' })],
      ]);
    } finally {
      o.partie.fermer();
    }
  });

  it('close : la fouille qui a livré sa trouvaille est une ligne fermée, sans bouton', () => {
    const o = auSite(groupe(), RANGEES.profanee);
    try {
      expect(o.partie.envoyer({ type: 'fouillerLeSite', args: ['h1', FOUILLES.sansTest] } as Intention).issue).toBe('appliquee');
      const el = elementsDuSite(o.partie.etat(), siteEnVue(o.partie.etat())!);
      expect(el.slice(2).map((e) => (e.type === 'ligne' ? [e.id, e.texte, e.ton] : e.id))).toEqual([
        [`site/fouille/${FOUILLES.sansTest}`, t('ecran.site.fouilleClose', { nom: FOUILLES.sansTest }), 'ferme'],
      ]);
    } finally {
      o.partie.fermer();
    }
  });
});
