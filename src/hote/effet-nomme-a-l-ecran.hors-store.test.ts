/**
 * L'OP POSÉE SE RÉDIGE PAR LE CODEX (#4574) : le fait `effet` d'une op posée se dit au journal par la rédaction
 * Codex de son op appliquée (`humanizeOp`), sa durée et sa source, et se montre en puce à la révélation d'une étape
 * par sa rangée Codex (`opRow`) — une seule rédaction des ops pour le Codex, le journal et l'écran.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import { faitsDe, type FaitApplique } from '../engine/faits';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../noyau/moteur.testkit';
import { MATRICE_DES_OPS_POSEES, jouerLeCas } from '../engine/opsAppliquees.testkit';
import { revealToStep } from '../noyau/revealStep';
import { gardeDite, humanizeLevee, humanizeOp, opRow, refLabel, type Jeu } from '../noyau/index';
import { contenu as contenuDuCommun } from '../scenes/fixtures/contenuDuCommun';
import { fixtureText } from '../i18n/fixtureText';
import { redigerLEntree } from './journal';
import { nouvelEntete, ouvrirLaPartie } from './partieDeTest';
import { zonesDeLEcran } from './ecran/ensemble';
import { projeter } from './projection';
import { fenetreADessiner } from './gestes';
import { catalogueDeLaPartie } from './contenu';
import type { Puce } from './elements';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const CATALOGUE = catalogueDeLaPartie([]);
const effetsDu = (cas: (typeof MATRICE_DES_OPS_POSEES)[number]) => {
  const { sortie } = jouerLeCas(cas);
  return sortie.filter((e) => e.sorte === 'fait' && e.fait.genre === 'effet');
};

describe('l’op posée se rédige par le Codex', () => {
  it.each(MATRICE_DES_OPS_POSEES.map((cas) => [cas.nom, cas] as const))('%s : sa phrase dit la rédaction Codex de son op', (_nom, cas) => {
    for (const e of effetsDu(cas)) {
      if (e.sorte !== 'fait' || e.fait.genre !== 'effet' || !('op' in e.fait)) throw new Error('fait `effet` d’une op attendu');
      const phrase = redigerLEntree(e);
      const redaction = e.fait.op.op === 'gardeDesCommandements' ? gardeDite(e.fait.op.flow, e.fait.envers!.nom, catalogueDuProcessus()) : humanizeOp(e.fait.op);
      if (e.fait.valeur > 0) expect(phrase).toContain(e.fait.op.op === 'poserDesQualites' && e.fait.arme ? redaction.replace('l’objet', e.fait.arme.nom) : redaction);
      expect(phrase).toContain('Aldric');
      expect(phrase).toContain(e.source?.libelle);
    }
  });

  it.each([
    ['charMod', 'Aldric subit −10 en Agilité pendant 2 Rounds (Sort de test).'],
    ['suppressSymptom', 'Aldric voit le symptôme Bubons suspendu pendant 2 heures (Sort de test).'],
    ['suppressTalents', 'Aldric voit suspendre ses Talents Béni, Invocation pendant 3 jours (Sort de test).'],
    ['diseaseTestMod ciblé', `Aldric subit −10 aux Tests de maladie (Grande peste de test) (Sort de test).`],
    ['martyr', 'Aldric voit les Dégâts qu’il subit reçus à sa place par le lanceur, qui ajoute 3 à son Bonus d’Endurance contre eux pendant 3 Rounds (Sort de test).'],
    ['domeWard', `Aldric est sous un dôme : il gagne le Trait ${refLabel('traits', { id: 'protection' })} (6+) contre les attaques magiques ou à distance venant de l'extérieur pendant 3 Rounds (Sort de test).`],
    ['arrowWard', "Aldric est couvert par une Zone d'Effet qui détruit les projectiles organiques qui y entrent pendant 3 Rounds (Sort de test)."],
    ['augmentWeapon', `Aldric voit son arme enchantée (${refLabel('qualities', { id: 'magique' })}, +4 Dégâts) (Épée de la matrice) pendant 3 Rounds (Sort de test).`],
    ['augmentWeapon à la touche et aux retraits', `Aldric voit son arme enchantée (effet à la touche, −${refLabel('qualities', { id: 'pointue' })}, ses enchantements sont annulés, maniement altéré) (Épée de la matrice) pendant 3 Rounds (Sort de test).`],
    ['grantWeapon d’une forme choisie', 'Aldric invoque Arme de la matrice (Dégâts 3) (Arme de la matrice (Rapière de la matrice)) pendant 3 Rounds (Sort de test).'],
    ['deityBan', "Aldric ne peut plus être l'objet des Bénédictions ni des Miracles de la divinité du lanceur pendant 2 jours (Sort de test)."],
  ] as const)('%s : sa phrase dit la pose, sa durée et ce qu’elle vise', (nom, phrase) => {
    const cas = MATRICE_DES_OPS_POSEES.find((c) => c.nom === nom)!;
    expect(effetsDu(cas).map((e) => redigerLEntree(e))).toEqual([phrase]);
  });

  it('une couleur prise se garde à l’apparence, sans toucher les autres, et se dit au journal (#687, EDO 21 l.28)', () => {
    const { porteur } = jouerLeCas(MATRICE_DES_OPS_POSEES[0]);
    porteur.appearanceOverride = { couleurs: { yeux: { id: 'yeux-or' } } };
    const sortie = applyOps(porteur, [{ op: 'teinter', slot: 'cheveux', couleur: { id: 'cheveux-roux' } }], { auteurId: null, idNeuf: idsDeTest });
    expect(porteur.appearanceOverride.couleurs).toEqual({ yeux: { id: 'yeux-or' }, cheveux: { id: 'cheveux-roux' } });
    expect(sortie.map((e) => redigerLEntree(e))).toEqual([`Aldric change de couleur : ${refLabel('materials', { id: 'cheveux-roux' })}.`]);
  });

  it('le retrait d’un Trait accordé lève l’octroi : le journal et la puce disent l’Indice levé, pas le Trait natif qui reste', () => {
    const { porteur, sortie } = jouerLeCas(MATRICE_DES_OPS_POSEES.find((c) => c.nom === 'removeTrait sous un Trait natif')!);
    expect(sortie.filter((e) => e.sorte === 'fait' && e.fait.genre === 'effet').map((e) => redigerLEntree(e))).toEqual([
      'Aldric gagne le Trait Peur 1 (Sort de test).', 'Aldric perd le Trait Peur 1 (Sort de test).',
    ]);
    expect(porteur.traits).toEqual([{ id: 'peur', value: 2 }]);
    const levee = faitsDe(sortie).find((f) => f.genre === 'effet' && f.valeur === -1)!;
    if (levee.genre !== 'effet' || !('op' in levee)) throw new Error('fait `effet` d’une op attendu');
    const rangee = opRow(levee.op);
    expect(rangee.t === 'ref' ? [rangee.show, '−1'] : rangee).toEqual(['Peur 1', '−1']);
  });

  it.each([
    ['skillMod', { op: 'skillMod', skill: { id: 'calme' }, mod: 20 }],
    ['skillDRBonus', { op: 'skillDRBonus', skill: { id: 'ramer' }, bonus: -1 }],
  ] as const)('%s : sa phrase nomme la Compétence par son libellé', (_nom, op) => {
    const [entree] = jouerLeCas({ nom: op.op, ops: [op], attendus: () => [] }).sortie;
    expect(redigerLEntree(entree)).toContain(refLabel('skills', op.skill));
  });

  it('la révélation d’une étape montre chaque effet en puce, tirée de la rangée Codex de son op', () => {
    const faits: FaitApplique[] = MATRICE_DES_OPS_POSEES.flatMap((cas) => faitsDe(effetsDu(cas)));
    const { partie } = ouvrirLaPartie(CATALOGUE, contenuDuCommun, nouvelEntete(CATALOGUE, 'dome', { graine: 7 }), () => {});
    try {
      const heros = partie.etat().battle!.combatants.find((c) => c.camp === 'groupe')!;
      const etape = revealToStep({ kind: 'incantationImparfaite', title: fixtureText('Imparfaite'), lines: [], subjectId: heros.id }, 0, { faits });
      const etat: Jeu = { ...partie.etat(), pendingCascade: { title: fixtureText('Effet'), icon: 'journal/information', purpose: 'combat', cursor: 0, participants: [etape], seq: 1 } };
      const corps = zonesDeLEcran(etat, projeter(etat, 0, 0, { autres: 0, offres: 0, cibles: 0, gestes: 0, entites: 0 }), fenetreADessiner(etat), null, null, [])['fenetre.corps'];
      const puces = corps.filter((e): e is Puce => e.type === 'puce' && e.id.startsWith('incantationImparfaite/effet/'));
      expect(puces.map((p) => [p.id, p.libelle, p.valeur, p.detail])).toEqual(faits.map((f, i) => {
        if (f.genre !== 'effet' || !('op' in f)) throw new Error('fait `effet` d’une op attendu');
        const rangee = opRow(f.op);
        if (f.valeur === -1) return [`incantationImparfaite/effet/${f.op.op}/${i}`, rangee.t === 'ref' ? rangee.show : humanizeLevee(f.op), '−1', null];
        return [`incantationImparfaite/effet/${f.op.op}/${i}`, rangee.t === 'ref' ? rangee.show : rangee.text, rangee.t === 'ref' ? rangee.badge ?? null : null, f.arme?.nom ?? null];
      }));
      expect(puces.filter((p) => p.detail !== null).map((p) => p.detail), 'l’arme visée en détail de sa puce').toEqual([
        ...Array<string>(9).fill('Épée de la matrice'), 'Arme de la matrice', 'Arme de la matrice (Rapière de la matrice)',
      ]);
    } finally {
      partie.fermer();
    }
  });
});
