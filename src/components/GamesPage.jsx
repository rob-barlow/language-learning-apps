// Games: every game the site offers, one card each. More will be added here; today there is the 1v1 race.

export default function GamesPage({ onOpenVersus }) {
  return (
    <section className="games">
      <h2>Games</h2>
      <p className="sub">Play against someone else on the same verbs.</p>
      <button type="button" id="versusBtn" className="group game" onClick={onOpenVersus}>
        <span>
          <b>1v1 race</b>
          <span className="sub">Race a friend to answer first. You need to be signed in.</span>
        </span>
        <span className="chev" aria-hidden="true">›</span>
      </button>
    </section>
  );
}
