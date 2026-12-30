import { norm } from './util';

export const genreGroups = {
  'Ficção e literatura': ['Ficção', 'Ficção literária', 'Ficção contemporânea', 'Ficção histórica', 'Clássicos', 'Drama', 'Humor', 'Sátira', 'Realismo mágico'],
  'Romance': ['Romance', 'Romance contemporâneo', 'Romance de época', 'Comédia romântica', 'Romance paranormal', 'Romance sombrio', 'Romantasia'],
  'Fantasia e ficção científica': ['Fantasia', 'Alta fantasia', 'Fantasia urbana', 'Fantasia sombria', 'Fantasia épica', 'Ficção científica', 'Distopia', 'Cyberpunk', 'Ficção pós-apocalíptica'],
  'Mistério e terror': ['Mistério', 'Suspense', 'Suspense psicológico', 'Policial', 'Terror', 'Terror psicológico', 'Gótico', 'Sobrenatural'],
  'Histórias de vida e sociedade': ['Não ficção', 'Biografia', 'Autobiografia', 'Memórias', 'História', 'Jornalismo', 'Crimes reais', 'Política', 'Sociologia'],
  'Conhecimento e cotidiano': ['Ciência', 'Filosofia', 'Psicologia', 'Educação', 'Autoajuda', 'Espiritualidade', 'Religião', 'Negócios', 'Economia', 'Tecnologia', 'Arte', 'Culinária'],
  'Formas literárias': ['Poesia', 'Contos', 'Crônicas', 'Novela', 'Teatro', 'Ensaios', 'Fábulas', 'Cartas'],
  'Narrativas ilustradas': ['Quadrinhos', 'Mangá', 'Graphic novel', 'Manhwa', 'Livro ilustrado'],
  'Público e outras categorias': ['Infantil', 'Infantojuvenil', 'Jovem adulto', 'Novo adulto', 'Aventura', 'Mitologia', 'Folclore'],
};

export const catalog = Object.values(genreGroups).flat();
const labels = new Map(catalog.map(label => [norm(label), label]));
const aliases: Record<string, string> = {
  'science fiction': 'Ficção científica', 'sci fi': 'Ficção científica', scifi: 'Ficção científica',
  'historical fiction': 'Ficção histórica', 'non fiction': 'Não ficção', nonfiction: 'Não ficção',
  fantasy: 'Fantasia', horror: 'Terror', thriller: 'Suspense', mystery: 'Mistério', poetry: 'Poesia',
  comics: 'Quadrinhos', 'young adult': 'Jovem adulto', biography: 'Biografia', autobiography: 'Autobiografia',
};

export function knownGenre(value: string) {
  const key = norm(value);
  return labels.get(key) ?? (Object.hasOwnProperty.call(aliases, key) ? aliases[key] : undefined);
}

export function genreKey(value: string) {
  return norm(knownGenre(value) ?? value) || value.trim().toLowerCase();
}

// Preserva os rótulos já cadastrados ao acrescentar uma opção equivalente.
export function addGenres(current: string[], additions: string[]) {
  const keys = new Set(current.map(genreKey));
  const result = [...current];
  for (const value of additions) {
    const label = knownGenre(value) ?? value.trim();
    const key = genreKey(label);
    if (label && !keys.has(key)) {
      result.push(label);
      keys.add(key);
    }
  }
  return result;
}

export function suggestGenres(used: string[], selected: string[], search: string) {
  const query = norm(search);
  const selectedKeys = new Set(selected.map(genreKey));
  const defaults = ['Romance', 'Fantasia', 'Ficção científica', 'Clássicos', 'Terror', 'Suspense', 'Mistério', 'Não ficção'];
  const available = addGenres([], [...used, ...defaults, ...catalog]);
  const exact = knownGenre(search);
  return available.filter(label => !selectedKeys.has(genreKey(label)) && (
    !query || norm(label).includes(query) || label === exact
  )).sort((a, b) => Number(b === exact) - Number(a === exact)).slice(0, 8);
}
