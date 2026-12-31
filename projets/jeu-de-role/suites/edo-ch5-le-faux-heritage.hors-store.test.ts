/**
 * Chapitre 5 (EDO 37 à EDO 40) sur le paquet RÉEL, joué de la Bögen au bout de l’héritage : l’appontement, la maison close et le
 * Palais de Justice, ou le faux cabinet, son piège et ce qu’il en reste. Aucune donnée de fixture. #689
 */
import { describe, expect, it } from 'vitest';
import { doorIsOpen, croiseeOuverte, verrousDeLArete, verrousMis } from '../../../src/noyau/monde/scene';
import { draineCascade } from '../../../src/noyau/cascade.testkit';
import { portesDuMobile } from '../../../src/noyau/marcheDuGroupe';
import { garanti } from '../../../src/lib/garanti';
import {
  agir, aller, banc, cachee, depuis, dialogue, duo, entite, gagnes, get, heros, jouerLaCampagne, lancer, naviguer,
  objectifs, offertes, parler, px, repondre, suivre,
} from '../../../src/noyau/campagneJouee.testkit';
import { diligenceCampaign } from '../campagnes';

jouerLaCampagne(diligenceCampaign);
/** Ce qu’est devenu Adolphus Kuftsos. */
const sort = () => get().etats['campagne-sort-d-adolphus'];

const GARTEN = 'bogenhafen-garten-weg', PLACE = 'bogenhafen-dreieckeplatz';
type Sort = 'mort' | 'captif' | 'fugitif';

const arete = (x: number, y: number) => garanti(get().scene!.walls!.find((w) => w.x === x && w.y === y && w.side === 'N'), `${x},${y}`, 'arête');
const DEVANT = [22, 13] as const, FOND = [24, 8] as const, VOLETS = [[22, 8], [24, 13]] as const;
/** Une porte : ouverte ou non, et le nombre de ses verrous mis. */
const porte = (p: readonly [number, number]) => { const seg = arete(...p); return [doorIsOpen(get().scene!, seg), verrousMis(get().scene!, verrousDeLArete(seg)).length]; };
const volets = () => VOLETS.map(([x, y]) => croiseeOuverte(get().scene!, arete(x, y)));

/** Le groupe entre dans Garten Weg par les quais, Adolphus devenu `s` à Weissbruck. */
function versGartenWeg(s: Sort, flags: Record<string, true> = {}, membres = duo()): void {
  lancer(membres, undefined, { 'edo-ch4-clos': true, ...flags });
  banc.setState({ etats: { ...get().etats, 'campagne-sort-d-adolphus': s } });
  get().quitterLaScene(GARTEN);
  aller(6, 24);
}
const ruelle = () => { aller(9, 13); expect(dialogue()).toBe('edo-ch5-garten-weg'); };
const entrer = () => { aller(22, 12); expect(dialogue()).toBe('edo-ch5-employe'); };
/** Le garçon parti avec les papiers, les portes tombent ; `reponse` à la sommation. */
function prendreAuPiege(reponse: string): void {
  entrer(); suivre('donner', 'attendre', 'suite');
  expect([porte(DEVANT), porte(FOND), volets(), entite('employe-de-lock-stock-et-barl')]).toEqual([[false, 1], [false, 1], [false, false], undefined]);
  suivre(reponse, 'attendre');
}

describe('l’appontement Haagen (EDO 38)', () => {
  it('quatre jours de Bögen, trois nuits à bord ; les gages de l’équipage s’arrêtent à quai (EDO 38 l.15-17)', () => {
    lancer(duo(), 'weissbruck', { 'edo-ch3-equipage': true, 'edo-ch4-depart': true, 'edo-ch4-attaque-finie': true, 'edo-ch4-clos': true }); depuis('weissbruck');
    const { nuits, sous } = naviguer('route-weissbruck-bogenhafen', 'bogenhafen');
    expect([nuits.length, sous]).toEqual([3, 0]);
    aller(27, 26);
    expect(dialogue()).toBe('edo-ch5-amarrage');
    suivre('paye', 'suite', 'rester', 'heritage', 'fin');
    expect(objectifs()).toEqual(['edo-ch5-cabinet']);
    aller(33, 26); parler('josef-a-bogenhafen'); suivre('chemin', 'fin');
    aller(24, 23); parler('davrich-scherp'); suivre('lieberung', 'fin');
  });

  it('avant la nuit de Weissbruck, le Bérébéli ne remonte pas la Bögen', () => {
    lancer(duo(), 'weissbruck', { 'edo-ch4-depart': true }); depuis('weissbruck');
    get().partirEnVoyage('route-weissbruck-bogenhafen', 'barge-fluviale', { classeId: 'pont' });
    expect([get().travelPlan, get().refus?.raison]).toEqual([null, expect.objectContaining({ motif: 'accesReserve' })]);
  });
});

