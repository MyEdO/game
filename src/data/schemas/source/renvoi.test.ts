// Banc du résolveur de renvois (#1393) sur des livres FORGÉS (#5573 : jamais le `Source/` vivant).
import { describe, it, expect } from 'vitest';
import { couvertureDe, fragmentCellule, parseChapitre, resoudreAdresse, resoudreFragment, tablesOf } from './decoupe.ts';
import { indexerLivre, renvoisDe, renvoisDuLivre, resoudreRenvoi, type RenvoiDuLivre } from './renvoi.ts';

describe('renvoisDe — motifs VO', () => {
  it('rend le folio, la fin de plage, la clause et la phrase', () => {
    const [r] = renvoisDe('After attacking, you may spend Momentum (page 168) to attack again.', 'VO');
    expect(r).toMatchObject({ folio: 168, fin: null, clause: 'After attacking, you may spend Momentum ' });
    expect(r.phrase).toBe('After attacking, you may spend Momentum (page 168) to attack again.');
  });

  it('lit les quatre formes de plage : demi-cadratin, trait d’union, « and », « to »', () => {
    const fins = (t: string) => renvoisDe(t, 'VO').map((r) => [r.folio, r.fin]);
    expect(fins('Traits (see pages 356–361)')).toEqual([[356, 361]]);
    expect(fins('Traits (see pages 356-361)')).toEqual([[356, 361]]);
    expect(fins('Animosity (see page 183 and 356)')).toEqual([[183, 356]]);
    expect(fins('rules on pages 12 to 14')).toEqual([[12, 14]]);
  });

  it('borne la clause au renvoi précédent et à la parenthèse close qui le précède', () => {
    const [a, b] = renvoisDe('under *Advance Career* (page 196) and *Change Career* (page 197) Endeavours', 'VO');
    expect(a.clause).toBe('under *Advance Career* ');
    expect(b.clause).toBe(' and *Change Career* ');
    const [c] = renvoisDe('Toughness Bonus (doubled), and the *Hardy* Talent (see page 40).', 'VO');
    expect(c.clause).toBe(', and the *Hardy* Talent ');
  });

  it('une LISTE de pages rend un renvoi par page, liaison après la virgule comprise', () => {
    const pages = (t: string) => renvoisDe(t, 'VO').map((r) => [r.folio, r.fin]);
    expect(pages('- **Weapons:** Page 301, 303')).toEqual([[301, null], [303, null]]);
    expect(pages('For more on Movement, see page 156, and 162 for moving in comabt.')).toEqual([[156, null], [162, null]]);
    const [a, b] = renvoisDe('- **Weapons:** Page 301, 303', 'VO');
    expect(b.clause).toBe(a.clause);
  });

  it('une cellule de table borne la clause', () => {
    expect(renvoisDe('| 95–98 | Dwarf (page 30)    |', 'VO')[0].clause).toBe(' Dwarf ');
  });

  it('une langue sans motifs est une erreur, jamais un texte sans renvoi', () => {
    expect(() => renvoisDe('voir page 12', 'VF')).toThrow(/VF/);
  });
});

