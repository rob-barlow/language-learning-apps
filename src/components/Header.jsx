import language from '@language';
import AuthStatus from './AuthStatus.jsx';

export default function Header({ auth, onOpenScoreboard, onOpenVersus }) {
  return (
    <header className="top">
      <h1>
        {language.title + ' '}<span style={{ color: 'var(--mute)', fontWeight: 400 }}>{'· ' + language.tagline}</span>
      </h1>
      <AuthStatus auth={auth} onOpenScoreboard={onOpenScoreboard} onOpenVersus={onOpenVersus} />
    </header>
  );
}
