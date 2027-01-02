// MyEdO/game#7981
import { describe, expect, it } from 'vitest';
import gardeRobe from '../../src/data/garde-robe.json';
import { figurineDe, sectionsDeLaGalerie } from '../../src/hote/galerieDesPions';
import { boucheDuCanon } from '../kit/animation/acteur';
import { aUneHampe, estVoute, gardeDe } from '../kit/animation/gardes';
import { porter } from '../kit/animation/gestes';
import { bassinPose, brasPoses, hauteurDuCorps, jambesDeProfil, jambesJouees, longueurDuBras, phaseDe, portee, type Allure } from '../kit/animation/pose';
import { jouer, POSTURES, saisir, type NomDePosture, type Temps } from '../kit/animation/postures';
import { enMainAuTir, pointerLeCanon, tir, viser } from '../kit/animation/tirs';
import { acteurDe } from './acteurs';
import { chasseur } from './cinematiques/bancDesGestes';
import { troupeDuRoi } from './cinematiques/troupeDuRoi';

/** Les têtes au cou tranché, que leur dessin ne monte pas au-dessus du centre du visage. */
const SANS_VISAGE = gardeRobe.filter((t) => t.kind === 'tete' && t.sommet === 0).map((t) => t.id);
const acteursDe = (sections: ReturnType<typeof sectionsDeLaGalerie>) => sections.flatMap((s) => s.groupes.flatMap((g) => g.pions)).flatMap((p) => (p.apparence ? [{ id: p.id, corps: acteurDe(p.apparence), decapite: SANS_VISAGE.some((id) => p.id.startsWith(`${id}-`)) }] : []));
const SECTIONS = sectionsDeLaGalerie(), acteurs = acteursDe(SECTIONS);
/** Les corps à deux bras, sans la section des armes : un même homme y tient chacune. */
const aDeuxBras = acteursDe(SECTIONS.filter((s) => s.id !== 'armes')).filter(({ corps }) => corps.bras);
const loin = ([a, b]: readonly [number, number], [c, d]: readonly [number, number]) => Math.hypot(c - a, d - b);
/** Les ids de `liste` que `faux` retient. */
const ids = <T extends { id: string }>(liste: readonly T[], faux: (a: T) => boolean) => liste.filter(faux).map((a) => a.id);

