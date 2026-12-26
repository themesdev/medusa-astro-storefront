import type { FormState } from "@/lib/forms"

/** How a text field and a select look: the shadcn/ui input, in a size for thumbs. */
export const control =
  "h-12 w-full min-w-0 rounded-lg border border-input bg-transparent px-3.5 text-base transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"

/** The field to start in after a form came back. */
export const firstMistake = (state: FormState) => Object.keys(state.errors)[0]