describe('resoudreRenvoi — cas canoniques, sur un livre FORGÉ', () => {
  const ancre = (n: number) => `<span id="page-${n}-0" data-folio="${n}"></span>`;
  const livre = indexerLivre('forge', 'VO', [
    { fichier: '01 - Attacking.md', parse: parseChapitre([
      `# ${ancre(20)}**ATTACKING**`, '', 'You may spend Momentum (page 21) to strike again.', '',
      'You read from a grimoire (see page 22) at need.', '', 'Roll on the Hit Locations table (page 23).', '',
      'Check the Skill Costs table (page 24).', '', 'Your job (page 25) shapes you.', '', 'Amputation lasts (see pages 26–27).', '',
      'Spells that cause *Fear* (see page 28) are rare.', '', `${ancre(21)}The fight goes on.`,
    ].join('\n')) },
    { fichier: '02 - Momentum.md', parse: parseChapitre([
      `# ${ancre(21)}**MOMENTUM**`, '', 'Momentum carries you.', '',
      `# ${ancre(22)}**Grimoires**`, '', 'Books of spells.', '',
      `# ${ancre(23)}**2: Determine Hit Location**`, '', 'Roll to find where.', '', '**HIT LOCATIONS**', '',
      '| d100 | Location |', '|---|---|', '| 01–09 | Head |', '',
      `# ${ancre(24)}**Advances**`, '', 'Costs vary.', '',
      `# ${ancre(25)}**Upbringing**`, '', 'Childhood.', '',
      `# ${ancre(26)}**Wounds**`, '', 'Hurt.', '', `${ancre(27)}Still hurt.`, '',
      `# ${ancre(28)}**Fear (Rating)**`, '', 'Be afraid.',
    ].join('\n')) },
  ]);
  const tous = renvoisDuLivre(livre);
  const site = (folio: number): RenvoiDuLivre => {
    const hits = tous.filter((r) => r.renvoi.folio === folio);
    expect(hits, `p.${folio}`).toHaveLength(1);
    return hits[0];
  };
  const cible = (r: RenvoiDuLivre) => {
    const ref = r.resolution.cible;
    expect(ref, `p.${r.renvoi.folio} : ${r.resolution.niveau}`).not.toBeNull();
    expect(resoudreAdresse(livre.chapitres.get('02 - Momentum.md')!, ref!)).not.toHaveProperty('error');
    return { ch: ref!.ch, sec: ref!.parts[0].sec };
  };

  it('section-adjacente : le titre d’un AUTRE fichier au folio partagé est nommé par la clause', () => {
    expect([site(21).resolution.niveau, cible(site(21))]).toEqual(['section-adjacente', { ch: '02', sec: 'momentum' }]);
  });

  it('le pluriel en « s » d’un titre est toléré', () => {
    expect([site(22).resolution.niveau, cible(site(22))]).toEqual(['section-adjacente', { ch: '02', sec: 'grimoires' }]);
  });

  it('table : la LÉGENDE de la table nommée et son bloc', () => {
    const r = site(23);
    expect([r.resolution.niveau, cible(r)]).toEqual(['table', { ch: '02', sec: '2-determine-hit-location' }]);
    const [frag] = r.resolution.cible!.parts;
    if (frag.kind !== 'blocs') throw new Error('cible de table : un fragment de blocs');
    const section = livre.chapitres.get('02 - Momentum.md')!.sections.find((s) => s.slug === frag.sec)!;
    expect([section.blocks[frag.b0].md, section.blocks[frag.b1].md.startsWith('|')]).toEqual(['**HIT LOCATIONS**', true]);
  });

  it('une table nommée absente du folio → ambigu, jamais la page', () => {
    expect(site(24).resolution).toMatchObject({ niveau: 'ambigu', cible: null, candidats: [] });
  });

  it('niveau page : clause sans titre ni table, plage comprise — la cible EST la page', () => {
    expect(site(25).resolution).toMatchObject({ niveau: 'page', page: { book: 'forge', page: 25 }, fin: null, cible: null });
    expect(site(26).resolution).toMatchObject({ niveau: 'page', page: { book: 'forge', page: 26 }, fin: 27, cible: null });
  });

  it('titre à paramètre : « cause *Fear* » atteint Fear (Rating)', () => {
    expect([site(28).resolution.niveau, cible(site(28))]).toEqual(['section-adjacente', { ch: '02', sec: 'fear-rating' }]);
  });

  it('toute résolution porte la page que le livre dit ; une `DescRef` n’existe qu’aux niveaux section et table', () => {
    for (const r of tous) {
      expect(r.resolution.page).toEqual({ book: 'forge', page: r.renvoi.folio });
      const prouve = ['table', 'section-adjacente', 'section-englobante', 'section-phrase'].includes(r.resolution.niveau);
      expect(r.resolution.cible == null, `p.${r.renvoi.folio} ${r.resolution.niveau}`).toBe(!prouve);
    }
  });

  it('deux panneaux aux mêmes en-têtes désignent des cellules différentes', () => {
    const chapitre = parseChapitre([`# ${ancre(30)}**Doomed**`, '', '| d10 | Result | d10 | Result |', '|---|---|---|---|', '| 1 | Ash | 6 | Bone |'].join('\n'));
    const section = chapitre.sections.find((s) => s.slug === 'doomed')!;
    const [table] = tablesOf(section);
    const [premiere] = table.table.rows;
    const parts = [0, 2].map((i) => fragmentCellule(chapitre, {
      sec: section.slug, secOcc: section.occ, row: premiere[i], col: table.table.headers[i + 1],
    }));
    expect(parts.map((p) => resoudreFragment(chapitre, p))).toMatchObject([{ md: premiere[1] }, { md: premiere[3] }]);
    expect(parts.map((p) => couvertureDe(chapitre, p).case?.colonne)).toEqual([1, 3]);
    expect(parts[0].sum).not.toBe(parts[1].sum);
  });
});

