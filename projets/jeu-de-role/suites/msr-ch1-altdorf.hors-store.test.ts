/**
 * « Mort sur le Reik », chapitre 1 : le péage, le canal et le port d'Altdorf (MSR, pages 19 à 22), sur le paquet RÉEL.
 * Aucune donnée de fixture. #7704
 */
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resetDesFixes } from '../../../src/engine/fixedDie';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import {
  abattre, agir, aller, banc, cachee, contre, depuis, dialogue, duo, entite, get, jouerLaCampagne, jouerLesTests, lancer, lire, naviguer, objectifs, offertes, passerLaNuit, repondre, sous, suivre,
  tomber, toucher, unPas, voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { documentDAuteur } from '../../../src/noyau/banc.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
afterEach(() => { resetDesFixes(); vi.restoreAllMocks(); });
const RATE = 99, QUAI = 'weissbruck-cote-canal', HALTE = 'halte-du-canal', PORT = 'altdorf-le-port';
const EN_ROUTE = { 'edo-ch9-clos': true, 'msr-ch1-bateau': true, 'msr-ch1-a-weissbruck': true };
const su = (id: string) => get().flags[`msr-${id}`] === true;
const ou = () => get().scene?.id;
/** Une partie avancée jusqu'à la scène `scene`, trente couronnes en poche. */
function a(scene: string, flags: Record<string, boolean> = {}): void {
  lancer(duo(), scene, { ...EN_ROUTE, ...flags });
  creditBourse(get, banc.setState, get().party[0].id, { gold: 30, silver: 0, brass: 0 }, SOURCE_DE_TEST);
}
const laBarre = () => get().scene!.entities.find((e) => e.decor?.id === 'barre-de-navire')!.id;

describe('le canal (MSR, page 19)', () => {
  it('deux couronnes au péage, et la chaîne tombe : une halte, puis Altdorf', () => {
    a(QUAI); unPas(); lire(); voir('peagere-du-canal'); const avant = sous();
    repondre('payer'); expect([su('ch1-peage-paye'), avant - sous()]).toEqual([true, 480]);
    repondre('partir'); expect(get().worldMapOpen).toBe(true); get().fenetreFermer('carteDuMonde');
    depuis(QUAI); banc.setState({ gameTime: 32 * 60 }); const canal = naviguer('route-weissbruck-halte', HALTE); expect([ou(), canal.nuits.length]).toEqual([HALTE, 2]);
    unPas(); expect(dialogue()).toBe('msr-halte-arrivee'); lire();
    for (const qui of ['batelier', 'bateliere', 'pelerine', 'mercenaire']) { voir(`${qui}-du-soir`); lire(); }
    toucher('feu-des-bateliers', 'dormir'); jouerLesTests(1);
    expect(dialogue()).toMatch(/^msr-halte-(nuit|cavalier)$/); repondre('matin'); passerLaNuit(); expect(dialogue()).toBe('msr-halte-matin');
    repondre('fin'); expect([dialogue(), cachee('capitaine-fluvial')]).toEqual(['msr-halte-capitaine', false]);
    suivre('vrai', 'payer'); expect(su('ch1-ordonnance')).toBe(true); lire();
    expect([su('halte-controle'), entite('capitaine-fluvial')]).toEqual([true, undefined]);
    depuis(HALTE); naviguer('route-halte-altdorf', PORT); expect(ou()).toBe(PORT);
  });

  it('dix sacs vendus au commis paient le péage de qui n’a rien', () => {
    a(QUAI); unPas(); lire(); voir('commis-des-laines'); const avant = sous(); repondre('vendre');
    expect([su('ch1-dix-sacs'), sous() > avant, offertes()]).toEqual([true, true, ['fin']]);
  });

  it('sans titre, le capitaine les renvoie au tribunal', () => {
    a(HALTE); unPas(); lire(); toucher('feu-des-bateliers', 'dormir'); jouerLesTests(1);
    repondre('matin'); passerLaNuit(); repondre('fin'); suivre('vague', 'tant-pis'); lire();
    expect([su('halte-controle'), su('ch1-ordonnance')]).toEqual([true, false]);
  });

  it('le tour par Carroburg coûte neuf jours et pas une couronne', () => {
    a(QUAI); unPas(); lire(); voir('peagere-du-canal'); const avant = sous(), jour = get().gameTime;
    suivre('carroburg', 'tour'); passerLaNuit(); expect([ou(), su('ch1-peage-paye'), avant - sous(), Math.round((get().gameTime - jour) / 1440)]).toEqual([PORT, false, 0, 9]);
  });
});

describe('le port d’Altdorf (MSR, pages 20 à 22)', () => {
  /** Arrivés, sans que personne les reconnaisse. */
  const accoster = (flags: Record<string, boolean> = {}) => { a(PORT, { 'msr-port-denonces': true, ...flags }); unPas(); lire(); };

  it('la laine se vend au prix fort à qui discute, et moins cher à qui se tait', () => {
    accoster({ 'msr-ch1-ordonnance': true }); voir('herr-hohenzoll'); const avant = sous();
    suivre('marchandage', 'charme', 'marchandage'); expect(dialogue()).toBe('msr-port-offre-3'); repondre('toper'); const fort = sous() - avant;
    accoster({ 'msr-ch1-ordonnance': true }); voir('herr-hohenzoll'); const debut = sous(); repondre('marchandage', RATE); expect(dialogue()).toBe('msr-port-dernier-0');
    repondre('toper'); expect([fort > 2 * (sous() - debut), su('ch1-laine-vendue')]).toEqual([true, true]);
  });

  it('sans titre, ni vente ni départ ; la Cour du Capitaine tamponne pour dix couronnes et trois jours', () => {
    accoster(); voir('herr-hohenzoll'); expect(offertes()).toEqual(['titre', 'fin']); lire();
    contre(laBarre()); agir(laBarre(), 'partir'); expect(dialogue()).toBe('msr-port-pas-de-titre'); lire();
    voir('greffiere-du-port'); const avant = sous(), jour = get().gameTime; suivre('titre', 'payer'); passerLaNuit();
    expect([dialogue(), su('ch1-ordonnance'), avant - sous() >= 2400, Math.round((get().gameTime - jour) / 1440)]).toEqual(['msr-port-tamponne', true, true, 3]);
  });

  it('dénoncés, six gardes les attendent : payer, mentir, ou trois jours de cellule', () => {
    const arretes = () => { accoster({ 'msr-port-les-six': true, 'msr-port-arrache': true }); if (dialogue() !== 'msr-port-garde') unPas(); expect([dialogue(), cachee('garde-du-port-1')]).toEqual(['msr-port-garde', false]); };
    arretes(); repondre('bluffer', 1); expect([dialogue(), su('ch1-avis-retires'), entite('garde-du-port-1')]).toEqual(['msr-port-bluff', true, undefined]);
    arretes(); repondre('suivre'); passerLaNuit(); expect([dialogue(), su('ch1-avis-retires')]).toEqual(['msr-port-liberes', true]);
  });

  it('la nuit à bord : deux hommes louent une barque ; leur papier parle d’un magot', () => {
    const sentir = () => { accoster(); contre(laBarre()); agir(laBarre(), 'dormir'); jouerLesTests(1); expect(dialogue()).toBe('msr-port-reperes'); };
    sentir(); vi.spyOn(Math, 'random').mockReturnValue(0.99); repondre('piege'); vi.restoreAllMocks(); expect(dialogue()).toBe('msr-port-piege');
    repondre('foncer'); abattre('suiveur-loorbeer', 'suiveur-kuhn'); expect([su('port-suiveurs-finis'), documentDAuteur(get())?.title]).toEqual([true, 'Un papier plié en quatre']);
  });

  it('Elvyra perdue, on la demande au port, et trois hommes répondent', () => {
    accoster({ 'msr-ch1-elvyra-perdue': true }); voir('debardeur-du-port'); expect(offertes()).toEqual(['fin']); lire();
    banc.setState((s) => ({ flags: { ...s.flags, 'msr-drille-coffre': true } })); voir('debardeur-du-port'); repondre('elvyra'); expect(su('port-contrat')).toBe(true); lire();
    banc.setState((s) => ({ flags: { ...s.flags, 'msr-port-nuit-passee': true } })); aller(30, 16); expect(dialogue()).toBe('msr-port-tueurs');
    repondre('foncer'); abattre('tueur-a-gages-1', 'tueur-a-gages-2', 'tueur-a-gages-3'); expect(dialogue()).toBe('msr-port-payes'); const avant = sous(); repondre('prendre'); expect(sous()).toBeGreaterThan(avant);
  });

  it('Hohenzoll fâché garde son dernier prix', () => {
    accoster({ 'msr-ch1-ordonnance': true }); voir('herr-hohenzoll'); repondre('marchandage', RATE); repondre('fin');
    voir('herr-hohenzoll'); expect(offertes()).toEqual(['toper', 'fin']);
  });

  it('battus par les tueurs, on les laisse en vie, prévenus', () => {
    accoster({ 'msr-port-contrat': true, 'msr-port-nuit-passee': true }); if (dialogue() !== 'msr-port-tueurs') aller(30, 16); repondre('foncer'); tomber();
    expect([dialogue(), get().party.every((h) => h.wounds.current > 0)]).toEqual(['msr-port-avertis', true]);
  });

  it('le départ clôt le chapitre, la laine vendue ou jetée', () => {
    accoster({ 'msr-ch1-ordonnance': true }); contre(laBarre()); agir(laBarre(), 'partir'); expect(dialogue()).toBe('msr-port-la-laine');
    repondre('jeter'); expect(dialogue()).toBe('msr-port-depart'); repondre('fin');
    expect([su('ch1-clos'), objectifs()]).toEqual([true, ['msr-ch2-grissenwald']]);
  });
});
