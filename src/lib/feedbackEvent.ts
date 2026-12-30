import type { MouseEvent } from 'react';

// Every window has a small "feedback" button, so a problem inside a window can
// be reported with the window in the screenshot (the header button is behind it).
export const FEEDBACK_EVENT = 'teamlay:feedback';
export const askForFeedback = () => window.dispatchEvent(new Event(FEEDBACK_EVENT));

// Pressing a feedback button must not take the focus: an open list would close before
// the screenshot is taken (issue 72).
export const keepFocus = (e: MouseEvent) => e.preventDefault();
