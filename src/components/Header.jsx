import language from '@language';
import Menu from './Menu.jsx';
import ThemeSwitch from './ThemeSwitch.jsx';
import { PATH_HASH } from '../lib/route.js';

export default function Header({ auth, page }) {
  return (
    <header className="top">
      <div className="topin">
        <h1>
          <a className="home" href={PATH_HASH}>
            {language.title + ' '}<span style={{ color: 'var(--mute)', fontWeight: 400 }}>{'· ' + language.tagline}</span>
          </a>
        </h1>
        <div className="topright">
          <Menu auth={auth} page={page} />
          <span className="top-theme"><ThemeSwitch /></span>
        </div>
      </div>
    </header>
  );
}
