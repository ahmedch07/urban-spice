'use client';

import * as React from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './select';

export interface SelectOption {
  value: string;
  label: React.ReactNode;
  disabled?: boolean;
}

export interface OptionSelectProps {
  value: string | null | undefined;
  onValueChange: (value: string) => void;
  options: SelectOption[];
  /** Shown when nothing is chosen (and no option has the value ''). */
  placeholder?: string;
  /** Classes for the trigger (the closed control). */
  className?: string;
  contentClassName?: string;
  itemClassName?: string;
  error?: boolean;
  disabled?: boolean;
  id?: string;
  name?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  onBlur?: () => void;
}

// Radix Select reserves '' for "no value", so an option meaning "none" travels under this key.
const EMPTY_OPTION = '__empty__';
const toItemValue = (value: string) => (value === '' ? EMPTY_OPTION : value);
const fromItemValue = (value: string) => (value === EMPTY_OPTION ? '' : value);

/**
 * shadcn Select driven by a list of options: the drop-in for a native <select>.
 * An option with value '' (e.g. "No rider") works like it did in <select>.
 */
export const OptionSelect = React.forwardRef<HTMLButtonElement, OptionSelectProps>(
  function OptionSelect(
    {
      value,
      onValueChange,
      options,
      placeholder,
      className,
      contentClassName,
      itemClassName,
      error,
      disabled,
      id,
      name,
      onBlur,
      ...aria
    },
    ref,
  ) {
    const current = value ?? '';
    const hasEmptyOption = options.some((option) => option.value === '');
    // '' with no "none" option shows the placeholder.
    const selectValue = current === '' && !hasEmptyOption ? '' : toItemValue(current);

    return (
      <Select
        value={selectValue}
        onValueChange={(next) => onValueChange(fromItemValue(next))}
        disabled={disabled}
        name={name}
      >
        <SelectTrigger
          ref={ref}
          id={id}
          error={error}
          onBlur={onBlur}
          className={className}
          {...aria}
        >
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent className={contentClassName}>
          {options.map((option) => (
            <SelectItem
              key={option.value}
              value={toItemValue(option.value)}
              disabled={option.disabled}
              className={itemClassName}
            >
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  },
);
