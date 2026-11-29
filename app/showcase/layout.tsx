import Link from "next/link";
import { Logo, Wordmark } from "@/components/logo";
import { getSession } from "@/lib/auth";
import { ButtonLink } from "@/components/ui/primitives";

export default async function ShowcaseLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getSession();

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-20 border-b border-line bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 px-4 py-3 sm:gap-4 sm:px-6">
          <Link href="/showcase" aria-label="Showcase home" className="min-w-0">
            <span className="flex items-center gap-2 sm:hidden">
              <Logo className="h-8 w-8" />
              <span className="text-sm font-semibold text-ink">Showcase</span>
            </span>
            <span className="hidden sm:inline-flex">
              <Wordmark />
            </span>
          </Link>

          <nav className="flex shrink-0 items-center gap-2">
            <Link
              href="/events"
              className="hidden rounded-full px-3 py-2 text-xs font-medium text-muted hover:text-ink sm:inline-flex"
            >
              Events
            </Link>
            {session ? (
              <>
                <ButtonLink href="/showcase/new" size="sm" variant="secondary">
                  Submit a project
                </ButtonLink>
                <ButtonLink href="/" size="sm">
                  <span className="sm:hidden">Hub</span>
                  <span className="hidden sm:inline">Back to Hub</span>
                </ButtonLink>
              </>
            ) : (
              <>
                <Link
                  href="/login"
                  className="hidden rounded-full px-3 py-2 text-xs font-medium text-muted hover:text-ink sm:inline-flex"
                >
                  Sign in
                </Link>
                <ButtonLink href="/login" size="sm">
                  Hub login
                </ButtonLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full min-w-0 max-w-6xl px-4 py-6 sm:px-6 sm:py-10">{children}</main>

      <footer className="border-t border-line px-4 py-6 text-center text-[11px] text-muted sm:px-6">
        University of Zimbabwe · Innovation Hub · Research, Innovation and
        Industrialisation Directorate
      </footer>
    </div>
  );
}
