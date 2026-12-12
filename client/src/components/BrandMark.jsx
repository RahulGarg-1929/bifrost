// Bifrost's mark: the rainbow bridge drawn as the four DORA levels, Low (red, outside) to
// Elite (blue, inside), in the theme's level colours. Decorative: whatever shows it also
// shows the name "Bifrost" in text.
const BANDS = [
  { radius: 13, color: 'var(--color-level-low)' },
  { radius: 10, color: 'var(--color-level-medium)' },
  { radius: 7, color: 'var(--color-level-high)' },
  { radius: 4, color: 'var(--color-level-elite)' },
];

export function BrandMark({ className }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={className}>
      {BANDS.map(({ radius, color }) => (
        <path
          key={radius}
          d={`M${16 - radius} 26 A${radius} ${radius} 0 0 1 ${16 + radius} 26`}
          fill="none"
          stroke={color}
          strokeWidth="2.4"
        />
      ))}
    </svg>
  );
}
