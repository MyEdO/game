/**
 * LE PLAN CONSEILLÉ À LA FICHE (`fiche.plan`, MyEdO/game#5214 D2, #5601) : la fiche ouverte d'un héros montre son plan
 * (`planEnVue`), chaque étape à son coût, chaque objet manquant et son refus au lieu, et « Suivre le plan », dont le geste,
 * joué par le siège qui tient le héros (`appliquerLIntentionDUnSiege`), achète l'objet à l'étal et dépense ses PX.
 *
 * Carte, échoppe, article et plan DÉCLARÉS par le banc du plan (`src/noyau/delegationDuPlan.testkit.ts`).
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBancDuPlan } from '../noyau/delegationDuPlan.testkit';
import { planEnVue } from '../noyau/planEnVue';
import { appliquerLIntentionDUnSiege } from '../noyau/intentionsDeSiege';
import { zonesDeLEtat } from './ecran.testkit';
import type { Bouton, Puce } from './elements';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';

describe('le plan conseillé à la fiche ouverte (`fiche.plan`)', () => {
  it('ses étapes à leur coût, l’objet manquant, et « Suivre le plan » qui achète à l’étal', () => {
    const lu = ouvrirLeBancDuPlan(1000, false);
    const g = lu.banc.getState;
    const stock = lu.stockTire();
    expect(stock, 'article en stock').toBeGreaterThan(0);
    const plan = garanti(planEnVue(g(), 'a1'), 'a1', 'plan en vue');
    const [entite] = zonesDeLEtat(g(), { fiche: { porteur: 'a1' } })['fiche.plan'];
    expect(entite).toMatchObject({ type: 'entite', id: 'plan', nom: t('plan.nom') });
    const puces = entite.elements.filter((e): e is Puce => e.type === 'puce');
    expect(puces.map((p) => [p.id, p.libelle, p.valeur, p.ton]), 'chaque étape à son coût, puis l’objet, ouvert').toEqual([
      ...plan.etapes.map((e, i) => [`etape/${i}`, e.label, t('ecran.plan.px', { px: e.cout }), 'neutre']),
      ['objet/0', 'Article de test', null, 'neutre'],
    ]);
    const suivre = garanti(entite.elements.find((e): e is Bouton => e.type === 'bouton' && e.id === 'suivre'), 'suivre', 'bouton du plan');
    expect(suivre).toMatchObject({ libelle: t('plan.suivre'), jeu: { type: 'suivreLePlanDuHeros', args: ['a1'] }, refus: null });
    if (!('type' in suivre.jeu)) throw new Error('le geste du plan est un verbe');
    expect(appliquerLIntentionDUnSiege(g, g().net.mySeat, suivre.jeu.type, suivre.jeu.args)).toBe('appliquee');
    expect(lu.unites('a1'), 'l’objet du plan va au héros').toBe(1);
    expect(lu.enStock(), 'le stock s’épuise de 1').toBe(stock - 1);
    expect(lu.heros('a1').xp, 'ses PX se dépensent').toBeLessThan(1000);
  });

  it('hors du lieu de l’échoppe et sans PX, l’objet se ferme sur son refus, le geste sur sa raison', () => {
    const lu = ouvrirLeBancDuPlan(0, true);
    const plan = garanti(planEnVue(lu.banc.getState(), 'a1'), 'a1', 'plan en vue');
    const [entite] = zonesDeLEtat(lu.banc.getState(), { fiche: { porteur: 'a1' } })['fiche.plan'];
    expect(entite.elements.find((e) => e.id === 'objet/0')).toMatchObject({ ton: 'ferme', detail: t('ecran.plan.horsDuLieu') });
    expect(entite.elements.find((e) => e.id === 'suivre')).toMatchObject({ refus: plan.suivre.refus });
    expect(plan.suivre.refus).not.toBeNull();
  });
});
