import Image from "next/image";
import { ImageOff } from "lucide-react";
import { cn } from "@/lib/utils";

interface Props {
  src: string;
  alt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
  /** padding inside the white tile, product shots are photographed on white */
  inset?: "sm" | "md" | "lg";
}

const pad = { sm: "p-2", md: "p-4", lg: "p-8" };

export function ProductImage({ src, alt, sizes, priority, className, inset = "md" }: Props) {
  return (
    <div className={cn("relative overflow-hidden bg-white", className)}>
      {src ? (
        <Image
          src={src}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className={cn("object-contain", pad[inset])}
        />
      ) : (
        <div className="absolute inset-0 grid place-items-center bg-surface-2 text-muted-foreground">
          <div className="flex flex-col items-center gap-1.5 text-xs">
            <ImageOff className="size-5" strokeWidth={1.5} aria-hidden />
            <span>Imagine în curând</span>
          </div>
        </div>
      )}
    </div>
  );
}
