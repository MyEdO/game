/**
 * LES CANDIDATS À ENGAGER À GAGES (MyEdO/game#5236, lot B1.6) : la zone `groupe.candidats` liste la réserve d'une autre
 * compagnie au lieu de la compagnie du groupe ; « Engager », au prix de la première semaine, joue l'intention
 * `changerDeCompagnie` à gages par la porte de l'hôte (`jouerLAppel`) ; refusé avant le clic de la raison que le clic dit
 * au journal ; la bourse de la compagnie du groupe, au titre (`groupe.titre`), garde la semaine versée au nouveau membre ;
 * la carte du candidat porte son portrait (lot B1.7e).
 * LDB 75 l.5 ; CRB 101 l.13
 */
import { describe, expect, it } from 'vitest';
import { ENTREES_DU_BANC, ouvrirLeBanc } from '../noyau/banc.testkit';
import { deuxCompagnies } from '../noyau/compagnies.testkit';
import { engage } from '../noyau/creation/engagement.testkit';
import { drainGroup } from '../noyau/bourseFlow';
import { SOURCE_DE_TEST, verserEnBourse } from '../noyau/bourse.testkit';
import { placeDuHeros } from '../noyau/compagnies';
import { creerPartie, ficheDuCombattant, formatMoney, type Jeu } from '../noyau/index';
import { gagesHebdo, semaineCourante } from '../engine/gages';
import { bourseOf } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { t } from '../i18n';
import { zonesDeLaPartie } from './groupe';
import { gesteDuVerbe, jouerLAppel, SANS_PISTE } from './geste';
import type { Appel, Bouton, Portrait, Puce } from './elements';
import { combattantDeLEcran } from './figurinesEnVue';
import { humanizeRefus } from '../noyau/codex/refus';
import { actorStatus } from '../engine/social';

const RICHE = 100_000;

/** Une partie dont la Bande, compagnie du groupe qui tient une réserve, a `b1` riche, vidé par `vider`, et dont la
 *  compagnie Candidats a `m` en réserve, au même lieu. */
function partie(vider = false) {
  const banc = ouvrirLeBanc({ etat: { tailleDuGroupe: 4, gameTime: 0, lastUpkeepDay: 0 } });
  const { bande, candidats } = deuxCompagnies(banc.getState);
  banc.getState().recruterLeHeros(engage('b1'));
  verserEnBourse(banc.getState, banc.setState, 'b1', fromBrass(RICHE));
  banc.getState().recruterLeHeros(engage('m'), candidats);
  if (vider) drainGroup(banc.getState, banc.setState, fromBrass(RICHE * 10), SOURCE_DE_TEST, 'compagnie');
  return { p: creerPartie(banc.getState(), ENTREES_DU_BANC), bande, candidats };
}

const candidats = (etat: Jeu) => zonesDeLaPartie(etat, null, [])['groupe.candidats'];
const engager = (etat: Jeu): Bouton => candidats(etat).find((e) => e.id === 'candidat/m')!.elements.find((x): x is Bouton => x.type === 'bouton')!;
const bourse = (etat: Jeu, id: string) => toBrass(bourseOf(placeDuHeros(etat, id)!.heros));
const bourseAuTitre = (etat: Jeu) => zonesDeLaPartie(etat, null, [])['groupe.titre'][0].elements.find((x): x is Puce => x.type === 'puce' && x.id === 'bourse');

