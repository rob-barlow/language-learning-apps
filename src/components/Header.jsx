import language from '@language';
import Menu from './Menu.jsx';

export default function Header({ auth, page, onScoreboard }) {
  return (
    <header className="top">
      <div className="topin">
        <h1>
          {language.title + ' '}<span style={{ color: 'var(--mute)', fontWeight: 400 }}>{'· ' + language.tagline}</span>
        </h1>
        <Menu auth={auth} page={page} onScoreboard={onScoreboard} />
      </div>
    </header>
  );
}
