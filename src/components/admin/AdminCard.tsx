import Link from "next/link";

type AdminCardProps = {
  title: string;
  description: string;
  href?: string;
};

export function AdminCard({ title, description, href }: AdminCardProps) {
  const content = (
    <>
      <h2 className="text-lg font-semibold text-zinc-950">{title}</h2>
      <p className="mt-2 text-sm leading-6 text-zinc-600">{description}</p>
    </>
  );

  const className =
    "rounded-lg border border-zinc-200 bg-white p-5 shadow-sm transition-colors hover:border-zinc-300";

  if (href) {
    return (
      <Link href={href} className={className}>
        {content}
      </Link>
    );
  }

  return (
    <section className={className}>
      {content}
    </section>
  );
}
