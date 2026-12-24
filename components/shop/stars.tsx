import { Star } from 'lucide-react';

export function Stars({ n, size = 19 }: { n: number; size?: number }) {
  return (
    <span role="img" aria-label={`${n} trên 5 sao`} className="flex gap-0.5">
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          aria-hidden
          size={size}
          strokeWidth={2}
          fill={i <= Math.round(n) ? 'currentColor' : 'none'}
        />
      ))}
    </span>
  );
}
