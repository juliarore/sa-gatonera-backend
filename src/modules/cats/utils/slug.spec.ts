import { slugify } from './slug';

describe('slugify', () => {
  it.each([
    ['Nala', 'nala'],
    ['Núria Ñoña Çesc', 'nuria-nona-cesc'],
    ['  Tom & Jerry!  ', 'tom-jerry'],
    ["--L'Oreneta--", 'l-oreneta'],
    ['Gat 2', 'gat-2'],
  ])('turns "%s" into "%s"', (name, slug) => {
    expect(slugify(name)).toBe(slug);
  });

  it.each(['', '   ', '!!!', '🐈'])(
    'falls back to "cat" when "%s" has no usable characters',
    (name) => {
      expect(slugify(name)).toBe('cat');
    },
  );
});