describe('resoudreRenvoi — formes des cas du CRB, sur un livre FORGÉ (#5573)', () => {
  const ancre = (n: number) => `<span id="page-${n}-0" data-folio="${n}"></span>`;
  const livre = indexerLivre('forge', 'VO', [
    { fichier: '10 - Sites.md', parse: parseChapitre([
      `# ${ancre(60)}**Sites**`, '', 'Roll on the Mental Corruption Table (page 40) or the Physical Corruption Table (page 40).', '',
      'Rules on fighting from a steed (page 41).', '',
      'You may *Change Career* (page 43) at need.', '', 'under *Advance Career* (page 43) and *Change Career* (page 43) Endeavours.', '',
      'Exposure leads to Corruption and Mutation (page 44).', '', 'You suffer the *Surprised* Condition (page 44).', '',
      '- **Weapons:** Page 45, 46', '', '- **Armour:** Page 47', '', '- **Packs and Containers:** Page 48', '',
      '# **Wolf**', '', '**Bestial:** Acts on instinct (see page 42).', '',
      '# **Bear**', '', '**Bestial:** Acts on instinct (see page 42).', '',
      '# **Ablaze (page 50)**', '', 'Burning hurts.',
    ].join('\n')) },
    { fichier: '11 - Cibles.md', parse: parseChapitre([
      `# ${ancre(40)}**Corruption**`, '', 'Taint grows.', '',
      '**MENTAL CORRUPTION TABLE**', '', '| d10 | Result |', '|---|---|', '| 1 | Dread |', '',
      '**PHYSICAL CORRUPTION TABLE**', '', '| d10 | Result |', '|---|---|', '| 1 | Horns |', '',
      `# ${ancre(41)}**Mounted Combat**`, '', 'Lances.', '',
      `# ${ancre(42)}**Bestial**`, '', 'Beasts act.', '',
      `# ${ancre(43)}**Advance Career**`, '', 'Climb.', '', '# **Change Career**', '', 'Switch.', '',
      `# ${ancre(44)}**Corruption and Mutation**`, '', 'Taint.', '',
      `# ${ancre(45)}**HAND WEAPONS**`, '', 'Blades.', '',
      `# ${ancre(46)}**Ranged**`, '', 'Bows.', '',
      `# ${ancre(47)}**Armour and Size**`, '', 'Fit.', '', '# **QUICK ARMOUR**', '', 'Fast.', '',
      `# ${ancre(48)}**Packs and Containers**`, '', 'Bags.', '', '# **PACKS AND CONTAINERS**', '', 'Sacks.', '',
      `# ${ancre(50)}**Ablaze**`, '', 'Fire.',
    ].join('\n')) },
    { fichier: '12 - Autre.md', parse: parseChapitre([
      `# ${ancre(41)}**Riding**`, '', 'Saddles.', '', `# ${ancre(44)}**Surprised**`, '', 'Caught off guard.',
    ].join('\n')) },
  ]);
  const tous = renvoisDuLivre(livre);
  /** LE renvoi vers `folio` dont la phrase contient `fragment`. */
  const site = (folio: number, fragment: string): RenvoiDuLivre => {
    const hits = tous.filter((r) => r.renvoi.folio === folio && r.renvoi.phrase.includes(fragment));
    expect(hits, `p.${folio} « ${fragment} »`).toHaveLength(1);
    return hits[0];
  };
  const cible = (r: RenvoiDuLivre) => {
    const ref = r.resolution.cible;
    expect(ref, `p.${r.renvoi.folio} : ${r.resolution.niveau}`).not.toBeNull();
    const fichier = [...livre.chapitres.keys()].find((f) => f.startsWith(`${ref!.ch} - `))!;
    expect(resoudreAdresse(livre.chapitres.get(fichier)!, ref!)).not.toHaveProperty('error');
    return { ch: ref!.ch, sec: ref!.parts[0].sec, secOcc: ref!.parts[0].secOcc };
  };
  /** Le premier bloc visé par une résolution de table : sa légende. */
  const legende = (r: RenvoiDuLivre) => {
    const [frag] = r.resolution.cible!.parts;
    if (frag.kind !== 'blocs') throw new Error('cible de table : un fragment de blocs');
    return livre.chapitres.get('11 - Cibles.md')!.sections.find((s) => s.slug === frag.sec)!.blocks[frag.b0].md;
  };

  it('deux tables légendées d’une même section, nommées dans une phrase au même folio : chacune SA légende', () => {
    const [mentale, physique] = tous.filter((r) => r.renvoi.folio === 40);
    expect([mentale.resolution.niveau, physique.resolution.niveau]).toEqual(['table', 'table']);
    expect([legende(mentale), legende(physique)]).toEqual(['**MENTAL CORRUPTION TABLE**', '**PHYSICAL CORRUPTION TABLE**']);
  });

  it('clause sans titre, folio porté par DEUX fichiers → ambigu, chaque section du folio candidate', () => {
    expect(site(41, 'steed').resolution).toMatchObject({
      niveau: 'ambigu', cible: null, candidats: ['11 - Cibles.md § Mounted Combat', '12 - Autre.md § Riding'],
    });
  });

  it('le libellé gras d’un profil (`**Bestial:** …`) nomme sa section, pour CHAQUE profil qui le porte', () => {
    const bestial = tous.filter((r) => r.renvoi.folio === 42 && r.renvoi.phrase.startsWith('**Bestial:**'));
    expect(bestial.map((r) => r.slug)).toEqual(['wolf', 'bear']);
    for (const r of bestial) expect([r.resolution.niveau, cible(r)]).toEqual(['section-adjacente', { ch: '11', sec: 'bestial', secOcc: 1 }]);
  });

  it('un folio à plusieurs sections, cité de plusieurs sites : chaque clause atteint SA section, au même fichier comme à un autre', () => {
    expect(cible(site(43, 'You may'))).toEqual({ ch: '11', sec: 'change-career', secOcc: 1 });
    const [avance, change] = tous.filter((r) => r.renvoi.folio === 43 && r.renvoi.phrase.startsWith('under'));
    expect([cible(avance).sec, cible(change).sec]).toEqual(['advance-career', 'change-career']);
    expect(cible(site(44, 'Exposure'))).toEqual({ ch: '11', sec: 'corruption-and-mutation', secOcc: 1 });
    expect(cible(site(44, 'Surprised'))).toEqual({ ch: '12', sec: 'surprised', secOcc: 1 });
  });

  it('liste de pages : l’englobante seule du folio, puis la page ; deux englobantes → ambigu nommé', () => {
    const p45 = site(45, 'Weapons');
    expect([p45.resolution.niveau, cible(p45)]).toEqual(['section-englobante', { ch: '11', sec: 'hand-weapons', secOcc: 1 }]);
    expect(site(46, 'Weapons').resolution).toMatchObject({ niveau: 'page', page: { book: 'forge', page: 46 }, cible: null });
    expect(site(47, 'Armour').resolution).toMatchObject({
      niveau: 'ambigu', cible: null, candidats: ['11 - Cibles.md § Armour and Size', '11 - Cibles.md § QUICK ARMOUR'],
    });
  });

  it('même titre deux fois dans un fichier au même folio → UNE cible, la première', () => {
    const r = site(48, 'Packs');
    expect([r.resolution.niveau, cible(r)]).toEqual(['section-adjacente', { ch: '11', sec: 'packs-and-containers', secOcc: 1 }]);
  });

  it('un titre de section porte aussi ses renvois', () => {
    const r = site(50, 'Ablaze');
    expect([r.slug, r.resolution.niveau, cible(r)]).toEqual(['ablaze-page-50', 'section-adjacente', { ch: '11', sec: 'ablaze', secOcc: 1 }]);
  });
});


