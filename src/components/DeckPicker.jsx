// The choice between the language's word decks (Verbs, Phrases...), as tabs. A language with one deck shows nothing.

const title = deck => deck.names.many[0].toUpperCase() + deck.names.many.slice(1);

export default function DeckPicker({ decks, current, onChoose }) {
  if (decks.length < 2) return null;
  return (
    <div className="sb-tabs" role="tablist" aria-label="Words">
      {decks.map(deck => (
        <button
          key={deck.id}
          type="button"
          role="tab"
          aria-selected={deck.id === current.id}
          className={deck.id === current.id ? 'sb-tab on' : 'sb-tab'}
          onClick={() => onChoose(deck.id)}
        >
          {title(deck)}
        </button>
      ))}
    </div>
  );
}
