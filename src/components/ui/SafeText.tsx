/**
 * Renders user-submitted text as plain text. React escapes it; this component exists so
 * reviewers can grep for any place that bypasses it (dangerouslySetInnerHTML is banned).
 */
export function SafeText({
  text,
  className,
}: {
  text: string | null | undefined;
  className?: string;
}) {
  return <span className={className}>{text ?? ""}</span>;
}
