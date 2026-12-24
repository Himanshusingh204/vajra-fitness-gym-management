const TINTS = ['bg-[#8a1028]', 'bg-[#1f4d3a]', 'bg-[#9a4a00]', 'bg-[#2b4a6f]', 'bg-[#5a3470]', 'bg-[#4b5563]'];

/** A person's initials on a colour that stays the same for that name. */
export default function Avatar({ name, className = 'h-9 w-9 text-xs' }: { name: string; className?: string }) {
  const words = name.trim().split(/\s+/);
  const initials = `${words[0]?.[0] ?? '?'}${words.length > 1 ? words[words.length - 1]![0] : ''}`.toUpperCase();
  const tint = TINTS[[...name].reduce((hash, c) => (hash * 31 + c.charCodeAt(0)) >>> 0, 7) % TINTS.length];
  return <span aria-hidden="true" className={`flex shrink-0 items-center justify-center rounded-full font-bold text-white ${tint} ${className}`}>{initials}</span>;
}