describe('la zone des candidats à engager à gages', () => {
  it('liste le candidat : sa puce des gages, « Engager » au prix de sa première semaine', () => {
    const { p } = partie();
    try {
      const etat = p.etat();
      const semaine = gagesHebdo(actorStatus(placeDuHeros(etat, 'm')!.heros));
      const [m] = candidats(etat);
      expect(candidats(etat).map((e) => e.id), 'la réserve de l’autre compagnie, sans la Bande').toEqual(['candidat/m']);
      expect(m.elements.find((x): x is Puce => x.type === 'puce')).toMatchObject({ id: 'gages', libelle: t('ecran.groupe.gages'), valeur: formatMoney(semaine) });
      expect(engager(etat)).toMatchObject({
        libelle: t('ecran.aCout', { nom: t('ecran.groupe.engager'), prix: formatMoney(semaine) }), refus: null,
      });
      const f = ficheDuCombattant(placeDuHeros(etat, 'm')!.heros, () => undefined)!;
      const { apercu } = engager(etat);
      expect(apercu!.nom, 'qui il est se lit au survol').toBe(m.nom);
      expect(apercu!.faits).toContain(`${t('ecran.jauge.blessures')} ${f.blessures[1]}`);
      expect(f.caracteristiques.filter((c) => !apercu!.texte!.includes(`${c.abrege} ${c.valeur}`))).toEqual([]);
    } finally {
      p.fermer();
    }
  });

  it('la carte du candidat porte son portrait, le combattant de l’écran qu’il est (`combattantDeLEcran`)', () => {
    const { p } = partie();
    try {
      const etat = p.etat();
      const [m] = candidats(etat);
      const portrait = m.elements.find((x): x is Portrait => x.type === 'portrait');
      expect(portrait).toEqual({ type: 'portrait', id: 'portrait', combattant: 'm' });
      expect(combattantDeLEcran(etat, portrait!.combattant)).toBe(placeDuHeros(etat, 'm')!.heros);
    } finally {
      p.fermer();
    }
  });

  it('l’intention d’« Engager » passe le contrôle des verbes avec ses trois arguments', () => {
    const { p, bande } = partie();
    try {
      const jeu = JSON.parse(JSON.stringify(engager(p.etat()).jeu)) as Appel;
      expect(gesteDuVerbe(p.etat(), jeu, SANS_PISTE)).toMatchObject({ type: 'changerDeCompagnie', args: ['m', bande, { aGages: true }] });
    } finally {
      p.fermer();
    }
  });

  it('« Engager » joué : le candidat rejoint la compagnie du groupe, la bourse de la Bande lui paie sa semaine', () => {
    const { p, bande } = partie();
    try {
      const avant = { b1: bourse(p.etat(), 'b1'), m: bourse(p.etat(), 'm'), semaine: toBrass(gagesHebdo(actorStatus(placeDuHeros(p.etat(), 'm')!.heros))) };
      jouerLAppel(p, engager(p.etat()).jeu as Appel);
      const s = p.etat();
      expect(placeDuHeros(s, 'm')).toMatchObject({ ou: 'reserve', compagnie: bande, heros: { gages: { payeeJusqua: semaineCourante(s) } } });
      expect({ b1: bourse(s, 'b1'), m: bourse(s, 'm') }).toEqual({ b1: avant.b1 - avant.semaine, m: avant.m + avant.semaine });
      expect(candidats(s), 'engagé, il n’est plus candidat').toEqual([]);
    } finally {
      p.fermer();
    }
  });

  it('« Engager » joué : la bourse au titre, ce que portent les membres de la Bande, compte le nouveau membre et la semaine qu’il reçoit', () => {
    const { p } = partie();
    try {
      const avant = { b1: bourse(p.etat(), 'b1'), m: bourse(p.etat(), 'm'), semaine: toBrass(gagesHebdo(actorStatus(placeDuHeros(p.etat(), 'm')!.heros))) };
      expect(bourseAuTitre(p.etat()), 'la Bande porte la bourse de b1').toMatchObject({ libelle: t('ecran.bourse'), valeur: formatMoney(fromBrass(avant.b1)) });
      jouerLAppel(p, engager(p.etat()).jeu as Appel);
      expect(bourseAuTitre(p.etat())!.valeur, 'b1 moins la semaine, plus ce que porte m, la semaine comprise').toBe(formatMoney(fromBrass(avant.b1 + avant.m)));
    } finally {
      p.fermer();
    }
  });

  it('bourse vide : « Engager » refusé de la raison du noyau, celle que le clic dit', () => {
    const { p, candidats: compagnie } = partie(true);
    try {
      const refus = humanizeRefus({ motif: 'bourseInsuffisante', cout: gagesHebdo(actorStatus(placeDuHeros(p.etat(), 'm')!.heros)) });
      const b = engager(p.etat());
      expect(b.refus).toBe(refus);
      expect(() => jouerLAppel(p, b.jeu as Appel), 'le clic dit son refus, une erreur de règle').toThrow(expect.objectContaining({ categorie: 'regle', message: refus }));
      expect(placeDuHeros(p.etat(), 'm')).toMatchObject({ ou: 'reserve', compagnie });
    } finally {
      p.fermer();
    }
  });
});
