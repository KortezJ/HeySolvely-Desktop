function summaryBody(text) {
  const items = text.split(/\r?\n/).map((line) => line.match(/^\s*(?:[-*•]|(\d+)\.)\s+(.+)$/));
  if (items.every(Boolean)) {
    const ordered = items.every((item) => item[1]);
    const List = ordered ? 'ol' : 'ul';
    return <List start={ordered ? Number(items[0][1]) : undefined}>{items.map((item, index) => <li key={index}>{inlineSummary(item[2])}</li>)}</List>;
  }

  return <p>{inlineSummary(text)}</p>;
}

function inlineSummary(text) {
  return text.split(/(\*\*[^*\n]+\*\*)/).map((part, index) => (
    index % 2 ? <strong key={index}>{part.slice(2, -2)}</strong> : part
  ));
}

export function SessionSummary({ text }) {
  const blocks = text.trim().split(/\r?\n\s*\r?\n/);
  return (
    <div className="meeting-review-copy" dir="auto">
      {blocks.map((block, index) => {
        const heading = block.match(/^#{1,6}[^\S\r\n]+([^\r\n]+)(?:\r?\n([\s\S]+))?$/);
        return (
          <div key={index}>
            {heading ? (
              <>
                <h2>{inlineSummary(heading[1])}</h2>
                {heading[2] && summaryBody(heading[2])}
              </>
            ) : summaryBody(block)}
          </div>
        );
      })}
    </div>
  );
}

function elapsedLabel(time, startedAt) {
  const elapsed = Math.floor((Date.parse(time) - Date.parse(startedAt)) / 1000);
  if (!Number.isFinite(elapsed) || elapsed < 0) return '';
  return `${Math.floor(elapsed / 60)}:${String(elapsed % 60).padStart(2, '0')}`;
}

export function SessionTranscript({ session }) {
  const transcript = session.transcript.trim();
  const segments = (session.transcriptSegments ?? []).filter((segment) => typeof segment?.text === 'string' && segment.text.trim());
  const segmentText = segments.map((segment) => segment.text.trim()).join(' ');
  const prefixLength = segmentText && (transcript === segmentText || transcript.endsWith(` ${segmentText}`))
    ? transcript.length - segmentText.length
    : -1;

  if (prefixLength < 0) {
    return <p className="meeting-review-copy meeting-transcript-text" dir="auto">{transcript}</p>;
  }

  const earlierText = transcript.slice(0, prefixLength).trim();
  return (
    <div className="meeting-transcript-entries">
      {earlierText && <p className="meeting-transcript-text" dir="auto">{earlierText}</p>}
      {segments.map((segment, index) => {
        const timestamp = elapsedLabel(segment.time, session.startedAt);
        return (
          <div className="meeting-transcript-entry" key={index}>
            {timestamp && <span className="meeting-transcript-time">{timestamp}</span>}
            <p className="meeting-transcript-text" dir="auto">{segment.text}</p>
          </div>
        );
      })}
    </div>
  );
}
