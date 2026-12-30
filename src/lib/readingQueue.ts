import type { Book } from './types';
import { canReadNext } from './shelfEvents';

export function readingQueue(books: Book[]) {
  return books.filter(b => canReadNext(b) && b.queued_at)
    .sort((a, b) => Date.parse(a.queued_at!) - Date.parse(b.queued_at!) || a.id.localeCompare(b.id));
}

export function appendQueueDate(queue: Book[]) {
  const last = queue[queue.length - 1];
  return new Date(Math.max(Date.now(), last ? Date.parse(last.queued_at!) + 1 : 0)).toISOString();
}

// queued_at ordena a fila independentemente da posição na estante.
// Normalmente basta salvar o livro movido entre os dois vizinhos.
export function queueChanges(queue: Book[], id: string, index: number) {
  const rest = queue.filter(b => b.id !== id);
  if (rest.length === queue.length || index < 0 || index > rest.length || queue[index].id === id) return [];
  if (index === rest.length) return [{ id, queued_at: appendQueueDate(rest) }];
  const next = Date.parse(rest[index].queued_at!);
  const prev = index ? Date.parse(rest[index - 1].queued_at!) : next - 120000;
  if (next - prev > 1) {
    return [{ id, queued_at: new Date(Math.floor((prev + next) / 2)).toISOString() }];
  }

  // Datas iguais ou consecutivas: abre espaço sem mudar a ordem dos demais.
  const changes = [];
  let time = next - 60000;
  for (let i = index - 1; i >= 0 && Date.parse(rest[i].queued_at!) >= time; i--) {
    changes.push({ id: rest[i].id, queued_at: new Date(time).toISOString() });
    time -= 60000;
  }
  return [...changes.reverse(), { id, queued_at: new Date(next - 30000).toISOString() }];
}
