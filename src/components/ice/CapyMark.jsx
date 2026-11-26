/* The Nothi capybara line mark (from the Nothi Labs design). */
export default function CapyMark({ className = '', strokeWidth = 3, ...rest }) {
  return (
    <svg viewBox="8 16 64 52" className={className} aria-hidden="true" {...rest}>
      <g fill="none" stroke="currentColor" strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round">
        <path d="M11 61C15 47 21 36 27.5 29.5C25.5 26 27 21.5 30.8 20.5C33.5 19.8 35.6 21.5 36 24C46 24 57 26.5 63 31.5C67 35 68.5 38.5 68 42.5C67.5 47.5 64.5 51 59.5 52L52 52.5C46.5 53 43.5 57.5 43.8 63.8" />
        <path d="M63.4 40.1L66 40.7" />
      </g>
      <ellipse cx="47.2" cy="34.5" rx="2.3" ry="1.4" fill="currentColor" />
    </svg>
  );
}
