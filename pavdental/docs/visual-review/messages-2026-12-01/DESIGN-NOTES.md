# Pav Dental messages · 1 December 2026

Scope: the Messages tab (`src/app/(patient)/(tabs)/messages.tsx`), its New message compose screen and a conversation (`src/app/(patient)/message-thread.tsx`). The emergency, safety, hours and empty-state wording is unchanged.

## References

Wise layout references only:

- **Team list** ([Mobbin d0cc9388](https://mobbin.com/screens/d0cc9388-ee4e-4ef0-9076-fbb454402d2e)): inbox rows.
- **Payment requests** ([Mobbin da0c60b4](https://mobbin.com/screens/da0c60b4-8280-4cff-8c8a-40accb15fe2b)): conversation header and bottom bar.
- **Email us** ([Mobbin f83db0df](https://mobbin.com/screens/f83db0df-2698-4b6b-8186-31e083171931)): compose form.
- **Talk to the team** ([Mobbin 03d7528d](https://mobbin.com/screens/03d7528d-eb45-453f-8ead-9269dd462f6b)): empty state.

## Inbox

- **Layout:** the system header is gone. The screen draws its own large "Messages" title with a "New message" accent pill above it, matching Bookings. Below are the existing emergency card, a search field and the practice-hours line. Then comes a "Newest first · N new" heading and Wise rows: a 48pt circle, the sender and subject, a preview and the date.
- **Bug fixed: invisible unread icon.** The unread icon was drawn white on a white circle. An unread row now has a filled ink circle with a white icon, a bold subject, and the hint "Unread" for screen readers.
- **States:** a first-load failure shows an inline alert with Try again. A failed refresh keeps the loaded conversations and shows "Showing the last update". The empty state is unchanged.

## New message

- **Layout:** compose is now a full-screen modal instead of a page sheet. It has a close circle, the "New message" title, the existing safety line, a two-option segmented control for who the message is for, then the Subject and Message fields and a Send button.
- **Bug fixed: keyboard covered Send.** With the page sheet, the keyboard covered the message field and the Send button. The full-screen layout keeps both above the keyboard.
- **Sending:** if sending fails, the draft stays and a toast says it did not send (as before).

## Conversation

- **Layout:** the back circle and the subject as the header. Bubbles have a 20pt radius and a sender and time line above each one; your messages are ink, the team's are grey. The full-width reply card is replaced by a compact bar: photo, text and a round Send button that turns accent when there is something to send.
- **Keyboard:** the reply bar sits directly on the keyboard. Before, it kept a 34pt home-indicator gap above it.
- **States:** loading, error and not-found now render under the same back header.

## Evidence

Native captures from the compatible prebuild shell (iPhone 17 Pro, iOS 26.5, 3x) with synthetic conversations from `prepare-records.py STATE messages`. Details are in `capture-log.txt` and `index-captures.json`.

| State | Capture |
| --- | --- |
| Before (earlier code) | `native/inbox-before.png`, `thread-before.png`, `compose-before.png`, `compose-keyboard-before.png` |
| Inbox | `native/inbox.png` |
| Inbox empty / initial error | `native/inbox-empty.png`, `native/inbox-error.png` |
| Conversation, at rest and typing | `native/thread.png`, `native/thread-typing.png` |
| New message, at rest and typing | `native/compose.png`, `native/compose-keyboard.png` |

`inbox` and `thread` were captured one edit before the final source; the only change after them was keyboard padding, which is not visible with the keyboard down.

## Tests

`src/__component__/messages-redesign.test.tsx` adds 6 tests:

- a failed refresh keeps the loaded conversations
- unread rows are announced as unread
- the recipient choice is sent with a new message
- a failed send keeps the draft and says so
- Send in a conversation is disabled until there is text or a photo
- a photo uploads and is sent with the reply

The existing inbox, thread, notification-tap and send-source checks still pass.

Not covered: sending against a real backend, push notifications into a conversation, larger text, small phones and Android.
