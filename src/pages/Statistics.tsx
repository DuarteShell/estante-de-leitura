import { Link } from 'react-router-dom';
import { useSearchParams } from 'react-router-dom';
import { PottedPlant } from '../components/Decor';
import { ReaderProfile } from '../components/ReaderProfile';
import { ShelfEvolution } from '../components/ShelfEvolution';
import { useLibrary } from '../store/library';

export default function Statistics() {
  const { profile, canEdit, base } = useLibrary();
  const [params, setParams] = useSearchParams();
  const shelf = params.get('aba') === 'estante';

  return (
    <div className="page">
      <header className="page-head statistics-head">
        <div>
          <h1>Estatísticas</h1>
          <p className="sub">{shelf ? 'Como a coleção muda com o tempo' : 'Hábitos de leitura em números'}</p>
        </div>
        {canEdit && <Link className="btn" to={base + "/passaporte"}>Passaporte Literário</Link>}
        <PottedPlant />
      </header>
      <div className="seg" role="group" aria-label="Estatísticas">
        <button aria-pressed={!shelf} className={!shelf ? 'on' : ''} onClick={() => setParams({}, { replace: true })}>
          Perfil de leitor
        </button>
        <button aria-pressed={shelf} className={shelf ? 'on' : ''} onClick={() => setParams({ aba: 'estante' }, { replace: true })}>
          Estante
        </button>
      </div>
      {shelf ? <ShelfEvolution key={profile?.id} /> : <ReaderProfile key={profile?.id} />}
    </div>
  );
}
