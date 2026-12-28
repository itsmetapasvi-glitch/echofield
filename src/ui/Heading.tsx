import { memo, type ReactNode } from 'react'

/**
 * StringTune takes the text apart into words and numbers them; the stylesheet does the rest.
 * Memoised because the words belong to StringTune once the page is up.
 */
export const Heading = memo(function Heading({ children, id }: { children: ReactNode; id?: string }) {
  return <h2 id={id} className="display" {...{ string: 'split', 'string-split': 'word' }}>{children}</h2>
}, () => true)
