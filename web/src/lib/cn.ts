import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Class-name merge utility following shadcn/ui conventions.
 */
export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