describe('les acteurs tirés des figurines du jeu', () => {
  it('lit chaque figurine de la galerie en tracés finis et peints', () => {
    expect(acteurs.length).toBeGreaterThan(0);
    expect(ids(acteurs, ({ corps }) => corps.pieces.length === 0 || corps.pieces.some((q) => q.traces.some((t) => !t.boite.every(Number.isFinite) || !/^#\w{6}$/.test(t.fond ?? t.trait ?? ''))))).toEqual([]);
  });

  it('trouve les yeux de chaque humanoïde', () => {
    expect(ids(aDeuxBras, ({ corps, decapite }) => !corps.visage !== decapite)).toEqual([]);
  });

  it('laisse voir le visage par l’ouverture d’une coiffe', () => {
    const entoure = (points: readonly (readonly [number, number])[], [x, y]: readonly [number, number]) =>
      points.filter(([ax, ay], i) => { const [bx, by] = points[(i + 1) % points.length]; return ay > y !== by > y && x < ax + ((y - ay) / (by - ay)) * (bx - ax); }).length % 2 === 1;
    const percees = aDeuxBras.flatMap(({ id, corps }) => (corps.visage?.yeux ?? []).flatMap(([x, y, l, h]) => corps.pieces.flatMap((q) => q.traces)
      .filter((t, i, tous) => t.fond && tous.findIndex((o) => o.visage === 'oeil') < i && t.lignes.filter((c) => entoure(c.points, [x + l / 2, y + h / 2])).length === 2).map(({ troue }) => ({ id, troue }))));
    expect(percees.length, 'prémisse : des coiffes ouvertes sur un visage').toBeGreaterThan(0);
    expect(ids(percees, ({ troue }) => !troue)).toEqual([]);
  });

  it('garde de trois quarts le col d’une cape sous la tête, jamais devant ses yeux', () => {
    const cols = aDeuxBras.flatMap(({ id, corps: { deCote } }) => (deCote?.visage ? [{ id, yeux: deCote.visage.yeux, traces: deCote.pieces.filter((q) => q.nom === 'epaules').flatMap((q) => q.traces) }] : []));
    expect(ids(cols, ({ yeux, traces }) => yeux.some(([x, y]) => traces.some(({ boite: [gauche, haut, l, h] }) => x > gauche && x < gauche + l && y > haut && y < haut + h)))).toEqual([]);
  });

  it('garde sa manche quand le bras bouge : seul le raccord au buste s’efface', () => {
    const fonds = (traces: readonly { fond?: string }[]) => new Set(traces.flatMap((t) => t.fond ?? []));
    const faux = ids(aDeuxBras, ({ corps }) => (['bras-gauche', 'bras-droite'] as const).some((nom) => {
      const traces = corps.pieces.filter((q) => q.nom === nom).flatMap((q) => q.traces), garde = fonds(traces.filter((t) => !t.raccord));
      return [...fonds(traces.filter((t) => t.raccord))].some((k) => !garde.has(k));
    }));
    expect(faux).toEqual([]);
    expect(ids(aDeuxBras, ({ corps: { deCote } }) => !!deCote?.pieces.some((q) => q.traces.some((t) => t.raccord)))).toEqual([]);
    expect(aDeuxBras.some(({ corps }) => corps.pieces.some((q) => q.traces.some((t) => t.raccord))), 'prémisse : des bras cousus au buste').toBe(true);
  });

  it('bouge d’un bloc une troupe sur un seul socle', () => {
    expect(acteurs.filter(({ id }) => ['horde-de-zombies', 'nuee-de-snotlings'].includes(id)).map(({ corps: { bras, jambes, deCote } }) => [bras, jambes, deCote])).toEqual([[null, null, undefined], [null, null, undefined]]);
  });

  it('n’allonge jamais un bras au-delà de sa longueur, et porte la main où elle l’atteint', () => {
    for (const vue of ['face', 'profil'] as const) {
      const faux = ids(aDeuxBras, ({ corps }) => ([0, 1] as const).some((i) => [[0.4, 0.5], [0.9, 0], [-0.5, 0.6], [3, -2]].some(([u, v]) => {
        const ou = portee(corps, i, u, v), mains: Allure['mains'] = [{ ou }, { ou }], b = brasPoses(corps, { vue, mains })![i], l = longueurDuBras(corps.bras![i]);
        const [haut, bas] = [loin(b.epaule, b.coude), loin(b.coude, b.main)];
        return haut > l / 2 + 1e-6 || bas > l / 2 + 1e-6 || (loin(b.epaule, ou) < l * 0.99 && loin(b.main, ou) > 1e-6);
      })));
      expect(faux).toEqual([]);
    }
  });

  it('plante le bâton de qui en tient un, sa lance ou sa hallebarde levée devant lui', () => {
    const hampes = aDeuxBras.map(({ id, corps }) => ({ id, corps: corps.deCote ? { ...corps.deCote, bras: corps.deCote.bras ?? corps.bras, arme: corps.arme } : corps })).filter(({ corps }) => corps.jambes && corps.arme && !estVoute(corps) && aUneHampe(corps));
    expect(hampes.length).toBeGreaterThan(0);
    expect(ids(hampes, ({ corps }) => { const { arme: [direction, loin, angle] } = gardeDe(corps); return !(direction > 40 && direction < 130 && loin <= 1 && angle! < 60 && (corps.arme!.baton ? Math.abs(angle!) < 10 : true)); })).toEqual([]);
  });

  it('plie le coude vers l’arrière quand il marche de profil, la main devant lui', () => {
    expect(ids(aDeuxBras, ({ corps }) => {
      const b = brasPoses(corps, { vue: 'profil', mains: [{ ou: portee(corps, 0, 0.5, 0.4, 1) }, { ou: portee(corps, 1, 0.5, 0.4, 1) }] })![0];
      return b.coude[0] >= (b.epaule[0] + b.main[0]) / 2;
    })).toEqual([]);
  });

  it('pose toujours un pied au sol, et ne le laisse pas glisser tant qu’il est à plat', () => {
    const marcheurs = aDeuxBras.map(({ id, corps }) => ({ id, corps: corps.deCote ?? corps })).filter(({ corps }) => corps.jambes);
    expect(marcheurs.length).toBeGreaterThan(0);
    expect(ids(marcheurs, ({ corps }) => {
      const [, J] = jambesJouees(corps), unPas = (Math.PI * 100) / phaseDe(corps, { chemin: 100, ampleur: 1 });
      const temps = Array.from({ length: 40 }, (_, i) => {
        const chemin = (i * unPas) / 20, allure: Allure = { vue: 'profil', marche: { chemin, ampleur: 1 } }, [fond, pres] = jambesDeProfil(corps, allure)!;
        /** La part de la foulée du pied du premier plan, qui porte à plat de 0,8 à 1,4. */
        const part = i / 20;
        return { x: chemin + pres.ou([(J.semelle[0] + J.semelle[1]) / 2, J.sol])[0], aPlat: part >= 0.8 && part <= 1.4, vide: hauteurDuCorps(corps, allure) - Math.max(fond.sol, pres.sol) };
      });
      const appui = temps.filter((q) => q.aPlat).map((q) => q.x);
      return temps.some((q) => Math.abs(q.vide) > 1e-6) || Math.max(...appui) - Math.min(...appui) > unPas * 0.15;
    })).toEqual([]);
  });

  it('tient la hampe d’une arme à deux mains au-dessus du sol, sans que son pied y entre', () => {
    const armes = aDeuxBras.filter(({ corps }) => corps.arme);
    expect(armes.length).toBeGreaterThan(0);
    expect(ids(armes, ({ corps }) => {
      const allure: Allure = { vue: 'profil', marche: { chemin: 20, ampleur: 0.8 } }, [gauche, { ou, angle = 0 }] = porter(corps, allure, ['hampe', ['garde', 'arme']])!;
      const ecart = [gauche.ou[0] - ou[0], gauche.ou[1] - ou[1]], pied = ou[1] + corps.arme!.sousLePoing * Math.cos(angle);
      return pied > hauteurDuCorps(corps, allure) + 1e-6 || Math.abs(ecart[0] * Math.cos(angle) + ecart[1] * Math.sin(angle)) > 1e-6;
    })).toEqual([]);
  });

  it('balance le bras libre à l’opposé de la jambe de son côté', () => {
    expect(ids(aDeuxBras.filter(({ corps }) => corps.jambes), ({ corps }) => {
      const unPas = (Math.PI * 100) / phaseDe(corps, { chemin: 100, ampleur: 1 }), allure: Allure = { vue: 'profil', marche: { chemin: unPas / 2, ampleur: 1 } };
      /** Ce dont chaque cheville avance sur sa pose debout. */
      const [fond, pres] = jambesDeProfil(corps, allure)!.map((j, i) => { const { cheville } = jambesJouees(corps)[i]; return j.ou(cheville)[0] - jambesDeProfil(corps, { vue: 'profil' })![i].ou(cheville)[0]; });
      /** De trois quarts, le bras gauche est du fond ; tourné sans dessin à lui, c'est le droit. */
      const [gauche, droite] = porter(corps, allure, [null, null])!.map((m, i) => m.ou[0] - porter(corps, { vue: 'profil' }, [null, null])![i].ou[0]);
      return Math.sign(gauche - droite) !== Math.sign(corps.deCote ? pres - fond : fond - pres);
    })).toEqual([]);
  });

  it('tient sur ses deux pieds, sauf celui qu’il lève haut, de la garde au genou à terre, sans allonger une jambe', () => {
    const tenues = (Object.keys(POSTURES) as NomDePosture[]).filter((nom) => !['aGenoux', 'prostre', 'surLeDos', 'surLeVentre'].includes(nom));
    expect(ids(aDeuxBras.filter(({ corps }) => corps.jambes), ({ corps }) => tenues.some((nom) => {
      const { allure } = jouer(corps, 0, [[0, 0, nom]], { echelle: 1 }), jambes = jambesDeProfil(corps, allure)!;
      return jambesJouees(corps).some((J, i) => {
        const os = loin(J.hanche, J.genou) + loin(J.genou, J.cheville), [bx, by] = bassinPose(corps, allure), cheville = jambes[i].ou(J.cheville), hanche = jambes[i].ou(J.hanche);
        const bas = Math.max(...J.semelle.map((x) => jambes[i].ou([x, J.sol])[1])), leve = allure.appuis![i].leve ?? 0;
        return ![bx, by, ...cheville].every(Number.isFinite) || loin(hanche, cheville) > os + 0.5 || (leve < -0.3 * corps.hanche && Math.abs(bas + leve) > 1.5 * J.unite);
      });
    }))).toEqual([]);
  });

  it('garde au sol, d’une posture à l’autre, le pied qui ne change pas de place', () => {
    const jeu: readonly Temps[] = [[0, 0, 'garde'], [400, 0, 'garde', 'doux', { penche: 30, bassin: [0.1, 0.2] }]];
    expect(ids(aDeuxBras.filter(({ corps }) => corps.jambes), ({ corps }) => {
      const pieds = [0, 100, 200, 300, 400].map((ms) => { const { x, allure } = jouer(corps, ms, jeu, { echelle: 1 }); return allure.appuis!.map((a) => x + a.x); });
      return pieds.some((p) => p.some((x, i) => Math.abs(x - pieds[0][i]) > 1e-6));
    })).toEqual([]);
  });

  it('passe sans saut de la marche à une posture', () => {
    const marche: Allure = { vue: 'profil', marche: { chemin: 20, ampleur: 1 }, penche: 0.2 };
    expect(ids(aDeuxBras.filter(({ corps }) => corps.jambes && !corps.robe), ({ corps }) => {
      const avant: Allure = { ...marche, mains: porter(corps, marche, [null, null]) }, { allure } = jouer(corps, 0, [[0, 0, 'debout', 'doux', saisir(corps, avant)]], { echelle: 1 });
      const [chevilles, apres] = [avant, allure].map((a) => jambesDeProfil(corps, a)!.map((j, i) => { const [x, y] = j.ou(jambesJouees(corps)[i].cheville); return [x, y - hauteurDuCorps(corps, a)] as const; }));
      const mains = [avant, allure].map((a) => brasPoses(corps, a)!.map((b) => b.main));
      return chevilles.some((c, i) => loin(c, apres[i]) > 2.5) || mains[0].some((m, i) => loin(m, mains[1][i]) > 2.5);
    })).toEqual([]);
  });
});

describe('les acteurs tournés de trois quarts', () => {
  it('se tournent dès qu’ils ont deux bras et deux jambes, en tracés finis, leur visage du côté où ils regardent', () => {
    const jambes = aDeuxBras.filter(({ corps }) => corps.jambes && !corps.robe);
    expect(jambes.length).toBeGreaterThan(200);
    expect(ids(jambes, ({ corps: { deCote, visage }, decapite }) => !deCote?.jambes || !deCote.visage !== decapite || deCote.pieces.some((q) => q.traces.some((t) => !t.boite.every(Number.isFinite)))
      || (!!visage && !!deCote.visage && visage.yeux.length > 1 && deCote.visage.yeux[0][0] <= visage.yeux[0][0]))).toEqual([]);
  });

  it('n’ont sous leur robe qu’un pied par jambe, rattaché à elle jusque sous le genou', () => {
    const robes = aDeuxBras.filter(({ corps }) => corps.deCote?.robe);
    expect(robes.length).toBeGreaterThan(30);
    expect(ids(robes, ({ corps: { deCote, pieces } }) => {
      const [, , ourlet] = pieces.find(({ nom }) => nom === 'robe')!.boite;
      return deCote!.jambes!.some(({ semelle: [talon, pointe], traces, hanche }) => pointe - talon > 0.45 * ourlet || Math.min(...traces.map((t) => t.boite[1])) > 0.3 * hanche[1]);
    })).toEqual([]);
  });

  it('gardent à part les pans d’un manteau ouvert, qui ne marchent pas avec leurs jambes', () => {
    const { pieces } = chasseur('epee').deCote!, tracesDe = (nom: RegExp) => pieces.filter((q) => nom.test(q.nom)).flatMap((q) => q.traces);
    expect([tracesDe(/^pan(-fond)?$/).length > 0, tracesDe(/^(jambe|tibia|pied)-/).filter((t) => t.pan)]).toEqual([true, []]);
  });

  it.each([-1, 1] as const)('le canon au lâcher pointe de sa bouche vers la cible dans le sens %i', (sens) => {
    const corps = chasseur('pistolet'), cible = [108 * sens, -3] as const;
    const { x, allure } = jouer(corps, 800, tir('poing', 800, { x: 0, sens, echelle: 1 }), { echelle: 1, versLaGauche: sens < 0, ...enMainAuTir('poing', 0) });
    const place = { x, y: 0, echelle: 1 }, { bouche, pente } = pointerLeCanon(corps, place, allure, 'poing', cible);
    const vise = viser(corps, allure, 'poing', 0, pente), angle = (vise.mains![1].angle ?? 0) + (vise.penche ?? 0);
    expect(boucheDuCanon(corps, place, vise)).toEqual(bouche);
    expect(Math.atan2(cible[1] - bouche[1], sens * (cible[0] - bouche[0]))).toBeCloseTo(angle - Math.PI / 2, 2);
  });

  it('tendent l’arc de la main du fond, la corde dans l’autre, et lèvent le tout vers leur cible', () => {
    const archers = ['humain', 'elfe-haut-et-sylvain', 'nain', 'gobelin', 'skaven'].flatMap((id) => (['arc', 'arc-long'] as const).map((arc) => ({ id: `${id} ${arc}`, corps: acteurDe(figurineDe(id, { creature: { id }, inventaire: { [arc]: true } } as Parameters<typeof figurineDe>[1])) }))).filter(({ corps }) => corps.deCote && corps.arme?.corde);
    expect(archers.length).toBeGreaterThan(3);
    expect(ids(archers, ({ corps }) => {
      const { allure } = jouer(corps, 750, tir('arc', 800, { x: 0, sens: 1, echelle: 1 }), { echelle: 1, ...enMainAuTir('arc', -50) }), [arc, corde] = allure.mains!, haut = viser(corps, allure, 'arc', -50, 0.4);
      return arc.tient !== 'arme' || corde.tient !== 'corde' || arc.ou[0] - corde.ou[0] < 0.7 * longueurDuBras(corps.bras![0]) || haut.mains![0].ou[1] >= arc.ou[1];
    })).toEqual([]);
  });
  const T = troupeDuRoi(), troupe = [T.sigmar, T.roi, T.vagraz, ...T.captifs, ...T.unberogens, ...T.orcs].map((corps, id) => ({ id: String(id), corps }));

  it('gardent les bras et l’arme de leur figurine, et leurs deux jambes', () => {
    expect(ids(troupe, ({ corps: { deCote, ...face } }) => !deCote?.jambes || !deCote.visage?.bouche || !deCote.arme || deCote.arme.auDessus !== face.arme!.auDessus
      || deCote.bras!.some((b, i) => b.longueurs.some((l, k) => l !== face.bras![i].longueurs[k])))).toEqual([]);
  });

  it('ne tiennent jamais leur main ni leur arme en travers du visage, en garde comme au pas', () => {
    expect(ids(troupe, ({ corps }) => {
      const { yeux, bouche } = corps.deCote!.visage!, pas: Allure = { vue: 'profil', marche: { chemin: 0, ampleur: 0 } };
      const mains = [...jouer(corps, 0, [[0, 0, 'garde']], { echelle: 1, objet: 'arme' }).allure.mains!, ...porter(corps, pas, [null, ['garde', 'arme']])!].filter((main) => main.tient);
      return mains.some(({ ou: [x, y], angle = 0 }) => [...yeux, bouche!].some(([X, Y, l, h]) => { const u = y - (Y + h / 2); return u > 0 && Math.abs(x + Math.tan(angle) * u - (X + l / 2)) < l / 2; }));
    })).toEqual([]);
  });

  it('écartent les pieds de l’attaque comme la figurine de face, le pied de l’arme du côté de qui regarde', () => {
    const { allure } = jouer(T.sigmar, 0, [[0, 0, 'fente']], { echelle: 1 });
    expect(allure.appuis![1].x).toBeGreaterThan(allure.appuis![0].x);
  });
});
