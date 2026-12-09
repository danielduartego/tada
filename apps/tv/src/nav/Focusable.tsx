import type { ButtonHTMLAttributes } from 'react';

type Props = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Gets focus when the screen opens or focus is lost. */
  isDefault?: boolean;
};

/** A D-pad target. Everything the remote can reach should be one of these. */
export function Focusable({ isDefault, className, ...rest }: Props) {
  return (
    <button
      type="button"
      data-focus=""
      data-focus-default={isDefault ? '' : undefined}
      className={['focusable', className].filter(Boolean).join(' ')}
      {...rest}
    />
  );
}
