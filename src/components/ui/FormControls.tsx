"use client";

import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";

interface FieldShellProps {
  label: string;
  hint?: string;
  optional?: boolean;
  className?: string;
  children: (id: string) => ReactNode;
}

export function FieldShell({ label, hint, optional, className, children }: FieldShellProps) {
  const id = useId();
  return (
    <div className={cn("field", className)}>
      <div className="field-label-row">
        <label className="field-label" htmlFor={id}>
          {label}
          {optional ? <span className="field-optional">optional</span> : null}
        </label>
        {hint ? <span className="field-hint">{hint}</span> : null}
      </div>
      {children(id)}
    </div>
  );
}

interface TextFieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange" | "id" | "className"> {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  hint?: string;
  optional?: boolean;
  className?: string;
  maxLength?: number;
}

export function TextField({
  label,
  value,
  onValueChange,
  hint,
  optional,
  className,
  maxLength,
  ...rest
}: TextFieldProps) {
  return (
    <FieldShell
      label={label}
      hint={hint ?? (maxLength ? `${value.length}/${maxLength}` : undefined)}
      optional={optional}
      className={className}
    >
      {(id) => (
        <input
          id={id}
          className="input"
          value={value}
          /* Full value on hover when a narrow field clips the text. */
          title={value || undefined}
          maxLength={maxLength}
          onChange={(event) => onValueChange(event.target.value)}
          {...rest}
        />
      )}
    </FieldShell>
  );
}

interface TextAreaFieldProps
  extends Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, "value" | "onChange" | "id" | "className"> {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  hint?: string;
  optional?: boolean;
  className?: string;
  showCount?: boolean;
  maxLength?: number;
}

export function TextAreaField({
  label,
  value,
  onValueChange,
  hint,
  optional,
  className,
  showCount,
  maxLength,
  rows = 3,
  ...rest
}: TextAreaFieldProps) {
  return (
    <FieldShell
      label={label}
      hint={hint ?? (showCount ? `${value.length}${maxLength ? `/${maxLength}` : ""} chars` : undefined)}
      optional={optional}
      className={className}
    >
      {(id) => (
        <textarea
          id={id}
          className="textarea"
          rows={rows}
          value={value}
          maxLength={maxLength}
          onChange={(event) => onValueChange(event.target.value)}
          {...rest}
        />
      )}
    </FieldShell>
  );
}

interface SelectFieldProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "value" | "onChange" | "id" | "className"> {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: Array<{ value: string; label: string }>;
  hint?: string;
  optional?: boolean;
  className?: string;
}

export function SelectField({
  label,
  value,
  onValueChange,
  options,
  hint,
  optional,
  className,
  ...rest
}: SelectFieldProps) {
  return (
    <FieldShell label={label} hint={hint} optional={optional} className={className}>
      {(id) => (
        <select
          id={id}
          className="select"
          value={value}
          onChange={(event) => onValueChange(event.target.value)}
          {...rest}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </FieldShell>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  id,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
  id?: string;
}) {
  return (
    <button
      id={id}
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={cn("switch", checked && "is-on")}
      onClick={() => onChange(!checked)}
    >
      <span className="switch-thumb" />
    </button>
  );
}
