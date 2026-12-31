/**
 * « Mort sur le Reik », chapitre 5 : Kemperbad pour la troisième et la quatrième fois, la lettre de la Main Pourpre, la loge, la cale (MSR, pages 64 à 67), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import {
  abattre,
  agir,
  aller,
  contre,
  dialogue,
  duo,
  entite,
  gagnes,
  get,
  jouerLaCampagne,
  jouerLesTests,
  lancer,
  lire,
  objectifs,
  offertes,
  px,
  repondre,
  sonner,
  suivre,
  tomber,
  toucher,
  unPas,
  voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { documentDAuteur } from '../../../src/noyau/banc.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, QUAIS = 'kemperbad-les-quais', VILLE = 'kemperbad-la-ville', CALE = 'cale-aux-oignons', VILLE_ = 'msr-kemp-haut-';
const EN_ROUTE = { 'edo-ch9-clos': true, 'msr-ch1-clos': true, 'msr-ch2-clos': true, 'msr-ch3-clos': true, 'msr-ch4-clos': true, 'msr-kemp-meche': true, 'msr-pourpre-aborde': true }, CROISES = { 'msr-ch5-croises': true }, FINI = { ...CROISES, 'msr-ch5-lettre': true, 'msr-ch5-couronne-rouge-reglee': true };
const QUATRE = [1, 2, 3, 4].map((i) => `coupe-jarret-de-la-loge-${i}`), LOGE = ['adepte-de-la-loge-1', 'adepte-de-la-loge-2', 'sorcier-de-la-loge', ...[1, 2, 3, 4].map((i) => `gros-bras-de-la-loge-${i}`)];
const su = (id: string) => get().flags[`msr-${id}`] === true;
const ou = () => get().scene?.id;
const tous = (n: number) => get().party.map(() => n);
const pourpres = () => get().party.filter((h) => JSON.stringify(h).includes('paumes-violettes')).length;
const objets = () => get().party.reduce((k, h) => k + (h.items?.length ?? 0), 0);
function a(scene: string, flags: Record<string, boolean> = {}): void { lancer(duo(), scene, { ...EN_ROUTE, ...flags }); sonner(12); }
const aTable = (flags: Record<string, boolean> = {}) => { a(VILLE, { ...CROISES, ...flags }); unPas(); lire(); aller(12, 19); expect(dialogue()).toBe(`${VILLE_}la-table-gardee`); repondre('ouvrir'); expect(documentDAuteur(get())?.title).toBe('Une lettre cachetée de violet'); get().fenetreFermer('document'); };

describe('la troisième visite (MSR, pages 64 et 65)', () => {
  it('six chevaux sur l’autre rive, et le fleuve pour les rattraper', () => {
    a(QUAIS); unPas(); lire(); a(QUAIS, { 'msr-ch5-croises': false }); unPas(); if (dialogue() === 'msr-kemp-falaise') { lire(); unPas(); }
    expect(dialogue()).toBe('msr-kemp-six-chevaux'); suivre('crier', 'chevaux', 'suite', 'fin'); expect([su('ch5-croises'), objectifs()]).toEqual([true, expect.arrayContaining(['msr-ch5-course'])]);
  });

  it('la lettre, la mèche rendue, et deux mains pourpres pour neuf jours', () => {
    aTable(); expect(dialogue()).toBe(`${VILLE_}la-meche-rendue`); repondre('qui'); repondre('tenir', RATE); expect([dialogue(), pourpres()]).toEqual([`${VILLE_}les-mains`, 1]); suivre('laisser', 'fin'); expect(entite('valet-de-la-demi-lune')).toBeUndefined();
    get().quitterLaScene(QUAIS); unPas(); if (dialogue() === 'msr-kemp-falaise') { lire(); unPas(); } expect(dialogue()).toBe('msr-kemp-l-inspection'); repondre('teinture', RATE); expect(dialogue()).toBe('msr-kemp-la-brosse'); repondre('fin'); expect(entite('repurgateur-des-quais')).toBeUndefined();
  });

  it('qui soutient le regard garde ses mains, passe les quatre et rattrape la capuche', () => {
    aTable({ 'msr-ch4-pourpre-berne': true }); repondre('route'); repondre('tenir', 1); expect([dialogue(), pourpres()]).toEqual([`${VILLE_}rien-du-tout`, 0]); const xp = px(); repondre('passer'); abattre(...QUATRE); expect([dialogue(), gagnes(xp)]).toEqual([`${VILLE_}la-rue`, tous(10)]);
    repondre('courir', 1); repondre('machoire', 1); expect(dialogue()).toBe(`${VILLE_}aveux-du-retard`); repondre('fin'); expect([gagnes(xp), entite('sorcier-a-la-capuche')]).toEqual([tous(15), undefined]);
  });

  it('la phrase coupée ; battus, on se réveille sur les tables', () => {
    aTable({ 'msr-ch4-pourpre-menace': true }); repondre('prevenus'); repondre('courir', 1); expect(dialogue()).toBe(`${VILLE_}phrase-coupee`); repondre('passer'); tomber(); expect(dialogue()).toBe(`${VILLE_}entre-les-chaises`); lire(); expect(su('ch5-lettre')).toBe(true);
  });

  it('chacun a sa rumeur, et aucune n’est la même', () => {
    a(QUAIS, CROISES); unPas(); lire(); const lues = new Set<string>(); const noeud = () => { const d = get().dialogue!; return JSON.stringify(d.dialogue.nodes.find((n) => n.id === d.nodeId)); };
    for (const qui of ['passeur-du-bac', 'tenancier-du-contrepoids', 'pecheur-du-contrepoids']) { voir(qui); repondre('rumeur'); lues.add(noeud()); lire(); }
    lancer(duo(), VILLE, { ...EN_ROUTE, ...FINI, 'msr-ch5-loge': true }); unPas(); lire();
    for (const qui of ['tenanciere', 'courtier', 'mercenaire', 'demoiselle'].map((x) => `${x}-de-la-demi-lune`).concat('marchande-de-la-halle', 'gouvernante-de-la-place')) { voir(qui); repondre('rumeur'); lues.add(noeud()); lire(); }
    expect(lues.size).toBe(9);
  });
});

describe('la quatrième visite (MSR, pages 66 et 67)', () => {
  const quatrieme = () => { a(VILLE, FINI); unPas(); if (dialogue() === `${VILLE_}ville`) { repondre('fin'); unPas(); } expect(dialogue()).toBe(`${VILLE_}volets`); };

  it('on peut redescendre tout de suite', () => { quatrieme(); repondre('redescendre'); expect([ou(), su('ch5-loge')]).toEqual([QUAIS, false]); });

  it('trois heures de trop : la loge attaque ; un sac vide, et une Garde qui plie du papier', () => {
    quatrieme(); const avant = get().gameTime; repondre('rester'); expect([dialogue(), get().gameTime - avant]).toEqual([`${VILLE_}trop-tard`, 180]); const xp = px(); repondre('armes'); abattre(...LOGE);
    expect([dialogue(), su('ch5-loge'), gagnes(xp)]).toEqual([`${VILLE_}le-sac-vide`, true, tous(20)]); repondre('garde'); expect(dialogue()).toBe(`${VILLE_}la-garde-ecoute`); lire(); unPas(); expect(dialogue()).toBeUndefined();
  });

  it('battus, on part pour Altdorf avec des oignons, et l’on en revient', () => {
    quatrieme(); suivre('rester', 'armes'); const avant = objets(); tomber(); expect([ou(), objets()]).toEqual([CALE, 0]); unPas(); expect(dialogue()).toBe('msr-cale-oignons'); repondre('frotter', 1); repondre('fin');
    contre('l-echelle-de-la-cale'); get().jouerAction('l-echelle-de-la-cale', 'monter'); expect(JSON.stringify(get().refus)).toContain('oignon');
    toucher('vos-affaires', 'reprendre'); expect(objets()).toBe(avant); lire(); toucher('l-echelle-de-la-cale', 'monter'); repondre('raison', 1); repondre('fin'); expect(ou()).toBe(QUAIS);
  });

  it('la corde tient, la matelote non ; le patron a signé, et l’on se bat', () => {
    a(CALE, { ...FINI, 'msr-ch5-loge': true }); unPas(); repondre('tirer', RATE); expect(dialogue()).toBe('msr-cale-la-matelote'); repondre('fin'); toucher('vos-affaires', 'reprendre'); lire(); contre('l-echelle-de-la-cale'); agir('l-echelle-de-la-cale', 'monter'); repondre('fer', RATE); expect(dialogue()).toBe('msr-cale-le-contrat');
    repondre('armes'); tomber(); expect(dialogue()).toBe('msr-cale-la-berge'); repondre('fin'); jouerLesTests(1); expect([ou(), offertes()]).toEqual([QUAIS, []]);
  });
});
