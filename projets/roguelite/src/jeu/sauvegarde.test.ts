import { afterEach, describe, expect, it, vi } from 'vitest';
import { opsSurUnMembre, sauvegarderLaPartieDuRoguelite, TROPHEE, unitesDuTrapping } from '../noyau';
import { charger, CLE_DE_LA_SAUVEGARDE, sauver } from '../sauvegarde';
import { installerLeStockageDuBanc } from '../../recette/noyau.testkit';
import { bourseDe, herosDuGroupe, nouvellePartie, partir, PROFILS, recrue } from './index';
import { couronnes, poserLaBourse } from './bourse.testkit';
import { auComptoir, prendreUneGraine } from './outils';
import { duProfil } from './groupe.testkit';

afterEach(() => { vi.unstubAllGlobals(); });

describe('la sauvegarde du navigateur par jeu (#5251, #5306)', () => {
  it('garde le groupe et la réserve de Grisefosse, les candidats, les bourses, les trophées et le tirage de préparation', () => {
    const e = nouvellePartie(7);
    const depart = e.roster.map((h) => h.c.id);
    const soldat = e.roster.find(duProfil(e, 'soldat'))!;
    const ingenieur = recrue(e, PROFILS.find((p) => p.id === 'ingenieur')!);
    poserLaBourse(e, 30, [soldat]);
    auComptoir(e, opsSurUnMembre(soldat.c.id, [{ op: 'giveTrapping', objet: { id: TROPHEE }, count: 3 }]));
    expect(unitesDuTrapping([e.heros(soldat.c.id)!.c], TROPHEE)).toBe(3);
    expect(partir(e, 'reikwald', [...depart, soldat.c.id])).toBeNull();
    expect(e.engages.map((h) => h.c.id).sort()).toEqual(depart.sort());
    expect(e.expedition!.bourseAuDepart).toEqual(bourseDe(herosDuGroupe(e)));
    const m = installerLeStockageDuBanc();
    expect(sauver(e)).toBe(true);
    expect([...m.contenu.keys()]).toEqual([CLE_DE_LA_SAUVEGARDE]);
    const relue = charger()!;
    const pieces = (id: string) => relue.heros(id)!.c.items!.map((i) => i.trappingId);
    expect(pieces(soldat.c.id).filter((id) => id === 'bouclier')).toHaveLength(1);
    expect(pieces(ingenieur.c.id).filter((id) => id === 'pistolet')).toHaveLength(1);
    expect(unitesDuTrapping([relue.heros(soldat.c.id)!.c], TROPHEE)).toBe(3);
    expect(relue.trophees).toBe(3);
    expect(relue.engages.map((h) => h.c.id)).toEqual(e.engages.map((h) => h.c.id));
    expect(relue.candidats.map((h) => h.c.id)).toEqual(e.candidats.map((h) => h.c.id));
    expect(relue.roster.map((h) => [h.c.id, couronnes([h])])).toEqual(e.roster.map((h) => [h.c.id, couronnes([h])]));
    expect(relue.etat.gameTime).toBe(e.etat.gameTime);
    const tirageMecanique = sauvegarderLaPartieDuRoguelite(relue.session, 'test').tirage;
    const prochaineGraine = prendreUneGraine(e);
    expect(prendreUneGraine(relue)).toBe(prochaineGraine);
    expect(prendreUneGraine(relue)).toBe(prochaineGraine + 1);
    expect(sauvegarderLaPartieDuRoguelite(relue.session, 'test').tirage).toEqual(tirageMecanique);
    e.session.partie.fermer();
    relue.session.partie.fermer();
  });

  it('écarte le format précédent et l’ancien emplacement propre au roguelite', () => {
    const e = nouvellePartie(7);
    const document = sauvegarderLaPartieDuRoguelite(e.session, 'test');
    installerLeStockageDuBanc().setItem('grisefosse-v1', JSON.stringify(document));
    expect(charger()).toBeNull();
    installerLeStockageDuBanc().setItem(CLE_DE_LA_SAUVEGARDE, JSON.stringify({ ...document, version: 'ancien-format' }));
    expect(charger()).toBeNull();
    e.session.partie.fermer();
  });
});
