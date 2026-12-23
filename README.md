# Secret St. Nick

A mobile-first Secret Santa web app. Plain HTML, CSS and JavaScript with no build step. Firebase stores the data.

- The organizer signs in with Google at the site's root. Friends join by link or QR code, without an account.
- The organizer can run several exchanges at once, each with its own link and QR code.
- Nobody draws themselves, no two people draw each other, and couples never draw each other.

## Setup
1. In Firebase, enable **Google** sign-in and create a Firestore database.
2. Paste `firestore.rules` into **Firestore Database → Rules** and publish.
3. Under **Authentication → Settings → Authorized domains**, add the site's domain (and `localhost` for local use).
4. Open the site and sign in. The first Google account to do so and press **Make me the organizer** becomes the only organizer.

## Run locally
`python3 -m http.server 8123`, then open:
- `http://localhost:8123/?demo` for a pretend backend (no Firebase, syncs between tabs)
- `http://localhost:8123/` for the real one
- `http://localhost:8123/tests/` for the draw tests

## Privacy
Each friend's private link is what identifies them, so it should only go to them. The draw runs in the organizer's browser and the app hides the results, but a technical organizer could look them up.
