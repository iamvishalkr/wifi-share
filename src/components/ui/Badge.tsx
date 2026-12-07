import type { ReactNode } from 'react';

export type BadgeVariant = 'emerald' | 'neutral' | 'amber' | 'rose';

interface BadgeProps {
    variant?: BadgeVariant;
    children: ReactNode;
    className?: string;
}

const VARIANT_CLASSES: Record<BadgeVariant, string> = {
    emerald:
        'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/70 dark:text-emerald-300 dark:border-emerald-800/60',
    neutral:
        'bg-zinc-100 text-zinc-700 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-300 dark:border-zinc-700',
    amber:
        'bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-950/70 dark:text-amber-300 dark:border-amber-800/60',
    rose:
        'bg-rose-50 text-rose-700 border-rose-200/80 dark:bg-rose-950/70 dark:text-rose-300 dark:border-rose-800/60',
};

/**
 * Compact status and count badge with emerald and semantic variants.
 */
export const Badge = ({ variant = 'neutral', children, className = '' }: BadgeProps) => {
    // Avoid unprefixed `inline-flex` overriding Tailwind's `hidden` utility on smaller breakpoints.
    const isHiddenBase = className.split(/\s+/).includes('hidden');

    return (
        <span
            className={`${isHiddenBase ? '' : 'inline-flex '}items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium leading-tight ${VARIANT_CLASSES[variant]} ${className}`}
        >
            {children}
        </span>
    );
};

