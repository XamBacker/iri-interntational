/* Character wordmarks for the institution consoles. */
(() => {
  'use strict';

  const glyphs = {
    A: ['.###.', '##.##', '##.##', '#####', '##.##', '##.##', '##.##'],
    B: ['####.', '##.##', '##.##', '####.', '##.##', '##.##', '####.'],
    C: ['.####', '##...', '##...', '##...', '##...', '##...', '.####'],
    D: ['####.', '##.##', '##.##', '##.##', '##.##', '##.##', '####.'],
    E: ['#####', '##...', '##...', '####.', '##...', '##...', '#####'],
    F: ['#####', '##...', '##...', '####.', '##...', '##...', '##...'],
    I: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '#####'],
    J: ['#####', '...##', '...##', '...##', '##.##', '##.##', '.###.'],
    K: ['##.##', '##.##', '####.', '###..', '####.', '##.##', '##.##'],
    L: ['##...', '##...', '##...', '##...', '##...', '##...', '#####'],
    M: ['##.##', '#####', '#####', '##.##', '##.##', '##.##', '##.##'],
    N: ['##.##', '###.#', '#####', '#####', '##.##', '##.##', '##.##'],
    O: ['.###.', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.'],
    P: ['####.', '##.##', '##.##', '####.', '##...', '##...', '##...'],
    R: ['####.', '##.##', '##.##', '####.', '###..', '##.##', '##.##'],
    S: ['.####', '##...', '##...', '.###.', '...##', '...##', '####.'],
    T: ['#####', '..#..', '..#..', '..#..', '..#..', '..#..', '..#..'],
    U: ['##.##', '##.##', '##.##', '##.##', '##.##', '##.##', '.###.']
  };

  const fitted = rows => Math.max(...rows.map(row => row.length));

  function wordmark(lines) {
    const rows = lines.flatMap((line, index) => [
      ...(index ? [''] : []),
      ...glyphs.A.map((_, row) => Array.from(line, letter => (glyphs[letter]?.[row] ?? '.....')
        .replaceAll('#', '##').replaceAll('.', '  ')).join('  ').trimEnd())
    ]);
    const has = (x, y) => rows[y]?.[x] === '#';
    const title = rows.map((row, y) => Array.from(row, (char, x) =>
      char === '#' && (!has(x, y - 1) || !has(x, y + 1)) ? '=' : char).join('')).join('\n');
    const outline = rows.map((row, y) => Array.from(row, (char, x) => {
      if (char === ' ') return ' ';
      const horizontal = !has(x - 1, y) || !has(x + 1, y);
      const vertical = !has(x, y - 1) || !has(x, y + 1);
      return horizontal ? (vertical ? '+' : '|') : (vertical ? '-' : ' ');
    }).join('').trimEnd()).join('\n');
    return {title, outline, columns: fitted(rows)};
  }

  const names = {
    kocca: ['KOCCA'],
    cnc: ['CNC'],
    media: ['MEDIA'],
    bfi: ['BFI'],
    cmf: ['CMF'],
    'screen-australia': ['SCREEN', 'AUSTRALIA'],
    'cool-japan': ['COOL', 'JAPAN'],
    imda: ['IMDA']
  };

  window.IRI_INSTITUTE_ART = Object.fromEntries(Object.entries(names).map(([id, lines]) => [id, wordmark(lines)]));
})();
