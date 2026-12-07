import type { HTMLAttributes, ReactNode } from 'react';

interface CardProps extends HTMLAttributes<HTMLDivElement> {
    children: ReactNode;
    interactive?: boolean;
}

/**
 * Reusable surface card with crisp light/dark borders and subtle elevation.
 */
export const Card = ({
    children,
    interactive = false,
    className = '',
    ...rest
}: CardProps) => {
    return (
        <div
            className={`rounded-2xl bg-white dark:bg-zinc-900/90 border border-zinc-200/80 dark:border-zinc-800 shadow-xs ${
                interactive
                    ? 'transition-all duration-150 hover:border-emerald-300 dark:hover:border-emerald-700/80 hover:shadow-md hover:shadow-emerald-950/5'
                    : ''
            } ${className}`}
            {...rest}
        >
            {children}
        </div>
    );
};

