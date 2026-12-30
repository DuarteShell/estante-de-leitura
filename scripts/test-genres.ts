import assert from 'node:assert/strict';
import { normalizeFile, parseCsv } from "../src/lib/importers";
import { addGenres, catalog, genreKey, suggestGenres } from '../src/lib/genres';
import { translateGenres } from '../src/lib/isbn';

assert.equal(new Set(catalog.map(genreKey)).size, 74);
assert.equal(suggestGenres([], [], '').length, 8);
assert.equal(suggestGenres(catalog, [], 'ficcao historica')[0], 'Ficção histórica');
assert.deepEqual(suggestGenres(['Meu gênero'], [], 'meu genero'), ['Meu gênero']);
assert.deepEqual(suggestGenres([], ['Sci-Fi'], 'ficção científica'), []);
assert.deepEqual(addGenres([], ['Sci-Fi', 'Science Fiction', 'Ficção científica']), ['Ficção científica']);
assert.deepEqual(addGenres(['Quadrinhos / mangá'], ['Mangá', 'quadrinhos']), ['Quadrinhos / mangá', 'Mangá', 'Quadrinhos']);
assert.deepEqual(translateGenres(['Historical Fiction', 'História']), ['Ficção histórica', 'História']);
assert.deepEqual(translateGenres(['manga', 'Comics', 'Graphic novel']), ['Mangá', 'Quadrinhos', 'Graphic novel']);
const csv = parseCsv("livros.csv", 'Título,Autor,Gêneros\nExemplo,Autora,"Sci-Fi, Ficção científica, Mistério, Ficção histórica, Romance, Poesia"');
const [book] = normalizeFile(csv, { undatedStatus: "desejo", defaultFormat: null });
assert.deepEqual(book.genres, ["Ficção científica", "Mistério", "Ficção histórica", "Romance", "Poesia"]);
console.log('Gêneros verificados.');