describe('l’impasse (EDO 39 l.11)', () => {
  it('Adolphus mort, la maison est close ; la ruelle envoie au Palais, qui ne connaît pas ces juristes : 20 PX (EDO 40 l.10)', () => {
    versGartenWeg('mort');
    ruelle(); repondre('fin');
    aller(23, 13);
    expect([dialogue(), porte(DEVANT), porte(FOND), volets()]).toEqual(['edo-ch5-maison-close', [false, 1], [false, 1], [false, false]]);
    expect([cachee('enseigne-du-cabinet'), cachee('employe-de-lock-stock-et-barl')]).toEqual([true, true]);
    repondre('fin');
    aller(17, 13); parler('savetiere-de-garten-weg'); repondre('fin');
    aller(6, 1);
    expect(get().scene?.id).toBe(PLACE);
    const avant = px();
    aller(27, 13); parler('portier-du-palais'); suivre('juristes', 'avant', 'lettre', 'fin');
    expect([gagnes(avant), objectifs(), get().flags['edo-ch5-clos']]).toEqual([[20, 20], [], true]);
    parler('portier-du-palais'); expect(get().dialogue?.nodeId).toBe('deja');
  });

  it('un juriste, ou un Citadin, voit que l’adresse ne convient pas (EDO 39 l.5)', () => {
    const vu = (carriere: string) => { versGartenWeg('mort', {}, [heros('Un', 1, carriere)]); ruelle(); repondre('fin'); return dialogue(); };
    expect([vu('juriste'), vu('bourgeois'), vu('chasseur')]).toEqual(['edo-ch5-ruelle-mal-choisie', 'edo-ch5-ruelle-mal-choisie', undefined]);
  });
});

describe('le piège (EDO 39 l.15-59)', () => {
  it('le cabinet attend, enseigne neuve et porte ouverte ; les papiers donnés, il se referme, et quelque chose tue le chasseur (l.15-55)', () => {
    versGartenWeg('fugitif');
    expect([porte(DEVANT), porte(FOND), volets()]).toEqual([[true, 0], [false, 1], [true, true]]);
    expect([cachee('enseigne-du-cabinet'), cachee('employe-de-lock-stock-et-barl'), cachee('corps-d-adolphus')]).toEqual([false, false, true]);
    ruelle(); repondre('fin');
    aller(20, 13); agir('enseigne-du-cabinet', 'lire'); repondre('fin');
    const avant = px();
    prendreAuPiege('erreur');
    expect(dialogue()).toBe('edo-ch5-pris');
    repondre('fin');
    expect([sort(), gagnes(avant), objectifs(), cachee('corps-d-adolphus')]).toEqual(['mort', [10, 10], ['edo-ch5-ruelle'], false]);
  });

  it('enfermés, ils enfoncent la porte (BE 2, B 6) et trouvent le corps, puis la lettre de Q.F. (l.55-59)', () => {
    versGartenWeg('fugitif'); prendreAuPiege('taire'); repondre('fin');
    aller(24, 8);
    const fond = garanti(portesDuMobile(get()).find((p) => 'edge' in p && p.edge.y === FOND[1]), 'fond', 'porte');
    expect(get().actionnerLaPorte(fond.id)).toBe(false);
    expect(get().actionnerLaPorte(fond.id, 'force')).toBe(true);
    draineCascade(banc.getState, 200, () => 1);
    aller(24, 7);
    expect(dialogue()).toBe('edo-ch5-corps');
    suivre('fouiller', 'lettre');
    get().fenetreFermer('document');
    for (let i = 0; i < 5 && get().pendingLoot; i++) get().fenetreFermer('butin');
    expect(get().party.flatMap((h) => h.items ?? []).some((i) => i.trappingId === 'menottes')).toBe(true);
    repondre('fin');
    expect([get().flags['edo-ch5-clos'], objectifs()]).toEqual([true, []]);
    aller(22, 11); get().jouerAction('bureau-de-l-employe', 'fouiller'); expect(get().dialogue?.nodeId).toBe('livre');
  });

  it('livré ficelé à Josef, il s’est défait de ses nœuds ; fouillé déjà, il ne rend que la lettre', () => {
    versGartenWeg('captif', { 'edo-ch4-adolphus-livre': true, 'edo-ch4-adolphus-fouille': true });
    prendreAuPiege('noeuds'); repondre('fin');
    aller(25, 6); expect(dialogue()).toBe('edo-ch5-corps');
    suivre('poignets', 'retour', 'griffes', 'retour', 'fouiller');
    expect(offertes()).toEqual(['papier']);
    repondre('papier');
    get().fenetreFermer('document');
    expect(get().party.flatMap((h) => h.items ?? []).some((i) => i.trappingId === 'menottes')).toBe(false);
    repondre('fin');
    expect([get().flags['edo-ch5-clos'], objectifs()]).toEqual([true, []]);
  });

  it('qui ne veut pas toucher le mort voit la lettre dépasser d’une botte (l.59)', () => {
    versGartenWeg('fugitif'); prendreAuPiege('defier'); repondre('fin');
    aller(25, 6); suivre('botte', 'papier');
    get().fenetreFermer('document');
    repondre('reflechir', 1);
    expect(dialogue()).toBe('edo-ch4-deduction');
    expect(get().flags['edo-ch5-clos']).toBe(true);
  });

  it('prévenu par la savetière, on fait parler l’étudiant : le piège ne se referme pas (l.17)', () => {
    versGartenWeg('fugitif');
    ruelle(); repondre('fin'); aller(17, 13); parler('savetiere-de-garten-weg'); repondre('fin');
    entrer(); suivre('livre', 'barl', 'livre', 'fin');
    aller(21, 9); parler('employe-de-lock-stock-et-barl'); suivre('trapu', 'fin', 'ecouter', 'fin');
    expect([porte(DEVANT), porte(FOND), sort()]).toEqual([[true, 0], [false, 0], 'mort']);
    aller(17, 13); parler('savetiere-de-garten-weg'); expect(get().dialogue?.nodeId).toBe('muette');
  });
});
