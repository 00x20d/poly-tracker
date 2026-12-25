export function Heading({ label }: { label: string }) {
  return (
    <header>
      <h1 className="text-[15px] font-semibold uppercase tracking-[0.14em]">{label}</h1>
    </header>
  );
}