describe('resoudreRenvoi — garde d’étendue', () => {
  const md = [
    '# <span id="page-9-0" data-folio="10"></span>**FATE AND FORTUNE**', '', 'Fate and Fortune Points.', '',
    '# **Fate**', '', 'Fate Points.', '',
    '# **MINOR MISCAST TABLE**', '', '| d100 | Result |', '|---|---|', '| 01 | Witchsign |', '',
    '# **MISCAST TABLE**', '', '| d100 | Result |', '|---|---|', '| 01 | Ague |',
  ].join('\n');
  const fixture = indexerLivre('fixture', 'VO', [{ fichier: '01 - Fixture.md', parse: parseChapitre(md) }]);
  const resoudre = (t: string) => resoudreRenvoi(fixture, renvoisDe(t, 'VO')[0]);

  it('section-phrase : « Fate » dans « Fate and Fortune » n’est pas nommé', () => {
    const r = resoudre('See page 10 for Fate and Fortune.');
    expect(r.niveau).toBe('section-phrase');
    expect(r.cible!.parts[0].sec).toBe('fate-and-fortune');
  });

  it('table : « Miscast » dans « Minor Miscast » n’est pas nommé', () => {
    const r = resoudre('Roll on the Minor Miscast Table (page 10).');
    expect(r.niveau).toBe('table');
    expect(r.cible!.parts[0].sec).toBe('minor-miscast-table');
  });

  it('un titre nommé HORS de toute autre étendue reste nommé', () => {
    const r = resoudre('Roll on the Miscast Table (page 10).');
    expect(r.cible!.parts[0].sec).toBe('miscast-table');
  });
});

