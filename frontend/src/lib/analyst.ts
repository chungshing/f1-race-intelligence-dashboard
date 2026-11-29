export const ASK_ANALYST_EVENT = 'f1:ask-analyst';

/** Opens the chat widget with a question already typed in. Nothing is sent until the user presses enter. */
export function askAnalyst(question: string) {
    window.dispatchEvent(new CustomEvent<string>(ASK_ANALYST_EVENT, { detail: question }));
}
