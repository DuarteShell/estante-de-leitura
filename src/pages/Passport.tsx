import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { Icon } from '../components/Icon';
import { artUrl, stampsById } from '../components/PassportHighlights';
import { coverColors, evaluatePassport, validCover } from '../lib/passport';
import catalog from '../lib/passportCatalog.json';
import { useLibrary } from '../store/library';
import '../styles/passport.css';

const cat = import.meta.env.BASE_URL + 'passaporte/gato.svg';
const number = (n: number) => String(n).padStart(2, '0');
const query = '(max-width:760px)';
type Page = number | 'profile' | 'index';

export default function Passport() {
  const lib = useLibrary();
  if (!lib.canEdit || !lib.profile) return <Navigate replace to={lib.base} />;
  return <Album key={lib.profile.id} />;
}

function Album() {
  const {
    profile,
    base,
    displayName,
    books,
    readings,
    quotes,
    shelf_events,
    stamps = [],
    saveProfile,
    today,
    passportUnavailable
  } = useLibrary();
  const [page, setPage] = useState<Page>('profile');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [group, setGroup] = useState(0);
  const [mobile, setMobile] = useState(() => matchMedia(query).matches);
  const [saving, setSaving] = useState(false);
  const [selected, setSelected] = useState<number>();
  const dialog = useRef<HTMLDialogElement>(null);
  const main = useRef<HTMLElement>(null);
  const touch = useRef<React.Touch>();
  const key = 'estante:passaporte:colecao:' + profile?.id;
  const [last, setLast] = useState(() => {
    try {
      return Number(localStorage.getItem(key));
    } catch {
      return 0;
    }
  });
  const cover = validCover(profile?.passport_cover) ? profile.passport_cover : 'Verde-musgo';
  const earned = new Map(stamps.map((s) => [s.id, s]));
  const { progress } = useMemo(
    () => evaluatePassport({ books, readings, quotes, shelf_events, profile }),
    [books, readings, quotes, shelf_events, profile, today]
  );

  useEffect(() => {
    const media = matchMedia(query);
    const resize = () => setMobile(media.matches);
    media.addEventListener('change', resize);
    return () => media.removeEventListener('change', resize);
  }, []);
  useEffect(() => {
    main.current?.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }, [page, settingsOpen]);
  useEffect(() => {
    if (selected) dialog.current?.showModal();
  }, [selected]);

  function go(next: Page) {
    setGroup(0);
    setPage(next);
    if (typeof next === 'number') {
      setLast(next);
      try {
        localStorage.setItem(key, String(next));
      } catch {
        /* A navegação funciona sem armazenamento. */
      }
    }
  }
  async function choose(name: string) {
    if (saving || cover === name) return;
    setSaving(true);
    try {
      await saveProfile({ passport_cover: name });
    } catch {
      /* A biblioteca exibe a falha. */
    } finally {
      setSaving(false);
    }
  }
  const secret = (id: number) => id >= 73 && id <= 80 && !earned.has(id);
  const count = (items: string[][]) => items.filter(([id]) => earned.has(Number(id))).length;
  function art(id: number) {
    return (
      <span className="art">
        {earned.has(id) ? (
          <img alt={stampsById.get(id)?.[3]} src={artUrl(id)} />
        ) : (
          <span className={secret(id) ? 'blank secret' : 'blank'}>{secret(id) ? '?' : number(id)}</span>
        )}
      </span>
    );
  }
  const recent = stamps.length ? (
    <div className="recent">
      {stamps.slice(0, 3).map(({ id }) => (
        <button key={id} onClick={() => setSelected(id)} aria-label={stampsById.get(id)?.[1]}>
          {art(id)}
        </button>
      ))}
    </div>
  ) : (
    <p>Seu primeiro selo pode começar com uma frase que você queira guardar.</p>
  );
  const settings = (
    <div className="start">
      <div id="book">
        <div className="binding">
          <div className="frame">
            <b>✦</b>
            <span className="title">
              Passaporte
              <br />
              <i>Literário</i>
            </span>
            <img src={cat} alt="Gato dormindo sobre livros" />
            <b>Estante de Leitura</b>
          </div>
        </div>
      </div>
      <div>
        <small>Configurações do passaporte</small>
        <h1>
          Minha <i>capa</i>
        </h1>
        <p>Escolha a cor da capa. A alteração é salva automaticamente.</p>
        <div className="colors" role="group" aria-label="Cor da capa">
          {Object.entries(coverColors).map(([name, tone]) => (
            <button
              key={name}
              disabled={saving}
              style={{ '--tone': tone } as CSSProperties}
              aria-pressed={cover === name}
              onClick={() => choose(name)}
            >
              <span className="dot" aria-hidden="true">
                {cover === name ? '✓' : ''}
              </span>
              {name}
            </button>
          ))}
        </div>
        <div className="actions">
          <button className="primary" onClick={() => setSettingsOpen(false)}>
            ← Voltar ao passaporte
          </button>
        </div>
      </div>
    </div>
  );
  const identity = (
    <article className="leaf identity">
      <small>Identificação</small>
      <img src={cat} alt="" />
      <h2>{displayName}</h2>
      <p>
        @{profile?.username}
        {profile?.created_at && ' · Na estante desde ' + profile.created_at.slice(0, 4)}
      </p>
      <strong>
        {stamps.length} de {stampsById.size} selos
      </strong>
      <progress aria-label="Selos conquistados" max={stampsById.size} value={stamps.length} />
      <small>Últimas conquistas</small>
      {recent}
      <button className="primary" onClick={() => go(catalog[last - 1] ? last : 1)}>
        {catalog[last - 1] ? `Continuar na coleção ${number(last)} →` : 'Ver primeira coleção →'}
      </button>
    </article>
  );
  const index = (
    <article className="leaf">
      <small>Índice</small>
      <h2>Coleções</h2>
      {catalog.map((c, i) => (
        <button className="entry" key={c.title} onClick={() => go(i + 1)}>
          <small>{number(i + 1)}</small>
          <span>{c.title}</span>
          <em>
            {count(c.stamps)} / {c.stamps.length} selos
          </em>
        </button>
      ))}
    </article>
  );

  function collection(n: number) {
    const c = catalog[n - 1];
    const title = (
      <>
        <small>
          Coleção {number(n)} · {count(c.stamps)} de {c.stamps.length} selos
        </small>
        <h2>{c.title}</h2>
      </>
    );
    const phrase = <p>{c.phrase}</p>;
    function sheet(heading: React.ReactNode, items: string[][]) {
      return (
        <article className="leaf collection">
          <div>{heading}</div>
          <div className="slots">
            {items.map(([id, name]) => (
              <button key={id} onClick={() => setSelected(Number(id))}>
                {art(Number(id))}
                <span>{secret(Number(id)) ? 'Selo secreto' : name}</span>
              </button>
            ))}
          </div>
        </article>
      );
    }
    if (mobile && c.groups) {
      return sheet(
        <>
          {title}
          <div className="themes" role="group" aria-label="Tema">
            {c.groups.map((label, i) => (
              <button key={label} aria-pressed={i === group} onClick={() => setGroup(i)}>
                {label}
              </button>
            ))}
          </div>
        </>,
        c.stamps.slice(group * 4, group * 4 + 4)
      );
    }
    return mobile ? (
      sheet(
        <>
          {title}
          {phrase}
        </>,
        c.stamps
      )
    ) : (
      <>
        {sheet(title, c.stamps.slice(0, 4))}
        {sheet(phrase, c.stamps.slice(4))}
      </>
    );
  }
  const next = () => go(typeof page === 'number' && page < catalog.length ? page + 1 : 'index');
  const back = () => go(typeof page === 'number' && page > 1 ? page - 1 : 'index');
  const item = selected && stampsById.get(selected);
  const stamp = selected ? earned.get(selected) : undefined;
  const book = stamp?.book_id && books.find((b) => b.id === stamp.book_id);
  const date = stamp?.date?.split('-').reverse().join('/');
  return (
    <div className="passport" style={{ '--binding': coverColors[cover] } as CSSProperties}>
      <header>
        <Link to={base}>‹ Minha estante</Link>
        <Link to={base + '/estatisticas'}>Estatísticas</Link>
      </header>
      <main
        ref={main}
        tabIndex={-1}
        aria-label="Passaporte Literário"
        onTouchStart={(e) => {
          touch.current = e.touches.length === 1 ? e.touches[0] : undefined;
        }}
        onTouchEnd={(e) => {
          const from = touch.current;
          touch.current = undefined;
          if (settingsOpen || !mobile || !from || typeof page !== 'number') return;
          const dx = e.changedTouches[0].clientX - from.clientX;
          if (Math.abs(dx) > 65 && Math.abs(dx) > 2 * Math.abs(e.changedTouches[0].clientY - from.clientY)) {
            if (catalog[page - 1].groups && (dx < 0 ? group === 0 : group === 1)) setGroup(1 - group);
            else dx < 0 ? next() : back();
          }
        }}
      >
        {passportUnavailable ? (
          <p role="alert">
            Não foi possível carregar o passaporte. Confira a conexão e se o banco recebeu a atualização de
            supabase/schema.sql.
          </p>
        ) : settingsOpen ? (
          settings
        ) : (
          <>
            <nav aria-label="Passaporte">
              <button className="passport-settings" onClick={() => setSettingsOpen(true)} aria-label="Configurações do passaporte">
                <Icon name="settings" size={17} />
                <span>Configurações</span>
              </button>
              {(typeof page === 'number' || (mobile && page === 'profile')) && (
                <button onClick={() => go('index')}>Índice</button>
              )}
              {mobile && page !== 'profile' && <button onClick={() => go('profile')}>Identificação</button>}
            </nav>
            <div className="spread">
              {typeof page === 'number' ? (
                collection(page)
              ) : mobile ? (
                page === 'profile' ? (
                  identity
                ) : (
                  index
                )
              ) : (
                <>
                  {identity}
                  {index}
                </>
              )}
            </div>
            {typeof page === 'number' && (
              <nav aria-label="Coleções">
                <button onClick={back}>← Anterior</button>
                <small aria-live="polite">
                  {number(page)} / {catalog.length}
                </small>
                <button onClick={next}>{page < catalog.length ? 'Próxima →' : 'Índice →'}</button>
              </nav>
            )}
          </>
        )}
      </main>
      <dialog ref={dialog} onClose={() => setSelected(undefined)} aria-labelledby="stamp-name">
        {selected && item && (
          <div id="info">
            <div data-date={date}>{art(selected)}</div>
            <small>
              Nº {item[0]} · {stamp ? 'Conquistado' : 'A descobrir'}
            </small>
            <h2 id="stamp-name">{secret(selected) ? 'Selo secreto' : item[1]}</h2>
            <p>{secret(selected) ? 'Uma surpresa para descobrir durante suas leituras.' : item[2]}</p>
            {stamp ? (
              <>
                <p>{item[4]}</p>
                <small>
                  {date || 'Conquistado com seu histórico'}
                  {book && (
                    <>
                      {' '}
                      · <Link to={base + '/livro/' + book.id}>{book.title}</Link>
                    </>
                  )}
                </small>
              </>
            ) : (
              !secret(selected) && progress.has(selected) && <p>{progress.get(selected)}</p>
            )}
          </div>
        )}
        <form method="dialog">
          <button className="primary">Fechar</button>
        </form>
      </dialog>
    </div>
  );
}