describe('glyphe de niveau de Carrière en tête de titre (#5362) — ni mot du titre comparé, ni du slug', () => {
  const carriere = parseChapitre([
    '## <span id="page-81-0" data-folio="82"></span>**POWER FAMILIAR**', '', 'Familiars.', '',
    '#### h **Newly Bonded**', '', 'Tier 1.', '',
    '#### ② **Animal Familiar**', '', 'Tier 2.', '',
    '#### <span id="page-82-0" data-folio="83"></span>③ **Spirit Companion**', '', 'Tier 3.', '',
    '### H Haffenstadt..............................................194', '',
    '## **H. Secret Library**', '',
    '## **H**',
  ].join('\n'));
  const fixture = indexerLivre('fixture', 'VO', [
    { fichier: '71 - Talents.md', parse: parseChapitre('#### <span id="page-81-1" data-folio="82"></span>**Transformation (Crow)**\n\nCrow.') },
    { fichier: '72 - Career.md', parse: carriere },
  ]);

  it('le glyphe isolé suivi du titre en gras sort du titre et du slug ; un « H » du titre reste', () => {
    expect(carriere.sections.map((s) => [s.title, s.slug])).toEqual([
      ['', ''],
      ['POWER FAMILIAR', 'power-familiar'],
      ['Newly Bonded', 'newly-bonded'],
      ['Animal Familiar', 'animal-familiar'],
      ['Spirit Companion', 'spirit-companion'],
      ['H Haffenstadt..............................................194', 'h-haffenstadt-194'],
      ['H. Secret Library', 'h-secret-library'],
      ['H', 'h'],
    ]);
  });

  it('« the Animal Familiar Career (page 82) » nomme le titre de niveau ② Animal Familiar', () => {
    const r = resoudreRenvoi(fixture, renvoisDe('advanced to tier 2 of the Animal Familiar Career (page 82).', 'VO')[0]);
    expect([r.niveau, r.cible?.parts[0].sec]).toEqual(['section-adjacente', 'animal-familiar']);
  });
});

