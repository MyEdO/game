/**
 * « Mort sur le Reik », chapitre 5 : le retour à la tour à signaux, la Couronne Rouge, le Reik vers Wittgendorf (MSR, pages 65 à 67), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import {
  abattre,
  aller,
  combattant,
  dialogue,
  duo,
  entite,
  gagnes,
  get,
  jouerLaCampagne,
  lancer,
  lire,
  objectifs,
  offertes,
  passerLaNuit,
  px,
  repondre,
  sonner,
  suivre,
  tomber,
  toucher,
  unPas,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, TOUR = 'chantier-de-la-tour', CHAMBRE = 'chambre-de-la-tour', OBS = 'observatoire-de-dagmar', REIK = 'le-reik-sous-wittgenstein';
const EN_ROUTE = { 'edo-ch9-clos': true, 'msr-ch1-clos': true, 'msr-ch2-clos': true, 'msr-ch3-clos': true, 'msr-ch4-clos': true, 'msr-ch5-croises': true, 'msr-tour-arretes': true };
const SAUVES = { 'msr-ch2-goule-vaincue': true, 'msr-tour-breche': true, 'msr-ch2-clefs-prises': true }, EN_FETE = { ...SAUVES, 'msr-ch5-retrouvailles': true }, DESERT = { 'msr-ch5-chantier-deserte': true, 'msr-tour-minak-disparu': true };
const troupe = (lieu: string) => ({ E: `etelka-${lieu}`, H: `heidlemann-${lieu}`, Q: [1, 2, 3, 4].map((i) => `coupe-jarret-${lieu}-${i}`) }), CH = troupe('au-chantier'), OB = troupe('a-l-observatoire');
const su = (id: string) => get().flags[`msr-${id}`] === true;
const ou = () => get().scene?.id;
const portes = (id: string) => get().party.flatMap((h) => h.items ?? []).filter((x) => x.trappingId === id).reduce((k, x) => k + (x.qty ?? 1), 0);
const tous = (n: number) => get().party.map(() => n);
const surpris = (...ids: string[]) => ids.some((id) => combattant(id).conditions?.some((x) => x.id === 'surpris'));
const jusque = (id: string) => { for (let i = 0; i < 5 && dialogue() !== id; i++) { lire(); unPas(); } expect(dialogue()).toBe(id); };
function a(scene: string, flags: Record<string, boolean> = {}): void { lancer(duo(), scene, { ...EN_ROUTE, ...flags }); sonner(12); }

describe('le chantier, au retour (MSR, page 65)', () => {
  it('la goule est restée : quatre nains en rang, et plus personne à saluer', () => {
    a(TOUR); unPas(); expect([dialogue(), su('ch5-chantier-deserte')]).toEqual(['msr-tour-personne', true]); const xp = px(); suivre('enterrer', 'fin'); expect([gagnes(xp), entite('aynjulls-au-chantier'), entite('thingrim')]).toEqual([tous(5), undefined, undefined]);
    toucher('feu-du-chantier', 'dormir'); expect(dialogue()).toBe('msr-tour-sous-la-tente-sans-personne'); passerLaNuit(); lire(); toucher('echelle-du-chantier', 'monter'); expect(ou()).toBe(CHAMBRE);
  });

  it('dans la chambre, sans nains, on se réveille quand même', () => {
    a(CHAMBRE, DESERT); unPas(); lire(); toucher('le-feu-de-la-tour', 'dormir'); expect(dialogue()).toBe('msr-chambre-veille-sans-personne'); repondre('echelle'); passerLaNuit(); repondre('armes'); tomber(); expect(dialogue()).toBe('msr-chambre-sauves-sans-personne');
  });

  it('la goule est morte : Aynjulls, deux nains neufs, et une marmite', () => {
    a(TOUR, SAUVES); unPas(); expect(dialogue()).toBe('msr-tour-vieux-amis'); suivre('guet', 'fin'); expect(su('ch5-marmite')).toBe(true); voir('hargin'); lire(); voir('skorri'); lire();
    a(TOUR, { ...SAUVES, 'msr-ch2-tour-finie': true }); unPas(); expect(dialogue()).toBe('msr-tour-tour-debout');
  });
});

describe('le pire moment possible (MSR, page 66)', () => {
  const dedans = (flags: Record<string, boolean>, page: string) => { a(OBS, { ...flags, 'msr-obs-trappe': true }); unPas(); jusque(page); };

  it('la lumière soufflée, on les surprend ; restés seuls, les deux sorciers rompent, et reviennent au ponton', () => {
    dedans({ ...EN_FETE, 'msr-ch5-marmite': true }, 'msr-obs-trois-coups'); repondre('noir', 1, RATE); expect(surpris(OB.E, OB.H, ...OB.Q)).toBe(true); const xp = px(); abattre(...OB.Q);
    expect([dialogue(), su('ch5-sorciers-en-fuite'), su('ch5-couronne-rouge-reglee'), gagnes(xp), portes('msr-carte-de-la-riviere')]).toEqual(['msr-obs-en-fuite', true, false, tous(30), 1]); lire();
    get().quitterLaScene(TOUR); unPas(); lire(); aller(24, 22); expect(dialogue()).toBe('msr-tour-le-ponton'); repondre('suite', RATE); expect(get().battle!.combatants.filter((x) => x.camp !== 'groupe')).toHaveLength(2); abattre('etelka-au-ponton', 'heidlemann-au-ponton');
    expect([dialogue(), su('ch5-couronne-rouge-reglee'), portes('msr-potion-d-envol'), portes('msr-remede-d-heidlemann')]).toEqual(['msr-tour-la-lavande', true, 1, 8]);
  });

  it('dehors, on détache les nains d’abord', () => {
    dedans(EN_FETE, 'msr-obs-des-pas'); repondre('dehors'); expect(ou()).toBe(TOUR); jusque('msr-tour-en-vue'); repondre('gardes', 1, RATE); expect(combattant('kardak').camp).toBe('groupe'); abattre(CH.E, CH.H, ...CH.Q);
    expect([dialogue(), su('ch5-couronne-rouge-reglee'), portes('msr-anneau-d-etelka')]).toEqual(['msr-tour-tous-les-deux', true, 2]);
  });

  it('un seul des deux est tombé : l’autre revient seul', () => {
    a(TOUR, { ...EN_FETE, 'msr-ch5-ils-sont-venus': true, 'msr-ch5-sorciers-en-fuite': true, 'msr-ch5-etelka-morte': true }); aller(24, 22); repondre('suite', 1); expect(get().battle!.combatants.filter((x) => x.camp !== 'groupe').map((x) => x.id)).toEqual(['heidlemann-au-ponton']);
  });

  it('le chantier désert : on les attend dans la boue', () => {
    dedans({ ...DESERT, ...SAUVES }, 'msr-obs-des-pas'); repondre('dehors'); jusque('msr-tour-en-vue-seuls'); expect(offertes()).toEqual(['front', 'attendre']); repondre('attendre'); repondre('suite', 1, RATE); expect(surpris(CH.E, CH.H, ...CH.Q)).toBe(true);
  });

  it('battus dedans, on entend où ils vont, et Belegol sort de son tonneau', () => {
    dedans(EN_FETE, 'msr-obs-des-pas'); repondre('noir', RATE); tomber(); expect(ou()).toBe(TOUR); jusque('msr-tour-battus'); repondre('fin'); expect(dialogue()).toBe('msr-tour-le-tonneau'); lire(); expect([su('ch5-couronne-rouge-devant'), objectifs()]).toEqual([true, expect.arrayContaining(['msr-ch2-wittgenstein'])]);
    a(TOUR, { ...DESERT, ...SAUVES, 'msr-ch5-ils-sont-venus': true, 'msr-ch5-sorciers-en-fuite': true }); aller(24, 22); repondre('suite', 1); tomber(); repondre('fin'); expect(dialogue()).toBe('msr-tour-la-carte-du-mort'); lire(); expect(portes('msr-carte-de-la-riviere')).toBe(1);
  });
});

describe('le Reik, vers le sud (MSR, pages 66 et 67)', () => {
  const VU = { 'msr-ch5-lettre': true };
  it('un mort à trois bras, un chaland de vin, et le ponton de Wittgendorf', () => {
    a(REIK, { ...VU, 'msr-ch5-couronne-rouge-reglee': true }); unPas(); jusque('msr-reik-encore-un'); const xp = px(); suivre('suite', 'suite'); expect(dialogue()).toBe('msr-reik-le-ponton-du-village'); repondre('fin'); expect([su('ch5-clos'), gagnes(xp), objectifs()]).toEqual([true, tous(20), expect.arrayContaining(['msr-ch2-wittgenstein'])]);
  });

  it('ils étaient devant : deux chevaux couchés, et une dernière chance', () => {
    a(REIK, { ...VU, 'msr-ch5-couronne-rouge-devant': true, 'msr-ch2-bibliotheque-lue': true }); unPas(); jusque('msr-reik-encore-un'); suivre('suite', 'suite'); expect(dialogue()).toBe('msr-reik-chevaux-couches'); repondre('doucement', 1); expect(surpris('etelka-sur-la-berge', 'heidlemann-sur-la-berge')).toBe(true); abattre('etelka-sur-la-berge', 'heidlemann-sur-la-berge'); expect(dialogue()).toBe('msr-reik-plus-personne'); suivre('fin', 'fin'); expect([su('ch5-clos'), su('ch5-couronne-rouge-reglee')]).toEqual([true, true]);
    a(REIK, { ...VU, 'msr-ch5-couronne-rouge-devant': true }); unPas(); jusque('msr-reik-encore-un'); suivre('suite', 'suite', 'vite'); tomber(); expect(dialogue()).toBe('msr-reik-ils-montent'); suivre('fin', 'fin'); expect([su('ch5-clos'), su('ch5-couronne-rouge-au-chateau')]).toEqual([true, true]);
  });
});
