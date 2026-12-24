## Not a Next.js app any more

Preact, its own router and its own build: no framework. Start at the README («Cómo está hecha», «Estructura»).

- Speed after the first load comes first: nothing is asked of the network on a tap, pages draw whole on the first render (data already in memory, `useLayoutEffect` rather than `useEffect`) and long lists are HTML strings.
- `npm run build` writes `.vercel/output`; `npm start` serves it.
- `npm run check` and `npm run test:e2e` before finishing (the e2e tests need a local MongoDB in `MONGODB_URI`, never Atlas).