describe('resoudreRenvoi — tables TITRÉES (`tablesOf`)', () => {
  const md = [
    '# <span id="page-9-0" data-folio="10"></span>**Tumble**', '', 'Prose.', '',
    '**TUMBLE TABLE**', '', '| d10 | Result |', '|---|---|', '| 1 | Slip |', '',
    '| | FUMBLE TABLE |', '|---|---|', '| d10 | Result |', '| 1 | Drop |', '',
    '# **Crowd Table**', '', 'Prose.', '',
    '**CROWD TABLE**', '', '| d10 | Result |', '|---|---|', '| 1 | Cheer |',
  ].join('\n');
  const fixture = indexerLivre('fixture', 'VO', [{ fichier: '01 - Fixture.md', parse: parseChapitre(md) }]);
  const resoudre = (t: string) => resoudreRenvoi(fixture, renvoisDe(t, 'VO')[0]);
  const blocs = (r: ReturnType<typeof resoudre>) => { const f = r.cible!.parts[0]; return f.kind === 'blocs' ? [f.sec, f.b0, f.b1] : null; };

  it('titre de LÉGENDE : la légende et la table', () => {
    const r = resoudre('Roll on the Tumble Table (page 10).');
    expect([r.niveau, blocs(r)]).toEqual(['table', ['tumble', 1, 2]]);
  });

  it('titre de BANNIÈRE : la table seule', () => {
    const r = resoudre('Roll on the Fumble Table (page 10).');
    expect([r.niveau, blocs(r)]).toEqual(['table', ['tumble', 3, 3]]);
  });

  it('une section et une table au même titre dans un fichier : UNE cible, la table', () => {
    const r = resoudre('Roll on the Crowd Table (page 10).');
    expect([r.niveau, blocs(r)]).toEqual(['table', ['crowd-table', 1, 2]]);
  });

  it('forme « table of X » : X est ce qui SUIT le mot table, jamais ce qui le précède', () => {
    const r = resoudre('Otherwise roll on the table of *Tumble* (page 10).');
    expect([r.niveau, r.table, blocs(r)]).toEqual(['table', 'tumble', ['tumble', 1, 2]]);
  });

  it('une section X d’un fichier et une table X d’un AUTRE, au même folio : deux cibles → ambigu', () => {
    const a = ['# <span id="page-9-0" data-folio="10"></span>**Riot Table**', '', 'Prose.'].join('\n');
    const b = ['# <span id="page-9-1" data-folio="10"></span>**Crowds**', '', 'Prose.', '', '**RIOT TABLE**', '', '| d10 | Result |', '|---|---|', '| 1 | Brawl |'].join('\n');
    const deux = indexerLivre('fixture', 'VO', [{ fichier: '01 - A.md', parse: parseChapitre(a) }, { fichier: '02 - B.md', parse: parseChapitre(b) }]);
    const r = resoudreRenvoi(deux, renvoisDe('Roll on the Riot Table (page 10).', 'VO')[0]);
    expect([r.niveau, r.candidats]).toEqual(['ambigu', ['01 - A.md § Riot Table', '02 - B.md § RIOT TABLE']]);
  });

  it('aucun titre de section ni de table ne porte X → ambigu', () => {
    expect(resoudre('Roll on the Riot Table (page 10).').niveau).toBe('ambigu');
  });

  it('une table ne répond qu’au folio que porte SON bloc, pas à tous ceux de sa section', () => {
    const deux = [
      '# <span id="page-9-0" data-folio="10"></span>**Brawling**', '', 'Prose.', '',
      '<span id="page-10-0" data-folio="11"></span>More prose.', '',
      '**BRAWL TABLE**', '', '| d10 | Result |', '|---|---|', '| 1 | Punch |',
    ].join('\n');
    const livre2 = indexerLivre('fixture', 'VO', [{ fichier: '01 - Fixture.md', parse: parseChapitre(deux) }]);
    const r = (t: string) => resoudreRenvoi(livre2, renvoisDe(t, 'VO')[0]).niveau;
    expect([r('Roll on the Brawl Table (page 10).'), r('Roll on the Brawl Table (page 11).')]).toEqual(['ambigu', 'table']);
  });
});

