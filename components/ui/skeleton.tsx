export default function Skeleton({ className = "" }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={`animate-pulse rounded-md bg-gray-200/80 motion-reduce:animate-none ${className}`}
    />
  );
}
