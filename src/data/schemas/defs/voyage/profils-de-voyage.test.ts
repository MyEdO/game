/**
 * Ce que le SCHÉMA de `profils-de-voyage.json` tient au parse (MyEdO/game#6498) : exactement un profil par défaut, un
 * `quand` de modificateur réduit aux kinds que nourrit le groupe en route ; et la région qui désigne un profil ou un Savoir
 * cite sa provenance (doctrine #1993).
 */
import { describe, expect, it } from 'vitest';
import { schema } from './profils-de-voyage';
import { regionSchema } from '../../grammaire/region';
import { parserSousCatalogue } from '../../catalogue/references';
import { catalogueDeTest, livreDe } from '../../catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from '../../../catalogueDuProcessus';
import { regionDeTest } from '../../../../engine/lieuDeTest.testkit';
import { abimeDuBateauSchema } from '../../grammaire/mecanique/conditions';
import { activitiesFor } from '../../../../engine/activities';
import { activitesDeVoyage } from '../../../../engine/postesDEtape';
import { EMPIRE, LIVRE_DES_PROFILS, tablesDEtapeDeFixture } from '../../../../engine/profilsDeVoyageDeTest.testkit';

const PROFILS = LIVRE_DES_PROFILS['profils-de-voyage.json'];
const messages = (r: ReturnType<typeof parserSousCatalogue>) => (r.success ? '' : r.error.issues.map((i) => i.message).join(' '));
/** Le catalogue du processus, augmenté des tables d'Étape que les profils de la fixture tirent. */
const AVEC_LES_TABLES = (() => {
  const fond = catalogueDuProcessus();
  return catalogueDeTest({ ...livreDe(fond), 'tables.json': [...fond['tables.json'], ...tablesDEtapeDeFixture({ n: 1, sides: 6 }, (c) => [{ min: 1, max: 6, id: `rencontre-${c}`, label: 'Une rencontre' }])] });
})();
const profils = (doc: unknown) => parserSousCatalogue(schema, doc, AVEC_LES_TABLES);

describe('le schéma des profils de voyage (MyEdO/game#6498)', () => {
  it('le document de la fixture parse : un profil par défaut, des `quand` sur le groupe en route', () => {
    const r = profils(PROFILS);
    expect(r.success, messages(r)).toBe(true);
  });

  it('un profil dont chaque saison nomme un lieu est refusé, nommé ; une saison sans lieu l’admet. LSS 35 l.13', () => {
    const duLieu = catalogueDuProcessus()['weather.json'].saisons.filter((s) => s.lieu).map((s) => s.id);
    const doc = (saisons: string[]) => [{ ...PROFILS[0], saisons }];
    expect(duLieu.length, 'prémisse : une saison d’un lieu').toBeGreaterThan(0);
    expect(messages(profils(doc(duLieu)))).toContain(`${EMPIRE} : chaque saison nomme un lieu`);
    expect(messages(profils(doc([...duLieu, 'printemps'])))).toBe('');
  });

  it('chaque Activité de voyage livrée est tenue sous un profil livré au moins, sur ses routes, hors d’elles ou au camp ; EDOC 053 l.5 ; LSS 36 l.7 ; DSLF 118', () => {
    const cat = catalogueDuProcessus();
    const offertes = activitesDeVoyage(cat['profils-de-voyage.json'].flatMap((p) => [p, ...(p.enPleineNature?.activites ? [p.enPleineNature.activites.route, p.enPleineNature.activites.camp ?? []].map((activites) => ({ activites })) : [])]), cat, undefined, abimeDuBateauSchema.options).map((a) => a.id);
    expect(activitiesFor('voyage', cat).map((a) => a.id).filter((id) => !offertes.includes(id))).toEqual([]);
  });

  it('aucun profil par défaut, ou deux, sont refusés', () => {
    const sans = PROFILS.map((p) => ({ ...p, parDefaut: undefined }));
    const deux = PROFILS.map((p) => ({ ...p, parDefaut: true }));
    expect([messages(profils(sans)), messages(profils(deux))].map((m) => m.includes('exactement un profil est par défaut'))).toEqual([true, true]);
  });

  it('un `quand` à un kind que le groupe en route ne nourrit pas (`time`) est refusé, même composé', () => {
    const quand = { kind: 'all', of: [{ kind: 'groupeEnSelle' }, { kind: 'time', window: { afterHour: 6 } }] };
    const doc = [{ ...PROFILS[0], modificateurs: [{ when: quand, effet: { divise: 2 } }] }];
    expect(messages(profils(doc))).toContain('« time » n\'est pas évaluable sur le groupe en route');
  });

  it.each([{ charOf: 'force' }, { sum: [1, { charOf: 'force' }] }])('un `ajoute` qui lit un acteur (%j) est refusé', (ajoute) => {
    const doc = [{ ...PROFILS[0], modificateurs: [{ when: { kind: 'groupeEnSelle' }, effet: { ajoute } }] }];
    expect(profils(doc).success).toBe(false);
  });

  it('une région qui désigne un profil sans sa provenance est refusée', () => {
    const cat = catalogueDeTest(LIVRE_DES_PROFILS);
    const region = { id: regionDeTest('duche'), label: 'Duché', profilDeVoyage: { id: EMPIRE } };
    expect(messages(parserSousCatalogue(regionSchema, region, cat))).toContain('provenance manquante');
    const r = parserSousCatalogue(regionSchema, { ...region, provenanceDuProfilDeVoyage: { maison: 'profil de la fixture' } }, cat);
    expect(r.success, messages(r)).toBe(true);
  });

  it('une région qui déclare son Savoir sans sa provenance est refusée ; ce Savoir se désigne par l’id de sa spécialisation. EDOC 050 l.9', () => {
    const cat = catalogueDuProcessus();
    const region = { id: regionDeTest('duche'), label: 'Duché', savoir: 'reikland' };
    expect(messages(parserSousCatalogue(regionSchema, region, cat))).toContain('provenance manquante');
    const r = parserSousCatalogue(regionSchema, { ...region, provenanceDuSavoir: { maison: 'Savoir de la fixture' } }, cat);
    expect(r.success, messages(r)).toBe(true);
    expect(parserSousCatalogue(regionSchema, { ...region, savoir: 'Reikland', provenanceDuSavoir: { maison: 'Savoir de la fixture' } }, cat).success).toBe(false);
  });
});
