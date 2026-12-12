// Twenty-four pieces in the level colours and hotfix violet, falling on a loop behind the
// first-deployment screen. Decorative; people who ask for less motion see none (index.css).
const COLOURS = ['bg-level-elite', 'bg-level-high', 'bg-level-medium', 'bg-level-low', 'bg-hotfix'];

export function Confetti() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 -top-16 -z-10 h-[34rem] overflow-hidden motion-reduce:hidden"
    >
      {Array.from({ length: 24 }, (_, index) => (
        <i
          key={index}
          className={`absolute top-0 h-3 w-1.5 animate-confetti rounded-[1px] ${COLOURS[index % COLOURS.length]}`}
          style={{
            left: `${(index * 37) % 100}%`,
            animationDelay: `-${((index * 0.29) % 2.8).toFixed(2)}s`,
          }}
        />
      ))}
    </div>
  );
}
