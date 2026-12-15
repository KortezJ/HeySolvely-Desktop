import React, { useLayoutEffect, useRef, useState } from 'react';

const graphemeSegmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

export default function LiveTranscriptText({ text }: { text: string }) {
  const [visibleText, setVisibleText] = useState('');
  const visibleTextRef = useRef('');

  useLayoutEffect(() => {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const show = (value: string) => {
      visibleTextRef.current = value;
      setVisibleText(value);
    };

    if (!text || reducedMotion.matches) {
      show(text);
      return;
    }

    const letters = Array.from(graphemeSegmenter.segment(text));
    // Keep the part already shown and retype only the suffix if a partial result changes.
    const nextLetter = letters.findIndex(({ index, segment }) =>
      index + segment.length > visibleTextRef.current.length
      || !visibleTextRef.current.startsWith(segment, index),
    );
    if (nextLetter === -1) {
      show(text);
      return;
    }

    show(text.slice(0, letters[nextLetter].index));
    const count = letters.length - nextLetter;
    const duration = Math.min(count * 18, 240);
    const start = performance.now();
    let frame = requestAnimationFrame(function reveal(now) {
      const progress = Math.max(0, (now - start) / duration);
      const next = nextLetter + Math.ceil(progress * count);
      show(reducedMotion.matches || next >= letters.length ? text : text.slice(0, letters[next].index));
      if (!reducedMotion.matches && next < letters.length) frame = requestAnimationFrame(reveal);
    });

    return () => cancelAnimationFrame(frame);
  }, [text]);

  if (!text) return <span className="overlay-transcript-listening">Listening…</span>;

  return (
    <>
      <span className="overlay-transcript-accessible-text">{text}</span>
      <span className="overlay-transcript-typing" aria-hidden="true">{visibleText}</span>
    </>
  );
}
