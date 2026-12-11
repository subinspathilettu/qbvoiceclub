type AppHeaderProps = { title: string; subtitle: string };

export function AppHeader({ title, subtitle }: AppHeaderProps) {
  return (
    <header className="flex flex-col px-page-margin pt-gutter-lg pb-gutter-sm">
      <h1 className="text-headline-md text-on-surface">{title}</h1>
      <p className="text-body-sm text-on-surface-variant">{subtitle}</p>
    </header>
  );
}
