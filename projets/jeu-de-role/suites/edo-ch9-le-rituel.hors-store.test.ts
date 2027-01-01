/**
 * Chapitre 9 (EDO, pages 103 à 111) sur le paquet RÉEL, l’Ostendamm : l’Entrepôt 17, le rituel, la porte ouverte et le départ.
 * Aucune donnée de fixture. #693
 */
import { describe, expect, it } from 'vitest';
import { creditBourse } from '../../../src/noyau/bourseFlow';
import { applyEffects } from '../../../src/noyau/effets/effets';
import {
  abattre, aller, banc, cachee, dialogue, duo, entite, ferme, gagnes, get, heureDuJour, jouerLaCampagne, lancer, offertes, passerLaNuit, px, repondre, sonner, sous, suivre, tomber, unPas, vaincre, voir,
} from '../../../src/noyau/campagneJouee.testkit';
import { draineCascade, naitreDOffice } from '../../../src/noyau/cascade.testkit';
import { franchirLeRound, lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { diligenceCampaign } from '../campagnes';
import { SOURCE_DE_TEST } from '../../../src/noyau/bourse.testkit';

jouerLaCampagne(diligenceCampaign);
const OSTENDAMM = 'bogenhafen-ostendamm', FORT = 'bogenhafen-les-piques', MOUILLAGE = 'mouillage-sur-la-bogen', QUAIS = 'bogenhafen-quais';
const RATE = 99;
const su = (id: string) => get().flags[`edo-ch9-${id}`] === true;
const noeud = () => get().dialogue?.nodeId;
const ou = () => get().scene?.id;
const stade = (indice: string) => get().clues[`edo-ch9-indice-${indice}`]?.stadeCourant;
/** La foule, poussée jusqu’à en sortir ; ce qui en tombe est abattu. */
const sortirDeLaFoule = () => {
  for (let i = 0; i < 12 && (get().dialogue || get().battle); i++) { if (get().battle) abattre('horreur-quais'); else repondre(offertes()[0], 1); }
};
const destins = () => get().party.map((h) => h.fate ?? 0);
const TRAQUES = {
  'edo-ch4-depart': true, 'edo-ch4-attaque-finie': true, 'edo-ch4-clos': true,
  'edo-ch5-clos': true, 'edo-ch6-clos': true, 'edo-ch7-demon-vu': true, 'edo-ch7-clos': true, 'edo-ch8-jour-2': true, 'edo-ch8-jour-3': true, 'edo-ch8-jour-4': true, 'edo-ch8-clos': true,
  'edo-ch9-commence': true, 'edo-ch9-message': true, 'edo-ch9-traque': true, 'edo-ch9-accuses': true, 'edo-ch8-recherche': true, 'edo-ch9-brume': true, 'edo-ch9-entrepot': true,
};
const PHASES = ['franz', 'ordo', 'victime', 'sang', 'rituel', 'parchemin', 'anneau'];

/** Traqués sur l’Ostendamm, à la phase `phase` de la nuit (aucune : avant l’arrivée de Franz), `heure` sonnée. */
function laNuit(phase: string | undefined, heure: number, flags: Record<string, boolean> = {}, scene = OSTENDAMM): void {
  const passees = phase ? PHASES.slice(0, PHASES.indexOf(phase) + 1).map((p) => [`edo-ch9-nuit-${p}`, true]) : [];
  lancer(duo(), scene, { ...TRAQUES, ...Object.fromEntries(passees), ...flags });
  creditBourse(get, banc.setState, get().party[0].id, { gold: 60, silver: 0, brass: 0 }, SOURCE_DE_TEST);
  sonner(heure);
}
/** Devant l’Entrepôt 13, une page de l’arrivée refermée. */
const devantLeTreize = () => { aller(66, 22); if (dialogue() === 'edo-ch9-la-brume') { ferme(); unPas(); } };

describe('l’Entrepôt 17 (EDO, page 104)', () => {
  it('Georges dit « Eh », ses bergers mordent, et le Guet vient au bruit', () => {
    laNuit(undefined, 19); aller(87, 21); if (dialogue() === 'edo-ch9-la-brume') { ferme(); unPas(); }
    expect(dialogue()).toBe('edo-ch9-le-dix-sept');
    repondre('forcer', 1); expect(dialogue()).toBe('edo-ch9-georges');
    suivre('parler', 'partir'); expect(dialogue()).toBe('edo-ch9-georges-range'); ferme();
    laNuit(undefined, 19); aller(87, 21); if (dialogue() === 'edo-ch9-la-brume') { ferme(); unPas(); }
    repondre('forcer', 1); repondre('avancer'); naitreDOffice(banc.getState);
    for (let r = 0; r < 11 && !get().battle!.combatants.some((c) => c.id === 'garde-du-quai-1'); r++) { lancerLeRoundDu(banc); franchirLeRound(banc, []); }
    expect(get().battle!.combatants.filter((c) => c.id.startsWith('garde-du-quai')).length).toBe(4);
    abattre('kaden', 'wrench', ...[1, 2, 3, 4].map((i) => `garde-du-quai-${i}`)); expect(dialogue()).toBe('edo-ch9-bergers-battus');
  });
});

describe('l’Entrepôt 13, avant les autres (EDO, pages 104 à 107)', () => {
  it('Franz, seul avec sa cuillère, se laisse renvoyer ; sans chandeliers, pas de rituel', () => {
    laNuit('franz', 19); devantLeTreize(); expect(dialogue()).toBe('edo-ch9-franz-arrive');
    repondre('entrer'); expect(dialogue()).toBe('edo-ch9-franz-seul');
    repondre('rentrer', 1); repondre('chandeliers'); expect([dialogue(), su('dejoue')]).toEqual(['edo-ch9-place-nette', true]);
    const avant = px(), d = destins();
    suivre('suite', 'laisser'); expect([dialogue(), heureDuJour()]).toEqual(['edo-ch9-un-cri', 0]);
    repondre('suite'); expect([dialogue(), gagnes(avant), destins().map((n, i) => n - d[i])]).toEqual(['edo-ch9-apres', [200, 200], [1, 1]]);
  });
});

describe('le rituel, vu et rompu (EDO, pages 104 à 107)', () => {
  it('entre les caisses, toute la nuit passe, et un bocal de cerises éteint la bougie', () => {
    laNuit(undefined, 19); devantLeTreize(); expect(dialogue()).toBe('edo-ch9-le-treize');
    repondre('entrer'); expect([dialogue(), noeud()]).toEqual(['edo-ch9-guet-dedans', 'avant']);
    for (const p of ['franz', 'ordo', 'victime']) { repondre('attendre', 1); expect(noeud()).toBe(p); }
    repondre('bocal', 1); expect(dialogue()).toBe('edo-ch9-cerises');
    repondre('visage'); repondre('combattre'); abattre('gideon'); expect(dialogue()).toBe('edo-ch9-gideon-tombe');
    repondre('suite'); expect([dialogue(), su('dejoue')]).toEqual(['edo-ch9-rompu', true]);
    repondre('suivre', 1); repondre('regarder'); repondre('suite', 1); expect([su('temoins'), dialogue()]).toEqual([true, 'edo-ch9-apres-la-fumee']);
    repondre('suite'); expect([dialogue(), noeud()]).toEqual(['edo-ch9-apres', 'goertrin']);
    repondre('suivre'); unPas(); expect([ou(), dialogue(), su('traque')]).toEqual([FORT, 'edo-ch9-goertrin', false]);
  });

  it('dehors, une flèche entre les lattes ; douze gourdins, un de plus à chaque Round', () => {
    laNuit('rituel', 22); devantLeTreize(); expect(dialogue()).toBe('edo-ch9-le-treize-garde');
    repondre('bache'); expect([dialogue(), noeud()]).toEqual(['edo-ch9-guet-dehors', 'rituel']);
    repondre('tirer', 1); expect(dialogue()).toBe('edo-ch9-bougie-morte');
    laNuit('rituel', 22); devantLeTreize(); repondre('attaquer');
    expect([!!get().battle, get().battle!.combatants.filter((c) => c.id.startsWith('gourdin')).length]).toEqual([true, 2]);
  });

  it('battus dans le cercle, on se réveille liés ; le sel effacé, minuit sonne et l’Œil prend Teugen', () => {
    laNuit('parchemin', 23); devantLeTreize(); repondre('attaquer'); tomber();
    expect(dialogue()).toBe('edo-ch9-ligotes');
    repondre('voir'); repondre('ramper', 1); expect(dialogue()).toBe('edo-ch9-sel');
    repondre('suite', 1); expect([dialogue(), su('dejoue'), heureDuJour()]).toEqual(['edo-ch9-l-oeil', true, 0]);
    repondre('voir', 1); repondre('suite'); expect(stade('teugen')).toBe('ame');
    repondre('suite', 1); expect(dialogue()).toBe('edo-ch9-le-regard');
    repondre('suite', 1); expect([dialogue(), entite('gideon')]).toEqual(['edo-ch9-apres', undefined]);
  });
});

describe('ce que la nuit laisse derrière elle (EDO, pages 104 à 107)', () => {
  it('les gourdins battus le restent : on souffle, et la porte attend', () => {
    laNuit('rituel', 22, { 'edo-ch9-voie-libre': true }); devantLeTreize();
    repondre('attaquer'); expect([dialogue(), noeud(), !!get().battle]).toEqual(['edo-ch9-voie-libre', 'n', false]);
    repondre('souffler'); voir('croix-rouge-n13'); repondre('attaquer'); expect([dialogue(), noeud()]).toEqual(['edo-ch9-voie-libre', 'encore']);
  });

  it('la femme encore liée quand le héraut tombe s’en va, et le feu ne la rend que si elle vit', () => {
    laNuit('victime', 21); devantLeTreize(); repondre('bache'); repondre('tirer', 1); suivre('visage', 'combattre'); abattre('gideon');
    expect([dialogue(), noeud()]).toEqual(['edo-ch9-gideon-tombe', 'femme']); repondre('suite'); expect(su('femme-sauvee')).toBe(true);
  });

  it('Teugen tombé le premier ne crie plus : l’Œil ne le relève pas', () => {
    laNuit('parchemin', 23, { 'edo-ch9-voie-libre': true }); devantLeTreize(); suivre('attaquer', 'entrer', 'combattre'); vaincre('teugen-au-treize', 'gideon');
    banc.setState((s) => ({ flags: { ...s.flags, 'edo-ch9-retarde': true } })); get().fenetreFermer('victoire');
    expect(dialogue()).toBe('edo-ch9-teugen-mort');
  });
});

describe('la porte ouverte (EDO, pages 107 à 109)', () => {
  it('la dernière attente ouvre le puits ; la foule, la rivière, et une ville de moins sur la carte', () => {
    laNuit('anneau', 23, {}); devantLeTreize(); repondre('bache'); repondre('attendre', 1);
    expect([dialogue(), su('porte-ouverte')]).toEqual(['edo-ch9-le-puits', true]);
    repondre('reculer', 1); repondre('comprendre', 1); suivre('regarder', 'courir'); expect(su('feu')).toBe(true);
    get().quitterLaScene(QUAIS); draineCascade(banc.getState);
    aller(31, 26); sortirDeLaFoule(); unPas(); sortirDeLaFoule(); voir('josef-a-bogenhafen'); expect(noeud()).toBe('largue');
    repondre('monter'); unPas(); expect([ou(), get().flags['edo-bogenhafen-detruite']]).toEqual([MOUILLAGE, true]);
  });

  it('la nuit passée en ville, on saute du bord ; au mouillage, on repart vers Weissbruck', () => {
    laNuit('anneau', 3, { 'edo-ch9-porte-ouverte': true, 'edo-ch9-puits-vu': true, 'edo-ch9-puits-gagne': true }, QUAIS);
    aller(31, 26); expect(dialogue()).toBe('edo-ch9-le-puits-gagne');
    repondre('sauter', 1); unPas(); expect([ou(), dialogue(), get().flags['edo-bogenhafen-detruite']]).toEqual([MOUILLAGE, 'edo-ch9-plus-de-ville', true]);
    repondre('suite'); repondre('suite', 1); expect(offertes()).toEqual(['altdorf', 'josef-refugies', 'fin']);
    repondre('fin'); expect([su('clos'), get().flags['edo-tome-1-clos']]).toEqual([true, true]);
  });
});

describe('le départ (EDO, pages 109 à 111)', () => {
  const minuitPasse = (flags: Record<string, boolean> = {}) => { laNuit('anneau', 0, { 'edo-ch9-dejoue': true, ...flags }); aller(66, 22); expect(dialogue()).toBe('edo-ch9-apres'); if (noeud() === 'n') repondre('nous'); };
  it('par Josef, sous les saules : la ville passe, et la nuit revient à qui a trop vu', () => {
    minuitPasse({ 'edo-ch9-lettre': true });
    banc.setState((s) => ({ party: s.party.map((h, i) => (i ? h : { ...h, jauges: { ...h.jauges, 'echecs-de-terreur': { score: 2 } } })) }));
    repondre('josef', 1); repondre('monter'); unPas(); expect([ou(), dialogue()]).toEqual([MOUILLAGE, 'edo-ch9-au-coude']);
    repondre('suite'); repondre('suite', RATE);
    expect([noeud(), get().party[0].jauges?.['echecs-de-terreur']?.score ?? 0]).toEqual(['pistes', 0]);
    expect(offertes()).toContain('herzen');
  });

  it('Baumann cache une semaine, quatre couronnes par tête', () => {
    minuitPasse({ 'edo-ch8-baumann-vend': true });
    const avant = sous(), t = get().gameTime; repondre('baumann'); repondre('payer'); passerLaNuit(); unPas();
    expect([ou(), dialogue(), avant - sous()]).toEqual([FORT, 'edo-ch9-une-semaine', 3840]);
    expect(get().gameTime - t).toBeGreaterThan(6 * 1440);
    expect(noeud()).toBe('n'); repondre('suite'); expect([dialogue(), noeud()]).toEqual(['edo-ch9-le-lendemain', 'sept-jours']);
  });

  it('ce que le Guet avait pris revient avec Baumann, ou sort de l’armoire de Goertrin', () => {
    const saisir = () => applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'groupe', ops: [{ op: 'confisquer', tout: true, enDepot: true }] }]);
    const objets = () => get().party.map((h) => h.items?.length ?? 0);
    laNuit('anneau', 0, { 'edo-ch9-dejoue': true, 'edo-ch8-baumann-vend': true }); const avant = objets(); saisir(); expect(objets()).not.toEqual(avant);
    creditBourse(get, banc.setState, get().party[0].id, { gold: 60, silver: 0, brass: 0 }, SOURCE_DE_TEST);
    aller(66, 22); repondre('nous'); repondre('baumann'); repondre('payer'); passerLaNuit(); unPas(); expect(noeud()).toBe('sac'); repondre('suite'); expect(objets()).toEqual(avant);
    laNuit('anneau', 0, { 'edo-ch9-dejoue': true, 'edo-ch9-temoins': true }); saisir(); aller(66, 22); repondre('suivre'); unPas(); suivre('tout', 'oui', 'suite');
    expect(dialogue()).toBe('edo-ch9-l-armoire'); repondre('suite'); expect([dialogue(), objets()]).toEqual(['edo-ch9-le-lendemain', avant]);
  });

  it('une barque, vide ou habitée, ne se propose qu’une fois', () => {
    minuitPasse(); repondre('barque'); expect(dialogue()).toMatch(/^edo-ch9-barque-(vide|habitee)$/);
    if (dialogue() === 'edo-ch9-barque-vide') { repondre('ramer'); unPas(); expect(ou()).toBe(MOUILLAGE); return; }
    repondre('partir'); expect(offertes()).not.toContain('barque'); expect(cachee('teugen-au-treize')).toBe(true);
  });
});
