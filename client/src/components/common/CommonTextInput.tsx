import React, { forwardRef, useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { CommonButton } from './CommonButton';

export interface CommonTextInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'size'> {
  label?: string;
  helperText?: string;
  error?: string;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
  inputSize?: 'sm' | 'md' | 'lg';
  containerClassName?: string;
  /** Shows/hides the password visibility toggle when type="password" (default: true) */
  showPasswordToggle?: boolean;
}

const SIZE_CLASSES: Record<NonNullable<CommonTextInputProps['inputSize']>, string> = {
  sm: 'h-8 text-xs px-2.5',
  md: 'h-9 text-sm px-3',
  lg: 'h-10 text-sm px-3.5',
};

export const CommonTextInput = forwardRef<HTMLInputElement, CommonTextInputProps>(
  (
    {
      label,
      helperText,
      error,
      leftIcon,
      rightIcon,
      inputSize = 'md',
      containerClassName = '',
      className = '',
      id,
      type = 'text',
      showPasswordToggle = true,
      required,
      disabled,
      ...rest
    },
    ref
  ) => {
    const [passwordVisible, setPasswordVisible] = useState(false);
    const isPasswordField = type === 'password' && showPasswordToggle;
    const resolvedType = isPasswordField && passwordVisible ? 'text' : type;
    const inputId = id || (label ? `input-${label.toLowerCase().replace(/\s+/g, '-')}` : undefined);

    const effectiveRightAdornment = isPasswordField && !rightIcon ? (
      <CommonButton
        variant="unstyled"
        disabled={disabled}
        onClick={() => setPasswordVisible((prev) => !prev)}
        aria-label={passwordVisible ? 'Hide password' : 'Show password'}
        title={passwordVisible ? 'Hide password' : 'Show password'}
        className="flex items-center justify-center rounded-md p-1 text-text-muted transition-colors hover:bg-surface-muted hover:text-text-primary focus-visible:ring-2 focus-visible:ring-primary/20 disabled:opacity-50"
      >
        {passwordVisible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </CommonButton>
    ) : (
      rightIcon
    );

    return (
      <div className={`flex flex-col gap-1 ${containerClassName}`}>
        {label && (
          <label
            htmlFor={inputId}
            className="text-xs font-medium text-text-secondary select-none"
          >
            {label}
            {required && <span className="ml-0.5 text-danger">*</span>}
          </label>
        )}
        <div className="relative flex items-center">
          {leftIcon && (
            <span className="pointer-events-none absolute left-2.5 flex items-center text-text-muted">
              {leftIcon}
            </span>
          )}
          <input
            ref={ref}
            id={inputId}
            type={resolvedType}
            required={required}
            disabled={disabled}
            className={[
              'w-full rounded-md border bg-surface text-text-primary placeholder:text-text-muted',
              'transition-colors outline-none',
              'focus:ring-2 focus:ring-primary/20 focus:border-primary',
              'disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-muted',
              error ? 'border-danger focus:border-danger focus:ring-danger/20' : 'border-border-strong',
              SIZE_CLASSES[inputSize],
              leftIcon ? 'pl-8' : '',
              effectiveRightAdornment ? 'pr-9' : '',
              className,
            ].join(' ')}
            {...rest}
          />
          {effectiveRightAdornment && (
            <span className="absolute right-2 flex items-center text-text-muted">
              {effectiveRightAdornment}
            </span>
          )}
        </div>
        {error ? (
          <p className="text-xs text-danger">{error}</p>
        ) : helperText ? (
          <p className="text-xs text-text-muted">{helperText}</p>
        ) : null}
      </div>
    );
  }
);

CommonTextInput.displayName = 'CommonTextInput';