describe('resoudreRenvoi — section-englobante', () => {
  const md = [
    '# <span id="page-9-0" data-folio="10"></span>**Selection of Poisons**', '', 'A list of venoms, each with its price.', '',
    '# **Concocting Poison**', '', 'Brewing a venom takes a full day of work.', '',
    '# **Weapon Reach**', '', 'Longer blades keep a foe at bay in melee.', '',
    '# **Ranged Weapon Reach**', '', 'Bows and slings strike from far away.', '',
    '# **Strike a Foe**', '', 'Any blow that lands on a foe counts as a strike.',
  ].join('\n');
  const fixture = indexerLivre('fixture', 'VO', [{ fichier: '01 - Fixture.md', parse: parseChapitre(md) }]);
  const resoudre = (clause: string, phrase = clause) => resoudreRenvoi(fixture, { folio: 10, fin: null, debut: 0, clause, phrase });

  it('rôle 1 de `nommes` (titre dans la clause) : « *Selections of Poisons* » au pluriel et en emphase nomme le titre', () => {
    const r = resoudre('Roll on the *Selections of Poisons*');
    expect([r.niveau, r.cible!.parts[0].sec]).toEqual(['section-adjacente', 'selection-of-poisons']);
  });

  it('rôle 2 de `nommes` (clause dans un titre) : borné par mots, « Poiso » n’est contenu dans aucun titre', () => {
    expect(resoudre('Poiso').niveau).toBe('page');
  });

  it('UN titre du folio contient la clause → section-englobante, sa cible', () => {
    const r = resoudre('Selection');
    expect([r.niveau, r.cible!.parts[0].sec]).toEqual(['section-englobante', 'selection-of-poisons']);
  });

  it('plusieurs titres la contiennent → ambigu, les candidats nommés', () => {
    expect(resoudre('Poisons')).toMatchObject({
      niveau: 'ambigu', cible: null, candidats: ['01 - Fixture.md § Selection of Poisons', '01 - Fixture.md § Concocting Poison'],
    });
  });

  it('un titre DANS la clause prime : section-adjacente, jamais englobante', () => {
    expect(resoudre('see Weapon Reach').niveau).toBe('section-adjacente');
  });

  it('englobante avant section-phrase : la clause contenue dans un titre l’emporte sur un titre de la phrase', () => {
    expect(resoudre('Ranged', 'Ranged rules, see Concocting Poison').niveau).toBe('section-englobante');
  });

  it('une clause de moins de deux caractères n’est contenue dans aucun titre (« a » dans « Strike a Foe »)', () => {
    expect(resoudre('a').niveau).toBe('page');
  });
});
