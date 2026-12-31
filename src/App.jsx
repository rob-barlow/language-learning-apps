// The whole page. It owns the pieces of state that outlive a page (the account, saved progress, the levels and the running
// quiz) and hands them to the page being shown, which is otherwise just markup.

import { useState } from 'react';
import language from '@language';
import DeckPicker from './components/DeckPicker.jsx';
import GamesPage from './components/GamesPage.jsx';
import Header from './components/Header.jsx';
import GroupPage from './components/Path/GroupPage.jsx';
import PathPage from './components/Path/PathPage.jsx';
import PracticePage from './components/Practice/PracticePage.jsx';
import ProgressPage from './components/Progress/ProgressPage.jsx';
import Scoreboard from './components/Scoreboard.jsx';
import Versus from './components/Versus/Versus.jsx';
import { useDeck } from './hooks/useDeck.js';
import { useKnowledge } from './hooks/useKnowledge.js';
import { usePractice } from './hooks/usePractice.js';
import { useProgress } from './hooks/useProgress.js';
import { useRoadmap } from './hooks/useRoadmap.js';
import { useRoute } from './hooks/useRoute.js';
import { useTestPasses } from './hooks/useTestPasses.js';
import { useUser } from './hooks/useUser.js';
import { groupsShown } from './lib/roadmap.js';
import { codeFromSearch } from './lib/matchLink.js';
import { practiceHash, nextHash, testHash, groupHash, PATH_HASH } from './lib/route.js';

export default function App() {
  const auth = useUser();
  // The 1v1 dialog. A link with ?match=CODE opens it straight away, in that match.
  const [versus, setVersus] = useState(() => {
    const code = codeFromSearch(window.location.search);
    return { open: code !== null, code };
  });
  const { deck, decks, choose: chooseDeck } = useDeck();
  const knowledge = useKnowledge(auth.user, deck);
  const progress = useProgress(auth.user, knowledge, deck);
  const route = useRoute();
  const tests = useTestPasses(deck);
  const roadmap = useRoadmap(deck, knowledge.knowledge);
  const practice = usePractice({ deck, route, knowledge, roadmap, tests, progress });

  // Keep the address bar in step with the match, so refreshing rejoins it and the page address is the invite.
  // `code` is null when the host goes Back from the waiting room to the settings: no match then, the dialog stays open.
  function startMatch(code) {
    window.history.replaceState(null, '', (code ? `?match=${code}` : window.location.pathname) + window.location.hash);
    setVersus({ open: true, code });
  }

  function closeVersus() {
    window.history.replaceState(null, '', window.location.pathname + window.location.hash);
    setVersus({ open: false, code: null });
  }

  if (!language.verbs.length) {
    return <main><p>Could not load verb data.</p></main>;
  }

  return (
    <>
      {/* the top bar spans the window, so it sits outside the page column */}
      <Header auth={auth} page={route.page} />
      <main className={route.page === 'progress' ? 'wide' : undefined}>
      {/* the pages that follow the chosen deck; practice is reached from them */}
      {(route.page === 'path' || route.page === 'progress') && <DeckPicker decks={decks} current={deck} onChoose={chooseDeck} />}
      {versus.open && <Versus auth={auth} code={versus.code} onCode={startMatch} onClose={closeVersus} />}
      {route.page === 'path' ? (
        <PathPage
          deck={deck}
          blocks={roadmap.blocks}
          frontier={roadmap.frontier}
          plan={roadmap.nextPlan}
          points={progress.points}
          onPractiseNext={() => route.go(nextHash(null))}
          onOpenGroup={group => route.go(groupHash(group))}
          dueIn={roadmap.dueOf}
        />
      ) : route.page === 'progress' ? (
        <ProgressPage deck={deck} history={knowledge.history} knowledge={knowledge.knowledge} ready={knowledge.ready} />
      ) : route.page === 'scoreboard' ? (
        <Scoreboard user={auth.user} initialLang={language.code} />
      ) : route.page === 'games' ? (
        <GamesPage onOpenVersus={() => setVersus({ open: true, code: null })} />
      ) : route.page === 'group' ? (
        <GroupPage
          group={groupsShown(roadmap.groups, roadmap.frontier).find(g => g.from === route.group.from && g.to === route.group.to && !g.locked) ?? null}
          here={roadmap.frontier}
          due={roadmap.dueOf(route.group)}
          passes={tests.passes}
          canPractise={roadmap.planWithin(route.group).length > 0}
          onPractise={range => route.go(practiceHash(range))}
          onPracticeGroup={() => route.go(nextHash(route.group))}
          onTest={range => route.go(testHash(range))}
        />
      ) : (
        <PracticePage route={route} practice={practice} roadmap={roadmap} knowledge={knowledge} progress={progress} />
      )}
      {/* the data credit stays: the frequency list's licence asks for it */}
      <p className="foot">{language.credit}</p>
      </main>
    </>
  );
}
