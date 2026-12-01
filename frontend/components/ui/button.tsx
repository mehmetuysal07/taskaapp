import type { ComponentProps } from 'react';
import { cva } from 'class-variance-authority';
import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

const variants = cva('button btn', {
  variants: { variant: { primary: 'primary', outline: 'outline', danger: 'danger' } },
  defaultVariants: { variant: 'primary' },
});
export function Button({ variant, className, ...props }: ComponentProps<'button'> & { variant?: 'primary' | 'outline' | 'danger' }) {
  return <button data-slot="button" className={twMerge(clsx(variants({ variant }), className))} {...props} />;
}
