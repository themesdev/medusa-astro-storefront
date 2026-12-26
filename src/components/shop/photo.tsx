import { ImageOff } from "lucide-react"

import { photo } from "@/lib/photo"
import { cn } from "@/lib/utils"

type Props = { src: string | null | undefined; alt: string; sizes: string; eager?: boolean; className?: string }

/** `Photo.astro` for the React parts: a photo that fills its box, or a quiet placeholder. */
export function Photo({ src, alt, sizes, eager, className }: Props) {
  if (!src)
    return (
      <span className={cn("absolute inset-0 grid place-items-center text-muted-foreground", className)}>
        <ImageOff className="size-6" aria-hidden />
      </span>
    )
  return (
    <img
      {...photo(src, sizes)}
      alt={alt}
      loading={eager ? "eager" : "lazy"}
      fetchPriority={eager ? "high" : undefined}
      decoding="async"
      className={cn("absolute inset-0 size-full object-cover", className)}
    />
  )
}
